/*!
 * Hourglass — lab/light/engine/pose.js
 * Where the glass stands in the room and where the camera is (light plan B.1, "The turn's camera",
 * and B.2, "Frames and units"): the table's line, the lift of a turning glass, the size it is fitted
 * to (applyBody's kf and its hold, app.js:1665-1690), and the pose the engine draws.
 *
 * Today a turning glass shrinks so that it never leaves the screen (applyBody: kf on the turned box,
 * held at the diagonal's while |w| > 3 rad/s). In a room that becomes a camera, one of three (C1b):
 *   'a'  the camera pulls back (recommended): the glass keeps today's centre, angle and size on
 *        screen; the room is drawn at that same scale about the glass's centre
 *   'b'  the glass shrinks in a still room (today's rule taken literally)
 *   'c'  no shrink: the glass's ends leave the screen mid-turn
 * A turning glass is lifted just clear of the table, in room units (cells), without kf:
 *   lift = max(0, k (h |cos θ| + w |sin θ|) - h) + a hand lift of 2 % of its height eased in
 * with the turn (h: centre to the foot; w: the widest half-width; k the glass's own scale, 1 but
 * under 'b'). kf is fitted to the lifted box; with { lift: false } it is applyBody's exactly
 * (tools/test/light-unit.test.js holds it to a transcription of applyBody).
 *
 * Axes: the glass frame (cells, y up, origin at the neck's centre); the room frame is the glass
 * frame at home; the screen is CSS px, y down. Angles are clockwise on screen. The glass's angle in
 * the room is angle + base - roll: roll is the camera's (C1c: 0, the room turns with the screen as
 * today; π once a swapped room is righted), so the glass on screen stays at angle + base.
 *
 * A dual-form piece: a classic script (HourglassLight.pose on the global object, for app.js), a
 * module that imports it for that, and a Node module. Pure: everything it needs is given to it.
 * Zero dependencies. License: GPL-3.0-or-later.
 */
(function (root) {
  'use strict';
  var NS = root.HourglassLight || (root.HourglassLight = {});

  /** C7: without its frame the glass hovers this share of its height above the table. */
  var HOVER = 0.02;
  /** The hand lift: this share of the glass's height, ... */
  var HAND = 0.02;
  /** ... whole once the glass has turned this far from upright (and gone again as it lands). */
  var HAND_EASE = 15 * Math.PI / 180;
  /** C7's alternative, the turned ring on the table: height and how deep the glass's end sits in it (in q), half-width (of R). */
  var RING = Object.freeze({ h: 9, sink: 4, half: 0.36 });
  /** The camera's three ways with a turning glass (C1b). */
  var MODES = ['a', 'b', 'c'];

  /** 'frame', 'caps', 'none' or 'ring' from a frame flag (true / false / a name). 'caps': the frame's two caps without its posts (the reference's). */
  function frameOf(frame) {
    if (frame === undefined || frame === null || frame === true || frame === 'frame') return 'frame';
    if (frame === 'caps') return 'caps';
    if (frame === false || frame === 'none') return 'none';
    if (frame === 'ring') return 'ring';
    throw new Error('pose: no frame "' + frame + '" (frame, caps, none or ring)');
  }

  /**
   * The table's line: its y in the room (cells; the glass frame at home), read by the engine and
   * the spill alike. With the frame, the base slab's foot, -(HB + 14q) (app.js layout's desk);
   * without, a hover gap below the glass's end (C7); with the ring, the ring's foot.
   */
  function tableY(geo, frame) {
    var f = frameOf(frame), tip = geo.HB + geo.wall;
    if (f === 'frame' || f === 'caps') return -(geo.HB + 14 * geo.q);
    if (f === 'ring') return -(tip + (RING.h - RING.sink) * geo.q);
    return -(tip + HOVER * 2 * tip);
  }

  /** h: from the centre to the foot of the body that turns (no hover gap, no ring); w: its widest half-width. */
  function extents(geo, frame) {
    var f = frameOf(frame);
    if (f === 'frame' || f === 'caps') return { h: geo.HB + 14 * geo.q, w: geo.capHalf };
    return { h: geo.HB + geo.wall, w: geo.R + geo.wall };
  }

  function smoothstep(a, b, x) {
    var t = (x - a) / (b - a);
    t = t < 0 ? 0 : (t > 1 ? 1 : t);
    return t * t * (3 - 2 * t);
  }

  /** How much of the hand lift a glass turned by theta has (0 upright or upside down, 1 from HAND_EASE). */
  function handShare(theta) { return smoothstep(0, Math.sin(HAND_EASE), Math.abs(Math.sin(theta))); }

  /** The lift (cells, up) of a glass turned by theta in the room, at its own scale k (1; kf under 'b'). */
  function lift(geo, frame, theta, k) {
    var e = extents(geo, frame), c = Math.abs(Math.cos(theta)), s = Math.abs(Math.sin(theta));
    k = k === undefined ? 1 : k;
    return Math.max(0, k * (e.h * c + e.w * s) - e.h) + HAND * 2 * e.h * k * handShare(theta);
  }
  /** The most lift any angle can need, at scale k. */
  function liftMax(geo, frame, k) {
    var e = extents(geo, frame);
    k = k === undefined ? 1 : k;
    return Math.max(0, k * Math.sqrt(e.h * e.h + e.w * e.w) - e.h) + HAND * 2 * e.h * k;
  }

  /** The largest k in [0, top] with need(k) <= 0, need increasing in k (bisection). */
  function largest(need, top) {
    if (need(top) <= 0) return top;
    var lo = 0, hi = top, i, m;
    for (i = 0; i < 40; i++) { m = (lo + hi) / 2; if (need(m) <= 0) lo = m; else hi = m; }
    return lo;
  }

  /**
   * applyBody's kf (app.js:1676-1684), the box grown by the lift:
   *   o.theta     sim.angle (the vessel's own turn)
   *   o.omega     body.w (rad/s; its size is what counts)
   *   o.lw, o.lh  the assembly's box at the zoom (R0.width and R0.height times zkNow), CSS px
   *   o.vw, o.vh  the window (innerWidth, innerHeight)
   *   o.kfHold    the hold carried from the last frame (1 at first); o.dtMs the frame's time
   *   o.mode      'a' (default), 'b' or 'c'; o.lift: false for today's arithmetic, no lift
   *   o.geo, o.frame, o.S   for the lift: the geometry, the frame, CSS px a cell at the zoom
   * Returns { kf, kfHold }: the size the glass has this frame, and the hold to carry.
   */
  function fit(o) {
    var mode = o.mode || 'a', th = o.theta, w = o.omega < 0 ? -o.omega : o.omega;
    var lw = o.lw, lh = o.lh, vw = o.vw, vh = o.vh, kf = 1, kfHold = o.kfHold === undefined ? 1 : o.kfHold;
    var lifted = o.lift !== false && mode !== 'c', S = o.S || 0, L = 0;
    if (mode === 'c') return { kf: 1, kfHold: 1 };
    if (th) {
      var c = Math.abs(Math.cos(th)), s = Math.abs(Math.sin(th));
      var bw = c * lw + s * lh, bh = s * lw + c * lh;
      kf = Math.min(1, vw * 0.97 / bw, vh * 0.97 / bh);
      if (lifted && mode === 'a') {
        L = lift(o.geo, o.frame, th, 1) * S;
        kf = Math.min(kf, vh * 0.97 / (bh + 2 * L));
      } else if (lifted && mode === 'b') {
        kf = largest(function (k) { return k * bh / 2 + lift(o.geo, o.frame, th, k) * S - vh * 0.97 / 2; }, kf);
      }
    }
    if (w > 3) {
      var dg = Math.sqrt(lw * lw + lh * lh);
      kfHold = Math.min(1, vw * 0.97 / dg, vh * 0.97 / dg);
      if (lifted && mode === 'a') kfHold = Math.min(kfHold, vh * 0.97 / (dg + 2 * liftMax(o.geo, o.frame, 1) * S));
      else if (lifted && mode === 'b') {
        kfHold = largest(function (k) { return k * dg / 2 + liftMax(o.geo, o.frame, k) * S - vh * 0.97 / 2; }, kfHold);
      }
    } else if (kfHold < 1) {
      kfHold += (1 - kfHold) * (1 - Math.exp(-o.dtMs / 250));
      if (kfHold > 0.9999) kfHold = 1;
    }
    return { kf: kf < kfHold ? kf : kfHold, kfHold: kfHold };
  }

  /**
   * The pose the engine draws (light.encode) from the app's state:
   *   mode      'a' | 'b' | 'c' (C1b); lift: false for none (today's sizes)
   *   geo       makeGeometry's; frame: true / false / 'caps' / 'ring'
   *   angle     sim.angle; base: grav.base; omega: body.w; roll: the camera's (C1c), 0 by default
   *   body      { px, py }: the app's body offset (CSS px), as applyBody has it
   *   zkNow     the zoom applyBody uses (1 in Zen, Z.k0 else); zoom: the live #zoom transform
   *             { k, dx, dy } (scale and translate, read each frame while Zen's transition runs;
   *             default { k: zkNow, dx: 0, dy: 0 })
   *   scale     renderer.scale (CSS px a cell at the Zen size); home: { cx, cy } the assembly's
   *             centre at the Zen size (R0.cx, R0.cy); box: { w, h } (R0.width, R0.height)
   *   view      { w, h } the window; kfHold, dtMs: as fit
   * Returns { camera: { cx, cy, s, roll }, glass: { x, y, theta, k }, kf, kfHold, lift (cells),
   * liftPx (CSS px, up: the app adds it to the body offset so hit-testing and picture agree),
   * tableY (cells) }.
   */
  function poseFor(st) {
    var mode = st.mode || 'a';
    if (MODES.indexOf(mode) < 0) throw new Error('pose: no camera mode "' + mode + '" (a, b or c)');
    var geo = st.geo, frame = st.frame, zkNow = st.zkNow || 1;
    var zoom = st.zoom || { k: zkNow, dx: 0, dy: 0 }, zk = zoom.k || zkNow;
    var S = st.scale * zk, roll = st.roll || 0;
    var thRoom = (st.angle || 0) + (st.base || 0) - roll;
    var r = fit({ mode: mode, theta: st.angle || 0, omega: st.omega || 0, lw: st.box.w * zkNow, lh: st.box.h * zkNow,
      vw: st.view.w, vh: st.view.h, kfHold: st.kfHold, dtMs: st.dtMs || 0, lift: st.lift, geo: geo, frame: frame, S: S });
    var kf = r.kf, k = mode === 'b' ? kf : 1;
    var lf = st.lift === false || !(st.angle || 0) ? 0 : lift(geo, frame, thRoom, k);
    var camS = mode === 'a' ? S * kf : S, liftPx = lf * camS;
    var body = st.body || { px: 0, py: 0 }, ox = body.px * zk / zkNow, oy = body.py * zk / zkNow;
    var zx = st.home.cx + (zoom.dx || 0), zy = st.home.cy + (zoom.dy || 0);
    return {
      camera: { cx: zx + ox, cy: zy + oy - liftPx, s: camS, roll: roll },
      glass: { x: ox / S, y: -oy / S + lf, theta: thRoom, k: k },
      kf: kf, kfHold: r.kfHold, lift: lf, liftPx: liftPx, tableY: tableY(geo, frame)
    };
  }

  /** A room point (cells) on screen (CSS px) under a pose and the camera's obliqueness k (plan B.2). */
  function toScreen(pose, p, kObl) {
    var c = pose.camera, g = pose.glass, u0 = p[0] - g.x, v0 = (p[1] - g.y) - (kObl || 0) * (p[2] || 0);
    var cr = Math.cos(c.roll || 0), sr = Math.sin(c.roll || 0);
    var u = u0 * cr + v0 * sr, v = -u0 * sr + v0 * cr;
    return [c.cx + c.s * u, c.cy - c.s * v];
  }
  /** A point of the glass frame (cells) in the room under a pose: turned clockwise by theta, scaled by k about the glass's centre. */
  function glassToRoom(pose, p) {
    var g = pose.glass, c = Math.cos(g.theta), s = Math.sin(g.theta), k = g.k;
    return [g.x + k * (p[0] * c + p[1] * s), g.y + k * (-p[0] * s + p[1] * c), k * (p[2] || 0)];
  }

  var api = {
    HOVER: HOVER, HAND: HAND, HAND_EASE: HAND_EASE, RING: RING, MODES: MODES,
    frameOf: frameOf, tableY: tableY, extents: extents, handShare: handShare, lift: lift, liftMax: liftMax,
    fit: fit, poseFor: poseFor, toScreen: toScreen, glassToRoom: glassToRoom
  };
  NS.pose = api;
  if (typeof module === 'object' && module && module.exports) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
