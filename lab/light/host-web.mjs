/*
 * Hourglass light engine — the web host (light plan B.2: the engine has no page; a host gives it its
 * sizes, its frames and its targets, and feeds Real sand's grains into its sand layer). The work a page
 * does around the engine, apart from what it measures; the test page (test.mjs) runs on it, and
 * step 2's app adapter (app-light.mjs) starts from it:
 *   viewOf(win)                          the window's CSS size and device pixels a CSS px (at most 3)
 *   fitCanvas(canvas, view)              a canvas's backing store at the view's device pixels, its box the view's
 *   lightSize(view, cellPx)              setSize's argument: the view and CSS px a cell (the sand layer at the
 *                                        size Real sand's own canvas would have its cells at)
 *   sceneContext(canvas, device, format) a WebGPU canvas as the light's target (opaque, sRGB)
 *   sandInto(light, grains, sizeOnly)    the light's sand layer as a GrainRenderer's target, without touching
 *                                        realsand/ (plan B.8 [m6]: a size-only canvas, its texture the light's,
 *                                        its readback held off; step 2 gives grains.mjs a target option)
 *   fencedEncode(light, enc, target, pose, opts, onFail)   the light's frame, fenced: a throw is told to
 *                                        onFail (which switches the light off) and the frame carries on
 *   frames(fn)                           the display's frames: fn(now, visible) at each animation frame
 *   toneTable, appSandLight, sandLitLook the sunlit sand (the app draws Real sand Sunlit by default): Real
 *                                        sand's tone table and look.lit, from the light's sandLight (pure)
 * Part of the Hourglass project. License: GPL-3.0-or-later.
 */

/**
 * The test page's build this file is of (measure.mjs PAGE_BUILD): a browser can cache it apart from the page's other files,
 * and the page tells a mix (filesSay). Step 2's app adapter, which starts from this file, will carry the app's own stamp.
 */
export const PAGE_BUILD = '4';

/** The window's CSS size and its device pixels a CSS px, at most 3 (as Real sand's canvas). */
export function viewOf(win) {
  return { w: win.innerWidth, h: win.innerHeight, dpr: Math.min(win.devicePixelRatio || 1, 3) };
}
/** A canvas's backing store at the view's device pixels; its CSS box the view's. */
export function fitCanvas(canvas, view) {
  canvas.width = Math.round(view.w * view.dpr); canvas.height = Math.round(view.h * view.dpr);
  canvas.style.width = view.w + 'px'; canvas.style.height = view.h + 'px';
}
/** The light's setSize: the view, and cellPx CSS px a cell (Real sand's canvas's cells; 0 before a glass). */
export function lightSize(view, cellPx) { return { w: view.w, h: view.h, dpr: view.dpr, cellPx: cellPx || 0 }; }
/** A WebGPU canvas configured as the light's target: opaque (the room fills it), sRGB. */
export function sceneContext(canvas, device, format) {
  const ctx = canvas.getContext('webgpu');
  ctx.configure({ device, format, alphaMode: 'opaque', colorSpace: 'srgb' });
  return ctx;
}
/**
 * The light's sand layer as the target of a GrainRenderer made in offscreen mode on sizeOnly (a canvas that
 * is only { width, height }): its texture becomes the light's (a new one after a resize), and copyPending
 * held true so that its readback never runs. Returns the light's sandTarget() (the layer's size and
 * cellToTexel, where the grains are drawn: measure.mjs lookIntoTexture).
 */
export function sandInto(light, grains, sizeOnly) {
  const st = light.sandTarget();
  if (grains.tex !== st.texture) { sizeOnly.width = st.w; sizeOnly.height = st.h; grains.tex = st.texture; }
  grains.copyPending = true;
  return st;
}
/** The light's frame into enc, fenced: true when it recorded; a throw goes to onFail and false comes back. */
export function fencedEncode(light, enc, target, pose, opts, onFail) {
  try { light.encode(enc, target, pose, opts); return true; } catch (e) { onFail(e); return false; }
}
/** The display's frames: fn(now, visible) at every animation frame from the next on (visible: the page is shown). Returns stop. */
export function frames(fn) {
  let on = true;
  const step = now => { if (!on) return; requestAnimationFrame(step); fn(now, !document.hidden); };
  requestAnimationFrame(step);
  return () => { on = false; };
}

/* ---- the sunlit sand: Real sand's look.lit and tone table (realsand/grains.mjs encode, setTones) ---- */
/** realsand/grains.mjs TONE_LEVELS: the tone table's light levels (a level every 0.031 of light, from about 0.32). */
export const TONE_LEVELS = 48;
/** Sahara's sunlit record (sand/sands.js): the share of grains that may glint, how near the mirror direction a mica facet faces. */
export const SAND_SUN = Object.freeze({ glints: 0.10, mica: 0.955 });
/**
 * The sunlit sand's tone table for GrainRenderer.setTones, from a palette (realsand/palette.mjs: 256 x
 * [r, g, b, kind], encoded 0-1, kind 2 a mica grain): per level and seed the seed's colour at the level's
 * light (decoded, times 0.3245 + 0.031 level, encoded), bytes r, g, b and the seed's kind in the alpha
 * byte (253 mica, 255 a plain grain), as tonesFromLUT packs the app's. The app makes its table from the
 * classic sand's (glass/renderer.js sunTables), which a lab page does not load; the cost of drawing is the
 * same whatever the colours, and the picture close to the app's.
 */
export function toneTable(pal) {
  const out = new Uint32Array(TONE_LEVELS * 256);
  const dec = c => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4));
  const enc = c => (c <= 0.0031308 ? 12.92 * c : 1.055 * Math.pow(c, 1 / 2.4) - 0.055);
  const byte = c => Math.max(0, Math.min(255, Math.round(255 * enc(Math.min(1, Math.max(0, c))))));
  for (let l = 0; l < TONE_LEVELS; l++) {
    const k = 0.3245 + 0.031 * l;
    for (let s = 0; s < 256; s++) {
      const r = byte(dec(pal[4 * s]) * k), g = byte(dec(pal[4 * s + 1]) * k), b = byte(dec(pal[4 * s + 2]) * k), kind = pal[4 * s + 3] === 2 ? 253 : 255;
      out[(l << 8) | s] = (r | (g << 8) | (b << 16) | (kind << 24)) >>> 0;
    }
  }
  return out;
}
/**
 * The app's own light on sand alone (app-sand.mjs _litLook): the classic key (KEY_LIGHT, the screen's axes)
 * turned back by the glass's angle on screen, the half vector toward an eye straight in front, the look's
 * constants (sand/sands.js SUNLIT.paper: the light look's). In sandLight's shape (key, half, A, K, X, wrap, C, kw, kd, wd).
 */
export function appSandLight(key0, theta, sunlit) {
  const c = Math.cos(theta), sn = Math.sin(theta), L = [c * key0[0] - sn * key0[1], sn * key0[0] + c * key0[1], key0[2]];
  const hl = Math.hypot(L[0], L[1], L[2] + 1);
  const k = sunlit;
  return { key: L, half: [L[0] / hl, L[1] / hl, (L[2] + 1) / hl], A: k.A, K: k.K, X: k.X, wrap: k.wrap, C: k.C, kw: k.kw, kd: k.kd, wd: k.wd };
}
/**
 * grains.mjs encode's look.lit from a sand light (the light's sandLight(pose), or appSandLight) and the
 * glass's: cells, solver cells an app cell; hz, substeps a second; G, the field at rest (solver cells/s^2);
 * H, the glass's height (solver cells); down, this frame's field in the grid's axes; frame, a count of lit
 * frames; fresh, new beds (a fill, a swap). As app-sand.mjs _litLook makes it: a grain moves above 2 cells/s,
 * a crowded point lies in a bed below 2 % of a free fall over the glass; the beds' floor at the end the field
 * points to (the app holds a new floor a quarter second first). null: no light.
 */
export function sandLitLook(sl, { cells, hz, G, H, down, frame = 0, fresh = false }) {
  if (!sl) return null;
  const dn = down || [0, -G];
  return { key: sl.key.slice(0, 3), half: sl.half.slice(0, 3), A: sl.A, K: sl.K, X: sl.X, wrap: sl.wrap, C: sl.C, kw: sl.kw, kd: sl.kd, wd: sl.wd,
    cells, deep: 0, share: SAND_SUN.glints, mica: SAND_SUN.mica, glint: [1, 1, 1], still: 2 / hz,
    slow: 0.02 * Math.sqrt(2 * Math.max(G, 1) * H) / hz, frame, fresh: !!fresh, down: [dn[0], dn[1]], g: G, side: dn[1] > 0 ? -1 : 1 };
}
