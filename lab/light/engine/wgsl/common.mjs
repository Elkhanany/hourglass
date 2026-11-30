/*
 * Hourglass light engine — WGSL shared by every pass: the precision alias, the frame's uniforms
 * (laid out once, here, for both sides: the WGSL struct and the JS offsets come from one list), the
 * OPTICS bits, colour (sRGB, luminance), hashes and noise. Strings only: no fetch at run time.
 * License: GPL-3.0-or-later.
 */

/**
 * The precision alias (plan B.5 rule 9): colours and light sums are written in `hf`, f32 unless the
 * device has shader-f16 and the quality asks for f16 (R2 decides on the phone). Ray roots stay f32.
 */
export function header(f16) {
  return f16 ? 'enable f16;\nalias hf = f16;\n' : 'alias hf = f32;\n';
}

/**
 * The glass's optics, one bit each (an `override` of the composite: step 2 compiles a subset, step
 * 3 sets more, the still renderer sets all; plan B.2). The core (this step's A2a) draws none of
 * them: the walls' Fresnel and absorption, straight through. A2b gives each its terms.
 */
export const OPTICS = Object.freeze({
  REFRACT: 1,       // the sand and the room bent through the walls
  OUTER: 2,         // the outer surface's reflection
  INNER: 4,         // inner reflections
  TIR: 8,           // the bright bands of total internal reflection along the edges
  DISPERSION: 16,   // three offsets at the rim
  SAND_TINT: 32,    // the sand's tinted shadow
  CAUSTICS: 64,     // light through and off the glass on the table and the wall
  ENV: 128,         // the small reflection environment
  EXCESS: 256       // the HDR excess (glints above white)
});
export const OPTICS_ALL = Object.values(OPTICS).reduce((a, b) => a | b, 0);
/** Named sets of bits: the core, step 2's subset, step 3's, all (the stills). */
export const OPTICS_LEVELS = Object.freeze({
  core: 0,
  step2: OPTICS.REFRACT | OPTICS.OUTER | OPTICS.CAUSTICS | OPTICS.ENV,
  step3: OPTICS_ALL & ~OPTICS.EXCESS,
  all: OPTICS_ALL
});
export function opticsBits(o) {
  if (typeof o === 'number' && Number.isInteger(o) && o >= 0 && (o & ~OPTICS_ALL) === 0) return o;
  if (typeof o === 'string' && Object.prototype.hasOwnProperty.call(OPTICS_LEVELS, o)) return OPTICS_LEVELS[o];
  throw new Error(`light: no optics "${o}" (a level: ${Object.keys(OPTICS_LEVELS).join(', ')}; or bits within ${OPTICS_ALL})`);
}
const OPTICS_WGSL = Object.entries(OPTICS).map(([k, v]) => `const OPT_${k}: u32 = ${v}u;`).join('\n');

/**
 * The frame's uniforms: every field a vec4f (no padding rules to get wrong). The light block is
 * per light set (A, B: the look fade's two), the same fields for each.
 */
export const FRAME_FIELDS = [
  ['tgt', 'target w, h (device px); its CSS w, h'],
  ['cam', 'camera cx, cy (CSS px), s (CSS px a cell), roll'],
  ['cam2', 'obliqueness k, cos roll, sin roll, the edge band (CSS px)'],
  ['gls', 'glass x, y (room cells), theta, k'],
  ['gls2', 'cos theta, sin theta, 1 / k, sandTurned (0 or 1)'],
  ['sandMap', 'sand layer: texels a cell x, y; centre x0, y0 (texels)'],
  ['sandSz', 'sand layer w, h (texels); occupancy rows; the sand layer is set (0 or 1)'],
  ['alpha', 'alpha: glass, sand, spill, shadow'],
  ['edge', 'edge colour (sRGB, 0-1), dither on (0 or 1)'],
  ['geo', 'glass R, HB, wall, q (cells)'],
  ['geo2', "table's y, the frame (0 none, 1 frame, 2 ring), parts, the glass's bounding radius (cells)"],
  ['absorb', 'glass absorption a cell (rgb); contact shade share'],
  ['room', "wall z, table front z, the nosing's radius, below's shade a cell"],
  ['roomA', 'wall albedo (linear rgb), plaster texture'],
  ['roomB', 'table albedo (linear rgb), stone texture'],
  ['roomC', 'below albedo (linear rgb), cells a room unit (q)'],
  ['bake0', 'the bake: x from, x to (cells); the wall up to y; the front down to y'],
  ['bake1', "the bake: the table's z from, z to; the atlas's split rows (wall / table, table / front) as shares"],
  ['win0', "the window's centre (cells), columns of panes"],
  ['win1', "the window's normal (into the room), rows of panes"],
  ['win2', "the window's width axis, the bars' half-width (cells)"],
  ['win3', "the window's up axis, the frame's width (cells)"],
  ['win4', "the window's half-width and half-height (cells), the open share, -"],
  ['mixT', "the second light set's share, time (s), optics bits, sets in use (1 or 2)"],
  ['mat0', "the frame's finish: base (linear rgb), roughness"],
  ['mat1', "the frame's finish: metal, grain; -; -"],
  ['sandCol', "the sand's mean colour (linear rgb), its glow's strength"],
  ['spill', 'the spill: x from, x to (cells), bins, its depth (cells)'],
  ['frm', "the frame: the slab's half-width and height; the ring's half-width and height (cells)"]
];
export const LIGHT_FIELDS = [
  ['dir', 'toward the light, E'],
  ['col', 'colour (linear), disc (rad)'],
  ['sky', "the sky's radiance through the window, veil"],
  ['tone0', 'bounce, exposure, knee, white'],
  ['tone1', 'white balance (rgb), blue shift'],
  ['pen', "tan of the light's angular radius with the veil, the direct share, the window's penumbra stretch along its width and height"],
  ['sm0', "its shadow map: origin (cells), half extent"],
  ['sm1', "its shadow map: across axis, texel (cells)"],
  ['sm2', "its shadow map: up axis, made (0 or 1)"]
];
export const LIGHT_VEC4 = LIGHT_FIELDS.length;
/** Offsets (in floats) of each field in the uniform buffer, and the light blocks after them. */
export const FRAME_AT = Object.fromEntries(FRAME_FIELDS.map(([n], i) => [n, 4 * i]));
export const LIGHT_AT = Object.fromEntries(LIGHT_FIELDS.map(([n], i) => [n, 4 * i]));
export const LIGHTS_AT = 4 * FRAME_FIELDS.length;
export const FRAME_FLOATS = LIGHTS_AT + 2 * 4 * LIGHT_VEC4;
export const FRAME_BYTES = Math.ceil(FRAME_FLOATS * 4 / 256) * 256;

export const UNIFORMS = `
struct LightBlock {
${LIGHT_FIELDS.map(([n, c]) => `  ${n}: vec4f,   // ${c}`).join('\n')}
};
struct Frame {
${FRAME_FIELDS.map(([n, c]) => `  ${n}: vec4f,   // ${c}`).join('\n')}
  lights: array<LightBlock, 2>,
};
`;

/** What every pass binds in group 0: the frame, a linear sampler, the lathe tables and their records. */
export const GROUP0 = `
@group(0) @binding(0) var<uniform> U: Frame;
@group(0) @binding(1) var smp: sampler;
@group(0) @binding(2) var<storage, read> latheData: array<f32>;
@group(0) @binding(3) var<storage, read> latheRecs: array<vec4f>;
`;

export const COMMON = `
${OPTICS_WGSL}
const PI: f32 = 3.14159265358979;
const TAU: f32 = 6.28318530717959;
const BIG: f32 = 1e30;

fn sat(x: f32) -> f32 { return clamp(x, 0.0, 1.0); }
fn luma(c: vec3f) -> f32 { return dot(c, vec3f(0.2126, 0.7152, 0.0722)); }

/** sRGB's transfer: linear light to the encoded value, and back. */
fn srgbEncode(c: vec3<hf>) -> vec3<hf> {
  let lo = c * hf(12.92);
  let hi = hf(1.055) * pow(max(c, vec3<hf>(hf(0.0031308))), vec3<hf>(hf(1.0 / 2.4))) - vec3<hf>(hf(0.055));
  return select(hi, lo, c <= vec3<hf>(hf(0.0031308)));
}
fn srgbDecode(c: vec3f) -> vec3f {
  let lo = c / 12.92;
  let hi = pow((max(c, vec3f(0.04045)) + vec3f(0.055)) / 1.055, vec3f(2.4));
  return select(hi, lo, c <= vec3f(0.04045));
}

/** A small integer hash (PCG) and two uniform numbers from a pixel. */
fn pcg(v: u32) -> u32 {
  let s = v * 747796405u + 2891336453u;
  let w = ((s >> ((s >> 28u) + 4u)) ^ s) * 277803737u;
  return (w >> 22u) ^ w;
}
fn hash2(p: vec2u, seed: u32) -> f32 { return f32(pcg(p.x ^ pcg(p.y ^ pcg(seed)))) * (1.0 / 4294967296.0); }

/** Value noise in 2-D, smooth, about [-1, 1]. */
fn vnoise(p: vec2f) -> f32 {
  let i = floor(p);
  let f = p - i;
  let w = f * f * (3.0 - 2.0 * f);
  let ii = vec2u(vec2i(i) + vec2i(1 << 20));
  let a = hash2(ii, 17u);
  let b = hash2(ii + vec2u(1u, 0u), 17u);
  let c = hash2(ii + vec2u(0u, 1u), 17u);
  let d = hash2(ii + vec2u(1u, 1u), 17u);
  return 2.0 * mix(mix(a, b, w.x), mix(c, d, w.x), w.y) - 1.0;
}
/** A few octaves of it, the finer ones faded out where a pixel is wider than their grain (fp: room units a pixel). */
fn fbm(p: vec2f, fp: f32) -> f32 {
  var s = 0.0;
  var a = 0.5;
  var q = p;
  for (var i = 0; i < 4; i++) {
    let fade = 1.0 - smoothstep(0.25, 0.6, fp * exp2(f32(i)));
    s += a * vnoise(q) * fade;
    q = q * 2.03 + vec2f(17.1, 9.7);
    a *= 0.5;
  }
  return s;
}

/** Schlick's Fresnel reflectance of glass (n 1.5) at cos theta. */
fn fresnel(c: f32) -> f32 {
  let m = 1.0 - sat(c);
  let m2 = m * m;
  return 0.04 + 0.96 * m2 * m2 * m;
}

/** The share of a disc of radius 1 on one side of a line at signed distance c (-1 none, 1 all). */
fn discCut(c: f32) -> f32 {
  let x = clamp(c, -1.0, 1.0);
  return 0.5 + (x * sqrt(max(0.0, 1.0 - x * x)) + asin(x)) / PI;
}
/** How much of a light's disc (radius w) seen through an opening [-h, h] at x gets through. */
fn throughSpan(x: f32, h: f32, w: f32) -> f32 {
  return max(0.0, discCut((h - x) / w) - discCut((-h - x) / w));
}

/** The glass frame <-> the room frame, by the pose (plan B.2): turned clockwise by theta, scaled by k about the glass's centre. */
fn roomToGlassP(p: vec3f) -> vec3f {
  let d = vec3f(p.x - U.gls.x, p.y - U.gls.y, p.z) * U.gls2.z;
  return vec3f(d.x * U.gls2.x - d.y * U.gls2.y, d.x * U.gls2.y + d.y * U.gls2.x, d.z);
}
fn roomToGlassD(d: vec3f) -> vec3f {
  return vec3f(d.x * U.gls2.x - d.y * U.gls2.y, d.x * U.gls2.y + d.y * U.gls2.x, d.z);
}
fn glassToRoomP(p: vec3f) -> vec3f {
  let c = U.gls2.x; let s = U.gls2.y; let k = U.gls.w;
  return vec3f(U.gls.x + k * (p.x * c + p.y * s), U.gls.y + k * (-p.x * s + p.y * c), k * p.z);
}
fn glassToRoomD(d: vec3f) -> vec3f {
  let c = U.gls2.x; let s = U.gls2.y;
  return vec3f(d.x * c + d.y * s, -d.x * s + d.y * c, d.z);
}
`;

export const FULLSCREEN = `
@vertex fn vsFull(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  let p = vec2f(f32((i << 1u) & 2u), f32(i & 2u));
  return vec4f(p * 2.0 - 1.0, 0.0, 1.0);
}
`;
