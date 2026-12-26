/*
 * The input path in Node, on a virtual clock, for motion-latency (development
 * only, not shipped): from a sensor reading or a finger's pointer event to
 * what the sand engine is handed, with nothing in between left out.
 *
 *   hand -> sensor events (devicemotion, deviceorientation), pointer events
 *        -> the REAL motion.js (in a vm, fake window, the clock below)
 *        -> app.js's OWN input path, its text taken from app.js and run as
 *           it is: the glass as a body (stepBody, turnStep, composeField),
 *           Real motion (gravTarget, stepGravity, stepLean, tiltSwap), the
 *           finger on the glass (the stage's pointer handlers, tether, turnTo)
 *           and the body on screen (applyBody: the glass as it is drawn)
 *        -> what the engine is handed at each 120 Hz step: sim.tilt, sim.angle,
 *           real.feel(tS, fx, fy, air, rho), sim.setMotion(...), sim.setCarry(...)
 *        -> and where the glass is drawn each frame: the transforms applyBody
 *           writes to #assembly and #rotor
 *
 * No sand is stepped: the engine here is a recorder with the real Sim's
 * numbers (G, the glass). Everything runs in input time, a clock the caller
 * sets (ms), so a measured delay is the app's own and not this machine's.
 *
 *   var R = require('./lib/replay-input.js');
 *   var rig = R.make({ tilt: true });            // Real motion on, the sensors granted
 *   rig.orient(t, beta, gamma);                  // a deviceorientation reading at t ms
 *   rig.motion(t, { ax, ay, az, beta, gamma, rate: [alpha, beta, gamma] });
 *   rig.pointer('pointerdown', t, x, y);         // a finger (pointermove, pointerup)
 *   rig.frame(t);                                // an animation frame: app.js frame()'s part in it
 *   rig.steps                                    // one record a physics step (see `rec` below)
 *
 * R.phone(rig, o) plays a phone held before the face and turned in its own
 * plane along a path heading(t), as an iPhone reports it (both events 60
 * times a second, the frames 60 a second, two steps a frame), and R.finger
 * a finger's path; both return the steps with the truth beside them.
 *
 * The frame's part is written out here in frame()'s order, which the suite
 * checks against app.js's own text (R.frameOrder).
 */
'use strict';
var vm = require('vm');
var paths = require('./paths.js');
var H = require('./harness.js');

var RAD = Math.PI / 180, G0 = 9.80665;
var STEP_MS = 1000 / 120, FRAME_MS = 1000 / 60, EVENT_MS = 1000 / 60, DT = 1 / 120, MAX_STEPS = 6;
var IPHONE_UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';

/** The text of `src` from `from` up to `to` (each must stand there once at least; `to` after `from`). */
function between(src, from, to, what) {
  var a = src.indexOf(from), b = a < 0 ? -1 : src.indexOf(to, a + from.length);
  if (a < 0 || b < 0) throw new Error('replay-input: app.js has no ' + what + ' to run (looked for ' + JSON.stringify(a < 0 ? from : to) + ')');
  return src.slice(a, b);
}

/** The parts of app.js that are the input path, as they stand in it. */
function slices(src) {
  return [
    // the glass as a body, and what the sand feels: BODY, body, room, stepBody, turnStep, composeField
    between(src, '  var MM_PER_PX = 0.16;', '  /* ======================================================================\n   *  Pour (+ Sand)', 'glass as a body'),
    // Real motion: gravTarget, tiltSwap, stepGravity (and the lean of each step)
    between(src, '  function wrapPi(a) {', '  /* ======================================================================\n   *  Frame loop', 'Real motion'),
    // the finger on the glass: the stage's pointer handlers
    between(src, '  var grab = null;\n  stage.addEventListener(\'pointerdown\'', '  /*\n   * Knocking.', 'stage pointer handlers'),
    // ... and what they do to the glass (holdMove, tether, turnTo, letGo)
    between(src, '  function holdMove(g, x, y) {', '  /** A gesture cut short', 'finger on the glass'),
    // the body on screen: applyBody, and the glass as it is drawn
    between(src, '  /* ---- the body on screen', '  /* ---- the glass breaks', 'body on screen')
  ].join('\n');
}

/**
 * app.js frame()'s own order of the calls that carry the motion, read from its text: the names
 * of the calls this file makes for a frame, in the order frame() makes them.
 */
function frameOrder(src) {
  var f = between(src, '\n  function frame(now) {', '\n  /* ---- the body on screen', 'frame()');
  var names = ['gravTarget', 'handlePour', 'stepGravity', 'stepBody', 'stepLean', 'composeField', 'sim.step', 'real.submit', 'applyBody'], out = [];
  var re = /\b(gravTarget|handlePour|stepGravity|stepBody|stepLean|composeField|sim\.step|real\.submit|applyBody)\(/g, m;
  f = f.replace(/\/\/[^\n]*/g, '');
  while ((m = re.exec(f))) if (names.indexOf(m[1]) >= 0) out.push(m[1]);
  return out;
}

/**
 * The rig. Options:
 *   appSrc, motionSrc   the texts to run (default: this checkout's app.js and motion.js)
 *   tilt                Real motion on from the start (the sensors granted)
 *   reduced             Reduce Motion
 *   real                false: the classic sand (no real.feel); default true, Real sand's engine
 *   px                  CSS px per cell of the glass on screen (default 2.2: an iPhone 12)
 *   lam                 the glass's true size on screen (default 0.08)
 */
function make(o) {
  o = o || {};
  var appSrc = o.appSrc || paths.piece(paths.script('app.js'));
  var motionSrc = o.motionSrc || paths.piece(paths.script('motion.js'));
  var env = { t: 0, listeners: {}, docListeners: {}, stage: {} };
  function add(map) { return function (type, fn) { (map[type] = map[type] || []).push(fn); }; }
  function remove(map) {
    return function (type, fn) { var a = map[type] || [], i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); };
  }
  var doc = { hidden: false, addEventListener: add(env.docListeners), removeEventListener: remove(env.docListeners) };
  var DM = function () {}, DO = function () {};
  var win = {
    addEventListener: add(env.listeners), removeEventListener: remove(env.listeners),
    performance: { now: function () { return env.t; } },
    navigator: { userAgent: o.ua || IPHONE_UA, platform: 'iPhone', maxTouchPoints: 5 },
    screen: { orientation: { angle: 0 } }, orientation: 0, document: doc,
    DeviceMotionEvent: DM, DeviceOrientationEvent: DO, console: console,
    innerWidth: 390, innerHeight: 844,
    setTimeout: function () { return 0; }, clearTimeout: function () {}
  };
  win.window = win;
  vm.createContext(win);
  vm.runInContext(motionSrc, win, { filename: 'motion.js' });

  // the engine: the real Sim's numbers, and a record of what it is handed
  var cpu = new H.P.Sim({ scale: 1.08, seed: 4242 });
  cpu.reset(Math.round(cpu.maxTotal * 0.5));
  // frameLog: one record a frame { now, woke: wakeAll was called in it, sees: the tilt it was called with (NaN: none),
  // from: the tilt as the frame began, tilts: that of each of its steps, asked: the latest time the motion was asked for }
  var rig = { env: env, win: win, steps: [], frames: 0, swaps: 0, hits: [], lastFrame: -1, acc: 0, frameLog: [] };
  var cur = null;
  var sim = {
    G: cpu.G, geo: cpu.geo, capacity: cpu.capacity, total: cpu.total, nTop: cpu.nTop, nBottom: cpu.nBottom,
    angle: 0, tilt: 0, flipping: false, wakes: 0, wokeAt: NaN,
    wakeAll: function () { sim.wakes++; sim.wokeAt = sim.tilt; },                 // (wokeAt: the tilt the engine sees as it is woken)
    inertiaZ: function () { return cpu.inertiaZ(); },
    impact: function (nx, ny, v) { rig.hits.push({ t: env.t, nx: nx, ny: ny, v: v }); return 0; },
    flick: function () { return 0; },
    completeFlip: function () { rig.swaps++; },
    setMotion: function (ax, ay, w, al, lam, gz) { if (cur) { cur.ax = ax / sim.G; cur.ay = ay / sim.G; cur.w = w; cur.al = al; cur.gz = gz; } },
    setCarry: function (kx, ky) { if (cur) { cur.kx = kx; cur.ky = ky; } },
    step: function () {}
  };
  var real = o.real === false ? null : {
    feel: function (tS, fx, fy, air, rho) { if (cur) { cur.fx = fx; cur.fy = fy; cur.air = air; cur.rho = rho; cur.feltAt = tS; } }
  };
  var px = o.px || 2.2;
  var hold = {
    sim: sim, real: real, DT: DT, STEP_MS: STEP_MS, MAX_STEPS: MAX_STEPS,
    reduceMotion: !!o.reduced,
    grav: { on: false, target: 0, base: 0, seen: false },
    flip: { active: false, dragging: false, was: 'idle', auto: false, swapped: false, startDue: false, paused: false,
            from: 0, to: 0, prog: 0, dur: 0, easeOut: false, grabAngle: 0, spin: 0, shown: 0, mode: 'rest' },
    T: { state: 'running', rem: 60000 },
    settings: {}, optTilt: {}, lastMotionAt: -1e9, lamNow: 0, resetting: false, sheetOpen: null, sweep: null, lastFrame: 0,
    rotor: { style: { transform: '' } }, lightCanvas: { style: { opacity: '' } }, shadow: { style: { opacity: '' } },
    pinch: { on: false }, MEND_WAIT: 250, mend: { on: false },
    renderer: { scale: px, frame: true }, Z: { k0: 1 }, R0: { width: 200, height: 420, cx: 195, cy: 420, dx: 0, dy: 0 },
    app: { classList: { contains: function () { return false; } } },
    audio: { thump: function () {}, clack: function () {}, tap: function () {} },
    $: function () { return { hidden: true, contains: function () { return false; } }; },
    // the glass on the page: where the app drew it last (its home, and how far it has been carried)
    assembly: { style: { transform: '' }, getBoundingClientRect: function () {
      var b = win.body, x = 195 + (b ? b.px : 0), y = 420 + (b ? b.py : 0);
      return { left: x - 100, right: x + 100, top: y - 210, bottom: y + 210, width: 200, height: 420 };
    } },
    stage: { addEventListener: function (type, fn) { (env.stage[type] = env.stage[type] || []).push(fn); },
             setPointerCapture: function () {}, releasePointerCapture: function () {} },
    buzz: function () {}, toast: function () {}, save: function () {}, setState: function () {}, applyBody: function () {},
    remAt: function () { return 0; }, resting: function () { return false; }, seqSwapped: function (s) { return s; },
    stateAfterSwap: function (was) { return was; }, hasOpenCrack: function () { return false; }, endMend: function () {},
    drainDamage: function () {}, toggle: function () {}, knock: function () { return false; },
    swapEnds: function () { rig.swaps++; }, beginTurn: function () { win.flip.active = true; },
    endTurn: function () { win.flip.active = false; win.sim.angle = 0; win.rot = 'none'; win.body.w = 0; win.body.theta = 0; },
    releaseTurn: function () { win.enterDetent(); }
  };
  Object.keys(hold).forEach(function (k) { win[k] = hold[k]; });
  vm.runInContext('var motion = new HourglassMotion({ sign: 0 });', win);
  vm.runInContext(slices(appSrc), win, { filename: 'app.js (the input path)' });
  // (app.js listens for the finger's lift a little further down, past what is taken of it here)
  vm.runInContext("stage.addEventListener('pointerup', stageRelease); stage.addEventListener('pointercancel', stageRelease);", win);
  // the room the glass has (app.js measureRoom, an iPhone 12's, the glass in the middle), and its size on screen:
  // set here, and kept (applyBody measures it anew each frame from the page's layout, of which there is none here)
  win.measureRoom = function () {};
  win.room.x0 = -95; win.room.x1 = 95; win.room.y0 = -210; win.room.g = sim.G * px; win.room.px = px;
  win.lamNow = o.lam === undefined ? 0.08 : o.lam;
  rig.ctx = win; rig.sim = sim; rig.motion = win.motion; rig.body = win.body; rig.grav = win.grav;
  rig.legacy = typeof win.stepLean !== 'function';   // an app.js from before the lean was stepped (the measurements "before")
  // the latest time the phone's turn and its felt acceleration are asked for (a frame may not use what is later than its own time)
  var asked = -Infinity, turning = win.motion.turning, sample = win.motion.sample;
  if (turning) win.motion.turning = function (t, ahead, out) { if (t + ahead > asked) asked = t + ahead; return turning.call(this, t, ahead, out); };
  win.motion.sample = function (t, out) { if (t > asked) asked = t; return sample.call(this, t, out); };

  function fire(map, type, ev) {
    var a = (map[type] || []).slice();
    for (var i = 0; i < a.length; i++) a[i](ev);
  }
  /** A deviceorientation reading at t ms. */
  rig.orient = function (t, beta, gamma) {
    env.t = t;
    fire(env.listeners, 'deviceorientation', { type: 'deviceorientation', timeStamp: t, alpha: 0, beta: beta, gamma: gamma, absolute: false });
  };
  /**
   * A devicemotion reading at t ms: the phone's own acceleration a (g, device axes, W3C), held at
   * (beta, gamma), turning at rate (deg/s about its x, y, z). conv 'ios' (default): WebKit's signs
   * for the two vectors and its (x, y, z) -> (alpha, beta, gamma) for the rate; 'spec': W3C's.
   */
  rig.motionEvent = function (t, s, conv) {
    env.t = t;
    var b = s.beta * RAD, g = s.gamma * RAD, k = conv === 'spec' ? 1 : -1;
    var dx = Math.cos(b) * Math.sin(g), dy = -Math.sin(b), dz = -Math.cos(b) * Math.cos(g);
    var ax = (s.ax || 0) * G0, ay = (s.ay || 0) * G0, az = (s.az || 0) * G0, w = s.rate || [0, 0, 0];
    fire(env.listeners, 'devicemotion', {
      type: 'devicemotion', timeStamp: t, interval: EVENT_MS,
      acceleration: { x: k * ax, y: k * ay, z: k * az },
      accelerationIncludingGravity: { x: k * (ax - G0 * dx), y: k * (ay - G0 * dy), z: k * (az - G0 * dz) },
      rotationRate: s.rate === null ? null : (conv === 'spec' ? { alpha: w[2], beta: w[0], gamma: w[1] } : { alpha: w[0], beta: w[1], gamma: w[2] })
    });
  };
  /** A pointer event on the stage at t ms (a finger: pointerdown, pointermove, pointerup, pointercancel), made at `made` ms (default: then). */
  rig.pointer = function (type, t, x, y, made) {
    env.t = t;
    fire(env.stage, type, { type: type, timeStamp: made === undefined ? t : made, pointerId: 1, pointerType: 'touch', button: 0, clientX: x, clientY: y });
    var g = win.grab;
    if (g && g.kind === 'move' && !rig.anchor) rig.anchor = { fx: g.fx, fy: g.fy, p0x: g.p0x, p0y: g.p0y };
    if (type === 'pointerup' || type === 'pointercancel') rig.anchor = null;
  };
  /** Real motion switched on, the sensors allowed (app.js motionGo). */
  rig.tiltOn = function () { win.motion.start(); win.grav.on = true; };
  if (o.tilt) rig.tiltOn();

  /**
   * An animation frame at t ms: app.js frame()'s part in the motion, in its order. Each physics
   * step leaves a record: { t: the step's own time, now: the frame's, tilt, angle, px, py (the
   * glass on screen), fx, fy (real.feel's felt, g), ax, ay (sim.setMotion's, g), w, al, kx, ky }.
   */
  rig.frame = function (now) {
    env.t = now;
    var dtMs = rig.lastFrame < 0 ? FRAME_MS : now - rig.lastFrame;
    rig.lastFrame = now; rig.frames++;
    win.lastFrame = now;
    if (dtMs <= 0) return;
    var fl = { now: now, from: sim.tilt, woke: false, sees: NaN, tilts: [], asked: -Infinity, stamps: [] }, wakes0 = sim.wakes;
    asked = -Infinity;
    rig.frameLog.push(fl);
    if (rig.legacy && win.grav.on) {
      win.grav.target = win.gravTarget(win.motion, win.grav.target, win.grav.base);
      win.grav.seen = win.motion.seenOrient;
    }
    win.stepGravity(Math.min(dtMs, 100), now);
    rig.acc += Math.min(dtMs, 100);
    var n = 0, tS = now - rig.acc, left = 0, rest = rig.acc;
    while (rest >= STEP_MS && left < MAX_STEPS) { rest -= STEP_MS; left++; }
    while (rig.acc >= STEP_MS && n < MAX_STEPS) {
      tS += STEP_MS;
      left--;
      cur = { t: tS, now: now, left: left };
      win.stepBody(DT);
      if (!rig.legacy) win.stepLean(left);
      win.composeField(tS);
      sim.step();
      fl.tilts.push(sim.tilt); fl.stamps.push(tS, cur.feltAt === undefined ? tS : cur.feltAt);
      cur.tilt = sim.tilt; cur.angle = sim.angle; cur.px = win.body.px; cur.py = win.body.py;
      cur.bax = win.body.ax; cur.bay = win.body.ay; cur.base = win.grav.base;
      rig.steps.push(cur);
      cur = null;
      rig.acc -= STEP_MS; n++;
    }
    if (n === MAX_STEPS) rig.acc = 0;
    fl.woke = sim.wakes > wakes0; fl.sees = fl.woke ? sim.wokeAt : NaN; fl.asked = asked; fl.end = sim.tilt;
    // the glass as it is drawn: what applyBody writes to #assembly (its place) and #rotor (its turn, with grav.base)
    win.applyBody(dtMs);
    var tr = /translate\((-?[0-9.]+)px,(-?[0-9.]+)px\)/.exec(win.assembly.style.transform), ro = /rotate\((-?[0-9.]+)rad\)/.exec(win.rotor.style.transform);
    var sc = /scale\(([0-9.]+)\)/.exec(win.assembly.style.transform);
    fl.sx = tr ? +tr[1] : 0; fl.sy = tr ? +tr[2] : 0; fl.sth = (ro ? +ro[1] : 0) - win.grav.base; fl.scale = sc ? +sc[1] : 1;
    fl.px = win.body.px; fl.py = win.body.py; fl.angle = sim.angle; fl.transform = win.assembly.style.transform + '|' + win.rotor.style.transform;
    // (what it is drawn ahead of the glass itself by, as app.js keeps it: exact, where the transforms are to two and four places)
    fl.ox = win.show ? win.show.ox : 0; fl.oy = win.show ? win.show.oy : 0; fl.ot = win.show ? win.show.ot : 0;
    for (var k = rig.steps.length - n; k < rig.steps.length; k++) { rig.steps[k].sx = fl.sx; rig.steps[k].sy = fl.sy; rig.steps[k].sth = fl.sth; }
  };
  return rig;
}

/* ---- deterministic noise ---------------------------------------------------------------- */
function rng(seed) {
  var a = seed | 0;
  return function () {
    a = (a + 0x6D2B79F5) | 0;
    var t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function gauss(r) { return (r() + r() + r() + r() - 2) * 1.732; }

/**
 * A phone held before the face, leaning back `back` degrees from upright (default 18: beta 72,
 * the replay streams' phone in the hand), turned in its own plane: heading(t) is the way
 * gravity points on its screen (rad, t in s; 0 down the screen), rate(t) how fast that turns
 * (rad/s; default: heading's own slope). What it reports for that at t s:
 * { beta, gamma (deg), rate: [x, y, z] deg/s about the device's axes }.
 */
function pose(heading, rate, back, t) {
  var phi = (back === undefined ? 18 : back) * RAD, a = heading(t);
  var dx = Math.cos(phi) * Math.sin(a), dy = -Math.cos(phi) * Math.cos(a), dz = -Math.sin(phi);
  var w = rate ? rate(t) : (heading(t + 5e-4) - heading(t - 5e-4)) / 1e-3;
  // clockwise on the screen, as its holder sees it, is a turn about the axis into the screen: -z
  return { beta: Math.asin(-dy) / RAD, gamma: Math.atan2(dx, -dz) / RAD, rate: [0, 0, -w / RAD] };
}

/**
 * Play a phone to a rig, as an iPhone reports it. Options:
 *   dur         s
 *   heading     fn(t s) -> rad, the truth (default: 0)
 *   rate        fn(t s) -> rad/s (default: the slope of heading); null: the phone reports no rotation rate
 *   accel       fn(t s, out {ax, ay, az}) the phone's own acceleration, g, device axes (default none)
 *   back        degrees it leans back (default 18)
 *   phase       ms: the readings come this long after each frame's time (default 3, as lib/replay-offline.js)
 *   order       'om' (default): orientation, then motion, at each reading; 'mo' the other way
 *   noise       degrees rms of white noise on beta and gamma (default 0); seed
 *   gyroNoise   deg/s rms on each rate; gyroBias deg/s on each
 *   conv        'ios' (default) | 'spec'
 *   pre         s of the phone held as at t = 0 before the path begins (default 1.5: motion.js fades in over 1.2 s)
 *   each        fn(rig, t s) after every frame
 * Returns { steps: [{ ts, nows, tg (s on the path's own clock: the step's time, its frame's, and the time the
 * hand is taken at for it: the frame's own for a frame's last step, a step earlier for the one before), tilt, ... }], rig }.
 */
function phone(rig, o) {
  o = o || {};
  var heading = o.heading || function () { return 0; }, rate = o.rate === null ? null : o.rate;
  var pre = o.pre === undefined ? 1.5 : o.pre, phase = o.phase === undefined ? 3 : o.phase;
  var r = rng(o.seed || 7), noise = o.noise || 0, gn = o.gyroNoise || 0, gb = o.gyroBias || 0;
  var t0 = rig.clock || 0, total = pre + o.dur, nFrames = Math.round(total * 60), first = rig.steps.length;
  var nextEv = t0 + phase, acc = { ax: 0, ay: 0, az: 0 };
  for (var fr = 0; fr < nFrames; fr++) {
    var now = t0 + (fr + 1) * FRAME_MS;
    while (nextEv <= now + 1e-9) {
      var ts = (nextEv - t0) / 1000 - pre, tt = ts < 0 ? 0 : ts;
      var p = pose(heading, ts < 0 ? function () { return 0; } : rate, o.back, tt);
      acc.ax = acc.ay = acc.az = 0;
      if (o.accel && ts >= 0) o.accel(ts, acc);
      var beta = p.beta + noise * gauss(r), gamma = p.gamma + noise * gauss(r);
      var ev = { ax: acc.ax, ay: acc.ay, az: acc.az, beta: beta, gamma: gamma,
                 rate: o.rate === null ? null : [p.rate[0] + gb + gn * gauss(r), p.rate[1] + gb + gn * gauss(r), p.rate[2] + gb + gn * gauss(r)] };
      if (o.order === 'mo') { rig.motionEvent(nextEv, ev, o.conv); rig.orient(nextEv, beta, gamma); }
      else { rig.orient(nextEv, beta, gamma); rig.motionEvent(nextEv, ev, o.conv); }
      nextEv += EVENT_MS;
    }
    rig.frame(now);
    if (o.each) o.each(rig, (now - t0) / 1000 - pre);
  }
  rig.clock = t0 + nFrames * FRAME_MS;
  var out = [];
  for (var i = first; i < rig.steps.length; i++) {
    var s = rig.steps[i], t = (s.t - t0) / 1000 - pre;
    s.ts = t; s.nows = (s.now - t0) / 1000 - pre; s.tg = s.nows - s.left * STEP_MS / 1000;
    if (t >= 0) out.push(s);
  }
  return { steps: out, rig: rig };
}

/**
 * Play a phone's whole state to a rig, as lib/replay-streams.js gives it: fn(t s, s) fills s with { ax, ay, az (g,
 * device axes), beta, gamma (deg), ra, rb, rg (deg/s about z, x, y) }; both events 60 a second for dur s, the frames
 * 60 a second. Returns the steps (ts, nows, tg as phone's, counted from the start).
 */
function stream(rig, fn, dur, o) {
  o = o || {};
  var t0 = rig.clock || 0, phase = o.phase === undefined ? 3 : o.phase, nFrames = Math.round(dur * 60), first = rig.steps.length, s = {};
  var nextEv = t0 + phase;
  for (var fr = 0; fr < nFrames; fr++) {
    var now = t0 + (fr + 1) * FRAME_MS;
    while (nextEv <= now + 1e-9) {
      s.ax = s.ay = s.az = 0; s.beta = 72; s.gamma = 0; s.ra = s.rb = s.rg = 0;
      fn((nextEv - t0) / 1000, s);
      rig.orient(nextEv, s.beta, s.gamma);
      rig.motionEvent(nextEv, { ax: s.ax, ay: s.ay, az: s.az, beta: s.beta, gamma: s.gamma, rate: [s.rb, s.rg, s.ra] }, o.conv);
      nextEv += EVENT_MS;
    }
    rig.frame(now);
  }
  rig.clock = t0 + nFrames * FRAME_MS;
  var out = [];
  for (var i = first; i < rig.steps.length; i++) {
    var q = rig.steps[i];
    q.ts = (q.t - t0) / 1000; q.nows = (q.now - t0) / 1000; q.tg = q.nows - q.left * STEP_MS / 1000;
    out.push(q);
  }
  return { steps: out, rig: rig };
}

/**
 * Play a finger to a rig: down at at(0), then along at(t) -> {x, y} (page px, t in s) for dur
 * s, a pointermove every `every` ms (default 16.67: an iPhone's 60 a second) `phase` ms after a
 * frame's time (default 5), each to a third of a pixel (o.quantum, default 1/3; 0: none), and up
 * (o.up false: it stays down). o.hold: s the finger stays where it stopped before it lifts.
 * o.late: ms each event is handed over after it was made (a busy machine; default 0).
 * Returns { steps: [{ ts, nows, tg (s, as phone's), px, py, pullX, pullY, ... }] }: pullX, pullY
 * where the finger pulls the glass to at tg (page px from the glass's home; NaN until it has taken it by the waist).
 */
function finger(rig, o) {
  var every = o.every || EVENT_MS, phase = o.phase === undefined ? 5 : o.phase, q = o.quantum === undefined ? 1 / 3 : o.quantum, late = o.late || 0;
  var t0 = rig.clock || 0, hold = o.hold || 0, total = o.dur + hold, nFrames = Math.round(total * 60), first = rig.steps.length, anchor = null;
  function snap(v) { return q ? Math.round(v / q) * q : v; }
  var p0 = o.at(0), nextEv = t0 + phase, down = false;
  for (var fr = 0; fr < nFrames; fr++) {
    var now = t0 + (fr + 1) * FRAME_MS;
    while (nextEv <= now + 1e-9) {
      var ts = (nextEv - late - t0) / 1000, p = o.at(Math.max(0, Math.min(ts, o.dur)));               // (made at ts, handed over `late` after)
      if (!down) { rig.pointer('pointerdown', nextEv, snap(p0.x), snap(p0.y), nextEv - late); down = true; }
      else if (ts <= o.dur + every / 1000) rig.pointer('pointermove', nextEv, snap(p.x), snap(p.y), nextEv - late);   // (a finger at rest sends nothing)
      nextEv += every;
    }
    rig.frame(now);
    anchor = anchor || rig.anchor;
  }
  if (o.up !== false) { var pe = o.at(o.dur); rig.pointer('pointerup', t0 + nFrames * FRAME_MS, snap(pe.x), snap(pe.y)); }
  rig.letGo = { rot: rig.ctx.rot, w: rig.ctx.body.w, angle: rig.sim.angle };                    // (what the glass did as the finger left it)
  rig.clock = t0 + nFrames * FRAME_MS;
  rig.anchor = null;
  // each frame of it: s on this clock, and where the finger pulls the glass to then (NaN until it has it by the waist)
  rig.frameLog.forEach(function (f) {
    if (f.now <= t0 || f.now > rig.clock + 1e-9) return;
    f.ts = (f.now - t0) / 1000;
    var at = o.at(Math.max(0, Math.min(f.ts, o.dur)));
    f.pullX = anchor ? anchor.p0x + at.x - anchor.fx : NaN; f.pullY = anchor ? anchor.p0y + at.y - anchor.fy : NaN;
  });
  var out = [];
  for (var i = first; i < rig.steps.length; i++) {
    var s = rig.steps[i], t = (s.t - t0) / 1000, f = o.at(Math.max(0, Math.min(t, o.dur)));
    s.ts = t; s.nows = (s.now - t0) / 1000; s.tg = s.nows - s.left * STEP_MS / 1000;
    f = o.at(Math.max(0, Math.min(s.tg, o.dur)));
    // where the finger pulls the glass to at the hand's time of this step (the app's own anchor: tether), or its angle about the glass
    s.pullX = anchor ? anchor.p0x + f.x - anchor.fx : NaN; s.pullY = anchor ? anchor.p0y + f.y - anchor.fy : NaN;
    out.push(s);
  }
  return { steps: out, rig: rig, frames: rig.frameLog.filter(function (f) { return f.ts !== undefined && f.now > t0; }) };
}

/* ---- measures ---------------------------------------------------------------------------- */
function wrapPi(a) {
  while (a > Math.PI) a -= 2 * Math.PI;
  while (a <= -Math.PI) a += 2 * Math.PI;
  return a;
}
/**
 * How late a series follows its truth: the delay d (ms) at which got is closest to truth(tg - d),
 * tg the time the hand is taken at for each step, over the steps from t0 to t1 s (least squares;
 * -60 to 300 ms, to a tenth of a ms), the
 * rms error left at that delay and at none, and the largest error at none (all in the series' unit).
 */
function delay(steps, got, truth, t0, t1) {
  function err(d) {
    var s = 0, n = 0;
    for (var i = 0; i < steps.length; i++) {
      var q = steps[i];
      if (q.tg < t0 || q.tg > t1) continue;
      var e = wrapPi(got(q) - truth(q.tg - d / 1000));
      s += e * e; n++;
    }
    return n ? Math.sqrt(s / n) : NaN;
  }
  var best = 0, bestE = Infinity, d, e;
  for (d = -60; d <= 300; d += 2) { e = err(d); if (e < bestE) { bestE = e; best = d; } }
  var lo = best - 2, hi = best + 2;
  for (d = lo; d <= hi + 1e-9; d += 0.1) { e = err(d); if (e < bestE) { bestE = e; best = d; } }
  var peak = 0;
  for (var i = 0; i < steps.length; i++) {
    var q = steps[i];
    if (q.tg < t0 || q.tg > t1) continue;
    var x = Math.abs(wrapPi(got(q) - truth(q.tg)));
    if (x > peak) peak = x;
  }
  return { ms: Math.round(best * 10) / 10, rmsAt: bestE, rms0: err(0), peak0: peak };
}
/** When a rising series first reaches the share p of the way from a to b: s on the hand's clock (tg, interpolated), or NaN. */
function reach(steps, got, a, b, p) {
  var want = a + (b - a) * p, prevT = NaN, prevV = NaN;
  for (var i = 0; i < steps.length; i++) {
    var v = got(steps[i]), t = steps[i].tg;
    if ((b > a ? v >= want : v <= want)) {
      if (prevT !== prevT || v === prevV) return t;
      return prevT + (t - prevT) * (want - prevV) / (v - prevV);
    }
    prevT = t; prevV = v;
  }
  return NaN;
}
/** rms about the mean, and peak to peak, of got over the steps from t0 to t1 s; and the rms of its change from one step to the next. */
function spread(steps, got, t0, t1) {
  var a = [], i;
  for (i = 0; i < steps.length; i++) if (steps[i].tg >= t0 && steps[i].tg <= t1) a.push(got(steps[i]));
  var m = 0, s = 0, d = 0, lo = Infinity, hi = -Infinity;
  for (i = 0; i < a.length; i++) { m += a[i]; if (a[i] < lo) lo = a[i]; if (a[i] > hi) hi = a[i]; }
  m /= a.length || 1;
  for (i = 0; i < a.length; i++) { s += (a[i] - m) * (a[i] - m); if (i) d += (a[i] - a[i - 1]) * (a[i] - a[i - 1]); }
  return { mean: m, rms: Math.sqrt(s / (a.length || 1)), pp: a.length ? hi - lo : 0, step: Math.sqrt(d / Math.max(1, a.length - 1)), n: a.length };
}

module.exports = {
  make: make, phone: phone, stream: stream, finger: finger, pose: pose, slices: slices, between: between, frameOrder: frameOrder,
  delay: delay, reach: reach, spread: spread, rng: rng, gauss: gauss, wrapPi: wrapPi,
  STEP_MS: STEP_MS, FRAME_MS: FRAME_MS, EVENT_MS: EVENT_MS, RAD: RAD
};
