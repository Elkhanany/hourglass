/*
 * Hourglass light engine — a trial (lab only, behind quality.sand3d; off, nothing here is compiled): the
 * sand as a 3D body inside the glass instead of the card at z = 0. docs/design/light.md, "Trial: the sand
 * as a 3D body".
 *
 *   SAND_BODY      a compute pass beside the occupancy's: per bulb and per column across the sand's own
 *                  gravity (256 columns), the top of the bed from the bulb's far end (the highest point
 *                  under which a trailing 2-cell window is 70 % sand: a thin trail up a wall is not bed),
 *                  opened (spikes narrower than ~7 cells go: the stream standing on the pile, stray grains),
 *                  smoothed (three 13-column boxes) and moved as a whole to keep the opened bed's volume;
 *                  beside it the bed's least-squares slope and the profile less that slope, made
 *                  symmetric about the axis; written after the occupancy rows
 *   sand3dPatch    the composite's WGSL with the body in it: the camera's way marches the body on each
 *                  stretch of the bore (a height-field march over the column tables: the symmetric profile
 *                  revolved about the vertical through the neck plus the slope, or the table extruded in
 *                  depth when the glass is mid-turn), the body is lit by the room's sun or moon (window,
 *                  self-shadow, the room's soft light) relative to a face toward the eye, so Real sand's
 *                  own colour stays; its grains are made on the body (a 3D Voronoi in the glass's frame, a
 *                  texel of Real sand's picture for each grain's colour, a small light of its own); the
 *                  stream is a round column about the axis below the neck; the card keeps the grains in
 *                  flight elsewhere, shaded as a round thread
 *
 * The occupancy buffer's tail (vec4f, from 2h; h: the layer's rows):
 *   2h + 0   up.x, up.y (the sand's up in the layer's frame), N columns, wRev (1 revolved, 0 extruded)
 *   2h + 1   s0 (the first column's s), ds (cells a column), u0 (where the walk starts), du (cells a step)
 *   2h + 2   bulb 0 (top): the highest surface, steps of the walk, the slope k (revolved H = sym(r) + k s),
 *            the volume offset added to every column
 *   2h + 3   bulb 1 (bottom): the same
 *   2h + 4 + b N + i   column i of bulb b: surface height H, the bed's floor, valid (0 or 1), the symmetric
 *            profile's height (or -1e4)
 * License: GPL-3.0-or-later.
 */

/** Columns a bulb (the workgroup's size: the default limit 256). */
export const SAND3D_N = 256;
/** vec4f slots after the occupancy rows. */
export const sand3dTail = () => 4 + 2 * SAND3D_N;

/** The header the host writes (8 floats at 2h): the sand's up, the table's span and the walk, from the gravity the sand lay under. */
export function sand3dHeader(opts, g, texelsPerCell) {
  const t = ((opts && opts.tiltDeg) || 0) * Math.PI / 180;
  // gravity turned from -y toward +x by tilt: g = (sin t, -cos t); up = -g
  const ux = -Math.sin(t), uy = Math.cos(t);
  const R = g.R + 3, HB = g.HB + 3;
  const S = R * Math.abs(uy) + HB * Math.abs(ux), L = HB * Math.abs(uy) + R * Math.abs(ux);
  const N = SAND3D_N, ds = 2 * S / N, du = 1 / Math.max(texelsPerCell, 0.5);
  let rev = opts && opts.rev !== undefined && opts.rev !== 'auto' ? +opts.rev : null;
  if (rev === null) { const a = Math.abs(uy), x = Math.min(1, Math.max(0, (a - 0.34) / (0.77 - 0.34))); rev = x * x * (3 - 2 * x); }
  return new Float32Array([ux, uy, N, rev, -S, ds, -L, du]);
}

export const SAND_BODY = `
var<workgroup> sbH: array<f32, 256>;
var<workgroup> sbV: array<f32, 256>;
var<workgroup> sbE: array<f32, 256>;

fn sbBase() -> u32 { return 2u * u32(textureDimensions(sandIn).y); }
/** The layer's alpha at a point of its frame (cells), 0 outside it. */
fn sbAlpha(q: vec2f) -> f32 {
  let dims = vec2f(textureDimensions(sandIn));
  let tx = U.sandMap.z + q.x * U.sandMap.x;
  let ty = U.sandMap.w - q.y * U.sandMap.y;
  if (tx < 0.0 || ty < 0.0 || tx >= dims.x || ty >= dims.y) { return 0.0; }
  return textureLoad(sandIn, vec2u(u32(tx), u32(ty)), 0).a;
}

/** A box of 2 R + 1 columns over the valid ones (sbH in, sbE out; the valid ones only, an edge keeps its own). */
fn sbBox(li: u32, R: i32) {
  var sum = 0.0;
  var cnt = 0.0;
  for (var j = -R; j <= R; j++) {
    let i = i32(li) + j;
    if (i >= 0 && i < 256 && sbV[u32(i)] > 0.5) { sum += sbH[u32(i)]; cnt += 1.0; }
  }
  sbE[li] = select(-1e4, sum / max(cnt, 1.0), sbV[li] > 0.5);
}

/** One workgroup a bulb (0 top, 1 bottom), one invocation a column. */
@compute @workgroup_size(256) fn csSandBody(@builtin(workgroup_id) wg: vec3u, @builtin(local_invocation_index) li: u32) {
  let base = sbBase();
  let h0 = occOut[base];
  let h1 = occOut[base + 1u];
  let up = h0.xy;
  let e = vec2f(up.y, -up.x);
  let N = u32(h0.z);
  let b = wg.x;
  let s = h1.x + (f32(li) + 0.5) * h1.y;
  let du = h1.w;
  let steps = u32(ceil(-2.0 * h1.z / du));
  // the walk up the column from the bulb's far end: the top of the first bed, where the bed is and not its highest
  // grain (as Real sand's relief takes it): the last height at which the sand fills WIN cells under it at least
  // FULL; the bed ends where WIN cells go by with (almost) nothing (a sparse trail of grains up a wall, the stream
  // standing on the pile, a grain in flight are not the bed)
  let WIN = 2.0;
  let FULL = 0.7;
  let K = clamp(u32(round(WIN / du)), 1u, 24u);
  var ring: array<f32, 24>;
  for (var k = 0u; k < 24u; k++) { ring[k] = 0.0; }
  var fill = 0.0;
  var start = -1e9;
  var top = -1e9;
  var found = false;
  for (var k = 0u; k < steps; k++) {
    let u = h1.z + f32(k) * du;
    let q = s * e + u * up;
    let inBulb = select((q.y < 0.0), (q.y > 0.0), b == 0u);
    let a = select(0.0, 1.0, inBulb && sbAlpha(q) > 0.35);
    fill += a - ring[k % K];
    ring[k % K] = a;
    if (a > 0.5 && start < -1e8) { start = u; }
    if (start > -1e8 && fill >= FULL * f32(K)) { top = u - (1.0 - FULL) * WIN; }
    if (start > -1e8 && fill < 0.5 && u - start > WIN) {
      if (top > -1e8) { found = true; break; }
      start = -1e9;
    }
  }
  if (!found && top > -1e8) { found = true; }
  let raw = select(-1e4, top, found);
  sbH[li] = raw;
  sbV[li] = select(0.0, 1.0, found && li < N);
  workgroupBarrier();
  // the opening: erosion then dilation over 7 columns, the valid ones only (an edge against no sand keeps its height)
  let W = 3i;
  var mn = 1e9;
  for (var j = -W; j <= W; j++) {
    let i = i32(li) + j;
    if (i >= 0 && i < 256 && sbV[u32(i)] > 0.5) { mn = min(mn, sbH[u32(i)]); }
  }
  sbE[li] = select(-1e4, mn, sbV[li] > 0.5);
  workgroupBarrier();
  var mx = -1e9;
  for (var j = -W; j <= W; j++) {
    let i = i32(li) + j;
    if (i >= 0 && i < 256 && sbV[u32(i)] > 0.5) { mx = max(mx, sbE[u32(i)]); }
  }
  let opened = select(-1e4, min(mx, raw), sbV[li] > 0.5);
  workgroupBarrier();
  sbH[li] = opened;
  workgroupBarrier();
  // smoothed: three boxes of 13 columns (about 10 cells each; together a bell of about 6 cells): a poured heap is
  // smooth at this scale, a cone below and a crater above, not the slice's dimples and grain-high steps
  for (var it = 0; it < 3; it++) {
    sbBox(li, 6);
    workgroupBarrier();
    sbH[li] = sbE[li];
    workgroupBarrier();
  }
  let Hs = sbH[li];
  // thread 0: the bed's slope (a least-squares line through the columns with sand, k s: a bed leaning across the
  // gravity frame, as Real sand leaves it soon after a lean), the highest surface
  if (li == 0u) {
    var n = 0.0;
    var sx = 0.0;
    var sy = 0.0;
    var sxy = 0.0;
    var sxx = 0.0;
    var hi = -1e4;
    for (var i = 0u; i < N; i++) {
      if (sbV[i] < 0.5) { continue; }
      let si = h1.x + (f32(i) + 0.5) * h1.y;
      n += 1.0; sx += si; sy += sbH[i]; sxy += si * sbH[i]; sxx += si * si;
      hi = max(hi, sbH[i]);
    }
    let den = sxx - sx * sx / max(n, 1.0);
    occOut[base + 2u + b] = vec4f(hi, f32(steps), select(0.0, (sxy - sx * sy / max(n, 1.0)) / den, n > 8.0 && den > 1.0), 0.0);
  }
  workgroupBarrier();
  storageBarrier();
  // the revolved body's profile: the bed less its slope, even about the axis (the mean of the column and its
  // mirror, or the one with sand); revolved, plus the slope again (a leaning bed stays a plane, not a bulge)
  let kb = occOut[base + 2u + b].z;
  let mi = N - 1u - min(li, N - 1u);
  let vm = sbV[mi] > 0.5;
  let vs = sbV[li] > 0.5;
  let sm = h1.x + (f32(mi) + 0.5) * h1.y;
  let Dl = Hs - kb * s;
  let Dm = sbH[mi] - kb * sm;
  var Hsym = -1e4;
  if (vs && vm) { Hsym = 0.5 * (Dl + Dm); } else if (vs) { Hsym = Dl; } else if (vm) { Hsym = Dm; }
  sbE[li] = select(0.0, 1.0, vs || vm);
  workgroupBarrier();
  // (the volume: each column's share of sum |s| (smoothed - opened), summed by thread 0 through sbH)
  let dv = select(0.0, abs(s) * (Hs - opened), vs);
  let wv = select(0.0, abs(s), vs);
  workgroupBarrier();
  sbH[li] = dv;
  workgroupBarrier();
  if (li == 0u) {
    var sd = 0.0;
    for (var i = 0u; i < N; i++) { sd += sbH[i]; }
    occOut[base + 2u + b].w = sd;
  }
  workgroupBarrier();
  sbH[li] = wv;
  workgroupBarrier();
  if (li == 0u) {
    var sw = 0.0;
    for (var i = 0u; i < N; i++) { sw += sbH[i]; }
    let r = occOut[base + 2u + b];
    let off = -r.w / max(sw, 1e-3);
    occOut[base + 2u + b] = vec4f(r.x + off, r.y, r.z, off);
  }
  workgroupBarrier();
  storageBarrier();
  let off = occOut[base + 2u + b].w;
  if (li < N) { occOut[base + 4u + b * N + li] = vec4f(select(-1e4, Hs + off, vs), start, select(0.0, 1.0, vs), select(-1e4, Hsym + off, sbE[li] > 0.5)); }
}
`;

/** The body's WGSL in the composite: the tables, the march, the light and the colour. */
const BODY = `
const SAND3D: bool = true;
/** Where the camera's way entered the bore last (its normal, the glass frame): the sand against the glass. */
var<private> sbEntryN: vec3f = vec3f(0.0, 0.0, 1.0);

fn sbBase() -> u32 { return 2u * u32(U.sandSz.z); }
fn sbTurned(p: vec3f) -> vec3f { return select(p, vec3f(-p.x, -p.y, p.z), U.gls2.w > 0.5); }
struct SbFrame { up: vec2f, e: vec2f, N: u32, wRev: f32, s0: f32, ds: f32 };
fn sbFrame() -> SbFrame {
  let h0 = occ[sbBase()];
  let h1 = occ[sbBase() + 1u];
  var f: SbFrame;
  f.up = h0.xy; f.e = vec2f(h0.y, -h0.x); f.N = u32(h0.z); f.wRev = h0.w; f.s0 = h1.x; f.ds = h1.y;
  return f;
}
/** A column's surface at s (cells across the sand's gravity) in bulb b: (H, 1) or (-1e4, 0) where there is no sand. */
fn sbCol(F: SbFrame, b: u32, s: f32) -> vec2f { return sbColOf(F, b, s, false); }
/** The same, of the table (sym: its profile made even about the axis, for the revolved body). */
fn sbColOf(F: SbFrame, b: u32, s: f32, sym: bool) -> vec2f {
  let f = (s - F.s0) / F.ds - 0.5;
  if (f < -0.5 || f > f32(F.N) - 0.5) { return vec2f(-1e4, 0.0); }
  let i0 = u32(clamp(floor(f), 0.0, f32(F.N - 1u)));
  let i1 = min(i0 + 1u, F.N - 1u);
  let t = clamp(f - floor(f), 0.0, 1.0);
  let base = sbBase() + 4u + b * F.N;
  let a4 = occ[base + i0];
  let c4 = occ[base + i1];
  let a = select(a4.xz, vec2f(a4.w, select(0.0, 1.0, a4.w > -1e3)), sym);
  let c = select(c4.xz, vec2f(c4.w, select(0.0, 1.0, c4.w > -1e3)), sym);
  if (a.y > 0.5 && c.y > 0.5) { return vec2f(mix(a.x, c.x, t), 1.0); }
  if (a.y > 0.5 && t < 0.5) { return vec2f(a.x, 1.0); }
  if (c.y > 0.5 && t >= 0.5) { return vec2f(c.x, 1.0); }
  return vec2f(-1e4, 0.0);
}
/**
 * The body's surface over (s, z) in bulb b: revolved about the vertical through the neck (the table's even
 * profile at the radius, plus its fitted slope k s: no lump of one side is carried round), or extruded in depth
 * (mid-turn: the sand lies along the bore, each cut across the glass's axis a level segment of the bore), blended
 * by wRev.
 */
fn sbHeight(F: SbFrame, b: u32, s: f32, z: f32) -> vec2f {
  let ext = sbCol(F, b, s);
  if (F.wRev <= 0.0) { return ext; }
  let r = length(vec2f(s, z));
  let sym = sbColOf(F, b, r, true);
  let rev = vec2f(sym.x + occ[sbBase() + 2u + b].z * s, sym.y);
  if (F.wRev >= 1.0) { return rev; }
  if (rev.y > 0.5 && ext.y > 0.5) { return vec2f(mix(ext.x, rev.x, F.wRev), 1.0); }
  return select(ext, rev, F.wRev >= 0.5);
}
fn sbBulb(q: vec3f) -> u32 { return select(1u, 0u, q.y > 0.0); }
/** How far above the body's surface a point of the layer's frame is (cells along the sand's up): below 0 inside the sand. */
fn sbGap(F: SbFrame, q: vec3f) -> f32 {
  let s = dot(q.xy, F.e);
  let u = dot(q.xy, F.up);
  let H = sbHeight(F, sbBulb(q), s, q.z);
  return select(1e4, u - H.x, H.y > 0.5);
}

struct SbHit { t: f32, wall: bool };
/** The body along a stretch of the bore (glass frame; t in [0, tEnd]): the first point under the surface. */
fn sbMarch(o: vec3f, d: vec3f, tEnd: f32) -> SbHit {
  var res: SbHit;
  res.t = BIG; res.wall = false;
  if (U.sandSz.w < 0.5) { return res; }
  let F = sbFrame();
  let qo = sbTurned(o);
  let qd = sbTurned(d);
  // only where the way is under the highest surface of either bulb
  let top = max(occ[sbBase() + 2u].x, occ[sbBase() + 3u].x) + 0.5;
  let uo = dot(qo.xy, F.up);
  let ud = dot(qd.xy, F.up);
  var t0 = 1e-3;
  var t1 = tEnd;
  if (abs(ud) > 1e-6) {
    let tt = (top - uo) / ud;
    if (ud > 0.0) { t1 = min(t1, tt); } else { t0 = max(t0, tt); }
  } else if (uo > top) { return res; }
  if (t1 <= t0) { return res; }
  var t = t0;
  var prev = t0;
  var g = sbGap(F, qo + t * qd);
  if (g < 0.0) { res.t = t; res.wall = t0 <= 2e-3; return res; }
  for (var i = 0; i < 64; i++) {
    prev = t;
    t = min(t + clamp(0.6 * g, 0.35, 3.0), t1);
    g = sbGap(F, qo + t * qd);
    if (g < 0.0) {
      var a = prev;
      var bb = t;
      for (var k = 0; k < 6; k++) {
        let m = 0.5 * (a + bb);
        if (sbGap(F, qo + m * qd) < 0.0) { bb = m; } else { a = m; }
      }
      res.t = bb;
      return res;
    }
    if (t >= t1) { break; }
  }
  return res;
}

/** The falling stream's radius (cells): a thread a grain or two across, as Real sand's. */
const SB_STREAM_R: f32 = 0.65;
/** The slice's sand on the stream's axis at height u (premultiplied): the most covered of three texels across it. */
fn sbStreamAt(F: SbFrame, u: f32) -> vec4f {
  let dims = vec2f(textureDimensions(sandTex));
  var best = vec4f(0.0);
  for (var k = -1; k <= 1; k++) {
    let p2 = (0.9 * f32(k)) * F.e + u * F.up;
    let tx = U.sandMap.z + p2.x * U.sandMap.x;
    let ty = U.sandMap.w - p2.y * U.sandMap.y;
    if (tx >= 0.0 && ty >= 0.0 && tx < dims.x && ty < dims.y) {
      let px = textureLoad(sandTex, vec2i(i32(tx), i32(ty)), 0);
      if (px.a > best.a) { best = px; }
    }
  }
  return best;
}
/**
 * The stream along a stretch of the bore (glass frame): a thin round column about the sand's vertical through
 * the neck, below the neck and above the lower body, wherever the slice has its grains on that axis (the
 * slice's drips stay drips). BIG where it is not met.
 */
fn sbStream(o: vec3f, d: vec3f, tEnd: f32) -> f32 {
  if (U.sandSz.w < 0.5) { return BIG; }
  let F = sbFrame();
  if (F.wRev < 0.5) { return BIG; }
  let qo = sbTurned(o);
  let qd = sbTurned(d);
  let p0 = vec2f(dot(qo.xy, F.e), qo.z);
  let pd = vec2f(dot(qd.xy, F.e), qd.z);
  let A = dot(pd, pd);
  if (A < 1e-8) { return BIG; }
  let B = dot(p0, pd);
  let C = dot(p0, p0) - SB_STREAM_R * SB_STREAM_R;
  let disc = B * B - A * C;
  if (disc < 0.0) { return BIG; }
  let sq = sqrt(disc);
  for (var k = 0; k < 2; k++) {
    let t = (-B + select(-sq, sq, k == 1)) / A;
    if (t < 1e-3 || t > tEnd) { continue; }
    let q = qo + t * qd;
    let u = dot(q.xy, F.up);
    if (u > -1.0 || sbGap(F, q) < 0.0) { continue; }
    if (sbStreamAt(F, u).a > 0.45) { return t; }
  }
  return BIG;
}

/** The body's normal at a point of the layer's frame (its surface: H's gradient; at the glass: the bore's). */
fn sbNormal(F: SbFrame, q: vec3f) -> vec3f {
  let b = sbBulb(q);
  let s = dot(q.xy, F.e);
  let ep = 0.8;
  let hx0 = sbHeight(F, b, s - ep, q.z);
  let hx1 = sbHeight(F, b, s + ep, q.z);
  let hz0 = sbHeight(F, b, s, q.z - ep);
  let hz1 = sbHeight(F, b, s, q.z + ep);
  let h = sbHeight(F, b, s, q.z);
  var gx = 0.0;
  var gz = 0.0;
  if (hx0.y > 0.5 && hx1.y > 0.5) { gx = (hx1.x - hx0.x) / (2.0 * ep); }
  else if (hx1.y > 0.5 && h.y > 0.5) { gx = (hx1.x - h.x) / ep; }
  else if (hx0.y > 0.5 && h.y > 0.5) { gx = (h.x - hx0.x) / ep; }
  if (hz0.y > 0.5 && hz1.y > 0.5) { gz = (hz1.x - hz0.x) / (2.0 * ep); }
  gx = clamp(gx, -3.0, 3.0);
  gz = clamp(gz, -3.0, 3.0);
  return normalize(vec3f(F.up * 1.0 - F.e * gx, -gz));
}

/** What of the light reaches a point of the body past the body itself (soft): a short march toward the light, inside the bore. */
fn sbSelfShadow(F: SbFrame, q: vec3f, n: vec3f, Lq: vec3f) -> f32 {
  var vis = 1.0;
  let o = q + 0.5 * n;
  for (var k = 1; k <= 8; k++) {
    let t = 0.9 * pow(f32(k), 1.5);
    let p = o + t * Lq;
    if (!lInside(lathe(0u), sbTurned(p))) { break; }
    let g = sbGap(F, p);
    vis = min(vis, sat(0.5 + g / 1.5));
    if (vis <= 0.0) { break; }
  }
  return vis;
}

/** The grains: 0 cells (a 3D Voronoi of jittered points, 27 looked at), 1 beads (a jittered ball a cell, 8 looked at). */
const SB_GRAIN: u32 = 0u;
/** A grain's size (cells): Real sand's grains as they are drawn (about 3.5 texels of the layer's 4.5 a cell). */
const SB_D: f32 = 0.8;

/** A cell's hash: 32 bits (three 10-bit numbers for its point). */
fn sbH3(c: vec3i) -> u32 { return pcg(u32(c.x + 65536) ^ pcg(u32(c.y + 65536) ^ pcg(u32(c.z + 65536) * 747796405u))); }
fn sbJit(h: u32) -> vec3f { return vec3f(f32(h & 1023u), f32((h >> 10u) & 1023u), f32((h >> 20u) & 1023u)) * (1.0 / 1023.0); }

/** The grain a point of the body lies in: its middle (cells), its cell's hash, how near its edge (0 inside, 1 at the gap), the point from its middle (in its radius). */
struct SbGrain { c: vec3f, h: u32, edge: f32, d: vec3f };
fn sbGrainAt(q: vec3f) -> SbGrain {
  let p = q / SB_D;
  var g: SbGrain;
  if (SB_GRAIN == 0u) {
    let ip = vec3i(floor(p));
    var f1 = 1e9;
    var f2 = 1e9;
    var best = vec3f(0.0);
    var bh = 0u;
    for (var dz = -1; dz <= 1; dz++) {
      for (var dy = -1; dy <= 1; dy++) {
        for (var dx = -1; dx <= 1; dx++) {
          let cc = ip + vec3i(dx, dy, dz);
          let h = sbH3(cc);
          let fp = vec3f(cc) + vec3f(0.12) + 0.76 * sbJit(h);
          let dd = dot(p - fp, p - fp);
          if (dd < f1) { f2 = f1; f1 = dd; best = fp; bh = h; } else if (dd < f2) { f2 = dd; }
        }
      }
    }
    g.c = best * SB_D; g.h = bh;
    g.edge = 1.0 - smoothstep(0.02, 0.16, sqrt(f2) - sqrt(f1));
    g.d = (p - best) / 0.6;
  } else {
    let ip = vec3i(floor(p - 0.5));
    var bestR = 1e9;
    var nearR = 1e9;
    var best = vec3f(0.0);
    var bh = 0u;
    var brad = 0.5;
    for (var k = 0; k < 8; k++) {
      let cc = ip + vec3i(k & 1, (k >> 1) & 1, (k >> 2) & 1);
      let h = sbH3(cc);
      let fp = vec3f(cc) + vec3f(0.5) + 0.36 * (sbJit(h) - 0.5);
      let rad = 0.5 + 0.16 * f32((h >> 30u) & 3u) / 3.0;
      let rr = length(p - fp) / rad;
      if (rr < bestR) { bestR = rr; best = fp; bh = h; brad = rad; }
    }
    g.c = best * SB_D; g.h = bh;
    g.edge = smoothstep(0.72, 1.0, bestR);
    g.d = (p - best) / brad;
  }
  return g;
}

/**
 * A grain's own colour (encoded, unpremultiplied): one texel of Real sand's picture: the band there, the palette,
 * the seeds' spread of tones, as Real sand drew them. The texel is taken as far from the glass as the grain is
 * (Real sand's layers lie along the glass: a ring of grains takes the band it is in), up to 2 cells up or down
 * along the glass and 1 to 3.5 cells further in (past the grains Real sand darkens against the glass, and a wide
 * enough spread that a ring of grains does not repeat one patch of the picture as a stripe), on the flank toward
 * the light, and at least 1.6 to 3 cells under that column's surface.
 */
fn sbGrainColour(F: SbFrame, b: u32, g: SbGrain, side: f32) -> vec3f {
  let rev = F.wRev >= 0.5;
  let L = lathe(0u);
  // its distance from the glass (the glass's frame), and a place in the slice as far from the glass, up to
  // 2 cells up or down along it, 1 to 3.5 cells further in (Real sand's layers lie along the glass)
  let cg = sbTurned(g.c);
  let rg = select(abs(cg.x), length(cg.xz), rev);
  let w = max(lRadius(L, lHeight(L, cg.y)) - rg, 0.0);
  let j = sbJit(pcg(g.h ^ 0x9e3779b9u));
  let y2 = cg.y + 4.0 * (j.y - 0.5);
  var sx = select(select(-1.0, 1.0, g.c.x >= 0.0), select(1.0, -1.0, side < 0.0), rev);
  let x2 = max(lRadius(L, lHeight(L, y2)) - w - 1.0 - 2.5 * j.x, 0.3);
  var p2 = sbTurned(vec3f(sx * x2, y2, 0.0)).xy;
  // at least 1.6 to 3 cells under that column's surface (under the crust Real sand lights as a surface)
  let cs = sbCol(F, b, dot(p2, F.e));
  if (cs.y > 0.5) { p2 -= max(dot(p2, F.up) - (cs.x - 1.6 - 1.4 * j.z), 0.0) * F.up; }
  let dims = vec2f(textureDimensions(sandTex));
  var px = vec4f(0.0);
  // (a gap a little deeper; then, where the slice has no sand that far from the glass (a leaning bed), the
  // grain's own place across the gravity, as extruded, and the axis)
  let sgr = dot(g.c.xy, F.e);
  let ugr = dot(g.c.xy, F.up);
  for (var k = 0; k < 4; k++) {
    var pk = p2 - 1.1 * f32(k) * F.up;
    if (k >= 2) {
      let s3 = select(sgr, 0.0, k == 3);
      let c3 = sbCol(F, b, s3);
      pk = s3 * F.e + select(ugr, min(ugr, c3.x - 1.6 - 1.4 * j.z), c3.y > 0.5) * F.up;
    }
    let tx = U.sandMap.z + pk.x * U.sandMap.x;
    let ty = U.sandMap.w - pk.y * U.sandMap.y;
    if (tx >= 0.0 && ty >= 0.0 && tx < dims.x && ty < dims.y) { px = textureLoad(sandTex, vec2i(i32(tx), i32(ty)), 0); }
    if (px.a > 0.8) { break; }
  }
  if (px.a < 0.4) { return vec3f(srgbEncode(vec3<hf>(U.sandCol.rgb))); }
  return clamp(px.rgb / px.a, vec3f(0.0), vec3f(1.0));
}

/** The body at a hit, lit by the set's sun or moon and the room (encoded): Real sand's colour, shaded round, relative to a face toward the eye. */
fn sbShade(gs: GlassSample, ls: u32) -> vec3f {
  let F = sbFrame();
  let q = sbTurned(gs.bodyP);
  var nq: vec3f;
  let stream = gs.bodyWall > 1.5;
  if (stream) {
    // the stream: the column's own normal, round about its axis
    let sx = dot(q.xy, F.e);
    nq = normalize(vec3f(sx * F.e, q.z));
  } else if (gs.bodyWall > 0.5) { nq = sbTurned(gs.bodyN); } else {
    // (a sand surface scatters wide: its slopes are lit a little less steeply than a smooth face)
    nq = normalize(mix(sbNormal(F, q), vec3f(F.up, 0.0), 0.3));
  }
  let ng = sbTurned(nq);
  let nr = normalize(glassToRoomD(ng));
  let pr = glassToRoomP(gs.bodyP);
  let lb = U.lights[ls];
  let Lr = lb.dir.xyz;
  let Lq = sbTurned(roomToGlassD(Lr));
  var vis = 0.0;
  // (a face against the glass takes its light through the glass: the body does not shade it)
  if (dot(nr, Lr) > 0.0) { vis = select(sbSelfShadow(F, q, nq, Lq), 1.0, stream || gs.bodyWall > 0.5); }
  let direct = directLight(pr, nr, ls) * (0.9 * vis);
  let amb = roomIrradiance(pr, nr, ls);
  // the same light on a face toward the eye, through the window's open share, unshadowed
  let nf = normalize(vec3f(0.0, U.cam2.x, 1.0));
  let dF = lb.col.rgb * (lb.dir.w * lb.pen.y * max(dot(nf, Lr), 0.25) * 0.9);
  let aF = roomIrradiance(pr, nf, ls);
  let rel = clamp((direct + amb) / max(dF + aF, vec3f(1e-4)), vec3f(0.12), vec3f(1.6));
  // the grain the point lies in: its colour, and its own small light (a rounded grain lit by the same light,
  // relative to the body's face there; the gaps between grains a little darker)
  let g = sbGrainAt(q);
  var c: vec3f;
  if (stream) {
    let px = sbStreamAt(F, dot(q.xy, F.up));
    c = clamp(px.rgb / max(px.a, 1e-3), vec3f(0.0), vec3f(1.0));
  } else { c = sbGrainColour(F, sbBulb(q), g, dot(Lq.xy, F.e)); }
  let dl = g.d * min(1.0, 1.0 / max(length(g.d), 1e-3));
  let ngr = normalize(nq + 0.85 * dl);
  let gl = (0.5 + 0.5 * max(dot(ngr, Lq), 0.0)) / (0.5 + 0.5 * max(dot(nq, Lq), 0.0));
  let tone = 0.93 + 0.14 * f32((g.h >> 22u) & 255u) / 255.0;
  let fac = clamp(gl, 0.7, 1.35) * mix(1.0, 0.6, g.edge) * tone;
  let lin = srgbDecode(c) * rel * fac;
  return clamp(vec3f(srgbEncode(vec3<hf>(min(lin, vec3f(1.0))))), vec3f(0.0), vec3f(1.0));
}

/** Whether the card's sand at a point is the body's (drawn by the body: its texels within 3 cells of the surface or under it are not drawn flat). */
fn sbCardKeep(cp: vec2f) -> f32 {
  let F = sbFrame();
  let q = sbTurned(vec3f(cp, 0.0));
  let g = sbGap(F, q);
  // (on the stream's axis below the neck the column draws the stream)
  let onAxis = F.wRev >= 0.5 && abs(dot(q.xy, F.e)) < 1.6 && dot(q.xy, F.up) < -1.0;
  return select(smoothstep(2.0, 3.5, g), 0.0, onAxis);
}
/** The stream and grains in flight on the card, shaded as a round thread across their row's width. */
fn sbThread(cp: vec2f, ls: u32) -> f32 {
  let row = sandRow(vec3f(cp, 0.0));
  if (row < 0) { return 1.0; }
  let o = occ[u32(row)];
  if (o.y <= 0.0) { return 1.0; }
  let q = sbTurned(vec3f(cp, 0.0));
  let nx = clamp((q.x - o.x) / max(o.y, 0.6), -0.95, 0.95);
  let nq = vec3f(nx, 0.0, sqrt(1.0 - nx * nx));
  let nr = normalize(glassToRoomD(sbTurned(nq)));
  let L = U.lights[ls].dir.xyz;
  let nf = normalize(vec3f(0.0, U.cam2.x, 1.0));
  return clamp((0.45 + 0.55 * max(dot(nr, L), 0.0)) / (0.45 + 0.55 * max(dot(nf, L), 0.0)), 0.4, 1.4);
}
`;

/** One exact replacement in a WGSL text (a trial's patch must meet the text it was written against). */
function swap(text, from, to) {
  const i = text.indexOf(from);
  if (i < 0 || text.indexOf(from, i + 1) >= 0) throw new Error(`light/sand3d: the composite's text has changed (${JSON.stringify(from.slice(0, 60))} is not there once)`);
  return text.slice(0, i) + to + text.slice(i + from.length);
}

/** The composite's WGSL with the body in it (the card's text otherwise as it is). */
export function sand3dPatch(text) {
  let t = text;
  t = swap(t, '  excess: vec3f,     // the HDR excess (above white), last of all\n',
    '  excess: vec3f,     // the HDR excess (above white), last of all\n  body: f32,         // sand3d: 1 where the camera\'s way met the sand\'s body\n  bodyWall: f32,     // ... 1 where it met it against the glass, 2 the stream\n  bodyP: vec3f,      // ... where (glass frame)\n  bodyN: vec3f,      // ... the bore\'s normal there (glass frame)\n');
  // the body's functions before the trace (they need the glass sample's struct, the room's light and the lathe)
  t = swap(t, '/** Cells a device pixel at the glass (the composite sets it per pixel): how wide a mirror\'s pixel is. */',
    BODY + '\n/** Cells a device pixel at the glass (the composite sets it per pixel): how wide a mirror\'s pixel is. */');
  t = swap(t, '  gs.cov = 0.0; gs.card = 0.0; gs.tIn = 0.0;\n',
    '  gs.cov = 0.0; gs.card = 0.0; gs.tIn = 0.0;\n  gs.body = 0.0; gs.bodyWall = 0.0; gs.bodyP = vec3f(0.0); gs.bodyN = vec3f(0.0, 0.0, 1.0);\n');
  t = swap(t, '    // the card, ahead in the bore (the camera\'s way and red\'s and blue\'s)\n',
    '    // sand3d: the body along this stretch of the bore (the camera\'s own way)\n' +
    '    var sbT = BIG;\n    var sbWall = false;\n    var sbStr = false;\n' +
    '    if (cur.med == 2u && cur.kind == 0u) {\n' +
    '      let mh = sbMarch(cur.p, cur.d, select(span, h.t, h.hit));\n' +
    '      sbT = mh.t; sbWall = mh.wall;\n' +
    '      let st = sbStream(cur.p, cur.d, min(sbT, select(span, h.t, h.hit)));\n' +
    '      if (st < sbT) { sbT = st; sbStr = true; }\n    }\n' +
    '    // the card, ahead in the bore (the camera\'s way and red\'s and blue\'s)\n');
  t = swap(t, 'if (tc > 1e-4 && (!h.hit || tc < h.t)) {', 'if (tc > 1e-4 && (!h.hit || tc < h.t) && tc < sbT) {');
  t = swap(t, '    if (!ended) {\n      if (!h.hit) {',
    '    if (sbT < BIG && !ended) {\n' +
    '      // the body is opaque: the way ends on it (nothing behind it is traced)\n' +
    '      gs.body = 1.0; gs.bodyWall = select(select(0.0, 1.0, sbWall), 2.0, sbStr); gs.bodyP = cur.p + sbT * cur.d; gs.bodyN = sbEntryN;\n' +
    '      if (cur.front) { gs.tCard = cur.w; }\n' +
    '      cur.front = false;\n' +
    '      ended = true;\n    }\n' +
    '    if (!ended) {\n      if (!h.hit) {');
  t = swap(t, 'if (inGlass) { cur.med = select(0u, 2u, toBore); } else { cur.med = 1u; }',
    'if (inGlass) { cur.med = select(0u, 2u, toBore); } else { cur.med = 1u; }\n          if (cur.kind == 0u && cur.med == 2u) { sbEntryN = h.n; }');
  // the composite: the body, then the card's sand that is not the body over it
  t = swap(t, '  if (gs.card > 0.5) {\n    // the sand over it, red, green and blue each from its own way under DISPERSION (one point else)\n    let sr = sandAt(gs.uvR);\n    let sg = sandAt(gs.uvG);\n    let sb = sandAt(gs.uvB);\n',
    '  if (gs.body > 0.5) { e = mix(e, sbShade(gs, ls), U.alpha.y); }\n' +
    '  if (gs.card > 0.5) {\n    // the sand over it, red, green and blue each from its own way under DISPERSION (one point else)\n' +
    '    let keep = sbCardKeep(gs.cardP);\n    let th = sbThread(gs.cardP, ls);\n' +
    '    let sr = sandAt(gs.uvR) * keep * vec4f(th, th, th, 1.0);\n    let sg = sandAt(gs.uvG) * keep * vec4f(th, th, th, 1.0);\n    let sb = sandAt(gs.uvB) * keep * vec4f(th, th, th, 1.0);\n');
  t = swap(t, 'select(0.0, gs.card, glassFirst)', 'select(0.0, max(gs.card, gs.body), glassFirst)');
  return t;
}
