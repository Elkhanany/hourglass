/*
 * Hourglass light engine — rays against surfaces of revolution (the glass's bore and outer surface,
 * the frame's turned parts): the tables of profile.js, read from one storage buffer, and their
 * max/min pyramids to step past whole stretches of rows. Exact for the table (a line between rows:
 * one quadratic a segment), so a hit is as good as f32 allows. Shared by the composite, the shadow
 * map and (A2b) the full glass trace and the caustics.
 *
 * A record is four vec4f in latheRecs (light.mjs writes them):
 *   0  axis x, axis z, y0, y1         the rows span heights y0..y1 of the part's own height h
 *   1  rows, leaves, rows at, max at  (offsets into latheData)
 *   2  min at, mirrored, base, room   h = |y| when mirrored, y - base when not; room: not turned
 *   3  rMax, material, grain style (0 layers across the axis, 1 along it), smoothN
 * smoothN (the glass's two tables): the normal turns smoothly from row to row (each row's slope by
 * central differences, mixed along the segment), as the glass does; a part's normal is its segment's
 * (a cap's face meets its rim at a true edge). The hit stays on the table's lines either way.
 * Record 0 is the bore, 1 the outer surface, 2.. the frame's parts (U.geo2.z of them).
 * License: GPL-3.0-or-later.
 */

export const LATHE = `
struct Lathe {
  ax: f32, az: f32, y0: f32, y1: f32,
  n: u32, leaves: u32, offR: u32, offMax: u32, offMin: u32,
  mirror: bool, base: f32, room: bool, rMax: f32, dh: f32, material: f32, style: f32, smoothN: bool,
};
fn lathe(i: u32) -> Lathe {
  let a = latheRecs[4u * i];
  let b = latheRecs[4u * i + 1u];
  let c = latheRecs[4u * i + 2u];
  let e = latheRecs[4u * i + 3u];
  var L: Lathe;
  L.ax = a.x; L.az = a.y; L.y0 = a.z; L.y1 = a.w;
  L.n = u32(b.x); L.leaves = u32(b.y); L.offR = u32(b.z); L.offMax = u32(b.w);
  L.offMin = u32(c.x); L.mirror = c.y > 0.5; L.base = c.z; L.room = c.w > 0.5;
  L.rMax = e.x; L.material = e.y; L.style = e.z; L.smoothN = e.w > 0.5;
  L.dh = (L.y1 - L.y0) / f32(max(L.n, 2u) - 1u);
  return L;
}
fn lRow(L: Lathe, i: u32) -> f32 {
  if (i >= L.n) { return 0.0; }
  return latheData[L.offR + i];
}
/** The part's own height of a point of its frame. */
fn lHeight(L: Lathe, y: f32) -> f32 { return select(y - L.base, abs(y), L.mirror); }
/** Its half-width at its own height h (a line between rows; 0 outside y0..y1). */
fn lRadius(L: Lathe, h: f32) -> f32 {
  if (h < L.y0 || h > L.y1) { return 0.0; }
  let x = (h - L.y0) / L.dh;
  let i = u32(floor(x));
  return mix(lRow(L, i), lRow(L, i + 1u), x - floor(x));
}
/** Whether a point (the part's frame: the glass frame, or the room for a room part) is inside it. */
fn lInside(L: Lathe, p: vec3f) -> bool {
  let r = lRadius(L, lHeight(L, p.y));
  let q = vec2f(p.x - L.ax, p.z - L.az);
  return dot(q, q) < r * r;
}

struct LHit { t: f32, n: vec3f, hit: bool };

/** The least and the largest squared distance to the axis over t in [ta, tb] (rho^2 = A t^2 + B t + C, A >= 0). */
fn rho2Min(A: f32, B: f32, C: f32, ta: f32, tb: f32) -> f32 {
  var t = ta;
  if (A > 0.0) { t = clamp(-B / (2.0 * A), ta, tb); }
  return max(0.0, (A * t + B) * t + C);
}
fn rho2Max(A: f32, B: f32, C: f32, ta: f32, tb: f32) -> f32 {
  return max((A * ta + B) * ta + C, (A * tb + B) * tb + C);
}

/**
 * One segment's crossing: rows s and s + 1, over [ta, tb] of the ray, the first root of
 * rho(t)^2 = R(t)^2 with R >= 0. lo: the least t it may take (the piece's start: no slack before it).
 * Solved about the segment's own entry point (t = ta + u): far along a ray, against a steep segment
 * (a flat end face is one row's slope), the quadratic's terms in t would cancel in f32 and lose the
 * root near the axis; about ta they are of the segment's own size.
 */
fn lLeaf(L: Lathe, s: u32, o: vec3f, d: vec3f, A: f32, B: f32, C: f32, h0: f32, hd: f32, ta: f32, tb: f32, lo: f32, sg: f32) -> LHit {
  var res: LHit;
  res.hit = false; res.t = BIG; res.n = vec3f(0.0, 1.0, 0.0);
  let r0 = lRow(L, s);
  let r1 = lRow(L, s + 1u);
  let hs = L.y0 + f32(s) * L.dh;
  let slope = (r1 - r0) / L.dh;
  let pa = o + ta * d;
  let a = r0 + slope * ((h0 + hd * ta) - hs);
  let b = slope * hd;
  let qa = A - b * b;
  let qb = 2.0 * (pa.x * d.x + pa.z * d.z) - 2.0 * a * b;
  let qc = pa.x * pa.x + pa.z * pa.z - a * a;
  let span = tb - ta;
  let eps = 1e-5 * max(1.0, span);
  let u0 = max(lo - ta, -eps);
  let u1 = span + eps;
  var uHit = BIG;
  if (abs(qa) < 1e-10 * max(A, 1e-20)) {
    if (abs(qb) > 1e-30) {
      let u = -qc / qb;
      if (u >= u0 && u <= u1 && a + b * u >= 0.0) { uHit = u; }
    }
  } else {
    let disc = qb * qb - 4.0 * qa * qc;
    if (disc >= 0.0) {
      let sq = sqrt(disc);
      let q = -0.5 * (qb + select(-sq, sq, qb >= 0.0));
      let ra = q / qa;
      let rb = select(BIG, qc / q, abs(q) > 1e-30);
      let x0 = min(ra, rb);
      let x1 = max(ra, rb);
      if (x0 >= u0 && x0 <= u1 && a + b * x0 >= 0.0) { uHit = x0; }
      else if (x1 >= u0 && x1 <= u1 && a + b * x1 >= 0.0) { uHit = x1; }
    }
  }
  if (uHit >= BIG) { return res; }
  let tHit = ta + uHit;
  let p = pa + uHit * d;
  let rho = max(length(p.xz), 1e-6);
  res.t = tHit;
  res.hit = true;
  var sl = slope;
  if (L.smoothN) {
    // the rows' own slopes (central differences; the row below row 0 is row 1, mirrored at y = 0), mixed
    // by where the hit lies along the segment: a smooth normal on the table's lines
    let rm = select(lRow(L, s - 1u), lRow(L, 1u), s == 0u);
    let r2 = lRow(L, s + 2u);
    let f = clamp(((h0 + hd * tHit) - hs) / L.dh, 0.0, 1.0);
    sl = mix(r1 - rm, r2 - r0, f) / (2.0 * L.dh);
  }
  res.n = normalize(vec3f(p.x / rho, -sl * sg, p.z / rho));
  return res;
}

/** One piece of the ray along which the part's height h = h0 + hd t runs one way: its rows in order of t. */
fn lWalk(L: Lathe, o: vec3f, d: vec3f, A: f32, B: f32, C: f32, h0: f32, hd: f32, pa: f32, pb: f32, sg: f32) -> LHit {
  var miss: LHit;
  miss.hit = false; miss.t = BIG; miss.n = vec3f(0.0, 1.0, 0.0);
  let up = hd >= 0.0;
  let flat = abs(hd) < 1e-9;
  let m = 1e-3;
  var node = 1u;
  var guard = 0u;
  loop {
    guard += 1u;
    if (guard > 8192u) { return miss; }
    let lev = firstLeadingBit(node);
    let cnt = L.leaves >> lev;
    let s0 = (node - (1u << lev)) * cnt;
    let ha = L.y0 + f32(s0) * L.dh;
    let hb = ha + f32(cnt) * L.dh;
    var ta = pa;
    var tb = pb;
    var visit = true;
    if (flat) {
      visit = h0 >= ha && h0 <= hb;
    } else {
      let u1 = (ha - h0) / hd;
      let u2 = (hb - h0) / hd;
      ta = max(pa, min(u1, u2));
      tb = min(pb, max(u1, u2));
      visit = ta <= tb;
    }
    if (visit) {
      let rmax = latheData[L.offMax + node] + m;
      let rmin = max(0.0, latheData[L.offMin + node] - m);
      visit = rho2Min(A, B, C, ta, tb) <= rmax * rmax && rho2Max(A, B, C, ta, tb) >= rmin * rmin;
    }
    if (visit) {
      if (cnt == 1u) {
        let h = lLeaf(L, s0, o, d, A, B, C, h0, hd, ta, tb, pa, sg);
        if (h.hit) { return h; }
      } else {
        node = 2u * node + select(1u, 0u, up);
        continue;
      }
    }
    loop {
      if (node <= 1u) { return miss; }
      let last = select((node & 1u) == 0u, (node & 1u) == 1u, up);
      if (!last) { break; }
      node = node >> 1u;
    }
    node = select(node - 1u, node + 1u, up);
  }
}

/**
 * The first crossing of a lathe's surface along o + t d, t in (tA, tB), o and d in the part's
 * frame (the glass frame; the room for a room part). d need not be a unit vector: t is in its
 * lengths. The normal points out of the solid (dot(d, n) < 0: entering it).
 */
fn latheHit(L: Lathe, oIn: vec3f, d: vec3f, tA: f32, tB: f32) -> LHit {
  var miss: LHit;
  miss.hit = false; miss.t = BIG; miss.n = vec3f(0.0, 1.0, 0.0);
  if (tB <= tA) { return miss; }
  let o = vec3f(oIn.x - L.ax, oIn.y, oIn.z - L.az);
  let A = d.x * d.x + d.z * d.z;
  let B = 2.0 * (o.x * d.x + o.z * d.z);
  let C = o.x * o.x + o.z * o.z;
  let rm = L.rMax + 1e-3;
  if (rho2Min(A, B, C, tA, tB) > rm * rm) { return miss; }
  // the height runs one way on each side of y = 0 (mirrored) or of the base: at most two pieces
  let yk = select(L.base, 0.0, L.mirror);
  var tm = BIG;
  if (L.mirror && abs(d.y) > 1e-12) { tm = (yk - o.y) / d.y; }
  let two = tm > tA && tm < tB;
  for (var k = 0; k < 2; k++) {
    if (k == 1 && !two) { break; }
    var pa = tA;
    var pb = tB;
    if (two) { if (k == 0) { pb = tm; } else { pa = tm; } }
    let mid = o.y + 0.5 * (pa + pb) * d.y;
    var sg = 1.0;
    var h0 = o.y - L.base;
    var hd = d.y;
    if (L.mirror) {
      sg = select(1.0, -1.0, mid < 0.0);
      h0 = sg * o.y;
      hd = sg * d.y;
    }
    let h = lWalk(L, o, d, A, B, C, h0, hd, pa, pb, sg);
    if (h.hit) { return h; }
  }
  return miss;
}
`;
