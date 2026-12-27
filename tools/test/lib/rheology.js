/*
 * How the GPU sand answers a field: the scenarios and the measures of the realsand-rheology suite.
 *
 * The suite asks what a person does to a glass (leans it, tilts it slowly, turns it over, pushes
 * it) and measures what dry sand is known by: that it holds up to a static angle and, once it
 * lets go, runs to a dynamic one a few degrees lower; that it fails as a surface avalanche over a
 * bed that stays put; that it starts at once and stops dead; that its free surface ends at repose
 * to gravity however the glass is held. Everything is in simulated time, from the points' places
 * and velocities, so the same code measures the engine on a graphics chip, in software, or a
 * model of it.
 *
 * An engine here is an object with (all async but info):
 *   info       { G: gravity, cells/s^2; HBc: a bulb's height, cells; glass: buildGlass's }
 *   restore()  the settled bed put back, the clock at 0, the glass upright and at rest
 *   input(o)   the field from now (the lab's setInput: gravity [x, y] in g on the screen, y down,
 *              accel, gravitySpin (rad/s), neck: 'shut', gate, rate: 'crowd': auto Hz as the app's)
 *   flip()     the lab's Flip (a half turn over 1.2 s)
 *   advance(s) s simulated seconds
 *   sample()   { n, x, y (cells from the neck, y up), vx, vy (cells/s), gravity [x, y] (cells/s^2,
 *              the grid's frame), time, hz, stepped, dispatched, above, below, moving }
 *
 * Speeds are stated against vRef = sqrt(G x HBc), a free fall's scale over a bulb, and times also
 * against tRef = sqrt(HBc / G), so that sands under different gravities can be read side by side.
 */
'use strict';
const M = require('./sand-measures.js');

const DEG = Math.PI / 180;
/** A point moves when its mean velocity between two samples is over this share of vRef (5.6 cells/s under the classic sand's gravity). */
const V_SMALL = 0.01;
/** A bulb moves when this share of its points do; it is at rest when fewer than REST_SHARE do, for REST_HOLD s. */
const MOVE_SHARE = 0.01, REST_SHARE = 0.005, REST_HOLD = 0.3;
/** The surface's slope is fitted over windows this many cells wide. */
const WINDOW = 10;
/** A surface bin is free (not sand lying against the glass above it) when its top is this far inside the glass. */
const FREE_DIST = 1.5;
/** Where the surface rose or fell by more than this (cells), the sand was reshaped (an avalanche ran or came to rest there). */
const RESHAPED = 0.75;

/** The floats of a base64 text (little-endian). */
function floats(text) { return new Float32Array(new Uint8Array(Buffer.from(text, 'base64')).buffer); }

/** A sample of the lab's (window.__lab.sample()) with its points as arrays (one that has them already is returned as it is). */
function decode(s) {
  if (s.x) return s;
  const f = floats(s.data), n = s.n, x = new Float32Array(n), y = new Float32Array(n), vx = new Float32Array(n), vy = new Float32Array(n);
  for (let i = 0; i < n; i++) { x[i] = f[4 * i]; y[i] = f[4 * i + 1]; vx[i] = f[4 * i + 2]; vy[i] = f[4 * i + 3]; }
  return Object.assign({}, s, { data: undefined, x, y, vx, vy });
}

/** The points of each bulb: [above the counting line, on it or below]. */
function bulbs(s) {
  const top = [], low = [];
  for (let i = 0; i < s.n; i++) (s.y[i] > 0 ? top : low).push(i);
  return [top, low];
}

/**
 * One bulb's points (idx) in a sample s against the sample before it, sp, and the reference
 * sample s0: the share that moves, the mean and the 99th percentile of the speeds, the share that
 * has moved more than a cell since s0 and the mean way gone, and the centre. A point moves when its
 * mean velocity since the sample before (its way over the time between the two) is over vSmall:
 * a point that only jitters in place (the solver's own noise on a bed at rest, the queue on a shut
 * neck: up to 10 cells/s from one substep to the next, and no way made) does not.
 */
function bulbStats(s, sp0, s0, idx, vSmall) {
  const n = idx.length, sp = new Float64Array(n), dt = s.time - sp0.time;
  let mv = 0, sum = 0, far = 0, way = 0, cx = 0, cy = 0;
  for (let k = 0; k < n; k++) {
    const i = idx[k], v = Math.hypot(s.vx[i], s.vy[i]), d = Math.hypot(s.x[i] - s0.x[i], s.y[i] - s0.y[i]);
    sp[k] = v; sum += v;
    if (dt > 0 && Math.hypot(s.x[i] - sp0.x[i], s.y[i] - sp0.y[i]) > vSmall * dt) mv++;
    if (d > 1) far++; way += d; cx += s.x[i]; cy += s.y[i];
  }
  sp.sort();
  return { n, moving: n ? mv / n : 0, mean: n ? sum / n : 0, p99: n ? sp[Math.min(n - 1, Math.floor(0.99 * n))] : 0, moved: n ? far / n : 0, way: n ? way / n : 0, com: n ? [cx / n, cy / n] : [0, 0] };
}

/** "Up" on the grid (x right, y up) against a field's gravity (cells/s^2, the grid's frame). */
function upOf(g) { const m = Math.hypot(g[0], g[1]) || 1; return [-g[0] / m, -g[1] / m]; }

/**
 * A bulb's free surface in the frame of `up`: per 1-cell bin across it, the second-highest point
 * (one grain in the air is no surface), for the bins of 3 points and more whose top lies clear of
 * the glass (sand lying against the glass above it has no free surface there). Returns the bins in
 * order across the frame: [{ a: place across, b: height, free }], with the bins that touch the
 * glass marked free: false. glass: buildGlass's; sampleField: glass.mjs's.
 */
function surface(s, idx, up, glass, sampleField) {
  const ac = [up[1], -up[0]], bins = new Map();
  for (const i of idx) {
    const a = s.x[i] * ac[0] + s.y[i] * ac[1], b = s.x[i] * up[0] + s.y[i] * up[1], k = Math.floor(a);
    let e = bins.get(k); if (!e) bins.set(k, e = { n: 0, top: -Infinity, top2: -Infinity, i2: -1, i1: -1 });
    e.n++;
    if (b > e.top) { e.top2 = e.top; e.i2 = e.i1; e.top = b; e.i1 = i; } else if (b > e.top2) { e.top2 = b; e.i2 = i; }
  }
  const out = [];
  for (const [k, e] of bins) {
    if (e.n < 3) continue;
    const i = e.i2 >= 0 ? e.i2 : e.i1;
    // a cell and a half further up: still inside the glass?
    const px = s.x[i] + FREE_DIST * up[0] + glass.cx, py = s.y[i] + FREE_DIST * up[1] + glass.cy;
    out.push({ a: k + 0.5, b: e.top2 > -Infinity ? e.top2 : e.top, free: sampleField(glass, px, py)[2] > 0.3 });
  }
  return out.sort((p, q) => p.a - q.a);
}

/** The slope (degrees, signed: + rising with a) of a line fitted to points [{ a, b }]. */
function slopeOf(pts) {
  const m = pts.length; if (m < 3) return NaN;
  let ma = 0, mb = 0; for (const p of pts) { ma += p.a; mb += p.b; } ma /= m; mb /= m;
  let num = 0, den = 0; for (const p of pts) { num += (p.a - ma) * (p.b - mb); den += (p.a - ma) * (p.a - ma); }
  return den > 0 ? Math.atan(num / den) / DEG : NaN;
}

/** The surface's slopes over every window of WINDOW cells of free bins next to one another: [{ a: its middle, deg }]. */
function windows(surf, width = WINDOW) {
  const out = [];
  for (let i = 0; i < surf.length; i++) {
    if (!surf[i].free) continue;
    const w = [];
    for (let j = i; j < surf.length && surf[j].free && surf[j].a - surf[i].a < width && (j === i || surf[j].a - surf[j - 1].a < 1.5); j++) w.push(surf[j]);
    if (w.length >= width - 1) out.push({ a: (w[0].a + w[w.length - 1].a) / 2, deg: slopeOf(w) });
  }
  return out;
}

/**
 * A bulb's surface at rest against gravity: steepest, the steepest window's angle (what the sand
 * stands at, at most); face, the median angle of the windows over the stretch that was reshaped
 * since s0 (where an avalanche ran and came to rest: the angle it stopped at; NaN when nothing
 * was reshaped); reshaped, the share of the surface's bins that were; width, the free surface's
 * bins.
 */
function repose(s, s0, idx, glass, sampleField) {
  const up = upOf(s.gravity), now = surface(s, idx, up, glass, sampleField), then = surface(s0, idx, up, glass, sampleField);
  const was = new Map(then.map(p => [p.a, p.b]));
  let changed = 0, free = 0;
  for (const p of now) {
    if (!p.free) continue;
    free++;
    p.d = was.has(p.a) ? p.b - was.get(p.a) : Infinity;
    if (Math.abs(p.d) > RESHAPED) changed++;
  }
  const win = windows(now), ch = new Map(now.map(p => [p.a, p.free && Math.abs(p.d) > RESHAPED]));
  let steepest = 0;
  const faces = [];
  for (const w of win) {
    const d = Math.abs(w.deg);
    if (d > steepest) steepest = d;
    let c = 0, m = 0;
    for (let a = Math.ceil(w.a - WINDOW / 2); a < w.a + WINDOW / 2; a++) { if (ch.has(a + 0.5)) { m++; if (ch.get(a + 0.5)) c++; } }
    if (m && c >= 0.8 * m) faces.push(d);
  }
  return { steepest: win.length ? steepest : NaN, face: faces.length >= 3 ? M.median(faces) : NaN, reshaped: free ? changed / free : 0, width: free };
}

/**
 * A bulb's bed as it lies (the heap under a stream, the crater over a neck), against gravity: the
 * median angle of the surface's windows either side of the glass's axis (left, right: the two
 * flanks; NaN for a flank of under 3 windows), their mean, and the steepest window.
 */
function flanks(s, idx, glass, sampleField) {
  const up = upOf(s.gravity), win = windows(surface(s, idx, up, glass, sampleField));
  const L = win.filter(w => w.a < -1).map(w => Math.abs(w.deg)), Rr = win.filter(w => w.a > 1).map(w => Math.abs(w.deg));
  const left = L.length >= 3 ? M.median(L) : NaN, right = Rr.length >= 3 ? M.median(Rr) : NaN, both = [left, right].filter(v => v === v);
  return { left, right, mean: both.length ? both.reduce((a, b) => a + b, 0) / both.length : NaN, steepest: win.length ? Math.max(...win.map(w => Math.abs(w.deg))) : NaN };
}

/**
 * Where a bulb's points lay in their bed at s0 (the glass upright): each point's depth under its
 * column's surface as a share of the column's depth (0 at the surface, 1 at the glass under it;
 * NaN in a column of under 6 points or under a cell deep).
 */
function depthShares(s0, idx) {
  const p = new Array(2 * idx.length);
  for (let k = 0; k < idx.length; k++) { p[2 * k] = s0.x[idx[k]]; p[2 * k + 1] = s0.y[idx[k]]; }
  return M.depths(M.profile(p, [0, 1], 2)).rel;
}

/** Of a bulb's points that lay in the top quarter of their bed's depth at s0, and of those in its lower half, the share that has moved more than a cell. */
function byDepth(s, s0, idx, rel) {
  let nt = 0, mt = 0, nl = 0, ml = 0;
  for (let k = 0; k < idx.length; k++) {
    const i = idx[k], r = rel[k];
    if (!(r === r)) continue;
    const far = Math.hypot(s.x[i] - s0.x[i], s.y[i] - s0.y[i]) > 1;
    if (r < 0.25) { nt++; if (far) mt++; } else if (r >= 0.5) { nl++; if (far) ml++; }
  }
  return { top: nt ? mt / nt : NaN, lower: nl ? ml / nl : NaN };
}

/** How far a bulb's surface moved between two samples in the frame of the later one's gravity: the largest and the mean change of height over its free bins (cells), and its centre's way. */
function creep(s1, s2, idx, glass, sampleField) {
  const up = upOf(s2.gravity), a = surface(s1, idx, up, glass, sampleField), b = surface(s2, idx, up, glass, sampleField);
  const was = new Map(a.map(p => [p.a, p.b]));
  let max = 0, sum = 0, n = 0;
  for (const p of b) {
    if (!p.free || !was.has(p.a)) continue;
    const d = Math.abs(p.b - was.get(p.a));
    if (d > max) max = d; sum += d; n++;
  }
  let cx = 0, cy = 0;
  for (const i of idx) { cx += s2.x[i] - s1.x[i]; cy += s2.y[i] - s1.y[i]; }
  return { max, mean: n ? sum / n : 0, com: idx.length ? Math.hypot(cx, cy) / idx.length : 0 };
}

/**
 * The scenarios, each from the settled half-run glass with its neck shut. A scenario gives the
 * field as a list of stages { input, flip, s: how long it is held (s), until: 'rest' } and how it
 * is sampled. lean n: gravity leaned n degrees at once and held; tilt: leaned at 5 degrees a
 * second to 45 and held; flip: the lab's half turn; push: 1 g to the side for 0.1 s; rest: left alone.
 */
function scenarios() {
  const g = a => [Math.sin(a * DEG), Math.cos(a * DEG)], shut = o => Object.assign({ mode: 'manual', neck: 'shut', gate: false, rate: 'crowd' }, o);
  const list = [{ id: 'rest', title: 'left upright', stages: [{ input: shut({ gravity: g(0) }), s: 1, watch: true }], max: 0, after: 0 }];
  for (const a of [10, 20, 30, 45, 60, 90]) list.push({ id: 'lean' + a, title: 'leaned ' + a + ' degrees at once', lean: a, stages: [{ input: shut({ gravity: g(a) }), until: 'rest' }] });
  list.push({ id: 'tilt', title: 'tilted at 5 degrees a second to 45', lean: 45, tilt: 5,
    stages: [{ input: shut({ gravity: g(0), gravitySpin: -5 * DEG }), s: 9, watch: true }, { input: shut({ gravity: g(45) }), until: 'rest' }] });
  list.push({ id: 'flip', title: 'turned over (a half turn in 1.2 s)', stages: [{ input: shut({ gravity: g(0) }), flip: true, s: 1.2, watch: true }, { until: 'rest' }] });
  list.push({ id: 'push', title: 'pushed sideways, 1 g for 0.1 s', stages: [{ input: shut({ gravity: g(0), accel: [1, 0] }), s: 0.1, watch: true }, { input: shut({ gravity: g(0) }), until: 'rest' }] });
  return list;
}

/**
 * Run one scenario on an engine and measure it. o: { max: the longest wait for rest after the
 * last change of the field (s, default 4), after: how long the bed is watched once at rest (s,
 * default 3), fine: the time from each change of the field sampled at 1/60 s, a display frame (s, default 0.25),
 * coarse: the sampling after that (s, default 0.1), log }. Returns
 *   { id, title, G, vRef, tRef, bulbs: [top, lower] each { n, first, firstTr, rest, restTr, held,
 *     peakMean, peakP99, moved, way, movedTop, movedLower, steepest, face, reshaped, stood,
 *     creep: { max, mean, com } }, above0, above1, steps, dispatches, hzMax, simSeconds, series }
 * first: s from the field's (last) change to the first sample in which 1 % of the bulb's points
 * move (null: never); rest: s from that change until under 0.5 % move, and stay so for 0.3 s (null:
 * not within max); held: it never moved; firstTr, restTr: the same in tRef; peakMean, peakP99: the
 * bulb's mean and 99th-percentile speed at their highest, in vRef; moved: the share of its points
 * more than a cell from where they lay, at rest; movedTop, movedLower: the same of the top quarter
 * and the lower half of the bed's depth; steepest, face, reshaped: repose(); stood: the steepest
 * the surface was seen at while watched (a slow tilt: the static angle); creep: over `after`
 * seconds past rest (or past max).
 * For a scenario whose field changes more than once (tilt, flip, push), first is from the first
 * change and rest from the last.
 */
async function run(engine, sc, o = {}) {
  const info = engine.info, G = info.G, HBc = info.HBc, vRef = Math.sqrt(G * HBc), tRef = Math.sqrt(HBc / G), vSmall = V_SMALL * vRef;
  const max = o.max ?? sc.max ?? 4, after = o.after ?? sc.after ?? 3, fine = o.fine ?? 0.25, coarse = o.coarse ?? 0.1;
  const glass = info.glass, sampleField = info.sampleField, log = o.log || (() => {});
  await engine.restore();
  const s0 = decode(await engine.sample()), idx = bulbs(s0), rel = idx.map(ix => depthShares(s0, ix));
  const B = idx.map(ix => ({ n: ix.length, first: null, rest: null, peakMean: 0, peakP99: 0, stood: 0, quiet: 0, last: null }));
  const series = [];
  let t = 0, tFirst0 = null, tLast = 0, sLast = s0, cost0 = null;
  const take = async (stage, tStage) => {
    const s = decode(await engine.sample());
    if (cost0 === null) cost0 = { stepped: s0.stepped, dispatched: s0.dispatched };
    const row = { t, hz: s.hz, b: [] };
    for (let b = 0; b < 2; b++) {
      const st = bulbStats(s, sLast, s0, idx[b], vSmall), R = B[b];
      if (R.first === null && st.moving >= MOVE_SHARE) R.first = t - tFirst0;
      R.peakMean = Math.max(R.peakMean, st.mean / vRef); R.peakP99 = Math.max(R.peakP99, st.p99 / vRef);
      R.last = st;
      if (stage.watch && idx[b].length > 50) { const rp = repose(s, s0, idx[b], glass, sampleField); if (rp.steepest > R.stood) R.stood = rp.steepest; row.b.push({ moving: st.moving, mean: st.mean / vRef, moved: st.moved, steepest: rp.steepest }); }
      else row.b.push({ moving: st.moving, mean: st.mean / vRef, moved: st.moved });
    }
    series.push(row);
    sLast = s;
    return s;
  };
  let hzMax = 0;
  for (let k = 0; k < sc.stages.length; k++) {
    const stage = sc.stages[k], lastStage = k === sc.stages.length - 1;
    if (stage.input) await engine.input(stage.input);
    if (stage.flip) await engine.flip();
    if (tFirst0 === null) tFirst0 = t;
    tLast = t;
    const t0 = t;
    const end = stage.until === 'rest' ? t0 + max : t0 + stage.s;
    for (const R of B) { R.quiet = 0; if (lastStage) R.rest = null; }
    while (t < end - 1e-9) {
      const dt = Math.min(end - t, t - t0 < fine - 1e-9 ? 1 / 60 : coarse);
      await engine.advance(dt); t += dt;
      const s = await take(stage, t - t0);
      hzMax = Math.max(hzMax, s.hz);
      if (stage.until === 'rest') {
        let all = true;
        for (let b = 0; b < 2; b++) {
          const R = B[b];
          if (R.last.moving < REST_SHARE) { if (R.quiet === 0) R.quietAt = t - dt; R.quiet += dt; } else { R.quiet = 0; R.rest = null; }
          if (R.quiet >= REST_HOLD - 1e-9 && R.rest === null) R.rest = Math.max(0, R.quietAt - tLast);
          if (R.rest === null) all = false;
        }
        // (at rest only once the field's change has had the time to show: a bed that never moves rests at 0)
        if (all && t - t0 >= fine) break;
      }
    }
  }
  const sRest = sLast, tEnd = t;
  const out = { id: sc.id, title: sc.title, G, vRef, tRef, bulbs: [], above0: s0.above ?? idx[0].length, series };
  for (let b = 0; b < 2; b++) {
    const R = B[b], rp = idx[b].length > 50 ? repose(sRest, s0, idx[b], glass, sampleField) : { steepest: NaN, face: NaN, reshaped: 0 }, dp = byDepth(sRest, s0, idx[b], rel[b]);
    out.bulbs.push({ n: R.n, first: R.first, firstTr: R.first === null ? null : R.first / tRef, rest: R.rest, restTr: R.rest === null ? null : R.rest / tRef, held: R.first === null,
      peakMean: R.peakMean, peakP99: R.peakP99, moved: R.last.moved, way: R.last.way, movedTop: dp.top, movedLower: dp.lower,
      steepest: rp.steepest, face: rp.face, reshaped: rp.reshaped, stood: Math.max(R.stood, rp.steepest || 0) });
  }
  // the bed once at rest (or once it was given up on): how far it goes on moving
  if (after > 0) {
    await engine.advance(after); t += after;
    const s2 = decode(await engine.sample());
    hzMax = Math.max(hzMax, s2.hz);
    for (let b = 0; b < 2; b++) out.bulbs[b].creep = idx[b].length > 50 ? creep(sRest, s2, idx[b], glass, sampleField) : { max: 0, mean: 0, com: 0 };
    sLast = s2;
  }
  const [top1] = bulbs(sLast);
  out.above1 = top1.length; out.above0 = idx[0].length;
  out.steps = sLast.stepped - cost0.stepped; out.dispatches = sLast.dispatched - cost0.dispatched; out.hzMax = hzMax; out.simSeconds = t; out.restAt = tEnd;
  out.movingTally = sLast.moving;
  log(line(out));
  return out;
}

const f1 = v => (typeof v === 'number' && isFinite(v) ? v.toFixed(1) : '-');
const f2 = v => (typeof v === 'number' && isFinite(v) ? v.toFixed(2) : '-');
const f3 = v => (typeof v === 'number' && isFinite(v) ? v.toFixed(3) : '-');
const pc = v => (typeof v === 'number' && isFinite(v) ? Math.round(100 * v) + '%' : '-');

/** One bulb's measures in a line. */
function bulbLine(name, b) {
  return name + ': first ' + (b.first === null ? 'never' : f3(b.first) + ' s') + ', rest ' + (b.held ? 'held' : b.rest === null ? 'not reached' : f2(b.rest) + ' s') +
    ', peak ' + f3(b.peakMean) + ' / ' + f3(b.peakP99) + ' vRef, moved ' + pc(b.moved) + ' (top ' + pc(b.movedTop) + ', lower ' + pc(b.movedLower) + '), surface ' + f1(b.steepest) +
    ' steepest, ' + f1(b.face) + ' face, stood ' + f1(b.stood) + (b.creep ? ', then ' + f2(b.creep.max) + ' / ' + f2(b.creep.com) + ' cells' : '');
}
/** A scenario's measures in a few lines. */
function line(r) {
  return '  ' + r.id.padEnd(7) + bulbLine('top  ', r.bulbs[0]) + '\n         ' + bulbLine('lower', r.bulbs[1]) +
    '\n         above ' + r.above0 + ' -> ' + r.above1 + '; ' + r.steps + ' substeps, ' + r.dispatches + ' dispatches in ' + f2(r.simSeconds) + ' s (' + Math.round(r.dispatches / r.simSeconds) + ' a second), ' + r.hzMax + ' Hz at most';
}

module.exports = { V_SMALL, MOVE_SHARE, REST_SHARE, REST_HOLD, WINDOW, DEG, floats, decode, bulbs, bulbStats, upOf, surface, slopeOf, windows, repose, flanks, depthShares, byDepth, creep, scenarios, run, line, bulbLine, f1, f2, f3, pc };
