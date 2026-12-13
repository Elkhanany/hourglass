/*
 * Hourglass light lab: the sand3d trial's frame rate on the phone, in one tap (sand3d-fps.html).
 * The owner's rule is "no loss of frame rate", and only the phone can answer it. Page 3 found the light at today's
 * quality far too slow on the owner's iPhone at every size tried, so "does the 3D sand cost frame rate" could not be
 * asked there: it can only be answered at a setting where the flat sand keeps up. This page (page 5) climbs a short
 * ladder of cheaper settings at small sizes, with the sand's full 8 substeps every frame, measures the sand alone as a
 * control, and lists what each part of the light costs.
 *
 * Size k: the canvas is round(view.w k) x round(view.h k) px (CSS px times k, not the device's pixels), its CSS box
 * unchanged; the light is given the same (setSize dpr k). The page boots and idles at k 1 with today's light. A size or
 * a quality changes only with the live loop paused and nothing in flight, awaited.
 *
 * The ladder (LADDER), cheapest first: the light turned down at k 0.6; the light turned down at k 1; today's light at
 * k 1. One tap runs: the sand alone; the sand alone with the app's own sand layer; each rung as flat, 3D, 3D, flat;
 * the sand alone again; the graphics chip's own pass times; the list of parts. A part (one drawing, once):
 *  a. setQuality, a fresh fill, the queue awaited;
 *  b. two frames alone, each awaited (8 substeps, the grains, the light into an offscreen texture; the light's clock
 *     600 ms on, so the sand's occupancy is due). The first over FIRST_MAX_MS: not measured (in WebKit a pipeline's
 *     Metal state is made at first use: never a blame). The second over SLOW_MS: too slow;
 *  c. the live loop to the canvas, exactly 8 substeps every drawn frame, at most 2 frames in flight: SETTLE_MS
 *     uncounted, then until the light has no slice left (SETTLE_MAX_MS at most), then a window of WINDOW_MS: ms a frame
 *     = (last drawn - first drawn) / (drawn - 1). A frame done over SLOW_MS after its submit: 1 in flight from then;
 *     three such in a row: too slow;
 *  d. paused, twice: T1 = one frame alone, TN = N back to back (N = clamp(floor(300 / T1), 2, 12); T1 over SLOW_MS:
 *     too slow), each group awaited, then the readbacks awaited, untimed.
 * A trip (too slow, or a first frame over its limit) ends its rung and the climb. No rung begins over 55 s after the tap,
 * no item of the parts list over 80 s after it.
 *
 * The arithmetic is in `calc`, pure (the suite runs it on made-up numbers). Per drawing at a rung: a window is held when
 * its ms a frame is over max(17.2, display / 0.97); win = the mean of its windows; A = the median of (TN - T1) / (N - 1),
 * E = max(0, median T1 - A), cost = A + E / 30. Class: too slow; else does not keep up when win is held; else keeps up.
 * The large line is the first that holds of: the sand alone is too slow; the 3D sand costs frame rate (at a rung the
 * flat sand keeps up with no window held, and the 3D is too slow or held in both windows by over EDGE_MS); the 3D sand
 * fits in a frame; the light is too slow; could not tell.
 *
 * The watchdog: WebKit ends its graphics process when a command buffer has not completed 3 s after its commit, the wait
 * in the queue counted. So nothing here queues over about 0.8 s of GPU work: this page counts its own frames in flight
 * (fl), first frames go alone, a group is at most 12 frames or 96 units of a part, and each group is awaited before the
 * next. An await of the graphics with no answer for 5 s (a setQuality or a setSize: 20 s) stops the run, said as that.
 * After a loss this page makes no call on the device or its objects, not even destroy. When it was lost and where
 * the run was are written at once; the next open makes no device for 20 s; the next run, once, leaves out the step that
 * stopped (skipOf).
 *
 * Switches, each said in the report: ?only=flat (no 3D sand), ?cost=0 (no step d, no pass times, no parts list),
 * ?ledger=0, ?still=1 (the solver stopped once the sand has settled), ?tier=N (passed as sand3d.tier), ?offscreen=1 (the
 * light draws into a texture: headless browsers lose the device presenting one). ?quick=1 (the smoke run's, on a
 * computer without a GPU; its figures mean nothing): the canvas at a tenth of k, short windows, the guards read 0;
 * with it ?guards=1 (the guards read the true time: tools/test/light-sand3d-fps.test.js), ?slow=rung,drawing,ms[,step]
 * (the guards read ms there), ?cap=x (the two time limits times x), ?stall=ms (how long an await of the graphics may go
 * unanswered), and the hooks on window.__fps (loseAt, calc, ...).
 *
 * Hosts read nothing of the light but its API (tools/test/light-unit.test.js, hostPeeks). This page
 * imports test-gpu.mjs for the device (openDevice) and the pass timer (passTimer), read only.
 *
 * Part of the Hourglass project. License: GPL-3.0-or-later. Real sand's solver derives from Smoosh
 * (MIT) and EA's PB-MPM (BSD-3-Clause): see ../../realsand/LICENSES.md.
 */
import { createLight, LIGHT_BUILD } from './engine/light.mjs';
import { defaultScene, sunState, moonState } from './engine/scene.mjs';
import './engine/pose.js';                  // (a classic script's piece: HourglassLight.pose on the global object)
import * as M from './measure.mjs';
import * as HW from './host-web.mjs';
import * as G from './test-gpu.mjs';
import { buildGlass } from '../../realsand/glass.mjs';
import { Solver, ShaderLibrary, MATERIALS } from '../../realsand/solver.mjs';
import { palette } from '../../realsand/palette.mjs';
import { PPC, makeFill, packParticles } from '../../realsand/fill.mjs';
import { GrainRenderer, FLIGHT, exposure } from '../../realsand/grains.mjs';
import { ALLOW_SHUT, NECK_ON } from '../../realsand/valve.mjs';
import { BUILD } from '../../realsand/build.mjs';
import { CELLS_AT_Q1, SET } from '../../realsand/app-sand.mjs';

const Q = new URLSearchParams(location.search);
const QUICK = Q.get('quick') === '1', STILL = Q.get('still') === '1';
/** ?offscreen=1: the light draws into a texture, the canvas left unconfigured (a headless browser loses its device presenting one; test.mjs's switch). */
const OFFSCREEN = Q.get('offscreen') === '1';
const TIER = Q.has('tier') && Number.isFinite(+Q.get('tier')) ? +Q.get('tier') : null;
/** Switches for narrowing a failure down by hand, each said in the report: ?only=flat (the 3D sand never asked for),
 *  ?cost=0 (no step d, no pass times, no parts list), ?ledger=0 (this page's device not wrapped: nothing counted). */
const ONLY_FLAT = Q.get('only') === 'flat', NO_COST = Q.get('cost') === '0', LEDGER = Q.get('ledger') !== '0';
/**
 * The limits (ms). A frame over SLOW_MS is too slow to measure here: two such in flight would queue over 0.8 s, and
 * WebKit's watchdog ends the graphics process at 3 s. A drawing's first frame may take FIRST_MAX_MS (its pipelines' Metal
 * state is made then). A 3D sand held by under EDGE_MS over the display's frame is "at the edge", not a loss of frame rate.
 */
const SLOW_MS = 400, FIRST_MAX_MS = 1500, EDGE_MS = 1.0;
/** In flight: frames in the live loop, frames in one group of step d, units in one group of the parts list. */
const FLIGHT_MAX = 2, GROUP_MAX = 12, UNITS_MAX = 96;
/** The live loop of a part, ms: uncounted, then at most this much more while the light has slices left, then the window (the sand alone: its own). */
const SETTLE_MS = QUICK ? 200 : 400, SETTLE_MAX_MS = QUICK ? 600 : 2000, WINDOW_MS = QUICK ? 600 : 2000, SAND_WINDOW_MS = QUICK ? 600 : 1000;
/** Step d's rounds: a drawing's part, the sand alone, an item of the parts list. */
const ROUNDS = 2, SAND_ROUNDS = 3, ITEM_ROUNDS = 3;
/** A parts group is doubled while it takes under this (ms), up to UNITS_MAX units. */
const UNITS_MIN_MS = 150;
/** ?quick=1&cap=x: the two time limits times x (the suite's "the time ran out"). */
const CAP = QUICK && Q.has('cap') && +Q.get('cap') > 0 ? +Q.get('cap') : 1;
/** No rung begins over RUNG_LIMIT_MS after the tap; no item of the parts list over PARTS_LIMIT_MS. */
const RUNG_LIMIT_MS = 55000 * CAP, PARTS_LIMIT_MS = 80000 * CAP;
/** ?quick=1: the guards read 0 (a software adapter's frames mean nothing); with ?guards=1 the true time (the suite's modelled queue). */
const GUARDS = !QUICK || Q.get('guards') === '1';
/**
 * ?quick=1&slow=rung,drawing,ms[,step]: there the guards read ms. rung: 0, 1, 2 or sand; drawing: flat, 3d or both;
 * step: b (the two frames alone), c (the live loop) or d (T1), default all.
 */
const SLOW = (() => {
  if (!QUICK || !Q.has('slow')) return null;
  const [rung, drawing, ms, at] = String(Q.get('slow')).split(',');
  return +ms > 0 ? { rung: rung === 'sand' ? 'sand' : +rung, drawing: drawing || 'both', ms: +ms, at: at || '' } : null;
})();
/**
 * A "done" that never comes while the device is not lost: an await of the queue is given STALL_MS, one of a setQuality or
 * a setSize four times that; then the run stops and says so (WebKit's watchdog would end the graphics process at 3 s of a
 * command buffer, which is told as a loss; this is for whatever is not). ?quick=1: a minute (SwiftShader's first frames
 * take seconds), or ?stall=ms.
 */
const STALL_MS = !QUICK ? 5000 : Q.has('stall') && +Q.get('stall') > 0 ? +Q.get('stall') : 60000, SETUP_STALL_MS = 4 * STALL_MS;
/** After a lost device no device is made for this long (two crashes of the graphics process more than 30 s apart; more than 2 in 30 s end every web page). */
const LOSS_WAIT_MS = 20000;
/** The light's clock in a group, ms a frame: a frame at 60 a second, a little over. */
const STEP_MS = 16.7;
/** Real sand's substeps in every frame of a run (480 a second at 60 frames a second): the app's full pace. */
const SUBSTEPS = 8;
/** ?quick=1: the canvas at this share of k (a software adapter's composite costs seconds a frame at full size). */
const QUICK_SCALE = 0.1;
/** ?still=1: the solver runs this long (sand seconds, the neck shut) after a fill, then stops (?quick=1: it does not run at all, the sand left as filled). */
const STILL_S = QUICK ? 0 : 1.5;
/** A frame at 60 a second. */
const FRAME_MS = 16.7;
/** The display's frame at or above this (ms): drawing at 30 a second, as Low Power Mode makes an iPhone. */
const LOW_POWER_MS = 25;
/** This page's own stamp, in the copied text: raised whenever what it measures or how changes. */
const PAGE_STAMP = 'frame-rate page 5';
const LOW_SAYS = 'This phone is drawing at 30 frames a second: Low Power Mode may be on. Turn it off and measure again.';
const F_SAYS = 'A frame has 16.7 ms.';
const STEPS_SAY = 'Every frame here does the sand\'s full 8 steps. The app does fewer when a frame is slow: its sand slows down before its picture does.';

const $ = id => document.getElementById(id);
const P = globalThis.HourglassPhysics;       // glass/shapes.js: makeGeometry, profile
const Pose = globalThis.HourglassLight.pose; // engine/pose.js: poseFor
const sleep = ms => new Promise(r => setTimeout(r, ms));
const nowMs = () => performance.now();
const n = M.n;
const fin = v => typeof v === 'number' && Number.isFinite(v);
const mean = a => { const v = a.filter(fin); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : NaN; };

/* ---- the glass and the light, as test.mjs has them ---- */
const APP_G = 3300, REAL_HEIGHT_MM = 110, RC = 0.36, FULL = 0.78, GATE_S = 0.5;
const MATERIAL = MATERIALS.coarse;
const SHUT = () => ({ flip: false, vcap: 0, allow: new Float32Array([ALLOW_SHUT]), flags: NECK_ON });
const SCENE = defaultScene();
const SUN = sunState(SCENE), MOON = moonState(SCENE, 'neutral');
const EDGE = [0xec / 255, 0xe9 / 255, 0xe2 / 255];
const TONES = HW.toneTable(palette('coarse'));
/** The 3D sand: the trial's body, upright, no layers (round 2 reads tiltDeg and rev; ?tier=N passed as sand3d.tier). */
const SAND3D = Object.freeze({ tiltDeg: 0, layers: false, ...(TIER !== null ? { tier: TIER } : {}) });
/**
 * The qualities. setQuality merges what it is given into what it has, so every one here is a whole object: BASE's
 * keys, the optics, the precision and sand3d. down: the light turned down (no optics of the glass, a smaller shadow map);
 * today: the test page's live quality.
 */
const BASE = Object.freeze({ shadowSize: 512, causticSpacing: 0.5, causticTexel: 1.5, photonsPerSlice: 16384, debug: 0 });
const QUAL = Object.freeze({
  down: Object.freeze({ ...BASE, optics: 'core', precision: 'f32', shadowSize: 256 }),
  today: Object.freeze({ ...BASE, optics: 'step2', precision: 'f32' })
});
const qualityOf = (q, drawing, more) => ({ ...QUAL[q], ...(more || {}), sand3d: drawing === '3d' ? SAND3D : null });
/** The ladder, cheapest first: a name for a card, the same in a sentence, the size, the quality. */
const LADDER = Object.freeze([
  Object.freeze({ name: 'Light turned down, small', plain: 'the light turned down, at a small size', k: 0.6, q: 'down' }),
  Object.freeze({ name: 'Light turned down', plain: 'the light turned down', k: 1, q: 'down' }),
  Object.freeze({ name: 'Today\'s light', plain: 'today\'s light', k: 1, q: 'today' })
]);
/** A rung's drawings in order: the order cancels warming and drift (?only=flat: the flat sand twice). */
const ORDER = ONLY_FLAT ? [['flat', 1], ['flat', 2]] : [['flat', 1], ['3d', 1], ['3d', 2], ['flat', 2]];
const NAME = { flat: 'Flat sand', '3d': '3D sand' }, LOWER = { flat: 'flat sand', '3d': '3D sand' };
/**
 * The parts list (rule 9): a job of light.bench, at a quality, flat unless said. Each: [job, quality, drawing, more, name].
 * The caustic slice's figure is G (the large line's sentence).
 */
const ITEMS = [
  ['composite', 'today', 'flat', null, 'the picture, today\'s light, flat sand'],
  ['composite', 'today', '3d', null, 'the picture, today\'s light, 3D sand'],
  ['composite', 'down', 'flat', null, 'the picture, the light turned down, flat sand'],
  ['composite', 'down', '3d', null, 'the picture, the light turned down, 3D sand'],
  ['shadow', 'today', 'flat', null, 'the shadow map, today\'s light'],
  ['shadow', 'down', 'flat', null, 'the shadow map, the light turned down'],
  ['caustic-slice', 'today', 'flat', null, 'one slice of the light through the glass, today\'s light'],
  ['composite', 'today', 'flat', { precision: 'f16' }, 'the picture in half precision (f16), flat sand'],
  ['composite', 'today', '3d', { precision: 'f16' }, 'the picture in half precision (f16), 3D sand'],
  ['composite', 'today', 'flat', { optics: 'step3' }, 'the picture with the next step\'s optics (step3), flat sand'],
  ['composite', 'today', '3d', { optics: 'step3' }, 'the picture with the next step\'s optics (step3), 3D sand'],
  ['composite', 'today', 'flat', { debug: 1 }, 'the picture with debug 1, flat sand'],
  ['composite', 'today', '3d', { debug: 1 }, 'the picture with debug 1, 3D sand']
].filter(it => !ONLY_FLAT || it[2] === 'flat').map(([job, q, drawing, more, name]) => ({ job, q, drawing, more, name }));

/* ---- the arithmetic, pure (window.__fps.calc with ?quick=1: the suite's made-up numbers) ---- */
const calc = {
  SLOW_MS, FIRST_MAX_MS, EDGE_MS, FRAME_MS,
  /** How many frames back to back after a frame alone took T1: none over SLOW_MS; else about 300 ms' worth, 2 to 12. */
  nFor(T1) { return !(T1 <= SLOW_MS) ? 0 : Math.max(2, Math.min(GROUP_MAX, Math.floor(300 / T1))); },
  /** A window is held (the drawing did not keep up with the screen) when its ms a frame is over max(17.2, display / 0.97). */
  held(ms, display) { return fin(ms) && ms > Math.max(17.2, (fin(display) ? display : FRAME_MS) / 0.97); },
  /**
   * A window from its animation frames [{ t, drawn }]: frames, drawn, ms a frame = (last drawn - first drawn) / (drawn - 1),
   * the display's mean frame, held. Under 3 frames drawn that figure is no rate (two frames sent one after the other read
   * as one display frame): ms a frame is then the window's span over the frames drawn (few: true).
   */
  windowOf(rows) {
    const d = rows.filter(r => r.drawn).map(r => r.t), all = rows.map(r => r.t), span = all.length > 1 ? all[all.length - 1] - all[0] : NaN;
    const few = d.length < 3, ms = few ? (d.length ? span / d.length : NaN) : (d[d.length - 1] - d[0]) / (d.length - 1), display = all.length > 1 ? span / (all.length - 1) : NaN;
    return { frames: rows.length, drawn: d.length, ms, display, held: calc.held(ms, display), few };
  },
  /**
   * The cost from rounds [{ T1, TN, N }]: A = the median of (TN - T1) / (N - 1), E = max(0, median T1 - A) (what a frame
   * alone carries beyond a plain one: the occupancy, the await's fixed part), cost = A + E / 30 (the occupancy comes due
   * about every 30th frame), step S = 16.7 / (smallest N - 1). No cost (has false): under 3 rounds, A not above 0, or a
   * cost over 16.7 with no window held (the frames drawn say it kept up: the cost is not believed). withE false: cost = A.
   */
  costOf(rounds, anyHeld, withE = true) {
    const ok = (rounds || []).filter(r => r && fin(r.T1) && fin(r.TN) && r.N >= 2);
    const A = M.median(ok.map(r => (r.TN - r.T1) / (r.N - 1))), E = withE ? Math.max(0, M.median(ok.map(r => r.T1)) - A) : 0;
    const cost = A + E / 30, S = ok.length ? FRAME_MS / (Math.min(...ok.map(r => r.N)) - 1) : NaN;
    const has = ok.length >= 3 && A > 0 && !(cost > FRAME_MS && !anyHeld);
    return { A, E, cost, S, rounds: ok.length, has };
  },
  /**
   * A drawing at a rung from its parts [{ win, rounds, trip }]: win and display (the means of its windows), held (how
   * many windows), the cost, and its class: slow (a trip M2), notmeasured (a first frame over its limit, M3, or no
   * window), nofit (win is held), fits. edge: nofit by under EDGE_MS. over: slow, or held in both windows by over
   * EDGE_MS. x: the figure a sentence gives (win; for a slow drawing the frame that tripped it).
   */
  drawingOf(parts, withE = true) {
    const ps = (parts || []).filter(Boolean), wins = ps.filter(p => p.win && fin(p.win.ms)).map(p => p.win);
    const win = mean(wins.map(w => w.ms)), display = mean(wins.map(w => w.display)), heldN = wins.filter(w => w.held).length;
    const tp = ps.find(p => p.trip), trip = tp ? tp.trip : null;
    const cost = calc.costOf([].concat(...ps.map(p => p.rounds || [])), heldN > 0, withE);
    const cls = trip ? (trip.kind === 'M2' ? 'slow' : 'notmeasured') : !wins.length ? 'notmeasured' : calc.held(win, display) ? 'nofit' : 'fits';
    const edge = cls === 'nofit' && win < display + EDGE_MS;
    const over = cls === 'slow' || (cls === 'nofit' && wins.length >= 2 && heldN === wins.length && win > display + EDGE_MS);
    return { cls, win, display, windows: wins.length, heldN, trip, cost, edge, over, x: cls === 'slow' ? trip.ms : win };
  },
  /**
   * What the 3D sand adds at a rung: by the frames drawn (both do not keep up: win3D - winFlat); else by the work alone
   * (both have a cost: cost3D - costFlat; under the larger step S, or below 0: none that shows); else null.
   */
  addsOf(flat, d3) {
    if (!flat || !d3) return null;
    if (flat.cls === 'nofit' && d3.cls === 'nofit') { const ms = d3.win - flat.win; return { by: 'frames', ms, pct: 100 * ms / flat.win, none: false }; }
    if (flat.cost.has && d3.cost.has) {
      const ms = d3.cost.cost - flat.cost.cost, S = Math.max(flat.cost.S, d3.cost.S);
      return { by: 'work', ms, pct: 100 * ms / flat.cost.cost, S, none: ms < S };
    }
    return null;
  },
  /**
   * The large line, the first that holds. sand: the first sand alone (drawingOf); rungs: [{ flat, d3 }] in the ladder's
   * order, only those run; lowPower. { id, says, cls (the line's colour), rung (its index in rungs, or -1) }.
   */
  largeLine({ sand, rungs, lowPower }) {
    const L = (id, says, cls, rung = -1) => ({ id, says, cls, rung });
    const rs = (rungs || []).map((r, i) => ({ ...r, i })).filter(r => r.flat);
    if (lowPower) return L(4, 'Could not tell: measure again', '');
    if (sand && (sand.cls === 'nofit' || sand.cls === 'slow')) return L(0, 'The sand alone is too slow on this phone', 'nofit');
    const costs = rs.find(r => r.flat.cls === 'fits' && r.flat.heldN === 0 && r.d3 && r.d3.over);
    if (costs) return L(1, 'The 3D sand costs frame rate', 'nofit', costs.i);
    const fits = rs.slice().reverse().find(r => r.flat.cls === 'fits' && r.d3 && (r.d3.cls === 'fits' || r.d3.edge));
    if (fits) return L(2, 'The 3D sand fits in a frame', 'fits', fits.i);
    if (rs.length && rs.every(r => r.flat.cls === 'nofit' || r.flat.cls === 'slow')) return L(3, 'The light is too slow on this phone', 'nofit', rs[0].i);
    return L(4, 'Could not tell: measure again', '');
  },
  /** A pass-time frame is trusted when every time is finite and not below 0, and their sum sits between 0.2 (wall - 34) and 1.5 wall + 2. */
  passTrusted(times, wall) {
    const sum = times.reduce((s, t) => s + t, 0);
    return times.length > 0 && times.every(t => fin(t) && t >= 0) && fin(wall) && sum >= 0.2 * Math.max(0, wall - 34) && sum <= 1.5 * wall + 2;
  }
};

/* ---- state ---- */
let gpu = null, device = null, format = 'bgra8unorm', solver = null, light = null, grainsL = null, ctx = null, glass = null, offTex = null;
const canvas = $('scene');
const sandCanvas = { width: 1, height: 1, getContext: () => null };
const view = { w: 390, h: 844, dpr: 1, s0: 1, cx: 195, cy: 422 };
/**
 * The live loop. mode: 'light' (the sand and the light, to the canvas) or 'sand' (the sand alone: no light.encode, no
 * canvas texture). cap: the most frames in flight now (1 after a pause until a frame under SLOW_MS is seen, and from a
 * frame over it on; else FLIGHT_MAX). run: a run's part is being measured (exactly SUBSTEPS substeps a frame; its guard
 * reads gms and trips through onTrip). token: frames submitted before the last pause are not counted after it.
 */
const live = { on: false, lastNow: 0, simTime: 0, gateUntil: 0, raf: [], kfHold: 1, litFrame: 0, fresh: true, slices: Infinity, sink: null,
  firstSent: false, lightOn: true, mode: 'light', cap: 1, slowSeen: false, over: 0, token: 0, gms: null, onTrip: null };
let busy = false;
/** The size the drawing has now (k), and the light's sand layer as last read (never read after a loss). */
let kNow = 1, layerNow = null;
/** This page's own frames in flight: n now, the most ever, the most in one group. */
const fl = { n: 0, max: 0, group: 0 };
/** A frame (or a unit of the parts list) was just submitted: in flight until its work is done. Resolves with its ms, submit to done. */
function inFlight() {
  const tSub = nowMs();
  fl.n++; fl.max = Math.max(fl.max, fl.n);
  return device.queue.onSubmittedWorkDone().then(() => { fl.n = Math.max(0, fl.n - 1); return nowMs() - tSub; }, e => { fl.n = Math.max(0, fl.n - 1); throw e; });
}
/** The light's clock: the live frames' now plus shift, carried past the groups' (bnow) so it only goes forward. */
let shift = 0, bnow = 0;
/** The light's clock 600 ms on (the sand's occupancy is then due), and one frame on. */
const clock600 = () => { bnow = Math.max(bnow, nowMs() + shift) + 600; return bnow; };
const clockOn = () => { bnow += STEP_MS; return bnow; };
const errors = [];
let gone = null, runOn = false, resultText = '';
/**
 * A run interrupted (the page hidden, the screen off, the graphics lost) gives no verdict: stopWhy says why ('hidden' | 'lost' |
 * 'light' | 'failed' | 'stalled'), and every wait of the run races stopped (a hidden page's GPU promises may never settle), which then
 * rejects with STOP. 'stalled': an await of the graphics had no answer (bounded).
 */
const STOP = new Error('interrupted');
let stopWhy = null, stopNow = null, stopped = null;
/** Before every call on the device: nothing after a loss or an interruption. */
const chk = () => { if (stopWhy || gone) throw STOP; };
/** An await of the run: raced against an interruption, and the lost flag read right after it. */
const guard = p => (stopped ? Promise.race([p, stopped]) : p).then(v => { if (stopWhy || gone) throw STOP; return v; });
/** After a group: a moment for a loss to be told (device.lost can come just after the group's promise), then checked. */
const settledLoss = () => guard(Promise.race([device.lost, sleep(0)]));
/** An await of the GPU's: guarded, then the moment for a loss, so that the next step is not logged on a lost device. */
const gpuDone = async p => { const v = await guard(p); await settledLoss(); return v; };
const wait = ms => guard(sleep(ms));
/** p, or STALL after ms with no answer (what: said in the report). stuck: the graphics did not answer; nothing more is asked of them. */
const STALL = new Error('no answer');
let stuck = false, stalled = '';
function bounded(p, what, ms = STALL_MS) {
  let t = null;
  return Promise.race([p, new Promise((_, j) => { t = setTimeout(() => { if (!stalled) stalled = `${what} (${ms / 1000} s)`; j(STALL); }, ms); })]).finally(() => clearTimeout(t));
}
function interrupt(why) { if (!runOn || stopWhy) return; stopWhy = why; if (stopNow) stopNow(STOP); }
/** The screen's wake lock for the run: taken in the tap's own handler, released when the run ends; 'held' or 'n/a: why'. */
let wake = null, wakeSays = 'not asked';
function takeWake() {
  try {
    if (!navigator.wakeLock) return Promise.resolve('n/a: this browser has no screen wake lock');
    return navigator.wakeLock.request('screen').then(w => { wake = w; return 'held'; }, e => 'n/a: ' + String(e && e.message || e).slice(0, 60));
  } catch (e) { return Promise.resolve('n/a: ' + String(e && e.message || e).slice(0, 60)); }
}
function dropWake() { const w = wake; wake = null; if (w) w.release().catch(() => {}); }
/** The run's line, with what to do when the screen may lock (the wake lock refused). */
let wakeNote = '';
/** The display drew at 30 a second before the tap (M.cadence of the last frames: Low Power Mode). */
let lowBefore = false, runAt = '';
const fail = s => { errors.push(s); console.warn('sand3d-fps: ' + s); };
const say = s => { const t = s && runOn && wakeNote ? s + ' ' + wakeNote : s; $('line').textContent = t; if (t) lastLine = t; };

/* ---- what the page did and asked, for the report: the step log, where the run is, the breadcrumb, the ledger ---- */
let tapAt = null, lastLine = '', plainNow = 'starting the page', stepNow = 'boot', qualityNow = 'today\'s light, flat sand';
let selfDestroyed = false, everHidden = false, lostInfo = null, lostIn = '', lostWhere = null, leaving = false;
/**
 * Where the run is: phase ('sand1' | 'sand2' | 'rung' | 'sand3' | 'pass' | 'parts' | ''), the rung (-1: none), the drawing
 * ('flat' | '3d' | ''), its run (1 | 2; 0: none), the parts list's item (-1: none). In the breadcrumb, in an attempt, and
 * (after a loss) in what the next run leaves out.
 */
let where = { phase: '', rung: -1, drawing: '', run: 0, item: -1 };
const setWhere = (phase, rung = -1, drawing = '', run = 0, item = -1) => { where = { phase, rung, drawing, run, item }; };
const whereBrief = w => !w || !w.phase ? 'not in a measurement' : w.phase === 'rung' ? `rung ${w.rung}, ${LOWER[w.drawing] || 'no drawing'}, run ${w.run}` : w.phase === 'parts' ? `the parts list, item ${w.item + 1}` : w.phase === 'pass' ? 'the pass times' : `the sand alone (${w.phase.slice(4)})`;
/** What is on the result screen now: 'result', 'stopped' or null (a loss after it leaves it there). */
let onScreen = null;
/** The step log: { t (ms since the page loaded), tap (ms since the tap, or null), what }; the first 40 kept and the newest. */
const STEPS = [], STEP_MAX = 1600;
let stepCount = 0;
function step(what, plain) {
  try {
    if (plain) plainNow = plain;
    stepNow = what; stepCount++;
    const t = nowMs();
    STEPS.push({ t, tap: tapAt === null ? null : t - tapAt, what });
    if (STEPS.length > STEP_MAX) STEPS.splice(40, STEPS.length - STEP_MAX);
    if (runOn) crumbWrite();
    // (?quick=1 only: the device lost as a phone can lose it, when a step containing window.__fps.loseAt is logged)
    const at = QUICK && window.__fps && window.__fps.loseAt;
    if (at && device && !selfDestroyed && !gone && what.indexOf(at) >= 0) { selfDestroyed = true; device.destroy(); }
  } catch (e) { /* (the log never breaks the run) */ }
}
/** The breadcrumb (localStorage): the newest state of a run under way, kept if the tab is killed; read at the next open. */
const CRUMB = 'hourglass-sand3d-fps:run';
/** This run's ended parts in a few words (made when a part ends, not at every step). */
let figuresNow = 'none';
function crumbWrite() {
  try { localStorage.setItem(CRUMB, JSON.stringify({ stamp: PAGE_STAMP, when: new Date().toISOString(), runAt, step: stepNow, plain: plainNow, where: { ...where, step: stepNow }, quality: qualityNow,
    figures: figuresNow, lostAt: lostInfo ? lostAtMs : null, bytes: led.bytes, peak: led.peak, submits: led.submits, maxFlight: led.maxFlight })); } catch (e) { /* (storage refused) */ }
}
function crumbClear() { try { localStorage.removeItem(CRUMB); } catch (e) { /* (storage refused) */ } }
/** Storage may hold anything (another build's value, a broken one): every value read is brought to its type first. */
const str = (v, d = '') => typeof v === 'string' ? v : d;
const num = (v, d = 0) => typeof v === 'number' && Number.isFinite(v) ? v : d;
const whereOf = v => v && typeof v === 'object' && !Array.isArray(v) ? { phase: str(v.phase), rung: num(v.rung, -1), drawing: str(v.drawing), run: num(v.run), item: num(v.item, -1), step: str(v.step), plain: str(v.plain) } : null;
/** A lost device's time (ms since 1970), or null: one more than a minute in the future is not believed. */
const lostOk = v => typeof v === 'number' && Number.isFinite(v) && v > 0 && v <= Date.now() + 60000 ? v : null;
function crumbRead() {
  try {
    const v = JSON.parse(localStorage.getItem(CRUMB) || 'null');
    if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
    return { when: str(v.when, 'not known'), runAt: str(v.runAt), step: str(v.step), plain: str(v.plain), where: whereOf(v.where), quality: str(v.quality, 'not known'),
      figures: str(v.figures, 'none'), lostAt: lostOk(v.lostAt), bytes: num(v.bytes), peak: num(v.peak), submits: num(v.submits), maxFlight: num(v.maxFlight) };
  } catch (e) { return null; }
}
/** An earlier open's run that did not finish (its breadcrumb), or null. */
const prevRun = crumbRead();
/** The last three attempts (when, where each stopped, its figures, when its device was lost), kept in localStorage. */
const ATTEMPTS = 'hourglass-sand3d-fps:attempts';
function attemptsRead() {
  try {
    const v = JSON.parse(localStorage.getItem(ATTEMPTS) || '[]');
    return (Array.isArray(v) ? v : []).filter(a => a && typeof a === 'object').map(a => ({ when: str(a.when, 'not known'), stoppedAt: str(a.stoppedAt, 'not known'), where: whereOf(a.where),
      verdict: str(a.verdict), figures: str(a.figures, 'none'), lostAt: lostOk(a.lostAt) }));
  } catch (e) { return []; }
}
function attemptsWrite(list) { try { localStorage.setItem(ATTEMPTS, JSON.stringify(list.slice(-3))); } catch (e) { /* (storage refused) */ } }
/** When the graphics were last lost: written by the device.lost handler itself, whatever the page was doing. */
const LOST = 'hourglass-sand3d-fps:lostAt';
function lostWrite(at) { try { localStorage.setItem(LOST, JSON.stringify(at)); } catch (e) { /* (storage refused) */ } }
function lostRead() { try { return lostOk(JSON.parse(localStorage.getItem(LOST) || 'null')); } catch (e) { return null; } }
/**
 * Where a run was when the graphics were lost under it (rule 8): written by the device.lost handler, read at the next
 * open, and used by the next run once (taken at its tap), which then leaves that step out.
 */
const SKIP = 'hourglass-sand3d-fps:skip';
function skipWrite(w) { try { localStorage.setItem(SKIP, JSON.stringify(w)); } catch (e) { /* (storage refused) */ } }
function skipRead() { try { const w = whereOf(JSON.parse(localStorage.getItem(SKIP) || 'null')); return w && w.phase ? w : null; } catch (e) { return null; } }
function skipClear() { try { localStorage.removeItem(SKIP); } catch (e) { /* (storage refused) */ } }
let skipNext = skipRead();
/**
 * What a run leaves out after a loss at w, and how it is said: stopped in the pass times, they are left out; in the
 * first sand alone or the lightest rung, only those are run, without step d; else the run ends before the step that
 * stopped (at: that step). { noPass, only0, at, what } or null.
 */
function skipOf(w) {
  if (!w || !w.phase) return null;
  if (w.phase === 'pass') return { noPass: true, only0: false, at: null, what: 'the graphics chip\'s own pass times' };
  if (w.phase === 'sand1' || w.phase === 'sand2' || (w.phase === 'rung' && w.rung <= 0)) return { noPass: false, only0: true, at: null, what: 'anything past the lightest setting, and the costs' };
  const rung = LADDER[w.rung];
  const what = w.phase === 'rung' ? `${rung ? rung.name : 'a setting'} from its ${LOWER[w.drawing] || 'sand'} (run ${w.run}) on, and what follows`
    : w.phase === 'sand3' ? 'the sand alone a last time, and what follows' : `the list of what each part of the light costs from ${ITEMS[w.item] ? ITEMS[w.item].name : 'an item'} on`;
  return { noPass: false, only0: false, at: w, what };
}
// (a run whose page went away mid-run becomes an attempt, once: the run itself may have written it as the page closed; its
//  breadcrumb then cleared; prevRun keeps it for this open's line. A breadcrumb that is not one is cleared too.)
if (prevRun) {
  const list = attemptsRead(), at = prevRun.runAt || prevRun.when;
  if (!list.some(a => a.when === at)) attemptsWrite([...list, { when: at, stoppedAt: `${prevRun.plain || 'not known'} (the page went away)`, where: prevRun.where, figures: prevRun.figures, lostAt: prevRun.lostAt }]);
}
crumbClear();
const attemptsAtBoot = attemptsRead();
/** No device before 20 s after the last lost one (never a longer wait than that). */
const readyAt = Math.min(Date.now() + LOSS_WAIT_MS, Math.max(0, (lostRead() || 0) + LOSS_WAIT_MS, ...attemptsAtBoot.map(a => a.lostAt ? a.lostAt + LOSS_WAIT_MS : 0)));
let attemptVerdict = '', lostAtMs = 0;
/** This run as an attempt, kept for the next opens. */
function attemptDone() {
  if (!runOn) return;
  const stoppedAt = stopWhy ? plainNow + (leaving ? ' (the page went away)' : '') : 'finished';
  attemptsWrite([...attemptsRead(), { when: runAt, stoppedAt, where: stopWhy ? { ...(lostWhere || where), step: stepNow } : null, verdict: attemptVerdict, figures: figuresNow, lostAt: lostInfo ? lostAtMs : null }]);
}
const prevSays = () => prevRun ? `The run before this one stopped at: ${prevRun.step || 'not known'} (${prevRun.plain || 'not known'}), ${prevRun.when}; ${whereBrief(prevRun.where)}; quality ${prevRun.quality}; ${mb(prevRun.bytes)} alive (peak ${mb(prevRun.peak)}), ${prevRun.submits} submits, at most ${prevRun.maxFlight} in flight` : '';
/**
 * The ledger: what this page's device was asked for. Only this page's device object is wrapped (createTexture, createBuffer,
 * queue.submit, a buffer's mapAsync): the light and the solver are not read. Bytes are estimated (width x height x layers x
 * bytes a texel, x 4/3 with mips, x samples); destroy() and the garbage collector subtract. All in try/catch; ?ledger=0: off.
 */
const led = { on: LEDGER, bytes: 0, peak: 0, made: 0, alive: new Map(), submits: 0, maps: 0, seq: 0, doneSeq: 0, maxFlight: 0, heldMax: 0, encoders: 0, buffers: 0, errors: 0 };
const BPP = { r8unorm: 1, rg8unorm: 2, r16float: 2, depth16unorm: 2, stencil8: 1, rgba8unorm: 4, 'rgba8unorm-srgb': 4, bgra8unorm: 4, 'bgra8unorm-srgb': 4,
  rgb10a2unorm: 4, rg11b10ufloat: 4, r32float: 4, r32uint: 4, r32sint: 4, rg16float: 4, depth24plus: 4, 'depth24plus-stencil8': 4, depth32float: 4,
  rgba16float: 8, rgba16uint: 8, rg32float: 8, rg32uint: 8, rgba32float: 16, rgba32uint: 16 };
const mb = b => n((+b || 0) / 1048576, 1) + ' MB';
function texBytes(d) {
  const z = d.size, a = Array.isArray(z) || (z && typeof z.length === 'number');
  const w = a ? z[0] : z.width, h = a ? (z[1] || 1) : (z.height || 1), l = a ? (z[2] || 1) : (z.depthOrArrayLayers || 1);
  return w * h * l * (BPP[d.format] || 4) * ((d.mipLevelCount || 1) > 1 ? 4 / 3 : 1) * (d.sampleCount || 1);
}
let ledId = 0;
const ledGone = typeof FinalizationRegistry === 'function' ? new FinalizationRegistry(id => ledDrop(id)) : null;
function ledDrop(id) { const r = led.alive.get(id); if (r) { led.bytes -= r.bytes; led.alive.delete(id); } }
function ledTrack(o, kind, label, bytes, format) {
  const id = ++ledId, rec = { kind, label: label || '(no label)', bytes: +bytes || 0, format: format || '' };
  led.alive.set(id, rec); led.bytes += rec.bytes; led.peak = Math.max(led.peak, led.bytes); led.made++;
  if (ledGone) ledGone.register(o, id);
  const d = o.destroy.bind(o);
  o.destroy = function () { try { ledDrop(id); } catch (e) { led.errors++; } return d(); };
}
function wrapDevice(dev) {
  if (!led.on) return;
  try {
    const ct = dev.createTexture.bind(dev), cb = dev.createBuffer.bind(dev), ce = dev.createCommandEncoder.bind(dev), q = dev.queue, sub = q.submit.bind(q), osd = q.onSubmittedWorkDone.bind(q);
    dev.createCommandEncoder = function (d) { const e = ce(d); try { led.encoders++; } catch (x) { led.errors++; } return e; };
    dev.createTexture = function (d) { const t = ct(d); try { ledTrack(t, 'texture', d && d.label, texBytes(d), d && d.format); } catch (e) { led.errors++; } return t; };
    dev.createBuffer = function (d) {
      const b = cb(d);
      try { ledTrack(b, 'buffer', d && d.label, d && d.size, ''); const m = b.mapAsync.bind(b); b.mapAsync = function (...a) { led.maps++; return m(...a); }; } catch (e) { led.errors++; }
      return b;
    };
    q.submit = function (c) {
      const r = sub(c);
      try { led.submits++; led.buffers += c ? c.length : 0; const id = ++led.seq; led.maxFlight = Math.max(led.maxFlight, led.seq - led.doneSeq); if (busy) led.heldMax = Math.max(led.heldMax, led.seq - led.doneSeq); osd().then(() => { led.doneSeq = Math.max(led.doneSeq, id); }, () => {}); } catch (e) { led.errors++; }
      return r;
    };
  } catch (e) { led.errors++; }
}
function ledgerSays() {
  if (!led.on) return 'Ledger: off (?ledger=0)';
  const top = [...led.alive.values()].sort((a, b) => b.bytes - a.bytes).slice(0, 5).map(r => `${r.label} (${r.kind}${r.format ? ' ' + r.format : ''}) ${mb(r.bytes)}`);
  return `Ledger: ${led.made} textures and buffers made, ${led.alive.size} alive, ${mb(led.bytes)} alive now (peak ${mb(led.peak)}); ${led.submits} submits, ${led.maps} mapAsync, ` +
    `${led.seq - led.doneSeq} in flight now (most ever ${led.maxFlight}, the most outside the live loop ${led.heldMax}); ${led.encoders} encoders made, ${led.buffers} command buffers submitted (${led.encoders - led.buffers} not submitted)${led.errors ? `; ${led.errors} counting errors` : ''}; the largest alive: ${top.join(', ') || 'none'}`;
}
/** The switches in use, plainly. */
function switchesSay() {
  const a = [];
  if (ONLY_FLAT) a.push('flat sand only, no 3D sand (?only=flat)');
  if (NO_COST) a.push('no cost: no frames back to back, no pass times, no list of parts (?cost=0)');
  if (!LEDGER) a.push('nothing counted (?ledger=0)');
  if (STILL) a.push('the sand at rest (?still=1)');
  if (TIER !== null) a.push(`sand3d.tier ${TIER} (?tier=${TIER})`);
  if (QUICK && GUARDS) a.push('the guards read the true time (?guards=1)');
  if (SLOW) a.push(`the guards read ${SLOW.ms} ms at rung ${SLOW.rung}, drawing ${SLOW.drawing}, step ${SLOW.at || 'b, c and d'} (?slow=${Q.get('slow')})`);
  if (CAP !== 1) a.push(`the time limits times ${CAP} (?cap=${CAP})`);
  if (QUICK && Q.has('stall')) a.push(`no answer from the graphics after ${STALL_MS} ms (?stall=${STALL_MS})`);
  return a.join('; ') || 'none';
}
/** What every report carries about where the page was and what it had asked of the graphics. */
function diagLines(stepsShown = 40) {
  const L = [], ai = gpu && gpu.info || {}, lim = device && device.limits || {};
  L.push(`Page: ${PAGE_STAMP}; parameters: ${location.search || 'none'}; switches: ${switchesSay()}`);
  if (lostIn) L.push(`Lost during the step: ${lostIn}; ${whereBrief(lostWhere)}`);
  L.push(`Step: ${stepNow} (${plainNow}); ${whereBrief(where)}; ${tapAt === null ? 'before the tap' : n((nowMs() - tapAt) / 1000, 1) + ' s after the tap'}; ${n(nowMs() / 1000, 1)} s after the page loaded`);
  L.push(`Last line on screen: ${lastLine || '(none)'}`);
  L.push(`Graphics lost: ${lostInfo ? `yes, reason ${JSON.stringify(lostInfo.reason)}, message ${JSON.stringify(lostInfo.message)}${selfDestroyed ? ' (by this page\'s own test hook)' : lostInfo.reason === 'destroyed' ? ' (on WebKit: the graphics process ended)' : ''}` : 'no'}; page ever hidden: ${everHidden ? 'yes' : 'no'}; screen wake lock: ${wakeSays}${wake ? ' (held now)' : ''}`);
  L.push(`Adapter: vendor ${JSON.stringify(ai.vendor || '')}, architecture ${JSON.stringify(ai.architecture || '')}, device ${JSON.stringify(ai.device || '')}, description ${JSON.stringify(ai.description || '')}, fallback ${!!ai.fallback}; features ${gpu ? gpu.granted.join(', ') || 'none' : 'n/a'}; maxTextureDimension2D ${lim.maxTextureDimension2D}, maxBufferSize ${lim.maxBufferSize}`);
  L.push(`Canvas: ${canvas.width} x ${canvas.height} px (k ${kNow}); the light's sand layer ${layerNow ? layerNow.w + ' x ' + layerNow.h : 'not known'}; grains ${solver ? solver.count : 'n/a'}; quality now ${qualityNow}; frames in flight ${fl.n} (the most ever ${fl.max}, in one group ${fl.group}); readbacks pending ${solver && solver.readbacks ? solver.readbacks.filter(r => r.pending).length : 'n/a'}`);
  L.push(ledgerSays());
  if (prevRun) L.push(prevSays());
  L.push(`Last ${Math.min(stepsShown, STEPS.length)} steps of ${STEPS.length} (ms since the page loaded / since the tap):`);
  for (const x of STEPS.slice(-stepsShown)) L.push(`  ${n(x.t, 0)} / ${x.tap === null ? '-' : n(x.tap, 0)}  ${x.what}`);
  return L;
}

/* ---- the glass ---- */
function glassFor() {
  const q = 1.08, geo = P.makeGeometry(q), s = CELLS_AT_Q1 / q;
  const g = buildGlass({ s, neckMin: 5.5, geo, profile: P.profile });
  const ms = QUICK ? 60e3 : 3600e3;
  const points = Math.round(Math.max(0.02, FULL * Math.sqrt(Math.min(1, ms / 3600e3))) * g.bulbArea * PPC * PPC);
  return { geo, g, s, q, points };
}
const Gg = () => APP_G * CELLS_AT_Q1 / 1.08;
const lam = () => glass ? Math.min(1, Gg() / (9810 / (REAL_HEIGHT_MM / (2 * glass.g.HBc)))) : 0.09;
const setFor = hz => ({ hz, iterations: SET.iterations, maxStep: SET.maxStep, coriolis: SET.coriolis, material: MATERIAL });
const halfRows = g => { const out = new Float32Array(g.warp.length); for (let j = 0; j < out.length; j++) out[j] = g.halfDrawn(Math.abs(j + 0.5 - g.cy)); return out; };
/** An hour's sand in the top bulb, settling on the shut neck for GATE_S, then flowing freely (?still=1: the neck kept shut). */
function fill() {
  const pts = makeFill(glass.g, 'top', { points: glass.points });
  solver.upload(packParticles(pts, MATERIAL), pts.length / 2);
  live.simTime = 0; live.gateUntil = GATE_S; live.acc = 0; live.fresh = true;
}

/* ---- the screen and the size ---- */
const QK = QUICK ? QUICK_SCALE : 1;
/** The canvas at size k, px: the window's CSS px times k (?quick=1: a tenth of that). */
const sizeAt = k => ({ w: Math.max(1, Math.round(view.w * k * QK)), h: Math.max(1, Math.round(view.h * k * QK)) });
/** The window read: the view, and the canvas's CSS box (its pixels are setK's). */
function layoutView() {
  const v = HW.viewOf(window);
  Object.assign(view, { w: v.w, h: v.h, dpr: v.dpr, cx: v.w / 2, cy: v.h / 2 });
  if (glass) view.s0 = Math.min(0.94 * v.w / glass.geo.AW, 0.86 * v.h / glass.geo.AH);
  canvas.style.width = v.w + 'px'; canvas.style.height = v.h + 'px';
}
let dprNow = 1;
function readLayer() { const st = light.sandTarget(); layerNow = st ? { w: st.w, h: st.h } : null; }
/**
 * The drawing at size k: the canvas's pixels (its CSS box unchanged) and the light's size (the window's, its dpr k; the
 * light's sand layer never goes under one texel a CSS px, so every k up to 1 has the same one). dpr: another for the
 * light (the app's own sand layer: the screen's pixel ratio), the canvas kept. Only with the live loop paused and nothing
 * in flight; awaited.
 */
async function setK(k, dpr = k) {
  chk();
  const z = sizeAt(k);
  step(`setSize asked (k ${k}: ${z.w} x ${z.h} px; the light's dpr ${dpr})`);
  if (canvas.width !== z.w) canvas.width = z.w;
  if (canvas.height !== z.h) canvas.height = z.h;
  if (OFFSCREEN && (!offTex || offTex.width !== z.w || offTex.height !== z.h)) { if (offTex) offTex.destroy(); offTex = makeTarget(); }
  await gpuDone(bounded(light.setSize({ ...HW.lightSize(view, view.s0), dpr }), 'setSize', SETUP_STALL_MS));
  kNow = k; dprNow = dpr; readLayer();
  step(`setSize answered (the sand layer ${layerNow ? layerNow.w + ' x ' + layerNow.h : 'not known'})`);
}
function poseNow() {
  return Pose.poseFor(M.poseInput({ theta: 0, w: 0, dtMs: 0, kfHold: live.kfHold, view, geo: glass.geo, frame: SCENE.frame }));
}
function displayMs() {
  const r = live.raf.slice(-61), d = [];
  for (let i = 1; i < r.length; i++) d.push(r[i] - r[i - 1]);
  return d.length < 3 ? 1000 / 60 : Math.max(4, Math.min(100, M.median(d)));
}
/** The grains in the light's sand layer, sunlit by the light's own sandLight (test.mjs lookLight); made afresh every frame. */
function lookLight(pose, down) {
  const st = HW.sandInto(light, grainsL, sandCanvas), c = st.cellToTexel;
  const rx = Math.max(RC / glass.s * (c.scaleX || c.scale), 0.75), ry = Math.max(RC / glass.s * (c.scaleY || c.scale), 0.75);
  const fresh = live.fresh; live.fresh = false;
  const lit = HW.sandLitLook(light.sandLight(pose), { cells: glass.s, hz: SET.hz, G: Gg(), H: glass.g.H, down, frame: live.litFrame++, fresh });
  return { ...M.lookIntoTexture(glass.g, glass.s, c, st.w, st.h), r: [2 * rx / st.w, 2 * ry / st.h], liquid: false,
    exposure: exposure(1, Math.min(displayMs(), 1000 / 60), SET.hz), flight: FLIGHT, light: 0, sweep: null, lit, paper: 0 };
}
/** Whether the solver runs now: always, but with ?still=1 only until the sand has settled. */
const solverOn = () => !STILL || live.simTime < STILL_S;
function lightOff(e) {
  if (!live.lightOn) return;
  live.lightOn = false;
  step('the light failed and was switched off');
  fail('the light failed and was switched off: ' + String(e && e.message || e));
  interrupt('light');
}

/* ---- a frame: the sand's substeps, its grains, and (not for the sand alone) the light ---- */
/** The field of each of a frame's substeps: the neck gated for GATE_S after a fill, then flowing; the sand's time goes on. */
function sandFields(steps) {
  const hz = SET.hz, fields = [];
  for (let k = 0; k < Math.max(1, steps); k++) {
    const fld = M.fieldFor(0, 0, 0, Gg(), lam());
    if (live.simTime + k / hz < live.gateUntil) fld.gate = true;
    fields.push(fld);
  }
  live.simTime += steps / hz;
  return fields;
}
/** One frame submitted: Real sand's run with record in its callback (?still=1 with the sand at rest: an encoder of this page's). */
function submitSand(steps, fields, record) {
  if (steps > 0) {
    const p = solver.run(steps, setFor(SET.hz), k => fields[Math.min(k, fields.length - 1)], record, STILL ? SHUT() : null);
    // (a lost device's readbacks fail a moment before the loss is told: said only if no loss follows)
    if (p) p.catch(e => setTimeout(() => { if (!gone) fail('a readback failed: ' + String(e && e.message || e)); }, 300));
  } else { const enc = device.createCommandEncoder({ label: 'sand3d-fps/frame' }); record(enc); device.queue.submit([enc.finish()]); }
}
/**
 * A frame alone, outside the live loop: SUBSTEPS substeps with the live loop's field, the grains (their look made
 * afresh), and for mode 'light' the light into target at the clock now (slices: its budget of bake and caustic slices).
 * extra(enc): recorded last (the pass timer's resolve).
 */
function frameAlone(mode, target, slices, now, extra) {
  const steps = solverOn() ? SUBSTEPS : 0, fields = sandFields(steps), pose = poseNow(), down = fields[fields.length - 1].gravity;
  live.kfHold = pose.kfHold;
  submitSand(steps, fields, enc => {
    grainsL.encode(enc, solver.count, lookLight(pose, down));
    if (mode === 'light' && !HW.fencedEncode(light, enc, target, pose, { now, sandMoved: !STILL, slices }, e => { throw e; })) throw new Error('the light did not record');
    if (extra) extra(enc);
  });
}
/* ---- the live loop (test.mjs frame, without the Flip, the pace and the sand-alone canvas) ---- */
function frame(now, visible) {
  live.raf.push(now); if (live.raf.length > 240) live.raf.splice(0, live.raf.length - 240);
  if (!live.on || busy || !visible || !glass || gone) { live.lastNow = 0; return; }
  live.lastNow = now;
  // (this page's own count of what is in flight: one after a pause and from a slow frame on, else two)
  if (fl.n >= Math.min(live.cap, FLIGHT_MAX)) { if (live.sink) live.sink.push({ t: now, drawn: false }); return; }
  const steps = solverOn() ? SUBSTEPS : 0, fields = sandFields(steps), pose = poseNow(), down = fields[fields.length - 1].gravity;
  live.kfHold = pose.kfHold;
  let target = null;
  if (live.mode === 'light' && live.lightOn) { try { target = OFFSCREEN ? offTex : ctx.getCurrentTexture(); } catch (e) { lightOff(e); } }
  submitSand(steps, fields, enc => {
    grainsL.encode(enc, solver.count, lookLight(pose, down));
    if (target && HW.fencedEncode(light, enc, target, pose, { now: now + shift, sandMoved: steps > 0, slices: live.slices }, lightOff)) live.slices = 1;
  });
  const bootFirst = !live.firstSent, tok = live.token;
  live.firstSent = true;
  if (live.sink) live.sink.push({ t: now, drawn: true });
  inFlight().then(ms => {
    if (bootFirst) { step(`boot: the first frame done (${n(ms, 0)} ms, alone)`); afterFirst(); return; }
    if (tok !== live.token) return;        // (a frame from before the last pause)
    const g = live.gms ? live.gms(ms) : ms;
    // a frame done over SLOW_MS after its submit: one in flight from then; three such in a row: the part's trip
    if (g > SLOW_MS) { live.slowSeen = true; live.cap = 1; if (++live.over >= 3 && live.onTrip) live.onTrip(g); }
    else { live.over = 0; if (!live.slowSeen) live.cap = FLIGHT_MAX; }
  }, () => {});
}
/** The page's changes of size and quality outside a run, one at a time (boot's, a resize, the return to idle after a run); a run waits for them. */
let ops = Promise.resolve();
const op = fn => { const p = ops.then(fn); ops = p.catch(() => {}); return p; };
/** After the first frame: the rest of the live optics (the env, the caustics), as test.mjs makes them; the loop held meanwhile. */
let afterFirstP = null;
function afterFirst() {
  busy = true;                              // (the first frame went alone: nothing is in flight)
  step('boot: the optics after the first frame asked');
  afterFirstP = op(async () => {
    chk();
    await light.setQuality(qualityOf('today', 'flat'));
    step('boot: the optics after the first frame answered');
    if (gone) return;
    resumeLive();
    enableReady();
  }).catch(e => { if (e !== STOP && !gone) { fail('the live optics after the first frame: ' + String(e && e.message || e)); bootFailed('The page could not start: ' + String(e && e.message || e)); } });
}
function enableReady() {
  if (gone) return;
  const b = $('b-go');
  b.textContent = 'Measure'; b.disabled = false; window.__fps.ready = true;
  say('');
}
/** Until none of this page's frames is in flight. */
async function drained() {
  for (let i = 0; i < 400 && fl.n > 0; i++) { chk(); await guard(bounded(device.queue.onSubmittedWorkDone(), 'the queue, frames in flight')); if (fl.n > 0) await wait(5); }
  if (fl.n > 0) throw new Error('frames still in flight');
}
/** Until no readback of Real sand's is pending (untimed; 10 s at most). */
async function readbacksIdle() { for (let i = 0; i < 2000 && solver.readbacks.some(r => r.pending); i++) await wait(5); }
/** The live loop stopped, nothing of it in flight. */
async function pauseLive() {
  step('pause begun');
  busy = true; live.token++; live.sink = null;
  await drained();
  await readbacksIdle();
  chk();
  await gpuDone(bounded(device.queue.onSubmittedWorkDone(), 'the queue, at a pause'));
  step('pause ended');
}
function resumeLive() {
  step('resume');
  shift = Math.max(shift, bnow + STEP_MS - nowMs());
  // (the loop's next frame is the first after a pause: one in flight until a frame under SLOW_MS is seen)
  live.cap = 1; live.slowSeen = false; live.over = 0;
  busy = false; live.lastNow = 0;
}

/* ---- the measures ---- */
/** A part too slow, or its first frame over its limit (the trip): thrown inside a part, which then ends. */
const TRIP = new Error('too slow');
/**
 * What the guards read for a frame that took ms: the true time; with ?quick=1, 0 (a software adapter's frames mean
 * nothing) unless ?guards=1; and where ?slow points (a rung or the sand alone, a drawing, a step), its figure.
 */
function guardMs(ms, letter) {
  const s = SLOW;
  if (s && (!s.at || s.at === letter)) {
    const here = s.rung === 'sand' ? where.phase.indexOf('sand') === 0 : where.phase === 'rung' && where.rung === s.rung && (s.drawing === 'both' || s.drawing === where.drawing);
    if (here) return s.ms;
  }
  return GUARDS ? ms : 0;
}
/** A target of this page's own: a texture of the canvas's size, the light's format. */
function makeTarget() {
  return device.createTexture({ label: 'sand3d-fps/target', size: [canvas.width, canvas.height], format, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
}
/**
 * A group: k submits back to back (rec(i) records and submits one) and one await, raced against an interruption; nothing
 * of this page is in flight when it begins; never more than max. Its step is logged before its work. Returns its ms, from
 * before the first is recorded until the queue's work is done. The one place this page submits outside the live loop
 * (with the pass times' frame).
 */
async function group(k, max, rec, what) {
  if (k > max) throw new Error(`${what}: a group of ${k} (the most is ${max})`);
  await drained();
  chk();
  step(`${what}: ${k} begun`);
  const t0 = nowMs();
  let p = null;
  for (let i = 0; i < k; i++) { chk(); rec(i); p = inFlight(); p.catch(() => {}); }
  fl.group = Math.max(fl.group, k);
  await guard(bounded(p, what));
  const ms = nowMs() - t0;
  await settledLoss();
  step(`${what}: ended, ${n(ms, 1)} ms`);
  return ms;
}
/** k frames alone back to back: the first with the light's clock 600 ms on, the rest STEP_MS apart; then the readbacks awaited, untimed. */
async function frames(k, mode, target, slices, what) {
  const ms = await group(k, GROUP_MAX, i => frameAlone(mode, target, slices, i === 0 ? clock600() : clockOn()), what);
  await readbacksIdle();
  return ms;
}
/** Until ms pass, or the part trips (an interruption throws STOP). */
async function waitPart(ms, part) {
  const t0 = nowMs();
  while (nowMs() - t0 < ms && !part.trip) await wait(Math.min(50, Math.max(1, ms - (nowMs() - t0))));
}
/** Until the light has no bake or caustic slices left to do, the part trips, or ms pass. */
async function lightSettled(ms, part) {
  const t0 = nowMs();
  while (nowMs() - t0 < ms && !part.trip) { chk(); if (!(light.stats().slicesPending > 0)) return; await wait(Math.min(50, Math.max(1, ms - (nowMs() - t0)))); }
}
const newPart = (drawing, run) => ({ drawing, run, first: NaN, second: NaN, win: null, rounds: [], trip: null, done: false });
function tripOf(part, kind, ms, how) { part.trip = { kind, ms, how }; return TRIP; }
/** This run's result: the sand alone (three), the rungs, the pass times, the parts list, what was not tried. */
const newResult = () => ({ sand: [null, null, null], rungs: [], pass: null, parts: null, G: NaN, notTried: [], skip: null, rungsEnded: false, ms: 0 });
let R = newResult();
/**
 * A part (rule 5): one drawing, once. o: { pre (its steps' prefix), plain (what the screen says it is doing), mode ('light'
 * | 'sand'), quality (setQuality's whole object; null: none, the sand alone), qname, windowMs, rounds (step d's; 0: none) }.
 * Begins and ends with the live loop paused and nothing in flight. A trip ends it (part.trip) without throwing.
 */
async function runPart(part, o) {
  const pre = o.pre;
  let target = null;
  try {
    if (!busy) await pauseLive();
    // a: the quality, a fresh fill, the queue awaited
    if (o.quality) {
      chk();
      step(`${pre}: setQuality asked`, `${o.plain}: setting it up`);
      await gpuDone(bounded(light.setQuality(o.quality), `${pre}: setQuality`, SETUP_STALL_MS));
      qualityNow = o.qname;
      step(`${pre}: setQuality answered`);
    }
    chk();
    step(`${pre}: fill`, `${o.plain}: filling the glass`);
    fill();
    await gpuDone(bounded(device.queue.onSubmittedWorkDone(), `${pre}: the fill`));
    // b: two frames alone, each awaited
    chk();
    if (o.mode === 'light') target = makeTarget();
    step(`${pre}: first frame alone`, `${o.plain}: drawing its first frame`);
    part.first = await frames(1, o.mode, target, 1, `${pre}: first frame alone`);
    let g = guardMs(part.first, 'b');
    if (g > FIRST_MAX_MS) throw tripOf(part, 'M3', g, 'its first frame, alone');
    part.second = await frames(1, o.mode, target, 1, `${pre}: second frame alone`);
    g = guardMs(part.second, 'b');
    if (g > SLOW_MS) throw tripOf(part, 'M2', g, 'its second frame, alone');
    // c: the live loop
    live.mode = o.mode; live.gms = ms => guardMs(ms, 'c');
    live.onTrip = ms => { if (!part.trip) { tripOf(part, 'M2', ms, 'three frames in a row in the live loop'); step(`${pre}: three frames in a row over ${SLOW_MS} ms (the last ${n(ms, 0)} ms)`); } };
    resumeLive();
    step(`${pre}: settle begun`, `${o.plain}: letting it settle`);
    await waitPart(SETTLE_MS, part);
    if (o.mode === 'light') await lightSettled(SETTLE_MAX_MS, part);
    if (part.trip) throw TRIP;
    const rows = [];
    step(`${pre}: window begun`, `${o.plain}: counting the frames drawn`);
    live.sink = rows;
    await waitPart(o.windowMs, part);
    live.sink = null;
    chk();
    if (part.trip) throw TRIP;
    part.win = calc.windowOf(rows);
    step(`${pre}: window ended, ${part.win.drawn} drawn in ${part.win.frames} animation frames, ${n(part.win.ms, 1)} ms a frame`);
    await pauseLive();
    live.gms = null; live.onTrip = null;
    // d: twice (the sand alone: three times) one frame alone and N back to back
    if (o.rounds > 0) step(`${pre}: cost`, `${o.plain}: measuring its work`);
    for (let r = 0; r < o.rounds; r++) {
      const T1 = await frames(1, o.mode, target, 0, `${pre}: round ${r + 1}, T1`);
      g = guardMs(T1, 'd');
      const N = calc.nFor(g);
      if (!N) throw tripOf(part, 'M2', g, 'one frame alone (T1)');
      const TN = await frames(N, o.mode, target, 0, `${pre}: round ${r + 1}, TN`);
      part.rounds.push({ T1, TN, N });
    }
    part.done = true;
    step(`${pre}: complete`);
  } catch (e) {
    if (e !== TRIP) throw e;
    step(`${pre}: ended by a trip (${part.trip.how}: ${n(part.trip.ms, 0)} ms)`);
    live.sink = null; live.gms = null; live.onTrip = null;
    if (!busy) await pauseLive(); else { await drained(); await readbacksIdle(); }
  } finally {
    live.sink = null; live.gms = null; live.onTrip = null;
    if (target && !gone) target.destroy();   // (after a loss: no call on the device or its objects, not even destroy)
    figuresNow = briefOf(R);
  }
}
/** The sand alone (rule 4): the part's steps with no light.encode and no canvas texture; idx 0 at k 1, 1 with the app's own sand layer, 2 after the rungs. */
async function sandAlone(idx, noD) {
  setWhere('sand' + (idx + 1));
  const part = newPart('sand', idx + 1);
  part.layer = layerNow;
  R.sand[idx] = part;
  say('Measuring: the sand alone. Do not touch the phone.');
  await runPart(part, { pre: `sand alone ${idx + 1}`, plain: idx === 1 ? 'the sand alone, with the app\'s own sand layer' : idx === 2 ? 'the sand alone, a last time' : 'the sand alone',
    mode: 'sand', quality: null, qname: '', windowMs: SAND_WINDOW_MS, rounds: noD || NO_COST ? 0 : SAND_ROUNDS });
}
const sameStep = (a, phase, rung, drawing, run) => !!a && a.phase === phase && a.rung === rung && a.drawing === drawing && a.run === run;
/**
 * A rung: its size, then its drawings in ORDER, each a part. A trip ends it (the parts not run: not measured). at: the
 * step a loss stopped at last time: the rung is cut before it. Returns 'ok' | 'slow' | 'cut'.
 */
async function runRung(i, at, noD, count) {
  const L = LADDER[i];
  setWhere('rung', i, ORDER[0][0], ORDER[0][1]);
  if (!busy) await pauseLive();
  if (kNow !== L.k || dprNow !== L.k) await setK(L.k);
  const rec = { i, name: L.name, plain: L.plain, k: L.k, q: L.q, w: canvas.width, h: canvas.height, layer: layerNow, quality: { flat: qualityOf(L.q, 'flat'), d3: qualityOf(L.q, '3d') }, parts: [], ended: false, tripped: false, cut: false };
  R.rungs[i] = rec;
  for (let j = 0; j < ORDER.length; j++) {
    const [drawing, run] = ORDER[j];
    setWhere('rung', i, drawing, run);
    if (sameStep(at, 'rung', i, drawing, run)) { rec.cut = true; step(`rung ${i}: cut before the ${LOWER[drawing]}, run ${run} (the graphics stopped there last time)`); break; }
    const part = newPart(drawing, run);
    rec.parts.push(part);
    say(`Measuring ${count + j + 1} of ${LADDER.length * ORDER.length}: ${L.plain}, ${LOWER[drawing]}. Do not touch the phone.`);
    await runPart(part, { pre: `rung ${i}, ${LOWER[drawing]}, run ${run}`, plain: `${L.plain}, ${LOWER[drawing]}`, mode: 'light', quality: rec.quality[drawing === '3d' ? 'd3' : 'flat'],
      qname: `${L.plain}, ${LOWER[drawing]}`, windowMs: WINDOW_MS, rounds: noD || NO_COST ? 0 : ROUNDS });
    if (part.trip) { rec.tripped = true; break; }
  }
  rec.ended = true;
  figuresNow = briefOf(R);
  return rec.cut ? 'cut' : rec.tripped ? 'slow' : 'ok';
}
/**
 * The GPU's own pass times (rule 6; timestamp-query only; no fill): one frame of the sand alone, then one per rung and
 * drawing measured: its size, its quality, a frame alone untimed, then one timed. For the timed frame's solver.run the
 * device's createCommandEncoder returns the pass timer's wrap of the real encoder, restored in a finally; the timer's
 * resolve is recorded last. The work awaited, then read. Kept after the last sand alone: in WebKit resolveQuerySet
 * encodes a signal and a wait.
 */
async function passFrames() {
  setWhere('pass');
  say('Measuring: the graphics chip\'s own times...');
  step('pass times begun', 'reading the graphics chip\'s own times');
  const list = [{ name: 'the sand alone', mode: 'sand' }];
  for (const r of R.rungs) if (r) for (const d of ['flat', '3d']) if (r.parts.some(p => p.drawing === d && p.win)) list.push({ name: `rung ${r.i}, ${LOWER[d]}`, mode: 'light', k: r.k, quality: r.quality[d === '3d' ? 'd3' : 'flat'], qname: `${r.plain}, ${LOWER[d]}` });
  R.pass = [];
  for (const it of list) {
    const row = { name: it.name, wall: NaN, passes: null, trusted: false, says: '' };
    R.pass.push(row);
    const pre = `pass times: ${it.name}`;
    let target = null, pt = null;
    try {
      if (it.mode === 'light') {
        if (kNow !== it.k || dprNow !== it.k) await setK(it.k);
        chk();
        step(`${pre}: setQuality asked`);
        await gpuDone(bounded(light.setQuality(it.quality), `${pre}: setQuality`, SETUP_STALL_MS));
        qualityNow = it.qname;
        step(`${pre}: setQuality answered`);
        chk();
        target = makeTarget();
      }
      await frames(1, it.mode, target, 1, `${pre}: a frame alone, untimed`);
      await drained();
      chk();
      pt = G.passTimer(device, 64);
      step(`${pre}: timed frame begun`);
      const real = device.createCommandEncoder, t0 = nowMs();
      device.createCommandEncoder = d => pt.wrap(real.call(device, d));
      try { chk(); frameAlone(it.mode, target, 1, clock600(), enc => pt.resolveInto(enc)); } finally { device.createCommandEncoder = real; }
      const p = inFlight(); p.catch(() => {});
      await guard(bounded(p, `${pre}: timed frame`));
      row.wall = nowMs() - t0;
      await settledLoss();
      await readbacksIdle();
      chk();
      row.passes = await guard(bounded(pt.read(), `${pre}: reading the times`));
      await settledLoss();
      row.trusted = calc.passTrusted(row.passes.map(x => x.ms), row.wall);
      step(`${pre}: timed frame ended, ${n(row.wall, 1)} ms, ${row.passes.length} passes${row.trusted ? '' : ', not trusted'}`);
    } catch (e) {
      if (e === STOP || e === STALL || stopWhy || gone) throw e;
      await Promise.race([device.lost, sleep(50)]);
      if (stopWhy || gone) throw STOP;
      row.says = 'n/a: ' + String(e && e.message || e).slice(0, 120);
      step(`${pre}: ${row.says}`);
    } finally {
      if (!gone) { if (pt) pt.destroy(); if (target) target.destroy(); }
    }
  }
  step('pass times ended');
}
/**
 * The parts list (rule 9), at k 1: what each part of the light costs, by light.bench. A unit is one bench job, one a
 * command buffer. An item: its quality (rejected: not available); one frame of the light alone, no sand (its pipelines'
 * first use; over SLOW_MS: too slow to measure); two units untimed; then T1 (one unit) and TN (N units back to back),
 * N doubled while TN is under UNITS_MIN_MS, up to UNITS_MAX; then ITEM_ROUNDS rounds of T1 and TN. Its figure: the
 * median of (TN - T1) / (N - 1). No item begins over PARTS_LIMIT_MS after the tap. at: the step a loss stopped at last time.
 */
async function partsList(at) {
  setWhere('parts', -1, '', 0, 0);
  say('Measuring what each part of the light costs...');
  if (!busy) await pauseLive();
  if (kNow !== 1 || dprNow !== 1) await setK(1);
  R.parts = { w: canvas.width, h: canvas.height, items: ITEMS.map(it => ({ ...it, says: 'not tried', why: '', light: NaN, N: 0, rounds: [], ms: NaN })), cut: '' };
  chk();
  const target = makeTarget(), pose = poseNow();
  try {
    for (let i = 0; i < ITEMS.length; i++) {
      const row = R.parts.items[i];
      setWhere('parts', -1, '', 0, i);
      if (at && at.phase === 'parts' && at.item === i) { R.parts.cut = 'skip'; break; }
      if (nowMs() - tapAt > PARTS_LIMIT_MS) { R.parts.cut = 'time'; break; }
      row.says = '';
      await partItem(row, i, target, pose);
      if (row.job === 'caustic-slice' && fin(row.ms)) R.G = row.ms;
    }
  } finally { if (!gone) target.destroy(); }
  step('parts list ended');
}
async function partItem(row, i, target, pose) {
  const pre = `parts: item ${i + 1} (${row.job}, ${row.q}${row.more ? ' ' + JSON.stringify(row.more) : ''}, ${row.drawing})`;
  const na = async e => {
    if (e === STOP || e === STALL || stopWhy || gone) throw e;
    await Promise.race([device.lost, sleep(50)]);
    if (stopWhy || gone) throw STOP;
    row.says = 'not available'; row.why = String(e && e.message || e).slice(0, 120);
    step(`${pre}: not available (${row.why})`);
  };
  if (row.more && row.more.precision === 'f16' && !gpu.granted.includes('shader-f16')) { row.says = 'not available'; row.why = 'this device has no shader-f16'; step(`${pre}: not available (no shader-f16)`); return; }
  chk();
  step(`${pre}: setQuality asked`, `what the light costs: ${row.name}`);
  try { await gpuDone(bounded(light.setQuality(qualityOf(row.q, row.drawing, row.more)), `${pre}: setQuality`, SETUP_STALL_MS)); } catch (e) { await na(e); return; }
  qualityNow = `${row.name} (the parts list)`;
  step(`${pre}: setQuality answered`);
  const unit = j => { const enc = device.createCommandEncoder({ label: 'sand3d-fps/unit' }); light.bench(enc, target, row.job, { pose, now: bnow, uniforms: j === 0, k: j }); device.queue.submit([enc.finish()]); };
  try {
    row.light = await group(1, 1, () => {
      const enc = device.createCommandEncoder({ label: 'sand3d-fps/light' });
      if (!HW.fencedEncode(light, enc, target, pose, { now: clock600(), sandMoved: !STILL, slices: 1 }, e => { throw e; })) throw new Error('the light did not record');
      device.queue.submit([enc.finish()]);
    }, `${pre}: the light's frame alone`);
    if (guardMs(row.light, 'p') > SLOW_MS) { row.says = 'too slow to measure'; step(`${pre}: too slow to measure`); return; }
    for (let j = 0; j < 2; j++) await group(1, 1, unit, `${pre}: a unit, untimed`);
    let T1 = await group(1, 1, unit, `${pre}: T1`), N = calc.nFor(guardMs(T1, 'p'));
    if (!N) { row.says = 'too slow to measure'; step(`${pre}: too slow to measure`); return; }
    let TN = await group(N, UNITS_MAX, unit, `${pre}: TN`);
    while (TN < UNITS_MIN_MS && N < UNITS_MAX) { N = Math.min(UNITS_MAX, 2 * N); TN = await group(N, UNITS_MAX, unit, `${pre}: TN`); }
    row.N = N;
    for (let r = 0; r < ITEM_ROUNDS; r++) {
      T1 = await group(1, 1, unit, `${pre}: round ${r + 1}, T1`);
      TN = await group(N, UNITS_MAX, unit, `${pre}: round ${r + 1}, TN`);
      row.rounds.push({ T1, TN, N });
    }
    row.ms = M.median(row.rounds.map(x => (x.TN - x.T1) / (x.N - 1)));
    step(`${pre}: ${n(row.ms, 3)} ms`);
  } catch (e) { await na(e); }
}

/* ---- the run ---- */
async function run(wakeP) {
  if (runOn || !live.on || gone || stuck || !live.lightOn || !afterFirstP || !window.__fps.ready) { if (wakeP) wakeP.then(dropWake); return; }
  runOn = true; stopWhy = null; onScreen = null; lostWhere = null;
  stopped = new Promise((_, j) => { stopNow = j; }); stopped.catch(() => {});
  $('start').hidden = true; $('result').hidden = true; $('intro').hidden = true; $('after').hidden = true;
  const ts = gpu.granted.includes('timestamp-query');
  R = newResult(); figuresNow = 'none';
  // (what the last loss asks this run to leave out: taken once, at the tap)
  const sk = skipOf(skipNext) || { noPass: false, only0: false, at: null, what: '' };
  if (skipNext) R.skip = { where: skipNext, what: sk.what };
  skipNext = null; skipClear();
  const t0 = nowMs();
  tapAt = t0; setWhere('');
  runAt = new Date().toISOString();
  step('the tap', 'starting the measurement');
  lowBefore = M.cadence(M.intervalsOf(live.raf.slice(-120))).lowPower;
  try {
    wakeSays = await guard(wakeP || takeWake());
    step('wake lock: ' + wakeSays);
    wakeNote = wakeSays === 'held' ? '' : M.SCREEN_MAY_LOCK;
    if (document.hidden) interrupt('hidden');
    await guard(ops);
    await pauseLive();
    if (kNow !== 1 || dprNow !== 1) await setK(1);
    // the sand alone, the control: at k 1, then with the app's own sand layer (the screen's pixel ratio; not when that is 1)
    await sandAlone(0, sk.only0);
    const sandSlow = !!R.sand[0].trip;
    if (!sandSlow) {
      if (view.dpr > 1) { await setK(1, view.dpr); await sandAlone(1, sk.only0); await setK(1); }
      else R.sand[1] = { same: true };
    }
    // the ladder
    let ended = sandSlow ? 'sand' : '', over = false, count = 0;
    const WHY = { slow: 'the setting before it was too slow', time: 'the time ran out', sand: 'the sand alone was too slow' };
    for (let i = 0; i < LADDER.length; i++) {
      chk();
      if (!ended && sk.only0 && i > 0) { ended = 'skip'; over = true; }
      if (!ended && sameStep(sk.at, 'rung', i, ORDER[0][0], ORDER[0][1])) { ended = 'skip'; over = true; }
      if (!ended && nowMs() - t0 > RUNG_LIMIT_MS) ended = 'time';
      if (ended) { if (WHY[ended]) R.notTried.push({ name: LADDER[i].name, reason: WHY[ended] }); step(`rung ${i}: not tried (${ended})`); continue; }
      const how = await runRung(i, sk.at, sk.only0, count);
      count += ORDER.length;
      if (how === 'slow') ended = 'slow';
      if (how === 'cut') { ended = 'skip'; over = true; }
    }
    R.rungsEnded = true;
    step('the rungs ended');
    // the extra measurements: the sand alone again, the pass times, the parts list
    if (!over && !sandSlow) {
      setWhere('sand3');
      if (sameStep(sk.at, 'sand3', -1, '', 0)) over = true;
      else { if (kNow !== 1 || dprNow !== 1) await setK(1); await sandAlone(2, false); }
    }
    if (!over && !sandSlow && !NO_COST) {
      if (!ts) R.pass = 'not offered';
      else if (sk.noPass) R.pass = 'left out';
      else await passFrames();
      if (R.rungs[0] && R.rungs[0].tripped) R.notTried.push({ name: 'the list of what each part of the light costs', reason: WHY.slow });
      else if (nowMs() - t0 > PARTS_LIMIT_MS) R.notTried.push({ name: 'the list of what each part of the light costs', reason: WHY.time });
      else {
        await partsList(sk.at);
        const left = R.parts.items.filter(x => x.says === 'not tried').length;
        if (R.parts.cut === 'time' && left) R.notTried.push({ name: `${left} of the ${R.parts.items.length} parts of the light`, reason: WHY.time });
      }
    }
    if (R.skip) R.notTried.push({ name: R.skip.what, reason: 'the graphics stopped there last time' });
    chk();
    R.ms = nowMs() - t0;
    step('the run ended with a result', 'showing the result');
    setWhere('');
    resultText = show(R);
  } catch (e) {
    if (e === STALL && !stopWhy && !gone) {
      // (no answer from the graphics, and no loss told: the run stops here and nothing more is asked of them)
      stopWhy = 'stalled'; stuck = true; busy = true;
      step(`no answer: ${stalled}`);
      fail(`the graphics did not answer: ${stalled}`);
    } else if (e !== STOP && !stopWhy) {
      // (a lost device's errors come a moment before the loss is told: it is waited for before another cause is named)
      await Promise.race([device.lost, sleep(300)]);
      if (!stopWhy) { fail('the measure stopped: ' + String(e && e.message || e)); stopWhy = 'failed'; }
    }
  } finally {
    live.sink = null; live.gms = null; live.onTrip = null;
    dropWake();
    // (the same for a light that failed, or an error named before the loss was told: the loss is the cause)
    if (stopWhy === 'light' || stopWhy === 'failed') { await Promise.race([device.lost, sleep(300)]); if (gone) stopWhy = 'lost'; }
    R.ms = R.ms || nowMs() - t0;
    if (stopWhy) showStopped(stopWhy);
    attemptDone();
    // (the breadcrumb stays only for a run the closing page cut short: the next open says so)
    if (!(leaving && stopWhy)) crumbClear();
    stopped = null; stopNow = null; stopWhy = null;
    setWhere('');
    runOn = false; wakeNote = '';
    if (!gone) { say(''); if (!stuck) idleAgain(); }
    window.__fps.done = true;
  }
}
/**
 * After a run, the device alive: still paused, the size back to k 1, today's light with the flat sand, a fresh fill, then
 * the loop again (rule 1: each awaited, nothing in flight).
 */
function idleAgain() {
  return op(async () => {
    if (gone || runOn || stuck) return;
    busy = true; live.token++;
    await drained();
    await readbacksIdle();
    layoutView();
    await setK(1);
    chk();
    await gpuDone(light.setQuality(qualityOf('today', 'flat')));
    qualityNow = 'today\'s light, flat sand';
    chk();
    fill();
    live.mode = 'light';
    resumeLive();
    step('idle again');
  }).catch(e => { if (e === STALL) stuckIdle(); else if (e !== STOP && !gone) fail('after the run: ' + String(e && e.message || e)); });
}
/** A resize outside a run: pause, the new size awaited, resume. Inside a run it is ignored (the run's end reads the window again). */
function onResize() {
  if (runOn || gone || stuck || !live.on) return;
  op(async () => {
    if (runOn || gone || stuck) return;
    step('a resize');
    await pauseLive();
    layoutView();
    await setK(1);
    resumeLive();
  }).catch(e => { if (e === STALL) stuckIdle(); else if (e !== STOP && !gone) { fail('resize: ' + String(e && e.message || e)); if (busy && !runOn) resumeLive(); } });
}
/** No answer from the graphics outside a run (a resize, the return to idle): the page stops asking, says so, and offers Reload. */
function stuckIdle() {
  if (stuck || gone) return;
  stuck = true; busy = true;
  step(`no answer: ${stalled}`);
  fail(`the graphics did not answer: ${stalled}`);
  if (!runOn && !onScreen) showStopped('stalled');
  else if (!runOn) { $('after').textContent = STUCK_SAYS + ' Reload the page before measuring again.'; $('after').hidden = false; offerReload(true); }
}

/* ---- the result ---- */
/** A time for a sentence: one decimal; under 1 ms, two. */
const ms1 = v => !fin(v) ? 'not measured' : Math.abs(v) < 0.95 ? n(v, 2) : n(v, 1);
/**
 * What a result says, from its figures: the sand alone (three, calc.drawingOf, the cost without E), the rungs run
 * ({ r, flat, d3, adds }), the display's frame, Low Power Mode, the large line and the rung it speaks of.
 */
function viewOf(Rr) {
  const sand = Rr.sand.map(p => p && !p.same ? calc.drawingOf([p], false) : null);
  const rungs = Rr.rungs.filter(Boolean).map(r => {
    const f = r.parts.filter(p => p.drawing === 'flat'), d = r.parts.filter(p => p.drawing === '3d');
    const flat = f.length ? calc.drawingOf(f) : null, d3 = d.length ? calc.drawingOf(d) : null;
    return { r, flat, d3, adds: calc.addsOf(flat, d3) };
  });
  const wins = [].concat(Rr.sand.filter(p => p && p.win).map(p => p.win), ...Rr.rungs.filter(Boolean).map(r => r.parts.filter(p => p.win).map(p => p.win)));
  const display = M.median(wins.map(w => w.display)), lowPower = lowBefore || (fin(display) && display >= LOW_POWER_MS);
  const large = calc.largeLine({ sand: sand[0], rungs: rungs.map(x => ({ flat: x.flat, d3: x.d3 })), lowPower });
  return { sand, rungs, display, lowPower, large, rung: large.rung >= 0 ? rungs[large.rung] : null };
}
const plainOf = r => `${r.plain} (${r.w} x ${r.h} pixels)`;
/** The large line's sentences (rule 12). A sentence whose figure was not measured is dropped. */
function sentencesOf(v, Rr) {
  const S = [], L = v.large, g = v.rung, P_ = g ? plainOf(g.r) : '';
  if (L.id === 0) {
    if (fin(v.sand[0].x)) S.push(`With no light at all a frame takes ${ms1(v.sand[0].x)} ms.`);
    S.push(F_SAYS, 'So nothing can keep up here, whatever the light.');
  } else if (L.id === 1) {
    if (fin(g.d3.x)) S.push(`With ${P_} the flat sand keeps up with the screen and the 3D sand does not: with it a frame takes ${ms1(g.d3.x)} ms.`, F_SAYS);
    else S.push(`With ${P_} the flat sand keeps up with the screen and the 3D sand does not.`);
  } else if (L.id === 2) {
    S.push(`With ${P_} the 3D sand keeps up with the screen.`);
    S.push(g.d3.cost.has ? `Its work takes about ${ms1(g.d3.cost.cost)} ms of a frame's 16.7.` : 'How much room is left was not measured.');
    if (g.r.q === 'today' && fin(Rr.G)) S.push(`About one frame in four also carries a slice of the light through the glass: about ${ms1(Rr.G)} ms more.`);
  } else if (L.id === 3) {
    if (fin(g.flat.x)) S.push(`Even with the flat sand a frame takes ${ms1(g.flat.x)} ms with ${P_}, the lightest setting.`, F_SAYS);
    const c = v.sand[0] && v.sand[0].cost;
    if (c && c.has) S.push(`The sand alone takes ${ms1(c.cost)} ms of that.`);
    S.push('The light is what is slow here, not the 3D sand.');
  } else if (ONLY_FLAT) S.push('Only the flat sand was drawn (?only=flat): there is no 3D sand to compare.');
  return S;
}
/**
 * The sand alone, said: its frame with no light, and with the app's own sand layer. The figure is its window's (never
 * under the display's own frame); its work (the cost A) is said beside it where measured, so that 16.7 is not read as a
 * whole frame of work.
 */
function sandSays(v, Rr) {
  const s1 = v.sand[0], s2 = v.sand[1], p2 = Rr.sand[1];
  const work = d => d.cost.has ? ` (its work: about ${ms1(d.cost.cost)} ms)` : '';
  const a = s1 && fin(s1.x) ? `The sand alone, with no light, takes ${ms1(s1.x)} ms a frame${work(s1)}.` : 'The sand alone, with no light: not measured.';
  const b = p2 && p2.same ? 'The app\'s own sand layer is the same size on this screen.'
    : `With the app's own sand layer${p2 && p2.layer ? ` (${p2.layer.w} x ${p2.layer.h})` : ''}: ${s2 && fin(s2.x) ? ms1(s2.x) + ' ms' + work(s2) : 'not measured'}.`;
  return a + ' ' + b;
}
/** The lines every result ends with. */
function alwaysOf(v, Rr) {
  const fw = Math.round(view.w * view.dpr), fh = Math.round(view.h * view.dpr), z = sizeAt(1), ratio = fw * fh / (z.w * z.h);
  const times = ratio >= 20 || Math.abs(ratio - Math.round(ratio)) < 0.05 ? String(Math.round(ratio)) : n(ratio, 1);
  return [ratio > 1.05 ? `The app draws ${fw} x ${fh} pixels today, ${times} times as many as the ${z.w} x ${z.h} here.` : `The app draws ${fw} x ${fh} pixels today, the same as here.`,
    sandSays(v, Rr), STEPS_SAY];
}
const CLASS = { fits: 'keeps up', nofit: 'does not keep up', slow: 'too slow to measure', notmeasured: 'not measured' };
/** A rung's card (rule 14): its name and size; each drawing's class and ms a frame; what the 3D sand adds. */
function cardOf(x) {
  const line = (d, name, is3d) => !d ? `${name}: not measured`
    : d.cls === 'fits' ? `${name}: keeps up, ${ms1(d.win)} ms a frame`
    : d.cls === 'nofit' ? (is3d && d.edge ? `${name}: at the edge: ${ms1(d.win)} ms of 16.7` : `${name}: does not keep up, ${ms1(d.win)} ms a frame`)
    : d.cls === 'slow' ? `${name}: too slow to measure, ${ms1(d.x)} ms a frame`
    : `${name}: not measured${d.trip && d.trip.kind === 'M3' ? `, its first frame took ${n(d.trip.ms, 0)} ms` : ''}`;
  const lines = [line(x.flat, 'Flat sand', false)], a = x.adds;
  if (!ONLY_FLAT) {
    lines.push(line(x.d3, '3D sand', true));
    lines.push(!a ? 'What the 3D sand adds: not measured'
      : a.by === 'frames' ? (a.ms > 0 ? `The 3D sand adds about ${ms1(a.ms)} ms (${n(a.pct, 0)} %), by the frames drawn` : 'The 3D sand adds no time that shows, by the frames drawn')
      : a.none ? `The 3D sand adds no time that shows (under ${ms1(a.S)} ms), by the work alone` : `The 3D sand adds about ${ms1(a.ms)} ms (${n(a.pct, 0)} %), by the work alone`);
  }
  return { title: `${x.r.name}, ${x.r.w} x ${x.r.h} pixels`, lines };
}
const notTriedLines = Rr => Rr.notTried.map(t => `Not tried: ${t.name} (${t.reason}).`);
/** A run's ended parts in a few words, for the breadcrumb and the earlier attempts. */
function briefOf(Rr) {
  const one = p => p.trip ? (p.trip.kind === 'M3' ? `first frame ${n(p.trip.ms, 0)} ms` : `too slow (${n(p.trip.ms, 0)} ms)`) : p.win ? `${n(p.win.ms, 1)} ms a frame` : 'not finished';
  const a = [];
  Rr.sand.forEach((p, i) => { if (p && !p.same) a.push(`sand alone ${i + 1}: ${one(p)}`); });
  for (const r of Rr.rungs) if (r) for (const p of r.parts) a.push(`rung ${r.i} ${p.drawing === '3d' ? '3D' : 'flat'} ${p.run}: ${one(p)}`);
  if (Rr.pass && typeof Rr.pass !== 'string') a.push(`pass times: ${Rr.pass.filter(x => x.passes).length} frames`);
  if (Rr.parts) a.push(`parts: ${Rr.parts.items.filter(x => fin(x.ms)).length} of ${Rr.parts.items.length}`);
  return a.join('; ') || 'none';
}
/** The cards on screen, under a heading. */
function renderCards(cards, heading) {
  const box = $('rows'); box.innerHTML = '';
  if (heading) { const h = document.createElement('h2'); h.className = 'head'; h.textContent = heading; box.append(h); }
  for (const c of cards) {
    const d = document.createElement('div'); d.className = 'row';
    const h = document.createElement('h2'); h.textContent = c.title;
    const ul = document.createElement('ul'); ul.className = 'facts';
    for (const t of c.lines) { const e = document.createElement('li'); e.textContent = t; ul.append(e); }
    d.append(h, ul); box.append(d);
  }
}
/** Every raw figure (rules 4, 5, 6, 9 and 10), for the copied text. */
function rawLines(Rr, v) {
  const L = [], f = (x, d = 2) => n(x, d);
  const partLine = (p, name) => {
    const w = p.win;
    return `  ${name}: first frame alone ${f(p.first, 1)} ms, second ${f(p.second, 1)} ms; window ${w ? `${w.frames} animation frames, ${w.drawn} drawn, ${f(w.ms)} ms a frame${w.few ? ' (under 3 drawn: the window over the frames drawn)' : ''}, display ${f(w.display)} ms, ${w.held ? 'held' : 'not held'}` : 'none'}; ` +
      `rounds ${p.rounds.length ? p.rounds.map(r => `T1 ${f(r.T1)} / TN ${f(r.TN)} (N ${r.N})`).join(', ') : 'none'}${p.trip ? `; trip ${p.trip.kind} (${p.trip.how}: ${f(p.trip.ms, 1)} ms)` : ''}${p.done ? '' : p.trip ? '' : '; not finished'}`;
  };
  const sumLine = (d, name) => d ? `  ${name}: class ${CLASS[d.cls]}${d.edge ? ' (at the edge)' : ''}; win ${f(d.win)} ms, display ${f(d.display)} ms, ${d.heldN} of ${d.windows} windows held; A ${f(d.cost.A, 3)} ms, E ${f(d.cost.E, 3)} ms, cost ${d.cost.has ? f(d.cost.cost, 3) + ' ms' : `none (${d.cost.rounds} rounds; A + E / 30 = ${f(d.cost.cost, 3)})`}, step S ${f(d.cost.S)} ms` : `  ${name}: not run`;
  L.push('Raw figures (ms):');
  Rr.sand.forEach((p, i) => {
    if (!p) { L.push(`Sand alone ${i + 1}: not run`); return; }
    if (p.same) { L.push(`Sand alone ${i + 1} (the app's own sand layer): not run, the screen's pixel ratio is 1`); return; }
    L.push(`Sand alone ${i + 1}${i === 1 ? ' (the app\'s own sand layer)' : ''}: the sand layer ${p.layer ? p.layer.w + ' x ' + p.layer.h : 'not known'} px`);
    L.push(partLine(p, 'the sand alone'));
    L.push(sumLine(v.sand[i], 'summed (the cost is A)'));
  });
  for (const x of v.rungs) {
    const r = x.r;
    L.push(`Rung ${r.i}: ${r.name}: canvas ${r.w} x ${r.h} px (k ${r.k}), sand layer ${r.layer ? r.layer.w + ' x ' + r.layer.h : 'not known'} px${r.tripped ? '; ended by a trip' : ''}${r.cut ? '; cut short (the graphics stopped there last time)' : ''}${r.ended ? '' : '; not finished'}`);
    L.push(`  quality, flat: ${JSON.stringify(r.quality.flat)}`);
    if (!ONLY_FLAT) L.push(`  quality, 3D: ${JSON.stringify(r.quality.d3)}`);
    for (const p of r.parts) L.push(partLine(p, `${LOWER[p.drawing]}, run ${p.run}`));
    L.push(sumLine(x.flat, 'flat sand'));
    if (!ONLY_FLAT) { L.push(sumLine(x.d3, '3D sand')); L.push(`  3D adds: ${x.adds ? `${f(x.adds.ms, 3)} ms (${f(x.adds.pct, 1)} %), ${x.adds.by === 'frames' ? 'by the frames drawn' : 'by the work alone'}${x.adds.none ? ', under the step S ' + f(x.adds.S) : ''}` : 'not measured'}`); }
  }
  if (Rr.pass === null) L.push(`GPU pass times: not run${NO_COST ? ' (?cost=0)' : ''}`);
  else if (typeof Rr.pass === 'string') L.push(`GPU pass times: ${Rr.pass === 'not offered' ? 'not offered (no timestamp-query)' : 'left out (the graphics stopped there last time)'}`);
  else {
    L.push('GPU pass times (one frame each; a frame is trusted when every time is finite and not below 0 and their sum is between 0.2 x (wall - 34) and 1.5 x wall + 2):');
    for (const p of Rr.pass) L.push(`  ${p.name}: ${p.says || `wall ${f(p.wall, 1)} ms, ${p.trusted ? 'trusted' : 'not trusted'}: ${(p.passes || []).map(q => `${q.label} ${f(q.ms, 3)}`).join(', ') || 'no pass'}`}`);
  }
  if (!Rr.parts) L.push(`What each part of the light costs: not run${NO_COST ? ' (?cost=0)' : ''}`);
  else {
    L.push(`What each part of the light costs (ms each, at ${Rr.parts.w} x ${Rr.parts.h} px; the median of (TN - T1) / (N - 1) over ${ITEM_ROUNDS} rounds):`);
    for (const it of Rr.parts.items) L.push(`  ${it.name} [${it.job}, ${it.q}${it.more ? ' ' + JSON.stringify(it.more) : ''}, ${it.drawing}]: ${fin(it.ms) ? f(it.ms, 3) + ' ms' : it.says === 'not tried' ? `not tried (${Rr.parts.cut === 'skip' ? 'the graphics stopped there last time' : 'the time ran out'})` : it.says || 'not finished'}${it.why ? ` (${it.why})` : ''}` +
      `${fin(it.light) ? `; the light's frame alone ${f(it.light, 1)}` : ''}${it.rounds.length ? `; N ${it.N}; ${it.rounds.map(r => `T1 ${f(r.T1)} / TN ${f(r.TN)}`).join(', ')}` : ''}`);
  }
  return L;
}
/** The earlier attempts, for every report. */
function attemptsText() {
  if (!attemptsAtBoot.length) return ['Earlier attempts: none'];
  return ['Earlier attempts:', ...attemptsAtBoot.map(a => `  ${a.when}: ${a.stoppedAt}${a.where ? ` [${whereBrief(a.where)}${a.where.step ? '; step: ' + a.where.step : ''}]` : ''}${a.verdict ? '; result: ' + a.verdict : ''}; ${a.figures}`)];
}
/** How the run measured, for the copied text. */
function methodSays() {
  return [`Method: every frame does the sand's full ${SUBSTEPS} substeps. A drawing: a fresh fill; two frames alone (the first over ${FIRST_MAX_MS} ms: not measured; the second over ${SLOW_MS} ms: too slow); ` +
    `the live loop with at most ${FLIGHT_MAX} frames in flight: ${SETTLE_MS} ms uncounted, then until the light has no slice left (${SETTLE_MAX_MS} ms at most), then a window of ${WINDOW_MS} ms (the sand alone: ${SAND_WINDOW_MS}): ms a frame = (last drawn - first drawn) / (drawn - 1); ` +
    `a frame done over ${SLOW_MS} ms after its submit: 1 in flight from then; three in a row: too slow. Then, paused, ${ROUNDS} times (the sand alone: ${SAND_ROUNDS}): T1 = one frame alone, TN = N back to back, N = clamp(floor(300 / T1), 2, ${GROUP_MAX}); T1 over ${SLOW_MS} ms: too slow.`,
  `A window is held when its ms a frame is over max(17.2, display / 0.97). win = the mean of a drawing's windows. A = the median of (TN - T1) / (N - 1), E = max(0, median T1 - A), cost = A + E / 30 (the sand alone: A), step S = 16.7 / (smallest N - 1); no cost under 3 rounds, with A not above 0, or over 16.7 with no window held. ` +
    'Class: too slow; else does not keep up when win is held; else keeps up. 3D adds: by the frames drawn when both do not keep up, else by the work alone when both have a cost.',
  'T1 is coarse on an iPhone. Windows and costs hold no caustic slice. The sand is a fresh fill, the top bulb full. Windows are 2 s: a warm phone may be slower.',
  `In flight: at most ${FLIGHT_MAX} frames in the live loop, ${GROUP_MAX} in a group, ${UNITS_MAX} units in a group of the parts list; a first frame alone; each group awaited before the next${GUARDS ? '' : SLOW ? ` (a quick run: the guards read 0, but ${SLOW.ms} ms where ?slow points)` : ' (a quick run: the guards read 0)'}; the most in flight since the page loaded ${fl.max}, in one group ${fl.group}`];
}
/** The header every copied text starts with. */
function headText(title) {
  const ai = gpu && gpu.info || {}, z = sizeAt(1);
  return [`Sand frame rate (lab/light/sand3d-fps.html, ${PAGE_STAMP}): ${title}`,
    `When: ${new Date().toISOString()} (UTC)${runAt ? ', the run began ' + runAt : ''}`,
    `Device: ${navigator.userAgent}`,
    `Screen: ${screen.width} x ${screen.height} points; pixel ratio ${view.dpr} (window ${view.w} x ${view.h} CSS px); the canvas at k 1: ${z.w} x ${z.h} px; now ${canvas.width} x ${canvas.height} px; the light's sand layer ${layerNow ? layerNow.w + ' x ' + layerNow.h : 'not known'} texels`,
    `Sand: ${STILL ? 'still (?still=1: the solver stopped, sandMoved false)' : 'moving (an hour\'s glass flowing freely, refilled at each part; sandMoved true)'}`,
    `Quick run: ${QUICK ? 'yes (?quick=1: figures mean nothing)' : 'no'}${OFFSCREEN ? '; drawn offscreen (?offscreen=1)' : ''}; switches: ${switchesSay()}`,
    `Ladder: ${LADDER.map((l, i) => `rung ${i} "${l.name}" k ${l.k}, ${l.q}`).join('; ')}; down ${JSON.stringify(QUAL.down)}; today ${JSON.stringify(QUAL.today)}; 3D adds sand3d ${JSON.stringify(SAND3D)}`,
    `Builds: light ${LIGHT_BUILD}, Real sand ${BUILD}`,
    `Adapter: ${[ai.vendor, ai.architecture, ai.device, ai.description].filter(Boolean).join(' / ') || 'not said'}${ai.fallback ? ' (a fallback adapter)' : ''}; timestamp-query ${gpu && gpu.granted.includes('timestamp-query') ? 'yes' : 'no'}; shader-f16 ${gpu && gpu.granted.includes('shader-f16') ? 'yes' : 'no'}; format ${format}`,
    ...methodSays()];
}
/** The screen's own lines of a result, for the copied text. */
function screenLines(v, Rr, sentences) {
  const L = [`Result: ${v.large.says}`];
  if (sentences.length) L.push(sentences.join(' '));
  L.push(...notTriedLines(Rr));
  for (const x of v.rungs) { const c = cardOf(x); L.push(c.title + ':', ...c.lines.map(t => '  ' + t)); }
  L.push(...alwaysOf(v, Rr));
  return L;
}
/** The large line, its sentences, the cards and the lines every result ends with, on screen. */
function paint(v, Rr, sentences, cards, heading) {
  $('low').textContent = v.lowPower ? LOW_SAYS : ''; $('low').hidden = !v.lowPower;
  $('verdict').textContent = v.large.says; $('verdict').className = v.large.cls;
  $('plain').textContent = sentences.join(' ');
  $('notes').textContent = notTriedLines(Rr).join('\n');
  renderCards(cards, heading);
  $('always').textContent = alwaysOf(v, Rr).join('\n');
}
function show(Rr) {
  const v = viewOf(Rr), sentences = sentencesOf(v, Rr);
  $('stands').hidden = true; $('where').textContent = ''; $('after').hidden = true;
  paint(v, Rr, sentences, v.rungs.map(cardOf), '');
  $('about').textContent = `${STILL ? 'Sand at rest' : 'Sand flowing'}${QUICK ? ', a quick run (its figures mean nothing)' : ''}. Keeps up means the frames drawn kept pace with the screen. Copy the result has every figure.`;
  const L = headText('a result');
  L.push(`Display: ${n(v.display, 2)} ms a frame (${n(fin(v.display) && v.display > 0 ? 1000 / v.display : NaN, 1)} a second), the median of the windows' animation frames; before the tap ${lowBefore ? 'at 30 a second' : 'not at 30 a second'}${v.lowPower ? '. ' + LOW_SAYS : ''}`);
  L.push(`Screen wake lock: ${wakeSays}`);
  L.push(...screenLines(v, Rr, sentences));
  L.push(...rawLines(Rr, v));
  L.push(`Errors: ${errors.length ? errors.join(' | ') : 'none'}`);
  L.push(ledgerSays());
  L.push(...attemptsText());
  L.push(`Step log: ${STEPS.length} steps, ${n(Rr.ms / 1000, 0)} s from the tap; the last 12:`);
  for (const s of STEPS.slice(-12)) L.push(`  ${n(s.t, 0)} / ${s.tap === null ? '-' : n(s.tap, 0)}  ${s.what}`);
  const text = L.join('\n');
  $('text').value = text; $('text').hidden = true; $('copied').textContent = ''; $('b-copy').hidden = false;
  offerReload(!!gone);
  $('result').hidden = false; $('result').scrollTop = 0; $('b-again').hidden = false; $('start').hidden = true;
  attemptVerdict = v.large.says; onScreen = 'result';
  window.__fps.text = text; window.__fps.stopped = null; window.__fps.large = v.large.id;
  return text;
}
const WAIT_SAYS = 'Wait 20 seconds, then reload and measure again. The page will leave out the step that stopped.';
const STUCK_SAYS = `The graphics did not answer for ${STALL_MS / 1000} seconds.`;
/**
 * A stopped run shows what it has. The graphics lost (rule 13): what stopped and where, what to do, and under "Measured
 * before the stop:" the complete rungs' cards and the sand alone; no verdict, unless it stopped after the last rung had
 * ended: then the large line and its sentences too, under "The result stands.". Hidden, or failed: one plain line.
 */
function showStopped(why) {
  const lost = why === 'lost' || !!gone, inRun = runOn;
  const v = viewOf(R), done = v.rungs.filter(x => x.r.ended), stands = lost && inRun && R.rungsEnded && done.length > 0;
  const says = !inRun && lost ? 'The graphics stopped. Reload the page.'
    : lost ? 'The graphics stopped during the measurement.'
    : why === 'stalled' ? `${STUCK_SAYS} Reload the page and measure again.`
    : why === 'light' || !live.lightOn ? 'The light stopped working during the measurement. Reload the page and tap again.'
    : why === 'failed' ? 'The measurement failed. Tap to measure again.'
    : 'The screen went off during the measurement. Tap to measure again.';
  const whereSays = inRun ? `It stopped while: ${plainNow}.` : '';
  say('');
  $('about').textContent = ''; $('copied').textContent = ''; $('text').hidden = true;
  let lines = [];
  if (stands) {
    const sentences = sentencesOf(v, R);
    $('stands').textContent = 'The graphics stopped in the extra measurements. The result stands.'; $('stands').hidden = false;
    paint(v, R, sentences, done.map(cardOf), '');
    $('where').textContent = '';
    $('after').textContent = `${whereSays} ${WAIT_SAYS}`; $('after').hidden = false;
    lines = screenLines(v, R, sentences);
    attemptVerdict = v.large.says + ' (the graphics stopped in the extra measurements)';
  } else {
    $('stands').hidden = true; $('low').hidden = true; $('after').hidden = true;
    $('verdict').textContent = says; $('verdict').className = 'stopped';
    $('where').textContent = whereSays;
    $('plain').textContent = lost && inRun ? WAIT_SAYS : '';
    $('notes').textContent = '';
    const any = inRun && (done.length > 0 || R.sand.some(p => p && p.win));
    renderCards(inRun ? done.map(cardOf) : [], any ? 'Measured before the stop:' : '');
    $('always').textContent = any ? sandSays(v, R) : '';
    if (any) lines = ['Measured before the stop:', ...[].concat(...done.map(x => { const c = cardOf(x); return [c.title + ':', ...c.lines.map(t => '  ' + t)]; })), sandSays(v, R)];
    attemptVerdict = '';
  }
  const L = headText(lost ? 'stopped, the graphics lost' : 'stopped');
  L.push(`Why: ${says}`, inRun ? whereSays : 'It stopped before any measurement.');
  if (lost && inRun) L.push(stands ? 'The graphics stopped in the extra measurements. The result stands.' : 'No verdict: the graphics stopped before the last setting had ended.', WAIT_SAYS);
  L.push(...lines);
  L.push(`Errors: ${errors.length ? errors.join(' | ') : 'none'}`);
  L.push(...diagLines());
  if (inRun) L.push(...rawLines(R, v));
  L.push(...attemptsText());
  resultText = L.join('\n');
  $('b-copy').hidden = false;
  offerReload(lost || stuck || !live.lightOn);
  $('result').hidden = false; $('result').scrollTop = 0; $('start').hidden = true;
  onScreen = 'stopped';
  window.__fps.stopped = lost ? 'lost' : why; window.__fps.text = resultText; window.__fps.stands = stands; window.__fps.done = true;
}
/**
 * The graphics lost with a result (or a stopped run) already on screen: it stays, the large line, its sentences and the
 * copied text; one line is added, and the buttons turn to Reload.
 */
function lostAfter() {
  const says = `The graphics stopped after this ${onScreen === 'result' ? 'result' : 'run'}. Reload the page before measuring again.`;
  $('after').textContent = says; $('after').hidden = false;
  resultText += `\nAfter it: ${says} (reason ${JSON.stringify(lostInfo && lostInfo.reason)}, ${new Date(lostAtMs).toISOString()}, during the step: ${lostIn})`;
  $('text').value = resultText; $('copied').textContent = '';
  offerReload(true);
  window.__fps.text = resultText; window.__fps.lostAfter = true;
}
/** Measure again, or (the graphics gone, the light off) Reload in its place; the start button likewise. */
function offerReload(dead) {
  for (const id of ['b-again', 'b-go']) {
    const b = $(id);
    if (dead) { b.textContent = 'Reload'; b.disabled = false; b.onclick = () => location.reload(); }
  }
  if (!dead) { $('b-again').textContent = 'Measure again'; $('b-again').onclick = againClick; }
  $('b-again').hidden = false;
}
function copy() {
  const ta = $('text'), note = $('copied'), text = resultText;
  ta.value = text;
  const ok = () => { note.textContent = 'Copied. Paste it into a message.'; };
  const byHand = () => {
    ta.hidden = false;
    try { ta.focus(); ta.setSelectionRange(0, text.length); if (document.execCommand('copy')) { ok(); return; } } catch (e) { /* (below) */ }
    note.textContent = 'Not copied: the text is selected below; copy it by hand.';
  };
  try { if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(ok, byHand); else byHand(); } catch (e) { byHand(); }
}

/* ---- start ---- */
function againClick() { $('intro').hidden = true; run(takeWake()); }
/** The page did not start: the result screen with what happened, Copy the result, and Reload. */
function bootFailed(says) {
  if (window.__fps.failed) return;
  say(''); $('start').hidden = true; $('intro').hidden = true;
  $('verdict').textContent = says; $('verdict').className = 'stopped';
  $('plain').textContent = ''; $('rows').innerHTML = ''; $('about').textContent = ''; $('notes').textContent = ''; $('always').textContent = ''; $('low').hidden = true; $('stands').hidden = true;
  $('where').textContent = `It stopped while: ${plainNow}.`;
  resultText = [`Sand frame rate (lab/light/sand3d-fps.html, ${PAGE_STAMP}): did not start`, `When: ${new Date().toISOString()} (UTC)`, `Why: ${says}`,
    `It stopped while: ${plainNow}.`, `Device: ${navigator.userAgent}`, `Screen: ${screen.width} x ${screen.height} points`, `Errors: ${errors.length ? errors.join(' | ') : 'none'}`,
    ...diagLines()].join('\n');
  $('b-copy').hidden = false;
  offerReload(true);
  $('result').hidden = false;
  window.__fps.failed = says; window.__fps.text = resultText;
}
function noWebGPU() {
  $('nogpu').hidden = false; $('start').hidden = true; $('intro').hidden = true; $('overlay').hidden = true; canvas.hidden = true;
  window.__fps.nogpu = true;
}
/** After a loss no device is made for LOSS_WAIT_MS: the page counts down, then starts. */
async function waitAfterLoss() {
  const b = $('b-go');
  let left = readyAt - Date.now();
  if (left <= 0) return;
  step('boot: waiting after a loss', 'waiting after the graphics stopped');
  window.__fps.waiting = true;
  for (; left > 0; left = readyAt - Date.now()) {
    const sec = Math.ceil(left / 1000);
    b.textContent = `Wait ${sec} s...`; b.disabled = true;
    say(`The graphics stopped a moment ago. The page waits ${LOSS_WAIT_MS / 1000} s after that before it starts, to be safe: ${sec} s left.`);
    await sleep(Math.min(left, 1000));
  }
  window.__fps.waiting = false;
  b.textContent = 'Starting...'; say('Starting...');
}
async function boot() {
  const pre = window.__fps || {};
  window.__fps = { done: false, text: '', nogpu: false, started: false, ready: false, waiting: false, stopped: null, errors, loseAt: QUICK && typeof pre.loseAt === 'string' ? pre.loseAt : '' };
  if (QUICK) Object.assign(window.__fps, { calc, step: () => stepNow, stepN: () => stepCount, steps: () => STEPS.map(s => ({ t: s.t, what: s.what })), where: () => ({ ...where, on: runOn }), result: () => R,
    flight: () => ({ n: fl.n, max: fl.max, group: fl.group, cap: live.cap }), ledger: () => ({ encoders: led.encoders, submitted: led.buffers, heldMax: led.heldMax }),
    loseDevice: () => { if (device && !selfDestroyed) { selfDestroyed = true; device.destroy(); } } });
  $('b-copy').onclick = copy;
  // (the wake lock asked in the tap's own handler: a browser grants it only to a user's gesture)
  $('b-go').onclick = () => { run(takeWake()); };
  $('b-again').onclick = againClick;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { everHidden = true; step('the page was hidden'); interrupt('hidden'); }
    else if (runOn && wakeSays === 'held' && !wake) takeWake();
  });
  // (pagehide: the page may be going away, or only into the back/forward cache; pageshow: it is back, and a run that ended since left no breadcrumb)
  addEventListener('pagehide', () => { if (runOn) leaving = true; everHidden = true; step('the page was closed (pagehide)'); interrupt('hidden'); });
  addEventListener('pageshow', () => { leaving = false; if (!runOn) crumbClear(); });
  const sk = skipOf(skipNext);
  if (sk) { $('prev').textContent = `Last time the graphics stopped while: ${skipNext.plain || 'measuring'}. This run will leave out: ${sk.what}.`; $('prev').hidden = false; }
  else if (prevRun) { $('prev').textContent = prevRun.plain ? `The last run did not finish: it stopped while ${prevRun.plain}.` : 'The last run did not finish.'; $('prev').hidden = false; }
  if (!navigator.gpu) { noWebGPU(); return; }
  await waitAfterLoss();
  step('boot: adapter and device asked', 'starting the page: opening the graphics');
  try { gpu = await G.openDevice(); }
  catch (e) {
    if (e && (e.code === 'noadapter' || e.code === 'nogpu')) { noWebGPU(); return; }
    bootFailed('The graphics could not be opened: ' + String(e && e.message || e)); return;
  }
  device = gpu.device; format = navigator.gpu.getPreferredCanvasFormat();
  wrapDevice(device);
  device.addEventListener('uncapturederror', e => fail('a GPU error: ' + String(e && e.error && e.error.message || e).slice(0, 160)));
  device.lost.then(info => {
    gone = info || {};
    lostInfo = { reason: info && info.reason, message: info && info.message }; lostIn = `${stepNow} (${plainNow})`; lostAtMs = Date.now();
    lostWhere = { ...where, step: stepNow, plain: plainNow };
    lostWrite(lostAtMs);                   // (whatever the page was doing: the next open makes no device for LOSS_WAIT_MS from it)
    if (runOn && where.phase) skipWrite(lostWhere);   // (the next run, once, leaves that step out)
    step(`the graphics were lost: ${info && info.reason}`);
    interrupt('lost');
    fail('the graphics stopped: ' + String(info && info.message || info && info.reason || ''));
    if (runOn) return;                     // (the run says it: showStopped)
    say('');
    if (!live.on || !window.__fps.ready) bootFailed('The graphics stopped while the page was starting. Reload the page.');
    else if (onScreen) lostAfter();        // (a result on screen stays)
    else showStopped('lost');
  });
  step(`boot: device opened (adapter ${n(gpu.adapterMs, 0)} ms, device ${n(gpu.deviceMs, 0)} ms)`, 'starting the page');
  try {
    if (!OFFSCREEN) ctx = HW.sceneContext(canvas, device, format);
    const lib = new ShaderLibrary(new URL('../../realsand/shaders/', import.meta.url));
    grainsL = new GrainRenderer(device, sandCanvas, { offscreen: true });
    [solver, light] = await Promise.all([
      Solver.create(device, lib).then(x => { step('boot: the solver made'); return x; }),
      createLight({ device, format, features: gpu.granted, onError: s => fail(s), quality: { optics: QUAL.today.optics, precision: QUAL.today.precision } }).then(x => { step('boot: the light made'); return x; })
    ]);
    chk();
    await light.setScene(SCENE);
    step('boot: scene set');
    chk();
    light.setLights(SUN, MOON, 0);
    light.setInputs({ edge: EDGE, alpha: { glass: 1, sand: 1, spill: 1, shadow: 1 }, sandTurned: false });
    glass = glassFor();
    layoutView();
    const z = sizeAt(1);
    canvas.width = z.w; canvas.height = z.h;
    if (OFFSCREEN) offTex = makeTarget();
    await light.setGlass(glass.geo, P.profile);
    step('boot: glass set');
    chk();
    await light.setSize({ ...HW.lightSize(view, view.s0), dpr: 1 });
    chk();
    readLayer();
    step(`boot: size set (k 1: ${z.w} x ${z.h} px; the sand layer ${layerNow ? layerNow.w + ' x ' + layerNow.h : 'not known'})`);
    grainsL.format = light.sandTarget().format;
    await grainsL.init(solver.shaders);
    chk();
    const g = glass.g;
    solver.configure(g, Math.ceil(glass.points * 1.05) + 1024, Math.max(72, SET.cap, SUBSTEPS));
    grainsL.bind(solver.buffers.particles); grainsL.setWarp(g.warp, g.cx, g.cy, halfRows(g), g.W); grainsL.setPalette(palette('coarse')); grainsL.setTones(TONES);
    fill();
    step('boot: the sand filled; frames begin');
    addEventListener('resize', onResize);
    live.on = true; window.__fps.started = true;
    HW.frames(frame);
  } catch (e) {
    if (gone || e === STOP) return;        // (the loss says it)
    console.error(e);
    fail('could not start: ' + String(e && e.message || e));
    bootFailed('The page could not start: ' + String(e && e.message || e));
  }
}
boot();
