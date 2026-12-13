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
 * loop held (over FIRST_MAX_MS: not drawn again at this size); SETTLE to settle; MEASURE of the live glass;
 * then the cost. Two figures per part, because requestAnimationFrame is capped at the display's rate
 * (60 Hz in an iPhone's Safari) and a 3D that costs more can still show 60:
 *  1. as the app would run: frames a second, the median and 95th percentile frame time, the sand's speed,
 *     and each frame's submit to done (Real sand's solver and the light);
 *  2. what it costs, uncapped, by pairs: never more than 2 frames in flight, each group awaited before the
 *     next (WebKit ends its graphics process when a command buffer has not completed within 3 s, and it
 *     may count the time a buffer waits in the queue). Rounds of one frame with the sand's occupancy due
 *     (T_occ), then four times one frame alone (T1) and two back to back (T2): A = median(T2) - median(T1),
 *     E = median(T_occ) - median(T1), a frame A + E / 30 (the occupancy every 30th frame). The light alone
 *     (the solver stopped), then Real sand's frame (8 substeps, its grains) with the light; plus the GPU's
 *     own pass times where timestamp-query is offered (one frame a submit).
 * A guard: one frame over SLOW_MS (or three in a row in the live glass) and the drawing is too slow to
 * measure at this size. A run stopped by a lost device shows what it measured before; the next measure
 * waits 20 s after a loss, and a button reloads the page at half the size. The light's `now` in the
 * cost steps STEP_MS a frame; the live frames' `now` is carried past it (shift), so it only goes forward.
 *
 * ?still=1: the solver stopped once the sand has settled on the shut neck (sandMoved false): the cost at
 * rest, the cost too. ?quick=1: every phase in seconds and the drawing at a tenth of the
 * screen's pixels (the smoke run's on a computer without a GPU; its figures mean nothing). ?offscreen=1: the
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
 * drawing more than 25 % apart are said. ?quick=1 adds a test hook, window.__fps.loseDevice.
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
import { newPace, paceReset, paceSkip, paceBudget, paceFrame, paceSubmit, paceDone, paceValve, QUEUE_DEFAULT } from '../../realsand/pace.mjs';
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
const PAIRS = QUICK ? { reps: 1, min: 1, max: 1, budget: 0 } : { reps: 4, min: 3, max: 12, budget: 4000 };
/** The guards (M2, M3): one frame over SLOW_MS, or a drawing's first frame over FIRST_MAX_MS, and the drawing is not asked for again at this size. */
const SLOW_MS = 400, FIRST_MAX_MS = 1500;
/** After a lost device the next measure waits this long (M8: two crashes of the graphics process more than 30 s apart). */
const LOSS_WAIT_MS = 20000;
/** ?quick=1&slow=3d (or flat): every frame of that drawing counted as 500 ms, for the guards' smoke. */
const SLOW_HOOK = QUICK ? Q.get('slow') : null;
/** The light's clock in a burst, ms a frame: a frame at 60 a second, a little over (30 of them pass the occupancy's 500 ms). */
const STEP_MS = 16.7;
/** Real sand's substeps in a burst's frame (480 a second at 60 frames a second). */
const SUBSTEPS = 8;
/** ?quick=1: the drawing at this share of the screen's pixels (a software adapter's composite costs seconds a frame at full size). */
const QUICK_SCALE = 0.1;
/** ?still=1: the solver runs this long (sand seconds, the neck shut) after a fill, then stops. */
const STILL_S = 1.5;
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
  slices: Infinity, sink: null, drawn: 0, firstDone: false, lightOn: true, kind: 'flat', over: 0, guardOn: false, gsink: null };
const pace = newPace();
let busy = false;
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
let lostKind = null, selfDestroyed = false, everHidden = false, lostInfo = null, lostIn = '', leaving = false;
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
function crumbRead() { try { const v = localStorage.getItem(CRUMB); return v ? JSON.parse(v) : null; } catch (e) { return null; } }
/** An earlier open's run that did not finish (its breadcrumb), or null. */
const prevRun = crumbRead();
/** The last three attempts (M7: when, the scale, where each stopped, its figures, when its device was lost), kept in localStorage. */
const ATTEMPTS = 'hourglass-sand3d-fps:attempts';
function attemptsRead() { try { const v = JSON.parse(localStorage.getItem(ATTEMPTS) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } }
function attemptsWrite(list) { try { localStorage.setItem(ATTEMPTS, JSON.stringify(list.slice(-3))); } catch (e) { /* (storage refused) */ } }
// (a run whose page went away mid-run becomes an attempt, its breadcrumb then cleared; prevRun keeps it for this open's line)
if (prevRun) { attemptsWrite([...attemptsRead(), { when: prevRun.when, scale: prevRun.scale || 1, stoppedAt: `${prevRun.plain} (the page went away)`, figures: prevRun.figures || 'none', lostAt: prevRun.lostAt || null }]); crumbClear(); }
const attemptsAtBoot = attemptsRead();
/** M8: no measure before 20 s after the last lost device. */
const readyAt = Math.max(0, ...attemptsAtBoot.map(a => a.lostAt ? a.lostAt + LOSS_WAIT_MS : 0));
let attemptVerdict = '', lostAtMs = 0;
/** This run as an attempt, kept for the next opens. */
function attemptDone() {
  if (!runOn) return;
  const stoppedAt = stopWhy ? plainNow : 'finished';
  attemptsWrite([...attemptsRead(), { when: runAt, scale: SCALE, stoppedAt, verdict: attemptVerdict, figures: rowsBrief(curRuns), lostAt: lostInfo ? lostAtMs : null }]);
}
const prevSays = () => prevRun ? `The run before this one stopped at: ${prevRun.step} (${prevRun.plain}), ${prevRun.when}; run ${prevRun.run + 1}, quality ${prevRun.quality}; ${mb(prevRun.bytes)} alive (peak ${mb(prevRun.peak)}), ${prevRun.submits} submits, at most ${prevRun.maxFlight} in flight` : '';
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
  L.push(`Canvas: ${canvas.width} x ${canvas.height} px; the light's sand layer ${st ? st.w + ' x ' + st.h : 'not known'}; grains ${solver ? solver.count : 'n/a'}; quality now ${qualityNow}; frames in flight ${pace.inflight}; readbacks pending ${solver && solver.readbacks ? solver.readbacks.filter(r => r.pending).length : 'n/a'}`);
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
  if (pace.inflight >= QUEUE_DEFAULT || (run && solver.readbacks.every(r => r.pending))) {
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
  const seq = paceSubmit(pace, nowMs()), tSub = nowMs(), kindNow = live.kind;
  live.lastSteps = steps;
  live.drawn++;
  if (live.sink) live.sink.push({ t: now, drawn: true, steps });
  device.queue.onSubmittedWorkDone().then(() => {
    paceDone(pace, seq, steps, nowMs() - t0, T);
    // (M2 in the live glass: submit to done; three frames in a row over the guard trip it)
    const g = hooked(kindNow, nowMs() - tSub);
    if (live.gsink) live.gsink.push(g);
    if (runOn && live.guardOn && kindNow === live.kind) { if (g > slowLimit(kindNow)) { if (++live.over >= 3) tripIt(kindNow, g, 'three frames in a row in the live glass'); } else live.over = 0; }
    if (!live.firstDone) { live.firstDone = true; step(`boot: the first frame done (${n(nowMs() - tSub, 0)} ms submit to done)`); afterFirst(); }
  }, () => paceDone(pace, seq, 0, 0, T));
  // (a lost device's readbacks fail a moment before the loss is told: said only if no loss follows)
  if (p) p.catch(e => setTimeout(() => { if (!gone) fail('a readback failed: ' + String(e && e.message || e)); }, 300));
}
function capFrame() { return Number.isFinite(pace.budget) ? Math.max(1, Math.min(SET.cap, pace.budget)) : SET.cap; }
/** After the first frame: the rest of the live optics (the env, the caustics), as test.mjs makes them. */
let afterFirstP = null;
/** The button, once the page is ready and (M8) 20 s have passed since the last lost device. */
function enableWhenReady() {
  const b = $('b-go'), left = readyAt - Date.now();
  if (left > 0) { b.textContent = 'Wait a moment...'; b.disabled = true; window.__fps.waiting = true; setTimeout(enableWhenReady, Math.min(left, 1000)); return; }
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
  for (let i = 0; i < 200 && (pace.inflight > 0 || solver.readbacks.some(r => r.pending)); i++) { await guard(device.queue.onSubmittedWorkDone()); await wait(5); }
  await guard(device.queue.onSubmittedWorkDone());
  step('pause ended');
}
function resumeLive() {
  step('resume');
  shift = Math.max(shift, bnow + STEP_MS - nowMs());
  busy = false; live.lastNow = 0; paceReset(pace);
}
/** Until the light has no bake or caustic slices left to do, or ms pass. */
async function lightSettled(ms) {
  const t0 = nowMs();
  while (nowMs() - t0 < ms && !gone) { try { if (!(light.stats().slicesPending > 0)) return; } catch (e) { return; } await wait(50); }
}

/* ---- the measures ---- */
/** A drawing too slow to measure at this size (M2, M3): thrown inside a part, which then ends; the drawing is not asked for again. */
const TRIP = new Error('too slow');
/** What tripped each drawing's guard ({ ms, how }), this run. */
const trip = { flat: null, '3d': null };
/** The most frames of this page's own measures in one group (M1: at most 2). */
let groupMax = 0;
const slowLimit = kind => QUICK ? (SLOW_HOOK === kind ? SLOW_MS : Infinity) : SLOW_MS;
const firstLimit = kind => QUICK ? (SLOW_HOOK === kind ? FIRST_MAX_MS : Infinity) : FIRST_MAX_MS;
/** ?quick=1&slow=<kind>: a frame of that drawing counted as 500 ms (the guards' smoke). */
const hooked = (kind, ms, k = 1) => SLOW_HOOK === kind ? Math.max(ms, 500 * k) : ms;
function tripIt(kind, ms, how) {
  if (trip[kind]) return;
  trip[kind] = { ms, how };
  step(`guard: a ${kind === '3d' ? '3D' : 'flat'} frame took ${n(ms, 0)} ms (${how})`);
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
 * A group (M1): k frames (1 or 2) submitted back to back and one await, raced against an interruption; nothing is submitted
 * before the group before it is done. occ: the light's clock jumped 600 ms first (the sand's occupancy due). ms, guarded (M2).
 * The one place this page submits frames of its own outside the live loop.
 */
async function group(k, rec, kind, what, occ = false) {
  if (occ) bnow = Math.max(bnow, nowMs() + shift) + 600;
  step(`${what}: ${k} frame${k > 1 ? 's' : ''} begun`);
  const t0 = nowMs();
  for (let i = 0; i < k; i++) { if (stopWhy) throw STOP; rec(bnow); bnow += STEP_MS; }
  groupMax = Math.max(groupMax, k);
  await guard(device.queue.onSubmittedWorkDone());
  const ms = hooked(kind, nowMs() - t0, k);
  await settledLoss();
  step(`${what}: ended, ${n(ms, 1)} ms`);
  if (ms / k > slowLimit(kind)) { tripIt(kind, ms / k, what); throw TRIP; }
  return ms;
}
/**
 * The pairs' arithmetic (M4), pure: T_occ one frame with the occupancy due, T1 one plain frame, T2 two back to back, each
 * submit to done. A = median(T2) - median(T1) (the await's fixed part drops out), E = median(T_occ) - median(T1) (the
 * occupancy's extra), and a frame A + E / 30 (the occupancy comes every 30th frame). Fewer than min rounds: not measured.
 */
function pairCost(occ, t1, t2, rounds, min = PAIRS.min) {
  const m1 = M.median(t1), m2 = M.median(t2), mo = M.median(occ), single = !t2.length;
  if (!(rounds >= min)) return { ms: NaN, A: NaN, E: NaN, rounds, m1, m2, mo, occ, t1, t2, single, short: true };
  // (single frames only, the 1 s rule: A is then one frame alone, its submit's fixed part in it)
  const A = single ? m1 : m2 - m1, E = mo - m1;
  return { ms: A + E / 30, A, E, rounds, m1, m2, mo, occ, t1, t2, single };
}
/** No group may hold more than about this much GPU work (WebKit's watchdog ends the graphics process at 3 s, counting the queue). */
const GROUP_MAX_MS = 1000;
/** A job's cost by pairs, in rounds (M4): until PAIRS.budget ms or PAIRS.max rounds, at least PAIRS.min; 13 frames a round. */
async function pairsOf(job, kind, target, pose, pre) {
  const rec = jobFrame(job, target, pose), occ = [], t1 = [], t2 = [];
  // one frame alone first: a pair only if two frames stay well inside the watchdog (2 x T1 < GROUP_MAX_MS), else single frames only
  const probe = await group(1, rec, kind, `${pre}: ${job}, one frame alone first`);
  const pairs = 2 * probe < GROUP_MAX_MS;
  step(`${pre}: ${job}: ${pairs ? 'pairs' : 'single frames only (two would pass ' + GROUP_MAX_MS + ' ms)'}`);
  const t0 = nowMs();
  let rounds = 0;
  while (rounds < PAIRS.max && (rounds < PAIRS.min || nowMs() - t0 < PAIRS.budget)) {
    const w = `${pre}: ${job} ${pairs ? 'pairs' : 'singles'}, round ${rounds + 1}`;
    occ.push(await group(1, rec, kind, w + ', occupancy', true));
    for (let r = 0; r < PAIRS.reps; r++) { t1.push(await group(1, rec, kind, w + ', one')); if (pairs) t2.push(await group(2, rec, kind, w + ', two')); }
    rounds++;
  }
  if (job === 'frame') for (let i = 0; i < 100 && solver.readbacks.some(x => x.pending); i++) await wait(5);
  return pairCost(occ, t1, t2, rounds);
}
/** A drawing's first frame (M3), alone, the live loop held: ms from its submit until it is done. Its step is in the breadcrumb first. */
async function firstFrame(kind, target, pose, pre) {
  step(`${pre}: the first ${kind === '3d' ? '3D' : 'flat'} frame`, `${pre}: drawing the first ${LOWER[kind]} frame`);
  const rec = jobFrame('frame', target, pose);
  bnow = Math.max(bnow, nowMs() + shift) + 600;
  const t0 = nowMs();
  rec(bnow); bnow += STEP_MS;
  groupMax = Math.max(groupMax, 1);
  await guard(device.queue.onSubmittedWorkDone());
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
      const enc = device.createCommandEncoder({ label: 'sand3d-fps/timestamps' }), w = pt.wrap(enc);
      bnow = Math.max(bnow, nowMs() + shift) + 600;
      encodeLight(w, target, pose, bnow);
      pt.resolveInto(enc);
      device.queue.submit([enc.finish()]);
      await guard(device.queue.onSubmittedWorkDone());
      await settledLoss();
      for (const p of await guard(pt.read())) (by[p.label] = by[p.label] || []).push(p.ms);
    } finally { pt.destroy(); }
  }
  step('pass times ended');
  return Object.entries(by).map(([label, ms]) => ({ label, ms: M.median(ms), n: ms.length }));
}
/** The animation frames of a window: frames drawn a second, the median and 95th percentile time between drawn frames; the sand's speed; submit to done. */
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
/** This run's parts, kept as each part ends (M5); and the drawing being asked for now ('3d' while preparing it), for M6. */
let curRuns = [], atKind = null;

/**
 * One part of a run, driven by its rung: { kind ('flat' | '3d'), ord, quality (setQuality's), scale (the drawing's size, set
 * before the part and never during it) }. Fills row as it goes (M5): the first frame alone (M3), the live window, the cost.
 */
async function runPart(row, rung, pre, i, ts) {
  const kind = rung.kind;
  if (trip[kind]) { row.tooSlow = trip[kind]; row.skipped = true; step(`${pre}: not drawn (too slow at this size)`); return; }
  say(`Measuring ${i + 1} of ${PLAN.length}: ${LOWER[kind]}. Do not touch the phone.`);
  await pauseLive();
  atKind = kind;
  if (rung.scale !== drawScale) { step(`${pre}: size ${rung.scale}`); await setDrawScale(rung.scale); }
  step(`${pre}: setQuality asked`, `${pre}: setting it up`);
  await guard(light.setQuality(rung.quality)); qualityNow = kind; live.kind = kind; step(`${pre}: setQuality answered`);
  fill(); step(`${pre}: fill`);
  const target = makeTarget(), pose = poseNow();
  try {
    row.first = await firstFrame(kind, target, pose, pre);
    if (row.first > firstLimit(kind)) { tripIt(kind, row.first, 'its first frame'); throw TRIP; }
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
    atKind = null;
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
  runOn = true; stopWhy = null; trip.flat = null; trip['3d'] = null; groupMax = 0; atKind = null;
  stopped = new Promise((_, j) => { stopNow = j; }); stopped.catch(() => {});
  $('start').hidden = true; $('result').hidden = true; $('intro').hidden = true;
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
      atKind = '3d';
      step('prepare 3D: setQuality asked (made, not drawn)', 'preparing the 3D sand');
      await guard(light.setQuality(D3)); qualityNow = '3d'; step('prepare 3D: setQuality answered');
      await guard(light.setQuality(FLAT)); qualityNow = 'flat'; atKind = null; step('prepare 3D: back to the flat sand');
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
    if (e !== STOP && !stopWhy) { fail('the measure stopped: ' + String(e && e.message || e)); stopWhy = 'failed'; }
  } finally {
    live.sink = null; live.gsink = null; live.guardOn = false;
    dropWake();
    if (stopWhy) showStopped(stopWhy);
    attemptDone();
    if (!leaving) crumbClear();
    stopped = null; stopNow = null;
    if (busy && !gone) resumeLive();
    if (!gone) { light.setQuality(FLAT).catch(() => {}); qualityNow = 'flat'; live.kind = 'flat'; }
    runOn = false; wakeNote = ''; atKind = null;
    if (!gone) say('');
  }
}

/* ---- the result ---- */
const mean = a => { const v = a.filter(x => typeof x === 'number' && Number.isFinite(x)); return v.length ? v.reduce((s, x) => s + x, 0) / v.length : NaN; };
/** A drawing's figure (key 'light' or 'frame'): the mean of its runs' positive costs; dropped: how many were not positive; apart: the two differ by more than RUNS_APART. */
function msOf(runs, kind, key) {
  const all = runs.filter(r => r.kind === kind && r[key] && !r[key].short).map(r => r[key].ms), ok = all.filter(v => fin(v) && v > 0);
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
/** The size drawn at, in plain words (M7). */
function sizeSays(scale = SCALE, w = canvas.width, h = canvas.height) {
  return scale === 1 ? `drawn at full size (${w} x ${h} px)` : scale === 0.5 ? `drawn at half size: ${w} x ${h} px` : `drawn at ${n(100 * scale, 0)} % size each way: ${w} x ${h} px`;
}
const scaleWord = s => s === 1 ? 'full size' : s === 0.5 ? 'half size' : `${n(100 * s, 0)} % size`;
/** A run's parts in a few words, for the breadcrumb and the earlier attempts. */
function rowsBrief(runs) {
  return runs.map(r => {
    const a = [`${r.kind === '3d' ? '3D' : 'flat'} ${r.ord}`];
    if (r.tooSlow) a.push(`too slow (${n(r.tooSlow.ms, 0)} ms)`);
    if (fin(r.first)) a.push(`first frame ${n(r.first, 0)} ms`);
    if (r.raf) a.push(`${n(r.raf.fps, 0)} fps`, `speed ${n(100 * r.raf.speed, 0)} %`);
    if (r.light && fin(r.light.ms)) a.push(`light ${n(r.light.ms, 2)} ms`);
    if (r.frame && fin(r.frame.ms)) a.push(`sand and light ${n(r.frame.ms, 2)} ms`);
    if (!r.done && !r.tooSlow) a.push('not finished');
    return a.join(', ');
  }).join('; ') || 'none';
}
/** The cards of a run's parts on screen (only those with something measured, or too slow). */
function renderRows(runs, heading) {
  const box = $('rows'); box.innerHTML = '';
  if (heading) { const h = document.createElement('h2'); h.className = 'head'; h.textContent = heading; box.append(h); }
  for (const r of runs) {
    if (!r.raf && !r.tooSlow) continue;
    const d = document.createElement('div'); d.className = 'row';
    const h = document.createElement('h2'); h.textContent = `${NAME[r.kind]}, ${ORD[r.ord]}`;
    const b = document.createElement('div'); b.className = 'big';
    const fps = r.raf && r.raf.fps;
    if (r.tooSlow) b.textContent = `Too slow at this size: one frame took ${n(r.tooSlow.ms, 0)} ms`;
    else if (fin(fps)) b.innerHTML = `${n(fps, 0)} <span class="unit">frames a second</span>`; else b.textContent = 'Frames a second: not measured';
    const ul = document.createElement('ul'); ul.className = 'facts';
    const li = t => { const e = document.createElement('li'); e.textContent = t; ul.append(e); };
    const ms = (v, dd) => fin(v) ? n(v, dd) + ' ms' : 'not measured';
    if (r.raf) {
      li(`A usual frame ${ms(r.raf.median, 1)}; the slow ones ${ms(r.raf.p95, 1)}`);
      li(`From the live glass: ${fin(r.raf.perFrame) ? n(r.raf.perFrame, 1) + ' ms a frame' : 'not measured'} (${r.raf.drawn} frames in ${n(r.raf.windowMs / 1000, 1)} s)`);
      if (!STILL) li(`The sand at ${fin(r.raf.speed) ? n(100 * r.raf.speed, 0) + ' %' : 'not measured'} of its speed`);
      li(`The light's own work: ${r.light && fin(r.light.ms) && r.light.ms > 0 ? n(r.light.ms, 2) + ' ms a frame' : 'not measured'}`);
      li(`Sand and light together: ${r.frame && fin(r.frame.ms) && r.frame.ms > 0 ? n(r.frame.ms, 2) + ' ms a frame' : 'not measured'}`);
    }
    d.append(h, b, ul); box.append(d);
  }
}
/** Every part's figures, for the copied text. */
function rowsText(runs) {
  const L = [], arr = a => (a || []).map(t => n(t, 2)).join(' ');
  for (const r of runs) {
    L.push(`${NAME[r.kind]}, ${ORD[r.ord]}:${r.skipped ? ' not drawn (too slow at this size)' : r.done ? '' : r.tooSlow ? '' : ' not finished'}`);
    if (r.tooSlow) L.push(`  too slow to measure at this size: one frame took ${n(r.tooSlow.ms, 1)} ms (${r.tooSlow.how})`);
    if (fin(r.first)) L.push(`  the first frame, alone: ${n(r.first, 1)} ms`);
    if (r.raf) L.push(`  as the app runs: ${n(r.raf.fps, 1)} frames a second (${r.raf.drawn} drawn, ${r.raf.skipped} skipped; the window ${n(r.raf.windowMs, 0)} ms / ${r.raf.drawn} drawn = ${n(r.raf.perFrame, 1)} ms a frame), frame median ${n(r.raf.median, 2)} ms, p95 ${n(r.raf.p95, 2)} ms, display ${n(r.raf.display, 2)} ms; submit to done median ${n(r.raf.gpuMedian, 2)} ms, slowest ${n(r.raf.gpuMax, 2)} ms; sand speed ${STILL ? 'n/a (still)' : n(100 * r.raf.speed, 1) + ' % of real time'}, substeps a frame (median) ${n(r.raf.steps, 0)}`);
    for (const [key, what] of [['light', 'light alone'], ['frame', 'sand and light']]) {
      const c = r[key];
      if (!c) continue;
      L.push(`  ${what}: ${c.short ? 'not measured (fewer than ' + PAIRS.min + ' rounds)' : n(c.ms, 3) + ' ms a frame'}${c.single ? ' by single frames only (two would pass ' + GROUP_MAX_MS + ' ms; A is one frame alone)' : ''} (A ${n(c.A, 3)} ms, E ${n(c.E, 3)} ms, ${c.rounds} rounds; medians T1 ${n(c.m1, 2)}, T2 ${n(c.m2, 2)}, T_occ ${n(c.mo, 2)} ms; raw T1 ${arr(c.t1)} / T2 ${arr(c.t2)} / T_occ ${arr(c.occ)})`);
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
/** The header every copied text starts with. */
function headText(title) {
  let st = null; try { st = light && light.sandTarget(); } catch (e) { /* (said as not known) */ }
  const ai = gpu && gpu.info || {};
  return [`Sand frame rate (lab/light/sand3d-fps.html, ${PAGE_STAMP}): ${title}`,
    `When: ${new Date().toISOString()} (UTC)${runAt ? ', the run began ' + runAt : ''}`,
    `Device: ${navigator.userAgent}`,
    `Screen: ${screen.width} x ${screen.height} points; pixel ratio ${view.dpr} (window ${view.w} x ${view.h} CSS px); ${sizeSays()}; the light's sand layer ${st ? st.w + ' x ' + st.h : 'not known'} texels`,
    `Sand: ${STILL ? 'still (?still=1: the solver stopped, sandMoved false, the cost too)' : 'moving (an hour\'s glass flowing freely, refilled at each run; the cost with sandMoved true)'}`,
    `Quick run: ${QUICK ? 'yes (?quick=1: figures mean nothing)' : 'no'}${OFFSCREEN ? '; drawn offscreen (?offscreen=1)' : ''}; switches: ${switchesSay()}`,
    `3D quality: ${JSON.stringify(D3)}; flat: ${JSON.stringify(FLAT)}`,
    `Builds: light ${LIGHT_BUILD}, Real sand ${BUILD}`,
    `Adapter: ${[ai.vendor, ai.architecture, ai.device, ai.description].filter(Boolean).join(' / ') || 'not said'}${ai.fallback ? ' (a fallback adapter)' : ''}; timestamp-query ${gpu && gpu.granted.includes('timestamp-query') ? 'yes' : 'no'}; format ${format}`,
    `Method: settle ${SETTLE} ms, window ${MEASURE} ms; the cost by pairs (one frame with the occupancy due, then ${PAIRS.reps} x one frame and two frames, each group awaited; a pair only when one frame alone took under ${GROUP_MAX_MS / 2} ms, else single frames only; rounds ${PAIRS.min} to ${PAIRS.max}, ${PAIRS.budget} ms), a frame A + E / 30; guards: one frame over ${SLOW_MS} ms, a first frame over ${FIRST_MAX_MS} ms; at most ${groupMax} frames a group`];
}
function show(runs, ms) {
  const l3 = msOf(runs, '3d', 'light'), lf = msOf(runs, 'flat', 'light'), f3 = msOf(runs, '3d', 'frame'), ff = msOf(runs, 'flat', 'frame');
  const x = l3.ms - lf.ms, y = f3.ms, yf = ff.ms;
  const slow3 = trip['3d'], slowF = trip.flat;
  // a frame's time of each drawing: its cost by pairs, or else what the live window says (window ms / frames drawn)
  const winOf = kind => mean(runs.filter(r => r.kind === kind && r.raf).map(r => r.raf.perFrame));
  const flatMs = fin(yf) ? yf : winOf('flat'), d3Ms = fin(y) ? y : winOf('3d');
  // the flat sand itself over a frame: the light's own cost, not the 3D sand's; the 3D then said as a share
  const lightSlow = !slowF && fin(flatMs) && flatMs > FRAME_MS;
  const share = fin(flatMs) && fin(d3Ms) && flatMs > 0 ? ` 3D adds ${n(100 * (d3Ms / flatMs - 1), 0)} %.` : '';
  const v = slowF ? { cls: 'nofit', says: 'The flat sand is too slow to measure at this size', word: 'flat too slow' }
    : lightSlow ? { cls: 'nofit', says: 'The light is too slow on this phone at this size', word: 'the light too slow (the flat sand does not fit)' }
    : ONLY_FLAT ? { cls: '', says: 'Flat sand only: no 3D sand to compare', word: 'none (?only=flat)' }
    : slow3 ? { cls: 'nofit', says: 'The 3D sand does not fit in a frame', word: 'does not fit (3D too slow to measure)' }
    : NO_BURSTS ? { cls: '', says: 'Frames a second only: no verdict', word: 'none (?bursts=0)' } : verdictOf(y);
  const disp = M.median(runs.filter(r => r.raf).map(r => r.raf.display)), lowPower = lowBefore || (fin(disp) && disp >= LOW_POWER_MS);
  const dropped = l3.dropped + lf.dropped + f3.dropped + ff.dropped, apart = l3.apart || lf.apart || f3.apart || ff.apart;
  const notes = [];
  if (dropped) notes.push(`${dropped === 1 ? 'One figure' : dropped + ' figures'} that came out zero or below ${dropped === 1 ? 'was' : 'were'} left out.`);
  if (apart && !slow3 && !slowF) notes.push('The two runs differ by more than 25 %: the phone may have warmed up. Measure again.');
  $('low').textContent = lowPower ? LOW_SAYS : ''; $('low').hidden = !lowPower;
  const plain = slowF ? `One flat frame took ${n(slowF.ms, 0)} ms at this size.`
    : lightSlow ? `Flat sand: ${n(flatMs, 1)} ms a frame. ${ONLY_FLAT ? '' : `3D sand: ${slow3 ? 'too slow to measure (one frame ' + n(slow3.ms, 0) + ' ms)' : fin(d3Ms) ? n(d3Ms, 1) + ' ms a frame' : 'not measured'}. `}A frame has 16.7 ms.${ONLY_FLAT || slow3 ? '' : share}`
    : slow3 && !ONLY_FLAT ? `One 3D frame took ${n(slow3.ms, 0)} ms at this size.`
    : ONLY_FLAT ? (NO_BURSTS ? 'The cost was not measured (?bursts=0).' : `Real sand and the light take ${n(yf, 1)} ms a frame with the flat sand. At 60 frames a second a frame has 16.7 ms.`)
    : NO_BURSTS ? 'The cost was not measured (?bursts=0). The frames a second of each run are below.'
    : fin(x) && fin(y)
    ? `3D adds ${x >= 0.05 ? n(x, 1) + ' ms a frame' : 'no time that shows (' + n(x, 2) + ' ms a frame)'}. At 60 frames a second a frame has 16.7 ms; Real sand and the light take ${n(y, 1)} ms with the 3D sand.`
    : 'The measure did not give its figures: measure again.';
  $('verdict').textContent = v.says; $('verdict').className = v.cls; $('where').textContent = '';
  $('plain').textContent = plain;
  $('notes').textContent = notes.join(' '); $('speed').textContent = STILL ? '' : SPEED_SAYS;
  renderRows(runs);
  $('about').textContent = `${STILL ? 'Sand at rest' : 'Sand flowing'}, ${sizeSays()}${QUICK ? ', a quick run (its figures mean nothing)' : ''}. ` +
    'A usual frame and the slow ones (1 in 20) are the time between frames on screen; the light\'s own work and sand and light together are what the graphics chip needs a frame, without the screen\'s cap. Copy the result has every figure.';
  const L = headText(slow3 || slowF ? 'a drawing too slow to measure at this size' : 'a result');
  L.push(`Display: ${n(disp, 2)} ms a frame (${n(fin(disp) && disp > 0 ? 1000 / disp : NaN, 1)} a second), the median of the runs' animation frames; before the tap ${lowBefore ? 'at 30 a second' : 'not at 30 a second'}${lowPower ? '. ' + LOW_SAYS + ' The cost was then measured on a throttled phone.' : ''}`);
  L.push(`Screen wake lock: ${wakeSays}`);
  L.push(`Verdict: ${v.word}`);
  L.push(plain);
  L.push(`X (3D light - flat light, ms a frame): ${n(x, 2)}; Y (sand and light with 3D, ms a frame): ${n(y, 2)}; the same with flat: ${n(yf, 2)}; from the live windows: flat ${n(winOf('flat'), 1)} ms a frame, 3D ${n(winOf('3d'), 1)} ms a frame`);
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
  if (slow3 || slowF) offerHalf(); else { const b = $('b-again'); b.textContent = 'Measure again'; b.onclick = againClick; }
  $('result').hidden = false; $('result').scrollTop = 0; $('b-again').hidden = false; $('start').hidden = true;
  attemptVerdict = v.word;
  window.__fps.text = text; window.__fps.stopped = null; window.__fps.done = true;
  return text;
}
/**
 * A stopped run (M6) shows what it has: lost while the 3D sand was asked for, the flat figures measured before and a button
 * that measures again at half size; lost during the flat sand, Reload; hidden, measure again; in every case the parts done.
 */
function showStopped(why) {
  const lost = why === 'lost' || !!gone, during3d = lost && runOn && lostKind === '3d';
  const done = curRuns.filter(r => r.raf || r.tooSlow);
  const says = !runOn && lost ? 'The graphics stopped. Reload the page.'
    : during3d ? 'The 3D sand stopped this phone\'s graphics.'
    : lost ? `The graphics stopped while: ${plainNow}.`
    : why === 'light' || !live.lightOn ? 'The light stopped working during the measurement. Reload the page and tap again.'
    : why === 'failed' ? 'The measurement failed. Tap to measure again.'
    : 'The screen went off during the measurement. Tap to measure again.';
  say('');
  $('verdict').textContent = says; $('verdict').className = 'stopped';
  $('plain').textContent = ''; $('about').textContent = ''; $('copied').textContent = ''; $('notes').textContent = ''; $('speed').textContent = '';
  $('low').hidden = true; $('text').hidden = true;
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
  if (during3d) offerHalf();
  else offerReload(lost || !live.lightOn);
  $('result').hidden = false; $('result').scrollTop = 0;
  attemptVerdict = '';
  window.__fps.stopped = lost ? 'lost' : why; window.__fps.text = resultText; window.__fps.done = true;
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
/** After a loss or a tripped guard (M7): the page again at half the size (not under 0.25; at 0.25 with the flat sand only). */
function offerHalf() {
  const p = new URLSearchParams(location.search), b = $('b-again');
  if (SCALE > 0.25) { p.set('scale', String(Math.max(0.25, SCALE / 2))); b.textContent = 'Measure again at half size'; }
  else { p.set('only', 'flat'); b.textContent = 'Measure again with the flat sand only'; }
  const url = location.pathname + '?' + p.toString();
  b.onclick = () => { location.href = url; };
  b.disabled = false; b.hidden = false;
  window.__fps.next = url;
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
  addEventListener('pagehide', () => { leaving = true; everHidden = true; step('the page was closed (pagehide)'); interrupt('hidden'); });
  if (prevRun) { $('prev').textContent = `The last run did not finish: it stopped while ${prevRun.plain}.`; $('prev').hidden = false; }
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
  if (QUICK) { window.__fps.loseDevice = () => { selfDestroyed = true; device.destroy(); }; window.__fps.step = () => stepNow; window.__fps.pairCost = pairCost; window.__fps.ledger = () => ({ groupMax, encoders: led.encoders, submitted: led.buffers, heldMax: led.heldMax }); }
  device.addEventListener('uncapturederror', e => fail('a GPU error: ' + String(e && e.error && e.error.message || e).slice(0, 160)));
  device.lost.then(info => {
    gone = info || {};
    lostInfo = { reason: info && info.reason, message: info && info.message }; lostIn = `${stepNow} (${plainNow})`; lostAtMs = Date.now(); lostKind = atKind;
    step(`the graphics were lost: ${info && info.reason}`);
    interrupt('lost');
    fail('the graphics stopped: ' + String(info && info.message || info && info.reason || ''));
    if (runOn) return;                     // (the run says it: showStopped)
    say('');
    if (live.on) showStopped('lost'); else bootFailed('The graphics stopped while the page was starting. Reload the page.');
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
