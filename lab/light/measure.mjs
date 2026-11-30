/*
 * Hourglass light test page: its arithmetic. Pure functions (no page, no GPU), so that the page
 * (test.mjs) and a Node test (tools/test/light-page.test.js) run the same code:
 *  - the display's rhythm (the time between animation frames: 60, 120 or 30 a second);
 *  - the costs by a burst, as the sand lab measures them (lab/sand/timer.mjs burstCost: the median
 *    of a big burst less the median of a small one, over the difference, which removes a submit's
 *    fixed latency), and what the synthetic sweep says (pixel- or arithmetic-bound);
 *  - the heat guard's count (realsand/modes.mjs: slower than 0.6 of real time for 20 s in a row);
 *  - the long run's schedule (sand only and sand with the light by turns, a Flip and a burst due);
 *  - the first open of a build (cold) against a later one (warm);
 *  - the turning glass's camera until the engine's pose.js comes (app.js applyBody's pull-back),
 *    the sand's field in a turning glass, and where the grains are drawn;
 *  - the probe scene's region means;
 *  - the results: every field, the rules' verdicts (plan B.7 R1-R10), the plain-words summary.
 *
 * Part of the Hourglass project. License: GPL-3.0-or-later.
 */
import { median, burstCost } from '../sand/timer.mjs';
import { MODES } from '../../realsand/modes.mjs';
export { median, burstCost };

/** The page's own stamp: with the light's and Real sand's, it tells the first open of a build. */
export const PAGE_BUILD = '1';

/* ---------------------------------------------------------------------------------------- *
 *  Numbers
 * ---------------------------------------------------------------------------------------- */
const fin = v => typeof v === 'number' && Number.isFinite(v);
/** The p-th percentile (nearest rank) of the finite numbers of a list; NaN for none. */
export function percentile(a, p) {
  const s = a.filter(fin).sort((x, y) => x - y);
  if (!s.length) return NaN;
  return s[Math.min(s.length - 1, Math.max(0, Math.ceil(p / 100 * s.length) - 1))];
}
/** The times between successive stamps. */
export function intervalsOf(stamps) {
  const d = [];
  for (let i = 1; i < stamps.length; i++) d.push(stamps[i] - stamps[i - 1]);
  return d;
}

/* ---------------------------------------------------------------------------------------- *
 *  The display's rhythm
 * ---------------------------------------------------------------------------------------- */
/**
 * The cadences the page names, by the median time between animation frames (ms). 30 a second
 * is what Low Power Mode gives a page on an iPhone (plan B.3): only suspected, since a display
 * could run so for another reason.
 */
export const CADENCES = Object.freeze([
  Object.freeze({ kind: '120', lo: 7.4, hi: 9.6 }),
  Object.freeze({ kind: '60', lo: 15.0, hi: 18.5 }),
  Object.freeze({ kind: '30', lo: 30.0, hi: 37.0 })
]);
/** The rhythm of a list of intervals (ms): { n, median, p95, hz, kind ('120' | '60' | '30' | 'other'), lowPower }. */
export function cadence(intervals) {
  const d = intervals.filter(v => fin(v) && v > 0);
  const med = median(d), p95 = percentile(d, 95);
  const c = fin(med) ? CADENCES.find(k => med >= k.lo && med <= k.hi) : null;
  return { n: d.length, median: med, p95, hz: fin(med) && med > 0 ? 1000 / med : NaN, kind: c ? c.kind : 'other', lowPower: !!c && c.kind === '30' };
}

/* ---------------------------------------------------------------------------------------- *
 *  Costs by a burst
 * ---------------------------------------------------------------------------------------- */
/** The sand lab's bursts for the composite and the slices (plan B.8 Brief B 3): 8 against 32 in one command buffer, 10 rounds. */
export const BURST = Object.freeze({ small: 8, big: 32, rounds: 10 });
/**
 * The synthetic sweep's bursts: 4 against 16, 5 rounds. A pass of 512 loop iterations at 3x is
 * tens of ms on a phone, so the sand lab's 8 against 32, 10 rounds would take the sweep alone
 * near half a minute; Costs is meant to take about a minute.
 */
export const SWEEP_BURST = Object.freeze({ small: 4, big: 16, rounds: 5 });
/** Real sand's substep, as the sand lab times it (lab/sand/main.mjs burst): 24 against 96 substeps, 10 rounds. */
export const SUBSTEP_BURST = Object.freeze({ small: 24, big: 96, rounds: 10 });
/**
 * A burst's result from the times (ms, submit to done) of the small and the big ones: ms a unit
 * (the slope), the fixed part of a submit (the intercept), and the medians.
 */
export function burstOf(smallMs, bigMs, small, big) {
  const ms = burstCost(smallMs, bigMs, small, big), sm = median(smallMs), bm = median(bigMs);
  return { ms, fixed: sm - small * ms, smallMs: sm, bigMs: bm, small, big, rounds: Math.min(smallMs.length, bigMs.length) };
}
/**
 * What the synthetic sweep says. rows: [{ scale, iterations, ms, mpx }] (a full-screen pass of
 * that many loop iterations reading a texture, ms a pass, mpx its megapixels). For each scale the
 * least-squares line ms = base + perIter * iterations; then per megapixel; the iterations at
 * which the loop costs as much as the pass without it; and whether the cost follows the pixels
 * (its ratio between the two scales against theirs).
 * Returns { scales: { [scale]: { base, perIter, mpx, baseMpx, perIterMpx, breakEven } }, follows, says }.
 */
export function sweepSays(rows) {
  const scales = {};
  for (const s of [...new Set(rows.map(r => r.scale))]) {
    const pts = rows.filter(r => r.scale === s && fin(r.ms) && fin(r.iterations));
    if (pts.length < 2) continue;
    const n = pts.length, mx = pts.reduce((a, r) => a + r.iterations, 0) / n, my = pts.reduce((a, r) => a + r.ms, 0) / n;
    let sxy = 0, sxx = 0;
    for (const r of pts) { sxy += (r.iterations - mx) * (r.ms - my); sxx += (r.iterations - mx) ** 2; }
    const perIter = sxx > 0 ? sxy / sxx : NaN, base = my - perIter * mx, mpx = pts[0].mpx;
    scales[s] = { base, perIter, mpx, baseMpx: base / mpx, perIterMpx: perIter / mpx, breakEven: perIter > 0 ? base / perIter : Infinity };
  }
  const ks = Object.keys(scales).map(Number).sort((a, b) => b - a);
  let follows = null, says = 'not measured';
  if (ks.length >= 2) {
    const hi = scales[ks[0]], lo = scales[ks[ks.length - 1]];
    const px = hi.mpx / lo.mpx, at = it => (hi.base + hi.perIter * it) / (lo.base + lo.perIter * it);
    const r0 = at(0), r512 = at(512);
    // the cost follows the pixels when its ratio between the scales is within a quarter of theirs
    follows = { pixels: px, at0: r0, at512: r512, base: Math.abs(r0 / px - 1) <= 0.25, loop: Math.abs(r512 / px - 1) <= 0.25 };
    const be = hi.breakEven;
    says = (follows.loop ? 'the loop\'s cost follows the pixels (arithmetic in each pixel)' : 'the loop\'s cost does not follow the pixels') +
      (follows.base ? ', and so does the pass without it (fill)' : ', the pass without it does not (a fixed part)') +
      (fin(be) ? `; at ${ks[0]}x the loop costs as much as the pass at about ${Math.max(1, Math.round(be))} iteration${Math.max(1, Math.round(be)) === 1 ? '' : 's'}` : '; the loop costs nothing measurable');
  }
  return { scales, follows, says };
}

/* ---------------------------------------------------------------------------------------- *
 *  The heat guard's count (realsand/modes.mjs chooseMode: full and slower than 0.6 of real
 *  time for 20 s in a row). The page holds the glass full, so here it only counts: a trip, and
 *  the count starts again.
 * ---------------------------------------------------------------------------------------- */
export function newGuard() { return { since: null, trips: 0 }; }
/** One frame: now (ms), ratio (simulated over real time over the last second; NaN: not known). Returns true at a trip. */
export function guardStep(g, now, ratio) {
  if (fin(ratio) && ratio < MODES.GUARD_RATIO) {
    if (g.since === null) g.since = now;
    if (now - g.since >= MODES.GUARD_MS) { g.trips++; g.since = null; return true; }
  } else g.since = null;
  return false;
}

/* ---------------------------------------------------------------------------------------- *
 *  The long run (plan B.8 Brief B 4): twenty minutes at the owner's glass, then ten at the
 *  heaviest; 30 s of sand only and 30 s of sand with the light by turns (sand only first); a
 *  Flip in the middle of each segment, so that each has one and the same sand moving; a burst
 *  of the composite every 5 minutes from the start. Times are the run's own seconds (they stop
 *  while a burst runs or the page is hidden).
 * ---------------------------------------------------------------------------------------- */
export const LONG_RUN = Object.freeze({ seg: 30, flipAt: 15, burst: 300, phases: Object.freeze([Object.freeze({ id: 'owner', s: 1200 }), Object.freeze({ id: 'heaviest', s: 600 })]) });
/** ?quick=1: the same schedule in seconds. */
export const LONG_QUICK = Object.freeze({ seg: 2, flipAt: 1, burst: 4, phases: Object.freeze([Object.freeze({ id: 'owner', s: 4 }), Object.freeze({ id: 'heaviest', s: 4 })]) });
/** The segment at t s into a phase: { index, kind: 'sand' | 'light', minute }. */
export function segmentAt(t, L) {
  const index = Math.max(0, Math.floor(t / L.seg));
  return { index, kind: index % 2 ? 'light' : 'sand', minute: Math.floor(t / 60) };
}
/** The Flips (at flipAt + k seg) and the bursts (at k burst) that fall in (t0, t1] of a phase s long; t0 < 0 takes in t = 0. */
export function eventsIn(t0, t1, L, s) {
  const out = [], end = Math.min(t1, s);
  for (let k = Math.max(0, Math.ceil((t0 - L.flipAt) / L.seg)); L.flipAt + k * L.seg <= end; k++) {
    const t = L.flipAt + k * L.seg;
    if (t > t0) out.push({ kind: 'flip', t });
  }
  for (let k = Math.max(0, Math.ceil(t0 / L.burst)); k * L.burst <= end; k++) {
    const t = k * L.burst;
    if (t > t0 && t < s) out.push({ kind: 'burst', t });
  }
  return out.sort((a, b) => a.t - b.t || (a.kind === 'burst' ? -1 : 1));
}

/* ---------------------------------------------------------------------------------------- *
 *  Cold and warm (plan B.8 Brief B 0): the first open of this build is cold (its shaders are
 *  compiled for the first time), any later one warm. stored: what localStorage held (parsed;
 *  null for nothing); stamp: this build's.
 * ---------------------------------------------------------------------------------------- */
export function stampOf(page, light, sand) { return `page ${page} light ${light} sand ${sand}`; }
export function startKind(stored, stamp) {
  const same = !!stored && typeof stored === 'object' && stored.stamp === stamp;
  const opens = same && Number.isInteger(stored.opens) && stored.opens > 0 ? stored.opens + 1 : 1;
  const history = same && Array.isArray(stored.history) ? stored.history.slice(-4) : [];
  return { kind: same ? 'warm' : 'cold', opens, next: { stamp, opens, history } };
}
/** The stored record with this open's start added: { kind, firstFrameMs, at }. */
export function withStart(next, kind, firstFrameMs, at) {
  return { ...next, history: [...(next.history || []), { kind, firstFrameMs, at }].slice(-5) };
}

/* ---------------------------------------------------------------------------------------- *
 *  The turning glass until the engine's pose.js comes (plan B.1 C1b (a): the camera pulls back).
 *  app.js applyBody: the turned box fitted to 0.97 of the window; while |w| > 3 rad/s held at the
 *  diagonal's fit (kfMinimum), let go over 250 ms.
 * ---------------------------------------------------------------------------------------- */
export function kfAt(theta, lw, lh, vw, vh) {
  if (!theta) return 1;
  const c = Math.abs(Math.cos(theta)), s = Math.abs(Math.sin(theta));
  const bw = c * lw + s * lh, bh = s * lw + c * lh;
  return Math.min(1, vw * 0.97 / bw, vh * 0.97 / bh);
}
export function kfMinimum(lw, lh, vw, vh) {
  const dg = Math.sqrt(lw * lw + lh * lh);
  return Math.min(1, vw * 0.97 / dg, vh * 0.97 / dg);
}
/** The hold after a frame of dtMs at turning rate w. */
export function kfHoldStep(hold, w, dtMs, lw, lh, vw, vh) {
  if (Math.abs(w) > 3) return kfMinimum(lw, lh, vw, vh);
  if (hold < 1) {
    hold += (1 - hold) * (1 - Math.exp(-dtMs / 250));
    if (hold > 0.9999) hold = 1;
  }
  return hold;
}
/**
 * The engine's pose (plan B.2) for a glass turned by theta at home: the camera on the glass's
 * centre (cx, cy, CSS px) at s0 CSS px a cell times kf; the glass lifted clear of the table as it
 * turns (plan B.1: max(0, h |cos| + w |sin| - h) plus a 2 % hand lift, room cells), at its own size.
 * h: half its height to the slab's foot; w: the cap's half-width (cells).
 */
export function poseFor({ theta, kf, s0, cx, cy, h, w }) {
  const c = Math.abs(Math.cos(theta)), s = Math.abs(Math.sin(theta));
  const lift = Math.max(0, h * c + w * s - h) + 0.02 * h * s * s;
  return { camera: { cx, cy, s: s0 * kf, roll: 0 }, glass: { x: 0, y: lift, theta, k: 1 } };
}
/** The Flip (the sand lab's): theta from a to b over FLIP_S, eased; with its turning rate and acceleration. u: 0 to 1. */
export const FLIP_S = 1.2;
export function flipAt(u, a, b, T = FLIP_S) {
  const D = b - a;
  if (u >= 1) return { theta: b, w: 0, alpha: 0 };
  const s = Math.max(0, u);
  return { theta: a + D * (0.5 - 0.5 * Math.cos(Math.PI * s)), w: D * Math.PI / 2 * Math.sin(Math.PI * s) / T, alpha: D * Math.PI * Math.PI / 2 * Math.cos(Math.PI * s) / (T * T) };
}
/**
 * The sand's field (realsand/solver.mjs) in a glass turned by theta on an upright phone: gravity
 * G (solver cells/s^2) in the grid's axes (y up), as app-sand.mjs _uprightField gives it, with
 * the turning terms scaled as the app scales them (lam: G over true g at the glass's size).
 */
export function fieldFor(theta, w, alpha, G, lam) {
  const rl = Math.sqrt(lam);
  return { gravity: [G * Math.sin(theta), -G * Math.cos(theta)], omega: -w * rl, alpha: -alpha * lam, cor: rl, gate: false };
}

/* ---------------------------------------------------------------------------------------- *
 *  Where the grains are drawn: grains.mjs encode's look.m and look.o (the grid, solver cells
 *  with y up, to clip space).
 * ---------------------------------------------------------------------------------------- */
/**
 * Into the engine's sand texture, in the glass's frame (plan B.2 sandTarget): grid point (gx, gy)
 * is the glass-frame cell ((gx - g.cx) / s, (gy - g.cy) / s), at texel (x0 + scale x, y0 - scale y).
 * g: the glass (cx, cy: its neck, grid cells); s: solver cells per app cell; c2t: cellToTexel.
 */
export function lookIntoTexture(g, s, c2t, W, H) {
  const k = c2t.scale;
  return { m: [2 * k / (s * W), 0, 0, 2 * k / (s * H)], o: [2 * (c2t.x0 - k * g.cx / s) / W - 1, 1 - 2 * (c2t.y0 + k * g.cy / s) / H] };
}
/**
 * Onto a canvas of W x H CSS px (today's Real sand canvas): the glass turned by theta clockwise
 * on screen, its neck at (cx, cy) CSS px, sc CSS px a cell.
 */
export function lookOntoScreen(g, s, theta, sc, cx, cy, W, H) {
  const c = Math.cos(theta), n = Math.sin(theta), k = sc / s;
  // screen X = cx + k (c dx + n dy), Y = cy - k (-n dx + c dy), dx = gx - g.cx, dy = gy - g.cy (the sand lab's grainLook)
  const A1 = 2 * k * c / W, B1 = 2 * k * n / W, A2 = -2 * k * n / H, B2 = 2 * k * c / H;
  return { m: [A1, B1, A2, B2], o: [2 * cx / W - 1 - A1 * g.cx - B1 * g.cy, 1 - 2 * cy / H - A2 * g.cx - B2 * g.cy] };
}
/** A grid point through a look: clip space. */
export function clipOf(look, gx, gy) { return [look.m[0] * gx + look.m[1] * gy + look.o[0], look.m[2] * gx + look.m[3] * gy + look.o[1]]; }

/* ---------------------------------------------------------------------------------------- *
 *  The probe scene's region means (plan B.8 Brief B 6): named boxes of the frame (fractions of
 *  its width and height), their mean colour in 8-bit sRGB as the screen shows it.
 * ---------------------------------------------------------------------------------------- */
/**
 * The probe scene, the same on every device: a frame of 360 x 780 CSS px at one pixel a CSS px,
 * the classic glass at the phone's scale (1.08) upright on its centre at 1.34 CSS px a cell, the
 * synthetic sand layer (test-gpu.mjs probeSand), the sun. Its regions below are placed on it:
 * screen y = 390 - 1.34 y and x = 180 + 1.34 x for a glass cell (x, y), the neck at (0, 0).
 */
export const PROBE = Object.freeze({ w: 360, h: 780, s: 1.34, cx: 180, cy: 390, shape: 'classic', q: 1.08 });
export const PROBE_REGIONS = Object.freeze([
  ['top edge', 0, 0, 1, 0.03], ['bottom edge', 0, 0.97, 1, 1],
  ['wall left', 0.02, 0.12, 0.12, 0.3], ['wall right', 0.88, 0.12, 0.98, 0.3],
  ['upper empty', 0.44, 0.22, 0.56, 0.3], ['upper sand', 0.44, 0.4, 0.56, 0.46], ['neck', 0.47, 0.48, 0.53, 0.52],
  ['stream', 0.495, 0.55, 0.505, 0.66], ['sand top', 0.44, 0.695, 0.56, 0.705], ['sand', 0.4, 0.74, 0.6, 0.84],
  ['beside the glass', 0.02, 0.6, 0.12, 0.75], ['table', 0.1, 0.92, 0.9, 0.96], ['whole', 0, 0, 1, 1]
].map(([name, x0, y0, x1, y1]) => Object.freeze({ name, x0, y0, x1, y1 })));
/**
 * Mean r, g, b of each region of an image read back from the GPU: rows of bpr bytes, 4 bytes a
 * pixel, b and r swapped when bgra (bgra8unorm). Returns [{ name, r, g, b, n }].
 */
export function regionMeans(bytes, w, h, bpr, bgra, regions = PROBE_REGIONS) {
  const ri = bgra ? 2 : 0, bi = bgra ? 0 : 2;
  return regions.map(R => {
    const x0 = Math.floor(R.x0 * w), x1 = Math.max(x0 + 1, Math.ceil(R.x1 * w)), y0 = Math.floor(R.y0 * h), y1 = Math.max(y0 + 1, Math.ceil(R.y1 * h));
    let r = 0, g = 0, b = 0, n = 0;
    for (let y = y0; y < Math.min(y1, h); y++) for (let x = x0; x < Math.min(x1, w); x++) {
      const i = y * bpr + 4 * x;
      r += bytes[i + ri]; g += bytes[i + 1]; b += bytes[i + bi]; n++;
    }
    return { name: R.name, r: n ? r / n : NaN, g: n ? g / n : NaN, b: n ? b / n : NaN, n };
  });
}

/**
 * The probe's region means against a baseline's (SwiftShader's, kept beside the page as
 * probe-baseline.json for one light build): the largest difference of a channel, 0 to 255, and
 * where; the mean of each region's largest. Regions not in both are left out. Null for none in both.
 */
export function probeAgainst(regions, base) {
  const by = new Map((base || []).map(r => [r.name, r]));
  let worst = { name: '', d: 0 }, sum = 0, k = 0;
  for (const r of regions || []) {
    const b = by.get(r.name);
    if (!b) continue;
    const d = Math.max(Math.abs(r.r - b.r), Math.abs(r.g - b.g), Math.abs(r.b - b.b));
    sum += d; k++;
    if (d > worst.d || !worst.name) worst = { name: r.name, d };
  }
  return k ? { worst, mean: sum / k, n: k } : null;
}

/* ---------------------------------------------------------------------------------------- *
 *  Where the page was opened
 * ---------------------------------------------------------------------------------------- */
/** 'Home Screen' (a web app on its own), 'Safari tab' (an iPhone's or iPad's Safari) or 'browser tab'. */
export function whereOpened({ standalone, ua, ios }) {
  if (standalone) return 'Home Screen';
  return ios && /Safari\//.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(ua) ? 'Safari tab' : 'browser tab';
}

/* ---------------------------------------------------------------------------------------- *
 *  The results
 * ---------------------------------------------------------------------------------------- */
/**
 * Every field the page fills, null until it does. A field that does not apply here holds a
 * string that says so ('n/a: ...'), never null: so "every field filled" means no null is left
 * (missing). errors and log are lists that may stay empty.
 */
export function newResults() {
  return {
    meta: { page: PAGE_BUILD, light: null, lightKind: null, sand: null, sandExpected: null, ua: null, where: null, standalone: null, quick: null, when: null, amount: null },
    start: { kind: null, opens: null, adapterMs: null, deviceMs: null, sandPipelinesMs: null, lightPipelinesMs: null, pipelines: null, bakeMs: null, firstFrameMs: null, history: null },
    loss: { kept: null, probe: null, rebuildMs: null, parts: null },
    device: { gpu: null, adapter: null, fallback: null, features: null, limits: null, format: null, deviceError: null, hdrMedia: null, p3: null, dpr: null, screen: null, viewport: null, realWhy: null },
    rhythm: { n: null, median: null, p95: null, hz: null, kind: null, lowPower: null },
    costs: { composite: null, bakeSlice: null, causticSlice: null, shadow: null, substep: null, grains: null, submits: null, blur: null, sweep: null, sweepSays: null, timestamps: null },
    long: { owner: null, heaviest: null, segments: null, minutes: null, bursts: null, wakeLock: null, ended: null, totals: null },
    hdr: { answer: null, echo: null, media: null, limitTried: null },
    probe: { w: null, h: null, regions: null, vs: null },
    crash: { lastRun: null },
    errors: [], log: []
  };
}
/** Lists that must hold something once their section has run. */
const NON_EMPTY = new Set(['start.pipelines', 'costs.composite', 'costs.sweep', 'long.segments', 'long.minutes', 'long.bursts', 'probe.regions']);
/** Not fields to fill: the lists that may stay empty, and the verdicts (derived; ok is null where a rule has nothing to judge). */
const FREE = new Set(['errors', 'log', 'verdicts']);
/**
 * The fields not filled: their paths (a.b.c). Null, undefined and a number that is not finite are
 * not filled; so is an empty list that must hold something. Inside a filled object or list, the
 * same (a row's null field is named row by row: costs.composite.0.ms).
 */
export function missing(r, base = newResults()) {
  const out = [];
  const walk = (v, tmpl, p) => {
    if (FREE.has(p)) return;
    if (v === null || v === undefined || (typeof v === 'number' && !Number.isFinite(v))) { out.push(p); return; }
    if (Array.isArray(v)) {
      if (!v.length && NON_EMPTY.has(p)) out.push(p + ' (empty)');
      v.forEach((x, i) => walk(x, null, p + '.' + i));
      return;
    }
    if (typeof v === 'object') {
      const keys = new Set([...Object.keys(tmpl && typeof tmpl === 'object' && !Array.isArray(tmpl) ? tmpl : {}), ...Object.keys(v)]);
      for (const k of keys) walk(v[k], tmpl && typeof tmpl === 'object' ? tmpl[k] : null, p ? p + '.' + k : k);
    }
  };
  walk(r, base, '');
  return out;
}

/** The plan's rules for step 1's numbers (B.7), as far as this open's results answer them. */
export function verdicts(r) {
  const v = {};
  const stand = r.meta && r.meta.lightKind === 'stand-in' ? ' (the stand-in composite, not the engine: says only that the page measures)' : '';
  const row = (scale, precision, optics) => (r.costs.composite || []).find(x => x.scale === scale && x.precision === precision && x.optics === optics);
  const c3 = row(3, 'f32', 'step2'), h3 = row(3, 'f16', 'step2');
  v.R1 = c3 && fin(c3.ms) ? { ok: c3.ms <= 1.7, says: `the composite at 3x (step 2's optics) ${c3.ms.toFixed(2)} ms: ` + (c3.ms <= 1.7 ? 'at most 1.7 ms, so traced each frame' : 'over 1.7 ms: cache the glass sample per pose if that is cheaper, else render scale 0.8') + stand } : { ok: null, says: 'not measured' };
  v.R2 = c3 && h3 && fin(c3.ms) && fin(h3.ms) ? { ok: (c3.ms - h3.ms) / c3.ms >= 0.15, says: `f16 ${(100 * (c3.ms - h3.ms) / c3.ms).toFixed(0)} % faster than f32: ` + ((c3.ms - h3.ms) / c3.ms >= 0.15 ? 'f16 for colours and light sums' : 'f32 throughout') + stand }
    : { ok: null, says: r.device && r.device.features && r.device.features['shader-f16'] === false ? 'n/a: no shader-f16 here' : 'not measured' };
  const lr = r.long && r.long.totals;
  v.R3 = lr && lr.sand && lr.light ? (() => {
    const worse = lr.light.guardTrips > lr.sand.guardTrips || lr.light.heldShare > lr.sand.heldShare + 0.02;
    return { ok: !worse, says: `heat guard trips: sand only ${lr.sand.guardTrips}, with the light ${lr.light.guardTrips}; time the sand was held below real time: ${(100 * lr.sand.heldShare).toFixed(1)} % against ${(100 * lr.light.heldShare).toFixed(1)} %` + (worse ? ': the light does worse' : ': no worse with the light') + stand };
  })() : { ok: null, says: 'not run' };
  const a = r.hdr && r.hdr.answer;
  v.R4 = a ? { ok: a === 'yes', says: a === 'yes' ? 'the bright patches glow: the excess is allowed (C4)' : `the answer was "${a}": SDR only` } : { ok: null, says: 'not asked' };
  const k = r.rhythm && r.rhythm.kind, m120 = (r.long && r.long.minutes || []).some(m => fin(m.rafMedian) && m.rafMedian < 9.6);
  v.R5 = k ? { ok: true, says: k === '120' || m120 ? '120 a second seen: the 60 fps drawing cap applies' : `${k === 'other' ? 'another rhythm' : k + ' a second'} at rest` + (r.rhythm.lowPower ? ' (Low Power Mode suspected)' : '') } : { ok: null, says: 'not measured' };
  const rw = r.device && r.device.realWhy;
  v.R6 = rw ? { ok: !rw.stops, says: rw.stops ? `Real sand would stop here: ${rw.says}` : 'Real sand would run here' } : { ok: null, says: 'not checked' };
  const lr2 = r.crash && r.crash.lastRun;
  v.R7 = lr2 ? { ok: lr2 === 'none', says: lr2 === 'none' ? 'no run ended unexpectedly' : `the last run stopped at minute ${lr2.minute} (${lr2.phase}, ${lr2.segment}): repeat it with the light off` } : { ok: null, says: 'not checked' };
  const st = r.start || {};
  if (fin(st.firstFrameMs)) {
    const lim = st.kind === 'cold' ? 3000 : 1000, hist = (st.history || []).filter(x => x && fin(x.firstFrameMs));
    const other = hist.filter(x => x.kind !== st.kind).slice(-1)[0];
    v.R8 = { ok: st.firstFrameMs <= lim, says: `this open was ${st.kind}: the first frame ${Math.round(st.firstFrameMs)} ms after the page began (at most ${lim})` +
      (other ? `; the last ${other.kind} open: ${Math.round(other.firstFrameMs)} ms` : `; open it again for a ${st.kind === 'cold' ? 'warm' : 'cold'} one`) };
  } else v.R8 = { ok: null, says: 'not measured' };
  const sb = r.costs && r.costs.submits;
  v.R9 = sb && fin(sb.extraPct) ? { ok: sb.extraPct <= 3, says: `two submits a frame cost ${moreLess(sb.extraPct)} than one: ` + (sb.extraPct <= 3 ? 'the light gets its own command buffer' : 'one command buffer, under the fence\'s rules') + stand } : { ok: null, says: 'not measured' };
  const bl = r.costs && r.costs.blur;
  v.R10 = bl && fin(bl.costMs) ? { ok: !(bl.costMs > 0.5 || bl.breaks), says: `the panel's blur over the live canvas: ${bl.costMs > 0 ? `about ${bl.costMs.toFixed(2)} ms a frame of GPU time` : `nothing measurable (${bl.costMs.toFixed(2)} ms)`} (estimated)` + (bl.breaks ? ', and it breaks the rhythm' : '') + ': ' + (bl.costMs > 0.5 || bl.breaks ? 'split into a still room canvas under a glass-box canvas' : 'one canvas') } : { ok: null, says: 'not measured' };
  return v;
}

/**
 * The light's share of the GPU, estimated (plan B.3: no web API reads heat or battery; this is
 * from the GPU's busy time): a second of sand alone is its substeps times a substep's cost (the
 * burst's) plus its frames times the grains' drawing; with the light, the composite at 3x (step 2's
 * optics, f32) on every frame drawn. From the long run's rates and section 3's costs; null without them.
 */
export function gpuEstimate(r) {
  const c = r.costs || {}, t = r.long && r.long.totals;
  const sub = c.substep && c.substep.ms, gr = c.grains && c.grains.ms;
  const comp = (c.composite || []).find(x => x.scale === 3 && x.precision === 'f32' && x.optics === 'step2');
  if (!fin(sub) || !fin(gr) || !comp || !fin(comp.ms) || !t || !t.sand || !t.light) return null;
  const sand = t.sand.substepsPerS * sub + t.sand.drawnPerS * gr, light = t.light.substepsPerS * sub + t.light.drawnPerS * (gr + comp.ms);
  if (!fin(sand) || !fin(light) || sand <= 0) return null;
  // (where the sand fell well behind real time, the GPU was full either way: the rates say nothing of its share)
  const full = !(t.sand.simReal >= 0.9 && t.light.simReal >= 0.9);
  return { sandBusy: sand / 1000, lightBusy: light / 1000, morePct: 100 * (light / sand - 1), full };
}
/** "N % more" or "N % less". */
const moreLess = (pct, d = 1) => (pct >= 0 ? `${n(pct, d)} % more` : `${n(-pct, d)} % less`);

/** A number for the summary: d decimals, or '-' when it is not one. */
export function n(v, d = 1) { return fin(v) ? v.toFixed(d) : '-'; }

/** The plain-words summary (plan B.8 Brief B 7), before the JSON. */
export function summaryText(r) {
  const L = [], m = r.meta || {};
  L.push(`Light test (page ${m.page}), light ${m.light || '-'}` + (m.lightKind === 'stand-in' ? ' (the stand-in composite: a full-screen pass of N loop iterations reading a texture, not the light engine)' : '') +
    `, Real sand build ${m.sand || '-'}` + (m.sand && m.sandExpected && m.sand !== m.sandExpected ? ` (this page was written for build ${m.sandExpected}: a mix of old and new files)` : '') + (m.quick ? '. A quick run (?quick=1): its numbers mean nothing.' : '.'));
  L.push(`Opened ${m.where === 'Home Screen' ? 'from the Home Screen (a web app on its own)' : m.where === 'Safari tab' ? 'in a Safari tab' : 'in a browser tab'}; the owner is asked for both. ${m.when || ''}`.trim());
  L.push(`Browser: ${m.ua || '-'}`);
  const c = r.crash && r.crash.lastRun;
  if (c && c !== 'none') L.push(`The last run stopped at minute ${c.minute} (${c.phase}, ${c.segment}): it did not end by itself or by Stop.`);
  // 1 this device
  const d = r.device || {};
  if (d.gpu === false) L.push('This device: no WebGPU.');
  else if (d.adapter) {
    const f = d.features || {}, yes = k => (f[k] ? 'yes' : 'no');
    L.push(`This device: ${[d.adapter.vendor, d.adapter.architecture, d.adapter.device, d.adapter.description].filter(Boolean).join(' ') || 'an adapter that does not say its name'}${d.fallback ? ' (a fallback adapter)' : ''}; shader-f16 ${yes('shader-f16')}, timestamp-query ${yes('timestamp-query')}, float32-filterable ${yes('float32-filterable')}, rg11b10ufloat-renderable ${yes('rg11b10ufloat-renderable')}; canvas format ${d.format}; HDR display ${d.hdrMedia ? 'yes' : 'no'}, P3 ${d.p3 ? 'yes' : 'no'}; ${n(d.dpr, 2)} pixels a CSS px, viewport ${d.viewport ? d.viewport.w + ' x ' + d.viewport.h : '-'}.`);
  }
  if (d.realWhy) L.push(d.realWhy.stops ? `Real sand would stop here: ${d.realWhy.says}.` : 'Real sand would run here.');
  // 0 start
  const s = r.start || {};
  if (fin(s.firstFrameMs)) {
    const pl = (s.pipelines || []).slice().sort((a, b) => b.ms - a.ms)[0];
    L.push(`Start (${s.kind}: ${s.kind === 'cold' ? 'the first open of this build' : 'opened ' + s.opens + ' times'}): adapter ${n(s.adapterMs, 0)} ms, device ${n(s.deviceMs, 0)} ms; Real sand's pipelines ${n(s.sandPipelinesMs, 0)} ms, the light's ${n(s.lightPipelinesMs, 0)} ms (${(s.pipelines || []).length} in all${pl ? ', the slowest ' + pl.label + ' ' + n(pl.ms, 0) + ' ms' : ''}); the smooth bake ${n(s.bakeMs, 2)} ms; the first frame ${n(s.firstFrameMs, 0)} ms after the page began.`);
  }
  const lo = r.loss || {};
  if (lo.kept || fin(lo.rebuildMs)) L.push(`Losing the device: the last frame ${lo.kept === 'yes' ? 'stayed on screen' : lo.kept === 'no' ? 'did not stay on screen' : 'was not judged'} (the owner${lo.probe ? '; the page\'s probe: ' + lo.probe : ''}); everything was rebuilt in ${n(lo.rebuildMs, 0)} ms.`);
  // 2 rhythm
  const rh = r.rhythm || {};
  if (rh.kind) L.push(`Rhythm at rest: ${n(rh.median, 2)} ms between frames (p95 ${n(rh.p95, 2)}): ${rh.kind === 'other' ? n(rh.hz, 0) + ' a second' : rh.kind + ' a second'}${rh.lowPower ? ', Low Power Mode suspected' : ''}.`);
  // 3 costs
  const co = r.costs || {};
  if (co.composite) {
    L.push('Costs (bursts of 8 and 32 in one command buffer, 10 rounds, the median difference; ms each):');
    L.push('  composite: ' + co.composite.map(x => `${x.scale}x ${x.precision} ${x.optics} ${fin(x.ms) ? n(x.ms, 3) : x.ms}`).join(', '));
    L.push(`  a bake slice ${n(co.bakeSlice && co.bakeSlice.ms, 3)}, a caustic slice ${n(co.causticSlice && co.causticSlice.ms, 3)}, the shadow map ${n(co.shadow && co.shadow.ms, 3)}`);
    if (co.substep) L.push(`  Real sand: ${n(co.substep.ms, 3)} ms a substep on ${co.substep.points} points (${co.substep.small} against ${co.substep.big} substeps), its grains drawn ${n(co.grains && co.grains.ms, 3)} ms`);
    if (co.submits) L.push(`  a frame (8 substeps, grains, composite) in one submit ${n(co.submits.one, 3)}, in two ${n(co.submits.two, 3)}: ${moreLess(co.submits.extraPct)}`);
    if (co.blur) L.push(`  the panel's blur over the live canvas: frames done ${n(co.blur.with && co.blur.with.gpuMs, 2)} ms after submit with it, ${n(co.blur.without && co.blur.without.gpuMs, 2)} without; rhythm ${n(co.blur.with && co.blur.with.rafMedian, 2)} against ${n(co.blur.without && co.blur.without.rafMedian, 2)} ms`);
    if (co.sweep) L.push('  synthetic sweep: ' + co.sweep.map(x => `${x.scale}x ${x.iterations} ${n(x.ms, 3)}`).join(', ') + (co.sweepSays ? '; ' + co.sweepSays : ''));
    if (co.timestamps) L.push(co.timestamps.offered ? '  timestamp-query (the GPU\'s own times): ' + (co.timestamps.passes || []).map(p => `${p.label} ${n(p.ms, 3)}`).join(', ') : '  timestamp-query: not offered here');
  }
  // 4 the long run
  const lg = r.long || {};
  if (lg.totals) {
    L.push(`The long run (${lg.ended}): at ${lg.owner ? lg.owner.shape + ', Grain ' + lg.owner.grain : '-'}, then the heaviest (${lg.heaviest ? lg.heaviest.shape : '-'}); screen wake lock ${lg.wakeLock}.`);
    for (const k of ['sand', 'light']) {
      const t = lg.totals[k];
      if (t) L.push(`  ${k === 'sand' ? 'sand only' : 'sand + light'}: ${n(t.minutes, 1)} min, ${n(t.substepsPerS, 0)} substeps a second, simulated/real ${n(t.simReal, 3)}, frames skipped ${t.skipped}, rhythm ${n(t.rafMedian, 2)} ms, held below real time ${n(100 * t.heldShare, 1)} %, heat guard trips ${t.guardTrips}`);
    }
    if (lg.bursts && lg.bursts.length) L.push('  the composite\'s burst every 5 minutes: ' + lg.bursts.map(b => `${b.phase} ${n(b.t / 60, 0)} min ${n(b.ms, 3)} ms`).join(', '));
    const ge = gpuEstimate(r);
    L.push(!ge ? '  the light\'s share of the GPU: run section 3 too for an estimate'
      : ge.full ? '  the light\'s share of the GPU: no estimate, the sand fell behind real time (the GPU was full either way)'
      : `  the GPU busy ${n(100 * ge.sandBusy, 0)} % of the time with sand alone, ${n(100 * ge.lightBusy, 0)} % with the light: about ${moreLess(ge.morePct, 0)} GPU time with the light, and as much more or less battery (estimated from the bursts and the run's rates)`);
  }
  // 5 brighter than white
  const h = r.hdr || {};
  if (h.answer) L.push(`Brighter than white: "${h.answer}"${h.answer === 'not sure' ? ' (counts as no)' : ''}; the HDR canvas said it is ${typeof h.echo === 'object' && h.echo ? JSON.stringify(h.echo) : h.echo} (an echo, not trusted).`);
  // 6 same picture
  const p = r.probe || {};
  if (p.regions) L.push(`Same picture (${p.w} x ${p.h}): ` + p.regions.map(x => `${x.name} ${n(x.r, 0)},${n(x.g, 0)},${n(x.b, 0)}`).join('; ') +
    (p.vs && typeof p.vs === 'object' ? `; against ${p.vs.against}: the largest difference ${n(p.vs.worst.d, 1)} (of 255) at ${p.vs.worst.name}, ${n(p.vs.mean, 1)} on average` : p.vs ? `; ${p.vs}` : ''));
  // the rules
  const v = verdicts(r);
  L.push('The plan\'s rules (B.7):');
  for (const key of ['R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'R8', 'R9', 'R10']) if (v[key]) L.push(`  ${key}: ${v[key].says}`);
  const left = missing(r);
  L.push(left.length ? `Not filled: ${left.length} (${left.slice(0, 8).join(', ')}${left.length > 8 ? ', ...' : ''})` : 'Every field is filled.');
  if (r.errors && r.errors.length) L.push('Errors: ' + r.errors.slice(0, 6).join(' | '));
  return L.join('\n');
}
/** Copy results: the summary, then the JSON. */
export function resultsText(r) {
  return summaryText(r) + '\n\n' + JSON.stringify({ ...r, verdicts: verdicts(r) }, (k, v) => (typeof v === 'number' && !Number.isFinite(v) ? String(v) : v), 1);
}
