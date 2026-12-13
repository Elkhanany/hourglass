/*
 * Hourglass light engine (light plan B.2, B.3; step 1: A2a's core, A2b's optics). One sun (the light
 * look) or moon (the dark look) lighting a small room, the glass and its frame, drawn with the sand
 * layer into the host's target in one composite; the smooth bake and the shadow map behind it; by
 * OPTICS bit the glass's optics (bends, reflections, bands, dispersion), the caustics (photons in
 * slices once the glass rests), the reflection environment, the sand's tinted shadow.
 *
 *   createLight({ device, format, features, onError, quality }) -> Promise<light>   the start set compiled
 *                                    (its composite at quality's optics; their env and caustics at a setQuality)
 *   light.setScene(scene)            the room, the window, the sun path, the frame, the finish (scene.mjs)
 *   light.setGlass(record)           a glass record (profile.js glassRecord), or (geo, profile)
 *   light.setLights(a, b, mix)       two light states and the second's share (the look fade)
 *   light.setQuality(q) -> Promise   { optics (bits or a level), precision 'f32'|'f16', shadowSize, causticSpacing,
 *                                    causticTexel, photonsPerSlice, excessGain, hdr, ... }
 *   light.setSize({ w, h, dpr, cellPx, sand }) -> Promise   CSS size, DPR; the sand layer is made aside
 *   light.setInputs({ cracks, spill, sandTurned, edge, alpha: { glass, sand, spill, shadow }, sandColor, glow })
 *   light.sandTarget() -> { texture, view, w, h, cellToTexel: { scale, scaleX, scaleY, x0, y0 }, format }
 *   light.sandLight(pose) -> { key, half, A, K, X, wrap, C, kw, kd, wd, tint, soft }
 *   light.encode(enc, target, pose, { now, sandMoved, slices, tile })   due work and the composite; records only
 *                                    (tile { x, y, w, h }: the target is a band of a w x h frame at x, y: stills)
 *   light.bench(enc, target, job, opts)   the test page's bursts ('composite', 'bake', 'bake-slice', 'shadow', 'caustic-slice')
 *   light.stats() -> { passes, slicesPending, bytes, errors, caustics, env, ... };  light.inspect() (tests and
 *                                    stills: the caustics' sums, textures and state per set);  light.rebuild(device);  light.destroy()
 * pose = { camera: { cx, cy, s, roll }, glass: { x, y, theta, k } }, from pose.js.
 *
 * Inside: no page, no window, no navigator, no fetch, no frames, no DPR of its own, no timers or
 * clocks (the host gives `now`). WGSL as strings. Every GPU object is labelled light/... The fence
 * (B.2, "Faults are fenced"): everything that can fail is made inside error scopes before it is used
 * and used only once its scopes came back clean; what a change makes new is made aside, as a whole
 * set, and swapped in between frames (at the next encode or sandTarget); encode prepares (what is
 * due, the uniforms), then only records passes, and never makes a GPU object (but a view of a
 * target it has not seen). A failure is told to onError, counted, and leaves the set in use as it was.
 * License: GPL-3.0-or-later.
 */
import './profile.js';
import './pose.js';
import { defaultScene, sceneProblems, lightProblems, mixLights, designWindow, FINISHES } from './scene.mjs';
import { header, UNIFORMS, GROUP0, COMMON, FULLSCREEN, FRAME_AT, LIGHT_AT, LIGHTS_AT, LIGHT_VEC4, FRAME_BYTES, OPTICS, OPTICS_LEVELS, opticsBits } from './wgsl/common.mjs';
import { LATHE } from './wgsl/lathe.mjs';
import { ATLAS, ROOM_GEOMETRY, ROOM_LIGHT, ROOM_SHADING } from './wgsl/room.mjs';
import { GLASS, GLASS_TRACE } from './wgsl/glass.mjs';
import { SHADOW_CAST, SHADOW_FRAME, SHADOW_RAW, SHADOW_MIP, SHADOW_SOFT } from './wgsl/shadow.mjs';
import { BAKE } from './wgsl/bake.mjs';
import { OCCUPANCY } from './wgsl/occupancy.mjs';
import { COMPOSITE } from './wgsl/composite.mjs';
import { SAND_BODY, sand3dTail, sand3dHeader, sand3dKey, sand3dGridGroups, sand3dPatch } from './wgsl/sand3d.mjs';
import { ENV, ENV_SIZE, ENV_MIPS } from './wgsl/env.mjs';
import { CAUSTIC_PHOTON, CAUSTIC_RESOLVE, CAUSTIC_TEX, SPLAT_SCALE, COUNT_SCALE, COUNTERS } from './wgsl/caustics.mjs';

const Profile = globalThis.HourglassLight.profile;
const Pose = globalThis.HourglassLight.pose;

export const LIGHT_BUILD = 'optics-1';
export const LIGHT_KIND = 'engine';
export { OPTICS, OPTICS_LEVELS, ENV_SIZE, CAUSTIC_TEX, SPLAT_SCALE, COUNT_SCALE, COUNTERS };

/** The smooth bake's slices: bands of the atlas's rows. */
export const BAKE_SLICES = 16;
/** The sand's part of the shadow map: at most this often (ms). */
const SAND_SHADOW_MS = 500;
/** The veil (C6): how much wider the penumbra grows (rad) and how much of the direct light it takes. */
const VEIL_SPREAD = 0.22, VEIL_DIRECT = 0.6;
/** The edge rule's band (CSS px), as --rim (styles.css:173). */
const EDGE_BAND = 96;
const SPILL_BINS = 1024;
const RF = 'rgba16float';
/** The glass's index and its spread each way (DISPERSION; the WGSL's N_GLASS, N_SPREAD). */
const N_GLASS = 1.5, N_SPREAD = 0.004;
/** The caustics: out in this long when the glass moves, back over this long once made again; a refresh while the sand flows at most this often (ms). */
const CAUSTIC_OUT_MS = 150, CAUSTIC_IN_MS = 400, CAUSTIC_SETTLE_MS = 150, CAUSTIC_REFRESH_MS = 2000;
/** The env's texel at level 0 (rad): the octahedral map's 4 pi sr over its texels. */
const ENV_TEXEL = Math.sqrt(4 * Math.PI) / ENV_SIZE;

/** A pipeline's WGSL: the shared parts and its own (f16: the composite's colours in f16; sand3d: the trial's body, wgsl/sand3d.mjs). */
export function wgslFor(kind, f16 = false, sand3d = false) {
  const base = header(f16) + UNIFORMS + GROUP0 + COMMON + FULLSCREEN + LATHE + ROOM_GEOMETRY;
  switch (kind) {
    case 'composite': {
      const t = base + ROOM_LIGHT + GLASS + SHADOW_CAST + ROOM_SHADING + GLASS_TRACE + COMPOSITE;
      return sand3d ? sand3dPatch(t) : t;
    }
    case 'sandBody': return base + OCCUPANCY + SAND_BODY;
    case 'shadowRaw': return base + GLASS + SHADOW_CAST + SHADOW_FRAME + SHADOW_RAW;
    case 'shadowMip': return base + SHADOW_MIP;
    case 'shadowSoft': return base + SHADOW_FRAME + SHADOW_SOFT;
    case 'bake': return base + ROOM_LIGHT + BAKE;
    case 'occupancy': return base + OCCUPANCY;
    case 'env': return base + ROOM_LIGHT + ENV;
    case 'causticPhoton': return base + GLASS + SHADOW_CAST + CAUSTIC_PHOTON;
    case 'causticResolve': return base + CAUSTIC_RESOLVE;
    default: throw new Error(`light: no pipeline ${kind}`);
  }
}
/** Every pipeline's WGSL kind (the start set's, then those made after the first frame when the optics ask: the env, the caustics). */
export const PIPELINE_KINDS = Object.freeze(['composite', 'shadowRaw', 'shadowMip', 'shadowSoft', 'bake', 'occupancy', 'env', 'causticPhoton', 'causticResolve']);

/**
 * format: the target's (the canvas's). sandFormat: the sand layer's, Real sand's own canvas format (8-bit,
 * premultiplied); by default the target's when that is 8-bit, else rgba8unorm (a float target in a test).
 * quality: { optics, precision }, the composite the start set holds (the step's: B.2, "Start"; the core's
 * when left out); what those optics need beyond the start set, the env and the caustics, is made when a
 * setQuality asks for them, after the first frame.
 */
export async function createLight({ device, format, features = [], onError = null, sandFormat = null, quality = null } = {}) {
  if (!device || !format) throw new Error('createLight: a device and the target format are needed');
  const extra = quality ? Object.keys(quality).filter(k => k !== 'optics' && k !== 'precision') : [];
  if (extra.length) throw new Error(`createLight: a start quality has its optics and precision only, not ${extra.join(', ')} (those are setQuality's)`);
  const L = new Light(device, format, features, onError);
  L.sandFormat = sandFormat || (/^(bgra8unorm|rgba8unorm)$/.test(format) ? format : 'rgba8unorm');
  if (quality && quality.optics !== undefined) L.quality.optics = opticsBits(quality.optics);
  if (quality && quality.precision !== undefined) L.quality.precision = quality.precision;
  await L._build();
  return L;
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = a => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const scale = (a, k) => [a[0] * k, a[1] * k, a[2] * k];

/** An edge colour as the page shows it: bytes over 255 (from '#rrggbb', bytes, or 0-1 numbers rounded to bytes). */
function edgeOf(e) {
  let b;
  if (typeof e === 'string' && /^#[0-9a-f]{6}$/i.test(e)) b = [1, 3, 5].map(i => parseInt(e.slice(i, i + 2), 16));
  else if (Array.isArray(e) && e.length >= 3) b = e.slice(0, 3).map(v => (e.slice(0, 3).some(x => x > 1) ? v : v * 255));
  else throw new Error(`light: the edge colour ${JSON.stringify(e)} is no '#rrggbb' nor three numbers`);
  return b.map(v => Math.max(0, Math.min(255, Math.round(v))) / 255);
}

class Light {
  constructor(device, format, features, onError) {
    this.device = device; this.format = format; this.features = new Set(features || []);
    this.onError = typeof onError === 'function' ? onError : () => {};
    this.build = LIGHT_BUILD; this.kind = LIGHT_KIND;
    // what the host said, kept as data: rebuild makes everything again from it
    this.scene = defaultScene();
    this.glassRec = null;
    this.lights = { a: null, b: null, mix: 0 };
    this.quality = { optics: OPTICS_LEVELS.core, precision: 'f32', shadowSize: 512, scale: 1, glints: 'live', shadowRate: 2, hdr: false,
      causticSpacing: 0.5, causticTexel: 1.5, photonsPerSlice: 16384, excessGain: 1, debug: 0 };
    this.size = null;
    this.inputs = { cracks: null, spill: null, sandTurned: false, edge: edgeOf('#090a0c'), dither: true,
      alpha: { glass: 1, sand: 1, spill: 1, shadow: 1 }, sandColor: [0.62, 0.42, 0.20], glow: 0.10 };
    this.n = { passes: 0, errors: 0, frames: 0, swaps: 0 };
    this.errorList = [];
    this.cur = null; this.next = null;
    this.chain = Promise.resolve();
    this.frameF = new Float32Array(FRAME_BYTES / 4);
    this.views = new WeakMap();
    this.gen = { scene: 1, glass: 0, sand: 0, occ: 0, spill: 0 };
    this.per = [0, 1].map(() => ({ lightKey: '', bakeKey: '', bakeLeft: 0, bakeFront: 0, bakeEver: false, shadowKey: '', sm: null,
      envKey: '', envEver: false, caus: Light._causState() }));
    this.occAt = -Infinity; this.occGen = -1; this.occCount = 0;
    this.spillKey = '';
    this.causOwner = -1;
  }

  /** A light set's caustics as shown and as being made (see _dueCaustics). */
  static _causState() {
    return { base: '', shownBase: '', shownSand: -1, job: null, front: 0, level: 0, mix: 1, fadeIn: false, frame: null, made: false,
      madeAt: -Infinity, lastNow: null, poseKey: '', poseSince: -Infinity, counts: null };
  }

  /* ---- the fence ---------------------------------------------------------------- */
  _fail(what, e) {
    const msg = `light/${what}: ${String(e && e.message || e)}`;
    this.n.errors++;
    if (this.errorList.length < 20) this.errorList.push(msg);
    try { this.onError(msg); } catch (x) { /* the host's own */ }
    return msg;
  }
  /**
   * make() runs at once and may return a promise (pipelines); its scopes are popped right after it,
   * so they hold this light's calls only. A pipeline that fails says so by its promise.
   */
  async _scoped(what, make) {
    const d = this.device;
    d.pushErrorScope('out-of-memory'); d.pushErrorScope('validation'); d.pushErrorScope('internal');
    let out, thrown = null;
    try { out = make(); } catch (e) { thrown = e; }
    const pi = d.popErrorScope(), pv = d.popErrorScope(), po = d.popErrorScope();
    let res = null;
    try { res = await out; } catch (e) { thrown = thrown || e; }
    const [ei, ev, eo] = await Promise.all([pi, pv, po]);
    const err = thrown || ev || eo || ei;
    if (err) throw new Error(this._fail(what, err));
    return res;
  }
  async _module(label, code) {
    const m = await this._scoped(label, () => this.device.createShaderModule({ label: `light/${label}`, code }));
    const info = m.getCompilationInfo ? await m.getCompilationInfo() : { messages: [] };
    const errs = info.messages.filter(x => x.type === 'error');
    if (errs.length) throw new Error(this._fail(label, errs.map(x => `${x.lineNum}:${x.linePos} ${x.message}`).join('; ')));
    return m;
  }

  /* ---- the start set ---------------------------------------------------------------- */
  async _build() {
    const d = this.device, S = GPUShaderStage, U = GPUBufferUsage, T = GPUTextureUsage;
    const st = this.st = { variants: new Map(), bytes: 0 };
    await this._scoped('layouts', () => {
      const tex = (binding, vis = S.FRAGMENT) => ({ binding, visibility: vis, texture: { sampleType: 'float' } });
      const uni = binding => ({ binding, visibility: S.FRAGMENT, buffer: { type: 'uniform' } });
      st.g0 = d.createBindGroupLayout({ label: 'light/group 0 layout', entries: [
        { binding: 0, visibility: S.FRAGMENT | S.COMPUTE, buffer: { type: 'uniform' } },
        { binding: 1, visibility: S.FRAGMENT | S.COMPUTE, sampler: { type: 'filtering' } },
        { binding: 2, visibility: S.FRAGMENT | S.COMPUTE, buffer: { type: 'read-only-storage' } },
        { binding: 3, visibility: S.FRAGMENT | S.COMPUTE, buffer: { type: 'read-only-storage' } }] });
      st.gComp = d.createBindGroupLayout({ label: 'light/composite layout', entries: [0, 1, 2, 3, 4, 5].map(i => tex(i)).concat([
        { binding: 6, visibility: S.FRAGMENT, buffer: { type: 'read-only-storage' } }], [7, 8, 9, 10, 11, 12].map(i => tex(i)), [
        { binding: 13, visibility: S.FRAGMENT, buffer: { type: 'read-only-storage' } }]) });
      st.gEnv = d.createBindGroupLayout({ label: 'light/env layout', entries: [uni(0)] });
      st.gPhoton = d.createBindGroupLayout({ label: 'light/caustic photons layout', entries: [
        { binding: 0, visibility: S.COMPUTE, buffer: { type: 'uniform' } },
        { binding: 1, visibility: S.COMPUTE, buffer: { type: 'storage' } },
        { binding: 2, visibility: S.COMPUTE, buffer: { type: 'read-only-storage' } }] });
      st.gResolve = d.createBindGroupLayout({ label: 'light/caustic resolve layout', entries: [uni(0),
        { binding: 1, visibility: S.FRAGMENT, buffer: { type: 'read-only-storage' } }] });
      st.gRaw = d.createBindGroupLayout({ label: 'light/shadow raw layout', entries: [uni(0), { binding: 1, visibility: S.FRAGMENT, buffer: { type: 'read-only-storage' } }] });
      st.gTex = d.createBindGroupLayout({ label: 'light/shadow mip layout', entries: [uni(0), tex(1)] });
      st.gBake = d.createBindGroupLayout({ label: 'light/bake layout', entries: [uni(0)] });
      st.gOcc = d.createBindGroupLayout({ label: 'light/occupancy layout', entries: [
        { binding: 0, visibility: S.COMPUTE, texture: { sampleType: 'float' } },
        { binding: 1, visibility: S.COMPUTE, buffer: { type: 'storage' } }] });
      const pl = (label, g) => d.createPipelineLayout({ label: `light/${label} pipeline layout`, bindGroupLayouts: [st.g0, g] });
      st.plComp = pl('composite', st.gComp); st.plRaw = pl('shadow raw', st.gRaw); st.plTex = pl('shadow', st.gTex);
      st.plBake = pl('bake', st.gBake); st.plOcc = pl('occupancy', st.gOcc);
      st.plEnv = pl('env', st.gEnv); st.plPhoton = pl('caustic photons', st.gPhoton); st.plResolve = pl('caustic resolve', st.gResolve);
      st.sampler = d.createSampler({ label: 'light/sampler', magFilter: 'linear', minFilter: 'linear', mipmapFilter: 'linear',
        addressModeU: 'clamp-to-edge', addressModeV: 'clamp-to-edge' });
      st.frameBuf = d.createBuffer({ label: 'light/frame uniforms', size: FRAME_BYTES, usage: U.UNIFORM | U.COPY_DST });
      st.spillBuf = d.createBuffer({ label: 'light/spill', size: SPILL_BINS * 4, usage: U.STORAGE | U.COPY_DST });
      st.noCracks = d.createTexture({ label: 'light/no cracks', size: [1, 1], format: 'rgba8unorm', usage: T.TEXTURE_BINDING | T.COPY_DST });
      d.queue.writeTexture({ texture: st.noCracks }, new Uint8Array(4), { bytesPerRow: 4 }, [1, 1]);
      st.noCracksView = st.noCracks.createView({ label: 'light/no cracks view' });
      // the bakes: two per light set (the one in use and the one being made), and their passes' uniforms
      st.bake = [0, 1].map(s => [0, 1].map(k => {
        const t = d.createTexture({ label: `light/bake ${'AB'[s]}${k}`, size: [ATLAS.w, ATLAS.h], format: RF, usage: T.RENDER_ATTACHMENT | T.TEXTURE_BINDING });
        return { tex: t, view: t.createView({ label: `light/bake ${'AB'[s]}${k} view` }) };
      }));
      st.bytes += 4 * ATLAS.w * ATLAS.h * 8 + FRAME_BYTES + SPILL_BINS * 4;
      st.bakeUni = [0, 1].map(s => {
        const b = d.createBuffer({ label: `light/bake ${'AB'[s]} pass`, size: 16, usage: U.UNIFORM | U.COPY_DST });
        d.queue.writeBuffer(b, 0, new Uint32Array([s, 0, 0, 0]));
        return b;
      });
      st.bakeGroups = [0, 1].map(s => d.createBindGroup({ label: `light/bake ${'AB'[s]} group`, layout: st.gBake, entries: [{ binding: 0, resource: { buffer: st.bakeUni[s] } }] }));
      // the reflection environments: one a light set, an octahedral map with its mips (small: made with the bake)
      st.env = [0, 1].map(s => {
        const t = d.createTexture({ label: `light/env ${'AB'[s]}`, size: [ENV_SIZE, ENV_SIZE], format: RF, mipLevelCount: ENV_MIPS, usage: T.RENDER_ATTACHMENT | T.TEXTURE_BINDING });
        const lv = [];
        for (let l = 0; l < ENV_MIPS; l++) lv.push(t.createView({ label: `light/env ${'AB'[s]} level ${l}`, baseMipLevel: l, mipLevelCount: 1 }));
        const uni = (label, a) => { const b = d.createBuffer({ label, size: 16, usage: U.UNIFORM | U.COPY_DST }); d.queue.writeBuffer(b, 0, a); return b; };
        const f = (set, sz, lod) => { const x = new ArrayBuffer(16); new Uint32Array(x, 0, 1)[0] = set; new Float32Array(x, 4, 3).set([sz, lod, ENV_MIPS]); return x; };
        const passUni = uni(`light/env ${'AB'[s]} pass`, f(s, ENV_SIZE, 0));
        const mipUni = [];
        for (let l = 1; l < ENV_MIPS; l++) mipUni.push(uni(`light/env mip ${'AB'[s]} ${l} pass`, f(s, ENV_SIZE >> l, l)));
        return { tex: t, lv, view: t.createView({ label: `light/env ${'AB'[s]} view` }), passUni, mipUni,
          group: d.createBindGroup({ label: `light/env ${'AB'[s]} group`, layout: st.gEnv, entries: [{ binding: 0, resource: { buffer: passUni } }] }),
          mipGroups: mipUni.map((b, i) => d.createBindGroup({ label: `light/env mip ${'AB'[s]} ${i + 1} group`, layout: st.gTex, entries: [
            { binding: 0, resource: { buffer: b } }, { binding: 1, resource: lv[i] }] })) };
      });
      st.bytes += 2 * ENV_SIZE * ENV_SIZE * 8 * 4 / 3;
      // (until the caustics are asked for: a texture of none in their bindings)
      st.noCaus = d.createTexture({ label: 'light/no caustics', size: [1, 1], format: RF, usage: T.TEXTURE_BINDING });
      st.noCausView = st.noCaus.createView({ label: 'light/no caustics view' });
    });
    // the start set's pipelines
    const [mRaw, mMip, mSoft, mBake, mOcc] = await Promise.all(['shadowRaw', 'shadowMip', 'shadowSoft', 'bake', 'occupancy']
      .map(k => this._module(`${k} module`, wgslFor(k))));
    const frag = (module, entryPoint, label, layout) => d.createRenderPipelineAsync({ label: `light/${label}`, layout,
      vertex: { module, entryPoint: 'vsFull' }, fragment: { module, entryPoint, targets: [{ format: RF }] }, primitive: { topology: 'triangle-list' } });
    const pipes = await this._scoped('start pipelines', () => Promise.all([
      frag(mRaw, 'fsShadowRaw', 'shadow raw', st.plRaw), frag(mMip, 'fsShadowMip', 'shadow mip', st.plTex),
      frag(mSoft, 'fsShadowSoft', 'shadow soft', st.plTex), frag(mBake, 'fsBake', 'bake', st.plBake),
      d.createComputePipelineAsync({ label: 'light/occupancy', layout: st.plOcc, compute: { module: mOcc, entryPoint: 'csOccupancy' } })]));
    [st.pRaw, st.pMip, st.pSoft, st.pBake, st.pOcc] = pipes;
    st.active = await this._variant(this.quality.optics, this.quality.precision);
  }

  /** The composite for optics bits and a precision (made once, kept); raw and debug: tests and tools only. */
  async _variant(optics, precision, raw = false, debug = 0, sand3d = false) {
    const bits = opticsBits(optics), key = `${bits}:${precision}${raw ? ':raw' : ''}${debug ? ':debug' + debug : ''}${sand3d ? ':sand3d' : ''}`, st = this.st;
    if (st.variants.has(key)) return st.variants.get(key);
    const f16 = precision === 'f16';
    if (precision !== 'f32' && precision !== 'f16') throw new Error(this._fail('quality', `no precision ${precision} (f32 or f16)`));
    if (f16 && !this.device.features.has('shader-f16')) throw new Error(this._fail('quality', 'f16 needs the shader-f16 feature, which this device was not given'));
    st.modules = st.modules || new Map();
    const mk = precision + (sand3d ? ':sand3d' : '');
    let m = st.modules.get(mk);
    if (!m) { m = await this._module(`composite module ${mk}`, wgslFor('composite', f16, sand3d)); st.modules.set(mk, m); }
    const pipe = await this._scoped(`composite ${key}`, () => this.device.createRenderPipelineAsync({
      label: `light/composite ${bits} ${precision}`, layout: st.plComp,
      vertex: { module: m, entryPoint: 'vsFull' },
      fragment: { module: m, entryPoint: 'fsComposite', targets: [{ format: this.format }], constants: { OPTICS: bits, RAW_OUT: raw ? 1 : 0, DEBUG: debug } },
      primitive: { topology: 'triangle-list' } }));
    const v = { key, bits, precision, pipe };
    st.variants.set(key, v);
    return v;
  }
  /** What the optics need beyond the start set, made once (after the first frame, when a quality asks): the env's pipeline; the caustics' pipelines, accumulator and textures. */
  async _opticsParts(bits) {
    const st = this.st, d = this.device, T = GPUTextureUsage, U = GPUBufferUsage;
    const frag = (module, entryPoint, label, layout) => d.createRenderPipelineAsync({ label: `light/${label}`, layout,
      vertex: { module, entryPoint: 'vsFull' }, fragment: { module, entryPoint, targets: [{ format: RF }] }, primitive: { topology: 'triangle-list' } });
    if ((bits & OPTICS.ENV) && !st.pEnv) {
      const m = await this._module('env module', wgslFor('env'));
      st.pEnv = await this._scoped('env pipeline', () => frag(m, 'fsEnv', 'env', st.plEnv));
    }
    if ((bits & OPTICS.CAUSTICS) && !st.pPhoton) {
      const [mP, mR] = await Promise.all([this._module('caustic photons module', wgslFor('causticPhoton')), this._module('caustic resolve module', wgslFor('causticResolve'))]);
      const [pP, pR] = await this._scoped('caustic pipelines', () => Promise.all([
        d.createComputePipelineAsync({ label: 'light/caustic photons', layout: st.plPhoton, compute: { module: mP, entryPoint: 'csPhoton' } }),
        frag(mR, 'fsCausticResolve', 'caustic resolve', st.plResolve)]));
      const caus = await this._scoped('caustic set', () => {
        const N = CAUSTIC_TEX, accBytes = (3 * N * N + 8) * 4;
        const acc = d.createBuffer({ label: 'light/caustic sums', size: accBytes, usage: U.STORAGE | U.COPY_DST | U.COPY_SRC });
        const tex = [0, 1].map(s => [0, 1].map(k => {
          const t = d.createTexture({ label: `light/caustics ${'AB'[s]}${k}`, size: [N, N], format: RF, usage: T.RENDER_ATTACHMENT | T.TEXTURE_BINDING | T.COPY_SRC });
          return { tex: t, view: t.createView({ label: `light/caustics ${'AB'[s]}${k} view` }) };
        }));
        const job = [0, 1].map(s => d.createBuffer({ label: `light/caustics ${'AB'[s]} job`, size: 128, usage: U.UNIFORM | U.COPY_DST }));
        const resolveGroups = [0, 1].map(s => d.createBindGroup({ label: `light/caustic resolve ${'AB'[s]} group`, layout: st.gResolve, entries: [
          { binding: 0, resource: { buffer: job[s] } }, { binding: 1, resource: { buffer: acc } }] }));
        return { acc, accBytes, tex, job, resolveGroups, bytes: accBytes + 4 * N * N * 8 + 256 };
      });
      st.caus = caus; st.pPhoton = pP; st.pResolve = pR;
      st.bytes += caus.bytes;
      // the composite's groups and the photons' (the set's occupancy) are made again with the caustics' textures in them
      if (this.glassRec) await this._refresh('caustics');
    }
  }

  /** The trial's body pass (wgsl/sand3d.mjs), made once when a quality asks for sand3d. */
  async _sand3dParts() {
    const st = this.st;
    if (st.pBody) return;
    const m = await this._module('sand body module', wgslFor('sandBody'));
    st.pBody = await this._scoped('sand body pipeline', () => this.device.createComputePipelineAsync({ label: 'light/sand body', layout: st.plOcc, compute: { module: m, entryPoint: 'csSandBody' } }));
    // (the slice's low-pass grid, for the grains' layer tone: three passes after the body's)
    st.pGrid = [];
    for (const e of ['csSandGridBox', 'csSandGridH', 'csSandGridV'])
      st.pGrid.push(await this._scoped('sand grid pipeline', () => this.device.createComputePipelineAsync({ label: `light/sand grid ${e}`, layout: st.plOcc, compute: { module: m, entryPoint: e } })));
  }

  /* ---- what the host says ---------------------------------------------------------------- */
  setScene(scene) {
    const p = sceneProblems(scene);
    if (p.length) throw new Error(`light.setScene: ${p.join('; ')}`);
    const frameWas = this.scene.frame;
    this.scene = JSON.parse(JSON.stringify(scene));
    this.gen.scene++;
    this.roomC = null;
    // the frame's parts are the glass record's: made again here when the light was given the profile, else the host gives a new record
    if (this.glassRec && scene.frame !== frameWas) {
      if (this.geoGiven && this.profileGiven) return this.setGlass(this.geoGiven, this.profileGiven);
      this._fail('scene', `the glass record was made for the frame "${frameWas}"; give setGlass one made for "${scene.frame}"`);
    }
    return Promise.resolve(true);
  }
  /** A glass record from profile.js (glassRecord), or a geometry and its profile function (made into one here). */
  setGlass(rec, profile) {
    this.geoGiven = null; this.profileGiven = null;
    if (rec && !(rec.bore instanceof Float32Array)) {
      if (typeof profile === 'function') {
        this.geoGiven = rec; this.profileGiven = profile;
        rec = Profile.glassRecord(rec, profile, { frame: this.scene.frame, tableY: Pose.tableY(rec, this.scene.frame) });
      }
      else if (rec.bore && rec.bore.length) {
        // (a geometry with its bore sampled per cell from the neck: profile(u) read off it)
        const b = Float32Array.from(rec.bore), HB = rec.HB;
        const f = u => { const y = Math.min(u, 1) * HB, i = Math.min(Math.floor(y), b.length - 2); return u >= 1 ? 0 : b[i] + (b[i + 1] - b[i]) * (y - i); };
        rec = Profile.glassRecord(rec, (u) => f(u), { frame: this.scene.frame });
      } else throw new Error('light.setGlass: a glass record (profile.glassRecord), or a geometry and its profile');
    }
    this.glassRec = rec;
    this.gen.glass++;
    this.roomC = null;
    return this._refresh('glass');
  }
  setLights(a, b = null, mix = 0) {
    for (const s of [a, b]) if (s) { const p = lightProblems(s); if (p.length) throw new Error(`light.setLights: ${p.join('; ')}`); }
    if (!a) throw new Error('light.setLights: a light state is needed');
    this.lights = { a: JSON.parse(JSON.stringify(a)), b: b ? JSON.parse(JSON.stringify(b)) : null, mix: Math.max(0, Math.min(1, +mix || 0)) };
  }
  /**
   * q: { optics: bits or 'core' | 'step2' | 'step3' | 'all', precision: 'f32' | 'f16', shadowSize, scale, glints,
   * shadowRate, hdr; raw: tests only, the composite's colour unclamped }. Resolves once it is in use.
   */
  async setQuality(q = {}) {
    const next = { ...this.quality, ...q };
    next.optics = opticsBits(next.optics);
    if (!(next.shadowSize >= 64 && next.shadowSize <= 2048 && (next.shadowSize & (next.shadowSize - 1)) === 0)) throw new Error(`light.setQuality: shadowSize ${next.shadowSize} (a power of two, 64-2048)`);
    if (!(next.causticSpacing >= 0.1 && next.causticSpacing <= 4)) throw new Error(`light.setQuality: causticSpacing ${next.causticSpacing} (cells between photons, 0.1-4)`);
    if (!(next.causticTexel >= 0.5 && next.causticTexel <= 16)) throw new Error(`light.setQuality: causticTexel ${next.causticTexel} (cells, 0.5-16)`);
    if (!(next.photonsPerSlice >= 1024 && next.photonsPerSlice <= (1 << 21))) throw new Error(`light.setQuality: photonsPerSlice ${next.photonsPerSlice} (1024 to 2M)`);
    if (![0, 1, 2].includes(next.debug)) throw new Error(`light.setQuality: debug ${next.debug} (0, or 1 and 2 for tools)`);
    if (next.sand3d !== undefined && next.sand3d !== null && next.sand3d !== false && !(typeof next.sand3d === 'object' && !Array.isArray(next.sand3d))) throw new Error('light.setQuality: sand3d (a trial): null, or { tiltDeg, rev }');
    await this._opticsParts(next.optics);
    if (next.sand3d) await this._sand3dParts();
    const v = await this._variant(next.optics, next.precision, !!next.raw, next.debug, !!next.sand3d);
    const resize = next.shadowSize !== this.quality.shadowSize || !!next.sand3d !== !!this.quality.sand3d;
    this.quality = next;
    this.st.pendingVariant = v;
    if (resize) await this._refresh('quality');
    return true;
  }
  /** size: { w, h } CSS px, dpr; cellPx: CSS px a cell at the Zen size (renderer.scale); sand: { w, h } texels to force the sand layer's size. */
  setSize(size) {
    if (!size || !(size.w > 0) || !(size.h > 0)) throw new Error('light.setSize: { w, h, dpr } with a size');
    this.size = { w: size.w, h: size.h, dpr: size.dpr || 1, cellPx: size.cellPx || 0, sand: size.sand || null };
    return this._refresh('size');
  }
  setInputs(inp = {}) {
    const i = this.inputs, crackWas = i.cracks;
    if ('edge' in inp) i.edge = edgeOf(inp.edge);
    if ('alpha' in inp) i.alpha = { ...i.alpha, ...inp.alpha };
    for (const k of ['sandTurned', 'dither', 'glow']) if (k in inp) i[k] = inp[k];
    if ('sandColor' in inp) i.sandColor = inp.sandColor.slice(0, 3);
    if ('spill' in inp) { i.spill = inp.spill; this.gen.spill++; }
    if ('cracks' in inp) i.cracks = inp.cracks;
    if (i.cracks !== crackWas) return this._refresh('cracks');
    return Promise.resolve(true);
  }

  /* ---- the set made aside --------------------------------------------------------------- */
  /** Make what changed, aside and inside error scopes; it is swapped in between frames. One refresh at a time. */
  _refresh(why) {
    const p = this.chain.then(() => this._make(why));
    this.chain = p.catch(() => {});
    return p;
  }
  _sandSize() {
    const g = this.glassRec, sz = this.size;
    if (!g || !sz) return null;
    if (sz.sand) return { w: Math.round(sz.sand.w), h: Math.round(sz.sand.h) };
    // (Real sand's own rule for its canvas, realsand/app-sand.mjs layout: #c-sand's CSS box at the device's pixels, under 4.2 Mpx)
    const cellPx = sz.cellPx || Math.min(0.94 * sz.w / g.frame.AW, 0.86 * sz.h / g.frame.AH);
    const cssW = g.W * cellPx, cssH = g.H * cellPx;
    let dpr = Math.max(1, Math.min(sz.dpr || 1, 3));
    while (cssW * dpr * cssH * dpr > 4.2e6 && dpr > 1) dpr -= 0.25;
    const w = Math.max(1, Math.round(cssW * dpr)), h = Math.max(1, Math.round(cssH * dpr));
    const max = this.device.limits.maxTextureDimension2D;
    return { w: Math.max(1, Math.min(w, max)), h: Math.max(1, Math.min(h, max)) };
  }
  async _make(why) {
    const d = this.device, cur = this.next || this.cur || {}, U = GPUBufferUsage, T = GPUTextureUsage, st = this.st;
    const g = this.glassRec;
    if (!g) return false;
    const ss = this._sandSize();
    const keys = {
      glass: this.gen.glass,
      sand: ss ? `${ss.w}x${ss.h}:${this.sandFormat}` : '',
      shadow: this.quality.shadowSize,
      cracks: this.inputs.cracks,
      occ: this.quality.sand3d ? 1 : 0
    };
    const made = [];
    const nx = await this._scoped(`set (${why})`, () => {
      const n = { keys, owned: [] };
      const own = o => { n.owned.push(o); made.push(o); return o; };
      const keep = (...os) => { for (const o of os) if (o && !n.owned.includes(o)) n.owned.push(o); };
      // the glass: its tables in one buffer, and the records
      if (cur.keys && cur.keys.glass === keys.glass) { n.lathe = cur.lathe; n.recs = cur.recs; n.nParts = cur.nParts; n.latheBytes = cur.latheBytes; keep(n.lathe, n.recs); }
      else {
        const { data, recs, nParts } = packLathes(g);
        n.lathe = own(d.createBuffer({ label: 'light/lathe tables', size: Math.max(16, data.byteLength), usage: U.STORAGE | U.COPY_DST }));
        d.queue.writeBuffer(n.lathe, 0, data);
        n.recs = own(d.createBuffer({ label: 'light/lathe records', size: Math.max(16, recs.byteLength), usage: U.STORAGE | U.COPY_DST }));
        d.queue.writeBuffer(n.recs, 0, recs);
        n.nParts = nParts; n.latheBytes = data.byteLength + recs.byteLength;
      }
      n.group0 = d.createBindGroup({ label: 'light/group 0', layout: st.g0, entries: [
        { binding: 0, resource: { buffer: st.frameBuf } }, { binding: 1, resource: st.sampler },
        { binding: 2, resource: { buffer: n.lathe } }, { binding: 3, resource: { buffer: n.recs } }] });
      // the sand layer (Real sand's canvas format, 8-bit, premultiplied) and its occupancy rows
      if (cur.keys && cur.keys.sand === keys.sand && cur.sand && !cur.sand.none && cur.keys.occ === keys.occ) { n.sand = cur.sand; n.occBuf = cur.occBuf; keep(n.sand.texture, n.occBuf); }
      else if (cur.keys && cur.keys.sand === keys.sand && cur.sand && !cur.sand.none) {
        // (the sand3d trial switched: the same layer, its occupancy made again with or without the body's tail)
        n.sand = cur.sand; keep(n.sand.texture);
        const rows = 2 * ss.h + (keys.occ ? sand3dTail(g.W, g.H) : 0);
        n.occBuf = own(d.createBuffer({ label: 'light/sand occupancy', size: Math.max(32, rows * 16), usage: U.STORAGE | U.COPY_DST | (keys.occ ? U.COPY_SRC : 0) }));
        d.queue.writeBuffer(n.occBuf, 0, new Float32Array(rows * 4));
      }
      else if (ss) {
        const tex = own(d.createTexture({ label: 'light/sand layer', size: [ss.w, ss.h], format: this.sandFormat,
          usage: T.RENDER_ATTACHMENT | T.TEXTURE_BINDING | T.COPY_DST | T.COPY_SRC }));
        n.sand = { texture: tex, view: tex.createView({ label: 'light/sand layer view' }), w: ss.w, h: ss.h, format: this.sandFormat,
          cellToTexel: { scaleX: ss.w / g.W, scaleY: ss.h / g.H, scale: (ss.w / g.W + ss.h / g.H) / 2, x0: ss.w / 2, y0: ss.h / 2 } };
        // (the rows' discs, then their mean colours: 2h vec4f)
        const rows = 2 * ss.h + (keys.occ ? sand3dTail(g.W, g.H) : 0);
        n.occBuf = own(d.createBuffer({ label: 'light/sand occupancy', size: Math.max(32, rows * 16), usage: U.STORAGE | U.COPY_DST | (keys.occ ? U.COPY_SRC : 0) }));
        d.queue.writeBuffer(n.occBuf, 0, new Float32Array(rows * 4));
      }
      if (!n.sand) {
        // (no sand layer yet: a transparent stand-in, so that the light can draw the room alone)
        const tex = own(d.createTexture({ label: 'light/no sand', size: [1, 1], format: 'rgba8unorm', usage: T.TEXTURE_BINDING | T.COPY_DST }));
        d.queue.writeTexture({ texture: tex }, new Uint8Array(4), { bytesPerRow: 4 }, [1, 1]);
        n.sand = { texture: tex, view: tex.createView({ label: 'light/no sand view' }), w: 1, h: 1, format: 'rgba8unorm', none: true,
          cellToTexel: { scaleX: 1, scaleY: 1, scale: 1, x0: 0.5, y0: 0.5 } };
        n.occBuf = own(d.createBuffer({ label: 'light/sand occupancy', size: 32, usage: U.STORAGE | U.COPY_DST }));
      }
      n.occGroup = d.createBindGroup({ label: 'light/occupancy group', layout: st.gOcc, entries: [
        { binding: 0, resource: n.sand.view }, { binding: 1, resource: { buffer: n.occBuf } }] });
      // the shadow maps, per light set: raw (with its mips) and soft
      const size = keys.shadow, levels = Math.log2(size) + 1;
      if (cur.keys && cur.keys.shadow === keys.shadow && cur.shadow) {
        n.shadow = cur.shadow.map(s => ({ ...s }));
        for (const s of n.shadow) keep(s.raw, s.soft, s.rawUni, ...s.mipUni);
      }
      else n.shadow = [0, 1].map(s => {
        const raw = own(d.createTexture({ label: `light/shadow raw ${'AB'[s]}`, size: [size, size], format: RF, mipLevelCount: levels, usage: T.RENDER_ATTACHMENT | T.TEXTURE_BINDING }));
        const soft = own(d.createTexture({ label: `light/shadow ${'AB'[s]}`, size: [size, size], format: RF, usage: T.RENDER_ATTACHMENT | T.TEXTURE_BINDING }));
        const lv = [];
        for (let l = 0; l < levels; l++) lv.push(raw.createView({ label: `light/shadow raw ${'AB'[s]} level ${l}`, baseMipLevel: l, mipLevelCount: 1 }));
        const uni = (label, a) => { const b = own(d.createBuffer({ label, size: 16, usage: U.UNIFORM | U.COPY_DST })); d.queue.writeBuffer(b, 0, a); return b; };
        const f = (set, sz, lod) => { const x = new ArrayBuffer(16); new Uint32Array(x, 0, 1)[0] = set; new Float32Array(x, 4, 3).set([sz, lod, levels]); return x; };
        const rawUni = uni(`light/shadow raw ${'AB'[s]} pass`, f(s, size, 0));
        const mipUni = [];
        for (let l = 1; l < levels; l++) mipUni.push(uni(`light/shadow mip ${'AB'[s]} ${l} pass`, f(s, size >> l, l)));
        return { size, levels, raw, soft, lv, rawAll: raw.createView({ label: `light/shadow raw ${'AB'[s]} all` }),
          softView: soft.createView({ label: `light/shadow ${'AB'[s]} view` }), rawUni, mipUni };
      });
      for (const [s, sh] of n.shadow.entries()) {
        sh.rawGroup = d.createBindGroup({ label: `light/shadow raw ${'AB'[s]} group`, layout: st.gRaw, entries: [
          { binding: 0, resource: { buffer: sh.rawUni } }, { binding: 1, resource: { buffer: n.occBuf } }] });
        sh.mipGroups = sh.mipUni.map((b, i) => d.createBindGroup({ label: `light/shadow mip ${'AB'[s]} ${i + 1} group`, layout: st.gTex, entries: [
          { binding: 0, resource: { buffer: b } }, { binding: 1, resource: sh.lv[i] }] }));
        sh.softGroup = d.createBindGroup({ label: `light/shadow soft ${'AB'[s]} group`, layout: st.gTex, entries: [
          { binding: 0, resource: { buffer: sh.rawUni } }, { binding: 1, resource: sh.rawAll }] });
      }
      // the composite's groups: one for each pair of bakes in use (A's and B's front); the envs, both caustic textures of
      // each set (the uniforms say which is newer) and the sand's occupancy rows (the parts' own shadows) in each
      const cracks = this.inputs.cracks ? (this.inputs.cracks.view || this.inputs.cracks.createView({ label: 'light/cracks view' })) : st.noCracksView;
      const cv = (s, k) => (st.caus ? st.caus.tex[s][k].view : st.noCausView);
      n.compGroups = [0, 1, 2, 3].map(c => d.createBindGroup({ label: `light/composite group ${c}`, layout: st.gComp, entries: [
        { binding: 0, resource: n.sand.view }, { binding: 1, resource: st.bake[0][c & 1].view }, { binding: 2, resource: st.bake[1][c >> 1].view },
        { binding: 3, resource: n.shadow[0].softView }, { binding: 4, resource: n.shadow[1].softView }, { binding: 5, resource: cracks },
        { binding: 6, resource: { buffer: st.spillBuf } }, { binding: 7, resource: st.env[0].view }, { binding: 8, resource: st.env[1].view },
        { binding: 9, resource: cv(0, 0) }, { binding: 10, resource: cv(0, 1) }, { binding: 11, resource: cv(1, 0) }, { binding: 12, resource: cv(1, 1) },
        { binding: 13, resource: { buffer: n.occBuf } }] }));
      // the caustics' photons read the set's occupancy (the sand in the way)
      n.photonGroups = st.caus ? [0, 1].map(s => d.createBindGroup({ label: `light/caustic photons ${'AB'[s]} group`, layout: st.gPhoton, entries: [
        { binding: 0, resource: { buffer: st.caus.job[s] } }, { binding: 1, resource: { buffer: st.caus.acc } }, { binding: 2, resource: { buffer: n.occBuf } }] })) : null;
      n.bytes = n.latheBytes + n.sand.w * n.sand.h * 4 + n.sand.h * 32 + 2 * size * size * 8 * (1 + 4 / 3);
      return n;
    }).catch(e => { for (const o of made) try { o.destroy(); } catch (x) { /* gone */ } throw e; });
    // staged: a set staged before and never used goes, but for what this one or the set in use holds
    const prev = this.next;
    this.next = nx;
    if (prev) this._drop(prev, [nx, this.cur]);
    if (!this.cur) this._swap();
    return true;
  }
  /** Destroy what a set owns that none of the sets kept holds. */
  _drop(set, kept) {
    const hold = new Set();
    for (const k of kept) if (k) for (const o of k.owned) hold.add(o);
    for (const o of set.owned) if (!hold.has(o)) try { o.destroy(); } catch (x) { /* gone */ }
  }
  /** Between frames: the set made aside comes into use, all at once (and a composite asked for); the old one's own goes. */
  _swap() {
    if (this.st && this.st.pendingVariant) { this.st.active = this.st.pendingVariant; this.st.pendingVariant = null; }
    if (!this.next) return;
    const old = this.cur, nx = this.next;
    this.cur = nx; this.next = null; this.n.swaps++;
    if (old) this._drop(old, [nx]);
    if (!old || old.keys.sand !== nx.keys.sand || old.keys.occ !== nx.keys.occ) { this.gen.sand++; this.occGen = -1; this.sand3dKey = ''; }
    if (!old || old.keys.glass !== nx.keys.glass || old.keys.shadow !== nx.keys.shadow) for (const p of this.per) p.shadowKey = '';
  }
  _ready() { return !!(this.cur && this.st && this.st.active && this.glassRec && this.lights.a && this.size); }

  /* ---- the sand ------------------------------------------------------------------------ */
  sandTarget() {
    this._swap();
    const c = this.cur;
    if (!c || !c.sand || c.sand.none) return null;
    const s = c.sand;
    return { texture: s.texture, view: s.view, w: s.w, h: s.h, cellToTexel: { ...s.cellToTexel }, format: s.format };
  }
  /**
   * Real sand's light for this frame (B.2): the light set's sand block, its key and the eye turned into
   * the glass's frame (the grid's axes: x right, y up, z toward the eye), half: half way between them.
   */
  sandLight(pose) {
    const st = mixLights(this.lights.a, this.lights.b, this.lights.mix);
    if (!st) return null;
    const th = pose && pose.glass ? pose.glass.theta : 0, c = Math.cos(th), s = Math.sin(th), L = st.dir;
    // the room's key in the glass's frame: turned back by the glass's angle (the glass turns clockwise by theta;
    // pose.js glassToRoom turns a glass point by -theta into the room, so a room direction by +theta into the glass)
    const key = norm([c * L[0] - s * L[1], s * L[0] + c * L[1], L[2]]);
    // the eye, (0, k, 1) in the room (the oblique camera looks along (0, -k, -1)), turned the same way
    const k = this.scene.camera.k, eye = norm([-s * k, c * k, 1]);
    const half = norm([key[0] + eye[0], key[1] + eye[1], key[2] + eye[2]]);
    const sd = st.sand;
    return { key, half, eye, A: sd.A, K: sd.K, X: sd.X, wrap: sd.wrap, C: sd.C, kw: sd.kw, kd: sd.kd, wd: sd.wd, ks: sd.ks,
      hlK: sd.hlK, sat: sd.sat, crest: sd.crest, tint: sd.tint.slice(), soft: sd.soft };
  }

  /* ---- the room in cells -------------------------------------------------------------------- */
  _room() {
    if (this.roomC && this.roomC.gen === `${this.gen.scene}:${this.gen.glass}`) return this.roomC;
    const sc = this.scene, g = this.glassRec, q = g.q, r = sc.room;
    const yt = Pose.tableY(g, sc.frame), win = designWindow(sc), fr = Pose.frameOf(sc.frame);
    const Rb = fr === 'frame' || fr === 'caps' ? Math.hypot(g.HB + 14 * q, g.frame.capHalf) + 2 * q : Math.hypot(g.HB + g.wall, g.rMax) + 2 * q;
    const ring = fr === 'ring' ? g.parts.find(p => p.id === 'ring') : null;
    this.roomC = {
      gen: `${this.gen.scene}:${this.gen.glass}`, q, yt, Rb, frame: fr,
      wallZ: r.wall.z * q, frontZ: r.table.front * q, nosing: r.table.nosing * q,
      win: { c: scale(win.centre, q), n: win.normal, eu: win.eu, ev: win.ev, half: [win.half[0] * q, win.half[1] * q],
        panes: win.panes, bar: win.bar * q / 2, frame: win.frame * q,
        open: (1 - Math.min(0.9, win.bar * (win.panes[0] - 1) / (2 * win.half[0]))) * (1 - Math.min(0.9, win.bar * (win.panes[1] - 1) / (2 * win.half[1]))) },
      bake: { x0: -r.reach.x * q, x1: r.reach.x * q, top: yt + r.reach.up * q, bottom: yt - r.reach.down * q },
      ring: ring ? { half: ring.rMax, h: ring.y1 } : { half: 0, h: 0 }
    };
    return this.roomC;
  }
  /** Where a ray from p toward -L first meets the room (JS, as roomHit): how far. */
  _roomDistance(p, d) {
    const R = this._room(); let t = Infinity;
    if (d[2] < 0) { const s = (R.wallZ - p[2]) / d[2]; if (s > 0 && p[1] + s * d[1] >= R.yt) t = Math.min(t, s); }
    if (d[1] < 0) { const s = (R.yt - p[1]) / d[1], z = p[2] + s * d[2]; if (s > 0 && z >= R.wallZ && z <= R.frontZ) t = Math.min(t, s); }
    if (d[2] < 0) { const s = (R.frontZ - p[2]) / d[2]; if (s > 0 && p[1] + s * d[1] <= R.yt) t = Math.min(t, s); }
    return Number.isFinite(t) ? t : 4000 * R.q;
  }

  /* ---- a frame ------------------------------------------------------------------------ */
  _lightOf(set) { return set === 1 && this.lights.b ? this.lights.b : this.lights.a; }
  /** A set's shadow map's frame for the pose: about the glass, across the light, wide enough for its penumbra. */
  _smFrame(set, pose) {
    const R = this._room(), l = this._lightOf(set), L = norm(l.dir), k = pose.glass.k || 1;
    const eu = norm(cross([0, 1, 0], L)), ev = cross(L, eu);
    const o = [pose.glass.x, pose.glass.y, 0], tanA = Math.tan(l.disc + VEIL_SPREAD * l.veil);
    const reach = this._roomDistance(o, scale(L, -1)) + R.Rb * k;
    const half = R.Rb * k + Math.min(reach * tanA, R.Rb * k) + 4 * R.Rb * k / this.quality.shadowSize;
    return { o, eu, ev, half, texel: 2 * half / this.quality.shadowSize };
  }
  /**
   * A set's caustics for a pose (B.3, tier 1): the photons' grid across the light over the glass's
   * box (spacing causticSpacing, as many slices as photonsPerSlice asks), and the atlas where they
   * land: the table's top from its front edge back and the wall above it, over the glass's straight
   * shadow and a margin about the glass (texel causticTexel, or coarser to fit CAUSTIC_TEX).
   */
  _causticJob(set, pose) {
    const R = this._room(), g = this.glassRec, l = this._lightOf(set), L = norm(l.dir), k = pose.glass.k || 1, qq = this.quality;
    const eu = norm(cross([0, 1, 0], L)), ev = cross(L, eu), G = [pose.glass.x, pose.glass.y, 0];
    const rx = g.rMax, hy = g.outerY, pts = [];
    for (const x of [-rx, rx]) for (const y of [-hy, hy]) for (const z of [-rx, rx]) pts.push(Pose.glassToRoom(pose, [x, y, z]));
    const h = qq.causticSpacing * k;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const P of pts) { const dd = sub(P, G), u = dot(dd, eu), v = dot(dd, ev); u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); }
    u0 -= h; v0 -= h; u1 += h; v1 += h;
    const nu = Math.max(1, Math.ceil((u1 - u0) / h)), nv = Math.max(1, Math.ceil((v1 - v0) / h));
    const origin = [G[0] + u0 * eu[0] + v0 * ev[0], G[1] + u0 * eu[1] + v0 * ev[1], G[2] + u0 * eu[2] + v0 * ev[2]];
    const far = R.Rb * k + 8;
    // the atlas: about the glass, and over where its box's straight shadow falls (the table, else the wall behind it)
    const yt = R.yt, zw = R.wallZ, zf = R.frontZ, Rg = rx * k;
    let x0 = G[0] - 2 * Rg, x1 = G[0] + 2 * Rg, y1 = yt + 2.5 * Rg;
    for (const P of pts) {
      let onTable = false;
      if (L[1] > 1e-6) {
        const t = (P[1] - yt) / L[1], Z = P[2] - t * L[2];
        if (Z >= zw) { onTable = true; const X = P[0] - t * L[0]; x0 = Math.min(x0, X - Rg); x1 = Math.max(x1, X + Rg); }
      }
      if (!onTable && L[2] > 1e-6) {
        const t = (P[2] - zw) / L[2], X = P[0] - t * L[0], Y = P[1] - t * L[1];
        x0 = Math.min(x0, X - Rg); x1 = Math.max(x1, X + Rg); y1 = Math.max(y1, Y + Rg);
      }
    }
    x0 = Math.max(x0, G[0] - 8 * Rg); x1 = Math.min(x1, G[0] + 8 * Rg); y1 = Math.min(y1, yt + 8 * Rg);
    const N = CAUSTIC_TEX;
    const tau = Math.max(qq.causticTexel, (x1 - x0) / (N - 2), (zf - zw + y1 - yt) / (N - 2));
    const W = Math.min(N, Math.ceil((x1 - x0) / tau)), Rt = Math.ceil((zf - zw) / tau), H = Math.min(N, Rt + Math.ceil((y1 - yt) / tau));
    const S = Math.max(1, Math.ceil(nu * nv / qq.photonsPerSlice));
    const data = new Float32Array(32);
    data.set([...origin, far, ...scale(eu, h), nu, ...scale(ev, h), nv, ...L, set, x0, tau, W, H, zf, Rt, yt, S, h * h, N, 0, 0,
      ...G, Math.tan(l.disc + VEIL_SPREAD * l.veil)]);
    return { data, S, nu, nv, h, perSlice: nu * Math.ceil(nv / S), frame: { x0, tau, W, H, zf, Rt, yt, zw } };
  }
  _targetOf(target) {
    if (!target) throw new Error('light.encode: no target');
    if (typeof target.createView === 'function') {
      let v = this.views.get(target);
      if (!v) { v = target.createView({ label: 'light/target view' }); this.views.set(target, v); }
      return { view: v, w: target.width, h: target.height };
    }
    if (target.view) return { view: target.view, w: target.width, h: target.height };
    return { view: target, w: Math.round(this.size.w * this.size.dpr), h: Math.round(this.size.h * this.size.dpr) };
  }
  _writeFrame(tw, th, pose, now, used, tile = null) {
    const F = this.frameF, R = this._room(), g = this.glassRec, c = this.cur, i = this.inputs, sc = this.scene, q = R.q;
    F.fill(0);
    const put = (name, a, b = 0, cc = 0, dd = 0) => { const o = FRAME_AT[name]; F[o] = a; F[o + 1] = b; F[o + 2] = cc; F[o + 3] = dd; };
    const cam = pose.camera, gl = pose.glass, k = gl.k || 1, roll = cam.roll || 0;
    put('tgt', tw, th, this.size.w, this.size.h);
    put('cam', cam.cx, cam.cy, cam.s, roll);
    put('cam2', sc.camera.k, Math.cos(roll), Math.sin(roll), EDGE_BAND);
    put('gls', gl.x, gl.y, gl.theta, k);
    put('gls2', Math.cos(gl.theta), Math.sin(gl.theta), 1 / k, i.sandTurned ? 1 : 0);
    const m = c.sand.cellToTexel;
    put('sandMap', m.scaleX, m.scaleY, m.x0, m.y0);
    put('sandSz', c.sand.w, c.sand.h, c.sand.none ? 0 : c.sand.h, c.sand.none ? 0 : 1);
    const a = i.alpha;
    put('alpha', a.glass, a.sand, a.spill, a.shadow);
    put('edge', i.edge[0], i.edge[1], i.edge[2], i.dither ? 1 : 0);
    put('geo', g.R, g.HB, g.wall, q);
    put('geo2', R.yt, R.frame === 'frame' || R.frame === 'caps' ? 1 : R.frame === 'ring' ? 2 : 0, c.nParts, R.Rb);
    const off = Math.hypot(gl.x, gl.y);
    put('absorb', g.absorb[0], g.absorb[1], g.absorb[2], a.shadow * Math.max(0, 1 - off / (6 * q)) * (k >= 0.999 ? 1 : 0));
    put('room', R.wallZ, R.frontZ, R.nosing, sc.room.below.shade);
    put('roomA', ...sc.room.wall.albedo, sc.room.texture.plaster);
    put('roomB', ...sc.room.table.albedo, sc.room.texture.stone);
    put('roomC', ...sc.room.below.albedo, q);
    put('bake0', R.bake.x0, R.bake.x1, R.bake.top, R.bake.bottom);
    put('bake1', R.wallZ, R.frontZ, 0, 0);
    const w = R.win;
    put('win0', ...w.c, w.panes[0]);
    put('win1', ...w.n, w.panes[1]);
    put('win2', ...w.eu, w.bar);
    put('win3', ...w.ev, w.frame);
    put('win4', w.half[0], w.half[1], w.open, 0);
    put('mixT', this.lights.b ? this.lights.mix : 0, now / 1000, this.st.active.bits, used.length);
    const fin = FINISHES[sc.finish];
    put('mat0', ...fin.base, fin.roughness);
    put('mat1', fin.metal, fin.grain, 0, 0);
    put('sandCol', ...i.sandColor, i.glow);
    const sp = i.spill;
    put('spill', sp ? sp.x0 : 0, sp ? sp.x1 : 0, sp && sp.heights ? Math.min(sp.heights.length, SPILL_BINS) : 0, sp ? (sp.depth || 24 * q) : 0);
    put('frm', g.frame.capHalf, g.frame.slabH, R.ring.half, R.ring.h);
    put('tile', tile ? tile.x : 0, tile ? tile.y : 0, this.quality.excessGain, this.quality.hdr ? 1 : 0);
    put('optx', N_GLASS, N_SPREAD, 0, ENV_TEXEL);
    for (let s = 0; s < 2; s++) {
      const l = this._lightOf(s), L = norm(l.dir), base = LIGHTS_AT + s * 4 * LIGHT_VEC4;
      const lp = (name, x, y, z, ww) => { const o = base + LIGHT_AT[name]; F[o] = x; F[o + 1] = y; F[o + 2] = z; F[o + 3] = ww; };
      lp('dir', L[0], L[1], L[2], l.E);
      lp('col', ...l.colour, l.disc);
      lp('sky', ...l.sky, l.veil);
      lp('tone0', l.bounce, l.tone.exposure, l.tone.knee, l.tone.white);
      lp('tone1', ...l.tone.wb, l.tone.blueShift);
      const [ju, jv] = penumbraStretch(L, w.n, w.eu, w.ev);
      lp('pen', Math.tan(l.disc + VEIL_SPREAD * l.veil), 1 - VEIL_DIRECT * l.veil, ju, jv);
      const sm = this.per[s].sm;
      if (sm) {
        lp('sm0', ...sm.o, sm.half);
        lp('sm1', ...sm.eu, sm.texel);
        lp('sm2', ...sm.ev, 1);
      }
      const cs = this.per[s].caus, fr = cs.frame;
      if (cs.made && fr) {
        lp('ca0', fr.x0, fr.tau, fr.W, fr.H);
        lp('ca1', fr.zf, fr.Rt, fr.yt, 1);
        // (the veil fades the caustics to nothing, B.2)
        lp('ca2', cs.level * (1 - l.veil), cs.mix, cs.front, CAUSTIC_TEX);
      }
      lp('env', this.per[s].envEver ? 1 : 0, ENV_SIZE, ENV_MIPS, l.windowSeen === undefined ? 1 : l.windowSeen);
    }
    this.device.queue.writeBuffer(this.st.frameBuf, 0, F);
  }
  /** What is due this frame (prepare: nothing recorded). */
  _due(pose, now, sandMoved, slices) {
    const mix = this.lights.b ? this.lights.mix : 0, used = mix >= 1 ? [1] : mix > 0 ? [0, 1] : [0];
    const out = { used, occ: false, shadow: [], bake: [] };
    // the sand's occupancy: at most twice a second while it moves, at once for a new layer
    if (!this.cur.sand.none && (this.occGen !== this.gen.sand || (sandMoved && now - this.occAt >= SAND_SHADOW_MS))) out.occ = true;
    const gl = pose.glass, poseKey = [gl.x, gl.y, gl.theta, gl.k || 1].map(v => Math.round(v * 1e4)).join(',');
    for (let s = 0; s < 2; s++) {
      const p = this.per[s], l = this._lightOf(s), lk = JSON.stringify(l);
      p.lightKey = lk;
      const bk = `${lk}|${this.gen.scene}|${this.gen.glass}|${JSON.stringify(this.inputs.sandColor)}|${this.inputs.glow}`;
      if (bk !== p.bakeKey) { p.bakeKey = bk; p.bakeLeft = BAKE_SLICES; }
      const sk = `${lk}|${this.gen.scene}|${this.gen.glass}|${poseKey}|${this.occCount + (out.occ ? 1 : 0)}|${this.quality.shadowSize}`;
      if (used.includes(s) && (sk !== p.shadowKey)) { out.shadow.push(s); p.shadowKey = sk; p.sm = this._smFrame(s, pose); }
    }
    // the bake: a set in use that has none yet is made whole now; else slices as the budget allows, the set in use first
    let left = Number.isFinite(slices) ? Math.max(0, slices | 0) : Infinity;
    for (const s of used.concat([0, 1].filter(x => !used.includes(x)))) {
      const p = this.per[s];
      if (!p.bakeLeft) continue;
      const whole = !p.bakeEver && used.includes(s);
      const nb = whole ? p.bakeLeft : Math.min(p.bakeLeft, left);
      if (nb <= 0) continue;
      out.bake.push({ set: s, from: BAKE_SLICES - p.bakeLeft, count: nb });
      if (!whole) left -= nb;
    }
    // the reflection environment (ENV): with the bake's key, one pass a set (a slice's worth); a set in use without one, at once
    out.env = [];
    const bits = this.st.active.bits;
    for (const s of used) {
      const p = this.per[s];
      if (p.bakeKey !== p.envKey) { p.envKey = p.bakeKey; p.envDue = true; }
      if (!(bits & OPTICS.ENV) || !this.st.pEnv || !p.envDue) continue;
      if (p.envEver && left <= 0) continue;
      out.env.push(s);
      p.envDue = false;
      if (p.envEver) left -= 1;
      p.envEver = true;
    }
    out.caustic = [];
    this._dueCaustics(out, used, pose, poseKey, now, left, !Number.isFinite(slices));
    return out;
  }
  /**
   * The caustics due this frame (prepare; B.1's table, "Table glints"): each set drawn keeps its
   * shown textures' strength (out over 150 ms once its glass, light or optics change; back over
   * 400 ms once made again) and share (a refresh while the sand flows cross-fades over 400 ms, at
   * most every 2 s); a job starts once the glass has settled for 150 ms (at once on a whole frame),
   * one at a time (one accumulator), and spends the slices left; the frame its last slice is
   * recorded in, it is resolved into the set's older texture, which becomes the newer.
   */
  _dueCaustics(out, used, pose, poseKey, now, left, whole) {
    const st = this.st, bits = st.active.bits, qq = this.quality;
    const on = !!(bits & OPTICS.CAUSTICS) && !!st.caus && !!st.pPhoton && !!st.pResolve;
    const pathBits = bits & (OPTICS.REFRACT | OPTICS.OUTER | OPTICS.INNER | OPTICS.TIR | OPTICS.SAND_TINT);
    const sandKey = this.occCount + (out.occ ? 1 : 0);
    for (const s of [0, 1]) {
      const cs = this.per[s].caus;
      const dt = cs.lastNow === null ? 0 : Math.max(0, now - cs.lastNow);
      cs.lastNow = now;
      if (!on) { cs.level = 0; if (cs.job) { cs.job = null; if (this.causOwner === s) this.causOwner = -1; } continue; }
      if (!used.includes(s)) continue;
      const base = `${this.per[s].lightKey}|${this.gen.scene}|${this.gen.glass}|${poseKey}|${qq.causticSpacing}|${qq.causticTexel}|${qq.photonsPerSlice}|${pathBits}`;
      if (poseKey !== cs.poseKey) { cs.poseKey = poseKey; cs.poseSince = now; }
      const settled = whole || now - cs.poseSince >= CAUSTIC_SETTLE_MS;
      const stale = cs.shownBase !== base;
      if (cs.job && cs.job.base !== base) { cs.job = null; if (this.causOwner === s) this.causOwner = -1; }
      const refresh = !stale && cs.shownSand !== sandKey && now - cs.madeAt >= CAUSTIC_REFRESH_MS && cs.mix >= 1;
      if (!cs.job && settled && (stale || refresh)) {
        const jb = this._causticJob(s, pose);
        cs.job = { base, sand: sandKey, next: 0, total: jb.S, jb, kind: stale ? 'new' : 'refresh' };
      }
      // the fades
      if (stale) cs.level = Math.max(0, cs.level - dt / CAUSTIC_OUT_MS);
      else if (cs.fadeIn) { cs.level = Math.min(1, cs.level + dt / CAUSTIC_IN_MS); if (cs.level >= 1) cs.fadeIn = false; }
      if (cs.mix < 1) cs.mix = Math.min(1, cs.mix + dt / CAUSTIC_IN_MS);
      // the slices: one job at a time holds the sums
      const job = cs.job;
      if (!job || (this.causOwner !== -1 && this.causOwner !== s) || (!whole && left <= 0)) continue;
      const n = whole ? job.total - job.next : Math.min(job.total - job.next, left);
      if (n <= 0) continue;
      const rec = { set: s, first: job.next, count: n, clear: job.next === 0, jb: job.jb, into: -1 };
      out.caustic.push(rec);
      this.causOwner = s;
      job.next += n;
      if (!whole) left -= n;
      if (job.next === job.total) {
        rec.into = 1 - cs.front;
        cs.front = 1 - cs.front; cs.frame = job.jb.frame; cs.made = true; cs.madeAt = now; cs.shownBase = job.base; cs.shownSand = job.sand;
        if (job.kind === 'new' || cs.level <= 0) { cs.level = whole ? 1 : 0; cs.fadeIn = !whole; cs.mix = 1; }
        else cs.mix = whole ? 1 : 0;
        cs.job = null; this.causOwner = -1;
      }
    }
    return left;
  }
  _pass(enc, label, view, pipe, groups, scissors) {
    const p = enc.beginRenderPass({ label: `light/${label}`, colorAttachments: [{ view, loadOp: scissors ? 'load' : 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 0 } }] });
    p.setPipeline(pipe);
    groups.forEach((gr, i) => p.setBindGroup(i, gr));
    if (scissors) for (const s of scissors) { p.setScissorRect(...s); p.draw(3); }
    else p.draw(3);
    p.end();
    this.n.passes++;
  }
  _shadowPasses(enc, s) {
    const c = this.cur, st = this.st, sh = c.shadow[s];
    this._pass(enc, `shadow raw ${'AB'[s]}`, sh.lv[0], st.pRaw, [c.group0, sh.rawGroup]);
    for (let l = 1; l < sh.levels; l++) this._pass(enc, `shadow mip ${'AB'[s]} ${l}`, sh.lv[l], st.pMip, [c.group0, sh.mipGroups[l - 1]]);
    this._pass(enc, `shadow soft ${'AB'[s]}`, sh.softView, st.pSoft, [c.group0, sh.softGroup]);
  }
  _bakeSlices(enc, b, into) {
    const st = this.st, rows = ATLAS.h / BAKE_SLICES, sc = [];
    for (let k = b.from; k < b.from + b.count; k++) sc.push([0, k * rows, ATLAS.w, rows]);
    this._pass(enc, `bake ${'AB'[b.set]}`, into || st.bake[b.set][1 - this.per[b.set].bakeFront].view, st.pBake, [this.cur.group0, st.bakeGroups[b.set]], sc);
  }
  /** A set's reflection environment: the map, then its mips. */
  _envPasses(enc, s) {
    const st = this.st, e = st.env[s];
    this._pass(enc, `env ${'AB'[s]}`, e.lv[0], st.pEnv, [this.cur.group0, e.group]);
    for (let l = 1; l < ENV_MIPS; l++) this._pass(enc, `env mip ${'AB'[s]} ${l}`, e.lv[l], st.pMip, [this.cur.group0, e.mipGroups[l - 1]]);
  }
  /** Caustic slices of a set's job (its uniforms written beforehand): the sums cleared at its first, the photons, the resolve after its last. */
  _causticPasses(enc, c) {
    const st = this.st, ca = st.caus;
    if (c.clear) enc.clearBuffer(ca.acc);
    const p = enc.beginComputePass({ label: `light/caustic photons ${'AB'[c.set]}` });
    p.setPipeline(st.pPhoton); p.setBindGroup(0, this.cur.group0); p.setBindGroup(1, this.cur.photonGroups[c.set]);
    p.dispatchWorkgroups(Math.ceil(c.jb.perSlice / 64), c.count);
    p.end();
    this.n.passes++;
    if (c.into >= 0) this._pass(enc, `caustic resolve ${'AB'[c.set]}`, ca.tex[c.set][c.into].view, st.pResolve, [this.cur.group0, ca.resolveGroups[c.set]]);
  }
  /** A job's uniforms with the first slice of this frame's dispatch. */
  _writeJob(c) {
    const d = c.jb.data.slice();
    d[26] = c.first;
    this.device.queue.writeBuffer(this.st.caus.job[c.set], 0, d);
  }

  /**
   * The frame: what is due (the sand's occupancy, the shadow maps of a move, bake slices within the
   * budget `slices`, Infinity on a first frame), then the composite into target (a GPUTexture of
   * the light's format, { view, width, height }, or a view of the size setSize gave). Records only.
   */
  encode(enc, target, pose, { now = 0, sandMoved = false, slices = 1, tile = null } = {}) {
    this._swap();
    if (!this._ready()) throw new Error('light: not ready (a glass, a size and a light are needed first)');
    // prepare
    const tg = this._targetOf(target), due = this._due(pose, now, sandMoved, slices), c = this.cur, st = this.st;
    for (const cj of due.caustic) this._writeJob(cj);
    if (this.spillKey !== `${this.gen.spill}`) {
      const sp = this.inputs.spill, a = new Float32Array(SPILL_BINS);
      if (sp && sp.heights) a.set(Array.from(sp.heights).slice(0, SPILL_BINS));
      this.device.queue.writeBuffer(st.spillBuf, 0, a);
      this.spillKey = `${this.gen.spill}`;
    }
    // (a still in tiles: the target is a band at tile.x, tile.y of a frame tile.w x tile.h device px)
    if (tile) this._writeFrame(tile.w, tile.h, pose, now, due.used, tile);
    else this._writeFrame(tg.w, tg.h, pose, now, due.used);
    // record
    this.n.passes = 0;
    if (due.occ) {
      const p = enc.beginComputePass({ label: 'light/sand occupancy' });
      p.setPipeline(st.pOcc); p.setBindGroup(0, c.group0); p.setBindGroup(1, c.occGroup);
      p.dispatchWorkgroups(c.sand.h); p.end();
      this.n.passes++;
      this.occAt = now; this.occGen = this.gen.sand; this.occCount++;
    }
    if (this.quality.sand3d && st.pBody && c.keys.occ && !c.sand.none) {
      // the trial's body (wgsl/sand3d.mjs): its header (the sand's gravity, the table's span), then its columns
      const hd = sand3dHeader(this.quality.sand3d, this.glassRec, c.sand.cellToTexel.scale), key = sand3dKey(hd);
      this.n.sand3d = 0;
      if (due.occ || key !== this.sand3dKey) {
        this.device.queue.writeBuffer(c.occBuf, 2 * c.sand.h * 16, hd);
        const p = enc.beginComputePass({ label: 'light/sand body' });
        p.setPipeline(st.pBody); p.setBindGroup(0, c.group0); p.setBindGroup(1, c.occGroup);
        p.dispatchWorkgroups(2);
        // (the slice's low-pass grid: the box means, the rows' blur, the columns' blur)
        const gg = sand3dGridGroups(this.glassRec.W, this.glassRec.H);
        p.setPipeline(st.pGrid[0]); p.dispatchWorkgroups(gg.box);
        p.setPipeline(st.pGrid[1]); p.dispatchWorkgroups(gg.h);
        p.setPipeline(st.pGrid[2]); p.dispatchWorkgroups(gg.v);
        p.end();
        this.n.passes++;
        this.n.sand3d++;
        this.sand3dKey = key;
      }
    }
    for (const s of due.shadow) this._shadowPasses(enc, s);
    for (const b of due.bake) {
      this._bakeSlices(enc, b);
      const p = this.per[b.set];
      p.bakeLeft -= b.count;
      if (!p.bakeLeft) { p.bakeFront = 1 - p.bakeFront; p.bakeEver = true; }
    }
    for (const s of due.env) this._envPasses(enc, s);
    for (const cj of due.caustic) this._causticPasses(enc, cj);
    const group = c.compGroups[this.per[0].bakeFront | (this.per[1].bakeFront << 1)];
    this._pass(enc, 'composite', tg.view, st.active.pipe, [c.group0, group]);
    this.n.frames++;
  }

  /** The test page's bursts: one unit of a job into enc, touching nothing a later frame reads (scratch: the bake being made). */
  bench(enc, target, job, opts = {}) {
    this._swap();
    if (!this._ready()) throw new Error('light: not ready');
    const pose = opts.pose || { camera: { cx: this.size.w / 2, cy: this.size.h / 2, s: 1, roll: 0 }, glass: { x: 0, y: 0, theta: 0, k: 1 } };
    const st = this.st, c = this.cur;
    const tg = target ? this._targetOf(target) : { w: Math.round(this.size.w * this.size.dpr), h: Math.round(this.size.h * this.size.dpr) };
    if (opts.uniforms !== false) {
      for (const s of [0, 1]) if (!this.per[s].sm) this.per[s].sm = this._smFrame(s, pose);
      this._writeFrame(tg.w, tg.h, pose, opts.now || 0, [0]);
    }
    const scratch = st.bake[0][1 - this.per[0].bakeFront].view;
    if (job === 'composite') this._pass(enc, 'composite', tg.view, st.active.pipe, [c.group0, c.compGroups[this.per[0].bakeFront | (this.per[1].bakeFront << 1)]]);
    else if (job === 'bake') this._bakeSlices(enc, { set: 0, from: 0, count: BAKE_SLICES }, scratch);
    else if (job === 'bake-slice') this._bakeSlices(enc, { set: 0, from: (opts.k || 0) % BAKE_SLICES, count: 1 }, scratch);
    else if (job === 'shadow') this._shadowPasses(enc, 0);
    else if (job === 'caustic-slice') {
      // one slice of set A's caustics for the pose, into the sums (a job in progress starts again: the sums are the bench's now)
      if (!st.caus || !st.pPhoton) throw new Error('light: no caustics to bench (setQuality with the CAUSTICS bit first)');
      for (const p of this.per) if (p.caus.job) p.caus.job.next = 0;
      this.causOwner = -1;
      const jb = this._causticJob(0, pose), cj = { set: 0, first: (opts.k || 0) % jb.S, count: 1, clear: false, jb, into: -1 };
      this._writeJob(cj);
      this._causticPasses(enc, cj);
    }
    else throw new Error(`light: no bench job ${job} (composite, bake, bake-slice, shadow, caustic-slice)`);
  }

  /** Tools and tests only: the GPU objects behind some numbers (the caustics' sums, their counters after the atlas). */
  /**
   * For tests and the still renderer (read only): the caustics' sums and textures, per light set the
   * caustics' state (made, the newer texture of the two (front), the atlas's frame), and the glass's
   * record in use (profile.js glassRecord: its tables), so that no host reads the light's own fields.
   */
  inspect() {
    const st = this.st;
    return { causticSums: st && st.caus ? st.caus.acc : null, counterOffset: 3 * CAUSTIC_TEX * CAUSTIC_TEX * 4, counters: COUNTERS, countScale: COUNT_SCALE,
      splatScale: SPLAT_SCALE, causticTex: CAUSTIC_TEX, causticTextures: st && st.caus ? st.caus.tex.map(a => a.map(t => t.tex)) : null,
      caustics: this.per.map(p => ({ made: !!p.caus.made, front: p.caus.front, frame: p.caus.frame ? { ...p.caus.frame } : null })),
      glass: this.glassRec || null };
  }

  stats() {
    const c = this.cur, st = this.st;
    const causLeft = this.per.reduce((a, p) => a + (p.caus.job ? p.caus.job.total - p.caus.job.next : 0), 0);
    return { passes: this.n.passes, slicesPending: this.per[0].bakeLeft + this.per[1].bakeLeft + causLeft, bytes: (st ? st.bytes : 0) + (c ? c.bytes : 0),
      errors: this.n.errors, frames: this.n.frames, swaps: this.n.swaps, build: this.build, kind: this.kind,
      quality: { ...this.quality, active: st && st.active ? st.active.key : null },
      caustics: this.per.map(p => ({ made: p.caus.made, level: p.caus.level, mix: p.caus.mix, job: p.caus.job ? { next: p.caus.job.next, total: p.caus.job.total } : null,
        frame: p.caus.frame ? { ...p.caus.frame } : null })),
      env: this.per.map(p => p.envEver) };
  }

  /** On a new device after a loss: everything made again from what was said (the cracks' texture was the old device's: give it again). */
  async rebuild(device) {
    this.device = device;
    this.views = new WeakMap(); this.cur = null; this.next = null; this.chain = Promise.resolve();
    this.inputs.cracks = null;
    for (const p of this.per) { p.bakeKey = ''; p.bakeEver = false; p.shadowKey = ''; p.sm = null; p.bakeFront = 0; p.envKey = ''; p.envEver = false; p.caus = Light._causState(); }
    this.occGen = -1; this.causOwner = -1;
    await this._build();
    await this._opticsParts(this.quality.optics);
    if (this.quality.sand3d) await this._sand3dParts();
    this.st.active = await this._variant(this.quality.optics, this.quality.precision, !!this.quality.raw, this.quality.debug || 0, !!this.quality.sand3d);
    if (this.glassRec) await this._refresh('rebuild');
    return true;
  }
  destroy() {
    const st = this.st;
    if (this.next) this._drop(this.next, [this.cur]);
    if (this.cur) this._drop(this.cur, []);
    if (st) {
      const extra = [st.noCaus, ...st.env.map(e => e.tex), ...st.env.flatMap(e => [e.passUni, ...e.mipUni])];
      if (st.caus) extra.push(st.caus.acc, ...st.caus.job, ...st.caus.tex.flat().map(t => t.tex));
      for (const o of [st.frameBuf, st.spillBuf, st.noCracks, ...st.bakeUni, ...st.bake.flat().map(b => b.tex), ...extra]) try { o.destroy(); } catch (x) { /* gone */ }
    }
    this.cur = null; this.next = null; this.st = null;
  }
}

/** How far the light's disc spreads across the window's width and height per unit of distance and of angle (the plane's slant). */
export function penumbraStretch(L, n, eu, ev) {
  const ln = dot(L, n);
  if (Math.abs(ln) < 1e-6) return [1, 1];
  const q1 = norm(cross(L, Math.abs(L[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), q2 = cross(L, q1);
  const m = qq => sub(qq, scale(L, dot(qq, n) / ln));
  return [Math.hypot(dot(m(q1), eu), dot(m(q2), eu)), Math.hypot(dot(m(q1), ev), dot(m(q2), ev))];
}

/**
 * The glass record's lathes as the WGSL reads them (wgsl/lathe.mjs): every table, its max and min
 * pyramids in one Float32Array; four vec4f a record. Record 0 the bore, 1 the outer surface (both smooth:
 * their normals turn from row to row), 2.. parts (a post's wood grain runs along it, a cap's across).
 */
export function packLathes(g) {
  const items = [
    { rows: g.bore, pyr: g.borePyr, axis: [0, 0], y0: 0, y1: g.boreY, mirror: true, base: 0, room: false, rMax: Math.max(...g.bore), material: 0, smooth: true },
    { rows: g.outer, pyr: g.outerPyr, axis: [0, 0], y0: 0, y1: g.outerY, mirror: true, base: 0, room: false, rMax: Math.max(...g.outer), material: 0, smooth: true }
  ].concat(g.parts.map(p => ({ rows: p.rows, pyr: p.pyr, axis: p.axis, y0: p.y0, y1: p.y1, mirror: p.mirror, base: p.base, room: p.room, rMax: p.rMax, material: 1,
    style: /^post/.test(p.id) ? 1 : 0 })));
  let n = 0;
  for (const it of items) n += it.rows.length + 2 * it.pyr.max.length;
  const data = new Float32Array(n), recs = new Float32Array(items.length * 16);
  let at = 0;
  items.forEach((it, i) => {
    const offR = at; data.set(it.rows, at); at += it.rows.length;
    const offMax = at; data.set(it.pyr.max, at); at += it.pyr.max.length;
    const offMin = at; data.set(it.pyr.min, at); at += it.pyr.min.length;
    recs.set([it.axis[0], it.axis[1], it.y0, it.y1, it.rows.length, it.pyr.leaves, offR, offMax, offMin, it.mirror ? 1 : 0, it.base, it.room ? 1 : 0,
      it.rMax, it.material, it.style || 0, it.smooth ? 1 : 0], 16 * i);
  });
  return { data, recs, nParts: g.parts.length };
}
