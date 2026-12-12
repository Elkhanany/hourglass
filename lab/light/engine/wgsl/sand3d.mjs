/*
 * Hourglass light engine — a trial (lab only, behind quality.sand3d; off, nothing here is compiled): the
 * sand as a 3D body inside the glass instead of the card at z = 0. docs/design/light.md, "Trial: the sand
 * as a 3D body".
 *
 *   SAND_BODY      a compute pass beside the occupancy's: per bulb and per column across the sand's own
 *                  gravity (256 columns), the top of the first run of sand from the bulb's far end, opened
 *                  (spikes narrower than ~5 cells go: the stream standing on the pile, stray grains) and
 *                  smoothed (the slice's ragged grain edge), written after the occupancy rows
 *   sand3dPatch    the composite's WGSL with the body in it: the camera's way marches the body on each
 *                  stretch of the bore (a height-field march over the column tables, revolved about the
 *                  vertical through the neck, or extruded in depth when the glass is mid-turn), the body is
 *                  lit by the room's sun or moon (window, self-shadow, the room's soft light) relative to a
 *                  face toward the eye, so Real sand's own colour, grain and bands (read back from its
 *                  picture at the same height and about the same radius) stay as they are; the card keeps
 *                  what is not the body (the stream, grains in flight), the stream shaded as a round thread
 *
 * The occupancy buffer's tail (vec4f, from 2h; h: the layer's rows):
 *   2h + 0   up.x, up.y (the sand's up in the layer's frame), N columns, wRev (1 revolved, 0 extruded)
 *   2h + 1   s0 (the first column's s), ds (cells a column), u0 (where the walk starts), du (cells a step)
 *   2h + 2   bulb 0 (top): the highest surface, steps of the walk, -, -
 *   2h + 3   bulb 1 (bottom): the same
 *   2h + 4 + b N + i   column i of bulb b: surface height H, the run's floor, valid (0 or 1), the raw top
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
  let GAP = 1.2;
  let MINRUN = 1.0;
  var start = -1e9;
  var last = -1e9;
  var found = false;
  for (var k = 0u; k < steps; k++) {
    let u = h1.z + f32(k) * du;
    let q = s * e + u * up;
    let inBulb = select((q.y < 0.0), (q.y > 0.0), b == 0u);
    let sand = inBulb && sbAlpha(q) > 0.35;
    if (sand) {
      if (start < -1e8) { start = u; }
      last = u;
    } else if (start > -1e8 && u - last > GAP) {
      if (last - start >= MINRUN) { found = true; break; }
      start = -1e9; last = -1e9;
    }
  }
  if (!found && start > -1e8 && last - start >= MINRUN) { found = true; }
  let raw = select(-1e4, last + 0.5 * du, found);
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
  // a box of 9 columns over the valid ones: the slice's ragged grain edge smoothed
  var sum = 0.0;
  var cnt = 0.0;
  for (var j = -4i; j <= 4i; j++) {
    let i = i32(li) + j;
    if (i >= 0 && i < 256 && sbV[u32(i)] > 0.5) { sum += sbH[u32(i)]; cnt += 1.0; }
  }
  let Hs1 = select(-1e4, sum / max(cnt, 1.0), sbV[li] > 0.5);
  workgroupBarrier();
  sbH[li] = Hs1;
  workgroupBarrier();
  // and once more (two boxes: a triangle of 17 columns, about 12 cells: a pile's terraces would revolve into rings)
  sum = 0.0;
  cnt = 0.0;
  for (var j = -4i; j <= 4i; j++) {
    let i = i32(li) + j;
    if (i >= 0 && i < 256 && sbV[u32(i)] > 0.5) { sum += sbH[u32(i)]; cnt += 1.0; }
  }
  let Hs = select(-1e4, sum / max(cnt, 1.0), sbV[li] > 0.5);
  if (li < N) { occOut[base + 4u + b * N + li] = vec4f(Hs, start, sbV[li], raw); }
  workgroupBarrier();
  sbE[li] = select(-1e9, Hs, sbV[li] > 0.5);
  workgroupBarrier();
  if (li == 0u) {
    var top = -1e4;
    for (var i = 0u; i < N; i++) { top = max(top, sbE[i]); }
    occOut[base + 2u + b] = vec4f(top, f32(steps), 0.0, 0.0);
  }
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
fn sbCol(F: SbFrame, b: u32, s: f32) -> vec2f {
  let f = (s - F.s0) / F.ds - 0.5;
  if (f < -0.5 || f > f32(F.N) - 0.5) { return vec2f(-1e4, 0.0); }
  let i0 = u32(clamp(floor(f), 0.0, f32(F.N - 1u)));
  let i1 = min(i0 + 1u, F.N - 1u);
  let t = clamp(f - floor(f), 0.0, 1.0);
  let base = sbBase() + 4u + b * F.N;
  let a = occ[base + i0];
  let c = occ[base + i1];
  if (a.z > 0.5 && c.z > 0.5) { return vec2f(mix(a.x, c.x, t), 1.0); }
  if (a.z > 0.5 && t < 0.5) { return vec2f(a.x, 1.0); }
  if (c.z > 0.5 && t >= 0.5) { return vec2f(c.x, 1.0); }
  return vec2f(-1e4, 0.0);
}
/** The body's surface over (s, z) in bulb b: revolved about the vertical through the neck (its mirror-even part; the odd part extruded), or extruded in depth (mid-turn), blended by wRev. */
fn sbHeight(F: SbFrame, b: u32, s: f32, z: f32) -> vec2f {
  let ext = sbCol(F, b, s);
  if (F.wRev <= 0.0) { return ext; }
  let r = length(vec2f(s, z));
  let a = sbCol(F, b, r);
  let c = sbCol(F, b, -r);
  var sym = vec2f(-1e4, 0.0);
  if (a.y > 0.5 && c.y > 0.5) { sym = vec2f(0.5 * (a.x + c.x), 1.0); }
  else if (a.y > 0.5) { sym = a; }
  else if (c.y > 0.5) { sym = c; }
  let m = sbCol(F, b, -s);
  var odd = 0.0;
  if (ext.y > 0.5 && m.y > 0.5) { odd = 0.5 * (ext.x - m.x); }
  let rev = vec2f(sym.x + odd, sym.y);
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

/** A tile hash for the colour's look-up. */
fn sbHash(i: i32, j: i32, k: u32) -> f32 { return hash2(vec2u(u32(i + 65536), u32(j + 65536)), k); }

/** The slice at (s, u) of the sand's gravity frame (premultiplied; nothing outside the layer). */
fn sbTex(F: SbFrame, s: f32, u: f32) -> vec4f {
  let p2 = s * F.e + u * F.up;
  let uv = vec2f((U.sandMap.z + p2.x * U.sandMap.x) / U.sandSz.x, (U.sandMap.w - p2.y * U.sandMap.y) / U.sandSz.y);
  if (any(uv < vec2f(0.0)) || any(uv > vec2f(1.0))) { return vec4f(0.0); }
  return textureSampleLevel(sandTex, smp, uv, 0.0);
}
/** The height to read a column's sand at: u, or d under its own surface where u is above that (d >= 0.3). */
fn sbUnder(F: SbFrame, b: u32, s: f32, u: f32, d: f32) -> f32 {
  let c = sbCol(F, b, s);
  return select(u, min(u, c.x - max(d, 0.3)), c.y > 0.5);
}
/**
 * The slice's colour about (s, u), across 11 cells inward from s at that height (a premultiplied sum: rgb / a
 * is the mean colour): its bands, not its grains (a narrower mean keeps enough grain to streak round the body).
 */
fn sbBand(F: SbFrame, b: u32, s: f32, u: f32, d: f32) -> vec4f {
  var sum = vec4f(0.0);
  let dir = select(1.0, -1.0, s > 0.0);
  for (var k = 0; k < 8; k++) {
    let sk = s + dir * 1.6 * f32(k);
    sum += sbTex(F, sk, sbUnder(F, b, sk, u, d));
  }
  return sum;
}

/**
 * One tile's grain for a body point: the slice's texel the tile maps the point to, less the slice's band
 * there (rgb: the grain's high-pass; a: 1 when the slice had sand there). On the glass-side face a tile is W
 * cells of arc (oa: the point's place in it) on ring rq: it reads the slice near that ring (its band) at the
 * point's own height (continuous in height, no seam across). On the sand's surface a tile is W x W cells of
 * the level plane about tc (oa, ov: the point's offset from it): it reads the slice's crust about the point's
 * radius (the offset's radial part along it, the part round down into it). The tile's hashes (ja, jv) move its source, so that no two neighbours repeat.
 */
fn sbTile(F: SbFrame, b: u32, sg: f32, rq: f32, rad: f32, u: f32, hh: vec2f, top: bool, ja: i32, jv: i32, oa: f32, ov: f32, tc: vec2f) -> vec4f {
  let W = 5.0;
  var st: f32;
  var ut: f32;
  var cs: vec2f;
  if (top) {
    // (along the surface: the radius, less half the drop below the bulb's top, so that a steep lip against the
    // glass reads down the crust too, not one texel all the way up)
    let hb = occ[sbBase() + 2u + b].x;
    // (the tile's own frame: its radial way and the way round, at its middle tc; the point's offset (oa, ov)
    // from it read along the slice's radius and down into its crust, one cell a cell: no grain drawn out)
    let rc = select(abs(tc.x), length(tc), F.wRev >= 0.5);
    let dr = select(vec2f(select(-1.0, 1.0, tc.x >= 0.0), 0.0), tc / max(rc, 1e-3), F.wRev >= 0.5 && rc > 1e-3);
    let pr = dot(vec2f(oa, ov), dr);
    let pt = dot(vec2f(oa, ov), vec2f(-dr.y, dr.x));
    let sig = max(rc + pr - 0.5 * max(hb - u, 0.0), 0.0);
    st = sg * max(sig - 1.5 * W * sbHash(ja, jv, 3u), 0.0);
    cs = sbCol(F, b, st);
    ut = select(u, cs.x, cs.y > 0.5) - 0.4 - 0.6 * (pt + 0.72 * W) - W * 0.4 * sbHash(ja, jv, 5u);
  } else {
    st = sg * max(rq - W * (1.0 + sbHash(ja, jv, 3u)) + oa, 0.0);
    cs = sbCol(F, b, st);
    ut = u + W * 1.6 * (sbHash(ja, jv, 5u) - 0.5);
    // (the same depth under the surface in the tile's column as the point has under the body's)
    if (cs.y > 0.5) { ut = min(ut + select(0.0, min(0.0, cs.x - hh.x), hh.y > 0.5), cs.x - 0.3); }
  }
  var px = vec4f(0.0);
  for (var k = 0; k < 3; k++) {
    px = sbTex(F, st, ut - f32(k) * 1.4);
    if (px.a > 0.6) { break; }
  }
  if (px.a < 0.3) { return vec4f(0.0); }
  let b1 = sbBand(F, b, st, ut, select(0.0, cs.x - ut, cs.y > 0.5));
  if (b1.a < 2.0) { return vec4f(0.0); }
  return vec4f(px.rgb / px.a - b1.rgb / b1.a, 1.0);
}

/** A lattice of tiles W wide, shifted by sh: the tile's index, the point's place in it, the tent weight (1 at the tile's middle, 0 at its edge). */
fn sbLat(x: f32, sh: f32, W: f32) -> vec3f {
  let j = floor((x + sh) / W);
  let o = x + sh - j * W;
  return vec3f(j, o, 1.0 - abs(2.0 * o / W - 1.0));
}

/**
 * Real sand's own colour for a body point (encoded, unpremultiplied). Revolved, the slice's point for a body
 * point is (r, u) (the same height, the same radius): that is where its band is (band(r, u)); its grain is
 * the slice's own grain read through tiles (sbTile), so that no grain is drawn out round the body: on the
 * glass-side face tiles of arc, two lattices half a tile apart and two rings half a ring apart; on the sand's
 * surface square tiles of the level plane, two lattices each way (no crowding at the axis). The four are
 * blended with weights that keep the grain's contrast (sum w d / sqrt(sum w^2)): no tile's edge shows.
 * Extruded (mid-turn), the same with the depth for the arc and |s| for r. One side of the slice for the whole
 * body: the side that faces the light (Real sand's relief light shades the slice's two flanks apart; the
 * body's round shading is the room's).
 */
fn sbColour(F: SbFrame, q: vec3f, side: f32, top: bool) -> vec3f {
  let b = sbBulb(q);
  let s = dot(q.xy, F.e);
  let u = dot(q.xy, F.up);
  let W = 5.0;
  let rev = F.wRev >= 0.5;
  let rad = select(abs(s), length(vec2f(s, q.z)), rev);
  var sg = select(select(-1.0, 1.0, s >= 0.0), select(1.0, -1.0, side < 0.0), rev);
  if (rev && sbCol(F, b, sg * rad).y < 0.5) { sg = -sg; }
  let hh = sbHeight(F, b, s, q.z);
  var sum = vec3f(0.0);
  var wsum = 0.0;
  var w2 = 0.0;
  for (var i = 0; i < 2; i++) {
    let shi = f32(i) * 0.5 * W;
    // the first axis: the level plane's s (surface), or the ring (face, revolved; extruded, one ring)
    var rq = rad;
    var A: vec3f;
    if (top) { A = sbLat(s, shi, W); }
    else {
      let L = sbLat(rad, shi, W);
      rq = (L.x + 0.5) * W - shi;
      A = vec3f(rq, 0.0, select(select(0.0, 1.0, i == 0), L.z, rev));
    }
    if (A.z <= 0.0) { continue; }
    for (var k = 0; k < 2; k++) {
      let shk = f32(k) * 0.5 * W;
      // the second axis: the level plane's depth (surface), or the arc on ring rq (face)
      let arc = select(select(q.z, rq * atan2(q.z, s), rev), q.z, top);
      let B = sbLat(arc, shk, W);
      let w = A.z * B.z;
      if (w <= 0.001) { continue; }
      var d: vec4f;
      if (top) {
        let tc = vec2f((A.x + 0.5) * W - shi, (B.x + 0.5) * W - shk);
        d = sbTile(F, b, sg, rq, rad, u, hh, true, i32(A.x), i32(B.x), s - tc.x, q.z - tc.y, tc);
      }
      else { d = sbTile(F, b, sg, rq, rad, u, hh, false, i32(B.x), i32(rq), B.y, 0.0, vec2f(0.0)); }
      if (d.a > 0.5) { sum += w * d.rgb; wsum += w; w2 += w * w; }
    }
  }
  let b0 = sbBand(F, b, sg * rad, u, select(0.0, hh.x - u, hh.y > 0.5));
  var c: vec3f;
  if (b0.a > 2.0) { c = b0.rgb / b0.a; }
  else { c = vec3f(srgbEncode(vec3<hf>(U.sandCol.rgb))); }
  if (wsum > 0.0) { c += sum / sqrt(max(w2, 1e-6)); }
  return clamp(c, vec3f(0.0), vec3f(1.0));
}

/** The body at a hit, lit by the set's sun or moon and the room (encoded): Real sand's colour, shaded round, relative to a face toward the eye. */
fn sbShade(gs: GlassSample, ls: u32) -> vec3f {
  let F = sbFrame();
  let q = sbTurned(gs.bodyP);
  var nq: vec3f;
  if (gs.bodyWall > 0.5) { nq = sbTurned(gs.bodyN); } else { nq = sbNormal(F, q); }
  let ng = sbTurned(nq);
  let nr = normalize(glassToRoomD(ng));
  let pr = glassToRoomP(gs.bodyP);
  let lb = U.lights[ls];
  let Lr = lb.dir.xyz;
  let Lq = sbTurned(roomToGlassD(Lr));
  var vis = 0.0;
  if (dot(nr, Lr) > 0.0) { vis = sbSelfShadow(F, q, nq, Lq); }
  let direct = directLight(pr, nr, ls) * (0.9 * vis);
  let amb = roomIrradiance(pr, nr, ls);
  // the same light on a face toward the eye, through the window's open share, unshadowed
  let nf = normalize(vec3f(0.0, U.cam2.x, 1.0));
  let dF = lb.col.rgb * (lb.dir.w * lb.pen.y * max(dot(nf, Lr), 0.25) * 0.9);
  let aF = roomIrradiance(pr, nf, ls);
  let rel = clamp((direct + amb) / max(dF + aF, vec3f(1e-4)), vec3f(0.12), vec3f(1.6));
  let c = sbColour(F, q, dot(Lq.xy, F.e), gs.bodyWall < 0.5);
  let lin = srgbDecode(c) * rel;
  return clamp(vec3f(srgbEncode(vec3<hf>(min(lin, vec3f(1.0))))), vec3f(0.0), vec3f(1.0));
}

/** Whether the card's sand at a point is the body's (drawn by the body: its texels within 3 cells of the surface or under it are not drawn flat). */
fn sbCardKeep(cp: vec2f) -> f32 {
  let F = sbFrame();
  let g = sbGap(F, sbTurned(vec3f(cp, 0.0)));
  return smoothstep(2.0, 3.5, g);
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
    '  excess: vec3f,     // the HDR excess (above white), last of all\n  body: f32,         // sand3d: 1 where the camera\'s way met the sand\'s body\n  bodyWall: f32,     // ... where it met it against the glass\n  bodyP: vec3f,      // ... where (glass frame)\n  bodyN: vec3f,      // ... the bore\'s normal there (glass frame)\n');
  // the body's functions before the trace (they need the glass sample's struct, the room's light and the lathe)
  t = swap(t, '/** Cells a device pixel at the glass (the composite sets it per pixel): how wide a mirror\'s pixel is. */',
    BODY + '\n/** Cells a device pixel at the glass (the composite sets it per pixel): how wide a mirror\'s pixel is. */');
  t = swap(t, '  gs.cov = 0.0; gs.card = 0.0; gs.tIn = 0.0;\n',
    '  gs.cov = 0.0; gs.card = 0.0; gs.tIn = 0.0;\n  gs.body = 0.0; gs.bodyWall = 0.0; gs.bodyP = vec3f(0.0); gs.bodyN = vec3f(0.0, 0.0, 1.0);\n');
  t = swap(t, '    // the card, ahead in the bore (the camera\'s way and red\'s and blue\'s)\n',
    '    // sand3d: the body along this stretch of the bore (the camera\'s own way)\n' +
    '    var sbT = BIG;\n    var sbWall = false;\n' +
    '    if (cur.med == 2u && cur.kind == 0u) {\n' +
    '      let mh = sbMarch(cur.p, cur.d, select(span, h.t, h.hit));\n' +
    '      sbT = mh.t; sbWall = mh.wall;\n    }\n' +
    '    // the card, ahead in the bore (the camera\'s way and red\'s and blue\'s)\n');
  t = swap(t, 'if (tc > 1e-4 && (!h.hit || tc < h.t)) {', 'if (tc > 1e-4 && (!h.hit || tc < h.t) && tc < sbT) {');
  t = swap(t, '    if (!ended) {\n      if (!h.hit) {',
    '    if (sbT < BIG && !ended) {\n' +
    '      // the body is opaque: the way ends on it (nothing behind it is traced)\n' +
    '      gs.body = 1.0; gs.bodyWall = select(0.0, 1.0, sbWall); gs.bodyP = cur.p + sbT * cur.d; gs.bodyN = sbEntryN;\n' +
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
