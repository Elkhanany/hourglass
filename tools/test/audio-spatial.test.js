/*
 * The stage (sound/audio.js, setSpatial, setDrift): the sand heard as an object in front of the
 * listener on headphones; Around keeps everything still, Drift lets the water move. A scene is on
 * Drift unless it says drift: false (Around); every check made before Drift is made on Around,
 * the water's NOSELF on both (Drift's moving layers must be found out by it). Each case builds the real HourglassAudio graph on an OfflineAudioContext, feeds it
 * frame by frame as app.js does (through OfflineAudioContext.suspend()), renders and measures,
 * as audio-levels does. Every check has a control that must fail.
 *
 *   OFF   the switch untouched, and switched on then off before anything plays: the sand mix at
 *         Sand level 100 differs from the base engine's (HOURGLASS_SPATIAL_BASE, default 83273ab,
 *         release 1.22.1) by no more than a render here differs from itself, plus 3 dB, and by
 *         less than -80 dB. (Bit for bit is audio-identity's: it renders the switch off against
 *         the base sample for sample.) Control: the stage left on is not.
 *   LEVEL each of the registry's characters at 60 and at 300 grains a second: the power over both
 *         ears within 1 dB of the same render without the stage, and at full volume what goes
 *         into the soft clipper stays under its end (tanh(1.5 x) / tanh(1.5) ends at ±1). (The
 *         octaves are no longer held to the plain sand: the correction is the diffuse field's,
 *         EQFIT, and the colour of ahead is kept, SLOPE.)
 *   EQFIT the correction EQ within 1.5 dB rms (200 Hz..10 kHz) of its target, the HRTF set's
 *         diffuse field (233 directions, 15 degrees apart) turned over, less the crosstalk's
 *         lows. Controls: no correction; 9426982's. SLOPE: with the glass centred, what the
 *         stage does to the sound follows the frontal cue (H(0,0) less the diffuse field), slope
 *         0.75 or more, asmr and warm. Control: 9426982's stage.
 *   LOUD  each character as loud on as off within 1 LU (BS.1770, 20 s). Control: no trims.
 *   ROOM  ROOMIACC: the sand's room alone, from a mono noise, IACC 0.6 / 0.4 / 0.4 or less at
 *         250 / 500 / 1k. DRR: the glass 6..10 dB over its room, each character. REFL: the
 *         strongest reflection 6..35 ms after the glass 10..15 dB under it in each ear, at a
 *         time of its own in each. Control for all three: 9426982's room.
 *   ILD50 the level difference of 50 ms windows of the landings alone (the grains, through the
 *         stage and its room, glass upright, flow on) spreads 1.5 dB or more (sd) at 2, 4, 8 kHz
 *         and 1 dB at 1 kHz, twice 9426982's landings'. Control: 9426982. (The whole mix's figure is
 *         printed, not gated: the glass's ring and body are one compact object by design.)
 *   LANDSHARE the landings' level against the rest of the sand (2..8 kHz) with the stage no lower
 *         than without it, less 1.5 dB, each character. Control (sabotage): the land bar halved.
 *   LEAN  the glass leaned ±0.6 rad moves the grains alone (2..8 kHz) 8 dB or more, and the glass
 *         stays in front: its own ITD at each lean no more than the same glass put at 45 degrees.
 *         Controls (sabotages): the lean term zeroed; no clamp and 90 degrees per unit.
 *   ARRIVE switched on by hand (setSpatial(true, {arrive: true})) the glass comes in from the
 *         right: ITD 150 µs or more half a second in, settled by 3.5 s, its room 3 dB lower at
 *         first; CLICK: no step over -40 dBFS under a steady tone. Controls: switched on without
 *         it; the steps of the way in set, not ramped.
 *   NOSELF (sand) a steady glass's level difference moves 1 dB or less over 90 s at each of five seeds,
 *         and the five seeds' autocorrelations averaged lag by lag stay under 0.3. Controls: the glass
 *         swept slowly (0.05 Hz, 20 degrees); the landings alone swayed (sabotage, 9 s).
 *   PLACE a lone grain at +0.6 across the glass is heard right (ITD over +20 µs, ILD 2-4 kHz over
 *         +1 dB) and at -0.6 left, the two mirrors within 1 dB; the glass leaned ±0.6 rad moves
 *         the landings by over 80 µs and 4 dB; and THE TURN: where the classic sand's moving
 *         grains are seen in a clockwise and an anticlockwise turn (the Sim, in Node), the
 *         stage puts the slide (app.js slideBulb()), on that side in both. Controls: the grains
 *         without their place in the glass (evG) sit in the middle; the slide put in the other
 *         bulb, or today's rush pan, is heard on the other side.
 *   IMAGE a steady glass's ears correlate between 0.15 and 0.6 (not one point in the head, not a
 *         wash). Control: the stage with one speaker dead ahead for every bar.
 *   MONO  L+R folded to one channel is within 1 dB of the same fold without the stage.
 *   STILL a still glass schedules no gain and sets no panner after the stage is built; and the
 *         end of a turn (the angle from half a turn back to nothing, the ends swapped) makes no
 *         jump in either ear. Controls: placing every frame schedules; a stage that does not
 *         swap its ends with the glass jumps.
 *   WATER each ambience is played from loops rendered for the stage, within 1 dB of itself
 *         without it, wide, with nothing more in the graph (drips: its three loops of drops one
 *         reel, 2 sources where it had 4), holding no more than 16 MB at most (MEM); a rendered
 *         loop closes without a click; the fade before the end, the Ambience level and a change
 *         of ambience work as without the stage; the water chosen away in the middle of the
 *         crossover fades as it does after it. SCENE: a click in a layer's left channel comes
 *         out from each of its places on that channel, at its azimuth, share of the loop and
 *         level. FRONTFREE: no place within 25 degrees of ahead, none at 90. XOVER: the crossover
 *         sums flat; XMID: through the real HRIRs no step at the corner (100..600 Hz within
 *         1.5 dB of a line); XLOW: the lows of each ear kept within 0.5 dB; LOWIACC: the lows as
 *         wide as without the stage; BANK: the brook on the left; DRIPS: each drop in a place of
 *         its own; DRIPREP: no run of places again within 60 s; NOSELF, NOSELF-OCEAN: the placed
 *         water stands still (the brook's bloops alone by their ITD, the pool alone by its tilt too;
 *         on Drift each that moves is found out by it); CLICK: no step at the crossovers to and from the rendered loops.
 *         Controls: a reel twice as long; a place at 20 degrees; the channels swapped; a Q 0.5
 *         pair; no diffuse-field correction; the release before the water was placed
 *         (HOURGLASS_SPATIAL_REF, default 9426982) for LOWIACC, XLOW, BANK and DRIPS; a reel of
 *         62 s; a slow sweep of the balance; no crossfade; rendered from its start, not going
 *         round; water sent round its bus; for the fade, the engine as at 2c9b67a
 *         (HOURGLASS_SPATIAL_AUDIO, HOURGLASS_SPATIAL_ONLY=water).
 *   BOWL  within 1 dB of the bowl without the stage at Bowl 50 and 100 and rung again (3 times, Until a tap);
 *         to the right and steady, second by second and by the quarter second; its place in
 *         the mix only while it rings; stopped by a tap; the switch thrown while it rings
 *         leaves it where it began. Controls: its two channels each to a speaker of its own; a
 *         place that never leaves the mix; a bowl left to ring.
 *   SWITCH on and off under a steady tone, and thrown about, no step louder than -40 dBFS; ten
 *         times thrown, nothing left connected; the Sound volume, the Sand level, a change of
 *         character and Play in silent mode as without the stage. Controls: no crossfade; a
 *         stage taken down without letting go of its nodes; a Sand level that moves only the
 *         old gain; a correction that stays the first character's; a session left alone.
 *   HIDDEN hold() and no update() for seven seconds keeps the glass sounding with the stage on,
 *         and the switch thrown under the hold does no harm. Control: no hold().
 *   FAIL  a room render that fails is not kept (switched on again, the stage is built); a stage
 *         wanted but not built is tried again once as a glass starts and once as the context
 *         comes to running, and never by itself. Control: the engine as at 2c9b67a fails all three
 *         (HOURGLASS_SPATIAL_AUDIO, HOURGLASS_SPATIAL_ONLY=fail).
 *   POSE  the phone laid flat for over a second lowers the glass. Control: half way down. Where the
 *         app says whether it lies flat (1.22.1's rule, by which it leaves the glass standing), that
 *         decides: lifted 40 degrees, held by the app's rule, the glass stands again. Control: by the
 *         pose alone the same lift leaves it lying.
 *   START (where the engine has begin(), the sound coming in gently at a start) the water's
 *         rise and the sand's are the same with the stage on, and the switch thrown in the
 *         middle of a rise does not jump it. Controls: water round its bus; a start with no rise.
 *   DRIFT on Drift against Around: the brook's bubbles carried out (ITD 300..700 Hz moves 200 µs or
 *         more over 90 s, DRIFT-BROOK), the rain swayed (ILD 2..8 kHz moves 0.8 dB or more), the
 *         pool and the trickle each over 70 % of their sway, the ocean's crests run outward (300 µs
 *         or more, steadily, in four of six waves), the bowl from the right to the left as it rings
 *         (DRIFT-BOWL: 300 µs or more early, -150 or less late). Control for each: Around.
 *         SPEED: as rendered, 3 degrees a second or less (the crests 9), the bowl's glide 20 steps
 *         a second or less, from +55 to -30 degrees. Controls: the paths three times as wide, the
 *         glide in a third of the time. MEM: Drift alone and Around -> Drift -> Around while it
 *         plays, 16 MB or less at most, the step left let go of. Control: the rain twice as long.
 *         CLICK: Off -> Around -> Drift -> Around -> Drift -> Off under a tone placed in a swaying
 *         layer, no step over -40 dBFS above 4 kHz; the bowl's glide adds nothing above 8 kHz
 *         (within 1 dB of Around). Controls: no crossfade; the one panner moved while heard.
 *   SOAK  ten minutes on Drift (the brook, a turn through Around, the rain; a bowl every 20 s,
 *         struck again 1.5 s into its glide): the last minute of each water renders in no more
 *         than 1.15 times its first, each minute's level within 0.5 dB, the same connections
 *         after each crossing (the bowl's own voices aside), no more steps to come on the bowl's
 *         panners than one strike gives. Controls: a crossing that never lets go of the old loops;
 *         the water creeping up 0.2 dB a minute; strikes that do not clear the steps first.
 *   COST  ten seconds of a running glass render with the stage on in at most 1.4 times the
 *         time without it, alone and with a brook (nine rounds in turn, the order moved on each
 *         round, each against its own round, the median; every round printed: run the suite
 *         alone). Control: the water live through four panners, the bowl's place always joined.
 *
 * Headless Chromium now and then never finishes an offline render that has HRTF panners in it:
 * when the render has to wait for the browser to load its HRTF data (about one first render in
 * sixteen; none of 64 that found the data loaded). Each fresh page here makes a panner and
 * gives the load a moment before it renders; each render still has a watchdog and is done once
 * more in a fresh browser if it hangs, and the count is printed.
 *
 *   node tools/test/audio-spatial.test.js [port]      (argv[2], else $PORT, else 8811)
 *   HOURGLASS_SPATIAL_PRINT=1 prints every measure; HOURGLASS_SPATIAL_ONLY=<regexp> runs only
 *   those groups (off, level, place, turn, image, still, water, water-scene, water-xover, water-lows,
 *   water-drips, water-noself, water-click, bowl, switch, hidden, fail, pose, eq, loud, room, ild, landshare, arrive,
 *   sandstill, start, drift, soak, cost: "water"
 *   alone as the regexp runs all the water's); HOURGLASS_SPATIAL_AUDIO=<file> holds another copy of sound/audio.js to them
 */
'use strict';
var childProcess = require('child_process');
var path = require('path');
var fs = require('fs');
var chromium = require('playwright').chromium;
var Server = require('./lib/static-server.js');
var paths = require('./lib/paths.js');
var ROOT = paths.ROOT, AUDIO = '/' + paths.script('audio.js');
var PORT = +(process.argv[2] || process.env.PORT || 8811);
var BASE = 'http://127.0.0.1:' + PORT;
var SOUND_BASE = process.env.HOURGLASS_SPATIAL_BASE || '83273ab';
var PRINT = !!process.env.HOURGLASS_SPATIAL_PRINT;
var SOUND_REF = process.env.HOURGLASS_SPATIAL_REF || '9426982';           // (the release before the water was placed round the listener: the water's controls, HourglassAudioRef)
var ENGINE = process.env.HOURGLASS_SPATIAL_AUDIO || '';                    // (another copy of sound/audio.js to hold to these checks: a merge being tried)
var COST_ROUNDS = 9;                                                       // (the COST group's rounds: see there)
var WATCHDOG_MS = +process.env.HOURGLASS_SPATIAL_WATCHDOG_MS || 90000;     // (set small to try the retry: every render then counts as hung)

var failures = 0, cases = 0, hangs = 0, renders = 0;
function report(ok, name, detail) {
  if (ok === null) { console.log('INFO ' + name + (detail ? '  ' + detail : '')); return; }
  cases++;
  if (!ok) failures++;
  console.log((ok ? 'PASS ' : 'FAIL ') + name + (detail ? '  ' + detail : ''));
}

/* ---- the page's side ------------------------------------------------------------------- */
function harness() {
  var SR = 48000;
  var A = window.HourglassAudio;
  function seeded(s) { return A._synth.mulberry32(s); }
  var realRandom = Math.random;

  /**
   * One render. o: { E (engine), dur, character, rate (single landings a second), flow (the
   * stream, grains a second; rate if left out), spatial (true: on before it plays; 'onoff': on,
   * then off), frame(t) -> fields over the base ones, evFix (every landing at this x), evShift,
   * volume, seed, flat (compressor and clipper made plain), setup(a), tweak(a) (after the stage),
   * ambience (an id: made at once, seed 1, and chosen), bowlLevel, sandLevel, each(a, t, f) after
   * every frame's update (it may return a promise: the render waits for it), skip(t) (true: no
   * update this frame, as on a hidden page), track (what is connected to what is kept: __edges),
   * drift (false: Surround standing still, Around; else moving, Drift, as the engine comes) }
   * Resolves to { L, R, a (the engine), ms (the render alone), panners (made on its context) }.
   */
  window.__scene = function (o) {
    var E = o.E ? window[o.E] : A;
    Math.random = seeded(o.seed || 4242);
    var off = new OfflineAudioContext(2, Math.round(SR * o.dur), SR);
    Object.defineProperty(off, 'state', { get: function () { return 'running'; } });
    var a = new E(), panners = 0, mk = off.createPanner;
    off.createPanner = function () { panners++; return mk.apply(off, arguments); };
    edges.clear(); tracking = o.track ? off : null;
    a.ctx = off;
    a.volume = o.volume != null ? o.volume : 0.8;
    if (o.character) a.character = o.character;
    if (o.bowlLevel != null) a.bowlLevel = o.bowlLevel;
    if (o.sandLevel != null) a.sandLevel = o.sandLevel;
    if (o.ambience) { a._makeAmbience(o.ambience, 1); a.ambience = o.ambience; }
    if (a._finishPrep) a._finishPrep();
    a._build();
    if (o.flat) { a.comp.threshold.value = 0; a.comp.knee.value = 0; a.comp.ratio.value = 1; a.clip.curve = null; }
    a._cushion = 1;
    var room = Promise.resolve(false);
    // (what the water does with the stage on: Drift unless o.drift is false, Around; told before the stage, as the app does)
    if (a.setDrift) a.setDrift(o.drift !== false);
    if (o.spatial) {
      room = a.setSpatial(true);
      if (o.spatial === 'onoff') room = a.setSpatial(false);
    }
    window.__last = a;
    if (o.setup) o.setup(a);
    var S = { nev: 0, evX: new Float32Array(64), evV: new Float32Array(64), evK: new Uint8Array(64) };
    var evG = new Float32Array(64), acc = 0, rate = o.rate || 0, flow = o.flow != null ? o.flow : rate;
    var NF = Math.floor((o.dur - 0.1) * 60), ms = 0;
    return room.then(function () {
      if (o.tweak) o.tweak(a);
      for (var k = 0; k < NF; k++) (function (k) {
        var t = k / 60, q = Math.round(t * SR / 128) * 128 / SR;
        off.suspend(q).then(function () {
          var f = { dt: 1 / 60, flow: flow, impacts: flow, tail: 1, fill: 0.4, fillTop: 0.5, bottom: 2400, slides: 0, pouring: false,
                    running: flow > 0, ambient: false, flipping: false, spin: 0, angle: 0, tilt: 0, rushPan: 0, rushPanG: 0, slide: -1, pose: 0 };
          if (o.frame) { var x0 = o.frame(t); for (var kk in x0) f[kk] = x0[kk]; }
          var turn = f.turn != null ? f.turn : f.angle + f.tilt, heard = Math.cos(turn);
          f.turn = turn;
          var r = f.rate != null ? f.rate : rate;
          acc += r / 60;
          var n = 0;
          while (acc >= 1 && n < 64) { acc -= 1; n++; }
          S.nev = n;
          for (var e = 0; e < n; e++) {
            var x = f.evFix != null ? f.evFix : Math.random() - 0.5 + (f.evShift || 0);
            x = x < -1 ? -1 : (x > 1 ? 1 : x);
            evG[e] = x; S.evX[e] = x * heard;                // as app.js: the places as heard, and in the glass
            S.evV[e] = 0.5 + 0.5 * Math.random(); S.evK[e] = 1;
          }
          f.sim = S; f.evG = o.noEvG ? null : evG;
          if (!o.skip || !o.skip(t)) a.update(f);
          Promise.resolve(o.each ? o.each(a, t, f) : 0).then(function () { off.resume(); });
        });
      })(k);
      ms = performance.now();
      return off.startRendering();
    }).then(function (buf) {
      ms = performance.now() - ms;
      Math.random = realRandom;
      tracking = null;
      return { L: buf.getChannelData(0), R: buf.getChannelData(1), a: a, ms: ms, panners: panners };
    });
  };
  /** Near the frame at t0 (called once per frame: true for exactly one of them). */
  window.__at = function (t, t0) { return Math.abs(t - t0) < 0.5 / 60 - 1e-9; };

  /* ---- what is connected to what in a scene's own context, while it asks for it (track) ---- */
  var ids = new WeakMap(), nextId = 1, edges = new Set(), tracking = null;
  function idOf(n) { var i = ids.get(n); if (!i) { i = nextId++; ids.set(n, i); } return i; }
  window.__idOf = idOf;
  var conn = AudioNode.prototype.connect, disc = AudioNode.prototype.disconnect;
  AudioNode.prototype.connect = function (dest, out, inp) {
    if (tracking === this.context && dest instanceof AudioNode) edges.add(idOf(this) + '>' + idOf(dest) + ':' + (out || 0) + ':' + (inp || 0));
    return conn.apply(this, arguments);
  };
  AudioNode.prototype.disconnect = function (dest, out, inp) {
    var r = disc.apply(this, arguments);                      // (it throws before anything is forgotten)
    if (tracking !== this.context) return r;
    var me = idOf(this) + '>', to = dest instanceof AudioNode ? me + idOf(dest) + ':' : me;
    edges.forEach(function (e) {
      if (e.indexOf(to) !== 0) return;
      var q = e.split(':');
      if (typeof dest === 'number' ? q[1] === String(dest) : ((out === undefined || q[1] === String(out)) && (inp === undefined || q[2] === String(inp)))) edges.delete(e);
    });
    return r;
  };
  /** How many connections there are now, and how many go into the engine's bus, its rumble filter, its Sand level, the ambience's bus. */
  window.__edgeList = function () { return Array.from(edges); };
  window.__edges = function (a) {
    var into = function (n) { var k = '>' + idOf(n) + ':', c = 0; edges.forEach(function (e) { if (e.indexOf(k) > 0) c++; }); return c; };
    return { all: edges.size, bus: into(a.bus), rumble: into(a.rumble), sand: into(a.gSand), amb: into(a.ambBus), conv: into(a.conv) };
  };

  /* ---- measures ---- */
  function biquad(x, type, f, q) {
    var w = 2 * Math.PI * f / SR, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), b0, b1, b2, a0 = 1 + al, a1 = -2 * c, a2 = 1 - al;
    if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = (1 - c) / 2; } else { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = (1 + c) / 2; }
    var y = new Float64Array(x.length), x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (var i = 0; i < x.length; i++) { var v = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; }
    return y;
  }
  function band(x, lo, hi) { return biquad(biquad(biquad(biquad(x, 'hp', lo, 0.707), 'hp', lo, 0.707), 'lp', hi, 0.707), 'lp', hi, 0.707); }
  function pw(x, a, b) { var s = 0; for (var i = a; i < b; i++) s += x[i] * x[i]; return s / Math.max(1, b - a); }
  function db(p) { return 10 * Math.log10(p + 1e-30); }
  function r2(v) { return Math.round(v * 100) / 100; }
  /** ITD (µs, + the right ear leads) from the cross-correlation of 300-1500 Hz (or of lo-hi Hz), and its peak. */
  function itd(L, R, a, b, lo, hi) {
    var l = band(L, lo || 300, hi || 1500), r = band(R, lo || 300, hi || 1500), M = 48, best = -1e30, bd = 0, c = [];
    for (var d = -M; d <= M; d++) { var s = 0; for (var i = a + M; i < b - M; i++) s += l[i] * r[i + d]; c.push(s); if (s > best) { best = s; bd = d; } }
    var k = bd + M, frac = 0;
    if (k > 0 && k < c.length - 1) { var y0 = c[k - 1], y1 = c[k], y2 = c[k + 1], den = y0 - 2 * y1 + y2; if (den < 0) frac = 0.5 * (y0 - y2) / den; }
    return Math.round(-(bd + frac) / SR * 1e6);
  }
  window.__measure = function (o, t0, t1) {
    var a = Math.floor(t0 * SR), b = Math.min(o.L.length, Math.floor(t1 * SR)), L = o.L, R = o.R;
    var pl = pw(L, a, b), pr = pw(R, a, b), slr = 0, pm = 0, pk = 0;
    for (var i = a; i < b; i++) { slr += L[i] * R[i]; var m = 0.5 * (L[i] + R[i]); pm += m * m; pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i])); }
    var n = b - a;
    var bands = [250, 500, 1000, 2000, 4000, 8000].map(function (fc) {
      return r2(db(0.5 * (pw(band(L, fc / Math.SQRT2, fc * Math.SQRT2), a, b) + pw(band(R, fc / Math.SQRT2, fc * Math.SQRT2), a, b))));
    });
    var hl = band(L, 2000, 4000), hr = band(R, 2000, 4000);
    return { rms: r2(db(0.5 * (pl + pr))), peak: r2(20 * Math.log10(pk + 1e-30)), pk: pk, corr: r2(slr / n / Math.sqrt(pl * pr + 1e-30)),
             mono: r2(db(pm / n)), ild: r2(db(pr) - db(pl)), ildHi: r2(db(pw(hr, a, b)) - db(pw(hl, a, b))), itd: itd(L, R, a, b), bands: bands };
  };
  /** The largest step of the level in either ear, dB per ms, from 10 ms windows over [t0, t1). */
  window.__jump = function (o, t0, t1) {
    var W = SR / 100, a = Math.floor(t0 * SR), b = Math.floor(t1 * SR), worst = 0, at = 0;
    [o.L, o.R].forEach(function (x) {
      var prev = null;
      for (var s = a; s + W <= b; s += W) {
        var p = 0; for (var i = s; i < s + W; i++) p += x[i] * x[i];
        var l = 10 * Math.log10(p / W + 1e-12);
        if (prev !== null && l > -60 && prev > -60 && Math.abs(l - prev) / 10 > worst) { worst = Math.abs(l - prev) / 10; at = s / SR; }
        prev = l;
      }
    });
    return { worst: r2(worst), at: r2(at) };
  };
  /** How far apart two renders are (over [t0, t1) if given): the difference, in dB under the first (-200: the same samples). */
  window.__apart = function (x, y, t0, t1) {
    var e = 0, d = 0, a = t0 ? Math.floor(t0 * SR) : 0, b = t1 ? Math.min(x.L.length, Math.floor(t1 * SR)) : x.L.length;
    for (var i = a; i < b; i++) { var u = x.L[i] - y.L[i], v = x.R[i] - y.R[i]; d += u * u + v * v; e += x.L[i] * x.L[i] + x.R[i] * x.R[i]; }
    return d === 0 ? -200 : r2(10 * Math.log10(d / e));
  };
  /** The peak (dBFS, either ear) of what is left above fc Hz over [t0, t1): a click is all of it, a tone under fc none. */
  window.__click = function (o, fc, t0, t1) {
    var a = Math.floor(t0 * SR), b = Math.min(o.L.length, Math.floor(t1 * SR)), pk = 0;
    [o.L, o.R].forEach(function (x) {
      var y = biquad(biquad(x, 'hp', fc, 0.54), 'hp', fc, 1.31);
      for (var i = a; i < b; i++) if (Math.abs(y[i]) > pk) pk = Math.abs(y[i]);
    });
    return r2(20 * Math.log10(pk + 1e-12));
  };
  /** ITD (µs) and ILD (dB) of each window of w s over [t0, t1), in the band lo-hi Hz. */
  window.__windows = function (o, t0, t1, w, lo, hi) {
    var out = { itd: [], ild: [] }, l = band(o.L, lo, hi), r = band(o.R, lo, hi);
    for (var t = t0; t + w <= t1 + 1e-9; t += w) {
      var a = Math.floor(t * SR), b = Math.floor((t + w) * SR);
      out.itd.push(itd(o.L, o.R, a, b, lo, hi)); out.ild.push(r2(db(pw(r, a, b)) - db(pw(l, a, b))));
    }
    return out;
  };
  /** The level (dB, both ears) over [t0, t1). */
  window.__level = function (o, t0, t1) {
    var a = Math.floor(t0 * SR), b = Math.min(o.L.length, Math.floor(t1 * SR));
    return r2(db(0.5 * (pw(o.L, a, b) + pw(o.R, a, b))));
  };
  /* ---- the water's measures (any rate) ---- */
  function bq2(x, type, f, q, sr) {
    var w = 2 * Math.PI * f / sr, c = Math.cos(w), s = Math.sin(w), al = s / (2 * q), b0, b1, b2, a0 = 1 + al, a1 = -2 * c, a2 = 1 - al;
    if (type === 'lp') { b0 = (1 - c) / 2; b1 = 1 - c; b2 = (1 - c) / 2; } else { b0 = (1 + c) / 2; b1 = -(1 + c); b2 = (1 + c) / 2; }
    var y = new Float64Array(x.length), x1 = 0, x2 = 0, y1 = 0, y2 = 0;
    for (var i = 0; i < x.length; i++) { var v = (b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0; x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v; }
    return y;
  }
  /** x band-passed lo..hi Hz (fourth-order Butterworth each side; 0: that side open), at the rate sr. */
  window.__band = function (x, lo, hi, sr) {
    var y = x;
    if (lo) y = bq2(bq2(y, 'hp', lo, 0.5412, sr), 'hp', lo, 1.3066, sr);
    if (hi) y = bq2(bq2(y, 'lp', hi, 0.5412, sr), 'lp', hi, 1.3066, sr);
    return y;
  };
  window.__pw = pw;
  /** IACC of the octave about fc (the largest normalised cross-correlation within +-1 ms) over [t0, t1). */
  window.__iacc = function (o, fc, t0, t1) {
    var l = window.__band(o.L, fc / Math.SQRT2, fc * Math.SQRT2, SR), r = window.__band(o.R, fc / Math.SQRT2, fc * Math.SQRT2, SR);
    var a = Math.floor(t0 * SR), b = Math.floor(t1 * SR), M = SR / 1000, best = 0, el = 0, er = 0, i;
    for (i = a; i < b; i++) { el += l[i] * l[i]; er += r[i] * r[i]; }
    for (var d = -M; d <= M; d++) { var s = 0; for (i = a + M; i < b - M; i++) s += l[i] * r[i + d]; if (Math.abs(s) > Math.abs(best)) best = s; }
    return r2(Math.abs(best) / Math.sqrt(el * er + 1e-30));
  };
  /** |X(f)|^2 of x[a .. a+n) at the frequency f, at the rate sr. */
  window.__pf = function (x, a, n, f, sr) {
    var w = 2 * Math.PI * f / sr, re = 0, im = 0;
    for (var i = 0; i < n; i++) { var v = x[a + i] || 0; if (v) { re += v * Math.cos(w * i); im -= v * Math.sin(w * i); } }
    return re * re + im * im;
  };
  /**
   * The level difference (right minus left, dB) in lo..hi Hz, in windows of w s every `step` s
   * over [t0, t1): its range, and its largest normalised autocorrelation at lags 2..30 s away
   * from (+-w: a series of w s windows stays like itself that far about a repeat) every multiple
   * of the lengths in `loops` (s); `lags`: how many lags were left to look at (none: a water that
   * repeats itself more often than that cannot be told by its autocorrelation, only by its range).
   */
  window.__ildSeries = function (o, lo, hi, t0, t1, w, step, loops) {
    var l = window.__band(o.L, lo, hi, SR), r = window.__band(o.R, lo, hi, SR), x = [], t, i, k;
    for (t = t0; t + w <= t1 + 1e-9; t += step) { var a = Math.floor(t * SR), b = Math.floor((t + w) * SR); x.push(db(pw(r, a, b)) - db(pw(l, a, b))); }
    var mn = Math.min.apply(null, x), mx = Math.max.apply(null, x), m = 0;
    x.forEach(function (v) { m += v / x.length; });
    var y = x.map(function (v) { return v - m; }), worst = -1, at = 0, nl = 0, cs = [];
    for (k = Math.round(2 / step); k <= Math.round(30 / step) && k < y.length - 4; k++) {
      var lag = k * step;
      if ((loops || []).some(function (L) { var j = Math.round(lag / L); return j > 0 && Math.abs(lag - j * L) <= w; })) { cs.push(null); continue; }
      nl++;
      var s = 0, e1 = 0, e2 = 0;
      for (i = 0; i + k < y.length; i++) { s += y[i] * y[i + k]; e1 += y[i] * y[i]; e2 += y[i + k] * y[i + k]; }
      var c = s / Math.sqrt(e1 * e2 + 1e-30);
      cs.push(c);
      if (c > worst) { worst = c; at = lag; }
    }
    return { range: r2(mx - mn), ac: r2(worst), lag: r2(at), n: x.length, lags: nl, cs: cs, lag0: Math.round(2 / step) * step, step: step };
  };
  /** Where an impulse begins in x[a .. b): its first sample at or above a tenth of `pk` (else of its own peak there), or -1. */
  window.__onset = function (x, a, b, pk) {
    if (pk == null) { pk = 0; for (var j = a; j < b; j++) pk = Math.max(pk, Math.abs(x[j])); }
    for (var i = a; i < b; i++) if (Math.abs(x[i]) >= 0.1 * pk) return i;
    return -1;
  };
  /** The places of the water's scenes (and of the default, and of the drops) that are within 25 degrees of ahead or at +-90. */
  window.__frontFree = function (S) {
    var bad = [], look = function (a, what) { var x = Math.abs(((a + 540) % 360) - 180); if (x < 25 || x === 90) bad.push(what + ' at ' + a); };
    Object.keys(S.scene).forEach(function (id) {
      S.scene[id].forEach(function (lay, i) { (lay.e || []).forEach(function (e) { look(e[1], id + ' layer ' + i); }); });
    });
    S.def.e.forEach(function (e) { look(e[1], 'the default'); });
    S.drip.at.forEach(function (a) { look(a, 'a drop'); look(-a, 'a drop'); });
    return bad;
  };
  /** Switch the stage on from inside a scene's each(): a promise the render waits for. */
  window.__on = function (a) { return a.setSpatial(true); };

  /* ---- the sand's colour: third octaves, the HRTF set, the frontal cue (round 1's probe, cue.py) ---- */
  var THIRDS = [];
  for (var k3 = -10; k3 <= 13; k3++) THIRDS.push(1000 * Math.pow(2, k3 / 3));      // 100 Hz .. 16 kHz
  window.__THIRDS = THIRDS;
  function fft(re, im) {
    var n = re.length, i, j, k, m;
    for (i = 1, j = 0; i < n; i++) { for (m = n >> 1; j & m; m >>= 1) j ^= m; j ^= m; if (i < j) { var t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; } }
    for (var len = 2; len <= n; len <<= 1) {
      var ang = -2 * Math.PI / len, wr = Math.cos(ang), wi = Math.sin(ang);
      for (i = 0; i < n; i += len) {
        var cr = 1, ci = 0;
        for (k = 0; k < len / 2; k++) {
          var a = i + k, b = a + len / 2, xr = re[b] * cr - im[b] * ci, xi = re[b] * ci + im[b] * cr;
          re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
          var nr = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = nr;
        }
      }
    }
  }
  /** The power spectrum (bins 0..N/2) of each of xs over [a, b): Welch, N-point Hann windows, half overlap (one window, zero-padded, if shorter). */
  function welch(xs, a, b, N) {
    var w = new Float64Array(N), P = new Float64Array(N / 2 + 1), segs = 0, i;
    for (i = 0; i < N; i++) w[i] = b - a >= N ? 0.5 - 0.5 * Math.cos(2 * Math.PI * i / N) : 1;
    xs.forEach(function (x) {
      for (var s = a; s === a || s + N <= b; s += N / 2) {
        var re = new Float64Array(N), im = new Float64Array(N);
        for (i = 0; i < N && s + i < b; i++) re[i] = x[s + i] * w[i];
        fft(re, im);
        for (i = 0; i <= N / 2; i++) P[i] += re[i] * re[i] + im[i] * im[i];
        segs++;
        if (s + N >= b) break;
      }
    });
    for (i = 0; i <= N / 2; i++) P[i] /= segs;
    return P;
  }
  /** Mean power per third octave (100 Hz..16 kHz, dB) of xs (averaged) over [a, b); N: the FFT length (8192; an impulse response: 4096, unwindowed). */
  window.__thirds = function (xs, a, b, N) {
    N = N || 8192;
    var P = welch(xs, a, b, N), df = SR / N;
    return THIRDS.map(function (c) {
      var s = 0, n = 0;
      for (var i = Math.ceil(c * Math.pow(2, -1 / 6) / df); i * df < c * Math.pow(2, 1 / 6); i++) { s += P[i]; n++; }
      return 10 * Math.log10(s / Math.max(1, n) + 1e-30);
    });
  };
  /** What the browser's HRTF does to an impulse from each of dirs ([az, el]): per direction { L, R, ear } third-octave powers (dB), as the speakers' panners make it. */
  window.__hrirs = async function (dirs) {
    var each = 1024, off = new OfflineAudioContext(2, each * (dirs.length + 1), SR), imp = off.createBuffer(1, 1, SR);
    imp.getChannelData(0)[0] = 1;
    dirs.forEach(function (d, i) {
      var s = off.createBufferSource(), p = off.createPanner(), a = d[0] * Math.PI / 180, e = d[1] * Math.PI / 180;
      p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 1; p.rolloffFactor = 0;
      p.channelCount = 1; p.channelCountMode = 'explicit';
      p.positionX.value = Math.sin(a) * Math.cos(e); p.positionY.value = Math.sin(e); p.positionZ.value = -Math.cos(a) * Math.cos(e);
      s.buffer = imp; s.connect(p); p.connect(off.destination); s.start(i * each / SR);
    });
    var rb = await off.startRendering(), L = rb.getChannelData(0), R = rb.getChannelData(1);
    return dirs.map(function (d, i) {
      var l = window.__thirds([L], i * each, (i + 1) * each, 4096), r = window.__thirds([R], i * each, (i + 1) * each, 4096);
      return { L: l, R: r, ear: l.map(function (v, k) { return 10 * Math.log10(0.5 * (Math.pow(10, v / 10) + Math.pow(10, r[k] / 10))); }) };
    });
  };
  /** The response (dB) at the third octaves of a list of [type, Hz, Q, dB] as BiquadFilterNodes make them (a shelf's Q is not theirs). */
  window.__eqAt = function (list) {
    var c = new OfflineAudioContext(1, 128, SR), f = Float32Array.from(THIRDS), tot = THIRDS.map(function () { return 0; });
    list.forEach(function (e) {
      var b = c.createBiquadFilter(), m = new Float32Array(f.length), ph = new Float32Array(f.length);
      b.type = e[0]; b.frequency.value = e[1]; b.Q.value = e[2]; b.gain.value = e[3];
      b.getFrequencyResponse(f, m, ph);
      for (var k = 0; k < f.length; k++) tot[k] += 20 * Math.log10(m[k]);
    });
    return tot;
  };
  /**
   * The stage's colour against the HRTF set (round 1's cue.py): DF, its diffuse field (the whole sphere
   * every 15 degrees, cos(elevation)-weighted, both ears); the target of its correction, E = -(DF -
   * DF(1 kHz)) - X, X the low end the speakers' crosstalk adds (the stage's transfer without its
   * correction, against the speakers' power sum as its links weigh them, below 1 kHz, 0 dB at 1 kHz);
   * and, per character in o.chars, the frontal cue slope of what it leaves (its transfer, on against
   * off, on the frontal DTF H(0, 0) - DF, 400 Hz..16 kHz, each less its mean there). E (engine) 'Ref'
   * for the release before. 20 s of a running glass each, the sand alone (no room).
   */
  window.__cue = async function (o) {
    var A = window.HourglassAudio, Sg = A._stage.STAGE, E = o.E || 'HourglassAudio', St = window[E]._stage.STAGE, dirs = [], i, k;
    for (var el = -45; el <= 90; el += 15) for (var az = 0; az < 360; az += 15) { if (el === 90 && az) continue; dirs.push([az, el]); }
    var ng = dirs.length, spk = St.ring.concat(St.inner);
    spk.forEach(function (d) { dirs.push(d); });
    dirs.push([0, 0]);
    var H = await window.__hrirs(dirs), wsum = 0, df = THIRDS.map(function () { return 0; });
    for (i = 0; i < ng; i++) {
      var w = dirs[i][1] === 90 ? 24 * (1 - Math.cos(7.5 * Math.PI / 180)) : Math.cos(dirs[i][1] * Math.PI / 180);
      wsum += w;
      for (k = 0; k < THIRDS.length; k++) df[k] += w * Math.pow(10, H[i].ear[k] / 10);
    }
    df = df.map(function (v) { return 10 * Math.log10(v / wsum); });
    var front = H[dirs.length - 1].ear, i1k = THIRDS.indexOf(1000);
    var sand = function (sp, ch, noEq) {
      var keep = St.eq;
      if (noEq) St.eq = [];
      var p = window.__scene({ E: E, dur: o.dur || 20, rate: 60, spatial: sp, seed: 9, character: ch, flat: true, frame: function () { return { bottom: 2400 }; },
        tweak: function (a) { if (sp) a._stage.conv.disconnect(a.rumble); else a.conv.disconnect(a.rumble); } });
      return p.then(function (r) { St.eq = keep; return r; }, function (e) { St.eq = keep; throw e; });
    };
    var spec = function (r) { return window.__thirds([r.L, r.R], Math.round(1.5 * SR), r.L.length); };
    var out = { f: THIRDS, df: df, front: front, chars: {} };
    if (o.target) {
      // X: the transfer without the correction against the speakers' power sum, weighed by the links as they stand
      var on0 = await sand(true, 'asmr', true), off0 = await sand(false, 'asmr'), T = spec(on0), F = spec(off0), S = on0.a._stage, wj = spk.map(function () { return 0; });
      for (var key in S.bars) [S.bars[key].L, S.bars[key].R].forEach(function (e) { e.g.forEach(function (n, j) { wj[j] += n.gain.value * n.gain.value; }); });
      var ws = wj.reduce(function (x, y) { return x + y; }, 0);
      var inc = THIRDS.map(function (f, k) { var s = 0; for (var j = 0; j < spk.length; j++) s += wj[j] / ws * Math.pow(10, H[ng + j].ear[k] / 10); return 10 * Math.log10(s); });
      var d = T.map(function (v, k) { return v - F[k] - inc[k]; });
      out.X = THIRDS.map(function (f, k) { return f < 1000 * 0.99 ? d[k] - d[i1k] : 0; });
      out.E = THIRDS.map(function (f, k) { return -(df[k] - df[i1k]) - out.X[k]; });
      out.T0 = T.map(function (v, k) { return v - F[k]; });
      out.inc = inc; out.w = wj.map(function (v) { return v / ws; });
    }
    for (var ch of (o.chars || [])) {
      var on = spec(await sand(true, ch)), off = spec(await sand(false, ch)), meas = on.map(function (v, k) { return v - off[k]; });
      var m = THIRDS.map(function (f) { return f >= 400 && f <= 16000; }), mean = function (x) { var s = 0, n = 0; x.forEach(function (v, k) { if (m[k]) { s += v; n++; } }); return s / n; };
      var dtf = front.map(function (v, k) { return v - df[k]; }), md = mean(dtf), mm = mean(meas), ab = 0, aa = 0;
      THIRDS.forEach(function (f, k) { if (m[k]) { ab += (dtf[k] - md) * (meas[k] - mm); aa += (dtf[k] - md) * (dtf[k] - md); } });
      out.chars[ch] = { slope: Math.round(100 * ab / aa) / 100, meas: meas };
    }
    return out;
  };
  /** The rms (dB) of eq's response less the target E over 200 Hz..10 kHz, each less its mean difference there. */
  window.__eqFit = function (eq, E) {
    var r = window.__eqAt(eq), d = [], s = 0;
    THIRDS.forEach(function (f, k) { if (f >= 200 * 0.99 && f <= 10000 * 1.01) d.push(r[k] - E[k]); });
    var m = d.reduce(function (x, y) { return x + y; }, 0) / d.length;
    d.forEach(function (v) { s += (v - m) * (v - m); });
    return Math.round(100 * Math.sqrt(s / d.length)) / 100;
  };
  /** Integrated loudness (BS.1770: K-weighted, 400 ms blocks every 100 ms, gated at -70 and -10 LU) of a render over [t0, t1). */
  window.__lufs = function (o, t0, t1) {
    var k = function (x) {
      var st = [[[1.53512485958697, -2.69169618940638, 1.19839281085285], [1, -1.69065929318241, 0.73248077421585]], [[1, -2, 1], [1, -1.99004745483398, 0.99007225036621]]], y = Float64Array.from(x);
      st.forEach(function (c) { var b = c[0], a = c[1], x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (var i = 0; i < y.length; i++) { var v = b[0] * y[i] + b[1] * x1 + b[2] * x2 - a[1] * y1 - a[2] * y2; x2 = x1; x1 = y[i]; y2 = y1; y1 = v; y[i] = v; } });
      return y;
    };
    var l = k(o.L), r = k(o.R), B = Math.round(0.4 * SR), H = Math.round(0.1 * SR), z = [];
    for (var s = Math.floor(t0 * SR); s + B <= Math.floor(t1 * SR); s += H) z.push(window.__pw(l, s, s + B) + window.__pw(r, s, s + B));
    var lk = function (v) { return -0.691 + 10 * Math.log10(v); }, g1 = z.filter(function (v) { return lk(v) > -70; });
    var m1 = g1.reduce(function (x, y) { return x + y; }, 0) / g1.length, g2 = g1.filter(function (v) { return lk(v) > lk(m1) - 10; });
    return Math.round(100 * lk(g2.reduce(function (x, y) { return x + y; }, 0) / g2.length)) / 100;
  };
}

/* ---- the turn, in Node: where the classic sand's moving grains are seen ------------------- */
function slideBulbFromApp() {
  var src = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  var at = src.indexOf('function slideBulb(');
  if (at < 0) throw new Error('app.js has no slideBulb()');
  var depth = 0, i = src.indexOf('{', at);
  for (var j = i; j < src.length; j++) { if (src[j] === '{') depth++; else if (src[j] === '}' && --depth === 0) break; }
  return new Function('return ' + src.slice(at, j + 1))();
}
/**
 * A turn of the classic Sim (as app.js turns it: the angle eased over 1.4 s, the spin fed to the
 * sand), its sand `below` share in the lower bulb; every 6 steps the room x of the centroid of the
 * moving grains (cells that move and grains in the air), and what slideBulb() says.
 */
function simTurn(dir, below) {
  var H = require('./lib/harness.js'), P = H.P;
  var s = new P.Sim({ scale: 1, seed: 5 });
  s.reset(Math.round(s.maxTotal * 0.8));
  if (below > 0) s.fastForward(Math.round(s.nTop * below));
  for (var k = 0; k < 300; k++) { if (!(k & 1)) s.beginFrame(); s.step(); }
  var g = s.geo, N = Math.round(1.4 * P.STEP_HZ), out = [];
  s.flipping = true;
  for (k = 0; k < N; k++) {
    var u = k / N, th = dir * Math.PI * u * u * (3 - 2 * u);
    s.angle = th; s.setMotion(0, 0, dir * Math.PI / 1.4 * 6 * u * (1 - u), 0, H.LAM, 0);
    if (!(k & 1)) s.beginFrame();
    s.step();
    if (k % 6) continue;
    var c = Math.cos(th), sn = Math.sin(th), sx = 0, n = 0;
    for (var y = 0; y < s.H; y++) for (var x = 0; x < s.W; x++) if (s.cell[y * s.W + x] === P.MOVE) { sx += (x + 0.5 - g.cx) * c - (y + 0.5 - g.cy) * sn; n++; }
    for (var i = 0; i < s.np; i++) { sx += (s.px[i] - g.cx) * c - (s.py[i] - g.cy) * sn; n++; }
    out.push({ th: th, n: n, x: n ? sx / n / g.HB : 0, nT: s.nTop, nB: s.total - s.nTop });
  }
  return out;
}

async function main() {
  var server = await new Promise(function (res, rej) { var s = Server.start(PORT, ROOT, function () { res(s); }); s.on('error', rej); });
  var browser = await chromium.launch();
  var baseSrc = childProcess.execFileSync('git', ['show', SOUND_BASE + ':' + AUDIO.slice(1)], { cwd: ROOT, encoding: 'utf8' })
    .replace('root.HourglassAudio = HourglassAudio;', 'root.HourglassAudioBase = HourglassAudio;');
  var refSrc = childProcess.execFileSync('git', ['show', SOUND_REF + ':' + AUDIO.slice(1)], { cwd: ROOT, encoding: 'utf8' })
    .replace('root.HourglassAudio = HourglassAudio;', 'root.HourglassAudioRef = HourglassAudio;');
  var page = null;
  /** A fresh page; after a hang, a fresh browser too (one whose render hung may not close a page or open another). */
  async function fresh(hard) {
    var wait = function (p) { return Promise.race([p.catch(function () {}), new Promise(function (r) { setTimeout(r, 10000); })]); };
    if (page) await wait(page.close());
    if (hard) {
      var old = browser;
      await wait(old.close());
      try { if (old.process && old.process()) old.process().kill('SIGKILL'); } catch (e) {}
      browser = await chromium.launch();
    }
    page = await browser.newPage();
    page.on('pageerror', function (e) { console.log('INFO page error  ' + e.message); });
    await page.route(BASE + '/__spatial.html', function (r) {
      r.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><script src="' + AUDIO + '"></script><script src="/__base-audio.js"></script><script src="/__ref-audio.js"></script>' });
    });
    await page.route(BASE + '/__base-audio.js', function (r) { r.fulfill({ contentType: 'text/javascript', body: baseSrc }); });
    await page.route(BASE + '/__ref-audio.js', function (r) { r.fulfill({ contentType: 'text/javascript', body: refSrc }); });
    if (ENGINE) await page.route(BASE + AUDIO, function (r) { r.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(ENGINE, 'utf8') }); });
    await page.goto(BASE + '/__spatial.html');
    await page.evaluate(harness);
    // The browser loads its HRTF data when the first HRTF panner is made, on a thread of its own. An
    // offline render that has to wait for that load now and then never ends; one that finds the data
    // loaded has never been seen to hang. So: a panner, kept, and a moment for the load.
    await page.evaluate(function () {
      var c = window.__warm = new OfflineAudioContext(1, 128, 48000), p = window.__warmPanner = c.createPanner();
      p.panningModel = 'HRTF';
      return new Promise(function (r) { setTimeout(r, +(window.__warmMs || 1500)); });
    });
  }
  /** One job in the page, with a watchdog: a render that hangs is done once more on a fresh page. */
  var ONLY = process.env.HOURGLASS_SPATIAL_ONLY ? new RegExp(process.env.HOURGLASS_SPATIAL_ONLY) : null;
  function want(group) { return !ONLY || ONLY.test(group); }       // (HOURGLASS_SPATIAL_ONLY: a regular expression of the groups to run)
  async function job(name, fn, arg, ms) {
    for (var k = 0; k < 2; k++) {
      var timer, hung = false;
      var r = await Promise.race([page.evaluate(fn, arg), new Promise(function (res) { timer = setTimeout(function () { hung = true; res(null); }, ms || WATCHDOG_MS); })]);
      clearTimeout(timer);
      renders++;
      if (!hung) return r;
      hangs++;
      console.log('INFO ' + name + ': a render hung (no end after ' + (ms || WATCHDOG_MS) / 1000 + ' s); once more on a fresh page');
      await fresh(true);
    }
    throw new Error(name + ': hung twice');
  }
  try {
    await fresh();
    if (ENGINE) report(null, 'the engine held to these checks is ' + ENGINE + ', not the tree\'s');
    var lines = [], cal = {};
    var chars = await page.evaluate(function () { return Object.keys(window.HourglassAudio.CHARACTERS); });

    if (want('off')) {
    /* ---- OFF: the switch off is today, within what a render differs from itself ---------- */
    var off = await job('off', async function () {
      var mix = function (E, sp, flat, cross) {
        return window.__scene({ E: E, dur: 5, rate: 190, flow: 290, spatial: sp, seed: 5, flat: flat, frame: function (t) {
          return { bottom: 6000, slides: 30000, agit: 1, fill: 0.5 };
        }, each: function (a, t) {
          if (Math.abs(t - 1.0) < 0.009) { a.thump(1, 0.3, 1); a.clack(1, -0.2); a.tap(); }
          if (Math.abs(t - 2.0) < 0.009) { a.flipEnd(); a.creak(3, 0.4); }
          if (cross && window.__at(t, 0.3)) return window.__on(a);
          if (cross && window.__at(t, 2.4)) a.setSpatial(false);
        } });
      };
      var base = await mix('HourglassAudioBase', false), base2 = await mix('HourglassAudioBase', false), now = await mix('HourglassAudio', false);
      var onoff = await mix('HourglassAudio', 'onoff'), on = await mix('HourglassAudio', true), cross = await mix('HourglassAudio', false, false, true);
      var fa = await mix('HourglassAudioBase', false, true), fb = await mix('HourglassAudioBase', false, true);
      var k99 = { L: base2.L.map(function (v) { return v * 0.99; }), R: base2.R.map(function (v) { return v * 0.99; }) };
      return { flatSelf: window.__apart(fa, fb), self: window.__apart(base, base2), k99: window.__apart(base, k99), now: window.__apart(base, now), onoff: window.__apart(base, onoff), on: window.__apart(base, on), rms: window.__measure(base, 1, 5).rms,
               cross: window.__apart(base, cross, 4, 5), selfEnd: window.__apart(base, base2, 4, 5), k99End: window.__apart(base, k99, 4, 5), crossMid: window.__apart(base, cross, 1, 2) };
    });
    // (a render here is not the same to the last bit as itself: the same engine twice differs by about -92 dB.
    // Today's engine and this one with the switch off differ by no more than that, and the control, a gain
    // of 0.99 on the base engine's output, by far more: -40 dB)
    var tol = Math.max(off.self, -200) + 3;
    report(off.now <= tol && off.now <= -80, 'OFF: with the switch untouched the sand mix (Sand level 100, thumps, a clack, a tap, a creak) is ' + SOUND_BASE + '\'s, to within what a render differs from itself',
           'difference ' + off.now + ' dB under the sound (' + off.rms + ' dBFS); two renders of the base engine differ by ' + off.self + ' dB' + (off.flatSelf != null ? ' (' + off.flatSelf + ' with the compressor made plain)' : ''));
    report(off.onoff <= tol && off.onoff <= -80, 'OFF: switched on and then off before it plays, the same mix is ' + SOUND_BASE + '\'s, to within the same', 'difference ' + off.onoff + ' dB');
    report(off.cross <= Math.max(off.selfEnd, -200) + 6 && off.cross <= -80 && off.crossMid > -60, 'OFF: switched on while it plays (the thumps, the clack and the tap heard through the stage), then off: a second and a half later the mix is ' + SOUND_BASE + '\'s again, to within the same',
           'difference ' + off.cross + ' dB over the last second (two renders of the base engine: ' + off.selfEnd + ' dB there); while the stage was on ' + off.crossMid + ' dB');
    report(off.k99 > tol && off.k99 > -80 && off.k99End > -80, 'CONTROL: the base engine at a gain of 0.99 is not', 'difference ' + off.k99 + ' dB (' + off.k99End + ' dB over the last second)');
    report(off.on > -60, 'CONTROL: with the stage left on, the mix is not ' + SOUND_BASE + '\'s', 'difference ' + off.on + ' dB');

    }
    if (want('level')) {
    /* ---- LEVEL: each character at 60 and 300 grains a second ---------------------------- */
    var worst = { rms: 0, band: 0, mono: 0, into: -99 };
    for (var ci = 0; ci < chars.length; ci++) {
      for (var rate of [60, 300]) {
        var lv = await job('level ' + chars[ci] + ' ' + rate, async function (arg) {
          var sc = function (sp, vol) {
            return window.__scene({ dur: 7, rate: arg.rate, character: arg.ch, spatial: sp, volume: vol, seed: 9, frame: function () { return { bottom: 2400, slides: 3000 }; } });
          };
          var o0 = await sc(false), o1 = await sc(true), f0 = await sc(false, 1), f1 = await sc(true, 1);
          var A = window.HourglassAudio, master = A.prototype._masterTarget.call({ muted: false, _silenced: false, volume: 1 });
          var into = function (o) { var pk = 0; for (var i = 48000; i < o.L.length; i++) pk = Math.max(pk, Math.abs(o.L[i]), Math.abs(o.R[i])); var y = pk / master;
            return y < 1 ? Math.round(2000 * Math.log10(Math.atanh(y * Math.tanh(1.5)) / 1.5)) / 100 : 99; };
          return { off: window.__measure(o0, 1, 7), on: window.__measure(o1, 1, 7), intoOff: into(f0), intoOn: into(f1) };
        }, { ch: chars[ci], rate: rate });
        var dr = lv.on.rms - lv.off.rms, db = lv.on.bands.map(function (b, i) { return Math.round((b - lv.off.bands[i]) * 10) / 10; });
        var dm = (lv.on.mono - lv.on.rms) - (lv.off.mono - lv.off.rms), bw = db.reduce(function (m, v) { return Math.abs(v) > Math.abs(m) ? v : m; }, 0);
        if (Math.abs(dr) > Math.abs(worst.rms)) worst.rms = dr;
        if (Math.abs(bw) > Math.abs(worst.band)) worst.band = bw;
        if (Math.abs(dm) > Math.abs(worst.mono)) worst.mono = dm;
        if (lv.intoOn > worst.into) worst.into = lv.intoOn;
        var line = chars[ci] + ' ' + rate + '/s: level ' + (dr >= 0 ? '+' : '') + dr.toFixed(2) + ' dB, octaves 250-8k ' + db.join(' ') +
                   ', mono fold ' + (dm >= 0 ? '+' : '') + dm.toFixed(2) + ' dB, corr ' + lv.off.corr + ' -> ' + lv.on.corr + ', into the clipper ' + lv.intoOff + ' -> ' + lv.intoOn + ' dB';
        lines.push(line);
        var cc = cal[chars[ci]] = cal[chars[ci]] || { bands: [0, 0, 0, 0, 0, 0], off: [0, 0, 0, 0, 0, 0], level: 0 };
        db.forEach(function (v, i) { cc.bands[i] += v / 2; cc.off[i] += lv.off.bands[i] / 2; });
        cc.level += dr / 2;
        // (the octaves are the stage's own colour now, the colour of ahead: held by EQFIT, SLOPE and LOUD)
        report(Math.abs(dr) <= 1, 'LEVEL ' + chars[ci] + ' at ' + rate + ' grains/s: within 1 dB of no stage', line);
        report(Math.abs(dm) <= 1, 'MONO ' + chars[ci] + ' at ' + rate + ' grains/s: L+R folded to one is within 1 dB of the fold without the stage', 'fold ' + (lv.on.mono - lv.on.rms).toFixed(2) + ' against ' + (lv.off.mono - lv.off.rms).toFixed(2) + ' dB');
        report(lv.intoOn < 0, 'CLIP ' + chars[ci] + ' at ' + rate + ' grains/s, full volume: what goes into the soft clipper stays under its end', lv.intoOff + ' -> ' + lv.intoOn + ' dB under it');
        // (the steady glass as the app comes: its first character; the others are printed with their levels)
        if (ci === 0) report(lv.on.corr >= 0.15 && lv.on.corr <= 0.6, 'IMAGE ' + chars[ci] + ' at ' + rate + ' grains/s: the ears correlate between 0.15 and 0.6', 'corr ' + lv.on.corr + ' (no stage ' + lv.off.corr + ')');
      }
    }
    report(null, 'level worst ' + worst.rms.toFixed(2) + ' dB, octave worst ' + worst.band + ' dB, mono worst ' + worst.mono.toFixed(2) + ' dB, clipper nearest ' + worst.into + ' dB');

    }
    if (want('place')) {
    /* ---- PLACE: lone grains, the lean ------------------------------------------------- */
    var lone = await job('lone', async function () {
      var one = function (x, th, noG) { return window.__scene({ dur: 6, rate: 40, flow: 0, spatial: true, seed: 3, noEvG: noG, frame: function () { return { evFix: x, turn: th, angle: th }; } }); };
      var p = await one(0.6, 0), m = await one(-0.6, 0), h = await one(0.6, 3.0), c = await one(0.6, 3.0, true);
      return { p: window.__measure(p, 0.5, 6), m: window.__measure(m, 0.5, 6), h: window.__measure(h, 0.5, 6), c: window.__measure(c, 0.5, 6) };
    });
    report(lone.p.itd > 20 && lone.p.ildHi > 1 && lone.m.itd < -20 && lone.m.ildHi < -1 && Math.abs(lone.p.ildHi + lone.m.ildHi) <= 1 && Math.abs(lone.p.ild + lone.m.ild) <= 1,
           'PLACE: a lone grain at +0.6 is right and at -0.6 left, mirrors within 1 dB',
           '+0.6: ITD ' + lone.p.itd + ' us, ILD ' + lone.p.ild + ' dB, 2-4 kHz ' + lone.p.ildHi + ' dB; -0.6: ' + lone.m.itd + ' us, ' + lone.m.ild + ', ' + lone.m.ildHi +
           ' dB; imbalance ' + (lone.p.ild + lone.m.ild).toFixed(2) + ' / ' + (lone.p.ildHi + lone.m.ildHi).toFixed(2) + ' dB');
    report(lone.h.itd < -20 && lone.h.ildHi < -1, 'PLACE: the same grain with the glass turned (almost) half round is heard left, where it is seen',
           'ITD ' + lone.h.itd + ' us, ILD 2-4 kHz ' + lone.h.ildHi + ' dB');
    report(lone.c.itd > 20 && lone.c.ildHi > 1, 'CONTROL: fed its place as heard instead of its place in the glass (evG), the grain is turned twice and heard right',
           'ITD ' + lone.c.itd + ' us, ILD 2-4 kHz ' + lone.c.ildHi + ' dB');
    var lean = await job('lean', async function () {
      var one = function (tilt) { return window.__scene({ dur: 4, rate: 60, spatial: true, seed: 3, frame: function () { return { tilt: tilt, bottom: 2400 }; } }); };
      var l = await one(-0.6), r = await one(0.6);
      return { l: window.__measure(l, 1, 4), r: window.__measure(r, 1, 4) };
    });
    report(lean.l.itd - lean.r.itd > 80 && lean.l.ildHi - lean.r.ildHi > 4, 'PLACE: the glass leaned -0.6 and +0.6 rad (its angle with gravity, clockwise +) moves the landings clearly, to the side its lower bulb is seen on',
           'ITD ' + lean.l.itd + ' -> ' + lean.r.itd + ' us, ILD 2-4 kHz ' + lean.l.ildHi + ' -> ' + lean.r.ildHi + ' dB');

    }
    if (want('turn')) {
    /* ---- THE TURN: the sign, pinned to where the sliding sand is seen ------------------- */
    var slideBulb = slideBulbFromApp(), seen = {};
    for (var dir of [1, -1]) for (var below of [0.9, 0.1]) {
      var tr = simTurn(dir, below), wx = 0, wn = 0, sx = 0, agree = 0, tot = 0;
      tr.forEach(function (r) {
        wx += r.x * r.n; wn += r.n;
        var at = 0.55 * slideBulb(r.th, r.nT, r.nB) * Math.sin(r.th);     // where the stage's rush bar is seen across (its y along the glass, turned)
        sx += at * r.n;
        if (Math.abs(r.x) > 0.05) { tot += r.n; if (at * r.x > 0) agree += r.n; }
      });
      seen[dir + '/' + below] = { sand: wx / wn, stage: sx / wn, agree: agree / tot };
    }
    var keys = Object.keys(seen);
    report(keys.every(function (k) { var v = seen[k]; return v.sand * v.stage > 0 && v.agree > 0.9; }) && seen['1/0.9'].sand < 0 && seen['-1/0.9'].sand > 0,
           'TURN: the moving grains of a clockwise turn (sand below) are seen on the left, of an anticlockwise one on the right, and slideBulb() puts the slide on their side in each',
           keys.map(function (k) { var v = seen[k]; return (k[0] === '1' ? 'cw' : 'ccw') + ' below ' + k.split('/')[1] + ': sand ' + v.sand.toFixed(2) + ', stage ' + v.stage.toFixed(2) + ', ' + Math.round(100 * v.agree) + '%'; }).join('; '));
    var other = keys.filter(function (k) { var v = seen[k]; return Math.sin(k[0] === '1' ? 1 : -1) * 0.55 * (+k.split('/')[1] > 0.5 ? 1 : -1) * v.sand > 0; });
    report(other.length === 0, 'CONTROL: today\'s rush pan, sin(angle), is on the other side of the sand where the sand is below or above',
           keys.map(function (k) { return k + ': sin(angle) ' + (k[0] === '1' ? '+' : '-') + ', sand ' + seen[k].sand.toFixed(2); }).join('; '));
    var turn = await job('turn', async function () {
      // the slide alone, mid-turn (a quarter turn each way), in the lower bulb as slideBulb() puts it, and in the upper (the control)
      var one = function (th, slide) {
        return window.__scene({ dur: 3, rate: 0, flow: 0, spatial: true, seed: 3, frame: function () {
          return { turn: th, angle: th, flipping: true, spin: 2.5, slides: 120000, slide: slide, fill: 0.5 };
        } });
      };
      var cw = await one(Math.PI / 2, -1), ccw = await one(-Math.PI / 2, -1), up = await one(Math.PI / 2, 1);
      return { cw: window.__measure(cw, 0.8, 3), ccw: window.__measure(ccw, 0.8, 3), up: window.__measure(up, 0.8, 3) };
    });
    report(turn.cw.itd < -40 && turn.cw.ild < -1 && turn.ccw.itd > 40 && turn.ccw.ild > 1, 'TURN: the slide in the lower bulb a quarter turn clockwise is heard left, anticlockwise right',
           'cw ITD ' + turn.cw.itd + ' us, ILD ' + turn.cw.ild + ' dB; ccw ' + turn.ccw.itd + ' us, ' + turn.ccw.ild + ' dB');
    report(turn.up.itd > 40, 'CONTROL: the slide put in the other bulb is heard on the other side', 'cw, upper bulb: ITD ' + turn.up.itd + ' us, ILD ' + turn.up.ild + ' dB');

    }
    if (want('image')) {
    /* ---- IMAGE control: one speaker dead ahead ----------------------------------------- */
    var mono1 = await job('image control', async function () {
      var S = window.HourglassAudio._stage.STAGE, ring = S.ring, inner = S.inner;
      S.ring = ring.map(function () { return [0, 0]; }); S.inner = [[0, 0], [0, 0]];
      var o = await window.__scene({ dur: 5, rate: 60, spatial: true, seed: 9, frame: function () { return { bottom: 2400 }; } });
      S.ring = ring; S.inner = inner;
      return window.__measure(o, 1, 5);
    });
    report(mono1.corr > 0.6, 'CONTROL: every bar into one speaker dead ahead is a point in the head (the ears correlate over 0.6)', 'corr ' + mono1.corr);

    }
    if (want('still')) {
    /* ---- STILL: nothing scheduled, no panner set; the end of a turn -------------------- */
    var still = await job('still', async function () {
      var count = { gains: 0, pans: 0 }, nodes = null;
      var proto = AudioParam.prototype, sta = proto.setTargetAtTime;
      var o = await window.__scene({ dur: 10.5, rate: 60, spatial: true, seed: 3, setup: function (a) {
        var S = a._stage, g = [];
        for (var k in S.bars) [S.bars[k].L, S.bars[k].R].forEach(function (e) { e.g.forEach(function (n) { g.push(n.gain); }); });
        nodes = g;
        S.spk.forEach(function (p) {
          ['positionX', 'positionY', 'positionZ', 'orientationX'].forEach(function (k) {
            var prm = p[k];
            Object.defineProperty(prm, 'value', { set: function () { count.pans++; }, get: function () { return 0; } });
            prm.setValueAtTime = prm.setTargetAtTime = prm.linearRampToValueAtTime = function () { count.pans++; return this; };
          });
          p.setPosition = p.setOrientation = function () { count.pans++; };
        });
      }, each: function (a, t) {
        if (t > 0.5 && !proto.__counted) {
          proto.__counted = true;
          proto.setTargetAtTime = function () { if (nodes.indexOf(this) >= 0) count.gains++; return sta.apply(this, arguments); };
        }
      }, frame: function () { return { bottom: 2400, fill: 0.4 }; } });
      proto.setTargetAtTime = sta; delete proto.__counted;
      // control: the same, placed every frame
      var c2 = 0, o2;
      var S0 = window.HourglassAudio.prototype._stagePlace;
      window.HourglassAudio.prototype._stagePlace = function (st, t) { this._stage.at[0] += 1; return S0.call(this, st, t); };
      proto.setTargetAtTime = function () { c2++; return sta.apply(this, arguments); };
      o2 = await window.__scene({ dur: 2, rate: 0, flow: 0, spatial: true, seed: 3 });
      proto.setTargetAtTime = sta;
      window.HourglassAudio.prototype._stagePlace = S0;
      return { gains: count.gains, pans: count.pans, control: c2 };
    });
    report(still.gains === 0 && still.pans === 0, 'STILL: 10 s of a steady glass schedule no gain of the stage and set no panner after it is built', still.gains + ' gains, ' + still.pans + ' panner settings');
    report(still.control > 100, 'CONTROL: a stage that places its bars every frame schedules', still.control + ' schedules in 2 s');
    var snap = await job('snap', async function () {
      // a turn ends: the angle eases to half a turn, then snaps to 0 as the glass's ends swap (and the
      // bulbs' fills with them). A steady noise in the left channel of the grains' fader only, so the
      // land bar's left end is heard alone: where it is seen must not move.
      var one = function () {
        return window.__scene({ dur: 3.4, rate: 0, flow: 0, spatial: true, seed: 3, tweak: function (a) {
          var ctx = a.ctx, n = ctx.createBufferSource(), m = ctx.createChannelMerger(2);
          n.buffer = a.white; n.loop = true; n.connect(m, 0, 0); m.connect(a.gTicks); n.start(0);
        }, frame: function (t) {
          var u = Math.min(1, Math.max(0, (t - 0.3) / 1.4)), th = Math.PI * u * u * (3 - 2 * u);
          return t >= 2.0 ? { turn: 0, angle: 0, fill: 0.3, fillTop: 0.6, slide: 1 } : { turn: th, angle: th, fill: 0.6, fillTop: 0.3, slide: -1 };
        } });
      };
      var ears = function (o, t0, t1) {
        var a = Math.floor(t0 * 48000), b = Math.floor(t1 * 48000), l = 0, r = 0;
        for (var i = a; i < b; i++) { l += o.L[i] * o.L[i]; r += o.R[i] * o.R[i]; }
        return [Math.round(1000 * Math.log10(l / (b - a))) / 100, Math.round(1000 * Math.log10(r / (b - a))) / 100];
      };
      var o = await one();
      var S0 = window.HourglassAudio.prototype._stagePlace;
      window.HourglassAudio.prototype._stagePlace = function (st, t) { this._stage.th = NaN; return S0.call(this, st, t); };     // a stage that never swaps its ends
      var c = await one();
      window.HourglassAudio.prototype._stagePlace = S0;
      return { before: ears(o, 1.8, 1.98), after: ears(o, 2.2, 2.4), cBefore: ears(c, 1.8, 1.98), cAfter: ears(c, 2.2, 2.4), j: window.__jump(o, 1.9, 2.3), jc: window.__jump(c, 1.9, 2.3) };
    });
    var dl = Math.max(Math.abs(snap.after[0] - snap.before[0]), Math.abs(snap.after[1] - snap.before[1]));
    var dc = Math.max(Math.abs(snap.cAfter[0] - snap.cBefore[0]), Math.abs(snap.cAfter[1] - snap.cBefore[1]));
    report(dl <= 1 && snap.j.worst <= 1, 'STILL: the end of a turn (half a turn back to nothing, the ends swapped) makes no jump in either ear',
           'left/right ' + snap.before.join('/') + ' -> ' + snap.after.join('/') + ' dB; the largest step ' + snap.j.worst + ' dB per ms');
    report(dc > 3, 'CONTROL: a stage that does not swap its ends with the glass swaps the sides at the end of a turn',
           'left/right ' + snap.cBefore.join('/') + ' -> ' + snap.cAfter.join('/') + ' dB');

    }
    if (want('water')) {
    /* ---- WATER: the ambiences placed, at their level, their loops closed, their ways kept -- */
    var ambs = await page.evaluate(function () { return Object.keys(window.HourglassAudio.AMBIENCES).filter(function (k) { return k !== 'none' && k !== 'tone'; }); });
    var memWorst = 0;
    for (var ai = 0; ai < ambs.length; ai++) {
      var wt = await job('water ' + ambs[ai], async function (id) {
        var sc = function (sp) { return window.__scene({ dur: 16, rate: 0, flow: 0, spatial: sp, seed: 7, ambience: id, frame: function () { return { running: true, ambient: true }; } }); };
        var o0 = await sc(false), o1 = await sc(true), S = o1.a._stage;
        return { off: window.__measure(o0, 3, 16), on: window.__measure(o1, 3, 16), placed: !!(o1.a._amb && o1.a._amb.baked), panners: o1.panners,
                 srcs: [o0.a._amb.srcs.length, o1.a._amb.srcs.length], speakers: window.HourglassAudio._stage.STAGE.ring.length + window.HourglassAudio._stage.STAGE.inner.length + 1,
                 mem: { peak: S.memPeak, held: S.bakeBytes() } };
      }, ambs[ai]);
      var dw = wt.on.rms - wt.off.rms, bw2 = wt.on.bands.map(function (b, i) { return Math.round((b - wt.off.bands[i]) * 10) / 10; });
      var wline = ambs[ai] + ': level ' + (dw >= 0 ? '+' : '') + dw.toFixed(2) + ' dB, octaves 250-8k ' + bw2.join(' ') + ', the ears correlate ' + wt.off.corr + ' -> ' + wt.on.corr;
      lines.push('water ' + wline);
      report(wt.placed && Math.abs(dw) <= 1, 'WATER ' + ambs[ai] + ': played from loops rendered for the stage, within 1 dB of the same water without it', wline);
      // (the drops' three loops are one reel of drops placed one by one: one source for the three, so
      // drips plays from 2 sources where it had 4; every other ambience from as many as without the stage)
      var srcOk = ambs[ai] === 'drips' ? wt.srcs[1] === 2 : wt.srcs[1] === wt.srcs[0];
      report(wt.on.corr > -0.3 && wt.on.corr <= Math.max(0.6, wt.off.corr + 0.05) && wt.panners === wt.speakers && srcOk,
             'WATER ' + ambs[ai] + ': wide (the ears correlate under 0.6, or no more than its own two channels do), and nothing more in the graph for it: as many sources as without the stage (drips: its three loops of drops one reel, 2), no speaker of its own',
             'corr ' + wt.on.corr + '; ' + wt.srcs.join(' and ') + ' sources; ' + wt.panners + ' panners made, the stage\'s ' + wt.speakers);
      memWorst = Math.max(memWorst, wt.mem.peak);
      report(wt.mem.peak <= 16e6 && wt.mem.peak >= wt.mem.held && wt.mem.held > 0, 'MEM ' + ambs[ai] + ': what the stage holds for the water, at its most while its loops are rendered and crossed over to, is no more than 16 MB',
             'at most ' + (wt.mem.peak / 1e6).toFixed(2) + ' MB, kept ' + (wt.mem.held / 1e6).toFixed(2) + ' MB');
    }
    var memC = await job('water mem control', async function () {
      // control: the reel of drops twice as long (the k of a loop doubled)
      var P = window.HourglassAudio._stage.STAGE.drip, len = P.len;
      P.len = [len[0] * 2, len[1] * 2];
      try {
        var o = await window.__scene({ dur: 3, rate: 0, flow: 0, spatial: true, seed: 7, ambience: 'drips', frame: function () { return { running: true, ambient: true }; } });
        return o.a._stage.memPeak;
      } finally { P.len = len; }
    });
    report(memC > 16e6, 'CONTROL: the reel of drops twice as long holds more than 16 MB', (memC / 1e6).toFixed(2) + ' MB at most');

    }
    if (want('water-scene')) {
    var front = await page.evaluate(function () {
      var S = window.HourglassAudio._stage.STAGE, ok = window.__frontFree(S), keep = S.scene.brook[0].e;
      S.scene.brook[0].e = keep.concat([['L', 20, 0, 0, 0]]);
      var bad = window.__frontFree(S);
      S.scene.brook[0].e = keep;
      var n = 0;
      Object.keys(S.scene).forEach(function (id) { S.scene[id].forEach(function (l) { n += (l.e || []).length; }); });
      return { ok: ok, bad: bad, n: n };
    });
    report(front.ok.length === 0, 'FRONTFREE: no place of the water within 25 degrees of ahead, none at exactly 90 (every scene, the default, the drops\' places)', front.n + ' places in the scenes; ' + (front.ok.join(', ') || 'none out'));
    report(front.bad.length > 0, 'CONTROL: a scene with a place at 20 degrees is found out', front.bad.join(', '));

    var scene = await job('water scene', async function () {
      // SCENE: a click in each layer's left channel, rendered for the stage as the engine renders it,
      // comes out from each of that layer's places fed by the left channel: at its azimuth (the onset
      // difference of the ears above 1.5 kHz, each ear's first sample above a tenth of its own peak,
      // within 100 us of the grid HRIR's own there), at its share
      // of the loop, and at its level against the layer's other places (within 1 dB of what its gain,
      // its low-pass and the HRIR there give). Control: the scene with its channels swapped.
      var A = window.HourglassAudio, st = A._stage, S = st.STAGE, grid = await st.grid(48000), ctx = new OfflineAudioContext(2, 128, 48000);
      var hp = function (x, sr) { return window.__band(x, 1500, 0, sr); };
      var one = function (lay, L) {
        var n = Math.floor(L.sr * L.seconds), buf = ctx.createBuffer(2, n, L.sr), pos = Math.round(0.2 * n / 4) * 4;
        buf.getChannelData(0)[pos] = 1;
        return new Promise(function (res) { st.water(grid, buf, ctx, lay, res); }).then(function (T) { return { T: T, pos: pos, n: n }; });
      };
      var iir = function (x, cs) {
        var y = Float64Array.from(x);
        cs.forEach(function (c) { var x1 = 0, x2 = 0, y1 = 0, y2 = 0; for (var i = 0; i < y.length; i++) { var v = c.b[0] * y[i] + c.b[1] * x1 + c.b[2] * x2 - c.a[1] * y1 - c.a[2] * y2; x2 = x1; x1 = y[i]; y2 = y1; y1 = v; y[i] = v; } });
        return y;
      };
      var expect = function (e, R) {
        // the place's HRIR through what the engine puts before and after it: the crossover's upper half, the low-pass, the correction
        var cs = st.lr4('highpass', R).concat(S.water.df.filter(function (f) { return f[1] < 0.45 * R; }).map(function (f) { return st.bq(f[0], f[1], f[2], f[3], R); }));
        var pad = function (x) { var y = new Float64Array(x.length + Math.round(0.03 * R)); y.set(x); return y; };
        var h = st.hrir(grid, e[1], R), l = pad(iir(h[0], cs)), r = pad(iir(h[1], cs)), en = 0, k;
        if (e[3] && e[3] < 0.45 * R) { var p = Math.exp(-2 * Math.PI * e[3] / R), y = 0, z = 0; for (k = 0; k < l.length; k++) { y = (1 - p) * l[k] + p * y; l[k] = y; z = (1 - p) * r[k] + p * z; r[k] = z; } }
        l = hp(l, R); r = hp(r, R);
        for (k = 0; k < l.length; k++) en += l[k] * l[k] + r[k] * r[k];
        return { itd: (window.__onset(l, 0, l.length) - window.__onset(r, 0, r.length)) / R * 1e6, db: e[2] + 10 * Math.log10(en) };
      };
      var run = async function (swap) {
        var out = [];
        for (var id of Object.keys(A.AMBIENCES)) {
          if (id === 'none' || id === 'tone') continue;
          var d = A.AMBIENCES[id], sc = S.scene[id] || [];
          for (var i = 0; i < d.layers.length; i++) {
            var lay = sc[i] || S.def;
            if (lay.reel) continue;
            var Ls = lay.e.filter(function (e) { return e[0] === 'L'; });
            if (!Ls.length) continue;
            var use = swap ? { e: lay.e.map(function (e) { return [e[0] === 'L' ? 'R' : (e[0] === 'R' ? 'L' : e[0])].concat(e.slice(1)); }), rate: lay.rate } : lay;
            var r = await one(use, d.layers[i]), T = r.T, R = T.buf.sampleRate, q = Math.round(d.layers[i].sr / R), N = Math.round(T.dur * R), pre = Math.round(T.ls * R);
            var yl = hp(T.buf.getChannelData(0), R), yr = hp(T.buf.getChannelData(1), R), got = [];
            Ls.forEach(function (e) {
              var w = pre + ((((r.pos / q - Math.round((e[4] || 0) * N)) % N) + N) % N), a = w - 4, b = w + Math.round(0.02 * R), pk = 0, en = 0, k;
              for (k = a; k < b; k++) pk = Math.max(pk, Math.abs(yl[k]), Math.abs(yr[k]));
              for (k = a; k < b; k++) en += yl[k] * yl[k] + yr[k] * yr[k];
              var x = expect(e, R), ol = window.__onset(yl, a, b), or = window.__onset(yr, a, b);
              got.push({ az: e[1], itd: Math.round((ol - or) / R * 1e6), want: Math.round(x.itd), db: 10 * Math.log10(en + 1e-30), wdb: x.db, quiet: pk < 1e-4 });
            });
            var ok = got.every(function (g) { return !g.quiet && Math.abs(g.itd - g.want) <= 100; });
            var lvl = got.map(function (g) { return Math.round(((g.db - got[0].db) - (g.wdb - got[0].wdb)) * 100) / 100; });
            if (lvl.some(function (v) { return Math.abs(v) > 1; })) ok = false;
            out.push({ what: id + ' ' + i, ok: ok, got: got.map(function (g, k) { return g.az + ': ' + g.itd + '/' + g.want + ' us' + (k ? ' ' + lvl[k] + ' dB' : ''); }).join(', ') });
          }
        }
        return out;
      };
      return { ok: await run(false), swapped: await run(true) };
    });
    report(scene.ok.every(function (s) { return s.ok; }), 'SCENE: a click in each layer\'s left channel comes out from each of its places fed by that channel: at its azimuth (ITD within 100 us of the HRIR\'s there), its share of the loop and its level against the others (within 1 dB)',
           scene.ok.map(function (s) { return s.what + ' [' + s.got + ']' + (s.ok ? '' : ' OUT'); }).join('; '));
    report(!scene.swapped.every(function (s) { return s.ok; }), 'CONTROL: the scenes with their channels swapped are found out',
           scene.swapped.filter(function (s) { return !s.ok; }).length + ' of ' + scene.swapped.length + ' layers out');

    }
    if (want('water-xover')) {
    var xo = await job('water crossover', async function () {
      // XOVER: the crossover alone (every place a plain delay at one ear, no correction): a click comes
      // through flat. XMID: through the real HRIRs, each layer's power per ear (a click in either channel,
      // every place's copy counted) has no step about the corner: 100..600 Hz within 1.5 dB of a line.
      var A = window.HourglassAudio, st = A._stage, S = st.STAGE, grid = await st.grid(48000), ctx = new OfflineAudioContext(2, 128, 48000);
      var flat = async function (xo) {
        // (a click in both channels, heard from one place through their mean: each ear hears it once above the corner, as its own channel below)
        var g = { sr: grid.sr, az: grid.az, of: grid.of, rs: {}, h: grid.h.map(function (p) { var d = new Float32Array(p[0].length); d[8] = 1; return [d, d]; }) };
        var buf = ctx.createBuffer(2, 48000, 48000), pos = 24000;
        buf.getChannelData(0)[pos] = 1; buf.getChannelData(1)[pos] = 1;
        var T = await new Promise(function (res) { st.water(g, buf, ctx, { e: [['M', -60, 0, 0, 0]] }, res, { eq: false, xo: xo }); });
        var y = T.buf.getChannelData(0), at = Math.round(T.ls * 48000) + pos - 512, n = 16384, worst = 0, f;
        for (f = 20; f <= 20000; f *= Math.pow(2, 1 / 12)) { var v = 10 * Math.log10(window.__pf(y, at, n, f, 48000)); if (Math.abs(v) > Math.abs(worst)) worst = v; }
        return Math.round(worst * 100) / 100;
      };
      var mid = async function (eq, xo) {
        var out = [];
        for (var id of Object.keys(A.AMBIENCES)) {
          if (id === 'none' || id === 'tone') continue;
          var d = A.AMBIENCES[id], sc = S.scene[id] || [];
          for (var i = 0; i < d.layers.length; i++) {
            var lay = sc[i] || S.def, L = d.layers[i];
            if (lay.reel) continue;
            var n = Math.floor(L.sr * L.seconds), buf = ctx.createBuffer(2, n, L.sr), p = [Math.round(0.2 * n / 4) * 4, Math.round(0.6 * n / 4) * 4];
            buf.getChannelData(0)[p[0]] = 1; buf.getChannelData(1)[p[1]] = 1;
            var T = await new Promise(function (res) { st.water(grid, buf, ctx, lay, res, { eq: eq, xo: xo }); });
            var R = T.buf.sampleRate, q = Math.round(L.sr / R), N = Math.round(T.dur * R), pre = Math.round(T.ls * R), M = 1;
            while (M < 0.17 * R) M *= 2;
            var offs = [0];
            lay.e.forEach(function (e) { if (offs.indexOf(e[4] || 0) < 0) offs.push(e[4] || 0); });
            var fs = [];
            for (var f = 100; f <= 600 * 1.001; f *= Math.pow(2, 1 / 6)) fs.push(f);
            var ears = [0, 1].map(function (c) {
              var y = T.buf.getChannelData(c);
              return fs.map(function (fc) {
                // a third of an octave about fc, in steps of a 48th
                var s = 0, m = 0;
                for (var g = fc * Math.pow(2, -1 / 6); g <= fc * Math.pow(2, 1 / 6); g *= Math.pow(2, 1 / 48)) {
                  p.forEach(function (pc) { offs.forEach(function (o) { s += window.__pf(y, pre + ((((pc / q - Math.round(o * N)) % N) + N) % N) - 32, M, g, R); }); });
                  m++;
                }
                return 10 * Math.log10(s / m);
              });
            });
            var dev = ears.map(function (v) {
              var xs = fs.map(function (f) { return Math.log2(f); }), mx = 0, my = 0, sxx = 0, sxy = 0, k;
              for (k = 0; k < xs.length; k++) { mx += xs[k] / xs.length; my += v[k] / xs.length; }
              for (k = 0; k < xs.length; k++) { sxx += (xs[k] - mx) * (xs[k] - mx); sxy += (xs[k] - mx) * (v[k] - my); }
              var b = sxy / sxx, worst = 0;
              for (k = 0; k < xs.length; k++) { var e = v[k] - (my + b * (xs[k] - mx)); if (Math.abs(e) > Math.abs(worst)) worst = e; }
              return Math.round(worst * 100) / 100;
            });
            out.push({ what: id + ' ' + i, dev: dev, at250: ears.map(function (v) { return Math.round(v[Math.round(6 * Math.log2(250 / 100))] * 10) / 10; }) });
          }
        }
        return out;
      };
      var q5 = function (type, sr) { return [st.bq(type, S.xo, 0.5, 0, sr)]; };
      return { flat: await flat(), notch: await flat(q5), mid: await mid(), bad: await mid(undefined, q5) };
    });
    report(Math.abs(xo.flat) <= 0.5, 'XOVER: the crossover\'s two halves (every place a plain delay at one ear, the lows late by as much) sum flat, 20 Hz..20 kHz within 0.5 dB', 'at most ' + xo.flat + ' dB');
    report(Math.abs(xo.notch) > 0.5, 'CONTROL: a second-order pair (Q 0.5) summed in phase is not flat', 'at most ' + xo.notch + ' dB');
    var midWorst = function (m) { return m.reduce(function (w, x) { return Math.max(w, Math.abs(x.dev[0]), Math.abs(x.dev[1])); }, 0); };
    report(midWorst(xo.mid) <= 1.5, 'XMID: every layer\'s power at either ear through the real HRIRs has no step at the corner: 100..600 Hz within 1.5 dB of a straight line',
           xo.mid.map(function (m) { return m.what + ' ' + m.dev.join('/'); }).join(', ') + ' dB');
    report(midWorst(xo.bad) > 1.5, 'CONTROL: the two halves not in step at the corner (the Q 0.5 pair) leave a step', xo.bad.map(function (m) { return m.what + ' ' + m.dev.join('/'); }).join(', ') + ' dB');

    }
    if (want('water-lows')) {
    var low = await job('water lows', async function () {
      // LOWIACC, XLOW, BANK: 20 s of rain, brook and ocean with the stage and without, and of the
      // release before (HOURGLASS_SPATIAL_REF) with its stage: the controls
      var sc = function (E, id, sp, dry) {
        var done = false;
        return window.__scene({ E: E, dur: 20, rate: 0, flow: 0, spatial: sp, seed: 7, ambience: id, frame: function () { return { running: true, ambient: true }; },
          each: function (a) { if (dry && !done && a._amb) { done = true; a._ambWet.disconnect(); } } });
      };
      var lows = function (dry, placed) {
        // each layer's power 40..125 Hz per ear in its rendered loop against its dry loop (dB)
        return placed.map(function (b, k) {
          var T = b.buf ? b : { buf: b, ls: 0, dur: b.duration, of: [k] }, x = dry[T.of[0]], R = T.buf.sampleRate, a = Math.round(T.ls * R), n = Math.round(T.dur * R);
          return [0, 1].map(function (c) {
            var y = window.__band(T.buf.getChannelData(c), 40, 125, R), z = window.__band(x.getChannelData(c), 40, 125, x.sampleRate);
            return Math.round(100 * (10 * Math.log10(window.__pw(y, a, a + n)) - 10 * Math.log10(window.__pw(z, 0, z.length)))) / 100;
          });
        });
      };
      var hiIld = function (o) {
        var l = window.__band(o.L, 2000, 8000, 48000), r = window.__band(o.R, 2000, 8000, 48000);
        return Math.round(100 * (10 * Math.log10(window.__pw(l, 3 * 48000, 20 * 48000)) - 10 * Math.log10(window.__pw(r, 3 * 48000, 20 * 48000)))) / 100;
      };
      var out = {};
      for (var id of ['rain', 'brook', 'ocean']) {
        var off = await sc('HourglassAudio', id, false), on = await sc('HourglassAudio', id, true);
        out[id] = { off: [window.__iacc(off, 125, 3, 20), window.__iacc(off, 250, 3, 20)], on: [window.__iacc(on, 125, 3, 20), window.__iacc(on, 250, 3, 20)],
                    xlow: lows(on.a._ambBuf[id], on.a._ambPlaced(id).tracks), bank: hiIld(on), bankOff: hiIld(off) };
        if (id !== 'ocean') {
          // (printed: the same without the room's send, either way)
          var d0 = await sc('HourglassAudio', id, false, true), d1 = await sc('HourglassAudio', id, true, true);
          out[id].dry = [window.__iacc(d0, 125, 3, 20), window.__iacc(d0, 250, 3, 20), window.__iacc(d1, 125, 3, 20), window.__iacc(d1, 250, 3, 20)];
        }
      }
      var rr = await sc('HourglassAudioRef', 'rain', true), ro = await sc('HourglassAudioRef', 'ocean', true), rb = await sc('HourglassAudioRef', 'brook', true);
      out.ref = { rain: [window.__iacc(rr, 125, 3, 20), window.__iacc(rr, 250, 3, 20)], xlow: lows(rr.a._ambBuf.rain, rr.a._ambBake.rain).concat(lows(ro.a._ambBuf.ocean, ro.a._ambBake.ocean)), bank: hiIld(rb) };
      return out;
    });
    var lowOk = ['rain', 'brook', 'ocean'].every(function (id) { var w = low[id]; return Math.abs(w.on[0] - w.off[0]) <= 0.15 && w.on[1] <= w.off[1] + 0.25; });
    report(lowOk, 'LOWIACC: rain, brook and ocean keep their lows as wide as without the stage: IACC at 125 Hz within 0.15 of it, at 250 Hz no more than 0.25 over it',
           ['rain', 'brook', 'ocean'].map(function (id) { var w = low[id]; return id + ' 125 Hz ' + w.off[0] + ' -> ' + w.on[0] + ', 250 Hz ' + w.off[1] + ' -> ' + w.on[1]; }).join('; '));
    report(null, 'LOWIACC without the room\'s send (off 125/250 -> on 125/250)', 'rain ' + low.rain.dry.join(' ') + '; brook ' + low.brook.dry.join(' '));
    report(Math.abs(low.ref.rain[0] - low.rain.off[0]) > 0.15, 'CONTROL: ' + SOUND_REF + '\'s stage does not (rain)', '125 Hz ' + low.rain.off[0] + ' -> ' + low.ref.rain[0] + ', 250 Hz ' + low.rain.off[1] + ' -> ' + low.ref.rain[1]);
    var xl = low.rain.xlow.concat(low.ocean.xlow), xlw = function (v) { return v.reduce(function (w, p) { return Math.max(w, Math.abs(p[0]), Math.abs(p[1])); }, 0); };
    report(xlw(xl) <= 0.5, 'XLOW: the rendered loops of rain and ocean keep each ear\'s lows (40..125 Hz) as they were, within 0.5 dB', xl.map(function (p) { return p.join('/'); }).join(', ') + ' dB');
    report(xlw(low.ref.xlow) > 0.5, 'CONTROL: ' + SOUND_REF + '\'s rendered loops (the lows through the HRIRs too) do not', low.ref.xlow.map(function (p) { return p.join('/'); }).join(', ') + ' dB');
    report(low.brook.bank >= 4, 'BANK: the brook runs on the left: its level 2..8 kHz on the left at least 4 dB over the right', low.brook.bank + ' dB (without the stage ' + low.brook.bankOff + ' dB)');
    report(low.ref.bank < 4, 'CONTROL: ' + SOUND_REF + '\'s brook does not', low.ref.bank + ' dB');

    }
    if (want('water-drips')) {
    var drips = await job('water drips', async function () {
      // DRIPS: each drop of the reel heard in a place of its own. 62 s of drips with the stage, the
      // room's send and the trickle muted. The drops are found in the render itself (the same way in
      // either engine): in 2..8 kHz, every peak of either ear within 25 dB of the loudest that is the
      // largest within 250 ms either side of it (a drop's own second bubble and its droplets fall
      // within that). For each, each ear's onset (its first sample above a tenth of its own peak,
      // from 20 ms before the drop's peak): the ITD; the level difference over the 5 ms that follow.
      // Control: the release before (HOURGLASS_SPATIAL_REF).
      var A = window.HourglassAudio, st = A._stage, SR = 48000, d = A.AMBIENCES.drips;
      var sc = function (E, mute) {
        var done = false;
        return window.__scene({ E: E, dur: 62, rate: 0, flow: 0, spatial: true, seed: 7, ambience: 'drips', setup: function (a) { if (a._stage && a._stage.opt) a._stage.opt.room = false; },
          frame: function () { return { running: true, ambient: true }; }, each: function (a) { if (!done && a._amb) { done = true; a._ambWet.disconnect(); mute(a); } } });
      };
      var measure = function (o) {
        var l = window.__band(o.L, 2000, 8000, SR), r = window.__band(o.R, 2000, 8000, SR), out = [], B = SR / 1000, env = [], i, j, k;
        for (i = 3 * SR; i + B <= 61 * SR; i += B) { var m = 0; for (j = i; j < i + B; j++) m = Math.max(m, Math.abs(l[j]), Math.abs(r[j])); env.push(m); }
        var top = Math.max.apply(null, env), W = 250;
        for (k = 0; k < env.length; k++) {
          if (env[k] < top * Math.pow(10, -25 / 20)) continue;
          var best = true;
          for (j = Math.max(0, k - W); j <= Math.min(env.length - 1, k + W) && best; j++) if (env[j] > env[k] || (env[j] === env[k] && j < k)) best = false;
          if (!best) continue;
          var p = 3 * SR + k * B, a = p - Math.round(0.02 * SR), b = p + B;
          var ol = window.__onset(l, a, b), or = window.__onset(r, a, b), s0 = Math.min(ol, or), e = s0 + Math.round(0.005 * SR);
          out.push({ t: Math.round(p / SR * 1000) / 1000, itd: Math.round((ol - or) / SR * 1e6), ild: Math.round(100 * (10 * Math.log10(window.__pw(r, s0, e)) - 10 * Math.log10(window.__pw(l, s0, e)))) / 100 });
        }
        return out;
      };
      var o = await sc('HourglassAudio', function (a) {
        a._amb.tracks.forEach(function (T, j) { if (T.of.indexOf(3) >= 0) a._amb.srcs[j].disconnect(); });
      });
      var a = o.a, plan = a._stage.dripPlan.drips, j0 = 0;
      a._amb.tracks.forEach(function (T, j) { if (T.of.indexOf(0) >= 0) j0 = j; });
      var T0 = a._amb.tracks[j0], times = [], places = [];
      plan.drops.forEach(function (e) { var x = ((e.t - a._amb.at[j0]) % T0.dur + T0.dur) % T0.dur; for (var t = a._amb.t0 + x; t < 62; t += T0.dur) { times.push(t); places.push(e.at); } });
      var got = measure(o), planned = times.filter(function (t) { return t >= 3 && t <= 61; }).length;
      var ro = await sc('HourglassAudioRef', function (r) { r._amb.srcs[3].disconnect(); });
      var ref = measure(ro);
      // DRIPREP, from the plan: the places one after another, round the reel's end too
      var seq = plan.drops.slice().sort(function (x, y) { return x.t - y.t; }), rep = 0, same = 0, n = seq.length;
      var ext = seq.concat(seq.map(function (e) { return { t: e.t + plan.len, at: e.at }; }));
      for (var i = 1; i < ext.length; i++) if (ext[i].at === ext[i - 1].at) same++;
      for (i = 3; i < ext.length; i++) for (var k = i - 1; k >= 3 && ext[i].t - ext[k].t < 60; k--) {
        if (ext[k].at === ext[i].at && ext[k - 1].at === ext[i - 1].at && ext[k - 2].at === ext[i - 2].at && ext[k - 3].at === ext[i - 3].at) rep++;
      }
      var seen = [0, 1, 2].map(function (k) { return Math.round(plan.len / d.layers[k].seconds * 100) / 100; });
      // control for the repeats: the same count over a reel that goes round four places
      var four = [40, -100, 65, -130], fake = [], frep = 0;
      for (i = 0; i < 40; i++) fake.push({ t: i, at: four[i % 4] });
      for (i = 3; i < fake.length; i++) for (k = i - 1; k >= 3 && fake[i].t - fake[k].t < 60; k--) if (fake[k].at === fake[i].at && fake[k - 1].at === fake[i - 1].at && fake[k - 2].at === fake[i - 2].at && fake[k - 3].at === fake[i - 3].at) frep++;
      // control for the counts: a reel of 62 s
      var P = st.STAGE.drip, len = P.len, short;
      P.len = [62, 62];
      try {
        var os = await window.__scene({ dur: 2, rate: 0, flow: 0, spatial: true, seed: 7, ambience: 'drips', frame: function () { return { running: true, ambient: true }; } });
        short = os.a._stage.dripPlan.drips.len;
      } finally { P.len = len; }
      return { got: got, ref: ref, n: n, len: plan.len, same: same, rep: rep, seen: seen, frep: frep, short: [0, 1, 2].map(function (k) { return Math.round(short / d.layers[k].seconds * 100) / 100; }),
               planned: planned };
    });
    var dripStats = function (g) {
      var v = g.filter(function (x) { return x && isFinite(x.itd); }), far = v.filter(function (x) { return Math.abs(x.itd) >= 400; }).length, pairs = 0, apart = 0;
      for (var i = 1; i < v.length; i++) { pairs++; if (Math.abs(v[i].itd - v[i - 1].itd) >= 150 || Math.abs(v[i].ild - v[i - 1].ild) >= 3) apart++; }
      var mx = v.reduce(function (m, x) { return Math.max(m, Math.abs(x.itd)); }, 0);
      return { n: v.length, lost: g.length - v.length, far: v.length ? far / v.length : 0, apart: pairs ? apart / pairs : 0, max: mx };
    };
    var ds = dripStats(drips.got), dr = dripStats(drips.ref), pc = function (v) { return Math.round(v * 100) + '%'; };
    // (the spec's 650 us is beyond any place of this browser's HRTF, whose onset ITD peaks near 625 us at
    // 105 degrees; 400 us is past 60 degrees: a drop well off to the side)
    report(ds.n >= 0.6 * drips.planned && ds.lost === 0 && ds.far >= 0.3 && ds.apart >= 0.9 && drips.same === 0,
           'DRIPS: each drop in a place of its own: 30% or more of the drops at an ITD of 400 us or more, no drop where the one before fell, 90% or more of the drops one after another apart by 150 us or 3 dB',
           ds.n + ' drops found (' + drips.planned + ' in the reel\'s plan there; ' + ds.lost + ' without an onset), ' + pc(ds.far) + ' at 400 us or more (the widest ' + ds.max + ' us), ' + pc(ds.apart) + ' of pairs apart; ' + drips.same + ' drops where the one before fell (' + drips.n + ' in the reel)');
    report(!(dr.far >= 0.3 && dr.apart >= 0.9), 'CONTROL: ' + SOUND_REF + '\'s drips are not', dr.n + ' drops found, ' + pc(dr.far) + ' at 400 us or more (the widest ' + dr.max + ' us), ' + pc(dr.apart) + ' of pairs apart');
    report(drips.rep === 0 && drips.seen.every(function (v) { return v >= 3; }), 'DRIPREP: in the reel of drops no run of four places comes again within 60 s, and each of the three loops of drops is heard whole at least three times in it',
           'reel ' + drips.len.toFixed(2) + ' s, ' + drips.n + ' drops, ' + drips.rep + ' runs again; the loops ' + drips.seen.join(', ') + ' times');
    report(drips.short.some(function (v) { return v < 3; }) && drips.frep > 0, 'CONTROL: a reel of 62 s holds the first loop fewer than three times, and a reel that goes round four places repeats its runs',
           'the loops ' + drips.short.join(', ') + ' times; ' + drips.frep + ' runs again');

    }
    if (want('water-noself')) {
    var noself = await job('water noself', async function () {
      // NOSELF: placed still, the water moves no more than it does by itself. 90 s each, with the stage
      // and without: the level difference 2..8 kHz in 2 s windows every 0.25 s, its range and its
      // autocorrelation away from the loops' own lengths; the brook's bloops (300..700 Hz) by their ITD
      // too. Control: the stage's water swung by a slow sweep (0.05 Hz) of its balance.
      var A = window.HourglassAudio, d = A.AMBIENCES;
      var only = function (keep) { return function (a) { if (!a._amb.tracks) { a._amb.srcs.forEach(function (s, k) { if (keep.indexOf(k) < 0) s.disconnect(); }); return; }
        a._amb.tracks.forEach(function (T, j) { if (!T.of.some(function (k) { return keep.indexOf(k) >= 0; })) a._amb.srcs[j].disconnect(); }); }; };
      var sweep = function (a) {
        var ctx = a.ctx, g = a._amb.g, sp = ctx.createChannelSplitter(2), m = ctx.createChannelMerger(2), gl = ctx.createGain(), gr = ctx.createGain(), lfo = ctx.createOscillator(), dl = ctx.createGain(), dr = ctx.createGain();
        g.disconnect(); g.connect(sp); sp.connect(gl, 0); sp.connect(gr, 1); gl.connect(m, 0, 0); gr.connect(m, 0, 1); m.connect(a.ambBus);
        lfo.frequency.value = 0.05; dl.gain.value = 0.4; dr.gain.value = -0.4; lfo.connect(dl); lfo.connect(dr); dl.connect(gl.gain); dr.connect(gr.gain); lfo.start();
      };
      var sc = function (id, sp, fix, drift) {
        var done = false;
        // (Around: placed, nothing moving by itself; drift: the same on Drift, the control)
        return window.__scene({ dur: 90, rate: 0, flow: 0, spatial: sp, drift: !!drift, seed: 7, ambience: id, frame: function () { return { running: true, ambient: true }; },
          each: function (a) { if (!done && a._amb) { done = true; if (fix) fix(a); } } });
      };
      var out = {};
      var cases = [['brook', 'brook', null], ['rain', 'rain', null], ['waterfall', 'waterfall', null], ['trickle', 'drips', only([3])], ['ocean', 'ocean', null]];
      for (var c of cases) {
        // (the loops repeat, and so does a layer's copy read half a loop on: their lengths, and those halves)
        var sc0 = window.HourglassAudio._stage.STAGE.scene[c[1]] || [], loops = [];
        d[c[1]].layers.forEach(function (L, i) { loops.push(L.seconds); ((sc0[i] || {}).e || []).forEach(function (e) { if (e[4]) loops.push(L.seconds * e[4]); }); });
        var o0 = await sc(c[1], false, c[2]), o1 = await sc(c[1], true, c[2]), o2 = await sc(c[1], true, c[2], true);
        if (o1.a._amb.tracks) o1.a._amb.tracks.forEach(function (T) { loops.push(T.dur); });
        out[c[0]] = { off: window.__ildSeries(o0, 2000, 8000, 3, 90, 2, 0.25, loops), on: window.__ildSeries(o1, 2000, 8000, 3, 90, 2, 0.25, loops),
                      drift: window.__ildSeries(o2, 2000, 8000, 3, 90, 2, 0.25, loops), set: [o1.a._amb.set && o1.a._amb.set.st, o2.a._amb.set && o2.a._amb.set.st] };
        if (c[0] === 'ocean') { out.ocean.offHi = window.__ildSeries(o0, 400, 0, 3, 90, 2, 0.25, loops); out.ocean.onHi = window.__ildSeries(o1, 400, 0, 3, 90, 2, 0.25, loops); }
        if (c[0] === 'brook') {
          var span = function (o) { var w = window.__windows(o, 3, 89, 2, 300, 700).itd; return Math.max.apply(null, w) - Math.min.apply(null, w); };
          out.brook.itd = [span(o0), span(o1), span(o2)];
          // (and the bloops alone: what moves on Drift, its ITD not hidden under the rest of the brook)
          out.brook.bloops = [span(await sc('brook', false, only([1]))), span(await sc('brook', true, only([1]))), span(await sc('brook', true, only([1]), true))];
        }
        if (c[0] === 'waterfall') {
          // (the pool alone, by each ear's tilt, 2..8 kHz against 300..1500 Hz, left minus right: it lies low, where its
          // level difference barely moves, so a sway of its place shows in its colour, DRIFT-POOL's measure)
          var tilt = function (o) {
            var SR = 48000, bd = function (y, l, h) { return window.__band(y, l, h, SR); }, hl = bd(o.L, 2000, 8000), hr = bd(o.R, 2000, 8000), ml = bd(o.L, 300, 1500), mr = bd(o.R, 300, 1500), x = [];
            for (var t = 3; t + 2 <= 89; t += 0.25) { var a0 = Math.floor(t * SR), b0 = Math.floor((t + 2) * SR), dd = function (y) { return 10 * Math.log10(window.__pw(y, a0, b0) + 1e-30); }; x.push((dd(hl) - dd(ml)) - (dd(hr) - dd(mr))); }
            return Math.round((Math.max.apply(null, x) - Math.min.apply(null, x)) * 100) / 100;
          };
          out.waterfall.pool = [tilt(await sc('waterfall', false, only([1]))), tilt(await sc('waterfall', true, only([1]))), tilt(await sc('waterfall', true, only([1]), true))];
        }
      }
      var cb = await sc('brook', true, sweep), co = await sc('ocean', true, sweep), bl = d.brook.layers.map(function (L) { return L.seconds; }).concat([d.brook.layers[0].seconds / 2]), ol = d.ocean.layers.map(function (L) { return L.seconds; });
      out.control = { brook: window.__ildSeries(cb, 2000, 8000, 3, 90, 2, 0.25, bl), ocean: window.__ildSeries(co, 2000, 8000, 3, 90, 2, 0.25, ol) };
      return out;
    }, null, 1800000);      // (some twenty renders of 90 s, Drift's among them: longer than one render's watchdog)
    var ns = function (k) { var w = noself[k]; return k + ' range ' + w.off.range + ' -> ' + w.on.range + ' dB, autocorrelation ' + w.off.ac + (w.on.lags ? ' -> ' + w.on.ac + ' (lag ' + w.on.lag + ' s, of ' + w.on.lags + ' lags)' : ' (no lag clear of its repeats: range only)'); };
    var nsStill = function (k, on) {
      var w = noself[k], v = w[on], j = on === 'on' ? 1 : 2;
      return v.range <= w.off.range + 0.5 && (!v.lags || v.ac < Math.max(0.3, w.off.ac + 0.15)) &&
        (k !== 'brook' || (w.itd[j] <= w.itd[0] + 60 && w.bloops[j] <= w.bloops[0] + 60)) && (k !== 'waterfall' || w.pool[j] <= w.pool[0] + 0.5);
    };
    var nsOk = ['brook', 'rain', 'waterfall', 'trickle'].every(function (k) { return nsStill(k, 'on'); }) && noself.brook.set[0] === 'around';
    report(nsOk, 'NOSELF: the placed water stands still: brook, rain, waterfall and the trickle move their level difference (2..8 kHz, 2 s) over 90 s no more than without the stage + 0.5 dB, with no autocorrelation of 0.3 or more (or 0.15 over its own without the stage, where the water alone has more); the brook\'s ITD (300..700 Hz), and its bloops\' alone, no more than without + 60 us; the pool\'s tilt (2..8 kHz against 300..1500 Hz, left minus right) no more than without + 0.5 dB',
           ['brook', 'rain', 'waterfall', 'trickle'].map(ns).join('; ') + '; ITD range ' + noself.brook.itd.slice(0, 2).join(' -> ') + ' us, the bloops alone ' + noself.brook.bloops.slice(0, 2).join(' -> ') + ' us; the pool\'s tilt ' + noself.waterfall.pool.slice(0, 2).join(' -> ') + ' dB');
    report(noself.ocean.on.range <= noself.ocean.off.range + 1, 'NOSELF-OCEAN: the placed ocean moves its level difference over 90 s no more than without the stage + 1 dB',
           ns('ocean') + '; above 400 Hz ' + noself.ocean.offHi.range + ' -> ' + noself.ocean.onHi.range + ' dB');
    // (Drift's moving water is what this gate is there to find: each of the four that moves is found out on its own)
    var nsd = ['brook', 'rain', 'waterfall', 'trickle'].filter(function (k) { return !nsStill(k, 'drift'); });
    report(nsd.length === 4 && noself.brook.set[1] === 'drift', 'CONTROL: the same water on Drift (its places moving by themselves) is found out: brook, rain, waterfall and the trickle, each',
           ['brook', 'rain', 'waterfall', 'trickle'].map(function (k) { var v = noself[k].drift; return k + ' range ' + v.range + ' dB, autocorrelation ' + v.ac + (nsd.indexOf(k) < 0 ? ' (not found out)' : ''); }).join('; ') + '; ITD range ' + noself.brook.itd[2] + ' us, the bloops alone ' + noself.brook.bloops[2] + ' us; the pool\'s tilt ' + noself.waterfall.pool[2] + ' dB');
    report(noself.ocean.drift.range > noself.ocean.off.range + 1, 'CONTROL: the ocean on Drift (its crests running) is found out by NOSELF-OCEAN',
           'range ' + noself.ocean.off.range + ' -> ' + noself.ocean.drift.range + ' dB');
    var cn = noself.control;
    report(!(cn.brook.range <= noself.brook.off.range + 0.5 && cn.brook.ac < Math.max(0.3, noself.brook.off.ac + 0.15)) && !(cn.ocean.range <= noself.ocean.off.range + 1),
           'CONTROL: the placed brook and ocean swung by a slow sweep of their balance (0.05 Hz) are found out',
           'brook range ' + cn.brook.range + ' dB, autocorrelation ' + cn.brook.ac + ' (lag ' + cn.brook.lag + ' s); ocean range ' + cn.ocean.range + ' dB');

    }
    if (want('water-click')) {
    var wclick = await job('water click', async function () {
      // CLICK: the crossovers to and from the rendered loops (the switch on, the switch off) under a
      // steady tone in the water make no step louder than -40 dBFS above 4 kHz. Control: no crossfade.
      var A = window.HourglassAudio, S = A._stage.STAGE;
      if (!A.AMBIENCES.tone) A.defineAmbience({ id: 'tone', name: 'Tone', icon: '<path d="M1 1"/>', layers: [{ seconds: 2, sr: 48000, make: function (sr, seconds, ch) {
        var n = Math.floor(sr * seconds), a = new Float32Array(n), f = ch ? 165 : 110;
        for (var i = 0; i < n; i++) a[i] = 0.4 * Math.sin(2 * Math.PI * f * i / sr);
        return a;
      } }] });
      var sc = function (sw) {
        return window.__scene({ dur: 7, rate: 0, flow: 0, seed: 7, ambience: 'tone', frame: function () { return { running: true, ambient: true }; }, each: function (a, t) {
          if (!sw) return;
          if (window.__at(t, 2)) return window.__on(a);
          if (window.__at(t, 4.5)) a.setSpatial(false);
        } });
      };
      var ref = await sc(false), sw = await sc(true), xf = S.xf;
      S.xf = 0;
      var hard;
      try { hard = await sc(true); } finally { S.xf = xf; }
      var c = function (o) { return window.__click(o, 4000, 1.5, 6.5); };
      return { ref: c(ref), sw: c(sw), hard: c(hard), tone: window.__level(ref, 2, 6), placed: [sw.a._amb.baked, hard.a._amb.baked] };
    });
    report(wclick.sw <= -40, 'CLICK: the water crossed over to its rendered loops and back (the switch on, then off) under a steady tone makes no step louder than -40 dBFS',
           'peak above 4 kHz ' + wclick.sw + ' dBFS (the tone ' + wclick.tone + ' dBFS, untouched ' + wclick.ref + ' dBFS)');
    report(wclick.hard > -40, 'CONTROL: crossed over without a crossfade, it clicks', 'peak above 4 kHz ' + wclick.hard + ' dBFS');
    }
    if (want('water')) {
    var join = await job('water join', async function () {
      var A = window.HourglassAudio, W = A._stage.STAGE.water;
      if (!A.AMBIENCES.tone) A.defineAmbience({ id: 'tone', name: 'Tone', icon: '<path d="M1 1"/>', layers: [{ seconds: 2, sr: 48000, make: function (sr, seconds, ch) {
        var n = Math.floor(sr * seconds), a = new Float32Array(n), f = ch ? 165 : 110;       // (whole cycles in the loop: it closes as it is made)
        for (var i = 0; i < n; i++) a[i] = 0.4 * Math.sin(2 * Math.PI * f * i / sr);
        return a;
      } }] });
      var sc = function (sp) { return window.__scene({ dur: 8, rate: 0, flow: 0, spatial: sp, seed: 7, ambience: 'tone', frame: function () { return { running: true, ambient: true }; } }); };
      var o0 = await sc(false), o1 = await sc(true), lead = W.lead;
      W.lead = 0;
      var cold = await sc(true);
      W.lead = lead;
      return { off: window.__click(o0, 3000, 2.5, 8), on: window.__click(o1, 3000, 2.5, 8), cold: window.__click(cold, 3000, 2.5, 8), level: window.__level(o1, 2.5, 8), placed: !!o1.a._amb.baked };
    });
    report(join.placed && join.on < -60, 'WATER: a loop rendered for the stage closes on itself: two tones played round it for 8 s leave nothing above 3 kHz (no click at the join)',
           'peak above 3 kHz ' + join.on + ' dBFS (the tones ' + join.level + ' dBFS; without the stage ' + join.off + ' dBFS)');
    report(join.cold > -50, 'CONTROL: rendered from its start, not going round, the loop clicks at its join', 'peak above 3 kHz ' + join.cold + ' dBFS');
    var ways = await job('water ways', async function () {
      var run = { running: true, ambient: true }, L = window.__level, out = {};
      var sc = function (sp, o) { return window.__scene(Object.assign({ dur: 9, rate: 0, flow: 0, spatial: sp, seed: 7, ambience: 'brook', frame: function () { return run; } }, o)); };
      var fading = function (t) { return t < 3 ? run : { running: true, ambient: true, ambFade: 0.25 }; };
      var quieter = function (a, t) { if (window.__at(t, 3)) a.setAmbienceLevel(0.25); };
      var toRain = function (a, t) {
        if (!window.__at(t, 3)) return;
        a._makeAmbience('rain', 1); a.setAmbience('rain');
        return new Promise(function (res) { (function look() { if (a._amb && a._amb.id === 'rain') res(); else setTimeout(look, 20); })(); });
      };
      for (var sp of [false, true]) {
        var plain = await sc(sp), fade = await sc(sp, { frame: fading }), lvl = await sc(sp, { each: quieter }), chg = await sc(sp, { each: toRain });
        out[sp ? 'on' : 'off'] = { plain: L(plain, 6, 9), fade: L(fade, 6, 9), lvl: L(lvl, 6, 9), chg: L(chg, 6, 9), placed: !!(chg.a._amb && chg.a._amb.baked), kept: Object.keys(chg.a._ambBake).join(',') };
      }
      // control: the placed water sent round its bus and its fade, straight to the output chain
      var round = function (a) { a._amb.g.disconnect(); a._amb.g.connect(a.comp); };
      var cp = await sc(true, { tweak: round }), cf = await sc(true, { tweak: round, frame: fading }), cl = await sc(true, { tweak: round, each: quieter });
      out.control = { plain: L(cp, 6, 9), fade: L(cf, 6, 9), lvl: L(cl, 6, 9) };
      return out;
    });
    var wd = function (w, k) { return Math.round((w[k] - w.plain) * 100) / 100; };
    var waysOk = function (on) { return Math.abs(wd(on, 'fade') - wd(ways.off, 'fade')) <= 0.5 && Math.abs(wd(on, 'lvl') - wd(ways.off, 'lvl')) <= 0.5; };
    report(waysOk(ways.on) && wd(ways.off, 'fade') < -8 && wd(ways.off, 'lvl') < -6,
           'WATER: with the stage on, the fade before the end (a quarter left) and the Ambience level (50 to 25) take the water down as they do without it, within 0.5 dB',
           'the fade ' + wd(ways.on, 'fade') + ' dB (without the stage ' + wd(ways.off, 'fade') + '), the level ' + wd(ways.on, 'lvl') + ' dB (' + wd(ways.off, 'lvl') + ')');
    report(!waysOk(ways.control), 'CONTROL: placed water that goes round its bus and its fade is taken down by neither', 'the fade ' + wd(ways.control, 'fade') + ' dB, the level ' + wd(ways.control, 'lvl') + ' dB');
    report(ways.on.placed && ways.on.kept === 'rain' && Math.abs(ways.on.chg - ways.off.chg) <= 1,
           'WATER: another ambience chosen with the stage on is rendered for it and played placed, within 1 dB of the same change without the stage; the one before lets its rendered loops go',
           'the rain ' + ways.on.chg + ' dBFS (without the stage ' + ways.off.chg + '); loops rendered for the stage kept: ' + ways.on.kept);

    var stop = await job('water stop', async function () {
      // the water chosen away (None) while the stage's crossover to its placed loops is under way, and once it is over
      var L = window.__level, run = { running: true, ambient: true }, at = {};
      var sc = function (tStop) {
        return window.__scene({ dur: 6, rate: 0, flow: 0, seed: 7, ambience: 'brook', frame: function () { return run; }, each: function (a, t) {
          if (window.__at(t, 2)) return window.__on(a);
          // (crossing: the stage coming in, its water handed over to the placed loops until xEnd)
          if (window.__at(t, tStop)) { at[tStop] = !!(a._stage && a._stage.x === 1 && a.ctx.currentTime < a._stage.xEnd); a.setAmbience('none'); }
        } });
      };
      var mid = await sc(2 + 1 / 60), after = await sc(2.6);
      return { mid: { before: L(mid, 1.4, 1.95), one: L(mid, 3.0, 3.4), two: L(mid, 4.0, 4.4) }, after: { before: L(after, 1.4, 1.95), one: L(after, 3.6, 4.0), two: L(after, 4.6, 5.0) },
               inSwap: at[2 + 1 / 60] === true };
    });
    var dd = function (w, k) { return Math.round((w[k] - w.before) * 10) / 10; };
    report(stop.inSwap && dd(stop.mid, 'one') < -25 && dd(stop.mid, 'two') < -45 && dd(stop.after, 'one') < -25,
           'WATER: the water chosen away (None) in the middle of the stage\'s crossover to its placed loops fades out as it does once the crossover is over: 25 dB down a second later, 45 dB two seconds later',
           'in the crossover: ' + dd(stop.mid, 'one') + ' dB a second later, ' + dd(stop.mid, 'two') + ' dB two seconds later (chosen while it crossed: ' + stop.inSwap + '); after it: ' + dd(stop.after, 'one') + ', ' + dd(stop.after, 'two') + ' dB');

    }
    if (want('bowl')) {
    /* ---- BOWL: out in the room, front right, steady, at its level, there only while it rings -- */
    var bowl = await job('bowl', async function () {
      var L = window.__level, out = { lv: {} };
      var ring = function (sp, lvl, o) {
        return window.__scene(Object.assign({ dur: 11, rate: 0, flow: 0, spatial: sp, seed: 5, drift: false, bowlLevel: lvl, each: function (a, t) { if (window.__at(t, 0.5)) a.chime(0); } }, o));
      };
      for (var lvl of [1, 2]) {
        var o0 = await ring(false, lvl), o1 = await ring(true, lvl);
        out.lv[lvl] = { off: L(o0, 0.6, 9.5), on: L(o1, 0.6, 9.5), peakOff: window.__measure(o0, 0.6, 9.5).peak, peakOn: window.__measure(o1, 0.6, 9.5).peak };
        if (lvl === 1) { out.win = window.__windows(o1, 1, 7, 1, 300, 420); out.winOff = window.__windows(o0, 1, 7, 1, 300, 420); out.m = window.__measure(o1, 1, 7); out.fine = window.__windows(o1, 1, 5, 0.25, 300, 420); }
      }
      // control: the bowl's two channels each to a speaker of its own (a second one, the control's, 20 degrees
      // round from the bowl's): the beating pairs then beat between two places
      var two = await ring(true, 1, { tweak: function (a) {
        var B = a._stage.bowl, at = window.HourglassAudio._stage.STAGE.bowl.at, r = (at[0] + 20) * Math.PI / 180, e = at[1] * Math.PI / 180, g = a.ctx.createGain(), p2 = a.ctx.createPanner();
        p2.panningModel = 'HRTF'; p2.rolloffFactor = 0; p2.channelCount = 1; p2.channelCountMode = 'explicit';
        p2.positionX.value = Math.sin(r) * Math.cos(e); p2.positionY.value = Math.sin(e); p2.positionZ.value = -Math.cos(r) * Math.cos(e);
        g.gain.value = B.one.gain.value; g.channelCount = 1; g.channelCountMode = 'explicit';
        B.split.connect(g, 1); g.connect(p2); p2.connect(B.out);
      } });
      out.two = window.__windows(two, 1, 7, 1, 300, 420); out.twoFine = window.__windows(two, 1, 5, 0.25, 300, 420);
      return out;
    });
    var span = function (x) { return Math.max.apply(null, x) - Math.min.apply(null, x); };
    [1, 2].forEach(function (lvl) {
      var b = bowl.lv[lvl], d = Math.round((b.on - b.off) * 100) / 100;
      lines.push('bowl level ' + lvl * 50 + ': ' + d + ' dB (peak ' + b.peakOff + ' -> ' + b.peakOn + ' dBFS)');
      report(Math.abs(d) <= 1, 'BOWL at Bowl level ' + lvl * 50 + ': within 1 dB of the bowl without the stage', b.on + ' against ' + b.off + ' dBFS; peak ' + b.peakOff + ' -> ' + b.peakOn + ' dBFS');
    });
    // (its place is measured on its fundamental, 300-420 Hz: the partials above it die sooner, and each has its own ITD)
    // (one place now, front right and a little low (50, -15): its ITD says right; the level difference of the
    // whole ring, its fundamental's, is small there and no longer asked for)
    report(bowl.m.itd > 100 && span(bowl.win.itd) <= 100 && span(bowl.win.ild) <= 1,
           'BOWL: heard to the right (ITD over 100 us), and steady: from one second to the next its place moves by no more than 100 us and 1 dB',
           'ITD ' + bowl.m.itd + ' us, ILD ' + bowl.m.ild + ' dB; by the second: ITD ' + bowl.win.itd.join(' ') + ' us, ILD ' + bowl.win.ild.join(' ') + ' dB (without the stage: ITD ' + bowl.winOff.itd.join(' ') + ', ILD ' + bowl.winOff.ild.join(' ') + ')');
    report(span(bowl.fine.itd) <= 100, 'BOWL: nor does it beat between two places: by the quarter second its ITD stays within 100 us',
           'ITD ' + bowl.fine.itd.join(' ') + ' us (ILD ' + bowl.fine.ild.join(' ') + ' dB)');
    report(span(bowl.twoFine.itd) > 100, 'CONTROL: its two channels each to a speaker of its own, the beating pairs beat between the two: its ITD swings by over 100 us',
           'ITD ' + bowl.twoFine.itd.join(' ') + ' us; by the second ' + bowl.two.itd.join(' ') + ' us');
    var rings = await job('bowl rings', async function () {
      var A = window.HourglassAudio, L = window.__level, seen = [];
      var sc = function (sp, o) {
        return window.__scene(Object.assign({ dur: 20, rate: 0, flow: 0, spatial: sp, seed: 5, drift: false, track: true, each: function (a, t) {
          if (window.__at(t, 0.5) || window.__at(t, 8.5)) a.chime(0);
          [0.3, 5, 12, 19].forEach(function (x) { if (window.__at(t, x)) { var e = window.__edges(a); seen.push([x, e.bus, e.rumble, !!(a._stage && a._stage.bowl.on)]); } });
        } }, o));
      };
      var take = function () { var s = seen; seen = []; return s; };
      var o0 = await sc(false), s0 = take(), o1 = await sc(true), s1 = take();
      // control: a place for the bowl that never leaves the mix
      var orig = A.prototype._stageBowl;
      A.prototype._stageBowl = function () { return orig.call(this, 1e9); };
      await sc(true);
      A.prototype._stageBowl = orig;
      var s2 = take();
      // stopped by a tap
      var stop = async function (sp, tap) {
        var o = await window.__scene({ dur: 5, rate: 0, flow: 0, spatial: sp, seed: 5, drift: false, each: function (a, t) { if (window.__at(t, 0.5)) a.chime(0); if (tap && window.__at(t, 3)) a.stopChime(); } });
        return Math.round((L(o, 3.7, 4.2) - L(o, 2.4, 2.9)) * 10) / 10;
      };
      return { off: [L(o0, 0.6, 8.4), L(o0, 8.6, 17.5)], on: [L(o1, 0.6, 8.4), L(o1, 8.6, 17.5)], s0: s0, s1: s1, s2: s2, stop: [await stop(false, true), await stop(true, true), await stop(true, false)] };
    });
    var rd = [0, 1].map(function (i) { return Math.round((rings.on[i] - rings.off[i]) * 100) / 100; });
    report(Math.abs(rd[0]) <= 1 && Math.abs(rd[1]) <= 1, 'BOWL that rings again: rung again 8 s later, each ring is within 1 dB of the same ring without the stage', rd.join(' and ') + ' dB');
    var joined = function (s) { return s.map(function (r) { return r[0] + ' s: ' + r[1] + ' into the bus, ' + r[2] + ' into the output chain' + (r[3] ? ', joined' : ''); }).join('; '); };
    var partOk = function (s) { return s[0][1] === s[3][1] && s[0][2] === s[3][2] && s[1][1] === s[0][1] && s[1][2] === s[0][2] + 2 && s[2][2] === s[1][2] && !s[0][3] && s[1][3] && s[2][3] && !s[3][3]; };
    report(partOk(rings.s1), 'BOWL: its place joins the mix when a bowl rings, stays through the second ring, and has left it a second after the last has rung out', joined(rings.s1));
    report(!partOk(rings.s2), 'CONTROL: a place for the bowl that never leaves the mix is found out', joined(rings.s2));
    report(rings.stop[0] < -30 && rings.stop[1] < -30, 'BOWL: a bowl stopped (a tap) falls silent with the stage on as without it', 'half a second on: ' + rings.stop[1] + ' dB (without the stage ' + rings.stop[0] + ' dB)');
    report(rings.stop[2] > -10, 'CONTROL: left to ring, it does not', rings.stop[2] + ' dB');
    var btg = await job('bowl toggle', async function () {
      var L = window.__level, seen = [];
      var sc = function (sp, way) {
        return window.__scene({ dur: 12, rate: 0, flow: 0, spatial: sp, seed: 5, drift: false, track: true, each: function (a, t) {
          if (window.__at(t, 0.5)) a.chime(0);
          if (window.__at(t, 11.5)) seen.push(window.__edges(a).all);
          if (window.__at(t, 2)) { if (way === 'on') return window.__on(a); if (way === 'off') a.setSpatial(false); }
        } });
      };
      var ref0 = await sc(false), tOn = await sc(false, 'on'), ref1 = await sc(true), tOff = await sc(true, 'off');
      var one = function (o, ref) { return { d: Math.round((L(o, 2.5, 8) - L(ref, 2.5, 8)) * 100) / 100, click: window.__click(o, 6000, 1.9, 3), ref: window.__click(ref, 6000, 1.9, 3), itd: window.__measure(o, 3, 7).itd, itdRef: window.__measure(ref, 3, 7).itd }; };
      return { on: one(tOn, ref0), off: one(tOff, ref1), edges: seen, state: [tOn.a._spatial, tOff.a._stage === null] };
    });
    var tgOk = function (v) { return Math.abs(v.d) <= 0.5 && v.click <= Math.max(-40, v.ref + 3) && Math.abs(v.itd - v.itdRef) <= 50; };
    report(tgOk(btg.on) && tgOk(btg.off) && btg.state[0] && btg.state[1] && btg.edges[3] === btg.edges[0],
           'BOWL: the switch thrown while a bowl rings does it no harm: it rings on where it began (level within 0.5 dB, place within 50 us, no click), and its place is let go once it has rung out',
           'switched on at 2 s: ' + JSON.stringify(btg.on) + '; switched off: ' + JSON.stringify(btg.off) + '; connections at the end ' + btg.edges.join(', '));

    }
    if (want('switch')) {
    /* ---- SWITCH: no click, nothing left behind, and everything else as it was -------------- */
    var sw = await job('switch click', async function () {
      var A = window.HourglassAudio, S = A._stage.STAGE, L = window.__level;
      var sc = function (how) {
        return window.__scene({ dur: 4, rate: 0, flow: 0, seed: 3, setup: function (a) {
          // a steady low tone in both channels of the grains' fader: a step in it is a click, and nothing else in it is above 4 kHz
          var ctx = a.ctx, o = ctx.createOscillator(), g = ctx.createGain(), m = ctx.createChannelMerger(2);
          o.frequency.value = 220; g.gain.value = 0.5;
          o.connect(g); g.connect(m, 0, 0); g.connect(m, 0, 1); m.connect(a.gTicks); o.start(0);
        }, each: function (a, t) {
          if (how === 'once') { if (window.__at(t, 1)) return window.__on(a); if (window.__at(t, 2.5)) a.setSpatial(false); }
          if (how === 'about') {
            // thrown about: on, off while it crosses in, on, off, and at last off
            if (window.__at(t, 1)) return window.__on(a);
            if (window.__at(t, 1.1)) a.setSpatial(false);
            if (window.__at(t, 1.15)) a.setSpatial(true);
            if (window.__at(t, 1.2)) a.setSpatial(false);
            if (window.__at(t, 2.2)) { a.setSpatial(true); a.setSpatial(false); return window.__on(a); }
            if (window.__at(t, 2.3)) a.setSpatial(false);
          }
        } });
      };
      var ref = await sc(), once = await sc('once'), about = await sc('about'), xf = S.xf;
      S.xf = 0;
      var hard = await sc('once');
      S.xf = xf;
      var c = function (o) { return window.__click(o, 4000, 0.8, 3.6); };
      return { tone: L(ref, 1, 3), ref: c(ref), once: c(once), about: c(about), hard: c(hard), on: Math.round((L(once, 1.6, 2.4) - L(ref, 1.6, 2.4)) * 100) / 100,
               back: Math.round((L(once, 3.2, 3.9) - L(ref, 3.2, 3.9)) * 100) / 100, backAbout: Math.round((L(about, 3.2, 3.9) - L(ref, 3.2, 3.9)) * 100) / 100,
               ears: [window.__measure(ref, 1.6, 2.4).corr, window.__measure(once, 1.6, 2.4).corr], state: [once.a._stage === null, about.a._stage === null, about.a._spatial] };
    });
    report(sw.once <= -40 && sw.about <= -40 && Math.abs(sw.back) <= 0.1 && Math.abs(sw.backAbout) <= 0.1 && sw.state[0] && sw.state[1] && !sw.state[2],
           'SWITCH: on and off again under a steady tone leaves no step louder than -40 dBFS, nor does the switch thrown about (off while it crosses in, on, off, on, off); afterwards the tone is as it was',
           'peak above 4 kHz ' + sw.once + ' dBFS, thrown about ' + sw.about + ' dBFS (the tone ' + sw.tone + ' dBFS, untouched ' + sw.ref + ' dBFS above 4 kHz); with the stage on the tone is ' + sw.on + ' dB; afterwards ' + sw.back + ' and ' + sw.backAbout + ' dB');
    report(sw.hard > -40, 'CONTROL: switched without a crossfade, it clicks', 'peak above 4 kHz ' + sw.hard + ' dBFS');
    var ten = await job('switch ten', async function () {
      var A = window.HourglassAudio, snap;
      var sc = function () {
        snap = {};
        return window.__scene({ dur: 8.3, rate: 0, flow: 0, seed: 3, ambience: 'brook', track: true, frame: function () { return { running: true, ambient: true }; }, each: function (a, t) {
          if (window.__at(t, 0.4)) snap.before = window.__edges(a);
          if (window.__at(t, 1.0)) { snap.on = window.__edges(a); snap.onState = [a._stage.x, a._amb.baked, a._spatial]; }
          if (window.__at(t, 8)) { snap.after = window.__edges(a); snap.state = { stage: a._stage === null, jobs: a._stageJobs.length, sand: Math.round(a.gSand.gain.value * 1000) / 1000, spatial: a._spatial, rendered: Object.keys(a._ambBake).length, placed: a._amb.baked }; }
          for (var k = 0; k < 10; k++) if (window.__at(t, 0.5 + 0.7 * k)) { if (k % 2) a.setSpatial(false); else return window.__on(a); }
        } }).then(function () { return snap; });
      };
      var s1 = await sc(), orig = A.prototype._stageDown;
      // control: a stage taken down without letting go of its nodes
      A.prototype._stageDown = function (S) { var n = S.nodes; S.nodes = []; var r = orig.call(this, S); S.nodes = n; return r; };
      var s2 = await sc();
      A.prototype._stageDown = orig;
      return { ok: s1, bad: s2 };
    });
    var same = function (s) { return JSON.stringify(s.before) === JSON.stringify(s.after); };
    var st = ten.ok.state;
    report(same(ten.ok) && st.stage && st.jobs === 0 && st.sand === 1 && !st.spatial && st.rendered === 0 && !st.placed && ten.ok.on.sand === 0 && ten.ok.on.bus === ten.ok.before.bus && ten.ok.on.rumble === ten.ok.before.rumble + 2 && ten.ok.onState[0] === 2 && ten.ok.onState[1],
           'SWITCH: ten times thrown, with a brook playing, and nothing is left: as many connections as before, the same number into the bus, the Sand level, the output chain and the ambience\'s bus; no stage, no loops kept for it',
           'before ' + JSON.stringify(ten.ok.before) + ', on ' + JSON.stringify(ten.ok.on) + ', after ' + JSON.stringify(ten.ok.after) + '; ' + JSON.stringify(st));
    report(!same(ten.bad), 'CONTROL: a stage taken down without letting go of its nodes is found out', 'before ' + JSON.stringify(ten.bad.before) + ', after ' + JSON.stringify(ten.bad.after));
    var lev = await job('switch levels', async function () {
      var A = window.HourglassAudio, L = window.__level, out = {}, r = function (v) { return Math.round(v * 100) / 100; };
      var sc = function (sp, o) { return window.__scene(Object.assign({ dur: 7, rate: 60, spatial: sp, seed: 9, frame: function () { return { bottom: 2400, slides: 3000 }; } }, o)); };
      var vol = function (a, t) { if (window.__at(t, 2)) a.setVolume(0.4); }, sand = function (a, t) { if (window.__at(t, 2)) a.setSandLevel(0.5); };
      for (var sp of [false, true]) {
        var plain = await sc(sp), v = await sc(sp, { each: vol }), s = await sc(sp, { each: sand });
        out[sp ? 'on' : 'off'] = { vol: r(L(v, 3, 7) - L(plain, 3, 7)), sand: r(L(s, 3, 7) - L(plain, 3, 7)), plain: L(plain, 3, 7) };
      }
      // the Sand level set with the stage on, then the switch off: the sand keeps it
      var so = await sc(true, { each: function (a, t) { sand(a, t); if (window.__at(t, 3)) a.setSpatial(false); } });
      out.kept = r(L(so, 4.5, 7) - out.off.plain);
      // control: a Sand level that moves only the gain the sand used to pass
      var old = A.prototype.setSandLevel;
      A.prototype.setSandLevel = function (x) { this.sandLevel = Math.max(0, Math.min(1, +x || 0)); this.gSand.gain.setTargetAtTime(this._sandGain(), this.ctx.currentTime, 0.05); };
      var c = await sc(true, { each: sand });
      A.prototype.setSandLevel = old;
      out.control = r(L(c, 3, 7) - out.on.plain);
      // another character chosen with the stage on, against a glass that began with it
      var m = function (o) { return window.__measure(o, 3.5, 7); };
      var toWarm = function (a, t) { if (window.__at(t, 1.5)) a.setCharacter('warm'); };
      var chg = m(await sc(true, { each: toWarm })), warm = m(await sc(true, { character: 'warm' })), tone = A.prototype._stageTone;
      A.prototype._stageTone = function (tau) { if (!tau) tone.call(this, tau); };      // control: the stage's correction stays the first character's
      var stale = m(await sc(true, { each: toWarm }));
      A.prototype._stageTone = tone;
      var far = function (x) { return { level: r(x.rms - warm.rms), octaves: x.bands.map(function (b, i) { return r(b - warm.bands[i]); }) }; };
      out.chr = far(chg); out.stale = far(stale);
      // Play in silent mode: the page's audio session, stubbed
      var types = [];
      Object.defineProperty(navigator, 'audioSession', { configurable: true, value: { set type(x) { types.push(x); }, get type() { return types[types.length - 1]; } } });
      var ring = function (a, t) { if (window.__at(t, 2)) a.setSilentRing(false); if (window.__at(t, 3)) a.setSilentRing(true); };
      var q = await sc(true, { each: ring });
      out.silent = { types: types.slice(), level: r(L(q, 3, 7) - out.on.plain) };
      types.length = 0;
      var sess = A.prototype._session;
      A.prototype._session = function () {};
      await sc(true, { each: ring });
      A.prototype._session = sess;
      out.silentControl = types.slice();
      delete navigator.audioSession;
      return out;
    });
    report(Math.abs(lev.on.vol - lev.off.vol) <= 0.5 && Math.abs(lev.on.sand - lev.off.sand) <= 0.5 && lev.off.vol < -8 && lev.off.sand < -7 && Math.abs(lev.kept - lev.off.sand) <= 1,
           'SWITCH: with the stage on, the Sound volume (80 to 40) and the Sand level (100 to 50) take the sand down as they do without it, within 0.5 dB; and the Sand level set with the stage on is the sand\'s when it is switched off',
           'the volume ' + lev.on.vol + ' dB (without the stage ' + lev.off.vol + '), the Sand level ' + lev.on.sand + ' dB (' + lev.off.sand + '); after the switch off ' + lev.kept + ' dB');
    report(Math.abs(lev.control - lev.off.sand) > 0.5, 'CONTROL: a Sand level that moves only the gain the sand used to pass does nothing with the stage on', lev.control + ' dB');
    var chrOk = function (c) { return Math.abs(c.level) <= 1 && c.octaves.every(function (v) { return Math.abs(v) <= 1.5; }); };
    report(chrOk(lev.chr), 'SWITCH: another character chosen with the stage on sounds as a glass that began with it: within 1 dB, each octave 250 Hz-8 kHz within 1.5 dB',
           'level ' + lev.chr.level + ' dB, octaves ' + lev.chr.octaves.join(' '));
    report(!chrOk(lev.stale), 'CONTROL: a stage whose correction stays the first character\'s does not', 'level ' + lev.stale.level + ' dB, octaves ' + lev.stale.octaves.join(' '));
    report(lev.silent.types.join(',') === 'ambient,playback' && Math.abs(lev.silent.level) <= 0.1,
           'SWITCH: Play in silent mode with the stage on: the page\'s audio session is \'ambient\' when it is switched off and \'playback\' when on, and the sound is not touched',
           'the session: ' + lev.silent.types.join(', ') + '; the level ' + lev.silent.level + ' dB');
    report(lev.silentControl.length === 0, 'CONTROL: an engine that leaves the session alone is found out', 'the session: ' + (lev.silentControl.join(', ') || 'never set'));

    }
    if (want('hidden')) {
    /* ---- HIDDEN: the hold of a hidden page, and the switch thrown under it ------------------ */
    var hid = await job('hidden', async function () {
      var L = window.__level, r = function (v) { return Math.round(v * 100) / 100; };
      var held = function (a, t) { if (window.__at(t, 2)) a.hold(60, 1); };
      var sc = function (sp, each) {
        return window.__scene({ dur: 9, rate: 60, spatial: sp, seed: 9, frame: function () { return { bottom: 2400 }; }, skip: function (t) { return t >= 2; }, each: each });
      };
      var off = await sc(false, held), on = await sc(true, held), none = await sc(true, function () {});
      var tOn = await sc(false, function (a, t) { held(a, t); if (window.__at(t, 3)) return window.__on(a); });
      var tOff = await sc(true, function (a, t) { held(a, t); if (window.__at(t, 3)) a.setSpatial(false); });
      return { off: L(off, 5, 8.8), on: r(L(on, 5, 8.8) - L(off, 5, 8.8)), none: r(L(none, 5, 8.8) - L(off, 5, 8.8)), before: r(L(on, 1, 2) - L(off, 1, 2)),
               tOn: r(L(tOn, 5, 8.8) - L(on, 5, 8.8)), tOff: r(L(tOff, 5, 8.8) - L(off, 5, 8.8)), state: [tOn.a._spatial, tOff.a._spatial],
               corr: [window.__measure(off, 5, 8.8).corr, window.__measure(on, 5, 8.8).corr, window.__measure(tOn, 5, 8.8).corr, window.__measure(tOff, 5, 8.8).corr] };
    });
    report(Math.abs(hid.on) <= 1.5 && hid.off > -60, 'HIDDEN: held (hold(), then no update() for 7 s) the glass keeps sounding with the stage on, within 1.5 dB of the same hold without it',
           hid.on + ' dB against ' + hid.off + ' dBFS without the stage (before the hold ' + hid.before + ' dB)');
    report(hid.none < -10, 'CONTROL: hidden with no hold(), it falls silent', hid.none + ' dB');
    report(Math.abs(hid.tOn) <= 1.5 && Math.abs(hid.tOff) <= 1.5 && hid.state[0] && !hid.state[1],
           'HIDDEN: the switch thrown under the hold does no harm: switched on, the held glass sounds as one that was on (within 1.5 dB), switched off as one that was off',
           'on: ' + hid.tOn + ' dB, off: ' + hid.tOff + ' dB; the ears correlate ' + hid.corr.join(', ') + ' (off, on, switched on, switched off)');

    }
    if (want('fail')) {
    /* ---- FAIL: a room render that fails is not kept, and a stage wanted but not built is tried again, once an event -- */
    var fl = await job('fail', async function () {
      var O = OfflineAudioContext.prototype, real = O.startRendering, mode = 'reject', n = 0, rates = {};
      var roomLen = function (sr) { return 2 * Math.floor(sr * 0.5) + 4 * Math.ceil(sr * 0.02); };   // (the room's render: stageRoom)
      O.startRendering = function () {
        if (rates[this.sampleRate] && this.length === roomLen(this.sampleRate)) { n++; if (mode === 'reject') return Promise.reject(new Error('the render failed')); }
        return real.apply(this, arguments);
      };
      // an engine of its own on a context of a rate nothing here has rendered a room for
      var engine = function (sr) {
        rates[sr] = true;
        var ctx = new OfflineAudioContext(2, sr * 2, sr), a = new window.HourglassAudio();
        Object.defineProperty(ctx, 'state', { get: function () { return 'running'; } });
        a.ctx = ctx;
        if (a._finishPrep) a._finishPrep();
        a._build();
        return a;
      };
      var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
      var built = async function (a) { return a._stage ? await a._stage.ready : false; };
      var out = {};
      try {
        // the room's render fails once; then the browser is fine again: switched on afresh, the stage is built
        var a = engine(44100);
        out.first = await a.setSpatial(true);
        mode = 'ok';
        out.again = await engine(44100).setSpatial(true);
        out.cacheRenders = n;
        // a stage wanted but not built is tried again as a glass starts, and as the context comes to running; once each
        n = 0; mode = 'reject';
        var b = engine(32000);
        out.bFirst = await b.setSpatial(true);
        mode = 'ok';
        b.begin(60);
        out.bBegin = await built(b);
        b.begin(60); b._onState();
        await sleep(300);
        out.bRenders = n;
        // ... and never more than once for each: renders that always fail are tried once a start, once a resume
        n = 0; mode = 'reject';
        var c = engine(24000);
        await c.setSpatial(true);
        c.begin(60); await built(c); await sleep(400);
        out.cAfterBegin = n;
        c._onState(); await built(c); await sleep(400);
        out.cAfterState = n;
        await sleep(600);
        out.cLater = n;
        out.cWant = c._spatialWant;
      } finally { O.startRendering = real; }
      return out;
    });
    report(fl.first === false && fl.again === true && fl.cacheRenders === 2,
           'FAIL: a room render that fails is not kept: switched on again once the browser is fine, the stage is built (its room rendered anew)',
           'first ' + fl.first + ', again ' + fl.again + ', ' + fl.cacheRenders + ' renders of the room');
    report(fl.bFirst === false && fl.bBegin === true && fl.bRenders === 2,
           'FAIL: a stage wanted but not built is tried again as the next glass starts, and is built; once built, a start or a resume tries nothing more',
           'first ' + fl.bFirst + ', at the start ' + fl.bBegin + ', ' + fl.bRenders + ' renders of the room');
    report(fl.cAfterBegin === 2 && fl.cAfterState === 3 && fl.cLater === 3 && fl.cWant === true,
           'FAIL: a room that never renders is tried once as a glass starts and once as the context comes to running, and not again by itself (the switch stays on)',
           'renders: ' + fl.cAfterBegin + ' after the switch and a start, ' + fl.cAfterState + ' after a resume, ' + fl.cLater + ' a second later');
    }
    if (want('pose')) {
    /* ---- POSE: the phone laid flat ------------------------------------------------------- */
    var pose = await job('pose', async function () {
      var L = window.__level, seen = {};
      // the share of the bars' gains that goes to the ring's lower row
      var low = function (a) {
        var S = a._stage, R = window.HourglassAudio._stage.STAGE.ring, lo = 0, all = 0;
        for (var k in S.bars) [S.bars[k].L, S.bars[k].R].forEach(function (e) { e.g.forEach(function (n, j) { var v = n.gain.value; all += v * v; if (j < R.length && R[j][1] < 0) lo += v * v; }); });
        return Math.round(1000 * lo / all) / 1000;
      };
      // (p: the pose from 1 s on; f: the app's flat from 1 s on, or none given)
      var sc = function (p, f, name) {
        var k = name || String(p);
        seen[k] = [];
        return window.__scene({ dur: 5, rate: 60, spatial: true, seed: 9, frame: function (t) { var fr = { bottom: 2400, pose: t >= 1 ? p : 0 }; if (f !== undefined) fr.flat = t >= 1 ? f : false; return fr; },
                                each: function (a, t) { [0.9, 1.7, 3.5].forEach(function (x) { if (window.__at(t, x)) seen[k].push(low(a)); }); } });
      };
      var flat = await sc(1);
      await sc(-1); await sc(0.5);
      // the app's rule (1.22.1's flat) decides where it is given: laid flat at 1 s, then lifted at 2.5 s to
      // 40 degrees from flat (a pose of 0.77), where the app has it held (the glass turns with the phone
      // again) but the pose alone would leave it lying (between its 0.6 and 0.85)
      var lift = function (name, app) {
        seen[name] = [];
        return window.__scene({ dur: 5, rate: 60, spatial: true, seed: 9, frame: function (t) {
          var fr = { bottom: 2400, pose: t < 1 ? 0 : (t < 2.5 ? 1 : 0.77) };
          if (app) fr.flat = t >= 1 && t < 2.5;
          return fr;
        }, each: function (a, t) { [0.9, 2.4, 4.7].forEach(function (x) { if (window.__at(t, x)) seen[name].push(low(a)); }); } });
      };
      await lift('lifted', true); await lift('lifted, pose alone', false);
      return { seen: seen, level: Math.round((L(flat, 3, 5) - L(flat, 0.4, 1)) * 100) / 100 };
    });
    var lower = function (s) { return Math.abs(s[1] - s[0]) < 0.01 && s[2] > s[0] + 0.15; };
    report(lower(pose.seen['1']) && lower(pose.seen['-1']) && Math.abs(pose.level) <= 1.5,
           'POSE: the phone laid on its back, or on its face, for over a second, the glass lies lower: more of every bar goes to the ring\'s lower row; before the second is up nothing has moved; the level stays within 1.5 dB',
           'the lower row\'s share before, 0.7 s after and 2.5 s after: on its back ' + pose.seen['1'].join(' ') + ', on its face ' + pose.seen['-1'].join(' ') + '; the level ' + pose.level + ' dB');
    report(!lower(pose.seen['0.5']), 'CONTROL: half way down (not flat), nothing moves', pose.seen['0.5'].join(' '));
    var back = function (s) { return s[1] > s[0] + 0.15 && Math.abs(s[2] - s[0]) < 0.02; };
    report(back(pose.seen['lifted']),
           'POSE: the app\'s own word on lying flat decides (the rule by which it leaves the glass standing, 1.22.1): laid flat, the glass lies lower; lifted to 40 degrees from flat, where the app has the phone held again, it stands up again a second later',
           'the lower row\'s share before, laid flat, and 2.2 s after the lift: ' + pose.seen['lifted'].join(' '));
    report(!back(pose.seen['lifted, pose alone']), 'CONTROL: by the pose alone (the app\'s word not given), the same lift leaves the glass lying', pose.seen['lifted, pose alone'].join(' '));

    }
    if (want('eq')) {
    /* ---- EQFIT, SLOPE: the correction is the HRTF set's diffuse field (and the crosstalk's lows), and what it leaves is the colour of ahead -- */
    var cue = await job('eq', async function () {
      var now = await window.__cue({ target: true, chars: ['asmr', 'warm'] }), ref = await window.__cue({ E: 'HourglassAudioRef', chars: ['asmr', 'warm'] });
      var S = window.HourglassAudio._stage.STAGE;
      return { fit: window.__eqFit(S.eq, now.E), none: window.__eqFit([], now.E), today: window.__eqFit(window.HourglassAudioRef._stage.STAGE.eq, now.E),
               slope: { asmr: now.chars.asmr.slope, warm: now.chars.warm.slope }, ref: { asmr: ref.chars.asmr.slope, warm: ref.chars.warm.slope },
               E: now.E.map(function (v) { return Math.round(v * 10) / 10; }), X: now.X.map(function (v) { return Math.round(v * 10) / 10; }) };
    }, null, 600000);
    report(null, 'EQ target E (third octaves 100 Hz..16 kHz, dB)', cue.E.join(' ') + '; of it the crosstalk X ' + cue.X.join(' '));
    report(cue.fit <= 1.5, 'EQFIT: the correction EQ is within 1.5 dB rms of its target, the HRTF set\'s diffuse field turned over (and the crosstalk\'s lows), 200 Hz..10 kHz', cue.fit + ' dB rms');
    report(cue.none > 1.5 && cue.today > 1.5, 'CONTROL: no correction, and ' + SOUND_REF + '\'s correction, are not', 'none ' + cue.none + ' dB rms, ' + SOUND_REF + '\'s ' + cue.today + ' dB rms');
    report(cue.slope.asmr >= 0.75 && cue.slope.warm >= 0.75, 'SLOPE: with the glass centred the stage keeps the colour of ahead: the frontal cue slope 0.75 or more (asmr, warm)',
           'asmr ' + cue.slope.asmr + ', warm ' + cue.slope.warm);
    report(cue.ref.asmr < 0.75 && cue.ref.warm < 0.75, 'CONTROL: ' + SOUND_REF + '\'s stage does not', 'asmr ' + cue.ref.asmr + ', warm ' + cue.ref.warm);

    }
    if (want('loud')) {
    /* ---- LOUD: each character's loudness through the stage, on against off ---------------------- */
    var loud = await job('loud', async function (chars) {
      var S = window.HourglassAudio._stage.STAGE, out = {}, keep = S.trim;
      var sc = function (sp, ch) { return window.__scene({ dur: 20, rate: 60, spatial: sp, seed: 9, character: ch, frame: function () { return { bottom: 2400, fill: 0.4 }; } }); };
      for (var ch of chars) {
        var off = window.__lufs(await sc(false, ch), 1.5, 20), on = window.__lufs(await sc(true, ch), 1.5, 20);
        S.trim = {};
        var z;
        try { z = window.__lufs(await sc(true, ch), 1.5, 20); } finally { S.trim = keep; }
        out[ch] = { d: Math.round(100 * (on - off)) / 100, zero: Math.round(100 * (z - off)) / 100, off: off };
      }
      return out;
    }, chars, 900000);
    var ldl = chars.map(function (c) { return c + ' ' + loud[c].d + ' LU (trims 0: ' + loud[c].zero + ')'; }).join(', ');
    report(chars.every(function (c) { return Math.abs(loud[c].d) <= 1; }), 'LOUD: every character as loud through the stage as without it, within 1 LU (BS.1770, 20 s of a running glass)', ldl);
    report(chars.some(function (c) { return Math.abs(loud[c].zero) > 1; }), 'CONTROL: with its trims taken out, a character is not', ldl);

    }
    if (want('room')) {
    /* ---- the sand's room: ROOMIACC, REFL, DRR ------------------------------------------------------- */
    var room = await job('room', async function (chars) {
      var out = { drr: {}, refl: {} };
      // ROOMIACC: the room alone (the direct shut), a mono noise into its send
      var alone = function (E) {
        return window.__scene({ E: E, dur: 6, rate: 0, flow: 0, spatial: true, seed: 3, flat: true, tweak: function (a) {
          var S = a._stage, ctx = a.ctx, n = ctx.createBufferSource();
          S.lvl.disconnect(); n.buffer = a.white; n.loop = true; n.connect(S.wet); n.start(0);
        } });
      };
      for (var E of ['HourglassAudio', 'HourglassAudioRef']) {
        var o = await alone(E);
        out[E] = [250, 500, 1000].map(function (f) { return window.__iacc(o, f, 1, 6); });
      }
      // DRR: the glass direct only, and its room only (20 s, each character); REFL: a click into the glass, direct only and room only
      var part = function (E, ch, which, click) {
        return window.__scene({ E: E, dur: click ? 1.5 : 20, rate: click ? 0 : 60, flow: 60, spatial: true, seed: 9, character: ch, flat: true, frame: function () { return { bottom: 2400 }; }, tweak: function (a) {
          var S = a._stage;
          if (which === 'direct') S.conv.disconnect(a.rumble); else S.lvl.disconnect(a.rumble);
          if (click) {
            // (the stage's own direct and room, taken before the character's master filter and the rest of
            // the output chain: the room's IR x its send against the direct, as the stage makes them)
            (which === 'direct' ? S.lvl : S.conv).disconnect(a.rumble);
            (which === 'direct' ? S.lvl : S.conv).connect(a.ctx.destination);
            // (the glass running, its own sounds taken out: only the click goes in)
            [a.gWhisper, a.gTicks, a.gBeds, a.gModal, a.gBody, a.gFoley].forEach(function (n) { var d = n.disconnect; n.disconnect = function () { try { return d.apply(n, arguments); } catch (e) {} }; n.disconnect(); n.connect = function () {}; });
            var ctx = a.ctx, b = ctx.createBuffer(2, 1, ctx.sampleRate), s = ctx.createBufferSource(), g = ctx.createGain();
            b.getChannelData(0)[0] = b.getChannelData(1)[0] = 1;
            // (half a second in: the sand's own rise at a start has come up by then)
            s.buffer = b; s.connect(g); g.gain.value = click === 'none' ? 0 : 100; g.connect(S.bars.glass.inp); s.start(ctx.currentTime + 0.5);
            // (loud: the plain compressor and clipper pass it as it is)
            out.click = ctx.currentTime + 0.5;
          }
        } });
      };
      var energy = function (o, t0, t1) { return window.__pw(o.L, t0 * 48000, t1 * 48000) + window.__pw(o.R, t0 * 48000, t1 * 48000); };
      // the largest energy of 1 ms windows in [a, b) s, each ear; and where
      var peak = function (x, a, b) { var W = 48, best = 0, at = 0; for (var i = Math.floor(a * 48000); i + W <= b * 48000; i += 12) { var e = window.__pw(x, i, i + W); if (e > best) { best = e; at = i; } } return [best, at / 48]; };
      for (var E2 of ['HourglassAudio', 'HourglassAudioRef']) for (var ch of (E2 === 'HourglassAudio' ? chars : ['asmr'])) {
        var d = await part(E2, ch, 'direct'), r = await part(E2, ch, 'room');
        out.drr[E2 + ' ' + ch] = Math.round(100 * 10 * Math.log10(energy(d, 1.5, 20) / energy(r, 1.5, 20))) / 100;
        // (each against the same render without the click: what is left is the click's alone)
        var less = function (x, y) { return { L: x.L.map(function (v, i) { return v - y.L[i]; }), R: x.R.map(function (v, i) { return v - y.R[i]; }) }; };
        var cd = less(await part(E2, ch, 'direct', true), await part(E2, ch, 'direct', 'none')), t0 = out.click;
        var cr = less(await part(E2, ch, 'room', true), await part(E2, ch, 'room', 'none'));
        out.refl[E2 + ' ' + ch] = [0, 1].map(function (c) {
          // (the glass's click comes out about 12 ms late, the HRTF speakers' own delay: looked for within 30 ms)
          var x = c ? 'R' : 'L', dp = peak(cd[x], t0, t0 + 0.03), on = dp[1] / 1000;
          // (the direct's own ringing, its correction EQ's, is not a reflection: the window starts 6 ms after it)
          var rp = peak(cr[x], on + 0.006, on + 0.035);
          return { db: Math.round(100 * 10 * Math.log10(rp[0] / dp[0])) / 100, ms: Math.round(100 * (rp[1] - dp[1])) / 100 };
        });
      }
      return out;
    }, chars, 900000);
    var ri = room.HourglassAudio, rr = room.HourglassAudioRef;
    report(ri[0] <= 0.6 && ri[1] <= 0.4 && ri[2] <= 0.4, 'ROOMIACC: the sand\'s room alone (a mono noise into it) is unlike at the two ears: IACC 0.6 or less at 250 Hz, 0.4 or less at 500 Hz and 1 kHz', '250/500/1k ' + ri.join(' / '));
    report(!(rr[0] <= 0.6 && rr[1] <= 0.4 && rr[2] <= 0.4), 'CONTROL: ' + SOUND_REF + '\'s room is not', '250/500/1k ' + rr.join(' / '));
    var drrOk = function (v) { return v >= 6 && v <= 10; };
    report(chars.every(function (c) { return drrOk(room.drr['HourglassAudio ' + c]); }), 'DRR: the glass 6 to 10 dB over its room, every character (direct only against room only, 20 s)',
           chars.map(function (c) { return c + ' ' + room.drr['HourglassAudio ' + c]; }).join(', ') + ' dB');
    report(!drrOk(room.drr['HourglassAudioRef asmr']), 'CONTROL: ' + SOUND_REF + '\'s asmr is not', room.drr['HourglassAudioRef asmr'] + ' dB');
    var reflOk = function (v) { return v.every(function (e) { return e.db >= -15 && e.db <= -10; }) && Math.abs(v[0].ms - v[1].ms) >= 1; };
    var rl = function (k) { return room.refl[k].map(function (e) { return e.db + ' dB at ' + e.ms + ' ms'; }).join(' / '); };
    report(chars.every(function (c) { return reflOk(room.refl['HourglassAudio ' + c]); }), 'REFL: the strongest reflection 6..35 ms after the glass is 10 to 15 dB under it at each ear, and comes at a time of its own to each ear (1 ms apart or more), every character',
           chars.map(function (c) { return c + ' ' + rl('HourglassAudio ' + c); }).join('; ') + ' (left / right)');
    report(!reflOk(room.refl['HourglassAudioRef asmr']), 'CONTROL: ' + SOUND_REF + '\'s room (no reflections from beside) is not', 'asmr ' + rl('HourglassAudioRef asmr'));

    }
    if (want('ild')) {
    /* ---- ILD50: single grains land left and right; LEAN: the lean moves the landings, the glass stays in front -- */
    var ild = await job('ild', async function () {
      var out = { mix: {}, land: {}, lean: {}, glass: {} }, St = window.HourglassAudio._stage.STAGE, keepL = St.lean;
      var shut = function (a, names) { names.forEach(function (nm) { var n = a[nm], d = n.disconnect; n.disconnect = function () { try { return d.apply(n, arguments); } catch (e) {} }; n.disconnect(); n.connect = function () {}; }); };
      var NOT_GRAINS = ['gWhisper', 'gBeds', 'gModal', 'gBody', 'gFoley'], ALL = NOT_GRAINS.concat(['gTicks']);
      var sd50 = function (o, fc) {
        var l = window.__band(o.L, fc / Math.SQRT2, fc * Math.SQRT2, 48000), r = window.__band(o.R, fc / Math.SQRT2, fc * Math.SQRT2, 48000), W = 2400, x = [], m = 0, v = 0;
        for (var s = 48000; s + W <= o.L.length; s += W) x.push(10 * Math.log10((window.__pw(r, s, s + W) + 1e-20) / (window.__pw(l, s, s + W) + 1e-20)));
        x.forEach(function (y) { m += y / x.length; }); x.forEach(function (y) { v += (y - m) * (y - m) / x.length; });
        return Math.round(100 * Math.sqrt(v)) / 100;
      };
      var hi = function (o) { var l = window.__band(o.L, 2000, 8000, 48000), r = window.__band(o.R, 2000, 8000, 48000); return 10 * Math.log10(window.__pw(r, 48000, o.L.length) / window.__pw(l, 48000, o.L.length)); };
      var oct = function (o) { return [1000, 2000, 4000, 8000].map(function (f) { return sd50(o, f); }); };
      // the compact glass alone (one noise into both ends of its bar, every fader shut), leaned; az: put there by the test's seam
      var glass = function (E, tilt, az) {
        return window.__scene({ E: E, dur: 4, rate: 0, flow: 0, spatial: true, seed: 3, frame: function () { return { tilt: tilt, bottom: 2400 }; }, tweak: function (a) {
          shut(a, ALL);
          var S = a._stage, n = a.ctx.createBufferSource(), g = a.ctx.createGain();
          if (az != null) S.opt.az = az;
          g.channelCount = 2; g.channelCountMode = 'explicit'; g.gain.value = 0.3; n.buffer = a.white; n.loop = true; n.connect(g); g.connect(S.bars.glass.inp); n.start(0);
        } });
      };
      var gitd = async function (E, az) { return [(window.__measure(await glass(E, -0.6, az == null ? null : az), 1, 4)).itd, (window.__measure(await glass(E, 0.6, az == null ? null : -az), 1, 4)).itd]; };
      for (var E of ['HourglassAudio', 'HourglassAudioRef']) {
        // the sand as heard, and its landings alone (the grains: every other fader shut), the glass upright, running: 20 s
        out.mix[E] = oct(await window.__scene({ E: E, dur: 21, rate: 60, spatial: true, seed: 9, frame: function () { return { bottom: 2400 }; } }));
        out.land[E] = oct(await window.__scene({ E: E, dur: 21, rate: 60, spatial: true, seed: 9, frame: function () { return { bottom: 2400 }; }, tweak: function (a) { shut(a, NOT_GRAINS); } }));
        var grains = function (tilt) {
          return window.__scene({ E: E, dur: 6, rate: 60, flow: 0, spatial: true, seed: 3, frame: function () { return { tilt: tilt, bottom: 2400 }; }, tweak: function (a) { shut(a, NOT_GRAINS); } });
        };
        out.lean[E] = Math.round(100 * (hi(await grains(-0.6)) - hi(await grains(0.6)))) / 100;
        out.glass[E] = await gitd(E);
      }
      try {
        // the front's edge: the same glass leaned the same way, its lean's own move taken out, put at 45 degrees by the stage
        St.lean = [0, 0];
        out.edge = await gitd('HourglassAudio', 45);
        // (as information: the glass's own move zeroed, St.lean [0, 0]; the landings still turn with the glass within it)
        var swing = async function (still) {
          var g = function (tilt) {
            return window.__scene({ dur: 6, rate: 60, flow: 0, spatial: true, seed: 3, frame: function () { return { tilt: tilt, bottom: 2400 }; }, tweak: function (a) {
              shut(a, NOT_GRAINS);
              if (still) { var at = a._stageAt; a._stageAt = function () { var x = Array.prototype.slice.call(arguments); x[0] = 0; return at.apply(this, x); }; }
            } });
          };
          return Math.round(100 * (hi(await g(-0.6)) - hi(await g(0.6)))) / 100;
        };
        out.lean.az0 = await swing(false);
        // sabotage, the lean term zeroed: the stage places the glass as if it stood upright, whatever its lean
        St.lean = keepL;
        out.lean.zero = await swing(true);
        // sabotage, no clamp and 90 degrees per unit: the glass leaves the front
        St.lean = [90, 1e9];
        out.glass.wide = await gitd('HourglassAudio');
      } finally { St.lean = keepL; }
      // (as information: a noise through one HRTF panner at 45 degrees, as the speakers are made)
      var off = new OfflineAudioContext(2, 3 * 48000, 48000), ns = off.createBufferSource(), nb = off.createBuffer(1, 3 * 48000, 48000), p = off.createPanner(), rs = window.HourglassAudio._synth.mulberry32(5);
      for (var i = 0; i < nb.length; i++) nb.getChannelData(0)[i] = rs() * 2 - 1;
      p.panningModel = 'HRTF'; p.distanceModel = 'inverse'; p.refDistance = 1; p.rolloffFactor = 0; p.channelCount = 1; p.channelCountMode = 'explicit';
      p.positionX.value = Math.SQRT1_2; p.positionY.value = 0; p.positionZ.value = -Math.SQRT1_2;
      ns.buffer = nb; ns.connect(p); p.connect(off.destination); ns.start(0);
      var rb = await off.startRendering();
      out.hrir45 = window.__measure({ L: rb.getChannelData(0), R: rb.getChannelData(1) }, 0.5, 3).itd;
      return out;
    }, null, 1200000);
    var lN = ild.land.HourglassAudio, lR = ild.land.HourglassAudioRef;
    var ild50 = function (v, ref) { return v[0] >= 1 && v[0] >= 2 * ref[0] && [1, 2, 3].every(function (k) { return v[k] >= 1.5 && v[k] >= 2 * ref[k]; }); };
    report(ild50(lN, lR), 'ILD50: single grains land left and right of the glass: the landings alone (the stage and its room as heard, glass upright, flow on), their level difference of 50 ms windows over 20 s spreads (sd) 1.5 dB or more at 2, 4 and 8 kHz, 1 dB or more at 1 kHz, each twice ' + SOUND_REF + '\'s landings\' or more',
           '1/2/4/8 kHz ' + lN.join(' / ') + ' dB (' + SOUND_REF + ' ' + lR.join(' / ') + ')');
    report(!ild50(lR, lR), 'CONTROL: ' + SOUND_REF + '\'s landings are not', lR.join(' / ') + ' dB');
    report(null, 'ILD50 of the whole sand mix (not a gate: the glass\'s ring and body are one compact, steady object in front by design, and they hold the mix\'s short-time level difference still)',
           '1/2/4/8 kHz ' + ild.mix.HourglassAudio.join(' / ') + ' dB (' + SOUND_REF + ' ' + ild.mix.HourglassAudioRef.join(' / ') + ')');
    var gN = ild.glass.HourglassAudio, edge = ild.edge;
    var front = function (g) { return Math.abs(g[0]) <= Math.abs(edge[0]) && Math.abs(g[1]) <= Math.abs(edge[1]); };
    report(ild.lean.HourglassAudio >= 8 && front(gN), 'LEAN: the glass leaned -0.6 and +0.6 rad moves its landings (the grains alone, 2..8 kHz) by 8 dB or more, and the glass stays in front: the compact glass\'s own ITD at each lean no more than the same glass, leaned the same, put at 45 degrees by the stage',
           ild.lean.HourglassAudio + ' dB; glass ITD at -0.6/+0.6 ' + gN.join(' / ') + ' us, at 45 degrees ' + edge.join(' / ') + ' us (one HRTF panner at 45: ' + ild.hrir45 + ' us; ' + SOUND_REF + ': ' + ild.lean.HourglassAudioRef + ' dB, glass ' + ild.glass.HourglassAudioRef.join(' / ') + ' us)');
    report(!(ild.lean.zero >= 8), 'CONTROL (sabotage): the lean term zeroed (the glass placed as upright whatever its lean) does not move the landings 8 dB', ild.lean.zero + ' dB (' + SOUND_REF + ' ' + ild.lean.HourglassAudioRef + ' dB)');
    report(null, 'LEAN with only the glass\'s own move zeroed (STAGE.lean 0): the landings still turn with the glass within it', ild.lean.az0 + ' dB');
    report(!front(ild.glass.wide), 'CONTROL (sabotage): no clamp and 90 degrees per unit of lean takes the glass out of the front', 'glass ITD ' + ild.glass.wide.join(' / ') + ' us against ' + edge.join(' / ') + ' us (' + SOUND_REF + ' ' + ild.glass.HourglassAudioRef.join(' / ') + ' us)');

    }
    if (want('landshare')) {
    /* ---- LANDSHARE: the landings heard, not buried: their share of the sand no lower than without the stage, less 1.5 dB -- */
    var share = await job('landshare', async function (chars) {
      var out = {};
      var shut = function (a, names) { names.forEach(function (nm) { var n = a[nm], d = n.disconnect; n.disconnect = function () { try { return d.apply(n, arguments); } catch (e) {} }; n.disconnect(); n.connect = function () {}; }); };
      var REST = ['gWhisper', 'gBeds', 'gModal', 'gBody', 'gFoley'];
      var hiLvl = function (o) { var l = window.__band(o.L, 2000, 8000, 48000), r = window.__band(o.R, 2000, 8000, 48000); return 10 * Math.log10(0.5 * (window.__pw(l, 48000, o.L.length) + window.__pw(r, 48000, o.L.length)) + 1e-30); };
      var one = function (ch, sp, grains, sab) {
        return window.__scene({ dur: 11, rate: 60, spatial: sp, seed: 9, character: ch, flat: true, frame: function () { return { bottom: 2400 }; }, tweak: function (a) {
          if (sab) {
            // sabotage: the land bar's level halved (what goes into it, the grains and the beds)
            var B = a._stage.bars, h = a.ctx.createGain(); h.gain.value = 0.5; h.channelCount = 2; h.channelCountMode = 'explicit';
            a.gTicks.disconnect(B.land.inp); a.gBeds.disconnect(B.land.inp); a.gTicks.connect(h); a.gBeds.connect(h); h.connect(B.land.inp);
          }
          shut(a, grains ? REST : ['gTicks']);
        } });
      };
      var ratio = async function (ch, sp, sab) { return Math.round(100 * (hiLvl(await one(ch, sp, true, sab)) - hiLvl(await one(ch, sp, false, sab)))) / 100; };
      for (var ch of chars) out[ch] = { off: await ratio(ch, false), on: await ratio(ch, true), sab: await ratio(ch, true, true) };
      return out;
    }, chars, 1200000);
    var shOk = function (k) { return chars.every(function (c) { return share[c][k] >= share[c].off - 1.5; }); };
    var shl = function (k) { return chars.map(function (c) { return c + ' ' + share[c][k] + ' (off ' + share[c].off + ')'; }).join(', '); };
    report(shOk('on'), 'LANDSHARE: the landings\' level against the rest of the sand (2..8 kHz, flow on) with the stage no lower than without it, less 1.5 dB, every character', shl('on') + ' dB');
    report(!shOk('sab'), 'CONTROL (sabotage): the land bar\'s level halved is', shl('sab') + ' dB');

    }
    if (want('arrive')) {
    /* ---- ARRIVE: switched on by hand, the glass comes in from the side; CLICK: without a click --------- */
    var arr = await job('arrive', async function () {
      var S = window.HourglassAudio._stage.STAGE, L = window.__level;
      var sc = function (arrive) {
        var t0 = null, wet = {};
        return window.__scene({ dur: 9, rate: 60, seed: 9, frame: function () { return { bottom: 2400 }; }, each: function (a, t) {
          if (window.__at(t, 1)) return a.setSpatial(true, { arrive: arrive });
          if (a._stage && a._stage.x && t0 === null) t0 = a._stage.xEnd - S.xf;
          if (t0 !== null) [0.5, 6].forEach(function (x) { if (window.__at(t, t0 + x)) wet[x] = a._stage.wet.gain.value; });
        } }).then(function (o) {
          var m = function (x, y) { return window.__measure(o, t0 + x, t0 + y).itd; };
          return { t0: Math.round(t0 * 1000) / 1000, early: m(0.35, 0.65), at35: m(3.5, 4.0), settled: m(5, 8), wet: Math.round(200 * Math.log10(wet[0.5] / wet[6])) / 10 };
        });
      };
      var tone = function (arrive, jump) {
        return window.__scene({ dur: 6, rate: 0, flow: 0, seed: 3, setup: function (a) {
          var ctx = a.ctx, o = ctx.createOscillator(), g = ctx.createGain(), m = ctx.createChannelMerger(2);
          o.frequency.value = 220; g.gain.value = 0.5; o.connect(g); g.connect(m, 0, 0); g.connect(m, 0, 1); m.connect(a.gModal); o.start(0);
          // (jump, the sabotage: the way in in one step, set where it falls, not ramped to)
          if (jump) {
            var A0 = window.HourglassAudio._stage.STAGE.arrive;
            window.__arriveKeep = A0;
            window.HourglassAudio._stage.STAGE.arrive = { az: A0.az, dur: A0.dur, dt: A0.dur, wet: A0.wet };
            var at = a._stageAt;
            a._stageAt = function () {
              var lin = AudioParam.prototype.linearRampToValueAtTime;
              AudioParam.prototype.linearRampToValueAtTime = function (v, t) { return this.setValueAtTime(v, t); };
              try { return at.apply(this, arguments); } finally { AudioParam.prototype.linearRampToValueAtTime = lin; }
            };
          }
        }, each: function (a, t) { if (window.__at(t, 1)) return a.setSpatial(true, { arrive: arrive }); } }).then(function (o) {
          if (window.__arriveKeep) { window.HourglassAudio._stage.STAGE.arrive = window.__arriveKeep; delete window.__arriveKeep; }
          return window.__click(o, 4000, 0.8, 5.5);
        });
      };
      return { on: await sc(true), off: await sc(false), click: await tone(true), plain: await tone(false), jump: await tone(true, true) };
    }, null, 600000);
    var arrOk = function (v) { return v.early >= 150 && Math.abs(v.at35 - v.settled) <= 60 && v.wet <= -3; };
    report(arrOk(arr.on), 'ARRIVE: switched on by hand, the glass comes in from the right: its ITD 0.35..0.65 s after it is on 150 us or more, within 60 us of where it settles by 3.5 s; its room 3 dB or more lower at first',
           JSON.stringify(arr.on));
    report(!arrOk(arr.off), 'CONTROL: switched on without the arrival, it does not', JSON.stringify(arr.off));
    report(arr.click <= -40, 'CLICK: the arrival under a steady tone makes no step louder than -40 dBFS', 'peak above 4 kHz ' + arr.click + ' dBFS (switched on without it ' + arr.plain + ' dBFS)');
    report(arr.jump > -40, 'CONTROL: the way in taken in one step, not ramped, clicks', 'peak above 4 kHz ' + arr.jump + ' dBFS');

    }
    if (want('sandstill')) {
    /* ---- NOSELF (sand): a steady glass stands still -------------------------------------------- */
    // One 90 s series holds about 44 independent 2 s values, and the largest of ~112 chance
    // autocorrelations of 44 values is about 0.35..0.4: one seed reads chance. So five seeds are
    // rendered and, at every lag, their autocorrelations are averaged: a motion the stage makes by
    // itself has a period that does not depend on the seed and stays in the mean at its lag; chance
    // peaks fall at different lags and shrink. The range holds for every seed.
    var NS_SEEDS = [9, 10, 11, 12, 13], NS_SWAY = 6;
    var ss = await job('sand noself', async function (arg) {
      var S = window.HourglassAudio._stage.STAGE;
      var sc = function (seed, how) {
        return window.__scene({ dur: 90, rate: 60, spatial: true, seed: seed, frame: function () { return { bottom: 2400 }; }, each: function (a, t) {
          // (the controls: the glass swept by 20 degrees either way, once in 20 s; or the landings alone
          // swayed by arg.sway degrees either way, once in 9 s)
          if (how && a._stage && a._stage.x && Math.abs(t * 4 - Math.round(t * 4)) < 1e-6) {
            if (how === 'sweep') a._stage.opt.az = 20 * Math.sin(2 * Math.PI * 0.05 * t);
            else a._stage.opt.land = arg.sway * Math.sin(2 * Math.PI * t / 9);
            a._stageAt(0, 0.4, 0.5, -1, 0, S.tau, false);
          }
        } });
      };
      var five = async function (how) {
        var per = [], cs = null, lag0 = 0, step = 0;
        for (var k = 0; k < arg.seeds.length; k++) {
          var v = window.__ildSeries(await sc(arg.seeds[k], how), 2000, 8000, 3, 90, 2, 0.25, []);
          per.push({ seed: arg.seeds[k], range: v.range, ac: v.ac, lag: v.lag });
          if (!cs) cs = v.cs.map(function () { return 0; });
          v.cs.forEach(function (c, i) { cs[i] += c / arg.seeds.length; });
          lag0 = v.lag0; step = v.step;
        }
        var best = -1, at = 0;
        cs.forEach(function (c, i) { if (c > best) { best = c; at = lag0 + i * step; } });
        return { per: per, mean: Math.round(best * 100) / 100, lag: at, range: Math.max.apply(null, per.map(function (p) { return p.range; })) };
      };
      return { on: await five(null), sweep: await five('sweep'), sway: await five('sway') };
    }, { seeds: NS_SEEDS, sway: NS_SWAY }, 1800000);
    var nsOk2 = function (v) { return v.range <= 1 && v.mean < 0.3; };
    var nsText = function (v) {
      return v.per.map(function (p) { return 'seed ' + p.seed + ': range ' + p.range + ' dB, peak ' + p.ac + ' at ' + p.lag + ' s'; }).join('; ') +
             '; the mean of the five: peak ' + v.mean + ' at ' + v.lag + ' s';
    };
    report(nsOk2(ss.on), 'NOSELF: a steady glass stands still: its level difference (2..8 kHz, 2 s) moves 1 dB or less over 90 s at each of five seeds, and the five seeds\' autocorrelations, averaged lag by lag (2..30 s), stay under 0.3', nsText(ss.on));
    report(!nsOk2(ss.sweep), 'CONTROL: the glass swept slowly (0.05 Hz, 20 degrees either way) is found out', nsText(ss.sweep));
    report(!nsOk2(ss.sway), 'CONTROL (sabotage): the landings alone swayed by ' + NS_SWAY + ' degrees either way, once in 9 s, are found out (the smallest of 2, 4, 6, 8 and 12 degrees a probe found out, by the mean, not by the range: a sway of the landings of 4 degrees at this period it does not see, mean 0.22)', nsText(ss.sway));

    }
    if (want('drift')) {
    /* ---- DRIFT: the water that moves, by how much, how fast; the bowl's glide; memory ---------- */
    var dm = await job('drift motion', async function () {
      // Each moving layer alone (the others disconnected), rendered on Drift and on Around with the
      // same seed: a 2 s series every 0.25 s of what its motion moves, Drift minus Around (what the
      // water does by itself is in both and drops out). Control: Around minus Around.
      var A = window.HourglassAudio, S = A._stage.STAGE, out = {}, SR = 48000;
      var run = function () { return { running: true, ambient: true }; };
      var only = function (keep) { return function (a) { a._amb.tracks.forEach(function (T, j) { if (!T.of.some(function (k) { return keep.indexOf(k) >= 0; })) a._amb.srcs[j].disconnect(); }); }; };
      var sc = function (id, drift, dur, fix) {
        var done = false;
        return window.__scene({ dur: dur, rate: 0, flow: 0, spatial: true, drift: drift, seed: 7, ambience: id, frame: run,
          each: function (a) { if (!done && a._amb) { done = true; if (fix) fix(a); } } });
      };
      var series = function (o, kind, t1) {
        var x = [], t, bd = function (y, l, h) { return window.__band(y, l, h, SR); };
        if (kind === 'itd') { for (t = 3; t + 2 <= t1 + 1e-9; t += 0.25) x.push(window.__windows(o, t, t + 2, 2, 300, 700).itd[0]); return x; }
        var hl = bd(o.L, 2000, 8000), hr = bd(o.R, 2000, 8000), ml = kind === 'tilt' ? bd(o.L, 300, 1500) : null, mr = kind === 'tilt' ? bd(o.R, 300, 1500) : null;
        for (t = 3; t + 2 <= t1 + 1e-9; t += 0.25) {
          var a = Math.floor(t * SR), b = Math.floor((t + 2) * SR), d = function (y) { return 10 * Math.log10(window.__pw(y, a, b) + 1e-30); };
          x.push(kind === 'tilt' ? (d(hl) - d(ml)) - (d(hr) - d(mr)) : d(hr) - d(hl));
        }
        return x;
      };
      var rng = function (x, y) { var d = x.map(function (v, i) { return v - y[i]; }); return Math.round((Math.max.apply(null, d) - Math.min.apply(null, d)) * 100) / 100; };
      var pair = async function (id, keep, dur, kind) {
        var d = await sc(id, true, dur, keep && only(keep)), a0 = await sc(id, false, dur, keep && only(keep)), a1 = await sc(id, false, dur, keep && only(keep));
        var sd = series(d, kind, dur), s0 = series(a0, kind, dur);
        return { drift: rng(sd, s0), around: rng(series(a1, kind, dur), s0), st: [d.a._amb.set.st, a0.a._amb.set.st], tr: d.a._stage.trace[id] && d.a._stage.trace[id].drift };
      };
      // DRIFT-BROOK: the bubbles' ITD (300..700 Hz), 90 s
      out.brook = await pair('brook', [1], 90, 'itd'); delete out.brook.tr;
      // DRIFT-RAIN: the level difference 2..8 kHz, 60 s
      out.rain = await pair('rain', null, 63, 'ild'); delete out.rain.tr;
      // DRIFT-POOL, DRIFT-TRICKLE: each ear's tilt (2..8 kHz against 300..1500 Hz), left minus right, 70 s; and
      // the swing its path should give: the same layer placed still at the two ends of its path (Around, 20 s each)
      var tilt = async function (id, li) {
        var r = await pair(id, [li], 73, 'tilt'), lo = 1e9, hi = -1e9;
        // (how far the path takes each place from where it stands, the places in the order of the scene)
        r.tr.filter(function (L) { return L.layer === li; })[0].em.forEach(function (e, j) {
          var base = S.scene[id][li].e[j][1];
          e.az.forEach(function (z, k) { if (e.g[k] > 0.01) { var dz = ((z - base) % 360 + 540) % 360 - 180; lo = Math.min(lo, dz); hi = Math.max(hi, dz); } });
        });
        var keepE = S.scene[id][li].e, ends = [];
        for (var dz of [lo, hi]) {
          S.scene[id][li].e = keepE.map(function (e) { return [e[0], e[1] + dz].concat(e.slice(2)); });
          try { var v = series(await sc(id, false, 23, only([li])), 'tilt', 23), m = 0; v.forEach(function (x) { m += x / v.length; }); ends.push(m); } finally { S.scene[id][li].e = keepE; }
        }
        delete r.tr;
        r.path = [Math.round(lo * 10) / 10, Math.round(hi * 10) / 10]; r.swing = Math.round(Math.abs(ends[1] - ends[0]) * 100) / 100;
        return r;
      };
      out.pool = await tilt('waterfall', 1);
      out.trickle = await tilt('drips', 3);
      // DRIFT-OCEAN: the crest alone (S.solo), each of the loop's six waves: its ITD (500..1500 Hz) over
      // the first and the last second of its run, and second by second between; the waves from the loop
      // itself (the test hook's waves), as the engine finds them
      var crest = async function (drift) {
        var o = await window.__scene({ dur: 70, rate: 0, flow: 0, spatial: true, drift: drift, seed: 7, ambience: 'ocean', frame: run, setup: function (a) { if (a._stage) a._stage.solo = 'crest'; } });
        var a = o.a, D = S.drift.ocean[0], j = 0;
        a._amb.tracks.forEach(function (T, k) { if (T.of[0] === 0) j = k; });
        var T = a._amb.tracks[j], wv = A._stage.waves(a._ambBuf.ocean[0], D.hp, 6).waves;
        return wv.map(function (w) {
          var t = a._amb.t0 + ((((w.t - D.lead) - a._amb.at[j]) % T.dur) + T.dur) % T.dur;
          while (t + D.run > 69.5) t -= T.dur;
          if (t < 1) t += T.dur;
          var by = [], k;
          for (k = t; k + 1 <= t + D.run + 1e-9; k += 1) by.push(window.__windows(o, k, k + 1, 1, 500, 1500).itd[0]);
          var first = window.__windows(o, t + 0.25, t + 1.25, 1, 500, 1500).itd[0], last = window.__windows(o, t + D.run - 1.25, t + D.run - 0.25, 1, 500, 1500).itd[0], sg = last - first, mono = true;
          for (k = 1; k < by.length; k++) if ((by[k] - by[k - 1]) * sg < -60) mono = false;
          return { at: Math.round(t * 10) / 10, side: w.side, first: first, last: last, travel: Math.abs(sg), out: Math.abs(last) > Math.abs(first), mono: mono, by: by };
        });
      };
      out.ocean = { drift: await crest(true), around: await crest(false) };
      // DRIFT-BOWL: a strike, its fundamental's ITD 0.6..1.5 s after it and 6..8 s after it
      var bw = async function (drift) {
        var o = await window.__scene({ dur: 10, rate: 0, flow: 0, spatial: true, drift: drift, seed: 5, each: function (a, t) { if (window.__at(t, 0.5)) a.chime(0); } });
        return { early: window.__windows(o, 1.1, 2.0, 0.9, 300, 420).itd[0], late: window.__windows(o, 6.5, 8.5, 2, 300, 420).itd[0], by: window.__windows(o, 1, 9, 1, 300, 420).itd };
      };
      out.bowl = { drift: await bw(true), around: await bw(false) };
      return out;
    }, null, 3600000);
    var dmBrook = function (v) { return v.drift >= 200; }, dmRain = function (v) { return v.drift >= 0.8; }, dmTilt = function (v) { return v.drift >= 0.7 * v.swing && v.swing > 0; };
    report(dmBrook(dm.brook) && dm.brook.st.join() === 'drift,around', 'DRIFT-BROOK: on Drift the brook\'s bubbles are carried down the bank: their ITD (300..700 Hz, 2 s), Drift minus Around, ranges over 200 us or more in 90 s',
           dm.brook.drift + ' us (Around minus Around ' + dm.brook.around + ' us)');
    report(!dmBrook({ drift: dm.brook.around }), 'CONTROL: Around against Around is not', dm.brook.around + ' us');
    report(dmRain(dm.rain), 'DRIFT-RAIN: on Drift the rain breathes from side to side: its level difference (2..8 kHz, 2 s), Drift minus Around, ranges over 0.8 dB or more in 60 s (subtle by design)',
           dm.rain.drift + ' dB (Around minus Around ' + dm.rain.around + ' dB)');
    report(!dmRain({ drift: dm.rain.around }), 'CONTROL: Around against Around is not', dm.rain.around + ' dB');
    [['pool', 'the waterfall\'s pool'], ['trickle', 'the trickle of the drips']].forEach(function (p) {
      var v = dm[p[0]];
      report(dmTilt(v), 'DRIFT-' + p[0].toUpperCase() + ': on Drift ' + p[1] + ' sways: each ear\'s tilt (2..8 kHz against 300..1500 Hz, left minus right, 2 s), Drift minus Around, ranges over 70% or more of what the two ends of its path give, the layer placed still at each (its own level difference barely moves: it lies low)',
             v.drift + ' dB against ' + v.swing + ' dB between ' + v.path.join(' and ') + ' degrees off its place (Around minus Around ' + v.around + ' dB)');
      report(!dmTilt({ drift: v.around, swing: v.swing }), 'CONTROL: Around against Around is not', v.around + ' dB');
    });
    var ocOk = function (w) { return w.filter(function (x) { return x.travel >= 300 && x.out && x.mono; }).length >= 4; };
    var ocText = function (w) { return w.map(function (x) { return x.at + ' s ' + (x.side > 0 ? 'right' : 'left') + ': ' + x.first + ' -> ' + x.last + ' us' + (x.mono ? '' : ' (not one way)'); }).join('; '); };
    report(ocOk(dm.ocean.drift) && dm.ocean.drift.length === 6, 'DRIFT-OCEAN: on Drift each wave\'s crest runs in beside you: the crest alone, in four or more of the six waves of the loop, its ITD (500..1500 Hz) moves outward by 300 us or more from the first second of its run to the last, one way, on its own swell\'s side',
           ocText(dm.ocean.drift));
    report(!ocOk(dm.ocean.around), 'CONTROL: on Around (the crest still) it does not', ocText(dm.ocean.around));
    var bwOk = function (b) { return b.early >= 300 && b.late <= -150; };
    report(bwOk(dm.bowl.drift), 'DRIFT-BOWL: on Drift the bowl\'s ring crosses from right to left: its fundamental\'s ITD 0.6..1.5 s after the strike +300 us or more, 6..8 s after it -150 us or less',
           dm.bowl.drift.early + ' and ' + dm.bowl.drift.late + ' us; by the second ' + dm.bowl.drift.by.join(' ') + ' us');
    report(!bwOk(dm.bowl.around), 'CONTROL: on Around it stays to the right', dm.bowl.around.early + ' and ' + dm.bowl.around.late + ' us; by the second ' + dm.bowl.around.by.join(' ') + ' us');

    var spd = await job('drift speed and memory', async function () {
      // SPEED: from the paths as rendered (S.trace, 20 a second, where the place is heard) and the bowl's glide as
      // scheduled; MEM: what the stage holds at its most, the step changed Around -> Drift -> Around with the water
      // playing (both steps' loops held while they cross). Controls: the paths three times as wide; the bowl's
      // glide three times as fast; the rain's loop on Drift twice as long (k doubled).
      var A = window.HourglassAudio, S = A._stage.STAGE, out = { amb: {} }, run = function () { return { running: true, ambient: true }; };
      var wait = function (a, st) { return new Promise(function (res) { var n = 0; (function look() { if ((a._amb && a._amb.set && a._amb.set.st === st) || ++n > 1500) res(); else setTimeout(look, 20); })(); }); };
      var speeds = function (tr) {
        var r = { steady: 0, crest: 0 };
        (tr || []).forEach(function (L) { L.em.forEach(function (e) { for (var k = 1; k < e.az.length; k++) if (e.g[k] > 0.01 && e.g[k - 1] > 0.01) { var v = Math.abs(e.az[k] - e.az[k - 1]) / 0.05; if (e.crest) r.crest = Math.max(r.crest, v); else r.steady = Math.max(r.steady, v); } }); });
        r.steady = Math.round(r.steady * 100) / 100; r.crest = Math.round(r.crest * 100) / 100;
        return r;
      };
      var one = async function (id, steps) {
        var o = await window.__scene({ dur: steps ? 14 : 3, rate: 0, flow: 0, spatial: true, drift: !steps, seed: 7, ambience: id, frame: run, each: function (a, t) {
          if (!steps) return;
          if (window.__at(t, 2)) { a.setDrift(true); return wait(a, 'drift'); }
          if (window.__at(t, 8)) { a.setDrift(false); return wait(a, 'around'); }
        } });
        var S2 = o.a._stage;
        return { tr: S2.trace[id] && S2.trace[id].drift, peak: S2.memPeak, held: S2.bakeBytes(), st: o.a._amb.set && o.a._amb.set.st, kept: Object.keys(o.a._ambBake[id] || {}).join(',') };
      };
      for (var id of ['brook', 'rain', 'ocean', 'waterfall', 'drips']) {
        var d = await one(id, false), s = await one(id, true);
        out.amb[id] = { speed: speeds(d.tr), peak: [d.peak, s.peak], held: s.held, st: s.st, kept: s.kept };
      }
      // controls
      var amp = function (k) { Object.keys(S.drift).forEach(function (id) { S.drift[id].forEach(function (l) { if (l && l.amp) l.amp = l.amp.map(function (v) { return v * k; }); if (l && l.at) l.at = [l.at[0], l.at[0] + (l.at[1] - l.at[0]) * k]; }); }); };
      amp(3);
      try { out.wide = speeds((await one('rain', false)).tr); out.wideB = speeds((await one('brook', false)).tr); } finally { amp(1 / 3); }
      // the bowl: a strike on Drift, its glide as scheduled (each step's place and when the crossing to it ends)
      var P = S.bowl.path, bowl = async function () {
        var o = await window.__scene({ dur: 2, rate: 0, flow: 0, spatial: true, seed: 5, each: function (a, t) { if (window.__at(t, 0.5)) a.chime(0); } });
        var G = o.a._stage.bowl.glide, mx = 0;
        for (var k = 1; k < G.t.length; k++) mx = Math.max(mx, Math.abs(G.az[k] - G.az[k - 1]) / (G.t[k] - G.t[k - 1]));
        return { max: Math.round(mx * 10) / 10, steps: G.t.length - 1, span: Math.round((G.t[G.t.length - 1] - G.t[0]) * 100) / 100, from: G.az[0], to: G.az[G.az.length - 1] };
      };
      out.bowl = await bowl();
      var g0 = P.glide; P.glide = g0 / 3;
      try { out.bowlFast = await bowl(); } finally { P.glide = g0; }
      var rk = S.drift.rain[0].k; S.drift.rain[0].k = rk * 2;
      try { out.memK = (await one('rain', true)).peak; } finally { S.drift.rain[0].k = rk; }
      return out;
    }, null, 1800000);
    var spOk = function (v) { return v.steady <= 3 && v.crest <= 9; };
    var ambs2 = Object.keys(spd.amb);
    report(ambs2.every(function (id) { return spOk(spd.amb[id].speed); }) && spd.amb.ocean.speed.crest > 0 && spd.bowl.max <= 20 && spd.bowl.from === 55 && spd.bowl.to === -30,
           'SPEED: nothing on Drift moves fast: every moving place of the water at most 3 degrees a second (as rendered, 20 a second), a wave\'s crest at most 9, the bowl\'s glide from +55 to -30 at most 20 (as scheduled, step by step)',
           ambs2.map(function (id) { var v = spd.amb[id].speed; return id + ' ' + v.steady + (v.crest ? ', crest ' + v.crest : ''); }).join('; ') + ' deg/s; the bowl ' + spd.bowl.max + ' deg/s, ' + spd.bowl.from + ' -> ' + spd.bowl.to + ' in ' + spd.bowl.steps + ' steps over ' + spd.bowl.span + ' s');
    report(!spOk(spd.wide) && !spOk(spd.wideB) && spd.bowlFast.max > 20, 'CONTROL: the paths three times as wide, and the bowl\'s glide three times as fast, are found out',
           'rain ' + spd.wide.steady + ', brook ' + spd.wideB.steady + ' deg/s; the bowl ' + spd.bowlFast.max + ' deg/s');
    report(ambs2.every(function (id) { var m = spd.amb[id]; return m.peak[0] <= 16e6 && m.peak[1] <= 16e6 && m.st === 'around' && m.kept === 'around'; }),
           'MEM: on Drift, and with the step changed Around -> Drift -> Around while the water plays (both steps\' loops held while they cross), the stage holds no more than 16 MB for the water at its most, and lets go of the step it left',
           ambs2.map(function (id) { var m = spd.amb[id]; return id + ' ' + (m.peak[0] / 1e6).toFixed(2) + ' / ' + (m.peak[1] / 1e6).toFixed(2) + ' MB (kept ' + m.kept + ')'; }).join('; '));
    report(spd.memK > 16e6, 'CONTROL: the rain\'s loop on Drift twice as long (k doubled) holds more than 16 MB', (spd.memK / 1e6).toFixed(2) + ' MB at most');

    var dcl = await job('drift click', async function () {
      // CLICK: Off -> Around -> Drift -> Around -> Drift -> Off under two steady tones placed in the water (a
      // layer that sways on Drift): no step above 4 kHz louder than -40 dBFS. The bowl's glide: its level above
      // 8 kHz in 20 ms windows (from a second after the strike) no more than on Around + 1 dB. Controls: the
      // crossing between the steps without a crossfade; the glide made by moving the heard panner
      var A = window.HourglassAudio, S = A._stage.STAGE;
      if (!A.AMBIENCES.tone2) A.defineAmbience({ id: 'tone2', name: 'Tone', icon: '<path d="M1 1"/>', layers: [{ seconds: 2, sr: 48000, make: function (sr, seconds, ch) {
        var n = Math.floor(sr * seconds), a = new Float32Array(n), f = ch ? 825 : 550;      // (whole cycles in the loop)
        for (var i = 0; i < n; i++) a[i] = 0.4 * Math.sin(2 * Math.PI * f * i / sr);
        return a;
      } }] });
      S.drift.tone2 = [{ k: 8, kind: 'sway', amp: [45, 0] }];
      var wait = function (a, st) { return new Promise(function (res) { var n = 0; (function look() { if ((a._amb && a._amb.set && a._amb.set.st === st) || ++n > 500) res(); else setTimeout(look, 20); })(); }); };
      var steps = function (a, t) {
        if (window.__at(t, 1)) { a.setDrift(false); return a.setSpatial(true).then(function () { return wait(a, 'around'); }); }
        if (window.__at(t, 4)) { a.setDrift(true); return wait(a, 'drift'); }
        if (window.__at(t, 9)) { a.setDrift(false); return wait(a, 'around'); }
        if (window.__at(t, 13)) { a.setDrift(true); return wait(a, 'drift'); }
        if (window.__at(t, 17)) a.setSpatial(false);
      };
      var sc = function (each) { return window.__scene({ dur: 20, rate: 0, flow: 0, seed: 7, drift: false, ambience: 'tone2', frame: function () { return { running: true, ambient: true }; }, each: each }); };
      var out = {}, xd = S.xd;
      try {
        var ref = await sc(null), sw = await sc(steps);
        S.xd = 0.0001;
        var hard;
        try { hard = await sc(steps); } finally { S.xd = xd; }
        var c = function (o) { return window.__click(o, 4000, 1.5, 19.5); };
        out.tone = { ref: c(ref), sw: c(sw), hard: c(hard), lvl: window.__level(ref, 2, 19) };
      } finally { delete S.drift.tone2; }
      var hf = function (o) {
        var y = window.__band(o.L, 8000, 0, 48000), z = window.__band(o.R, 8000, 0, 48000), W = 960, worst = -200;
        for (var a = Math.floor(1.6 * 48000); a + W <= 9 * 48000; a += W) { var p = 10 * Math.log10(0.5 * (window.__pw(y, a, a + W) + window.__pw(z, a, a + W)) + 1e-30); if (p > worst) worst = p; }
        return Math.round(worst * 100) / 100;
      };
      // (control: the glide as one panner moved while it is heard, 20 steps a second, the way the hand-over avoids)
      var moved = function (a, t) {
        if (!window.__at(t, 0.6)) return;
        var B = a._stage.bowl, p = B.pans[B.act], c = a.ctx.currentTime;
        B.gs.forEach(function (g, i) { g.gain.cancelScheduledValues(c); g.gain.setValueAtTime(i === B.act ? 1 : 0, c); });
        for (var k = 0; k <= 140; k++) {
          var r = (55 - 85 * (1 - Math.cos(Math.PI * k / 140)) / 2) * Math.PI / 180, e = -15 * Math.PI / 180;
          p.positionX.setValueAtTime(Math.sin(r) * Math.cos(e), c + 1 + k * 0.05); p.positionZ.setValueAtTime(-Math.cos(r) * Math.cos(e), c + 1 + k * 0.05);
        }
      };
      var bw = async function (drift, also) {
        return hf(await window.__scene({ dur: 10, rate: 0, flow: 0, spatial: true, drift: drift, seed: 5, each: function (a, t) { if (window.__at(t, 0.5)) a.chime(0); if (also) also(a, t); } }));
      };
      out.bowl = { drift: await bw(true), around: await bw(false), moved: await bw(true, moved) };
      return out;
    }, null, 1800000);
    report(dcl.tone.sw <= -40, 'CLICK: the stage stepped Off -> Around -> Drift -> Around -> Drift -> Off under two steady tones in the water (a layer that sways on Drift) makes no step above 4 kHz louder than -40 dBFS',
           'peak above 4 kHz ' + dcl.tone.sw + ' dBFS (the tones ' + dcl.tone.lvl + ' dBFS, untouched ' + dcl.tone.ref + ' dBFS)');
    report(dcl.tone.hard > -40, 'CONTROL: crossed between the steps without a crossfade, it clicks', 'peak above 4 kHz ' + dcl.tone.hard + ' dBFS');
    report(dcl.bowl.drift <= dcl.bowl.around + 1, 'CLICK: the bowl\'s glide on Drift adds nothing above 8 kHz: its loudest 20 ms there no more than on Around + 1 dB',
           dcl.bowl.drift + ' dB against ' + dcl.bowl.around + ' dB');
    report(dcl.bowl.moved > dcl.bowl.around + 1, 'CONTROL: the glide made by moving the one panner while it is heard is found out', dcl.bowl.moved + ' dB');
    }
    if (want('soak')) {
    /* ---- SOAK: ten minutes on Drift, a bowl every 20 s ---------------------------------------- */
    var soak = await job('drift soak', async function () {
      // 600 s on Drift: the brook (Around from 100 s to 160 s, Drift again after), then the rain from 300 s,
      // a bowl every 20 s (at 10.5 s into each 20: three to a minute), struck again 1.5 s later (into its glide).
      // Each minute: how long it took to render, its level; what is connected after each crossing has
      // settled (but the bowl's own voices: each strike's oscillators and gains stay connected to it, as
      // they always have, Off as well, and are let go with it); the steps each of the bowl's panners holds
      // after each strike (those still to come: what a strike leaves behind of the one before it).
      // Controls (shorter): the old loops of a crossing between the steps never let go (a node leak per
      // swap); the water's level creeping up 0.2 dB a minute; strikes without the clear (230950).
      var A = window.HourglassAudio, run = function () { return { running: true, ambient: true }; };
      var wait = function (a, ok) { return new Promise(function (res) { var n = 0; (function look() { if (ok(a) || ++n > 1500) res(); else setTimeout(look, 20); })(); }); };
      var ev = new WeakMap(), AP = AudioParam.prototype, orig = { s: AP.setValueAtTime, l: AP.linearRampToValueAtTime, c: AP.cancelScheduledValues };
      var noClear = false, bellNodes = [], bell = A.prototype._bell, MAKE = ['createGain', 'createOscillator', 'createStereoPanner'];
      A.prototype._bell = function () {
        var c = this.ctx;
        MAKE.forEach(function (m) { var f = c[m]; c[m] = function () { var x = f.apply(c, arguments); bellNodes.push(x); return x; }; });
        try { return bell.apply(this, arguments); } finally { MAKE.forEach(function (m) { delete c[m]; }); }
      };
      var conns = function (a) {
        var skip = {}, n = 0;
        bellNodes.forEach(function (x) { skip[window.__idOf(x)] = 1; });
        window.__edgeList().forEach(function (e) { if (!skip[e.split('>')[0]]) n++; });
        return n;
      };
      AP.setValueAtTime = function (v, t) { var e = ev.get(this); if (e) e.push(t); return orig.s.apply(this, arguments); };
      AP.linearRampToValueAtTime = function (v, t) { var e = ev.get(this); if (e) e.push(t); return orig.l.apply(this, arguments); };
      AP.cancelScheduledValues = function (t) { var e = ev.get(this); if (e && !noClear) ev.set(this, e.filter(function (x) { return x < t; })); if (noClear && e) return this; return orig.c.apply(this, arguments); };
      var watch = function (a) {
        var B = a._stage && a._stage.bowl;
        if (!B) return;
        (B.pans || [B.pan]).forEach(function (p) { [p.positionX, p.positionY, p.positionZ].forEach(function (q) { if (!ev.get(q)) ev.set(q, []); }); });
      };
      var held = function (a) {
        var B = a._stage.bowl, m = 0, now = a.ctx.currentTime;
        (B.pans || [B.pan]).forEach(function (p) { [p.positionX, p.positionY, p.positionZ].forEach(function (q) { m = Math.max(m, (ev.get(q) || []).filter(function (x) { return x >= now; }).length); }); });
        return m;
      };
      var sc = function (dur, o) {
        var T = [], lv = [], E = {}, H = [], bad = null;
        return window.__scene(Object.assign({ dur: dur, rate: 0, flow: 0, spatial: true, seed: 7, ambience: 'brook', track: true, frame: run, setup: watch, each: function (a, t) {
          if (Math.abs(t / 60 - Math.round(t / 60)) < 0.5 / 3600) T.push(performance.now());
          if (window.__at(t % 20, 10.5) || window.__at(t % 20, 12)) { watch(a); a.chime(0); watch(a); H.push(held(a)); }
          [85, 225, 405, 585].forEach(function (x) { if (window.__at(t, x)) E[x] = conns(a); });
          if (o.creep && window.__at(t, 1)) { a.ambBus.gain.setValueAtTime(a.ambBus.gain.value, a.ctx.currentTime); a.ambBus.gain.linearRampToValueAtTime(a.ambBus.gain.value * Math.pow(10, 0.2 * dur / 60 / 20), dur); }
          if (window.__at(t, 100)) { a.setDrift(false); return wait(a, function (b) { return b._amb.set && b._amb.set.st === 'around'; }); }
          if (window.__at(t, 160)) { a.setDrift(true); return wait(a, function (b) { return b._amb.set && b._amb.set.st === 'drift'; }); }
          if (window.__at(t, 300)) { a._makeAmbience('rain', 1); a.setAmbience('rain'); return wait(a, function (b) { return b._amb && b._amb.id === 'rain' && b._amb.set && b._amb.set.st === 'drift'; }); }
        } }, o.scene || {})).then(function (r) {
          var mins = [];
          T.push(performance.now());
          for (var k = 0; k + 1 < T.length; k++) mins.push({ ms: Math.round(T[k + 1] - T[k]), db: window.__level(r, k * 60 + (k ? 0 : 3), (k + 1) * 60) });
          return { mins: mins, edges: E, held: H };
        });
      };
      try {
        var out = { main: await sc(600, {}) };
        // controls
        var cross = A.prototype._ambCross;
        A.prototype._ambCross = function (old, set, pos, bufs, t, d) { var keep = this._stageLater; this._stageLater = function () {}; try { return cross.apply(this, arguments); } finally { this._stageLater = keep; } };
        try { out.leak = (await sc(240, {})).edges; } finally { A.prototype._ambCross = cross; }
        out.creep = (await sc(300, { creep: true })).mins.map(function (m) { return m.db; });
        noClear = true;
        try { out.noClear = (await sc(70, {})).held; } finally { noClear = false; }
        return out;
      } finally { AP.setValueAtTime = orig.s; AP.linearRampToValueAtTime = orig.l; AP.cancelScheduledValues = orig.c; A.prototype._bell = bell; }
    }, null, 7200000);
    var mm = soak.main.mins, r1 = function (v) { return Math.round(v * 100) / 100; };
    // (the minutes that render a crossing or a bake wait on it, and are left out of the timing: the 2nd, 3rd and 6th)
    var tBrook = r1(mm[4].ms / mm[0].ms), tRain = r1(mm[9].ms / mm[6].ms);
    var lvOk = function (m) { var b = m.slice(0, 5), r = m.slice(5); var w = function (x) { return x.every(function (v) { return Math.abs(v - x[0]) <= 0.5; }); }; return w(b) && (r.length < 2 || w(r.slice(1))); };
    var edOk = function (E) { return E[225] === E[85] && (E[585] === undefined || E[585] === E[405]); };
    var hOne = soak.main.held[0], hOk = function (h) { return h.every(function (v) { return v <= hOne + 1; }); };
    report(mm.length === 10 && tBrook <= 1.15 && tRain <= 1.15 && lvOk(mm.map(function (m) { return m.db; })) && edOk(soak.main.edges) && hOk(soak.main.held),
           'SOAK: ten minutes on Drift (the brook, a turn through Around, then the rain; a bowl every 20 s, struck again 1.5 s later) wear nothing down: the last minute of each water renders in no more than 1.15 times its first clean minute; each minute\'s level within 0.5 dB of the first of the same water; what is connected the same after each crossing; the bowl\'s panners never hold more steps to come than one strike gives (struck again into its glide as well)',
           'render ' + mm.map(function (m) { return m.ms; }).join(' ') + ' ms by the minute (brook ' + tBrook + ', rain ' + tRain + '); level ' + mm.map(function (m) { return m.db; }).join(' ') + ' dBFS; connections ' + JSON.stringify(soak.main.edges) + '; steps held after each strike at most ' + Math.max.apply(null, soak.main.held) + ' (one strike ' + hOne + ')');
    report(!edOk(soak.leak), 'CONTROL: a crossing between the steps that never lets go of the old loops is found out', 'connections ' + JSON.stringify(soak.leak));
    report(!lvOk(soak.creep), 'CONTROL: the water creeping up 0.2 dB a minute is found out', 'level ' + soak.creep.join(' ') + ' dBFS');
    report(!hOk(soak.noClear), 'CONTROL: strikes that do not clear the bowl\'s steps first are found out', 'steps held after each strike ' + soak.noClear.join(' '));
    }
    if (want('start')) {
    /* ---- START: the sound's coming in at a start (an engine with begin()), with the stage on --- */
    var hasBegin = await page.evaluate(function () { return typeof window.HourglassAudio.prototype.begin === 'function'; });
    if (!hasBegin) report(null, 'START: this engine has no begin() (the sound coming in gently at a start): nothing to hold here until it has one');
    else {
      var stt = await job('start', async function () {
        var L = window.__level, r = function (v) { return Math.round(v * 100) / 100; };
        var W = [[3.2, 4], [5.5, 6.5], [8, 9], [11.5, 12.5]], S = [[0.3, 0.7], [0.8, 1.2], [1.4, 1.8], [2.5, 3.5]];
        var at = function (o, wins) { return wins.map(function (w) { return L(o, w[0], w[1]); }); };
        var began = function (a) { a.begin(600, false); };
        var water = function (sp, o) {
          return window.__scene(Object.assign({ dur: 13, rate: 0, flow: 0, spatial: sp, seed: 7, ambience: 'brook', setup: began, frame: function () { return { running: true, ambient: true }; } }, o));
        };
        var sand = function (sp, o) {
          return window.__scene(Object.assign({ dur: 4, rate: 60, spatial: sp, seed: 9, setup: began, frame: function () { return { bottom: 2400, running: true, ambient: true }; } }, o));
        };
        var fine = function (o) { var x = []; for (var t = 4.5; t < 6.49; t += 0.25) x.push(L(o, t, t + 0.25)); return x; };
        var w0 = await water(false), w1 = await water(true);
        var wt = await water(false, { each: function (a, t) { if (window.__at(t, 5)) return window.__on(a); } });
        var wc = await water(true, { tweak: function (a) { a._amb.g.disconnect(); a._amb.g.connect(a.comp); } });      // control: the placed water round its bus, and its rise
        var s0 = await sand(false), s1 = await sand(true);
        var st = await sand(false, { each: function (a, t) { if (window.__at(t, 0.8)) return window.__on(a); } });
        var sc = await sand(true, { setup: function (a) { a.begin(600, false); a._sandIn = null; } });                   // control: the sand with no rise
        var d = function (x, y) { return x.map(function (v, i) { return r(v - y[i]); }); };
        return { water: { off: at(w0, W), on: d(at(w1, W), at(w0, W)), thrown: d(at(wt, W), at(w0, W)), fine: d(fine(wt), fine(w0)), control: d(at(wc, W), at(w0, W)) },
                 sand: { off: at(s0, S), on: d(at(s1, S), at(s0, S)), thrown: d(at(st, S), at(s0, S)), control: d(at(sc, S), at(s0, S)) } };
      });
      var within = function (x, lim, from) { return x.slice(from || 0).every(function (v) { return Math.abs(v) <= lim; }); };
      report(stt.water.off[0] < stt.water.off[3] - 20 && within(stt.water.on, 1) && within(stt.water.thrown, 1, 1) && within(stt.water.fine, 1.5),
             'START: the water\'s rise after a start is the same with the stage on (within 1 dB at four moments of it), and the switch thrown in the middle of the rise does not jump it (within 1.5 dB by the quarter second round the crossing, within 1 dB after)',
             'the brook without the stage ' + stt.water.off.join(', ') + ' dBFS at 3.6, 6, 8.5 and 12 s; with it ' + stt.water.on.join(', ') + ' dB; switched on at 5 s ' + stt.water.thrown.join(', ') + ' dB, by the quarter second from 4.5 s ' + stt.water.fine.join(' '));
      report(!within(stt.water.control, 1), 'CONTROL: placed water that goes round its bus has no rise', stt.water.control.join(', ') + ' dB');
      report(stt.sand.off[0] < stt.sand.off[3] - 3 && within(stt.sand.on, 1.5) && within(stt.sand.thrown, 1.5, 2),
             'START: the sand\'s rise is the same with the stage on (within 1.5 dB at four moments of it), also with the switch thrown in the middle of it',
             'the sand without the stage ' + stt.sand.off.join(', ') + ' dBFS at 0.5, 1, 1.6 and 3 s; with it ' + stt.sand.on.join(', ') + ' dB; switched on at 0.8 s ' + stt.sand.thrown.join(', ') + ' dB');
      report(!within(stt.sand.control, 1.5), 'CONTROL: a start with no rise for the sand is found out', stt.sand.control.join(', ') + ' dB');
    }

    }
    if (want('cost')) {
    /* ---- COST: a running glass with the stage on, against the same render without it -------- */
    var cost = await job('cost', async function (ROUNDS) {
      var A = window.HourglassAudio, W = A._stage.STAGE.water;
      var run = function (sp, amb, o) {
        return window.__scene(Object.assign({ dur: 10, rate: 60, spatial: sp, seed: 9, ambience: amb, frame: function () { return { bottom: 2400, slides: 3000, ambient: !!amb }; } }, o)).then(function (r) { return r.ms; });
      };
      var med = function (x) { return x.slice().sort(function (a, b) { return a - b; })[x.length >> 1]; };
      // control: the levers taken out again: the water as it was made, live through four speakers of its own (behind: later,
      // darker, turned), and the bowl's place never leaving the mix
      var undo = function (a) {
        var ctx = a.ctx, sp = ctx.createChannelSplitter(2);
        a._ambSwap(false, ctx.currentTime, 0.01);
        a.ambEnd.disconnect(a.comp); a.ambEnd.connect(sp);
        [[W.front[0], 0, 0], [W.front[1], 1, 0], [W.rear[0], 0, 1], [W.rear[1], 1, 1]].forEach(function (d) {
          var p = ctx.createPanner(), r = d[0][0] * Math.PI / 180, at = sp;
          p.panningModel = 'HRTF'; p.rolloffFactor = 0; p.channelCount = 1; p.channelCountMode = 'explicit';
          p.positionX.value = Math.sin(r); p.positionZ.value = -Math.cos(r);
          if (d[2]) {
            var dl = ctx.createDelay(0.1), g = ctx.createGain();
            dl.delayTime.value = W.late[d[1]]; g.gain.value = W.back;
            sp.connect(dl, d[1]); at = dl;
            [['lowpass', W.dark]].concat(W.turn[d[1]].map(function (f) { return ['allpass', f]; })).forEach(function (f) { var b = ctx.createBiquadFilter(); b.type = f[0]; b.frequency.value = f[1]; b.Q.value = 0.7; at.connect(b); at = b; });
            at.connect(g); g.connect(p);
          } else sp.connect(p, d[1]);
          p.connect(a.comp);
        });
        a._stageBowl(1e9);
      };
      // Nine rounds, each: the glass without and with the stage, the same with a brook, and the brook with the levers out,
      // the order moved on by one each round and turned round every other round (so each render takes every place in a
      // round). Each time is taken against its own round's render without the stage (what else the machine does then
      // falls on both), and the median of the nine is the figure. Every round's times and ratios are printed.
      var jobs = [['off', false, null], ['on', true, null], ['offB', false, 'brook'], ['onB', true, 'brook'], ['undone', true, 'brook', { tweak: undo }]];
      var t = { off: [], on: [], offB: [], onB: [], undone: [] }, q = { glass: [], water: [], undone: [] }, rounds = [];
      await run(true, 'brook');
      for (var i = 0; i < ROUNDS; i++) {
        var order = jobs.slice(i % jobs.length).concat(jobs.slice(0, i % jobs.length)), row = {};
        if (i % 2) order.reverse();
        for (var k = 0; k < order.length; k++) row[order[k][0]] = await run(order[k][1], order[k][2], order[k][3]);
        for (var key in t) t[key].push(Math.round(row[key]));
        q.glass.push(row.on / row.off); q.water.push(row.onB / row.offB); q.undone.push(row.undone / row.offB);
        rounds.push('round ' + (i + 1) + ' (' + order.map(function (o) { return o[0]; }).join(', ') + '): the glass ' + Math.round(row.off) + ' / ' + Math.round(row.on) + ' ms, ' +
                    (row.on / row.off).toFixed(3) + '; with a brook ' + Math.round(row.offB) + ' / ' + Math.round(row.onB) + ' ms, ' + (row.onB / row.offB).toFixed(3) +
                    '; levers out ' + Math.round(row.undone) + ' ms, ' + (row.undone / row.offB).toFixed(3));
      }
      var one = function (off, on, ratios) { return { off: med(t[off]), on: med(t[on]), ratio: Math.round(100 * med(ratios)) / 100, all: t[off].join(' ') + ' / ' + t[on].join(' ') }; };
      return { glass: one('off', 'on', q.glass), water: one('offB', 'onB', q.water), undone: one('offB', 'undone', q.undone), rounds: rounds };
    }, COST_ROUNDS, 600000);
    var cl = function (c) { return c.off + ' ms without, ' + c.on + ' ms with: ' + c.ratio + ' times (' + c.all + ')'; };
    cost.rounds.forEach(function (l) { console.log('INFO COST ' + l); });
    report(cost.glass.ratio <= 1.4 && cost.water.ratio <= 1.4, 'COST: 10 s of a running glass (60 grains a second) render with the stage on in at most 1.4 times the time without it, alone and with a brook (nine rounds taken in turn, each against its own round: the median)',
           'the glass: ' + cl(cost.glass) + '; with a brook: ' + cl(cost.water));
    report(cost.undone.ratio > cost.water.ratio + 0.04, 'CONTROL: the water played live through four speakers of its own, and the bowl\'s place never leaving the mix, costs more', cl(cost.undone));

    }
    if (PRINT) lines.forEach(function (l) { console.log('INFO ' + l); });
    if (PRINT && Object.keys(cal).length) console.log('CAL ' + JSON.stringify({ res: cal }));
    report(null, 'renders ' + renders + ', of which hung ' + hangs);
  } catch (e) {
    report(false, 'the suite ran', String(e && e.stack || e).split('\n').slice(0, 4).join(' '));
  } finally {
    await Promise.race([browser.close(), new Promise(function (r) { setTimeout(r, 10000); })]);
    server.close();
  }
  console.log('\n' + (cases - failures) + '/' + cases + ' passed' + (hangs ? ', ' + hangs + ' render(s) hung and were done again' : ''));
  process.exit(failures ? 1 : 0);
}
main();
