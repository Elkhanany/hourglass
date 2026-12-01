/*
 * Hourglass light engine — the smooth bake (plan B.3, tier 0): the room's soft light, in room units
 * over the camera's whole reach, at low resolution, made per light set in slices of rows. Per texel
 * of the atlas (the wall, the table's top, its front; room.mjs ATLAS):
 *   rgb  irradiance (the 1 / pi folded in, as the composite's E): room.mjs roomIrradiance, the sky
 *        through the window's opening (its exact form factor), the sun's patches on the wall and
 *        the table bouncing back (their form factors), the room's general fill, and the sand's
 *        faint glow (the frame's parts and the reflection environment read the same function)
 *   a    the contact shade of the glass and its frame standing at home on the table (1 none), which
 *        the composite fades as the glass lifts or moves
 * The window's light itself is not here: it is analytic in the composite, at any distance.
 * License: GPL-3.0-or-later.
 */

export const BAKE = `
struct BakePass { lset: u32, pad0: u32, pad1: u32, pad2: u32 };
@group(1) @binding(0) var<uniform> BP: BakePass;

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

@fragment fn fsBake(@builtin(position) fc: vec4f) -> @location(0) vec4f {
  let ls = BP.lset;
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
  // the sky through the window, the sun's patches bouncing back, the room's general fill, the sand's glow (room.mjs)
  let irr = roomIrradiance(p, n, ls);
  var ao = 1.0;
  if (table) { ao = contactAO(p); }
  return vec4f(irr, ao);
}
`;
