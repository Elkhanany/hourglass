/*
 * Hourglass light engine — the room (plan B.1, B.2): the plaster wall, the stone table with its
 * rounded front edge and its front face going down, the window's light (analytic wherever it falls:
 * the panes and bars, a penumbra growing with the distance to the window and with the veil), the
 * smooth bake's atlas and the shadow maps as the composite reads them. All in room cells (the glass
 * frame at home); the scene's room units are turned into cells by q in light.mjs.
 * License: GPL-3.0-or-later.
 */

/** The smooth bake's atlas: one texture, three regions (the wall, the table's top, its front), rows top to bottom. */
export const ATLAS = Object.freeze({ w: 256, wallRows: 256, tableRows: 128, frontRows: 64, get h() { return this.wallRows + this.tableRows + this.frontRows; } });

/** The room's planes and the light through the window: what every pass may need (uniforms only). */
export const ROOM_GEOMETRY = `
const ATLAS_W: f32 = ${ATLAS.w}.0;
const ATLAS_H: f32 = ${ATLAS.h}.0;
const WALL_ROWS: f32 = ${ATLAS.wallRows}.0;
const TABLE_ROWS: f32 = ${ATLAS.tableRows}.0;
const FRONT_ROWS: f32 = ${ATLAS.frontRows}.0;

/** kind: 0 the wall, 1 the table's top, 2 its front (and below), 3 the rounded edge between them. */
struct RoomHit { t: f32, p: vec3f, n: vec3f, kind: u32, hit: bool };

/** The first room surface along o + t d (t > tA). d need not be a unit vector. */
fn roomHit(o: vec3f, d: vec3f, tA: f32) -> RoomHit {
  var h: RoomHit;
  h.hit = false; h.t = BIG; h.kind = 0u; h.p = o; h.n = vec3f(0.0, 0.0, 1.0);
  let zw = U.room.x;
  let zf = U.room.y;
  let r = U.room.z;
  let yt = U.geo2.x;
  // the wall
  if (d.z < 0.0) {
    let t = (zw - o.z) / d.z;
    let p = o + t * d;
    if (t > tA && t < h.t && p.y >= yt) { h.t = t; h.p = p; h.n = vec3f(0.0, 0.0, 1.0); h.kind = 0u; h.hit = true; }
  }
  // the table's top, up to the rounded edge
  if (d.y < 0.0) {
    let t = (yt - o.y) / d.y;
    let p = o + t * d;
    if (t > tA && t < h.t && p.z >= zw && p.z <= zf - r) { h.t = t; h.p = p; h.n = vec3f(0.0, 1.0, 0.0); h.kind = 1u; h.hit = true; }
  }
  // its front, below the rounded edge
  if (d.z < 0.0) {
    let t = (zf - o.z) / d.z;
    let p = o + t * d;
    if (t > tA && t < h.t && p.y <= yt - r) { h.t = t; h.p = p; h.n = vec3f(0.0, 0.0, 1.0); h.kind = 2u; h.hit = true; }
  }
  // the rounded edge: a quarter cylinder along x
  if (r > 0.0) {
    let c = vec2f(yt - r, zf - r);
    let q = vec2f(o.y, o.z) - c;
    let e = vec2f(d.y, d.z);
    let A = dot(e, e);
    let B = 2.0 * dot(q, e);
    let C = dot(q, q) - r * r;
    let disc = B * B - 4.0 * A * C;
    if (A > 0.0 && disc >= 0.0) {
      let sq = sqrt(disc);
      let ts = array<f32, 2>((-B - sq) / (2.0 * A), (-B + sq) / (2.0 * A));
      for (var i = 0; i < 2; i++) {
        let t = ts[i];
        let p = o + t * d;
        if (t > tA && t < h.t && p.y >= c.x && p.z >= c.y) {
          h.t = t; h.p = p; h.n = normalize(vec3f(0.0, p.y - c.x, p.z - c.y)); h.kind = 3u; h.hit = true;
          break;
        }
      }
    }
  }
  return h;
}

/**
 * How much of the light's disc a room point sees through the window's panes (0 to 1): the ray
 * toward the light crosses the window's plane at distance t; there every edge of the opening and of
 * the bars is softened by the disc seen from the point (t tan(angular radius), stretched by the
 * plane's slant along its width and its height).
 */
fn windowLight(p: vec3f, set: u32) -> f32 {
  let lb = U.lights[set];
  let L = lb.dir.xyz;
  let n = U.win1.xyz;
  let ln = dot(L, n);
  if (ln > -1e-4) { return 0.0; }
  let t = dot(U.win0.xyz - p, n) / ln;
  if (t <= 0.0) { return 0.0; }
  let hp = p + t * L - U.win0.xyz;
  let a = dot(hp, U.win2.xyz);
  let b = dot(hp, U.win3.xyz);
  let wu = max(t * lb.pen.x * lb.pen.z, 1e-3);
  let wv = max(t * lb.pen.x * lb.pen.w, 1e-3);
  let hu = max(U.win4.x - U.win3.w, 0.0);
  let hv = max(U.win4.y - U.win3.w, 0.0);
  var s = throughSpan(a, hu, wu) * throughSpan(b, hv, wv);
  let bar = U.win2.w;
  let cols = U.win0.w;
  let rows = U.win1.w;
  if (s > 0.0 && bar > 0.0) {
    if (cols > 1.5) {
      let pw = 2.0 * hu / cols;
      let x = a + hu;
      let k = clamp(round(x / pw), 1.0, cols - 1.0);
      s *= 1.0 - throughSpan(x - k * pw, bar, wu);
    }
    if (rows > 1.5) {
      let ph = 2.0 * hv / rows;
      let y = b + hv;
      let k = clamp(round(y / ph), 1.0, rows - 1.0);
      s *= 1.0 - throughSpan(y - k * ph, bar, wv);
    }
  }
  return s;
}

/** The direct light a room point with normal nrm gets from the set's sun or moon through the window (no casters). */
fn directLight(p: vec3f, nrm: vec3f, set: u32) -> vec3f {
  let lb = U.lights[set];
  let ndl = dot(nrm, lb.dir.xyz);
  if (ndl <= 0.0) { return vec3f(0.0); }
  return lb.col.rgb * (lb.dir.w * lb.pen.y * ndl * windowLight(p, set));
}

/** The bake atlas's uv for a room hit. */
fn bakeUV(h: RoomHit) -> vec2f {
  let u = clamp((h.p.x - U.bake0.x) / (U.bake0.y - U.bake0.x) * ATLAS_W, 0.5, ATLAS_W - 0.5) / ATLAS_W;
  let yt = U.geo2.x;
  var row: f32;
  if (h.kind == 0u) {
    row = clamp((U.bake0.z - h.p.y) / (U.bake0.z - yt) * WALL_ROWS, 0.5, WALL_ROWS - 0.5);
  } else if (h.kind == 2u) {
    row = WALL_ROWS + TABLE_ROWS + clamp((yt - h.p.y) / (yt - U.bake0.w) * FRONT_ROWS, 0.5, FRONT_ROWS - 0.5);
  } else {
    row = WALL_ROWS + clamp((h.p.z - U.bake1.x) / (U.bake1.y - U.bake1.x) * TABLE_ROWS, 0.5, TABLE_ROWS - 0.5);
  }
  return vec2f(u, row / ATLAS_H);
}
`;

/** The room's look and what reads the bake and the shadow maps (the composite only). */
export const ROOM_SHADING = `
/** The room's albedo at a hit, plaster and stone (fp: room units a pixel, to fade the finest grain). */
fn roomAlbedo(h: RoomHit, fp: f32) -> vec3f {
  let q = U.roomC.w;
  if (h.kind == 0u) {
    // plaster: broad, soft mottling and a fine trowelled grain
    let s = h.p.xy / q;
    let m = fbm(s / 90.0, fp / 90.0) * 0.7 + fbm(s / 7.0 + vec2f(3.1, 1.7), fp / 7.0) * 0.3;
    return U.roomA.rgb * (1.0 + U.roomA.w * m);
  }
  if (h.kind == 2u) {
    // the table's front face, deepening in shade below the edge
    let s = vec2f(h.p.x, h.p.y) / q;
    let m = fbm(s / 22.0, fp / 22.0);
    return U.roomC.rgb * (1.0 + U.roomB.w * 0.6 * m) * exp(-U.room.w * (U.geo2.x - h.p.y) / q);
  }
  // stone: long, soft veins and a fine speckle
  let s = vec2f(h.p.x, h.p.z) / q;
  let v = fbm(vec2f(s.x / 160.0, s.y / 60.0) + 0.35 * vec2f(fbm(s / 70.0, fp / 70.0), 0.0), fp / 60.0);
  let veins = 1.0 - 0.6 * exp(-abs(v) * 14.0);
  let speck = fbm(s / 2.5, fp / 2.5);
  return U.roomB.rgb * (1.0 + U.roomB.w * (0.7 * (veins - 0.75) + 0.3 * speck));
}

/** The set's shadow map at a receiver (rgb: what the glass, the sand and the frame let through). */
fn shadowAt(p: vec3f, set: u32) -> vec3f {
  let lb = U.lights[set];
  if (lb.sm2.w < 0.5 || U.alpha.w <= 0.0) { return vec3f(1.0); }
  let q = p - lb.sm0.xyz;
  let uv = vec2f(dot(q, lb.sm1.xyz), dot(q, lb.sm2.xyz)) / (2.0 * lb.sm0.w) + 0.5;
  if (any(uv < vec2f(0.0)) || any(uv > vec2f(1.0))) { return vec3f(1.0); }
  var s: vec3f;
  if (set == 0u) { s = textureSampleLevel(shadowA, smp, uv, 0.0).rgb; }
  else { s = textureSampleLevel(shadowB, smp, uv, 0.0).rgb; }
  return mix(vec3f(1.0), s, U.alpha.w);
}

/** The set's smooth bake at a room hit: irradiance (rgb) and the contact shade of the glass at home (a). */
fn bakeAt(h: RoomHit, set: u32) -> vec4f {
  let uv = bakeUV(h);
  if (set == 0u) { return textureSampleLevel(bakeA, smp, uv, 0.0); }
  return textureSampleLevel(bakeB, smp, uv, 0.0);
}

/** The light leaving a room point toward the eye (linear; diffuse, the 1 / pi folded into E). */
fn roomRadiance(h: RoomHit, set: u32, fp: f32) -> vec3f {
  let alb = roomAlbedo(h, fp);
  let direct = directLight(h.p, h.n, set) * shadowAt(h.p, set);
  let bk = bakeAt(h, set);
  let ao = mix(1.0, bk.a, U.absorb.w);
  return alb * (direct + bk.rgb * ao);
}
`;
