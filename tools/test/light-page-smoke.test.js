/*
 * The light test page (lab/light/), headless, with WebGPU in software (SwiftShader): a smoke run
 * of every section in ?quick=1 (seconds, not minutes) on the 1-minute glass. It checks that the
 * page works and fills its results, not what anything costs: SwiftShader is not a phone.
 * Browser runs on this machine go one at a time under the heavy lock (see docs/testing.md); run-all
 * runs this only when its filter names "light".
 *
 *  1 load     ready, no page error; Real sand's build is the one the page expects; the light is
 *             the engine, its build named; the start's times and every pipeline's, Real sand's and
 *             the light's; the first open is cold; a section's button taken before the start says
 *             to wait, and the line goes once started; at rest the busy bar is not on screen (control:
 *             during a measure it is), the page's files say one build, nothing is offered from an
 *             earlier open (nothing kept yet), section 7 names the sections to do
 *  8 errors   a GPU error no error scope catches reaches the results, each kind once with its count
 *             (control: none before it); after Lose the device, the new device's too
 *  1b quick   Measure the quick ones by its button, Stop during Costs: they end there (the probe is
 *             not drawn), the bar goes and says nothing stale; the first measure of Costs made to fail
 *             (?quick=1's hook) says so in its place and the next is measured; the results are kept
 *             for the next open after each measure (localStorage, this build's stamp)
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
 *             wall), brighter than white (answered by the test), twenty minutes in seconds, a
 *             lost device rebuilt; each fills its fields; then every field is filled, the summary
 *             names each section and the JSON after it parses (control: a field taken out is named);
 *             the bursts' targets carry their scale, as burstTarget sizes them within the device's
 *             largest texture; the page's own measures make no GPU error no scope catches; section
 *             5 is made again on the new device after Lose the device (control: right after it, the
 *             old one's are gone)
 *  9 lost     the device lost by itself during the long run (?quick=1's hook): the run ends at once
 *             with its segments kept, the sections come back, the bar stays saying what happened and
 *             what to do, as every section's button does; Copy results can be tapped and has the
 *             run; Stop does no harm; Lose the device says why it cannot run and asks nothing
 *  6 reload   a second open is warm (control: the first was cold); the results kept before it are
 *             offered and copied whole, apart from the new open's (they start empty); a run that
 *             never ended is reported at the next open (control: none without one)
 *  7 no GPU   without WebGPU the page says what it needs and that Real sand would stop for it, and
 *             every section's button that the page did not start (control: with it they measure); a
 *             page whose stamp is another build's says to wait 10 minutes and reload (control: the
 *             page as served says nothing); no page error in the whole run (control: one made is seen)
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
/** What the section buttons say when the page did not start (test.mjs NOT_STARTED). */
var NOT_STARTED = 'The page did not start: tap Copy results and send it.';
/** The page as the owner sees it: the busy bar, the sections, the lines and buttons that speak. */
function domOf() {
  var $ = function (id) { return document.getElementById(id); }, b = $('busy');
  return { measuring: document.body.classList.contains('measuring'), busyShown: getComputedStyle(b).display !== 'none', busyText: $('busy-text').textContent,
    sections: getComputedStyle($('sections')).visibility, status: $('status').textContent, left: $('r-left').textContent, mix: $('mix').textContent, where: $('where').textContent,
    lastHidden: $('last').hidden, lastSays: $('last-says').textContent, quick: $('b-quick').textContent, loss: $('b-loss').textContent, costs: $('b-costs').textContent, question: !$('question').hidden };
}
/** What localStorage keeps for the next open (test.mjs RESULTS), or null. */
function keptOf() { try { return JSON.parse(localStorage.getItem('hourglass-light-results')); } catch (e) { return 'unreadable'; } }
/** The JSON of a Copy results text. */
function jsonOf(text) { return JSON.parse(text.slice(text.indexOf('\n\n{') + 2)); }
/** A tap on a button as the owner taps it: true, or why it could not be tapped (a check says it; the run goes on). */
function tap(pg, sel) { return pg.click(sel, { timeout: 10000 }).then(function () { return true; }, function (e) { return 'not tapped: ' + String(e && e.message || e).split('\n')[0]; }); }
/** Until the page is at rest (nothing measuring), up to ms. */
function atRest(pg, ms) { return pg.waitForFunction(function () { return !document.body.classList.contains('measuring'); }, null, { timeout: ms || 240000, polling: 250 }).catch(function () {}); }

async function main() {
  var server = srv.start(PORT, ROOT);
  var browser = await playwright.chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader'] });
  var ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  var page = await ctx.newPage(), errors = [], pageErrors = [];
  page.on('pageerror', function (e) { errors.push(e.message); pageErrors.push(e.message); });
  page.on('console', function (m) { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  var L = function (fn, a, ms, what) { return within(page.evaluate(fn, a), ms || 120000, what || 'the page'); };
  try {
    /* ---- 1 load ---- */
    await page.goto(URL0);
    // (a section's button taken before the page has started: it says to wait; 262bd20's did nothing)
    var tEarly = await tap(page, '#b-costs'), early = await page.evaluate(function () { return document.getElementById('status').textContent; });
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

    // at rest: the busy bar not on screen, the files of one build, nothing kept and nothing offered, section 7 naming what is to do
    var d0 = await L(domOf), k0 = await L(keptOf);
    check(tEarly === true && early === 'The page is still starting: wait for the glass, then tap again.' && d0.status === '' && r.costs.composite === null,
      'a section\'s button taken before the page has started says to wait for the glass and measures nothing (262bd20\'s did nothing, silently); once started, the line goes', JSON.stringify({ tap: tEarly, early: early, after: d0.status }));
    check(!d0.busyShown && d0.busyText === '' && r.meta.files === 'one build' && d0.mix === '' && d0.lastHidden && k0 === null && d0.where === 'You are in: browser tab.' &&
          d0.left === 'Still to do: 0 Lose the device, 2 Rhythm, 3 Costs, 4 Thirty minutes, 5 Brighter than white, 6 Same picture.',
      'at rest the busy bar is not on screen (262bd20 showed it, hidden or not; control below: during a measure it is), the page\'s files say one build, nothing kept or offered yet, section 7 names the sections to do, a computer is not told of a Home Screen', JSON.stringify(d0));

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

    /* ---- 1b the quick ones, by their button, and Stop during Costs ---- */
    // (the first measure of section 3 fails, as WebKit's first f16 composite might: the next must still be measured)
    await L(function () { window.__light.failOnce('composite'); });
    var tq = await tap(page, '#b-quick');
    await page.waitForFunction(function () { return /^Costs: the composite at 3x, f32, step3/.test(document.getElementById('busy-text').textContent); }, null, { timeout: 180000, polling: 100 }).catch(function () {});
    var dq = await L(domOf), ts = await tap(page, '#b-stop');
    await atRest(page);
    await page.waitForTimeout(2000);                          // (the probe, were it next, would have begun)
    var dq2 = await L(domOf);
    await atRest(page);                                       // (and whatever they went on to is done: the test goes on from a page at rest)
    var rq = await L(function () { return window.__light.results(); }), kq = await L(keptOf);
    check(tq === true && ts === true && dq.measuring && dq.busyShown && dq.sections === 'hidden' && !dq2.measuring && !dq2.busyShown && dq2.busyText === '' && dq2.sections === 'visible' &&
          !!rq.rhythm.kind && rq.probe.regions === null && rq.log.some(function (l) { return / costs: stopped$/.test(l); }),
      'Measure the quick ones by its button, Stop during Costs: they end there (the probe is not drawn: 262bd20 went on to it), the bar goes with nothing on it, the sections come back; during them the bar was on screen and the sections hidden (control)',
      JSON.stringify({ taps: [tq, ts], during: dq, after: dq2, rhythm: rq.rhythm.kind, probe: !!rq.probe.regions }));
    var cq = rq.costs.composite || [];
    check(cq.length >= 2 && /^n\/a: test: the composite failed$/.test(cq[0].ms) && typeof cq[1].ms === 'number' && cq[1].ms > 0 && cq[1].optics === 'step3' &&
          rq.errors.some(function (e) { return /^costs, the composite at 3x, f32, step2: test: the composite failed$/.test(e); }),
      'a measure of section 3 that fails says so in its place ("' + (cq[0] && cq[0].ms) + '") and the next is still measured (262bd20 tried all of section 3 at once: one failure ended it)', JSON.stringify(cq.map(function (x) { return [x.scale, x.optics, x.ms]; })));
    check(kq && typeof kq === 'object' && kq.stamp === 'page ' + PAGE + ' light ' + LIGHT_BUILD + ' sand ' + BUILD && kq.opened === rq.meta.when && /^Light test \(page /.test(kq.text) && /\nRhythm at rest: /.test(kq.text) && jsonOf(kq.text).rhythm.kind === rq.rhythm.kind,
      'the results are kept for the next open after each measure (localStorage, this build\'s stamp, this open\'s): the rhythm\'s are there; before any, nothing was (control above)', kq && typeof kq === 'object' ? JSON.stringify({ stamp: kq.stamp, saved: kq.saved, length: kq.text.length }) : String(kq));

    /* ---- 5 sections (the fence, 4, last: it switches the light off) ---- */
    var runs = [['rhythm', {}], ['costs', {}], ['probe', {}], ['hdr', { answer: 'no' }], ['long', {}], ['loss', { answer: 'yes' }]];
    var res = {};
    for (var i = 0; i < runs.length; i++) {
      var t1 = Date.now();
      try {
        res[runs[i][0]] = await L(function (x) { return window.__light.run(x[0], x[1]).then(function () { return window.__light.results(); }); }, runs[i], 300000, runs[i][0]);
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
      'twenty minutes, in seconds: ' + lg.segments.length + ' segments of sand alone and with the light, at ' + lg.owner.shape + ' then the heaviest (' + lg.heaviest.shape + '), ' + lg.bursts.length + ' bursts; wake lock: ' + lg.wakeLock,
      JSON.stringify(lg.totals));
    check(R.hdr.answer === 'no' && R.hdr.echo && R.hdr.media !== null, 'brighter than white: the answer kept, and what the HDR canvas said', JSON.stringify(R.hdr));
    check(R.loss.kept === 'yes' && R.loss.rebuildMs > 0 && R.loss.parts.device > 0 && R.loss.parts.firstFrame > 0 && typeof R.loss.probe === 'string',
      'a lost device: the answer kept, everything rebuilt in ' + Math.round(R.loss.rebuildMs) + ' ms', JSON.stringify(R.loss.parts));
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
    check(dAll.left === 'Every field is filled.', 'section 7 says every field is filled (at the load it named the sections to do: control)', dAll.left);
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
    var k9 = await L(keptOf);
    await L(function () { window.__light.loseByItself(); });
    await page.waitForFunction(function () { return /^the graphics stopped/.test(window.__light.results().long.ended || ''); }, null, { timeout: 30000, polling: 100 }).catch(function () {});
    await page.waitForTimeout(500);
    var r9 = await L(function () { return window.__light.results(); }), d9 = await L(domOf);
    var says9 = 'The graphics stopped at minute 0. Your results so far are kept: tap Copy results, then reload.';
    check(tl === true && /^the graphics stopped at minute 0 \((owner|heaviest)\)$/.test(r9.long.ended) && r9.long.segments.length >= 1 && !!r9.long.totals && r9.crash.lost && /^in the long run, at minute 0 /.test(r9.crash.lost.during) &&
          !d9.measuring && d9.sections === 'visible' && d9.busyShown && d9.busyText === says9 && d9.status === says9 && d9.quick === says9 && d9.loss === says9 && d9.costs === says9,
      'the device lost by itself in the long run (the test hook, ?quick=1 only): the run ends at once with its ' + r9.long.segments.length + ' segments, the sections come back, and the bar stays: "' + d9.busyText + '", as every section\'s button says (262bd20: the run never ended, the sections stayed hidden)',
      JSON.stringify({ ended: r9.long.ended, lost: r9.crash.lost, dom: d9 }));
    await L(function () { document.getElementById('s7').scrollIntoView(); });
    await page.waitForTimeout(500);
    var hit = await L(function () { var b = document.getElementById('b-copy'), q = b.getBoundingClientRect(), e = document.elementFromPoint(q.x + q.width / 2, q.y + q.height / 2); return e === b; });
    var tc = await tap(page, '#b-copy');
    var copied9 = await L(function () { return document.getElementById('results-text').value; });
    var tst = await tap(page, '#b-stop');
    await page.waitForTimeout(500);
    var d9b = await L(domOf);
    check(hit && tc === true && tst === true && /\nThe graphics stopped by themselves in the long run, at minute 0 /.test(copied9) && /\nThe long run \(the graphics stopped at minute 0 /.test(copied9) && jsonOf(copied9).long.segments.length === r9.long.segments.length &&
          d9b.busyText === says9 && !d9b.measuring && d9b.sections === 'visible',
      'then Copy results can be tapped (nothing over it) and has the run as far as it went; Stop can be tapped and does no harm', JSON.stringify({ hit: hit, taps: [tc, tst], after: d9b }));
    var tlo = await tap(page, '#b-loss');
    await page.waitForTimeout(1500);
    var r9c = await L(function () { return window.__light.results(); }), d9c = await L(domOf), k9b = await L(keptOf);
    check(tlo === true && !d9c.question && d9c.loss === says9 && r9c.loss.rebuildMs === before9.loss.rebuildMs && r9c.loss.kept === before9.loss.kept,
      'Lose the device, after that, says why it cannot run (its own button: the graphics stopped, Copy results, reload), asks nothing and changes nothing (262bd20 waited for ever)', JSON.stringify({ question: d9c.question, loss: r9c.loss }));
    var k9j = k9 && typeof k9 === 'object' ? jsonOf(k9.text) : null;
    check(k9j && k9j.long.ended === 'running' && k9j.long.segments.length >= 1 && k9b && /\nThe graphics stopped by themselves in the long run/.test(k9b.text),
      'the long run\'s results were kept for the next open as its segments closed (this run\'s, running, not the run before), and again at the loss', k9j ? k9.saved + ' ' + k9j.long.ended + ' ' + k9j.long.segments.length + ' / ' + (k9b && k9b.saved) : String(k9));

    /* ---- 6 reload ---- */
    await page.reload();
    var r2 = await L(function () { return window.__light.ready; }, null, 180000, 'ready again');
    check(r2.start.kind === 'warm' && r2.start.opens === 2 && r2.start.history.length === 2 && r2.start.history[0].kind === 'cold' && r2.crash.lastRun === 'none',
      'opened again: warm, the second open, the cold one kept beside it; no run left unfinished (control for the next)', JSON.stringify({ kind: r2.start.kind, opens: r2.start.opens }));
    var d6 = await L(domOf), tlast = d6.lastHidden ? 'hidden' : await tap(page, '#b-copy-last');
    var lastText = await L(function () { return document.getElementById('last-text').value; });
    check(tlast === true && !d6.lastHidden && /^Results from your last open, \d\d:\d\d:$/.test(d6.lastSays) && lastText === k9b.text && r2.long.ended === null && r2.crash.lost === 'none' && r2.rhythm.kind === null &&
          !r2.errors.some(function (e) { return /lost by itself/.test(e); }) && /\nThe graphics stopped by themselves/.test(lastText),
      'the results kept before the reload are offered ("' + d6.lastSays + ' Copy") and copied whole; the new open\'s own start empty, the old ones not mixed in (control: they are in the copied text)', JSON.stringify({ lastSays: d6.lastSays, length: lastText.length }));
    await L(function () { sessionStorage.setItem('hourglass-light-run', JSON.stringify({ minute: 7, phase: 'owner', segment: 'light' })); });
    await page.reload();
    var r3 = await L(function () { return window.__light.ready; }, null, 180000, 'ready a third time');
    var crash = await page.evaluate(function () { return document.getElementById('crash').textContent; });
    check(r3.crash.lastRun && r3.crash.lastRun.minute === 7 && /The last run stopped at minute 7 \(owner, light\)/.test(crash) && r3.verdicts.R7.ok === false,
      'a run that never ended is reported at the next open: "' + crash + '"');

    /* ---- 7 no GPU (its page served with another build's stamp: a mix of old and new files) ---- */
    var p0 = await ctx.newPage(), p0errors = [];
    p0.on('pageerror', function (e) { p0errors.push(e.message); });
    await p0.addInitScript(function () { Object.defineProperty(Navigator.prototype, 'gpu', { get: function () { return undefined; } }); });
    await p0.route(function (u) { return u.pathname === '/lab/light/'; }, async function (route) {
      var resp = await route.fetch(), body = (await resp.text()).replace('content="page ' + PAGE + ' light ', 'content="page 0 light ');
      await route.fulfill({ response: resp, body: body });
    });
    await p0.goto(URL0);
    var r0 = await within(p0.evaluate(function () { return window.__light.ready; }), 60000, 'ready without WebGPU');
    var note = await p0.evaluate(function () { var n = document.getElementById('notice'); return n.hidden ? '' : n.textContent; });
    var noteMain = await page.evaluate(function () { return document.getElementById('notice').hidden; });
    check(/needs WebGPU/.test(note) && /iOS 26/.test(note) && r0.device.gpu === false && r0.device.realWhy.code === 'nogpu' && r0.device.realWhy.stops && noteMain === true,
      'without WebGPU: the page says it needs it (iOS 26), and that Real sand would stop for it; with it, no such notice (control)', note.slice(0, 120));
    var d7 = await p0.evaluate(domOf), dMain = await L(domOf);
    var t7 = await tap(p0, '#b-costs');
    await p0.waitForTimeout(500);
    check(t7 === true && d7.quick === NOT_STARTED && d7.costs === NOT_STARTED && d7.loss === NOT_STARTED && /^Measure/.test(dMain.costs) && /^Measure the quick ones/.test(dMain.quick) && p0errors.length === 0,
      'without WebGPU every section\'s button says "' + NOT_STARTED + '", and taking one makes no error (262bd20\'s did nothing, silently); with WebGPU they measure (control)', JSON.stringify({ costs: d7.costs, main: dMain.costs, errors: p0errors }));
    check(d7.mix === 'A mix of old and new files: wait 10 minutes, then reload.' && /^a mix of old and new files \(the page is "page 0 light /.test(r0.meta.files) && dMain.mix === '' && r3.meta.files === 'one build',
      'a page whose stamp is another build\'s than its scripts\' says: "' + d7.mix + '", and its results say so; the page as served says nothing (control)', r0.meta.files);
    await p0.close();
    // no page error in the whole run: one made here is seen (control), and is the only one
    await page.evaluate(function () { setTimeout(function () { throw new Error('the smoke\'s own control'); }, 0); });
    await page.waitForTimeout(500);
    check(pageErrors.length === 1 && /the smoke's own control/.test(pageErrors[0]), 'no page error in the whole run (an error made here is seen: control)', pageErrors.join(' | '));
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
