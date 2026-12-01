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
    // (one latheHit for both kinds: a room part in the room, the others in the glass frame, lengths over k)
    let s = select(k, 1.0, L.room);
    let o = select(og, oR, L.room);
    let d = select(dg, dR, L.room);
    let h = latheHit(L, o, d, tA / s, best.t / s);
    if (h.hit && h.t * s < best.t) {
      best.t = h.t * s; best.n = select(glassToRoomD(h.n), h.n, L.room); best.id = i; best.hit = true;
      best.pl = o + h.t * d; best.axis = vec2f(L.ax, L.az); best.style = L.style;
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

fn maxc(v: vec3f) -> f32 { return max(v.x, max(v.y, v.z)); }

/**
 * A way of light through the glass (glass frame), followed back from the eye: where it is and which
 * way it goes, the share of the pixel's light it carries, the medium it is in (0 outside, 1 the
 * glass, 2 the bore), what it is (0 the camera's own, 1 a reflection or a band of total internal
 * reflection, 2 red's way to the card, 3 blue's), whether the card is still ahead (a reflection's
 * light lands in reflFront, else in reflBack), and the index it sees.
 */
struct GPath { p: vec3f, d: vec3f, w: vec3f, med: u32, kind: u32, front: bool, n: f32, tirs: u32 };

/**
 * Ways waiting their turn; surfaces met by all of a pixel's ways together; a way carrying less is not
 * followed (a reflection is not made, a way going on is dropped: near the silhouette the camera's own
 * way goes into the wall with almost nothing, and bounced there through every event the reflection
 * that carries the pixel's light was never followed: the rim came out black); a way the wall mirrors
 * this many times running (a light guide round the bulb) leaves it there, seeing what lies its way.
 */
const G_STACK: u32 = 6u;
const G_EVENTS: u32 = 40u;
const G_MIN: f32 = 2e-3;
const G_TIRS: u32 = 6u;

/**
 * The camera ray's way through the glass (oR, dR: room, unit; from tA, room length) by OPTICS bit:
 * through the outer surface, the wall, the bore with the card at z = 0, the far wall and out; every
 * surface splitting the light by Schlick's R (bent by Snell under REFRACT, else straight, as the
 * core and the shadow map have it), every stretch of glass absorbing as its tint says. Reflections
 * (OUTER: off the outer surface; INNER: off the walls' insides) are followed as ways of their own to
 * what they see, into reflFront in front of the card and reflBack behind it; past the critical
 * angle a way is mirrored whole (TIR: an edge's bright band, followed out; without it the way ends
 * dark). DISPERSION follows red's and blue's own ways to the card (n 1.5 -+ 0.004) for their uv.
 * Ways the events run out on land as the room's rest seen their way (restRadiance).
 * A ray that never meets the outer surface has cov 0; one whose own way ends inside the glass lets
 * nothing through behind (tBehind 0).
 * One loop, one call each of latheHit, the surface's bend and the room's look-up: the compilers
 * inline every call, so each further call site would copy them whole.
 */
fn traceGlass(oR: vec3f, dR: vec3f, tA: f32, ls: u32) -> GlassSample {
  var gs: GlassSample;
  gs.cov = 0.0; gs.card = 0.0; gs.tIn = 0.0;
  gs.tCard = vec3f(1.0); gs.tBehind = vec3f(0.0);
  gs.reflFront = vec3f(0.0); gs.reflBack = vec3f(0.0); gs.excess = vec3f(0.0);
  gs.bP = oR; gs.bD = dR; gs.cardP = vec2f(0.0);
  gs.uvR = vec2f(-1.0); gs.uvG = vec2f(-1.0); gs.uvB = vec2f(-1.0);
  let k = U.gls.w;
  let o = roomToGlassP(oR);
  let d0 = roomToGlassD(dR);
  let bounds = glassBounds(o, d0);
  if (bounds.y <= bounds.x) { return gs; }
  let refr = (OPTICS & OPT_REFRACT) != 0u;
  let span = 2.0 * U.geo2.w + 4.0;      // longer than any way across the bounding sphere (glass frame)
  let ab = U.absorb.xyz;
  let t0 = max(tA / k, bounds.x - 1.0);
  var cur: GPath;
  cur.p = o + t0 * d0; cur.d = d0; cur.w = vec3f(1.0); cur.med = 0u; cur.kind = 0u; cur.front = true; cur.n = N_GLASS; cur.tirs = 0u;
  var stack: array<GPath, G_STACK>;
  var sp = 0u;
  // DISPERSION: red's and blue's ways first, from the same point (then the camera's own, then the reflections)
  if ((OPTICS & OPT_DISPERSION) != 0u && refr) {
    stack[0] = cur;
    cur.kind = 3u; cur.n = N_GLASS + N_SPREAD;
    stack[1] = cur;
    cur.kind = 2u; cur.n = N_GLASS - N_SPREAD;
    sp = 2u;
  }
  var have = true;            // a way in hand
  var first = true;           // the camera's way has met nothing yet
  var rf = vec3f(0.0);
  var rb = vec3f(0.0);
  for (var ev = 0u; ev < G_EVENTS; ev++) {
    if (!have) {
      if (sp == 0u) { break; }
      sp -= 1u;
      cur = stack[sp];
      have = true;
    }
    // the next surface: from outside the outer one; in the wall either (the bore first); in the bore the bore
    var h: LHit;
    h.hit = false; h.t = span; h.n = vec3f(0.0, 1.0, 0.0);
    var toBore = false;
    let jA = select(0u, 1u, cur.med == 0u);
    let jB = select(1u, 0u, cur.med == 2u);
    for (var j = jA; j <= jB; j++) {
      let hj = latheHit(lathe(j), cur.p, cur.d, 1e-3, h.t);
      if (hj.hit) { h = hj; toBore = j == 0u; }
    }
    if (first && cur.kind == 0u) {
      first = false;
      if (!h.hit) { return gs; }
      gs.cov = 1.0;
      gs.tIn = (t0 + h.t) * k;
    }
    var look = false;         // the way leaves the glass here as light seen by reflection: what does it see?
    var ended = false;
    // the card, ahead in the bore (the camera's way and red's and blue's)
    if (cur.med == 2u && cur.front && cur.kind != 1u && abs(cur.d.z) > 1e-6) {
      let tc = -cur.p.z / cur.d.z;
      if (tc > 1e-4 && (!h.hit || tc < h.t)) {
        let c = cur.p + tc * cur.d;
        let uv = sandUV(c.xy);
        if (cur.kind == 0u) {
          gs.card = 1.0; gs.cardP = c.xy; gs.uvG = uv;
          gs.tCard = cur.w;
          cur.w = vec3f(1.0);
          cur.front = false;
        } else {
          if (cur.kind == 2u) { gs.uvR = uv; } else { gs.uvB = uv; }
          ended = true;
        }
      }
    }
    if (!ended) {
      if (!h.hit) {
        // nothing more ahead: out of the glass (or lost in it, and nothing comes of it)
        if (cur.med == 0u && cur.kind == 0u) {
          gs.tBehind = cur.w; gs.bP = glassToRoomP(cur.p); gs.bD = normalize(glassToRoomD(cur.d));
        }
        look = cur.med == 0u && cur.kind == 1u;
        ended = !look;
      } else {
        let q = cur.p + h.t * cur.d;
        if (cur.med == 1u) { cur.w *= exp(-ab * h.t); }
        let inGlass = cur.med == 1u;
        let b = crossingIf(cur.d, h.n, select(1.0, cur.n, inGlass), select(cur.n, 1.0, inGlass), refr || cur.kind >= 2u);
        if (b.tir) {
          // mirrored whole inside the wall: an edge's band, followed out under TIR; the camera's way no longer
          // reaches behind; red's and blue's end; one the wall keeps mirroring leaves it here (G_TIRS)
          if ((OPTICS & OPT_TIR) == 0u || cur.kind >= 2u) { ended = true; }
          else {
            cur.p = q; cur.d = b.d; cur.kind = 1u; cur.tirs += 1u;
            if (cur.tirs >= G_TIRS) { look = true; }
          }
        } else {
          // the reflected share, a way of its own, where the optics follow it
          let follow = select((OPTICS & OPT_INNER) != 0u, (OPTICS & OPT_OUTER) != 0u, cur.med == 0u);
          if (follow && cur.kind < 2u && maxc(cur.w) * b.R > G_MIN && sp < G_STACK) {
            var r: GPath;
            r.p = q; r.d = mirror(cur.d, h.n); r.w = cur.w * b.R; r.med = cur.med; r.kind = 1u; r.front = cur.front; r.n = cur.n; r.tirs = 0u;
            stack[sp] = r;
            sp += 1u;
          }
          cur.w *= 1.0 - b.R;
          cur.p = q; cur.d = b.d; cur.tirs = 0u;
          if (inGlass) { cur.med = select(0u, 2u, toBore); } else { cur.med = 1u; }
          // (a way going on with almost nothing is dropped, so the budget of events goes to the ways that carry the light)
          if (cur.kind < 2u && maxc(cur.w) < G_MIN) { ended = true; }
        }
      }
    }
    if (look) {
      let c = cur.w * envRadiance(glassToRoomP(cur.p), normalize(glassToRoomD(cur.d)), mirrorLobe(length(cur.p.xz)), ls);
      if (cur.front) { rf += c; } else { rb += c; }
      ended = true;
    }
    if (ended) { have = false; }
  }
  // what the events ran out on (the way in hand, the ways waiting: a long chain round the rim) still lands, as
  // the room's rest seen its way (one look-up of the environment each), not as nothing (a black speck at the rim)
  if (have && sp < G_STACK) { stack[sp] = cur; sp += 1u; }
  for (var i = 0u; i < sp; i++) {
    let wy = stack[i];
    if (wy.kind >= 2u) { continue; }
    let c = wy.w * restRadiance(normalize(glassToRoomD(wy.d)), 0.2, ls);
    if (wy.front) { rf += c; } else { rb += c; }
  }
  gs.reflFront = rf;
  gs.reflBack = rb;
  if (gs.uvR.x < 0.0) { gs.uvR = gs.uvG; }
  if (gs.uvB.x < 0.0) { gs.uvB = gs.uvG; }
  return gs;
}
`;
