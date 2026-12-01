#!/usr/bin/env node
/*
 * The light engine on WebGPU in software (SwiftShader; light plan B.6, "light-gpu": the core's
 * cases and the optics'). By hand, one browser at a time; run-all runs it only when its filter names it
 * ("light-gpu"), as lab-sand and realsand-gpu. Minutes, not hours.
 *   compile   every pipeline's WGSL compiles (f32); createLight comes up with no error
 *   lathe     WGSL kernels calling the engine's latheHit: rays against a cylinder, a double cone
 *             and a sphere as tables, to the f64 intersection of the same table and to the shape's
 *             own (where the table is exact, or near enough)
 *   blend     the engine's blendOver (the sand layer over the ground, in sRGB-encoded space, as the
 *             browser composites #c-gpu) against a JS "over", at partial alpha and with rgb > a
 *   window    the engine's windowLight across the edge of the window's light against the light's
 *             disc integrated through the window's opening and bars
 *   shadow    a sphere's shadow on the table from the engine's shadow map (raw, mips, soft), sharp
 *             and veiled, against the disc the sphere hides (the analytic penumbra)
 *   frame     whole frames: no NaN or infinity anywhere (an rgba32float target), the outermost rows
 *             exactly the edge colour, also with the camera pulled back to 0.47 and rolled, the room
 *             there otherwise; the sand layer seen through the glass
 * The optics (A2b):
 *   bend      the surface's bend: Snell both ways, Schlick's R the same both ways, total internal
 *             reflection past the critical angle; a thin slab's sideways shift
 *   trace     traceGlass under REFRACT against an f64 tracer through the same tables: the card's
 *             point, the way out behind the glass, what the walls let through
 *   caustics  the photons' atlas and counters under four sets of optics: straight light cancels, every
 *             photon accounted for, the reflections followed, nothing taken back past the light, the
 *             resolve, the same sums from more slices
 *   optframe  whole frames with every optic (sun, moon, half way): no NaN, the edge exact; the optics
 *             change the glass, not the wall far from it (controls: a NaN put into the frame's uniforms
 *             is found; the sun against the moon changes the wall; a frame against itself, no glass)
 *   tone      the composite's own tone map, dither and front walls (WGSL kernels on the light's
 *             uniforms): a dark ramp under the moon, encoded and dithered then rounded to 8 bits as
 *             the target rounds it, keeps its 16 px blocks' means within 0.15 level of the ramp and
 *             its values' runs along it 2.5 px on average at most, the dither at its full strength
 *             (B.9's banding; controls: the same ramp without the dither shows its steps, and with the
 *             dither at half its strength its runs are too long); the sand through the front walls is
 *             applied in linear light, as frontWalls says (control: today's front layer, an "over" in
 *             encoded space, is not it: the difference, told)
 *   depth     a post in front of the glass hides it, one behind it is seen through it
 *   still     the still renderer end to end: a still drawn in its Worker, its PNG, mask and metrics
 * The stills as test scenes (A4; B.6 (b)):
 *   scenes    the scenes that need no files (lab/light/scenes/probe*.json: the synthetic sand; at
 *             home, mid-Flip with the camera pulled back to kf 0.47, the room righted by a half turn),
 *             each at every optic and at step 2's subset, at DPR 1, drawn in the Worker: their metrics
 *             (still-scene.mjs: the regions' colours, the shadow, the caustics' atlas, the silhouette,
 *             the edge rows, no NaN) held to their baselines (lab/light/baselines/<scene>.<level>.dpr1.json)
 *             by compareMetrics; --rebase writes the baselines anew and prints what changed. The 23
 *             stills (A1's sand, which stays outside the tree) are held to theirs by
 *             tools/light-stills.js check.
 *   order     a still drawn after another in the same Worker is the still drawn alone: the probe with
 *             no sand, drawn after the probe with its sand (one Worker, as the tool draws its stills)
 *             and in a Worker of its own, at step 2's subset at DPR 0.5: the same metrics, to the
 *             caustics' counters (the sand's occupancy, which the engine refreshes at most twice a
 *             second, is the new still's, and its layer is cleared); control: the drawing with the sand
 *             is out of the one without it (the comparison sees the sand).
 * Each check has its control, which must fail.
 *
 *   node tools/test/light-gpu.test.js [--port <n>] [--only <case,case>] [--rebase]
 */
'use strict';
var playwright = require('playwright');
var staticServer = require('./lib/static-server.js');
var paths = require('./lib/paths.js');
var ROOT = paths.ROOT;
var argv = process.argv.slice(2), PORT = +(process.env.PORT || 9850);
var ONLY = null, REBASE = false;
for (var i = 0; i < argv.length; i++) {
  if (argv[i] === '--port') PORT = +argv[++i];
  else if (argv[i] === '--only') ONLY = argv[++i].split(',');
  else if (argv[i] === '--rebase') REBASE = true;
}
function wanted(name) { return !ONLY || ONLY.indexOf(name) >= 0; }

var count = 0, failures = 0;
function check(ok, what, detail) {
  count++; if (!ok) failures++;
  console.log((ok ? 'ok    ' : 'FAIL  ') + what + (detail ? '  — ' + detail : ''));
}

var PAGE = String.raw`<!doctype html><meta charset="utf-8"><title>light-gpu</title>
<script src="/glass/shapes.js"></script>
<script type="module">
import * as E from '/lab/light/engine/light.mjs';
import * as S from '/lab/light/engine/scene.mjs';
import * as C from '/lab/light/engine/wgsl/common.mjs';
const Pr = window.HourglassLight.profile, Po = window.HourglassLight.pose, P = window.HourglassPhysics;
let device = null;
const T = {};

async function dev() {
  if (device) return device;
  const ad = await navigator.gpu.requestAdapter();
  device = await ad.requestDevice();
  device.addEventListener('uncapturederror', e => (T.uncaptured = T.uncaptured || []).push(e.error.message));
  return device;
}
/** The engine's WGSL with a kernel after it: the kernels call the engine's own functions. */
const KERNEL_BASE = () => E.wgslFor('composite');
async function kernel(code, entry) {
  const d = await dev();
  const m = d.createShaderModule({ code: KERNEL_BASE() + code });
  const info = await m.getCompilationInfo();
  const errs = info.messages.filter(x => x.type === 'error');
  if (errs.length) throw new Error('kernel: ' + errs.map(x => x.lineNum + ':' + x.message).join('; '));
  return d.createComputePipelineAsync({ layout: 'auto', compute: { module: m, entryPoint: entry } });
}
function buf(data, usage) {
  const b = device.createBuffer({ size: Math.max(16, data.byteLength), usage: usage | GPUBufferUsage.COPY_DST });
  device.queue.writeBuffer(b, 0, data);
  return b;
}
async function readBuf(b, n) {
  const r = device.createBuffer({ size: n * 4, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  const enc = device.createCommandEncoder();
  enc.copyBufferToBuffer(b, 0, r, 0, n * 4);
  device.queue.submit([enc.finish()]);
  await r.mapAsync(GPUMapMode.READ);
  const out = new Float32Array(r.getMappedRange().slice(0));
  r.unmap();
  return out;
}
/** Run a kernel: group 0 entries (binding -> resource) as it uses them; group 2: kin (read), kout (write). */
async function run(pipe, g0, kin, nOut, groups = 1) {
  const d = device, out = d.createBuffer({ size: nOut * 16, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
  const enc = d.createCommandEncoder(), p = enc.beginComputePass();
  p.setPipeline(pipe);
  // (an auto layout has a layout for every group below the highest used, empty or not: each gets its group)
  p.setBindGroup(0, d.createBindGroup({ layout: pipe.getBindGroupLayout(0), entries: g0 ? Array.from(g0) : [] }));
  p.setBindGroup(1, d.createBindGroup({ layout: pipe.getBindGroupLayout(1), entries: (g0 && g0.g1) || [] }));
  p.setBindGroup(2, d.createBindGroup({ layout: pipe.getBindGroupLayout(2), entries: [
    { binding: 0, resource: { buffer: buf(kin, GPUBufferUsage.STORAGE) } }, { binding: 1, resource: { buffer: out } }] }));
  p.dispatchWorkgroups(groups);
  p.end();
  d.queue.submit([enc.finish()]);
  return readBuf(out, nOut * 4);
}
const KIO = '@group(2) @binding(0) var<storage, read> kin: array<vec4f>;\n@group(2) @binding(1) var<storage, read_write> kout: array<vec4f>;\n';

/* ---- compile ---- */
T.compile = async () => {
  const d = await dev(), out = {};
  for (const k of E.PIPELINE_KINDS) {
    const m = d.createShaderModule({ code: E.wgslFor(k) });
    const info = await m.getCompilationInfo();
    out[k] = info.messages.filter(x => x.type === 'error').map(x => x.lineNum + ':' + x.linePos + ' ' + x.message);
  }
  // (the control's compile error is caught in its own scope: it is no uncaptured error of the light's)
  d.pushErrorScope('validation');
  const broken = d.createShaderModule({ code: E.wgslFor('composite').replace('fn blendOver(', 'fn blendOver2(') });
  const bi = await broken.getCompilationInfo();
  await d.popErrorScope();
  const errors = [];
  const light = await E.createLight({ device: d, format: 'rgba8unorm', onError: s => errors.push(s) });
  return { out, control: bi.messages.filter(x => x.type === 'error').length, errors, build: light.build };
};

/* ---- lathe ---- */
function table(kind, r, H, n) {
  const rows = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const h = i / (n - 1) * H;
    rows[i] = kind === 'cylinder' ? r : kind === 'cone' ? r * (1 - h / H) : Math.sqrt(Math.max(0, r * r - h * h));
  }
  if (kind === 'cylinder') rows[n - 1] = r;
  return rows;
}
/** The f64 first crossing of a (mirrored) table along o + t d, t > tA, as the engine reads a table (a line between rows; past y1 the padded segment closes it). */
function jsHit(rows, y1, o, d, tA) {
  const n = rows.length, dh = y1 / (n - 1);
  let best = Infinity;
  const segs = [];
  for (let s = 0; s < n; s++) segs.push([s * dh, (s + 1) * dh, rows[s], s + 1 < n ? rows[s + 1] : 0]);
  for (const sg of [1, -1]) for (const [ha, hb, ra, rb] of segs) {
    // h = sg * y on the side sg; R(h) linear: rho^2 = (a + b t)^2
    const hd = sg * d[1], h0 = sg * o[1];
    let ta, tb;
    if (Math.abs(hd) < 1e-15) { if (h0 < ha || h0 > hb) continue; ta = tA; tb = 1e9; }
    else { const u1 = (ha - h0) / hd, u2 = (hb - h0) / hd; ta = Math.max(tA, Math.min(u1, u2)); tb = Math.max(u1, u2); }
    if (ta > tb) continue;
    const slope = (rb - ra) / dh, a = ra + slope * (h0 - ha), b = slope * hd;
    const A = d[0] * d[0] + d[2] * d[2] - b * b, B = 2 * (o[0] * d[0] + o[2] * d[2]) - 2 * a * b, Cc = o[0] * o[0] + o[2] * o[2] - a * a;
    const roots = [];
    if (Math.abs(A) < 1e-14) { if (Math.abs(B) > 1e-14) roots.push(-Cc / B); }
    else { const disc = B * B - 4 * A * Cc; if (disc >= 0) { const s = Math.sqrt(disc); roots.push((-B - s) / (2 * A), (-B + s) / (2 * A)); } }
    for (const t of roots) if (t > tA + 1e-9 && t >= ta - 1e-9 && t <= tb + 1e-9 && a + b * t >= 0 && sg * (o[1] + t * d[1]) >= -1e-9) best = Math.min(best, t);
  }
  return best;
}
function shapeHit(kind, r, H, o, d, tA) {
  // the shape itself: ρ² = R(|y|)² (cylinder: r; cone: r (1 - |y|/H); sphere: r² - y²)
  let best = Infinity;
  const ox = o[0], oy = o[1], oz = o[2], dx = d[0], dy = d[1], dz = d[2];
  const sols = [];
  if (kind === 'sphere') { const b = ox * dx + oy * dy + oz * dz, c = ox * ox + oy * oy + oz * oz - r * r, disc = b * b - c; if (disc >= 0) sols.push(-b - Math.sqrt(disc), -b + Math.sqrt(disc)); }
  else if (kind === 'cylinder') { const A = dx * dx + dz * dz, B = 2 * (ox * dx + oz * dz), Cc = ox * ox + oz * oz - r * r, disc = B * B - 4 * A * Cc; if (disc >= 0 && A > 0) sols.push((-B - Math.sqrt(disc)) / (2 * A), (-B + Math.sqrt(disc)) / (2 * A)); }
  else for (const sg of [1, -1]) { const k = r / H, A = dx * dx + dz * dz - k * k * dy * dy, B = 2 * (ox * dx + oz * dz) + 2 * k * (r - k * sg * oy) * sg * dy, Cc = ox * ox + oz * oz - (r - k * sg * oy) ** 2, disc = B * B - 4 * A * Cc;
    if (disc >= 0) for (const t of [(-B - Math.sqrt(disc)) / (2 * A), (-B + Math.sqrt(disc)) / (2 * A)]) if (sg * (oy + t * dy) >= 0 && r - k * sg * (oy + t * dy) >= 0) sols.push(t); }
  for (const t of sols) if (t > tA && Math.abs(oy + t * dy) <= H) best = Math.min(best, t);
  return best;
}
T.lathe = async (perturb) => {
  await dev();
  const pipe = await kernel(KIO + ['', '@compute @workgroup_size(64) fn kLathe(@builtin(global_invocation_id) id: vec3u) {', '  let i = id.x;', '  if (i >= arrayLength(&kin) / 2u) { return; }', '  let o = kin[2u * i];', '  let d = kin[2u * i + 1u];', '  let h = latheHit(lathe(u32(o.w)), o.xyz, d.xyz, d.w, 1e6);', '  kout[i] = vec4f(select(-1.0, h.t, h.hit), h.n);', '}'].join('\n'), 'kLathe');
  const out = {};
  for (const [kind, r, H] of [['cylinder', 60, 120], ['cone', 70, 140], ['sphere', 88, 88]]) {
    const n = 1024, rows = table(kind, r, H, n), gpuRows = Float32Array.from(rows);
    if (perturb) for (let i = 0; i < n; i++) gpuRows[i] += 0.01;
    const rec = { bore: gpuRows, borePyr: Pr.pyramid(gpuRows), outer: gpuRows, outerPyr: Pr.pyramid(gpuRows), boreY: H, outerY: H, parts: [] };
    const pk = E.packLathes(rec);
    // rays: from outside toward the shape (enter) and from inside it outward (leave), seeded
    let seed = 12345;
    const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296;
    const rays = [];
    for (let k = 0; k < 512; k++) {
      const inside = k % 4 === 3;
      const target = [(rnd() - 0.5) * 0.9 * r, (rnd() - 0.5) * 1.6 * H * (kind === 'sphere' ? 0.5 : 0.8), (rnd() - 0.5) * 0.9 * r];
      let o, dv;
      if (inside) { o = [target[0] * 0.3, target[1] * 0.3, target[2] * 0.3]; const a = rnd() * 6.283, b = (rnd() - 0.5) * 2.2; dv = [Math.cos(a), b, Math.sin(a)]; }
      else { const a = rnd() * 6.283, b = (rnd() - 0.5) * 1.2; o = [target[0] + 300 * Math.cos(a), target[1] + 300 * b, target[2] + 300 * Math.sin(a)]; dv = [target[0] - o[0], target[1] - o[1], target[2] - o[2]]; }
      const l = Math.hypot(...dv); dv = dv.map(x => x / l);
      rays.push({ o, d: dv });
    }
    const kin = new Float32Array(rays.length * 8);
    rays.forEach((ry, i) => { kin.set([...ry.o, 0, ...ry.d, 0], 8 * i); });
    const res = await run(pipe, [{ binding: 2, resource: { buffer: buf(pk.data, GPUBufferUsage.STORAGE) } }, { binding: 3, resource: { buffer: buf(pk.recs, GPUBufferUsage.STORAGE) } }],
      kin, rays.length, Math.ceil(rays.length / 64));
    // the control for the normals: the same records with their smooth flag off (each segment's own normal)
    const flat = Float32Array.from(pk.recs);
    for (let j = 15; j < flat.length; j += 16) flat[j] = 0;
    const resFlat = kind === 'sphere' && !perturb ? await run(pipe, [{ binding: 2, resource: { buffer: buf(pk.data, GPUBufferUsage.STORAGE) } }, { binding: 3, resource: { buffer: buf(flat, GPUBufferUsage.STORAGE) } }],
      kin, rays.length, Math.ceil(rays.length / 64)) : null;
    const normal = { smooth: 0, faceted: 0, n: 0 };
    let worstTable = 0, worstShape = 0, nShape = 0, missMatch = 0;
    rays.forEach((ry, i) => {
      const tg = res[4 * i], tj = jsHit(rows, H, ry.o, ry.d, 0);
      if (!Number.isFinite(tj) || tg < 0) { if (Number.isFinite(tj) !== (tg >= 0)) missMatch++; return; }
      worstTable = Math.max(worstTable, Math.abs(tg - tj));
      const ts = shapeHit(kind, r, H, ry.o, ry.d, 0), yh = Math.abs(ry.o[1] + ts * ry.d[1]);
      const ok = kind === 'sphere' ? yh < 0.8 * r : yh < 0.97 * H;
      if (Number.isFinite(ts) && ok && Math.abs(ts - tj) < 1) { worstShape = Math.max(worstShape, Math.abs(tg - ts)); nShape++; }
      if (resFlat && ok && resFlat[4 * i] >= 0) {
        // the sphere's own normal at the hit, against the engine's (the angle between them, rad)
        const p = [0, 1, 2].map(a => ry.o[a] + tg * ry.d[a]), l = Math.hypot(...p);
        const ang = g => Math.acos(Math.min(1, (p[0] * g[0] + p[1] * g[1] + p[2] * g[2]) / (l * Math.hypot(g[0], g[1], g[2]))));
        normal.smooth = Math.max(normal.smooth, ang([res[4 * i + 1], res[4 * i + 2], res[4 * i + 3]]));
        normal.faceted = Math.max(normal.faceted, ang([resFlat[4 * i + 1], resFlat[4 * i + 2], resFlat[4 * i + 3]]));
        normal.n++;
      }
    });
    out[kind] = { worstTable, worstShape, nShape, missMatch, rays: rays.length };
    if (resFlat) out[kind].normal = normal;
  }
  return out;
};

/* ---- blend ---- */
T.blend = async () => {
  await dev();
  const pipe = await kernel(KIO + ['', '@compute @workgroup_size(64) fn kBlend(@builtin(global_invocation_id) id: vec3u) {', '  let i = id.x;', '  if (i >= arrayLength(&kin) / 2u) { return; }', '  kout[i] = vec4f(blendOver(kin[2u * i].rgb, kin[2u * i + 1u]), 1.0);', '}'].join('\n'), 'kBlend');
  let seed = 7;
  const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296;
  const n = 4096, kin = new Float32Array(n * 8), cases = [];
  for (let i = 0; i < n; i++) {
    const bg = [rnd(), rnd(), rnd()], a = i % 8 === 0 ? 1 : i % 8 === 1 ? 0 : rnd();
    // premultiplied bytes as Real sand writes them; a few with a channel above alpha (A1: the soft light's glints)
    const sa = Math.round(a * 255) / 255, s = [0, 1, 2].map(() => Math.round(rnd() * sa * 255 * (i % 16 === 5 ? 1.08 : 1)) / 255);
    kin.set([...bg, 0, ...s, sa], 8 * i);
    cases.push({ bg, s, a: sa });
  }
  const res = await run(pipe, null, kin, n, n / 64);
  const enc = c => c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055, dec = c => c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  let worst = 0, worstLinear = 0, partial = 0;
  cases.forEach((c, i) => {
    for (let k = 0; k < 3; k++) {
      const js = Math.min(1, Math.max(0, c.s[k] + c.bg[k] * (1 - c.a)));
      worst = Math.max(worst, Math.abs(Math.round(res[4 * i + k] * 255) - Math.round(js * 255)));
      if (c.a > 0.05 && c.a < 0.95) {
        partial++;
        // (the control: blending in linear light instead, as a renderer that ignored the browser would)
        const lin = Math.min(1, enc(dec(c.s[k] / c.a) * c.a + dec(c.bg[k]) * (1 - c.a)));
        worstLinear = Math.max(worstLinear, Math.abs(Math.round(lin * 255) - Math.round(js * 255)));
      }
    }
  });
  return { worst, worstLinear, partial, n };
};

/* ---- the window's light ---- */
function frameData(scene, geo, light, poseG) {
  const F = new Float32Array(C.FRAME_BYTES / 4), q = geo.q;
  const put = (nm, a, b = 0, c = 0, d = 0) => { const o = C.FRAME_AT[nm]; F[o] = a; F[o + 1] = b; F[o + 2] = c; F[o + 3] = d; };
  const w = S.designWindow(scene);
  put('win0', ...w.centre.map(x => x * q), w.panes[0]); put('win1', ...w.normal, w.panes[1]);
  put('win2', ...w.eu, w.bar * q / 2); put('win3', ...w.ev, w.frame * q); put('win4', w.half[0] * q, w.half[1] * q, 1, 0);
  put('gls', poseG.x, poseG.y, poseG.theta, poseG.k); put('gls2', Math.cos(poseG.theta), Math.sin(poseG.theta), 1 / poseG.k, 0);
  const L = light.dir, base = C.LIGHTS_AT;
  const lp = (nm, a, b, c, d) => { const o = base + C.LIGHT_AT[nm]; F[o] = a; F[o + 1] = b; F[o + 2] = c; F[o + 3] = d; };
  lp('dir', ...L, light.E); lp('col', ...light.colour, light.disc);
  const st = E.penumbraStretch(L, w.normal, w.eu, w.ev);
  lp('pen', Math.tan(light.disc + 0.22 * light.veil), 1, st[0], st[1]);
  return { F, win: { c: w.centre.map(x => x * q), n: w.normal, eu: w.eu, ev: w.ev, half: [w.half[0] * q, w.half[1] * q], bar: w.bar * q / 2, frame: w.frame * q, panes: w.panes } };
}
/** The share of the light's disc a point sees through the opening and between the bars, by quadrature over the disc. */
function windowBrute(p, L, alpha, W) {
  const q1 = (() => { const c = [L[1] * 0 - L[2] * 1, L[2] * 0 - L[0] * 0, L[0] * 1 - L[1] * 0]; const l = Math.hypot(...c); return c.map(x => x / l); })();
  const q2 = [L[1] * q1[2] - L[2] * q1[1], L[2] * q1[0] - L[0] * q1[2], L[0] * q1[1] - L[1] * q1[0]];
  const hu = W.half[0] - W.frame, hv = W.half[1] - W.frame, pw = 2 * hu / W.panes[0], ph = 2 * hv / W.panes[1];
  let tot = 0, ins = 0;
  const N = 48;
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const u = (i + 0.5) / N * 2 - 1, v = (j + 0.5) / N * 2 - 1;
    if (u * u + v * v > 1) continue;
    tot++;
    const dd = [L[0] + alpha * (u * q1[0] + v * q2[0]), L[1] + alpha * (u * q1[1] + v * q2[1]), L[2] + alpha * (u * q1[2] + v * q2[2])];
    const t = ((W.c[0] - p[0]) * W.n[0] + (W.c[1] - p[1]) * W.n[1] + (W.c[2] - p[2]) * W.n[2]) / (dd[0] * W.n[0] + dd[1] * W.n[1] + dd[2] * W.n[2]);
    if (!(t > 0)) continue;
    const h = [p[0] + t * dd[0] - W.c[0], p[1] + t * dd[1] - W.c[1], p[2] + t * dd[2] - W.c[2]];
    const a = h[0] * W.eu[0] + h[1] * W.eu[1] + h[2] * W.eu[2], b = h[0] * W.ev[0] + h[1] * W.ev[1] + h[2] * W.ev[2];
    if (Math.abs(a) > hu || Math.abs(b) > hv) continue;
    const ka = Math.round((a + hu) / pw), kb = Math.round((b + hv) / ph);
    if (ka >= 1 && ka <= W.panes[0] - 1 && Math.abs(a + hu - ka * pw) < W.bar) continue;
    if (kb >= 1 && kb <= W.panes[1] - 1 && Math.abs(b + hv - kb * ph) < W.bar) continue;
    ins++;
  }
  return ins / tot;
}
T.window = async () => {
  await dev();
  const pipe = await kernel(KIO + ['', '@compute @workgroup_size(64) fn kWindow(@builtin(global_invocation_id) id: vec3u) {', '  let i = id.x;', '  if (i >= arrayLength(&kin)) { return; }', '  kout[i] = vec4f(windowLight(kin[i].xyz, 0u), 0.0, 0.0, 0.0);', '}'].join('\n'), 'kWindow');
  const scene = S.defaultScene(), geo = P.makeGeometry(1.08), out = {};
  for (const veil of [0, 0.4]) {
    const light = S.sunState(scene, null, veil), fd = frameData(scene, geo, light, { x: 0, y: 0, theta: 0, k: 1 });
    const alpha = light.disc + 0.22 * veil, L = light.dir, zw = scene.room.wall.z * geo.q;
    // points on the wall along x at three heights: across the patch's edges and the bars' shadows
    const pts = [];
    for (const y of [-120, 60, 260]) for (let k = 0; k < 192; k++) pts.push([-700 + k * 1400 / 191, y, zw]);
    const kin = new Float32Array(pts.length * 4);
    pts.forEach((p, i) => kin.set([...p, 0], 4 * i));
    const res = await run(pipe, [{ binding: 0, resource: { buffer: buf(fd.F, GPUBufferUsage.UNIFORM) } }], kin, pts.length, Math.ceil(pts.length / 64));
    let worst = 0, worstShift = 0, lit = 0, mean = 0;
    const shifted = Object.assign({}, fd.win, { c: [fd.win.c[0] + 60 * fd.win.eu[0], fd.win.c[1] + 60, fd.win.c[2] + 60 * fd.win.eu[2]] });
    pts.forEach((p, i) => {
      const b = windowBrute(p, L, alpha, fd.win), g = res[4 * i];
      worst = Math.max(worst, Math.abs(g - b)); mean += Math.abs(g - b);
      worstShift = Math.max(worstShift, Math.abs(g - windowBrute(p, L, alpha, shifted)));
      if (b > 0.5) lit++;
    });
    out['veil ' + veil] = { worst, mean: mean / pts.length, worstShift, lit, n: pts.length };
  }
  return out;
};

/* ---- a sphere's shadow ---- */
function sphereRecord(r, q, HB) {
  const n = 256, rows = new Float32Array(n), z = new Float32Array(16);
  for (let i = 0; i < n; i++) { const h = i / (n - 1) * 2 * r; rows[i] = Math.sqrt(Math.max(0, r * r - (h - r) * (h - r))); }
  const part = { id: 'sphere', axis: [0, 0], y0: 0, y1: 2 * r, n, rows, pyr: Pr.pyramid(rows), rMax: r, material: 'finish', mirror: false, base: -r, room: false };
  return { v: 1, shape: 'test sphere', q, R: 1, HB, RN: 0.5, wall: 0.1, W: 21, H: 2 * HB + 9, equator: 0.5, n: 16, boreY: 1, outerY: 1.1, rMax: r,
    bore: z, outer: z, borePyr: Pr.pyramid(z), outerPyr: Pr.pyramid(z),
    frame: { capHalf: r, slabH: 1, collarH: 1, postX: r, AW: 2 * r + 10, AH: 2 * HB + 38, colW: r }, parts: [part], absorb: [0, 0, 0] };
}
function discOverlap(a, b, g) {
  if (g >= a + b) return 0;
  if (g <= Math.abs(a - b)) return Math.PI * Math.min(a, b) ** 2;
  const x = (g * g + a * a - b * b) / (2 * g * a), y = (g * g + b * b - a * a) / (2 * g * b);
  return a * a * Math.acos(Math.max(-1, Math.min(1, x))) + b * b * Math.acos(Math.max(-1, Math.min(1, y))) - 0.5 * Math.sqrt(Math.max(0, (-g + a + b) * (g + a - b) * (g - a + b) * (g + a + b)));
}
T.shadow = async () => {
  const d = await dev(), out = {};
  const pipe = await kernel(KIO + ['', '@compute @workgroup_size(64) fn kShadow(@builtin(global_invocation_id) id: vec3u) {', '  let i = id.x;', '  if (i >= arrayLength(&kin)) { return; }', '  kout[i] = vec4f(shadowAt(kin[i].xyz, 0u), 0.0);', '}'].join('\n'), 'kShadow');
  const r = 40, q = 1, HB = 86, scene = S.defaultScene();
  for (const veil of [0, 1]) {
    const errors = [];
    const light = await E.createLight({ device: d, format: 'rgba8unorm', onError: s => errors.push(s) });
    light.setScene(scene);
    const rec = sphereRecord(r, q, HB);
    await light.setGlass(rec);
    await light.setSize({ w: 300, h: 300, dpr: 1, cellPx: 1 });
    const sun = S.sunState(scene, null, veil);
    light.setLights(sun, null, 0);
    const pose = { camera: { cx: 150, cy: 150, s: 1, roll: 0 }, glass: { x: 0, y: 0, theta: 0, k: 1 } };
    const target = d.createTexture({ size: [300, 300], format: 'rgba8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT });
    const enc = d.createCommandEncoder();
    light.encode(enc, target, pose, { now: 0, slices: Infinity });
    d.queue.submit([enc.finish()]);
    await d.queue.onSubmittedWorkDone();
    // the shadow's centre on the table (y = -(HB + 14 q)), and a line across it
    const L = sun.dir, yt = -(HB + 14 * q), tc = (0 - yt) / L[1], cx = -tc * L[0], cz = -tc * L[2];
    const across = (() => { const a = [-L[2], 0, L[0]]; const l = Math.hypot(...a); return a.map(x => x / l); })();
    const sm = light.per[0].sm, alpha = sun.disc + 0.22 * veil, span = r * 1.6 + tc * Math.tan(alpha) * 2.2;
    const pts = [];
    for (let k = 0; k < 256; k++) { const s = -span + 2 * span * k / 255; pts.push([cx + s * across[0], yt, cz + s * across[2]]); }
    const kin = new Float32Array(pts.length * 4);
    pts.forEach((p, i) => kin.set([...p, 0], 4 * i));
    const c = light.cur, st = light.st;
    const res = await run(pipe, Object.assign([{ binding: 0, resource: { buffer: st.frameBuf } }, { binding: 1, resource: st.sampler }],
      { g1: [{ binding: 3, resource: c.shadow[0].softView }, { binding: 4, resource: c.shadow[1].softView }] }), kin, pts.length, Math.ceil(pts.length / 64));
    const eng = [], ana = [], anaOther = [];
    const alphaOther = sun.disc + 0.22 * (1 - veil);
    pts.forEach((p, i) => {
      eng.push((res[4 * i] + res[4 * i + 1] + res[4 * i + 2]) / 3);
      const dv = [-p[0], -p[1], -p[2]], D = Math.hypot(...dv), beta = Math.asin(r / D), g = Math.acos(Math.max(-1, Math.min(1, (dv[0] * L[0] + dv[1] * L[1] + dv[2] * L[2]) / D)));
      ana.push(1 - discOverlap(alpha, beta, g) / (Math.PI * alpha * alpha));
      anaOther.push(1 - discOverlap(alphaOther, beta, g) / (Math.PI * alphaOther * alphaOther));
    });
    const step = 2 * span / 255;
    const edge = (v) => { // the first rise through 0.5 from the shadow's middle outward, and the 10-90 % width, on the + side
      let i = 128; while (i < 255 && v[i] < 0.5) i++;
      const x50 = (i - 1 + (0.5 - v[i - 1]) / (v[i] - v[i - 1] || 1)) * step;
      let a = 128; while (a < 255 && v[a] < 0.1) a++;
      let b = a; while (b < 255 && v[b] < 0.9) b++;
      return { x50, w: (b - a) * step, min: Math.min(...v.slice(118, 138)) };
    };
    const e = edge(eng), a = edge(ana), o = edge(anaOther);
    let mad = 0, madOther = 0;
    for (let i = 0; i < 256; i++) { mad += Math.abs(eng[i] - ana[i]); madOther += Math.abs(eng[i] - anaOther[i]); }
    out['veil ' + veil] = { engine: e, analytic: a, other: o, mad: mad / 256, madOther: madOther / 256, texel: sm.texel, errors, tc };
    light.destroy();
  }
  return out;
};

/* ---- whole frames ---- */
T.frame = async () => {
  const d = await dev(), out = {}, errors = [];
  const light = await E.createLight({ device: d, format: 'rgba32float', onError: s => errors.push(s) });
  const scene = S.defaultScene(), geo = P.makeGeometry(1.08);
  light.setScene(scene);
  await light.setQuality({ raw: true });
  await light.setGlass(geo, P.profile);
  const W = 390, H = 844, dpr = 1, scale = 1.49;
  await light.setSize({ w: W, h: H, dpr, cellPx: scale });
  const st = light.sandTarget();
  // a synthetic sand layer: a bed in the lower bulb (opaque) and a half-covered band in the upper
  const px = new Uint8Array(st.w * st.h * 4), c2 = st.cellToTexel;
  for (let v = 0; v < st.h; v++) for (let u = 0; u < st.w; u++) {
    const x = (u + 0.5 - c2.x0) / c2.scaleX, y = (c2.y0 - (v + 0.5)) / c2.scaleY, rr = P.profile(Math.min(Math.abs(y) / geo.HB, 1), geo);
    if (Math.abs(x) > rr - 1) continue;
    const i = 4 * (v * st.w + u);
    if (y < -0.5 * geo.HB) { px[i] = 214; px[i + 1] = 176; px[i + 2] = 120; px[i + 3] = 255; }
    else if (y > 0.2 * geo.HB && y < 0.3 * geo.HB) { px[i] = 107; px[i + 1] = 88; px[i + 2] = 60; px[i + 3] = 128; }
  }
  d.queue.writeTexture({ texture: st.texture }, px, { bytesPerRow: st.w * 4 }, [st.w, st.h]);
  const target = d.createTexture({ size: [W, H], format: 'rgba32float', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });
  async function frame(pose, edge, lights, now, poke) {
    light.setLights(...lights);
    light.setInputs({ edge, sandColor: [0.68, 0.43, 0.19] });
    const enc = d.createCommandEncoder();
    light.encode(enc, target, pose, { now, sandMoved: true, slices: Infinity });
    if (poke) poke();
    // (rows of a copy start every 256 bytes: read them back packed)
    const bpr = Math.ceil(W * 16 / 256) * 256;
    const rb = d.createBuffer({ size: bpr * H, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    enc.copyTextureToBuffer({ texture: target }, { buffer: rb, bytesPerRow: bpr }, [W, H]);
    d.queue.submit([enc.finish()]);
    await rb.mapAsync(GPUMapMode.READ);
    const raw = new Float32Array(rb.getMappedRange().slice(0)), f = new Float32Array(W * H * 4);
    for (let y = 0; y < H; y++) f.set(raw.subarray(y * bpr / 4, y * bpr / 4 + W * 4), y * W * 4);
    rb.unmap();
    return f;
  }
  const home = { cx: W / 2, cy: H / 2 }, box = { w: geo.AW * scale, h: geo.AH * scale };
  const base = { mode: 'a', geo, frame: true, base: 0, omega: 0, body: { px: 0, py: 0 }, zkNow: 1, scale, home, box, view: { w: W, h: H }, kfHold: 1, dtMs: 16 };
  const sun = S.sunState(scene), moon = S.moonState(scene), soft = S.veiled(moon);
  const poses = {
    rest: Po.poseFor(Object.assign({}, base, { angle: 0 })),
    flip90: Po.poseFor(Object.assign({}, base, { angle: Math.PI / 2 })),
    pulled: (() => { const p = Po.poseFor(Object.assign({}, base, { angle: 0.6 })); p.camera.s = scale * 0.47; p.camera.roll = 0.7; return p; })()
  };
  const edges = { light: '#ece9e2', dark: '#090a0c' };
  const byte = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
  let t = 0;
  for (const [pn, pose] of Object.entries(poses)) for (const [ln, lights, eg] of [['sun', [sun, null, 0], edges.light], ['moon, veiled', [soft, null, 0], edges.dark], ['half way', [sun, moon, 0.5], '#7a7977']]) {
    const f = await frame(pose, eg, lights, t += 1000);
    let nan = 0, edgeOff = 0, roomRowsEdge = 0;
    for (let i = 0; i < f.length; i++) if (!Number.isFinite(f[i]) || f[i] < -100) nan++;
    const want = byte(eg);
    for (const y of [0, H - 1]) for (let x = 0; x < W; x++) for (let k = 0; k < 3; k++) if (Math.round(f[4 * (y * W + x) + k] * 255) !== want[k]) edgeOff++;
    // (control: 150 rows in, the room shows, not the edge)
    for (let x = 0; x < W; x++) { let same = true; for (let k = 0; k < 3; k++) if (Math.round(f[4 * (150 * W + x) + k] * 255) !== want[k]) same = false; if (same) roomRowsEdge++; }
    const mid = []; for (const yy of [Math.round(H * 0.82)]) for (let x = W / 2 - 5; x < W / 2 + 5; x++) mid.push([0, 1, 2].map(k => Math.round(f[4 * (yy * W + x) + k] * 255)));
    out[pn + ' / ' + ln] = { nan, edgeOff, roomRowsEdge, W, sample: mid[0] };
  }
  // the sand layer through the glass at rest: the lower bed's colour, through the walls
  const f = await frame(poses.rest, edges.light, [sun, null, 0], 99999);
  const at = (cx, cy) => [0, 1, 2].map(k => f[4 * (Math.round(cy) * W + Math.round(cx)) + k]);
  const bedY = H / 2 + 0.75 * geo.HB * scale, upY = H / 2 - 0.25 * geo.HB * scale, emptyY = H / 2 - 0.55 * geo.HB * scale;
  out.sand = { bed: at(W / 2, bedY).map(v => Math.round(v * 255)), band: at(W / 2, upY).map(v => Math.round(v * 255)), empty: at(W / 2, emptyY).map(v => Math.round(v * 255)) };
  // the inputs: the sand layer turned by a half turn (sandTurned), the sand faded out (alpha.sand), the assembly
  // faded out (alpha.glass): each against the frame at rest, read at the lower bed and where it lands turned
  const px8 = v => v.map(x => Math.round(x * 255));
  const bedP = [W / 2, bedY], upP = [W / 2, H - bedY];
  const at2 = (fr, p) => px8([0, 1, 2].map(k => fr[4 * (Math.round(p[1]) * W + Math.round(p[0])) + k]));
  light.setInputs({ sandTurned: true });
  const turned = await frame(poses.rest, edges.light, [sun, null, 0], 200000);
  light.setInputs({ sandTurned: false, alpha: { sand: 0 } });
  const noSand = await frame(poses.rest, edges.light, [sun, null, 0], 201000);
  light.setInputs({ alpha: { sand: 1, glass: 0, shadow: 0 } });
  const noGlass = await frame(poses.rest, edges.light, [sun, null, 0], 202000);
  light.setInputs({ alpha: { glass: 1, shadow: 1 } });
  const back = await frame(poses.rest, edges.light, [sun, null, 0], 203000);
  out.inputs = { rest: { bed: at2(f, bedP), up: at2(f, upP) }, turned: { bed: at2(turned, bedP), up: at2(turned, upP) },
    noSand: { bed: at2(noSand, bedP) }, noGlass: { bed: at2(noGlass, bedP), wall: at2(noGlass, [12, H / 2]) }, back: { bed: at2(back, bedP) }, wall: at2(f, [12, H / 2]) };
  // a NaN control: an exposure of NaN put into the frame's uniforms after encode (no light state lets one in),
  // so that the check above is shown to find one when the colour carries it
  const bad = await frame(poses.rest, edges.light, [sun, null, 0], 123456, () => {
    d.queue.writeBuffer(light.st.frameBuf, (C.LIGHTS_AT + C.LIGHT_AT.tone0 + 1) * 4, new Float32Array([NaN]));
  });
  let badNan = 0; for (let i = 0; i < bad.length; i++) if (!Number.isFinite(bad[i]) || bad[i] < -100) badNan++;
  out.control = { nanWithNoCamera: badNan };
  out.errors = errors;
  out.stats = light.stats();
  light.destroy();
  return out;
};

/* ---- the optics (A2b) ---- */
/** A kernel run per pixel of a fragment pass on the composite's own layout (its groups: the light's), each pixel one input, out to storage. */
async function fragKernel(light, code, entry, constants, kin, nOut) {
  const d = await dev(), st = light.st, c = light.cur;
  const m = d.createShaderModule({ code: E.wgslFor('composite') + KIO + code });
  const info = await m.getCompilationInfo();
  const errs = info.messages.filter(x => x.type === 'error');
  if (errs.length) throw new Error('kernel: ' + errs.map(x => x.lineNum + ':' + x.message).join('; '));
  const kioL = d.createBindGroupLayout({ entries: [{ binding: 0, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'read-only-storage' } },
    { binding: 1, visibility: GPUShaderStage.FRAGMENT, buffer: { type: 'storage' } }] });
  const pipe = await d.createRenderPipelineAsync({ layout: d.createPipelineLayout({ bindGroupLayouts: [st.g0, st.gComp, kioL] }),
    vertex: { module: m, entryPoint: 'vsFull' }, fragment: { module: m, entryPoint: entry, targets: [{ format: 'rgba8unorm' }], constants },
    primitive: { topology: 'triangle-list' } });
  const n = kin.length / 4, wide = 64, rows = Math.ceil(n / wide);
  const out = d.createBuffer({ size: nOut * 16, usage: GPUBufferUsage.STORAGE | GPUBufferUsage.COPY_SRC });
  const target = d.createTexture({ size: [wide, rows], format: 'rgba8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT });
  const enc = d.createCommandEncoder();
  const p = enc.beginRenderPass({ colorAttachments: [{ view: target.createView(), loadOp: 'clear', storeOp: 'store', clearValue: { r: 0, g: 0, b: 0, a: 0 } }] });
  p.setPipeline(pipe); p.setBindGroup(0, c.group0); p.setBindGroup(1, c.compGroups[0]);
  p.setBindGroup(2, d.createBindGroup({ layout: kioL, entries: [{ binding: 0, resource: { buffer: buf(kin, GPUBufferUsage.STORAGE) } }, { binding: 1, resource: { buffer: out } }] }));
  p.draw(3); p.end();
  d.queue.submit([enc.finish()]);
  return readBuf(out, nOut * 4);
}
/** A light with the classic glass at home, its uniforms written for the pose (a one-pixel frame), the work due done in rounds. */
async function opticsLight(optics, extra = {}, format = 'rgba8unorm') {
  const d = await dev(), errors = [];
  const light = await E.createLight({ device: d, format, onError: s => errors.push(s) });
  const scene = S.defaultScene(), geo = P.makeGeometry(1.08);
  light.setScene(scene);
  await light.setQuality(Object.assign({ optics, causticSpacing: 1 }, extra));
  await light.setGlass(geo, P.profile);
  const W = 393, H = 852, scale = 1.49;
  await light.setSize({ w: W, h: H, dpr: 1, cellPx: scale });
  light.setLights(S.sunState(scene), null, 0);
  const st = light.sandTarget(), c2 = st.cellToTexel, px = new Uint8Array(st.w * st.h * 4);
  for (let v = 0; v < st.h; v++) for (let u = 0; u < st.w; u++) {
    const x = (u + 0.5 - c2.x0) / c2.scaleX, y = (c2.y0 - (v + 0.5)) / c2.scaleY, rr = P.profile(Math.min(Math.abs(y) / geo.HB, 1), geo);
    if (Math.abs(x) < rr - 1 && y < -0.55 * geo.HB) { const i = 4 * (v * st.w + u); px[i] = 214; px[i + 1] = 176; px[i + 2] = 120; px[i + 3] = 255; }
  }
  d.queue.writeTexture({ texture: st.texture }, px, { bytesPerRow: st.w * 4 }, [st.w, st.h]);
  light.setInputs({ edge: '#ece9e2', sandColor: [0.62, 0.42, 0.2] });
  const pose = { camera: { cx: W / 2, cy: H / 2, s: scale, roll: 0 }, glass: { x: 0, y: 0, theta: 0, k: 1 } };
  const one = d.createTexture({ size: [1, 1], format, usage: GPUTextureUsage.RENDER_ATTACHMENT }), oneView = one.createView();
  let now = 0, rounds = 0;
  do {
    const enc = d.createCommandEncoder();
    light.encode(enc, { view: oneView, width: 1, height: 1 }, pose, { now, sandMoved: rounds === 0, slices: rounds === 0 ? 0 : 6, tile: { x: 0, y: 0, w: W, h: H } });
    d.queue.submit([enc.finish()]);
    await d.queue.onSubmittedWorkDone();
    now += 250; rounds++;
  } while (light.stats().slicesPending > 0 && rounds < 400);
  return { light, geo, scene, pose, errors, rounds, W, H, now };
}

/**
 * bend: Snell's law; R Schlick's at the air side's angle, so the same both ways through a surface (the
 * way back from inside at the transmitted angle, f64, is given exactly); past the critical angle
 * mirrored whole (R 1). incidentSide (the control): Schlick at the incident side's angle, as a slip
 * would have it.
 */
T.bend = async (incidentSide) => {
  await dev();
  let code = KIO + ['', '@compute @workgroup_size(64) fn kBend(@builtin(global_invocation_id) id: vec3u) {', '  let i = id.x;',
    '  if (i >= arrayLength(&kin)) { return; }', '  let a = kin[i];', '  let b = bend(vec3f(a.x, 0.0, -a.y), vec3f(0.0, 0.0, 1.0), a.z, a.w);',
    '  kout[i] = vec4f(b.d.x, b.d.z, b.R, select(0.0, 1.0, b.tir));', '}'].join('\n');
  let base = E.wgslFor('composite');
  if (incidentSide) {
    const was = base;
    base = base.replace('let m = 1.0 - select(ci, ct, n1 > n2);', 'let m = 1.0 - ci;');
    if (base === was) throw new Error('bend: the control found no Schlick line to change');
  }
  // a thin slab (n 1.5, thickness a.z) met at an angle: the way out and its sideways shift (perpendicular to the way)
  code += ['', '@compute @workgroup_size(64) fn kSlab(@builtin(global_invocation_id) id: vec3u) {', '  let i = id.x;',
    '  if (i >= arrayLength(&kin)) { return; }', '  let a = kin[i];', '  let d0 = vec3f(a.x, 0.0, -a.y);', '  let n = vec3f(0.0, 0.0, 1.0);',
    '  let b1 = bend(d0, n, 1.0, a.w);', '  let p1 = (a.z / -b1.d.z) * b1.d;', '  let b2 = bend(b1.d, n, a.w, 1.0);',
    '  let along = dot(p1, d0);', '  let off = p1 - along * d0;', '  kout[i] = vec4f(b2.d.x, b2.d.z, length(off), 0.0);', '}'].join('\n');
  const d = device, m = d.createShaderModule({ code: base + code });
  const pipe = await d.createComputePipelineAsync({ layout: 'auto', compute: { module: m, entryPoint: 'kBend' } });
  const slab = await d.createComputePipelineAsync({ layout: 'auto', compute: { module: m, entryPoint: 'kSlab' } });
  // A: air into glass at th; B: glass to air at the angle A goes on at (f64); C: glass to air on a grid (past the critical angle too)
  const N = 512, kin = new Float32Array(N * 3 * 4), th = [], tt = [];
  for (let i = 0; i < N; i++) {
    const t = (i + 0.5) / N * (Math.PI / 2) * 0.999, t2 = Math.asin(Math.sin(t) / 1.5);
    th.push(t); tt.push(t2);
    kin.set([Math.sin(t), Math.cos(t), 1, 1.5], 4 * i);
    kin.set([Math.sin(t2), Math.cos(t2), 1.5, 1], 4 * (N + i));
    kin.set([Math.sin(t), Math.cos(t), 1.5, 1], 4 * (2 * N + i));
  }
  const res = await run(pipe, null, kin, 3 * N, Math.ceil(3 * N / 64));
  const schlick = c => 0.04 + 0.96 * Math.pow(1 - c, 5);
  let snell = 0, back = 0, recip = 0, schlickOff = 0, tirWrong = 0, mirrorOff = 0, nTir = 0;
  const crit = Math.asin(1 / 1.5);
  for (let i = 0; i < N; i++) {
    const a = 4 * i, b = 4 * (N + i), c = 4 * (2 * N + i);
    snell = Math.max(snell, Math.abs(Math.sin(th[i]) - 1.5 * Math.abs(res[a])));
    back = Math.max(back, Math.abs(Math.abs(res[b]) - Math.sin(th[i])));
    recip = Math.max(recip, Math.abs(res[a + 2] - res[b + 2]));
    schlickOff = Math.max(schlickOff, Math.abs(res[a + 2] - schlick(Math.cos(th[i]))));
    const tir = res[c + 3] > 0.5;
    if (tir) nTir++;
    if (tir !== (th[i] > crit) && Math.abs(th[i] - crit) > 1e-4) tirWrong++;
    if (tir && (Math.abs(res[c + 2] - 1) > 1e-6 || Math.abs(res[c] - Math.sin(th[i])) > 1e-5 || Math.abs(res[c + 1] - Math.cos(th[i])) > 1e-5)) mirrorOff++;
  }
  // the slab: out parallel to the way in, shifted by t sin(th - tt) / cos(tt) (f64); at n 1.45 (the control) by another
  const M = 128, ks = new Float32Array(M * 4), thick = 6;
  for (let i = 0; i < M; i++) { const t = (i + 0.5) / M * 1.4; ks.set([Math.sin(t), Math.cos(t), thick, 1.5], 4 * i); }
  const rs = await run(slab, null, ks, M, Math.ceil(M / 64));
  let shiftOff = 0, shift145 = 0, parallel = 0, maxShift = 0;
  for (let i = 0; i < M; i++) {
    const t = (i + 0.5) / M * 1.4, want = nG => { const tt = Math.asin(Math.sin(t) / nG); return thick * Math.sin(t - tt) / Math.cos(tt); };
    shiftOff = Math.max(shiftOff, Math.abs(rs[4 * i + 2] - want(1.5)));
    shift145 = Math.max(shift145, Math.abs(rs[4 * i + 2] - want(1.45)));
    parallel = Math.max(parallel, Math.hypot(rs[4 * i] - Math.sin(t), rs[4 * i + 1] + Math.cos(t)));
    maxShift = Math.max(maxShift, rs[4 * i + 2]);
  }
  return { snell, back, recip, schlickOff, tirWrong, mirrorOff, nTir, r0: res[2], n: N, slab: { shiftOff, shift145, parallel, maxShift, thick } };
};

/** f64: the normal of a mirrored, smooth table (the glass's) at a point (out of the solid), as the engine's lathe gives it: the rows' central slopes mixed along the segment. */
function jsNormal(rows, y1, p) {
  const n = rows.length, dh = y1 / (n - 1), h = Math.abs(p[1]), sg = p[1] < 0 ? -1 : 1, s = Math.min(Math.floor(h / dh), n - 1);
  const row = i => (i < n ? rows[i] : 0), rm = s === 0 ? row(1) : row(s - 1), f = Math.min(1, Math.max(0, h / dh - s));
  const slope = ((row(s + 1) - rm) * (1 - f) + (row(s + 2) - row(s)) * f) / (2 * dh), rho = Math.max(Math.hypot(p[0], p[2]), 1e-9);
  const v = [p[0] / rho, -slope * sg, p[2] / rho], l = Math.hypot(...v);
  return v.map(x => x / l);
}
function jsBend(d, nIn, n1, n2) {
  let n = nIn, ci = -(d[0] * n[0] + d[1] * n[1] + d[2] * n[2]);
  if (ci < 0) { n = n.map(x => -x); ci = -ci; }
  ci = Math.min(ci, 1);
  const eta = n1 / n2, k = 1 - eta * eta * (1 - ci * ci);
  if (k <= 0) return { tir: true, k };
  const ct = Math.sqrt(k), v = [0, 1, 2].map(a => eta * d[a] + (eta * ci - ct) * n[a]), l = Math.hypot(...v);
  const r0 = ((n1 - n2) / (n1 + n2)) ** 2, mm = 1 - (n1 > n2 ? ct : ci);
  return { tir: false, d: v.map(x => x / l), R: r0 + (1 - r0) * mm ** 5, k, ci };
}
/** f64: the camera ray's own way through the glass (REFRACT only), as traceGlass follows it. */
function jsTrace(rec, o, d0, nG) {
  let p = o, d = d0, med = 0, T = [1, 1, 1], front = true, card = null, tCard = null, first = true, near = false;
  for (let ev = 0; ev < 40; ev++) {
    let best = Infinity, which = -1;
    if (med !== 0) { const t = jsHit(rec.bore, rec.boreY, p, d, 1e-3); if (t < best) { best = t; which = 0; } }
    if (med !== 2) { const t = jsHit(rec.outer, rec.outerY, p, d, 1e-3); if (t < best) { best = t; which = 1; } }
    if (first) { first = false; if (!Number.isFinite(best)) return { cov: 0 }; }
    if (med === 2 && front && Math.abs(d[2]) > 1e-6) {
      const tc = -p[2] / d[2];
      if (tc > 1e-4 && tc < best) {
        card = [p[0] + tc * d[0], p[1] + tc * d[1]]; tCard = T.slice(); T = [1, 1, 1]; front = false;
        if (Math.abs(tc - best) < 0.05) near = true;
      }
    }
    if (!Number.isFinite(best)) return med === 0 ? { cov: 1, card, tCard, bP: p, bD: d, tBehind: T, near } : { cov: 1, lost: true, near: true };
    const q = [p[0] + best * d[0], p[1] + best * d[1], p[2] + best * d[2]];
    if (med === 1) T = T.map((x, c) => x * Math.exp(-rec.absorb[c] * best));
    const nn = which === 0 ? jsNormal(rec.bore, rec.boreY, q) : jsNormal(rec.outer, rec.outerY, q);
    const inG = med === 1, b = jsBend(d, nn, inG ? nG : 1, inG ? 1 : nG);
    if (b.tir || b.k < 0.02 || b.ci < 0.02) return { cov: 1, card, tCard, tBehind: [0, 0, 0], tir: true, near: true };
    T = T.map(x => x * (1 - b.R));
    d = b.d; p = q; med = inG ? (which === 0 ? 2 : 0) : 1;
  }
  return { cov: 1, lost: true, near: true };
}
/** traceGlass under REFRACT against an f64 tracer through the same tables: the card's point, the way out behind, what it lets through. */
T.trace = async () => {
  const t = await opticsLight(C.OPTICS.REFRACT);
  const rec = t.light.glassRec, k = t.scene.camera.k, dl = Math.hypot(0, k, 1), d0 = [0, -k / dl, -1 / dl];
  const rays = [];
  for (const y of [-0.8, -0.5, -0.2, 0.3, 0.6, 0.85].map(f => f * t.geo.HB)) {
    const r = P.profile(Math.abs(y) / t.geo.HB, t.geo) + t.geo.wall;
    for (let i = 0; i < 96; i++) { const f = i < 48 ? -1 + i / 48 * 0.8 : 0.8 + (i - 48) / 48 * 0.22; rays.push([f * r, y]); rays.push([-f * r, y]); }
  }
  const kin = new Float32Array(rays.length * 4);
  rays.forEach(([x, y], i) => kin.set([x - 400 * d0[0], y - 400 * d0[1], -400 * d0[2], 0], 4 * i));
  const code = ['', '@fragment fn fsTrace(@builtin(position) fc: vec4f) -> @location(0) vec4f {', '  let i = u32(fc.y) * 64u + u32(fc.x);',
    '  if (i >= arrayLength(&kin)) { return vec4f(0.0); }', '  pxCells = 0.25;', '  let k = U.cam2.x;', '  let d = normalize(vec3f(0.0, -k, -1.0));',
    '  let gs = traceGlass(kin[i].xyz, d, 0.0, 0u);', '  kout[4u * i] = vec4f(gs.cov, gs.card, gs.cardP);', '  kout[4u * i + 1u] = vec4f(gs.bP, (gs.tBehind.x + gs.tBehind.y + gs.tBehind.z) / 3.0);',
    '  kout[4u * i + 2u] = vec4f(gs.bD, (gs.tCard.x + gs.tCard.y + gs.tCard.z) / 3.0);', '  kout[4u * i + 3u] = vec4f(gs.tIn, 0.0, 0.0, 0.0);', '  return vec4f(0.0);', '}'].join('\n');
  const res = await fragKernel(t.light, code, 'fsTrace', { OPTICS: C.OPTICS.REFRACT }, kin, rays.length * 4);
  // per term, every ray's difference (the f64 tracer's tables are the engine's, so the two meet but at f32's rounding and
  // where a ray falls on a row between two segments: a few rays, so the 99th percentile and the worst are both told)
  function compare(nG) {
    const e = { card: [], bP: [], bD: [], tB: [], tC: [] }, w = { cov: 0, n: 0, cards: 0, skipped: 0 };
    rays.forEach((ry, i) => {
      const o = [kin[4 * i], kin[4 * i + 1], kin[4 * i + 2]], js = jsTrace(rec, o, d0, nG), g = res.subarray(16 * i, 16 * i + 16);
      if ((g[0] > 0.5) !== (js.cov === 1)) { w.cov++; return; }
      if (!js.cov) return;
      if (js.near || js.lost) { w.skipped++; return; }
      w.n++;
      if (js.card) {
        if (g[1] < 0.5) { w.cov++; return; }
        w.cards++;
        e.card.push(Math.hypot(g[2] - js.card[0], g[3] - js.card[1]));
        e.tC.push(Math.abs(g[11] - js.tCard.reduce((a, b) => a + b) / 3));
      }
      if (js.tir) return;
      e.bP.push(Math.hypot(g[4] - js.bP[0], g[5] - js.bP[1], g[6] - js.bP[2]));
      e.bD.push(Math.hypot(g[8] - js.bD[0], g[9] - js.bD[1], g[10] - js.bD[2]));
      e.tB.push(Math.abs(g[7] - js.tBehind.reduce((a, b) => a + b) / 3));
    });
    for (const k of Object.keys(e)) {
      const a = e[k].sort((x, y) => x - y);
      w[k] = { worst: a.length ? a[a.length - 1] : 0, p99: a.length ? a[Math.floor(0.99 * (a.length - 1))] : 0, median: a.length ? a[a.length >> 1] : 0, n: a.length };
    }
    return w;
  }
  const out = { at15: compare(1.5), at145: compare(1.45), rays: rays.length, errors: t.errors };
  t.light.destroy();
  return out;
};

/** An rgba16float texture read back whole (N x N), as halves. */
async function readHalfTex(tex, N) {
  const d = device, bpr = N * 8, b = d.createBuffer({ size: bpr * N, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  const e = d.createCommandEncoder();
  e.copyTextureToBuffer({ texture: tex }, { buffer: b, bytesPerRow: bpr }, [N, N]);
  d.queue.submit([e.finish()]);
  await b.mapAsync(GPUMapMode.READ);
  const u = new Uint16Array(b.getMappedRange().slice(0));
  b.unmap(); b.destroy();
  return u;
}
function halfToFloat(h) {
  const s = h & 0x8000 ? -1 : 1, e = (h >> 10) & 31, f = h & 1023;
  if (e === 0) return s * f * Math.pow(2, -24);
  if (e === 31) return f ? NaN : s * Infinity;
  return s * (1 + f / 1024) * Math.pow(2, e - 15);
}
/**
 * The caustics' sums, counters and resolved texture for a set of optics (the work done in rounds), the
 * glass at home in the sun; the share of the direct light per texel worked out here from the sums (f64)
 * and the engine's resolve done again here (the light's disc seen past the glass, Vogel's 16 taps), to
 * hold the resolved texture against.
 */
async function causticRun(optics, extra = {}) {
  const t = await opticsLight(optics | C.OPTICS.CAUSTICS, extra);
  const ins = t.light.inspect(), N = ins.causticTex, d = device;
  const rb = d.createBuffer({ size: (3 * N * N + 8) * 4, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
  const enc = d.createCommandEncoder();
  enc.copyBufferToBuffer(ins.causticSums, 0, rb, 0, (3 * N * N + 8) * 4);
  d.queue.submit([enc.finish()]);
  await rb.mapAsync(GPUMapMode.READ);
  const all = new Int32Array(rb.getMappedRange().slice(0));
  rb.unmap();
  const fr = t.light.stats().caustics[0].frame, jb = t.light._causticJob(0, t.pose), J = jb.data, h2 = J[24], tau = fr.tau;
  const L = [J[12], J[13], J[14]], G = [J[28], J[29], J[30]], tanA = J[31];
  const W = fr.W, H = fr.H, Rt = fr.Rt;
  const cOf = j => (j < Rt ? L[1] : L[2]);
  const share = new Float64Array(W * H), flat = new Float64Array(W * H);
  let maxShare = 0, minShare = 0, sumPos = 0, sumNeg = 0, outside = 0;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const at = 3 * (j * N + i), v = (all[at] + all[at + 1] + all[at + 2]) / 3 / ins.splatScale;
    if (i >= W || j >= H) { if (v !== 0) outside++; continue; }
    const sh = v * h2 / (tau * tau * Math.max(cOf(j), 1e-3));
    share[j * W + i] = sh; flat[j * W + i] = v * h2 / (tau * tau);
    maxShare = Math.max(maxShare, sh); minShare = Math.min(minShare, sh);
    if (v > 0) sumPos += v; else sumNeg -= v;
  }
  // the share over blocks of 8 x 8 texels (some 100 photons each: the grid's own noise averaged out)
  let blockMin = 0, blockMax = 0;
  for (let j0 = 0; j0 + 8 <= H; j0 += 8) for (let i0 = 0; i0 + 8 <= W; i0 += 8) {
    let sb = 0;
    for (let j = j0; j < j0 + 8; j++) for (let i = i0; i < i0 + 8; i++) sb += share[j * W + i];
    blockMin = Math.min(blockMin, sb / 64); blockMax = Math.max(blockMax, sb / 64);
  }
  // the resolve again (f64): the texel's room point, the disc's radius in texels past the glass, the taps
  const vogel = (i, n) => { const r = Math.sqrt((i + 0.5) / n), th = i * 2.39996323; return [r * Math.cos(th), r * Math.sin(th)]; };
  const resolveJs = src => {
    const out = new Float64Array(W * H);
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
      const x = J[16] + (i + 0.5) * tau;
      const X = j < Rt ? [x, J[22], J[20] - (j + 0.5) * tau] : [x, J[22] + (j - Rt + 0.5) * tau, fr.zw];
      const dist = Math.max(0, (G[0] - X[0]) * L[0] + (G[1] - X[1]) * L[1] + (G[2] - X[2]) * L[2]);
      const r = Math.min(Math.max(dist * tanA / tau, 0), 6);
      if (r < 0.5) { out[j * W + i] = src[j * W + i]; continue; }
      let sum = 0, n = 0;
      for (let k = 0; k < 16; k++) {
        const v = vogel(k, 16), qi = Math.round(i + r * v[0]), qj = Math.round(j + r * v[1]);
        if (qi < 0 || qj < 0 || qi >= W || qj >= H) continue;
        sum += src[qj * W + qi]; n++;
      }
      out[j * W + i] = sum / Math.max(n, 1);
    }
    return out;
  };
  const front = t.light.per[0].caus.front, tex = ins.causticTextures[0][front];
  const raw = await readHalfTex(tex, N), gpu = new Float64Array(W * H);
  let blurred = 0;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const o = 4 * (j * N + i); gpu[j * W + i] = (halfToFloat(raw[o]) + halfToFloat(raw[o + 1]) + halfToFloat(raw[o + 2])) / 3; }
  const errOf = ref => {
    const e = [];
    for (let k = 0; k < W * H; k++) if (ref[k] !== 0 || gpu[k] !== 0) e.push(Math.abs(gpu[k] - ref[k]) / (1 + Math.abs(ref[k])));
    e.sort((x, y) => x - y);
    return { n: e.length, p99: e.length ? e[Math.floor(0.99 * (e.length - 1))] : 0, worst: e.length ? e[e.length - 1] : 0 };
  };
  const res = resolveJs(share), resFlat = resolveJs(flat);
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) {
    const x = J[16] + (i + 0.5) * tau, X = j < Rt ? [x, J[22], J[20] - (j + 0.5) * tau] : [x, J[22] + (j - Rt + 0.5) * tau, fr.zw];
    if (Math.max(0, (G[0] - X[0]) * L[0] + (G[1] - X[1]) * L[1] + (G[2] - X[2]) * L[2]) * tanA / tau >= 0.5) blurred++;
  }
  const cnt = {};
  ins.counters.forEach((k, i) => { cnt[k] = all[3 * N * N + i] / ins.countScale; });
  const misplaced = (sumPos + sumNeg) / Math.max(cnt.landed + cnt.takenBack, 1);
  const out = { maxShare, minShare, blockMin, blockMax, sumPos, sumNeg, misplaced, outside, counters: cnt, made: t.light.stats().caustics[0].made, rounds: t.rounds, errors: t.errors, S: jb.S,
    atlas: { W, H, tau, h: jb.h, blurred }, resolve: errOf(res), resolveNoNL: errOf(resFlat) };
  Object.defineProperty(out, 'sums', { value: all, enumerable: false });
  t.light.destroy();
  return out;
}
T.caustics = async () => {
  const O = C.OPTICS, all = O.REFRACT | O.OUTER | O.INNER | O.TIR;
  const out = {
    straight: await causticRun(0),
    bent: await causticRun(O.REFRACT),
    followed: await causticRun(all),
    dropped: await causticRun(O.REFRACT | O.TIR)
  };
  // the same photons in four times as many slices: the same sums (integer atomics: to the bit) and counters
  const fine = await causticRun(all, { photonsPerSlice: 4096 });
  const a = out.followed.sums, b = fine.sums;
  let differ = 0, worst = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) { differ++; worst = Math.max(worst, Math.abs(a[i] - b[i])); }
  // control: the bent run's sums are not the followed run's
  let ctl = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== out.bent.sums[i]) ctl++;
  out.slices = { S: [out.followed.S, fine.S], differ, worst, n: a.length, controlDiffer: ctl, inFine: fine.counters['in'] };
  return out;
};

/** Whole frames with every optic: no NaN or infinity, the edge exact; the optics change the glass, not the room. */
T.optframe = async () => {
  const d = await dev(), out = {};
  for (const [name, optics] of [['all', 'all'], ['core', 'core']]) {
    const t = await opticsLight(optics, { raw: true }, 'rgba32float');
    const W = 196, H = 426;
    await t.light.setSize({ w: W, h: H, dpr: 1, cellPx: 0.745 });
    const pose = { camera: { cx: W / 2, cy: H / 2, s: 0.745, roll: 0 }, glass: { x: 0, y: 0, theta: 0, k: 1 } };
    const target = d.createTexture({ size: [W, 32], format: 'rgba32float', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });
    const res = {};
    for (const [ln, lights, edge] of [['sun', [S.sunState(t.scene), null, 0], '#ece9e2'], ['moon', [S.moonState(t.scene), null, 0], '#090a0c'], ['half way', [S.sunState(t.scene), S.moonState(t.scene), 0.5], '#7a7977']]) {
      t.light.setLights(...lights);
      await t.light.setInputs({ edge });
      let now = t.now + 1000, rounds = 0;
      do {
        const enc = d.createCommandEncoder();
        t.light.encode(enc, { view: target.createView(), width: W, height: 1 }, pose, { now, slices: 8, tile: { x: 0, y: 0, w: W, h: H } });
        d.queue.submit([enc.finish()]); await d.queue.onSubmittedWorkDone();
        now += 250; rounds++;
      } while (t.light.stats().slicesPending > 0 && rounds < 400);
      now += 1000;
      const f = new Float32Array(W * H * 4), bpr = Math.ceil(W * 16 / 256) * 256;
      for (let y0 = 0; y0 < H; y0 += 32) {
        const enc = d.createCommandEncoder();
        t.light.encode(enc, { view: target.createView(), width: W, height: 32 }, pose, { now, slices: 0, tile: { x: 0, y: y0, w: W, h: H } });
        const rb = d.createBuffer({ size: bpr * 32, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
        enc.copyTextureToBuffer({ texture: target }, { buffer: rb, bytesPerRow: bpr }, [W, 32]);
        d.queue.submit([enc.finish()]);
        await rb.mapAsync(GPUMapMode.READ);
        const raw = new Float32Array(rb.getMappedRange().slice(0));
        for (let y = 0; y < 32 && y0 + y < H; y++) f.set(raw.subarray(y * bpr / 4, y * bpr / 4 + W * 4), (y0 + y) * W * 4);
        rb.unmap(); rb.destroy();
      }
      let nan = 0, edgeOff = 0;
      for (let i = 0; i < f.length; i++) if (!Number.isFinite(f[i]) || f[i] < -100) nan++;
      const want = [1, 3, 5].map(i => parseInt(edge.slice(i, i + 2), 16));
      for (const y of [0, H - 1]) for (let x = 0; x < W; x++) for (let k = 0; k < 3; k++) if (Math.round(f[4 * (y * W + x) + k] * 255) !== want[k]) edgeOff++;
      res[ln] = { nan, edgeOff, f: ln === 'sun' || (name === 'all' && ln === 'moon') ? Array.from(f) : null };
    }
    if (name === 'all') {
      // control: a NaN put into the frame's uniforms after encode (the sun's exposure) is found in the band it reaches
      t.light.setLights(S.sunState(t.scene), null, 0);
      await t.light.setInputs({ edge: '#ece9e2' });
      const enc = d.createCommandEncoder(), bpr = Math.ceil(W * 16 / 256) * 256;
      t.light.encode(enc, { view: target.createView(), width: W, height: 32 }, pose, { now: t.now + 99000, slices: 0, tile: { x: 0, y: 160, w: W, h: H } });
      d.queue.writeBuffer(t.light.st.frameBuf, (C.LIGHTS_AT + C.LIGHT_AT.tone0 + 1) * 4, new Float32Array([NaN]));
      const rb = d.createBuffer({ size: bpr * 32, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      enc.copyTextureToBuffer({ texture: target }, { buffer: rb, bytesPerRow: bpr }, [W, 32]);
      d.queue.submit([enc.finish()]);
      await rb.mapAsync(GPUMapMode.READ);
      const raw = new Float32Array(rb.getMappedRange().slice(0));
      let nanBand = 0;
      for (let y = 0; y < 32; y++) for (let x = 0; x < W * 4; x++) { const v = raw[y * bpr / 4 + x]; if (!Number.isFinite(v) || v < -100) nanBand++; }
      rb.unmap(); rb.destroy();
      res.control = { nanBand };
    }
    out[name] = res;
    t.light.destroy();
  }
  // where the optics change the picture: the glass (its middle third across, the upper bulb) and the wall's corner (none)
  const W = 196, H = 426;
  const diffOf = (a, b) => (x0, x1, y0, y1) => { let s = 0, n = 0; for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) for (let k = 0; k < 3; k++) { s += Math.abs(a[4 * (y * W + x) + k] - b[4 * (y * W + x) + k]); n++; } return s / n; };
  const regions = df => ({ glass: df(70, 126, 120, 180), rim: df(20, 40, 300, 340), wall: df(2, 12, 150, 200) });
  const r = regions(diffOf(out.all.sun.f, out.core.sun.f));
  // controls: the sun against the moon (both every optic) changes the wall too; a frame against itself changes nothing
  const controls = { sunMoon: regions(diffOf(out.all.sun.f, out.all.moon.f)), self: regions(diffOf(out.all.sun.f, out.all.sun.f)), nanBand: out.all.control.nanBand };
  out.all.sun.f = null; out.core.sun.f = null; out.all.moon.f = null;
  return { out, diff: r, controls };
};

/**
 * tone: the composite's own toneEncode, dither and frontWalls, on the light's uniforms (the moon's light set):
 * a dark ramp, rounded to 8 bits as the target rounds it, with the dither, without it and with it at half its
 * strength (a ramp pixel whose b.z is above 0 takes that share of the dither's offset: the control); the front
 * walls over the sand, against their rule (linear light) and today's front layer (an "over" in encoded space).
 */
const TONE_KERNEL = ['', '@fragment fn fsTone(@builtin(position) fc: vec4f) -> @location(0) vec4f {', '  let i = u32(fc.y) * 64u + u32(fc.x);',
  '  if (i >= arrayLength(&kin) / 2u) { return vec4f(0.0); }', '  let a = kin[2u * i];', '  let b = kin[2u * i + 1u];',
  '  if (a.w < 0.5) {', '    let e = toneEncode(a.xyz, 0u);', '    kout[2u * i] = vec4f(e, 0.0);', '    let dz = dither(e, vec2u(u32(b.x), u32(b.y)));',
  '    kout[2u * i + 1u] = vec4f(select(dz, e + (dz - e) * b.z, b.z > 0.0), 0.0);',
  '  } else {', '    kout[2u * i] = vec4f(frontWalls(a.xyz, vec3f(b.z), vec3f(0.0), 0u), 0.0);', '    kout[2u * i + 1u] = vec4f(0.0);', '  }',
  '  return vec4f(0.0);', '}'].join('\n');
T.tone = async () => {
  const t = await opticsLight(0), d = device;
  t.light.setLights(S.moonState(t.scene), null, 0);
  const one = d.createTexture({ size: [1, 1], format: 'rgba8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT });
  const enc = d.createCommandEncoder();
  t.light.encode(enc, { view: one.createView(), width: 1, height: 1 }, t.pose, { now: t.now + 1000, slices: 0, tile: { x: 0, y: 0, w: t.W, h: t.H } });
  d.queue.submit([enc.finish()]);
  await d.queue.onSubmittedWorkDone();
  const pairs = list => { const k = new Float32Array(list.length * 8); list.forEach((x, i) => { k.set(x[0], 8 * i); k.set(x[1], 8 * i + 4); }); return k; };
  const run = async list => { const r = await fragKernel(t.light, TONE_KERNEL, 'fsTone', {}, pairs(list), 2 * list.length); return i => [r.subarray(8 * i, 8 * i + 3), r.subarray(8 * i + 4, 8 * i + 7)]; };
  // the ramp's radiances: the tone map's encoded green from 4 to 14 levels across 512 columns (found by a first pass, log-spaced)
  const N0 = 4096, xs = Array.from({ length: N0 }, (_, i) => 1e-5 * Math.pow(1e6, i / (N0 - 1)));
  const cal = await run(xs.map(x => [[x, x, x, 0], [0, 0, 0, 0]]));
  const eg = xs.map((x, i) => cal(i)[0][1] * 255);
  const xAt = lv => { let j = 1; while (j < N0 - 1 && eg[j] < lv) j++; const f = (lv - eg[j - 1]) / Math.max(1e-12, eg[j] - eg[j - 1]); return xs[j - 1] + f * (xs[j] - xs[j - 1]); };
  const W = 512, H = 32, list = [];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const r = xAt(4 + 10 * (x + 0.5) / W); list.push([[r, r, r, 0], [x, y, 0, 0]]); }
  const res = await run(list), resHalf = await run(list.map(([a, b]) => [a, [b[0], b[1], 0.5, 0]]));
  const q = v => Math.round(Math.min(1, Math.max(0, v)) * 255);
  const ramp = {};
  // (per channel: each 16 px block's mean against the ramp's; the runs of one value along each row, their mean length and the longest:
  // a dithered value stays put from one pixel to the next about half the time, so its runs are short on the whole, a few long by chance)
  for (const [name, src, which] of [['dithered', res, 1], ['plain', res, 0], ['half', resHalf, 1]]) {
    let worst = 0, longest = 0, runs = 0, runPx = 0;
    for (let k = 0; k < 3; k++) {
      for (let by = 0; by < H; by += 16) for (let bx = 0; bx < W; bx += 16) {
        let sq = 0, se = 0;
        for (let y = by; y < by + 16; y++) for (let x = bx; x < bx + 16; x++) { const o = src(y * W + x); sq += q(o[which][k]); se += o[0][k] * 255; }
        worst = Math.max(worst, Math.abs(sq - se) / 256);
      }
      for (let y = 0; y < H; y++) {
        let r = 0, prev = -1;
        for (let x = 0; x < W; x++) { const v = q(src(y * W + x)[which][k]); if (v === prev) r++; else { if (r) { runs++; runPx += r; } r = 1; prev = v; } longest = Math.max(longest, r); }
        runs++; runPx += r;
      }
    }
    ramp[name] = { worst, meanRun: runPx / runs, longest };
  }
  const first = res(0)[0], last = res(W - 1)[0];
  ramp.levels = { from: Array.from(first, v => +(v * 255).toFixed(2)), to: Array.from(last, v => +(v * 255).toFixed(2)) };
  // the front walls over the sand: the engine's against their rule, enc(dec(e) t), and against today's front layer, e t
  const dec = c => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)), encS = c => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
  const cases = [];
  for (const e of [0.1, 0.25, 0.5, 0.75, 0.9]) for (const tr of [0.6, 0.85, 0.92]) cases.push([e, tr]);
  const fr = await run(cases.map(([e, tr]) => [[e, e, e, 1], [0, 0, tr, 0]]));
  let worstLinear = 0, worstToday = 0, at = null;
  cases.forEach(([e, tr], i) => {
    const got = fr(i)[0][1], lin = encS(dec(e) * tr), today = e * tr;
    worstLinear = Math.max(worstLinear, Math.abs(got - lin) * 255);
    worstToday = Math.max(worstToday, Math.abs(got - today) * 255);
    if (e === 0.5 && tr === 0.92) at = { engine: +got.toFixed(4), linear: +lin.toFixed(4), today: +today.toFixed(4) };
  });
  one.destroy(); t.light.destroy();
  return { ramp, front: { worstLinear, worstToday, at }, errors: t.errors };
};

/**
 * A post in front of the glass and one behind it (two lathe parts set by hand, 30 cells either side of the axis,
 * |y| 60 to 130, 12 cells beyond the glass's widest), every optic: the mask (DEBUG 1) has the front post first
 * and the glass first over the back one; the back post is seen through the glass (its pixels change when it
 * goes), the front one's do not.
 */
T.depth = async () => {
  const d = await dev(), errors = [];
  const light = await E.createLight({ device: d, format: 'rgba8unorm', onError: s => errors.push(s) });
  const scene = S.defaultScene(), geo = P.makeGeometry(1.08);
  scene.frame = 'none';
  light.setScene(scene);
  await light.setQuality({ optics: 'all', causticSpacing: 2 });
  const zF = geo.R + geo.wall + 12, N = 32;
  const rows = new Float32Array(N).map((_, i) => (i === 0 || i === N - 1 ? 0 : 3));
  const post = (id, x, z) => ({ id, axis: [x, z], y0: 60, y1: 130, n: N, rows, pyr: Pr.pyramid(Array.from(rows)), rMax: 3, material: 'finish', mirror: true, base: 0, room: false });
  const recOf = parts => { const r = Pr.glassRecord(geo, P.profile, { frame: 'none', tableY: Po.tableY(geo, 'none') }); r.parts = parts; return r; };
  const W = 200, H = 420, s = 0.8;
  await light.setSize({ w: W, h: H, dpr: 1, cellPx: s });
  light.setLights(S.sunState(scene), null, 0);
  light.setInputs({ edge: '#ece9e2', sandColor: [0.62, 0.42, 0.2] });
  const pose = { camera: { cx: W / 2, cy: H / 2, s, roll: 0 }, glass: { x: 0, y: 0, theta: 0, k: 1 } };
  const target = d.createTexture({ size: [W, 64], format: 'rgba8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.COPY_SRC });
  let now = 0;
  async function draw() {
    let rounds = 0;
    do {
      const enc = d.createCommandEncoder();
      light.encode(enc, { view: target.createView(), width: W, height: 1 }, pose, { now, sandMoved: rounds === 0, slices: rounds === 0 ? 0 : 8, tile: { x: 0, y: 0, w: W, h: H } });
      d.queue.submit([enc.finish()]); await d.queue.onSubmittedWorkDone();
      now += 250; rounds++;
    } while (light.stats().slicesPending > 0 && rounds < 400);
    now += 1000;
    const px = new Uint8Array(W * H * 4), bpr = Math.ceil(W * 4 / 256) * 256;
    for (let y0 = 0; y0 < H; y0 += 64) {
      const enc = d.createCommandEncoder();
      light.encode(enc, { view: target.createView(), width: W, height: 64 }, pose, { now, slices: 0, tile: { x: 0, y: y0, w: W, h: H } });
      const rb = d.createBuffer({ size: bpr * 64, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      enc.copyTextureToBuffer({ texture: target }, { buffer: rb, bytesPerRow: bpr }, [W, 64]);
      d.queue.submit([enc.finish()]);
      await rb.mapAsync(GPUMapMode.READ);
      const raw = new Uint8Array(rb.getMappedRange().slice(0));
      for (let y = 0; y < 64 && y0 + y < H; y++) px.set(raw.subarray(y * bpr, y * bpr + W * 4), (y0 + y) * W * 4);
      rb.unmap(); rb.destroy();
    }
    return px;
  }
  // a point of the room (cells) on the screen: (x, y - k z), y up
  const k = scene.camera.k, at = (x, y, z) => [Math.round(W / 2 + x * s), Math.round(H / 2 - (y - k * z) * s)];
  const spots = { front: [at(-30, 95, zF), at(-30, -95, zF)], back: [at(30, 95, -zF), at(30, -95, -zF)], glass: [at(0, 95, 0), at(0, -95, 0)] };
  const read = (px, [x, y]) => { const i = 4 * (y * W + x); return [px[i], px[i + 1], px[i + 2]]; };
  await light.setGlass(recOf([post('post-front', -30, zF), post('post-back', 30, -zF)]));
  const both = await draw();
  await light.setQuality({ debug: 1 });
  const mask = await draw();
  await light.setQuality({ debug: 0 });
  await light.setGlass(recOf([post('post-front', -30, zF)]));
  const front = await draw();
  const out = { errors, spots: {} };
  for (const [kName, ps] of Object.entries(spots)) out.spots[kName] = ps.map(p => ({ at: p, mask: read(mask, p), both: read(both, p), frontOnly: read(front, p) }));
  light.destroy();
  return out;
};

/** The still renderer end to end: a still drawn in its Worker, its PNG, its mask and metrics (and the edge's rows measured again here, against the still's edge and another). */
T.still = async () => {
  const w = new Worker('/lab/light/stills.mjs', { type: 'module' });
  const still = { v: 1, name: 'light-gpu', about: 'a small probe still', size: { w: 180, h: 390, dpr: 1 }, light: { kind: 'sun' }, edge: '#ece9e2',
    sand: { synthetic: true }, pose: { scale: 0.68 }, quality: { optics: 'all', causticSpacing: 1.5 }, render: { band: 64, slices: 8 } };
  const r = await new Promise((resolve, reject) => {
    w.onmessage = ev => { if (ev.data.progress) return; resolve(ev.data); };
    w.onerror = e => reject(new Error(e.message || 'worker'));
    w.postMessage({ id: 1, still, sand: null });
  });
  w.terminate();
  if (!r.ok) return { ok: false, error: r.error, errors: r.errors };
  const PNG = await import('/lab/light/png.mjs'), SS = await import('/lab/light/still-scene.mjs');
  const img = await PNG.decodePNG(r.png), mask = await PNG.decodePNG(r.mask);
  const again = SS.stillMetrics(img.rgba, img.w, img.h, { edge: '#ece9e2', dpr: 1, mask: mask.rgba });
  const other = SS.stillMetrics(img.rgba, img.w, img.h, { edge: '#000000', dpr: 1, mask: mask.rgba });
  return { ok: true, w: img.w, h: img.h, mw: mask.w, mh: mask.h, metrics: r.metrics, again: { edge: again.edge, regions: again.regions }, other: { edge: other.edge } };
};

/** The probe without its sand drawn after the probe with it in one Worker, and alone in another: their metrics. */
T.order = async ([level, dpr]) => {
  const SS = await import('/lab/light/still-scene.mjs');
  const probe = await (await fetch('/lab/light/scenes/probe.json')).json();
  const of = (sand, name) => { const s = SS.deepMerge(probe, { size: { dpr }, quality: { optics: level }, render: { mask: true, terms: true } }); s.sand = sand; s.name = name; return s; };
  const withSand = of(probe.sand, 'probe.order.sand'), without = of(null, 'probe.order.none');
  let id = 0;
  const draw = (w, still) => new Promise((resolve, reject) => {
    const me = ++id;
    w.onmessage = ev => { if (ev.data.id !== me || ev.data.progress) return; resolve(ev.data); };
    w.onerror = e => reject(new Error(e.message || 'worker'));
    w.postMessage({ id: me, still, sand: null });
  });
  const one = new Worker('/lab/light/stills.mjs', { type: 'module' });
  const first = await draw(one, withSand), after = await draw(one, without);
  one.terminate();
  const two = new Worker('/lab/light/stills.mjs', { type: 'module' });
  const alone = await draw(two, without);
  two.terminate();
  const bad = [first, after, alone].find(r => !r.ok);
  if (bad) return { ok: false, error: bad.error, errors: bad.errors };
  return { ok: true, first: first.metrics, after: after.metrics, alone: alone.metrics };
};

/** A scene of lab/light/scenes/ that needs no files, drawn in the Worker at DPR 1 at a level of optics: its metrics. */
T.scenes = async ([name, level]) => {
  const SS = await import('/lab/light/still-scene.mjs');
  let still = await (await fetch('/lab/light/scenes/' + name + '.json')).json();
  if (still.sand && still.sand.name) throw new Error(name + ' names a sand layer (a file): not for this case');
  still = SS.deepMerge(still, { size: { dpr: 1 }, quality: { optics: level } });
  still.name = name + '.' + level;
  const w = new Worker('/lab/light/stills.mjs', { type: 'module' });
  const r = await new Promise((resolve, reject) => {
    w.onmessage = ev => { if (ev.data.progress) return; resolve(ev.data); };
    w.onerror = e => reject(new Error(e.message || 'worker'));
    w.postMessage({ id: 1, still, sand: null });
  });
  w.terminate();
  return r.ok ? { ok: true, metrics: r.metrics } : { ok: false, error: r.error, errors: r.errors };
};

window.__case = async (name, arg) => {
  T.uncaptured = [];
  try { const r = await T[name](arg); if (device) await device.queue.onSubmittedWorkDone(); return { ok: true, r, uncaptured: T.uncaptured }; }
  catch (e) { return { ok: false, error: String(e && e.stack || e) }; }
};
window.__ready = true;
</script>`;

(async function () {
  var server = staticServer.start(PORT, ROOT), browser;
  try {
    browser = await playwright.chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--disable-webgl'] });
    var page = await browser.newPage();
    page.on('pageerror', function (e) { console.log('[pageerror] ' + e.message); });
    await page.route('**/__light-gpu.html', function (r) { return r.fulfill({ contentType: 'text/html', body: PAGE }); });
    await page.goto('http://127.0.0.1:' + PORT + '/__light-gpu.html');
    await page.waitForFunction(function () { return window.__ready === true; }, null, { timeout: 60000 });
    async function run(name, arg) {
      var t0 = Date.now(), r = await page.evaluate(function (a) { return window.__case(a[0], a[1]); }, [name, arg]);
      if (!r.ok) { check(false, name + ' ran', r.error); return null; }
      if (r.uncaptured.length) check(false, name + ': no uncaptured GPU error', r.uncaptured.slice(0, 3).join('; '));
      console.log('       (' + name + ' ' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)');
      return r.r;
    }

    var c = wanted('compile') && await run('compile');
    if (c) {
      var bad = Object.keys(c.out).filter(function (k) { return c.out[k].length; });
      check(bad.length === 0 && c.errors.length === 0, 'compile: every pipeline\'s WGSL compiles (' + Object.keys(c.out).join(', ') + '); createLight comes up clean (' + c.build + ')',
        bad.map(function (k) { return k + ': ' + c.out[k].slice(0, 2).join(' | '); }).join('; ') + c.errors.join('; '));
      check(c.control > 0, 'control: a composite whose blendOver is renamed does not compile');
    }

    var l = wanted('lathe') && await run('lathe', false), lp = l && await run('lathe', true);
    if (l && lp) {
      var faults = [], ctl = [];
      Object.keys(l).forEach(function (k) {
        var x = l[k];
        if (x.missMatch > 2 || x.worstTable > 2e-4 || x.worstShape > 2e-4 || x.nShape < 100) faults.push(k + ' ' + JSON.stringify(x));
        if (!(lp[k].worstTable > 2e-3)) ctl.push(k);
      });
      check(faults.length === 0, 'lathe: latheHit against the f64 crossing of the same table and against the shape itself (cylinder, double cone, sphere within 0.8 r), to 2e-4 cells: ' +
        Object.keys(l).map(function (k) { return k + ' ' + l[k].worstTable.toExponential(1) + ' / ' + l[k].worstShape.toExponential(1); }).join(', '), faults.join('; '));
      check(ctl.length === 0, 'control: the same tables 0.01 cell wider are off by more than 2e-3', 'not off: ' + ctl.join(', '));
      var nm = l.sphere.normal;
      check(nm.n > 100 && nm.smooth < 5e-5, 'lathe: the glass\'s tables turn their normal smoothly from row to row: a sphere\'s own normal at ' + nm.n +
        ' hits within 0.8 r, to ' + nm.smooth.toExponential(1) + ' rad', JSON.stringify(nm));
      check(nm.faceted > 2e-4, 'control: each segment\'s own normal (the smooth flag off) is off the sphere\'s by up to ' + nm.faceted.toExponential(1) +
        ' rad (the facets the glass showed at dpr 3)', JSON.stringify(nm));
    }

    var b = wanted('blend') && await run('blend');
    if (b) {
      check(b.worst <= 1 && b.partial > 1000, 'blend: blendOver is the browser\'s "over" in sRGB-encoded space, within 1/255 (' + b.worst + '), ' + b.partial + ' partial alphas and rgb > a among them');
      check(b.worstLinear > 1, 'control: an "over" in linear light differs by ' + b.worstLinear + '/255 at partial alpha');
    }

    var w = wanted('window') && await run('window');
    if (w) {
      var wf = Object.keys(w).filter(function (k) { return !(w[k].worst < 0.06 && w[k].mean < 0.01 && w[k].lit > 20 && w[k].lit < w[k].n - 20); });
      check(wf.length === 0, 'window: windowLight is the light\'s disc seen through the opening and between the bars (quadrature, 48 x 48 a disc): ' +
        Object.keys(w).map(function (k) { return k + ' worst ' + w[k].worst.toFixed(3) + ', mean ' + w[k].mean.toFixed(4); }).join('; '), JSON.stringify(w));
      check(Object.keys(w).every(function (k) { return w[k].worstShift > 0.2 && w[k].worstShift > 5 * w[k].worst; }), 'control: the same window 60 cells over is not what the engine draws (' +
        Object.keys(w).map(function (k) { return w[k].worstShift.toFixed(2); }).join(', ') + ')');
    }

    var s = wanted('shadow') && await run('shadow');
    if (s) {
      Object.keys(s).forEach(function (k) {
        var x = s[k], e = x.engine, a = x.analytic, tx = x.texel;
        var ok = Math.abs(e.x50 - a.x50) <= 1.5 * tx + 0.03 * a.x50 && e.w <= 1.6 * a.w + 3 * tx && e.w >= 0.6 * a.w - tx && Math.abs(e.min - a.min) < 0.08 &&
          x.mad < 0.06 && x.errors.length === 0;
        check(ok, 'shadow, ' + k + ': the sphere\'s shadow on the table from the engine\'s shadow map against the disc it hides: edge at ' + e.x50.toFixed(1) + ' (' + a.x50.toFixed(1) + '), 10-90 % ' + e.w.toFixed(1) +
          ' (' + a.w.toFixed(1) + ') cells, texel ' + tx.toFixed(2) + ', mean difference ' + x.mad.toFixed(3), JSON.stringify(x));
      });
      var sh = s['veil 0'], ve = s['veil 1'];
      check(ve.engine.w > 3 * sh.engine.w && sh.madOther > 2 * sh.mad && ve.madOther > 2 * ve.mad,
        'control: the sharp and the veiled shadow each fit their own light, not the other\'s (widths ' + sh.engine.w.toFixed(1) + ' and ' + ve.engine.w.toFixed(1) + ' cells)');
    }

    var f = wanted('frame') && await run('frame');
    if (f) {
      var ff = [];
      Object.keys(f).forEach(function (k) {
        var x = f[k];
        if (x && typeof x.nan === 'number' && (x.nan || x.edgeOff || x.roomRowsEdge > x.W / 2)) ff.push(k + ' ' + JSON.stringify(x));
      });
      check(ff.length === 0 && f.errors.length === 0, 'frame: three poses (at rest, turned 90 degrees, pulled back to 0.47 and rolled 0.7) under three lights (sun, the moon veiled, half way between): no NaN or infinity, the outermost rows exactly the edge colour, the room 150 rows in',
        ff.slice(0, 3).join('; ') + f.errors.join('; '));
      check(f.control.nanWithNoCamera > 0, 'control: a NaN exposure poked into the uniforms reaches the colour, and is found (' + f.control.nanWithNoCamera + ' values)');
      var sd = f.sand;
      check(sd.bed[0] > sd.bed[2] + 40 && sd.bed[0] > 150 && Math.abs(sd.band[0] - sd.empty[0]) + Math.abs(sd.band[2] - sd.empty[2]) > 20,
        'frame: the sand layer shows through the glass: the lower bed in its colour (' + sd.bed.join(', ') + '), the half-covered band over the empty bulb (' + sd.band.join(', ') + ' against ' + sd.empty.join(', ') + ')');
      var ip = f.inputs, dist = function (a, b) { return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]); };
      check(dist(ip.turned.up, ip.rest.bed) <= 6 && dist(ip.turned.bed, ip.rest.up) <= 6 && dist(ip.rest.bed, ip.rest.up) > 40,
        'sandTurned: the sand layer is drawn turned by a half turn (the bed ' + ip.rest.bed.join(',') + ' now at the top: ' + ip.turned.up.join(',') + '); control: the two places differ when not turned');
      check(dist(ip.noSand.bed, ip.rest.up) <= 12 && dist(ip.back.bed, ip.rest.bed) <= 3 && dist(ip.noSand.bed, ip.rest.bed) > 40,
        'alpha.sand 0: the bed is gone (' + ip.noSand.bed.join(',') + ', the empty bulb ' + ip.rest.up.join(',') + '); 1 again: it is back (' + ip.back.bed.join(',') + ')');
      check(dist(ip.noGlass.bed, ip.noGlass.wall) <= 40 && dist(ip.noGlass.bed, ip.rest.bed) > 40,
        'alpha.glass 0: the assembly is gone, the room shows where the bed was (' + ip.noGlass.bed.join(',') + ', the wall beside ' + ip.noGlass.wall.join(',') + ')');
      console.log('       stats ' + JSON.stringify(f.stats));
    }

    /* ---- the optics (A2b) ---- */
    var bd = wanted('bend') && await run('bend', false), bdc = bd && await run('bend', true);
    if (bd && bdc) {
      check(bd.snell < 2e-6 && bd.back < 2e-5 && bd.recip < 1e-3 && bd.schlickOff < 2e-6 && bd.tirWrong === 0 && bd.mirrorOff === 0 && bd.nTir > 100 && Math.abs(bd.r0 - 0.04) < 1e-4,
        'bend: Snell\'s law into the glass (worst ' + bd.snell.toExponential(1) + ') and back out (' + bd.back.toExponential(1) + '); R Schlick\'s at the air side (' + bd.schlickOff.toExponential(1) +
        '), the same both ways through the surface (' + bd.recip.toExponential(1) + '), 0.04 head on; past the critical angle mirrored whole (' + bd.nTir + ' of ' + bd.n + ', none wrong)', JSON.stringify(bd));
      check(bdc.recip > 0.1, 'control: R taken at the incident side\'s angle is not the same both ways (' + bdc.recip.toFixed(3) + ')');
      var sb = bd.slab;
      check(sb.shiftOff < 2e-5 && sb.parallel < 2e-6 && sb.maxShift > 2, 'bend: a slab ' + sb.thick + ' cells thick lets the light out parallel to its way in (' + sb.parallel.toExponential(1) +
        '), shifted sideways by t sin(th - tt) / cos tt (to ' + sb.shiftOff.toExponential(1) + ' cells; up to ' + sb.maxShift.toFixed(2) + ')');
      check(sb.shift145 > 0.05, 'control: the shift at n 1.45 is not the engine\'s (' + sb.shift145.toFixed(3) + ' cells off)');
    }

    var tr = wanted('trace') && await run('trace');
    if (tr) {
      var a15 = tr.at15, a145 = tr.at145, okT = a15.cov <= 2 && a15.n > 600 && a15.cards > 200 &&
        a15.card.p99 < 5e-4 && a15.bD.p99 < 2e-5 && a15.bP.p99 < 2e-3 && a15.tB.p99 < 2e-5 && a15.tC.p99 < 2e-5 &&
        a15.card.worst < 5e-3 && a15.bD.worst < 2e-4 && a15.bP.worst < 0.01;
      check(okT && tr.errors.length === 0, 'trace: traceGlass under REFRACT against an f64 tracer through the same tables (' + a15.n + ' rays, ' + a15.cards + ' to the sand\'s card; 99th percentile, worst): card ' +
        a15.card.p99.toExponential(1) + ', ' + a15.card.worst.toExponential(1) + ' cells; way out ' + a15.bP.p99.toExponential(1) + ' cells, ' + a15.bD.p99.toExponential(1) + ' rad; let through ' +
        a15.tB.p99.toExponential(1) + ' / ' + a15.tC.p99.toExponential(1) + '; coverage differs on ' + a15.cov, JSON.stringify(a15) + tr.errors.join('; '));
      check(a145.card.p99 > 20 * Math.max(a15.card.p99, 1e-3) && a145.bD.p99 > 20 * Math.max(a15.bD.p99, 1e-5),
        'control: the f64 tracer at n 1.45 is off the engine\'s (card ' + a145.card.p99.toFixed(2) + ' cells, way out ' + a145.bD.p99.toFixed(3) + ' rad at the 99th percentile)');
    }

    var ca = wanted('caustics') && await run('caustics');
    if (ca) {
      var bal = function (x) { var c = x.counters; return (c.landed + c.escaped + c.absorbed + c.lost - c['in']) / Math.max(c['in'], 1); };
      var sg = function (x) { return ((x.sumPos - x.sumNeg) - (x.counters.landed - x.counters.takenBack)) / Math.max(x.counters['in'], 1); };
      var runs = ['straight', 'bent', 'followed', 'dropped'], made = runs.every(function (k) { return ca[k].made && ca[k].counters['in'] > 1000 && ca[k].errors.length === 0 && ca[k].outside === 0; });
      check(made, 'caustics: made under four sets of optics, each with its photons in the glass (' + runs.map(function (k) { return k + ' ' + Math.round(ca[k].counters['in']); }).join(', ') + '), nothing outside the atlas',
        JSON.stringify(runs.map(function (k) { return [k, ca[k].made, ca[k].outside, ca[k].errors]; })));
      var st = ca.straight;
      check(st.misplaced < 1e-3 && Math.abs(st.counters.landed - st.counters.takenBack) < 1e-3 * st.counters['in'],
        'caustics: where the glass bends nothing (no REFRACT) the photons\'s light and the straight light the shadow map has cancel: ' + (100 * st.misplaced).toFixed(3) +
        ' % of it not where the other is (one texel at most ' + Math.max(st.maxShare, -st.minShare).toFixed(2) + ' of the light: a photon\'s sand or part met a hair apart), landed ' +
        Math.round(st.counters.landed) + ' against taken back ' + Math.round(st.counters.takenBack), JSON.stringify(st));
      check(ca.bent.misplaced > 0.05, 'control: bent by Snell they do not: ' + (100 * ca.bent.misplaced).toFixed(1) + ' % moved (a texel from ' + ca.bent.minShare.toFixed(2) + ' to ' + ca.bent.maxShare.toFixed(2) + ' of the light)');
      check(runs.every(function (k) { return Math.abs(bal(ca[k])) < 0.005 && Math.abs(sg(ca[k])) < 0.001; }),
        'caustics: every photon in the glass is accounted for (landed, escaped, absorbed or lost: ' + runs.map(function (k) { return (100 * bal(ca[k])).toFixed(3) + ' %'; }).join(', ') +
        '); the atlas holds what landed less what was taken back (' + runs.map(function (k) { return (100 * sg(ca[k])).toFixed(3) + ' %'; }).join(', ') + ')', JSON.stringify(runs.map(function (k) { return ca[k].counters; })));
      var dl = ca.dropped.counters, fl = ca.followed.counters;
      check(fl.lost < 0.5 * dl.lost && fl.landed + fl.escaped > dl.landed + dl.escaped + 0.5 * (dl.lost - fl.lost),
        'caustics: the reflections are followed (OUTER, INNER): lost ' + (100 * fl.lost / fl['in']).toFixed(1) + ' % of the light in the glass against ' + (100 * dl.lost / dl['in']).toFixed(1) +
        ' % when dropped; what they carry lands or leaves (' + Math.round(fl.landed + fl.escaped) + ' against ' + Math.round(dl.landed + dl.escaped) + ')');
      check(runs.every(function (k) { return ca[k].blockMin > -1.1; }) && ca.bent.blockMin < -0.3,
        'caustics: no 8 x 8 block of the atlas takes back more than the light brings (the least ' + runs.map(function (k) { return ca[k].blockMin.toFixed(2); }).join(', ') +
        '; the most ' + runs.map(function (k) { return ca[k].blockMax.toFixed(2); }).join(', ') + '), and the glass\'s light is taken back where it no longer falls (bent ' + ca.bent.blockMin.toFixed(2) + ')');
      var rs = runs.filter(function (k) { return !(ca[k].resolve.p99 < 3e-3 && ca[k].resolve.worst < 0.05 && ca[k].resolve.n > 1000); });
      check(rs.length === 0, 'caustics: the resolved texture is the sums\' share of the direct light, blurred by the light\'s disc past the glass, as worked out here (99th percentile ' +
        runs.map(function (k) { return ca[k].resolve.p99.toExponential(1); }).join(', ') + '; worst ' + runs.map(function (k) { return ca[k].resolve.worst.toFixed(3); }).join(', ') + '; ' +
        ca.bent.atlas.blurred + ' of ' + (ca.bent.atlas.W * ca.bent.atlas.H) + ' texels blurred)', JSON.stringify(rs.map(function (k) { return [k, ca[k].resolve]; })));
      check(ca.bent.resolveNoNL.p99 > 10 * Math.max(ca.bent.resolve.p99, 1e-3), 'control: worked out without the plane\'s N.L it is not (' + ca.bent.resolveNoNL.p99.toFixed(3) + ')');
      var sl2 = ca.slices;
      check(sl2.differ === 0 && sl2.S[1] > sl2.S[0] && Math.abs(sl2.inFine - fl['in']) < 1e-6,
        'caustics: the same photons summed from ' + sl2.S[1] + ' slices give the same sums as from ' + sl2.S[0] + ', to the bit (' + sl2.differ + ' of ' + sl2.n + ' words differ), and the same counters');
      check(sl2.controlDiffer > 1000, 'control: another set of optics\' sums differ (' + sl2.controlDiffer + ' words)');
      var nb = (dl.landed + dl.escaped + dl.absorbed - dl['in']) / dl['in'];
      check(Math.abs(nb) > 0.01, 'control: without the lost share the dropped run does not balance (' + (100 * nb).toFixed(1) + ' %)');
      console.log('       caustics ' + JSON.stringify(runs.map(function (k) { return [k, ca[k].counters, ca[k].atlas, ca[k].S, ca[k].rounds]; })));
    }

    var of = wanted('optframe') && await run('optframe');
    if (of) {
      var bad2 = [];
      ['all', 'core'].forEach(function (v) { Object.keys(of.out[v]).forEach(function (ln) { var x = of.out[v][ln]; if (x.nan || x.edgeOff) bad2.push(v + ' ' + ln + ' ' + JSON.stringify(x)); }); });
      check(bad2.length === 0, 'optframe: every optic, and the core\'s, under the sun, the moon and half way: no NaN or infinity, the outermost rows exactly the edge', bad2.join('; '));
      check(of.diff.glass > 0.02 && of.diff.wall < 2 / 255, 'optframe: the optics change the glass (its middle by ' + of.diff.glass.toFixed(3) + '), not the wall far from it (' + of.diff.wall.toFixed(4) + '; the rim ' + of.diff.rim.toFixed(3) + ')', JSON.stringify(of.diff));
      var oc = of.controls;
      check(oc.nanBand > 0 && oc.sunMoon.wall >= 2 / 255 && !(oc.self.glass > 0.02),
        'control: a NaN put into the frame\'s uniforms is found (' + oc.nanBand + ' values in its band); the sun against the moon changes the wall (' + oc.sunMoon.wall.toFixed(3) + '); a frame against itself changes no glass',
        JSON.stringify(oc));
    }

    var tn = wanted('tone') && await run('tone');
    if (tn) {
      var rp = tn.ramp;
      // (the kernel is deterministic, the dither a hash of the pixel: as built 0.070 level and runs of 2.2 px at every run, at
      // half strength 0.152 and 4.3. A full-strength triangular dither drawn at random over this ramp averages runs of 2.18 to
      // 2.26 px (any slope of 2 to 36 levels across it), its worst block 0.06 to 0.15 level; at 0.8 of its strength 2.6 px or more)
      var TONE = { worst: 0.15, meanRun: 2.5 }, toneHeld = function (r) { return r.worst <= TONE.worst && r.meanRun <= TONE.meanRun; };
      check(toneHeld(rp.dithered) && tn.errors.length === 0,
        'tone: a dark ramp under the moon (' + rp.levels.from.join(',') + ' to ' + rp.levels.to.join(',') + ' levels across 512 px) through the tone map and the dither, rounded to 8 bits: its 16 px blocks\' means within ' + rp.dithered.worst.toFixed(3) + ' level of the ramp (' + TONE.worst + ' allowed), a value\'s runs along a row ' + rp.dithered.meanRun.toFixed(2) + ' px on average (' + TONE.meanRun + ' allowed: the dither at its full strength; the longest ' + rp.dithered.longest + ')',
        JSON.stringify(rp) + ' ' + tn.errors.join('; '));
      check(rp.plain.worst > 0.25 && rp.plain.meanRun >= 20, 'control: the same ramp without the dither shows its steps (block means off by up to ' + rp.plain.worst.toFixed(3) + ' level, runs of ' + rp.plain.meanRun.toFixed(1) + ' px on average, the longest ' + rp.plain.longest + ')', JSON.stringify(rp.plain));
      check(!toneHeld(rp.half) && rp.half.meanRun > TONE.meanRun, 'control: the dither at half its strength is caught: runs of ' + rp.half.meanRun.toFixed(2) + ' px on average (block means off by up to ' + rp.half.worst.toFixed(3) + ' level, the longest ' + rp.half.longest + ')', JSON.stringify(rp.half));
      check(tn.front.worstLinear < 0.5, 'tone: the sand through the front walls is applied in linear light, as frontWalls says (worst ' + tn.front.worstLinear.toFixed(3) + ' level from enc(dec(e) t), 15 cases)', JSON.stringify(tn.front));
      check(tn.front.worstToday > 2 && tn.front.at && tn.front.at.engine > tn.front.at.today,
        'control: today\'s front layer (an "over" in encoded space, e t) is not it: up to ' + tn.front.worstToday.toFixed(1) + ' levels lighter here (0.50 through 0.92: ' + (tn.front.at ? tn.front.at.engine + ' against today\'s ' + tn.front.at.today : '-') + ')', JSON.stringify(tn.front.at));
    }

    var dp = wanted('depth') && await run('depth');
    if (dp) {
      var sp = dp.spots, dd = function (a, b) { return Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]); };
      var frontFirst = sp.front.every(function (x) { return x.mask[1] > 0 && x.mask[0] === 0; });
      var glassOverBack = sp.back.every(function (x) { return x.mask[0] === 255 && x.mask[1] === 0; }) && sp.glass.every(function (x) { return x.mask[0] === 255; });
      var seen = sp.back.every(function (x) { return dd(x.both, x.frontOnly) > 30; }), still = sp.front.every(function (x) { return dd(x.both, x.frontOnly) <= 3; });
      check(frontFirst && glassOverBack && seen && still && dp.errors.length === 0,
        'depth: a post 12 cells in front of the glass hides it (the mask has the post first), one behind it is under the glass (the glass first) and seen through it (its pixels change by ' +
        sp.back.map(function (x) { return dd(x.both, x.frontOnly); }).join(', ') + ' when it goes; the front post\'s by ' + sp.front.map(function (x) { return dd(x.both, x.frontOnly); }).join(', ') + ')',
        JSON.stringify(sp) + dp.errors.join('; '));
      check(sp.back.every(function (x) { return !(x.mask[1] > 0 && x.mask[0] === 0); }) && sp.front.every(function (x) { return x.mask[0] !== 255; }),
        'control: the mask tells the two apart (the back post is not drawn first, the front one is not under the glass)');
    }

    var sl = wanted('still') && await run('still');
    if (sl) {
      var m = sl.metrics || {}, rg = sl.again && sl.again.regions;
      check(sl.ok && sl.w === 180 && sl.h === 390 && sl.mw === 180 && sl.mh === 390 && m.edge && m.edge.wrong === 0 && sl.again.edge.wrong === 0 && sl.again.edge.px === 2 * 180 &&
        m.engine && m.engine.errors === 0 && m.errors.length === 0 && rg && rg.glass && rg.glass.px > 1000 && rg.card && rg.card.px > 500 && rg.room && rg.room.px > 1000,
        'still: drawn in its Worker (' + (m.ms ? m.ms.total + ' ms' : '?') + '): a ' + sl.w + ' x ' + sl.h + ' PNG and its mask; the edge rule\'s rows exact, measured there and here; the mask\'s regions (glass ' +
        (rg && rg.glass ? rg.glass.px : '?') + ', card ' + (rg && rg.card ? rg.card.px : '?') + ', room ' + (rg && rg.room ? rg.room.px : '?') + ' pixels)',
        sl.ok ? JSON.stringify({ edge: m.edge, errors: m.errors, engine: m.engine, regions: rg }) : sl.error + ' ' + JSON.stringify(sl.errors || []));
      if (sl.ok) check(sl.other.edge.wrong === 2 * 180, 'control: the same rows against another edge colour are all counted off (' + sl.other.edge.wrong + ')');
    }

    if (wanted('scenes')) await sceneChecks(run);
    if (wanted('order')) await orderChecks(run);
  } catch (e) {
    check(false, 'the suite ran to its end', e && e.stack || e);
  } finally {
    if (browser) await browser.close();
    server.close();
  }
  console.log(failures ? 'light-gpu: ' + failures + ' of ' + count + ' checks FAILED' : 'light-gpu: all ' + count + ' checks passed');
  process.exit(failures ? 1 : 0);
})();

/** A still drawn after another in the same Worker is the still drawn alone (the order the tool draws them in does not matter). */
async function orderChecks(run) {
  var path = require('path');
  var SS = await import(require('url').pathToFileURL(path.join(ROOT, 'lab', 'light', 'still-scene.mjs')).href);
  var T = require(path.join(ROOT, 'tools', 'light-stills.js'));
  var r = await run('order', ['step2', 0.5]);
  if (!r) return;
  if (!r.ok) { check(false, 'order: the three drawings made', r.error + ' ' + JSON.stringify(r.errors || [])); return; }
  var same = function (a, b) { return JSON.stringify(a) === JSON.stringify(b); };
  var c = SS.compareMetrics(T.baselineOf(r.alone), r.after), off = c.lines.filter(function (l) { return !l.ok; });
  var cs = r.after.caustics && r.after.caustics.counters, ca = r.alone.caustics && r.alone.caustics.counters;
  check(c.ok && same(r.after.shadow, r.alone.shadow) && same(r.after.causticAtlas, r.alone.causticAtlas) && cs && same(cs, ca) && same(r.after.regions.glass, r.alone.regions.glass),
    'order: the probe without its sand drawn after the probe with it, in the same Worker, is the one drawn alone (' + c.lines.length + ' lines within, the shadow (' +
    (r.alone.shadow ? r.alone.shadow.px + ' px' : '-') + '), the caustics\' atlas and counters, the glass\'s colour the same)',
    off.map(function (l) { return l.what + ': ' + JSON.stringify(l.base) + ' -> ' + JSON.stringify(l.now); }).join('; ') + ' | shadow ' + JSON.stringify(r.after.shadow) + ' vs ' + JSON.stringify(r.alone.shadow) +
    ' | counters ' + JSON.stringify(cs) + ' vs ' + JSON.stringify(ca));
  var cc = SS.compareMetrics(T.baselineOf(r.alone), Object.assign({}, r.first, { still: r.alone.still })), ccOff = cc.lines.filter(function (l) { return !l.ok; });
  check(!cc.ok && !same(r.first.caustics.counters, ca), 'control: the probe with its sand is out of the numbers of the one without (' + ccOff.map(function (l) { return l.what; }).join(', ') + '), its caustics\' counters too');
}

/** The scenes that need no files, held to their baselines (B.6 (b)); with --rebase, the baselines written anew. */
async function sceneChecks(run) {
  var fs = require('fs'), path = require('path');
  var SS = await import(require('url').pathToFileURL(path.join(ROOT, 'lab', 'light', 'still-scene.mjs')).href);
  var T = require(path.join(ROOT, 'tools', 'light-stills.js'));
  var dir = path.join(ROOT, 'lab', 'light', 'baselines'), names = ['probe', 'probe-flip90', 'probe-righted'], got = {};
  for (var i = 0; i < names.length; i++) for (var j = 0; j < T.LEVELS.length; j++) {
    var name = names[i], level = T.LEVELS[j], r = await run('scenes', [name, level]);
    if (!r) continue;
    if (!r.ok) { check(false, 'scenes: ' + name + ' (' + level + ') drawn', r.error + ' ' + JSON.stringify(r.errors || [])); continue; }
    var m = r.metrics, bf = T.baselineFile(name, level, m.size.dpr);
    got[name + '.' + level] = m;
    var base = fs.existsSync(bf) ? JSON.parse(fs.readFileSync(bf, 'utf8')) : null;
    var c = base ? SS.compareMetrics(base, m) : null;
    var off = c ? c.lines.filter(function (l) { return !l.ok; }) : [];
    if (REBASE) {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(bf, JSON.stringify(T.baselineOf(m), null, 1) + '\n');
      console.log('       (rebased ' + path.relative(ROOT, bf) + (c ? (c.ok ? ', within its old tolerances' : ': ' + off.map(function (l) { return l.what + ' ' + JSON.stringify(l.base) + ' -> ' + JSON.stringify(l.now); }).join('; ')) : ', new') + ')');
      continue;
    }
    check(c && c.ok, 'scenes: ' + name + ' (' + level + ', ' + m.size.Wd + ' x ' + m.size.Hd + ', ' + (m.ms ? (m.ms.total / 1000).toFixed(1) + ' s' : '?') + ') within its baseline: ' +
      (c ? c.lines.length + ' lines (the edge, no NaN, ' + Object.keys(base.regions).length + ' regions\' ΔE and pixels, the shadow, the caustics\' atlas' + (m.silhouette ? ', the silhouette at ' + m.silhouette.rows.length + ' heights, worst ' + m.silhouette.worst + ' CSS px' : '') + ')' : 'no baseline (--rebase writes it)'),
      off.map(function (l) { return l.what + ': ' + JSON.stringify(l.base) + ' -> ' + JSON.stringify(l.now); }).join('; '));
  }
  // control: a scene held to another's baseline (the glass turned and pulled back, at home's numbers) is out of it
  var home = got['probe.all'], flip = got['probe-flip90.all'];
  if (home && flip) {
    var twin = JSON.parse(JSON.stringify(flip)); twin.still = home.still;
    var cc = SS.compareMetrics(T.baselineOf(home), twin);
    check(!cc.ok && cc.lines.filter(function (l) { return !l.ok; }).length >= 3, 'control: the mid-Flip drawing held to the home one\'s numbers is out on ' + cc.lines.filter(function (l) { return !l.ok; }).length + ' lines');
  }
}
