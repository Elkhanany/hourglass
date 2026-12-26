#!/usr/bin/env node
/*
 * The sand lab's Timer arithmetic (lab/sand/timer.mjs) in Node, without a browser: the app's
 * amounts and clock, and the power modes, as the page runs them.
 *
 * Checks: the amounts are the app's square-root rule on the app's phone glass (the design's
 * table: 10 s 1,155 grains, 1 minute 2,830, 5 minutes 6,327, 10 minutes 8,948, 25 minutes
 * 14,148, 60 minutes and longer 21,917); the clock (calibrate, topAt, remAt) agrees with the
 * valve test's model of app.js (tools/test/lib/realsand-plant.js) and runs from N grains to 0;
 * the target with the breathing averages out and ends at 0. The modes: a run starts full (its
 * first 2 s, and 2 s after), then is calm; the tail and the end are full; felt motion counts
 * above the design's thresholds (0.05 g, 0.5 rad/s, 5 rad/s^2) in the frame it comes, and so
 * does a lean that changes by 0.15 degree within 50 ms, with full kept 2 s after, while a
 * phone held still in the hand stays calm (from 2026-12; the control is the chooser as it was,
 * lib/realsand-modes-old.mjs: motion held 0.3 s, a lean of 3 degrees in 0.5 s); calm only while
 * auto Hz is at the base rate; a still glass that is not running falls asleep after 0.5 s and
 * wakes at a touch, in its own frame when leaned 5 degrees or turned at 2 rad/s, or tilted at 0.5
 * degree a second (past 1 degree since it fell asleep, within 2.5 s), and in its own frame at
 * felt motion: 0.35 g for a frame or a peak of 0.5 g between frames (a jolt by name), 0.25 g and
 * the hand's jitter at 0.25 g (felt motion), not 0.04 g; the heat guard drops a
 * full glass slower than 0.6 of real time to calm after 20 s in a row (not after 19, and not
 * counting across calm frames), only in auto; the burst's cost removes a submit's fixed latency.
 *
 *   node tools/test/lab-timer.test.js
 */
'use strict';
var path = require('path');
var plant = require('./lib/realsand-plant.js');
var t0 = Date.now(), count = 0, failures = 0;
function log(s) { console.log(s); }
function f0(x) { return isFinite(x) ? String(Math.round(x)) : String(x); }
function check(ok, what) { count++; if (!ok) failures++; log((ok ? 'ok    ' : 'FAIL  ') + what); }
var TAU9 = 2 * Math.PI * 9;

(async function () {
  var T = await import(path.join(__dirname, '..', '..', 'lab', 'sand', 'timer.mjs'));
  var OLD = await import(path.join(__dirname, 'lib', 'realsand-modes-old.mjs'));

  /* ---- amounts ---- */
  var want = { 10e3: 1155, 60e3: 2830, 300e3: 6327, 600e3: 8948, 1500e3: 14148, 3600e3: 21917, 5999e3: 21917 };
  var got = Object.keys(want).map(function (ms) { return [ms, T.grainsFor(+ms), want[ms]]; });
  check(got.every(function (g) { return g[1] === g[2]; }), 'the amounts are the app\'s square-root rule on its phone glass: ' + got.map(function (g) { return (g[0] / 1000) + ' s ' + g[1]; }).join(', '));
  check(T.TIMERS.map(function (t) { return t.id; }).join() === '10s,1m,10m,60m,60m-4,60m-30' && T.timerById('60m-4').amountMs === 3600e3 && T.timerById('60m-4').ms === 240e3,
    'the Timer offers 10 s, 1, 10 and 60 minutes, and the 60-minute amount timed to 4 or 30 minutes');

  /* ---- the clock ---- */
  var worst = 0, ends = true;
  [[10e3, 1155], [60e3, 2830], [240e3, 21917], [3600e3, 21917], [12e3, 2830]].forEach(function (c) {
    var a = T.makeClock(c[0], c[1]), b = plant.makeClock(c[0], c[1], 1);
    if (a.tailMs !== b.tailMs || a.tailGrains !== b.tailGrains) worst = Infinity;
    for (var rem = 0; rem <= c[0]; rem += c[0] / 997) {
      worst = Math.max(worst, Math.abs(a.topAt(rem) - b.topAt(rem)), Math.abs(a.remAt(a.topAt(rem)) - rem) / 1000);
    }
    if (Math.abs(a.topAt(c[0]) - c[1]) > 1e-6 || a.topAt(0) !== 0) ends = false;
  });
  check(worst < 1e-6 && ends, 'the clock agrees with the model of app.js (worst ' + worst.toExponential(1) + '), runs from N grains at the start to 0 at 00:00.0, and remAt inverts topAt');
  var clk = T.makeClock(60e3, 2830), dev = 0, nb = 0, last = -1;
  for (var now = 0; now < 60e3; now += 1000 / 60) {
    var rem = 60e3 - now, ideal = clk.topAt(rem), tg = T.targetAt(clk, rem, now);
    if (rem > clk.tailMs + 4200) { dev += tg - ideal; nb++; }
    last = tg;
  }
  check(Math.abs(dev / nb) < 0.02 * clk.rate && T.targetAt(clk, 0, 1234) === 0 && T.breathing(clk, clk.tailMs + 1000, 5) === 0,
    'the target breathes about the clock (mean ' + (dev / nb).toFixed(2) + ' grains off, the rate ' + clk.rate.toFixed(1) + ' a second), is still in the tail and 0 at 00:00.0');

  /* ---- the modes ---- */
  var F0 = { a: 0, w: 0, alpha: 0, lean: 0 };
  // run a sequence of frames through chooseMode; each step: { ms, o } with o merged into the defaults
  // (old: through the chooser as it was until 2026-12, for a control)
  function seq(steps, setting, old) {
    var M = old ? OLD : T, m = M.newModes();
    var t = 0, out = [];
    steps.forEach(function (s, si) {
      for (var k = 0; k < s.ms; k += 1000 / 60) {
        var o = Object.assign({ now: t, setting: setting || 'auto', busy: '', felt: F0, active: true, still: false, pending: false, ratio: 1, atBase: true }, s.o || {});
        if (typeof o.felt === 'function') o.felt = o.felt(t);
        out.push({ t: t, mode: M.chooseMode(m, o), why: m.why, step: si });
        t += 1000 / 60;
      }
    });
    out.m = m;
    return out;
  }
  function at(out, t) { for (var i = out.length - 1; i >= 0; i--) if (out[i].t <= t) return out[i]; return out[0]; }
  var r = seq([{ ms: 2000, o: { busy: 'start' } }, { ms: 6000 }, { ms: 1000, o: { busy: 'tail' } }, { ms: 2500 }]);
  check(at(r, 1000).mode === 'full' && at(r, 3900).mode === 'full' && at(r, 4100).mode === 'calm' && at(r, 7900).mode === 'calm' && at(r, 8500).mode === 'full' && at(r, 10900).mode === 'full' && at(r, 11400).mode === 'calm',
    'a run is full in its first 2 s and 2 s after, then calm; full again in the tail and 2 s after it');
  // a phone held in the hand: small tremor, under the thresholds; then a real move
  var hand = function (t) { return { a: 0.02 + 0.01 * Math.sin(t / 50), w: 0.2 * Math.sin(t / 80), alpha: 2 * Math.cos(t / 80), lean: 0.01 * Math.sin(t / 300) }; };
  var moved = [{ ms: 3000, o: { felt: hand } }, { ms: 250, o: { felt: { a: 0.08, w: 0, alpha: 0, lean: 0 } } }, { ms: 2500 }, { ms: 400, o: { felt: { a: 0.08, w: 0, alpha: 0, lean: 0 } } }];
  var r2 = seq(moved), r2o = seq(moved, 'auto', true);
  // (how long after the first frame of step si the first full frame comes, ms: 0 is that frame itself; the frames'
  // times are sums of sixtieths, so a step's first frame is found by its number, not by its time)
  var fullAfter = function (out, si) {
    var from = null;
    for (var i = 0; i < out.length; i++) { if (from === null && out[i].step === si) from = out[i].t; if (from !== null && out[i].mode === 'full') return out[i].t - from; }
    return Infinity;
  };
  var whyAfter = function (out, si) { for (var i = 0, on = false; i < out.length; i++) { on = on || out[i].step === si; if (on && out[i].mode === 'full') return out[i].why; } return ''; };
  var after = function (x) { return x === Infinity ? 'never' : x === 0 ? 'in its first frame' : 'after ' + f0(x) + ' ms'; };
  check(r2.slice(10, 180).every(function (x) { return x.mode === 'calm'; }) && r2o.slice(10, 180).every(function (x) { return x.mode === 'calm'; }),
    'a phone held still in the hand (0.02 g, 0.2 rad/s, 2 rad/s^2 of tremor, a sway of 0.57 degree) stays calm');
  check(fullAfter(r2, 1) === 0 && whyAfter(r2, 1) === 'felt motion' && at(r2, 5200).mode === 'full' && at(r2, 5300).mode === 'calm' && fullAfter(r2, 3) === 0 &&
    at(r2o, 3200).mode === 'calm' && at(r2o, 5000).mode === 'calm' && fullAfter(r2o, 3) >= 300 && fullAfter(r2o, 3) < 320,
    'felt motion over 0.05 g counts in the frame it comes (full ' + after(fullAfter(r2, 1)) + '), and full is kept 2 s after its last frame (0.25 s of it: full to 5.25 s, then calm); control, the chooser as it was: 0.25 s of it never counts, and 0.4 s only ' + after(fullAfter(r2o, 3)));
  var slowLean = function (t) { return { a: 0, w: 0, alpha: 0, lean: t < 1000 ? 0 : (t - 1000) / 1000 * 5 * Math.PI / 180 }; };
  var fastLean = [{ ms: 1000 }, { ms: 300, o: { felt: function (t) { return { a: 0, w: 0, alpha: 0, lean: (t - 1000) / 300 * 4 * Math.PI / 180 }; } } }, { ms: 200, o: { felt: { a: 0, w: 0, alpha: 0, lean: 4 * Math.PI / 180 } } }];
  var slowSeq = [{ ms: 1000 }, { ms: 2000, o: { felt: slowLean } }];
  var r3 = seq(fastLean), r3o = seq(fastLean, 'auto', true), r3s = seq(slowSeq), r3so = seq(slowSeq, 'auto', true);
  check(at(r3, 900).mode === 'calm' && fullAfter(r3, 1) <= 17 && whyAfter(r3, 1) === 'lean' && at(r3, 1400).mode === 'full' && fullAfter(r3s, 1) <= 34 && whyAfter(r3s, 1) === 'lean' &&
    fullAfter(r3o, 1) >= 200 && fullAfter(r3so, 1) === Infinity,
    'a lean that changes by 0.15 degree within 50 ms asks for full: one of 4 degrees in 0.3 s ' + after(fullAfter(r3, 1)) + ', one at 5 degrees a second ' + after(fullAfter(r3s, 1)) +
    '; control, the chooser as it was (3 degrees within 0.5 s): ' + after(fullAfter(r3o, 1)) + ', and the slow one ' + after(fullAfter(r3so, 1)));
  var r4 = seq([{ ms: 500 }, { ms: 1000, o: { atBase: false } }, { ms: 200 }]);
  check(at(r4, 400).mode === 'calm' && at(r4, 1000).mode === 'full' && at(r4, 1600).mode === 'calm', 'calm only while auto Hz is at the base rate, so a change of mode never changes the substep rate');
  var r5 = seq([{ ms: 1000, o: { active: false, still: true } }, { ms: 100, o: { active: false, still: true, busy: 'touched' } }, { ms: 2600, o: { active: false, still: true } }]);
  check(at(r5, 300).mode === 'calm' && at(r5, 900).mode === 'asleep' && at(r5, 1050).mode === 'full' && at(r5, 3000).mode === 'full' && at(r5, 3650).mode === 'asleep',
    'a still glass that is not running sleeps after 0.5 s; a touch wakes it to full, and it sleeps again 2.5 s after');
  // asleep, the phone moved: a lean of 5 degrees at once, a turn of 2 rad/s, a tilt of 0.5 degree a
  // second (design 9.1: more than 1 degree since it fell asleep, however slowly)
  var rest = { active: false, still: true };
  var leanTo = function (deg) { return { a: 0, w: 0, alpha: 0, lean: deg * Math.PI / 180 }; };
  var w1 = seq([{ ms: 1000, o: rest }, { ms: 1000, o: Object.assign({ felt: leanTo(5) }, rest) }]);
  var w2 = seq([{ ms: 1000, o: rest }, { ms: 1000, o: Object.assign({ felt: { a: 0, w: 2, alpha: 0, lean: 0 } }, rest) }]);
  var w3 = seq([{ ms: 1000, o: rest }, { ms: 4000, o: Object.assign({ felt: function (t) { return leanTo(0.5 * (t - 1000) / 1000); } }, rest) }]);
  var w2o = seq([{ ms: 1000, o: rest }, { ms: 1000, o: Object.assign({ felt: { a: 0, w: 2, alpha: 0, lean: 0 } }, rest) }], 'auto', true);
  var wk = [fullAfter(w1, 1), fullAfter(w2, 1), fullAfter(w3, 1)];
  check(at(w1, 900).mode === 'asleep' && wk[0] === 0 && wk[1] === 0 && wk[2] > 1950 && wk[2] <= 2500 && whyAfter(w3, 1) === 'lean since asleep' && fullAfter(w2o, 1) >= 300,
    'asleep, the glass wakes to full when it is leaned 5 degrees (' + after(wk[0]) + ') or turned at 2 rad/s (' + after(wk[1]) + '; the chooser as it was, the control: ' + after(fullAfter(w2o, 1)) +
    '), and when tilted slowly, at 0.5 degree a second, once past 1 degree since it fell asleep (' + after(wk[2]) + ')');
  // asleep, felt motion wakes it in its own frame, held or not (a flick is over before 0.3 s), as
  // does a push between two frames (peak): 0.3 g and more by the name of a jolt, less as felt
  // motion (until 2026-12 only a jolt woke it at once; 0.25 g for a frame, and the hand's jitter
  // at 0.25 g and 9 Hz, did not: the control); 0.04 g, under the threshold, does not
  var jolt = function (a, peak) { return { a: a, peak: peak, w: 0, alpha: 0, lean: 0 }; };
  var frameOf = function (a, peak) { return [{ ms: 1000, o: rest }, { ms: 1000 / 60, o: Object.assign({ felt: jolt(a, peak) }, rest) }, { ms: 500, o: rest }]; };
  var jitter = [{ ms: 1000, o: rest }, { ms: 2000, o: Object.assign({ felt: function (t) { return jolt(0.25 * Math.abs(Math.sin(TAU9 * t / 1000)), 0.25); } }, rest) }];
  var w4 = seq(frameOf(0.35, 0.35)), w5 = seq(frameOf(0, 0.5)), w6 = seq(jitter), w7 = seq(frameOf(0.25, 0.25)), w8 = seq(frameOf(0.04, 0.04));
  var w6o = seq(jitter, 'auto', true), w7o = seq(frameOf(0.25, 0.25), 'auto', true);
  var joltFrame = function (out) { for (var i = 1; i < out.length; i++) if (out[i].step === 1) return { before: out[i - 1], at: out[i] }; return null; };
  var j4 = joltFrame(w4), j5 = joltFrame(w5), j6 = joltFrame(w6), j7 = joltFrame(w7), j7o = joltFrame(w7o);
  var inOwn = function (j, why) { return j.before.mode === 'asleep' && j.at.mode === 'full' && j.at.why === why; };
  var asleepButStart = function (out) { return out.every(function (x) { return x.mode === 'asleep' || x.t < 900; }); };
  check(inOwn(j4, 'jolt') && inOwn(j5, 'jolt') && inOwn(j7, 'felt motion') && inOwn(j6, 'felt motion') && w6.every(function (x) { return x.why !== 'jolt'; }) && asleepButStart(w8) &&
    j7o.at.mode === 'asleep' && asleepButStart(w7o) && w6o.every(function (x) { return x.why !== 'jolt'; }) && fullAfter(w6o, 1) === Infinity,
    'asleep, felt motion wakes the glass in its own frame: 0.35 g for one frame (' + j4.at.mode + ', ' + j4.at.why + '), a peak of 0.5 g between two frames (' + j5.at.mode + ', ' + j5.at.why +
    '), 0.25 g for a frame (' + j7.at.mode + ', ' + j7.at.why + ') and the hand\'s jitter at 0.25 g (' + j6.at.why + ', never a jolt); 0.04 g does not; control, the chooser as it was: 0.25 g for a frame does not (' + j7o.at.mode +
    '), and the jitter ' + after(fullAfter(w6o, 1)) + ' (it is not held 0.3 s)');
  var r6 = seq([{ ms: 1000, o: { active: false, still: true, pending: true } }]);
  check(r6.every(function (x) { return x.mode !== 'asleep'; }), 'not asleep while a swap waits for its flip pass');
  var r7 = seq([{ ms: 19000, o: { busy: 'turning', ratio: 0.5 } }, { ms: 2000, o: { busy: 'turning', ratio: 0.5 } }, { ms: 1000 }]);
  check(at(r7, 18900).mode === 'full' && !at(r7, 18900).guard && at(r7, 20200).mode === 'calm' && at(r7, 20200).why === 'heat guard' && r7.m.guard && at(r7, 21500).mode === 'calm',
    'the heat guard: full under 0.6 of real time for 20 s drops to calm (not at 19 s), and stays calm');
  var r8 = seq([{ ms: 21000, o: { busy: 'turning', ratio: 0.5 } }], 'full');
  check(r8.every(function (x) { return x.mode === 'full'; }) && !r8.m.guard, 'the heat guard acts only in auto: a mode set by hand is kept');
  var r9 = seq([{ ms: 21000, o: { busy: 'turning', ratio: 0.7 } }]);
  check(!r9.m.guard, 'no heat guard at 0.7 of real time');
  // 20 s in a row: 5 s slow and full, 40 s calm, then slow and full again
  var r10 = seq([{ ms: 5000, o: { busy: 'turning', ratio: 0.5 } }, { ms: 40000, o: { ratio: 0.5 } }, { ms: 19500, o: { busy: 'turning', ratio: 0.5 } }, { ms: 1500, o: { busy: 'turning', ratio: 0.5 } }]);
  check(at(r10, 30000).mode === 'calm' && at(r10, 64400).mode === 'full' && r10.m.guard && Math.abs(r10.m.guardAt - 45000 - 20000) < 50,
    'the heat guard counts 20 s in a row: slow and full for 7 s, calm for 38 s, then slow and full again, it engages 20 s after the calm ends (at ' + f0(r10.m.guardAt / 1000) + ' s, not at once)');
  check(T.frameMsFor('calm', 1000 / 60) === 1000 / 30 && T.frameMsFor('calm', 1000 / 30) === 1000 / 30 && T.frameMsFor('full', 1000 / 60) === 1000 / 60,
    'calm draws 30 frames a second (every other frame of a 60 Hz display; every frame of a 30 Hz one)');

  /* ---- the burst ---- */
  var c = T.burstCost([10, 11, 9, 10.2], [46, 45.5, 47, 46.2], 24, 96);
  check(Math.abs(c - 0.5) < 0.01 && Math.abs(T.gpuShare(0.5, 480, 1, 60) - 0.30) < 1e-9, 'the burst: (median of 96 - median of 24) / 72 removes the fixed latency (0.5 ms a substep), and the share adds the frames\' drawing');

  log('lab-timer: ' + (failures ? failures + ' of ' + count + ' checks FAILED' : 'all ' + count + ' checks passed') + ' (' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)');
  process.exit(failures ? 1 : 0);
})().catch(function (e) { console.log('FAIL  ' + (e && e.stack || e)); process.exit(1); });
