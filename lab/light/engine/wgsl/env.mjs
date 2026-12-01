/*
 * Hourglass light engine — the small reflection environment (plan B.2, B.3 tier 0; OPTICS ENV): the
 * room's soft rest as the glass sees it from its home, made per light set with the smooth bake, an
 * octahedral map (64 x 64, mips to 4 x 4: a rough metal reads a wider lobe at a higher mip). Per
 * direction from the glass's centre: the room's modelled planes (the wall, the table's top, its
 * front) in their plain albedo under the window's direct light and the room's soft light; past them
 * the room's unseen rest, a box about the glass (the window's own wall on the left and in front, a
 * wall on the right, a ceiling, a floor, a wall behind the eye), plaster (the floor in the below's
 * albedo) under the same soft light. The window's opening is left as its wall here: the composite
 * draws the window itself analytic over it (room.mjs missRadiance), and the light's disc too.
 * License: GPL-3.0-or-later.
 */

/** The map's size (texels) and its mips (64, 32, 16, 8, 4). */
export const ENV_SIZE = 64;
export const ENV_MIPS = 5;

export const ENV = `
struct EnvPass { lset: u32, size: f32, pad0: f32, pad1: f32 };
@group(1) @binding(0) var<uniform> EP: EnvPass;

/** The room's unseen rest along d from o: the nearest of its box's planes (the window's wall, a right wall, the ceiling, the floor, the wall behind the eye), lit by the room's soft light. */
fn restBox(o: vec3f, d: vec3f, ls: u32) -> vec3f {
  var tB = BIG;
  var nB = vec3f(0.0, 1.0, 0.0);
  var isFloor = false;
  let far = U.bake0.y;
  // the ceiling and the floor (the bake's reach up and down)
  if (d.y > 1e-5) { let t = (U.bake0.z - o.y) / d.y; if (t > 0.0 && t < tB) { tB = t; nB = vec3f(0.0, -1.0, 0.0); isFloor = false; } }
  if (d.y < -1e-5) { let t = (U.bake0.w - o.y) / d.y; if (t > 0.0 && t < tB) { tB = t; nB = vec3f(0.0, 1.0, 0.0); isFloor = true; } }
  // the right wall and the wall behind the eye (the bake's reach across)
  if (d.x > 1e-5) { let t = (far - o.x) / d.x; if (t > 0.0 && t < tB) { tB = t; nB = vec3f(-1.0, 0.0, 0.0); isFloor = false; } }
  if (d.z > 1e-5) { let t = (far - o.z) / d.z; if (t > 0.0 && t < tB) { tB = t; nB = vec3f(0.0, 0.0, -1.0); isFloor = false; } }
  // the window's wall (its plane, facing into the room)
  let wn = U.win1.xyz;
  let dn = dot(d, wn);
  if (dn < -1e-5) { let t = dot(U.win0.xyz - o, wn) / dn; if (t > 0.0 && t < tB) { tB = t; nB = wn; isFloor = false; } }
  if (tB >= BIG) { return U.lights[ls].sky.rgb; }
  let p = o + tB * d;
  let alb = select(U.roomA.rgb, U.roomC.rgb, isFloor);
  return alb * roomIrradiance(p + 0.5 * nB, nB, ls);
}

@fragment fn fsEnv(@builtin(position) fc: vec4f) -> @location(0) vec4f {
  let ls = EP.lset;
  let d = octDecode(fc.xy / EP.size);
  let o = vec3f(0.0, 0.0, 0.0);
  let rh = roomHit(o, d, 0.0);
  var c: vec3f;
  if (rh.hit) {
    var alb = U.roomA.rgb;
    if (rh.kind == 1u || rh.kind == 3u) { alb = U.roomB.rgb; }
    if (rh.kind == 2u) { alb = U.roomC.rgb * exp(-U.room.w * (U.geo2.x - rh.p.y) / U.roomC.w); }
    c = alb * (directLight(rh.p, rh.n, ls) + roomIrradiance(rh.p, rh.n, ls));
  } else {
    c = restBox(o, d, ls);
  }
  return vec4f(c, 1.0);
}
`;
