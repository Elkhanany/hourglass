/*
 * Controller acceptance 2–7 and 12: the glass as a body under a finger.
 * MOVE (drag by the waist), TURN (drag a bulb), FREE / DETENT (flicks),
 * CATCH, MEND (kintsugi), ZEN (only a pinch and the Zen button change it;
 * the button brings it and takes it away, and goes on taking taps when the
 * other controls take none: ZEN BUTTON, each check with its control, a copy
 * of app.js or the style sheet with one thing changed, which must fail) and
 * REDUCE MOTION. iPhone 12 in Chromium, real touch events (CDP).
 *
 *   node tools/test/app-gestures.test.js [--root <dir>] [--port <n>] [--only move|turn|free|catch|mend|zen|reduced]
 *
 * Exits 0 when every check passes. Runs against the motion stub; the sim,
 * renderer and audio are whatever the served tree has (shims where the
 * renderer or audio module has not landed).
 *
 * e2e-gestures.test.js runs the same scenarios against the real modules
 * (integration E6–E8), with the extra checks that need the motion path.
 */
'use strict';
var fs = require('fs'), path = require('path');
var H = require('./stubs/harness.js');
var tune = require('./lib/tune.js');
var sleep = H.sleep;

var UPPER_SHOULDER = 6;          // upper bulb, left side, u ≈ 0.16 (segment 0·40 + 6)
// stub: drive the motion stub (else the tree's own motion.js); e2e: the integration extras
var CFG = { stub: true, e2e: false };

/** Per-step recording of the body (and what the sim was given). */
function recBody(t) {
  return t.eval(function () {
    __rec.start(function (H) {
      var b = H.body;
      return [performance.now(), b.px, b.py, b.ax, b.ay, H.sim.angle, b.w, H.sim.mAx, H.sim.mAy,
              H.flip.active ? 1 : 0, b.mode, H.timer.state, document.getElementById('status').textContent,
              document.getElementById('app').classList.contains('zen') ? 1 : 0, H.sim.frame.slides,
              b.vx, b.vy, H.flip.grabAngle];
    });
  });
}
var R_T = 0, R_PX = 1, R_PY = 2, R_AX = 3, R_AY = 4, R_TH = 5, R_W = 6, R_MAX = 7, R_MAY = 8, R_FLIP = 9,
    R_MODE = 10, R_STATE = 11, R_STATUS = 12, R_ZEN = 13, R_SLIDES = 14, R_VX = 15, R_VY = 16, R_GRAB = 17;

/**
 * Per frame, how far (mean rows from the neck) the sand of the bulb that was
 * on top when it started lies: that bulb is lattice bulb 0 after an even
 * number of swaps and bulb 1 after an odd one.
 */
function recTopBulb(t) {
  return t.eval(function () {
    var flips0 = __mon.flips;
    window.__topD = [];
    (function f() {
      var H = window.Hourglass, s = H.sim, W = s.W, gate = s.gateY, odd = (__mon.flips - flips0) % 2 === 1;
      var y0 = odd ? gate + 1 : 1, y1 = odd ? s.H - 1 : gate, sum = 0, n = 0;
      for (var y = y0; y < y1; y += 2) {
        for (var x = s.rowMin[y]; x <= s.rowMax[y]; x += 2) if (s.cell[y * W + x] >= 2) { sum += Math.abs(y - gate); n++; }
      }
      window.__topD.push([performance.now(), n ? sum / n : 0, H.body.mode]);
      if (window.__topD.length < 2000 && !window.__topStop) requestAnimationFrame(f);
    })();
  });
}

/** Drag a bulb round the glass: grab at angle a0 (screen, rad), engage radially, sweep `sweep` rad in ms, release. */
async function arc(t, g, sweep, ms, opts) {
  opts = opts || {};
  var R = (opts.r || 0.2) * g.h, a0 = opts.a0 === undefined ? -Math.PI / 2 : opts.a0, R1 = R + 22;
  await t.touch.down(g.cx + R * Math.cos(a0), g.cy + R * Math.sin(a0));
  await sleep(30);
  await t.touch.move(g.cx + R1 * Math.cos(a0), g.cy + R1 * Math.sin(a0));   // 22 px straight out: engages, no turn
  await sleep(50);
  var flick = !opts.holdMs;                        // a flick lets go while the finger still moves
  await t.touch.path(function (u) {
    var a = a0 + sweep * u;
    return { x: g.cx + R1 * Math.cos(a), y: g.cy + R1 * Math.sin(a) };
  }, ms, flick);
  if (!flick) {
    await sleep(opts.holdMs);
    await t.touch.up();
  }
  return t.eval(function () { return { w: __mon.upW, t: __mon.upAt }; });
}

/** Wait until the glass is home and still (or ms pass); returns the page time it happened, or -1. */
async function waitRest(t, ms) {
  try {
    await t.page.waitForFunction(function () {
      var H = window.Hourglass;
      return H.body.mode === 'rest' && H.sim.angle === 0 && !H.flip.active;
    }, null, { timeout: ms, polling: 'raf' });
    return await t.eval(function () { return performance.now(); });
  } catch (e) { return -1; }
}

/** How far the glass can be carried to the right before the screen's edge stops it (px). */
async function lmax(t) {
  return t.eval(function () { return window.Hourglass.room.x1; });
}

/* ---- 2. MOVE ------------------------------------------------------------ */
async function testMove(s, env, opts) {
  opts = opts || {};
  var label = opts.reduced ? 'reduced MOVE' : 'MOVE';
  var t = opts.page || await env.open({ motionStub: CFG.stub, reducedMotion: !!opts.reduced });
  if (!opts.page) { await t.eval(function () { window.Hourglass.start(); }); await sleep(700); }
  var g = await t.glass();
  var L = await lmax(t, opts.reduced);
  await recBody(t);
  var c0 = await t.eval(function () { return { rem: window.Hourglass.timer.rem, now: Date.now() }; });
  await t.touch.down(g.cx, g.cy);
  await t.touch.path(function (u) { return { x: g.cx + 140 * u, y: g.cy }; }, 200);
  await sleep(300);
  await t.touch.up();
  await sleep(1700);
  var r = await t.eval(function () { return { rows: __rec.stop(), upAt: __mon.upAt, rem: window.Hourglass.timer.rem, now: Date.now() }; });
  var rows = r.rows, maxP = 0, flip = false, pRel = 0, maxNeg = 0, lastOut = -1, axBad = 0, axN = 0, maxAx = 0;
  for (var i = 0; i < rows.length; i++) {
    var q = rows[i], p = Math.sqrt(q[R_PX] * q[R_PX] + q[R_PY] * q[R_PY]);
    if (p > maxP) maxP = p;
    if (q[R_FLIP]) flip = true;
    if (q[R_T] <= r.upAt) pRel = q[R_PX];
    else {
      if (-q[R_PX] > maxNeg) maxNeg = -q[R_PX];
      if (p >= 0.5) lastOut = q[R_T];
    }
    if (q[R_AX] > 1000) {                // the glass accelerating right (θ = 0): the sand is pushed left
      axN++;
      if (!(q[R_MAX] < 0)) axBad++;
    }
    if (q[R_AX] > maxAx) maxAx = q[R_AX];
  }
  var over = pRel > 0 ? 100 * maxNeg / pRel : 0;
  var settle = lastOut < 0 ? 0 : lastOut - r.upAt;
  // (until the glass could fall and hit, a rubber band held it within 0.22 × the screen's shorter
  // side, 40 px with Reduce Motion; now it goes where the finger goes until the screen's edge stops it)
  s.check(label + ': it stops at the edge of the screen (max |translate| ≤ the room + 0.5 px)', maxP <= L + 0.5 && maxP > 10,
          'max ' + maxP.toFixed(1) + ' px, room to the right ' + L.toFixed(1) + ' px');
  s.check(label + ': back to |p| < 0.5 px within 1.3 s', lastOut >= 0 ? settle <= 1300 : true, 'settled ' + settle.toFixed(0) + ' ms after release');
  if (opts.reduced) s.check(label + ': no overshoot (≤ 1 px)', maxNeg <= 1, 'overshoot ' + maxNeg.toFixed(2) + ' px');
  else s.check(label + ': overshoot 5–15 %', over >= 5 && over <= 15, over.toFixed(1) + ' % of ' + pRel.toFixed(1) + ' px');
  s.check(label + ': flip.active never true', !flip);
  if (!opts.page && !opts.reduced) {
    var dRem = c0.rem - r.rem, dWall = r.now - c0.now;
    s.check(label + ': the clock ran (T.rem fell by the wall time)', Math.abs(dRem - dWall) <= 60,
            'T.rem −' + dRem.toFixed(0) + ' ms over ' + dWall + ' ms');
    // (the screen's edge now stops the glass after 56 px here, so it has fewer steps to pick up speed in)
    s.check(label + ': sim gets ax < 0 while the glass accelerates right', axN >= 2 && axBad === 0,
            axN + ' steps accelerating right (peak ' + maxAx.toFixed(0) + ' px/s² = ' + (maxAx * 1.631e-5).toFixed(2) + ' g), ' + axBad + ' with ax ≥ 0');
    if (CFG.e2e) {
      var slides = 0;
      rows.forEach(function (q) { if (q[R_T] <= r.upAt + 300 && q[R_SLIDES] > slides) slides = q[R_SLIDES]; });
      s.check(label + ': the sand slid while the glass was dragged (frame.slides > 0)', slides > 0, 'up to ' + slides + ' slides a frame');
    }
  }
  return t;
}

/* ---- 3. TURN -------------------------------------------------------------- */
async function testTurn(s, env) {
  var t = await env.open({ motionStub: CFG.stub });
  // a glass that has run a little, then paused: its clock must swap exactly
  await t.eval(function () { window.Hourglass.start(); });
  await sleep(2500);
  await t.eval(function () { window.Hourglass.pause(); });
  await sleep(300);
  var g = await t.glass();
  var f0 = await t.eval(function () { __mon.flips = 0; return true; });
  await recBody(t);
  await arc(t, g, 200 * Math.PI / 180, 1200, { holdMs: 250 });
  var up = await t.eval(function () { return __mon.upAt; });
  var restAt = await waitRest(t, 2500);
  await sleep(100);
  var r = await t.eval(function () {
    var H = window.Hourglass;
    return { rows: __rec.stop(), flips: __mon.flips, rem: H.timer.rem, remAt: H.remAt(H.sim.nTop), state: H.timer.state, angle: H.sim.angle };
  });
  s.check('TURN: a 200° arc gives exactly one swap', r.flips === 1, r.flips + ' swaps');
  // an ordinary turn follows the finger closely: the glass trails where the
  // finger has turned it to by about 2ζ/ω ≈ 65 ms (the catch's brake never
  // applies to it)
  var lags = [], maxErr = 0;
  r.rows.forEach(function (q) {
    if (q[R_MODE] !== 'held-turn') return;
    var e = q[R_GRAB] - q[R_TH];
    if (Math.abs(e) > maxErr) maxErr = Math.abs(e);
    if (Math.abs(q[R_W]) > 1) lags.push(1000 * e / q[R_W]);
  });
  var lag = H.pct(lags, 50);
  s.check('TURN: follows the finger closely (lags it by ≤ 85 ms)', lags.length > 20 && lag > 0 && lag <= 85,
          'median lag ' + (lags.length ? lag.toFixed(0) : '?') + ' ms over ' + lags.length + ' steps; largest gap ' +
          (maxErr * 180 / Math.PI).toFixed(1) + '°');
  s.check('TURN: slow release settles at 0 within 1.5 s', restAt > 0 && restAt - up <= 1500 && r.angle === 0,
          restAt > 0 ? 'settled ' + (restAt - up).toFixed(0) + ' ms after release' : 'never settled');
  s.check('TURN: T.rem === remAt(sim.nTop) after the turn', Math.abs(r.rem - r.remAt) < 1e-6,
          'T.rem ' + r.rem.toFixed(3) + ' vs remAt ' + r.remAt.toFixed(3) + ' (' + r.state + ')');
  var turning = r.rows.some(function (q) { return q[R_STATUS] === 'Turning'; });
  s.check('TURN: showed Turning while turned', turning);

  // a 3° nudge: never a turn, springs back
  await recBody(t);
  var R = 0.2 * g.h, R1 = R + 22, a0 = -Math.PI / 2, a1 = a0 + 3 * Math.PI / 180;
  await t.touch.down(g.cx + R * Math.cos(a0), g.cy + R * Math.sin(a0));
  await sleep(30);
  await t.touch.path(function (u) { var rr = R + 22 * u; return { x: g.cx + rr * Math.cos(a0), y: g.cy + rr * Math.sin(a0) }; }, 60);
  await sleep(40);
  await t.touch.path(function (u) { var a = a0 + (a1 - a0) * u; return { x: g.cx + R1 * Math.cos(a), y: g.cy + R1 * Math.sin(a) }; }, 150);
  await sleep(350);
  await t.touch.up();
  await sleep(900);
  var n = await t.eval(function () { return { rows: __rec.stop(), angle: window.Hourglass.sim.angle, flips: __mon.flips }; });
  var maxTh = 0, flip = false, turn = false;
  n.rows.forEach(function (q) {
    if (Math.abs(q[R_TH]) > maxTh) maxTh = Math.abs(q[R_TH]);
    if (q[R_FLIP]) flip = true;
    if (q[R_STATUS] === 'Turning') turn = true;
  });
  s.check('TURN: a 3° nudge never shows Turning', !turn && !flip && maxTh > 0.02,
          'max ' + (maxTh * 180 / Math.PI).toFixed(1) + '°, flip.active ' + flip);
  s.check('TURN: the nudge springs back to 0', n.angle === 0, 'angle ' + n.angle);
  await H.invariants(s, t, 'TURN');
  await t.close();
}

/* ---- 4. FREE / DETENT --------------------------------------------------- */
async function testFree(s, env) {
  var t = await env.open({ motionStub: CFG.stub });
  var cases = [[4, 1, 1], [9, 2, 99]];          // finger rad/s, at least / at most half-turns
  for (var c = 0; c < cases.length; c++) {
    var wf = cases[c][0];
    await t.eval(function () { __mon.flips = 0; });
    var was = await t.eval(function () { return window.Hourglass.timer.state; });
    var g = await t.glass();
    await recBody(t);
    if (CFG.e2e) { await t.eval(function () { window.__topStop = false; }); await recTopBulb(t); }
    var rel = await arc(t, g, wf * 0.26, 260, {});
    var restAt = await waitRest(t, 5000);
    var r = await t.eval(function () {
      var H = window.Hourglass;
      window.__topStop = true;
      return { rows: __rec.stop(), flips: __mon.flips, state: H.timer.state, angle: H.sim.angle, top: window.__topD || [] };
    });
    if (CFG.e2e && wf >= 9) {
      // the sand of the bulb that was on top is flung (and falls) toward its own dome while the glass spins
      var d0 = r.top.length ? r.top[0][1] : 0, dMax = d0;
      r.top.forEach(function (q) { if (q[2] === 'free' || q[2] === 'detent' || q[2] === 'held-turn') { if (q[1] > dMax) dMax = q[1]; } });
      s.check('FREE: (' + wf + ' rad/s) the top bulb\'s sand moves toward its dome by ≥ 15 cells during the spin', dMax - d0 >= 15,
              'mean distance from the neck ' + d0.toFixed(1) + ' → up to ' + dMax.toFixed(1) + ' cells');
    }
    var maxW = 0;
    r.rows.forEach(function (q) { if (Math.abs(q[R_W]) > maxW) maxW = Math.abs(q[R_W]); });
    var odd = r.flips % 2 === 1;
    // no turn starts a glass (1.20.2): one that waits, or has run out, waits after any turn (its sand below
    // after an odd number of them, showing the time it will run); a running one runs on and a paused one stays paused
    var expect = r.flips > 0 && (was === 'idle' || was === 'done') ? 'idle' : was;
    s.check('FREE: flick at ' + wf + ' rad/s gives ' + (cases[c][2] === 1 ? '1' : '≥ ' + cases[c][1]) + ' half-turn' + (cases[c][2] === 1 ? '' : 's'),
            r.flips >= cases[c][1] && r.flips <= cases[c][2], 'released at ' + rel.w.toFixed(2) + ' rad/s → ' + r.flips + ' half-turns');
    s.check('FREE: (' + wf + ' rad/s) settles on a multiple of π within 4 s', restAt > 0 && restAt - rel.t <= 4000 && r.angle === 0,
            restAt > 0 ? 'settled ' + ((restAt - rel.t) / 1000).toFixed(2) + ' s after release' : 'never settled');
    s.check('FREE: (' + wf + ' rad/s) T.state matches the swap parity', r.state === expect, was + ' → ' + r.state + ' after ' + r.flips + ' swaps');
    s.check('FREE: (' + wf + ' rad/s) |ω| ≤ 16 throughout', maxW <= 16 + 1e-9, 'max ' + maxW.toFixed(2) + ' rad/s');
    // back to a full upright idle glass for the next flick
    await t.eval(function () { window.Hourglass.reset(); });
    await sleep(1400);
  }
  await H.invariants(s, t, 'FREE');
  await t.close();
}

/* ---- 5. CATCH ------------------------------------------------------------ */
async function testCatch(s, env, page) {
  var t = page || await env.open({ motionStub: CFG.stub });
  var g = await t.glass();
  var state0 = await t.eval(function () { return window.Hourglass.timer.state; });
  await arc(t, g, 16 * 0.26, 260, {});
  var fast;
  try {
    await t.page.waitForFunction(function () {
      var b = window.Hourglass.body;
      return b.mode === 'free' && Math.abs(b.w) >= 6;
    }, null, { timeout: 1500, polling: 'raf' });
    fast = true;
  } catch (e) { fast = false; }
  var w0 = await t.eval(function () { return window.Hourglass.body.w; });
  await recBody(t);
  var g2 = await t.glass();
  await t.touch.down(g2.cx, g2.cy);
  await sleep(200);
  // a resting finger is never quite still: a pixel of tremor right by the
  // centre (45° as seen from it) must not turn the glass
  await t.touch.move(g2.cx + 1, g2.cy + 1);
  await sleep(50);
  await t.touch.move(g2.cx, g2.cy);
  await sleep(120);
  await t.touch.up();
  await sleep(300);
  var r = await t.eval(function () { return { rows: __rec.stop(), down: __mon.downAt, up: __mon.upAt, state: window.Hourglass.timer.state }; });
  var first = -1, wTouch = 0, after = 0, back = 0, th60 = null, drift = 0, n60 = 0;
  r.rows.forEach(function (q) {
    var dt = q[R_T] - r.down;
    if (q[R_T] < r.down) { wTouch = q[R_W]; return; }
    if (q[R_T] > r.up) return;                           // only while the finger holds it
    if (first < 0 && Math.abs(q[R_W]) < 0.5) first = dt;
    if (wTouch && q[R_W] * wTouch < 0 && Math.abs(q[R_W]) > back) back = Math.abs(q[R_W]);   // turning back
    if (dt < 60) return;
    n60++;
    if (Math.abs(q[R_W]) > after) after = Math.abs(q[R_W]);
    if (th60 === null) th60 = q[R_TH];
    else if (Math.abs(q[R_TH] - th60) > drift) drift = Math.abs(q[R_TH] - th60);
  });
  s.check('CATCH: spinning at ≥ 6 rad/s when touched', fast && Math.abs(w0) >= 6 && Math.abs(wTouch) >= 3,
          'ω ' + w0.toFixed(2) + ' rad/s a moment before, ' + wTouch.toFixed(2) + ' rad/s as the finger came down');
  s.check('CATCH: |ω| below 0.5 within 120 ms of the touch', first >= 0 && first <= 120, 'first below 0.5 at ' + first.toFixed(0) + ' ms');
  s.check('CATCH: held still, it stays put (|ω| < 0.3 rad/s from 60 ms until the lift)', n60 > 10 && after < 0.3,
          'max |ω| ' + after.toFixed(3) + ' rad/s over ' + n60 + ' steps');
  s.check('CATCH: it never swings back (against its spin ≤ 0.3 rad/s; drift < 0.5° after 60 ms, tremor included)',
          back <= 0.3 && drift < 0.5 * Math.PI / 180,
          'back ' + back.toFixed(3) + ' rad/s, drift ' + (drift * 180 / Math.PI).toFixed(3) + '°');
  s.check('CATCH: no toggle', r.state === state0, state0 + ' → ' + r.state);
  if (!page) { await H.invariants(s, t, 'CATCH'); await t.close(); }
}

/**
 * CATCH on the way home: pulled out by the waist and let go, the glass is
 * caught as it springs back. It stops where the finger met it and stays
 * there (a pixel of tremor moves it by less than that), then goes home when
 * the finger lifts.
 */
async function testCatchMove(s, env) {
  var t = await env.open({ motionStub: CFG.stub });
  var g = await t.glass();
  var state0 = await t.eval(function () { return window.Hourglass.timer.state; });
  await t.touch.down(g.cx, g.cy);
  await t.touch.path(function (u) { return { x: g.cx + 140 * u, y: g.cy }; }, 200);
  await sleep(250);
  await recBody(t);
  await t.touch.up();
  await sleep(80);                                           // on its way home, near its fastest
  var g2 = await t.glass();
  await t.touch.down(g2.cx, g2.cy);
  await sleep(200);
  await t.touch.move(g2.cx + 1, g2.cy);                      // tremor
  await sleep(50);
  await t.touch.move(g2.cx, g2.cy);
  await sleep(150);
  await t.touch.up();
  var restAt = await waitRest(t, 2000);
  var r = await t.eval(function () {
    var b = window.Hourglass.body;
    return { rows: __rec.stop(), down: __mon.downAt, up: __mon.upAt, state: window.Hourglass.timer.state, px: b.px };
  });
  var vTouch = 0, pTouch = 0, first = -1, after = 0, p60 = null, drift = 0, n60 = 0, back = 0, mode = '';
  r.rows.forEach(function (q) {
    var dt = q[R_T] - r.down, v = Math.sqrt(q[R_VX] * q[R_VX] + q[R_VY] * q[R_VY]);
    if (q[R_T] < r.down) { vTouch = q[R_VX]; pTouch = q[R_PX]; return; }
    if (q[R_T] > r.up) return;
    mode = q[R_MODE];
    if (first < 0 && v < 5) first = dt;
    if (dt < 200 && vTouch && q[R_VX] * vTouch < 0 && Math.abs(q[R_VX]) > back) back = Math.abs(q[R_VX]);   // before the tremor
    if (dt < 60) return;
    n60++;
    if (v > after && dt < 200) after = v;                    // before the tremor
    if (p60 === null) p60 = q[R_PX];
    else if (Math.abs(q[R_PX] - p60) > drift) drift = Math.abs(q[R_PX] - p60);
  });
  // (the screen's edge now stops the glass 56 px out, where the rubber band let it go to 86: it is
  // let go nearer home and is nearer still when the finger comes down again, so "> 20 px" is "> 10")
  s.check('CATCH (move): caught on its way home', vTouch < -100 && pTouch > 10,
          'at ' + pTouch.toFixed(1) + ' px from home, moving ' + vTouch.toFixed(0) + ' px/s');
  s.check('CATCH (move): stopped within 120 ms, held as a move', first >= 0 && first <= 120 && mode === 'held-move',
          'below 5 px/s at ' + first.toFixed(0) + ' ms, mode ' + mode);
  s.check('CATCH (move): held still, it stays put (< 3 px/s from 60 ms; never back toward where it was caught)',
          n60 > 10 && after < 3 && back < 3, 'max ' + after.toFixed(2) + ' px/s, back ' + back.toFixed(2) + ' px/s');
  s.check('CATCH (move): a pixel of tremor moves it by less than a pixel', drift < 1, 'drift ' + drift.toFixed(2) + ' px after 60 ms');
  s.check('CATCH (move): let go, it springs home', restAt > 0 && r.px === 0, restAt > 0 ? 'home ' + (restAt - r.up).toFixed(0) + ' ms after the lift' : 'not home');
  s.check('CATCH (move): no toggle', r.state === state0, state0 + ' → ' + r.state);
  await H.invariants(s, t, 'CATCH (move)');
  await t.close();
}

/* ---- 6. MEND ------------------------------------------------------------- */
function spyMend(t) {
  return t.eval(function () {
    var R = window.Hourglass.renderer;
    if (!R.__mendSpy) {
      var f = R.setMend;
      R.__mendSpy = { max: 0, log: [] };
      R.setMend = function (p) {
        R.__mendSpy.log.push([performance.now(), +p]);
        if (+p > R.__mendSpy.max) R.__mendSpy.max = +p;
        return f.apply(this, arguments);
      };
    }
    R.__mendSpy.max = 0; R.__mendSpy.log = [];
  });
}
async function freshGlass(t) {
  await t.eval(function () { window.Hourglass.reset(); });
  await sleep(1400);
}
async function testMend(s, env) {
  var t = await env.open({ motionStub: CFG.stub });
  await spyMend(t);
  var g = await t.glass();
  // a still press of 1.6 s seals it
  await t.eval(function (seg) { window.Hourglass.debug.forceCrack(seg, 40, 2); }, UPPER_SHOULDER);
  var st0 = await t.eval(function () { return window.Hourglass.timer.state; });
  await t.touch.down(g.cx, g.cy);
  await sleep(1600);
  await t.touch.up();
  await sleep(200);
  var a = await t.eval(function () {
    var H = window.Hourglass;
    return { sealed: H.sim.cracks.length === 1 && H.sim.cracks[0].sealed, max: H.renderer.__mendSpy.max, state: H.timer.state,
             open: H.sim.nOpen };
  });
  s.check('MEND: a still press of 1.6 s seals the crack', a.sealed && a.open === 0, 'sealed ' + a.sealed);
  s.check('MEND: setMend reached 1', a.max === 1, 'max ' + a.max);
  s.check('MEND: the long press did not toggle', a.state === st0, st0 + ' → ' + a.state);
  if (CFG.e2e) {
    // sealed: nothing leaks any more, from either bulb (the timer may run meanwhile)
    var k0 = await t.eval(function () { var S = window.Hourglass.sim; window.Hourglass.start(); return [S.leakedBottom, S.leakedTop, S.lost]; });
    await sleep(2000);
    var k1 = await t.eval(function () { var S = window.Hourglass.sim; window.Hourglass.pause(); return [S.leakedBottom, S.leakedTop, S.lost]; });
    s.check('MEND: once sealed, sim.leakedBottom (and leakedTop) stay constant for 2 s', k0[0] === k1[0] && k0[1] === k1[1] && k0[2] === k1[2],
            JSON.stringify({ before: k0, after: k1 }));
  }

  // released at 0.8 s: not sealed, and the gold recedes to 0 within 0.5 s
  await freshGlass(t);
  await t.eval(function (seg) { window.Hourglass.debug.forceCrack(seg, 40, 2); }, UPPER_SHOULDER);
  await spyMend(t);
  await t.touch.down(g.cx, g.cy);
  await sleep(800);
  await t.touch.up();
  await sleep(700);
  var b = await t.eval(function () {
    var H = window.Hourglass, log = H.renderer.__mendSpy.log, up = __mon.upAt, zeroAt = -1, peak = 0;
    for (var i = 0; i < log.length; i++) {
      if (log[i][0] <= up && log[i][1] > peak) peak = log[i][1];
      if (log[i][0] > up && log[i][1] === 0 && zeroAt < 0) zeroAt = log[i][0] - up;
    }
    return { sealed: H.sim.cracks[0].sealed, zeroAt: zeroAt, peak: peak };
  });
  s.check('MEND: released at 0.8 s it is not sealed', !b.sealed && b.peak > 0.3, 'gold had run ' + (b.peak * 100).toFixed(0) + ' %');
  s.check('MEND: the gold is back to 0 within 0.5 s', b.zeroAt >= 0 && b.zeroAt <= 500, 'zero at ' + b.zeroAt.toFixed(0) + ' ms after lifting');

  // a 500 ms press on a cracked glass does not toggle; on an intact one it does
  var c0 = await t.eval(function () { return window.Hourglass.timer.state; });
  await t.touch.tap(g.cx, g.cy, 500);
  await sleep(300);
  var c1 = await t.eval(function () { return window.Hourglass.timer.state; });
  s.check('MEND: a 500 ms press on a cracked glass does not toggle', c1 === c0, c0 + ' → ' + c1);
  await freshGlass(t);
  var d0 = await t.eval(function () { return window.Hourglass.timer.state; });
  await t.touch.tap(g.cx, g.cy, 500);
  await sleep(300);
  var d1 = await t.eval(function () { return window.Hourglass.timer.state; });
  s.check('MEND: a 500 ms press on an intact glass toggles', d0 !== d1 && (d1 === 'running' || d1 === 'paused'), d0 + ' → ' + d1);
  await H.invariants(s, t, 'MEND');
  await t.close();
}

/* ---- 7. ZEN --------------------------------------------------------------- */
async function zenOn(t) {
  return t.eval(function () { return document.getElementById('app').classList.contains('zen'); });
}
/** The Zen button as a screen reader has it: whether it is pressed, and its name. */
function zenBtn(t) {
  return t.eval(function () { var b = document.getElementById('btn-zen'); return b.getAttribute('aria-pressed') + ', "' + b.getAttribute('aria-label') + '"'; });
}
var BTN_OUT = 'false, "Zen: let the glass fill the window"', BTN_IN = 'true, "Leave Zen"';
var KEY = 'hourglass.settings.v1';
/** How often the way back out of Zen has been said (the saved count; it is said three times at most). */
function zenHints(t) {
  return t.eval(function (k) { return (JSON.parse(localStorage.getItem(k) || '{}').hintZen) | 0; }, KEY);
}
async function testZen(s, env) {
  var t = await env.open({ motionStub: CFG.stub });
  var g0 = await t.glass(), i;
  var btn0 = await zenBtn(t);
  var state = function () { return t.eval(function () { return window.Hourglass.timer.state; }); };
  await sleep(500);                                         // apart from any earlier tap: not a knock
  await t.touch.tap(g0.cx, g0.cy, 60);                      // start, by a tap on the glass
  await sleep(6000);
  s.check('ZEN: six seconds of running bring no Zen by themselves', !(await zenOn(t)) && (await state()) === 'running');
  await t.touch.pinch(g0.cx, g0.cy, 80, 108, 200);
  await sleep(150);
  s.check('ZEN: two fingers that barely move bring none', !(await zenOn(t)));
  // a glass that is being carried is not let go for a second finger, wherever that one goes
  await t.touch.down(g0.cx, g0.cy);
  await t.touch.path(function (u) { return { x: g0.cx + 60 * u, y: g0.cy }; }, 150);
  await t.touch.fingers('touchStart', [[g0.cx + 60, g0.cy], [g0.cx + 60, g0.cy + 70]]);
  for (i = 1; i <= 12; i++) { await t.touch.fingers('touchMove', [[g0.cx + 60, g0.cy], [g0.cx + 60, g0.cy + 70 + 15 * i]]); await sleep(10); }
  var carried = await t.eval(function () { return window.Hourglass.body.px; });
  await t.touch.up();
  s.check('ZEN: a second finger spreading while the glass is carried brings none', !(await zenOn(t)) && Math.abs(carried) > 5, 'carried ' + carried.toFixed(1) + ' cells');
  await waitRest(t, 5000);
  await sleep(700);
  g0 = await t.glass();
  var st0 = await state();
  await t.touch.pinch(g0.cx, g0.cy, 80, 220, 260);
  await sleep(150);
  s.check('ZEN: two fingers spreading bring it', await zenOn(t));
  s.check('ZEN: ... and are no tap: the glass runs on', st0 === 'running' && (await state()) === 'running', st0 + ' → ' + (await state()));
  var btn1 = await zenBtn(t);
  s.check('ZEN: ... and the Zen button, not pressed and "Zen: let the glass fill the window" until then, is pressed and "Leave Zen"',
          btn0 === BTN_OUT && btn1 === BTN_IN, btn0 + ' → ' + btn1);
  await sleep(1800);                                        // the glass grows to its Zen size
  var deep = await t.eval(function () { return document.getElementById('app').classList.contains('zen-deep'); });
  s.check('ZEN: settled, the dim controls take no taps', deep);
  var g = await t.glass();
  var st = await state();
  // MOVE
  await t.touch.down(g.cx, g.cy);
  await t.touch.path(function (u) { return { x: g.cx + 100 * u, y: g.cy }; }, 200);
  await sleep(200);
  await t.touch.up();
  await sleep(1400);
  s.check('ZEN: a MOVE keeps the class', await zenOn(t));
  // a flick, and a catch
  await testCatch(s, env, t);
  await waitRest(t, 5000);
  s.check('ZEN: a flick and a catch keep the class', await zenOn(t));
  // a mend hold
  await t.eval(function (seg) { window.Hourglass.debug.forceCrack(seg, 40, 2); }, UPPER_SHOULDER);
  g = await t.glass();
  await t.touch.down(g.cx, g.cy);
  await sleep(1600);
  await t.touch.up();
  await sleep(300);
  var sealed = await t.eval(function () { return window.Hourglass.sim.cracks[0].sealed; });
  s.check('ZEN: a mend hold keeps the class (and mends)', (await zenOn(t)) && sealed, 'sealed ' + sealed);
  var st1 = await state();
  // a tap is a tap, here as at home: the glass pauses, and Zen stays
  await sleep(700);
  await t.touch.tap(g.cx, g.cy, 60);
  await sleep(400);
  var st2 = await state();
  s.check('ZEN: a tap keeps the class', await zenOn(t));
  s.check('ZEN: ... and pauses the glass, as it does at home', st === 'running' && st1 === 'running' && st2 === 'paused', st + ' → ' + st1 + ' → ' + st2);
  await t.touch.tap(4, 4, 60);
  await sleep(400);
  s.check('ZEN: a tap beside the glass does nothing at all', (await zenOn(t)) && (await state()) === 'paused');
  // carried, with a second finger closing in: still not let go, still Zen
  await sleep(700);
  g = await t.glass();
  await t.touch.down(g.cx, g.cy);
  await t.touch.path(function (u) { return { x: g.cx + 40 * u, y: g.cy }; }, 150);
  await t.touch.fingers('touchStart', [[g.cx + 40, g.cy], [g.cx + 40, g.cy + 260]]);
  for (i = 1; i <= 12; i++) { await t.touch.fingers('touchMove', [[g.cx + 40, g.cy], [g.cx + 40, g.cy + 260 - 15 * i]]); await sleep(10); }
  await t.touch.up();
  s.check('ZEN: a second finger closing in while the glass is carried keeps the class', await zenOn(t));
  await waitRest(t, 5000);
  await sleep(500);
  g = await t.glass();
  await t.touch.pinch(g.cx, g.cy, 230, 90, 260);
  await sleep(150);
  s.check('ZEN: two fingers pinching together leave it', !(await zenOn(t)) && (await state()) === 'paused', await state());
  var btn2 = await zenBtn(t);
  s.check('ZEN: ... and the Zen button is not pressed, and "Zen: let the glass fill the window" again', btn2 === BTN_OUT, btn2);
  // there and back within one pinch
  await t.touch.pinch(g.cx, g.cy, 90, 230, 220, true);
  var mid = await zenOn(t);
  for (i = 1; i <= 14; i++) { await t.touch.fingers('touchMove', [[g.cx - (230 - 10 * i) / 2, g.cy], [g.cx + (230 - 10 * i) / 2, g.cy]]); await sleep(10); }
  await t.touch.up();
  s.check('ZEN: spread and turned back within one pinch: there and back', mid && !(await zenOn(t)));
  // the Zen button, in and out again, and Escape
  await sleep(700);
  var said0 = await zenHints(t);
  await t.page.tap('#btn-zen');
  await sleep(300);
  var hint = await t.eval(function () { var q = document.getElementById('toast'); return q.classList.contains('show') ? q.textContent : ''; });
  s.check('ZEN: the Zen button brings it, and says the way back', (await zenOn(t)) && /Pinch in/.test(hint), JSON.stringify(hint));
  var said1 = await zenHints(t), btn3 = await zenBtn(t);
  await t.page.tap('#btn-zen');                             // (the controls are still fading: they take taps)
  await sleep(300);
  var said2 = await zenHints(t), btn4 = await zenBtn(t);
  s.check('ZEN: the Zen button, pressed and "Leave Zen", leaves it again, and the way back was said on the way in only',
          !(await zenOn(t)) && btn3 === BTN_IN && btn4 === BTN_OUT && said1 === said0 + 1 && said2 === said1,
          btn3 + ' → ' + btn4 + '; said ' + said0 + ', ' + said1 + ', ' + said2 + ' times');
  await t.page.tap('#btn-zen');
  await sleep(300);
  var btn5 = await zenBtn(t), was = await zenOn(t);
  await t.page.keyboard.press('Escape');
  await sleep(150);
  s.check('ZEN: Escape leaves it', was && !(await zenOn(t)));
  var btn6 = await zenBtn(t);
  s.check('ZEN: ... and the Zen button follows Escape: pressed in Zen, not pressed after it', btn5 === BTN_IN && btn6 === BTN_OUT, btn5 + ' → ' + btn6);
  // not while a sheet is open
  await tune.open(t);
  await t.touch.pinch(g.cx, 300, 80, 240, 220);
  await sleep(150);
  s.check('ZEN: a pinch while Tune is open does nothing', !(await zenOn(t)));
  await t.page.keyboard.press('Escape');
  await sleep(700);
  await H.invariants(s, t, 'ZEN');
  await t.close();
}

/* ---- 7b. THE ZEN BUTTON, the way back for whoever has no pinch and no Escape ------------- */
// A screen reader keeps two-finger gestures for itself and a phone has no Escape key, so the
// button that brings Zen must also take it away: when the controls have settled and take no
// taps, in Full Zen where nothing of them shows, on a phone whose taps land on a haptic label,
// and with Reduce Motion, where the controls take no taps from the first moment.

/** A copy of a file with one thing changed, served in its place: a control, which must fail. */
function broken(env, file, change) {
  var src = fs.readFileSync(path.join(env.root, file), 'utf8'), out = change(src);
  if (out === src) throw new Error('app-gestures: the control\'s change to ' + file + ' changed nothing');
  var origin = env.url.replace(/\/$/, '');
  return {
    url: function (u) { return u.origin === origin && u.pathname === '/' + file; },
    handler: function (route) { route.fulfill({ status: 200, contentType: (/\.css$/.test(file) ? 'text/css' : 'text/javascript') + '; charset=utf-8', body: out }); }
  };
}
function swap(from, to) {
  return function (src) {
    var n = src.split(from).length - 1;
    if (n !== 1) throw new Error('app-gestures: a control\'s text is in the file ' + n + ' times: ' + from.slice(0, 70));
    return src.replace(from, function () { return to; });
  };
}
function add(text) { return function (src) { return src + '\n' + text + '\n'; }; }
/** An iPhone has no navigator.vibrate: there every control carries a haptic label, and a tap lands on it. */
function noVibrate() {
  try { delete Navigator.prototype.vibrate; } catch (e) {}
  if (navigator.vibrate) { try { Object.defineProperty(navigator, 'vibrate', { value: undefined, configurable: true }); } catch (e2) {} }
}
/** Which of the two bars' controls a finger would land on (the centre of each), and how the bars show. */
function zenView(t) {
  return t.eval(function () {
    var app = document.getElementById('app'), cs = document.querySelectorAll('.hud button, #readout'), live = [], n = 0, zenHit = '';
    for (var i = 0; i < cs.length; i++) {
      var c = cs[i], r = c.getBoundingClientRect();
      if (!r.width || !r.height) continue;                  // (not shown: the motion button)
      n++;
      var hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
      if (hit && c.contains(hit)) { live.push(c.id || c.className); if (c.id === 'btn-zen') zenHit = hit.tagName; }
    }
    return { deep: app.classList.contains('zen-deep'), full: app.classList.contains('zen-full'), controls: n, live: live, zenHit: zenHit,
             top: getComputedStyle(document.getElementById('hud-top')).opacity, bottom: getComputedStyle(document.getElementById('hud-bottom')).opacity,
             labels: document.querySelectorAll('label.haptic').length, muted: document.getElementById('btn-mute').getAttribute('aria-pressed') };
  });
}
/**
 * One page: a finger taps where the Zen button is, Zen settles (o.soon: read 0.3 s later instead),
 * the controls are asked where a finger would land, a finger taps where the mute button is, and
 * then where the Zen button is again.
 */
async function zenButtonRun(env, o) {
  o = o || {};
  var t = await env.open(Object.assign({ motionStub: CFG.stub }, o.open || {}));
  try {
    await sleep(600);
    var at = function (sel) { return t.eval(function (q) { var r = document.querySelector(q).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel); };
    var z = await at('#btn-zen'), mute = await at('#btn-mute');
    var m = { btn0: await zenBtn(t), said0: await zenHints(t), before: await zenView(t) };
    await t.touch.tap(z.x, z.y, 60);
    await sleep(300);
    m.zen = await zenOn(t); m.btn1 = await zenBtn(t); m.said1 = await zenHints(t);
    if (!o.soon && m.zen) {
      await t.page.waitForFunction(function () { return document.getElementById('app').classList.contains('zen-deep'); }, null, { timeout: 12000 });
      await sleep(400);
    }
    m.view = await zenView(t);
    await t.touch.tap(mute.x, mute.y, 60);                  // where the mute button is: it takes no tap
    await sleep(300);
    m.muted = (await zenView(t)).muted;
    await t.touch.tap(z.x, z.y, 60);                        // where the Zen button is: it does
    await sleep(300);
    m.left = !(await zenOn(t)); m.btn2 = await zenBtn(t); m.said2 = await zenHints(t);
    m.errors = t.errors.slice(0, 3);
    return m;
  } finally { await t.close(); }
}
/** One page: two fingers spreading bring Zen, Escape leaves it; the Zen button's state before, in Zen and after. */
async function zenFollows(env, open) {
  var t = await env.open(Object.assign({ motionStub: CFG.stub }, open || {}));
  try {
    await sleep(600);
    var g = await t.glass(), m = { btn0: await zenBtn(t) };
    await t.touch.pinch(g.cx, g.cy, 80, 220, 260);
    await sleep(200);
    m.zen = await zenOn(t); m.btn1 = await zenBtn(t);
    await t.page.keyboard.press('Escape');
    await sleep(200);
    m.left = !(await zenOn(t)); m.btn2 = await zenBtn(t);
    return m;
  } finally { await t.close(); }
}
/** The verdicts on one run, each with what was seen. `hud`: the bars' opacity in that Zen ('0.12', or '0' in Full Zen). */
function zenButtonOk(m, hud) {
  var v = m.view, live = v.live.join(',');
  return {
    into: { ok: m.btn0 === BTN_OUT && m.before.live.length === m.before.controls && m.before.controls >= 15 && m.zen && m.btn1 === BTN_IN,
            detail: m.btn0 + ' → ' + m.btn1 + '; before Zen a finger lands on ' + m.before.live.length + ' of the ' + m.before.controls + ' controls' },
    alone: { ok: m.zen && v.top === hud && v.bottom === hud && live === 'btn-zen' && m.muted === 'false',
             detail: 'the bars at ' + v.top + ' and ' + v.bottom + (v.deep ? ', settled' : ', not settled yet') + '; of ' + v.controls + ' controls a finger lands on [' + live +
                     '] (on the Zen button\'s ' + (v.zenHit || 'nothing') + '); muted after a tap where the mute button is: ' + m.muted },
    out: { ok: m.zen && m.left && m.btn2 === BTN_OUT, detail: (m.left ? 'out of Zen' : 'still in Zen') + ', the button ' + m.btn2 },
    hint: { ok: m.said1 === m.said0 + 1 && m.said2 === m.said1, detail: 'the way back said ' + m.said0 + ', ' + m.said1 + ', ' + m.said2 + ' times (before, in Zen, out again)' },
    errors: { ok: m.errors.length === 0, detail: m.errors.join(' | ') }
  };
}
async function testZenButton(s, env) {
  var FULL = {}; FULL[KEY] = { zenFull: true };
  var plain = await zenButtonRun(env), p = zenButtonOk(plain, '0.12');
  s.check('ZEN BUTTON: a tap on it brings Zen: not pressed and "Zen: let the glass fill the window" before, pressed and "Leave Zen" in Zen', p.into.ok, p.into.detail);
  s.check('ZEN BUTTON: settled, the bars dim at 12 %, a finger lands on the Zen button alone of all their controls, and a tap where the mute button is mutes nothing', p.alone.ok && plain.view.deep, p.alone.detail);
  s.check('ZEN BUTTON: ... and a tap on it there leaves Zen: not pressed, under its first name again', p.out.ok, p.out.detail);
  s.check('ZEN BUTTON: ... the way back said once, on the way in', p.hint.ok, p.hint.detail);
  s.check('ZEN BUTTON: ... no page or console errors', p.errors.ok, p.errors.detail);

  var full = await zenButtonRun(env, { open: { storage: FULL } }), f = zenButtonOk(full, '0');
  s.check('ZEN BUTTON: in Full Zen, settled, nothing of the bars shows (opacity 0), and a finger still lands on the Zen button alone', f.into.ok && f.alone.ok && full.view.deep && full.view.full, f.alone.detail);
  s.check('ZEN BUTTON: ... and a tap where it is, unseen, leaves Full Zen', f.out.ok && f.errors.ok, f.out.detail);

  var phone = await zenButtonRun(env, { open: { storage: FULL, init: noVibrate } }), h = zenButtonOk(phone, '0');
  s.check('ZEN BUTTON: on a phone that cannot vibrate (a haptic label over every control: ' + phone.view.labels + ') the tap lands on the Zen button\'s label in settled Full Zen, and on no other control\'s',
          h.into.ok && h.alone.ok && phone.view.deep && phone.view.labels > 15 && phone.view.zenHit === 'LABEL', h.alone.detail);
  s.check('ZEN BUTTON: ... and leaves Full Zen there too', h.out.ok && h.errors.ok, h.out.detail);

  var calm = await zenButtonRun(env, { open: { reducedMotion: true }, soon: true }), c = zenButtonOk(calm, '0.12');
  s.check('ZEN BUTTON: with Reduce Motion the bars are dim at once and their controls take no taps from the first moment (0.3 s in, not settled yet), but the Zen button',
          c.into.ok && c.alone.ok && !calm.view.deep, c.alone.detail);
  s.check('ZEN BUTTON: ... and a tap on it then leaves Zen', c.out.ok && c.errors.ok, c.out.detail);

  // a pinch and Escape never touch the button: its state is setZen's to keep, not the button's own handler's
  var fo = await zenFollows(env);
  s.check('ZEN BUTTON: Zen brought by two fingers and left by Escape, the button never touched: it is pressed and "Leave Zen" in Zen all the same, and not pressed after',
          fo.btn0 === BTN_OUT && fo.zen && fo.btn1 === BTN_IN && fo.left && fo.btn2 === BTN_OUT, fo.btn0 + ' → ' + fo.btn1 + ' → ' + fo.btn2);
  var inHandler, why = '';
  try {
    inHandler = await zenFollows(env, { routes: [broken(env, 'app.js', function (src) {
      var SET = "btnZen.setAttribute('aria-pressed', on ? 'true' : 'false');", NAME = "btnZen.setAttribute('aria-label', on ? 'Leave Zen' : ZEN_SAID);";
      return swap('if (setZen(on) && on) zenHint();\n  });', 'if (setZen(on)) { ' + SET + ' ' + NAME + ' if (on) zenHint(); }\n  });')(swap(NAME, '')(swap(SET, '')(src)));
    })] });
  } catch (e) { why = 'the copy could not be measured: ' + String(e && e.message || e).split('\n')[0]; }
  s.check('CONTROL ZEN BUTTON: an app that keeps the button\'s state in the button\'s own handler: after a pinch it is in Zen with the button not pressed, under its first name',
          !!inHandler && inHandler.zen && inHandler.btn1 === BTN_OUT, why || (inHandler.btn0 + ' → ' + inHandler.btn1 + ' → ' + inHandler.btn2));

  // the controls: a copy with one thing changed fails the check it is the control of (`parts`: each of them)
  async function control(label, parts, make, hud) {
    var v, why, bad = [];
    try { v = zenButtonOk(await zenButtonRun(env, make()), hud); } catch (e) { why = 'the copy could not be measured: ' + String(e && e.message || e).split('\n')[0]; }
    if (v) bad = parts.filter(function (k) { return !v[k].ok; });
    s.check('CONTROL ' + label, !!v && bad.length === parts.length,
            why || (bad.length === parts.length ? 'fails: ' : 'PASSES (' + parts.filter(function (k) { return v[k].ok; }).join(', ') + '): ') + parts.map(function (k) { return v[k].detail; }).join('; '));
  }
  function copy(file, change, more) { return Object.assign({ routes: [broken(env, file, change)] }, more || {}); }
  var RULE = '#app.zen #btn-zen { pointer-events: auto; }';
  await control('ZEN BUTTON: an app whose Zen button only brings Zen (as it did until 1.25.0) is still in Zen after the second tap', ['out'], function () {
    return { open: copy('app.js', swap("var on = !app.classList.contains('zen');\n    buzz(8);", 'var on = true;\n    buzz(8);')), soon: true };
  }, '0.12');
  await control('ZEN BUTTON: an app whose setZen leaves the button as it was: in Zen it is still not pressed, still under its first name', ['into'], function () {
    return { open: copy('app.js', function (src) {
      return swap("btnZen.setAttribute('aria-label', on ? 'Leave Zen' : ZEN_SAID);", '')(swap("btnZen.setAttribute('aria-pressed', on ? 'true' : 'false');", '')(src));
    }), soon: true };
  }, '0.12');
  await control('ZEN BUTTON: an app that says the way back on the way out too has said it twice', ['hint'], function () {
    return { open: copy('app.js', swap('if (setZen(on) && on) zenHint();\n  });', 'if (setZen(on)) zenHint();\n  });')), soon: true };
  }, '0.12');
  await control('ZEN BUTTON: a style sheet without the button\'s rule: in settled Full Zen a finger lands on no control, and a tap where the Zen button is does not leave it', ['alone', 'out'], function () {
    return { open: copy('styles.css', swap(RULE, ''), { storage: FULL }) };
  }, '0');
  await control('ZEN BUTTON: ... nor on a phone that cannot vibrate, where the tap would land on the button\'s haptic label', ['alone', 'out'], function () {
    return { open: copy('styles.css', swap(RULE, ''), { storage: FULL, init: noVibrate }) };
  }, '0');
  await control('ZEN BUTTON: ... nor, with Reduce Motion, does a tap 0.3 s after the one that brought Zen', ['alone', 'out'], function () {
    return { open: copy('styles.css', swap(RULE, ''), { reducedMotion: true }), soon: true };
  }, '0.12');
  await control('ZEN BUTTON: a style sheet that lets every button of the bars take taps in Zen: a finger lands on them all, and the tap where the mute button is mutes', ['alone'], function () {
    return { open: copy('styles.css', add('#app.zen .hud button { pointer-events: auto; }'), { storage: FULL }) };
  }, '0');
}

/* ---- 12. REDUCE MOTION -------------------------------------------------- */
async function testReduced(s, env) {
  var t = await env.open({ motionStub: CFG.stub, reducedMotion: true });
  var red = await t.eval(function () { return { sim: window.Hourglass.sim.reduced, app: window.Hourglass.reduceMotion }; });
  s.check('REDUCED: sim.reduced is true', red.sim === true && red.app === true, JSON.stringify(red));
  await t.eval(function () { window.Hourglass.start(); });
  await sleep(500);
  await testMove(s, env, { reduced: true, page: t });
  await t.eval(function () { __mon.flips = 0; });
  var g = await t.glass();
  var rel = await arc(t, g, 9 * 0.26, 260, {});
  await waitRest(t, 4000);
  var n = await t.eval(function () { return __mon.flips; });
  s.check('REDUCED: a flick gives ≤ 1 half-turn', n <= 1, 'released at ' + rel.w.toFixed(2) + ' rad/s → ' + n);
  if (CFG.e2e) {
    // shaken very hard with Real motion on: gentler sand, and a glass that cannot crack
    await tune.tap(t, '#opt-tilt');                // (Tune opened, the switch's tab shown: lib/tune.js)
    await sleep(300);
    await tune.close(t);
    await sleep(100);
    await t.eval(function () {
      window.__drive({ profile: 'calm', conv: 'ios' });
      window.__rm = { air: 0, spray: 0, hops: 0, steps: 0, d0: window.Hourglass.sim.dMax };
      __rec.start(function (H) {
        var f = H.sim.frame, m = window.__rm;
        m.steps++;
        if (H.sim.airborne()) m.air++;
        if (f.sprayed) m.spray++;
        if (f.hops) m.hops++;
        return 0;
      });
    });
    await sleep(1500);
    await t.eval(function () { window.__drive({ profile: 'veryVigSlow', conv: 'ios', durS: 15 }); });
    await sleep(15500);
    var rm = await t.eval(function () {
      __rec.stop();
      window.__driveStop();
      var H = window.Hourglass;
      return { m: window.__rm, cracks: H.sim.cracks.length, dMax: H.sim.dMax, on: H.grav.on };
    });
    // (The finger's own blows now count with Reduce Motion too, and this page was flicked a
    // moment ago: what is asked here is that the phone's shaking adds nothing to the glass.)
    s.check('REDUCED: veryVigSlow 15 s never cracks it and adds no damage', rm.on && rm.cracks === 0 && rm.dMax <= rm.m.d0,
            'cracks ' + rm.cracks + ', dMax ' + rm.m.d0 + ' before the shake, ' + rm.dMax + ' after');
    s.check('REDUCED: ... the bed never flies, nothing sprays or hops', rm.m.air === 0 && rm.m.spray === 0 && rm.m.hops === 0 && rm.m.steps > 1000,
            JSON.stringify(rm.m));
  }
  await H.invariants(s, t, 'REDUCED');
  await t.close();
}

/** A plain tap on the glass still starts and pauses it. */
async function testTap(s, env) {
  var t = await env.open({ motionStub: CFG.stub });
  var g = await t.glass();
  await t.touch.tap(g.cx, g.cy, 80);
  await sleep(600);                                         // taps closer than 0.45 s are knocks
  var a = await t.eval(function () { return window.Hourglass.timer.state; });
  await t.touch.tap(g.cx, g.cy, 80);
  await sleep(600);
  var b = await t.eval(function () { return window.Hourglass.timer.state; });
  s.check('TAP: a tap starts the glass, another pauses it', a === 'running' && b === 'paused', 'idle → ' + a + ' → ' + b);
  await H.invariants(s, t, 'TAP');
  await t.close();
}

async function testMoveAlone(s, env) {
  var t = await testMove(s, env, {});
  await H.invariants(s, t, 'MOVE');
  await t.close();
}

async function main() {
  var s = new H.Suite('app-gestures');
  var env = await H.start();
  var only = env.args.only;
  try {
    if (!only || only === 'move') await testMoveAlone(s, env);
    if (!only || only === 'turn') await testTurn(s, env);
    if (!only || only === 'free') await testFree(s, env);
    if (!only || only === 'catch') { await testCatch(s, env); await testCatchMove(s, env); }
    if (!only || only === 'mend') await testMend(s, env);
    if (!only || only === 'zen') { await testZen(s, env); await testZenButton(s, env); }
    if (!only || only === 'reduced') await testReduced(s, env);
  } catch (e) {
    s.check('no exception', false, e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : String(e));
  } finally {
    await env.close();
  }
  s.done();
}

module.exports = {
  CFG: CFG, testMove: testMoveAlone, testTurn: testTurn, testFree: testFree, testCatch: testCatch,
  testCatchMove: testCatchMove, testMend: testMend, testZen: testZen, testZenButton: testZenButton, testReduced: testReduced, testTap: testTap
};
if (require.main === module) main();
