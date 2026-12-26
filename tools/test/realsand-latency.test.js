#!/usr/bin/env node
/*
 * Real sand: how long the sand takes to answer the glass's motion, on the engine's own frame path
 * (realsand/app-sand.mjs: feel, setMotion, step, wakeAll, submit; modes.mjs), in Node, without a
 * browser or a GPU. "When I move the hourglass there is delay": this suite holds the part of that
 * delay that is the engine's, from a field sample (the app's 120 Hz step) to the picture that
 * shows the sand answering it. The sensors' own path (motion.js, stepGravity) and the sand's
 * rheology are not here.
 *
 * The rig: the real adapter on a mock chip with a clock of its own, and around it app.js's
 * frame() as far as the sand sees it (design 5.1): the clock, stepGravity's lean once a frame
 * (with wakeAll), isActive, beginFrame, the 120 Hz steps (feel, setMotion, step), submit. The
 * chip does one frame's work after another, each F ms, D more when it draws, c ms a substep,
 * and says it is done when it is ('prop'), never sooner than 0.93 of a display frame after the
 * commit ('floor': an iPhone, realsand/pace.mjs), or at the first refresh after ('vsync'). A
 * picture is on screen from the first refresh after its work is done, and never sooner than the
 * refresh after its own frame. Two chips: light (a frame of 8 substeps is 0.3 of a display frame)
 * and busy (0.85 of one: an iPhone's with the 60-minute glass, design 9.2). Nothing here is
 * measured on a phone: the times are app time on this model.
 *
 * The motions, each begun at four phases of a frame (in calm also in the frame calm does not
 * draw): a lean at 5 and at 30 degrees a second (set once a frame, as stepGravity does, its
 * turning in the samples as motion.js gives it), a push of 0.1 g held 0.4 s, a jolt of 0.5 g for
 * 50 ms; on a glass asleep (paused, at rest, its frames not run), calm (running, left alone) and
 * full. Measured: from the first sample that carries the motion to the animation frame whose run
 * used it ("to the run"), to that run's picture on screen, and the pictures in the first 500 ms.
 *
 * Checks:
 *  1. a push, a jolt and the fast lean are answered in the frame their first sample comes (to the
 *     run: one app step, 8.3 ms, at most), asleep, calm and full alike, on screen within 25 ms
 *     (the sample's age and one refresh) on both chips, at 58 pictures a second or more from the
 *     start; the slow lean, which no rule can tell from the hand's sway before it has gone 0.15
 *     degree in 50 ms, wakes a glass asleep within 42 ms and has a calm one full within 60 ms,
 *     its first sample in the sand at once (calm runs its substeps every frame);
 *  2. the control, a copy of the engine on the power modes as they were until 2026-12
 *     (lib/realsand-modes-old.mjs: felt motion held 0.3 s, a lean of 3 degrees in 0.5 s, at once
 *     only a jolt; calm's runs every other frame): asleep, the push waits 300 ms and the slow lean
 *     200; calm draws the push at 30 pictures a second for 0.3 s and the slow lean for as long as
 *     it lasts; on the busy chip a jolt out of calm is on screen 33 ms or more after its sample;
 *  3. the first run after a wake is the frame's own time (8 substeps or fewer), however long the
 *     glass slept with its frames not run (control: without that rule, in a copy of the engine,
 *     24 substeps, 50 ms of sand in one command buffer);
 *  4. every run's last substep takes the newest sample: the field the picture shows has reached
 *     "now" (through a lean, the last substep's gravity is the frame's own lean);
 *  5. wakeAll alone, the frames not run and no motion felt (a lean without devicemotion): a turn
 *     of 30 degrees a second wakes the glass at its first frame, the hand's sway (half a degree
 *     either way in 2 s, for 10 s) never, a slow lean once it has passed 1 degree;
 *  6. what it costs, by the modes' own account (modes.ms): a phone lying still and one held in a
 *     still hand (the lab's tremor: 0.02 g, 0.2 rad/s, 2 rad/s2, a sway of 0.57 degree) spend
 *     the same time in full, calm and asleep as with the old modes, to the frame; calm draws 30
 *     pictures a second as it did; a hand that moves pays the 0.3 s the old modes waited (a push
 *     every 10 s for a minute: 6 x 0.3 s more full), and a slow lean, which the old modes left in
 *     calm, is full for as long as it lasts and 2 s after;
 *  7. the sand's time against real time on chips with and without room, in the three ways a chip
 *     tells its work done: where a frame's work is 0.5 and 0.85 of a display frame, the sand runs
 *     at real time (0.99 or more), no frame is skipped and every picture is on screen at the
 *     next refresh, in calm too; where it is 1.5 and 2.5 frames, the sand runs at 0.75 or more
 *     of what the chip can give, the pictures stay one refresh behind their runs (the median),
 *     and the report says so: stats().ratio within 0.06 of the true ratio, behindS the time lost;
 *     two frames in flight and not one (pace.mjs QUEUE_DEFAULT): with one, in a copy of the engine,
 *     a chip that tells its work done a frame after the commit, or at the refresh, runs the sand
 *     at under 0.2 of real time, and one that tells at once gains only where it has no room (fewer
 *     pictures two refreshes late, at less of real time);
 *     the control, the old calm on the busy chip: a picture two refreshes after its run;
 *  8. the report (stats(), what ?debug=sand copies) carries the time in each mode, the wakes, the
 *     frames in flight at most and those told done late.
 *
 *   node tools/test/realsand-latency.test.js            (VERBOSE=1: the engine's log too)
 */
'use strict';
var path = require('path'), fs = require('fs'), os = require('os'), url = require('url');
var L = require('./lib/realsand-plant.js');
var P = require('./lib/load-physics.js').P;
var ROOT = require('./lib/paths.js').ROOT;
var t0 = Date.now(), count = 0, failures = 0;
function log(s) { console.log(s); }
function check(ok, what) { count++; if (!ok) failures++; log((ok ? 'ok    ' : 'FAIL  ') + what); }
function f1(x) { return isFinite(x) ? (Math.round(x * 10) / 10).toFixed(1) : String(x); }
function f2(x) { return isFinite(x) ? x.toFixed(2) : String(x); }
var tick = function () { return new Promise(function (r) { setImmediate(r); }); };
var STEP_MS = 1000 / 120, DT = 1 / 120, MAX_STEPS = 6, FULLNESS = 0.78, TAIL_P = 1.7, DEG = Math.PI / 180, T60 = 1000 / 60;
// the chips: a frame of 8 substeps with its drawing is 0.3 of a display frame (light), 0.85 (busy)
var LIGHT = { F: 0.5, D: 0.5, c: 0.5 }, BUSY = { F: 0.5, D: 1.5, c: (0.85 * T60 - 2) / 8 };
function chipOf(k) { return { F: 0.5, D: 1.5, c: (k * T60 - 2) / 8 }; }

(async function () {
  var RS = await import(url.pathToFileURL(path.join(ROOT, 'realsand', 'app-sand.mjs')).href);
  var GL = await import(url.pathToFileURL(path.join(ROOT, 'realsand', 'glass.mjs')).href);
  var FI = await import(url.pathToFileURL(path.join(ROOT, 'realsand', 'fill.mjs')).href);
  var SOL = await import(url.pathToFileURL(path.join(ROOT, 'realsand', 'solver.mjs')).href);
  var MATERIAL = SOL.MATERIALS.coarse;

  /**
   * A copy of the engine's modules with one thing undone, for a control: files: { name: text } put
   * in place of a module; swaps: [[file, from, to]], each of which must be found.
   */
  async function engineWith(files, swaps) {
    var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hg-latency-')), found = true;
    fs.readdirSync(path.join(ROOT, 'realsand')).filter(function (f) { return /\.mjs$/.test(f); }).forEach(function (f) {
      var src = files && files[f] ? files[f] : fs.readFileSync(path.join(ROOT, 'realsand', f), 'utf8');
      (swaps || []).forEach(function (sw) { if (sw[0] !== f) return; if (src.indexOf(sw[1]) < 0) found = false; src = src.split(sw[1]).join(sw[2]); });
      fs.writeFileSync(path.join(dir, f), src);
    });
    var mod = await import(url.pathToFileURL(path.join(dir, 'app-sand.mjs')).href);
    fs.rmSync(dir, { recursive: true, force: true });
    return { RS: mod, found: found };
  }

  var glassCache = {};
  function glassFor(geo) {
    var k = geo.q.toFixed(4);
    if (!glassCache[k]) glassCache[k] = GL.buildGlass({ s: RS.CELLS_AT_Q1 / geo.q, neckMin: 5.5, geo: geo, profile: P.profile });
    return glassCache[k];
  }

  /* ------------------------------------------------------------------------------------ *
   *  The rig: the adapter, a chip with a clock, the app's frame
   * ------------------------------------------------------------------------------------ */
  /** o: { ms (the glass), chip: { F, D, c }, report ('prop' | 'floor' | 'vsync'), noise, seed, mods (a copy of the engine) }. */
  function makeRig(o) {
    o = o || {};
    var T = T60, chip = o.chip || LIGHT, report = o.report || 'prop';
    var cpu = new P.Sim({ scale: 1.08, seed: o.seed || 11 });
    var grainsFor = function (ms) { var f = Math.min(FULLNESS, cpu.fillMax || FULLNESS) * Math.sqrt(Math.min(1, ms / 3600000)); return Math.round(cpu.capacity * Math.max(0.02, f)); };
    cpu.reset(grainsFor(o.ms || 600000));
    var V = { wall: 1.7e12, perf: 1000 };
    var rnd = L.rng(o.seed || 5);
    function gauss() { var u = 0; for (var i = 0; i < 6; i++) u += rnd(); return u - 3; }
    var Tm = { state: 'idle', durationMs: o.ms || 600000, rem: o.ms || 600000, mpg: 1, mpg0: 1, rate: 0, tailMs: 1000, tailGrains: 30, lastTick: V.wall };
    var rig = { cpu: cpu, V: V, T: Tm, sim: cpu, real: null, acc: 0, lastMotionAt: -1e9, runs: [], record: false, motion: null, tiltAt: null, framesRun: 0, missed: 0 };
    // what the chip has yet to tell (work done, readbacks), by its time; the chip is free from gpuFree
    var q = [], gpuFree = 0, lastRun = null;
    function later(t, fn) { q.push({ t: t, fn: fn }); }
    /** Everything the chip tells up to the time upTo, in order, each with the page's answer to it. */
    rig.pump = async function (upTo) {
      for (;;) {
        q.sort(function (a, b) { return a.t - b.t; });
        if (!q.length || q[0].t > upTo) break;
        q.shift().fn(); await tick();
      }
    };
    /** The refresh from which a frame committed at t, its work done at end, is on screen. */
    function shownAt(t, end) { return 1000 + T * Math.max(Math.ceil((end - 1000) / T - 1e-9), Math.round((t - 1000) / T) + 1); }
    function Device() {
      var self = this;
      this.lost = new Promise(function (r) { self.loseIt = r; });
      this.queue = { onSubmittedWorkDone: function () {
        // (asked right after the run it is for: its work begins when the chip is free, 1 ms after the frame began at the soonest)
        var run = lastRun, tSub = V.perf + 1, steps = run ? run.steps : 0;
        var end = Math.max(tSub, gpuFree) + chip.F + (run && run.drawn ? chip.D : 0) + chip.c * steps;
        gpuFree = end;
        var told = end;
        if (report === 'floor') told = Math.max(end, tSub + 0.93 * T + (o.noise ? 1.5 * gauss() : 0));
        if (report === 'vsync') told = 1000 + Math.ceil((end + 0.5 - 1000) / T) * T + 0.3 + (o.noise ? Math.abs(gauss()) * 0.5 : 0);
        if (run) { run.done = end; run.shown = shownAt(run.t, end); }
        lastRun = null;
        return new Promise(function (r) { later(told, r); });
      } };
      this.destroy = function () {};
    }
    function Mock(device) {
      this.device = device; this.shaders = {}; this.count = 0; this.cap = 24; this.maxParticles = 0;
      this.buffers = { particles: {} }; this.readbacks = [{ pending: false }, { pending: false }, { pending: false }];
      this.runs = 0; rig.solver = this;
    }
    Mock.create = async function (device) { return new Mock(device); };
    Mock.prototype.configure = function (glass, maxP, cap) {
      this.glass = glass; this.maxParticles = maxP; this.cap = cap;
      this.plant = new L.Plant({}, rnd);
      if (!glass._pos) {
        var top = FI.lattice(glass, function (x, y) { return y > glass.cy + 0.6; }, [glass.cx - glass.Rc, glass.cy, glass.cx + glass.Rc, glass.cy + glass.HBc], 3);
        var bot = FI.lattice(glass, function (x, y) { return y < glass.cy - 0.6; }, [glass.cx - glass.Rc, glass.cy - glass.HBc, glass.cx + glass.Rc, glass.cy], 4);
        var sortY = function (a) { var i = []; for (var k = 0; k < a.length / 2; k++) i.push(k); i.sort(function (p, r) { return a[2 * p + 1] - a[2 * r + 1]; }); var out = []; i.forEach(function (k) { out.push(a[2 * k], a[2 * k + 1]); }); return out; };
        glass._pos = { top: sortY(top), bot: sortY(bot) };
        var d = 0; while (d < glass.cy - 1 && GL.sampleField(glass, glass.cx, glass.cy - d - 0.5)[2] > 0) d += 0.5;
        glass._floor = d;
      }
    };
    Mock.prototype.countSides = SOL.Solver.prototype.countSides;
    Mock.prototype.upload = function (data, n) {
      var sides = this.countSides(data, n);
      this.count = n; this.plant.upload(sides.above, sides.below, rig.real ? rig.real.valve.parity : 0);
      this.uploadAt = V.perf;
      return sides;
    };
    Mock.prototype.append = function (data, n, mirrored) { this.count += n; this.plant.append(n, mirrored); return n; };
    Mock.prototype.run = function (steps, set, fieldAt, after, neck) {
      steps = Math.min(steps, this.cap);
      var fields = [];
      for (var s = 0; s < Math.max(steps, 1); s++) fields.push(fieldAt(s));
      if (after) after({});
      this.runs++;
      var real = rig.real;
      var rec = { t: V.perf, steps: steps, hz: set.hz, fields: fields, drawn: !!after, mode: real ? real.modes.mode : '', why: real ? real.modes.why : '', done: 0, shown: 0 };
      if (rig.record) rig.runs.push(rec);
      lastRun = rec;
      var pl = this.plant, out;
      if (neck && neck.targets) out = pl.run(neck, neck.from / 1000, (neck.to - neck.from) / 1000);
      else {
        if (neck && neck.flip) { var a = pl.above; pl.above = pl.below; pl.below = a; pl.parity ^= 1; }
        out = { above: pl.above, below: pl.below, queue: 0, crossings: 0, start: pl.t1, refused: 0, upward: 0 };
        pl.t1 = pl.above; pl.t2 = pl.below;
      }
      var slot = this.readbacks.find(function (r) { return !r.pending; });
      if (!slot) return null;
      slot.pending = true;
      var g = this.glass, P2 = g._pos;
      var brimY = out.above > 0 ? P2.top[2 * Math.min(out.above, P2.top.length / 2) - 1] : 0;
      // (the mock's sand moves while it flows and for half a second after a fill; at rest it is still)
      var moving = out.crossings > 0 || pl.flow > 1 || V.perf - this.uploadAt < 500;
      var t = { points: out.above + out.below, above: out.above, below: out.below, outside: 0, nan: 0, clamped: 0, maxMove: 0,
        maxSpeed: 0, meanSpeed: 0, moving: moving ? 20 : 0,
        crossings: out.crossings, start: out.start, refused: out.refused, upward: out.upward, queue: out.queue, crowdSpeed: 0,
        brim: Math.round(brimY * 16), lastCross: -1, deepest: out.below > 0 ? g._floor : 0 };
      // the readback: mapped a frame or two after the run's work is done (its done time is known once
      // onSubmittedWorkDone has been asked, right after this)
      return new Promise(function (r) {
        setImmediate(function () { later((rec.done || V.perf) + T * (1 + Math.floor(rnd() * 2)), function () { slot.pending = false; r(t); }); });
      });
    };
    Mock.prototype.readParticles = function () {
      var pl = this.plant, g = this.glass, a = Math.min(pl.above, g._pos.top.length / 2), b = Math.min(pl.below, g._pos.bot.length / 2);
      var data = FI.packParticles(g._pos.top.slice(0, 2 * a).concat(g._pos.bot.slice(0, 2 * b)), MATERIAL);
      return new Promise(function (r) { later(V.perf + T, function () { r(data); }); });
    };
    function Grains() { this.draws = 0; rig.grains = this; }
    Grains.prototype.init = async function () {};
    Grains.prototype.bind = function () {};
    Grains.prototype.setPalette = function () {};
    Grains.prototype.setWarp = function () {};
    Grains.prototype.setTones = function () {};
    Grains.prototype.encode = function () { this.draws++; };
    Grains.prototype.present = function () {};
    var engine = { createDevice: async function () { rig.device = new Device(); return { adapter: {}, device: rig.device, info: { fallback: false } }; }, Solver: Mock, GrainRenderer: Grains, Toner: null };

    function calibrate() {
      var d = Tm.durationMs, N = Math.max(8, rig.sim.total);
      Tm.tailMs = Math.min(2600, Math.max(500, d * 0.04));
      var rate = N / (d / 1000);
      Tm.tailGrains = Math.max(3, Math.min(30, Math.floor(rate * Tm.tailMs / 1000 / TAIL_P)));
      Tm.mpg = (d - Tm.tailMs) / (N - Tm.tailGrains); Tm.mpg0 = Tm.mpg; Tm.rate = 1000 / Tm.mpg;
    }
    function topAt(rem) { return rem <= 0 ? 0 : rem >= Tm.tailMs ? Tm.tailGrains + (rem - Tm.tailMs) / Tm.mpg : Tm.tailGrains * Math.pow(rem / Tm.tailMs, TAIL_P); }
    /**
     * One animation frame, dtMs after the last (app.js frame(), as far as the sand sees it).
     * rig.motion(t): { fx, fy (g), w (rad/s), al (rad/s2) } at a step's time or the frame's, or null;
     * rig.tiltAt(now): the lean, set once a frame as stepGravity sets it, with wakeAll.
     */
    rig.frame = function (dtMs) {
      V.wall += dtMs; V.perf += dtMs;
      var now = V.perf, sim = rig.sim, real = rig.real;
      var d = V.wall - Tm.lastTick; Tm.lastTick = V.wall;
      if (d > 0 && Tm.state === 'running') { Tm.rem -= d; if (Tm.rem <= 0) { Tm.rem = 0; Tm.state = 'done'; } }
      if (rig.tiltAt) { var th = rig.tiltAt(now); if (th !== sim.tilt) { sim.tilt = th; sim.wakeAll(); } }
      var running = Tm.state === 'running', draining = Tm.state === 'done' && sim.nTop > 0;
      var target = sim.nTop;
      if (running) target = Math.max(0, Math.ceil(topAt(Tm.rem) - 1e-7)); else if (draining) target = 0;
      sim.gateOpen = running || draining; sim.deepRelease = draining || (running && Tm.rem <= 0); sim.targetTop = target;
      sim.relCap = now - rig.lastMotionAt < 2000 ? Tm.rate * DT * 3 : 0;
      // (the app's `felt`: a frame is run while the phone's motion reads anything at all)
      var mi = rig.motion ? rig.motion(now) : null, felt = !!mi && (mi.fx !== 0 || mi.fy !== 0 || mi.w !== 0);
      if (!(running || draining || sim.isActive() || felt)) return;
      rig.framesRun++;
      sim.beginFrame();
      rig.acc += Math.min(dtMs, 100);
      var n = 0, tS = now - rig.acc;
      while (rig.acc >= STEP_MS && n < MAX_STEPS) {
        tS += STEP_MS;
        var ms = rig.motion ? rig.motion(tS) : null;
        var fx = ms ? ms.fx : 0, fy = ms ? ms.fy : 0, w = ms ? ms.w : 0, al = ms ? ms.al || 0 : 0;
        var rho = sim.angle, c = Math.cos(rho), s = Math.sin(rho), G = sim.G;
        if (rig.onSample) rig.onSample(tS, fx, fy, w, sim.angle + sim.tilt);
        real.feel(tS, fx, fy, false, rho);
        sim.setMotion(G * (fx * c + fy * s), G * (-fx * s + fy * c), w, al, 0.09, 0);
        sim.step();
        if (sim.motionActive()) rig.lastMotionAt = now;
        rig.acc -= STEP_MS; n++;
      }
      if (n === MAX_STEPS) rig.acc = 0;
      real.submit(now);
    };
    /** Frames for ms, 1/60 s each (rig.missed: the share of animation frames the browser drops, the next one twice as long). */
    rig.run = async function (ms, until) {
      var end = V.perf + ms - 1e-6;
      while (V.perf < end) {
        var dt = rig.missed && rnd() < rig.missed ? 2 * T : T;
        await rig.pump(V.perf + dt);
        rig.frame(dt);
        if (until && until(rig)) break;
      }
    };
    /** RealSand from the CPU Sim as the app hands over at boot: create, start, adopt, takeOver. */
    rig.attach = async function () {
      var real = await (o.mods || RS).RealSand.create({ P: P, cpuSim: cpu, timer: Tm, glass: glassFor(cpu.geo), engine: engine,
        clock: { wall: function () { return V.wall; }, perf: function () { return V.perf; } }, canvas: { style: {}, width: 1, height: 1 },
        sleep: async function () {}, log: function (s) { if (process.env.VERBOSE) log('      ' + s); }, onLost: function (i) { rig.lost = i; }, onBack: function () {} });
      var wait = async function (p) {
        var done = false, err = null;
        p.then(function () { done = true; }, function (e) { done = true; err = e; });
        while (!done) { V.perf += T; V.wall += T; await rig.pump(V.perf); await tick(); }
        if (err) throw err;
      };
      await wait(real.start());
      await wait(real.adopt());
      rig.sim = real; rig.real = real; real.takeOver();
      calibrate(); Tm.rem = Tm.durationMs;
      return real;
    };
    return rig;
  }

  /** A glass in a state: 'asleep' (paused, at rest, its frames no longer run), 'calm' (running, left alone), 'full' (running, set to full). */
  async function glassIn(state, o) {
    var rig = makeRig(o), real = await rig.attach();
    if (state === 'asleep') {
      rig.T.state = 'paused';
      await rig.run(8000, function (r) { return real.modes.mode === 'asleep' && !real.isActive(); });
      await rig.run(1000);
    } else {
      rig.T.state = 'running';
      await rig.run(6000);
      if (state === 'full') { real.modeSetting = 'full'; await rig.run(500); }
    }
    return rig;
  }

  /** The motions, each from t0 on (ms on the rig's clock). */
  function motionOf(kind, t0) {
    if (kind === 'lean 5' || kind === 'lean 30') {
      var rate = (kind === 'lean 5' ? 5 : 30) * DEG / 1000;
      return { tilt: function (now) { return now <= t0 ? 0 : Math.min(60 * DEG, rate * (now - t0)); }, motion: function (t) { return { fx: 0, fy: 0, w: t > t0 ? rate * 1000 : 0 }; } };
    }
    var g = kind === 'push' ? 0.1 : 0.5, hold = kind === 'push' ? 400 : 50;
    return { tilt: null, motion: function (t) { var u = t - t0; return { fx: u > 0 && u <= hold ? g : 0, fy: 0, w: 0 }; } };
  }
  var MOTIONS = ['lean 5', 'lean 30', 'push', 'jolt'], STATES = ['asleep', 'calm', 'full'], PHASES = [0.05, 0.3, 0.55, 0.8];

  /**
   * One measurement: the glass in a state, the motion begun at a phase of a frame (0 to 1; 1 to 2:
   * a frame later). From the first sample that carries it: to the frame whose run used it, to the
   * first picture drawn from that run on, on screen; the pictures in the first 500 ms; the
   * substeps of the first run made; the time in each mode over the 700 ms.
   */
  async function measure(state, kind, phase, o) {
    var rig = await glassIn(state, o), real = rig.real;
    var tBegin = rig.V.perf + T60 * (2 + phase), m = motionOf(kind, tBegin), first = null;
    rig.onSample = function (tS, fx, fy, w, theta) { if (first === null && (fx !== 0 || fy !== 0 || w !== 0 || theta !== 0)) first = tS; };
    rig.tiltAt = m.tilt; rig.motion = m.motion; rig.record = true; rig.runs = [];
    var ms0 = Object.assign({}, real.modes.ms);
    await rig.run(700);
    // the first run with a substep whose field is not the field at rest, and the first picture from it on
    var G = real.Gg, moved = function (f) { return Math.abs(f.gravity[0]) > 1e-9 * G || Math.abs(f.omega) > 1e-12; };
    var after = rig.runs.filter(function (r) { return r.t >= first - 1e-6; });
    var hit = rig.runs.find(function (r) { return r.steps > 0 && r.fields.some(moved); });
    var pic = hit ? rig.runs.find(function (r) { return r.drawn && r.t >= hit.t; }) : null;
    var fullAt = rig.runs.find(function (r) { return r.t >= first - 1e-6 && r.mode === 'full'; });
    return { toRun: hit ? Math.max(0, hit.t - first) : Infinity, toScreen: pic ? pic.shown - first : Infinity,
      pictures: rig.runs.filter(function (r) { return r.drawn && r.t > first && r.t <= first + 500; }).length,
      firstSteps: after.length ? after[0].steps : -1, fullAfter: fullAt ? Math.max(0, fullAt.t - first) : Infinity, why: hit ? hit.why : '',
      full: real.modes.ms.full - ms0.full, calm: real.modes.ms.calm - ms0.calm, asleep: real.modes.ms.asleep - ms0.asleep };
  }
  /** Every state and motion at every phase: { 'asleep push': { toRun: [lo, hi], toScreen, pictures, firstSteps, fullAfter } }. */
  async function table(o) {
    var out = {};
    for (var si = 0; si < STATES.length; si++) for (var mi = 0; mi < MOTIONS.length; mi++) {
      var rs = [], phases = STATES[si] === 'calm' ? PHASES.concat(PHASES.map(function (p) { return p + 1; })) : PHASES;
      for (var pi = 0; pi < phases.length; pi++) rs.push(await measure(STATES[si], MOTIONS[mi], phases[pi], o));
      var span = function (k) { var v = rs.map(function (r) { return r[k]; }); return [Math.min.apply(null, v), Math.max.apply(null, v)]; };
      out[STATES[si] + ' ' + MOTIONS[mi]] = { toRun: span('toRun'), toScreen: span('toScreen'), pictures: span('pictures'), firstSteps: span('firstSteps'), fullAfter: span('fullAfter'), why: rs[0].why };
    }
    return out;
  }
  function say(name, tb) {
    log('  ' + name + ' (ms from the first sample that carries the motion; lowest to highest over the phases):');
    log('    ' + 'state, motion'.padEnd(17) + 'to the run'.padEnd(16) + 'on screen'.padEnd(16) + 'pictures in 0.5 s'.padEnd(19) + 'full after'.padEnd(16) + 'the first run\'s substeps');
    Object.keys(tb).forEach(function (k) {
      var r = tb[k], two = function (v) { return (f1(v[0]) + ' to ' + f1(v[1])).padEnd(16); };
      log('    ' + k.padEnd(17) + two(r.toRun) + two(r.toScreen) + (r.pictures[0] + ' to ' + r.pictures[1]).padEnd(19) + two(r.fullAfter) + r.firstSteps[0] + ' to ' + r.firstSteps[1]);
    });
  }

  /* ------------------------------------------------------------------------------------ *
   *  1, 2. From a sample to the sand's answer; the control on the old modes
   * ------------------------------------------------------------------------------------ */
  var OLD_MODES = await engineWith({ 'modes.mjs': fs.readFileSync(path.join(__dirname, 'lib', 'realsand-modes-old.mjs'), 'utf8') });
  var now1 = await table({ chip: LIGHT }), now2 = await table({ chip: BUSY }), old1 = await table({ chip: LIGHT, mods: OLD_MODES.RS }), old2 = await table({ chip: BUSY, mods: OLD_MODES.RS });
  say('the engine, the light chip', now1); say('the engine, the busy chip', now2);
  say('control, the modes as until 2026-12, the light chip', old1); say('control, the busy chip', old2);
  var EPS = 0.01, quick = [], slowOnes = [];
  STATES.forEach(function (s) { ['lean 30', 'push', 'jolt'].forEach(function (m) { quick.push(s + ' ' + m); }); slowOnes.push(s + ' lean 5'); });
  var worst = function (tb, keys, k) { return Math.max.apply(null, keys.map(function (x) { return tb[x][k][1]; })); };
  var least = function (tb, keys, k) { return Math.min.apply(null, keys.map(function (x) { return tb[x][k][0]; })); };
  check(worst(now1, quick, 'toRun') <= STEP_MS + EPS && worst(now2, quick, 'toRun') <= STEP_MS + EPS,
    'a push of 0.1 g, a jolt of 0.5 g and a lean at 30 degrees a second are answered in the frame their first sample comes, asleep, calm and full alike: the run that uses it at most ' +
    f1(worst(now1, quick, 'toRun')) + ' ms after the sample (one app step, 8.3) on the light chip, ' + f1(worst(now2, quick, 'toRun')) + ' on the busy one');
  check(worst(now1, quick, 'toScreen') <= 1.5 * T60 + EPS && worst(now2, quick, 'toScreen') <= 1.5 * T60 + EPS && least(now1, quick, 'pictures') >= 29 && least(now2, quick, 'pictures') >= 29,
    '... and on screen within ' + f1(worst(now1, quick, 'toScreen')) + ' ms on the light chip and ' + f1(worst(now2, quick, 'toScreen')) + ' on the busy one (the sample\'s age and one refresh: 25), at ' +
    2 * least(now1, quick, 'pictures') + ' pictures a second or more over the first half second (' + 2 * least(now2, quick, 'pictures') + ' on the busy chip)');
  check(now1['asleep lean 5'].toRun[1] <= 2.5 * T60 + EPS && now1['calm lean 5'].toRun[1] <= STEP_MS + EPS && now1['calm lean 5'].fullAfter[1] <= 60 && now1['full lean 5'].toRun[1] <= STEP_MS + EPS &&
    now1['asleep lean 5'].why === 'lean' && now1['calm lean 5'].toScreen[1] <= 2.5 * T60 + EPS && now1['calm lean 5'].pictures[0] >= 28,
    'a lean at 5 degrees a second (the hand\'s sway until it has gone 0.15 degree in 50 ms) wakes a glass asleep ' + f1(now1['asleep lean 5'].toRun[1]) + ' ms after its first sample (<= 41.7); a calm glass has that sample in its sand ' +
    f1(now1['calm lean 5'].toRun[1]) + ' ms after it, on screen within ' + f1(now1['calm lean 5'].toScreen[1]) + ' ms (calm\'s next picture), and is full after ' + f1(now1['calm lean 5'].fullAfter[1]) + ' ms (' + 2 * now1['calm lean 5'].pictures[0] + ' pictures a second over the first half second)');
  check(old1['asleep push'].toRun[0] >= 290 && old1['asleep lean 5'].toRun[0] >= 200 && old1['asleep lean 30'].toRun[0] >= 40 && old1['calm push'].pictures[1] <= 23 && old1['calm push'].fullAfter[0] >= 290 &&
    old1['calm lean 5'].fullAfter[0] === Infinity && old1['calm lean 5'].pictures[1] <= 16 && old1['calm push'].toRun[1] >= 1.5 * T60 - EPS && old2['calm jolt'].toScreen[0] >= 2 * T60 - EPS,
    'control, the modes as they were until 2026-12: asleep, the push is answered after ' + f1(old1['asleep push'].toRun[0]) + ' ms, the slow lean after ' + f1(old1['asleep lean 5'].toRun[0]) + ', the fast one after ' + f1(old1['asleep lean 30'].toRun[0]) +
    '; calm, a sample waits up to ' + f1(old1['calm push'].toRun[1]) + ' ms for its run, the push is drawn at ' + 2 * old1['calm push'].pictures[1] + ' pictures a second over its first half second (full after ' + f1(old1['calm push'].fullAfter[0]) +
    ' ms) and the slow lean at ' + 2 * old1['calm lean 5'].pictures[1] + ', never full; on the busy chip a jolt out of calm is on screen ' + f1(old2['calm jolt'].toScreen[0]) + ' to ' + f1(old2['calm jolt'].toScreen[1]) + ' ms after its sample (today ' +
    f1(now2['calm jolt'].toScreen[0]) + ' to ' + f1(now2['calm jolt'].toScreen[1]) + ')');

  /* ------------------------------------------------------------------------------------ *
   *  3. The first run after a wake
   * ------------------------------------------------------------------------------------ */
  var NO_CLAMP = await engineWith(null, [['app-sand.mjs', 'dtReal = Math.min(dtReal, this._displayMs() / 1000);', ''], ['app-sand.mjs', 'this._lastRunPerf = now - 1000 * dtReal;', '']]);
  var wakeNow = worst(now1, ['asleep lean 5', 'asleep lean 30', 'asleep push', 'asleep jolt'], 'firstSteps');
  var ctl3 = await measure('asleep', 'lean 30', 0.3, { mods: NO_CLAMP.RS });
  check(NO_CLAMP.found && wakeNow <= 8 && now1['asleep push'].firstSteps[1] <= 5 && ctl3.firstSteps === 24,
    'the first run after a wake is the frame\'s own time, however long the glass slept with its frames not run: ' + wakeNow + ' substeps at most (a push: ' + now1['asleep push'].firstSteps[0] + ' to ' + now1['asleep push'].firstSteps[1] +
    ', the time since its first sample); control, a copy of the engine without that rule: ' + ctl3.firstSteps + ' substeps, 50 ms of sand in one command buffer');

  /* ------------------------------------------------------------------------------------ *
   *  4. The last substep of every run takes the newest sample
   * ------------------------------------------------------------------------------------ */
  async function lastSubstep(state) {
    var rig = await glassIn(state), real = rig.real, t0L = rig.V.perf + 50, rate = 20 * DEG / 1000, off = 0, n = 0, leans = {};
    rig.tiltAt = function (now) { return now <= t0L ? 0 : rate * (now - t0L); };
    rig.motion = function (t) { return { fx: 0, fy: 0, w: t > t0L ? rate * 1000 : 0 }; };
    rig.record = true; rig.runs = [];
    var frame = rig.frame;
    rig.frame = function (dt) { frame(dt); leans[rig.V.perf.toFixed(3)] = real.tilt; };
    await rig.run(600);
    rig.runs.forEach(function (r) {
      if (!r.steps || r.t <= t0L + 20) return;
      var f = r.fields[r.fields.length - 1], lean = Math.atan2(f.gravity[0], -f.gravity[1]);
      n++; off = Math.max(off, Math.abs(lean - leans[r.t.toFixed(3)]) / DEG);
    });
    return { n: n, off: off };
  }
  var lsF = await lastSubstep('full'), lsC = await lastSubstep('calm');
  check(lsF.n >= 30 && lsF.off < 1e-9 && lsC.n >= 30 && lsC.off < 1e-9,
    'every run\'s last substep takes the newest sample: through a lean at 20 degrees a second its gravity is the frame\'s own lean, in each of ' + lsF.n + ' runs begun full and ' + lsC.n + ' begun calm (the most it is off: ' +
    Math.max(lsF.off, lsC.off).toExponential(1) + ' degree)');

  /* ------------------------------------------------------------------------------------ *
   *  5. wakeAll alone: the frames not run, no motion felt
   * ------------------------------------------------------------------------------------ */
  async function leanOnly(tiltOf, ms) {
    var rig = await glassIn('asleep'), real = rig.real, t0W = rig.V.perf, runs0 = rig.solver.runs, wokeAt = null, why = '';
    rig.tiltAt = function (now) { return tiltOf(now - t0W); };
    await rig.run(ms, function () { if (wokeAt === null && rig.solver.runs > runs0) { wokeAt = rig.V.perf - t0W; why = real.modes.why; } return wokeAt !== null; });
    return { wokeAt: wokeAt, why: why, framesRun: rig.framesRun };
  }
  var wTurn = await leanOnly(function (u) { return u <= 100 ? 0 : 30 * DEG / 1000 * (u - 100); }, 1000);
  var wSway = await leanOnly(function (u) { return 0.5 * DEG * Math.sin(2 * Math.PI * u / 2000); }, 10000);
  var wSlow = await leanOnly(function (u) { return 0.5 * DEG / 1000 * u; }, 4000);
  check(wTurn.wokeAt !== null && wTurn.wokeAt <= 100 + T60 + EPS && wTurn.why === 'lean' && wSway.wokeAt === null && wSlow.wokeAt > 2000 && wSlow.wokeAt <= 2000 + 2 * T60 && wSlow.why === 'lean since asleep',
    'wakeAll alone (a lean with no motion felt, the glass\'s frames not run): a turn at 30 degrees a second wakes it at its first frame (' + f1(wTurn.wokeAt - 100) + ' ms after it began: ' + wTurn.why +
    '), the hand\'s sway (0.5 degree either way in 2 s, for 10 s) never, a lean at 0.5 degree a second once it has passed 1 degree (after ' + f1(wSlow.wokeAt) + ' ms: ' + wSlow.why + ')');

  /* ------------------------------------------------------------------------------------ *
   *  6. What it costs, by the modes' own account
   * ------------------------------------------------------------------------------------ */
  /** A glass over ms with the motion and lean given: the time in each mode, the runs and the pictures, from 4.5 s on (the run's start is over). */
  async function account(state, ms, motion, tiltOf, mods) {
    var rig = makeRig({ mods: mods }), real = await rig.attach();
    rig.T.state = state;
    await rig.run(4500);
    var t0A = rig.V.perf, m0 = Object.assign({}, real.modes.ms), runs0 = rig.solver.runs, pics0 = rig.grains.draws;
    rig.motion = motion ? function (t) { return motion(t - t0A); } : null;
    rig.tiltAt = tiltOf ? function (now) { return tiltOf(now - t0A); } : null;
    await rig.run(ms);
    var m = real.modes.ms;
    return { full: m.full - m0.full, calm: m.calm - m0.calm, asleep: m.asleep - m0.asleep, runs: rig.solver.runs - runs0, pictures: rig.grains.draws - pics0, s: ms / 1000 };
  }
  // the lab's tremor (tools/test/lab-timer.test.js): 0.02 g, 0.2 rad/s, 2 rad/s2, and a sway of 0.57 degree
  var hand = function (u) { return { fx: 0.02 + 0.01 * Math.sin(u / 50), fy: 0, w: 0.2 * Math.sin(u / 80), al: 2 * Math.cos(u / 80) }; };
  var sway = function (u) { return 0.01 * Math.sin(u / 300); };
  var pushes = function (u) { var v = u % 10000; return { fx: v > 5000 && v <= 5400 ? 0.1 : 0, fy: 0, w: 0 }; };
  var lean5 = function (u) { return u <= 1000 ? 0 : u <= 3000 ? 5 * DEG / 1000 * (u - 1000) : 10 * DEG; };
  var lean5w = function (u) { return { fx: 0, fy: 0, w: u > 1000 && u <= 3000 ? 5 * DEG : 0 }; };
  var acct = {};
  for (var which = 0; which < 2; which++) {
    var modsA = which ? OLD_MODES.RS : null, key = which ? 'old' : 'now';
    acct[key] = {
      still: await account('running', 20000, null, null, modsA), stillPaused: await account('paused', 20000, null, null, modsA),
      hand: await account('running', 20000, hand, sway, modsA), handPaused: await account('paused', 20000, hand, sway, modsA),
      pushes: await account('running', 60000, pushes, null, modsA), lean: await account('running', 8000, lean5w, lean5, modsA)
    };
  }
  var A = acct.now, B = acct.old, same = function (a, b) { return Math.abs(a.full - b.full) <= T60 + EPS && Math.abs(a.calm - b.calm) <= T60 + EPS && Math.abs(a.asleep - b.asleep) <= T60 + EPS; };
  var modesTxt = function (a) { return 'full ' + f1(a.full / 1000) + ' s, calm ' + f1(a.calm / 1000) + ', asleep ' + f1(a.asleep / 1000); };
  // (a paused glass left alone: asleep, and the app runs none of its frames, so no time is counted in any mode)
  check(same(A.still, B.still) && A.still.calm >= 19900 && A.still.pictures <= 30.5 * A.still.s && B.still.pictures <= 30.5 * B.still.s && A.still.pictures >= 29.5 * A.still.s &&
    A.stillPaused.runs === 0 && B.stillPaused.runs === 0 && A.stillPaused.pictures === 0 && A.stillPaused.full + A.stillPaused.calm === 0,
    'a phone lying still costs what it did: a running glass ' + modesTxt(A.still) + ' of 20 s (the old modes: ' + modesTxt(B.still) + '), ' + f1(A.still.pictures / A.still.s) + ' pictures a second (' + f1(B.still.pictures / B.still.s) +
    '); a paused one asleep, ' + A.stillPaused.runs + ' runs and ' + A.stillPaused.pictures + ' pictures in 20 s (' + B.stillPaused.runs + ')');
  check(same(A.hand, B.hand) && same(A.handPaused, B.handPaused) && A.hand.calm >= 19900 && A.handPaused.asleep >= 16000,
    'so does a phone held in a still hand (0.02 g, 0.2 rad/s, 2 rad/s2, a sway of 0.57 degree): running, ' + modesTxt(A.hand) + ' of 20 s (the old modes: ' + modesTxt(B.hand) + '); paused, ' + modesTxt(A.handPaused) + ' (' + modesTxt(B.handPaused) + ')');
  var morePush = A.pushes.full - B.pushes.full, moreLean = A.lean.full - B.lean.full;
  check(morePush > 6 * 250 && morePush <= 6 * 320 && B.lean.full <= T60 && A.lean.full >= 3900 && A.lean.full <= 4000 + 2 * T60,
    'a hand that moves pays for the answer: a push of 0.1 g for 0.4 s every 10 s for a minute, ' + f1(A.pushes.full / 1000) + ' s full where the old modes gave ' + f1(B.pushes.full / 1000) + ' (' + f1(morePush / 6) +
    ' ms more a push: the 0.3 s they waited); a lean at 5 degrees a second for 2 s, ' + f1(A.lean.full / 1000) + ' s full (the lean and 2 s after) where the old modes stayed calm (' + f1(B.lean.full / 1000) + ' s)');
  log('  calm\'s runs: ' + f1(A.still.runs / A.still.s) + ' a second of 8 substeps, a picture with every other (the old calm: ' + f1(B.still.runs / B.still.s) + ' a second of 16, each with its picture)');

  /* ------------------------------------------------------------------------------------ *
   *  7. The sand's time against real time, on chips with and without room
   * ------------------------------------------------------------------------------------ */
  /** A running glass in a mode for 12 s, measured over the last 8: k display frames of work a frame of 8 substeps. */
  async function pace(k, report, mode, o) {
    o = o || {};
    var rig = makeRig({ chip: chipOf(k), report: report, noise: !!o.noise, mods: o.mods }), real = await rig.attach();
    rig.T.state = 'running'; real.modeSetting = mode; rig.missed = o.missed || 0;
    await rig.run(4000);
    rig.record = true; rig.runs = [];
    var s0 = real.simTime, p0 = rig.V.perf, skips0 = real.n.skips, b0 = real._behind;
    await rig.run(8000);
    var secs = (rig.V.perf - p0) / 1000, st = real.stats();
    var lags = rig.runs.filter(function (r) { return r.drawn; }).map(function (r) { return (r.shown - r.t) / T60; }).sort(function (a, b) { return a - b; });
    // what the chip can give of the base rate: its substeps in a display frame less the frame's own work and the
    // millisecond before the commit (told at the refresh, a frame's work must end inside one: whole substeps)
    var chip = chipOf(k), fit = (T60 - chip.F - chip.D - 1) / chip.c;
    return { ratio: (real.simTime - s0) / secs, said: st.ratio, skips: real.n.skips - skips0, behind: real._behind - b0, secs: secs, lag: lags[lags.length >> 1], lag95: lags[Math.floor(lags.length * 0.95)],
      lagMax: lags[lags.length - 1], late2: lags.filter(function (x) { return x > 1.5; }).length / lags.length, can: Math.min(1, (report === 'vsync' ? Math.floor(fit - 0.5 / chip.c) : fit) / 8), pictures: lags.length / secs, peak: real.pace.peakInflight, budget: st.budget };
  }
  var REPORTS = ['prop', 'floor', 'vsync'], roomOk = true, roomTxt = [], slowOk = true, slowTxt = [];
  for (var ri = 0; ri < REPORTS.length; ri++) {
    for (var ki = 0; ki < 2; ki++) {
      var kR = [0.5, 0.85][ki], pf = await pace(kR, REPORTS[ri], 'full', { noise: true }), pc = await pace(kR, REPORTS[ri], 'calm', { noise: true });
      if (!(pf.ratio >= 0.99 && pf.skips === 0 && pf.lagMax <= 1 + 1e-6 && pc.ratio >= 0.99 && pc.skips === 0 && pc.lagMax <= 1 + 1e-6 && pc.pictures <= 30.5 && Math.abs(pf.said - pf.ratio) <= 0.02)) roomOk = false;
      roomTxt.push(kR + ' ' + REPORTS[ri] + ': full ' + f2(pf.ratio) + ', calm ' + f2(pc.ratio) + ', ' + (pf.skips + pc.skips) + ' skipped, a picture ' + f1(pf.lagMax) + ' and ' + f1(pc.lagMax) + ' refreshes after its run at most');
    }
    for (ki = 0; ki < 2; ki++) {
      var kS = [1.5, 2.5][ki], ps = await pace(kS, REPORTS[ri], 'full', { noise: true });
      var lost = (1 - ps.ratio) * ps.secs;
      if (!(ps.ratio >= 0.75 * ps.can && ps.ratio <= ps.can + 0.02 && Math.abs(ps.said - ps.ratio) <= 0.06 && ps.lag <= 1 + 1e-6 && ps.lag95 <= 2 + 1e-6 && ps.peak <= 2 && Math.abs(ps.behind - lost) <= 0.1 * lost + 0.05)) slowOk = false;

      slowTxt.push(kS + ' ' + REPORTS[ri] + ': ' + f2(ps.ratio) + ' of real time (the chip can give ' + f2(ps.can) + '; the report says ' + f2(ps.said) + ', and ' + f2(ps.behind) + ' s lost of ' + f2(lost) + '), ' + ps.skips +
        ' frames skipped in ' + f1(ps.secs) + ' s, a picture ' + f1(ps.lag) + ' refreshes after its run (95 %: ' + f1(ps.lag95) + ')');
    }
  }
  roomTxt.forEach(function (s) { log('  room: ' + s); }); slowTxt.forEach(function (s) { log('  none: ' + s); });
  check(roomOk, 'a chip with room (a frame\'s work 0.5 and 0.85 of a display frame; told done as it is, a frame after the commit, or at the refresh, with jitter): the sand runs at real time (0.99 or more), full and calm, no frame skipped, every picture on screen at the next refresh, the report\'s ratio within 0.02');
  check(slowOk, 'a chip without room (1.5 and 2.5 display frames of work a frame): the sand runs at 0.75 or more of what the chip can give and never more, a picture one refresh after its run (the median; 95 % within two), at most 2 frames in flight, and the report says so (stats().ratio within 0.06 of the true ratio, behindS the time lost within a tenth)');
  var jit = await pace(0.85, 'floor', 'full', { noise: true, missed: 0.02 });
  check(jit.ratio >= 0.9 && jit.lag <= 1 + 1e-6, 'with one animation frame in fifty dropped by the browser, on the busy chip: ' + f2(jit.ratio) + ' of real time (>= 0.9), ' + jit.skips + ' frames skipped, the budget ' + jit.budget + ' substeps a frame');
  // two frames in flight, not one (realsand/pace.mjs QUEUE_DEFAULT): a copy of the engine with one, on each chip
  var Q1 = await engineWith(null, [['app-sand.mjs', 'const QUEUE = QUEUE_DEFAULT;', 'const QUEUE = 1;']]), q1 = {}, q2 = {};
  for (ri = 0; ri < REPORTS.length; ri++) {
    q1[REPORTS[ri]] = [await pace(0.85, REPORTS[ri], 'full', { noise: true, mods: Q1.RS }), await pace(1.5, REPORTS[ri], 'full', { noise: true, mods: Q1.RS })];
    q2[REPORTS[ri]] = [await pace(0.85, REPORTS[ri], 'full', { noise: true }), await pace(1.5, REPORTS[ri], 'full', { noise: true })];
  }
  var qTxt = function (x) { return f2(x.ratio) + ' of real time, ' + f1(x.pictures) + ' pictures a second, ' + Math.round(100 * x.late2) + ' % of them two refreshes or more after their run'; };
  REPORTS.forEach(function (r) { [0, 1].forEach(function (i) { log('  queue, ' + [0.85, 1.5][i] + ' ' + r + ': two in flight ' + qTxt(q2[r][i]) + '; one ' + qTxt(q1[r][i])); }); });
  check(Q1.found && q1.floor[0].ratio < 0.2 && q1.vsync[0].ratio < 0.2 && q1.vsync[0].pictures <= 31 && q2.floor[0].ratio >= 0.99 && q2.vsync[0].ratio >= 0.99 &&
    Math.abs(q1.prop[0].ratio - q2.prop[0].ratio) < 0.01 && q1.prop[1].late2 < q2.prop[1].late2 && q1.prop[1].ratio < q2.prop[1].ratio,
    'two frames in flight, not one: with one, a chip that has room but tells its work done a frame after the commit runs the sand at ' + f2(q1.floor[0].ratio) + ' of real time (at the refresh: ' + f2(q1.vsync[0].ratio) + ', ' +
    f1(q1.vsync[0].pictures) + ' pictures a second), where two give ' + f2(q2.floor[0].ratio) + '; where it tells at once, one changes nothing with room, and without (1.5 frames of work) has ' + Math.round(100 * q1.prop[1].late2) +
    ' % of the pictures two refreshes after their run where two have ' + Math.round(100 * q2.prop[1].late2) + ' %, at ' + f2(q1.prop[1].ratio) + ' of real time for ' + f2(q2.prop[1].ratio));
  var calmOld = await pace(0.85, 'prop', 'calm', { mods: OLD_MODES.RS }), calmNow = await pace(0.85, 'prop', 'calm');
  check(calmNow.lagMax <= 1 + 1e-6 && calmOld.lag >= 2 - 1e-6 && Math.abs(calmNow.pictures - calmOld.pictures) <= 0.5,
    'calm on the busy chip: every picture on screen ' + f1(calmNow.lagMax) + ' refresh after its run, ' + f1(calmNow.pictures) + ' pictures a second; control, calm as it was (16 substeps with each picture, 1.6 display frames of work): ' + f1(calmOld.lag) + ' refreshes after, ' + f1(calmOld.pictures) + ' pictures a second');

  /* ------------------------------------------------------------------------------------ *
   *  8. The report
   * ------------------------------------------------------------------------------------ */
  var rigR = await glassIn('asleep'), realR = rigR.real, mR = motionOf('push', rigR.V.perf + 40);
  rigR.motion = mR.motion;
  await rigR.run(500);
  var stR = realR.stats();
  check(stR.n.wakes === 1 && stR.mode === 'full' && !!stR.modeMs && stR.modeMs.full > 400 && typeof stR.modeMs.calm === 'number' && typeof stR.modeMs.asleep === 'number' &&
    typeof stR.peakInflight === 'number' && typeof stR.overran === 'number' && typeof stR.ratio === 'number' && typeof stR.behindS === 'number' && typeof stR.n.skips === 'number' && typeof stR.n.calmSkips === 'number',
    'the report (stats(), what ?debug=sand copies) carries the time in each mode (full ' + Math.round(stR.modeMs.full) + ' ms, calm ' + Math.round(stR.modeMs.calm) + ', asleep ' + Math.round(stR.modeMs.asleep) + '), the wakes (' + stR.n.wakes +
    '), the mode and why (' + stR.mode + ', ' + stR.why + '), the frames in flight at most (' + stR.peakInflight + '), those told done late (' + stR.overran + '), sim/real, the time lost and the frames skipped');

  log('realsand-latency: ' + (failures ? failures + ' of ' + count + ' checks FAILED' : 'all ' + count + ' checks passed') + ' (' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)');
  process.exit(failures ? 1 : 0);
})().catch(function (e) { console.log('FAIL  ' + (e && e.stack || e)); process.exit(1); });
