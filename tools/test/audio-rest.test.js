/*
 * The sound of a rest (1.25.0), in the sound engine (sound/audio.js setRest, setRestSound,
 * prepareRest), each case rendered on an OfflineAudioContext in headless Chromium, 48 kHz stereo,
 * from seeded random numbers:
 *
 *  SOFT       outside a rest the two new paths are silent: restDuck and restSoft are exactly 0, and
 *             20 s of a running brook is what 9426982's engine makes, with no rest and after a rest
 *             has come and gone (at the identity tool's rule: within 80 dB); in a rest (Softer) the
 *             dry level glides to −10 dB with τ 1.5 s and the muffled copy in beside it, and back
 *             as the turn begins with τ 0.8 s, then exactly as it was; the context running again
 *             puts them where they should be at once; with no cancelAndHoldAtTime nothing throws
 *             and the glide is the same; Softer to Birds in a rest is heard at once; a change
 *             scheduled ahead (a hidden page) comes at its time, and ten calls make what one makes
 *  BIRDS      the birds' PCM (≤ 8 MB, the ambience's cap); routed to the compressor and the room,
 *             never to the stage, with Surround on (its water still or moving); their fade in (63 % at 1.0 s) and out
 *             (37 % at 0.5 s); Pause in a rest takes their course to 0, as the ambience's; the
 *             Ambience slider moves them; the eleven phrases all differ; the first and last 0.1 s
 *             of every slot silent; none made before the engine is ready, and any made set playing
 *             once it is (asked for before: made then)
 *  BIRD-GATE  450 s of the birds: never two phrases at once, each where the plan puts it in its slot
 *             and the heard slots 2, 3 or 4 apart, the gaps from start to start no cycle over 5
 *             minutes, the whole order the same again only at 429 s, and two renders the same samples
 *  BIRD-LVL   their 50 ms peak 12 ± 2 dB under the median of the five waters' long-term level at the
 *             same Ambience level; their phrases' spectral centroid 1.5 to 6 kHz; nothing above 7 kHz
 *             within 30 dB of their peak; the phrases made at 22.05 kHz and at 44.1 kHz agree within
 *             1 dB below 7 kHz (nothing folded down)
 *
 * Each check has a control: 9426982's engine (where it has no rest at all), 84f5fe1's (the birds
 * before this round's fixes), or a copy of this one with one change that undoes the part checked;
 * the same check must fail on it ("control failed as expected").
 *
 *   node tools/test/audio-rest.test.js [--port <n>] [--measure]      (default $PORT, else 8803)
 *                                     --measure: print the levels only (for setting BIRD.K)
 */
'use strict';
var fs = require('fs'), path = require('path');
var chromium = require('playwright').chromium;
var Server = require('./lib/static-server.js');
var paths = require('./lib/paths.js');
var base = require('./lib/base.js');
var ROOT = paths.ROOT, AUDIO = paths.script('audio.js');
var argv = process.argv.slice(2), PORT = +process.env.PORT || 8803, MEASURE = false;
for (var ai = 0; ai < argv.length; ai++) {
  if (argv[ai] === '--port') PORT = +argv[++ai];
  else if (argv[ai] === '--measure') MEASURE = true;
}
var ORIGIN = 'http://127.0.0.1:' + PORT;
var OLD = '9426982';
var PRE = '84f5fe1';                 // the engine before the sound round's fixes (the birds made before the engine was ready)

var count = 0, failures = 0;
function check(ok, what, detail) {
  count++; if (!ok) failures++;
  console.log((ok ? 'ok    ' : 'FAIL  ') + what + (detail ? '  — ' + detail : ''));
}
function control(failed, what, detail) { check(failed, what + ' — control failed as expected', (failed ? '' : 'passed under the control: ') + (detail || '')); }

/* ---- the engines: this one, 9426982's, and copies with one change each ------------------- */
var NOW_SRC = fs.readFileSync(path.join(ROOT, AUDIO), 'utf8');
var END = 'root.HourglassAudio = HourglassAudio;';
function named(src, name) {
  if (src.split(END).length !== 2) throw new Error('audio-rest: the engine does not end by setting root.HourglassAudio');
  return src.replace(END, 'root.' + name + ' = HourglassAudio;');
}
/** This engine with each [from, to] changed once (each `from` must be there exactly once). */
function copy(name, pairs) {
  var src = NOW_SRC;
  pairs.forEach(function (p) {
    if (src.split(p[0]).length !== 2) throw new Error('audio-rest: "' + p[0] + '" is not in ' + AUDIO + ' exactly once: the control ' + name + ' could not be made');
    src = src.replace(p[0], p[1]);
  });
  return named(src, name);
}
var COPIES = {
  // the rest's gains left on their asymptote: no exact value 8 τ on
  AsymRest: [['      if (!nx || end < nx[0]) g.setValueAtTime(s[1], Math.max(end, t));\n', '']],
  // cancelAndHoldAtTime called with no guard
  Unguarded: [['    if (g.cancelAndHoldAtTime) g.cancelAndHoldAtTime(t);\n    else { g.cancelScheduledValues(t); g.setValueAtTime(v, t); }', '    g.cancelAndHoldAtTime(t);']],
  // the memo blind to the mode: Softer to Birds in a rest is not heard until something else changes
  NoMode: [['w.mode === this.restSound', 'true']],
  // the context running again leaves the rest's gains as they were
  NoRestNow: [['      this._restNow();                 // (the rest', '      // (the rest']],
  // a schedule ahead ignored
  NoAhead: [['      if (at >= 0) segs.push([at, on ? 0 : inV, on ? tOut : tIn]);', '']],
  // the memo's schedule told apart on a quarter-second grid (not from the one that stands): an edge of it and two clocks a few ms apart
  Grid: [['Math.abs(at - w.at) < 0.25', 'Math.round(at * 4) === Math.round(w.at * 4)']],
  // the birds put on the stage's room when it is on
  BirdsOnStage: [['var bW = this._birdWet = G(BIRD.wet); this.birdEnd.connect(bW); bW.connect(this.conv);',
                  'var bW = this._birdWet = G(BIRD.wet); this.birdEnd.connect(bW); bW.connect(this.conv); this.__bw = bW;'],
                 ['    this._ambWet.disconnect(this.conv); this._ambWet.connect(S.conv);', '    this._ambWet.disconnect(this.conv); this._ambWet.connect(S.conv); if (this.__bw) { this.__bw.disconnect(this.conv); this.__bw.connect(S.conv); }']],
  // the birds' fades twice as slow
  SlowFade: [["tauIn: 1.0, tauOut: 0.5,\n", "tauIn: 2.0, tauOut: 1.0,\n"]],
  // the birds' course left open on Pause (the bus not followed)
  NoCourse: [["    if (this.birdCourse) this._set('birdC'", "    if (this.birdCourse && bo) this._set('birdC'"]],
  // the birds' level fixed, whatever the slider
  FixedLevel: [['var kb = birds ? BIRD.K * this._ambGain() : 0;', 'var kb = birds ? BIRD.K * 0.389 : 0;']],
  // two phrases the same
  SamePhrase: [['    for (k = 0; k < BIRD.phrases; k++) birdPhrase(sr, plan, k, L, R, Math.round((k * BIRD.slot + plan[k].at) * sr));',
                '    plan[3] = plan[1];\n    for (k = 0; k < BIRD.phrases; k++) birdPhrase(sr, plan, k, L, R, Math.round((k * BIRD.slot + plan[k].at) * sr));']],
  // every phrase at the same place in its slot (0.3 s in, as until this round): the gaps from start to start a cycle of four
  FixedAt: [['    out[k].at = U(BIRD.room, BIRD.slot - BIRD.room - (last.t + last.d));', '    out[k].at = 0.3;']],
  // each phrase pushed to the end of its slot: its last note runs into the slot's last 0.1 s (and the loop's seam)
  NoRoom: [['    out[k].at = U(BIRD.room, BIRD.slot - BIRD.room - (last.t + last.d));', '    out[k].at = BIRD.slot - 0.02 - (last.t + last.d);']],
  // the gate open in two slots side by side
  Adjacent: [['on: [0, 2, 5, 9]', 'on: [0, 1, 5, 9]']],
  // the gate as long as the phrases' loop: the same sequence every 33 s
  ShortGate: [['gateSr: 8000, gateSlots: 13,', 'gateSr: 8000, gateSlots: 11,']],
  // the birds 12 dB louder
  Loud: [['    K: ', '    K: 4 * ']],
  // no lowpass after the loop, and a 4th partial written whatever its pitch (folded down at 22.05 kHz)
  Folded: [['        if (w > 0) x += nt.h2', '        x += 0.3 * Math.sin(4 * ph) / Math.sqrt(1 + (4 * fi / BIRD.far) * (4 * fi / BIRD.far));\n        if (w > 0) x += nt.h2'],
           ['lp1.connect(lp2); lp2.connect(this.birdBus);', 'lp1.connect(lp2); g.disconnect(); g.connect(this.birdBus);']]
};

/* ---- in the page --------------------------------------------------------------------------- */
function pageCode() {
  var SR = 48000, realRandom = Math.random;
  function seeded(a) {
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  /**
   * One render of engine `E` (a global name), from a description:
   *   dur s; amb: an ambience running ('brook' …) or none; level: the Ambience level (0.5);
   *   mode: 'soft' | 'birds'; birds: the birds made at once; dry: the birds' room taken out;
   *   rest(t): whether the glass stands for a rest at t (each update, every 50 ms; none: never);
   *   acts: [[t, fn(a, t)]]; reads: [t] at which the gains are read; spatial: Surround on (its water still or moving).
   * Resolves to { L, R, reads: [{ t, duck, soft, bird, course, amb }] }.
   */
  function render(E, o) {
    var clock = 0;
    Math.random = seeded(o.seed || 7);
    performance.now = function () { return (clock += 0.05); };
    function restore() { Math.random = realRandom; delete performance.now; }
    var off = new OfflineAudioContext(2, Math.round(SR * o.dur), SR);
    Object.defineProperty(off, 'state', { get: function () { return 'running'; }, configurable: true });
    var a = new window[E]();
    a.ctx = off;
    a.volume = 0.8;
    if (o.before) o.before(a);
    a._finishPrep();
    a._build();
    if (o.mode && a.setRestSound) a.setRestSound(o.mode);
    if (o.birds) a._birdsNow();
    if (o.dry && a._birdWet) a._birdWet.gain.value = 0;
    if (o.amb) { a._makeAmbience(o.amb, 3); a.ambience = o.amb; }
    a.ambLevel = o.level != null ? o.level : 0.5;
    if (o.amb) a._startAmbience(o.amb, false);
    var reads = [], seen = {}, ev = [];
    function at(t, fn) {
      var q = Math.round(t * SR / 128);
      ev.push([q, fn]);
    }
    var step = 0.05, k;
    for (k = 1; !o.noUpdate && k * step < o.dur - 0.01; k++) {
      (function (tt) {
        at(tt, function (a2, t) {
          a2.update({ dt: step, flow: 0, impacts: 0, tail: 1, fill: 0.4, bottom: 6000, slides: 0, pouring: false, running: false, ambient: typeof o.ambient === 'function' ? o.ambient(t) : o.ambient !== false,
                      flipping: false, spin: 0, angle: 0, sim: null, rest: o.rest ? o.rest(t) : false });
        });
      })(k * step);
    }
    (o.acts || []).forEach(function (x) { at(x[0], x[1]); });
    (o.reads || []).forEach(function (t) {
      at(t, function (a2, tt) {
        var R = a2._rp;
        reads.push({ t: tt, duck: R ? R.duck.g.value : null, soft: R ? R.soft.g.value : null, bird: R ? R.bird.g.value : null,
                     course: a2.birdCourse ? a2.birdCourse.gain.value : null, amb: a2.ambBus.gain.value });
      });
    });
    // every event of one quantum in one suspension, in the order given (updates first)
    var byQ = {};
    ev.forEach(function (e) { (byQ[e[0]] = byQ[e[0]] || []).push(e[1]); });
    Object.keys(byQ).forEach(function (q) {
      off.suspend(q * 128 / SR).then(function () {
        var t = q * 128 / SR, chain = Promise.resolve();
        byQ[q].forEach(function (fn) { chain = chain.then(function () { return fn(a, t); }); });   // (an act may wait: the stage's room)
        chain.catch(function (e) { (window.__errs = window.__errs || []).push(String(e && e.message || e)); }).then(function () { off.resume(); });
      });
    });
    return off.startRendering().then(function (buf) {
      restore();
      return { L: buf.getChannelData(0), R: buf.getChannelData(1), reads: reads, a: a };
    }, function (e) { restore(); throw e; });
  }
  window.__render = render;
  function db(x) { return x > 0 ? 20 * Math.log10(x) : -200; }
  /** y against x over [t0, t1): how far apart (dB under x's level; −200 the same samples), x's level. */
  window.__apart = function (x, y, t0, t1) {
    var i0 = Math.floor(t0 * SR), i1 = Math.min(x.L.length, Math.floor(t1 * SR)), s = 0, d = 0, mx = 0, i, e, c, X = [x.L, x.R], Y = [y.L, y.R];
    for (c = 0; c < 2; c++) for (i = i0; i < i1; i++) { e = X[c][i] - Y[c][i]; s += X[c][i] * X[c][i]; d += e * e; if (Math.abs(e) > mx) mx = Math.abs(e); }
    return { db: +(10 * Math.log10(s / (2 * (i1 - i0)) || 1e-20)).toFixed(1), under: d > 0 ? +(10 * Math.log10(d / s)).toFixed(1) : -200, max: mx };
  };
  /** 50 ms RMS envelope (dB) of a render. */
  window.__env = function (x) {
    var n = Math.round(0.05 * SR), m = Math.floor(x.L.length / n), out = new Float32Array(m), i, j, s;
    for (i = 0; i < m; i++) {
      s = 0;
      for (j = i * n; j < (i + 1) * n; j++) s += (x.L[j] * x.L[j] + x.R[j] * x.R[j]) / 2;
      out[i] = db(Math.sqrt(s / n));
    }
    return out;
  };
  window.__rms = function (x, t0, t1) {
    var i0 = Math.floor(t0 * SR), i1 = Math.min(x.L.length, Math.floor(t1 * SR)), s = 0, i;
    for (i = i0; i < i1; i++) s += (x.L[i] * x.L[i] + x.R[i] * x.R[i]) / 2;
    return db(Math.sqrt(s / (i1 - i0)));
  };
  /** Power spectrum (dB) of `a` (rate sr) in bands of `bw` Hz from 0 to `top`, by FFTs of 4096 with a Hann window. */
  window.__spectrum = function (a, sr, bw, top, len) {
    var N = len || 4096, re = new Float64Array(N), im = new Float64Array(N), pw = new Float64Array(N / 2), i, j, k, frames = 0;
    for (var o = 0; o + N <= a.length; o += N / 2) {
      var e = 0;
      for (i = 0; i < N; i++) { re[i] = a[o + i] * (0.5 - 0.5 * Math.cos(2 * Math.PI * i / N)); im[i] = 0; e += re[i] * re[i]; }
      if (e < 1e-12) continue;
      // in-place radix-2
      for (i = 1, j = 0; i < N; i++) { var bit = N >> 1; for (; j & bit; bit >>= 1) j ^= bit; j ^= bit; if (i < j) { var tr = re[i]; re[i] = re[j]; re[j] = tr; } }
      for (var len = 2; len <= N; len <<= 1) {
        var ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
        for (i = 0; i < N; i += len) {
          var cr = 1, ci = 0;
          for (k = 0; k < len / 2; k++) {
            var ur = re[i + k], ui = im[i + k], vr = re[i + k + len / 2] * cr - im[i + k + len / 2] * ci, vi = re[i + k + len / 2] * ci + im[i + k + len / 2] * cr;
            re[i + k] = ur + vr; im[i + k] = ui + vi; re[i + k + len / 2] = ur - vr; im[i + k + len / 2] = ui - vi;
            var nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
          }
        }
      }
      for (i = 0; i < N / 2; i++) pw[i] += re[i] * re[i] + im[i] * im[i];
      frames++;
    }
    var nb = Math.floor(top / bw), out = new Float64Array(nb), f;
    for (i = 0; i < N / 2; i++) { f = i * sr / N; k = Math.floor(f / bw); if (k < nb) out[k] += pw[i] / Math.max(1, frames) / N; }
    return Array.prototype.map.call(out, function (v) { return v > 0 ? 10 * Math.log10(v) : -300; });
  };
}

/* ---- the cases ----------------------------------------------------------------------------- */
async function soft(P, E) {
  return P.evaluate(async function (E) {
    var R = window.__render, apart = window.__apart, out = {};
    window.__errs = [];
    // 20 s of a running brook: no rest; and a rest from 3 s to 8 s (Softer), then on
    var base = { dur: 24, amb: 'brook', reads: [0.5, 2.9, 3 + 1.5, 3 + 7, 11 + 0.8, 11 + 6.3, 11 + 6.5, 23.9] };
    var none = await R(E, Object.assign({}, base));
    var rested = await R(E, Object.assign({}, base, { rest: function (t) { return t >= 3 && t < 11; } }));
    var old = await R('HourglassAudioBase', Object.assign({}, base, { reads: [] }));
    var rd = function (x, t) { return x.reads.filter(function (q) { return Math.abs(q.t - t) < 0.003; })[0] || {}; };
    out.none = { apart: apart(old, none, 0, 24), last: rd(none, 23.9), first: rd(none, 0.5) };
    out.after = { apart: apart(old, rested, 18, 24), last: rd(rested, 23.9), back: rd(rested, 11 + 6.5), before: rd(rested, 11 + 6.3) };
    out.inRest = { tau: rd(rested, 4.5), at7: rd(rested, 10), out1: rd(rested, 11.8), pre: rd(rested, 2.9) };
    out.errs = window.__errs.slice();
    return out;
  }, E);
}
/** A read of an engine with no such gain (null) is NaN: it fails every comparison and prints. */
function nanned(m) {
  (function walk(o) { Object.keys(o || {}).forEach(function (k) { var v = o[k]; if (v && typeof v === 'object') walk(v); else if ((k === 'duck' || k === 'soft' || k === 'bird') && typeof v !== 'number') o[k] = NaN; }); })(m);
  return m;
}
function fx(v, d) { return typeof v === 'number' ? v.toFixed(d) : String(v); }
function softOk(m) {
  nanned(m);
  var D = Math.pow(10, -10 / 20) - 1, S = Math.pow(10, -10 / 20);
  var r = {};
  r.outside = { ok: m.none.first.duck === 0 && m.none.first.soft === 0 && m.none.last.duck === 0 && m.none.last.soft === 0 && m.none.apart.under <= -80 && m.none.apart.db > -60 && m.errs.length === 0,
                detail: 'no rest: restDuck ' + m.none.last.duck + ', restSoft ' + m.none.last.soft + ', against 9426982 ' + m.none.apart.under + ' dB under ' + m.none.apart.db + ' dBFS' };
  r.after = { ok: m.after.last.duck === 0 && m.after.last.soft === 0 && m.after.back.duck === 0 && m.after.back.soft === 0 && m.after.apart.under <= -80,
              detail: '8τ + 0.1 s after the turn: restDuck ' + m.after.back.duck + ', restSoft ' + m.after.back.soft + ' (just before: ' + (typeof m.after.before.duck === 'number' ? m.after.before.duck.toExponential(2) : String(m.after.before.duck)) + '); 18 to 24 s against 9426982 ' + m.after.apart.under + ' dB under' };
  var tauOk = Math.abs(m.inRest.tau.duck - D * (1 - Math.exp(-1))) < 0.02 && Math.abs(m.inRest.tau.soft - S * (1 - Math.exp(-1))) < 0.01;
  r.glide = { ok: m.inRest.pre.duck === 0 && tauOk && Math.abs(m.inRest.at7.duck - D) < 0.01 && Math.abs(m.inRest.at7.soft - S) < 0.01 &&
                  Math.abs(m.inRest.out1.duck - D * Math.exp(-1)) < 0.01 && Math.abs(m.inRest.out1.soft - S * Math.exp(-1)) < 0.01,
              detail: 'dry ' + fx(1 + m.inRest.tau.duck, 3) + ' and the copy ' + fx(m.inRest.tau.soft, 3) + ' 1.5 s in (63 %: ' + (1 + D * 0.632).toFixed(3) + ', ' + (S * 0.632).toFixed(3) + '); ' +
                      fx(1 + m.inRest.at7.duck, 4) + ', ' + fx(m.inRest.at7.soft, 4) + ' 7 s in (' + (1 + D).toFixed(4) + '); 0.8 s after the turn ' + fx(1 + m.inRest.out1.duck, 3) + ', ' + fx(m.inRest.out1.soft, 3) + ' (37 % of the way)' };
  return r;
}

async function softMore(P, E) {
  return P.evaluate(async function (E) {
    var R = window.__render, out = {};
    window.__errs = [];
    // (a) the context running again: in a rest, the gains at once where they should be
    var a = await R(E, { dur: 3, amb: 'brook', reads: [0.9, 1.02, 2.9], rest: function (t) { return t >= 0.5; }, acts: [
      [1.0, function (x) { x._rp.duck.g.cancelScheduledValues(0); x._rp.duck.g.setValueAtTime(0, x.ctx.currentTime); x._rp.soft.g.cancelScheduledValues(0); x._rp.soft.g.setValueAtTime(0, x.ctx.currentTime); x._restWant = { on: true, mode: 'soft', at: -1, lv: x.ambLevel }; x._onState(); }]] });
    out.again = a.reads;
    // (b) no cancelAndHoldAtTime: the same glide, nothing thrown
    var keep = AudioParam.prototype.cancelAndHoldAtTime, b1, b2, thrown = '';
    try {
      b1 = await R(E, { dur: 10, amb: 'brook', reads: [1.5, 3.2, 9.7], rest: function (t) { return t >= 1 && t < 3; } });
      AudioParam.prototype.cancelAndHoldAtTime = undefined;
      try { b2 = await R(E, { dur: 10, amb: 'brook', reads: [1.5, 3.2, 9.7], rest: function (t) { return t >= 1 && t < 3; } }); } catch (e) { thrown = String(e && e.message || e); }
    } finally { AudioParam.prototype.cancelAndHoldAtTime = keep; }
    out.guard = { with: b1.reads, without: b2 ? b2.reads : null, thrown: thrown, errs: window.__errs.slice() };
    window.__errs = [];
    // (c) Softer, then Birds chosen 7.5 s into the rest (the glide there: within 0.01)
    var c = await R(E, { dur: 16, amb: 'brook', reads: [7.9, 15.9], rest: function (t) { return t >= 0.5; }, acts: [[8, function (x) { x.setRestSound('birds'); }]] });
    out.mode = c.reads;
    // (d) scheduled ahead (a hidden page): a rest from 1 s, its end said 3 s on; then ten calls against one
    var sched = function (n) {
      return R(E, { dur: 13, noUpdate: true, reads: [3.9, 4.8, 11.5, 12.9], acts: [[1, function (x) { for (var i = 0; i < n; i++) x.setRest(true, 3); }]] });
    };
    out.d1 = (await sched(1)).reads; var d10 = await sched(10);
    out.d10 = d10.reads;
    out.errs = window.__errs.slice();
    return out;
  }, E);
}

async function birdsCase(P, E) {
  return P.evaluate(async function (E) {
    var R = window.__render, out = {};
    window.__errs = [];
    var A = window[E];
    out.bytes = A._birdSynth ? A._birdSynth.bytes() : -1;
    // routing, with Surround on (its water still or moving: its stage built and crossed in)
    var conns = [], keep = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (to) { conns.push([this, to]); return keep.apply(this, arguments); };
    var a;
    try {
      a = await R(E, { dur: 6, mode: 'birds', birds: true, amb: 'brook', rest: function (t) { return t >= 1; }, acts: [[0.1, function (x) { return x.setSpatial(true); }]] });
    } finally { AudioNode.prototype.connect = keep; }
    var x = a.a, S = x._stage, birdNodes = [x.birdBus, x.birdCourse, x.birdEnd, x._birdWet].concat(x._birds && x._birds.nodes ? x._birds.nodes : []);
    var stageNodes = [];
    if (S) Object.keys(S).forEach(function (k) { var v = S[k]; if (v && typeof v === 'object' && typeof v.connect === 'function') stageNodes.push(v); });
    var from = conns.filter(function (c) { return birdNodes.indexOf(c[0]) >= 0; });
    var outside = from.filter(function (c) { return birdNodes.indexOf(c[1]) < 0 && !(c[1] instanceof AudioParam); });
    out.route = { stage: !!S && S.x, spatial: x._spatial, to: outside.map(function (c) { return c[1] === x.comp ? 'comp' : c[1] === x.conv ? 'conv' : (stageNodes.indexOf(c[1]) >= 0 ? 'STAGE' : (c[1] && c[1].constructor ? c[1].constructor.name : '?')); }) };
    // fades: in from 1 s, out from 6 s (no ambience: the birds alone)
    var reads = [];
    for (var t = 1.0; t < 9.5; t += 0.01) reads.push(+t.toFixed(2));
    var f = await R(E, { dur: 11, mode: 'birds', birds: true, reads: reads.concat([10.2]), rest: function (t) { return t >= 1 && t < 6; } });
    out.fade = f.reads.map(function (q) { return [q.t, q.bird]; });
    // Pause in a rest: hush at 4 s (read 5.9 s on: τ 0.9 s, under 0.01)
    var p = await R(E, { dur: 10, mode: 'birds', birds: true, amb: 'brook', reads: [3.9, 9.9], rest: function (t) { return t >= 0.5; }, ambient: function (t) { return t < 4; }, acts: [[4, function (x) { x.hush(); }]] });
    out.pause = p.reads;
    // the Ambience slider at 0.25 from 8 s (each read 7.9 s after a change: within 0.1 % of its level)
    var l = await R(E, { dur: 16, mode: 'birds', birds: true, reads: [7.9, 15.9], rest: function (t) { return t >= 0; }, acts: [[8, function (x) { x.setAmbienceLevel(0.25); }]] });
    out.level = { reads: l.reads, k: A._birdSynth ? A._birdSynth.BIRD.K : null };
    // the eleven phrases: their 50 ms envelopes
    if (A._birdSynth) {
      var B = A._birdSynth.BIRD, song = A._birdSynth.song(B.sr, B.seed), per = Math.round(B.slot * B.sr), n50 = Math.round(0.05 * B.sr), envs = [];
      for (var k = 0; k < B.phrases; k++) {
        var e = [];
        for (var i = k * per; i + n50 <= (k + 1) * per; i += n50) { var s = 0; for (var j = i; j < i + n50; j++) s += song[0][j] * song[0][j] + song[1][j] * song[1][j]; e.push(+(10 * Math.log10(s / n50 / 2 + 1e-12)).toFixed(1)); }
        envs.push(e.join(','));
      }
      out.phrases = envs;
      // what sounds in the first and the last 0.1 s of each slot (the loop's two seams among them): the largest sample
      var edge = Math.round(0.1 * B.sr), loud = 0;
      for (k = 0; k < B.phrases; k++) for (i = 0; i < edge; i++) [k * per + i, (k + 1) * per - 1 - i].forEach(function (q) { loud = Math.max(loud, Math.abs(song[0][q]), Math.abs(song[1][q])); });
      out.edges = loud;
    }
    out.errs = window.__errs.slice();
    return out;
  }, E);
}

/** The birds and the engine being ready (S1): asked for before, made after; made before, wired after; made and not playing, wired when asked. */
async function readyCase(P, E) {
  return P.evaluate(async function (E) {
    var out = {}, A = window[E], S = A._birdSynth;
    window.__errs = [];
    var fresh = function () { var a = new A(); a.ctx = new OfflineAudioContext(2, 48000, 48000); a.volume = 0.8; a._finishPrep(); return a; };
    var state = function (a) { var b = a._birds; return b ? (b.srcs ? 'playing' + (b.srcs.length === 2 ? '' : ' (' + b.srcs.length + ' sources)') : b.raw ? 'made, not playing' : 'being made') : 'none'; };
    var settle = async function (a) { for (var n = 0; n < 200 && a._birds && a._birds.job; n++) await new Promise(function (r) { setTimeout(r, 20); }); };
    try {
      // asked for before the engine is ready (a running sequence found at a launch, before any touch)
      var a = fresh();
      a.setRestSound('birds'); a.prepareRest(true);
      await new Promise(function (r) { setTimeout(r, 200); });
      out.before = state(a);
      a._build(); await settle(a);
      out.after = state(a);
      // made before the engine was (as a test makes them at once), then the engine built
      var b = fresh();
      b.setRestSound('birds'); b._birdsNow();
      out.early = state(b);
      b._build();
      out.earlyAfter = state(b);
      // made and not playing, the engine ready: asked for again
      var c = fresh();
      c._build(); c.setRestSound('birds');
      c._birds = { raw: { song: S.song(S.BIRD.sr, S.BIRD.seed), gate: S.gate(S.BIRD.gateSr) } };
      c.prepareRest(true);
      out.raw = state(c);
    } catch (e) { out.thrown = String(e && e.message || e); }
    out.errs = window.__errs.slice();
    return out;
  }, E);
}
function readyOk(m) {
  return { ok: !m.thrown && m.before === 'none' && m.after === 'playing' && m.earlyAfter === 'playing' && m.raw === 'playing' && m.errs.length === 0,
           detail: m.thrown || ('asked before the engine was ready: ' + m.before + ', then once it is: ' + m.after + '; made before it: ' + m.early + ', then once it is: ' + m.earlyAfter + '; made, not playing, asked again: ' + m.raw + (m.errs.length ? '; ' + m.errs.join(' | ') : '')) };
}

async function gateCase(P, E, twice) {
  return P.evaluate(async function (a) {
    var E = a[0], R = window.__render;
    window.__errs = [];
    var o = { dur: 452, mode: 'birds', birds: true, dry: true, level: 1, rest: function () { return true; } };
    var x = await R(E, o), t0 = x.a._birds ? x.a._birds.t0 : 0;
    var env = window.__env(x), pk = -200, i;
    for (i = 0; i < env.length; i++) if (env[i] > pk) pk = env[i];
    var out = { t0: t0, peak: pk, n: env.length, env: Array.prototype.slice.call(env) };
    // where the plan puts each phrase in its slot (s; none in an engine without it)
    var S = window[E]._birdSynth;
    out.at = S ? S.plan(S.BIRD.seed).map(function (p) { return p.at; }) : null;
    if (a[1]) {
      var y = await R(E, o), same = true;
      for (i = 0; i < x.L.length && same; i++) if (x.L[i] !== y.L[i] || x.R[i] !== y.R[i]) same = false;
      out.same = same;
    }
    out.errs = window.__errs.slice();
    return out;
  }, [E, twice]);
}
function gateOk(m) {
  var thr = m.peak - 40, act = m.env.map(function (v) { return v > thr; }), runs = [], i, s = -1;
  for (i = 0; i < act.length; i++) {
    if (act[i] && s < 0) s = i;
    if ((!act[i] || i === act.length - 1) && s >= 0) { runs.push([s * 0.05, i * 0.05]); s = -1; }
  }
  // (the birds start 0.02 s in, after the context's first quantum; the 3 s slots are counted from there; for the slots, the first 1.5 s
  // left out; for the starts, the first 6 s: in the fade in, τ 1 s, a phrase's first notes may be under the threshold)
  var from = m.t0 + 1.5, inOne = [], gaps = [], onsets = [];
  runs.forEach(function (r) {
    if (r[1] < from) return;
    if (r[0] >= m.t0 + 6) onsets.push(r[0]);
    var sa = Math.floor((r[0] - m.t0 + 0.06) / 3), sb = Math.floor((r[1] - m.t0 - 0.06) / 3);
    if (sa !== sb) inOne.push(r.map(function (v) { return v.toFixed(2); }).join('-'));
  });
  // phrases (several notes) are one onset per slot: the first run in each slot
  var bySlot = {};
  onsets.forEach(function (t) { var k = Math.floor((t - m.t0 + 0.06) / 3); if (!(k in bySlot)) bySlot[k] = t; });
  var slots = Object.keys(bySlot).map(Number).sort(function (a, b) { return a - b; });
  var starts = slots.map(function (k) { return bySlot[k]; });
  for (i = 1; i < starts.length; i++) gaps.push(+(starts[i] - starts[i - 1]).toFixed(2));
  // each phrase where the plan puts it (slot k holds phrase k mod 11, `at` s in; ±0.1 s: 50 ms frames, a soft first note),
  // and the heard slots 2, 3 or 4 apart
  var offAt = [], badStep = [];
  slots.forEach(function (k, j) {
    var want = m.at ? m.t0 + 3 * k + m.at[k % 11] : NaN;
    if (!(Math.abs(starts[j] - want) <= 0.1)) offAt.push('slot ' + k + ' at ' + starts[j].toFixed(2) + ' s, not ' + (m.at ? want.toFixed(2) : '?'));
    if (j && [2, 3, 4].indexOf(k - slots[j - 1]) < 0) badStep.push(slots[j - 1] + '→' + k);
  });
  // the gaps from start to start over 5 minutes: no cycle (more than four values, told apart at 0.1 s, and no period of 1 to 8 gaps)
  var g5 = gaps.filter(function (g, j) { return starts[j + 1] < m.t0 + 6 + 300; });
  var kinds = [];
  g5.forEach(function (g) { if (!kinds.some(function (v) { return Math.abs(v - g) <= 0.1; })) kinds.push(g); });
  var periods = [];
  for (var pp = 1; pp <= 8; pp++) { var same = g5.length > 2 * pp; for (var q = 0; same && q + pp < g5.length; q++) if (Math.abs(g5[q] - g5[q + pp]) > 0.1) same = false; if (same) periods.push(pp); }
  // no period below 429 s: the envelope against itself shifted by every whole number of slots below it
  var per = 60, sh, worst = null, n = m.env.length, e = m.env;
  function diff(sh) {
    var d = 0, c = 0;
    for (var j = Math.round(m.t0 / 0.05) + 40; j + sh < n; j++) { var u = Math.max(e[j], thr), v = Math.max(e[j + sh], thr); if (u === thr && v === thr) continue; d += Math.abs(u - v); c++; }
    return c ? d / c : 0;
  }
  for (sh = per; sh < 429 / 0.05 - 1; sh += per) { var dv = diff(sh); if (!worst || dv < worst[1]) worst = [sh * 0.05, dv]; }
  var at429 = diff(Math.round(429 / 0.05));
  return {
    one: { ok: runs.length > 20 && inOne.length === 0 && m.errs.length === 0, detail: runs.length + ' stretches of sound above ' + thr.toFixed(1) + ' dBFS (40 dB under the peak), ' + (inOne.length ? 'across two slots: ' + inOne.slice(0, 4).join(', ') : 'each within one slot') },
    spacing: { ok: starts.length >= 40 && offAt.length === 0 && badStep.length === 0, detail: starts.length + ' phrases; ' + (offAt.length ? 'OFF the plan: ' + offAt.slice(0, 3).join('; ') : 'each within 0.1 s of where the plan puts it') + '; ' + (badStep.length ? 'slots not 2 to 4 apart: ' + badStep.slice(0, 5).join(', ') : 'the heard slots 2, 3 or 4 apart') },
    gaps: { ok: g5.length >= 25 && kinds.length > 4 && periods.length === 0, detail: g5.length + ' gaps in 5 minutes, ' + kinds.length + ' values (told apart at 0.1 s, ' + kinds.slice().sort(function (a, b) { return a - b; }).map(function (v) { return v.toFixed(2); }).join(' ') + ')' + (periods.length ? '; REPEATING every ' + periods.join(', ') + ' gaps' : '; no period of 1 to 8 gaps') + ': ' + g5.slice(0, 12).join(' ') + ' …' },
    period: { ok: worst && worst[1] > 3 && at429 < 0.5, detail: 'the closest shift below 429 s is ' + (worst ? worst[0] + ' s, ' + worst[1].toFixed(2) + ' dB apart on average' : 'none') + '; at 429 s ' + at429.toFixed(3) + ' dB' }
  };
}

async function levelCase(P, E) {
  return P.evaluate(async function (E) {
    var R = window.__render, out = { waters: {} };
    window.__errs = [];
    var ids = ['brook', 'rain', 'ocean', 'waterfall', 'drips'];
    for (var i = 0; i < ids.length; i++) {
      var w = await R(E, { dur: 24, amb: ids[i], level: 0.5 });
      out.waters[ids[i]] = +window.__rms(w, 6, 24).toFixed(2);
    }
    var b = await R(E, { dur: 60, mode: 'birds', birds: true, level: 0.5, rest: function () { return true; } });
    var env = window.__env(b), pk = -200, j;
    for (j = 60; j < env.length; j++) if (env[j] > pk) pk = env[j];
    out.birdPeak = +pk.toFixed(2);
    // spectrum of the rendered birds: the bands of 250 Hz to 24 kHz
    var mono = new Float32Array(b.L.length);
    for (j = 0; j < mono.length; j++) mono[j] = (b.L[j] + b.R[j]) / 2;
    var sp = window.__spectrum(mono.subarray(48000 * 3), 48000, 250, 24000);
    var top = -300, above = -300, num = 0, den = 0;
    sp.forEach(function (v, k) { if (v > top) top = v; if (k * 250 >= 7000 && v > above) above = v; var p = Math.pow(10, v / 10); num += p * (k + 0.5) * 250; den += p; });
    out.spec = { top: +top.toFixed(1), above7: +above.toFixed(1), centroid: Math.round(num / den) };
    // the phrases made at 22.05 kHz and at 44.1 kHz, from one seed: their spectra below 7 kHz
    var A = window[E];
    if (A._birdSynth) {
      // (the higher rate is twice the phrases' own, 44.1 kHz, where a robin's 2nd harmonic at 12 kHz is still far below Nyquist: with an FFT
      // twice as long its bins and its window fall at the very same frequencies and times, so only what folded can differ)
      var B = A._birdSynth.BIRD, lo = A._birdSynth.song(B.sr, B.seed), hi = A._birdSynth.song(2 * B.sr, B.seed);
      var m = function (s) { var x = new Float32Array(s[0].length); for (var q = 0; q < x.length; q++) x[q] = (s[0][q] + s[1][q]) / 2; return x; };
      var sl = window.__spectrum(m(lo), B.sr, 250, 7000, 4096), sh = window.__spectrum(m(hi), 2 * B.sr, 250, 7000, 8192);
      // (each spectrum against its own loudest band: the FFT's length in samples differs between the rates, its shape must not)
      var mx = -300, ml = -300, worst = 0, at = 0;
      sh.forEach(function (v) { if (v > mx) mx = v; });
      sl.forEach(function (v) { if (v > ml) ml = v; });
      sl = sl.map(function (v) { return v - ml; }); sh = sh.map(function (v) { return v - mx; });
      for (j = 4; j < sl.length; j++) { if (sh[j] < -40 && sl[j] < -40) continue; var d = Math.abs(sl[j] - sh[j]); if (d > worst) { worst = d; at = j * 250; } }
      out.rates = { worst: +worst.toFixed(2), at: at, bands: sl.length, lo: sl.map(function (v) { return +v.toFixed(1); }), hi: sh.map(function (v) { return +v.toFixed(1); }) };
    }
    out.errs = window.__errs.slice();
    return out;
  }, E);
}
function levelOk(m) {
  var w = Object.keys(m.waters).map(function (k) { return m.waters[k]; }).sort(function (a, b) { return a - b; }), med = w[2], under = med - m.birdPeak;
  return {
    level: { ok: Math.abs(under - 12) <= 2, detail: 'the birds\' 50 ms peak ' + m.birdPeak + ' dBFS, ' + under.toFixed(2) + ' dB under the waters\' median ' + med + ' (' + JSON.stringify(m.waters) + ')' },
    centroid: { ok: m.spec.centroid >= 1500 && m.spec.centroid <= 6000, detail: 'spectral centroid ' + m.spec.centroid + ' Hz' },
    above: { ok: m.spec.above7 <= m.spec.top - 30, detail: 'loudest band above 7 kHz ' + (m.spec.above7 - m.spec.top).toFixed(1) + ' dB under the loudest band' },
    rates: { ok: !!m.rates && m.rates.worst <= 1, detail: m.rates ? 'made at 22.05 kHz and at 44.1 kHz, the bands of 250 Hz below 7 kHz (within 40 dB of the loudest) differ by ' + m.rates.worst + ' dB at most (at ' + m.rates.at + ' Hz)' : 'no phrase maker' }
  };
}

/* ---- the run ------------------------------------------------------------------------------- */
async function main() {
  var server = await new Promise(function (res, rej) { var s = Server.start(PORT, ROOT, function () { res(s); }); s.on('error', rej); });
  var browser = await chromium.launch();
  var errors = [];
  try {
    var scripts = { '/__base-audio.js': named(base.show(OLD, AUDIO), 'HourglassAudioBase'), '/__pre-audio.js': named(base.show(PRE, AUDIO), 'HourglassAudioPre') };
    Object.keys(COPIES).forEach(function (k) { scripts['/__' + k + '.js'] = copy('HourglassAudio' + k, COPIES[k]); });
    var P = await browser.newPage();
    P.on('pageerror', function (e) { errors.push(e.message); });
    await P.route(ORIGIN + '/__rest.html', function (r) {
      r.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><script src="/' + AUDIO + '"></script>' +
                  Object.keys(scripts).map(function (u) { return '<script src="' + u + '"></script>'; }).join('') });
    });
    await Promise.all(Object.keys(scripts).map(function (u) { return P.route(ORIGIN + u, function (r) { r.fulfill({ contentType: 'text/javascript', body: scripts[u] }); }); }));
    await P.goto(ORIGIN + '/__rest.html');
    await P.evaluate(pageCode);

    if (MEASURE) {
      var lm = await levelCase(P, 'HourglassAudio');
      console.log(JSON.stringify(lm));
      var lo = levelOk(lm);
      Object.keys(lo).forEach(function (k) { console.log(k, lo[k].ok, lo[k].detail); });
      return;
    }

    /* SOFT */
    var sm = await soft(P, 'HourglassAudio'), so = softOk(sm);
    check(so.outside.ok, 'SOFT: outside a rest restDuck and restSoft are exactly 0, and 24 s of a running brook is 9426982\'s (within 80 dB, the identity tool\'s rule)', so.outside.detail);
    check(so.glide.ok, 'SOFT: in a rest (Softer) the dry level glides to −10 dB and the copy low-passed at 900 Hz in to −10 dB beside it, τ 1.5 s (63 % at 1.5 s, within 0.01 at 7 s); back with τ 0.8 s as the turn begins', so.glide.detail);
    check(so.after.ok, 'SOFT: 8τ after the turn begins both are exactly 0 again, and the brook is 9426982\'s again (within 80 dB)', so.after.detail);
    var smA = softOk(await soft(P, 'HourglassAudioAsymRest'));
    control(!smA.after.ok, 'SOFT: exactly as it was after a rest (a copy that leaves the gains on their asymptote)', smA.after.detail);
    var smB = softOk(await soft(P, 'HourglassAudioBase').catch(function (e) { return { none: { first: {}, last: {}, apart: {} }, after: { last: {}, back: {}, before: { duck: 0 }, apart: {} }, inRest: { pre: {}, tau: {}, at7: {}, out1: {} }, errs: [String(e)] }; }));
    control(!smB.glide.ok, 'SOFT: the rest heard (9426982\'s engine, with no rest)', smB.glide.detail);

    var mm = await softMore(P, 'HourglassAudio');
    var D = Math.pow(10, -10 / 20) - 1;
    var againOk = function (m) { return m.again[1] && Math.abs(m.again[1].duck - D) < 1e-6 && Math.abs(m.again[1].soft - (1 + D)) < 1e-6 && m.again[0].duck < 0 && m.again[0].duck > D; };
    check(againOk(mm), 'SOFT: the context running again (_onState) in a rest puts the gains at once where they should be', JSON.stringify(mm.again));
    var mmN = await softMore(P, 'HourglassAudioNoRestNow');
    control(!againOk(mmN), 'SOFT: the context running again (a copy that leaves them)', JSON.stringify(mmN.again));
    var guardOk = function (m) {
      return !m.guard.thrown && m.guard.errs.length === 0 && m.guard.without && m.guard.with.every(function (q, i) { return Math.abs(q.duck - m.guard.without[i].duck) < 2e-3 && Math.abs(q.soft - m.guard.without[i].soft) < 2e-3; }) &&
             m.guard.without[2].duck === 0 && m.guard.without[2].soft === 0;
    };
    var guardSay = function (m) { return m.guard.thrown || m.guard.errs.join(' | ') || JSON.stringify({ with: m.guard.with.map(function (q) { return [q.duck, q.soft]; }), without: m.guard.without && m.guard.without.map(function (q) { return [q.duck, q.soft]; }) }); };
    check(guardOk(mm), 'SOFT: with no cancelAndHoldAtTime (a browser without it) nothing throws, the glides are the same (within 0.002) and the gains end exactly at 0', guardSay(mm));
    var mmU = await softMore(P, 'HourglassAudioUnguarded');
    control(!guardOk(mmU), 'SOFT: no cancelAndHoldAtTime (a copy that calls it unguarded)', guardSay(mmU));
    var modeOk = function (m) { return Math.abs(m.mode[0].duck - D) < 0.01 && Math.abs(m.mode[1].duck + 1) < 0.01 && Math.abs(m.mode[1].soft - Math.pow(10, -18 / 20)) < 0.01; };
    check(modeOk(mm), 'SOFT: Birds chosen in a rest of Softer is heard at once: the dry water out and the copy to −18 dB', JSON.stringify(mm.mode.map(function (q) { return [q.duck, q.soft]; })));
    var mmM = await softMore(P, 'HourglassAudioNoMode');
    control(!modeOk(mmM), 'SOFT: Softer to Birds in a rest (a copy whose memo is blind to the mode)', JSON.stringify(mmM.mode.map(function (q) { return [q.duck, q.soft]; })));
    // scheduled ahead: (the updates say nothing of a rest here: setRest(true, 3) at 1 s alone)
    var aheadOk = function (m) {
      // (as the share of the way to the rest's level: 1 - e^(-2.9/1.5) at 3.9 s; from 4 s back, 37 % of the 4 s share 0.8 s on; exactly 0 from 4 + 8 x 0.8 s)
      var d = m.d1, p0 = 1 - Math.exp(-3 / 1.5);
      return Math.abs(d[0].duck / D - (1 - Math.exp(-2.9 / 1.5))) < 0.01 && Math.abs(d[1].duck / D - p0 * Math.exp(-1)) < 0.01 && d[2].duck === 0 && d[2].soft === 0;
    };
    var aheadSay = function (m) { return 'one call: ' + JSON.stringify(m.d1.map(function (q) { return [q.t.toFixed(2), +q.duck.toFixed(4), +q.soft.toFixed(4)]; })); };
    check(aheadOk(mm), 'SOFT: a change said ahead (setRest(true, 3): a hidden page) comes at its time: soft at once, back from 4 s (37 % of the way 0.8 s on), exactly 0 by 8τ', aheadSay(mm));
    var mmA = await softMore(P, 'HourglassAudioNoAhead');
    control(!aheadOk(mmA), 'SOFT: a change said ahead (a copy that ignores it)', aheadSay(mmA));
    var tenOk = function (m) { return JSON.stringify(m.d1) === JSON.stringify(m.d10); };
    check(tenOk(mm) && mm.errs.length === 0, 'SOFT: ten such calls in a row make exactly what one makes', 'ten: ' + JSON.stringify(mm.d10.map(function (q) { return [+q.duck.toFixed(6), +q.soft.toFixed(6)]; })) + (mm.errs.length ? ' ' + mm.errs.join(' | ') : ''));
    var mmT = await P.evaluate(async function () {
      var R = window.__render, s = function (n) { return R('HourglassAudio', { dur: 6, noUpdate: true, reads: [1.4, 2.6, 4.5, 5.5], acts: [[1, function (x) { for (var i = 0; i < n; i++) { x._restWant = null; x._rp.duck.seg = [[0, 0, 0.001]]; x._rp.duck.t = x.ctx.currentTime; x._rp.duck.v = x._rp.duck.g.value; x.setRest(true, 3 + i * 0.3); } }]] }); };
      return { d1: (await s(1)).reads, d10: (await s(10)).reads };
    });
    control(!tenOk(mmT), 'SOFT: ten calls the same as one (ten calls that each start the glide again, later each time)', JSON.stringify(mmT.d10.map(function (q) { return +q.duck.toFixed(6); })));
    // the same end said eleven times as a hidden page's interval says it (every 0.4 s, each from a clock a few ms off the
    // context's: 18 ms between the least and the most, as measured in app-patterns' HIDDEN), counted on the gains themselves
    var memo = function (E) {
      return P.evaluate(function (E) {
        var J = [0.007, 0.002, -0.001, 0.017, -0.004, 0.009, -0.002, 0.004, -0.006, 0.012, 0.001];
        var run = function (endAt, jit) {
          var n = 0, x = Object.create(window[E].prototype), i, t, out = [];
          var param = function () { var p = {}; ['setValueAtTime', 'setTargetAtTime', 'cancelScheduledValues', 'cancelAndHoldAtTime'].forEach(function (m) { p[m] = function () { n++; }; }); return p; };
          var course = function () { return { g: param(), v: 0, t: 0, seg: [[0, 0, 0.001]] }; };
          x.ready = true; x.ctx = { state: 'running', currentTime: 2 }; x.restSound = 'soft'; x.ambLevel = 0.5; x._restWant = null;
          x._rp = { duck: course(), soft: course(), bird: course() };
          for (i = 0; i < 11; i++) { t = 2 + 0.4 * i; x.ctx.currentTime = t; x.setRest(true, endAt + jit[i % jit.length] - t); out.push(n); }
          return out;
        };
        return { edge: run(11.875, J), mid: run(11.75, J), moved: run(11.75, [0, 0, 0, 0, 0, 0.4, 0.4, 0.4, 0.4, 0.4, 0.4]) };
      }, E);
    };
    var memoOk = function (m) { return m.edge[0] > 0 && m.edge[10] === m.edge[0] && m.mid[10] === m.mid[0] && m.moved[4] === m.moved[0] && m.moved[5] > m.moved[4] && m.moved[10] === m.moved[5]; };
    var memoSay = function (m) { return 'calls on the gains after each: an end at 11.875 s (a quarter-second edge) ' + m.edge.join(' ') + '; at 11.75 s ' + m.mid.join(' ') + '; moved 0.4 s at the sixth ' + m.moved.join(' '); };
    var mo = await memo('HourglassAudio');
    check(memoOk(mo), 'SOFT: the same end said again from a clock a few ms off sets nothing again, wherever it falls; an end moved 0.4 s is set once more', memoSay(mo));
    var moG = await memo('HourglassAudioGrid');
    control(!memoOk(moG), 'SOFT: the same end said again (a copy that tells schedules apart on a quarter-second grid)', memoSay(moG));

    /* BIRDS */
    var bm = await birdsCase(P, 'HourglassAudio');
    var BK = bm.level.k;
    check(bm.bytes > 0 && bm.bytes <= 8e6, 'BIRDS: their PCM is within the ambience\'s cap of 8 MB', (bm.bytes / 1e6).toFixed(3) + ' MB (the phrases\' two channels, the gate\'s one)');
    var routeOk = function (m) { return m.route.spatial === true && m.route.to.length >= 2 && m.route.to.every(function (x) { return x === 'comp' || x === 'conv'; }) && m.route.to.indexOf('comp') >= 0 && m.route.to.indexOf('conv') >= 0; };
    check(routeOk(bm), 'BIRDS: with Surround on (its water still or moving: the stage built) the birds go to the compressor and the room, never to the stage', JSON.stringify(bm.route));
    var bmS = await birdsCase(P, 'HourglassAudioBirdsOnStage');
    control(!routeOk(bmS), 'BIRDS: never on the stage (a copy that moves their room to the stage\'s)', JSON.stringify(bmS.route));
    var fadeOk = function (m) {
      var f = m.fade, lv = null, peak = 0, k;
      f.forEach(function (q) { if (q[1] > peak) peak = q[1]; });
      lv = peak;
      var at = function (t) { for (k = 0; k < f.length; k++) if (f[k][0] >= t - 1e-6) return f[k][1]; return null; };
      var cross = function (from, frac, rising) { for (k = 0; k < f.length; k++) if (f[k][0] > from && (rising ? f[k][1] >= frac * lv : f[k][1] <= frac * lv)) return +(f[k][0] - from).toFixed(3); return null; };
      // (the rest is said by the update after 1 s and 6 s: within 50 ms)
      var tin = cross(1.0, 1 - Math.exp(-1), true), tout = cross(6.0, Math.exp(-1), false);
      return { ok: lv > 0 && tin !== null && tin >= 0.95 && tin <= 1.15 && tout !== null && tout >= 0.45 && tout <= 0.6 && at(10.2) === 0, detail: 'level ' + lv.toFixed(4) + '; 63 % ' + tin + ' s after the rest began, 37 % ' + tout + ' s after it ended (the update every 50 ms says it); at 10.2 s ' + at(10.2) };
    };
    var fo = fadeOk(bm);
    check(fo.ok, 'BIRDS: they fade in to 63 % in 1.0 s (about 4 s in all) and out to 37 % in 0.5 s (about 2 s), then exactly 0', fo.detail);
    var foS = fadeOk(await birdsCase(P, 'HourglassAudioSlowFade'));
    control(!foS.ok, 'BIRDS: the fades (a copy with them twice as slow)', foS.detail);
    var pauseOk = function (m) { return m.pause[0].course > 0.99 && m.pause[1].course < 0.01 && m.pause[1].amb < 0.01; };
    check(pauseOk(bm), 'BIRDS: Pause in a rest takes their course to 0, as it takes the ambience\'s bus', JSON.stringify(bm.pause.map(function (q) { return { course: +q.course.toFixed(4), amb: +q.amb.toFixed(4) }; })));
    var bmC = await birdsCase(P, 'HourglassAudioNoCourse');
    control(!pauseOk(bmC), 'BIRDS: Pause (a copy whose course never closes)', JSON.stringify(bmC.pause.map(function (q) { return q.course; })));
    var levOk = function (m) { var a = m.level.reads[0].bird, b = m.level.reads[1].bird; return a > 0 && Math.abs(b / a - Math.pow(0.5, 1.5)) < 0.01; };
    check(levOk(bm), 'BIRDS: the Ambience slider moves them: from 50 to 25 their level falls as the ambience\'s does (by 0.5^1.5)', bm.level.reads.map(function (q) { return q.bird.toFixed(4); }).join(' → '));
    var bmF = await birdsCase(P, 'HourglassAudioFixedLevel');
    control(!levOk(bmF), 'BIRDS: the slider (a copy with their level fixed)', bmF.level.reads.map(function (q) { return q.bird.toFixed(4); }).join(' → '));
    var phrOk = function (m) { return m.phrases && m.phrases.length === 11 && m.phrases.every(function (p, i) { return m.phrases.indexOf(p) === i; }); };
    check(phrOk(bm) && bm.errs.length === 0, 'BIRDS: the eleven phrases all differ (no two with the same 50 ms envelope)', bm.phrases ? bm.phrases.length + ' phrases, ' + bm.phrases.filter(function (p, i, all) { return all.indexOf(p) === i; }).length + ' different' : 'none');
    var bmP = await birdsCase(P, 'HourglassAudioSamePhrase');
    control(!phrOk(bmP), 'BIRDS: the phrases differ (a copy with two the same)', bmP.phrases ? bmP.phrases.filter(function (p, i, all) { return all.indexOf(p) === i; }).length + ' different' : 'none');
    var edgeOk = function (m) { return m.edges === 0; };
    check(edgeOk(bm), 'BIRDS: the first and last 0.1 s of every slot are digital silence (each phrase inside its slot; both seams of the loop silent)', 'the largest sample there: ' + bm.edges);
    var bmR = await birdsCase(P, 'HourglassAudioNoRoom');
    control(!edgeOk(bmR), 'BIRDS: silence at the slots\' ends (a copy with each phrase pushed to the end of its slot)', 'the largest sample there: ' + bmR.edges);
    var rd = readyOk(await readyCase(P, 'HourglassAudio'));
    check(rd.ok, 'BIRDS: none are made before the engine is ready; asked for before, they are made and playing once it is; any made are set playing', rd.detail);
    var rdP = readyOk(await readyCase(P, 'HourglassAudioPre'));
    control(!rdP.ok, 'BIRDS: the birds and the engine being ready (84f5fe1\'s engine)', rdP.detail);

    /* BIRD-GATE */
    var gm = await gateCase(P, 'HourglassAudio', true), go = gateOk(gm);
    check(go.one.ok, 'BIRD-GATE: in 450 s of the birds, never two phrases at once (each stretch of sound within one 3 s slot)', go.one.detail);
    check(go.spacing.ok, 'BIRD-GATE: each phrase starts where the plan puts it in its slot (±0.1 s), and the heard slots are 2, 3 or 4 apart', go.spacing.detail);
    check(go.gaps.ok, 'BIRD-GATE: over 5 minutes the gaps from start to start are no cycle (more than four values, no period of 1 to 8 gaps)', go.gaps.detail);
    check(go.period.ok, 'BIRD-GATE: the whole order of phrases and silences comes round again only at 429 s (7 min 9 s): no shift below it matches', go.period.detail);
    check(gm.same === true, 'BIRD-GATE: two renders are the same samples', gm.same ? 'the same' : 'they differ');
    var goA = gateOk(await gateCase(P, 'HourglassAudioAdjacent', false));
    control(!goA.spacing.ok, 'BIRD-GATE: the spacing (a copy with the gate open in two slots side by side)', goA.spacing.detail);
    var goF = gateOk(await gateCase(P, 'HourglassAudioFixedAt', false));
    control(!goF.gaps.ok, 'BIRD-GATE: no cycle of gaps (a copy with every phrase 0.3 s into its slot, as before this round)', goF.gaps.detail);
    var goS = gateOk(await gateCase(P, 'HourglassAudioShortGate', false));
    control(!goS.period.ok, 'BIRD-GATE: no early repeat (a copy whose gate is as long as the phrases\' loop)', goS.period.detail);

    /* BIRD-LVL */
    var lm2 = await levelCase(P, 'HourglassAudio'), lo2 = levelOk(lm2);
    check(lo2.level.ok, 'BIRD-LVL: the birds\' 50 ms peak is 12 ± 2 dB under the median of the five waters\' long-term level, at the same Ambience level', lo2.level.detail);
    check(lo2.centroid.ok, 'BIRD-LVL: their spectral centroid is between 1.5 and 6 kHz', lo2.centroid.detail);
    check(lo2.above.ok, 'BIRD-LVL: nothing above 7 kHz within 30 dB of their loudest (the distance, and the lowpass after the rate change)', lo2.above.detail);
    check(lo2.rates.ok && lm2.errs.length === 0, 'BIRD-LVL: the phrases made at 22.05 kHz and at 44.1 kHz from one seed agree within 1 dB below 7 kHz (nothing folded down)', lo2.rates.detail);
    var loL = levelOk(await levelCase(P, 'HourglassAudioLoud'));
    control(!loL.level.ok, 'BIRD-LVL: the level (a copy 12 dB louder)', loL.level.detail);
    var loF = levelOk(await levelCase(P, 'HourglassAudioFolded'));
    control(!loF.rates.ok && !loF.above.ok, 'BIRD-LVL: nothing folded down, nothing above 7 kHz (a copy with a 4th partial written at any pitch and no lowpass)', loF.rates.detail + '; ' + loF.above.detail);

    check(errors.length === 0, 'no page errors', errors.join(' | '));
  } finally {
    await browser.close();
    server.close();
  }
}

main().then(function () {
  if (!MEASURE) console.log('audio-rest: ' + (count - failures) + '/' + count + ' passed');
  process.exit(failures ? 1 : 0);
}, function (e) { console.error(e && e.stack || e); process.exit(1); });
