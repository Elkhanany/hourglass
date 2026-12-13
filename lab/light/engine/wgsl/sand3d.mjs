/*
 * Hourglass light engine — a trial (lab only, behind quality.sand3d; off, nothing here is compiled): the
 * sand as a 3D body inside the glass instead of the card at z = 0. docs/design/light.md, "Trial: the sand
 * as a 3D body".
 *
 *   SAND_BODY      a compute pass beside the occupancy's: per bulb and per column across the sand's own
 *                  gravity (256 columns), the top of the bed from the bulb's far end (the highest point
 *                  under which a trailing 2-cell window is 70 % sand: a thin trail up a wall is not bed),
 *                  opened (spikes narrower than ~7 cells go: the stream standing on the pile, stray grains),
 *                  smoothed (three 13-column boxes) and moved as a whole to keep the opened bed's volume;
 *                  beside it the bed's least-squares slope and the profile less that slope, made
 *                  symmetric about the axis; written after the occupancy rows
 *   sand3dPatch    the composite's WGSL with the body in it: the camera's way marches the body on each
 *                  stretch of the bore (a height-field march over the column tables: the symmetric profile
 *                  revolved about the vertical through the neck plus the slope, or the table extruded in
 *                  depth when the glass is mid-turn), the body is lit by the room's sun or moon (window,
 *                  self-shadow, the room's soft light) relative to a face toward the eye, so Real sand's
 *                  own colour stays; its grains are made on the body (a 3D Voronoi in the glass's frame, a
 *                  texel of Real sand's picture for each grain's colour, a small light of its own); the
 *                  stream is a round column about the axis below the neck; the card keeps the grains in
 *                  flight elsewhere, shaded as a round thread
 *
 * The occupancy buffer's tail (vec4f, from 2h; h: the layer's rows; the SB_* offsets below, the same in every pass):
 *   2h + 0   header A (host): up.x, up.y (the sand's up in the layer's frame), N columns, wRev (1 revolved, 0 extruded)
 *   2h + 1   header B (host): s0 (the first column's s), ds (cells a column), u0 (where the walk starts), du (cells a step)
 *   2h + 2   header C (host): layers (1: a layered sand), dtMs, turning, tier
 *   2h + 3   header D (host): debug mode, stream, colour rule (0 round 2's; over 0 the tone + residual rule, the
 *            value being the residual's gain: 1, or SB_DEV_LAYERED for a layered sand), bounce (0 off, 1 on)
 *   2h + 4, 5   bulb records (top, bottom; GPU): the highest surface, steps of the walk, the slope k (revolved
 *            H = sym(r) + k s), the volume offset added to every column
 *   2h + 6, 7   bulb states (GPU, kept across passes): wBed, loose, fill, init
 *   2h + 8, 9   the stream's thread (GPU; slot 8 only, slot 9 is free): its top and its foot (u, cells), its
 *            radius, pour (1 while the slice has grains in flight under the neck)
 *   2h + 10, 11 bulb extras (GPU): the bright flank of the slice (-1 left, +1 right, 0 not yet chosen; kept across
 *            passes), the thread's slide (bulb 1's: cells, kept), the even profile's rim (its highest point: the
 *            height, and how far from the axis)
 *   2h + 12 + b N + i   column i of bulb b: surface height H, the bed's floor, valid (0 or 1), the symmetric
 *            profile's height (or -1e4)
 *   then the low-pass grid of the slice (one node per cell of the layer's frame, gW x gH, n nodes, row-major from the
 *   layer's top left): G (ceil(n / 4) vec4f, one f32 a node: r + 256 g + 65536 b, 8-bit, unpremultiplied, -1 where
 *   no sand), then the box means I and the row blur I2 (ceil(n / 2) vec4f each, two f32 a node: r + 4096 g and
 *   b + 4096 a, each the mean x 16, exact integers)
 * License: GPL-3.0-or-later.
 */

/** Columns a bulb (the workgroup's size: the default limit 256). */
export const SAND3D_N = 256;
/** The tail's slots (vec4f from 2h): headers A-D, bulb records, bulb states, stream, bulb extras, columns. */
const SB_COLS = 12;
/** The low-pass grid's nodes for a layer frame of gW x gH cells (the same rule as the WGSL's sbGridDims). */
const gridNodes = (gW, gH) => Math.max(1, Math.ceil(gW - 1e-3)) * Math.max(1, Math.ceil(gH - 1e-3));
/** vec4f slots after the occupancy rows: the headers and records, the columns, the grid G and its two intermediates. */
export const sand3dTail = (gW = 0, gH = 0) => {
  const n = gW > 0 && gH > 0 ? gridNodes(gW, gH) : 0;
  return SB_COLS + 2 * SAND3D_N + Math.ceil(n / 4) + 2 * Math.ceil(n / 2);
};
/** The grid's three passes: invocations (nodes a pass's invocation: 2, 2, 4) and workgroups of 256. */
export function sand3dGridGroups(gW, gH) {
  const n = gridNodes(gW, gH);
  return { box: Math.ceil(Math.ceil(n / 2) / 256), h: Math.ceil(Math.ceil(n / 2) / 256), v: Math.ceil(Math.ceil(n / 4) / 256) };
}
/**
 * The stream's default candidate: 0 round 2's rods (a round rod wherever the slice has a grain on the axis under the
 * neck: Real sand's own drips), 1 the thread (one unbroken round thread from the neck to the lower body while the
 * slice has grains in flight under the neck). Section 7 of light.md.
 */
export const SB_STREAM_DEFAULT = 0;
/**
 * The gain of a layered sand's residual (round 3's colour rule). Its low-pass is 1.5 cells wide, not 4, so it holds
 * more of each texel itself and the residual against it is smaller: 0.90 to 0.95 of the residual against 4 cells,
 * measured on the plain sands' own slices (0.953 for unrelated grains). The host writes it into the header, so the
 * composite pays no read for it.
 */
const SB_DEV_LAYERED = 1.07;
/**
 * The blend window between the extruded and the revolved body, over |up.y| (the cosine of the lean): the revolved
 * body alone up to a lean of about 50 degrees, the extruded one alone past about 75. Round 2's window (kept beside
 * it; opts.blend 'r2') began to blend at 40 degrees: at 45 the body was 6 % extruded, and where the extruded table
 * ends the height stepped by 6 % of the two tables' difference (0.9 to 5.9 cells on the leaning captures): a crease.
 */
const SB_BLEND = [0.26, 0.64];
const SB_BLEND_R2 = [0.34, 0.77];

/**
 * The header the host writes (16 floats at 2h): A the sand's up, the table's span; B the walk; C the sand's kind
 * and the frame's; D the debug mode and the choices (opts: { tiltDeg, rev, blend ('r2': round 2's window), layers,
 * debug, stream, colour, bounce, turning, tier }).
 */
export function sand3dHeader(opts, g, texelsPerCell, dtMs = 0, turning = 0) {
  const o = opts || {};
  const t = (o.tiltDeg || 0) * Math.PI / 180;
  // gravity turned from -y toward +x by tilt: g = (sin t, -cos t); up = -g
  const ux = -Math.sin(t), uy = Math.cos(t);
  const R = g.R + 3, HB = g.HB + 3;
  const S = R * Math.abs(uy) + HB * Math.abs(ux), L = HB * Math.abs(uy) + R * Math.abs(ux);
  const N = SAND3D_N, ds = 2 * S / N, du = 1 / Math.max(texelsPerCell, 0.5);
  let rev = o.rev !== undefined && o.rev !== 'auto' ? +o.rev : null;
  if (rev === null) { const [a0, a1] = o.blend === 'r2' ? SB_BLEND_R2 : SB_BLEND, a = Math.abs(uy), x = Math.min(1, Math.max(0, (a - a0) / (a1 - a0))); rev = x * x * (3 - 2 * x); }
  const num = (v, d) => (v === undefined || v === null ? d : +v);
  const turn = o.turning !== undefined ? +o.turning : turning;
  return new Float32Array([ux, uy, N, rev, -S, ds, -L, du,
    o.layers ? 1 : 0, Math.max(0, Math.min(100, dtMs)), turn, num(o.tier, 0),
    num(o.debug, 0), num(o.stream, SB_STREAM_DEFAULT), num(o.colour, 1) > 0.5 ? (o.layers ? SB_DEV_LAYERED : 1) : 0, num(o.bounce, 1)]);
}
/** The re-run key of the body pass: the header without dtMs. */
export const sand3dKey = hd => Array.from(hd).filter((_, i) => i !== 9).join(',');

/** The tail's slots and the grid's layout, shared by the body pass and the composite. */
const TAIL_WGSL = `
const SB_HC: u32 = 2u;
const SB_HD: u32 = 3u;
const SB_REC: u32 = 4u;
const SB_STATE: u32 = 6u;
const SB_STRM: u32 = 8u;
const SB_EXTRA: u32 = 10u;
const SB_COLS: u32 = ${SB_COLS}u;
const SB_N: u32 = ${SAND3D_N}u;
/** The thread's band: how far from the axis a grain in flight under the neck counts as the stream's (cells). */
const SB_THREAD_BAND: f32 = 5.5;
/** The low-pass grid's size (nodes across, down): one a cell of the layer's frame (the host's gridNodes). */
fn sbGridDims(dims: vec2u) -> vec2u {
  return vec2u(max(1u, u32(ceil(f32(dims.x) / U.sandMap.x - 1e-3))), max(1u, u32(ceil(f32(dims.y) / U.sandMap.y - 1e-3))));
}
/** Where G, I and I2 start (vec4f slots), after the columns. */
fn sbGridG(base: u32) -> u32 { return base + SB_COLS + 2u * SB_N; }
fn sbGridI(base: u32, n: u32) -> u32 { return sbGridG(base) + (n + 3u) / 4u; }
fn sbGridI2(base: u32, n: u32) -> u32 { return sbGridI(base, n) + (n + 1u) / 2u; }
`;

export const SAND_BODY = TAIL_WGSL + `
/** How fast the thread's grains slide down (cells a second). A placeholder, NOT measured: the motion work's pour
 *  sequence gives the slice's own speed at mid fall. It acts only through the header's dtMs (0 in every still). */
const SB_V_FALL: f32 = 120.0;
var<workgroup> sbH: array<f32, 256>;
var<workgroup> sbV: array<f32, 256>;
var<workgroup> sbE: array<f32, 256>;

fn sbBase() -> u32 { return 2u * u32(textureDimensions(sandIn).y); }
/** The layer's alpha at a point of its frame (cells), 0 outside it. */
fn sbAlpha(q: vec2f) -> f32 {
  let dims = vec2f(textureDimensions(sandIn));
  let tx = U.sandMap.z + q.x * U.sandMap.x;
  let ty = U.sandMap.w - q.y * U.sandMap.y;
  if (tx < 0.0 || ty < 0.0 || tx >= dims.x || ty >= dims.y) { return 0.0; }
  return textureLoad(sandIn, vec2u(u32(tx), u32(ty)), 0).a;
}

/** A box of 2 R + 1 columns over the valid ones (sbH in, sbE out; the valid ones only, an edge keeps its own). */
fn sbBox(li: u32, R: i32) {
  var sum = 0.0;
  var cnt = 0.0;
  for (var j = -R; j <= R; j++) {
    let i = i32(li) + j;
    if (i >= 0 && i < 256 && sbV[u32(i)] > 0.5) { sum += sbH[u32(i)]; cnt += 1.0; }
  }
  sbE[li] = select(-1e4, sum / max(cnt, 1.0), sbV[li] > 0.5);
}

/** One workgroup a bulb (0 top, 1 bottom), one invocation a column. */
@compute @workgroup_size(256) fn csSandBody(@builtin(workgroup_id) wg: vec3u, @builtin(local_invocation_index) li: u32) {
  let base = sbBase();
  let h0 = occOut[base];
  let h1 = occOut[base + 1u];
  let up = h0.xy;
  let e = vec2f(up.y, -up.x);
  let N = u32(h0.z);
  let b = wg.x;
  let s = h1.x + (f32(li) + 0.5) * h1.y;
  let du = h1.w;
  let steps = u32(ceil(-2.0 * h1.z / du));
  // the walk up the column from the bulb's far end: the top of the first bed, where the bed is and not its highest
  // grain (as Real sand's relief takes it): the last height at which the sand fills WIN cells under it at least
  // FULL; the bed ends where WIN cells go by with (almost) nothing (a sparse trail of grains up a wall, the stream
  // standing on the pile, a grain in flight are not the bed)
  let WIN = 2.0;
  let FULL = 0.7;
  let K = clamp(u32(round(WIN / du)), 1u, 24u);
  var ring: array<f32, 24>;
  for (var k = 0u; k < 24u; k++) { ring[k] = 0.0; }
  var fill = 0.0;
  var start = -1e9;
  var top = -1e9;
  var found = false;
  for (var k = 0u; k < steps; k++) {
    let u = h1.z + f32(k) * du;
    let q = s * e + u * up;
    let inBulb = select((q.y < 0.0), (q.y > 0.0), b == 0u);
    let a = select(0.0, 1.0, inBulb && sbAlpha(q) > 0.35);
    fill += a - ring[k % K];
    ring[k % K] = a;
    if (a > 0.5 && start < -1e8) { start = u; }
    if (start > -1e8 && fill >= FULL * f32(K)) { top = u - (1.0 - FULL) * WIN; }
    if (start > -1e8 && fill < 0.5 && u - start > WIN) {
      if (top > -1e8) { found = true; break; }
      start = -1e9;
    }
  }
  if (!found && top > -1e8) { found = true; }
  let raw = select(-1e4, top, found);
  sbH[li] = raw;
  sbV[li] = select(0.0, 1.0, found && li < N);
  workgroupBarrier();
  // the opening: erosion then dilation over 7 columns, the valid ones only (an edge against no sand keeps its height)
  let W = 3i;
  var mn = 1e9;
  for (var j = -W; j <= W; j++) {
    let i = i32(li) + j;
    if (i >= 0 && i < 256 && sbV[u32(i)] > 0.5) { mn = min(mn, sbH[u32(i)]); }
  }
  sbE[li] = select(-1e4, mn, sbV[li] > 0.5);
  workgroupBarrier();
  var mx = -1e9;
  for (var j = -W; j <= W; j++) {
    let i = i32(li) + j;
    if (i >= 0 && i < 256 && sbV[u32(i)] > 0.5) { mx = max(mx, sbE[u32(i)]); }
  }
  let opened = select(-1e4, min(mx, raw), sbV[li] > 0.5);
  workgroupBarrier();
  sbH[li] = opened;
  workgroupBarrier();
  // smoothed: three boxes of 13 columns (about 10 cells each; together a bell of about 6 cells): a poured heap is
  // smooth at this scale, a cone below and a crater above, not the slice's dimples and grain-high steps
  for (var it = 0; it < 3; it++) {
    sbBox(li, 6);
    workgroupBarrier();
    sbH[li] = sbE[li];
    workgroupBarrier();
  }
  let Hs = sbH[li];
  // thread 0: the bed's slope (a least-squares line through the columns with sand, k s: a bed leaning across the
  // gravity frame, as Real sand leaves it soon after a lean), the highest surface
  if (li == 0u) {
    var n = 0.0;
    var sx = 0.0;
    var sy = 0.0;
    var sxy = 0.0;
    var sxx = 0.0;
    var hi = -1e4;
    for (var i = 0u; i < N; i++) {
      if (sbV[i] < 0.5) { continue; }
      let si = h1.x + (f32(i) + 0.5) * h1.y;
      n += 1.0; sx += si; sy += sbH[i]; sxy += si * sbH[i]; sxx += si * si;
      hi = max(hi, sbH[i]);
    }
    let den = sxx - sx * sx / max(n, 1.0);
    occOut[base + SB_REC + b] = vec4f(hi, f32(steps), select(0.0, (sxy - sx * sy / max(n, 1.0)) / den, n > 8.0 && den > 1.0), 0.0);
  }
  workgroupBarrier();
  storageBarrier();
  // the revolved body's profile: the bed less its slope, even about the axis (the mean of the column and its
  // mirror, or the one with sand); revolved, plus the slope again (a leaning bed stays a plane, not a bulge)
  let kb = occOut[base + SB_REC + b].z;
  let mi = N - 1u - min(li, N - 1u);
  let vm = sbV[mi] > 0.5;
  let vs = sbV[li] > 0.5;
  let sm = h1.x + (f32(mi) + 0.5) * h1.y;
  let Dl = Hs - kb * s;
  let Dm = sbH[mi] - kb * sm;
  var Hsym = -1e4;
  if (vs && vm) { Hsym = 0.5 * (Dl + Dm); } else if (vs) { Hsym = Dl; } else if (vm) { Hsym = Dm; }
  sbE[li] = select(0.0, 1.0, vs || vm);
  workgroupBarrier();
  // (the volume: each column's share of sum |s| (smoothed - opened), summed by thread 0 through sbH)
  let dv = select(0.0, abs(s) * (Hs - opened), vs);
  let wv = select(0.0, abs(s), vs);
  workgroupBarrier();
  sbH[li] = dv;
  workgroupBarrier();
  if (li == 0u) {
    var sd = 0.0;
    for (var i = 0u; i < N; i++) { sd += sbH[i]; }
    occOut[base + SB_REC + b].w = sd;
  }
  workgroupBarrier();
  sbH[li] = wv;
  workgroupBarrier();
  if (li == 0u) {
    var sw = 0.0;
    for (var i = 0u; i < N; i++) { sw += sbH[i]; }
    let r = occOut[base + SB_REC + b];
    let off = -r.w / max(sw, 1e-3);
    occOut[base + SB_REC + b] = vec4f(r.x + off, r.y, r.z, off);
  }
  workgroupBarrier();
  storageBarrier();
  let off = occOut[base + SB_REC + b].w;
  if (li < N) { occOut[base + SB_COLS + b * N + li] = vec4f(select(-1e4, Hs + off, vs), start, select(0.0, 1.0, vs), select(-1e4, Hsym + off, sbE[li] > 0.5)); }
  // the slice's bright flank in this bulb (Real sand bakes a key light of its own into its picture, so one flank of
  // the bed is lit): the mean luma 1 to 6 cells in from the glass on each flank, one height of the bulb a column;
  // the other flank takes over only when it is over 5 % brighter (it does not flip back and forth)
  let L = lathe(0u);
  let yl = select(-1.0, 1.0, b == 0u) * (f32(li) + 1.0);
  let R = lRadius(L, lHeight(L, select(yl, -yl, U.gls2.w > 0.5)));
  var fl = vec4f(0.0);
  if (R > 7.0) {
    for (var k = 1; k <= 6; k++) {
      let xr = R - f32(k);
      let a = sbLumaAt(vec2f(-xr, yl));
      if (a >= 0.0) { fl.x += a; fl.y += 1.0; }
      let c = sbLumaAt(vec2f(xr, yl));
      if (c >= 0.0) { fl.z += c; fl.w += 1.0; }
    }
  }
  workgroupBarrier();
  storageBarrier();
  sbH[li] = fl.x; sbV[li] = fl.y; sbE[li] = fl.z;
  workgroupBarrier();
  var sumL = 0.0;
  var cntL = 0.0;
  var sumR = 0.0;
  if (li == 0u) { for (var i = 0u; i < 256u; i++) { sumL += sbH[i]; cntL += sbV[i]; sumR += sbE[i]; } }
  workgroupBarrier();
  sbH[li] = fl.w;
  workgroupBarrier();
  if (li == 0u) {
    var cntR = 0.0;
    for (var i = 0u; i < 256u; i++) { cntR += sbH[i]; }
    let ex = occOut[base + SB_EXTRA + b];
    var flank = ex.x;
    if (cntL > 8.0 && cntR > 8.0) {
      let mL = sumL / cntL;
      let mR = sumR / cntR;
      if (flank == 0.0) { flank = select(1.0, -1.0, mL >= mR); }
      else if (flank < 0.0 && mR > 1.05 * mL) { flank = 1.0; }
      else if (flank > 0.0 && mL > 1.05 * mR) { flank = -1.0; }
    }
    // the even profile's rim: its highest point and how far from the axis that is (a dip lies inside it: the
    // composite shades a point by how far under the rim it is; a pile's rim is its own top, on the axis)
    var rim = vec2f(-1e4, 0.0);
    for (var i = 0u; i < N; i++) {
      let cw = occOut[base + SB_COLS + b * N + i].w;
      if (cw > rim.x) { rim = vec2f(cw, abs(h1.x + (f32(i) + 0.5) * h1.y)); }
    }
    // (bulb 1's: the thread's slide, how far its grains have fallen since the last pass)
    var phase = ex.y;
    if (b == 1u) { phase = fract((phase + SB_V_FALL * occOut[base + SB_HC].y * 1e-3) / 4096.0) * 4096.0; }
    occOut[base + SB_EXTRA + b] = vec4f(flank, phase, rim.x, rim.y);
  }
  // The stream's thread (bulb 1's workgroup): grains in flight under the neck. Down the sand's vertical through the
  // neck, in bins of half a cell (two a column's invocation), a bin has sand in flight if the slice has a grain
  // within SB_THREAD_BAND cells of the axis there (Real sand's grains leave the neck anywhere across its bore), it is
  // over 4 cells under the neck (clear of sand at rest in its mouth) and over 3 cells above the lower body on the
  // axis. While two bins or more have (a cell of sand in flight) the thread stands from the neck to the lower body,
  // or, where the axis has none, to the lowest grain in flight. The body never feeds back: the thread is a way of
  // drawing what the slice shows.
  let pile = max(occOut[base + SB_COLS + N + N / 2u - 1u].w, occOut[base + SB_COLS + N + N / 2u].w);
  var inFl = vec2f(0.0);
  var wid = 0.0;
  for (var k = 0u; k < 2u; k++) {
    let ub = -1.0 - 0.5 * f32(2u * li + k);
    var cnt = 0.0;
    for (var m = 0; m < 12; m++) {
      let q = (f32(m) - 5.5) * (SB_THREAD_BAND / 5.5) * e + ub * up;
      if (q.y < 0.0 && sbAlpha(q) > 0.35) { cnt += 1.0; }
    }
    if (cnt > 0.5 && ub < -4.0 && ub > pile + 3.0) { inFl[k] = 1.0; wid += cnt; }
  }
  workgroupBarrier();
  sbH[li] = inFl.x; sbV[li] = inFl.y; sbE[li] = wid;
  workgroupBarrier();
  if (li == 0u && b == 1u) {
    var bins = 0.0;
    var sum = 0.0;
    var low = 0.0;
    for (var i = 0u; i < 256u; i++) {
      if (sbH[i] > 0.5) { bins += 1.0; low = -1.0 - f32(i); }
      if (sbV[i] > 0.5) { bins += 1.0; low = -1.5 - f32(i); }
      sum += sbE[i];
    }
    // (its radius: half the sand's mean width across the band where it is in flight: a grain or two)
    let rad = clamp(0.5 * (SB_THREAD_BAND / 5.5) * sum / max(bins, 1.0), 0.45, 0.9);
    occOut[base + SB_STRM] = vec4f(0.0, select(low - 0.25, pile - 2.0, pile > -1e3), rad, select(0.0, 1.0, bins >= 2.0));
  }
}

/** The slice's luma (encoded, unpremultiplied) at a point of its frame (cells) where it is sand (alpha over 0.8), else -1. */
fn sbLumaAt(q: vec2f) -> f32 {
  let dims = vec2f(textureDimensions(sandIn));
  let tx = U.sandMap.z + q.x * U.sandMap.x;
  let ty = U.sandMap.w - q.y * U.sandMap.y;
  if (tx < 0.0 || ty < 0.0 || tx >= dims.x || ty >= dims.y) { return -1.0; }
  let px = textureLoad(sandIn, vec2u(u32(tx), u32(ty)), 0);
  if (px.a < 0.8) { return -1.0; }
  return dot(px.rgb / px.a, vec3f(0.2126, 0.7152, 0.0722));
}

/*
 * The low-pass grid of the slice (the grains' layer tone, sbGrainColour): one node a cell of the layer's frame.
 * 1. csSandGridBox: a node's cell's mean (premultiplied) into I; 2. csSandGridH: a Gaussian along the rows, I -> I2;
 * 3. csSandGridV: the same down the columns, unpremultiplied, into G (-1 where the blurred alpha is under 0.05).
 * sigma: 4 cells for a plain sand (its stripes of a few grains and of the slice's baked light go), 1.5 for a
 * layered one (its layers, 5 to 10 cells thick, stay). Each invocation makes whole vec4f slots (2, 2 and 4 nodes).
 */
fn sbGridSigma() -> f32 { return select(4.0, 1.5, occOut[sbBase() + SB_HC].x > 0.5); }
/** A node's two packed f32 (the mean x 16 of r, g and b, a; 12-bit integers) from I or I2. */
fn sbGridPack(v: vec4f) -> vec2f {
  let q = clamp(round(v * 16.0 * 255.0), vec4f(0.0), vec4f(4080.0));
  return vec2f(q.x + 4096.0 * q.y, q.z + 4096.0 * q.w);
}
fn sbGridUnpack(p: vec2f) -> vec4f {
  let a = u32(p.x);
  let c = u32(p.y);
  return vec4f(f32(a & 4095u), f32(a >> 12u), f32(c & 4095u), f32(c >> 12u)) / (16.0 * 255.0);
}
fn sbGridNodeOf(slot: u32, k: u32) -> vec2f { let v = occOut[slot + k / 2u]; return select(v.xy, v.zw, (k & 1u) == 1u); }
fn sbGridBoxNode(dims: vec2u, gd: vec2u, k: u32) -> vec4f {
  if (k >= gd.x * gd.y) { return vec4f(0.0); }
  let i = k % gd.x;
  let j = k / gd.x;
  // (a texel belongs to the node its middle lies in)
  let x0 = u32(max(ceil(f32(i) * U.sandMap.x - 0.5), 0.0));
  let x1 = min(u32(max(ceil(f32(i + 1u) * U.sandMap.x - 0.5), 0.0)), dims.x);
  let y0 = u32(max(ceil(f32(j) * U.sandMap.y - 0.5), 0.0));
  let y1 = min(u32(max(ceil(f32(j + 1u) * U.sandMap.y - 0.5), 0.0)), dims.y);
  var acc = vec4f(0.0);
  var cnt = 0.0;
  for (var y = y0; y < y1; y++) {
    for (var x = x0; x < x1; x++) { acc += textureLoad(sandIn, vec2u(x, y), 0); cnt += 1.0; }
  }
  return acc / max(cnt, 1.0);
}
@compute @workgroup_size(256) fn csSandGridBox(@builtin(global_invocation_id) gid: vec3u) {
  let dims = textureDimensions(sandIn);
  let gd = sbGridDims(dims);
  let n = gd.x * gd.y;
  let slot = gid.x;
  if (2u * slot >= n) { return; }
  let a = sbGridPack(sbGridBoxNode(dims, gd, 2u * slot));
  let c = sbGridPack(sbGridBoxNode(dims, gd, 2u * slot + 1u));
  occOut[sbGridI(sbBase(), n) + slot] = vec4f(a, c);
}
fn sbGridBlur(src: u32, gd: vec2u, k: u32, along: vec2i) -> vec4f {
  let n = gd.x * gd.y;
  if (k >= n) { return vec4f(0.0); }
  let sg = sbGridSigma();
  let r = i32(ceil(2.5 * sg));
  let i = i32(k % gd.x);
  let j = i32(k / gd.x);
  var acc = vec4f(0.0);
  var ws = 0.0;
  for (var t = -r; t <= r; t++) {
    let w = exp(-0.5 * f32(t * t) / (sg * sg));
    ws += w;
    let ii = i + t * along.x;
    let jj = j + t * along.y;
    if (ii < 0 || jj < 0 || ii >= i32(gd.x) || jj >= i32(gd.y)) { continue; }
    acc += w * sbGridUnpack(sbGridNodeOf(src, u32(jj) * gd.x + u32(ii)));
  }
  return acc / ws;
}
@compute @workgroup_size(256) fn csSandGridH(@builtin(global_invocation_id) gid: vec3u) {
  let gd = sbGridDims(textureDimensions(sandIn));
  let n = gd.x * gd.y;
  let slot = gid.x;
  if (2u * slot >= n) { return; }
  let src = sbGridI(sbBase(), n);
  let a = sbGridPack(sbGridBlur(src, gd, 2u * slot, vec2i(1, 0)));
  let c = sbGridPack(sbGridBlur(src, gd, 2u * slot + 1u, vec2i(1, 0)));
  occOut[sbGridI2(sbBase(), n) + slot] = vec4f(a, c);
}
@compute @workgroup_size(256) fn csSandGridV(@builtin(global_invocation_id) gid: vec3u) {
  let gd = sbGridDims(textureDimensions(sandIn));
  let n = gd.x * gd.y;
  let slot = gid.x;
  if (4u * slot >= n) { return; }
  let src = sbGridI2(sbBase(), n);
  var o = vec4f(-1.0);
  for (var q = 0u; q < 4u; q++) {
    let v = sbGridBlur(src, gd, 4u * slot + q, vec2i(0, 1));
    if (v.a >= 0.05) {
      let c = clamp(round(255.0 * v.rgb / v.a), vec3f(0.0), vec3f(255.0));
      o[q] = c.r + 256.0 * c.g + 65536.0 * c.b;
    }
  }
  occOut[sbGridG(sbBase()) + slot] = o;
}
`;

/** The body's WGSL in the composite: the tables, the march, the light and the colour. */
const BODY = TAIL_WGSL + `
const SAND3D: bool = true;
/**
 * Debug (header D's mode; 0 in every picture that is not a debug still): 1 an exhausted march magenta; 2 masks
 * (the body green, the stream blue, the card's drawn texels red with g = their gap / 8 cells); 3 the march's counts
 * (r steps, g bisections, b self-shadow samples, / 255); (4, the height, comes with F5); 5 the colour rule alone
 * (no light, no grain shade); 6 reads (r H evaluations, g
 * texture reads, b grid loads, / 255). Exact colours, written after the glass's layers. Every counter and branch sits
 * under sbDbg != 0 (read once a pixel), so a picture pays one compare.
 */
var<private> sbDbg: u32 = 0u;
var<private> sbDbgSet: bool = false;
var<private> sbDbgCol: vec3f = vec3f(0.0);
/** (march steps, bisections, self-shadow samples, H evaluations), (texture reads, grid loads, exhausted marches, -) */
var<private> sbCnt: vec4u = vec4u(0u);
var<private> sbCnt2: vec4u = vec4u(0u);
/** The card's gap to the body where it was last asked (the mask's red texels). */
var<private> sbGapLast: f32 = 0.0;
fn sbDbgInit() { sbDbg = 0u; sbDbgSet = false; sbCnt = vec4u(0u); sbCnt2 = vec4u(0u); }
/** Where the camera's way entered the bore last (its normal, the glass frame): the sand against the glass. */
var<private> sbEntryN: vec3f = vec3f(0.0, 0.0, 1.0);

fn sbBase() -> u32 { return 2u * u32(U.sandSz.z); }
fn sbTurned(p: vec3f) -> vec3f { return select(p, vec3f(-p.x, -p.y, p.z), U.gls2.w > 0.5); }
struct SbFrame { up: vec2f, e: vec2f, N: u32, wRev: f32, s0: f32, ds: f32 };
fn sbFrame() -> SbFrame {
  let h0 = occ[sbBase()];
  let h1 = occ[sbBase() + 1u];
  var f: SbFrame;
  f.up = h0.xy; f.e = vec2f(h0.y, -h0.x); f.N = u32(h0.z); f.wRev = h0.w; f.s0 = h1.x; f.ds = h1.y;
  return f;
}
/** A column's surface at s (cells across the sand's gravity) in bulb b: (H, 1) or (-1e4, 0) where there is no sand. */
fn sbCol(F: SbFrame, b: u32, s: f32) -> vec2f { return sbColOf(F, b, s, false); }
/** The same, of the table (sym: its profile made even about the axis, for the revolved body). */
fn sbColOf(F: SbFrame, b: u32, s: f32, sym: bool) -> vec2f {
  let f = (s - F.s0) / F.ds - 0.5;
  if (f < -0.5 || f > f32(F.N) - 0.5) { return vec2f(-1e4, 0.0); }
  let i0 = u32(clamp(floor(f), 0.0, f32(F.N - 1u)));
  let i1 = min(i0 + 1u, F.N - 1u);
  let t = clamp(f - floor(f), 0.0, 1.0);
  let base = sbBase() + SB_COLS + b * F.N;
  let a4 = occ[base + i0];
  let c4 = occ[base + i1];
  let a = select(a4.xz, vec2f(a4.w, select(0.0, 1.0, a4.w > -1e3)), sym);
  let c = select(c4.xz, vec2f(c4.w, select(0.0, 1.0, c4.w > -1e3)), sym);
  if (a.y > 0.5 && c.y > 0.5) { return vec2f(mix(a.x, c.x, t), 1.0); }
  if (a.y > 0.5 && t < 0.5) { return vec2f(a.x, 1.0); }
  if (c.y > 0.5 && t >= 0.5) { return vec2f(c.x, 1.0); }
  return vec2f(-1e4, 0.0);
}
/**
 * The body's surface over (s, z) in bulb b: revolved about the vertical through the neck (the table's even
 * profile at the radius, plus its fitted slope k s: no lump of one side is carried round), or extruded in depth
 * (mid-turn: the sand lies along the bore, each cut across the glass's axis a level segment of the bore), blended
 * by wRev.
 */
fn sbHeight(F: SbFrame, b: u32, s: f32, z: f32) -> vec2f {
  let ext = sbCol(F, b, s);
  if (F.wRev <= 0.0) { return ext; }
  let r = length(vec2f(s, z));
  let sym = sbColOf(F, b, r, true);
  let rev = vec2f(sym.x + occ[sbBase() + SB_REC + b].z * s, sym.y);
  if (F.wRev >= 1.0) { return rev; }
  if (rev.y > 0.5 && ext.y > 0.5) { return vec2f(mix(ext.x, rev.x, F.wRev), 1.0); }
  return select(ext, rev, F.wRev >= 0.5);
}
fn sbBulb(q: vec3f) -> u32 { return select(1u, 0u, q.y > 0.0); }
/** How far above the body's surface a point of the layer's frame is (cells along the sand's up): below 0 inside the sand. */
fn sbGap(F: SbFrame, q: vec3f) -> f32 {
  let s = dot(q.xy, F.e);
  let u = dot(q.xy, F.up);
  let H = sbHeight(F, sbBulb(q), s, q.z);
  return select(1e4, u - H.x, H.y > 0.5);
}

struct SbHit { t: f32, wall: bool };
/** The body along a stretch of the bore (glass frame; t in [0, tEnd]): the first point under the surface. */
fn sbMarch(o: vec3f, d: vec3f, tEnd: f32) -> SbHit {
  var res: SbHit;
  res.t = BIG; res.wall = false;
  if (U.sandSz.w < 0.5) { return res; }
  let F = sbFrame();
  let qo = sbTurned(o);
  let qd = sbTurned(d);
  // (the debug mode: read here, on the bore's pixels only, not on every pixel of the picture)
  sbDbg = u32(occ[sbBase() + SB_HD].x);
  // only where the way is under the highest surface of its bulb (of either, if the stretch runs through the neck):
  // a way over the lower pile's top, or over the upper rim, marches nothing
  let hiT = occ[sbBase() + SB_REC].x;
  let hiB = occ[sbBase() + SB_REC + 1u].x;
  let ye = qo.y + tEnd * qd.y;
  var top = max(hiT, hiB) + 0.5;
  if (qo.y > 0.0 && ye > 0.0) { top = hiT + 0.5; } else if (qo.y < 0.0 && ye < 0.0) { top = hiB + 0.5; }
  let uo = dot(qo.xy, F.up);
  let ud = dot(qd.xy, F.up);
  var t0 = 1e-3;
  var t1 = tEnd;
  if (abs(ud) > 1e-6) {
    let tt = (top - uo) / ud;
    if (ud > 0.0) { t1 = min(t1, tt); } else { t0 = max(t0, tt); }
  } else if (uo > top) { return res; }
  if (t1 <= t0) { return res; }
  var t = t0;
  var prev = t0;
  var g = sbGap(F, qo + t * qd);
  if (g < 0.0) { res.t = t; res.wall = t0 <= 2e-3; return res; }
  // (the step's floor grows with the stretch, so that the march always reaches its end within its steps: a ray
  // that skims the surface over a long stretch would otherwise give up and show the room through the sand)
  let minStep = max(0.35, (t1 - t0) / 48.0);
  for (var i = 0; i < 64; i++) {
    prev = t;
    t = min(t + clamp(0.6 * g, minStep, max(3.0, minStep)), t1);
    g = sbGap(F, qo + t * qd);
    if (sbDbg != 0u) { sbCnt.x += 1u; }
    if (g < 0.0) {
      var a = prev;
      var bb = t;
      for (var k = 0; k < 6; k++) {
        let m = 0.5 * (a + bb);
        if (sbDbg != 0u) { sbCnt.y += 1u; }
        if (sbGap(F, qo + m * qd) < 0.0) { bb = m; } else { a = m; }
      }
      res.t = bb;
      return res;
    }
    if (t >= t1) { break; }
  }
  if (sbDbg != 0u && t < t1) { sbCnt2.z += 1u; }
  // (a ray that ends at the glass within a cell over the surface skims it: the surface; not where the stretch ends
  // at the cut over the highest surface, where a ray just over the apex is a miss)
  if (g < 1.0 && t1 >= tEnd - 1e-4) { res.t = t; return res; }
  return res;
}

/** The falling stream's radius (cells): a thread a grain or two across, as Real sand's. */
const SB_STREAM_R: f32 = 0.65;
/** The slice's sand on the stream's axis at height u (premultiplied): the most covered of three texels across it. */
fn sbStreamAt(F: SbFrame, u: f32) -> vec4f {
  let dims = vec2f(textureDimensions(sandTex));
  var best = vec4f(0.0);
  for (var k = -1; k <= 1; k++) {
    let p2 = (0.9 * f32(k)) * F.e + u * F.up;
    let tx = U.sandMap.z + p2.x * U.sandMap.x;
    let ty = U.sandMap.w - p2.y * U.sandMap.y;
    if (tx >= 0.0 && ty >= 0.0 && tx < dims.x && ty < dims.y) {
      let px = textureLoad(sandTex, vec2i(i32(tx), i32(ty)), 0);
      if (sbDbg != 0u) { sbCnt2.x += 1u; }
      if (px.a > best.a) { best = px; }
    }
  }
  return best;
}
/**
 * The stream along a stretch of the bore (glass frame): a thin round column about the sand's vertical through
 * the neck, below the neck and above the lower body. Two candidates (header D): as round 2, wherever the slice has
 * its grains on that axis (the slice's drips stay drips); or the thread, one unbroken column from the neck to the
 * lower body while the slice has grains in flight under the neck (the body pass says where it stands and how thick:
 * no read of the slice here). BIG where it is not met.
 */
fn sbStream(o: vec3f, d: vec3f, tEnd: f32) -> f32 {
  if (U.sandSz.w < 0.5) { return BIG; }
  let F = sbFrame();
  if (F.wRev < 0.5) { return BIG; }
  let qo = sbTurned(o);
  let qd = sbTurned(d);
  let p0 = vec2f(dot(qo.xy, F.e), qo.z);
  let pd = vec2f(dot(qd.xy, F.e), qd.z);
  let A = dot(pd, pd);
  if (A < 1e-8) { return BIG; }
  let B = dot(p0, pd);
  let C0 = dot(p0, p0);
  // (no way that passes the axis further off than the thickest stream reads anything more)
  if (B * B - A * (C0 - 0.81) < 0.0) { return BIG; }
  let thread = occ[sbBase() + SB_HD].y > 0.5;
  var seg = vec4f(0.0, 0.0, SB_STREAM_R, 1.0);
  if (thread) { seg = occ[sbBase() + SB_STRM]; }
  let disc = B * B - A * (C0 - seg.z * seg.z);
  if (disc < 0.0 || seg.w < 0.5) { return BIG; }
  let sq = sqrt(disc);
  for (var k = 0; k < 2; k++) {
    let t = (-B + select(-sq, sq, k == 1)) / A;
    if (t < 1e-3 || t > tEnd) { continue; }
    let q = qo + t * qd;
    let u = dot(q.xy, F.up);
    if (u > select(-1.0, seg.x, thread) || (thread && u < seg.y) || sbGap(F, q) < 0.0) { continue; }
    if (thread) { return t; }
    if (sbStreamAt(F, u).a > 0.45) { return t; }
  }
  return BIG;
}

/** The body's normal at a point of the layer's frame (its surface: H's gradient; at the glass: the bore's). */
fn sbNormal(F: SbFrame, q: vec3f) -> vec3f {
  let b = sbBulb(q);
  let s = dot(q.xy, F.e);
  let ep = 0.8;
  let hx0 = sbHeight(F, b, s - ep, q.z);
  let hx1 = sbHeight(F, b, s + ep, q.z);
  let hz0 = sbHeight(F, b, s, q.z - ep);
  let hz1 = sbHeight(F, b, s, q.z + ep);
  let h = sbHeight(F, b, s, q.z);
  var gx = 0.0;
  var gz = 0.0;
  if (hx0.y > 0.5 && hx1.y > 0.5) { gx = (hx1.x - hx0.x) / (2.0 * ep); }
  else if (hx1.y > 0.5 && h.y > 0.5) { gx = (hx1.x - h.x) / ep; }
  else if (hx0.y > 0.5 && h.y > 0.5) { gx = (h.x - hx0.x) / ep; }
  if (hz0.y > 0.5 && hz1.y > 0.5) { gz = (hz1.x - hz0.x) / (2.0 * ep); }
  gx = clamp(gx, -3.0, 3.0);
  gz = clamp(gz, -3.0, 3.0);
  return normalize(vec3f(F.up * 1.0 - F.e * gx, -gz));
}

/** What of the light reaches a point of the body past the body itself (soft): a short march toward the light, inside the bore. */
fn sbSelfShadow(F: SbFrame, q: vec3f, n: vec3f, Lq: vec3f) -> f32 {
  var vis = 1.0;
  let o = q + 0.5 * n;
  for (var k = 1; k <= 8; k++) {
    let t = 0.9 * pow(f32(k), 1.5);
    let p = o + t * Lq;
    if (!lInside(lathe(0u), sbTurned(p))) { break; }
    let g = sbGap(F, p);
    if (sbDbg != 0u) { sbCnt.z += 1u; }
    vis = min(vis, sat(0.5 + g / 1.5));
    if (vis <= 0.0) { break; }
  }
  return vis;
}

/** The grains: 0 cells (a 3D Voronoi of jittered points, 27 looked at), 1 beads (a jittered ball a cell, 8 looked at). */
const SB_GRAIN: u32 = 0u;
/** A grain's size (cells): Real sand's grains as they are drawn (about 3.5 texels of the layer's 4.5 a cell). */
const SB_D: f32 = 0.8;

/** A cell's hash: 32 bits (three 10-bit numbers for its point). */
fn sbH3(c: vec3i) -> u32 { return pcg(u32(c.x + 65536) ^ pcg(u32(c.y + 65536) ^ pcg(u32(c.z + 65536) * 747796405u))); }
fn sbJit(h: u32) -> vec3f { return vec3f(f32(h & 1023u), f32((h >> 10u) & 1023u), f32((h >> 20u) & 1023u)) * (1.0 / 1023.0); }

/** The grain a point of the body lies in: its middle (cells), its cell's hash, how near its edge (0 inside, 1 at the gap), the point from its middle (in its radius). */
struct SbGrain { c: vec3f, h: u32, edge: f32, d: vec3f };
fn sbGrainAt(q: vec3f) -> SbGrain {
  let p = q / SB_D;
  var g: SbGrain;
  if (SB_GRAIN == 0u) {
    let ip = vec3i(floor(p));
    var f1 = 1e9;
    var f2 = 1e9;
    var best = vec3f(0.0);
    var bh = 0u;
    for (var dz = -1; dz <= 1; dz++) {
      for (var dy = -1; dy <= 1; dy++) {
        for (var dx = -1; dx <= 1; dx++) {
          let cc = ip + vec3i(dx, dy, dz);
          let h = sbH3(cc);
          let fp = vec3f(cc) + vec3f(0.12) + 0.76 * sbJit(h);
          let dd = dot(p - fp, p - fp);
          if (dd < f1) { f2 = f1; f1 = dd; best = fp; bh = h; } else if (dd < f2) { f2 = dd; }
        }
      }
    }
    g.c = best * SB_D; g.h = bh;
    g.edge = 1.0 - smoothstep(0.02, 0.16, sqrt(f2) - sqrt(f1));
    g.d = (p - best) / 0.6;
  } else {
    let ip = vec3i(floor(p - 0.5));
    var bestR = 1e9;
    var nearR = 1e9;
    var best = vec3f(0.0);
    var bh = 0u;
    var brad = 0.5;
    for (var k = 0; k < 8; k++) {
      let cc = ip + vec3i(k & 1, (k >> 1) & 1, (k >> 2) & 1);
      let h = sbH3(cc);
      let fp = vec3f(cc) + vec3f(0.5) + 0.36 * (sbJit(h) - 0.5);
      let rad = 0.5 + 0.16 * f32((h >> 30u) & 3u) / 3.0;
      let rr = length(p - fp) / rad;
      if (rr < bestR) { bestR = rr; best = fp; bh = h; brad = rad; }
    }
    g.c = best * SB_D; g.h = bh;
    g.edge = smoothstep(0.72, 1.0, bestR);
    g.d = (p - best) / brad;
  }
  return g;
}

/**
 * A grain's own colour (encoded, unpremultiplied): one texel of Real sand's picture: the band there, the palette,
 * the seeds' spread of tones, as Real sand drew them. The texel is taken as far from the glass as the grain is
 * (Real sand's layers lie along the glass: a ring of grains takes the band it is in), up to 2 cells up or down
 * along the glass and 1 to 3.5 cells further in (past the grains Real sand darkens against the glass, and a wide
 * enough spread that a ring of grains does not repeat one patch of the picture as a stripe), on the flank toward
 * the light, and at least 1.6 to 3 cells under that column's surface.
 */
fn sbGrainColour(F: SbFrame, b: u32, g: SbGrain, side: f32) -> vec3f {
  let rev = F.wRev >= 0.5;
  let L = lathe(0u);
  // its distance from the glass (the glass's frame), and a place in the slice as far from the glass, up to
  // 2 cells up or down along it, 1 to 3.5 cells further in (Real sand's layers lie along the glass)
  let cg = sbTurned(g.c);
  let rg = select(abs(cg.x), length(cg.xz), rev);
  let w = max(lRadius(L, lHeight(L, cg.y)) - rg, 0.0);
  let j = sbJit(pcg(g.h ^ 0x9e3779b9u));
  let y2 = cg.y + 4.0 * (j.y - 0.5);
  var sx = select(select(-1.0, 1.0, g.c.x >= 0.0), select(1.0, -1.0, side < 0.0), rev);
  let x2 = max(lRadius(L, lHeight(L, y2)) - w - 1.0 - 2.5 * j.x, 0.3);
  var p2 = sbTurned(vec3f(sx * x2, y2, 0.0)).xy;
  // at least 1.6 to 3 cells under that column's surface (under the crust Real sand lights as a surface)
  let cs = sbCol(F, b, dot(p2, F.e));
  if (cs.y > 0.5) { p2 -= max(dot(p2, F.up) - (cs.x - 1.6 - 1.4 * j.z), 0.0) * F.up; }
  let dims = vec2f(textureDimensions(sandTex));
  var px = vec4f(0.0);
  // (a gap a little deeper; then, where the slice has no sand that far from the glass (a leaning bed), the
  // grain's own place across the gravity, as extruded, and the axis)
  let sgr = dot(g.c.xy, F.e);
  let ugr = dot(g.c.xy, F.up);
  for (var k = 0; k < 4; k++) {
    var pk = p2 - 1.1 * f32(k) * F.up;
    if (k >= 2) {
      let s3 = select(sgr, 0.0, k == 3);
      let c3 = sbCol(F, b, s3);
      pk = s3 * F.e + select(ugr, min(ugr, c3.x - 1.6 - 1.4 * j.z), c3.y > 0.5) * F.up;
    }
    let tx = U.sandMap.z + pk.x * U.sandMap.x;
    let ty = U.sandMap.w - pk.y * U.sandMap.y;
    if (tx >= 0.0 && ty >= 0.0 && tx < dims.x && ty < dims.y) { px = textureLoad(sandTex, vec2i(i32(tx), i32(ty)), 0); }
    if (sbDbg != 0u) { sbCnt2.x += 1u; }
    if (px.a > 0.8) { break; }
  }
  if (px.a < 0.4) { return vec3f(srgbEncode(vec3<hf>(U.sandCol.rgb))); }
  return clamp(px.rgb / px.a, vec3f(0.0), vec3f(1.0));
}

/** The slice's texel at a point of its frame (cells; premultiplied), 0 outside it. */
fn sbTexel(p: vec2f) -> vec4f {
  if (sbDbg != 0u) { sbCnt2.x += 1u; }
  let dims = vec2f(textureDimensions(sandTex));
  let tx = U.sandMap.z + p.x * U.sandMap.x;
  let ty = U.sandMap.w - p.y * U.sandMap.y;
  if (tx >= 0.0 && ty >= 0.0 && tx < dims.x && ty < dims.y) { return textureLoad(sandTex, vec2i(i32(tx), i32(ty)), 0); }
  return vec4f(0.0);
}
/** The slice's low-pass at a point of its frame: the grid's nearest node (encoded, unpremultiplied; w 1), or w 0 where it has no sand. */
fn sbLowPass(p: vec2f) -> vec4f {
  if (sbDbg != 0u) { sbCnt2.y += 1u; }
  let gd = sbGridDims(textureDimensions(sandTex));
  let tx = U.sandMap.z + p.x * U.sandMap.x;
  let ty = U.sandMap.w - p.y * U.sandMap.y;
  if (tx < 0.0 || ty < 0.0) { return vec4f(0.0); }
  let i = u32(tx / U.sandMap.x);
  let j = u32(ty / U.sandMap.y);
  if (i >= gd.x || j >= gd.y) { return vec4f(0.0); }
  let k = j * gd.x + i;
  let v = occ[sbGridG(sbBase()) + k / 4u][k & 3u];
  if (v < 0.0) { return vec4f(0.0); }
  let u = u32(v);
  return vec4f(f32(u & 255u), f32((u >> 8u) & 255u), f32(u >> 16u), 255.0) / 255.0;
}
/** The glass's half-width at a height of the layer's frame. */
fn sbRAt(L: Lathe, yl: f32) -> f32 { return lRadius(L, lHeight(L, select(yl, -yl, U.gls2.w > 0.5))); }
/**
 * A grain's own colour (encoded, unpremultiplied): the layer tone where it lies plus its own deviation from it.
 * The tone is the slice's low-pass (the grid: 4 cells for a plain sand, 1.5 for a layered one) as far from the glass
 * as the grain, 2.25 cells further in, at its own height, on the bulb's bright flank (Real sand's picture has its
 * key light baked in: one flank lit), under that column's crust: one value a ring of grains, which carries a
 * layered sand's layers as rings and nothing else. The deviation is the slice's texel less its low-pass at a place
 * the grain's hash picks in a wide neighbourhood (12 cells up or down, 3 to 14 cells in, either flank; above the
 * crust it is reflected under it, at most 6 cells deep): a ring's grains draw it from some 400 of the slice's grains, so a ring's mean is
 * the tone, with the flat sand's own grain in it and no stripe of a few grains. kd: the deviation's gain (the header's:
 * 1, or more for a layered sand, whose narrower low-pass leaves less of it).
 */
fn sbGrainColour3(F: SbFrame, b: u32, g: SbGrain, kd: f32) -> vec3f {
  let L = lathe(0u);
  let rev = F.wRev >= 0.5;
  let yg = g.c.y;
  let Rg = sbRAt(L, yg);
  let w = max(Rg - select(abs(g.c.x), length(g.c.xz), rev), 0.0);
  var fb = occ[sbBase() + SB_EXTRA + b].x;
  if (fb == 0.0) { fb = -1.0; }
  // the tone; where the slice has none there (a leaning bed), the axis at that height, then the grain's own place
  // (one place a try, in a loop: the composite is large, and every call site of the table's reads is code)
  var tone = vec4f(0.0);
  for (var k = 0; k < 3; k++) {
    var p = g.c.xy;
    if (rev && k == 0) { p = vec2f(fb * max(Rg - w - 2.25, 0.3), yg); }
    if (rev && k == 1) { p = vec2f(0.0, yg); }
    if (!rev && k == 1) { continue; }
    let cs = sbCol(F, b, dot(p, F.e));
    if (cs.y > 0.5) { p -= max(dot(p, F.up) - (cs.x - 2.3), 0.0) * F.up; } else if (k < 2) { continue; }
    tone = sbLowPass(p);
    if (tone.w > 0.5) { break; }
  }
  if (tone.w < 0.5) { return vec3f(srgbEncode(vec3<hf>(U.sandCol.rgb))); }
  // the deviation: up to 3 places the grain's hash picks, until one is well inside the sand
  var dev = vec3f(0.0);
  var hh = g.h ^ 0x9e3779b9u;
  for (var k = 0; k < 3; k++) {
    hh = pcg(hh);
    let j = sbJit(hh);
    var pr = g.c.xy + 8.0 * (j.xy - 0.5);
    if (rev) {
      let yr = yg + 24.0 * (j.y - 0.5);
      pr = vec2f(select(-1.0, 1.0, j.z >= 0.5) * max(sbRAt(L, yr) - 3.0 - 11.0 * j.x, 0.3), yr);
    }
    // (above the crust it is reflected under it, its depth folded into 6 cells: by the glass the bed can be thin,
    // as at a pile's skirt, and a place reflected deeper than the bed would find no sand; then, revolved, its
    // distance from the glass is taken again at its new height: the bore narrows toward a bulb's end, and the
    // place would lie outside the glass)
    // (and where the bulb is wider than its sand, as by the glass over a pile, the place has no column at all: it
    // is taken at the grain's own distance from the axis, on the same flank, as far below the grain)
    var cr = sbCol(F, b, dot(pr, F.e));
    var byGlass = rev;
    if (rev && cr.y < 0.5) {
      byGlass = false;
      pr = vec2f(sign(pr.x) * (Rg - w), yg - abs(pr.y - yg));
      cr = sbCol(F, b, dot(pr, F.e));
    }
    if (cr.y > 0.5) {
      let lim = cr.x - 1.6;
      let d = dot(pr, F.up) - lim;
      if (d > 0.0) {
        pr -= (d + d - 6.0 * floor(d / 6.0)) * F.up;
        if (byGlass) { pr.x = sign(pr.x) * max(sbRAt(L, pr.y) - 3.0 - 11.0 * j.x, 0.3); }
      }
    }
    let px = sbTexel(pr);
    if (px.a >= 0.8) {
      let lp = sbLowPass(pr);
      // (a pale grain is as pale against the tone as it was against its own neighbourhood: Real sand's picture has
      // its key light baked in, the dim flank at about half the bright one's level, and a pale grain there stands
      // out by about as much less. A dark grain is taken as it is: carried the same way, the pile's grain came out
      // coarser than round 2's)
      if (lp.w > 0.5) {
        let YE = vec3f(0.299, 0.587, 0.114);
        let d = px.rgb / px.a - lp.rgb;
        dev = d * (kd * select(1.0, clamp(dot(tone.rgb, YE) / max(dot(lp.rgb, YE), 0.05), 0.67, 1.6), dot(d, YE) > 0.0));
      }
      break;
    }
  }
  return clamp(tone.rgb + dev, vec3f(0.0), vec3f(1.0));
}

/**
 * A grain of the thread (encoded, unpremultiplied): a grain of the slice in the neck's mouth, where the stream comes
 * from (the slice has no grain on most of the thread's length; a layered sand's thread takes the colour of the
 * layer that is leaving). Up to 3 places the grain's hash picks, until one is well inside the sand.
 */
fn sbThreadColour(F: SbFrame, g: SbGrain) -> vec3f {
  var hh = g.h ^ 0x51ed270bu;
  var px = vec4f(0.0);
  for (var k = 0; k < 3; k++) {
    hh = pcg(hh);
    let j = sbJit(hh);
    px = sbTexel((5.0 * (j.x - 0.5)) * F.e + (1.0 + 7.0 * j.y) * F.up);
    if (px.a >= 0.8) { break; }
  }
  if (px.a < 0.4) { return vec3f(srgbEncode(vec3<hf>(U.sandCol.rgb))); }
  return clamp(px.rgb / px.a, vec3f(0.0), vec3f(1.0));
}

/** The body's brightness against the flat sand, once the bounce tint is on (fitted once: Sahara, sunlit, the fuller glass). */
const SB_GAIN: f32 = 1.07;
/** The glass's pale reflection of the room over sand that lies against it, as a share of the room's light on a face toward the eye (measured: 0.066 sunlit, 0.078 moonlit; half of that over the sand's open surface; 0.014 to 0.016 where it mirrors the frame's base). */
const SB_VEIL: f32 = 0.06;

/**
 * The dip's shade. A point of the open surface that lies under the rim of its bulb's even profile, inside it (the
 * crater a pouring glass digs; a pile has no such point: its rim is its own top), takes less of the room's light the
 * deeper it lies: SB_DIP times its depth under the rim over the rim's distance from the axis (the slope at which the
 * rim stands over it), at most SB_DIP_MAX. A look choice, stronger than the sky a shallow dip really hides (a cone of
 * 22 degrees hides about a seventh at its very bottom): without it the far wall of the dip is lit as one plain face
 * and the surface reads as a level disc. 0 switches it off.
 */
const SB_DIP: f32 = 1.5;
const SB_DIP_MAX: f32 = 0.4;

/** The body at a hit, lit by the set's sun or moon and the room (encoded): Real sand's colour, shaded round, relative to a face toward the eye. */
fn sbShade(gs: GlassSample, ls: u32) -> vec3f {
  let F = sbFrame();
  let q = sbTurned(gs.bodyP);
  var nq: vec3f;
  let stream = gs.bodyWall > 1.5;
  if (stream) {
    // the stream: the column's own normal, round about its axis
    let sx = dot(q.xy, F.e);
    nq = normalize(vec3f(sx * F.e, q.z));
  } else if (gs.bodyWall > 0.5) { nq = sbTurned(gs.bodyN); } else {
    // (a sand surface scatters wide: its slopes are lit a little less steeply than a smooth face)
    nq = normalize(mix(sbNormal(F, q), vec3f(F.up, 0.0), 0.3));
  }
  let ng = sbTurned(nq);
  let nr = normalize(glassToRoomD(ng));
  let pr = glassToRoomP(gs.bodyP);
  let lb = U.lights[ls];
  let Lr = lb.dir.xyz;
  let Lq = sbTurned(roomToGlassD(Lr));
  var vis = 0.0;
  // (a face against the glass takes its light through the glass: the body does not shade it)
  if (dot(nr, Lr) > 0.0) { vis = select(sbSelfShadow(F, q, nq, Lq), 1.0, stream || gs.bodyWall > 0.5); }
  let direct = directLight(pr, nr, ls) * (0.9 * vis);
  let amb = roomIrradiance(pr, nr, ls);
  // the same light on a face toward the eye, through the window's open share, unshadowed
  let nf = normalize(vec3f(0.0, U.cam2.x, 1.0));
  let dF = lb.col.rgb * (lb.dir.w * lb.pen.y * max(dot(nf, Lr), 0.25) * 0.9);
  let aF = roomIrradiance(pr, nf, ls);
  var rel = clamp((direct + amb) / max(dF + aF, vec3f(1e-4)), vec3f(0.12), vec3f(1.6));
  if (!stream && gs.bodyWall < 0.5 && F.wRev > 0.0) {
    // (the dip's shade: on the revolved body the even profile at the point is its height less the slope's part)
    let bq = sbBulb(q);
    let ex = occ[sbBase() + SB_EXTRA + bq];
    let sq = dot(q.xy, F.e);
    let under = max(ex.z - (dot(q.xy, F.up) - occ[sbBase() + SB_REC + bq].z * sq), 0.0);
    let inside = 1.0 - smoothstep(ex.w - 2.0, ex.w + 1.0, length(vec2f(sq, q.z)));
    rel *= 1.0 - F.wRev * inside * min(SB_DIP * under / max(ex.w, 12.0), SB_DIP_MAX);
  }
  // the grain the point lies in: its colour, and its own small light (a rounded grain lit by the same light,
  // relative to the body's face there; the gaps between grains a little darker)
  let hd = occ[sbBase() + SB_HD];
  let thread = stream && hd.y > 0.5;
  // (the thread's grains fall: its pattern is taken where the grains were, a slide the body pass keeps)
  var qg = q;
  if (thread) { qg += vec3f(F.up * occ[sbBase() + SB_EXTRA + 1u].y, 0.0); }
  let g = sbGrainAt(qg);
  var c: vec3f;
  if (thread) { c = sbThreadColour(F, g); } else if (stream) {
    let px = sbStreamAt(F, dot(q.xy, F.up));
    c = clamp(px.rgb / max(px.a, 1e-3), vec3f(0.0), vec3f(1.0));
  } else if (hd.z > 0.5) { c = sbGrainColour3(F, sbBulb(q), g, hd.z); } else { c = sbGrainColour(F, sbBulb(q), g, dot(Lq.xy, F.e)); }
  let dl = g.d * min(1.0, 1.0 / max(length(g.d), 1e-3));
  let ngr = normalize(nq + 0.85 * dl);
  let gl = (0.5 + 0.5 * max(dot(ngr, Lq), 0.0)) / (0.5 + 0.5 * max(dot(nq, Lq), 0.0));
  let tone = 0.93 + 0.14 * f32((g.h >> 22u) & 255u) / 255.0;
  let glc = clamp(gl, 0.7, 1.35);
  let fac = glc * mix(1.0, 0.6, g.edge) * tone;
  let aLin = srgbDecode(c);
  var lin = aLin * rel * fac;
  let Y3 = vec3f(0.2126, 0.7152, 0.0722);
  if (hd.w > 0.5) {
    // light that reaches a shaded grain has mostly come off other grains: the shade and the gaps take the sand's
    // own colour once more (its colour at luminance 1 raised to a power, the luminance kept), never grey
    let Ya = max(dot(aLin, Y3), 1e-4);
    let tint = max(aLin / Ya, vec3f(1e-3));
    // (the shade is the face's own: the body's light there times the grain's, so a grain's lit face keeps its colour)
    let shade = 1.0 - clamp(dot(rel, Y3) * glc, 0.0, 1.0);
    let gam = min(1.6 * shade + 0.5 * g.edge, 0.6);
    var tb = pow(tint, vec3f(gam));
    tb /= max(dot(aLin * tb, Y3) / Ya, 1e-4);
    lin = aLin * rel * fac * tb * SB_GAIN;
  }
  if (hd.w > 0.5 || hd.z > 0.5) {
    // The glass lays a pale reflection of the room over the sand: about SB_VEIL of the room's light on a face toward
    // the eye where the sand lies against the glass, half of that over its open surface. Where it mirrors something
    // dark instead (the frame's base, low on the top bulb) that veil is missing, and on the body's even colour the
    // hole stood out as a round patch with a sharp edge. A look choice, not physics: the body gives the missing
    // part back (what the front walls will let through of it), so over the sand the glass shows at least the
    // room's veil. (With round 2's colour rule and no bounce the body is round 2's, untouched.)
    let veil = SB_VEIL * select(0.5, 1.0, gs.bodyWall > 0.5 && !stream);
    let miss = max(veil - dot(gs.reflFront, Y3) / max(dot(aF, Y3), 1e-6), 0.0);
    lin += vec3f(toneMap(miss * aF, ls)) / max(gs.tCard, vec3f(0.5));
  }
  if (sbDbg == 5u) { lin = aLin; }
  return clamp(vec3f(srgbEncode(vec3<hf>(min(lin, vec3f(1.0))))), vec3f(0.0), vec3f(1.0));
}

/** Whether the card's sand at a point is the body's (drawn by the body: its texels within about 5 cells of the surface or under it are not drawn flat; grains higher up are in flight). */
fn sbCardKeep(cp: vec2f) -> f32 {
  let F = sbFrame();
  let q = sbTurned(vec3f(cp, 0.0));
  let g = sbGap(F, q);
  sbGapLast = g;
  // (on the stream's axis below the neck the column draws the stream; the thread stands for every grain in flight
  // across its band, from the neck to its foot)
  let sq = abs(dot(q.xy, F.e));
  let uq = dot(q.xy, F.up);
  var onAxis = sq < 1.6 && uq < -1.0;
  if (occ[sbBase() + SB_HD].y > 0.5) {
    let seg = occ[sbBase() + SB_STRM];
    onAxis = seg.w > 0.5 && sq < SB_THREAD_BAND + 0.5 && uq < seg.x && uq > seg.y;
  }
  return select(smoothstep(4.5, 6.0, g), 0.0, onAxis && F.wRev >= 0.5);
}
/** The stream and grains in flight on the card, shaded as a round thread across their row's width. */
fn sbThread(cp: vec2f, ls: u32) -> f32 {
  let row = sandRow(vec3f(cp, 0.0));
  if (row < 0) { return 1.0; }
  let o = occ[u32(row)];
  if (o.y <= 0.0) { return 1.0; }
  let q = sbTurned(vec3f(cp, 0.0));
  let nx = clamp((q.x - o.x) / max(o.y, 0.6), -0.95, 0.95);
  let nq = vec3f(nx, 0.0, sqrt(1.0 - nx * nx));
  let nr = normalize(glassToRoomD(sbTurned(nq)));
  let L = U.lights[ls].dir.xyz;
  let nf = normalize(vec3f(0.0, U.cam2.x, 1.0));
  return clamp((0.45 + 0.55 * max(dot(nr, L), 0.0)) / (0.45 + 0.55 * max(dot(nf, L), 0.0)), 0.4, 1.4);
}

/** The debug still's exact colour for this pixel, if its mode has one (after the glass's layers). */
fn sbDebugAt(gs: GlassSample) {
  if (sbDbg == 0u) { return; }
  let body = gs.body > 0.5;
  let counted = sbCnt.x + sbCnt.y + sbCnt.z > 0u;
  if (sbDbg == 1u) {
    if (sbCnt2.z > 0u) { sbDbgSet = true; sbDbgCol = vec3f(1.0, 0.0, 1.0); }
  } else if (sbDbg == 2u) {
    if (body) { sbDbgSet = true; sbDbgCol = select(vec3f(0.0, 1.0, 0.0), vec3f(0.0, 0.0, 1.0), gs.bodyWall > 1.5); }
    else if (gs.card > 0.5) {
      // (the card's keep and gap as the composite took them just before)
      let gap = sbGapLast;
      let a = sandAt(gs.uvG).a * smoothstep(4.5, 6.0, gap);
      if (a > 0.02) { sbDbgSet = true; sbDbgCol = vec3f(1.0, clamp(gap / 8.0, 0.0, 1.0), 0.0); }
    }
  } else if (sbDbg == 3u) {
    if (body || counted) { sbDbgSet = true; sbDbgCol = vec3f(min(vec3u(sbCnt.xyz), vec3u(255u))) / 255.0; }
  } else if (sbDbg == 6u) {
    // (H evaluations: the march's start, steps and bisections, the self-shadow's samples, and on the body the
    // normal's 5; the colour's and the card's own table reads are column reads, not counted here)
    let hEv = select(0u, sbCnt.x + sbCnt.y + 1u, counted) + sbCnt.z + select(0u, 5u, body);
    if (body || counted) { sbDbgSet = true; sbDbgCol = vec3f(min(vec3u(hEv, sbCnt2.x, sbCnt2.y), vec3u(255u))) / 255.0; }
  }
}
`;

/** One exact replacement in a WGSL text (a trial's patch must meet the text it was written against). */
function swap(text, from, to) {
  const i = text.indexOf(from);
  if (i < 0 || text.indexOf(from, i + 1) >= 0) throw new Error(`light/sand3d: the composite's text has changed (${JSON.stringify(from.slice(0, 60))} is not there once)`);
  return text.slice(0, i) + to + text.slice(i + from.length);
}

/** The composite's WGSL with the body in it (the card's text otherwise as it is). */
export function sand3dPatch(text) {
  let t = text;
  t = swap(t, '  excess: vec3f,     // the HDR excess (above white), last of all\n',
    '  excess: vec3f,     // the HDR excess (above white), last of all\n  body: f32,         // sand3d: 1 where the camera\'s way met the sand\'s body\n  bodyWall: f32,     // ... 1 where it met it against the glass, 2 the stream\n  bodyP: vec3f,      // ... where (glass frame)\n  bodyN: vec3f,      // ... the bore\'s normal there (glass frame)\n');
  // the body's functions before the trace (they need the glass sample's struct, the room's light and the lathe)
  t = swap(t, '/** Cells a device pixel at the glass (the composite sets it per pixel): how wide a mirror\'s pixel is. */',
    BODY + '\n/** Cells a device pixel at the glass (the composite sets it per pixel): how wide a mirror\'s pixel is. */');
  t = swap(t, '  gs.cov = 0.0; gs.card = 0.0; gs.tIn = 0.0;\n',
    '  gs.cov = 0.0; gs.card = 0.0; gs.tIn = 0.0;\n  gs.body = 0.0; gs.bodyWall = 0.0; gs.bodyP = vec3f(0.0); gs.bodyN = vec3f(0.0, 0.0, 1.0);\n');
  t = swap(t, '    // the card, ahead in the bore (the camera\'s way and red\'s and blue\'s)\n',
    '    // sand3d: the body along this stretch of the bore (the camera\'s own way)\n' +
    '    var sbT = BIG;\n    var sbWall = false;\n    var sbStr = false;\n' +
    '    if (cur.med == 2u && cur.kind == 0u) {\n' +
    '      let mh = sbMarch(cur.p, cur.d, select(span, h.t, h.hit));\n' +
    '      sbT = mh.t; sbWall = mh.wall;\n' +
    '      let st = sbStream(cur.p, cur.d, min(sbT, select(span, h.t, h.hit)));\n' +
    '      if (st < sbT) { sbT = st; sbStr = true; }\n    }\n' +
    '    // the card, ahead in the bore (the camera\'s way and red\'s and blue\'s)\n');
  t = swap(t, 'if (tc > 1e-4 && (!h.hit || tc < h.t)) {', 'if (tc > 1e-4 && (!h.hit || tc < h.t) && tc < sbT) {');
  t = swap(t, '    if (!ended) {\n      if (!h.hit) {',
    '    if (sbT < BIG && !ended) {\n' +
    '      // the body is opaque: the way ends on it (nothing behind it is traced)\n' +
    '      gs.body = 1.0; gs.bodyWall = select(select(0.0, 1.0, sbWall), 2.0, sbStr); gs.bodyP = cur.p + sbT * cur.d; gs.bodyN = sbEntryN;\n' +
    '      if (cur.front) { gs.tCard = cur.w; }\n' +
    '      cur.front = false;\n' +
    '      ended = true;\n    }\n' +
    '    if (!ended) {\n      if (!h.hit) {');
  t = swap(t, 'if (inGlass) { cur.med = select(0u, 2u, toBore); } else { cur.med = 1u; }',
    'if (inGlass) { cur.med = select(0u, 2u, toBore); } else { cur.med = 1u; }\n          if (cur.kind == 0u && cur.med == 2u) { sbEntryN = h.n; }');
  // the composite: the body, then the card's sand that is not the body over it
  t = swap(t, '  if (gs.card > 0.5) {\n    // the sand over it, red, green and blue each from its own way under DISPERSION (one point else)\n    let sr = sandAt(gs.uvR);\n    let sg = sandAt(gs.uvG);\n    let sb = sandAt(gs.uvB);\n',
    '  if (gs.body > 0.5) { e = mix(e, sbShade(gs, ls), U.alpha.y); }\n' +
    '  if (gs.card > 0.5) {\n    // the sand over it, red, green and blue each from its own way under DISPERSION (one point else)\n' +
    '    let sr0 = sandAt(gs.uvR);\n    let sg0 = sandAt(gs.uvG);\n    let sb0 = sandAt(gs.uvB);\n' +
    '    // (the card\'s keep and its round shade only where the card has sand: an empty bore pays nothing for them)\n' +
    '    var kt = vec4f(1.0);\n' +
    '    if (sr0.a + sg0.a + sb0.a > 0.0) {\n      let keep = sbCardKeep(gs.cardP);\n      let th = sbThread(gs.cardP, ls);\n      kt = keep * vec4f(th, th, th, 1.0);\n    }\n' +
    '    let sr = sr0 * kt;\n    let sg = sg0 * kt;\n    let sb = sb0 * kt;\n');
  t = swap(t, 'select(0.0, gs.card, glassFirst)', 'select(0.0, max(gs.card, gs.body), glassFirst)');
  // the debug stills (header D's mode): read once a pixel; their exact colours after the glass's layers
  t = swap(t, '  nanSeen = false;\n  excessSeen = 0.0;\n', '  nanSeen = false;\n  excessSeen = 0.0;\n  sbDbgInit();\n');
  t = swap(t, '  e = frontWalls(e, gs.tCard, gs.reflFront, ls);\n', '  e = frontWalls(e, gs.tCard, gs.reflFront, ls);\n  sbDebugAt(gs);\n');
  t = swap(t, '  if (DEBUG != 0u) { return vec4f(c, 1.0); }\n', '  if (DEBUG != 0u) { return vec4f(c, 1.0); }\n  if (sbDbgSet) { return vec4f(sbDbgCol, 1.0); }\n');
  return t;
}
