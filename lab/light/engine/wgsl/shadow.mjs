/*
 * Hourglass light engine — the shadow map (plan B.3, tier 1): a square map across the light, about
 * the glass, each texel a ray from the light's side through the casters to the room. Made each frame
 * of a move (the sand's part at most twice a second), in three steps:
 *   raw    what the casters let through along each ray (rgb: the glass's walls, Fresnel and
 *          absorption; the sand as a body of revolution per row; the frame's parts, opaque) and
 *          where they block it (alpha: the blocker's distance weighted by how much it blocks)
 *   mips   the raw map halved down to 1 texel (the averages stay what they mean)
 *   soft   the variable penumbra (PCSS): the blockers' distance near each texel, the penumbra
 *          (receiver - blocker) x tan(the light's angular radius, wider under a veil), and the
 *          raw transmission averaged over it: sharp at a contact, wide under a veil
 * The composite reads the soft map at a receiver's point (room.mjs shadowAt).
 * The glass's walls let the light through straight here; what they bend or mirror away (and where
 * it lands) is the caustics' (A2b), which add it back.
 * License: GPL-3.0-or-later.
 */

/**
 * The sand's body and the casters' walk: the shadow map's raw pass, the frame's parts' own shadows
 * (composite) and the caustics' straight light read it. Each pipeline declares occ (the occupancy
 * rows: [0, h) the rows' discs, [h, 2h) their mean colours, linear).
 */
export const SHADOW_CAST = `
const SAND_SIGMA: f32 = 1.5;     // optical depth a cell of sand at full cover
const SAND_FWD: f32 = 0.3;       // SAND_TINT: the share of what the sand blocks that it passes on forward, in its colour

/** The sand's row at a point of the glass frame (-1 none). */
fn sandRow(p: vec3f) -> i32 {
  if (U.sandSz.w < 0.5 || U.sandSz.z < 1.0) { return -1; }
  var q = p;
  if (U.gls2.w > 0.5) { q = vec3f(-p.x, -p.y, p.z); }
  let v = U.sandMap.w - q.y * U.sandMap.y;
  if (v < 0.0 || v >= U.sandSz.z) { return -1; }
  return i32(v);
}
/** The sand's cover at a point of the glass frame: its row's body of revolution (centre, radius, cover). */
fn sandCover(p: vec3f) -> f32 {
  let row = sandRow(p);
  if (row < 0) { return 0.0; }
  let o = occ[u32(row)];
  if (o.y <= 0.0) { return 0.0; }
  var q = p;
  if (U.gls2.w > 0.5) { q = vec3f(-p.x, -p.y, p.z); }
  let dx = q.x - o.x;
  return select(0.0, o.z, dx * dx + q.z * q.z < o.y * o.y);
}
/**
 * What a stretch dt of the sand at cover c lets through: straight, exp(-sigma c dt); under SAND_TINT
 * (the frame's optics bits) a share of what it blocks goes on forward in the row's colour, so a thin
 * stream or a thin layer casts a warm shadow while a bed's stays dark.
 */
fn sandPass(p: vec3f, c: f32, dt: f32) -> vec3f {
  let t = exp(-SAND_SIGMA * c * dt);
  if ((u32(U.mixT.z) & OPT_SAND_TINT) == 0u) { return vec3f(t); }
  let col = occ[u32(U.sandSz.z) + u32(sandRow(p))].rgb;
  return vec3f(t) + (1.0 - t) * SAND_FWD * col;
}

struct Cast { T: vec3f, W: f32 };

fn meanT(t: vec3f) -> f32 { return (t.x + t.y + t.z) / 3.0; }

/**
 * What the casters let through along o + t d (room, unit d) for t in [0, tEnd], and the blocker's
 * distance from o weighted by how much each blocks (W = sum of the drop in mean transmission x t).
 */
fn castThrough(oR: vec3f, dR: vec3f, tEnd: f32) -> Cast {
  var c: Cast;
  c.T = vec3f(1.0); c.W = 0.0;
  let ph = partsHit(oR, dR, 0.0, tEnd);
  let tStop = select(tEnd, ph.t, ph.hit);
  let k = U.gls.w;
  let o = roomToGlassP(oR);
  let d = roomToGlassD(dR);
  let bounds = glassBounds(o, d);
  if (bounds.y > bounds.x) {
    let tMax = min(bounds.y + 1.0, tStop / k);
    let ab = U.absorb.xyz;
    var t = max(bounds.x - 1.0, 0.0);
    var med = 0u;               // 0 outside, 1 in the glass, 2 in the bore
    var before = 1.0;
    for (var i = 0; i < 12; i++) {
      if (meanT(c.T) < 0.002) { break; }
      // the next surface, one latheHit for all: from outside the outer one; in the wall either (the bore first); in the bore the bore
      var h: LHit;
      h.hit = false; h.t = tMax; h.n = vec3f(0.0, 1.0, 0.0);
      var toBore = false;
      let jA = select(0u, 1u, med == 0u);
      let jB = select(1u, 0u, med == 2u);
      for (var j = jA; j <= jB; j++) {
        let hj = latheHit(lathe(j), o, d, t + 1e-3, h.t);
        if (hj.hit) { h = hj; toBore = j == 0u; }
      }
      let tn = select(tMax, h.t, h.hit);
      if (med == 1u) {
        // the glass absorbs along the stretch
        before = meanT(c.T);
        c.T *= exp(-ab * (tn - t));
        c.W += (before - meanT(c.T)) * 0.5 * (t + tn) * k;
      } else if (med == 2u) {
        // the sand along the bore: its rows' bodies of revolution, marched
        let len = tn - t;
        let n = u32(clamp(ceil(len / 0.75), 1.0, 64.0));
        let dt = len / f32(n);
        for (var m = 0u; m < n; m++) {
          let tm = t + (f32(m) + 0.5) * dt;
          let pm = o + tm * d;
          let cov = sandCover(pm);
          if (cov > 0.0) {
            before = meanT(c.T);
            c.T *= sandPass(pm, cov, dt);
            c.W += (before - meanT(c.T)) * tm * k;
            if (meanT(c.T) < 0.002) { break; }
          }
        }
      }
      if (!h.hit) { break; }
      // the surface lets 1 - F through, straight
      before = meanT(c.T);
      c.T *= 1.0 - fresnel(abs(dot(d, h.n)));
      c.W += (before - meanT(c.T)) * tn * k;
      t = tn;
      if (med == 1u) { med = select(0u, 2u, toBore); } else { med = 1u; }
    }
  }
  if (ph.hit) {
    // an opaque part blocks from its silhouette: the middle of its chord along the ray (a sphere's is its
    // centre's plane), not where the ray first meets it, or a near blocker's penumbra comes out too wide
    c.W += meanT(c.T) * 0.5 * (tStop + partExit(oR, dR, ph, tEnd));
    c.T = vec3f(0.0);
  }
  return c;
}

/** Where the ray leaves the part it met at ph (room length). */
fn partExit(oR: vec3f, dR: vec3f, ph: PartHit, tEnd: f32) -> f32 {
  let L = lathe(2u + ph.id);
  let s = select(U.gls.w, 1.0, L.room);
  let h = latheHit(L, select(roomToGlassP(oR), oR, L.room), select(roomToGlassD(dR), dR, L.room), ph.t / s + 1e-3, tEnd / s);
  return select(ph.t, h.t * s, h.hit);
}
`;

/** Where a texel of a set's map starts its ray (room cells), from its uv: on the light's side, beyond every caster. */
export const SHADOW_FRAME = `
fn smFar() -> f32 { return U.geo2.w * U.gls.w + 16.0; }
fn smOrigin(uv: vec2f, ls: u32) -> vec3f {
  let lb = U.lights[ls];
  let a = (uv.x - 0.5) * 2.0 * lb.sm0.w;
  let b = (uv.y - 0.5) * 2.0 * lb.sm0.w;
  return lb.sm0.xyz + a * lb.sm1.xyz + b * lb.sm2.xyz + smFar() * lb.dir.xyz;
}
/** How far along that ray (toward the room) its receiver is. */
fn smReceiver(o: vec3f, ls: u32) -> f32 {
  let rh = roomHit(o, -U.lights[ls].dir.xyz, 0.0);
  return select(4.0 * smFar() + 1e4, rh.t, rh.hit);
}
`;

export const SHADOW_RAW = `
struct ShadowPass { lset: u32, size: f32, lod: f32, levels: f32 };
@group(1) @binding(0) var<uniform> SP: ShadowPass;
@group(1) @binding(1) var<storage, read> occ: array<vec4f>;

@fragment fn fsShadowRaw(@builtin(position) fc: vec4f) -> @location(0) vec4f {
  let ls = SP.lset;
  let uv = fc.xy / SP.size;
  let o = smOrigin(uv, ls);
  let tR = smReceiver(o, ls);
  let c = castThrough(o, -U.lights[ls].dir.xyz, tR);
  return vec4f(c.T, c.W);
}
`;

export const SHADOW_MIP = `
struct ShadowPass { lset: u32, size: f32, lod: f32, levels: f32 };
@group(1) @binding(0) var<uniform> SP: ShadowPass;
@group(1) @binding(1) var above: texture_2d<f32>;

/** One level from the level above: the linear filter at a texel's centre averages the four above it. */
@fragment fn fsShadowMip(@builtin(position) fc: vec4f) -> @location(0) vec4f {
  return textureSampleLevel(above, smp, fc.xy / SP.size, 0.0);
}
`;

export const SHADOW_SOFT = `
struct ShadowPass { lset: u32, size: f32, lod: f32, levels: f32 };
@group(1) @binding(0) var<uniform> SP: ShadowPass;
@group(1) @binding(1) var raw: texture_2d<f32>;

/** The i-th of n points of a disc of radius 1 (Vogel's spiral), turned by a. */
fn vogel(i: u32, n: u32, a: f32) -> vec2f {
  let r = sqrt((f32(i) + 0.5) / f32(n));
  let th = f32(i) * 2.39996323 + a;
  return r * vec2f(cos(th), sin(th));
}

@fragment fn fsShadowSoft(@builtin(position) fc: vec4f) -> @location(0) vec4f {
  let ls = SP.lset;
  let lb = U.lights[ls];
  let size = SP.size;
  let uv = fc.xy / size;
  let o = smOrigin(uv, ls);
  let tR = smReceiver(o, ls);
  let tanA = lb.pen.x;
  let texel = 2.0 * lb.sm0.w / size;
  let top = SP.levels - 1.0;
  let turn = TAU * hash2(vec2u(fc.xy), 91u);
  // the blockers near: as far as the widest penumbra this receiver can have
  let rs = clamp((tR - smFar() + U.geo2.w * U.gls.w) * tanA / texel + 1.5, 1.5, 0.5 * size);
  let lodS = clamp(log2(rs / 3.0), 0.0, top);
  var sD = 0.0;
  var sW = 0.0;
  for (var i = 0u; i < 16u; i++) {
    let s = textureSampleLevel(raw, smp, uv + vogel(i, 16u, turn) * rs / size, lodS);
    sD += 1.0 - (s.r + s.g + s.b) / 3.0;
    sW += s.a;
  }
  if (sD < 1e-3) { return vec4f(1.0); }
  let tB = sW / sD;
  let r = max((tR - tB) * tanA / texel, 0.5);
  // (32 taps over the disc, about 0.3 r apart: read at a level whose texel is a quarter of r, so the level's own
  // box adds little to the disc)
  let lodF = clamp(log2(r / 4.0), 0.0, top);
  var sum = vec3f(0.0);
  for (var i = 0u; i < 32u; i++) {
    sum += textureSampleLevel(raw, smp, uv + vogel(i, 32u, turn) * r / size, lodF).rgb;
  }
  return vec4f(sum / 32.0, 1.0);
}
`;
