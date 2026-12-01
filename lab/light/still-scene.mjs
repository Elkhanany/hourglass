/*
 * Hourglass light lab — a still's scene (the still renderer's input, lab/light/scenes/*.json) and its
 * metrics: pure, so that Node checks it as the page does (tools/test/light-unit.test.js).
 *
 * A still (v 1; every field but v and name may be left out):
 *   name, about                 a name (file-safe) and a line on what it shows
 *   size     { w, h, dpr }      CSS px and the device's pixel ratio (393 x 852 at 3: the phone)
 *   glass    { shape, q }       makeGeometry's (glass/shapes.js)
 *   scene    { ... }            changes to scene.mjs defaultScene() (merged deeply; frame, finish, room, window)
 *   light    { kind: 'sun' | 'moon', s, veil, tint }   the light set A (sunState / moonState)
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
 *   render   { band, slices, mask }   rows a submit, slices a round of the work due, the mask's pass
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
  if (l.kind === 'sun') return sunState(scene, l.s === undefined ? null : l.s, veil);
  if (l.kind === 'moon') return moonState(scene, l.tint || 'neutral', veil);
  throw new Error(`no light kind "${l.kind}" (sun or moon)`);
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
    sandColor: s.sandColor || null, glow: s.glow === undefined ? 0.10 : s.glow,
    pose,
    quality: { optics: 'all', shadowSize: 1024, causticSpacing: 0.5, causticTexel: 1.5, photonsPerSlice: 16384, ...(s.quality || {}) },
    alpha: { glass: 1, sand: 1, spill: 1, shadow: 1, ...(s.alpha || {}) },
    spill: s.spill || null,
    render: { band: 32, slices: 8, mask: true, ...(s.render || {}) }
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
 * A still's metrics from its pixels (RGBA8, w x h) and the mask the composite's DEBUG 1 draws (r the
 * glass first, g a part, b the sand's card; null when none was drawn):
 *   edge      the outermost rows' pixels that are not exactly the edge colour (0 when the rule holds)
 *   regions   per region (room, glass, card, part; room's middle away from the edge bands): pixels and
 *             mean sRGB (0-255) and mean luminance of the encoded values
 */
export function stillMetrics(rgba, w, h, { edge, dpr, band, mask = null } = {}) {
  const eb = [1, 3, 5].map(i => parseInt(edge.slice(i, i + 2), 16));
  let wrong = 0;
  const rows = edgeRows(h, dpr);
  for (const y of rows) for (let x = 0; x < w; x++) {
    const i = 4 * (y * w + x);
    if (rgba[i] !== eb[0] || rgba[i + 1] !== eb[1] || rgba[i + 2] !== eb[2] || rgba[i + 3] !== 255) wrong++;
  }
  const sums = {};
  const add = (k, i) => { const s = sums[k] || (sums[k] = [0, 0, 0, 0]); s[0] += rgba[i]; s[1] += rgba[i + 1]; s[2] += rgba[i + 2]; s[3]++; };
  const bandPx = Math.round((band || 96) * dpr);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = 4 * (y * w + x);
    let k = 'room';
    if (mask) {
      if (mask[i] > 127) k = mask[i + 2] > 127 ? 'card' : 'glass';
      else if (mask[i + 1] > 0) k = 'part';
    }
    add('all', i);
    add(k, i);
    if (k === 'card') add('glass', i);
    if (k === 'room' && y >= bandPx && y < h - bandPx) add('roomMiddle', i);
  }
  const regions = {};
  for (const [k, s] of Object.entries(sums)) {
    const m = [s[0] / s[3], s[1] / s[3], s[2] / s[3]];
    regions[k] = { px: s[3], mean: m.map(v => Math.round(v * 100) / 100), luma: Math.round((0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) * 100) / 100 };
  }
  return { edge: { rows: rows.length, px: rows.length * w, wrong }, regions };
}
