#!/usr/bin/env node
/*
 * How late the sand is told what the hand does: the input path, from a sensor
 * reading or a finger's pointer event to the field the sand engine is handed
 * (sim.tilt, real.feel, sim.setMotion, sim.setCarry), measured in input time
 * on a virtual clock (lib/replay-input.js: the real motion.js and app.js's own
 * input path, its text run as it is; no browser, no sand).
 *
 * An iPhone's rates: devicemotion and deviceorientation 60 times a second,
 * frames 60 a second, two 120 Hz physics steps a frame. Each measure is taken
 * at several phases of the readings against the frames (a reading comes 1 to
 * 15 ms before a frame) and of the steps against the frame (the accumulator
 * leaves 1 to 7 ms), and the mean and the worst are given.
 *
 *   A  the lean (sim.tilt) after the phone is turned 20 degrees: at once (a
 *      step no hand makes, and the stand-in sensors of the browser suites do),
 *      and in 80 ms as a wrist does: when it is half way and nine tenths there
 *   B  the lean while the phone turns steadily at 45, 90 and 360 degrees a
 *      second, and rocks 15 degrees to either side twice a second (leaned, and
 *      through the upright): how far behind the phone it is, as a delay and as
 *      an angle
 *   C  a jolt of the phone: from the reading that carries it to the step that
 *      hands it to the sand (real.feel and sim.setMotion)
 *   D  held still: the lean's jitter for the sensors' noise and a hand's
 *      tremor (the replay streams' phone at rest, leaned 10 degrees, and with
 *      0.02 degrees of noise and a tremor of 0.15 degrees at 9.3 Hz on it),
 *      and that a phone standing straight still gives exactly none
 *   E  a finger: the glass behind the finger that carries it at 300 and at
 *      1000 px/s and through a carry of 190 px in a third of a second, what
 *      the sand is pushed by meanwhile, the glass behind a finger turning it
 *      at 180 degrees a second, a flick's pace as it is let go and a nudge
 *      that is no turn. Measured, and held where it is: the glass follows the
 *      finger on a spring, as it always has (see the report of this suite's
 *      first run in its commit: what was tried, and why it stands).
 *      And the glass as it is DRAWN (what applyBody writes to the page), which
 *      is where the finger is: behind the finger at 300 and 1000 px/s, in the
 *      fast carry and turned at 180 degrees a second, how far ahead of the
 *      glass itself its turn is drawn at 180 and at 720, how it rejoins the
 *      glass when it is let go, thrown, flicked or caught (no step, none
 *      back), and that the glass itself, and all the sand is handed, is to
 *      the last bit what it is with nothing drawn ahead
 *   F  what must stay: the lean comes in from nothing as the phone leaves the
 *      upright slowly (none under 1.7 degrees, caught up by 5.2), a phone
 *      lying flat leaves the glass standing, turned over it swaps after 200
 *      ms past 100 degrees and not for a 120 ms glitch, Reduce Motion follows
 *      as gently as it did (100 ms), and frame() calls the path in its order
 *
 *   G  what Real sand's power modes are told: it wakes, and goes to full
 *      power, in the frame its lean changes by 0.15 degrees within 50 ms, the
 *      turn rate it is handed reaches 0.5 rad/s or changes at 5 rad/s2, or the
 *      felt acceleration reaches 0.05 g (realsand/modes.mjs). So a phone held
 *      still in a hand, on a palm or lying on a table (the replay streams'
 *      phone at rest and set down) must stay well under each, also with
 *      0.02 degrees of noise and a tremor on it, while a phone gently handled
 *      passes them; the sand is woken in every frame in which its lean
 *      changes, with that frame's lean; and nothing of the motion is asked
 *      for at a time past the frame's own
 *
 * The controls: copies of app.js and motion.js with one thing put back as it
 * was or left out (the lean eased over 100 ms whatever the phone does; the
 * readings read 17 ms behind; every tremor taken for a turn; the zone about
 * the upright left with a step, or never gone; a slowing phone carried on as
 * fast as it was; the rotation rate taken on trust; the field composed before
 * the lean), each of which must fail its measure.
 *
 *   node tools/test/motion-latency.test.js            exits 0 when every case passes
 *   node tools/test/motion-latency.test.js --measure [--app <file>] [--motion <file>]
 *        the measures alone, as a table, of this checkout or of the files named (an
 *        app.js and a motion.js of another commit: `git show <commit>:app.js > file`)
 */
'use strict';
var fs = require('fs');
var R = require('./lib/replay-input.js');
var paths = require('./lib/paths.js');
var Streams = require('./lib/replay-streams.js');

var RAD = R.RAD, DEG = 1 / RAD, TAU = 2 * Math.PI;
var PHASES = [1, 5, 9, 15];            // ms: a reading this long after a frame's time (so 15.7, 11.7, 7.7 and 1.7 ms before the next)
var RESIDS = [1, 4, 7];                // ms: what the step accumulator has left at a frame (0 to 8.3)

function tilt(q) { return q.tilt; }
function mean(a) { var s = 0; for (var i = 0; i < a.length; i++) s += a[i]; return a.length ? s / a.length : NaN; }
function max(a) { return Math.max.apply(null, a); }
function f1(v) { return (Math.round(v * 10) / 10).toFixed(1); }
function f2(v) { return (Math.round(v * 100) / 100).toFixed(2); }
function f3(v) { return (Math.round(v * 1000) / 1000).toFixed(3); }

/** A rig for each phase of the readings and of the steps, `fn(rig, phase)` run on each; the results. */
function phases(src, o, fn) {
  var out = [];
  PHASES.forEach(function (ph) {
    RESIDS.forEach(function (rs) {
      var rig = R.make(Object.assign({ appSrc: src.app, motionSrc: src.motion, tilt: true }, o || {}));
      rig.acc = rs;
      out.push(fn(rig, ph));
    });
  });
  return out;
}
/** Smooth from 0 to 1 over 0..1 (a hand's turn: least jerk). */
function ease(u) { return u <= 0 ? 0 : (u >= 1 ? 1 : u * u * u * (10 - 15 * u + 6 * u * u)); }

/* ---- A. the phone turned 20 degrees ---------------------------------------------------- */
function stepResponse(src, ms, o) {
  var D = 20 * RAD, A0 = 0.3, T0 = 0.5, T = ms / 1000;
  var heading = function (t) { return A0 + D * (T ? ease((t - T0) / T) : (t >= T0 ? 1 : 0)); };
  var truth50 = T ? 0.5 * T : 0, truth90 = 0;
  if (T) { for (var u = 0; u <= 1; u += 0.001) if (ease(u) >= 0.9) { truth90 = u * T; break; } }
  var rs = phases(src, o, function (rig, ph) {
    var r = R.phone(rig, { dur: 1.6, heading: heading, rate: T ? undefined : function () { return 0; }, phase: ph });
    var s = r.steps.filter(function (q) { return q.tg >= T0 - 0.05; });
    return { t50: (R.reach(s, tilt, A0, A0 + D, 0.5) - T0 - truth50) * 1000, t90: (R.reach(s, tilt, A0, A0 + D, 0.9) - T0 - truth90) * 1000,
             over: (max(s.map(tilt)) - A0 - D) * DEG };
  });
  return { t50: mean(rs.map(function (r) { return r.t50; })), t50max: max(rs.map(function (r) { return r.t50; })),
           t90: mean(rs.map(function (r) { return r.t90; })), t90max: max(rs.map(function (r) { return r.t90; })),
           over: max(rs.map(function (r) { return r.over; })) };
}

/* ---- B. the phone turning steadily, and rocking ------------------------------------------ */
function ramp(src, dps, o, play) {
  // half a second still, then steadily: from 10 degrees to 90 (at 360 degrees a second from 80 on one side to 80 on the
  // other, through the upright; at 20 or less, for 2.5 s). Its first 0.15 s are its start (0.05 s at 360; 0.6 s at 20 or
  // less), measured apart, and so is its end, which comes at once: a stop no hand makes, the most a turn's end can
  // leave the lean past it.
  var w = dps * RAD, A0 = (dps > 200 ? -80 : 10) * RAD, T0 = 0.5, dur = dps <= 20 ? 2.5 : (dps > 200 ? 160 : 80) / dps, lead = dps > 200 ? 0.05 : (dps <= 20 ? 0.6 : 0.15);
  var heading = function (t) { return A0 + (t > T0 ? w * Math.min(t - T0, dur) : 0); };
  var off = function (q) { return R.wrapPi(heading(q.tg) + q.base - q.tilt); };      // (the lean is the heading from the glass's own upright)
  var rs = phases(src, o, function (rig, ph) {
    var r = R.phone(rig, Object.assign({ dur: T0 + dur + 0.6, heading: heading, phase: ph }, play || {}));
    var err = r.steps.filter(function (q) { return q.tg >= T0 + lead && q.tg <= T0 + dur - 0.02; }).map(off);
    var start = r.steps.filter(function (q) { return q.tg >= T0 && q.tg <= T0 + lead; }).map(off).map(Math.abs);
    var after = r.steps.filter(function (q) { return q.tg >= T0 + dur; }).map(function (q) { return -off(q); });
    var m = mean(err);
    return { ms: m / w * 1000, deg: m * DEG, ripple: Math.sqrt(mean(err.map(function (e) { return (e - m) * (e - m); }))) * DEG, start: max(start) * DEG, over: max(after) * DEG,
             gyro: rig.motion._gyro };
  });
  return { ms: mean(rs.map(function (r) { return r.ms; })), msMax: max(rs.map(function (r) { return Math.abs(r.ms); })), deg: mean(rs.map(function (r) { return r.deg; })),
           ripple: max(rs.map(function (r) { return r.ripple; })), start: max(rs.map(function (r) { return r.start; })), over: max(rs.map(function (r) { return r.over; })),
           gyro: rs.map(function (r) { return r.gyro; }) };
}
function rock(src, centreDeg, o) {
  var A = 15 * RAD, f = 2, C = centreDeg * RAD;
  var heading = function (t) { return C + A * Math.sin(TAU * f * t) * Math.min(1, t / 0.25); };
  var rs = phases(src, o, function (rig, ph) {
    var r = R.phone(rig, { dur: 3, heading: heading, phase: ph });
    return R.delay(r.steps, tilt, heading, 0.8, 2.9);
  });
  return { ms: mean(rs.map(function (r) { return r.ms; })), msMax: max(rs.map(function (r) { return Math.abs(r.ms); })),
           rms: mean(rs.map(function (r) { return r.rms0; })) * DEG, peak: max(rs.map(function (r) { return r.peak0; })) * DEG };
}

/* ---- C. a jolt of the phone ---------------------------------------------------------------- */
function jolt(src, o) {
  // 1 g along the screen's long side from one reading on (the first reading that carries it is its time): when a
  // step first hands the sand nine tenths of it, by the step's own time and by the time of the frame that runs it
  var rs = phases(src, o, function (rig, ph) {
    var T0 = 0.5, firstEv = NaN;
    var r = R.phone(rig, { dur: 1.2, heading: function () { return 0.3; }, phase: ph,
      accel: function (t, a) { if (t >= T0) { a.ay = 1; if (firstEv !== firstEv) firstEv = t; } } });      // (t: the reading's own time)
    var full = Math.abs(r.steps[r.steps.length - 1].ay), s = null, i;
    for (i = 0; i < r.steps.length && !s; i++) if (Math.abs(r.steps[i].ay) >= 0.9 * full) s = r.steps[i];
    var felt = null;
    for (i = 0; i < r.steps.length && !felt; i++) if (r.steps[i].fy !== undefined && Math.abs(r.steps[i].fy) >= 0.9 * full) felt = r.steps[i];
    return { step: (s.ts - firstEv) * 1000, frame: (s.nows - firstEv) * 1000, same: !felt || felt === s, full: full };
  });
  return { step: mean(rs.map(function (r) { return r.step; })), stepMax: max(rs.map(function (r) { return r.step; })),
           frame: mean(rs.map(function (r) { return r.frame; })), frameMax: max(rs.map(function (r) { return r.frame; })),
           same: rs.every(function (r) { return r.same; }), full: rs[0].full };
}

/* ---- D. held still ----------------------------------------------------------------------- */
/**
 * The replay streams' phone at rest (beta 72, gamma 3, their slow sway and their tremor of 0.01 g), turned `lean`
 * degrees in its plane, with `noise` degrees rms of noise on what it reads and a tremor of `tremor` degrees at 9.3 Hz,
 * for 8 s. The lean each frame ends on, against the slow sway itself (the hand's own, which is followed): what is left
 * is jitter, in thousandths of a degree.
 */
function still(src, lean, noise, tremor, o) {
  var s = {};
  var rig = R.make(Object.assign({ appSrc: src.app, motionSrc: src.motion, tilt: true }, o || {}));
  rig.acc = 4;
  var base = function (t) {
    Streams.sample('still', t, s);
    var b = s.beta * RAD, g = s.gamma * RAD;
    return Math.atan2(Math.cos(b) * Math.sin(g), Math.sin(b));
  };
  var heading = function (t) { return base(t) + lean * RAD + tremor * RAD * Math.sin(TAU * 9.3 * t + 1); };
  var r = R.phone(rig, { dur: 8, heading: heading, phase: 5, noise: noise, gyroNoise: noise ? 0.05 : 0, seed: 11,
    accel: function (t, a) { Streams.sample('still', t, s); a.ax = s.ax; a.ay = s.ay; a.az = s.az; } });
  var st = r.steps.filter(function (q) { return q.tg >= 2 && q.left === 0; });
  var res = st.map(function (q) { return { tg: q.tg, v: q.tilt - (base(q.tg) + lean * RAD) }; });
  var sp = R.spread(res, function (q) { return q.v; }, 2, 8), raw = R.spread(st, tilt, 2, 8);
  return { rms: sp.rms * DEG * 1000, pp: sp.pp * DEG * 1000, step: sp.step * DEG * 1000, all: raw.rms * DEG * 1000,
           zero: r.steps.every(function (q) { return q.tilt === 0; }), wakes: rig.sim.wakes };
}

/* ---- E. a finger ----------------------------------------------------------------------------- */
function fingers(src, o, fn) {
  var out = [];
  [2, 7, 12].forEach(function (ph) {
    RESIDS.forEach(function (res) {
      var rig = R.make(Object.assign({ appSrc: src.app, motionSrc: src.motion }, o || {}));
      rig.acc = res;
      out.push(fn(rig, ph));
    });
  });
  return out;
}
/** What the sand is pushed by (g, down the screen): real.feel's felt, or sim.setMotion's for the classic sand. */
function push(q) { return q.fy === undefined ? q.ay : q.fy; }
function drag(src, v, o) {
  // by the waist, straight up at v px/s after 0.1 s still (the first 16 px only engage it); its last 0.12 s measured,
  // then stopped dead (a stop no finger makes: the most the glass can be left past the finger) and held
  var dist = Math.min(190, v * 0.5), T0 = 0.1, dur = T0 + dist / v;
  var at = function (t) { return { x: 195, y: 420 - Math.max(0, Math.min(t - T0, dist / v)) * v }; };
  var rs = fingers(src, o, function (rig, ph) {
    var r = R.finger(rig, { dur: dur, at: at, hold: 0.5, phase: ph });
    var m = r.steps.filter(function (q) { return q.tg >= dur - 0.12 && q.tg <= dur - 0.01; });
    var lag = m.map(function (q) { return q.py - q.pullY; });          // (up the screen is -y: behind the finger is +)
    var stop = r.steps.filter(function (q) { return q.tg >= dur; }).map(function (q) { return q.pullY - q.py; });
    return { px: mean(lag), ms: mean(lag) / v * 1000, over: max(stop) };
  });
  return { px: mean(rs.map(function (r) { return r.px; })), ms: mean(rs.map(function (r) { return r.ms; })), msMax: max(rs.map(function (r) { return r.ms; })),
           over: max(rs.map(function (r) { return r.over; })) };
}
/**
 * Carried `dist` px up in `ms`, as a hand moves (least jerk: from rest to rest), and held: how far the glass is from
 * the finger at most, how far past its stop, and what the sand is pushed by against the finger's own acceleration
 * (at the delay that fits best, and how much is left there: what the following adds of its own).
 */
function carry(src, dist, ms, o) {
  var T0 = 0.1, T = ms / 1000, KPX = 0.16e-3 / 9.81;                   // (app.js KPX: g per px/s2)
  var at = function (t) { return { x: 195, y: 420 - (t > 0.02 ? 16 : 800 * t) - dist * ease((t - T0) / T) }; };   // (the first 16 px, in 20 ms, only engage it)
  var acc = function (t) { var u = (t - T0) / T; return u <= 0 || u >= 1 ? 0 : dist * (60 * u - 180 * u * u + 120 * u * u * u) / (T * T); };
  var rs = fingers(src, o, function (rig, ph) {
    var r = R.finger(rig, { dur: T0 + T, at: at, hold: 0.5, phase: ph });
    var off = r.steps.filter(function (q) { return q.tg >= T0 && q.tg <= T0 + T; }).map(function (q) { return Math.abs(q.pullY - q.py); });
    var end = r.steps.filter(function (q) { return q.tg > T0 + T; }).map(function (q) { return q.pullY - q.py; });
    var win = r.steps.filter(function (q) { return q.tg >= T0 - 0.05 && q.tg <= T0 + T + 0.15; });
    var t2 = 0, pk = 0, best = Infinity, lag = 0, d, e;
    win.forEach(function (q) { var w = KPX * acc(q.tg - R.STEP_MS / 2000); t2 += w * w; if (Math.abs(push(q)) > pk) pk = Math.abs(push(q)); });
    for (d = -10; d <= 90; d += 1) {
      e = 0;
      win.forEach(function (q) { var x = push(q) - KPX * acc(q.tg - R.STEP_MS / 2000 - d / 1000); e += x * x; });
      if (e < best) { best = e; lag = d; }
    }
    return { off: max(off), over: max(end), lag: lag, err: Math.sqrt(best / t2), peak: pk };
  });
  return { off: max(rs.map(function (r) { return r.off; })), over: max(rs.map(function (r) { return r.over; })), lag: mean(rs.map(function (r) { return r.lag; })),
           err: mean(rs.map(function (r) { return r.err; })), peak: mean(rs.map(function (r) { return r.peak; })), truePeak: KPX * dist * 5.7735 / (T * T) };
}
/** Held by the waist, the finger still but for a third of a pixel to and fro, 30 times a second: what the sand is pushed by. */
function restingFinger(src, o) {
  var at = function (t) { return { x: 195, y: 420 - (t > 0.02 ? 16 : 800 * t) - (t > 0.2 && Math.floor(t * 60) % 2 ? 1 / 3 : 0) }; };
  var rs = fingers(src, o, function (rig, ph) {
    var r = R.finger(rig, { dur: 1.2, at: at, phase: ph });
    var p = r.steps.filter(function (q) { return q.tg > 0.4; }).map(push);
    return { rms: Math.sqrt(mean(p.map(function (x) { return x * x; }))), peak: max(p.map(Math.abs)) };
  });
  return { rms: max(rs.map(function (r) { return r.rms; })), peak: max(rs.map(function (r) { return r.peak; })) };
}
function turnByFinger(src, dps, o) {
  // by the upper bulb, 120 px above the middle: out 20 px to engage it, then round the glass at dps, and stopped dead
  var w = dps * RAD, r0 = 120, T0 = 0.15, dur = T0 + 100 * RAD / w;
  var at = function (t) {
    var rr = r0 + 20 * Math.min(1, t / 0.08), a = -Math.PI / 2 + (t > T0 ? w * (t - T0) : 0);
    return { x: 195 + rr * Math.cos(a), y: 420 + rr * Math.sin(a) };
  };
  var rs = fingers(src, o, function (rig, ph) {
    var r = R.finger(rig, { dur: dur, at: at, hold: 0.5, phase: ph });
    var m = r.steps.filter(function (q) { return q.tg >= dur - 0.15 && q.tg <= dur - 0.01; });
    var late = m.map(function (q) { return (w * (q.tg - T0) - q.angle) / w * 1000; });
    var stop = r.steps.filter(function (q) { return q.tg >= dur && q.tg <= dur + 0.45; }).map(function (q) { return (q.angle - w * (dur - T0)) * DEG; });
    return { ms: mean(late), over: max(stop) };
  });
  return { ms: mean(rs.map(function (r) { return r.ms; })), msMax: max(rs.map(function (r) { return r.ms; })), over: max(rs.map(function (r) { return r.over; })) };
}
/** Turned 90 degrees by a bulb in `ms`, as a hand turns it (from rest to rest), and held: how far from the finger at most, and past its stop. */
function turnTo(src, ms, o) {
  var D = Math.PI / 2, r0 = 120, T0 = 0.15, T = ms / 1000;
  var ang = function (t) { return D * ease((t - T0) / T); };
  var at = function (t) { var rr = r0 + 20 * Math.min(1, t / 0.08), a = -Math.PI / 2 + ang(t); return { x: 195 + rr * Math.cos(a), y: 420 + rr * Math.sin(a) }; };
  var rs = fingers(src, o, function (rig, ph) {
    var r = R.finger(rig, { dur: T0 + T, at: at, hold: 0.4, phase: ph });       // (the finger stays down: the glass is held where it was turned to)
    var off = r.steps.filter(function (q) { return q.tg >= T0 && q.tg <= T0 + T; }).map(function (q) { return Math.abs(ang(q.tg) - q.angle) * DEG; });
    var end = r.steps.filter(function (q) { return q.tg > T0 + T && q.tg < T0 + T + 0.35; }).map(function (q) { return (q.angle - D) * DEG; });
    return { off: max(off), over: max(end) };
  });
  return { off: max(rs.map(function (r) { return r.off; })), over: max(rs.map(function (r) { return r.over; })) };
}

/**
 * A flick: by the upper bulb, turned at 4 rad/s for `frames` frames (16: 61 degrees) and let go while it turns, the
 * finger's events `every` ms apart and handed over `late` ms after they were made (a whole number of frames, so that
 * the lift comes with the last of them). How the glass kept the finger's pace while held (the least and the most of
 * its rate over the last 0.15 s, as shares of the finger's), and what it was let go at.
 */
function flick(src, every, late, frames, o) {
  var w = 4, r0 = 120, T0 = 9 / 60, dur = T0 + (frames || 16) / 60 + late / 1000;
  var at = function (t) { var rr = r0 + 20 * Math.min(1, t / 0.08), a = -Math.PI / 2 + (t > T0 ? w * (t - T0) : 0); return { x: 195 + rr * Math.cos(a), y: 420 + rr * Math.sin(a) }; };
  var rs = fingers(src, o, function (rig, ph) {
    var r = R.finger(rig, { dur: dur, at: at, phase: ph, every: every, late: late });
    var m = r.steps.filter(function (q) { return q.tg >= dur - 0.15; }).map(function (q) { return q.w / w; });
    return { lo: Math.min.apply(null, m), hi: max(m), out: rig.letGo.w / w, free: rig.letGo.rot === 'free' };
  });
  return { lo: Math.min.apply(null, rs.map(function (r) { return r.lo; })), hi: max(rs.map(function (r) { return r.hi; })),
           outLo: Math.min.apply(null, rs.map(function (r) { return r.out; })), outHi: max(rs.map(function (r) { return r.out; })), free: rs.every(function (r) { return r.free; }) };
}
/** A nudge: by the upper bulb, turned `deg` degrees in 0.1 s and held there: how far the glass went, and whether it became a turn. */
function nudge(src, deg, every, late, o) {
  var D = deg * RAD, r0 = 120, T0 = 0.15, T = 0.1;
  var at = function (t) { var rr = r0 + 20 * Math.min(1, t / 0.08), a = -Math.PI / 2 + D * Math.max(0, Math.min(1, (t - T0) / T)); return { x: 195 + rr * Math.cos(a), y: 420 + rr * Math.sin(a) }; };
  var rs = fingers(src, o, function (rig, ph) {
    var turned = false, r = R.finger(rig, { dur: T0 + T, at: at, hold: 0.5, phase: ph, every: every, late: late, up: false });
    return { most: max(r.steps.map(function (q) { return q.angle; })) * DEG, turn: rig.ctx.flip.active, end: r.steps[r.steps.length - 1].angle * DEG };
  });
  return { most: max(rs.map(function (r) { return r.most; })), turns: rs.filter(function (r) { return r.turn; }).length, end: mean(rs.map(function (r) { return r.end; })) };
}

/* ---- G. what Real sand's power modes are told ------------------------------------------- */
// realsand/modes.mjs wakes a sleeping glass, and goes to full power for 2 s, in the frame that the lean it is woken
// with has changed by LEAN deg within MS ms, the turn rate handed to setMotion reaches W rad/s or changes at ALPHA
// rad/s2, or the felt acceleration reaches FELT g
var ENGINE = { LEAN: 0.15, MS: 50, W: 0.5, ALPHA: 5, FELT: 0.05 };
/** The replay streams' phone at rest, turned `deg` in its own plane, with `noise` degrees rms on what it reads and a tremor of `tremor` degrees at f Hz. */
function restingPhone(deg, noise, tremor, f, pitch) {
  var r = R.rng(5), hz = f || 9.3;
  return function (t, s) {
    Streams.sample('still', t, s);
    if (pitch !== undefined) s.beta += pitch - 72;                       // (on a palm it lies at 35 degrees)
    var b = s.beta * RAD, g = s.gamma * RAD, dx = Math.cos(b) * Math.sin(g), ny = Math.sin(b), dz = -Math.cos(b) * Math.cos(g);
    var a = deg * RAD + tremor * RAD * Math.sin(TAU * hz * t + 1), c = Math.cos(a), sn = Math.sin(a);
    var x = dx * c + ny * sn, y = ny * c - dx * sn;                      // "down" on the screen (x right, y down) turned by a
    s.beta = Math.asin(y) / RAD + noise * R.gauss(r); s.gamma = Math.atan2(x, -dz) / RAD + noise * R.gauss(r);
    s.ra = -tremor * TAU * hz * Math.cos(TAU * hz * t + 1);              // the tremor's own rate about the screen's normal, deg/s
  };
}
/**
 * A state played for `dur` s, the first 2 s left out: the most the lean changed within ENGINE.MS, the largest turn
 * rate and rate of its change handed to the sand, the largest felt acceleration; and of every frame, whether the sand
 * was woken when its lean changed, with which lean, and how late the latest time was that the motion was asked for.
 */
function rest(src, fn, dur, o) {
  var rig = R.make(Object.assign({ appSrc: src.app, motionSrc: src.motion, tilt: true }, o || {}));
  rig.acc = 4;
  var st = R.stream(rig, fn, dur).steps.filter(function (q) { return q.ts >= 2; }), lean = 0, w = 0, al = 0, felt = 0, i, j, d;
  for (i = 0; i < st.length; i++) {
    for (j = i + 1; j < st.length && st[j].t - st[i].t <= ENGINE.MS + 1e-6; j++) { d = Math.abs(R.wrapPi(st[j].tilt - st[i].tilt)); if (d > lean) lean = d; }
    if (Math.abs(st[i].w) > w) w = Math.abs(st[i].w);
    if (Math.abs(st[i].al) > al) al = Math.abs(st[i].al);
    d = Math.sqrt(st[i].fx * st[i].fx + st[i].fy * st[i].fy); if (d > felt) felt = d;
  }
  var unwoken = 0, stale = 0, changed = 0, late = -Infinity;
  rig.frameLog.forEach(function (f) {
    var moved = f.end !== f.from || f.tilts.some(function (x) { return x !== f.from; });
    if (moved) { changed++; if (!f.woke) unwoken++; else if (f.sees !== f.end) stale++; }
    late = Math.max(late, f.asked - f.now, Math.max.apply(null, f.stamps.concat([-Infinity])) - f.now);
  });
  return { lean: lean * DEG, w: w, al: al, felt: felt, changed: changed, unwoken: unwoken, stale: stale, late: late, flat: rig.motion.flat };
}

/* ---- E, drawn: the glass as applyBody draws it ---------------------------------------------- */
/** Carried up at v px/s, as drag(): the drawn glass behind the finger at the frame's own time, and past a dead stop. */
function drawnDrag(src, v, o) {
  var dist = Math.min(190, v * 0.5), T0 = 0.1, dur = T0 + dist / v;
  var at = function (t) { return { x: 195, y: 420 - Math.max(0, Math.min(t - T0, dist / v)) * v }; };
  var rs = fingers(src, o, function (rig, ph) {
    var r = R.finger(rig, { dur: dur, at: at, hold: 0.5, phase: ph });
    var m = r.frames.filter(function (f) { return f.ts >= dur - 0.12 && f.ts <= dur - 0.01; });
    var lag = m.map(function (f) { return f.sy - f.pullY; });                         // (up the screen is -y: behind the finger is +)
    var stop = r.frames.filter(function (f) { return f.ts >= dur; }).map(function (f) { return f.pullY - f.sy; });
    var lead = m.map(function (f) { return f.py - f.sy; });
    return { px: mean(lag), worst: max(lag.map(Math.abs)), over: max(stop), lead: mean(lead) };
  });
  return { px: mean(rs.map(function (r) { return r.px; })), ms: mean(rs.map(function (r) { return r.px; })) / v * 1000, worst: max(rs.map(function (r) { return r.worst; })),
           over: max(rs.map(function (r) { return r.over; })), lead: mean(rs.map(function (r) { return r.lead; })) };
}
/** Carried `dist` px up in `ms` as a hand moves, as carry(): how far the drawn glass is from the finger at most, and past its stop. */
function drawnCarry(src, dist, ms, o) {
  var T0 = 0.1, T = ms / 1000;
  var at = function (t) { return { x: 195, y: 420 - (t > 0.02 ? 16 : 800 * t) - dist * ease((t - T0) / T) }; };
  var rs = fingers(src, o, function (rig, ph) {
    var r = R.finger(rig, { dur: T0 + T, at: at, hold: 0.5, phase: ph });
    var off = r.frames.filter(function (f) { return f.ts >= T0 && f.ts <= T0 + T; }).map(function (f) { return Math.abs(f.pullY - f.sy); });
    var end = r.frames.filter(function (f) { return f.ts > T0 + T; }).map(function (f) { return f.pullY - f.sy; });
    var lead = r.frames.map(function (f) { return Math.abs(f.sy - f.py); });
    return { off: max(off), over: max(end), lead: max(lead), rest: Math.abs(end[end.length - 1]) };
  });
  return { off: max(rs.map(function (r) { return r.off; })), over: max(rs.map(function (r) { return r.over; })), lead: max(rs.map(function (r) { return r.lead; })), rest: max(rs.map(function (r) { return r.rest; })) };
}
/**
 * Turned by the upper bulb at dps, as turnByFinger(), then stopped dead and held: the drawn glass behind the finger's
 * own angle at the frame's time (ms, and the most it is past it), how far ahead of the glass itself it is drawn
 * (degrees, at most), and past the stop.
 */
function drawnTurn(src, dps, o) {
  var w = dps * RAD, r0 = 120, T0 = 0.15, dur = T0 + Math.min(170, dps * 0.6) * RAD / w;
  var ang = function (t) { return t > T0 ? w * (Math.min(t, dur) - T0) : 0; };
  var at = function (t) { var rr = r0 + 20 * Math.min(1, t / 0.08), a = -Math.PI / 2 + ang(t); return { x: 195 + rr * Math.cos(a), y: 420 + rr * Math.sin(a) }; };
  var rs = fingers(src, o, function (rig, ph) {
    var r = R.finger(rig, { dur: dur, at: at, hold: 0.5, phase: ph, up: false });
    var m = r.frames.filter(function (f) { return f.ts >= dur - 0.12 && f.ts <= dur - 0.01; });
    var late = m.map(function (f) { return (ang(f.ts) - f.sth) / w * 1000; });
    var past = r.frames.map(function (f) { return (f.sth - ang(f.ts)) * DEG; });
    var lead = r.frames.map(function (f) { return Math.abs(f.sth - f.angle) * DEG; });
    return { ms: mean(late), past: max(past), lead: max(lead), mid: mean(m.map(function (f) { return (f.sth - f.angle) * DEG; })), rest: Math.abs(r.frames[r.frames.length - 1].sth - ang(dur)) * DEG };
  });
  return { ms: mean(rs.map(function (r) { return r.ms; })), past: max(rs.map(function (r) { return r.past; })), lead: max(rs.map(function (r) { return r.lead; })),
           mid: mean(rs.map(function (r) { return r.mid; })), rest: max(rs.map(function (r) { return r.rest; })) };
}
/**
 * Let go while it moves, and caught again: `kind` 'throw' (carried up at 600 px/s for 0.2 s and let go: it flies, falls
 * and comes home; caught in the air 0.1 s later in 'catch'), 'flick' (turned at 4 rad/s and let go: it spins on). What
 * the glass is drawn ahead of the glass itself by (px, or rad) from the letting go on: what it was as it was let go
 * (ahead), the most it changed from one frame to the next as a share of that (step), how often it grew (grew), what
 * is left of it at the end (left); the drawn glass's first step after it was let go as a share of its last step while
 * held (first); the page's transforms at the end (ends).
 */
function rejoin(src, kind, o) {
  var rs = fingers(src, o, function (rig, ph) {
    var turn = kind === 'flick', T0 = turn ? 9 / 60 : 0.1, dur = T0 + (turn ? 16 : 12) / 60, w = 4, v = 600;
    var at = turn ? function (t) { var rr = 120 + 20 * Math.min(1, t / 0.08), a = -Math.PI / 2 + (t > T0 ? w * (t - T0) : 0); return { x: 195 + rr * Math.cos(a), y: 420 + rr * Math.sin(a) }; }
                  : function (t) { return { x: 195, y: 420 - Math.max(0, t - T0) * v }; };
    var r = R.finger(rig, { dur: dur, at: at, phase: ph });
    var n0 = rig.frameLog.length, i, t1 = rig.clock, hold = r.frames;
    for (i = 1; i <= 6; i++) rig.frame(t1 + i * R.FRAME_MS);
    if (kind === 'catch') { var b = rig.body; rig.pointer('pointerdown', t1 + 6 * R.FRAME_MS + 3, 195 + b.px, 420 + b.py); }
    for (i = 7; i <= 150; i++) rig.frame(t1 + i * R.FRAME_MS);
    if (kind === 'catch') rig.pointer('pointerup', t1 + 150 * R.FRAME_MS + 3, 195 + rig.body.px, 420 + rig.body.py);
    for (i = 151; i <= 260; i++) rig.frame(t1 + i * R.FRAME_MS);
    var key = turn ? 'ot' : 'oy', pos = turn ? 'sth' : 'sy', last = hold[hold.length - 1], after = rig.frameLog.slice(n0);
    var ahead = last[key], step = 0, grew = 0, prev = ahead, k;
    for (k = 0; k < after.length; k++) {
      if (Math.abs(after[k][key] - prev) > step) step = Math.abs(after[k][key] - prev);
      if (Math.abs(after[k][key]) > Math.abs(prev) + 1e-9) grew++;
      prev = after[k][key];
    }
    var held = last[pos] - hold[hold.length - 2][pos], first = after[0][pos] - last[pos], end = after[after.length - 1];
    return { ahead: Math.abs(ahead), step: step / Math.abs(ahead), grew: grew, left: Math.abs(end.ox) + Math.abs(end.oy) + Math.abs(end.ot), first: first / held, end: end.transform,
             most: max(rig.frameLog.map(function (f) { return Math.abs(f.ox) + Math.abs(f.oy) + Math.abs(f.ot); })) };
  });
  return { ahead: mean(rs.map(function (r) { return r.ahead; })), step: max(rs.map(function (r) { return r.step; })), grew: max(rs.map(function (r) { return r.grew; })), left: max(rs.map(function (r) { return r.left; })),
           first: Math.min.apply(null, rs.map(function (r) { return r.first; })), ends: rs.map(function (r) { return r.end; }), most: max(rs.map(function (r) { return r.most; })) };
}
/** Everything the glass itself did, and all the sand was handed, in one string: carried, carried fast, turned, flicked, thrown and caught. */
function bodyTrace(src, o) {
  var out = [];
  function keep(rig) {
    rig.steps.forEach(function (q) { out.push([q.px, q.py, q.bax, q.bay, q.angle, q.w, q.al, q.fx, q.fy, q.ax, q.ay, q.kx, q.ky, q.tilt].join(',')); });
    out.push(rig.ctx.rot + ' ' + rig.body.mode + ' ' + rig.hits.length + ' ' + rig.swaps);
  }
  var rig = R.make(Object.assign({ appSrc: src.app, motionSrc: src.motion }, o || {}));
  rig.acc = 4;
  R.finger(rig, { dur: 0.6, hold: 0.3, phase: 7, at: function (t) { return { x: 195 + 40 * Math.sin(6 * t), y: 420 - Math.max(0, Math.min(t - 0.1, 0.5)) * 300 }; } });
  for (var i = 1; i <= 120; i++) rig.frame(rig.clock + i * R.FRAME_MS);
  keep(rig);
  ['throw', 'catch', 'flick'].forEach(function (kind) {
    var rg = R.make(Object.assign({ appSrc: src.app, motionSrc: src.motion }, o || {})), turn = kind === 'flick', T0 = turn ? 9 / 60 : 0.1, dur = T0 + (turn ? 16 : 12) / 60;
    rg.acc = 4;
    var at = turn ? function (t) { var rr = 120 + 20 * Math.min(1, t / 0.08), a = -Math.PI / 2 + (t > T0 ? 4 * (t - T0) : 0); return { x: 195 + rr * Math.cos(a), y: 420 + rr * Math.sin(a) }; }
                  : function (t) { return { x: 195, y: 420 - Math.max(0, t - T0) * 600 }; };
    R.finger(rg, { dur: dur, at: at, phase: 7 });
    var t1 = rg.clock, k;
    for (k = 1; k <= 12; k++) rg.frame(t1 + k * R.FRAME_MS);
    if (kind === 'catch') rg.pointer('pointerdown', t1 + 12 * R.FRAME_MS + 3, 195 + rg.body.px, 420 + rg.body.py);
    for (k = 13; k <= 200; k++) rg.frame(t1 + k * R.FRAME_MS);
    keep(rg);
  });
  return out.join('\n');
}

/* ---- F. what must stay --------------------------------------------------------------------- */
/** The lean for a phone leaving the upright slowly (5 degrees a second, from rest, to 10 degrees). */
function leanIn(src, o) {
  var rig = R.make(Object.assign({ appSrc: src.app, motionSrc: src.motion, tilt: true }, o || {}));
  rig.acc = 4;
  var w = 5 * RAD, heading = function (t) { return t > 1 ? w * Math.min(t - 1, 2) : 0; };
  var r = R.phone(rig, { dur: 3.6, heading: heading, phase: 5 });
  var at = function (deg) {
    var t = 1 + deg / 5, best = null;
    r.steps.forEach(function (q) { if (!best || Math.abs(q.tg - t) < Math.abs(best.tg - t)) best = q; });
    return best.tilt * DEG;
  };
  var jump = 0, back = 0, i, d;
  for (i = 1; i < r.steps.length; i++) { d = r.steps[i].tilt - r.steps[i - 1].tilt; if (d > jump) jump = d; if (-d > back) back = -d; }
  return { at1: at(1), at17: at(1.7), at3: at(3), at4: at(4), at52: at(5.4), at8: at(8), end: r.steps[r.steps.length - 1].tilt * DEG, jump: jump * DEG, back: back * DEG,
           standing: r.steps.filter(function (q) { return q.tg < 1; }).every(function (q) { return q.tilt === 0; }) };
}
/** Turned over (heading to pi in 0.3 s) and held: when the glass swaps, ms after its lean passed 100 degrees; and a 120 ms glitch. */
function turnOver(src, o) {
  var rig = R.make(Object.assign({ appSrc: src.app, motionSrc: src.motion, tilt: true }, o || {}));
  rig.acc = 4;
  var heading = function (t) { return 0.2 + (Math.PI - 0.2) * ease((t - 0.5) / 0.3); };
  var swapAt = NaN, overAt = NaN;
  var r = R.phone(rig, { dur: 1.5, heading: heading, phase: 5, each: function (g, t) {
    var last = g.steps[g.steps.length - 1];
    if (overAt !== overAt && (last.tilt > 1.75 || last.tilt < -1.75)) overAt = t;
    if (swapAt !== swapAt && g.grav.base !== 0) swapAt = t;
  } });
  var end = r.steps[r.steps.length - 1];
  var rig2 = R.make(Object.assign({ appSrc: src.app, motionSrc: src.motion, tilt: true }, o || {}));
  rig2.acc = 4;
  var glitch = function (t) { return t >= 0.5 && t < 0.62 ? Math.PI - 0.01 : 0.2; };
  R.phone(rig2, { dur: 1.2, heading: glitch, rate: function () { return 0; }, phase: 5 });
  return { held: (swapAt - overAt) * 1000, base: end.base, tilt: end.tilt * DEG, glitchSwaps: rig2.grav.base !== 0 ? 1 : 0, swaps: rig.swaps };
}
/** Leaned 20 degrees and laid back to 5 degrees from flat: the glass stands; picked up again, it leans, eased in. */
function flat(src, o) {
  var rig = R.make(Object.assign({ appSrc: src.app, motionSrc: src.motion, tilt: true }, o || {}));
  rig.acc = 4;
  var log = [];
  function hold(back, secs) {
    var r = R.phone(rig, { dur: secs, pre: 0, back: back, heading: function () { return 20 * RAD; }, phase: 5 });
    var first = r.steps[0].tilt, jump = 0;
    r.steps.forEach(function (q, i) { if (i) jump = Math.max(jump, Math.abs(q.tilt - r.steps[i - 1].tilt)); });
    log.push({ tilt: r.steps[r.steps.length - 1].tilt * DEG, flat: rig.motion.flat, jump: jump * DEG, first: first * DEG });
  }
  hold(18, 1.5); hold(85, 1.5); hold(18, 1.5);
  return { held: log[0].tilt, flat: log[1].tilt, isFlat: log[1].flat, again: log[2].tilt, jump: Math.max(log[1].jump, log[2].jump) };
}
/** Real motion switched off while the phone leans 30 degrees: the glass comes upright, over a quarter of a second. */
function switchedOff(src, o) {
  var rig = R.make(Object.assign({ appSrc: src.app, motionSrc: src.motion, tilt: true }, o || {}));
  rig.acc = 4;
  R.phone(rig, { dur: 0.5, heading: function () { return 30 * RAD; }, phase: 5 });
  rig.ctx.motion.stop(); rig.grav.on = false; rig.grav.target = 0; rig.grav.seen = false;      // (app.js motionOff)
  var t0 = rig.clock, n0 = rig.steps.length, i;
  for (i = 1; i <= 90; i++) rig.frame(t0 + i * R.FRAME_MS);
  var s = rig.steps.slice(n0).map(function (q) { return { tg: (q.now - q.left * R.STEP_MS - t0) / 1000, tilt: q.tilt }; });
  return { t50: R.reach(s, tilt, 30 * RAD, 0, 0.5) * 1000, t90: R.reach(s, tilt, 30 * RAD, 0, 0.9) * 1000, end: s[s.length - 1].tilt * DEG };
}

/** Every measure of a pair of texts. */
function measure(src, o) {
  return {
    step0: stepResponse(src, 0, o), step80: stepResponse(src, 80, o), step250: stepResponse(src, 250, o),
    ramp5: ramp(src, 5, o), ramp10: ramp(src, 10, o), ramp20: ramp(src, 20, o),
    ramp45: ramp(src, 45, o), ramp90: ramp(src, 90, o), ramp360: ramp(src, 360, o),
    rock: rock(src, 30, o), rockUp: rock(src, 0, o),
    jolt: jolt(src, o),
    upright: still(src, 0, 0, 0, o), lean10: still(src, 10, 0, 0, o), noisy: still(src, 10, 0.02, 0.15, o), band: still(src, 2.5, 0.02, 0.15, o),
    drag300: drag(src, 300, o), drag1000: drag(src, 1000, o), carry: carry(src, 190, 350, o), carrySlow: carry(src, 120, 800, o), resting: restingFinger(src, o),
    turn180: turnByFinger(src, 180, o), turnTo: turnTo(src, 300, o), flick: flick(src, R.EVENT_MS, 0, 16, o), flickLate: flick(src, 40, 50, 16, o),
    nudge: nudge(src, 3.5, R.EVENT_MS, 0, o), nudgeLate: nudge(src, 3.5, 40, 50, o),
    drawn300: drawnDrag(src, 300, o), drawn1000: drawnDrag(src, 1000, o), drawnCarry: drawnCarry(src, 190, 350, o), drawnTurn45: drawnTurn(src, 45, o), drawnTurn180: drawnTurn(src, 180, o), drawnTurn720: drawnTurn(src, 720, o),
    leanIn: leanIn(src, o), over: turnOver(src, o), flat: flat(src, o), off: switchedOff(src, o),
    restHand: rest(src, function (t, q) { Streams.sample('still', t, q); }, 10, o), restLeaned: rest(src, restingPhone(10, 0, 0), 10, o), restPalm: rest(src, restingPhone(10, 0, 0, 0, 35), 10, o),
    restTable: rest(src, function (t, q) { Streams.sample('setDownFlat', t + 2, q); }, 8, o), restTremor: rest(src, restingPhone(10, 0.02, 0.15), 10, o), restTremor3: rest(src, restingPhone(10, 0, 0.3), 10, o),
    restGentle: rest(src, function (t, q) { Streams.sample('gentle', t, q); }, 12, o)
  };
}

function table(m) {
  var L = [];
  L.push('A  turned 20 deg at once:      half way ' + f1(m.step0.t50) + ' ms (worst ' + f1(m.step0.t50max) + '), nine tenths ' + f1(m.step0.t90) + ' ms (worst ' + f1(m.step0.t90max) + '), past it by ' + f2(m.step0.over) + ' deg');
  [['80 ms: ', m.step80], ['250 ms:', m.step250]].forEach(function (c) {
    L.push('A  turned 20 deg in ' + c[0] + '    half way ' + f1(c[1].t50) + ' ms after the phone (worst ' + f1(c[1].t50max) + '), nine tenths ' + f1(c[1].t90) + ' ms (worst ' + f1(c[1].t90max) + '), past it by ' + f2(c[1].over) + ' deg');
  });
  [['5', m.ramp5], ['10', m.ramp10], ['20', m.ramp20], ['45', m.ramp45], ['90', m.ramp90], ['360', m.ramp360]].forEach(function (c) {
    L.push('B  turning at ' + (c[0] + ' deg/s:   ').slice(0, 12) + '     behind by ' + f1(c[1].ms) + ' ms (' + f2(c[1].deg) + ' deg), uneven by ' + f3(c[1].ripple) + ' deg rms; at its start by up to ' + f2(c[1].start) + ' deg, past a dead stop by ' + f2(c[1].over) + ' deg');
  });
  L.push('B  rocking 15 deg at 2 Hz:     behind by ' + f1(m.rock.ms) + ' ms, off by ' + f2(m.rock.rms) + ' deg rms, ' + f2(m.rock.peak) + ' at most (leaned 30 deg)');
  L.push('B  ... through the upright:    behind by ' + f1(m.rockUp.ms) + ' ms, off by ' + f2(m.rockUp.rms) + ' deg rms, ' + f2(m.rockUp.peak) + ' at most');
  L.push('C  a jolt of 1 g:              nine tenths of it handed to the sand ' + f1(m.jolt.frame) + ' ms after its reading (worst ' + f1(m.jolt.frameMax) + '); by the step\'s own time ' + f1(m.jolt.step) + ' ms (worst ' + f1(m.jolt.stepMax) + ')' + (m.jolt.same ? '' : '; real.feel and setMotion in different steps'));
  L.push('D  standing straight:          the lean ' + (m.upright.zero ? 'exactly 0 throughout' : 'NOT 0: ' + f1(m.upright.all) + ' mdeg rms'));
  L.push('D  leaned 10 deg, held:        jitter ' + f1(m.lean10.rms) + ' mdeg rms, ' + f1(m.lean10.step) + ' from frame to frame');
  L.push('D  ... noise and a tremor:     jitter ' + f1(m.noisy.rms) + ' mdeg rms, ' + f1(m.noisy.step) + ' from frame to frame (in: 0.02 deg of noise, 0.15 deg at 9.3 Hz: 106 mdeg rms)');
  L.push('D  ... leaned 2.5 deg:         jitter ' + f1(m.band.rms) + ' mdeg rms, ' + f1(m.band.step) + ' from frame to frame');
  [['300', m.drag300], ['1000', m.drag1000]].forEach(function (c) {
    L.push('E  carried at ' + (c[0] + ' px/s:   ').slice(0, 12) + '     the glass ' + f1(c[1].px) + ' px behind the finger (' + f1(c[1].ms) + ' ms, worst ' + f1(c[1].msMax) + '), past a dead stop by ' + f1(c[1].over) + ' px');
  });
  [['190 px in 350 ms', m.carry], ['120 px in 800 ms', m.carrySlow]].forEach(function (c) {
    L.push('E  carried ' + c[0] + ':   never more than ' + f1(c[1].off) + ' px from the finger, past its stop by ' + f1(c[1].over) + ' px; the sand pushed ' + f1(c[1].lag) + ' ms after the finger\'s own acceleration, ' +
      f3(c[1].peak) + ' g at most (the finger\'s: ' + f3(c[1].truePeak) + '), ' + Math.round(c[1].err * 100) + ' % of it not the finger\'s');
  });
  L.push('E  a finger at rest, trembling: the sand pushed by ' + f3(m.resting.rms) + ' g rms, ' + f3(m.resting.peak) + ' at most');
  L.push('E  turned at 180 deg/s:        the glass ' + f1(m.turn180.ms) + ' ms behind the finger (worst ' + f1(m.turn180.msMax) + '), past a dead stop by ' + f2(m.turn180.over) + ' deg');
  L.push('E  turned 90 deg in 300 ms:    never more than ' + f2(m.turnTo.off) + ' deg from the finger, past its stop by ' + f2(m.turnTo.over) + ' deg');
  [['on time:          ', m.flick], ['40 ms apart, late:', m.flickLate]].forEach(function (c) {
    L.push('E  flicked at 4 rad/s, ' + c[0] + ' held at ' + f2(c[1].lo) + ' to ' + f2(c[1].hi) + ' of the finger\'s pace over its last 0.15 s, let go at ' + f2(c[1].outLo) + ' to ' + f2(c[1].outHi) + ' of it' + (c[1].free ? ', spinning on' : ', NOT spinning on'));
  });
  L.push('E  nudged 3.5 deg in 0.1 s:    the glass ' + f2(m.nudge.most) + ' deg at most, ' + m.nudge.turns + ' turns; its events 40 ms apart and late: ' + f2(m.nudgeLate.most) + ' deg at most, ' + m.nudgeLate.turns + ' turns');
  [['300 px/s: ', m.drawn300], ['1000 px/s:', m.drawn1000]].forEach(function (c) {
    L.push('E  DRAWN, carried at ' + c[0] + '     ' + f2(c[1].px) + ' px behind the finger (' + f1(c[1].ms) + ' ms; ' + f1(c[1].worst) + ' px at the worst), ' + f1(c[1].lead) + ' px ahead of the glass itself, past a dead stop by ' + f1(c[1].over) + ' px');
  });
  L.push('E  DRAWN, 190 px in 350 ms:     never more than ' + f1(m.drawnCarry.off) + ' px from the finger, past its stop by ' + f1(m.drawnCarry.over) + ' px, ' + f1(m.drawnCarry.lead) + ' px ahead of the glass at most');
  [['45 deg/s: ', m.drawnTurn45], ['180 deg/s:', m.drawnTurn180], ['720 deg/s:', m.drawnTurn720]].forEach(function (c) {
    L.push('E  DRAWN, turned at ' + c[0] + '      ' + f1(c[1].ms) + ' ms behind the finger, past it by ' + f2(c[1].past) + ' deg at most, ' + f2(c[1].mid) + ' deg ahead of the glass itself (' + f2(c[1].lead) + ' at most)');
  });
  L.push('F  leaving the upright at 5 deg/s: lean ' + f2(m.leanIn.at1) + ' at 1 deg, ' + f2(m.leanIn.at17) + ' at 1.7, ' + f2(m.leanIn.at3) + ' at 3, ' + f2(m.leanIn.at4) + ' at 4, ' + f2(m.leanIn.at52) + ' at 5.4, ' + f2(m.leanIn.at8) + ' at 8; largest step ' + f3(m.leanIn.jump) + ' deg, back ' + f3(m.leanIn.back));
  L.push('F  turned over:                swapped ' + f1(m.over.held) + ' ms after the lean passed 100 deg; a 120 ms glitch swapped ' + m.over.glitchSwaps);
  L.push('F  laid flat:                  lean ' + f2(m.flat.held) + ' held, ' + f2(m.flat.flat) + ' flat, ' + f2(m.flat.again) + ' picked up, its largest step on the way ' + f2(m.flat.jump) + ' deg');
  L.push('F  Real motion switched off:   half way upright after ' + f1(m.off.t50) + ' ms, nine tenths after ' + f1(m.off.t90));
  [['in the hand:              ', m.restHand], ['leaned 10 deg:            ', m.restLeaned], ['on a palm:                ', m.restPalm], ['on a table:               ', m.restTable],
   ['noise, tremor 0.15 deg:   ', m.restTremor], ['tremor 0.3 deg:           ', m.restTremor3], ['gently handled:           ', m.restGentle]].forEach(function (c) {
    L.push('G  ' + c[0] + ' the lean changes by ' + f3(c[1].lean) + ' deg in 50 ms at most (Real sand wakes at 0.15), the turn rate ' + f3(c[1].w) + ' rad/s (0.5), its change ' + f2(c[1].al) + ' rad/s2 (5), felt ' + f3(c[1].felt) + ' g (0.05)');
  });
  return L;
}

/* ---- the suite ------------------------------------------------------------------------------ */
var failures = 0, cases = 0;
function report(ok, name, detail) {
  cases++;
  if (!ok) failures++;
  console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (detail ? '  — ' + detail : ''));
}
/** A copy of a text with `from` (which must stand in it once) replaced by `to`. */
function patched(text, from, to, what) {
  var n = text.split(from).length - 1;
  if (n !== 1) throw new Error('motion-latency: the control "' + what + '" finds its text ' + n + ' times, not once: ' + JSON.stringify(from));
  return text.replace(from, function () { return to; });
}

function suite(src) {
  var t0 = Date.now();
  console.log('motion-latency: the input path of this checkout, in input time (the real motion.js, app.js\'s own input path; no sand)');
  /* the controls: one thing put back as it was */
  var eased = { app: patched(src.app, 'if (live && !calm && !m.flat) {', 'if (false) {', 'the lean eased whatever the phone does'), motion: src.motion };
  var behind = { app: src.app, motion: patched(src.motion, '    latency: 0,', '    latency: 17,', 'the readings read 17 ms behind') };
  var tremble = { app: patched(src.app, 'still: 0.012,', 'still: 1e-9,', 'every tremor taken for a turn'), motion: src.motion };
  var hardZone = { app: patched(src.app, 'if (a < 3 * o) u = a <= o ? 0 : (u < 0 ? -1.5 : 1.5) * (a - o);', 'if (a <= o) u = 0;', 'the zone left with a step'), motion: src.motion };
  var stuckZone = { app: patched(src.app, 'else if (a >= 3 * o) o = 0;', '', 'the zone never gone'), motion: src.motion };
  var onward = { app: src.app, motion: patched(src.motion, 'c = r0; al = (r0 - r1) / dtR;', 'c = r1; al = 0;', 'a slowing phone carried on as fast as it was') };
  var trusting = { app: src.app, motion: patched(src.motion, 'if (e <= C.gyroFit && (best ? e0 : e1) >= 2 * e + C.gyroFit) this._gyro', 'if (true) this._gyro', 'the rotation rate taken on trust') };
  var ahead = { app: patched(src.app, '    ahead: 0,', '    ahead: 1000 / 60,', 'the lean carried a frame ahead'), motion: src.motion };

  /* ---- A ---- */
  var a0 = stepResponse(src, 0), a80 = stepResponse(src, 80), a250 = stepResponse(src, 250), c0 = stepResponse(eased, 0), c80 = stepResponse(eased, 80);
  report(a0.t50max <= 17 && a0.t90max <= 20 && a0.over < 0.05 && c0.t50 > 50 && c0.t90 > 180,
    'A: turned 20 degrees at once (the phone\'s own turn counted), the lean is half way within a reading and nine tenths within 20 ms; eased only (control), after 69 and 230 ms',
    'half way ' + f1(a0.t50) + ' ms (worst ' + f1(a0.t50max) + '), nine tenths ' + f1(a0.t90) + ' (worst ' + f1(a0.t90max) + '), past it by ' + f2(a0.over) + ' deg; control ' + f1(c0.t50) + ' and ' + f1(c0.t90) + ' ms');
  report(a80.t50max <= 12 && a80.t90max <= 8 && a80.over <= 1.2 && a250.t50max <= 5 && a250.t90max <= 5 && a250.over <= 0.1 && c80.t50 > 50 && c80.t90 > 150,
    'A: turned 20 degrees in 80 ms and in 250 ms, as a wrist does: half way and nine tenths within 12 and 8 ms of the phone (5 and 5), past the end by 1.2 degrees at most for the first and not at all for the second; eased only (control), 72 and 212 ms late',
    '80 ms: ' + f1(a80.t50) + ' and ' + f1(a80.t90) + ' ms (worst ' + f1(a80.t50max) + ', ' + f1(a80.t90max) + '), past by ' + f2(a80.over) + ' deg; 250 ms: ' + f1(a250.t50) + ' and ' + f1(a250.t90) + ' ms, past by ' + f2(a250.over) +
    '; control ' + f1(c80.t50) + ' and ' + f1(c80.t90) + ' ms');
  var o80 = stepResponse(onward, 80);
  report(o80.over > 2 * a80.over + 0.5,
    '... and a copy of motion.js that carries a slowing phone on as fast as it was, not as one coming to a stop, takes the lean well past the end of the 80 ms turn (control)',
    'past by ' + f2(o80.over) + ' deg, where it is ' + f2(a80.over));

  /* ---- B ---- */
  var rates = [5, 10, 20, 45, 90, 360], rs = rates.map(function (d) { return ramp(src, d); }), cs = [45, 90, 360].map(function (d) { return ramp(eased, d); });
  var fast = rs.slice(3), slow = rs.slice(0, 3);
  report(fast.every(function (r) { return r.msMax <= 3 && r.ripple <= 0.02; }) && slow.every(function (r) { return Math.abs(r.deg) <= 0.5; }) && Math.abs(slow[2].ms) <= 8 &&
    cs.every(function (r) { return r.ms > 70; }),
    'B: turning steadily at 45, 90 and 360 degrees a second the lean is within 3 ms of the phone at the frame\'s own time, and even to 0.02 degrees; at 5, 10 and 20, where a turn is not yet told from a tremor, within half a degree (at 20, 8 ms); eased only (control), 85 to 100 ms behind',
    rates.map(function (d, i) { return d + ': ' + f1(rs[i].ms) + ' ms (' + f2(rs[i].deg) + ' deg, uneven ' + f3(rs[i].ripple) + ')'; }).join('; ') + '; control ' + cs.map(function (r) { return f1(r.ms) + ' ms (' + f2(r.deg) + ' deg)'; }).join(', '));
  report(fast.every(function (r, i) { return r.start <= [45, 90, 360][i] * 0.0245 + 0.05 && r.over <= [45, 90, 360][i] * 0.012; }),
    'B: ... at a turn\'s start, which no reading has shown yet, it is behind by what the phone turns in a reading and the wait for a frame at most (24 ms), and a turn stopped dead leaves it past the stop by under 12 ms of turning, for a reading',
    [45, 90, 360].map(function (d, i) { return d + ': ' + f2(fast[i].start) + ' deg at the start, ' + f2(fast[i].over) + ' past a dead stop'; }).join('; '));
  var rk = rock(src, 30), ru = rock(src, 0), ck = rock(eased, 30), cz = rock(stuckZone, 0);
  report(rk.msMax <= 4 && rk.rms <= 0.6 && ru.msMax <= 4 && ru.rms <= 0.6 && ck.ms > 55 && ck.rms > 5 && cz.rms > ru.rms + 0.1,
    'B: rocked 15 degrees to either side twice a second, leaned and through the upright: within 4 ms and 0.6 degrees rms of the phone; eased only (control) 73 ms and 8 degrees; and with a zone about the upright that never goes (control) off by more through the upright',
    'leaned ' + f1(rk.ms) + ' ms, ' + f2(rk.rms) + ' deg rms (' + f2(rk.peak) + ' at most); through the upright ' + f1(ru.ms) + ' ms, ' + f2(ru.rms) + ' (' + f2(ru.peak) + '); eased only ' + f1(ck.ms) + ' ms, ' + f2(ck.rms) + '; the zone kept ' + f2(cz.rms) + ' deg rms');
  // the rotation rate: in use on an iPhone's readings and on W3C's; one that agrees with nothing changes nothing; taken on trust it would
  var gi = ramp(src, 90), gs = ramp(src, 90, null, { conv: 'spec', order: 'mo' }), none = ramp(src, 90, null, { rate: null });
  var junk = { rate: function (t) { return 2.5 * Math.sin(40 * t); } }, gj = ramp(src, 90, null, junk), gt = ramp(trusting, 90, null, junk);
  var ah = ramp(ahead, 90), ahNone = ramp(ahead, 90, null, { rate: null });
  report(gi.gyro.every(function (g) { return g === 2; }) && gs.gyro.every(function (g) { return g === 1; }) && gs.msMax <= 3 && none.msMax <= 3 && none.gyro.every(function (g) { return g === 0; }) &&
    gj.gyro.every(function (g) { return g === 0; }) && gj.msMax <= 3 && gj.ripple <= 0.05 && (gt.ripple > 0.3 || gt.msMax > 6),
    'B: the rotation rate is taken into use as an iPhone reports it and as W3C has it; with none, or one that says something else than the heading (never used), the heading\'s own rate does as well; a copy of motion.js that takes it on trust (control) is thrown by it',
    'iPhone: reading ' + gi.gyro[0] + ', ' + f1(gi.ms) + ' ms; W3C: reading ' + gs.gyro[0] + ', ' + f1(gs.ms) + ' ms; none: ' + f1(none.ms) + ' ms; another rate: reading ' + gj.gyro[0] + ', ' + f1(gj.ms) + ' ms, uneven ' + f3(gj.ripple) +
    ' deg; taken on trust: ' + f1(gt.ms) + ' ms, uneven ' + f3(gt.ripple) + ' deg');
  report(ah.ms < -14 && ah.ms > -19 && ah.ripple <= 0.02 && Math.abs(ahNone.ms) <= 3,
    'B: LEAN.ahead, were it set to a frame (a copy of app.js): the lean a frame ahead of a steadily turning phone, as even; and no further than now on the heading\'s rate alone',
    'ahead by ' + f1(-ah.ms) + ' ms, uneven ' + f3(ah.ripple) + ' deg; with no rotation rate ' + f1(-ahNone.ms) + ' ms');

  /* ---- C ---- */
  var j = jolt(src), jc = jolt(behind), jr = jolt(src, { real: false });
  report(j.frame <= 13 && j.frameMax <= 19 && j.stepMax <= 8.5 && j.same && jr.frame === j.frame && jc.frame > 25 && jc.frameMax > 33,
    'C: a jolt of the phone is handed to the sand (real.feel and sim.setMotion in the same step; the classic sand\'s setMotion alike) 12 ms after the reading that carries it, 19 at most: the wait for the frame; read 17 ms behind (control) 29 ms, 35 at most',
    f1(j.frame) + ' ms (worst ' + f1(j.frameMax) + '), by the step\'s own time ' + f1(j.step) + ' (worst ' + f1(j.stepMax) + '); control ' + f1(jc.frame) + ' (worst ' + f1(jc.frameMax) + ')');

  /* ---- D ---- */
  var up = still(src, 0, 0, 0), l10 = still(src, 10, 0, 0), ny = still(src, 10, 0.02, 0.15), bd = still(src, 2.5, 0.02, 0.15), big = still(src, 10, 0, 0.3);
  var e10 = still(eased, 10, 0, 0), eny = still(eased, 10, 0.02, 0.15), ebd = still(eased, 2.5, 0.02, 0.15), ebig = still(eased, 10, 0, 0.3), tny = still(tremble, 10, 0.02, 0.15);
  report(up.zero && up.wakes === 0,
    'D: the replay streams\' phone at rest (1 degree from straight, swaying) leaves the lean at exactly 0 and never wakes the sand', up.zero ? up.wakes + ' wakes' : f1(up.all) + ' mdeg rms');
  report(l10.rms <= 1.05 * e10.rms + 0.1 && ny.rms <= 1.05 * eny.rms && ny.step <= 1.05 * eny.step && bd.rms <= 1.05 * ebd.rms && big.rms <= 1.15 * ebig.rms && tny.rms > 2 * ny.rms,
    'D: held still and leaned 10 degrees, with 0.02 degrees of noise and a tremor of 0.15 degrees, the lean jitters no more than the heading eased alone does (control: the old lean), and with a tremor of 0.3 degrees within 15 % of it; a copy that takes every tremor for a turn (control) jitters more than twice as much',
    'at rest ' + f1(l10.rms) + ' mdeg rms (eased alone ' + f1(e10.rms) + '); noise and tremor ' + f1(ny.rms) + ' rms, ' + f1(ny.step) + ' from frame to frame (' + f1(eny.rms) + ', ' + f1(eny.step) + '); leaned 2.5 degrees ' + f1(bd.rms) + ' (' + f1(ebd.rms) +
    '); a tremor of 0.3 degrees ' + f1(big.rms) + ' (' + f1(ebig.rms) + '); every tremor a turn: ' + f1(tny.rms));

  /* ---- E: the finger, measured and held where it is ---- */
  var d3 = drag(src, 300), d10 = drag(src, 1000), cf = carry(src, 190, 350), csl = carry(src, 120, 800), rf = restingFinger(src);
  report(d3.ms > 0 && d3.msMax <= 65 && d10.ms > 0 && d10.msMax <= 60 && d3.over <= 0.5 && d10.over <= 0.5 && cf.off <= 60 && cf.over <= 0.5 && csl.off <= 18 && cf.lag <= 60 && cf.peak <= 1.4 * cf.truePeak && rf.peak <= 0.01,
    'E: carried by the waist, the glass follows the finger on its spring, as it has: behind it by 54 ms at 300 px/s (16 px) and 49 ms at 1000, never past where the finger stops, 56 px from it at most in a carry of 190 px in 350 ms, the sand pushed 53 ms after the finger\'s own acceleration and a third above its peak at most (no more than this is asked)',
    '300: ' + f1(d3.px) + ' px (' + f1(d3.ms) + ' ms, worst ' + f1(d3.msMax) + '); 1000: ' + f1(d10.px) + ' px (' + f1(d10.ms) + ' ms); the carry: ' + f1(cf.off) + ' px from the finger at most, past its stop ' + f1(cf.over) + ', the sand pushed ' + f1(cf.lag) +
    ' ms late, ' + f3(cf.peak) + ' g at most (the finger\'s ' + f3(cf.truePeak) + '); 120 px in 800 ms: ' + f1(csl.off) + ' px, ' + f3(csl.peak) + ' g (' + f3(csl.truePeak) + '); a finger at rest, trembling: ' + f3(rf.peak) + ' g');
  var tf = turnByFinger(src, 180), tt = turnTo(src, 300), fk = flick(src, R.EVENT_MS, 0), ng = nudge(src, 3.5, R.EVENT_MS, 0);
  report(tf.ms > 0 && tf.msMax <= 72 && tf.over <= 0.05 && tt.off <= 36 && tt.over <= 0.05 && fk.free && fk.outLo > 0.9 && fk.outHi < 1.1 && ng.turns === 0 && ng.most <= 3.6,
    'E: turned by a bulb, likewise: 63 ms behind a finger turning it at 180 degrees a second, 34 degrees from it at most turned 90 degrees in 300 ms, never past its stop; flicked at 4 rad/s it is let go at the finger\'s pace and spins on; a nudge of 3.5 degrees is no turn',
    f1(tf.ms) + ' ms (worst ' + f1(tf.msMax) + '); 90 degrees: ' + f2(tt.off) + ' deg from the finger at most, ' + f2(tt.over) + ' past its stop; the flick let go at ' + f2(fk.outLo) + ' to ' + f2(fk.outHi) + ' of the finger\'s pace; the nudge ' + f2(ng.most) + ' deg at most, ' + ng.turns + ' turns');

  /* ---- E: the glass as it is drawn ---- */
  var undrawn = { app: patched(src.app, 'var mode = reduceMotion || catching ? 0 : (held ? 1 : (rot === \'held\' ? 2 : 0));', 'var mode = 0;', 'the glass drawn where it is'), motion: src.motion };
  var unbounded = { app: patched(src.app, 'if (lt > SHOW.turn) lt = SHOW.turn; else if (lt < -SHOW.turn) lt = -SHOW.turn;', '', 'the turn drawn as far ahead as the finger is'), motion: src.motion };
  var snapped = { app: patched(src.app, 'show.rx = show.ox - lx; show.ry = show.oy - ly; show.rt = show.ot - lt;', 'show.rx = show.ry = show.rt = 0;', 'the drawn glass let go with a step'), motion: src.motion };
  var fedBack = { app: patched(src.app, '    show.ot = lt + show.rt; show.th = sim.angle + show.ot;', '    show.ot = lt + show.rt; show.th = sim.angle + show.ot; if (mode === 1) body.px = show.px;', 'the drawn glass taken for the glass'), motion: src.motion };
  var dd3 = drawnDrag(src, 300), dd10 = drawnDrag(src, 1000), dc = drawnCarry(src, 190, 350), dcs = drawnCarry(src, 120, 800), ud3 = drawnDrag(undrawn, 300), udc = drawnCarry(undrawn, 190, 350);
  report(Math.abs(dd3.px) <= 1 && dd3.worst <= 2 && Math.abs(dd10.px) <= 3 && dd10.worst <= 9 && dc.off <= 9 && dc.over <= 2 && dcs.off <= 2 && dcs.over <= 1 && dd3.over <= 300 / 60 * 1.1 && dd10.over <= 1000 / 60 * 1.1 &&
    dc.rest === 0 && ud3.px > 14 && udc.off > 50,
    'E: the glass is DRAWN where the finger is: carried at 300 px/s within 1 px of it at the frame\'s own time, at 1000 px/s within 3 (9 at the worst), in a carry of 190 px in 350 ms never more than 9 px from it and 2 past its stop (120 px in 800 ms: 2 and 1), and a finger stopped dead leaves it past the stop by one event\'s travel at most, for a moment; drawn where the glass is (control) it is 16 px and 56 px behind',
    '300: ' + f2(dd3.px) + ' px (' + f1(dd3.ms) + ' ms; ' + f1(dd3.worst) + ' at the worst), drawn ' + f1(dd3.lead) + ' px ahead of the glass, past a dead stop ' + f1(dd3.over) + ' px; 1000: ' + f2(dd10.px) + ' px (' + f1(dd10.ms) + ' ms; ' + f1(dd10.worst) +
    '), ' + f1(dd10.lead) + ' ahead, past a dead stop ' + f1(dd10.over) + '; the carry: ' + f1(dc.off) + ' px from the finger at most, ' + f1(dc.over) + ' past its stop, ' + f1(dc.lead) + ' ahead of the glass at most; slow: ' + f1(dcs.off) + ' and ' + f1(dcs.over) +
    '; control ' + f1(ud3.px) + ' px and ' + f1(udc.off) + ' px');
  var dt180 = drawnTurn(src, 180), dt45 = drawnTurn(src, 45), dt720 = drawnTurn(src, 720), ut180 = drawnTurn(undrawn, 180), ub720 = drawnTurn(unbounded, 720), LEADMAX = 0.21 * DEG;
  report(Math.abs(dt180.ms) <= 3 && dt180.past <= 180 / 60 * 1.1 && dt180.lead <= LEADMAX + 0.01 && Math.abs(dt45.ms) <= 3 && dt45.past <= 45 / 60 * 1.1 && dt45.lead <= 4 && dt720.lead <= LEADMAX + 0.01 && dt720.past <= 720 / 60 * 1.1 && dt720.ms > 30 &&
    dt180.rest < 0.2 && dt720.rest < 0.2 && ut180.ms > 50 && ub720.lead > 30,           // (at rest: where the finger is, to the third of a pixel it is read to)
    'E: ... and turned where the finger turns it: at 45 and at 180 degrees a second within 3 ms of the finger, never past it but by one event\'s turn at a dead stop, and drawn ahead of the glass itself, whose sand it shows, by 12 degrees at most: the whole of the finger\'s lead at 45 and at 180 (3 and 11.8 degrees), 12 of its 47 degrees at 720, where it is 45 ms behind the finger; drawn where the glass is (control) 63 ms behind, and with no bound (control) 47 degrees ahead',
    '45: ' + f1(dt45.ms) + ' ms behind the finger, ' + f2(dt45.past) + ' deg past it at most, ' + f2(dt45.mid) + ' deg ahead of the glass (' + f2(dt45.lead) + ' at most); 180: ' + f1(dt180.ms) + ' ms, ' + f2(dt180.past) + ' past, ' + f2(dt180.mid) +
    ' ahead (' + f2(dt180.lead) + '); 720: ' + f1(dt720.ms) + ' ms, ' + f2(dt720.past) + ' past, ' + f2(dt720.mid) + ' ahead (' + f2(dt720.lead) + '); control ' + f1(ut180.ms) + ' ms; no bound ' + f2(ub720.lead) + ' deg');
  var rj = { thrown: rejoin(src, 'throw'), caught: rejoin(src, 'catch'), flicked: rejoin(src, 'flick') }, rsn = rejoin(snapped, 'throw'), rsf = rejoin(snapped, 'flick');
  // (made up from a standing start, critically damped over SHOW.tau: at most 1 / e of it in tau, 0.11 of it in a frame)
  var smooth = Object.keys(rj).every(function (k) { var r = rj[k]; return r.ahead > 0 && r.step <= 0.125 && r.grew === 0 && r.left === 0 && r.first >= 0.6 && r.first <= 1.05; });
  report(smooth && rj.thrown.ends.concat(rj.flicked.ends).every(function (e) { return e === '|'; }) && rsn.step > 0.9 && rsf.step > 0.9 && rsf.first < 0.5,
    'E: let go while it is carried or turned (thrown, flicked, or caught again in the air) the drawn glass rejoins the glass with no step: what it is drawn ahead by is never more, changes by an eighth of itself a frame at most, and is gone to the last digit (at home the page\'s transforms are empty again); its first step after the letting go is 0.6 to 1 of its last one before, never back; let go with a step (control) it loses all of it in one frame',
    Object.keys(rj).map(function (k) { var r = rj[k]; return k + ': ' + (k === 'flicked' ? f2(r.ahead * DEG) + ' deg' : f1(r.ahead) + ' px') + ' ahead as it was let go, ' + f3(r.step) + ' of it a frame at most, first step ' + f2(r.first) + ' of the last'; }).join('; ') +
    '; control: ' + f2(rsn.step) + ' of it in one frame (thrown), the flick\'s first step ' + f2(rsf.first) + ' of its last');
  var trace = bodyTrace(src), plain = bodyTrace(undrawn), leak = bodyTrace(fedBack), calm = rejoin(src, 'throw', { reduced: true }), calmDrag = drawnDrag(src, 300, { reduced: true });
  report(trace === plain && trace !== leak && trace.length > 100000 && Math.abs(calmDrag.lead) < 0.006 && calm.most === 0,
    'E: the glass itself is what it was: carried, thrown, caught and flicked, its place, speed and turn at every step and all the sand is handed (real.feel, setMotion, setCarry, the lean) are the same to the last digit as with the glass drawn where it is; a copy in which the drawn place is taken for the glass\'s (control) differs; and with Reduce Motion nothing is drawn ahead',
    trace.split('\n').length + ' steps the same; the control differs from step ' + (function () { var a = trace.split('\n'), b = leak.split('\n'), i = 0; while (i < a.length && a[i] === b[i]) i++; return i; })() + '; Reduce Motion: drawn ' + f2(calmDrag.lead) + ' px ahead');

  /* ---- F ---- */
  var li = leanIn(src), lh = leanIn(hardZone);
  report(li.standing && li.at1 === 0 && li.at17 < 0.05 && li.at3 > 1.0 && li.at3 < 2.0 && Math.abs(li.at52 - 5.1) < 0.35 && Math.abs(li.at8 - 7.8) < 0.3 && li.jump <= 0.09 && li.back <= 0.01 && Math.abs(li.end - 10) < 0.01 &&
    lh.jump > 1,
    'F: leaving the upright at 5 degrees a second the lean comes in from nothing: none to 1.7 degrees, then 1.5 times as fast as the phone (0.0625 degrees a step), caught up by 5.2 degrees, with no step and never back; a copy that leaves the zone with a step (control) steps by more than a degree',
    'lean ' + f2(li.at1) + ' at 1 deg, ' + f2(li.at17) + ' at 1.7, ' + f2(li.at3) + ' at 3, ' + f2(li.at4) + ' at 4, ' + f2(li.at52) + ' at 5.4, ' + f2(li.at8) + ' at 8, ' + f2(li.end) + ' at the end; largest step ' + f3(li.jump) + ' deg; control ' + f3(lh.jump));
  var ov = turnOver(src), fl = flat(src), off = switchedOff(src);
  report(ov.held >= 200 && ov.held <= 217 && Math.abs(ov.base - Math.PI) < 1e-9 && Math.abs(ov.tilt) < 1 && ov.swaps === 1 && ov.glitchSwaps === 0,
    'F: turned over, the glass swaps once its lean has been past 100 degrees for 200 ms, and then stands upright the other way up; a heading at 180 degrees for 120 ms swaps nothing',
    'swapped ' + f1(ov.held) + ' ms after the lean passed 100 degrees, lean ' + f2(ov.tilt) + ' deg after; the glitch swapped ' + ov.glitchSwaps);
  report(Math.abs(fl.held - 20) < 0.05 && fl.isFlat && fl.flat === 0 && Math.abs(fl.again - 20) < 0.05 && fl.jump <= 2.5 && off.t50 > 120 && off.t90 > 400 && Math.abs(off.end) < 0.01,
    'F: laid flat the glass stands, and picked up it leans again, eased in both ways (2.5 degrees a step at most); Real motion switched off while it leans 30 degrees, it comes upright over a quarter of a second, as it did',
    'lean ' + f2(fl.held) + ' held, ' + f2(fl.flat) + ' flat, ' + f2(fl.again) + ' picked up, largest step ' + f2(fl.jump) + ' deg; switched off: half way after ' + f1(off.t50) + ' ms, nine tenths after ' + f1(off.t90));
  var rr = stepResponse(src, 250, { reduced: true }), rramp = ramp(src, 90, { reduced: true }), rj = jolt(src, { reduced: true });
  report(rr.t50 > 60 && rr.t90 > 150 && rramp.ms > 85 && rramp.ms < 105 && Math.abs(rj.full - 0.5 * j.full) < 1e-9,
    'F: with Reduce Motion the lean is eased as it always was (100 ms behind a turning phone), and a jolt is felt at half its size', 'turned 20 degrees in 250 ms: half way ' + f1(rr.t50) + ' ms after the phone, nine tenths ' + f1(rr.t90) +
    '; at 90 degrees a second ' + f1(rramp.ms) + ' ms behind; a jolt of 1 g felt as ' + f2(rj.full) + ' g (' + f2(j.full) + ' without)');
  // frame()'s own order of the calls, and a copy with two of them the other way round
  var WANT = 'handlePour stepGravity stepBody stepLean composeField sim.step real.submit applyBody', order = R.frameOrder(src.app).join(' ');
  var swappedOrder = R.frameOrder(patched(src.app, '        stepLean(left);\n        composeField(tS);\n', '        composeField(tS);\n        stepLean(left);\n', 'the field composed before the lean')).join(' ');
  report(order === WANT && swappedOrder !== WANT,
    'F: app.js frame() calls the path in the order this suite plays it (the heading and the frame\'s leans, then for each step the glass as a body, its lean, the field, the step; then the glass as it is drawn); a copy that composes the field before the lean (control) is told apart', order);

  /* ---- G ---- */
  var STATES = [
    ['in the hand', function (t, q) { Streams.sample('still', t, q); }, 10],
    ['in the hand, leaned 10 degrees', restingPhone(10, 0, 0), 10],
    ['leaned 3 degrees', restingPhone(3, 0, 0), 10],
    ['on a palm (35 degrees from flat)', restingPhone(10, 0, 0, 0, 35), 10],
    ['laid on a table', function (t, q) { Streams.sample('setDownFlat', t + 2, q); }, 8]
  ];
  var quiet = STATES.map(function (c) { return rest(src, c[1], c[2]); });
  function told(r) { return f3(r.lean) + ' deg in 50 ms, ' + f3(r.w) + ' rad/s, ' + f2(r.al) + ' rad/s2, ' + f3(r.felt) + ' g'; }
  var mostLean = max(quiet.map(function (r) { return r.lean; })), mostW = max(quiet.map(function (r) { return r.w; })), mostAl = max(quiet.map(function (r) { return r.al; })), mostFelt = max(quiet.map(function (r) { return r.felt; }));
  report(mostLean <= ENGINE.LEAN / 2 && mostW <= ENGINE.W / 10 && mostAl <= ENGINE.ALPHA / 10 && mostFelt === 0 && quiet[0].lean === 0 && quiet[4].lean === 0 && quiet[4].flat,
    'G: the replay streams\' phone at rest (in the hand, leaned 10 and 3 degrees, on a palm, laid on a table) tells Real sand nothing that wakes it: the lean changes by under half of 0.15 degrees in any 50 ms (not at all standing straight or lying flat), the turn rate and its change stay under a tenth of 0.5 rad/s and 5 rad/s2, and nothing is felt',
    STATES.map(function (c, i) { return c[0] + ': ' + told(quiet[i]); }).join('; ') + '; at most ' + f3(mostLean) + ' deg (' + f1(ENGINE.LEAN / mostLean) + ' times under), ' + f3(mostW) + ' rad/s (' + Math.round(ENGINE.W / mostW) +
    ' times), ' + f2(mostAl) + ' rad/s2 (' + Math.round(ENGINE.ALPHA / mostAl) + ' times)');
  var asEver = { app: patched(src.app, '    tauStill: 200,', '    tauStill: 100,', 'the heading eased over 100 ms however near it is'), motion: src.motion };
  var ty = rest(src, restingPhone(10, 0.02, 0.15), 10), tb = rest(src, restingPhone(3, 0.02, 0.15), 10), t3 = rest(src, restingPhone(10, 0, 0.3), 10), ey = rest(asEver, restingPhone(10, 0.02, 0.15), 10),
      eb = rest(asEver, restingPhone(3, 0.02, 0.15), 10), cy = rest(tremble, restingPhone(10, 0.02, 0.15), 10), gh = rest(src, function (t, q) { Streams.sample('gentle', t, q); }, 12);
  report(ty.lean <= ENGINE.LEAN / 2.5 && tb.lean <= ENGINE.LEAN / 1.8 && ty.w <= ENGINE.W / 5 && ty.al <= ENGINE.ALPHA / 2.5 && t3.lean <= ENGINE.LEAN / 1.4 && t3.al <= ENGINE.ALPHA / 1.5 && ey.lean > ENGINE.LEAN / 2.5 && eb.lean > ENGINE.LEAN / 1.8 &&
    cy.lean > ENGINE.LEAN && gh.lean > 3 * ENGINE.LEAN && gh.felt > ENGINE.FELT,
    'G: ... nor with 0.02 degrees of noise and a hand\'s tremor of 0.15 degrees at 9.3 Hz on it (the lean under 0.15 degrees in 50 ms by 2.5 times, 1.8 in the lean-in band; the turn rate by 5, its change by 2.5), nor with a tremor of 0.3 degrees (by 1.4 and 1.5); eased over 100 ms however near the heading is (control: as the lean was at rest) it has less room, and taking every tremor for a turn (control) passes it; and a phone gently handled does wake it, by its lean and by what is felt',
    'noise and tremor: ' + told(ty) + ' (' + f1(ENGINE.LEAN / ty.lean) + ' times under; eased as ever: ' + f3(ey.lean) + ' deg); leaned 3 degrees: ' + f3(tb.lean) + ' deg (' + f3(eb.lean) + '); a tremor of 0.3 degrees: ' + f3(t3.lean) + ' deg, ' + f2(t3.al) +
    ' rad/s2; every tremor a turn: ' + f3(cy.lean) + ' deg; gently handled: ' + told(gh));
  var unwokenCopy = { app: patched(src.app, 'if (moved) { sim.tilt = t; sim.wakeAll(); }', 'if (moved) sim.tilt = t;', 'the sand not woken as its lean changes'), motion: src.motion };
  var lateCopy = { app: patched(src.app, 'var m = Math.round(dtMs / STEP_MS), i, t;', 'var m = Math.round(dtMs / STEP_MS), i, t; now += 8;', 'the lean taken past the frame\'s time'), motion: src.motion };
  var runs = [ty, gh, quiet[1], quiet[4]], uw = rest(unwokenCopy, function (t, q) { Streams.sample('gentle', t, q); }, 12), lc = rest(lateCopy, restingPhone(10, 0.02, 0.15), 10), ac = rest(ahead, function (t, q) { Streams.sample('gentle', t, q); }, 12);
  report(runs.every(function (r) { return r.unwoken === 0 && r.stale === 0 && r.late <= 1e-9; }) && gh.changed > 500 && uw.unwoken > 500 && lc.late > 7 && ac.late > 16,
    'G: the sand is woken in every frame in which its lean changes, with that frame\'s own lean as its tilt, and no step is stamped, and nothing of the motion asked for, past the frame\'s own time; copies that do not wake it, that take the lean 8 ms past the frame, or that carry it a frame ahead (LEAN.ahead; controls) are told apart',
    'gently handled: ' + gh.changed + ' frames with a changed lean, ' + gh.unwoken + ' unwoken, ' + gh.stale + ' woken with another lean, asked ' + f1(-gh.late) + ' ms before the frame\'s time at the latest; controls: ' + uw.unwoken +
    ' unwoken, ' + f1(lc.late) + ' ms and ' + f1(ac.late) + ' ms past it');

  console.log('motion-latency: ' + (failures ? failures + ' of ' + cases + ' case(s) FAILED' : 'all ' + cases + ' cases passed') + ' (' + ((Date.now() - t0) / 1000).toFixed(0) + ' s)');
  return failures === 0;
}

if (require.main === module) {
  var argv = process.argv.slice(2), src = { app: paths.piece(paths.script('app.js')), motion: paths.piece(paths.script('motion.js')) };
  if (argv.indexOf('--app') >= 0) src.app = fs.readFileSync(argv[argv.indexOf('--app') + 1], 'utf8');
  if (argv.indexOf('--motion') >= 0) src.motion = fs.readFileSync(argv[argv.indexOf('--motion') + 1], 'utf8');
  if (argv.indexOf('--measure') >= 0) {
    console.log(table(measure(src)).join('\n'));
    if (argv.indexOf('--reduced') >= 0) console.log('\nReduce Motion:\n' + table(measure(src, { reduced: true })).join('\n'));
    process.exit(0);
  }
  process.exit(suite(src) ? 0 : 1);
}

module.exports = { measure: measure, table: table, rest: rest, restingPhone: restingPhone };
