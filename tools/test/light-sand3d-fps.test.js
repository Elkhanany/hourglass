#!/usr/bin/env node
/*
 * The sand frame-rate page (lab/light/sand3d-fps.html), headless, with WebGPU in software (SwiftShader), in
 * ?quick=1&offscreen=1. It checks the page's rule for what may be in flight, its limits, its arithmetic and its
 * texts; never what anything costs (SwiftShader is not a phone). Browser runs go one at a time; run-all runs this
 * only when its filter names "light".
 *
 * The phone is modelled from the test's side, before the page's script: GPUQueue.prototype.submit and
 * onSubmittedWorkDone are wrapped so that a frame of the page (a command buffer from an encoder labelled
 * "lab frame", Real sand's, or "sand3d-fps/...") completes a set time after the frame before it, one at a time,
 * as a phone's queue does; onSubmittedWorkDone answers at that time, whatever SwiftShader has really done. The
 * model counts the frames in flight itself (the page's own count is not asked). ?guards=1 keeps the page's limits
 * on in the quick run.
 *
 *  1 phone    the owner's iPhone at full size (flat 195 ms a frame, 3D 235 ms): the four parts finish, by pairs,
 *             "3D adds K %" with K from 17 to 24, never more than two frames in flight, nothing "too slow to
 *             measure"; the copied text's Method line gives the live cost's formula; a pagehide before the tap:
 *             the finished run is listed once at the next open, which does not say a run did not finish
 *  2 singles  frames of 600 ms: measured by single frames, one in flight from boot to the end, the run finishes
 *             and its card says so; boot's first frame (3.5 s here) is alone: nothing submitted until it is done
 *  3 slow     frames of 1300 ms: the flat sand trips with a true frame time (one measured frame over 1000 ms),
 *             the 3D sand is not drawn after it, the half-size button is offered and said; every frame counted
 *             as 1300 ms (?slow=flat): the trip of three in a row in the live glass; a first frame counted as
 *             2 s (?slow=flat&slowms=2000): named as a first frame
 *  4 losses   the graphics lost before the tap, while the page starts, and with a result on screen: when it was
 *             lost is written each time; before the tap the next open waits and says why; the result stays
 *             (verdict, plain line, copied text) with one line added and Reload
 *  5 sixty    a phone at a perfect 60 with ?bursts=0 (a frame done in 2 ms): no "too slow", "no verdict on the
 *             cost"; and the rule itself on made-up windows (control: 16.7 ms a frame against a display's
 *             16.7 is not slow, 19 is, 5 % of frames skipped is)
 *  6 storage  attempts "[null]", a time of loss far in the future, a breadcrumb that is not one: the page
 *             starts, Measure can be tapped, nothing says "undefined"; a half-size open says its size at once
 *  7 pairs    the arithmetic on made-up numbers: A and E from the pairs' differences, the live cost
 *             A + E x T / 500; times told at the display's refresh, the work wandering (control: the medians'
 *             figure is off by more than 3 ms, the pairs' mean within 1.5); every pair alike on whole display
 *             frames is said (quantised); single frames; too few rounds
 *
 *   node tools/test/light-sand3d-fps.test.js [--port 9841] [--root <dir>] [--only 1,3]
 *     --root: serve another tree (the page as it was at an earlier commit: each check's control)
 */
'use strict';
var srv = require('./lib/static-server.js');
var playwright = require('playwright');

function arg(name, def) { var i = process.argv.indexOf(name); return i > 0 && i + 1 < process.argv.length ? process.argv[i + 1] : def; }
var PORT = parseInt(arg('--port', process.env.PORT || '9841'), 10);
var ROOT = arg('--root', require('./lib/paths.js').ROOT);
var ONLY = arg('--only', '').split(',').filter(Boolean);
var BASE = 'http://127.0.0.1:' + PORT + '/lab/light/sand3d-fps.html?quick=1&offscreen=1';
var ATTEMPTS = 'hourglass-sand3d-fps:attempts', CRUMB = 'hourglass-sand3d-fps:run', LOST = 'hourglass-sand3d-fps:lostAt';
var count = 0, failures = 0;
function check(ok, what, detail) {
  count++; if (!ok) failures++;
  console.log((ok ? 'ok    ' : 'FAIL  ') + what + (detail !== undefined && detail !== '' ? '  — ' + String(detail).slice(0, 700) : ''));
  return ok;
}
function within(p, ms, what) {
  var tm = null;
  return Promise.race([p, new Promise(function (_, j) { tm = setTimeout(function () { j(new Error(what + ': nothing after ' + ms / 1000 + ' s')); }, ms); })])
    .finally(function () { clearTimeout(tm); });
}

/**
 * The phone's queue, in the page before its script. cfg: { flat, d3 (ms a frame of each drawing), lightFlat, lightD3 (the
 * light alone, in the cost; default the frame's), bootFirst (the page's very first frame) }. window.__q: { frames: [{ sub,
 * done, label, kind }], max (the most in flight) }.
 */
function phoneQueue(cfg) {
  var log = window.__q = { frames: [], max: 0 };
  if (!self.GPUQueue || !self.GPUCommandEncoder) return;
  var labels = new WeakMap(), fin = GPUCommandEncoder.prototype.finish, sub = GPUQueue.prototype.submit;
  var tail = 0, open = [], seen = false;
  GPUCommandEncoder.prototype.finish = function (d) { var b = fin.call(this, d); try { labels.set(b, this.label || ''); } catch (e) { /* (not counted) */ } return b; };
  function kindNow() { var s = ''; try { s = window.__fps && window.__fps.step ? window.__fps.step() : ''; } catch (e) { /* (flat) */ } return /\(3D sand\)/.test(s) ? 'd3' : 'flat'; }
  GPUQueue.prototype.submit = function (bufs) {
    var r = sub.call(this, bufs), now = performance.now(), lab = '';
    Array.prototype.forEach.call(bufs || [], function (b) { var l = labels.get(b) || ''; if (l === 'lab frame' || l.indexOf('sand3d-fps/') === 0) lab = l; });
    if (!lab) return r;
    var kind = kindNow(), alone = lab === 'sand3d-fps/light' || lab === 'sand3d-fps/timestamps';
    var cost = kind === 'd3' ? (alone && cfg.lightD3 || cfg.d3) : (alone && cfg.lightFlat || cfg.flat);
    if (!seen && cfg.bootFirst) cost = cfg.bootFirst;
    seen = true;
    tail = Math.max(tail, now) + cost;
    open = open.filter(function (f) { return f.done > now; });
    var f = { sub: now, done: tail, label: lab, kind: kind };
    open.push(f); log.frames.push(f); log.max = Math.max(log.max, open.length);
    return r;
  };
  GPUQueue.prototype.onSubmittedWorkDone = function () {
    var at = tail;
    return new Promise(function (res) { (function w() { var left = at - performance.now(); if (left <= 0) res(); else setTimeout(w, left); })(); });
  };
}
/** The result screen as the owner reads it. */
function screenOf() {
  var $ = function (id) { return document.getElementById(id); }, t = function (id) { var e = $(id); return e ? e.textContent : null; };
  var shown = function (id) { var e = $(id); return !!e && !e.hidden && getComputedStyle(e).display !== 'none'; };
  return { verdict: t('verdict'), plain: t('plain'), where: t('where'), after: shown('after') ? t('after') : null, line: t('line'), prev: shown('prev') ? t('prev') : null,
    size: shown('size') ? t('size') : null, intro: shown('intro') ? t('intro') : null,
    go: $('b-go') ? { text: t('b-go'), disabled: $('b-go').disabled } : null, again: t('b-again'), result: shown('result'),
    cards: Array.prototype.map.call(document.querySelectorAll('#rows .row'), function (r) { return r.textContent; }),
    text: window.__fps ? window.__fps.text : '', next: window.__fps ? window.__fps.next : null, q: window.__q ? { max: window.__q.max, frames: window.__q.frames } : null };
}
function stored() {
  var j = function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return 'unreadable'; } };
  return { attempts: j('hourglass-sand3d-fps:attempts'), crumb: j('hourglass-sand3d-fps:run'), lost: j('hourglass-sand3d-fps:lostAt') };
}
/** When a loss was written: the page's own key, or an attempt's. */
function lostAtOf(s) {
  var a = Array.isArray(s.attempts) ? s.attempts.filter(function (x) { return x && typeof x.lostAt === 'number'; }).map(function (x) { return x.lostAt; }) : [];
  return typeof s.lost === 'number' ? s.lost : a.length ? a[a.length - 1] : null;
}

async function main() {
  var server = srv.start(PORT, ROOT);
  var allErrors = [], browsers = [];
  /**
   * A page in a browser of its own (its own storage, and its own graphics process: a model's run leaves SwiftShader work
   * queued that would slow the next page): the model set, the storage seeded, then opened.
   */
  async function open(query, model, seed) {
    var browser = await playwright.chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader'] });
    browsers.push(browser);
    var ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    var page = await ctx.newPage(), errs = [];
    page.on('pageerror', function (e) { errs.push(e.message); allErrors.push(query + ': ' + e.message); });
    if (model) await page.addInitScript(phoneQueue, model);
    if (seed) await page.addInitScript(function (s) { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1'); Object.keys(s).forEach(function (k) { localStorage.setItem(k, s[k]); }); }, seed);
    await page.goto(BASE + query);
    return { page: page, errs: errs, close: function () { return within(browser.close(), 15000, 'closing the browser').catch(function () {}); } };
  }
  var ready = function (pg, ms) { return pg.waitForFunction(function () { return window.__fps && (window.__fps.ready || window.__fps.failed || window.__fps.waiting); }, null, { timeout: ms || 90000, polling: 100 }).then(function () { return true; }, function () { return false; }); };
  var done = function (pg, ms) { return pg.waitForFunction(function () { return window.__fps && window.__fps.done; }, null, { timeout: ms || 150000, polling: 100 }).then(function () { return true; }, function () { return false; }); };
  var want = function (k) { return !ONLY.length || ONLY.indexOf(String(k)) >= 0; };
  var K = function (plain) { var m = /3D adds (-?\d+) %/.exec(plain || ''); return m ? +m[1] : NaN; };
  try {
    /* ---- 1 the phone at full size ---- */
    if (want(1)) {
      var a = await open('&guards=1&still=1', { flat: 195, d3: 235 });
      check(await ready(a.page), '1 the phone at full size (195 and 235 ms a frame): the page starts');
      await a.page.evaluate(function () { window.dispatchEvent(new Event('pagehide')); });
      await a.page.click('#b-go');
      var ok1 = await done(a.page), s1 = await a.page.evaluate(screenOf), k1 = K(s1.plain), seen = [s1.verdict, s1.plain].concat(s1.cards).join(' | ');
      console.log('      verdict: ' + s1.verdict + ' | ' + s1.plain);
      check(ok1 && s1.cards.length === 4 && s1.cards.every(function (c) { return /frames? a second/.test(c) && !/Not drawn|Too slow/.test(c); }),
        '1 the run finishes all four parts, each with its frames a second', s1.cards.join(' | ') || s1.verdict);
      check(k1 >= 17 && k1 <= 24, '1 it says "3D adds K %" with K from 17 to 24 (235 / 195: 20.5)', 'K ' + k1 + ': ' + s1.plain);
      check(!/too slow to measure/i.test(seen), '1 nothing is "too slow to measure"', seen);
      check(s1.q && s1.q.max >= 1 && s1.q.max <= 2, '1 never more than two frames in flight', 'the most in flight: ' + (s1.q && s1.q.max));
      check((s1.text.match(/sand and light: [\d.]+ ms a frame in the live glass \(by pairs; A /g) || []).length === 4 && !/\(by single frames: A is/.test(s1.text) && !/not finished/.test(s1.text) && s1.cards.every(function (c) { return !/by single frames/.test(c); }), '1 the cost is measured by pairs');
      check(/A \+ E x T \/ 500/.test(s1.text) && /by the medians/.test(s1.text), '1 the copied text gives the live cost\'s formula and the medians\' figure beside it');
      await a.page.reload();
      await ready(a.page);
      var st1 = await a.page.evaluate(stored), sc1 = await a.page.evaluate(screenOf);
      check(Array.isArray(st1.attempts) && st1.attempts.length === 1 && st1.attempts[0].stoppedAt === 'finished' && sc1.prev === null,
        '1 after a pagehide before the tap the finished run is listed once, and the next open does not say a run did not finish', JSON.stringify({ attempts: st1.attempts && st1.attempts.map(function (x) { return x && x.stoppedAt; }), prev: sc1.prev }));
      await a.close();
    }

    /* ---- 2 single frames; boot's first frame alone ---- */
    if (want(2)) {
      var b = await open('&guards=1&only=flat&still=1', { flat: 600, d3: 600, bootFirst: 3500 });
      check(await ready(b.page), '2 frames of 600 ms, boot\'s first frame 3.5 s: the page starts');
      var qb = await b.page.evaluate(function () { return window.__q; });
      check(qb.frames.length >= 2 && qb.frames[1].sub >= qb.frames[0].done - 2, '2 boot\'s first frame is alone: the second is submitted only once it is done',
        qb.frames.slice(0, 3).map(function (f) { return Math.round(f.sub) + '-' + Math.round(f.done); }).join(', '));
      check(qb.max <= 2, '2 at boot never more than two frames in flight (a first frame over the pace\'s 3 s valve)', 'the most in flight: ' + qb.max);
      await b.page.click('#b-go');
      var ok2 = await done(b.page), s2 = await b.page.evaluate(screenOf);
      console.log('      verdict: ' + s2.verdict + ' | ' + s2.plain);
      check(ok2 && s2.cards.length === 2 && s2.cards.every(function (c) { return /frames? a second/.test(c) && !/Not drawn|Too slow/.test(c); }), '2 the run finishes', s2.cards.join(' | ') || s2.verdict);
      check((s2.text.match(/sand and light: [\d.]+ ms a frame in the live glass \(by single frames: A is/g) || []).length === 2 && s2.cards.every(function (c) { return /by single frames/.test(c); }), '2 the cost is measured by single frames, and the cards say so', s2.cards.join(' | '));
      check(s2.q.max === 1, '2 one frame in flight, from boot to the end', 'the most in flight: ' + s2.q.max);
      check(/2 frames a second|1 frame a second/.test(s2.cards.join(' ')) && !/\b1 frames/.test(s2.cards.join(' ') + s2.text), '2 a count of one is not "1 frames"', s2.cards[0]);
      await b.close();
    }

    /* ---- 3 too slow ---- */
    if (want(3)) {
      var c = await open('&guards=1&still=1', { flat: 1300, d3: 1300 });
      check(await ready(c.page), '3 frames of 1300 ms: the page starts');
      await c.page.click('#b-go');
      var ok3 = await done(c.page), s3 = await c.page.evaluate(screenOf), m3 = /^One flat frame took (\d+) ms at this size/.exec(s3.plain || ''), ms3 = m3 ? +m3[1] : NaN;
      console.log('      verdict: ' + s3.verdict + ' | ' + s3.plain);
      check(ok3 && s3.verdict === 'The flat sand is too slow to measure at this size', '3 the flat sand is too slow to measure at this size', s3.verdict);
      check(ms3 > 1200 && ms3 < 1500, '3 with a true frame time (one measured frame of 1300 ms, not two frames\' 2600)', s3.plain);
      var d3Frames = s3.q.frames.filter(function (f) { return f.kind === 'd3'; }).length;
      check(d3Frames === 0 && s3.cards.length === 4 && s3.cards.filter(function (x) { return /Not drawn: the flat sand was too slow at this size/.test(x); }).length === 3 && /The 3D sand was not drawn/.test(s3.plain),
        '3 a tripped flat sand: no 3D frame is drawn, and the cards and the plain line say so', d3Frames + ' 3D frames; ' + s3.cards.join(' | '));
      check(s3.again === 'Measure again at half size' && /scale=0\.5/.test(s3.next || '') && /half size: a quarter of the pixels/.test(s3.plain), '3 the half-size button is offered and what it does is said', s3.again + ' | ' + s3.next);
      check(s3.q.max === 1, '3 one frame in flight throughout', 'the most in flight: ' + s3.q.max);
      await c.close();

      var c2 = await open('&only=flat&still=1&slow=flat', null);
      await ready(c2.page);
      await c2.page.click('#b-go');
      await done(c2.page);
      var s3b = await c2.page.evaluate(screenOf);
      check(/^Three flat frames in a row took over 1000 ms each \(the last 1300 ms\) at this size/.test(s3b.plain || ''), '3 every frame counted as 1300 ms (?slow=flat): the trip of three frames in a row in the live glass, said as that', s3b.verdict + ' | ' + s3b.plain);
      await c2.close();

      var c3 = await open('&only=flat&slow=flat&slowms=2000', null);
      await ready(c3.page);
      await c3.page.click('#b-go');
      await done(c3.page);
      var s3c = await c3.page.evaluate(screenOf);
      check(/^The first flat frame took \d+ ms at this size/.test(s3c.plain || '') && /Too slow to measure at this size/.test(s3c.cards[0] || '') && /Not drawn/.test(s3c.cards[1] || '') && !/took/.test(s3c.cards[1] || ''),
        '3 a first frame over 1500 ms is named as a first frame; the run not drawn after it does not repeat the figure', s3c.plain + ' | ' + s3c.cards.join(' | '));
      await c3.close();
    }

    /* ---- 4 losses ---- */
    if (want(4)) {
      var d = await open('&only=flat&bursts=0', null);
      check(await ready(d.page), '4 a loss before the tap: the page starts');
      var t4 = Date.now();
      await d.page.evaluate(function () { window.__fps.loseDevice(); });
      await done(d.page, 20000);
      var s4 = await d.page.evaluate(screenOf), st4 = await d.page.evaluate(stored), l4 = lostAtOf(st4);
      check(s4.verdict === 'The graphics stopped. Reload the page.' && s4.go.text === 'Reload', '4 lost before the tap: the page says so and offers Reload', s4.verdict + ' | ' + s4.go.text);
      check(l4 !== null && Math.abs(l4 - t4) < 15000, '4 ... and when it was lost is written', JSON.stringify(st4).slice(0, 200));
      await d.page.reload();
      await ready(d.page);
      var s4r = await d.page.evaluate(screenOf);
      check(s4r.go.disabled && /^Wait \d+ s/.test(s4r.go.text) && /graphics stopped a moment ago/.test(s4r.line || ''), '4 ... the next open waits before Measure, and says why', JSON.stringify(s4r.go) + ' | ' + s4r.line);
      await d.close();

      var e = await open('&only=flat&bursts=0', null);
      await e.page.waitForFunction(function () { return window.__fps && window.__fps.loseDevice; }, null, { timeout: 60000, polling: 5 });
      await e.page.evaluate(function () { window.__fps.loseDevice(); });
      await e.page.waitForFunction(function () { return window.__fps.failed || window.__fps.done || window.__fps.ready; }, null, { timeout: 60000, polling: 50 }).catch(function () {});
      var s4b = await e.page.evaluate(screenOf), st4b = await e.page.evaluate(stored);
      check(/The graphics stopped/.test(s4b.verdict || '') && lostAtOf(st4b) !== null, '4 lost while the page starts: said, and when it was lost is written', s4b.verdict + ' | ' + JSON.stringify(st4b).slice(0, 160));
      await e.close();

    }

    /* ---- 5 a perfect 60 with ?bursts=0 ---- */
    if (want(5)) {
      var g = await open('&guards=1&only=flat&bursts=0&still=1', { flat: 2, d3: 2 });
      check(await ready(g.page), '5 a frame done in 2 ms, ?bursts=0: the page starts');
      await g.page.click('#b-go');
      await done(g.page);
      var s5 = await g.page.evaluate(screenOf), seen5 = [s5.verdict, s5.plain].join(' | ');
      console.log('      verdict: ' + seen5);
      check(!/too slow/i.test(seen5) && /This run gives frames a second only/.test(s5.plain || ''), '5 a phone at 60 with ?bursts=0 is not called too slow; the run says it gives frames a second only', seen5);
      check(/The cost by pairs was not measured \(\?bursts=0\)/.test(s5.text) && !/A \+ E x T/.test(s5.text) && s5.cards.every(function (x) { return !/own work|together/.test(x); }),
        '5 with ?bursts=0 the Method line and the cards do not describe a cost that was not measured');
      var r5 = await g.page.evaluate(function () {
        var f = window.__fps.liveSlow;
        return f ? { sixty: f({ ms: 16.7, display: 16.67, skipped: 0 }), thirty: f({ ms: 33.4, display: 33.3, skipped: 0 }), slow: f({ ms: 19, display: 16.67, skipped: 0 }), skips: f({ ms: 17.5, display: 16.67, skipped: 0.05 }), none: f({ ms: NaN, display: 16.67, skipped: NaN }) } : null;
      });
      check(r5 && r5.sixty === false && r5.thirty === false && r5.none === false, '5 the rule: 16.7 ms a frame on a 60 a second display is not slow, nor 33.4 on one at 30', JSON.stringify(r5));
      check(r5 && r5.slow === true && r5.skips === true, '5 ... and 19 ms a frame is, and 5 % of the frames skipped is (control)', JSON.stringify(r5));
      // (4, on this page: the graphics lost with this result on screen)
      var f = g, s4c = s5;
      await f.page.evaluate(function () { window.__fps.done = false; window.__fps.loseDevice(); });
      await f.page.waitForFunction(function () { return window.__fps.lostAfter || window.__fps.done; }, null, { timeout: 20000, polling: 50 }).catch(function () {});
      var s4d = await f.page.evaluate(screenOf), st4d = await f.page.evaluate(stored);
      check(s4c.verdict && s4d.verdict === s4c.verdict && s4d.plain === s4c.plain && s4d.text.indexOf(s4c.text) === 0 && s4d.cards.length === s4c.cards.length,
        '4 lost with a result on screen: the verdict, the plain line, the cards and the copied text stay', s4c.verdict + ' -> ' + s4d.verdict);
      check(/graphics stopped after this result\. Reload the page before measuring again/.test(s4d.after || '') && s4d.again === 'Reload' && /After it: The graphics stopped after this result/.test(s4d.text),
        '4 ... with one line added, on screen and in the copied text, and Reload', s4d.after + ' | ' + s4d.again);
      check(lostAtOf(st4d) !== null, '4 ... and when it was lost is written', JSON.stringify(st4d).slice(0, 160));
      await g.close();
    }

    /* ---- 6 storage ---- */
    if (want(6)) {
      var seeds = [['attempts "[null]"', (function () { var o = {}; o[ATTEMPTS] = '[null]'; return o; })()],
        ['a time of loss far in the future and a breadcrumb that is not one', (function () { var o = {}; o[ATTEMPTS] = JSON.stringify([{ when: 'x', lostAt: Date.now() + 1e9 }, 7, 'a']); o[LOST] = String(Date.now() + 1e9); o[CRUMB] = '{"foo":1}'; return o; })()]];
      var last6 = null;
      for (var i = 0; i < seeds.length; i++) {
        var h = await open('&only=flat&bursts=0' + (i === 0 ? '&scale=0.5' : ''), null, seeds[i][1]);
        var up = await h.page.waitForFunction(function () { return window.__fps && window.__fps.ready; }, null, { timeout: 60000, polling: 100 }).then(function () { return true; }, function () { return false; });
        var s6 = await h.page.evaluate(screenOf);
        check(up && s6.go.text === 'Measure' && !s6.go.disabled && !h.errs.length && !/undefined|null|NaN/.test([s6.prev, s6.line, s6.intro].join(' ')),
          '6 ' + seeds[i][0] + ': the page starts, Measure can be tapped, nothing says "undefined"', JSON.stringify(s6.go) + ' | ' + s6.prev + ' | ' + h.errs.join(' | '));
        if (i === 0) check(/^This run is drawn at half size: \d+ x \d+ px\.$/.test(s6.size || '') && /about two minutes at full size/.test(s6.intro || ''), '6 a half-size open says its size on the first screen, and the time is a slow phone\'s', s6.size + ' | ' + s6.intro);
        if (i === 1) check(s6.size === null && s6.prev === 'The last run did not finish.', '6 ... and the breadcrumb without a step is said without one', s6.prev);
        if (i < seeds.length - 1 || !want(7)) await h.close(); else last6 = h;
      }
    }

    /* ---- 7 the pair arithmetic ---- */
    if (want(7)) {
      var p = (want(6) && last6) || await open('&only=flat&bursts=0', null);
      await p.page.waitForFunction(function () { return window.__fps && window.__fps.pairCost; }, null, { timeout: 60000, polling: 50 });
      var r7 = await p.page.evaluate(function () {
        var pc = window.__fps.pairCost, rep = function (v, k) { var a = []; for (var i = 0; i < k; i++) a.push(v); return a; };
        var D = 1000 / 60, q = function (v) { return Math.ceil(v / D - 1e-9) * D; }, t1 = [], t2 = [];
        // (a frame's true cost 25 ms: one frame's work 20 ms and two frames' 45 ms, each wandering over a display frame, and told done at the refresh after it)
        for (var i = 0; i < 12; i++) { var u = (i + 0.5) * D / 12 - D / 2; t1.push(q(20 + u)); t2.push(q(45 + u)); }
        return { plain: pc([60, 60, 60], rep(50, 12), rep(70, 12), 3, 3, D), phone: pc([225, 225, 225], rep(200, 12), rep(395, 12), 3, 3, D),
          wander: pc([60, 60, 60], t1, t2, 3, 3, D), grid: pc([50, 50, 50], rep(2 * D, 4), rep(3 * D, 4), 3, 3, D),
          single: pc([650, 650, 650], rep(600, 12), [], 3, 3, D), few: pc([60], rep(50, 4), rep(70, 4), 1, 3, D), every: pc([700, 700, 700], rep(100, 12), rep(200, 12), 3, 3, D) };
      });
      var near = function (v, w, tol) { return typeof v === 'number' && Math.abs(v - w) <= (tol || 0.01); };
      await p.close();
      check(near(r7.plain.A, 20) && near(r7.plain.E, 10) && near(r7.plain.ms, 20 + 10 * (20 / 0.98) / 500, 0.001), '7 A = T2 - T1, E = T_occ - T1, a frame A + E x T / 500 with T = A / (1 - E / 500)', JSON.stringify({ A: r7.plain.A, E: r7.plain.E, ms: r7.plain.ms }));
      check(near(r7.phone.A, 195) && near(r7.phone.E, 25) && near(r7.phone.ms, 195 / 0.95, 0.01) && r7.phone.ms > 195 + 25 / 30 + 5, '7 at 195 ms a frame the occupancy comes every third frame, not every 30th (control: A + E / 30 is 195.8)', 'ms ' + r7.phone.ms);
      check(near(r7.wander.A, 25, 1.5) && r7.wander.medians && Math.abs(r7.wander.medians.A - 25) > 3 && r7.wander.quantised === false, '7 times told at the display\'s refresh, the work wandering: the pairs\' mean is within 1.5 ms of the true 25 (control: the medians\' figure is over 3 ms off)',
        'A ' + r7.wander.A + ', by the medians ' + (r7.wander.medians && r7.wander.medians.A));
      check(r7.grid.quantised === true && r7.plain.quantised === false && near(r7.grid.A, 1000 / 60, 0.01), '7 every pair alike on whole display frames (T1 33.3, T2 50): said, A no finer than a display frame', JSON.stringify({ q: r7.grid.quantised, A: r7.grid.A }));
      check(r7.single.single === true && near(r7.single.A, 600) && r7.plain.single === false, '7 no pairs: by single frames, A the mean of one frame alone', JSON.stringify({ single: r7.single.single, A: r7.single.A }));
      check(r7.few.short === true && typeof r7.few.ms !== 'string' && !(r7.few.ms > 0) && near(r7.every.ms, 700), '7 fewer rounds than the least: not measured; an occupancy dearer than its 500 ms: at every frame', JSON.stringify({ few: r7.few.ms, every: r7.every.ms }));
    }
    check(allErrors.length === 0, 'no page error in the whole run', allErrors.slice(0, 3).join(' | '));
  } catch (e) {
    check(false, 'the run went through', e && e.stack || e);
  } finally {
    await Promise.all(browsers.map(function (b) { return within(b.close(), 15000, 'closing the browser').catch(function () {}); }));
    server.close();
  }
  console.log('light-sand3d-fps: ' + (count - failures) + '/' + count + ' passed');
  process.exit(failures ? 1 : 0);
}
main();
