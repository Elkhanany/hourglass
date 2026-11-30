/*
 * Hourglass light engine — the sand's occupancy per row (plan B.3: "the sand's occupancy per row as a
 * body of revolution", at most twice a second): each row of the sand layer cut to where its grains
 * are, from the leftmost to the rightmost covered texel, and how densely they cover it. The shadow
 * map turns each row into a disc (centre, radius) of that cover: a bed fills its bore, the stream is
 * a thin column, a leaned bed a disc against its side.
 * License: GPL-3.0-or-later.
 */

export const OCCUPANCY = `
@group(1) @binding(0) var sandIn: texture_2d<f32>;
@group(1) @binding(1) var<storage, read_write> occOut: array<vec4f>;

var<workgroup> wLo: atomic<u32>;
var<workgroup> wHi: atomic<u32>;
var<workgroup> wSum: array<f32, 64>;

/** One workgroup a row: (centre x, radius (cells, the glass frame), cover 0-1, 1) or zero for an empty row. */
@compute @workgroup_size(64) fn csOccupancy(@builtin(workgroup_id) wg: vec3u, @builtin(local_invocation_index) li: u32) {
  let row = wg.x;
  let dims = textureDimensions(sandIn);
  if (li == 0u) { atomicStore(&wLo, 0xffffffffu); atomicStore(&wHi, 0u); }
  workgroupBarrier();
  var s = 0.0;
  var lo = 0xffffffffu;
  var hi = 0u;
  for (var x = li; x < dims.x; x += 64u) {
    let a = textureLoad(sandIn, vec2u(x, min(row, dims.y - 1u)), 0).a;
    if (a > 0.02) { s += a; lo = min(lo, x); hi = max(hi, x + 1u); }
  }
  wSum[li] = s;
  if (hi > 0u) { atomicMin(&wLo, lo); atomicMax(&wHi, hi); }
  workgroupBarrier();
  for (var k = 32u; k > 0u; k = k >> 1u) {
    if (li < k) { wSum[li] += wSum[li + k]; }
    workgroupBarrier();
  }
  if (li == 0u) {
    let a = atomicLoad(&wLo);
    let b = atomicLoad(&wHi);
    if (b <= a || row >= dims.y) { occOut[row] = vec4f(0.0); }
    else {
      let cx = (0.5 * f32(a + b) - U.sandMap.z) / U.sandMap.x;
      let r = 0.5 * f32(b - a) / U.sandMap.x;
      occOut[row] = vec4f(cx, r, min(1.0, wSum[0] / f32(b - a)), 1.0);
    }
  }
}
`;
