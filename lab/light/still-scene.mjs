/*
 * Hourglass light lab — a still's scene (the still renderer's input, lab/light/scenes/*.json) and its
 * metrics: pure, so that Node checks it as the page does (tools/test/light-unit.test.js).
 *
 * A still (v 1; every field but v and name may be left out):
 *   name, about                 a name (file-safe) and a line on what it shows
 *   size     { w, h, dpr }      CSS px and the device's pixel ratio (393 x 852 at 3: the phone)
 *   glass    { shape, q }       makeGeometry's (glass/shapes.js)
 *   scene    { ... }            changes to scene.mjs defaultScene() (merged deeply; frame, finish, room, window)
 *   light    { kind: 'sun' | 'moon', s, veil, tint, set }   the light set A (sunState / moonState;
 *                               set: fields laid over the state made, merged deeply: a still's own light)
 *   fade     { light, mix }     a second light set B and its share (the look fade), optional
 *   edge     '#rrggbb'          the look's edge colour (--edge)
 *   sand     { name, turned }   a sand layer by name (the host gives its PNG: A1's snapshots stay
 *                               out of the tree), { synthetic: true } (two beds drawn here), or null
 *   sandColor [r, g, b]         the sand's mean colour (linear); left out: measured off the layer
 *   glow                        its glow's strength
 *   pose     { mode, angle, base, omega, roll, scale, home: { cx, cy }, zkNow, pull }
 *                               pose.js poseFor's inputs (scale: CSS px a cell; home: the assembly's
 *                               centre, CSS px; pull: a further camera scale, for probes)
 *   quality  { optics, shadowSize, causticSpacing, causticTexel, photonsPerSlice }   setQuality's
 *   alpha    { glass, sand, spill, shadow };  spill: setInputs's
 *   dither   false: the composite drawn without its dither (setInputs dither; the gradient
 *                               check's control); left out, with it
 *   render   { band, slices, mask, terms }   rows a submit, slices a round of the work due, the
 *                               mask's pass (DEBUG 1), the room's terms' pass (DEBUG 2: the shadow)
 *
 * A still's metrics (B.6 (b); stillMetrics, with the renderer's own: the caustics' atlas, the
 * silhouette's rows) and how two are compared (compareMetrics: a baseline and a new drawing, with the
 * tolerances in TOLERANCE; tools/light-stills.js and light-gpu's scenes case read them).
 * License: GPL-3.0-or-later.
 */
import { defaultScene, sceneProblems, sunState, moonState, lightProblems } from './engine/scene.mjs';

export const STILL_V = 1;

const isNum = x => typeof x === 'number' && Number.isFinite(x);
const isObj = x => x !== null && typeof x === 'object' && !Array.isArray(x);

/** b with o's fields laid over it, objects merged field by field (arrays and values replaced). */
export function deepMerge(b, o) {
  if (!isObj(o)) return o === undefined ? b : o;
  const out = isObj(b) ? { ...b } : {};
  for (const k of Object.keys(o)) out[k] = isObj(o[k]) && isObj(out[k]) ? deepMerge(out[k], o[k]) : o[k];
  return out;
}

function lightOf(l, scene) {
  const veil = l.veil === undefined ? 0 : l.veil;
  let st;
  if (l.kind === 'sun') st = sunState(scene, l.s === undefined ? null : l.s, veil);
  else if (l.kind === 'moon') st = moonState(scene, l.tint || 'neutral', veil);
  else throw new Error(`no light kind "${l.kind}" (sun or moon)`);
  if (l.set !== undefined) {
    if (!isObj(l.set) || 'kind' in l.set || 'v' in l.set) throw new Error('set: an object of the light state\'s fields (not its kind or v)');
    st = deepMerge(st, l.set);
  }
  return st;
}

/** What is wrong with a still (empty when nothing is). */
export function stillProblems(s) {
  const p = [];
  if (!isObj(s)) return ['a still is an object'];
  if (s.v !== STILL_V) p.push(`v ${s.v} (this renderer reads ${STILL_V})`);
  if (typeof s.name !== 'string' || !/^[a-z0-9][a-z0-9._-]*$/i.test(s.name)) p.push('name: letters, digits, dots, dashes');
  const size = s.size || {};
  if (s.size !== undefined && !(isNum(size.w) && size.w >= 16 && size.w <= 4096 && isNum(size.h) && size.h >= 16 && size.h <= 4096)) p.push('size: w and h in CSS px, 16-4096');
  if (size.dpr !== undefined && !(isNum(size.dpr) && size.dpr >= 0.5 && size.dpr <= 4)) p.push('size.dpr: 0.5-4');
  if (s.glass !== undefined && !(isObj(s.glass) && (s.glass.q === undefined || (isNum(s.glass.q) && s.glass.q > 0.25 && s.glass.q < 4)))) p.push('glass: { shape, q }');
  if (s.edge !== undefined && !(typeof s.edge === 'string' && /^#[0-9a-f]{6}$/i.test(s.edge))) p.push("edge: '#rrggbb'");
  if (s.sand !== undefined && s.sand !== null && !(isObj(s.sand) && (s.sand.synthetic === true || (typeof s.sand.name === 'string' && /^[a-z0-9][a-z0-9._-]*$/i.test(s.sand.name))))) p.push('sand: { name } (a file-safe name), { synthetic: true } or null');
  if (s.dither !== undefined && typeof s.dither !== 'boolean') p.push('dither: true or false');
  if (s.sandColor !== undefined && !(Array.isArray(s.sandColor) && s.sandColor.length === 3 && s.sandColor.every(v => isNum(v) && v >= 0 && v <= 1))) p.push('sandColor: three linear values 0-1');
  if (s.pose !== undefined) {
    const o = s.pose;
    if (!isObj(o)) p.push('pose: an object');
    else {
      if (o.mode !== undefined && !['a', 'b', 'c'].includes(o.mode)) p.push('pose.mode: a, b or c');
      for (const k of ['angle', 'base', 'omega', 'roll', 'scale', 'zkNow', 'pull']) if (o[k] !== undefined && !isNum(o[k])) p.push(`pose.${k}: a number`);
      if (o.scale !== undefined && !(o.scale > 0)) p.push('pose.scale: above 0');
      if (o.home !== undefined && !(isObj(o.home) && isNum(o.home.cx) && isNum(o.home.cy))) p.push('pose.home: { cx, cy }');
    }
  }
  if (s.render !== undefined) {
    const r = s.render;
    if (!isObj(r) || (r.band !== undefined && !(Number.isInteger(r.band) && r.band >= 1 && r.band <= 512)) ||
      (r.slices !== undefined && !(Number.isInteger(r.slices) && r.slices >= 1 && r.slices <= 256))) p.push('render: { band 1-512 rows, slices 1-256 }');
  }
  let scene = null;
  try { scene = deepMerge(defaultScene(), s.scene || {}); for (const x of sceneProblems(scene)) p.push(`scene: ${x}`); } catch (e) { p.push(`scene: ${e.message}`); }
  for (const [k, l] of [['light', s.light], ['fade.light', s.fade && s.fade.light]]) {
    if (l === undefined) continue;
    if (!isObj(l)) { p.push(`${k}: an object`); continue; }
    try { for (const x of lightProblems(lightOf(l, scene || defaultScene()))) p.push(`${k}: ${x}`); } catch (e) { p.push(`${k}: ${e.message}`); }
  }
  if (s.fade !== undefined && !(isObj(s.fade) && isObj(s.fade.light) && isNum(s.fade.mix) && s.fade.mix >= 0 && s.fade.mix <= 1)) p.push('fade: { light, mix 0-1 }');
  return p;
}

/**
 * The still made whole: every default filled in, the scene merged, the light states made. Throws
 * with the problems when there are any.
 */
export function resolveStill(s) {
  const p = stillProblems(s);
  if (p.length) throw new Error(`still "${s && s.name}": ${p.join('; ')}`);
  const scene = deepMerge(defaultScene(), s.scene || {});
  const light = s.light || { kind: 'sun' };
  const a = lightOf(light, scene);
  const b = s.fade ? lightOf(s.fade.light, scene) : null;
  const moon = light.kind === 'moon';
  const pose = { mode: 'a', angle: 0, base: 0, omega: 0, roll: 0, zkNow: 1, pull: 1, ...(s.pose || {}) };
  return {
    v: STILL_V, name: s.name, about: s.about || '',
    size: { w: 393, h: 852, dpr: 3, ...(s.size || {}) },
    glass: { shape: 'classic', q: 1.08, ...(s.glass || {}) },
    scene, lights: { a, b, mix: s.fade ? s.fade.mix : 0 },
    edge: s.edge || (moon ? '#090a0c' : '#ece9e2'),
    sand: s.sand === undefined ? null : s.sand,
    sandColor: s.sandColor || null, glow: s.glow === undefined ? 0.10 : s.glow, dither: s.dither !== false,
    pose,
    quality: { optics: 'all', shadowSize: 1024, causticSpacing: 0.5, causticTexel: 1.5, photonsPerSlice: 16384, ...(s.quality || {}) },
    alpha: { glass: 1, sand: 1, spill: 1, shadow: 1, ...(s.alpha || {}) },
    spill: s.spill || null,
    render: { band: 32, slices: 8, mask: true, terms: true, ...(s.render || {}) }
  };
}

/**
 * The sand's mean colour (linear) off a premultiplied, sRGB-encoded layer: each covered texel's
 * colour (rgb over alpha) decoded, weighted by its alpha. null for an empty layer.
 */
export function meanSandColor(rgba) {
  const dec = v => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
  let r = 0, g = 0, b = 0, w = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    const a = rgba[i + 3];
    if (a < 8) continue;
    const k = a / 255;
    r += k * dec(Math.min(1, rgba[i] / a)); g += k * dec(Math.min(1, rgba[i + 1] / a)); b += k * dec(Math.min(1, rgba[i + 2] / a));
    w += k;
  }
  return w > 0 ? [r / w, g / w, b / w] : null;
}

/** The edge rule's exact rows (light.mjs, composite): fc.y within dpr of the top or the bottom (pixel centres). */
export function edgeRows(h, dpr) {
  const rows = [];
  for (let y = 0; y < h; y++) if (Math.min(y + 0.5, h - (y + 0.5)) < dpr) rows.push(y);
  return rows;
}

/**
 * A still's metrics from its pixels (RGBA8, w x h), the mask the composite's DEBUG 1 draws (r the
 * glass first, g a part, b the sand's card; null when none was drawn) and the room's terms DEBUG 2
 * draws ({ rgba, w, h, dpr }: drawn at its own size, as a shadow needs no more than CSS px; r the
 * shadow's mean where the camera's ray meets the room, b its plane's kind over 4; magenta past the
 * room; null when none was drawn):
 *   edge      the outermost rows' pixels that are not exactly the edge colour (0 when the rule holds)
 *   nan       pixels the composite, drawn raw, marked as having met a NaN (alpha 0, every other
 *             pixel is opaque; none expected)
 *   regions   per region (room, glass, card, part; room's middle away from the edge bands): pixels,
 *             mean sRGB (0-255), mean luminance of the encoded values, and the CIELAB of the mean
 *             colour (linear mean, D65), which compareMetrics holds to the baseline by CIEDE2000
 *   shadow    the room's pixels in shadow (the terms' r below one half): how many, their centroid and
 *             their spread (standard deviations), CSS px
 *   gradient  the dither's mark and any band in the room's middle (B.9: banding in the moonlit dark;
 *             gradientOf): the median 16 px block's spread of luma and the longest run of one colour
 *             down a column
 */
export function stillMetrics(rgba, w, h, { edge, dpr, band, mask = null, terms = null } = {}) {
  const eb = [1, 3, 5].map(i => parseInt(edge.slice(i, i + 2), 16));
  let wrong = 0;
  const rows = edgeRows(h, dpr);
  for (const y of rows) for (let x = 0; x < w; x++) {
    const i = 4 * (y * w + x);
    if (rgba[i] !== eb[0] || rgba[i + 1] !== eb[1] || rgba[i + 2] !== eb[2] || rgba[i + 3] !== 255) wrong++;
  }
  const sums = {};
  const add = (k, i) => {
    const s = sums[k] || (sums[k] = [0, 0, 0, 0, 0, 0, 0]);
    s[0] += rgba[i]; s[1] += rgba[i + 1]; s[2] += rgba[i + 2]; s[3]++;
    s[4] += DEC[rgba[i]]; s[5] += DEC[rgba[i + 1]]; s[6] += DEC[rgba[i + 2]];
  };
  const bandPx = Math.round((band || 96) * dpr);
  const mid = new Uint8Array(w * h);
  let nan = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = 4 * (y * w + x);
    if (rgba[i + 3] === 0) nan++;
    let k = 'room';
    if (mask) {
      if (mask[i] > 127) k = mask[i + 2] > 127 ? 'card' : 'glass';
      else if (mask[i + 1] > 0) k = 'part';
    }
    add('all', i);
    add(k, i);
    if (k === 'card') add('glass', i);
    if (k === 'room' && y >= bandPx && y < h - bandPx) { add('roomMiddle', i); mid[y * w + x] = 1; }
  }
  const regions = {};
  const r2 = v => Math.round(v * 100) / 100;
  for (const [k, s] of Object.entries(sums)) {
    const m = [s[0] / s[3], s[1] / s[3], s[2] / s[3]];
    regions[k] = { px: s[3], mean: m.map(r2), luma: r2(0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]),
      lab: linearToLab([s[4] / s[3], s[5] / s[3], s[6] / s[3]]).map(v => Math.round(v * 1000) / 1000) };
  }
  const out = { edge: { rows: rows.length, px: rows.length * w, wrong }, nan, regions, gradient: gradientOf(rgba, w, h, mid) };
  if (terms) out.shadow = shadowOf(terms.rgba, terms.w, terms.h, terms.dpr);
  return out;
}

/** The side of gradientOf's blocks, device px. */
export const GRADIENT_BLOCK = 16;

/**
 * The dither's mark and any band, over the pixels mid marks (the room's middle; B.9: "banding in the
 * moonlit dark" is retired by the dither and a dark-gradient check in the stills):
 *   blocks       the 16 x 16 device px blocks wholly in it and neither black nor white (their mean luma
 *                above 2 and below 253 levels)
 *   blockStd     the median block's standard deviation of luma, 8-bit levels (blockStdP10: the tenth
 *                percentile's). The composite's dither (triangular, a level each way, then rounded to 8
 *                bits) leaves about 0.37 on a smooth wall; a smooth wall drawn without it, near 0
 *   longestRun   the longest run of one colour (the three bytes the same) down a column of it, device px,
 *                over pixels neither black nor white (their mean 3-252): a band is a long run; at: where
 *                it ends [x, y]
 */
export function gradientOf(rgba, w, h, mid) {
  const B = GRADIENT_BLOCK, stds = [];
  for (let by = 0; by + B <= h; by += B) for (let bx = 0; bx + B <= w; bx += B) {
    let s = 0, s2 = 0, whole = true;
    for (let y = by; y < by + B && whole; y++) for (let x = bx; x < bx + B; x++) {
      if (!mid[y * w + x]) { whole = false; break; }
      const i = 4 * (y * w + x), l = 0.2126 * rgba[i] + 0.7152 * rgba[i + 1] + 0.0722 * rgba[i + 2];
      s += l; s2 += l * l;
    }
    if (!whole) continue;
    const m = s / (B * B);
    if (m <= 2 || m >= 253) continue;
    stds.push(Math.sqrt(Math.max(0, s2 / (B * B) - m * m)));
  }
  stds.sort((a, b) => a - b);
  let longest = 0, at = null;
  for (let x = 0; x < w; x++) {
    let run = 0, prev = -1;
    for (let y = 0; y < h; y++) {
      const i = 4 * (y * w + x), mean = (rgba[i] + rgba[i + 1] + rgba[i + 2]) / 3;
      if (!mid[y * w + x] || mean < 3 || mean > 252) { run = 0; prev = -1; continue; }
      const v = rgba[i] | (rgba[i + 1] << 8) | (rgba[i + 2] << 16);
      run = v === prev ? run + 1 : 1; prev = v;
      if (run > longest) { longest = run; at = [x, y]; }
    }
  }
  const r3 = v => Math.round(v * 1000) / 1000, q = f => (stds.length ? r3(stds[Math.floor(f * (stds.length - 1))]) : null);
  return { blocks: stds.length, blockStd: q(0.5), blockStdP10: q(0.1), longestRun: longest, at };
}

/** sRGB bytes decoded (linear 0-1). */
const DEC = (() => { const t = new Float64Array(256); for (let v = 0; v < 256; v++) { const c = v / 255; t[v] = c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); } return t; })();

/** Linear sRGB (D65) to CIELAB (D65 white). */
export function linearToLab([r, g, b]) {
  const X = 0.4124564 * r + 0.3575761 * g + 0.1804375 * b, Y = 0.2126729 * r + 0.7151522 * g + 0.0721750 * b, Z = 0.0193339 * r + 0.1191920 * g + 0.9503041 * b;
  const f = t => (t > 216 / 24389 ? Math.cbrt(t) : (24389 / 27 * t + 16) / 116);
  const fx = f(X / 0.95047), fy = f(Y / 1.0), fz = f(Z / 1.08883);
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)];
}

/** CIEDE2000 between two CIELAB colours (Sharma, Wu and Dalal 2005; kL = kC = kH = 1). */
export function deltaE2000(l1, l2) {
  const [L1, a1, b1] = l1, [L2, a2, b2] = l2, D = Math.PI / 180;
  const C1 = Math.hypot(a1, b1), C2 = Math.hypot(a2, b2), Cm = (C1 + C2) / 2;
  const G = 0.5 * (1 - Math.sqrt(Math.pow(Cm, 7) / (Math.pow(Cm, 7) + Math.pow(25, 7))));
  const a1p = (1 + G) * a1, a2p = (1 + G) * a2;
  const C1p = Math.hypot(a1p, b1), C2p = Math.hypot(a2p, b2);
  const hp = (b, a) => { if (a === 0 && b === 0) return 0; const h = Math.atan2(b, a) / D; return h < 0 ? h + 360 : h; };
  const h1p = hp(b1, a1p), h2p = hp(b2, a2p);
  const dLp = L2 - L1, dCp = C2p - C1p;
  let dhp = 0;
  if (C1p * C2p !== 0) { dhp = h2p - h1p; if (dhp > 180) dhp -= 360; else if (dhp < -180) dhp += 360; }
  const dHp = 2 * Math.sqrt(C1p * C2p) * Math.sin(dhp * D / 2);
  const Lpm = (L1 + L2) / 2, Cpm = (C1p + C2p) / 2;
  let hpm = h1p + h2p;
  if (C1p * C2p !== 0) { hpm = Math.abs(h1p - h2p) <= 180 ? (h1p + h2p) / 2 : (h1p + h2p < 360 ? (h1p + h2p + 360) / 2 : (h1p + h2p - 360) / 2); }
  const T = 1 - 0.17 * Math.cos((hpm - 30) * D) + 0.24 * Math.cos(2 * hpm * D) + 0.32 * Math.cos((3 * hpm + 6) * D) - 0.20 * Math.cos((4 * hpm - 63) * D);
  const dTheta = 30 * Math.exp(-Math.pow((hpm - 275) / 25, 2));
  const RC = 2 * Math.sqrt(Math.pow(Cpm, 7) / (Math.pow(Cpm, 7) + Math.pow(25, 7)));
  const SL = 1 + 0.015 * Math.pow(Lpm - 50, 2) / Math.sqrt(20 + Math.pow(Lpm - 50, 2)), SC = 1 + 0.045 * Cpm, SH = 1 + 0.015 * Cpm * T;
  const RT = -Math.sin(2 * dTheta * D) * RC;
  return Math.sqrt(Math.pow(dLp / SL, 2) + Math.pow(dCp / SC, 2) + Math.pow(dHp / SH, 2) + RT * (dCp / SC) * (dHp / SH));
}

/** The room's pixels in shadow, off the terms' picture (DEBUG 2): count, centroid and spread (CSS px). */
function shadowOf(terms, w, h, dpr) {
  let n = 0, sx = 0, sy = 0, sxx = 0, syy = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = 4 * (y * w + x);
    const past = terms[i] === 255 && terms[i + 1] === 0 && terms[i + 2] === 255;
    if (past || terms[i] >= 128) continue;
    const cx = (x + 0.5) / dpr, cy = (y + 0.5) / dpr;
    n++; sx += cx; sy += cy; sxx += cx * cx; syy += cy * cy;
  }
  if (!n) return { px: 0, cx: null, cy: null, sx: null, sy: null };
  const mx = sx / n, my = sy / n, r3 = v => Math.round(v * 1000) / 1000;
  return { px: n, cx: r3(mx), cy: r3(my), sx: r3(Math.sqrt(Math.max(0, sxx / n - mx * mx))), sy: r3(Math.sqrt(Math.max(0, syy / n - my * my))) };
}

/**
 * The silhouette (B.6 (b)): where an upright glass's outer surface should meet rows of the picture,
 * worked out here from its table, against where the mask has it. An upright glass (its angle in the
 * room 0, the camera unrolled, k 1) is seen by the oblique camera: a point (x, y, z) of the glass
 * frame at (x, y - kObl z), so at a height v (cells, the glass frame) the surface reaches
 * x(v) = max over y of sqrt(R(y)^2 - ((y - v) / kObl)^2) (R: outerAt, the outer surface's radius).
 * pose: pose.js poseFor's; dpr: device px a CSS px, or { x, y } (a frame whose size in device px
 * was rounded: the composite's own ratio each way); rows: n heights evenly from -frac to frac of
 * the surface's end yMax. Returns [{ y (device px row), left, right (CSS px) }], or null for a pose
 * it does not hold.
 */
export function silhouetteRows(outerAt, yMax, kObl, pose, dpr, { n = 10, frac = 0.8 } = {}) {
  const c = pose.camera, g = pose.glass, dY = typeof dpr === 'number' ? dpr : dpr.y;
  if (Math.abs(c.roll || 0) > 1e-9 || Math.abs(g.theta) > 1e-9 || Math.abs(g.k - 1) > 1e-9) return null;
  let Rmax = 0;
  for (let i = 0; i <= 2000; i++) Rmax = Math.max(Rmax, outerAt(-yMax + 2 * yMax * i / 2000));
  const reach = v => {
    // the farthest x on the line y - kObl z = v: a fine pass over y, then a golden-section search about the best
    const lo = v - kObl * Rmax, hi = v + kObl * Rmax, f = y => { const R = Math.abs(y) <= yMax ? outerAt(y) : 0, z = (y - v) / kObl, q = R * R - z * z; return q > 0 ? Math.sqrt(q) : -1; };
    let best = -1, by = v;
    for (let i = 0; i <= 400; i++) { const y = lo + (hi - lo) * i / 400, x = f(y); if (x > best) { best = x; by = y; } }
    let a = by - (hi - lo) / 400, b = by + (hi - lo) / 400;
    const gr = (Math.sqrt(5) - 1) / 2;
    for (let k = 0; k < 60; k++) { const m1 = b - gr * (b - a), m2 = a + gr * (b - a); if (f(m1) < f(m2)) a = m1; else b = m2; }
    return Math.max(best, f((a + b) / 2));
  };
  const out = [];
  for (let i = 0; i < n; i++) {
    const yc = -frac * yMax + 2 * frac * yMax * i / (n - 1);
    // the device row whose centre is nearest that height on screen, and the height its centre stands for
    // (pose.js toScreen: the glass's point (x, y, z) is at (cx + s x, cy - s (y - kObl z)) for an upright glass)
    const row = Math.round((c.cy - c.s * yc) * dY - 0.5), Y = (row + 0.5) / dY;
    const x = reach((c.cy - Y) / c.s);
    if (x <= 0) continue;
    out.push({ y: row, left: c.cx - c.s * x, right: c.cx + c.s * x });
  }
  return out;
}

/**
 * The silhouette's rows measured on the mask (r: the glass first): per row the first and the last
 * pixel the glass covers, as the edges between pixels they stand for (a pixel is the glass's when
 * its centre is), against the rows worked out. Returns { rows: [{ y, left, right, dl, dr }], worst }
 * (CSS px), or null when there are no rows to measure.
 */
export function silhouetteMeasured(mask, w, h, dpr, want) {
  if (!mask || !want || !want.length) return null;
  const dX = typeof dpr === 'number' ? dpr : dpr.x;
  const rows = [];
  let worst = 0;
  for (const r of want) {
    if (r.y < 0 || r.y >= h) continue;
    let a = -1, b = -1;
    for (let x = 0; x < w; x++) if (mask[4 * (r.y * w + x)] > 127) { if (a < 0) a = x; b = x; }
    const left = a < 0 ? null : a / dX, right = b < 0 ? null : (b + 1) / dX;
    const dl = left === null ? Infinity : left - r.left, dr = right === null ? Infinity : right - r.right;
    worst = Math.max(worst, Math.abs(dl), Math.abs(dr));
    const r3 = v => (Number.isFinite(v) ? Math.round(v * 1000) / 1000 : v);
    rows.push({ y: r.y, left: r3(left), right: r3(right), dl: r3(dl), dr: r3(dr) });
  }
  return { rows, worst: Math.round(worst * 1000) / 1000 };
}

/**
 * The caustics' atlas (the resolved share of the direct light, per texel of tau cells; the table's
 * top in rows 0 to Rt - 1, the wall above): the peak, where it is (room cells), and the light the
 * glass moves there: what lands beyond the straight light (gain) and what it takes back (loss), in
 * cells squared of the whole direct light. share: Float64Array W x H (the texels' mean of rgb).
 */
export function causticOf(share, frame) {
  const { W, H, tau, x0, Rt, zf, yt } = frame;
  let peak = -Infinity, pi = 0, gain = 0, loss = 0;
  for (let k = 0; k < W * H; k++) {
    const v = share[k];
    if (v > peak) { peak = v; pi = k; }
    if (v > 0) gain += v; else loss -= v;
  }
  const i = pi % W, j = Math.floor(pi / W), x = x0 + (i + 0.5) * tau;
  const at = j < Rt ? { on: 'table', x, z: zf - (j + 0.5) * tau } : { on: 'wall', x, y: yt + (j - Rt + 0.5) * tau };
  const r3 = v => Math.round(v * 1000) / 1000;
  for (const k of Object.keys(at)) if (typeof at[k] === 'number') at[k] = r3(at[k]);
  return { peak: r3(peak), at, gain: r3(gain * tau * tau), loss: r3(loss * tau * tau) };
}

/**
 * The tolerances a new drawing of a still keeps to its baseline (B.6 (b)): ΔE (CIEDE2000) of each
 * region's mean colour; its pixels (the mask's geometry); the shadow's centroid (CSS px) and spread
 * and size (shares); the caustics' peak, gain and loss (shares); the silhouette's worst row and the
 * edge's and NaN's counts are held absolutely (0.5 CSS px, or half a device pixel and 0.05 where that is
 * more, as at DPR 1: the mask places an edge no closer; none wrong; none marked). Where the baseline
 * has a gradient (the moonlit stills, B.9), the new drawing's is held absolutely too: the dither is
 * there (the median block's spread of luma at least gradientStd levels) and no band (no run of one
 * colour down a column of the room longer than gradientRun device px). Where the drawing names its
 * sand layer's sha256 (the tool's, sand.json), the baseline names the same layer; a baseline that
 * names none is out (every baseline of a still drawn from a layer keeps it). A drawing that names
 * none (drawn before the tool named them, or a probe's synthetic sand) is held without it.
 */
export const TOLERANCE = Object.freeze({ dE: 1.5, regionPx: 0.005, shadowAt: 1.5, shadowSpread: 0.03, shadowPx: 0.03, causticPeak: 0.05, causticGain: 0.03, causticLoss: 0.05, silhouette: 0.5,
  gradientStd: 0.3, gradientRun: 24 });

/**
 * A new drawing's metrics against its baseline's: { ok, lines } (each line { what, ok, base, now }).
 * Drawings of another size, optics or still are not compared (one line says so).
 */
export function compareMetrics(base, now, tol = TOLERANCE) {
  const lines = [], line = (what, ok, b, n) => lines.push({ what, ok: !!ok, base: b, now: n });
  const same = base && now && base.still === now.still && base.optics === now.optics && base.size && now.size &&
    base.size.Wd === now.size.Wd && base.size.Hd === now.size.Hd;
  if (!same) {
    line('the same still, optics and size', false, base && { still: base.still, optics: base.optics, size: base.size }, now && { still: now.still, optics: now.optics, size: now.size });
    return { ok: false, lines };
  }
  const rel = (a, b) => Math.abs(a - b) / Math.max(Math.abs(a), 1e-9);
  line('the edge rows are the edge colour', now.edge.wrong === 0, base.edge.wrong, now.edge.wrong);
  line('no pixel marked as having met a NaN', now.nan === 0, base.nan, now.nan);
  for (const k of Object.keys(base.regions || {})) {
    const b = base.regions[k], n = now.regions && now.regions[k];
    if (!n) { line(`region ${k}`, false, b.px, null); continue; }
    const dE = deltaE2000(b.lab, n.lab);
    line(`region ${k}: ΔE ${dE.toFixed(2)} (≤ ${tol.dE})`, dE <= tol.dE, b.lab, n.lab);
    line(`region ${k}: pixels within ${tol.regionPx * 100} %`, rel(b.px, n.px) <= tol.regionPx, b.px, n.px);
  }
  if (base.shadow && base.shadow.px) {
    const b = base.shadow, n = now.shadow || {};
    const d = n.px ? Math.hypot(n.cx - b.cx, n.cy - b.cy) : Infinity;
    line(`the shadow's centroid within ${tol.shadowAt} CSS px (${Number.isFinite(d) ? d.toFixed(2) : 'none'})`, d <= tol.shadowAt, [b.cx, b.cy], [n.cx, n.cy]);
    line(`the shadow's spread within ${tol.shadowSpread * 100} %`, n.px && rel(b.sx, n.sx) <= tol.shadowSpread && rel(b.sy, n.sy) <= tol.shadowSpread, [b.sx, b.sy], [n.sx, n.sy]);
    line(`the shadow's size within ${tol.shadowPx * 100} %`, n.px && rel(b.px, n.px) <= tol.shadowPx, b.px, n.px);
  }
  if (base.causticAtlas) {
    const b = base.causticAtlas, n = now.causticAtlas || {};
    line(`the caustics' peak within ${tol.causticPeak * 100} %`, isNum(n.peak) && rel(b.peak, n.peak) <= tol.causticPeak, b.peak, n.peak);
    line(`the caustics' gain within ${tol.causticGain * 100} %`, isNum(n.gain) && rel(b.gain, n.gain) <= tol.causticGain, b.gain, n.gain);
    line(`the caustics' loss within ${tol.causticLoss * 100} %`, isNum(n.loss) && rel(b.loss, n.loss) <= tol.causticLoss, b.loss, n.loss);
  }
  if (base.gradient) {
    const n = now.gradient || {};
    line(`the dither is there: the median ${GRADIENT_BLOCK} px block's spread of luma at least ${tol.gradientStd} level (${n.blockStd})`,
      n.blocks > 0 && isNum(n.blockStd) && n.blockStd >= tol.gradientStd, base.gradient.blockStd, n.blockStd);
    line(`no band: no run of one colour down a column of the room longer than ${tol.gradientRun} device px (${n.longestRun})`,
      isNum(n.longestRun) && n.longestRun <= tol.gradientRun, base.gradient.longestRun, n.longestRun);
  }
  if (now.sandInput) {
    line(base.sandInput ? 'the same sand layer (its sha256) as the baseline\'s' : 'the same sand layer (its sha256) as the baseline\'s: the baseline names none (write it, lab/light/sand.json)',
      !!base.sandInput && base.sandInput.sha256 === now.sandInput.sha256, base.sandInput || null, now.sandInput);
  }
  // (the mask tells an edge to half a device pixel: where that is more than the tolerance, as at DPR 1, it and a little)
  const silTol = Math.max(tol.silhouette, 0.5 / ((now.size && now.size.dpr) || 1) + 0.05);
  if (now.silhouette) line(`the silhouette at ${now.silhouette.rows.length} heights within ${+silTol.toFixed(3)} CSS px of the table's (worst ${now.silhouette.worst})`, now.silhouette.rows.length >= 8 && now.silhouette.worst <= silTol, base.silhouette && base.silhouette.worst, now.silhouette.worst);
  else if (base.silhouette) line('the silhouette measured', false, base.silhouette.worst, null);
  return { ok: lines.every(l => l.ok), lines };
}
