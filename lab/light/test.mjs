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
 * The test hook: window.__light.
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
const STORE = 'hourglass-light-test', RUN = 'hourglass-light-run', PREFS = 'hourglass-light-prefs';
const store = {
  get(k, area = localStorage) { try { const v = area.getItem(k); return v === null ? null : JSON.parse(v); } catch (e) { return null; } },
  set(k, v, area = localStorage) { try { area.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } },
  del(k, area = localStorage) { try { area.removeItem(k); } catch (e) { /* (private mode) */ } }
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
  sandLit: SAND_LIT, litFrame: 0, freshL: true, freshC: true };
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

function log(s) { R.log.push(`${Math.round(nowMs())} ${s}`); if (R.log.length > 300) R.log.splice(1, 1); }
function fail(s) { R.errors.push(s); log('error: ' + s); }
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
function fill() {
  const pts = makeFill(glass.g, 'top', { points: glass.points });
  solver.upload(packParticles(pts, MATERIAL), pts.length / 2);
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
  // the GPU is behind: skip a frame rather than queue more; the next frame drawn catches up, up to its cap
  if (pace.inflight >= QUEUE_DEFAULT || solver.readbacks.every(r => r.pending)) {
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
  const draw = useLight && target;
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
    if (!live.firstDone) { live.firstDone = true; firstFrame(ms); }
    paceDone(pace, seq, steps, ms, T);
  }, () => { paceDone(pace, seq, 0, 0, T); });
  if (p) p.then(t => { if (t) live.tally = t; }, e => { if (!live.readbackErr) { live.readbackErr = String(e && e.message || e); fail('a readback failed: ' + live.readbackErr); } });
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
  const ua = navigator.userAgent, standalone = navigator.standalone === true || matchMedia('(display-mode: standalone)').matches;
  const ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  Object.assign(R.meta, { light: LIGHT_BUILD, lightKind: LIGHT_KIND, sand: BUILD, sandExpected: BUILD_EXPECTED, sandLight: sandLightSays(), ua, standalone, where: M.whereOpened({ standalone, ua, ios }),
    quick: QUICK, when: new Date().toISOString() });
  Object.assign(R.device, { gpu: !!navigator.gpu, hdrMedia: matchMedia('(dynamic-range: high)').matches, p3: matchMedia('(color-gamut: p3)').matches,
    dpr: window.devicePixelRatio || 1, screen: { w: screen.width, h: screen.height }, viewport: { w: window.innerWidth, h: window.innerHeight } });
  const last = store.get(RUN, sessionStorage);
  R.crash.lastRun = last && last.minute !== undefined ? { minute: last.minute, phase: last.phase, segment: last.segment } : 'none';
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
  const stamp = M.stampOf(M.PAGE_BUILD, LIGHT_BUILD, BUILD), sk = M.startKind(store.get(STORE), stamp);
  Object.assign(R.start, { kind: sk.kind, opens: sk.opens });
  showBuild();
  const checks = [{ code: 'nogpu', ok: !!navigator.gpu }];
  if (!navigator.gpu) {
    realWhy(checks);
    for (const k of Object.keys(R.device)) if (R.device[k] === null) R.device[k] = 'n/a: no WebGPU';
    noGPU(new Error('navigator.gpu is missing'), 'No WebGPU');
    render();
    readyResolve(snapshot());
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
    render();
    readyReject(e);
    return;
  }
  device = gpu.device; format = navigator.gpu.getPreferredCanvasFormat();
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
    HW.frames(frame);
  } catch (e) {
    console.error(e);
    realWhy(checks);
    fail('could not start: ' + String(e && e.message || e));
    say('status', 'Could not start: ' + String(e && e.message || e) + ' (Copy results has the details)');
    render();
    readyReject(e);
  }
}
function firstFrame(gpuMs) {
  R.start.firstFrameMs = nowMs();
  log(`the first frame done ${n(R.start.firstFrameMs, 0)} ms after the page began (${n(gpuMs, 1)} ms on the GPU)`);
  const next = M.withStart(M.startKind(store.get(STORE), M.stampOf(M.PAGE_BUILD, LIGHT_BUILD, BUILD)).next, R.start.kind, R.start.firstFrameMs, new Date().toISOString());
  next.opens = R.start.opens;
  store.set(STORE, next);
  R.start.history = next.history;
  render();
  // the rest of the live optics, the env and the caustics, made now (B.2, "Start"); their pipelines join the start's, marked so
  const n0 = pipeLog.length, t0 = nowMs();
  afterFirst = light.setQuality(LIVE_QUALITY).then(() => {
    R.start.pipelines.push(...pipeLog.slice(n0).filter(x => x.group === 'light').map(x => ({ label: x.label, kind: x.kind, ms: x.ms, group: x.group, after: 'the first frame' })));
    log(`the live optics' env and caustics made in ${n(nowMs() - t0, 0)} ms after the first frame`);
  }, e => fail('the live optics after the first frame: ' + String(e && e.message || e)));
  afterFirst.then(() => { render(); readyResolve(snapshot()); });
}
function showBuild() {
  const same = BUILD === BUILD_EXPECTED;
  say('build', `Real sand build ${BUILD}` + (same ? '' : ` (this page was written for build ${BUILD_EXPECTED}: a mix of old and new files; reload with a connection)`) +
    `; the light: the ${LIGHT_KIND} (${LIGHT_BUILD}); page ${M.PAGE_BUILD}` + (QUICK ? '; quick' : ''));
  say('where', `You are in: ${R.meta.where}. Open this page both ways: from the Home Screen (Share, Add to Home Screen) and in a Safari tab.`);
  const c = R.crash.lastRun;
  say('crash', c && c !== 'none' ? `The last run stopped at minute ${c.minute} (${c.phase}, ${c.segment}): it did not end by itself or by Stop.` : '');
}

/** Lost: our own (the button) or not. */
function onLost(info) {
  log(`device lost: ${info.reason}: ${info.message}`);
  live.on = false;
  if (lossRun && lossRun.armed) { lossRun.lostAt = nowMs(); lossRun.resolve(); return; }
  if (info.reason !== 'destroyed') { fail('the device was lost: ' + info.message); say('status', 'The GPU was lost. Reload the page, or tap Rebuild in Start.'); }
}

/* ---- 0: lose the device ---- */
let lossRun = null;
async function runLoss(o = {}) {
  need();
  if (busy) return;
  await pauseLive();
  lossRun = { armed: true };
  const lost = new Promise(r => { lossRun.resolve = r; });
  const t0 = nowMs();
  device.destroy();
  await lost;
  // does the last frame stay on screen? the owner judges; the page also looks (a WebGPU canvas drawn into a 2-D one)
  R.loss.probe = probeCanvasKept();
  const answer = o.answer || await askKept();
  R.loss.kept = answer;
  const parts = {};
  const tr = nowMs();
  try {
    let t = nowMs();
    gpu = await G.openDevice(); device = gpu.device; parts.device = nowMs() - t;
    device.lost.then(info => onLost(info));
    G.timePipelines(device, pipeLog, desc => groupOf(desc));
    t = nowMs();
    pipeGroup = 'rebuild';
    solver = await Solver.create(device, lib);
    makeCanvases();
    grainsC = OFFSCREEN ? new GrainRenderer(device, sandCv, { offscreen: true }) : new GrainRenderer(device, sandCv);
    grainsL = new GrainRenderer(device, sandCanvas, { offscreen: true });
    await grainsC.init(solver.shaders);
    parts.sand = nowMs() - t;
    t = nowMs();
    await light.rebuild(device);
    grainsL.tex = null;
    grainsL.format = light.sandTarget().format;
    await grainsL.init(solver.shaders);
    parts.light = nowMs() - t;
    t = nowMs();
    await useGlass(glass.shape, glass.grain);
    layout();
    live.firstDone = true;
    live.slices = Infinity;
    resumeLive();
    showMode('light');
    live.on = true;
    await new Promise(r => { const was = live.sink; live.sink = row => { if (!row.skipped) { live.sink = was; r(); } }; });
    await device.queue.onSubmittedWorkDone();
    parts.firstFrame = nowMs() - t;
    R.loss.rebuildMs = nowMs() - tr;
    R.loss.parts = parts;
    log(`lost the device on purpose and rebuilt in ${n(R.loss.rebuildMs, 0)} ms (${Object.entries(parts).map(([k, v]) => k + ' ' + n(v, 0)).join(', ')}); ${n(tr - t0, 0)} ms waiting for the answer`);
  } catch (e) { fail('the rebuild failed: ' + String(e && e.message || e)); }
  lossRun = null;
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
function askKept() {
  document.body.classList.add('measuring');
  $('question').hidden = false;
  return new Promise(r => { keptResolve = v => { $('question').hidden = true; document.body.classList.remove('measuring'); keptResolve = null; r(v); }; });
}

/* ---------------------------------------------------------------------------------------- *
 *  2: the rhythm
 * ---------------------------------------------------------------------------------------- */
async function runRhythm(seconds = QUICK ? 1 : 10) {
  if (live.started) await pauseLive();
  measuring(true, `Rhythm: ${seconds} s at rest`);
  await sleep(300);
  const stamps = [];
  await new Promise(r => {
    const t0 = nowMs();
    const tick = t => { stamps.push(t); if (nowMs() - t0 < seconds * 1000 && !stopNow) requestAnimationFrame(tick); else r(); };
    requestAnimationFrame(tick);
  });
  const c = M.cadence(M.intervalsOf(stamps.slice(5)));
  Object.assign(R.rhythm, c);
  log(`rhythm at rest: ${n(c.median, 2)} ms (p95 ${n(c.p95, 2)}), ${c.kind}`);
  measuring(false);
  if (live.started) resumeLive();
  render();
  return c;
}

/* ---------------------------------------------------------------------------------------- *
 *  3: the costs
 * ---------------------------------------------------------------------------------------- */
async function runCosts() {
  need();
  await pauseLive();
  measuring(true, 'Costs: put the phone down; about a minute');
  const B = QUICK ? { small: 1, big: 3, rounds: 2 } : M.BURST, k = QUICK ? QUICK_SCALE : 1;
  const pose = poseNow(), f16 = gpu.granted.includes('shader-f16'), ts = gpu.granted.includes('timestamp-query');
  const targets = { 3: G.makeTarget(device, view.w * 3 * k, view.h * 3 * k, format, 'light-test/3x'), 2: G.makeTarget(device, view.w * 2 * k, view.h * 2 * k, format, 'light-test/2x') };
  const mpx = t => t.width * t.height / 1e6;
  const was = LIVE_QUALITY;
  const halt = () => { if (stopNow) throw new Error('stopped'); };
  const one = async (label, job, target, opts = {}) => {
    halt();
    const r = await G.burst(device, B, (enc, i) => light.bench(enc, target, job, { pose, uniforms: i === 0, k: i, ...opts }), 'light-test/' + label);
    return M.burstOf(r.smallMs, r.bigMs, B.small, B.big);
  };
  try {
    // the composite at 3x and 2x, f32 and f16, step 2's and step 3's optics
    const rows = [];
    for (const scale of [3, 2]) for (const precision of f16 ? ['f32', 'f16'] : ['f32']) for (const optics of ['step2', 'step3']) {
      if (stopNow) break;
      say('busy-text', `Costs: the composite at ${scale}x, ${precision}, ${optics}`);
      await light.setQuality({ optics, precision });
      const b = await one('composite', 'composite', targets[scale]);
      rows.push({ scale, precision, optics, ms: b.ms, fixed: b.fixed, mpx: mpx(targets[scale]) });
    }
    if (!f16) rows.push({ scale: 3, precision: 'f16', optics: 'step2', ms: 'n/a: no shader-f16', mpx: mpx(targets[3]) });
    R.costs.composite = rows;
    await light.setQuality(was);
    say('busy-text', 'Costs: a bake slice, a caustic slice, the shadow map');
    for (const [key, job] of [['bakeSlice', 'bake-slice'], ['causticSlice', 'caustic-slice'], ['shadow', 'shadow']]) {
      const b = await one(job, job, targets[3]);
      R.costs[key] = { ms: b.ms, fixed: b.fixed };
    }
    // Real sand's substep on this glass, as the sand lab times it (the sand put back after)
    halt();
    say('busy-text', 'Costs: Real sand\'s substep');
    const snap = { data: await solver.readParticles(), n: solver.count };
    const SB = QUICK ? { small: 4, big: 12, rounds: 2 } : M.SUBSTEP_BURST;
    const f = M.fieldFor(live.theta, 0, 0, Gg(), lam()), set = setFor(SET.hz);
    const timeRun = async (steps, after) => { const t0 = nowMs(); solver.run(steps, set, () => f, after, SHUT()); await device.queue.onSubmittedWorkDone(); return nowMs() - t0; };
    await timeRun(SB.small);
    const a = [], b = [];
    for (let r = 0; r < SB.rounds; r++) { a.push(await timeRun(SB.small)); b.push(await timeRun(SB.big)); }
    const sub = M.burstOf(a, b, SB.small, SB.big);
    R.costs.substep = { ms: sub.ms, fixed: sub.fixed, small: SB.small, big: SB.big, points: snap.n };
    const st = syncSand(), look = lookLight(st, pose, f.gravity);
    const gr = await G.burst(device, B, enc => grainsL.encode(enc, solver.count, look), 'light-test/grains');
    R.costs.grains = { ms: M.burstOf(gr.smallMs, gr.bigMs, B.small, B.big).ms };
    // one submit a frame against two (R9): a frame of 8 substeps, the grains and the composite
    halt();
    say('busy-text', 'Costs: one submit a frame against two');
    const frameOne = () => solver.run(8, set, () => f, enc => { grainsL.encode(enc, solver.count, look); light.bench(enc, targets[3], 'composite', { pose }); }, null);
    const frameTwo = () => {
      solver.run(8, set, () => f, enc => grainsL.encode(enc, solver.count, look), null);
      const e2 = device.createCommandEncoder({ label: 'light-test/light frame' });
      light.bench(e2, targets[3], 'composite', { pose });
      device.queue.submit([e2.finish()]);
    };
    const frames = async (fn, k2) => { const t0 = nowMs(); for (let i = 0; i < k2; i++) fn(); await device.queue.onSubmittedWorkDone(); return nowMs() - t0; };
    const o8 = [], o32 = [], t8 = [], t32 = [];
    await frames(frameOne, B.small); await frames(frameTwo, B.small);
    for (let r = 0; r < B.rounds; r++) { o8.push(await frames(frameOne, B.small)); o32.push(await frames(frameOne, B.big)); t8.push(await frames(frameTwo, B.small)); t32.push(await frames(frameTwo, B.big)); }
    for (let i = 0; i < 50 && solver.readbacks.some(r => r.pending); i++) await sleep(5);
    const one1 = M.burstOf(o8, o32, B.small, B.big).ms, two1 = M.burstOf(t8, t32, B.small, B.big).ms;
    R.costs.submits = { one: one1, two: two1, extraPct: 100 * (two1 - one1) / one1 };
    solver.upload(snap.data, snap.n);
    // the synthetic sweep
    halt();
    say('busy-text', 'Costs: the synthetic sweep');
    const sw = await G.makeSweep(device, format), srows = [], SW = QUICK ? B : M.SWEEP_BURST;
    for (const scale of [3, 2]) for (const it of [0, 32, 128, 512]) {
      const tg = targets[scale];
      sw.set(it, tg.width, tg.height);
      const r = await G.burst(device, SW, enc => sw.encode(enc, tg), 'light-test/sweep');
      srows.push({ scale, iterations: it, ms: M.burstOf(r.smallMs, r.bigMs, SW.small, SW.big).ms, mpx: mpx(tg) });
    }
    sw.destroy();
    R.costs.sweep = srows;
    R.costs.sweepSays = M.sweepSays(srows).says;
    // the GPU's own times, where offered
    if (ts) {
      const pt = G.passTimer(device, 64), enc = device.createCommandEncoder({ label: 'light-test/timestamps' }), w = pt.wrap(enc);
      for (let i = 0; i < 4; i++) light.bench(w, targets[3], 'composite', { pose, uniforms: i === 0 });
      for (const job of ['bake-slice', 'caustic-slice', 'shadow']) light.bench(w, targets[3], job, { pose, uniforms: false });
      pt.resolveInto(enc);
      device.queue.submit([enc.finish()]);
      await device.queue.onSubmittedWorkDone();
      const passes = await pt.read(), by = {};
      for (const p of passes) (by[p.label] = by[p.label] || []).push(p.ms);
      R.costs.timestamps = { offered: true, passes: Object.entries(by).map(([label, ms]) => ({ label, ms: M.median(ms), n: ms.length })) };
      pt.destroy();
    } else R.costs.timestamps = { offered: false, passes: [] };
    // the app's panel with its backdrop blur over the live canvas, against none (R10)
    halt();
    await blurTest();
  } catch (e) {
    if (String(e && e.message) === 'stopped') log('costs: stopped'); else fail('costs: ' + String(e && e.message || e));
  } finally {
    targets[3].destroy(); targets[2].destroy();
    await light.setQuality(was).catch(() => {});
    measuring(false);
    resumeLive();
    render();
  }
}
/** R10: the live loop with the app's panel (styles.css .panel: blur 26 px, saturate 165 %) over it, and without, by turns. */
async function blurTest() {
  const segMs = QUICK ? 800 : 5000, acc = { with: [], without: [] };
  resumeLive();
  const panel = $('panel-probe');
  for (const on of [true, false, true, false]) {
    if (stopNow) break;
    panel.hidden = !on;
    say('busy-text', `Costs: the panel's blur ${on ? 'over' : 'away from'} the live glass`);
    await sleep(300);
    acc[on ? 'with' : 'without'].push(await liveStats(segMs));
  }
  panel.hidden = true;
  await pauseLive();
  const sum = list => {
    const rows = list.flat(), raf = [];
    for (const part of list) for (let i = 1; i < part.length; i++) raf.push(part[i].t - part[i - 1].t);
    const drawn = rows.filter(r => !r.skipped), gpuMs = drawn.map(r => r.gpuMs).filter(Number.isFinite);
    const real = rows.reduce((s, r) => s + r.dt, 0), sim = drawn.reduce((s, r) => s + r.sim, 0);
    return { gpuMs: M.median(gpuMs), rafMedian: M.median(raf), rafP95: M.percentile(raf, 95), skipped: rows.filter(r => r.skipped).length, frames: rows.length, simReal: real > 0 ? sim / real : NaN };
  };
  const w = sum(acc.with), o = sum(acc.without);
  const breaks = w.rafMedian > 1.25 * o.rafMedian || (w.skipped / Math.max(1, w.frames)) > (o.skipped / Math.max(1, o.frames)) + 0.05;
  R.costs.blur = { with: w, without: o, costMs: w.gpuMs - o.gpuMs, breaks, note: 'estimated: frames\' time from submit to done with the panel over the live canvas, less without' };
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
function accOut(a, extra) {
  const gpu = (a.gpuRows || []).map(r => r.gpuMs).filter(Number.isFinite);
  return { ...extra, s: a.real, frames: a.frames, drawn: a.drawn, skipped: a.skipped, drawnPerS: a.real > 0 ? a.drawn / a.real : NaN, substepsPerS: a.real > 0 ? a.steps / a.real : NaN, simReal: a.real > 0 ? a.sim / a.real : NaN,
    heldShare: a.real > 0 ? a.held / a.real : NaN, rafMedian: M.median(a.raf), rafP95: M.percentile(a.raf, 95), gpuMs: M.median(gpu), guardTrips: a.guardTrips };
}
let longRun = null;
async function runLong() {
  need();
  if (longRun) return;
  const L = QUICK ? M.LONG_QUICK : M.LONG_RUN;
  stopNow = false;
  R.long.wakeLock = await wakeLock();
  const owner = { shape: prefs.shape, grain: prefs.grain }, heavy = { shape: heaviestShape() };
  Object.assign(R.long, { owner, heaviest: heavy, segments: [], minutes: [], bursts: [], ended: 'running' });
  measuring(true, 'The long run');
  const run = longRun = { phase: null, t: 0, seg: null, segAcc: null, minAcc: null, minute: 0, guard: M.newGuard(), window: [], pendingBurst: false, kept: [] };
  let stopped = false;
  try {
    for (const ph of L.phases) {
      if (stopNow) { stopped = true; break; }
      await pauseLive();
      await useGlass(ph.id === 'owner' ? owner.shape : heavy.shape, ph.id === 'owner' ? owner.grain : 'classic');
      Object.assign(run, { phase: ph.id, t: 0, seg: M.segmentAt(0, L), segAcc: newAcc(), minAcc: newAcc(), minute: 0, guard: M.newGuard(), window: [] });
      live.mode = run.seg.kind; showMode(live.lightOn ? live.mode : 'sand');
      store.set(RUN, { minute: 0, phase: ph.id, segment: run.seg.kind, startedAt: new Date().toISOString() }, sessionStorage);
      // the run's first burst (t = 0), then the frames
      await longBurst(run, 0);
      resumeLive();
      live.slices = Infinity;
      await new Promise(done => {
        const tick = (now, dt) => {
          if (stopNow) { live.onFrame = null; done(); return; }
          const t0 = run.t, t1 = t0 + dt;
          run.t = t1;
          for (const e of M.eventsIn(t0, t1, L, ph.s)) {
            if (e.kind === 'flip' && !live.flip) live.flip = { t: 0, from: live.theta, to: live.theta + Math.PI };
            if (e.kind === 'burst') run.pendingBurst = e.t;
          }
          const sg = M.segmentAt(Math.min(t1, ph.s - 1e-9), L);
          if (sg.index !== run.seg.index) closeSegment(run, sg);
          const mi = Math.floor(t1 / 60);
          if (mi !== run.minute) {
            keep(run, R.long.minutes, run.minAcc, { phase: ph.id, minute: run.minute });
            run.minAcc = newAcc(); run.minute = mi;
            store.set(RUN, { ...(store.get(RUN, sessionStorage) || {}), minute: mi, phase: ph.id, segment: run.seg.kind }, sessionStorage);
            renderLong();
          }
          if (t1 >= ph.s) { live.onFrame = null; done(); return; }
          if (run.pendingBurst !== false) {
            // (the burst stops the loop: busy at once, so this frame draws nothing; the run's clock waits)
            const at = run.pendingBurst; run.pendingBurst = false;
            live.onFrame = null;
            longBurst(run, at).then(() => { resumeLive(); live.onFrame = tick; });
          }
        };
        live.onFrame = tick;
        live.sink = row => {
          addTo(run.segAcc, row); addTo(run.minAcc, row);
          run.window.push(row); while (run.window.length && row.t - run.window[0].t > 1000) run.window.shift();
          const real = run.window.reduce((a, r) => a + r.dt, 0), sim = run.window.reduce((a, r) => a + (r.sim || 0), 0);
          if (M.guardStep(run.guard, row.t, real >= 0.5 ? sim / real : NaN)) { run.segAcc.guardTrips++; run.minAcc.guardTrips++; log(`heat guard trip (${run.phase}, ${run.seg.kind})`); }
          say('busy-text', `The long run: ${run.phase === 'owner' ? 'the owner\'s glass' : 'the heaviest'}, minute ${Math.floor(run.t / 60)} of ${ph.s / 60}, ${run.seg.kind === 'light' ? 'sand + light' : 'sand only'}`);
        };
      });
      live.sink = null;
      if (run.segAcc.frames) keep(run, R.long.segments, run.segAcc, { phase: ph.id, index: run.seg.index, kind: run.seg.kind });
      if (run.minAcc.frames) keep(run, R.long.minutes, run.minAcc, { phase: ph.id, minute: run.minute });
    }
  } catch (e) { fail('the long run: ' + String(e && e.message || e)); stopped = true; }
  live.onFrame = null; live.sink = null;
  if (stopNow) stopped = true;
  R.long.ended = stopped ? `stopped at minute ${Math.floor(run.t / 60)} (${run.phase})` : 'done';
  store.del(RUN, sessionStorage);
  try { if (wake) await wake.release(); } catch (e) { /* (gone) */ }
  wake = null; longRun = null;
  live.mode = 'light'; showMode(live.lightOn ? 'light' : 'sand');
  await pauseLive();
  // (the run's last frames are done now: each summary made again with every frame's GPU time, which comes after the frame)
  for (const k of run.kept) k.list[k.i] = accOut(k.acc, k.extra);
  R.long.totals = totals(R.long.segments);
  await useGlass(prefs.shape, prefs.grain);
  resumeLive();
  measuring(false);
  render();
}
/** A segment's or a minute's summary into list, kept with what it is made of (made again at the run's end). */
function keep(run, list, acc, extra) { run.kept.push({ list, i: list.push(accOut(acc, extra)) - 1, acc, extra }); }
function closeSegment(run, next) {
  keep(run, R.long.segments, run.segAcc, { phase: run.phase, index: run.seg.index, kind: run.seg.kind });
  run.segAcc = newAcc(); run.seg = next;
  live.mode = next.kind; showMode(live.lightOn ? live.mode : 'sand');
  const cur = store.get(RUN, sessionStorage) || {};
  store.set(RUN, { ...cur, segment: next.kind }, sessionStorage);
}
/** Every 5 minutes: the composite's cost by a burst at 3x (as section 3), the run's clock stopped meanwhile. */
async function longBurst(run, at) {
  busy = true;
  try {
    await pauseLive();
    const B = QUICK ? { small: 1, big: 3, rounds: 2 } : M.BURST, k = QUICK ? QUICK_SCALE : 1;
    const tg = G.makeTarget(device, view.w * 3 * k, view.h * 3 * k, format, 'light-test/long 3x'), pose = poseNow();
    const r = await G.burst(device, B, (enc, i) => light.bench(enc, tg, 'composite', { pose, uniforms: i === 0 }), 'light-test/long burst');
    tg.destroy();
    R.long.bursts.push({ phase: run.phase, t: at, ms: M.burstOf(r.smallMs, r.bigMs, B.small, B.big).ms });
  } catch (e) { fail('a burst in the long run: ' + String(e && e.message || e)); }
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
let hdr = null;
async function startHDR() {
  if (hdr || !device) return;
  hdr = { on: true };
  const sdrCv = $('c-sdr'), hdrCv = $('c-hdr');
  for (const c of [sdrCv, hdrCv]) { const r = c.getBoundingClientRect(); c.width = Math.round(r.width * view.dpr); c.height = Math.round(r.height * view.dpr); }
  R.hdr.media = matchMedia('(dynamic-range: high)').matches;
  R.hdr.limitTried = typeof CSS !== 'undefined' && CSS.supports && CSS.supports('dynamic-range-limit', 'standard') ? false : 'n/a: no dynamic-range-limit here';
  try {
    hdr.sdr = sdrCv.getContext('webgpu'); hdr.sdr.configure({ device, format, alphaMode: 'opaque' });
    hdr.hdr = hdrCv.getContext('webgpu');
    hdr.hdr.configure({ device, format: 'rgba16float', toneMapping: { mode: 'extended' }, alphaMode: 'opaque', colorSpace: 'srgb' });
    const cfg = hdr.hdr.getConfiguration ? hdr.hdr.getConfiguration() : null;
    R.hdr.echo = cfg ? { format: cfg.format, toneMapping: cfg.toneMapping ? { mode: cfg.toneMapping.mode } : 'none', colorSpace: cfg.colorSpace, alphaMode: cfg.alphaMode } : 'n/a: no getConfiguration';
    hdr.pS = await G.makePatches(device, format); hdr.pH = await G.makePatches(device, 'rgba16float');
    // (headless browsers cannot present a WebGPU canvas, and SwiftShader's GPU process stops if asked to: ?offscreen=1 configures them and draws nothing)
    if (OFFSCREEN) { log('brighter than white: the canvases configured, not drawn (offscreen)'); render(); return; }
    const t0 = nowMs();
    // (drawn only while section 5 is on screen and nothing is being measured: it is GPU work of its own)
    hdr.tick = () => {
      if (!hdr || !hdr.on) { if (hdr) hdr.ticking = false; return; }
      if (!busy && !document.body.classList.contains('measuring')) try { hdr.pS.draw(hdr.sdr.getCurrentTexture(), (nowMs() - t0) / 1000); hdr.pH.draw(hdr.hdr.getCurrentTexture(), (nowMs() - t0) / 1000); } catch (e) { /* (a canvas that cannot present) */ }
      setTimeout(() => requestAnimationFrame(hdr.tick), 30);
    };
    hdr.ticking = true;
    requestAnimationFrame(hdr.tick);
  } catch (e) {
    R.hdr.echo = 'n/a: ' + String(e && e.message || e).slice(0, 80);
    log('brighter than white: ' + R.hdr.echo);
  }
  render();
}
function answerHDR(v) { R.hdr.answer = v; log('brighter than white: ' + v); render(); }

/* ---------------------------------------------------------------------------------------- *
 *  6: the same picture (the probe scene)
 * ---------------------------------------------------------------------------------------- */
async function runProbe() {
  need();
  await pauseLive();
  measuring(true, 'Same picture: the probe scene');
  const PR = M.PROBE;
  let tg = null;
  try {
    const geo = P.makeGeometry(PR.q);
    const bore = new Float32Array(geo.HB + 2);
    for (let y = 0; y < bore.length; y++) bore[y] = y >= geo.HB ? 0 : P.profile(y / geo.HB, geo);
    light.setLights(SUN, null, 0);
    await light.setGlass(geo, P.profile);
    await light.setSize({ w: PR.w, h: PR.h, dpr: 1, cellPx: PR.s });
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
    const px = await G.readTexture(device, tg);
    R.probe.w = PR.w; R.probe.h = PR.h;
    R.probe.regions = M.regionMeans(px.bytes, px.w, px.h, px.bpr, /^bgra/.test(format)).map(r => ({ name: r.name, r: +r.r.toFixed(2), g: +r.g.toFixed(2), b: +r.b.toFixed(2), n: r.n }));
    log('the probe scene: ' + R.probe.regions.map(r => `${r.name} ${n(r.r, 0)},${n(r.g, 0)},${n(r.b, 0)}`).join('; '));
    // beside SwiftShader's, when its numbers for this light are kept here (tools/test/light-page-smoke.test.js --rebase)
    let base = null;
    try { const res = await fetch(new URL('./probe-baseline.json', import.meta.url), { cache: 'no-store' }); base = res.ok ? await res.json() : null; } catch (e) { base = null; }
    const vs = base && base.light === LIGHT_BUILD ? M.probeAgainst(R.probe.regions, base.regions) : null;
    R.probe.vs = vs ? { against: `${base.adapter} (light ${base.light})`, ...vs } : base ? `n/a: SwiftShader's numbers here are of light ${base.light}, not ${LIGHT_BUILD}` : 'n/a: no numbers of SwiftShader\'s here';
  } catch (e) { fail('the probe: ' + String(e && e.message || e)); }
  tg?.destroy();
  light.setLights(SUN, MOON, 0);
  await light.setGlass(glass.geo, P.profile);
  await light.setSize(sizeNow());
  live.slices = Infinity;
  measuring(false);
  resumeLive();
  render();
}

/* ---------------------------------------------------------------------------------------- *
 *  7: the results
 * ---------------------------------------------------------------------------------------- */
function snapshot() { return JSON.parse(JSON.stringify({ ...R, verdicts: M.verdicts(R) }, (k, v) => (typeof v === 'number' && !Number.isFinite(v) ? String(v) : v))); }
function copyResults() {
  const text = M.resultsText(R);
  const ta = $('results-text');
  ta.value = text; ta.hidden = false;
  const byHand = () => { say('copy-note', 'Not copied: select the text below and copy it.'); try { ta.focus(); ta.setSelectionRange(0, text.length); } catch (e) { /* (optional) */ } };
  const copied = () => say('copy-note', 'Copied to the clipboard. The text is below too.');
  // the write must start inside the tap (iOS); success is said only once it has happened (lab/sand/main.mjs)
  let started = false;
  try {
    if (navigator.clipboard?.writeText) { navigator.clipboard.writeText(text).then(copied, () => fallbackCopy(ta) ? copied() : byHand()); started = true; }
  } catch (e) { started = false; }
  if (!started) { if (fallbackCopy(ta)) copied(); else byHand(); }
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
function measuring(on, text = '') {
  document.body.classList.toggle('measuring', on);
  $('busy').hidden = !on;
  if (on) { stopNow = false; say('busy-text', text); }
}
function bindUI() {
  const on = (id, f) => { const e = $(id); if (e) e.addEventListener('click', f); };
  on('b-loss', () => runLoss());
  on('b-kept-yes', () => keptResolve && keptResolve('yes'));
  on('b-kept-no', () => keptResolve && keptResolve('no'));
  on('b-rhythm', () => runRhythm());
  on('b-costs', () => runCosts());
  on('b-long', () => runLong());
  on('b-stop', () => { stopNow = true; });
  on('b-probe', () => runProbe());
  on('b-copy', () => copyResults());
  on('b-copy-top', () => { copyResults(); $('s7').scrollIntoView(); });
  on('b-quick', async () => { await runRhythm(); await runCosts(); await runProbe(); $('s7').scrollIntoView(); });
  for (const v of ['yes', 'no', 'not sure']) on('b-hdr-' + v.replace(' ', '-'), () => answerHDR(v));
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
      if (!e.isIntersecting) { if (hdr) hdr.on = false; continue; }
      if (!hdr) startHDR();
      else if (hdr.tick) { hdr.on = true; if (!hdr.ticking) { hdr.ticking = true; requestAnimationFrame(hdr.tick); } }
    }
  }, { threshold: 0.3 });
  io.observe($('s5'));
  window.addEventListener('resize', () => layout());
  document.addEventListener('visibilitychange', async () => {
    log(document.hidden ? 'hidden' : 'shown');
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
    ['lose the device', lo.rebuildMs ? `kept: ${lo.kept}; probe: ${lo.probe}; rebuilt in ${n(lo.rebuildMs, 0)} ms` : 'not tried']]);
  const f = d.features && typeof d.features === 'object' ? d.features : {};
  rowsInto('r-device', [['WebGPU', d.gpu ? 'yes' : 'no'], ['adapter', d.adapter && typeof d.adapter === 'object' ? [d.adapter.vendor, d.adapter.architecture, d.adapter.device, d.adapter.description].filter(Boolean).join(' ') || '(no name)' : String(d.adapter)],
    ['a fallback adapter', String(d.fallback)], ['shader-f16', String(f['shader-f16'])], ['timestamp-query', String(f['timestamp-query'])],
    ['float32-filterable', String(f['float32-filterable'])], ['rg11b10ufloat-renderable', String(f['rg11b10ufloat-renderable'])],
    ['canvas format', String(d.format)], ['requestDevice', String(d.deviceError)], ['HDR display', String(d.hdrMedia)], ['P3', String(d.p3)],
    ['pixels a CSS px', n(d.dpr, 2)], ['screen', d.screen && d.screen.w ? d.screen.w + ' x ' + d.screen.h : '-'], ['viewport', d.viewport && d.viewport.w ? d.viewport.w + ' x ' + d.viewport.h : '-'],
    ['Real sand here', d.realWhy ? d.realWhy.says : '-']]);
  rowsInto('r-rhythm', rh.kind ? [['median', n(rh.median, 2) + ' ms'], ['p95', n(rh.p95, 2) + ' ms'], ['so', rh.kind === 'other' ? n(rh.hz, 0) + ' a second' : rh.kind + ' a second' + (rh.lowPower ? ' (Low Power Mode?)' : '')]] : [['not measured', '']]);
  const cr = [];
  for (const x of c.composite || []) cr.push([`composite ${x.scale}x ${x.precision} ${x.optics}`, typeof x.ms === 'number' ? n(x.ms, 3) + ' ms' : String(x.ms)]);
  if (c.bakeSlice) cr.push(['a bake slice', n(c.bakeSlice.ms, 3) + ' ms'], ['a caustic slice', n(c.causticSlice.ms, 3) + ' ms'], ['the shadow map', n(c.shadow.ms, 3) + ' ms']);
  if (c.substep) cr.push(['Real sand\'s substep', `${n(c.substep.ms, 3)} ms (${c.substep.points} points)`], ['its grains drawn', n(c.grains && c.grains.ms, 3) + ' ms']);
  if (c.submits) cr.push(['one submit a frame / two', `${n(c.submits.one, 3)} / ${n(c.submits.two, 3)} ms: ${n(c.submits.extraPct, 1)} % more`]);
  if (c.blur) cr.push(['the panel\'s blur (estimated)', `${n(c.blur.costMs, 2)} ms a frame${c.blur.breaks ? ', breaks the rhythm' : ''}`]);
  if (c.sweepSays) cr.push(['the sweep says', c.sweepSays]);
  if (c.timestamps) cr.push(['timestamp-query', c.timestamps.offered ? c.timestamps.passes.map(p => `${p.label} ${n(p.ms, 3)}`).join(', ') : 'not offered']);
  rowsInto('r-costs', cr.length ? cr : [['not measured', '']]);
  for (const b of document.querySelectorAll('#shapes button')) b.classList.toggle('on', b.dataset.val === prefs.shape);
  for (const b of document.querySelectorAll('#grains button')) b.classList.toggle('on', b.dataset.val === prefs.grain);
  renderLong();
  const h = R.hdr;
  rowsInto('r-hdr', [['your answer', h.answer || '-'], ['the canvas says', typeof h.echo === 'object' && h.echo ? JSON.stringify(h.echo) : String(h.echo)], ['HDR display (media query)', String(h.media)]]);
  const pv = R.probe.vs;
  rowsInto('r-probe', R.probe.regions ? R.probe.regions.map(r => [r.name, `${n(r.r, 0)}, ${n(r.g, 0)}, ${n(r.b, 0)}`])
    .concat([['against SwiftShader', pv && typeof pv === 'object' ? `largest ${n(pv.worst.d, 1)} at ${pv.worst.name}, mean ${n(pv.mean, 1)}` : String(pv)]]) : [['not rendered', '']]);
  const left = M.missing(R);
  say('r-left', left.length ? `${left.length} fields not filled yet` : 'Every field is filled.');
  showBuild();
}
function renderLong() {
  const lg = R.long, rows = [['glass', `${P.SHAPES[prefs.shape] ? P.SHAPES[prefs.shape].name : prefs.shape}, Grain ${prefs.grain}` + (lg.heaviest ? `; then the heaviest: ${lg.heaviest.shape}` : '')]];
  if (lg.ended) rows.push(['state', lg.ended], ['screen wake lock', String(lg.wakeLock)]);
  for (const m of (lg.minutes || []).slice(-6)) rows.push([`${m.phase} minute ${m.minute}`, `${n(m.substepsPerS, 0)} substeps/s, sim/real ${n(m.simReal, 2)}, skipped ${m.skipped}, rhythm ${n(m.rafMedian, 1)} ms`]);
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

boot().catch(e => { console.error(e); fail('boot: ' + String(e && e.message || e)); readyReject(e); });
