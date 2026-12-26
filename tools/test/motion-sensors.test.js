/*
 * audio-motion acceptance 1–4: motion.js against a rigid-body forward model.
 *
 * motion.js runs in a vm context with a fake window and document. A phone,
 * held as a person would hold it for each screen angle, is shaken with the
 * hand profiles of tools/test/lib/profiles.js; each reading is turned into
 * the DeviceMotionEvent and DeviceOrientationEvent that phone would send, in
 * each browser's sign convention, and m.sample() is read at the app's
 * 120 Hz steps. Checks:
 *
 *   1. sign and units learnt; felt acceleration matches the truth in
 *      direction and size; dead zone; clamp
 *   2. heading equals today's onOrient; flat, with its hysteresis and its
 *      hold (a phone lying flat or nearly turns nothing; it is picked up only
 *      once held clear of flat for 150 ms; tipped to a side as tipped back);
 *      twist and flat-spin rates; the turn between two headings (turning):
 *      how far the phone has turned, the heading carried on by its rate, the
 *      rotation rate taken into use only where it is seen to agree
 *   3. arming: hard shakes arm, everyday motion never does
 *   4. staleness, readings ignored while hidden, the fade-in after reset()
 *
 *   node tools/test/motion-sensors.test.js        exits 0 when every case passes
 */
'use strict';
var vm = require('vm');
var Profiles = require('./lib/profiles.js');

var paths = require('./lib/paths.js');
var SRC = paths.piece(paths.script('motion.js'));
var G0 = 9.80665, RAD = Math.PI / 180, TAU = Math.PI * 2;
var ANDROID_UA = 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/153.0 Mobile Safari/537.36';

var failures = 0, cases = 0;
function report(ok, name, detail) {
  cases++;
  if (!ok) failures++;
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? '  ' + detail : ''));
}

/* ---- a fake browser around motion.js -------------------------------------- */
function makeEnv(opts) {
  opts = opts || {};
  var env = { t: 0, hidden: false, angle: 0, winOrientation: undefined, listeners: {}, docListeners: {} };
  function add(map) {
    return function (type, fn) { (map[type] = map[type] || []).push(fn); };
  }
  function remove(map) {
    return function (type, fn) {
      var a = map[type] || [], i = a.indexOf(fn);
      if (i >= 0) a.splice(i, 1);
    };
  }
  var doc = {
    addEventListener: add(env.docListeners),
    removeEventListener: remove(env.docListeners)
  };
  Object.defineProperty(doc, 'hidden', { get: function () { return env.hidden; } });
  var win = {
    addEventListener: add(env.listeners),
    removeEventListener: remove(env.listeners),
    performance: { now: function () { return env.t; } },
    navigator: { userAgent: opts.ua || ANDROID_UA, platform: 'Linux armv8l', maxTouchPoints: 5 },
    screen: { orientation: {} },
    document: doc,
    DeviceMotionEvent: function () {},
    DeviceOrientationEvent: function () {},
    console: console
  };
  Object.defineProperty(win.screen.orientation, 'angle', { get: function () { return env.angle; } });
  Object.defineProperty(win, 'orientation', { get: function () { return env.winOrientation; } });
  win.window = win;
  vm.createContext(win);
  vm.runInContext(SRC, win, { filename: 'motion.js' });
  env.win = win;
  env.M = win.HourglassMotion;
  env.fire = function (type, ev) {
    ev.type = type;
    if (ev.timeStamp === undefined) ev.timeStamp = env.t;
    var a = (env.listeners[type] || []).slice();
    for (var i = 0; i < a.length; i++) a[i](ev);
  };
  env.setHidden = function (h) {
    env.hidden = h;
    var a = (env.docListeners.visibilitychange || []).slice();
    for (var i = 0; i < a.length; i++) a[i]({ type: 'visibilitychange' });
  };
  return env;
}

/* ---- deterministic noise ---------------------------------------------------- */
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    var t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function gauss(r) { return (r() + r() + r() + r() - 2) * 1.732; }

/*
 * How a person holds the phone for each screen angle so the page is upright,
 * leaning back 15°: (beta, gamma) of deviceorientation.
 */
var HOLD = {
  '0': { beta: 75, gamma: 4 },
  '90': { beta: 3, gamma: -75 },
  '-90': { beta: -3, gamma: 75 },
  '180': { beta: -75, gamma: -4 }
};

/**
 * Run one scenario. sched(t) → {f: felt page-frame g (x, y, z, w), quiet}
 * for t in s. Events at 60 Hz, samples at 120 Hz. Returns the sample log.
 */
function run(env, m, opts) {
  var dur = opts.dur, conv = opts.conv, o = opts.o, hold = opts.hold || HOLD[String(o)];
  var noise = opts.noise === undefined ? 0.004 : opts.noise;
  var rnd = mulberry32(opts.seed || 7);
  var EV = 1000 / 60, ST = 1000 / 120;
  var log = [], nextEv = 0, f = { x: 0, y: 0, z: 0, w: 0 }, out = {};
  var lockAt = -1, signAt = -1;
  for (var step = 0; step * ST <= dur * 1000; step++) {
    var ts = step * ST;
    while (nextEv <= ts + 1e-9) {
      var te = nextEv + (opts.jitter ? (rnd() - 0.5) * 2 : 0);
      env.t = te;
      opts.felt(te / 1000, f);
      var fe = { x: f.x + noise * gauss(rnd), y: f.y + noise * gauss(rnd), z: (f.z || 0) + noise * gauss(rnd), w: f.w || 0 };
      var ev = Profiles.deviceEvent(fe, { conv: conv === 'spec-noorient' ? 'spec' : conv, o: o, beta: hold.beta, gamma: hold.gamma, noAccel: opts.noAccel });
      if (opts.rotationRate) ev.rotationRate = opts.rotationRate(te / 1000);
      if (conv !== 'spec-noorient' && !opts.noOrient) {
        var oe = opts.orient ? opts.orient(te / 1000) : Profiles.orientationEvent(hold);
        oe.timeStamp = te;
        env.fire('deviceorientation', oe);
      }
      ev.timeStamp = te;
      env.fire('devicemotion', ev);
      if (lockAt < 0 && m.locked) lockAt = te;
      if (signAt < 0 && m.sign) signAt = te;
      nextEv += EV;
    }
    env.t = ts;
    m.sample(ts, out);
    log.push({ t: ts / 1000, x: out.x, y: out.y, z: out.z, w: out.w, wf: out.wf, rms: out.rms, armed: out.armed, live: out.live });
  }
  return { log: log, lockAt: lockAt, signAt: signAt };
}

/**
 * Best normalised cross-correlation of (x, y) with the truth delayed 0–60 ms
 * (a step is given the reading at its own time, or the newest, 0 to 17 ms
 * old: CONFIG.latency 0; it was read 17 ms back by design). amp: RMS of the
 * output over the RMS of the truth at that lag; ampDz: the same against the
 * truth after the designed 0.06 g soft dead zone, the one deliberate change
 * of size.
 */
// How like the truth the felt acceleration must be. It was 0.99, met with 0.999 while every step
// read one reading behind, on the line between two readings. Read at its own time a step holds the
// newest reading until the next comes: 17 ms sooner, and 0.989 to 0.999 like the truth (the least
// on the hardest sideways shake, 5.5 g, whose readings are furthest apart).
var CORR = 0.985;
function compare(log, truth, t0, t1) {
  var best = { corr: -2, lag: 0, amp: 0, ampDz: 0 }, f = { x: 0, y: 0, z: 0, w: 0 };
  for (var lag = 0; lag <= 60; lag++) {
    var sxy = 0, sxx = 0, syy = 0, szz = 0;
    for (var i = 0; i < log.length; i++) {
      var s = log[i];
      if (s.t < t0 || s.t > t1) continue;
      truth(s.t - lag / 1000, f);
      sxy += s.x * f.x + s.y * f.y;
      sxx += s.x * s.x + s.y * s.y;
      syy += f.x * f.x + f.y * f.y;
      var m = Math.sqrt(f.x * f.x + f.y * f.y), d = m > 0.06 ? m - 0.06 : 0;
      szz += d * d;
    }
    var c = sxy / Math.sqrt(sxx * syy + 1e-30);
    if (c > best.corr) best = { corr: c, lag: lag, amp: Math.sqrt(sxx / (syy + 1e-30)), ampDz: Math.sqrt(sxx / (szz + 1e-30)) };
  }
  return best;
}

/* ======================================================================
 *  1. Forward model: conventions × screen angles × with/without acceleration
 * ==================================================================== */
function section1() {
  console.log('\n1. Forward model');
  var CONVS = ['spec', 'ios', 'ios-g', 'spec-noorient'];
  var ANGLES = [0, 90, -90, 180];
  var PROFILES = ['normal', 'veryVigSlow', 'lateralVV'];
  // still (calibration) → a 0.03 g wobble (dead zone) → the shake → 12 g (clamp)
  var DZ0 = 1.5, SHAKE0 = 2.6, SHAKE = 4, CLAMP0 = SHAKE0 + SHAKE + 0.5;
  CONVS.forEach(function (conv) {
    ANGLES.forEach(function (o) {
      [false, true].forEach(function (noAccel) {
        PROFILES.forEach(function (pname, pi) {
          var env = makeEnv();
          env.winOrientation = o;
          var m = new env.M({ sign: 0 });
          var signs = [];
          m.onsign = function (s) { signs.push(s); };
          m.start();
          function felt(t, f) {
            f.x = 0; f.y = 0; f.z = 0; f.w = 0;
            if (t >= DZ0 && t < DZ0 + 1) { f.x = 0.03 * Math.sin(TAU * 3 * t); f.y = 0.03 * Math.cos(TAU * 2 * t); }
            else if (t >= SHAKE0 && t < SHAKE0 + SHAKE) Profiles.sample(pname, t - SHAKE0, f);
            else if (t >= CLAMP0 && t < CLAMP0 + 0.6) { f.y = 12 * Math.sin(TAU * 3 * (t - CLAMP0)); }
          }
          var r = run(env, m, { dur: CLAMP0 + 0.8, conv: conv, o: o, noAccel: noAccel, felt: felt, seed: 11 + pi * 7 + o, jitter: true });
          var want = conv === 'ios' || conv === 'ios-g' ? -1 : 1;
          var name = conv + ' o=' + o + (noAccel ? ' no-accel' : ' accel') + ' ' + pname;
          // sign: learnt within 0.5 s of still readings, or via the prior/fallback by 1.5 s
          var signOk = m.sign === want && signs.length <= 1 && (r.lockAt >= 0 ? r.lockAt <= 500 : r.signAt <= 1500 + 17);
          var lockedNote = r.lockAt >= 0 ? 'locked ' + r.lockAt.toFixed(0) + ' ms' : 'prior at ' + r.signAt.toFixed(0) + ' ms';
          var cmp = compare(r.log, function (t, f) { felt(t, f); }, SHAKE0 + 0.4, SHAKE0 + SHAKE - 0.05);
          var deadMax = 0, clampMax = 0;
          r.log.forEach(function (s) {
            var mag = Math.sqrt(s.x * s.x + s.y * s.y);
            if (s.t >= DZ0 + 0.1 && s.t < DZ0 + 1) deadMax = Math.max(deadMax, mag);
            if (s.t >= CLAMP0 && s.t < CLAMP0 + 0.8) clampMax = Math.max(clampMax, mag);
          });
          var ok = signOk && cmp.corr > CORR && Math.abs(cmp.ampDz - 1) <= 0.05 && deadMax === 0 && clampMax <= 8 + 1e-9 && clampMax > 7.5;
          report(ok, name, 'sign ' + m.sign + ' (' + lockedNote + ')  corr ' + cmp.corr.toFixed(4) + ' at ' + cmp.lag + ' ms  amp ' +
                 cmp.ampDz.toFixed(3) + ' (raw ' + cmp.amp.toFixed(3) + ')  dead-zone max ' + deadMax.toFixed(4) + ' g  clamp max ' + clampMax.toFixed(3) + ' g');
        });
      });
    });
  });
  // the screen angle read from screen.orientation when window.orientation is absent (270 ≡ −90)
  (function () {
    var env = makeEnv();
    env.angle = 270;
    var m = new env.M({});
    m.start();
    function felt(t, f) { f.x = 0; f.y = 0; f.z = 0; f.w = 0; if (t >= 1.5) Profiles.sample('lateralVV', t - 1.5, f); }
    var r = run(env, m, { dur: 4, conv: 'ios', o: -90, felt: felt, seed: 5 });
    var cmp = compare(r.log, felt, 2.0, 3.95);
    report(cmp.corr > CORR && Math.abs(cmp.ampDz - 1) <= 0.05 && m.sign === -1, 'screen.orientation.angle 270 (no window.orientation)',
           'corr ' + cmp.corr.toFixed(4) + '  amp ' + cmp.ampDz.toFixed(3) + ' (raw ' + cmp.amp.toFixed(3) + ')  sign ' + m.sign);
  })();
  // a persisted sign is used at once; the readings still have the last word
  (function () {
    var env = makeEnv();
    var m = new env.M({ sign: 1 });
    var got = [];
    m.onsign = function (s) { got.push(s); };
    var before = m.sign;
    m.start();
    run(env, m, { dur: 1, conv: 'ios', o: 0, felt: function (t, f) { f.x = f.y = f.z = f.w = 0; } });
    report(before === 1 && m.sign === -1 && got.length === 1 && got[0] === -1, 'persisted sign used, then corrected by readings',
           'before ' + before + ', after ' + m.sign + ', onsign ' + JSON.stringify(got));
  })();
}

/* ======================================================================
 *  2. Heading and rotation
 * ==================================================================== */
function onOrientRef(beta, gamma, o, last) {         // app.js f446085, verbatim maths
  var b = beta * RAD, g = gamma * RAD, t;
  var gx = Math.cos(b) * Math.sin(g), gy = Math.sin(b);
  if (o === 90) { t = gx; gx = gy; gy = -t; }
  else if (o === -90 || o === 270) { t = gx; gx = -gy; gy = t; }
  else if (o === 180) { gx = -gx; gy = -gy; }
  if (gx * gx + gy * gy < 0.05) return last;
  return Math.atan2(gx, gy);
}

function section2() {
  console.log('\n2. Heading and rotation');
  // 50 random holds, every screen angle
  (function () {
    var env = makeEnv(), m = new env.M({}), rnd = mulberry32(99), last = NaN, worst = 0, n = 0, flat = 0;
    m.start();
    var OS = [0, 90, -90, 180, 270];
    for (var i = 0; i < 50; i++) {
      var beta = -180 + 360 * rnd(), gamma = -90 + 180 * rnd(), o = OS[(rnd() * OS.length) | 0];
      if (i % 10 === 9) { beta = 3 * (rnd() - 0.5); gamma = 3 * (rnd() - 0.5); }     // now and then lying flat
      env.t += 16.7;
      env.winOrientation = o;
      env.fire('deviceorientation', { alpha: 0, beta: beta, gamma: gamma, absolute: false });
      var ref = onOrientRef(beta, gamma, o, last);
      if (ref === last) flat++;
      last = ref;
      var err = Math.abs(m.heading - ref);
      if (!(err <= 1e-12)) worst = Infinity; else worst = Math.max(worst, err);
      n++;
    }
    report(worst <= 1e-12, 'heading equals onOrient for 50 random (beta, gamma, o)', 'worst |error| ' + worst + ' rad, ' + flat + ' flat (kept last)');
  })();
  // lying flat, or nearly (1.22.1): pitched back from upright through flat, the phone is flat below
  // 20.5 degrees from flat (flatIn) and held clear of it again only past 30 (flatOut), for 150 ms of
  // readings (flatHold); in between it stays as it came, so a phone held there does not flicker.
  // (Until 1.22.1 there was no such flag, and the app followed the heading from 12.9 degrees: 13
  // degrees back past flat turned the glass. Re-pinned with flatHold: held clear of flat counts from
  // the first 150 ms of readings there, upright at the start and 31 past flat, where one reading was
  // enough before.)
  (function () {
    var env = makeEnv(), m = new env.M({});
    m.start();
    var first = m.flat;
    function to(beta) {
      env.t += 16.7;
      env.fire('deviceorientation', { alpha: 0, beta: beta, gamma: 0.5, absolute: false });
      return m.flat;
    }
    function sweep(from, till, step) {
      var out = [], b;
      for (b = from; step < 0 ? b >= till : b <= till; b += step) out.push([b, to(b)]);
      return out;
    }
    /** `n` readings at `beta`; how long (ms from the first) until flat cleared, or -1. */
    function hold(beta, n) {
      var t0 = env.t + 16.7, at = -1;
      for (var i = 0; i < n; i++) if (!to(beta) && at < 0) at = env.t - t0;
      return at;
    }
    var bad = [];
    function want(list, flat, what) { list.forEach(function (q) { if (q[1] !== flat) bad.push(what + ' at beta ' + q[0]); }); }
    var upright = hold(90, 12);                          // picked up, upright: clear after 150 ms of readings
    var down = sweep(89, -13, -1);                       // back through flat, to 13 degrees past it
    want(down.filter(function (q) { return q[0] >= 21; }), false, 'held');
    want(down.filter(function (q) { return q[0] <= 20; }), true, 'flat');
    var past13 = { flat: m.flat, heading: m.heading };   // (the heading points at the top edge: pi)
    var band = sweep(-14, -29, -1);                      // on back to 29: still flat
    want(band, true, 'flat in the band from below');
    var clear = hold(-31, 12);                           // 31 past flat, for 200 ms: clear after 150
    var wobbleClear = [], k;
    for (k = 0; k < 40; k++) wobbleClear.push([-25 + 4 * Math.sin(k), to(-25 + 4 * Math.sin(k))]);   // 21 to 29 past flat
    want(wobbleClear, false, 'clear in the band from above');
    to(-10);                                             // laid flat again
    var wobbleFlat = [];
    for (k = 0; k < 40; k++) wobbleFlat.push([-25 + 4 * Math.sin(k), to(-25 + 4 * Math.sin(k))]);
    want(wobbleFlat, true, 'flat in the band from below');
    var restart = (m.stop(), m.start(), m.flat);
    var heldFor = function (ms) { return ms >= 150 && ms < 167; };
    report(first === true && heldFor(upright) && heldFor(clear) && past13.flat === true && Math.abs(Math.abs(past13.heading) - Math.PI) < 0.05 && bad.length === 0 && restart === true,
           'flat: below 20.5 degrees from flat (13 past it too, its heading at the top edge), clear only past 30 for 150 ms of readings (upright at the start, 31 past flat), the band between as it came, both ways (no flicker); flat until seen held',
           bad.length ? bad.slice(0, 6).join(', ') : 'before any reading ' + first + '; upright, clear after ' + upright + ' ms; 13 past flat ' + JSON.stringify(past13) +
           '; 31 past flat, clear after ' + clear + ' ms; after a restart ' + restart);
  })();
  // a phone on a table is not picked up by a knock (1.22.1): among readings lying flat (1.5 degrees
  // past it), one reading at 31 degrees and a 50 ms run at 35 leave it flat; 200 ms at 35 clear it,
  // after 150 ms of them (flatHold). (Until then one reading past 30 degrees cleared it.)
  (function () {
    var env = makeEnv(), m = new env.M({});
    m.start();
    function to(beta, gamma) {
      env.t += 16.7;
      env.fire('deviceorientation', { alpha: 0, beta: beta, gamma: gamma || 0, absolute: false });
      return m.flat;
    }
    var log = [], i, t0, at = -1;
    function table(n) { for (var k = 0; k < n; k++) if (!to(-1.5)) log.push('table'); }
    table(20);
    if (!to(-31)) log.push('one reading at 31');
    table(10);
    for (i = 0; i < 4; i++) if (!to(-35)) log.push('the 50 ms run at 35 (' + i + ')');    // 4 readings: 50 ms from the first
    table(10);
    var still = m.flat;
    t0 = env.t + 16.7;
    for (i = 0; i < 12; i++) if (!to(-35) && at < 0) at = env.t - t0;                       // 200 ms at 35
    report(log.length === 0 && still === true && at >= 150 && at < 167 && m.flat === false && Math.abs(Math.abs(m.heading) - Math.PI) < 0.05,
           'flat: on a table (1.5 degrees from flat) one reading at 31 degrees and a 50 ms run at 35 leave it flat; 200 ms at 35 clear it, after 150 ms (flatHold)',
           log.length ? 'cleared by ' + log.join(', ') : 'flat after the knocks ' + still + '; 200 ms at 35: clear after ' + at + ' ms, heading ' + m.heading.toFixed(3));
  })();
  // tipped sideways as well as back (1.22.1): lying flat and rolled 13 degrees to either side it is
  // flat, as pitched; held on its side (gamma 90) it is clear of flat after 150 ms, its heading at
  // the screen's side, onOrient's, as it was before the flag (a pitch-only rule would call it flat)
  (function () {
    var env = makeEnv(), m = new env.M({});
    m.start();
    function to(beta, gamma) {
      env.t += 16.7;
      env.fire('deviceorientation', { alpha: 0, beta: beta, gamma: gamma, absolute: false });
      return m.flat;
    }
    var bad = [], g, k, side = {};
    for (k = 0; k < 10; k++) to(0.5, 0);                                  // on the table
    for (g = 0; g <= 13; g += 0.5) if (!to(0.5, g)) bad.push('flat rolled to ' + g);
    for (g = 13; g >= -13; g -= 0.5) if (!to(0.5, g)) bad.push('flat rolled to ' + g);
    for (g = -13; g <= 0; g += 0.5) if (!to(0.5, g)) bad.push('flat rolled to ' + g);
    [90, -90].forEach(function (gm) {
      var t0 = env.t + 16.7, at = -1;
      for (k = 0; k < 15; k++) if (!to(0, gm) && at < 0) at = env.t - t0;
      var ref = onOrientRef(0, gm, 0, NaN);
      side[gm] = { at: at, flat: m.flat, heading: +m.heading.toFixed(4), was: +ref.toFixed(4) };
      if (!(at >= 150 && at < 167) || m.flat || Math.abs(m.heading - ref) > 1e-12 || Math.abs(Math.abs(ref) - Math.PI / 2) > 1e-9) bad.push('on its side (' + gm + ') ' + JSON.stringify(side[gm]));
      for (k = 0; k < 10; k++) to(0.5, 0);                                // back on the table
      if (!m.flat) bad.push('on the table again after ' + gm);
    });
    report(bad.length === 0, 'flat, rolled: lying flat and tipped 13 degrees to either side it is flat; held on its side (gamma 90, -90) clear of it after 150 ms, its heading at the side, onOrient\'s, as before the flag',
           bad.length ? bad.slice(0, 6).join(', ') : JSON.stringify(side));
  })();
  // upright twist, 3 rad/s clockwise, leaning back 15°, at two screen angles
  [0, 90].forEach(function (o) {
    var env = makeEnv(), m = new env.M({}), out = {};
    env.winOrientation = o;
    m.start();
    var phi = 15 * RAD, W = 3, sum = 0, cnt = 0;
    for (var k = 0; k <= 180; k++) {
      var t = k / 60;
      env.t = t * 1000;
      // in the user's hand the page turns clockwise by θ; device-axis "down" for that hold
      var th = W * t, base = o === 90 ? -Math.PI / 2 : 0;     // landscape: the page is upright when the device is turned 90°
      var a = th + base;
      var dx = Math.cos(phi) * Math.sin(a), dy = -Math.cos(phi) * Math.cos(a), dz = -Math.sin(phi);
      var beta = Math.asin(-dy) / RAD, gamma = Math.atan2(dx, -dz) / RAD;
      env.fire('deviceorientation', { alpha: 0, beta: beta, gamma: gamma, absolute: false });
      env.fire('devicemotion', Profiles.deviceEvent({ x: 0, y: 0 }, { conv: 'spec', o: o, beta: beta, gamma: gamma }));
      if (t >= 1) { m.sample(env.t, out); sum += out.w; cnt++; }
    }
    var w = sum / cnt;
    report(Math.abs(w - W) <= 0.05 * W, 'twist 3 rad/s upright, o=' + o, 'w = ' + w.toFixed(3) + ' rad/s');
  });
  /*
   * The turn between two headings (turning). A phone leaning back `back` degrees is turned in its
   * own plane along heading(t) (rad) while it is also turned about the room's upright at `yaw`
   * rad/s, which leaves its heading as it is (and which a rotation rate read as the turn about the
   * screen's normal alone would take for a turn of the heading). Readings 60 a second from t = 0;
   * the rotation rate as `conv` reports it: 'spec' (alpha about z, beta about x, gamma about y),
   * 'ios' (alpha, beta, gamma about x, y, z), 'ios-' (that, every sign turned round), 'wrong' (the
   * turn about the screen's normal reported about x: no reading of it agrees), null (none).
   * order 'om': the orientation event before the motion event of the same reading; 'mo': after.
   */
  function turned(o) {
    var env = makeEnv(), m = new env.M({}), phi = (o.back === undefined ? 18 : o.back) * RAD, yaw = o.yaw || 0, log = [];
    m.start();
    for (var k = 0; k * 1000 / 60 <= o.dur * 1000; k++) {
      var t = k / 60, a = o.heading(t), w = (o.heading(t + 5e-4) - o.heading(t - 5e-4)) / 1e-3;
      var dx = Math.cos(phi) * Math.sin(a), dy = -Math.cos(phi) * Math.cos(a), dz = -Math.sin(phi);
      var beta = Math.asin(-dy) / RAD, gamma = Math.atan2(dx, -dz) / RAD;
      // the turn in its plane is about -z; the turn about the room's upright (-down) is -yaw * down
      var wx = -yaw * dx / RAD, wy = -yaw * dy / RAD, wz = (-w - yaw * dz) / RAD;
      var ev = Profiles.deviceEvent({ x: 0, y: 0 }, { conv: 'spec', o: 0, beta: beta, gamma: gamma });
      ev.rotationRate = o.conv === 'spec' ? { alpha: wz, beta: wx, gamma: wy } : o.conv === 'ios' ? { alpha: wx, beta: wy, gamma: wz } :
        o.conv === 'ios-' ? { alpha: -wx, beta: -wy, gamma: -wz } : o.conv === 'wrong' ? { alpha: wz * 0.2, beta: wz, gamma: 0.3 * wz } : null;
      env.t = t * 1000;
      var oe = { alpha: 0, beta: beta, gamma: gamma, absolute: false };
      if (o.order === 'mo') { env.fire('devicemotion', ev); env.fire('deviceorientation', oe); }
      else { env.fire('deviceorientation', oe); env.fire('devicemotion', ev); }
      // asked 10 ms after the reading: carried to then, and with 16 ms more asked for
      var now = {}, on = {};
      m.turning(env.t + 10, 0, now); m.turning(env.t + 10, 16, on);
      log.push({ t: t, heading: m.heading, turned: now.turned, now: now.ahead, on: on.ahead, w: w });
    }
    return { log: log, m: m, env: env };
  }
  var steady = function (t) { return 0.2 + (t > 0.5 ? 1.2 * (t - 0.5) : 0); };       // still for half a second, then 1.2 rad/s (69 degrees a second)
  // by the heading alone (no rotation rate): how far it has turned, and carried to now at its own rate, never past now
  (function () {
    var r = turned({ dur: 2, heading: steady, conv: null }), last = r.log[r.log.length - 1], at1 = r.log[60];
    var still = r.log.slice(5, 30).every(function (q) { return q.now === 0 && q.on === 0 && Math.abs(q.turned) < 1e-12; });
    var ok = still && Math.abs(last.turned - (steady(2) - 0.2)) < 1e-9 && Math.abs(at1.now - 1.2 * 0.010) < 1e-6 && at1.on === at1.now && r.m._gyro === 0;
    report(ok, 'turning, by the heading alone: still, nothing; at 1.2 rad/s the turn counted in full, the heading carried on by 12 mrad in 10 ms, and no further ahead than now',
           'turned ' + last.turned.toFixed(6) + ' of ' + (steady(2) - 0.2).toFixed(6) + ' rad; carried ' + (at1.now * 1000).toFixed(3) + ' mrad to now, ' + (at1.on * 1000).toFixed(3) + ' with 16 ms more asked for');
  })();
  // the rotation rate, whichever way an engine reports it and whichever event comes first, is taken into use once it is
  // seen to agree with the heading (within 0.2 s of the turn's start), and then carries the heading ahead as well; a
  // rate that does not agree is never used; and a phone turned about the room's upright meanwhile changes nothing
  [['spec', 'om', 0], ['spec', 'mo', 0], ['ios', 'om', 0], ['ios', 'mo', 0], ['ios-', 'om', 0], ['spec', 'om', 3], ['ios', 'mo', -3]].forEach(function (c) {
    var r = turned({ dur: 2, heading: steady, conv: c[0], order: c[1], yaw: c[2], back: c[2] ? 35 : 18 }), at = -1, last = r.log[r.log.length - 1];
    r.log.forEach(function (q) { if (at < 0 && q.on !== q.now) at = q.t - 0.5; });
    var want = { spec: 1, ios: 2, 'ios-': -2 }[c[0]];
    var ok = r.m._gyro === want && at >= 0 && at < 0.2 && Math.abs(last.now - 1.2 * 0.010) < 2e-5 && Math.abs(last.on - 1.2 * 0.026) < 5e-5 && Math.abs(last.turned - (steady(2) - 0.2)) < 1e-9;
    report(ok, 'turning, with the rotation rate as ' + c[0] + ' reports it (' + (c[1] === 'om' ? 'orientation first' : 'motion first') + (c[2] ? ', leaning back 35 degrees and turned about the upright at ' + c[2] + ' rad/s meanwhile' : '') +
           '): taken into use, the heading carried 12 mrad to now and 31 mrad with 16 ms more',
           'in use ' + (at >= 0 ? at.toFixed(3) + ' s into the turn' : 'never') + ' (reading ' + r.m._gyro + '); carried ' + (last.now * 1000).toFixed(2) + ' and ' + (last.on * 1000).toFixed(2) + ' mrad');
  });
  (function () {
    var r = turned({ dur: 2, heading: steady, conv: 'wrong' }), last = r.log[r.log.length - 1];
    var used = r.log.some(function (q) { return q.on !== q.now; });
    report(!used && r.m._gyro === 0 && Math.abs(last.now - 1.2 * 0.010) < 1e-6, 'turning, with a rotation rate that does not agree with the heading (its turn reported about another axis): never used, the heading\'s own rate carries it',
           'reading ' + r.m._gyro + '; carried ' + (last.now * 1000).toFixed(3) + ' mrad to now');
  })();
  // a phone that stops is not carried on: turned at 3 rad/s and stopped dead between two readings, it is carried past
  // where it stopped by less than one reading's turn, and by nothing from the second reading on; one that slows to a stop
  // (in 0.1 s) is carried past its end by under a hundredth of what it turned
  [['spec', 'the rotation rate'], [null, 'the heading alone']].forEach(function (c) {
    var dead = function (t) { return 0.2 + 3 * Math.max(0, Math.min(t, 1.2583) - 0.5); };            // (stops 5 ms after a reading)
    var soft = function (t) { var u = (t - 1.2) / 0.1; return 0.2 + 3 * (Math.min(t, 1.2) - 0.5) * (t > 0.5 ? 1 : 0) + (u <= 0 ? 0 : 3 * 0.1 * (u >= 1 ? 0.5 : u - u * u / 2)); };
    var r = turned({ dur: 2, heading: dead, conv: c[0] }), s2 = turned({ dur: 2, heading: soft, conv: c[0] });
    var past = 0, late = 0, pastSoft = 0, endSoft = soft(2);
    r.log.forEach(function (q) { var over = q.heading + q.on - dead(2); if (over > past) past = over; if (q.t > 1.2583 + 2 / 60 && q.on !== 0) late++; });
    s2.log.forEach(function (q) { var over = q.heading + q.on - endSoft; if (over > pastSoft) pastSoft = over; });
    report(past < 3 / 60 + 3 * 0.026 && late === 0 && pastSoft < 0.01 * (endSoft - 0.2),
           'turning by ' + c[1] + ', a phone that stops: stopped dead from 3 rad/s it is carried past by less than a reading\'s turn and what was asked ahead, by nothing two readings on; slowed to a stop in 0.1 s, by under 1 % of its turn',
           'dead stop: past by ' + (past * 1000).toFixed(1) + ' mrad, ' + late + ' readings still carried later; slowed: past by ' + (pastSoft * 1000).toFixed(2) + ' mrad of ' + ((endSoft - 0.2) * 1000).toFixed(0));
  });
  // nothing carried while it cannot be known: the phone too flat for a heading, the readings stopped, the sensors stopped
  (function () {
    var r = turned({ dur: 1.5, heading: steady, conv: 'spec' }), m = r.m, out = {};
    var live = m.turning(r.env.t + 10, 0, {}).ahead;
    var stale = m.turning(r.env.t + 150, 0, out).ahead, kept = out.turned;
    r.env.t += 16.7; r.env.fire('deviceorientation', { alpha: 0, beta: 10, gamma: 0, absolute: false });      // laid back to 10 degrees from flat
    var flat = m.turning(r.env.t + 10, 16, {}).ahead;
    m.stop();
    var stopped = m.turning(r.env.t + 10, 16, {}).ahead;
    report(live > 0 && stale === 0 && flat === 0 && stopped === 0 && Math.abs(kept - (steady(1.5) - 0.2)) < 1e-9,
           'turning: nothing carried 150 ms after the last reading, with the phone 10 degrees from flat, or stopped; what it has turned stays counted',
           'carried ' + (live * 1000).toFixed(2) + ' mrad live; stale ' + stale + ', flat ' + flat + ', stopped ' + stopped + '; turned ' + kept.toFixed(4));
  })();
  // flat on a table spinning at 4 rad/s, with and without orientation, both rate conventions
  [['spec', true], ['ios', true], ['spec', false]].forEach(function (c) {
    var env = makeEnv(), m = new env.M({}), out = {}, sum = 0, cnt = 0, W = 4;
    m.start();
    for (var k = 0; k <= 180; k++) {
      var t = k / 60;
      env.t = t * 1000;
      if (c[1]) env.fire('deviceorientation', { alpha: (W * t / RAD) % 360, beta: 0.5, gamma: -0.3, absolute: false });
      var ev = Profiles.deviceEvent({ x: 0, y: 0 }, { conv: c[0], o: 0, beta: 0.5, gamma: -0.3 });
      var dps = W / RAD;
      // W3C puts the screen-normal rate in alpha; iOS builds (x, y, z) → (alpha, beta, gamma)
      ev.rotationRate = c[0] === 'ios' ? { alpha: 0.4, beta: -0.2, gamma: -dps } : { alpha: dps, beta: 0.3, gamma: -0.1 };
      env.fire('devicemotion', ev);
      if (t >= 1) { m.sample(env.t, out); sum += out.wf; cnt++; }
    }
    var wf = sum / cnt;
    report(Math.abs(wf - W) <= 0.05 * W, 'flat spin 4 rad/s (' + c[0] + (c[1] ? ', with orientation' : ', no orientation') + ')',
           'wf = ' + wf.toFixed(3) + ' rad/s');
  });
  // a gentle wobble while flat is not a spin
  (function () {
    var env = makeEnv(), m = new env.M({}), out = {}, max = 0;
    m.start();
    for (var k = 0; k <= 180; k++) {
      env.t = k * 1000 / 60;
      env.fire('deviceorientation', { alpha: 0, beta: 1, gamma: 0, absolute: false });
      var ev = Profiles.deviceEvent({ x: 0, y: 0 }, { conv: 'spec', o: 0, beta: 1, gamma: 0 });
      ev.rotationRate = { alpha: 20 * Math.sin(k / 9), beta: 30 * Math.cos(k / 7), gamma: 0 };   // ≤ 0.63 rad/s
      env.fire('devicemotion', ev);
      m.sample(env.t, out);
      max = Math.max(max, out.wf);
    }
    report(max === 0, 'flat wobble below 1.5 rad/s reads no spin', 'max wf ' + max);
  })();
}

/* ======================================================================
 *  3. Arming
 * ==================================================================== */
function section3() {
  console.log('\n3. Arming');
  var STILL = 1.5;
  function arming(name, felt, dur) {
    var env = makeEnv(), m = new env.M({});
    m.start();
    var r = run(env, m, { dur: STILL + dur, conv: 'ios', o: 0, felt: function (t, f) {
      f.x = 0; f.y = 0; f.z = 0; f.w = 0;
      if (t >= STILL) felt(t - STILL, f);
    }, seed: 3 });
    var first = -1, maxRms = 0;
    r.log.forEach(function (s) {
      if (s.armed && first < 0) first = s.t - STILL;
      if (s.t >= STILL) maxRms = Math.max(maxRms, s.rms);
    });
    return { first: first, maxRms: maxRms };
  }
  var a = arming('vigSlow60', function (t, f) { Profiles.sample('vigSlow60', t, f); }, 3);
  // (within 0.8 s while the RMS window was a quarter of a second; it is a third now, so that a
  // 3 Hz shake holds steady in it, and fills 0.09 s later)
  report(a.first >= 0 && a.first <= 1.0, 'Γ4 at 3.5 Hz arms within 1 s', 'armed at ' + (a.first >= 0 ? a.first.toFixed(3) + ' s' : 'never') + ', peak RMS ' + a.maxRms.toFixed(2) + ' g');
  var b = arming('veryVigSlow', function (t, f) { Profiles.sample('veryVigSlow', t, f); }, 3);
  report(b.first >= 0 && b.first <= 1.0, 'Γ5.5 at 4 Hz arms within 1 s', 'armed at ' + (b.first >= 0 ? b.first.toFixed(3) + ' s' : 'never') + ', peak RMS ' + b.maxRms.toFixed(2) + ' g');
  var never = [
    ['walking', function (t, f) { Profiles.sample('walking', t, f); }, 12],
    ['running', function (t, f) { Profiles.sample('running', t, f); }, 12],
    ['drop: 0.35 s free fall, then a 12 g 35 ms spike', function (t, f) { Profiles.sample('drop', t, f); }, 4],
    ['3 g knocks every 0.5 s', function (t, f) { if (t % 0.5 < 0.034) f.y = -3; }, 8],
    ['normal (Γ2 at 4.5 Hz)', function (t, f) { Profiles.sample('normal', t, f); }, 12]
  ];
  never.forEach(function (c) {
    var r = arming(c[0], c[1], c[2]);
    report(r.first < 0, 'never armed: ' + c[0], 'peak RMS ' + r.maxRms.toFixed(2) + ' g');
  });
  // disarms after 0.5 s below 1.2 g
  (function () {
    var env = makeEnv(), m = new env.M({});
    m.start();
    var r = run(env, m, { dur: 5, conv: 'spec', o: 0, felt: function (t, f) {
      f.x = 0; f.y = 0; f.z = 0; f.w = 0;
      if (t >= 1.5 && t < 3.5) Profiles.sample('vigSlow60', t - 1.5, f);
    } });
    var offAt = -1, wasArmed = false;
    r.log.forEach(function (s) {
      if (s.armed) wasArmed = true;
      if (wasArmed && !s.armed && offAt < 0 && s.t > 3.5) offAt = s.t - 3.5;
    });
    report(wasArmed && offAt > 0.5 && offAt < 1.0, 'disarms 0.5–1 s after the shake stops', 'disarmed ' + (offAt >= 0 ? offAt.toFixed(3) + ' s' : 'never') + ' after');
  })();
}

/* ======================================================================
 *  4. Staleness, visibility, fade-in
 * ==================================================================== */
function section4() {
  console.log('\n4. Staleness, visibility, fade-in');
  // a steady 1 g push, then the readings stop
  (function () {
    var env = makeEnv(), m = new env.M({}), out = {};
    m.start();
    var last = 0;
    for (var k = 0; k <= 150; k++) {                    // 2.5 s of readings
      env.t = k * 1000 / 60;
      env.fire('deviceorientation', Profiles.orientationEvent({}));
      env.fire('devicemotion', Profiles.deviceEvent({ x: 1, y: 0 }, { conv: 'spec' }));
      last = env.t;
    }
    function at(dtMs) { env.t = last + dtMs; return m.sample(env.t, out).x; }
    var v100 = at(100), v150 = at(150), v200 = at(200), v250 = at(250), v400 = at(400);
    var ok = Math.abs(v100 - 0.94) < 0.02 && Math.abs(v150 - 0.94) < 0.02 && Math.abs(v200 - 0.47) < 0.02 && v250 === 0 && v400 === 0;
    report(ok, 'no reading for 150 ms: x decays to 0 by 250 ms',
           'x at +100/150/200/250/400 ms: ' + [v100, v150, v200, v250, v400].map(function (v) { return v.toFixed(3); }).join(' / '));
  })();
  // hidden: readings ignored; back on the page: a fresh fade-in
  (function () {
    var env = makeEnv(), m = new env.M({}), out = {};
    m.start();
    var k;
    for (k = 0; k <= 150; k++) {
      env.t = k * 1000 / 60;
      env.fire('deviceorientation', Profiles.orientationEvent({}));
      env.fire('devicemotion', Profiles.deviceEvent({ x: 0.5, y: 0 }, { conv: 'spec' }));
    }
    var before = m.sample(env.t, out).x;
    env.setHidden(true);
    var t0 = env.t, maxHidden = 0;
    for (k = 1; k <= 120; k++) {                        // 2 s of hard shaking while hidden
      env.t = t0 + k * 1000 / 60;
      env.fire('deviceorientation', Profiles.orientationEvent({}));
      env.fire('devicemotion', Profiles.deviceEvent({ x: 0, y: 4 * Math.sin(k) }, { conv: 'spec' }));
      maxHidden = Math.max(maxHidden, Math.abs(m.sample(env.t, out).y));
    }
    var armedHidden = m.armed;
    env.setHidden(false);
    var t1 = env.t, xs = [];
    for (k = 1; k <= 90; k++) {                         // 1.5 s back on the page
      env.t = t1 + k * 1000 / 60;
      env.fire('deviceorientation', Profiles.orientationEvent({}));
      env.fire('devicemotion', Profiles.deviceEvent({ x: 0.5, y: 0 }, { conv: 'spec' }));
      xs.push(m.sample(env.t, out).x);
    }
    var ok = Math.abs(before - 0.44) < 0.02 && maxHidden === 0 && !armedHidden && xs[0] < 0.02 && Math.abs(xs[35] - 0.44 * 36 / 72) < 0.04 && Math.abs(xs[89] - 0.44) < 0.02;
    report(ok, 'readings ignored while hidden; fade-in again on return',
           'before ' + before.toFixed(3) + ', max |y| while hidden ' + maxHidden + ', after return x[0] ' + xs[0].toFixed(3) + ' x[0.6 s] ' + xs[35].toFixed(3) + ' x[1.5 s] ' + xs[89].toFixed(3));
  })();
  // reset(): a linear fade-in from 0 over 1.2 s
  (function () {
    var env = makeEnv(), m = new env.M({}), out = {};
    m.start();
    var k;
    for (k = 0; k <= 150; k++) {                        // still (the sign is learnt), then a steady push
      env.t = k * 1000 / 60;
      env.fire('deviceorientation', Profiles.orientationEvent({}));
      env.fire('devicemotion', Profiles.deviceEvent({ x: 0, y: k < 40 ? 0 : -0.5 }, { conv: 'ios' }));
    }
    var signBefore = m.sign;
    m.reset();
    var t0 = env.t, pts = [];
    for (k = 1; k <= 100; k++) {
      env.t = t0 + k * 1000 / 60;
      env.fire('deviceorientation', Profiles.orientationEvent({}));
      env.fire('devicemotion', Profiles.deviceEvent({ x: 0, y: -0.5 }, { conv: 'ios' }));
      var y = m.sample(env.t, out).y;
      pts.push([(env.t - t0 - 1000 / 60) / 1000, y]);     // time since the first reading after reset
    }
    // y should follow −0.44·min(1, t/1.2) (read at the reading's own time: until CONFIG.latency was 0, 17 ms behind it)
    var worst = 0;
    pts.forEach(function (p) {
      var tt = p[0];
      if (tt < 0.02) return;
      var want = -0.44 * Math.min(1, tt / 1.2);
      worst = Math.max(worst, Math.abs(p[1] - want));
    });
    report(worst < 0.02 && Math.abs(pts[0][1]) < 1e-9 && signBefore === -1 && m.sign === -1, 'reset() fades in from 0 over 1.2 s (sign kept)',
           'worst deviation from the ramp ' + worst.toFixed(4) + ' g, sign ' + signBefore + ' → ' + m.sign);
  })();
  // stop(): silence, and listeners gone
  (function () {
    var env = makeEnv(), m = new env.M({}), out = {};
    m.start();
    for (var k = 0; k <= 60; k++) {
      env.t = k * 1000 / 60;
      env.fire('devicemotion', Profiles.deviceEvent({ x: 1, y: 0 }, { conv: 'spec' }));
    }
    m.stop();
    var n = (env.listeners.devicemotion || []).length + (env.listeners.deviceorientation || []).length + (env.docListeners.visibilitychange || []).length;
    var s = m.sample(env.t, out);
    report(n === 0 && s.x === 0 && !s.live, 'stop() removes the listeners and reads zero', n + ' listeners left');
  })();
  // desktop browsers send empty readings: they must not count as motion
  (function () {
    var env = makeEnv(), m = new env.M({});
    m.start();
    env.fire('devicemotion', { acceleration: null, accelerationIncludingGravity: { x: null, y: null, z: null }, rotationRate: null, interval: 0 });
    env.fire('deviceorientation', { alpha: null, beta: null, gamma: null, absolute: false });
    report(!m.seenMotion && !m.seenOrient && isNaN(m.heading), 'empty readings are not motion', 'seenMotion ' + m.seenMotion + ', seenOrient ' + m.seenOrient);
  })();
  // statics
  (function () {
    var M = makeEnv().M, ok = true;
    [[0, [1, 2]], [90, [2, -1]], [-90, [-2, 1]], [270, [-2, 1]], [180, [-1, -2]]].forEach(function (c) {
      var r = M.toPage(1, 2, c[0]);
      if (r[0] !== c[1][0] || r[1] !== c[1][1]) ok = false;
    });
    report(ok, 'HourglassMotion.toPage matches onOrient\'s remap');
  })();
}

/* ======================================================================
 *  5. The shake counter: swings of a hard shake, whichever way it goes
 * ==================================================================== */
function section5() {
  console.log('\n5. The shake counter');
  var TAU = 2 * Math.PI;
  function shaking(felt, dur) {
    var env = makeEnv(), m = new env.M({});
    m.start();
    var most = 0, taken = 0, firstAt = -1;
    var r = run(env, m, { dur: 1.5 + dur, conv: 'ios', o: 0, felt: function (t, f) {
      f.x = 0; f.y = 0; f.z = 0; f.w = 0;
      if (t >= 1.5) felt(t - 1.5, f);
      if (m.swings > most) most = m.swings;
      var n = m.takeSwings();
      if (n && firstAt < 0) firstAt = t - 1.5;
      taken += n;
    }, seed: 5 });
    return { most: most, taken: taken, firstAt: firstAt, m: m, env: env, armedEver: r.log.some(function (q) { return q.armed; }) };
  }
  [['along the screen', 'y'], ['across it', 'x'], ['toward and away from the face', 'z']].forEach(function (ax) {
    var a = shaking(function (t, f) { f[ax[1]] = Profiles.human(3, 4.5, t, 5); }, 3);
    report(a.most >= 8 && a.taken >= 8 && a.firstAt > 0.6 && a.firstAt < 1.4 && a.armedEver, '3 g at 4.5 Hz ' + ax[0] + ': its swings count from the eighth',
           'longest run ' + a.most + ', ' + a.taken + ' blows handed on, the first at ' + a.firstAt.toFixed(2) + ' s');
  });
  var slow = shaking(function (t, f) { f.z = Profiles.human(3, 3, t, 5); }, 4);
  report(slow.most >= 8 && slow.taken > 0, '3 g at 3 Hz (a swing every 167 ms) still counts', 'longest run ' + slow.most + ', ' + slow.taken + ' blows');
  [
    ['running', function (t, f) { Profiles.sample('running', t, f); }, 10],
    ['a firm shake, 1.5 g at 3 Hz, toward the face', function (t, f) { f.z = Profiles.human(1.5, 3, t, 3); }, 8],
    ['a 2 g shake at 4.5 Hz', function (t, f) { f.y = Profiles.human(2, 4.5, t, 2); }, 8],
    ['palm taps: 8 g for 25 ms, 2.5 a second, one way only', function (t, f) { if (t % 0.4 < 0.025) f.y = -8; }, 10],
    ['a set-down: 12 g for 17 ms and a quarter of it back', function (t, f) { if (t > 1 && t < 1.017) f.z = 12; else if (t >= 1.017 && t < 1.05) f.z = -3; }, 3],
    ['a drop: 0.35 s of free fall, then 12 g for 35 ms', function (t, f) { Profiles.sample('drop', t, f); }, 4]
  ].forEach(function (c) {
    var r = shaking(c[1], c[2]);
    report(r.taken === 0 && r.most <= 3, 'never counts: ' + c[0], 'longest run ' + r.most + ' (8 count), ' + r.taken + ' blows');
  });
  (function () {
    var a = shaking(function (t, f) { f.z = Profiles.human(3, 4.5, t, 5); }, 2);
    var before = a.m.swings;
    a.m.reset();
    report(before >= 8 && a.m.swings === 0 && a.m.takeSwings() === 0, 'reset() forgets the shake under way', before + ' → ' + a.m.swings);
  })();
}

section1();
section2();
section3();
section4();
section5();
console.log('\n' + (cases - failures) + '/' + cases + ' passed');
process.exit(failures ? 1 : 0);
