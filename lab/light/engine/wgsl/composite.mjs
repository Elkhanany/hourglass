/*
 * Hourglass light engine — the composite (plan B.2, "Blending as today", "One canvas"): one
 * full-screen pass that draws the whole picture each time something changed. Per pixel:
 *   the camera's ray (oblique, turned by the roll); the room, the frame's parts and the glass in
 *   depth; through the glass, today's layering and today's blending space: what lies behind the back
 *   walls in linear light, tone-mapped and encoded; the sand layer over it in sRGB-encoded space as
 *   the browser composites #c-gpu today (src + dst (1 - a), clamped: the layer can hold rgb > a);
 *   the front walls' light and what they let through over that, in linear light (today's front glass
 *   layer is the browser's "over" in encoded space: frontWalls says why and by how much); the
 *   cracks; the HDR excess last. Two light sets cross-fade (the look fade). The assembly (glass,
 *   frame, sand) fades over the room by alpha.glass, the sand by alpha.sand. Then the edge rule in
 *   screen space: the room fades into the look's edge colour over the top and bottom band, the
 *   outermost rows exactly the edge and undithered, whatever the camera and the light; then a
 *   triangular dither of one 8-bit level.
 * The frame's parts are lathe bodies with a finish (scene.mjs FINISHES): walnut and driftwood a
 * diffuse wood with its grain under a satin lacquer, brass, silver, gold and copper metals; each
 * lit by the sun or the moon through the window past the casters (its own shadow: the glass, the
 * sand, the other parts), the room's soft light, and its reflection of the room, the window and the
 * light's disc.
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
/** Tools only (the stills' metrics): 1 the coverage (r the glass, g a part (its index + 1) / 8, b the card); 2 the room's terms along the ray (r the shadow, g the caustics, b the plane's kind / 4). */
override DEBUG: u32 = 0u;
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
@group(1) @binding(7) var envA: texture_2d<f32>;
@group(1) @binding(8) var envB: texture_2d<f32>;
@group(1) @binding(9) var causA0: texture_2d<f32>;
@group(1) @binding(10) var causA1: texture_2d<f32>;
@group(1) @binding(11) var causB0: texture_2d<f32>;
@group(1) @binding(12) var causB1: texture_2d<f32>;
@group(1) @binding(13) var<storage, read> occ: array<vec4f>;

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
/** The dither (setInputs dither), added to the encoded colour before the target rounds it: triangular, one 8-bit level each way, each channel its own, from the pixel. */
fn dither(c: vec3f, p: vec2u) -> vec3f {
  return c + (vec3f(hash2(p, 1u), hash2(p, 3u), hash2(p, 5u)) + vec3f(hash2(p, 2u), hash2(p, 4u), hash2(p, 6u)) - 1.0) / 255.0;
}
/**
 * The front walls over what lies behind them (e, encoded): what they let through (t) and their own light
 * (refl, linear), applied in the display's linear light (decoded), where today's front glass layer is
 * the browser's "over" in encoded space: an encoded add would make a haze of any faint reflection (0.02
 * is 0.15 encoded), and the multiply goes with it, so the sand seen through the walls is a little lighter
 * than today's (an encoded 0.50 through 0.92: 0.481, where today's 0.460; docs/design/light.md).
 */
fn frontWalls(e: vec3f, t: vec3f, refl: vec3f, ls: u32) -> vec3f {
  let lin = srgbDecode(clamp(chk3(e), vec3f(0.0), vec3f(1.0))) * chk3(t) + vec3f(toneMap(chk3(refl), ls));
  return clamp(vec3f(srgbEncode(vec3<hf>(min(lin, vec3f(1.0))))), vec3f(0.0), vec3f(1.0));
}
/** EXCESS: how far a light goes past the tone map's white (0 at white, toward 1 far above it): the glints an HDR canvas may show brighter than white. */
var<private> excessSeen: f32;
fn noteExcess(x: vec3f, w: f32, ls: u32) {
  if ((OPTICS & OPT_EXCESS) == 0u) { return; }
  let lb = U.lights[ls];
  let y = luma(x * lb.tone1.rgb * lb.tone0.y);
  let v = max(0.0, y - lb.tone0.w) / lb.tone0.w;
  excessSeen = max(excessSeen, w * (1.0 - exp(-v)));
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

/** What a part's point sees of the light: the casters between it and the light (the glass, the sand, the other parts), straight, as the shadow map has them. */
fn partShadow(p: vec3f, ls: u32) -> vec3f {
  let L = U.lights[ls].dir.xyz;
  let g = vec3f(U.gls.x, U.gls.y, 0.0);
  let Rb = U.geo2.w * U.gls.w + 2.0;
  let q = p - g;
  let b = dot(q, L);
  let disc = b * b - (dot(q, q) - Rb * Rb);
  if (disc <= 0.0) { return vec3f(1.0); }
  let t = -b + sqrt(disc);
  if (t <= 0.5) { return vec3f(1.0); }
  return castThrough(p + t * L, -L, t - 0.25).T;
}

/** The wood's figure on a turned part (walnut, driftwood): growth rings across a cap, stripes along a post, a fine fibre; point-symmetric, as the frame is. */
fn woodGrain(ph: PartHit, k: f32) -> f32 {
  if (k <= 0.0) { return 1.0; }
  let q = U.geo.w;
  let sg = select(1.0, -1.0, ph.pl.y < 0.0);
  let x = (ph.pl.x - ph.axis.x) * sg;
  let z = (ph.pl.z - ph.axis.y) * sg;
  let y = abs(ph.pl.y);
  var w: f32;
  if (ph.style < 0.5) {
    w = y / (1.6 * q) + 2.2 * fbm(vec2f(x, z) / (30.0 * q), pxCells / (30.0 * q)) + 0.5 * fbm(vec2f(x - z, y) / (6.0 * q), pxCells / (6.0 * q));
  } else {
    let a = atan2(z, x);
    w = a * 5.0 / PI + 1.5 * fbm(vec2f(a * 3.0, y / (22.0 * q)), pxCells / (22.0 * q));
  }
  let ring = 0.5 + 0.5 * sin(TAU * w);
  let fibre = fbm(vec2f((x + z) / (0.9 * q), y / (6.0 * q)), pxCells / (0.9 * q));
  return max(0.2, 1.0 + k * (0.30 * (ring * ring * ring - 0.3) + 0.10 * fibre));
}

/** What a part's reflection sees along d (lobe width s): the room's planes plainly, else the window, the room's rest and the light's disc past the casters (vis). */
fn partReflection(p: vec3f, d: vec3f, s: f32, vis: vec3f, ls: u32) -> vec3f {
  let rh = roomHit(p, d, 0.05);
  if (rh.hit) { return roomPlain(rh) * roomLight(rh, ls); }
  return missRadiance(p, d, s, vis, ls);
}

/**
 * A satin lacquer's share reflected at cos theta: Schlick's (F0 0.04), its rise toward grazing held
 * to (1 - roughness)^2, as a rough finish scatters what a gloss one mirrors (a walnut cap seen
 * edge-on does not turn into a mirror of the wall behind it).
 */
fn fresnelSatin(c: f32, rough: f32) -> f32 {
  let m = 1.0 - sat(c);
  let m2 = m * m;
  let top = (1.0 - rough) * (1.0 - rough);
  return 0.04 + max(top - 0.04, 0.0) * m2 * m2 * m;
}

/** A frame's part, lit (linear): a metal's reflection in its colour (Schlick from its base), or the wood's diffuse light under a satin lacquer's reflection. */
fn partRadiance(ph: PartHit, ro: vec3f, rd: vec3f, ls: u32) -> vec3f {
  let lb = U.lights[ls];
  let p = ro + ph.t * rd;
  let n = ph.n;
  var vis = vec3f(1.0);
  if (dot(n, lb.dir.xyz) > 0.0 && U.alpha.w > 0.0) { vis = mix(vec3f(1.0), partShadow(p + 0.25 * n, ls), U.alpha.w); }
  let ndv = max(dot(n, -rd), 1e-3);
  let r = mirror(rd, n);
  let rough = U.mat0.w;
  let s = max(2.0 * rough * rough, 2.0 * pxCells / 24.0);
  let spec = partReflection(p + 0.05 * n, r, s, vis, ls);
  if (U.mat1.x > 0.5) {
    let c = fresnel3(U.mat0.rgb, ndv) * spec;
    noteExcess(c, 1.0, ls);
    return chk3(c);
  }
  let alb = U.mat0.rgb * woodGrain(ph, U.mat1.y);
  let lit = directLight(p, n, ls) * vis + roomIrradiance(p, n, ls);
  let F = fresnelSatin(ndv, rough);
  let c = alb * lit * (1.0 - F) + F * spec;
  noteExcess(F * spec, 1.0, ls);
  return chk3(c);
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

/** The light leaving what a ray meets first (linear): a frame's part (when parts: the assembly's rays), the spill, the room, or the room's rest past its planes. */
fn radianceAlong(o: vec3f, d: vec3f, parts: bool, ls: u32, fp: f32) -> vec3f {
  let rh = roomHit(o, d, 0.0);
  if (parts) {
    let ph = partsHit(o, d, 0.0, select(1e7, rh.t, rh.hit));
    if (ph.hit) { return partRadiance(ph, o, d, ls); }
  }
  if (!rh.hit) { return missRadiance(o, d, mirrorLobe(64.0), vec3f(1.0), ls); }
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
  let c = roomRadiance(rh, ls, fp);
  noteExcess(c, 1.0, ls);
  return c;
}

/** The glass's layers over what lies behind it (behind: the light along gs.bP, gs.bD), for one light set (encoded). */
fn glassComposite(gs: GlassSample, behind: vec3f, ls: u32) -> vec3f {
  var e = toneEncode(chk3(gs.tBehind) * chk3(behind) + chk3(gs.reflBack), ls);
  if (gs.card > 0.5) {
    // the sand over it, red, green and blue each from its own way under DISPERSION (one point else)
    let sr = sandAt(gs.uvR);
    let sg = sandAt(gs.uvG);
    let sb = sandAt(gs.uvB);
    e = vec3f(blendOver(e, sr).r, blendOver(e, sg).g, blendOver(e, sb).b);
  }
  // the front walls over it: what they let through and their own light (reflections, bands), in linear light
  e = frontWalls(e, gs.tCard, gs.reflFront, ls);
  noteExcess(gs.reflFront, 1.0, ls);
  if (gs.card > 0.5) {
    let uv = sandUV(gs.cardP);
    if (all(uv >= vec2f(0.0)) && all(uv <= vec2f(1.0))) { e = blendOver(e, textureSampleLevel(cracksTex, smp, uv, 0.0)); }
  }
  return e;
}

/**
 * Everything along one camera ray, for one light set (encoded). The assembly (the glass, or a frame's
 * part met first) and the room behind it: what the glass's own way meets behind it, or the part
 * (radianceAlong with the parts); where the assembly fades (alpha.glass) the room alone along the
 * camera's ray too. One radianceAlong for both, in a loop (see traceGlass on call sites).
 * DEBUG (tools): 1 what the ray meets (r the glass, g a part's index + 1 over 8, b the card); 2 the
 * room's own terms where the ray meets it (r the shadow's mean, g the caustics' mean, b the plane's
 * kind over 4; magenta past the room).
 */
fn shadeSet(r: Ray, ls: u32, fp: f32) -> vec3f {
  var gs: GlassSample;
  gs.cov = 0.0; gs.card = 0.0;
  var glassFirst = false;
  var assembly = false;
  var partId = -1.0;
  if (U.alpha.x > 0.0 || DEBUG == 1u) {
    let rh = roomHit(r.o, r.d, 0.0);
    let ph = partsHit(r.o, r.d, 0.0, select(1e7, rh.t, rh.hit));
    gs = traceGlass(r.o, r.d, 0.0, ls);
    glassFirst = gs.cov > 0.5 && (!ph.hit || gs.tIn < ph.t);
    assembly = glassFirst || ph.hit;
    if (ph.hit && !glassFirst) { partId = f32(ph.id); }
  }
  if (DEBUG == 1u) { return vec3f(select(0.0, 1.0, glassFirst), select(0.0, (partId + 1.0) / 8.0, partId >= 0.0), select(0.0, gs.card, glassFirst)); }
  if (DEBUG == 2u) {
    let rh = roomHit(r.o, r.d, 0.0);
    if (!rh.hit) { return vec3f(1.0, 0.0, 1.0); }
    let sh = shadowAt(rh.p, ls);
    let ca = causticAt(rh, ls);
    return vec3f((sh.x + sh.y + sh.z) / 3.0, (ca.x + ca.y + ca.z) / 3.0, f32(rh.kind) / 4.0);
  }
  // the rays into the room: the assembly's first, then the room alone where it is needed
  var lAsm = vec3f(0.0);
  var lRoom = vec3f(0.0);
  let nRays = select(1u, 2u, assembly && U.alpha.x < 1.0);
  for (var i = 0u; i < nRays; i++) {
    let forAsm = assembly && i == 0u;
    var o = r.o;
    var d = r.d;
    if (forAsm && glassFirst) { o = gs.bP; d = gs.bD; }
    var c = vec3f(0.0);
    if (!(forAsm && glassFirst && maxc(gs.tBehind) <= 0.0)) { c = chk3(radianceAlong(o, d, forAsm, ls, fp)); }
    if (forAsm) { lAsm = c; } else { lRoom = c; }
  }
  if (!assembly) { return toneEncode(lRoom, ls); }
  var e: vec3f;
  if (glassFirst) { e = glassComposite(gs, lAsm, ls); }
  else { e = toneEncode(lAsm, ls); }
  if (U.alpha.x >= 1.0) { return e; }
  return mix(toneEncode(lRoom, ls), e, U.alpha.x);
}

@fragment fn fsComposite(@builtin(position) fcIn: vec4f) -> @location(0) vec4f {
  nanSeen = false;
  excessSeen = 0.0;
  // (a still drawn in tiles: the target is a band of the frame, at tile.xy)
  let fc = vec4f(fcIn.xy + U.tile.xy, fcIn.zw);
  let dpr = U.tgt.xy / U.tgt.zw;
  let fromEdge = min(fc.y, U.tgt.y - fc.y);
  let r = cameraRay(fc.xy / dpr);
  pxCells = 1.0 / max(U.cam.z * dpr.x, 1e-6);
  // the outermost rows: the edge itself, undithered, whatever the camera or the light
  if (fromEdge < dpr.y && DEBUG == 0u) { return vec4f(U.edge.rgb, 1.0); }
  let fp = 1.0 / max(U.cam.z * dpr.x * U.roomC.w, 1e-6);
  // the light sets drawn (A, B, or both in the look fade), one shadeSet in a loop
  let m = U.mixT.x;
  let sA = select(0u, 1u, m >= 1.0);
  let sB = select(sA, 1u, m > 0.0);
  var c = vec3f(0.0);
  for (var s = sA; s <= sB; s++) {
    let e = shadeSet(r, s, fp);
    c = select(e, mix(c, e, m), s == 1u && sA == 0u);
  }
  if (DEBUG != 0u) { return vec4f(c, 1.0); }
  // the room fades into the edge over the band, as --rim does (in sRGB-encoded space, linear in CSS px)
  let w = 1.0 - sat((fromEdge / dpr.y - 1.0) / max(U.cam2.w - 1.0, 1.0));
  c = mix(c, U.edge.rgb, w);
  if (U.edge.w > 0.5) { c = dither(c, vec2u(fc.xy)); }
  // the HDR excess, last: above white on an extended canvas only (an SDR target clamps it away)
  if ((OPTICS & OPT_EXCESS) != 0u && U.tile.w > 0.5) { c += vec3f(U.tile.z * excessSeen * (1.0 - w)); }
  if (RAW_OUT) {
    // (a NaN met: -1000 in a float target; alpha 0 marks it in an 8-bit one, where every other pixel is opaque)
    if (nanSeen || badBits(c.x) || badBits(c.y) || badBits(c.z)) { return vec4f(-1000.0, -1000.0, -1000.0, 0.0); }
    return vec4f(c, 1.0);
  }
  if ((OPTICS & OPT_EXCESS) != 0u && U.tile.w > 0.5) { return vec4f(max(c, vec3f(0.0)), 1.0); }
  return vec4f(clamp(c, vec3f(0.0), vec3f(1.0)), 1.0);
}
`;
