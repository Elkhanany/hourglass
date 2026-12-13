/*
 * Hourglass light test page: its arithmetic. Pure functions (no page, no GPU), so that the page
 * (test.mjs) and a Node test (tools/test/light-page.test.js) run the same code:
 *  - the display's rhythm (the time between animation frames: 60, 120 or 30 a second);
 *  - the costs by a burst, as the sand lab measures them (lab/sand/timer.mjs burstCost: the median
 *    of a big burst less the median of a small one, over the difference, which removes a submit's
 *    fixed latency), and what the synthetic sweep says (pixel- or arithmetic-bound);
 *  - a burst's sizes on this device (burstPlan: no burst holds the graphics for more than 0.8 s, by the
 *    page's own timing of one unit), the live loop's guard, the wait after the graphics stopped, and what
 *    the page says on a slow device;
 *  - the heat guard's count (realsand/modes.mjs: slower than 0.6 of real time for 20 s in a row);
 *  - the long run's schedule (sand only and sand with the light by turns, a Flip and a burst due);
 *  - the first open of a build (cold) against a later one (warm);
 *  - what the page gives the engine's pose.js for its turning glass, the Flip, the sand's field in
 *    a turning glass, and where the grains are drawn;
 *  - the probe scene's region means;
 *  - a burst's target within the device's largest texture;
 *  - what the page says: where it is open and what follows the quick ones there, whether its files are
 *    of one build, the sections still to do and the measures that failed (and what to do then), the
 *    results kept from earlier opens (one record an open, three at most), the long runs that earlier
 *    opens left cut short, and what to do when it cannot measure;
 *  - the results: every field, the rules' verdicts (plan B.7 R1-R10), section 3's rows, the plain-words
 *    summary, and Copy results' text (compact: some chat apps cut a message near 64,000 characters).
 *
 * Part of the Hourglass project. License: GPL-3.0-or-later.
 */
import { median, burstCost } from '../sand/timer.mjs';
import { MODES } from '../../realsand/modes.mjs';
export { median, burstCost };

/**
 * The page's own stamp: with the light's and Real sand's, it tells the first open of a build. Each of the page's files
 * that a browser can cache apart carries it too (index.html's light-test-build meta, test.css's --page-build, test.mjs,
 * test-gpu.mjs and host-web.mjs), so that a mix of old and new files is told (filesSay). Raised whenever any of them
 * changes: light-page keeps a hash of them beside it and fails when they change and it does not (docs/design/light.md).
 */
export const PAGE_BUILD = '6';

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
/**
 * The sand lab's bursts for the composite and the slices (plan B.8 Brief B 3): 8 against 32 in one command buffer, 10 rounds.
 * These three are the sizes a fast device gets; a device whose unit is slower gets fewer (burstPlan).
 */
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
 * The most GPU time one burst may hold, ms. A browser can end its graphics process when a command buffer is not done 3 s
 * after its submit (an iPhone's does, and counts the wait in the queue): a burst stays well under that.
 */
export const BURST_BUDGET_MS = 800;
/** A single unit that took longer than this (ms) is not submitted again: its row says it is too slow to measure safely. */
export const UNIT_MAX_MS = 1500;
/** About what a row's rounds may take, ms, when its bursts are made smaller. */
export const ROW_MS = 6000;
/**
 * A burst's sizes on this device, from the time of ONE unit alone (unitMs) and the sizes asked for (want: { small, big, rounds }):
 * want itself where its big burst fits the budget (a unit of 25 ms or less gets 8 against 32, as before); else the most units
 * that fit as the big burst, a quarter of them as the small one, and the rounds that fit rowMs (3 at least, want's at most);
 * where two units do not fit, single units ('single frames': 3 of them, their median). { small, big, rounds, by, reduced }:
 * by 'bursts' or 'single frames'; reduced, true when the sizes are not want's.
 */
export function burstPlan(unitMs, want, budgetMs = BURST_BUDGET_MS, rowMs = ROW_MS) {
  const u = Math.max(fin(unitMs) ? unitMs : Infinity, 1e-3), fit = Math.floor(budgetMs / u);
  if (fit >= want.big) return { small: want.small, big: want.big, rounds: want.rounds, by: 'bursts', reduced: false };
  if (fit < 2) return { small: 1, big: 1, rounds: 3, by: 'single frames', reduced: true };
  const big = fit, small = Math.max(1, Math.round(big / 4)), lo = Math.min(3, want.rounds);
  return { small, big, rounds: Math.max(lo, Math.min(want.rounds, Math.floor(rowMs / ((small + big) * u)))), by: 'bursts', reduced: true };
}
/** A plan's fields as a row keeps them (how it was measured): { small, big, rounds, by, reduced }. */
export function planOf(p) { return { small: p.small, big: p.big, rounds: p.rounds, by: p.by, reduced: !!p.reduced }; }
/**
 * A safe burst's result (test-gpu.mjs safeBurst: { smallMs, bigMs, singles, plan }) as a row keeps it: the slope and the fixed
 * part of its bursts, or, by single frames, their median (a submit's fixed part is in it, so none is given); and its plan.
 */
export function burstRow(r) {
  if (r.plan.by === 'single frames') return { ms: median(r.singles), ...planOf(r.plan) };
  const b = burstOf(r.smallMs, r.bigMs, r.plan.small, r.plan.big);
  return { ms: b.ms, fixed: b.fixed, ...planOf(r.plan) };
}
/** The fields a row keeps of its plan, and its fixed part: a row that failed or was dropped keeps none of them. */
export const PLAN_FIELDS = Object.freeze(['fixed', 'small', 'big', 'rounds', 'by', 'reduced']);
/** A row measured otherwise than by the usual sizes, in a few words: '1 against 3', 'single frames'; '' for the usual ones (or a row of an older page, which kept none). */
export function planSays(x) { return !x || typeof x !== 'object' || !x.reduced ? '' : x.by === 'single frames' ? 'single frames' : `${x.small} against ${x.big}`; }
/** The note after a row's number: ' (1 against 3)', ' (single frames)', or nothing. */
const planNote = x => (planSays(x) ? ` (${planSays(x)})` : '');
/** What the busy bar adds once a measure's bursts were made smaller here: ' (slow here: 1 against 3)'; else nothing. */
export function slowSays(plan) { return planSays(plan) ? ` (slow here: ${planSays(plan)})` : ''; }
/** What stands in place of a measure whose single unit (what: 'one', or '4 substeps') took too long to be submitted again (or would, by an earlier row's time). */
export function tooSlowSays(ms, would = false, what = 'one') { return `too slow to measure safely here (${what} ${would ? 'would take about' : 'took'} ${Math.round(ms)} ms)`; }
/** The composites in the pass timers' one command buffer: 4, or as many as fit the budget (1 at least). unitMs: one composite at 3x. */
export function timerUnits(unitMs, budgetMs = BURST_BUDGET_MS) { return fin(unitMs) && unitMs > 0 ? Math.max(1, Math.min(4, Math.floor(budgetMs / unitMs))) : 4; }

/* ---- the live loop's guard, the wait after the graphics stopped, the thirty minutes' warning ---- */
/** A live frame that took longer than this on the GPU (ms): only one frame is in flight after it, not two. */
export const LIVE_ONE_MS = 750;
/** A live frame with the light that took longer than this (ms): the light is switched off (the sand carries on). */
export const LIVE_OFF_MS = 1500;
/**
 * The live loop's guard, from the last drawn frame's GPU time (ms, submit to done; null: not known yet): { queue (the frames
 * that may be in flight: usual, or 1), off (switch the light off: a frame with the light, not a whole first one, took too long) }.
 */
export function liveGuard(gpuMs, { light = true, whole = false, usual = 2 } = {}) {
  const slow = fin(gpuMs) && gpuMs > LIVE_ONE_MS;
  return { queue: slow ? 1 : usual, off: fin(gpuMs) && gpuMs > LIVE_OFF_MS && light && !whole };
}
/** Why the light was switched off by the guard (the results' errors and the log). */
export function lightSlowSays(ms) { return `the light was switched off: one frame with it took ${Math.round(ms)} ms, too slow to be safe; Real sand carries on`; }
/** After the graphics stopped by themselves, the measures wait this long at the next open (three stops within half a minute make a browser close every page). */
export const COOL_MS = 60000;
/**
 * When the graphics last stopped by themselves, by the results kept from earlier opens (list: [{ key, rec }], of any page
 * build; a kept text carries its crash.lost.at): ms since 1970, or null. A time after now (a clock set back) is not counted.
 */
export function lastLossAt(list, now) {
  let last = null;
  for (const x of list || []) {
    const m = keptOk(x.rec) ? /"lost":\{"at":"([^"]+)"/.exec(x.rec.text) : null, t = m ? new Date(m[1]).getTime() : NaN;
    if (fin(t) && t <= now && (last === null || t > last)) last = t;
  }
  return last;
}
/** The wait left (ms, 0 for none) at now after a stop at lostAt (ms since 1970, or null). */
export function coolLeft(lostAt, now, coolMs = COOL_MS) { return fin(lostAt) ? Math.max(0, Math.min(coolMs, lostAt + coolMs - now)) : 0; }
/** What the measure buttons say while they wait. */
export function coolSays(ms) { return `The graphics stopped a moment ago. To be safe, wait ${Math.max(1, Math.ceil(ms / 1000))} s before you measure again.`; }
/** A live frame with the light slower than this (ms; under 10 frames a second): the thirty minutes say so first. */
export const LONG_WARN_MS = 100;
/** The thirty minutes' warning on a slow device, or '' (ms: a live frame with the light, submit to done). */
export function longWarnSays(ms) {
  if (!fin(ms) || ms <= LONG_WARN_MS) return '';
  const per = 1000 / ms;
  return `This device draws the light in ${Math.round(ms)} ms a frame (about ${per >= 2 ? Math.round(per) : per.toFixed(1)} a second). The thirty minutes would measure a glass that cannot keep up. ` +
    'The parts with sand only are still worth having: tap Start anyway to run them, or tap Copy results at the top and send what you have.';
}

/**
 * A burst's target: the window (cssW x cssH CSS px) at scale device pixels a CSS px, times k (?quick=1's
 * share), within the device's largest texture (max, its maxTextureDimension2D): { w, h, asked, used }, used
 * being the scale the target has, the asked one or less when the window is too large for it. A texture over
 * max is invalid, and a burst drawn into it measures nothing (about 0 ms) and says nothing.
 */
export function burstTarget(cssW, cssH, scale, k, max) {
  const fit = Math.min(max / Math.max(1e-9, cssW * k), max / Math.max(1e-9, cssH * k)), used = fit < scale ? fit : scale;
  return { w: Math.max(1, Math.min(max, Math.round(cssW * k * used))), h: Math.max(1, Math.min(max, Math.round(cssH * k * used))), asked: scale, used };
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
export const LONG_RUN = Object.freeze({ seg: 30, flipAt: 15, burst: 300, minute: 60, phases: Object.freeze([Object.freeze({ id: 'owner', s: 1200 }), Object.freeze({ id: 'heaviest', s: 600 })]) });
/**
 * ?quick=1: the same schedule in seconds (segments of 4 s: a software adapter's frame with the light can take one or two),
 * its minute 4 s long, so that each phase ends on a whole minute of its own clock, as the real run's do (20 and 10).
 */
export const LONG_QUICK = Object.freeze({ seg: 4, flipAt: 2, burst: 8, minute: 4, phases: Object.freeze([Object.freeze({ id: 'owner', s: 8 }), Object.freeze({ id: 'heaviest', s: 8 })]) });
/** A schedule's minute, s (60, or ?quick=1's own). */
const minuteOf = L => L.minute || 60;
/** The segment at t s into a phase: { index, kind: 'sand' | 'light', minute }. */
export function segmentAt(t, L) {
  const index = Math.max(0, Math.floor(t / L.seg));
  return { index, kind: index % 2 ? 'light' : 'sand', minute: Math.floor(t / minuteOf(L)) };
}
/**
 * One frame of a phase s long on the long run's clock (test.mjs's tick): clock.t goes on by dt (the only field changed). In this
 * order: the phase's end (t1 >= s: the frame that crosses it belongs to no minute and no segment of the phase, and nothing else
 * happens: a minute opened by it would hold that one frame); else the Flips and bursts due in (t0, t1], the segment the frame
 * is in when it is another than clock.seg, and the minute when it is another than clock.minute.
 * Returns { end, events, seg (segmentAt's, or null), minute (a number, or null) }.
 */
export function phaseTick(clock, dt, L, s) {
  const t0 = clock.t, t1 = t0 + dt;
  clock.t = t1;
  if (t1 >= s) return { end: true, events: [], seg: null, minute: null };
  const sg = segmentAt(t1, L), mi = Math.floor(t1 / minuteOf(L));
  return { end: false, events: eventsIn(t0, t1, L, s), seg: sg.index !== clock.seg.index ? sg : null, minute: mi !== clock.minute ? mi : null };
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

/**
 * The long run's minute, 0 to 29 (the heaviest's after the owner's twenty; never 30: the frame that ends the run is in none).
 * run: { phase, t } (t: the phase's own seconds); L: its schedule (?quick=1's minute is its own).
 */
export function runMinute(run, L) {
  const all = L.phases.reduce((a, p) => a + p.s, 0), m = minuteOf(L);
  return Math.max(0, Math.min(Math.ceil(all / m) - 1, Math.floor(((run.phase === 'heaviest' ? L.phases[0].s : 0) + (run.t || 0)) / m)));
}
/** What the busy bar adds when the screen is not held on (the wake lock refused): the run's clock stops while the screen is locked. */
export const SCREEN_MAY_LOCK = 'The screen may lock: set Auto-Lock to Never.';
/**
 * The busy bar's words during the long run: where it is of the whole (?quick=1's schedule in seconds), which glass, which
 * kind of segment; and, when the wake lock is not held, what to do. run: { phase, t, seg: { kind } }.
 */
export function runSays(run, L, wakeLock) {
  const all = L.phases.reduce((a, p) => a + p.s, 0), at = (run.phase === 'heaviest' ? L.phases[0].s : 0) + (run.t || 0);
  const clock = all >= 120 ? `minute ${runMinute(run, L)} of ${Math.round(all / minuteOf(L))}` : `second ${Math.max(0, Math.min(all - 1, Math.floor(at)))} of ${all}`;
  return `The long run: ${clock}, ${run.phase === 'heaviest' ? 'the heaviest glass' : 'your glass'}, ${run.seg && run.seg.kind === 'light' ? 'sand + light' : 'sand only'}.` +
    (wakeLock === 'held' ? '' : ' ' + SCREEN_MAY_LOCK);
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
 *  The turning glass: its pose is the engine's pose.js's (plan B.1 C1b (a): the camera pulls back,
 *  the glass lifted clear of the table); this is what the page gives it.
 * ---------------------------------------------------------------------------------------- */
/**
 * pose.js poseFor's input for the page's glass: at home on the window's centre at the Zen size
 * (this page has no controls: s0 CSS px a cell, the frame's box AW x AH cells at that size), turned
 * by theta at w rad/s, camera C1b (a), no roll; kfHold carried from the last frame, dtMs the
 * frame's time. view: { w, h, s0, cx, cy } (CSS px); geo: makeGeometry's; frame: the scene's.
 */
export function poseInput({ theta, w = 0, dtMs = 0, kfHold = 1, view, geo, frame }) {
  return { mode: 'a', geo, frame, angle: theta, base: 0, omega: w, roll: 0, zkNow: 1, body: { px: 0, py: 0 },
    scale: view.s0, home: { cx: view.cx, cy: view.cy }, box: { w: geo.AW * view.s0, h: geo.AH * view.s0 }, view: { w: view.w, h: view.h }, kfHold, dtMs };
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
 * is the glass-frame cell ((gx - g.cx) / s, (gy - g.cy) / s), at texel (x0 + scaleX x, y0 - scaleY y),
 * where the engine reads it (its sand layer's two scales differ by its rounding to whole texels, and
 * by more when a size is forced on it; scale, their mean, for both when it gives only that).
 * g: the glass (cx, cy: its neck, grid cells); s: solver cells per app cell; c2t: cellToTexel.
 */
export function lookIntoTexture(g, s, c2t, W, H) {
  const kx = c2t.scaleX || c2t.scale, ky = c2t.scaleY || c2t.scale;
  return { m: [2 * kx / (s * W), 0, 0, 2 * ky / (s * H)], o: [2 * (c2t.x0 - kx * g.cx / s) / W - 1, 1 - 2 * (c2t.y0 + ky * g.cy / s) / H] };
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
/** The page's line on where it is open; on an iPhone or iPad only, the two ways the owner opens it (a computer has no Home Screen). */
export function whereSays({ where, ios }) {
  return `You are in: ${where}.` + (ios ? ' Open this page both ways: from the Home Screen (•••, Share, Add to Home Screen) and in a Safari tab.' : '');
}
/**
 * The browser in plain words, from its user agent: Safari's own version (Version/x: on an iPhone it is the
 * iOS version too, and iOS 26 gives its OS in the agent as 18.x, frozen), Edge's, Chrome's, Firefox's.
 */
export function browserOf(ua) {
  const s = String(ua || ''), ios = /iPhone|iPad|iPod/.test(s), v = re => (re.exec(s) || [])[1];
  if (v(/EdgiOS\/([\d.]+)/) || v(/CriOS\/([\d.]+)/) || v(/FxiOS\/([\d.]+)/)) {
    const [name, ver] = v(/EdgiOS\/([\d.]+)/) ? ['Edge', v(/EdgiOS\/([\d.]+)/)] : v(/CriOS\/([\d.]+)/) ? ['Chrome', v(/CriOS\/([\d.]+)/)] : ['Firefox', v(/FxiOS\/([\d.]+)/)];
    return `${name} ${ver} on iOS (Safari's engine)`;
  }
  if (v(/Edg\/([\d.]+)/)) return 'Edge ' + v(/Edg\/([\d.]+)/);
  if (v(/Firefox\/([\d.]+)/)) return 'Firefox ' + v(/Firefox\/([\d.]+)/);
  if (v(/Chrome\/([\d.]+)/)) return 'Chrome ' + v(/Chrome\/([\d.]+)/);
  const safari = v(/Version\/([\d.]+)[^]*Safari\//);
  const frozen = ios ? '; iOS 26 and later give the OS in the agent as 18.x, frozen, not the real version' : '';
  if (safari) return `Safari ${safari}` + (ios ? ` (iOS ${safari}${frozen})` : '');
  return ios ? `Safari's engine, its version not in the agent (a web app from the Home Screen?${frozen})` : 'a browser the page does not know';
}

/**
 * Whether the page's files are of one build. html: the stamp index.html carries (its light-test-build meta,
 * 'page P light L'); css: test.css's --page-build; page and light: what the scripts say (PAGE_BUILD,
 * LIGHT_BUILD); scripts: each other page module's own stamp ({ 'test-gpu.mjs': '4', ... }: one without it is of
 * an older build); sand and sandExpected: Real sand's build and the one the page was written for. On GitHub
 * Pages a reload within 10 minutes of a new version can run the old scripts under the new page (its files
 * are cached that long): { one: true, says: 'one build' } or { one: false, says (what to do), detail }.
 */
export function filesSay({ html, css, page, scripts = {}, light, sand, sandExpected, home = false }) {
  const odd = [];
  if (html !== `page ${page} light ${light}`) odd.push(`the page is ${html ? '"' + html + '"' : 'without its stamp'}, its scripts page ${page} light ${light}`);
  if (css !== page) odd.push(`its style is ${css ? 'page ' + css : 'without its stamp'}`);
  for (const [file, b] of Object.entries(scripts)) if (b !== page) odd.push(`${file} is ${b ? 'page ' + b : 'without its stamp'}`);
  if (sand !== sandExpected) odd.push(`Real sand is build ${sand}, the page was written for ${sandExpected}`);
  return odd.length ? { one: false, says: `A mix of old and new files: wait 10 minutes, then ${reopenSays(home)}.`, detail: odd.join('; ') } : { one: true, says: 'one build', detail: '' };
}

/** The page's sections in its order, by the results they fill (the start's own times come with the page). */
export const SECTIONS = Object.freeze([['0', 'Start', 'start'], ['0', 'Lose the device', 'loss'], ['1', 'This device', 'device'], ['2', 'Rhythm', 'rhythm'],
  ['3', 'Costs', 'costs'], ['4', 'Thirty minutes', 'long'], ['5', 'Brighter than white', 'hdr'], ['6', 'Same picture', 'probe']].map(([n, name, key]) => Object.freeze({ n, name, key })));
/** The sections still to do, from missing()'s paths: their names in the page's order ('4 Thirty minutes'); paths of no section are left out. */
export function sectionsLeft(paths) {
  const keys = new Set((paths || []).map(p => String(p).split(/[.\s]/)[0]));
  return SECTIONS.filter(s => keys.has(s.key)).map(s => `${s.n} ${s.name}`);
}
const sectionName = key => { const s = SECTIONS.find(x => x.key === key); return `${s.n} ${s.name}`; };
/**
 * The measures that failed or were dropped: those with 'n/a: ...' in their place, not one that does not apply here (no
 * shader-f16). [{ section ('3 Costs'), what, says }], in the page's order. The long run is not among them: a run that did
 * not end by itself is still to do (leftSays).
 */
export function failedOf(r) {
  const out = [], add = (key, what, v) => { if (isNa(v) && v !== 'n/a: no shader-f16') out.push({ section: sectionName(key), what, says: v }); };
  const st = r.start || {}, lo = r.loss || {}, rh = r.rhythm || {}, c = r.costs || {}, p = r.probe || {}, ms = v => (v && typeof v === 'object' ? v.ms : v);
  add('start', 'the first frame', st.firstFrameMs);
  add('loss', 'the rebuild', lo.rebuildMs);
  add('rhythm', 'the rhythm', rh.kind);
  for (const x of Array.isArray(c.composite) ? c.composite : []) add('costs', `the composite at ${x.scale}x, ${x.precision}, ${x.optics}`, x.ms);
  for (const [k, what] of [['bakeSlice', 'a bake slice'], ['causticSlice', 'a caustic slice'], ['shadow', 'the shadow map'], ['substep', 'Real sand\'s substep'], ['grains', 'its grains'],
    ['submits', 'one submit against two'], ['blur', 'the panel\'s blur'], ['timestamps', 'timestamp-query']]) add('costs', what, ms(c[k]));
  if (Array.isArray(c.sweep)) for (const x of c.sweep) add('costs', `the sweep at ${x.scale}x, ${x.iterations} iterations`, x.ms); else add('costs', 'the sweep', c.sweep);
  add('probe', 'the probe scene', p.regions);
  return out;
}
/** Whether a burst's target was smaller than its scale (the window too large for the device's largest texture at 3x). */
export function notFit(r) {
  const c = r.costs || {}, rows = [...(Array.isArray(c.composite) ? c.composite : []), ...(Array.isArray(c.sweep) ? c.sweep : [])].concat(((r.long && r.long.bursts) || []).map(b => ({ scale: 3, used: b.used })));
  return rows.some(x => fin(x.used) && x.used < x.scale);
}
/**
 * The line in section 7: the sections still to do, or that every field is filled; with o (the page's): where each section is
 * done when it is not here (o.where: 'Home Screen' runs the thirty minutes; an iPhone, o.ios, loses the device), a long run that
 * did not end by itself (o.run: R.long.ended) still to do, the measures that failed (o.failed: failedOf's), then o.extra.
 */
export function leftSays(paths, o = {}) {
  const here = typeof o.where === 'string', failed = o.failed || [], keys = new Set((paths || []).map(p => String(p).split(/[.\s]/)[0]));
  if (typeof o.run === 'string' && o.run !== 'done' && o.run !== 'running') keys.add('long');
  const secs = SECTIONS.filter(s => keys.has(s.key)).map(s => {
    const name = `${s.n} ${s.name}`;
    if (here && s.key === 'long' && o.where !== 'Home Screen') return name + ' (on the iPhone, from the Home Screen)';
    if (here && s.key === 'loss' && !o.ios) return name + ' (on the iPhone)';
    return name;
  });
  // (a measure that failed, or was dropped, is in the results as such: nothing to do but go on with the steps; one too slow to
  // make safely on this device did not fail: it is said apart, in the same way)
  const tooSlow = f => /^n\/a: too slow to measure safely here/.test(String(f.says)), slow = failed.filter(tooSlow), bad = failed.filter(f => !tooSlow(f));
  const told = (list, what) => (list.length ? `${list.length} measure${list.length === 1 ? '' : 's'} ${what}: see ${[...new Set(list.map(f => f.section))].join(', ')}. ${list.length === 1 ? 'It is' : 'They are'} in the results: carry on.` : '');
  const fails = [told(bad, 'failed'), told(slow, `${slow.length === 1 ? 'was' : 'were'} too slow to make safely on this device`)].filter(Boolean).join(' ');
  const line = secs.length ? `Still to do: ${secs.join(', ')}.` + (fails ? ' ' + fails : '')
    : paths && paths.length ? `Not filled: ${paths.join(', ')}.` + (fails ? ' ' + fails : '')
    : fails ? `Every field is filled; ${fails}` : 'Every field is filled.';
  return line + (o.extra ? ' ' + o.extra : '');
}

/**
 * The top's guide: what follows the quick ones where the page is open, by leftSays's rule (the thirty minutes are run from the
 * Home Screen; Lose the device is done on the iPhone). where: whereOpened's; ios: an iPhone or iPad.
 */
export function guideSays({ where, ios }) {
  const home = where === 'Home Screen', then = ['section 5 (your answer)'];
  if (ios) then.push('section 0 (Lose the device)');
  if (home) then.push('section 4 (30 minutes on the charger)');
  const list = then.length < 3 ? then.join(' and ') : `${then.slice(0, -1).join(', ')}, and ${then[then.length - 1]}`;
  const elsewhere = !ios && !home ? ' Sections 0 and 4 are for the iPhone.' : !ios ? ' Section 0 is for the iPhone.' : !home ? ' Section 4 (30 minutes) is for the Home Screen.' : '';
  return `The quick ones take about 2 minutes. Then ${list}.${elsewhere} Each section below is one screen: scroll down.`;
}

/* ---- the results kept for later opens (test.mjs saves them after each section and each minute of the long run) ---- */
/**
 * Each open keeps its results under a key of its own (this prefix and its start's time), so that no open's saves overwrite
 * another's (a later open, a second tab): { stamp, opened, saved, text, copiedAt }, copiedAt once its text was copied.
 */
export const KEPT_PREFIX = 'hourglass-light-kept:';
/** At most this many opens' results are kept. */
export const KEPT_MAX = 3;
/** A time as the page says it: '14:35'. */
export function hhmm(t) { return `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`; }
const keptOk = rec => !!rec && typeof rec === 'object' && typeof rec.text === 'string' && !!rec.text && Number.isFinite(new Date(rec.saved).getTime());
/** The page build a kept record's stamp names ('page 5 light optics-1 sand 11': '5'), or ''. */
const pageOfStamp = st => (/^page (\S+) light /.exec(typeof st === 'string' ? st : '') || [])[1] || '';
/**
 * What the page offers of a kept record, or null: from another open (opened: this open's start), not yet copied, with its
 * time: { says: 'Results from an earlier open, 14:35:', text }. now: a Date. A record another build kept (an earlier page's,
 * before an update: its stamp is not this one) is offered too, and its line says which page made it ('... 14:35 (made by
 * page 5):'): its text is that page's own, with its build in its first line, and is never mixed with this open's numbers.
 */
export function offerOf(rec, stamp, opened, now = new Date()) {
  if (!keptOk(rec) || rec.opened === opened || rec.copiedAt) return null;
  const t = new Date(rec.saved);
  const day = t.toDateString() === now.toDateString() ? '' : `${t.getDate()} ${'Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split(' ')[t.getMonth()]}, `;
  const by = rec.stamp === stamp ? '' : pageOfStamp(rec.stamp) && pageOfStamp(rec.stamp) !== pageOfStamp(stamp) ? ` (made by page ${pageOfStamp(rec.stamp)})` : ' (made by another version of this page)';
  return { says: `Results from an earlier open, ${day}${hhmm(t)}${by}:`, text: rec.text };
}
/** The offers at the top: the kept records ([{ key, rec }]) offerOf offers, the newest first: [{ key, says, text }]. */
export function offersOf(list, stamp, opened, now = new Date()) {
  return (list || []).map(x => ({ key: x.key, at: keptOk(x.rec) ? new Date(x.rec.saved).getTime() : 0, o: offerOf(x.rec, stamp, opened, now) }))
    .filter(x => x.o).sort((a, b) => b.at - a.at).map(x => ({ key: x.key, says: x.o.says, text: x.o.text }));
}
/** An offer once its Copy worked: 'Results from an earlier open, 14:35: copied 14:41.' */
export function copiedSays(says, at) { return `${says} copied ${hhmm(at)}.`; }
/**
 * The kept records to remove so that at most max remain, this open's (own: its key) always kept: first those that cannot be
 * read, then those copied, then the oldest, whichever build kept them (another build's, not yet copied, is offered as this
 * build's are: an update of the page does not take an earlier page's results away). list: [{ key, rec }]. Returns keys.
 */
export function keptToDrop(list, own, stamp, max = KEPT_MAX) {
  const rest = (list || []).filter(x => x.key !== own), room = max - ((list || []).some(x => x.key === own) ? 1 : 0);
  if (rest.length <= room) return [];
  const rank = x => (!keptOk(x.rec) ? 0 : x.rec.copiedAt ? 2 : 3);
  const time = x => (keptOk(x.rec) ? new Date(x.rec.saved).getTime() : 0);
  return rest.slice().sort((a, b) => rank(a) - rank(b) || time(a) - time(b)).slice(0, rest.length - Math.max(0, room)).map(x => x.key);
}

/* ---- the long run's record while it runs, for a later open should the run be cut short ---- */
/**
 * The long run keeps where it is under a key of its open's own (this prefix and the open's start), in localStorage: a Home
 * Screen app closed, or reloaded by the system, during the run loses its sessionStorage, not this. { minute, phase, segment,
 * startedAt }. While the run is under way its page holds a Web Lock of the same name, which the browser lets go with the page.
 */
export const RUN_PREFIX = 'hourglass-light-run:';
/**
 * The long runs of other opens that did not end: list, the records ([{ key, rec }]); held, the names of the locks held now (a
 * Set: another tab's run under way holds its own); own, this open's key. Returns { cut: the keys to remove (each record whose
 * lock is not held, readable or not), last: the newest of those runs ({ minute, phase, segment }), or 'none' }.
 */
export function runsCut(list, held, own) {
  const gone = (list || []).filter(x => x.key !== own && !(held && held.has(x.key)));
  const ok = x => !!x.rec && typeof x.rec === 'object' && Number.isInteger(x.rec.minute);
  const last = gone.filter(ok).sort((a, b) => String(b.rec.startedAt || '').localeCompare(String(a.rec.startedAt || '')))[0];
  return { cut: gone.map(x => x.key), last: last ? { minute: last.rec.minute, phase: last.rec.phase, segment: last.rec.segment } : 'none' };
}

/* ---- what the page says when it cannot measure ---- */
/**
 * Section 7's note once there are results Copy results has not copied yet (a measure begun, or new results kept, since the
 * last copy): the old note ("Copied to the clipboard") and the old text below it go.
 */
export const NEW_SINCE_COPY = 'New results since your last copy: tap Copy results again.';

/** How to open the page again: a Home Screen web app has no reload button. */
export function reopenSays(home) { return home ? 'close the app and open it again' : 'reload'; }
/** When an earlier open's results are offered, they are sent first (copying anything else replaces them on the clipboard). */
const offerFirst = offer => (offer ? 'first tap Copy on the earlier results at the top and send them; then ' : '');
/** The graphics stopped by themselves: at (' at minute 3', ' during Costs', ''), offer (one is shown), home (the Home Screen). */
export function stoppedSays({ at = '', offer = false, home = false } = {}) {
  return `The graphics stopped${at}. Your results so far are kept: ${offerFirst(offer)}tap Copy results, send it, then ${reopenSays(home)}.`;
}
/** The page did not start (no WebGPU, no device, an error at the start). */
export function notStartedSays({ offer = false } = {}) { return `The page did not start: ${offerFirst(offer)}tap Copy results and send it.`; }
/** The graphics did not come back after Lose the device. */
export function notBackSays({ offer = false, home = false } = {}) {
  return `The graphics did not come back: ${offerFirst(offer)}tap Copy results, send it, then ${reopenSays(home)}.`;
}

/* ---------------------------------------------------------------------------------------- *
 *  The results
 * ---------------------------------------------------------------------------------------- */
/**
 * What stands in place of a measure that was under way when the graphics stopped by themselves (a device lost, as an
 * iPhone loses it): it is dropped, never kept as a number made on the lost device, and no rule is judged on it.
 */
export const DROPPED = 'n/a: the graphics stopped during it';
/** A field that holds what stands in place of a measure ('n/a: ...'): it failed, was dropped, or does not apply here. */
export const isNa = v => typeof v === 'string' && /^n\/a: /.test(v);
/**
 * Every field the page fills, null until it does. A field that does not apply here holds a
 * string that says so ('n/a: ...'), never null: so "every field filled" means no null is left
 * (missing). errors and log are lists that may stay empty.
 */
export function newResults() {
  return {
    meta: { page: PAGE_BUILD, light: null, lightKind: null, sand: null, sandExpected: null, files: null, sandLight: null, ua: null, where: null, standalone: null, quick: null, when: null, amount: null },
    start: { kind: null, opens: null, adapterMs: null, deviceMs: null, sandPipelinesMs: null, lightPipelinesMs: null, pipelines: null, bakeMs: null, firstFrameMs: null, history: null },
    loss: { kept: null, probe: null, rebuildMs: null, parts: null },
    device: { gpu: null, adapter: null, fallback: null, features: null, limits: null, format: null, deviceError: null, hdrMedia: null, p3: null, dpr: null, screen: null, viewport: null, realWhy: null },
    rhythm: { n: null, median: null, p95: null, hz: null, kind: null, lowPower: null },
    costs: { composite: null, bakeSlice: null, causticSlice: null, shadow: null, substep: null, grains: null, submits: null, blur: null, sweep: null, sweepSays: null, timestamps: null },
    long: { owner: null, heaviest: null, segments: null, minutes: null, bursts: null, wakeLock: null, ended: null, totals: null, hidden: null },
    hdr: { answer: null, echo: null, media: null, limitTried: null },
    probe: { w: null, h: null, regions: null, vs: null },
    crash: { lastRun: null, lost: null },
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

/**
 * What a rule says of a measure that stands as 'n/a: ...': dropped (the graphics stopped during it), not measured (too slow
 * to measure safely here) or failed, and why; the rule is not judged on it (ok: null).
 */
const naSays = (what, v) => `n/a: ${what} ` + (v === DROPPED ? 'was dropped: the graphics stopped during it' : /^n\/a: too slow to measure safely here/.test(v) ? `was not measured: ${String(v).slice(5)}` : `failed: ${String(v).slice(5)}`);
/** The plan's rules for step 1's numbers (B.7), as far as this open's results answer them. */
export function verdicts(r) {
  const v = {};
  const row = (scale, precision, optics) => (r.costs.composite || []).find(x => x.scale === scale && x.precision === precision && x.optics === optics);
  const c3 = row(3, 'f32', 'step2'), h3 = row(3, 'f16', 'step2');
  // (a window too large for 3x is measured at the scale that fits, recorded as used: not 3x, so not judged)
  v.R1 = c3 && fin(c3.ms) && fin(c3.used) && c3.used < 3 ? { ok: null, says: `n/a: too large for 3x here (the composite measured at ${c3.used.toFixed(2)}x: ${c3.ms.toFixed(2)} ms); measured again in a smaller browser, it is judged` }
    : c3 && fin(c3.ms) ? { ok: c3.ms <= 1.7, says: `the composite at 3x (step 2's optics) ${c3.ms.toFixed(2)} ms: ` + (c3.ms <= 1.7 ? 'at most 1.7 ms, so traced each frame' : 'over 1.7 ms: cache the glass sample per pose if that is cheaper, else render scale 0.8') +
      (c3.by === 'single frames' ? ' (measured by single frames: a submit\'s fixed part is in it)' : planSays(c3) ? ` (measured by bursts of ${planSays(c3)})` : '') }
    : { ok: null, says: c3 && isNa(c3.ms) ? naSays('the composite at 3x', c3.ms) : 'not measured' };
  // (f32 and f16 are compared only when both were measured the same way: a row by single frames has a submit's fixed part in it)
  v.R2 = c3 && h3 && fin(c3.ms) && fin(h3.ms) && (c3.by || 'bursts') !== (h3.by || 'bursts') ? { ok: null, says: `n/a: f32 was measured by ${c3.by || 'bursts'} and f16 by ${h3.by || 'bursts'} here (too slow for the same): not compared` }
    : c3 && h3 && fin(c3.ms) && fin(h3.ms) ? { ok: (c3.ms - h3.ms) / c3.ms >= 0.15, says: `f16 ${(100 * (c3.ms - h3.ms) / c3.ms).toFixed(0)} % faster than f32: ` + ((c3.ms - h3.ms) / c3.ms >= 0.15 ? 'f16 for colours and light sums' : 'f32 throughout') }
    : { ok: null, says: r.device && r.device.features && r.device.features['shader-f16'] === false ? 'n/a: no shader-f16 here'
      : h3 && isNa(h3.ms) && h3.ms !== 'n/a: no shader-f16' ? naSays('the f16 composite at 3x', h3.ms) : c3 && isNa(c3.ms) ? naSays('the f32 composite at 3x', c3.ms) : 'not measured' };
  const lr = r.long && r.long.totals;
  v.R3 = lr && lr.sand && lr.light ? (() => {
    const worse = lr.light.guardTrips > lr.sand.guardTrips || lr.light.heldShare > lr.sand.heldShare + 0.02;
    return { ok: !worse, says: `heat guard trips: sand only ${lr.sand.guardTrips}, with the light ${lr.light.guardTrips}; time the sand was held below real time: ${(100 * lr.sand.heldShare).toFixed(1)} % against ${(100 * lr.light.heldShare).toFixed(1)} %` + (worse ? ': the light does worse' : ': no worse with the light') };
  })() : { ok: null, says: r.long && r.long.ended === 'running' ? 'not yet: the run was under way when these results were kept' : 'not run' };
  const a = r.hdr && r.hdr.answer;
  v.R4 = a ? { ok: a === 'yes', says: a === 'yes' ? 'the bright patches glow: the excess is allowed (C4)' : `the answer was "${a}": SDR only` } : { ok: null, says: 'not asked' };
  const k = r.rhythm && r.rhythm.kind, m120 = (r.long && r.long.minutes || []).some(m => fin(m.rafMedian) && m.rafMedian < 9.6);
  v.R5 = isNa(k) ? { ok: null, says: naSays('the rhythm', k) } : k ? { ok: true, says: k === '120' || m120 ? '120 a second seen: the 60 fps drawing cap applies' : `${k === 'other' ? 'another rhythm' : k + ' a second'} at rest` + (r.rhythm.lowPower ? ' (Low Power Mode suspected)' : '') } : { ok: null, says: 'not measured' };
  const rw = r.device && r.device.realWhy;
  v.R6 = rw ? { ok: !rw.stops, says: rw.stops ? `Real sand would stop here: ${rw.says}` : 'Real sand would run here' } : { ok: null, says: 'not checked' };
  const lr2 = r.crash && r.crash.lastRun, lost = r.crash && r.crash.lost && r.crash.lost !== 'none' ? r.crash.lost : null;
  // (a loss while the run's own burst was under way: the burst runs whether the light is on or off, so "with the light off" would not help)
  v.R7 = lost && /long run/.test(lost.during || '') ? { ok: false, says: `the graphics stopped by themselves ${lost.during}` + (/burst/.test(lost.dropped || '')
      ? ', while the page was timing the light (its burst every 5 minutes), not while the glass ran: that timing runs with the light off too, so turning the light off would not help. Send these results'
      : ': repeat the run with the light off') }
    : lr2 ? { ok: lr2 === 'none', says: (lr2 === 'none' ? 'no run ended unexpectedly' : `the last run stopped at minute ${lr2.minute} (${lr2.phase}, ${lr2.segment}): repeat it with the light off`) + (lost ? `; the graphics stopped by themselves ${lost.during}` : '') } : { ok: null, says: 'not checked' };
  const st = r.start || {};
  if (fin(st.firstFrameMs)) {
    const lim = st.kind === 'cold' ? 3000 : 1000, hist = (st.history || []).filter(x => x && fin(x.firstFrameMs));
    const other = hist.filter(x => x.kind !== st.kind).slice(-1)[0];
    v.R8 = { ok: st.firstFrameMs <= lim, says: `this open was ${st.kind}: the first frame ${Math.round(st.firstFrameMs)} ms after the page began (at most ${lim})` +
      (other ? `; the last ${other.kind} open: ${Math.round(other.firstFrameMs)} ms` : `; open it again for a ${st.kind === 'cold' ? 'warm' : 'cold'} one`) };
  } else v.R8 = { ok: null, says: isNa(st.firstFrameMs) ? naSays('the first frame', st.firstFrameMs) : 'not measured' };
  const sb = r.costs && r.costs.submits;
  v.R9 = sb && fin(sb.extraPct) ? { ok: sb.extraPct <= 3, says: `two submits a frame cost ${moreLess(sb.extraPct)} than one: ` + (sb.extraPct <= 3 ? 'the light gets its own command buffer' : 'one command buffer, under the fence\'s rules') + (planSays(sb) ? ` (measured by ${planSays(sb)} frames in a row)` : '') } : { ok: null, says: isNa(sb) ? naSays('one submit against two', sb) : 'not measured' };
  const bl = r.costs && r.costs.blur;
  v.R10 = bl && fin(bl.costMs) ? { ok: !(bl.costMs > 0.5 || bl.breaks), says: `the panel's blur over the live canvas: ${bl.costMs > 0 ? `about ${bl.costMs.toFixed(2)} ms a frame of GPU time` : `nothing measurable (${bl.costMs.toFixed(2)} ms)`} (estimated)` + (bl.breaks ? ', and it breaks the rhythm' : '') + ': ' + (bl.costMs > 0.5 || bl.breaks ? 'split into a still room canvas under a glass-box canvas' : 'one canvas') } : { ok: null, says: isNa(bl) ? naSays('the panel\'s blur', bl) : 'not measured' };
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
/** A measure for the summary: a number at d decimals, or what stands in its place ('n/a: ...': it failed, or does not apply here). */
const said = (v, d = 3) => (fin(v) ? v.toFixed(d) : v === null || v === undefined ? '-' : String(v));
/** A measure kept as { ms } or as the text that stands in its place. */
const msOf = (o, d = 3) => (o && typeof o === 'object' ? said(o.ms, d) : said(o, d));
/** A burst's scale: '3x', or '3x (at 2.84x: too large for 3x here)' where its target had to be smaller (the window too large for the device's largest texture). */
const scaleOf = x => `${x.scale}x` + (fin(x.used) && x.used < x.scale ? ` (at ${x.used.toFixed(2)}x: too large for ${x.scale}x here)` : '');

/** What section 3 says where a measure stands: a number in ms, what stands in its place ('n/a: ...'), or that Stop (or a loss) came before it. */
export const STOPPED_BEFORE = 'stopped before it';
/**
 * Section 3's rows (test.mjs render) from the results' costs: [[label, value]]. A measure that was not reached (Stop, or the
 * graphics stopped by themselves, before it) says so, never "null"; one that failed or was dropped says what stands in its place.
 * tooLarge: the row's words when a burst's target was smaller than 3x (test.mjs's: this module names no page global, even in words).
 */
export function costRows(c, tooLarge = '') {
  const ms = (v, d = 3) => (typeof v === 'number' ? n(v, d) + ' ms' : v === null || v === undefined ? STOPPED_BEFORE : String(v));
  const msIn = o => (o && typeof o === 'object' ? ms(o.ms) + planNote(o) : ms(o));
  const rows = [], comp = Array.isArray(c && c.composite) ? c.composite : [];
  if (!c) return [['not measured', '']];
  for (const x of comp) rows.push([`composite ${x.scale}x${fin(x.used) && x.used < x.scale ? ` (at ${n(x.used, 2)}x)` : ''} ${x.precision} ${x.optics}`, ms(x.ms) + planNote(x)]);
  if (comp.some(x => fin(x.used) && x.used < x.scale)) rows.push(['3x', tooLarge]);
  if (c.bakeSlice) rows.push(['a bake slice', msIn(c.bakeSlice)], ['a caustic slice', msIn(c.causticSlice)], ['the shadow map', msIn(c.shadow)]);
  if (c.substep) rows.push(['Real sand\'s substep', typeof c.substep === 'object' ? `${ms(c.substep.ms)} (${c.substep.points} points)` + planNote(c.substep) : String(c.substep)], ['its grains drawn', msIn(c.grains)]);
  if (c.submits) rows.push(['one submit a frame / two', typeof c.submits === 'object' ? `${ms(c.submits.one)} / ${ms(c.submits.two)}: ${moreLess(c.submits.extraPct)}` + planNote(c.submits) : String(c.submits)]);
  if (c.blur) rows.push(['the panel\'s blur (estimated)', typeof c.blur === 'object' ? `${n(c.blur.costMs, 2)} ms a frame${c.blur.breaks ? ', breaks the rhythm' : ''}` : String(c.blur)]);
  if (c.sweepSays) rows.push(['the sweep says', c.sweepSays]);
  if (c.timestamps) rows.push(['timestamp-query', typeof c.timestamps !== 'object' ? String(c.timestamps) : c.timestamps.offered ? (c.timestamps.passes || []).map(p => `${p.label} ${n(p.ms, 3)}`).join(', ') : 'not offered']);
  return rows.length ? rows : [['not measured', '']];
}

/** Whether a run's costs were measured with bursts made smaller here (some row's plan is not the usual one, or one was too slow to measure). */
function costsSized(co) {
  const rows = [...(Array.isArray(co.composite) ? co.composite : []), co.bakeSlice, co.causticSlice, co.shadow, co.substep, co.grains, co.submits, ...(Array.isArray(co.sweep) ? co.sweep : [])];
  return rows.some(x => x && typeof x === 'object' && (planSays(x) || (isNa(x.ms) && /too slow to measure safely/.test(x.ms)))) || (isNa(co.submits) && /too slow to measure safely/.test(co.submits));
}
/** The plain-words summary (plan B.8 Brief B 7), before the JSON. */
export function summaryText(r) {
  const L = [], m = r.meta || {};
  L.push(`Light test (page ${m.page}), light ${m.light || '-'}` + (m.lightKind ? ` (the ${m.lightKind})` : '') +
    `, Real sand build ${m.sand || '-'}` + (m.sand && m.sandExpected && m.sand !== m.sandExpected ? ` (this page was written for build ${m.sandExpected}: a mix of old and new files)` : '') + (m.quick ? '. A quick run (?quick=1): its numbers mean nothing.' : '.'));
  if (m.files && m.files !== 'one build') L.push(`Its files: ${m.files}.`);
  L.push(`Opened ${m.where === 'Home Screen' ? 'from the Home Screen (a web app on its own)' : m.where === 'Safari tab' ? 'in a Safari tab' : 'in a browser tab'}; the owner is asked for both. ${m.when || ''}`.trim());
  L.push(`Browser: ${browserOf(m.ua)}. Agent: ${m.ua || '-'}`);
  if (m.sandLight) L.push(`The sand: ${m.sandLight}.`);
  const c = r.crash && r.crash.lastRun, gone = r.crash && r.crash.lost;
  if (c && c !== 'none') L.push(`The last run stopped at minute ${c.minute} (${c.phase}, ${c.segment}): it did not end by itself or by Stop.`);
  if (gone && gone !== 'none') L.push(`The graphics stopped by themselves ${gone.during} (${gone.reason}: ${gone.message}): ` +
    (gone.dropped && gone.dropped !== 'none' ? `the measure under way (${gone.dropped}) was dropped; ` : '') + 'what was measured before it is kept here.');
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
  if (isNa(s.firstFrameMs)) L.push(`Start (${s.kind}): the first frame ${s.firstFrameMs}.`);
  if (fin(s.firstFrameMs)) {
    const pl = (s.pipelines || []).slice().sort((a, b) => b.ms - a.ms)[0];
    L.push(`Start (${s.kind}: ${s.kind === 'cold' ? 'the first open of this build' : 'opened ' + s.opens + ' times'}): adapter ${n(s.adapterMs, 0)} ms, device ${n(s.deviceMs, 0)} ms; Real sand's pipelines ${n(s.sandPipelinesMs, 0)} ms, the light's ${n(s.lightPipelinesMs, 0)} ms (${(s.pipelines || []).length} in all${pl ? ', the slowest ' + pl.label + ' ' + n(pl.ms, 0) + ' ms' : ''}); the smooth bake ${n(s.bakeMs, 2)} ms; the first frame ${n(s.firstFrameMs, 0)} ms after the page began.`);
  }
  const lo = r.loss || {};
  if (lo.kept || fin(lo.rebuildMs)) L.push(`Losing the device: the last frame ${lo.kept === 'yes' ? 'stayed on screen' : lo.kept === 'no' ? 'did not stay on screen' : 'was not judged'} (the owner${lo.probe ? '; the page\'s probe: ' + lo.probe : ''}); ` +
    (isNa(lo.rebuildMs) ? `the rebuild: ${lo.rebuildMs}.` : `everything was rebuilt in ${n(lo.rebuildMs, 0)} ms.`));
  // 2 rhythm
  const rh = r.rhythm || {};
  if (isNa(rh.kind)) L.push(`Rhythm at rest: ${rh.kind}.`);
  else if (rh.kind) L.push(`Rhythm at rest: ${n(rh.median, 2)} ms between frames (p95 ${n(rh.p95, 2)}): ${rh.kind === 'other' ? n(rh.hz, 0) + ' a second' : rh.kind + ' a second'}${rh.lowPower ? ', Low Power Mode suspected' : ''}.`);
  // 3 costs
  const co = r.costs || {};
  if (co.composite) {
    // (the usual sizes, or a row of an older page: the line as it always was; bursts made smaller here: it says so, and each such row its sizes)
    const sized = costsSized(co), c3x = co.composite.find(x => x.scale === 3 && planSays(x));
    L.push(!sized ? 'Costs (bursts of 8 and 32 in one command buffer, 10 rounds, the median difference; ms each):'
      : `Costs (bursts sized to this device so that none holds the graphics over ${BURST_BUDGET_MS / 1000} s` +
        (!c3x ? '' : c3x.by === 'single frames' ? '; the composite at 3x: single frames, the median of 3' : `; the composite at 3x: ${planSays(c3x)} in one command buffer, ${c3x.rounds} rounds, the median difference`) + '; ms each):');
    L.push('  composite: ' + co.composite.map(x => `${scaleOf(x)} ${x.precision} ${x.optics} ${said(x.ms)}${planNote(x)}`).join(', '));
    L.push(`  a bake slice ${msOf(co.bakeSlice)}${planNote(co.bakeSlice)}, a caustic slice ${msOf(co.causticSlice)}${planNote(co.causticSlice)}, the shadow map ${msOf(co.shadow)}${planNote(co.shadow)}`);
    if (co.substep) L.push(typeof co.substep === 'object' ? `  Real sand: ${said(co.substep.ms)} ms a substep on ${co.substep.points} points (${co.substep.small} against ${co.substep.big} substeps), its grains drawn ${msOf(co.grains)} ms${planNote(co.grains)}` : `  Real sand's substep: ${co.substep}; its grains drawn ${msOf(co.grains)}`);
    if (co.submits) L.push(typeof co.submits === 'object' ? `  a frame (8 substeps, grains, composite) in one submit ${said(co.submits.one)}, in two ${said(co.submits.two)}: ${moreLess(co.submits.extraPct)}${planNote(co.submits)}` : `  one submit a frame against two: ${co.submits}`);
    if (co.blur) L.push(typeof co.blur === 'object' ? `  the panel's blur over the live canvas: frames done ${n(co.blur.with && co.blur.with.gpuMs, 2)} ms after submit with it, ${n(co.blur.without && co.blur.without.gpuMs, 2)} without; rhythm ${n(co.blur.with && co.blur.with.rafMedian, 2)} against ${n(co.blur.without && co.blur.without.rafMedian, 2)} ms` : `  the panel's blur: ${co.blur}`);
    if (co.sweep) L.push(Array.isArray(co.sweep) ? '  synthetic sweep: ' + co.sweep.map(x => `${scaleOf(x)} ${x.iterations} ${said(x.ms)}${planNote(x)}`).join(', ') + (co.sweepSays ? '; ' + co.sweepSays : '') : `  synthetic sweep: ${co.sweep}`);
    if (co.timestamps) L.push(typeof co.timestamps !== 'object' ? `  timestamp-query: ${co.timestamps}` : co.timestamps.offered ? '  timestamp-query (the GPU\'s own times): ' + (co.timestamps.passes || []).map(p => `${p.label} ${n(p.ms, 3)}`).join(', ') : '  timestamp-query: not offered here');
  }
  // 4 the long run (kept while it ran: where it was then; its totals come at its end), and how long the page was hidden during it
  const lg = r.long || {}, hid = lg.hidden && typeof lg.hidden === 'object' ? lg.hidden : null;
  const runOf = `at ${lg.owner ? lg.owner.shape + ', Grain ' + lg.owner.grain : '-'}, then the heaviest (${lg.heaviest ? lg.heaviest.shape : '-'}); screen wake lock ${lg.wakeLock}` +
    (hid ? (hid.times ? `; the page was hidden ${hid.times} time${hid.times === 1 ? '' : 's'}, ${n(hid.s, 0)} s in all` : '; the page was never hidden') : '');
  if (lg.ended === 'running') L.push(`The long run was under way at minute ${(lg.minutes || []).filter(x => !x.dropped).length} when these results were kept: ${runOf}.`);
  if (lg.totals) {
    L.push(`The long run (${lg.ended}): ${runOf}.`);
    for (const k of ['sand', 'light']) {
      const t = lg.totals[k];
      if (t) L.push(`  ${k === 'sand' ? 'sand only' : 'sand + light'}: ${n(t.minutes, 1)} min, ${n(t.substepsPerS, 0)} substeps a second, simulated/real ${n(t.simReal, 3)}, frames skipped ${t.skipped}, rhythm ${n(t.rafMedian, 2)} ms, held below real time ${n(100 * t.heldShare, 1)} %, heat guard trips ${t.guardTrips}`);
    }
    if (lg.bursts && lg.bursts.length) L.push('  the composite\'s burst every 5 minutes: ' + lg.bursts.map(b => `${b.phase} ${n(b.t / 60, 0)} min ` + (b.dropped ? b.dropped : `${said(b.ms)}${fin(b.ms) ? ' ms' : ''}${planNote(b)}`) + (fin(b.used) && b.used < 3 ? ` (at ${b.used.toFixed(2)}x)` : '')).join(', '));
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
  if (isNa(p.regions)) L.push(`Same picture: ${p.regions}.`);
  else if (Array.isArray(p.regions)) L.push(`Same picture (${p.w} x ${p.h}): ` + p.regions.map(x => `${x.name} ${n(x.r, 0)},${n(x.g, 0)},${n(x.b, 0)}`).join('; ') +
    (p.vs && typeof p.vs === 'object' ? `; against ${p.vs.against}: the largest difference ${n(p.vs.worst.d, 1)} (of 255) at ${p.vs.worst.name}, ${n(p.vs.mean, 1)} on average` : p.vs ? `; ${p.vs}` : ''));
  // the rules
  const v = verdicts(r);
  L.push('The plan\'s rules (B.7):');
  for (const key of ['R1', 'R2', 'R3', 'R4', 'R5', 'R6', 'R7', 'R8', 'R9', 'R10']) if (v[key]) L.push(`  ${key}: ${v[key].says}`);
  const left = missing(r), secs = sectionsLeft(left);
  L.push(left.length ? `Not filled: ${left.length} (${secs.length ? 'sections ' + secs.join(', ') + '; ' : ''}${left.slice(0, 8).join(', ')}${left.length > 8 ? ', ...' : ''})` : 'Every field is filled.');
  if (r.errors && r.errors.length) L.push('Errors: ' + r.errors.slice(0, 6).join(' | '));
  return L.join('\n');
}
/**
 * The log lines Copy results carries, LOG_LINES at most: the first LOG_HEAD (the start's: the device, the pipelines, the first
 * frame), then how many were left out, then the last ones (the page keeps more; a full run's text stays under 40,000 characters).
 */
export const LOG_LINES = 50, LOG_HEAD = 10;
/** The log as Copy results carries it. */
export function logKept(log) {
  if (!Array.isArray(log) || log.length <= LOG_LINES) return log;
  return [...log.slice(0, LOG_HEAD), `(${log.length - LOG_LINES + 1} lines left out)`, ...log.slice(log.length - (LOG_LINES - LOG_HEAD - 1))];
}
/** A number in Copy results' JSON: 6 significant digits (the measures' noise is far above that), whole numbers as they are, one that is not finite as text. */
export function jsonNumber(v) { return typeof v !== 'number' ? v : !Number.isFinite(v) ? String(v) : Number.isInteger(v) ? v : +v.toPrecision(6); }
/** Copy results: the summary, then the JSON on one line (with the verdicts, the log as logKept keeps it). */
export function resultsText(r) {
  const log = logKept(r.log);
  return summaryText(r) + '\n\n' + JSON.stringify({ ...r, log, verdicts: verdicts(r) }, (k, v) => jsonNumber(v));
}
