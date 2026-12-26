/*!
 * Hourglass — app.js
 * ---------------------------------------------------------------------------
 * Conducts the physics, renderer, audio engine and motion sensors; owns the
 * wall-clock timer, the glass as a body you can move, turn and spin, the
 * controls, the Zen HUD, settings, real motion, wake-lock and PWA
 * registration; and, in the store app, the page's half of the bridge to its
 * native shell.
 * License: GPL-3.0-or-later.
 * ---------------------------------------------------------------------------
 */
(function () {
  'use strict';

  /* ======================================================================
   *  Pre-flight
   *
   *  The page's files come from one release (sw.js: an installed copy is a
   *  snapshot). Should one be missing from the copy all the same, an
   *  offline launch gets an error for it and its engine is not there: then
   *  nothing is built, the page says so, and the next launch with a
   *  connection fills the copy again. With a connection it says to open it
   *  again in a moment: an older copy with a hole, filled from a server
   *  that has moved on, runs this script beside its own page, and the new
   *  release is installing meanwhile.
   *
   *  In the store app (bundled(), The bridge) the files come with the app
   *  and no update is on its way: there the page says that it could not
   *  start. The native mode object is therefore read first of all.
   * ==================================================================== */
  var nativeSeen = readNative();     // the native mode object, checked, or null (The bridge)
  var missing = missingParts();
  if (missing.length) { updating(missing); return; }

  /** The engines and the settings store this script needs from the other scripts, by name: [] when all are there. */
  function missingParts() {
    var w = window, P0 = w.HourglassPhysics || {}, out = [];
    ['Sim', 'Renderer', 'Spill'].forEach(function (k) {
      if (typeof P0[k] !== 'function') out.push('HourglassPhysics.' + k);
    });
    if (!P0.AWARENESS) out.push('HourglassPhysics.AWARENESS');       // (sands from before the awareness themes and their sands)
    // the renderer's parts that came after it (an older renderer has the name, not these: 1.18.0's
    // met this script's first call to setSandLight, threw, and the page's last lines said it was updating)
    if (typeof P0.Renderer === 'function') ['setPaper', '_paperMix', '_prepareLooks', 'setSandLight', 'prepareSun'].forEach(function (k) {
      if (typeof P0.Renderer.prototype[k] !== 'function') out.push('HourglassPhysics.Renderer.' + k);
    });
    if (typeof w.HourglassAudio !== 'function') out.push('HourglassAudio');
    if (typeof w.HourglassMotion !== 'function') out.push('HourglassMotion');
    // (version 4: the store that knows 'hintMatch' and has turned Daytime into Match phone. One from before it comes
    // with a page from before it, which has not this script's elements)
    if (!w.HourglassSettings || typeof w.HourglassSettings.load !== 'function' || !(w.HourglassSettings.VERSION >= 4)) out.push('HourglassSettings');
    return out;
  }
  /**
   * Say that the app is updating, over the whole page (it touches nothing of the page's own); in
   * the store app, that it could not start.
   */
  function updating(what) {
    try {
      var note = document.createElement('p');
      note.id = 'updating';
      note.setAttribute('role', 'alert');
      // The store app's words. SUPPORT ADDRESS: once there is one it goes at the end of them, here
      // and in index.html's last lines, which say the same when this script is not there
      // (check-shell holds the two to the same words).
      var NOT_STARTED = 'Hourglass could not start. Close it and open it again.';
      // (online, the new release is on its way in: an older copy, with a hole, that met this release's app.js)
      note.textContent = bundled() ? NOT_STARTED :
        navigator.onLine ? 'Hourglass is updating. Open it again in a moment.' : 'Hourglass is updating. Open it again with a connection.';
      // (in the look the page opened with: index.html puts the light one on it before the first paint)
      var light = document.documentElement && document.documentElement.getAttribute('data-look') === 'light';
      note.style.cssText = 'position:fixed;top:0;right:0;bottom:0;left:0;z-index:2147483647;margin:0;padding:24px;' +
        'display:flex;align-items:center;justify-content:center;text-align:center;' + (light ? 'background:#f3f0ea;color:#2a2723;' : 'background:#0b0c0e;color:#d8d2c8;') +
        'font:16px/1.5 -apple-system,system-ui,sans-serif';
      (document.body || document.documentElement).appendChild(note);
    } catch (e) { /* nothing more to do */ }
    try { console.warn('Hourglass: not started; missing ' + what.join(', ')); } catch (e) {}
  }

  var P = window.HourglassPhysics;
  var $ = function (id) { return document.getElementById(id); };

  /* ======================================================================
   *  Elements
   * ==================================================================== */
  var app = $('app'), stage = $('stage'), assembly = $('assembly');
  var rotor = $('rotor'), shadow = $('shadow'), lightCanvas = $('c-light'), zoom = $('zoom');
  var spillCanvas = $('c-spill');
  var hudTop = $('hud-top'), hudBottom = $('hud-bottom');
  var tMain = $('t-main'), tFrac = $('t-frac'), statusEl = $('status');
  var btnPlay = $('btn-play'), btnFlip = $('btn-flip'), btnSand = $('btn-sand');
  var btnReset = $('btn-reset'), btnSettings = $('btn-settings');
  var btnMute = $('btn-mute'), btnTheme = $('btn-theme'), themeName = $('theme-name');
  var durations = $('durations'), pillCustom = $('pill-custom'), customLabel = $('custom-label'), pillPatterns = $('pill-patterns');
  var scrim = $('scrim'), sheetSettings = $('sheet-settings'), sheetCustom = $('sheet-custom');
  var sheetAbout = $('sheet-about'), aboutOpen = $('about-open');
  var sheetEngine = $('sheet-engine');
  var sheetHow = $('sheet-how'), howOpen = $('how-open');
  var tipEl = $('tip');
  var toastEl = $('toast'), veil = $('veil'), btnZen = $('btn-zen'), optTilt = $('opt-tilt');

  /* ======================================================================
   *  Settings (persisted)
   *
   *  The settings store (app/settings.js) has a record for every saved key
   *  and loads them: the saved values, the version step, the checks and the
   *  repairs. This script reads and writes `settings`, and calls save()
   *  after a change.
   * ==================================================================== */
  var Store = window.HourglassSettings;
  // (localStorage is reached inside the store's own try: where storage is blocked, reaching it throws)
  var settings = Store.load(function () { return localStorage; }, location.search, { themes: P.THEMES, sands: P.SANDS, finishes: P.FINISHES, finishOf: P.finishOf, shapes: P.SHAPES, awareness: P.AWARENESS });
  // "./?t=300" (seconds) preselects a duration — used by the app shortcuts (a saved session gives way to it)
  var qt = Store.preset(location.search);
  // Applied once: ?t= then leaves the address, every other item of the query kept. A reload (the
  // app's own for a shape or a grain, or the browser's) is then a plain launch, which
  // picks the running glass up and keeps the duration chosen since (the boot's saves hold it).
  if (qt) try { history.replaceState(history.state, '', location.pathname + Store.unpreset(location.search) + location.hash); } catch (e) {}
  function save() { return Store.save(settings); }   // (true when it was written)

  /* ======================================================================
   *  The bridge
   *
   *  In the store app the page runs inside a native shell, and a few things
   *  cross between the two: when the glass will end, the haptics, the look,
   *  the settings, the app's going and coming. docs/design/bridge.md is the
   *  contract, every message and every field; this is the page's half of it.
   *
   *   - Shell to page, before any script of the page runs: the native mode
   *     object, window.HourglassNative. nativeMode() gives it checked, or
   *     null: in a browser, and for an object with anything wrong in it.
   *   - Page to shell: messages through the one handler,
   *     window.webkit.messageHandlers.hourglass (shellPort). That handler is
   *     the one test all of this stands behind: without it shellPort is
   *     null, nothing here runs and nothing is added to the page.
   *   - Shell to page, while it runs: the functions of window.Hourglass.shell
   *     (at the foot of this file).
   *
   *  The page never waits for the shell and never needs an answer: a shell
   *  that is gone, or a message it will not take, leaves the glass as the
   *  web app has it.
   * ==================================================================== */
  var CONTRACT = 1;                  // the contract's version this page speaks: `v` in every message
  /**
   * The native mode object as the shell gave it, checked: { contract, platform, version, build, osBuild, settings }, or null.
   * (Read once, as this file's first line: the pre-flight's note asks bundled() before this section is reached.)
   */
  function nativeMode() { return nativeSeen; }
  /**
   * Whether the page is the store app's, its files in the app's bundle: the native mode object is
   * there and sound. What the page says or does differently there asks this, and nothing else
   * decides it: the version line (no worker to ask), the note of a page that could not start, the
   * worker (none is registered), and in the sand engine's view the words for engine files that do
   * not match (no update is on its way), the report's native build, and "Try again" (the bundle
   * answers a reload with no connection).
   */
  function bundled() { return nativeMode() !== null; }
  /**
   * window.HourglassNative, read once and trusted in nothing: each field of its type and its
   * form, or the whole object counts as not there (null: the page is the web app). `osBuild` and
   * `settings` may be left out (null here); a field the contract does not name is not read.
   */
  function readNative() {
    try {
      var o = window.HourglassNative, plain = Object.prototype.toString, out;
      if (plain.call(o) !== '[object Object]') return null;
      out = { contract: o.contract, platform: o.platform, version: o.version, build: o.build,
              osBuild: o.osBuild === undefined ? null : o.osBuild, settings: o.settings === undefined ? null : o.settings };
      if (typeof out.contract !== 'number' || out.contract !== Math.floor(out.contract) || out.contract < 1 || out.contract > 9999) return null;
      if (typeof out.platform !== 'string' || !/^[a-z][a-z0-9]{1,15}$/.test(out.platform)) return null;
      if (typeof out.version !== 'string' || !/^\d{1,4}(\.\d{1,4}){0,2}$/.test(out.version)) return null;
      if (typeof out.build !== 'string' || !/^\d{1,9}(\.\d{1,9}){0,2}$/.test(out.build)) return null;
      if (out.osBuild !== null && (typeof out.osBuild !== 'string' || !/^[0-9A-Za-z]{1,16}$/.test(out.osBuild))) return null;
      // the settings the shell kept: the text of a settings message, as it was (JSON of one plain object)
      if (out.settings !== null && (typeof out.settings !== 'string' || out.settings.length > 100000 ||
          plain.call(JSON.parse(out.settings)) !== '[object Object]')) return null;
      return Object.freeze(out);
    } catch (e) { return null; }
  }

  var shellPort = null;              // the shell's message handler, or null: the page is in a browser
  try {
    shellPort = window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.hourglass;
    if (!shellPort || typeof shellPort.postMessage !== 'function') shellPort = null;
  } catch (e) { shellPort = null; }

  /** A message to the shell. Never throws: a shell that has gone, or will not take a value, stops nothing here. */
  function tell(type, msg) {
    msg.type = type; msg.v = CONTRACT;
    try { shellPort.postMessage(msg); } catch (e) { /* (nothing to do: the page runs on as the web app does) */ }
  }

  /*
   * The session: what the glass is doing and when it will end, as wall-clock times (ms since
   * 1970, Date.now()'s). It is told from saveSession(), where every change of state ends, and
   * from tickClock(), which sees an end that moves with no change of state: a turn, a glass on
   * its side or a new glass being made stops the clock (`held`), and sand poured in adds to it.
   * A change of state, of a sequence's phase or of the glass itself is told at once. One of the
   * hold, or of the times alone (by more than TELL_SLACK), at most once in TELL_EVERY: the next
   * tick tells what was held back, and a page that goes away tells it first (shellFlush). A
   * glass that runs undisturbed tells nothing between its start and its end.
   *
   * The end of a running glass is T.lastTick + T.rem: tickClock() takes from T.rem what it adds
   * to T.lastTick, so the sum stands however long ago the last tick was, and moves only when the
   * end does. A sequence's later phases follow from it, the turn after each rest counted at its
   * length (seqAt does the same for a sequence nobody watches).
   */
  var TELL_SLACK = 250;              // ms: an end, or a time left, that has moved less than this is told as the same
  var TELL_EVERY = 1000;             // ms: the least between two tellings of what only moves (the session's times, the settings)
  var said = { state: '', held: false, phase: -1, gap: false, dur: 0, rest: 0, rounds: 0, long: 0, time: 0, at: -1e9 };
  /**
   * A running glass whose clock stands now: a new glass being made (the sweep, and the cross-fade
   * that Reduce Motion or a hidden page has in its place: until it is made no end is known), a
   * turn under way, the glass on its side (tickClock).
   */
  function clockHeld() { return !!sweep || resetting || (!seq.gap && clockStands()); }
  /**
   * A new glass is being made and the old one still stands (the sweep's first half, the
   * cross-fade; or the one just poured, when another length was chosen meanwhile): the length set
   * is the new glass's already, the clock's time left still the old one's. The session then says
   * the new glass's whole run (sessionWhole), never a mix of the two.
   */
  function glassComing() { return resetting && !(sweep && sweep.phase === 2 && !sweep.redo); }
  /** ms the glass that is set has to run from its start: its length; a sequence's phases, the turn after each rest but the last counted. */
  function sessionWhole() {
    var last = 2 * seq.rounds - 1, t = T.durationMs, i;
    if (!seq.rest) return t;
    for (i = 1; i <= last; i++) t += phaseMs(i) + (i & 1 ? 0 : SEQ_SETTLE + SEQ_TURN);
    return t;
  }
  /**
   * ms from the last tick to the end of the glass (a sequence: of its last phase), for a glass
   * that runs or is paused. Into `list`, when given, each phase of a sequence still to end, as
   * pairs: its number, then ms from the last tick to its end.
   */
  function sessionLeft(list) {
    var last = 2 * seq.rounds - 1, i = seq.phase, turn = SEQ_SETTLE + SEQ_TURN, t;
    if (!seq.rest || i > last) return Math.max(0, T.rem);          // (a plain glass; a sequence that ended and was given sand)
    if (seq.gap) {
      // between a rest and the next work the glass turns itself over (paused there, the turn starts over)
      t = T.state === 'running' ? Math.max(0, seq.gap + turn - T.lastTick) : turn;
      i++; t += phaseMs(i);
    } else t = Math.max(0, T.rem);
    for (;;) {
      if (list) list.push(i, t);
      if (i >= last) return t;
      if (i & 1) t += turn;                                        // (a turn follows each rest but the last)
      i++; t += phaseMs(i);
    }
  }
  /** The session told to the shell, if it has changed (above). `away`: the page is going, so what was held back is told now. */
  function tellSession(away) {
    var state = T.state, held = state === 'running' && clockHeld(), going = state === 'running' && !held;
    var left = state === 'running' || state === 'paused' ? (glassComing() ? sessionWhole() : sessionLeft(null)) : 0, time = going ? T.lastTick + left : left;
    var s = said, t = performance.now();
    if (state === s.state && seq.phase === s.phase && !!seq.gap === s.gap && T.durationMs === s.dur &&
        seq.rest === s.rest && seq.rounds === s.rounds && seq.long === s.long) {
      if (held === s.held && Math.abs(time - s.time) <= TELL_SLACK) return;
      if (!away && t - s.at < TELL_EVERY) return;
    }
    s.state = state; s.held = held; s.phase = seq.phase; s.gap = !!seq.gap; s.dur = T.durationMs;
    s.rest = seq.rest; s.rounds = seq.rounds; s.long = seq.long; s.time = time; s.at = t;
    var at = Date.now(), last = 2 * seq.rounds - 1, list = [], phases = [], k, i;
    if (going && seq.rest) sessionLeft(list);
    for (k = 0; k < list.length; k += 2) {
      i = list[k];
      phases.push({ kind: (i & 1) ? (i === last && seq.long ? 'long' : 'rest') : 'work', round: (i >> 1) + 1,
                    endsAt: Math.round(T.lastTick + list[k + 1]) });
    }
    tell('session', {
      at: at, state: state, held: held, durationMs: T.durationMs, rounds: seq.rest ? seq.rounds : 1,
      remainingMs: Math.round(going ? Math.max(0, time - at) : left), endsAt: going ? Math.round(time) : null, phases: phases
    });
  }

  /*
   * The end the shell has signalled itself (a notification, while the phone was locked): the page
   * then rings no bowl for it, begins no rings and asks for no buzz. The shell says so with the
   * end's time, the `endsAt` it was told, and the call may land before the page has found that
   * end (finish() asks shellSignalled) or after (what finish() began is stopped here, and a bowl
   * still to ring, bowlOwed, is not rung: audio.onstate). Another end than the one named rings as ever.
   */
  var END_SLACK = 2000;              // ms: the end the shell names and the end the page finds are the same end within this
  var shellEnd = 0;                  // the time of the end the shell has signalled (0: none)
  function shellSignalled(at) { return shellEnd > 0 && Math.abs(at - shellEnd) <= END_SLACK; }
  function endSignalled(at) {
    if (typeof at !== 'number' || !(at > 0) || at > Date.now() + END_SLACK) return false;   // (no time, or one still to come: refused)
    shellEnd = at;
    if (T.state === 'done' && shellSignalled(bowlEnd - BOWL_AT)) { ringsStop(true); audio.stopChime(); }
    return true;
  }

  /*
   * Haptics. With a shell the page asks it for every tap buzz() is asked for, and plays none
   * itself: no vibration, and no switch under the finger (HAPTIC_TAPS). A pattern is ms on, off,
   * on ... as navigator.vibrate takes it. At most one in BUZZ_EVERY: one asked for sooner is
   * dropped, not kept for later (a tick that comes late is worse than none). The end of a glass
   * is always told, with its time (`endAt`), so that a shell that signalled that end can leave it out.
   */
  var BUZZ_EVERY = 50, buzzAt = -1e9;
  function tellBuzz(pattern, endAt) {
    var t = performance.now(), msg;
    if (endAt === undefined && t - buzzAt < BUZZ_EVERY) return;
    buzzAt = t;
    msg = { pattern: typeof pattern === 'number' ? [pattern] : pattern.slice() };
    if (endAt !== undefined) msg.endAt = Math.round(endAt);
    tell('buzz', msg);
  }

  /** The look in use, told when it changes (showLook): 'light' or 'dark', and the page's colour behind the glass. */
  var lookTold = '';
  function tellLook(look) {
    if (look === lookTold) return;
    lookTold = look;
    tell('look', { look: look, background: LOOK_PAGE[look][0] });
  }

  /*
   * The settings, as the store wrote them (its onsave: only a save that was written), for the
   * shell to keep: the JSON text, which it hands back as it was in the native mode object. The
   * first at once, then at most one in TELL_EVERY, the latest (a slider saves at every step); a
   * page that goes away, or loads itself again (loadAgain), tells the last first (shellFlush).
   * The same text is not told twice.
   */
  var keptText = null, keptTold = null, keptAt = -1e9, keptTimer = 0;
  function tellSettings(text) {
    keptText = text;
    if (keptTimer) return;
    var wait = TELL_EVERY - (performance.now() - keptAt);
    if (wait <= 0) settingsNow(); else keptTimer = setTimeout(settingsNow, wait);
  }
  function settingsNow() {
    clearTimeout(keptTimer); keptTimer = 0;
    if (keptText === null || keptText === keptTold) return;
    keptTold = keptText; keptAt = performance.now();
    tell('settings', { json: keptText });
  }
  if (shellPort) Store.onsave = tellSettings;

  /** The page is going away (hidden, closing, loading itself again, or the shell says so): whatever was held back is told now. */
  function shellFlush() {
    if (!shellPort) return;
    tellSession(true);
    settingsNow();
  }

  /* ======================================================================
   *  Engines
   * ==================================================================== */
  // More grains where there is room (and horsepower) to show them.
  var roomy = Math.min(window.innerWidth, window.innerHeight) >= 700;
  // Finer sand (Tune): the same glass at √2 or 2 times the scale, so twice or
  // four times the grains, each smaller. The simulation keeps pace, so the
  // finer sand moves on screen as the classic sand does (Sim.setPace), and
  // what is counted in grains here is scaled by fine2: the pour, what the
  // ear and the desk are given, the last grains of the tail. (Nobody chooses a
  // finer sand from 1.28.0: the setting is always 0, the classic grain.)
  var fine = P.Sim.setPace ? [1, Math.SQRT2, 2][settings.grain] : 1, fine2 = fine * fine;
  if (fine > 1) P.Sim.setPace(fine);
  var sim = new P.Sim(simOptions((roomy ? 1.3 : 1.08) * fine, (Date.now() & 0x7fffffff) | 1));
  /**
   * The Sim's options: the glass's size and seed, and its shape (Tune's Glass tab). The classic
   * glass is asked for as it always was, with no shape named. A shape the sand cannot use at
   * this size and grain (P.checkShape) is not built: the classic glass is, and the setting is
   * left as it is, so that the shape comes back where it fits.
   */
  function simOptions(scale, seed) {
    var o = { scale: scale, seed: seed }, id = settings.shape;
    if (id !== 'classic' && P.SHAPES && P.SHAPES[id] && !(P.checkShape && P.checkShape(id, scale, fine).length)) o.shape = id;
    return o;
  }
  // Real sand (the sand wherever it can run; see "Real sand" below): while it runs, `sim` is the GPU
  // sand (`real`), which has the CPU Sim's members; the CPU Sim stays alive as the glass's model and
  // the fallback. Where it cannot run `real` stays null and the CPU Sim is the classic sand; with the
  // hidden setting off (the tests) nothing of it is loaded.
  var cpuSim = sim, real = null;
  var renderer = new P.Renderer(sim, {
    back: $('c-back'), sand: $('c-sand'), bloom: $('c-bloom'), front: $('c-front'), light: lightCanvas,
    glBack: $('c-glass-back'), glFront: $('c-glass-front')
  });
  renderer.setFrame(settings.frame);
  renderer.setSandLight(settings.sandLight);   // (the sunlit sand: from 1.28.0 there is no other to choose)
  sim.setLayers(settings.layers);    // (before the glass is filled: the fill is laid in bands)
  renderer.setLayers(settings.layers);
  // sand that got out of the glass, on the desk below it
  var spill = new P.Spill(spillCanvas, renderer);
  var audio = new window.HourglassAudio();
  audio.volume = settings.volume;
  audio.muted = settings.muted;
  audio.character = settings.character;
  audio.chimeEnabled = settings.chime;
  // (a name the sound engine's table has as its own: not 'toString' or 'constructor', which every object has)
  if (!Object.prototype.hasOwnProperty.call(window.HourglassAudio.CHARACTERS, settings.character)) settings.character = 'asmr';
  if (!Object.prototype.hasOwnProperty.call(window.HourglassAudio.AMBIENCES, settings.ambience)) settings.ambience = 'none';
  audio.ambience = settings.ambience;
  audio.ambLevel = settings.ambienceLevel;
  audio.sandLevel = settings.sandLevel;               // (Tune's Sound tab: the sand's level, the bowl's, and the ringer switch)
  audio.bowlLevel = settings.bowlLevel;
  audio.silentRing = settings.silentRing;
  audio.setRestSound(settings.restSound);              // how a rest sounds (Tune's During a rest): the mode only, nothing is made at launch
  if (!settings.silentRing) audio.setSilentRing(false);   // the audio session follows the ringer switch from the launch on
  var driftTold;                                          // whether the sound engine was last told that the water may move
  /** Whether Surround's water may move: the person's own (a saved Around stands still), and never with Reduce Motion, of which nothing is saved. */
  function driftNow() { return settings.spatialDrift && !reduceMotion; }
  function tellDrift() { driftTold = driftNow(); audio.setDrift(driftTold); }
  tellDrift();                                            // Surround, as it was left: whether the water may move first,
  if (settings.spatial) audio.setSpatial(true);           // then the stage (built with the sound at the first tap; no arrival at a start)
  // The phone's own motion: what it feels, how it turns, where down is.
  // Its sign convention differs between engines; once learned it is kept.
  var motion = new window.HourglassMotion({ sign: settings.motionSign });
  motion.onsign = function (s) { settings.motionSign = s; save(); };

  var STEP_MS = 1000 / P.STEP_HZ;
  var DT = 1 / P.STEP_HZ;
  var MAX_STEPS = 6;                 // per frame → real-time down to 20 fps

  /* ======================================================================
   *  The clock
   *
   *  The wall clock is the master; sand follows it. `topAt(rem)` says how
   *  many grains must still be above the neck when `rem` ms remain, so the
   *  flow self-corrects after dropped frames and the last grain leaves the
   *  neck on the very frame the readout hits 00:00.0.
   *
   *    bulk phase:  constant rate  (granular flow is head-independent)
   *    tail phase:  the final grains thin into single drops
   * ==================================================================== */
  var TAIL_P = 1.7;
  var back = false;                  // just woke from a sleep: deliver the backlog quietly
  var T = {
    state: 'idle',                   // idle | running | paused | done
    durationMs: settings.durationMs,
    rem: settings.durationMs,
    mpg: 1,                          // ms per grain in the bulk phase
    mpg0: 1,                         // ... as calibrated for this glass (re-timing stays within ×4)
    rate: 0,                         // grains per second in the bulk phase
    tailMs: 1000,
    tailGrains: 30,
    lastTick: Date.now()
  };

  /**
   * How much sand a glass of this length holds: the amount shows the time.
   * An hour (and anything longer) is the full glass, FULL of what a bulb
   * holds; a shorter glass holds less by the square root of its time, so four
   * times the time is twice the sand (a tenth of a bulb for a minute, a good
   * fifth for five, a third for ten, over half for thirty). The neck's flow
   * rate makes up the rest: a short glass still runs with a livelier thread.
   * A shape that fits less than FULL under its neck says so (sim.fillMax),
   * and that is then its full glass.
   */
  var FULL = 0.78, FULL_MS = 3600000;
  function grainsFor(ms) {
    var f = Math.min(FULL, sim.fillMax || FULL) * Math.sqrt(Math.min(1, ms / FULL_MS));
    return Math.round(sim.capacity * Math.max(0.02, f));
  }

  /** The id of the glass's shape ('classic' for the teardrop). */
  function glassShape() { return sim.geo.shape ? sim.geo.shape.id : 'classic'; }

  /** Time the neck so that N grains last d ms (by default: the whole glass, its whole length). */
  function calibrate(d, N) {
    d = d || T.durationMs;
    N = Math.max(8, N === undefined ? sim.total : N);
    T.tailMs = Math.min(2600, Math.max(500, d * 0.04));
    var rate = N / (d / 1000);
    T.tailGrains = Math.max(3, Math.min(Math.round(30 * fine2), Math.floor(rate * T.tailMs / 1000 / TAIL_P)));
    T.mpg = (d - T.tailMs) / (N - T.tailGrains);
    T.mpg0 = T.mpg;
    T.rate = 1000 / T.mpg;
  }
  /** Grains that should remain above the neck with `rem` ms left. */
  function topAt(rem) {
    if (rem <= 0) return 0;
    if (rem >= T.tailMs) return T.tailGrains + (rem - T.tailMs) / T.mpg;
    return T.tailGrains * Math.pow(rem / T.tailMs, TAIL_P);
  }
  /** Inverse: time left when `top` grains remain above the neck. */
  function remAt(top) {
    if (top <= 0) return 0;
    if (top >= T.tailGrains) return T.tailMs + (top - T.tailGrains) * T.mpg;
    return T.tailMs * Math.pow(top / T.tailGrains, 1 / TAIL_P);
  }

  /**
   * Advance the wall clock. Called from rAF and from a background timer.
   * Uses Date.now(): unlike performance.now() it keeps counting while the
   * phone sleeps, so the glass is right when you come back to it.
   */
  function tickClock() {
    if (shellPort) tellSession(false);         // the store app: an end that has moved since it was last told (The bridge)
    var now = Date.now(), d = now - T.lastTick;
    T.lastTick = now;
    if (d > 1500) back = true;                 // frames and timers stopped: we were asleep
    if (d <= 0 || T.state !== 'running' || sweep) return;   // (one glass giving way to the next: no time passes)
    // between two phases of a sequence the glass is turning itself over: unwatched (hidden, or back from
    // a sleep with the turn long due), the clock goes on without it
    if (seq.gap) {
      if (document.hidden || (back && now - seq.gap > SEQ_SETTLE + SEQ_TURN + 1500)) phaseEnd(now - seq.gap);
      return;
    }
    if (clockStands()) return;
    T.rem -= d;
    if (T.rem <= 0) {
      if (seq.rest && seq.phase < 2 * seq.rounds - 1) phaseEnd(-T.rem);
      else { var over = -T.rem; T.rem = 0; finish(over); }
    }
  }

  /**
   * A glass that is being turned stands still on the clock, and so does one on its side.
   */
  function clockStands() {
    // on its side (real motion) the neck cannot flow, so time stands still too; not in a rest, which
    // no sand times (from 1.25.0 the glass stands through it, its sand below: only the clock counts)
    return flip.active || (!resting() && grav.on && sim.gy < 0.7);
  }

  /**
   * Re-timing. Shaking stops the neck now and then (sand cannot flow out of
   * a bed in the air), and a breach in the upper bulb lets sand out the
   * wrong way, so the sand above the neck can drift from what the clock
   * expects. Once the glass is calm again, the rest of the run is re-timed
   * so the sand that is there lasts exactly the time that is left: no gulp,
   * the stream just runs a little faster or slower, and the last grain still
   * leaves at 00:00.0. At most twice a second, and only within ×4 of the
   * rate this glass was calibrated for.
   */
  var lastMotionAt = -1e9, lastRetime = -1e9, motionRecentNow = false;
  function maybeRetime(now, forced) {
    if (now - lastMotionAt < 750 || flip.active || body.mode !== 'rest') return false;
    if (T.state !== 'running' || resting()) return false;   // (a rest is timed by the clock alone: no sand runs in it)
    if (!forced && now - lastRetime < 500) return false;
    if (T.rem <= T.tailMs + 2000 || sim.nTop <= T.tailGrains + 2) return false;
    if (Math.abs(sim.nTop - topAt(T.rem)) <= Math.max(3, 0.5 * T.rate)) return false;
    var mpg = (T.rem - T.tailMs) / (sim.nTop - T.tailGrains);
    if (!(mpg > T.mpg0 / 4 && mpg < 4 * T.mpg0)) return false;
    T.mpg = mpg;
    T.rate = 1000 / mpg;
    lastRetime = now;
    saveSession();
    return true;
  }

  /* ======================================================================
   *  State
   * ==================================================================== */
  var STATUS = {
    idle: 'Tap the glass to begin',
    running: 'Flowing',
    paused: 'Paused',
    done: 'Time · tap to begin again',
    turning: 'Turning'
  };
  var sheetOpen = null, sheetOpener = null;
  var dirty = true, acc = 0, lastFrame = performance.now();
  var resetting = false;
  var S = { flow: 0, imp: 0, slides: 0 };       // smoothed physics → audio
  // real motion: where the device says down is, and whether the glass is held the other way up
  var grav = { on: false, target: 0, base: 0, seen: false };
  // the instrument's layout box (zoom-local CSS px); its centre on the page with the
  // controls dimmed (cx, cy), and how far the controls' return moves it (dx, dy)
  var R0 = { width: 0, height: 0, scale: 1, cx: 0, cy: 0, dx: 0, dy: 0 };

  /*
   * Show when it ends (the setting endsAt): while a glass runs, the state line says when its
   * clock reaches 00:00.0, "Flowing · ends 14:35", in the phone's own 12 or 24 hour style (the locale's short time:
   hour and minute). It is
   * worked out from the time left, so it moves when that does (sand added, a turn, a pause), and
   * it is written to the page only when its words change. The words are drawn, not spoken: the
   * state line is a polite live region, and an end that moves (a glass on its side, its time
   * standing still) would be said again each minute. A screen reader finds it in the time's label.
   */
  var endsEl = document.createElement('span'), endsShown = null, endsMin = NaN, endsWords = '', endsFmt = null;
  var endsZone = null, endsZoneAt = -1e15;          // the time zone the words were made in, and when it was last looked at
  var READOUT_SAID = $('readout').getAttribute('aria-label');
  endsEl.id = 'ends';
  endsEl.setAttribute('aria-hidden', 'true');
  /** "ends 14:35" (or "ends 2:35 PM") for a glass now running, else ''. */
  function endsText() {
    if (!settings.endsAt || T.state !== 'running' || flip.active || seq.gap || T.rem <= 0) return '';
    var now = Date.now(), at = now + T.rem, min = Math.floor(at / 60000);
    if (now - endsZoneAt > 10000 || now < endsZoneAt) {   // (every 10 s: the phone's time zone may change while the app is open, after a flight)
      endsZoneAt = now;
      var zone = null;
      try { zone = Intl.DateTimeFormat().resolvedOptions().timeZone || null; } catch (e) {}
      if (zone !== endsZone) { endsZone = zone; endsFmt = null; endsMin = NaN; }
    }
    if (min !== endsMin) {                             // (worked out again only when its minute changes, or the zone)
      endsMin = min;
      try {
        if (!endsFmt) endsFmt = shortTime();
        endsWords = 'ends ' + endsFmt.format(new Date(at));
      } catch (e) {
        var d = new Date(at);
        endsWords = 'ends ' + d.getHours() + ':' + pad2(d.getMinutes());
      }
    }
    return endsWords;
  }
  /** The device's own short time of day (12 or 24 hour, as its locale has it): the end's on the state line. */
  function shortTime() { return new Intl.DateTimeFormat(undefined, { timeStyle: 'short' }); }
  /** The end on the state line, and in the time's label: written only when it changes. */
  function showEnds() {
    var text = endsText();
    if (text === endsShown && (!text || endsEl.parentNode === statusEl)) return;
    endsShown = text;
    if (text) {
      endsEl.textContent = ' · ' + text;
      if (endsEl.parentNode !== statusEl) statusEl.appendChild(endsEl);
      $('readout').setAttribute('aria-label', READOUT_SAID.replace(/^Time remaining\./, 'Time remaining, ' + text + '.'));
    } else {
      if (endsEl.parentNode) endsEl.parentNode.removeChild(endsEl);
      $('readout').setAttribute('aria-label', READOUT_SAID);
    }
  }
  /** The state line's words (the end, when it is shown, follows them). */
  function setStatus(text) {
    statusEl.textContent = text;
    endsShown = null;                                  // (the span went with the old words: shown again, or the label put back)
    showEnds();
  }

  function setState(s) {
    var was = T.state;
    T.state = s;
    app.dataset.state = s;
    setStatus(flip.active ? STATUS.turning : statusFor(s));
    btnPlay.setAttribute('aria-label', s === 'running' ? 'Pause' : (s === 'done' ? 'Flip and start again' : 'Start'));
    if (s === 'running' && was !== 'running') {
      T.lastTick = Date.now();                          // (a glass that was running keeps its time)
      soundBegins(was === 'paused' && sounded);         // a start, or a resume: the sound comes in gently
    }
    if (s !== 'paused') sounded = s === 'running';
    syncWakeLock();
    saveSession();
    breathSync();
    if (s === 'idle' || s === 'done') awareStep(false);   // (This month: a day that changed while its sand ran)
    sim.quiet = 0;
    dirty = true;
  }

  /**
   * The glass is set running, with T.rem to run: the sand's sound comes in first, the ambience
   * slowly after it (sound/audio.js, "Coming in": the times and the rules are there). `resumed`:
   * after a pause, shorter. A start is any way from waiting or from finished to running, and a
   * new glass that runs on (another duration picked while it ran); a turn of a running glass, and
   * a sequence's own turn between two phases, are not: the sound goes on through them as it is.
   * A resume is a glass that has run and was paused (`sounded`): one that stands paused without
   * having run (given sand after it ran out, or found paused at a launch) starts.
   */
  var sounded = false;               // the glass has run since it was made new or ran out
  function soundBegins(resumed) {
    audio.begin(T.rem / 1000, resumed);
    // A sequence set running: its birds, with Birds chosen, made now and not when a rest is near, on
    // purpose: a rest that begins on a hidden page or a locked phone has no frame to make them in, and
    // only birds that already play can be scheduled to come in (sound/audio.js prepareRest, setRest).
    if (seq.rest) audio.prepareRest(true);
  }

  var pendingStart = false;
  function start() {
    awakeAsk = true;                                    // (set going by hand: a device that will not keep its screen on may say so once)
    ringsStop();                                        // a new start ends a bowl that rings again
    bowlOwed = false;                                   // (and one still to ring: audio.onstate)
    if (resetting) { pendingStart = true; return; }     // mid cross-fade: start as soon as it lands
    if (seq.gap) { seq.gap = Date.now(); setState('running'); return; }   // paused between two phases: on with the turn
    if (flip.active) { flip.startDue = true; return; }  // mid-turn: start as soon as it lands (endTurn)
    if (T.state === 'done' || T.rem <= 0) {
      if (sim.nTop === 0) { startFlip(true); return; }
      T.rem = remAt(sim.nTop);
    }
    setState('running');
  }
  function pause() {
    if (flip.active) flip.startDue = false;              // (a start asked for in this turn is taken back)
    if (T.state !== 'running') return;
    setState('paused');
    audio.hush();
    if (flip.active) { flip.was = 'paused'; flip.auto = false; flip.paused = true; }   // mid-turn: it lands paused (out of a rest too: seqSwapped)
  }
  function toggle() {
    if (T.state === 'running' || (flip.active && flip.startDue)) pause(); else start();
    buzz(10);
  }
  var bowlOwed = false;              // the glass ran out while the sound engine's context was stopped: its bowl is still to ring (audio.onstate)
  var bowlEnd = 0;                   // the time the end's bowl was due (0.75 s after the real end), from which Until a tap's 10 minutes count
  /** The glass has run out (`over` ms ago: found late, after a sleep or while hidden). */
  function finish(over) {
    // A sequence is over: turned again, it starts from its first glass, and from here it is timed as
    // that glass, so the readout rolls to its time as the glass turns and lands on it (until 1.22.1 it
    // rolled to the last phase's and stepped at the landing). Also when a session finds it finished.
    if (seq.rest) { seq.phase = 2 * seq.rounds; calibrate(phaseMs(0), sim.total); }
    endWall = Date.now();            // before setState: the wake lock covers the ending
    // (a sequence: the sound of its last rest stays until the ambience has receded under the bowl, 10 of its τ 2 s)
    if (seq.rest) restTail = endWall + BOWL_AT + 20000;
    // the rings are counted from the bowl as it is rung now (late, when the end was found late: after
    // a sleep), so that the next is never crowded on it; Until a tap still ends 10 minutes after the end
    bowlEnd = endWall - (over > 0 ? over : 0) + BOWL_AT;
    ringsBegin(endWall + BOWL_AT, bowlEnd);
    // the store app: an end its shell has signalled already (the phone was locked) has no bowl, no rings and no buzz here
    var told = shellSignalled(bowlEnd - BOWL_AT);
    if (told) ringsStop();
    setState('done');
    if (!told) audio.chime(BOWL_AT / 1000);     // after the last grain has landed
    audio.end(BOWL_AT / 1000);       // the stream flows on to the bowl, then recedes under it
    bowlOwed = !told && audio.ready && !audio.isRunning();   // (a stopped context plays nothing: the bowl rings once it runs again)
    if (!told) buzz([16, 110, 16, 110, 42], bowlEnd - BOWL_AT);
    setTimeout(syncWakeLock, END_AWAKE + 100);
  }

  /* ---- the ambience fades out before the end (Tune) ----------------------
   * With an ambience chosen and "Fade out before the end" on, the ambience falls away over the
   * glass's last minute, 5 or 10 minutes, so that the glass ends in quiet; the sand and the bowl
   * are not touched. It follows the time that is really left: paused, it holds; sand added or
   * the glass turned brings it back up (the sound engine glides to it, never steps). Its share
   * is (time left / stretch)^1.5: the Ambience slider drawn down evenly to nothing. A glass
   * shorter than twice the stretch fades over its last half, so it is heard whole for at least
   * the first half of its time. In a work and rest sequence only the end of the last phase
   * fades: between two phases the ambience goes on as it is, as the sequence does.
   */
  function ambFadeShare() {
    var stretch = settings.ambFade, last = 2 * seq.rounds - 1, len, rem;
    if (!stretch || settings.ambience === 'none') return 1;
    if (seq.rest && seq.phase < last) return 1;                 // (a phase that is not the last)
    if (T.state === 'done') return 0;                           // (ended in quiet; a new glass brings it back)
    len = seq.rest ? phaseMs(last) : T.durationMs;
    stretch = Math.min(stretch, len / 2);
    rem = T.rem;
    if (!(stretch > 0) || rem >= stretch) return 1;
    return Math.pow(Math.max(0, rem) / stretch, 1.5);
  }

  /* ---- the bowl that rings again (Tune: When time is up) -----------------
   * "Once" is the bowl as it always was. "3 times" rings it again about 8.5 s and 17 s after
   * the first; "Until a tap" every 8.5 s, for 10 minutes at most. Only the end of a glass (the
   * last of a sequence) rings again: between two phases the soft bowl rings once and the next
   * phase is never held up. The rings keep their times on the wall clock and are rung from the
   * frame loop, so nothing rings while the page is hidden (a locked phone, another app): back
   * on screen, a ring whose time has passed is dropped, not played late, and the rings end at
   * their 10 minutes whatever happened meanwhile. A glass found run out late (after a sleep)
   * rings its bowl then, and the rings are counted from that bowl; so are they from a bowl that
   * could not ring at the end, the sound engine's context stopped, and rings once it runs again
   * (audio.onstate); a clock set back to before the end ends them (and lets the screen go).
   * While the bowl is still to ring again, the first tap (on the glass, a button, anywhere), or
   * the first key, only stops it, and a bowl still to ring with it: it is used up, and does
   * nothing else. Reset, another duration, a turn and a start stop it too. The
   * screen is kept awake while a ring is due, as it is while the sand runs (wantAwake).
   */
  var BOWL_AT = 750;                 // ms from the last grain to the bowl
  var RING_GAP = 8500, RING_MAX = 600000, RING_LATE = 2000;   // ms: between two rings; the last no later than this after the first; a ring later than this is dropped
  var rings = null;                  // { t0: the first ring's time (Date.now()), k: the next ring's number, n: the last's }
  /** The ring numbers after the first, for a choice: 'three' 1 and 2; 'tap' up to 10 minutes; 'once' none. */
  function ringsLast(choice) { return choice === 'three' ? 2 : choice === 'tap' ? Math.floor(RING_MAX / RING_GAP) : 0; }
  function ringsBegin(t0, end) {
    ringsStop();
    var n = ringsHeard() ? ringsLast(settings.bowlRings) : 0;
    if (settings.bowlRings === 'tap' && end !== undefined) n = Math.min(n, Math.floor((end + RING_MAX - t0) / RING_GAP));   // (no later than 10 minutes after the end)
    if (n > 0) rings = { t0: t0, k: 1, n: n };
  }
  /**
   * The bowl can be heard: on, the app not muted, Volume and Bowl above 0. Only then do the rings
   * begin (and take the first tap); muted or turned down to 0 while they are due, they stop.
   * (The phone's own ringer switch cannot be seen by a page.)
   */
  function ringsHeard() { return !!settings.chime && !settings.muted && settings.volume > 0 && settings.bowlLevel > 0; }
  function ringsUnheard() { if (!ringsHeard()) ringsStop(); }
  /** The bowl is still to ring again: a tap now only stops it. */
  function ringsDue() { return rings !== null && T.state === 'done'; }
  /** No more rings; `hush`: the bowl that rings now fades away too (a tap stopped it). */
  function ringsStop(hush) {
    if (hush) bowlOwed = false;      // (a tap that stops the bowl stops one still to ring too: audio.onstate)
    if (!rings) return;
    rings = null;
    if (hush) audio.stopChime();
    syncWakeLock();
  }
  /** From the frame loop (never while hidden): a ring whose time has come, rung; one long past, dropped. */
  function ringsStep() {
    if (!rings || document.hidden) return;
    if (T.state !== 'done') { ringsStop(); return; }
    var now = Date.now(), due = Math.floor((now - rings.t0) / RING_GAP);   // the last ring whose time has come
    if (now < endWall - 1000) { ringsStop(); return; }                     // (the clock was set back to before the end: no ring would come for as long, so none does)
    if (due < rings.k) return;
    if (due > rings.n) { ringsStop(); return; }                             // (over while away)
    if (now - (rings.t0 + due * RING_GAP) <= RING_LATE) audio.chime(0);     // (those before it, long past, are dropped; so is it, if it is late too)
    if (due >= rings.n) ringsStop(); else rings.k = due + 1;
  }
  // The tap that stops the bowl is used up: seen first (on the window, capturing), it goes no
  // further, nor does the rest of that one gesture: its pointer's moves and lift, its touch's
  // events, and the mouse events and the click that follow its lift, or the key's own repeats,
  // lift and click. A finger that comes down while the stopping one is still down (two fingers
  // landing together: the phone picked up, a pinch begun) is of that gesture too, eaten with it
  // until every finger has lifted; else the app would see the second finger alone, as a tap on
  // the glass, and turn it. The next gesture is never eaten: a new pointer down (a finger, a
  // mouse button), a new touch or another key once the gesture has lifted gets through as always,
  // however soon it comes.
  var ringEat = null;                // { ids: its pointers still down, touches: their touches' identifiers, up: when the last lifted (0: not yet) } or { key, up }
  function ringEaten(e) {
    onGesture();                     // (what every gesture does still happens: the sound unlocked, the wake lock asked for)
    e.stopImmediatePropagation();
    if (e.cancelable) e.preventDefault();
  }
  /** The touch event is one of the eaten gesture's own touches (a new finger's, after it, is not). */
  function ringTouch(e, q) {
    var c = e.changedTouches || [];
    for (var i = 0; i < c.length; i++) if (q.touches.indexOf(c[i].identifier) >= 0) return true;
    return false;
  }
  window.addEventListener('pointerdown', function (e) {
    if (ringEat && ringEat.ids && !ringEat.up) {             // (another finger while the stopping one is down: the same gesture)
      if (ringEat.ids.indexOf(e.pointerId) < 0) ringEat.ids.push(e.pointerId);
      ringEaten(e);
      return;
    }
    if (ringEat) ringEat = null;                             // (a new gesture: never eaten)
    if (!ringsDue()) return;
    ringsStop(true);
    ringEat = { ids: [e.pointerId], touches: [], up: 0 };
    ringEaten(e);
    buzz(10);
  }, true);
  window.addEventListener('keydown', function (e) {
    if (ringEat && ringEat.key === e.key && !ringEat.up) { ringEaten(e); return; }   // (a key held down repeats)
    if (ringEat && (ringEat.up || ringEat.key !== e.key)) ringEat = null;           // (another key, or that one again: a new gesture)
    if (!ringsDue() || e.metaKey || e.ctrlKey || e.altKey || /^(Shift|Control|Alt|Meta|CapsLock)$/.test(e.key)) return;
    ringsStop(true);
    ringEat = { key: e.key, up: 0 };
    ringEaten(e);
  }, true);
  ['pointermove', 'pointerup', 'pointercancel', 'touchstart', 'touchmove', 'touchend', 'touchcancel', 'mousedown', 'mouseup', 'click', 'keyup', 'contextmenu'].forEach(function (type) {
    window.addEventListener(type, function (e) {
      var q = ringEat;
      if (!q) return;
      if (q.up && performance.now() - q.up > 600) { ringEat = null; return; }    // (the gesture is over)
      if (type === 'keyup') { if (q.key === e.key) { ringEaten(e); q.up = performance.now(); } return; }
      if (q.key !== undefined) {                                                 // (a key's click: Enter on a button as it goes down, Space as it comes up)
        if (type === 'click' && (!q.up || performance.now() - q.up < 50)) ringEaten(e);
        return;
      }
      if (type.indexOf('pointer') === 0) {                                       // (its own pointers only, each until it lifts)
        var k = q.ids.indexOf(e.pointerId);
        if (k < 0) return;
        if (type !== 'pointermove') { q.ids.splice(k, 1); if (!q.ids.length) q.up = performance.now(); }
      } else if (type.indexOf('touch') === 0) {                                  // (its own touches only: those that start while a pointer of it is down)
        if (type === 'touchstart' && !q.up) for (var c = e.changedTouches || [], i = 0; i < c.length; i++) q.touches.push(c[i].identifier);
        else if (!ringTouch(e, q)) return;
        if (type === 'touchend' || type === 'touchcancel') {                     // (a touch's lift cancelled: no mouse events, no click follow it)
          ringEaten(e);
          for (var j = 0, d = e.changedTouches || []; j < d.length; j++) if (q.touches.indexOf(d[j].identifier) >= 0) q.touches.splice(q.touches.indexOf(d[j].identifier), 1);
          if (!q.touches.length && q.up) ringEat = null;
          return;
        }
      }
      ringEaten(e);
      if (type === 'click') ringEat = null;
    }, true);
  });

  /* ---- reset / duration -------------------------------------------- */
  // A new glass (Reset, another duration). The old sand is drawn into the
  // neck, the glass is made new, and the new sand is poured in from the top:
  // about a second in all (renderer.setSweep draws it; the sand itself changes
  // once, in between). Cracks, gold and spilled sand go with the old sand. The
  // clock stands still meanwhile, and a glass that is to run starts as the
  // last of its sand lands. With Reduce Motion, or unseen, it is a cross-fade.
  var SWEEP_OUT = 380, SWEEP_IN = 620;                  // ms: the old sand goes, the new comes
  var sweep = null;                                     // { phase: 1 | 2, t0, keep }
  var swapKeep = false;                                 // the cross-fade's keep (Reduce Motion, unseen): the new glass runs as it lands
  /**
   * A new glass. `keepRunning`: it runs as it lands, else it waits. `asIs` (setDuration with no say of its
   * own: a quick pill, Custom): only another duration, the glass doing what it was doing.
   */
  function reset(keepRunning, asIs) {
    if (resetting) {
      // Asked again while a new glass is being made: the latest wish wins. Asked to wait (Reset, a pattern:
      // P3) it waits, and a Start pressed meanwhile is taken back; given only another duration, it does what
      // the glass being made was to do (until 1.25.0 the wish was dropped in the sweep's first half).
      if (!asIs) {
        if (sweep) sweep.keep = !!keepRunning; else swapKeep = !!keepRunning;
        if (!keepRunning) pendingStart = false;
      }
      if (sweep && sweep.phase === 2) {
        // another duration, chosen while the sand of the last was being poured: that one next
        if (T.durationMs !== sweep.ms) sweep.redo = true;
        // the same, its sand already poured: it waits, or runs as it lands, as now asked (sweepTurn set it before)
        else if (!sweep.keep && T.state === 'running') setState('idle');
        else if (sweep.keep && T.state !== 'running') pendingStart = true;
      }
      return;
    }
    resetting = true;
    pendingStart = false;
    ringsStop();
    bowlOwed = false;
    audio.hush();
    if (reduceMotion || document.hidden) {
      app.classList.add('swap');     // cross-fade the sand (and any that spilled)
      swapKeep = !!keepRunning;
      setTimeout(function () {
        newGlass();
        resetting = false;
        setState(swapKeep || pendingStart ? 'running' : 'idle');
        if (T.state === 'running') soundBegins(false);  // (a new glass: a start, whatever it was before)
        pendingStart = false;
        app.classList.remove('swap');
      }, 460);
      return;
    }
    app.classList.add('sweep');      // (what spilled fades with the old sand; the glow steps aside)
    sweep = { phase: 1, t0: performance.now(), keep: !!keepRunning };
    dirty = true;
  }
  /** The glass made new, for the duration that is set: whole, upright, full, its clock wound. */
  function newGlass() {
    var was = crackState();
    if (flip.active) { flip.active = false; flip.dragging = false; }
    if (grab) grab.kind = 'none';    // a finger still down no longer holds the glass
    bodyHome();
    grav.base = 0;
    endMend(true);
    spill.clear();
    sim.reset(grainsFor(T.durationMs));
    sim.tilt = 0;
    seq.phase = 0; seq.gap = 0;      // a sequence starts over, from its first glass
    app.classList.remove('pass');
    calibrate();
    T.rem = T.durationMs;
    S.flow = S.imp = S.slides = 0;
    leakRate = 0;
    audio.setCracked('intact');
    if (was !== 'intact') audio.newGlass();
    awareStep(true);                 // (This month: the new glass is the new day's)
    applyBody(0);
  }
  /** One frame of the sweep (from frame()). */
  function stepSweep(now) {
    var p = (now - sweep.t0) / (sweep.phase === 1 ? SWEEP_OUT : SWEEP_IN);
    dirty = true;
    if (sweep.phase === 1) {
      if (p < 1) { renderer.setSweep(1, p); if (real) real.setSweep(1, p); return; }
      sweepTurn();
      sweep.t0 = now; p = 0;
    }
    if (p < 1) { renderer.setSweep(2, p); if (real) real.setSweep(2, p); sweep.pour = p > 0.06 && p < 0.84; return; }
    sweepDone();
  }
  /** Between the two halves: the glass is made new. */
  function sweepTurn() {
    newGlass();
    setState(sweep.keep ? 'running' : 'idle');          // (it does not run yet: see frame() and tickClock())
    sweep.phase = 2; sweep.ms = T.durationMs; sweep.redo = false;
  }
  function sweepDone() {
    var redo = sweep.redo, keep = sweep.keep;
    renderer.setSweep(0, 0);
    if (real) real.setSweep(0, 0);
    sweep = null;
    app.classList.remove('sweep');
    resetting = false;
    dirty = true;
    if (redo) { reset(keep || pendingStart); return; }
    if (pendingStart && T.state !== 'running') setState('running');
    else if (T.state === 'running') soundBegins(false); // (a new glass that runs on: a start all the same)
    pendingStart = false;
    T.lastTick = Date.now();                            // the clock starts as the last of the sand lands
  }
  /** The page is hidden: nobody sees a sweep, and the clock must go on. Finish it at once. */
  function endSweep() {
    if (!sweep) return;
    if (sweep.phase === 1 || sweep.redo) sweepTurn();
    sweepDone();
  }

  /**
   * A new glass of `ms`. Followed by a rest (ms) it is a sequence of `rounds`; a plain duration ends one.
   * `keep`: a running glass starts the new one at once (as it always has; the default); false leaves it waiting.
   */
  function setDuration(ms, rest, rounds, keep) {
    ms = Math.max(10000, Math.min(5999000, Math.round(ms / 1000) * 1000));
    T.durationMs = ms;
    settings.durationMs = ms;
    seq.rest = settings.restMs = rest > 0 ? Math.max(10000, Math.min(3600000, Math.round(rest / 1000) * 1000)) : 0;
    seq.rounds = settings.rounds = seq.rest ? Math.max(1, Math.min(12, rounds | 0)) : 1;
    // the long break (settings.longMs, set before this by Custom's Set) only with a rest and two rounds or more
    seq.long = settings.longMs = seq.rest && seq.rounds >= 2 ? settings.longMs : 0;
    checkPattern(false);                                // (a pattern its figures no longer fit is no longer the glass's)
    save();
    audio.prepareRest(seq.rest > 0);                    // (Birds: made now for a glass with a rest, let go for one without)
    showAmbRow();                                       // (... and their level: the ambience's row comes and goes with the rest)
    showRestRow();                                      // (... and so does Tune's During a rest)
    syncPills();
    showBreath();                                       // (Tune's breathing switch shows what a Calm pattern does with the light)
    lightApply();
    reset(keep === undefined ? T.state === 'running' : keep, keep === undefined);
  }

  /* ======================================================================
   *  Work and rest
   *
   *  A custom glass may be followed by a rest, and the pair repeated: a
   *  sequence of rounds × (work, then rest). Each work phase is the same
   *  sand, timed to its own length. When one runs out a soft bowl sounds
   *  and the rest begins at once: the glass stands, its sand below, and
   *  only the clock counts the rest (from 1.25.0; until then the glass
   *  turned itself over and ran the rest as sand too). When a rest runs
   *  out the bowl sounds, the glass turns itself over with the Flip
   *  button's unhurried half turn, and the next work begins as the turn
   *  ends; the last rest (or the long break in its place) ends as any
   *  glass does. Turned over in a rest (Flip, a hand, the phone), the
   *  glass goes back to work at once, running: the next round, or from the
   *  last rest round 1 of a new run. The wall clock stays the master: with
   *  nobody watching (the page hidden, the phone asleep) no turn is drawn,
   *  and the sequence is simply put where the clock says it is, each turn
   *  that passed (one after each rest) counted at its length.
   * ==================================================================== */
  var SEQ_BOWL = 750;                // ms after a phase ran out: its last grain has landed, the soft bowl sounds
  var SEQ_SETTLE = 1200;             // ms: ... and as it blooms the glass begins to turn (after a rest)
  var SEQ_TURN = 2600;               // ms: the turn itself (the Flip button's)
  var seq = {
    rest: settings.restMs,           // ms of rest after each glass (0: no sequence)
    rounds: settings.rounds,
    long: settings.longMs,           // ms of the long break that takes the last rest's place (0: none)
    phase: 0,                        // 0 work, 1 rest, 2 work, …; 2 × rounds once the last has ended
    gap: 0                           // after a rest: when (Date.now()) it ran out, while the glass turns over (0: not between phases)
  };
  var restAt = 0;                    // when (Date.now()) the rest the glass stands in began, for Real sand's view (0: none seen begin)
  var restTold = false;              // "Resting. Flip to start the next round" (or "... start again") has been said in this page load

  /** How long phase i lasts: work on the even ones, rest on the odd, the long break (when set) for the last. */
  function phaseMs(i) { return (i & 1) ? (i === 2 * seq.rounds - 1 && seq.long ? seq.long : seq.rest) : T.durationMs; }
  /** Phase i is a rest (the long break included). */
  function isRest(i) { return seq.rest > 0 && (i & 1) === 1 && i < 2 * seq.rounds; }
  /** The glass stands in a rest: no sand runs, only the clock counts (after it, between it and the next work, seq.gap). */
  function resting() { return isRest(seq.phase) && !seq.gap; }
  /** "Work" or "Rest", and which round when there is more than one; the long break by its name. */
  function phaseName() {
    var i = Math.min(seq.phase, 2 * seq.rounds - 1);
    if (seq.long && i === 2 * seq.rounds - 1) return 'Long break';
    return ((i & 1) ? 'Rest' : 'Work') + (seq.rounds > 1 ? ' · ' + ((i >> 1) + 1) + ' of ' + seq.rounds : '');
  }
  /** The status line: in a sequence it names the phase, quietly. */
  function statusFor(s) {
    if (!seq.rest || (s !== 'running' && s !== 'paused')) return STATUS[s];
    return phaseName() + (s === 'paused' ? ' · paused' : '');
  }
  /**
   * Phase i begins. Work: the sand above the neck is timed to last exactly its length. A rest: the
   * sand is below and stays there; the pace of the work before is kept, and the next work, after
   * the turn, is timed anew.
   */
  function beginPhase(i) {
    seq.phase = i; seq.gap = 0;
    app.classList.remove('pass');
    if (isRest(i)) restAt = Date.now();
    else { restAt = 0; calibrate(phaseMs(i), sim.nTop); }
    T.rem = phaseMs(i);
    T.lastTick = Date.now();         // its time runs from this moment
  }
  /** A rest begins as the work before it ran out, `over` ms ago, watched: no turn, the glass stands. */
  function beginRest(i, over) {
    beginPhase(i);
    T.rem -= over;
    restAt -= over;
    setState(T.state);               // (the state line: "Rest · 1 of 4"; it is written only by setState and a turn)
    restToast();
    saveSession();
  }
  /**
   * The sound of a rest (sound/audio.js setRest): from the moment the glass stands, through the
   * bowl at its end and the settle, until the turn back to work begins (a turn by hand: at once).
   * Paused, it stays (the ambience is silent then anyway). After the last rest, the sequence over,
   * it stays while the ambience recedes under the bowl (restTail), so the water never comes back up
   * as it goes; a turn, a reset or another glass ends it at once.
   */
  var restTail = 0;                  // the page's time until which a finished sequence keeps the sound of its last rest (finish)
  function restSounding() {
    if (!seq.rest) return false;
    if (T.state === 'done') {
      if (flip.active || resetting) restTail = 0;
      return Date.now() < restTail;
    }
    restTail = 0;
    if (!(T.state === 'running' || T.state === 'paused')) return false;
    if (resting()) return !flip.active;
    return !!seq.gap && (seq.phase & 1) === 1 && Date.now() - seq.gap < SEQ_SETTLE;
  }
  /** Seconds until the clock alone turns the sound of a rest on or off (a hidden page: no frame to say so), or -1. */
  function nextRestChangeS() {
    if (!seq.rest || T.state !== 'running' || seq.gap) return -1;
    if (resting()) return lastRest() ? -1 : T.rem / 1000;   // (hidden, a rest's end has no settle: the next work begins at once; the last stays: restTail)
    if (!(seq.phase & 1) && seq.phase < 2 * seq.rounds) return T.rem / 1000;   // a work, and a rest after it
    return -1;
  }
  /** The rest the glass stands in is the last of its sequence (the long break, a one-round glass's rest): no next round after it. */
  function lastRest() { return seq.phase === 2 * seq.rounds - 1; }
  /** Once in a page load, at the first rest: how to go on before it ends (about 4 s). */
  function restToast() {
    if (restTold) return;
    restTold = true;
    toast(lastRest() ? 'Resting. Flip to start again' : 'Resting. Flip to start the next round', 4000);
  }

  /*
   * Real sand reads the clock (its state, time left, tail, last tick and pace) to meter the neck and
   * choose its power mode. It is given this view of it: the clock itself, but in a rest, after the
   * work's last grains have had time to fall through (the bowl and the settle, as before a turn: a
   * work end has always shown it the time stepping to 00:00 while running, which its valve's end
   * rules need), a paused glass with no end: nothing to meter, no tail and no start to make ready
   * for, so the graphics chip idles through the rest. When the rest ends it is the clock again.
   */
  var REST_DRAIN = SEQ_BOWL + SEQ_SETTLE;
  function restDraining() { return resting() && Date.now() - restAt < REST_DRAIN; }
  var Tview = {};
  Object.defineProperty(Tview, 'state', { get: function () { return resting() && !restDraining() ? 'paused' : T.state; } });
  Object.defineProperty(Tview, 'rem', { get: function () { return !resting() ? T.rem : (restDraining() ? 0 : Infinity); } });
  Object.defineProperty(Tview, 'tailMs', { get: function () { return T.tailMs; } });
  Object.defineProperty(Tview, 'lastTick', { get: function () { return T.lastTick; } });
  Object.defineProperty(Tview, 'rate', { get: function () { return T.rate; } });

  /**
   * A phase that is not the last ran out, `over` ms ago. Watched, a work
   * phase: a soft bowl as its last grain lands, and its rest begins at once.
   * Watched, a rest: a soft bowl, then the glass turns itself over
   * (seqTurn). Unwatched: straight to where the clock says the sequence is
   * by now, with at most one bowl, for a phase end that has only just passed.
   */
  function phaseEnd(over) {
    var watched = !seq.gap && !back && !document.hidden;
    if (watched && !(seq.phase & 1)) {
      beginRest(seq.phase + 1, over);     // (its clock first: the bowl's setting up takes a few ms)
      audio.chime(Math.max(0, SEQ_BOWL - over) / 1000, true);
      return;
    }
    T.rem = 0;
    if (watched) {
      seq.gap = Date.now() - over;
      audio.chime(Math.max(0, SEQ_BOWL - over) / 1000, true);
      saveSession();
      return;
    }
    var rung = seq.gap > 0;          // this phase end was seen as it happened: its bowl has been asked for
    var at = seqAt(seq.phase, over), tick = T.lastTick;   // (`over` is as of this tick)
    if (flip.active) { flip.active = false; flip.dragging = false; }   // a turn under way is dropped, as Reset drops one
    if (grab) grab.kind = 'none';
    bodyHome();
    turnedUnseen(at[2], isRest(at[0]));
    beginPhase(at[0]);
    T.rem -= at[1];
    T.lastTick = tick;               // (the sand settled below meanwhile, which takes a moment: the clock counts it)
    applyBody(0);
    if (T.rem <= 0) { var over = -T.rem; T.rem = 0; finish(over); return; }
    if (at[1] < 10000 && !(rung && at[3] === 1)) audio.chime(0, true);
    setState('running');
    if (isRest(at[0])) restToast();
  }
  /**
   * Where the wall clock puts a sequence `over` ms after phase i ran out with
   * nobody watching: [the phase, ms into it, turns made, phase ends passed].
   * A turn follows each rest, and takes its usual time (one it would still
   * be in the middle of is cut short); a work phase's end has none. Past the
   * end of the last phase, the ms run on beyond it.
   */
  function seqAt(i, over) {
    var last = 2 * seq.rounds - 1, turns = 0, ends = 0, d;
    for (;;) {
      if (i & 1) { over = Math.max(0, over - SEQ_SETTLE - SEQ_TURN); turns++; }
      d = phaseMs(++i); ends++;
      if (over < d || i === last) return [i, over, turns, ends];
      over -= d;
    }
  }
  /**
   * The glass was turned over `turns` times unseen, all its sand run through
   * each time: the sand rests in the upper bulb again, and whatever belongs
   * to the glass (its cracks and gold) has turned with it. `below`: it has
   * come to a rest, so the sand has run through once more and lies below.
   */
  function turnedUnseen(turns, below) {
    if (turns > 0) {
      if (turns & 1) sim.completeFlip();
      var dmg = sim.serializeDamage();
      sim.reset(sim.total);
      sim.restoreDamage(dmg);
    }
    if (below) settleTo(0);
  }
  /** The sand above the neck run down to `top` grains at once, and settled (a session found, a rest landed in unseen). */
  function settleTo(top) {
    var i, k;
    if (sim.nTop > top) sim.fastForward(sim.nTop - top);
    for (i = 0; i < 240 && sim.isActive(); i++) { sim.beginFrame(); sim.step(); }   // settle
    // (a fast-forward stops short when the spot under the neck it lands on is taken: the rest,
    // once that has settled, so that the glass starts with the sand its clock asks for)
    for (k = 0; k < 3 && sim.nTop > top; k++) {
      sim.fastForward(sim.nTop - top);
      for (i = 0; i < 240 && sim.isActive(); i++) { sim.beginFrame(); sim.step(); }
    }
  }
  /** After a rest, once a frame: the bowl sounds, then the glass turns itself over. */
  function seqTurn() {
    if (flip.active || resetting) return;
    var t = T.state === 'running' ? Date.now() - seq.gap - SEQ_SETTLE : -1;     // (paused, it waits)
    if (!reduceMotion) { if (t >= 0) startFlip(true); return; }                 // (as soon as no hand holds the glass)
    // Reduce Motion: no turn. In the same time the sand fades away below, and returns above.
    app.classList.toggle('pass', t > SEQ_TURN - 1300);
    if (t < SEQ_TURN) return;
    turnedUnseen(1);
    beginPhase(seq.phase + 1);
    setState('running');
  }
  /**
   * The glass has been turned over: by the sequence itself, a hand, the Flip
   * button or the phone. In a rest, that is back to work at once, running
   * (the next round; from the last rest, round 1 of a new run, with no
   * bowl); `paused`: but paused, where Pause was pressed while the glass
   * turned, or the phone turned a paused rest over (the phone's own turn
   * starts nothing). After a rest, it begins the next phase; after the end
   * of the last, the sequence goes back to its first glass and waits there
   * for Start or a tap (stateAfterSwap).
   */
  function seqSwapped(next, paused) {
    if (resting()) { beginPhase(seq.phase < 2 * seq.rounds - 1 ? seq.phase + 1 : 0); return paused ? 'paused' : 'running'; }
    if (seq.gap) { beginPhase(seq.phase + 1); return T.state === 'paused' ? 'paused' : 'running'; }
    if (seq.rest && seq.phase >= 2 * seq.rounds && (next === 'running' || next === 'idle')) beginPhase(0);
    return next;
  }

  /* ======================================================================
   *  Turning the glass — by the Flip button, or by hand
   *
   *  Gravity turns with the vessel the whole way round, so the sand follows
   *  whatever the hand does. Past 180° the glass is simply the other way up:
   *  the lattice is re-indexed and elapsed ⇄ remaining swap.
   * ==================================================================== */
  var flip = {
    active: false, dragging: false, was: 'idle', auto: false, swapped: false, startDue: false, paused: false,   // paused: Pause pressed while it turned
    from: 0, to: 0, prog: 0, dur: 0, easeOut: false,
    grabAngle: 0, spin: 0, shown: 0,
    mode: 'rest'                     // the body's mode: 'script' for the Flip button's turn
  };

  function beginTurn(autoRun, byHand) {
    ringsStop();                     // a turn ends a bowl that rings again
    flip.active = true;
    flip.was = T.state;
    flip.auto = !!autoRun;
    flip.swapped = false;
    flip.startDue = false;
    flip.paused = false;
    flip.shown = waitingMs();
    sim.flipping = true;
    sim.wakeAll();
    setStatus(STATUS.turning);
    if (!byHand) buzz(14);           // a hand has already felt the glass engage
  }

  /** The Flip button: one smooth half turn (not while a hand has the glass or it is still turning). */
  function startFlip(autoRun) {
    if (flip.active || resetting || held || rot !== 'none') return;
    beginTurn(autoRun, false);
    flip.from = 0; flip.to = Math.PI; flip.prog = 0;
    flip.dur = 2600; flip.easeOut = false;   // unhurried
    rot = 'script';
    body.w = 0;
    syncMode();
  }

  /**
   * With Reduce Motion a turned glass never spins on: let go, and it settles
   * on whichever end is nearer (or where it was flung), as it always did.
   */
  function releaseTurn() {
    var a = sim.angle, w = body.w, to;
    if (w > 2.2) to = a > 0 ? Math.PI : 0;
    else if (w < -2.2) to = a < 0 ? -Math.PI : 0;
    else to = Math.abs(a) > Math.PI / 2 ? (a > 0 ? Math.PI : -Math.PI) : 0;
    flip.from = a; flip.to = to; flip.prog = 0;
    flip.dur = Math.max(420, Math.min(1500, Math.abs(to - a) / Math.PI * 1900));
    flip.easeOut = true;
    rot = 'ease';
  }

  /** The vessel has passed 180°: re-index the lattice, swap the clock (in a rest it keeps the rest's: seqSwapped). */
  function swapEnds() {
    var there = remAt(sim.total - sim.nTop);
    sim.completeFlip();
    sim.flipping = true;               // still turning
    if (!resting()) T.rem = there;
    flip.swapped = !flip.swapped;
  }

  function endTurn() {
    var byHand = rot !== 'script' || seq.gap > 0;      // (a sequence's own turn is no touch either)
    flip.active = false; flip.dragging = false; flip.spin = 0;
    sim.flipping = false;
    sim.angle = 0;
    rot = 'none';
    body.w = 0; body.theta = 0;
    syncMode();
    sim.wakeAll();
    applyBody(0);
    buzz(22);
    setState(flip.swapped ? seqSwapped(stateAfterSwap(flip.was, flip.auto), flip.paused) : flip.was);
    if (flip.startDue) { flip.startDue = false; start(); }   // Start (or Space) pressed while it turned
  }
  /**
   * The page is hidden: nobody sees a turn under way, and frames, which alone carry it on, stop with
   * it; the clock stands still while a glass turns. So it is set down at once on the end it was
   * heading for, as endSweep finishes a sweep. (A sequence's own turn goes on by the clock: tickClock.)
   */
  function finishTurn() {
    if (!flip.active || seq.gap) return;
    var a = sim.angle, to;
    if (rot === 'script' || rot === 'ease') to = flip.to;
    else if (rot === 'detent') to = body.td;
    else to = a > Math.PI / 2 ? Math.PI : (a < -Math.PI / 2 ? -Math.PI : 0);
    if (to > 1 || to < -1) swapEnds();
    endTurn();
  }
  /**
   * What a glass does once it has been turned over; `was`: its state as the turn began.
   * No turn starts a glass: the first start is always Start (or Space) or a tap on the glass.
   * Turned by a finger, the Flip button, F or the phone, it runs on only if it was running (its
   * clock swapped), a paused glass stays paused, and one that waits or has run out waits as it
   * does after Reset, whichever bulb its sand is in (below, it shows the time it will run, where
   * until 1.22.1 it read 00:00.0: waitingMs; Start turns it over on the screen and runs it).
   * `auto`: the turn is a start, Start pressed on a glass whose sand is all below, or a
   * sequence's own turn; that glass runs.
   */
  function stateAfterSwap(was, auto) {
    if (!auto && was !== 'running') return was === 'paused' ? 'paused' : 'idle';
    return T.rem <= 0 ? 'done' : 'running';
  }

  /* ======================================================================
   *  The glass as a body
   *
   *  The glass is a real object of the size it appears. Taken by its waist
   *  it follows the finger wherever it still fits on the screen; taken by a
   *  bulb it turns; flicked, it spins on by itself, slowing as its sand is
   *  flung outward, and settles upright or inverted. Touch it while it
   *  moves and it stops under the finger. The sand feels all of it: the
   *  glass's true on-screen acceleration and turning enter the field the
   *  simulation steps in (composeField), so a drag sloshes the sand and a
   *  hard spin pins it to the ends.
   *
   *  It stands on a desk and lives in a room: the desk is a floor at its
   *  resting height, the screen's edges are walls. Let go in the air it
   *  falls under the sand's own slow-motion gravity, lands, bounces a
   *  little and is centred again; thrown, it flies. Whatever it strikes it
   *  strikes at some speed, and that blow reaches the glass (sim.impact),
   *  the sand, the ear and the hand (bodyHit).
   *
   *  One step of this model runs before every physics step (1/120 s).
   *  Offsets are page px from home; angles rad, + = clockwise on screen.
   * ==================================================================== */
  var MM_PER_PX = 0.16;              // an iPhone CSS px is ≈ 0.166 mm
  var KPX = MM_PER_PX * 1e-3 / 9.81; // g per px/s² of the glass's on-screen acceleration
  var K_DRAG = 1.0;                  // the one tuning knob for drags (1–3), set by feel on the device
  var BODY = {
    fw: 30, fz: 0.85,                // the finger holding it by the waist (rad/s, damping ratio)
    hw: 7, hz: 0.6,                  // home: 9 % overshoot, settled to 2 % in 0.84 s
    tw: 26, tz: 0.85,                // the finger turning it by a bulb: lags it by ≈ 65 ms
    tau: 1.6, mu: 1.5,               // a free spin coasts: viscous time (s) and dry friction (rad/s²)
    wFree: 2.2,                      // rad/s: let go faster than this and it spins on
    wMax: 16,                        // rad/s: never faster
    dw: 7, dz: 0.9,                  // the detent that sets it down on an end
    turnAt: 0.07,                    // rad (4°): a smaller nudge is not a turn
    zone: 0.15,                      // grabs this near the centre (× its height) move it; farther out turn it
    bounce: 0.2,                     // what it keeps of its speed off the desk or an edge of the screen
    bounceMin: 70,                   // px/s: a slower rebound is no bounce (so two visible ones at most)
    hitMin: 120,                     // px/s: a slower contact is a touch, not a blow
    joltK: 0.22, joltV0: 170, joltMax: 200,   // a landing throws the bed up at joltK·(v − joltV0), cells/s
    joltSide: 300, joltSideMax: 3,   // a blow from the side pushes the sand at v / joltSide g (cells/s per g), 3 g at most
    catchTau: 0.01,                  // s: a finger stops a moving glass this quickly, where it is
    rideMs: 80,                      // ms: a finger on a spinning bulb may be the next flick: this long to move on with the spin
    rideAt: 0.03,                    // rad: ... by at least this much; then the glass is carried along, not stopped
    stopW: 0.02, stopV: 2,           // rad/s, px/s: slow enough to count as stopped under the finger
    pivot: 0.03                      // × its height: this close to the centre a finger's angle does not turn it
  };
  var body = {
    mode: 'rest',                    // rest | held-move | held-turn | free | detent | script | home
    px: 0, py: 0,                    // offset from home, page px
    vx: 0, vy: 0,                    // px/s
    ax: 0, ay: 0,                    // px/s², this step: what the sand feels
    theta: 0,                        // = sim.angle
    w: 0,                            // on-screen rotation rate, rad/s (no jumps at the swaps)
    tx: 0, ty: 0,                    // where the finger pulls it
    td: 0,                           // the end the detent sets it down on
    air: false,                      // let go in the air and not landed yet: it falls freely, and its sand with it
    jx: 0, jy: 0, jn: 0,             // what a blow does to the sand: g, page frame, for jn more steps
    hits: 0, hitV: 0, hitGrade: 0    // blows it has taken; the last one's speed (px/s) and what it did (sim.impact)
  };
  // The room the glass has, as offsets from home (page px): the desk is a
  // floor at 0, the screen's edges are the walls (x0 … x1) and the ceiling
  // (y0). g is the gravity it falls under, px/s²: the sand's own slow-motion
  // gravity at the size the glass is drawn.
  var room = { x0: 0, x1: 0, y0: 0, g: 0, px: 1 };
  var rot = 'none';                  // none | held | free | detent | ease | script
  var held = false;                  // a finger holds it by the waist
  var catching = false;              // a finger has just caught it moving and is stopping it
  var flickPeak = 0;                 // the hardest the sand pressed on the domes during this turn by hand, g
  var inertia0 = 0;                  // the spinning glass's moment of inertia a step ago
  var passBuzzAt = -1e9;

  /** body.mode (and flip.mode) from what the hand and the turn are doing. */
  function syncMode() {
    var m;
    if (rot === 'held') m = 'held-turn';
    else if (rot === 'free') m = 'free';
    else if (rot === 'detent' || rot === 'ease') m = 'detent';
    else if (rot === 'script') m = 'script';
    else if (held) m = 'held-move';
    else if (body.px || body.py || body.vx || body.vy) m = 'home';
    else m = 'rest';
    body.mode = m;
    flip.mode = m;
    flip.dragging = rot === 'held';
  }

  /** Back home at once (Reset): no offset, no turn, nothing moving. */
  function bodyHome() {
    held = false; rot = 'none'; catching = false;
    body.px = body.py = body.vx = body.vy = body.ax = body.ay = 0;
    body.tx = body.ty = 0;
    body.w = 0; body.theta = 0;
    body.air = false; body.jx = body.jy = 0; body.jn = 0;
    sim.angle = 0;
    syncMode();
  }

  /** Measure the room (see `room`): once a frame, and whenever the layout changes. */
  function measureRoom() {
    var g = sim.geo, zen = app.classList.contains('zen');
    var s = renderer.scale * (zen ? 1 : Z.k0);            // CSS px per cell on screen
    var hw = (renderer.frame ? g.capHalf : g.R + g.wall) * s;
    var hh = (g.HB + (renderer.frame ? 14 : 2) * g.q) * s;
    var cx = R0.cx + (zen ? 0 : R0.dx), cy = R0.cy + (zen ? 0 : R0.dy);
    room.x0 = Math.min(0, hw - cx);
    room.x1 = Math.max(0, window.innerWidth - hw - cx);
    room.y0 = Math.min(0, hh - cy);
    room.g = sim.G * s;
    room.px = s;
  }

  /**
   * The glass has struck the desk or an edge of the screen at v px/s, the
   * speed straight into it; (nx, ny) points from the glass to what it hit
   * (page frame). The glass takes the blow where it hit (sim.impact: a
   * clink, a creak, a crack or a breach, by the speed); the sand feels it
   * through the field it already steps in (a landing throws the bed up, so
   * it jumps and lands; a blow from the side pushes it over), bounded so
   * that a small set-down stays calm; and it is heard and felt, scaled by
   * the speed. With Reduce Motion the sand is left alone.
   */
  function bodyHit(nx, ny, v) {
    var rho = sim.angle + grav.base, c = Math.cos(rho), s = Math.sin(rho);
    var grade = sim.impact(nx * c + ny * s, -nx * s + ny * c, v);
    body.hits++; body.hitV = v; body.hitGrade = grade;
    if (!reduceMotion) {
      var vc = v / room.px, G = sim.G, a;
      if (ny !== 0) {
        // the bed leaves its seat at u cells/s after two steps of this pull
        var u = BODY.joltK * (vc - BODY.joltV0);
        if (u > BODY.joltMax) u = BODY.joltMax;
        if (u > 0) { body.jx = 0; body.jy = -(1.05 + u / (2 * DT * G)); body.jn = 2; }
      } else {
        a = vc / BODY.joltSide;
        if (a > BODY.joltSideMax) a = BODY.joltSideMax;
        if (a > 0.3) { body.jx = nx * a; body.jy = 0; body.jn = 4; }
      }
      sim.wakeAll();
    }
    // the base on the desk (or the frame on the screen's edge), and the glass answering:
    // heard only when the blow is hard enough to mark the glass. Handling it is silent
    // (taking it, turning it, setting it down); the one sound a finger makes is its tap.
    if (grade) {
      var k = v / 1800;
      var gxb = 0.8 * (nx * c + ny * s);           // (the same place across the glass, for the sound's stage)
      audio.thump(k * k, 0.8 * nx, sim.nTop >= sim.nBottom ? 0 : 1, gxb);
      k = (v - 250) / 1700; audio.clack(k * k, 0.8 * nx, gxb);
    }
    if (v > 300) buzz(grade ? 16 : 8);
    lastMotionAt = performance.now();
  }

  /** How far a spin at w rad/s coasts before friction stops it (rad, signed): the exact distance. */
  function coastDistance(w) {
    var a = w < 0 ? -w : w, mt = BODY.mu * BODY.tau;
    var d = BODY.tau * a - mt * BODY.tau * Math.log(1 + a / mt);
    return w < 0 ? -d : d;
  }

  /** The glass's moment of inertia about its centre: its own, plus its sand's (cells², grain masses). */
  function inertia() {
    var r = 0.55 * sim.geo.HB;
    return 0.6 * sim.capacity * r * r + sim.inertiaZ();
  }

  /** Slow enough to settle: latch the end it is heading for (never more than half a turn away). */
  function enterDetent() {
    var k = Math.round((sim.angle + coastDistance(body.w)) / Math.PI);
    if (k > 1) k = 1; else if (k < -1) k = -1;
    body.td = k * Math.PI;
    rot = 'detent';
  }

  /** A soft tick each time a free spin passes the swap, at most eight a second. */
  function passBuzz() {
    if (rot !== 'free') return;
    var now = performance.now();
    if (now - passBuzzAt < 125) return;
    passBuzzAt = now;
    buzz(4);
  }

  /** One step of the glass as a body: where it is, how it is turned. */
  function stepBody(dt) {
    var ax = 0, ay = 0, k, c, v, e, hx = false, hy = false, vx0 = body.vx, vy0 = body.vy;
    var flying = false;
    if (body.jn > 0 && --body.jn === 0) body.jx = body.jy = 0;   // (a blow's push on the sand has been felt)
    if (held && catching) {
      // Caught on its way home: the finger's grip slips over the glass until
      // it has stopped it, so it stops where it is, with nothing to pull it
      // back to where the finger first touched it.
      k = (Math.exp(-dt / BODY.catchTau) - 1) / dt;
      ax = k * body.vx; ay = k * body.vy;
    } else if (held) {
      k = BODY.fw; c = 2 * (reduceMotion ? 1 : BODY.fz) * k;
      ax = k * k * (body.tx - body.px) - c * body.vx;
      ay = k * k * (body.ty - body.py) - c * body.vy;
    } else if (reduceMotion) {
      // Reduce Motion: let go, it glides home as it always did (no fall, no sway)
      if (body.px || body.py || body.vx || body.vy) {
        k = BODY.hw; c = 2 * k;
        ax = -k * k * body.px - c * body.vx;
        ay = -k * k * body.py - c * body.vy;
      }
    } else if (body.py < 0 || body.vy < 0) {
      ay = room.g;                                        // in the air: it falls (and flies on, if it was thrown)
      flying = true;
    } else if (body.px || body.vx) {
      k = BODY.hw; c = 2 * BODY.hz * k;                   // on the desk: the home spring centres it
      ax = -k * k * body.px - c * body.vx;
    }
    if (!flying) body.air = false;
    // Against the desk or an edge, a push into it moves nothing (the finger
    // slides on); only arriving at speed is a blow.
    if (body.py >= 0 && ay > 0 && body.vy >= 0) { ay = 0; body.vy = 0; }
    if (body.py <= room.y0 && ay < 0 && body.vy <= 0) { ay = 0; body.vy = 0; }
    if (body.px >= room.x1 && ax > 0 && body.vx >= 0) { ax = 0; body.vx = 0; }
    if (body.px <= room.x0 && ax < 0 && body.vx <= 0) { ax = 0; body.vx = 0; }
    body.vx += ax * dt; body.vy += ay * dt;
    body.px += body.vx * dt; body.py += body.vy * dt;
    // A hand sets it down dead; let go, it keeps a fifth of its speed, while that is still a bounce.
    e = held || reduceMotion ? 0 : BODY.bounce;
    if (body.py > 0) {
      v = body.vy; body.py = 0;
      body.vy = v * e > BODY.bounceMin ? -v * e : 0;
      body.air = false;
      if (v > BODY.hitMin) { bodyHit(0, 1, v); hy = true; }
    } else if (body.py < room.y0) {
      v = -body.vy; body.py = room.y0;
      body.vy = v * e > BODY.bounceMin ? v * e : 0;
      if (v > BODY.hitMin) { bodyHit(0, -1, v); hy = true; }
    }
    if (body.px > room.x1) {
      v = body.vx; body.px = room.x1;
      body.vx = v * e > BODY.bounceMin ? -v * e : 0;
      if (v > BODY.hitMin) { bodyHit(1, 0, v); hx = true; }
    } else if (body.px < room.x0) {
      v = -body.vx; body.px = room.x0;
      body.vx = v * e > BODY.bounceMin ? v * e : 0;
      if (v > BODY.hitMin) { bodyHit(-1, 0, v); hx = true; }
    }
    // What the sand feels of this at the glass's true size: its acceleration
    // as it really moved (a blow's own share comes through bodyHit instead,
    // and free fall is felt at the sand's scale: see composeField).
    body.ax = hx ? 0 : (body.vx - vx0) / dt;
    body.ay = hy || flying ? 0 : (body.vy - vy0) / dt;
    if (!held && body.px * body.px + body.py * body.py < 0.25 &&
        body.vx * body.vx + body.vy * body.vy < 25) {
      body.px = body.py = body.vx = body.vy = 0;          // home, to within half a pixel
    }
    if (held && catching && body.vx * body.vx + body.vy * body.vy < BODY.stopV * BODY.stopV) regrip();
    if (grab && grab.ride && performance.now() > grab.ride) stopRide(grab);     // it was no flick: the finger stops it
    if (rot !== 'none') turnStep(dt);
    syncMode();
  }

  /**
   * The finger has stopped the glass it caught. From here it simply holds
   * it, from where the glass and the finger now are, so it stays put under
   * a still finger and follows the finger as soon as it moves.
   */
  function regrip() {
    catching = false;
    flip.grabAngle = sim.angle;
    body.tx = body.px; body.ty = body.py;
    if (grab && grab.kind === 'move') anchorMove(grab);
    else fingStart(performance.now(), sim.angle, 0);
  }

  function turnStep(dt) {
    var th = sim.angle, prev = th, w = body.w, a, wm = BODY.wMax;
    if (rot === 'script' || rot === 'ease') {
      // The Flip button's unhurried half turn (and, with Reduce Motion, letting go).
      // Its rate comes from the steps themselves, so the sand feels it turn.
      flip.prog += dt * 1000 / flip.dur;
      if (flip.prog >= 1) {
        if (flip.to !== 0) swapEnds();
        if (flip.active) endTurn(); else endNudge();
        return;
      }
      var p = flip.prog;
      var e = flip.easeOut ? 1 - Math.pow(1 - p, 3)
                           : (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
      th = flip.from + (flip.to - flip.from) * e;
      w = (th - prev) / dt;
    } else if (rot === 'held' && catching) {
      // Caught while it turned: the finger's grip slips until the glass has
      // stopped, so it stops where it is and stays there (a spring anchored
      // where the finger first touched would swing it back).
      w *= Math.exp(-dt / BODY.catchTau);
      th += w * dt;
      flip.grabAngle = th;
    } else if (rot === 'held') {
      // follows the finger with some weight
      a = BODY.tw * BODY.tw * (flip.grabAngle - th) - 2 * BODY.tz * BODY.tw * w;
      w += a * dt;
      if (w > wm) w = wm; else if (w < -wm) w = -wm;
      th += w * dt;
      a = lamNow * w * w * sim.geo.HB / sim.G;        // how hard this presses the sand on the domes, g
      if (a > flickPeak) flickPeak = a;
    } else if (rot === 'free') {
      // coasting: drag, plus a little dry friction ...
      w += (-w / BODY.tau - (w > 0 ? BODY.mu : -BODY.mu)) * dt;
      if (w > wm) w = wm; else if (w < -wm) w = -wm;
      // ... and the skater effect: as the sand is flung outward the glass slows
      var I = inertia();
      if (inertia0 > 0 && I > 0) w *= inertia0 / I;
      inertia0 = I;
      th += w * dt;
    } else {
      // the detent sets it down on the end it was heading for
      a = BODY.dw * BODY.dw * (body.td - th) - 2 * BODY.dz * BODY.dw * w;
      w += a * dt;
      th += w * dt;
    }
    if (!flip.active && (th > BODY.turnAt || th < -BODY.turnAt)) beginTurn(false, true);
    // past half a turn the glass is simply the other way up
    if (rot === 'held' || rot === 'free') {
      if (th > Math.PI) { swapEnds(); th -= Math.PI; flip.grabAngle -= Math.PI; fingTurned(-Math.PI); passBuzz(); }
      else if (th < -Math.PI) { swapEnds(); th += Math.PI; flip.grabAngle += Math.PI; fingTurned(Math.PI); passBuzz(); }
    }
    sim.angle = th; body.theta = th; body.w = w; flip.spin = w;
    if (catching && rot === 'held' && w < BODY.stopW && w > -BODY.stopW) regrip();
    if (rot === 'free') {
      if (w < BODY.wFree && w > -BODY.wFree) enterDetent();
    } else if (rot === 'detent') {
      var d = th - body.td;
      if (d < 0.002 && d > -0.002 && w < 0.05 && w > -0.05) {
        if (body.td > 1 || body.td < -1) swapEnds();
        if (flip.active) endTurn(); else endNudge();
      }
    }
  }
  /** A nudge that never became a turn has sprung back: nothing to undo but the angle. */
  function endNudge() {
    sim.angle = 0; sim.flipping = false;
    body.theta = 0; body.w = 0;
    rot = 'none';
  }

  /** True while the glass is still moving on its own: a touch now catches it. */
  function bodyMoving() {
    if (rot === 'free' || rot === 'detent' || rot === 'ease' || body.w > 0.5 || body.w < -0.5) return true;
    return !held && (body.px * body.px + body.py * body.py > 1 || body.vx * body.vx + body.vy * body.vy > 25);
  }
  /** True while the body needs stepping. */
  function bodyBusy() {
    return rot !== 'none' || held || body.px !== 0 || body.py !== 0 || body.vx !== 0 || body.vy !== 0;
  }

  /* ---- what the sand feels ------------------------------------------ */
  // Every inertial effect enters at the strength it would have on a real
  // glass of the size this one appears on screen: the phone's own motion,
  // the glass's on-screen acceleration, and its turning (centrifugal and
  // Euler × λ, Coriolis × √λ inside the sim).
  var mo = { x: 0, y: 0, z: 0, w: 0, wf: 0, rms: 0, armed: false, live: false };
  var moP = { x: 0, y: 0, z: 0, w: 0, wf: 0, rms: 0, armed: false, live: false };
  var ALPHA_K = 1 - Math.exp(-DT / 0.04);      // the turn's rate of change, smoothed over 40 ms
  var alLP = 0, wPrev = 0, lamNow = 0, kfNow = 1, feltX = 0, feltY = 0;

  /** The felt field for the next physics step at time tS (ms, performance.now()), into the sim. */
  function composeField(tS) {
    var rho = sim.angle + grav.base, c = Math.cos(rho), s = Math.sin(rho);
    var mx = 0, my = 0, mz = 0, mw = 0;
    if (grav.on && motion.seenMotion) {
      motion.sample(tS, mo);
      mx = mo.x; my = mo.y; mz = mo.z;
      var tw = mo.w, wf = mo.wf;
      if (reduceMotion) {
        // gentler: half as strong, and never enough to lift the bed or crack the glass
        mx *= 0.5; my *= 0.5;
        var m = Math.sqrt(mx * mx + my * my);
        if (m > 0.8) { mx *= 0.8 / m; my *= 0.8 / m; }
        mz *= 0.5;
        if (tw > 6) tw = 6; else if (tw < -6) tw = -6;
        if (wf > 6) wf = 6;
      }
      mw = tw + wf;
    }
    // the glass accelerating one way pushes its sand the other (g, page frame);
    // a blow pushes it for a moment more (bodyHit), and while the glass falls
    // freely its sand falls with it, all but weightless
    var fx = mx - K_DRAG * KPX * body.ax + body.jx, fy = my - K_DRAG * KPX * body.ay + body.jy;
    // (Real sand plays the glass's motion to its sand itself, as the lab does (realsand/felt.mjs:
    // live by default): it takes it before the free fall, unturned, with the turn rho)
    if (real) real.feel(tS, fx, fy, body.air, rho);
    if (body.air) fy -= 0.9;
    var G = sim.G;
    var w = body.w + mw;
    alLP += ((w - wPrev) / DT - alLP) * ALPHA_K;
    wPrev = w;
    var al = alLP > 300 ? 300 : (alLP < -300 ? -300 : alLP);
    sim.setMotion(G * (fx * c + fy * s), G * (-fx * s + fy * c), w, al, lamNow, mz);
    // The sand was moving across the screen with the glass and keeps that speed when the
    // glass is stopped or snatched away: its beds slide on (sand/sim.js setCarry). In the
    // glass's own cells, not as a g-ratio: the sand lives in slow motion, the hand does not.
    // (while it falls freely its sand is weightless already, above: not twice)
    var kx = reduceMotion ? 0 : -body.ax / room.px, ky = reduceMotion || body.air ? 0 : -body.ay / room.px;
    sim.setCarry(kx * c + ky * s, -kx * s + ky * c);
  }

  /* ======================================================================
   *  Pour (+ Sand)
   * ==================================================================== */
  var POUR_RATE = 620 * fine2;       // grains per second while held
  var pour = { held: false, until: 0, acc: 0, warned: false, active: false };

  function handlePour(now, dtMs) {
    pour.active = false;
    if (!(pour.held || now < pour.until) || flip.active || resetting || seq.gap) return;
    // In a rest the glass stands with its sand below until the next round: none is poured (from 1.25.0)
    if (resting()) {
      if (!pour.warned) { pour.warned = true; toast(lastRest() ? 'Resting until time is up' : 'Resting until the next round'); buzz(30); }
      return;
    }
    // A glass that waits with its sand all below (turned over while it waited), or is paused so (paused
    // before a grain fell, then turned over), shows the whole time it will run once turned over
    // (waitingMs; a pause between two phases of a sequence has returned above): sand poured in above
    // now would only take that away from it, and run first (until 1.22.1 such a glass read 00:00.0,
    // and a pinch went in above, the readout rising to that sand's 00:08.0 on a 5-minute glass). It
    // says so, once a hold, as a full glass does. A finished glass ('done') is given sand as ever.
    if ((T.state === 'idle' || T.state === 'paused') && T.rem <= 0) {
      if (!pour.warned) { pour.warned = true; toast('Turn the glass over to add sand'); buzz(30); }
      return;
    }
    pour.acc += POUR_RATE * Math.min(dtMs, 50) / 1000;
    var n = pour.acc | 0;
    if (!n) { pour.active = true; return; }
    pour.acc -= n;
    var made = sim.pour(n);
    if (made) {
      pour.active = true;
      // more sand above the neck = more time on the clock
      T.rem = remAt(topAt(T.rem) + made);
      if (T.state === 'done') setState('paused');
      sim.quiet = 0;
    } else if (!pour.warned) {
      pour.warned = true;
      toast('The glass is full');
      buzz(30);
    }
  }

  /*
   * A glass with no room for more sand says so on its Sand button: it reads "Full" (a tap still
   * says "The glass is full"). A 60-minute glass of a shape that holds less under its neck is
   * full from the start (sim.maxTotal is its fill); any glass is once poured to the brim.
   */
  var sandFull = false, sandWord = btnSand.querySelector('span');
  function showSandRoom() {
    var full = sim.total >= sim.maxTotal;
    if (full === sandFull) return;
    sandFull = full;
    btnSand.classList.toggle('full', full);
    btnSand.setAttribute('aria-label', full ? 'The glass is full' : 'Add sand. Hold to pour.');
    if (sandWord) sandWord.textContent = full ? 'Full' : 'Sand';
  }

  /* ======================================================================
   *  Real motion (optional)
   *
   *  The sand feels what the phone feels. Lean it and the piles slump; lay
   *  it on its side and the flow stops; turn it over and the other bulb
   *  becomes the top; walk and the thread sways; shake it and the beds lift
   *  and land; twist it and the sand sloshes. One permission covers it all.
   * ==================================================================== */
  function wrapPi(a) {
    while (a > Math.PI) a -= 2 * Math.PI;
    while (a <= -Math.PI) a += 2 * Math.PI;
    return a;
  }

  var motionWatch = 0, waitTimer = 0, askSeq = 0, btnMotion = $('btn-motion');

  function motionOff(msg) {
    askSeq++;                                     // an answer still on its way no longer counts
    clearTimeout(motionWatch); clearTimeout(waitTimer); btnMotion.hidden = true;
    motion.stop();
    grav.on = false; grav.target = 0; grav.seen = false;
    settings.tilt = false; optTilt.checked = false; save();
    if (msg) toast(msg);
  }
  function motionGo() {
    motion.start();
    grav.on = true;
    settings.tilt = true; optTilt.checked = true; save();
  }
  /** Some devices grant access but never report a reading. */
  function watchMotion(loud) {
    clearTimeout(motionWatch);
    motionWatch = setTimeout(function () {
      if (grav.on && !motion.seenOrient) motionOff(loud ? 'No motion data from this device' : '');
    }, 2500);
  }
  /** Ask for motion access. Must run inside a tap: the request goes out before anything else. */
  function askMotion() {
    var req, my = ++askSeq;
    try { req = motion.request(); } catch (e) { motionOff('Motion access is unavailable'); return; }
    req.then(function (r) {
      if (my !== askSeq) return;                 // switched off (or asked again) meanwhile
      if (r === 'granted') { btnMotion.hidden = true; motionGo(); watchMotion(true); }
      else if (r === 'denied') motionOff('Motion access was declined. Allow it in Settings to use this.');
      else motionOff('Motion is not available on this device');
    }, function () {
      if (my === askSeq) motionOff('Motion access is unavailable');
    });
  }
  /**
   * Real motion was left on. An iPhone forgets the permission whenever the
   * app is closed, and only a tap may ask for it again. The app does not
   * spring that question on the first tap that comes along: a small tilt
   * button waits in the top bar and asks when it is tapped. Left alone, the
   * glass simply stands still this time, and Real motion stays switched on
   * for the next. Where the site is still allowed (the same session, a
   * reload) the readings arrive unasked and the button never shows.
   */
  function awaitMotion() {
    if (!grav.on || motion.seenOrient || motion.seenMotion) return;
    btnMotion.hidden = false;
    if ((settings.hintMotion | 0) < 3) {
      settings.hintMotion = (settings.hintMotion | 0) + 1; save();
      toast('Real motion: tap the tilt icon to allow it', 4200);
    }
  }
  // The question must go out from inside a real tap. The button's click may reach it by way
  // of its haptic label, so the lifting finger is listened for as well (once a tap).
  var motionTapAt = 0;
  function motionTap(e) {
    if (btnMotion.hidden || !e.target || !btnMotion.contains(e.target)) return;
    var now = performance.now();
    if (now - motionTapAt < 700) return;
    motionTapAt = now;
    askMotion();
    buzz(8);
  }
  ['pointerup', 'touchend', 'click'].forEach(function (t) { window.addEventListener(t, motionTap, true); });

  /** The Real motion switch. fromUser: inside the switch's click, where a prompt may be shown. */
  function setMotion(on, fromUser) {
    askSeq++;
    clearTimeout(motionWatch); clearTimeout(waitTimer); btnMotion.hidden = true;
    if (!on) { motionOff(''); return; }
    if (!window.DeviceMotionEvent && !window.DeviceOrientationEvent) {
      motionOff(fromUser ? 'Motion is not available on this device' : '');
      return;
    }
    if (fromUser) {
      if (motion.needsPermission) { optTilt.checked = true; askMotion(); }
      else { motionGo(); watchMotion(true); }
      return;
    }
    // At start-up with the switch left on: listen without asking (and keep the switch on).
    motionGo();
    if (motion.needsPermission) {
      waitTimer = setTimeout(awaitMotion, 1000);
    } else watchMotion(false);
  }

  /**
   * Which way the glass leans, from the phone's motion: the one place that decides it (the replay
   * suites run this same function, read from this file: tools/test/lib/replay-offline.js; what
   * comes to read the glass's pose reads it here). `m`: the motion (motion.js: heading, flat);
   * `held`: the heading the glass leans to now (grav.target); `base`: 0, or π while the clock has
   * the glass turned over (tiltSwap). Returns the heading for it, radians on the screen (0: down
   * the screen):
   *  - lying flat, or nearly (m.flat; motion.js: flatIn, flatOut, flatHold), the phone says little
   *    of which way is up, and the glass stands: upright, or turned over as the clock has it (base),
   *    never left on its side and never turned over by it, so a running glass on a phone rolled
   *    face down keeps time; and a new glass on a flat phone (base 0) stands upright (until 1.22.1
   *    the heading it last had was kept: rolled face down, a glass lay on its side, its clock still,
   *    and a glass made new took the heading of the one before, turned over, and was turned over);
   *  - held, the heading, once it is known (a finite number);
   *  - else as it was.
   */
  function gravTarget(m, held, base) {
    if (m.flat) return base;
    var hd = m.heading;
    return hd === hd && hd !== Infinity && hd !== -Infinity ? hd : held;
  }

  /*
   * The lean: sim.tilt, the way gravity points in the glass, rad from the glass's own upright,
   * from the heading gravTarget gives. It is the phone's heading as nearly as the readings tell
   * it, with no delay of its own while the phone turns:
   *
   *  - A heading that is only read is eased in over LEAN.tau, as it always was: a heading read
   *    is all there is to go on when the glass is picked up off the table, when Real motion is
   *    switched on or off, and for the sensors' noise and a hand's tremor, which that easing has
   *    always kept out of the sand.
   *  - But the phone says how far it has turned (motion.js turning: the heading's own travel,
   *    reading by reading), and what the phone has turned by the lean turns by at once: the
   *    easing is behind a turning phone by what it turned in the last tenth of a second
   *    (lean.l), which is known and is given back. And the heading, a reading old when a frame
   *    meets it, is carried on by the rate it turns at to the frame's own time (and LEAN.ahead
   *    further, where that is set). A turn that has carried the heading less than LEAN.still is
   *    a tremor and counts for nothing; one well past it counts in full (at 5 degrees a second
   *    a fifth of it, from 20 all of it: a slow turn is behind by 0.4 degrees at most).
   *  - Standing straighter than LEAN.zone, the glass stands straight and its sand sleeps; and
   *    it leaves the upright from nothing (not with a step, which the sand would answer with a
   *    start), caught up with the phone by three times the zone. Once it has caught up the zone
   *    is gone (a glass rocked through the upright is not held there on its way) until the
   *    glass has stood straight again for LEAN.back.
   *
   * Until this the lean was the heading eased over 100 ms whatever the phone did, once a frame:
   * 94 ms behind a phone turning steadily (8.5 degrees at 90 degrees a second), half way to a
   * new heading after 68 ms and nine tenths after 224. Measured, with what it is now (0 ms, and
   * 4 and 8 ms), by tools/test/motion-latency.test.js.
   */
  var LEAN = {
    tau: 100,                        // ms: a heading that is only read is eased in over this ...
    tauOff: 240,                     // ms: ... and over this with no sensor reporting (Real motion off, or no reading yet)
    // ... and where the heading read is all but where the lean already is, over up to this: what is
    // left there is the sensors' noise and the hand's tremor (within LEAN.quiet of it: half way
    // between the two times; three times as far, 105 ms). A phone that turns is not slowed by it
    // (what the easing is behind by is given back), and a heading that has moved away is eased
    // in as fast as ever; but Real sand wakes, and goes to full power, when the lean it is given
    // changes by 0.15 degrees within 50 ms (realsand/modes.mjs), and a hand's tremor of 0.15
    // degrees, with the sensors' noise, left 0.07 degrees of that in a lean eased over 100 ms
    // (0.10 in the lean-in band). It leaves 0.05 (0.08): motion-latency, G.
    tauStill: 200,
    quiet: 0.004,                    // rad (0.23°)
    still: 0.012,                    // rad (0.7°): a turn that has carried the heading less than this is a hand's tremor
    // ms: how far past the frame's own time the lean is carried, on the rotation rate (motion.js
    // turning). None. A frame is seen a frame later at the soonest, and 1000 / 60 here puts a
    // steadily turning phone's lean where that frame shows it (17 ms ahead of the frame's time
    // in place of 0, motion-latency B), but a turn that ends hard is then carried past its end:
    // by 4 degrees for a frame after 20 degrees turned in 80 ms, where it is 0.8 now; and Real
    // sand uses nothing of a frame that is later than the frame's own time, which motion-latency
    // (G) holds this to. To be judged on a phone, with the engine.
    ahead: 0,
    zone: 0.03,                      // rad (1.7°): standing straighter than this, the glass stands straight ...
    back: 300                        // ms: ... once it has stood so for this long
  };
  var lean = {
    s: 0,                            // the heading as eased in (rad on the screen, as grav.target)
    l: 0,                            // what that is behind by, from the phone's own turn (rad)
    o: LEAN.zone,                    // the zone about the upright still in force (rad): LEAN.zone standing, 0 once the lean has caught up
    turned: NaN,                     // motion.js's count of the phone's turning when it was last read (NaN: not being read)
    out: 0,                          // the lean last given to the sand
    n: 0, q: [0, 0, 0, 0, 0, 0]      // this frame's leans, one for each 120 Hz step it may take (stepLean), the last for the frame's own time
  };
  var turnNow = { turned: 0, ahead: 0 };

  /**
   * The lean at time t (ms), dtMs after the one before (the replay suites run this same function,
   * read from this file: tools/test/lib/replay-offline.js). `m`: the motion (motion.js: turning,
   * flat); `want`: the heading to lean to (gravTarget's; 0 with Real motion off); `base`: 0, or π
   * while the clock has the glass turned over; `live`: the sensor reports; `calm`: Reduce Motion,
   * which follows as gently as it always did (eased, nothing carried, the zone as it stands).
   */
  function leanTo(m, t, dtMs, want, base, live, calm) {
    var L = LEAN, tn = turnNow, by = 0, on = 0, d = wrapPi(want - lean.s), k, g, u, a, o;
    // how fast the heading read is eased in: slower the nearer it already is (LEAN.tauStill)
    a = d / L.quiet;
    k = 1 - Math.exp(-dtMs / (live ? L.tau + (L.tauStill - L.tau) / (1 + a * a) : L.tauOff));
    if (live && !calm && !m.flat) {
      m.turning(t, L.ahead, tn);
      by = tn.turned - lean.turned;          // what the phone has turned by since the last step (none: no new reading)
      lean.turned = tn.turned;
      on = tn.ahead;
      if (!(by > -1 && by < 1)) by = 0;      // (the first asked for, or no number)
      if (!(on > -1 && on < 1)) on = 0;
    } else lean.turned = NaN;
    // What the easing is behind by: grown by the phone's turn, and shrunk as the easing catches
    // up, so that the two together are the heading read, exactly, while it turns.
    g = lean.l;
    lean.l = (1 - k) * (lean.l + by);
    if (by === 0 && lean.l < 1e-7 && lean.l > -1e-7) lean.l = 0;
    // How much of it is a turn: none of a tremor, all of a turn well past one. (Judged over two
    // steps: the phone's turn comes with each reading, every other step, and is spent between.)
    g = 0.5 * (g + lean.l) / L.still; g *= g; g *= g;
    g = g / (1 + g);
    // The heading read, eased in (the last fortieth of a degree at once, so that it ends) ...
    if (d > 0.0004 || d < -0.0004) lean.s = wrapPi(lean.s + d * k);
    else lean.s = wrapPi(want);
    // ... with what the easing is behind by given back, and the turn since the heading was read.
    u = wrapPi(wrapPi(lean.s + base) + g * (lean.l + on));
    // Standing straight: let the sand sleep. Leaving it, the lean comes in from nothing and has
    // caught up with the phone by three times the zone (5.2°); from there on there is no zone.
    a = u < 0 ? -u : u; o = lean.o;
    if (calm) o = L.zone;
    else if (a < L.zone) { o += L.zone * dtMs / L.back; if (o > L.zone) o = L.zone; }
    else if (a >= 3 * o) o = 0;
    lean.o = o;
    if (a < 3 * o) u = a <= o ? 0 : (u < 0 ? -1.5 : 1.5) * (a - o);
    return u;
  }

  /** Held the other way up: the lower bulb is the top now. */
  function tiltSwap() {
    var was = T.state, there = remAt(sim.total - sim.nTop);
    sim.completeFlip();
    grav.base = grav.base ? 0 : Math.PI;
    sim.tilt = wrapPi(sim.tilt + Math.PI);
    lean.out = sim.tilt; lean.n = 0;         // (the same heading, from the other end: this frame's steps keep it)
    if (!resting()) T.rem = there;
    applyBody(0);
    buzz(18);
    // (the phone's turn starts nothing: in a running rest it is back to work, running, as Flip is; in a paused one, paused: seqSwapped)
    setState(seqSwapped(stateAfterSwap(was, false), was === 'paused'));
  }

  var tiltOver = 0;
  /**
   * Once a frame: which way the glass leans (gravTarget), the lean for each step the frame may
   * take, up to the frame's own time and never past it (leanTo: the steps take theirs in
   * stepLean), and the phone's turn of the glass (tiltSwap). The sand is woken in every frame in
   * which its lean changes, with the frame's own lean already its tilt: Real sand judges by that
   * call how far the lean has gone, and wakes or goes to full power on it (realsand/modes.mjs:
   * 0.15 degrees within 50 ms), so what a hand at rest leaves in the lean is held well under
   * that (motion-latency, G).
   */
  function stepGravity(dtMs, now) {
    if (!btnMotion.hidden && (motion.seenOrient || motion.seenMotion)) btnMotion.hidden = true;   // allowed already: nothing to ask
    if (grav.on) {
      grav.target = gravTarget(motion, grav.target, grav.base);   // (a phone lying flat, or nearly: the glass stands)
      grav.seen = motion.seenOrient;
    }
    var want = grav.on ? grav.target : 0, live = grav.on && motion.seenOrient;
    // (set from elsewhere: a new glass stands straight. The lean goes on from where it was put.)
    if (sim.tilt !== lean.out) {
      lean.s = wrapPi(sim.tilt - grav.base); lean.l = 0; lean.turned = NaN;
      lean.o = sim.tilt < LEAN.zone && sim.tilt > -LEAN.zone ? LEAN.zone : 0;
    }
    var m = Math.round(dtMs / STEP_MS), i, t;
    if (m < 1) m = 1; else if (m > MAX_STEPS) m = MAX_STEPS;
    var moved = false;
    for (i = 0; i < m; i++) {
      t = lean.q[i] = leanTo(motion, now - (m - 1 - i) * STEP_MS, dtMs / m, want, grav.base, live, reduceMotion);
      if (t !== sim.tilt) moved = true;
    }
    lean.n = m;
    if (moved) { sim.tilt = t; sim.wakeAll(); }
    lean.out = t;
    // Turned over, and held so for a moment (a shake or a glitch is not a turn):
    // the other bulb becomes the top.
    var over = !flip.active && !resetting && !held && rot !== 'held' &&
               (sim.tilt > 1.75 || sim.tilt < -1.75);
    if (!over) tiltOver = 0;
    else if (!tiltOver) tiltOver = now;
    else if (now - tiltOver >= 200) { tiltOver = 0; tiltSwap(); }
  }
  /**
   * The lean of one physics step, `left` more of which follow it in this frame: the frame's last
   * step is given the lean of the frame's own time, the ones before it those of the steps before.
   */
  function stepLean(left) {
    var i = lean.n - 1 - left;
    if (lean.n) sim.tilt = lean.q[i < 0 ? 0 : i];
  }

  /* ======================================================================
   *  Frame loop
   * ==================================================================== */
  var PERF_N = 600;
  var perf = {
    frameMs: new Float32Array(PERF_N),      // JS work per frame
    simMs: new Float32Array(PERF_N),        // ... of which physics steps
    drawMs: new Float32Array(PERF_N),       // ... of which drawSand
    intervalMs: new Float32Array(PERF_N),   // time between frames
    i: 0,                                    // next slot
    quality: 2, emaSim: 0
  };
  var gov = { hi: 0, top: 0, low: 0 };

  /**
   * Keep the frame within budget on slower phones: when the physics alone
   * takes too long for a second, lighten it (fewer sweeps, less spray);
   * when it has been cheap for three seconds, give one level back.
   */
  function governor(simMs, dtMs) {
    if (dtMs > 100) dtMs = 100;
    perf.emaSim += (simMs - perf.emaSim) * (1 - Math.exp(-dtMs / 300));
    var e = perf.emaSim, q = sim.quality;
    gov.hi = e > 4.5 ? gov.hi + dtMs : 0;
    gov.top = e > 6 ? gov.top + dtMs : 0;
    gov.low = e < 3 ? gov.low + dtMs : 0;
    if (gov.top >= 1000 && q > 0) q = 0;
    else if (gov.hi >= 1000 && q > 1) q = 1;
    else if (gov.low >= 3000 && q < 2) { q++; gov.low = 0; }
    sim.quality = q;
    perf.quality = q;
  }

  function frame(now) {
    requestAnimationFrame(frame);
    var t0 = performance.now();
    var dtMs = now - lastFrame;
    lastFrame = now;
    if (dtMs <= 0) return;
    showSandRoom();
    // Real sand has drawn its first frame: it takes over between two frames, in a quiet one (not
    // inside a Reset's sweep, a turn, a pour, or while a hand has the glass or it moves on its own:
    // the engine's bed settled upright, and the cross-fade must not join a bed that has slid)
    if (realDue && !sweep && !resetting && !flip.active && !pour.active && !bodyBusy() && (!realEng || realEng.ready)) handover('gpu');

    tickClock();
    ringsStep();
    if (sweep) stepSweep(now);
    if (seq.gap) seqTurn();
    handlePour(now, dtMs);
    stepGravity(Math.min(dtMs, 100), now);    // (the phone's heading, and the lean of each step to come)
    updateMend(now);

    // (in a rest the glass stands: no sand is timed; a few grains still above as it began fall through)
    var standing = resting();
    var running = T.state === 'running' && !flip.active && !sweep && !standing;
    var draining = (T.state === 'done' || (standing && T.state === 'running')) && sim.nTop > 0 && !flip.active && !sweep;

    // how many grains the clock says should still be above the neck
    var target = sim.nTop;
    if (running) {
      var ideal = topAt(T.rem);
      var fade = (T.rem - T.tailMs - 1200) / 3000;
      if (fade > 0) {
        // Sand does not pour like water. The stream breathes and pulses as
        // air trades places with it through the neck. These swings average
        // to zero and fade out before the end, so the clock stays exact.
        if (fade > 1) fade = 1;
        var ts = now / 1000;
        ideal += T.rate * fade * (
          0.113 * Math.sin(ts * 1.95 + 1.3 * Math.sin(ts * 0.37)) +     // slow breathing, ±22 %
          0.022 * Math.sin(ts * 11.9 + 1.1 * Math.sin(ts * 1.7)) +      // pulses near 2 Hz, ±26 %
          0.007 * Math.sin(ts * 28.9 + 0.5));                           // fine flutter, ±20 %
      }
      target = Math.ceil(ideal - 1e-7);
      if (target < 0) target = 0;
    } else if (draining) {
      target = 0;
    }
    sim.gateOpen = running || draining;
    sim.deepRelease = draining || (running && T.rem <= 0);
    sim.targetTop = target;
    sim.topSweeps = running ? Math.min(6, Math.floor(T.rate / fine2 / 260)) : 0;
    // Shaken, the neck stutters and falls behind. While that is recent, a
    // backlog drains as a slightly thicker thread, never as a clump.
    var motionRecent = motionRecentNow = now - lastMotionAt < 2000;
    sim.relCap = motionRecent ?T.rate * DT * (3 + 20 * Math.max(0, 1 - (T.rem - T.tailMs) / 5000)) : 0;
    // only sustained, hard real shaking of the phone can crack the glass; its swings count
    // whichever way it is shaken (motion.js counts them from all three axes)
    sim.damageArmed = grav.on && motion.armed && !reduceMotion;
    if (grav.on) sim.shake(motion.takeSwings());
    sim.spinArmed = rot === 'free' || rot === 'held' || rot === 'detent';   // spun by hand
    sim.reduced = reduceMotion;
    // the rotational terms at the glass's true size on screen
    lamNow = renderer.scale * zoomK() * kfNow * MM_PER_PX * 1e-3 * sim.G / 9.81;

    var felt = false;
    feltX = feltY = 0;
    if (grav.on && motion.seenMotion) {
      motion.sample(now, moP);
      feltX = moP.x; feltY = moP.y;
      felt = moP.x !== 0 || moP.y !== 0 || moP.z !== 0 || moP.w !== 0 || moP.wf !== 0;
    }

    var active = running || draining || flip.active || pour.active || dirty || sim.isActive() ||
                 bodyBusy() || spill.active || renderer.animating || felt || sweep;
    var simMs = 0, drawMs = 0;
    if (active) {
      drainDamage(now);                         // events from outside a frame (a forced crack, a mend)
      sim.beginFrame();
      dmgSeen = 0;
      if (sim.gateOpen && (back || !motionRecent)) {
        // the tab was asleep and the clock ran on: catch up without flight
        // (never while the glass was just shaken: that lag is re-timed instead)
        var owed = sim.nTop - target;
        var cap = back ? Math.max(12, T.rate * 0.4) : Math.max(400, T.rate * 1.2);
        if (owed > cap) sim.fastForward(owed - Math.min(30, Math.ceil(cap * 0.5)));
      }
      acc += Math.min(dtMs, 100);
      var n = 0, tS = now - acc, s0 = performance.now(), left = 0, rest = acc;
      // (how many steps this frame takes: the last one takes the lean of the frame's own time, whatever the accumulator has left)
      while (rest >= STEP_MS && left < MAX_STEPS) { rest -= STEP_MS; left++; }
      while (acc >= STEP_MS && n < MAX_STEPS) {
        tS += STEP_MS;
        left--;
        stepBody(DT);
        stepLean(left);
        composeField(tS);
        sim.step();
        if (sim.motionActive()) lastMotionAt = now;
        acc -= STEP_MS; n++;
      }
      if (n === MAX_STEPS) acc = 0;
      var s1 = performance.now();
      simMs = s1 - s0;
      if (real) real.submit(now);               // Real sand: this frame's substeps and its picture, on the GPU
      else renderer.drawSand(sim.angle + show.ot + sim.tilt);    // (the angle of this frame, as the glass is drawn: the sunlit sand's key stays in the room at a swap too)
      drawMs = performance.now() - s1;
      dirty = false;
    }
    if (real) watchReal(dtMs);                  // Real sand: a graphics chip that no longer answers (the watchdog)

    back = false;
    drainDamage(now);
    drainEscapes();
    var landed = stepSpill(dtMs);
    applyBody(dtMs);
    if (flip.active) {
      var f = Math.min(1, Math.abs(sim.angle) / Math.PI);
      f = f * f * (3 - 2 * f);
      var from = seq.gap ? 0 : waitingMs(), to = turnedMs();
      // between two phases (from 00:00 to the next phase's whole time) a hand past half a turn has swapped the
      // glass already (swapEnds: T.rem then holds the ended phase's time, not to be shown) and the angle counts
      // from its other end: from there the roll runs back, the whole time at that end, 00:00 only if the hand
      // turns the glass back (until 1.22.1 the readout stepped to the ended phase's time at the swap, and back
      // to the next phase's as the glass landed)
      // (in a rest the same: from the rest's time to the next work's, and past the swap back from there)
      if ((seq.gap || standing) && flip.swapped) { var x = from; from = to; to = x; }
      flip.shown = from + (to - from) * f;
    }
    renderer.drawGlass(show.th + sim.tilt);              // reflections follow the room, not the glass (as it is drawn)
    renderer.syncDamage(show.th + sim.tilt, now);        // cracks glint as the glass turns
    feedAudio(dtMs / 1000, active, running, landed);
    maybeRetime(now, false);
    governor(simMs, dtMs);
    if (now - lastSave > 5000) { lastSave = now; if (T.state === 'running') saveSession(); }
    showTime(flip.active ? flip.shown : waitingMs());
    showEnds();
    updateZen(now);
    if (dbg) updateDebug(now, dtMs);
    if (dbgSand) updateSandDebug(now);

    var pi = perf.i;
    perf.frameMs[pi] = performance.now() - t0;
    perf.simMs[pi] = simMs;
    perf.drawMs[pi] = drawMs;
    perf.intervalMs[pi] = dtMs;
    perf.i = pi + 1 < PERF_N ? pi + 1 : 0;
  }

  /* ---- the body on screen -------------------------------------------- */
  var shownRot = '', shownAsm = '', shownLight = '', shownShadow = '', zkNow = 1, kfHold = 1;
  function zoomK() { return zkNow; }
  /** The smallest the glass ever needs to be to turn within the screen (at its diagonal). */
  function kfMinimum(lw, lh) {
    var dg = Math.sqrt(lw * lw + lh * lh);
    return Math.min(1, window.innerWidth * 0.97 / dg, window.innerHeight * 0.97 / dg);
  }
  /*
   * The glass as it is drawn. The glass itself follows the finger that holds it on a spring
   * (stepBody: 30 and 26 rad/s), 54 ms behind a finger carrying it and 63 ms behind one turning
   * it, and what the sand is pushed by, how hard it strikes the desk and how fast a flick leaves
   * it spinning are all that body's, and stay so. But it is drawn where the finger is: while a
   * finger carries it or turns it, its place and its turn on the screen are the finger's own at
   * the frame's time (fingAt: between the finger's two last events, or carried on from the last
   * by one event's spacing at most), never past the desk or an edge of the screen, and its turn
   * never more than SHOW.turn ahead of where the glass is turned to: its sand lies as that glass
   * has it, so a glass drawn ahead shows its sand turned by as much (12 degrees at most; all of
   * a finger's lead up to 185 degrees a second, 12 of the 47 degrees at 720).
   *
   * What it is drawn ahead by (show.ox, oy, ot) never steps. When a finger takes the glass, lets
   * it go or catches it, when it is thrown, flipped or made new, the offset of the moment is
   * kept and made up from there (show.rx, ry, rt), smoothly and from a standing start, over about
   * the spring's own lag (SHOW.tau: critically damped, so a glass let go while it moves keeps at
   * least 0.63 of its pace and never steps back). Left alone the drawn glass is the glass, to
   * the last digit. With Reduce Motion it always is.
   */
  var SHOW = {
    tau: 57,                         // ms: an offset is made up over about this (the carry's spring is 2ζ/ω = 57 ms behind)
    turn: 0.21,                      // rad (12°): the most the glass is drawn ahead of where it is turned to
    carry: 1,                        // past its last event the finger is taken to keep its pace for this many times its events' spacing
    gap: 150                         // ms: two events further apart than this are no pace
  };
  var show = {
    px: 0, py: 0, th: 0,             // the glass as drawn: its offset from home (page px) and its turn (as sim.angle)
    ox: 0, oy: 0, ot: 0,             // ... ahead of the glass itself by this
    mode: 0,                         // 0: drawn as it is; 1: where the finger carries it; 2: where the finger turns it
    rx: 0, ry: 0, rt: 0,             // what is still to be made up of an offset (px, rad) ...
    vx: 0, vy: 0, vt: 0              // ... and how fast it is being made up (a ms)
  };
  // The finger's way while it holds the glass: where it pulls the glass to (carried: page px from
  // home, x and y; turned: the angle it has turned it to, rad, as x) at the times of its own events.
  var fing = { t: [0, 0, 0, 0, 0, 0, 0, 0], x: [0, 0, 0, 0, 0, 0, 0, 0], y: [0, 0, 0, 0, 0, 0, 0, 0], n: 0, h: 0, heard: 0, x1: 0, y1: 0 };
  /**
   * When a finger's event was made, on the clock the frames step by: its own time where the
   * browser stamps it on that clock, as today's do (an event handed over late, on a busy
   * machine, is then still where the finger was when it made it); a stamp that is not of that
   * clock (in the future, or a quarter of a second old and more) is taken for now.
   */
  function madeAt(e) {
    var now = performance.now(), t = e.timeStamp;
    return t > 0 && t <= now && now - t < 250 ? t : now;
  }
  /** The finger takes hold (or holds anew) at (x, y), at t ms: its way begins there. (vx: it comes with a pace, a ms: rideOn.) */
  function fingStart(t, x, y, vx) {
    var k, v = vx || 0;
    fing.n = v ? 3 : 1; fing.h = fing.n - 1; fing.heard = performance.now();
    for (k = 0; k < fing.n; k++) { fing.t[k] = t - (fing.h - k) * 16; fing.x[k] = x - v * (fing.h - k) * 16; fing.y[k] = y; }
  }
  /** The finger is at (x, y) at t ms. (An event no later than the last takes its place.) */
  function fingPut(t, x, y) {
    var h = fing.h;
    if (!fing.n) { fingStart(t, x, y); return; }
    if (t > fing.t[h]) { h = fing.h = (h + 1) % 8; if (fing.n < 8) fing.n++; fing.t[h] = t; }
    fing.x[h] = x; fing.y[h] = y; fing.heard = performance.now();
  }
  /** Half a turn taken off the angles (swapEnds): the same way, counted from the other end. */
  function fingTurned(d) {
    for (var k = 0; k < 8; k++) fing.x[k] += d;
  }
  /**
   * Where the finger is at t ms, into fing.x1, y1: between the two events t lies between, or,
   * past its last event, carried on at the pace it had. The carrying is bounded as the phone's
   * turn is (motion.js turning): no faster than the stretch before and none where the two
   * disagree, a finger that is slowing taken to have slowed on since, one event's spacing at
   * most; and a finger not heard from for half as long again has stopped, so what it was carried
   * by is taken back, in twice that time, to where it was last heard from.
   */
  function fingAt(t) {
    var n = fing.n, h = fing.h, i = h, j, k = 0, d, u, vx, vy, ux, uy, m0, m1, a, q, cap;
    var T = fing.t, X = fing.x, Y = fing.y;
    if (t < T[h]) {
      while (k < n - 1 && T[i] > t) { i = (i + 7) % 8; k++; }
      j = (i + 1) % 8; d = T[j] - T[i];
      if (T[i] > t || !(d > 0)) { fing.x1 = X[i]; fing.y1 = Y[i]; return; }   // (before its first: there)
      u = (t - T[i]) / d;
      fing.x1 = X[i] + (X[j] - X[i]) * u; fing.y1 = Y[i] + (Y[j] - Y[i]) * u;
      return;
    }
    fing.x1 = X[h]; fing.y1 = Y[h];
    if (n < 3) return;
    i = (h + 7) % 8; j = (h + 6) % 8;
    d = T[h] - T[i]; u = T[i] - T[j];
    if (!(d > 0 && d <= SHOW.gap && u > 0 && u <= SHOW.gap)) return;
    vx = (X[h] - X[i]) / d; vy = (Y[h] - Y[i]) / d;
    ux = (X[i] - X[j]) / u; uy = (Y[i] - Y[j]) / u;
    m1 = vx * vx + vy * vy; m0 = ux * ux + uy * uy;
    if (!(vx * ux + vy * uy > 0)) return;
    // (a stretch's pace is that of its middle: a finger that is slowing has slowed on since, by half
    // as much again at its last event; one that is speeding up is taken no faster than it was seen to go)
    if (m1 < m0) { m0 = 1.5 - 0.5 * Math.sqrt(m0 / m1); if (m0 < 0) m0 = 0; vx *= m0; vy *= m0; }
    cap = SHOW.carry * d;
    a = t - T[h]; if (a > cap) a = cap;
    q = t - fing.heard - 1.5 * cap;          // silent for this long past what it may be
    if (q > 0) a *= q < 2 * cap ? 1 - q / (2 * cap) : 0;
    fing.x1 += vx * a; fing.y1 += vy * a;
  }
  /** The glass as it is drawn this frame (`show`), dtMs after the last. */
  function showPose(dtMs) {
    var mode = reduceMotion || catching ? 0 : (held ? 1 : (rot === 'held' ? 2 : 0));
    var lx = 0, ly = 0, lt = 0, w, e, x;
    if (mode === 1) {
      fingAt(lastFrame);
      x = fing.x1 < room.x0 ? room.x0 : (fing.x1 > room.x1 ? room.x1 : fing.x1); lx = x - body.px;
      x = fing.y1 < room.y0 ? room.y0 : (fing.y1 > 0 ? 0 : fing.y1); ly = x - body.py;
    } else if (mode === 2) {
      fingAt(lastFrame);
      lt = fing.x1 - sim.angle;
      if (lt > SHOW.turn) lt = SHOW.turn; else if (lt < -SHOW.turn) lt = -SHOW.turn;
    }
    if (mode !== show.mode) {
      // taken, let go, caught: what it was drawn ahead by is where it goes on from
      show.rx = show.ox - lx; show.ry = show.oy - ly; show.rt = show.ot - lt;
      show.vx = show.vy = show.vt = 0;
      show.mode = mode;
    } else if (show.rx || show.ry || show.rt) {
      w = 1 / SHOW.tau; e = Math.exp(-w * dtMs);
      x = show.vx + w * show.rx; show.rx = (show.rx + x * dtMs) * e; show.vx = (show.vx - w * x * dtMs) * e;
      x = show.vy + w * show.ry; show.ry = (show.ry + x * dtMs) * e; show.vy = (show.vy - w * x * dtMs) * e;
      x = show.vt + w * show.rt; show.rt = (show.rt + x * dtMs) * e; show.vt = (show.vt - w * x * dtMs) * e;
      if (show.rx < 0.02 && show.rx > -0.02 && show.ry < 0.02 && show.ry > -0.02) show.rx = show.ry = show.vx = show.vy = 0;
      if (show.rt < 2e-4 && show.rt > -2e-4) show.rt = show.vt = 0;
    }
    // (never past the desk or an edge of the screen, as the glass itself is not)
    x = body.px + lx + show.rx; x = x < room.x0 ? room.x0 : (x > room.x1 ? room.x1 : x);
    show.px = x; show.ox = x - body.px;
    x = body.py + ly + show.ry; x = x < room.y0 ? room.y0 : (x > 0 ? 0 : x);
    show.py = x; show.oy = x - body.py;
    show.ot = lt + show.rt; show.th = sim.angle + show.ot;
  }
  /** Place, turn and scale the glass on screen, once a frame: as it is drawn (showPose). */
  function applyBody(dtMs) {
    zkNow = app.classList.contains('zen') ? 1 : Z.k0;
    measureRoom();
    showPose(dtMs);
    var th = sim.angle, st = show.th, w = body.w < 0 ? -body.w : body.w, total = st + grav.base;
    var r = total ? 'rotate(' + total.toFixed(4) + 'rad)' : '';
    if (r !== shownRot) { rotor.style.transform = r; shownRot = r; }
    // pull back just enough that the turning vessel never clips the screen;
    // spinning fast, it holds its smallest size so it does not pump at 2ω
    var lw = R0.width * zkNow, lh = R0.height * zkNow, kf = 1;
    if (th) {
      var c = Math.abs(Math.cos(th)), s = Math.abs(Math.sin(th));
      var bw = c * lw + s * lh, bh = s * lw + c * lh;
      kf = Math.min(1, window.innerWidth * 0.97 / bw, window.innerHeight * 0.97 / bh);
    }
    if (w > 3) kfHold = kfMinimum(lw, lh);
    else if (kfHold < 1) {
      kfHold += (1 - kfHold) * (1 - Math.exp(-dtMs / 250));
      if (kfHold > 0.9999) kfHold = 1;
    }
    kfNow = kf < kfHold ? kf : kfHold;
    // (the glass's true size on screen is that of the glass as it is turned, kfNow; drawn ahead of
    // that, it is pulled back by what the turn it is drawn at needs, if that is more)
    // (the lines above are as the light lab has them transcribed, lab/light/engine/pose.js: light-unit
    // holds them to it, so the drawn turn's box has names of its own)
    var kd = kfNow;
    if (st !== th && st) {
      var dc = Math.abs(Math.cos(st)), ds = Math.abs(Math.sin(st));
      kd = Math.min(kd, window.innerWidth * 0.97 / (dc * lw + ds * lh), window.innerHeight * 0.97 / (ds * lw + dc * lh));
    }
    var zx = show.px / zkNow, zy = show.py / zkNow;
    var a = (zx || zy ? 'translate(' + zx.toFixed(2) + 'px,' + zy.toFixed(2) + 'px)' : '') +
            (kd < 1 ? (zx || zy ? ' ' : '') + 'scale(' + kd.toFixed(4) + ')' : '');
    if (a !== shownAsm) { assembly.style.transform = a; shownAsm = a; }
    // room lighting does not turn with the glass: fade it through the move,
    // and the glass lifts off its shadow as it is drawn away from home
    var o = Math.max(0, 1 - Math.abs(Math.sin(st)) * 5) * (w > 3 ? 0 : 1);
    var lo = st || w > 3 ? o.toFixed(3) : '';
    if (lo !== shownLight) { lightCanvas.style.opacity = lo; shownLight = lo; }
    var pr = Math.sqrt(show.px * show.px + show.py * show.py);
    var so = st || w > 3 || pr ? (o * Math.max(0, 1 - pr / 60)).toFixed(3) : '';
    if (so !== shownShadow) { shadow.style.opacity = so; shownShadow = so; }
  }

  /* ---- the glass breaks, leaks and mends ----------------------------- */
  var DMG = P.Sim.DMG;
  var dmgSeen = 0;
  /** 'cracked' (an open crack), 'mended' (only gold seams) or 'intact'. */
  function crackState() {
    var c = sim.cracks, st = 'intact';
    for (var i = 0; i < c.length; i++) {
      if (!c[i].sealed) return 'cracked';
      st = 'mended';
    }
    return st;
  }
  function hasOpenCrack() { return crackState() === 'cracked'; }
  /** True when lattice bulb `b` (0 above the neck) is the lower one on screen as the glass stands. */
  function lowOnScreen(b) { return (b === 1) !== (grav.base !== 0); }

  /**
   * What happened to the glass since the last look: creaks before a crack,
   * the crack itself, its growth, a breach, a seal. Each is heard, drawn and
   * (for the big ones) felt and saved. Events live in sim.frame until the
   * next beginFrame, so this runs before that as well as after the steps.
   */
  function drainDamage(now) {
    var f = sim.frame, n = f.dmgN, keep = false, sealed = false;
    for (var e = dmgSeen; e < n; e++) {
      var type = f.dmgType[e], k = f.dmgK[e], lv = f.dmgLevel[e], gx = f.dmgX[e], x = gx * heardSide();
      renderer.damageEvent(type, k, lv, now);
      if (type === DMG.WARN) {
        audio.creak(lv, x, gx); buzz(6);
        // the first creak a finger causes: say once what it means (a shaken phone is told in Tune)
        if (!settings.hintCrack && !sim.damageArmed) {
          settings.hintCrack = true; save();
          var ws = sim.segInfo(sim.warnSeg);
          toast('Careful: the glass can crack', 3200, lowOnScreen(ws ? ws.bulb : 0));
        }
      }
      else if (type === DMG.CRACK) {
        audio.crack(x, gx);
        audio.setCracked('cracked');
        buzz([8, 40, 18]);
        if (settings.mendNotes < 3) {
          settings.mendNotes++; save();
          toast('The glass cracked · hold it still to mend', 4200, lowOnScreen(sim.cracks[k] ? sim.cracks[k].bulb : 0));
        }
        keep = true;
      } else if (type === DMG.GROW) audio.crackGrow(x, gx);
      else if (type === DMG.BREACH || type === DMG.WIDEN) {
        audio.chip(x, gx);
        if (type === DMG.BREACH) buzz(20);
        keep = true;
      } else if (type === DMG.SEAL) {
        if (!sealed) { audio.mended(); buzz([10, 60, 10]); }
        sealed = true;
        audio.setCracked('mended');
        keep = true;
      }
    }
    dmgSeen = n;
    if (keep) saveSession();
  }

  /**
   * Grains that left the glass fall into the room: from the breach, at the
   * glass's place, turn and speed on screen, onto the desk below it.
   */
  var escShare = 0;
  function drainEscapes() {
    var n = sim.escN;
    if (!n) return;
    // (from the glass as it is drawn: under a finger that is where the breach is seen; at the glass's own speed)
    var g = sim.geo, s = renderer.scale * kfNow, rho = show.th + grav.base;
    var c = Math.cos(rho), sn = Math.sin(rho), zk = zoomK(), w = body.w;
    var ox = 0.85 * R0.width + show.px / zk, oy = 0.5 * R0.height + show.py / zk;
    var bvx = body.vx / zk, bvy = body.vy / zk;
    for (var k = 0; k < n; k++) {
      // (finer sand: the desk is given the classic glass's share, so the dune is the dune it was)
      if (fine2 > 1) { escShare += 1 / fine2; if (escShare < 1) continue; escShare -= 1; }
      var x0 = (sim.escX[k] - g.cx) * s, y0 = (sim.escY[k] - g.cy) * s;
      var qx = x0 * c - y0 * sn, qy = x0 * sn + y0 * c;
      var vx0 = sim.escVX[k] * s, vy0 = sim.escVY[k] * s;
      var vx = vx0 * c - vy0 * sn + bvx - w * qy;
      var vy = vx0 * sn + vy0 * c + bvy + w * qx;
      spill.add(ox + qx, oy + qy, vx, vy, sim.escS[k]);
    }
    sim.escN = 0;
  }

  /** The spilled sand: falls in the room's gravity, hops when the phone is shaken. */
  function stepSpill(dtMs) {
    if (!spill.count && !spill.active) return 0;
    var gx = 0, gy = 1;
    if (grav.on) {
      var psi = wrapPi(sim.tilt - grav.base);
      gx = Math.sin(psi); gy = Math.cos(psi);
    }
    spill.step(Math.min(dtMs, 50) / 1000, gx, gy, sim.G * renderer.scale, feltX, feltY);
    spill.draw();
    return spill.landed;
  }

  /* ---- kintsugi -------------------------------------------------------- */
  // Hold a finger still on a cracked glass: after a moment gold flows along
  // every open crack from where it started, and seals it. Lift early and
  // the gold recedes. The timer is never touched.
  var MEND_WAIT = 250, MEND_RUN = 1200, MEND_BACK = 400;
  var mend = { on: false, p: 0, p0: 0, t0: 0 };
  function endMend(instant) {
    if (mend.on) audio.mendHum(0);
    mend.on = false;
    if (instant || !(mend.p > 0)) { mend.p = 0; renderer.setMend(0); return; }
    mend.p0 = mend.p; mend.t0 = performance.now();
  }
  function updateMend(now) {
    var g = grab;
    if (g && g.mendable && g.kind === 'press') {
      var t = now - g.t;
      if (t < MEND_WAIT) return;
      if (!hasOpenCrack()) { g.mendable = false; endMend(false); return; }
      var p = (t - MEND_WAIT) / MEND_RUN;
      if (p >= 1) {
        // sealed: the gold has run the whole way
        renderer.setMend(1);
        audio.mendHum(0);
        mend.on = false; mend.p = 0;
        g.mendable = false;
        sim.sealCracks();
        drainDamage(now);
        renderer.setMend(0);
        return;
      }
      mend.on = true; mend.p = p;
      renderer.setMend(p);
      audio.mendHum(p);
    } else if (mend.on) {
      endMend(false);
    } else if (mend.p > 0) {
      mend.p = Math.max(0, mend.p0 * (1 - (now - mend.t0) / MEND_BACK));
      renderer.setMend(mend.p);
    }
  }

  /* ---- sound ----------------------------------------------------------- */
  var AU = {};                       // reused every frame: nothing new for the collector
  var leakRate = 0, landBuzzAt = -1e9;
  /**
   * Where a sound is heard: on the side where the listener sees its sand, the phone held as it is
   * held (headphones keep the listener's left and right; the picture turns with the phone). The
   * sand gives its places across the glass (x, + its right: the thumps, slams, a leak, single
   * landings, creaks and cracks); the glass is drawn turned by sim.angle + grav.base on the screen
   * and the screen is turned by the phone's roll, sim.tilt - grav.base, in the room, so x is heard
   * at x cos(sim.angle + sim.tilt): the glass's right on the right when it stands upright before
   * the listener, whether the phone is upright or upside down with the glass swapped, and on the
   * left when a finger has turned it half round. (The hiss is given on the screen, from the field:
   * it is turned by the phone's roll alone.)
   */
  var heardThump = new Float32Array(4), heardSlam = new Float32Array(2);
  function heardSide() { return Math.cos(sim.angle + sim.tilt); }
  // For the sound's stage (headphones, spatial: audio.setSpatial), beside the places as heard: the
  // same places in the glass's own frame, not turned to the ears (the stage turns the glass itself)
  var glassThump = new Float32Array(4), glassSlam = new Float32Array(2), glassEv = null;
  /**
   * The bulb the sliding sand is in, for the stage (+1 the upper, −1 the lower, between as the glass
   * passes level), from where the classic sand's moving grains are seen in a turn: until the glass
   * is level, in the fuller bulb (it rides up the wall and slides); past level, in the bulb now
   * above (the lower one, as the glass stood), which empties through the neck, unless it holds
   * under a quarter of the other's sand. A clockwise turn of a glass whose sand is below is heard
   * on the left, where its sand is seen (tools/test/audio-spatial.test.js measures it).
   */
  function slideBulb(th, nT, nB) {
    var c = Math.cos(th), before = nT >= nB ? 1 : -1, after = nB >= 0.25 * nT ? -1 : 1;
    var u = c >= 0.35 ? 1 : (c <= -0.35 ? 0 : (c + 0.35) / 0.7);
    u = u * u * (3 - 2 * u);
    return before * u + after * (1 - u);
  }

  function feedAudio(dt, active, running, landed) {
    var f = sim.frame, kf = Math.min(1, dt * 7);
    // (finer sand: the ear is given the classic glass's counts: grains by fine2, their slides by fine³)
    var rel = active ? f.released / dt / fine2 : 0;
    var imp = active ? (f.impSand + f.impGlass) / dt / fine2 : 0;
    var sl = active ? f.slides / dt / (fine2 * fine) : 0;
    S.flow += (rel - S.flow) * kf;
    S.imp += (imp - S.imp) * kf;
    S.slides += (sl - S.slides) * Math.min(1, dt * 10);
    leakRate += ((active ? f.leaked / dt / fine2 : 0) - leakRate) * (1 - Math.exp(-dt / 0.3));
    var bulk = running && sim.nTop > T.tailGrains;
    // the slosh moves between the ears with the fuller bulb's field: to the side its sand runs to
    // (a lean with the right edge low, the hiss in the right ear, where the landings there are too)
    // (the field on the screen, and the screen's right as the listener holds the phone: heardSide)
    var b = sim.nTop >= sim.nBottom ? 0 : 2, rho = sim.angle + grav.base, kx = heardSide(), ks = Math.cos(sim.tilt - grav.base);
    var fxp = sim.bf[b] * Math.cos(rho) - sim.bf[b + 1] * Math.sin(rho);
    var pan = 0.6 * fxp * ks / sim.G;
    if (pan > 0.65) pan = 0.65; else if (pan < -0.65) pan = -0.65;
    AU.dt = dt;
    AU.flow = bulk ? Math.max(S.flow, T.rate * 0.5 / fine2) : S.flow;
    AU.impacts = S.imp;
    AU.tail = sim.nTop >= T.tailGrains ? 1 : Math.pow(sim.nTop / T.tailGrains, 1.2);
    AU.fill = sim.nBottom / sim.capacity;
    AU.bottom = sim.nBottom / fine2;
    AU.slides = S.slides;
    AU.pouring = pour.active || (sweep !== null && sweep.pour === true);   // (a new glass is poured, too)
    AU.running = running;
    AU.ambient = T.state === 'running';  // a running glass keeps its ambience while being turned
    AU.ambFade = ambFadeShare();
    AU.rest = restSounding();          // the glass stands for a rest: the ambience softer (or the birds)
    AU.flipping = flip.active;
    AU.spin = Math.abs(body.w);
    AU.angle = sim.angle;
    if (fine2 > 1 && active && sim.nev) {
      // … and of the single landings it hears, one in fine2
      var keep = 0;
      for (var ev = 0; ev < sim.nev; ev++) {
        if (Math.random() * fine2 < 1) { sim.evX[keep] = sim.evX[ev]; sim.evV[keep] = sim.evV[ev]; sim.evK[keep] = sim.evK[ev]; keep++; }
      }
      sim.nev = keep;
    }
    // The bed is heard wherever its sand moved: this asks only whether the frame was stepped,
    // never whether the glass runs, so an idle, paused or finished glass that is leaned, carried
    // or shaken sounds as a running one does (the stream and the ambience are the running
    // glass's: AU.flow, AU.ambient). Real sand fills the same record from what its sand did
    // (inside real.submit, before this), and leaves it empty, its agitation 0, while it sleeps.
    if (active && sim.nev) {                                          // (the stage's: the same, in the glass)
      if (!glassEv || glassEv.length < sim.evX.length) glassEv = new Float32Array(sim.evX.length);
      for (ev = 0; ev < sim.nev; ev++) glassEv[ev] = sim.evX[ev];
    }
    if (active) for (ev = 0; ev < sim.nev; ev++) sim.evX[ev] *= kx;   // (the single landings' places, as heard)
    AU.sim = active ? sim : null;
    if (active) {
      heardThump[0] = f.thump[0]; heardThump[1] = f.thump[1] * kx; heardThump[2] = f.thump[2]; heardThump[3] = f.thump[3] * kx;
      heardSlam[0] = f.slam[0]; heardSlam[1] = f.slam[1] * kx;
    }
    AU.thump = active ? heardThump : null;  // beds landing [E0, x0, E1, x1]
    AU.slam = active ? heardSlam : null;    // beds slammed into the far end [E, x]
    AU.agit = sim.agitation();
    AU.rushPan = pan;
    AU.leak = leakRate;
    AU.leakPan = f.leakX * kx;
    AU.spillPats = dt > 0 ? landed / dt : 0;
    // the stage's (audio.js update(), "for the stage"): the glass's own frame, its turn, the upper
    // bulb, the sliding sand's bulb and how the phone lies; the values above are left as they are
    if (active) {
      glassThump[0] = f.thump[0]; glassThump[1] = f.thump[1]; glassThump[2] = f.thump[2]; glassThump[3] = f.thump[3];
      glassSlam[0] = f.slam[0]; glassSlam[1] = f.slam[1];
    }
    AU.turn = sim.angle + sim.tilt;
    AU.fillTop = sim.nTop / sim.capacity;
    AU.slide = slideBulb(AU.turn, sim.nTop, sim.nBottom);
    AU.evG = glassEv;
    AU.thumpG = active ? glassThump : null;
    AU.slamG = active ? glassSlam : null;
    AU.leakG = f.leakX;
    var rg = 0.6 * sim.bf[b] / sim.G;
    AU.rushPanG = rg > 0.65 ? 0.65 : (rg < -0.65 ? -0.65 : rg);
    AU.pose = motion.pose ? motion.pose() : 0;
    AU.flat = !!(motion.started && motion.seenOrient && motion.flat);   // (as gravTarget has it: the glass left standing)
    audio.update(AU);
    // a hard landing is felt too (Android only), now and then
    if (active && (f.thump[0] > 0.3 || f.thump[2] > 0.3)) {
      var t = performance.now();
      if (t - landBuzzAt >= 250) { landBuzzAt = t; buzz(10); }
    }
  }

  /* ---- readout ------------------------------------------------------ */
  var shownMain = '', shownFrac = '', shownTitle = '';
  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function fmt(ms) {
    var tenths = Math.max(0, Math.ceil(ms / 100 - 1e-6));
    return [pad2(Math.floor(tenths / 600)) + ':' + pad2(Math.floor(tenths / 10) % 60), '.' + (tenths % 10)];
  }
  /**
   * The time the readout shows: the time left; but a glass that waits with its sand below (turned
   * over while it waited, by a hand, Flip, F or the phone: T.rem 0) shows the time it will run when
   * started, as after Reset: Start (or a tap) turns it over first and runs the sand that is below
   * (start). So a waiting glass shows its full time whichever bulb its sand is in, also while it
   * turns; and so does a paused one whose sand is all below (paused before a grain fell, then turned
   * over: T.rem 0, where Start turns it over and runs it whole; from 1.22.1, where it read 00:00.0),
   * but not one paused between two phases of a sequence, whose next phase Start goes on to. Only the
   * readout: the glass waits as it did, T.rem 0.
   */
  function waitingMs() {
    if (T.rem > 0 || !(T.state === 'idle' || (T.state === 'paused' && !seq.gap))) return T.rem;
    return remAt(sim.nTop > 0 ? sim.nTop : sim.total);
  }
  /**
   * The time the readout will show once the glass under way has turned over: between two phases of a
   * sequence the next one's length; else the time of the sand that is below now, which the turn makes
   * the time left (swapEnds), or, where that leaves a waiting or paused glass with all its sand below,
   * its whole time (waitingMs). As it turns the readout rolls from what it shows (waitingMs; between two
   * phases 00:00) to this, so it lands with no jump; between two phases, once a hand has taken it past
   * half a turn (swapped there, its angle counted from the other end), from this back towards 00:00
   * (frame). (A finished sequence is timed as its first glass: finish.)
   */
  function turnedMs() {
    if (resting()) return phaseMs(seq.phase < 2 * seq.rounds - 1 ? seq.phase + 1 : 0);   // (turned in a rest: back to work)
    if (seq.gap) return phaseMs(seq.phase + 1);
    var there = remAt(sim.total - sim.nTop);
    return there > 0 || T.state === 'running' ? there : remAt(sim.total);
  }
  function showTime(ms) {
    var f = fmt(ms);
    if (f[0] !== shownMain) { shownMain = f[0]; tMain.textContent = f[0]; }
    if (f[1] !== shownFrac && !app.classList.contains('zen')) { shownFrac = f[1]; tFrac.textContent = f[1]; }   // tenths rest while dimmed
    var title = T.state === 'running' ? f[0] + ' · Hourglass'
              : (T.state === 'done' ? 'Time · Hourglass' : 'Hourglass');
    if (title !== shownTitle) { shownTitle = title; document.title = title; }
  }

  /* ======================================================================
   *  Zen
   *
   *  The controls dim and the glass grows to fill the window: the window,
   *  never the system's full screen (a PC's window stays a window). Only
   *  these change it: two fingers spreading on the screen bring it, and
   *  pinching together leave it, as Escape does for a keyboard; the Zen
   *  button brings it and takes it away again; and so does a double-click
   *  of a mouse or a pen on the background (anywhere but the glass, a
   *  control or an open sheet), Full Zen too. Nothing else: not a tap on
   *  the glass or beside it, not a finger's double tap, not playing with
   *  the glass, not the passing of time, not the end of a glass.
   *
   *  The button is the way back for whoever has neither a pinch nor Escape
   *  (a screen reader keeps two-finger gestures for itself, and a phone has
   *  no keyboard). So it alone goes on taking taps once the controls have
   *  settled, unseen in Full Zen too (styles.css), and setZen() keeps its
   *  pressed state and its name, however Zen came or went.
   * ==================================================================== */
  var ZEN_SETTLE = 1500;             // ms: the fade into Zen (styles.css), after which the dim controls take no taps (but the Zen button)
  var END_AWAKE = 12000, endWall = -1e9;
  /** The glass ended less than END_AWAKE ago (a clock set back to before the end is not "just"). */
  function justEnded() { var ago = Date.now() - endWall; return ago >= -1000 && ago < END_AWAKE; }
  var zenSince = 0;
  var ZEN_SAID = btnZen.getAttribute('aria-label');   // the button's name out of Zen, as the page has it
  /** Enter or leave Zen. True if that changed anything. */
  function setZen(on) {
    if (on === app.classList.contains('zen')) return false;
    zoom.style.transition = '';                       // even within the launch's first moments: settle softly
    app.classList.toggle('zen', on);
    if (!on) app.classList.remove('zen-deep');
    btnZen.setAttribute('aria-pressed', on ? 'true' : 'false');       // (a pinch, Escape and the double-click come this way too)
    btnZen.setAttribute('aria-label', on ? 'Leave Zen' : ZEN_SAID);
    applyZoom();
    return true;
  }
  function updateZen(now) {
    // settled: once fully dim, stop re-blurring the panel and stop taking taps on the controls (the Zen button still takes them)
    var on = app.classList.contains('zen');
    if (!on) zenSince = 0; else if (!zenSince) zenSince = now;
    var deep = on && now - zenSince > ZEN_SETTLE;
    if (deep !== app.classList.contains('zen-deep')) app.classList.toggle('zen-deep', deep);
  }
  /** Zen leads where no control shows the way back: say it, the first three times. */
  function zenHint() {
    var n = settings.hintZen | 0;
    if (n >= 3) return;
    settings.hintZen = n + 1; save();
    toast(window.matchMedia && window.matchMedia('(pointer: coarse)').matches ? 'Pinch in, or the Zen button, to come back' : 'The Zen button, a double-click or Esc to come back', 3600);
  }
  /*
   * The double-click. Two clicks of a mouse or a pen on the background, the second pressed within
   * DBL.ms of the first and within DBL.px of it, each a click (let go where it was pressed, soon):
   * Zen comes, or goes. A slower second click is two single clicks, as ever, and a single click
   * there does what it always did (nothing). The background is anything a click lands on that is
   * not the glass (the same box a tap on the glass is measured by), not a control of the top or
   * the bottom bar and not an open sheet; in Zen the dim controls no longer take clicks once they
   * have settled, so there the whole window but the Zen button is background. A finger is not
   * asked: Zen by touch is the pinch and the button.
   */
  var DBL = { ms: 500, px: 8 };
  var dblDown = null, dblLast = null;
  function isBackground(e) {
    if (sheetOpen) return false;
    var el = e.target;
    if (el && el._host) el = el._host;    // a haptic label (hapticMount) is what it lies over: the glass's stage, or a control
    if (el && el.closest && el.closest('button, input, label, a, [role], .panel, .top-row, #readout, .sheet, #scrim')) return false;
    if (!stage.contains(el) && !(el && el.closest && el.closest('.hud'))) return false;
    var r = assembly.getBoundingClientRect(), padX = r.width * 0.04, padY = r.height * 0.01;
    return e.clientX < r.left + padX || e.clientX > r.right - padX || e.clientY < r.top + padY || e.clientY > r.bottom - padY;
  }
  window.addEventListener('pointerdown', function (e) {
    if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') { dblDown = dblLast = null; return; }
    dblDown = e.button === 0 && isBackground(e) ? { x: e.clientX, y: e.clientY, t: performance.now() } : null;
    if (!dblDown) dblLast = null;
  }, { capture: true, passive: true });
  window.addEventListener('pointerup', function (e) {
    var d = dblDown, now = performance.now();
    dblDown = null;
    if (!d || (e.pointerType !== 'mouse' && e.pointerType !== 'pen') || e.button !== 0) return;
    var dx = e.clientX - d.x, dy = e.clientY - d.y;
    if (dx * dx + dy * dy > DBL.px * DBL.px || now - d.t > DBL.ms) { dblLast = null; return; }   // a drag or a hold: no click
    var p = dblLast;
    if (p && d.t - p.t < DBL.ms && (d.x - p.x) * (d.x - p.x) + (d.y - p.y) * (d.y - p.y) <= DBL.px * DBL.px) {
      dblLast = null;
      var on = !app.classList.contains('zen');
      if (setZen(on) && on) zenHint();
      return;
    }
    dblLast = { x: d.x, y: d.y, t: d.t };
  }, { capture: true, passive: true });

  /* ======================================================================
   *  Light and dark
   *
   *  The background (settings.background, Tune's Glass tab): 'dark', the app
   *  as it has always looked; 'light', the same on paper white; 'system'
   *  ("Match phone"), as the device's own light or dark setting, followed
   *  while the app is open and looked at again whenever it comes back to the
   *  front. index.html puts the saved choice on the page before
   *  its first paint, by the same rule (lookIn); from then on this keeps it.
   *  A look is the page's colours (styles.css, html[data-look]), the glass's
   *  own shading (renderer.setPaper) and the page's theme-color and
   *  color-scheme, which a phone's status bar and a PC's title bar follow.
   *  Changing it builds nothing again: a running glass runs on, untouched.
   *  The moon button shows the look in use (a moon in the dark, a sun in the
   *  light) and turns to the other one, as a choice of its own, kept: from
   *  Match phone it goes to Dark or Light, and the phone is followed no more.
   *
   *  A change while the app is open is one cross-fade of the whole picture,
   *  LOOK_FADE_MS long: the page's colours are the two looks' mixed by one
   *  number, --lk (styles.css, html.look-fade: 0 the dark, 1 the light),
   *  which the browser animates (an animation, so no transition of the page's
   *  own restarts under it); each frame of it the glass is drawn as far
   *  between its two pictures (renderer._paperMix) and the theme-color as far
   *  between its two colours. A second change while one fades goes on from
   *  where the first has got to. The launch is never faded (index.html has
   *  the look on the first frame), nor is a change with Reduce Motion, nor one
   *  made while the page is hidden: those are at once.
   * ==================================================================== */
  var LOOK_PAGE = { dark: ['#0b0c0e', 'dark', 'black-translucent'], light: ['#f3f0ea', 'light', 'default'] };   // theme-color, color-scheme, the status bar
  var schemeQ = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;
  var btnLook = $('btn-look');
  var lookShown = document.documentElement.getAttribute('data-look') === 'light' ? 'light' : 'dark';
  var LOOK_FADE_MS = 340;            // the whole way from one look to the other (a part of the way takes its part of this)
  var lookFade = { anim: null, raf: 0, to: 0 };
  var lookRoot = document.documentElement;
  var canFadeLook = !!(lookRoot.animate && window.CSS && CSS.registerProperty && CSS.supports && CSS.supports('color', 'color-mix(in srgb, red, blue 50%)'));
  /** How much of the light look the page shows now: 0 the dark, 1 the light, between while it fades. */
  function lookNow() {
    if (lookFade.anim) {
      var v = parseFloat(getComputedStyle(lookRoot).getPropertyValue('--lk'));
      if (isFinite(v)) return Math.max(0, Math.min(1, v));
    }
    return lookShown === 'light' ? 1 : 0;
  }
  /** The theme-color (the status bar's, a PC window's title bar's) k of the way from the dark look's to the light's. */
  function lookTheme(k) {
    var a = [11, 12, 14], b = [243, 240, 234], out = '#', i, v;
    if (k <= 0) return LOOK_PAGE.dark[0];
    if (k >= 1) return LOOK_PAGE.light[0];
    for (i = 0; i < 3; i++) { v = Math.round(a[i] + (b[i] - a[i]) * k); out += (v < 16 ? '0' : '') + v.toString(16); }
    return out;
  }
  /** The metas k of the way to the light look, or (`look`) exactly that look's; the status bar's style turns half way. */
  function lookMetas(k, look) {
    var m, pg = LOOK_PAGE[look || (k >= 0.5 ? 'light' : 'dark')], theme = look ? pg[0] : lookTheme(k);
    if ((m = document.querySelector('meta[name="theme-color"]')) && m.getAttribute('content') !== theme) m.setAttribute('content', theme);
    if ((m = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]')) && m.getAttribute('content') !== pg[2]) m.setAttribute('content', pg[2]);
  }
  /** The fade, over: the page's own colours again, the glass and the metas exactly the look's. */
  function lookFadeEnd() {
    cancelAnimationFrame(lookFade.raf); lookFade.raf = 0;
    if (lookFade.anim) { try { lookFade.anim.cancel(); } catch (e) {} lookFade.anim = null; }
    lookRoot.classList.remove('look-fade');
    renderer._paperMix(renderer.paper ? 1 : 0);
    sandLightTo(renderer.paper ? 1 : 0);
    lookMetas(0, lookShown);
  }
  /** One frame of the fade: the glass and the metas as far as the page has got. */
  function lookFadeStep() {
    lookFade.raf = 0;
    if (!lookFade.anim) return;
    var k = lookNow(), done = lookFade.anim.playState === 'finished';
    renderer._paperMix(done ? lookFade.to : k);
    if (done) { lookFadeEnd(); return; }
    sandLightTo(k);
    lookMetas(k);
    lookFade.raf = requestAnimationFrame(lookFadeStep);
  }
  /** Fade the page from `from` (how much of the light look it shows now) to the look in use. */
  function lookFadeTo(from) {
    var to = lookShown === 'light' ? 1 : 0;
    if (lookFade.anim) { try { lookFade.anim.cancel(); } catch (e) {} }
    lookFade.to = to;
    lookRoot.classList.add('look-fade');
    lookFade.anim = lookRoot.animate([{ '--lk': String(from) }, { '--lk': String(to) }],
      { duration: Math.max(1, LOOK_FADE_MS * Math.abs(to - from)), easing: 'cubic-bezier(0.37, 0, 0.63, 1)', fill: 'forwards' });
    // (the glass is drawn at `from` in the next frame, before the browser paints: setPaper's picture of the end is never seen)
    cancelAnimationFrame(lookFade.raf);
    lookFade.raf = requestAnimationFrame(lookFadeStep);
  }
  /**
   * The sand's light (settings.sandLight, 'sunlit' always from 1.28.0): told to the classic sand, and to Real
   * sand with how much of the light look is shown, m (0 the dark, 1 the light, between while the
   * looks fade), as real.setLight(light, m). The classic sand reads the look from the renderer's own
   * (setPaper, _paperMix). An engine without setLight is left as it is.
   */
  function sandLightTo(m) {
    renderer.setSandLight(settings.sandLight);
    if (real && typeof real.setLight === 'function') { try { real.setLight(settings.sandLight, m); } catch (e) { /* (the sand draws on as it was) */ } }
    dirty = true;
  }
  /** The look a choice gives now: 'light' or 'dark'. */
  function lookIn(choice) {
    if (choice === 'light') return 'light';
    if (choice === 'system') return schemeQ && schemeQ.matches ? 'light' : 'dark';
    return 'dark';
  }
  /**
   * The page in the look the choice gives now; the button and Tune's row show it. A change is
   * faded (above), but at the launch (`atOnce`), with Reduce Motion and while the page is hidden.
   */
  function showLook(atOnce) {
    var look = lookIn(settings.background), light = look === 'light', root = document.documentElement;
    if (light) root.setAttribute('data-look', 'light'); else root.removeAttribute('data-look');
    var pg = LOOK_PAGE[look], m;
    if ((m = document.querySelector('meta[name="color-scheme"]'))) m.setAttribute('content', pg[1]);
    if (look !== lookShown || renderer.paper !== light) {
      var from = lookNow(), fade = atOnce !== true && canFadeLook && !reduceMotion && !document.hidden && from !== (light ? 1 : 0);
      lookShown = look;
      renderer.setPaper(light);
      dirty = true;
      // (fading, the renderer is put at the start look at once: the next frame's sand, drawn before the fade's
      // own first step, is lit as the page and the glass are, not as the end look)
      if (fade) { renderer._paperMix(from); lookFadeTo(from); }
      else lookFadeEnd();
    } else if (!lookFade.anim) lookMetas(0, look);
    if (btnLook) btnLook.setAttribute('aria-pressed', light ? 'true' : 'false');
    checkOne('#looks [data-look]', 'look', settings.background);
    if (shellPort) tellLook(look);                     // the store app: its shell paints what lies around the page (The bridge)
  }
  /** Choose the background: 'dark', 'light' or 'system'. Saved, and shown at once. */
  function setBackground(v) {
    if (v !== 'dark' && v !== 'light' && v !== 'system') return;
    settings.background = v;
    settings.hintMatch = true;                          // (chosen by hand: nothing to be told of Match phone, now or later)
    save();
    showLook();
  }
  if (btnLook) btnLook.addEventListener('click', function () {
    buzz(8);
    setBackground(lookShown === 'light' ? 'dark' : 'light');      // the other look, as a choice of its own
  });
  if ($('looks')) $('looks').addEventListener('click', function (e) {
    var b = e.target.closest('[data-look]');
    if (b) { setBackground(b.dataset.look); buzz(8); }
  });
  if (schemeQ) {
    var onScheme = function () { if (settings.background === 'system') showLook(); };
    if (schemeQ.addEventListener) schemeQ.addEventListener('change', onScheme); else if (schemeQ.addListener) schemeQ.addListener(onScheme);
  }
  // back to the front: a phone's change of appearance may reach a sleeping page late, or never
  document.addEventListener('visibilitychange', function () { if (!document.hidden && settings.background === 'system') showLook(); });
  window.addEventListener('pageshow', function () { if (settings.background === 'system') showLook(); });
  window.addEventListener('focus', function () { if (settings.background === 'system') showLook(); });

  /** Once, after the upgrade that turned Daytime into Match phone (settings, version 4), while the background still is that. */
  function sayMatch() {
    if (settings.hintMatch !== false || settings.background !== 'system' || document.hidden) return;
    var wait = toastUntil - performance.now();
    if (wait > 0) { setTimeout(sayMatch, wait + 50); return; }        // (another note is up: "Resting. Flip to ...")
    settings.hintMatch = true;
    if (save()) toast('The background now matches your phone, light or dark', 5200);
  }
  // (at the end of the opening, holdVeil at Boot; or, where the page was hidden then, once it is shown)
  var veilGone = false;
  document.addEventListener('visibilitychange', function () { if (!document.hidden && veilGone) sayMatch(); });

  /* ======================================================================
   *  Breathing pace
   *
   *  While the sand runs, the light behind the glass swells through the
   *  in-breath, holds, and fades through the out-breath. Each part of a
   *  breath is one transition of the layer's opacity and scale (styles.css,
   *  #breath), so the compositor does the breathing and no script runs
   *  between the parts: a timer only begins the next one. Which part it is
   *  comes from the wall clock every time, never from counting, so a late
   *  timer, a slow frame or a sleeping phone cannot shift a breath.
   * ==================================================================== */
  // A breath is a cycle of parts, each [ms, the glow's class at its end]: 'in' full, 'half' half
  // swelled (styles.css, #breath.half), '' at rest. A part ending in the class it began with holds.
  var PARTS = {
    calm: [[4000, 'in'], [0, 'in'], [6000, ''], [0, '']],          // six breaths a minute: in 4, out 6
    box: [[4000, 'in'], [4000, 'in'], [4000, ''], [4000, '']],     // in, hold, out, hold
    deep: [[4000, 'in'], [7000, 'in'], [8000, ''], [0, '']],       // 4-7-8
    sigh: [[2500, 'half'], [1000, 'in'], [6500, '']]               // cyclic sighing (a pattern's only): in, a top-up in, a long out
  };
  // (a damaged setting may name anything: "constructor" is not a pattern; and Tune offers only the three paces)
  if (['calm', 'box', 'deep'].indexOf(settings.breathPattern) < 0) settings.breathPattern = 'calm';
  var breathEl = $('breath');
  var breath = { on: false, t0: 0, n: NaN, timer: 0 };   // t0: when this run of breaths began (Date.now())
  var light = { on: false, k: '' };                      // what lightApply last set: lit or not, and whose parts

  /**
   * Whether the glow breathes: a Calm pattern's own say (Coherent, Box, 4-7-8 and Cyclic sighing light it,
   * a Quiet sit keeps it off), else the person's own switch. The switch itself is never written by a pattern.
   */
  function lightOn() {
    var p = settings.pattern;
    if (p === 'coherent' || p === 'box' || p === '478' || p === 'sigh') return true;
    if (p === 'sit') return false;
    return settings.breath;
  }
  /** Whose parts the glow breathes: a Calm pattern's, else the person's own pace. */
  var PATTERN_PARTS = { coherent: 'calm', box: 'box', '478': 'deep', sigh: 'sigh' };
  function lightKey() {
    return PATTERN_PARTS[settings.pattern] || settings.breathPattern;
  }
  /** A Calm pattern lights the glow: its breaths keep to the glass (glassRunMs), so that it ends as the pattern says. */
  function patternLit() { return PATTERN_PARTS.hasOwnProperty(settings.pattern); }
  /**
   * The glass's own time, to this moment: its whole time less what is left (below 0 when sand was added past
   * full). A pattern's breaths are counted from it, so that at the glass's end the light ends as the pattern
   * says (Box as an out-breath ends, 4-7-8 four whole breaths), whatever paused, turned or reloaded it.
   */
  function glassRunMs() {
    var live = T.state === 'running' && !sweep && !seq.gap && !flip.active ? Math.max(0, Date.now() - T.lastTick) : 0;
    return T.durationMs - T.rem + live;
  }
  function lightParts() { return PARTS[lightKey()]; }
  /** The glow's class now: 'in', 'half' or ''. */
  function curCls() { var cl = breathEl.classList; return cl.contains('in') ? 'in' : cl.contains('half') ? 'half' : ''; }
  function setCls(c) { var cl = breathEl.classList; cl.toggle('in', c === 'in'); cl.toggle('half', c === 'half'); }

  /**
   * Begin the part of the breath the clock says it is in, and wait for the
   * next. `back`: the page was away, so the glow is put exactly where the
   * clock says, whatever its transitions did meanwhile.
   */
  function breathStep(back) {
    clearTimeout(breath.timer);
    if (!breath.on || document.hidden) return;         // (no timers while away)
    var P = lightParts(), L = P.length, cycle = 0, k;
    for (k = 0; k < L; k++) cycle += P[k][0];
    // A pattern's breaths keep to the glass. Where its time moved on its own (a turn, sand added, a new glass
    // that runs on, the glass on its side) they are counted from it again at the next step, gliding on from
    // where the glow is (back from away: put where the glass says, as any breath is).
    if (patternLit()) {
      var g = Date.now() - glassRunMs();
      if (Math.abs(g - breath.t0) > 250) { breath.t0 = g; breath.n = NaN; if (back !== true) back = 'glide'; }
    }
    var e = Date.now() - breath.t0, c = Math.floor(e / cycle), i = 0;
    e -= c * cycle;
    while (e >= P[i][0]) { e -= P[i][0]; i++; }        // (a part of 0 ms is passed over)
    if (back === true || L * c + i !== breath.n) {
      breath.n = L * c + i;
      // each part goes from the class the part before ended in to its own
      var st = breathEl.style, from = P[(i + L - 1) % L][1], to = P[i][1];
      // (`back` 'glide': from where the glow is, to this part's end over what is left of it: breathBegin)
      var glide = back === 'glide';
      if (!glide && (back === true || e > 300 || curCls() !== from)) {
        // not straight from the part before: start from where this part starts
        st.transition = 'none';
        setCls(from);
        void getComputedStyle(breathEl).opacity;       // (styles only, no layout)
      }
      if (glide) breathHold();                         // (stopped where it is: what follows starts from there)
      st.transition = '';
      if (glide) {
        st.transitionDuration = (P[i][0] - e) + 'ms';
        st.transitionDelay = '0ms';
        setCls(to);
      } else if (to !== from) {
        // late by e ms: the transition is entered that far in, and still ends on time
        st.transitionDuration = P[i][0] + 'ms';
        st.transitionDelay = -e + 'ms';
        setCls(to);
      }
    }
    breath.timer = setTimeout(breathStep, P[i][0] - e);
  }
  /**
   * Stop the glow where it is, so that what comes next starts from there and
   * takes its own full time (a transition turned round in mid-air would
   * otherwise be cut short by the browser).
   */
  function breathHold() {
    var st = breathEl.style, cs = getComputedStyle(breathEl), o = cs.opacity, tf = cs.transform;
    st.transition = 'none'; st.opacity = o; st.transform = tf;
    void cs.opacity;
    st.transition = st.opacity = st.transform = '';
  }
  /**
   * From rest a breath begins by swelling; a new pace chosen mid-breath goes on from where the glow is.
   * A Calm pattern's breaths are the glass's own (glassRunMs): at a start, a resume or a launch that finds
   * the glass running they begin where the glass is, gliding there from where the glow is (until 1.25.0's
   * fixes they began anew from each start, so a pause or a reload put them out of step with the glass).
   */
  function breathBegin() {
    var P = lightParts(), toOut = 0, c = curCls();
    breathHold();
    breath.n = NaN;
    if (patternLit()) { breath.t0 = Date.now() - glassRunMs(); breathStep('glide'); return; }
    // a glow swelled goes on from the first step out: back-dated by the parts before it; one half swelled
    // (Cyclic sighing's first in-breath, its pattern just given up for the person's own pace) swells on
    // from where it is, with no jump to full
    for (var k = 0; k < P.length && P[k][1] !== ''; k++) toOut += P[k][0];
    breath.t0 = Date.now() - (c === 'in' ? toOut : 0);
    breathStep(c === 'half' ? 'glide' : undefined);
  }
  /** Breathing only while the sand is running; otherwise the glow eases back to rest. */
  function breathSync() {
    var want = lightOn() && T.state === 'running';
    if (want === breath.on) return;
    breath.on = want;
    if (want) breathBegin();
    else {
      clearTimeout(breath.timer);
      breathHold();
      setCls('');                                      // the stylesheet's own transition: slowly back
    }
  }
  /** The layer exists only while the light is on (at rest it is clear). */
  function breathLayer(on) {
    breathEl.hidden = !on;
    if (on) void getComputedStyle(breathEl).opacity;   // its resting style, before it first swells
  }
  /**
   * The light after its rule may have changed (a pattern chosen or ended, Tune's switch or pace): the layer
   * shown at once, or hidden once the glow has eased back to rest; and new parts on a glow already breathing
   * begin again from where the glow is (breathSync alone would carry the old rhythm on).
   */
  function lightApply() {
    var on = lightOn(), k = on ? lightKey() : '';
    if (on === light.on && k === light.k) return;
    var again = on && light.on;                        // lit before and after: only the parts changed
    light.on = on; light.k = k;
    clearTimeout(breathHide);
    if (on) breathLayer(true);
    else breathHide = setTimeout(function () { breathLayer(false); }, 2600);
    breathSync();
    if (again && breath.on) breathBegin();
  }

  /* ======================================================================
   *  Layout
   * ==================================================================== */
  var layoutQueued = false;
  function queueLayout() {
    if (layoutQueued) return;
    layoutQueued = true;
    requestAnimationFrame(function () { layoutQueued = false; layout(); });
  }
  var Z = { normal: '', k0: 1 };                 // how the big view is shrunk to sit between the controls
  function safeInsets() {
    var cs = getComputedStyle($('safe'));
    return { t: parseFloat(cs.paddingTop) || 0, r: parseFloat(cs.paddingRight) || 0,
             b: parseFloat(cs.paddingBottom) || 0, l: parseFloat(cs.paddingLeft) || 0 };
  }
  var laidSafe = '';                             // the safe areas the last layout was made with (safeMoved)
  function safeKey(s) { return [s.t, s.r, s.b, s.l].join(' '); }
  function layout() {
    var vw = window.innerWidth, vh = window.innerHeight;
    // room between the controls
    var left = 0, right = vw, top, bottom;
    if (vw > vh && vh < 520) {
      // landscape phone: readout left, controls right, glass between them
      top = 6; bottom = vh - 6;
      left = hudTop.getBoundingClientRect().right;
      right = hudBottom.getBoundingClientRect().left;
      if (right - left < 120) { left = 0; right = vw; }
    } else {
      top = hudTop.getBoundingClientRect().bottom + (renderer.frame ? 6 : 14);
      bottom = hudBottom.querySelector('.panel').getBoundingClientRect().top - (renderer.frame ? 12 : 18);
    }
    // room when the controls are dimmed: the whole screen
    var safe = safeInsets();
    laidSafe = safeKey(safe);
    var zl = safe.l + 8, zr = vw - safe.r - 8, zt = safe.t + 12, zb = vh - safe.b - 14;
    var zw = Math.max(60, zr - zl), zh = Math.max(120, zb - zt);
    // never let a grain grow past ~2.3 CSS px: it stops reading as sand
    zh = Math.min(zh, renderer._box().h * 2.3);
    var r = renderer.layout(zw, zh, window.devicePixelRatio || 1);
    if (realEng) realEng.layout();                     // Real sand's canvas takes the sand canvas's box
    var x = zl + (zr - zl - r.width) / 2, y = zt + (zb - zt - r.height) / 2;
    zoom.style.width = r.width + 'px';
    zoom.style.height = r.height + 'px';
    zoom.style.left = Math.round(x) + 'px';
    zoom.style.top = Math.round(y) + 'px';
    assembly.style.width = r.width + 'px';
    assembly.style.height = r.height + 'px';
    var k0 = Math.min(1, Math.max(60, right - left - 20) / r.width, Math.max(120, bottom - top) / r.height);
    var dx = (left + right) / 2 - (x + r.width / 2), dy = (top + bottom) / 2 - (y + r.height / 2);
    Z.k0 = k0;
    Z.normal = 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) scale(' + k0.toFixed(4) + ')';
    R0.width = r.width; R0.height = r.height; R0.scale = r.scale;
    R0.cx = Math.round(x) + r.width / 2; R0.cy = Math.round(y) + r.height / 2; R0.dx = dx; R0.dy = dy;
    // The desk the spilled sand lands on: the base slab's lower edge (or the
    // glass's own tip without the frame). Its canvas lives in the zoom, not
    // in the glass, so the dune stays on the desk however the glass moves.
    var g = sim.geo, q = g.q, frameOn = renderer.frame;
    var deskY = r.height / 2 + (g.HB + (frameOn ? 14 : 2) * q) * r.scale;
    var half = ((frameOn ? g.capHalf : g.R) + 30 * q) * r.scale, mid = 0.85 * r.width;
    spillCanvas.style.left = (-0.35 * r.width).toFixed(1) + 'px';
    spillCanvas.style.top = '0px';
    spill.layout(1.7 * r.width, r.height, window.devicePixelRatio || 1, deskY, mid - half, mid + half);
    applyZoom();
    applyBody(0);
    if (tip && tip.on) tipPlace();                     // (a tip of the first launch stands over the upper bulb: it goes where the glass goes)
    dirty = true;
  }
  /** Dimmed controls give the glass the whole screen; it grows and settles back slowly. */
  function applyZoom() {
    zoom.style.transform = app.classList.contains('zen') ? '' : Z.normal;
    placeTune();
  }
  /**
   * Tune's sheet has one height on all four tabs: its top edge sits TUNE_GAP px under the neck
   * of the glass as it is drawn (settings design 2.2), so the upper bulb, the neck and the
   * stream stay in view while anything is chosen. The neck is the glass's centre at home: with
   * the controls in place, where the zoom's transform puts it. styles.css reads --tune-top (and
   * keeps the sheet's old limit on a phone on its side); the sheet is never made shorter than
   * TUNE_MIN. Called with every layout (a resize, a rotation, the frame put on or taken off) and
   * with Zen.
   */
  var TUNE_GAP = 44, TUNE_MIN = 220;
  function placeTune() {
    var neck = R0.cy + (app.classList.contains('zen') ? 0 : R0.dy);
    var top = Math.min(Math.round(neck + TUNE_GAP), window.innerHeight - TUNE_MIN);
    sheetSettings.style.setProperty('--tune-top', top + 'px');
  }

  /* ======================================================================
   *  Feedback helpers
   * ==================================================================== */
  /*
   * Haptics. Android vibrates (navigator.vibrate). An iPhone has no such
   * call, but since iOS 18 a switch control taps the Taptic Engine when it
   * flips. Until iOS 26.4 a hidden switch could be flipped from script;
   * since 26.5 only a finger that really lands on a switch, or on its
   * label, is answered. So on an iPhone every control, and the glass
   * itself, carries a transparent label over a hidden switch (hapticMount).
   * The finger lands on that label; the tap is passed on to the control as
   * before; and if the control asked for a tap (buzz), the switch is left
   * to flip and the phone ticks. One tick a tap. What happens without a
   * tap cannot tick there: the end of a glass, a landing, a crack from
   * shaking, anything while a finger drags (on iOS 18 to 26.4 the hidden
   * switch still answers as that finger lifts). In the store app none of
   * this is used: every pattern goes to the shell, which has the phone's
   * own haptics (The bridge), and no label is laid over anything.
   */
  var HAPTIC_TAPS = !shellPort && !navigator.vibrate && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
  var gestureUntil = 0, tickWanted = 0;
  var tapOn = null, tapX = 0, tapY = 0, tapAt = 0;   // the label under the finger of a tap in the making
  var tapMade = 0;                                   // while a control hears a tap its label hands on: when the finger made it
  /** When the finger made this tap, on performance.now()'s clock, however late the page came to it. */
  function tappedAt(e) { return tapMade || e.timeStamp || performance.now(); }
  function buzz(pattern, endAt) {
    if (!settings.haptics) return;
    if (shellPort) { tellBuzz(pattern, endAt); return; }   // the store app: its shell plays it (The bridge; endAt: the end of a glass, its time)
    if (navigator.vibrate) { try { navigator.vibrate(pattern); } catch (e) {} return; }
    var now = performance.now();
    if (tapOn && now - tapAt < 1000) { tickWanted = now; return; }   // the tap's own switch answers, at its click
    // otherwise: only from inside the end of a touch; a tap wanted while
    // the finger was down (a catch, a half turn) plays as it lifts
    if (now < gestureUntil) iosTick(); else tickWanted = now;
  }
  window.addEventListener('pointerdown', function (e) {
    tapOn = e.target && e.target.closest ? e.target.closest('.haptic') : null;
    tapX = e.clientX; tapY = e.clientY; tapAt = performance.now();
  }, { capture: true, passive: true });
  window.addEventListener('pointermove', function (e) {
    if (!tapOn) return;
    var dx = e.clientX - tapX, dy = e.clientY - tapY;
    if (dx * dx + dy * dy > 144) tapOn = null;       // it has strayed: no click comes of it
  }, { capture: true, passive: true });
  window.addEventListener('pointercancel', function () { tapOn = null; }, { capture: true, passive: true });
  ['touchend', 'pointerup', 'click'].forEach(function (t) {
    window.addEventListener(t, function (e) {
      if (tapOn || (t === 'click' && e.target && e.target.closest && e.target.closest('.haptic'))) return;   // (see hapticClick)
      var now = performance.now();
      gestureUntil = now + 60;
      if (tickWanted && now - tickWanted < 1500) { tickWanted = 0; iosTick(); }
    }, { capture: true, passive: true });
  });
  /** iOS 18 to 26.4: a hidden switch, flipped from inside a touch, gives a light, real tap. */
  var hapticAt = 0;
  function iosTick() {
    var now = performance.now();
    if (now - hapticAt < 35) return;
    hapticAt = now;
    try {
      var label = document.createElement('label'), input = document.createElement('input');
      label.setAttribute('aria-hidden', 'true');
      label.style.display = 'none';
      input.type = 'checkbox'; input.setAttribute('switch', '');
      label.appendChild(input);
      document.head.appendChild(label);
      label.click();
      document.head.removeChild(label);
    } catch (e) {}
  }
  /** Lay the transparent label and its hidden switch over a control (or over the stage, for taps on the glass). */
  function hapticMount(host) {
    if (host._haptic) return;
    var label = document.createElement('label'), input = document.createElement('input');
    label.className = 'haptic';
    label.setAttribute('aria-hidden', 'true');
    label.style.cssText = 'all:unset;position:absolute;inset:0;border-radius:inherit;';
    input.type = 'checkbox'; input.setAttribute('switch', ''); input.setAttribute('form', '');
    input.tabIndex = -1;
    input.style.cssText = 'position:absolute;width:1px;height:1px;margin:0;visibility:hidden;';   // never under the finger itself
    label.appendChild(input);
    label.addEventListener('click', hapticClick);
    label.addEventListener('input', hapticMute);
    label.addEventListener('change', hapticMute);
    host._haptic = label; label._host = host;
    if (getComputedStyle(host).position === 'static') host.style.position = 'relative';
    host.appendChild(label);
  }
  function hapticMute(e) { e.stopPropagation(); }
  function hapticClick(e) {
    var label = e.currentTarget, host = label._host;
    e.stopPropagation();
    if (e.target !== label) return;                  // the switch's own click, on its way back up
    if (host.disabled) { tapOn = null; e.preventDefault(); return; }
    tapOn = label; tapAt = performance.now();        // while the control hears it, a buzz belongs to this tap
    // the control hears the tap as it always did (the glass has heard it already, as the finger lifted)
    if (host !== stage) {
      tapMade = e.timeStamp;                         // (the click made here has a time of its own: now)
      host.dispatchEvent(new MouseEvent('click', {
        bubbles: true, cancelable: true, composed: true, view: window, detail: e.detail,
        screenX: e.screenX, screenY: e.screenY, clientX: e.clientX, clientY: e.clientY
      }));
      tapMade = 0;
    }
    // asked for a tap: the switch is left to flip, and the phone ticks. Not asked: it stays as it is.
    if (tickWanted && performance.now() - tickWanted < 1000) tickWanted = 0; else e.preventDefault();
    tapOn = null;
  }
  function hapticMountAll() {
    if (!HAPTIC_TAPS) return;
    var hosts = document.querySelectorAll('button, label.row, #readout');
    for (var i = 0; i < hosts.length; i++) hapticMount(hosts[i]);
    hapticMount(stage);
  }

  var toastTimer = 0, toastUntil = 0;                  // toastUntil: when the toast shown last has gone, its fade too
  /** `high`: show it up under the readout (a note about the glass must not cover the spot it is about). */
  function toast(msg, ms, high) {
    // (a tip of the first launch gives way to it, and the next one waits until it has gone: "The first launch")
    toastUntil = performance.now() + (ms || 2200) + 400;
    if (tip && tip.on) tipGo();
    toastEl.textContent = msg;
    // Said while Tune is open, it would lie on the rows it is about: there it sits just above
    // the sheet, its lower edge 4 px over the sheet's top, in the gap under the glass's neck (and
    // goes when the sheet goes). Where the sheet leaves no room above it (a phone on its side),
    // at the top of the screen. The same over the sand engine's view ("Copied" would lie on its words).
    var y = sheetOpen && (sheetOpen === sheetSettings || sheetOpen === sheetEngine) ? sheetOpen.offsetTop - 4 : 0, st = toastEl.style;
    toastEl.classList.toggle('high', y > 0);
    toastEl.classList.toggle('up', !!high && !(y > 0));
    st.top = st.bottom = '';
    if (y > 0) {
      var room = safeInsets().t + 4;
      if (y - toastEl.offsetHeight < room) { st.top = room + 'px'; st.bottom = 'auto'; }
      else st.bottom = 'calc(100% - ' + y + 'px)';
    }
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('show'); }, ms || 2200);
  }

  /* ---- keep the screen awake while the sand is flowing ---------------
   * Always, where the device allows it (until 1.27.0 a switch of Tune). A device that refuses is told of
   * once (sayAwake; settings.hintAwake). One refusal proves nothing: some browsers want a gesture, so it is
   * asked for again at the next touch (onGesture). The note is due only after a Start or a resume by hand in
   * this launch, and only when a request made within a touch that counts was refused too. A finger down gives
   * a page no right to ask; its lifting does. A glass found running at a launch says nothing.
   */
  var wakeLock = null, wakePending = false, wakeState = 'idle';   // idle | active | failed | unsupported
  var awakeAsk = false;              // a Start or a resume by hand, whose screen note has not been settled
  var handAt = -1e9;                 // the last event that gives a page the right to ask (a finger lifted, a click, a key)
  function wantAwake() {
    return !document.hidden &&
      (T.state === 'running' || (T.state === 'done' && (justEnded() || ringsDue())));
  }
  /** That this device will not keep its screen on: said once, over a running glass in sight with nothing else to read. */
  function sayAwake() {
    awakeAsk = false;
    if (settings.hintAwake || T.state !== 'running' || document.hidden || performance.now() < toastUntil || (tip && tip.on)) return;   // (a later Start asks again)
    settings.hintAwake = true;
    save();
    toast('This device lets the screen go dark while the sand runs', 3600);
  }
  function syncWakeLock() {
    if (!('wakeLock' in navigator)) { wakeState = 'unsupported'; if (awakeAsk && T.state === 'running') sayAwake(); return; }
    if (wantAwake()) {
      if (wakeLock || wakePending) return;
      wakePending = true;
      var inHand = awakeAsk && performance.now() - handAt < 1000;
      navigator.wakeLock.request('screen').then(function (wl) {
        wakePending = false;
        wakeLock = wl; wakeState = 'active'; awakeAsk = false;
        wl.addEventListener('release', function () {
          if (wakeLock === wl) wakeLock = null;
          if (wakeState === 'active') wakeState = 'idle';
          // the system let go (tab hidden, power saving): take it back when allowed
          setTimeout(syncWakeLock, 500);
        });
        if (!wantAwake()) syncWakeLock();
      }).catch(function () { wakePending = false; wakeState = 'failed'; if (inHand) sayAwake(); });
    } else {
      if (wakeLock) {
        var wl = wakeLock; wakeLock = null;
        try { wl.release().catch(function () {}); } catch (e) {}
      }
      if (wakeState !== 'unsupported') wakeState = 'idle';
    }
  }

  /* ---- the glass remembers where it was ------------------------------ */
  // A real hourglass keeps running when you look away. If the page is
  // closed or reloaded, the timer is restored from the wall clock, and so
  // is the glass itself: its cracks, gold seams and lost sand.
  var SKEY = 'hourglass.session.v1', lastSave = 0;
  function saveSession() {
    if (shellPort) tellSession(false);                 // the store app: its shell is told too (The bridge)
    try {
      if (T.state === 'idle') { localStorage.removeItem(SKEY); return; }
      if (T.state === 'running') tickClock();          // the time as of now, not as of the last frame
      var s = {
        v: 1, at: Date.now(), state: T.state, rem: T.rem, durationMs: T.durationMs,
        scale: sim.geo.q, total: sim.total, top: sim.nTop,
        mpg: T.mpg, mpg0: T.mpg0, tailMs: T.tailMs, tailGrains: T.tailGrains,
        shape: glassShape(), full: grainsFor(T.durationMs)   // the glass, and what it holds when full for this time
      };
      var dmg = sim.serializeDamage();
      if (dmg) s.damage = dmg;
      // a sequence: its rest, rounds and phase, and whether it stands between two phases (from 1.22.1:
      // a glass paused before a grain fell and then turned over also stands paused at 00:00 with its
      // sand below, and it is not; restoreSession took it to be, and Start went on to the next phase)
      // (from 1.25.0 a fifth item, the long break, when there is one; a gap follows only a rest)
      if (seq.rest) { s.seq = [seq.rest, seq.rounds, seq.phase, seq.gap ? 1 : 0]; if (seq.long) s.seq.push(seq.long); }
      // This month: the theme this glass runs in ('' none), so that it runs on in it if the day changes while the app is closed
      if (settings.aware === 'month') s.aware = awareShown;
      localStorage.setItem(SKEY, JSON.stringify(s));
    } catch (e) {}
  }
  function restoreSession() {
    var s;
    try { s = JSON.parse(localStorage.getItem(SKEY) || 'null'); } catch (e) { return false; }
    if (!s || s.v !== 1 || qt) return false;
    var away = Date.now() - s.at;
    if (!(away >= 0) || away > 6 * 3600000 + (seq.rest ? seq.rounds * (T.durationMs + seq.rest) + (seq.long ? seq.long - seq.rest : 0) : 0)) return false;   // (a sequence may run long)
    if (s.durationMs !== T.durationMs) return false;   // a different glass
    var was = typeof s.shape === 'string' ? s.shape : 'classic';   // (a session saved before the shapes: the classic glass)
    if (was !== glassShape()) {
      // The same time in another shape (the button in Tune's Glass tab): the sand is counted anew, as a
      // share of what each glass holds when full for this time, so that sand added with + Sand
      // keeps its share; the pace is scaled with it, so the time left is what it was. A crack
      // belongs to the other glass.
      if (!(s.full > 0) || !(s.total > 0)) return false;
      var n2 = Math.min(sim.maxTotal, Math.round(s.total * grainsFor(T.durationMs) / s.full)), r3 = n2 / s.total;
      if (!(r3 > 0.05 && r3 < 20)) return false;
      s.total = n2;
      s.top = Math.round(s.top * r3);
      s.mpg /= r3; s.mpg0 /= r3;
      s.tailGrains = Math.max(3, Math.round(s.tailGrains * r3));
      s.scale = sim.geo.q;
      delete s.damage;
    } else if (s.scale !== sim.geo.q) {
      // The same glass kept in another grain (Tune had finer ones until 1.28.0), or on a screen that has changed its size class:
      // its sand is counted anew. A crack is kept cell by cell, so this glass comes back whole.
      var r2 = sim.geo.q / s.scale;
      r2 *= r2;
      if (!(r2 > 0.05 && r2 < 20)) return false;
      s.total = Math.min(sim.maxTotal, Math.round(s.total * r2));
      s.top = Math.round(s.top * r2);
      s.mpg /= r2; s.mpg0 /= r2;
      s.tailGrains = Math.max(3, Math.round(s.tailGrains * r2));
      delete s.damage;
    }
    if (!(s.total > 0) || s.total > sim.maxTotal || !(s.mpg > 0) || !(s.tailMs > 0)) return false;
    var q = Array.isArray(s.seq) ? s.seq : [0, 1, 0];
    var long = q.length >= 5 ? q[4] | 0 : 0;                                     // (3 or 4 items: no long break)
    if (q[0] !== seq.rest || q[1] !== seq.rounds || long !== seq.long) return false;   // a different sequence
    var rem = +s.rem || 0, state = s.state, ph = Math.max(0, Math.min(2 * seq.rounds, q[2] | 0)), at = null, ago = away;
    // Until 1.25.0 the glass turned itself over after a work phase too. A session saved in that turn (an
    // even phase between two phases; and before 1.22.1, when the record could not say so, a paused one at
    // 00:00) is read as a rest that began when it was saved: a standing rest, its whole length, less the
    // time away if it was running. One saved in the middle of a rest, its sand flowing then, stands now.
    if (seq.rest && !(ph & 1) && ph < 2 * seq.rounds - 1 && rem <= 0 && (state === 'running' || state === 'paused') &&
        (q[3] === 1 || (q.length < 4 && state === 'paused'))) {
      ph += 1;
      rem = phaseMs(ph);
    }
    if (state === 'running') {
      rem -= away;
      if (rem <= 0 && seq.rest) {
        if (ph < 2 * seq.rounds - 1) {
          at = seqAt(ph, -rem);                        // phases ran out while away: on to where the clock is now
          ph = at[0]; rem = phaseMs(ph) - at[1];
        }
        ago = -rem;                                    // (a sequence runs for hours: how long ago it ended, if it has)
      }
      if (rem <= 0) { rem = 0; state = 'done'; if (seq.rest) ph = 2 * seq.rounds; }
    }
    T.lastTick = Date.now();                           // the clock goes on from this moment
    if (state !== 'running' && state !== 'paused' && state !== 'done') return false;
    if (state === 'done' && ago > 3600000) return false;                        // long finished: start fresh
    sim.reset(s.total);
    sim.restoreDamage(s.damage);                         // an older session has none: the glass stays whole
    T.mpg = s.mpg; T.tailMs = s.tailMs; T.tailGrains = s.tailGrains; T.rate = 1000 / T.mpg;
    T.mpg0 = s.mpg0 > 0 ? s.mpg0 : s.mpg;
    seq.phase = ph;
    if (at) { turnedUnseen(at[2]); if (!isRest(at[0])) calibrate(phaseMs(at[0]), sim.nTop); }   // (a rest keeps its pace: beginPhase)
    if (state === 'done' && seq.rest) calibrate(phaseMs(0), sim.total);          // (a finished sequence is timed as its first glass: finish)
    else if (state === 'paused' && rem <= 0 && seq.rest && ph < 2 * seq.rounds - 1 && (q.length < 4 || q[3] === 1)) {
      seq.gap = Date.now();                            // left between two phases (as the session says; one saved before 1.22.1 cannot, and is taken to be)
    }
    T.rem = rem;
    // (in a rest, or between a rest and the next work, the sand is all below)
    var top = state === 'done' || isRest(ph) ? 0
            : (state === 'paused' ? Math.min(sim.nTop, s.top | 0) : Math.ceil(topAt(rem)));
    settleTo(top);
    T.state = state;
    // This month: a glass in the middle of its run keeps the theme it began in ("The awareness themes")
    if (settings.aware === 'month' && state !== 'done' && (s.aware === '' || (typeof s.aware === 'string' && own(P.AWARENESS, s.aware)))) awareShown = s.aware;
    if (isRest(ph) && !seq.gap) restToast();           // (a standing rest, found at the launch)
    return true;
  }

  /* ======================================================================
   *  Input
   * ==================================================================== */

  // Every gesture: unlock audio (iOS) and wake the HUD.
  function onGesture(e) {
    if (e && !/^(pointerdown|touchstart)$/.test(e.type)) handAt = performance.now();   // (keep the screen awake)
    audio.unlock();
    if (wakeState === 'failed') syncWakeLock();       // some browsers want a gesture
  }
  ['pointerdown', 'pointerup', 'touchstart', 'touchend', 'mousedown', 'click', 'keydown'].forEach(function (t) {
    window.addEventListener(t, onGesture, { capture: true, passive: true });
  });

  /*
   * Two fingers. Spreading them brings Zen and pinching them together
   * leaves it, from anywhere on the screen. A finger that was only resting
   * on the glass gives it up to the pinch; a glass already being carried or
   * turned is not let go for one (there the second finger is ignored, as it
   * always was). The fingers must travel: a fifth of the gap between them,
   * and 36 px at least. Turning back within the same pinch undoes it.
   */
  var pinch = { on: false, pts: {}, n: 0, ref: 0, dir: 0 };
  function pinchGap() {
    var k = Object.keys(pinch.pts), a = pinch.pts[k[0]], b = pinch.pts[k[1]];
    var dx = a.x - b.x, dy = a.y - b.y;
    return Math.sqrt(dx * dx + dy * dy);
  }
  window.addEventListener('pointerdown', function (e) {
    if (e.pointerType !== 'touch') return;
    if (!pinch.pts[e.pointerId]) pinch.n++;
    pinch.pts[e.pointerId] = { x: e.clientX, y: e.clientY };
    if (pinch.n !== 2) return;
    if (!pinch.on) {
      if (sheetOpen || (grab && (grab.kind === 'move' || grab.kind === 'turn'))) return;
      pinch.on = true;
      cancelGesture();                 // the first finger was no tap, catch or mend after all
    }
    pinch.ref = pinchGap(); pinch.dir = 0;
  }, { capture: true, passive: true });
  window.addEventListener('pointermove', function (e) {
    var p = pinch.pts[e.pointerId];
    if (!p) return;
    p.x = e.clientX; p.y = e.clientY;
    if (!pinch.on || pinch.n !== 2) return;
    var d = pinchGap(), r = pinch.ref, dir = pinch.dir;
    var out = d > r * 1.2 && d - r > 36, inn = d < r / 1.2 && r - d > 36;
    if (dir >= 0 && inn) { pinch.dir = -1; pinch.ref = d; setZen(false); }
    else if (dir <= 0 && out) { pinch.dir = 1; pinch.ref = d; setZen(true); }
    else if ((dir > 0 && d > r) || (dir < 0 && d < r)) pinch.ref = d;   // the farthest it went: turning back is measured from there
  }, { capture: true, passive: true });
  function pinchEnd(e) {
    if (!pinch.pts[e.pointerId]) return;
    delete pinch.pts[e.pointerId];
    if (--pinch.n <= 0) { pinch.n = 0; pinch.on = false; }
  }
  window.addEventListener('pointerup', pinchEnd, { capture: true, passive: true });
  window.addEventListener('pointercancel', pinchEnd, { capture: true, passive: true });
  // A trackpad's pinch: a wheel with ctrl held in most browsers, Safari's own gesture on a Mac.
  var wheelSum = 0, wheelAt = 0;
  window.addEventListener('wheel', function (e) {
    if (!e.ctrlKey) return;
    e.preventDefault();                // not the page's own zoom
    if (sheetOpen) return;
    var now = performance.now();
    if (now - wheelAt > 400) wheelSum = 0;
    wheelAt = now;
    wheelSum -= e.deltaY;              // spreading the fingers turns the wheel "up"
    if (wheelSum > 40) { wheelSum = 0; setZen(true); } else if (wheelSum < -40) { wheelSum = 0; setZen(false); }
  }, { passive: false });
  document.addEventListener('gesturechange', function (e) {
    if (pinch.n || sheetOpen || typeof e.scale !== 'number') return;      // (a phone's fingers are followed above)
    if (e.scale > 1.2) setZen(true); else if (e.scale < 1 / 1.2) setZen(false);
  });

  // The glass itself. Tap it to pause / resume. Take it by the waist and
  // move it, by a bulb and turn it; flick it and it spins on; touch it
  // while it moves and it stops; hold a finger still on a cracked glass to
  // mend it. One finger: a second one is a pinch, or is ignored.
  var grab = null;
  stage.addEventListener('pointerdown', function (e) {
    if (e.button || grab || pinch.on) return;
    var r = assembly.getBoundingClientRect();
    var padX = r.width * 0.04, padY = r.height * 0.01;
    var g = grab = {
      id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(),
      inside: !(e.clientX < r.left + padX || e.clientX > r.right - padX ||
                e.clientY < r.top + padY || e.clientY > r.bottom - padY),
      cx: r.left + r.width / 2, cy: r.top + r.height / 2, h: r.height,   // where it is now, offset included
      kind: 'press',               // press → move | turn; none: only ever a tap
      far: 0,                      // farthest the finger has strayed (px²)
      caught: false, mendable: false,
      ride: 0, rideD: 0,           // riding a spin that may be flicked on: until when, and how far the finger has turned
      lx: e.clientX, ly: e.clientY,                // where the finger is now
      fx: 0, fy: 0, p0x: 0, p0y: 0, last: 0
    };
    // (a finger is held by what it touched anyway; capturing it here could take its click from the haptic label)
    if (e.pointerType !== 'touch') { try { stage.setPointerCapture(e.pointerId); } catch (err) {} }
    if (!g.inside || sheetOpen || resetting || (flip.active && flip.mode === 'script')) {
      // (while a new glass is being made, a tap is still a tap: for that glass, when its sand is in)
      g.kind = sweep && g.inside && !sheetOpen ? 'tap' : 'none';
      return;
    }
    if (bodyMoving()) catchBody(g, e.clientX, e.clientY);
    else g.mendable = hasOpenCrack();
  });
  stage.addEventListener('pointermove', function (e) {
    var g = grab;
    if (!g || e.pointerId !== g.id) return;
    var dx = e.clientX - g.x, dy = e.clientY - g.y, d2 = dx * dx + dy * dy;
    if (d2 > g.far) g.far = d2;
    g.lx = e.clientX; g.ly = e.clientY;
    if (g.kind === 'move') { tether(g, e.clientX, e.clientY, madeAt(e)); return; }
    if (g.kind === 'turn') { turnTo(g, e.clientX, e.clientY, madeAt(e)); return; }
    if (g.kind !== 'press') return;
    if (g.far > 100 && g.mendable) { g.mendable = false; endMend(false); }   // drifted: not a mend
    if (g.far < 256) return;                       // 16 px before the glass moves at all
    if (sheetOpen || resetting || (flip.active && flip.mode === 'script')) { g.kind = 'none'; return; }
    // engaged: the glass picks up from where the finger is now, so it never jumps
    g.mendable = false; endMend(false);
    buzz(6);
    var rx = g.x - g.cx, ry = g.y - g.cy;
    if (Math.sqrt(rx * rx + ry * ry) > g.h * BODY.zone) holdTurn(g, e.clientX, e.clientY);
    else holdMove(g, e.clientX, e.clientY);
  });
  function stageRelease(e) {
    var g = grab;
    if (!g || e.pointerId !== g.id) return;
    grab = null;
    letGo(g, e.type !== 'pointerup');
    if (e.type !== 'pointerup') return;
    // A tap: brief, still, and neither a catch nor (on a cracked glass) a mending hold.
    var dur = performance.now() - g.t;
    if (g.caught || (g.kind !== 'press' && g.kind !== 'none' && g.kind !== 'tap') || g.far > 196 || dur > 700) return;
    if (g.kind === 'tap') { if (!sheetOpen && !flip.active) { audio.tap(); toggle(); } return; }
    if (dur > MEND_WAIT && hasOpenCrack()) return;
    if (g.kind !== 'press' || sheetOpen || !g.inside || flip.active) return;
    audio.tap();                       // fingertip on glass
    if (knock(g)) return;              // one of a quick burst: a knock, not a start or pause
    knockUndo = T.state;
    toggle();
  }
  /*
   * Knocking. Taps or clicks on the glass less than 0.6 s apart are a burst
   * of knocks. The first of a burst starts or pauses the glass like any
   * tap, and the second takes that back (it was a knock all along); the
   * rest only knock. Knocks that come fast, less than 0.4 s apart, land
   * harder and harder: 0.6, 0.8, 1.0, then 1.2 each; at two a second or
   * slower they stay ordinary taps however long they go on. A few hard
   * knocks near one place creak, then crack the glass where it is struck
   * (sim.knock). How hard or how broadly the finger pressed is not asked:
   * what a phone reports for it differs too much to tell a hard tap from a
   * soft one.
   */
  var KNOCK = { gap: 600, fast: 400 };           // ms
  var knockAt = -1e9, knockRun = 0, knockUndo = null;     // (never "quick" for the first tap after the page opens)
  function knock(g) {
    var now = performance.now(), gap = now - knockAt, quick = gap < KNOCK.gap;
    knockAt = now;
    knockRun = !quick ? 0 : (gap < KNOCK.fast ? knockRun + 1 : knockRun);
    if (quick && knockUndo !== null) untoggle(knockUndo);
    knockUndo = null;
    var s = 0.6 + 0.2 * Math.min(knockRun, 3);
    if (sim.angle === 0) {
      var r = $('c-sand').getBoundingClientRect();     // the lattice, upright on screen
      var lx = (g.x - r.left) / r.width * sim.W, ly = (g.y - r.top) / r.height * sim.H;
      if (grav.base) { lx = sim.W - lx; ly = sim.H - ly; }
      sim.knock(lx, ly, s);
      drainDamage(now);                // its creak or crack is heard and felt now, inside the tap
    }
    if (quick) buzz(8);
    return quick;
  }
  /** The tap that began a burst of knocks started or paused the glass: quietly take that back. */
  function untoggle(was) {
    if (flip.active || resetting || T.state === was) return;
    if (was === 'running' && T.state === 'paused') setState('running');
    else if ((was === 'paused' || was === 'idle') && T.state === 'running') { setState(was); audio.hush(); }
  }
  stage.addEventListener('pointerup', stageRelease);
  stage.addEventListener('pointercancel', stageRelease);

  /** Take the glass by the waist: it follows the finger from where it is now. */
  function holdMove(g, x, y) {
    g.kind = 'move';
    g.lx = x; g.ly = y;
    anchorMove(g);
    held = true;
    syncMode();
  }
  /**
   * The finger takes hold from where the glass and the finger are now, so
   * the first small move of the finger never makes the glass jump.
   */
  function anchorMove(g) {
    g.fx = g.lx; g.fy = g.ly;
    g.p0x = body.px; g.p0y = body.py;
    body.tx = body.px; body.ty = body.py;
    fingStart(performance.now(), body.px, body.py);
  }
  /** Take the glass by a bulb: it turns after the finger from the angle it is at now. */
  function holdTurn(g, x, y) {
    g.kind = 'turn';
    g.last = Math.atan2(y - g.cy, x - g.cx);
    flip.grabAngle = sim.angle;
    fingStart(performance.now(), sim.angle, 0);
    flickPeak = 0;
    rot = 'held';
    syncMode();
  }
  /**
   * The glass was moving: it stops under the finger, with a soft felt thud.
   * The finger brakes it at once (catching) and then holds it where it
   * stopped (regrip), as a turn or a move.
   */
  function catchBody(g, x, y) {
    var rx = x - g.cx, ry = y - g.cy, out = Math.sqrt(rx * rx + ry * ry) > g.h * BODY.zone;
    var turning = rot === 'free' || rot === 'detent' || rot === 'ease' || body.w > 0.5 || body.w < -0.5;
    g.caught = true;
    if (rot === 'free' && out && !reduceMotion) {
      // A finger on a bulb of a spinning glass may be the next flick. The
      // glass spins on for a moment: if the finger moves on with the spin it
      // is carried along (rideOn), so flick on flick builds speed; if not,
      // the finger stops it as it always did (stopRide).
      g.kind = 'turn';
      g.last = Math.atan2(ry, rx);
      g.ride = performance.now() + BODY.rideMs; g.rideD = 0;
      return;
    }
    if (turning || out) holdTurn(g, x, y);
    else holdMove(g, x, y);
    catching = true;
    buzz(10);
  }
  /** The finger moved on with the spin: it takes the glass at the speed it has (no brake). */
  function rideOn(g) {
    g.ride = 0;
    flickPeak = 0;
    // a hand that turns the glass leads it by 2ζ/ω of its speed: start from there, so nothing jerks
    flip.grabAngle = sim.angle + body.w * 2 * BODY.tz / BODY.tw;
    fingStart(performance.now(), flip.grabAngle, 0, body.w / 1000);
    rot = 'held';
    syncMode();
    buzz(6);
  }
  /** It was no flick (the finger stayed, went the other way or left): the finger stops the glass where it is. */
  function stopRide(g) {
    g.ride = 0;
    if (rot !== 'free' && rot !== 'detent') return;
    flip.grabAngle = sim.angle;
    fingStart(performance.now(), sim.angle, 0);
    flickPeak = 0;
    rot = 'held';
    catching = true;
    syncMode();
    buzz(10);
  }
  /**
   * Where the finger pulls the glass: one to one, wherever the finger goes.
   * The desk and the screen's edges stop the glass itself (stepBody); the
   * finger may go on past them, and how fast it drove the glass into them
   * is how hard the blow is.
   */
  function tether(g, x, y, t) {
    body.tx = g.p0x + x - g.fx; body.ty = g.p0y + y - g.fy;
    fingPut(t, body.tx, body.ty);            // (its way, with its own times, for the glass as it is drawn: showPose)
  }
  /** The finger's angle about the glass, unwrapped, adds to where the glass is turned to. */
  function turnTo(g, x, y, t) {
    var dx = x - g.cx, dy = y - g.cy, ang = Math.atan2(dy, dx), d = ang - g.last;
    if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI;
    g.last = ang;
    // Close to the centre a finger's angle means little (a pixel of tremor
    // there is many degrees), so it counts in full only a little way out:
    // a glass caught at its waist stays put under a resting finger.
    var r = Math.sqrt(dx * dx + dy * dy), r0 = BODY.pivot * g.h;
    if (r < 2 * r0) d *= r > r0 ? (r - r0) / r0 : 0;
    if (g.ride) {
      // still spinning free under the finger: is this the next flick?
      g.rideD += d;
      if (g.rideD * body.w > BODY.rideAt * (body.w < 0 ? -body.w : body.w)) rideOn(g);
      else if (g.rideD * body.w < -BODY.rideAt * (body.w < 0 ? -body.w : body.w)) stopRide(g);
      return;
    }
    flip.grabAngle += d;
    fingPut(t, flip.grabAngle, 0);
  }
  /**
   * Let go. A moved glass falls to the desk from where it is (with the
   * speed the hand gave it) and is centred again; with Reduce Motion it
   * glides home. A turned one spins on if it was flung (not with Reduce
   * Motion, which keeps the old eased release), or settles on the end it
   * was heading for. `cancel`: the gesture was cut short (the page hid, the
   * screen turned), so it settles without a spin.
   */
  function letGo(g, cancel) {
    catching = false;                  // (lifted while still braking it: it carries on from here)
    if (g.kind === 'move') {
      held = false;
      body.air = !reduceMotion && (body.py < -1 || body.vy < -BODY.bounceMin);
      syncMode();
    }
    if (g.ride) { stopRide(g); body.w = 0; catching = false; }   // a touch too brief to tell: it stopped the glass
    if (g.kind === 'turn' && rot === 'held') {
      // A flick presses the sand on the domes: the harder it was, the more
      // the glass keeps of it. (Its peak counts, but no more than half again
      // what it was let go at: a jerk in the middle of a slow turn is no flick.)
      var gOut = 1.5 * lamNow * body.w * body.w * sim.geo.HB / sim.G;
      if (!cancel && sim.flick(flickPeak < gOut ? flickPeak : gOut) > 0) drainDamage(performance.now());
      flickPeak = 0;
      if (reduceMotion) releaseTurn();
      else if (!cancel && (body.w > BODY.wFree || body.w < -BODY.wFree)) { rot = 'free'; inertia0 = inertia(); }
      else enterDetent();
      syncMode();
    }
    if (g.mendable || mend.on) { g.mendable = false; endMend(false); }
  }
  /** A gesture cut short (the page hid, the screen turned): let go of the glass. */
  function cancelGesture() {
    var g = grab;
    if (!g) return;
    grab = null;
    try { stage.releasePointerCapture(g.id); } catch (err) {}
    letGo(g, true);
  }

  btnPlay.addEventListener('click', toggle);
  btnFlip.addEventListener('click', function () { startFlip(false); });
  btnReset.addEventListener('click', function () { buzz(10); reset(false); });

  // + Sand: tap for a pinch, hold for a pour
  function pourStart(e) {
    if (e.button) return;
    e.preventDefault();
    pour.held = true; pour.warned = false;
    pour.until = performance.now() + 240;
    btnSand.classList.add('held');
    try { btnSand.setPointerCapture(e.pointerId); } catch (err) {}
    buzz(8);
  }
  function pourEnd() {
    if (pour.held) saveSession();
    pour.held = false; btnSand.classList.remove('held');
  }
  btnSand.addEventListener('pointerdown', pourStart);
  btnSand.addEventListener('pointerup', pourEnd);
  btnSand.addEventListener('pointercancel', pourEnd);
  btnSand.addEventListener('lostpointercapture', pourEnd);
  btnSand.addEventListener('keydown', function (e) {
    if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { pour.held = true; pour.warned = false; }
  });
  btnSand.addEventListener('keyup', function (e) { if (e.key === ' ' || e.key === 'Enter') pourEnd(); });
  btnSand.addEventListener('blur', pourEnd);

  // mute + material shortcuts in the top bar
  function setMuted(m) {
    settings.muted = m; save();
    audio.setMuted(m);
    ringsUnheard();
    btnMute.setAttribute('aria-pressed', m ? 'true' : 'false');
    btnMute.setAttribute('aria-label', m ? 'Unmute sound' : 'Mute sound');
  }
  btnMute.addEventListener('click', function () { setMuted(!settings.muted); buzz(8); });
  // the Zen button: into Zen, and out of it again (the way back is said on the way in only)
  btnZen.addEventListener('click', function () {
    var on = !app.classList.contains('zen');
    buzz(8);
    if (setZen(on) && on) zenHint();
  });

  /**
   * Change something about the instrument behind a slow cross-fade. What is
   * asked for while the fade comes in waits with it and happens once the
   * instrument is out of sight: every `kind` of change asked for (the look,
   * the frame, the layers), and of one kind only the last, so four sands
   * tapped quickly set one, not four (each rebuilds the renderer's picture
   * of the sand and the glass).
   */
  var softTimer = 0, softQueue = [];
  function softSwap(kind, fn) {
    var k = 0;
    while (k < softQueue.length && softQueue[k].kind !== kind) k++;
    softQueue[k] = { kind: kind, fn: fn };                // a newer one of its kind takes the older one's place
    if (softTimer) return;
    assembly.classList.add('fade');
    softTimer = setTimeout(function () {
      var q = softQueue;
      softTimer = 0; softQueue = [];
      for (var i = 0; i < q.length; i++) q[i].fn();
      dirty = true;
      requestAnimationFrame(function () { if (!softTimer) assembly.classList.remove('fade'); });   // (unless the next one has begun)
    }, 380);
  }
  /** A change of that kind still waiting for the fade is given up (one made at once has overtaken it). */
  function softDrop(kind) {
    softQueue = softQueue.filter(function (q) { return q.kind !== kind; });
  }

  /* ---- the look: the sand and the frame's finish ------------------------ */
  // The sand (settings.sand: one of P.SANDS, or 'custom', a sand made from the colour
  // settings.sandColor) and the finish of the frame's caps (settings.finish: one of
  // P.FINISHES) are chosen apart. settings.theme, the material of releases before 1.14.0,
  // follows the sand while it is one of the six themes. While an awareness theme is on, the sand
  // and the finish in the glass are the theme's (sandId, finishId) and those settings keep the
  // person's own. Whether there is a frame at all is settings.frame; a theme always has one
  // (frameShown), and what is saved stays the person's own under it too.
  function own(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
  var awareShown = '';               // the awareness theme in the glass: an id of P.AWARENESS, '' none ("The awareness themes", below)
  var awareEnded = false;            // one was just ended by hand: None is brought into view on the cards' line as it is shown chosen
  /** A colour asked for, as the settings keep it: hue 0..360 to a tenth, two shares of 1 to a thousandth. Null when it is not one. */
  function sandColorIn(v) {
    var h = +v.h, sat = +v.s, l = +v.l;
    if (!isFinite(h) || !isFinite(sat) || !isFinite(l)) return null;
    h = Math.round((((h % 360) + 360) % 360) * 10) / 10;
    return { h: h >= 360 ? 0 : h, s: Math.round(Math.max(0, Math.min(1, sat)) * 1000) / 1000, l: Math.round(Math.max(0, Math.min(1, l)) * 1000) / 1000 };
  }
  /** The sand and the finish in the glass: the awareness theme's while one is on, else the person's own. */
  function sandId() { return awareShown ? P.AWARENESS[awareShown].sand : settings.sand; }
  function finishId() { return awareShown ? P.AWARENESS[awareShown].finish : settings.finish; }
  /** Whether the glass wears a frame: always under an awareness theme, else as the person chose. */
  function frameShown() { return !!awareShown || settings.frame; }
  /** What Tune's Frame shows chosen: 'none', or the finish in the glass. (None is the page's own word: no record of P.FINISHES.) */
  function frameChoice() { return frameShown() ? finishId() : 'none'; }
  var frameAsked = settings.frame;   // the frame the renderer has, or is about to have behind the fade
  /** The frame comes or goes, behind the fade, if it is not as it was last asked for. */
  function showFrame() {
    if (frameShown() === frameAsked) return;
    frameAsked = frameShown();
    softSwap('frame', function () {
      renderer.setFrame(frameAsked);
      layout();                                        // the bare glass can sit larger
    });
  }
  /** The sand in use, as the renderer is asked for it: an id, or the custom colour { h, s, l }. */
  function sandAsked() {
    var id = sandId();
    return id === 'custom' ? Store.colorOf(settings.sandColor) : id;
  }
  /** The sand's whole record: one of P.SANDS, or the custom sand made from its colour. */
  function sandRecord() {
    var c = sandAsked();
    return typeof c === 'object' ? P.customSand(c.h, c.s, c.l) : P.SANDS[c];
  }
  /**
   * The renderer is given the look the settings name (and Real sand its colours, which it
   * takes from the renderer's table). One of the six sands over its own caps is the
   * renderer's own bundle, exactly as it has always been drawn; anything else is put
   * together by setLook, which is told the finish too when a band is inlaid in it (#80).
   * `live`: the colour table only (a colour being dragged).
   */
  function lookToRenderer(live) {
    var fin = P.FINISHES[finishId()], look = { sand: sandAsked(), material: fin.theme };
    if (fin.cap.band) look.finish = fin.id;
    if (look.sand === fin.theme && !look.finish) renderer.setTheme(fin.theme);
    else if (live) renderer.setLook(look, true);
    else renderer.setLook(look);
    if (realEng) realEng.setPalette();
  }
  /**
   * The page wears the sand: every sand of P.SANDS has its colours in
   * the style sheet (data-theme); the custom sand's are set on the root element. Its name, or
   * the awareness theme's while one is on, is at the top of the screen (a tap on it opens Tune there:
   * btnTheme), and the controls that choose it show it chosen.
   */
  function showSand(live) {
    var rec = sandRecord(), root = document.documentElement, ui = rec.ui;
    if (rec.id === 'custom') {
      root.removeAttribute('data-theme');
      root.style.setProperty('--accent', ui.accent);
      root.style.setProperty('--accent-ink', ui.accentInk);
      root.style.setProperty('--glow', ui.glow);
      root.style.setProperty('--glow-a', String(ui.glowA));
    } else {
      root.dataset.theme = rec.id;
      ['--accent', '--accent-ink', '--glow', '--glow-a'].forEach(function (k) { root.style.removeProperty(k); });
    }
    themeName.textContent = awareShown ? P.AWARENESS[awareShown].name : rec.name;
    btnTheme.classList.toggle('theme', !!awareShown);
    btnTheme.setAttribute('aria-label', themeName.textContent + (awareShown ? ', change the theme' : ', change the sand'));
    checkOne('#sands [data-sand]', 'sand', sandId());
    // the custom sand's swatch wears its colour once there is one (until then the colours of every sand)
    var c = Store.colorOf(settings.sandColor), orb = $('orb-custom'), well = $('sand-color');
    if (orb) orb.style.background = c ? customOrb(c) : '';
    if ($('sandcolor-rows')) $('sandcolor-rows').hidden = sandId() !== 'custom';
    if (well && c && !live) well.value = hexOf(P.customSand.clamp(c.h, c.s, c.l));   // (the colour really used, not the one asked)
    checkOne('#finishes [data-finish]', 'finish', frameChoice());
    holdFold('aware-open', P.AWARE_ORDER.indexOf(sandId()) >= 0);
    holdFold('aware-frames-open', frameShown() && P.AWARE_FINISHES.indexOf(finishId()) >= 0);
    showThemes();
    if (awareEnded) { awareEnded = false; themeChosenInView(); }   // (sideways only: nothing under a finger moves)
    shapeSand(rec);
  }
  /** The custom sand's swatch in its colour c, as the style sheet draws the others. */
  function customOrb(c) {
    var o = P.customSand(c.h, c.s, c.l).ui.orb;
    return 'radial-gradient(circle at 32% 26%, rgba(255, 255, 255, 0.6), transparent 29%), linear-gradient(160deg, ' + o[0] + ', ' + o[1] + ' 55%, ' + o[2] + ')';
  }
  /*
   * The folds. The awareness sands, the awareness frames and the Sound tab's three levels (Balance)
   * come folded under one row each (index.html: .fold, whose aria-controls names the group): the
   * group is `hidden`, so its controls are out of the Tab order and a screen reader passes them by.
   * The row opens it and folds it again. An awareness group that holds the choice in use opens by
   * itself and stays open (its row aria-disabled), so what is chosen is never hidden; Balance is
   * never held. Nothing of it is saved.
   */
  function setFold(row, open) {
    var box = $(row.getAttribute('aria-controls'));
    row.setAttribute('aria-expanded', open ? 'true' : 'false');
    if (box && box.hidden === open) box.hidden = !open;
  }
  /** `used`: one of the group is in use. */
  function holdFold(id, used) {
    var row = $(id);
    if (!row) return;
    if (used) { row.setAttribute('aria-disabled', 'true'); setFold(row, true); }
    else row.removeAttribute('aria-disabled');
  }
  Array.prototype.forEach.call(document.querySelectorAll('.fold'), function (row) {
    row.addEventListener('click', function () {
      if (row.getAttribute('aria-disabled') === 'true') return;
      var open = row.getAttribute('aria-expanded') !== 'true', box = $(row.getAttribute('aria-controls'));
      setFold(row, open);
      if (open && box) box.scrollIntoView({ block: 'nearest', behavior: reduceMotion ? 'auto' : 'smooth' });   // (it may open under the sheet's edge)
    });
  });
  /** In a group of radios, the one whose data-<key> is `value` is the one checked. */
  function checkOne(sel, key, value) {
    var b = document.querySelectorAll(sel);
    for (var i = 0; i < b.length; i++) b[i].setAttribute('aria-checked', b[i].dataset[key] === value ? 'true' : 'false');
  }
  /** "#rrggbb" of a colour { h, s, l } (hue in degrees, two shares of 1), and back. */
  function hexOf(c) {
    var sat = c.s, l = c.l, k = function (n) { return (n + c.h / 30) % 12; }, a = sat * Math.min(l, 1 - l);
    var f = function (n) { var v = Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)))); return (v < 16 ? '0' : '') + v.toString(16); };
    return '#' + f(0) + f(8) + f(4);
  }
  function hslOfHex(hex) {
    var m = /^#([0-9a-f]{6})$/i.exec(hex || '');
    if (!m) return null;
    var v = parseInt(m[1], 16), r = (v >> 16) / 255, g = ((v >> 8) & 255) / 255, b = (v & 255) / 255;
    var mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn, h = 0, sat = 0;
    if (d > 1e-9) {
      sat = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
      h = mx === r ? ((g - b) / d + (g < b ? 6 : 0)) * 60 : mx === g ? ((b - r) / d + 2) * 60 : ((r - g) / d + 4) * 60;
    }
    return { h: h, s: sat, l: l };
  }
  var dragRaf = 0, dragging = false;                   // a colour being dragged (dragSand): the next frame shows it
  /** The look the settings name is shown, saved, and given to the renderer: behind the fade, or at once. */
  function lookChosen(soft) {
    save();
    dragging = false;                                  // (a colour still being dragged has been overtaken)
    showSand();
    if (soft) softSwap('look', function () { lookToRenderer(false); });
    else { softDrop('look'); lookToRenderer(false); }
    showFrame();                                       // (after the look: a theme that comes or goes may bring a frame or take it)
    dirty = true;
  }
  /**
   * Choose the sand: an id of P.SANDS, a colour { h, s, l } (a custom sand; the colour
   * really used is P.customSand.clamp of it), or 'custom' for the custom sand made last.
   * The frame keeps its finish; an awareness theme ends (ownLook), and someone who has no frame of
   * their own (None) has the bare glass again. Anything else is no sand
   * and changes nothing, nor does the sand the theme that is on has in the glass already.
   */
  function setSand(v, soft) {
    var c;
    if (awareShown && v === sandId()) return;
    if (v && typeof v === 'object') {
      if (!(c = sandColorIn(v))) return;
      ownLook();
      settings.sand = 'custom'; settings.sandColor = c.h + ',' + c.s + ',' + c.l;
    } else if (v === 'custom') {
      if (!Store.colorOf(settings.sandColor)) return;
      ownLook();
      settings.sand = 'custom';
    } else if (typeof v === 'string' && own(P.SANDS, v)) {
      ownLook();
      settings.sand = v;
      if (own(P.THEMES, v)) settings.theme = v;
    } else return;
    lookChosen(soft);
  }
  /**
   * A custom colour while it is being dragged in a picker: as many calls as the picker
   * makes, and the sand in the glass follows at most once a frame, by its colour table
   * alone. The glass and the frame are drawn again when the drag ends: setSand, with the
   * colour it ended on. Nothing is saved meanwhile.
   */
  function dragSand(v) {
    var c = v && typeof v === 'object' ? sandColorIn(v) : null;
    if (!c) return;
    ownLook();
    settings.sand = 'custom'; settings.sandColor = c.h + ',' + c.s + ',' + c.l;
    softDrop('look');
    dragging = true;
    if (dragRaf) return;
    dragRaf = requestAnimationFrame(function () {
      dragRaf = 0;
      if (!dragging) return;
      dragging = false;
      showSand(true);
      lookToRenderer(true);
      dirty = true;
    });
  }
  /**
   * Choose the frame: a finish, an id of P.FINISHES, which puts the frame on, or 'none', which takes
   * it off and keeps the finish for the next time. The sand stays; an awareness theme ends (ownLook).
   */
  function setFinish(id, soft) {
    if (id === 'none') {
      if (!frameShown()) return;
      ownLook();
      settings.frame = false; save();
      showSand();
      showFrame();
      return;
    }
    if (typeof id !== 'string' || !own(P.FINISHES, id) || (awareShown && id === finishId())) return;
    ownLook();
    settings.frame = true; settings.finish = id;
    lookChosen(soft);
  }
  /**
   * One of the six materials of the releases before 1.14.0, sand and caps together: the
   * sand of that name and the finish of its caps, in one save and one cross-fade.
   */
  function setTheme(id, soft) {
    if (typeof id !== 'string' || !own(P.THEMES, id)) return;
    ownLook();
    settings.theme = settings.sand = id;
    settings.finish = P.finishOf(id);
    lookChosen(soft);
  }
  /* ---- the awareness themes ------------------------------------------- */
  /*
   * A theme (P.AWARENESS; docs/design/themes.md) is a sand and the frame of the same colour, known
   * by a cancer and a month. Tune's Sand tab offers them in one line of cards (#themes): None, the
   * person's own sand and frame; This month; and the ten, the present month's first. The card chosen
   * is settings.aware, and awareShown is the theme in the glass ('' none). settings.sand and
   * settings.finish are the person's own all the while, so nothing else is kept to give them back.
   *
   *  - A theme chosen by hand stays, in any month, until another card is chosen, or the sand or the
   *    frame is changed by hand: then None is the chosen card, and what is in the glass, with that
   *    change, is the person's own (ownLook).
   *  - This month shows the theme of the day by the device's own calendar (P.awarenessOn: a month's
   *    several themes take turns, one a day), and the person's own look in a month without one, where
   *    a sand or a frame changed by hand ends nothing: there is no theme to end.
   *  - The day is looked at when the app starts, every 10 s while it is open, and whenever it comes
   *    back to the front. A glass that runs or is paused keeps the look it began in; the new day's
   *    comes behind the usual cross-fade as it ends, or with the new glass when it is made new
   *    (Reset, another duration), and at once while the glass waits. Closed in the middle of a run and
   *    opened on another day, the glass still has its look (the session's `aware`).
   *  - The cards themselves (This month's words, the marks "this month", the order) follow the day under
   *    None and a theme chosen by hand too: as Tune opens, and as the app comes back with Tune open.
   *  - A theme always has its frame. Someone who chose None sees it while the theme is on, and has the
   *    bare glass back with the card None, in a month without a theme, or with a sand changed by hand:
   *    settings.frame is written by a tap on None or on a finish alone (and by the reset link).
   *  - Dark or light is not a theme's.
   */
  var themesEl = $('themes'), awareTimer = 0;
  var THEME_PEEK = 24;               // px of the next card left in view beside a card brought into view
  /** The theme the card chosen gives at `date`: its id, or '' for none. */
  function awareAt(date) {
    if (settings.aware === 'month') return P.awarenessOn(date);
    return typeof settings.aware === 'string' && own(P.AWARENESS, settings.aware) ? settings.aware : '';
  }
  /** What is in the glass is the person's own from here: a theme on is ended, its sand and finish kept as they stand (settings.frame is left alone: showFrame). */
  function ownLook() {
    if (!awareShown) return;
    settings.sand = sandId(); settings.finish = finishId();
    settings.aware = 'none'; awareShown = '';
    awareEnded = true;
  }
  /** Choose a card: 'none', 'month', or a theme of P.AWARENESS. One save, and one cross-fade where the look changes. */
  function setAware(v, soft) {
    if (v !== 'none' && v !== 'month' && !(typeof v === 'string' && own(P.AWARENESS, v))) return;
    var was = awareShown;
    settings.aware = v;
    awareShown = awareAt(new Date());
    if (awareShown !== was) lookChosen(soft);
    else { save(); showThemes(); }
  }
  /** This month: the day looked at again, and its look shown if the glass is not in the middle of a run (`fresh`: it is being made new, out of sight). */
  function awareStep(fresh) {
    if (settings.aware !== 'month') { if (sheetOpen === sheetSettings) themesOfDay(); return; }   // (the cards say the day's words whichever is chosen)
    var id = awareAt(new Date());
    if (id === awareShown || (!fresh && (T.state === 'running' || T.state === 'paused'))) { showThemes(); return; }
    awareShown = id;
    showSand();                                        // (nothing to save: the card chosen is the same)
    if (fresh) { softDrop('look'); lookToRenderer(false); }
    else softSwap('look', function () { lookToRenderer(false); });
    showFrame();                                       // (behind the fade even in a sweep: the frame changes the size of the glass)
    dirty = true;
  }
  /** A card: its swatch, its name, and a line of words under it. */
  function themeCard(id) {
    var b = document.createElement('button'), orb = document.createElement('span'), tx = document.createElement('span');
    b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', 'false'); b.dataset.aware = id;
    orb.setAttribute('aria-hidden', 'true');
    tx.className = 'tx';
    ['nm', 'sm'].forEach(function (c) { var s = document.createElement('span'); s.className = c; tx.appendChild(s); });
    b.appendChild(orb); b.appendChild(tx);
    themesEl.appendChild(b);
  }
  function setText(el, text) { if (el.textContent !== text) el.textContent = text; }
  /** The cards as they stand today: their order, their words, their swatches, and the one chosen. */
  function showThemes() {
    var now = new Date(), due = P.awarenessOn(now), first = P.awarenessIn(now), order, i, id, a, b, sand, word, name, c, bg, at = document.activeElement;
    if (settings.aware === 'month') { if (!awareTimer) awareTimer = setInterval(function () { awareStep(false); }, 10000); }
    else if (awareTimer) { clearInterval(awareTimer); awareTimer = 0; }
    if (!themesEl) return;
    order = ['none', 'month'].concat(first, P.AWARENESS_ORDER.filter(function (x) { return first.indexOf(x) < 0; }));
    for (i = 0; i < order.length; i++) {
      id = order[i]; a = P.AWARENESS[id === 'month' ? due : id];
      b = themesEl.querySelector('[data-aware="' + id + '"]');
      if (themesEl.children[i] !== b) themesEl.insertBefore(b, themesEl.children[i]);
      sand = a ? a.sand : settings.sand;
      if (id === 'none') { name = 'None'; word = 'Your own sand and frame'; }
      else if (id === 'month') {
        name = 'This month';
        word = a ? a.name : 'No theme in ' + P.MONTHS[now.getMonth()];
        if (settings.aware === 'month' && awareShown !== due) word += ', after this glass';
      } else { name = a.name; word = P.SANDS[a.sand].name + ', ' + P.MONTHS[a.month - 1] + (first.indexOf(id) >= 0 ? ', this month' : ''); }
      setText(b.querySelector('.nm'), name); setText(b.querySelector('.sm'), word);
      c = sand === 'custom' ? Store.colorOf(settings.sandColor) : null;
      bg = c ? customOrb(c) : '';
      b.firstChild.className = 'orb orb-' + sand;
      b.firstChild.style.background = bg;
    }
    // (a card that is moved lets the keyboard's focus go: it is given back)
    if (at && at !== document.activeElement && themesEl.contains(at)) { try { at.focus({ preventScroll: true }); } catch (e) {} }
    checkOne('#themes [data-aware]', 'aware', settings.aware);
  }
  /** A card brought whole into view along the line, with a little of the one beside it. */
  function themeInView(b, smooth) {
    if (!b || !b.getClientRects().length) return;
    var line = themesEl.getBoundingClientRect(), r = b.getBoundingClientRect(), d = 0;
    if (r.left < line.left + THEME_PEEK) d = r.left - line.left - THEME_PEEK;
    else if (r.right > line.right - THEME_PEEK) d = Math.min(r.right - line.right + THEME_PEEK, r.left - line.left - THEME_PEEK);
    if (d) themesEl.scrollBy({ left: d, behavior: smooth && !reduceMotion ? 'smooth' : 'auto' });
  }
  /** The chosen card in view, as the Sand tab is shown. */
  function themeChosenInView() { if (themesEl) themeInView(themesEl.querySelector('[aria-checked="true"]'), false); }
  /** The cards written again while the line stands open: a chosen theme that another month's order moves along it stays in view. */
  function themesOfDay() {
    var b = themesEl && themesEl.querySelector('[aria-checked="true"]'), at = b ? b.offsetLeft : 0;
    showThemes();
    if (b && b.offsetLeft !== at) themeChosenInView();   // (else the line is left where a finger may have put it)
  }
  if (themesEl) {
    ['none', 'month'].concat(P.AWARENESS_ORDER).forEach(themeCard);
    themesEl.addEventListener('click', function (e) {
      var b = e.target.closest('[data-aware]');
      if (!b) return;
      setAware(b.dataset.aware, true);
      themeInView(b, true);
      buzz(8);
    });
    // (a key's focus only: a card that moved as a finger or a mouse pressed it would not be the one let go on)
    themesEl.addEventListener('focusin', function (e) {
      var keyed = true;
      try { keyed = e.target.matches(':focus-visible'); } catch (err) { /* (a browser without it) */ }
      if (keyed) themeInView(e.target.closest('[data-aware]'), false);
    });
  }
  // back to the front (a phone's timers sleep in the background): the day may have changed meanwhile
  document.addEventListener('visibilitychange', function () { if (!document.hidden) awareStep(false); });
  window.addEventListener('pageshow', function () { awareStep(false); });
  window.addEventListener('focus', function () { awareStep(false); });

  // The sands of Tune. Custom with no colour made yet starts from a sea green, so that the tap
  // shows at once and the well below it is there to change it.
  var CUSTOM_FIRST = { h: 185, s: 0.5, l: 0.5 };
  if ($('sands')) $('sands').addEventListener('click', function (e) {
    var b = e.target.closest('[data-sand]');
    if (!b) return;
    var id = b.dataset.sand;
    if (id === 'custom' && !Store.colorOf(settings.sandColor)) setSand(CUSTOM_FIRST, true);
    else setSand(id, true);
    buzz(8);
  });
  // The well: the colour input itself. While a finger moves in the phone's picker the sand
  // follows by its colour table (dragSand); when it is let go the glass is drawn again, saved.
  if ($('sand-color')) {
    $('sand-color').addEventListener('input', function (e) { var c = hslOfHex(e.target.value); if (c) dragSand(c); });
    $('sand-color').addEventListener('change', function (e) { var c = hslOfHex(e.target.value); if (c) setSand(c); });
  }
  if ($('finishes')) $('finishes').addEventListener('click', function (e) {
    var b = e.target.closest('[data-finish]');
    if (b) { setFinish(b.dataset.finish, true); buzz(8); }
  });

  /* ---- duration pills ----------------------------------------------- */
  // The six pills under the glass are the setting `quick`, six whole minute counts in the order the
  // person set them (Tune's Settings tab sets each with the custom-duration dial). Two may be the same
  // number: the lit one is the first whose minutes are the glass's; none, and Custom is lit.
  var quickBtns = $('quick') ? $('quick').querySelectorAll('button[data-quick]') : [];
  /** The six minute counts: the setting, or the default six should it ever not be six of 1 to 99. */
  function quickMins() {
    return Store.quickOf(settings.quick) || Store.quickOf(settingDefault('quick'));
  }
  function minutesSaid(m) { return m + (m === 1 ? ' minute' : ' minutes'); }
  /** Each pill under the glass, and each button of Tune's Settings tab, shows its minutes. */
  function showQuick() {
    var mins = quickMins(), pills = durations.querySelectorAll('.pill[data-quick]'), i;
    for (i = 0; i < pills.length; i++) {
      var m = mins[+pills[i].dataset.quick];
      pills[i].dataset.min = m;
      pills[i].innerHTML = m + '<i>m</i>';
      pills[i].setAttribute('aria-label', minutesSaid(m));
    }
    for (i = 0; i < quickBtns.length; i++) {
      var k = +quickBtns[i].dataset.quick, q = mins[k];
      quickBtns[i].innerHTML = q + '<i>m</i>';
      quickBtns[i].setAttribute('aria-label', 'Quick duration ' + (k + 1) + ': ' + minutesSaid(q) + ', change');
    }
  }
  function syncPills() {
    var pills = durations.querySelectorAll('.pill[data-min]'), hit = false;
    for (var i = 0; i < pills.length; i++) {
      var on = !seq.rest && !hit && +pills[i].dataset.min * 60000 === T.durationMs;   // (the first of two the same)
      pills[i].setAttribute('aria-checked', on ? 'true' : 'false');
      if (quickBtns[i]) quickBtns[i].classList.toggle('lit', on);                    // (Tune shows which one the glass has)
      if (on) hit = true;
    }
    pillCustom.setAttribute('aria-pressed', hit ? 'false' : 'true');
    customLabel.textContent = hit ? 'Custom' : (seq.rest ? seqBrief(T.durationMs, seq.rest, seq.rounds, seq.long) : fmt(T.durationMs)[0]);
    if (!hit && seq.rest && seq.long) {                 // the long break's minutes after its "+": a bar of 340 px or less shows the "+" alone (styles.css)
      var lm = document.createElement('span');
      lm.className = 'long-min'; lm.textContent = Math.round(seq.long / 60000);
      customLabel.appendChild(lm);
    }
    pillCustom.setAttribute('aria-label', 'Custom duration' + (seq.rest ? ': ' + seqSpoken(T.durationMs, seq.rest, seq.rounds, seq.long) : ''));
    pillCustom.classList.toggle('seq', seq.rest > 0);
    app.classList.toggle('seq', seq.rest > 0);
    pillCustom.classList.toggle('long', customLabel.textContent.length > 9);
    pillCustom.classList.toggle('longest', seq.long > 0 && customLabel.textContent.length > 11);   // ("99:59·60 ×12+60": its own rules, styles.css)
    // the Patterns pill: its ring and glyph in the accent while a pattern is the glass's (Custom keeps the figures)
    var pat = PATTERNS[settings.pattern];
    pillPatterns.classList.toggle('cur', !!pat);
    pillPatterns.setAttribute('aria-label', pat ? 'Patterns: ' + pat.name : 'Patterns');
  }
  /** A sequence in a few characters, for the Custom pill: "25·5 ×4" (minutes; with seconds, "1:30·5"); with a long break "25·5 ×4+" (its minutes follow in a span of their own: syncPills). */
  function seqBrief(work, rest, rounds, long) {
    function brief(ms) { return ms % 60000 ? Math.floor(ms / 60000) + ':' + pad2(Math.round(ms / 1000) % 60) : '' + ms / 60000; }
    return brief(work) + '·' + brief(rest) + (rounds > 1 ? ' ×' + rounds : '') + (long > 0 ? '+' : '');
  }
  /** A length in words: "25 minutes", "1 minute 16 seconds". */
  function saySpan(ms) {
    var sec = Math.round(ms / 1000), m = Math.floor(sec / 60), out = [];
    sec %= 60;
    if (m) out.push(m + (m === 1 ? ' minute' : ' minutes'));
    if (sec || !m) out.push(sec + (sec === 1 ? ' second' : ' seconds'));
    return out.join(' ');
  }
  /** ... and in words, for screen readers: "25 minutes, then rest 5 minutes, 4 rounds" (", then a long break of 15 minutes"). */
  function seqSpoken(work, rest, rounds, long) {
    return saySpan(work) + ', then rest ' + saySpan(rest) + (rounds > 1 ? ', ' + rounds + ' rounds' : '') +
      (long > 0 ? ', then a long break of ' + saySpan(long) : '');
  }
  durations.addEventListener('click', function (e) {
    var pill = e.target.closest('.pill');
    if (!pill) return;
    buzz(8);
    settings.pattern = ''; settings.longMs = 0;         // (a quick duration is no pattern, even one of the same length)
    setDuration(+pill.dataset.min * 60000);
  });
  /**
   * Quick duration i set to m minutes: saved, and the pill under the glass changes at once. The
   * glass keeps its time; the lit pill follows by number (none the same: Custom is lit).
   */
  function setQuick(i, m) {
    var mins = quickMins().slice();
    mins[i] = Math.max(1, Math.min(99, Math.round(m)));
    settings.quick = mins.join(','); save();
    showQuick();
    syncPills();
  }
  for (var qi = 0; qi < quickBtns.length; qi++) {
    quickBtns[qi].addEventListener('click', function (e) {
      buzz(8);
      openQuick(+e.currentTarget.dataset.quick);
    });
  }
  // any length you like: the Custom button, or simply tap the time
  pillCustom.addEventListener('click', function () { buzz(8); openCustom(pillCustom); });
  $('readout').addEventListener('click', function () { buzz(8); openCustom(null); });

  /* ---- patterns ----------------------------------------------------- */
  // The Patterns pill (from 1.25.0): nine named patterns in two groups, each a glass the person could set
  // with Custom, and a short card on what it is and how well it is supported (folded under its "?"). The
  // card words are typed here from checked sources (the guide lists them in full); nothing is loaded.
  // Choosing one fills the glass and leaves it waiting for Start; the pattern stays the glass's
  // (settings.pattern) while its figures hold (checkPattern), and a Calm one lights the breathing glow its
  // own way (lightOn) without touching the person's own breathing setting.
  var POMODORO_ROW = '25/5';                     // the row's name: the figures, as its neighbours (the method's name is in its card)
  var PATTERNS = {
    pomodoro: { group: 'focus', name: POMODORO_ROW, work: 1500000, rest: 300000, rounds: 4, long: 900000, fig: '×4+15', len: '',
      aka: 'Known as the Pomodoro Technique®',
      ev: 'Tested in small studies',
      text: '25 minutes of work, a 3–5 minute break (here 5); after four, a longer 15–30 minute break (here 15). Devised by Francesco Cirillo as a student in the late 1980s; described in his 2006 paper. Small student studies give mixed results against breaks taken at will.',
      caution: 'Pomodoro Technique® is a trademark claimed by Francesco Cirillo. This app is not affiliated with or endorsed by him.',
      src: 'Cirillo, The Pomodoro Technique, 2006' },
    '52-17': { group: 'focus', name: '52/17', work: 3120000, rest: 1020000, rounds: 1, long: 0, fig: '', len: '',
      ev: 'A company\'s own data',
      text: '52 minutes of work, 17 off. In 2014 DeskTime, a time-tracking company, reported this as the rhythm of its top 10% of users, ranked by its own app-based score. Not peer-reviewed; its later data gave 112/26 (2021) and 75/33 (2025).',
      src: 'DeskTime in The Daily Muse, 2014 (Mashable copy); DeskTime blog, 2024' },
    '50-10': { group: 'focus', name: '50/10', work: 3000000, rest: 600000, rounds: 1, long: 0, fig: '', len: '',
      ev: 'A convention, no single source',
      text: '50 minutes of work, a 10-minute break: a common rule of thumb with no single author. UK workplace guidance on screen work gives \'5–10 minutes after 50–60 minutes\' as an example of short, frequent breaks. Not tested as a timer pattern.',
      src: 'Convention; example from HSE screen-work guidance, 2003' },
    '90-20': { group: 'focus', name: '90/20', work: 5400000, rest: 1200000, rounds: 1, long: 0, fig: '', len: '',
      ev: 'An idea from research, not tested as a timer',
      text: '90 minutes of work, 20 of rest. Drawn from Kleitman\'s idea of a roughly 90-minute rest–activity cycle, clear in sleep but disputed when awake, and turned into a break rule by Rossi (1991). Not tested as a timer.',
      src: 'Kleitman, 1982 (abstract); Kirkus review of Rossi & Nimmons, 1991' },
    coherent: { group: 'calm', name: 'Coherent breathing', work: 300000, rest: 0, rounds: 1, long: 0, fig: '4·6', len: '5 min', say: 'in 4, out 6',
      ev: 'Tested in trials, mostly with biofeedback',
      text: 'Slow breathing at about six breaths a minute, here in for 4 seconds and out for 6. From heart-rhythm biofeedback research by Vaschillo and Lehrer. Trials, mostly with biofeedback and weeks of practice, show modest drops in stress and anxiety. Breathe gently; stop if dizzy.',
      src: 'Lehrer, Vaschillo & Vaschillo, 2000; Lehrer et al. meta-analysis, 2020' },
    box: { group: 'calm', name: 'Box breathing', work: 300000, rest: 0, rounds: 1, long: 0, fig: '4·4·4·4', len: '5 min', say: 'in 4, hold 4, out 4, hold 4',
      ev: 'Tested in small studies',
      text: 'Breathe in 4, hold 4, out 4, hold 4. Used for stress in police and military training, and taught as "box breathing" by former Navy SEAL Mark Divine. Small studies only; in one trial it did no better than brief meditation.',
      caution: 'Shorten all counts if straining. Stop if dizzy.',
      src: 'Divine, Time, 2016; Balban et al., Cell Reports Medicine, 2023' },
    '478': { group: 'calm', name: '4-7-8 breathing', work: 76000, rest: 0, rounds: 1, long: 0, fig: '×4', len: '', say: 'four breaths',
      ev: 'Tested in small studies',
      text: 'In through the nose for 4, hold for 7, out through the mouth for 8, four times. Taught by physician Andrew Weil. A few small studies, mixed results. Weil suggests no more than four breaths at a time at first.',
      caution: 'Light-headedness may occur at first; stop if dizzy.',
      src: 'Weil, 4-7-8 Breath (patient handout, University of Arizona)' },
    sigh: { group: 'calm', name: 'Cyclic sighing', work: 300000, rest: 0, rounds: 1, long: 0, fig: '', len: '5 min',
      ev: 'Tested in one small trial',
      text: 'Two breaths in through the nose, the second a short top-up, then a long, slow breath out. In one small Stanford trial (2023), 5 minutes a day lifted mood a little more than brief meditation; anxiety fell equally. The light\'s timing is ours.',
      caution: 'Exhale slowly without forcing; stop if dizzy.',
      src: 'Balban et al., Cell Reports Medicine, 2023' },
    sit: { group: 'calm', name: 'Quiet sit', work: 600000, rest: 0, rounds: 1, long: 0, fig: '', len: '10 min',
      ev: 'Taught programmes tested in trials',
      text: 'Sit quietly for 10 or 20 minutes; the light stays off. Taught meditation programmes show small-to-moderate drops in anxiety, depression and pain in randomised trials. A plain silent sit is less studied. Stop if it brings up distress. Not a treatment.',
      src: 'Goyal et al., JAMA Internal Medicine, 2014' }
  };
  var PATTERN_ORDER = ['pomodoro', '52-17', '50-10', '90-20', 'coherent', 'box', '478', 'sigh', 'sit'];
  var PATTERN_GROUPS = [
    { id: 'focus', name: 'Focus',
      note: 'Short breaks tend to leave people less tired and more energetic, but their effect on how much gets done is small or unclear. In small student studies, fixed breaks and breaks taken at will have each come out ahead; no schedule is proven best.' },
    { id: 'calm', name: 'Calm',
      note: 'Breathing exercises have been tested in small randomised trials. Taken together, they show a small-to-moderate drop in reported stress, but the patterns are rarely compared with each other, and none is a treatment.' }
  ];
  function patternOf(id) { return Object.prototype.hasOwnProperty.call(PATTERNS, id) ? PATTERNS[id] : null; }
  /** Whether the glass's figures are still pattern p's: a Focus one all four (work, rest, rounds, long break); a Calm one no rest, any length. */
  function patternFits(p) {
    if (p.group === 'calm') return !settings.restMs;
    return settings.durationMs === p.work && settings.restMs === p.rest && settings.rounds === p.rounds && settings.longMs === p.long;
  }
  /** The pattern ends where its figures no longer fit (it is only ever cleared here, never set). `saving`: save it too. */
  function checkPattern(saving) {
    if (!settings.pattern) return false;
    var p = patternOf(settings.pattern);
    if (p && patternFits(p)) return false;
    settings.pattern = '';
    if (saving) save();
    return true;
  }
  /** A pattern chosen: the glass filled with it, waiting for Start, whatever it was doing. */
  function choosePattern(id) {
    var p = patternOf(id);
    if (!p) return;
    settings.longMs = p.long;                           // (before setDuration, whose save writes all of them)
    settings.pattern = id;
    setDuration(p.work, p.rest, p.rounds, false);
  }
  /** Tune's breathing touched: a Calm pattern's light gives way to the person's own (the glass keeps its time). True if one ended. */
  function endCalm() {
    var p = patternOf(settings.pattern);
    if (!p || p.group !== 'calm') return false;
    settings.pattern = ''; save();
    syncPills();
    return true;
  }

  /* the menu: a sheet of the nine, each with a "?" that folds its card open under it */
  var sheetPatterns = $('sheet-patterns'), patBody = sheetPatterns.querySelector('.pat-body');
  var pat = { built: false, open: null, peek: null, timer: 0, hide: 0 };   // the card a press holds open (one at a time); the one passing under a resting pointer
  function patEl(tag, cls, text) {
    var el = document.createElement(tag);
    if (cls) el.className = cls;
    if (text) el.textContent = text;
    return el;
  }
  /** A "?" for the card `cardId`, said "About <name>". */
  function patQ(cardId, name) {
    var q = patEl('button', 'pat-q', '?');
    q.type = 'button';
    q.setAttribute('aria-expanded', 'false');
    q.setAttribute('aria-controls', cardId);
    q.setAttribute('aria-label', 'About ' + name);
    return q;
  }
  function buildPatterns() {
    pat.built = true;
    PATTERN_GROUPS.forEach(function (g) {
      var box = patEl('div', 'pat-group'), head = patEl('div', 'pat-head'), h = patEl('h3', '', g.name);
      box.setAttribute('role', 'group');
      box.setAttribute('aria-labelledby', 'pat-h-' + g.id);
      h.id = 'pat-h-' + g.id;
      head.appendChild(h);
      head.appendChild(patQ('pat-card-' + g.id, g.name));
      box.appendChild(head);
      var note = patEl('div', 'pat-card');
      note.id = 'pat-card-' + g.id; note.hidden = true;
      note.appendChild(patEl('p', 'pat-text', g.note));
      box.appendChild(note);
      PATTERN_ORDER.forEach(function (id) {
        var p = PATTERNS[id];
        if (p.group !== g.id) return;
        var row = patEl('div', 'pat-row'), pick = patEl('button', 'pat-pick'), fig = patEl('span', 'pat-fig', p.fig);
        pick.type = 'button';
        pick.dataset.pattern = id;
        pick.setAttribute('aria-label', p.name + ', ' + (p.say ? p.say + ', ' : '') + (p.rest ? seqSpoken(p.work, p.rest, p.rounds, p.long) : saySpan(p.work)));   // the row's figures in words ("in 4, out 6")
        pick.appendChild(patEl('span', 'pat-name', p.name));
        if (p.len) fig.appendChild(patEl('span', p.fig ? 'pat-len' : '', p.len));
        pick.appendChild(fig);
        row.appendChild(pick);
        row.appendChild(patQ('pat-card-' + id, p.name));
        box.appendChild(row);
        var card = patEl('div', 'pat-card');
        card.id = 'pat-card-' + id; card.hidden = true;
        if (p.aka) card.appendChild(patEl('p', 'pat-aka', p.aka));
        card.appendChild(patEl('p', 'pat-ev', p.ev));
        card.appendChild(patEl('p', 'pat-text', p.text));
        if (p.caution) card.appendChild(patEl('p', 'pat-caution', p.caution));
        card.appendChild(patEl('p', 'pat-src', p.src));
        box.appendChild(card);
      });
      patBody.appendChild(box);
    });
    // a mouse or a pen resting on a "?" shows its card over the list for as long as it stays there or on
    // the card (a finger never hovers: its tap is a press)
    Array.prototype.forEach.call(patBody.querySelectorAll('.pat-q'), function (q) {
      var card = $(q.getAttribute('aria-controls'));
      q.addEventListener('pointerenter', function (e) {
        if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
        clearTimeout(pat.timer); clearTimeout(pat.hide);   // (a card passing from the "?" before stays until this one shows)
        if (pat.peek && pat.peek !== card && !card.hidden) patUnpeek();   // (this one is pinned, under its row already)
        pat.timer = setTimeout(function () { if (card.hidden) patOpenCard(card, false); }, 220);
      });
      q.addEventListener('pointerleave', function (e) {
        if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
        clearTimeout(pat.timer);
        patLeft(e.relatedTarget);
      });
      card.addEventListener('pointerenter', function (e) {
        if ((e.pointerType === 'mouse' || e.pointerType === 'pen') && pat.peek === card) clearTimeout(pat.hide);
      });
      card.addEventListener('pointerleave', function (e) {
        if ((e.pointerType === 'mouse' || e.pointerType === 'pen') && pat.peek === card) patLeft(e.relatedTarget);
      });
    });
  }
  function patQOf(card) { return patBody.querySelector('.pat-q[aria-controls="' + card.id + '"]'); }
  /**
   * Card open. Pinned (a press): under its row, the one held open, brought into view. Not pinned (a
   * pointer resting on its "?"): passing, over the list (patPeek), so nothing under the pointer moves.
   */
  function patOpenCard(card, pinned) {
    if (!pinned) { patPeek(card); return; }
    patUnpeek();
    if (pat.open && pat.open !== card) patFold();
    card.hidden = false;
    pat.open = card;
    patQOf(card).setAttribute('aria-expanded', 'true');
    // brought into view inside the sheet, which scrolls on a short screen (the sheet's head stays)
    var b = patBody.getBoundingClientRect(), r = card.getBoundingClientRect();
    var by = r.bottom > b.bottom ? Math.min(r.bottom - b.bottom, r.top - b.top) : r.top < b.top ? r.top - b.top : 0;
    if (by) { try { patBody.scrollBy({ top: by, behavior: reduceMotion ? 'auto' : 'smooth' }); } catch (err) { patBody.scrollTop += by; } }
  }
  function patFold() {
    var card = pat.open;
    if (!card) return;
    card.hidden = true;
    pat.open = null;
    patQOf(card).setAttribute('aria-expanded', 'false');
  }
  /**
   * A passing card: the same card, lifted over the list beside its row (below it, or above it where the
   * sheet has no room below), from the rows' left edge up to the "?" column, which it never covers. The
   * rows, the sheet's scroll and a pinned card stay as they are. Keyboard and screen readers have the
   * pinned card only (a press): this one is hidden from them, and its "?" is not marked expanded.
   */
  function patPeek(card) {
    patUnpeek();
    var q = patQOf(card), row = q.parentNode.getBoundingClientRect(), qr = q.getBoundingClientRect();
    var s = sheetPatterns.getBoundingClientRect(), b = patBody.getBoundingClientRect();
    card.classList.add('peek');
    card.setAttribute('aria-hidden', 'true');
    card.style.left = (b.left - s.left + 4) + 'px';
    card.style.width = (qr.left - 9 - b.left - 4) + 'px';   // (the "?" is 26 px in a 44 px target: 9 px each side)
    card.hidden = false;
    var h = card.offsetHeight, below = b.bottom - row.bottom, above = row.top - b.top, top;
    if (h <= below) top = row.bottom;
    else if (h <= above) top = row.top - h;
    else top = Math.max(s.top, Math.min(below >= above ? row.bottom : row.top - h, s.bottom - h));   // (a short sheet: inside it all the same)
    card.style.top = (top - s.top) + 'px';
    pat.peek = card;
  }
  function patUnpeek() {
    var card = pat.peek;
    clearTimeout(pat.hide);
    if (!card) return;
    pat.peek = null;
    card.hidden = true;
    card.classList.remove('peek');
    card.removeAttribute('aria-hidden');
    card.style.left = card.style.width = card.style.top = '';
  }
  /** The pointer left a "?" or its passing card for `to`: the card goes, unless `to` is one of the two (a moment's grace to cross between them). */
  function patLeft(to) {
    var card = pat.peek;
    if (!card || (to && (card.contains(to) || patQOf(card).contains(to)))) return;
    clearTimeout(pat.hide);
    pat.hide = setTimeout(patUnpeek, 80);                // (time to cross the 9 px between them, not long enough to linger)
  }
  patBody.addEventListener('scroll', function () { if (pat.peek) patUnpeek(); }, { passive: true });   // (it stands beside its row: a scroll takes it away)
  patBody.addEventListener('click', function (e) {
    var q = e.target.closest('.pat-q');
    if (q) {
      // a press: a card not held (folded, or passing under a resting pointer) opens under its row and stays; the one held folds
      var card = $(q.getAttribute('aria-controls'));
      clearTimeout(pat.timer);
      if (pat.open !== card) patOpenCard(card, true);
      else patFold();
      return;
    }
    var pick = e.target.closest('.pat-pick');
    if (!pick) return;
    buzz(8);
    choosePattern(pick.dataset.pattern);
    closeSheet();                                       // (the focus goes back to the pill)
  });
  pillPatterns.addEventListener('click', function () {
    buzz(8);
    if (!pat.built) buildPatterns();
    clearTimeout(pat.timer);
    patFold(); patUnpeek();
    Array.prototype.forEach.call(patBody.querySelectorAll('.pat-pick'), function (b) {
      if (b.dataset.pattern === settings.pattern) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
    });
    openSheet(sheetPatterns, pillPatterns);
    patHold();
  });
  /**
   * The sheet keeps the height it opened at: a card opening grows the rows under it into the sheet's
   * own scroll, instead of growing the sheet up the screen (which would move the "?" from under a
   * resting pointer, and every row with it).
   */
  function patHold() {
    sheetPatterns.style.top = '';
    sheetPatterns.style.top = sheetPatterns.offsetTop + 'px';   // (with its bottom at the foot, its height is now fixed)
  }
  window.addEventListener('resize', function () { if (sheetOpen === sheetPatterns) { patUnpeek(); patHold(); } });

  /* ---- sheets ------------------------------------------------------- */
  var sheetFocus = 0;                                  // the timer that gives an opening sheet the focus
  /**
   * `focusOn`: where the focus goes instead of the close button (Tune open again after the reload
   * after another shape is used: no tap came first, so a button given the focus would wear its ring).
   */
  function openSheet(el, opener, focusOn) {
    if (sheetOpen === el) return;
    if (sheetOpen) closeSheet(true);
    sheetOpen = el; sheetOpener = opener || null;
    scrim.classList.toggle('light', el === sheetSettings);   // behind Tune the glass stays in view, in its true colours
    scrim.hidden = false; el.hidden = false;
    void el.offsetHeight;                              // commit start state
    scrim.classList.add('open'); el.classList.add('open');
    var c = focusOn || el.querySelector('.sheet-close');
    if (c) sheetFocus = setTimeout(function () { try { c.focus({ preventScroll: true }); } catch (e) {} }, 60);
  }
  function closeSheet(instant) {
    var el = sheetOpen;
    if (!el) return;
    sheetOpen = null;
    clearTimeout(sheetFocus);                          // (closed before it had the focus: a hidden sheet is given none)
    el.classList.remove('open'); scrim.classList.remove('open');
    if (toastEl.classList.contains('high')) toastEl.classList.remove('show');   // a toast said above Tune fades with it
    if (el === sheetSettings) resetDisarm();
    // (opened again within the 560 ms: it stays, and so does the scrim)
    var done = function () { if (sheetOpen !== el) el.hidden = true; if (!sheetOpen) scrim.hidden = true; };
    if (instant) done(); else setTimeout(done, 560);
    if (sheetOpener && !instant) { try { sheetOpener.focus({ preventScroll: true }); } catch (e) {} }
    // a quick duration's dial closed (set or not): back to Tune, scrolled as it was, the focus on that pill's button
    if (el === sheetCustom && quickEdit !== null && !instant) {
      var back = quickBtns[quickEdit];
      tuneOpening();
      openSheet(sheetSettings, tuneOpener, back);
      if (tuneBody) tuneBody.scrollTop = quickBack;
      tuneEdges();
    }
    // the About sheet closed: back to Tune as it was left (the Settings tab, scrolled as it was), the focus on the link
    if (el === sheetAbout && !instant) {
      tuneOpening();
      openSheet(sheetSettings, tuneOpener, aboutOpen);
      if (tuneBody) tuneBody.scrollTop = about.back;     // (a browser may forget how far a sheet put away was scrolled)
      tuneEdges();
    }
    // ... and the sand engine's view closed: back to the About sheet it was opened from, scrolled as it was, the focus on the version line
    if (el === sheetEngine && !instant) {
      sandColophon();
      openSheet(sheetAbout, null, engineOpen);
      if (aboutBody) aboutBody.scrollTop = engine.back;
    }
    // ... and so does the "How it works" sheet: Tune as it was left, the focus on that sheet's link
    if (el === sheetHow && !instant) {
      tuneOpening();
      openSheet(sheetSettings, tuneOpener, howOpen);
      if (tuneBody) tuneBody.scrollTop = how.back;
      tuneEdges();
    }
  }
  scrim.addEventListener('click', function () { closeSheet(); });
  var closers = document.querySelectorAll('.sheet-close');
  for (var ci = 0; ci < closers.length; ci++) closers[ci].addEventListener('click', function () { closeSheet(); });
  /** Tune as it opens: the awareness themes' cards, the count of the grains (in the About sheet), the shape in use on the Glass tab. */
  function tuneOpening() {
    showThemes();                                      // (the month may have changed since)
    sandColophon();
    lookAtShapeInUse();
    showBowl();                                        // (a level drawn to 0 and left there: its row goes now)
  }
  /**
   * The About sheet's colophon: the grains of the sand that runs and, while Real sand runs, that they are
   * simulated on the graphics chip. Written as Tune opens, which is the way to that sheet, and as the
   * sand changes hands (handover: Real sand taking over, or lost and given back to the classic sand),
   * so that it is right while the sheet stays open too.
   */
  function sandColophon() {
    // (Real sand: the material points the graphics chip simulates)
    $('grain-count').textContent = (real ? real.points : sim.total).toLocaleString();
    $('sim-where').textContent = real ? ' on the graphics chip' : '';
    $('spilled').textContent = sim.lost > 0 ? ' · ' + sim.lost.toLocaleString() + ' spilled' : '';
  }
  var tuneOpener = btnSettings;   // what Tune was opened by: the focus goes back to it, a sheet opened from Tune and closed in between too
  /**
   * Tune opened from the top bar, by `opener`: on the tab last used, from its top; or with the heading
   * `head` just under the tabs and `chosen`, the choice in use below it, in view and given the focus.
   */
  function openTune(opener, chosen, head) {
    tuneOpener = opener;
    tuneOpening();
    openSheet(sheetSettings, opener, chosen);
    if (tuneBody) tuneBody.scrollTop = 0;
    if (tuneBody && head) tuneTo(head, chosen);        // (measured once the sheet is open: a hidden one has no boxes)
    themeChosenInView();
    tuneEdges();
    buzz(8);
  }
  btnSettings.addEventListener('click', function () { openTune(btnSettings); });
  // The sand's name at the top opens Tune at what it names: the sands, or the awareness themes while
  // one of them is on. It changes nothing of the look. The chosen one has the focus, and closing gives it back to the name.
  btnTheme.addEventListener('click', function () {
    var chosen = document.querySelector((awareShown ? '#themes' : '#sands') + ' [aria-checked="true"]');
    chooseTab('sand');
    openTune(btnTheme, chosen, awareShown ? null : $('sands-head'));
  });

  /* ---- Tune's tabs ---------------------------------------------------- */
  // Tune is four tabs at one height (settings design 2): Sand, Glass, Sound, Settings. All four
  // panels are in the page from the start and one shows; the sheet opens on the tab last used
  // (settings.tuneTab), each tab from its top. Arrow keys move along the tab row. A page
  // without the tab row is left as it is: nothing here needs it.
  var tuneTabs = $('tune-tabs'), tuneBody = sheetSettings.querySelector('.sheet-body');
  var tabBtns = tuneTabs ? tuneTabs.querySelectorAll('[role="tab"]') : [];
  /** Show a tab's panel, and no other, from its top. A name the page has no tab for shows the first. */
  function showTab(id) {
    var i, on, panel, found = false;
    for (i = 0; i < tabBtns.length; i++) if (tabBtns[i].dataset.tab === id) found = true;
    if (!found && tabBtns.length) id = tabBtns[0].dataset.tab;
    for (i = 0; i < tabBtns.length; i++) {
      on = tabBtns[i].dataset.tab === id;
      tabBtns[i].setAttribute('aria-selected', on ? 'true' : 'false');
      tabBtns[i].tabIndex = on ? 0 : -1;
      panel = $(tabBtns[i].getAttribute('aria-controls'));
      if (panel) panel.hidden = !on;
    }
    showBowl();                                        // (as in tuneOpening)
    if (tuneBody) tuneBody.scrollTop = 0;
    themeChosenInView();
    tuneEdges();
    resetDisarm();
    return id;
  }
  /**
   * Tune's edges (index.html: .edge-top, .edge-more). While the tab shown can still scroll down,
   * its rows fade into the sheet's lower edge and a small chevron points down ('more-below' on
   * the sheet); once it is scrolled from its top, its rows fade out under the tab row
   * ('scrolled'). Within EDGE_SLACK px of either end counts as the end. Read again on a scroll, a
   * tab shown and an opening; and, through a ResizeObserver, whenever the scroller changes size
   * (a resize, a rotation) or a panel does (rows that appear or go: "Your colour", the
   * breathing choice), which moves no scroll. A closed sheet has nothing to scroll
   * and shows neither.
   */
  var EDGE_SLACK = 2;
  function tuneEdges() {
    if (!tuneBody) return;
    var top = tuneBody.scrollTop, left = tuneBody.scrollHeight - tuneBody.clientHeight - top;
    sheetSettings.classList.toggle('more-below', left > EDGE_SLACK);
    sheetSettings.classList.toggle('scrolled', top > EDGE_SLACK);
  }
  if (tuneBody) {
    tuneBody.addEventListener('scroll', tuneEdges, { passive: true });
    if (window.ResizeObserver) {
      var edgeWatch = new ResizeObserver(function () { tuneEdges(); });
      edgeWatch.observe(tuneBody);
      for (var ei = 0; ei < tuneBody.children.length; ei++) edgeWatch.observe(tuneBody.children[ei]);
    }
  }
  var TUNE_TOP = 16, TUNE_FOOT = 44;                   // px the two edges cover (styles.css: .edge-top, .edge-more)
  /**
   * Tune's rows scrolled so that `head` stands just under the tab row, clear of the edge there, and then
   * down as far as `chosen` needs to stand clear of the lower one. By the difference of two boxes, which the
   * sheet's own way up does not change: scrollIntoView would scroll the page too while the sheet is still below the screen.
   */
  function tuneTo(head, chosen) {
    var top = tuneBody.getBoundingClientRect().top;
    tuneBody.scrollTop += head.getBoundingClientRect().top - top - TUNE_TOP;
    var below = chosen ? chosen.getBoundingClientRect().bottom - (top + tuneBody.clientHeight - TUNE_FOOT) : 0;
    if (below > 0) tuneBody.scrollTop += Math.ceil(below);
  }
  /** A tab chosen (a tap, a key on the tab row, or the sand's name): shown, and remembered for the next opening. */
  function chooseTab(id) {
    id = showTab(id);
    if (id !== settings.tuneTab) { settings.tuneTab = id; save(); }
  }
  if (tuneTabs) {
    tuneTabs.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[role="tab"]') : null;
      if (!b) return;
      chooseTab(b.dataset.tab);
      buzz(8);
    });
    tuneTabs.addEventListener('keydown', function (e) {
      var n = tabBtns.length, i = Array.prototype.indexOf.call(tabBtns, e.target), j;
      if (i < 0 || e.metaKey || e.ctrlKey || e.altKey) return;
      j = e.key === 'ArrowRight' ? (i + 1) % n : e.key === 'ArrowLeft' ? (i + n - 1) % n :
          e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
      if (j < 0) return;
      e.preventDefault();
      chooseTab(tabBtns[j].dataset.tab);
      try { tabBtns[j].focus({ preventScroll: true }); } catch (err) {}
    });
  }

  /*
   * Every radio group (the durations under the glass, and Tune's sands, shapes, finishes,
   * looks, ambiences, sounds, rings and breaths) is one stop in the Tab order, as the tab
   * row is: its checked option (the shape looked at, for the shapes; the first, when none is) has
   * tabindex 0 and the others -1, kept so as aria-checked changes. In a group the arrow keys
   * (Right and Down the next, Left and Up the one before, round the ends), Home and End move the
   * focus and choose, by the option's own click: a key does what a tap does, through the same
   * handler, and saves the same.
   */
  function radiosOf(g) {
    return Array.prototype.filter.call(g.querySelectorAll('[role="radio"]'), function (r) { return !r.disabled && !r.hidden && r.closest('[role="radiogroup"]') === g; });
  }
  function rove(g) {
    var rs = radiosOf(g), on = null, i;
    for (i = 0; i < rs.length && !on; i++) if (rs[i].getAttribute('aria-checked') === 'true') on = rs[i];
    if (!on) on = rs[0];
    for (i = 0; i < rs.length; i++) { var want = rs[i] === on ? 0 : -1; if (rs[i].tabIndex !== want) rs[i].tabIndex = want; }
  }
  Array.prototype.forEach.call(document.querySelectorAll('[role="radiogroup"]'), function (g) {
    rove(g);
    if (window.MutationObserver) new MutationObserver(function () { rove(g); }).observe(g, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-checked', 'hidden', 'disabled'] });
  });
  document.addEventListener('keydown', function (e) {
    var r = e.target, g, rs, n, i, j;
    if (!r || !r.getAttribute || r.getAttribute('role') !== 'radio' || e.metaKey || e.ctrlKey || e.altKey || e.shiftKey) return;
    g = r.closest('[role="radiogroup"]');
    if (!g) return;
    rs = radiosOf(g).filter(function (x) { return x.getClientRects().length > 0; });
    n = rs.length; i = rs.indexOf(r);
    if (i < 0) return;
    j = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? (i + 1) % n : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? (i + n - 1) % n :
        e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : -1;
    if (j < 0) return;
    e.preventDefault();
    try { rs[j].focus(); } catch (err) {}
    if (j !== i) rs[j].click();
  });

  /* ---- settings controls -------------------------------------------- */
  function setCharacter(id) {
    settings.character = id; save();
    audio.setCharacter(id);
    showCharacter();
  }
  function showCharacter() {
    var b = document.querySelectorAll('#characters button');
    for (var i = 0; i < b.length; i++) b[i].setAttribute('aria-checked', b[i].dataset.character === settings.character ? 'true' : 'false');
  }
  $('characters').addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (b) { setCharacter(b.dataset.character); buzz(8); }
  });
  // ambience: an optional layer behind the sand
  var ambRow = $('amb-row'), ambLevel = $('amb-level'), ambOut = $('amb-out');
  /** The level row: shown with an ambience chosen, and with Birds while the glass has a rest (their level follows it: sound/audio.js setRest). */
  function showAmbRow() { ambRow.hidden = settings.ambience === 'none' && !(settings.restSound === 'birds' && seq.rest > 0); }
  function showAmbience() {
    var b = document.querySelectorAll('#ambiences button');
    for (var i = 0; i < b.length; i++) b[i].setAttribute('aria-checked', b[i].dataset.ambience === settings.ambience ? 'true' : 'false');
    showAmbRow();
    var v = Math.round(settings.ambienceLevel * 100);
    ambLevel.value = v; ambOut.textContent = v;
    ambLevel.style.setProperty('--fill', v + '%');
    showAmbFade();
  }
  // the ambience's fade before the end (with an ambience chosen): a switch, for the last 5 minutes. A stretch
  // of 1 or 10 minutes chosen before 1.28.0 goes on until the switch is turned off; the note names the one in force
  var ambFadeRows = $('ambfade-rows'), optAmbFade = $('opt-ambfade'), ambFadeNote = $('ambfade-note');
  function showAmbFade() {
    if (!ambFadeRows || !optAmbFade) return;
    var mins = (settings.ambFade || 300000) / 60000;
    ambFadeRows.hidden = settings.ambience === 'none';
    optAmbFade.checked = settings.ambFade > 0;
    // ("at most": a glass shorter than twice that fades over its last half, ambFadeShare)
    if (ambFadeNote) ambFadeNote.textContent = 'Over the last ' + (mins === 1 ? 'minute' : mins + ' minutes') + ' at most, so the glass ends in quiet';
  }
  if (optAmbFade) optAmbFade.addEventListener('change', function (e) {
    settings.ambFade = e.target.checked ? 300000 : 0;      // turned on: the last 5 minutes
    save();
    showAmbFade();
  });
  $('ambiences').addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    settings.ambience = b.dataset.ambience; save();
    audio.setAmbience(settings.ambience, true);          // plays a few seconds so it can be heard
    showAmbience();
    buzz(8);
  });
  ambLevel.addEventListener('input', function () {
    settings.ambienceLevel = ambLevel.value / 100; save();
    audio.setAmbienceLevel(settings.ambienceLevel, true);
    showAmbience();
  });
  var vol = $('volume'), volOut = $('volume-out');
  function showVolume() {
    var v = Math.round(settings.volume * 100);
    vol.value = v; volOut.textContent = v;
    vol.style.setProperty('--fill', v + '%');
  }
  vol.addEventListener('input', function () {
    settings.volume = vol.value / 100;
    audio.setVolume(settings.volume);
    if (settings.muted && settings.volume > 0) setMuted(false);
    showVolume(); save();
    ringsUnheard();
  });
  // the sand's own level: its sounds (both sands'), not the bowl's nor the ambience's. At 0 the fold it is
  // in says so: closed, nothing else would tell why the sand is silent
  var sandLevel = $('sand-level'), sandLevelOut = $('sand-level-out'), balanceName = $('balance-name');
  function showSandLevel() {
    if (!sandLevel) return;
    var v = Math.round(settings.sandLevel * 100);
    sandLevel.value = v; if (sandLevelOut) sandLevelOut.textContent = v;
    sandLevel.style.setProperty('--fill', v + '%');
    if (balanceName) balanceName.textContent = v === 0 ? 'Balance: sand off' : 'Balance';
  }
  if (sandLevel) sandLevel.addEventListener('input', function () {
    settings.sandLevel = sandLevel.value / 100; save();
    audio.setSandLevel(settings.sandLevel);
    showSandLevel();
  });
  // When time is up: the bowl, silent or how often it rings, and its level (in Balance)
  var ringsEl = $('rings'), ringsNote = $('rings-note'), bowlRow = $('bowl-level-row'), bowlLevel = $('bowl-level'), bowlLevelOut = $('bowl-level-out');
  if (ringsNote && bundled()) ringsNote.textContent = 'Also silences the bowl between work and rest, and the notification.';   // (a browser has no notification)
  var BOWL_ROW_MS = 300;             // ms from the focus leaving the bowl's level at 0, or the press ending, to its row's going
  /** The choice "When time is up" shows: Silent while the bowl is off or its level is 0, else how often it rings. */
  function endChoice() { return settings.chime && settings.bowlLevel > 0 ? settings.bowlRings : 'silent'; }
  /**
   * The choice, Silent's note, and the bowl's level: no row with Silent. `keep`: the row stays all the same,
   * for the slider that has just been drawn to 0 must not vanish under the finger or the focus. It goes once
   * the focus leaves it, a choice is made, another tab is shown or Tune opens again.
   */
  function showBowl(keep) {
    var choice = endChoice(), silent = choice === 'silent';
    if (ringsEl) {
      var b = ringsEl.querySelectorAll('button');
      for (var i = 0; i < b.length; i++) b[i].setAttribute('aria-checked', b[i].dataset.rings === choice ? 'true' : 'false');
    }
    if (ringsNote) ringsNote.hidden = !silent;
    if (bowlRow) bowlRow.hidden = silent && !keep;
    if (bowlLevel) {
      var v = Math.round(settings.bowlLevel * 50);
      bowlLevel.value = v; if (bowlLevelOut) bowlLevelOut.textContent = v;
      bowlLevel.style.setProperty('--fill', v + '%');
    }
  }
  if (ringsEl) ringsEl.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    var to = b.dataset.rings, was = endChoice(), chimeWas = settings.chime, levelWas = settings.bowlLevel;
    if (to !== was) {
      if (to === 'silent') settings.chime = false;     // (its rings and its level are kept for the next time)
      else {
        settings.chime = true; settings.bowlRings = to;
        if (!(settings.bowlLevel > 0)) settings.bowlLevel = settingDefault('bowlLevel');   // (a bowl at 0 would stay silent)
      }
      save();
      if (settings.chime !== chimeWas) audio.setChimeEnabled(settings.chime);
      if (settings.bowlLevel !== levelWas) audio.setBowlLevel(settings.bowlLevel);
      if (to === 'silent' || to === 'once') ringsStop();
      if (was === 'silent') audio.chime(0);            // heard once, as it comes back
    }
    showBowl();
    buzz(8);
  });
  if (bowlLevel) {
    bowlLevel.addEventListener('input', function () {
      settings.bowlLevel = bowlLevel.value / 50; save();
      audio.setBowlLevel(settings.bowlLevel);
      ringsUnheard();
      var body = sheetSettings.querySelector('.sheet-body'), at = bowlLevel.getBoundingClientRect().top;
      showBowl(true);
      body.scrollTop += bowlLevel.getBoundingClientRect().top - at;   // (Silent's note comes and goes above it: the slider stays under the finger)
    });
    bowlLevel.addEventListener('change', function () { if (endChoice() !== 'silent') audio.chime(0); });   // heard at its new level once let go
    // (a moment after the focus has gone, and after the press that took it away, however long it is held:
    // it lands where it was aimed, before the rows close up)
    var pressAt = -1e9;                                // when the last press ended; Infinity while one is held
    document.addEventListener('pointerdown', function () { pressAt = Infinity; }, true);
    ['pointerup', 'pointercancel'].forEach(function (n) { document.addEventListener(n, function () { pressAt = performance.now(); }, true); });
    var bowlRowGo = function () {
      if (performance.now() - pressAt < BOWL_ROW_MS) { setTimeout(bowlRowGo, BOWL_ROW_MS); return; }
      if (document.activeElement !== bowlLevel) showBowl();
    };
    bowlLevel.addEventListener('blur', function () { setTimeout(bowlRowGo, BOWL_ROW_MS); });
  }
  // Play in silent mode: the page's audio session. No row where the browser lets no page choose, and the
  // saved value is left alone there. (The note names no switch and no browser: a phone may have no ringer
  // switch, and the store app shows no browser.)
  var optSilent = $('opt-silent'), silentRow = $('silent-row');
  function showSilent() {
    if (!optSilent) return;
    optSilent.checked = settings.silentRing;
    var choice = false;
    try { choice = !!navigator.audioSession; } catch (e) {}
    if (silentRow) silentRow.hidden = !choice;
  }
  if (optSilent) optSilent.addEventListener('change', function (e) {
    settings.silentRing = e.target.checked; save();
    audio.setSilentRing(settings.silentRing);
  });
  // Surround for headphones: the sound engine's stage (the sound placed all around the listener), with the
  // water moving slowly in it. The switch is `spatial` alone. `spatialDrift` (the water may move) is read and
  // never written here: false is an Around chosen before 1.28.0, which stands still, through off and on too.
  // The engine crosses over by itself, once its room is made; off as the app comes, and only this turns it
  // on. Switched on, the glass arrives.
  var optSpatial = $('opt-spatial'), spatialAirpods = $('spatial-airpods');
  function showSpatial() {
    if (!optSpatial) return;
    optSpatial.checked = settings.spatial;
    if (spatialAirpods) spatialAirpods.hidden = !settings.spatial;
    // (a hidden text would still be read out as the switch's description: tied to it only while it shows)
    if (settings.spatial) optSpatial.setAttribute('aria-describedby', 'spatial-airpods');
    else optSpatial.removeAttribute('aria-describedby');
  }
  if (optSpatial) optSpatial.addEventListener('change', function (e) {
    settings.spatial = e.target.checked; save();
    tellDrift();
    audio.setSpatial(settings.spatial, { arrive: settings.spatial });
    showSpatial();
  });
  $('opt-ends').addEventListener('change', function (e) {
    settings.endsAt = e.target.checked; save();
    showEnds();
  });
  // During a rest (the Sound tab): how the sound changes while the glass stands for a rest, Softer or Birds.
  // Shown only for a glass with a rest; the choice is kept for the next one.
  var restSoundEl = $('rest-sound'), restRows = $('rest-sound-rows');
  function showRestRow() { if (restRows) restRows.hidden = !(seq.rest > 0); }
  function showRestSound() {
    if (!restSoundEl) return;
    var b = restSoundEl.querySelectorAll('button');
    for (var i = 0; i < b.length; i++) b[i].setAttribute('aria-checked', b[i].dataset.restSound === settings.restSound ? 'true' : 'false');
    showAmbRow();                                      // (Birds: the ambience's level is theirs too)
  }
  if (restSoundEl) restSoundEl.addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    settings.restSound = b.dataset.restSound === 'birds' ? 'birds' : 'soft'; save();
    audio.setRestSound(settings.restSound);
    audio.prepareRest(seq.rest > 0);                  // (Birds chosen for a glass with a rest: made now)
    // Birds pressed: heard for a few seconds (not in a running rest: it has them already)
    if (settings.restSound === 'birds' && !(T.state === 'running' && restSounding())) audio.auditionBirds();
    showRestSound();
    buzz(8);
  });
  // Layered sand: the sand in the glass is laid in strata where it lies (or
  // goes back to one tone), behind the same slow cross-fade as a new material.
  function swapLayers() {
    softSwap('layers', function () {
      sim.setLayers(settings.layers);
      renderer.setLayers(settings.layers);
      if (realEng) realEng.setPalette();               // (Real sand's colours come from the renderer's table)
    });
  }
  $('opt-layers').addEventListener('change', function (e) {
    settings.layers = e.target.checked; save();
    swapLayers();
  });
  // 'click', not 'change': iOS only shows its motion prompt from a direct tap
  optTilt.addEventListener('click', function (e) { setMotion(e.target.checked, true); });
  $('opt-zen').addEventListener('change', function (e) {
    settings.zenFull = e.target.checked; save();
    app.classList.toggle('zen-full', settings.zenFull);
  });
  /*
   * The page loaded again by itself. Two things do it: another shape used, and
   * the sand engine's "Try again". The session is saved first, so a glass that runs goes on.
   * `open`, when given, is kept in sessionStorage's hourglass.openNow for the new launch (Boot:
   * the tab of Tune, or the sand engine's view, open again at once). The glass fades (the class
   * regrain), and once it has, the page is loaded again.
   * A reload that does not come must not leave the glass faded. In a browser it comes, late at
   * worst; a store app's shell could refuse it (the contract asks it not to: bridge design 4.5).
   * So RELOAD_LOST ms on, this page still here, the glass is shown again and `lost`, when given, is
   * called. In the store app, where only a refusal explains it, the mark for the new launch is
   * taken back as well and a note says what to do: what was saved before the reload takes hold at
   * the next launch.
   */
  var RELOAD_FADE = 320, RELOAD_LOST = 5000;
  function loadAgain(open, lost) {
    saveSession();
    shellFlush();                                    // (the store app: its shell has the fade to take a save held back, which it hands to the new page)
    if (open) try { sessionStorage.setItem('hourglass.openNow', open); } catch (e) {}
    app.classList.add('regrain');                    // the glass fades, and comes back made anew
    setTimeout(function () { location.reload(); }, RELOAD_FADE);
    setTimeout(function () {
      app.classList.remove('regrain');
      if (lost) lost();
      if (!bundled()) return;
      try { sessionStorage.removeItem('hourglass.openNow'); } catch (e) {}
      toast('Close the app and open it again for this to take effect', 4200);
    }, RELOAD_FADE + RELOAD_LOST);
  }
  /*
   * Shape (the Glass tab): the shapes Tune offers, each drawn small at one scale (a wide glass
   * shows wide, a small one small), and the one looked at drawn large beside them. A tap on a
   * shape only shows it there: nothing is saved and the glass behind stays as it is, so the
   * shapes can be compared one after another. While it is another than the one in use, a button
   * under it ("Use Lozenge") keeps it: another shape is
   * another lattice, so the session is saved (with this glass's shape
   * and what it holds when full, so that the time left is kept in the new glass), the glass
   * fades and the page is built afresh; Tune comes back open on this tab.
   */
  var shapesEl = $('shapes'), shapeUse = $('shape-use'), shapeLooked = 'classic', SHAPE_IDS = [], shapeBox = null;
  if (shapesEl && P.SHAPE_ORDER) {
    for (var si = 0; si < P.SHAPE_ORDER.length; si++) if (P.SHAPES[P.SHAPE_ORDER[si]].offered) SHAPE_IDS.push(P.SHAPE_ORDER[si]);
  }
  var SVG_NS = 'http://www.w3.org/2000/svg';
  /** A shape drawn into an <svg>: the glass's bore as a line, sand in the lower bulb and a little above the neck. */
  function drawShape(svg, id) {
    var g = P.makeGeometry(1, id), HB = g.HB, i, u, y, x, n = 48, right = [], sand = [], top = [], lvl = 0.42, up = 0.3;
    if (!shapeBox) {                                    // one box for all: every shape at the same scale
      shapeBox = { w: 0, h: 0 };
      for (i = 0; i < SHAPE_IDS.length; i++) {
        var gi = P.makeGeometry(1, SHAPE_IDS[i]);
        shapeBox.w = Math.max(shapeBox.w, gi.R + 6); shapeBox.h = Math.max(shapeBox.h, gi.HB + 6);
      }
    }
    function pt(xx, yy) { return xx.toFixed(1) + ' ' + yy.toFixed(1); }
    function wid(uu) { return P.profile(Math.min(1, Math.max(0, uu)), g); }
    // the right side, from the top's far end down through the neck to the lower bulb's far end
    for (i = 0; i <= n; i++) { u = 1 - i / n; u = u * u * (3 - 2 * u); right.push([wid(u), -u * HB]); }
    for (i = 1; i <= n; i++) { u = i / n; u = u * u * (3 - 2 * u); right.push([wid(u), u * HB]); }
    var d = 'M' + right.map(function (p) { return pt(p[0], p[1]); }).join(' L');
    for (i = right.length - 1; i >= 0; i--) d += ' L' + pt(-right[i][0], right[i][1]);
    // the lower bulb's sand, from its level down to the far end; the upper bulb's, on the neck
    for (i = 0; i <= n; i++) { u = 1 - lvl + lvl * i / n; sand.push([wid(u), u * HB]); }
    for (i = 0; i <= n; i++) { u = up - up * i / n; top.push([wid(u), -u * HB]); }
    function fill(list) {
      var f = 'M' + list.map(function (p) { return pt(p[0], p[1]); }).join(' L');
      for (var k = list.length - 1; k >= 0; k--) f += ' L' + pt(-list[k][0], list[k][1]);
      return f + ' Z';
    }
    y = (1 - lvl) * HB; x = g.RN * 0.35;
    svg.setAttribute('viewBox', (-shapeBox.w) + ' ' + (-shapeBox.h) + ' ' + (2 * shapeBox.w) + ' ' + (2 * shapeBox.h));
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    [['path', { d: fill(sand), 'class': 'sand' }], ['path', { d: fill(top), 'class': 'sand' }],
     ['rect', { x: -x, y: 0, width: 2 * x, height: y, 'class': 'sand' }],
     ['path', { d: d + ' Z', 'class': 'bore', 'vector-effect': 'non-scaling-stroke' }]].forEach(function (e) {
      var el = document.createElementNS(SVG_NS, e[0]);
      for (var a in e[1]) el.setAttribute(a, e[1][a]);
      svg.appendChild(el);
    });
  }
  /** The shapes' buttons, one a shape Tune offers (made before the page is labelled for the iPhone's tick). */
  function makeShapes() {
    for (var i = 0; i < SHAPE_IDS.length; i++) {
      var id = SHAPE_IDS[i], b = document.createElement('button'), svg = document.createElementNS(SVG_NS, 'svg'), name = document.createElement('b');
      b.type = 'button'; b.setAttribute('role', 'radio'); b.setAttribute('aria-checked', 'false'); b.dataset.shape = id;
      svg.setAttribute('class', 'shape-art'); svg.setAttribute('aria-hidden', 'true');
      drawShape(svg, id);
      name.textContent = P.SHAPES[id].name;
      b.appendChild(svg); b.appendChild(name);
      shapesEl.appendChild(b);
    }
  }
  /**
   * The shapes are drawn with sand in the current colour: the sand in the glass (one of
   * P.SANDS, or the custom sand's colour as it is used; the theme's sand while a theme is on),
   * its base tone. A change of sand repaints them (showSand calls this). `rec`: the sand's
   * record, when the caller has it.
   */
  function shapeSand(rec) {
    var panel = $('panel-glass');
    if (!panel || !shapesEl) return;
    var sd = (rec || sandRecord()).sand;
    if (sd) panel.style.setProperty('--shape-sand', 'hsl(' + (Math.round(sd.h * 10) / 10) + ', ' + (Math.round(sd.s * 1000) / 10) + '%, ' + (Math.round(sd.l * 1000) / 10) + '%)');
  }
  /** The shape looked at, the one in use, and the button that keeps it (none for the one in use), as they stand. */
  function showShapes() {
    if (!shapesEl) return;
    var inUse = glassShape(), bs = shapesEl.querySelectorAll('[data-shape]');
    shapeSand();
    for (var i = 0; i < bs.length; i++) {
      var id = bs[i].dataset.shape;
      bs[i].setAttribute('aria-checked', id === shapeLooked ? 'true' : 'false');
      bs[i].classList.toggle('in-use', id === inUse);
      bs[i].setAttribute('aria-label', P.SHAPES[id].name + (id === inUse ? ', in use' : ''));
    }
    if ($('shape-big').getAttribute('data-shape') !== shapeLooked) { drawShape($('shape-big'), shapeLooked); $('shape-big').setAttribute('data-shape', shapeLooked); }
    $('shape-name').textContent = P.SHAPES[shapeLooked].name;
    shapeUse.hidden = shapeLooked === inUse;
    $('shape-use-text').textContent = 'Use ' + P.SHAPES[shapeLooked].name;   // (into its span: the button's own text would take the iPhone's label out of it, hapticMount)
  }
  /** Tune opened: it shows the glass in use. */
  function lookAtShapeInUse() { shapeLooked = glassShape(); showShapes(); }
  if (shapesEl) {
    makeShapes();
    shapesEl.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('[data-shape]') : null;
      if (!b) return;
      shapeLooked = b.dataset.shape;
      showShapes();
      buzz(8);
    });
    shapeUse.addEventListener('click', function () {
      if (shapeLooked === glassShape()) return;       // (in use already: nothing to do)
      settings.shape = shapeLooked; save();
      buzz(8);
      loadAgain('glass');                              // (open at once, and on Tune's Glass tab)
    });
  }
  $('opt-haptics').addEventListener('change', function (e) {
    settings.haptics = e.target.checked; save();
    buzz(12);
  });
  // every switch in Tune is felt as it flips (where its own handler asks too, it is still one tap)
  sheetSettings.addEventListener('change', function (e) {
    if (e.target && e.target.classList && e.target.classList.contains('switch')) buzz(8);
  });
  // breathing pace: the switch, and under it the pattern (hidden while it is off)
  var optBreath = $('opt-breath'), breathRow = $('breath-row'), breathSet = $('breath-set'), breathHide = 0;
  /**
   * While a Calm pattern decides the light, the switch shows what the light does (on for the four that
   * breathe, off for a Quiet sit), with a quiet line under it naming the pattern; one press ends the
   * pattern and sets the person's own switch to the other (the change handler). The pattern never writes
   * the person's own breathing; the paces under the switch stay theirs (shown while their own is on).
   */
  function showBreath() {
    var p = patternOf(settings.pattern), calm = !!p && p.group === 'calm';
    optBreath.checked = calm ? lightOn() : settings.breath;
    breathSet.hidden = !calm;
    breathSet.textContent = calm ? 'Set by the pattern: ' + p.name : '';
    breathRow.hidden = !settings.breath;
    var b = document.querySelectorAll('#breaths button');
    for (var i = 0; i < b.length; i++) b[i].setAttribute('aria-checked', b[i].dataset.breath === settings.breathPattern ? 'true' : 'false');
  }
  optBreath.addEventListener('change', function (e) {
    // the person's own breathing takes over from a Calm pattern's: the switch said what the pattern did with
    // the light, and the press asks for the other (Coherent's light on: off; a Quiet sit's off: on)
    endCalm();
    settings.breath = e.target.checked; save();
    showBreath();
    if (settings.breath) {
      toast('Breathe in as the glow swells, out as it fades', 3600);   // (wrapped, "out as it fades" stays whole)
      // the choice has appeared under the switch: bring it into view if the sheet cuts it off
      var sb = sheetSettings.querySelector('.sheet-body');
      var over = breathRow.getBoundingClientRect().bottom - sb.getBoundingClientRect().bottom;
      if (over > 0) {
        try { sb.scrollBy({ top: over, behavior: reduceMotion ? 'auto' : 'smooth' }); } catch (err) { sb.scrollTop += over; }
      }
    }
    lightApply();                                       // (shown at once; hidden once it has eased back to rest)
  });
  $('breaths').addEventListener('click', function (e) {
    var b = e.target.closest('button');
    if (!b) return;
    var ended = endCalm();
    if (b.dataset.breath === settings.breathPattern && !ended) return;
    settings.breathPattern = b.dataset.breath; save();
    showBreath();
    lightApply();                                       // (a glow already breathing begins the new pace from where it is)
    buzz(8);
  });

  /* ---- the look and the sound as they came ---------------------------- */
  // The quiet link at the end of the Settings tab (settings design 3.4). A first tap asks for a
  // second one, and goes on asking until the person leaves the tab: another tab, Tune closed, or a
  // sheet opened from it (About, How it works, a quick duration's dial) takes the question back.
  // The second tap puts the look and the sound back as a new
  // install has them: the awareness theme (None), the sand, the frame and its finish, layered sand, the background (dark), the volume, the sand's sound
  // and its level, the ambience, its level and its fade before the end, the bowl, its rings and its
  // level, and Surround (off, and its water moving when it is next turned on). Everything else is kept: the durations and a sequence,
  // breathing, Zen, haptics, Real motion, Play in silent mode (how the
  // phone treats the app: put back on, it could ring in a quiet room), the mute button, what the
  // app has learned and hinted. Nothing is loaded again, and the running
  // time is not touched.
  var RESET_ASK = 'Reset look and sound', RESET_SURE = 'Tap again to reset them';
  var RESET_DOUBLE_MS = 400;                         // a double tap is one tap
  var tuneReset = $('tune-reset'), resetText = $('tune-reset-text');
  var resetTapAt = 0;                                // when the last tap that was no answer was made: the one that asked, then each one refused
  var resetAskedAt = Infinity, resetAsks = 0;        // when the question had been drawn (Infinity: not yet), and which question it is
  var resetDoneAt = -1e9;                            // when the second tap last answered
  // (the first tap's question, said through a polite status in the sheet that only a screen reader
  // hears: the link itself already shows it, and its new words are not read out on their own)
  var resetSay = $('tune-reset-say');
  function resetDisarm() {
    if (!tuneReset || !resetText || tuneReset.getAttribute('data-state') === 'idle') return;
    tuneReset.setAttribute('data-state', 'idle');
    resetText.textContent = RESET_ASK;
    if (resetSay) resetSay.textContent = '';
  }
  /** What a new install has for a setting (its record's default). */
  function settingDefault(key) {
    for (var i = 0; i < Store.RECORDS.length; i++) if (Store.RECORDS[i].id === key) return Store.RECORDS[i].default;
  }
  /** The look and the sound back as they came: saved once, then each one that differed shown and told to its engine. */
  function resetLook() {
    var themeWas = awareShown, cardWas = settings.aware;
    var was = {
      theme: settings.theme, sand: settings.sand, finish: settings.finish, frame: settings.frame, layers: settings.layers, background: settings.background, volume: settings.volume,
      character: settings.character, ambience: settings.ambience, ambienceLevel: settings.ambienceLevel, chime: settings.chime,
      sandLevel: settings.sandLevel, bowlLevel: settings.bowlLevel, bowlRings: settings.bowlRings, ambFade: settings.ambFade, spatial: settings.spatial,
      spatialDrift: settings.spatialDrift, restSound: settings.restSound
    };
    // (each by its name: the settings store's check follows every settings.<name> in this file)
    settings.theme = settingDefault('theme'); settings.sand = settingDefault('sand'); settings.finish = settingDefault('finish');
    settings.aware = settingDefault('aware'); awareShown = '';
    settings.frame = settingDefault('frame'); settings.layers = settingDefault('layers');
    settings.background = settingDefault('background');
    settings.volume = settingDefault('volume'); settings.character = settingDefault('character');
    settings.ambience = settingDefault('ambience'); settings.ambienceLevel = settingDefault('ambienceLevel');
    settings.chime = settingDefault('chime');
    settings.sandLevel = settingDefault('sandLevel'); settings.bowlLevel = settingDefault('bowlLevel');
    settings.bowlRings = settingDefault('bowlRings'); settings.ambFade = settingDefault('ambFade');
    settings.spatial = settingDefault('spatial'); settings.spatialDrift = settingDefault('spatialDrift');
    settings.restSound = settingDefault('restSound');
    settings.hintMatch = true;                          // (the background is chosen: the note on Match phone has nothing to say)
    // (Play in silent mode is kept: it is how the phone treats the app, and putting it back on could ring in a quiet room)
    save();
    // the look, behind one cross-fade
    if (themeWas || cardWas !== settings.aware || was.theme !== settings.theme || was.sand !== settings.sand || was.finish !== settings.finish) {
      showSand(); softSwap('look', function () { lookToRenderer(false); });     // (the custom colour is kept for its swatch)
    }
    if (was.frame !== settings.frame) showSand();
    showFrame();
    if (was.layers !== settings.layers) { $('opt-layers').checked = settings.layers; swapLayers(); }
    if (was.background !== settings.background) showLook();       // (faded, as any change of look)
    // the sound (nothing is auditioned, and the bowl is not rung)
    if (was.volume !== settings.volume) { audio.setVolume(settings.volume); showVolume(); }
    if (was.character !== settings.character) { audio.setCharacter(settings.character); showCharacter(); }
    if (was.ambience !== settings.ambience) { audio.setAmbience(settings.ambience, false); showAmbience(); }
    if (was.ambienceLevel !== settings.ambienceLevel) { audio.setAmbienceLevel(settings.ambienceLevel, false); showAmbience(); }
    if (was.chime !== settings.chime) { audio.setChimeEnabled(settings.chime); }
    if (was.sandLevel !== settings.sandLevel) { audio.setSandLevel(settings.sandLevel); showSandLevel(); }
    if (was.bowlLevel !== settings.bowlLevel) audio.setBowlLevel(settings.bowlLevel);
    if (was.bowlRings !== settings.bowlRings) ringsStop();
    showBowl();
    if (was.ambFade !== settings.ambFade) showAmbFade();
    if (was.spatial !== settings.spatial || was.spatialDrift !== settings.spatialDrift) {
      tellDrift(); audio.setSpatial(settings.spatial); showSpatial();
    }
    if (was.restSound !== settings.restSound) { audio.setRestSound(settings.restSound); showRestSound(); }
  }
  /**
   * The question has just been put in the page: note when it is drawn. The first callback comes before the
   * frame that draws it, the second after it. A hidden page draws no frame and calls neither: the question
   * then waits, unanswerable, until it has been seen, as it should.
   */
  function resetDrawn() {
    var ask = ++resetAsks;
    resetAskedAt = Infinity;
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { if (ask === resetAsks) resetAskedAt = performance.now(); });
    });
  }
  if (tuneReset && resetText) {
    // (a key held down goes on clicking by its own repeats: one long press asks, and does not answer)
    tuneReset.addEventListener('keydown', function (e) {
      if (e.repeat && (e.key === 'Enter' || e.key === ' ')) e.preventDefault();
    });
    tuneReset.addEventListener('click', function (e) {
      // (when the finger tapped, not when the page came to it: the answer's own work can hold a second tap up for longer than a double tap lasts)
      var now = tappedAt(e);
      if (tuneReset.getAttribute('data-state') !== 'armed') {
        if (now - resetDoneAt < RESET_DOUBLE_MS) return;  // the second half of a double tap that answered: it asks nothing new
        tuneReset.setAttribute('data-state', 'armed');
        resetText.textContent = RESET_SURE;
        if (resetSay) resetSay.textContent = RESET_SURE;
        resetTapAt = now;
        resetDrawn();
        buzz(8);
        return;
      }
      // an answer is made 0.4 s or more after the question was drawn, and after the last tap refused here:
      // neither a double tap, nor a burst, nor a tap that waited for a page held up is one
      if (now - resetTapAt < RESET_DOUBLE_MS || now - resetAskedAt < RESET_DOUBLE_MS) { resetTapAt = now; return; }
      resetLook();
      resetDoneAt = now;
      buzz(12);
      resetDisarm();
      toast('Look and sound reset');
    });
  }

  /* ---- custom duration dial ----------------------------------------- */
  var wheelMin = $('wheel-min'), wheelSec = $('wheel-sec');
  var ITEM = 46;
  function buildWheel(el, count) {
    var frag = document.createDocumentFragment();
    for (var i = 0; i < count; i++) {
      var d = document.createElement('div');
      d.textContent = pad2(i);
      frag.appendChild(d);
    }
    el.appendChild(frag);
  }
  buildWheel(wheelMin, 100);
  buildWheel(wheelSec, 60);
  function wheelValue(el) {
    return Math.max(0, Math.min(el.children.length - 1, Math.round(el.scrollTop / ITEM)));
  }
  function setWheel(el, v, smooth) {
    v = Math.max(0, Math.min(el.children.length - 1, v));
    try { el.scrollTo({ top: v * ITEM, behavior: smooth ? 'smooth' : 'auto' }); }
    catch (e) { el.scrollTop = v * ITEM; }
    el.setAttribute('aria-valuenow', v);
  }
  function customMs() {
    var ms = (wheelValue(wheelMin) * 60 + wheelValue(wheelSec)) * 1000;
    return Math.max(10000, ms);
  }
  // The same sheet sets a quick duration (Tune's Settings tab): its minutes only, 1 to 99, no rest.
  // quickEdit is the pill being set (0 to 5), or null for the glass's own custom duration.
  var quickEdit = null, customTitle = $('custom-title');
  var quickBack = 0;                                 // how far Tune was scrolled when a quick duration's dial opened
  function quickMin() { return Math.max(1, wheelValue(wheelMin)); }
  function customMode(i) {
    quickEdit = i;
    sheetCustom.classList.toggle('quick', i !== null);
    customTitle.textContent = i === null ? 'Custom duration' : 'Quick duration ' + (i + 1);
    wheelMin.setAttribute('aria-valuemin', i === null ? '0' : '1');
  }
  var previewQueued = false;
  function previewCustom() {
    if (previewQueued) return;
    previewQueued = true;
    requestAnimationFrame(function () {
      previewQueued = false;
      var ms = customMs(), set = $('custom-set');
      if (quickEdit !== null) {                          // "Set 10 min", read aloud "Set quick duration 3 to 10 minutes"
        $('custom-preview').textContent = quickMin() + ' min';
        set.setAttribute('aria-label', 'Set quick duration ' + (quickEdit + 1) + ' to ' + minutesSaid(quickMin()));
      } else {
        var long = draftLong();
        $('custom-preview').textContent = fmt(ms)[0] +
          (draft.rest ? ', rest ' + draft.rest + (draft.rounds > 1 ? ', ×' + draft.rounds : '') + (long ? ', long ' + long : '') : '');
        // (read aloud: "Set 25 minutes, then rest 5 minutes, 4 rounds", ", then a long break of 15 minutes")
        if (draft.rest) set.setAttribute('aria-label', 'Set ' + seqSpoken(ms, draft.rest * 60000, draft.rounds, long * 60000));
        else set.removeAttribute('aria-label');
      }
      wheelMin.setAttribute('aria-valuenow', wheelValue(wheelMin));
      wheelSec.setAttribute('aria-valuenow', wheelValue(wheelSec));
    });
  }
  [wheelMin, wheelSec].forEach(function (w) {
    w.addEventListener('scroll', previewCustom, { passive: true });
    w.addEventListener('click', function (e) {
      var items = Array.prototype.slice.call(w.children), i = items.indexOf(e.target);
      if (i >= 0) setWheel(w, i, true);
    });
    w.addEventListener('keydown', function (e) {
      var dlt = e.key === 'ArrowUp' ? -1 : (e.key === 'ArrowDown' ? 1 : 0);
      if (!dlt) return;
      e.preventDefault();
      setWheel(w, wheelValue(w) + dlt, true);
    });
  });
  sheetCustom.addEventListener('click', function (e) {
    var b = e.target.closest('.step');
    if (!b) return;
    var parts = b.dataset.step.split(':'), w = parts[0] === 'min' ? wheelMin : wheelSec;
    var stepBy = parseInt(parts[1], 10), v = wheelValue(w) + stepBy;
    if (parts[0] === 'sec') {                           // snap to 5 s, wrap
      v = Math.round(v / 5) * 5;
      if (v > 59) v = 0; if (v < 0) v = 55;
    }
    setWheel(w, v, true);
    buzz(6);
  });
  // then rest: the dial's time, a rest after it, and the pair repeated (see "Work and rest")
  // (and the long break, in minutes, 0: off; it takes the last rest's place, so only with a rest and two rounds or more)
  var draft = { rest: 0, rounds: 1, long: 0 };          // as set in the sheet: minutes of rest (0: off), rounds, minutes of long break (0: off)
  var DRAFT_LIM = { rest: [0, 60], rounds: [1, 12], long: [0, 60] };
  /** The long break as the sheet would set it (minutes; 0 where it cannot be: no rest, or one round). */
  function draftLong() { return draft.rest && draft.rounds >= 2 ? draft.long : 0; }
  /** A stepper's value is a live region, read aloud whenever it is written: so it is written only when its words change. */
  function sayDraft(id, text) {
    var out = $(id);
    if (out.textContent !== text) out.textContent = text;
  }
  function showDraft() {
    var longOn = draft.rest > 0 && draft.rounds >= 2, long = draftLong();
    sayDraft('rest-out', draft.rest ? draft.rest + ' min' : 'Off');
    $('rest-out').classList.toggle('off', !draft.rest);
    sayDraft('rounds-out', '' + draft.rounds);
    sayDraft('long-out', long ? long + ' min' : 'Off');
    $('long-out').classList.toggle('off', !long);
    $('seq-hint').hidden = draft.rest > 0;              // Rounds and Long break take the hint's place: nothing in the sheet moves
    $('rounds-row').hidden = !draft.rest;
    $('long-row').hidden = !draft.rest;
    $('long-why').hidden = longOn;                      // "with 2 rounds or more" under the name while the long break cannot be set (it fits the row's height)
    var b = document.querySelectorAll('#seq button');
    for (var i = 0; i < b.length; i++) {
      var p = b[i].dataset.seq.split(':');
      b[i].setAttribute('aria-disabled', (p[0] === 'long' && !longOn) || draft[p[0]] === DRAFT_LIM[p[0]][+p[1] < 0 ? 0 : 1] ? 'true' : 'false');
      if (p[0] === 'long') { if (longOn) b[i].removeAttribute('aria-describedby'); else b[i].setAttribute('aria-describedby', 'long-why'); }
    }
    previewCustom();
  }
  function stepDraft(b) {
    var p = b.dataset.seq.split(':'), lim = DRAFT_LIM[p[0]];
    if (p[0] === 'long' && !(draft.rest && draft.rounds >= 2)) return;   // (a long break needs a rest and two rounds: aria-disabled stops no click)
    draft[p[0]] = Math.max(lim[0], Math.min(lim[1], draft[p[0]] + +p[1]));
    showDraft();
  }
  // a tap steps once; held, a stepper runs on. The click that ends a hold steps no further: it is known by its
  // time, within STEP_LIFT of the hold's last step, with no press of its own before it, and it is one click: the
  // next is a press like any other. Where no click ends the hold (the finger slid off the button), a click alone
  // within that time, a key's or a screen reader's, is taken for it, once. (Up to 1.25.0 a flag said that a hold
  // had run, and only the next pointer press or click cleared it: after such a hold the next press from a
  // keyboard or a screen reader, which is a click alone, did nothing, however much later it came.)
  var STEP_LIFT = 700;                                  // ms: the lift comes at most a step (110 ms) after the hold's last, and its click may come late; nobody presses a key this soon after lifting a finger
  var stepTimer = 0, stepHeldAt = -1e9;                 // when a held stepper last stepped (performance.now(); long ago: no hold)
  $('seq').addEventListener('pointerdown', function (e) {
    var b = e.target.closest('button');
    clearTimeout(stepTimer);
    stepHeldAt = -1e9;                                  // (a press of its own: its click is its own too)
    if (!b || e.button) return;
    stepTimer = setTimeout(function run() { stepHeldAt = performance.now(); stepDraft(b); stepTimer = setTimeout(run, 110); }, 450);
  });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach(function (t) {
    $('seq').addEventListener(t, function () { clearTimeout(stepTimer); });
  });
  $('seq').addEventListener('click', function (e) {
    var b = e.target.closest('button');
    var lift = performance.now() - stepHeldAt < STEP_LIFT;
    stepHeldAt = -1e9;                                  // (a hold ends with one click: a key pressed straight after it is a press)
    if (!b || lift) return;
    stepDraft(b);
    buzz(6);
  });
  function openCustom(opener) {
    customMode(null);
    openSheet(sheetCustom, opener);
    var total = Math.round(T.durationMs / 1000);
    setWheel(wheelMin, Math.min(99, Math.floor(total / 60)), false);
    setWheel(wheelSec, total % 60, false);
    draft.rest = Math.round(seq.rest / 60000);
    draft.rounds = seq.rounds;
    draft.long = Math.round(seq.long / 60000);
    showDraft();
  }
  /**
   * Quick duration i, from Tune's Settings tab: the same sheet, its minutes only. Tune closes behind it
   * and comes back when it closes, set or not, with the focus on that pill's button.
   */
  function openQuick(i) {
    customMode(i);
    quickBack = tuneBody ? tuneBody.scrollTop : 0;
    openSheet(sheetCustom, null);
    setWheel(wheelMin, quickMins()[i], false);
    setWheel(wheelSec, 0, false);
    previewCustom();
  }
  $('custom-set').addEventListener('click', function () {
    if (quickEdit !== null) {
      if (wheelValue(wheelMin) < 1) toast('Shortest is 1 minute');
      setQuick(quickEdit, quickMin());
      closeSheet();
      buzz(12);
      return;
    }
    var raw = (wheelValue(wheelMin) * 60 + wheelValue(wheelSec)) * 1000;
    if (raw < 10000) toast('Shortest glass is 10 seconds');
    closeSheet();
    settings.longMs = draftLong() * 60000;              // (saved by setDuration, which keeps it only with a rest and two rounds)
    setDuration(customMs(), draft.rest * 60000, draft.rounds);
    buzz(12);
  });

  /* ---- keyboard ----------------------------------------------------- */
  /** What Tab can reach in a sheet, in the page's order: shown, enabled, not taken out of the tab order. */
  function tabStops(el) {
    var all = el.querySelectorAll('button, [href], input, select, textarea, [tabindex]'), out = [];
    for (var i = 0; i < all.length; i++) {
      var c = all[i];
      if (c.tabIndex < 0 || c.disabled || !c.getClientRects().length || getComputedStyle(c).visibility === 'hidden') continue;
      out.push(c);
    }
    return out;
  }
  /**
   * A sheet is a dialog: with a keyboard, Tab from its last control goes round to its first, and
   * Shift+Tab from its first to its last, so the focus never reaches the page behind the scrim.
   * Only Tab is held: a finger and a screen reader reach what they always did.
   */
  function keepTabIn(el, e) {
    var stops = tabStops(el);
    if (!stops.length) return;
    var at = document.activeElement, i = stops.indexOf(at);
    var inside = at !== el && el.contains(at);
    if (inside && (e.shiftKey ? i !== 0 : i !== stops.length - 1)) return;   // the page's own order, inside the sheet
    e.preventDefault();
    var to = e.shiftKey ? stops[stops.length - 1] : stops[0];
    try { to.focus(); } catch (err) {}
  }
  window.addEventListener('keydown', function (e) {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape') {
      // in the Patterns sheet a card open folds first, the focus on its "?"; then the sheet closes
      if (sheetOpen === sheetPatterns && pat.open) { var q = patQOf(pat.open); patFold(); try { q.focus(); } catch (err) {} return; }
      if (sheetOpen) closeSheet(); else setZen(false);
      return;
    }
    if (e.key === 'Tab') { if (sheetOpen) keepTabIn(sheetOpen, e); return; }
    var tag = e.target && e.target.tagName;
    if (sheetOpen || tag === 'INPUT' || tag === 'BUTTON') return;
    var key = e.key.toLowerCase();
    if (key === ' ') { e.preventDefault(); toggle(); }
    else if (key === 'f') startFlip(false);
    else if (key === 'r') reset(false);
    else if (key === 'm') setMuted(!settings.muted);
  });

  // keep the page still: no context menu, no pinch-zoom, no rubber band
  // (but over the About sheet's words, which are there to be selected and copied: a long press selects them)
  app.addEventListener('contextmenu', function (e) {
    if (e.target && e.target.closest && e.target.closest('.about-body')) return;
    e.preventDefault();
  });
  document.addEventListener('gesturestart', function (e) { e.preventDefault(); });
  document.addEventListener('touchmove', function (e) {
    if (e.touches && e.touches.length > 1 && e.cancelable) e.preventDefault();   // (a scroll already under way cannot be stopped: let it be)
  }, { passive: false });

  /* ======================================================================
   *  Reduce Motion
   *
   *  The same glass, gentler: let go, it glides home without a fall or a
   *  sway, a turn never spins on, the phone's shaking is halved and capped
   *  below what lifts the bed (and cannot crack the glass), and nothing
   *  flashes, and the water of Surround stands still around the listener.
   *  What a finger does to the glass still counts: knocked, spun hard or banged
   *  on the desk it creaks and cracks as ever.
   * ==================================================================== */
  var reduceMotion = false;
  var rmq = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  function setReduceMotion(on) {
    reduceMotion = !!on;
    sim.reduced = reduceMotion;
    renderer.reduced = reduceMotion;
    if (driftNow() !== driftTold) tellDrift();          // (Surround's water stands still; only on a change: at the launch it has been told)
    if (reduceMotion && rot === 'free') { enterDetent(); syncMode(); }
  }
  if (rmq) {
    var onRm = function (e) { setReduceMotion(e.matches); };
    if (rmq.addEventListener) rmq.addEventListener('change', onRm);
    else if (rmq.addListener) rmq.addListener(onRm);
  }
  setReduceMotion(!!(rmq && rmq.matches));

  /* ======================================================================
   *  Page lifecycle
   * ==================================================================== */
  function backgroundHold() {
    if (T.state === 'running' && resting()) {
      audio.hold(0, 0, true);          // a rest: the sand silent, the ambience on
    } else if (T.state === 'running') {
      var inTail = T.rem < T.tailMs;
      audio.hold(inTail ? 1 : T.rate, inTail ? T.rem / T.tailMs : 1);
    } else {
      audio.hold(0, 0);                // sand silent; the ambience finishes its own course
    }
    // the sound of a rest, now, and its change when the clock alone brings it (no frame will say so)
    audio.setRest(restSounding(), nextRestChangeS());
  }
  /*
   * Coming back to a glass that runs: the lock screen, a call or another app stopped the sound
   * engine's context after it had run (a state other than running), and it runs again. The engine
   * resumes in silence: its output was set to nothing as the context stopped (sound/audio.js
   * _hushStopped), the sand's beds and the ambience's bus are as it runs again (_onState), and
   * the sound comes in from that silence as at a start: the whole of a start's rise, however
   * little time is left (the sand over 1.5 s, the ambience silent 2 s, then rising over 8: begin
   * as a start with RETURN_RISE s at least to run), where 1.22.0 brought it back over half a
   * second. An end cuts that rise as it cuts any: the ambience recedes under the bowl from where it
   * has got to. The context's first run is no return: the touch that makes it has started the
   * glass (setState told the engine), or the launch found the glass running (soundBegins at Boot,
   * a start's rise). A context that keeps running while the page is hidden (a window on a
   * computer) has nothing to come back from: no rise. And a glass that ran out while the context
   * was stopped, its bowl unheard (bowlOwed), rings it once the context runs, if it is still the
   * glass that ran out and no tap has stopped its bowl meanwhile (ringsStop); the rings are counted
   * from that bowl, as from one found late (Until a tap still ends 10 minutes after the end),
   * whether or not the first frame back has stepped them already.
   */
  var RETURN_RISE = 40;              // s: the least a start's rise is given (40 s: the whole of it, sound/audio.js IN)
  var soundAway = false;             // the sound engine's context stopped after it had run
  audio.onstate = function (state) {
    if (state === 'running') {
      if (soundAway && T.state === 'running') audio.begin(Math.max(T.rem / 1000, RETURN_RISE), false);
      if (bowlOwed && T.state === 'done') {
        audio.chime(BOWL_AT / 1000);
        ringsBegin(Date.now() + BOWL_AT, bowlEnd);   // (the rings counted from this bowl, as from one found late: finish)
        syncWakeLock();                // (the screen kept on for those rings, which ringsBegin may have let go)
      }
      soundAway = false; bowlOwed = false;
    } else if (state !== 'closed') soundAway = true;
  };
  /**
   * The page goes away (`away`) or comes back: hidden and shown again, as the browser says it
   * (visibilitychange), and in the store app as its shell says it too, which may know sooner or
   * where the browser's event does not come (window.Hourglass.shell, The bridge). Either may be
   * said twice, or by both: nothing here minds.
   */
  function comeOrGo(away) {
    if (realEng) realEng.setHidden(away);   // Real sand: no GPU work while hidden (catch-up on return)
    if (away) realAway = true;              // (a start that fails meanwhile is tried again in view)
    else realWatchFrom(performance.now());             // (the watchdog counts only time in view)
    if (away) endSweep();     // (a glass being made new is made at once)
    if (!away) back = true;   // before tickClock: an end found on return is not held
    tickClock();
    if (away) {
      backgroundHold();
      pourEnd();
      cancelGesture();                 // a hand on the glass lets go
      finishTurn();                    // and a turn under way is set down at once
      saveSession();
      shellFlush();                    // (the store app: its shell has the glass's last word before the page stops)
    } else {
      lastFrame = performance.now(); acc = 0; dirty = true;
      motion.reset();                  // stale sensor history is not felt on return
    }
    breathStep(true);                  // away: no timers; back: the breath the clock says it is
    syncWakeLock();
    tipAway(away);                     // (a tip of the first launch that showed as the app went was not seen: it comes again)
  }
  document.addEventListener('visibilitychange', function () { comeOrGo(document.hidden); });
  window.addEventListener('pagehide', saveSession);
  window.addEventListener('pagehide', shellFlush);
  // rAF sleeps in a hidden tab; the clock (and the completion bowl) must not.
  setInterval(function () {
    if (!document.hidden) return;
    tickClock();
    backgroundHold();
  }, 400);

  // When the screen turns, let the picture dip to dark and return slowly
  // instead of snapping into the new layout.
  var wasLandscape = window.innerWidth > window.innerHeight;
  function onResize() {
    var land = window.innerWidth > window.innerHeight;
    if (land !== wasLandscape) {
      wasLandscape = land;
      veil.classList.add('on');
      layout();
      setTimeout(function () { layout(); veil.classList.remove('on'); }, 260);
    } else {
      queueLayout();
    }
  }
  window.addEventListener('resize', onResize);
  window.addEventListener('orientationchange', function () { cancelGesture(); setTimeout(onResize, 120); });
  if (window.visualViewport) window.visualViewport.addEventListener('resize', onResize);
  window.addEventListener('load', queueLayout);
  /*
   * The safe areas can change with no resize: a web view may give the page its insets
   * (env(safe-area-inset-*)) only after the first drawn frame, and sends no event then (WebKit bug
   * 191872). The style sheet moves the bars at once; the glass is measured again here. #safe is 0
   * by 0 but for its padding, which is the safe areas, so its border box changes when they do. The
   * observer also calls once as it begins: an inset that came since the first layout is found
   * then, and where nothing has moved nothing is laid out again. Without a ResizeObserver the page
   * waits for a resize, as it did to 1.26.0.
   */
  function safeMoved() { if (safeKey(safeInsets()) !== laidSafe) queueLayout(); }
  if (window.ResizeObserver) new ResizeObserver(safeMoved).observe($('safe'), { box: 'border-box' });

  /* ======================================================================
   *  Hidden diagnostics: ?debug=motion
   *
   *  A faint overlay of what the sensors and the sand are doing, for tuning
   *  on the device; &rec=N also records N seconds of raw sensor events and
   *  offers them as a file. Nothing of this exists without the parameter.
   * ==================================================================== */
  var dbg = null;
  if (/[?&]debug=motion(?:&|$)/.test(location.search)) {
    dbg = { el: document.createElement('div'), at: 0, frames: 0, fps: 0, rec: null };
    dbg.el.id = 'debug-motion';
    dbg.el.setAttribute('aria-hidden', 'true');
    dbg.el.style.cssText = 'position:fixed;left:6px;top:calc(env(safe-area-inset-top, 0px) + 4px);z-index:30;' +
      'font:10px/1.35 ui-monospace,Menlo,Consolas,monospace;color:#fff;opacity:0.4;pointer-events:none;white-space:pre';
    dbg.text = document.createElement('div');
    dbg.el.appendChild(dbg.text);
    app.appendChild(dbg.el);
    var recM = /[?&]rec=(\d{1,3})(?:&|$)/.exec(location.search);
    if (recM && +recM[1] > 0) startTrace(+recM[1]);
  }
  /** Record `secs` of raw devicemotion and deviceorientation, from the first sample. */
  function startTrace(secs) {
    var r = dbg.rec = { t0: -1, done: false, motion: [], orient: [] };
    // (one clock for both sensors: event time stamps differ between engines)
    function stamp() {
      var t = performance.now();
      if (r.t0 < 0) r.t0 = t;
      if (t - r.t0 > secs * 1000) { finish(); return -1; }
      return Math.round((t - r.t0) * 10) / 10;
    }
    function v3(o, a, b, c) { return o ? [o[a], o[b], o[c]] : [null, null, null]; }
    function onM(e) {
      if (r.done) return;
      var a = v3(e.acceleration, 'x', 'y', 'z'), g = v3(e.accelerationIncludingGravity, 'x', 'y', 'z');
      if (a[0] == null && g[0] == null) return;           // a browser without sensors says so with an empty reading
      var t = stamp();
      if (t < 0) return;
      var q = v3(e.rotationRate, 'alpha', 'beta', 'gamma');
      r.motion.push([t, a[0], a[1], a[2], g[0], g[1], g[2], q[0], q[1], q[2]]);
    }
    function onO(e) {
      if (r.done || e.beta == null) return;
      var t = stamp();
      if (t >= 0) r.orient.push([t, e.beta, e.gamma]);
    }
    function finish() {
      if (r.done) return;
      r.done = true;
      window.removeEventListener('devicemotion', onM);
      window.removeEventListener('deviceorientation', onO);
      var blob = new Blob([JSON.stringify({ motion: r.motion, orient: r.orient })], { type: 'application/json' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'hourglass-motion-' + secs + 's.json';
      a.textContent = 'save the ' + secs + ' s trace (' + r.motion.length + ' + ' + r.orient.length + ' samples)';
      a.style.cssText = 'display:block;pointer-events:auto;color:#fff;text-decoration:underline';
      dbg.el.appendChild(a);
    }
    window.addEventListener('devicemotion', onM, { passive: true });
    window.addEventListener('deviceorientation', onO, { passive: true });
  }
  function updateDebug(now, dtMs) {
    dbg.frames++;
    if (now - dbg.at < 250) return;
    dbg.fps = dbg.frames * 1000 / (now - dbg.at || 1);
    dbg.at = now; dbg.frames = 0;
    var mag = Math.sqrt(feltX * feltX + feltY * feltY);
    dbg.text.textContent =
      'σ ' + (motion.sign > 0 ? '+1' : (motion.sign < 0 ? '−1' : '?')) +
      '  live ' + (motion.live ? 1 : 0) +
      '  |felt| ' + mag.toFixed(2) + ' g' +
      '  rms ' + (+motion.rms || 0).toFixed(2) + (motion.armed ? ' armed' : '') + '\n' +
      'T ' + sim.agit[0].toFixed(2) + ' / ' + sim.agit[1].toFixed(2) +
      '  dMax ' + sim.dMax.toFixed(3) +
      '  q ' + sim.quality +
      '  ' + dbg.fps.toFixed(0) + ' fps';
    if (dbg.rec && !dbg.rec.done && dbg.rec.t0 >= 0) dbg.text.textContent += '\nrecording…';
  }

  /* ======================================================================
   *  Real sand (the sand, wherever it can run)
   *
   *  The sand simulated on the graphics chip, the sand lab's engine
   *  (realsand/), with an exact neck. From 1.22.0 it is the only sand Tune
   *  speaks of: there is no switch, and the classic sand (sand/) is the
   *  fallback where it cannot run. Where WebGPU exists, the page loads
   *  realsand/boot.mjs, which hands this script the
   *  engine's class and build stamp (attachRealSand). The CPU sand runs,
   *  and shows, while the engine starts (a cold start in a home-screen web
   *  app took 3.4 s on an iPhone), and a slow start is never a
   *  failure; the dark opening waits up to 1 s for the engine's first frame
   *  (holdVeil, at Boot). Once the engine has drawn its first frame it
   *  takes over between two frames (handover): `sim` becomes the GPU sand,
   *  which has every member of the CPU Sim this script uses, and the two
   *  canvases cross-fade. Any failure gives the CPU sand back in the same
   *  frame, the clock untouched. Which sand runs shows in the About
   *  sheet's colophon, "on the graphics chip" (#sim-where) while Real sand
   *  runs, and in a takeover's toast ("Real sand paused: ..."); why the
   *  classic sand stands in is said in the sand engine's view, which the
   *  version line opens (below, "The sand engine's view"; until 1.22.1 a
   *  line at the foot of Tune's Sand tab said it, and from then to 1.25.0
   *  nothing on the page did). The state and its reason are kept for that
   *  view and for the report (realReport), which the view and ?debug=sand
   *  copy.
   *  The setting realSand stays, as a hidden switch: false (set only by
   *  the tests, which run the classic sand, or by an edit of the storage)
   *  loads nothing and says nothing; version 3 of the settings turned it
   *  on for everyone once (app/settings.js).
   *    - no WebGPU at all: "Needs WebGPU", found at every launch for
   *      nothing; nothing is stored;
   *    - WebGPU, but no adapter or only a software one (found by loading
   *      the engine): "Needs WebGPU" (or too slow), and this browser's user
   *      agent is kept (realSandNa); while it is the same, a launch knows so
   *      without loading anything. Another user agent (an iOS update, if it
   *      changes it) or seven days gone by: tried again.
   *      One that came while the page was put away is not believed: it is
   *      tried again once the page is in view. One that comes after the
   *      chip was reset, lost or stopped answering in this session is not
   *      kept either (the chip may only be on its way back): the CPU sand
   *      for the session, and the next launch tries again. Nor is one in
   *      a browser where Real sand has run before (realRan, from 1.23.1):
   *      a pause for that launch;
   *    - anything else at start: the CPU sand this session, the view and
   *      the report say why; the next launch tries again, and after three
   *      launches in a row that failed it stops trying until another engine
   *      build, or until "Try again" is tapped in the view (engineAgain);
   *    - hidden, or the graphics chip reset, while it started: again once
   *      the page is in view (iOS keeps a home-screen app alive for days,
   *      so "the next launch" can be far off); after a reset, by the
   *      session's rule (realAfterLoss), and never counted as a failure;
   *    - an engine build other than the one these were found with
   *      (realSandBuild): they are forgotten, and it tries again;
   *    - a build stamp other than this script's: a mix of old and new
   *      files in the cache, the CPU sand until the next launch;
   *    - the graphics chip lost while running: the engine has brought the
   *      CPU Sim to its counts; the CPU sand takes over in this frame, and
   *      the engine comes back on its own (onBack) unless it was the second
   *      such loss within ten minutes. From 1.23.1 that is every loss the
   *      engine did not cause, the browser's reason 'destroyed' too, and
   *      whether the glass runs or rests; the engine asks the session's
   *      rule (realAfterLoss) when it may make its new device;
   *    - the graphics chip no longer answering while the sand runs in view
   *      (the watchdog, below): the same, done by this script, with a new
   *      engine when the session's rule allows (30 s on), and a third time
   *      within ten minutes is final.
   *  ?offscreen=1 is for the tests only: the engine draws into a texture
   *  shown on a 2-D canvas and takes a software adapter (a headless
   *  browser's WebGPU canvas cannot be read back). ?debug=sand shows the
   *  engine's figures for a report.
   * ==================================================================== */
  var REALSAND_BUILD = '13';          // the engine's stamp this script was written for (realsand/build.mjs)
  var REAL_TEST = /[?&]offscreen=1(?:&|$)/.test(location.search);
  var realEng = null;                // the engine: starting, live (then real === realEng), lost or rebuilding
  var realCls = null, realAttached = false, realDue = false, realRetries = 0, realState = 'off';
  var realAway = false;              // the page was put away since this start began
  var realShaky = false;             // this session saw the chip reset, lost or not answering: "no adapter" may then be the chip on its way back
  // The session's losses (every device lost or found not answering since the page loaded, whichever
  // engine it was): no new device is made by itself within REAL_LOSS_GAP_MS of a loss, and
  // REAL_NEW_MAX of them at most in a session (realAfterLoss). A browser that ends its graphics
  // process may close every page once that has happened a few times within half a minute.
  var REAL_LOSS_GAP_MS = 30000, REAL_NEW_MAX = 2;
  var realLossAt = -Infinity, realLossN = 0, realNews = 0;
  var REAL_NO_MORE = 'Paused after the graphics chip was reset again; it will try again next launch';
  var realStopped = null;            // the engine the watchdog stopped, kept 600 ms for the cross-fade: nothing it still says is heard
  var REAL_NA_MS = 7 * 86400000;     // how long "this browser cannot have it" is believed without another try
  var realLogLines = [];
  var realWhy = '';                  // the reason given with the state (showReal), for the report
  var tiltCrack = $('tilt-crack');
  var REAL_WHY = {
    nogpu: 'Needs WebGPU (iOS 26 or later)', noadapter: 'Needs WebGPU (iOS 26 or later)',
    fallback: 'Its graphics are too slow',
    device: 'the graphics chip could not be opened', load: 'the sand engine could not be loaded',
    compile: 'the sand engine could not be built on this device', selftest: 'its self-test failed',
    lost: 'the graphics chip was reset', hidden: 'the app was put away as it started',
    hang: 'the graphics chip stopped answering'
  };
  function realLog(s) {
    realLogLines.push(Math.round(performance.now()) + ' ' + s);
    if (realLogLines.length > 200) realLogLines.splice(0, realLogLines.length - 200);
    if (dbgSand) try { console.info(s); } catch (e) {}
  }
  /**
   * A loss, noted for the session: how long until a new device may be made by itself, ms, or
   * -1: none in this session (the state is then 'paused' until the next launch). A loss while
   * the page was put away (lifecycle), with none in the half minute before it, is the phone's
   * own housekeeping: a new device at once, not counted, as before. Any other waits half a
   * minute from the loss and is one of the session's two.
   */
  function realAfterLoss(lifecycle) {
    var now = performance.now(), last = realLossAt;
    realLossAt = now; realLossN++;
    if (lifecycle && now - last >= REAL_LOSS_GAP_MS) return 0;
    if (realNews >= REAL_NEW_MAX) return -1;
    realNews++;
    return REAL_LOSS_GAP_MS;
  }
  /**
   * Whether Real sand has run in this browser before (kept under its own key, beside the
   * settings: it is a fact about the browser, not a choice). Where it has, "no adapter" at a
   * launch is a pause for that launch and is not kept (realFail).
   */
  var REAL_RAN_KEY = 'hourglass.realSandRan';
  function realRan() { try { return localStorage.getItem(REAL_RAN_KEY) === '1'; } catch (e) { return false; } }
  function realRanNow() { try { if (localStorage.getItem(REAL_RAN_KEY) !== '1') localStorage.setItem(REAL_RAN_KEY, '1'); } catch (e) {} }
  function realReason(e) {
    return REAL_WHY[e && e.code] || 'an error (' + String(e && e.message || e).slice(0, 80) + ')';
  }
  /**
   * The state of Real sand (design 11; settings design 5.2, 5.5) and the reason given with it, kept
   * for the sand engine's view (engineShow) and the report (realReport): 'off' (the hidden switch),
   * 'starting', 'on', and while the classic sand stands in 'na', 'failed', 'gaveup', 'updating',
   * 'lost' and 'paused'. Nothing in Tune itself says it (until 1.22.1 a line at the foot of the Sand
   * tab did, with a link that copied the report after a failure); there, which sand runs shows only
   * in the About sheet's colophon, "on the graphics chip" while Real sand runs (#sim-where), and in a
   * takeover's toast (onRealLost, the watchdog).
   * The crack sentence of Real motion is the classic sand's:
   * shown only while it is the sand that runs, or will run for the session.
   */
  function showReal(state, why) {
    realState = state;
    realWhy = why ? String(why) : (state === 'lost' ? REAL_WHY.lost : '');
    var gpu = settings.realSand && (state === 'on' || state === 'starting' || state === 'lost');
    if (tiltCrack) tiltCrack.hidden = gpu;
    engineTold();                    // (the view, if it is open, says the new state)
  }
  /** The report to the clipboard, and a toast that says whether it went. */
  function copyReport() {
    var txt = realReport();
    var done = function () { toast('Copied'); };
    var byHand = function () {
      // (no Clipboard API, or it refused: the old way, from a selected text field. The field takes
      // the focus and is then gone: the focus goes back where it was, on the button that was
      // pressed, or it would fall out of the sheet to the page)
      var ok = false, ta = document.createElement('textarea'), was = document.activeElement;
      ta.value = txt; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0';
      document.body.appendChild(ta);
      try { ta.select(); ta.setSelectionRange(0, txt.length); ok = document.execCommand('copy'); } catch (x) {}
      document.body.removeChild(ta);
      try { if (was && was !== document.body && document.activeElement !== was) was.focus({ preventScroll: true }); } catch (x) {}
      toast(ok ? 'Copied' : 'Could not copy');
    };
    try { navigator.clipboard.writeText(txt).then(done, byHand); } catch (x) { byHand(); }
  }
  /** At boot: whether to load the engine (only then is anything under realsand/ requested). */
  function loadRealSand() {
    // another engine build: what this device was found unable to do with the last one is
    // forgotten, and it tries again (settings design 5.1)
    if (settings.realSandBuild !== REALSAND_BUILD) {
      settings.realSandFails = 0; settings.realSandWhy = ''; settings.realSandNa = ''; settings.realSandNaAt = 0;
      settings.realSandBuild = REALSAND_BUILD;
      save();
    }
    if (!('gpu' in navigator)) { showReal('na', REAL_WHY.nogpu); return; }   // (nothing stored: found again at no cost)
    if (!settings.realSand) { showReal('off'); return; }
    if (settings.realSandNa) {
      var naAge = Date.now() - settings.realSandNaAt;
      if (settings.realSandNa === navigator.userAgent && naAge >= 0 && naAge < REAL_NA_MS) {
        showReal('na', settings.realSandWhy || REAL_WHY.noadapter);
        return;
      }
      // another browser than the one that could not have it (an iOS update, if it changes the
      // user agent), or found seven days ago or more: tried again
      settings.realSandNa = ''; settings.realSandNaAt = 0; settings.realSandWhy = ''; save();
    }
    if ((settings.realSandFails | 0) >= 3) { showReal('gaveup', settings.realSandWhy || REAL_WHY.load); return; }
    showReal('starting');
    realAway = document.hidden;
    var el = document.createElement('script');
    el.type = 'module';
    el.src = './realsand/boot.mjs';
    var failed = function (msg) {
      if (realAttached) return;
      realAttached = true;
      var e = new Error(msg); e.code = 'load';
      realFail(e);
    };
    el.addEventListener('error', function () { failed('The sand engine could not be loaded'); });
    // (a module that loaded but failed as it ran fires 'load' without having called attachRealSand)
    el.addEventListener('load', function () { failed('The sand engine did not start'); });
    document.head.appendChild(el);
  }
  /** boot.mjs: the engine's class and its build stamp. */
  function attachRealSand(Cls, build) {
    if (realAttached || !settings.realSand || typeof Cls !== 'function') return false;
    realAttached = true;
    if (String(build) !== REALSAND_BUILD) {
      realLog('Real sand: the engine is build ' + build + ', this page was written for ' + REALSAND_BUILD + ': a mix of old and new files');
      showReal('updating');
      return false;
    }
    realCls = Cls;
    startReal();
    return true;
  }
  /** The engine made, started (device, pipelines, self-test) and given the CPU sand; then handed over. */
  function startReal() {
    var eng = null, told = null;     // told: what the session's rule said of a loss this engine told itself
    showReal('starting');
    Promise.resolve().then(function () {
      return realCls.create({
        P: P, cpuSim: cpuSim, renderer: renderer, rotor: rotor, cSand: $('c-sand'), timer: Tview,
        offscreen: REAL_TEST, allowFallback: REAL_TEST, log: realLog,
        // (heard only from the engine in use: one the watchdog stopped still lives, to itself, until
        // it is destroyed, and may lose its device meanwhile)
        afterLoss: function (l) { return eng && eng === realEng && eng !== realStopped ? (told = realAfterLoss(l.lifecycle)) : -1; },
        onLost: function (info) { if (eng && eng === realEng && eng !== realStopped) onRealLost(info); },
        onBack: function () { if (eng && eng === realEng && eng !== realStopped) onRealBack(); }
      });
    }).then(function (e) {
      eng = realEng = e;
      return eng.start();
    }).then(function () {
      return eng.adopt();
    }).then(function () {
      if (eng !== realEng) return;
      realDue = true;                // the next frame hands the sand over (once a Reset's sweep is done)
      dirty = true;
    }).catch(function (e) {
      if (!eng || eng === realEng) realFail(e, told);
    });
  }
  /** A start again (after a start cut short, or the watchdog), once nothing of the last one is left. */
  function startAgain() {
    if (realEng || real || !settings.realSand || !realCls) return;
    realAway = document.hidden;
    startReal();
  }
  function whenVisible(fn) {
    if (!document.hidden) { fn(); return; }
    var on = function () {
      if (document.hidden) return;
      document.removeEventListener('visibilitychange', on);
      fn();
    };
    document.addEventListener('visibilitychange', on);
  }
  /** The engine did not start (design 10.1). told: the session's answer to this loss, if the engine asked already. */
  function realFail(e, told) {
    var code = (e && e.code) || 'error', why = realReason(e);
    realLog('Real sand did not start (' + code + '): ' + (e && e.message || e));
    if (code === 'lost') realShaky = true;
    if (realEng) { try { realEng.destroy(); } catch (x) {} realEng = null; }
    realDue = false;
    // the engine's shaders are of another build than its modules: an update is on its way (not counted)
    if (code === 'stamp') { showReal('updating'); return; }
    // a file of the engine that could not be had with no connection (a hole in the offline copy)
    // is not counted: three such launches would end the tries, and an app that no longer asks for
    // the engine never lets the worker see the hole and fill it
    if (code === 'load' && navigator.onLine === false) { showReal('failed', why); return; }
    // (a capability found missing while the page was put away is not believed: iOS may refuse an
    // adapter to a page in the background; it is tried again in view, as a start cut short)
    if (e && e.capability && realAway && realCls && realRetries < 3) code = 'hidden';
    else if (e && e.capability && (realShaky || realAway || (realRan() && 'gpu' in navigator))) {
      // (found after the chip was reset, lost or stopped answering in this session, or in a page
      // put away with its retries used up: the chip may only be on its way back, so it is neither
      // remembered nor counted; the CPU sand for the session, and the next launch tries again.
      // The same where Real sand has run in this browser before: the adapter it had then is not
      // gone for good, another page's crash may have taken the graphics for now)
      showReal('paused', realShaky || realAway ? 'It could not restart; it will try again next launch' : 'No graphics adapter at this launch; it will try again next launch');
      return;
    }
    else if (e && e.capability) {
      // this browser cannot have it: remembered by its user agent, the setting left on (settings design 5.2)
      settings.realSandNa = navigator.userAgent; settings.realSandNaAt = Date.now();
      settings.realSandWhy = why; settings.realSandFails = 0;
      save();
      showReal('na', why);
      return;
    }
    if (code === 'lost') {
      // the device was lost as the engine started: a loss of the session's, never counted as a
      // failure of the engine; tried again by the session's rule, three times at most for one start
      var wait = told != null ? told : realAfterLoss(realAway || document.hidden), at = performance.now() + wait;
      if (wait < 0 || !realCls || realRetries >= 3) { showReal('paused', REAL_NO_MORE); return; }
      realRetries++;
      showReal('starting');
      whenVisible(function () { setTimeout(startAgain, Math.max(1000, at - performance.now())); });
      return;
    }
    if (code === 'hidden' && realCls && realRetries < 3) {
      realRetries++;
      showReal('starting');
      whenVisible(function () { setTimeout(startAgain, 1000); });
      return;
    }
    settings.realSandFails = (settings.realSandFails | 0) + 1;
    settings.realSandWhy = why;
    save();
    showReal(settings.realSandFails >= 3 ? 'gaveup' : 'failed', why);
  }
  /**
   * Between two frames, the sand changes hands (design 7.8). To the GPU: the engine takes the
   * CPU Sim's angle, tilt and turn (and fills again if the CPU sand was poured, turned or made
   * new while it settled); grains the CPU let through meanwhile leave through the valve. To the
   * CPU: the engine has brought the CPU Sim to its counts already, the clock is not touched.
   */
  function handover(to) {
    if (to === 'gpu') {
      realDue = false;
      // (ready: drawn and not lost; a loss since adopt() or onBack() leaves it to the rebuild's onBack)
      if (!realEng || real || realEng.destroyed || !realEng.ready) return;
      try { realEng.takeOver(); } catch (e) {
        var x = new Error('The sand could not be handed over: ' + (e && e.message || e)); x.code = 'error';
        realFail(x);
        return;
      }
      real = sim = realEng;
      sandLightTo(lookNow());        // (Real sand is told the light and the look it is shown in)
      app.classList.add('real');     // #c-gpu fades in over the CPU sand's canvas (styles.css)
      if (settings.realSandFails || settings.realSandWhy) { settings.realSandFails = 0; settings.realSandWhy = ''; save(); }
      realRanNow();                  // (it has run in this browser: "no adapter" at a later launch is then not kept for a week)
      realRetries = 0;               // (the retries are a start's own: a session can have many starts, days apart)
      realWatchFrom(performance.now());
      showReal('on');
    } else {
      if (!real) return;
      real = null;
      sim = cpuSim;
      app.classList.remove('real');
    }
    sandColophon();                  // (the About sheet may be open: it says which sand runs)
    engineTold();                    // (... or the sand engine's view)
    dirty = true;
  }
  /** The graphics chip is gone (design 7.9), or no longer answers (the watchdog: info.why). */
  function onRealLost(info) {
    info = info || {};
    var was = !!real;
    realShaky = true;
    realDue = false;                 // (an adopt or a rebuild that finished before the loss hands nothing over)
    handover('cpu');
    if (info.final) showReal('paused', info.message || REAL_WHY.lost);
    else if (info.lifecycle) showReal('starting');
    else showReal('lost', info.why);
    if (was && !info.lifecycle && info.message && !document.hidden) toast(info.message, 3200);
  }
  function onRealBack() { realDue = true; dirty = true; }

  /*
   * The watchdog (settings design 5.4, kept in this script: the engine's files are not changed).
   * A graphics chip that stops answering without losing its device leaves every readback slot
   * waiting: every frame is then skipped and the picture freezes while the clock runs on, and
   * nothing in the engine sees it (its own rule counts runs, and none is made then). So, while
   * the GPU sand is the sim, the page in view and drawing, and the engine awake (an idle, paused
   * or finished glass whose sand is still sleeps and reads nothing back), no readback for 4 s of
   * wall-clock time is taken as the chip being lost: the engine's ledger to the CPU Sim, the CPU
   * sand in this frame with the clock untouched, the toast, and a new engine when the session's
   * rule allows one (realAfterLoss: 30 s on). A third time within ten minutes, the CPU sand for
   * the rest of the session.
   */
  var REAL_HANG_MS = 4000, REAL_HANG_FINAL = 3, REAL_HANG_WINDOW_MS = 600000;
  var realWatch = { at: 0, reads: -1, since: 0 }, realHangs = [];
  /** The watchdog's clock from now (a handover, the page back in view, frames not drawn). */
  function realWatchFrom(now) { realWatch.at = now; realWatch.since = now; realWatch.reads = -1; }
  /** Every frame while the GPU sand is the sim (dtMs: since the frame before). */
  function watchReal(dtMs) {
    var now = performance.now(), W = realWatch;
    if (!real || real !== realEng) return;
    if (document.hidden || dtMs > 1000 || now - W.at > 1000) { realWatchFrom(now); return; }
    if (now - W.at < 250) return;
    W.at = now;
    var st = null;
    try { st = realEng.stats(); } catch (e) { realWatchFrom(now); return; }
    var reads = st && st.ledger ? st.ledger.readbacks : null;
    // (a count of readbacks it cannot read: nothing to judge by)
    if (typeof reads !== 'number' || reads !== W.reads || st.mode === 'asleep') { W.reads = reads; W.since = now; return; }
    if (now - W.since >= REAL_HANG_MS) realHang(now);
  }
  /** The GPU sand no longer answers: the CPU sand now, a new engine by the session's rule (or not, a third time). */
  function realHang(now) {
    realHangs = realHangs.filter(function (t) { return now - t < REAL_HANG_WINDOW_MS; });
    realHangs.push(now);
    // (the session's rule for every loss decides with the watchdog's own: realAfterLoss)
    var wait = realAfterLoss(false), thrice = realHangs.length >= REAL_HANG_FINAL, final = thrice || wait < 0;
    realLog('Real sand: no readback for ' + REAL_HANG_MS / 1000 + ' s while it ran in view: the watchdog gives the sand to the CPU' +
      (thrice ? ' (the third time in ten minutes: final)' : final ? ' (no new device in this session: final)' : ''));
    try { realEng.syncCpu(); } catch (e) { realLog('Real sand: ' + (e && e.message || e)); }   // the CPU Sim at the ledger's counts
    var stopped = realStopped = realEng;
    onRealLost({ reason: 'watchdog', lifecycle: false, final: final, why: REAL_WHY.hang,
      message: thrice ? 'Real sand paused: the graphics chip stopped answering three times; it will try again next launch'
        : final ? 'Real sand paused: the graphics chip stopped answering; it will try again next launch'
        : 'Real sand paused: the graphics chip stopped answering' });
    // the stopped engine goes once the CPU sand's canvas has faded in over its picture
    setTimeout(function () {
      if (realEng === stopped) { try { stopped.destroy(); } catch (e) {} realEng = null; }
      if (realStopped === stopped) realStopped = null;
    }, 600);
    if (!final) setTimeout(function () { whenVisible(startAgain); }, Math.max(2000, wait));
  }
  /* ---- ?debug=sand: the engine's figures, for a report ---------------- */
  var dbgSand = /[?&]debug=sand(?:&|$)/.test(location.search) ? { el: null, text: null, at: 0 } : null;
  if (dbgSand) {
    dbgSand.el = document.createElement('div');
    dbgSand.el.id = 'debug-sand';
    dbgSand.el.setAttribute('aria-hidden', 'true');
    dbgSand.el.style.cssText = 'position:fixed;left:6px;bottom:calc(env(safe-area-inset-bottom, 0px) + 4px);z-index:30;' +
      'font:10px/1.35 ui-monospace,Menlo,Consolas,monospace;color:#fff;opacity:0.55;pointer-events:none;white-space:pre';
    dbgSand.text = document.createElement('div');
    var copy = document.createElement('a');
    copy.textContent = 'copy the report';
    copy.style.cssText = 'display:inline-block;pointer-events:auto;color:#fff;text-decoration:underline;padding:4px 0';
    copy.addEventListener('click', function (e) {
      e.preventDefault(); e.stopPropagation();
      copyReport();
    });
    dbgSand.el.appendChild(dbgSand.text);
    dbgSand.el.appendChild(copy);
    app.appendChild(dbgSand.el);
  }
  /**
   * Everything a report needs: the app's release (the page's own; in the store app the shell's
   * version and build with it, `native`, null on the web), when it was made, the device (its user
   * agent), the setting, the glass, the engine's figures and its log; and the state of the sound's
   * context (audio.context: 'none' until the first touch has made it, then the browser's own word,
   * 'running', 'suspended', 'interrupted' or 'closed'), for telling a silent phone from a silent
   * app. The note above "Copy the report" says what it holds (the sand engine's view): what is
   * added here is named there.
   */
  function realReport() {
    var st = null, ctx = audio.ctx, shell = nativeMode();
    try { st = realEng ? realEng.stats() : null; } catch (e) { st = String(e); }
    return JSON.stringify({
      release: pageVersion(), native: shell ? { version: shell.version, build: shell.build } : null,
      at: new Date().toISOString(), ua: navigator.userAgent, standalone: !!navigator.standalone ||
        !!(window.matchMedia && window.matchMedia('(display-mode: standalone)').matches),
      build: REALSAND_BUILD, setting: settings.realSand, state: realState, why: realWhy, live: !!real,
      fails: settings.realSandFails | 0,
      watchdog: realHangs.length, losses: realLossN, newDevices: realNews, na: !!settings.realSandNa, ran: realRan(),
      timer: { state: T.state, rem: Math.round(T.rem), durationMs: T.durationMs, total: sim.total, top: sim.nTop },
      audio: { context: ctx ? String(ctx.state) : 'none', sampleRate: ctx ? ctx.sampleRate : null, muted: !!settings.muted },
      stats: st, log: realLogLines
    }, null, 1);
  }
  function updateSandDebug(now) {
    if (now - dbgSand.at < 500) return;
    dbgSand.at = now;
    var st = null;
    try { st = realEng ? realEng.stats() : null; } catch (e) { st = null; }
    if (!st) { dbgSand.text.textContent = 'Real sand: ' + realState + (real ? '' : ' (CPU sand)'); return; }
    var L = st.ledger || {}, t = st.tally || {}, F = st.fall || {}, tm = st.times || {};
    var r = function (x, d) { return x === x && x !== null && x !== undefined ? (+x).toFixed(d || 0) : '-'; };
    dbgSand.text.textContent =
      'Real sand ' + realState + (real ? '' : ' (CPU sand)') + '  build ' + st.build + '  ' + st.mode + (st.why ? ' (' + st.why + ')' : '') +
        (st.guard ? '  heat guard' : '') + '\n' +
      st.hz + ' Hz  ' + st.steps + ' steps  sim/real ' + r(st.ratio, 2) + '  display ' + r(st.display, 1) + ' ms  in flight ' + st.inflight + '\n' +
      'grains ' + L.top + ' / ' + L.total + '  points ' + st.points + '  above ' + r(t.above) + '  queue ' + r(t.queue) +
        '  refused ' + r(t.refused) + '  kv ' + r(L.kv, 1) + '\n' +
      'first fall ' + r(F.s, 2) + ' s sim, ' + r(F.wall / 1000, 2) + ' s wall' + '\n' +
      'start: device ' + r(tm.device) + ', pipelines ' + r(tm.pipelines) + ', self-test ' + r(tm.selfTest) +
        ', first frame ' + r(tm.firstFrame) + ' ms after the page began' + '\n' +
      'losses ' + st.n.losses + '  rebuilds ' + st.n.rebuilds + '  transfers ' + st.n.transfers + '  skips ' + st.n.skips;
  }

  /* ======================================================================
   *  The version line
   *
   *  In the About sheet, under the app's name: the release this page is (index.html's
   *  hourglass-version) and the one installed for offline use, which the
   *  service worker answers by message. "Version 1.10.0" when the two are
   *  the same; "· offline copy not installed yet" with no worker or no
   *  answer within a second; "· update 1.11.0 ready: close and reopen" when
   *  a newer release is installed: then the way to the sheet says so too,
   *  "About · update 1.11.0 ready" (#about-word). Made by script (no markup
   *  of its own), and only where the sheet is; its state is in data-state.
   *
   *  In the store app (bundled()) there is no worker and no offline copy:
   *  the line is the release and the app's own build, "Version 1.10.0 ·
   *  build 42" (data-state "bundled"), and nothing is asked.
   *
   *  This part makes the line's words and nothing more. The line itself is
   *  a button, the way to the sand engine's view, and is made there
   *  (versionButton, below): it takes whatever words it is given here, the
   *  store app's too, where it opens the view as it does in a browser.
   * ==================================================================== */
  /** This page's release, "1.25.0": index.html's hourglass-version. The version line and the tag in the About sheet both read it here. */
  function pageVersion() {
    var meta = document.querySelector('meta[name="hourglass-version"]');
    return (meta && meta.getAttribute('content')) || 'unknown';
  }
  function versionLine() {
    var name = sheetAbout ? sheetAbout.querySelector('.about-name') : null, word = $('about-word');
    if (!name) return;
    var mine = pageVersion();
    var line = versionButton();
    line.id = 'version-line';
    line.textContent = 'Version ' + mine;
    line.setAttribute('data-state', 'asking');
    name.parentNode.insertBefore(line, name.nextSibling);
    var sw = null, asked = 0;
    try { sw = navigator.serviceWorker || null; } catch (e) { /* (a browser that forbids it here) */ }
    /** [major, minor, patch] of '1.10.0', or null. */
    function parts(v) {
      var m = /^(\d+)\.(\d+)\.(\d+)$/.exec(v);
      return m ? [+m[1], +m[2], +m[3]] : null;
    }
    function newer(a, b) {
      var x = parts(a), y = parts(b);
      if (!x || !y) return false;
      for (var i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i];
      return false;
    }
    function show(theirs) {
      var state, text = 'Version ' + mine;
      if (!theirs) { state = 'none'; text += ' · offline copy not installed yet'; }
      else if (theirs === mine) state = 'same';
      else if (newer(theirs, mine)) { state = 'update'; text += ' · update ' + theirs + ' ready: close and reopen'; }
      else { state = 'other'; text += ' · offline copy ' + theirs; }
      line.textContent = text;
      line.setAttribute('data-state', state);
      // (into the span: the button holds its haptic label too)
      if (word) word.textContent = state === 'update' ? 'About · update ' + theirs + ' ready' : 'About';
    }
    function ask() {
      // The store app: the release and the app's own build, and no worker is asked (its files are
      // the bundle's: there is no offline copy to compare with).
      if (bundled()) { line.textContent = 'Version ' + mine + ' · build ' + nativeMode().build; line.setAttribute('data-state', 'bundled'); return; }
      var ctl = sw && sw.controller, n = ++asked;
      if (!ctl || typeof MessageChannel !== 'function') { show(null); return; }
      var ch = new MessageChannel();
      var timer = setTimeout(function () { if (n === asked) show(null); }, 1000);
      ch.port1.onmessage = function (e) {
        clearTimeout(timer);
        var v = e.data && e.data.version;
        if (n === asked) show(typeof v === 'string' ? v.replace(/^hourglass-v/, '') : null);
      };
      try { ctl.postMessage({ type: 'version' }, [ch.port2]); } catch (err) { clearTimeout(timer); show(null); }
    }
    ask();
    // a worker that takes over meanwhile (the first install, or an update) is asked again, and so
    // is the worker each time Tune is opened, the sand's name is tapped or the About sheet is opened
    if (sw && sw.addEventListener) sw.addEventListener('controllerchange', ask);
    [btnSettings, btnTheme, aboutOpen].forEach(function (b) { if (b) b.addEventListener('click', ask); });
  }

  /* ======================================================================
   *  The sand engine's view
   *
   *  A sheet (#sheet-engine) of the About sheet's family, opened by the
   *  version line, which is a button for it (from 1.26.0). It says on the
   *  page what to 1.25.0 only the report of ?debug=sand did, at an address
   *  an installed app cannot open:
   *    - which sand runs, and why: the state of Real sand and the reason
   *      given with it (showReal), a sentence each, and what happens next;
   *    - the engine's build, the times of its start, the heat guard's trips
   *      and the graphics devices lost, each only where there is one;
   *    - after a start that failed, and once three in a row have ended the
   *      tries, "Try again" (engineAgain);
   *    - "Copy the report" (copyReport);
   *    - how this device lays the page out (measures: to 1.25.0 a tap on
   *      the version line showed them for 8 s at the tab's foot).
   *  Nothing is kept or sent. The view is a list of boxes (ENGINE), made the
   *  first time it opens; those that say something of the engine are filled
   *  each time it opens, and again when the state changes while it is open
   *  (engineTold: after "Try again" it says how the new start went). Closed,
   *  it gives way to the About sheet again, where it was left (closeSheet), as
   *  that sheet does to Tune.
   * ==================================================================== */
  // a state in the view's words: which sand runs, and what happens next
  var ENGINE_SAYS = {
    on: ['Real sand is running.', 'Every grain is simulated on this device\'s graphics chip.'],
    starting: ['The classic sand is running while Real sand starts.', 'Real sand takes over by itself once it is ready.'],
    off: ['The classic sand is running.', 'Real sand is switched off in the settings saved on this device.'],
    na: ['The classic sand is running.', 'Real sand cannot run on this device for now. The app looks again after a software update, and in a week at the latest.'],
    failed: ['The classic sand is running.', 'Real sand did not start this time. The app tries again each time it is opened, and now if you tap Try again.'],
    gaveup: ['The classic sand is running.', 'Real sand did not start three times in a row, so the app no longer tries when it is opened. Tap Try again to ask for it once more.'],
    updating: ['The classic sand is running.', 'An update is on its way: the sand engine\'s files are part old and part new. Close the app and open it again.'],
    lost: ['The classic sand is running for now.', 'Real sand lost the graphics chip and comes back by itself.'],
    paused: ['The classic sand is running.', 'Real sand is paused for now. Close the app and open it again to bring it back.']
  };
  // ... and its name among the figures
  var ENGINE_STATE = { on: 'Running', starting: 'Starting', off: 'Switched off', na: 'Not available', failed: 'Did not start',
    gaveup: 'No longer tried', updating: 'Updating', lost: 'Coming back', paused: 'Paused' };
  // The store app's own words (bundled()), where the web's would be untrue there: its files come
  // with the app, so engine files that do not match are no update on its way, and opening the app
  // again brings the same files.
  var ENGINE_SAYS_APP = {
    updating: ['The classic sand is running.', 'Real sand cannot start in this version of the app: the sand engine\'s files do not match each other.']
  };
  var ENGINE_STATE_APP = { updating: 'Cannot start' };
  /** What a table has for the state of Real sand: in the store app its own entry where it has one, else the web's. */
  function engineWord(web, own) { return (bundled() && own[realState]) || web[realState]; }
  /**
   * How this device lays the page out, in one line: the screen's size, the window's (innerWidth x
   * innerHeight), the root's height (clientHeight), the visual viewport's, the safe-area insets as
   * the page reads them (top right bottom left), whether it is a home-screen app (display-mode
   * standalone), the status bar's style, the pixel ratio, and the app's own box (left,top width x
   * height). What the screen shows, nothing kept or sent: for telling how a phone lays the page
   * out (1.20.2; to 1.25.0 a tap on the version line showed it at the tab's foot).
   */
  function measures() {
    var de = document.documentElement, vv = window.visualViewport, box = app.getBoundingClientRect();
    var probe = document.createElement('div');
    probe.style.cssText = 'position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none;' +
      'padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px)';
    document.body.appendChild(probe);
    var cs = getComputedStyle(probe), ins = [cs.paddingTop, cs.paddingRight, cs.paddingBottom, cs.paddingLeft].map(function (v) { return Math.round(parseFloat(v) || 0); });
    document.body.removeChild(probe);
    var standalone = !!((window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone);
    var bar = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
    var r = function (v) { return Math.round(v * 10) / 10; };
    return 'screen ' + screen.width + '×' + screen.height + ' · window ' + innerWidth + '×' + innerHeight + ' · root ' + de.clientHeight +
      ' · visual ' + (vv ? r(vv.height) : '–') + ' · insets ' + ins.join(' ') + ' · standalone ' + (standalone ? 'yes' : 'no') +
      ' · bar ' + (bar ? bar.getAttribute('content') : '–') + ' · dpr ' + r(window.devicePixelRatio || 1) +
      ' · app ' + r(box.left) + ',' + r(box.top) + ' ' + r(box.width) + '×' + r(box.height);
  }
  /** The view's figures, [name, value] each: the state and its reason, and of the rest only what there is. */
  function engineFacts() {
    var out = [['State', engineWord(ENGINE_STATE, ENGINE_STATE_APP) || realState]], fails = settings.realSandFails | 0, st = null;
    var ms = function (v) { return Math.round(v) + ' ms'; };
    var times = function (n) { return n === 1 ? 'once' : n === 2 ? 'twice' : n + ' times'; };
    if (realWhy) out.push(['Reason', realWhy.charAt(0).toUpperCase() + realWhy.slice(1)]);
    if (fails > 0) out.push(['Failed starts', fails + ' in a row']);
    out.push(['Engine build', REALSAND_BUILD]);
    try { st = realEng ? realEng.stats() : null; } catch (e) { st = null; }
    var tm = st && st.times, n = st && st.n;
    if (tm && typeof tm.device === 'number' && typeof tm.pipelines === 'number' && typeof tm.selfTest === 'number') {
      out.push(['Start', 'device ' + ms(tm.device) + ', pipelines ' + ms(tm.pipelines) + ', self-test ' + ms(tm.selfTest) +
        (typeof tm.firstFrame === 'number' ? '; first frame ' + ms(tm.firstFrame) + ' after the app began' : '')]);
    }
    // (st.guard: the guard is on now, the engine held to its calm rate)
    if (n && n.guards > 0) out.push(['Heat guard', 'tripped ' + times(n.guards) + (st.guard ? ', running at the calm rate now' : '')]);
    if (realLossN > 0) out.push(['Graphics chip', 'lost ' + times(realLossN) + ' since the app was opened']);
    return out;
  }
  function engineButton(id, text, primary) {
    var b = patEl('button', 'engine-act' + (primary ? ' primary' : ''), text);
    b.type = 'button'; b.id = id;
    return b;
  }
  // the boxes, in the view's order: each its name (data-block), what it holds from the first (build), and what is
  // written into it each time the view is shown (fill)
  var ENGINE = [
    { id: 'sand', build: function (box) {
      box.setAttribute('role', 'status');                // (a screen reader hears it when the state changes)
    }, fill: function (box) {
      var says = engineWord(ENGINE_SAYS, ENGINE_SAYS_APP) || ['The classic sand is running.', ''];
      box.setAttribute('data-state', realState);
      box.textContent = '';
      box.appendChild(patEl('p', 'engine-now', says[0]));
      if (says[1]) box.appendChild(patEl('p', 'engine-next', says[1]));
    } },
    { id: 'figures', fill: function (box) {
      var dl = patEl('dl', 'engine-facts');
      engineFacts().forEach(function (f) {
        var row = patEl('div');
        row.appendChild(patEl('dt', '', f[0]));
        row.appendChild(patEl('dd', '', f[1]));
        dl.appendChild(row);
      });
      box.textContent = '';
      box.appendChild(dl);
    } },
    { id: 'again', build: function (box) {
      var b = engineButton('engine-again', 'Try again', true);
      b.addEventListener('click', engineAgain);
      box.appendChild(b);
    }, fill: function (box) {
      box.hidden = !(realState === 'failed' || realState === 'gaveup');
    } },
    { id: 'report', build: function (box) {
      var b = engineButton('engine-copy', 'Copy the report');
      b.addEventListener('click', function () { buzz(8); copyReport(); });
      box.appendChild(patEl('h3', '', 'Report'));
      // (what realReport() holds, each part named: the user agent in words that hold in the store app too)
      box.appendChild(patEl('p', 'engine-note', 'The report holds what is said above, the app\'s version, the time, the user agent (the kind of device and the software it runs), ' +
        'the glass\'s length and the time left, the state of the sound, and the sand engine\'s figures and log. It is copied, not sent: paste it into a message.'));
      box.appendChild(b);
    } },
    { id: 'screen', build: function (box) {
      var m = patEl('p', 'engine-measures');
      m.id = 'engine-measures';
      box.appendChild(patEl('h3', '', 'This screen'));
      box.appendChild(patEl('p', 'engine-note', 'How this device lays the app out, to read out when it does not fill the screen as it should.'));
      box.appendChild(m);
    }, fill: function (box) {
      box.querySelector('.engine-measures').textContent = measures();
    } }
  ];
  var engineBody = sheetEngine ? sheetEngine.querySelector('.engine-body') : null, engineOpen = null;
  // back: how far the About sheet was scrolled when the version line was tapped; key: what the view said last (engineKey)
  var engine = { built: false, back: 0, key: '', boxes: {}, again: false };
  function buildEngine() {
    engine.built = true;
    ENGINE.forEach(function (b) {
      var box = patEl('div', 'engine-block');
      box.setAttribute('data-block', b.id);
      if (b.build) b.build(box);
      engineBody.appendChild(box);
      engine.boxes[b.id] = box;
    });
    // (an iPhone's finger lands on a control's label: hapticMount)
    if (HAPTIC_TAPS) Array.prototype.forEach.call(engineBody.querySelectorAll('button'), hapticMount);
  }
  /** What the view says depends on: the state, its reason, the failed starts counted, and whether Real sand is the sand. */
  function engineKey() { return [realState, realWhy, settings.realSandFails | 0, real ? 1 : 0].join('|'); }
  /** The view filled with what is so now. */
  function engineShow() {
    if (!engine.built) buildEngine();
    engine.key = engineKey();
    ENGINE.forEach(function (b) { if (b.fill) b.fill(engine.boxes[b.id]); });
  }
  /** The state of Real sand changed (showReal), or the sand changed hands (handover): the view, if it is open, says so. */
  function engineTold() {
    if (sheetOpen && sheetOpen === sheetEngine && engine.key !== engineKey()) engineShow();
  }
  /**
   * The version line's element: a button that opens the view (on a page without the view's sheet, an
   * older release's met by this script, the plain line it was). Its words are the version line's
   * own, whatever they are (versionLine writes them). Each time they are written, a screen reader's
   * label is made of them and of what the button opens, and on an iPhone the button is given the
   * label its finger lands on (hapticMount), which new words would otherwise take away with them.
   */
  function versionButton() {
    if (!sheetEngine || !engineBody) return patEl('p', 'colophon version');
    var b = patEl('button', 'quiet-link version-link');
    b.type = 'button';
    b.setAttribute('aria-haspopup', 'dialog');
    var worded = function () {
      b.setAttribute('aria-label', b.textContent + '. Sand engine');
      if (!HAPTIC_TAPS || !b.parentNode) return;
      if (!b._haptic) hapticMount(b);
      else if (b._haptic.parentNode !== b) b.appendChild(b._haptic);
    };
    if (window.MutationObserver) new MutationObserver(worded).observe(b, { childList: true, characterData: true, subtree: true });
    b.addEventListener('click', function () {
      buzz(8);
      engine.back = aboutBody ? aboutBody.scrollTop : 0;
      engineShow();
      openSheet(sheetEngine, null);                    // (the About sheet closes behind it, and comes back when it closes: closeSheet)
      engineBody.scrollTop = 0;
    });
    engineOpen = b;
    return b;
  }
  /**
   * "Try again", after a start that failed: the count of failed starts and its reason are forgotten
   * and the page is loaded again, as a change of shape does it (loadAgain: the session saved first,
   * so a glass that runs goes on). The new launch asks for the engine once more. 'engine' in
   * sessionStorage's hourglass.openNow has it open this view again at once (engineReopen), to say
   * how the start went.
   * Not where the page could not be had again: with no connection, a page that neither a worker's
   * offline copy nor the store app's bundle answers for would give way to the browser's own error
   * page, and the app would be gone until the connection is back. There it says so and changes
   * nothing: the count stands, and so does the glass.
   */
  function engineAgain() {
    if (engine.again) return;                          // (a second tap while the glass fades)
    if (navigator.onLine === false && !bundled() && !workerInControl()) { buzz(30); toast('No connection. Try again when there is one', 3200); return; }
    engine.again = true;
    settings.realSandFails = 0; settings.realSandWhy = ''; save();
    buzz(8);
    loadAgain('engine', function () { engine.again = false; });   // (a reload that did not come: the button answers again)
  }
  /** Whether a service worker answers for this page (the offline copy: a reload needs no connection then). */
  function workerInControl() {
    try { return !!(navigator.serviceWorker && navigator.serviceWorker.controller); } catch (e) { return false; }
  }
  /** After "Try again"'s reload: the view open again at once, with no slide. Closed, it gives way to the About sheet, and that one to the Settings tab at its foot, as if it had been opened from there. */
  function engineReopen() {
    if (!sheetEngine || !engineBody) return;
    showTab('time');
    if (aboutBody && !about.built) buildAbout();
    about.back = 1e6; engine.back = 0;
    engineShow();
    sheetEngine.style.transition = 'none'; scrim.style.transition = 'none';
    // (the focus on the sheet itself, which a screen reader reads as the dialog, and no ring)
    sheetEngine.setAttribute('tabindex', '-1');
    openSheet(sheetEngine, null, sheetEngine);
    requestAnimationFrame(function () { requestAnimationFrame(function () { sheetEngine.style.transition = ''; scrim.style.transition = ''; }); });
  }

  /* ======================================================================
   *  About and licences
   *
   *  A sheet (#sheet-about) opened by the quiet link "About" at the foot of
   *  Tune's Settings tab: the app and its release (the version line, which
   *  opens the sand engine's view), the count of the grains, its
   *  licence in one sentence, where its source is, and the notices that
   *  the licences of the work the sand engine's solver and shaders are
   *  derived from ask to go with every copy. The first block is
   *  in the page from the start (index.html): the count of the grains is
   *  written to it long before the sheet opens. After it comes a list of blocks
   *  (ABOUT), built the first time the sheet opens: one more thing to say is one
   *  more block. Closed, it gives way to Tune again, where it was left.
   *
   *  The notices are typed here, word for word as realsand/LICENSES.md
   *  has them, and not read from that file (check-licences holds the two
   *  to each other). So the sheet asks for nothing: it shows them with no
   *  network, before the offline copy is installed, and wherever the page
   *  is not served by the worker at all. The release is the page's own
   *  (pageVersion): no number is typed here.
   *
   *  The source's address is the first link the page has had. It opens
   *  outside the app (a new tab, or the browser from a home-screen app),
   *  and it is in the page only inside this sheet, which the glass's
   *  taps and drags never reach.
   * ==================================================================== */
  var SOURCE_URL = 'https://github.com/Elkhanany/hourglass';
  // the notices, a paragraph an item: under each name, the full text as realsand/LICENSES.md gives it
  var NOTICES = [
    { name: 'Smoosh: MIT License', text: [
      'MIT License',
      'Copyright (c) 2024 Alex Birch & Erik Sombroek',
      'Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:',
      'The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.',
      'THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.'
    ] },
    { name: 'EA PB-MPM: BSD-3-Clause', text: [
      'Copyright (c) 2024 Electronic Arts Inc. All rights reserved.',
      'Redistribution and use in source and binary forms, with or without modification, are permitted provided that the following conditions are met:',
      '1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.',
      '2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer in the documentation and/or other materials provided with the distribution.',
      '3. Neither the name of Electronic Arts, Inc. ("EA") nor the names of its contributors may be used to endorse or promote products derived from this software without specific prior written permission.',
      'THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.'
    ] }
  ];
  /** The tag of this release in the source, "v1.25.0": the page's own version, never typed (none where the page names no version). */
  function sourceTag() {
    var v = pageVersion();
    return v === 'unknown' ? '' : 'v' + v;
  }
  // the blocks after the page's own, in the sheet's order: each its name (data-block) and what it puts into its box
  var ABOUT = [
    { id: 'licence', build: function (box) {
      box.appendChild(patEl('p', '', 'Hourglass is free software under the GNU General Public License, version 3 or later, and comes without any warranty.'));
    } },
    { id: 'source', build: function (box) {
      var p = patEl('p', '', 'The source is at '), a = patEl('a', '', SOURCE_URL.replace(/^https:\/\//, '')), tag = sourceTag();
      a.href = SOURCE_URL;
      a.target = '_blank'; a.rel = 'noopener';         // outside the app, which stays as it is
      p.appendChild(a);
      p.appendChild(document.createTextNode(tag ? '; this version is the tag ' + tag + '.' : '.'));
      box.appendChild(p);
    } },
    { id: 'notices', build: function (box) {
      box.appendChild(patEl('h3', '', 'Licences of the sand engine'));
      box.appendChild(patEl('p', '', 'The solver and the shaders of the sand engine are derived from two other projects. Their licences ask that these notices go with every copy.'));
      NOTICES.forEach(function (n) {
        var one = patEl('div', 'about-notice');
        one.appendChild(patEl('h4', '', n.name));
        n.text.forEach(function (t) { one.appendChild(patEl('p', '', t)); });
        box.appendChild(one);
      });
    } }
  ];
  var aboutBody = sheetAbout ? sheetAbout.querySelector('.about-body') : null;
  var about = { built: false, back: 0 };              // back: how far Tune was scrolled when the link was tapped
  function buildAbout() {
    about.built = true;
    ABOUT.forEach(function (b) {
      var box = patEl('div', 'about-block');
      box.setAttribute('data-block', b.id);
      b.build(box);
      aboutBody.appendChild(box);
    });
  }
  // (a page without the sheet, an older release's met by this script, is left as it is)
  if (sheetAbout && aboutBody && aboutOpen) {
    aboutOpen.addEventListener('click', function () {
      buzz(8);
      if (!about.built) buildAbout();
      about.back = tuneBody ? tuneBody.scrollTop : 0;
      openSheet(sheetAbout, null);                     // (Tune closes behind it, and comes back when it closes: closeSheet)
      aboutBody.scrollTop = 0;
    });
  }

  /* ======================================================================
   *  How it works
   *
   *  A sheet (#sheet-how) of the About sheet's family, opened by the quiet
   *  link above the way to that sheet, at the foot of Tune's Settings tab: what
   *  the glass is for and everything it answers to (a tap, a drag, a flick,
   *  a catch, two fingers and the Zen button, a tap on the time), Patterns,
   *  Breathing pace and Real motion, in a user's words. The words are the
   *  page's own (index.html): nothing is built here. They name only what
   *  the app does as it comes, with the sand it comes with. Closed, the
   *  sheet gives way to Tune again, where it was left.
   * ==================================================================== */
  var howBody = sheetHow ? sheetHow.querySelector('.how-body') : null;
  var how = { back: 0 };                              // back: how far Tune was scrolled when the link was tapped
  // (a page without the sheet, an older release's met by this script, is left as it is)
  if (sheetHow && howBody && howOpen) {
    howOpen.addEventListener('click', function () {
      buzz(8);
      how.back = tuneBody ? tuneBody.scrollTop : 0;
      openSheet(sheetHow, null);                       // (Tune closes behind it, and comes back when it closes: closeSheet)
      howBody.scrollTop = 0;
    });
  }

  /* ======================================================================
   *  The first launch
   *
   *  A new install is told, once, what the glass answers to: four tips of
   *  one line each, one at a time over the upper bulb (#tip), from a moment
   *  after the app has opened. A tip stays TIP.stay ms and goes by itself,
   *  or at once at any touch or key that is an act, and the next comes
   *  TIP.gap ms later. A key that is no act on the app leaves it: Tab,
   *  which only moves the focus, a modifier pressed alone, and a key with
   *  Control, Alt or Meta held, which is the browser's (tipKey). It
   *  is words and nothing else: it takes no tap (styles.css), so the glass
   *  under it starts, turns and spins as if the tip were not there. The next
   *  tip waits while a sheet is open, in Zen, with a finger on the glass,
   *  with the app out of sight, and while a note of the app's own (a toast)
   *  shows; a toast takes a showing tip's place. With Reduce Motion a tip
   *  appears and goes where it stands (styles.css).
   *
   *  A tip that shows as the app goes out of sight was not seen: it goes
   *  from the page, is not counted, and comes again when the app is back
   *  (tipAway, which comeOrGo calls: the browser's word, or the shell's).
   *
   *  They name only what the app does as it comes. A finger's tips are a
   *  finger's; where a mouse points, the two that differ are a mouse's.
   *
   *  One setting remembers them, hintTips: set as the first tip shows, so
   *  the next launch has none. A save from before the setting belongs to
   *  someone who knows the app, and comes up with them shown
   *  (app/settings.js). Where the setting cannot be kept (the storage is
   *  blocked, or takes no save) no tip is shown: they would come again at
   *  every launch, to someone who may have had the app for months
   *  (tipsKept). "How it works" says the same, and is always in Tune.
   *
   *  A screen reader hears each tip through the toast's polite live region:
   *  #toast is given the words and is not shown, and #tip, which draws them,
   *  is hidden from it. So the words are on the screen once and said once.
   * ==================================================================== */
  var TIPS = window.matchMedia && window.matchMedia('(pointer: coarse)').matches ? [
    'Tap the glass to start, and to pause',
    'Drag a bulb to turn it, flick to spin',
    'Spread two fingers for Zen: the glass alone',
    'Tap the time to set it, or try Patterns'
  ] : [
    'Click the glass to start, and to pause',
    'Drag a bulb to turn it, flick to spin',
    'Double-click beside the glass for Zen',
    'Click the time to set it, or try Patterns'
  ];
  // ms: the first tip after the opening begins to lift, a tip's stay, the pause between two, how soon a tip that
  // waits looks again, its fade; `at`: how far up the upper bulb it stands (0 the neck, 1 the glass's top)
  var TIP = { first: 1200, stay: 5200, gap: 700, wait: 400, fade: 320, at: 0.62 };
  // (away: the app is out of sight, as the page was opened or as comeOrGo last said)
  var tip = { i: 0, on: false, due: false, away: !!document.hidden, timer: 0, hide: 0 };
  /** The launch's opening has begun to lift: on a new install the tips are due. */
  function tipsBegin() {
    if (!tipEl || settings.hintTips || tip.due) return;
    tip.due = true;
    tip.timer = setTimeout(tipNext, TIP.first);
  }
  /** No moment for a tip: something else has the screen, or the hand has the glass. */
  function tipHeld() {
    return !!sheetOpen || !!grab || pinch.on || tip.away || app.classList.contains('zen') || performance.now() < toastUntil;
  }
  /**
   * That the tips are shown is kept (hintTips, saved as the first one is about to show): false
   * where the save was not written, and the setting is then as it was.
   */
  function tipsKept() {
    if (settings.hintTips) return true;
    settings.hintTips = true;
    if (save()) return true;
    settings.hintTips = false;
    return false;
  }
  /** Over the upper bulb, as the glass stands at home between the controls. */
  function tipPlace() {
    tipEl.style.left = (R0.cx + R0.dx).toFixed(1) + 'px';
    tipEl.style.top = (R0.cy + R0.dy - TIP.at * R0.height * Z.k0 / 2).toFixed(1) + 'px';
  }
  function tipNext() {
    if (!tip.due) return;
    if (tipHeld()) { tip.timer = setTimeout(tipNext, TIP.wait); return; }
    if (!tipsKept()) { tip.due = false; return; }      // (kept from here on: the next launch has none. Not kept: none at this one either)
    var msg = TIPS[tip.i];
    clearTimeout(tip.hide);
    tipEl.textContent = msg;
    tipEl.hidden = false;
    tipPlace();
    void tipEl.offsetWidth;                            // (its resting style, before it comes)
    tipEl.classList.add('show');
    toastEl.textContent = msg;                         // said, not shown: the toast's live region reads it out
    tip.on = true;
    tip.timer = setTimeout(tipGo, TIP.stay);
  }
  /** The tip that shows goes (its time is up, a touch, a key, a toast), and the next one is due. */
  function tipGo() {
    if (!tip.on) return;
    tip.on = false;
    clearTimeout(tip.timer);
    tipEl.classList.remove('show');
    tip.hide = setTimeout(function () { tipEl.hidden = true; }, TIP.fade);
    if (++tip.i >= TIPS.length) { tip.due = false; return; }
    tip.timer = setTimeout(tipNext, TIP.gap);
  }
  /**
   * The app goes out of sight (`away`) or is back (comeOrGo). A tip that shows as it goes was not
   * seen: it is taken from the page at once and not counted, and tipNext, which waits while the
   * app is away, shows the same one again.
   */
  function tipAway(away) {
    tip.away = !!away;
    if (!away || !tip.on) return;
    tip.on = false;
    clearTimeout(tip.timer); clearTimeout(tip.hide);
    tipEl.classList.remove('show');
    tipEl.hidden = true;
    tip.timer = setTimeout(tipNext, TIP.wait);
  }
  /**
   * A key that is an act on the app, or may be: any but Tab (it moves the focus, and someone who
   * walks the page by keys would lose a tip at each step), a modifier pressed alone, and a key
   * with Control, Alt or Meta held (a shortcut of the browser's: the app's own keys pass those by too).
   */
  function tipKey(e) {
    return !(e.key === 'Tab' || e.ctrlKey || e.altKey || e.metaKey || /^(Shift|Control|Alt|AltGraph|Meta|OS|CapsLock|NumLock|ScrollLock|Fn|FnLock|Hyper|Super|Symbol|SymbolLock)$/.test(e.key));
  }
  // (heard on the way down, and never stopped: the touch is the glass's, or a control's, as ever)
  window.addEventListener('pointerdown', function () { tipGo(); }, { capture: true, passive: true });
  window.addEventListener('keydown', function (e) { if (tipKey(e)) tipGo(); }, { capture: true, passive: true });

  /* ======================================================================
   *  Boot
   * ==================================================================== */
  var VEIL_HOLD_MS = 1000;           // the dark opening waits this long at most for Real sand's first frame
  var veilHold = true, reopen = null;
  try {
    if ((reopen = sessionStorage.getItem('hourglass.openNow'))) { sessionStorage.removeItem('hourglass.openNow'); veilHold = false; }
  } catch (e) { /* (no session storage: held as ever) */ }
  sim.reset(grainsFor(T.durationMs));
  calibrate();
  T.rem = T.durationMs;
  awareShown = awareAt(new Date());                   // the awareness theme's look, if a card is chosen (a session may name another: restoreSession)
  checkPattern(true);                                 // (a pattern whose figures were changed meanwhile is no longer the glass's)
  var restored = restoreSession();                     // pick up where the glass was left
  audio.setCracked(crackState());                      // a cracked glass rings dull from the start
  app.classList.toggle('zen-full', settings.zenFull);
  $('opt-ends').checked = settings.endsAt;
  $('opt-layers').checked = settings.layers;
  $('opt-zen').checked = settings.zenFull;
  $('opt-haptics').checked = settings.haptics;
  showVolume();
  showAmbience();
  showSandLevel();
  showBowl();
  showSilent();
  showSpatial();
  showRestSound();
  showRestRow();
  showBreath();
  showTab(settings.tuneTab);                           // Tune will open on the tab last used
  light.on = lightOn(); light.k = light.on ? lightKey() : '';
  breathLayer(light.on);                               // (a Calm pattern's light, or the person's own)
  setMuted(settings.muted);
  setCharacter(settings.character);
  showQuick();
  syncPills();
  hapticMountAll();
  showLook(true);                                     // the background (index.html has put it on the page already): never faded
  renderer._prepareLooks();                           // (both looks' glass made now, so that a change of look compiles nothing)
  renderer.prepareSun();                              // (the sunlit sand's tables made now, not in the first frames)
  frameAsked = frameShown();                          // (a theme has a frame whatever is saved: known once the session has said which)
  if (renderer.frame !== frameAsked) renderer.setFrame(frameAsked);
  zoom.style.transition = 'none';                     // arrive in place, not shrinking from the Zen size
  layout();
  void zoom.offsetWidth;
  lookChosen(false);                                  // (saved once, as the boot always has)
  // (a glass restored running has started: its sound comes in gently once it is heard, as at a Start)
  if (restored && T.state === 'running') soundBegins(false);
  setState(restored ? T.state : 'idle');
  // Back from a shape used (its 'hourglass.openNow' names the tab): Tune is open again on the
  // Glass tab at once, with no slide.
  if (reopen === 'glass') {
    showTab('glass');
    tuneOpening();
    sheetSettings.style.transition = 'none'; scrim.style.transition = 'none';
    // (the focus on the sheet itself, which a screen reader reads as the dialog, and no ring)
    sheetSettings.setAttribute('tabindex', '-1');
    openSheet(sheetSettings, btnSettings, sheetSettings);
    tuneEdges();
    requestAnimationFrame(function () { requestAnimationFrame(function () { sheetSettings.style.transition = ''; scrim.style.transition = ''; }); });
  }
  if (settings.tilt) setMotion(true, false);
  showTime(T.rem);
  requestAnimationFrame(function (t) {
    // (the clock keeps the time since setState above: a restored glass loses none of it)
    lastFrame = t; requestAnimationFrame(frame);
    requestAnimationFrame(function () { holdVeil(performance.now()); });   // the first frame is drawn
  });
  /*
   * The dark opening (settings design 5.3, a decision of the design): while Real sand starts, the veil
   * waits up to 1 s more for the engine's first frame, so that most launches open on Real sand;
   * then, or at once if the engine is slower (the classic sand shows meanwhile), it fades up as
   * ever. A reload that should open at once (another shape used) sets sessionStorage
   * 'hourglass.openNow' before it reloads, and is not held.
   */
  function holdVeil(t0) {
    if (veilHold && realState === 'starting' && performance.now() - t0 < VEIL_HOLD_MS) {
      requestAnimationFrame(function () { holdVeil(t0); });
      return;
    }
    veil.style.opacity = getComputedStyle(veil).opacity;   // (on a slow first visit the CSS failsafe
    veil.classList.remove('boot'); void veil.offsetWidth;  //  may already be lifting it: go on from there)
    veil.classList.add('lift'); veil.style.opacity = '';
    setTimeout(function () { zoom.style.transition = ''; veil.classList.remove('lift'); }, 1500);
    tipsBegin();                                       // (a new install: its tips, once the glass is in sight)
    veilGone = true;
    sayMatch();                                        // (Daytime became Match phone: said once)
  }

  // Synthesise the sound beds while idle so the first touch is instant.
  if (window.requestIdleCallback) window.requestIdleCallback(function () { audio.prepare(); }, { timeout: 2500 });
  else setTimeout(function () { audio.prepare(); }, 900);

  // Offline-first PWA. Relative URL + scope so it works from any sub-path. Never in the store app
  // (bundled(), The bridge), whatever its shell serves the bundle over: its files come with the
  // app, and a worker would go on answering with the last release's after the app was updated.
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !bundled()) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(function () {});
    });
  }
  versionLine();
  if (bundled() && $('how-screen')) $('how-screen').textContent = 'a notification can tell you when time is up';   // (How it works: a locked phone does not leave the store app unheard)

  /*
   * What the store app's shell calls (docs/design/bridge.md, "Shell to page"), as
   * window.Hourglass.shell; made only where the shell's handler is (The bridge). Each returns true
   * when it was taken, false when what it was given was refused.
   */
  /** The app has left the screen: what the page does when it is hidden, and the shell has its last word. */
  function wentAway() { comeOrGo(true); return true; }
  /**
   * The app is on the screen again: what the page does when it is shown again, done here too
   * because the browser's own event may come late or not at all: the clock caught up, Match
   * phone's look and This month's theme looked at again, and the sound brought back.
   */
  function cameBack() {
    comeOrGo(false);
    if (settings.background === 'system') showLook();
    awareStep(false);                                  // (This month: the day may have changed)
    audio._recover();
    return true;
  }
  /** A call, an alarm or another app's sound has ended: the sound engine's context is asked to run again (audio.onstate brings the sound in). */
  function interruptionEnded() { audio._recover(); return true; }
  /**
   * A Home Screen quick action, with the app already open: a new plain glass of `ms`, waiting
   * for Start whatever the glass was doing, as a launch at "./?t=" gives. A length that is no
   * number, or outside what a glass can be (10 s to 99:59), is refused.
   */
  function quickAction(ms) {
    if (typeof ms !== 'number' || !(ms >= 10000 && ms <= 5999000)) return false;
    settings.longMs = 0; settings.pattern = '';         // (as a quick pill: no pattern goes with it)
    setDuration(ms, 0, 1, false);
    return true;
  }

  // A small handle for the curious (and for automated tests).
  window.Hourglass = {
    renderer: renderer, audio: audio, timer: T, flip: flip, stats: S, seq: seq,
    start: start, pause: pause, toggle: toggle, reset: reset,
    flipNow: startFlip, setDuration: setDuration, choosePattern: choosePattern, patterns: PATTERNS, setTheme: setTheme, setSand: setSand, dragSand: dragSand, setFinish: setFinish, setAware: setAware,
    topAt: topAt, remAt: remAt, grainsFor: grainsFor,
    wakeState: function () { return wakeState; }, grav: grav,
    motion: motion, body: body, room: room, spill: spill, perf: perf, breath: breath,
    retime: function () { return maybeRetime(performance.now(), true); },
    debug: {
      /** The breath begun again from where the glow is (as a new pace chosen mid-breath does). */
      breathBegin: function () { breathBegin(); },
      /** Crack the glass at wall segment `seg` (sim.forceCrack), and let the app hear and see it at once. */
      forceCrack: function (seg, L, w) {
        var cr = sim.forceCrack(seg, L, w);
        drainDamage(performance.now());
        dirty = true;
        return cr;
      }
    }
  };
  Object.defineProperty(window.Hourglass, 'reduceMotion', {
    get: function () { return reduceMotion; }, enumerable: true
  });
  // the sand the app runs now: the CPU Sim, or the GPU sand while Real sand runs
  Object.defineProperty(window.Hourglass, 'sim', {
    get: function () { return sim; }, enumerable: true
  });
  // Real sand: its engine (starting, live, lost; null where it is not loaded), and the hook boot.mjs calls
  Object.defineProperty(window.Hourglass, 'realSand', {
    get: function () { return realEng; }, enumerable: true
  });
  window.Hourglass.attachRealSand = attachRealSand;
  window.Hourglass.realSandReport = realReport;
  // the native mode object, checked (null in a browser); and, in the store app, what its shell calls
  window.Hourglass.native = nativeMode();
  if (shellPort) {
    window.Hourglass.shell = { wentAway: wentAway, cameBack: cameBack, interruptionEnded: interruptionEnded,
                               quickAction: quickAction, endSignalled: endSignalled };
  }
  loadRealSand();
  // Back from the sand engine's "Try again" (its 'hourglass.openNow' is 'engine'): the view is open
  // again at once, and says how this start goes
  if (reopen === 'engine') engineReopen();
  Object.defineProperty(window.Hourglass.debug, 'mpg0', {
    get: function () { return T.mpg0; }, enumerable: true
  });
  // the bowl that rings again: { t0, k, n } (the first ring's time, the next ring's number, the last's), or null;
  // and the ambience's share in the fade before the end, as the frame loop hands it to the sound engine
  Object.defineProperty(window.Hourglass.debug, 'rings', {
    get: function () { return rings ? { t0: rings.t0, k: rings.k, n: rings.n } : null; }, enumerable: true
  });
  window.Hourglass.debug.ambFadeShare = ambFadeShare;
  // whether this frame counts the glass as just shaken (no catch-up teleports then)
  Object.defineProperty(window.Hourglass.debug, 'motionRecent', {
    get: function () { return motionRecentNow; }, enumerable: true
  });
})();
