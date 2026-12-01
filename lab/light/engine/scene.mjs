/*
 * Hourglass light engine — the scene and the light states (light plan B.1 and B.2): what the room
 * is, where its window is, the fixed sun path, the sun's and the moon's light, and the checks that
 * say whether a scene or a light state is one the engine takes. Plain data, JSON-able, versioned.
 *
 * Room units (ru): one ru is q cells, the size of a grain at scale 1, so the room is the same room
 * at every Grain and every screen (the glass grows with q in cells; so does the room). The room
 * frame is the glass frame at home (x right, y up, z toward the eye); the table's line is the
 * glass's (pose.js tableY), so the table stands under every shape.
 *
 * The window is never seen (it lies beyond the camera's reach, off to the left and in front): it is
 * an opening for the sun and the sky, and its light (the panes and the bars, their penumbra
 * growing with the distance) falls on the wall and the table. designWindow sizes it so that the
 * glass stands in its beam along the whole sun path (B.1, "The sun path").
 *
 * A light state is the one description of a light (B.2, "One source of light"):
 *   { v, kind, dir, disc, veil, colour, E, sky, windowSeen, bounce, tone: { exposure, knee, white,
 *     blueShift, wb }, sand: { A, K, X, wrap, C, kw, kd, ks, wd, hlK, sat, crest, tint, soft } }
 * dir points toward the light (as KEY_LIGHT does); disc is its angular radius (0.0047 rad, sun and
 * moon); veil 0 clear to 1 fully veiled (Soft, C6: the penumbra widens, the caustics fade, the
 * sand's light evens out); windowSeen how much brighter the window looks in a reflection than its
 * sky lights the room (the bright outdoors beyond it, as a photograph's window; 1 the sky alone,
 * when left out). Its sand block is Real sand's (sandLight), starting from today's
 * SUNLIT.paper (sun) and SUNLIT.dark (moon). No edge colour: the edge is the look's (the host's).
 *
 * No page, no clock. License: GPL-3.0-or-later.
 */

export const SCENE_V = 1;
export const LIGHT_V = 1;

/** Today's key, sand/sands.js KEY_LIGHT before normalising: upper left, in front (x right, y up, z to the eye). */
const KEY = (() => { const v = [-0.66, 0.52, 0.54], l = Math.hypot(...v); return v.map(x => x / l); })();
/** sand/sands.js SUNLIT (light-unit holds these to it): the dark look's and the paper's sand constants. */
export const SUNLIT = Object.freeze({
  dark: Object.freeze({ A: 0.44, K: 0.72, X: 1.18, wrap: 0.40, C: 0.08, kw: 0.30, kd: 0.16, ks: 0.50, wd: 1.5, hlK: 0.8, sat: 0.9, crest: 6, tint: Object.freeze([255, 246, 230]) }),
  paper: Object.freeze({ A: 0.50, K: 0.88, X: 1.00, wrap: 0.42, C: 0.08, kw: 0.32, kd: 0.10, ks: 0.45, wd: 1.5, hlK: 0.45, sat: 1.25, crest: 6, tint: Object.freeze([255, 242, 218]) })
});
const SAND_KEYS = ['A', 'K', 'X', 'wrap', 'C', 'kw', 'kd', 'ks', 'wd', 'hlK', 'sat', 'crest'];

/**
 * The frame's finishes as materials (the frames task's records): base colour (linear), roughness,
 * metal (0 or 1) and grain (wood's figure). Started from today's caps (sand/sands.js THEMES[..].cap,
 * the mid tone); walnut set against the owner's picture (A3: a darker, redder base, a satin finish).
 */
const lin = c => c.map(v => { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); });
export const FINISHES = Object.freeze({
  walnut: { base: lin([104, 58, 30]), roughness: 0.55, metal: 0, grain: 1 },
  brass: { base: lin([196, 170, 108]), roughness: 0.28, metal: 1, grain: 0 },
  silver: { base: lin([236, 240, 245]), roughness: 0.22, metal: 1, grain: 0 },
  gold: { base: lin([236, 204, 128]), roughness: 0.24, metal: 1, grain: 0 },
  copper: { base: lin([228, 164, 132]), roughness: 0.30, metal: 1, grain: 0 },
  driftwood: { base: lin([178, 168, 150]), roughness: 0.6, metal: 0, grain: 0.6 }
});

/**
 * The scene: one room for every sand (C2's recommendation). All lengths in ru.
 *   camera.k        the obliqueness: a room point (x, y, z) is seen at (x, y - k z) (B.2)
 *   room.wall       the plaster wall's plane z (behind the glass) and its albedo (linear)
 *   room.table      the stone table: its front edge's z, albedo; nosing: the rounded edge's radius
 *   room.below      the table's front face and what lies below it: albedo, and how its shade deepens
 *   room.reach      how far the smooth bake reaches from the glass's home: x each way, up from the
 *                   table, down below it (the camera's whole reach at zk kf 0.47, B.1)
 *   room.texture    plaster and stone: the strength of their mottling and grain
 *   window          dist: how far off (horizontally, along the home light); panes [columns, rows];
 *                   bar and frame widths; margin round the beam it must hold
 *   sunPath         elevations (degrees, low and noon), sweep (degrees each way about the window's
 *                   normal), home: where on the path [-1 dawn, 0 noon, 1 dusk] the fixed afternoon
 *                   sun is (null: where today's KEY_LIGHT lies on it)
 *   frame           'frame', 'caps' (the caps without the posts), 'none' or 'ring' (C7); finish: one of FINISHES
 */
export function defaultScene() {
  return {
    v: SCENE_V,
    camera: { k: 0.15 },
    room: {
      wall: { z: -330, albedo: [0.64, 0.47, 0.33] },
      table: { front: 210, albedo: [0.60, 0.47, 0.35], nosing: 4 },
      below: { albedo: [0.30, 0.27, 0.23], shade: 0.0016 },
      reach: { x: 1000, up: 1500, down: 1300 },
      texture: { plaster: 0.05, stone: 0.07 }
    },
    window: { dist: 950, panes: [3, 5], bar: 7, frame: 18, margin: 60 },
    sunPath: { elev: [8, 50], sweep: 12, home: null },
    frame: 'frame',
    finish: 'walnut'
  };
}

/* ---- the sun path ------------------------------------------------------------ */

const DEG = Math.PI / 180;
/** Elevation and azimuth (degrees) of a direction; azimuth from -x (the left) toward +z (the eye). */
export function angles(d) {
  const l = Math.hypot(d[0], d[1], d[2]);
  return { elev: Math.asin(d[1] / l) / DEG, azim: Math.atan2(d[2], -d[0]) / DEG };
}
/** The direction toward a light at elevation e and azimuth a (degrees). */
export function direction(e, a) {
  const ce = Math.cos(e * DEG);
  return [-ce * Math.cos(a * DEG), Math.sin(e * DEG), ce * Math.sin(a * DEG)];
}
/**
 * The path's shape: s from -1 (dawn) through 0 (noon) to 1 (dusk); elevation lo + (hi - lo)(1 - s^2);
 * azimuth the window's normal + sweep s. home: the s of the fixed afternoon sun, where KEY_LIGHT's
 * elevation is reached (so the home light is today's key exactly), unless the scene names one.
 */
export function sunPath(scene) {
  const p = (scene && scene.sunPath) || defaultScene().sunPath, [lo, hi] = p.elev, k = angles(KEY);
  const home = p.home !== null && p.home !== undefined ? p.home : Math.sqrt(Math.max(0, 1 - (k.elev - lo) / (hi - lo)));
  const normal = k.azim - p.sweep * home;     // the window faces the noon sun; home is on the path
  return {
    lo, hi, sweep: p.sweep, home, normal,
    at(s) { return { elev: lo + (hi - lo) * (1 - s * s), azim: normal + p.sweep * s }; },
    dir(s) { const a = this.at(s); return direction(a.elev, a.azim); }
  };
}

/* ---- the window ----------------------------------------------------------------- */

/**
 * The window: a rectangle in a vertical plane `dist` ru off along the noon sun's azimuth, facing
 * back into the room, as small as holds the glass's beam (the glass's box, the tallest and widest of
 * the shapes, from the table up, with a margin) for every sun along the path. Returns
 * { centre, normal, eu, ev, half: [u, v], panes, bar, frame } in ru: eu runs along the window's
 * width (horizontal), ev up; normal points into the room.
 */
export function designWindow(scene) {
  const sc = scene || defaultScene(), w = sc.window, path = sunPath(sc);
  const out = direction(0, path.normal);                     // horizontal, toward the window
  const n = [-out[0], -out[1], -out[2]];                     // the window's normal, into the room
  const P0 = [out[0] * w.dist, 0, out[2] * w.dist];
  const ev = [0, 1, 0], eu = [n[2], 0, -n[0]];                // eu = ev x n: along the width
  // the glass's box (ru): widest cap 135, from the table (below the tallest glass, 252) to its top
  const box = [];
  for (const x of [-135, 135]) for (const y of [-252, 252]) for (const z of [-135, 135]) box.push([x, y, z]);
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (let i = 0; i <= 24; i++) {
    const L = path.dir(-1 + 2 * i / 24), ln = L[0] * n[0] + L[1] * n[1] + L[2] * n[2];
    for (const b of box) {
      // where the ray from b toward the light crosses the window's plane
      const t = ((P0[0] - b[0]) * n[0] + (P0[1] - b[1]) * n[1] + (P0[2] - b[2]) * n[2]) / ln;
      const h = [b[0] + t * L[0] - P0[0], b[1] + t * L[1] - P0[1], b[2] + t * L[2] - P0[2]];
      const u = h[0] * eu[0] + h[2] * eu[2], v = h[1];
      u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
    }
  }
  const m = w.margin, cu = (u0 + u1) / 2, cv = (v0 + v1) / 2;
  return {
    centre: [P0[0] + cu * eu[0], cv, P0[2] + cu * eu[2]], normal: n, eu, ev,
    half: [(u1 - u0) / 2 + m, (v1 - v0) / 2 + m], panes: w.panes.slice(), bar: w.bar, frame: w.frame
  };
}

/* ---- light states --------------------------------------------------------------- */

function sandBlock(src, soft) {
  const o = {};
  for (const k of SAND_KEYS) o[k] = src[k];
  o.tint = src.tint.slice();
  o.soft = soft || 0;
  return o;
}

/**
 * The sun at s on the path (home: the fixed afternoon sun): golden and lower toward its ends. Its
 * numbers set against the owner's picture (A3): the sky through the window bright enough to be seen
 * in the glass (its panes in the bulbs), the fill (bounce) and the exposure a warm, unwashed room.
 */
export function sunState(scene, s, veil = 0) {
  const path = sunPath(scene), at = s === undefined || s === null ? path.home : s, a = path.at(at);
  const low = Math.max(0, Math.min(1, (path.hi - a.elev) / (path.hi - path.lo)));     // 0 at noon, 1 at the path's ends
  const mix = (x, y, t) => x.map((v, i) => v + (y[i] - v) * t);
  return {
    v: LIGHT_V, kind: 'sun', dir: path.dir(at), disc: 0.0047, veil,
    colour: mix([1.0, 0.95, 0.88], [1.0, 0.70, 0.42], low * low),
    E: 2.4 * (1 - 0.25 * low * low),
    sky: mix([2.04, 2.28, 2.76], [2.16, 1.98, 1.98], low), windowSeen: 6,
    bounce: 0.75,
    tone: { exposure: 0.48, knee: 0.62, white: 4.0, blueShift: 0, wb: [1, 1, 1] },
    sand: sandBlock(SUNLIT.paper, veil)
  };
}

/**
 * The moon at home (C8): 'neutral' (recommended: neutral with a slight cool tint, like the dark
 * panel of the reference) or 'cool' (a clearly blue moonlight). A dim key, a darker sky, a tone map
 * that holds the room to the reference's charcoal and shifts it toward blue (the night's look, not a
 * blue lamp); the window's sky a few times the moonlit wall, so the glass shows it faintly.
 */
export function moonState(scene, tint = 'neutral', veil = 0) {
  const path = sunPath(scene), cool = tint === 'cool';
  if (tint !== 'neutral' && tint !== 'cool') throw new Error(`moonState: no moon "${tint}" (neutral or cool)`);
  return {
    v: LIGHT_V, kind: 'moon', dir: path.dir(path.home), disc: 0.0047, veil,
    colour: cool ? [0.62, 0.78, 1.0] : [0.90, 0.94, 1.0],
    E: 0.34,
    sky: cool ? [0.22, 0.32, 0.56] : [0.29, 0.32, 0.40], windowSeen: 8,
    bounce: 0.45,
    tone: { exposure: 0.30, knee: 0.55, white: 3.0, blueShift: cool ? 0.5 : 0.3, wb: cool ? [0.90, 0.98, 1.12] : [0.94, 1.0, 1.06] },
    sand: sandBlock(SUNLIT.dark, veil)
  };
}

/** The same light veiled (C6's Soft: a thin curtain over the window). */
export function veiled(state, veil = 1) {
  const s = JSON.parse(JSON.stringify(state));
  s.veil = veil; s.sand.soft = veil;
  return s;
}

/* ---- the checks -------------------------------------------------------------- */

const isNum = x => typeof x === 'number' && Number.isFinite(x);
const isVec = (x, n = 3, lo = -Infinity, hi = Infinity) => Array.isArray(x) && x.length === n && x.every(v => isNum(v) && v >= lo && v <= hi);

/** What is wrong with a scene ([] when nothing). */
export function sceneProblems(s) {
  const out = [], need = (ok, what) => { if (!ok) out.push(what); };
  if (!s || typeof s !== 'object') return ['a scene is an object'];
  need(s.v === SCENE_V, `v is ${s.v}, not ${SCENE_V}`);
  need(s.camera && isNum(s.camera.k) && s.camera.k > 0 && s.camera.k <= 0.5, 'camera.k: a number in (0, 0.5]');
  const r = s.room || {};
  need(r.wall && isNum(r.wall.z) && r.wall.z < -150 && isVec(r.wall.albedo, 3, 0, 1), 'room.wall: z behind the glass (< -150 ru), albedo three numbers in [0, 1]');
  need(r.table && isNum(r.table.front) && r.table.front > 150 && isVec(r.table.albedo, 3, 0, 1) && isNum(r.table.nosing) && r.table.nosing >= 0,
    'room.table: front in front of the frame (> 150 ru), albedo in [0, 1], nosing >= 0');
  need(r.below && isVec(r.below.albedo, 3, 0, 1) && isNum(r.below.shade) && r.below.shade >= 0, 'room.below: albedo in [0, 1], shade >= 0');
  need(r.reach && ['x', 'up', 'down'].every(k => isNum(r.reach[k]) && r.reach[k] >= 300), 'room.reach: x, up and down, each >= 300 ru');
  need(r.texture && isNum(r.texture.plaster) && isNum(r.texture.stone) && r.texture.plaster >= 0 && r.texture.stone >= 0, 'room.texture: plaster and stone >= 0');
  const w = s.window || {};
  need(isNum(w.dist) && w.dist > 0 && Array.isArray(w.panes) && w.panes.length === 2 && w.panes.every(v => Number.isInteger(v) && v >= 1 && v <= 12) &&
    isNum(w.bar) && w.bar >= 0 && isNum(w.frame) && w.frame >= 0 && isNum(w.margin) && w.margin >= 0, 'window: dist > 0, panes [columns, rows] whole 1-12, bar, frame and margin >= 0');
  const p = s.sunPath || {};
  need(isVec(p.elev, 2, 1, 89) && p.elev[0] < p.elev[1] && isNum(p.sweep) && p.sweep >= 0 && p.sweep <= 45 &&
    (p.home === null || (isNum(p.home) && p.home >= -1 && p.home <= 1)), 'sunPath: elev [low, noon] in (1, 89) degrees, sweep 0-45, home null or in [-1, 1]');
  need(['frame', 'caps', 'none', 'ring'].includes(s.frame), 'frame: frame, caps, none or ring');
  need(Object.prototype.hasOwnProperty.call(FINISHES, s.finish), `finish: one of ${Object.keys(FINISHES).join(', ')}`);
  if (!out.length) need(JSON.stringify(JSON.parse(JSON.stringify(s))) === JSON.stringify(s), 'the scene is JSON-able');
  return out;
}

/** What is wrong with a light state ([] when nothing). */
export function lightProblems(l) {
  const out = [], need = (ok, what) => { if (!ok) out.push(what); };
  if (!l || typeof l !== 'object') return ['a light state is an object'];
  need(l.v === LIGHT_V, `v is ${l.v}, not ${LIGHT_V}`);
  need(l.kind === 'sun' || l.kind === 'moon', 'kind: sun or moon');
  need(isVec(l.dir, 3, -1, 1) && Math.abs(Math.hypot(...l.dir) - 1) < 1e-6 && l.dir[1] > 0, 'dir: a unit vector toward the light, above the horizon');
  need(isNum(l.disc) && l.disc > 0 && l.disc < 0.1, 'disc: the angular radius, in (0, 0.1) rad');
  need(isNum(l.veil) && l.veil >= 0 && l.veil <= 1, 'veil: 0 clear to 1 fully veiled');
  need(l.windowSeen === undefined || (isNum(l.windowSeen) && l.windowSeen >= 0 && l.windowSeen <= 64), 'windowSeen: 0-64 (the window as reflections see it, a factor on its sky)');
  need(isVec(l.colour, 3, 0, 4) && isNum(l.E) && l.E >= 0 && isVec(l.sky, 3, 0, 4) && isNum(l.bounce) && l.bounce >= 0,
    'colour and sky: three numbers in [0, 4]; E and bounce >= 0');
  const t = l.tone || {};
  need(isNum(t.exposure) && t.exposure > 0 && isNum(t.knee) && t.knee >= 0 && t.knee < 1 && isNum(t.white) && t.white > t.knee + 0.05 &&
    isNum(t.blueShift) && t.blueShift >= 0 && t.blueShift <= 1 && isVec(t.wb, 3, 0.25, 4), 'tone: exposure > 0, knee in [0, 1), white above it, blueShift in [0, 1], wb three in [0.25, 4]');
  const sd = l.sand || {};
  need(SAND_KEYS.every(k => isNum(sd[k])) && isVec(sd.tint, 3, 0, 255) && isNum(sd.soft) && sd.soft >= 0 && sd.soft <= 1,
    `sand: ${SAND_KEYS.join(', ')} numbers, tint three in [0, 255], soft in [0, 1]`);
  need(!('edge' in l), 'no edge: the edge colour is the look\'s (the host\'s), not the light\'s');
  if (!out.length) need(JSON.stringify(JSON.parse(JSON.stringify(l))) === JSON.stringify(l), 'the light state is JSON-able');
  return out;
}

/**
 * Two light states and a share of the second, as one (the look fade, B.2): numbers mixed, the
 * direction mixed and made a unit again. What the sand reads (sandLight) and what tables are made of.
 */
export function mixLights(a, b, m) {
  if (!b || m <= 0) return a;
  if (!a || m >= 1) return b;
  const f = (x, y) => x + (y - x) * m, v = (x, y) => x.map((e, i) => f(e, y[i]));
  const d = v(a.dir, b.dir), dl = Math.hypot(...d) || 1;
  const sand = {};
  for (const k of SAND_KEYS) sand[k] = f(a.sand[k], b.sand[k]);
  sand.tint = v(a.sand.tint, b.sand.tint); sand.soft = f(a.sand.soft, b.sand.soft);
  return {
    v: LIGHT_V, kind: m < 0.5 ? a.kind : b.kind, dir: d.map(x => x / dl), disc: f(a.disc, b.disc), veil: f(a.veil, b.veil),
    colour: v(a.colour, b.colour), E: f(a.E, b.E), sky: v(a.sky, b.sky), windowSeen: f(a.windowSeen === undefined ? 1 : a.windowSeen, b.windowSeen === undefined ? 1 : b.windowSeen), bounce: f(a.bounce, b.bounce),
    tone: { exposure: f(a.tone.exposure, b.tone.exposure), knee: f(a.tone.knee, b.tone.knee), white: f(a.tone.white, b.tone.white),
      blueShift: f(a.tone.blueShift, b.tone.blueShift), wb: v(a.tone.wb, b.tone.wb) },
    sand
  };
}

export { KEY as KEY_LIGHT };
