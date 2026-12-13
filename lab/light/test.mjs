/*
 * Hourglass light test page (plan B.8, Brief B): the light's scene full screen with Real sand's
 * glass running in it, and what a phone can say about running both: 0 the start (cold and warm,
 * and a lost device), 1 this device, 2 the display's rhythm, 3 the costs by bursts, 4 twenty
 * minutes and ten at the heaviest glass, 5 brighter than white, 6 the probe scene, 7 the results.
 * It is not the app and changes nothing in it. It registers no service worker of its own; the
 * app's (sw.js) leaves lab/ to the network and answers this page's requests for realsand/ from the
 * network too. glass/shapes.js, a classic script of the app's, comes from the installed app's cache
 * on a phone that has the app (map 6.3): only the shapes are read from it.
 *
 * The light is the engine (engine/light.mjs, plan B.2): its room and its two lights are its own
 * (engine/scene.mjs: one room, the fixed afternoon sun of the light look and the moon of the dark
 * look, the moon's set made in slices after the first frame), and the glass's pose is its pose.js's
 * (C1b (a): the camera pulls back as the glass turns, and a turning glass is lifted clear of the
 * table). Real sand is composed as the sand lab composes it (lab/sand/main.mjs: the solver,
 * its grains, the pace), with no valve and no clock: an hour's glass flowing freely, turned by a Flip.
 * Its grains go into the light's sand layer through a GrainRenderer in offscreen mode, given a
 * canvas that is only a size, its texture replaced by the light's and its readback held off, so
 * that realsand/ is not touched (plan B.8 [m6]; step 2 gives it a target option). For the frames of
 * sand alone it draws on a canvas of its own, as the app draws Real sand today. The grains are drawn
 * sunlit, as the app draws them by default (app.js; realsand/app-sand.mjs _litLook: the lit shading
 * and the relief's three compute passes every frame): in the light's layer by the light's own
 * sandLight(pose), alone by the app's key; ?sandlight=0 draws them unlit (the summary says which).
 *
 * The host's own work (the window's size and pixels, the canvases, the sand layer as Real sand's
 * target, the fenced encode, the frames, the sunlit sand's look) is host-web.mjs's, which step 2's
 * app adapter starts from; this page adds what it measures.
 *
 * ?quick=1: every section in seconds (the smoke test's); ?offscreen=1: no WebGPU canvas is shown
 * (headless browsers cannot present one), the scene is drawn into a texture (with ?quick=1 a small one).
 * The test hook: window.__light; with ?quick=1 only (never in a plain open), also loseByItself (the device
 * lost as a phone can lose it), gpuError (a GPU error no scope catches) and pretend (a slower device's times).
 *
 * A slow phone (page 6): a browser can end its graphics process when a command buffer is not done 3 s after its
 * submit, and an iPhone's counts the wait in the queue. So no group of GPU work the page waits for holds more than
 * about 0.8 s by the page's own timing of one unit (measure.mjs burstPlan, test-gpu.mjs safeBurst: each measure
 * first times ONE unit alone), one burst is in flight at a time, the live loop keeps one frame in flight when its
 * frames are slow and switches the light off when they are too slow, and after the graphics stopped by themselves
 * the next open waits a minute before it measures. A software adapter, which no phone has, is left to the sizes asked
 * for (limits).
 *
 * What the owner's time needs (the served page's review, findings 6-17): a device lost by itself ends what
 * runs at once and keeps what was measured, and the page says what to do; the results are kept in
 * localStorage after each section and each minute of the long run, and the next open offers them; a burst's
 * target fits the device's largest texture; GPU errors no scope catches go into the results; each measure
 * of section 3 is tried on its own; a page that did not start says so on every section's button. And (its
 * owner's walk, fix2): the long run keeps its record in localStorage under its open's key, with a Web Lock
 * while it runs, so that a run cut short (the Home Screen app closed or reloaded by the system) is said at
 * the next open; section 7 says when there are results not yet copied; the top's Measure and Copy results
 * stay on the first screen.
 *
 * Part of the Hourglass project. License: GPL-3.0-or-later. Real sand's solver derives from Smoosh
 * (MIT) and EA's PB-MPM (BSD-3-Clause): see ../../realsand/LICENSES.md.
 */
import { createLight, LIGHT_BUILD, LIGHT_KIND } from './engine/light.mjs';
import { defaultScene, sunState, moonState, KEY_LIGHT, SUNLIT } from './engine/scene.mjs';
import './engine/pose.js';                  // (a classic script's piece: HourglassLight.pose on the global object)
import * as M from './measure.mjs';
import * as HW from './host-web.mjs';
import * as G from './test-gpu.mjs';
import { buildGlass } from '../../realsand/glass.mjs';
import { Solver, ShaderLibrary, MATERIALS } from '../../realsand/solver.mjs';
import { palette } from '../../realsand/palette.mjs';
import { newPace, paceReset, paceSkip, paceBudget, paceFrame, paceSubmit, paceDone, paceValve, QUEUE_DEFAULT } from '../../realsand/pace.mjs';
import { PPC, makeFill, packParticles, lattice } from '../../realsand/fill.mjs';
import { GrainRenderer, FLIGHT, exposure } from '../../realsand/grains.mjs';
import { ALLOW_SHUT, NECK_ON } from '../../realsand/valve.mjs';
import { BUILD } from '../../realsand/build.mjs';
import { CELLS_AT_Q1, SET } from '../../realsand/app-sand.mjs';

/** The engine build this page was written for (realsand/build.mjs). */
const BUILD_EXPECTED = '11';
/** The page build this file is of (measure.mjs PAGE_BUILD): a browser can cache it apart from the others (filesSay). */
const PAGE_BUILD = '6';
const Q = new URLSearchParams(location.search);
const QUICK = Q.get('quick') === '1', OFFSCREEN = Q.get('offscreen') === '1';
/** ?sandlight=0: the grains drawn unlit (the sand lab's look); else sunlit, as the app draws them by default. */
const SAND_LIT = Q.get('sandlight') !== '0';
/**
 * ?quick=1: the light's targets at this share of their size: the bursts' 3x and 2x, and with ?offscreen=1 the
 * live scene's (the engine's composite costs a software adapter about 15 us a pixel at step 2's optics: seconds
 * a frame at a phone's size, longer than the quick run's segments).
 */
const QUICK_SCALE = 0.1;
const $ = id => document.getElementById(id);
const P = globalThis.HourglassPhysics;       // glass/shapes.js: makeGeometry, profile, SHAPES, SHAPE_ORDER
// (without it the page cannot run: index.html says "The page did not load", as for a module that did not load)
if (!P) throw new Error('a file of the page did not load: glass/shapes.js');
const Pose = globalThis.HourglassLight.pose; // engine/pose.js: poseFor
const sleep = ms => new Promise(r => setTimeout(r, ms));
const nowMs = () => performance.now();

/* ---------------------------------------------------------------------------------------- *
 *  Constants
 * ---------------------------------------------------------------------------------------- */
const APP_G = 3300;                 // sand/sim.js: G = 3300 x the Grain's pace; s = 0.702 / (1.08 x the same), so 2145 cells/s^2 at every Grain
const REAL_HEIGHT_MM = 110;         // the lab's (lamNow): the glass, end to end inside, as a phone draws it
const RC = 0.36;                    // a grain's radius, solver cells (app-sand.mjs)
const FULL = 0.78;                  // an hour's glass: this share of a bulb (app.js grainsFor)
const GRAINS = { classic: 1, fine: Math.SQRT2, finest: 2 };     // app.js: the Grain setting's scale
const MATERIAL = MATERIALS.coarse;  // Real sand's (app-sand.mjs)
const GATE_S = 0.5;                 // a fresh fill settles this long on the shut neck (the lab's)
const SHUT = () => ({ flip: false, vcap: 0, allow: new Float32Array([ALLOW_SHUT]), flags: NECK_ON });
/** The app's reasons Real sand does not run (app.js REAL_WHY), those a device can be checked for. */
const REAL_WHY = {
  nogpu: 'Needs WebGPU (iOS 26 or later)', noadapter: 'Needs WebGPU (iOS 26 or later)', fallback: 'Its graphics are too slow',
  device: 'the graphics chip could not be opened', load: 'the sand engine could not be loaded',
  compile: 'the sand engine could not be built on this device', selftest: 'its self-test failed'
};
/** The room (the engine's one room for every sand, its frame and walnut finish) and its two light states (plan B.2): the fixed afternoon sun and the neutral moon. */
const SCENE = defaultScene();
const SUN = sunState(SCENE), MOON = moonState(SCENE, 'neutral');
const EDGE = [0xec / 255, 0xe9 / 255, 0xe2 / 255];     // the light look's --edge (styles.css)
/** The sunlit sand's tone table (host-web.mjs toneTable: from the page's palette; the app's is the classic sand's, the cost the same). */
const TONES = HW.toneTable(palette('coarse'));
/** The quality the live frames run at (the governor's input, plan B.2 setQuality): step 2's optics in f32. */
const LIVE_QUALITY = Object.freeze({ optics: 'step2', precision: 'f32' });
const STORE = 'hourglass-light-test', PREFS = 'hourglass-light-prefs';
/**
 * The results kept for later opens: one record an open, under a key of its own (measure.mjs KEPT_PREFIX and this open's start:
 * { stamp, opened, saved, text, copiedAt }), three opens' at most, so that no open's saves overwrite another's.
 */
const KEPT = M.KEPT_PREFIX;
/**
 * localStorage, or sessionStorage (session: true). Each area is reached inside its try: where site data is blocked, WebKit's
 * getter itself throws ("The operation is insecure."), and the page then keeps nothing but works.
 */
const store = {
  get(k, session) { try { const v = (session ? sessionStorage : localStorage).getItem(k); return v === null ? null : JSON.parse(v); } catch (e) { return null; } },
  set(k, v, session) { try { (session ? sessionStorage : localStorage).setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del(k, session) { try { (session ? sessionStorage : localStorage).removeItem(k); } catch (e) { /* (private mode) */ } },
  /** The keys of localStorage that begin with prefix. */
  keys(prefix) { try { const out = []; for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(prefix)) out.push(k); } return out; } catch (e) { return []; } }
};

/* ---------------------------------------------------------------------------------------- *
 *  State
 * ---------------------------------------------------------------------------------------- */
const R = M.newResults();
let gpu = null, device = null, format = 'bgra8unorm', lib = null, solver = null, light = null;
let grainsL = null, grainsC = null, sceneCtx = null, sceneOff = null, sandCv = null, sceneCv = null;
const sandCanvas = { width: 1, height: 1, getContext: () => null };   // the light's sand layer as GrainRenderer sees it: a size
let glass = null;                   // { shape, grain, geo, g, s, q, fine, points, amount }
const view = { w: 390, h: 844, dpr: 1, s0: 1, cx: 195, cy: 422 };
const live = { on: false, mode: 'light', submits: 1, lightOn: true, acc: 0, lastNow: 0, lastDrawn: 0, lastSteps: 0, simTime: 0, gateUntil: 0,
  theta: 0, flip: null, kfHold: 1, first: null, firstDone: false, frames: [], raf: [], skips: 0, onFrame: null, slices: Infinity, lastTarget: null,
  sandLit: SAND_LIT, litFrame: 0, freshL: true, freshC: true, gpuLast: null, lightMs: [] };
const pace = newPace();
let busy = false;                   // a measurement has the GPU to itself: the loop draws nothing
let afterFirst = null;              // the live optics' env and caustics, asked for once the first frame is done
let readyResolve, readyReject;
const ready = new Promise((r, j) => { readyResolve = r; readyReject = j; });
ready.catch(() => {});
const pipeLog = [];
let pipeGroup = 'start';
/** Whose pipeline: the light's are labelled light/..., the page's own light-test/...; the rest, while starting, Real sand's. */
const groupOf = desc => { const l = desc && desc.label || ''; return /^light\//.test(l) ? 'light' : /^light-test\//.test(l) ? 'page' : pipeGroup === 'start' ? 'sand' : pipeGroup; };
const prefs = Object.assign({ shape: 'classic', grain: 'classic' }, store.get(PREFS) || {});
/** The page runs from the Home Screen (a web app on its own): it has no reload button, so the page says "close the app and open it again". */
const HOME = (() => { try { return navigator.standalone === true || matchMedia('(display-mode: standalone)').matches; } catch (e) { return false; } })();
/** An iPhone or iPad (an iPad may say Macintosh). */
const IOS = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
/** The device lost by itself (not by section 0's button): { at, atSays, during, reason, message, dropped }; null while it works. */
let gone = null;
/** The page did not start (no WebGPU, no device, an error: 'start'), or the graphics did not come back ('rebuild'); null. */
let blocked = null;
/** What is being measured now, for a loss's report ('Costs'); null at rest. */
let section = null;
/**
 * The measure under way ({ what, failed }), for a loss's report: when the graphics stop by themselves it is dropped at once
 * (failed(DROPPED): 'n/a: the graphics stopped during it'), never kept as a number made on the lost device.
 */
let inFlight = null;
const DROPPED = M.DROPPED;
let goneResolve = null;
/** Settles when the device is lost by itself: what awaits the GPU races it (a lost device's promises may never settle). */
const whenGone = new Promise(r => { goneResolve = r; });
const untilGone = p => Promise.race([p, whenGone]);
/**
 * How long a loss can take to be told after the GPU's other promises have settled on the lost device (device.lost comes a
 * moment after them: a burst's last submits are "done" at once, a readback rejects first).
 */
const LOSS_TELL_MS = 100;
/** After a measure: a moment for a loss to be told; true when the device is gone (the measure is then dropped). */
async function lostNow() {
  if (!gone && device) await Promise.race([device.lost, whenGone, sleep(LOSS_TELL_MS)]);
  return !!gone;
}
/**
 * ?quick=1 only (the smoke's): a slower device pretended. { ms: what one unit of a timed command buffer is said to take (at
 * 3x; times the target's share of 3x's pixels), only: a RegExp of the labels it applies to (all without it), liveMs: what a
 * live frame is said to take, full: the bursts' sizes asked for are a plain open's (8 against 32, ten rounds), not ?quick=1's }.
 * The work is submitted as it is; only the time the page is told changes. Null: the real times.
 */
let pretend = null;
/** ?quick=1 only: each timed command buffer's label, units and target's share of 3x's pixels, for the smoke to count ([{ label, units, share }], the last 4000). */
const timedLog = [];
/** The time a pretended device is said to take for units of label (weight: the target's share of 3x's pixels), or null: the real one. */
function pretended(label, units, weight = 1) {
  return pretend && Number.isFinite(pretend.ms) && (!pretend.only || pretend.only.test(label)) ? units * pretend.ms * weight : null;
}
/** A command buffer of record's work (units of it), submitted alone and timed (test-gpu.mjs timeSubmit). */
async function timeUnits(record, units, label, weight = 1) {
  const real = await G.timeSubmit(device, record, label);
  if (QUICK) { timedLog.push({ label, units, share: weight }); if (timedLog.length > 4000) timedLog.shift(); }
  return pretended(label, units, weight) ?? real;
}
/**
 * A burst sized to this device (test-gpu.mjs safeBurst with measure.mjs burstPlan): one unit alone first, then bursts that
 * hold at most 0.8 s each. o: { weight (the target's share of 3x's pixels, for ?quick=1's pretend), rowMs, onPlan(plan,
 * unitMs): told the sizes before the bursts }. Returns safeBurst's { smallMs, bigMs, singles, plan, unitMs }.
 */
function safeBurst(want, one, label, o = {}) {
  const lim = limits();
  return G.safeBurst(device, want, one, label, (u, w) => M.burstPlan(u, w, lim.budget, o.rowMs ?? M.ROW_MS), {
    unitMax: lim.unitMax, burstMax: 2 * lim.budget, time: (record, units, lb) => timeUnits(record, units, lb, o.weight ?? 1),
    onPlan: o.onPlan });
}
/**
 * The limits the page's GPU work keeps: { budget (the most one burst may hold, ms), unitMax (a unit over it is not submitted
 * again) }. A software adapter (a fallback one, which the app refuses) is not held to them: no phone has one, its composite
 * takes seconds at any size, and its browser ends nothing for that; it gets the sizes asked for, as page 5 gave every device
 * (the smoke runs on one). ?quick=1's pretended device is held to them whatever the adapter.
 */
function limits() {
  const free = !!(gpu && gpu.info.fallback) && !pretend;
  return { budget: free ? Infinity : M.BURST_BUDGET_MS, unitMax: free ? Infinity : M.UNIT_MAX_MS };
}
/** An error that says a measure is too slow to make safely here (the page's own, or safeBurst's). */
const isSlow = e => !!e && (e.slow === true || /too slow to (measure|go on) safely/.test(String(e.message)));
/** A measure that is too slow to make safely here: said in its place ('n/a: too slow ...') and in the log, not an error of the page. */
function tooSlow(ms, would = false, what = 'one') { return Object.assign(new Error(M.tooSlowSays(ms, would, what)), { slow: true }); }
/** After the graphics stopped by themselves the next open's measures wait this long (?quick=1: not at all, or ?cool= seconds). */
const COOL_MS = QUICK ? Math.max(0, +Q.get('cool') || 0) * 1000 : M.COOL_MS;
/** Until when the measures wait (Date.now()'s ms); 0: they do not. */
let coolUntil = 0;
const cooling = () => Math.max(0, coolUntil - Date.now());
/** This build's stamp (the page's, the light's and Real sand's builds): the kept results are this build's. */
let stamp = null;
/** The results earlier opens of this build kept, offered at the top: [{ key, says, text, copied (a Date once its Copy worked) }]. */
let offers = [];

/** The page's log: 300 lines at most, the start's first ones always kept (Copy results carries them: measure.mjs logKept). */
function log(s) { R.log.push(`${Math.round(nowMs())} ${s}`); if (R.log.length > 300) R.log.splice(M.LOG_HEAD, 1); }
function fail(s) { R.errors.push(s); log('error: ' + s); }
/**
 * The GPU's errors that no error scope catches (a pass drawn into an invalid target, a validation error of
 * WebKit's own) go into the results: each kind of message once, with its count, ten kinds at most.
 */
const gpuErrors = { kinds: new Map(), more: null };
function listenErrors(dev) {
  if (!dev || !dev.addEventListener) return;
  dev.addEventListener('uncapturederror', e => {
    const msg = String(e && e.error && e.error.message || e && e.error || 'no message').replace(/\s+/g, ' ').trim().slice(0, 160);
    const k = gpuErrors.kinds.get(msg);
    if (k) { k.n++; R.errors[k.i] = `a GPU error (${k.n} times): ${msg}`; return; }
    if (gpuErrors.kinds.size >= 10) {
      if (!gpuErrors.more) { gpuErrors.more = { n: 0, i: R.errors.length }; R.errors.push(''); }
      gpuErrors.more.n++; R.errors[gpuErrors.more.i] = `GPU errors of ${gpuErrors.more.n} more kinds or times, not kept`;
      return;
    }
    gpuErrors.kinds.set(msg, { n: 1, i: R.errors.length });
    fail('a GPU error: ' + msg);
  });
}
/** Keep the results for the next open (localStorage: a reload, a tab iOS put away, or the page's own advice to open it again, loses nothing). */
let keepRefused = false;
/** This open's key among the kept records. */
const ownKey = () => KEPT + R.meta.when;
/** The kept records: [{ key, rec }]. */
function keptList() { return store.keys(KEPT).map(key => ({ key, rec: store.get(key) })); }
/**
 * Keep this open's results for later opens, under its own key: an earlier open's record, or another tab's, is never written
 * over; at most three opens' are kept (measure.mjs keptToDrop). A record copied and not changed since keeps its mark.
 */
function saveResults(text = M.resultsText(R)) {
  if (copyShown !== null && text !== copyShown) newSinceCopy();
  if (!stamp) return;
  const key = ownKey(), was = store.get(key);
  const rec = { stamp, opened: R.meta.when, saved: new Date().toISOString(), text };
  if (was && was.copiedAt && was.text === text) rec.copiedAt = was.copiedAt;
  if (!store.set(key, rec)) { if (!keepRefused) { keepRefused = true; log('the results could not be kept for the next open (this browser refused them)'); } return; }
  for (const k of M.keptToDrop(keptList(), key, stamp)) store.del(k);
}
/** A kept record whose text was copied whole is marked so: no later open offers it again. */
function markCopied(key, text) {
  const rec = store.get(key);
  if (rec && rec.text === text) { rec.copiedAt = new Date().toISOString(); store.set(key, rec); }
}
function say(id, text) { const e = $(id); if (e) e.textContent = text; }
const n = M.n;

/* ---------------------------------------------------------------------------------------- *
 *  The glass and Real sand
 * ---------------------------------------------------------------------------------------- */
/** The app's glass for a shape and a Grain (app.js: scale 1.08 x the Grain's; Real sand's grid at 0.702 / q). */
function glassFor(shape, grain) {
  const fine = GRAINS[grain] || 1, q = 1.08 * fine;
  const geo = P.makeGeometry(q, shape === 'classic' ? undefined : shape);
  const s = CELLS_AT_Q1 / q;
  const g = buildGlass({ s, neckMin: 5.5, geo, profile: P.profile });
  const ms = QUICK ? 60e3 : 3600e3;
  const points = Math.round(Math.max(0.02, FULL * Math.sqrt(Math.min(1, ms / 3600e3))) * g.bulbArea * PPC * PPC);
  return { shape, grain, geo, g, s, q, fine, points, amount: QUICK ? '1 min' : '60 min' };
}
/** The shape whose hour's glass has the most points (the largest bulb): the heaviest (Grain changes nothing on the GPU). */
function heaviestShape() {
  let best = 'classic', most = 0;
  for (const id of P.SHAPE_ORDER) {
    const geo = P.makeGeometry(1.08, id === 'classic' ? undefined : id), g = buildGlass({ s: CELLS_AT_Q1 / 1.08, neckMin: 5.5, geo, profile: P.profile });
    if (g.bulbArea > most) { most = g.bulbArea; best = id; }
  }
  return best;
}
const Gg = () => APP_G * CELLS_AT_Q1 / 1.08;                       // solver cells/s^2 (the same at every Grain)
const lam = () => glass ? Math.min(1, Gg() / (9810 / (REAL_HEIGHT_MM / (2 * glass.g.HBc)))) : 0.09;
const setFor = hz => ({ hz, iterations: SET.iterations, maxStep: SET.maxStep, coriolis: SET.coriolis, material: MATERIAL });
const halfRows = g => { const out = new Float32Array(g.warp.length); for (let j = 0; j < out.length; j++) out[j] = g.halfDrawn(Math.abs(j + 0.5 - g.cy)); return out; };

/** Build the glass on the GPU and fill it: an hour's sand in the top bulb, settling on the shut neck. */
async function useGlass(shape, grain) {
  glass = glassFor(shape, grain);
  R.meta.amount = glass.amount;
  const g = glass.g, maxP = Math.ceil(glass.points * 1.05) + 1024;
  solver.configure(g, maxP, Math.max(72, M.SUBSTEP_BURST.big));
  for (const r of [grainsL, grainsC]) { r.bind(solver.buffers.particles); r.setWarp(g.warp, g.cx, g.cy, halfRows(g), g.W); r.setPalette(palette('coarse')); r.setTones(TONES); }
  fill();
  layout();
  await light.setGlass(glass.geo, P.profile);
  live.theta = 0; live.flip = null; live.kfHold = 1;
}
/** Real sand's points onto the GPU (counted: ?quick=1's hook tells the smoke the sand was put back after section 3). */
let sandUploads = 0;
function uploadSand(data, k) { sandUploads++; solver.upload(data, k); }
function fill() {
  const pts = makeFill(glass.g, 'top', { points: glass.points });
  uploadSand(packParticles(pts, MATERIAL), pts.length / 2);
  live.simTime = 0; live.gateUntil = GATE_S; live.acc = 0;
  live.freshL = live.freshC = true;                       // (new beds: the sunlit sand's relief keeps nothing of before)
}

/** The app's self-test (app-sand.mjs _selfTest): 500 points on the shut neck, 24 substeps, all there, finite, inside, none crossed. */
async function selfTest() {
  const g = glass.g;
  let pts = lattice(g, (x, y) => y > g.cy + 0.6, [g.cx - g.Rc, g.cy, g.cx + g.Rc, g.cy + 40]);
  const idx = [...Array(pts.length / 2).keys()].sort((a, b) => pts[2 * a + 1] - pts[2 * b + 1]).slice(0, 500);
  pts = idx.flatMap(i => [pts[2 * i], pts[2 * i + 1]]);
  const k = pts.length / 2;
  solver.upload(packParticles(pts, MATERIAL), k);
  const f = M.fieldFor(0, 0, 0, Gg(), lam());
  const t = await solver.run(24, setFor(SET.hz), () => f, null, SHUT());
  const ok = !!t && k === 500 && t.points === k && t.nan === 0 && t.outside === 0 && t.above === k;
  return { ok, detail: t ? `points ${t.points} of ${k}, not finite ${t.nan}, outside ${t.outside}, above ${t.above}` : 'no readback' };
}

/* ---------------------------------------------------------------------------------------- *
 *  The screen
 * ---------------------------------------------------------------------------------------- */
function layout() {
  const { w, h, dpr } = HW.viewOf(window);
  Object.assign(view, { w, h, dpr, cx: w / 2, cy: h / 2 });
  if (glass) {
    const geo = glass.geo;
    view.s0 = Math.min(0.94 * w / geo.AW, 0.86 * h / geo.AH);
  }
  for (const c of [sceneCv, sandCv]) if (c) HW.fitCanvas(c, view);
  const os = QUICK ? QUICK_SCALE : 1, ow = Math.max(1, Math.round(w * dpr * os)), oh = Math.max(1, Math.round(h * dpr * os));
  if (OFFSCREEN && device && (!sceneOff || sceneOff.width !== ow || sceneOff.height !== oh)) {
    sceneOff?.destroy();
    sceneOff = G.makeTarget(device, ow, oh, format, 'light-test/scene (offscreen)');
  }
  if (light) light.setSize(sizeNow()).catch(e => fail('resize: ' + (e && e.message || e)));
}
/** The light's size: the window, its pixels, and s0 CSS px a cell, the size Real sand's canvas has its cells at here (the engine's sand layer). */
function sizeNow() { return HW.lightSize(view, glass ? view.s0 : 0); }
/**
 * The pose of the glass now, from the engine's pose.js (C1b (a): the camera pulls back as the glass
 * turns; lifted clear of the table). w: the turning rate (rad/s) and dtMs the frame's time, for the
 * pull-back's hold (kfHold, carried by the frame loop only); left out, the hold is as it was.
 */
function poseNow(w = 0, dtMs = 0) {
  return Pose.poseFor(M.poseInput({ theta: live.theta, w, dtMs, kfHold: live.kfHold, view, geo: glass.geo, frame: SCENE.frame }));
}
/** Into the light's sand layer: the size-only canvas and the texture GrainRenderer draws into, the light's own (host-web.mjs). */
function syncSand() { return HW.sandInto(light, grainsL, sandCanvas); }
/**
 * The sunlit sand's look.lit for this frame (host-web.mjs sandLitLook), or null (?sandlight=0, or no light):
 * sl, a sand light (the engine's sandLight(pose), or the app's own key: HW.appSandLight); down, this frame's
 * field in the grid's axes; which, 'L' the grains in the light's layer or 'C' sand alone (each renderer its
 * own relief: its fresh beds told apart).
 */
function litFor(sl, down, which) {
  if (!live.sandLit || !sl) return null;
  const fresh = which === 'L' ? live.freshL : live.freshC;
  if (which === 'L') live.freshL = false; else live.freshC = false;
  return HW.sandLitLook(sl, { cells: glass.s, hz: SET.hz, G: Gg(), H: glass.g.H, down, frame: live.litFrame++, fresh });
}
/** What the summary says of the sand's light. */
function sandLightSays() {
  return live.sandLit ? 'sunlit, as the app draws it by default: the grains in the light\'s sand layer lit by the light\'s own sandLight (its sun\'s key, turned into the glass), the sand alone by the app\'s key; their colours from a table made of the page\'s palette (the app\'s is the classic sand\'s: the same cost)'
    : 'unlit (?sandlight=0): the grains as the sand lab draws them, without the app\'s sunlit shading and its relief passes';
}
/** Into the light's sand layer: the grains in the glass's frame (pose: this frame's, for the light's sandLight; down: the field). */
function lookLight(st, pose, down) {
  const c = st.cellToTexel, rx = Math.max(RC / glass.s * (c.scaleX || c.scale), 0.75), ry = Math.max(RC / glass.s * (c.scaleY || c.scale), 0.75);
  return { ...M.lookIntoTexture(glass.g, glass.s, c, st.w, st.h), r: [2 * rx / st.w, 2 * ry / st.h], liquid: false,
    exposure: exposure(1, Math.min(displayMs(), 1000 / 60), SET.hz), flight: FLIGHT, light: live.theta, sweep: null,
    lit: litFor(live.sandLit ? light.sandLight(pose) : null, down, 'L'), paper: 0 };
}
/** Sand alone on its own canvas, the glass where the light draws it: its neck at the camera's centre (pose.js), turned by theta; sunlit by the app's key. */
function lookCanvas(pose, down) {
  const sc = pose.camera.s, rpx = Math.max(RC / glass.s * sc, 0.75 / view.dpr);
  return { ...M.lookOntoScreen(glass.g, glass.s, live.theta, sc, pose.camera.cx, pose.camera.cy, view.w, view.h), r: [2 * rpx / view.w, 2 * rpx / view.h], liquid: false,
    exposure: exposure(1, Math.min(displayMs(), 1000 / 60), SET.hz), flight: FLIGHT, light: live.theta, sweep: null,
    lit: litFor(HW.appSandLight(KEY_LIGHT, live.theta, SUNLIT.paper), down, 'C'), paper: 0 };
}
/** The display's frame, ms: the median time between animation frames over the last second (4 to 100). */
function displayMs() {
  const r = live.raf.slice(-61), d = [];
  for (let i = 1; i < r.length; i++) d.push(r[i] - r[i - 1]);
  return d.length < 3 ? 1000 / 60 : Math.max(4, Math.min(100, M.median(d)));
}
function showMode(mode) {
  const lit = mode === 'light';
  if (sceneCv) sceneCv.hidden = !lit;
  if (sandCv) sandCv.hidden = lit;
}
/** The light's frame into target, fenced: a throw switches the light off (logged) and Real sand carries on. */
function lightEncode(enc, target, pose, now, sandMoved) {
  if (!HW.fencedEncode(light, enc, target, pose, { now, sandMoved, slices: live.slices }, lightOff)) return false;
  live.slices = 1;                                         // (the first frame, behind the veil, may do a whole set; then one a frame at the full rate)
  return true;
}
function lightOff(e) {
  if (!live.lightOn) return;
  live.lightOn = false;
  fail('the light failed and was switched off; Real sand carries on: ' + String(e && e.message || e));
  showMode('sand');
}
function sceneTexture() {
  if (OFFSCREEN) return sceneOff;
  return sceneCtx.getCurrentTexture();
}

/* ---------------------------------------------------------------------------------------- *
 *  The frame loop (the sand lab's, at the full rate: 480 substeps a second, 8 a frame at 60)
 * ---------------------------------------------------------------------------------------- */
function frame(now, visible) {
  live.raf.push(now); if (live.raf.length > 240) live.raf.splice(0, live.raf.length - 240);
  if (!live.on || busy || !visible || !glass) { live.lastNow = 0; live.lastDrawn = 0; return; }
  const t0 = nowMs(), dt = live.lastNow ? Math.min((now - live.lastNow) / 1000, 0.25) : 1 / 60;
  live.lastNow = now;
  if (live.onFrame) live.onFrame(now, dt);
  if (busy || !live.on) return;
  paceValve(pace, t0);
  const T = displayMs(), hz = SET.hz;
  // the GPU is behind: skip a frame rather than queue more; the next frame drawn catches up, up to its cap (a slow device,
  // whose last frame took over 0.75 s: one frame in flight, not two, so that the queue never holds near the 3 s a browser allows)
  if (pace.inflight >= liveQueue() || solver.readbacks.every(r => r.pending)) {
    paceSkip(pace, t0); live.skips++;
    const cap = capFrame(), avail = live.acc + dt;
    live.acc = Math.min(avail, cap / hz);
    record({ t: now, skipped: true, dt, held: avail - live.acc });
    return;
  }
  paceFrame(pace, T);
  paceBudget(pace, { now: t0, need: Math.ceil(hz * T / 1000), top: SET.cap, last: live.lastSteps });
  const cap = capFrame(), avail = live.acc + dt;
  live.acc = Math.min(avail, cap / hz);
  const dropped = avail - live.acc;
  const steps = Math.min(cap, Math.floor((live.acc + 1e-9) * hz));
  live.acc -= steps / hz;
  // each substep's field: the Flip turns the glass, and the sand feels the turn
  const fields = [];
  for (let k = 0; k < Math.max(1, steps); k++) {
    let w = 0, al = 0;
    if (live.flip && k < steps) {
      const f = live.flip;
      f.t += 1 / hz;
      const a = M.flipAt(f.t / M.FLIP_S, f.from, f.to);
      live.theta = a.theta; w = a.w; al = a.alpha;
      if (f.t >= M.FLIP_S) { live.theta = f.to % (2 * Math.PI); live.flip = null; live.freshL = live.freshC = true; }
    }
    const fld = M.fieldFor(live.theta, w, al, Gg(), lam());
    if (live.simTime + k / hz < live.gateUntil) fld.gate = true;
    fields.push(fld);
  }
  live.simTime += steps / hz;
  const turning = live.flip ? Math.abs(M.flipAt(live.flip.t / M.FLIP_S, live.flip.from, live.flip.to).w) : 0;
  const pose = poseNow(turning, dt * 1000);
  live.kfHold = pose.kfHold;
  const useLight = live.mode === 'light' && live.lightOn;
  let target = null, two = false;
  if (useLight) { try { target = sceneTexture(); } catch (e) { lightOff(e); } }
  const draw = useLight && target, whole = live.slices === Infinity, ep = visEpoch;
  const tSub0 = nowMs();
  const p = solver.run(steps, setFor(hz), k => fields[Math.min(k, fields.length - 1)], enc => {
    const down = fields[fields.length - 1].gravity;
    if (draw) {
      grainsL.encode(enc, solver.count, lookLight(syncSand(), pose, down));
      if (live.submits === 1) lightEncode(enc, target, pose, now, steps > 0);
      else two = true;
    } else grainsC.encode(enc, solver.count, lookCanvas(pose, down));
  }, null);
  if (two && live.lightOn) {
    const e2 = device.createCommandEncoder({ label: 'light-test/light frame' });
    if (lightEncode(e2, target, pose, now, steps > 0)) device.queue.submit([e2.finish()]);
  }
  if (!draw && OFFSCREEN) grainsC.present();
  const seq = paceSubmit(pace, nowMs());
  live.lastSteps = steps;
  const since = live.lastDrawn ? (now - live.lastDrawn) / 1000 : dt;
  live.lastDrawn = now;
  const row = { t: now, skipped: false, dt, since, steps, sim: steps / hz, held: dropped, gpuHeld: dropped > 1e-6 && cap < SET.cap, mode: draw ? 'light' : 'sand', work: nowMs() - t0, gpuMs: null };
  record(row);
  device.queue.onSubmittedWorkDone().then(() => {
    const ms = nowMs() - tSub0;
    row.gpuMs = ms;
    // (a frame whose page was hidden before it was done says nothing of the GPU: a locked screen holds its answer back)
    if (ep === visEpoch && !document.hidden) liveSeen(ms, row.mode === 'light', whole);
    if (!live.firstDone) { live.firstDone = true; firstFrame(ms); }
    paceDone(pace, seq, steps, ms, T);
  }, () => { paceDone(pace, seq, 0, 0, T); });
  // (a lost device's readback rejects a moment before the loss is told: that is the loss, said as such, not a failed readback)
  if (p) p.then(t => { if (t) live.tally = t; }, e => lostNow().then(lost => { if (!lost && !live.readbackErr) { live.readbackErr = String(e && e.message || e); fail('a readback failed: ' + live.readbackErr); } }));
}
/**
 * The live loop's guard (measure.mjs liveGuard), from the last drawn frame's GPU time: live.gpuLast { ms, light, whole }.
 * A software adapter (which the app refuses) is slow by nature and no phone's: it is left alone, unless ?quick=1 pretends.
 */
function guardNow() {
  const g = live.gpuLast, fake = pretend && Number.isFinite(pretend.liveMs);
  if (!g || (gpu && gpu.info.fallback && !fake)) return { queue: QUEUE_DEFAULT, off: false };
  return M.liveGuard(g.ms, { light: g.light, whole: g.whole, usual: QUEUE_DEFAULT });
}
/** How many times the page was hidden or shown: a frame's GPU time counts for the guard only when none came before it was done. */
let visEpoch = 0;
/** The frames that may be in flight now: two, or one after a slow frame. */
function liveQueue() { return guardNow().queue; }
/** A drawn frame's GPU time is known (ms, submit to done): kept for the guard, which switches the light off when a frame with it was too slow. */
function liveSeen(ms, lit, whole) {
  const said = pretend && Number.isFinite(pretend.liveMs) ? pretend.liveMs : ms;
  live.gpuLast = { ms: said, light: lit, whole };
  if (lit) { live.lightMs.push(said); if (live.lightMs.length > 30) live.lightMs.shift(); }
  if (live.lightOn && guardNow().off) {
    live.lightOn = false;
    fail(M.lightSlowSays(said));
    showMode('sand');
  }
}
/**
 * A live frame with the light, ms on the GPU (the median of the last ones drawn), or NaN: none drawn yet, or a software adapter
 * (left alone, as in guardNow: its frames take seconds and say nothing of a phone).
 */
function liveLightMs() {
  const fake = pretend && Number.isFinite(pretend.liveMs);
  return live.lightMs.length && !(gpu && gpu.info.fallback && !fake) ? M.median(live.lightMs) : NaN;
}
/** The sections need the page started: else they say so instead of failing on what is missing. */
function need() { if (!live.started) throw new Error('the page did not start' + (R.errors.length ? ': ' + R.errors[R.errors.length - 1] : '')); }
function capFrame() { return Number.isFinite(pace.budget) ? Math.max(1, Math.min(SET.cap, pace.budget)) : SET.cap; }
function record(row) {
  live.frames.push(row);
  while (live.frames.length && row.t - live.frames[0].t > 4000) live.frames.shift();
  if (live.sink) live.sink(row);
}
/** The live loop stopped, with nothing of it left in flight (the bursts' rule: nothing else on the GPU). */
async function pauseLive() {
  busy = true;
  if (afterFirst) await afterFirst;
  for (let i = 0; i < 200 && (pace.inflight > 0 || (solver && solver.readbacks.some(r => r.pending))); i++) { await device.queue.onSubmittedWorkDone(); await sleep(5); }
  await device.queue.onSubmittedWorkDone();
}
function resumeLive() { busy = false; live.lastNow = 0; live.lastDrawn = 0; paceReset(pace); }

/* ---------------------------------------------------------------------------------------- *
 *  0 and 1: the start, this device
 * ---------------------------------------------------------------------------------------- */
function staticFacts() {
  const ua = navigator.userAgent, standalone = HOME;
  Object.assign(R.meta, { light: LIGHT_BUILD, lightKind: LIGHT_KIND, sand: BUILD, sandExpected: BUILD_EXPECTED, sandLight: sandLightSays(), ua, standalone, where: M.whereOpened({ standalone, ua, ios: IOS }),
    quick: QUICK, when: new Date().toISOString() });
  Object.assign(R.device, { gpu: !!navigator.gpu, hdrMedia: matchMedia('(dynamic-range: high)').matches, p3: matchMedia('(color-gamut: p3)').matches,
    dpr: window.devicePixelRatio || 1, screen: { w: screen.width, h: screen.height }, viewport: { w: window.innerWidth, h: window.innerHeight } });
  R.crash.lastRun = null;            // (judged at the start: judgeLastRun)
  R.crash.lost = 'none';
  // are the page's files of one build? (index.html's stamp and test.css's against the scripts': a reload soon after a new version can mix them)
  let html = '', css = '';
  try { html = (document.querySelector('meta[name="light-test-build"]') || {}).content || ''; css = getComputedStyle(document.documentElement).getPropertyValue('--page-build').trim().replace(/^["']|["']$/g, ''); } catch (e) { /* (said below) */ }
  const files = M.filesSay({ html, css, page: M.PAGE_BUILD, scripts: { 'test.mjs': PAGE_BUILD, 'test-gpu.mjs': G.PAGE_BUILD, 'host-web.mjs': HW.PAGE_BUILD }, light: LIGHT_BUILD, sand: BUILD, sandExpected: BUILD_EXPECTED, home: HOME });
  R.meta.files = files.one ? 'one build' : `a mix of old and new files (${files.detail})`;
  say('mix', files.one ? '' : files.says);
}
/** Every section's button says why it cannot measure (the page did not start, or the graphics stopped), and taking it goes to Copy results. */
function blockSections(says) {
  document.body.classList.add('blocked');
  for (const id of SECTION_BUTTONS) { const b = $(id); if (b) { b.textContent = says; b.classList.add('quiet'); b.disabled = false; } }
}
/**
 * The buttons say "Starting..." and cannot be tapped until the page's scripts run (index.html); Copy results then can (a page
 * that does not start is copied), the sections' buttons once the glass shows (start: true), as their labels say.
 */
function buttonsReady(start) {
  // (after the graphics stopped by themselves a moment ago, the sections' buttons wait, and say so: coolTick)
  const wait = start ? cooling() : 0;
  for (const id of start ? SECTION_BUTTONS : ['b-copy-top', 'b-copy']) {
    const b = $(id);
    if (b && b.dataset.label && !cannot()) { b.textContent = wait ? M.coolSays(wait) : b.dataset.label; b.disabled = !!wait; }
  }
}
/**
 * The wait after the graphics stopped by themselves at an earlier open (measure.mjs lastLossAt, COOL_MS): a browser that sees
 * its graphics stop three times within half a minute closes every page, so the next open's measures wait a minute. The
 * sections' buttons count the seconds down and cannot be tapped meanwhile; Copy results can.
 */
function coolStart() {
  const now = Date.now(), left = M.coolLeft(M.lastLossAt(keptList(), now), now, COOL_MS);
  if (!left) return;
  coolUntil = now + left;
  log(`the graphics stopped by themselves ${Math.round((COOL_MS - left) / 1000)} s ago, at an earlier open: the measures wait ${Math.ceil(left / 1000)} s`);
  const tick = () => { if (live.started) buttonsReady(true); if (cooling()) setTimeout(tick, 250); };
  tick();
}
const SECTION_BUTTONS = ['b-quick', 'b-loss', 'b-rhythm', 'b-costs', 'b-long', 'b-probe'];
/**
 * Why the sections cannot measure now, in the page's words, or null: the graphics stopped, the page did not start, or the
 * graphics did not come back; an earlier open's results shown and not yet copied are to be sent first; from the Home Screen
 * the page is closed and opened again (it has no reload).
 */
function cannot() {
  const o = { offer: offers.some(x => !x.copied), home: HOME };
  return gone ? M.stoppedSays({ at: gone.atSays, ...o }) : blocked === 'rebuild' ? M.notBackSays(o) : blocked ? M.notStartedSays(o) : null;
}
/** The page cannot measure: every section's button, and (the graphics stopped, or did not come back) #status and the bar, say so as it now stands. */
function sayCannot() {
  const says = cannot();
  if (!says) return;
  blockSections(says);
  if (gone || blocked === 'rebuild') say('status', says);
  if (gone) {
    say('busy-text', says);
    document.body.classList.add('stopped');
    document.documentElement.style.setProperty('--bar-h', Math.ceil($('busy').getBoundingClientRect().height + 10) + 'px');
  }
}
function noGPU(e, why) {
  const nt = $('notice');
  nt.innerHTML = '';
  const h = document.createElement('h2'); h.textContent = 'This test needs WebGPU';
  const p1 = document.createElement('p'); p1.textContent = 'On an iPhone that means iOS 26 or later, in Safari. To see your version: Settings, General, About.';
  const p2 = document.createElement('p'); p2.textContent = 'On a computer, a current Chrome, Edge or Safari will do. Copy results still says what this device is.';
  const p3 = document.createElement('p'); p3.className = 'small'; p3.textContent = why + ': ' + String(e && e.message || e);
  nt.append(h, p1, p2, p3);
  nt.hidden = false;
}
/** Which of the app's reasons would stop Real sand here (plan B.8 Brief B 1: "the PC's answer"), in the app's order. */
function realWhy(checks) {
  const first = checks.find(c => !c.ok);
  R.device.realWhy = first ? { stops: true, code: first.code, says: REAL_WHY[first.code] + (first.detail ? ` (${first.detail})` : ''), checks } : { stops: false, code: 'none', says: 'Real sand would run here', checks };
}

async function boot() {
  staticFacts();
  bindUI();
  stamp = M.stampOf(M.PAGE_BUILD, LIGHT_BUILD, BUILD);
  const sk = M.startKind(store.get(STORE), stamp);
  Object.assign(R.start, { kind: sk.kind, opens: sk.opens });
  // what earlier opens of this build measured and kept: offered at the top, each with its time, apart from this open's numbers
  offers = M.offersOf(keptList(), stamp, R.meta.when).map(o => ({ ...o, copied: null }));
  showOffers();
  if (offers.length) log('results kept from earlier opens are offered: ' + offers.map(o => o.says).join(' '));
  coolStart();
  // (a long run of an earlier open that did not end: said once, and this open keeps the line, so the next open offers it)
  runJudged = judgeLastRun().catch(e => { R.crash.lastRun = 'none'; fail('the last run\'s record: ' + String(e && e.message || e)); });
  listenTabs();
  showBuild();
  const checks = [{ code: 'nogpu', ok: !!navigator.gpu }];
  if (!navigator.gpu) {
    realWhy(checks);
    for (const k of Object.keys(R.device)) if (R.device[k] === null) R.device[k] = 'n/a: no WebGPU';
    noGPU(new Error('navigator.gpu is missing'), 'No WebGPU');
    blocked = 'start'; sayCannot();
    render();
    runJudged.then(() => { render(); readyResolve(snapshot()); });
    return;
  }
  try {
    gpu = await G.openDevice();
  } catch (e) {
    const code = e && e.code || 'device';
    checks.push({ code: 'noadapter', ok: code !== 'noadapter' }, ...(code === 'device' ? [{ code: 'device', ok: false, detail: String(e && e.message || e) }] : []));
    realWhy(checks);
    R.device.deviceError = e && e.deviceError || String(e && e.message || e);
    noGPU(e, code === 'noadapter' ? 'No adapter' : 'No device');
    blocked = 'start'; sayCannot();
    render();
    readyReject(e);
    return;
  }
  device = gpu.device; format = navigator.gpu.getPreferredCanvasFormat();
  listenErrors(device);
  Object.assign(R.start, { adapterMs: gpu.adapterMs, deviceMs: gpu.deviceMs });
  Object.assign(R.device, { adapter: gpu.info, fallback: gpu.info.fallback, features: gpu.features, limits: gpu.limits, format, deviceError: gpu.deviceError, granted: gpu.granted });
  checks.push({ code: 'noadapter', ok: true }, { code: 'fallback', ok: !gpu.info.fallback, detail: gpu.info.fallback ? 'a fallback adapter (the app refuses one)' : '' }, { code: 'device', ok: true });
  log(`device: ${n(gpu.adapterMs, 0)} ms to the adapter, ${n(gpu.deviceMs, 0)} to the device; features ${gpu.granted.join(', ') || 'none'}`);
  device.lost.then(info => onLost(info));
  G.timePipelines(device, pipeLog, desc => groupOf(desc));
  try {
    makeCanvases();
    lib = new ShaderLibrary(new URL('../../realsand/shaders/', import.meta.url));
    // Real sand's pipelines and the light's start set, made side by side as the app will make them
    let tSand = 0, tLight = 0;
    const t0 = nowMs();
    const sandP = (async () => {
      const s = await Solver.create(device, lib);
      grainsC = OFFSCREEN ? new GrainRenderer(device, sandCv, { offscreen: true }) : new GrainRenderer(device, sandCv);
      grainsL = new GrainRenderer(device, sandCanvas, { offscreen: true });
      await grainsC.init(s.shaders);
      tSand = nowMs() - t0;
      return s;
    })().catch(e => { checks.push({ code: /Could not load|fetch|HTTP/i.test(String(e && e.message || e)) ? 'load' : 'compile', ok: false, detail: String(e && e.message || e) }); throw e; });
    const lightP = (async () => {
      // (the start set: its composite at the live optics; their env and caustics after the first frame, B.2 "Start")
      const l = await createLight({ device, format, features: gpu.granted, onError: s => fail(s), quality: LIVE_QUALITY });
      tLight = nowMs() - t0;
      return l;
    })();
    [solver, light] = await Promise.all([sandP, lightP]);
    checks.push({ code: 'load', ok: true }, { code: 'compile', ok: true });
    // the grains into the light's sand layer: GrainRenderer in its format
    await light.setScene(SCENE);
    light.setLights(SUN, MOON, 0);
    light.setInputs({ edge: EDGE, alpha: { glass: 1, sand: 1, spill: 1, shadow: 1 }, sandTurned: false });
    layout();
    glass = glassFor(prefs.shape, prefs.grain);
    layout();
    await light.setGlass(glass.geo, P.profile);
    await light.setSize(sizeNow());
    grainsL.format = light.sandTarget().format;
    await grainsL.init(solver.shaders);                     // (Real sand's grains in the sand layer's format: counted with Real sand's)
    pipeGroup = 'page';
    Object.assign(R.start, { sandPipelinesMs: tSand, lightPipelinesMs: tLight, pipelines: pipeLog.filter(x => x.group === 'sand' || x.group === 'light').map(x => ({ label: x.label, kind: x.kind, ms: x.ms, group: x.group })) });
    // the app's self-test, on this glass
    const sg = glass.g, maxP = Math.ceil(glass.points * 1.05) + 1024;
    solver.configure(sg, maxP, Math.max(72, M.SUBSTEP_BURST.big));
    const st = await selfTest();
    checks.push({ code: 'selftest', ok: st.ok, detail: st.ok ? '' : st.detail });
    realWhy(checks);
    await useGlass(prefs.shape, prefs.grain);
    // the smooth bake, whole (plan B.8 Brief B 0), on its own
    R.start.bakeMs = await G.timeSubmit(device, enc => light.bench(enc, null, 'bake', { pose: poseNow() }), 'light-test/bake');
    log(`started: Real sand's pipelines ${n(tSand, 0)} ms, the light's ${n(tLight, 0)} ms; the bake ${n(R.start.bakeMs, 2)} ms; ${glass.points} points`);
    showMode('light');
    live.on = true; live.started = true;
    buttonsReady(true);
    HW.frames(frame);
  } catch (e) {
    console.error(e);
    realWhy(checks);
    fail('could not start: ' + String(e && e.message || e));
    say('status', 'Could not start: ' + String(e && e.message || e) + ' (Copy results has the details)');
    blocked = 'start'; sayCannot();
    render();
    readyReject(e);
  }
}
function firstFrame(gpuMs) {
  const at = nowMs();
  // (set at once: a measure begun now waits for it; a lost device's frame is "done" at once, so the loss is waited for a moment)
  afterFirst = (async () => {
    if (await lostNow()) { R.start.firstFrameMs = DROPPED; render(); return; }
    R.start.firstFrameMs = at;
    log(`the first frame done ${n(R.start.firstFrameMs, 0)} ms after the page began (${n(gpuMs, 1)} ms on the GPU)`);
    const next = M.withStart(M.startKind(store.get(STORE), M.stampOf(M.PAGE_BUILD, LIGHT_BUILD, BUILD)).next, R.start.kind, R.start.firstFrameMs, new Date().toISOString());
    next.opens = R.start.opens;
    store.set(STORE, next);
    R.start.history = next.history;
    render();
    // the rest of the live optics, the env and the caustics, made now (B.2, "Start"); their pipelines join the start's, marked so
    const n0 = pipeLog.length, t0 = nowMs();
    try {
      await light.setQuality(LIVE_QUALITY);
      R.start.pipelines.push(...pipeLog.slice(n0).filter(x => x.group === 'light').map(x => ({ label: x.label, kind: x.kind, ms: x.ms, group: x.group, after: 'the first frame' })));
      log(`the live optics' env and caustics made in ${n(nowMs() - t0, 0)} ms after the first frame`);
    } catch (e) { fail('the live optics after the first frame: ' + String(e && e.message || e)); }
  })();
  Promise.all([afterFirst, runJudged]).then(() => { render(); readyResolve(snapshot()); });
}
/* ---- the long run's record: a run cut short is said at the next open ---- */
/** This open's long run record's key (localStorage), and the name of the Web Lock its run holds while it is under way. */
const runKey = () => M.RUN_PREFIX + R.meta.when;
/** Settles once the last run's record has been judged (judgeLastRun): ready waits for it. */
let runJudged = Promise.resolve();
/** The names of the Web Locks held now in this site's pages (a run under way holds one named as its record), or none known. */
async function locksHeld() {
  try { return new Set(((await navigator.locks.query()).held || []).map(l => l.name)); } catch (e) { return new Set(); }
}
/** A lock still seen held a moment after its page went (closed, or reloaded): a record whose lock is held is asked again after this. */
const RUN_LOCK_GRACE_MS = 1500;
/**
 * The last long run that did not end, from an earlier open (its record kept, its page gone: the app closed, or reloaded by the
 * system, during the run): R.crash.lastRun, its line at the top, and R7. Its record is removed (the line is said once: this open
 * keeps it in its results, which the next open offers). Another tab's run under way holds its lock and is left alone.
 */
async function judgeLastRun() {
  const list = store.keys(M.RUN_PREFIX).map(key => ({ key, rec: store.get(key) }));
  let held = list.length ? await locksHeld() : new Set();
  if (list.some(x => held.has(x.key))) { await sleep(RUN_LOCK_GRACE_MS); held = await locksHeld(); }
  const { cut, last } = M.runsCut(list, held, runKey());
  for (const k of cut) store.del(k);
  R.crash.lastRun = last;
  if (last !== 'none') { log(`the last run did not end: it stopped at minute ${last.minute} (${last.phase}, ${last.segment})`); saveResults(); }
  render();
}
/** The run's record, whole (where it is now), under this open's key. */
function writeRun(run) {
  store.set(runKey(), { minute: runMinute(run), phase: run.phase, segment: run.seg ? run.seg.kind : null, startedAt: run.startedAt });
}
/**
 * A second tab of this page open at the same time (a BroadcastChannel): each says so, since their measures would share the GPU
 * (their results are kept apart). A tab that goes says so too.
 */
function listenTabs() {
  let bc = null;
  try { bc = new BroadcastChannel('hourglass-light'); } catch (e) { return; }
  const me = R.meta.when + ' ' + Math.random().toString(36).slice(2, 8), others = new Set();
  const show = () => say('tabs', others.size ? 'This page is also open in another tab: close one.' : '');
  bc.onmessage = e => {
    const m = e.data || {};
    if (!m.id || m.id === me) return;
    if (m.kind === 'bye') others.delete(m.id);
    else {
      if (!others.has(m.id)) log('another tab of this page is open');
      others.add(m.id);
      if (m.kind === 'hello') bc.postMessage({ kind: 'here', id: me });
    }
    show();
  };
  const hello = () => { try { bc.postMessage({ kind: 'hello', id: me }); } catch (e) { /* (closed) */ } };
  hello();
  addEventListener('pagehide', () => { try { bc.postMessage({ kind: 'bye', id: me }); } catch (e) { /* (closed) */ } });
  addEventListener('pageshow', e => { if (e.persisted) { others.clear(); show(); hello(); } });
}
function showBuild() {
  const same = BUILD === BUILD_EXPECTED;
  say('build', `Real sand build ${BUILD}` + (same ? '' : ` (this page was written for build ${BUILD_EXPECTED})`) +
    `; the light: the ${LIGHT_KIND} (${LIGHT_BUILD}); page ${M.PAGE_BUILD}` + (QUICK ? '; quick' : ''));
  say('where', M.whereSays({ where: R.meta.where, ios: IOS }));
  say('guide', M.guideSays({ where: R.meta.where, ios: IOS }));
  const c = R.crash.lastRun;
  say('crash', c && c !== 'none' ? `The last run stopped at minute ${c.minute} (${c.phase}, ${c.segment}): it did not end by itself or by Stop.` : '');
}

/** Lost: our own (the button) or not. */
function onLost(info) {
  log(`device lost: ${info.reason}: ${info.message}`);
  live.on = false;
  if (lossRun && lossRun.armed) { lossRun.lostAt = nowMs(); lossRun.resolve(); return; }
  // lost by itself (on an iPhone, the GPU out of memory, or its process ended): what runs ends now, what was measured
  // is kept and saved, and the page says what to do. Nothing awaits the GPU on this way: a lost device's promises may
  // never settle.
  if (gone) return;
  const run = longRun, at = run ? `at minute ${runMinute(run)}` : section ? `during ${section}` : '';
  // the measure under way is dropped: in the long run its segment and minute (and a burst), else the one in flight
  const dropped = run ? runDropped(run) : inFlight ? inFlight.what : 'none';
  gone = { at: new Date().toISOString(), during: run ? `in the long run, ${at} (${run.phase === 'heaviest' ? 'the heaviest glass' : 'your glass'})` : section ? at : 'at rest',
    reason: String(info.reason || 'unknown'), message: String(info.message || '').replace(/\s+/g, ' ').slice(0, 160), dropped, atSays: at ? ' ' + at : '' };
  R.crash.lost = { at: gone.at, during: gone.during, reason: gone.reason, message: gone.message, dropped };
  if (!run && inFlight) inFlight.failed(DROPPED);
  fail('the device was lost by itself: ' + gone.reason + (gone.message ? ': ' + gone.message : ''));
  stopNow = true;
  if (run) runLost(run);
  goneResolve();
  if (keptResolve) keptResolve('n/a: the graphics stopped by themselves first');
  quickOn = false;
  measuring(false);                 // the sections back (Copy results), the bar kept with what happened and what to do
  sayCannot();
  toTop();
  render();
}
/**
 * The top section in view: the buttons the page's words name when it cannot measure (Copy results, and an earlier open's Copy)
 * are there, on the first screen, whichever section was in view.
 */
function toTop() { const s = $('s-top'); if (s) s.scrollIntoView(); }

/* ---- 0: lose the device ---- */
let lossRun = null;
/** The rebuild after Lose the device ended by the new device lost by itself (its loss is said as any other). */
const LOST_TOO = new Error('the new device was lost too');
async function runLoss(o = {}) {
  need();
  if (busy || lossRun) return;
  // the bar from the tap to the new device's first frame, with the sections hidden: nothing else starts meanwhile, and Copy
  // results waits for the rebuild's times (no Stop: the device goes on purpose and the page brings it back by itself)
  section = 'Lose the device';
  measuring(true, 'Lose the device: the graphics stop on purpose.', { stop: false });
  await untilGone(pauseLive());
  if (gone) return;
  lossRun = { armed: true };
  const lost = new Promise(r => { lossRun.resolve = r; });
  const t0 = nowMs();
  device.destroy();
  await lost;
  lossRun.armed = false;                      // (from here a loss is the new device's own: lost by itself)
  // does the last frame stay on screen? the owner judges; the page also looks (a WebGPU canvas drawn into a 2-D one)
  R.loss.probe = probeCanvasKept();
  const answer = o.answer || await askKept();
  R.loss.kept = answer;
  say('busy-text', 'Lose the device: starting everything again.');
  const parts = {};
  const tr = nowMs();
  // the rebuild is a measure: the new device lost by itself during it drops it (never "rebuilt in" a time it did not take)
  const drop = t => { R.loss.rebuildMs = t; R.loss.parts = t; };
  const mine = inFlight = { what: 'the rebuild after Lose the device', failed: drop };
  const step = async p => { const v = await untilGone(p); if (gone) throw LOST_TOO; return v; };
  try {
    let t = nowMs();
    gpu = await step(G.openDevice()); device = gpu.device; parts.device = nowMs() - t;
    device.lost.then(info => onLost(info));
    listenErrors(device);
    G.timePipelines(device, pipeLog, desc => groupOf(desc));
    t = nowMs();
    pipeGroup = 'rebuild';
    solver = await step(Solver.create(device, lib));
    makeCanvases();
    grainsC = OFFSCREEN ? new GrainRenderer(device, sandCv, { offscreen: true }) : new GrainRenderer(device, sandCv);
    grainsL = new GrainRenderer(device, sandCanvas, { offscreen: true });
    await step(grainsC.init(solver.shaders));
    parts.sand = nowMs() - t;
    t = nowMs();
    await step(light.rebuild(device));
    grainsL.tex = null;
    grainsL.format = light.sandTarget().format;
    await step(grainsL.init(solver.shaders));
    parts.light = nowMs() - t;
    t = nowMs();
    await step(useGlass(glass.shape, glass.grain));
    layout();
    live.firstDone = true;
    live.slices = Infinity;
    if (gone) throw LOST_TOO;
    resumeLive();
    showMode('light');
    live.on = true;
    await step(new Promise(r => { const was = live.sink; live.sink = row => { if (!row.skipped) { live.sink = was; r(); } }; }));
    await step(device.queue.onSubmittedWorkDone());
    if (await lostNow()) throw LOST_TOO;      // (a lost device's frame is "done" at once: the loss is told a moment after)
    parts.firstFrame = nowMs() - t;
    if (inFlight === mine) inFlight = null;
    R.loss.rebuildMs = nowMs() - tr;
    R.loss.parts = parts;
    log(`lost the device on purpose and rebuilt in ${n(R.loss.rebuildMs, 0)} ms (${Object.entries(parts).map(([k, v]) => k + ' ' + n(v, 0)).join(', ')}); ${n(tr - t0, 0)} ms waiting for the answer`);
    // section 5's patches and canvases were the lost device's: made again on this one, now if it is on screen, else when it comes
    if (hdr) { hdr.on = false; hdr = null; }
    if (s5Shown) startHDR();
  } catch (e) {
    if (inFlight === mine) inFlight = null;
    if (e === LOST_TOO || gone) { drop(DROPPED); log('the new device was lost too, during the rebuild'); }
    else {
      // (its fields say so: section 0's row, the summary and section 7 say the rebuild failed, and why, never "rebuilt in - ms")
      const why = String(e && e.message || e).replace(/\s+/g, ' ').slice(0, 120);
      drop('n/a: the rebuild failed: ' + why);
      fail('the rebuild failed: ' + why);
      blocked = 'rebuild'; sayCannot();
    }
  }
  lossRun = null;
  section = null;
  measuring(false);
  if (blocked === 'rebuild') toTop();
  render();
}
function probeCanvasKept() {
  if (OFFSCREEN || !sceneCv) return 'n/a: offscreen';
  try {
    const c = document.createElement('canvas'); c.width = 32; c.height = 64;
    const x = c.getContext('2d'); x.drawImage(sceneCv, 0, 0, 32, 64);
    const d = x.getImageData(0, 0, 32, 64).data;
    let s = 0; for (let i = 0; i < d.length; i += 4) s += d[i] + d[i + 1] + d[i + 2];
    return s / (32 * 64 * 3) > 8 ? 'kept' : 'blank';
  } catch (e) { return 'n/a: ' + String(e && e.message || e).slice(0, 60); }
}
let keptResolve = null;
/** The question over the hidden sections (the bar out of its way meanwhile); Lose the device's bar comes back with the answer. */
function askKept() {
  $('busy').hidden = true;
  $('question').hidden = false;
  return new Promise(r => { keptResolve = v => { $('question').hidden = true; $('busy').hidden = false; keptResolve = null; r(v); }; });
}

/* ---------------------------------------------------------------------------------------- *
 *  2: the rhythm
 * ---------------------------------------------------------------------------------------- */
async function runRhythm(seconds = QUICK ? 1 : 10) {
  if (cannot()) return;
  const held = live.started && !gone;          // (the display's frames need no GPU; the live loop is held while they are counted)
  if (held) await untilGone(pauseLive());
  section = 'Rhythm';
  measuring(true, `Rhythm: ${seconds} s at rest`);
  const drop = t => { for (const k of Object.keys(R.rhythm)) R.rhythm[k] = t; };
  const mine = inFlight = { what: 'the rhythm', failed: drop };
  await sleep(300);
  const stamps = [];
  await new Promise(r => {
    const t0 = nowMs();
    const tick = t => { stamps.push(t); if (nowMs() - t0 < seconds * 1000 && !stopNow) requestAnimationFrame(tick); else r(); };
    requestAnimationFrame(tick);
  });
  const c = M.cadence(M.intervalsOf(stamps.slice(5)));
  // (the graphics stopped by themselves during it: the frames' rhythm then is dropped, never kept)
  if (await lostNow()) drop(DROPPED);
  else { Object.assign(R.rhythm, c); log(`rhythm at rest: ${n(c.median, 2)} ms (p95 ${n(c.p95, 2)}), ${c.kind}`); }
  if (inFlight === mine) inFlight = null;
  section = null;
  measuring(false);
  if (held && !gone) resumeLive();
  render();
  return c;
}

/* ---------------------------------------------------------------------------------------- *
 *  3: the costs
 * ---------------------------------------------------------------------------------------- */
/** What the bar adds during Costs once a burst was made smaller here: the section then takes longer than its button says. */
const SLOW_COSTS = '. This device is slow: Costs takes about 3 minutes here.';
/** Section 3 ended by Stop, or by the device lost by itself. */
const STOPPED = new Error('stopped');
async function runCosts() {
  need();
  await untilGone(pauseLive());
  if (gone) return;
  section = 'Costs';
  measuring(true, 'Costs: put the phone down; about a minute');
  const quickSizes = QUICK && !(pretend && pretend.full);
  const B = quickSizes ? { small: 1, big: 3, rounds: 2 } : M.BURST;
  const pose = poseNow(), f16 = gpu.granted.includes('shader-f16'), ts = gpu.granted.includes('timestamp-query');
  const was = LIVE_QUALITY, mpx = t => t.w * t.h / 1e6;
  let targets = null, snap = null;
  /**
   * Each measure on its own: run() gives its value and put(value) writes it; one that fails says so in its place (failed:
   * 'n/a: ...') and the rest go on (WebKit's first run of the f16 composite, a timestamp readback). One under way when the
   * graphics stop by themselves is dropped (DROPPED in its place), never a number made on the lost device: a lost device's
   * last submits are "done" at once, so the loss is waited for a moment after each measure. Stop, or the graphics stopped,
   * end them all (STOPPED). measure: false for a step that is not one (nothing of it is dropped).
   */
  const attempt = async (what, run, put, failed, measure = true) => {
    if (stopNow || gone) throw STOPPED;
    const mine = measure ? (inFlight = { what, failed }) : null;
    let v, err = null;
    try { v = await untilGone(run()); } catch (e) { err = e; }
    const lost = await lostNow();
    if (mine && inFlight === mine) inFlight = null;
    if (lost) { failed(DROPPED); throw STOPPED; }
    if (err === STOPPED) throw STOPPED;
    if (err) {
      const t = 'n/a: ' + String(err && err.message || err).replace(/\s+/g, ' ').slice(0, 120);
      if (isSlow(err)) log(`costs, ${what}: ${t.slice(5)}`); else fail(`costs, ${what}: ${t.slice(5)}`);
      failed(t);
      return;
    }
    put(v);
  };
  /** The bar's text for the measure under way (a burst made smaller here says so after it), and whether any was: Costs then takes longer. */
  let bar = '', slowHere = false;
  const LIM = limits();
  const barSay = text => { bar = text; say('busy-text', text + (slowHere ? SLOW_COSTS : '')); };
  /** A measure's sizes are known (before its bursts): made smaller here, the bar says so after its text, and that Costs takes longer. */
  const planSeen = (plan, unitMs) => {
    if (!plan.reduced) return;
    if (!slowHere) { slowHere = true; log('costs: the bursts are made smaller here (a unit took ' + n(unitMs, 0) + ' ms)'); }
    say('busy-text', bar + M.slowSays(plan) + SLOW_COSTS);
  };
  /** A target's share of 3x's pixels (?quick=1's pretended device is slower by the pixels). */
  const share = t => (targets ? (t.w * t.h) / (targets[3].w * targets[3].h) : 1);
  /** job in bursts sized to this device (safeBurst): the row's { ms, fixed, small, big, rounds, by, reduced } and its unit's time. */
  const one = async (label, job, tg, opts = {}) => {
    const r = await safeBurst(B, (enc, i) => light.bench(enc, tg.tex, job, { pose, uniforms: i === 0, k: i, ...opts }), 'light-test/' + label, { weight: share(tg), onPlan: planSeen });
    return { ...M.burstRow(r), unitMs: r.unitMs };
  };
  /** A row's fields from a measure (its number, and how it was measured); one that failed or was dropped keeps its 'n/a: ...' alone. */
  const kept = b => { const { unitMs, ...row } = b; return row; };
  const bare = (row, t) => { row.ms = t; for (const k of M.PLAN_FIELDS) delete row[k]; };
  /** The composite at 3x, step 2's optics, f32: one unit's time here (ms), once known; over UNIT_MAX_MS, nothing more is submitted at 3x. */
  let unit3 = NaN;
  /** That time, or, while it is not known (its row failed otherwise), a live frame's with the light, which holds one such composite. */
  const unitAt3 = () => (Number.isFinite(unit3) ? unit3 : liveLightMs());
  try {
    // the targets at 3x and 2x of the window, within the device's largest texture (used: the scale each has)
    targets = { 3: burstTarget(3, 'light-test/3x'), 2: burstTarget(2, 'light-test/2x') };
    // the composite at 3x and 2x, f32 and f16, step 2's and step 3's optics (a row is added when it is measured: a Stop before
    // it leaves none, never one without its number)
    const rows = R.costs.composite = [];
    for (const scale of [3, 2]) for (const precision of f16 ? ['f32', 'f16'] : ['f32']) for (const optics of ['step2', 'step3']) {
      if (stopNow || gone) throw STOPPED;
      const tg = targets[scale], row = { scale, used: tg.used, precision, optics, ms: null, mpx: mpx(tg) };
      rows.push(row);
      barSay(`Costs: the composite at ${scale}x, ${precision}, ${optics}`);
      const first = scale === 3 && precision === 'f32' && optics === 'step2';
      await attempt(`the composite at ${scale}x, ${precision}, ${optics}`, async () => {
        await light.setQuality({ optics, precision });
        if (scale === 3) {
          // one unit on the 2x target first: where its time, times the pixels, says a 3x unit would be too slow, none is submitted
          // (a first unit can be slow by its first use alone: it is timed again before it is believed)
          const t2 = targets[2], at2 = () => timeUnits(enc => light.bench(enc, t2.tex, 'composite', { pose, uniforms: true, k: 0 }), 1, 'light-test/composite', share(t2));
          let u2 = await at2();
          if (u2 * (mpx(tg) / mpx(t2)) > LIM.unitMax && u2 <= LIM.unitMax) u2 = Math.min(u2, await at2());
          const would = u2 * (mpx(tg) / mpx(t2));
          if (would > LIM.unitMax) { if (first) unit3 = would; throw tooSlow(would, true); }
        }
        const b = await one('composite', 'composite', tg);
        if (first) unit3 = b.unitMs;
        return b;
      }, b => Object.assign(row, kept(b)), t => bare(row, t));
    }
    if (!f16) rows.push({ scale: 3, used: targets[3].used, precision: 'f16', optics: 'step2', ms: 'n/a: no shader-f16', mpx: mpx(targets[3]) });
    await attempt('the live optics again', () => light.setQuality(was), () => {}, () => {}, false);
    barSay('Costs: a bake slice, a caustic slice, the shadow map');
    for (const [key, job] of [['bakeSlice', 'bake-slice'], ['causticSlice', 'caustic-slice'], ['shadow', 'shadow']]) {
      await attempt(job, () => one(job, job, targets[3]), b => { R.costs[key] = kept(b); }, t => { R.costs[key] = { ms: t }; });
    }
    // Real sand's substep on this glass, as the sand lab times it (the sand put back after)
    barSay('Costs: Real sand\'s substep');
    const SB = quickSizes ? { small: 4, big: 12, rounds: 2 } : M.SUBSTEP_BURST;
    const f = M.fieldFor(live.theta, 0, 0, Gg(), lam()), set = setFor(SET.hz);
    /** A run that took over twice the budget ends its measure: nothing as slow is submitted again. */
    const within = (t, k) => { if (t > 2 * LIM.budget) throw tooSlow(t, false, `a burst of ${k}`); return t; };
    await attempt('Real sand\'s substep', async () => {
      snap = { data: await solver.readParticles(), n: solver.count };
      const timeRun = async steps => {
        const t0 = nowMs(); solver.run(steps, set, () => f, null, SHUT()); await device.queue.onSubmittedWorkDone();
        if (QUICK) timedLog.push({ label: 'light-test/substep', units: steps });
        return pretended('light-test/substep', steps) ?? nowMs() - t0;
      };
      // 4 substeps alone first: a quarter of their time is a substep's, at most (a submit's fixed part is in it)
      const t4 = await timeRun(4);
      if (t4 > LIM.unitMax) throw tooSlow(t4, false, '4 substeps');
      const plan = M.burstPlan(t4 / 4, SB, LIM.budget);
      planSeen(plan, t4 / 4);
      if (plan.by === 'single frames') return { ms: M.median([await timeRun(1), await timeRun(1), await timeRun(1)]), ...M.planOf(plan), points: snap.n };
      within(await timeRun(plan.small), plan.small);
      const a = [], b = [];
      for (let r = 0; r < plan.rounds; r++) { a.push(within(await timeRun(plan.small), plan.small)); b.push(within(await timeRun(plan.big), plan.big)); }
      const sub = M.burstOf(a, b, plan.small, plan.big);
      return { ms: sub.ms, fixed: sub.fixed, ...M.planOf(plan), points: snap.n };
    }, v => { R.costs.substep = v; }, t => { R.costs.substep = t; });
    let look = null;
    await attempt('Real sand\'s grains', async () => {
      look = lookLight(syncSand(), pose, f.gravity);
      const r = await safeBurst(B, enc => grainsL.encode(enc, solver.count, look), 'light-test/grains', { onPlan: planSeen });
      const { fixed, ...row } = M.burstRow(r);
      return row;
    }, v => { R.costs.grains = v; }, t => { R.costs.grains = { ms: t }; });
    // one submit a frame against two (R9): a frame of 8 substeps, the grains and the composite
    barSay('Costs: one submit a frame against two');
    try {
      await attempt('one submit a frame against two', async () => {
        // (a frame holds a composite at 3x: where one of those is too slow, no frame is submitted)
        if (unitAt3() > LIM.unitMax) throw tooSlow(unitAt3(), true);
        const lk = look || lookLight(syncSand(), pose, f.gravity), tg = targets[3].tex;
        const frameOne = () => solver.run(8, set, () => f, enc => { grainsL.encode(enc, solver.count, lk); light.bench(enc, tg, 'composite', { pose }); }, null);
        const frameTwo = () => {
          solver.run(8, set, () => f, enc => grainsL.encode(enc, solver.count, lk), null);
          const e2 = device.createCommandEncoder({ label: 'light-test/light frame' });
          light.bench(e2, tg, 'composite', { pose });
          device.queue.submit([e2.finish()]);
        };
        // k2 frames submitted back to back, then waited for once: they count as one burst, so k2 of them hold at most the budget
        const frames = async (fn, k2) => {
          const t0 = nowMs(); for (let i = 0; i < k2; i++) fn(); await device.queue.onSubmittedWorkDone();
          if (QUICK) timedLog.push({ label: 'light-test/frames', units: k2 });
          return pretended('light-test/frames', k2) ?? nowMs() - t0;
        };
        // one frame alone first, twice: its time sizes the bursts (two series a round, so half a row's time each)
        const f1 = await frames(frameOne, 1);
        if (f1 > LIM.unitMax) throw tooSlow(f1);
        const unit = Math.min(f1, await frames(frameOne, 1)), plan = M.burstPlan(unit, B, LIM.budget, M.ROW_MS / 2);
        planSeen(plan, unit);
        // (two frames do not fit: the difference between one submit and two cannot be told from single frames)
        if (plan.by === 'single frames') throw tooSlow(unit);
        const o8 = [], o32 = [], t8 = [], t32 = [], S = plan.small, Bg = plan.big;
        within(await frames(frameOne, S), S); within(await frames(frameTwo, S), S);
        for (let r = 0; r < plan.rounds; r++) { o8.push(within(await frames(frameOne, S), S)); o32.push(within(await frames(frameOne, Bg), Bg)); t8.push(within(await frames(frameTwo, S), S)); t32.push(within(await frames(frameTwo, Bg), Bg)); }
        for (let i = 0; i < 50 && solver.readbacks.some(r => r.pending); i++) await sleep(5);
        const one1 = M.burstOf(o8, o32, S, Bg).ms, two1 = M.burstOf(t8, t32, S, Bg).ms;
        return { one: one1, two: two1, extraPct: 100 * (two1 - one1) / one1, ...M.planOf(plan) };
      }, v => { R.costs.submits = v; }, t => { R.costs.submits = t; });
    } finally {
      // the sand put back as it was before its substep was timed, whether the measures go on or Stop ended them here (a
      // lost device's sand needs nothing)
      if (snap && !gone) { const sn = snap; snap = null; try { uploadSand(sn.data, sn.n); } catch (e) { fail('costs, the sand put back: ' + String(e && e.message || e)); } }
    }
    // the synthetic sweep
    barSay('Costs: the synthetic sweep');
    let sw = null;
    await attempt('the synthetic sweep', () => G.makeSweep(device, format), v => { sw = v; }, t => { R.costs.sweep = t; R.costs.sweepSays = t; });
    if (sw) {
      const srows = [], SW = quickSizes ? B : M.SWEEP_BURST;
      let before = null;
      try {
        for (const scale of [3, 2]) for (const it of [0, 32, 128, 512]) {
          if (stopNow || gone) throw STOPPED;
          const tg = targets[scale], row = { scale, used: tg.used, iterations: it, ms: null, mpx: mpx(tg) };
          srows.push(row);
          await attempt(`the sweep at ${scale}x, ${it} iterations`, async () => {
            // (a pass costs about as the iterations: where the row before says this one's unit would be too slow, it is not submitted)
            const would = before && before.scale === scale && before.it > 0 ? before.unitMs * it / before.it : 0;
            if (would > LIM.unitMax) throw tooSlow(would, true);
            sw.set(it, tg.w, tg.h);
            const r = await safeBurst(SW, enc => sw.encode(enc, tg.tex), 'light-test/sweep', { weight: share(tg) * Math.max(1, it / 32), onPlan: planSeen });
            before = { scale, it, unitMs: r.unitMs };
            const { fixed, ...b } = M.burstRow(r);
            return b;
          }, v => Object.assign(row, v), t => bare(row, t));
        }
      } finally { R.costs.sweep = srows; R.costs.sweepSays = M.sweepSays(srows).says; sw.destroy(); }
    }
    // the GPU's own times, where offered
    if (!ts) R.costs.timestamps = { offered: false, passes: [] };
    else await attempt('timestamp-query', async () => {
      // (ONE command buffer: as many composites at 3x as fit the budget, 4 at most; none where one is too slow)
      if (unitAt3() > LIM.unitMax) throw tooSlow(unitAt3(), true);
      const pt = G.passTimer(device, 64);
      try {
        const enc = device.createCommandEncoder({ label: 'light-test/timestamps' }), w = pt.wrap(enc), k4 = M.timerUnits(unitAt3(), LIM.budget);
        if (QUICK) timedLog.push({ label: 'light-test/timestamps', units: k4 });
        for (let i = 0; i < k4; i++) light.bench(w, targets[3].tex, 'composite', { pose, uniforms: i === 0 });
        for (const job of ['bake-slice', 'caustic-slice', 'shadow']) light.bench(w, targets[3].tex, job, { pose, uniforms: false });
        pt.resolveInto(enc);
        device.queue.submit([enc.finish()]);
        await device.queue.onSubmittedWorkDone();
        const passes = await pt.read(), by = {};
        for (const p of passes) (by[p.label] = by[p.label] || []).push(p.ms);
        return { offered: true, passes: Object.entries(by).map(([label, ms]) => ({ label, ms: M.median(ms), n: ms.length })) };
      } finally { pt.destroy(); }
    }, v => { R.costs.timestamps = v; }, t => { R.costs.timestamps = t; });
    // the app's panel with its backdrop blur over the live canvas, against none (R10)
    await attempt('the panel\'s blur', () => blurTest(), v => { R.costs.blur = v; }, t => { R.costs.blur = t; });
  } catch (e) {
    if (e === STOPPED) log('costs: stopped' + (gone ? ' (the graphics stopped by themselves)' : '')); else fail('costs: ' + String(e && e.message || e));
  } finally {
    if (snap && !gone) try { uploadSand(snap.data, snap.n); } catch (e) { /* (said above) */ }
    if (targets) for (const t of Object.values(targets)) try { t.tex.destroy(); } catch (e) { /* (a lost device's) */ }
    if (!gone) await light.setQuality(was).catch(() => {});
    section = null;
    measuring(false);
    if (!gone) resumeLive();
    render();
  }
}
/** R10: the live loop with the app's panel (styles.css .panel: blur 26 px, saturate 165 %) over it, and without, by turns. */
async function blurTest() {
  const segMs = QUICK ? 800 : 5000, acc = { with: [], without: [] };
  resumeLive();
  const panel = $('panel-probe');
  try {
    for (const on of [true, false, true, false]) {
      if (stopNow || gone) throw STOPPED;
      panel.hidden = !on;
      say('busy-text', `Costs: the panel's blur ${on ? 'over' : 'away from'} the live glass`);
      await sleep(300);
      acc[on ? 'with' : 'without'].push(await liveStats(segMs));
    }
  } finally { panel.hidden = true; }
  await untilGone(pauseLive());
  if (gone) throw STOPPED;
  const sum = list => {
    const rows = list.flat(), raf = [];
    for (const part of list) for (let i = 1; i < part.length; i++) raf.push(part[i].t - part[i - 1].t);
    const drawn = rows.filter(r => !r.skipped), gpuMs = drawn.map(r => r.gpuMs).filter(Number.isFinite);
    const real = rows.reduce((s, r) => s + r.dt, 0), sim = drawn.reduce((s, r) => s + r.sim, 0);
    return { gpuMs: M.median(gpuMs), rafMedian: M.median(raf), rafP95: M.percentile(raf, 95), skipped: rows.filter(r => r.skipped).length, frames: rows.length, simReal: real > 0 ? sim / real : NaN };
  };
  const w = sum(acc.with), o = sum(acc.without);
  const breaks = w.rafMedian > 1.25 * o.rafMedian || (w.skipped / Math.max(1, w.frames)) > (o.skipped / Math.max(1, o.frames)) + 0.05;
  return { with: w, without: o, costMs: w.gpuMs - o.gpuMs, breaks, note: 'estimated: frames\' time from submit to done with the panel over the live canvas, less without' };
}
/** The live loop's frames over ms, and on until one of them is drawn (a slow GPU's frame can outlast ms; 30 s more at most): [rows]. */
function liveStats(ms) {
  return new Promise(r => {
    const rows = [], was = live.sink, t0 = nowMs();
    let drawn = 0, over = false;
    const end = async () => { if (over) return; over = true; live.sink = was; await device.queue.onSubmittedWorkDone(); await sleep(50); r(rows); };
    live.sink = row => { rows.push(row); if (!row.skipped) drawn++; if (was) was(row); if (drawn && nowMs() - t0 >= ms) end(); };
    setTimeout(() => { if (drawn) end(); }, ms);
    setTimeout(end, ms + 30000);
  });
}

/* ---------------------------------------------------------------------------------------- *
 *  4: twenty minutes, then ten at the heaviest
 * ---------------------------------------------------------------------------------------- */
let wake = null;
async function wakeLock() {
  try { wake = await navigator.wakeLock.request('screen'); return 'held'; } catch (e) { return 'n/a: ' + String(e && e.message || e).slice(0, 60); }
}
function newAcc() { return { frames: 0, drawn: 0, skipped: 0, steps: 0, sim: 0, real: 0, held: 0, raf: [], gpu: [], guardTrips: 0, lastT: null }; }
function addTo(a, row) {
  a.frames++; a.real += row.dt;
  if (row.skipped) { a.skipped++; a.held += row.held || 0; }
  else { a.drawn++; a.steps += row.steps; a.sim += row.sim; a.held += row.held || 0; if (row.gpuMs === null) a.gpuRows = (a.gpuRows || []).concat([row]); }
  if (a.lastT !== null) a.raf.push(row.t - a.lastT);
  a.lastT = row.t;
}
/** A segment's or a minute's summary (at least 2 frames: keep()); a GPU time where no frame was drawn says so, not NaN. */
function accOut(a, extra) {
  const gpu = (a.gpuRows || []).map(r => r.gpuMs).filter(Number.isFinite);
  return { ...extra, s: a.real, frames: a.frames, drawn: a.drawn, skipped: a.skipped, drawnPerS: a.real > 0 ? a.drawn / a.real : NaN, substepsPerS: a.real > 0 ? a.steps / a.real : NaN, simReal: a.real > 0 ? a.sim / a.real : NaN,
    heldShare: a.real > 0 ? a.held / a.real : NaN, rafMedian: M.median(a.raf), rafP95: M.percentile(a.raf, 95), gpuMs: gpu.length ? M.median(gpu) : 'n/a: no frame drawn', guardTrips: a.guardTrips };
}
let longRun = null;
/** The thirty minutes' warning (a slow device: measure.mjs longWarnSays) was said, and Start is now "Start anyway". */
let longWarned = false;
/** The long run's schedule on this open. */
const LONG = QUICK ? M.LONG_QUICK : M.LONG_RUN;
/** The minute of the whole run (the heaviest's minutes after the owner's): 0 to 29. */
const runMinute = run => M.runMinute(run, LONG);
async function runLong() {
  need();
  if (longRun) return;
  const L = LONG;
  // the bar at once (a second tap cannot start a second run); the wake lock is asked inside the tap, and its answer can take a
  // moment: should the graphics stop meanwhile, the run does not begin (the loss has said what to do)
  section = 'the long run';
  measuring(true, 'The long run: starting.');
  stopNow = false;
  const wl = await wakeLock();
  if (cannot()) { section = null; const w = wake; wake = null; try { if (w) w.release().catch(() => {}); } catch (e) { /* (gone) */ } return; }
  if (stopNow) { section = null; const w = wake; wake = null; try { if (w) w.release().catch(() => {}); } catch (e) { /* (not held) */ } measuring(false); return; }
  R.long.wakeLock = wl;
  const owner = { shape: prefs.shape, grain: prefs.grain }, heavy = { shape: heaviestShape() };
  Object.assign(R.long, { owner, heaviest: heavy, segments: [], minutes: [], bursts: [], ended: 'running', hidden: { times: 0, s: 0 } });
  say('busy-text', 'The long run.' + (R.long.wakeLock === 'held' ? '' : ' ' + M.SCREEN_MAY_LOCK));
  // over: the run has ended (done, stopped, or the device lost by itself: runLost ends it at once, and this function,
  // should a lost device's promise ever settle, then changes nothing); wait: ends the wait for a phase's frames
  const run = longRun = { phase: null, t: 0, seg: null, segAcc: null, minAcc: null, minute: 0, guard: M.newGuard(), window: [], pendingBurst: false, burstAt: null, kept: [], over: false, wait: null,
    startedAt: new Date().toISOString(), unlock: null, hiddenAt: null };
  // while the run is under way its page holds a Web Lock named as its record (localStorage, writeRun): a later open tells a run
  // cut short (its page gone, and the lock with it) from another tab's run under way (judgeLastRun)
  try { navigator.locks.request(runKey(), () => (run.over ? undefined : new Promise(r => { run.unlock = r; }))).catch(() => {}); } catch (e) { /* (no Web Locks: a later open counts a run left as cut short) */ }
  let stopped = false;
  try {
    for (const ph of L.phases) {
      if (stopNow || gone) { stopped = true; break; }
      await untilGone(pauseLive());
      if (run.over || gone) return;
      await untilGone(useGlass(ph.id === 'owner' ? owner.shape : heavy.shape, ph.id === 'owner' ? owner.grain : 'classic'));
      if (run.over || gone) return;
      Object.assign(run, { phase: ph.id, t: 0, seg: M.segmentAt(0, L), segAcc: newAcc(), minAcc: newAcc(), minute: 0, guard: M.newGuard(), window: [] });
      live.mode = run.seg.kind; showMode(live.lightOn ? live.mode : 'sand');
      writeRun(run);
      saveResults();                               // (kept now too: a run cut short in its first segment says it was under way)
      // the run's first burst (t = 0), then the frames
      await longBurst(run, 0);
      if (run.over || gone) return;
      resumeLive();
      live.slices = Infinity;
      await new Promise(done => {
        // (the phase's end: the frame that crosses it is drawn after this, and goes into no segment and no minute)
        run.wait = () => { live.onFrame = null; live.sink = null; run.wait = null; done(); };
        const tick = (now, dt) => {
          if (stopNow || gone) { run.wait(); return; }
          // the run's clock (measure.mjs phaseTick): the phase's end first, then the Flips and bursts due, the segment, the minute
          const st = M.phaseTick(run, dt, L, ph.s);
          if (st.end) { run.wait(); return; }
          for (const e of st.events) {
            if (e.kind === 'flip' && !live.flip) live.flip = { t: 0, from: live.theta, to: live.theta + Math.PI };
            if (e.kind === 'burst') run.pendingBurst = e.t;
          }
          if (st.seg) { closeSegment(run, st.seg); saveResults(); }
          if (st.minute !== null) {
            keep(run, R.long.minutes, run.minAcc, { phase: ph.id, minute: run.minute });
            run.minAcc = newAcc(); run.minute = st.minute;
            writeRun(run);
            renderLong();
            saveResults();
          }
          if (run.pendingBurst !== false) {
            // (the burst stops the loop: busy at once, so this frame draws nothing; the run's clock waits)
            const at = run.pendingBurst; run.pendingBurst = false;
            live.onFrame = null;
            longBurst(run, at).then(() => { if (run.over || !run.wait) return; resumeLive(); live.onFrame = tick; });
          }
        };
        live.onFrame = tick;
        live.sink = row => {
          addTo(run.segAcc, row); addTo(run.minAcc, row);
          run.window.push(row); while (run.window.length && row.t - run.window[0].t > 1000) run.window.shift();
          const real = run.window.reduce((a, r) => a + r.dt, 0), sim = run.window.reduce((a, r) => a + (r.sim || 0), 0);
          // (each trip counted in the segment's and the minute's rows, and in the summary; one log line a segment, at its first: a
          // phone whose sand falls behind would otherwise fill Copy results' log with them. Its words are short: a full run's Copy
          // results stays under 40,000 characters)
          if (M.guardStep(run.guard, row.t, real >= 0.5 ? sim / real : NaN)) {
            run.segAcc.guardTrips++; run.minAcc.guardTrips++;
            if (run.segAcc.guardTrips === 1) log(`heat guard trip (${run.phase}, ${run.seg.kind})`);
          }
          say('busy-text', M.runSays(run, L, R.long.wakeLock));
        };
      });
      if (run.over) return;
      live.sink = null;
      keep(run, R.long.segments, run.segAcc, { phase: ph.id, index: run.seg.index, kind: run.seg.kind });
      keep(run, R.long.minutes, run.minAcc, { phase: ph.id, minute: run.minute });
      run.segAcc = run.minAcc = null;              // (kept: a loss between the phases keeps them once)
    }
  } catch (e) { if (run.over) return; fail('the long run: ' + String(e && e.message || e)); stopped = true; }
  if (run.over) return;
  if (stopNow) stopped = true;
  endRun(run, stopped ? `stopped at minute ${runMinute(run)} (${run.phase})` : 'done');
  live.mode = 'light'; showMode(live.lightOn ? 'light' : 'sand');
  await pauseLive();
  // (the run's last frames are done now: each summary made again with every frame's GPU time, which comes after the frame)
  for (const k of run.kept) k.list[k.i] = accOut(k.acc, k.extra);
  R.long.totals = totals(R.long.segments);
  await useGlass(prefs.shape, prefs.grain);
  resumeLive();
  section = null;
  measuring(false);
  render();
}
/** The run's end, done, stopped or lost: its summaries made again, its crash flag and wake lock let go (nothing here waits on the GPU). */
function endRun(run, ended) {
  hiddenInRun(false);                              // (ended while hidden: its hidden time counted up to now)
  run.over = true;
  live.onFrame = null; live.sink = null;
  for (const k of run.kept) k.list[k.i] = accOut(k.acc, k.extra);
  R.long.totals = totals(R.long.segments);
  R.long.ended = ended;
  store.del(runKey());
  if (run.unlock) run.unlock();
  const w = wake; wake = null;
  try { if (w) w.release().catch(() => {}); } catch (e) { /* (gone) */ }
  if (longRun === run) longRun = null;
}
/**
 * The long run's hidden time (R.long.hidden: how many times the page was hidden while the run was under way, and for how many
 * seconds in all; the run's clock stops meanwhile): hidden, the page now is.
 */
function hiddenInRun(hidden) {
  const run = longRun, h = R.long.hidden;
  if (!run || run.over || !h || typeof h !== 'object') return;
  if (hidden && run.hiddenAt === null) { h.times++; run.hiddenAt = nowMs(); }
  else if (!hidden && run.hiddenAt !== null) { h.s += (nowMs() - run.hiddenAt) / 1000; run.hiddenAt = null; }
}
/** What of the run is under way, dropped when the graphics stop by themselves: 'none', or its words for the summary. */
function runDropped(run) {
  const parts = [];
  if (run.burstAt !== null) parts.push(`burst at minute ${runMinute({ phase: run.phase, t: run.burstAt })}`);
  if (run.segAcc && run.segAcc.frames) parts.push('segment and minute under way');
  return parts.length ? 'the long run\'s ' + parts.join(', and its ') : 'none';
}
/**
 * The device lost by itself during the run: it ends now, with what it measured before. The segment and the minute under
 * way, and a burst, are dropped: rows that say so ({ ..., dropped: DROPPED }), never numbers made on the lost device.
 */
function runLost(run) {
  if (run.over) return;
  if (run.segAcc && run.segAcc.frames) R.long.segments.push({ phase: run.phase, index: run.seg.index, kind: run.seg.kind, dropped: DROPPED });
  if (run.minAcc && run.minAcc.frames) R.long.minutes.push({ phase: run.phase, minute: run.minute, dropped: DROPPED });
  if (run.burstAt !== null) R.long.bursts.push({ phase: run.phase, t: run.burstAt, dropped: DROPPED });
  endRun(run, `the graphics stopped at minute ${runMinute(run)} (${run.phase || 'before it began'})`);
  section = null;
  if (run.wait) run.wait();
}
/**
 * A segment's or a minute's summary into list, kept with what it is made of (made again at the run's end); one of fewer than
 * 2 frames is not kept (it says nothing of a rhythm: the frame at an edge of the run's clock).
 */
function keep(run, list, acc, extra) { if (acc && acc.frames >= 2) run.kept.push({ list, i: list.push(accOut(acc, extra)) - 1, acc, extra }); }
function closeSegment(run, next) {
  keep(run, R.long.segments, run.segAcc, { phase: run.phase, index: run.seg.index, kind: run.seg.kind });
  run.segAcc = newAcc(); run.seg = next;
  live.mode = next.kind; showMode(live.lightOn ? live.mode : 'sand');
  writeRun(run);
}
/** Every 5 minutes: the composite's cost by a burst at 3x (as section 3; used, the scale its target has), the run's clock stopped meanwhile. */
async function longBurst(run, at) {
  busy = true;
  run.burstAt = at;                                // (under way: dropped should the graphics stop by themselves)
  try {
    await untilGone(pauseLive());
    if (run.over || gone) return;
    // (a live frame with the light holds a composite at this size: where those are too slow, the burst is not submitted)
    const lit = liveLightMs();
    if (lit > limits().unitMax) { R.long.bursts.push({ phase: run.phase, t: at, used: 3, ms: 'n/a: ' + M.tooSlowSays(lit, true) }); log('the long run: no burst, ' + M.tooSlowSays(lit, true)); return; }
    const B = QUICK && !(pretend && pretend.full) ? { small: 1, big: 3, rounds: 2 } : M.BURST, t = burstTarget(3, 'light-test/long 3x'), pose = poseNow();
    try {
      // (sized to this device, as section 3's: one unit alone first; about half a row's time, the run's clock waiting meanwhile)
      const r = await untilGone(safeBurst(B, (enc, i) => light.bench(enc, t.tex, 'composite', { pose, uniforms: i === 0 }), 'light-test/long burst', { rowMs: M.ROW_MS / 2 }));
      if (run.over || await lostNow()) return;         // (a lost device's burst: runLost dropped it)
      const { fixed, ...row } = M.burstRow(r);
      R.long.bursts.push({ phase: run.phase, t: at, used: t.used, ...row });
    } catch (e) {
      // (too slow to go on safely: the row says so, and the run goes on without this burst)
      if (run.over || gone || await lostNow()) return;
      R.long.bursts.push({ phase: run.phase, t: at, used: t.used, ms: 'n/a: ' + String(e && e.message || e).replace(/\s+/g, ' ').slice(0, 120) });
      if (isSlow(e)) log('a burst in the long run: ' + String(e && e.message || e)); else fail('a burst in the long run: ' + String(e && e.message || e));
    } finally { t.tex.destroy(); }
  } catch (e) { if (!run.over && !gone) fail('a burst in the long run: ' + String(e && e.message || e)); }
  finally { run.burstAt = null; }
}
/**
 * A burst's target at scale (3 or 2) of the window (?quick=1: of a tenth of it), within the device's largest texture: a
 * window too large for it gets the largest that fits, and used says its scale (a texture over the limit is invalid: a
 * burst drawn into it measures nothing). { tex, w, h, asked, used }.
 */
function burstTarget(scale, label) {
  const t = M.burstTarget(view.w, view.h, scale, QUICK ? QUICK_SCALE : 1, device.limits.maxTextureDimension2D);
  return { ...t, tex: G.makeTarget(device, t.w, t.h, format, label) };
}
function totals(segs) {
  const out = {};
  for (const kind of ['sand', 'light']) {
    const ss = segs.filter(s => s.kind === kind && s.s > 0);
    if (!ss.length) continue;
    const real = ss.reduce((a, s) => a + s.s, 0), w = s => s.s / real;
    out[kind] = { minutes: real / 60, drawnPerS: ss.reduce((a, s) => a + w(s) * (s.drawnPerS || 0), 0), substepsPerS: ss.reduce((a, s) => a + w(s) * (s.substepsPerS || 0), 0), simReal: ss.reduce((a, s) => a + w(s) * (s.simReal || 0), 0),
      skipped: ss.reduce((a, s) => a + s.skipped, 0), rafMedian: M.median(ss.map(s => s.rafMedian)), heldShare: ss.reduce((a, s) => a + w(s) * (s.heldShare || 0), 0),
      guardTrips: ss.reduce((a, s) => a + s.guardTrips, 0) };
  }
  return out;
}

/* ---------------------------------------------------------------------------------------- *
 *  5: brighter than white
 * ---------------------------------------------------------------------------------------- */
/** Section 5's canvases and patches, on the device they were made with (made again on a new one after Lose the device); s5Shown: section 5 on screen. */
let hdr = null, hdrMade = 0, s5Shown = false;
async function startHDR() {
  if (hdr || !device || gone) return;
  const h = hdr = { on: true, device, n: ++hdrMade };
  const sdrCv = $('c-sdr'), hdrCv = $('c-hdr');
  for (const c of [sdrCv, hdrCv]) { const r = c.getBoundingClientRect(); c.width = Math.max(1, Math.round(r.width * view.dpr)); c.height = Math.max(1, Math.round(r.height * view.dpr)); }
  R.hdr.media = matchMedia('(dynamic-range: high)').matches;
  if (R.hdr.limitTried === null) R.hdr.limitTried = typeof CSS !== 'undefined' && CSS.supports && CSS.supports('dynamic-range-limit', 'standard') ? false : 'n/a: no dynamic-range-limit here';
  try {
    h.sdr = sdrCv.getContext('webgpu'); h.sdr.configure({ device: h.device, format, alphaMode: 'opaque' });
    h.hdr = hdrCv.getContext('webgpu');
    h.hdr.configure({ device: h.device, format: 'rgba16float', toneMapping: { mode: 'extended' }, alphaMode: 'opaque', colorSpace: 'srgb' });
    const cfg = h.hdr.getConfiguration ? h.hdr.getConfiguration() : null;
    R.hdr.echo = cfg ? { format: cfg.format, toneMapping: cfg.toneMapping ? { mode: cfg.toneMapping.mode } : 'none', colorSpace: cfg.colorSpace, alphaMode: cfg.alphaMode } : 'n/a: no getConfiguration';
    h.pS = await G.makePatches(h.device, format); h.pH = await G.makePatches(h.device, 'rgba16float');
    if (hdr !== h) return;                    // (the device was lost meanwhile: they are made again on the next)
    // (headless browsers cannot present a WebGPU canvas, and SwiftShader's GPU process stops if asked to: ?offscreen=1 configures them and draws nothing)
    if (OFFSCREEN) { log('brighter than white: the canvases configured, not drawn (offscreen)'); render(); return; }
    const t0 = nowMs();
    // (drawn only while section 5 is on screen and nothing is being measured: it is GPU work of its own)
    h.tick = () => {
      if (hdr !== h || !h.on) { h.ticking = false; return; }
      if (!busy && !document.body.classList.contains('measuring')) try { h.pS.draw(h.sdr.getCurrentTexture(), (nowMs() - t0) / 1000); h.pH.draw(h.hdr.getCurrentTexture(), (nowMs() - t0) / 1000); } catch (e) { /* (a canvas that cannot present) */ }
      setTimeout(() => requestAnimationFrame(h.tick), 30);
    };
    h.ticking = true;
    requestAnimationFrame(h.tick);
  } catch (e) {
    R.hdr.echo = 'n/a: ' + String(e && e.message || e).slice(0, 80);
    log('brighter than white: ' + R.hdr.echo);
  }
  render();
}
function answerHDR(v) { R.hdr.answer = v; log('brighter than white: ' + v); saveResults(); render(); }

/* ---------------------------------------------------------------------------------------- *
 *  6: the same picture (the probe scene)
 * ---------------------------------------------------------------------------------------- */
async function runProbe() {
  need();
  await untilGone(pauseLive());
  if (gone) return;
  section = 'Same picture';
  measuring(true, 'Same picture: the probe scene');
  const PR = M.PROBE;
  const drop = t => { for (const k of Object.keys(R.probe)) R.probe[k] = t; };
  const mine = inFlight = { what: 'the probe scene', failed: drop };
  let tg = null;
  try {
    const geo = P.makeGeometry(PR.q);
    const bore = new Float32Array(geo.HB + 2);
    for (let y = 0; y < bore.length; y++) bore[y] = y >= geo.HB ? 0 : P.profile(y / geo.HB, geo);
    light.setLights(SUN, null, 0);
    await untilGone(light.setGlass(geo, P.profile));
    await untilGone(light.setSize({ w: PR.w, h: PR.h, dpr: 1, cellPx: PR.s }));
    if (gone) throw STOPPED;
    const st = light.sandTarget();
    const at = y => { const a = Math.abs(y), i = Math.floor(a); return i >= bore.length - 1 ? 0 : bore[i] + (bore[i + 1] - bore[i]) * (a - i); };
    device.queue.writeTexture({ texture: st.texture }, G.probeSand(st, geo.HB, at), { bytesPerRow: st.w * 4 }, [st.w, st.h]);
    tg = G.makeTarget(device, PR.w, PR.h, format, 'light-test/probe');
    const pose = { camera: { cx: PR.cx, cy: PR.cy, s: PR.s, roll: 0 }, glass: { x: 0, y: 0, theta: 0, k: 1 } };
    for (const now of [0, 1000]) {
      const enc = device.createCommandEncoder({ label: 'light-test/probe' });
      light.encode(enc, tg, pose, { now, sandMoved: false, slices: Infinity });
      device.queue.submit([enc.finish()]);
    }
    const px = await untilGone(G.readTexture(device, tg));
    if (await lostNow()) throw STOPPED;
    const regions = M.regionMeans(px.bytes, px.w, px.h, px.bpr, /^bgra/.test(format)).map(r => ({ name: r.name, r: +r.r.toFixed(2), g: +r.g.toFixed(2), b: +r.b.toFixed(2), n: r.n }));
    // beside SwiftShader's, when its numbers for this light are kept here (tools/test/light-page-smoke.test.js --rebase)
    let base = null;
    try { const res = await fetch(new URL('./probe-baseline.json', import.meta.url), { cache: 'no-store' }); base = res.ok ? await res.json() : null; } catch (e) { base = null; }
    const vs = base && base.light === LIGHT_BUILD ? M.probeAgainst(regions, base.regions) : null;
    if (gone) throw STOPPED;
    // (kept only now, the graphics there all through: a loss before this drops it)
    Object.assign(R.probe, { w: PR.w, h: PR.h, regions, vs: vs ? { against: `${base.adapter} (light ${base.light})`, ...vs } : base ? `n/a: SwiftShader's numbers here are of light ${base.light}, not ${LIGHT_BUILD}` : 'n/a: no numbers of SwiftShader\'s here' });
    log('the probe scene: ' + regions.map(r => `${r.name} ${n(r.r, 0)},${n(r.g, 0)},${n(r.b, 0)}`).join('; '));
  } catch (e) {
    // (a lost device's readback rejects a moment before the loss is told: that is the loss, not the probe's failure)
    if (e !== STOPPED && !(await lostNow())) fail('the probe: ' + String(e && e.message || e));
  }
  if (inFlight === mine) inFlight = null;
  if (gone) { drop(DROPPED); section = null; measuring(false); render(); return; }        // (a lost device: nothing to put back)
  tg?.destroy();
  light.setLights(SUN, MOON, 0);
  await light.setGlass(glass.geo, P.profile);
  await light.setSize(sizeNow());
  live.slices = Infinity;
  section = null;
  measuring(false);
  resumeLive();
  render();
}

/* ---------------------------------------------------------------------------------------- *
 *  7: the results
 * ---------------------------------------------------------------------------------------- */
function snapshot() { return JSON.parse(JSON.stringify({ ...R, verdicts: M.verdicts(R) }, (k, v) => (typeof v === 'number' && !Number.isFinite(v) ? String(v) : v))); }
/** What a Copy results tapped before the page has started adds (its results are nearly empty). */
const EARLY_SAYS = 'The page had not started yet: copy again once the glass shows.';
/** The text Copy results last put in section 7's box (copied or not), while it is still this open's results; else null. */
let copyShown = null;
/**
 * There are results Copy results has not copied yet (a measure begun, or new results kept, since the last Copy): the old note
 * and the old text below it go, and section 7 says to copy again.
 */
function newSinceCopy() {
  copyShown = null;
  const ta = $('results-text');
  if (ta) { ta.value = ''; ta.hidden = true; }
  say('copy-note', M.NEW_SINCE_COPY);
}
/**
 * Copy results: this open's text, kept for later opens too, to the clipboard (and into the box below the button); once copied,
 * this open's kept record is marked so, and no later open offers it again (unless this open measures more).
 */
function copyResults() {
  const early = !live.started && !cannot();
  const text = (early ? EARLY_SAYS + '\n' : '') + M.resultsText(R), key = ownKey();
  copyShown = text;
  saveResults(text);
  return copyText(text, 'results-text', 'copy-note', () => {
    markCopied(key, text);
    if (early) say('copy-note', 'Copied, but the page had not started yet: copy again once the glass shows.');
  });
}
/** The offers at the top (#last): each earlier open's results with its time and its own Copy. */
function showOffers() {
  const box = $('last');
  box.innerHTML = '';
  offers.forEach((o, i) => {
    // one line: the time it was kept, and its own Copy beside it; the text box below shows only when that Copy failed
    const row = document.createElement('div'); row.className = 'offer';
    const p = document.createElement('p'); p.id = 'last-says-' + i; p.textContent = o.says;
    const b = document.createElement('button'); b.id = 'b-copy-last-' + i; b.className = 'quiet'; b.textContent = 'Copy';
    b.addEventListener('click', () => copyOffer(i));
    row.append(p, b);
    const note = document.createElement('p'); note.id = 'last-note-' + i; note.className = 'small';
    const ta = document.createElement('textarea'); ta.id = 'last-text-' + i; ta.readOnly = true; ta.hidden = true;
    box.append(row, note, ta);
  });
  box.hidden = !offers.length;
}
/**
 * An offer's Copy: once it worked, its record is marked copied (no later open offers it) and its line says when; its text box
 * shows only when the Copy failed (to copy by hand), so the top's buttons stay where they were.
 */
function copyOffer(i) {
  const o = offers[i];
  copyText(o.text, 'last-text-' + i, 'last-note-' + i, () => {
    markCopied(o.key, o.text);
    o.copied = new Date();
    say('last-says-' + i, M.copiedSays(o.says, o.copied));
    sayCannot();                      // (a loss's or a failed start's words no longer ask for it first)
  }, { boxOnlyIfFailed: true });
}
/**
 * text to the clipboard, and into the box taId; noteId says whether it was copied; onCopied once it was. boxOnlyIfFailed: the
 * box shows only when the copy failed (the person then copies it by hand), and a copy that worked says nothing more.
 */
function copyText(text, taId, noteId, onCopied = () => {}, { boxOnlyIfFailed = false } = {}) {
  const ta = $(taId);
  ta.value = text; ta.hidden = boxOnlyIfFailed;
  const byHand = () => { ta.hidden = false; say(noteId, 'Not copied: select the text below and copy it.'); try { ta.focus(); ta.setSelectionRange(0, text.length); } catch (e) { /* (optional) */ } };
  const copied = () => {
    if (boxOnlyIfFailed) { ta.hidden = true; say(noteId, ''); } else say(noteId, 'Copied to the clipboard. The text is below too.');
    onCopied();
  };
  // (the older way selects the text in its box: the box is shown for it)
  const fallback = () => { ta.hidden = false; return fallbackCopy(ta); };
  // the write must start inside the tap (iOS); success is said only once it has happened (lab/sand/main.mjs)
  let started = false;
  try {
    if (navigator.clipboard?.writeText) { navigator.clipboard.writeText(text).then(copied, () => fallback() ? copied() : byHand()); started = true; }
  } catch (e) { started = false; }
  if (!started) { if (fallback()) copied(); else byHand(); }
  return text;
}
function fallbackCopy(ta) {
  try { ta.focus(); ta.setSelectionRange(0, ta.value.length); return document.execCommand('copy') === true; } catch (e) { return false; }
}

/* ---------------------------------------------------------------------------------------- *
 *  The page: canvases, sections, buttons
 * ---------------------------------------------------------------------------------------- */
function makeCanvases() {
  const stage = $('stage');
  stage.innerHTML = '';
  sceneCv = document.createElement('canvas'); sceneCv.id = 'c-scene';
  sandCv = document.createElement('canvas'); sandCv.id = 'c-sand'; sandCv.hidden = true;
  stage.append(sceneCv, sandCv);
  sceneOff = null;
  layout();
  if (!OFFSCREEN) sceneCtx = HW.sceneContext(sceneCv, device, format);
}
let stopNow = false;
/** The quick ones run (sections 2, 3 and 6 in turn): between them the sections stay hidden and the bar up; Stop ends them all. */
let quickOn = false;
/**
 * A measure begins (on) or ends. While it runs the sections hide behind the scene and the bar at the top says what runs,
 * with Stop. At its end the results are kept for the next open, the bar goes (unless the device was lost by itself: then
 * it stays, saying what happened and what to do) and the sections come back.
 */
function measuring(on, text = '', { stop = true } = {}) {
  if (on) {
    document.body.classList.add('measuring');
    if (copyShown !== null) newSinceCopy();          // (what Copy results copied before this measure is not all there is now)
    if (!quickOn && !gone) stopNow = false;          // (the graphics stopped: their Stop stays, whatever begins)
    $('busy').hidden = false; $('b-stop').hidden = !stop; say('busy-text', text);
    return;
  }
  saveResults();
  if (quickOn && !stopNow && !gone) { say('busy-text', ''); return; }
  document.body.classList.remove('measuring');
  // (the graphics stopped: the bar stays with what happened and what to do, and no Stop: there is nothing left to stop)
  $('busy').hidden = !gone; $('b-stop').hidden = !!gone;
  say('busy-text', gone ? cannot() : '');
}
/** Measure the quick ones: the rhythm, the costs, the probe scene, about 2 minutes on a phone; Stop ends them all. */
async function runQuick() {
  if (quickOn) return;
  quickOn = true; stopNow = false;
  measuring(true, 'The quick ones: about 2 minutes. Put the phone down.');
  try {
    for (const part of [runRhythm, runCosts, runProbe]) { if (stopNow || gone) break; await part(); }
  } finally { quickOn = false; measuring(false); render(); }
  if (!stopNow && !gone) {
    $('s7').scrollIntoView();
    // (a window too large for 3x: the bar says what to do, until the next measure)
    if (M.notFit(R)) { $('busy').hidden = false; $('b-stop').hidden = true; say('busy-text', FIT_SAYS); }
  }
}
function bindUI() {
  buttonsReady(false);
  const on = (id, f) => { const e = $(id); if (e) e.addEventListener('click', f); };
  // a section's button measures, begun inside the tap (the long run asks for the wake lock there); when the page cannot (it
  // did not start, or the graphics stopped) the button says so, and goes to Copy results
  const measure = (id, f) => on(id, () => {
    if (cannot()) { $('s7').scrollIntoView(); return; }
    if (cooling()) return;                           // (the graphics stopped a moment ago: the button says to wait)
    if (!live.started) { say(id, 'Still starting: wait for the glass, then tap again.'); return; }
    let p;
    try { p = f(); } catch (e) { p = Promise.reject(e); }
    Promise.resolve(p).catch(e => { console.error(e); fail(`${id}: ` + String(e && e.message || e)); render(); });
  });
  measure('b-loss', () => runLoss());
  on('b-kept-yes', () => keptResolve && keptResolve('yes'));
  on('b-kept-no', () => keptResolve && keptResolve('no'));
  measure('b-rhythm', () => runRhythm());
  measure('b-costs', () => runCosts());
  // the thirty minutes on a slow device: the page says so first, and a second tap starts them all the same
  measure('b-long', () => {
    const warn = longWarned ? '' : M.longWarnSays(liveLightMs());
    if (warn) { longWarned = true; say('long-warn', warn); say('b-long', 'Start anyway (30 minutes)'); log('the thirty minutes: ' + warn); return undefined; }
    longWarned = false; say('long-warn', ''); say('b-long', $('b-long').dataset.label);
    return runLong();
  });
  on('b-stop', () => { stopNow = true; });
  measure('b-probe', () => runProbe());
  on('b-copy', () => copyResults());
  on('b-copy-top', () => { copyResults(); $('s7').scrollIntoView(); });
  measure('b-quick', () => runQuick());
  for (const v of ['yes', 'no', 'not sure']) on('b-hdr-' + v.replace(' ', '-'), () => { if (!cannot()) answerHDR(v); });
  on('b-limit', () => {
    const c = $('c-hdr'), lim = c.style.getPropertyValue('dynamic-range-limit') === 'standard';
    c.style.setProperty('dynamic-range-limit', lim ? 'no-limit' : 'standard');
    if (R.hdr.limitTried === false) R.hdr.limitTried = true;
    say('b-limit', lim ? 'Limit to standard range' : 'Allow brighter than white');
    render();
  });
  const shapes = $('shapes'), grains = $('grains');
  for (const id of P.SHAPE_ORDER) {
    const b = document.createElement('button'); b.textContent = P.SHAPES[id].name; b.dataset.val = id;
    b.addEventListener('click', () => { prefs.shape = id; store.set(PREFS, prefs); render(); });
    shapes.appendChild(b);
  }
  for (const id of Object.keys(GRAINS)) {
    const b = document.createElement('button'); b.textContent = id === 'classic' ? 'Classic' : id === 'fine' ? 'Fine' : 'Finest'; b.dataset.val = id;
    b.addEventListener('click', () => { prefs.grain = id; store.set(PREFS, prefs); render(); });
    grains.appendChild(b);
  }
  const io = new IntersectionObserver(es => {
    for (const e of es) if (e.target.id === 's5') {
      s5Shown = e.isIntersecting;
      if (!e.isIntersecting) { if (hdr) hdr.on = false; continue; }
      if (!hdr) startHDR();
      else if (hdr.tick) { hdr.on = true; if (!hdr.ticking) { hdr.ticking = true; requestAnimationFrame(hdr.tick); } }
    }
  }, { threshold: 0.3 });
  io.observe($('s5'));
  window.addEventListener('resize', () => layout());
  document.addEventListener('visibilitychange', async () => {
    visEpoch++;
    log(document.hidden ? 'hidden' : 'shown');
    hiddenInRun(document.hidden);
    if (!document.hidden && longRun && R.long.wakeLock === 'held') { try { wake = await navigator.wakeLock.request('screen'); } catch (e) { /* (not now) */ } }
  });
}
function line(label, value) { const d = document.createElement('div'); d.className = 'kv'; const a = document.createElement('span'); a.textContent = label; const b = document.createElement('b'); b.textContent = value; d.append(a, b); return d; }
function rowsInto(id, rows) { const e = $(id); if (!e) return; e.innerHTML = ''; for (const [k, v] of rows) e.appendChild(line(k, v)); }
function render() {
  const s = R.start, d = R.device, rh = R.rhythm, c = R.costs, lo = R.loss;
  rowsInto('r-start', [['this open', s.kind ? `${s.kind} (${s.opens === 1 ? 'the first of this build' : 'open ' + s.opens})` : '-'],
    ['to the adapter', n(s.adapterMs, 0) + ' ms'], ['to the device', n(s.deviceMs, 0) + ' ms'],
    ['Real sand\'s pipelines', n(s.sandPipelinesMs, 0) + ' ms'], ['the light\'s start set', n(s.lightPipelinesMs, 0) + ' ms'],
    ['the smooth bake', n(s.bakeMs, 2) + ' ms'], ['the first frame', n(s.firstFrameMs, 0) + ' ms after the page began'],
    ['lose the device', M.isNa(lo.rebuildMs) ? `kept: ${lo.kept}; probe: ${lo.probe}; the rebuild: ${lo.rebuildMs}` : lo.rebuildMs ? `kept: ${lo.kept}; probe: ${lo.probe}; rebuilt in ${n(lo.rebuildMs, 0)} ms` : 'not tried']]);
  const f = d.features && typeof d.features === 'object' ? d.features : {};
  rowsInto('r-device', [['WebGPU', d.gpu ? 'yes' : 'no'], ['adapter', d.adapter && typeof d.adapter === 'object' ? [d.adapter.vendor, d.adapter.architecture, d.adapter.device, d.adapter.description].filter(Boolean).join(' ') || '(no name)' : String(d.adapter)],
    ['a fallback adapter', String(d.fallback)], ['shader-f16', String(f['shader-f16'])], ['timestamp-query', String(f['timestamp-query'])],
    ['float32-filterable', String(f['float32-filterable'])], ['rg11b10ufloat-renderable', String(f['rg11b10ufloat-renderable'])],
    ['canvas format', String(d.format)], ['requestDevice', String(d.deviceError)], ['HDR display', String(d.hdrMedia)], ['P3', String(d.p3)],
    ['pixels a CSS px', n(d.dpr, 2)], ['screen', d.screen && d.screen.w ? d.screen.w + ' x ' + d.screen.h : '-'], ['viewport', d.viewport && d.viewport.w ? d.viewport.w + ' x ' + d.viewport.h : '-'],
    ['Real sand here', d.realWhy ? d.realWhy.says : '-']]);
  rowsInto('r-rhythm', M.isNa(rh.kind) ? [['not measured', rh.kind]] : rh.kind ? [['median', n(rh.median, 2) + ' ms'], ['p95', n(rh.p95, 2) + ' ms'], ['so', rh.kind === 'other' ? n(rh.hz, 0) + ' a second' : rh.kind + ' a second' + (rh.lowPower ? ' (Low Power Mode?)' : '')]] : [['not measured', '']]);
  // section 3's rows (measure.mjs costRows): a measure that failed shows what stands in its place ('n/a: ...'), one not reached
  // (Stop, or a loss, before it) says so, never "null"
  rowsInto('r-costs', M.costRows(c, 'the window is too large for 3x here: make it smaller and measure again'));
  for (const b of document.querySelectorAll('#shapes button')) b.classList.toggle('on', b.dataset.val === prefs.shape);
  for (const b of document.querySelectorAll('#grains button')) b.classList.toggle('on', b.dataset.val === prefs.grain);
  renderLong();
  const h = R.hdr;
  rowsInto('r-hdr', [['your answer', h.answer || (cannot() ? 'not asked: ' + cannot() : '-')], ['the canvas says', typeof h.echo === 'object' && h.echo ? JSON.stringify(h.echo) : String(h.echo)], ['HDR display (media query)', String(h.media)]]);
  const pv = R.probe.vs;
  rowsInto('r-probe', M.isNa(R.probe.regions) ? [['not rendered', R.probe.regions]] : Array.isArray(R.probe.regions) ? R.probe.regions.map(r => [r.name, `${n(r.r, 0)}, ${n(r.g, 0)}, ${n(r.b, 0)}`])
    .concat([['against SwiftShader', pv && typeof pv === 'object' ? `largest ${n(pv.worst.d, 1)} at ${pv.worst.name}, mean ${n(pv.mean, 1)}` : String(pv)]]) : [['not rendered', '']]);
  say('r-left', leftNow());
  showBuild();
}
/**
 * Section 7's line: the sections still to do (with where the owner does those that are not for here), the measures that failed,
 * and, when a window too large for 3x had its bursts measured smaller, what to do.
 */
function leftNow() { return M.leftSays(M.missing(R), { where: R.meta.where, ios: IOS, run: R.long.ended, failed: M.failedOf(R), extra: M.notFit(R) ? FIT_SAYS : '' }); }
/** What to do when the window is too large for 3x (section 7's line, and the bar at the end of the quick ones). */
const FIT_SAYS = '3x did not fit this window: make the window smaller, then tap Measure the quick ones again.';
function renderLong() {
  const lg = R.long, rows = [['glass', `${P.SHAPES[prefs.shape] ? P.SHAPES[prefs.shape].name : prefs.shape}, Grain ${prefs.grain}` + (lg.heaviest ? `; then the heaviest: ${lg.heaviest.shape}` : '')]];
  if (lg.ended) rows.push(['state', lg.ended], ['screen wake lock', String(lg.wakeLock)]);
  for (const m of (lg.minutes || []).slice(-6)) rows.push([`${m.phase} minute ${m.minute}`, m.dropped ? m.dropped : `${n(m.substepsPerS, 0)} substeps/s, sim/real ${n(m.simReal, 2)}, skipped ${m.skipped}, rhythm ${n(m.rafMedian, 1)} ms`]);
  if (lg.totals) for (const k of ['sand', 'light']) if (lg.totals[k]) { const t = lg.totals[k]; rows.push([k === 'sand' ? 'sand only' : 'sand + light', `sim/real ${n(t.simReal, 3)}, held ${n(100 * t.heldShare, 1)} %, heat guard ${t.guardTrips}`]); }
  rowsInto('r-long', rows);
}

/* ---------------------------------------------------------------------------------------- *
 *  The test hook
 * ---------------------------------------------------------------------------------------- */
window.__light = {
  ready,
  quick: QUICK,
  results: () => snapshot(),
  missing: () => M.missing(R),
  text: () => M.resultsText(R),
  summary: () => M.summaryText(R),
  /** Run a section: 'rhythm', 'costs', 'long', 'hdr', 'probe', 'loss' ({ answer }). */
  async run(name, o = {}) {
    if (name === 'rhythm') return runRhythm(o.seconds);
    if (name === 'costs') return runCosts();
    if (name === 'long') return runLong();
    if (name === 'hdr') { await startHDR(); if (o.answer) answerHDR(o.answer); return R.hdr; }
    if (name === 'probe') return runProbe();
    if (name === 'loss') return runLoss(o);
    throw new Error('no section ' + name);
  },
  /** The light's next frame throws (the fence's test): the light goes off and Real sand carries on. */
  breakLight() { const l = light; l.encode = () => { throw new Error('test: the light failed'); }; },
  /** The window as the bursts see it: its CSS size, and the device's largest texture. */
  view: () => ({ w: view.w, h: view.h, dpr: view.dpr, k: QUICK ? QUICK_SCALE : 1, maxTexture: device ? device.limits.maxTextureDimension2D : null }),
  /** Section 5's patches: made, on the device in use, and how many times they were made. */
  hdr: () => ({ made: !!hdr, onDevice: !!hdr && !!device && hdr.device === device, n: hdrMade }),
  live: () => ({ on: live.on, lightOn: live.lightOn, mode: live.mode, simTime: live.simTime, frames: live.frames.length, theta: live.theta, count: solver ? solver.count : 0, stats: light ? light.stats() : null }),
  /** One submit a frame (1) or two (2). */
  submits(k) { live.submits = k === 2 ? 2 : 1; },
  /**
   * The sunlit sand: on (true) or off (false) when given (the smoke's control: off, no relief pass), and what it is:
   * whether each renderer can light (tones, bore, grid), the relief passes each has encoded, the light's key and half vector.
   */
  sandLit(on) {
    if (typeof on === 'boolean') { live.sandLit = on; R.meta.sandLight = sandLightSays(); }
    const sl = light && glass ? light.sandLight(poseNow()) : null;
    return { on: live.sandLit, says: R.meta.sandLight, canLight: { layer: !!(grainsL && grainsL.canLight), alone: !!(grainsC && grainsC.canLight) },
      relief: { layer: grainsL ? grainsL.n.relief : 0, alone: grainsC ? grainsC.n.relief : 0 }, key: sl && sl.key, half: sl && sl.half };
  },
  /** The pixels of the light's sand layer that hold sand (alpha above 0): the grains went there. */
  async sandCoverage() {
    await device.queue.onSubmittedWorkDone();
    const st = light.sandTarget(), px = await G.readTexture(device, st.texture);
    let k = 0;
    for (let y = 0; y < px.h; y++) for (let x = 0; x < px.w; x++) if (px.bytes[y * px.bpr + 4 * x + 3]) k++;
    return { covered: k, of: px.w * px.h, w: px.w, h: px.h };
  },
  /** Empty the light's sand layer (the coverage check's control), with the loop held. */
  async clearSand() {
    await pauseLive();
    const st = light.sandTarget();
    device.queue.writeTexture({ texture: st.texture }, new Uint8Array(st.w * st.h * 4), { bytesPerRow: st.w * 4 }, [st.w, st.h]);
    await device.queue.onSubmittedWorkDone();
  },
  resume() { resumeLive(); },
  /** Until k more frames have been drawn and their work is done. */
  frames(k) {
    return new Promise(r => { let c = 0; const was = live.sink; live.sink = row => { if (was) was(row); if (!row.skipped && ++c >= k) { live.sink = was; device.queue.onSubmittedWorkDone().then(r); } }; });
  }
};

if (QUICK) Object.assign(window.__light, {
  /** The device lost as a phone can lose it (not by section 0's button): what runs ends, and what was measured is kept. */
  loseByItself() { device.destroy(); },
  /** How many times Real sand's points were put onto the GPU (a fill, or the sand put back after section 3's sand measures). */
  sandUploads() { return sandUploads; },
  /**
   * A slower device pretended (the smoke's and the walk's): { ms, only (a RegExp's source, of the timed labels), liveMs }, or
   * null for the real times again. The work is submitted as it is: only the time the page is told changes.
   */
  pretend(o) { pretend = o ? { ms: o.ms, only: o.only ? new RegExp(o.only) : null, liveMs: o.liveMs, full: !!o.full } : null; live.lightMs = []; live.gpuLast = null; },
  /** The sections' buttons as they stand: [{ id, text, disabled }], and section 4's warning. */
  buttons: () => ({ list: SECTION_BUTTONS.map(id => ({ id, text: $(id).textContent, disabled: $(id).disabled })), longWarn: $('long-warn').textContent }),
  /** Each timed command buffer since the last call: [{ label, units }] (the units recorded into ONE command buffer, or the frames submitted back to back). */
  timed() { return timedLog.splice(0); },
  /** The live loop's guard now: the frames that may be in flight, and the last frame's time as the page was told it. */
  guard: () => ({ queue: liveQueue(), last: live.gpuLast, lightMs: liveLightMs(), cooling: cooling() }),
  /** A GPU error no error scope catches (a texture larger than the device allows): the results must say it. */
  gpuError() { const m = device.limits.maxTextureDimension2D; device.createTexture({ label: 'light-test/too large (a test)', size: [m + 1, 1], format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING }); },
  /** The light's next bench of job throws, once (a measure of section 3 that fails, as WebKit's first f16 composite might): the rest go on. */
  failOnce(job) {
    const l = light, bench = l.bench;
    l.bench = function (enc, target, j, opts) { if (j === job) { l.bench = bench; throw new Error(`test: the ${job} failed`); } return bench.call(l, enc, target, j, opts); };
  },
  /** Stop, as the bar's Stop sets it, once the light's next bench of job begins: that measure ends, and the next is not begun. */
  stopAt(job) {
    const l = light, bench = l.bench;
    l.bench = function (enc, target, j, opts) { if (j === job) { l.bench = bench; stopNow = true; } return bench.call(l, enc, target, j, opts); };
  }
});

boot().catch(e => { console.error(e); fail('boot: ' + String(e && e.message || e)); if (!live.started) { blocked = 'start'; sayCannot(); } render(); readyReject(e); });
