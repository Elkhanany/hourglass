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
      var ts = array<f32, 2>((-B - sq) / (2.0 * A), (-B + sq) / (2.0 * A));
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
 * How much of a disc of directions about dir (angular radius atan(tanA)) a room point sees through
 * the window's panes (0 to 1): the ray along dir crosses the window's plane at distance t; there
 * every edge of the opening and of the bars is softened by the disc seen from the point (t tanA,
 * stretched by the plane's slant along its width (ju) and its height (jv)). The light's disc
 * (windowLight), a mirror's lobe (windowShare) or a rough metal's alike.
 */
fn windowSpan(p: vec3f, dir: vec3f, tanA: f32, ju: f32, jv: f32) -> f32 {
  let n = U.win1.xyz;
  let ln = dot(dir, n);
  if (ln > -1e-4) { return 0.0; }
  let t = dot(U.win0.xyz - p, n) / ln;
  if (t <= 0.0) { return 0.0; }
  let hp = p + t * dir - U.win0.xyz;
  let a = dot(hp, U.win2.xyz);
  let b = dot(hp, U.win3.xyz);
  let wu = max(t * tanA * ju, 1e-3);
  let wv = max(t * tanA * jv, 1e-3);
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

/** How far a disc of directions about dir spreads across the window's width and height per unit of distance and of angle (light.mjs penumbraStretch, here for any direction). */
fn windowStretch(dir: vec3f) -> vec2f {
  let n = U.win1.xyz;
  let ln = dot(dir, n);
  if (abs(ln) < 1e-6) { return vec2f(1.0); }
  let q1 = normalize(cross(dir, select(vec3f(1.0, 0.0, 0.0), vec3f(0.0, 1.0, 0.0), abs(dir.y) < 0.9)));
  let q2 = cross(dir, q1);
  let m1 = q1 - dir * (dot(q1, n) / ln);
  let m2 = q2 - dir * (dot(q2, n) / ln);
  return vec2f(length(vec2f(dot(m1, U.win2.xyz), dot(m2, U.win2.xyz))), length(vec2f(dot(m1, U.win3.xyz), dot(m2, U.win3.xyz))));
}

/** How much of the light's disc a room point sees through the window's panes (0 to 1): its penumbra grows with the distance to the window and with the veil. */
fn windowLight(p: vec3f, ls: u32) -> f32 {
  let lb = U.lights[ls];
  return windowSpan(p, lb.dir.xyz, lb.pen.x, lb.pen.z, lb.pen.w);
}
/** How much of a lobe about d (angular width tanB) a room point sees through the window's panes: the window's image in a mirror or a metal. */
fn windowShare(p: vec3f, d: vec3f, tanB: f32) -> f32 {
  let st = windowStretch(d);
  return windowSpan(p, d, tanB, st.x, st.y);
}
/** What is seen through the window's panes: the sky, and a veiled window's glow (the bake's own). */
fn skyWin(ls: u32) -> vec3f {
  let lb = U.lights[ls];
  return lb.sky.rgb + lb.col.rgb * (lb.dir.w * 0.07 * lb.sky.w);
}

/** The direct light a room point with normal nrm gets from the set's sun or moon through the window (no casters). */
fn directLight(p: vec3f, nrm: vec3f, ls: u32) -> vec3f {
  let lb = U.lights[ls];
  let ndl = dot(nrm, lb.dir.xyz);
  if (ndl <= 0.0) { return vec3f(0.0); }
  return lb.col.rgb * (lb.dir.w * lb.pen.y * ndl * windowLight(p, ls));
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

/**
 * The room's soft light at any point (the bake's per texel; the reflection environment's and the
 * frame's parts' too): irradiance with the 1 / pi folded in, from the sky through the window's
 * opening, the sun's patches on the wall and the table, the room's general fill, the sand's glow.
 */
export const ROOM_LIGHT = `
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

/** The soft light (irradiance, 1 / pi folded in) a point with normal n gets from the room: the sky through the window, the sun's patches bouncing back, the general fill (the light bounced about the room's unseen rest: a white room with a big window is bright in its shade, about a third of the sun's light and the sky's), the sand's glow. */
fn roomIrradiance(p: vec3f, n: vec3f, ls: u32) -> vec3f {
  let lb = U.lights[ls];
  var irr = skyWin(ls) * (polyFF(p, n, windowCorners(), 4u) * U.win4.z);
  irr += lb.tone0.x * (bounceFrom(p, n, ls) + 0.35 * lb.col.rgb * (lb.dir.w * lb.pen.y) + 0.4 * lb.sky.rgb);
  return irr + glowAt(p, n, ls);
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
fn shadowAt(p: vec3f, ls: u32) -> vec3f {
  let lb = U.lights[ls];
  if (lb.sm2.w < 0.5 || U.alpha.w <= 0.0) { return vec3f(1.0); }
  let q = p - lb.sm0.xyz;
  let uv = vec2f(dot(q, lb.sm1.xyz), dot(q, lb.sm2.xyz)) / (2.0 * lb.sm0.w) + 0.5;
  if (any(uv < vec2f(0.0)) || any(uv > vec2f(1.0))) { return vec3f(1.0); }
  var s: vec3f;
  if (ls == 0u) { s = textureSampleLevel(shadowA, smp, uv, 0.0).rgb; }
  else { s = textureSampleLevel(shadowB, smp, uv, 0.0).rgb; }
  return mix(vec3f(1.0), s, U.alpha.w);
}

/** The set's smooth bake at a room hit: irradiance (rgb) and the contact shade of the glass at home (a). */
fn bakeAt(h: RoomHit, ls: u32) -> vec4f {
  let uv = bakeUV(h);
  if (ls == 0u) { return textureSampleLevel(bakeA, smp, uv, 0.0); }
  return textureSampleLevel(bakeB, smp, uv, 0.0);
}

/**
 * The set's caustics at a room hit (the table's top or the wall; 0 elsewhere): what the glass bends
 * or mirrors there beyond the shadow map's straight light, as a share of the direct light (signed:
 * where the straight light does not land, it is taken back), the window's share in it. Two textures
 * a set: a refresh cross-fades from the older to the newer by ca2.y; a move fades both out and back
 * (ca2.x, with the veil's fade and alpha.shadow).
 */
fn causticAt(h: RoomHit, ls: u32) -> vec3f {
  if ((OPTICS & OPT_CAUSTICS) == 0u || h.kind > 1u) { return vec3f(0.0); }
  let lb = U.lights[ls];
  if (lb.ca1.w < 0.5 || lb.ca2.x <= 0.0) { return vec3f(0.0); }
  let tau = lb.ca0.y;
  let s = (h.p.x - lb.ca0.x) / tau;
  var r: f32;
  if (h.kind == 1u) { r = (lb.ca1.x - h.p.z) / tau; } else { r = lb.ca1.y + (h.p.y - lb.ca1.z) / tau; }
  if (s < 0.0 || r < 0.0 || s > lb.ca0.z || r > lb.ca0.w) { return vec3f(0.0); }
  let uv = vec2f(s, r) / lb.ca2.w;
  var a: vec3f;
  var b: vec3f;
  if (ls == 0u) { a = textureSampleLevel(causA0, smp, uv, 0.0).rgb; b = textureSampleLevel(causA1, smp, uv, 0.0).rgb; }
  else { a = textureSampleLevel(causB0, smp, uv, 0.0).rgb; b = textureSampleLevel(causB1, smp, uv, 0.0).rgb; }
  let newer = select(a, b, lb.ca2.z > 0.5);
  let older = select(b, a, lb.ca2.z > 0.5);
  return mix(older, newer, lb.ca2.y) * (lb.ca2.x * U.alpha.w);
}

/** The direct light at a room hit: the sun or the moon through the window, past the casters (the shadow map's straight light), and what the glass bends or mirrors there (its caustics). */
fn directLit(h: RoomHit, ls: u32) -> vec3f {
  let lb = U.lights[ls];
  let ndl = dot(h.n, lb.dir.xyz);
  if (ndl <= 0.0) { return vec3f(0.0); }
  let e = lb.col.rgb * (lb.dir.w * lb.pen.y * ndl);
  return e * max(windowLight(h.p, ls) * shadowAt(h.p, ls) + causticAt(h, ls), vec3f(0.0));
}

/** The light a room point gets (linear irradiance, the 1 / pi folded into E): the direct light past the casters with the caustics, the bake's soft light under the contact shade. */
fn roomLight(h: RoomHit, ls: u32) -> vec3f {
  let bk = bakeAt(h, ls);
  let ao = mix(1.0, bk.a, U.absorb.w);
  return directLit(h, ls) + bk.rgb * ao;
}
/** The light leaving a room point toward the eye (linear; diffuse). fp: room units a pixel, to fade the finest grain. */
fn roomRadiance(h: RoomHit, ls: u32, fp: f32) -> vec3f {
  return roomAlbedo(h, fp) * roomLight(h, ls);
}
/** The room's plain albedo by its plane (no grain): as a reflection or a far look sees it. */
fn roomPlain(h: RoomHit) -> vec3f {
  if (h.kind == 0u) { return U.roomA.rgb; }
  if (h.kind == 2u) { return U.roomC.rgb * exp(-U.room.w * (U.geo2.x - h.p.y) / U.roomC.w); }
  return U.roomB.rgb;
}

/** The set's reflection environment along d (the room's soft rest, from the glass's home), at a mip for a lobe's width. */
fn envAt(d: vec3f, lod: f32, ls: u32) -> vec3f {
  let uv = octEncode(d);
  if (ls == 0u) { return textureSampleLevel(envA, smp, uv, lod).rgb; }
  return textureSampleLevel(envB, smp, uv, lod).rgb;
}
/** The room's unmodelled rest along d (the ceiling, the side walls, the wall behind the eye): the environment (ENV), or without it the room's general fill on plaster. s: the lobe's width (rad). */
fn restRadiance(d: vec3f, s: f32, ls: u32) -> vec3f {
  let lb = U.lights[ls];
  if ((OPTICS & OPT_ENV) != 0u && lb.env.x > 0.5) {
    let lod = clamp(log2(max(s, 1e-4) / U.optx.w), 0.0, lb.env.z - 1.0);
    return envAt(d, lod, ls);
  }
  return U.roomA.rgb * lb.tone0.x * (0.35 * lb.col.rgb * (lb.dir.w * lb.pen.y) + 0.4 * lb.sky.rgb);
}
/**
 * What a ray from p along d sees once it leaves the room's modelled planes, over a lobe of width s
 * (rad: a mirror's pixel, a metal's or a lacquer's roughness): the window's panes (the sky, analytic,
 * as sharp as the lobe, brightened by the light state's windowSeen: the bright outdoors beyond it, as
 * the glass and the metals mirror it), the room's rest about them, and the sun's (or the moon's) disc
 * spread over the lobe, seen through the window from p, times vis (what blocks the light at p).
 */
fn missRadiance(p: vec3f, d: vec3f, s: f32, vis: vec3f, ls: u32) -> vec3f {
  let lb = U.lights[ls];
  let ws = windowShare(p, d, tan(min(2.0 * s, 1.2)));
  var c = ws * skyWin(ls) * lb.env.w + (1.0 - ws) * restRadiance(d, s, ls);
  let a = 0.5 * atan(lb.pen.x);
  let sl = sqrt(a * a + s * s);
  let dl = d - lb.dir.xyz;
  let c2 = dot(dl, dl);
  if (c2 < 36.0 * sl * sl) {
    c += lb.col.rgb * (lb.dir.w * lb.pen.y * PI * lobe(c2, sl) * windowLight(p, ls)) * vis;
  }
  return c;
}
/** A frame's part as a reflection sees it: its finish, lit plainly (no shine, no grain). */
fn partFlat(p: vec3f, n: vec3f, ls: u32) -> vec3f {
  let lb = U.lights[ls];
  let amb = lb.sky.rgb * (0.55 + 0.45 * n.y) + 0.08 * lb.tone0.x * lb.col.rgb * lb.dir.w;
  return U.mat0.rgb * (directLight(p, n, ls) + amb);
}
/** What a reflected ray from p along d sees (room frame, lobe width s): a frame's part, a room plane (plainly), or past them the window, the room's rest and the light's disc. */
fn envRadiance(p: vec3f, d: vec3f, s: f32, ls: u32) -> vec3f {
  let rh = roomHit(p, d, 0.05);
  let tEnd = select(1e7, rh.t, rh.hit);
  let ph = partsHit(p, d, 0.05, tEnd);
  if (ph.hit) { return partFlat(p + ph.t * d, ph.n, ls); }
  if (rh.hit) { return roomPlain(rh) * roomLight(rh, ls); }
  return missRadiance(p, d, s, vec3f(1.0), ls);
}
`;
