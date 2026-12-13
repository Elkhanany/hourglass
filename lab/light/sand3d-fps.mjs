/*
 * Hourglass light lab: the sand3d trial's frame rate on the phone, in one tap (sand3d-fps.html).
 * The owner's rule is "no loss of frame rate", and only the phone can answer it: this page draws
 * Real sand's glass through the light as the light test page composes it (test.mjs: the solver, its
 * grains drawn offscreen into the light's sand layer through host-web.mjs sandInto, the pace, no
 * valve: an hour's glass flowing freely; sunlit by sandLitLook; frames by HW.frames; the encode fenced
 * by HW.fencedEncode), first with today's flat sand and then with the 3D body (the light's quality
 * sand3d: docs/design/light.md section 7), and says what the 3D costs.
 *
 * One tap: the 3D pipeline is made first, nothing drawn with it (no shader compile is timed); then flat, 3D,
 * 3D, flat (the order cancels warming and drift; the first and second run of each are listed, so throttling
 * shows as a gap between them). Each part: the sand refilled; the drawing's first frame alone, the live
 * loop held (over FIRST_MAX_MS: not gone on with at this size); SETTLE to settle; MEASURE of the live glass;
 * then the cost. Two figures per part, because requestAnimationFrame is capped at the display's rate
 * (60 Hz in an iPhone's Safari) and a 3D that costs more can still show 60:
 *  1. as the app would run: frames a second, the median and 95th percentile frame time, the window's ms a
 *     frame (window ms over frames drawn), the sand's speed, and each frame's true time;
 *  2. what it costs, uncapped, with nothing else in flight, in rounds: one frame with the sand's occupancy
 *     due (T_occ), then four times one frame alone (T1) and two back to back (T2), each group awaited.
 *     A = the mean of T2 - T1 pair by pair, E = the mean of T_occ - its round's T1 (six or more: the largest
 *     and the smallest dropped); the occupancy comes due every 500 ms of the light's clock, so a frame in the
 *     live glass costs A + E x T / 500 with T = max(the display's frame, A / (1 - E / 500)); the medians'
 *     figure is kept beside it (pairCost). The light alone (the solver stopped), then Real sand's frame (8
 *     substeps, its grains) with the light; plus the GPU's own pass times where timestamp-query is offered.
 * What may be in flight is one rule (the constants below, FLIGHT_MAX to FIRST_MAX_MS): WebKit ends its
 * graphics process when a command buffer has not completed 3 s after its commit, the wait in the queue
 * counted, so everything in flight is kept to about 1 s. Two frames in flight only while a frame's true time
 * is under 450 ms; one from 450 to 1000 ms (the cost then by single frames); over 1000 ms for one measured
 * frame, or three in a row in the live glass, the drawing is too slow to measure at this size; a first frame
 * goes alone and is awaited. A flat sand too slow: nothing later is drawn at that size. With only the live
 * window's figure (?bursts=0) the light is called too slow only when frames were skipped or a frame took over
 * 1.1 display frames (liveSlow). A run stopped by a lost device shows what it measured before; a loss at any
 * time is written (the next measure waits 20 s after it), and a result already on screen stays; a button
 * reloads the page at half the size. The light's `now` in the cost steps STEP_MS a frame; the live frames'
 * `now` is carried past it (shift), so it only goes forward.
 *
 * ?still=1: the solver stopped once the sand has settled on the shut neck (sandMoved false): the cost at
 * rest, the cost too. ?quick=1: every phase in seconds and the drawing at a tenth of the
 * screen's pixels (the smoke run's on a computer without a GPU; its figures mean nothing); the limits of the rule
 * are then off, but with ?guards=1 (on, and four pairs a round: tools/test/light-sand3d-fps.test.js), or for one
 * drawing with ?slow=flat or ?slow=3d (its frames counted as at least 1300 ms, or ?slowms=N). ?offscreen=1: the
 * light draws into a texture, not the canvas (headless browsers lose the device presenting one). ?tier=N: passed
 * to the 3D quality as sand3d.tier (round 2's setQuality accepts a key it does not read; round 3 reads it).
 *
 * The run holds the screen's wake lock (as test.mjs's long run; taken in the tap's handler, again on visibilitychange,
 * released at its end; refused, the line says so, with measure.mjs SCREEN_MAY_LOCK). A run interrupted (the page
 * hidden, the screen off, the graphics lost) gives no figures: one plain line says what happened and what to do; its
 * waits race the interruption, so a hidden page's GPU promise that never settles does not leave it measuring. A
 * display drawing at 30 a second (its frame 25 ms or more: Low Power Mode) is said above the verdict.
 *
 * Only a run whose four parts all finished gives a verdict; a light switched off by a failure counts as an interruption.
 * Each run says the sand's speed (sand seconds over wall seconds: the pace cuts substeps when the GPU is behind, so frames
 * a second can stay at 60 while a frame is too slow); a slope that is not positive is left out and said; two runs of a
 * drawing more than 25 % apart are said. ?quick=1 adds test hooks (window.__fps.loseDevice, step, pairCost, liveSlow, liveCost, ledger, flight, trips).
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
import { newPace, paceReset, paceSkip, paceBudget, paceFrame, paceSubmit, paceDone, paceValve } from '../../realsand/pace.mjs';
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
/** Switches for narrowing a failure down by hand, each said in the report: ?only=flat (the 3D sand never asked for: two flat runs),
 *  ?bursts=0 (no bursts: frames a second only), ?scale=0.25-1 (the drawing at that share of the screen's pixels each way),
 *  ?ledger=0 (this page's device not wrapped: nothing counted). */
const ONLY_FLAT = Q.get('only') === 'flat', NO_BURSTS = Q.get('bursts') === '0', LEDGER = Q.get('ledger') !== '0';
const SCALE = Q.has('scale') && Number.isFinite(+Q.get('scale')) ? Math.max(0.25, Math.min(1, +Q.get('scale'))) : 1;
/** The scale the drawing has now (a rung's size: set before a part, never during one). */
let drawScale = SCALE;
/** The phases' times, ms (?quick=1: seconds in all). */
const SETTLE = QUICK ? 600 : 2000, MEASURE = QUICK ? 2000 : 8000;
/** The cost by pairs (M4): rounds of one frame with the occupancy due, then reps x (one frame alone; two back to back), each group awaited; until budget ms or max rounds, at least min. */
const PAIRS = QUICK ? { reps: Q.get('guards') === '1' ? 4 : 1, min: 1, max: 1, budget: 0 } : { reps: 4, min: 3, max: 12, budget: 4000 };
/**
 * What may be in flight: the one rule, for the live glass and the cost alike. f is a frame's true time: from the frame
 * before it done to it done while the queue was busy, from its submit to done when nothing else was in flight (never a
 * submit to done behind another frame: that is two frames).
 *  - never more than FLIGHT_MAX frames of this page in flight, whatever realsand/pace.mjs's valve lets go, at boot too;
 *  - two in flight only while f is under PAIR_MAX_MS (all in flight then completes within about 0.9 s);
 *  - one in flight while f is PAIR_MAX_MS to SINGLE_MAX_MS (the cost is then measured by single frames);
 *  - too slow to measure at this size (the trip): one measured frame over SINGLE_MAX_MS, or three frames in a row of
 *    the live glass over it;
 *  - a first frame (boot's, each drawing's, the first after a pause) goes alone and is awaited before anything else is
 *    submitted; after it one in flight until one normal frame under PAIR_MAX_MS has been seen. A drawing's first frame
 *    over FIRST_MAX_MS: the drawing is not gone on with at this size;
 *  - a frame with the sand's occupancy due is drawn alone and held to SINGLE_MAX_MS.
 * WebKit ends its graphics process when a command buffer has not completed 3 s after its commit, the wait in the queue counted.
 */
const FLIGHT_MAX = 2, PAIR_MAX_MS = 450, SINGLE_MAX_MS = 1000, FIRST_MAX_MS = 1500;
/** The sand's occupancy comes due by the light's clock every this many ms while the sand moves (engine/light.mjs SAND_SHADOW_MS). */
const OCC_MS = 500;
/** ?quick=1 turns the limits above off (a software adapter's frames mean nothing); ?quick=1&guards=1 keeps them on, with four pairs a round (the page's own suite). */
const GUARDS = !QUICK || Q.get('guards') === '1';
/** After a lost device the next measure waits this long (M8: two crashes of the graphics process more than 30 s apart). */
const LOSS_WAIT_MS = 20000;
/** ?quick=1&slow=3d (or flat): every frame of that drawing counted as at least 1300 ms (?slowms=N: as N), its limits on, for the guards' smoke. */
const SLOW_HOOK = QUICK ? Q.get('slow') : null;
const SLOW_HOOK_MS = Q.has('slowms') && +Q.get('slowms') > 0 ? +Q.get('slowms') : 1300;
/** The light's clock in a burst, ms a frame: a frame at 60 a second, a little over (30 of them pass the occupancy's 500 ms). */
const STEP_MS = 16.7;
/** Real sand's substeps in a burst's frame (480 a second at 60 frames a second). */
const SUBSTEPS = 8;
/** ?quick=1: the drawing at this share of the screen's pixels (a software adapter's composite costs seconds a frame at full size). */
const QUICK_SCALE = 0.1;
/** ?still=1: the solver runs this long (sand seconds, the neck shut) after a fill, then stops (?quick=1: it does not run at all, the sand left as filled). */
const STILL_S = QUICK ? 0 : 1.5;
/** The verdict's lines, ms a frame of Real sand and the light with the 3D sand. */
const FITS_MS = 12, FRAME_MS = 1000 / 60;
/** The display's frame at or above this (ms): drawing at 30 a second, as Low Power Mode makes an iPhone. */
const LOW_POWER_MS = 25;
/** This page's own stamp, in the copied text: raised whenever what it measures or how changes. */
const PAGE_STAMP = 'frame-rate page 4';
/** Per drawing, the two runs differ by more than this share: said (the phone may have warmed up). */
const RUNS_APART = 0.25;
const LOW_SAYS = 'This phone is drawing at 30 frames a second: Low Power Mode may be on. Turn it off and measure again.';
const SPEED_SAYS = 'Frames a second can stay at 60 even when a frame is too slow, because the sand then takes fewer steps and falls more slowly; the verdict comes from the time a frame needs, not from frames a second.';

const $ = id => document.getElementById(id);
const P = globalThis.HourglassPhysics;       // glass/shapes.js: makeGeometry, profile
const Pose = globalThis.HourglassLight.pose; // engine/pose.js: poseFor
const sleep = ms => new Promise(r => setTimeout(r, ms));
const nowMs = () => performance.now();
const n = M.n;

/* ---- the glass and the light, as test.mjs has them ---- */
const APP_G = 3300, REAL_HEIGHT_MM = 110, RC = 0.36, FULL = 0.78, GATE_S = 0.5;
const MATERIAL = MATERIALS.coarse;
const SHUT = () => ({ flip: false, vcap: 0, allow: new Float32Array([ALLOW_SHUT]), flags: NECK_ON });
const SCENE = defaultScene();
const SUN = sunState(SCENE), MOON = moonState(SCENE, 'neutral');
const EDGE = [0xec / 255, 0xe9 / 255, 0xe2 / 255];
const TONES = HW.toneTable(palette('coarse'));
/** Today's live quality (test.mjs LIVE_QUALITY), the flat sand: sand3d null. */
const FLAT = Object.freeze({ optics: 'step2', precision: 'f32', sand3d: null });
/** The 3D sand: the trial's body, upright, no layers (round 2 reads tiltDeg and rev; ?tier=N passed as sand3d.tier). */
const SAND3D = Object.freeze({ tiltDeg: 0, layers: false, ...(TIER !== null ? { tier: TIER } : {}) });
const D3 = Object.freeze({ optics: 'step2', precision: 'f32', sand3d: SAND3D });

/* ---- state ---- */
let gpu = null, device = null, format = 'bgra8unorm', solver = null, light = null, grainsL = null, ctx = null, glass = null, offTex = null;
const canvas = $('scene');
const sandCanvas = { width: 1, height: 1, getContext: () => null };
const view = { w: 390, h: 844, dpr: 1, s0: 1, cx: 195, cy: 422 };
const live = { on: false, acc: 0, lastNow: 0, lastSteps: 0, simTime: 0, gateUntil: 0, raf: [], kfHold: 1, litFrame: 0, fresh: true,
  slices: Infinity, sink: null, drawn: 0, firstSent: false, firstDone: false, lightOn: true, kind: 'flat', over: 0, guardOn: false, gsink: null,
  cap: 1, normal: 0 };
const pace = newPace();
let busy = false;
/** This page's own frames in flight (the rule above): n now, the most ever, when the last one was done. */
const fl = { n: 0, max: 0, lastDone: 0 };
/**
 * A frame was just submitted: in flight until its work is done. Resolves with its true time f, ms: from the later of its
 * submit and the frame before it done, until it is done.
 */
function inFlight() {
  const tSub = nowMs();
  fl.n++; fl.max = Math.max(fl.max, fl.n);
  return device.queue.onSubmittedWorkDone().then(() => { const t = nowMs(), f = t - Math.max(tSub, fl.lastDone); fl.n = Math.max(0, fl.n - 1); fl.lastDone = t; return f; },
    e => { fl.n = Math.max(0, fl.n - 1); throw e; });
}
/** Until none of this page's frames is in flight. */
async function drained() {
  for (let i = 0; i < 400 && fl.n > 0; i++) { await guard(device.queue.onSubmittedWorkDone()); if (fl.n > 0) await wait(5); }
  if (fl.n > 0) throw new Error('frames still in flight');
}
/** The light's clock: the live frames' now plus shift, carried past the bursts' (bnow) so it only goes forward. */
let shift = 0, bnow = 0;
const errors = [];
let gone = null, runOn = false, resultText = '';
/**
 * A run interrupted (the page hidden, the screen off, the graphics lost) gives no figures: stopWhy says why ('hidden' | 'lost'),
 * and every wait of the run races stopped (a hidden page's GPU promises may never settle), which then rejects with STOP.
 */
const STOP = new Error('interrupted');
let stopWhy = null, stopNow = null, stopped = null;
/** An await of the run: raced against an interruption, and checked right after it (a lost device's promises settle at once). */
const guard = p => (stopped ? Promise.race([p, stopped]) : p).then(v => { if (stopWhy || gone) throw STOP; return v; });
/** After a group: a moment for a loss to be told (device.lost can come just after the group's promise), then checked. */
const settledLoss = () => guard(Promise.race([device.lost, sleep(0)]));
const wait = ms => guard(sleep(ms));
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

/* ---- what the page did and asked, for the report: the step log, the breadcrumb, the ledger ---- */
let tapAt = null, lastLine = '', plainNow = 'starting the page', stepNow = 'boot', runIndex = -1, qualityNow = 'flat';
let selfDestroyed = false, everHidden = false, lostInfo = null, lostIn = '', leaving = false;
/** What is on the result screen now: 'result', 'stopped' or null (R3: a loss after it leaves it there). */
let onScreen = null;
/** The step log: { t (ms since the page loaded), tap (ms since the tap, or null), what }; the first 40 kept and the newest. */
const STEPS = [], STEP_MAX = 600;
function step(what, plain) {
  try {
    if (plain) plainNow = plain;
    stepNow = what;
    const t = nowMs();
    STEPS.push({ t, tap: tapAt === null ? null : t - tapAt, what });
    if (STEPS.length > STEP_MAX) STEPS.splice(40, STEPS.length - STEP_MAX);
    if (runOn) crumbWrite();
  } catch (e) { /* (the log never breaks the run) */ }
}
/** The breadcrumb (localStorage): the newest state of a run under way, kept if the tab is killed; read at the next open. */
const CRUMB = 'hourglass-sand3d-fps:run';
function crumbWrite() {
  try { localStorage.setItem(CRUMB, JSON.stringify({ stamp: PAGE_STAMP, when: new Date().toISOString(), runAt, step: stepNow, plain: plainNow, run: runIndex, quality: qualityNow,
    scale: SCALE, figures: rowsBrief(curRuns), lostAt: lostInfo ? lostAtMs : null, bytes: led.bytes, peak: led.peak, submits: led.submits, maxFlight: led.maxFlight })); } catch (e) { /* (storage refused) */ }
}
function crumbClear() { try { localStorage.removeItem(CRUMB); } catch (e) { /* (storage refused) */ } }
/** Storage may hold anything (another build's value, a broken one): every value read is brought to its type first. */
const str = (v, d = '') => typeof v === 'string' ? v : d;
const num = (v, d = 0) => typeof v === 'number' && Number.isFinite(v) ? v : d;
/** A lost device's time (ms since 1970), or null: one more than a minute in the future is not believed. */
const lostOk = v => typeof v === 'number' && Number.isFinite(v) && v > 0 && v <= Date.now() + 60000 ? v : null;
function crumbRead() {
  try {
    const v = JSON.parse(localStorage.getItem(CRUMB) || 'null');
    if (!v || typeof v !== 'object' || Array.isArray(v)) return null;
    return { when: str(v.when, 'not known'), runAt: str(v.runAt), step: str(v.step), plain: str(v.plain), run: num(v.run, -1), quality: str(v.quality, 'not known'), scale: num(v.scale, 1),
      figures: str(v.figures, 'none'), lostAt: lostOk(v.lostAt), bytes: num(v.bytes), peak: num(v.peak), submits: num(v.submits), maxFlight: num(v.maxFlight) };
  } catch (e) { return null; }
}
/** An earlier open's run that did not finish (its breadcrumb), or null. */
const prevRun = crumbRead();
/** The last three attempts (M7: when, the scale, where each stopped, its figures, when its device was lost), kept in localStorage. */
const ATTEMPTS = 'hourglass-sand3d-fps:attempts';
function attemptsRead() {
  try {
    const v = JSON.parse(localStorage.getItem(ATTEMPTS) || '[]');
    return (Array.isArray(v) ? v : []).filter(a => a && typeof a === 'object').map(a => ({ when: str(a.when, 'not known'), scale: num(a.scale, 1), stoppedAt: str(a.stoppedAt, 'not known'),
      verdict: str(a.verdict), figures: str(a.figures, 'none'), lostAt: lostOk(a.lostAt) }));
  } catch (e) { return []; }
}
function attemptsWrite(list) { try { localStorage.setItem(ATTEMPTS, JSON.stringify(list.slice(-3))); } catch (e) { /* (storage refused) */ } }
/** When the graphics were last lost (R3): written by the device.lost handler itself, whatever the page was doing. */
const LOST = 'hourglass-sand3d-fps:lostAt';
function lostWrite(at) { try { localStorage.setItem(LOST, JSON.stringify(at)); } catch (e) { /* (storage refused) */ } }
function lostRead() { try { return lostOk(JSON.parse(localStorage.getItem(LOST) || 'null')); } catch (e) { return null; } }
// (a run whose page went away mid-run becomes an attempt, once: the run itself may have written it as the page closed; its
//  breadcrumb then cleared; prevRun keeps it for this open's line. A breadcrumb that is not one is cleared too.)
if (prevRun) {
  const list = attemptsRead(), at = prevRun.runAt || prevRun.when;
  if (!list.some(a => a.when === at)) attemptsWrite([...list, { when: at, scale: prevRun.scale, stoppedAt: `${prevRun.plain || 'not known'} (the page went away)`, figures: prevRun.figures, lostAt: prevRun.lostAt }]);
}
crumbClear();
const attemptsAtBoot = attemptsRead();
/** M8: no measure before 20 s after the last lost device (never a longer wait than that). */
const readyAt = Math.min(Date.now() + LOSS_WAIT_MS, Math.max(0, (lostRead() || 0) + LOSS_WAIT_MS, ...attemptsAtBoot.map(a => a.lostAt ? a.lostAt + LOSS_WAIT_MS : 0)));
let attemptVerdict = '', lostAtMs = 0;
/** This run as an attempt, kept for the next opens. */
function attemptDone() {
  if (!runOn) return;
  const stoppedAt = stopWhy ? plainNow + (leaving ? ' (the page went away)' : '') : 'finished';
  attemptsWrite([...attemptsRead(), { when: runAt, scale: SCALE, stoppedAt, verdict: attemptVerdict, figures: rowsBrief(curRuns), lostAt: lostInfo ? lostAtMs : null }]);
}
const prevSays = () => prevRun ? `The run before this one stopped at: ${prevRun.step || 'not known'} (${prevRun.plain || 'not known'}), ${prevRun.when}; run ${prevRun.run + 1}, quality ${prevRun.quality}; ${mb(prevRun.bytes)} alive (peak ${mb(prevRun.peak)}), ${prevRun.submits} submits, at most ${prevRun.maxFlight} in flight` : '';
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
  if (NO_BURSTS) a.push('no cost bursts, frames a second only (?bursts=0)');
  if (SCALE !== 1) a.push(SCALE === 0.5 ? 'drawn at half size (?scale=0.5)' : `drawn at ${n(100 * SCALE, 0)} % size each way (?scale=${SCALE})`);
  if (!LEDGER) a.push('nothing counted (?ledger=0)');
  return a.join('; ') || 'none';
}
/** What every report carries about where the page was and what it had asked of the graphics. */
function diagLines(stepsShown = 40) {
  const L = [], ai = gpu && gpu.info || {}, lim = device && device.limits || {};
  let st = null; try { st = light && light.sandTarget(); } catch (e) { /* (not known) */ }
  L.push(`Page: ${PAGE_STAMP}; parameters: ${location.search || 'none'}; switches: ${switchesSay()}`);
  if (lostIn) L.push(`Lost during the step: ${lostIn}`);
  L.push(`Step: ${stepNow} (${plainNow}); ${tapAt === null ? 'before the tap' : n((nowMs() - tapAt) / 1000, 1) + ' s after the tap'}; ${n(nowMs() / 1000, 1)} s after the page loaded`);
  L.push(`Last line on screen: ${lastLine || '(none)'}`);
  L.push(`Graphics lost: ${lostInfo ? `yes, reason ${JSON.stringify(lostInfo.reason)}, message ${JSON.stringify(lostInfo.message)}${selfDestroyed ? ' (by this page\'s own test hook)' : lostInfo.reason === 'destroyed' ? ' (on WebKit: the graphics process ended)' : ''}` : 'no'}; page ever hidden: ${everHidden ? 'yes' : 'no'}; screen wake lock: ${wakeSays}${wake ? ' (held now)' : ''}`);
  L.push(`Adapter: vendor ${JSON.stringify(ai.vendor || '')}, architecture ${JSON.stringify(ai.architecture || '')}, device ${JSON.stringify(ai.device || '')}, description ${JSON.stringify(ai.description || '')}, fallback ${!!ai.fallback}; features ${gpu ? gpu.granted.join(', ') || 'none' : 'n/a'}; maxTextureDimension2D ${lim.maxTextureDimension2D}, maxBufferSize ${lim.maxBufferSize}`);
  L.push(`Canvas: ${canvas.width} x ${canvas.height} px; the light's sand layer ${st ? st.w + ' x ' + st.h : 'not known'}; grains ${solver ? solver.count : 'n/a'}; quality now ${qualityNow}; frames in flight ${fl.n} (the most ever ${fl.max}); readbacks pending ${solver && solver.readbacks ? solver.readbacks.filter(r => r.pending).length : 'n/a'}`);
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

/* ---- the screen ---- */
function layout() {
  const v = HW.viewOf(window);
  Object.assign(view, { w: v.w, h: v.h, dpr: v.dpr, cx: v.w / 2, cy: v.h / 2 });
  if (glass) view.s0 = Math.min(0.94 * v.w / glass.geo.AW, 0.86 * v.h / glass.geo.AH);
  HW.fitCanvas(canvas, view);
  const k = (QUICK ? QUICK_SCALE : 1) * drawScale;
  if (k !== 1) { canvas.width = Math.max(1, Math.round(canvas.width * k)); canvas.height = Math.max(1, Math.round(canvas.height * k)); }
  if (OFFSCREEN && device && (!offTex || offTex.width !== canvas.width || offTex.height !== canvas.height)) { offTex?.destroy(); offTex = makeTarget(); }
  if (light) light.setSize(HW.lightSize(lightView(), glass ? view.s0 : 0)).catch(e => fail('resize: ' + (e && e.message || e)));
}
/** The light's view: the window at the phone's pixels, times ?scale (its layers drawn at that size too). */
function lightView() { return drawScale === 1 ? view : { ...view, dpr: view.dpr * drawScale }; }
function poseNow() {
  return Pose.poseFor(M.poseInput({ theta: 0, w: 0, dtMs: 0, kfHold: live.kfHold, view, geo: glass.geo, frame: SCENE.frame }));
}
function displayMs() {
  const r = live.raf.slice(-61), d = [];
  for (let i = 1; i < r.length; i++) d.push(r[i] - r[i - 1]);
  return d.length < 3 ? 1000 / 60 : Math.max(4, Math.min(100, M.median(d)));
}
/** The grains in the light's sand layer, sunlit by the light's own sandLight (test.mjs lookLight). */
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

/* ---- the frame loop (test.mjs frame, without the Flip and the sand-alone canvas) ---- */
function frame(now, visible) {
  live.raf.push(now); if (live.raf.length > 240) live.raf.splice(0, live.raf.length - 240);
  if (!live.on || busy || !visible || !glass || gone) { live.lastNow = 0; return; }
  const t0 = nowMs(), dt = live.lastNow ? Math.min((now - live.lastNow) / 1000, 0.25) : 1 / 60;
  live.lastNow = now;
  paceValve(pace, t0);
  const T = displayMs(), hz = SET.hz, run = solverOn();
  // (the rule: this page's own count, not the pace's, which its valve clears after 3 s; one in flight after a first frame and
  //  while a frame takes PAIR_MAX_MS or more, else two)
  if (fl.n >= Math.min(live.cap, FLIGHT_MAX) || (run && solver.readbacks.every(r => r.pending))) {
    paceSkip(pace, t0);
    const cap = capFrame();
    live.acc = Math.min(live.acc + dt, cap / hz);
    if (live.sink) live.sink.push({ t: now, drawn: false });
    return;
  }
  paceFrame(pace, T);
  paceBudget(pace, { now: t0, need: Math.ceil(hz * T / 1000), top: SET.cap, last: live.lastSteps });
  const cap = capFrame();
  live.acc = Math.min(live.acc + dt, cap / hz);
  let steps = Math.min(cap, Math.floor((live.acc + 1e-9) * hz));
  live.acc -= steps / hz;
  if (!run) { steps = 0; live.acc = 0; }
  const fields = [];
  for (let k = 0; k < Math.max(1, steps); k++) {
    const fld = M.fieldFor(0, 0, 0, Gg(), lam());
    if (live.simTime + k / hz < live.gateUntil) fld.gate = true;
    fields.push(fld);
  }
  live.simTime += steps / hz;
  const pose = poseNow();
  live.kfHold = pose.kfHold;
  let target = null;
  if (live.lightOn) { try { target = OFFSCREEN ? offTex : ctx.getCurrentTexture(); } catch (e) { lightOff(e); } }
  const moved = steps > 0, down = fields[fields.length - 1].gravity;
  const record = enc => {
    grainsL.encode(enc, solver.count, lookLight(pose, down));
    if (target && HW.fencedEncode(light, enc, target, pose, { now: now + shift, sandMoved: moved, slices: live.slices }, lightOff)) live.slices = 1;
  };
  let p = null;
  if (run) p = solver.run(steps, setFor(hz), k => fields[Math.min(k, fields.length - 1)], record, STILL ? SHUT() : null);
  else { const enc = device.createCommandEncoder({ label: 'sand3d-fps/frame' }); record(enc); device.queue.submit([enc.finish()]); }
  const seq = paceSubmit(pace, nowMs()), kindNow = live.kind, bootFirst = !live.firstSent;
  live.firstSent = true;
  live.lastSteps = steps;
  live.drawn++;
  if (live.sink) live.sink.push({ t: now, drawn: true, steps });
  inFlight().then(f0 => {
    paceDone(pace, seq, steps, nowMs() - t0, T);
    const f = hooked(kindNow, f0);
    if (live.gsink) live.gsink.push(f);
    if (bootFirst) { live.firstDone = true; step(`boot: the first frame done (${n(f0, 0)} ms, alone)`); afterFirst(); return; }
    // a normal frame: under PAIR_MAX_MS two may be in flight, at or over it one
    live.normal++; live.cap = f < pairLimit(kindNow) ? FLIGHT_MAX : 1;
    // (the trip in the live glass: three frames in a row over SINGLE_MAX_MS, each its true time)
    if (runOn && live.guardOn && kindNow === live.kind) { if (f > singleLimit(kindNow)) { if (++live.over >= 3) tripIt(kindNow, f, 'three frames in a row in the live glass', 'live'); } else live.over = 0; }
  }, () => paceDone(pace, seq, 0, 0, T));
  // (a lost device's readbacks fail a moment before the loss is told: said only if no loss follows)
  if (p) p.catch(e => setTimeout(() => { if (!gone) fail('a readback failed: ' + String(e && e.message || e)); }, 300));
}
/** The most substeps of a frame now: the pace's budget; the frame after a first frame no more than a burst's (it is the one a slow first frame's wait would fill). */
function capFrame() { const c = Number.isFinite(pace.budget) ? Math.max(1, Math.min(SET.cap, pace.budget)) : SET.cap; return live.normal ? c : Math.min(c, SUBSTEPS); }
/** After the first frame: the rest of the live optics (the env, the caustics), as test.mjs makes them. */
let afterFirstP = null;
/** The button, once the page is ready and (M8) 20 s have passed since the last lost device. */
function enableWhenReady() {
  if (gone) return;
  const b = $('b-go'), left = readyAt - Date.now();
  if (left > 0) {
    const sec = Math.ceil(left / 1000);
    b.textContent = `Wait ${sec} s...`; b.disabled = true; window.__fps.waiting = true;
    say(`The graphics stopped a moment ago. The next measurement waits ${LOSS_WAIT_MS / 1000} s after that, to be safe: ${sec} s left.`);
    setTimeout(enableWhenReady, Math.min(left, 1000)); return;
  }
  if (window.__fps.waiting) say('');
  b.textContent = 'Measure'; b.disabled = false; window.__fps.waiting = false; window.__fps.ready = true;
}
function afterFirst() {
  step('boot: the optics after the first frame asked');
  afterFirstP = light.setQuality(FLAT).catch(e => fail('the live optics after the first frame: ' + String(e && e.message || e)));
  afterFirstP.then(() => { step('boot: the optics after the first frame answered'); if (gone) return; enableWhenReady(); });
}
/** The live loop stopped, nothing of it in flight (the bursts have the GPU to themselves). */
async function pauseLive() {
  step('pause begun');
  busy = true;
  await drained();
  for (let i = 0; i < 200 && solver.readbacks.some(r => r.pending); i++) { await guard(device.queue.onSubmittedWorkDone()); await wait(5); }
  await guard(device.queue.onSubmittedWorkDone());
  step('pause ended');
}
function resumeLive() {
  step('resume');
  shift = Math.max(shift, bnow + STEP_MS - nowMs());
  // (the live loop's next frame is the first after a pause: one in flight until a normal frame under PAIR_MAX_MS is seen)
  live.cap = 1; live.normal = 0;
  busy = false; live.lastNow = 0; paceReset(pace);
}
/** Until the light has no bake or caustic slices left to do, or ms pass. */
async function lightSettled(ms) {
  const t0 = nowMs();
  while (nowMs() - t0 < ms && !gone) { try { if (!(light.stats().slicesPending > 0)) return; } catch (e) { return; } await wait(50); }
}

/* ---- the measures ---- */
/** A drawing too slow to measure at this size (the rule's trip): thrown inside a part, which then ends; the drawing is not asked for again. */
const TRIP = new Error('too slow');
/** What tripped each drawing, this run: { ms (a true frame time, or a first frame's), how, what: 'first' | 'frame' | 'live' }. */
const trip = { flat: null, '3d': null };
/** The limits of the rule for a drawing (?quick=1: off, but with ?guards=1, or for ?slow='s drawing). */
const limitsOn = kind => GUARDS || SLOW_HOOK === kind;
const pairLimit = kind => limitsOn(kind) ? PAIR_MAX_MS : Infinity;
const singleLimit = kind => limitsOn(kind) ? SINGLE_MAX_MS : Infinity;
const firstLimit = kind => limitsOn(kind) ? FIRST_MAX_MS : Infinity;
/** ?quick=1&slow=<kind>: a frame of that drawing counted as at least SLOW_HOOK_MS (the guards' smoke). */
/** The most frames of this page's own measures in one group (never over FLIGHT_MAX). */
let groupMax = 0;
const hooked = (kind, ms, k = 1) => SLOW_HOOK === kind ? Math.max(ms, SLOW_HOOK_MS * k) : ms;
function tripIt(kind, ms, how, what = 'frame') {
  if (trip[kind]) return;
  trip[kind] = { ms, how, what };
  step(`guard: ${tripSays(trip[kind], kind)} (${how})`);
}
/** What tripped a drawing, plainly: a first frame is named as one; any other figure is one frame's true time. */
function tripSays(t, kind) {
  const d = kind === '3d' ? '3D' : 'flat';
  return t.what === 'first' ? `The first ${d} frame took ${n(t.ms, 0)} ms`
    : t.what === 'live' ? `Three ${d} frames in a row took over ${SINGLE_MAX_MS} ms each (the last ${n(t.ms, 0)} ms)`
    : `One ${d} frame took ${n(t.ms, 0)} ms`;
}
/** A burst's target: a texture of the canvas's size, the light's format. */
function makeTarget() {
  return device.createTexture({ label: 'sand3d-fps/burst target', size: [canvas.width, canvas.height], format, usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
}
const encodeLight = (enc, target, pose, now) => {
  if (!HW.fencedEncode(light, enc, target, pose, { now, sandMoved: !STILL, slices: 1 }, e => { throw e; })) throw new Error('the light did not record');
};
/**
 * One frame of a job, one submit: 'light' (the light alone, the solver stopped) or 'frame' (Real sand's SUBSTEPS substeps,
 * its grains and the light, as the live loop records them; ?still=1: no substeps). Every encoder made is submitted (R3).
 */
function jobFrame(job, target, pose) {
  const f = M.fieldFor(0, 0, 0, Gg(), lam()), set = setFor(SET.hz), look = job === 'frame' ? lookLight(pose, f.gravity) : null;
  return now => {
    if (job === 'light') { const enc = device.createCommandEncoder({ label: 'sand3d-fps/light' }); encodeLight(enc, target, pose, now); device.queue.submit([enc.finish()]); return; }
    const rec = enc => { grainsL.encode(enc, solver.count, look); encodeLight(enc, target, pose, now); };
    if (!STILL) { const p = solver.run(SUBSTEPS, set, () => f, rec, null); if (p) p.catch(() => {}); }
    else { const enc = device.createCommandEncoder({ label: 'sand3d-fps/frame' }); rec(enc); device.queue.submit([enc.finish()]); }
  };
}
/**
 * A group: k frames (1 or 2) submitted back to back and one await, raced against an interruption; nothing of this page is
 * in flight when it begins. occ: the light's clock jumped 600 ms past the live loop's first (the sand's occupancy due).
 * Returns its ms, submit to done. One frame alone (the occupancy's too) over SINGLE_MAX_MS trips; of two, half their time
 * is a frame's. The one place this page submits frames of its own outside the live loop (with firstFrame and passTimes).
 */
async function group(k, rec, kind, what, occ = false) {
  if (k > FLIGHT_MAX) throw new Error(`a group of ${k} frames`);
  await drained();
  if (occ) bnow = Math.max(bnow, nowMs() + shift) + 600;
  step(`${what}: ${k} frame${k > 1 ? 's' : ''} begun`);
  const t0 = nowMs();
  let p = null;
  for (let i = 0; i < k; i++) { if (stopWhy) throw STOP; rec(bnow); bnow += STEP_MS; p = inFlight(); p.catch(() => {}); }
  groupMax = Math.max(groupMax, k);
  await guard(p);
  const ms = hooked(kind, nowMs() - t0, k);
  await settledLoss();
  step(`${what}: ended, ${n(ms, 1)} ms`);
  if (ms / k > singleLimit(kind)) { tripIt(kind, ms / k, what, 'frame'); throw TRIP; }
  return ms;
}
/** The mean of a list; with six or more values the largest and the smallest dropped first. */
function trimmedMean(a) {
  const v = a.filter(x => typeof x === 'number' && Number.isFinite(x)).sort((x, y) => x - y), w = v.length >= 6 ? v.slice(1, -1) : v;
  return w.length ? w.reduce((q, x) => q + x, 0) / w.length : NaN;
}
/**
 * A frame's cost in the live glass from a plain frame's A and the occupancy's extra E: the occupancy comes due every OCC_MS
 * of the light's clock, so once every OCC_MS / T frames when a frame takes T: A + E x T / OCC_MS, with
 * T = max(the display's frame, A / (1 - E / OCC_MS)) (a frame cannot come sooner than the display's; an E of OCC_MS or
 * more: the occupancy at every frame). { ms, T }.
 */
function liveCost(A, E, disp) {
  if (!(typeof A === 'number' && Number.isFinite(A)) || !(typeof E === 'number' && Number.isFinite(E))) return { ms: NaN, T: NaN };
  const e = Math.max(0, E), k = e / OCC_MS;
  if (k >= 1) return { ms: A + e, T: A + e };
  const T = Math.max(disp, A / (1 - k));
  return { ms: A + e * T / OCC_MS, T };
}
/**
 * The pairs' arithmetic, pure: T_occ one frame with the occupancy due, T1 one plain frame alone, T2 two back to back (t2[i]
 * right after t1[i]), each submit to done. A = the mean of T2 - T1 pair by pair (the await's fixed part drops out; by
 * single frames, fewer pairs than half the T1: the mean of T1, the fixed part in it), E = the mean of T_occ minus its
 * round's mean T1; with six or more values the largest and the smallest dropped (trimmedMean). The frame: liveCost(A, E,
 * disp). The medians' figure (A = median(T2) - median(T1), E = median(T_occ) - median(T1)) is kept beside it: where the
 * browser reports work done at the display's refresh every time sits on a multiple of its frame, and the medians' A can
 * then be off by a whole one; the mean of the pairs is right once the times fall on more than one multiple. quantised: every
 * pair gave the same difference on such multiples (A is then no finer than a display frame, by either figure). Fewer than
 * min rounds: not measured.
 */
function pairCost(occ, t1, t2, rounds, min = PAIRS.min, disp = FRAME_MS) {
  const m1 = M.median(t1), m2 = M.median(t2), mo = M.median(occ), single = !(t2.length >= 1 && 2 * t2.length >= t1.length);
  const base = { rounds, m1, m2, mo, occ, t1, t2, single };
  if (!(rounds >= min) || !t1.length) return { ms: NaN, T: NaN, A: NaN, E: NaN, medians: { ms: NaN, A: NaN, E: NaN }, quantised: false, short: true, ...base };
  const d = t2.map((v, i) => v - t1[i]), per = occ.length && t1.length % occ.length === 0 ? t1.length / occ.length : 0;
  const A = single ? trimmedMean(t1) : trimmedMean(d);
  const E = trimmedMean(occ.map((v, r) => v - trimmedMean(per ? t1.slice(r * per, (r + 1) * per) : t1)));
  const Am = single ? m1 : m2 - m1, Em = mo - m1, c = liveCost(A, E, disp), cm = liveCost(Am, Em, disp);
  const onGrid = v => Math.abs(v / disp - Math.round(v / disp)) * disp < 0.75;
  const quantised = !single && d.length > 1 && d.every(v => Math.abs(v - d[0]) < 0.75) && t1.concat(t2).every(onGrid);
  return { ms: c.ms, T: c.T, A, E, medians: { ms: cm.ms, A: Am, E: Em }, quantised, ...base };
}
/**
 * A job's cost in rounds: until PAIRS.budget ms or PAIRS.max rounds, at least PAIRS.min. A round: one frame with the
 * occupancy due, alone; then PAIRS.reps times one frame alone (T1) and, only while that frame and a pair's frames stay under
 * PAIR_MAX_MS, two back to back (T2); at or over it, single frames from there on. The first frame of a job is the
 * occupancy's, on the live loop's clock (no frame of a job gets a clock behind it).
 */
async function pairsOf(job, kind, target, pose, pre) {
  const rec = jobFrame(job, target, pose), occ = [], t1 = [], t2 = [];
  bnow = Math.max(bnow, nowMs() + shift);
  const t0 = nowMs();
  let rounds = 0, pairs = true;
  const singles = ms => { pairs = false; step(`${pre}: ${job}: single frames from here (a frame took ${n(ms, 0)} ms; two in flight only under ${PAIR_MAX_MS} ms)`); };
  while (rounds < PAIRS.max && (rounds < PAIRS.min || nowMs() - t0 < PAIRS.budget)) {
    const w = `${pre}: ${job}, round ${rounds + 1}`;
    occ.push(await group(1, rec, kind, w + ', one frame with the occupancy due', true));
    for (let r = 0; r < PAIRS.reps; r++) {
      const a = await group(1, rec, kind, w + ', one frame');
      t1.push(a);
      if (!pairs) continue;
      if (!(a < pairLimit(kind))) { singles(a); continue; }
      const b = await group(2, rec, kind, w + ', two frames');
      t2.push(b);
      if (!(b / 2 < pairLimit(kind))) singles(b / 2);
    }
    rounds++;
  }
  if (job === 'frame') for (let i = 0; i < 100 && solver.readbacks.some(x => x.pending); i++) await wait(5);
  return pairCost(occ, t1, t2, rounds, PAIRS.min, displayMs());
}
/** A drawing's first frame, alone, the live loop held: ms from its submit until it is done. Its step is in the breadcrumb first. */
async function firstFrame(kind, target, pose, pre) {
  step(`${pre}: the first ${kind === '3d' ? '3D' : 'flat'} frame`, `${pre}: drawing the first ${LOWER[kind]} frame`);
  const rec = jobFrame('frame', target, pose);
  await drained();
  bnow = Math.max(bnow, nowMs() + shift) + 600;
  const t0 = nowMs();
  rec(bnow); bnow += STEP_MS;
  const p = inFlight(); p.catch(() => {});
  await guard(p);
  const ms = hooked(kind, nowMs() - t0);
  await settledLoss();
  step(`${pre}: the first frame done, ${n(ms, 1)} ms`);
  return ms;
}
/** The GPU's own pass times of three light frames, each with the occupancy due, one frame a submit, each awaited (timestamp-query only). */
async function passTimes(target, pose) {
  step('pass times begun');
  const by = {};
  for (let i = 0; i < 3; i++) {
    const pt = G.passTimer(device, 64);
    try {
      await drained();
      const enc = device.createCommandEncoder({ label: 'sand3d-fps/timestamps' }), w = pt.wrap(enc);
      bnow = Math.max(bnow, nowMs() + shift) + 600;
      encodeLight(w, target, pose, bnow);
      pt.resolveInto(enc);
      device.queue.submit([enc.finish()]);
      const p = inFlight(); p.catch(() => {});
      await guard(p);
      await settledLoss();
      for (const p of await guard(pt.read())) (by[p.label] = by[p.label] || []).push(p.ms);
    } finally { pt.destroy(); }
  }
  step('pass times ended');
  return Object.entries(by).map(([label, ms]) => ({ label, ms: M.median(ms), n: ms.length }));
}
/** The animation frames of a window: frames drawn a second, the median and 95th percentile time between drawn frames; the sand's speed; each frame's true time (gs). */
function rafFigures(rows, ms, sim, gs) {
  const drawn = rows.filter(r => r.drawn).map(r => r.t), d = M.intervalsOf(drawn), all = M.intervalsOf(rows.map(r => r.t));
  const steps = rows.filter(r => r.drawn).map(r => r.steps);
  const span = drawn.length > 1 ? drawn[drawn.length - 1] - drawn[0] : ms;
  return { fps: drawn.length > 1 ? 1000 * (drawn.length - 1) / span : NaN, median: M.median(d), p95: M.percentile(d, 95),
    drawn: drawn.length, skipped: rows.length - drawn.length, display: M.median(all),
    speed: STILL ? NaN : sim / (ms / 1000), steps: M.median(steps), gpuMedian: M.median(gs), gpuMax: gs.length ? Math.max(...gs) : NaN,
    windowMs: ms, perFrame: drawn.length ? ms / drawn.length : NaN };
}
/** Until ms pass, or the drawing's guard trips (an interruption throws STOP). */
async function waitPart(ms, kind) {
  const t0 = nowMs();
  while (nowMs() - t0 < ms && !trip[kind]) await wait(Math.min(50, Math.max(1, ms - (nowMs() - t0))));
}

/** The run's rungs: a drawing, its quality and its size each (a list a ladder of qualities or sizes can replace). */
const PLAN = (ONLY_FLAT ? [['flat', 1], ['flat', 2]] : [['flat', 1], ['3d', 1], ['3d', 2], ['flat', 2]]).map(([kind, ord]) => ({ kind, ord, quality: kind === '3d' ? D3 : FLAT, scale: SCALE }));
const NAME = { flat: 'Flat sand', '3d': '3D sand' }, LOWER = { flat: 'flat sand', '3d': '3D sand' };
const ORD = { 1: 'first run', 2: 'second run' };
/** This run's parts, kept as each part ends (M5); prep3d: the 3D sand is being prepared (before the first part), for M6. */
let curRuns = [], prep3d = false;
/** The drawing the run was at (M6), from the plan's running index, whatever a finally block has cleared since: '3d', 'flat' or null. */
const kindAt = () => runIndex >= 0 && PLAN[runIndex] ? PLAN[runIndex].kind : prep3d ? '3d' : null;

/**
 * One part of a run, driven by its rung: { kind ('flat' | '3d'), ord, quality (setQuality's), scale (the drawing's size, set
 * before the part and never during it) }. Fills row as it goes (M5): the first frame alone (M3), the live window, the cost.
 */
async function runPart(row, rung, pre, i, ts) {
  const kind = rung.kind;
  // (a tripped flat sand: nothing later is drawn at this size; a tripped drawing is not drawn again)
  const tripped = trip[kind] ? kind : trip.flat ? 'flat' : null;
  if (tripped) { row.skipped = tripped; step(`${pre}: not drawn (the ${LOWER[tripped]} was too slow at this size)`); return; }
  say(`Measuring ${i + 1} of ${PLAN.length}: ${LOWER[kind]}. Do not touch the phone.`);
  await pauseLive();
  if (rung.scale !== drawScale) { step(`${pre}: size ${rung.scale}`); await setDrawScale(rung.scale); }
  step(`${pre}: setQuality asked`, `${pre}: setting it up`);
  await guard(light.setQuality(rung.quality)); qualityNow = kind; live.kind = kind; step(`${pre}: setQuality answered`);
  fill(); step(`${pre}: fill`);
  const target = makeTarget(), pose = poseNow();
  try {
    row.first = await firstFrame(kind, target, pose, pre);
    if (row.first > firstLimit(kind)) { tripIt(kind, row.first, 'its first frame, alone', 'first'); throw TRIP; }
    resumeLive(); live.over = 0; live.guardOn = true;
    step(`${pre}: settle begun`, `${pre}: letting the sand settle`);
    await waitPart(SETTLE, kind);
    await lightSettled(QUICK ? 1000 : 2000);
    if (trip[kind]) throw TRIP;
    const rows = [], gs = [], tw = nowMs(), sim0 = live.simTime;
    step(`${pre}: window begun`, `${pre}: counting frames a second`);
    live.sink = rows; live.gsink = gs;
    await waitPart(MEASURE, kind);
    live.sink = null; live.gsink = null; live.guardOn = false;
    if (stopWhy) throw STOP;
    if (trip[kind]) throw TRIP;
    row.raf = rafFigures(rows, nowMs() - tw, live.simTime - sim0, gs);
    step(`${pre}: window ended, ${row.raf.drawn} drawn, ${row.raf.skipped} skipped, ${n(row.raf.perFrame, 1)} ms a frame`);
    crumbWrite();
    if (!NO_BURSTS) {
      say(`Measuring ${i + 1} of ${PLAN.length}: ${LOWER[kind]}, its cost...`);
      await pauseLive();
      step(`${pre}: light pairs`, `${pre}: measuring the light's cost`);
      row.light = await pairsOf('light', kind, target, pose, pre);
      crumbWrite();
      step(`${pre}: frame pairs`, `${pre}: measuring the cost of the sand and the light`);
      row.frame = await pairsOf('frame', kind, target, pose, pre);
      crumbWrite();
      if (ts) step(`${pre}: pass times`, `${pre}: reading the graphics chip's own times`);
      row.passes = ts ? await passTimes(target, pose).catch(e => { if (e === STOP) throw e; return 'n/a: ' + String(e && e.message || e); }) : null;
    }
    row.done = true;
    step(`${pre}: complete`);
  } catch (e) {
    if (e !== TRIP) throw e;
    row.tooSlow = trip[kind];
    step(`${pre}: too slow at this size; back to the flat sand`);
    live.sink = null; live.gsink = null; live.guardOn = false;
    await pauseLive();
    await guard(light.setQuality(FLAT)); qualityNow = 'flat'; live.kind = 'flat';
  } finally {
    live.guardOn = false; live.sink = null; live.gsink = null;
    target.destroy();
    if (busy && !gone) resumeLive();
  }
}
/** The drawing at another size (a rung's scale): the canvas and the light's size; only between parts, the live loop held. */
async function setDrawScale(scale) {
  drawScale = scale;
  layout();
  await guard(light.setSize(HW.lightSize(lightView(), view.s0)));
}

async function run(wakeP) {
  if (runOn || !live.on || gone || !live.lightOn || !afterFirstP || Date.now() < readyAt) { if (wakeP) wakeP.then(dropWake); return; }
  runOn = true; stopWhy = null; trip.flat = null; trip['3d'] = null; prep3d = false; onScreen = null;
  stopped = new Promise((_, j) => { stopNow = j; }); stopped.catch(() => {});
  $('start').hidden = true; $('result').hidden = true; $('intro').hidden = true; $('after').hidden = true;
  const ts = gpu.granted.includes('timestamp-query'), runs = curRuns = [];
  const t0 = nowMs();
  tapAt = t0; runIndex = -1;
  runAt = new Date().toISOString();
  step('the tap', 'starting the measurement');
  lowBefore = M.cadence(M.intervalsOf(live.raf.slice(-120))).lowPower;
  try {
    wakeSays = await guard(wakeP || takeWake());
    step('wake lock: ' + wakeSays);
    wakeNote = wakeSays === 'held' ? '' : M.SCREEN_MAY_LOCK;
    if (document.hidden) interrupt('hidden');
    await guard(afterFirstP);
    // the 3D pipeline compiled first with nothing drawn by it: no compile is timed, and no 3D frame comes before the flat figures
    if (!ONLY_FLAT) {
      say('Preparing the 3D sand...');
      await pauseLive();
      prep3d = true;
      step('prepare 3D: setQuality asked (made, not drawn)', 'preparing the 3D sand');
      await guard(light.setQuality(D3)); qualityNow = '3d'; step('prepare 3D: setQuality answered');
      await guard(light.setQuality(FLAT)); qualityNow = 'flat'; prep3d = false; step('prepare 3D: back to the flat sand');
      resumeLive();
    }
    await lightSettled(QUICK ? 2000 : 5000);
    for (let i = 0; i < PLAN.length; i++) {
      if (stopWhy) throw STOP;
      const rung = PLAN[i], row = { kind: rung.kind, ord: rung.ord, scale: rung.scale };
      runs.push(row);
      runIndex = i;
      await runPart(row, rung, `run ${i + 1} of ${PLAN.length} (${LOWER[rung.kind]})`, i, ts);
    }
    if (stopWhy) throw STOP;
    step('the run ended with a result', 'showing the result');
    resultText = show(runs, nowMs() - t0);
  } catch (e) {
    if (e !== STOP && !stopWhy) {
      // (a lost device's errors come a moment before the loss is told: it is waited for before another cause is named)
      await Promise.race([device.lost, sleep(300)]);
      if (!stopWhy) { fail('the measure stopped: ' + String(e && e.message || e)); stopWhy = 'failed'; }
    }
  } finally {
    live.sink = null; live.gsink = null; live.guardOn = false;
    dropWake();
    // (the same for a light that failed, or an error named before the loss was told: the loss is the cause)
    if (stopWhy === 'light' || stopWhy === 'failed') { await Promise.race([device.lost, sleep(300)]); if (gone) stopWhy = 'lost'; }
    if (stopWhy) showStopped(stopWhy);
    attemptDone();
    // (the breadcrumb stays only for a run the closing page cut short: the next open says so)
    if (!(leaving && stopWhy)) crumbClear();
    stopped = null; stopNow = null;
    if (busy && !gone) resumeLive();
    if (!gone) { light.setQuality(FLAT).catch(() => {}); qualityNow = 'flat'; live.kind = 'flat'; }
    runOn = false; wakeNote = '';
    if (!gone) say('');
  }
}

/* ---- the result ---- */
const mean = a => { const v = a.filter(x => typeof x === 'number' && Number.isFinite(x)); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : NaN; };
/** A drawing's figure (key 'light' or 'frame'; pick: which of a cost's figures): the mean of its runs' positive costs; dropped: how many were not positive; apart: the two differ by more than RUNS_APART. */
function msOf(runs, kind, key, pick = c => c.ms) {
  const all = runs.filter(r => r.kind === kind && r[key] && !r[key].short).map(r => pick(r[key])), ok = all.filter(v => fin(v) && v > 0);
  const apart = ok.length === 2 && Math.abs(ok[0] - ok[1]) > RUNS_APART * Math.min(ok[0], ok[1]);
  return { ms: mean(ok), dropped: all.length - ok.length, apart };
}
const fin = v => typeof v === 'number' && Number.isFinite(v);
function verdictOf(y) {
  if (!fin(y) || y <= 0) return { cls: '', says: 'Could not tell: measure again', word: 'could not tell' };
  if (y <= FITS_MS) return { cls: 'fits', says: 'The 3D sand fits in a frame', word: 'fits' };
  if (y <= FRAME_MS) return { cls: 'tight', says: 'The 3D sand is tight', word: 'tight' };
  return { cls: 'nofit', says: 'The 3D sand does not fit in a frame', word: 'does not fit' };
}
/** A drawing's live windows: ms a frame (window ms over frames drawn), the display's frame, the share of animation frames skipped. */
function liveOf(runs, kind) {
  const w = runs.filter(r => r.kind === kind && r.raf).map(r => r.raf), drawn = w.reduce((q, r) => q + r.drawn, 0), skipped = w.reduce((q, r) => q + r.skipped, 0);
  return { ms: mean(w.map(r => r.perFrame)), display: mean(w.map(r => r.display)), skipped: drawn + skipped ? skipped / (drawn + skipped) : NaN };
}
/**
 * With only the live window's figure (the cost not measured): the light is called too slow only when frames were skipped
 * (over SKIPPED_SLOW of the animation frames: the odd one is the browser's) or a frame took over LIVE_SLOW display frames.
 * The window's ms a frame can never be under the display's own, so a phone at a perfect 60 reads 16.7 and is not slow.
 */
const SKIPPED_SLOW = 0.02, LIVE_SLOW = 1.1;
function liveSlow(w) { return fin(w.ms) && ((fin(w.skipped) && w.skipped > SKIPPED_SLOW) || (fin(w.display) && w.ms > LIVE_SLOW * w.display)); }
/** The size drawn at, in plain words (M7). */
function sizeSays(scale = SCALE, w = canvas.width, h = canvas.height) {
  return scale === 1 ? `drawn at full size (${w} x ${h} px)` : scale === 0.5 ? `drawn at half size: ${w} x ${h} px` : `drawn at ${n(100 * scale, 0)} % size each way: ${w} x ${h} px`;
}
const scaleWord = s => s === 1 ? 'full size' : s === 0.5 ? 'half size' : `${n(100 * s, 0)} % size`;
const fpsUnit = v => Math.round(v) === 1 ? 'frame a second' : 'frames a second';
const msa = (v, dd = 1) => fin(v) ? n(v, dd) + ' ms a frame' : 'not measured';
const lowerFirst = t => t.charAt(0).toLowerCase() + t.slice(1);
/** A run's parts in a few words, for the breadcrumb and the earlier attempts. */
function rowsBrief(runs) {
  return runs.map(r => {
    const a = [`${r.kind === '3d' ? '3D' : 'flat'} ${r.ord}`];
    if (r.skipped) a.push(`not drawn (the ${LOWER[r.skipped]} too slow)`);
    if (r.tooSlow) a.push(`too slow (${lowerFirst(tripSays(r.tooSlow, r.kind))})`);
    if (fin(r.first)) a.push(`first frame ${n(r.first, 0)} ms`);
    if (r.raf) a.push(`${n(r.raf.fps, 0)} fps`, `speed ${n(100 * r.raf.speed, 0)} %`);
    if (r.light && fin(r.light.ms)) a.push(`light ${n(r.light.ms, 2)} ms`);
    if (r.frame && fin(r.frame.ms)) a.push(`sand and light ${n(r.frame.ms, 2)} ms`);
    if (!r.done && !r.tooSlow && !r.skipped) a.push('not finished');
    return a.join(', ');
  }).join('; ') || 'none';
}
/** The cards of a run's parts on screen (only those with something measured, too slow, or not drawn). */
function renderRows(runs, heading) {
  const box = $('rows'); box.innerHTML = '';
  if (heading) { const h = document.createElement('h2'); h.className = 'head'; h.textContent = heading; box.append(h); }
  for (const r of runs) {
    if (!r.raf && !r.tooSlow && !r.skipped) continue;
    const d = document.createElement('div'); d.className = 'row';
    const h = document.createElement('h2'); h.textContent = `${NAME[r.kind]}, ${ORD[r.ord]}`;
    const b = document.createElement('div'); b.className = 'big';
    const fps = r.raf && r.raf.fps;
    if (r.skipped) b.textContent = `Not drawn: the ${LOWER[r.skipped]} was too slow at this size`;
    else if (r.tooSlow) b.textContent = 'Too slow to measure at this size';
    else if (fin(fps)) b.innerHTML = `${n(fps, 0)} <span class="unit">${fpsUnit(fps)}</span>`; else b.textContent = 'Frames a second: not measured';
    const ul = document.createElement('ul'); ul.className = 'facts';
    const li = t => { const e = document.createElement('li'); e.textContent = t; ul.append(e); };
    const ms = (v, dd) => fin(v) ? n(v, dd) + ' ms' : 'not measured';
    const cost = c => c && fin(c.ms) && c.ms > 0 ? `${n(c.ms, 2)} ms a frame${c.single ? ' (by single frames)' : ''}` : 'not measured';
    if (r.tooSlow) li(tripSays(r.tooSlow, r.kind) + '.');
    if (r.raf) {
      li(`A usual frame ${ms(r.raf.median, 1)}; the slow ones ${ms(r.raf.p95, 1)}`);
      li(`From the live glass: ${fin(r.raf.perFrame) ? n(r.raf.perFrame, 1) + ' ms a frame' : 'not measured'} (${r.raf.drawn} ${r.raf.drawn === 1 ? 'frame' : 'frames'} in ${n(r.raf.windowMs / 1000, 1)} s)`);
      if (!STILL) li(`The sand at ${fin(r.raf.speed) ? n(100 * r.raf.speed, 0) + ' %' : 'not measured'} of its speed`);
      if (!NO_BURSTS) { li(`The light's own work: ${cost(r.light)}`); li(`Sand and light together: ${cost(r.frame)}`); }
    }
    d.append(h, b, ul); box.append(d);
  }
}
/** Every part's figures, for the copied text. */
function rowsText(runs) {
  const L = [], arr = a => (a || []).map(t => n(t, 2)).join(' ');
  for (const r of runs) {
    L.push(`${NAME[r.kind]}, ${ORD[r.ord]}:${r.skipped ? ` not drawn (the ${LOWER[r.skipped]} was too slow at this size)` : r.done ? '' : r.tooSlow ? '' : ' not finished'}`);
    if (r.tooSlow) L.push(`  too slow to measure at this size: ${lowerFirst(tripSays(r.tooSlow, r.kind))} (${r.tooSlow.how}; ${r.tooSlow.what === 'first' ? 'a first frame, the limit ' + FIRST_MAX_MS : 'a frame\'s true time, the limit ' + SINGLE_MAX_MS} ms)`);
    if (fin(r.first)) L.push(`  the first frame, alone: ${n(r.first, 1)} ms`);
    if (r.raf) L.push(`  as the app runs: ${n(r.raf.fps, 1)} frames a second (${r.raf.drawn} drawn, ${r.raf.skipped} skipped; the window ${n(r.raf.windowMs, 0)} ms / ${r.raf.drawn} drawn = ${n(r.raf.perFrame, 1)} ms a frame), frame median ${n(r.raf.median, 2)} ms, p95 ${n(r.raf.p95, 2)} ms, display ${n(r.raf.display, 2)} ms; a frame's true time (done to done while the queue was busy, else submit to done) median ${n(r.raf.gpuMedian, 2)} ms, slowest ${n(r.raf.gpuMax, 2)} ms; sand speed ${STILL ? 'n/a (still)' : n(100 * r.raf.speed, 1) + ' % of real time'}, substeps a frame (median) ${n(r.raf.steps, 0)}`);
    for (const [key, what] of [['light', 'light alone'], ['frame', 'sand and light']]) {
      const c = r[key];
      if (!c) continue;
      L.push(`  ${what}: ${c.short ? 'not measured (fewer than ' + PAIRS.min + ' rounds)' : n(c.ms, 3) + ' ms a frame in the live glass'} (${c.single ? 'by single frames: A is one frame alone, its submit\'s fixed part in it' : 'by pairs'}; A ${n(c.A, 3)} ms, E ${n(c.E, 3)} ms, a frame every ${n(c.T, 1)} ms; ${c.rounds} rounds; by the medians ${n(c.medians.ms, 3)} ms a frame (A ${n(c.medians.A, 3)}, E ${n(c.medians.E, 3)})${c.quantised ? '; every pair gave the same difference on whole display frames: A is no finer than one of them' : ''}; medians T1 ${n(c.m1, 2)}, T2 ${n(c.m2, 2)}, T_occ ${n(c.mo, 2)} ms; raw T1 ${arr(c.t1)} / T2 ${arr(c.t2)} / T_occ ${arr(c.occ)})`);
    }
    if (r.passes === null) L.push('  GPU pass times: not offered (no timestamp-query)');
    else if (typeof r.passes === 'string') L.push(`  GPU pass times: ${r.passes}`);
    else if (r.passes) L.push(`  GPU pass times (ms, median of ${r.passes.length ? r.passes[0].n : 0}): ${r.passes.map(p => `${p.label} ${n(p.ms, 3)}`).join(', ')}`);
  }
  return L;
}
/** The earlier attempts (M7), for every report. */
function attemptsText() {
  if (!attemptsAtBoot.length) return ['Earlier attempts: none'];
  return ['Earlier attempts:', ...attemptsAtBoot.map(a => `  ${a.when}, ${scaleWord(a.scale)}: ${a.stoppedAt}${a.verdict ? '; verdict ' + a.verdict : ''}; ${a.figures}`)];
}
/** How the run measured, for the copied text: what it did, not what it would have done (?bursts=0: no pairs). */
function methodSays() {
  const flight = `In flight: a first frame alone, then one until a frame under ${PAIR_MAX_MS} ms is seen, two only under it, never more than ${FLIGHT_MAX}; a drawing is left at this size after one measured frame over ${SINGLE_MAX_MS} ms, three in a row in the live glass, or a first frame over ${FIRST_MAX_MS} ms${GUARDS ? '' : SLOW_HOOK ? ` (a quick run: these limits on for the ${LOWER[SLOW_HOOK] || SLOW_HOOK} only, each of its frames counted as ${SLOW_HOOK_MS} ms)` : ' (a quick run: these limits off)'}; the most in flight since the page loaded ${fl.max}, in one group ${groupMax}`;
  if (NO_BURSTS) return [`Method: settle ${SETTLE} ms, then ${MEASURE} ms of the live glass. The cost by pairs was not measured (?bursts=0): every ms a frame here is the live window's time over the frames it drew, which cannot be under the display's own frame.`, flight];
  return [`Method: settle ${SETTLE} ms, then ${MEASURE} ms of the live glass; then the cost, nothing else in flight, in rounds (${PAIRS.min} to ${PAIRS.max}, ${PAIRS.budget} ms): one frame with the sand's occupancy due (T_occ), then ${PAIRS.reps} x one frame alone (T1) and two back to back (T2), each group awaited; two only while a frame is under ${PAIR_MAX_MS} ms, else single frames. ` +
    `A = the mean of T2 - T1 pair by pair (by single frames: of T1), E = the mean of T_occ - its round's T1, the largest and the smallest dropped when there are six or more. The occupancy comes due every ${OCC_MS} ms of the light's clock, so a frame in the live glass costs A + E x T / ${OCC_MS}, with T = max(the display's frame, A / (1 - E / ${OCC_MS})). The medians' figure is beside it. A plain frame of the light can carry one caustic slice (a compute pass) beside the composite.`, flight];
}
/** The header every copied text starts with. */
function headText(title) {
  let st = null; try { st = light && light.sandTarget(); } catch (e) { /* (said as not known) */ }
  const ai = gpu && gpu.info || {};
  return [`Sand frame rate (lab/light/sand3d-fps.html, ${PAGE_STAMP}): ${title}`,
    `When: ${new Date().toISOString()} (UTC)${runAt ? ', the run began ' + runAt : ''}`,
    `Device: ${navigator.userAgent}`,
    `Screen: ${screen.width} x ${screen.height} points; pixel ratio ${view.dpr} (window ${view.w} x ${view.h} CSS px); ${sizeSays()}; the light's sand layer ${st ? st.w + ' x ' + st.h : 'not known'} texels`,
    `Sand: ${STILL ? 'still (?still=1: the solver stopped, sandMoved false, the cost too)' : 'moving (an hour\'s glass flowing freely, refilled at each run; the cost with sandMoved true)'}`,
    `Quick run: ${QUICK ? `yes (?quick=1: figures mean nothing${Q.get('guards') === '1' ? '; ?guards=1: the limits on' : ''})` : 'no'}${OFFSCREEN ? '; drawn offscreen (?offscreen=1)' : ''}; switches: ${switchesSay()}`,
    `3D quality: ${JSON.stringify(D3)}; flat: ${JSON.stringify(FLAT)}`,
    `Builds: light ${LIGHT_BUILD}, Real sand ${BUILD}`,
    `Adapter: ${[ai.vendor, ai.architecture, ai.device, ai.description].filter(Boolean).join(' / ') || 'not said'}${ai.fallback ? ' (a fallback adapter)' : ''}; timestamp-query ${gpu && gpu.granted.includes('timestamp-query') ? 'yes' : 'no'}; format ${format}`,
    ...methodSays()];
}
/**
 * What a too-slow screen offers next: the page again at half the size each way (not under 0.25); at 0.25, when the 3D sand
 * was the slow one, with the flat sand only; else nothing but the same again. { label, url, says } or null.
 */
function nextStep(for3d) {
  const p = new URLSearchParams(location.search);
  if (SCALE > 0.25) {
    p.set('scale', String(Math.max(0.25, SCALE / 2)));
    return { label: SCALE === 1 ? 'Measure again at half size' : 'Measure again at half this size', url: location.pathname + '?' + p.toString(),
      says: `The button below measures again at half ${SCALE === 1 ? 'size' : 'this size'}: a quarter of the pixels, so a frame should take about a third of the time.` };
  }
  if (for3d && !ONLY_FLAT) {
    p.set('only', 'flat');
    return { label: 'Measure again with the flat sand only', url: location.pathname + '?' + p.toString(), says: 'The drawing is already at a quarter of the size, the smallest. The button below measures the flat sand only.' };
  }
  return null;
}
function show(runs, ms) {
  const l3 = msOf(runs, '3d', 'light'), lf = msOf(runs, 'flat', 'light'), f3 = msOf(runs, '3d', 'frame'), ff = msOf(runs, 'flat', 'frame');
  const x = l3.ms - lf.ms, y = f3.ms, yf = ff.ms;
  const slow3 = trip['3d'], slowF = trip.flat;
  // a frame's time of each drawing: its cost by pairs (pf, p3: measured), and what the live window says (window ms / frames drawn)
  const wf = liveOf(runs, 'flat'), w3 = liveOf(runs, '3d'), pf = fin(yf), p3 = fin(y);
  const flatMs = pf ? yf : wf.ms, d3Ms = p3 ? y : w3.ms;
  // the flat sand itself over a frame: the light's own cost, not the 3D sand's; the 3D then said as a share. With the live
  // window's figure only, liveSlow decides (that figure is never under the display's frame).
  const lightSlow = !slowF && (pf ? yf > FRAME_MS : liveSlow(wf));
  const share = pf === p3 && fin(flatMs) && fin(d3Ms) && flatMs > 0 ? `3D adds ${n(100 * (d3Ms / flatMs - 1), 0)} %${pf ? '' : ' in the live glass'}.` : '';
  const costNot = NO_BURSTS ? 'The cost was not measured (?bursts=0).' : 'The cost was not measured.';
  const live2 = `In the live glass: flat sand ${msa(wf.ms)}${ONLY_FLAT || !fin(w3.ms) ? '' : ', 3D sand ' + msa(w3.ms)}.`;
  const v = slowF ? { cls: 'nofit', says: 'The flat sand is too slow to measure at this size', word: 'flat too slow' }
    : lightSlow ? { cls: 'nofit', says: 'The light is too slow on this phone at this size', word: 'the light too slow (the flat sand does not fit)' }
    : ONLY_FLAT ? { cls: '', says: 'Flat sand only: no 3D sand to compare', word: 'none (?only=flat)' }
    : slow3 ? { cls: 'nofit', says: 'The 3D sand does not fit in a frame', word: 'does not fit (3D too slow to measure)' }
    : !pf || !p3 ? { cls: '', says: 'Frames a second only: no verdict on the cost', word: NO_BURSTS ? 'none (?bursts=0)' : 'none (the cost was not measured)' } : verdictOf(y);
  const next = slowF || slow3 || lightSlow ? nextStep(!!slow3 && !slowF && !lightSlow) : null, hint = next ? ' ' + next.says : '';
  const disp = M.median(runs.filter(r => r.raf).map(r => r.raf.display)), lowPower = lowBefore || (fin(disp) && disp >= LOW_POWER_MS);
  const dropped = l3.dropped + lf.dropped + f3.dropped + ff.dropped, apart = l3.apart || lf.apart || f3.apart || ff.apart;
  const notes = [];
  if (dropped) notes.push(`${dropped === 1 ? 'One figure' : dropped + ' figures'} that came out zero or below ${dropped === 1 ? 'was' : 'were'} left out.`);
  if (apart && !slow3 && !slowF) notes.push('The two runs differ by more than 25 %: the phone may have warmed up. Measure again.');
  $('low').textContent = lowPower ? LOW_SAYS : ''; $('low').hidden = !lowPower;
  const d3Says = slow3 ? `too slow to measure (${lowerFirst(tripSays(slow3, '3d'))})` : msa(d3Ms);
  const plain = slowF ? `${tripSays(slowF, 'flat')} at this size.${ONLY_FLAT ? '' : ' The 3D sand was not drawn.'}${hint}`
    : lightSlow && pf ? `Flat sand: ${n(yf, 1)} ms a frame. ${ONLY_FLAT ? '' : `3D sand: ${d3Says}. `}A frame has 16.7 ms.${ONLY_FLAT || slow3 || !share ? '' : ' ' + share} ${live2}${hint}`
    : lightSlow ? `In the live glass the flat sand takes ${n(wf.ms, 1)} ms a frame${fin(wf.skipped) && wf.skipped > SKIPPED_SLOW ? `, and ${n(100 * wf.skipped, 0)} % of the display's frames were skipped` : ''}; the display's frame is ${n(wf.display, 1)} ms. ${ONLY_FLAT ? '' : `3D sand: ${d3Says}. `}${ONLY_FLAT || slow3 || !share ? '' : share + ' '}${costNot}${hint}`
    : slow3 && !ONLY_FLAT ? `${tripSays(slow3, '3d')} at this size. Flat sand: ${n(flatMs, 1)} ms a frame${pf ? '' : ' in the live glass'}.${hint}`
    : ONLY_FLAT ? (pf ? `Real sand and the light take ${n(yf, 1)} ms a frame with the flat sand. At 60 frames a second a frame has 16.7 ms. ${live2}` : `This run gives frames a second only. ${costNot} ${live2}`)
    : !pf || !p3 ? `This run gives frames a second only, and no verdict on the cost. ${costNot} ${live2} The display's frame is ${n(disp, 1)} ms.`
    : fin(x)
    ? `3D adds ${x >= 0.05 ? n(x, 1) + ' ms a frame' : 'no time that shows (' + n(x, 2) + ' ms a frame)'}. At 60 frames a second a frame has 16.7 ms; Real sand and the light take ${n(y, 1)} ms with the 3D sand, ${n(yf, 1)} ms with the flat sand. ${live2}`
    : 'The measure did not give its figures: measure again.';
  $('verdict').textContent = v.says; $('verdict').className = v.cls; $('where').textContent = ''; $('after').hidden = true;
  $('plain').textContent = plain;
  $('notes').textContent = notes.join(' '); $('speed').textContent = STILL ? '' : SPEED_SAYS;
  renderRows(runs);
  $('about').textContent = `${STILL ? 'Sand at rest' : 'Sand flowing'}, ${sizeSays()}${QUICK ? ', a quick run (its figures mean nothing)' : ''}. ` +
    'A usual frame and the slow ones (1 in 20) are the time between frames on screen; from the live glass is the window\'s time over the frames it drew' +
    (NO_BURSTS ? '. Copy the result has every figure.' : '; the light\'s own work and sand and light together are what the graphics chip needs a frame, without the screen\'s cap. Copy the result has every figure.');
  const L = headText(slow3 || slowF ? 'a drawing too slow to measure at this size' : 'a result');
  L.push(`Display: ${n(disp, 2)} ms a frame (${n(fin(disp) && disp > 0 ? 1000 / disp : NaN, 1)} a second), the median of the runs' animation frames; before the tap ${lowBefore ? 'at 30 a second' : 'not at 30 a second'}${lowPower ? '. ' + LOW_SAYS + ' The cost was then measured on a throttled phone.' : ''}`);
  L.push(`Screen wake lock: ${wakeSays}`);
  L.push(`Verdict: ${v.word}`);
  L.push(plain);
  L.push(`X (3D light - flat light, ms a frame): ${n(x, 2)}; Y (sand and light with 3D, ms a frame): ${n(y, 2)}; the same with flat: ${n(yf, 2)}; by the medians: Y ${n(msOf(runs, '3d', 'frame', c => c.medians.ms).ms, 2)}, flat ${n(msOf(runs, 'flat', 'frame', c => c.medians.ms).ms, 2)}; ` +
    `from the live windows: flat ${n(wf.ms, 1)} ms a frame (${n(100 * wf.skipped, 1)} % of animation frames skipped), 3D ${n(w3.ms, 1)} ms a frame (${n(100 * w3.skipped, 1)} % skipped)`);
  if (notes.length) L.push(`Notes: ${notes.join(' ')} (left out: light 3D ${l3.dropped}, flat ${lf.dropped}; sand and light 3D ${f3.dropped}, flat ${ff.dropped}; more than 25 % apart: light 3D ${l3.apart}, flat ${lf.apart}; sand and light 3D ${f3.apart}, flat ${ff.apart})`);
  if (!STILL) L.push(SPEED_SAYS);
  L.push(...rowsText(runs));
  L.push(`Errors: ${errors.length ? errors.join(' | ') : 'none'}`);
  L.push(ledgerSays());
  L.push(...attemptsText());
  L.push(`Step log: ${STEPS.length} steps, ${n(ms / 1000, 0)} s from the tap; the last 12:`);
  for (const s of STEPS.slice(-12)) L.push(`  ${n(s.t, 0)} / ${s.tap === null ? '-' : n(s.tap, 0)}  ${s.what}`);
  const text = L.join('\n');
  $('text').value = text; $('text').hidden = true; $('copied').textContent = ''; $('b-copy').hidden = false;
  offerNext(next);
  $('result').hidden = false; $('result').scrollTop = 0; $('b-again').hidden = false; $('start').hidden = true;
  attemptVerdict = v.word; onScreen = 'result';
  window.__fps.text = text; window.__fps.stopped = null; window.__fps.done = true;
  return text;
}
/**
 * A stopped run (M6) shows what it has: lost while the 3D sand was asked for, the flat figures measured before and a button
 * that measures again at half size; lost during the flat sand, Reload; hidden, measure again; in every case the parts done.
 */
function showStopped(why) {
  const lost = why === 'lost' || !!gone, during3d = lost && runOn && kindAt() === '3d';
  const done = curRuns.filter(r => r.raf || r.tooSlow);
  const says = !runOn && lost ? 'The graphics stopped. Reload the page.'
    : during3d ? 'The 3D sand stopped this phone\'s graphics.'
    : lost ? `The graphics stopped while: ${plainNow}.`
    : why === 'light' || !live.lightOn ? 'The light stopped working during the measurement. Reload the page and tap again.'
    : why === 'failed' ? 'The measurement failed. Tap to measure again.'
    : 'The screen went off during the measurement. Tap to measure again.';
  const next = during3d ? nextStep(true) : null;
  say('');
  $('verdict').textContent = says; $('verdict').className = 'stopped';
  $('plain').textContent = next ? next.says : ''; $('about').textContent = ''; $('copied').textContent = ''; $('notes').textContent = ''; $('speed').textContent = '';
  $('low').hidden = true; $('text').hidden = true; $('after').hidden = true;
  $('where').textContent = runOn && !(lost && !during3d) ? `It stopped while: ${plainNow}.` : '';
  if (during3d) renderRows(curRuns.filter(r => r.kind === 'flat'), done.some(r => r.kind === 'flat') ? 'Flat sand, measured before the stop' : '');
  else renderRows(curRuns, done.length ? 'Measured before the stop' : '');
  const L = headText(lost ? 'stopped, the graphics lost' : 'stopped');
  L.push(`Why: ${says}`, runOn ? `It stopped while: ${plainNow}.` : 'It stopped before any measurement.');
  L.push(`Errors: ${errors.length ? errors.join(' | ') : 'none'}`);
  L.push(...diagLines());
  L.push('The parts measured before the stop:', ...(done.length ? rowsText(curRuns) : ['  none']));
  L.push(...attemptsText());
  resultText = L.join('\n');
  $('b-copy').hidden = false;
  if (next) offerNext(next);
  else offerReload(lost || !live.lightOn);
  $('result').hidden = false; $('result').scrollTop = 0;
  attemptVerdict = ''; onScreen = 'stopped';
  window.__fps.stopped = lost ? 'lost' : why; window.__fps.text = resultText; window.__fps.done = true;
}
/**
 * The graphics lost with a result (or a stopped run) already on screen: it stays, verdict, plain line and copied text; one
 * line is added, and the buttons turn to Reload.
 */
function lostAfter() {
  const says = `The graphics stopped after this ${onScreen === 'result' ? 'result' : 'run'}. Reload the page before measuring again.`;
  $('after').textContent = says; $('after').hidden = false;
  resultText += `\nAfter it: ${says} (reason ${JSON.stringify(lostInfo && lostInfo.reason)}, ${new Date(lostAtMs).toISOString()}, during the step: ${lostIn})`;
  $('text').value = resultText; $('copied').textContent = '';
  offerReload(true);
  window.__fps.text = resultText; window.__fps.lostAfter = true; window.__fps.next = null;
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
/** After a loss or a tripped guard (M7): the button nextStep found (the page again, smaller or with less); none: Measure again. */
function offerNext(next) {
  const b = $('b-again');
  window.__fps.next = next ? next.url : null;
  if (!next) { offerReload(!!gone); return; }
  b.textContent = next.label; b.onclick = () => { location.href = next.url; };
  b.disabled = false; b.hidden = false;
  if (gone) { const g = $('b-go'); g.textContent = 'Reload'; g.disabled = false; g.onclick = () => location.reload(); }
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
  $('plain').textContent = ''; $('rows').innerHTML = ''; $('about').textContent = ''; $('notes').textContent = ''; $('speed').textContent = ''; $('low').hidden = true;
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
async function boot() {
  window.__fps = { done: false, text: '', nogpu: false, started: false, stopped: null, errors };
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
  if (prevRun) { $('prev').textContent = prevRun.plain ? `The last run did not finish: it stopped while ${prevRun.plain}.` : 'The last run did not finish.'; $('prev').hidden = false; }
  if (!navigator.gpu) { noWebGPU(); return; }
  step('boot: adapter and device asked', 'starting the page: opening the graphics');
  try { gpu = await G.openDevice(); }
  catch (e) {
    if (e && (e.code === 'noadapter' || e.code === 'nogpu')) { noWebGPU(); return; }
    bootFailed('The graphics could not be opened: ' + String(e && e.message || e)); return;
  }
  device = gpu.device; format = navigator.gpu.getPreferredCanvasFormat();
  wrapDevice(device);
  step(`boot: device opened (adapter ${n(gpu.adapterMs, 0)} ms, device ${n(gpu.deviceMs, 0)} ms)`, 'starting the page');
  // (?quick=1 only, for the smoke run: the device lost as a phone can lose it)
  if (QUICK) { window.__fps.loseDevice = () => { selfDestroyed = true; device.destroy(); }; window.__fps.step = () => stepNow; window.__fps.pairCost = pairCost; window.__fps.ledger = () => ({ groupMax, encoders: led.encoders, submitted: led.buffers, heldMax: led.heldMax });
    window.__fps.flight = () => ({ n: fl.n, max: fl.max, cap: live.cap }); window.__fps.liveSlow = liveSlow; window.__fps.liveCost = liveCost; window.__fps.trips = () => ({ ...trip }); }
  device.addEventListener('uncapturederror', e => fail('a GPU error: ' + String(e && e.error && e.error.message || e).slice(0, 160)));
  device.lost.then(info => {
    gone = info || {};
    lostInfo = { reason: info && info.reason, message: info && info.message }; lostIn = `${stepNow} (${plainNow})`; lostAtMs = Date.now();
    lostWrite(lostAtMs);                   // (whatever the page was doing: the next open waits LOSS_WAIT_MS from it)
    step(`the graphics were lost: ${info && info.reason}`);
    interrupt('lost');
    fail('the graphics stopped: ' + String(info && info.message || info && info.reason || ''));
    if (runOn) return;                     // (the run says it: showStopped)
    say('');
    if (!live.on) bootFailed('The graphics stopped while the page was starting. Reload the page.');
    else if (onScreen) lostAfter();        // (a result on screen stays)
    else showStopped('lost');
  });
  try {
    if (!OFFSCREEN) ctx = HW.sceneContext(canvas, device, format);
    const lib = new ShaderLibrary(new URL('../../realsand/shaders/', import.meta.url));
    grainsL = new GrainRenderer(device, sandCanvas, { offscreen: true });
    [solver, light] = await Promise.all([
      Solver.create(device, lib).then(x => { step('boot: the solver made'); return x; }),
      createLight({ device, format, features: gpu.granted, onError: s => fail(s), quality: { optics: FLAT.optics, precision: FLAT.precision } }).then(x => { step('boot: the light made'); return x; })
    ]);
    await light.setScene(SCENE);
    step('boot: scene set');
    light.setLights(SUN, MOON, 0);
    light.setInputs({ edge: EDGE, alpha: { glass: 1, sand: 1, spill: 1, shadow: 1 }, sandTurned: false });
    glass = glassFor();
    layout();
    if (SCALE !== 1) { $('size').textContent = `This run is ${sizeSays()}.`; $('size').hidden = false; }
    await light.setGlass(glass.geo, P.profile);
    step('boot: glass set');
    await light.setSize(HW.lightSize(lightView(), view.s0));
    step('boot: size set');
    grainsL.format = light.sandTarget().format;
    await grainsL.init(solver.shaders);
    const g = glass.g;
    solver.configure(g, Math.ceil(glass.points * 1.05) + 1024, Math.max(72, SET.cap, SUBSTEPS));
    grainsL.bind(solver.buffers.particles); grainsL.setWarp(g.warp, g.cx, g.cy, halfRows(g), g.W); grainsL.setPalette(palette('coarse')); grainsL.setTones(TONES);
    fill();
    step('boot: the sand filled; frames begin');
    addEventListener('resize', () => { if (!runOn) layout(); });
    live.on = true; window.__fps.started = true;
    HW.frames(frame);
    say('');
  } catch (e) {
    console.error(e);
    fail('could not start: ' + String(e && e.message || e));
    bootFailed('The page could not start: ' + String(e && e.message || e));
  }
}
boot();
