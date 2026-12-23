/*
 * Reading a screenshot's pixels (development only, no dependencies: Node's own zlib).
 *
 *   var png = require('./lib/png.js');
 *   var p = png.read(buffer);            // { width, height, at(x, y) -> [r, g, b] }
 *   var d = png.differ(bufferA, bufferB);
 *   // { same, sized, px, seen, greatest, box }: px that differ at all, px that differ by SEEN levels
 *   // or more in one channel, the greatest step (of 255), and the box of the px that are seen
 *
 * A browser's screenshot is an 8-bit PNG, RGB or RGBA, not interlaced: that is all this reads.
 * Two pictures of one page can differ in the fine edge of a shape (a round button's rim, a
 * letter's stem) by a part of a device px when the browser lays its layers out otherwise; a px
 * that differs by less than SEEN levels is such an edge or a dither, and is counted apart.
 */
'use strict';
var zlib = require('zlib');

/** A step of 16 levels of 255 in one channel: under it, a difference between two pictures is not counted as seen. */
var SEEN = 16;

function read(buf) {
  if (buf.length < 8 || buf.readUInt32BE(0) !== 0x89504e47 || buf.readUInt32BE(4) !== 0x0d0a1a0a) throw new Error('png: not a PNG');
  var at = 8, width = 0, height = 0, depth = 0, type = 0, lace = 0, parts = [];
  while (at + 8 <= buf.length) {
    var len = buf.readUInt32BE(at), name = buf.toString('latin1', at + 4, at + 8), body = buf.slice(at + 8, at + 8 + len);
    if (name === 'IHDR') { width = body.readUInt32BE(0); height = body.readUInt32BE(4); depth = body[8]; type = body[9]; lace = body[12]; }
    else if (name === 'IDAT') parts.push(body);
    else if (name === 'IEND') break;
    at += 12 + len;
  }
  if (depth !== 8 || (type !== 2 && type !== 6) || lace !== 0) throw new Error('png: only 8-bit RGB or RGBA, not interlaced (depth ' + depth + ', type ' + type + ', interlace ' + lace + ')');
  var n = type === 6 ? 4 : 3, row = width * n, raw = zlib.inflateSync(Buffer.concat(parts)), px = Buffer.alloc(row * height);
  if (raw.length !== (row + 1) * height) throw new Error('png: ' + raw.length + ' bytes of picture, ' + (row + 1) * height + ' expected');
  for (var y = 0; y < height; y++) {
    var f = raw[y * (row + 1)], src = y * (row + 1) + 1, dst = y * row, up = dst - row;
    for (var i = 0; i < row; i++) {
      var a = i >= n ? px[dst + i - n] : 0, b = y ? px[up + i] : 0, c = (y && i >= n) ? px[up + i - n] : 0, v = raw[src + i];
      if (f === 1) v += a;
      else if (f === 2) v += b;
      else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { var p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c); v += (pa <= pb && pa <= pc) ? a : (pb <= pc ? b : c); }
      else if (f !== 0) throw new Error('png: filter ' + f);
      px[dst + i] = v & 255;
    }
  }
  return { width: width, height: height, channels: n, data: px, at: function (x, y) { var o = (y * width + x) * n; return [px[o], px[o + 1], px[o + 2]]; } };
}

/** Two screenshots, px by px. `seen` counts the px that differ by `step` levels (SEEN) or more in a channel. */
function differ(bufA, bufB, step) {
  step = step || SEEN;
  if (bufA.equals(bufB)) return { same: true, sized: true, px: 0, seen: 0, greatest: 0, box: null };
  var a = read(bufA), b = read(bufB);
  if (a.width !== b.width || a.height !== b.height) return { same: false, sized: false, px: -1, seen: -1, greatest: 255, box: null };
  var n = 0, seen = 0, greatest = 0, box = null, da = a.data, db = b.data, ca = a.channels, cb = b.channels;
  for (var y = 0; y < a.height; y++) for (var x = 0; x < a.width; x++) {
    var oa = (y * a.width + x) * ca, ob = (y * a.width + x) * cb;
    var d = Math.max(Math.abs(da[oa] - db[ob]), Math.abs(da[oa + 1] - db[ob + 1]), Math.abs(da[oa + 2] - db[ob + 2]));
    if (!d) continue;
    n++;
    if (d > greatest) greatest = d;
    if (d >= step) { seen++; if (!box) box = [x, y, x, y]; else { if (x < box[0]) box[0] = x; if (y < box[1]) box[1] = y; if (x > box[2]) box[2] = x; if (y > box[3]) box[3] = y; } }
  }
  return { same: n === 0, sized: true, px: n, seen: seen, greatest: greatest, box: box };
}

module.exports = { read: read, differ: differ, SEEN: SEEN };
