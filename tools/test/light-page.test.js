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
 *  - the turning glass's pull-back is app.js applyBody's (its text is checked, so that a change
 *    there shows here), about 0.53 at 90 degrees and 0.47 under the hold on a phone; the lift;
 *    the Flip's ease; the sand's field in a turned glass is app-sand.mjs's upright field;
 *  - where the grains are drawn: into the sand texture by its cellToTexel, onto a canvas as the
 *    sand lab's grainLook draws them (an earlier version of this file had a sign wrong: control);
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
function sample(M) {
  var r = M.newResults();
  Object.assign(r.meta, { light: 'standin-1', lightKind: 'stand-in', sand: '11', sandExpected: '11', ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 26_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.1 Mobile/15E148 Safari/604.1',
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
    wakeLock: 'held', ended: 'done',
    totals: { sand: { minutes: 15, drawnPerS: 60, substepsPerS: 478, simReal: 0.99, skipped: 3, rafMedian: 16.7, heldShare: 0.01, guardTrips: 0 },
              light: { minutes: 15, drawnPerS: 58, substepsPerS: 470, simReal: 0.98, skipped: 9, rafMedian: 16.7, heldShare: 0.02, guardTrips: 0 } } });
  Object.assign(r.hdr, { answer: 'no', echo: { toneMapping: { mode: 'extended' } }, media: true, limitTried: true });
  Object.assign(r.probe, { w: 360, h: 780, regions: [{ name: 'sand', r: 200, g: 170, b: 120, n: 100 }], vs: { against: 'swiftshader (light standin-1)', worst: { name: 'sand', d: 1.5 }, mean: 0.7, n: 13 } });
  r.crash.lastRun = 'none';
  return r;
}

(async function () {
  var M = await import(path.join(ROOT, 'lab', 'light', 'measure.mjs'));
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
  check(M.LONG_QUICK.phases.every(function (p) { return p.s <= 10; }) && M.LONG_QUICK.seg * 2 <= M.LONG_QUICK.phases[0].s,
    '?quick=1 runs the same schedule in seconds, with both kinds of segment in each phase');

  /* ---- cold and warm ---- */
  var st = M.stampOf('1', 'standin-1', '11');
  var k1 = M.startKind(null, st), s1 = M.withStart(k1.next, k1.kind, 2500, 'a'), k2 = M.startKind(s1, st), s2 = M.withStart(k2.next, k2.kind, 700, 'b');
  var k3 = M.startKind(s2, M.stampOf('1', 'standin-1', '12')), k4 = M.startKind({ stamp: st, opens: 'x' }, st), k5 = M.startKind('garbage', st);
  check(k1.kind === 'cold' && k1.opens === 1 && k2.kind === 'warm' && k2.opens === 2 && s2.history.length === 2 && s2.history[0].kind === 'cold' && s2.history[1].firstFrameMs === 700 &&
        k3.kind === 'cold' && k3.opens === 1 && k3.next.history.length === 0 && k4.kind === 'warm' && k4.opens === 1 && k5.kind === 'cold',
    'cold on the first open of a build, warm after (opens counted, the starts kept); another sand build is another build (control); a record without a count starts it again',
    JSON.stringify([k1.kind, k2.kind, k3.kind, k4.opens, k5.kind]));
  var many = { stamp: st, opens: 9, history: [1, 2, 3, 4, 5, 6, 7].map(function (i) { return { kind: 'warm', firstFrameMs: i }; }) };
  check(M.withStart(M.startKind(many, st).next, 'warm', 8, 'z').history.length === 5, '... and keeps the last five starts');

  /* ---- the turning glass ---- */
  var APP = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  var RULE = ['var bw = c * lw + s * lh, bh = s * lw + c * lh;', 'kf = Math.min(1, window.innerWidth * 0.97 / bw, window.innerHeight * 0.97 / bh);',
    'if (w > 3) kfHold = kfMinimum(lw, lh);', 'kfHold += (1 - kfHold) * (1 - Math.exp(-dtMs / 250));', 'if (kfHold > 0.9999) kfHold = 1;',
    'return Math.min(1, window.innerWidth * 0.97 / dg, window.innerHeight * 0.97 / dg);'];
  var ruleIn = function (src) { return RULE.filter(function (l) { return src.indexOf(l) < 0; }); };
  check(ruleIn(APP).length === 0, 'app.js applyBody still pulls back by the rule measure.mjs transcribes (kf, the hold, its 250 ms)', ruleIn(APP).join(' | '));
  check(ruleIn(APP.replace('window.innerWidth * 0.97 / bw', 'window.innerWidth * 0.98 / bw')).length === 1, '... and a changed rule there would be found (control)');
  var kf90 = M.kfAt(Math.PI / 2, 377, 724, 393, 852), kmin = M.kfMinimum(377, 724, 393, 852);
  var hold = kmin, hs = [];
  for (var hi = 0; hi < 150; hi++) { hold = M.kfHoldStep(hold, 1, 1000 / 60, 377, 724, 393, 852); hs.push(hold); }
  check(M.kfAt(0, 377, 724, 393, 852) === 1 && near(kf90, 0.53, 0.01) && near(kmin, 0.47, 0.01) && M.kfHoldStep(1, 4, 16, 377, 724, 393, 852) === kmin &&
        near(hs[14], 1 - (1 - kmin) * Math.exp(-15 * (1000 / 60) / 250), 1e-9) && hs[119] < 1 && hs[149] === 1 && M.kfAt(Math.PI / 2, 300, 300, 1280, 800) === 1,
    'the pull-back on a phone (a 377 x 724 box on 393 x 852): about 0.53 at 90 degrees, 0.47 held while it spins, let go over 250 ms (1 again after about 2.15 s); on a PC window it stays 1',
    JSON.stringify({ kf90: kf90.toFixed(3), hold: kmin.toFixed(3) }));
  var P = function (th, kf) { return M.poseFor({ theta: th, kf: kf, s0: 1.6, cx: 196, cy: 400, h: 240, w: 110 }); };
  var p0 = P(0, 1), p90 = P(Math.PI / 2, 0.53), p180 = P(Math.PI, 1), tm = Math.atan2(110, 240), pm = P(tm, 0.9), lifts = [];
  for (var li = 0; li <= 180; li++) lifts.push(P(li * Math.PI / 180, 1).glass.y);
  check(p0.glass.y === 0 && near(p180.glass.y, 0, 1e-9) && near(p90.glass.y, 0.02 * 240, 1e-9) && near(pm.glass.y, Math.hypot(240, 110) - 240 + 0.02 * 240 * Math.pow(Math.sin(tm), 2), 1e-9) &&
        Math.max.apply(null, lifts) < pm.glass.y + 0.2 && near(p90.camera.s, 1.6 * 0.53, 1e-12) && p90.glass.k === 1 && p90.camera.cx === 196,
    'the pose: on the table at rest and upside down; lifted most where the turned box reaches lowest (about 25 degrees: its corner, 24 cells), at 90 degrees by the 2 % hand lift alone; the camera pulled back about the glass, which keeps its size',
    JSON.stringify({ at90: p90.glass.y, most: pm.glass.y.toFixed(2) }));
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
  check(v.R1.ok === true && v.R2.ok === true && v.R3.ok === true && v.R4.ok === false && v.R6.ok === true && v.R7.ok === true && v.R8.ok === true && v.R9.ok === true && v.R10.ok === true && /stand-in/.test(v.R1.says) &&
        w2.R1.ok === false && w2.R2.ok === false && w2.R3.ok === false && w2.R4.ok === false && w2.R6.ok === false && w2.R7.ok === false && w2.R8.ok === false && w2.R9.ok === false && w2.R10.ok === false,
    'the rules at their limits: R1 1.5 ms passes and 1.8 fails; R2 f16 20 % faster passes, 11 % fails; R3 a trip with the light fails; R4 "not sure" is no; R7 a run that stopped; R8 a cold 0.9 s passes, a warm 1.1 s fails; R9 1.4 % passes, 3.5 % fails; R10 0.6 ms fails',
    JSON.stringify({ R2: w2.R2.says, R8: w2.R8.says }));
  var none = M.verdicts(M.newResults());
  check(['R1', 'R2', 'R3', 'R4', 'R5', 'R8', 'R9', 'R10'].every(function (k) { return none[k].ok === null; }), '... and with nothing measured each says so instead of judging (control)');

  var txt = M.summaryText(full), engine = sample(M); engine.meta.lightKind = 'engine'; engine.meta.light = 'light-1';
  var want = ['the largest difference 1.5 (of 255) at sand', 'Opened in a Safari tab; the owner is asked for both', 'the stand-in composite', 'Real sand build 11', 'Real sand would run here', 'Start (cold: the first open of this build)',
    'stayed on screen', 'Rhythm at rest: 16.67 ms between frames', 'Costs (bursts of 8 and 32', '3x f32 step2 1.500', 'in one submit', 'The long run (done)', 'sand + light:', 'Brighter than white: "no"',
    'Same picture (360 x 780)', 'R1:', 'R10:', 'Every field is filled.'];
  var lacking = want.filter(function (w) { return txt.indexOf(w) < 0; });
  check(lacking.length === 0, 'the summary says it in plain words: where it was opened, each section\'s numbers, the rules, every field filled', lacking.join(' | '));
  var home = sample(M); home.meta.where = 'Home Screen'; home.meta.standalone = true;
  check(/from the Home Screen/.test(M.summaryText(home)) && !/stand-in/.test(M.summaryText(engine)) && /The last run stopped at minute 7 \(owner, light\)/.test(M.summaryText(v2)) &&
        /Not filled: \d+ \(/.test(M.summaryText(gap)) && /this page was written for build 12/.test(M.summaryText(Object.assign(sample(M), { meta: Object.assign(sample(M).meta, { sandExpected: '12' }) }))),
    '... from the Home Screen; no stand-in wording for the engine (control); a run that stopped; the fields not filled; another Real sand build than the page\'s');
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

  console.log('light-page: ' + (count - failures) + '/' + count + ' passed');
  if (failures) process.exitCode = 1;
})().catch(function (e) { console.log('FAIL  no exception  — ' + (e && e.stack || e)); console.log('light-page: ' + (count - failures) + '/' + (count + 1) + ' passed'); process.exitCode = 1; });
