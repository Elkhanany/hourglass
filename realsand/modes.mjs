/*
 * Hourglass sand engine: the power modes. What the GPU does in a frame, from what the glass and
 * its clock are doing: asleep (nothing), full or calm. Pure functions on a plain state object,
 * so that the lab's Timer, the app (app-sand.mjs) and a Node test run the same code. Moved here
 * from the lab's timer.mjs, which still exports them.
 *
 *  The modes (design section 9.1, as decided on 2026-11-21: no economy mode):
 *      asleep: no GPU work. Not running and not draining, the sand still (the newest readback
 *              has at most 3 points moving faster than 2 % of a free fall over the glass) for 0.5 s, and
 *              nothing pending (a turn, a swap waiting for its flip pass). The rule's limit: a bed
 *              sliding as a whole slower than that (23 cells/s on the coarse grid at app speed)
 *              counts as still and would sleep, and stop, mid-slide; the design's second test
 *              (the fastest under 3 cells/s) cannot tell rest from such a slide, since a substep's
 *              speed jitters on a bed at rest (main.mjs modeFor). A test of the surfaces (the
 *              tally's per-column surface unchanged over 0.5 s) would; it is for Gate A;
 *      full:   60 frames a second, auto Hz on. While the glass is moved or held, turned,
 *              poured, felt motion is over the thresholds below, in the first 2 s of a run, in
 *              the tail and at the end, and for 2 s after any of these;
 *      calm:   running (or draining, or the sand still moving), none of the above: 30 frames a
 *              second at the same substep rate (480 Hz), auto Hz off. Calm is entered only
 *              while auto Hz is at the base rate, so a change of mode never changes the
 *              substep rate. Its substeps may run between its pictures too (runMsFor: the app's
 *              loop does, from 2026-12, so that a sample is in the sand within a frame and no
 *              run is two frames' work; the lab's Timer runs them with each picture).
 *    Felt motion that counts (design 9.1), in the frame it comes: the glass's acceleration
 *    |a| >= 0.05 g at any moment since the last frame (felt.peak, else felt.a), turning
 *    |w| >= 0.5 rad/s or |alpha| >= 5 rad/s^2; or a lean that changes by 0.15 degree within
 *    50 ms (TURN_DEG, TURN_MS: 3 degrees a second kept up for three frames). A phone held in the
 *    hand passes the app's own idle thresholds every frame, so these are coarser: its tremor
 *    (0.02 g, 0.2 rad/s, 2 rad/s^2, a sway of half a degree either way in 2 s: 0.1 degree in
 *    50 ms) stays under each of them, and through motion.js's dead zone (0.06 g) reads no
 *    acceleration at all. Full is then kept for HOLD_MS after the last such frame, which is all
 *    the hysteresis there is: a lower level to stay full by would be the tremor's own, and a held
 *    phone would never be calm again.
 *    Until 2026-12 the thresholds counted only once held for 0.3 s (FELT_MS), a lean only from
 *    3 degrees within 0.5 s, and at once only a jolt of 0.3 g. Measured on the adapter with a mock
 *    chip (tools/test/realsand-latency.test.js, which keeps that rule as its control), from the
 *    first sample that carries the motion to the run that uses it: a glass asleep answered a
 *    push of 0.1 g after 300 to 308 ms and a lean of 5 degrees a second after 208 ms (30 degrees
 *    a second: 42 ms); a running glass left alone drew that push at 30 frames a second for its
 *    first 300 ms and the slow lean for as long as it lasted. Now: the push in its own frame
 *    (0 to 8 ms, asleep and calm alike), the fast lean in its own frame (its turning is over
 *    0.5 rad/s), the slow lean after 42 ms (it cannot be told from the hand's sway sooner, and
 *    0.15 degree moves no sand), and calm's 30 frames a second only for what stays under the
 *    thresholds.
 *    JOLT_G (0.3 g) is no longer a threshold of its own: it names the reason ('jolt', beside
 *    'felt motion') in the report. Asleep, the glass also wakes once its lean has changed by more
 *    than 1 degree since it fell asleep (design 9.1: the app's wakeAll), however slowly.
 *    FELT_MS, LEAN_MS and LEAN_DEG are kept for the app's own question (RealSand.motionActive:
 *    was the glass shaken, so that the neck may have starved): motion held 0.3 s, or a lean of
 *    3 degrees within 0.5 s. The mode does not wait for them.
 *    The heat guard: in mode 'auto', when the simulated time stays under 0.6 of real time for
 *    20 s in a row while full (any other frame starts the count again), the glass runs calm until
 *    the run ends or the mode is set again.
 *
 * Part of the Hourglass project. License: GPL-3.0.
 */

export const MODES = {
  HOLD_MS: 2000,        // full for this long after anything that asks for it
  START_MS: 2000,       // the first 2 s of a run are full
  ACC_G: 0.05, W: 0.5, ALPHA: 5,   // felt motion: counts in the frame it comes
  TURN_MS: 50, TURN_DEG: 0.15,     // a lean that changes this much within this long: the glass is being turned
  WAKE_DEG: 1,          // asleep: a change of lean since it fell asleep that wakes it, however slow
  JOLT_G: 0.3,          // felt motion this strong is called a jolt in the report
  FELT_MS: 300,         // the app's own motion (motionActive): felt motion held this long,
  LEAN_MS: 500, LEAN_DEG: 3,       // or a lean of this much within this long
  STILL_MS: 500,        // asleep once still this long
  CALM_FPS: 30,         // calm's pictures a second
  CALM_RUN_FPS: 60,     // calm's runs of substeps a second, at most (a loop that runs them between its pictures)
  GUARD_RATIO: 0.6, GUARD_MS: 20000
};

/** A mode chooser's state. */
export function newModes() {
  return { mode: 'full', busyUntil: -Infinity, leans: [], stillSince: null, slowSince: null, sleepLean: null,
    guard: false, guardAt: null, ms: { full: 0, calm: 0, asleep: 0 }, last: null, why: '', changes: 0 };
}
/**
 * Forget the history: a new bed (full for hold ms, HOLD_MS by default, while it settles), or a new
 * setting (hold 0: the rules apply at once).
 */
export function modesReset(m, now = 0, hold = MODES.HOLD_MS) {
  Object.assign(m, { busyUntil: now + hold, leans: [], stillSince: null, slowSince: null, sleepLean: null, guard: false, guardAt: null });
  return m;
}

/**
 * Whether the lean (rad) at now (ms) has changed by TURN_DEG within TURN_MS: leans is the caller's
 * own list of { t, v }, kept here. Only what was seen within TURN_MS counts: after a gap (a glass
 * asleep whose frames were not run) the first lean seen is where the count starts, not a change.
 */
export function leanTurned(leans, now, lean) {
  leans.push({ t: now, v: lean || 0 });
  while (leans.length > 1 && now - leans[0].t > MODES.TURN_MS) leans.shift();
  let lo = Infinity, hi = -Infinity;
  for (const l of leans) { lo = Math.min(lo, l.v); hi = Math.max(hi, l.v); }
  return (hi - lo) * 180 / Math.PI >= MODES.TURN_DEG;
}

/**
 * The mode for this frame. o: {
 *   now (ms), setting ('auto' | 'full' | 'calm'),
 *   busy: something asks for full now (a turn, a finger on the glass, a pour, the run's start,
 *         its tail and end, a swap waiting for its flip pass) - a reason string or '';
 *   felt: { a (g), w (rad/s), alpha (rad/s^2), lean (rad) } the glass's felt motion now, and
 *         peak (g): the largest a since the last frame (a push between two frames);
 *   active: the glass is running or draining, or the sand is not still;
 *   still: the newest readback shows the sand still; pending: a swap or a transfer is owed;
 *   ratio: simulated over real time over the last second (NaN: not known);
 *   atBase: auto Hz is at the base rate
 * }. Returns the mode, with m.why the reason.
 */
export function chooseMode(m, o) {
  const now = o.now, M = MODES;
  // felt motion counts in the frame it comes (peak: the hardest since the last frame); a lean that
  // changes by 0.15 degree within 50 ms
  const f = o.felt || { a: 0, w: 0, alpha: 0, lean: 0 };
  const a = Math.max(f.a || 0, f.peak || 0);
  const over = a >= M.ACC_G || Math.abs(f.w) >= M.W || Math.abs(f.alpha) >= M.ALPHA;
  const turned = leanTurned(m.leans, now, f.lean);
  let why = o.busy || '';
  if (!why && over) why = a >= M.JOLT_G ? 'jolt' : 'felt motion';
  if (!why && turned) why = 'lean';
  // asleep: a change of lean of more than 1 degree since it fell asleep wakes it, however slow
  if (!why && m.mode === 'asleep' && m.sleepLean !== null) {
    const d = (f.lean || 0) - m.sleepLean;
    if (Math.abs(Math.atan2(Math.sin(d), Math.cos(d))) * 180 / Math.PI > M.WAKE_DEG) why = 'lean since asleep';
  }
  if (why) m.busyUntil = now + M.HOLD_MS;
  // stillness, for sleep
  if (o.still && !o.active && !o.pending) { if (m.stillSince === null) m.stillSince = now; } else m.stillSince = null;
  let mode;
  if (o.setting === 'full') { mode = 'full'; m.why = 'set'; }
  else if (o.setting === 'calm') { mode = 'calm'; m.why = 'set'; }
  else if (!o.active && !why && now >= m.busyUntil && m.stillSince !== null && now - m.stillSince >= M.STILL_MS) { mode = 'asleep'; m.why = 'still'; }
  else if (m.guard && o.active) { mode = 'calm'; m.why = 'heat guard'; }
  else if (why || now < m.busyUntil) { mode = 'full'; m.why = why || 'just now'; }
  else if (!o.atBase) { mode = 'full'; m.why = 'auto Hz above the base'; }
  else { mode = 'calm'; m.why = 'calm'; }
  // the heat guard (auto only): full and slower than 0.6 of real time for 20 s in a row; any
  // other frame (calm, asleep, a ratio not known or at 0.6 and above) starts the count again
  if (o.setting === 'auto' && mode === 'full' && Number.isFinite(o.ratio) && o.ratio < M.GUARD_RATIO) {
    if (m.slowSince === null) m.slowSince = now;
    if (!m.guard && now - m.slowSince >= M.GUARD_MS && o.active) { m.guard = true; m.guardAt = now; mode = 'calm'; m.why = 'heat guard'; }
  } else m.slowSince = null;
  // the lean at the moment it fell asleep
  if (mode !== 'asleep') m.sleepLean = null;
  else if (m.mode !== 'asleep' || m.sleepLean === null) m.sleepLean = f.lean || 0;
  if (m.last !== null) m.ms[m.mode] += Math.max(0, Math.min(250, now - m.last));
  if (mode !== m.mode) m.changes++;
  m.last = now; m.mode = mode;
  return mode;
}

/** The time between frames drawn in a mode: calm draws every other frame of a 60 Hz display. */
export function frameMsFor(mode, displayMs) {
  return mode === 'calm' ? Math.max(displayMs, 1000 / MODES.CALM_FPS) : displayMs;
}
/**
 * The time between runs of substeps in a mode, for a loop that runs calm's substeps between its
 * pictures too (the app's, app-sand.mjs _submit): every frame, but in calm no more than
 * CALM_RUN_FPS times a second (every other frame of a 120 Hz display).
 */
export function runMsFor(mode, displayMs) {
  return mode === 'calm' ? Math.max(displayMs, 1000 / MODES.CALM_RUN_FPS) : displayMs;
}
