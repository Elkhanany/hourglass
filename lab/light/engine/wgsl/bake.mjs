/*
 * Hourglass light engine — the smooth bake (plan B.3, tier 0): the room's soft light, in room units
 * over the camera's whole reach, at low resolution, made per light set in slices of rows. Per texel
 * of the atlas (the wall, the table's top, its front; room.mjs ATLAS):
 *   rgb  irradiance (the 1 / pi folded in, as the composite's E): the sky through the window's
 *        opening (its exact form factor), the sun's patches on the wall and the table bouncing back
 *        (their form factors), the room's general fill, and the sand's faint glow on the table
 *   a    the contact shade of the glass and its frame standing at home on the table (1 none), which
 *        the composite fades as the glass lifts or moves
 * The window's light itself is not here: it is analytic in the composite, at any distance.
 * License: GPL-3.0-or-later.
 */

export const BAKE = `
struct BakePass { lset: u32, pad0: u32, pad1: u32, pad2: u32 };
@group(1) @binding(0) var<uniform> BP: BakePass;

/** The form factor of a polygon (up to 8 corners) seen from p with normal n: the share of the cosine-weighted hemisphere it fills. */
fn polyFF(p: vec3f, n: vec3f, vIn: array<vec3f, 8>, count: u32) -> f32 {
  var v = vIn;
  // clip to the hemisphere above p (Sutherland-Hodgman against the plane through p)
  var w: array<vec3f, 9>;
  var m = 0u;
  for (var i = 0u; i < count; i++) {
    let a = v[i] - p;
    let b = v[(i + 1u) % count] - p;
    let da = dot(a, n);
    let db = dot(b, n);
    if (da > 1e-4) { w[m] = a; m++; }
    if ((da > 1e-4) != (db > 1e-4)) {
      let t = (1e-4 - da) / (db - da);
      w[m] = a + t * (b - a); m++;
    }
  }
  if (m < 3u) { return 0.0; }
  var s = 0.0;
  for (var i = 0u; i < m; i++) {
    let a = normalize(w[i]);
    let b = normalize(w[(i + 1u) % m]);
    let c = cross(a, b);
    let cl = length(c);
    if (cl > 1e-9) { s += acos(clamp(dot(a, b), -1.0, 1.0)) * dot(c / cl, n); }
  }
  return abs(s) / TAU;
}

/** The window's opening (inside its frame), four corners in the room (cells). */
fn windowCorners() -> array<vec3f, 8> {
  let c = U.win0.xyz;
  let eu = U.win2.xyz * max(U.win4.x - U.win3.w, 0.0);
  let ev = U.win3.xyz * max(U.win4.y - U.win3.w, 0.0);
  var v: array<vec3f, 8>;
  v[0] = c - eu - ev; v[1] = c + eu - ev; v[2] = c + eu + ev; v[3] = c - eu + ev;
  return v;
}

/** A polygon clipped to the half-space dot(x, nn) >= e (up to 8 corners). */
fn clipPoly(vIn: array<vec3f, 8>, count: u32, nn: vec3f, e: f32) -> array<vec3f, 8> {
  var v = vIn;
  var w: array<vec3f, 8>;
  var m = 0u;
  for (var i = 0u; i < count; i++) {
    let a = v[i];
    let b = v[(i + 1u) % count];
    let da = dot(a, nn) - e;
    let db = dot(b, nn) - e;
    if (da >= 0.0 && m < 8u) { w[m] = a; m++; }
    if ((da >= 0.0) != (db >= 0.0) && m < 8u) { w[m] = a + (da / (da - db)) * (b - a); m++; }
  }
  return w;
}
/** How many corners clipPoly keeps (the same tests, counted). */
fn clipCount(vIn: array<vec3f, 8>, count: u32, nn: vec3f, e: f32) -> u32 {
  var v = vIn;
  var m = 0u;
  for (var i = 0u; i < count; i++) {
    let da = dot(v[i], nn) - e;
    let db = dot(v[(i + 1u) % count], nn) - e;
    if (da >= 0.0) { m++; }
    if ((da >= 0.0) != (db >= 0.0)) { m++; }
  }
  return min(m, 7u);
}

/** The sun's patches (the window's opening cast on the wall and on the table) as lights seen from p. */
fn bounceFrom(p: vec3f, n: vec3f, ls: u32) -> vec3f {
  let lb = U.lights[ls];
  let L = lb.dir.xyz;
  var win = windowCorners();
  let yt = U.geo2.x;
  let zw = U.room.x;
  let zf = U.room.y;
  var out = vec3f(0.0);
  let E = lb.col.rgb * (lb.dir.w * lb.pen.y * U.win4.z);
  // on the wall: along -L to z = zw, kept above the table
  if (L.z > 1e-3) {
    var v: array<vec3f, 8>;
    for (var i = 0u; i < 4u; i++) { v[i] = win[i] - ((win[i].z - zw) / L.z) * L; }
    let m = clipCount(v, 4u, vec3f(0.0, 1.0, 0.0), yt);
    let w = clipPoly(v, 4u, vec3f(0.0, 1.0, 0.0), yt);
    if (m >= 3u) { out += U.roomA.rgb * E * L.z * polyFF(p, n, w, m); }
  }
  // on the table: along -L to y = yt, kept between the wall and the front edge
  if (L.y > 1e-3) {
    var v: array<vec3f, 8>;
    for (var i = 0u; i < 4u; i++) { v[i] = win[i] - ((win[i].y - yt) / L.y) * L; }
    let m1 = clipCount(v, 4u, vec3f(0.0, 0.0, 1.0), zw);
    let w1 = clipPoly(v, 4u, vec3f(0.0, 0.0, 1.0), zw);
    if (m1 >= 3u) {
      let m2 = clipCount(w1, m1, vec3f(0.0, 0.0, -1.0), -zf);
      let w2 = clipPoly(w1, m1, vec3f(0.0, 0.0, -1.0), -zf);
      if (m2 >= 3u) { out += U.roomB.rgb * E * L.y * polyFF(p, n, w2, m2); }
    }
  }
  return out;
}

/** The share of the hemisphere above a point of the table that a standing cylinder (radius rc, from height h0 to h1, axis at the glass's home) hides, cosine-weighted. */
fn cylOcc(rho: f32, rc: f32, h0: f32, h1: f32) -> f32 {
  if (rc <= 0.0 || h1 <= h0) { return 0.0; }
  let x = rho - rc;
  if (x <= 0.0) { return 0.5; }
  let phi = 2.0 * asin(min(1.0, rc / rho));
  let s0 = sin(atan(max(h0, 0.0) / x));
  let s1 = sin(atan(max(h1, 0.0) / x));
  return phi / TAU * max(0.0, s1 * s1 - s0 * s0);
}

/** The contact shade of the glass and its frame at home on a point of the table (1: none). */
fn contactAO(p: vec3f) -> f32 {
  let rho = length(p.xz);
  let R = U.geo.x;
  let HB = U.geo.y;
  let wall = U.geo.z;
  let yt = U.geo2.x;
  var occ = 0.0;
  let frame = U.geo2.y;
  if (frame > 0.5 && frame < 1.5) {
    // the base slab standing on the table, and the glass above it (mostly clear)
    occ += cylOcc(rho, U.frm.x, 0.0, U.frm.y);
    occ += 0.25 * cylOcc(rho, 0.7 * R, U.frm.y, U.frm.y + 2.0 * HB);
  } else {
    // hovering (or in its ring): the glass from its end up, mostly clear
    let gap = -yt - (HB + wall);
    occ += 0.25 * cylOcc(rho, 0.7 * R, gap, gap + 2.0 * (HB + wall));
    occ += 0.35 * cylOcc(rho, 0.3 * R, gap, gap + 0.25 * HB);
    if (frame > 1.5) { occ += cylOcc(rho, U.frm.z, 0.0, U.frm.w); }
  }
  return 1.0 - min(occ, 0.85);
}

/** The sand's faint glow: each bulb's sand a lit sphere, seen from p. */
fn glowAt(p: vec3f, n: vec3f, ls: u32) -> vec3f {
  let lb = U.lights[ls];
  let L = U.sandCol.rgb * U.sandCol.w * lb.col.rgb * (lb.dir.w * lb.pen.y);
  let R = U.geo.x;
  let HB = U.geo.y;
  var out = vec3f(0.0);
  for (var i = 0; i < 2; i++) {
    let c = vec3f(0.0, select(0.45, -0.45, i == 0) * HB, 0.0);
    let r = 0.55 * R;
    let dv = c - p;
    let d2 = dot(dv, dv);
    let cs = dot(n, dv) / sqrt(d2);
    if (cs > 0.0) { out += 0.5 * L * (r * r / d2) * cs; }
  }
  return out;
}

@fragment fn fsBake(@builtin(position) fc: vec4f) -> @location(0) vec4f {
  let ls = BP.lset;
  let lb = U.lights[ls];
  let u = fc.x / ATLAS_W;
  let row = fc.y;
  let x = mix(U.bake0.x, U.bake0.y, u);
  let yt = U.geo2.x;
  var p: vec3f;
  var n: vec3f;
  var table = false;
  if (row < WALL_ROWS) {
    p = vec3f(x, mix(U.bake0.z, yt, row / WALL_ROWS), U.room.x); n = vec3f(0.0, 0.0, 1.0);
  } else if (row < WALL_ROWS + TABLE_ROWS) {
    p = vec3f(x, yt, mix(U.bake1.x, U.bake1.y, (row - WALL_ROWS) / TABLE_ROWS)); n = vec3f(0.0, 1.0, 0.0); table = true;
  } else {
    p = vec3f(x, mix(yt, U.bake0.w, (row - WALL_ROWS - TABLE_ROWS) / FRONT_ROWS), U.room.y); n = vec3f(0.0, 0.0, 1.0);
  }
  // the sky through the window's opening (a veiled window glows with the light its curtain scatters)
  let sky = lb.sky.rgb + lb.col.rgb * (lb.dir.w * 0.07 * lb.sky.w);
  var irr = sky * (polyFF(p, n, windowCorners(), 4u) * U.win4.z);
  // the sun's patches bouncing back, and the room's general fill: the light bounced about the room's unseen rest
  // (a white room with a big window is bright in its shade: about a third of the sun's light, and the sky's)
  irr += lb.tone0.x * (bounceFrom(p, n, ls) + 0.35 * lb.col.rgb * (lb.dir.w * lb.pen.y) + 0.4 * lb.sky.rgb);
  // the sand's glow
  irr += glowAt(p, n, ls);
  var ao = 1.0;
  if (table) { ao = contactAO(p); }
  return vec4f(irr, ao);
}
`;
