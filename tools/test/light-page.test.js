#!/usr/bin/env node
/*
 * The light test page's arithmetic (lab/light/measure.mjs) in Node, without a browser: what the
 * phone page computes from what it measures.
 *
 * Checks, each with its control (a wrong input or a wrong version that the check must catch):
 *  - the display's rhythm: 60, 120 and 30 a second (30: Low Power Mode suspected) from the
 *    median time between frames, another rhythm named as such; the p95 is the nearest rank;
 *  - a burst's cost removes a submit's fixed latency (the sand lab's burstCost); the synthetic
 *    sweep's line per scale, whether its cost follows the pixels, and where the loop costs as
 *    much as the pass;
 *  - the heat guard counts as realsand/modes.mjs does: slower than 0.6 of real time for 20 s
 *    in a row (not 19.9 s, and a frame at 0.6 starts the count again);
 *  - the long run's schedule: sand only first, then sand with the light, by turns; one Flip in
 *    the middle of each segment; a burst every 5 minutes from the start; events between frames
 *    counted once, however the frames fall;
 *  - cold on the first open of a build (another page, light or sand build is another build),
 *    warm after, with the opens counted and the last starts kept;
 *  - the turning glass's pose is the engine's pose.js's (light-unit holds its pull-back to app.js
 *    applyBody's) from what the page gives it: the camera on the window's centre at the Zen size,
 *    pulled back while the glass spins to fit the frame's diagonal at its CSS size (control: the
 *    frame's box in cells), the glass lifted and the camera with it; the Flip's ease; the sand's
 *    field in a turned glass is app-sand.mjs's upright field;
 *  - where the grains are drawn: into the sand texture by its cellToTexel, at the texel the engine
 *    reads (its two scales: control, their mean for both), onto a canvas as the sand lab's
 *    grainLook draws them (an earlier version of this file had a sign wrong: control);
 *  - the sunlit sand (host-web.mjs), as the app draws Real sand by default: the tone table's layout
 *    as grains.mjs reads it (control: its bytes the other way round), the app's own key on sand alone
 *    as app-sand.mjs _litLook turns it (its lines still there; control: turned the other way), every
 *    field of look.lit that encode reads (control: one left out); the summary says which light;
 *  - the probe's region means, rgba and bgra;
 *  - the results: every field (a null, a number that is not finite or an empty list that must
 *    hold something is named), the rules' verdicts at their limits, the summary in plain words,
 *    the JSON after it; where the page was opened;
 *  - the module touches no page and no GPU (it runs here).
 *
 *   node tools/test/light-page.test.js
 */
'use strict';
var path = require('path'), fs = require('fs');
var count = 0, failures = 0;
function check(ok, what, detail) {
  count++; if (!ok) failures++;
  console.log((ok ? 'ok    ' : 'FAIL  ') + what + (detail !== undefined && detail !== '' ? '  — ' + detail : ''));
}
var ROOT = path.join(__dirname, '..', '..');
var near = function (a, b, e) { return Math.abs(a - b) <= e; };

/** A results object with every field filled, as a phone's would be (the schema in one place: measure.mjs newResults). */
function slowLeft0(M) { var r = sample(M); r.costs.submits = 'n/a: too slow to measure safely here (one took 500 ms)'; return r; }
function sample(M) {
  var r = M.newResults();
  Object.assign(r.meta, { light: 'optics-1', lightKind: 'engine', sand: '11', sandExpected: '11', sandLight: 'sunlit, as the app draws it by default', ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1',
    where: 'Safari tab', standalone: false, quick: false, when: '2026-11-30T20:00:00Z', amount: '60 min' });
  Object.assign(r.start, { kind: 'cold', opens: 1, adapterMs: 12, deviceMs: 30, sandPipelinesMs: 400, lightPipelinesMs: 120,
    pipelines: [{ label: 'lab g2p2g', kind: 'compute', ms: 210 }, { label: 'light/composite', kind: 'render', ms: 90 }], bakeMs: 3.2, firstFrameMs: 900,
    history: [{ kind: 'cold', firstFrameMs: 900, at: '2026-11-30T20:00:00Z' }] });
  Object.assign(r.loss, { kept: 'yes', probe: 'kept', rebuildMs: 640, parts: { device: 40, pipelines: 420, light: 100, firstFrame: 80 } });
  Object.assign(r.device, { gpu: true, adapter: { vendor: 'apple', architecture: 'common-3', device: '', description: '' }, fallback: false,
    features: { 'shader-f16': true, 'timestamp-query': false, 'float32-filterable': true, 'rg11b10ufloat-renderable': true },
    limits: { maxTextureDimension2D: 16384 }, format: 'bgra8unorm', deviceError: 'none', hdrMedia: true, p3: true, dpr: 3, screen: { w: 393, h: 852 }, viewport: { w: 393, h: 852 },
    realWhy: { stops: false, code: 'none', says: 'Real sand would run here', checks: [{ code: 'nogpu', ok: true }] } });
  Object.assign(r.rhythm, { n: 600, median: 16.67, p95: 17.4, hz: 60, kind: '60', lowPower: false });
  Object.assign(r.costs, {
    composite: [{ scale: 3, precision: 'f32', optics: 'step2', ms: 1.5, mpx: 3.0 }, { scale: 3, precision: 'f16', optics: 'step2', ms: 1.2, mpx: 3.0 }],
    bakeSlice: { ms: 0.3 }, causticSlice: { ms: 0.4 }, shadow: { ms: 0.2 }, substep: { ms: 1.4, small: 24, big: 96, points: 33000 }, grains: { ms: 0.8 },
    submits: { one: 14, two: 14.2, extraPct: 1.4 }, blur: { with: { gpuMs: 15, rafMedian: 16.7 }, without: { gpuMs: 14.8, rafMedian: 16.7 }, costMs: 0.2, breaks: false },
    sweep: [{ scale: 3, iterations: 0, ms: 0.3, mpx: 3 }, { scale: 3, iterations: 32, ms: 0.6, mpx: 3 }], sweepSays: 'the loop\'s cost follows the pixels',
    timestamps: { offered: false, passes: [] } });
  Object.assign(r.long, { owner: { shape: 'classic', grain: 'classic' }, heaviest: { shape: 'onion' },
    segments: [{ phase: 'owner', index: 0, kind: 'sand', s: 30 }], minutes: [{ phase: 'owner', minute: 0, rafMedian: 16.7 }], bursts: [{ phase: 'owner', t: 0, ms: 1.5 }],
    wakeLock: 'held', ended: 'done', hidden: { times: 0, s: 0 },
    totals: { sand: { minutes: 15, drawnPerS: 60, substepsPerS: 478, simReal: 0.99, skipped: 3, rafMedian: 16.7, heldShare: 0.01, guardTrips: 0 },
              light: { minutes: 15, drawnPerS: 58, substepsPerS: 470, simReal: 0.98, skipped: 9, rafMedian: 16.7, heldShare: 0.02, guardTrips: 0 } } });
  Object.assign(r.hdr, { answer: 'no', echo: { toneMapping: { mode: 'extended' } }, media: true, limitTried: true });
  Object.assign(r.probe, { w: 360, h: 780, regions: [{ name: 'sand', r: 200, g: 170, b: 120, n: 100 }], vs: { against: 'swiftshader (light optics-1)', worst: { name: 'sand', d: 1.5 }, mean: 0.7, n: 13 } });
  r.meta.files = 'one build';
  r.crash.lastRun = 'none'; r.crash.lost = 'none';
  return r;
}

(async function () {
  var M = await import(path.join(ROOT, 'lab', 'light', 'measure.mjs'));
  var HW = await import(path.join(ROOT, 'lab', 'light', 'host-web.mjs'));
  var TG = await import(path.join(ROOT, 'lab', 'light', 'test-gpu.mjs'));
  var T = await import(path.join(ROOT, 'lab', 'sand', 'timer.mjs'));
  var MODES = (await import(path.join(ROOT, 'realsand', 'modes.mjs'))).MODES;

  /* ---- the module is pure ---- */
  var SRC = fs.readFileSync(path.join(ROOT, 'lab', 'light', 'measure.mjs'), 'utf8');
  var impure = function (src) {
    var code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
    return ['document', 'window', 'navigator', 'requestAnimationFrame', 'performance', 'localStorage', 'sessionStorage', 'GPUBufferUsage', 'GPUTextureUsage', 'fetch']
      .filter(function (w) { return new RegExp('\\b' + w + '\\b').test(code); });
  };
  check(impure(SRC).length === 0 && M.median === T.median && M.burstCost === T.burstCost,
    'measure.mjs touches no page and no GPU, and its median and burstCost are the sand lab\'s own (lab/sand/timer.mjs)', impure(SRC).join(', '));
  check(impure('const x = 1;\nfunction f() { return document.body; }').join() === 'document' && impure('// document.body in a comment\n').length === 0,
    '... and that check finds a page global in code, not in a comment (control)');

  /* ---- the rhythm ---- */
  var jitter = function (ms, n, amp) { var a = []; for (var i = 0; i < n; i++) a.push(ms + amp * Math.sin(i * 1.7)); return a; };
  var c60 = M.cadence(jitter(1000 / 60, 600, 0.8)), c120 = M.cadence(jitter(1000 / 120, 600, 0.4)), c30 = M.cadence(jitter(1000 / 30, 300, 1.5)), c90 = M.cadence(jitter(1000 / 90, 300, 0.3));
  check(c60.kind === '60' && !c60.lowPower && near(c60.hz, 60, 1) && c120.kind === '120' && c30.kind === '30' && c30.lowPower && c90.kind === 'other' && near(c90.hz, 90, 1.5),
    'the rhythm: 60, 120 and 30 a second (30: Low Power Mode suspected); 90 is another rhythm, by its rate', [c60, c120, c30, c90].map(function (c) { return c.kind + ' ' + c.median.toFixed(2); }).join(', '));
  var dropped = jitter(1000 / 60, 100, 0.2);
  for (var di = 0; di < 100; di += 10) dropped[di] = 2000 / 60;            // every tenth frame missed: still 60 by the median, p95 shows it
  var cd = M.cadence(dropped), stamps = [0];
  for (var si = 0; si < 10; si++) stamps.push(stamps[si] + 16 + (si % 2));
  check(cd.kind === '60' && near(cd.p95, 2000 / 60, 0.01) && M.percentile([5, 1, 4, 2, 3], 95) === 5 && M.percentile([5, 1, 4, 2, 3], 40) === 2 &&
        M.intervalsOf(stamps).join() === '16,17,16,17,16,17,16,17,16,17' && M.cadence([NaN, -1, 0]).kind === 'other',
    '... a frame missed in ten leaves it 60 a second with the p95 at two frames (nearest rank); nothing measured is another rhythm, not 60 (control)');

  /* ---- bursts ---- */
  var small = [], big = [];
  for (var bi = 0; bi < 10; bi++) { small.push(2 + 8 * 0.5 + 0.05 * Math.sin(bi)); big.push(2 + 32 * 0.5 + 0.05 * Math.cos(bi)); }
  var b = M.burstOf(small, big, 8, 32);
  check(near(b.ms, 0.5, 0.01) && near(b.fixed, 2, 0.1) && b.rounds === 10 && !near(M.median(big) / 32, 0.5, 0.05),
    'a burst\'s cost is the slope, 0.5 ms a unit, with 2 ms of a submit\'s latency removed; the big burst over its count (0.56) would not have it (control)', JSON.stringify({ ms: b.ms.toFixed(4), fixed: b.fixed.toFixed(3) }));
  var rows = [], fixedRows = [];
  [[3, 9.0], [2, 4.0]].forEach(function (s) {
    [0, 32, 128, 512].forEach(function (it) {
      rows.push({ scale: s[0], iterations: it, mpx: s[1], ms: s[1] * (0.1 + 0.002 * it) });
      fixedRows.push({ scale: s[0], iterations: it, mpx: s[1], ms: 1 + s[1] * 0.002 * it });
    });
  });
  var sw = M.sweepSays(rows), sf = M.sweepSays(fixedRows);
  check(near(sw.scales[3].base, 0.9, 1e-9) && near(sw.scales[3].perIterMpx, 0.002, 1e-12) && near(sw.scales[3].breakEven, 50, 1e-6) && sw.follows.base && sw.follows.loop && /follows the pixels/.test(sw.says) && /about 50 iterations/.test(sw.says),
    'the sweep: the line per scale (0.1 ms a megapixel, 2 us an iteration a megapixel), the loop as dear as the pass at 50 iterations, the cost following the pixels', sw.says);
  check(!sf.follows.base && sf.follows.loop && /a fixed part/.test(sf.says),
    '... and a pass with a fixed millisecond is found not to follow the pixels (control)', sf.says);

  /* ---- the heat guard ---- */
  var run = function (secs, ratioAt) {
    var g = M.newGuard(), trips = [];
    for (var f = 0; f <= secs * 60; f++) { var t = f * 1000 / 60; if (M.guardStep(g, t, ratioAt(t))) trips.push(t); }
    return trips;
  };
  var t1 = run(45, function () { return 0.5; }), t2 = run(19.9, function () { return 0.5; }), t3 = run(45, function (t) { return near(t, 10000, 9) ? 0.6 : 0.5; });
  check(MODES.GUARD_RATIO === 0.6 && MODES.GUARD_MS === 20000 && t1.length === 2 && near(t1[0], 20000, 17) && near(t1[1], 40017, 17) && t2.length === 0 && t3.length === 1 && t3[0] >= 30000,
    'the heat guard counts as realsand/modes.mjs: a trip after 20 s under 0.6 of real time (two in 45 s), none in 19.9 s, and one frame at 0.6 starts the count again (control)',
    JSON.stringify({ t1: t1.map(Math.round), t2: t2.length, t3: t3.map(Math.round) }));

  /* ---- the long run's schedule ---- */
  var L = M.LONG_RUN, ph = L.phases[0];
  var flips = [], bursts = [], prev = -1, kinds = {}, perSeg = {};
  for (var fr = 0; fr <= ph.s * 60; fr++) {
    var tt = fr / 60;
    M.eventsIn(prev, tt, L, ph.s).forEach(function (e) {
      (e.kind === 'flip' ? flips : bursts).push(e.t);
      if (e.kind === 'flip') { var sg = M.segmentAt(e.t, L); perSeg[sg.index] = (perSeg[sg.index] || 0) + 1; }
    });
    if (tt < ph.s) kinds[M.segmentAt(tt, L).index] = M.segmentAt(tt, L).kind;
    prev = tt;
  }
  var segs = Object.keys(kinds).length, alt = Object.keys(kinds).every(function (k) { return kinds[k] === (k % 2 ? 'light' : 'sand'); });
  check(ph.id === 'owner' && ph.s === 1200 && L.phases[1].id === 'heaviest' && L.phases[1].s === 600 && segs === 40 && alt && flips.length === 40 &&
        Object.keys(perSeg).length === 40 && Object.keys(perSeg).every(function (k) { return perSeg[k] === 1; }) && flips[0] === 15 && bursts.join() === '0,300,600,900',
    'the long run: 20 minutes at the owner\'s glass then 10 at the heaviest; 40 segments of 30 s, sand only first and then by turns; one Flip in the middle of each; a burst at 0, 5, 10 and 15 minutes',
    JSON.stringify({ segs: segs, flips: flips.length, bursts: bursts }));
  var once = 0, a = M.eventsIn(14.9, 15, L, 1200), bnd = M.eventsIn(15, 15.1, L, 1200), late = M.eventsIn(1190, 1300, L, 1200);
  once = a.length + bnd.length;
  check(once === 1 && a.length === 1 && late.filter(function (e) { return e.kind === 'burst'; }).length === 0 && late.every(function (e) { return e.t <= 1200; }) &&
        M.eventsIn(-1, 0, L, 1200).map(function (e) { return e.kind; }).join() === 'burst' && M.eventsIn(0, 0.016, L, 1200).length === 0,
    '... an event on a frame\'s edge is counted once (in (t0, t1]), none past the phase\'s end, the run\'s first burst at t = 0 and not again (control: the edges)');
  // (the walk's run G, finding 10: each phase of the real run ends on a whole minute, 20 and 10; the frame that crossed its end
  // opened a minute of its own, one frame long, and section 7 said "Still to do: 4 Thirty minutes" after the run was done)
  var longRun = function (Ls, dtOf, tick, least) {
    var minutes = [], bars = [];
    Ls.phases.forEach(function (ph) {
      var clock = { phase: ph.id, t: 0, seg: M.segmentAt(0, Ls), minute: 0 }, cur = { phase: ph.id, minute: 0, frames: 0, raf: [] }, k = 0;
      var close = function () { if (cur.frames >= (least || 2)) minutes.push({ phase: cur.phase, minute: cur.minute, frames: cur.frames, rafMedian: M.median(cur.raf) }); };
      for (;;) {
        var st = tick(clock, dtOf(k++), Ls, ph.s);
        if (st.end) break;
        if (st.seg) clock.seg = st.seg;
        if (st.minute !== null) { close(); cur = { phase: ph.id, minute: st.minute, frames: 0, raf: [] }; clock.minute = st.minute; }
        cur.frames++; if (cur.frames > 1) cur.raf.push(16.7);                // (the frame drawn after the tick, into the minute under way)
        bars.push(M.runSays(clock, Ls, 'held'));
      }
      close();
    });
    return { minutes: minutes, bars: bars };
  };
  // f2e4293's tick: the minute first, then the end; the frame that crossed the end was recorded (the sink kept), and a minute of one frame kept
  var oldTick = function (clock, dt, Ls, s) {
    var t0 = clock.t, t1 = t0 + dt, mi = Math.floor(t1 / 60);
    clock.t = t1;
    var minute = mi !== clock.minute ? mi : null, sg = M.segmentAt(Math.min(t1, s - 1e-9), Ls);
    if (minute !== null && t1 >= s) { clock.minute = mi; return { end: false, events: [], seg: null, minute: minute, crossed: true }; }
    if (t1 >= s) return { end: true };
    return { end: false, events: M.eventsIn(t0, t1, Ls, s), seg: sg.index !== clock.seg.index ? sg : null, minute: minute };
  };
  var oldWay = function (clock, dt, Ls, s) { if (clock.crossed) return { end: true }; var r = oldTick(clock, dt, Ls, s); if (r.crossed) clock.crossed = true; return r; };
  var runFaults = function (got, Ls) {
    var out = [], want = [];
    Ls.phases.forEach(function (ph) { for (var m = 0; m < ph.s / (Ls.minute || 60); m++) want.push(ph.id + ' ' + m); });
    var have = got.minutes.map(function (m) { return m.phase + ' ' + m.minute; });
    if (have.join() !== want.join()) out.push('minutes ' + have.filter(function (h) { return want.indexOf(h) < 0; }).join(', ') + ' (' + have.length + ' rows, ' + want.length + ' wanted)');
    got.minutes.forEach(function (m) { if (m.frames < 2 || !isFinite(m.rafMedian)) out.push(m.phase + ' minute ' + m.minute + ': ' + m.frames + ' frame'); });
    var last = got.bars[got.bars.length - 1], all = Ls.phases.reduce(function (a, p) { return a + p.s; }, 0);
    if (all >= 120 && last !== 'The long run: minute ' + (Math.round(all / 60) - 1) + ' of ' + Math.round(all / 60) + ', the heaviest glass, ' + (/sand \+ light/.test(last) ? 'sand + light' : 'sand only') + '.') out.push('the bar ends "' + last + '"');
    return out;
  };
  var at60 = function () { return 1 / 60; }, jit = function (k) { return (1 / 60) * (1 + 0.37 * Math.sin(k * 0.91)); };
  var runNow = longRun(M.LONG_RUN, at60, M.phaseTick), runJit = longRun(M.LONG_RUN, jit, M.phaseTick), runQ = longRun(M.LONG_QUICK, function (k) { return 0.45 + 0.2 * Math.sin(k); }, M.phaseTick);
  var asRes = function (got) { var r = sample(M); r.long.minutes = got.minutes.map(function (m) { return Object.assign({ s: 60, frames: m.frames, drawn: m.frames, skipped: 0, drawnPerS: 60, substepsPerS: 480, simReal: 1, heldShare: 0, rafP95: 17, gpuMs: 4, guardTrips: 0 }, m); }); return r; };
  var leftNow = M.leftSays(M.missing(asRes(runNow)));
  check(runFaults(runNow, M.LONG_RUN).length === 0 && runFaults(runJit, M.LONG_RUN).length === 0 && runFaults(runQ, M.LONG_QUICK).length === 0 && leftNow === 'Every field is filled.' &&
        runNow.minutes.length === 30 && runNow.minutes.every(function (m) { return m.frames >= 3599; }) && M.LONG_QUICK.phases.every(function (p) { return p.s % M.LONG_QUICK.minute === 0; }) &&
        M.runMinute({ phase: 'heaviest', t: 600 }, M.LONG_RUN) === 29 && M.runSays({ phase: 'heaviest', t: 600.01, seg: { kind: 'sand' } }, M.LONG_RUN, 'held') === 'The long run: minute 29 of 30, the heaviest glass, sand only.',
    'the long run\'s clock (phaseTick): each phase ends on a whole minute (20 and 10; ?quick=1\'s 8 s on its own 4-s minutes too), and the frame that crosses the end goes into no minute: 30 minute rows of a minute\'s frames each, at 60 a second and at an uneven rhythm; the bar never past "minute 29 of 30"; section 7 then says "' + leftNow + '"',
    JSON.stringify({ rows: runNow.minutes.length, faults: runFaults(runNow, M.LONG_RUN).concat(runFaults(runJit, M.LONG_RUN), runFaults(runQ, M.LONG_QUICK)) }));
  var runOld = longRun(M.LONG_RUN, at60, oldWay, 1), oldFaults = runFaults(runOld, M.LONG_RUN), oldLeft = M.leftSays(M.missing(asRes(runOld)));
  check(oldFaults.some(function (f) { return /owner minute 20: 1 frame/.test(f); }) && oldFaults.some(function (f) { return /heaviest minute 10: 1 frame/.test(f); }) && /^Still to do: 4 Thirty minutes/.test(oldLeft),
    'control: f2e4293\'s tick (the minute opened before the end, the crossing frame kept) is caught: ' + oldFaults.slice(0, 3).join('; ') + '; section 7 "' + oldLeft + '"');
  check(M.LONG_QUICK.phases.every(function (p) { return p.s <= 10; }) && M.LONG_QUICK.seg * 2 <= M.LONG_QUICK.phases[0].s,
    '?quick=1 runs the same schedule in seconds, with both kinds of segment in each phase');

  /* ---- cold and warm ---- */
  var st = M.stampOf('1', 'optics-1', '11');
  var k1 = M.startKind(null, st), s1 = M.withStart(k1.next, k1.kind, 2500, 'a'), k2 = M.startKind(s1, st), s2 = M.withStart(k2.next, k2.kind, 700, 'b');
  var k3 = M.startKind(s2, M.stampOf('1', 'optics-1', '12')), k4 = M.startKind({ stamp: st, opens: 'x' }, st), k5 = M.startKind('garbage', st);
  check(k1.kind === 'cold' && k1.opens === 1 && k2.kind === 'warm' && k2.opens === 2 && s2.history.length === 2 && s2.history[0].kind === 'cold' && s2.history[1].firstFrameMs === 700 &&
        k3.kind === 'cold' && k3.opens === 1 && k3.next.history.length === 0 && k4.kind === 'warm' && k4.opens === 1 && k5.kind === 'cold',
    'cold on the first open of a build, warm after (opens counted, the starts kept); another sand build is another build (control); a record without a count starts it again',
    JSON.stringify([k1.kind, k2.kind, k3.kind, k4.opens, k5.kind]));
  var many = { stamp: st, opens: 9, history: [1, 2, 3, 4, 5, 6, 7].map(function (i) { return { kind: 'warm', firstFrameMs: i }; }) };
  check(M.withStart(M.startKind(many, st).next, 'warm', 8, 'z').history.length === 5, '... and keeps the last five starts');

  /* ---- the turning glass: what the page gives the engine's pose.js ---- */
  var Po = require(path.join(ROOT, 'lab', 'light', 'engine', 'pose.js')), Ph = require('./lib/load-physics.js').P;
  var geo = Ph.makeGeometry(1.08), vw = 393, vh = 852, s0 = Math.min(0.94 * vw / geo.AW, 0.86 * vh / geo.AH);
  var view = { w: vw, h: vh, s0: s0, cx: vw / 2, cy: vh / 2 }, dg = s0 * Math.hypot(geo.AW, geo.AH), hFoot = geo.HB + 14 * geo.q;
  var poseAt = function (th, w, input) { return Po.poseFor((input || M.poseInput)({ theta: th, w: w, dtMs: 16, kfHold: 1, view: view, geo: geo, frame: 'frame' })); };
  var rest = poseAt(0, 0), spin = poseAt(Math.PI / 2, 4), down = poseAt(Math.PI, 0);
  check(rest.camera.cx === vw / 2 && rest.camera.cy === vh / 2 && rest.camera.s === s0 && rest.camera.roll === 0 && rest.glass.x === 0 && rest.glass.y === 0 && rest.glass.theta === 0 && rest.glass.k === 1 &&
        near(down.glass.y, 0, 1e-9) && near(down.camera.cy, vh / 2, 1e-9) && down.camera.s === s0 &&
        near(spin.kf, 0.97 * vw / dg, 1e-12) && near(spin.camera.s, s0 * spin.kf, 1e-12) && near(spin.glass.y, 0.04 * hFoot, 1e-9) &&
        near(spin.camera.cy, vh / 2 - spin.glass.y * spin.camera.s, 1e-9) && spin.glass.k === 1 && spin.glass.theta === Math.PI / 2,
    'the page\'s pose (the engine\'s pose.js, C1b (a)) on a phone: at rest the camera on the window\'s centre at s0 CSS px a cell and the glass on the table, upside down the same; spinning at 90 degrees, pulled back to fit the frame\'s diagonal across the window (kf ' + spin.kf.toFixed(3) + '), the glass lifted by the hand lift (' + spin.glass.y.toFixed(2) + ' cells) and the camera with it',
    JSON.stringify({ kf: spin.kf, lift: spin.glass.y, cy: spin.camera.cy }));
  var inCells = function (o) { var x = M.poseInput(o); x.box = { w: geo.AW, h: geo.AH }; return x; }, bad = poseAt(Math.PI / 2, 4, inCells);
  check(dg * bad.kf > 0.97 * vw + 100,
    '... and the frame\'s box given in cells, not CSS px, pulls back too little: the spinning frame\'s diagonal ' + Math.round(dg * bad.kf) + ' px across a window of ' + vw + ' (control)');
  var f0 = M.flipAt(0, 0, Math.PI), fm = M.flipAt(0.5, 0, Math.PI), f1 = M.flipAt(1, 0, Math.PI);
  check(f0.theta === 0 && f0.w === 0 && near(fm.theta, Math.PI / 2, 1e-12) && near(fm.w, Math.PI * Math.PI / 2 / M.FLIP_S, 1e-12) && near(fm.alpha, 0, 1e-9) && f1.theta === Math.PI && f1.w === 0,
    'the Flip: the sand lab\'s eased half turn in 1.2 s, fastest half way');
  var G = 2145, fl = M.fieldFor(0, 0, 0, G, 0.09), fp = M.fieldFor(Math.PI, 0, 0, G, 0.09), fq = M.fieldFor(Math.PI / 2, 2, 3, G, 0.09);
  check(fl.gravity[0] === 0 && fl.gravity[1] === -G && near(fp.gravity[1], G, 1e-9) && near(fq.gravity[0], G, 1e-9) && near(fq.gravity[1], 0, 1e-9) &&
        near(fq.omega, -2 * 0.3, 1e-12) && near(fq.alpha, -3 * 0.09, 1e-12) && near(fq.cor, 0.3, 1e-12) && fq.gate === false,
    'the sand\'s field: down the grid upright, up it upside down, along +x turned a quarter clockwise (app-sand.mjs _uprightField), the turning scaled by the square root of lambda and by lambda');

  /* ---- where the grains are drawn ---- */
  var g = { cx: 68.5, cy: 151.0 }, s = 0.65, c2t = { scale: 4.2, x0: 412, y0: 930 }, W = 824, H = 1860;
  var lt = M.lookIntoTexture(g, s, c2t, W, H), toTexel = function (c) { return [(c[0] + 1) / 2 * W, (1 - c[1]) / 2 * H]; };
  var neck = toTexel(M.clipOf(lt, g.cx, g.cy)), up10 = toTexel(M.clipOf(lt, g.cx, g.cy + 10 * s)), right5 = toTexel(M.clipOf(lt, g.cx + 5 * s, g.cy));
  check(near(neck[0], 412, 1e-6) && near(neck[1], 930, 1e-6) && near(up10[1], 930 - 42, 1e-6) && near(up10[0], 412, 1e-6) && near(right5[0], 412 + 21, 1e-6),
    'into the sand texture: the neck at cellToTexel\'s origin, 10 cells up 42 texels higher, 5 cells right 21 texels on', JSON.stringify({ neck: neck, up10: up10 }));
  // the engine's sand layer has a scale each way (light.mjs: its size over the glass's box, each rounded to whole texels, or a size forced on it)
  var c2 = { scale: 4.2, scaleX: 4.0, scaleY: 4.4, x0: 412, y0: 930 }, l2 = M.lookIntoTexture(g, s, c2, W, H);
  var n2 = toTexel(M.clipOf(l2, g.cx, g.cy)), up100 = toTexel(M.clipOf(l2, g.cx, g.cy + 100 * s)), right50 = toTexel(M.clipOf(l2, g.cx + 50 * s, g.cy));
  var LIGHT = fs.readFileSync(path.join(ROOT, 'lab', 'light', 'engine', 'light.mjs'), 'utf8'), GLASS = fs.readFileSync(path.join(ROOT, 'lab', 'light', 'engine', 'wgsl', 'glass.mjs'), 'utf8');
  var reads = function (light, wgsl) { return /put\('sandMap', m\.scaleX, m\.scaleY, m\.x0, m\.y0\)/.test(light) && wgsl.indexOf('(U.sandMap.z + p.x * U.sandMap.x) / U.sandSz.x, (U.sandMap.w - p.y * U.sandMap.y) / U.sandSz.y') >= 0; };
  check(near(n2[0], 412, 1e-6) && near(n2[1], 930, 1e-6) && near(up100[1], 930 - 440, 1e-6) && near(right50[0], 412 + 200, 1e-6) && reads(LIGHT, GLASS) &&
        !reads(LIGHT.replace('m.scaleX, m.scaleY', 'm.scale, m.scale'), GLASS),
    '... and where the engine reads it (x0 + scaleX x, y0 - scaleY y: its uniform and its WGSL, a change there found) when the two scales differ: 100 cells up 440 texels higher, 50 cells right 200 on',
    JSON.stringify({ up100: up100, right50: right50 }));
  var l1 = M.lookIntoTexture(g, s, { scale: c2.scale, x0: 412, y0: 930 }, W, H), up1 = toTexel(M.clipOf(l1, g.cx, g.cy + 100 * s));
  check(Math.abs(up1[1] - up100[1]) > 19,
    '... where their mean for both puts the grains ' + Math.abs(up1[1] - up100[1]).toFixed(0) + ' texels off (control)');
  // the sand lab's grainLook (lab/sand/main.mjs), with its k the CSS px a grid cell
  var labLook = function (th, k, hx, hy, Wc, Hc) {
    var c = Math.cos(th), sn = Math.sin(th);
    return { m: [2 * k * c / Wc, 2 * k * sn / Wc, -2 * k * sn / Hc, 2 * k * c / Hc], o: [2 / Wc * (hx - k * c * g.cx - k * sn * g.cy) - 1, 1 - 2 / Hc * (hy - k * sn * g.cx + k * c * g.cy)] };
  };
  var worst = 0;
  [0, 0.4, Math.PI / 2, 2.5, Math.PI].forEach(function (th) {
    var mine = M.lookOntoScreen(g, s, th, 1.7, 196, 420, 393, 852), lab = labLook(th, 1.7 / s, 196, 420, 393, 852);
    for (var i = 0; i < 4; i++) worst = Math.max(worst, Math.abs(mine.m[i] - lab.m[i]));
    for (var j = 0; j < 2; j++) worst = Math.max(worst, Math.abs(mine.o[j] - lab.o[j]));
  });
  var q = M.lookOntoScreen(g, s, Math.PI / 2, 1.7, 196, 420, 393, 852), tip = M.clipOf(q, g.cx, g.cy + 100 * s), px = [(tip[0] + 1) / 2 * 393, (1 - tip[1]) / 2 * 852];
  check(worst < 1e-12 && near(px[0], 196 + 170, 1e-9) && near(px[1], 420, 1e-9),
    'onto a canvas as the sand lab\'s grainLook draws (five angles); turned a quarter clockwise, the top bulb points right', 'largest difference ' + worst.toExponential(1));
  var wrong = { m: [q.m[0], q.m[1], -q.m[2], q.m[3]], o: q.o }, tipW = M.clipOf(wrong, g.cx + 100 * s, g.cy);
  check(Math.abs((1 - tipW[1]) / 2 * 852 - 420) > 100,
    '... and the earlier version\'s sign (the y row\'s x term) puts the glass\'s side off by over 100 px (control)');

  /* ---- the sunlit sand (the app draws Real sand Sunlit by default) ---- */
  (function () {
    // the tone table: 48 levels x 256 seeds, r in the low byte (unpack4x8unorm), the seed's kind in the alpha byte
    var pal = new Float32Array(1024);
    for (var s = 0; s < 256; s++) pal.set([0.5, 0.25, 0.75, s >= 240 ? 2 : 1], 4 * s);
    var t = HW.toneTable(pal), dec = function (c) { return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); };
    var enc = function (c) { return c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055; };
    var want = function (l, c) { return Math.round(255 * enc(Math.min(1, dec(c) * (0.3245 + 0.031 * l)))); };
    var tableFaults = function (tab) {
      var out = [];
      if (tab.length !== 48 * 256) out.push('length ' + tab.length);
      [3, 22, 44].forEach(function (l) {
        var v = tab[(l << 8) | 7], m = tab[(l << 8) | 250];
        if ((v & 255) !== want(l, 0.5) || ((v >>> 8) & 255) !== want(l, 0.25) || ((v >>> 16) & 255) !== want(l, 0.75)) out.push('level ' + l + ' colour ' + (v >>> 0).toString(16));
        if ((v >>> 24) !== 255 || (m >>> 24) !== 253) out.push('level ' + l + ' kinds ' + (v >>> 24) + ', ' + (m >>> 24));
      });
      return out;
    };
    check(tableFaults(t).length === 0, 'the sunlit sand\'s tone table: 48 levels x 256 seeds, each seed\'s colour at its level\'s light (r in the low byte, as unpack4x8unorm reads it), a mica seed\'s kind 253 in the alpha byte, a plain one\'s 255', tableFaults(t).join('; '));
    var swapped = Uint32Array.from(t, function (v) { return ((v & 0xff) << 16 | (v & 0xff00) | ((v >>> 16) & 0xff) | (v & 0xff000000)) >>> 0; });
    check(tableFaults(swapped).length > 0, 'control: the same table with red and blue the other way round is caught');
    // the app's key on sand alone: app-sand.mjs _litLook's lines, still there, and the same numbers
    var app = fs.readFileSync(path.join(ROOT, 'realsand', 'app-sand.mjs'), 'utf8');
    var lines = ['const L = [c * K0[0] - sn * K0[1], sn * K0[0] + c * K0[1], K0[2]];', 'const hl = Math.hypot(L[0], L[1], L[2] + 1), H = [L[0] / hl, L[1] / hl, (L[2] + 1) / hl];'];
    var K0 = [-0.66, 0.52, 0.54], kn = Math.hypot.apply(null, K0); K0 = K0.map(function (v) { return v / kn; });
    var sunlit = { A: 0.5, K: 0.88, X: 1, wrap: 0.42, C: 0.08, kw: 0.32, kd: 0.1, wd: 1.5 };
    var keyFaults = function (fn) {
      var out = [];
      [0, 0.7, Math.PI / 2, Math.PI, -1.2].forEach(function (th) {
        var c = Math.cos(th), sn = Math.sin(th), L = [c * K0[0] - sn * K0[1], sn * K0[0] + c * K0[1], K0[2]];
        var hl = Math.hypot(L[0], L[1], L[2] + 1), H = [L[0] / hl, L[1] / hl, (L[2] + 1) / hl], a = fn(K0, th, sunlit);
        if (Math.hypot(a.key[0] - L[0], a.key[1] - L[1], a.key[2] - L[2]) > 1e-12 || Math.hypot(a.half[0] - H[0], a.half[1] - H[1], a.half[2] - H[2]) > 1e-12 || a.K !== 0.88) out.push(th.toFixed(2));
      });
      return out;
    };
    var gone = lines.filter(function (l) { return app.indexOf(l) < 0; });
    check(gone.length === 0 && keyFaults(HW.appSandLight).length === 0, 'sand alone, sunlit by the app\'s key: KEY_LIGHT turned back by the glass\'s angle and the half vector toward an eye in front, as app-sand.mjs _litLook has them (its lines still there), the look\'s constants', gone.join(' | '));
    var other = function (k0, th, sl) { return HW.appSandLight(k0, -th, sl); };
    check(keyFaults(other).length === 3, 'control: the key turned the other way is caught at the three angles whose sine is not 0', keyFaults(other).join(', '));
    // look.lit: every field grains.mjs encode reads, finite; the floor at the end the field points to
    var NEED = ['key', 'half', 'A', 'K', 'X', 'wrap', 'C', 'kw', 'kd', 'wd', 'cells', 'share', 'mica', 'glint', 'still', 'slow', 'frame', 'down', 'g', 'side'];
    var litFaults = function (lit) {
      return NEED.filter(function (k) {
        var v = lit[k];
        return Array.isArray(v) ? !v.every(function (x) { return typeof x === 'number' && isFinite(x); }) : !(typeof v === 'number' && isFinite(v));
      });
    };
    var sl = HW.appSandLight(K0, 0.3, sunlit), G = 2145 * 0.702 / 1.08, Hc = 400;
    var up = HW.sandLitLook(sl, { cells: 0.65, hz: 480, G: G, H: Hc, down: [0, -G], frame: 3, fresh: true });
    var turned = HW.sandLitLook(sl, { cells: 0.65, hz: 480, G: G, H: Hc, down: [0, G] });
    check(litFaults(up).length === 0 && up.still === 2 / 480 && near(up.slow, 0.02 * Math.sqrt(2 * G * Hc) / 480, 1e-15) && up.side === 1 && turned.side === -1 && up.fresh === true && turned.fresh === false &&
      up.key !== sl.key && up.half[2] === sl.half[2] && HW.sandLitLook(null, {}) === null,
      'look.lit: every field grains.mjs encode reads, finite; a grain moves above 2 cells/s, a bed below 2 % of a free fall over the glass; the floor at the end the field points to (side 1, then -1 turned over); none without a light', litFaults(up).join(', '));
    var holed = Object.assign({}, up); delete holed.half;
    check(litFaults(holed).join() === 'half', 'control: a look.lit without its half vector is caught');
    // the summary says which light the sand was drawn under
    var r1 = sample(M), r2 = sample(M); r2.meta.sandLight = null;
    check(/The sand: sunlit, as the app draws it by default\./.test(M.summaryText(r1)) && M.missing(r2).join() === 'meta.sandLight',
      'the summary says which light the sand was drawn under (meta.sandLight), a field to fill (control: left out, it is named)');
  })();

  /* ---- the probe's region means ---- */
  var w = 10, h = 10, bpr = 48, rgba = new Uint8Array(bpr * h), bgra = new Uint8Array(bpr * h);
  for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
    var o = y * bpr + 4 * x, top = y < 5;
    rgba.set(top ? [200, 100, 50, 255] : [10, 20, 30, 255], o);
    bgra.set(top ? [50, 100, 200, 255] : [30, 20, 10, 255], o);
  }
  var regs = [{ name: 'top', x0: 0, y0: 0, x1: 1, y1: 0.5 }, { name: 'bottom', x0: 0, y0: 0.5, x1: 1, y1: 1 }, { name: 'all', x0: 0, y0: 0, x1: 1, y1: 1 }];
  var ra = M.regionMeans(rgba, w, h, bpr, false, regs), rb = M.regionMeans(bgra, w, h, bpr, true, regs), rx = M.regionMeans(bgra, w, h, bpr, false, regs);
  check(ra[0].r === 200 && ra[0].b === 50 && ra[0].n === 50 && ra[1].g === 20 && ra[2].r === 105 && JSON.stringify(ra) === JSON.stringify(rb) && rx[0].r === 50,
    'the probe\'s region means: the mean of each box, bgra read as rgba once swapped; read unswapped, red and blue trade places (control)');
  var mine = [{ name: 'a', r: 10, g: 20, b: 30 }, { name: 'b', r: 100, g: 100, b: 100 }, { name: 'c', r: 5, g: 5, b: 5 }];
  var basel = [{ name: 'a', r: 10, g: 22, b: 30 }, { name: 'b', r: 100, g: 100, b: 96.5 }, { name: 'z', r: 0, g: 0, b: 0 }];
  var va = M.probeAgainst(mine, basel), vb = M.probeAgainst(mine, mine), vc = M.probeAgainst(mine, [{ name: 'q', r: 0, g: 0, b: 0 }]);
  check(va.worst.name === 'b' && va.worst.d === 3.5 && va.mean === 2.75 && va.n === 2 && vb.worst.d === 0 && vb.mean === 0 && vc === null,
    'beside SwiftShader\'s: the largest channel difference and where (3.5 at b), the mean over the regions in both; the same numbers differ by nothing; none in common is null (control)', JSON.stringify(va));
  check(M.PROBE_REGIONS.length >= 10 && M.PROBE_REGIONS.every(function (R) { return R.x1 > R.x0 && R.y1 > R.y0 && R.x0 >= 0 && R.y1 <= 1; }) && new Set(M.PROBE_REGIONS.map(function (R) { return R.name; })).size === M.PROBE_REGIONS.length,
    'the probe\'s ' + M.PROBE_REGIONS.length + ' regions are boxes inside the frame, each named once');

  /* ---- the results ---- */
  var full = sample(M), fresh = M.newResults();
  var mf = M.missing(full), m0 = M.missing(fresh);
  check(mf.length === 0, 'a phone\'s results with every field filled: nothing missing', mf.join(', '));
  check(m0.length > 40 && m0.indexOf('start.firstFrameMs') >= 0 && m0.indexOf('errors') < 0 && m0.indexOf('meta.page') < 0, 'fresh results: ' + m0.length + ' fields not filled yet, the lists that may stay empty not among them');
  var gap = sample(M); delete gap.costs.shadow; gap.costs.composite[1].ms = NaN; gap.long.segments = []; gap.device.features['timestamp-query'] = null;
  var mg = M.missing(gap);
  check(mg.join() === 'device.features.timestamp-query,costs.composite.1.ms,costs.shadow,long.segments (empty)',
    '... a field deleted, a row\'s number that is not one, an empty list that must hold something and a null inside an object are each named (control)', mg.join(', '));
  var withV = sample(M); withV.verdicts = M.verdicts(Object.assign(sample(M), { costs: Object.assign(sample(M).costs, { submits: null }) }));
  check(withV.verdicts.R9.ok === null && M.missing(withV).length === 0, '... the verdicts that come with the JSON are not fields to fill (a rule with nothing to judge says ok: null)');

  var v = M.verdicts(full);
  var v2 = sample(M);
  v2.costs.composite[0].ms = 1.8; v2.costs.composite[1].ms = 1.6; v2.costs.submits.extraPct = 3.5; v2.start.kind = 'warm'; v2.start.firstFrameMs = 1100; v2.hdr.answer = 'not sure';
  v2.costs.blur.costMs = 0.6; v2.long.totals.light.guardTrips = 1; v2.crash.lastRun = { minute: 7, phase: 'owner', segment: 'light' }; v2.device.realWhy = { stops: true, says: 'Its graphics are too slow' };
  var w2 = M.verdicts(v2);
  check(v.R1.ok === true && v.R2.ok === true && v.R3.ok === true && v.R4.ok === false && v.R6.ok === true && v.R7.ok === true && v.R8.ok === true && v.R9.ok === true && v.R10.ok === true &&
        w2.R1.ok === false && w2.R2.ok === false && w2.R3.ok === false && w2.R4.ok === false && w2.R6.ok === false && w2.R7.ok === false && w2.R8.ok === false && w2.R9.ok === false && w2.R10.ok === false,
    'the rules at their limits: R1 1.5 ms passes and 1.8 fails; R2 f16 20 % faster passes, 11 % fails; R3 a trip with the light fails; R4 "not sure" is no; R7 a run that stopped; R8 a cold 0.9 s passes, a warm 1.1 s fails; R9 1.4 % passes, 3.5 % fails; R10 0.6 ms fails',
    JSON.stringify({ R2: w2.R2.says, R8: w2.R8.says }));
  var none = M.verdicts(M.newResults());
  check(['R1', 'R2', 'R3', 'R4', 'R5', 'R8', 'R9', 'R10'].every(function (k) { return none[k].ok === null; }), '... and with nothing measured each says so instead of judging (control)');

  var txt = M.summaryText(full);
  var want = ['the largest difference 1.5 (of 255) at sand', 'Opened in a Safari tab; the owner is asked for both', 'light optics-1 (the engine), Real sand build 11', 'Real sand would run here', 'Start (cold: the first open of this build)',
    'stayed on screen', 'Rhythm at rest: 16.67 ms between frames', 'Costs (bursts of 8 and 32', '3x f32 step2 1.500', 'in one submit', 'The long run (done)', 'sand + light:', 'Brighter than white: "no"',
    'Same picture (360 x 780)', 'R1:', 'R10:', 'Every field is filled.'];
  var lacking = want.filter(function (w) { return txt.indexOf(w) < 0; });
  check(lacking.length === 0, 'the summary says it in plain words: where it was opened, each section\'s numbers, the rules, every field filled', lacking.join(' | '));
  var home = sample(M); home.meta.where = 'Home Screen'; home.meta.standalone = true;
  check(/from the Home Screen/.test(M.summaryText(home)) && /The last run stopped at minute 7 \(owner, light\)/.test(M.summaryText(v2)) &&
        /Not filled: \d+ \(/.test(M.summaryText(gap)) && /this page was written for build 12/.test(M.summaryText(Object.assign(sample(M), { meta: Object.assign(sample(M).meta, { sandExpected: '12' }) }))),
    '... from the Home Screen; a run that stopped; the fields not filled; another Real sand build than the page\'s');
  var all = M.resultsText(full), json = JSON.parse(all.slice(all.indexOf('\n\n{') + 2));
  var nan = sample(M); nan.costs.shadow.ms = NaN;
  check(all.indexOf(txt) === 0 && json.verdicts && json.verdicts.R9.ok === true && json.costs.substep.points === 33000 && JSON.parse(M.resultsText(nan).split('\n\n').slice(1).join('\n\n')).costs.shadow.ms === 'NaN',
    'Copy results: the summary, then the JSON with the verdicts; a number that is not finite is written as text, not lost as null');

  var ge = M.gpuEstimate(full), sandMs = 478 * 1.4 + 60 * 0.8, lightMs = 470 * 1.4 + 58 * (0.8 + 1.5);
  var noCosts = sample(M); noCosts.costs.substep = null;
  var behind = sample(M); behind.long.totals.light.simReal = 0.5;
  var neg = sample(M); neg.costs.submits.extraPct = -4.9; neg.costs.blur.costMs = -2;
  check(!ge.full && M.gpuEstimate(behind).full === true && /no estimate, the sand fell behind real time/.test(M.summaryText(behind)) &&
        /cost 4\.9 % less than one/.test(M.verdicts(neg).R9.says) && /nothing measurable \(-2\.00 ms\)/.test(M.verdicts(neg).R10.says) && /in two 14\.200: 4\.9 % less/.test(M.summaryText(neg)),
    'numbers below zero are said as less, not as "-4.9 % more"; a run whose sand fell behind real time gets no share of the GPU (control: one that kept up does)');
  check(ge && near(ge.sandBusy, sandMs / 1000, 1e-9) && near(ge.lightBusy, lightMs / 1000, 1e-9) && near(ge.morePct, 100 * (lightMs / sandMs - 1), 1e-9) && M.gpuEstimate(noCosts) === null &&
        new RegExp("about " + (100 * (lightMs / sandMs - 1)).toFixed(0) + " % more GPU time with the light").test(txt) && (100 * (lightMs / sandMs - 1)).toFixed(0) === "10" && /run section 3 too for an estimate/.test(M.summaryText(noCosts)),
    'the light\'s share of the GPU, estimated: substeps a second times a substep, frames drawn times the grains (and the composite with the light): ' + (ge ? (100 * ge.sandBusy).toFixed(0) + ' % against ' + (100 * ge.lightBusy).toFixed(0) + ' %' : '-') + '; without the costs, none (control)');
  check(M.whereOpened({ standalone: true, ua: 'x', ios: true }) === 'Home Screen' && M.whereOpened({ standalone: false, ua: full.meta.ua, ios: true }) === 'Safari tab' &&
        M.whereOpened({ standalone: false, ua: full.meta.ua.replace('Version/26.1', 'CriOS/140.0'), ios: true }) === 'browser tab' && M.whereOpened({ standalone: false, ua: 'Mozilla/5.0 (X11; Linux) Chrome/140 Safari/537.36', ios: false }) === 'browser tab',
    'where it was opened: the Home Screen, a Safari tab, another browser on the iPhone or a computer (control: Chrome on iOS is not Safari)');

  /* ---- what the page says (the served page's review, findings 6-17) ---- */
  var TEST = fs.readFileSync(path.join(ROOT, 'lab', 'light', 'test.mjs'), 'utf8');
  // 17: the Home Screen sentence only on an iPhone or iPad, by iOS 26's way to it
  var wPC = M.whereSays({ where: 'browser tab', ios: false }), wIOS = M.whereSays({ where: 'Safari tab', ios: true });
  check(wPC === 'You are in: browser tab.' && /from the Home Screen \(•••, Share, Add to Home Screen\) and in a Safari tab/.test(wIOS) && /Home Screen/.test(M.whereSays({ where: 'browser tab', ios: true })),
    'where it is open: a computer is not told of a Home Screen; an iPhone is told both ways, by •••, Share, Add to Home Screen (control: the same tab on an iOS device is)', wPC + ' | ' + wIOS);
  // 11: the browser named, Safari's own version (iOS 26 freezes the OS in the agent at 18.x)
  var uaIOS = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1';
  var bIOS = M.browserOf(uaIOS), bCri = M.browserOf(uaIOS.replace('Version/26.1', 'CriOS/140.0.7339.122')), bPC = M.browserOf('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36 Edg/141.0.3537.57');
  var bWeb = M.browserOf(uaIOS.replace(' Version/26.1', '').replace(' Safari/604.1', '')), bChrome = M.browserOf('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36');
  var sIOS = M.summaryText(Object.assign(sample(M), { meta: Object.assign(sample(M).meta, { ua: uaIOS }) }));
  check(/^Safari 26\.1 \(iOS 26\.1; .*18\.x, frozen/.test(bIOS) && /^Chrome 140\.0\.7339\.122 on iOS/.test(bCri) && /^Edge 141/.test(bPC) && /^Chrome 141/.test(bChrome) && /not in the agent/.test(bWeb) && !/Safari 2/.test(bWeb) &&
        /Browser: Safari 26\.1 \(iOS 26\.1; iOS 26 and later give the OS in the agent as 18\.x, frozen, not the real version\)\. Agent: Mozilla/.test(sIOS),
    'the browser in plain words: Safari 26.1 on an iPhone, with iOS 26\'s frozen 18.x in the agent said; Chrome on iOS is not Safari, Edge is not Chrome (control: an agent without Version/ gets no Safari version)', [bIOS, bCri, bPC, bWeb].join(' | '));
  // 10: section 7 names the sections still to do
  var quickDone = sample(M); quickDone.loss = M.newResults().loss; quickDone.long = M.newResults().long; quickDone.hdr = M.newResults().hdr;
  var lq = M.leftSays(M.missing(quickDone)), l0 = M.leftSays(M.missing(M.newResults())), lAll = M.leftSays(M.missing(sample(M)));
  var noSec = sample(M); noSec.meta.ua = null;
  check(lq === 'Still to do: 0 Lose the device, 4 Thirty minutes, 5 Brighter than white.' && lAll === 'Every field is filled.' &&
        ['0 Start', '0 Lose the device', '1 This device', '2 Rhythm', '3 Costs', '4 Thirty minutes', '5 Brighter than white', '6 Same picture'].every(function (x) { return l0.indexOf(x) >= 0; }) &&
        M.leftSays(M.missing(noSec)) === 'Not filled: meta.ua.' && /Not filled: \d+ \(sections 0 Lose the device, 4 Thirty minutes, 5 Brighter than white; /.test(M.summaryText(quickDone)),
    'section 7 names what is still to do after the quick ones (' + lq + '), every section on a fresh open, none when all is filled; a field of no section is named as a field (control); the summary names them too');
  // (this round's 7) a measure that failed: section 7 says how many and where, not "Every field is filled." alone, and the rules say n/a and why
  var oneFail = sample(M); oneFail.costs.composite[1].ms = 'n/a: light/composite f16: 12:3 error';
  var threeFail = sample(M); threeFail.costs.composite[1].ms = 'n/a: x'; threeFail.costs.submits = 'n/a: mapAsync failed'; threeFail.costs.blur = M.DROPPED;
  var noF16 = sample(M); noF16.costs.composite[1].ms = 'n/a: no shader-f16'; noF16.device.features['shader-f16'] = false;
  var f1 = M.failedOf(oneFail), f3 = M.failedOf(threeFail), v3 = M.verdicts(threeFail), v1 = M.verdicts(oneFail);
  var l1 = M.leftSays(M.missing(oneFail), { failed: f1 }), l3 = M.leftSays(M.missing(threeFail), { failed: f3 }), lNo = M.leftSays(M.missing(noF16), { failed: M.failedOf(noF16) });
  check(l1 === 'Every field is filled; 1 measure failed: see 3 Costs. It is in the results: carry on.' && l3 === 'Every field is filled; 3 measures failed: see 3 Costs. They are in the results: carry on.' && lNo === 'Every field is filled.' &&
        v1.R2.ok === null && v1.R2.says === 'n/a: the f16 composite at 3x failed: light/composite f16: 12:3 error' && v3.R9.says === 'n/a: one submit against two failed: mapAsync failed' &&
        v3.R10.says === 'n/a: the panel\'s blur was dropped: the graphics stopped during it' && M.verdicts(noF16).R2.says === 'n/a: no shader-f16 here' && M.failedOf(sample(M)).length === 0,
    'a measure that failed: section 7 says so ("' + l1 + '"), and R2, R9 and R10 say n/a and why, as R1 does; no shader-f16 is not a failure (it does not apply)', [l1, l3, v1.R2.says, v3.R9.says].join(' | '));
  check(M.leftSays(M.missing(oneFail)) === 'Every field is filled.' && /^not measured$/.test(M.verdicts(Object.assign(sample(M), { costs: Object.assign(sample(M).costs, { submits: null }) })).R9.says),
    'control: without the failed measures given, the line says "Every field is filled." as f2e4293\'s did; a measure never run is "not measured"');
  // (this round's 16) the sections the owner does elsewhere say where: the thirty minutes from the Home Screen, Lose the device on the iPhone
  var leftQ = quickDone, pathsQ = M.missing(leftQ);
  var onPC = M.leftSays(pathsQ, { where: 'browser tab', ios: false }), inSafari = M.leftSays(pathsQ, { where: 'Safari tab', ios: true }), atHome = M.leftSays(pathsQ, { where: 'Home Screen', ios: true });
  check(onPC === 'Still to do: 0 Lose the device (on the iPhone), 4 Thirty minutes (on the iPhone, from the Home Screen), 5 Brighter than white.' &&
        inSafari === 'Still to do: 0 Lose the device, 4 Thirty minutes (on the iPhone, from the Home Screen), 5 Brighter than white.' && atHome === 'Still to do: 0 Lose the device, 4 Thirty minutes, 5 Brighter than white.' &&
        M.leftSays([], { where: 'Home Screen', ios: true, run: 'stopped at minute 3 (owner)' }) === 'Still to do: 4 Thirty minutes.' && M.leftSays([], { where: 'Home Screen', ios: true, run: 'done' }) === 'Every field is filled.',
    'section 7 says where the sections not for here are done: on the PC "' + onPC + '"; in Safari the thirty minutes are from the Home Screen; there, plain; a run that did not end by itself is still to do', inSafari);
  check(M.leftSays(pathsQ) === lq && /^Still to do: 0 Lose the device, 4 Thirty minutes, /.test(lq),
    'control: without where it is open the line names them bare, as f2e4293\'s did on the PC and in Safari');
  // (this round's 15) a window too large for 3x: section 7, and the bar at the end of the quick ones, say what to do (test.mjs: its words say "window")
  var tooBig = sample(M); tooBig.costs.composite = tooBig.costs.composite.map(function (x) { return Object.assign({}, x, { used: 2.34 }); });
  var fitWords = /const FIT_SAYS = '3x did not fit this window: make the window smaller, then tap Measure the quick ones again\.';/.test(TEST) && /extra: M\.notFit\(R\) \? FIT_SAYS : ''/.test(TEST) && /if \(M\.notFit\(R\)\) \{ \$\('busy'\)\.hidden = false; \$\('b-stop'\)\.hidden = true; say\('busy-text', FIT_SAYS\); \}/.test(TEST);
  check(M.notFit(tooBig) && !M.notFit(sample(M)) && M.notFit(Object.assign(sample(M), { long: Object.assign(sample(M).long, { bursts: [{ phase: 'owner', t: 0, used: 2.9, ms: 1 }] }) })) && fitWords &&
        M.leftSays(M.missing(tooBig), { extra: 'X.' }) === 'Every field is filled. X.',
    'a window too large for 3x (a row measured at 2.34x): section 7\'s line and the bar at the end of the quick ones say "3x did not fit this window: make the window smaller, then tap Measure the quick ones again."; at 3x, nothing (control)');
  // 9: a burst's target within the device's largest texture, its scale recorded
  var tP = M.burstTarget(393, 852, 3, 1, 8192), tW = M.burstTarget(2800, 1000, 3, 1, 8192), tW2 = M.burstTarget(2800, 1000, 2, 1, 8192), t4k = M.burstTarget(3840, 2160, 3, 1, 8192), tQ = M.burstTarget(390, 844, 3, 0.1, 8192);
  var asItWas = function (w, h) { return [w * 3, h * 3]; };              // (262bd20: view.w * 3 x view.h * 3)
  check(tP.used === 3 && tP.w === 1179 && tP.h === 2556 && tQ.used === 3 && tQ.w === 117 && tQ.h === 253 &&
        tW.w === 8192 && tW.h <= 8192 && near(tW.used, 8192 / 2800, 1e-12) && tW2.used === 2 && tW2.w === 5600 && t4k.w <= 8192 && t4k.h <= 8192 && near(t4k.used, 8192 / 3840, 1e-12) &&
        [tP, tW, tW2, t4k, tQ].every(function (t) { return t.w <= 8192 && t.h <= 8192 && t.w >= 1 && t.h >= 1; }),
    'a burst\'s target: an iPhone\'s 393 x 852 at 3x is 1179 x 2556, as before; a window of 2800 CSS px gets the largest that fits (' + tW.w + ' x ' + tW.h + ', at ' + tW.used.toFixed(3) + 'x), its 2x untouched; 4K at ' + t4k.used.toFixed(3) + 'x');
  // (this round's 9) the page itself sizes every burst's target through burstTarget, within the device's largest texture: read
  // from test.mjs (a check that reads no page code cannot fail)
  var targetFaults = function (src) {
    var out = [], calls = src.match(/G\.makeTarget\(device, [^,]+, [^,]+,/g) || [];
    calls.forEach(function (c) { var size = c.replace(/^G\.makeTarget\(device, /, '').replace(/,$/, ''); if (['t.w, t.h', 'ow, oh', 'PR.w, PR.h'].indexOf(size) < 0) out.push(c); });
    if (!/const t = M\.burstTarget\(view\.w, view\.h, scale, QUICK \? QUICK_SCALE : 1, device\.limits\.maxTextureDimension2D\);/.test(src)) out.push('burstTarget does not size by M.burstTarget within maxTextureDimension2D');
    if (!/targets = \{ 3: burstTarget\(3, 'light-test\/3x'\), 2: burstTarget\(2, 'light-test\/2x'\) \}/.test(src) || !/t = burstTarget\(3, 'light-test\/long 3x'\)/.test(src)) out.push('a burst not through burstTarget');
    return out;
  };
  var asWas262 = TEST.replace(/const t = M\.burstTarget\([^;]+;\n  return \{ \.\.\.t, tex: G\.makeTarget\(device, t\.w, t\.h, format, label\) \};/, 'const k = QUICK ? QUICK_SCALE : 1;\n  return { asked: scale, used: scale, w: view.w * scale * k, h: view.h * scale * k, tex: G.makeTarget(device, view.w * scale * k, view.h * scale * k, format, label) };');
  check(targetFaults(TEST).length === 0 && targetFaults(asWas262).length === 2 && asWas262 !== TEST && asItWas(2800, 1000)[0] > 8192,
    'test.mjs sizes every burst\'s target through burstTarget, within the device\'s largest texture (control: its burstTarget sizing as 262bd20 did, the window times the scale, is caught: ' + asItWas(2800, 1000)[0] + ' px wide for a window of 2800, over 8192)', targetFaults(TEST).concat(targetFaults(asWas262)).join(' | '));
  var big = sample(M); big.costs.composite = big.costs.composite.map(function (x) { return Object.assign({}, x, { used: 2.93 }); });
  var r1big = M.verdicts(big).R1, r1ok = M.verdicts(Object.assign(sample(M), { costs: Object.assign(sample(M).costs, { composite: sample(M).costs.composite.map(function (x) { return Object.assign({}, x, { used: 3 }); }) }) })).R1;
  check(r1big.ok === null && /^n\/a: too large for 3x here \(the composite measured at 2\.93x: 1\.50 ms\)/.test(r1big.says) && r1ok.ok === true && /3x \(at 2\.93x: too large for 3x here\) f32 step2 1\.500/.test(M.summaryText(big)),
    'R1 is not judged on a composite measured below 3x (it says so, with the scale), and is at 3x (control); the summary gives the scale', r1big.says);
  // 13: Copy results compact: a full run (30 minutes, 60 segments, 6 bursts, the log full) under 40,000 characters
  var fullRun = function () {
    var r = sample(M), f = function (i, a, b) { return a + b / (i + 3); };                // (numbers with all their digits, as a phone's)
    r.long.minutes = []; r.long.segments = []; r.long.bursts = [];
    for (var i = 0; i < 30; i++) r.long.minutes.push({ phase: i < 20 ? 'owner' : 'heaviest', minute: i % 20, s: f(i, 60, 0.7), frames: 3600 + i, drawn: 3550 - i, skipped: 50 + i, drawnPerS: f(i, 59, 0.3), substepsPerS: f(i, 470, 7), simReal: f(i, 0.98, 0.01), heldShare: f(i, 0.01, 0.003), rafMedian: f(i, 16.6, 0.1), rafP95: f(i, 17.4, 0.2), gpuMs: f(i, 9.4, 0.7), guardTrips: 0 });
    for (var j = 0; j < 60; j++) r.long.segments.push({ phase: j < 40 ? 'owner' : 'heaviest', index: j % 40, kind: j % 2 ? 'light' : 'sand', s: f(j, 30, 0.3), frames: 1800 + j, drawn: 1780 - j, skipped: 20 + j, drawnPerS: f(j, 59, 0.3), substepsPerS: f(j, 470, 7), simReal: f(j, 0.98, 0.01), heldShare: f(j, 0.01, 0.003), rafMedian: f(j, 16.6, 0.1), rafP95: f(j, 17.4, 0.2), gpuMs: f(j, 9.4, 0.7), guardTrips: 0 });
    for (var k = 0; k < 6; k++) r.long.bursts.push({ phase: k < 4 ? 'owner' : 'heaviest', t: 300 * (k % 4), used: 3, ms: f(k, 1.4, 0.07) });
    r.start.pipelines = []; for (var q = 0; q < 34; q++) r.start.pipelines.push({ label: 'lab g2p2g ' + q, kind: 'compute', ms: f(q, 40, 9), group: q < 24 ? 'sand' : 'light' });
    r.log = []; for (var m = 0; m < 300; m++) r.log.push((100000 + m * 997) + ' heat guard trip (owner, light)');
    return r;
  };
  var run30 = fullRun(), text30 = M.resultsText(run30), json30 = JSON.parse(text30.slice(text30.indexOf('\n\n{') + 2));
  var digits = function (v) { return String(v).replace(/e.*$/, '').replace(/^-?0\.0*|\./g, '').length; }, longest = 0;
  JSON.stringify(json30, function (k, v) { if (typeof v === 'number' && !Number.isInteger(v)) longest = Math.max(longest, digits(v)); return v; });
  var asWas = M.summaryText(run30) + '\n\n' + JSON.stringify(Object.assign({}, run30, { verdicts: M.verdicts(run30) }), function (k, v) { return typeof v === 'number' && !isFinite(v) ? String(v) : v; }, 1);
  check(text30.length < 40000 && text30.split('\n').length === M.summaryText(run30).split('\n').length + 2 && json30.log.length === 50 && json30.log[49] === run30.log[299] &&
        longest <= 6 && json30.long.segments[59].substepsPerS === +run30.long.segments[59].substepsPerS.toPrecision(6) && json30.long.minutes[0].guardTrips === 0,
    'Copy results of a full run (30 minutes, 60 segments, 6 bursts, the log full): ' + text30.length + ' characters, under 40,000: the JSON on one line, numbers to 6 significant digits (the longest ' + longest + '), 50 log lines (the start\'s first, then the last: logKept)');
  check(asWas.length > 40000 && M.jsonNumber(16.699999999982538) === 16.7 && M.jsonNumber(0.023959131971065827) === 0.0239591 && M.jsonNumber(33000) === 33000 && M.jsonNumber(NaN) === 'NaN',
    'control: the same results as Copy results wrote them before (indented, the whole log) are ' + asWas.length + ' characters, past where some chat apps cut a message; 16.699999999982538 is kept as 16.7, 33000 whole, NaN as text');
  // 14: the page's files of one build: index.html's stamp, test.css's and the scripts' agree (this round's 5: each page module
  // that a browser can cache apart carries the stamp, and the page compares them all)
  var HTML = fs.readFileSync(path.join(ROOT, 'lab', 'light', 'index.html'), 'utf8'), CSS = fs.readFileSync(path.join(ROOT, 'lab', 'light', 'test.css'), 'utf8');
  var SANDB = fs.readFileSync(path.join(ROOT, 'realsand', 'build.mjs'), 'utf8');
  var readPage = function (f) { return fs.readFileSync(path.join(ROOT, 'lab', 'light', f), 'utf8'); };
  /** Each file's stamp, read from its text. */
  var stampsOf = function (read) {
    var m = function (re, t) { return ((re.exec(t) || [])[1] || '').trim(); };
    return { html: m(/<meta name="light-test-build" content="page ([^ "]*) light [^"]*">/, read('index.html')), css: m(/--page-build:\s*([^;]+);/, read('test.css')),
      measure: m(/^export const PAGE_BUILD = '([^']*)';/m, read('measure.mjs')), test: m(/^const PAGE_BUILD = '([^']*)';/m, read('test.mjs')),
      gpu: m(/^export const PAGE_BUILD = '([^']*)';/m, read('test-gpu.mjs')), host: m(/^export const PAGE_BUILD = '([^']*)';/m, read('host-web.mjs')) };
  };
  var stampHtml = (/<meta name="light-test-build" content="([^"]*)">/.exec(HTML) || [])[1] || '', stampCss = ((/--page-build:\s*([^;]+);/.exec(CSS) || [])[1] || '').trim(), st0 = stampsOf(readPage);
  var lightB = (/export const LIGHT_BUILD = '([^']+)'/.exec(LIGHT) || [])[1], sandB = (/export const BUILD = '([^']+)'/.exec(SANDB) || [])[1], sandE = (/const BUILD_EXPECTED = '([^']+)'/.exec(TEST) || [])[1];
  var files = { html: stampHtml, css: stampCss, page: M.PAGE_BUILD, scripts: { 'test.mjs': st0.test, 'test-gpu.mjs': st0.gpu, 'host-web.mjs': st0.host }, light: lightB, sand: sandB, sandExpected: sandE }, one = M.filesSay(files);
  var oldPage = M.filesSay(Object.assign({}, files, { html: '' })), oldCss = M.filesSay(Object.assign({}, files, { css: '2' })), oldSand = M.filesSay(Object.assign({}, files, { sand: '10' })), newLight = M.filesSay(Object.assign({}, files, { light: 'optics-2' }));
  var oldHost = M.filesSay(Object.assign({}, files, { scripts: Object.assign({}, files.scripts, { 'host-web.mjs': undefined }) })), oldGpu = M.filesSay(Object.assign({}, files, { scripts: Object.assign({}, files.scripts, { 'test-gpu.mjs': '3' }) }));
  check(one.one === true && one.says === 'one build' && stampHtml === 'page ' + M.PAGE_BUILD + ' light ' + lightB && stampCss === M.PAGE_BUILD && st0.test === M.PAGE_BUILD && st0.gpu === M.PAGE_BUILD && st0.host === M.PAGE_BUILD &&
        /\{ 'test\.mjs': PAGE_BUILD, 'test-gpu\.mjs': G\.PAGE_BUILD, 'host-web\.mjs': HW\.PAGE_BUILD \}/.test(TEST),
    'the page\'s files say one build: index.html\'s stamp (' + stampHtml + '), test.css\'s (' + stampCss + '), measure.mjs\'s page ' + M.PAGE_BUILD + ', test.mjs\'s, test-gpu.mjs\'s and host-web.mjs\'s (each cached apart: the page compares them all), light.mjs\'s ' + lightB + ', Real sand ' + sandB + ' as test.mjs expects', JSON.stringify(st0));
  check([oldPage, oldCss, oldSand, newLight, oldHost, oldGpu].every(function (x) { return x.one === false && x.says === 'A mix of old and new files: wait 10 minutes, then reload.'; }) && /without its stamp/.test(oldPage.detail) && /style is page 2/.test(oldCss.detail) &&
        /host-web\.mjs is without its stamp/.test(oldHost.detail) && /test-gpu\.mjs is page 3/.test(oldGpu.detail),
    'control: a page without the stamp (262bd20\'s), an older style, another Real sand build, a light build index.html does not name, a host-web.mjs without its stamp (f2e4293\'s) or a test-gpu.mjs of page 3 are each a mix, and the page says to wait 10 minutes and reload', oldHost.detail);
  // this round's 5: the stamps cannot drift. A hash of the page's own files is kept here beside PAGE_BUILD: when any of them
  // changes, PAGE_BUILD is raised (and with it the meta, test.css's and each module's: the check above), and this record
  // written again (the reviewer's run 3: four of the page's files changed, no stamp raised, a silent mix of old and new)
  var PAGE_FILES = { build: '6', sha256: 'ad5a91391274f1becee1e6e58cf5a52f4b32000e1a8482f933e4882184df2e2c' };
  var PAGE_LIST = ['index.html', 'test.css', 'test.mjs', 'measure.mjs', 'test-gpu.mjs', 'host-web.mjs'], crypto = require('crypto');
  var filesHash = function (read) { var h = crypto.createHash('sha256'); PAGE_LIST.forEach(function (f) { h.update(f + '\n' + read(f) + '\n'); }); return h.digest('hex'); };
  var buildRule = function (read, kept) {
    var st = stampsOf(read), hash = filesHash(read), out = [];
    if (['html', 'css', 'test', 'gpu', 'host'].some(function (k) { return st[k] !== st.measure; })) out.push('the stamps differ: ' + JSON.stringify(st));
    if (st.measure === kept.build && hash !== kept.sha256) out.push('the page\'s files changed but PAGE_BUILD (' + st.measure + ') did not: raise it to ' + (+st.measure + 1) + ' in measure.mjs, index.html\'s meta, test.css and each page module, then write PAGE_FILES here again (only the hash, ' + hash + ', while page ' + st.measure + ' has not gone live)');
    else if (st.measure !== kept.build) out.push('PAGE_BUILD is ' + st.measure + ': write PAGE_FILES here again: { build: \'' + st.measure + '\', sha256: \'' + hash + '\' }');
    return { out: out, hash: hash };
  };
  var ruleNow = buildRule(readPage, PAGE_FILES);
  check(ruleNow.out.length === 0, 'the page\'s files are those of page ' + PAGE_FILES.build + ' (their hash, kept here beside PAGE_BUILD): a change to any of them raises PAGE_BUILD (docs/design/light.md, "The stamps")', ruleNow.out.join('; ') + ' (now ' + ruleNow.hash + ')');
  var run3 = function (f) { var t = readPage(f); return f === 'index.html' ? t.replace('<h1>Light test</h1>', '<h1>Light test (new)</h1>') : f === 'test.css' ? t.replace('--accent: #e7b86b;', '--accent: #e7b86b; --new: 1;') : t; };
  var raised = function (f) { var t = run3(f), b = M.PAGE_BUILD, nb = String(+b + 1); return t.replace("content=\"page " + b + " light", "content=\"page " + nb + " light").replace('--page-build: ' + b + ';', '--page-build: ' + nb + ';').replace("PAGE_BUILD = '" + b + "';", "PAGE_BUILD = '" + nb + "';"); };
  var rule3 = buildRule(run3, PAGE_FILES), ruleR = buildRule(raised, PAGE_FILES), ruleMix = buildRule(function (f) { return f === 'test.css' ? raised(f) : run3(f); }, PAGE_FILES);
  check(rule3.out.length === 1 && /files changed but PAGE_BUILD \(\d+\) did not/.test(rule3.out[0]) && ruleR.out.length === 1 && /write PAGE_FILES here again/.test(ruleR.out[0]) && /the stamps differ/.test(ruleMix.out.join()),
    'control: the reviewer\'s run 3 (index.html\'s h1 and a test.css variable changed, no stamp raised) fails, so does PAGE_BUILD raised without its record written again, and a stamp raised in one file alone', rule3.out.concat(ruleR.out).join(' | '));
  // 8 (and this round's 4, 11, 17): the results kept for later opens: one record an open, offered (this build's, and since
  // page 6 an earlier build's too, marked so) from another open, until copied, each with its time
  var now = new Date(2026, 11, 1, 15, 10), at = new Date(2026, 11, 1, 14, 35).toISOString(), stampA = M.stampOf('3', 'optics-1', '11');
  var kept = { stamp: stampA, opened: '2026-12-01T13:00:00.000Z', saved: at, text: 'Light test (page 3) ...' };
  var o1 = M.offerOf(kept, stampA, '2026-12-01T15:09:00.000Z', now), oDay = M.offerOf(Object.assign({}, kept, { saved: new Date(2026, 10, 30, 21, 5).toISOString() }), stampA, 'x', now);
  check(o1 && o1.says === 'Results from an earlier open, 14:35:' && o1.text === kept.text && oDay && oDay.says === 'Results from an earlier open, 30 Nov, 21:05:' &&
        M.copiedSays(o1.says, new Date(2026, 11, 1, 15, 2)) === 'Results from an earlier open, 14:35: copied 15:02.',
    'the results of an earlier open are offered by the time they were kept (' + (o1 && o1.says) + '; another day with its date); once copied, the line says when');
  check(M.offerOf(kept, stampA, kept.opened, now) === null && M.offerOf(Object.assign({}, kept, { text: '' }), stampA, 'x', now) === null &&
        M.offerOf(null, stampA, 'x', now) === null && M.offerOf('garbage', stampA, 'x', now) === null && M.offerOf(Object.assign({}, kept, { saved: 'never' }), stampA, 'x', now) === null &&
        M.offerOf(Object.assign({}, kept, { copiedAt: '2026-12-01T14:50:00.000Z' }), stampA, 'x', now) === null,
    'control: this open\'s own, an empty text, nothing kept, a broken record, one without its time and one already copied are not offered');
  // (page 6) the results an earlier page kept (before an update: another build's stamp) are not lost at the update: they are
  // offered too, and their line says which page made them (until page 6 they were offered to the same build only, and so
  // never again once the page was updated, and were the first to be removed)
  var stamp5 = M.stampOf('5', 'optics-1', '11'), stamp6 = M.stampOf('6', 'optics-1', '11'), kept5 = Object.assign({}, kept, { stamp: stamp5, text: 'Light test (page 5) ...' });
  var o5 = M.offerOf(kept5, stamp6, 'x', now), o6 = M.offerOf(Object.assign({}, kept5, { stamp: stamp6 }), stamp6, 'x', now), oSand = M.offerOf(kept5, M.stampOf('5', 'optics-1', '12'), 'x', now), oOdd = M.offerOf(Object.assign({}, kept5, { stamp: 7 }), stamp6, 'x', now);
  var asPage5 = function (rec, stamp) { return rec.stamp !== stamp ? null : M.offerOf(rec, stamp, 'x', now); };      // (page 5's rule: this build's only)
  check(o5 && o5.says === 'Results from an earlier open, 14:35 (made by page 5):' && o5.text === kept5.text && o6 && o6.says === 'Results from an earlier open, 14:35:' &&
        oSand && oSand.says === 'Results from an earlier open, 14:35 (made by another version of this page):' && oOdd && oOdd.says === oSand.says &&
        M.offerOf(Object.assign({}, kept5, { copiedAt: at }), stamp6, 'x', now) === null && M.offersOf([{ key: 'k5', rec: kept5 }], stamp6, 'x', now).length === 1 && asPage5(kept5, stamp6) === null,
    'the results page 5 kept are offered by page 6 too, their line saying which page made them ("' + (o5 && o5.says) + '"); the same page with another light or sand build says "another version"; this build\'s line is as it was; once copied, not offered (control: by page 5\'s rule, this build\'s only, they were never offered again)', o5 && o5.says);
  // the owner's opens, one after another (the recheck's "kept" run): each saves under its own key, so a new open's save (a
  // loss at rest, Copy results at once) never takes an earlier open's place; a copied record is offered no more; three at most
  var opens = function (keyed) {
    var store = {}, key = function (o) { return keyed ? M.KEPT_PREFIX + o : 'hourglass-light-results'; }, t = 0;
    var save = function (o, text, copied) {
      var rec = { stamp: stampA, opened: o, saved: new Date(2026, 11, 1, 13, t++).toISOString(), text: text }; if (copied) rec.copiedAt = rec.saved;
      store[key(o)] = rec;
      if (keyed) M.keptToDrop(Object.keys(store).map(function (k) { return { key: k, rec: store[k] }; }), key(o), stampA).forEach(function (k) { delete store[k]; });
    };
    var offered = function (o) { return M.offersOf(Object.keys(store).map(function (k) { return { key: k, rec: store[k] }; }), stampA, o, now).map(function (x) { return x.text; }); };
    save('open1', 'open 1: the rhythm');                   // open 1 measured the rhythm
    var at2 = offered('open2');
    save('open2', 'open 2: lost at rest');                 // open 2's device lost at rest: its results saved at once
    var at3 = offered('open3');
    save('open3', 'open 3: copied at once', true);         // open 3: Copy results at once (copied)
    var at4 = offered('open4');
    save('open4', 'open 4: the quick ones'); save('open5', 'open 5: section 5');
    return { at2: at2, at3: at3, at4: at4, at6: offered('open6'), kept: Object.keys(store).length };
  };
  var nowWay = opens(true), oldWay = opens(false);
  check(nowWay.at2.join() === 'open 1: the rhythm' && nowWay.at3.join() === 'open 2: lost at rest,open 1: the rhythm' && nowWay.at4.join() === 'open 2: lost at rest,open 1: the rhythm' &&
        nowWay.kept === 3 && nowWay.at6.join() === 'open 5: section 5,open 4: the quick ones,open 2: lost at rest',
    'each open keeps its own record: open 2\'s loss does not take open 1\'s place (open 3 is offered both, newest first), a copied one is offered no more, and three are kept, the copied one dropped first', JSON.stringify(nowWay));
  check(oldWay.at3.join() === 'open 2: lost at rest' && oldWay.at4.join() === '',
    'control: one record for every open, as f2e4293 kept it, offers open 2\'s results alone at open 3 (open 1\'s rhythm offered nowhere), and nothing at open 4', JSON.stringify(oldWay));
  var drop4 = M.keptToDrop([{ key: 'a', rec: Object.assign({}, kept, { saved: '2026-12-01T10:00:00Z' }) }, { key: 'b', rec: 'garbage' }, { key: 'c', rec: Object.assign({}, kept, { stamp: 'other' }) },
    { key: 'd', rec: Object.assign({}, kept, { saved: '2026-12-01T09:00:00Z' }) }, { key: 'own', rec: kept }], 'own', stampA);
  // (page 6: another build's record, not yet copied, is no longer the first to go: it is offered, and goes by its age as this build's do)
  var drop5 = M.keptToDrop([{ key: 'a', rec: Object.assign({}, kept, { saved: '2026-12-01T10:00:00Z' }) }, { key: 'c', rec: Object.assign({}, kept, { stamp: 'other' }) },
    { key: 'e', rec: Object.assign({}, kept, { saved: '2026-12-01T11:00:00Z', copiedAt: '2026-12-01T11:30:00Z' }) }, { key: 'own', rec: kept }], 'own', stampA);
  check(drop4.join() === 'b,d' && drop5.join() === 'e' && M.keptToDrop([{ key: 'own', rec: kept }], 'own', stampA).length === 0 && M.KEPT_MAX === 3,
    'at most three opens\' records: an unreadable one goes first, then a copied one, then the oldest, whichever build kept it (an earlier page\'s, not yet copied, stays while a copied one can go: until page 6 it went before any of this build\'s, "b,c"); this open\'s never', drop4.join() + ' | ' + drop5.join());
  // (fix3, finding 3) a long run cut short (the Home Screen app closed, or reloaded by the system, during it) is said at the next
  // open, whatever that open's session: its record is in localStorage under its open's own key, and its page holds a Web Lock of
  // that name while the run is under way, so another tab's run is not taken for one cut short
  var rec7 = { minute: 7, phase: 'owner', segment: 'light', startedAt: '2026-12-01T10:07:00Z' }, rec3 = { minute: 3, phase: 'heaviest', segment: 'sand', startedAt: '2026-12-01T09:00:00Z' };
  var cutA = M.runsCut([{ key: M.RUN_PREFIX + 'a', rec: rec7 }, { key: M.RUN_PREFIX + 'b', rec: rec3 }, { key: M.RUN_PREFIX + 'c', rec: 'garbage' }], new Set(), M.RUN_PREFIX + 'own');
  var cutHeld = M.runsCut([{ key: M.RUN_PREFIX + 'a', rec: rec7 }], new Set([M.RUN_PREFIX + 'a']), M.RUN_PREFIX + 'own'), cutOwn = M.runsCut([{ key: M.RUN_PREFIX + 'own', rec: rec7 }], new Set(), M.RUN_PREFIX + 'own');
  check(cutA.cut.join() === [M.RUN_PREFIX + 'a', M.RUN_PREFIX + 'b', M.RUN_PREFIX + 'c'].join() && JSON.stringify(cutA.last) === '{"minute":7,"phase":"owner","segment":"light"}' &&
        cutHeld.cut.length === 0 && cutHeld.last === 'none' && cutOwn.cut.length === 0 && cutOwn.last === 'none' && M.runsCut([], new Set(), 'x').last === 'none',
    'the runs cut short: each other open\'s record whose lock is not held (the newest said: minute 7; one that cannot be read removed, not said); another tab\'s run under way (its lock held) and this open\'s own are left', JSON.stringify(cutA));
  // the owner's opens in turn: open 1 runs and is closed (Home Screen: a new page, a new session) or reloaded at minute 7; open 2
  var cutOpens = function (asAt710) {
    var local = {}, session = {}, locks = new Set(), said = [];
    var start = function (open, page) { if (asAt710) (session[page] = session[page] || {})['hourglass-light-run'] = rec7; else { local[M.RUN_PREFIX + open] = rec7; locks.add(M.RUN_PREFIX + open); } };
    var gone = function (open) { locks.delete(M.RUN_PREFIX + open); };
    var boot = function (open, page) {
      if (asAt710) { var s = session[page] || {}, last = s['hourglass-light-run']; delete s['hourglass-light-run']; said.push(open + ': ' + (last ? last.minute : 'none')); return; }
      var r = M.runsCut(Object.keys(local).map(function (k) { return { key: k, rec: local[k] }; }), locks, M.RUN_PREFIX + open);
      r.cut.forEach(function (k) { delete local[k]; });
      said.push(open + ': ' + (r.last === 'none' ? 'none' : r.last.minute));
    };
    start('o1', 'p1'); gone('o1'); boot('o2', 'p2');            // the app closed during the run, opened again: a new page
    boot('o3', 'p3');                                            // and again: said once
    start('o4', 'p4'); boot('o5', 'p5');                         // another tab opened while o4's run is under way
    gone('o4'); boot('o6', 'p4');                                // o4's page reloaded by the system: the same page, its session kept
    return said.join(', ');
  };
  check(cutOpens(false) === 'o2: 7, o3: none, o5: none, o6: 7',
    'the owner\'s opens in turn: a run cut short by closing the app is said at the next open (minute 7) and once; another tab opened during a run says nothing of it; a page reloaded by the system says it', cutOpens(false));
  check(cutOpens(true) === 'o2: none, o3: none, o5: none, o6: 7',
    'control: the record in each page\'s session, as ecac710 kept it, says nothing at the open after the app was closed (the walk\'s C4: R7 "no run ended unexpectedly")', cutOpens(true));
  // what a record kept while the run was under way says (the walk's C5: no line on the run, R3 "not run")
  var midRun = sample(M); Object.assign(midRun.long, { ended: 'running', totals: null, segments: midRun.long.segments.slice(), minutes: [0, 1, 2].map(function (k) { return { phase: 'owner', minute: k, rafMedian: 16.7 }; }) });
  var sMid = M.summaryText(midRun), vMid = M.verdicts(midRun).R3;
  check(sMid.indexOf('\nThe long run was under way at minute 3 when these results were kept: at classic, Grain classic, then the heaviest (onion); screen wake lock held; the page was never hidden.') >= 0 && vMid.ok === null &&
        vMid.says === 'not yet: the run was under way when these results were kept' && !/under way/.test(M.summaryText(sample(M))) && M.verdicts(Object.assign(sample(M), { long: M.newResults().long })).R3.says === 'not run',
    'a record kept while the run was under way says so in its summary, and at which minute (3); R3 says it was under way, not "not run"; a run done, or none, says neither (control)', sMid.split('\n').filter(function (l) { return /long run/.test(l); }).join(' | '));
  // test.mjs keeps the run's record so and judges it at the start (the smoke closes a page during a run and opens another)
  var runWiring = function (src) {
    var out = [];
    if (!/const runKey = \(\) => M\.RUN_PREFIX \+ R\.meta\.when;/.test(src)) out.push('the record is not under the open\'s own key');
    if (!/function writeRun\(run\) \{\n  store\.set\(runKey\(\), \{ minute: runMinute\(run\), phase: run\.phase, segment: run\.seg \? run\.seg\.kind : null, startedAt: run\.startedAt \}\);\n\}/.test(src)) out.push('the record is not written whole into localStorage');
    if ((src.match(/writeRun\(run\);/g) || []).length < 3) out.push('the record is not written at each phase, segment and minute');
    if (!/navigator\.locks\.request\(runKey\(\), /.test(src)) out.push('the run holds no lock');
    if (!/store\.del\(runKey\(\)\);\n  if \(run\.unlock\) run\.unlock\(\);/.test(src)) out.push('the run\'s end leaves its record or its lock');
    if (!/runJudged = judgeLastRun\(\)/.test(src) || !/const \{ cut, last \} = M\.runsCut\(list, held, runKey\(\)\);/.test(src)) out.push('the start does not judge the records');
    if (/hourglass-light-run'|store\.(get|set|del)\(RUN\b/.test(src)) out.push('the record is still in sessionStorage');
    return out;
  };
  var runSession = TEST.replace("  store.set(runKey(), { minute: runMinute(run), phase: run.phase, segment: run.seg ? run.seg.kind : null, startedAt: run.startedAt });", "  store.set(runKey(), { minute: runMinute(run), phase: run.phase, segment: run.seg ? run.seg.kind : null, startedAt: run.startedAt }, true);");
  check(runWiring(TEST).length === 0 && runSession !== TEST && runWiring(runSession).join() === 'the record is not written whole into localStorage',
    'test.mjs keeps the run\'s record whole in localStorage under its open\'s key at each phase, segment and minute, holds the lock while it runs, lets both go at its end, and judges the records at the start (control: the record put in sessionStorage is caught)', runWiring(TEST).join('; '));
  // this round's 11: what the page says when it cannot measure: an offer shown is sent first; from the Home Screen, close the app and open it again
  var sA = M.stoppedSays({ at: ' during Costs' }), sB = M.stoppedSays({ at: ' at minute 3', offer: true, home: true }), sC = M.notStartedSays({ offer: true }), sD = M.notBackSays({ home: true });
  var mixHome = M.filesSay(Object.assign({}, { html: '', css: '', page: '4', light: 'x', sand: '11', sandExpected: '11' }, { home: true }));
  check(sA === 'The graphics stopped during Costs. Your results so far are kept: tap Copy results, send it, then reload.' &&
        sB === 'The graphics stopped at minute 3. Your results so far are kept: first tap Copy on the earlier results at the top and send them; then tap Copy results, send it, then close the app and open it again.' &&
        sC === 'The page did not start: first tap Copy on the earlier results at the top and send them; then tap Copy results and send it.' && M.notStartedSays() === 'The page did not start: tap Copy results and send it.' &&
        sD === 'The graphics did not come back: tap Copy results, send it, then close the app and open it again.' && mixHome.says === 'A mix of old and new files: wait 10 minutes, then close the app and open it again.',
    'when it cannot measure the page says what to do: with an earlier open\'s results offered, to send those first; from the Home Screen, to close the app and open it again (it has no reload)', sB);
  var TEST0 = TEST;
  check(/stoppedSays\(\{ at: gone\.atSays, \.\.\.o \}\)/.test(TEST0) && /offer: offers\.some\(x => !x\.copied\), home: HOME/.test(TEST0) && /\$\('b-stop'\)\.hidden = !!gone;/.test(TEST0) &&
        !/Your results so far are kept: tap Copy results, then reload\./.test(TEST0),
    'the page uses those words as it stands (an offer not yet copied, the Home Screen), and hides Stop once the graphics stopped; f2e4293\'s fixed "tap Copy results, then reload." is gone (control: it was in its test.mjs)');
  // 6, 11: a device lost by itself, and a measure that failed, are said in the summary and the rules
  var lostRun = sample(M); lostRun.crash.lost = { at: '2026-12-01T15:00:00Z', during: 'in the long run, at minute 12 (your glass)', reason: 'unknown', message: 'GPU process ended' }; lostRun.long.ended = 'the graphics stopped at minute 12 (owner)';
  var lostRest = sample(M); lostRest.crash.lost = { at: '2026-12-01T15:00:00Z', during: 'at rest', reason: 'unknown', message: 'x' };
  var naRun = sample(M); naRun.costs.bakeSlice = { ms: 'n/a: mapAsync failed' }; naRun.costs.submits = 'n/a: the device was lost'; naRun.costs.composite[1].ms = 'n/a: WGSL error 12:3';
  var sLost = M.summaryText(lostRun), sNa = M.summaryText(naRun), v7 = M.verdicts(lostRun).R7, v7r = M.verdicts(lostRest).R7;
  check(/The graphics stopped by themselves in the long run, at minute 12 \(your glass\) \(unknown: GPU process ended\): what was measured before it is kept here\./.test(sLost) && /The long run \(the graphics stopped at minute 12 \(owner\)\)/.test(sLost) &&
        v7.ok === false && /stopped by themselves in the long run, at minute 12 \(your glass\): repeat the run with the light off/.test(v7.says) && v7r.ok === true && /stopped by themselves at rest/.test(v7r.says) &&
        !/stopped by themselves/.test(M.summaryText(sample(M))),
    'a device lost by itself is in the summary and in R7 (a run that ended unexpectedly: repeat it with the light off); at rest it is said, not judged; without one, nothing (control)', v7.says);
  check(/a bake slice n\/a: mapAsync failed, a caustic slice 0\.400/.test(sNa) && /one submit a frame against two: n\/a: the device was lost/.test(sNa) && /3x f16 step2 n\/a: WGSL error 12:3/.test(sNa) && M.missing(naRun).length === 0 && M.n('n/a: mapAsync failed', 3) === '-',
    'a measure that failed says so in its place in the summary (n/a and why), a filled field; written as a number it would read "-" (control)');
  // (fix3, finding 1) section 3's rows: a measure not reached (Stop, or the graphics stopped by themselves, before it) says so,
  // never "null"; test.mjs renders them through costRows
  var notReached = { causticSlice: null, shadow: null, substep: null, grains: null, submits: null, blur: null, sweep: null, sweepSays: null, timestamps: null };
  var stopAtBake = sample(M); Object.assign(stopAtBake.costs, notReached, { bakeSlice: { ms: 0.31, fixed: 0.9 } });
  var lostAtBake = sample(M); Object.assign(lostAtBake.costs, notReached, { bakeSlice: { ms: M.DROPPED } });
  var stopAtSub = sample(M); Object.assign(stopAtSub.costs, { substep: { ms: 1.4, small: 24, big: 96, points: 33000 }, grains: null, submits: null, blur: null, sweep: null, sweepSays: null, timestamps: null });
  var rowsText = function (rows) { return rows.map(function (x) { return x[0] + ' | ' + x[1]; }).join('\n'); };
  var hasNull = function (rows) { return rows.some(function (x) { return /\bnull\b|undefined|NaN/.test(String(x[1])); }); };
  var rStopB = M.costRows(stopAtBake.costs), rLostB = M.costRows(lostAtBake.costs), rStopS = M.costRows(stopAtSub.costs);
  check(!hasNull(rStopB) && !hasNull(rLostB) && !hasNull(rStopS) && rowsText(rStopB).indexOf('a bake slice | 0.310 ms\na caustic slice | stopped before it\nthe shadow map | stopped before it') >= 0 &&
        rowsText(rLostB).indexOf('a bake slice | ' + M.DROPPED + '\na caustic slice | stopped before it\nthe shadow map | stopped before it') >= 0 && rowsText(rStopS).indexOf('Real sand\'s substep | 1.400 ms (33000 points)\nits grains drawn | stopped before it') >= 0 &&
        /rowsInto\('r-costs', M\.costRows\(c, 'the window is too large for 3x here: make it smaller and measure again'\)\);/.test(TEST) && !/msOf = o =>/.test(TEST) && M.costRows(M.newResults().costs).join() === 'not measured,' &&
        M.costRows(tooBig.costs, 'X').some(function (x) { return x[0] === '3x' && x[1] === 'X'; }),
    'section 3\'s rows (measure.mjs costRows, which test.mjs renders): after a Stop or a loss during the bake slice, the caustic slice and the shadow map say "stopped before it"; after a Stop during the substep, its grains drawn too; no row reads "null"; nothing measured says so', rowsText(rStopB).split('\n').slice(-3).join('; '));
  // ecac710's render (test.mjs), its slices' and grains' rows: msOf gave String(o) for a measure not reached
  var rowsAt710 = function (c) {
    var ms = function (v) { return typeof v === 'number' ? v.toFixed(3) + ' ms' : v === null || v === undefined ? 'stopped before it' : String(v); }, msOf = function (o) { return o && typeof o === 'object' ? ms(o.ms) : String(o); }, cr = [];
    if (c.bakeSlice) cr.push(['a bake slice', msOf(c.bakeSlice)], ['a caustic slice', msOf(c.causticSlice)], ['the shadow map', msOf(c.shadow)]);
    if (c.substep) cr.push(['Real sand\'s substep', ms(c.substep.ms)], ['its grains drawn', msOf(c.grains)]);
    return cr;
  };
  check(hasNull(rowsAt710(stopAtBake.costs)) && hasNull(rowsAt710(lostAtBake.costs)) && hasNull(rowsAt710(stopAtSub.costs)),
    'control: ecac710\'s rows read "null" in each of those three (the recheck\'s B5, B1, B2)', rowsText(rowsAt710(stopAtBake.costs)).split('\n').join('; '));
  var lessRow = function (c) { return rowsText(M.costRows(c)).split('\n').filter(function (x) { return /^one submit a frame/.test(x); })[0]; };
  var lessAt710 = function (c) { return 'one submit a frame / two | ' + c.submits.one.toFixed(3) + ' ms / ' + c.submits.two.toFixed(3) + ' ms: ' + M.n(c.submits.extraPct, 1) + ' % more'; };
  check(lessRow(neg.costs) === 'one submit a frame / two | 14.000 ms / 14.200 ms: 4.9 % less' && lessRow(sample(M).costs) === 'one submit a frame / two | 14.000 ms / 14.200 ms: 1.4 % more' &&
        lessAt710(neg.costs) === 'one submit a frame / two | 14.000 ms / 14.200 ms: -4.9 % more' && lessAt710(sample(M).costs) === lessRow(sample(M).costs),
    'section 3\'s row of one submit against two says "less" below zero, as the summary does (control: ecac710\'s row, the same above zero, said "-4.9 % more")', lessRow(neg.costs));
  // (fix3, finding 2) section 7's "Copied" note and the text below it go when a measure begins or new results are kept, and the
  // note then says to copy again (the smoke sees it on the page; here, that test.mjs is wired so)
  var copyWiring = function (src) {
    var out = [];
    if (!/if \(on\) \{\n    document\.body\.classList\.add\('measuring'\);\n    if \(copyShown !== null\) newSinceCopy\(\);/.test(src)) out.push('a measure begun leaves the old note and text');
    if (!/function saveResults\(text = M\.resultsText\(R\)\) \{\n  if \(copyShown !== null && text !== copyShown\) newSinceCopy\(\);/.test(src)) out.push('new results kept leave the old note and text');
    if (!/copyShown = text;\n  saveResults\(text\);/.test(src)) out.push('Copy results does not mark the text it shows');
    if (!/function newSinceCopy\(\) \{\n  copyShown = null;\n  const ta = \$\('results-text'\);\n  if \(ta\) \{ ta\.value = ''; ta\.hidden = true; \}\n  say\('copy-note', M\.NEW_SINCE_COPY\);\n\}/.test(src)) out.push('the note and the box are not cleared');
    return out;
  };
  var noMeasureClear = TEST.replace("    if (copyShown !== null) newSinceCopy();          // (what Copy results copied", '    // (what Copy results copied');
  var noSaveClear = TEST.replace('  if (copyShown !== null && text !== copyShown) newSinceCopy();\n  if (!stamp) return;', '  if (!stamp) return;');
  check(copyWiring(TEST).length === 0 && M.NEW_SINCE_COPY === 'New results since your last copy: tap Copy results again.',
    'section 7\'s old "Copied" note and its text go when a measure begins and when new results are kept; the note then says "' + M.NEW_SINCE_COPY + '" (ecac710 kept "Copied to the clipboard" over the old text)', copyWiring(TEST).join('; '));
  check(noMeasureClear !== TEST && noSaveClear !== TEST && copyWiring(noMeasureClear).join() === 'a measure begun leaves the old note and text' && copyWiring(noSaveClear).join() === 'new results kept leave the old note and text',
    'control: test.mjs with either clearing taken out is caught', copyWiring(noMeasureClear).concat(copyWiring(noSaveClear)).join('; '));
  // (fix3, finding 4) the top's Measure and Copy results stay on the first screen: in the top section they come right after the
  // title, its warnings and the earlier opens' lines, before the page's other lines; an earlier open's text box shows only when its
  // Copy failed; when the graphics stop by themselves, or do not come back, the top is brought into view, where the buttons the
  // page's words name are (the smoke measures them on the page)
  var topOrder = function (html) {
    var top = (/<section id="s-top">([\s\S]*?)<\/section>/.exec(html) || [])[1] || '', at = function (s) { return top.indexOf(s); }, out = [];
    var buttons = at('<button id="b-quick"'), copy = at('<button id="b-copy-top"');
    if (buttons < 0 || copy < 0) return ['no buttons'];
    ['<h1>', '<p id="mix"', '<p id="tabs"', '<p id="crash"', '<div id="last"'].forEach(function (s) { if (at(s) < 0 || at(s) > buttons) out.push(s + ' not before the buttons'); });
    ['<p id="status"', '<div id="notice"', '<p class="lead">', '<p id="where"', '<p id="build"'].forEach(function (s) { if (at(s) < 0 || at(s) < copy) out.push(s + ' before the buttons'); });
    return out;
  };
  // (ecac710's top: the lead, where, build, the warnings, status and notice, the offers, then the buttons)
  var top710 = HTML.replace(/<section id="s-top">[\s\S]*?<\/section>/, '<section id="s-top">\n<h1>Light test</h1>\n<p class="lead">x</p>\n<p id="where"></p>\n<p id="build" class="small"></p>\n<p id="mix" class="warn"></p>\n<p id="tabs" class="warn"></p>\n<p id="crash" class="warn"></p>\n<p id="status" class="warn"></p>\n<div id="notice" hidden></div>\n<div id="last" hidden></div>\n<div class="col">\n<button id="b-quick" disabled>x</button>\n<button id="b-copy-top" disabled>x</button>\n</div>\n</section>');
  var offerWiring = function (src) {
    var out = [];
    if (!/sayCannot\(\);                      \/\/ \(a loss's or a failed start's words no longer ask for it first\)\n  \}, \{ boxOnlyIfFailed: true \}\);/.test(src)) out.push('an offer\'s Copy shows its box');
    if (!/ta\.value = text; ta\.hidden = boxOnlyIfFailed;/.test(src) || !/if \(boxOnlyIfFailed\) \{ ta\.hidden = true; say\(noteId, ''\); \}/.test(src) || !/const byHand = \(\) => \{ ta\.hidden = false;/.test(src)) out.push('the box is not shown only when the copy failed');
    if (!/  sayCannot\(\);\n  toTop\(\);\n  render\(\);\n\}/.test(src) || !/if \(blocked === 'rebuild'\) toTop\(\);/.test(src) || !/function toTop\(\) \{ const s = \$\('s-top'\); if \(s\) s\.scrollIntoView\(\); \}/.test(src)) out.push('a loss leaves the top out of view');
    return out;
  };
  var boxAlways = TEST.replace('  }, { boxOnlyIfFailed: true });', '  });'), noTop = TEST.replace('  sayCannot();\n  toTop();\n  render();\n}', '  sayCannot();\n  render();\n}');
  check(topOrder(HTML).length === 0 && offerWiring(TEST).length === 0 && /#last \.offer \{ display: flex;/.test(CSS),
    'the top\'s Measure and Copy results come right after the title, its warnings and the earlier opens\' lines (each one line with its Copy), before its other lines; an earlier open\'s text box shows only when its Copy failed; a loss brings the top into view', topOrder(HTML).concat(offerWiring(TEST)).join('; '));
  check(topOrder(top710).length >= 5 && boxAlways !== TEST && offerWiring(boxAlways).join() === 'an offer\'s Copy shows its box' && noTop !== TEST && offerWiring(noTop).join() === 'a loss leaves the top out of view',
    'control: ecac710\'s top (the buttons after every line), an offer\'s Copy that shows its box, and a loss that leaves the top out of view are each caught', topOrder(top710).join('; '));
  // (fix3, finding 5) a rebuild that failed after Lose the device (the graphics did not come back): its fields say so, never
  // "rebuilt in - ms" in Copy results nor "not tried" in section 0, and section 7 does not ask for Lose the device again
  var notBack = sample(M), why5 = 'n/a: the rebuild failed: No WebGPU adapter';
  Object.assign(notBack.loss, { kept: 'yes', probe: 'kept', rebuildMs: why5, parts: why5 });
  var asAt710 = sample(M); Object.assign(asAt710.loss, { kept: 'yes', probe: 'kept', rebuildMs: null, parts: null });
  var sBack = M.summaryText(notBack), lBack = M.leftSays(M.missing(notBack), { where: 'Safari tab', ios: true, failed: M.failedOf(notBack) }), f5 = M.failedOf(notBack);
  var backWiring = function (src) { return /const why = String\(e && e\.message \|\| e\)\.replace\(\/\\s\+\/g, ' '\)\.slice\(0, 120\);\n      drop\('n\/a: the rebuild failed: ' \+ why\);/.test(src); };
  check(/Losing the device: the last frame stayed on screen \(the owner; the page's probe: kept\); the rebuild: n\/a: the rebuild failed: No WebGPU adapter\./.test(sBack) && !/rebuilt in/.test(sBack) &&
        f5.length === 1 && f5[0].section === '0 Lose the device' && f5[0].what === 'the rebuild' && !/Still to do/.test(lBack) && /1 measure failed: see 0 Lose the device\./.test(lBack) && backWiring(TEST),
    'a rebuild that failed: its fields say "' + why5 + '": the summary says so (not "rebuilt in - ms"), section 7 names it as failed (not "Still to do: 0 Lose the device"); test.mjs fills them so', lBack);
  check(/everything was rebuilt in - ms\./.test(M.summaryText(asAt710)) && /^Still to do: 0 Lose the device/.test(M.leftSays(M.missing(asAt710), { where: 'Safari tab', ios: true })) &&
        !backWiring(TEST.replace("      drop('n/a: the rebuild failed: ' + why);\n", '')),
    'control: the fields left empty, as ecac710 left them, give "everything was rebuilt in - ms." and "Still to do: 0 Lose the device" (the walk\'s C7); test.mjs without the fill is caught');
  // (fix3, finding 6) the top's guide says what follows the quick ones where the page is open, as section 7 says where each
  // section is done (leftSays): its "Then ..." names no section that section 7 says is for elsewhere
  var gPC = M.guideSays({ where: 'browser tab', ios: false }), gSafari = M.guideSays({ where: 'Safari tab', ios: true }), gHome = M.guideSays({ where: 'Home Screen', ios: true });
  var placePC = { where: 'browser tab', ios: false }, placeSafari = { where: 'Safari tab', ios: true }, placeHome = { where: 'Home Screen', ios: true };
  var thenOf = function (line) { return (/Then ([^.]*)\./.exec(line) || [])[1] || ''; };
  var clash = function (line, o) {
    var left = M.leftSays(pathsQ, o), out = [];
    if (/section 4/.test(thenOf(line)) && /4 Thirty minutes \(on the iPhone/.test(left)) out.push('4');
    if (/section 0/.test(thenOf(line)) && /0 Lose the device \(on the iPhone\)/.test(left)) out.push('0');
    return out.join();
  };
  check(gHome === 'The quick ones take about 2 minutes. Then section 5 (your answer), section 0 (Lose the device), and section 4 (30 minutes on the charger). Each section below is one screen: scroll down.' &&
        gSafari === 'The quick ones take about 2 minutes. Then section 5 (your answer) and section 0 (Lose the device). Section 4 (30 minutes) is for the Home Screen. Each section below is one screen: scroll down.' &&
        gPC === 'The quick ones take about 2 minutes. Then section 5 (your answer). Sections 0 and 4 are for the iPhone. Each section below is one screen: scroll down.' &&
        clash(gPC, placePC) === '' && clash(gSafari, placeSafari) === '' && clash(gHome, placeHome) === '' && /say\('guide', M\.guideSays\(\{ where: R\.meta\.where, ios: IOS \}\)\);/.test(TEST),
    'the top\'s guide by where the page is open: on a computer "' + thenOf(gPC) + '" (0 and 4 are for the iPhone), in a Safari tab "' + thenOf(gSafari) + '" (4 is for the Home Screen), from the Home Screen all three; none sends the owner where section 7 says not to; test.mjs says it', gPC);
  var line710 = 'The quick ones take about 2 minutes. Then section 5 (your answer), section 0 (Lose the device), and section 4 (30 minutes on the charger). Each section below is one screen: scroll down.';
  check(clash(line710, placePC) === '4,0' && clash(line710, placeSafari) === '4' && clash(line710, placeHome) === '',
    'control: ecac710\'s one line for every place sends the PC to sections 4 and 0 and the Safari tab to section 4, against section 7 (the walk\'s D and A)', clash(line710, placePC) + ' | ' + clash(line710, placeSafari));
  // (fix3, finding 7) the line on measures that failed says what to do: they are in the results, carry on (a second try of Costs
  // replaces all of it, and the owner measures the quick ones in three places anyway)
  var failedQ = M.leftSays(pathsQ, { where: 'Safari tab', ios: true, failed: f1 }), failedPC = M.leftSays(pathsQ, { where: 'browser tab', ios: false, failed: f3 });
  var saysWhatToDo = function (line) { return /failed: see [^.]+\. (It is|They are) in the results: carry on\./.test(line); };
  check(failedQ === 'Still to do: 0 Lose the device, 4 Thirty minutes (on the iPhone, from the Home Screen), 5 Brighter than white. 1 measure failed: see 3 Costs. It is in the results: carry on.' &&
        saysWhatToDo(failedPC) && saysWhatToDo(l1) && saysWhatToDo(lBack),
    'a measure that failed (or was dropped): section 7 says what to do: "' + failedQ.split('. ').slice(-2).join('. ') + '"', failedPC);
  check(!saysWhatToDo('Still to do: 0 Lose the device, 4 Thirty minutes (on the iPhone, from the Home Screen), 5 Brighter than white. 1 measure failed: see 3 Costs.'),
    'control: ecac710\'s line (the walk\'s C2: "1 measure failed: see 3 Costs.", no action named) is caught');
  // (fix3, finding 8) the long run's hidden time is a field the summary states; the heat guard logs one line a segment (each trip
  // counted in the rows); Copy results' log keeps the start's lines however many come after
  var hid2 = sample(M); hid2.long.hidden = { times: 2, s: 41.3 };
  var hid1 = sample(M); hid1.long.hidden = { times: 1, s: 0.6 };
  var hidNull = sample(M); hidNull.long.hidden = null;
  check(/The long run \(done\): at classic, Grain classic, then the heaviest \(onion\); screen wake lock held; the page was hidden 2 times, 41 s in all\./.test(M.summaryText(hid2)) &&
        /; the page was hidden 1 time, 1 s in all\./.test(M.summaryText(hid1)) && /; screen wake lock held; the page was never hidden\./.test(M.summaryText(sample(M))) &&
        M.missing(hidNull).join() === 'long.hidden' && M.newResults().long.hidden === null,
    'the long run\'s hidden time is a field (long.hidden: how many times, and seconds in all), and the summary states it: "the page was hidden 2 times, 41 s in all", or that it never was; a run without it is not filled (control)', M.summaryText(hid2).split('\n').filter(function (l) { return /^The long run/.test(l); })[0]);
  var startLines = ['10 device: 3 ms to the adapter, 40 to the device', '900 started: Real sand\'s pipelines 400 ms, the light\'s 120 ms', '1800 the first frame done 1800 ms after the page began', '2500 the live optics\' env and caustics made in 700 ms after the first frame'];
  var flooded = sample(M); flooded.log = startLines.concat(Array.from({ length: 296 }, function (_, i) { return (3000 + i * 997) + ' heat guard trip (owner, light)'; }));
  var keptLog = JSON.parse(M.resultsText(flooded).split('\n\n').slice(1).join('\n\n')).log, at710 = flooded.log.slice(-50);
  check(keptLog.length === M.LOG_LINES && startLines.every(function (l, i) { return keptLog[i] === l; }) && keptLog[M.LOG_HEAD] === '(251 lines left out)' && keptLog[49] === flooded.log[299] &&
        (function () { var short = ['1 a', '2 b']; return M.logKept(short) === short; })(),
    'Copy results\' log keeps the start\'s lines (the device, the pipelines, the first frame), says how many were left out, then the last ones: ' + M.LOG_LINES + ' lines in all; a short log whole', keptLog.slice(3, 6).join(' | '));
  check(startLines.every(function (l) { return at710.indexOf(l) < 0; }),
    'control: ecac710\'s last 50 lines of the same log keep none of the start\'s lines (the walk\'s run L: 48 of 50 were heat guard trips)');
  var guardWiring = function (src) {
    var out = [];
    if (!/run\.segAcc\.guardTrips\+\+; run\.minAcc\.guardTrips\+\+;\n            if \(run\.segAcc\.guardTrips === 1\) log\(/.test(src) || (src.match(/heat guard trip/g) || []).length !== 1) out.push('the heat guard logs more than one line a segment');
    if (!/function log\(s\) \{ R\.log\.push\(`\$\{Math\.round\(nowMs\(\)\)\} \$\{s\}`\); if \(R\.log\.length > 300\) R\.log\.splice\(M\.LOG_HEAD, 1\); \}/.test(src)) out.push('the page\'s log drops its start');
    if (!/hidden: \{ times: 0, s: 0 \} \}\);/.test(src) || !/log\(document\.hidden \? 'hidden' : 'shown'\);\n    hiddenInRun\(document\.hidden\);/.test(src) || !/function endRun\(run, ended\) \{\n  hiddenInRun\(false\);/.test(src) ||
        !/if \(hidden && run\.hiddenAt === null\) \{ h\.times\+\+; run\.hiddenAt = nowMs\(\); \}\n  else if \(!hidden && run\.hiddenAt !== null\) \{ h\.s \+= \(nowMs\(\) - run\.hiddenAt\) \/ 1000; run\.hiddenAt = null; \}/.test(src)) out.push('the run\'s hidden time is not counted');
    return out;
  };
  var guard710 = TEST.replace("            if (run.segAcc.guardTrips === 1) log(`heat guard trip (${run.phase}, ${run.seg.kind})`);", '            log(`heat guard trip (${run.phase}, ${run.seg.kind})`);');
  check(guardWiring(TEST).length === 0,
    'test.mjs: the heat guard logs its first trip of a segment only (each trip counted); the page\'s own log keeps its start; the run\'s hidden time is counted when the page is hidden and shown, and at the run\'s end', guardWiring(TEST).join('; '));
  check(guard710 !== TEST && guardWiring(guard710).join() === 'the heat guard logs more than one line a segment',
    'control: the line at every trip, as ecac710 logged it, is caught');
  // (this round's finding 1) a measure under way when the graphics stopped by themselves is dropped: its field says so, no rule is
  // judged on it, and the summary says which it was
  var D = M.DROPPED, lostAt = { at: '2026-12-01T15:00:00Z', during: 'during Costs', reason: 'destroyed', message: 'Device was destroyed.', dropped: 'the composite at 3x, f32, step2' };
  var dropIn = {
    R1: function (r) { r.costs.composite[0].ms = D; }, R2: function (r) { r.costs.composite[1].ms = D; }, R5: function (r) { Object.keys(r.rhythm).forEach(function (k) { r.rhythm[k] = D; }); },
    R8: function (r) { r.start.firstFrameMs = D; }, R9: function (r) { r.costs.submits = D; }, R10: function (r) { r.costs.blur = D; }
  };
  var judged = Object.keys(dropIn).filter(function (k) { var r = sample(M); dropIn[k](r); r.crash.lost = lostAt; var v = M.verdicts(r)[k]; return v.ok !== null || v.says.indexOf('was dropped: the graphics stopped during it') < 0; });
  var dropAll = sample(M); Object.keys(dropIn).forEach(function (k) { dropIn[k](dropAll); }); dropAll.crash.lost = lostAt;
  dropAll.probe = { w: D, h: D, regions: D, vs: D }; dropAll.loss.rebuildMs = D; dropAll.loss.parts = D;
  dropAll.long.bursts.push({ phase: 'owner', t: 300, dropped: D }); dropAll.long.minutes.push({ phase: 'owner', minute: 5, dropped: D }); dropAll.long.segments.push({ phase: 'owner', index: 10, kind: 'sand', dropped: D });
  var sDrop = M.summaryText(dropAll), wantDrop = ['The graphics stopped by themselves during Costs (destroyed: Device was destroyed.): the measure under way (the composite at 3x, f32, step2) was dropped; what was measured before it is kept here.',
    '3x f32 step2 ' + D, 'Rhythm at rest: ' + D + '.', 'Same picture: ' + D + '.', 'the rebuild: ' + D + '.', 'owner 5 min ' + D, 'one submit a frame against two: ' + D, '  the panel\'s blur: ' + D, 'Start (cold): the first frame ' + D + '.'];
  check(judged.length === 0 && wantDrop.every(function (w) { return sDrop.indexOf(w) >= 0; }) && M.missing(dropAll).length === 0 && !/NaN|undefined/.test(sDrop),
    'a measure under way when the graphics stopped by themselves is dropped ("' + D + '" in its place): no rule is judged on it (R1, R2, R5, R8, R9, R10 each say so instead), and the summary says which measure was dropped and shows each in its place', judged.join(', ') + ' | ' + wantDrop.filter(function (w) { return sDrop.indexOf(w) < 0; }).join(' | '));
  var bogus = sample(M); bogus.costs.composite[0].ms = -1.86e-9; bogus.crash.lost = Object.assign({}, lostAt, { dropped: 'none' });
  var rhythmBogus = sample(M); Object.assign(rhythmBogus.rhythm, { n: 3, median: 16.4, kind: '60' }); rhythmBogus.crash.lost = Object.assign({}, lostAt, { during: 'during Rhythm' });
  check(M.verdicts(bogus).R1.ok === true && M.verdicts(rhythmBogus).R5.ok === true && !/was dropped/.test(M.summaryText(bogus)),
    'control: kept as numbers, as f2e4293 kept them (the composite from the lost device\'s burst, -0.00 ms; the rhythm cut by the loss), R1 and R5 pass on them and nothing says a measure was dropped');
  // 7, 16: the page's styles: an element the page hides keeps hidden whatever its display; a section is the window's height, not a viewport unit's
  var hiddenRule = function (css, html) {
    var out = [];
    (html.match(/<[a-z]+ id="[^"]+"[^>]*\shidden[\s>]/g) || []).forEach(function (tag) {
      var id = /id="([^"]+)"/.exec(tag)[1], plain = new RegExp('#' + id + '\\s*\\{[^}]*\\bdisplay\\s*:'), guard = new RegExp('#' + id + '\\[hidden\\]\\s*\\{[^}]*display\\s*:\\s*none');
      if (plain.test(css) && !guard.test(css)) out.push(id);
    });
    return out;
  };
  var CSS0 = CSS.replace('#busy[hidden] { display: none; }', '');
  check(hiddenRule(CSS, HTML).length === 0 && hiddenRule(CSS0, HTML).join() === 'busy',
    'every element the page hides by its hidden attribute stays hidden where test.css gives it a display (the busy bar did not: the style without #busy[hidden], as 262bd20\'s, is caught: control)', hiddenRule(CSS, HTML).join(', '));
  // 15: the long run's busy bar: where it is of the whole thirty minutes, and what to do when the screen is not held on
  var LR = M.LONG_RUN, sOwner = M.runSays({ phase: 'owner', t: 725, seg: { kind: 'light' } }, LR, 'held'), sHeavy = M.runSays({ phase: 'heaviest', t: 65, seg: { kind: 'sand' } }, LR, 'held');
  var sLock = M.runSays({ phase: 'owner', t: 10, seg: { kind: 'sand' } }, LR, 'n/a: Wake Lock permission request denied'), sQuick = M.runSays({ phase: 'heaviest', t: 3.5, seg: { kind: 'sand' } }, M.LONG_QUICK, 'held');
  check(sOwner === 'The long run: minute 12 of 30, your glass, sand + light.' && sHeavy === 'The long run: minute 21 of 30, the heaviest glass, sand only.' &&
        sLock === 'The long run: minute 0 of 30, your glass, sand only. The screen may lock: set Auto-Lock to Never.' && sQuick === 'The long run: second 11 of 16, the heaviest glass, sand only.' &&
        M.runMinute({ phase: 'heaviest', t: 599 }, LR) === 29 && !/Auto-Lock/.test(sOwner),
    'the long run\'s bar: the minute of the whole thirty (the heaviest\'s after the owner\'s twenty), the glass, the segment; without the wake lock, set Auto-Lock to Never (control: held, it is not said)', [sOwner, sHeavy, sLock].join(' | '));
  // 8, 10, 15: the page's words: section 4 is thirty minutes with its rows named, the quick ones say how long and what they leave, section 0 says a new open keeps the results
  var pageWords = function (html) {
    var want = ['<h2>4 Thirty minutes (20 + 10)</h2>', '<span class="label">Shape</span><div id="shapes"', '<span class="label">Grain</span><div id="grains"', 'Measure the quick ones (about 2 minutes)',
      '<p id="guide" class="small"></p>', 'Opening the page again keeps your results: it offers them at the top.'];
    return want.filter(function (w) { return html.indexOf(w) < 0; });
  };
  var HTML0 = HTML.replace('<h2>4 Thirty minutes (20 + 10)</h2>', '<h2>4 Twenty minutes</h2>').replace('<span class="label">Shape</span>', '').replace('<span class="label">Grain</span>', '')
    .replace('Measure the quick ones (about 2 minutes)', 'Measure the quick ones (rhythm, costs, picture)').replace('Opening the page again keeps your results: it offers them at the top.', 'Open it again for a warm one.')
    .replace('<p id="guide" class="small"></p>', '<p class="small">Twenty minutes (section 4) runs on its own.</p>');
  check(pageWords(HTML).length === 0 && pageWords(HTML0).length === 6,
    'the page\'s words: "4 Thirty minutes (20 + 10)" with its rows named Shape and Grain; the quick ones say about 2 minutes, and the guide what is left after them (its words by where it is open: guideSays, below); section 0 says opening again keeps the results (control: 262bd20\'s words are caught, ' + pageWords(HTML0).length + ' of them)', pageWords(HTML).join(' | '));
  var secHeight = function (css) { var m = /#sections > section \{([^}]*)\}/.exec(css); return m ? ((/min-height:\s*([^;]+);/.exec(m[1]) || [])[1] || '').trim() : ''; };
  check(secHeight(CSS) === '100%' && secHeight(CSS.replace('min-height: 100%;', 'min-height: 100svh;')) === '100svh',
    'a section is as tall as #sections, the window (100%), not a viewport unit, which measured 56 px over the window in this iPhone\'s Home Screen app (control: 262bd20\'s 100svh is told apart)', secHeight(CSS));

  /* ---- page 6: a slow phone. A browser can end its graphics process when a command buffer is not done 3 s after its submit
   *      (an iPhone's does, and counts the wait in the queue): no burst holds more than 0.8 s by the page's own timing of a unit ---- */
  var planKey = function (p) { return p.by === 'single frames' ? 'single x' + p.rounds : p.small + '/' + p.big + ' x' + p.rounds; };
  var table = [2, 25, 26, 83, 103, 190, 232, 400, 401, 1501].map(function (u) { return u + ': ' + planKey(M.burstPlan(u, M.BURST)); }).join(', ');
  check(table === '2: 8/32 x10, 25: 8/32 x10, 26: 8/30 x6, 83: 2/9 x6, 103: 2/7 x6, 190: 1/4 x6, 232: 1/3 x6, 400: 1/2 x5, 401: single x3, 1501: single x3' &&
        M.burstPlan(25, M.BURST).reduced === false && M.burstPlan(26, M.BURST).reduced === true && M.burstPlan(232, M.BURST).by === 'bursts' && M.burstPlan(401, M.BURST).by === 'single frames' &&
        planKey(M.burstPlan(50, M.SWEEP_BURST)) === '4/16 x5' && planKey(M.burstPlan(51, M.SWEEP_BURST)) === '4/15 x5' && planKey(M.burstPlan(8, M.SUBSTEP_BURST)) === '24/96 x10' && planKey(M.burstPlan(9, M.SUBSTEP_BURST)) === '22/88 x6' &&
        planKey(M.burstPlan(266, { small: 1, big: 3, rounds: 2 })) === '1/3 x2' && planKey(M.burstPlan(267, { small: 1, big: 3, rounds: 2 })) === '1/2 x2' && planKey(M.burstPlan(NaN, M.BURST)) === 'single x3' &&
        M.BURST_BUDGET_MS === 800 && M.UNIT_MAX_MS === 1500,
    'a burst\'s sizes by one unit\'s time: 25 ms or less gets 8 against 32, ten rounds, as before; a slow phone\'s composite at 3x (232 ms) 1 against 3, six rounds; over 400 ms single frames; the sweep\'s, the substep\'s and the quick run\'s sizes the same way', table);
  var worst = { hold: 0, at: 0, row: 0, rowAt: 0, bad: [] };
  [M.BURST, M.SWEEP_BURST, M.SUBSTEP_BURST, { small: 1, big: 3, rounds: 2 }].forEach(function (want) {
    for (var u = 0.5; u <= 3000; u += 0.5) {
      var p = M.burstPlan(u, want), hold = (p.by === 'single frames' ? 1 : p.big) * u, row = p.by === 'single frames' ? 3 * u : 2 * u + (p.rounds + 1) * (p.small + p.big) * u;
      if (p.by === 'bursts' && hold > worst.hold) { worst.hold = hold; worst.at = u; }
      if (p.reduced && p.by === 'bursts' && row > worst.row) { worst.row = row; worst.rowAt = u; }
      if (p.by === 'bursts' && (hold > 800 || p.small >= p.big || p.small < 1 || p.rounds < Math.min(3, want.rounds) || p.rounds > want.rounds || p.big > want.big)) worst.bad.push(u + ' ' + planKey(p));
      if (p.by === 'single frames' && u <= 400) worst.bad.push(u + ' single');
      if (!p.reduced && (p.small !== want.small || p.big !== want.big || p.rounds !== want.rounds)) worst.bad.push(u + ' not want');
    }
  });
  var page5Holds = M.BURST.big * 232;                         // (page 5: the sizes whatever the unit; 32 composites of 232 ms in one command buffer)
  check(worst.bad.length === 0 && worst.hold <= 800 && worst.row <= 8000 && page5Holds > 3000,
    'for a unit of 0.5 to 3000 ms and the four sets of sizes: no burst holds over 800 ms (the most ' + worst.hold.toFixed(0) + ' ms, at ' + worst.at + ' ms a unit), the small one is under the big one, and a row with smaller bursts takes at most 8 s (' + (worst.row / 1000).toFixed(2) + ' s at ' + worst.rowAt + ' ms); control: page 5\'s 32 units of 232 ms hold ' + page5Holds + ' ms, over the 3000 a browser allows',
    worst.bad.slice(0, 5).join(', '));
  // safeBurst (test-gpu.mjs) on a stand-in device: what it submits, counted. time(record, units): a command buffer of units, u ms each
  var fakeRun = async function (u, want, how) {
    var log = [], inFlight = 0, most = 0, fixed = 3;
    var time = async function (record, units) {
      inFlight++; most = Math.max(most, inFlight);
      var enc = { n: 0 }; record(enc);
      await new Promise(function (r) { setTimeout(r, 0); });
      inFlight--;
      log.push(enc.n);
      return fixed + (typeof u === 'function' ? u(enc.n, log.length) : enc.n * u);
    };
    var one = function (enc) { enc.n++; }, out = null, err = null;
    try {
      out = how === 'page5' ? await (async function () {                 // (page 5's burst, test-gpu.mjs burst as it stands, through the same clock)
        var rec = function (n) { return function (enc) { for (var k = 0; k < n; k++) one(enc, k); }; }, a = [], b = [];
        await time(rec(want.small)); await time(rec(want.big));
        for (var r = 0; r < want.rounds; r++) { a.push(await time(rec(want.small))); b.push(await time(rec(want.big))); }
        return { smallMs: a, bigMs: b };
      })() : await TG.safeBurst({}, want, one, 'x', M.burstPlan, { time: time, unitMax: M.UNIT_MAX_MS, burstMax: 2 * M.BURST_BUDGET_MS });
    } catch (e) { err = String(e && e.message || e); }
    return { log: log, most: most, out: out, err: err, held: Math.max.apply(null, log.map(function (k) { return fixed + (typeof u === 'function' ? 0 : k * u); })) };
  };
  var fFast = await fakeRun(2, M.BURST), f232 = await fakeRun(232, M.BURST), f500 = await fakeRun(500, M.BURST), f2000 = await fakeRun(2000, M.BURST), fOld = await fakeRun(232, M.BURST, 'page5');
  var fGrow = await fakeRun(function (k, i) { return i <= 2 ? k * 100 : k * 400; }, M.BURST);      // (a device that slows after the calibration: 100 ms a unit, then 400)
  var row232 = f232.out ? M.burstRow(f232.out) : {}, row500 = f500.out ? M.burstRow(f500.out) : {}, rowFast = fFast.out ? M.burstRow(fFast.out) : {};
  check(fFast.log.join() === '1,1,8,32' + ',8,32'.repeat(10) && rowFast.reduced === false && near(rowFast.ms, 2, 1e-9) && near(rowFast.fixed, 3, 1e-9) &&
        f232.log.join() === '1,1,1,3' + ',1,3'.repeat(6) && f232.most === 1 && f232.held <= 800 && near(row232.ms, 232, 1e-9) && row232.small === 1 && row232.big === 3 && row232.rounds === 6 && row232.by === 'bursts' && row232.reduced === true,
    'safeBurst on a stand-in device: a fast unit (2 ms) gets two single units, then page 5\'s own 8 against 32, warm pair and ten rounds, and the same number; a 232 ms unit 1 against 3, six rounds, at most 3 units in a command buffer (' + f232.held + ' ms held), one burst in flight at a time',
    JSON.stringify({ fast: fFast.log.slice(0, 6), slow: f232.log, row: row232 }));
  check(f500.log.join() === '1,1,1' && f500.out.plan.by === 'single frames' && near(row500.ms, 503, 1e-9) && row500.fixed === undefined && row500.by === 'single frames' &&
        f2000.log.join() === '1' && f2000.err === 'too slow to measure safely here (one took 2003 ms)' && f2000.out === null &&
        /^a burst of 7 took 2803 ms: too slow to go on safely$/.test(fGrow.err || '') && fGrow.log.join() === '1,1,2,7',
    'safeBurst: a 500 ms unit is measured by three single units (their median, a submit\'s fixed part in it, so no fixed part is given); a 2000 ms unit is submitted once and never again ("' + f2000.err + '"); a burst that takes over 1.6 s ends its measure ("' + fGrow.err + '")',
    JSON.stringify({ single: f500.log, slow: f2000.log, grow: fGrow.log }));
  check(fOld.log.join() === '8,32' + ',8,32'.repeat(10) && fOld.held > 3000,
    'control: page 5\'s burst at 232 ms a unit puts 32 units in one command buffer, ' + fOld.held + ' ms held: over the 3000 ms after which an iPhone\'s browser ends its graphics', String(fOld.held));
  // the results say how each row was measured, only where it was not by the usual sizes
  var usual = sample(M), U = { small: 8, big: 32, rounds: 10, by: 'bursts', reduced: false };
  usual.costs.composite = usual.costs.composite.map(function (x) { return Object.assign({}, x, U); }); Object.assign(usual.costs.bakeSlice, U); Object.assign(usual.costs.grains, U); Object.assign(usual.costs.submits, U);
  usual.long.bursts = usual.long.bursts.map(function (x) { return Object.assign({}, x, U); });
  var cut = function (t) { return t.split('\n').filter(function (l) { return !/^\{/.test(l); }).join('\n'); };
  var slow = sample(M), S3 = { small: 1, big: 3, rounds: 6, by: 'bursts', reduced: true }, SF = { small: 1, big: 1, rounds: 3, by: 'single frames', reduced: true };
  slow.costs.composite = [Object.assign({ scale: 3, precision: 'f32', optics: 'step2', ms: 232, mpx: 3.6 }, S3), Object.assign({ scale: 3, precision: 'f16', optics: 'step2', ms: 510, mpx: 3.6 }, SF),
    { scale: 3, precision: 'f32', optics: 'step3', ms: 'n/a: too slow to measure safely here (one would take about 2100 ms)', mpx: 3.6 }, Object.assign({ scale: 2, precision: 'f32', optics: 'step2', ms: 103, mpx: 1.6 }, { small: 2, big: 7, rounds: 6, by: 'bursts', reduced: true })];
  Object.assign(slow.costs.shadow, { small: 4, big: 16, rounds: 6, by: 'bursts', reduced: true }); Object.assign(slow.costs.bakeSlice, U);
  Object.assign(slow.costs.submits, { one: 250, two: 252, extraPct: 0.8 }, S3); Object.assign(slow.costs.substep, { reduced: false, by: 'bursts', rounds: 10 });
  slow.costs.sweep = [Object.assign({ scale: 3, iterations: 0, ms: 60, mpx: 3.6 }, { small: 3, big: 13, rounds: 5, by: 'bursts', reduced: true }), { scale: 3, iterations: 32, ms: 0.6, mpx: 3.6, small: 4, big: 16, rounds: 5, by: 'bursts', reduced: false }];
  slow.long.bursts = [Object.assign({ phase: 'owner', t: 0, used: 3, ms: 231 }, S3), { phase: 'owner', t: 300, used: 3, ms: 'n/a: too slow to measure safely here (one would take about 1800 ms)' }];
  var sUsual = M.summaryText(usual), sSlow = M.summaryText(slow), rSlow = M.costRows(slow.costs).map(function (x) { return x.join(' | '); }), rUsual = M.costRows(usual.costs).map(function (x) { return x.join(' | '); });
  check(sUsual === M.summaryText(sample(M)) && rUsual.join('\n') === M.costRows(sample(M).costs).map(function (x) { return x.join(' | '); }).join('\n') && sUsual.indexOf('Costs (bursts of 8 and 32 in one command buffer, 10 rounds, the median difference; ms each):') > 0,
    'rows measured by the usual sizes (a fast device): the summary and section 3\'s rows are word for word what page 5 wrote, which kept no sizes');
  var wantSlow = ['\nCosts (bursts sized to this device so that none holds the graphics over 0.8 s; the composite at 3x: 1 against 3 in one command buffer, 6 rounds, the median difference; ms each):',
    '  composite: 3x f32 step2 232.000 (1 against 3), 3x f16 step2 510.000 (single frames), 3x f32 step3 n/a: too slow to measure safely here (one would take about 2100 ms), 2x f32 step2 103.000 (2 against 7)',
    '  a bake slice 0.300, a caustic slice 0.400, the shadow map 0.200 (4 against 16)', 'in two 252.000: 0.8 % more (1 against 3)', '  synthetic sweep: 3x 0 60.000 (3 against 13), 3x 32 0.600;',
    'owner 0 min 231.000 ms (1 against 3), owner 5 min n/a: too slow to measure safely here (one would take about 1800 ms)', '(33000 points (24 against 96 substeps)'].filter(function (w) { return sSlow.indexOf(w.replace('(33000 points (', '33000 points (')) < 0; });
  check(wantSlow.length === 0 && rSlow.indexOf('composite 3x f32 step2 | 232.000 ms (1 against 3)') >= 0 && rSlow.indexOf('composite 3x f16 step2 | 510.000 ms (single frames)') >= 0 && rSlow.indexOf('a bake slice | 0.300 ms') >= 0 &&
        rSlow.indexOf('the shadow map | 0.200 ms (4 against 16)') >= 0 && rSlow.indexOf('one submit a frame / two | 250.000 ms / 252.000 ms: 0.8 % more (1 against 3)') >= 0 && sSlow.indexOf('Costs (bursts of 8 and 32') < 0 && /\nCosts \(bursts/.test(sSlow),
    'rows measured with smaller bursts (a slow phone): the summary\'s line says the bursts were sized to this device and names the composite\'s at 3x; each such row says its sizes after its number, a row by the usual sizes nothing; section 3\'s rows the same',
    wantSlow.join(' | ') + ' // ' + rSlow.slice(0, 3).join('; '));
  var allSingle = sample(M); allSingle.costs.composite = [Object.assign({ scale: 3, precision: 'f32', optics: 'step2', ms: 510, mpx: 3.6 }, SF)];
  var allNa = sample(M); allNa.costs.composite = [{ scale: 3, precision: 'f32', optics: 'step2', ms: 'n/a: too slow to measure safely here (one would take about 2000 ms)', mpx: 3.6 }];
  check(M.summaryText(allSingle).indexOf('\nCosts (bursts sized to this device so that none holds the graphics over 0.8 s; the composite at 3x: single frames, the median of 3; ms each):') > 0 &&
        M.summaryText(allNa).indexOf('\nCosts (bursts sized to this device so that none holds the graphics over 0.8 s; ms each):') > 0 && M.planSays(U) === '' && M.planSays({ ms: 1 }) === '' && M.planSays(S3) === '1 against 3' && M.planSays(SF) === 'single frames' &&
        M.slowSays(S3) === ' (slow here: 1 against 3)' && M.slowSays(SF) === ' (slow here: single frames)' && M.slowSays(U) === '' && M.tooSlowSays(2003.4) === 'too slow to measure safely here (one took 2003 ms)' && M.tooSlowSays(2000, false, '4 substeps') === 'too slow to measure safely here (4 substeps took 2000 ms)' &&
        M.verdicts(allNa).R1.ok === null && M.verdicts(allNa).R1.says === 'n/a: the composite at 3x was not measured: too slow to measure safely here (one would take about 2000 ms)' && M.verdicts(slowLeft0(M)).R9.says === 'n/a: one submit against two was not measured: too slow to measure safely here (one took 500 ms)',
    '... a composite at 3x by single frames, or too slow to measure, says so in that line (and R1 and R9 say "was not measured", not "failed"); the bar adds "' + M.slowSays(S3) + '" only for smaller bursts (control: the usual sizes add nothing)');
  // the rules on a slow phone's rows
  var vSlow = M.verdicts(slow), vUsual = M.verdicts(usual), bothSingle = sample(M);
  bothSingle.costs.composite = [Object.assign({ scale: 3, precision: 'f32', optics: 'step2', ms: 600, mpx: 3.6 }, SF), Object.assign({ scale: 3, precision: 'f16', optics: 'step2', ms: 450, mpx: 3.6 }, SF)];
  var vBoth = M.verdicts(bothSingle);
  check(vSlow.R1.ok === false && / \(measured by bursts of 1 against 3\)$/.test(vSlow.R1.says) && vBoth.R1.ok === false && / \(measured by single frames: a submit's fixed part is in it\)$/.test(vBoth.R1.says) &&
        vSlow.R2.ok === null && vSlow.R2.says === 'n/a: f32 was measured by bursts and f16 by single frames here (too slow for the same): not compared' && vBoth.R2.ok === true && /^f16 25 % faster than f32/.test(vBoth.R2.says) &&
        vSlow.R9.ok === true && /: the light gets its own command buffer \(measured by 1 against 3 frames in a row\)$/.test(vSlow.R9.says) &&
        JSON.stringify(vUsual) === JSON.stringify(M.verdicts(sample(M))),
    'the rules on a slow phone\'s rows: R1 says how it was measured; R2 is not judged when f32 and f16 were not measured the same way (both by single frames: judged); R9 names its sizes; rows by the usual sizes are judged word for word as page 5\'s (control)', [vSlow.R1.says, vSlow.R2.says, vSlow.R9.says].join(' | '));
  // R7: the graphics stopped during the long run's own burst (page 5's at t = 0 on a slow phone): "with the light off" would not help
  var lostBurst = sample(M); lostBurst.crash.lost = { at: '2026-12-01T15:00:00Z', during: 'in the long run, at minute 0 (your glass)', reason: 'unknown', message: 'GPU process ended', dropped: 'the long run\'s burst at minute 0' };
  var lostSeg = sample(M); lostSeg.crash.lost = Object.assign({}, lostBurst.crash.lost, { during: 'in the long run, at minute 12 (your glass)', dropped: 'the long run\'s segment and minute under way' });
  var v7b = M.verdicts(lostBurst).R7, v7s = M.verdicts(lostSeg).R7;
  check(v7b.ok === false && v7b.says === 'the graphics stopped by themselves in the long run, at minute 0 (your glass), while the page was timing the light (its burst every 5 minutes), not while the glass ran: that timing runs with the light off too, so turning the light off would not help. Send these results' &&
        !/repeat the run with the light off/.test(v7b.says) && v7s.ok === false && v7s.says === 'the graphics stopped by themselves in the long run, at minute 12 (your glass): repeat the run with the light off',
    'R7, the graphics stopped while the long run\'s burst was under way: it says so, and not "repeat the run with the light off" (page 5\'s advice there, wrong: the burst runs with the light off too); stopped while the glass ran, the advice is as it was (control)', v7b.says);
  // the live loop's guard, the wait after the graphics stopped, the thirty minutes' warning, the pass timers' composites
  var g = function (ms, o) { var x = M.liveGuard(ms, o); return x.queue + (x.off ? ' off' : ''); };
  check(g(200) === '2' && g(750) === '2' && g(751) === '1' && g(1500) === '1' && g(1501) === '1 off' && g(1501, { light: false }) === '1' && g(1501, { whole: true }) === '1' && g(null) === '2' && g(NaN) === '2' && g(900, { usual: 3 }) === '1' && g(100, { usual: 3 }) === '3' &&
        M.lightSlowSays(1620.4) === 'the light was switched off: one frame with it took 1620 ms, too slow to be safe; Real sand carries on',
    'the live loop\'s guard: two frames in flight as before up to 0.75 s a frame, one after a slower frame, and the light switched off after a frame with it over 1.5 s (not for a frame of sand alone, nor a whole first frame); a time not known changes nothing', [200, 751, 1501].map(function (x) { return x + ': ' + g(x); }).join(', '));
  var T0 = Date.UTC(2026, 11, 1, 15, 0, 0), lossText = function (iso) { return 'Light test (page 5) ...\n\n{"meta":{},"crash":{"lastRun":"none","lost":{"at":"' + iso + '","during":"during Costs"}}}'; };
  var keptLoss = [{ key: 'a', rec: { stamp: stamp5, opened: 'a', saved: new Date(T0 - 50000).toISOString(), text: lossText(new Date(T0 - 50000).toISOString()) } },
    { key: 'b', rec: { stamp: stamp6, opened: 'b', saved: new Date(T0 - 20000).toISOString(), text: lossText(new Date(T0 - 20000).toISOString()), copiedAt: 'x' } },
    { key: 'c', rec: { stamp: stamp6, opened: 'c', saved: new Date(T0 - 5000).toISOString(), text: 'Light test ...\n\n{"crash":{"lastRun":"none","lost":"none"}}' } }, { key: 'd', rec: 'garbage' },
    { key: 'e', rec: { stamp: stamp6, opened: 'e', saved: new Date(T0).toISOString(), text: lossText(new Date(T0 + 90000).toISOString()) } }];
  var lostAtT = M.lastLossAt(keptLoss, T0);
  check(lostAtT === T0 - 20000 && M.coolLeft(lostAtT, T0) === 40000 && M.coolLeft(lostAtT, T0 + 39999) === 1 && M.coolLeft(lostAtT, T0 + 40000) === 0 && M.coolLeft(null, T0) === 0 && M.coolLeft(T0 + 5000, T0) === 60000 &&
        M.lastLossAt([keptLoss[2], keptLoss[3]], T0) === null && M.lastLossAt([], T0) === null && M.lastLossAt([keptLoss[0]], T0) === T0 - 50000 && M.COOL_MS === 60000 &&
        M.coolSays(40000) === 'The graphics stopped a moment ago. To be safe, wait 40 s before you measure again.' && M.coolSays(300) === 'The graphics stopped a moment ago. To be safe, wait 1 s before you measure again.',
    'after the graphics stopped by themselves the next open\'s measures wait a minute, counted from the stop as the kept results tell it (the newest, whichever page kept it, copied or not; a time after now is not counted): 20 s ago leaves 40 s ("' + M.coolSays(40000) + '"); no stop kept, or one a minute old, no wait (control)', String(lostAtT - T0));
  var w200 = M.longWarnSays(200), w1200 = M.longWarnSays(1200);
  check(w200 === 'This device draws the light in 200 ms a frame (about 5 a second). The thirty minutes would measure a glass that cannot keep up. The parts with sand only are still worth having: tap Start anyway to run them, or tap Copy results at the top and send what you have.' &&
        /in 1200 ms a frame \(about 0\.8 a second\)/.test(w1200) && M.longWarnSays(100) === '' && M.longWarnSays(16) === '' && M.longWarnSays(NaN) === '' && M.LONG_WARN_MS === 100,
    'the thirty minutes on a slow device: a live frame with the light over 100 ms (under 10 a second) is said first, with what to do; at 100 ms or less, or not known, nothing (control)', w200);
  check(M.timerUnits(2) === 4 && M.timerUnits(200) === 4 && M.timerUnits(232) === 3 && M.timerUnits(401) === 1 && M.timerUnits(1400) === 1 && M.timerUnits(NaN) === 4,
    'the pass timers\' one command buffer holds 4 composites at 3x as before, or as many as fit 0.8 s (3 at 232 ms, 1 over 400 ms); a time not known, 4');
  // test.mjs is wired so (the smoke counts the command buffers on the page; here, that no burst goes round the rule)
  var slowWiring = function (src) {
    var out = [], code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
    if (/G\.burst\(/.test(code)) out.push('a burst of fixed sizes (G.burst)');
    if ((code.match(/safeBurst\((B|SW), /g) || []).length < 4) out.push('the composite, the slices, the grains, the sweep or the long burst not through safeBurst');
    if (!/unitMax: lim\.unitMax, burstMax: 2 \* lim\.budget/.test(code) || !/M\.burstPlan\(u, w, lim\.budget, /.test(code)) out.push('safeBurst not on measure.mjs\'s plan and the limits');
    // (the limits are measure.mjs's for every device but a software adapter, which is no phone's; a pretended device is held to them)
    if (!/const free = !!\(gpu && gpu\.info\.fallback\) && !pretend;\n  return \{ budget: free \? Infinity : M\.BURST_BUDGET_MS, unitMax: free \? Infinity : M\.UNIT_MAX_MS \};/.test(code)) out.push('the limits are not measure.mjs\'s for every adapter but a software one');
    if (!/const plan = M\.burstPlan\(t4 \/ 4, SB, LIM\.budget\);/.test(code)) out.push('the substep\'s bursts not sized by 4 substeps alone');
    if (!/plan = M\.burstPlan\(unit, B, LIM\.budget, M\.ROW_MS \/ 2\);/.test(code) || /frames\(frame(One|Two), B\.(small|big)\)/.test(code)) out.push('the frames submitted back to back not sized by one frame alone');
    if (!/k4 = M\.timerUnits\(unitAt3\(\), LIM\.budget\)/.test(code) || /for \(let i = 0; i < 4; i\+\+\) light\.bench\(w, /.test(code)) out.push('the pass timers\' composites not within the budget');
    if (!/if \(would > LIM\.unitMax\) \{ if \(first\) unit3 = would; throw tooSlow\(would, true\); \}/.test(code)) out.push('a 3x composite submitted without one at 2x first');
    if (!/if \(pace\.inflight >= liveQueue\(\) \|\| /.test(code) || /pace\.inflight >= QUEUE_DEFAULT/.test(code)) out.push('the live loop\'s queue not guarded');
    if (!/if \(ep === visEpoch && !document\.hidden\) liveSeen\(ms, row\.mode === 'light', whole\);/.test(code) || !/\n    visEpoch\+\+;\n/.test(code)) out.push('a frame done after the page was hidden counts for the guard');
    if (!/const COOL_MS = QUICK \? Math\.max\(0, \+Q\.get\('cool'\) \|\| 0\) \* 1000 : M\.COOL_MS;/.test(code) || !/if \(cooling\(\)\) return;/.test(code)) out.push('no wait after the graphics stopped');
    if (!/let pretend = null;/.test(code) || !/if \(QUICK\) Object\.assign\(window\.__light, \{[\s\S]*\n  pretend\(o\) \{/.test(src) || /pretend\(o\)[\s\S]*if \(QUICK\) Object\.assign\(window\.__light/.test(src)) out.push('the pretended device is not ?quick=1\'s alone');
    return out;
  };
  var asPage5Loop = TEST.replace('pace.inflight >= liveQueue()', 'pace.inflight >= QUEUE_DEFAULT'), asPage5Timers = TEST.replace('for (let i = 0; i < k4; i++) light.bench(w, ', 'for (let i = 0; i < 4; i++) light.bench(w, ');
  var asPage5Grains = TEST.replace("const r = await safeBurst(B, enc => grainsL.encode(enc, solver.count, look), 'light-test/grains', { onPlan: planSeen });", "const r = await G.burst(device, B, enc => grainsL.encode(enc, solver.count, look), 'light-test/grains');");
  var hiddenCounts = TEST.replace("if (ep === visEpoch && !document.hidden) liveSeen(", "liveSeen(");
  var freeAll = TEST.replace('const free = !!(gpu && gpu.info.fallback) && !pretend;', 'const free = !pretend;');
  var asPage5Slices = TEST.replace("const r = await safeBurst(B, (enc, i) => light.bench(enc, tg.tex, job,", "const r = await G.safeBurst(device, B, (enc, i) => light.bench(enc, tg.tex, job,");
  check(slowWiring(TEST).length === 0 && asPage5Loop !== TEST && slowWiring(asPage5Loop).join() === 'the live loop\'s queue not guarded' && asPage5Timers !== TEST && slowWiring(asPage5Timers).join() === 'the pass timers\' composites not within the budget' &&
        hiddenCounts !== TEST && slowWiring(hiddenCounts).join() === 'a frame done after the page was hidden counts for the guard' &&
        freeAll !== TEST && slowWiring(freeAll).join() === 'the limits are not measure.mjs\'s for every adapter but a software one' &&
        M.timerUnits(232, Infinity) === 4 && M.burstPlan(5000, M.BURST, Infinity).reduced === false &&
        asPage5Grains !== TEST && slowWiring(asPage5Grains)[0] === 'a burst of fixed sizes (G.burst)' && asPage5Slices !== TEST && slowWiring(asPage5Slices).join() === 'the composite, the slices, the grains, the sweep or the long burst not through safeBurst',
    'test.mjs sizes every burst through safeBurst and measure.mjs\'s plan (the substep\'s and the back-to-back frames\' by their own unit), puts no 3x composite on the GPU before one at 2x, keeps the pass timers within the budget, guards the live loop\'s queue (a frame done after the page was hidden, as behind a locked screen, is not counted) and waits after a stop; only a software adapter (no phone\'s: the smoke\'s) is left to the sizes asked for; the pretended device is ?quick=1\'s alone (controls: page 5\'s queue, its 4 composites, a burst of fixed sizes and limits lifted for every adapter are each caught)', slowWiring(TEST).join('; '));
  var slowLeft = sample(M); slowLeft.costs.composite[0].ms = 'n/a: too slow to measure safely here (one would take about 2000 ms)'; slowLeft.costs.submits = 'n/a: too slow to measure safely here (one would take about 2000 ms)';
  var slowAndBad = sample(M); slowAndBad.costs.composite[0].ms = 'n/a: too slow to measure safely here (one took 1800 ms)'; slowAndBad.costs.bakeSlice = { ms: 'n/a: mapAsync failed' };
  var lSlow = M.leftSays(M.missing(slowLeft), { failed: M.failedOf(slowLeft) }), lBoth = M.leftSays(M.missing(slowAndBad), { failed: M.failedOf(slowAndBad) });
  check(lSlow === 'Every field is filled; 2 measures were too slow to make safely on this device: see 3 Costs. They are in the results: carry on.' &&
        lBoth === 'Every field is filled; 1 measure failed: see 3 Costs. It is in the results: carry on. 1 measure was too slow to make safely on this device: see 3 Costs. It is in the results: carry on.' && M.leftSays(M.missing(oneFail), { failed: M.failedOf(oneFail) }) === l1,
    'section 7 says a measure too slow to make safely here apart from one that failed (it did not fail): "' + lSlow + '"; a failed one is said as before (control)', lBoth);
  check(HTML.indexOf('Bursts of each job (8 and 32, ten rounds; fewer on a slow phone, so that none holds the graphics for more than 0.8 s); then the app\'s panel') > 0 && HTML.indexOf('<p id="long-warn" class="warn"></p>') > 0 && HTML.indexOf('Bursts of 8 and 32 of each job, ten rounds;') < 0 &&
        /say\('long-warn', warn\); say\('b-long', 'Start anyway \(30 minutes\)'\);/.test(TEST),
    'section 3 says the bursts are fewer on a slow phone, and section 4 has the line for its warning, which the first tap of Start fills ("Start anyway (30 minutes)" then)');

  console.log('light-page: ' + (count - failures) + '/' + count + ' passed');
  if (failures) process.exitCode = 1;
})().catch(function (e) { console.log('FAIL  no exception  — ' + (e && e.stack || e)); console.log('light-page: ' + (count - failures) + '/' + (count + 1) + ' passed'); process.exitCode = 1; });
