#!/usr/bin/env node
/*
 * The sand frame-rate page (lab/light/sand3d-fps.html, page 5), headless, with WebGPU in software (SwiftShader), in
 * ?quick=1&offscreen=1. It checks the page's rule for what may be in flight, its ladder, its losses, its arithmetic and
 * its texts; never what anything costs (SwiftShader is not a phone). Browser runs go one at a time; run-all runs this
 * only when its filter names "light".
 *
 * The phone is modelled from the test's side, before the page's script (phoneQueue): GPUQueue.prototype.submit and
 * onSubmittedWorkDone are wrapped so that a frame of the page (a command buffer from an encoder labelled "lab frame",
 * Real sand's, or "sand3d-fps/...") completes a set time after the one before it, one at a time, as a phone's queue
 * does; onSubmittedWorkDone answers at that time, whatever SwiftShader has really done. The model counts what is in
 * flight itself (the page's own count is not asked) and takes a frame's cost from where the page says its run is
 * (the sand alone, a rung and a drawing, the parts list). The model does not give the page's frames to SwiftShader (a
 * run submits over a thousand, and SwiftShader takes about 75 ms for each; the page reads no pixel of them), and its
 * so Real sand's readbacks land at once, of buffers never written: the page reads none of their values. Most of its
 * runs keep the sand at rest (?still=1); the whole run (1), two losses and the true-time case move it. Two runs without
 * the model really draw: a short one with the real moving sand (1b), and a whole one with the sand at rest (1c). A second wrapper (watchGpu) notes every call on a GPU object made
 * after the device's loss is told.
 *
 *  1 full     the whole run on a modelled phone, the sand moving: every part of the copied text, no NaN; a frame
 *             alone carries the occupancy, so E is found; nothing in flight at a
 *             setQuality, a setSize or the start of a group; at most 2 in flight in a window, 12 in a rung's group,
 *             96 in a parts group; a pagehide before the tap leaves a finished run listed once
 *  1b sand    a run with the real moving sand, flat and 3D, no model and no cost: it ends, no NaN, no GPU error,
 *             never over 2 in flight
 *  1c drawn   the whole run really drawn, no model (the time limits off): no GPU error, the pass times trusted,
 *             every part of the light's list measured but the f16 ones (SwiftShader has no shader-f16)
 *  2 losses   the device lost (window.__fps.loseAt) in a sand-alone window, at rung 0's first frame, in a 3D window,
 *             in a TN, in a pass-time frame and in a parts item (these two keep the verdict), at boot and at idle:
 *             the stopped screen's lines, when it was lost stored, no GPU call after the loss is told; after a reload
 *             no device for 20 s, then the run that leaves the step out and says so; the run after leaves nothing out
 *  3 slow     ?slow=0,3d,500 (the rung ends, the dearer rungs are not tried), 0,3d,1600 (a first frame: not
 *             measured), 0,3d,500,c (three in a row in the live loop), 0,3d,500,d (T1); and by the true time: a
 *             frame of 450 ms in the model with ?guards=1 (control: without it the guards read 0, no trip)
 *  4 kept     page 4's cases that still apply (boot's first frame alone, a loss with a result on screen, broken
 *             values in storage), the time running out, a resize in a run (ignored) and at idle, and a queue
 *             that never answers (the run stops after its bound)
 *  5 pure     the arithmetic on made-up numbers (window.__fps.calc), each with its control
 *
 *   node tools/test/light-sand3d-fps.test.js [--port 9841] [--root <dir>] [--only 1,3]
 *     --only: sections (1 runs 1, 1b and 1c), or one of them (1b, 1c), or one loss (2.1 to 2.6; 2.7: at boot and at idle)
 *     --root: serve another tree (a broken copy of the page: each check's control)
 */
'use strict';
var srv = require('./lib/static-server.js');
var playwright = require('playwright');

function arg(name, def) { var i = process.argv.indexOf(name); return i > 0 && i + 1 < process.argv.length ? process.argv[i + 1] : def; }
var PORT = parseInt(arg('--port', process.env.PORT || '9841'), 10);
var ROOT = arg('--root', require('./lib/paths.js').ROOT);
var ONLY = arg('--only', '').split(',').filter(Boolean);
var BASE = 'http://127.0.0.1:' + PORT + '/lab/light/sand3d-fps.html?quick=1&offscreen=1';
var ATTEMPTS = 'hourglass-sand3d-fps:attempts', CRUMB = 'hourglass-sand3d-fps:run', LOST = 'hourglass-sand3d-fps:lostAt', SKIP = 'hourglass-sand3d-fps:skip';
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
 * The phone's queue, in the page before its script. cfg: ms each: { idle (a frame outside a run), sand (the sand
 * alone), rungs: [{ flat, d3 }], pass, light (the light's frame alone, in the parts list), unit (a unit of a part),
 * occ (the extra of a frame that carries the sand's occupancy: the first frame of each group of frames alone),
 * bootFirst (the page's very first frame), hang ({ rung, drawing }: from the first frame there on, the queue never
 * answers again), draw (true: the frames are really submitted too) }. window.__q.frames: [{ sub, done, label, phase, rung, drawing }].
 */
function phoneQueue(cfg) {
  var log = window.__q = { frames: [] };
  if (!self.GPUQueue || !self.GPUCommandEncoder) return;
  var labels = new WeakMap(), fin = GPUCommandEncoder.prototype.finish, sub = GPUQueue.prototype.submit;
  var tail = 0, seen = false, occAt = -1, hung = false;
  GPUCommandEncoder.prototype.finish = function (d) { var b = fin.call(this, d); try { labels.set(b, this.label || ''); } catch (e) { /* (not counted) */ } return b; };
  function whereNow() { try { return window.__fps && window.__fps.where ? window.__fps.where() : null; } catch (e) { return null; } }
  GPUQueue.prototype.submit = function (bufs) {
    var now = performance.now(), lab = '';
    Array.prototype.forEach.call(bufs || [], function (b) { var l = labels.get(b) || ''; if (l === 'lab frame' || l.indexOf('sand3d-fps/') === 0) lab = l; });
    // (a frame of the page is not given to SwiftShader, which would take about 75 ms for each and fall a minute behind the model: the page reads no pixel of it)
    if (!lab || cfg.draw) sub.call(this, bufs);
    if (!lab) return undefined;
    var w = whereNow() || {}, cost = cfg.idle || 8;
    if (lab === 'sand3d-fps/unit') cost = cfg.unit || 2;
    else if (lab === 'sand3d-fps/light') cost = cfg.light || 5;
    else if (w.on && /^sand/.test(w.phase || '')) cost = cfg.sand || 4;
    else if (w.on && w.phase === 'rung' && cfg.rungs && cfg.rungs[w.rung]) cost = cfg.rungs[w.rung][w.drawing === '3d' ? 'd3' : 'flat'];
    else if (w.on && w.phase === 'pass') cost = cfg.pass || 8;
    // (the page's groups of frames alone begin with the light's clock 600 ms on: their first frame carries the occupancy)
    if (cfg.occ && (lab === 'lab frame' || lab === 'sand3d-fps/frame') && w.on && w.phase === 'rung') {
      var what = '', at = -1;
      try { what = window.__fps.step(); at = window.__fps.stepN(); } catch (e) { /* (no extra) */ }
      if (/(alone|T1|TN): \d+ begun$/.test(what) && at !== occAt) { cost += cfg.occ; occAt = at; }
    }
    if (cfg.hang && w.on && w.phase === 'rung' && w.rung === cfg.hang.rung && w.drawing === cfg.hang.drawing) hung = true;
    if (!seen && cfg.bootFirst) cost = cfg.bootFirst;
    seen = true;
    tail = Math.max(tail, now) + cost;
    log.frames.push({ sub: now, done: tail, label: lab, phase: w.on ? w.phase || '' : '', rung: w.rung, drawing: w.drawing });
    return undefined;
  };
  GPUQueue.prototype.onSubmittedWorkDone = function () {
    var at = tail;
    if (hung) return new Promise(function () {});
    return new Promise(function (res) { (function w() { var left = at - performance.now(); if (left <= 0) res(); else setTimeout(w, left); })(); });
  };
}
/**
 * Every call on a GPU object after the device's loss is told (window.__w.after), and every adapter asked for
 * (window.__w.adapters). Not counted: a buffer's getMappedRange and unmap (Real sand's own, for a readback that landed).
 */
function watchGpu() {
  var w = window.__w = { told: 0, after: [], adapters: 0 };
  if (!self.GPUDevice || !navigator.gpu) return;
  var ra = navigator.gpu.requestAdapter;
  navigator.gpu.requestAdapter = function () { w.adapters++; return ra.apply(this, arguments); };
  var d = Object.getOwnPropertyDescriptor(GPUDevice.prototype, 'lost'), marked = new WeakSet();
  Object.defineProperty(GPUDevice.prototype, 'lost', { configurable: true, get: function () {
    var p = d.get.call(this);
    if (!marked.has(this)) { marked.add(this); p.then(function () { w.told = performance.now(); }); }
    return p;
  } });
  var skip = { GPUBuffer: ['getMappedRange', 'unmap'] };
  ['GPUDevice', 'GPUQueue', 'GPUBuffer', 'GPUTexture', 'GPUCommandEncoder', 'GPUComputePassEncoder', 'GPURenderPassEncoder', 'GPUQuerySet', 'GPUCanvasContext'].forEach(function (cls) {
    var proto = self[cls] && self[cls].prototype;
    if (!proto) return;
    Object.getOwnPropertyNames(proto).forEach(function (name) {
      var pd = Object.getOwnPropertyDescriptor(proto, name);
      if (name === 'constructor' || !pd || typeof pd.value !== 'function' || (skip[cls] || []).indexOf(name) >= 0) return;
      var f = pd.value;
      proto[name] = function () { if (w.told) w.after.push(cls + '.' + name); return f.apply(this, arguments); };
    });
  });
}
/** window.__fps.loseAt set before the page's script, once (not again after a reload). */
function armLoss(at) {
  if (sessionStorage.getItem('armed')) return;
  sessionStorage.setItem('armed', '1');
  window.__fps = { loseAt: at };
}
/** The screens as the owner reads them. */
function screenOf() {
  var $ = function (id) { return document.getElementById(id); }, t = function (id) { var e = $(id); return e ? e.textContent : null; };
  var shown = function (id) { var e = $(id); return !!e && !e.hidden && getComputedStyle(e).display !== 'none'; };
  var c = $('scene');
  return { verdict: t('verdict'), cls: $('verdict').className, plain: t('plain'), where: t('where'), notes: t('notes'), always: t('always'), low: shown('low') ? t('low') : null,
    after: shown('after') ? t('after') : null, stands: shown('stands') ? t('stands') : null, line: t('line'), prev: shown('prev') ? t('prev') : null, intro: shown('intro') ? t('intro') : null,
    go: $('b-go') ? { text: t('b-go'), disabled: $('b-go').disabled } : null, again: t('b-again'), result: shown('result'),
    heads: Array.prototype.map.call(document.querySelectorAll('#rows h2.head'), function (r) { return r.textContent; }),
    cards: Array.prototype.map.call(document.querySelectorAll('#rows .row'), function (r) { return Array.prototype.map.call(r.querySelectorAll('h2, li'), function (e) { return e.textContent; }).join(' / '); }),
    all: $('result').innerText, canvas: [c.width, c.height], cssBox: [c.style.width, c.style.height],
    text: window.__fps ? window.__fps.text : '', large: window.__fps ? window.__fps.large : null, steps: window.__fps && window.__fps.steps ? window.__fps.steps() : [],
    flight: window.__fps && window.__fps.flight ? window.__fps.flight() : null, q: window.__q ? window.__q.frames : [], w: window.__w || null };
}
function stored() {
  var j = function (k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return 'unreadable'; } };
  return { attempts: j('hourglass-sand3d-fps:attempts'), crumb: j('hourglass-sand3d-fps:run'), lost: j('hourglass-sand3d-fps:lostAt'), skip: j('hourglass-sand3d-fps:skip') };
}
/** How many of the model's frames were in flight at time t (submitted before it, done after it). */
function inFlightAt(q, t, labelOk) {
  return q.filter(function (f) { return (!labelOk || labelOk(f.label)) && f.sub < t - 0.5 && f.done > t + 0.5; }).length;
}
/** The most of the model's frames in flight at any submit among those that pass ok. */
function mostInFlight(q, ok) {
  var most = 0;
  q.forEach(function (f) { if (!ok(f)) return; var k = q.filter(function (g) { return g.sub <= f.sub && g.done > f.sub + 0.5; }).length; if (k > most) most = k; });
  return most;
}
var isFrame = function (l) { return l === 'lab frame' || l === 'sand3d-fps/frame'; };
var PHONE = { idle: 8, sand: 4, rungs: [{ flat: 6, d3: 8 }, { flat: 7, d3: 9 }, { flat: 8, d3: 30 }], occ: 6, pass: 8, light: 5, unit: 2 };
var WAIT = 'Wait 20 seconds, then reload and measure again. The page will leave out the step that stopped.';

async function main() {
  var server = srv.start(PORT, ROOT);
  var allErrors = [], browsers = [];
  /**
   * A page in a browser of its own (its own storage, and its own graphics process: a model's run leaves SwiftShader work
   * queued that would slow the next page). o: { model, seed (localStorage), loseAt, dpr, w, h }.
   */
  async function open(query, o) {
    o = o || {};
    var browser = await playwright.chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader'] });
    browsers.push(browser);
    var ctx = await browser.newContext({ viewport: { width: o.w || 240, height: o.h || 520 }, deviceScaleFactor: o.dpr || 1 });
    var page = await ctx.newPage(), errs = [];
    page.on('pageerror', function (e) { errs.push(e.message); allErrors.push(query + ': ' + e.message); });
    if (o.model) await page.addInitScript(phoneQueue, o.model);
    await page.addInitScript(watchGpu);
    if (o.loseAt) await page.addInitScript(armLoss, o.loseAt);
    if (o.seed) await page.addInitScript(function (s) { if (sessionStorage.getItem('seeded')) return; sessionStorage.setItem('seeded', '1'); Object.keys(s).forEach(function (k) { localStorage.setItem(k, s[k]); }); }, o.seed);
    await page.goto(BASE + query);
    return { page: page, errs: errs, close: function () { return within(browser.close(), 15000, 'closing the browser').catch(function () {}); } };
  }
  var ready = function (pg, ms) { return pg.waitForFunction(function () { return window.__fps && (window.__fps.ready || window.__fps.failed || window.__fps.done); }, null, { timeout: ms || 120000, polling: 100 }).then(function () { return true; }, function () { return false; }); };
  var done = function (pg, ms) { return pg.waitForFunction(function () { return window.__fps && window.__fps.done; }, null, { timeout: ms || 240000, polling: 100 }).then(function () { return true; }, function () { return false; }); };
  var tap = async function (pg, ms) { var first = await pg.evaluate(function () { window.__fps.done = false; return !document.getElementById('start').hidden; }); await pg.click(first ? '#b-go' : '#b-again'); return done(pg, ms); };
  var want = function (k) { return !ONLY.length || ONLY.indexOf(String(k)) >= 0; };
  var bad = function (s) { return /NaN|undefined|Infinity|\[object/.test(s || ''); };
  try {
    /* ---- 1 the whole run on a modelled phone ---- */
    if (want(1) || want('1a')) {
      var a = await open('&guards=1', { model: PHONE, dpr: 2 });
      check(await ready(a.page), '1 a modelled phone, the sand moving (the 3D sand slow at today\'s light only): the page starts');
      var i1 = await a.page.evaluate(screenOf);
      check(/It takes about a minute and a quarter, at most a minute and a half\./.test(i1.intro || '') && i1.go.text === 'Measure', '1 the first screen says how long it takes', i1.intro);
      await a.page.evaluate(function () { window.dispatchEvent(new Event('pagehide')); });
      var ok1 = await tap(a.page), s1 = await a.page.evaluate(screenOf);
      console.log('      ' + s1.verdict + ' | ' + s1.plain);
      console.log('      ' + s1.cards.join('\n      '));
      check(ok1 && s1.verdict === 'The 3D sand costs frame rate' && s1.large === 1, '1 the large line: the 3D sand costs frame rate', s1.verdict);
      check(/^With today's light \(\d+ x \d+ pixels\) the flat sand keeps up with the screen and the 3D sand does not: with it a frame takes [\d.]+ ms\. A frame has 16\.7 ms\.$/.test(s1.plain || ''), '1 ... with its sentences, the setting named with its own size', s1.plain);
      check(s1.cards.length === 3 && /^Light turned down, small, \d+ x \d+ pixels \/ Flat sand: keeps up, [\d.]+ ms a frame \/ 3D sand: keeps up, [\d.]+ ms a frame \/ The 3D sand adds /.test(s1.cards[0]) &&
        /^Today's light, \d+ x \d+ pixels \/ Flat sand: keeps up, .* \/ 3D sand: does not keep up, [\d.]+ ms a frame/.test(s1.cards[2]), '1 a card a rung: its name and size, each drawing\'s class and ms a frame, what the 3D sand adds', s1.cards.join(' | '));
      var size0 = /small, (\d+) x (\d+) pixels/.exec(s1.cards[0] || '') || [], size1 = /^Light turned down, (\d+) x (\d+) pixels/.exec(s1.cards[1] || '') || [];
      check(+size0[1] === Math.round(240 * 0.6 * 0.1) && +size0[2] === Math.round(520 * 0.6 * 0.1) && +size1[1] === 24 && +size1[2] === 52, '1 rung 0 is drawn at k 0.6 and rung 1 at k 1 (a tenth of each in a quick run)', size0.slice(1) + ' and ' + size1.slice(1));
      check(/The app draws 480 x 1040 pixels today, 400 times as many as the 24 x 52 here\./.test(s1.always || '') && /The sand alone, with no light, takes [\d.]+ ms a frame \(its work: about [\d.]+ ms\)\. With the app's own sand layer \(\d+ x \d+\): [\d.]+ ms \(its work: about [\d.]+ ms\)\./.test(s1.always || '') && /Every frame here does the sand's full 8 steps\./.test(s1.always || ''),
        '1 the lines every result ends with: the app\'s pixels, the sand alone twice, the 8 steps', s1.always);
      check(!bad(s1.all) && !bad(s1.text), '1 no NaN, undefined or Infinity on screen or in the copied text', (/.{0,60}(NaN|undefined|Infinity|\[object).{0,40}/.exec(s1.all + '\n' + s1.text) || [''])[0]);
      var must = ['frame-rate page 5', 'Method: every frame does the sand\'s full 8 substeps', 'T1 is coarse on an iPhone. Windows and costs hold no caustic slice.', 'Sand alone 1:', 'Sand alone 2 (the app\'s own sand layer): the sand layer', 'Sand alone 3:',
        'Rung 0: Light turned down, small: canvas ', 'quality, flat: {"shadowSize":256', 'quality, 3D: {"shadowSize":512', '"optics":"step2","precision":"f32","sand3d":{"tiltDeg":0', 'GPU pass times (one frame each', 'What each part of the light costs (ms each',
        'one slice of the light through the glass, today\'s light [caustic-slice', 'Step log:'];
      var miss = must.filter(function (m) { return s1.text.indexOf(m) < 0; });
      check(miss.length === 0, '1 the copied text has the method, every raw figure, and each rung\'s canvas, sand layer and quality', 'missing: ' + miss.join(' | '));
      check((s1.text.match(/rounds T1 [\d.]+ \/ TN [\d.]+ \(N \d+\), T1 [\d.]+ \/ TN [\d.]+ \(N \d+\)/g) || []).length >= 15 && (s1.text.match(/; N \d+; T1 [\d.]+ \/ TN [\d.]+, T1 /g) || []).length === 11, '1 ... with T1, TN and N of every round', '');
      var ae = /Rung 0[^]*?\n  flat sand: class keeps up; [^\n]* A ([\d.]+) ms, E ([\d.]+) ms, cost ([\d.]+) ms/.exec(s1.text) || [];
      check(+ae[1] > 5.5 && +ae[1] < 7 && +ae[2] > 4.5 && +ae[2] < 9 && +ae[3] > +ae[1] && +ae[3] < +ae[1] + 0.35 && /moving \(an hour's glass flowing freely/.test(s1.text) && s1.q.some(function (f) { return f.label === 'lab frame'; }),
        '1 a frame alone carries the occupancy (6 ms in the model): the page finds A near 6 ms and E near 6 ms, cost = A + E / 30; the sand moves (Real sand\'s own frames)', ae.slice(1).join(' / '));
      // what was in flight, by the model's own count
      var q1 = s1.q, st1 = s1.steps;
      var quiet = st1.filter(function (x) { return /setQuality asked|setSize asked|: \d+ begun$/.test(x.what); });
      var loud = quiet.filter(function (x) { return inFlightAt(q1, x.t) > 0; });
      check(quiet.length > 150 && loud.length === 0, '1 nothing in flight at a setQuality, a setSize, a part\'s first frame or the start of any group (no submit before the group before is done)', quiet.length + ' such steps; in flight at: ' + loud.slice(0, 3).map(function (x) { return x.what; }).join(' | '));
      var wins = [], open1 = null;
      st1.forEach(function (x) { if (/: settle begun$/.test(x.what)) open1 = x.t; else if (/: window ended/.test(x.what) && open1 !== null) { wins.push([open1, x.t]); open1 = null; } });
      var inWin = function (f) { return isFrame(f.label) && wins.some(function (w) { return f.sub >= w[0] && f.sub <= w[1]; }); };
      var mWin = mostInFlight(q1, inWin), mGroup = mostInFlight(q1, function (f) { return isFrame(f.label); }), mUnit = mostInFlight(q1, function (f) { return f.label === 'sand3d-fps/unit'; });
      check(wins.length === 15 && mWin === 2, '1 at most 2 frames in flight in the live loop of a part (15 parts)', wins.length + ' live loops, the most in flight ' + mWin);
      check(mGroup === 12 && mUnit === 96, '1 at most 12 frames in flight in a rung\'s group and 96 units in a parts group', 'frames ' + mGroup + ', units ' + mUnit);
      await a.page.reload();
      await ready(a.page);
      var sto1 = await a.page.evaluate(stored), sc1 = await a.page.evaluate(screenOf);
      check(Array.isArray(sto1.attempts) && sto1.attempts.length === 1 && sto1.attempts[0].stoppedAt === 'finished' && sc1.prev === null && sto1.attempts[0].verdict === 'The 3D sand costs frame rate',
        '1 after a pagehide before the tap the finished run is listed once, and the next open does not say a run did not finish', JSON.stringify({ attempts: sto1.attempts && sto1.attempts.map(function (x) { return x && x.stoppedAt; }), prev: sc1.prev }));
      await a.close();
    }

    /* ---- 1b the real moving sand, no model ---- */
    if (want('1b') || want(1)) {
      var b = await open('&cost=0&cap=30', {});
      check(await ready(b.page), '1b the real moving sand, flat and 3D (8 substeps a frame, no model, no cost): the page starts');
      var ok1b = await tap(b.page, 900000), s1b = await b.page.evaluate(screenOf);
      console.log('      ' + s1b.verdict + ' | ' + s1b.cards.join(' | '));
      check(ok1b && !!s1b.verdict && s1b.cls !== 'stopped' && s1b.cards.length === 3 && /3D sand: /.test(s1b.cards[2]) && !bad(s1b.all) && !bad(s1b.text) && /\nErrors: none\n/.test(s1b.text) && /moving \(an hour's glass flowing freely/.test(s1b.text),
        '1b the run ends with three rungs, both drawings, no NaN and no GPU error', s1b.verdict + ' | ' + (/\nErrors: [^\n]*/.exec(s1b.text) || [''])[0]);
      check(s1b.flight && s1b.flight.max >= 1 && s1b.flight.max <= 2 && /no cost: no frames back to back, no pass times, no list of parts \(\?cost=0\)/.test(s1b.text) && /rounds none/.test(s1b.text) && !/rounds T1/.test(s1b.text) && /GPU pass times: not run \(\?cost=0\)/.test(s1b.text),
        '1b never over 2 frames in flight (the page\'s own count); ?cost=0 is said in the text, and no cost is measured', JSON.stringify(s1b.flight));
      await b.close();
    }

    /* ---- 1c the whole run really drawn, no model ---- */
    if (want('1c') || want(1)) {
      var c1 = await open('&still=1&cap=30', {});
      check(await ready(c1.page), '1c the whole run really drawn by SwiftShader (no model, the time limits times 30): the page starts');
      var ok1c = await tap(c1.page, 900000), s1c = await c1.page.evaluate(screenOf);
      console.log('      ' + s1c.verdict + ' | ' + s1c.cards.join(' | '));
      check(ok1c && s1c.cards.length === 3 && s1c.cls !== 'stopped' && !bad(s1c.all) && !bad(s1c.text) && /\nErrors: none\n/.test(s1c.text), '1c the run ends with three rungs, no NaN and no GPU error', s1c.verdict + ' | ' + (/\nErrors: [^\n]*/.exec(s1c.text) || [''])[0]);
      var tr = (s1c.text.match(/wall [\d.]+ ms, trusted: /g) || []).length, un = (s1c.text.match(/wall [\d.]+ ms, not trusted: /g) || []).length;
      check(tr === 7 && un === 0 && /rung 2, 3D sand: wall [\d.]+ ms, trusted: [^\n]*light\/composite [\d.]+/.test(s1c.text), '1c the GPU\'s own pass times of the sand alone and of each rung\'s two drawings are read and trusted', tr + ' trusted, ' + un + ' not');
      var got = (s1c.text.match(/\]: [\d.]+ ms; the light's frame alone [\d.]+; N \d+; T1 /g) || []).length, f16 = (s1c.text.match(/\]: not available \(this device has no shader-f16\)/g) || []).length;
      check(got === 11 && f16 === 2 && /\[caustic-slice, today, flat\]: [\d.]+ ms/.test(s1c.text) && /\[composite, today {"optics":"step3"}, 3d\]: [\d.]+ ms/.test(s1c.text), '1c every part of the light\'s list is measured, but the two in f16 (not available here, and said)', got + ' measured, ' + f16 + ' not available');
      await c1.close();
    }

    /* ---- 2 losses ---- */
    if (want(2) || ONLY.some(function (k) { return /^2\./.test(k); })) {
      /**
       * One loss in a run and what follows. c: { name, query, at (loseAt), stands, cards (complete rungs on the stopped
       * screen), left (what the next run says it left out), next (a check of the next run's screen), realWait, third }.
       */
      var lossN = 0;
      var lossCase = async function (c) {
        if (!want(2) && !want('2.' + (++lossN))) return;
        var p = await open(c.query, { model: PHONE, loseAt: c.at });
        check(await ready(p.page), '2 ' + c.name + ': the page starts');
        var t0 = Date.now(), okL = await tap(p.page), s = await p.page.evaluate(screenOf), sto = await p.page.evaluate(stored);
        console.log('      ' + [s.stands, s.verdict, s.where, s.plain, s.after].filter(Boolean).join(' | '));
        var whereSays = c.stands ? s.after : s.where;
        if (c.stands) check(okL && s.stands === 'The graphics stopped in the extra measurements. The result stands.' && s.verdict === 'The 3D sand costs frame rate' && /^With today's light/.test(s.plain || '') && s.cards.length === 3,
          '2 ' + c.name + ': the result stands, with the large line, its sentences and the cards', [s.stands, s.verdict, s.cards.length].join(' | '));
        else check(okL && s.verdict === 'The graphics stopped during the measurement.' && s.cls === 'stopped' && s.stands === null && s.plain === WAIT, '2 ' + c.name + ': "The graphics stopped during the measurement.", no verdict, and what to do', s.verdict + ' | ' + s.plain);
        check(/It stopped while: [^.]+\./.test(whereSays || '') && (!c.stands || (s.after || '').indexOf(WAIT) > 0) && s.again === 'Reload', '2 ... where it stopped, and Reload', whereSays + ' | ' + s.again);
        if (!c.stands) check(s.cards.length === c.cards && (c.cards || /The sand alone, with no light/.test(s.always || '') ? s.heads[0] === 'Measured before the stop:' : s.heads.length === 0) && (c.sand === undefined || c.sand.test(s.always || '')),
          '2 ... "Measured before the stop:" with the ' + c.cards + ' complete rungs\' cards and the sand alone', s.heads.join() + ' | ' + s.cards.length + ' cards | ' + s.always);
        check(typeof sto.lost === 'number' && sto.lost > t0 - 1000 && sto.lost <= Date.now() && sto.skip && sto.skip.phase === c.phase && Array.isArray(sto.attempts) && sto.attempts.length === 1 && typeof sto.attempts[0].lostAt === 'number' && sto.attempts[0].where && sto.attempts[0].where.phase === c.phase && /step/.test(JSON.stringify(sto.attempts[0].where)),
          '2 ... when it was lost is stored, and where (the rung, the drawing, the run, the step) in the attempt', JSON.stringify({ lost: sto.lost, skip: sto.skip }).slice(0, 300));
        check(s.w && s.w.told > 0 && s.w.after.length === 0, '2 ... no call on the device or its objects after the loss is told', s.w ? s.w.after.slice(0, 8).join(', ') + ' (' + s.w.after.length + ')' : 'no watcher');
        check(!bad(s.all) && !bad(s.text) && /Lost during the step: /.test(s.text) && /Graphics lost: yes/.test(s.text), '2 ... the copied text says the step it was lost in; no NaN', '');
        // the reload: no device for 20 s after the loss (here the stored time is moved back, but for one case)
        // (so that no check depends on this machine's speed, the stored time of the loss is rewritten: to now for the one case that waits, else to 25 s ago)
        var back = c.realWait ? 0 : 25000;
        t0 = await p.page.evaluate(function (o) { var at = Date.now() - o.back; localStorage.setItem(o.k, JSON.stringify(at)); var a = JSON.parse(localStorage.getItem('hourglass-sand3d-fps:attempts')); a.forEach(function (x) { if (x.lostAt) x.lostAt = at; }); localStorage.setItem('hourglass-sand3d-fps:attempts', JSON.stringify(a)); return at; }, { k: LOST, back: back });
        await p.page.reload();
        if (c.realWait) {
          await p.page.waitForFunction(function () { return window.__fps && window.__fps.waiting; }, null, { timeout: 15000, polling: 50 }).catch(function () {});
          var sw = await p.page.evaluate(screenOf);
          check(sw.go.disabled && /^Wait \d+ s/.test(sw.go.text) && /graphics stopped a moment ago/.test(sw.line || '') && sw.w.adapters === 0, '2 ... after the reload the page waits, says why, and makes no device meanwhile', JSON.stringify(sw.go) + ' | ' + sw.line + ' | adapters asked ' + sw.w.adapters);
          await ready(p.page);
          var waited = Date.now() - t0, sw2 = await p.page.evaluate(screenOf);
          check(sw2.w.adapters === 1 && waited >= 20000, '2 ... then it starts, 20 s after the loss', 'ready ' + Math.round(waited / 1000) + ' s after the time of the loss; adapters asked ' + sw2.w.adapters);
        } else await ready(p.page);
        var s2 = await p.page.evaluate(screenOf);
        check(s2.go.text === 'Measure' && !s2.go.disabled && /^Last time the graphics stopped while: .+\. This run will leave out: /.test(s2.prev || '') && (s2.prev || '').indexOf(c.left) > 0, '2 ... the first screen says what this run will leave out; measuring needs the tap', s2.prev);
        var okN = await tap(p.page), s3 = await p.page.evaluate(screenOf), sto3 = await p.page.evaluate(stored);
        console.log('      next run: ' + s3.verdict + ' | ' + s3.notes.replace(/\n/g, ' | '));
        check(okN && s3.cls !== 'stopped' && s3.notes.indexOf('Not tried: ' + c.left + ' (the graphics stopped there last time).') >= 0 && c.next(s3), '2 ... the next run leaves the step out and says so', s3.notes + ' | ' + s3.cards.length + ' cards');
        check(sto3.skip === null && !bad(s3.all) && !bad(s3.text), '2 ... once: nothing is left to leave out after it', JSON.stringify(sto3.skip));
        if (c.third) {
          var okT = await tap(p.page), s4 = await p.page.evaluate(screenOf);
          check(okT && s4.verdict === 'The 3D sand costs frame rate' && s4.cards.length === 3 && !/Not tried/.test(s4.notes) && /What each part of the light costs \(ms each/.test(s4.text) && /GPU pass times \(one frame each/.test(s4.text), '2 ... the run after it leaves nothing out', s4.verdict + ' | ' + s4.notes);
        }
        await p.close();
      };
      var none = function (s, re) { return !re.test(s.text); };
      await lossCase({ name: 'lost in a sand-alone window', query: '&guards=1&still=1', at: 'sand alone 1: window begun', phase: 'sand1', cards: 0, realWait: true, third: true,
        left: 'anything past the lightest setting, and the costs',
        next: function (s) { return s.cards.length === 1 && /^Light turned down, small/.test(s.cards[0]) && /rounds none/.test(s.text) && none(s, /rounds T1/) && /What each part of the light costs: not run/.test(s.text); } });
      await lossCase({ name: 'lost at rung 0\'s first frame (the sand moving)', query: '&guards=1', at: 'rung 0, flat sand, run 1: first frame alone: 1 begun', phase: 'rung', cards: 0, sand: /The sand alone, with no light, takes [\d.]+ ms a frame \(its work: about [\d.]+ ms\)\./,
        left: 'anything past the lightest setting, and the costs', next: function (s) { return s.cards.length === 1 && none(s, /rounds T1/); } });
      await lossCase({ name: 'lost in a 3D window (rung 1)', query: '&guards=1&still=1&cost=0', at: 'rung 1, 3D sand, run 1: window begun', phase: 'rung', cards: 1, sand: /The sand alone, with no light, takes/,
        left: 'Light turned down from its 3D sand (run 1) on, and what follows',
        next: function (s) { return s.cards.length === 2 && /^Light turned down, \d+ x \d+ pixels \/ Flat sand: keeps up, [\d.]+ ms a frame \/ 3D sand: not measured/.test(s.cards[1]) && none(s, /Rung 2/) && /Sand alone 3: not run/.test(s.text); } });
      await lossCase({ name: 'lost in a TN (rung 2; the sand moving)', query: '&guards=1', at: 'rung 2, flat sand, run 1: round 1, TN', phase: 'rung', cards: 2, sand: /The sand alone, with no light, takes/,
        left: 'Today\'s light from its flat sand (run 1) on, and what follows', next: function (s) { return s.cards.length === 2 && none(s, /Rung 2/) && s.verdict === 'The 3D sand fits in a frame'; } });
      await lossCase({ name: 'lost in a pass-time frame', query: '&guards=1&still=1', at: 'pass times: rung 0, flat sand: timed frame begun', phase: 'pass', stands: true,
        left: 'the graphics chip\'s own pass times', next: function (s) { return s.cards.length === 3 && /GPU pass times: left out/.test(s.text) && /What each part of the light costs \(ms each/.test(s.text) && s.verdict === 'The 3D sand costs frame rate'; } });
      await lossCase({ name: 'lost in an item of the parts list', query: '&guards=1&still=1', at: 'parts: item 3 (composite, down, flat): round 1, TN', phase: 'parts', stands: true,
        left: 'the list of what each part of the light costs from the picture, the light turned down, flat sand on',
        next: function (s) { return s.cards.length === 3 && (s.text.match(/not tried \(the graphics stopped there last time\)/g) || []).length === 11 && /the picture, today's light, 3D sand \[composite, today, 3d\]: [\d.]+ ms/.test(s.text); } });

      // at boot, and at idle before the tap
      if (want(2) || want('2.7')) {
      var e = await open('&guards=1&still=1', { loseAt: 'boot: the light made' });
      await e.page.waitForFunction(function () { return window.__fps && (window.__fps.failed || window.__fps.done || window.__fps.ready); }, null, { timeout: 60000, polling: 50 }).catch(function () {});
      var s2e = await e.page.evaluate(screenOf), st2e = await e.page.evaluate(stored);
      check(s2e.verdict === 'The graphics stopped while the page was starting. Reload the page.' && typeof st2e.lost === 'number' && st2e.skip === null && s2e.again === 'Reload', '2 lost while the page starts: said, when it was lost is stored, nothing to leave out', s2e.verdict + ' | ' + JSON.stringify(st2e).slice(0, 160));
      check(s2e.w.told > 0 && s2e.w.after.length === 0, '2 ... no call on the device or its objects after the loss is told', s2e.w.after.slice(0, 8).join(', '));
      await e.close();
      var d = await open('&guards=1&still=1', { model: PHONE });
      await ready(d.page);
      await d.page.evaluate(function () { window.__fps.loseDevice(); });
      await done(d.page, 20000);
      await d.page.waitForTimeout(500);
      var s2d = await d.page.evaluate(screenOf), st2d = await d.page.evaluate(stored);
      check(s2d.verdict === 'The graphics stopped. Reload the page.' && s2d.go.text === 'Reload' && typeof st2d.lost === 'number' && st2d.skip === null, '2 lost at idle, before the tap: said, Reload, when it was lost is stored', s2d.verdict + ' | ' + s2d.go.text);
      check(s2d.w.told > 0 && s2d.w.after.length === 0, '2 ... no call on the device or its objects after the loss is told', s2d.w.after.slice(0, 8).join(', '));
      await d.close();
      }
    }

    /* ---- 3 slow ---- */
    if (want(3)) {
      var slowCase = async function (slow, name, test) {
        var p = await open('&still=1&slow=' + slow, { model: PHONE });
        await ready(p.page);
        var okS = await tap(p.page), s = await p.page.evaluate(screenOf);
        console.log('      ' + s.verdict + ' | ' + s.cards.join(' | ') + ' | ' + s.notes.replace(/\n/g, ' | '));
        check(okS && s.cards.length === 1 && test(s), '3 ?slow=' + slow + ': ' + name, s.verdict + ' | ' + s.cards.join(' | ') + ' | ' + s.notes);
        check(/Not tried: Light turned down \(the setting before it was too slow\)\.\nNot tried: Today's light \(the setting before it was too slow\)\.\nNot tried: the list of what each part of the light costs \(the setting before it was too slow\)\./.test(s.notes) && !/Rung 1/.test(s.text) && !bad(s.all) && !bad(s.text),
          '3 ... the rung ends, the dearer rungs and the parts list are not tried, and each is said', s.notes);
        check(new RegExp('the guards read \\d+ ms at rung 0, drawing 3d, step [^(]+\\(\\?slow=' + slow.replace(/,/g, ',') + '\\)').test(s.text), '3 ... the switch is said in the text', (/switches: [^\n]*/.exec(s.text) || [''])[0]);
        await p.close();
        return s;
      };
      await slowCase('0,3d,500', 'a second frame of 500 ms: the 3D sand is too slow to measure, which costs frame rate', function (s) {
        return s.verdict === 'The 3D sand costs frame rate' && /3D sand: too slow to measure, 500\.0 ms a frame/.test(s.cards[0]) && /Flat sand: keeps up/.test(s.cards[0]) && /trip M2 \(its second frame, alone: 500\.0 ms\)/.test(s.text) &&
          /the flat sand keeps up with the screen and the 3D sand does not: with it a frame takes 500\.0 ms\./.test(s.plain); });
      await slowCase('0,3d,1600', 'a first frame of 1600 ms: not measured, never a blame', function (s) {
        return s.verdict === 'Could not tell: measure again' && /3D sand: not measured, its first frame took 1600 ms/.test(s.cards[0]) && /trip M3 \(its first frame, alone: 1600\.0 ms\)/.test(s.text); });
      await slowCase('0,3d,500,c', 'three frames in a row over 400 ms in the live loop', function (s) {
        return s.verdict === 'The 3D sand costs frame rate' && /3D sand: too slow to measure, 500\.0 ms a frame/.test(s.cards[0]) && /trip M2 \(three frames in a row in the live loop: 500\.0 ms\)/.test(s.text); });
      await slowCase('0,3d,500,d', 'a T1 of 500 ms: no frames back to back (N 0)', function (s) {
        return s.verdict === 'The 3D sand costs frame rate' && /trip M2 \(one frame alone \(T1\): 500\.0 ms\)/.test(s.text) && /3D sand, run 1: first frame alone [\d.]+ ms, second [\d.]+ ms; window \d+ animation frames/.test(s.text); });
    }

    /* ---- 3 (again) slow by the true time: the guards on, a frame of 450 ms in the model; its control with the guards reading 0 ---- */
    if (want(3)) {
      var SLOW3 = Object.assign({}, PHONE, { rungs: [{ flat: 6, d3: 8 }, { flat: 7, d3: 450 }, { flat: 8, d3: 9 }] });
      for (var gi = 0; gi < 2; gi++) {
        var pg = await open(gi === 0 ? '&guards=1&cost=0' : '&cost=0', { model: SLOW3 });
        await ready(pg.page);
        var okg = await tap(pg.page), sg = await pg.page.evaluate(screenOf), tripg = /trip M2 \(its second frame, alone: ([\d.]+) ms\)/.exec(sg.text) || [];
        console.log('      ' + sg.verdict + ' | ' + sg.cards.join(' | ') + ' | ' + sg.notes.replace(/\n/g, ' | '));
        var live3 = sg.q.filter(function (f) { return f.rung === 1 && f.drawing === '3d' && f.phase === 'rung'; });
        if (gi === 0) check(okg && sg.cards.length === 2 && +tripg[1] > 440 && +tripg[1] < 520 && /3D sand: too slow to measure, 4\d\d\.\d ms a frame/.test(sg.cards[1]) && /Not tried: Today's light \(the setting before it was too slow\)\./.test(sg.notes) && live3.length === 2 && mostInFlight(sg.q, function (f) { return live3.indexOf(f) >= 0; }) === 1,
          '3 a 3D frame of 450 ms at rung 1, the guards on (the sand moving): too slow by its second frame\'s true time; only its two frames alone were ever sent, one at a time; the dearer rung is not tried', sg.cards.join(' | ') + ' | ' + live3.length + ' frames');
        else check(okg && sg.cards.length === 3 && !tripg.length && /3D sand: does not keep up/.test(sg.cards[1]) && live3.length > 4 && !/Not tried/.test(sg.notes), '3 control: the same phone in a quick run without ?guards=1 (the guards read 0): no trip, the run goes on', sg.cards.join(' | '));
        await pg.close();
      }
    }

    /* ---- 4 page 4's cases that still apply; the time; a resize ---- */
    if (want(4)) {
      var f = await open('&guards=1&still=1&only=flat&cost=0', { model: Object.assign({}, PHONE, { bootFirst: 3500 }) });
      check(await ready(f.page), '4 boot\'s first frame 3.5 s: the page starts');
      var s4 = await f.page.evaluate(screenOf);
      check(s4.q.length >= 2 && s4.q[1].sub >= s4.q[0].done - 2 && mostInFlight(s4.q, function () { return true; }) <= 2, '4 boot\'s first frame is alone: the second is submitted only once it is done',
        s4.q.slice(0, 3).map(function (x) { return Math.round(x.sub) + '-' + Math.round(x.done); }).join(', '));
      var boot4 = s4.steps.filter(function (x) { return /optics after the first frame asked/.test(x.what); });
      check(boot4.length === 1 && inFlightAt(s4.q, boot4[0].t + 1) === 0 && s4.canvas[0] === 24 && s4.canvas[1] === 52 && s4.cssBox[0] === '240px', '4 the page boots at k 1, and nothing is in flight when boot sets its quality', s4.canvas + ' ' + s4.cssBox);
      // a resize at idle: pause, the new size awaited, resume
      await f.page.setViewportSize({ width: 300, height: 600 });
      await f.page.waitForFunction(function () { return document.getElementById('scene').width === 30 && window.__fps.steps().some(function (x) { return /a resize/.test(x.what); }) && /^resume/.test(window.__fps.step()); }, null, { timeout: 20000, polling: 50 }).catch(function () {});
      await f.page.waitForTimeout(400);
      var s4r = await f.page.evaluate(screenOf), i4 = s4r.steps.map(function (x) { return x.what; }).lastIndexOf('a resize'), after4 = s4r.steps.slice(i4), ask4 = after4.filter(function (x) { return /setSize asked/.test(x.what); })[0];
      check(s4r.canvas[0] === 30 && s4r.canvas[1] === 60 && s4r.cssBox[0] === '300px' && ask4 && inFlightAt(s4r.q, ask4.t) === 0 && /pause begun/.test(after4[1].what) && s4r.q[s4r.q.length - 1].sub > after4[after4.length - 1].t,
        '4 a resize at idle: the loop paused, nothing in flight at the setSize, the canvas at the new size, the loop on again', s4r.canvas + ' | ' + after4.map(function (x) { return x.what; }).join(' > ').slice(0, 300));
      // a resize in a run: ignored; the run's end reads the window again
      await f.page.evaluate(function () { window.__fps.done = false; });
      await f.page.click('#b-go');
      await f.page.waitForFunction(function () { return /^rung 1/.test(window.__fps.step()); }, null, { timeout: 120000, polling: 20 }).catch(function () {});
      await f.page.setViewportSize({ width: 240, height: 520 });
      await done(f.page);
      await f.page.waitForFunction(function () { return window.__fps.step() === 'idle again'; }, null, { timeout: 20000, polling: 50 }).catch(function () {});
      var s4m = await f.page.evaluate(screenOf), tapI = s4m.steps.map(function (x) { return x.what; }).lastIndexOf('the tap'), run4 = s4m.steps.slice(tapI).map(function (x) { return x.what; });
      check(/flat sand only, no 3D sand \(\?only=flat\)/.test(s4m.text) && s4m.cards.length === 3 && !/3D/.test(s4m.cards.join(' ')) && !/3D sand, run/.test(s4m.text) && s4m.verdict === 'Could not tell: measure again' && s4m.plain === 'Only the flat sand was drawn (?only=flat): there is no 3D sand to compare.',
        '4 ?only=flat: no 3D sand is drawn, and the screen and the text say so', s4m.cards[0] + ' | ' + s4m.plain);
      check(/Rung 1: Light turned down: canvas 30 x 60 px/.test(s4m.text) && /Rung 2: Today's light: canvas 30 x 60 px/.test(s4m.text) && run4.indexOf('a resize') < 0, '4 a resize in a run is ignored: the rungs keep the size the run began with', (/Rung 2[^\n]*/.exec(s4m.text) || [''])[0]);
      var end4 = run4.slice(run4.indexOf('the run ended with a result'));
      check(s4m.canvas[0] === 24 && s4m.canvas[1] === 52 && s4m.cssBox[0] === '240px' && /setSize asked \(k 1: 24 x 52/.test(end4.join('\n')) && end4[end4.length - 1] === 'idle again',
        '4 ... and after the run the page reads the window again: back at k 1, today\'s light, the loop on', s4m.canvas + ' | ' + end4.join(' > ').slice(0, 300));
      // (the graphics lost with this result on screen)
      await f.page.evaluate(function () { window.__fps.loseDevice(); });
      await f.page.waitForFunction(function () { return window.__fps.lostAfter; }, null, { timeout: 20000, polling: 50 }).catch(function () {});
      var s4d = await f.page.evaluate(screenOf), st4d = await f.page.evaluate(stored);
      check(s4m.verdict && s4d.verdict === s4m.verdict && s4d.plain === s4m.plain && s4d.text.indexOf(s4m.text) === 0 && s4d.cards.length === s4m.cards.length,
        '4 lost with a result on screen: the large line, its sentences, the cards and the copied text stay', s4m.verdict + ' -> ' + s4d.verdict);
      check(/graphics stopped after this result\. Reload the page before measuring again/.test(s4d.after || '') && s4d.again === 'Reload' && /After it: The graphics stopped after this result/.test(s4d.text) && typeof st4d.lost === 'number' && st4d.skip === null,
        '4 ... with one line added, on screen and in the copied text, Reload, and when it was lost stored', s4d.after + ' | ' + s4d.again);
      await f.close();

      // the time ran out
      var g = await open('&guards=1&still=1&cap=0.1', { model: PHONE });
      await ready(g.page);
      var okG = await tap(g.page), s4g = await g.page.evaluate(screenOf);
      console.log('      ' + s4g.verdict + ' | ' + s4g.notes.replace(/\n/g, ' | '));
      check(okG && /Not tried: Today's light \(the time ran out\)\./.test(s4g.notes) && /the time limits times 0\.1 \(\?cap=0\.1\)/.test(s4g.text) && s4g.cards.length >= 1 && s4g.cards.length < 3 && !bad(s4g.all) && !bad(s4g.text),
        '4 the time limits a tenth as long (?cap=0.1): the dearest rung is not begun, "the time ran out"', s4g.notes);
      await g.close();

      // no answer from the graphics, and no loss
      var hg = await open('&guards=1&stall=1500', { model: Object.assign({}, PHONE, { hang: { rung: 0, drawing: '3d' } }) });
      await ready(hg.page);
      var okH = await tap(hg.page, 60000), s4h = await hg.page.evaluate(screenOf);
      console.log('      ' + s4h.verdict + ' | ' + s4h.where);
      check(okH && s4h.verdict === 'The graphics did not answer for 1.5 seconds. Reload the page and measure again.' && /^It stopped while: the light turned down, at a small size, 3D sand: /.test(s4h.where || '') && s4h.again === 'Reload' && s4h.heads[0] === 'Measured before the stop:' &&
        /the graphics did not answer: rung 0, 3D sand, run 1: first frame alone \(1\.5 s\)/.test(s4h.text) && /no answer from the graphics after 1500 ms \(\?stall=1500\)/.test(s4h.text) && !bad(s4h.all) && !bad(s4h.text),
        '4 a queue that never answers, with no loss told: the run stops after its bound, says so and where, and offers Reload', s4h.verdict + ' | ' + s4h.where + ' | ' + s4h.again);
      var qh = s4h.q.length;
      await hg.page.waitForTimeout(1500);
      var s4h2 = await hg.page.evaluate(screenOf);
      check(s4h2.q.length === qh && s4h2.steps[s4h2.steps.length - 1].what.indexOf('no answer') === 0, '4 ... and nothing more is asked of the graphics after it', (s4h2.q.length - qh) + ' frames more; last step: ' + s4h2.steps[s4h2.steps.length - 1].what);
      await hg.close();

      // storage
      var seeds = [['attempts "[null]", a skip that is not one', (function () { var o = {}; o[ATTEMPTS] = '[null]'; o[SKIP] = '[7]'; return o; })()],
        ['a time of loss far in the future and a breadcrumb that is not one', (function () { var o = {}; o[ATTEMPTS] = JSON.stringify([{ when: 'x', lostAt: Date.now() + 1e9 }, 7, 'a']); o[LOST] = String(Date.now() + 1e9); o[CRUMB] = '{"foo":1}'; o[SKIP] = '{"phase":7}'; return o; })()]];
      for (var i = 0; i < seeds.length; i++) {
        var h = await open('&only=flat&cost=0&still=1', { seed: seeds[i][1], model: PHONE });
        var up = await h.page.waitForFunction(function () { return window.__fps && window.__fps.ready; }, null, { timeout: 60000, polling: 100 }).then(function () { return true; }, function () { return false; });
        var s6 = await h.page.evaluate(screenOf);
        check(up && s6.go.text === 'Measure' && !s6.go.disabled && !h.errs.length && !/undefined|null|NaN/.test([s6.prev, s6.line, s6.intro].join(' ')),
          '4 ' + seeds[i][0] + ': the page starts, Measure can be tapped, nothing says "undefined"', JSON.stringify(s6.go) + ' | ' + s6.prev + ' | ' + h.errs.join(' | '));
        if (i === 1) check(s6.prev === 'The last run did not finish.', '4 ... and the breadcrumb without a step is said without one', s6.prev);
        await h.close();
      }
    }

    /* ---- 5 the arithmetic ---- */
    if (want(5)) {
      var p5 = await open('&only=flat&cost=0&still=1', { model: PHONE });
      await p5.page.waitForFunction(function () { return window.__fps && window.__fps.calc; }, null, { timeout: 60000, polling: 50 });
      var r = await p5.page.evaluate(function () {
        var c = window.__fps.calc, rep = function (v, k) { var a = []; for (var i = 0; i < k; i++) a.push(v); return a; };
        var win = function (ms, display) { return { ms: ms, display: display, held: c.held(ms, display), frames: 120, drawn: 100 }; };
        var part = function (ms, display, rounds, trip) { return { win: trip ? null : win(ms, display), rounds: rounds || [], trip: trip || null }; };
        var D = function (ms, display, rounds, trip) { return c.drawingOf([part(ms, display, rounds, trip), part(ms, display, rounds, trip)]); };
        var rounds = function (T1, TN, N) { return rep({ T1: T1, TN: TN, N: N }, 2); };
        var fits = D(17.0, 17.0, rounds(10, 100, 12)), fits3 = D(17.0, 17.0, rounds(12, 122, 12)), same3 = D(17.0, 17.0, rounds(10.5, 100.9, 12));
        var nofit = D(21, 17.0, rounds(21, 250, 12)), nofit3 = D(25, 17.0, rounds(25, 300, 12)), edge3 = D(17.9, 17.0), over3 = D(18.1, 17.0);
        var slow3 = D(0, 0, [], { kind: 'M2', ms: 500, how: 'x' }), m3 = D(0, 0, [], { kind: 'M3', ms: 1600, how: 'x' });
        var one3 = c.drawingOf([part(17.0, 17.0), part(19.5, 17.0)]);
        var rows = []; for (var i = 0; i < 121; i++) rows.push({ t: 1000 + i * 16.7, drawn: i % 2 === 0 });
        var two = [{ t: 0, drawn: true }, { t: 16.7, drawn: true }]; for (var j = 2; j < 36; j++) two.push({ t: j * 16.7, drawn: false });
        var L = function (o) { var x = c.largeLine(o); return x.id + ' ' + x.says + ' @' + x.rung; };
        return {
          n: [8, 30, 100, 400, 401, NaN].map(c.nFor),
          cost: c.costOf(rep({ T1: 33.3, TN: 250, N: 9 }, 3), true), costNotHeld: c.costOf(rep({ T1: 33.3, TN: 250, N: 9 }, 3), false), costTwo: c.costOf(rep({ T1: 33.3, TN: 250, N: 9 }, 2), true),
          costSand: c.costOf(rep({ T1: 9, TN: 53, N: 12 }, 3), false, false), costNeg: c.costOf(rep({ T1: 50, TN: 40, N: 12 }, 3), true),
          held: [c.held(17.5, 17.0), c.held(17.6, 17.0), c.held(17.1, 16.0), c.held(17.3, 16.0), c.held(33.4, 33.3), c.held(NaN, 17)],
          window: c.windowOf(rows), windowTwo: c.windowOf(two),
          cls: [fits.cls, nofit.cls, edge3.cls + (edge3.edge ? ' edge' : ''), over3.cls + (over3.over ? ' over' : ''), slow3.cls, m3.cls, one3.cls + (one3.over ? ' over' : '') + ' ' + one3.heldN],
          adds: [c.addsOf(nofit, nofit3), c.addsOf(fits, fits3), c.addsOf(fits, same3), c.addsOf(fits, edge3), c.addsOf(fits, slow3)],
          sandSlow: L({ sand: nofit, rungs: [{ flat: fits, d3: fits3 }], lowPower: false }), sandOk: L({ sand: fits, rungs: [{ flat: fits, d3: fits3 }], lowPower: false }),
          flatNofit: L({ sand: fits, rungs: [{ flat: nofit, d3: nofit3 }, { flat: nofit, d3: slow3 }], lowPower: false }),
          costs: L({ sand: fits, rungs: [{ flat: fits, d3: fits3 }, { flat: fits, d3: over3 }, { flat: fits, d3: slow3 }], lowPower: false }),
          edge: L({ sand: fits, rungs: [{ flat: fits, d3: fits3 }, { flat: fits, d3: edge3 }], lowPower: false }), over: L({ sand: fits, rungs: [{ flat: fits, d3: over3 }], lowPower: false }),
          m3: L({ sand: fits, rungs: [{ flat: fits, d3: m3 }], lowPower: false }), slow: L({ sand: fits, rungs: [{ flat: fits, d3: slow3 }], lowPower: false }),
          one: L({ sand: fits, rungs: [{ flat: fits, d3: one3 }], lowPower: false }),
          low: L({ sand: fits, rungs: [{ flat: fits, d3: fits3 }], lowPower: true }), mixed: L({ sand: fits, rungs: [{ flat: fits, d3: fits3 }, { flat: nofit, d3: nofit3 }], lowPower: false }),
          trust: [c.passTrusted([5, 6, 7], 20), c.passTrusted([5, -1], 20), c.passTrusted([5, NaN], 20), c.passTrusted([1, 1], 200), c.passTrusted([200, 200], 20), c.passTrusted([], 20)]
        };
      });
      await p5.close();
      var near = function (v, w, tol) { return typeof v === 'number' && Math.abs(v - w) <= (tol || 0.01); };
      check(r.n.join() === '12,10,3,2,0,0', '5 N for T1 8, 30, 100, 400, 401 ms: 12, 10, 3, 2, 0 (and 0 for no figure)', r.n.join());
      check(near(r.cost.A, 27.09, 0.005) && near(r.cost.cost, 27.3, 0.01) && r.cost.has === true && near(r.cost.E, 6.2125, 0.001) && near(r.cost.S, 16.7 / 8, 0.001), '5 T1 33.3, TN 250, N 9: A 27.09, E 6.21, cost 27.3, step S 2.09', JSON.stringify(r.cost));
      check(r.costNotHeld.has === false && r.costTwo.has === false && r.costNeg.has === false && near(r.costSand.cost, 4) && r.costSand.E === 0 && r.costSand.has === true,
        '5 no cost: over 16.7 with no window held, under 3 rounds, A not above 0 (controls: the same rounds with a window held have one); the sand alone\'s cost is A', JSON.stringify([r.costNotHeld.has, r.costTwo.has, r.costNeg.has, r.costSand.cost]));
      check(r.held.join() === 'false,true,false,true,false,false', '5 held: over max(17.2, display / 0.97): 17.5 on a 17.0 display is not, 17.6 is; 17.1 on a 16.0 display is not, 17.3 is; 33.4 at 30 a second is not', r.held.join());
      check(near(r.window.ms, 33.4) && near(r.window.display, 16.7) && r.window.held === true && r.window.drawn === 61 && r.windowTwo.held === true && r.windowTwo.few === true && r.windowTwo.ms > 200,
        '5 a window: ms a frame = (last drawn - first drawn) / (drawn - 1); two frames sent one after the other and no more are not a rate of 16.7 (control: by the formula they would be)', JSON.stringify([r.window, r.windowTwo]));
      check(r.cls.join() === 'fits,nofit,nofit edge,nofit over,slow,notmeasured,nofit 1', '5 the classes: keeps up, does not, at the edge (held by under 1.0 ms), held by over it, too slow (M2), not measured (M3)', r.cls.join());
      check(r.adds[0].by === 'frames' && near(r.adds[0].ms, 4) && near(r.adds[0].pct, 19.05, 0.01) && r.adds[1].by === 'work' && r.adds[1].none === false && near(r.adds[1].ms, 1.824, 0.005) &&
        r.adds[2].by === 'work' && r.adds[2].none === true && near(r.adds[2].S, 16.7 / 11, 0.001) && r.adds[3] === null && r.adds[4] === null,
        '5 3D adds: by the frames drawn when both do not keep up; else by the work alone; under the step S: none that shows; no cost: not measured', JSON.stringify(r.adds));
      check(r.sandSlow === '0 The sand alone is too slow on this phone @-1' && /^2 /.test(r.sandOk), '5 the sand alone does not keep up: line (0) (control: with it keeping up, line (2))', r.sandSlow + ' | ' + r.sandOk);
      check(r.flatNofit === '3 The light is too slow on this phone @0' && r.costs === '1 The 3D sand costs frame rate @1', '5 the flat sand not keeping up at every rung is never (1): the light is too slow (control: flat keeps up, 3D held by over 1.0 ms: (1), at the lightest such rung)', r.flatNofit + ' | ' + r.costs);
      check(r.edge === '2 The 3D sand fits in a frame @1' && r.over === '1 The 3D sand costs frame rate @0', '5 a 3D sand held by under 1.0 ms gives (2), at the dearest rung (control: held by 1.1 ms gives (1))', r.edge + ' | ' + r.over);
      check(r.m3 === '4 Could not tell: measure again @-1' && r.slow === '1 The 3D sand costs frame rate @0' && /^4 /.test(r.one), '5 a first frame over its limit (M3) is never (1) (control: a slow second frame, M2, is); held in one window of two is not (1) either', r.m3 + ' | ' + r.slow + ' | ' + r.one);
      check(r.low === '4 Could not tell: measure again @-1' && r.mixed === '2 The 3D sand fits in a frame @0', '5 Low Power Mode gives (4) (control: the same without it, (2)); both fit at rung 0 and neither at rung 1: (2) at rung 0', r.low + ' | ' + r.mixed);
      check(r.trust.join() === 'true,false,false,false,false,false', '5 a pass-time frame is trusted only with finite times not below 0 whose sum fits the wall time', r.trust.join());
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
