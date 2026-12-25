#!/usr/bin/env node
/*
 * Tune's Sound tab, in the app: the Volume, the ambience's fade before the end, When time is up
 * (the bowl: Silent, Once, 3 times, Until a tap), the three levels under Balance, and Sound in
 * silent mode.
 *
 *   LAYOUT    at 393 × 852, 375 × 667 and 320 × 568, with every row shown (an ambience chosen,
 *             its fade on, a glass with a rest, Surround on, an audio session, Balance unfolded): the tab's rows in the design's order,
 *             each slider with its word and its value ("Volume 80", "Sand 100", "Bowl 50"), the
 *             first named "Volume" aloud too, nothing wider than the sheet, no sideways scroll,
 *             no word cut off, each row of choices as wide as its group, a finger's 44 px for
 *             every control, and each named for a screen reader (a radio group with a name and
 *             its radios, switches, labelled sliders); with Silent the bowl's level goes and its
 *             note comes, the fade goes with no ambience
 *   END       When time is up shows what is saved, and saves what is chosen: each ring, and
 *             Silent for a bowl that is off or at level 0 (which the launch does not rewrite).
 *             Silent saves the bowl off alone; a ring turns it on, and gives a bowl at 0 its
 *             level back; one save a tap, none for the choice already shown; the bowl heard once
 *             as it comes back from Silent, and not from one ring to another. The Bowl slider
 *             drawn to 0 shows Silent at once and stays until the focus has left it, a choice is
 *             made, another tab is shown or Tune opens again; and the press that takes the focus
 *             away, short or held, lands where it was aimed. The slider keeps its place on the screen
 *             as the note comes and goes above it. Silent's note, in a browser and in the store app,
 *             tied to Silent alone; and each choice's spoken name begins with its words
 *   BALANCE   the fold of the three levels: closed as it comes, its sliders out of the Tab order,
 *             opened by a tap and by Enter, its last row clear of the sheet's lower fade at 320 ×
 *             568; "Balance: sand off" with the sand at 0; the ambience's level there with Birds
 *             and no ambience only while the glass has a rest (a plain glass, 25/5 from Patterns,
 *             a quick duration)
 *   LEVELS    the Sand and Bowl sliders: saved as v/100 and v/50, told to the sound engine (its
 *             gain for the sand, (v/100)^1.5), shown again after a reload; Bowl rung once let go
 *   RINGS     on a clock moved by the test (Date.now() shifted, as app-sequence does): "Once"
 *             rings no more; "Three times" again 8.5 s and 17 s after the first; "Until a tap"
 *             every 8.5 s, the last no later than 10 minutes after the first; and the first ring
 *             is the bowl as it always was, 0.75 s after the last grain
 *   TAP       while the bowl is still to ring, the first tap on the glass, the first button (the
 *             Tune button) and the first key (F) only stop it (the ringing bowl fades): used up,
 *             they start no glass, open nothing and turn nothing; the next one works as always
 *   TWICE     ... and a second tap 0.25 s after the first (Start, by a finger and by a mouse) is
 *             not eaten with it: only the rest of the first gesture is
 *   TWO       two fingers landing together on the glass while the bowl is to ring again (the
 *             phone picked up, a pinch begun) only stop it: the second finger is of the stopping
 *             gesture, eaten with it, and the glass does not turn; with Rings once, two fingers
 *             do nothing, as always
 *   QUIET     muted, Volume at 0 or Bowl at 0, the rings do not begin and the first tap after the
 *             end works as always; muted, or a slider brought to 0, while they are due, they stop
 *   AWAY      nothing rings while the page is hidden (a locked phone, another app): back on
 *             screen, the rings whose time has passed are dropped, not played late, the next
 *             comes on its time, and after 10 minutes away there is none
 *   ROUNDS    a work and rest sequence (two rounds, "Three times"): between the phases the soft
 *             bowl rings once and the next phase is not held up (from 1.25.0 one turn, after the
 *             first rest: a work's rest begins at once); the last end rings three times
 *   AWAKE     the rings keep the screen awake (the wake lock held past the 12 s the end has
 *             always had), whatever a save from before 1.28.0 says of the switch it had; it is let go
 *             once they end. A device that refuses the lock is told of once (1.28.0): after a Start or
 *             a resume by hand, when a request made in a touch that counts was refused too; never over
 *             a glass found running at the launch, on a hidden page, or with a lock given
 *   ASLEEP    a glass that ran out while the phone slept: the bowl as it comes back, the rings
 *             counted from it (never crowded on it), none past 10 minutes after the real end;
 *             and (owed) one that ran out while its sound engine's context was stopped (the lock
 *             screen: the page hidden, the context suspended), its bowl unheard then: that bowl
 *             rings once the context runs again, once (from 1.22.1; until then it never rang);
 *             with Three times and Until a tap, back 0.3 s before a ring was due on the end's
 *             count, the rings are counted from that bowl (the next 8.5 s after it), Until a
 *             tap's last no later than 10 minutes after the end, the screen kept on for them;
 *             and with the context stopped until a touch (as on an iPhone where it runs again
 *             only at one), the tap that stops the bowl rings nothing
 *   BACK      the clock set back an hour after the end: the rings end (with the screen's lock and
 *             the tap they would take); with Rings once, the end's 12 s of screen let go
 *   FADE      the ambience's share as the glass runs out, for each length saved (1 and 10 minutes
 *             come from before 1.28.0: kept until the switch is turned off, on again 5; the row's
 *             note names the length in force), at given times left:
 *             (left / stretch)^1.5 inside the stretch, whole before it; a glass shorter than twice
 *             the stretch fades over its last half; 0 once ended; paused it holds; sand added or the
 *             glass turned brings it back up, and the sound engine glides to it (no step from one
 *             frame to the next); in a sequence only the last phase fades; with the switch off the
 *             share is 1 throughout and after the end, as before
 *   REST      the row "During a rest" is there only for a glass with a rest: from the launch, gone
 *             with a quick duration, back with the next rest; the choice stays saved
 *   SILENT    with navigator.audioSession stubbed: the type is 'playback' (on, as before) or
 *             'ambient' (off), from the launch (off: before any tap; on: as before, at the first
 *             tap) and at once when switched; without one there is no row, and the
 *             value saved is kept; a session whose type cannot be set throws
 *             nothing either
 *   RESTORED  a running glass (2 minutes, with an ambience) found running at a launch (the page
 *             reloaded): once a key unlocks the sound, the sand and the ambience come in gently as
 *             at a Start (the engine's rise and the sand's coming in are set, a start's: sound/
 *             audio.js "Coming in"), not at once (1.22.0); and the launch's begin is the only one
 *             (counted from the launch, the engine wrapped as it is defined): the context's first
 *             run is no return. From 1.22.1 a return's rise is a start's too, so the count is what
 *             tells them apart
 *   RETURN    coming back to a running glass (2 minutes, with an ambience), its sound at its
 *             level: the page hidden and the sound engine's context stopped (suspended, as iOS
 *             stops it at the lock screen, a call or another app), then shown and the context
 *             running again: the sound comes in as at a start, the whole of a start's rise, from
 *             silence (1.22.1). Read as it is heard, the output's gain times the hush bed's (the
 *             sand) and times the ambience's bus, every 25 ms: the sand under -20 dB 0.1 s after
 *             the return, rising throughout its 1.5 s (no fall of more than 3 dB: the stream
 *             breathes), never above its level before the lock as it comes in, at its level after
 *             it; the ambience silent about 2 s, then rising, at its level by 10.5 s, never above
 *             it; one begin, a start's. Back with about a second left (a 20 s glass): a start's
 *             rise all the same, the ambience under -20 dB 0.3 s after the return. A window on a
 *             computer, hidden and shown with its context running all the while: no begin, no
 *             rise. (Until 1.22.1 the return was the resume's rise, the sand at a third of its
 *             level at once; in 1.22.0 everything came back over half a second.) And as it is
 *             rendered (a tap on the output, an AudioWorklet, the page busy for its first 60 ms
 *             back, as a frame that catches up is): every block after the lock until the rise
 *             begins is under -40 dB against the output's level before it (until 1.22.1 the first
 *             tens of milliseconds were the sound from before the lock at its level, then cut off).
 *             And so by the other ways back ('rendered'), each on a page of its own: muted before
 *             the lock and unmuted by M as the first gesture back (unlocked and unmuted in one
 *             keydown); the volume set while the context is stopped, then the context run again
 *             from outside the engine (until 1.22.1 both brought the sound from before the lock
 *             back first: the output glided to the volume from the time the context had stopped);
 *             and, each the one way that a single part of the engine keeps silent: the context
 *             run again from outside the engine (as iOS ending an interruption); the stop told to
 *             the engine only once the context runs again (iOS tells it late), and the context
 *             resumed as the page is shown; the stop not told, the page in view throughout, and
 *             the context running again at the first gesture, a key
 *
 * Every check has its control: the same measurements on a copy of the app with that one thing
 * undone (a line taken out of app.js or audio.js, a rule more in the style sheet), which must
 * fail it. The copy is handed to the page in place of the file it stands for; the tree served is
 * the app as it ships.
 *
 *   node tools/test/app-sound.test.js [--port <n>] [--root <dir>] [--only layout,end,balance,levels,rings,tap,twice,two,quiet,away,rounds,awake,asleep,back,fade,rest,silent,restored,return,rendered,owed]
 */
'use strict';
var fs = require('fs'), path = require('path');
var H = require('./stubs/harness.js');
var paths = require('./lib/paths.js');
var tune = require('./lib/tune.js');
var sleep = H.sleep;

var KEY = 'hourglass.settings.v1';
var GAP = 8500, MAX = 600000, BOWL = 750, LATE = 2000;           // app.js: RING_GAP, RING_MAX, BOWL_AT, RING_LATE
var SIZES = [[393, 852], [375, 667], [320, 568]];

/* ---- a copy with something broken, for a control ---------------------------------------- */
function broken(env, file, change) {
  var src = fs.readFileSync(path.join(env.root, file), 'utf8'), out = change(src);
  if (out === src) throw new Error('app-sound: the control\'s change to ' + file + ' changed nothing');
  var type = /\.css$/.test(file) ? 'text/css' : /\.html$/.test(file) ? 'text/html' : 'text/javascript';
  var names = file === 'index.html' ? ['/', '/index.html'] : ['/' + file], origin = env.url.replace(/\/$/, '');
  return {
    url: function (u) { return u.origin === origin && names.indexOf(u.pathname) >= 0; },
    handler: function (route) { route.fulfill({ status: 200, contentType: type + '; charset=utf-8', body: out }); }
  };
}
function swap(re, to) {
  return function (src) {
    var n = (src.match(new RegExp(re.source, 'g')) || []).length;
    if (n !== 1) throw new Error('app-sound: a control\'s text is in the file ' + n + ' times: ' + re.source);
    return src.replace(re, to);
  };
}
function add(text) { return function (src) { return src + '\n' + text + '\n'; }; }

/* ---- the page's side: a clock the test moves, a page it hides, a wake lock and an audio session it watches ---- */
function soundInit(arg) {
  var real = Date.now, skew = 0;
  Date.now = function () { return real.call(Date) + skew; };
  window.__jump = function (ms) { skew += ms; };
  window.__hidden = false;
  Object.defineProperty(document, 'hidden', { configurable: true, get: function () { return window.__hidden; } });
  window.__hide = function (on) { window.__hidden = !!on; document.dispatchEvent(new Event('visibilitychange')); };
  var W = window.__wake = { held: 0, requests: 0, releases: 0 };
  try {
    // (arg.wake: 'refused', every request; 'touch', all but one within a second of a finger lifted, a click or a key; 'none', no lock at all)
    if (arg && arg.wake === 'touch') ['pointerup', 'touchend', 'click', 'keydown'].forEach(function (n) { window.addEventListener(n, function () { W.touched = performance.now(); }, true); });
    if (arg && arg.wake === 'none') { delete Navigator.prototype.wakeLock; delete navigator.wakeLock; }
    else Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: function () {
      W.requests++;
      if (arg && (arg.wake === 'refused' || (arg.wake === 'touch' && !(performance.now() - W.touched < 1000)))) return Promise.reject(new DOMException('refused', 'NotAllowedError'));
      W.held++;
      var lock = new EventTarget(), gone = false;
      lock.release = function () { if (!gone) { gone = true; W.held--; W.releases++; } return Promise.resolve(); };
      return Promise.resolve(lock);
    } } });
  } catch (e) {}
  // how often the note that the device lets the screen go dark was shown on this page
  if (arg && arg.notes) {
    window.__said = 0;
    // (before the app's own script, which may show one as it starts)
    document.addEventListener('readystatechange', function () {
      if (document.readyState !== 'interactive') return;
      var el = document.getElementById('toast'), on = false;
      new MutationObserver(function () {
        var now = el.classList.contains('show') && el.textContent === arg.notes;
        if (now && !on) window.__said++;
        on = now;
      }).observe(el, { attributes: true, childList: true, characterData: true, subtree: true });
    });
  }
  if (arg && arg.session) {
    var S = window.__session = { type: 'auto', sets: [] };
    var obj = {};
    Object.defineProperty(obj, 'type', {
      get: function () { return S.type; },
      set: function (v) { if (arg.session === 'throws') throw new Error('not allowed'); S.type = v; S.sets.push(v); }
    });
    Object.defineProperty(navigator, 'audioSession', { configurable: true, value: obj });
  }
}
/** Once the app runs: every bowl asked for, and every bowl stopped, on the app's clock. */
function watch(t) {
  return t.eval(function () {
    var A = window.Hourglass.audio, w = window.__bowl = { chimes: [], stops: 0, fades: [] };
    var chime = A.chime, stop = A.stopChime, update = A.update;
    A.chime = function (delay, soft) { w.chimes.push({ t: Date.now(), delay: delay || 0, soft: !!soft, hidden: document.hidden, state: window.Hourglass.timer.state, ctx: A.ctx ? A.ctx.state : 'none' }); return chime.apply(A, arguments); };
    A.stopChime = function () { w.stops++; return stop.apply(A, arguments); };
    A.update = function (st) {
      w.fades.push({ t: Date.now(), share: st.ambFade, gain: A.ambEnd ? A.ambEnd.gain.value : null, state: window.Hourglass.timer.state, rem: window.Hourglass.timer.rem });
      if (w.fades.length > 4000) w.fades.splice(0, 2000);
      return update.apply(A, arguments);
    };
  });
}
function bowl(t) { return t.eval(function () { return window.__bowl; }); }
function snap(t) {
  return t.eval(function () {
    var Hg = window.Hourglass, T = Hg.timer;
    return { now: Date.now(), state: T.state, rem: T.rem, rings: Hg.debug.rings, flip: Hg.flip.active, phase: Hg.seq.phase, gap: Hg.seq.gap,
             sheet: window.__tune.isOpen(),
             wake: window.__wake ? { held: window.__wake.held, requests: window.__wake.requests } : null };
  });
}
function jump(t, ms) { return t.eval(function (m) { window.__jump(m); }, ms); }
async function until(t, fn, arg, ms) {
  try { await t.page.waitForFunction(fn, arg, { timeout: ms || 15000, polling: 50 }); return true; } catch (e) { return false; }
}

/** A 10 s glass with the rings asked for, run to its end (the clock moved on to 0.4 s before it). → { t, t0, first } */
async function toEnd(env, o) {
  var settings = Object.assign({ durationMs: 10000, bowlRings: 'three', chime: true }, o.settings || {});
  var store = {}; store[KEY] = settings;
  var t = await env.open({ storage: store, init: soundInit, initArg: o.initArg || {}, routes: o.routes || [], viewport: o.viewport });
  await sleep(700);
  await watch(t);
  await t.eval(function () { window.Hourglass.audio.unlock(); window.Hourglass.start(); });
  await sleep(200);
  // on to just before the end, a second at a time (the app's clock moves on as a phone's does when it is watched)
  for (var i = 0; i < 40; i++) {
    var s = await snap(t);
    if (s.state === 'done' || s.rem < 1300) break;
    await jump(t, 1000);
    await sleep(40);
  }
  var done = await until(t, function () { return window.Hourglass.timer.state === 'done'; }, null, 8000);
  var b = await bowl(t), s2 = await snap(t);
  return { t: t, done: done, first: b.chimes[0] || null, end: s2, t0: s2.rings ? s2.rings.t0 : (b.chimes[0] ? b.chimes[0].t + BOWL : null) };
}
/** The clock moved to `at` ms after the first ring, then a few frames. */
async function at(t, t0, ms) {
  var now = (await snap(t)).now;
  if (t0 + ms > now) await jump(t, t0 + ms - now);
  await sleep(150);
}
function since(list, n) { return list.slice(n); }

/* ---- LAYOUT ------------------------------------------------------------------------------- */
var ORDER = ['#volume', '#ambiences', '#opt-ambfade', '#characters', '#rings', '#balance-open', '#amb-level', '#sand-level', '#bowl-level', '#rest-sound', '#opt-spatial', '#opt-silent'];
var SURROUND_NOTE = 'Sound all around you, with both sides in', AIRPODS = 'With AirPods, set Spatial Audio to Off for this app in Control Centre.', SILENT_NOTE = 'Off: quiet when the phone is, and your own music plays on.';
var NOTE_WEB = 'Also silences the bowl between work and rest.', NOTE_APP = 'Also silences the bowl between work and rest, and the notification.';
async function layout(env, routes, sizes) {
  var out = [];
  for (var i = 0; i < (sizes || SIZES.length); i++) {
    // (every row shown: an ambience, a glass with a rest, Surround on for its line about AirPods, and a phone that gives a page its audio session)
    var st = {}; st[KEY] = { ambience: 'brook', ambFade: 300000, chime: true, tuneTab: 'sound', durationMs: 1500000, restMs: 300000, rounds: 4, spatial: true };
    var t = await env.open({ storage: st, init: soundInit, initArg: { session: 'stub' }, viewport: { width: SIZES[i][0], height: SIZES[i][1] }, routes: routes || [] });
    try {
      await sleep(600);
      await tune.show(t, '#sand-level');               // (Balance unfolded)
      await tune.show(t, '#opt-silent');
      var m = await t.eval(function (order) {
        var panel = document.getElementById('panel-sound'), body = panel.closest('.sheet-body') || panel, br = body.getBoundingClientRect();
        var els = order.map(function (q) { return document.querySelector(q); });
        var inOrder = els.every(function (el, k) { return el && (k === 0 || (els[k - 1].compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING)); });
        var wide = [], small = [], cut = [], seen = [];
        var check = ['#amb-level', '#balance-open', '#sand-level', '#bowl-level', '#opt-ambfade', '#opt-spatial', '#opt-silent'].map(function (q) { var e = document.querySelector(q); return e.closest('label') || e; })
          .concat(Array.prototype.slice.call(document.querySelectorAll('#rings button, #rest-sound button')))
          .concat(['amb-level', 'sand-level', 'bowl-level'].map(function (id) { return document.getElementById(id); }));
        check.forEach(function (el) {
          var r = el.getBoundingClientRect(), name = el.id || (el.dataset.rings ? 'rings ' + el.dataset.rings : el.dataset.restSound ? 'rest ' + el.dataset.restSound : el.className);
          seen.push(name);
          if (r.left < br.left - 0.5 || r.right > br.right + 0.5) wide.push(name + ' ' + Math.round(r.left) + '..' + Math.round(r.right) + ' in ' + Math.round(br.left) + '..' + Math.round(br.right));
          if (r.height < 44 - 0.01) small.push(name + ' ' + r.height.toFixed(1) + ' px high');
          if (el.tagName === 'BUTTON' && el.scrollWidth > el.clientWidth + 1) cut.push(name + ' ' + el.scrollWidth + ' > ' + el.clientWidth);
        });
        // a row of choices ends where its group does (its padding 3 px): as many columns as choices
        ['rings', 'rest-sound'].forEach(function (id) {
          var g = document.getElementById(id), gr = g.getBoundingClientRect(), lr = g.lastElementChild.getBoundingClientRect();
          if (Math.abs(gr.right - lr.right - 3) > 1.5 || lr.top - gr.top > 5) cut.push('#' + id + ' leaves ' + Math.round(gr.right - lr.right) + ' px beside its last choice, or it stands on a second line');
        });
        var sib = function (id) { var o = document.getElementById(id), lab = o.closest('label').querySelector('.lab'); return (lab.textContent || '').trim() + ' ' + o.textContent; };
        var aria = [];
        [['#rings', 'When time is up', 4], ['#rest-sound', 'During a rest', 2]].forEach(function (g) {
          var el = document.querySelector(g[0]), named = el.getAttribute('aria-label') || (document.getElementById(el.getAttribute('aria-labelledby') || '') || {}).textContent;
          if (el.getAttribute('role') !== 'radiogroup' || named !== g[1]) aria.push(g[0] + ' is ' + el.getAttribute('role') + ' named ' + JSON.stringify(named));
          var radios = el.querySelectorAll('button[role="radio"]'), on = el.querySelectorAll('button[aria-checked="true"]');
          if (radios.length !== g[2] || on.length !== 1) aria.push(g[0] + ': ' + radios.length + ' radios, ' + on.length + ' checked');
        });
        ['#opt-ambfade', '#opt-spatial', '#opt-silent'].forEach(function (q) {
          var el = document.querySelector(q);
          if (el.getAttribute('role') !== 'switch' || el.type !== 'checkbox' || !el.closest('label.row') || !el.closest('label.row').querySelector('b')) aria.push(q + ' is no named switch');
        });
        ['#volume', '#amb-level', '#sand-level', '#bowl-level'].forEach(function (q) { if (!document.querySelector(q).getAttribute('aria-label')) aria.push(q + ' has no name'); });
        return {
          inOrder: inOrder, wide: wide, small: small, cut: cut, aria: aria, n: seen.length,
          sideways: [document.documentElement.scrollWidth - window.innerWidth, body.scrollWidth - body.clientWidth, panel.scrollWidth - panel.clientWidth],
          words: { sand: sib('sand-level-out'), bowl: sib('bowl-level-out'), amb: sib('amb-out'), volume: sib('volume-out') },
          volume: document.getElementById('volume').getAttribute('aria-label'),
          names: Array.prototype.map.call(document.querySelectorAll('#rings button, #rest-sound button'), function (b) { return b.textContent.trim(); }),
          // (each row's name, and its notes as they are drawn)
          rows: Array.prototype.map.call(panel.querySelectorAll('.row'), function (r) {
            return [r.querySelector('b').textContent].concat(Array.prototype.filter.call(r.querySelectorAll('small'), function (x) { return x.getClientRects().length > 0; }).map(function (x) { return x.textContent; })).join(': ');
          })
        };
      }, ORDER);
      // what comes and goes: the bowl off, no ambience
      m.hiding = await t.eval(function () {
        var shown = function (id) { var e = document.getElementById(id); return !!e && e.getClientRects().length > 0; }, out = {};
        var end = function (v) { document.querySelector('#rings [data-rings="' + v + '"]').click(); };
        out.before = [shown('bowl-level-row'), shown('rings-note'), shown('ambfade-rows')];
        end('silent');
        out.off = [shown('bowl-level-row'), shown('rings-note')];
        document.querySelector('#ambiences [data-ambience="none"]').click();
        out.none = shown('ambfade-rows');
        end('once');
        document.querySelector('#ambiences [data-ambience="rain"]').click();
        out.back = [shown('bowl-level-row'), shown('rings-note'), shown('ambfade-rows')];
        return out;
      });
      m.size = SIZES[i].join(' x ');
      m.errors = t.errors.slice();
      out.push(m);
    } finally { await t.close(); }
  }
  return out;
}
var LAYOUT_ROWS = ['Fade out before the end: Over the last 5 minutes at most, so the glass ends in quiet', 'During a rest', 'Surround for headphones: ' + SURROUND_NOTE + ': ' + AIRPODS, 'Play in silent mode: ' + SILENT_NOTE].join('|');
function layoutOk(list) {
  var ok = {}, all = function (f) { return list.every(f); }, say = function (f) { return list.map(function (m) { return m.size + ': ' + f(m); }).join('; '); };
  ok.order = { ok: all(function (m) { return m.inOrder && m.rows.join('|') === LAYOUT_ROWS &&
                                       m.names.join('|') === 'Silent|Once|3 times|Until a tap|Softer|Birds' &&
                                       m.words.sand === 'Sand 100' && m.words.bowl === 'Bowl 50' && m.words.amb === 'Ambience 50'; }),
               detail: say(function (m) { return (m.inOrder ? 'in order' : 'OUT OF ORDER') + ', ' + m.words.sand + ', ' + m.words.bowl + ', ' + m.names.join('/') + ', ' + (m.rows.join('|') === LAYOUT_ROWS ? 'each row its words' : m.rows.join(' | ')); }) };
  ok.volume = { ok: all(function (m) { return m.words.volume === 'Volume 80' && m.volume === 'Volume'; }), detail: say(function (m) { return m.words.volume + ', named ' + JSON.stringify(m.volume); }) };
  ok.fit = { ok: all(function (m) { return m.wide.length === 0 && m.cut.length === 0 && m.sideways.every(function (x) { return x <= 0; }); }),
             detail: say(function (m) { return 'sideways ' + m.sideways.join('/') + (m.wide.length ? '; wider than the sheet: ' + m.wide.join(', ') : '') + (m.cut.length ? '; cut: ' + m.cut.join(', ') : ''); }) };
  ok.hit = { ok: all(function (m) { return m.small.length === 0 && m.n >= 16; }), detail: say(function (m) { return m.n + ' controls' + (m.small.length ? ', under 44 px: ' + m.small.join(', ') : ', each 44 px or more'); }) };
  ok.aria = { ok: all(function (m) { return m.aria.length === 0; }), detail: say(function (m) { return m.aria.join(', ') || 'named'; }) };
  ok.hiding = { ok: all(function (m) { var h = m.hiding; return h.before.join() === 'true,false,true' && h.off.join() === 'false,true' && h.none === false && h.back.join() === 'true,false,true'; }),
                detail: say(function (m) { return JSON.stringify(m.hiding); }) };
  ok.errors = { ok: all(function (m) { return m.errors.length === 0; }), detail: say(function (m) { return m.errors.slice(0, 2).join(' | ') || 'none'; }) };
  return ok;
}

/* ---- END: When time is up ------------------------------------------------------------------ */
/** Every save of the settings counted, and what the sound engine is told of the bowl. */
function endInit(arg) {
  var L = window.__end = { saves: 0, calls: [] }, set = Storage.prototype.setItem;
  Storage.prototype.setItem = function (k) { if (k === 'hourglass.settings.v1') L.saves++; return set.apply(this, arguments); };
  if (arg && arg.native) window.HourglassNative = arg.native;
  if (arg && arg.session) Object.defineProperty(navigator, 'audioSession', { configurable: true, value: { type: 'auto' } });
}
function endListen(t) {
  return t.eval(function () {
    var A = window.Hourglass.audio, L = window.__end;
    ['setChimeEnabled', 'setBowlLevel', 'chime'].forEach(function (n) {
      var was = A[n];
      A[n] = function (x) { L.calls.push(n + ' ' + x); return was.apply(A, arguments); };
    });
    L.saves = 0;
  });
}
/** What When time is up shows, what is saved, and what was done since the last look. */
function endState(t) {
  return t.eval(function (key) {
    var L = window.__end, s = JSON.parse(localStorage.getItem(key) || '{}'), A = window.Hourglass.audio, note = document.getElementById('rings-note'), row = document.getElementById('bowl-level-row');
    var on = [].filter.call(document.querySelectorAll('#rings [role="radio"]'), function (b) { return b.getAttribute('aria-checked') === 'true'; });
    var r = { shown: on.map(function (b) { return b.dataset.rings; }).join(), note: note.hidden ? null : note.textContent, row: !row.hidden, drawn: row.getClientRects().length > 0,
              saved: [s.chime, s.bowlRings, s.bowlLevel].join(), engine: [A.chimeEnabled, A.bowlLevel].join(), level: document.getElementById('bowl-level').value,
              saves: L.saves, calls: L.calls.splice(0).join('; '), focus: (document.activeElement || {}).id || '' };
    L.saves = 0;
    return r;
  }, KEY);
}
// each saved state, what it is shown as, and whether the bowl's level has its row
var END_SAVES = [
  ['a new install', {}, 'once', 'true,once,1'],
  ['3 times saved', { bowlRings: 'three' }, 'three', 'true,three,1'],
  ['Until a tap saved', { bowlRings: 'tap', bowlLevel: 1.6 }, 'tap', 'true,tap,1.6'],
  ['the bowl off, Until a tap kept', { chime: false, bowlRings: 'tap' }, 'silent', 'false,tap,1'],
  ['the bowl on at level 0', { bowlLevel: 0, bowlRings: 'three' }, 'silent', 'true,three,0']
];
async function endPart(env, routes, only) {
  var m = { errors: [] }, wants = function (k) { return !only || only.indexOf(k) >= 0; };
  async function page(save, o) {
    var st = {}; st[KEY] = Object.assign({ tuneTab: 'sound' }, save);
    var t = await env.open({ storage: st, init: endInit, initArg: { native: (o || {}).native || null, session: !!(o || {}).session }, routes: routes || [] });
    await sleep(700);
    return t;
  }
  async function shut(t) { m.errors = m.errors.concat(t.errors); await t.close(); }
  var t, i;
  if (wants('states')) {
    m.states = [];
    for (i = 0; i < END_SAVES.length; i++) {
      t = await page(END_SAVES[i][1]);
      try { m.states.push(await endState(t)); } finally { await shut(t); }
    }
  }
  // taps, from the bowl off: Until a tap (its own ring kept), 3 times, Silent, Silent again
  if (wants('taps')) {
    t = await page({ chime: false, bowlRings: 'tap', bowlLevel: 1.6 });
    try {
      await endListen(t);
      m.taps = [];
      for (var c of ['tap', 'three', 'silent', 'silent', 'once']) {
        await tune.tap(t, '#rings [data-rings="' + c + '"]');
        await sleep(200);
        m.taps.push(await endState(t));
      }
      await t.reload();
      await sleep(600);
      m.again = await endState(t);
    } finally { await shut(t); }
  }
  // a bowl at level 0, and a ring chosen
  if (wants('zero')) {
    t = await page({ bowlLevel: 0, bowlRings: 'three' });
    try {
      await endListen(t);
      await tune.tap(t, '#rings [data-rings="three"]');
      await sleep(200);
      m.zero = await endState(t);
    } finally { await shut(t); }
  }
  // the slider, by its keys: to 0, up again, to 0 again, and the focus on to the next control
  if (wants('slider')) {
    t = await page({ bowlRings: 'three' });
    try {
      await tune.show(t, '#bowl-level');
      await endListen(t);
      var kb = t.page.keyboard;
      await t.eval(function () { document.getElementById('bowl-level').focus(); });
      await kb.press('Home'); await sleep(500);
      m.s0 = await endState(t);
      await kb.press('ArrowRight'); await sleep(200);
      m.s1 = await endState(t);
      await kb.press('Home'); await sleep(200);
      await kb.press('Shift+Tab'); await sleep(600);
      m.left = await endState(t);
    } finally { await shut(t); }
  }
  // where the slider stands as a finger draws it to 0 and back, in the sheet's length and at its very top (Balance open there)
  if (wants('place')) {
    t = await page({ bowlRings: 'three' });
    try {
      await tune.show(t, '#bowl-level');
      m.place = [];
      for (var from of ['middle', 'top']) {
        m.place.push(await t.eval(async function (from) {
          var b = document.getElementById('bowl-level'), body = window.__tune.scroller('#bowl-level'), out = [];
          if (from === 'top') body.scrollTop = 0;
          for (var v of [50, 0, 1, 0, 50]) {
            b.value = v; b.dispatchEvent(new Event('input', { bubbles: true }));
            await new Promise(function (r) { requestAnimationFrame(function () { requestAnimationFrame(r); }); });
            out.push([v, Math.round(b.getBoundingClientRect().top * 10) / 10, !document.getElementById('rings-note').hidden]);
          }
          return out;
        }, from));
      }
    } finally { await shut(t); }
  }
  // the ways the row goes with no focus in it (a finger on an iPhone gives a slider none)
  if (wants('ways')) {
    t = await page({ bowlRings: 'three' });
    try {
      var zero = async function () {
        await tune.show(t, '#bowl-level');
        await t.eval(function () { var b = document.getElementById('bowl-level'); b.value = 0; b.dispatchEvent(new Event('input', { bubbles: true })); });
        return (await endState(t)).drawn;
      };
      var once = function () { return t.eval(function () { document.querySelector('#rings [data-rings="once"]').click(); }); };
      m.ways = { before: [] };
      m.ways.before.push(await zero());
      await t.eval(function () { document.querySelector('#rings [data-rings="silent"]').click(); });
      m.ways.choice = (await endState(t)).row;
      await once(); m.ways.before.push(await zero());
      await t.eval(function () { document.querySelector('#tune-tabs [data-tab="glass"]').click(); });
      m.ways.tab = (await endState(t)).row;
      await t.eval(function () { document.querySelector('#tune-tabs [data-tab="sound"]').click(); });
      await once(); m.ways.before.push(await zero());
      await tune.close(t); await tune.open(t);
      m.ways.opened = (await endState(t)).row;
    } finally { await shut(t); }
  }
  // a press on the switch under the levels, the slider at 0 and holding the focus: a short one, and one held
  for (var held of [['press', 110], ['held', 600]]) if (wants(held[0])) {
    t = await page({ bowlRings: 'three' }, { session: true });
    try {
      await tune.show(t, '#bowl-level');
      // (near the foot of the sheet, 30 px up: room for Silent's note above it, and the last row still below it, so that the rows can close up)
      await tune.show(t, '#opt-spatial', { block: 'end' });
      await t.eval(function () { window.__tune.scroller('#opt-spatial').scrollTop += 30; });
      await t.eval(function () { document.getElementById('bowl-level').focus({ preventScroll: true }); });
      await t.page.keyboard.press('Home'); await sleep(200);
      var p = await t.eval(function () { var r = document.querySelector('label[for="opt-spatial"]').getBoundingClientRect(); return { x: r.left + 20, y: r.bottom - 8, on: document.getElementById('opt-spatial').checked }; });
      await t.page.mouse.move(p.x, p.y); await t.page.mouse.down(); await sleep(held[1]); await t.page.mouse.up();
      await sleep(900);
      m[held[0]] = { before: p.on, after: await t.eval(function () { return document.getElementById('opt-spatial').checked; }), row: (await endState(t)).row };
    } finally { await shut(t); }
  }
  // Silent's note, its words in a browser and in the store app, and what it is tied to; and the choices' spoken names
  if (wants('words')) {
    m.notes = [];
    for (i = 0; i < 2; i++) {
      t = await page({ chime: false }, { native: i ? { contract: 1, platform: 'ios', version: '1.0.0', build: '42', osBuild: '23B85' } : null });
      try {
        m.notes.push(await t.eval(function () {
          var g = document.getElementById('rings');
          return { text: document.getElementById('rings-note').textContent, tied: [].map.call(document.querySelectorAll('[aria-describedby="rings-note"]'), function (e) { return e.dataset.rings || e.id; }).join(),
                   names: [].map.call(g.querySelectorAll('button'), function (b) { return [b.textContent.trim(), b.getAttribute('aria-label') || b.textContent.trim()]; }) };
        }));
      } finally { await shut(t); }
    }
  }
  return m;
}
function endOk(m) {
  var j = JSON.stringify, out = {};
  if (m.states) {
    var bad = END_SAVES.map(function (c, i) { var x = m.states[i]; return x.shown === c[2] && x.row === (c[2] !== 'silent') && x.note === (c[2] === 'silent' ? NOTE_WEB : null) ? '' : c[0] + ' ' + j(x); }).filter(Boolean);
    out.shown = { ok: !bad.length, detail: bad.join('; ') || END_SAVES.map(function (c, i) { return c[0] + ': ' + m.states[i].shown; }).join('; ') };
    var wrote = END_SAVES.map(function (c, i) { var x = m.states[i], e = c[3].split(','); return x.saved === c[3] && x.engine === e[0] + ',' + e[2] ? '' : c[0] + ' saved ' + x.saved + ', the engine ' + x.engine; }).filter(Boolean);
    out.kept = { ok: !wrote.length, detail: wrote.join('; ') || m.states.map(function (x) { return x.saved; }).join('; ') };
  }
  if (m.taps) {
    var a = m.taps;
    var told = function (x) { return x.shown + ' [' + x.saved + '] ' + x.saves + ' save' + (x.saves === 1 ? '' : 's') + ', ' + (x.calls || 'the engine told nothing'); };
    out.saves = { ok: a.map(function (x) { return x.saves; }).join() === '1,1,1,0,1', detail: a.map(told).join('; ') };
    out.heard = { ok: a.map(function (x) { return x.calls; }).join('|') === 'setChimeEnabled true; chime 0||setChimeEnabled false||setChimeEnabled true; chime 0', detail: a.map(told).join('; ') };
    out.back = { ok: a.map(function (x) { return x.shown + ' ' + x.saved; }).join('|') === 'tap true,tap,1.6|three true,three,1.6|silent false,three,1.6|silent false,three,1.6|once true,once,1.6' &&
                     a[2].note === NOTE_WEB && a[2].row === false && a[4].note === null && a[4].row === true && m.again.shown === 'once' && m.again.saved === 'true,once,1.6',
                 detail: a.map(told).join('; ') + '; after a reload ' + m.again.shown };
  }
  if (m.zero) out.zero = { ok: m.zero.shown === 'three' && m.zero.saved === 'true,three,1' && m.zero.saves === 1 && m.zero.calls === 'setBowlLevel 1; chime 0' && m.zero.row && m.zero.level === '50', detail: j(m.zero) };
  if (m.s0) {
    out.slider = { ok: m.s0.shown === 'silent' && m.s0.saved === 'true,three,0' && m.s0.note === NOTE_WEB && m.s0.drawn && m.s0.focus === 'bowl-level' && m.s0.calls === 'setBowlLevel 0' &&
                       m.s1.shown === 'three' && m.s1.saved === 'true,three,0.02' && m.s1.note === null && m.s1.drawn && m.s1.calls === 'setBowlLevel 0.02; chime 0', detail: j([m.s0, m.s1]) };
    out.leaves = { ok: m.left.shown === 'silent' && !m.left.row && m.left.focus !== 'bowl-level' && m.left.focus !== '', detail: j(m.left) };
  }
  if (m.ways) {
    var b = m.ways.before.join() === 'true,true,true';
    out.choice = { ok: b && m.ways.choice === false, detail: j(m.ways) };
    out.tab = { ok: b && m.ways.tab === false, detail: j(m.ways) };
    out.opened = { ok: b && m.ways.opened === false, detail: j(m.ways) };
  }
  if (m.place) {
    out.place = { ok: m.place.every(function (w) { return w.every(function (x) { return Math.abs(x[1] - w[0][1]) <= 1 && x[2] === (x[0] === 0); }); }),
                  detail: m.place.map(function (w) { return w.map(function (x) { return x[0] + ' at ' + x[1] + ' px' + (x[2] ? ', the note shown' : ''); }).join('; '); }).join(' | ') };
  }
  ['press', 'held'].forEach(function (k) { if (m[k]) out[k] = { ok: m[k].before === false && m[k].after === true && m[k].row === false, detail: j(m[k]) }; });
  if (m.notes) {
    out.note = { ok: m.notes[0].text === NOTE_WEB && m.notes[1].text === NOTE_APP && m.notes.every(function (n) { return n.tied === 'silent'; }), detail: m.notes.map(function (n) { return n.text + ' (tied to ' + n.tied + ')'; }).join(' | ') };
    var off = m.notes[0].names.filter(function (n) { return n[1].indexOf(n[0]) !== 0; });
    out.names = { ok: !off.length && m.notes[0].names.map(function (n) { return n[1]; }).join('|') === 'Silent|Once|3 times, about 8 seconds apart|Until a tap, for 10 minutes at most', detail: j(m.notes[0].names) };
  }
  out.errors = { ok: m.errors.length === 0, detail: m.errors.slice(0, 2).join(' | ') || 'none' };
  return out;
}

/* ---- BALANCE: the fold of the three levels -------------------------------------------------- */
function balState(t) {
  return t.eval(function () {
    var row = document.getElementById('balance-open'), box = document.getElementById('balance'), a = document.activeElement;
    var drawn = function (id) { return document.getElementById(id).getClientRects().length > 0; };
    var last = [].filter.call(box.querySelectorAll('.slider-row'), function (r) { return r.getClientRects().length > 0; }).pop();
    return { expanded: row.getAttribute('aria-expanded'), name: row.textContent.trim(), group: [box.getAttribute('role'), box.getAttribute('aria-labelledby')].join(), rows: [drawn('amb-row'), drawn('sand-level-row'), drawn('bowl-level-row')].join(),
             focus: a ? a.id : '', inside: !!a && box.contains(a),
             last: last ? last.id : null, clear: last ? Math.round(document.querySelector('#sheet-settings .edge-more').getBoundingClientRect().top - last.getBoundingClientRect().bottom) : null };
  });
}
async function balance(env, routes, only) {
  var m = { errors: [] }, wants = function (k) { return !only || only.indexOf(k) >= 0; }, st, t;
  if (wants('fold')) {
    st = {}; st[KEY] = { ambience: 'rain', tuneTab: 'sound' };
    t = await env.open({ storage: st, viewport: { width: 320, height: 568 }, routes: routes || [] });
    try {
      await sleep(600);
      await tune.show(t, '#rings');
      m.closed = await balState(t);
      await t.eval(function () { document.getElementById('balance-open').focus(); });
      await t.page.keyboard.press('Tab');
      m.tabbed = await balState(t);
      // (the row at the sheet's lower edge, where what it opens is out of sight)
      await t.eval(function () { document.getElementById('balance-open').scrollIntoView({ block: 'end' }); });
      await tune.rest(t);
      await t.page.tap('#balance-open');
      await sleep(400); await tune.rest(t);
      m.open = await balState(t);
      await t.page.tap('#balance-open'); await sleep(200);
      m.shut = await balState(t);
      await t.eval(function () { document.getElementById('balance-open').focus(); });
      await t.page.keyboard.press('Enter'); await sleep(200);
      m.enter = await balState(t);
      await t.page.keyboard.press('Tab');
      m.next = await balState(t);
      m.errors = m.errors.concat(t.errors);
    } finally { await t.close(); }
  }
  if (wants('name')) {
    st = {}; st[KEY] = { sandLevel: 0, tuneTab: 'sound' };
    t = await env.open({ storage: st, routes: routes || [] });
    try {
      await sleep(600);
      await tune.show(t, '#rings');
      m.off = await balState(t);
      var to = function (v) { return t.eval(function (x) { var e = document.getElementById('sand-level'); e.value = x; e.dispatchEvent(new Event('input', { bubbles: true })); }, v); };
      await to(40); m.some = await balState(t);
      await to(0); m.none = await balState(t);
      m.errors = m.errors.concat(t.errors);
    } finally { await t.close(); }
  }
  // Birds and no ambience: a plain glass, a glass with a rest (25/5 from Patterns), a quick duration
  if (wants('rest')) {
    st = {}; st[KEY] = { ambience: 'none', restSound: 'birds', chime: false, tuneTab: 'sound' };
    t = await env.open({ storage: st, routes: routes || [] });
    try {
      await sleep(600);
      var look = async function () {
        await tune.show(t, '#sand-level');
        var r = await balState(t), rest = await t.eval(function () { return window.Hourglass.seq.rest; });
        await tune.close(t);
        await sleep(700);
        return { rows: r.rows, rest: rest };
      };
      m.plain = await look();
      await t.page.tap('#pill-patterns'); await sleep(900);
      await t.eval(function () { document.querySelector('.pat-pick[data-pattern="pomodoro"]').click(); });
      await sleep(1500);
      m.rest = await look();
      await t.page.tap('#durations .pill[data-min="10"]'); await sleep(1500);
      m.quick = await look();
      m.errors = m.errors.concat(t.errors);
    } finally { await t.close(); }
  }
  return m;
}
function balanceOk(m) {
  var j = JSON.stringify, out = {};
  if (m.closed) {
    out.closed = { ok: m.closed.expanded === 'false' && m.closed.rows === 'false,false,false' && m.closed.name === 'Balance' && m.closed.group === 'group,balance-open' && !m.tabbed.inside && m.tabbed.focus !== '' && m.tabbed.focus !== 'balance-open', detail: j([m.closed, m.tabbed]) };
    out.opens = { ok: m.open.expanded === 'true' && m.open.rows === 'true,true,true' && m.shut.expanded === 'false' && m.shut.rows === 'false,false,false' && m.enter.expanded === 'true' && m.enter.rows === 'true,true,true' && m.next.focus === 'amb-level', detail: j([m.open, m.shut, m.enter, m.next]) };
    out.clear = { ok: m.open.last === 'bowl-level-row' && m.open.clear >= 0, detail: 'the last row (' + m.open.last + ') ends ' + m.open.clear + ' px above the fade' };
  }
  if (m.off) out.name = { ok: [m.off, m.some, m.none].map(function (x) { return x.expanded + ' ' + x.name; }).join('|') === 'false Balance: sand off|false Balance|false Balance: sand off', detail: [m.off, m.some, m.none].map(function (x) { return x.name; }).join(' | ') };
  if (m.plain) out.rest = { ok: m.plain.rest === 0 && m.plain.rows === 'false,true,false' && m.rest.rest === 300000 && m.rest.rows === 'true,true,false' && m.quick.rest === 0 && m.quick.rows === 'false,true,false', detail: 'the rows of the ambience, the sand and the bowl: a plain glass ' + j(m.plain) + ', 25/5 ' + j(m.rest) + ', a quick duration ' + j(m.quick) };
  out.errors = { ok: m.errors.length === 0, detail: m.errors.slice(0, 2).join(' | ') || 'none' };
  return out;
}

/* ---- LEVELS ------------------------------------------------------------------------------- */
async function levels(env, routes) {
  var t = await env.open({ routes: routes || [] }), m = {};
  try {
    await sleep(600);
    await watch(t);
    await t.eval(function () { window.Hourglass.audio.unlock(); });
    await tune.show(t, '#sand-level');
    await t.eval(function () {
      var s = document.getElementById('sand-level'); s.value = '40'; s.dispatchEvent(new Event('input', { bubbles: true }));
      var b = document.getElementById('bowl-level'); b.value = '80'; b.dispatchEvent(new Event('input', { bubbles: true })); b.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await sleep(600);
    m.after = await t.eval(function (k) {
      var A = window.Hourglass.audio;
      return { saved: JSON.parse(localStorage.getItem(k)), sand: A.sandLevel, bowl: A.bowlLevel, gain: A.gSand ? A.gSand.gain.value : null, running: A.isRunning(),
               out: [document.getElementById('sand-level-out').textContent, document.getElementById('bowl-level-out').textContent], chimes: window.__bowl.chimes.length };
    }, KEY);
    await t.reload();
    await sleep(500);
    m.reloaded = await t.eval(function () {
      var A = window.Hourglass.audio;
      return { sand: document.getElementById('sand-level').value, bowl: document.getElementById('bowl-level').value, engine: [A.sandLevel, A.bowlLevel] };
    });
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
function levelsOk(m) {
  var a = m.after, law = Math.pow(0.4, 1.5);
  return {
    saved: { ok: a.saved.sandLevel === 0.4 && a.saved.bowlLevel === 1.6 && a.out.join() === '40,80' && m.reloaded.sand === '40' && m.reloaded.bowl === '80' && m.reloaded.engine.join() === '0.4,1.6',
             detail: 'saved sandLevel ' + a.saved.sandLevel + ', bowlLevel ' + a.saved.bowlLevel + '; shown ' + a.out.join(', ') + '; after a reload ' + JSON.stringify(m.reloaded) },
    told: { ok: a.sand === 0.4 && a.bowl === 1.6 && a.running && Math.abs(a.gain - law) < 0.01 && a.chimes === 1 && m.errors.length === 0,
            detail: 'the engine: sand ' + a.sand + ' (its gain ' + (a.gain == null ? '?' : a.gain.toFixed(3)) + ' for ' + law.toFixed(3) + '), bowl ' + a.bowl + '; ' + a.chimes + ' bowl rung once let go; ' + (m.errors.join(' | ') || 'no errors') }
  };
}

/* ---- RINGS -------------------------------------------------------------------------------- */
async function rings(env, routes) {
  var out = {};
  // Once: as it always was
  var r = await toEnd(env, { settings: { bowlRings: 'once' }, routes: routes });
  try {
    var n0 = (await bowl(r.t)).chimes.length, s0 = await snap(r.t);
    await at(r.t, r.t0, GAP + 100); await at(r.t, r.t0, 2 * GAP + 100); await at(r.t, r.t0, 60000);
    out.once = { done: r.done, first: r.first, rings: s0.rings, more: (await bowl(r.t)).chimes.length - n0 };
  } finally { await r.t.close(); }
  // Three times
  r = await toEnd(env, { settings: { bowlRings: 'three' }, routes: routes });
  try {
    var t = r.t, b0 = (await bowl(t)).chimes.length, s1 = await snap(r.t), times = [];
    await at(t, r.t0, GAP - 600); var before1 = (await bowl(t)).chimes.length - b0;
    await at(t, r.t0, GAP + 40); await sleep(100);
    await at(t, r.t0, 2 * GAP - 600); var before2 = (await bowl(t)).chimes.length - b0;
    await at(t, r.t0, 2 * GAP + 40); await sleep(100);
    await at(t, r.t0, 3 * GAP + 40); await at(t, r.t0, 60000);
    var b = await bowl(t);
    since(b.chimes, b0).forEach(function (c) { times.push(c.t - r.t0); });
    out.three = { done: r.done, first: r.first, t0: r.t0, endAt: r.end.now, rings0: s1.rings, before1: before1, before2: before2, times: times, after: (await snap(t)).rings, soft: since(b.chimes, b0).some(function (c) { return c.soft || c.delay; }) };
  } finally { await r.t.close(); }
  // Until a tap: every 8.5 s, and no later than 10 minutes after the first
  r = await toEnd(env, { settings: { bowlRings: 'tap' }, routes: routes });
  try {
    var tt = r.t, c0 = (await bowl(tt)).chimes.length, s2 = await snap(tt);
    for (var k = 1; k <= 3; k++) { await at(tt, r.t0, k * GAP + 40); await sleep(60); }
    var three = (await bowl(tt)).chimes.length - c0;
    // on to just after the 70th (the last within 10 minutes: 595 s); those in between are long past and dropped
    await at(tt, r.t0, 70 * GAP + 300); await sleep(100);
    var at70 = (await bowl(tt)).chimes.length - c0, live = (await snap(tt)).rings;
    await at(tt, r.t0, 71 * GAP + 100); await sleep(100);
    await at(tt, r.t0, MAX + 30000); await sleep(100);
    var bb = await bowl(tt);
    out.tap = { rings0: s2.rings, three: three, at70: at70, live: live, total: bb.chimes.length - c0, last: bb.chimes[bb.chimes.length - 1].t - r.t0,
                times: since(bb.chimes, c0).map(function (c) { return c.t - r.t0; }), after: (await snap(tt)).rings };
  } finally { await r.t.close(); }
  return out;
}
function ringsOk(m) {
  var o = m.once, th = m.three, tp = m.tap;
  var near = function (x, want) { return x >= want && x <= want + 400; };
  return {
    first: { ok: !!th.first && th.first.delay === 0.75 && !th.first.soft && Math.abs(th.t0 - (th.first.t + BOWL)) <= 50 && !!o.first && o.first.delay === 0.75,
             detail: 'the first bowl asked for with delay ' + (th.first && th.first.delay) + ' s at the end; the rings counted from ' + (th.t0 - (th.first ? th.first.t : 0)) + ' ms after it' },
    once: { ok: o.done && o.rings === null && o.more === 0, detail: 'Once: rings ' + JSON.stringify(o.rings) + ', ' + o.more + ' more bowls in the next minute' },
    three: { ok: th.done && th.rings0 && th.rings0.n === 2 && th.before1 === 0 && th.before2 === 1 && th.times.length === 2 && near(th.times[0], GAP) && near(th.times[1], 2 * GAP) && th.after === null && !th.soft,
             detail: 'Three times: rings at ' + th.times.join(', ') + ' ms after the first (8500, 17000 asked), none before their time (' + th.before1 + ', ' + th.before2 + '), none after; then ' + JSON.stringify(th.after) },
    tap: { ok: tp.rings0 && tp.rings0.n === 70 && tp.three === 3 && tp.at70 === 4 && tp.live === null && tp.total === 4 && near(tp.last, 70 * GAP) && tp.after === null,
           detail: 'Until a tap: ' + tp.three + ' rings in the first 26 s, then (the clock moved to 595.3 s) the 70th at ' + tp.last + ' ms, ' + tp.total + ' in all; past 10 minutes none, and then ' + JSON.stringify(tp.after) +
                   ' (times ' + tp.times.join(', ') + ')' }
  };
}

/* ---- TAP: the first tap, button or key only stops the bowl ---------------------------------- */
async function taps(env, routes) {
  var out = {};
  var ways = [
    ['glass', async function (t) { var g = await t.glass(); await t.page.touchscreen.tap(g.cx, g.cy); }],
    ['button', async function (t) { var b = await t.eval(function () { var r = document.getElementById('btn-settings').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }); await t.page.touchscreen.tap(b.x, b.y); }],
    ['key', async function (t) { await t.page.keyboard.press('f'); }]
  ];
  for (var i = 0; i < ways.length; i++) {
    var r = await toEnd(env, { settings: { bowlRings: 'tap' }, routes: routes }), t = r.t;
    try {
      await sleep(1200);                                        // (the first bowl is ringing)
      var b0 = await bowl(t), before = await snap(t);
      await ways[i][1](t);
      await sleep(500);
      var first = await snap(t), b1 = await bowl(t);
      // the bowl that rang was stopped, and no more come
      await at(t, r.t0, 3 * GAP);
      var quiet = (await bowl(t)).chimes.length - b1.chimes.length, still = await snap(t);
      await ways[i][1](t);
      await sleep(900);
      var second = await snap(t);
      out[ways[i][0]] = { due: !!before.rings, stops: b1.stops - b0.stops, first: first, quiet: quiet, still: still, second: second, errors: t.errors.slice() };
    } finally { await t.close(); }
  }
  return out;
}
function tapsOk(m) {
  var used = function (x) { return x.due && x.stops === 1 && x.first.rings === null && x.first.state === 'done' && !x.first.flip && !x.first.sheet && x.quiet === 0 && x.still.state === 'done' && !x.still.flip && !x.still.sheet; };
  var g = m.glass, b = m.button, k = m.key;
  var d = function (x) { return 'stopped ' + x.stops + ', then rings ' + JSON.stringify(x.first.rings) + ', ' + x.first.state + (x.first.flip ? ' TURNING' : '') + (x.first.sheet ? ' TUNE OPEN' : '') + ', ' + x.quiet + ' bowls after'; };
  return {
    glass: { ok: used(g) && (g.second.flip || g.second.state === 'running'), detail: 'the glass: ' + d(g) + '; the next tap: ' + (g.second.flip ? 'the glass turns' : g.second.state) },
    button: { ok: used(b) && b.second.sheet, detail: 'the Tune button: ' + d(b) + '; the next tap: ' + (b.second.sheet ? 'Tune opens' : 'NOTHING') },
    key: { ok: used(k) && k.second.flip, detail: 'the F key: ' + d(k) + '; the next: ' + (k.second.flip ? 'the glass turns' : 'NOTHING') },
    errors: { ok: g.errors.length + b.errors.length + k.errors.length === 0, detail: g.errors.concat(b.errors, k.errors).slice(0, 3).join(' | ') }
  };
}

/* ---- TWICE: the first tap is used up, a second one 0.25 s later is not ---------------------- */
async function twice(env, routes) {
  var out = {};
  var ways = [
    ['finger', function (t, p) { return t.page.touchscreen.tap(p.x, p.y); }],
    ['mouse', function (t, p) { return t.page.mouse.click(p.x, p.y); }]
  ];
  for (var i = 0; i < ways.length; i++) {
    var r = await toEnd(env, { settings: { bowlRings: 'tap' }, routes: routes }), t = r.t;
    try {
      await sleep(1200);                                        // (the first bowl is ringing)
      var p = await t.eval(function () { var b = document.getElementById('btn-play').getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; });
      var before = await snap(t);
      await ways[i][1](t, p);
      await sleep(250);
      var first = await snap(t);
      await ways[i][1](t, p);
      await sleep(900);
      out[ways[i][0]] = { due: !!before.rings, first: first, second: await snap(t), errors: t.errors.slice() };
    } finally { await t.close(); }
  }
  return out;
}
function twiceOk(m) {
  var one = function (x) {
    return { ok: x.due && x.first.rings === null && x.first.state === 'done' && !x.first.flip && (x.second.flip || x.second.state === 'running') && !x.errors.length,
             detail: 'the first tap on Start: rings ' + JSON.stringify(x.first.rings) + ', ' + x.first.state + (x.first.flip ? ' TURNING' : '') +
                     '; the second, 0.25 s later: ' + (x.second.flip ? 'the glass turns' : x.second.state === 'running' ? 'the glass runs' : 'NOTHING (' + x.second.state + ')') + (x.errors.length ? '; ' + x.errors.slice(0, 2).join(' | ') : '') };
  };
  return { finger: one(m.finger), mouse: one(m.mouse) };
}

/* ---- TWO: two fingers landing together while the bowl is due are one gesture, used up ------- */
async function two(env, routes) {
  var out = {};
  for (var rings of ['tap', 'once']) for (var where of ['top', 'middle']) {
    var r = await toEnd(env, { settings: { bowlRings: rings }, routes: routes }), t = r.t;
    try {
      await sleep(1200);
      var g = await t.glass(), y = where === 'top' ? g.top + g.h * 0.2 : g.cy;
      var before = await snap(t);
      await t.touch.fingers('touchStart', [[g.cx - g.w * 0.12, y], [g.cx + g.w * 0.12, y + 6]]);
      await sleep(60);
      await t.touch.up();
      await sleep(900);
      out[rings + '-' + where] = { due: !!before.rings, after: await snap(t), errors: t.errors.slice() };
    } finally { await t.close(); }
  }
  return out;
}
function twoOk(m) {
  var one = function (x, due) {
    return { ok: x.due === due && x.after.rings === null && x.after.state === 'done' && !x.after.flip && !x.errors.length,
             detail: (due ? 'Until a tap, the bowl due' : 'Once, nothing due') + ': after two fingers together, rings ' + JSON.stringify(x.after.rings) + ', ' + x.after.state +
                     (x.after.flip ? ', the glass TURNING' : ', not turned') + (x.errors.length ? '; ' + x.errors.slice(0, 2).join(' | ') : '') };
  };
  return { top: one(m['tap-top'], true), middle: one(m['tap-middle'], true), onceTop: one(m['once-top'], false), onceMiddle: one(m['once-middle'], false) };
}

/* ---- QUIET: rings that cannot be heard are not rung, and take no tap ------------------------ */
async function quiet(env, routes) {
  var out = {};
  var silent = [['muted', { muted: true }], ['sound0', { volume: 0 }], ['bowl0', { bowlLevel: 0 }]];
  for (var i = 0; i < silent.length; i++) {
    var r = await toEnd(env, { settings: Object.assign({ bowlRings: 'tap' }, silent[i][1]), routes: routes }), t = r.t;
    try {
      await sleep(600);
      var end = await snap(t), g = await t.glass();
      await t.page.touchscreen.tap(g.cx, g.cy);
      await sleep(700);
      out[silent[i][0]] = { done: r.done, rings: end.rings, after: await snap(t), errors: t.errors.slice() };
    } finally { await t.close(); }
  }
  // turned inaudible while the rings are due (a slider still held from before the end, the Mute button): they stop
  var ways = [
    ['toMute', function () { document.getElementById('btn-mute').click(); }],
    ['toSound0', function () { var v = document.getElementById('volume'); v.value = 0; v.dispatchEvent(new Event('input', { bubbles: true })); }],
    ['toBowl0', function () { var v = document.getElementById('bowl-level'); v.value = 0; v.dispatchEvent(new Event('input', { bubbles: true })); }]
  ];
  for (var j = 0; j < ways.length; j++) {
    var q = await toEnd(env, { settings: { bowlRings: 'tap' }, routes: routes }), u = q.t;
    try {
      await sleep(600);
      var due = await snap(u);
      await u.eval(ways[j][1]);
      await sleep(300);
      out[ways[j][0]] = { due: due.rings, after: await snap(u), errors: u.errors.slice() };
    } finally { await u.close(); }
  }
  return out;
}
function quietOk(m) {
  var arm = function (x, what) {
    return { ok: x.done && x.rings === null && (x.after.flip || x.after.state === 'running') && !x.errors.length,
             detail: what + ', Until a tap, the glass run out: rings ' + JSON.stringify(x.rings) + '; the first tap on the glass: ' + (x.after.flip ? 'it turns' : x.after.state === 'running' ? 'it runs' : 'NOTHING (' + x.after.state + ')') + (x.errors.length ? '; ' + x.errors.join(' | ') : '') };
  };
  var stop = function (x, what) {
    return { ok: !!x.due && x.after.rings === null && !x.errors.length, detail: what + ' while the rings are due: rings ' + JSON.stringify(x.due) + ' -> ' + JSON.stringify(x.after.rings) + (x.errors.length ? '; ' + x.errors.join(' | ') : '') };
  };
  return { muted: arm(m.muted, 'muted'), sound0: arm(m.sound0, 'Volume at 0'), bowl0: arm(m.bowl0, 'Bowl at 0'),
           toMute: stop(m.toMute, 'muted'), toSound0: stop(m.toSound0, 'Volume brought to 0'), toBowl0: stop(m.toBowl0, 'Bowl brought to 0') };
}

/* ---- AWAY: hidden, nothing rings; back, nothing late --------------------------------------- */
async function away(env, routes) {
  var out = {};
  var r = await toEnd(env, { settings: { bowlRings: 'tap' }, routes: routes }), t = r.t;
  try {
    var c0 = (await bowl(t)).chimes.length;
    await t.eval(function () { window.__hide(true); });
    for (var sec = 1; sec <= 30; sec++) { await at(t, r.t0, sec * 1000 + 200); }   // 8.5, 17 and 25.5 s pass while hidden, a second at a time
    var hidden = (await bowl(t)).chimes.length - c0;
    await t.eval(function () { window.__hide(false); });
    await sleep(600);
    var back = (await bowl(t)).chimes.length - c0, rs = (await snap(t)).rings;
    await at(t, r.t0, 4 * GAP + 60); await sleep(100);             // the next, on its time
    var b = await bowl(t);
    out.short = { hidden: hidden, back: back, rings: rs, next: b.chimes.length - c0, nextAt: b.chimes[b.chimes.length - 1].t - r.t0 };
    // away for longer than the 10 minutes
    await t.eval(function () { window.__hide(true); });
    await at(t, r.t0, MAX + 60000); await sleep(300);
    await t.eval(function () { window.__hide(false); });
    await sleep(600);
    out.long = { more: (await bowl(t)).chimes.length - b.chimes.length, rings: (await snap(t)).rings };
    out.errors = t.errors.slice();
  } finally { await t.close(); }
  return out;
}
function awayOk(m) {
  var s = m.short, l = m.long;
  return {
    hidden: { ok: s.hidden === 0, detail: s.hidden + ' bowls rung while hidden (three rings came due)' },
    late: { ok: s.back === 0 && s.rings && s.rings.k === 4 && s.next === 1 && s.nextAt >= 4 * GAP && s.nextAt <= 4 * GAP + 400,
            detail: 'back on screen: ' + s.back + ' late bowls, the next ring ' + (s.rings && s.rings.k) + ', rung at ' + s.nextAt + ' ms (' + 4 * GAP + ' asked)' },
    long: { ok: l.more === 0 && l.rings === null && m.errors.length === 0, detail: 'back after 11 minutes: ' + l.more + ' bowls, rings ' + JSON.stringify(l.rings) + (m.errors.length ? '; ' + m.errors.join(' | ') : '') }
  };
}

/* ---- ROUNDS: between phases once, softly, and never held ------------------------------------ */
async function rounds(env, routes) {
  var st = {}; st[KEY] = { durationMs: 10000, restMs: 10000, rounds: 2, bowlRings: 'three', chime: true };
  var t = await env.open({ storage: st, init: soundInit, routes: routes || [] }), m = { gaps: [], ringsInPhases: [] };
  try {
    await sleep(700);
    await watch(t);
    await t.eval(function () { window.Hourglass.audio.unlock(); window.Hourglass.start(); });
    var lastGap = 0, gapSeen = 0, end = Date.now() + 90000;
    while (Date.now() < end) {
      var s = await snap(t);
      if (s.state === 'done') break;
      if (s.rings) m.ringsInPhases.push(s.phase);
      if (s.gap && !lastGap) gapSeen = Date.now();
      if (!s.gap && lastGap) m.gaps.push(Date.now() - gapSeen);     // how long a turn between phases held the next one (real ms)
      lastGap = s.gap;
      if (s.state === 'running' && !s.gap && s.rem > 1400) await jump(t, 1000);
      await sleep(40);
    }
    await sleep(300);
    var b = await bowl(t), fin = await snap(t);
    m.chimes = b.chimes; m.final = fin;
    var n = b.chimes.length;
    if (fin.rings) { await at(t, fin.rings.t0, GAP + 60); await sleep(100); await at(t, fin.rings.t0, 2 * GAP + 60); await sleep(100); }
    m.after = (await bowl(t)).chimes.slice(n).map(function (c) { return { t: c.t - fin.rings.t0, soft: c.soft }; });
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
function roundsOk(m) {
  var soft = m.chimes.filter(function (c) { return c.soft; }), hard = m.chimes.filter(function (c) { return !c.soft; });
  return {
    // (from 1.25.0 a work's rest begins at once, standing: the one turn of two rounds is after the first rest; until then three)
    between: { ok: soft.length === 3 && m.ringsInPhases.length === 0 && m.gaps.length === 1 && m.gaps.every(function (g) { return g <= 1200 + 2600 + 1500; }),
               detail: soft.length + ' soft bowls between the four phases (3 asked), the rings never due in a phase (' + m.ringsInPhases.length + ' frames where they were); ' + m.gaps.length + ' turns (1 asked: after the first rest), each held the next phase ' + m.gaps.join(', ') + ' ms (the turn itself 3800)' },
    last: { ok: m.final.state === 'done' && hard.length === 1 && !!m.final.rings && m.final.rings.n === 2 && m.after.length === 2 && m.after.every(function (c) { return !c.soft; }) && m.errors.length === 0,
            detail: 'the last end: ' + hard.length + ' bowl, rings ' + JSON.stringify(m.final.rings) + ', then ' + JSON.stringify(m.after) + (m.errors.length ? '; ' + m.errors.join(' | ') : '') }
  };
}

/* ---- AWAKE: the rings keep the screen on, whatever a save of 1.27.0 says of its switch --------- */
async function awake(env, routes) {
  var out = {};
  for (var on = 1; on >= 0; on--) {
    var r = await toEnd(env, { settings: { bowlRings: 'three', keepAwake: !!on }, routes: routes }), t = r.t, ran = (await snap(t)).wake;
    try {
      await at(t, r.t0, 13000);                                   // past the 12 s an end has always kept the screen on
      await t.eval(function () { window.__hide(false); });        // (anything that asks again whether to keep it: here a visibilitychange)
      await sleep(300);
      var mid = await snap(t);
      await at(t, r.t0, 2 * GAP + 60); await sleep(400);          // the last ring
      var after = await snap(t);
      out[on ? 'on' : 'off'] = { ran: ran.requests, mid: mid.wake, rings: mid.rings, after: after.wake, ringsAfter: after.rings };
    } finally { await t.close(); }
  }
  return out;
}
function awakeOk(m) {
  function one(r, saved) {
    return { ok: r.ran > 0 && !!r.rings && r.mid.held === 1 && r.ringsAfter === null && r.after.held === 0,
             detail: 'saved ' + saved + ': asked for ' + r.ran + ' times by the end; 13 s after it, with rings to come, the lock held ' + r.mid.held + '; after the last ring held ' + r.after.held };
  }
  return { on: one(m.on, 'as it comes'), off: one(m.off, 'with 1.27.0\'s switch off') };
}

var AWAKE_SAY = 'This device lets the screen go dark while the sand runs';
/** One page for a wake lock of a kind (soundInit's arg.wake; undefined: given), a 10 minute glass, and what its case asks of it. */
async function refused(env, routes, parts) {
  var out = {}, all = ['refused', 'given', 'hidden', 'touch', 'none'];
  parts = parts || all;
  for (var i = 0; i < all.length; i++) {
    var p = all[i], st = {};
    if (parts.indexOf(p) < 0) continue;
    st[KEY] = { durationMs: 600000 };
    var t = await env.open({ storage: st, init: soundInit, initArg: { wake: p === 'given' ? undefined : p === 'hidden' ? 'none' : p, notes: AWAKE_SAY }, routes: routes || [] }), m = out[p] = { seen: [] };
    var now = function () {
      return t.eval(function (k) { var s = JSON.parse(localStorage.getItem(k)); return { said: window.__said, kept: s.hintAwake, state: window.Hourglass.timer.state, wake: window.Hourglass.wakeState(), held: window.__wake.held }; }, KEY);
    };
    var tap = async function (what) {
      if (what === 'glass') { var g = await t.glass(); await t.page.touchscreen.tap(g.cx, g.cy); } else await t.page.touchscreen.tap(12, 420);   // (the desk beside the glass)
      await sleep(700); m.seen.push(await now());
    };
    try {
      await sleep(1200);
      if (p === 'refused' || p === 'given') {
        await tap('glass'); await tap('glass');                         // a Start, and a pause
        await sleep(4200);                                              // (the note has gone)
        await tap('glass');                                             // a resume
        await t.reload(); await sleep(1500);
        m.seen.push(await now());                                       // found running
        await tap('glass'); await tap('glass');                         // paused, and resumed
      } else if (p === 'hidden') {
        await t.eval(function () { window.__hide(true); window.Hourglass.start(); });
        await sleep(400);
        await t.eval(function () { window.__hide(false); });
        await sleep(400); m.seen.push(await now());
      } else {
        await t.eval(function () { window.Hourglass.start(); });        // (by the test, in no touch)
        await sleep(300);
        // the settings as they were: what this Start may have said is not this launch's
        await t.eval(function (k) { var s = JSON.parse(localStorage.getItem(k)); s.hintAwake = false; localStorage.setItem(k, JSON.stringify(s)); }, KEY);
        await t.reload(); await sleep(2000);
        m.seen.push(await now());                                       // found running
        if (p === 'touch') await tap('desk');
        else { await tap('glass'); await tap('glass'); }                // paused, and resumed
      }
      m.errors = t.errors.slice();
    } finally { await t.close(); }
  }
  return out;
}
function refusedOk(m) {
  function said(r) { return r.seen.map(function (x) { return x.said; }).join(); }
  function tell(r) { return r.seen.map(function (x) { return x.state + ' (' + x.wake + ', held ' + x.held + '): said ' + x.said + ', kept ' + x.kept; }).join('; ') + ' ' + r.errors.join(' | '); }
  function calm(r) { return r.errors.length === 0; }
  var out = {}, a = m.refused, b = m.given, h = m.hidden, t = m.touch, n = m.none;
  // (the first page's three taps, then the next launch: found running, a pause, a resume)
  if (a) out.refused = { ok: said(a) === '1,1,1,0,0,0' && a.seen.every(function (x) { return x.kept === true; }) && a.seen[0].state === 'running' && a.seen[2].state === 'running' && a.seen[3].state === 'running' && a.seen[5].state === 'running' && calm(a), detail: tell(a) };
  if (b) out.given = { ok: said(b) === '0,0,0,0,0,0' && b.seen.every(function (x) { return x.kept === false; }) && b.seen[0].held === 1 && b.seen[5].held === 1 && calm(b), detail: tell(b) };
  if (h) out.hidden = { ok: said(h) === '0' && h.seen[0].kept === false && h.seen[0].state === 'running' && calm(h), detail: tell(h) };
  if (t) out.touch = { ok: said(t) === '0,0' && t.seen[0].state === 'running' && t.seen[0].wake === 'failed' && t.seen[1].state === 'running' && t.seen[1].held === 1 && t.seen[1].kept === false && calm(t), detail: tell(t) };
  if (n) out.none = { ok: said(n) === '0,0,1' && n.seen[0].state === 'running' && n.seen[0].kept === false && n.seen[2].state === 'running' && n.seen[2].kept === true && calm(n), detail: tell(n) };
  return out;
}

/* ---- BACK: the clock set back an hour after the end ------------------------------------------- */
async function back(env, routes) {
  var out = {};
  var cases = [['tap', 'tap'], ['once', 'once']];
  for (var i = 0; i < cases.length; i++) {
    var r = await toEnd(env, { settings: { bowlRings: cases[i][1] }, routes: routes }), t = r.t;
    try {
      await sleep(600);
      var before = await snap(t);
      await jump(t, -3600000);
      await t.eval(function () { window.__hide(false); });        // (anything that asks again whether to keep the screen on)
      await sleep(400);
      var after = await snap(t), g = await t.glass();
      await t.page.touchscreen.tap(g.cx, g.cy);
      await sleep(700);
      out[cases[i][0]] = { before: before, after: after, tapped: await snap(t), errors: t.errors.slice() };
    } finally { await t.close(); }
  }
  return out;
}
function backOk(m) {
  var a = m.tap, o = m.once;
  return {
    rings: { ok: !!a.before.rings && a.before.wake.held === 1 && a.after.rings === null && a.after.wake.held === 0 && (a.tapped.flip || a.tapped.state === 'running') && !a.errors.length,
             detail: 'Until a tap, the clock set back an hour: rings ' + JSON.stringify(a.before.rings) + ' -> ' + JSON.stringify(a.after.rings) + ', the screen lock held ' + a.before.wake.held + ' -> ' + a.after.wake.held +
                     '; the next tap on the glass: ' + (a.tapped.flip ? 'it turns' : a.tapped.state) },
    once: { ok: o.before.rings === null && o.before.wake.held === 1 && o.after.wake.held === 0 && !o.errors.length,
            detail: 'Once, the clock set back an hour within the 12 s after the end: the screen lock held ' + o.before.wake.held + ' -> ' + o.after.wake.held }
  };
}

/* ---- ASLEEP: the glass ran out while the phone slept --------------------------------------- */
async function asleep(env, routes) {
  var out = {};
  var cases = [['three', 'three', 8000], ['long', 'tap', 660000]];
  for (var i = 0; i < cases.length; i++) {
    var st = {}; st[KEY] = { durationMs: 10000, chime: true, bowlRings: cases[i][1] };
    var t = await env.open({ storage: st, init: soundInit, routes: routes || [] });
    try {
      await sleep(700);
      await watch(t);
      await t.eval(function () { window.Hourglass.audio.unlock(); window.Hourglass.start(); });
      await sleep(300);
      var rem = await t.eval(function () { return window.Hourglass.timer.rem; });
      await jump(t, rem + cases[i][2]);                           // asleep: the clock moves past the end in one step, no frame between
      for (var k = 0; k < 80; k++) { await sleep(60); await jump(t, 250); }   // awake: 20 s on the app's clock, a quarter second at a time
      await sleep(300);
      var b = await bowl(t), sn = await snap(t);
      out[cases[i][0]] = { state: sn.state, rings: sn.rings, bowls: b.chimes.map(function (c) { return c.t + c.delay * 1000; }), errors: t.errors.slice() };
    } finally { await t.close(); }
  }
  return out;
}
function asleepOk(m) {
  var th = m.three, lg = m.long, after = [];
  for (var i = 1; i < th.bowls.length; i++) after.push(th.bowls[i] - th.bowls[0]);   // (the test's clock moves a quarter second at a time)
  return {
    three: { ok: th.state === 'done' && th.bowls.length === 3 && after.every(function (g, k) { return g >= (k + 1) * GAP && g <= (k + 1) * GAP + 400; }) && !th.errors.length,
             detail: 'Three times, the end found 8 s late: ' + th.bowls.length + ' bowls, the rings ' + after.join(' and ') + ' ms after the first (' + GAP + ' and ' + 2 * GAP + ' asked)' },
    long: { ok: lg.state === 'done' && lg.bowls.length === 1 && lg.rings === null && !lg.errors.length,
            detail: 'Until a tap, the end found 11 minutes late: ' + lg.bowls.length + ' bowl (the end\'s, late), then rings ' + JSON.stringify(lg.rings) }
  };
}

/* ---- FADE --------------------------------------------------------------------------------- */
// The switch gives the last 5 minutes; 1 and 10 minutes were chosen before 1.28.0 and go on. One page a saved
// length: the share at given times left on a 30-minute glass, and on one shorter than twice the length; what Tune
// shows of it, and after the switch off and on. `parts`: 'saved', 'run', 'off', 'seq' (all, or for a control some).
var FADE_AT = [[2, 1], [1, 1], [0.5, Math.pow(0.5, 1.5)], [0.25, 0.125], [0.01, Math.pow(0.01, 1.5)]];
var FADE_LENGTHS = [[60000, 60000], [300000, 240000], [600000, 900000]];      // (the length saved, and the short glass)
var FADE_NOTES = { 60000: 'Over the last minute at most, so the glass ends in quiet', 300000: 'Over the last 5 minutes at most, so the glass ends in quiet', 600000: 'Over the last 10 minutes at most, so the glass ends in quiet' };
async function fade(env, routes, parts) {
  var m = { errors: [] }, st, t, wants = function (k) { return !parts || parts.indexOf(k) >= 0; };
  async function tuneSays(t) {
    return t.eval(function (k) {
      return { on: document.getElementById('opt-ambfade').checked, note: document.getElementById('ambfade-note').textContent, saved: JSON.parse(localStorage.getItem(k)).ambFade };
    }, KEY);
  }
  if (wants('saved')) {
    m.table = []; m.short = []; m.kept = [];
    for (var L of FADE_LENGTHS) {
      st = {}; st[KEY] = { ambience: 'brook', ambFade: L[0], durationMs: 1800000 };
      t = await env.open({ storage: st, routes: routes || [] });
      try {
        await sleep(700);
        var r = await t.eval(function (a) {
          var Hg = window.Hourglass, T = Hg.timer, was = [T.state, T.rem, T.durationMs], L = a.L[0], out = { table: [], short: [] };
          T.state = 'running';
          a.at.forEach(function (p) { T.rem = p[0] * L; out.table.push({ L: L, x: p[0], got: Hg.debug.ambFadeShare(), want: p[1] }); });
          T.state = 'done'; T.rem = 0; out.table.push({ L: L, x: 'ended', got: Hg.debug.ambFadeShare(), want: 0 });
          // a glass shorter than twice the length: the fade takes its last half
          T.durationMs = a.L[1]; T.state = 'running';
          var half = Math.min(L, a.L[1] / 2);
          [[a.L[1], 1], [half * 1.01, 1], [half / 2, Math.pow(0.5, 1.5)], [half / 4, 0.125]].forEach(function (p) { T.rem = p[0]; out.short.push({ len: a.L[1], L: L, rem: p[0], got: Hg.debug.ambFadeShare(), want: p[1] }); });
          T.state = was[0]; T.rem = was[1]; T.durationMs = was[2];
          return out;
        }, { at: FADE_AT, L: L });
        m.table = m.table.concat(r.table); m.short = m.short.concat(r.short);
        var k = { L: L[0], up: await tuneSays(t) };
        await tune.tap(t, '#opt-ambfade'); await sleep(150);
        k.off = await tuneSays(t);
        await tune.tap(t, '#opt-ambfade'); await sleep(150);
        k.on = await tuneSays(t);
        m.kept.push(k);
        m.errors = m.errors.concat(t.errors);
      } finally { await t.close(); }
    }
  }
  if (wants('run')) {
  st = {}; st[KEY] = { ambience: 'brook', ambFade: 600000, durationMs: 1800000 };
  t = await env.open({ storage: st, init: soundInit, routes: routes || [] });
  try {
    await sleep(700);
    await watch(t);
    // a running glass in its last stretch: paused it holds; turned over it comes back up, and the engine glides there
    await t.eval(function () { window.Hourglass.audio.unlock(); window.Hourglass.start(); });
    await sleep(300);
    await t.eval(function () { var T = window.Hourglass.timer; window.__jump(T.rem - 120000); });   // 2 minutes left of the last 10
    await sleep(800);
    var pz = await t.eval(function () { window.Hourglass.pause(); var Hg = window.Hourglass; return { share: Hg.debug.ambFadeShare(), rem: Hg.timer.rem }; });
    await sleep(1200);
    m.paused = { at: pz, later: await t.eval(function () { var Hg = window.Hourglass; return { share: Hg.debug.ambFadeShare(), rem: Hg.timer.rem, state: Hg.timer.state }; }) };
    await t.eval(function () { window.Hourglass.start(); });
    await sleep(800);
    /** The engine's gain over the frames since n0: its lowest, its highest, and its largest change from one frame to the next, per 1/60 s. */
    async function glide(n0) {
      var f = (await bowl(t)).fades.slice(n0).filter(function (x) { return x.gain != null; }), step = 0, lo = 1, hi = 0;
      for (var i = 1; i < f.length; i++) step = Math.max(step, Math.abs(f[i].gain - f[i - 1].gain) * (1000 / 60) / Math.max(1000 / 60, f[i].t - f[i - 1].t));
      f.forEach(function (x) { lo = Math.min(lo, x.gain); hi = Math.max(hi, x.gain); });
      return { frames: f.length, step: step, lo: lo, hi: hi, share0: f.length ? f[0].share : null, share1: f.length ? f[f.length - 1].share : null };
    }
    // sand added (the Sand button held 1.5 s pours more): the share rises with the time left, gliding
    var n1 = (await bowl(t)).fades.length;
    await t.eval(function () { document.getElementById('btn-sand').focus(); });
    await t.page.keyboard.down(' ');
    await sleep(1500);
    await t.page.keyboard.up(' ');
    await sleep(1500);
    m.added = await glide(n1);
    m.added.rem = (await snap(t)).rem;
    var n0 = (await bowl(t)).fades.length;
    await t.eval(function () { window.Hourglass.flipNow(false); });
    await sleep(4500);
    m.turned = await glide(n0);
    m.turned.rem = (await snap(t)).rem;
    m.errors = m.errors.concat(t.errors);
  } finally { await t.close(); }
  }
  // the switch off: the share is 1 to the end and after it, as before
  if (wants('off')) {
  st = {}; st[KEY] = { ambience: 'brook', ambFade: 0, durationMs: 10000, bowlRings: 'once' };
  var r = await toEnd(env, { settings: st[KEY], routes: routes });
  try {
    await sleep(2500);
    var all = (await bowl(r.t)).fades;
    m.off = { n: all.length, shares: all.filter(function (x) { return x.share !== 1; }).length, gains: all.filter(function (x) { return x.gain != null && x.gain !== 1; }).length, done: r.done,
              ended: all.filter(function (x) { return x.state === 'done'; }).length };
  } finally { await r.t.close(); }
  }
  // a sequence: only its last phase fades
  if (wants('seq')) {
  st = {}; st[KEY] = { ambience: 'brook', ambFade: 600000, durationMs: 1200000, restMs: 600000, rounds: 2 };
  var q = await env.open({ storage: st, init: soundInit, routes: routes || [] });
  try {
    await sleep(700);
    m.seq = await q.eval(function () {
      var Hg = window.Hourglass, T = Hg.timer, S = Hg.seq, out = [];
      T.state = 'running';
      [0, 1, 2, 3].forEach(function (ph) { S.phase = ph; T.rem = ph & 1 ? 100000 : 100000; out.push({ phase: ph, rem: T.rem, got: Hg.debug.ambFadeShare() }); });
      S.phase = 3; T.rem = 150000; out.push({ phase: 3, rem: T.rem, got: Hg.debug.ambFadeShare(), want: Math.pow(0.5, 1.5) });   // (the last phase, 10 min: its last 5)
      S.phase = 0; T.state = 'idle'; T.rem = T.durationMs;
      return out;
    });
  } finally { await q.close(); }
  }
  return m;
}
/** The verdict on what was measured (a control may measure a part alone). */
function fadeOk(m) {
  var close = function (a, b) { return Math.abs(a - b) <= 1e-9; }, ok = {};
  if (m.table) {
    var bad = m.table.filter(function (r) { return !close(r.got, r.want); }), sbad = m.short.filter(function (r) { return !close(r.got, r.want); });
    ok.table = { ok: bad.length === 0 && m.table.length === 18, detail: m.table.length + ' shares, ' + (bad.length ? 'wrong: ' + JSON.stringify(bad.slice(0, 3)) : 'each (left / stretch)^1.5 inside the stretch, 1 before it, 0 once ended') };
    ok.short = { ok: sbad.length === 0 && m.short.length === 12, detail: sbad.length ? 'wrong: ' + JSON.stringify(sbad.slice(0, 3)) : 'a 4-minute glass with 5 minutes fades over its last 2 minutes, a 1-minute one with 1 over its last 30 s, a 15-minute one with 10 over its last 7.5' };
    ok.kept = { ok: m.kept.length === 3 && m.kept.every(function (k) { return k.up.on === true && k.up.saved === k.L && k.off.on === false && k.off.saved === 0 && k.on.on === true && k.on.saved === 300000; }),
                detail: m.kept.map(function (k) { return k.L / 60000 + ' min: ' + [k.up, k.off, k.on].map(function (x) { return (x.on ? 'on ' : 'off ') + x.saved; }).join(', '); }).join('; ') };
    ok.note = { ok: m.kept.length === 3 && m.kept.every(function (k) { return k.up.note === FADE_NOTES[k.L] && k.off.note === FADE_NOTES[300000] && k.on.note === FADE_NOTES[300000]; }),
                detail: m.kept.map(function (k) { return k.L / 60000 + ' min: ' + [k.up, k.off, k.on].map(function (x) { return JSON.stringify(x.note); }).join(', '); }).join('; ') };
  }
  if (m.paused) {
    var p = m.paused, tu = m.turned;
    ok.paused = { ok: p.later.state === 'paused' && p.at.share < 1 && p.at.share > 0 && p.later.share === p.at.share && p.later.rem === p.at.rem,
              detail: 'paused at ' + Math.round(p.at.rem) + ' ms left: share ' + p.at.share.toFixed(3) + ', 1.2 s later ' + p.later.share.toFixed(3) };
    ok.turned = { ok: tu.frames > 30 && tu.share0 < 0.6 && tu.share1 === 1 && tu.lo < 0.6 && tu.hi > 0.97 && tu.step <= 0.06,
              detail: 'turned over with ' + Math.round(tu.rem) + ' ms then left: the share ' + (tu.share0 == null ? '?' : tu.share0.toFixed(3)) + ' → ' + tu.share1 + '; the engine\'s gain ' + tu.lo.toFixed(3) + ' → ' + tu.hi.toFixed(3) +
                      ' over ' + tu.frames + ' frames, at most ' + tu.step.toFixed(3) + ' from one 1/60 s to the next (a glide; 0.06 allowed)' };
    ok.added = { ok: m.added.frames > 30 && m.added.share1 > m.added.share0 + 0.02 && m.added.share1 < 1 && m.added.step <= 0.06,
             detail: 'sand added in the last stretch: the share ' + (m.added.share0 == null ? '?' : m.added.share0.toFixed(3)) + ' → ' + (m.added.share1 == null ? '?' : m.added.share1.toFixed(3)) +
                     ' (' + Math.round(m.added.rem) + ' ms then left); the engine\'s gain at most ' + m.added.step.toFixed(3) + ' from one 1/60 s to the next' };
  }
  if (m.off) ok.off = { ok: m.off.done && m.off.n > 100 && m.off.shares === 0 && m.off.gains === 0 && m.off.ended > 20, detail: 'switch off: ' + m.off.n + ' frames, ' + m.off.ended + ' after the end; ' + m.off.shares + ' shares and ' + m.off.gains + ' gains other than 1' };
  if (m.seq) ok.seq = { ok: m.seq.slice(0, 3).every(function (r) { return r.got === 1; }) && m.seq[3].got < 1 && close(m.seq[4].got, m.seq[4].want),
                        detail: m.seq.map(function (r) { return 'phase ' + r.phase + ' ' + r.rem / 1000 + ' s left: ' + r.got.toFixed(3); }).join('; ') };
  ok.errors = { ok: m.errors.length === 0, detail: m.errors.slice(0, 2).join(' | ') };
  return ok;
}

/* ---- REST: the row "During a rest" ------------------------------------------------------------ */
// There only for a glass with a rest: none on a plain one; with 25/5 saved, there from the launch; a quick duration
// tapped, gone, with Birds still saved; 25/5 set again, there with Birds chosen.
async function restRow(env, routes, only) {
  var m = { errors: [] }, wants = function (k) { return !only || only.indexOf(k) >= 0; };
  async function look(t) {
    await tune.show(t, '#opt-spatial');                  // (its neighbour: the tab open)
    return t.eval(function (k) {
      var r = document.getElementById('rest-sound-rows'), on = document.querySelector('#rest-sound [aria-checked="true"]');
      return { shown: r.getClientRects().length > 0, name: document.getElementById('rest-sound-name').textContent, on: on && on.dataset.restSound, saved: JSON.parse(localStorage.getItem(k) || '{}').restSound, rest: window.Hourglass.seq.rest };
    }, KEY);
  }
  var st, t;
  if (wants('plain')) {
    st = {}; st[KEY] = { restSound: 'birds' };
    t = await env.open({ storage: st, routes: routes || [] });
    try { await sleep(600); m.plain = await look(t); m.errors = m.errors.concat(t.errors); } finally { await t.close(); }
  }
  if (wants('rest')) {
    st = {}; st[KEY] = { restSound: 'birds', durationMs: 1500000, restMs: 300000, rounds: 4 };
    t = await env.open({ storage: st, routes: routes || [] });
    try {
      await sleep(600);
      m.launch = await look(t);
      await tune.close(t); await sleep(500);
      await t.page.tap('#durations [data-quick="1"]'); await sleep(400);
      m.quick = await look(t);
      await t.eval(function () { window.Hourglass.setDuration(1500000, 300000, 4); }); await sleep(200);   // (as Custom's Set and the Patterns do)
      m.again = await look(t);
      m.errors = m.errors.concat(t.errors);
    } finally { await t.close(); }
  }
  return m;
}
function restRowOk(m) {
  var ok = {}, j = JSON.stringify;
  if (m.plain) ok.plain = { ok: !m.plain.shown && m.plain.rest === 0 && m.plain.saved === 'birds', detail: j(m.plain) };
  if (m.launch) {
    ok.launch = { ok: m.launch.shown && m.launch.name === 'During a rest' && m.launch.on === 'birds' && m.launch.rest === 300000, detail: j(m.launch) };
    ok.quick = { ok: !m.quick.shown && m.quick.rest === 0 && m.quick.saved === 'birds' && m.again.shown && m.again.on === 'birds' && m.again.rest === 300000, detail: j(m.quick) + ', then 25/5 again ' + j(m.again) };
  }
  ok.errors = { ok: m.errors.length === 0, detail: m.errors.slice(0, 2).join(' | ') || 'none' };
  return ok;
}

/* ---- SILENT: the audio session --------------------------------------------------------------- */
async function silent(env, routes) {
  var out = {};
  for (var c = 0; c < 4; c++) {
    var on = c === 0 || c === 3, session = c === 2 ? null : c === 3 ? 'throws' : 'stub';
    var st = {}; st[KEY] = { silentRing: on };
    var t = await env.open({ storage: st, init: soundInit, initArg: { session: session }, routes: routes || [] });
    try {
      await sleep(700);
      var r = { launch: await t.eval(function () { return window.__session ? window.__session.sets.slice() : null; }) };
      var g = await t.glass();
      await t.page.touchscreen.tap(g.cx, g.cy);                       // a first tap (on the glass): the sound is unlocked
      await sleep(300);
      r.tapped = await t.eval(function () { return window.__session ? window.__session.sets.slice() : null; });
      if (!session) {
        // no choice: no row; and the saved value is what it was after something else is saved
        await tune.show(t, '#volume');
        await t.eval(function () { var v = document.getElementById('volume'); v.value = 60; v.dispatchEvent(new Event('input', { bubbles: true })); });
        await sleep(200);
        out.none = await t.eval(function (k) {
          var o = JSON.parse(localStorage.getItem(k)), box = function (q) { return document.querySelector(q).getClientRects().length > 0; };
          return { offers: 'audioSession' in navigator, row: box('#silent-row'), above: box('label[for="opt-spatial"]'), saved: o.silentRing, volume: o.volume };
        }, KEY);
        out.none.errors = t.errors.slice();
        continue;
      }
      await tune.tap(t, '#opt-silent');
      await sleep(200);
      r.switched = await t.eval(function (k) { return { sets: window.__session ? window.__session.sets.slice() : null, saved: JSON.parse(localStorage.getItem(k)).silentRing, checked: document.getElementById('opt-silent').checked, engine: window.Hourglass.audio.silentRing }; }, KEY);
      await tune.tap(t, '#opt-silent');
      await sleep(200);
      r.back = await t.eval(function () { return { sets: window.__session ? window.__session.sets.slice() : null, note: document.getElementById('silent-note').textContent, last: (function () { var r = document.querySelectorAll('#panel-sound .row'); return r[r.length - 1].id === 'silent-row' && r[r.length - 1].getClientRects().length > 0; })() }; });
      r.errors = t.errors.slice();
      out[['on', 'off', 'none', 'throws'][c]] = r;
    } finally { await t.close(); }
  }
  return out;
}
function silentOk(m) {
  var j = function (a) { return JSON.stringify(a); };
  return {
    on: { ok: j(m.on.launch) === '[]' && j(m.on.tapped) === '["playback"]' && j(m.on.switched.sets) === '["playback","ambient"]' && m.on.switched.saved === false && m.on.switched.engine === false &&
              j(m.on.back.sets) === '["playback","ambient","playback"]' && m.on.back.note === SILENT_NOTE && m.on.back.last,
          detail: 'on (as before): at the launch ' + j(m.on.launch) + ', after the first tap ' + j(m.on.tapped) + ', switched off ' + j(m.on.switched.sets) + ' (saved ' + m.on.switched.saved + '), on again ' + j(m.on.back.sets) },
    off: { ok: j(m.off.launch) === '["ambient"]' && m.off.tapped[m.off.tapped.length - 1] === 'ambient' && m.off.tapped.indexOf('playback') < 0 && m.off.switched.sets[m.off.switched.sets.length - 1] === 'playback' && m.off.switched.saved === true &&
               m.off.back.sets[m.off.back.sets.length - 1] === 'ambient',
           detail: 'off: at the launch, before any tap, ' + j(m.off.launch) + ', after the first tap ' + j(m.off.tapped) + ', switched on ' + j(m.off.switched.sets) + ', off again ' + j(m.off.back.sets) },
    none: { ok: m.none.offers === false && m.none.row === false && m.none.above === true && m.none.saved === false && m.none.volume === 0.6 && m.none.errors.length === 0,
            detail: 'no audioSession: ' + j(m.none) },
    throws: { ok: m.throws.back.last && m.throws.switched.saved === false && m.throws.errors.length === 0,
              detail: 'a session whose type throws: the row ' + (m.throws.back.last ? 'there' : 'NOT there') + ', saved ' + m.throws.switched.saved + ', errors: ' + (m.throws.errors.join(' | ') || 'none') }
  };
}

/* ---- RESTORED: a running glass found at a launch comes in gently ---------------------------- */
/** Before the page's scripts: every begin() the sound engine is asked for, from the launch on (the engine wrapped as it is defined). */
function countBegins() {
  var A, W = window.__begins = [];
  Object.defineProperty(window, 'HourglassAudio', { configurable: true, get: function () { return A; }, set: function (v) {
    A = v;
    var begin = v.prototype.begin;
    v.prototype.begin = function (seconds, resumed) {
      W.push({ seconds: +(+seconds).toFixed(2), resumed: !!resumed, ctx: this.ctx ? this.ctx.state : 'none', state: window.Hourglass ? window.Hourglass.timer.state : 'boot' });
      return begin.apply(this, arguments);
    };
  } });
}
async function restored(env, routes) {
  var t = await env.open({ routes: routes || [], init: countBegins, storage: { 'hourglass.settings.v1': { durationMs: 120000, ambience: 'brook' } } }), m = {};
  try {
    await sleep(600);
    await t.eval(function () { window.Hourglass.start(); });
    await sleep(1500);
    await t.reload();
    await sleep(800);
    m.launch = await t.eval(function () { var H = window.Hourglass; return { state: H.timer.state, ctx: H.audio.ctx ? H.audio.ctx.state : 'none', begins: window.__begins.slice() }; });
    await t.eval(function () { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
    await t.page.keyboard.press('m'); await t.page.keyboard.press('m');   // (a key, muted and back: the sound unlocks)
    await sleep(300);
    m.heard = await t.eval(function () {
      var H = window.Hourglass, a = H.audio;
      return { state: H.timer.state, ctx: a.ctx ? a.ctx.state : 'none', rise: !!a._rise, sandIn: !!a._sandIn, muted: !!a.muted,
        start: a._rise ? a._rise.start : null, sandLen: a._sandIn ? a._sandIn.len : null, begins: window.__begins.slice() };
    });
  } finally { await t.close(); }
  return m;
}
function restoredOk(m) {
  var j = JSON.stringify, b = m.heard.begins || [];
  // (the context's first run is no return: the launch's begin, a start's, is the only one; from 1.22.1
  // a return's rise is a start's too, so the begins are counted: a first run taken for a return is a second)
  return { gentle: { ok: m.launch.state === 'running' && m.heard.state === 'running' && m.heard.ctx === 'running' && m.heard.rise && m.heard.sandIn && !m.heard.muted &&
                         m.heard.start === true && m.heard.sandLen > 1 && b.length === 1 && b[0].resumed === false && b[0].ctx === 'none',
                     detail: 'at the launch ' + j(m.launch) + '; once heard ' + j(m.heard) } };
}

/* ---- RETURN: back to a running glass, the sound comes in as at a start (1.22.1) ------------- */
/** The page's side: the sand's real level (the output's gain times the hush bed's) and the ambience's (times its bus's), and the begins asked for. */
function levelsInit(t) {
  return t.eval(function () {
    var A = window.Hourglass.audio, W = window.__ret = { begins: [], next: null, onAt: undefined }, begin = A.begin, onState = A._onState;
    A.begin = function (sec, resumed) { W.begins.push({ seconds: +(+sec).toFixed(2), resumed: !!resumed, state: window.Hourglass.timer.state }); return begin.apply(A, arguments); };
    // (the engine's own handling of its context running again, the app's onstate with it, done first;
    // the context's time as the engine sees it run again, where it sets the rise going: onAt, once lockAndBack asks)
    A._onState = function () {
      if (A.ctx.state === 'running' && W.onAt === null) W.onAt = A.ctx.currentTime;
      var r = onState.apply(A, arguments); if (A.ctx.state === 'running' && W.next) { var go = W.next; W.next = null; go(); } return r;
    };
    window.__levels = function () { var o = A.out.gain.value; return [o * A.gHushS.gain.value, o * A.ambBus.gain.value]; };
    /** [ms from now, sand, ambience] every 25 ms for `ms` (from the context's next run, once the engine has handled it, when `wait`). */
    window.__watchLevels = function (ms, wait) {
      return new Promise(function (done) {
        if (wait) W.next = go; else go();
        // (the first look a little after: a gain's value is the one the last block of sound rendered, and
        // one set as the context runs again is read only once a block has been rendered with it)
        function go() {
          var out = [], t0 = performance.now();
          function look() {
            var l = window.__levels(), t = performance.now() - t0;
            out.push([Math.round(t), l[0], l[1]]);
            if (t < ms) setTimeout(look, 25); else done(out);
          }
          setTimeout(look, 25);
        }
      });
    };
  });
}
function dB(v, ref) { return 20 * Math.log10(Math.max(v, 1e-12) / ref); }
/** The level of a watched series at `ms` (the first look at or after it). */
function atMs(list, ms, k) { var q = list.filter(function (x) { return x[0] >= ms; })[0]; return q ? q[k] : NaN; }
/**
 * The sound as it is rendered: a tap (an AudioWorklet) on the output, which keeps each block's context
 * time, its rms and whether it was rendered after the lock (a marker, set once the context has
 * stopped). Gains read on the main thread cannot see the blocks rendered as the context runs again,
 * before the engine has handled it.
 */
var TAP = "class Tap extends AudioWorkletProcessor { constructor() { super(); this.b = []; }" +
  " process(ins) { var c = ins[0] || [], s = 0, n = 0, k, i; for (k = 0; k < c.length; k++) for (i = 0; i < c[k].length; i++) { s += c[k][i] * c[k][i]; n++; }" +
  " this.b.push(currentTime, n ? Math.sqrt(s / n) : 0, ins[1] && ins[1][0] ? ins[1][0][0] : 0); if (this.b.length >= 96) { this.port.postMessage(this.b); this.b = []; } return true; } }" +
  " registerProcessor('tap', Tap);";
function tapInit(t) {
  return t.eval(function (src) {
    var A = window.Hourglass.audio, ctx = A.ctx, log = window.__tapLog = [];
    return ctx.audioWorklet.addModule(URL.createObjectURL(new Blob([src], { type: 'text/javascript' }))).then(function () {
      var n = new AudioWorkletNode(ctx, 'tap', { numberOfInputs: 2, numberOfOutputs: 1, outputChannelCount: [1] });
      n.port.onmessage = function (e) { for (var i = 0; i < e.data.length; i += 3) log.push([e.data[i], e.data[i + 1], e.data[i + 2]]); };
      A.out.connect(n, 0, 0); n.connect(ctx.destination);
      var mk = ctx.createConstantSource(); mk.offset.value = 0; mk.connect(n, 0, 1); mk.start();
      window.__mark = function () { mk.offset.setValueAtTime(1, ctx.currentTime); };
    });
  }, TAP);
}
/** The lock screen (the page hidden, the context stopped) for `away` ms, and back; `busy`: the page's first task back takes so many ms (a catch-up). */
async function lockAndBack(t, away, watchMs, busy) {
  await t.eval(function () {
    window.__hide(true);
    return window.Hourglass.audio.ctx.suspend().then(function () { if (window.__mark) window.__mark(); });   // (blocks from here on are rendered after the lock)
  });
  await sleep(away);
  var stopped = await t.eval(function () { return window.Hourglass.audio.ctx.state; });
  var watched = t.eval(function (ms) { return window.__watchLevels(ms, true); }, watchMs, { max: 40000 });
  await t.eval(function (b) {                                            // (the engine resumes its context itself)
    window.__ret.onAt = null;
    window.__hide(false);
    for (var q = performance.now(); performance.now() - q < b;) { /* busy */ }
  }, busy || 0);
  var list = await watched;
  return { stopped: stopped, list: list };
}
async function returned(env, routes) {
  var m = {}, t = await env.open({ routes: routes || [], init: soundInit, storage: { 'hourglass.settings.v1': { durationMs: 120000, ambience: 'brook' } } });
  try {
    await sleep(600);
    await t.eval(function () { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
    await t.page.keyboard.press('m'); await t.page.keyboard.press('m');   // (a key, muted and back: the sound unlocks)
    await sleep(300);
    await levelsInit(t);
    await tapInit(t);
    await t.eval(function () { window.Hourglass.start(); });
    await sleep(11000);                                                    // (the start's rise is over: the sand's 1.5 s, the ambience's 2 s of wait and 8 of rise)
    var c0 = await t.eval(function () { return window.Hourglass.audio.ctx.currentTime; });
    var pre = await t.eval(function () { return window.__watchLevels(3000, false); }, null, { max: 40000 });   // (3 s: the stream breathes, a few dB either way)
    var c1 = await t.eval(function () { return window.Hourglass.audio.ctx.currentTime; });
    m.before = await t.eval(function () { var a = window.Hourglass.audio; return { ctx: a.ctx.state, rise: !!a._rise, sandIn: !!a._sandIn, state: window.Hourglass.timer.state, begins: window.__ret.begins.length }; });
    m.sandBefore = pre.map(function (x) { return x[1]; }); m.ambBefore = pre.map(function (x) { return x[2]; });
    var back = await lockAndBack(t, 1000, 11000, 60);                      // (back with a busy first 60 ms, as a frame that catches up is)
    m.away = back.stopped; m.back = back.list;
    // as rendered: the output's level before the lock (its blocks' mean rms over those 3 s), and every block rendered after the
    // lock until the rise begins (the context's time where the engine set it going: the output rises from 10 ms after it)
    m.burst = await t.eval(function (c) {
      var L = window.__tapLog, on = window.__ret.onAt, pre = [], after = [];
      L.forEach(function (b) { if (b[0] >= c[0] && b[0] < c[1]) pre.push(b[1]); else if (b[2] === 1 && on != null && b[0] < on + 0.01) after.push([+(b[0] - on).toFixed(4), b[1]]); });
      return { pre: pre.reduce(function (x, y) { return x + y; }, 0) / (pre.length || 1), preBlocks: pre.length, after: after, on: on };
    }, [c0, c1], { max: 40000 });
    m.said = await t.eval(function () { var W = window.__ret; return { begins: W.begins.slice(), state: window.Hourglass.timer.state }; });
    // the window of a computer: hidden and shown with its context running all the while
    var n0 = await t.eval(function () { return window.__ret.begins.length; });
    await t.eval(function () { window.__hide(true); });
    await sleep(1200);
    var pcWatch = t.eval(function () { return window.__watchLevels(600, false); }, null, { max: 40000 });
    await t.eval(function () { window.__hide(false); });
    m.pc = { list: await pcWatch };
    m.pc.after = await t.eval(function (n) { var a = window.Hourglass.audio; return { ctx: a.ctx.state, begins: window.__ret.begins.slice(n), rise: !!a._rise, sandIn: !!a._sandIn, state: window.Hourglass.timer.state }; }, n0);
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  // the tail: back with about a second left
  t = await env.open({ routes: routes || [], init: soundInit, storage: { 'hourglass.settings.v1': { durationMs: 20000, ambience: 'brook' } } });
  try {
    await sleep(600);
    await t.eval(function () { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
    await t.page.keyboard.press('m'); await t.page.keyboard.press('m');
    await sleep(300);
    await levelsInit(t);
    await t.eval(function () { window.Hourglass.start(); });
    await sleep(11000);
    var preT = await t.eval(function () { return window.__watchLevels(500, false); }, null, { max: 40000 });
    m.tailBefore = preT.map(function (x) { return x[2]; });
    var rem = await t.eval(function () { return window.Hourglass.timer.rem; });
    await jump(t, rem - 1300);                                             // (on to 1.3 s before its end)
    await sleep(100);
    var tb = await lockAndBack(t, 200, 700);
    m.tail = { list: tb.list, said: await t.eval(function () { return { begins: window.__ret.begins.slice(), state: window.Hourglass.timer.state, rem: window.Hourglass.timer.rem }; }) };
    m.errors = m.errors.concat(t.errors.slice());
  } finally { await t.close(); }
  return m;
}
function returnedOk(m) {
  var j = JSON.stringify, f = function (v) { return v === v ? v.toFixed(1) : 'none'; };
  var mean = function (a) { return a.reduce(function (x, y) { return x + y; }, 0) / (a.length || 1); };
  var sandRef = mean(m.sandBefore || []), sandTop = Math.max.apply(null, m.sandBefore || [0]), ambRef = mean(m.ambBefore || []);
  var back = m.back || [], sand = back.map(function (x) { return [x[0], dB(x[1], sandRef)]; }), amb = back.map(function (x) { return [x[0], dB(x[2], ambRef)]; });
  // the sand: from silence, rising throughout its 1.5 s (each mark above the one before it; no fall of more than 3 dB from the highest
  // so far: the stream breathes), never above its level before the lock while it comes in (its first second), there after it (2 to 4 s)
  var marks = [100, 250, 500, 1000].map(function (ms) { return atMs(sand, ms, 1); });
  var climbs = marks.every(function (v, k) { return !k || v > marks[k - 1]; }), hi = -Infinity, fall = 0;
  sand.forEach(function (x) { if (x[0] > 1500) return; if (x[1] > hi) hi = x[1]; if (hi - x[1] > fall) fall = hi - x[1]; });
  var sandOver = back.reduce(function (q, x) { return x[0] <= 1000 ? Math.max(q, x[1]) : q; }, 0);
  var sandThere = dB(mean(back.filter(function (x) { return x[0] >= 2000 && x[0] <= 4000; }).map(function (x) { return x[1]; })), sandRef);
  // the ambience: silent through the start's wait, then rising, at its level by 10.5 s, never above it
  var silentTill = 0;
  for (var i = 0; i < amb.length && amb[i][1] < -60; i++) silentTill = amb[i][0];
  var ambMarks = [2500, 4000, 6000, 8000].map(function (ms) { return atMs(amb, ms, 1); });
  var ambClimbs = ambMarks.every(function (v, k) { return !k || v > ambMarks[k - 1]; }), ambOver = back.reduce(function (q, x) { return Math.max(q, x[2]); }, 0), ambThere = atMs(amb, 10500, 1);
  var b = (m.said || {}).begins || [];
  var tail = m.tail || { list: [] }, tailRef = mean(m.tailBefore || []), tailAt = dB(atMs(tail.list, 300, 2), tailRef), tb = (tail.said || {}).begins || [];
  var pc = m.pc || { list: [] }, pcLow = Math.min.apply(null, pc.list.map(function (x) { return dB(x[1], sandRef); }).concat([Infinity]));
  // as rendered: every block after the lock until the rise begins under -40 dB against the output's level before the lock
  var bu = m.burst || { after: [], pre: 0 }, early = bu.after.filter(function (x) { return x[0] < 0; }).length;
  var buLoud = bu.after.reduce(function (q, x) { return Math.max(q, dB(x[1], bu.pre)); }, -Infinity), buShow = function (v) { return v < -200 ? 'silence' : f(v) + ' dB'; };
  return {
    burst: { ok: bu.pre > 0 && bu.preBlocks > 100 && early >= 5 && buLoud < -40,
             detail: bu.after.length + ' blocks rendered after the lock until the rise began (' + early + ' of them before the engine had seen the context run, the page busy 60 ms as it came back), the loudest ' + buShow(buLoud) +
                     ' against the output\'s level before the lock; the first five ' + bu.after.slice(0, 5).map(function (x) { return buShow(dB(x[1], bu.pre)); }).join(', ') },
    gentle: { ok: m.before.state === 'running' && !m.before.rise && !m.before.sandIn && m.away === 'suspended' && m.said.state === 'running' && sandRef > 0 && ambRef > 0 &&
                  b.length === 2 && b[1].resumed === false && b[1].state === 'running' && b[1].seconds >= 40 &&
                  marks[0] < -20 && climbs && fall <= 3 && Math.abs(sandThere) < 3 && sandOver <= sandTop,
              detail: 'the sand from the return (dB against its mean level in the 3 s before the lock) at 0.1, 0.25, 0.5 and 1 s: ' + marks.map(f).join(', ') + (climbs ? '' : ' (not rising)') +
                      ', its largest fall within 1.5 s ' + f(fall) + ' dB, from 2 to 4 s ' + f(sandThere) + '; in its first second at most ' + f(dB(sandOver, sandTop)) + ' dB against its highest before; begins ' + j(b) +
                      '; before ' + j(m.before) + ', away ' + m.away + (m.errors.length ? '; ' + m.errors.join(' | ') : '') },
    water: { ok: silentTill >= 1800 && ambClimbs && ambThere > -1 && ambOver <= Math.max.apply(null, m.ambBefore) * 1.0001,
             detail: 'the ambience silent (under -60 dB) for ' + silentTill + ' ms after the return, then at 2.5, 4, 6 and 8 s ' + ambMarks.map(f).join(', ') + ' dB' + (ambClimbs ? '' : ' (not rising)') +
                     ', at 10.5 s ' + f(ambThere) + ', highest ' + f(dB(ambOver, Math.max.apply(null, m.ambBefore))) + ' dB against before' },
    tail: { ok: tail.list.length > 10 && tailAt < -20 && tb.length === 2 && tb[1].resumed === false,
            detail: 'back with about a second left (' + (tail.said ? Math.round(tail.said.rem) : '?') + ' ms at the end of the look): the ambience at 0.3 s ' + f(tailAt) + ' dB; begins ' + j(tb) },
    pc: { ok: pc.after && pc.after.ctx === 'running' && pc.after.begins.length === 0 && !pc.after.rise && !pc.after.sandIn && pc.after.state === 'running' && pcLow > -6,
          detail: 'hidden 1.2 s and shown, the context running throughout: begins ' + j(pc.after && pc.after.begins) + ', rise ' + (pc.after && pc.after.rise) + ', sand coming in ' + (pc.after && pc.after.sandIn) +
                  ', the sand\'s lowest in the 0.6 s after ' + f(pcLow) + ' dB' }
  };
}

/* ---- RETURN as rendered, the other ways back (1.22.1) ---------------------------------------- */
/**
 * The ways back that RETURN's own does not take, each on a page of its own and each measured as
 * RETURN's 'as rendered' is (the tap on the output: every block after the lock until the rise
 * begins, against the output's level in the 3 s before the lock). On each one a single part of the
 * engine keeps it silent, so that each has a control of its own:
 *   unmute    muted before the lock (the stop told while the page is hidden); shown with the context
 *             left stopped (it runs again only when the system or a gesture says, as on an iPhone:
 *             _recover does nothing), the first gesture back M: the sound unlocked and unmuted in
 *             one keydown, the page busy 60 ms after it: the output set to the volume and the mute
 *             only while the context runs (_applyMaster; until 1.22.1 it glided to them from the
 *             time the context had stopped)
 *   volume    the volume set (Volume 50) while the context is stopped, as the Volume slider or Restore
 *             defaults set it; shown with the context left stopped, then run again from outside the
 *             engine (as iOS ending an interruption), the page busy 60 ms after it: the same
 *   outside   the same, the volume not set: _onState's hush as the context stops
 *   lateShow  the stop not told to the engine (iOS tells it late: its statechange handled only once
 *             the context runs again), and the context resumed by the engine as the page is shown,
 *             the page busy 60 ms: _recover's hush
 *   lateKey   the stop not told, the page in view throughout (a call, an alarm), the context running
 *             again at the first gesture, a key that does nothing else, the page busy 60 ms after
 *             it: unlock's hush
 */
var WAYS = ['unmute', 'volume', 'outside', 'lateShow', 'lateKey'];
async function rendered(env, routes, ways) {
  var out = {};
  for (var w = 0; w < ways.length; w++) {
    var way = ways[w], m = out[way] = {};
    var t = await env.open({ routes: routes || [], init: soundInit, storage: { 'hourglass.settings.v1': { durationMs: 120000, ambience: 'brook' } } });
    try {
      await sleep(600);
      await t.eval(function () { if (document.activeElement && document.activeElement.blur) document.activeElement.blur(); });
      await t.page.keyboard.press('m'); await t.page.keyboard.press('m');   // (a key, muted and back: the sound unlocks)
      await sleep(300);
      await t.eval(function () {
        // the context's time as the engine sees it run again (onAt, once the lock has set it to null),
        // and a stop not told to it (late: its statechange handled only once the context runs again)
        var A = window.Hourglass.audio, W = window.__way = { onAt: undefined, late: false }, onState = A._onState;
        A._onState = function () {
          if (W.late && A.ctx.state !== 'running') return;
          if (A.ctx.state === 'running' && W.onAt === null) W.onAt = A.ctx.currentTime;
          return onState.apply(A, arguments);
        };
        window.__busyAfterKey = function (ms) {               // (the page busy for ms after the next keydown, as a frame that catches up is)
          window.addEventListener('keydown', function once() { window.removeEventListener('keydown', once); for (var q = performance.now(); performance.now() - q < ms;) { /* busy */ } });
        };
      });
      await tapInit(t);
      // (the context running before the glass starts: a browser's first one can take a while to open its output,
      // and a start made meanwhile would rise in a context whose time stands still, the level before the lock unmeasured)
      await t.page.waitForFunction(function () { return window.Hourglass.audio.ctx.state === 'running'; }, null, { timeout: 15000, polling: 50 });
      await t.eval(function () { window.Hourglass.start(); });
      await sleep(11000);                                                    // (the start's rise is over)
      var c0 = await t.eval(function () { return window.Hourglass.audio.ctx.currentTime; });
      await sleep(3000);
      var c1 = await t.eval(function () { return window.Hourglass.audio.ctx.currentTime; });
      m.c = [c0, c1];
      if (way === 'unmute') { await t.page.keyboard.press('m'); await sleep(400); }   // (muted in the app before the lock)
      // the lock: the page hidden (lateKey: in view) and the context stopped
      await t.eval(function (o) {
        var W = window.__way;
        W.late = o.late; W.onAt = null;
        if (!o.inView) window.__hide(true);
        return window.Hourglass.audio.ctx.suspend().then(function () { if (window.__mark) window.__mark(); });   // (blocks from here on are rendered after the lock)
      }, { late: way === 'lateShow' || way === 'lateKey', inView: way === 'lateKey' });
      await sleep(1000);
      if (way === 'outside' || way === 'unmute' || way === 'volume') await t.eval(function () { window.Hourglass.audio._recover = function () {}; });
      m.stopped = await t.eval(function () { return window.Hourglass.audio.ctx.state; });
      if (way === 'lateShow') {
        await t.eval(function () {                                           // (the engine resumes it as the page is shown)
          window.__hide(false);
          for (var q = performance.now(); performance.now() - q < 60;) { /* busy */ }
        });
      } else if (way === 'lateKey') {
        await t.eval(function () { window.__busyAfterKey(60); });
        await t.page.keyboard.press('x');                                    // (the first gesture: a key that does nothing else)
      } else {
        await t.eval(function () { window.__hide(false); });
        await sleep(600);
        m.stillStopped = await t.eval(function () { return window.Hourglass.audio.ctx.state; });
        if (way === 'unmute') {
          await t.eval(function () { window.__busyAfterKey(60); });
          await t.page.keyboard.press('m');                                  // (the first gesture: unlocked and unmuted in one keydown)
        } else {
          await t.eval(function (vol) {
            var A = window.Hourglass.audio;
            if (vol) A.setVolume(0.5);                                       // (the volume set while it is stopped: Sound 50)
            A.ctx.resume();                                                  // (from outside the engine)
            for (var q = performance.now(); performance.now() - q < 60;) { /* busy */ }
          }, way === 'volume');
        }
      }
      await sleep(1500);
      Object.assign(m, await t.eval(function (c) {
        var L = window.__tapLog, on = window.__way.onAt, pre = [], after = [], A = window.Hourglass.audio;
        L.forEach(function (b) { if (b[0] >= c[0] && b[0] < c[1]) pre.push(b[1]); else if (b[2] === 1 && on != null && b[0] < on + 0.01) after.push([+(b[0] - on).toFixed(4), b[1]]); });
        return { pre: pre.reduce(function (x, y) { return x + y; }, 0) / (pre.length || 1), preBlocks: pre.length, after: after, on: on,
                 ctx: A.ctx.state, muted: !!A.muted, volume: A.volume };
      }, [c0, c1], { max: 40000 }));
      m.errors = t.errors.slice();
    } finally { await t.close(); }
  }
  return out;
}
function renderedOk(m) {
  var v = {}, j = JSON.stringify;
  Object.keys(m).forEach(function (way) {
    var bu = m[way], after = bu.after || [], early = after.filter(function (x) { return x[0] < 0; }).length;
    var loud = after.reduce(function (q, x) { return Math.max(q, dB(x[1], bu.pre)); }, -Infinity), show = function (x) { return x < -200 ? 'silence' : x.toFixed(1) + ' dB'; };
    var told = way === 'unmute' ? !bu.muted : way === 'volume' ? Math.abs(bu.volume - 0.5) < 1e-9 : true;
    var stopped = bu.stopped === 'suspended' && (bu.stillStopped === undefined || bu.stillStopped === 'suspended');
    v[way] = { ok: bu.pre > 0 && bu.preBlocks > 100 && stopped && bu.ctx === 'running' && told && early >= 5 && loud < -40,
               detail: after.length + ' blocks rendered after the lock until the rise began (' + early + ' of them before the engine had seen the context run), the loudest ' + show(loud) +
                       ' against the output\'s level before the lock; the first five ' + after.slice(0, 5).map(function (x) { return show(dB(x[1], bu.pre)); }).join(', ') +
                       '; before the lock ' + bu.preBlocks + ' blocks at ' + (bu.pre > 0 ? (20 * Math.log10(bu.pre)).toFixed(1) + ' dBFS' : 'nothing') +
                       (bu.c ? ' (the context\'s time ' + bu.c.map(function (x) { return x.toFixed(2); }).join(' to ') + ' s)' : '') +
                       '; stopped ' + bu.stopped + (bu.stillStopped ? ', shown ' + bu.stillStopped : '') + ', then ' + bu.ctx + (way === 'unmute' ? ', muted ' + bu.muted : '') + (way === 'volume' ? ', volume ' + bu.volume : '') +
                       ((bu.errors || []).length ? '; ' + j(bu.errors) : '') };
  });
  return v;
}

/* ---- ASLEEP, the context stopped: the bowl once it runs (1.22.1) ---------------------------- */
async function owed(env, routes) {
  var st = {}; st[KEY] = { durationMs: 10000, chime: true, bowlRings: 'once' };
  var t = await env.open({ storage: st, init: soundInit, routes: routes || [] }), m = {};
  try {
    await sleep(700);
    await t.eval(function () {
      var A = window.Hourglass.audio, w = window.__owed = [], chime = A.chime;
      A.chime = function (delay) { w.push({ t: Date.now(), delay: delay || 0, ctx: A.ctx ? A.ctx.state : 'none', state: window.Hourglass.timer.state, hidden: document.hidden }); return chime.apply(A, arguments); };
      A.unlock(); window.Hourglass.start();
    });
    await sleep(600);
    var rem = await t.eval(function () { return window.Hourglass.timer.rem; });
    await t.eval(function () { window.__hide(true); return window.Hourglass.audio.ctx.suspend(); });   // (the lock screen)
    await jump(t, rem + 8000);                                                                     // asleep past the end
    await sleep(1500);                                                                             // (the hidden page's clock finds the end)
    m.away = await t.eval(function () { return { state: window.Hourglass.timer.state, ctx: window.Hourglass.audio.ctx.state, calls: window.__owed.slice() }; });
    await t.eval(function () { window.__hide(false); });
    await t.page.waitForFunction(function () { return window.Hourglass.audio.ctx.state === 'running'; }, null, { timeout: 5000, polling: 20 });
    await sleep(2500);
    m.back = await t.eval(function () { var A = window.Hourglass.audio; return { state: window.Hourglass.timer.state, calls: window.__owed.slice(), ringing: A._bowls.length }; });
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
function owedOk(m) {
  var j = JSON.stringify, heard = (m.back.calls || []).filter(function (c) { return c.ctx === 'running'; });
  return { bowl: { ok: m.away.state === 'done' && m.away.ctx === 'suspended' && m.back.state === 'done' && heard.length === 1 && !heard[0].hidden && m.back.ringing === 1 && !m.errors.length,
                   detail: 'away ' + j(m.away) + '; back: bowls asked for with the context running ' + heard.length + ' (all asked for ' + j(m.back.calls) + '), ringing ' + m.back.ringing } };
}
/**
 * ... with the rings: a 10 s glass that runs out while the page is hidden and the context stopped (the end
 * found by the hidden page's clock), then back. `three` (Three times): back 0.3 s before the first ring
 * after the bowl was due; `tap` (Until a tap): back 0.3 s before the second, past the
 * 12 s the end keeps the screen on; `tapped` (Three times): back with the context left stopped until a
 * touch, as on an iPhone where it runs again only at one, then a tap on the glass.
 */
async function owedRings(env, routes, parts) {
  var out = {}, ring = { three: ['three', 1], tap: ['tap', 2], tapped: ['three', 0] };
  parts = parts || ['three', 'tap', 'tapped'];
  for (var i = 0; i < parts.length; i++) {
    var p = parts[i], st = {}; st[KEY] = { durationMs: 10000, chime: true, bowlRings: ring[p][0] };
    var t = await env.open({ storage: st, init: soundInit, routes: routes || [] }), m = out[p] = {};
    try {
      await sleep(700);
      await watch(t);
      await t.eval(function () { window.Hourglass.audio.unlock(); window.Hourglass.start(); });
      await sleep(600);
      var at = await t.eval(function () { return { now: Date.now(), rem: window.Hourglass.timer.rem }; }), rem = at.rem;
      m.end = at.now + rem;                                                                  // (the real end)
      await t.eval(function () { window.__hide(true); return window.Hourglass.audio.ctx.suspend(); });   // (the lock screen)
      await jump(t, rem + 300);
      await sleep(1500);                                                                     // (the hidden page's clock finds the end)
      var found = await snap(t);
      m.found = { state: found.state, rings: found.rings, ctx: await t.eval(function () { return window.Hourglass.audio.ctx.state; }) };
      if (p === 'tapped') {
        await t.eval(function () { window.Hourglass.audio._recover = function () {}; });    // (its context runs again only at a touch)
        m.back = await t.eval(function () { window.__hide(false); return Date.now(); });
        await sleep(800);
        m.before = await t.eval(function () { return { ctx: window.Hourglass.audio.ctx.state, rings: window.Hourglass.debug.rings }; });
        var g = await t.glass();
        await t.page.touchscreen.tap(g.cx, g.cy);
        await until(t, function () { return window.Hourglass.audio.ctx.state === 'running'; }, null, 5000);
        await sleep(2000);
      } else {
        var t0 = found.rings ? found.rings.t0 : found.now + BOWL;
        await jump(t, t0 + ring[p][1] * GAP - 300 - (await t.eval(function () { return Date.now(); })));   // (back 0.3 s before the next ring was due)
        m.back = await t.eval(function () { window.__hide(false); return Date.now(); });
        await until(t, function () { return window.Hourglass.audio.ctx.state === 'running'; }, null, 5000);
        await sleep(1500);
        m.mid = await snap(t);                                                               // (the bowl rung as the context runs, and the rings)
        var rung = (await bowl(t)).chimes.filter(function (c) { return c.ctx === 'running' && c.delay > 0; })[0];
        await jump(t, rung ? rung.t + BOWL + GAP - 750 - m.mid.now : 7000);                  // (on to 0.75 s before a ring 8.5 s after that bowl)
        await sleep(2000);
      }
      var b = await bowl(t), sn = await snap(t);
      m.state = sn.state; m.rings = sn.rings; m.ctx = await t.eval(function () { return window.Hourglass.audio.ctx.state; });
      m.heard = b.chimes.filter(function (c) { return c.ctx === 'running' && !c.hidden; }).map(function (c) { return { at: c.t - m.back, delay: c.delay }; });
      m.errors = t.errors.slice();
    } finally { await t.close(); }
  }
  return out;
}
function owedRingsOk(m) {
  var j = JSON.stringify, out = {};
  function spaced(r) {                                                                       // the bowl as the context runs, then the next ring 8.5 s after it
    var h = r.heard, s = h.map(function (c) { return c.at + c.delay * 1000; });
    return r.found.state === 'done' && r.found.ctx === 'suspended' && !!r.found.rings && r.state === 'done' && !r.errors.length && h.length === 2 &&
      h[0].delay === BOWL / 1000 && h[0].at >= 0 && h[0].at < 1000 && s[1] - s[0] >= GAP && s[1] - s[0] <= GAP + 400;
  }
  function told(r) {
    return 'the end found while away (' + r.found.state + ', the context ' + r.found.ctx + '); back, the bowls heard at ' +
      (r.heard.map(function (c) { return Math.round(c.at + c.delay * 1000); }).join(' and ') || 'none') + ' ms' + (r.errors.length ? '; ' + r.errors.join(' | ') : '');
  }
  if (m.three) out.three = { ok: spaced(m.three), detail: told(m.three) + ' (the bowl as the context runs, then the next ring ' + GAP + ' ms after it asked)' };
  if (m.tap) {
    var r = m.tap, last = r.mid.rings ? r.mid.rings.t0 + r.mid.rings.n * GAP : NaN, bound = r.end + BOWL + MAX;
    out.tap = { ok: spaced(r) && last <= bound + 100 && last + GAP > bound - 100 && r.mid.wake && r.mid.wake.held === 1,
                detail: told(r) + '; the last ring ' + ((last - bound) / 1000).toFixed(2) + ' s from 10 minutes after the end (at most 0, and the next past it); the screen\'s wake lock held ' +
                        (r.mid.wake ? r.mid.wake.held : '?') + ' with the rings due' };
  }
  if (m.tapped) {
    var q = m.tapped;
    out.tapped = { ok: q.found.state === 'done' && q.found.ctx === 'suspended' && q.before.ctx === 'suspended' && !!q.before.rings && q.ctx === 'running' && q.heard.length === 0 &&
                       q.rings === null && q.state === 'done' && !q.errors.length,
                   detail: 'the end found while away (the context ' + q.found.ctx + '); back, the context ' + q.before.ctx + ' and the rings ' + (q.before.rings ? 'due' : 'none') +
                           '; after the tap the context ' + q.ctx + ', bowls heard ' + j(q.heard) + ', rings ' + j(q.rings) + (q.errors.length ? '; ' + q.errors.join(' | ') : '') };
  }
  return out;
}

/* ---- the run ------------------------------------------------------------------------------ */
(async function main() {
  var s = new H.Suite('app-sound');
  var env = await H.start();
  var only = env.args.only ? env.args.only.split(',') : null;
  function wanted(name) { return !only || only.indexOf(name) >= 0; }
  function failing(v) { return Object.keys(v).filter(function (k) { return v[k] && v[k].ok === false; }); }
  async function control(label, part, measure, verdict) {
    var v, why;
    try { v = verdict(await measure()); } catch (e) { why = 'the copy could not be measured: ' + String(e && e.message || e).split('\n')[0]; }
    var bad = v ? failing(v) : [];
    var hit = v ? bad.indexOf(part) >= 0 : false;
    s.check('CONTROL ' + label, hit, why || (hit ? 'fails: ' + v[part].detail : 'PASSES; failing only ' + (bad.join(', ') || 'nothing')));
  }
  function copyOf(file, re, to) { return [broken(env, file, swap(re, to))]; }
  try {
    if (wanted('layout')) {
      var lo = layoutOk(await layout(env));
      s.check('LAYOUT: at 393 x 852, 375 x 667 and 320 x 568 the Sound tab\'s rows are in the design\'s order (Volume, Ambience, Fade out before the end, Sand sound, When time is up, Balance with the levels of the ambience, the sand and the bowl, During a rest, Surround for headphones, Play in silent mode) and words, each slider with its word and value', lo.order.ok, lo.order.detail);
      s.check('LAYOUT: ... the first is the "Volume", seen and spoken', lo.volume.ok, lo.volume.detail);
      s.check('LAYOUT: ... nothing wider than the sheet, no sideways scroll, no word cut off, the four choices of When time is up and the two of the rest each on one line as wide as their group', lo.fit.ok, lo.fit.detail);
      s.check('LAYOUT: ... every control below the Volume takes a finger\'s 44 px', lo.hit.ok, lo.hit.detail);
      s.check('LAYOUT: ... and is named for a screen reader as the rows before it are (a radio group of four and one of two, three switches, four labelled sliders)', lo.aria.ok, lo.aria.detail);
      s.check('LAYOUT: with Silent the bowl\'s level goes and the note under the choices comes, and a ring turns that round; the fade\'s row goes with no ambience', lo.hiding.ok, lo.hiding.detail);
      s.check('LAYOUT: no page or console errors', lo.errors.ok, lo.errors.detail);
      await control('LAYOUT: a copy whose choices under When time is up will not wrap (each choice 120 px)', 'fit', function () { return layout(env, [broken(env, 'styles.css', add('#rings button { white-space: nowrap; min-width: 120px; }'))]); }, layoutOk);
      await control('LAYOUT: a copy whose three levels are 30 px high', 'hit', function () { return layout(env, [broken(env, 'styles.css', add('.slider-row.tall input[type="range"] { height: 30px; }'))]); }, layoutOk);
      await control('LAYOUT: a copy whose Softer and Birds take two thirds of their row (a grid of three)', 'fit', function () { return layout(env, [broken(env, 'styles.css', swap(/\.segmented\.two \{[^}]*\}\n/, ''))], 1); }, layoutOk);
      await control('LAYOUT: a copy whose last row still says "Sound in silent mode"', 'order', function () { return layout(env, [broken(env, 'index.html', swap(/<b>Play in silent mode<\/b>/, '<b>Sound in silent mode</b>'))], 1); }, layoutOk);
      await control('LAYOUT: a copy that still says "Sound" on the first slider', 'volume', function () { return layout(env, [broken(env, 'index.html', swap(/<\/svg>Volume<\/span>/, '</svg>Sound</span>'))], 1); }, layoutOk);
      await control('LAYOUT: a copy that still speaks it "Sound volume"', 'volume', function () { return layout(env, [broken(env, 'index.html', swap(/aria-label="Volume"/, 'aria-label="Sound volume"'))], 1); }, layoutOk);
      await control('LAYOUT: a copy that leaves the bowl\'s level shown with Silent', 'hiding', function () { return layout(env, copyOf('app.js', /if \(bowlRow\) bowlRow\.hidden = silent && !keep;/, ''), 1); }, layoutOk);
    }
    if (wanted('end')) {
      var en = endOk(await endPart(env));
      s.check('END: When time is up shows what is saved: Once as the app comes, 3 times, Until a tap; Silent for a bowl that is off (its Until a tap kept) and for one at level 0, with the note, and without the bowl\'s level', en.shown.ok, en.shown.detail);
      s.check('END: ... and the launch rewrites none of it: the bowl at level 0 stays on, at 0, its rings kept', en.kept.ok, en.kept.detail);
      s.check('END: from Silent to Until a tap, 3 times, Silent, Silent, Once: the bowl\'s switch, its rings and its level saved as chosen (Silent turns the bowl off alone), shown, and there after a reload', en.back.ok, en.back.detail);
      s.check('END: ... one save a tap, and none for the choice already shown', en.saves.ok, en.saves.detail);
      s.check('END: ... the bowl heard once as it comes back from Silent, and not from one ring to another', en.heard.ok, en.heard.detail);
      s.check('END: a ring chosen with the bowl at level 0 gives the bowl its level back (1, shown 50) in the same save, told to the sound engine', en.zero.ok, en.zero.detail);
      s.check('END: the Bowl slider brought to 0 by its keys shows Silent and the note at once, rings nothing, and stays with its focus; one step up and the rings are back, heard', en.slider.ok, en.slider.detail);
      s.check('END: ... its row goes once the focus has left it', en.leaves.ok, en.leaves.detail);
      s.check('END: ... or, with no focus in it, once a choice is made', en.choice.ok, en.choice.detail);
      s.check('END: ... or another tab is shown', en.tab.ok, en.tab.detail);
      s.check('END: ... or Tune is opened again', en.opened.ok, en.opened.detail);
      s.check('END: ... and the press that takes the focus away, on the switch below, still turns that switch', en.press.ok, en.press.detail);
      s.check('END: ... a press held for 0.6 s too, and the row goes after it', en.held.ok, en.held.detail);
      s.check('END: the slider stays where it is, to a pixel, as it is drawn to 0 and off it and Silent\'s note comes and goes above it', en.place.ok, en.place.detail);
      s.check('END: Silent\'s note names the notification in the store app and not in a browser, and is tied to Silent alone', en.note.ok, en.note.detail);
      s.check('END: each of the four spoken names begins with the words on its button', en.names.ok, en.names.detail);
      s.check('END: no page or console errors', en.errors.ok, en.errors.detail);
      var endCopy = function (label, part, run, re, to, file) { return control('END: ' + label, part, function () { return endPart(env, copyOf(file || 'app.js', re, to), [run]); }, endOk); };
      await endCopy('a copy that shows a bowl at level 0 as ringing', 'shown', 'states', /return settings\.chime && settings\.bowlLevel > 0 \? settings\.bowlRings/, 'return settings.chime ? settings.bowlRings');
      await endCopy('a copy that turns such a bowl off at the launch', 'kept', 'states', /\n  showBowl\(\);\n  showSilent\(\);/, '\n  if (!(settings.bowlLevel > 0)) settings.chime = false;\n  showBowl();\n  showSilent();');
      await endCopy('a copy whose Silent forgets the rings', 'back', 'taps', /if \(to === 'silent'\) settings\.chime = false; /, "if (to === 'silent') { settings.chime = false; settings.bowlRings = 'once'; } ");
      await endCopy('a copy that saves for the choice already shown', 'saves', 'taps', /    if \(to !== was\) \{\n/, '    if (true) {\n');
      await endCopy('a copy whose bowl is not heard as it comes back', 'heard', 'taps', /      if \(was === 'silent'\) audio\.chime\(0\);[^\n]*\n/, '');
      await endCopy('a copy that rings from one ring to another', 'heard', 'taps', /if \(was === 'silent'\) audio\.chime\(0\);/, "if (to !== 'silent') audio.chime(0);");
      await endCopy('a copy that leaves the bowl at level 0 under a ring', 'zero', 'zero', /        if \(!\(settings\.bowlLevel > 0\)\) settings\.bowlLevel = settingDefault\('bowlLevel'\);[^\n]*\n/, '');
      await endCopy('a copy whose slider goes from under the finger at 0', 'slider', 'slider', /      showBowl\(true\);\n/, '      showBowl();\n');
      await endCopy('a copy whose slider rings a bowl brought to 0', 'slider', 'slider', /if \(endChoice\(\) !== 'silent'\) audio\.chime\(0\); \}/, 'if (settings.chime) audio.chime(0); }');
      await endCopy('a copy whose slider stays when the focus has gone', 'leaves', 'slider', /if \(document\.activeElement !== bowlLevel\) showBowl\(\);/, '');
      await endCopy('a copy whose slider stays when Silent is tapped', 'choice', 'ways', /    showBowl\(\);\n    buzz\(8\);\n/, '    if (to !== was) showBowl();\n    buzz(8);\n');
      await endCopy('a copy whose slider stays when another tab is shown', 'tab', 'ways', /    showBowl\(\); +\/\/ \(as in tuneOpening\)\n/, '');
      await endCopy('a copy whose slider stays when Tune opens again', 'opened', 'ways', /    showBowl\(\); +\/\/ \(a level drawn to 0[^\n]*\n/, '');
      await endCopy('a copy whose rows close up under a press', 'press', 'press', /function \(\) \{ setTimeout\(bowlRowGo, BOWL_ROW_MS\); \}/, 'function () { setTimeout(showBowl, 0); }');
      await endCopy('a copy whose rows close up under a press that is held', 'held', 'held', /      if \(performance\.now\(\) - pressAt < BOWL_ROW_MS\)[^\n]*\n/, '');
      await endCopy('a copy whose note pushes the slider down', 'place', 'place', /      body\.scrollTop \+= bowlLevel[^\n]*\n/, '');
      await endCopy('a copy that names the notification in a browser too', 'note', 'words', /if \(ringsNote && bundled\(\)\)/, 'if (ringsNote)');
      await endCopy('a page that ties the note to the whole group', 'note', 'words', /(<div id="rings" [^>]*)>/, '$1 aria-describedby="rings-note">', 'index.html');
      await endCopy('a page that still speaks "Three times, ..."', 'names', 'words', /aria-label="3 times, about/, 'aria-label="Three times, about', 'index.html');
    }
    if (wanted('balance')) {
      var ba = balanceOk(await balance(env));
      s.check('BALANCE: the three levels come folded under one row, "Balance": none is drawn, and Tab goes past them', ba.closed.ok, ba.closed.detail);
      s.check('BALANCE: a tap opens the row and folds it again, Enter opens it, and Tab then goes to the first level', ba.opens.ok, ba.opens.detail);
      s.check('BALANCE: at 320 x 568, opened at the sheet\'s lower edge, the last level\'s row is brought clear of the lower fade', ba.clear.ok, ba.clear.detail);
      s.check('BALANCE: with the sand at 0 the row says "Balance: sand off", from the launch and as the slider moves', ba.name.ok, ba.name.detail);
      s.check('BALANCE: Birds and no ambience: the ambience\'s level is not there on a plain glass, is there once 25/5 is chosen in Patterns, and goes with a quick duration (the bowl\'s is not there: Silent)', ba.rest.ok, ba.rest.detail);
      s.check('BALANCE: no page or console errors', ba.errors.ok, ba.errors.detail);
      var balCopy = function (label, part, run, re, to, file) { return control('BALANCE: ' + label, part, function () { return balance(env, copyOf(file || 'app.js', re, to), [run]); }, balanceOk); };
      await balCopy('a page that comes with it open', 'closed', 'fold', /(<div id="balance" [^>]*) hidden>/, '$1>', 'index.html');
      await balCopy('a page whose row opens nothing', 'opens', 'fold', /id="balance-open" class="fold"/, 'id="balance-open" class="fold-not"', 'index.html');
      await balCopy('a style sheet without the margin that brings it clear of the fade', 'clear', 'fold', /#aware-sands, #aware-frames, #balance \{/, '#aware-sands, #aware-frames {', 'styles.css');
      await balCopy('a copy whose row never says the sand is off', 'name', 'name', /    if \(balanceName\) balanceName\.textContent[^\n]*\n/, '');
      await balCopy('a copy that does not look at the rest when another glass is set', 'rest', 'rest', /    showAmbRow\(\); +\/\/ \(\.\.\. and their level[^\n]*\n/, '');
      await balCopy('a copy that shows the level with Birds, rest or none', 'rest', 'rest', /!\(settings\.restSound === 'birds' && seq\.rest > 0\)/, "settings.restSound !== 'birds'");
    }
    if (wanted('levels')) {
      var lv = levelsOk(await levels(env));
      s.check('LEVELS: Sand 40 and Bowl 80 are saved as 0.4 and 1.6, shown as "40" and "80", and come back so after a reload', lv.saved.ok, lv.saved.detail);
      s.check('LEVELS: ... and are told to the sound engine (the sand\'s gain (40/100)^1.5), the bowl rung once at its new level when the slider is let go', lv.told.ok, lv.told.detail);
      await control('LEVELS: a copy whose Sand slider does not tell the sound engine', 'told', function () { return levels(env, copyOf('app.js', /    audio\.setSandLevel\(settings\.sandLevel\);\n    showSandLevel\(\);/, '    showSandLevel();')); }, levelsOk);
    }
    if (wanted('rings')) {
      var rg = ringsOk(await rings(env));
      s.check('RINGS: the first ring is the bowl as it always was, 0.75 s after the last grain, and the rings are counted from it', rg.first.ok, rg.first.detail);
      s.check('RINGS: "Once" rings no more', rg.once.ok, rg.once.detail);
      s.check('RINGS: "Three times" rings again 8.5 s and 17 s after the first, not before, and then no more', rg.three.ok, rg.three.detail);
      s.check('RINGS: "Until a tap" rings every 8.5 s, the last no later than 10 minutes after the first', rg.tap.ok, rg.tap.detail);
      await control('RINGS: a copy whose rings go on past 10 minutes (20)', 'tap', function () { return rings(env, copyOf('app.js', /RING_MAX = 600000/, 'RING_MAX = 1200000')); }, ringsOk);
      await control('RINGS: a copy that rings three times 6 s apart', 'three', function () { return rings(env, copyOf('app.js', /RING_GAP = 8500/, 'RING_GAP = 6000')); }, ringsOk);
    }
    if (wanted('tap')) {
      var tp = tapsOk(await taps(env));
      s.check('TAP: while the bowl is to ring again, the first tap on the glass only stops it (the ringing bowl fades, no more come, no glass starts or turns); the next tap starts the glass', tp.glass.ok, tp.glass.detail);
      s.check('TAP: ... the first button (Tune) only stops it, and opens nothing; the next opens Tune', tp.button.ok, tp.button.detail);
      s.check('TAP: ... the first key (F) only stops it, and turns nothing; the next turns the glass', tp.key.ok, tp.key.detail);
      s.check('TAP: no page or console errors', tp.errors.ok, tp.errors.detail);
      await control('TAP: a copy whose first tap is not used up (it starts the glass too)', 'glass', function () {
        return taps(env, copyOf('app.js', /    ringEat = \{ ids: \[e\.pointerId\], touches: \[\], up: 0 \};\n    ringEaten\(e\);\n/, '    ringEat = null;\n'));
      }, tapsOk);
      await control('TAP: a copy whose first key is not used up', 'key', function () {
        return taps(env, copyOf('app.js', /    ringEat = \{ key: e\.key, up: 0 \};\n    ringEaten\(e\);\n/, ''));
      }, tapsOk);
    }
    if (wanted('twice')) {
      var tw = twiceOk(await twice(env));
      s.check('TWICE: while the bowl is to ring again, Start tapped with a finger twice 0.25 s apart: the first only stops the bowl, the second starts the glass', tw.finger.ok, tw.finger.detail);
      s.check('TWICE: ... and clicked twice with a mouse 0.25 s apart: the same', tw.mouse.ok, tw.mouse.detail);
      // the copy: the next gesture's pointer down no longer ends the first, and every touch is eaten, not only the first's (as up to 1.19.0)
      var eatsAll = [broken(env, 'app.js', function (src) {
        src = swap(/    if \(ringEat\) ringEat = null;[^\n]*\n/, '')(src);
        src = swap(/        else if \(!ringTouch\(e, q\)\) return;\n/, '')(src);
        return swap(/        if \(type === 'touchend' \|\| type === 'touchcancel'\) \{[^\n]*\n          ringEaten\(e\);\n[^\n]*\n[^\n]*\n          return;\n        \}\n/, '')(src);
      })];
      await control('TWICE: a copy that eats every touch and click until 0.6 s after the first tap lifts (as up to 1.19.0): a finger', 'finger', function () { return twice(env, eatsAll); }, twiceOk);
      await control('TWICE: a copy whose mouse gesture is not ended by its click nor by the next press: a mouse', 'mouse', function () {
        return twice(env, [broken(env, 'app.js', function (src) {
          src = swap(/    if \(ringEat\) ringEat = null;[^\n]*\n/, '')(src);
          return swap(/      if \(type === 'click'\) ringEat = null;\n/, '')(src);
        })]);
      }, twiceOk);
    }
    if (wanted('two')) {
      var tf = twoOk(await two(env));
      s.check('TWO: while the bowl is to ring again (Until a tap), two fingers landing together near the top of the glass only stop it: the glass does not turn', tf.top.ok, tf.top.detail);
      s.check('TWO: ... and the same two fingers across its middle', tf.middle.ok, tf.middle.detail);
      s.check('TWO: with Rings once (nothing due) two fingers together do nothing, as always', tf.onceTop.ok && tf.onceMiddle.ok, tf.onceTop.detail + ' | ' + tf.onceMiddle.detail);
      await control('TWO: a copy that takes a finger landing while the stopping one is down for a new gesture (as up to 1.21.1)', 'top', function () {
        return two(env, copyOf('app.js', /    if \(ringEat && ringEat\.ids && !ringEat\.up\) \{[^\n]*\n[^\n]*\n      ringEaten\(e\);\n      return;\n    \}\n/, ''));
      }, twoOk);
    }
    if (wanted('quiet')) {
      var qu = quietOk(await quiet(env));
      s.check('QUIET: with the app muted, the rings do not begin, and the first tap on the glass after the end turns it', qu.muted.ok, qu.muted.detail);
      s.check('QUIET: ... the same with Volume at 0', qu.sound0.ok, qu.sound0.detail);
      s.check('QUIET: ... and with Bowl at 0', qu.bowl0.ok, qu.bowl0.detail);
      s.check('QUIET: muted while the rings are due, they stop', qu.toMute.ok, qu.toMute.detail);
      s.check('QUIET: ... and so with Volume brought to 0', qu.toSound0.ok, qu.toSound0.detail);
      s.check('QUIET: ... or Bowl', qu.toBowl0.ok, qu.toBowl0.detail);
      var armsAll = copyOf('app.js', /    var n = ringsHeard\(\) \? ringsLast/, '    var n = settings.chime ? ringsLast');
      await control('QUIET: a copy whose rings begin whenever the bowl is on (as up to 1.19.0): muted', 'muted', function () { return quiet(env, armsAll); }, quietOk);
      await control('QUIET: ... Volume at 0', 'sound0', function () { return quiet(env, armsAll); }, quietOk);
      await control('QUIET: ... Bowl at 0', 'bowl0', function () { return quiet(env, armsAll); }, quietOk);
      await control('QUIET: a copy whose rings go on when Volume is brought to 0', 'toSound0', function () { return quiet(env, copyOf('app.js', /    showVolume\(\); save\(\);\n    ringsUnheard\(\);\n/, '    showVolume(); save();\n')); }, quietOk);
      await control('QUIET: a copy whose rings go on when Bowl is brought to 0', 'toBowl0', function () { return quiet(env, copyOf('app.js', /      audio\.setBowlLevel\(settings\.bowlLevel\);\n      ringsUnheard\(\);\n/, '      audio.setBowlLevel(settings.bowlLevel);\n')); }, quietOk);
      await control('QUIET: a copy whose rings go on when the app is muted', 'toMute', function () { return quiet(env, copyOf('app.js', /    audio\.setMuted\(m\);\n    ringsUnheard\(\);\n/, '    audio.setMuted(m);\n')); }, quietOk);
    }
    if (wanted('away')) {
      var aw = awayOk(await away(env));
      s.check('AWAY: nothing rings while the page is hidden', aw.hidden.ok, aw.hidden.detail);
      s.check('AWAY: back on screen, the rings whose time has passed are dropped (no burst), and the next comes on its time', aw.late.ok, aw.late.detail);
      s.check('AWAY: back after more than 10 minutes, nothing rings and the rings are over', aw.long.ok, aw.long.detail);
      await control('AWAY: a copy that rings while hidden', 'hidden', function () { return away(env, copyOf('app.js', /if \(!rings \|\| document\.hidden\) return;/, 'if (!rings) return;')); }, awayOk);
      await control('AWAY: a copy that plays a late ring', 'late', function () { return away(env, copyOf('app.js', /RING_LATE = 2000/, 'RING_LATE = 1e9')); }, awayOk);
    }
    if (wanted('rounds')) {
      var ro = roundsOk(await rounds(env));
      s.check('ROUNDS: between the phases of a sequence the soft bowl rings once each time and the next phase is not held up (the rings never due in a phase)', ro.between.ok, ro.between.detail);
      s.check('ROUNDS: the last end rings as Rings says (three times)', ro.last.ok, ro.last.detail);
      // (from 1.25.0 phaseEnd has the soft bowl twice, at a work's end and at a rest's: the copy rings again at the work's)
      await control('ROUNDS: a copy that rings again between phases too', 'between', function () {
        return rounds(env, [broken(env, 'app.js', function (src) {
          return swap(/if \(T\.state !== 'done'\) \{ ringsStop\(\); return; \}/, '')(swap(/      audio\.chime\(Math\.max\(0, SEQ_BOWL - over\) \/ 1000, true\);\n      return;/, '      audio.chime(Math.max(0, SEQ_BOWL - over) / 1000, true); ringsBegin(Date.now() + BOWL_AT);\n      return;')(src));
        })]);
      }, roundsOk);
    }
    if (wanted('awake')) {
      var ak = awakeOk(await awake(env));
      s.check('AWAKE: the screen is kept on while the sand runs, by the rings past the end\'s 12 s, and let go after the last', ak.on.ok, ak.on.detail);
      s.check('AWAKE: a save of 1.27.0 with Keep screen awake off, a switch that is gone, keeps it on just the same', ak.off.ok, ak.off.detail);
      await control('AWAKE: a copy whose rings do not keep the screen on', 'on', function () { return awake(env, copyOf('app.js', / \|\| ringsDue\(\)\)\)\);/, ')));')); }, awakeOk);
      await control('AWAKE: a copy that still heeds the saved switch', 'off', function () { return awake(env, copyOf('app.js', /    return !document\.hidden &&\n/, '    return settings.keepAwake && !document.hidden &&\n')); }, awakeOk);
      var rf = refusedOk(await refused(env));
      s.check('AWAKE: a device that refuses the lock is told of once, at the first Start by a tap ("' + AWAKE_SAY + '"): not at the resume, not over the glass found running at the next launch, nor at its resume', rf.refused.ok, rf.refused.detail);
      s.check('AWAKE: ... with the lock given, nothing is said and the lock is held', rf.given.ok, rf.given.detail);
      s.check('AWAKE: ... a Start while the page is hidden says nothing, and the note stays due', rf.hidden.ok, rf.hidden.detail);
      s.check('AWAKE: a lock that is given only in a touch, over a glass found running at the launch: refused then, and nothing said; held after the first touch, and the note not used up', rf.touch.ok, rf.touch.detail);
      s.check('AWAKE: ... with no lock at all: nothing said at that launch, and the note at the first resume by hand', rf.none.ok, rf.none.detail);
      await control('AWAKE: a copy that never remembers that it said so', 'refused', function () { return refused(env, copyOf('app.js', /    settings\.hintAwake = true;\n/, ''), ['refused']); }, refusedOk);
      await control('AWAKE: a copy that says it on a hidden page', 'hidden', function () { return refused(env, copyOf('app.js', /T\.state !== 'running' \|\| document\.hidden \|\| performance/, 'T.state !== \'running\' || performance'), ['hidden']); }, refusedOk);
      var first = function (src) { return swap(/if \(inHand\) sayAwake\(\);/, 'sayAwake();')(swap(/if \(awakeAsk && T\.state === 'running'\) sayAwake\(\);/, "if (T.state === 'running') sayAwake();")(src)); };
      await control('AWAKE: a copy that speaks from the first refusal', 'touch', function () { return refused(env, [broken(env, 'app.js', first)], ['touch']); }, refusedOk);
      await control('AWAKE: ... and the same without a lock at all', 'none', function () { return refused(env, [broken(env, 'app.js', first)], ['none']); }, refusedOk);
    }
    if (wanted('asleep')) {
      var sl = asleepOk(await asleep(env));
      s.check('ASLEEP: a glass that ran out while the phone slept (found 8 s late, Three times): the bowl as it comes back, then the rings 8.5 s apart from it, never crowded on it', sl.three.ok, sl.three.detail);
      s.check('ASLEEP: ... found 11 minutes late (Until a tap): the end\'s bowl, and no rings past the 10 minutes after the end', sl.long.ok, sl.long.detail);
      await control('ASLEEP: a copy that counts the rings from the real end (as up to 1.19.0)', 'three', function () {
        return asleep(env, copyOf('app.js', /    ringsBegin\(endWall \+ BOWL_AT, bowlEnd\);/, '    ringsBegin(bowlEnd);'));
      }, asleepOk);
      await control('ASLEEP: a copy whose rings run 10 minutes from the late bowl', 'long', function () {
        return asleep(env, copyOf('app.js', /    if \(settings\.bowlRings === 'tap' && end !== undefined\) n = [^\n]*\n/, ''));
      }, asleepOk);
    }
    if (wanted('back')) {
      var bk = backOk(await back(env));
      s.check('BACK: the clock set back an hour while the bowl is to ring again: the rings end, the screen is let go, and the next tap works', bk.rings.ok, bk.rings.detail);
      s.check('BACK: ... and set back within the 12 s an end keeps the screen on (Rings once): the screen is let go', bk.once.ok, bk.once.detail);
      await control('BACK: a copy whose rings wait for the clock to come back', 'rings', function () { return back(env, copyOf('app.js', /    if \(now < endWall - 1000\) \{ ringsStop\(\); return; \}[^\n]*\n/, '')); }, backOk);
      await control('BACK: a copy whose end keeps the screen on while the clock is behind it', 'once', function () { return back(env, copyOf('app.js', /return ago >= -1000 && ago < END_AWAKE;/, 'return ago < END_AWAKE;')); }, backOk);
    }
    if (wanted('fade')) {
      var fd = fadeOk(await fade(env));
      s.check('FADE: the ambience\'s share for a saved 1, 5 and 10 minutes, at 2, 1, 1/2, 1/4 and 1/100 of the stretch left: (left / stretch)^1.5 inside it, whole before it, 0 once ended', fd.table.ok, fd.table.detail);
      s.check('FADE: a glass shorter than twice the stretch fades over its last half', fd.short.ok, fd.short.detail);
      s.check('FADE: a stretch of 1 or 10 minutes chosen before comes up on and is kept; off saves 0, and on again 5 minutes', fd.kept.ok, fd.kept.detail);
      s.check('FADE: ... and the row\'s note names the stretch in force: 1, 5 or 10 minutes, and 5 while it is off and once it is on again', fd.note.ok, fd.note.detail);
      s.check('FADE: paused, it holds', fd.paused.ok, fd.paused.detail);
      s.check('FADE: sand added in its last stretch, it rises with the time left, gliding', fd.added.ok, fd.added.detail);
      s.check('FADE: turned over in its last stretch, it comes back up whole, and the sound engine glides there (no step)', fd.turned.ok, fd.turned.detail);
      s.check('FADE: with the switch off, the share is 1 to the end and after it, and the engine\'s gain never leaves 1 (as before)', fd.off.ok, fd.off.detail);
      s.check('FADE: in a work and rest sequence only the last phase fades, over its own length', fd.seq.ok, fd.seq.detail);
      s.check('FADE: no page or console errors', fd.errors.ok, fd.errors.detail);
      var fadeCopy = function (label, part, run, re, to, file) { return control('FADE: ' + label, part, function () { return fade(env, copyOf(file || 'app.js', re, to), [run]); }, fadeOk); };
      await fadeCopy('a copy without the half-glass rule', 'short', 'saved', /    stretch = Math\.min\(stretch, len \/ 2\);\n/, '');
      await fadeCopy('a store that takes 5 minutes alone', 'kept', 'saved', /return v === 60000 \|\| v === 300000 \|\| v === 600000;/, 'return v === 300000;', 'app/settings.js');
      await fadeCopy('a copy whose note always says 5 minutes', 'note', 'saved', /var mins = \(settings\.ambFade \|\| 300000\) \/ 60000;/, 'var mins = 5;');
      await fadeCopy('a copy that fades by the wall clock while paused', 'paused', 'run', /    rem = T\.rem;\n/, '    rem = T.rem - (T.state === \'paused\' ? Date.now() - T.lastTick : 0);\n');
      await fadeCopy('a copy whose sound engine steps to the share', 'turned', 'run', /this\._set\('ambEnd', this\.ambEnd\.gain, fe, 0\.35\);/, 'this.ambEnd.gain.value = fe;', paths.script('audio.js', env.root));
      await fadeCopy('a copy that ends in quiet with the switch off too', 'off', 'off', /    if \(!stretch \|\| settings\.ambience === 'none'\) return 1;\n/, "    if (T.state === 'done') return 0;\n    if (!stretch || settings.ambience === 'none') return 1;\n");
      await fadeCopy('a copy that fades every phase of a sequence', 'seq', 'seq', /    if \(seq\.rest && seq\.phase < last\) return 1;[^\n]*\n/, '');
    }
    if (wanted('rest')) {
      var rw = restRowOk(await restRow(env));
      s.check('REST: a glass without a rest has no row "During a rest" (a saved Birds is kept)', rw.plain.ok, rw.plain.detail);
      s.check('REST: with 25/5 saved the row is there from the launch, with the choice saved', rw.launch.ok, rw.launch.detail);
      s.check('REST: ... it goes with a quick duration, Birds still saved, and is back with the next rest', rw.quick.ok, rw.quick.detail);
      s.check('REST: no page or console errors', rw.errors.ok, rw.errors.detail);
      await control('REST: a copy that never hides the row', 'plain', function () { return restRow(env, copyOf('app.js', /restRows\.hidden = !\(seq\.rest > 0\);/, 'restRows.hidden = false;'), ['plain']); }, restRowOk);
      await control('REST: a copy whose new duration does not tell the row', 'quick', function () { return restRow(env, copyOf('app.js', /    showRestRow\(\); +\/\/ [^\n]*\n/, ''), ['rest']); }, restRowOk);
    }
    if (wanted('silent')) {
      var si = silentOk(await silent(env));
      s.check('SILENT: on (the default): the page\'s audio session is \'playback\' from the first tap, as before; switched off it is \'ambient\' at once, and \'playback\' again when switched on; its row is the tab\'s last, with its note', si.on.ok, si.on.detail);
      s.check('SILENT: off: \'ambient\' from the launch (before any tap) and after the first tap, \'playback\' at once when switched on', si.off.ok, si.off.detail);
      s.check('SILENT: a browser without an audio session: no row, the saved value kept, and nothing throws', si.none.ok, si.none.detail);
      s.check('SILENT: with a session whose type cannot be set the row is there, saves, and nothing throws', si.throws.ok, si.throws.detail);
      await control('SILENT: a copy of audio.js that always asks for \'playback\'', 'off', function () { return silent(env, copyOf(paths.script('audio.js', env.root), /if \(s\) s\.type = this\.silentRing === false \? 'ambient' : 'playback';/, "if (s) s.type = 'playback';")); }, silentOk);
      await control('SILENT: a copy of app.js that leaves the session alone at the launch', 'off', function () { return silent(env, copyOf('app.js', /  if \(!settings\.silentRing\) audio\.setSilentRing\(false\);[^\n]*\n/, '')); }, silentOk);
      await control('SILENT: a copy that leaves the row shown where there is no choice', 'none', function () { return silent(env, copyOf('app.js', /    if \(silentRow\) silentRow\.hidden = !choice;\n/, '')); }, silentOk);
    }
    if (wanted('restored')) {
      var rr = restoredOk(await restored(env));
      s.check('RESTORED: a running glass found running at a launch: once a key unlocks the sound, the sand and the ambience come in gently, as at a Start: the launch\'s begin, a start\'s, the only one (the context\'s first run is no return)', rr.gentle.ok, rr.gentle.detail);
      await control('RESTORED: a copy of app.js whose launch does not begin the sound of a glass it finds running', 'gentle', function () { return restored(env, copyOf('app.js', /  if \(restored && T\.state === 'running'\) soundBegins\(false\);\n/, '')); }, restoredOk);
      await control('RESTORED: a copy of app.js that takes the context\'s first run for a return (a second begin)', 'gentle', function () {
        return restored(env, copyOf('app.js', /      if \(soundAway && T\.state === 'running'\) audio\.begin\(/, "      if (T.state === 'running') audio.begin("));
      }, restoredOk);
    }
    if (wanted('return')) {
      var rt = returnedOk(await returned(env));
      s.check('RETURN: back to a running glass after its sound engine stopped (the lock screen): the sand comes in as at a start, from silence: under -20 dB 0.1 s after the return, rising throughout its 1.5 s, never above its level before the lock as it comes in, at its level after it (the output\'s gain times the hush bed\'s); one begin, a start\'s', rt.gentle.ok, rt.gentle.detail);
      s.check('RETURN: ... and the ambience as at a start: silent about 2 s, then rising, at its level by 10.5 s, never above it (the output\'s gain times its bus\'s)', rt.water.ok, rt.water.detail);
      s.check('RETURN: back with about a second left: the whole of a start\'s rise all the same, the ambience under -20 dB 0.3 s after the return', rt.tail.ok, rt.tail.detail);
      s.check('RETURN: a window on a computer, hidden and shown with its context running all the while: no begin, no rise, the sand as it was', rt.pc.ok, rt.pc.detail);
      s.check('RETURN: ... and as rendered (a tap on the output), the page busy for its first 60 ms back: nothing of the sound from before the lock comes back with the context, every block after it under -40 dB until the rise begins (until 1.22.1 the first tens of milliseconds were the old sand and stream at their level, then cut off)', rt.burst.ok, rt.burst.detail);
      await control('RETURN: a copy of audio.js that leaves a stopped context\'s output at the gain it stopped with (as up to 1.22.0)', 'burst', function () {
        return returned(env, copyOf(paths.script('audio.js', env.root), /HourglassAudio\.prototype\._hushStopped = function \(\) \{\n/, 'HourglassAudio.prototype._hushStopped = function () {\n    return;\n'));
      }, returnedOk);
      await control('RETURN: a copy of app.js that does not begin the sound when the engine runs again (as up to 1.22.0: a glide of half a second)', 'gentle', function () {
        return returned(env, copyOf('app.js', /      if \(soundAway && T\.state === 'running'\) audio\.begin\(Math\.max\(T\.rem \/ 1000, RETURN_RISE\), false\);\n/, ''));
      }, returnedOk);
      await control('RETURN: a copy of audio.js whose context runs again with the sand\'s beds where they were (as up to 1.22.1)', 'gentle', function () {
        return returned(env, copyOf(paths.script('audio.js', env.root), /        beds\[i\]\.gain\.setValueAtTime\(0, t\);\n/, ''));
      }, returnedOk);
      await control('RETURN: a copy of app.js whose return is the resume\'s rise, for the time left (as in fe2447a)', 'tail', function () {
        return returned(env, copyOf('app.js', /audio\.begin\(Math\.max\(T\.rem \/ 1000, RETURN_RISE\), false\)/, 'audio.begin(T.rem / 1000, true)'));
      }, returnedOk);
      await control('RETURN: a copy of app.js that begins the sound whenever the page is shown again', 'pc', function () {
        return returned(env, copyOf('app.js', /      motion\.reset\(\);                  \/\/ stale sensor history is not felt on return\n/, '      motion.reset();\n      if (T.state === \'running\') soundBegins(true);\n'));
      }, returnedOk);
    }
    if (wanted('rendered')) {
      var AUDIO = paths.script('audio.js', env.root);
      var rd = renderedOk(await rendered(env, [], WAYS));
      s.check('RETURN: as rendered, back by other ways, each the page busy 60 ms as the context runs again, every block after the lock under -40 dB until the rise begins: muted before the lock, the context stopped until a gesture, and the first gesture back M: the sound unlocked and unmuted in one keydown (the output set to the volume and the mute only while the context runs; until 1.22.1 the sound from before the lock came back first)', rd.unmute.ok, rd.unmute.detail);
      s.check('RETURN: ... the volume set (Volume 50) while the context is stopped (as the Volume slider or Restore defaults set it), then the context run again from outside the engine (as iOS ending an interruption, the engine not asking; until 1.22.1 this too brought the sound from before the lock back first)', rd.volume.ok, rd.volume.detail);
      s.check('RETURN: ... the same, the volume not set: the context run again from outside the engine', rd.outside.ok, rd.outside.detail);
      s.check('RETURN: ... the stop told to the engine only once the context runs again (as iOS can tell it late), and the context resumed by the engine as the page is shown', rd.lateShow.ok, rd.lateShow.detail);
      s.check('RETURN: ... the stop not told, the page in view throughout (a call), and the context running again at the first gesture, a key that does nothing else', rd.lateKey.ok, rd.lateKey.detail);
      await control('RETURN: a copy of audio.js that sets the output to the volume and the mute while the context is stopped (as 0ef3d93): unmuted by M as the first gesture back', 'unmute', function () {
        return rendered(env, copyOf(AUDIO, /    if \(!this\.ready \|\| this\.ctx\.state !== 'running'\) return;\n    this\.out\.gain\.setTargetAtTime/, '    if (!this.ready) return;\n    this.out.gain.setTargetAtTime'), ['unmute']);
      }, renderedOk);
      await control('RETURN: the same copy, the volume set while the context is stopped', 'volume', function () {
        return rendered(env, copyOf(AUDIO, /    if \(!this\.ready \|\| this\.ctx\.state !== 'running'\) return;\n    this\.out\.gain\.setTargetAtTime/, '    if (!this.ready) return;\n    this.out.gain.setTargetAtTime'), ['volume']);
      }, renderedOk);
      await control('RETURN: a copy of audio.js whose context is not set to silence as it stops (_onState\'s hush taken out)', 'outside', function () {
        return rendered(env, copyOf(AUDIO, /      this\._hushStopped\(\); +\/\/ 'interrupted' \/ 'suspended'\n/, ''), ['outside']);
      }, renderedOk);
      await control('RETURN: a copy of audio.js that resumes the context as the page is shown without setting it to silence first (_recover\'s hush taken out)', 'lateShow', function () {
        return rendered(env, copyOf(AUDIO, /\n    this\._hushStopped\(\); +\/\/ \(it comes back from silence\)\n/, '\n'), ['lateShow']);
      }, renderedOk);
      await control('RETURN: a copy of audio.js whose gesture resumes the context without setting it to silence first (unlock\'s hush taken out)', 'lateKey', function () {
        return rendered(env, copyOf(AUDIO, /\n      this\._hushStopped\(\); +\/\/ \(it comes back from silence\)\n/, '\n'), ['lateKey']);
      }, renderedOk);
    }
    if (wanted('owed')) {
      var ow = owedOk(await owed(env));
      s.check('ASLEEP: a glass that ran out while its sound engine\'s context was stopped (the lock screen): one bowl, once the context runs again', ow.bowl.ok, ow.bowl.detail);
      await control('ASLEEP: a copy of app.js that does not keep the bowl it could not ring', 'bowl', function () {
        return owed(env, copyOf('app.js', /      if \(bowlOwed && T\.state === 'done'\) \{\n        audio\.chime\(BOWL_AT \/ 1000\);\n/, '      if (false) {\n'));
      }, owedOk);
      var orr = owedRingsOk(await owedRings(env));
      s.check('ASLEEP: ... with Three times, back 0.3 s before the first ring after the bowl was due: the bowl as the context runs, the next ring 8.5 s after it, never crowded on it (the rings counted from that bowl, as from one found late)', orr.three.ok, orr.three.detail);
      s.check('ASLEEP: ... with Until a tap, back 0.3 s before the second ring, past the 12 s the end keeps the screen on: the same, the last ring still no later than 10 minutes after the end, and the screen kept on for the rings', orr.tap.ok, orr.tap.detail);
      s.check('ASLEEP: ... and back with the context stopped until a touch (as on an iPhone where it runs again only at one): the tap that stops the bowl rings nothing, the bowl still to ring stopped with it', orr.tapped.ok, orr.tapped.detail);
      await control('ASLEEP: a copy of app.js whose late bowl leaves the rings counted from the end (a ring 0.45 s from it)', 'three', function () {
        return owedRings(env, copyOf('app.js', /        ringsBegin\(Date\.now\(\) \+ BOWL_AT, bowlEnd\);[^\n]*\n/, ''), ['three']);
      }, owedRingsOk);
      await control('ASLEEP: a copy of app.js whose rings from the late bowl run 10 minutes from it', 'tap', function () {
        return owedRings(env, copyOf('app.js', /ringsBegin\(Date\.now\(\) \+ BOWL_AT, bowlEnd\)/, 'ringsBegin(Date.now() + BOWL_AT)'), ['tap']);
      }, owedRingsOk);
      await control('ASLEEP: a copy of app.js that counts the rings from the late bowl without keeping the screen on for them', 'tap', function () {
        return owedRings(env, copyOf('app.js', /        syncWakeLock\(\); +\/\/ \(the screen kept on for those rings[^\n]*\n/, ''), ['tap']);
      }, owedRingsOk);
      await control('ASLEEP: a copy of app.js whose tap that stops the bowl leaves the one still to ring', 'tapped', function () {
        return owedRings(env, copyOf('app.js', /    if \(hush\) bowlOwed = false;[^\n]*\n/, ''), ['tapped']);
      }, owedRingsOk);
    }
  } catch (e) {
    s.check('the suite ran to its end', false, String(e && e.stack || e).split('\n').slice(0, 3).join(' | '));
  } finally {
    await env.close();
  }
  s.done();
})();
