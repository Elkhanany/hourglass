#!/usr/bin/env node
/*
 * The light engine's core on WebGPU in software (SwiftShader; light plan B.6, "light-gpu", its
 * core's cases). By hand, one browser at a time; run-all runs it only when its filter names it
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
 * Each check has its control, which must fail.
 *
 *   node tools/test/light-gpu.test.js [--port <n>]
 */
'use strict';
var playwright = require('playwright');
var staticServer = require('./lib/static-server.js');
var paths = require('./lib/paths.js');
var ROOT = paths.ROOT;
var argv = process.argv.slice(2), PORT = +(process.env.PORT || 9850);
for (var i = 0; i < argv.length; i++) if (argv[i] === '--port') PORT = +argv[++i];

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
import { LATHE } from '/lab/light/engine/wgsl/lathe.mjs';
import { ROOM_GEOMETRY, ROOM_SHADING } from '/lab/light/engine/wgsl/room.mjs';
import { GLASS } from '/lab/light/engine/wgsl/glass.mjs';
import { COMPOSITE } from '/lab/light/engine/wgsl/composite.mjs';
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
const KERNEL_BASE = () => C.header(false) + C.UNIFORMS + C.GROUP0 + C.COMMON + C.FULLSCREEN + LATHE + ROOM_GEOMETRY + GLASS + ROOM_SHADING + COMPOSITE;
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
  for (const k of ['composite', 'shadowRaw', 'shadowMip', 'shadowSoft', 'bake', 'occupancy']) {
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
    let worstTable = 0, worstShape = 0, nShape = 0, missMatch = 0;
    rays.forEach((ry, i) => {
      const tg = res[4 * i], tj = jsHit(rows, H, ry.o, ry.d, 0);
      if (!Number.isFinite(tj) || tg < 0) { if (Number.isFinite(tj) !== (tg >= 0)) missMatch++; return; }
      worstTable = Math.max(worstTable, Math.abs(tg - tj));
      const ts = shapeHit(kind, r, H, ry.o, ry.d, 0), yh = Math.abs(ry.o[1] + ts * ry.d[1]);
      const ok = kind === 'sphere' ? yh < 0.8 * r : yh < 0.97 * H;
      if (Number.isFinite(ts) && ok && Math.abs(ts - tj) < 1) { worstShape = Math.max(worstShape, Math.abs(tg - ts)); nShape++; }
    });
    out[kind] = { worstTable, worstShape, nShape, missMatch, rays: rays.length };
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

    var c = await run('compile');
    if (c) {
      var bad = Object.keys(c.out).filter(function (k) { return c.out[k].length; });
      check(bad.length === 0 && c.errors.length === 0, 'compile: every pipeline\'s WGSL compiles (composite, shadow raw, mip, soft, bake, occupancy); createLight comes up clean (' + c.build + ')',
        bad.map(function (k) { return k + ': ' + c.out[k].slice(0, 2).join(' | '); }).join('; ') + c.errors.join('; '));
      check(c.control > 0, 'control: a composite whose blendOver is renamed does not compile');
    }

    var l = await run('lathe', false), lp = await run('lathe', true);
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
    }

    var b = await run('blend');
    if (b) {
      check(b.worst <= 1 && b.partial > 1000, 'blend: blendOver is the browser\'s "over" in sRGB-encoded space, within 1/255 (' + b.worst + '), ' + b.partial + ' partial alphas and rgb > a among them');
      check(b.worstLinear > 1, 'control: an "over" in linear light differs by ' + b.worstLinear + '/255 at partial alpha');
    }

    var w = await run('window');
    if (w) {
      var wf = Object.keys(w).filter(function (k) { return !(w[k].worst < 0.06 && w[k].mean < 0.01 && w[k].lit > 20 && w[k].lit < w[k].n - 20); });
      check(wf.length === 0, 'window: windowLight is the light\'s disc seen through the opening and between the bars (quadrature, 48 x 48 a disc): ' +
        Object.keys(w).map(function (k) { return k + ' worst ' + w[k].worst.toFixed(3) + ', mean ' + w[k].mean.toFixed(4); }).join('; '), JSON.stringify(w));
      check(Object.keys(w).every(function (k) { return w[k].worstShift > 0.2 && w[k].worstShift > 5 * w[k].worst; }), 'control: the same window 60 cells over is not what the engine draws (' +
        Object.keys(w).map(function (k) { return w[k].worstShift.toFixed(2); }).join(', ') + ')');
    }

    var s = await run('shadow');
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

    var f = await run('frame');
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
  } catch (e) {
    check(false, 'the suite ran to its end', e && e.stack || e);
  } finally {
    if (browser) await browser.close();
    server.close();
  }
  console.log(failures ? 'light-gpu: ' + failures + ' of ' + count + ' checks FAILED' : 'light-gpu: all ' + count + ' checks passed');
  process.exit(failures ? 1 : 0);
})();
