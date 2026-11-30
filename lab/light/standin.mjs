/*
 * Hourglass light test page: the stand-in for the light engine (plan B.8, Brief B: "until Brief
 * A's engine lands: a stand-in composite with the same API (a full-screen pass of N loop
 * iterations reading a texture)"). The page (test.mjs) imports createLight from here; when the
 * engine (lab/light/engine/) lands, that import changes and nothing else.
 *
 * It keeps the engine's API (plan B.2) and its shape, so the page's plumbing is the engine's:
 *   createLight({ device, format, features, onError }) -> Promise<light>
 *   light.setScene(scene)  setGlass(geo)  setLights(a, b, mix)  setQuality(q) -> Promise
 *   light.setSize({ w, h, dpr })  setInputs({ cracks, spill, sandTurned, edge, alpha })
 *   light.sandTarget() -> { texture, view, w, h, cellToTexel: { scale, x0, y0 }, format }
 *   light.sandLight(pose) -> { key, half, A, K, X, wrap, C, kw, kd, wd, tint, soft }
 *   light.encode(enc, target, pose, { now, sandMoved, slices })    records only
 *   light.stats() -> { passes, slicesPending, bytes, errors }  light.rebuild(device)  light.destroy()
 * and the test page's one addition, for its bursts (it changes nothing a later frame sees):
 *   light.bench(enc, target, job, opts)  job: 'composite' (opts.pose), 'bake' (the whole smooth
 *   bake), 'bake-slice', 'caustic-slice', 'shadow' (opts.pose)
 * What it draws is no look at all: a wall and a table, a window's glow, the glass's bore as a
 * faint body, the sand layer over it in sRGB space as the browser blends it today, the edge rule.
 * Its costs: the composite runs LOOPS iterations a pixel, each reading the sand layer (48 at step
 * 2's optics, 96 at step 3's, 160 with every bit), in f32 or, with shader-f16, f16 (alias hf);
 * the smooth bake is 16 slices of a 128 x 128 sky integral; caustics 8 slices of 16,384 photons
 * splatted with atomics; the shadow map a 512 x 512 march through the bore.
 * Inside: no document, window, navigator, fetch, animation frames, DPR, timers or clocks (the
 * host gives now); every GPU object labelled light/...; everything that can fail is made inside
 * an error scope before it is used (the fence, plan B.2), and a resized sand layer is built aside
 * and swapped between frames (at sandTarget()).
 *
 * Part of the Hourglass project. License: GPL-3.0-or-later.
 */

export const LIGHT_BUILD = 'standin-1';
export const LIGHT_KIND = 'stand-in';
/** The composite's loop count for each optics level (the stand-in's cost). */
export const LOOPS = Object.freeze({ step2: 48, step3: 96, all: 160 });
const BAKE = { size: 128, slices: 16 }, CAUSTIC = { size: 256, slices: 8, groups: 64 }, SHADOW = 512;
const U_BYTES = 256;

const UNIFORMS = /* wgsl */`
struct U {
  tgt: vec4f,     // target w, h (device px); its CSS w, h
  cam: vec4f,     // camera cx, cy (CSS px), s (CSS px a cell), roll
  gls: vec4f,     // glass x, y (room cells), theta, k
  c2t: vec4f,     // sand layer: texels a cell, x0, y0; rows in the bore table
  sz: vec4f,      // sand layer w, h (texels); the bake's reach x, y (cells)
  col: vec4f,     // the light's colour (linear), E
  dir: vec4f,     // toward the light, veil
  amb: vec4f,     // the sky's colour (linear), bounce
  edge: vec4f,    // the edge colour (sRGB), its band (CSS px)
  alp: vec4f,     // alpha: glass, sand, spill, shadow
  geo: vec4f,     // R, HB, wall, the table's y (room cells)
  tone: vec4f,    // exposure, white, time (s), the caustics' strength
};
@group(0) @binding(0) var<uniform> u: U;
`;
const BORE = /* wgsl */`
/** The glass's point for a room point: the glass turned back by theta, at its size. */
fn glassPoint(room: vec2f) -> vec2f {
  let d = (room - u.gls.xy) / u.gls.w;
  let c = cos(u.gls.z); let s = sin(u.gls.z);
  return vec2f(c * d.x - s * d.y, s * d.x + c * d.y);
}
/** The bore's half-width |y| cells from the neck (0 past the ends). */
fn halfWidth(y: f32) -> f32 {
  let n = u32(u.c2t.w);
  let a = abs(y);
  if (n < 2u || a >= f32(n - 1u)) { return 0.0; }
  let i = u32(floor(a));
  return mix(bore[i], bore[i + 1u], a - floor(a));
}
`;
const FULLSCREEN = /* wgsl */`
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return vec4f(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

function compositeWGSL(f16) {
  return (f16 ? 'enable f16;\nalias hf = f16;\n' : 'alias hf = f32;\n') + UNIFORMS + /* wgsl */`
@group(0) @binding(1) var sandT: texture_2d<f32>;
@group(0) @binding(2) var samp: sampler;
@group(0) @binding(3) var bakeT: texture_2d<f32>;
@group(0) @binding(4) var shadowT: texture_2d<f32>;
@group(0) @binding(5) var<storage, read> bore: array<f32>;
@group(0) @binding(6) var<storage, read> caus: array<u32>;
override LOOPS: u32 = 48u;
` + BORE + FULLSCREEN + /* wgsl */`
fn srgb(c: vec3f) -> vec3f {
  let lo = c * 12.92;
  let hi = 1.055 * pow(max(c, vec3f(0.0)), vec3f(1.0 / 2.4)) - 0.055;
  return select(hi, lo, c <= vec3f(0.0031308));
}
fn hash(p: vec2f) -> f32 { return fract(sin(dot(p, vec2f(12.9898, 78.233))) * 43758.5453); }

@fragment fn fs(@builtin(position) fp: vec4f) -> @location(0) vec4f {
  let dpr = u.tgt.x / u.tgt.z;
  let css = fp.xy / dpr;
  // the outermost rows are the edge colour exactly, undithered
  if (fp.y < 1.0 || fp.y > u.tgt.y - 1.0) { return vec4f(u.edge.rgb, 1.0); }
  // the screen to the room's plane z = 0, about the glass's centre, turned back by the roll
  let q = vec2f((css.x - u.cam.x) / u.cam.z, (u.cam.y - css.y) / u.cam.z);
  let cr = cos(u.cam.w); let sr = sin(u.cam.w);
  let room = u.gls.xy + vec2f(cr * q.x + sr * q.y, -sr * q.x + cr * q.y);
  let R = u.geo.x; let HB = u.geo.y; let table = u.geo.w;
  let below = room.y < table;
  // the room: plaster above the table, stone below, lit by the sky and the smooth bake
  let bk = room / (2.0 * u.sz.zw) + 0.5;
  let baked = textureSampleLevel(bakeT, samp, vec2f(bk.x, 1.0 - bk.y), 0.0).rgb;
  let base = select(vec3f(0.44, 0.40, 0.35), vec3f(0.30, 0.26, 0.21), below);
  // the window to the left: its glow on the wall, its beam across the table (softer under a veil)
  let wx = smoothstep(-3.4 * R, -2.6 * R, room.x) * (1.0 - smoothstep(-1.6 * R, -0.9 * R, room.x));
  let wy = smoothstep(0.1 * HB, 0.35 * HB, room.y) * (1.0 - smoothstep(1.0 * HB, 1.35 * HB, room.y));
  let beam = smoothstep(table - 0.6 * HB, table - 0.05 * HB, room.y) * smoothstep(-3.0 * R, 0.5 * R, room.x + (table - room.y) * 0.8);
  let win = select(wx * wy, beam, below) * (1.0 - 0.6 * u.dir.w);
  var lin = base * (u.amb.rgb * (0.6 + 0.4 * u.amb.w) + baked) + base * win * u.col.rgb * u.col.w;
  // the glass's shadow on the table, and its caustic
  if (below) {
    let su = room / (2.0 * u.sz.zw) + 0.5;
    let sh = textureSampleLevel(shadowT, samp, vec2f(su.x, 1.0 - su.y), 0.0).r;
    lin *= 1.0 - 0.55 * sh * u.alp.w;
    let ci = vec2u(clamp(su * 255.0, vec2f(0.0), vec2f(255.0)));
    lin += u.col.rgb * f32(caus[ci.y * 256u + ci.x]) * u.tone.w;
  }
  // the glass's point here, and its texel in the sand layer
  let gp = glassPoint(room);
  let uv = vec2f(u.c2t.y + u.c2t.x * gp.x, u.c2t.z - u.c2t.x * gp.y) / u.sz.xy;
  // the stand-in's cost: LOOPS iterations, each reading the sand layer; what they gather is the
  // faint glow of the sand's colour in the room
  var acc = vec4<hf>(0.0);
  let stp = 3.0 / u.sz.xy;
  for (var i = 0u; i < LOOPS; i++) {
    let o = vec2f(f32(i % 7u) - 3.0, f32(i % 5u) - 2.0) * stp;
    acc = acc * hf(0.96) + vec4<hf>(textureSampleLevel(sandT, samp, uv + o, 0.0)) * hf(0.04);
  }
  lin += vec3f(acc.rgb) * 0.12 * u.col.rgb;
  // the tone map, then sRGB
  let e = lin * u.tone.x;
  var c = srgb(e / (1.0 + e / u.tone.y));
  // the glass: its body, the sand over it in sRGB space (premultiplied, as the browser blends
  // the sand's canvas today), the front wall's sheen over that
  let hw = halfWidth(gp.y);
  if (abs(gp.y) < HB && abs(gp.x) < hw + u.geo.z) {
    if (abs(gp.x) < hw) {
      c = mix(c, c * vec3f(0.95, 0.97, 1.0) + vec3f(0.025), u.alp.x);
      let s = textureSampleLevel(sandT, samp, uv, 0.0) * u.alp.y;
      c = s.rgb + (1.0 - s.a) * c;
    }
    let rim = 1.0 - smoothstep(0.0, u.geo.z, abs(abs(gp.x) - hw));
    c = mix(c, vec3f(1.0), 0.14 * rim * u.alp.x);
  }
  // the edge rule (screen space): the band fades into the host's edge colour
  let t = clamp(min(css.y, u.tgt.w - css.y) / u.edge.w, 0.0, 1.0);
  c = mix(u.edge.rgb, c, t * t * (3.0 - 2.0 * t));
  c += (hash(fp.xy + u.tone.z) - 0.5) / 255.0;
  return vec4f(c, 1.0);
}
`;
}

const BAKE_WGSL = UNIFORMS + FULLSCREEN + /* wgsl */`
@fragment fn fs(@builtin(position) fp: vec4f) -> @location(0) vec4f {
  let uv = fp.xy / ${BAKE.size}.0;
  let room = (vec2f(uv.x, 1.0 - uv.y) - 0.5) * 2.0 * u.sz.zw;
  // a sky dome's 64 directions over this point (the smooth light; the stand-in's integral)
  var acc = vec3f(0.0);
  for (var i = 0u; i < 64u; i++) {
    let a = f32(i) * 0.09817477;
    let up = max(0.0, sin(a));
    acc += u.amb.rgb * up * (1.0 + 0.25 * sin(room.x * 0.013 + a) * cos(room.y * 0.011 - a));
  }
  return vec4f(acc * (0.5 / 64.0), 1.0);
}
`;

const SHADOW_WGSL = UNIFORMS + /* wgsl */`
@group(0) @binding(1) var<storage, read> bore: array<f32>;
` + BORE + FULLSCREEN + /* wgsl */`
@fragment fn fs(@builtin(position) fp: vec4f) -> @location(0) vec4f {
  let uv = fp.xy / ${SHADOW}.0;
  let room = (vec2f(uv.x, 1.0 - uv.y) - 0.5) * 2.0 * u.sz.zw;
  // march toward the light through the glass's bore: its occupancy along the ray
  let L = normalize(u.dir.xy + vec2f(0.0, 1e-4));
  var occ = 0.0;
  for (var i = 0u; i < 48u; i++) {
    let gp = glassPoint(room + L * f32(i) * u.geo.y * 0.05);
    if (abs(gp.y) < u.geo.y && abs(gp.x) < halfWidth(gp.y)) { occ += 0.06; }
  }
  return vec4f(min(occ, 1.0), 0.0, 0.0, 1.0);
}
`;

const CAUSTIC_WGSL = UNIFORMS + /* wgsl */`
@group(0) @binding(1) var<storage, read_write> grid: array<atomic<u32>>;
@compute @workgroup_size(256) fn cs(@builtin(global_invocation_id) id: vec3u) {
  // a photon bent through the glass (the stand-in's: a few rounds of arithmetic), splatted
  var x = f32(id.x % 128u) / 128.0 + 0.003;
  var y = f32(id.x / 128u) / 128.0 + 0.007;
  for (var i = 0u; i < 24u; i++) {
    x = fract(x + 0.618034 * sin(y * 6.2831853 + f32(i) + u.dir.x));
    y = fract(y + 0.414214 * cos(x * 6.2831853 + u.dir.y));
  }
  atomicAdd(&grid[min(u32(y * 255.0), 255u) * 256u + min(u32(x * 255.0), 255u)], 1u);
}
`;

/** The mix of two light states' numbers (a and b plain objects of the same shape). */
function mixState(a, b, m) {
  if (!b || !(m > 0)) return a;
  if (m >= 1) return b;
  const go = (x, y) => {
    if (typeof x === 'number' && typeof y === 'number') return x + (y - x) * m;
    if (Array.isArray(x) && Array.isArray(y)) return x.map((v, i) => go(v, y[i]));
    if (x && y && typeof x === 'object') { const o = {}; for (const k of Object.keys(x)) o[k] = k in y ? go(x[k], y[k]) : x[k]; return o; }
    return m < 0.5 ? x : y;
  };
  return go(a, b);
}
const norm = v => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };

export async function createLight({ device, format, features = [], onError = null } = {}) {
  const L = new StandInLight(device, format, features, onError);
  await L._build();
  return L;
}

class StandInLight {
  constructor(device, format, features, onError) {
    this.device = device; this.format = format; this.features = new Set(features || []);
    this.onError = typeof onError === 'function' ? onError : () => {};
    this.build = LIGHT_BUILD; this.kind = LIGHT_KIND;
    this.scene = { v: 1 }; this.geo = null; this.lights = { a: null, b: null, mix: 0 };
    this.quality = { optics: 'step2', precision: 'f32' };
    this.size = { w: 390, h: 844, dpr: 1 };
    this.inputs = { cracks: null, spill: null, sandTurned: false, edge: [0.043, 0.047, 0.055], alpha: { glass: 1, sand: 1, spill: 1, shadow: 1 } };
    this.n = { passes: 0, errors: 0, frames: 0 };
    this.errorList = [];
    this._views = new WeakMap();
    this._lastShadow = null; this._settledAt = -Infinity; this._shadowAt = -Infinity;
    this.bakeLeft = BAKE.slices; this.causticLeft = CAUSTIC.slices;
    this._uData = new Float32Array(U_BYTES / 4);
  }

  /* ---- the fence: make inside error scopes, use only what came back clean ---- */
  _fail(what, e) {
    const msg = `light/${what}: ${String(e && e.message || e)}`;
    this.n.errors++;
    if (this.errorList.length < 20) this.errorList.push(msg);
    try { this.onError(msg); } catch (x) { /* the host's own */ }
    return msg;
  }
  /**
   * make() runs at once (it makes objects; it may return a promise of pipelines it started): the
   * scopes are popped right after, so they hold this light's calls only, never Real sand's work
   * submitted while a pipeline compiles; a pipeline that fails says so by its promise.
   */
  async _scoped(what, make) {
    const d = this.device;
    d.pushErrorScope('out-of-memory'); d.pushErrorScope('validation');
    let out, thrown = null;
    try { out = make(); } catch (e) { thrown = e; }
    const pv = d.popErrorScope(), po = d.popErrorScope();
    let res = null;
    try { res = await out; } catch (e) { thrown = thrown || e; }
    const [val, oom] = await Promise.all([pv, po]);
    const err = thrown || val || oom;
    if (err) throw new Error(this._fail(what, err));
    return res;
  }

  /** A shader module, its compilation's errors thrown with their line and column (a pipeline's error says only that it is invalid). */
  async _module(label, code) {
    const m = await this._scoped(label, () => this.device.createShaderModule({ label, code }));
    const info = m.getCompilationInfo ? await m.getCompilationInfo() : { messages: [] };
    const errs = info.messages.filter(x => x.type === 'error');
    if (errs.length) throw new Error(this._fail(label.replace(/^light\//, ''), errs.map(x => `${x.lineNum}:${x.linePos} ${x.message}`).join('; ')));
    return m;
  }

  async _build() {
    const d = this.device;
    const [bakeM, shadowM, causM] = [await this._module('light/bake module', BAKE_WGSL), await this._module('light/shadow module', SHADOW_WGSL), await this._module('light/caustic module', CAUSTIC_WGSL)];
    this.variants = new Map(); this.modules = new Map();
    this.bytes = 0;
    const pipes = await this._scoped('start set', () => {
      const U = GPUBufferUsage, T = GPUTextureUsage;
      this.uBuf = d.createBuffer({ label: 'light/uniforms', size: U_BYTES, usage: U.UNIFORM | U.COPY_DST });
      this.sampler = d.createSampler({ label: 'light/sampler', magFilter: 'linear', minFilter: 'linear', addressModeU: 'clamp-to-edge', addressModeV: 'clamp-to-edge' });
      const tex = (label, size, format, usage) => { this.bytes += size * size * (format === 'rgba16float' ? 8 : 4); return d.createTexture({ label, size: [size, size], format, usage }); };
      this.bake = tex('light/bake', BAKE.size, 'rgba16float', T.RENDER_ATTACHMENT | T.TEXTURE_BINDING);
      this.bakeScratch = tex('light/bake scratch', BAKE.size, 'rgba16float', T.RENDER_ATTACHMENT | T.TEXTURE_BINDING);
      this.shadow = tex('light/shadow', SHADOW, 'rgba8unorm', T.RENDER_ATTACHMENT | T.TEXTURE_BINDING);
      this.shadowScratch = tex('light/shadow scratch', SHADOW, 'rgba8unorm', T.RENDER_ATTACHMENT | T.TEXTURE_BINDING);
      const cb = CAUSTIC.size * CAUSTIC.size * 4;
      this.caustic = d.createBuffer({ label: 'light/caustics', size: cb, usage: U.STORAGE | U.COPY_DST });
      this.causticScratch = d.createBuffer({ label: 'light/caustics scratch', size: cb, usage: U.STORAGE | U.COPY_DST });
      this.bytes += 2 * cb + U_BYTES;
      this.bakeView = this.bake.createView({ label: 'light/bake view' }); this.bakeScratchView = this.bakeScratch.createView({ label: 'light/bake scratch view' });
      this.shadowView = this.shadow.createView({ label: 'light/shadow view' }); this.shadowScratchView = this.shadowScratch.createView({ label: 'light/shadow scratch view' });
      // the bore table (none until setGlass): one row
      this._boreRows = 0;
      this.boreBuf = d.createBuffer({ label: 'light/bore', size: 16, usage: U.STORAGE | U.COPY_DST });
      this.compLayout = d.createBindGroupLayout({ label: 'light/composite layout', entries: [
        { binding: 0, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } },
        { binding: 1, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
        { binding: 2, visibility: GPUShaderStage.FRAGMENT, sampler: { type: 'filtering' } },
        { binding: 3, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
        { binding: 4, visibility: GPUShaderStage.FRAGMENT, texture: { sampleType: 'float' } },
        { binding: 5, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'read-only-storage' } },
        { binding: 6, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'read-only-storage' } }] });
      this.uniLayout = d.createBindGroupLayout({ label: 'light/uniform layout', entries: [{ binding: 0, visibility: GPUShaderStage.FRAGMENT | GPUShaderStage.COMPUTE, buffer: { type: 'uniform' } }] });
      this.shadowLayout = d.createBindGroupLayout({ label: 'light/shadow layout', entries: [
        { binding: 0, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'uniform' } }, { binding: 1, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'read-only-storage' } }] });
      this.causticLayout = d.createBindGroupLayout({ label: 'light/caustic layout', entries: [
        { binding: 0, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'uniform' } }, { binding: 1, visibility: GPUShaderStage.COMPUTE, buffer: { type: 'storage' } }] });
      const pl = (label, layout) => d.createPipelineLayout({ label, bindGroupLayouts: [layout] });
      this.compPipeLayout = pl('light/composite pipeline layout', this.compLayout);
      return Promise.all([
        d.createRenderPipelineAsync({ label: 'light/bake', layout: pl('light/bake pipeline layout', this.uniLayout), vertex: { module: bakeM, entryPoint: 'vs' },
          fragment: { module: bakeM, entryPoint: 'fs', targets: [{ format: 'rgba16float' }] }, primitive: { topology: 'triangle-list' } }),
        d.createRenderPipelineAsync({ label: 'light/shadow', layout: pl('light/shadow pipeline layout', this.shadowLayout), vertex: { module: shadowM, entryPoint: 'vs' },
          fragment: { module: shadowM, entryPoint: 'fs', targets: [{ format: 'rgba8unorm' }] }, primitive: { topology: 'triangle-list' } }),
        d.createComputePipelineAsync({ label: 'light/caustics', layout: pl('light/caustic pipeline layout', this.causticLayout), compute: { module: causM, entryPoint: 'cs' } })]);
    });
    [this.bakePipe, this.shadowPipe, this.causticPipe] = pipes;
    // the composite at the quality set (step 2's optics in f32 unless set otherwise)
    await this._variant(this.quality.optics, this.quality.precision);
    this.active = this.variants.get(this._key(this.quality.optics, this.quality.precision));
    this.sand = null; this._next = null;
    if (this.geo) await this._resizeSand();
    this._groups();
    this.bakeLeft = BAKE.slices; this.causticLeft = CAUSTIC.slices; this._lastShadow = null;
  }

  _key(optics, precision) { return optics + ':' + precision; }
  /** The composite for an optics level and a precision, made once (the stand-in's "override constants compiled on demand"). */
  async _variant(optics, precision) {
    const key = this._key(optics, precision);
    if (this.variants.has(key)) return this.variants.get(key);
    if (!(optics in LOOPS)) throw new Error(this._fail('quality', `no optics level ${optics}`));
    const f16 = precision === 'f16';
    if (f16 && !this.device.features.has('shader-f16')) throw new Error(this._fail('quality', 'f16 needs the shader-f16 feature, which this device was not given'));
    const m = this.modules.get(precision) || await this._module(`light/composite module ${precision}`, compositeWGSL(f16));
    this.modules.set(precision, m);
    const pipe = await this._scoped(`composite ${key}`, () => {
      return this.device.createRenderPipelineAsync({ label: `light/composite ${optics} ${precision}`, layout: this.compPipeLayout,
        vertex: { module: m, entryPoint: 'vs' }, fragment: { module: m, entryPoint: 'fs', targets: [{ format: this.format }], constants: { LOOPS: LOOPS[optics] } },
        primitive: { topology: 'triangle-list' } });
    });
    const v = { key, optics, precision, loops: LOOPS[optics], pipe };
    this.variants.set(key, v);
    return v;
  }

  /** The sand layer for the glass and the size: built aside, swapped in at the next sandTarget(). */
  async _resizeSand() {
    const g = this.geo, d = this.device, sz = this.size;
    if (!g) return;
    const max = d.limits.maxTextureDimension2D;
    // texels a cell: the device pixels a cell gets with the glass fitted to the screen (the page's home)
    let scale = Math.max(1, sz.dpr * Math.min(0.94 * sz.w / g.AW, 0.86 * sz.h / g.AH));
    const hw = g.R + g.wall + 2, hh = g.HB + 2;
    scale = Math.min(scale, (max - 2) / (2 * hw), (max - 2) / (2 * hh));
    scale = Math.round(scale * 4) / 4;
    const w = Math.ceil(2 * hw * scale), h = Math.ceil(2 * hh * scale);
    const key = `${w}x${h}@${scale}:${this.format}`;
    if (this.sand && this.sand.key === key) return;
    const tex = await this._scoped('sand layer', () => d.createTexture({ label: 'light/sand layer', size: [w, h], format: this.format,
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.COPY_SRC }));
    const next = { key, texture: tex, view: tex.createView({ label: 'light/sand layer view' }), w, h, cellToTexel: { scale, x0: w / 2, y0: h / 2 }, format: this.format };
    if (!this.sand) { this.sand = next; this._groups(); }
    else { if (this._next) this._next.texture.destroy(); this._next = next; }
  }
  _groups() {
    if (!this.sand || !this.uBuf) return;
    const d = this.device;
    const mk = (bake, shadow, caustic) => d.createBindGroup({ label: 'light/composite group', layout: this.compLayout, entries: [
      { binding: 0, resource: { buffer: this.uBuf } }, { binding: 1, resource: this.sand.view }, { binding: 2, resource: this.sampler },
      { binding: 3, resource: bake }, { binding: 4, resource: shadow }, { binding: 5, resource: { buffer: this.boreBuf } }, { binding: 6, resource: { buffer: caustic } }] });
    this.compGroup = mk(this.bakeView, this.shadowView, this.caustic);
    this.uniGroup = d.createBindGroup({ label: 'light/uniform group', layout: this.uniLayout, entries: [{ binding: 0, resource: { buffer: this.uBuf } }] });
    this.shadowGroup = d.createBindGroup({ label: 'light/shadow group', layout: this.shadowLayout, entries: [{ binding: 0, resource: { buffer: this.uBuf } }, { binding: 1, resource: { buffer: this.boreBuf } }] });
    this.causticGroup = d.createBindGroup({ label: 'light/caustic group', layout: this.causticLayout, entries: [{ binding: 0, resource: { buffer: this.uBuf } }, { binding: 1, resource: { buffer: this.caustic } }] });
    this.causticScratchGroup = d.createBindGroup({ label: 'light/caustic scratch group', layout: this.causticLayout, entries: [{ binding: 0, resource: { buffer: this.uBuf } }, { binding: 1, resource: { buffer: this.causticScratch } }] });
  }

  /* ---- the API ---- */
  setScene(scene) { this.scene = scene || { v: 1 }; this.bakeLeft = BAKE.slices; }
  /** geo: { R, HB, wall, q, AW, AH, capHalf, bore: the inner half-width per cell from the neck (array) }. */
  setGlass(geo) {
    this.geo = { R: geo.R, HB: geo.HB, wall: geo.wall, q: geo.q, AW: geo.AW, AH: geo.AH, capHalf: geo.capHalf, slabH: geo.slabH };
    const rows = Float32Array.from(geo.bore || []);
    this._boreRows = rows.length; this._boreData = Array.from(rows);
    const d = this.device;
    if (this.boreBuf) this.boreBuf.destroy();
    this.boreBuf = d.createBuffer({ label: 'light/bore', size: Math.max(16, Math.ceil(rows.byteLength / 4) * 4), usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_DST });
    if (rows.length) d.queue.writeBuffer(this.boreBuf, 0, rows);
    this._lastShadow = null; this.causticLeft = CAUSTIC.slices;
    this._groups();
    return this._resizeSand();
  }
  setLights(a, b = null, mix = 0) {
    const was = JSON.stringify([this.lights.a, this.lights.b]);
    this.lights = { a, b, mix };
    if (JSON.stringify([a, b]) !== was) { this.bakeLeft = BAKE.slices; this.causticLeft = CAUSTIC.slices; }
  }
  /** q: { optics: 'step2' | 'step3' | 'all', precision: 'f32' | 'f16' }: resolves once that composite is ready (it is used from then on). */
  async setQuality(q = {}) {
    const optics = q.optics || this.quality.optics, precision = q.precision || this.quality.precision;
    const v = await this._variant(optics, precision);
    this.quality = { ...this.quality, ...q, optics, precision };
    this.active = v;
    return true;
  }
  setSize({ w, h, dpr }) { this.size = { w, h, dpr }; return this._resizeSand(); }
  setInputs(inp = {}) { this.inputs = { ...this.inputs, ...inp, alpha: { ...this.inputs.alpha, ...(inp.alpha || {}) } }; }
  sandTarget() {
    if (this._next) { const old = this.sand; this.sand = this._next; this._next = null; this._groups(); if (old) old.texture.destroy(); }
    const s = this.sand;
    return s ? { texture: s.texture, view: s.view, w: s.w, h: s.h, cellToTexel: { ...s.cellToTexel }, format: s.format } : null;
  }
  sandLight(pose) {
    const st = mixState(this.lights.a, this.lights.b, this.lights.mix) || {};
    const sd = st.sand || {}, dir = norm(st.dir || [-0.5, 0.6, 0.6]), th = pose && pose.glass ? pose.glass.theta : 0;
    // the light is the room's: in the glass's frame it is turned back by the glass's angle
    const c = Math.cos(th), s = Math.sin(th), key = norm([c * dir[0] - s * dir[1], s * dir[0] + c * dir[1], dir[2]]);
    const half = norm([key[0], key[1], key[2] + 1]);
    return { key, half, A: sd.A, K: sd.K, X: sd.X, wrap: sd.wrap, C: sd.C, kw: sd.kw, kd: sd.kd, wd: sd.wd, tint: sd.tint, soft: (st.veil || 0) > 0.5 };
  }

  /** The frame's uniforms (prepare: nothing here records or throws on the GPU). */
  _uniforms(target, pose, now) {
    const st = mixState(this.lights.a, this.lights.b, this.lights.mix) || {}, g = this.geo || { R: 95, HB: 222, wall: 2.8, q: 1.08, capHalf: 121 };
    const sand = this.sand, i = this.inputs, a = i.alpha, cam = pose.camera, gl = pose.glass, F = this._uData;
    const dir = norm(st.dir || [-0.5, 0.6, 0.6]), col = st.colour || [1, 0.95, 0.85], sky = st.sky || [0.35, 0.37, 0.42], tone = st.tone || {};
    F.set([target.width, target.height, this.size.w, this.size.h,
      cam.cx, cam.cy, cam.s, cam.roll || 0,
      gl.x, gl.y, gl.theta, gl.k || 1,
      sand ? sand.cellToTexel.scale : 1, sand ? sand.cellToTexel.x0 : 0, sand ? sand.cellToTexel.y0 : 0, this._boreRows,
      sand ? sand.w : 1, sand ? sand.h : 1, 3 * (g.capHalf || g.R * 1.3), 2 * (g.HB + 20 * (g.q || 1)),
      col[0], col[1], col[2], st.E ?? 1,
      dir[0], dir[1], dir[2], st.veil || 0,
      sky[0], sky[1], sky[2], st.bounce ?? 0.5,
      i.edge[0], i.edge[1], i.edge[2], 96,
      a.glass ?? 1, a.sand ?? 1, a.spill ?? 1, a.shadow ?? 1,
      g.R, g.HB, g.wall, -(g.HB + 14 * (g.q || 1)),
      tone.exposure ?? 1, tone.white ?? 4, (now || 0) / 1000 % 1000, 0.0006]);
    this.device.queue.writeBuffer(this.uBuf, 0, F);
  }
  _viewOf(texture) {
    let v = this._views.get(texture);
    if (!v) { v = texture.createView({ label: 'light/target view' }); this._views.set(texture, v); }
    return v;
  }
  _fullscreen(enc, label, view, pipe, group, scissor) {
    const p = enc.beginRenderPass({ label, colorAttachments: [{ view, loadOp: scissor ? 'load' : 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }] });
    p.setPipeline(pipe); p.setBindGroup(0, group);
    if (scissor) p.setScissorRect(...scissor);
    p.draw(3); p.end();
    this.n.passes++;
  }
  _bakeSlice(enc, view, k) {
    const rows = BAKE.size / BAKE.slices;
    this._fullscreen(enc, 'light/bake slice', view, this.bakePipe, this.uniGroup, [0, k * rows, BAKE.size, rows]);
  }
  _causticSlice(enc, group) {
    const p = enc.beginComputePass({ label: 'light/caustic slice' });
    p.setPipeline(this.causticPipe); p.setBindGroup(0, group); p.dispatchWorkgroups(CAUSTIC.groups); p.end();
    this.n.passes++;
  }
  _ready() { return !!(this.active && this.sand && this.compGroup && this.uniGroup); }

  /**
   * The frame: the due slices (at most `slices`), the shadow map when the glass has moved, then the
   * composite into target (a GPUTexture of the light's format). Records only: everything is made
   * beforehand, so nothing can fail between a pass's begin and its end.
   */
  encode(enc, target, pose, { now = 0, sandMoved = false, slices = 1 } = {}) {
    if (!this._ready()) throw new Error('light: not ready (no glass or no sand layer yet)');
    this.n.passes = 0;
    this._uniforms(target, pose, now);
    const gl = pose.glass, moved = !this._lastShadow || this._lastShadow.theta !== gl.theta || this._lastShadow.x !== gl.x || this._lastShadow.y !== gl.y;
    if (moved) this._settledAt = now;
    let left = Number.isFinite(slices) ? Math.max(0, slices | 0) : Infinity;
    // the smooth bake, in slices
    while (this.bakeLeft > 0 && left > 0) { this._bakeSlice(enc, this.bakeView, BAKE.slices - this.bakeLeft); this.bakeLeft--; left--; }
    // the shadow map: each frame of a move; the sand's part at most twice a second
    if (moved || (sandMoved && now - this._shadowAt >= 500)) {
      this._fullscreen(enc, 'light/shadow map', this.shadowView, this.shadowPipe, this.shadowGroup, null);
      this._lastShadow = { theta: gl.theta, x: gl.x, y: gl.y }; this._shadowAt = now;
      if (moved) this.causticLeft = CAUSTIC.slices;
    }
    // caustics: from 0.15 s after the glass settles, in slices
    while (this.causticLeft > 0 && left > 0 && now - this._settledAt >= 150) {
      if (this.causticLeft === CAUSTIC.slices) enc.clearBuffer(this.caustic);
      this._causticSlice(enc, this.causticGroup); this.causticLeft--; left--;
    }
    this._fullscreen(enc, 'light/composite', target === this._lastTarget ? this._lastView : this._viewOfFrame(target), this.active.pipe, this.compGroup, null);
    this.n.frames++;
  }
  /** A canvas's texture is new each frame: its view is made once for it. */
  _viewOfFrame(target) { this._lastTarget = target; this._lastView = target.createView({ label: 'light/frame view' }); return this._lastView; }

  /** The test page's bursts: one unit of a job into enc, touching nothing a later frame sees (scratch targets). */
  bench(enc, target, job, opts = {}) {
    if (!this._ready()) throw new Error('light: not ready');
    const pose = opts.pose || { camera: { cx: this.size.w / 2, cy: this.size.h / 2, s: 1, roll: 0 }, glass: { x: 0, y: 0, theta: 0, k: 1 } };
    if (opts.uniforms !== false) this._uniforms(target || { width: this.size.w, height: this.size.h }, pose, opts.now || 0);
    if (job === 'composite') this._fullscreen(enc, 'light/composite', this._viewOf(target), this.active.pipe, this.compGroup, null);
    else if (job === 'bake') { for (let k = 0; k < BAKE.slices; k++) this._bakeSlice(enc, this.bakeScratchView, k); }
    else if (job === 'bake-slice') this._bakeSlice(enc, this.bakeScratchView, (opts.k || 0) % BAKE.slices);
    else if (job === 'caustic-slice') this._causticSlice(enc, this.causticScratchGroup);
    else if (job === 'shadow') this._fullscreen(enc, 'light/shadow map', this.shadowScratchView, this.shadowPipe, this.shadowGroup, null);
    else throw new Error(`light: no bench job ${job}`);
  }

  stats() {
    const s = this.sand;
    return { passes: this.n.passes, slicesPending: this.bakeLeft + this.causticLeft, bytes: this.bytes + (s ? s.w * s.h * 4 : 0) + (this._next ? this._next.w * this._next.h * 4 : 0),
      errors: this.n.errors, frames: this.n.frames, build: this.build, kind: this.kind, quality: { ...this.quality, loops: this.active ? this.active.loops : null } };
  }

  /** On a new device after a loss: everything made again from what was set. */
  async rebuild(device) {
    this.device = device;
    this._views = new WeakMap(); this._lastTarget = null; this._lastView = null;
    const geo = this.geo, bore = this._boreData;
    this.sand = null; this._next = null;
    await this._build();
    if (geo) await this.setGlass({ ...geo, bore });
    await this.setQuality(this.quality);
  }
  destroy() {
    for (const t of [this.bake, this.bakeScratch, this.shadow, this.shadowScratch, this.sand && this.sand.texture, this._next && this._next.texture]) try { t && t.destroy(); } catch (e) { /* gone */ }
    for (const b of [this.uBuf, this.caustic, this.causticScratch, this.boreBuf]) try { b && b.destroy(); } catch (e) { /* gone */ }
    this.sand = null; this._next = null; this.active = null;
  }
}
