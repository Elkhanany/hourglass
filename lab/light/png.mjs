/*
 * Hourglass light lab — a small PNG writer and reader for 8-bit RGBA (the still renderer's), with no
 * dependencies: zlib by the platform's Compression Streams (a page, a Worker, Node 18+).
 *
 *   encodePNG(w, h, rgba, texts) -> Promise<Uint8Array>   colour type 6, 8 bits, every row filter 0,
 *                                                          texts: { keyword: text } as tEXt chunks (Latin-1)
 *   decodePNG(bytes) -> Promise<{ w, h, rgba, texts }>    8-bit RGBA, not interlaced, row filters 0-4
 *
 * The bytes are kept as they are: a sand layer's are premultiplied (Real sand's canvas), which a PNG
 * viewer does not know; nothing here multiplies or divides by alpha.
 * License: GPL-3.0-or-later.
 */

const SIG = [137, 80, 78, 71, 13, 10, 26, 10];
const CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
  return t;
})();
export function crc32(bytes, from = 0, to = bytes.length) {
  let c = 0xffffffff;
  for (let i = from; i < to; i++) c = CRC[(c ^ bytes[i]) & 255] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
const latin1 = s => Uint8Array.from(String(s), ch => ch.charCodeAt(0) & 255);

async function through(stream, bytes) {
  const out = new Response(new Blob([bytes]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}
/** zlib (RFC 1950) both ways, as PNG's IDAT holds it ("deflate" in Compression Streams). */
const deflate = bytes => through(new CompressionStream('deflate'), bytes);
const inflate = bytes => through(new DecompressionStream('deflate'), bytes);

function chunk(type, data) {
  const out = new Uint8Array(12 + data.length), v = new DataView(out.buffer);
  v.setUint32(0, data.length);
  out.set(latin1(type), 4);
  out.set(data, 8);
  v.setUint32(8 + data.length, crc32(out, 4, 8 + data.length));
  return out;
}

export async function encodePNG(w, h, rgba, texts = {}) {
  if (!(w > 0 && h > 0) || rgba.length !== w * h * 4) throw new Error(`encodePNG: ${w} x ${h} needs ${w * h * 4} bytes, got ${rgba.length}`);
  const ihdr = new Uint8Array(13), v = new DataView(ihdr.buffer);
  v.setUint32(0, w); v.setUint32(4, h);
  ihdr[8] = 8; ihdr[9] = 6;
  const stride = w * 4, raw = new Uint8Array((stride + 1) * h);
  for (let y = 0; y < h; y++) raw.set(rgba.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  const parts = [Uint8Array.from(SIG), chunk('IHDR', ihdr)];
  for (const k of Object.keys(texts)) {
    const key = latin1(k), val = latin1(texts[k]), d = new Uint8Array(key.length + 1 + val.length);
    d.set(key, 0); d.set(val, key.length + 1);
    parts.push(chunk('tEXt', d));
  }
  parts.push(chunk('IDAT', await deflate(raw)), chunk('IEND', new Uint8Array(0)));
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0));
  let at = 0;
  for (const p of parts) { out.set(p, at); at += p.length; }
  return out;
}

export async function decodePNG(bytesIn) {
  const bytes = bytesIn instanceof Uint8Array ? bytesIn : new Uint8Array(bytesIn);
  if (bytes.length < 8 || SIG.some((b, i) => bytes[i] !== b)) throw new Error('decodePNG: not a PNG');
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let p = 8, w = 0, h = 0;
  const idat = [], texts = {};
  while (p + 12 <= bytes.length) {
    const len = v.getUint32(p), type = String.fromCharCode(...bytes.subarray(p + 4, p + 8)), data = bytes.subarray(p + 8, p + 8 + len);
    if (crc32(bytes, p + 4, p + 8 + len) !== v.getUint32(p + 8 + len)) throw new Error(`decodePNG: bad CRC in ${type}`);
    if (type === 'IHDR') {
      const dv = new DataView(data.buffer, data.byteOffset, data.byteLength);
      w = dv.getUint32(0); h = dv.getUint32(4);
      if (data[8] !== 8 || data[9] !== 6 || data[12] !== 0) throw new Error('decodePNG: only 8-bit RGBA, not interlaced');
    } else if (type === 'IDAT') idat.push(data);
    else if (type === 'tEXt') { const z = data.indexOf(0); texts[String.fromCharCode(...data.subarray(0, z))] = String.fromCharCode(...data.subarray(z + 1)); }
    else if (type === 'IEND') break;
    p += 12 + len;
  }
  const all = new Uint8Array(idat.reduce((a, d) => a + d.length, 0));
  let at = 0;
  for (const d of idat) { all.set(d, at); at += d.length; }
  const raw = await inflate(all), stride = w * 4, out = new Uint8Array(w * h * 4);
  if (raw.length < (stride + 1) * h) throw new Error('decodePNG: the image data is short');
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], r0 = y * (stride + 1) + 1, o = y * stride;
    for (let x = 0; x < stride; x++) {
      const a = x >= 4 ? out[o + x - 4] : 0, b = y ? out[o - stride + x] : 0, c = x >= 4 && y ? out[o - stride + x - 4] : 0;
      let val = raw[r0 + x];
      if (f === 1) val += a; else if (f === 2) val += b; else if (f === 3) val += (a + b) >> 1;
      else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); val += pa <= pb && pa <= pc ? a : (pb <= pc ? b : c); }
      else if (f !== 0) throw new Error(`decodePNG: row filter ${f}`);
      out[o + x] = val & 255;
    }
  }
  return { w, h, rgba: out, texts };
}
