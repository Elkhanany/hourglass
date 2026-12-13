/*
 * Hourglass light test page: its own GPU work, apart from the light's and Real sand's. No page
 * (no document): the device the page asks for, the pipelines' times, a burst's timing, the GPU's
 * own pass times where timestamp-query is offered, the synthetic sweep, the patches brighter than
 * white, readbacks, and the probe scene's synthetic sand layer.
 *
 * Part of the Hourglass project. License: GPL-3.0-or-later.
 */

/** The page build this file is of (measure.mjs PAGE_BUILD): a browser can cache it apart from the others (filesSay). */
export const PAGE_BUILD = '6';

/** The adapter's features the page reports (plan B.8 Brief B 1). */
export const FEATURES = ['shader-f16', 'timestamp-query', 'float32-filterable', 'rg11b10ufloat-renderable'];
/** The adapter's limits the page reports. */
export const LIMITS = ['maxTextureDimension2D', 'maxBufferSize', 'maxStorageBufferBindingSize', 'maxComputeWorkgroupStorageSize', 'maxComputeInvocationsPerWorkgroup',
  'maxStorageBuffersPerShaderStage', 'maxSampledTexturesPerShaderStage', 'maxColorAttachmentBytesPerSample', 'maxBindGroups', 'maxComputeWorkgroupsPerDimension'];

/**
 * The page's device (plan B.8 Brief B: "the page's own createDevice also asks for shader-f16 and
 * timestamp-query when offered"): Real sand's request (realsand/solver.mjs createDevice: the
 * high-performance adapter, WebGPU's default limits with 8 storage buffers a stage) plus those
 * features. Should the device not open with them, the error is kept and it opens as Real sand's
 * own. Returns what Real sand's createDevice returns ({ adapter, device, info }) and the rest.
 */
export async function openDevice(want = ['shader-f16', 'timestamp-query']) {
  const now = () => performance.now();
  if (!globalThis.navigator?.gpu) throw Object.assign(new Error('WebGPU is not available'), { code: 'nogpu' });
  let t = now();
  const adapter = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
  const adapterMs = now() - t;
  if (!adapter) throw Object.assign(new Error('No WebGPU adapter'), { code: 'noadapter', adapterMs });
  let info = adapter.info;
  if (!info && adapter.requestAdapterInfo) { try { info = await adapter.requestAdapterInfo(); } catch (e) { info = null; } }
  const i = info || {};
  const features = {}, limits = {};
  for (const f of FEATURES) features[f] = adapter.features.has(f);
  for (const l of LIMITS) limits[l] = adapter.limits[l];
  const required = want.filter(f => adapter.features.has(f));
  const requiredLimits = { maxStorageBuffersPerShaderStage: Math.min(8, adapter.limits.maxStorageBuffersPerShaderStage) };
  let device = null, deviceError = 'none';
  t = now();
  try { device = await adapter.requestDevice({ requiredFeatures: required, requiredLimits }); }
  catch (e) {
    deviceError = String(e && e.message || e);
    try { device = await adapter.requestDevice({ requiredLimits }); required.length = 0; }
    catch (e2) { throw Object.assign(new Error(String(e2 && e2.message || e2)), { code: 'device', adapterMs, deviceError }); }
  }
  const deviceMs = now() - t;
  return {
    adapter, device,
    info: { vendor: i.vendor || '', architecture: i.architecture || '', device: i.device || '', description: i.description || '',
      fallback: !!(adapter.isFallbackAdapter || i.isFallbackAdapter) },
    features, limits, granted: required.slice(), deviceError, adapterMs, deviceMs
  };
}

/**
 * Time every pipeline made on this device from now on (plan B.8 Brief B 0: "each
 * create*PipelineAsync"): log gets { label, kind, ms, group } for each, group being what
 * groupOf(descriptor) says (by its label: several starts run side by side). Returns a function
 * that stops it. Pipelines made at once compile side by side: each one's time includes its wait.
 */
export function timePipelines(device, log, groupOf = () => '') {
  const saved = {};
  for (const [name, kind] of [['createRenderPipelineAsync', 'render'], ['createComputePipelineAsync', 'compute']]) {
    const f = device[name];
    saved[name] = f;
    device[name] = function (desc) {
      const t0 = performance.now(), group = groupOf(desc);
      return f.call(device, desc).then(p => { log.push({ label: desc && desc.label || '(no label)', kind, ms: performance.now() - t0, group }); return p; },
        e => { log.push({ label: desc && desc.label || '(no label)', kind, ms: performance.now() - t0, group, failed: String(e && e.message || e) }); throw e; });
    };
  }
  return () => { for (const k of Object.keys(saved)) device[k] = saved[k]; };
}

/** A command buffer of record(enc)'s work, submitted alone: ms from its submit until the GPU is done. */
export async function timeSubmit(device, record, label = 'light-test/burst') {
  const enc = device.createCommandEncoder({ label });
  record(enc);
  const cb = enc.finish();
  const t0 = performance.now();
  device.queue.submit([cb]);
  await device.queue.onSubmittedWorkDone();
  return performance.now() - t0;
}
/**
 * The sand lab's burst (lab/sand/main.mjs burst): with nothing else in flight, `small` units in
 * one command buffer and `big` in another, `rounds` times each (after one of each to warm up).
 * one(enc, k) records unit k. Returns { smallMs, bigMs } (arrays).
 */
export async function burst(device, { small, big, rounds }, one, label) {
  const rec = n => enc => { for (let k = 0; k < n; k++) one(enc, k); };
  await timeSubmit(device, rec(small), label); await timeSubmit(device, rec(big), label);
  const smallMs = [], bigMs = [];
  for (let r = 0; r < rounds; r++) { smallMs.push(await timeSubmit(device, rec(small), label)); bigMs.push(await timeSubmit(device, rec(big), label)); }
  return { smallMs, bigMs };
}
/**
 * A burst that no slow device can be hurt by (a browser can end its graphics process when a command buffer is not done 3 s
 * after its submit): ONE unit alone is timed first, twice (the smaller time is the unit's), and plan(unitMs, want) (the page's:
 * measure.mjs burstPlan) then says the sizes that keep a burst within its budget. One burst is in flight at a time, as in burst.
 *  - a first unit over o.unitMax ms is not submitted again: throws 'too slow to measure safely here (one took N ms)';
 *  - plan.by 'single frames' (two units do not fit the budget): one more single unit, three in all: { singles };
 *  - else the warm pair and plan.rounds rounds, as burst; a burst that took over o.burstMax ms ends it: throws.
 * o.time(record, units, label): a command buffer's time (timeSubmit by default; the page's ?quick=1 can pretend a slower device
 * through it). o.onPlan(plan, unitMs): told the plan before the bursts. Returns { smallMs, bigMs, singles, plan, unitMs }.
 */
export async function safeBurst(device, want, one, label, plan, o = {}) {
  const time = o.time || ((record, units, lb) => timeSubmit(device, record, lb));
  const rec = n => enc => { for (let k = 0; k < n; k++) one(enc, k); };
  const unitMax = o.unitMax ?? 1500, burstMax = o.burstMax ?? 1600;
  const u1 = await time(rec(1), 1, label);
  if (u1 > unitMax) throw new Error(`too slow to measure safely here (one took ${Math.round(u1)} ms)`);
  const u2 = await time(rec(1), 1, label), unitMs = Math.min(u1, u2), p = plan(unitMs, want);
  if (o.onPlan) o.onPlan(p, unitMs);
  if (p.by === 'single frames') {
    const singles = [u1, u2];
    if (u2 <= unitMax) singles.push(await time(rec(1), 1, label));
    return { smallMs: [], bigMs: [], singles, plan: p, unitMs };
  }
  const timed = async n => { const t = await time(rec(n), n, label); if (t > burstMax) throw new Error(`a burst of ${n} took ${Math.round(t)} ms: too slow to go on safely`); return t; };
  await timed(p.small); await timed(p.big);
  const smallMs = [], bigMs = [];
  for (let r = 0; r < p.rounds; r++) { smallMs.push(await timed(p.small)); bigMs.push(await timed(p.big)); }
  return { smallMs, bigMs, singles: [u1, u2], plan: p, unitMs };
}

/**
 * The GPU's own pass times (timestamp-query, where the device has it): wrap(enc) gives an encoder
 * whose passes, whoever begins them, write their start and end; read() resolves to
 * [{ label, ms }] in the order they were begun. Chrome rounds these to 100 us unless told not to.
 */
export function passTimer(device, max = 64) {
  const qs = device.createQuerySet({ label: 'light-test/timestamps', type: 'timestamp', count: 2 * max });
  const resolve = device.createBuffer({ label: 'light-test/timestamps resolve', size: 16 * max, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC });
  const read = device.createBuffer({ label: 'light-test/timestamps read', size: 16 * max, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
  const labels = [];
  const wrap = enc => new Proxy(enc, {
    get(t, prop) {
      if ((prop === 'beginRenderPass' || prop === 'beginComputePass') && labels.length < max) {
        return desc => {
          const i = labels.length;
          labels.push((desc && desc.label) || prop);
          return t[prop]({ ...(desc || {}), timestampWrites: { querySet: qs, beginningOfPassWriteIndex: 2 * i, endOfPassWriteIndex: 2 * i + 1 } });
        };
      }
      const v = t[prop];
      return typeof v === 'function' ? v.bind(t) : v;
    }
  });
  return {
    wrap,
    /** After the wrapped encoder's last pass: resolve into enc (the same one or the next). */
    resolveInto(enc) { if (labels.length) { enc.resolveQuerySet(qs, 0, 2 * labels.length, resolve, 0); enc.copyBufferToBuffer(resolve, 0, read, 0, 16 * labels.length); } },
    async read() {
      if (!labels.length) return [];
      await read.mapAsync(GPUMapMode.READ);
      const ts = new BigUint64Array(read.getMappedRange().slice(0, 16 * labels.length));
      read.unmap();
      return labels.map((label, i) => ({ label, ms: Number(ts[2 * i + 1] - ts[2 * i]) / 1e6 }));
    },
    destroy() { qs.destroy(); resolve.destroy(); read.destroy(); }
  };
}

const FULLSCREEN = /* wgsl */`
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return vec4f(p * 2.0 - 1.0, 0.0, 1.0);
}
`;

/**
 * The synthetic sweep (plan B.8 Brief B 3): a full-screen pass of n loop iterations, each
 * reading a texture, at 3x and 2x: is the GPU held by the pixels or by the arithmetic?
 * The loop count is a uniform, so one pipeline serves every count.
 */
export async function makeSweep(device, format) {
  const code = /* wgsl */`
struct S { n: u32, w: f32, h: f32, pad: f32 };
@group(0) @binding(0) var<uniform> s: S;
@group(0) @binding(1) var t: texture_2d<f32>;
@group(0) @binding(2) var smp: sampler;
` + FULLSCREEN + /* wgsl */`
@fragment fn fs(@builtin(position) p: vec4f) -> @location(0) vec4f {
  let uv = p.xy / vec2f(s.w, s.h);
  var acc = vec4f(0.0);
  for (var i = 0u; i < s.n; i++) {
    acc = acc * 0.97 + textureSampleLevel(t, smp, uv + vec2f(f32(i % 7u), f32(i % 5u)) * 0.003, 0.0) * 0.03;
  }
  return vec4f(acc.rgb + vec3f(uv, 0.2) * 0.1, 1.0);
}
`;
  const m = await moduleOf(device, 'light-test/sweep module', code);
  const pipe = await device.createRenderPipelineAsync({ label: 'light-test/sweep', layout: 'auto', vertex: { module: m, entryPoint: 'vs' },
    fragment: { module: m, entryPoint: 'fs', targets: [{ format }] }, primitive: { topology: 'triangle-list' } });
  const tex = device.createTexture({ label: 'light-test/sweep texture', size: [256, 256], format: 'rgba8unorm', usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST });
  const px = new Uint8Array(256 * 256 * 4);
  for (let i = 0; i < px.length; i++) px[i] = (i * 2654435761) >>> 24;
  device.queue.writeTexture({ texture: tex }, px, { bytesPerRow: 1024 }, [256, 256]);
  const ubuf = device.createBuffer({ label: 'light-test/sweep uniforms', size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const group = device.createBindGroup({ label: 'light-test/sweep group', layout: pipe.getBindGroupLayout(0), entries: [
    { binding: 0, resource: { buffer: ubuf } }, { binding: 1, resource: tex.createView() }, { binding: 2, resource: device.createSampler({ magFilter: 'linear', minFilter: 'linear' }) }] });
  const views = new WeakMap();
  return {
    /** Before a burst: the loop count and the target's size (one value for every pass of the burst). */
    set(n, w, h) { device.queue.writeBuffer(ubuf, 0, new Uint32Array([n])); device.queue.writeBuffer(ubuf, 4, new Float32Array([w, h])); },
    encode(enc, target) {
      let v = views.get(target);
      if (!v) { v = target.createView({ label: 'light-test/sweep target view' }); views.set(target, v); }
      const p = enc.beginRenderPass({ label: 'light-test/sweep', colorAttachments: [{ view: v, loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 1 } }] });
      p.setPipeline(pipe); p.setBindGroup(0, group); p.draw(3); p.end();
    },
    destroy() { tex.destroy(); ubuf.destroy(); }
  };
}

/** A shader module of the page's, its compilation's errors thrown with their line and column. */
export async function moduleOf(device, label, code) {
  const m = device.createShaderModule({ label, code });
  const info = m.getCompilationInfo ? await m.getCompilationInfo() : { messages: [] };
  const errs = info.messages.filter(x => x.type === 'error');
  if (errs.length) throw new Error(`${label}: ${errs.map(x => `${x.lineNum}:${x.linePos} ${x.message}`).join('; ')}`);
  return m;
}

/** An offscreen target the size of a canvas at a scale (device pixels), in a format, kept for the bursts. */
export function makeTarget(device, w, h, format, label) {
  return device.createTexture({ label, size: [Math.max(1, Math.round(w)), Math.max(1, Math.round(h))], format,
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC | GPUTextureUsage.TEXTURE_BINDING });
}

/** A texture's pixels: { bytes, bpr, w, h } (rows of bpr bytes, 4 bytes a pixel). */
export async function readTexture(device, texture) {
  const w = texture.width, h = texture.height, bpr = Math.ceil(w * 4 / 256) * 256;
  const buf = device.createBuffer({ label: 'light-test/readback', size: bpr * h, usage: GPUBufferUsage.MAP_READ | GPUBufferUsage.COPY_DST });
  const enc = device.createCommandEncoder({ label: 'light-test/readback' });
  enc.copyTextureToBuffer({ texture }, { buffer: buf, bytesPerRow: bpr }, [w, h]);
  device.queue.submit([enc.finish()]);
  await buf.mapAsync(GPUMapMode.READ);
  const bytes = new Uint8Array(buf.getMappedRange().slice(0));
  buf.unmap(); buf.destroy();
  return { bytes, bpr, w, h };
}

/**
 * The patches brighter than white (plan B.8 Brief B 5): mid-grey, five patches at 1, 1.5, 2, 3
 * and 4 times white, and a glint moving below them at 4 times white. The same numbers go to an SDR
 * canvas (where everything above 1 is white) and to an extended rgba16float one.
 */
export const HDR_LEVELS = [1, 1.5, 2, 3, 4];
export async function makePatches(device, format) {
  const code = /* wgsl */`
struct P { t: f32, w: f32, h: f32, pad: f32 };
@group(0) @binding(0) var<uniform> p: P;
` + FULLSCREEN + /* wgsl */`
@fragment fn fs(@builtin(position) fp: vec4f) -> @location(0) vec4f {
  let uv = fp.xy / vec2f(p.w, p.h);
  var c = vec3f(0.5);
  var levels = array<f32, 5>(${HDR_LEVELS.map(v => v.toFixed(1)).join(', ')});
  let k = i32(floor(uv.x * 5.0));
  let fx = fract(uv.x * 5.0);
  if (uv.y > 0.15 && uv.y < 0.55 && fx > 0.12 && fx < 0.88 && k >= 0 && k < 5) { c = vec3f(levels[k]); }
  let g = vec2f(0.5 + 0.38 * sin(p.t * 1.3), 0.78);
  let d = length((uv - g) * vec2f(p.w / p.h, 1.0));
  c = max(c, vec3f(4.0 * smoothstep(0.045, 0.0, d)));
  return vec4f(c, 1.0);
}
`;
  const m = await moduleOf(device, `light-test/patches module ${format}`, code);
  const pipe = await device.createRenderPipelineAsync({ label: `light-test/patches ${format}`, layout: 'auto', vertex: { module: m, entryPoint: 'vs' },
    fragment: { module: m, entryPoint: 'fs', targets: [{ format }] }, primitive: { topology: 'triangle-list' } });
  const ubuf = device.createBuffer({ label: 'light-test/patches uniforms', size: 16, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
  const group = device.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer: ubuf } }] });
  return {
    draw(texture, t) {
      device.queue.writeBuffer(ubuf, 0, new Float32Array([t, texture.width, texture.height, 0]));
      const enc = device.createCommandEncoder({ label: 'light-test/patches' });
      const pass = enc.beginRenderPass({ label: 'light-test/patches', colorAttachments: [{ view: texture.createView(), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0.5, g: 0.5, b: 0.5, a: 1 } }] });
      pass.setPipeline(pipe); pass.setBindGroup(0, group); pass.draw(3); pass.end();
      device.queue.submit([enc.finish()]);
    },
    destroy() { ubuf.destroy(); }
  };
}

/** The colour of the probe scene's sand (Sahara's middle, sRGB 0 to 255). */
export const PROBE_SAND = [214, 176, 120];
/**
 * The probe scene's sand layer (plan B.8 Brief B 6: "a synthetic sand layer, no files"), written
 * into the light's sand target, premultiplied, in its own channel order: the top bulb's sand from
 * the neck to 0.3 of the way to its end; the lower bulb's from its end to 0.55 of the way to the
 * neck, with a band half transparent above it to 0.5 (the partial alpha a falling grain has); and
 * a stream between them, 5 cells wide, at 0.6. bore(y): the bore's half-width y cells from the neck.
 */
export function probeSand(st, HB, bore) {
  const { w, h } = st, c = st.cellToTexel, kx = c.scaleX || c.scale, ky = c.scaleY || c.scale, bgra = /^bgra/.test(st.format);
  const px = new Uint8Array(w * h * 4), [r, g, b] = PROBE_SAND;
  for (let j = 0; j < h; j++) {
    const y = (c.y0 - (j + 0.5)) / ky;
    for (let i = 0; i < w; i++) {
      const x = (i + 0.5 - c.x0) / kx, ay = Math.abs(y), hw = ay < HB ? bore(ay) : 0;
      let a = 0;
      if (Math.abs(x) < hw) {
        if (y > 0 && y < 0.3 * HB) a = 1;
        else if (y < 0 && y < -0.55 * HB) a = 1;
        else if (y < 0 && y < -0.5 * HB) a = 0.5;
      }
      if (!a && y < 0 && y > -0.5 * HB && Math.abs(x) < 2.5) a = 0.6;
      if (!a) continue;
      const o = (j * w + i) * 4;
      px[o + (bgra ? 2 : 0)] = Math.round(r * a); px[o + 1] = Math.round(g * a); px[o + (bgra ? 0 : 2)] = Math.round(b * a); px[o + 3] = Math.round(255 * a);
    }
  }
  return px;
}
