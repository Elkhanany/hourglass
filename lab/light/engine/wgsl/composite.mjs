/*
 * Hourglass light engine — the composite (plan B.2, "Blending as today", "One canvas"): one
 * full-screen pass that draws the whole picture each time something changed. Per pixel:
 *   the camera's ray (oblique, turned by the roll); the room, the frame's parts and the glass in
 *   depth; through the glass, today's layering and today's blending space: what lies behind the back
 *   walls in linear light, tone-mapped and encoded; the sand layer over it in sRGB-encoded space as
 *   the browser composites #c-gpu today (src + dst (1 - a), clamped: the layer can hold rgb > a);
 *   the front walls' light and what they let through over that, as today's front glass layer; the
 *   cracks; the HDR excess last (A2b). Two light sets cross-fade (the look fade). The assembly (glass,
 *   frame, sand) fades over the room by alpha.glass, the sand by alpha.sand. Then the edge rule in
 *   screen space: the room fades into the look's edge colour over the top and bottom band, the
 *   outermost rows exactly the edge and undithered, whatever the camera and the light; then a
 *   triangular dither of one 8-bit level.
 * License: GPL-3.0-or-later.
 */

export const COMPOSITE = `
/**
 * Tests only (light-gpu): the colour written unclamped, and a NaN or an infinity met on the way (the room's, a
 * part's or the glass's light, the sand, what the tone map is given and gives) written as -1000: min and max
 * would hide a NaN (they may return the other operand), and a compiler may assume there are none, so they are
 * found by their bits.
 */
override RAW_OUT: bool = false;
var<private> nanSeen: bool;
fn badBits(x: f32) -> bool { return (bitcast<u32>(x) & 0x7f800000u) == 0x7f800000u; }
fn chk3(x: vec3f) -> vec3f {
  if (RAW_OUT && (badBits(x.x) || badBits(x.y) || badBits(x.z))) { nanSeen = true; }
  return x;
}

@group(1) @binding(0) var sandTex: texture_2d<f32>;
@group(1) @binding(1) var bakeA: texture_2d<f32>;
@group(1) @binding(2) var bakeB: texture_2d<f32>;
@group(1) @binding(3) var shadowA: texture_2d<f32>;
@group(1) @binding(4) var shadowB: texture_2d<f32>;
@group(1) @binding(5) var cracksTex: texture_2d<f32>;
@group(1) @binding(6) var<storage, read> spillBins: array<f32>;

struct Ray { o: vec3f, d: vec3f };

/** The camera's ray through a point of the screen (CSS px): the room points that land there, from in front of everything. */
fn cameraRay(css: vec2f) -> Ray {
  let u = (css.x - U.cam.x) / U.cam.z;
  let v = -(css.y - U.cam.y) / U.cam.z;
  let cr = U.cam2.y;
  let sr = U.cam2.z;
  let u0 = u * cr - v * sr;
  let v0 = u * sr + v * cr;
  let k = U.cam2.x;
  let zs = max(U.room.y, U.geo2.w * U.gls.w) + 32.0;
  var r: Ray;
  r.o = vec3f(U.gls.x + u0, U.gls.y + v0 + k * zs, zs);
  r.d = normalize(vec3f(0.0, -k, -1.0));
  return r;
}

/** The look's tone map (a set's): white balance and exposure, the night's blue shift, a knee and a shoulder that reaches 1 at white. */
fn shoulder(c: vec3<hf>, k: hf) -> vec3<hf> {
  let s = hf(1.0) - k;
  return select(vec3<hf>(hf(1.0)) - s * exp(-(c - vec3<hf>(k)) / s), c, c <= vec3<hf>(k));
}
fn toneMap(x: vec3f, ls: u32) -> vec3<hf> {
  let lb = U.lights[ls];
  var c = vec3<hf>(chk3(x * lb.tone1.rgb * lb.tone0.y));
  let bs = hf(lb.tone1.w);
  if (bs > hf(0.0)) {
    let Y = dot(c, vec3<hf>(hf(0.2126), hf(0.7152), hf(0.0722)));
    c = mix(c, Y * vec3<hf>(hf(0.80), hf(0.92), hf(1.25)), bs);
  }
  let k = hf(lb.tone0.z);
  let fw = shoulder(vec3<hf>(hf(lb.tone0.w)), k).x;
  return min(shoulder(max(c, vec3<hf>(hf(0.0))), k) / fw, vec3<hf>(hf(1.0)));
}
/** Linear light to the canvas's sRGB-encoded value, through the set's tone map. */
fn toneEncode(x: vec3f, ls: u32) -> vec3f {
  return chk3(vec3f(srgbEncode(toneMap(max(chk3(x), vec3f(0.0)), ls))));
}

/** Premultiplied src over dst, in the space they are in (sRGB-encoded here), clamped as the browser does. */
fn blendOver(dst: vec3f, src: vec4f) -> vec3f {
  return clamp(src.rgb + dst * (1.0 - src.a), vec3f(0.0), vec3f(1.0));
}

/** The sand layer at a uv (premultiplied, its alpha.sand applied; nothing outside it). */
fn sandAt(uv: vec2f) -> vec4f {
  if (any(uv < vec2f(0.0)) || any(uv > vec2f(1.0)) || U.sandSz.w < 0.5) { return vec4f(0.0); }
  return textureSampleLevel(sandTex, smp, uv, 0.0) * U.alpha.y;
}

/** The frame's parts as the core draws them: their finish lit by the set's light, no shine (A2b: walnut, brass). */
fn partRadiance(p: vec3f, n: vec3f, ls: u32) -> vec3f {
  let lb = U.lights[ls];
  let amb = lb.sky.rgb * (0.55 + 0.45 * n.y) + 0.08 * lb.tone0.x * lb.col.rgb * lb.dir.w;
  return chk3(U.mat0.rgb * (directLight(p, n, ls) + amb));
}

/** The spill on the table: a low mound of sand (its height per bin across x, a rounded section in z). */
fn spillHeight(x: f32, z: f32) -> f32 {
  let n = U.spill.z;
  if (n < 1.0 || U.alpha.z <= 0.0) { return 0.0; }
  let u = (x - U.spill.x) / (U.spill.y - U.spill.x) * n - 0.5;
  if (u < -0.5 || u > n - 0.5) { return 0.0; }
  let i = u32(clamp(floor(u), 0.0, n - 1.0));
  let j = u32(clamp(floor(u) + 1.0, 0.0, n - 1.0));
  let h = mix(spillBins[i], spillBins[j], fract(u));
  let w = z / max(U.spill.w, 1e-3);
  return h * max(0.0, 1.0 - w * w) * U.alpha.z;
}

/** The light leaving what the ray meets first behind the glass (or anywhere): a frame part, the spill, the room. */
fn radianceAlong(o: vec3f, d: vec3f, ls: u32, fp: f32) -> vec3f {
  let rh = roomHit(o, d, 0.0);
  let tEnd = select(1e7, rh.t, rh.hit);
  let ph = partsHit(o, d, 0.0, tEnd);
  if (ph.hit) { return partRadiance(o + ph.t * d, ph.n, ls); }
  if (!rh.hit) { return U.lights[ls].sky.rgb; }
  return roomOrSpill(rh, o, d, ls, fp);
}

/** The room at a hit, or the spill's mound standing on the table there (marched along the ray). */
fn roomOrSpill(rh: RoomHit, o: vec3f, d: vec3f, ls: u32, fp: f32) -> vec3f {
  if (rh.kind == 1u && U.spill.z >= 1.0 && U.alpha.z > 0.0 && abs(rh.p.z) < U.spill.w * 1.5 + 64.0) {
    // the mound: march back along the ray from the table's hit over the mound's height
    let hmax = 48.0 * U.geo.w;
    let dy = -d.y;
    if (dy > 1e-4) {
      let tTop = rh.t - hmax / dy;
      for (var i = 0; i <= 24; i++) {
        let t = mix(tTop, rh.t, f32(i) / 24.0);
        let p = o + t * d;
        let h = spillHeight(p.x, p.z);
        if (p.y - U.geo2.x <= h && h > 0.0) {
          let e = 0.6 * U.geo.w;
          let hx = spillHeight(p.x + e, p.z) - spillHeight(p.x - e, p.z);
          let hz = spillHeight(p.x, p.z + e) - spillHeight(p.x, p.z - e);
          let nm = normalize(vec3f(-hx / (2.0 * e), 1.0, -hz / (2.0 * e)));
          let lit = directLight(p, nm, ls) * shadowAt(p, ls) + bakeAt(rh, ls).rgb;
          return U.sandCol.rgb * lit;
        }
      }
    }
  }
  return roomRadiance(rh, ls, fp);
}

/** The glass's layers over what lies behind it, for one light set (encoded). */
fn glassComposite(gs: GlassSample, ls: u32, fp: f32) -> vec3f {
  let behind = chk3(radianceAlong(gs.bP, gs.bD, ls, fp));
  var e = toneEncode(chk3(gs.tBehind) * behind + chk3(gs.reflBack), ls);
  if (gs.card > 0.5) {
    if (((OPTICS & OPT_DISPERSION) != 0u)) {
      let sr = sandAt(gs.uvR);
      let sg = sandAt(gs.uvG);
      let sb = sandAt(gs.uvB);
      e = vec3f(blendOver(e, sr).r, blendOver(e, sg).g, blendOver(e, sb).b);
    } else {
      e = blendOver(e, sandAt(gs.uvR));
    }
  }
  e = clamp(toneEncode(gs.reflFront, ls) + chk3(e) * chk3(gs.tCard), vec3f(0.0), vec3f(1.0));
  if (gs.card > 0.5) {
    let uv = sandUV(gs.cardP);
    if (all(uv >= vec2f(0.0)) && all(uv <= vec2f(1.0))) { e = blendOver(e, textureSampleLevel(cracksTex, smp, uv, 0.0)); }
  }
  return e;
}

/** Everything along one camera ray, for one light set (encoded). */
fn shadeSet(r: Ray, ls: u32, fp: f32) -> vec3f {
  let rh = roomHit(r.o, r.d, 0.0);
  var room = U.lights[ls].sky.rgb;
  if (rh.hit) { room = roomOrSpill(rh, r.o, r.d, ls, fp); }
  let eRoom = toneEncode(chk3(room), ls);
  if (U.alpha.x <= 0.0) { return eRoom; }
  let tEnd = select(1e7, rh.t, rh.hit);
  let ph = partsHit(r.o, r.d, 0.0, tEnd);
  let gs = traceGlass(r.o, r.d, 0.0, ls);
  var e = eRoom;
  if (gs.cov > 0.5 && (!ph.hit || gs.tIn < ph.t)) { e = glassComposite(gs, ls, fp); }
  else if (ph.hit) { e = toneEncode(partRadiance(r.o + ph.t * r.d, ph.n, ls), ls); }
  else { return eRoom; }
  return mix(eRoom, e, U.alpha.x);
}

@fragment fn fsComposite(@builtin(position) fc: vec4f) -> @location(0) vec4f {
  nanSeen = false;
  let dpr = U.tgt.xy / U.tgt.zw;
  let fromEdge = min(fc.y, U.tgt.y - fc.y);
  // the outermost rows: the edge itself, undithered, whatever the camera or the light
  if (fromEdge < dpr.y) { return vec4f(U.edge.rgb, 1.0); }
  let r = cameraRay(fc.xy / dpr);
  let fp = 1.0 / max(U.cam.z * dpr.x * U.roomC.w, 1e-6);
  let m = U.mixT.x;
  var c: vec3f;
  if (m >= 1.0) { c = shadeSet(r, 1u, fp); }
  else {
    c = shadeSet(r, 0u, fp);
    if (m > 0.0) { c = mix(c, shadeSet(r, 1u, fp), m); }
  }
  // the room fades into the edge over the band, as --rim does (in sRGB-encoded space, linear in CSS px)
  let w = 1.0 - sat((fromEdge / dpr.y - 1.0) / max(U.cam2.w - 1.0, 1.0));
  c = mix(c, U.edge.rgb, w);
  if (U.edge.w > 0.5) {
    let p = vec2u(fc.xy);
    c += (vec3f(hash2(p, 1u), hash2(p, 3u), hash2(p, 5u)) + vec3f(hash2(p, 2u), hash2(p, 4u), hash2(p, 6u)) - 1.0) / 255.0;
  }
  if (RAW_OUT) {
    if (nanSeen || badBits(c.x) || badBits(c.y) || badBits(c.z)) { return vec4f(-1000.0, -1000.0, -1000.0, 1.0); }
    return vec4f(c, 1.0);
  }
  return vec4f(clamp(c, vec3f(0.0), vec3f(1.0)), 1.0);
}
`;
