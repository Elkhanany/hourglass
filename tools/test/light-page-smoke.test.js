/*
 * The light test page (lab/light/), headless, with WebGPU in software (SwiftShader): a smoke run
 * of every section in ?quick=1 (seconds, not minutes) on the 1-minute glass. It checks that the
 * page works and fills its results, not what anything costs: SwiftShader is not a phone.
 * Browser runs on this machine go one at a time under the heavy lock (see docs/testing.md); run-all
 * runs this only when its filter names "light".
 *
 *  1 load     ready, no page error; Real sand's build is the one the page expects; the light is
 *             the engine, its build named; the start's times and every pipeline's, Real sand's and
 *             the light's; the first open is cold; before the start the sections' buttons say
 *             "Starting..." and cannot be tapped, and a Copy results then says the page had not
 *             started; at rest the busy bar is not on screen (control: during a measure it is), the
 *             page's files say one build, nothing is offered from an earlier open, section 7 names
 *             the sections to do and where those not for here are done, and the top's guide names only
 *             section 5 next on a computer
 *  8 errors   a GPU error no error scope catches reaches the results, each kind once with its count
 *             (control: none before it); after Lose the device, the new device's too
 *  1c costs   Costs by its own button (its first run on the page), stopped at the bake slice (?quick=1's
 *             hook): the slices not reached say "stopped before it", no row "null"
 *  1b quick   Measure the quick ones by its button, Stop during "one submit a frame against two":
 *             they end there (the probe is not drawn), the sand is put back, the bar goes and says
 *             nothing stale; the first measure of Costs made to fail (?quick=1's hook) says so in its
 *             place, the next is measured, and no row is left without its number; the results are
 *             kept for the next open after each measure (localStorage, this open's own record); a
 *             Copy results just before them: its "Copied" note and its text go, and section 7 says there
 *             is something new to copy; the failed measure's line says what to do
 *  2 device   the adapter, its features and limits, the canvas format; which of the app's reasons
 *             would stop Real sand here (a fallback adapter: SwiftShader is one) and the self-test
 *  3 live     the glass runs: the sand moves on, frames are drawn through the light, and the grains
 *             land in the light's sand layer (control: the layer emptied, nothing there); they are
 *             drawn sunlit, as the app draws them by default (a relief pass a frame, the light's
 *             sandLight; the sand alone, in the long run, by the app's key; control: switched off,
 *             no relief pass, the page as it was)
 *  4 fence    the light's frame throws: the light goes off and says why, Real sand carries on
 *             (control: before, the light is on)
 *  5 sections rhythm, costs, the probe (twice: the same numbers; its regions differ: sand is not
 *             wall), brighter than white (answered by the test), thirty minutes in seconds (each
 *             phase ends on a whole minute of the quick run's own clock: no one-frame minute, the bar
 *             never past its last second), a lost device rebuilt (the bar up from the start to the
 *             new device's first frame, without Stop); each fills its fields; then every field is
 *             filled, the summary names each section and the JSON after it parses (control: a field
 *             taken out is named); the bursts' targets carry their scale, as burstTarget sizes them
 *             within the device's largest texture; the page's own measures make no GPU error no
 *             scope catches; section 5 is made again on the new device after Lose the device
 *             (control: right after it, the old one's are gone); the page hidden 1.5 s during the
 *             thirty minutes: its hidden time is a field the summary states
 *  9 lost     the device lost by itself during the long run (?quick=1's hook): the run ends at once,
 *             its segment and minute under way dropped, the sections come back, the bar stays saying
 *             what happened and what to do (without Stop), as every section's button does; Copy
 *             results can be tapped and has the run; Lose the device says why it cannot run
 *  6 reload   a second open is warm (control: the first was cold); results copied are not offered
 *             again, but kept; an open's results are offered at a later open and its Copy marks them
 *             copied, earlier opens' records untouched, its text box hidden and the top's buttons on the
 *             first screen; a run that never ended is reported at the next open, once (control: none
 *             without one)
 *  7 no GPU   without WebGPU the page says what it needs and that Real sand would stop for it, and
 *             every section's button that the page did not start (control: with it they measure); a
 *             page whose stamp, or one of whose modules, is another build's says to wait 10 minutes
 *             and reload (control: the page as served says nothing); two tabs of the page each say the
 *             other is open (control: one alone says nothing); no page error in the whole run (control:
 *             one made is seen)
 * 10 losses   the device lost by itself, each on a page of its own: during a measure of section 3 (the
 *             measure dropped, never a number; R1 not judged; the summary names it; no row left
 *             without its number), during Lose the device's rebuild (the rebuild dropped, the frames
 *             not started again), and while the long run waits for its wake lock (the page at rest and
 *             saying what to do, not frozen); with earlier opens' results offered, the top in view and
 *             their Copy and Copy results on screen
 * 11 dead     where reading storage throws, the page works all the same; a file of the page that does
 *             not load is said ("The page did not load: reload it."), and Copy results copies that;
 *             the graphics not back after Lose the device: the rebuild's row, the summary and section 7
 *             say it failed and why, and Copy results is on screen
 * 12 cut      a long run cut short by closing its page (a new session, as the Home Screen app's) and
 *             by a reload: the next open says so and R7 judges it; the run's offered results say it
 *             was under way; another tab's run under way (its lock held) is left alone (control: a
 *             page whose lock query is broken takes it for one cut short)
 * 13 slow     a slow phone (page 6), by ?quick=1's pretended device (the work is submitted as it is; the page is told another
 *             time): a unit of 232 ms is measured 1 against 3, never more than 3 composites in a command buffer, and the bar,
 *             the row and the summary say so; 500 ms by single frames; 2000 ms not at all, and no composite reaches the 3x
 *             target (control: the run of case 5, on the software adapter with no device pretended, keeps the sizes asked
 *             for); the long run's burst the same way; the live loop keeps one frame in flight after a slow frame and
 *             switches the light off after one too slow (control: before, two, and the light on); the thirty minutes say
 *             first that the device is slow and start at a second tap; after the graphics stopped by themselves the next
 *             open's buttons wait and say so, Copy results does not (control: a page asked for no wait)
 *
 *   node tools/test/light-page-smoke.test.js [--port 9825] [--out file.json] [--rebase]
 *     --out: SwiftShader's probe region means and the results, written there
 *     --rebase: SwiftShader's probe region means for this light build written to
 *       lab/light/probe-baseline.json, which the page sets a phone's beside; without it, this
 *       run's must match that file's (it is of another light build: run with --rebase)
 */
'use strict';
var path = require('path');
var fs = require('fs');
var srv = require('./lib/static-server.js');
var playwright = require('playwright');

function arg(name, def) { var i = process.argv.indexOf(name); return i > 0 && i + 1 < process.argv.length ? process.argv[i + 1] : def; }
var PORT = parseInt(arg('--port', process.env.PORT || '9825'), 10);
var OUT = arg('--out', '');
var REBASE = process.argv.indexOf('--rebase') > 0;
var BASELINE = path.join(require('./lib/paths.js').ROOT, 'lab', 'light', 'probe-baseline.json');
var ROOT = require('./lib/paths.js').ROOT;
var URL0 = 'http://127.0.0.1:' + PORT + '/lab/light/?quick=1&offscreen=1';
var count = 0, failures = 0, t0 = Date.now();
function check(ok, what, detail) {
  count++; if (!ok) failures++;
  console.log((ok ? 'ok    ' : 'FAIL  ') + what + (detail !== undefined && detail !== '' ? '  — ' + String(detail).slice(0, 600) : ''));
  return ok;
}
/** p, or an error after ms (its timer cleared once p settles, so that a finished run exits at once). */
function within(p, ms, what) {
  var tm = null;
  return Promise.race([p, new Promise(function (_, j) { tm = setTimeout(function () { j(new Error(what + ': nothing after ' + ms / 1000 + ' s')); }, ms); })])
    .finally(function () { clearTimeout(tm); });
}
var BUILD = (/export const BUILD = '([^']+)'/.exec(fs.readFileSync(path.join(ROOT, 'realsand', 'build.mjs'), 'utf8')) || [])[1];
var LIGHT_BUILD = (/export const LIGHT_BUILD = '([^']+)'/.exec(fs.readFileSync(path.join(ROOT, 'lab', 'light', 'engine', 'light.mjs'), 'utf8')) || [])[1];
var PAGE = (/export const PAGE_BUILD = '([^']+)'/.exec(fs.readFileSync(path.join(ROOT, 'lab', 'light', 'measure.mjs'), 'utf8')) || [])[1];
/** What the section buttons say when the page did not start (measure.mjs notStartedSays, nothing offered). */
var NOT_STARTED = 'The page did not start: tap Copy results and send it.';
/** What stands in place of a measure under way when the graphics stopped by themselves (measure.mjs DROPPED). */
var DROPPED = 'n/a: the graphics stopped during it';
/** What the page says once the graphics stopped by themselves, in a browser tab (measure.mjs stoppedSays); offer: an earlier open's results are shown. */
function stoppedSays(at, offer) { return 'The graphics stopped' + at + '. Your results so far are kept: ' + (offer ? 'first tap Copy on the earlier results at the top and send them; then ' : '') + 'tap Copy results, send it, then reload.'; }
/** The page as the owner sees it: the busy bar, the sections, the lines and buttons that speak (null where an element is not there). */
function domOf() {
  var $ = function (id) { return document.getElementById(id); }, t = function (id) { var e = $(id); return e ? e.textContent : null; }, b = $('busy'), st = $('b-stop');
  return { measuring: document.body.classList.contains('measuring'), busyShown: b ? getComputedStyle(b).display !== 'none' : null, busyText: t('busy-text'),
    stopShown: st ? !st.hidden && getComputedStyle(st).display !== 'none' : null, sections: $('sections') ? getComputedStyle($('sections')).visibility : null,
    status: t('status'), left: t('r-left'), mix: t('mix'), tabs: t('tabs'), where: t('where'), guide: t('guide'), lastHidden: $('last') ? $('last').hidden : null,
    lastSays: Array.prototype.map.call(document.querySelectorAll('#last p[id^="last-says"]'), function (p) { return p.textContent; }),
    quick: t('b-quick'), loss: t('b-loss'), costs: t('b-costs'), question: $('question') ? !$('question').hidden : null };
}
/**
 * Whether each button (by id) is on the first screen as the owner sees it: inside the window, below the busy bar when it shows,
 * and the element at its centre (nothing over it). { id: true, or where it is }.
 */
function seenOf(ids) {
  var out = {}, b = document.getElementById('busy'), bar = b && getComputedStyle(b).display !== 'none' ? b.getBoundingClientRect().bottom : 0;
  ids.forEach(function (id) {
    var e = document.getElementById(id);
    if (!e) { out[id] = 'none'; return; }
    var r = e.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    out[id] = r.top >= bar && r.bottom <= innerHeight && r.height > 0 && (hit === e || e.contains(hit)) ? true : Math.round(r.top) + '-' + Math.round(r.bottom) + ' of ' + innerHeight + (bar ? ', bar to ' + Math.round(bar) : '');
  });
  return out;
}
/** The section whose top is nearest the scroll position: the one in view. */
function inViewOf() {
  var s = document.getElementById('sections'), best = null, d = 1e9;
  if (!s) return null;
  Array.prototype.forEach.call(s.querySelectorAll(':scope > section'), function (x) { var k = Math.abs(x.offsetTop - s.scrollTop); if (k < d) { d = k; best = x.id; } });
  return best;
}
/** A section's rows as the page shows them: [[label, value]]. */
function rowsOf(id) { return Array.prototype.map.call(document.querySelectorAll('#' + id + ' .kv'), function (d) { return [d.children[0].textContent, d.children[1].textContent]; }); }
/** The results each open kept for later opens (test.mjs: one record an open, keyed by its start), by its start's time. */
function keptOf() {
  var out = {};
  try { for (var i = 0; i < localStorage.length; i++) { var k = localStorage.key(i); if (k.indexOf('hourglass-light-kept:') === 0) out[k.slice(21)] = JSON.parse(localStorage.getItem(k)); } } catch (e) { return 'unreadable'; }
  return out;
}
/** The JSON of a Copy results text. */
function jsonOf(text) { return JSON.parse(text.slice(text.indexOf('\n\n{') + 2)); }
/** A tap on a button as the owner taps it: true, or why it could not be tapped (a check says it; the run goes on). */
function tap(pg, sel) { return pg.click(sel, { timeout: 10000 }).then(function () { return true; }, function (e) { return 'not tapped: ' + String(e && e.message || e).split('\n')[0]; }); }
/** Until the page is at rest (nothing measuring), up to ms. */
function atRest(pg, ms) { return pg.waitForFunction(function () { return !document.body.classList.contains('measuring'); }, null, { timeout: ms || 240000, polling: 250 }).catch(function () {}); }
/** Until the busy bar's text matches re (a string), up to ms; false when it did not. */
function barSays(pg, re, ms) { return pg.waitForFunction(function (r) { var e = document.getElementById('busy-text'); return !!e && new RegExp(r).test(e.textContent); }, re, { timeout: ms || 180000, polling: 50 }).then(function () { return true; }, function () { return false; }); }
/** The bar, Stop, the sections and the question, sampled every 100 ms from now (barsOf: each change once). */
function sampleBar() {
  window.__bars = [];
  window.__barT = setInterval(function () {
    var $ = function (id) { return document.getElementById(id); };
    window.__bars.push({ text: getComputedStyle($('busy')).display !== 'none' ? $('busy-text').textContent : null, stop: !$('b-stop').hidden, sections: getComputedStyle($('sections')).visibility, question: !$('question').hidden });
  }, 100);
}
function barsOf() {
  clearInterval(window.__barT);
  var out = [], last = '';
  (window.__bars || []).forEach(function (b) { var k = JSON.stringify(b); if (k !== last) out.push(b); last = k; });
  return out;
}

async function main() {
  var server = srv.start(PORT, ROOT);
  var browser = await playwright.chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader'] });
  var ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  var page = await ctx.newPage(), errors = [], pageErrors = [];
  page.on('pageerror', function (e) { errors.push(e.message); pageErrors.push(e.message); });
  page.on('console', function (m) { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  var L = function (fn, a, ms, what) { return within(page.evaluate(fn, a), ms || 120000, what || 'the page'); };
  var ctx2 = null, ctx3 = null, ctx4 = null, ctx5 = null, ctx6 = null;
  try {
    /* ---- 1 load ---- */
    await page.goto(URL0);
    // (before the start: the sections' buttons say "Starting..." and cannot be tapped; Copy results can, and says the page had not started)
    var early = await page.evaluate(function () {
      var b = function (id) { var e = document.getElementById(id); return e ? { text: e.textContent, disabled: e.disabled } : null; };
      return { quick: b('b-quick'), costs: b('b-costs'), loss: b('b-loss'), long: b('b-long'), copy: b('b-copy-top'), started: !!(window.__light && window.__light.results().start.firstFrameMs) };
    });
    var tEarly = await tap(page, '#b-copy-top');
    await page.waitForTimeout(600);
    var earlyNote = await page.evaluate(function () { return document.getElementById('copy-note').textContent; }), earlyText = await page.evaluate(function () { return document.getElementById('results-text').value; });
    var r = await L(function () { return window.__light.ready; }, null, 180000, 'ready');
    console.log('adapter: ' + JSON.stringify(r.device.adapter) + ', fallback ' + r.device.fallback + '; first frame ' + Math.round(r.start.firstFrameMs) + ' ms');
    var groups = {};
    (r.start.pipelines || []).forEach(function (p) { groups[p.group] = (groups[p.group] || 0) + 1; });
    check(errors.length === 0, 'the page loads with no error', errors.slice(0, 3).join(' | '));
    check(r.meta.sand === BUILD && r.meta.sandExpected === BUILD && r.meta.lightKind === 'engine' && LIGHT_BUILD && r.meta.light === LIGHT_BUILD && r.meta.quick === true && r.meta.where === 'browser tab',
      'Real sand\'s build ' + BUILD + ' is the page\'s; the light is the engine (' + r.meta.lightKind + ' ' + r.meta.light + ', lab/light/engine/light.mjs says ' + LIGHT_BUILD + '); quick; opened in a browser tab', JSON.stringify(r.meta).slice(0, 300));
    check(r.start.kind === 'cold' && r.start.opens === 1 && r.start.adapterMs >= 0 && r.start.deviceMs > 0 && r.start.sandPipelinesMs > 0 && r.start.lightPipelinesMs > 0 &&
          r.start.bakeMs > 0 && r.start.firstFrameMs > r.start.sandPipelinesMs && groups.sand >= 10 && groups.light >= 3,
      'the start: cold (the first open), the adapter, the device, Real sand\'s ' + groups.sand + ' pipelines and the light\'s ' + groups.light + ', the bake, the first frame after them',
      JSON.stringify({ kind: r.start.kind, sand: r.start.sandPipelinesMs, light: r.start.lightPipelinesMs, bake: r.start.bakeMs, first: r.start.firstFrameMs }));

    // at rest: the busy bar not on screen, the files of one build, nothing offered, section 7 naming what is to do here and where the rest is done
    var d0 = await L(domOf), k0 = await L(keptOf), own0 = k0 && typeof k0 === 'object' ? k0[r.meta.when] : null;
    var labels = await page.evaluate(function () { return ['b-quick', 'b-costs', 'b-loss', 'b-long'].map(function (id) { var e = document.getElementById(id); return [e.textContent, e.disabled]; }); });
    check(early.quick && early.quick.text === 'Starting...' && early.quick.disabled && early.costs.text === 'Starting...' && early.costs.disabled && early.loss.disabled && early.long.disabled && !early.started &&
          early.copy.text === 'Copy results' && !early.copy.disabled && tEarly === true && earlyNote === 'Copied, but the page had not started yet: copy again once the glass shows.' &&
          /^The page had not started yet: copy again once the glass shows\.\nLight test \(page /.test(earlyText) && r.costs.composite === null &&
          labels[0][0] === 'Measure the quick ones (about 2 minutes)' && !labels[0][1] && labels[1][0] === 'Measure (about a minute)' && !labels[1][1] && labels[3][0] === 'Start (30 minutes)',
      'before the start the sections\' buttons say "Starting..." and cannot be tapped (f2e4293\'s could, and said to wait in a line off screen); Copy results can, and says the page had not started yet ("' + earlyNote + '"); once started, the buttons read their labels',
      JSON.stringify({ early: early, note: earlyNote, after: labels }));
    check(!d0.busyShown && d0.busyText === '' && r.meta.files === 'one build' && d0.mix === '' && d0.tabs === '' && d0.lastHidden === true && d0.where === 'You are in: browser tab.' &&
          Object.keys(k0).length === 1 && own0 && own0.copiedAt && /^The page had not started yet/.test(own0.text) &&
          d0.left === 'Still to do: 0 Lose the device (on the iPhone), 2 Rhythm, 3 Costs, 4 Thirty minutes (on the iPhone, from the Home Screen), 5 Brighter than white, 6 Same picture.',
      'at rest the busy bar is not on screen (control below: during a measure it is), the page\'s files say one build, no other tab, nothing offered (the early Copy\'s record, this open\'s own, is marked copied), section 7 names the sections to do and where the iPhone\'s are done, a computer is not told of a Home Screen', JSON.stringify(d0));
    check(d0.guide === 'The quick ones take about 2 minutes. Then section 5 (your answer). Sections 0 and 4 are for the iPhone. Each section below is one screen: scroll down.',
      'at rest on a computer the top\'s guide names section 5 next and says sections 0 and 4 are for the iPhone (ecac710\'s line sent the PC to both, against section 7: the walk\'s D)', d0.guide);

    /* ---- 8 errors: a GPU error no scope catches ---- */
    var gpuErrs = function () { return L(function () { return window.__light.results().errors.filter(function (e) { return /GPU error/.test(e); }); }); };
    var ge0 = await gpuErrs();
    await L(function () { window.__light.gpuError(); window.__light.gpuError(); });
    await page.waitForFunction(function () { return window.__light.results().errors.some(function (e) { return /GPU error \(2 times\)/.test(e); }); }, null, { timeout: 20000, polling: 200 }).catch(function () {});
    var ge1 = await gpuErrs();
    check(ge0.length === 0 && ge1.length === 1 && /^a GPU error \(2 times\): Texture size .*exceeded maximum/.test(ge1[0]),
      'a GPU error no scope catches (a texture larger than the device allows) reaches the results, once with its count; none before it (control)', JSON.stringify({ before: ge0, after: ge1 }));

    /* ---- 2 device ---- */
    var d = r.device, rw = d.realWhy;
    check(d.gpu === true && d.adapter && typeof d.features['shader-f16'] === 'boolean' && typeof d.features['timestamp-query'] === 'boolean' && d.limits.maxTextureDimension2D >= 8192 &&
          /^(bgra|rgba)8unorm$/.test(d.format) && d.deviceError === 'none' && typeof d.hdrMedia === 'boolean' && d.dpr === 1 && d.viewport.w === 390,
      'this device: the adapter, its four features, its limits, the canvas format ' + d.format + ', the device opened with ' + JSON.stringify(d.granted), JSON.stringify(d.features));
    var st = (rw.checks || []).filter(function (c) { return c.code === 'selftest'; })[0];
    check(st && st.ok === true && (d.fallback ? rw.stops && rw.code === 'fallback' && /too slow/.test(rw.says) : !rw.stops),
      'the app\'s reasons, in its order: the self-test passes, and ' + (d.fallback ? 'SwiftShader, a fallback adapter, would stop Real sand in the app ("' + rw.says + '")' : 'Real sand would run'), JSON.stringify(rw.checks));

    /* ---- 3 live ---- */
    var a = await L(function () { return window.__light.live(); });
    await L(function () { return window.__light.frames(3); }, null, 120000, 'three frames');
    var b = await L(function () { return window.__light.live(); });
    check(a.on && b.lightOn && b.mode === 'light' && b.simTime > a.simTime && b.count > 1000 && b.stats.passes >= 1 && b.stats.errors === 0,
      'the glass runs: ' + b.count + ' points, the sand ' + (b.simTime - a.simTime).toFixed(3) + ' s on in three frames, drawn through the light (' + b.stats.passes + ' passes a frame)', JSON.stringify(b.stats));
    await L(function () { return window.__light.clearSand(); });
    var empty = await L(function () { return window.__light.sandCoverage(); });
    await L(function () { window.__light.resume(); return window.__light.frames(2); }, null, 120000, 'two frames');
    var full = await L(function () { return window.__light.sandCoverage(); });
    check(empty.covered === 0 && full.covered > 2000,
      'the grains land in the light\'s sand layer (' + full.w + ' x ' + full.h + '): ' + full.covered + ' pixels of sand after two frames; emptied, none (control)', JSON.stringify({ empty: empty.covered, full: full.covered }));
    // the sunlit sand: the grains drawn as the app draws them by default (its lit shading and the relief's passes each frame)
    var s0 = await L(function () { return window.__light.sandLit(); });
    await L(function () { return window.__light.frames(2); }, null, 120000, 'two frames lit');
    var s1 = await L(function () { return window.__light.sandLit(false); });
    await L(function () { return window.__light.frames(2); }, null, 120000, 'two frames unlit');
    var s2 = await L(function () { return window.__light.sandLit(); });
    var s3 = await L(function () { return window.__light.sandLit(true); });
    await L(function () { return window.__light.frames(1); }, null, 120000, 'a frame lit again');
    var s4 = await L(function () { return window.__light.sandLit(); });
    check(s0.on && s0.canLight.layer && s1.relief.layer >= s0.relief.layer + 2 && /^sunlit/.test(r.meta.sandLight) && s0.key && Math.abs(Math.hypot.apply(null, s0.half) - 1) < 1e-9,
      'the grains in the light\'s layer are drawn sunlit, as the app draws them by default: a relief pass a frame (' + (s1.relief.layer - s0.relief.layer) + ' in two frames and more), lit by the light\'s sandLight; the summary says so',
      JSON.stringify({ s0: s0, s1: s1.relief }));
    check(s2.on === false && s2.relief.layer === s1.relief.layer && /^unlit/.test(s2.says) && s4.relief.layer > s3.relief.layer,
      'control: switched off, two frames draw no relief pass (the page as it was) and the summary says unlit; on again, they come back', JSON.stringify({ off: [s1.relief, s2.relief], on: [s3.relief, s4.relief] }));

    /* ---- 1c Costs by its own button (its first run here: a run keeps the values of an earlier one it does not reach), stopped at
     *         the bake slice: section 3's rows say what was not reached, never "null" ---- */
    await L(function () { if (window.__light.stopAt) window.__light.stopAt('bake-slice'); document.getElementById('s3').scrollIntoView(); });
    var tc3 = await tap(page, '#b-costs'), inCosts = await barSays(page, '^Costs', 120000);
    await atRest(page);
    var rows1c = await L(rowsOf, 'r-costs'), r1c = await L(function () { return window.__light.results(); });
    var row1c = function (label) { var x = rows1c.filter(function (y) { return y[0] === label; })[0]; return x ? x[1] : null; };
    check(tc3 === true && inCosts && /^-?\d+\.\d{3} ms$/.test(row1c('a bake slice') || '') && row1c('a caustic slice') === 'stopped before it' && row1c('the shadow map') === 'stopped before it' &&
          r1c.costs.causticSlice === null && r1c.costs.substep === null && rows1c.every(function (x) { return !/\bnull\b|undefined/.test(x[1]); }),
      'Costs by its own button, stopped at the bake slice: the bake slice measured, the caustic slice and the shadow map "stopped before it", no row "null" (ecac710 printed "null": the recheck\'s B5)', rows1c.slice(-3).map(function (x) { return x.join(': '); }).join(' | '));
    var tcp = await tap(page, '#b-copy-top');
    await page.waitForTimeout(600);
    var s7c = await L(function () { var n = document.getElementById('copy-note'), b = document.getElementById('results-text'); return { note: n.textContent, boxHidden: b.hidden }; });

    /* ---- 1b the quick ones, by their button, and Stop during "one submit a frame against two" ---- */
    // (the first measure of section 3 fails, as WebKit's first f16 composite might: the next must still be measured; Stop comes
    // during the measure that runs the sand on: the sand must be put back as it was)
    await L(function () { window.__light.failOnce('composite'); });
    var up0 = await L(function () { return window.__light.sandUploads(); });
    var tq = await tap(page, '#b-quick');
    var atSubmits = await barSays(page, '^Costs: one submit a frame against two', 240000);
    var dq = await L(domOf), ts = await tap(page, '#b-stop');
    await atRest(page);
    await page.waitForTimeout(2000);                          // (the probe, were it next, would have begun)
    var dq2 = await L(domOf);
    await atRest(page);                                       // (and whatever they went on to is done: the test goes on from a page at rest)
    var rq = await L(function () { return window.__light.results(); }), kq = (await L(keptOf))[rq.meta.when], up1 = await L(function () { return window.__light.sandUploads(); });
    check(tq === true && atSubmits && ts === true && dq.measuring && dq.busyShown && dq.stopShown && dq.sections === 'hidden' && !dq2.measuring && !dq2.busyShown && dq2.busyText === '' && dq2.sections === 'visible' &&
          !!rq.rhythm.kind && rq.probe.regions === null && rq.costs.submits && typeof rq.costs.submits === 'object' && rq.log.some(function (l) { return / costs: stopped$/.test(l); }),
      'Measure the quick ones by its button, Stop during "one submit a frame against two": they end there (the probe is not drawn: 262bd20 went on to it), the bar goes with nothing on it, the sections come back; during them the bar and its Stop were on screen and the sections hidden (control)',
      JSON.stringify({ taps: [tq, ts], during: dq, after: dq2, rhythm: rq.rhythm.kind, probe: !!rq.probe.regions }));
    check(rq.costs.sweep === null && up1 === up0 + 1, 'Stop during "one submit a frame against two" (the sweep after it not begun) puts the sand back as it was before its measures (Real sand\'s points uploaded once more; f2e4293 left the sand where the measure moved it)', JSON.stringify({ before: up0, after: up1, sweep: rq.costs.sweep }));
    var cq = rq.costs.composite || [];
    check(cq.length >= 2 && /^n\/a: test: the composite failed$/.test(cq[0].ms) && typeof cq[1].ms === 'number' && cq[1].ms > 0 && cq[1].optics === 'step3' &&
          cq.every(function (x) { return x.ms !== null && x.ms !== undefined; }) && rq.errors.some(function (e) { return /^costs, the composite at 3x, f32, step2: test: the composite failed$/.test(e); }),
      'a measure of section 3 that fails says so in its place ("' + (cq[0] && cq[0].ms) + '") and the next is still measured (262bd20 tried all of section 3 at once: one failure ended it); no row is without its number', JSON.stringify(cq.map(function (x) { return [x.scale, x.optics, x.ms]; })));
    check(kq && typeof kq === 'object' && kq.stamp === 'page ' + PAGE + ' light ' + LIGHT_BUILD + ' sand ' + BUILD && kq.opened === rq.meta.when && /^Light test \(page /.test(kq.text) && /\nRhythm at rest: /.test(kq.text) &&
          jsonOf(kq.text).rhythm.kind === rq.rhythm.kind && !kq.copiedAt,
      'the results are kept for the next open after each measure (localStorage, this open\'s own record, this build\'s stamp): the rhythm\'s are there, and the early Copy\'s mark is gone (they changed since)', kq && typeof kq === 'object' ? JSON.stringify({ stamp: kq.stamp, saved: kq.saved, length: kq.text.length }) : String(kq));
    // (fix3) section 7 after the quick ones: the early Copy's note and text are gone, and it says there is something new to copy;
    // the failed measure's line says what to do
    var s7q = await L(function () { var n = document.getElementById('copy-note'), b = document.getElementById('results-text'); return n && b ? { note: n.textContent, boxHidden: b.hidden, box: b.value.length } : null; });
    check(tcp === true && s7c.note === 'Copied to the clipboard. The text is below too.' && s7c.boxHidden === false &&
          s7q && s7q.note === 'New results since your last copy: tap Copy results again.' && s7q.boxHidden === true && s7q.box === 0,
      'Copy results, then the quick ones: section 7\'s "Copied" note and the text below it (there before them) go, and it says "' + (s7q && s7q.note) + '" (ecac710 kept "Copied to the clipboard" over the old text: the walk\'s D, steps 11-12)', JSON.stringify({ before: s7c, after: s7q }));
    check(/ 1 measure failed: see 3 Costs\. It is in the results: carry on\.$/.test(dq2.left || ''),
      'the failed measure\'s line in section 7 says what to do: "' + String(dq2.left).split('. ').slice(-2).join('. ') + '" (ecac710\'s named no action: the walk\'s C2)', dq2.left);

    /* ---- 5 sections (the fence, 4, last: it switches the light off) ---- */
    var runs = [['rhythm', {}], ['costs', {}], ['probe', {}], ['hdr', { answer: 'no' }], ['long', {}], ['loss', { answer: 'yes' }]];
    var res = {}, longBars = null, lossBars = null, hidMid = false;
    for (var i = 0; i < runs.length; i++) {
      var t1 = Date.now();
      try {
        if (runs[i][0] === 'long' || runs[i][0] === 'loss') await L(sampleBar);
        if (runs[i][0] === 'long') {
          // (the page hidden for 1.5 s while the run is under way, as when the screen locks: its hidden time is counted, and the
          // run's clock waits meanwhile)
          await L(function () { window.__longP = window.__light.run('long').then(function () { return window.__light.results(); }); });
          hidMid = await barSays(page, 'second [3-9] of 16', 120000);
          await L(function () {
            window.__seeHidden = function (h) {
              Object.defineProperty(document, 'hidden', { configurable: true, get: function () { return h; } });
              Object.defineProperty(document, 'visibilityState', { configurable: true, get: function () { return h ? 'hidden' : 'visible'; } });
              document.dispatchEvent(new Event('visibilitychange'));
            };
            window.__seeHidden(true);
          });
          await page.waitForTimeout(1500);
          await L(function () { window.__seeHidden(false); delete document.hidden; delete document.visibilityState; });
          res.long = await L(function () { return window.__longP; }, null, 300000, 'long');
        } else res[runs[i][0]] = await L(function (x) { return window.__light.run(x[0], x[1]).then(function () { return window.__light.results(); }); }, runs[i], 300000, runs[i][0]);
        if (runs[i][0] === 'long' || runs[i][0] === 'loss') await page.waitForTimeout(300);          // (a sample at rest)
        if (runs[i][0] === 'long') longBars = await L(barsOf);
        if (runs[i][0] === 'loss') lossBars = (await L(barsOf)).filter(function (x, j, all) { return j > 0 || x.text !== null; });
        console.log('  ' + runs[i][0] + ': ' + ((Date.now() - t1) / 1000).toFixed(1) + ' s');
        if (runs[i][0] === 'long') res.litAfterLong = await L(function () { return window.__light.sandLit(); });
      } catch (e) { check(false, 'the section ' + runs[i][0] + ' runs', String(e && e.message || e)); }
    }
    var R = await L(function () { return window.__light.results(); });
    var rh = R.rhythm, c = R.costs, lg = R.long;
    check(rh.n > 10 && rh.median > 0 && /^(120|60|30|other)$/.test(rh.kind), 'the rhythm: ' + rh.n + ' intervals, median ' + Number(rh.median).toFixed(2) + ' ms (' + rh.kind + ')');
    var comp = (c.composite || []).filter(function (x) { return typeof x.ms === 'number'; });
    // (filled, not judged: a job far smaller than a submit's latency can come out at or below 0 in SwiftShader's noise)
    var num = function (v) { return typeof v === 'number' && isFinite(v); };
    var parts = { composite: comp.length >= 4 && comp.every(function (x) { return x.ms > 0 && x.mpx > 0; }) && [3, 2].every(function (s) { return comp.some(function (x) { return x.scale === s; }); }),
      slices: num(c.bakeSlice.ms) && num(c.causticSlice.ms) && num(c.shadow.ms), sand: c.substep.ms > 0 && c.substep.points > 1000 && num(c.grains.ms),
      submits: num(c.submits.one) && num(c.submits.two) && num(c.submits.extraPct), blur: c.blur.with.frames > 0 && c.blur.without.frames > 0 && num(c.blur.costMs),
      sweep: c.sweep.length === 8 && c.sweep.every(function (x) { return num(x.ms); }) && typeof c.sweepSays === 'string', timestamps: typeof c.timestamps.offered === 'boolean' && Array.isArray(c.timestamps.passes) };
    var bad = Object.keys(parts).filter(function (k) { return !parts[k]; });
    check(bad.length === 0,
      'the costs: the composite at 3x and 2x (' + comp.map(function (x) { return x.scale + 'x ' + x.precision + ' ' + x.optics; }).join(', ') + '), a bake and a caustic slice, the shadow map, Real sand\'s substep and grains, one submit against two, the panel\'s blur, the sweep, timestamp-query ' + (c.timestamps.offered ? 'offered' : 'not offered'),
      bad.length ? 'not right: ' + bad.join(', ') + ' ' + JSON.stringify({ slices: [c.bakeSlice, c.causticSlice, c.shadow], sweep: c.sweep }) : JSON.stringify({ submits: c.submits, blur: { costMs: c.blur.costMs, breaks: c.blur.breaks } }));
    // the bursts' targets: within the device's largest texture, their scale kept (here, as asked)
    var vw = await L(function () { return window.__light.view(); }), MB = await import(path.join(ROOT, 'lab', 'light', 'measure.mjs'));
    var sized = function (x) { var t = MB.burstTarget(vw.w, vw.h, x.scale, vw.k, vw.maxTexture); return x.used === t.used && Math.abs(x.mpx - t.w * t.h / 1e6) < 1e-9; };
    check(vw.maxTexture >= 8192 && comp.every(function (x) { return x.used === x.scale && sized(x); }) && c.sweep.every(function (x) { return x.used === x.scale && sized(x); }) && lg.bursts.every(function (b) { return b.used === 3; }),
      'the bursts\' targets are as burstTarget sizes them within the device\'s largest texture (' + vw.maxTexture + '), and each row keeps its scale: 3x and 2x here (262bd20 kept none)', JSON.stringify(comp.map(function (x) { return [x.scale, x.used, x.mpx]; })));
    var own = R.errors.filter(function (e) { return /GPU error/.test(e); });
    check(own.length === 1 && /^a GPU error \(2 times\): Texture size/.test(own[0]),
      'the page\'s own measures make no GPU error that no scope catches: the one in the results is the test\'s own (8, above)', JSON.stringify(own));
    var la = res.litAfterLong;
    check(la && la.canLight.alone && la.relief.alone > 0 && la.relief.layer > s4.relief.layer,
      'in the long run the sand alone is drawn sunlit too (the app\'s key: ' + (la ? la.relief.alone : '-') + ' relief passes), as the frames through the light are (' + (la ? la.relief.layer : '-') + ')', JSON.stringify(la));
    check(lg.ended === 'done' && lg.segments.length >= 4 && lg.segments.some(function (s) { return s.kind === 'sand'; }) && lg.segments.some(function (s) { return s.kind === 'light'; }) &&
          lg.bursts.length >= 2 && lg.totals.sand && lg.totals.light && lg.owner.shape && lg.heaviest.shape && typeof lg.wakeLock === 'string',
      'thirty minutes, in seconds: ' + lg.segments.length + ' segments of sand alone and with the light, at ' + lg.owner.shape + ' then the heaviest (' + lg.heaviest.shape + '), ' + lg.bursts.length + ' bursts; wake lock: ' + lg.wakeLock,
      JSON.stringify(lg.totals));
    // (each phase of the quick run ends on a whole minute of its own clock, as the real run's 20 and 10 do: the frame that crosses
    // the end goes into no minute, and the bar never reads past the run's last second)
    var mins = (lg.minutes || []).map(function (m) { return m.phase + ' ' + m.minute + ':' + m.frames; }), lastSecond = 0;
    (longBars || []).forEach(function (x) { var m = /second (\d+) of (\d+)/.exec(x.text || ''); if (m) lastSecond = Math.max(lastSecond, +m[1]); });
    check(lg.minutes.length === 4 && ['owner 0', 'owner 1', 'heaviest 0', 'heaviest 1'].every(function (k, j) { return lg.minutes[j] && lg.minutes[j].phase + ' ' + lg.minutes[j].minute === k; }) &&
          lg.minutes.every(function (m) { return m.frames >= 2 && num(m.rafMedian) && num(m.rafP95); }) && lastSecond > 0 && lastSecond <= 15,
      'the run\'s minutes: each phase ends on a whole minute of the quick run\'s own clock (4 s), and no minute is one frame long (f2e4293\'s frame that crossed an end opened a minute of its own): ' + mins.join(', ') + '; the bar at most "second ' + lastSecond + ' of 16"',
      JSON.stringify({ minutes: lg.minutes.map(function (m) { return [m.phase, m.minute, m.frames, m.rafMedian]; }), bars: (longBars || []).length }));
    var sumNow = await L(function () { return window.__light.summary(); }), runLine = sumNow.split('\n').filter(function (l) { return /^The long run/.test(l); })[0] || '';
    check(hidMid && lg.hidden && lg.hidden.times === 1 && lg.hidden.s >= 1.2 && lg.hidden.s < 15 && /; the page was hidden 1 time, \d+ s in all\.$/.test(runLine),
      'the page hidden for 1.5 s during the run: its hidden time is a field (' + JSON.stringify(lg.hidden) + ') and the summary says it: "' + runLine.split('; ').slice(-1)[0] + '" (ecac710 had it in the log only: the walk\'s run L)', runLine);
    check(R.hdr.answer === 'no' && R.hdr.echo && R.hdr.media !== null, 'brighter than white: the answer kept, and what the HDR canvas said', JSON.stringify(R.hdr));
    check(R.loss.kept === 'yes' && R.loss.rebuildMs > 0 && R.loss.parts.device > 0 && R.loss.parts.firstFrame > 0 && typeof R.loss.probe === 'string',
      'a lost device: the answer kept, everything rebuilt in ' + Math.round(R.loss.rebuildMs) + ' ms', JSON.stringify(R.loss.parts));
    var lb = lossBars || [], rest0 = lb.length ? lb[lb.length - 1] : null, row0 = await L(function () { var rows = document.getElementById('r-start').innerText.split('\n'); return rows.slice(-2).join(' '); });
    check(lb.length >= 3 && lb[0].text === 'Lose the device: the graphics stop on purpose.' && lb.some(function (x) { return x.text === 'Lose the device: starting everything again.'; }) &&
          lb.slice(0, -1).every(function (x) { return x.text !== null && !x.stop && x.sections === 'hidden'; }) && rest0 && rest0.text === null && rest0.sections === 'visible' && /rebuilt in \d+ ms/.test(row0),
      'Lose the device: the bar is up from its start to the new device\'s first frame ("' + (lb[0] && lb[0].text) + '", then "starting everything again"), without Stop and with the sections hidden (f2e4293 showed nothing for 30 s); then section 0 says "rebuilt in"',
      JSON.stringify({ bars: lb, row: row0 }));
    var after = await L(function () { return window.__light.live(); });
    check(after.on && after.lightOn && after.count > 1000, '... and after it the glass runs through the light again');
    // section 5 after Lose the device: made again on the new device (its patches and canvases were the lost one's)
    var h0 = await L(function () { return window.__light.hdr(); });
    await L(function () { document.getElementById('s5').scrollIntoView(); });
    await page.waitForFunction(function () { var h = window.__light.hdr(); return h.made && h.n >= 2; }, null, { timeout: 30000, polling: 250 }).catch(function () {});
    var h1 = await L(function () { return window.__light.hdr(); });
    await L(function () { document.getElementById('s-top').scrollIntoView(); });
    check(h0.made === false && h0.n === 1 && h1.made === true && h1.onDevice === true && h1.n === 2,
      'section 5 after Lose the device: on screen again, its patches and canvases are made on the new device; right after it, the old device\'s were gone (control: 262bd20 kept them, on the lost device)', JSON.stringify({ afterLoss: h0, onScreen: h1 }));
    await L(function () { window.__light.gpuError(); });
    await page.waitForFunction(function () { return window.__light.results().errors.some(function (e) { return /GPU error \(3 times\)/.test(e); }); }, null, { timeout: 20000, polling: 200 }).catch(function () {});
    var ge3 = await gpuErrs();
    check(ge3.length === 1 && /^a GPU error \(3 times\)/.test(ge3[0]), 'after Lose the device the new device\'s GPU errors reach the results too (the same kind, now 3 times)', JSON.stringify(ge3));
    // the probe: twice, the same numbers
    var p1 = R.probe.regions;
    await L(function () { return window.__light.run('probe'); }, null, 300000, 'probe again');
    var p2 = (await L(function () { return window.__light.results(); })).probe.regions;
    var same = p1 && p2 && p1.length === p2.length && p1.every(function (x, k) { return x.r === p2[k].r && x.g === p2[k].g && x.b === p2[k].b; });
    var by = {}; (p1 || []).forEach(function (x) { by[x.name] = x; });
    var dist = function (u, v) { return Math.abs(u.r - v.r) + Math.abs(u.g - v.g) + Math.abs(u.b - v.b); };
    check(same && p1.length === 13 && dist(by.sand, by['wall left']) > 30 && dist(by['upper sand'], by['upper empty']) > 30,
      'the probe scene: the same region means twice; the sand differs from the wall and from the empty bulb (it is not a flat picture: control)',
      JSON.stringify({ sand: by.sand, wall: by['wall left'], empty: by['upper empty'] }));
    var vs = R.probe.vs;
    if (REBASE) {
      var old = fs.existsSync(BASELINE) ? JSON.parse(fs.readFileSync(BASELINE, 'utf8')) : null, M0 = await import(path.join(ROOT, 'lab', 'light', 'measure.mjs'));
      fs.writeFileSync(BASELINE, JSON.stringify({ light: R.meta.light, page: R.meta.page, adapter: 'SwiftShader', note: 'the probe scene\'s region means in SwiftShader (tools/test/light-page-smoke.test.js --rebase); the page sets a phone\'s beside them',
        regions: p1.map(function (x) { return { name: x.name, r: x.r, g: x.g, b: x.b }; }) }, null, 1) + '\n');
      var ch = old ? M0.probeAgainst(p1, old.regions) : null;
      console.log('rebased ' + BASELINE + (old ? ' (was light ' + old.light + '; the largest change ' + (ch ? ch.worst.d.toFixed(2) + ' at ' + ch.worst.name : 'none in common') + ')' : ' (new)'));
    } else {
      check(vs && typeof vs === 'object' && vs.n === 13 && vs.worst.d <= 1,
        'the probe matches SwiftShader\'s numbers kept for this light (lab/light/probe-baseline.json): the largest difference ' + (vs && vs.worst ? vs.worst.d.toFixed(2) + ' of 255' : '-'),
        typeof vs === 'string' ? vs + ' (run with --rebase)' : JSON.stringify(vs));
    }
    var left = await L(function () { return window.__light.missing(); });
    check(left.length === 0, 'every field of the results is filled', left.join(', '));
    var text = await L(function () { return window.__light.text(); });
    var summary = text.split('\n\n{')[0], json = JSON.parse(text.slice(text.indexOf('\n\n{') + 2));
    var says = ['Opened in a browser tab', 'This device:', 'Start (cold', 'Losing the device', 'Rhythm at rest', 'Costs (bursts', 'The long run (done)', 'Brighter than white: "no"', 'Same picture', 'R9:', 'Every field is filled.'];
    var lacks = says.filter(function (s) { return summary.indexOf(s) < 0; });
    check(lacks.length === 0 && json.verdicts && json.verdicts.R9 && json.costs && json.probe.regions.length === 13, 'Copy results: the summary names each section, then the JSON with the verdicts', lacks.join(' | '));
    var taken = await L(function () { var r = window.__light.results(); delete r.costs.shadow; return r; });
    var M = await import(path.join(ROOT, 'lab', 'light', 'measure.mjs'));
    check(M.missing(taken).join() === 'costs.shadow', '... and with a field taken out, it is named (control)', M.missing(taken).join());
    var dAll = await L(domOf);
    check(dAll.left === 'Every field is filled.', 'section 7 says every field is filled after the thirty minutes and the rest (at the load it named the sections to do: control)', dAll.left);
    if (OUT) {
      fs.mkdirSync(path.dirname(OUT), { recursive: true });
      fs.writeFileSync(OUT, JSON.stringify({ when: new Date().toISOString(), probe: R.probe, adapter: R.device.adapter, results: json }, null, 1));
      console.log('wrote ' + OUT);
    }

    /* ---- 4 fence ---- */
    var before = await L(function () { return window.__light.live(); });
    await L(function () { window.__light.breakLight(); return window.__light.frames(3); }, null, 120000, 'frames after the light broke');
    var broke = await L(function () { return window.__light.live(); }), errs = (await L(function () { return window.__light.results(); })).errors;
    check(before.lightOn === true && broke.lightOn === false && broke.mode === 'light' && broke.simTime > before.simTime && errs.some(function (e) { return /the light failed and was switched off; Real sand carries on: test: the light failed/.test(e); }),
      'the fence: the light\'s frame throws, the light goes off and says why, and Real sand carries on (' + (broke.simTime - before.simTime).toFixed(3) + ' s of sand since); before, the light was on (control)');

    /* ---- 9 lost by itself, during the long run ---- */
    var before9 = await L(function () { return window.__light.results(); });
    var tl = await tap(page, '#b-long');
    await page.waitForFunction(function () { var r = window.__light.results(); return r.long.ended === 'running' && r.long.segments && r.long.segments.length >= 1; }, null, { timeout: 240000, polling: 250 }).catch(function () {});
    var k9 = (await L(keptOf))[before9.meta.when];
    await L(function () { window.__light.loseByItself(); });
    await page.waitForFunction(function () { return /^the graphics stopped/.test(window.__light.results().long.ended || ''); }, null, { timeout: 30000, polling: 100 }).catch(function () {});
    await page.waitForTimeout(500);
    var r9 = await L(function () { return window.__light.results(); }), d9 = await L(domOf);
    var m9 = (/^the graphics stopped at minute (\d+) \((owner|heaviest)\)$/.exec(r9.long.ended) || [])[1], says9 = stoppedSays(' at minute ' + m9);
    var cut9 = r9.long.segments.filter(function (s) { return s.dropped; });
    check(tl === true && m9 !== undefined && +m9 <= 3 && r9.long.segments.length >= 1 && !!r9.long.totals && r9.crash.lost && r9.crash.lost.during.indexOf('in the long run, at minute ' + m9 + ' ') === 0 &&
          !d9.measuring && d9.sections === 'visible' && d9.busyShown && !d9.stopShown && d9.busyText === says9 && d9.status === says9 && d9.quick === says9 && d9.loss === says9 && d9.costs === says9,
      'the device lost by itself in the long run (the test hook, ?quick=1 only): the run ends at once with its ' + r9.long.segments.length + ' segments, the sections come back, and the bar stays without Stop: "' + d9.busyText + '", as every section\'s button says (262bd20: the run never ended, the sections stayed hidden)',
      JSON.stringify({ ended: r9.long.ended, lost: r9.crash.lost, dom: d9 }));
    check(/^the long run's (burst at minute \d+, and its )?segment and minute under way$/.test(r9.crash.lost.dropped || '') && cut9.length <= 1 && cut9.every(function (s) { return s.dropped === DROPPED && s.s === undefined; }) &&
          r9.long.segments.filter(function (s) { return !s.dropped; }).every(function (s) { return s.frames >= 2; }) && r9.long.minutes.filter(function (m) { return m.dropped; }).every(function (m) { return m.dropped === DROPPED; }),
      'what was under way at the loss is dropped ("' + r9.crash.lost.dropped + '"), never kept as numbers from the lost device; the segments closed before it are kept', JSON.stringify({ segments: r9.long.segments.map(function (s) { return [s.kind, s.frames, s.dropped || '']; }) }));
    await L(function () { document.getElementById('s7').scrollIntoView(); });
    await page.waitForTimeout(500);
    var hit = await L(function () { var b = document.getElementById('b-copy'), q = b.getBoundingClientRect(), e = document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2); return e === b; });
    var tc = await tap(page, '#b-copy');
    await page.waitForTimeout(500);
    var copied9 = await L(function () { return document.getElementById('results-text').value; });
    var d9b = await L(domOf);
    check(hit && tc === true && new RegExp('\\nThe graphics stopped by themselves in the long run, at minute ' + m9 + ' ').test(copied9) && /: the measure under way \(the long run's .*\) was dropped; what was measured before it is kept here\./.test(copied9) &&
          new RegExp('\\nThe long run \\(the graphics stopped at minute ' + m9 + ' ').test(copied9) && jsonOf(copied9).long.segments.length === r9.long.segments.length &&
          d9b.busyText === says9 && !d9b.stopShown && !d9b.measuring && d9b.sections === 'visible',
      'then Copy results can be tapped (nothing over it) and has the run as far as it went, and the measure dropped; Stop is not on the bar (nothing to stop: f2e4293 kept one that did nothing)', JSON.stringify({ hit: hit, tap: tc, after: d9b }));
    var tlo = await tap(page, '#b-loss');
    await page.waitForTimeout(1500);
    var r9c = await L(function () { return window.__light.results(); }), d9c = await L(domOf), k9b = (await L(keptOf))[before9.meta.when];
    check(tlo === true && !d9c.question && d9c.loss === says9 && r9c.loss.rebuildMs === before9.loss.rebuildMs && r9c.loss.kept === before9.loss.kept,
      'Lose the device, after that, says why it cannot run (its own button: the graphics stopped, Copy results, reload), asks nothing and changes nothing (262bd20 waited for ever)', JSON.stringify({ question: d9c.question, loss: r9c.loss }));
    var k9j = k9 && typeof k9 === 'object' ? jsonOf(k9.text) : null;
    check(k9j && k9j.long.ended === 'running' && k9j.long.segments.length >= 1 && k9b && /\nThe graphics stopped by themselves in the long run/.test(k9b.text) && !!k9b.copiedAt,
      'the long run\'s results were kept for the next open as its segments closed (this run\'s, running, not the run before), and again at the loss; Copy results then marked them copied', k9j ? k9.saved + ' ' + k9j.long.ended + ' ' + k9j.long.segments.length + ' / ' + (k9b && k9b.saved) + ' copied ' + (k9b && k9b.copiedAt) : String(k9));

    /* ---- 6 reload: offers, their Copy, a run that never ended ---- */
    var open1 = before9.meta.when;
    await page.reload();
    var r2 = await L(function () { return window.__light.ready; }, null, 180000, 'ready again');
    check(r2.start.kind === 'warm' && r2.start.opens === 2 && r2.start.history.length === 2 && r2.start.history[0].kind === 'cold' && r2.crash.lastRun === 'none',
      'opened again: warm, the second open, the cold one kept beside it; no run left unfinished (control for the next)', JSON.stringify({ kind: r2.start.kind, opens: r2.start.opens }));
    var d6 = await L(domOf), k6 = await L(keptOf);
    check(d6.lastHidden === true && k6[open1] && k6[open1].copiedAt && k6[open1].text === k9b.text && r2.long.ended === null && r2.crash.lost === 'none' && r2.rhythm.kind === null &&
          !r2.errors.some(function (e) { return /lost by itself/.test(e); }),
      'the results copied before the reload are not offered again, but are kept as they were (f2e4293 offered them at every reload); the new open\'s own start empty, the old ones not mixed in', JSON.stringify({ last: d6.lastSays, kept: Object.keys(k6) }));
    // the second open measures something; the third, after a run that never ended, offers it, and its Copy marks it copied
    await L(function () { return window.__light.run('rhythm'); }, null, 120000, 'the second open\'s rhythm');
    var open2 = r2.meta.when, k6b = (await L(keptOf))[open2];
    // (a run's record as test.mjs keeps it while the run is under way: localStorage, under its open's own key; its page gone, no lock is held)
    var RUN7 = 'hourglass-light-run:2026-12-01T00:00:00.000Z';
    await L(function (k) { localStorage.setItem(k, JSON.stringify({ minute: 7, phase: 'owner', segment: 'light', startedAt: '2026-12-01T00:00:05.000Z' })); }, RUN7);
    await page.reload();
    var r3 = await L(function () { return window.__light.ready; }, null, 180000, 'ready a third time');
    var crash = await page.evaluate(function () { return document.getElementById('crash').textContent; }), run3 = await page.evaluate(function (k) { return localStorage.getItem(k); }, RUN7);
    check(r3.crash.lastRun && r3.crash.lastRun.minute === 7 && /The last run stopped at minute 7 \(owner, light\)/.test(crash) && r3.verdicts.R7.ok === false && run3 === null,
      'a run that never ended is reported at the next open: "' + crash + '" (and said once: its record is cleared)', String(run3));
    var d3 = await L(domOf), tlast = await tap(page, '#b-copy-last-0');
    await page.waitForTimeout(600);
    var lastText = await L(function () { var e = document.getElementById('last-text-0'); return e ? e.value : null; }), d3b = await L(domOf), k3 = await L(keptOf);
    check(d3.lastSays.length === 1 && /^Results from an earlier open, \d\d:\d\d:$/.test(d3.lastSays[0]) && tlast === true && k6b && lastText === k6b.text && /\nRhythm at rest: /.test(lastText) &&
          /^Results from an earlier open, \d\d:\d\d: copied \d\d:\d\d\.$/.test(d3b.lastSays[0]) && k3[open2] && !!k3[open2].copiedAt && k3[open1] && k3[open1].text === k9b.text && k3[r3.meta.when] && /\nThe last run stopped at minute 7/.test(k3[r3.meta.when].text),
      'an earlier open\'s results are offered ("' + d3.lastSays[0] + '"), copied whole by its Copy, then marked "copied" (no later open offers them); the first open\'s record is untouched, and this open keeps the crash line for the next', JSON.stringify({ before: d3.lastSays, after: d3b.lastSays, kept: Object.keys(k3).length }));
    await L(function () { document.getElementById('s-top').scrollIntoView(); });
    var box3 = await L(function () { var b = document.getElementById('last-text-0'); return b ? b.hidden : null; }), seen3 = await L(seenOf, ['b-copy-last-0', 'b-quick', 'b-copy-top']);
    check(box3 === true && seen3['b-copy-last-0'] === true && seen3['b-quick'] === true && seen3['b-copy-top'] === true,
      'after that Copy worked its text box stays hidden (it shows only when a Copy fails), and the top\'s Measure and Copy results are on the first screen (ecac710\'s box pushed them off it: the walk\'s C1)', JSON.stringify({ box: box3, seen: seen3 }));
    await page.reload();
    var r4 = await L(function () { return window.__light.ready; }, null, 180000, 'ready a fourth time');
    var d4 = await L(domOf), crash4 = await page.evaluate(function () { return document.getElementById('crash').textContent; }), k4 = await L(keptOf);
    check(r4.crash.lastRun === 'none' && crash4 === '' && d4.lastSays.length === 1 && Object.keys(k4).length === 3 && k4[open1] && k4[open2] && k4[r3.meta.when],
      'opened again: the crash line is not said again (f2e4293 said it at every reload), only the third open\'s results are offered (the copied ones not), and three opens\' records are kept', JSON.stringify({ last: d4.lastSays, kept: Object.keys(k4) }));
    await tap(page, '#b-copy-last-0');
    await page.waitForTimeout(500);

    /* ---- 7 no GPU (its page served with another build's stamp and module: a mix of old and new files), and two tabs ---- */
    var p0 = await ctx.newPage(), p0errors = [];
    p0.on('pageerror', function (e) { p0errors.push(e.message); });
    await p0.addInitScript(function () { Object.defineProperty(Navigator.prototype, 'gpu', { get: function () { return undefined; } }); });
    await p0.route(function (u) { return u.pathname === '/lab/light/'; }, async function (route) {
      var resp = await route.fetch(), body = (await resp.text()).replace('content="page ' + PAGE + ' light ', 'content="page 0 light ');
      await route.fulfill({ response: resp, body: body });
    });
    await p0.route(function (u) { return u.pathname === '/lab/light/host-web.mjs'; }, async function (route) {
      var resp = await route.fetch(), body = (await resp.text()).replace("export const PAGE_BUILD = '" + PAGE + "';", "export const PAGE_BUILD = '0';");
      await route.fulfill({ response: resp, body: body });
    });
    var tabs0 = (await L(domOf)).tabs;
    await p0.goto(URL0);
    var r0 = await within(p0.evaluate(function () { return window.__light.ready; }), 60000, 'ready without WebGPU');
    await p0.waitForTimeout(800);
    var note = await p0.evaluate(function () { var n = document.getElementById('notice'); return n.hidden ? '' : n.textContent; });
    var noteMain = await page.evaluate(function () { return document.getElementById('notice').hidden; });
    check(/needs WebGPU/.test(note) && /iOS 26/.test(note) && r0.device.gpu === false && r0.device.realWhy.code === 'nogpu' && r0.device.realWhy.stops && noteMain === true,
      'without WebGPU: the page says it needs it (iOS 26), and that Real sand would stop for it; with it, no such notice (control)', note.slice(0, 120));
    var d7 = await p0.evaluate(domOf), dMain = await L(domOf);
    var t7 = await tap(p0, '#b-costs');
    await p0.waitForTimeout(500);
    check(t7 === true && d7.quick === NOT_STARTED && d7.costs === NOT_STARTED && d7.loss === NOT_STARTED && /^Measure/.test(dMain.costs) && /^Measure the quick ones/.test(dMain.quick) && p0errors.length === 0,
      'without WebGPU every section\'s button says "' + NOT_STARTED + '", and taking one makes no error (262bd20\'s did nothing, silently); with WebGPU they measure (control)', JSON.stringify({ costs: d7.costs, main: dMain.costs, errors: p0errors }));
    check(d7.mix === 'A mix of old and new files: wait 10 minutes, then reload.' && /^a mix of old and new files \(the page is "page 0 light /.test(r0.meta.files) && /host-web\.mjs is page 0/.test(r0.meta.files) && dMain.mix === '' && r3.meta.files === 'one build',
      'a page whose stamp, and one of whose modules (host-web.mjs, cached apart), are another build\'s says: "' + d7.mix + '", and its results name both; the page as served says nothing (control)', r0.meta.files);
    check(tabs0 === '' && d7.tabs === 'This page is also open in another tab: close one.' && dMain.tabs === 'This page is also open in another tab: close one.',
      'two tabs of the page open at once: each says so (f2e4293\'s said nothing, and the last to save took the other\'s results); one alone says nothing (control)', JSON.stringify({ alone: tabs0, second: d7.tabs, first: dMain.tabs }));
    await p0.close();
    await page.waitForTimeout(800);
    var tabsGone = (await L(domOf)).tabs;
    check(tabsGone === '', 'the other tab closed: the line goes', tabsGone);
    // no page error in the whole run: one made here is seen (control), and is the only one
    await page.evaluate(function () { setTimeout(function () { throw new Error('the smoke\'s own control'); }, 0); });
    await page.waitForTimeout(500);
    check(pageErrors.length === 1 && /the smoke's own control/.test(pageErrors[0]), 'no page error in the whole run (an error made here is seen: control)', pageErrors.join(' | '));

    /* ---- 10 losses, each on a page of its own (another context: its own storage) ---- */
    ctx2 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    await ctx2.grantPermissions(['clipboard-read', 'clipboard-write']);
    var q1 = await ctx2.newPage(), qErrors = [];
    q1.on('pageerror', function (e) { qErrors.push('costs: ' + e.message); });
    await q1.goto(URL0);
    await within(q1.evaluate(function () { return window.__light.ready; }), 180000, 'ready (loss in costs)');
    var tq1 = await tap(q1, '#b-costs'), inR1 = await barSays(q1, '^Costs: the composite at 3x, f32, step2', 120000);
    await q1.waitForTimeout(300);
    await q1.evaluate(function () { window.__light.loseByItself(); });
    await q1.waitForTimeout(2500);
    var rL1 = await q1.evaluate(function () { return window.__light.results(); }), dL1 = await q1.evaluate(domOf), sL1 = await q1.evaluate(function () { return window.__light.summary(); });
    var rowsL1 = await q1.evaluate(function () { return document.getElementById('r-costs').innerText; }), cL1 = rL1.costs.composite || [];
    var saysL1 = stoppedSays(' during Costs');
    check(tq1 === true && inR1 && cL1.length === 1 && cL1[0].ms === DROPPED && cL1[0].fixed === undefined && rL1.verdicts.R1.ok === null && rL1.verdicts.R1.says === 'n/a: the composite at 3x was dropped: the graphics stopped during it' &&
          rL1.crash.lost.dropped === 'the composite at 3x, f32, step2' && /: the measure under way \(the composite at 3x, f32, step2\) was dropped; what was measured before it is kept here\./.test(sL1) &&
          !/null/.test(rowsL1) && rowsL1.indexOf(DROPPED) >= 0,
      'lost during a measure of section 3 (R1\'s, the composite at 3x): the measure is dropped ("' + DROPPED + '"), never a number from the lost device (f2e4293 kept -0.00 ms and R1 passed on it), R1 is not judged, the summary names it, and no row is left without its number (f2e4293 showed "null")',
      JSON.stringify({ rows: cL1, R1: rL1.verdicts.R1, lost: rL1.crash.lost }));
    check(!dL1.measuring && dL1.sections === 'visible' && dL1.busyText === saysL1 && !dL1.stopShown && dL1.costs === saysL1 && rL1.crash.lost.during === 'during Costs',
      '... and the page says what to do: "' + dL1.busyText + '"', JSON.stringify(dL1));
    await q1.close();
    // the new device lost by itself while Lose the device rebuilds
    var q2 = await ctx2.newPage();
    q2.on('pageerror', function (e) { qErrors.push('rebuild: ' + e.message); });
    await q2.goto(URL0);
    await within(q2.evaluate(function () { return window.__light.ready; }), 180000, 'ready (loss in the rebuild)');
    var tq2 = await tap(q2, '#b-loss');
    await q2.waitForFunction(function () { return !document.getElementById('question').hidden; }, null, { timeout: 60000, polling: 100 }).catch(function () {});
    var ty = await tap(q2, '#b-kept-yes'), inRe = await barSays(q2, '^Lose the device: starting everything again', 30000);
    await q2.waitForTimeout(2500);
    await q2.evaluate(function () { window.__light.loseByItself(); });
    await q2.waitForTimeout(2000);
    var simA = await q2.evaluate(function () { return window.__light.live(); });
    await q2.waitForTimeout(3000);
    var simB = await q2.evaluate(function () { return window.__light.live(); }), rL2 = await q2.evaluate(function () { return window.__light.results(); }), dL2 = await q2.evaluate(domOf);
    // (the page before this one, in the same storage, lost its device too: its results are offered here, and the page asks for them first)
    check(tq2 === true && ty === true && inRe && rL2.loss.kept === 'yes' && rL2.loss.rebuildMs === DROPPED && rL2.loss.parts === DROPPED && rL2.crash.lost.dropped === 'the rebuild after Lose the device' &&
          !simB.on && simB.simTime === simA.simTime && dL2.lastSays.length === 1 && dL2.busyText === stoppedSays(' during Lose the device', true) && !dL2.measuring,
      'the new device lost by itself while Lose the device rebuilds: the rebuild is dropped (f2e4293 recorded "rebuilt in" a time it did not take), the frames do not start again on the lost device, and the page says what to do, the earlier open\'s results first',
      JSON.stringify({ loss: rL2.loss, live: [simA, simB].map(function (x) { return [x.on, x.simTime]; }), bar: dL2.busyText }));
    var viewQ2 = await q2.evaluate(inViewOf), seenQ2 = await q2.evaluate(seenOf, ['b-copy-last-0', 'b-copy-top']);
    check(viewQ2 === 's-top' && seenQ2['b-copy-last-0'] === true && seenQ2['b-copy-top'] === true,
      '... and the buttons its words name are on screen: the top brought into view (Lose the device was tapped in section 0), the earlier open\'s Copy and Copy results below the bar (ecac710 left section 0 in view, its words naming buttons off screen: the walk\'s C1b, C4)', JSON.stringify({ view: viewQ2, seen: seenQ2 }));
    await q2.close();
    // lost while the long run waits for its wake lock (its answer made slow)
    var q3 = await ctx2.newPage();
    q3.on('pageerror', function (e) { qErrors.push('wake lock: ' + e.message); });
    await q3.addInitScript(function () { var wl = { request: function () { return new Promise(function (r) { setTimeout(function () { r({ release: function () { return Promise.resolve(); } }); }, 3000); }); } }; Object.defineProperty(Navigator.prototype, 'wakeLock', { get: function () { return wl; } }); });
    await q3.goto(URL0);
    await within(q3.evaluate(function () { return window.__light.ready; }), 180000, 'ready (loss at the wake lock)');
    var tq3 = await tap(q3, '#b-long');
    await q3.waitForTimeout(800);
    await q3.evaluate(function () { window.__light.loseByItself(); });
    await q3.waitForTimeout(4000);
    var rL3 = await q3.evaluate(function () { return window.__light.results(); }), dL3 = await q3.evaluate(domOf);
    check(tq3 === true && !dL3.measuring && dL3.sections === 'visible' && dL3.lastSays.length === 2 && dL3.busyText === stoppedSays(' during the long run', true) && !dL3.stopShown && rL3.long.ended === null && rL3.crash.lost.during === 'during the long run',
      'lost while the long run waits for its wake lock: the run does not begin, the page is at rest and says what to do (f2e4293 froze there, its sections hidden, the bar saying "The long run.")', JSON.stringify({ dom: dL3, ended: rL3.long.ended }));
    var viewQ3 = await q3.evaluate(inViewOf), seenQ3 = await q3.evaluate(seenOf, ['b-copy-last-0', 'b-copy-last-1', 'b-copy-top']);
    check(viewQ3 === 's-top' && seenQ3['b-copy-last-0'] === true && seenQ3['b-copy-last-1'] === true && seenQ3['b-copy-top'] === true,
      '... with two earlier opens offered too: the top in view (the run was started in section 4), both their Copy and Copy results on screen (ecac710: section 4 in view)', JSON.stringify({ view: viewQ3, seen: seenQ3 }));
    await q3.close();
    check(qErrors.length === 0, 'no page error on those pages', qErrors.join(' | '));

    /* ---- 11 dead: reading storage throws; a file of the page does not load ---- */
    ctx3 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    await ctx3.grantPermissions(['clipboard-read', 'clipboard-write']);
    var w1 = await ctx3.newPage(), w1errors = [];
    w1.on('pageerror', function (e) { w1errors.push(e.message); });
    await w1.addInitScript(function () {
      Object.defineProperty(Navigator.prototype, 'gpu', { get: function () { return undefined; } });
      var no = function () { throw new DOMException('The operation is insecure.', 'SecurityError'); };
      Object.defineProperty(window, 'localStorage', { get: no, configurable: true }); Object.defineProperty(window, 'sessionStorage', { get: no, configurable: true });
    });
    await w1.goto(URL0);
    var w1r = await within(w1.evaluate(function () { return window.__light ? window.__light.ready.then(function (r) { return r.device.gpu; }) : 'no page'; }), 30000, 'ready with storage refused').catch(function (e) { return String(e.message); });
    var w1d = await w1.evaluate(domOf);
    check(w1r === false && w1d.quick === NOT_STARTED && w1errors.length === 0,
      'where reading storage throws (WebKit with site data blocked: "The operation is insecure."), the page works all the same: it starts, says what it needs, keeps nothing (f2e4293 died at its first read, silent)', JSON.stringify({ ready: w1r, quick: w1d.quick, errors: w1errors }));
    await w1.close();
    var w2 = await ctx3.newPage();
    await w2.addInitScript(function () { Object.defineProperty(Navigator.prototype, 'gpu', { get: function () { return undefined; } }); });
    await w2.route(function (u) { return u.pathname === '/lab/light/test-gpu.mjs'; }, function (route) { return route.abort('connectionreset'); });
    await w2.goto(URL0);
    await w2.waitForTimeout(1500);
    var w2d = await w2.evaluate(domOf), tw2 = await tap(w2, '#b-copy-top');
    await w2.waitForTimeout(600);
    var w2text = await w2.evaluate(function () { return document.getElementById('results-text').value; }), w2light = await w2.evaluate(function () { return typeof window.__light; });
    check(w2light === 'undefined' && w2d.status === 'The page did not load: reload it.' && tw2 === true && /^The page did not load: reload it\.\nWhy: a file of the page did not load\nAgent: Mozilla\//.test(w2text),
      'a file of the page that did not load (test-gpu.mjs, its connection reset): the page says "' + w2d.status + '" and Copy results copies that, why, and the agent (f2e4293 was dead and silent)', JSON.stringify({ status: w2d.status, tap: tw2, text: w2text.slice(0, 120) }));
    await w2.close();
    // the graphics do not come back after Lose the device (the second adapter asked for is refused): the rebuild's fields say so
    var w3 = await ctx3.newPage(), w3errors = [];
    w3.on('pageerror', function (e) { w3errors.push(e.message); });
    await w3.addInitScript(function () { var k = 0, ra = GPU.prototype.requestAdapter; GPU.prototype.requestAdapter = function (o) { return ++k > 1 ? Promise.resolve(null) : ra.call(this, o); }; });
    await w3.goto(URL0);
    await within(w3.evaluate(function () { return window.__light.ready; }), 180000, 'ready (not back)');
    var tw3 = await tap(w3, '#b-loss');
    await w3.waitForFunction(function () { return !document.getElementById('question').hidden; }, null, { timeout: 60000, polling: 100 }).catch(function () {});
    var tw3y = await tap(w3, '#b-kept-yes');
    await atRest(w3, 60000);
    await w3.waitForTimeout(500);
    var rw3 = await w3.evaluate(function () { return window.__light.results(); }), dw3 = await w3.evaluate(domOf), sw3 = await w3.evaluate(function () { return window.__light.summary(); });
    var row3 = (await w3.evaluate(rowsOf, 'r-start')).filter(function (x) { return x[0] === 'lose the device'; })[0], seenW3 = await w3.evaluate(seenOf, ['b-copy-top']);
    var NOT_BACK = 'The graphics did not come back: tap Copy results, send it, then reload.', why3 = 'n/a: the rebuild failed: No WebGPU adapter';
    check(tw3 === true && tw3y === true && rw3.loss.rebuildMs === why3 && rw3.loss.parts === why3 && !!row3 && row3[1] === 'kept: yes; probe: n/a: offscreen; the rebuild: ' + why3 &&
          sw3.indexOf('; the rebuild: ' + why3 + '.') >= 0 && !/rebuilt in/.test(sw3) && /^Still to do: 2 Rhythm, .* 1 measure failed: see 0 Lose the device\. It is in the results: carry on\.$/.test(dw3.left || '') &&
          dw3.status === NOT_BACK && dw3.loss === NOT_BACK && seenW3['b-copy-top'] === true && w3errors.length === 0,
      'the graphics not back after Lose the device (the second adapter refused): section 0\'s row and the summary say "the rebuild: ' + why3 + '" (ecac710: "not tried", "rebuilt in - ms": the walk\'s C7), section 7 names it as failed, the page says what to do, and Copy results is on screen',
      JSON.stringify({ row: row3, left: dw3.left, status: dw3.status, seen: seenW3, errors: w3errors }));
    await w3.close();

    /* ---- 12 a long run cut short: its page closed during it (the Home Screen app closed: the next page has a new session), or
     *         reloaded (as the system reloads the app); another tab's run under way is not taken for one cut short ---- */
    ctx4 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    await ctx4.grantPermissions(['clipboard-read', 'clipboard-write']);
    var cErrors = [];
    var openC = async function (tag, init) {
      var pg = await ctx4.newPage();
      pg.on('pageerror', function (e) { cErrors.push(tag + ': ' + e.message); });
      if (init) await pg.addInitScript(init);
      await pg.goto(URL0);
      return { pg: pg, r: await within(pg.evaluate(function () { return window.__light.ready; }), 180000, 'ready (' + tag + ')') };
    };
    /** Start the long run by its button and wait until its first minute is kept: { tapped, minute (the rows kept), key (its record's) }. */
    var startRun = async function (pg) {
      var tapped = await tap(pg, '#b-long');
      await pg.waitForFunction(function () { var r = window.__light.results(); return r.long.ended === 'running' && r.long.minutes && r.long.minutes.length >= 1; }, null, { timeout: 240000, polling: 100 }).catch(function () {});
      return pg.evaluate(function (t) { return { tapped: t, minute: (window.__light.results().long.minutes || []).length, key: Object.keys(localStorage).filter(function (k) { return k.indexOf('hourglass-light-run:') === 0; })[0] || null }; }, tapped);
    };
    var c1 = await openC('c1'), run1 = await startRun(c1.pg);
    await c1.pg.close();
    var c2 = await openC('c2'), crash2 = await c2.pg.evaluate(function () { var e = document.getElementById('crash'); return e ? e.textContent : null; });
    var k12 = await c2.pg.evaluate(keptOf), d12 = await c2.pg.evaluate(domOf), cutText = k12 && k12[c1.r.meta.when] ? k12[c1.r.meta.when].text : '';
    var gone1 = await c2.pg.evaluate(function (k) { return k ? localStorage.getItem(k) === null : null; }, run1.key), lr2 = c2.r.crash.lastRun;
    check(run1.tapped === true && run1.minute >= 1 && !!run1.key && lr2 && lr2.minute === run1.minute && lr2.phase === 'owner' && gone1 === true &&
          crash2 === 'The last run stopped at minute ' + run1.minute + ' (owner, ' + lr2.segment + '): it did not end by itself or by Stop.' && c2.r.verdicts.R7.ok === false &&
          d12.lastSays.length === 1 && cutText.indexOf('\nThe long run was under way at minute ' + run1.minute + ' when these results were kept: ') >= 0 && /\n  R3: not yet: the run was under way when these results were kept/.test(cutText),
      'a long run cut short by closing its page (the Home Screen app closed and opened again: a new session) is said at the next open: "' + crash2 + '", R7 fails, its record goes (said once); the run\'s own results, offered, say it was under way at minute ' + run1.minute + ' (ecac710 said nothing of it: the walk\'s C4, C5)',
      JSON.stringify({ run: run1, lastRun: lr2, R7: c2.r.verdicts.R7, offers: d12.lastSays, cut: cutText.split('\n').filter(function (l) { return /long run|R3:/.test(l); }) }));
    var run2 = await startRun(c2.pg);
    await c2.pg.reload();
    var r2c = await within(c2.pg.evaluate(function () { return window.__light.ready; }), 180000, 'ready (reloaded during a run)');
    check(run2.tapped === true && run2.minute >= 1 && r2c.crash.lastRun && r2c.crash.lastRun.minute === run2.minute && r2c.verdicts.R7.ok === false,
      'a run cut short by a reload (as the system reloads the app) is said too: its page\'s lock goes with it (minute ' + (r2c.crash.lastRun && r2c.crash.lastRun.minute) + ')', JSON.stringify({ run: run2, lastRun: r2c.crash.lastRun }));
    await c2.pg.close();
    // another tab's run under way: a page of the site holds a run's record and its lock
    var hold = await ctx4.newPage(), RUN4 = 'hourglass-light-run:2026-12-01T01:00:00.000Z';
    await hold.goto('http://127.0.0.1:' + PORT + '/lab/light/probe-baseline.json');
    await hold.evaluate(function (k) { localStorage.setItem(k, JSON.stringify({ minute: 4, phase: 'owner', segment: 'sand', startedAt: '2026-12-01T01:00:01.000Z' })); if (navigator.locks) navigator.locks.request(k, function () { return new Promise(function () {}); }); }, RUN4);
    var c3 = await openC('c3'), kept4 = await c3.pg.evaluate(function (k) { return localStorage.getItem(k) !== null; }, RUN4);
    await c3.pg.close();
    var c4 = await openC('c4', function () { if (navigator.locks) navigator.locks.query = function () { return Promise.resolve({ held: [], pending: [] }); }; });
    check(c3.r.crash.lastRun === 'none' && kept4 === true && c4.r.crash.lastRun && c4.r.crash.lastRun.minute === 4,
      'another tab\'s run under way (its page holds the record\'s lock) is not taken for one cut short, and its record is left; control: a page whose lock query is broken takes it for one (minute ' + (c4.r.crash.lastRun && c4.r.crash.lastRun.minute) + ')',
      JSON.stringify({ alongside: c3.r.crash.lastRun, kept: kept4, broken: c4.r.crash.lastRun }));
    await c4.pg.close(); await hold.close();
    check(cErrors.length === 0, 'no page error on those pages', cErrors.join(' | '));

    /* ---- 13 a slow phone (page 6): the pretended device of ?quick=1, each on a page of its own ---- */
    ctx5 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    await ctx5.grantPermissions(['clipboard-read', 'clipboard-write']);
    var sErrors = [], s1 = await ctx5.newPage();
    s1.on('pageerror', function (e) { sErrors.push('slow: ' + e.message); });
    await s1.goto(URL0);
    await within(s1.evaluate(function () { return window.__light.ready; }), 180000, 'ready (slow)');
    var MS = await import(path.join(ROOT, 'lab', 'light', 'measure.mjs'));
    /** Costs' first row (the composite at 3x, f32, step2) with a unit said to take ms, a plain open's sizes asked for; Stop after that row. */
    var firstRow = async function (ms) {
      await s1.evaluate(function (v) { window.__light.pretend({ ms: v, full: true }); window.__light.stopAt('composite'); window.__light.timed(); }, ms);
      await s1.evaluate(sampleBar);
      var tapped = await tap(s1, '#b-costs');
      await barSays(s1, '^Costs', 120000);
      await atRest(s1);
      return s1.evaluate(function (t) {
        return { tapped: t, r: window.__light.results(), timed: window.__light.timed().filter(function (x) { return x.label === 'light-test/composite'; }), summary: window.__light.summary(),
          rows: Array.prototype.map.call(document.querySelectorAll('#r-costs .kv'), function (d) { return d.children[0].textContent + ' | ' + d.children[1].textContent; }) };
      }, tapped).then(async function (o) { o.bars = (await s1.evaluate(barsOf)).map(function (b) { return b.text; }).filter(Boolean); return o; });
    };
    var unitsOf = function (o) { return o.timed.map(function (x) { return x.units; }).join(); }, at3 = function (o) { return o.timed.filter(function (x) { return x.share === 1; }); };
    var f232 = await firstRow(232), w232 = f232.r.costs.composite || [], x232 = w232[0] || {};
    var mostUnits = Math.max.apply(null, f232.timed.map(function (x) { return x.units; }));
    check(f232.tapped === true && w232.length === 1 && Math.abs(x232.ms - 232) < 1e-6 && x232.small === 1 && x232.big === 3 && x232.rounds === 6 && x232.by === 'bursts' && x232.reduced === true &&
          unitsOf(f232) === '1,1,1,1,3' + ',1,3'.repeat(6) && f232.timed[0].share < 0.5 && at3(f232).length === f232.timed.length - 1 && mostUnits === 3 && mostUnits * 232 <= MS.BURST_BUDGET_MS,
      'a unit of 232 ms (a slow phone\'s composite at 3x), a plain open\'s 8 against 32 asked for: one composite at 2x first, two alone at 3x, then 1 against 3, six rounds; never more than ' + mostUnits + ' in a command buffer (' + mostUnits * 232 + ' ms held, at most 800; page 5 put 32 there, 7424 ms)',
      JSON.stringify({ row: x232, units: unitsOf(f232) }));
    var bar232 = 'Costs: the composite at 3x, f32, step2 (slow here: 1 against 3). This device is slow: Costs takes about 3 minutes here.';
    check(f232.bars.indexOf(bar232) >= 0 && f232.bars.some(function (b) { return /^Costs: the composite at 3x, f32, step2$/.test(b); }) && f232.rows.indexOf('composite 3x f32 step2 | 232.000 ms (1 against 3)') >= 0 &&
          f232.summary.indexOf('\nCosts (bursts sized to this device so that none holds the graphics over 0.8 s; the composite at 3x: 1 against 3 in one command buffer, 6 rounds, the median difference; ms each):\n  composite: 3x f32 step2 232.000 (1 against 3)') >= 0 &&
          / \(measured by bursts of 1 against 3\)$/.test(f232.r.verdicts.R1.says),
      '... and the page says so: the bar "' + bar232 + '", section 3\'s row "232.000 ms (1 against 3)", the summary\'s line and R1', JSON.stringify({ bars: f232.bars, rows: f232.rows.slice(0, 2), R1: f232.r.verdicts.R1.says }));
    // (control: the run of case 5, this machine's software adapter with no device pretended: the sizes asked for, nothing said)
    check(comp.length >= 4 && comp.every(function (x) { return x.small === 1 && x.big === 3 && x.rounds === 2 && x.by === 'bursts' && x.reduced === false; }) && /\nCosts \(bursts of 8 and 32 in one command buffer, 10 rounds, the median difference; ms each\):/.test(summary) &&
          !/slow here|sized to this device|single frames|against/.test(summary.split('\n').filter(function (l) { return /^Costs|^  composite/.test(l); }).join('\n')),
      'control: with no device pretended (case 5\'s run, the software adapter left to the sizes asked for) each row keeps 1 against 3, two rounds, not made smaller, and the summary\'s line is page 5\'s word for word', JSON.stringify(comp.map(function (x) { return [x.small, x.big, x.rounds, x.reduced]; })));
    var f500 = await firstRow(500), x500 = (f500.r.costs.composite || [])[0] || {};
    check(Math.abs(x500.ms - 500) < 1e-6 && x500.by === 'single frames' && x500.reduced === true && x500.fixed === undefined && unitsOf(f500) === '1,1,1,1' && at3(f500).length === 3 &&
          f500.rows.indexOf('composite 3x f32 step2 | 500.000 ms (single frames)') >= 0 && f500.bars.indexOf('Costs: the composite at 3x, f32, step2 (slow here: single frames). This device is slow: Costs takes about 3 minutes here.') >= 0 &&
          f500.summary.indexOf('; the composite at 3x: single frames, the median of 3; ms each):') > 0,
      'a unit of 500 ms (two do not fit 0.8 s): the row is the median of three single composites, one in each command buffer, and says "single frames" (the bar, the row, the summary)', JSON.stringify({ row: x500, units: unitsOf(f500), bars: f500.bars }));
    var f2000 = await firstRow(2000), x2000 = (f2000.r.costs.composite || [])[0] || {}, slowSays = 'n/a: too slow to measure safely here (one would take about 2000 ms)';
    check(x2000.ms === slowSays && x2000.small === undefined && x2000.by === undefined && at3(f2000).length === 0 && unitsOf(f2000) === '1,1' && f2000.rows.indexOf('composite 3x f32 step2 | ' + slowSays) >= 0 &&
          f2000.r.verdicts.R1.ok === null && !f2000.r.errors.some(function (e) { return /too slow/.test(e); }) && f2000.r.log.some(function (l) { return /costs, the composite at 3x, f32, step2: too slow to measure safely here/.test(l); }) &&
          f2000.summary.indexOf('\nCosts (bursts sized to this device so that none holds the graphics over 0.8 s; ms each):\n  composite: 3x f32 step2 ' + slowSays) >= 0,
      'a unit of 2000 ms: the composite at 2x, timed twice, says one at 3x would take about 2000 ms, so none is submitted at 3x (' + at3(f2000).length + ' there); the row says "' + slowSays + '", R1 is not judged, and it is no error of the page', JSON.stringify({ row: x2000, timed: f2000.timed, R1: f2000.r.verdicts.R1 }));
    await s1.close();
    // the long run's burst, the thirty minutes' warning, the live loop's guard
    var s2 = await ctx5.newPage();
    s2.on('pageerror', function (e) { sErrors.push('slow 2: ' + e.message); });
    await s2.goto(URL0);
    await within(s2.evaluate(function () { return window.__light.ready; }), 180000, 'ready (slow 2)');
    var g0 = await s2.evaluate(function () { return window.__light.frames(1).then(function () { return window.__light.guard(); }); });
    await s2.evaluate(function () { window.__light.pretend({ ms: 232, full: true, liveMs: 200 }); window.__light.timed(); window.__sP = window.__light.run('long'); });
    await s2.waitForFunction(function () { var r = window.__light.results(); return r.long.bursts && r.long.bursts.length >= 1; }, null, { timeout: 240000, polling: 100 }).catch(function () {});
    var lb1 = await s2.evaluate(function () { return { burst: (window.__light.results().long.bursts || [])[0], timed: window.__light.timed().filter(function (x) { return x.label === 'light-test/long burst'; }).map(function (x) { return x.units; }).join() }; });
    var tStop = await tap(s2, '#b-stop');
    await within(s2.evaluate(function () { return window.__sP; }), 300000, 'the long run stopped');
    await atRest(s2);
    var lbx = lb1.burst || {};
    check(Math.abs(lbx.ms - 232) < 1e-6 && lbx.small === 1 && lbx.big === 3 && lbx.rounds === 3 && lbx.reduced === true && lbx.used === 3 && lb1.timed === '1,1,1,3,1,3,1,3,1,3' && tStop === true,
      'the long run\'s burst with a unit of 232 ms: two composites alone, then 1 against 3, three rounds (about 4 s of pause), never more than 3 in a command buffer; its row says how it was measured', JSON.stringify(lb1));
    // (the page's own first frames after the run: the pretended frame of 200 ms is known again)
    await s2.evaluate(function () { return window.__light.frames(2); });
    await s2.evaluate(function () { document.getElementById('s4').scrollIntoView(); });
    var endedBefore = await s2.evaluate(function () { return window.__light.results().long.ended; }), tW = await tap(s2, '#b-long');
    await s2.waitForTimeout(500);
    var w1 = await s2.evaluate(function () { return { b: window.__light.buttons(), measuring: document.body.classList.contains('measuring'), ended: window.__light.results().long.ended }; });
    var bLong = w1.b.list.filter(function (x) { return x.id === 'b-long'; })[0] || {};
    check(tW === true && w1.b.longWarn === MS.longWarnSays(200) && /^This device draws the light in 200 ms a frame \(about 5 a second\)\./.test(w1.b.longWarn) && bLong.text === 'Start anyway (30 minutes)' && !bLong.disabled && !w1.measuring && w1.ended === endedBefore,
      'the thirty minutes on a device whose frame with the light takes 200 ms: the first tap of Start says so ("' + String(w1.b.longWarn).slice(0, 90) + '...") and starts nothing; the button then reads "Start anyway (30 minutes)" (control: cases 9 and 12 above, the software adapter left alone, started at the first tap)',
      JSON.stringify(w1));
    var tW2 = await tap(s2, '#b-long');
    await s2.waitForFunction(function () { return window.__light.results().long.ended === 'running'; }, null, { timeout: 120000, polling: 100 }).catch(function () {});
    var w2 = await s2.evaluate(function () { return { b: window.__light.buttons(), ended: window.__light.results().long.ended }; });
    await tap(s2, '#b-stop');
    await atRest(s2);
    check(tW2 === true && w2.ended === 'running' && w2.b.longWarn === '' && w2.b.list.filter(function (x) { return x.id === 'b-long'; })[0].text === 'Start (30 minutes)', '... and the second tap starts them all the same, the warning gone', JSON.stringify(w2.ended));
    await s2.evaluate(function () { window.__light.pretend({ liveMs: 900 }); return window.__light.frames(1); });
    var g1 = await s2.evaluate(function () { return { g: window.__light.guard(), live: window.__light.live() }; });
    await s2.evaluate(function () { window.__light.pretend({ liveMs: 1600 }); return window.__light.frames(2); });
    var g2 = await s2.evaluate(function () { return { g: window.__light.guard(), live: window.__light.live(), errors: window.__light.results().errors }; });
    await s2.evaluate(function () { return window.__light.frames(1); });
    var g3 = await s2.evaluate(function () { return window.__light.live(); });
    check(g0.queue === 2 && g0.last && g0.last.ms > 0 && g1.g.queue === 1 && g1.live.lightOn === true && g2.live.lightOn === false && g2.errors.indexOf(MS.lightSlowSays(1600)) >= 0 && g3.simTime > g2.live.simTime && g3.on,
      'the live loop\'s guard: after a frame said to take 900 ms one frame may be in flight, not two, and the light stays on; after one with the light said to take 1600 ms the light is switched off ("' + MS.lightSlowSays(1600) + '") and Real sand carries on; before, two in flight (control: the software adapter\'s own frame, ' + Math.round(g0.last ? g0.last.ms : 0) + ' ms, left alone)',
      JSON.stringify({ before: g0, at900: g1.g, at1600: g2.g, lightOn: [g1.live.lightOn, g2.live.lightOn] }));
    await s2.close();
    // the wait after the graphics stopped by themselves (?quick=1 waits only when asked: &cool= seconds)
    ctx6 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
    await ctx6.grantPermissions(['clipboard-read', 'clipboard-write']);
    var COOL = URL0 + '&cool=45', k1 = await ctx6.newPage();
    k1.on('pageerror', function (e) { sErrors.push('wait 1: ' + e.message); });
    await k1.goto(COOL);
    await within(k1.evaluate(function () { return window.__light.ready; }), 180000, 'ready (wait 1)');
    var bK0 = await k1.evaluate(function () { return window.__light.buttons().list; }), tK = await tap(k1, '#b-costs'), inK = await barSays(k1, '^Costs: the composite at 3x, f32, step2', 120000);
    await k1.waitForTimeout(300);
    await k1.evaluate(function () { window.__light.loseByItself(); });
    await k1.waitForTimeout(2500);
    await k1.close();
    var k2 = await ctx6.newPage();
    k2.on('pageerror', function (e) { sErrors.push('wait 2: ' + e.message); });
    await k2.goto(COOL);
    await within(k2.evaluate(function () { return window.__light.ready; }), 180000, 'ready (wait 2)');
    var bK = await k2.evaluate(function () { return { list: window.__light.buttons().list, copy: { text: document.getElementById('b-copy-top').textContent, disabled: document.getElementById('b-copy-top').disabled }, cooling: window.__light.guard().cooling,
      log: window.__light.results().log.filter(function (l) { return /the measures wait/.test(l); }) }; });
    var tWait = await k2.click('#b-costs', { timeout: 1500 }).then(function () { return 'tapped'; }, function () { return 'cannot be tapped'; }), dK = await k2.evaluate(domOf);
    var waitRe = /^The graphics stopped a moment ago\. To be safe, wait \d+ s before you measure again\.$/;
    // (a page of the same storage asked for no wait: ?quick=1 without &cool=)
    var k3 = await ctx6.newPage();
    k3.on('pageerror', function (e) { sErrors.push('wait 3: ' + e.message); });
    await k3.goto(URL0);
    await within(k3.evaluate(function () { return window.__light.ready; }), 180000, 'ready (wait 3)');
    var bK3 = await k3.evaluate(function () { return window.__light.buttons().list; });
    await k3.close();
    check(tK === true && inK && bK0.every(function (x) { return !x.disabled && !waitRe.test(x.text); }) && bK.list.length === 6 && bK.list.every(function (x) { return x.disabled && waitRe.test(x.text); }) && bK.cooling > 0 && bK.cooling <= 45000 &&
          bK.copy.text === 'Copy results' && !bK.copy.disabled && tWait === 'cannot be tapped' && !dK.measuring && dK.lastSays.length === 1 && bK.log.length === 1 &&
          bK3.every(function (x) { return !x.disabled && !waitRe.test(x.text); }),
      'the graphics stopped by themselves during Costs; the page opened again within the wait: every section\'s button says "' + (bK.list[0] && bK.list[0].text) + '" and cannot be tapped, Copy results can, and the earlier open\'s results are offered (controls: before the loss the buttons read their labels; a page asked for no wait measures at once)',
      JSON.stringify({ wait: bK.list.map(function (x) { return [x.id, x.disabled, x.text]; }), copy: bK.copy, tap: tWait, none: bK3.map(function (x) { return x.disabled; }), log: bK.log }));
    await k2.waitForFunction(function () { return !document.getElementById('b-costs').disabled; }, null, { timeout: 60000, polling: 250 }).catch(function () {});
    var bK2 = await k2.evaluate(function () { return window.__light.buttons().list; }), tAfter = await k2.click('#b-rhythm', { timeout: 90000 }).then(function () { return true; }, function (e) { return 'not tapped: ' + String(e && e.message || e).split('\n')[0]; });   // (the run's other pages still draw, in software: a tap can take long here)
    // (the rhythm first waits for the frames in flight, then shows its bar: its result is waited for, not the bar)
    await k2.waitForFunction(function () { return !!window.__light.results().rhythm.kind && !document.body.classList.contains('measuring'); }, null, { timeout: 120000, polling: 250 }).catch(function () {});
    var rK2 = await k2.evaluate(function () { return window.__light.results().rhythm.kind; });
    check(bK2.every(function (x) { return !x.disabled; }) && bK2[0].text === 'Measure the quick ones (about 2 minutes)' && bK2[3].text === 'Measure (about a minute)' && tAfter === true && !!rK2,
      '... and once the wait is over the buttons read their labels again and measure (the rhythm, by its button)', JSON.stringify({ tap: tAfter, rhythm: rK2, dom: await k2.evaluate(domOf), log: await k2.evaluate(function () { return window.__light.results().log.slice(-4); }) }) + ' ' + JSON.stringify(bK2.map(function (x) { return [x.id, x.disabled, x.text]; })));
    await k2.close();
    check(sErrors.length === 0, 'no page error on those pages', sErrors.join(' | '));
  } catch (e) {
    check(false, 'no exception', e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : String(e));
  } finally {
    await browser.close();
    server.close();
  }
  console.log('light-page-smoke: ' + (count - failures) + '/' + count + ' passed in ' + Math.round((Date.now() - t0) / 1000) + ' s');
}
// (as lab-sand: the browser's last connections to the server would keep Node waiting)
main().catch(function (e) { check(false, 'no exception', String(e && e.stack || e)); }).then(function () { process.exit(failures ? 1 : 0); });
