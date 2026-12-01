/*
 * Hourglass light lab — the still renderer (light plan B.8, A2b): a module Worker that draws a still
 * (still-scene.mjs) with the engine into textures, reads them back by copyTextureToBuffer and
 * answers with a PNG and the still's metrics. No page in here: the engine runs as a native host
 * would run it (B.5), and a still takes as long as it takes without holding a page's frames.
 *
 *   in:   { id, still, sand }        still: a still's JSON; sand: its sand layer's PNG (bytes), when
 *                                    still.sand names one (A1's snapshots: premultiplied, the glass
 *                                    frame, written into the engine's sand layer as they are)
 *   out:  { id, progress }           a line on what it is doing
 *         { id, ok: true, png, mask, metrics }   png: the still (RGBA8 PNG bytes); mask: the
 *                                    composite's DEBUG 1 picture (r the glass, g a part, b the card)
 *         { id, ok: false, error }
 *
 * The work is cut into submits each awaited (a software adapter's long submit loses the device): the
 * work due (occupancy, shadow maps, the bakes, the env, the caustics' slices) in rounds into a
 * one-pixel target, then the composite in bands of rows. One device and one light serve every
 * still the Worker is given.
 * License: GPL-3.0-or-later.
 */
import '../../glass/shapes.js';
import './engine/profile.js';
import './engine/pose.js';
import { createLight, LIGHT_BUILD, OPTICS } from './engine/light.mjs';
import { resolveStill, meanSandColor, stillMetrics } from './still-scene.mjs';
import { encodePNG, decodePNG } from './png.mjs';

export const STILLS_BUILD = 'stills-1';

let device = null, light = null, lost = null;
const errors = [];

async function ensure(progress) {
  if (device && !lost) return;
  if (!self.navigator || !navigator.gpu) throw new Error('no WebGPU in this Worker');
  const ad = await navigator.gpu.requestAdapter();
  if (!ad) throw new Error('no WebGPU adapter');
  device = await ad.requestDevice();
  lost = null;
  device.lost.then(i => { lost = `${i.reason}: ${i.message}`; });
  device.addEventListener('uncapturederror', e => errors.push(`uncaptured: ${e.error.message}`));
  progress('device');
  light = await createLight({ device, format: 'rgba8unorm', onError: m => errors.push(m) });
  progress(`engine ${LIGHT_BUILD}`);
}

/** Two beds of sand in the bulbs, drawn into the layer (the probe's, when a still names no snapshot). */
function syntheticSand(st, geo, P) {
  const data = new Uint8Array(st.w * st.h * 4), c = st.cellToTexel;
  for (let v = 0; v < st.h; v++) for (let u = 0; u < st.w; u++) {
    const x = (u + 0.5 - c.x0) / c.scaleX, y = (c.y0 - (v + 0.5)) / c.scaleY, a = Math.abs(y) / geo.HB;
    const r = P.profile(Math.min(a, 1), geo);
    const bed = (y < -0.55 * geo.HB && Math.abs(x) < r - 1) || (y > 0.08 * geo.HB && y < 0.45 * geo.HB && Math.abs(x) < r - 1);
    if (bed) { const i = 4 * (v * st.w + u); data[i] = 214; data[i + 1] = 176; data[i + 2] = 120; data[i + 3] = 255; }
  }
  return data;
}

/** Draw the frame's rows in bands into one picture (RGBA8, Wd x Hd). */
async function bands(pose, now, Wd, Hd, band) {
  const tex = device.createTexture({ label: 'stills/band', size: [Wd, band], format: 'rgba8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });
  const view = tex.createView();
  const bpr = Math.ceil(Wd * 4 / 256) * 256;
  const rb = device.createBuffer({ label: 'stills/readback', size: bpr * band, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  const px = new Uint8Array(Wd * Hd * 4);
  try {
    for (let y0 = 0; y0 < Hd; y0 += band) {
      const rows = Math.min(band, Hd - y0), enc = device.createCommandEncoder({ label: 'stills/band' });
      light.encode(enc, { view, width: Wd, height: band }, pose, { now, sandMoved: false, slices: 0, tile: { x: 0, y: y0, w: Wd, h: Hd } });
      enc.copyTextureToBuffer({ texture: tex }, { buffer: rb, bytesPerRow: bpr }, [Wd, band]);
      device.queue.submit([enc.finish()]);
      await rb.mapAsync(GPUMapMode.READ);
      const raw = new Uint8Array(rb.getMappedRange());
      for (let y = 0; y < rows; y++) px.set(raw.subarray(y * bpr, y * bpr + Wd * 4), (y0 + y) * Wd * 4);
      rb.unmap();
      if (lost) throw new Error(`the device was lost: ${lost}`);
    }
  } finally { tex.destroy(); rb.destroy(); }
  return px;
}

async function counters() {
  const ins = light.inspect();
  if (!ins.causticSums) return null;
  const r = device.createBuffer({ size: 4 * ins.counters.length, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  const enc = device.createCommandEncoder();
  enc.copyBufferToBuffer(ins.causticSums, ins.counterOffset, r, 0, 4 * ins.counters.length);
  device.queue.submit([enc.finish()]);
  await r.mapAsync(GPUMapMode.READ);
  const c = new Int32Array(r.getMappedRange().slice(0));
  r.unmap(); r.destroy();
  return Object.fromEntries(ins.counters.map((k, i) => [k, Math.round(c[i] / ins.countScale * 100) / 100]));
}

export async function renderStill(stillIn, sandPng, progress = () => {}) {
  const T0 = performance.now(), ms = {};
  const lap = (k, t) => { ms[k] = Math.round(performance.now() - t); };
  errors.length = 0;
  const s = resolveStill(stillIn);
  let t = performance.now();
  await ensure(progress);
  lap('device', t);
  const P = self.HourglassPhysics, Po = self.HourglassLight.pose;
  const geo = P.makeGeometry(s.glass.q, s.glass.shape);
  t = performance.now();
  await light.setScene(s.scene);
  await light.setQuality({ ...s.quality, debug: 0, raw: false });
  lap('quality', t);
  progress(`quality ${ms.quality} ms`);
  await light.setGlass(geo, P.profile);
  // the sand layer: a snapshot's bytes as they are, at its own size
  let sand = null;
  if (s.sand && s.sand.name) {
    if (!sandPng) throw new Error(`the still names the sand "${s.sand.name}": give its PNG`);
    sand = await decodePNG(sandPng);
  }
  const { w, h, dpr } = s.size, Wd = Math.round(w * dpr), Hd = Math.round(h * dpr);
  const scale = s.pose.scale || Math.min(0.94 * w / geo.AW, 0.86 * h / geo.AH);
  await light.setSize({ w, h, dpr, cellPx: scale, sand: sand ? { w: sand.w, h: sand.h } : null });
  light.setLights(s.lights.a, s.lights.b, s.lights.mix);
  const st = light.sandTarget();
  let layer = null;
  if (sand) layer = sand.rgba;
  else if (s.sand && s.sand.synthetic) layer = syntheticSand(st, geo, P);
  if (layer) device.queue.writeTexture({ texture: st.texture }, layer, { bytesPerRow: st.w * 4 }, [st.w, st.h]);
  const sandColor = s.sandColor || (layer && meanSandColor(layer)) || [0.62, 0.42, 0.20];
  await light.setInputs({ edge: s.edge, sandColor, glow: s.glow, alpha: s.alpha, sandTurned: !!(s.sand && s.sand.turned), spill: s.spill });
  const home = s.pose.home || { cx: w / 2, cy: h / 2 };
  const pose = Po.poseFor({ mode: s.pose.mode, geo, frame: s.scene.frame === 'ring' ? 'ring' : s.scene.frame === 'frame', angle: s.pose.angle,
    base: s.pose.base, omega: s.pose.omega, roll: s.pose.roll, body: { px: 0, py: 0 }, zkNow: s.pose.zkNow, scale, home,
    box: { w: geo.AW * scale, h: geo.AH * scale }, view: { w, h }, kfHold: 1, dtMs: 16 });
  if (s.pose.pull !== 1) pose.camera.s *= s.pose.pull;
  // the work due, in rounds of a few slices, into a one-pixel target
  t = performance.now();
  const one = device.createTexture({ label: 'stills/one', size: [1, 1], format: 'rgba8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT });
  const oneView = one.createView();
  let now = 0, rounds = 0;
  do {
    const enc = device.createCommandEncoder({ label: 'stills/round' });
    light.encode(enc, { view: oneView, width: 1, height: 1 }, pose, { now, sandMoved: rounds === 0, slices: rounds === 0 ? 0 : s.render.slices, tile: { x: 0, y: 0, w: Wd, h: Hd } });
    device.queue.submit([enc.finish()]);
    await device.queue.onSubmittedWorkDone();
    if (lost) throw new Error(`the device was lost: ${lost}`);
    now += 250; rounds++;
    if (rounds % 8 === 0) progress(`work due: round ${rounds}, ${light.stats().slicesPending} slices to go`);
  } while (light.stats().slicesPending > 0 && rounds < 2000);
  one.destroy();
  now += 1000;      // (the caustics' fade in, whole)
  lap('due', t);
  const counts = await counters();
  progress(`work due ${ms.due} ms in ${rounds} rounds`);
  // the composite, in bands
  t = performance.now();
  const px = await bands(pose, now, Wd, Hd, s.render.band);
  lap('composite', t);
  progress(`composite ${ms.composite} ms`);
  let mask = null;
  if (s.render.mask) {
    t = performance.now();
    await light.setQuality({ debug: 1 });
    mask = await bands(pose, now, Wd, Hd, s.render.band);
    await light.setQuality({ debug: 0 });
    lap('mask', t);
  }
  const stats = light.stats();
  const metrics = {
    still: s.name, about: s.about, build: LIGHT_BUILD, stills: STILLS_BUILD, size: { w, h, dpr, Wd, Hd },
    optics: stats.quality.optics, opticsNames: Object.keys(OPTICS).filter(k => stats.quality.optics & OPTICS[k]),
    pose, sandColor, sand: s.sand,
    ...stillMetrics(px, Wd, Hd, { edge: s.edge, dpr, mask }),
    caustics: { counters: counts, made: stats.caustics.map(c => c.made), frame: stats.caustics[0].frame },
    engine: { bytes: Math.round(stats.bytes), errors: stats.errors, frames: stats.frames, rounds },
    errors: errors.slice(0, 20)
  };
  t = performance.now();
  const png = await encodePNG(Wd, Hd, px, { Software: `hourglass light ${LIGHT_BUILD} ${STILLS_BUILD}`, Still: s.name });
  const maskPng = mask ? await encodePNG(Wd, Hd, mask, { Still: `${s.name} mask` }) : null;
  lap('png', t);
  ms.total = Math.round(performance.now() - T0);
  metrics.ms = ms;
  return { png, mask: maskPng, metrics };
}

self.onmessage = async (ev) => {
  const { id, still, sand } = ev.data || {};
  const progress = m => self.postMessage({ id, progress: m });
  try {
    const out = await renderStill(still, sand ? new Uint8Array(sand) : null, progress);
    const transfer = [out.png.buffer].concat(out.mask ? [out.mask.buffer] : []);
    self.postMessage({ id, ok: true, png: out.png, mask: out.mask, metrics: out.metrics }, transfer);
  } catch (e) {
    self.postMessage({ id, ok: false, error: String((e && e.stack) || e), errors: errors.slice(0, 20) });
  }
};
