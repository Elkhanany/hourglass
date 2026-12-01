/*
 * Hourglass light engine — the caustics (plan B.3, tier 1; OPTICS CAUSTICS): the light the glass
 * bends or mirrors onto the table and the wall, by photon splatting in slices.
 *
 * The shadow map lets the light through the glass straight (its walls' Fresnel and absorption, the
 * sand). The caustics add only the difference: per photon of a grid across the light (spacing h,
 * jittered in its cell), the straight light as the shadow map has it is taken back where it lands
 * (castThrough, as the raw pass), and the light's true way through the glass is added where it
 * lands: bent by Snell (REFRACT), split at every surface by Schlick into the light that goes on and
 * a reflected path (OUTER: the outer surface; INNER: the walls' insides, the inner wall's reflection
 * included), mirrored whole past the critical angle (TIR, else it ends), dimmed by the glass's tint
 * and the sand's rows (SAND_TINT colours it), stopped by the frame's parts. Where the glass bends
 * nothing, the two cancel to the bit. A photon that misses the glass adds nothing.
 *
 * The landings go into an atlas over the table's top (from its front edge back) and the wall above
 * it (rows going on from the table's), as signed fixed point (i32 atomics, SPLAT_SCALE to a photon of
 * weight 1, bilinear over four texels). The resolve turns a texel's sum into a share of the direct
 * light (sum h^2 / (texel^2 N.L)), blurred by the light's disc as seen from the receiver past the
 * glass (as the shadow's penumbra), and writes the set's caustic texture (rgba16float). Counters
 * after the atlas (in, landed, escaped, absorbed, lost, taken back) let a test hold the energy.
 * License: GPL-3.0-or-later.
 */

/** The atlas's texture: at most this many texels each way (rgba16float; the accumulator three i32 a texel). */
export const CAUSTIC_TEX = 512;
/** Fixed point: a photon of weight 1 adds this much to a texel (bilinear shares rounded each). */
export const SPLAT_SCALE = 16384;
/** The counters' fixed point (a photon's mean weight). */
export const COUNT_SCALE = 512;
export const COUNTERS = Object.freeze(['in', 'landed', 'escaped', 'absorbed', 'lost', 'takenBack']);

const JOB = `
struct CausticJob {
  origin: vec4f,   // the grid's corner on the plane through the glass's centre across the light (room cells); how far toward the light a photon starts
  stepU: vec4f,    // one photon's step across (room vector, h long); photons across
  stepV: vec4f,    // one photon's step up; rows of photons
  light: vec4f,    // toward the light (unit); the light set
  atlas0: vec4f,   // the atlas: x from (cells), texel (cells), width, height used (texels)
  atlas1: vec4f,   // the table's front z, the table's rows, the wall's foot y, slices
  norm: vec4f,     // h^2 (cells^2 a photon), the texture's width (texels), the first slice of this dispatch, -
  glass: vec4f,    // the glass's centre (room), tan of the light's angular radius (with the veil)
};
@group(1) @binding(0) var<uniform> CJ: CausticJob;
const SPLAT_SCALE: f32 = ${SPLAT_SCALE}.0;
const COUNT_SCALE: f32 = ${COUNT_SCALE}.0;
`;

export const CAUSTIC_PHOTON = JOB + `
@group(1) @binding(1) var<storage, read_write> acc: array<atomic<i32>>;
@group(1) @binding(2) var<storage, read> occ: array<vec4f>;

var<workgroup> wCount: array<atomic<i32>, 6>;
var<private> cnt: array<f32, 6>;
/** The optics in use (the frame's: the composite's bits), read once a photon. */
var<private> OPTICS_BITS: u32;
fn crossingP(d: vec3f, n: vec3f, n1: f32, n2: f32) -> Bend { return crossingIf(d, n, n1, n2, (OPTICS_BITS & OPT_REFRACT) != 0u); }

fn meanW(w: vec3f) -> f32 { return (w.x + w.y + w.z) / 3.0; }

/** Where a landing falls in the atlas (texel coordinates, the texel's centre at +0.5), or x < 0 off it. */
fn atlasAt(p: vec3f, kind: u32) -> vec2f {
  if (kind > 1u) { return vec2f(-1.0); }
  let tau = CJ.atlas0.y;
  let s = (p.x - CJ.atlas0.x) / tau;
  var r: f32;
  if (kind == 1u) { r = (CJ.atlas1.x - p.z) / tau; } else { r = CJ.atlas1.y + (p.y - CJ.atlas1.z) / tau; }
  if (s < 0.5 || r < 0.5 || s > CJ.atlas0.z - 0.5 || r > CJ.atlas0.w - 0.5) { return vec2f(-1.0); }
  return vec2f(s, r);
}
/** Add w (signed) at a point of the atlas, bilinear over the four texels about it. */
fn splatAt(a: vec2f, w: vec3f) {
  let f = a - 0.5;
  let i0 = vec2i(floor(f));
  let fr = f - floor(f);
  let tw = i32(CJ.norm.y);
  for (var k = 0; k < 4; k++) {
    let dx = k & 1;
    let dy = k >> 1;
    let wt = select(1.0 - fr.x, fr.x, dx == 1) * select(1.0 - fr.y, fr.y, dy == 1);
    let at = 3 * ((i0.y + dy) * tw + i0.x + dx);
    atomicAdd(&acc[at], i32(round(w.x * wt * SPLAT_SCALE)));
    atomicAdd(&acc[at + 1], i32(round(w.y * wt * SPLAT_SCALE)));
    atomicAdd(&acc[at + 2], i32(round(w.z * wt * SPLAT_SCALE)));
  }
}

/** A photon's path in the glass frame: where, which way, how much, in what (0 outside, 1 the glass, 2 the bore). */
struct PPath { p: vec3f, d: vec3f, w: vec3f, med: u32 };

/** A path leaving the glass (room frame): stopped by a part, gone past the room, or landed on it (in the atlas, or off it). */
fn land(pR: vec3f, dR: vec3f, w: vec3f) {
  let rh = roomHit(pR, dR, 0.0);
  let tEnd = select(1e7, rh.t, rh.hit);
  let ph = partsHit(pR, dR, 0.0, tEnd);
  if (ph.hit) { cnt[3] += meanW(w); return; }
  if (!rh.hit) { cnt[2] += meanW(w); return; }
  let a = atlasAt(rh.p, rh.kind);
  if (a.x < 0.0) { cnt[2] += meanW(w); return; }
  splatAt(a, w);
  cnt[1] += meanW(w);
}

/** The sand along a stretch in the bore (glass frame), marched as castThrough marches it. */
fn sandAlong(p: vec3f, d: vec3f, len: f32) -> vec3f {
  var T = vec3f(1.0);
  let n = u32(clamp(ceil(len / 0.75), 1.0, 64.0));
  let dt = len / f32(n);
  for (var j = 0u; j < n; j++) {
    let pm = p + (f32(j) + 0.5) * dt * d;
    let c = sandCover(pm);
    if (c > 0.0) { T *= sandPass(pm, c, dt); if (meanW(T) < 0.002) { break; } }
  }
  return T;
}

fn photon(gid: u32, slice: u32) {
  let nu = u32(CJ.stepU.w);
  let k = gid / nu;
  let c = gid - k * nu;
  let S = u32(CJ.atlas1.w);
  let v = slice + S * k;
  if (v >= u32(CJ.stepV.w)) { return; }
  let jx = hash2(vec2u(c, v), 71u);
  let jy = hash2(vec2u(c, v), 73u);
  let L = CJ.light.xyz;
  let ls = u32(CJ.light.w);
  let P0 = CJ.origin.xyz + (f32(c) + jx) * CJ.stepU.xyz + (f32(v) + jy) * CJ.stepV.xyz;
  let W = windowLight(P0, ls);
  if (W <= 0.0) { return; }
  let o = P0 + CJ.origin.w * L;
  let d = -L;
  // a photon that never meets the glass goes where the shadow map has it: nothing to add
  let kg = U.gls.w;
  let og = roomToGlassP(o);
  let dg = roomToGlassD(d);
  let bounds = glassBounds(og, dg);
  if (bounds.y <= bounds.x) { return; }
  let LO = lathe(1u);
  let LB = lathe(0u);
  let e0 = latheHit(LO, og, dg, max(bounds.x - 1.0, 0.0), bounds.y + 1.0);
  if (!e0.hit) { return; }
  cnt[0] += W;
  // the straight light, as the shadow map has it: taken back where it lands
  let rh0 = roomHit(o, d, 0.0);
  if (rh0.hit) {
    let st = castThrough(o, d, rh0.t);
    let a0 = atlasAt(rh0.p, rh0.kind);
    if (a0.x >= 0.0 && meanW(st.T) > 0.0) { splatAt(a0, -W * st.T); cnt[5] += W * meanW(st.T); }
  }
  // the true light: its paths through the glass (a small stack of the reflected ones)
  let span = 4.0 * U.geo2.w + 8.0 + CJ.origin.w / kg;
  let ab = U.absorb.xyz;
  var stack: array<PPath, 6>;
  var sp = 1;
  stack[0].p = og; stack[0].d = dg; stack[0].w = vec3f(W); stack[0].med = 0u;
  var guard = 0;
  loop {
    if (sp <= 0 || guard >= 12) { break; }
    guard += 1;
    sp -= 1;
    var s = stack[sp];
    var done = false;
    for (var ev = 0; ev < 16; ev++) {
      if (s.med == 0u) {
        let h = latheHit(LO, s.p, s.d, 1e-3, span);
        let pR = glassToRoomP(s.p);
        let dR = normalize(glassToRoomD(s.d));
        if (!h.hit) { land(pR, dR, s.w); done = true; break; }
        // a part on the way to the glass stops it
        let ph = partsHit(pR, dR, 0.0, h.t * kg);
        if (ph.hit) { cnt[3] += meanW(s.w); done = true; break; }
        let q = s.p + h.t * s.d;
        let b = crossingP(s.d, h.n, 1.0, N_GLASS);
        if ((OPTICS_BITS & OPT_OUTER) != 0u && b.R * meanW(s.w) > 1e-3 && sp < 6) {
          stack[sp].p = q; stack[sp].d = mirror(s.d, h.n); stack[sp].w = s.w * b.R; stack[sp].med = 0u; sp += 1;
        } else { cnt[4] += b.R * meanW(s.w); }
        s.w *= 1.0 - b.R; s.d = b.d; s.p = q; s.med = 1u;
      } else if (s.med == 1u) {
        let hb = latheHit(LB, s.p, s.d, 1e-3, span);
        let ho = latheHit(LO, s.p, s.d, 1e-3, span);
        if (!hb.hit && !ho.hit) { cnt[4] += meanW(s.w); done = true; break; }
        let toBore = hb.hit && (!ho.hit || hb.t <= ho.t);
        var h = ho;
        if (toBore) { h = hb; }
        let q = s.p + h.t * s.d;
        let before = meanW(s.w);
        s.w *= exp(-ab * h.t);
        cnt[3] += before - meanW(s.w);
        let b = crossingP(s.d, h.n, N_GLASS, 1.0);
        if (b.tir) {
          if ((OPTICS_BITS & OPT_TIR) == 0u) { cnt[3] += meanW(s.w); done = true; break; }
          s.p = q; s.d = b.d;
          continue;
        }
        if ((OPTICS_BITS & OPT_INNER) != 0u && b.R * meanW(s.w) > 1e-3 && sp < 6) {
          stack[sp].p = q; stack[sp].d = mirror(s.d, h.n); stack[sp].w = s.w * b.R; stack[sp].med = 1u; sp += 1;
        } else { cnt[4] += b.R * meanW(s.w); }
        s.w *= 1.0 - b.R; s.d = b.d; s.p = q;
        s.med = select(0u, 2u, toBore);
      } else {
        let hx = latheHit(LB, s.p, s.d, 1e-3, span);
        if (!hx.hit) { cnt[4] += meanW(s.w); done = true; break; }
        let before = meanW(s.w);
        s.w *= sandAlong(s.p, s.d, hx.t);
        cnt[3] += before - meanW(s.w);
        let q = s.p + hx.t * s.d;
        let b = crossingP(s.d, hx.n, 1.0, N_GLASS);
        if ((OPTICS_BITS & OPT_INNER) != 0u && b.R * meanW(s.w) > 1e-3 && sp < 6) {
          stack[sp].p = q; stack[sp].d = mirror(s.d, hx.n); stack[sp].w = s.w * b.R; stack[sp].med = 2u; sp += 1;
        } else { cnt[4] += b.R * meanW(s.w); }
        s.w *= 1.0 - b.R; s.d = b.d; s.p = q; s.med = 1u;
      }
    }
    if (!done) { cnt[4] += meanW(s.w); }
  }
  // (paths left on the stack when the guard ran out)
  for (var i = 0; i < sp; i++) { cnt[4] += meanW(stack[i].w); }
}

@compute @workgroup_size(64) fn csPhoton(@builtin(global_invocation_id) gid: vec3u, @builtin(workgroup_id) wg: vec3u, @builtin(local_invocation_index) li: u32) {
  if (li < 6u) { atomicStore(&wCount[li], 0); }
  for (var i = 0; i < 6; i++) { cnt[i] = 0.0; }
  OPTICS_BITS = u32(U.mixT.z);
  workgroupBarrier();
  let slice = u32(CJ.norm.z) + wg.y;
  let perSlice = u32(CJ.stepU.w) * ((u32(CJ.stepV.w) + u32(CJ.atlas1.w) - 1u) / u32(CJ.atlas1.w));
  if (gid.x < perSlice && slice < u32(CJ.atlas1.w)) { photon(gid.x, slice); }
  for (var i = 0; i < 6; i++) { if (cnt[i] != 0.0) { atomicAdd(&wCount[i], i32(round(cnt[i] * COUNT_SCALE))); } }
  workgroupBarrier();
  if (li < 6u) {
    let c = atomicLoad(&wCount[li]);
    if (c != 0) { atomicAdd(&acc[3u * u32(CJ.norm.y) * u32(CJ.norm.y) + li], c); }
  }
}
`;

/** The resolve: the atlas's sums as a share of the direct light, blurred by the light's disc seen past the glass. */
export const CAUSTIC_RESOLVE = JOB + `
@group(1) @binding(1) var<storage, read> accIn: array<i32>;

fn texelShare(i: i32, j: i32, c: f32) -> vec3f {
  let tw = i32(CJ.norm.y);
  let at = 3 * (j * tw + i);
  let s = vec3f(f32(accIn[at]), f32(accIn[at + 1]), f32(accIn[at + 2])) / SPLAT_SCALE;
  let tau = CJ.atlas0.y;
  return s * CJ.norm.x / (tau * tau * max(c, 1e-3));
}

/** The i-th of n points of a disc of radius 1 (Vogel's spiral). */
fn vogelC(i: u32, n: u32) -> vec2f {
  let r = sqrt((f32(i) + 0.5) / f32(n));
  let th = f32(i) * 2.39996323;
  return r * vec2f(cos(th), sin(th));
}

@fragment fn fsCausticResolve(@builtin(position) fc: vec4f) -> @location(0) vec4f {
  let ij = vec2i(fc.xy);
  let Wd = i32(CJ.atlas0.z);
  let Ht = i32(CJ.atlas0.w);
  if (ij.x >= Wd || ij.y >= Ht) { return vec4f(0.0); }
  let tau = CJ.atlas0.y;
  let L = CJ.light.xyz;
  let Rt = i32(CJ.atlas1.y);
  // the texel's point in the room, and its plane's N.L
  var X: vec3f;
  var c: f32;
  let x = CJ.atlas0.x + (f32(ij.x) + 0.5) * tau;
  if (ij.y < Rt) { X = vec3f(x, CJ.atlas1.z, CJ.atlas1.x - (f32(ij.y) + 0.5) * tau); c = L.y; }
  else { X = vec3f(x, CJ.atlas1.z + (f32(ij.y - Rt) + 0.5) * tau, U.room.x); c = L.z; }
  // the light's disc seen from here past the glass: the penumbra's radius in texels
  let dist = max(0.0, dot(CJ.glass.xyz - X, L));
  let rb = clamp(dist * CJ.glass.w / tau, 0.0, 6.0);
  if (rb < 0.5) { return vec4f(texelShare(ij.x, ij.y, c), 1.0); }
  var sum = vec3f(0.0);
  var n = 0.0;
  for (var i = 0u; i < 16u; i++) {
    let q = vec2i(round(vec2f(ij) + rb * vogelC(i, 16u)));
    if (q.x < 0 || q.y < 0 || q.x >= Wd || q.y >= Ht) { continue; }
    let cq = select(L.z, L.y, q.y < Rt);
    sum += texelShare(q.x, q.y, cq);
    n += 1.0;
  }
  return vec4f(sum / max(n, 1.0), 1.0);
}
`;
