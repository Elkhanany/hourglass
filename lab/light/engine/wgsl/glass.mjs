/*
 * Hourglass light engine — the glass as the composite sees it (plan B.2, "The sand through the
 * glass"): per pixel a GlassSample, fixed with step 3's whole set of terms so that later steps add
 * terms, not passes. traceGlass follows a camera ray through the outer surface, the wall, the bore
 * and the sand's card at z = 0, and out through the far wall, each optic by its OPTICS bit:
 *   REFRACT     Snell at every surface (n 1.5): the sand and the room bent through the walls
 *   OUTER       the outer surface's reflection (Schlick), at its first meeting and past a waist
 *   INNER       the near wall's inner reflection (in front of the sand) and the far wall's inside
 *               (behind it), each traced out through the glass to what it sees
 *   TIR         rays mirrored whole inside the wall followed out to what they see: the bright bands
 *               along the edges (without it they end dark)
 *   DISPERSION  red's and blue's own way through the near wall to the card (n 1.5 -+ 0.004)
 * Without REFRACT the walls let light through straight (the core's model; the shadow map's too),
 * each surface letting through 1 - R. The window is analytic in every reflection (room.mjs
 * missRadiance); the frame's parts are found here too (the nearest along a ray, in depth).
 * License: GPL-3.0-or-later.
 */

/** The glass's pieces every pass may need: the sample's terms, its bounds, the card's mapping, the frame's parts. */
export const GLASS = `
override OPTICS: u32 = 0u;

/** What a pixel's ray meets in the glass. */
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

/** A frame's part met along a ray: where (room length), its normal (room frame), which part, the point in the part's own frame and its axis there, its grain style. */
struct PartHit { t: f32, n: vec3f, id: u32, hit: bool, pl: vec3f, axis: vec2f, style: f32 };

/**
 * The nearest of the frame's parts along a ray in the room (t in (tA, tB), room lengths): the parts
 * that turn with the glass are met in the glass frame, the ring (a room part) in the room. n: the
 * outward normal in the room frame.
 */
fn partsHit(oR: vec3f, dR: vec3f, tA: f32, tB: f32) -> PartHit {
  var best: PartHit;
  best.hit = false; best.t = tB; best.id = 0u; best.n = vec3f(0.0, 1.0, 0.0);
  best.pl = vec3f(0.0); best.axis = vec2f(0.0); best.style = 0.0;
  let nParts = u32(U.geo2.z);
  if (nParts == 0u) { return best; }
  let k = U.gls.w;
  let og = roomToGlassP(oR);
  let dg = roomToGlassD(dR);
  for (var i = 0u; i < nParts; i++) {
    let L = lathe(2u + i);
    if (L.room) {
      let h = latheHit(L, oR, dR, tA, best.t);
      if (h.hit && h.t < best.t) { best.t = h.t; best.n = h.n; best.id = i; best.hit = true; best.pl = oR + h.t * dR; best.axis = vec2f(L.ax, L.az); best.style = L.style; }
    } else {
      let h = latheHit(L, og, dg, tA / k, best.t / k);
      if (h.hit && h.t * k < best.t) {
        best.t = h.t * k; best.n = glassToRoomD(h.n); best.id = i; best.hit = true;
        best.pl = og + h.t * dg; best.axis = vec2f(L.ax, L.az); best.style = L.style;
      }
    }
  }
  return best;
}
`;

/** The camera ray's whole way through the glass (the composite only: it reads the room's light, room.mjs envRadiance). */
export const GLASS_TRACE = `
/** Cells a device pixel at the glass (the composite sets it per pixel): how wide a mirror's pixel is. */
var<private> pxCells: f32 = 0.25;

/** The width (rad) of a mirror's lobe at a point of the glass rho from its axis: the spread of the normals under one pixel, reflected (twice the pixel over the curvature's radius). */
fn mirrorLobe(rho: f32) -> f32 { return max(2.0 * pxCells / max(rho, 4.0), 5e-4); }

/** What a ray leaving the glass (glass frame p, d) sees, as a reflection sees it. */
fn seenFrom(p: vec3f, d: vec3f, ls: u32) -> vec3f {
  return envRadiance(glassToRoomP(p), normalize(glassToRoomD(d)), mirrorLobe(length(p.xz)), ls);
}

fn maxc(v: vec3f) -> f32 { return max(v.x, max(v.y, v.z)); }

/** A surface crossed under the composite's optics: bent (REFRACT) or straight (common.mjs crossingIf). */
fn crossing(d: vec3f, n: vec3f, n1: f32, n2: f32) -> Bend { return crossingIf(d, n, n1, n2, (OPTICS & OPT_REFRACT) != 0u); }

/** INNER, in front: a ray mirrored inside the wall off the bore (p, d: glass frame), out through the outer surface (unless mirrored again) to what it sees, times what the way lets through. */
fn wallReflection(p: vec3f, d: vec3f, span: f32, ls: u32) -> vec3f {
  let ho = latheHit(lathe(1u), p, d, 1e-3, span);
  if (!ho.hit) { return vec3f(0.0); }
  let b = crossing(d, ho.n, N_GLASS, 1.0);
  if (b.tir) { return vec3f(0.0); }
  return exp(-U.absorb.xyz * ho.t) * (1.0 - b.R) * seenFrom(p + ho.t * d, b.d, ls);
}

/** INNER, behind: a ray mirrored off the far wall's inside (p, d: glass frame, in the bore): across the bore, in and out through the near wall, to what it sees. */
fn boreReflection(p: vec3f, d: vec3f, span: f32, ls: u32) -> vec3f {
  let h1 = latheHit(lathe(0u), p, d, 1e-3, span);
  if (!h1.hit) { return vec3f(0.0); }
  let b1 = crossing(d, h1.n, 1.0, N_GLASS);
  let q1 = p + h1.t * d;
  let h2 = latheHit(lathe(1u), q1, b1.d, 1e-3, span);
  if (!h2.hit) { return vec3f(0.0); }
  let b2 = crossing(b1.d, h2.n, N_GLASS, 1.0);
  if (b2.tir) { return vec3f(0.0); }
  return (1.0 - b1.R) * (1.0 - b2.R) * exp(-U.absorb.xyz * h2.t) * seenFrom(q1 + h2.t * b1.d, b2.d, ls);
}

/** DISPERSION: the card's uv for another index nc, along the near wall's way (entering at pIn, normal nIn, the ray d0): x < 0 when that way does not reach the card. */
fn cardFor(pIn: vec3f, nIn: vec3f, d0: vec3f, nc: f32, span: f32) -> vec3f {
  let b1 = bend(d0, nIn, 1.0, nc);
  let h = latheHit(lathe(0u), pIn, b1.d, 1e-3, span);
  if (!h.hit) { return vec3f(-1.0); }
  let q = pIn + h.t * b1.d;
  let b2 = bend(b1.d, h.n, nc, 1.0);
  if (b2.tir || abs(b2.d.z) < 1e-6) { return vec3f(-1.0); }
  let tc = -q.z / b2.d.z;
  if (tc <= 0.0) { return vec3f(-1.0); }
  return vec3f(sandUV((q + tc * b2.d).xy), 1.0);
}

/**
 * The camera ray's way through the glass (oR, dR: room, unit; from tA, room length): through the
 * outer surface, the wall, the bore with the card at z = 0, the far wall and out, every surface
 * splitting the light by Schlick's R (bent by Snell under REFRACT, mirrored whole past the critical
 * angle), every stretch of glass absorbing as its tint says. Reflections are traced to what they
 * see: in front of the card into reflFront, behind it into reflBack. A ray that never meets the
 * outer surface has cov 0; one that ends inside the wall (mirrored, without TIR) lets nothing through.
 */
fn traceGlass(oR: vec3f, dR: vec3f, tA: f32, ls: u32) -> GlassSample {
  var gs: GlassSample;
  gs.cov = 0.0; gs.card = 0.0; gs.tIn = 0.0;
  gs.tCard = vec3f(1.0); gs.tBehind = vec3f(1.0);
  gs.reflFront = vec3f(0.0); gs.reflBack = vec3f(0.0); gs.excess = vec3f(0.0);
  gs.bP = oR; gs.bD = dR; gs.cardP = vec2f(0.0);
  gs.uvR = vec2f(-1.0); gs.uvG = vec2f(-1.0); gs.uvB = vec2f(-1.0);
  let k = U.gls.w;
  let o = roomToGlassP(oR);
  let d0 = roomToGlassD(dR);
  let bounds = glassBounds(o, d0);
  if (bounds.y <= bounds.x) { return gs; }
  let LO = lathe(1u);
  let LB = lathe(0u);
  let e = latheHit(LO, o, d0, max(tA / k, bounds.x - 1.0), bounds.y + 1.0);
  if (!e.hit) { return gs; }
  gs.cov = 1.0;
  gs.tIn = e.t * k;
  let refr = (OPTICS & OPT_REFRACT) != 0u;
  let span = 2.0 * U.geo2.w + 4.0;      // longer than any way across the bounding sphere (glass frame)
  let ab = U.absorb.xyz;
  var rf = vec3f(0.0);
  var rb = vec3f(0.0);
  // into the glass through the outer surface
  var p = o + e.t * d0;
  var d = d0;
  var T = vec3f(1.0);
  var b = crossing(d, e.n, 1.0, N_GLASS);
  if ((OPTICS & OPT_OUTER) != 0u && b.R > 2e-3) { rf += b.R * seenFrom(p, mirror(d, e.n), ls); }
  T *= 1.0 - b.R;
  d = b.d;
  var med = 1u;               // 0 outside, 1 in the glass, 2 in the bore
  var front = true;           // not yet past the card
  var band = false;           // mirrored whole inside the wall: an edge's band
  var straightIn = true;      // the way so far: the outer surface, then the bore (DISPERSION's offsets hold)
  var alive = true;
  for (var ev = 0; ev < 14; ev++) {
    if (med == 1u) {
      let hb = latheHit(LB, p, d, 1e-3, span);
      let ho = latheHit(LO, p, d, 1e-3, span);
      if (!hb.hit && !ho.hit) { alive = false; break; }
      let toBore = hb.hit && (!ho.hit || hb.t <= ho.t);
      var h = ho;
      if (toBore) { h = hb; }
      let q = p + h.t * d;
      T *= exp(-ab * h.t);
      b = crossing(d, h.n, N_GLASS, 1.0);
      if (b.tir) {
        // mirrored whole: an edge's band (followed under TIR), else the light ends here
        if ((OPTICS & OPT_TIR) == 0u) { alive = false; break; }
        p = q; d = b.d; band = true; straightIn = false;
        continue;
      }
      if (toBore) {
        // INNER: mirrored off the bore back into the wall, out to what it sees
        if ((OPTICS & OPT_INNER) != 0u && maxc(T) * b.R > 2e-3) {
          let x = T * b.R * wallReflection(q, mirror(d, h.n), span, ls);
          if (front) { rf += x; } else { rb += x; }
        }
        T *= 1.0 - b.R;
        d = b.d;
        p = q; med = 2u;
      } else {
        T *= 1.0 - b.R;
        d = b.d;
        p = q; med = 0u; straightIn = false;
        if (band) {
          // a band's light leaves the wall: what it sees, as a reflection does (and nothing more behind it)
          let x = T * seenFrom(q, d, ls);
          if (front) { rf += x; } else { rb += x; }
          alive = false;
          break;
        }
      }
    } else if (med == 2u) {
      let hx = latheHit(LB, p, d, 1e-3, span);
      if (front && abs(d.z) > 1e-6) {
        let tc = -p.z / d.z;
        if (tc > 1e-4 && (!hx.hit || tc < hx.t)) {
          let c = p + tc * d;
          gs.card = 1.0; gs.cardP = c.xy;
          let uv = sandUV(c.xy);
          gs.uvR = uv; gs.uvG = uv; gs.uvB = uv;
          if ((OPTICS & OPT_DISPERSION) != 0u && refr && straightIn) {
            let pIn = o + e.t * d0;
            let r = cardFor(pIn, e.n, d0, N_GLASS - N_SPREAD, span);
            let bl = cardFor(pIn, e.n, d0, N_GLASS + N_SPREAD, span);
            if (r.z > 0.0 && bl.z > 0.0) { gs.uvR = r.xy; gs.uvB = bl.xy; }
          }
          gs.tCard = T;
          T = vec3f(1.0);
          front = false;
        }
      }
      if (!hx.hit) { alive = false; break; }
      let q = p + hx.t * d;
      b = crossing(d, hx.n, 1.0, N_GLASS);
      // INNER: mirrored off the bore's inside (the far wall, seen through the near one)
      if ((OPTICS & OPT_INNER) != 0u && maxc(T) * b.R > 2e-3) {
        let x = T * b.R * boreReflection(q, mirror(d, hx.n), span, ls);
        if (front) { rf += x; } else { rb += x; }
      }
      T *= 1.0 - b.R;
      d = b.d;
      p = q; med = 1u; straightIn = false;
    } else {
      // out of the glass: does the ray come back in (past a waist)?
      let hi = latheHit(LO, p, d, 1e-3, span);
      if (!hi.hit) { break; }
      let q = p + hi.t * d;
      b = crossing(d, hi.n, 1.0, N_GLASS);
      if ((OPTICS & OPT_OUTER) != 0u && maxc(T) * b.R > 2e-3) {
        let x = T * b.R * seenFrom(q, mirror(d, hi.n), ls);
        if (front) { rf += x; } else { rb += x; }
      }
      T *= 1.0 - b.R;
      d = b.d;
      p = q; med = 1u;
    }
  }
  if (med != 0u) { alive = false; }
  gs.reflFront = rf;
  gs.reflBack = rb;
  if (alive) {
    gs.tBehind = T;
    gs.bP = glassToRoomP(p);
    gs.bD = normalize(glassToRoomD(d));
  } else {
    gs.tBehind = vec3f(0.0);
    gs.bP = glassToRoomP(p);
    gs.bD = dR;
  }
  return gs;
}
`;
