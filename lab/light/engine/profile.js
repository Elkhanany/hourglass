/*!
 * Hourglass — lab/light/engine/profile.js
 * The glass's two surfaces and its frame, defined once (light plan B.2, "The glass and its frame,
 * defined once"): the bore and the outer surface as tables, their max/min pyramids, and the frame's
 * parts as lathe records. The light engine reads nothing else of the glass's shape.
 *
 * The outer surface exists three ways in the app today (glass/gl.js rOut and shapeTable,
 * glass/renderer.js tracePathTo); this adds no fourth. It is gl.js's, taken over as it is:
 *   the classic teardrop   rOut (gl.js:60-65): profile(u) + wall (1 + 1.15 exp(-u^2 / 0.0035)),
 *                          closed by a smoothstep at the tip, u = |y| / (HB + wall)
 *   every other shape      shapeTable (gl.js:272-327): the bore pushed straight out of the glass by
 *                          the wall, the farthest of it at each height, plus the teardrop's bead
 * tools/test/light-unit.test.js holds it to gl.js: shapeTable's own bytes for the eight other
 * shapes, the formula for the classic. In step 2 this file moves to glass/profile.js and becomes
 * the definition gl.js reads too.
 *
 * Units: cells (one cell = one grain), the glass frame: origin at the neck's centre, y up the axis.
 * Every surface is a surface of revolution about the y axis (or a post's own axis), mirrored at
 * y = 0: a table gives the half-width R(|y|) at n rows evenly from |y| = y0 to y1 (y0 = 0 for the
 * glass), linear between rows, 0 beyond y1 (the ends are closed).
 *
 * A dual-form piece: a classic script (it puts HourglassLight.profile on the global object), a
 * module that imports it for that, and a Node module (module.exports). Pure: no page, no clock.
 * Zero dependencies. License: GPL-3.0-or-later.
 */
(function (root) {
  'use strict';
  var NS = root.HourglassLight || (root.HourglassLight = {});

  /** Rows of a glass table: gl.js's TABLE_N, so its bytes can be held to gl.js's. */
  var TABLE_N = 1024;
  /** Rows of a frame part's table. */
  var PART_N = 128;

  function smoothstep(a, b, x) {
    var t = (x - a) / (b - a);
    t = t < 0 ? 0 : (t > 1 ? 1 : t);
    return t * t * (3 - 2 * t);
  }

  /* ---- the two surfaces ------------------------------------------------ */

  /** The classic outer surface at u = |y| / (HB + wall) (gl.js:60-65, rOut). */
  function classicOuter(u, g, profile) {
    if (u >= 1) return 0;
    return profile(u, g) + g.wall * (1 + 1.15 * Math.exp(-u * u / 0.0035)) * (1 - smoothstep(0.985, 1, u));
  }

  /** The bore at n rows over |y| = i / (n - 1) HB (gl.js shapeTable's row 0). */
  function boreRows(g, profile, n) {
    var N = n || TABLE_N, rin = new Float64Array(N), i;
    for (i = 0; i < N; i++) rin[i] = profile(Math.min(i / (N - 1), 1 - 1e-9), g);
    return rin;
  }

  /**
   * Another shape's outer surface at n rows over |y| = i / (n - 1) (HB + wall): gl.js shapeTable's
   * row 1 before it is cut to 16 bits, line for line (gl.js:272-311).
   */
  function shapeOuterRows(g, profile, n) {
    var N = n || TABLE_N, M = 4096, HB = g.HB, wall = g.wall, i, k, u, ua, ub, sl, nx, y, x, t;
    var rout = new Float64Array(N);
    var px = new Float64Array(M + 1), py = new Float64Array(M + 1);
    py[0] = HB + wall;
    for (k = 1; k <= M; k++) {
      u = 1 - k / M;
      ua = Math.max(0, u - 0.002); ub = Math.min(1, u + 0.002);
      sl = (profile(ub, g) - profile(ua, g)) / ((ub - ua) * HB);
      nx = 1 / Math.sqrt(1 + sl * sl);
      px[k] = profile(u, g) + wall * nx; py[k] = u * HB - wall * sl * nx;
    }
    var ue = Math.sqrt(0.0035), bead = 1.15 * Math.min(1, (profile(ue, g) - g.RN) / ((g.R - g.RN) * Math.sin(Math.PI * 0.5 * Math.pow(ue / 0.66, 1.22))));
    for (i = 0; i < N; i++) {
      u = i / (N - 1); y = u * (HB + wall); x = -1;
      for (k = 0; k < M; k++) {
        if ((py[k] - y) * (py[k + 1] - y) > 0) continue;
        t = py[k] === py[k + 1] ? 0 : (y - py[k]) / (py[k + 1] - py[k]);
        t = px[k] + (px[k + 1] - px[k]) * t;
        if (t > x) x = t;
      }
      if (x < 0) x = px[M];
      rout[i] = x + wall * bead * Math.exp(-u * u / 0.0035);
    }
    return rout;
  }

  /** The outer surface at n rows over |y| = i / (n - 1) (HB + wall), for any shape. */
  function outerRows(g, profile, n) {
    var N = n || TABLE_N, i, out;
    if (g.shape) return shapeOuterRows(g, profile, N);
    out = new Float64Array(N);
    for (i = 0; i < N; i++) out[i] = classicOuter(i / (N - 1), g, profile);
    return out;
  }

  /**
   * gl.js's texture of the two tables (shapeTable's data): TABLE_N x 2 texels of four bytes, a
   * half-width as 16 bits in the first two, the high byte first, `k` cells to a count. For the
   * check against gl.js only: the engine reads the tables as numbers.
   */
  function tableBytes(rin, rout) {
    var N = rin.length, top = 0, i, v;
    for (i = 0; i < N; i++) top = Math.max(top, rout[i], rin[i]);
    var data = new Uint8Array(N * 2 * 4), kk = top / 65535;
    for (i = 0; i < N; i++) {
      v = Math.round(rin[i] / kk); data[4 * i] = v >> 8; data[4 * i + 1] = v & 255; data[4 * i + 3] = 255;
      v = Math.round(rout[i] / kk); data[4 * (N + i)] = v >> 8; data[4 * (N + i) + 1] = v & 255; data[4 * (N + i) + 3] = 255;
    }
    return { data: data, k: kk };
  }

  /* ---- pyramids: the bounds a ray needs to step past a stretch of rows ---- */

  /**
   * The largest and the smallest half-width over each stretch of a table's segments, as a complete
   * binary tree in heap order: node 1 is the whole table, node j's children are 2j and 2j + 1, and
   * the leaves (`leaves` of them, a power of two) are nodes leaves + s, segment s running from row s
   * to row s + 1 (a segment past the last row is the closed end: 0). max[j] >= both children's,
   * min[j] <= both children's; node 0 is unused.
   */
  function pyramid(rows) {
    var n = rows.length, segs = Math.max(1, n - 1), L = 1, j, s, a, b;
    while (L < segs) L *= 2;
    var mx = new Float32Array(2 * L), mn = new Float32Array(2 * L);
    for (s = 0; s < L; s++) {
      a = s < n ? rows[s] : 0; b = s + 1 < n ? rows[s + 1] : 0;
      // (Float32 rounding could put a bound a hair inside its own rows: widen by one part in 2^22)
      mx[L + s] = Math.fround(Math.max(a, b) * (1 + 2.4e-7) + 1e-30);
      mn[L + s] = Math.fround(Math.max(0, Math.min(a, b) * (1 - 2.4e-7)));
    }
    for (j = L - 1; j >= 1; j--) {
      mx[j] = Math.max(mx[2 * j], mx[2 * j + 1]);
      mn[j] = Math.min(mn[2 * j], mn[2 * j + 1]);
    }
    return { leaves: L, max: mx, min: mn };
  }

  /* ---- the frame ----------------------------------------------------------- */

  /**
   * Half the collar's width (glass/renderer.js _drawFront): 0.62 R for the classic glass; for
   * another, shapeMarks's colW (renderer.js:1209-1281): it covers the end of the glass, measured
   * where the collar begins on the outer wall drawn along the outline. Ported line for line (the
   * check holds it to renderer.js's own).
   */
  function collarHalf(g, profile) {
    if (!g.shape) return g.R * 0.62;
    var HB = g.HB, R = g.R, q = g.q, k;
    var us = [1];
    function span(ua, ra, ub, rb, depth) {
      var um = (ua + ub) / 2, rm = profile(um, g);
      var dx = rb - ra, dy = (ub - ua) * HB, off = Math.abs((rm - ra) * dy - (um - ua) * HB * dx) / Math.sqrt(dx * dx + dy * dy);
      if (depth < 8 && (off > 0.03 || depth < 1)) { span(ua, ra, um, rm, depth + 1); span(um, rm, ub, rb, depth + 1); }
      else us.push(ub);
    }
    for (k = 64; k > 0; k--) span(k / 64, k === 64 ? 0 : profile(k / 64, g), (k - 1) / 64, profile((k - 1) / 64, g), 0);
    var n = us.length, rs = new Float64Array(n), nx = new Float64Array(n), ny = new Float64Array(n), ua, ub, sl;
    ny[0] = 1;
    for (k = 1; k < n; k++) {
      ua = Math.max(0, us[k] - 0.002); ub = Math.min(1, us[k] + 0.002);
      sl = (profile(ub, g) - profile(ua, g)) / ((ub - ua) * HB);
      rs[k] = profile(us[k], g);
      nx[k] = 1 / Math.sqrt(1 + sl * sl); ny[k] = -sl * nx[k];
    }
    var endHalf = 0, yc = HB - 3.5 * q, x0 = 0, y0 = HB + g.wall, x1, y1;
    for (k = 1; k < n; k++) {
      x1 = rs[k] + g.wall * nx[k]; y1 = us[k] * HB + g.wall * ny[k];
      if (y1 < yc) { endHalf = Math.max(endHalf, x0 + (x1 - x0) * (y0 - yc) / (y0 - y1)); break; }
      endHalf = Math.max(endHalf, x1);
      x0 = x1; y0 = y1;
    }
    return Math.max(0.40 * R, endHalf + 1.5 * q);
  }

  /** A rounded box's half-width at height t inside [a, b] (corner radius rc): half w, less the corners' bite. */
  function roundedHalf(t, a, b, w, rc) {
    if (t < a || t > b) return 0;
    var r = Math.min(rc, (b - a) / 2, w), d = 0;
    if (t < a + r) d = a + r - t; else if (t > b - r) d = t - (b - r);
    return d > 0 ? w - r + Math.sqrt(Math.max(0, r * r - d * d)) : w;
  }

  /**
   * A part's table: f(t) at n rows evenly from t = y0 to y1, closed at y1 and, unless the low end is
   * the mirror plane (a mirrored part from y0 = 0, as a post), at y0: an end face is then the last
   * row's slope, a fraction of a cell high.
   */
  function partRows(f, y0, y1, n, open0) {
    var N = n || PART_N, rows = new Float64Array(N), i;
    for (i = 0; i < N; i++) rows[i] = Math.max(0, f(y0 + (y1 - y0) * i / (N - 1)));
    rows[N - 1] = 0;
    if (!open0) rows[0] = 0;
    return rows;
  }

  /**
   * One lathe record: a body of revolution about a vertical axis at (ax, az), its half-width at n
   * rows from y0 to y1 of its own height t. Mirrored (the default): t = |y| in the glass frame, the
   * body the same above and below the neck. Not mirrored: t = y - base. `room`: the part stands in
   * the room (the ring on the table) and does not turn with the glass. `material` names a finish
   * ('finish': the frame's chosen one). The engine traces every part the same way.
   */
  function lathe(id, ax, az, y0, y1, rows, material, o) {
    o = o || {};
    var r = Float32Array.from(rows), top = 0, i;
    for (i = 0; i < r.length; i++) top = Math.max(top, r[i]);
    return { id: id, axis: [ax, az], y0: y0, y1: y1, n: r.length, rows: r, pyr: pyramid(r), rMax: top, material: material,
      mirror: o.mirror !== false, base: o.base || 0, room: !!o.room };
  }

  /**
   * The frame's parts as lathe records, from today's frame geometry (glass/renderer.js _drawBack
   * and _drawFront; glass/shapes.js makeGeometry): two caps, each a collar seating the dome
   * (half-width colW, from 3.5q inside the glass's end to 3q past it, its foot rounded 1.6q) under
   * a slab (half-width capHalf, slabH thick, edges rounded 2.6q); and two turned posts at
   * x = -postX and +postX (half-width 1.7q; a swell of 2.9q near each end, 14q long; a fine ring of
   * 2.6q at the waist). Mirrored at y = 0, as the frame is point-symmetric. A cap is round, as a
   * turned cap is (the 2-D picture draws its section).
   *   opts.frame   'frame' (default), 'caps' (the two caps without the posts: the reference's),
   *                'none' (no parts), 'ring' (C7's turned ring, on the table)
   *   opts.ring    { h, sink, half }: the ring's height, how deep the glass's end sits in it, and its
   *                outer half-width, in q (pose.js RING); opts.tableY: the table's line (pose.js)
   */
  function frameParts(g, profile, opts) {
    opts = opts || {};
    var frame = opts.frame === undefined || opts.frame === true ? 'frame' : (opts.frame === false ? 'none' : opts.frame);
    var q = g.q, HB = g.HB, out = [];
    if (frame === 'frame' || frame === 'caps') {
      var colW = collarHalf(g, profile), cy0 = HB - 3.5 * q, cy1 = HB + 3 * q, sy1 = HB + 14 * q;
      out.push(lathe('cap', 0, 0, cy0, sy1, partRows(function (t) {
        return Math.max(roundedHalf(t, cy0, cy1 + 0.5 * q, colW, 1.6 * q), roundedHalf(t, cy1, sy1, g.capHalf, 2.6 * q));
      }, cy0, sy1, PART_N), 'finish'));
    }
    if (frame === 'frame') {
      var py1 = HB + 4 * q, post = function (t) {
        var r = roundedHalf(t, 0, py1, 1.7 * q, 1.7 * q);
        if (t <= py1) r = Math.max(r, 1.7 * q);
        r = Math.max(r, roundedHalf(t, py1 - 20 * q, py1 - 6 * q, 2.9 * q, 2.9 * q));   // the swell near each end
        r = Math.max(r, roundedHalf(t, -2.2 * q, 2.2 * q, 2.61 * q, 2 * q));            // the fine ring at the waist
        return t > py1 ? 0 : r;
      };
      var rows = partRows(post, 0, py1 + 0.01 * q, PART_N, true);
      out.push(lathe('post-left', -g.postX, 0, 0, py1 + 0.01 * q, rows, 'finish'));
      out.push(lathe('post-right', g.postX, 0, 0, py1 + 0.01 * q, rows, 'finish'));
    } else if (frame === 'ring') {
      // the ring stands on the table (it does not turn with the glass); the glass's end sits in it
      var RG = opts.ring || { h: 9, sink: 4, half: 0.36 }, rh = RG.h * q, rw = RG.half * g.R;
      var base = opts.tableY === undefined ? -(HB + g.wall + (RG.h - RG.sink) * q) : opts.tableY;
      out.push(lathe('ring', 0, 0, 0, rh, partRows(function (t) { return roundedHalf(t, 0, rh, rw, 2 * q); }, 0, rh, 32), 'finish',
        { mirror: false, base: base, room: true }));
    }
    return out;
  }

  /* ---- the glass record ---------------------------------------------------- */

  /** Absorption per cell of glass, per channel, from a glass record { tint: [r, g, b] 0-255, smoke } (renderer.js drawGlass's uAbs). */
  function absorptionOf(glass) {
    var t = (glass && glass.tint) || [255, 255, 255], dens = 0.0035 + ((glass && glass.smoke) || 0) * 0.02;
    return [dens * (0.6 + 2.4 * (1 - t[0] / 255)), dens * (0.6 + 2.4 * (1 - t[1] / 255)), dens * (0.6 + 2.4 * (1 - t[2] / 255))];
  }

  /**
   * Everything the engine reads of a glass (light.setGlass): geo from makeGeometry (glass/shapes.js),
   * profile its profile(u, g). opts: { n: rows (TABLE_N), frame, ring, tableY, glass: { tint, smoke } }.
   * JSON-able but for the typed arrays; the same geometry gives the same record.
   */
  function glassRecord(geo, profile, opts) {
    opts = opts || {};
    if (!geo || !(geo.R > 0) || !(geo.HB > 0)) throw new Error('profile.glassRecord: a geometry from makeGeometry is needed');
    if (typeof profile !== 'function') throw new Error('profile.glassRecord: the profile(u, g) function is needed');
    var N = opts.n || TABLE_N, bore = boreRows(geo, profile, N), outer = outerRows(geo, profile, N), top = 0, i;
    for (i = 0; i < N; i++) top = Math.max(top, outer[i], bore[i]);
    return {
      v: 1, shape: geo.shape ? geo.shape.id : 'classic', q: geo.q, R: geo.R, HB: geo.HB, RN: geo.RN, wall: geo.wall,
      W: geo.W, H: geo.H, equator: geo.equator,
      n: N, boreY: geo.HB, outerY: geo.HB + geo.wall, rMax: top,
      bore: Float32Array.from(bore), outer: Float32Array.from(outer),
      borePyr: pyramid(bore), outerPyr: pyramid(outer),
      frame: { capHalf: geo.capHalf, slabH: geo.slabH, collarH: geo.collarH, postX: geo.postX, AW: geo.AW, AH: geo.AH,
        colW: collarHalf(geo, profile) },
      parts: frameParts(geo, profile, opts),
      absorb: absorptionOf(opts.glass)
    };
  }

  /** Half-width of a table at |y| (linear between rows, 0 past the end): what the engine's WGSL reads, in JS. */
  function at(rows, y0, y1, y) {
    var a = Math.abs(y), n = rows.length;
    if (a > y1 || a < y0) return 0;
    var x = (a - y0) / (y1 - y0) * (n - 1), i = Math.floor(x);
    if (i >= n - 1) return rows[n - 1];
    return rows[i] + (rows[i + 1] - rows[i]) * (x - i);
  }

  var api = {
    TABLE_N: TABLE_N, PART_N: PART_N,
    classicOuter: classicOuter, boreRows: boreRows, shapeOuterRows: shapeOuterRows, outerRows: outerRows,
    tableBytes: tableBytes, pyramid: pyramid, collarHalf: collarHalf, frameParts: frameParts,
    absorptionOf: absorptionOf, glassRecord: glassRecord, at: at
  };
  NS.profile = api;
  if (typeof module === 'object' && module && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
