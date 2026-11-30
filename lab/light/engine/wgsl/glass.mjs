/*
 * Hourglass light engine — the glass as the composite sees it (plan B.2, "The sand through the
 * glass"): per pixel a GlassSample, fixed now with step 3's whole set of terms so that later steps
 * add terms, not passes. This is the core's traceGlass: the walls straight through, each surface's
 * Fresnel transmission and the glass's absorption along its path, the sand's card met inside the
 * bore; no bending, no reflection (those are A2b's, by OPTICS bit: REFRACT, OUTER, INNER, TIR,
 * DISPERSION, EXCESS). The frame's parts are found here too (the nearest along a ray, in depth).
 * License: GPL-3.0-or-later.
 */

export const GLASS = `
override OPTICS: u32 = 0u;

/** What a pixel's ray meets in the glass (the core fills cov, card, uv*, tCard, bP, bD, tBehind). */
struct GlassSample {
  cov: f32,          // 1 where the ray meets the glass (its outer surface), else 0
  tIn: f32,          // where it meets it (the ray's room length), to set it in depth with the frame's parts
  card: f32,         // 1 where it meets the sand's card (z = 0 of the glass) inside the bore
  uvR: vec2f,        // the sand layer's uv for red, green and blue (one point but under DISPERSION)
  uvG: vec2f,
  uvB: vec2f,
  cardP: vec2f,      // the card's point (glass frame, cells), for the cracks
  tCard: vec3f,      // what the walls in front of the card let through (Fresnel, absorption)
  bP: vec3f,         // where the ray leaves the glass behind (room frame) ...
  bD: vec3f,         // ... and which way it goes on (room frame, a unit vector)
  tBehind: vec3f,    // what the walls behind the card let through (no card: all the walls on the way)
  reflFront: vec3f,  // light the glass reflects in front of the sand (linear): outer, inner, TIR bands
  reflBack: vec3f,   // light it reflects behind the sand: the far wall's inner reflection
  excess: vec3f,     // the HDR excess (above white), last of all
};

/** The glass's bounding sphere along a ray (glass frame, unit d): [t0, t1], t1 < t0 when it is missed. */
fn glassBounds(o: vec3f, d: vec3f) -> vec2f {
  let R = U.geo2.w;
  let b = dot(o, d);
  let c = dot(o, o) - R * R;
  let disc = b * b - c;
  if (disc < 0.0) { return vec2f(1.0, -1.0); }
  let s = sqrt(disc);
  return vec2f(max(-b - s, 0.0), -b + s);
}

/** The sand layer's uv for a point of the card (glass frame, cells), turned by a half turn when the layer is (sandTurned). */
fn sandUV(xy: vec2f) -> vec2f {
  var p = xy;
  if (U.gls2.w > 0.5) { p = -p; }
  return vec2f((U.sandMap.z + p.x * U.sandMap.x) / U.sandSz.x, (U.sandMap.w - p.y * U.sandMap.y) / U.sandSz.y);
}

struct PartHit { t: f32, n: vec3f, id: u32, hit: bool };

/**
 * The nearest of the frame's parts along a ray in the room (t in (tA, tB), room lengths): the parts
 * that turn with the glass are met in the glass frame, the ring (a room part) in the room. n: the
 * outward normal in the room frame.
 */
fn partsHit(oR: vec3f, dR: vec3f, tA: f32, tB: f32) -> PartHit {
  var best: PartHit;
  best.hit = false; best.t = tB; best.id = 0u; best.n = vec3f(0.0, 1.0, 0.0);
  let nParts = u32(U.geo2.z);
  if (nParts == 0u) { return best; }
  let k = U.gls.w;
  let og = roomToGlassP(oR);
  let dg = roomToGlassD(dR);
  for (var i = 0u; i < nParts; i++) {
    let L = lathe(2u + i);
    if (L.room) {
      let h = latheHit(L, oR, dR, tA, best.t);
      if (h.hit && h.t < best.t) { best.t = h.t; best.n = h.n; best.id = i; best.hit = true; }
    } else {
      let h = latheHit(L, og, dg, tA / k, best.t / k);
      if (h.hit && h.t * k < best.t) { best.t = h.t * k; best.n = glassToRoomD(h.n); best.id = i; best.hit = true; }
    }
  }
  return best;
}

/**
 * The core's walk through the glass along a ray from the room (oR, dR: unit), from tA (room
 * length): the outer surface, then the bore or the outer again, each crossing letting through
 * 1 - F of the light, each stretch in the glass absorbing as the glass's tint says; the card met
 * in the bore. A ray that never meets the outer surface has cov 0.
 */
fn traceGlass(oR: vec3f, dR: vec3f, tA: f32, ls: u32) -> GlassSample {
  var gs: GlassSample;
  gs.cov = 0.0; gs.card = 0.0;
  gs.tCard = vec3f(1.0); gs.tBehind = vec3f(1.0);
  gs.reflFront = vec3f(0.0); gs.reflBack = vec3f(0.0); gs.excess = vec3f(0.0);
  gs.bP = oR; gs.bD = dR;
  let k = U.gls.w;
  let o = roomToGlassP(oR);
  let d = roomToGlassD(dR);
  let bounds = glassBounds(o, d);
  if (bounds.y <= bounds.x) { return gs; }
  let LO = lathe(1u);
  let LB = lathe(0u);
  let tEnd = bounds.y + 1.0;
  let e = latheHit(LO, o, d, max(tA / k, bounds.x - 1.0), tEnd);
  if (!e.hit) { return gs; }
  gs.cov = 1.0;
  gs.tIn = e.t * k;
  var T = vec3f(1.0 - fresnel(abs(dot(d, e.n))));
  var t = e.t;
  var inside = 1u;               // 1 in the glass, 2 in the bore, 0 out of it
  let ab = U.absorb.xyz;
  let dl = 1e-3;
  for (var i = 0; i < 8; i++) {
    if (inside == 1u) {
      let hb = latheHit(LB, o, d, t + dl, tEnd);
      let ho = latheHit(LO, o, d, t + dl, tEnd);
      if (hb.hit && (!ho.hit || hb.t <= ho.t)) {
        T *= exp(-ab * (hb.t - t)) * (1.0 - fresnel(abs(dot(d, hb.n))));
        t = hb.t; inside = 2u;
      } else if (ho.hit) {
        T *= exp(-ab * (ho.t - t)) * (1.0 - fresnel(abs(dot(d, ho.n))));
        t = ho.t; inside = 0u;
      } else { break; }
    } else if (inside == 2u) {
      let hx = latheHit(LB, o, d, t + dl, tEnd);
      let tx = select(tEnd, hx.t, hx.hit);
      if (gs.card < 0.5 && abs(d.z) > 1e-6) {
        let tc = -o.z / d.z;
        if (tc > t && tc < tx) {
          let c = o + tc * d;
          gs.card = 1.0; gs.cardP = c.xy;
          let uv = sandUV(c.xy);
          gs.uvR = uv; gs.uvG = uv; gs.uvB = uv;
          gs.tCard = T;
          T = vec3f(1.0);
        }
      }
      if (!hx.hit) { break; }
      T *= 1.0 - fresnel(abs(dot(d, hx.n)));
      t = hx.t; inside = 1u;
    } else {
      // out of the glass: does the ray come back in (past a waist)?
      let hi = latheHit(LO, o, d, t + dl, tEnd);
      if (!hi.hit) { break; }
      T *= 1.0 - fresnel(abs(dot(d, hi.n)));
      t = hi.t; inside = 1u;
    }
  }
  gs.tBehind = T;
  gs.bP = glassToRoomP(o + t * d);
  gs.bD = dR;
  return gs;
}
`;
