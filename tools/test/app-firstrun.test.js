/*
 * The first launch: its tips, the "How it works" sheet, and the Patterns pill's word.
 *
 * A new install is told, once, what the glass answers to: four tips of one line each, one at a
 * time over the upper bulb (app.js, "The first launch"). The sheet "How it works" says the same
 * and more, for whoever looks for it (app.js, "How it works"; the words are index.html's). And on
 * a phone the Patterns pill wears its word, on a line of its own under the six and Custom
 * (styles.css).
 *
 *   FIRST    nothing saved: the first tip comes a moment after the app has opened, over the upper
 *            bulb, clear of the readout and of the bar, on one line; it stays a few seconds and goes
 *            by itself, and the next comes; the four come in their order, one at a time, and then
 *            none; the setting hintTips is kept as the first shows, and the next launch has none
 *   TAP      a tip takes no tap: a finger on the tip itself starts the glass under it, and the tip
 *            goes at that touch; the next tap pauses the glass, as ever
 *   KEYS     a key that is no act on the app leaves a tip where it is: Tab and Shift+Tab (the focus
 *            moves), a modifier pressed alone, a key with Control held; a key that is an act, or
 *            may be, sends it off at once (Escape, which does nothing else here; a letter)
 *   AWAY     a tip that shows as the app goes out of sight is taken from the page, and none shows
 *            while it is away, however long; back in sight the same tip comes again, stays its
 *            time, and the next follows
 *   BLOCKED  where the phone keeps nothing (its storage cannot be reached, or takes no save) no
 *            tip is shown, at the first launch or at the next: they would come at every launch.
 *            "How it works" is in Tune all the same
 *   WAITS    the next tip waits while a sheet is open (Tune, 4 s) and in Zen (6.5 s, longer than
 *            Zen's own note), and comes once it is closed or left; a note of the app's own (a
 *            toast) takes a showing tip's place, and the next tip waits until the note has gone
 *   SAID     each tip is put into #toast (role="status", polite) as it shows, and #toast is not
 *            shown for it: the words are on the screen once, in #tip, which a screen reader passes
 *   MOUSE    where the pointer is a mouse the two tips that a finger alone can follow are a mouse's
 *   UPDATE   a save from before the setting (someone who updates): no tip, and the save then says
 *            they were shown, everything else of it as it was
 *   REDUCE   with Reduce Motion a tip appears and goes where it stands: its box never moves, and it
 *            is there or not, nothing between
 *   HOW      the link above the way to the About sheet, at the foot of Tune's Settings tab; one tap opens
 *            the sheet in Tune's place, a dialog with the focus on its close button; it names every
 *            gesture (a tap, a drag to turn, a flick, a catch, two fingers and the Zen button, a tap
 *            on the time), Patterns, Breathing pace, Real motion and Zen, and nothing that only the
 *            classic sand does; its words scroll with the keys; Escape and the close button each
 *            bring Tune back as it was left, the focus on the link; the link and the close button
 *            take a tap over 44 px; every word is 4.5 to 1 or more against the sheet, none under
 *            12 px, and none runs out of the sheet at 320 px
 *   PILL     at 390 and at 320 px the Patterns pill shows its word, on a line of its own under the
 *            six and Custom, inside the bar; the six (as they come, and six of 99) and Custom are
 *            whole, with no scroll; the page has the three in the order they are seen in
 *   ROOM     the bar is taller for the pill's line and the glass stands higher: the room's glow and
 *            the breathing glow stand by its bulbs and neck, in both looks and the fade between them;
 *            in Zen, on a phone on its side and in a wide window they stand where they always did;
 *            and Zen's note is clear of the neck on the shortest phones too
 *   LINES    where a tip must break, no line of it is a single word
 *   TWICE    Escape pressed twice at once, from a sheet that Tune opens (How it works, About, a quick
 *            duration's dial), and three times from Sand engine, which About opens: all closed, the focus on the Tune button
 *
 * Each check has its control: the same walk on a copy of the page, the style sheet or a script
 * with the thing under test undone must fail that check.
 *
 * A page here is opened with rawStorage (stubs/harness.js): {} is a new install, and a save of
 * the test's own is exactly what it gives. A page the harness seeds holds a save (lib/seed.js) and
 * is shown no tip, so the tips reach no other suite but through a first launch of its own
 * (rawStorage {}), which is shown them as a phone's is.
 *
 *   node tools/test/app-firstrun.test.js [--root <dir>] [--port <n>] [--only NAME,NAME]
 *   (the names: FIRST,TAP,SAID,KEYS,AWAY,BLOCKED,WAITS,MOUSE,UPDATE,REDUCE,HOW,PILL,ROOM,LINES,TWICE)
 */
'use strict';
var fs = require('fs'), path = require('path');
var H = require('./stubs/harness.js');
var tune = require('./lib/tune.js');
var sleep = H.sleep;

var KEY = 'hourglass.settings.v1';
// the tips, typed here as a person reads them: a finger's, and where they differ a mouse's
var TIPS = ['Tap the glass to start, and to pause', 'Drag a bulb to turn it, flick to spin', 'Spread two fingers for Zen: the glass alone', 'Tap the time to set it, or try Patterns'];
var MOUSE_TIPS = ['Click the glass to start, and to pause', 'Drag a bulb to turn it, flick to spin', 'Double-click beside the glass for Zen', 'Click the time to set it, or try Patterns'];
// a save as 1.25.0 leaves it (the keys that matter here: it has no hintTips), with two things changed by its owner
var SAVE_BEFORE = { v: 3, realSand: false, volume: 0.6, tuneTab: 'sound', durationMs: 600000, pattern: '' };
var MIN = 44;                        // a finger, in px

/* ---- a copy with one thing undone (the controls) ------------------------------------------ */
function broken(env, file, change) {
  var src = fs.readFileSync(path.join(env.root, file), 'utf8'), out = change(src);
  if (out === src) throw new Error('app-firstrun: the control\'s change to ' + file + ' changed nothing');
  var type = /\.css$/.test(file) ? 'text/css' : /\.html$/.test(file) ? 'text/html' : 'text/javascript';
  var names = file === 'index.html' ? ['/', '/index.html'] : ['/' + file], origin = env.url.replace(/\/$/, '');
  return {
    url: function (u) { return u.origin === origin && names.indexOf(u.pathname) >= 0; },
    handler: function (route) { route.fulfill({ status: 200, contentType: type + '; charset=utf-8', body: out }); }
  };
}
function add(text) { return function (src) { return src + '\n' + text + '\n'; }; }
/** One piece of text, there exactly once, replaced. */
function swap(from, to) {
  return function (src) {
    var n = src.split(from).length - 1;
    if (n !== 1) throw new Error('app-firstrun: a control\'s text is in the file ' + n + ' times: ' + from.slice(0, 60));
    return src.replace(from, function () { return to; });
  };
}

/* ---- the page's side: what the tip and the toast show, frame by frame ----------------------- */
/**
 * Before the page's scripts. events: each change of the tip shown, of the toast's words or of its being shown; frames:
 * the tip's top and opacity while it is in the page. With a.fine the pointer is a mouse: the media query a finger's tips
 * are chosen by says no. window.__hide(on) puts the page out of sight, or back, as the page is told of it (document.hidden
 * and the event; the frames go on, so the recorder still sees what the page holds). With a.block the phone keeps nothing:
 * 'reach', localStorage itself throws (a browser that blocks all of a site's storage); 'write', it reads and takes no save.
 */
function watchTips(a) {
  'use strict';
  var W = window.__first = { t0: performance.now(), events: [], frames: [], missing: false };
  var hid = false;
  Object.defineProperty(document, 'hidden', { configurable: true, get: function () { return hid; } });
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: function () { return hid ? 'hidden' : 'visible'; } });
  window.__hide = function (on) { hid = !!on; document.dispatchEvent(new Event('visibilitychange')); return Math.round(performance.now() - W.t0); };
  if (a && a.block === 'reach') {
    Object.defineProperty(window, 'localStorage', { configurable: true, get: function () { throw new DOMException('The operation is insecure.', 'SecurityError'); } });
  } else if (a && a.block === 'write') {
    var real = window.localStorage, set = Storage.prototype.setItem;
    Storage.prototype.setItem = function () {
      if (this === real) throw new DOMException('The quota has been exceeded.', 'QuotaExceededError');
      return set.apply(this, arguments);
    };
  }
  if (a && a.fine) {
    var mm = window.matchMedia;
    window.matchMedia = function (q) {
      if (!/pointer:\s*coarse/.test(String(q))) return mm.call(window, q);
      return { matches: false, media: String(q), onchange: null, addEventListener: function () {}, removeEventListener: function () {}, addListener: function () {}, removeListener: function () {}, dispatchEvent: function () { return false; } };
    };
  }
  function setup() {
    var tip = document.getElementById('tip'), toast = document.getElementById('toast'), last = '';
    if (!tip || !toast) { W.missing = true; return; }
    (function frame() {
      var now = Math.round(performance.now() - W.t0), shown = !tip.hidden && tip.classList.contains('show'), Hg = window.Hourglass;
      var key = [shown ? tip.textContent : '', toast.textContent, toast.classList.contains('show') ? 1 : 0].join('|');
      if (key !== last) {
        last = key;
        W.events.push({ t: now, tip: shown ? tip.textContent : null, toast: toast.textContent, toastShown: toast.classList.contains('show'), state: Hg ? Hg.timer.state : null });
      }
      if (!tip.hidden && W.frames.length < 2400) {
        W.frames.push([now, Math.round(tip.getBoundingClientRect().top * 100) / 100, Math.round(parseFloat(getComputedStyle(tip).opacity) * 100) / 100]);
      }
      requestAnimationFrame(frame);
    })();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', setup); else setup();
}
function events(t) { return t.eval(function () { return window.__first ? window.__first.events.slice() : null; }); }
function saved(t) { return t.eval(function (k) { return JSON.parse(localStorage.getItem(k) || 'null'); }, KEY); }
/** Waits until a tip shows (one other than `not`, when given): how long that took, or -1 after `ms`. */
async function tipShows(t, not, ms) {
  var t0 = Date.now();
  var ok = await t.page.waitForFunction(function (not) {
    var e = document.getElementById('tip');
    return !!e && !e.hidden && e.classList.contains('show') && e.textContent !== not;
  }, not || '', { timeout: ms, polling: 30 }).then(function () { return true; }, function () { return false; });
  return ok ? Date.now() - t0 : -1;
}
/** Waits until no tip shows: how long that took, or -1 after `ms`. */
async function tipGoes(t, ms) {
  var t0 = Date.now();
  var ok = await t.page.waitForFunction(function () {
    var e = document.getElementById('tip');
    return !e || e.hidden || !e.classList.contains('show');
  }, null, { timeout: ms, polling: 20 }).then(function () { return true; }, function () { return false; });
  return ok ? Date.now() - t0 : -1;
}
/** The tip as it shows now, where it stands among the page's parts, and what the toast holds. */
function look(t) {
  return t.eval(function (k) {
    function box(el) { if (!el) return null; var r = el.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(function (v) { return Math.round(v * 10) / 10; }); }
    var tip = document.getElementById('tip'), toast = document.getElementById('toast'), cs = tip ? getComputedStyle(tip) : null, ts = getComputedStyle(toast);
    var s = JSON.parse(localStorage.getItem(k) || 'null');
    return {
      shown: !!tip && !tip.hidden && tip.classList.contains('show'), text: tip ? tip.textContent : null, box: box(tip),
      lineHeight: cs ? parseFloat(cs.lineHeight) : 0, pad: cs ? parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom) : 0, size: cs ? parseFloat(cs.fontSize) : 0,
      events: cs ? cs.pointerEvents : null, aria: tip ? tip.getAttribute('aria-hidden') : null, tag: tip ? tip.tagName : null,
      glass: box(document.getElementById('assembly')), readout: box(document.getElementById('readout')), panel: box(document.querySelector('#hud-bottom .panel')),
      win: [window.innerWidth, window.innerHeight], state: window.Hourglass.timer.state,
      toast: { text: toast.textContent, shown: toast.classList.contains('show'), opacity: ts.opacity, role: toast.getAttribute('role'), live: toast.getAttribute('aria-live'), aria: toast.getAttribute('aria-hidden') },
      saved: s ? s.hintTips : null, coarse: window.matchMedia('(pointer: coarse)').matches
    };
  }, KEY);
}
function stateOf(t) { return t.eval(function () { return window.Hourglass.timer.state; }); }

/* ---- FIRST, TAP, SAID: a new install ------------------------------------------------------- */
/**
 * One launch with nothing saved. mode 'full': the first tip left to its own time, the second
 * tapped on, the third and fourth each sent on by a tap on the glass, then the next launch.
 * 'taps': every tip sent on by a tap (the first tapped on). 'first': the first tip alone.
 * 'stay': the first tip left to its own time, and no more. 'again': the first tip, then the
 * next launch. o.fine: the pointer is a mouse.
 */
async function launch(env, o) {
  o = o || {};
  var mode = o.mode || 'full';
  var t = await env.open(Object.assign({ rawStorage: {}, init: watchTips, initArg: { fine: !!o.fine } }, o.open || {})), m = { mode: mode, taps: [] }, lastTap = 0;
  /** A finger down and up at (x, y), no sooner than 0.8 s after the last (two taps closer than 0.6 s are a knock, which takes the first one's start back). */
  async function tapAt(x, y, on) {
    var wait = 800 - (Date.now() - lastTap);
    if (wait > 0) await sleep(wait);
    var before = await look(t);
    await t.touch.tap(x, y, 60);
    lastTap = Date.now();
    var gone = await tipGoes(t, 1500);
    await sleep(120);
    m.taps.push({ on: on, at: [Math.round(x), Math.round(y)], tip: before.text, shown: before.shown, before: before.state, after: await stateOf(t), gone: gone });
  }
  try {
    m.came = await tipShows(t, '', 9000);
    await sleep(350);                                   // (it has come in)
    m.first = await look(t);
    if (mode === 'full' || mode === 'stay') {
      // left alone: it goes by itself, and the next comes
      m.stay = await tipGoes(t, 8500);
      m.stay = m.stay < 0 ? -1 : m.stay + 350;
      m.next = await tipShows(t, m.first.text, 2800);
      await sleep(350);
    }
    if (mode === 'full' || mode === 'taps') {
      // a finger on the tip itself (it stands over the upper bulb): the glass's tap
      var a = await look(t);
      if (a.shown && a.box) await tapAt((a.box[0] + a.box[2]) / 2, (a.box[1] + a.box[3]) / 2, 'the tip');
      for (var k = 0; k < 4; k++) {
        var was = await look(t);
        if ((await tipShows(t, was.shown ? '' : was.text, 2000)) < 0) break;   // (the next comes 0.7 s after the one before went)
        await sleep(200);
        var g = await t.glass();
        await tapAt(g.cx, g.cy, 'the glass');
      }
      await sleep(600);                                 // (a fifth would have come by now: 2.6 s and more since the last went)
      m.after = await look(t);
    }
    m.events = await events(t);
    m.saved = await saved(t);
    if (mode === 'full' || mode === 'again') {
      await t.reload();
      await sleep(3000);                                // (a new install's first tip is there 1.2 s after the app has opened)
      m.again = { events: await events(t), saved: await saved(t), look: await look(t) };
    }
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
/** The tips that showed, in their order (each change of the words shown is one). */
function shownOf(ev) { return (ev || []).filter(function (e) { return e.tip; }).map(function (e) { return e.tip; }); }
function launchOk(m, tips) {
  tips = tips || TIPS;
  var f = m.first || {}, b = f.box || [0, 0, 0, 0], g = f.glass || [0, 0, 0, 0], seen = shownOf(m.events), again = m.again ? shownOf(m.again.events) : null;
  var mid = (g[1] + g[3]) / 2, cx = (b[0] + b[2]) / 2, oneLine = b[3] - b[1] <= f.lineHeight + f.pad + 1.5;
  var over = b[1] >= g[1] && b[3] <= mid && Math.abs(cx - (g[0] + g[2]) / 2) <= 2 && f.readout && b[1] >= f.readout[3] && b[3] <= f.panel[1] && b[0] >= 0 && b[2] <= f.win[0];
  var on = m.taps.filter(function (x) { return x.on === 'the tip'; })[0], then = m.taps.filter(function (x) { return x.on === 'the glass'; })[0];
  var spoken = (m.events || []).filter(function (e) { return e.tip; }), loud = (m.events || []).filter(function (e) { return e.toastShown; });
  return {
    shows: { ok: m.came >= 0 && m.came <= 6000 && f.shown && f.text === tips[0] && over && oneLine && f.size >= 12 && f.events === 'none',
             detail: (m.came < 0 ? 'NO TIP in 9 s' : 'a tip ' + m.came + ' ms after the app was ready') + ': "' + f.text + '", ' + Math.round(b[2] - b[0]) + ' x ' + Math.round(b[3] - b[1]) + ' px at y ' + b[1] + ' to ' + b[3] +
                     ' (the glass from ' + g[1] + ' to ' + g[3] + ', its neck at ' + Math.round(mid) + '; the readout to ' + (f.readout ? f.readout[3] : '?') + ', the bar from ' + (f.panel ? f.panel[1] : '?') + '), ' +
                     (oneLine ? 'one line' : 'MORE THAN ONE LINE') + ' of ' + f.size + ' px, pointer-events ' + f.events },
    stays: { ok: m.stay >= 3000 && m.stay <= 8000 && m.next >= 200 && m.next <= 2500,
             detail: 'left alone it ' + (m.stay < 0 ? 'NEVER WENT' : 'went after ' + m.stay + ' ms') + ', and the next ' + (m.next < 0 ? 'NEVER CAME' : 'came ' + m.next + ' ms later') },
    order: { ok: seen.join('|') === tips.join('|') && !!m.after && !m.after.shown,
             detail: seen.length + ' tips: ' + seen.map(function (x) { return '"' + x + '"'; }).join(', ') + (m.after && m.after.shown ? '; ONE STILL SHOWS at the end' : '; none after them') },
    once: { ok: f.saved === true && !!m.saved && m.saved.hintTips === true && !!again && again.length === 0 && m.again.saved.hintTips === true && !m.again.look.shown,
            detail: 'hintTips ' + f.saved + ' as the first tip shows; the next launch: ' + (again ? (again.length ? again.length + ' TIPS AGAIN ("' + again[0] + '")' : 'no tip in 3 s') + ', hintTips ' + m.again.saved.hintTips : 'not made') },
    tap: { ok: !!on && on.shown && on.before === 'idle' && on.after === 'running' && on.gone >= 0 && on.gone <= 600 && !!then && then.before === 'running' && then.after === 'paused',
           detail: on ? 'a finger on the tip "' + on.tip + '" at ' + on.at.join(',') + ': the glass ' + on.before + ', then ' + on.after + (on.gone < 0 ? ', the tip STILL THERE' : ', the tip gone ' + on.gone + ' ms after the touch') +
                        '; the next tap, on the glass: ' + (then ? then.before + ', then ' + then.after : 'not made') : 'no tip to tap on' },
    said: { ok: spoken.length >= 1 && spoken.every(function (e) { return e.toast === e.tip && !e.toastShown; }) && loud.length === 0 && f.toast.role === 'status' && f.toast.live === 'polite' && f.toast.aria === null &&
                f.toast.text === f.text && !f.toast.shown && f.toast.opacity === '0' && f.aria === 'true',
            detail: spoken.length + ' tips, #toast holding ' + (spoken.every(function (e) { return e.toast === e.tip; }) ? 'each one\'s words as it shows' : 'OTHER WORDS ("' + (spoken[0] ? spoken[0].toast : '') + '")') +
                    ', ' + (loud.length ? 'SHOWN ' + loud.length + ' times' : 'never shown') + ' (role ' + f.toast.role + ', aria-live ' + f.toast.live + ', opacity ' + f.toast.opacity + '); #tip aria-hidden ' + f.aria },
    errors: { ok: (m.errors || ['not measured']).length === 0, detail: (m.errors || []).slice(0, 2).join(' | ') }
  };
}

/* ---- KEYS: a key that is no act leaves a tip -------------------------------------------------- */
// no act on the app: Tab moves the focus, a modifier alone does nothing, and with Control held a key is the browser's
var IDLE_KEYS = ['Tab', 'Tab', 'Shift+Tab', 'Shift', 'Control', 'Alt', 'Meta', 'CapsLock', 'Control+l'];
function pageNow(t) { return t.eval(function () { return Math.round(performance.now() - window.__first.t0); }); }
/** One launch with nothing saved: the keys that are no act while the first tip shows, then Escape; a letter at the second tip. */
async function keys(env, o) {
  var t = await env.open(Object.assign({ rawStorage: {}, init: watchTips, initArg: {} }, o || {})), m = { pressed: [] };
  async function act(key) {
    var before = await look(t);
    await t.page.keyboard.press(key);
    var gone = await tipGoes(t, 1500);
    return { key: key, shown: before.shown, tip: before.text, gone: gone, state: await stateOf(t) };
  }
  try {
    m.came = await tipShows(t, '', 9000);
    await sleep(350);
    m.first = (await look(t)).text;
    for (var i = 0; i < IDLE_KEYS.length; i++) {
      await t.page.keyboard.press(IDLE_KEYS[i]);
      await sleep(100);
      var l = await look(t);
      m.pressed.push({ key: IDLE_KEYS[i], shown: l.shown, tip: l.text,
                       focus: await t.eval(function () { var a = document.activeElement; return !a || a === document.body ? 'none' : a.id || a.tagName; }) });
    }
    m.took = await pageNow(t);
    m.escape = await act('Escape');                     // (out of Zen and with no sheet open it does nothing else)
    m.next = await tipShows(t, m.first, 2800);
    await sleep(350);
    m.letter = await act('a');                          // (a key the app has no use for: it cannot know that the person has none)
    m.events = await events(t);
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
function keysOk(m) {
  var left = m.pressed.filter(function (p) { return !(p.shown && p.tip === m.first); }), tab = m.pressed[0] || {}, on = m.pressed[1] || {}, back = m.pressed[2] || {};
  var e = m.escape || {}, a = m.letter || {};
  return {
    stays: { ok: m.came >= 0 && m.first === TIPS[0] && m.pressed.length === IDLE_KEYS.length && left.length === 0 && tab.focus !== 'none' && on.focus !== 'none' && on.focus !== tab.focus && back.focus === tab.focus && m.errors.length === 0,
             detail: '"' + m.first + '" ' + (left.length ? 'WENT at ' + left.map(function (p) { return p.key; }).join(', ') : 'still shows after ' + m.pressed.map(function (p) { return p.key; }).join(', ')) +
                     '; Tab took the focus to ' + tab.focus + ', a second to ' + on.focus + ' and Shift+Tab back to ' + back.focus + ' ' + m.errors.slice(0, 2).join(' | ') },
    goes: { ok: e.shown && e.tip === TIPS[0] && e.gone >= 0 && e.gone <= 600 && e.state === 'idle' && a.shown && a.tip === TIPS[1] && a.gone >= 0 && a.gone <= 600 && a.state === 'idle',
            detail: 'Escape: "' + e.tip + '" ' + (e.shown ? (e.gone < 0 ? 'STILL THERE after 1.5 s' : 'gone ' + e.gone + ' ms after the key') : 'was NOT SHOWING') + ', the glass ' + e.state +
                    '; a letter: "' + a.tip + '" ' + (a.shown ? (a.gone < 0 ? 'STILL THERE after 1.5 s' : 'gone ' + a.gone + ' ms after the key') : 'was NOT SHOWING') + ', the glass ' + a.state }
  };
}

/* ---- what showed between two moments ---------------------------------------------------------- */
/** The tips that showed at any time from `from` to `to` (ms on the recorder's clock), from its events: each holds until the next. */
function tipsBetween(ev, from, to) {
  var out = [];
  (ev || []).forEach(function (e, i) {
    var end = i + 1 < ev.length ? ev[i + 1].t : Infinity;
    if (e.tip && e.t < to && end > from && out.indexOf(e.tip) < 0) out.push(e.tip);
  });
  return out;
}
function quoted(list) { return list.map(function (x) { return '"' + x + '"'; }).join(', '); }

/* ---- AWAY: a tip that showed as the app went out of sight -------------------------------------- */
var AWAY_MS = 7000;                  // longer than a tip's stay and the pause after it (5.2 s and 0.7 s): a tip counted as shown would be past, and the next one due
async function away(env, o) {
  var t = await env.open(Object.assign({ rawStorage: {}, init: watchTips, initArg: {} }, o || {})), m = {};
  try {
    m.came = await tipShows(t, '', 9000);
    await sleep(600);
    m.first = await look(t);
    m.hidAt = await t.eval(function () { return window.__hide(true); });
    m.gone = await tipGoes(t, 1000);
    await sleep(AWAY_MS);
    m.hidden = await t.eval(function () { return document.hidden; });
    m.backAt = await t.eval(function () { return window.__hide(false); });
    m.again = await tipShows(t, '', 2500);
    await sleep(350);
    m.back = await look(t);
    // left alone: it stays its time, and the next one follows
    m.stay = await tipGoes(t, 8500);
    m.stay = m.stay < 0 ? -1 : m.stay + 350;
    m.next = await tipShows(t, m.back.text, 2800);
    await sleep(350);
    m.second = await look(t);
    m.events = await events(t);
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
function awayOk(m) {
  var f = m.first || {}, b = m.back || {}, s2 = m.second || {}, while_ = tipsBetween(m.events, m.hidAt + 150, m.backAt);
  return {
    unseen: { ok: f.shown && f.text === TIPS[0] && m.hidden === true && m.gone >= 0 && m.gone <= 150 && while_.length === 0 && m.errors.length === 0,
              detail: '"' + f.text + '" showing, the app out of sight for ' + (m.backAt - m.hidAt) + ' ms: the tip ' + (m.gone < 0 ? 'STAYED IN THE PAGE' : 'out of the page ' + m.gone + ' ms later') + ', and ' +
                      (while_.length ? 'SHOWN WHILE AWAY: ' + quoted(while_) : 'none shown while away') + ' ' + m.errors.slice(0, 2).join(' | ') },
    again: { ok: m.again >= 0 && m.again <= 1500 && b.shown && b.text === TIPS[0] && m.stay >= 3000 && m.stay <= 8000 && m.next >= 0 && s2.shown && s2.text === TIPS[1],
             detail: 'back in sight: ' + (m.again < 0 ? 'NO TIP in 2.5 s' : '"' + b.text + '" ' + m.again + ' ms later' + (b.text === TIPS[0] ? ', the same again' : ', NOT THE ONE THAT WAS NOT SEEN')) +
                     '; left alone it ' + (m.stay < 0 ? 'NEVER WENT' : 'went after ' + m.stay + ' ms') + ', and then ' + (s2.shown ? '"' + s2.text + '"' : 'NO TIP') }
  };
}

/* ---- BLOCKED: a phone that keeps nothing ------------------------------------------------------ */
/** Two launches in a row with the storage blocked as `how` says (watchTips): the tips each showed in 3.5 s, and what the page holds. */
async function blocked(env, how, o) {
  var t = await env.open(Object.assign({ rawStorage: {}, init: watchTips, initArg: { block: how } }, o || {})), m = { how: how, launches: [] };
  try {
    for (var n = 0; n < 2; n++) {
      if (n) await t.reload();
      await sleep(3500);                                // (a new install's first tip is there 1.2 s after the app has opened)
      var page = await t.eval(function (k) {
        var tip = document.getElementById('tip'), link = document.getElementById('how-open'), kept;
        try { localStorage.setItem('hourglass.test', '1'); localStorage.removeItem('hourglass.test'); kept = localStorage.getItem(k) === null ? 'takes a save, and holds none' : 'HOLDS A SAVE'; }
        catch (e) { kept = 'refused (' + e.name + ')'; }
        return { shown: !!tip && !tip.hidden && tip.classList.contains('show'), text: tip ? tip.textContent : null, how: link ? link.tagName + ',' + link.textContent.trim() : 'NO LINK', kept: kept, state: window.Hourglass.timer.state };
      }, KEY);
      m.launches.push({ tips: shownOf(await events(t)), page: page });
    }
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
function blockedOk(m) {
  var bad = m.launches.filter(function (l) { return l.tips.length || l.page.shown; });
  var sound = m.launches.length === 2 && m.launches.every(function (l) { return /^refused/.test(l.page.kept) && l.page.how === 'BUTTON,' + HOW_NAME && l.page.state === 'idle'; });
  return { none: { ok: sound && bad.length === 0 && m.errors.length === 0,
                   detail: m.launches.map(function (l, i) { return 'launch ' + (i + 1) + ': ' + (l.tips.length ? l.tips.length + ' TIPS (' + quoted(l.tips.slice(0, 2)) + ')' : 'no tip in 3.5 s') + ', a save ' + l.page.kept + ', the way to How it works ' + l.page.how; }).join('; ') +
                           ' ' + m.errors.slice(0, 2).join(' | ') } };
}

/* ---- WAITS: the next tip waits its turn -------------------------------------------------------- */
var NOTE = /^Breathe in as the glow swells/;         // the note Breathing pace says as it is switched on (3.6 s)
/**
 * One launch with nothing saved, and what the tips do while something else has the screen. Each step begins with a tip
 * showing and ends as the next one shows (or after 3 s without one):
 *   'sheet'  a finger opens Tune (the tip goes at the touch); Tune stays open 4 s; Escape closes it
 *   'toast'  Breathing pace is switched on from the page, with no finger and no key, so that nothing but its note
 *            touches the tip that shows
 *   'zen'    a finger on the Zen button (the tip goes at the touch, and Zen's own note shows for 3.6 s); 6.5 s in Zen,
 *            which is longer than that note keeps a tip waiting; Escape leaves it
 */
async function waits(env, steps, o) {
  var t = await env.open(Object.assign({ rawStorage: {}, init: watchTips, initArg: {} }, o || {})), m = { steps: [] };
  try {
    m.came = await tipShows(t, '', 9000);
    for (var i = 0; i < steps.length && m.came >= 0; i++) {
      await sleep(400);
      var was = await look(t), st = { what: steps[i], tip: was.text, shown: was.shown };
      if (steps[i] === 'sheet' || steps[i] === 'zen') {
        var zen = steps[i] === 'zen';
        await t.page.tap(zen ? '#btn-zen' : '#btn-settings');
        st.from = await pageNow(t);
        await sleep(zen ? 6500 : 4000);
        st.held = await t.eval(function (zen) { return zen ? document.getElementById('app').classList.contains('zen') : window.__tune.isOpen(); }, zen);
        st.to = await pageNow(t);
        await t.page.keyboard.press('Escape');
        await sleep(60);
        st.let = await t.eval(function (zen) { return zen ? !document.getElementById('app').classList.contains('zen') : !window.__tune.isOpen(); }, zen);
      } else {
        st.from = await t.eval(function () { document.getElementById('opt-breath').click(); return Math.round(performance.now() - window.__first.t0); });
        await t.page.waitForFunction(function () { return document.getElementById('toast').classList.contains('show'); }, null, { timeout: 2000, polling: 20 }).catch(function () {});
        await t.page.waitForFunction(function () { return !document.getElementById('toast').classList.contains('show'); }, null, { timeout: 7000, polling: 20 }).catch(function () {});
        st.to = await pageNow(t);
      }
      st.next = await tipShows(t, st.tip, 3000);
      st.nextAt = await pageNow(t);
      m.steps.push(st);
    }
    await sleep(350);
    m.last = await look(t);
    m.events = await events(t);
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
function waitsOk(m) {
  var out = { errors: { ok: (m.errors || ['not measured']).length === 0, detail: (m.errors || []).slice(0, 2).join(' | ') } }, ev = m.events || [];
  function nextSays(st) { return st.next < 0 ? 'NO TIP in 3 s' : 'the next tip ' + st.next + ' ms later'; }
  m.steps.forEach(function (st) {
    var at = TIPS.indexOf(st.tip), follows = tipsBetween(ev, st.nextAt - 40, st.nextAt + 40);
    var inOrder = st.shown && at >= 0 && follows.length === 1 && follows[0] === TIPS[at + 1];
    if (st.what === 'toast') {
      // the note as the recorder saw it come and go, and what showed with it
      var came = ev.filter(function (e) { return e.t >= st.from - 30 && e.toastShown && NOTE.test(e.toast); })[0];
      var went = came ? ev.filter(function (e) { return e.t > came.t && !e.toastShown; })[0] : null;
      var under = came && went ? tipsBetween(ev, came.t, went.t) : [], after = went ? ev.filter(function (e) { return e.t >= went.t && e.tip; })[0] : null;
      out.place = { ok: st.shown && at >= 0 && !!came && !came.tip && came.t - st.from <= 250,
                    detail: '"' + st.tip + '" showing, and Breathing pace switched on with no touch: ' + (came ? 'its note shown ' + (came.t - st.from) + ' ms later, ' + (came.tip ? 'THE TIP STILL THERE under it' : 'the tip gone as it came') : 'NO NOTE') };
      out.holds = { ok: !!came && !!went && went.t - came.t >= 2000 && under.length === 0 && inOrder && !!after && after.t >= went.t && st.next <= 2000,
                    detail: (came && went ? 'the note shown for ' + (went.t - came.t) + ' ms: ' + (under.length ? 'A TIP SHOWED WITH IT: ' + quoted(under) : 'no tip with it') : 'the note never went') + '; once it had gone, ' + nextSays(st) +
                            (follows.length ? ' ("' + follows[0] + '")' : '') };
      return;
    }
    var during = tipsBetween(ev, st.from + 100, st.to), name = st.what === 'zen' ? 'Zen' : 'Tune';
    out[st.what] = { ok: inOrder && st.held === true && st.let === true && during.length === 0 && st.next <= 2000,
                     detail: '"' + st.tip + '" showing, then ' + (st.what === 'zen' ? 'in Zen' : 'Tune open') + ' for ' + (st.to - st.from) + ' ms (' + (st.held ? 'still so at the end' : name + ' DID NOT LAST') + '): ' +
                             (during.length ? 'A TIP SHOWED meanwhile: ' + quoted(during) : 'no tip meanwhile') + '; Escape (' + (st.let ? 'out of it' : 'STILL IN IT') + '), and ' + nextSays(st) + (follows.length ? ' ("' + follows[0] + '")' : '') };
  });
  return out;
}

/* ---- UPDATE: a save from before the setting --------------------------------------------------- */
async function updating(env, o) {
  var raw = {}; raw[KEY] = SAVE_BEFORE;
  var t = await env.open(Object.assign({ rawStorage: raw, init: watchTips }, o || {})), m = {};
  try {
    await sleep(3500);                                  // (a new install's first tip is there 1.2 s after the app has opened)
    m.events = await events(t);
    m.look = await look(t);
    m.saved = await saved(t);
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
function updatingOk(m) {
  var seen = shownOf(m.events), s = m.saved || {};
  return { none: { ok: !!m.events && seen.length === 0 && !m.look.shown && s.hintTips === true && s.volume === SAVE_BEFORE.volume && s.tuneTab === SAVE_BEFORE.tuneTab && s.durationMs === SAVE_BEFORE.durationMs && m.errors.length === 0,
                   detail: (seen.length ? seen.length + ' TIPS ("' + seen[0] + '")' : 'no tip in 3.5 s') + '; saved: hintTips ' + s.hintTips + ', volume ' + s.volume + ', tuneTab ' + s.tuneTab + ', durationMs ' + s.durationMs + ' ' + m.errors.slice(0, 2).join(' | ') } };
}

/* ---- REDUCE: with Reduce Motion a tip appears and goes where it stands ------------------------- */
async function reduced(env, o) {
  var t = await env.open(Object.assign({ rawStorage: {}, init: watchTips, reducedMotion: true }, o || {})), m = {};
  try {
    m.came = await tipShows(t, '', 9000);
    await sleep(500);
    m.asked = await t.eval(function () { return window.matchMedia('(prefers-reduced-motion: reduce)').matches; });
    var g = await t.glass();
    await t.touch.tap(g.cx, g.cy, 60);
    m.gone = await tipGoes(t, 1500);
    await sleep(450);                                   // (it is out of the page 0.32 s after it goes; the next comes at 0.7 s)
    // the first tip's frames, from when it was put into the page until it was taken out
    m.frames = await t.eval(function () { return window.__first.frames.slice(0, 1200); });
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
function reducedOk(m) {
  var fr = m.frames || [], tops = fr.map(function (f) { return f[1]; }), ops = fr.map(function (f) { return f[2]; });
  var lo = Math.min.apply(null, tops), hi = Math.max.apply(null, tops), between = ops.filter(function (v) { return v > 0.02 && v < 0.98; }).length, full = ops.filter(function (v) { return v >= 0.98; }).length;
  return { still: { ok: m.asked === true && m.came >= 0 && m.gone >= 0 && fr.length >= 10 && hi - lo <= 0.05 && between === 0 && full >= 5 && m.errors.length === 0,
                    detail: fr.length + ' frames of the tip in the page: its top from ' + lo + ' to ' + hi + ' px (' + (hi - lo <= 0.05 ? 'it never moves' : 'IT MOVES ' + Math.round((hi - lo) * 10) / 10 + ' px') + '), ' +
                            full + ' frames whole and ' + (between ? between + ' HALF SEEN' : 'none half seen') + '; gone ' + m.gone + ' ms after a tap ' + m.errors.slice(0, 2).join(' | ') } };
}

/* ---- HOW: the sheet "How it works" ---------------------------------------------------------- */
var HOW_NAME = 'How it works';
// what the sheet must name, each in the paragraph that is about it: [its paragraph, what it is, the words]
var NAMES = [
  ['what', 'what the glass is for', [/meditation and focus/i, /breathe/i, /work and rest/i, /watch/i]],
  ['tap', 'a tap starts and pauses', [/\btap\b/i, /\bglass\b/i, /\bstart\b/i, /\bpause\b/i]],
  ['turn', 'a drag by a bulb turns it over', [/\bdrag\b/i, /\bbulb\b/i, /turn it over/i]],
  ['flick', 'a flick spins it', [/\bflick\b/i, /\bspins?\b/i]],
  ['catch', 'a touch catches it', [/\bcatch\b/i, /\bstops\b/i]],
  ['time', 'a tap on the time sets it', [/tap the time/i, /\bset\b/i, /minutes/i]],
  ['patterns', 'Patterns', [/\bPatterns\b/, /work and rest/i, /breathe/i]],
  ['screen', 'the screen kept on', [/^The screen stays on while the sand runs, where the device allows it\. The side button may turn it off: the time goes on, and the bowl rings only when you come back\.$/]],
  ['breath', 'Breathing pace', [/\bBreathing pace\b/, /\bin Tune, under Settings,/, /breathe in/i, /breathe out/i]],
  ['motion', 'Real motion', [/\bReal motion\b/, /\bin Tune, under Settings,/, /\bphone\b/i]],
  ['zen', 'two fingers and the Zen button', [/two fingers/i, /\bZen button\b/, /\bpinch\b/i, /come back/i]],
  ['more', 'what else Tune has, by its tabs', [/^The rest is in Tune: the sand, the glass, the sound and the settings\.$/]]
];
// the foot of Tune's Settings tab, in the page's order, under the quick durations: the way to "How it works", the way to
// the About sheet, the reset link; and nothing more
var FOOT = 'BUTTON#how-open BUTTON#about-open BUTTON#tune-reset';
// what only the classic sand does (the app comes with Real sand): none of it belongs here
var CLASSIC_ONLY = /\b(crack\w*|mend\w*|gold|kintsugi|shak\w*|knock\w*|spill\w*|grains?|layer\w*)\b/i;
/** The sheet, its link and what is round them, as the page has them now. */
function howRead(t) {
  return t.eval(function () {
    function words(s) { return String(s).replace(/\s+/g, ' ').trim(); }
    /** How far a tap is the control's own, through its middle: px across and px up and down (the page's own hit test). */
    function reach(el) {
      if (!el || !el.getClientRects().length) return null;
      var r = el.getBoundingClientRect(), cx = Math.round(r.left + r.width / 2), cy = Math.round(r.top + r.height / 2);
      function mine(x, y) { var n = document.elementFromPoint(x, y); return !!n && (n === el || el.contains(n)); }
      function run(dx, dy) { var n = 0, x = cx + dx, y = cy + dy; while (n < 400 && mine(x, y)) { n++; x += dx; y += dy; } return n; }
      return mine(cx, cy) ? { w: 1 + run(-1, 0) + run(1, 0), h: 1 + run(0, -1) + run(0, 1) } : { w: 0, h: 0 };
    }
    var s = document.getElementById('sheet-how'), b = s && s.querySelector('.how-body'), link = document.getElementById('how-open'), about = document.getElementById('about-open');
    var sc = document.getElementById('scrim'), act = document.activeElement, title = document.getElementById('how-title'), close = s && s.querySelector('.sheet-close');
    var tb = document.querySelector('#sheet-settings .sheet-body'), tr = tb.getBoundingClientRect(), lr = link ? link.getBoundingClientRect() : null, sr = s ? s.getBoundingClientRect() : null;
    var prev = link && link.previousElementSibling, panel = link && link.closest('[role="tabpanel"]'), open = !!s && !s.hidden && s.classList.contains('open');
    // the tab's foot: whatever follows the quick durations, in the page's order
    var foot = [], six = document.querySelector('.quick-pick');
    for (var fn = six ? six.nextElementSibling : null; fn; fn = fn.nextElementSibling) foot.push(fn.tagName + (fn.id ? '#' + fn.id : ''));
    var said = {};
    if (b) Array.prototype.forEach.call(b.querySelectorAll('[data-how]'), function (p) { said[p.getAttribute('data-how')] = words(p.innerText); });
    // a word that will not break is wider than its paragraph: every line's own box against the words' box
    var out = [], br = b ? b.getBoundingClientRect() : null, rg = document.createRange();
    if (b && open) Array.prototype.forEach.call(b.querySelectorAll('p, h3'), function (el) {
      rg.selectNodeContents(el);
      Array.prototype.forEach.call(rg.getClientRects(), function (q) { if (q.width > 0 && (q.right > br.right + 0.5 || q.left < br.left - 0.5)) out.push(words(el.textContent).slice(0, 24)); });
    });
    return {
      open: open, hidden: !s || s.hidden, tune: window.__tune.isOpen(), tuneHidden: document.getElementById('sheet-settings').hidden, tuneTop: tb.scrollTop,
      tab: (document.querySelector('#sheet-settings [role="tab"][aria-selected="true"]') || {}).id || null,
      scrim: !sc.hidden && sc.classList.contains('open') ? (sc.classList.contains('light') ? 'light' : 'dark') : 'none',
      dialog: s ? [s.tagName, s.getAttribute('role'), s.getAttribute('aria-modal'), s.getAttribute('aria-labelledby')].join() : null,
      title: title ? [title.tagName, words(title.textContent), !!s && s.contains(title)].join() : null,
      close: close ? [close.tagName, close.getAttribute('type'), close.getAttribute('aria-label')].join() : null, closeReach: open ? reach(close) : null,
      focus: !act || act === document.body ? 'none' : act === close ? 'close' : act === link ? 'link' : act === b ? 'body' : act.id || act.className || act.tagName,
      said: said, all: b ? words(b.innerText) : '', heads: b ? Array.prototype.map.call(b.querySelectorAll('h3'), function (h) { return words(h.textContent); }) : [],
      body: b ? { role: b.getAttribute('role'), tabindex: b.getAttribute('tabindex'), named: b.getAttribute('aria-labelledby'), view: b.clientHeight, length: b.scrollHeight, wide: b.scrollWidth - b.clientWidth, top: b.scrollTop } : null,
      out: out, sheet: sr ? [sr.left, sr.top, sr.right, sr.bottom].map(Math.round) : null, win: [window.innerWidth, window.innerHeight], links: document.querySelectorAll('#sheet-how a').length,
      link: link ? { tag: link.tagName, type: link.getAttribute('type'), text: words(link.textContent), popup: link.getAttribute('aria-haspopup'), panel: panel ? panel.id : null,
                     after: prev ? prev.id || prev.className : null, beforeAbout: link.nextElementSibling === about, foot: foot.join(' '), box: [lr.left, lr.top, lr.right, lr.bottom].map(Math.round),
                     inView: lr.height > 0 && lr.top >= tr.top - 0.5 && lr.bottom <= tr.bottom + 0.5, reach: reach(link) } : null,
      state: window.Hourglass.timer.state
    };
  });
}
/** Every piece of words of `sel` in the sheet `sheetId`: its size, and its ink against the sheet at the worst (over the page, and over black and white behind the sheet's blur). */
function inks(t, sheetId, sel) {
  return t.eval(function (a) {
    function rgba(s) { var m = s.match(/[\d.]+/g).map(Number); return { r: m[0], g: m[1], b: m[2], a: m.length > 3 ? m[3] : 1 }; }
    function over(f, b) { return { r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 }; }
    function lum(c) { return [c.r, c.g, c.b].map(function (v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce(function (s, v, i) { return s + v * [0.2126, 0.7152, 0.0722][i]; }, 0); }
    function ratio(x, y) { var p = lum(x), q = lum(y); return (Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05); }
    var sheet = document.getElementById(a.sheet), probe = document.createElement('i'), out = [];
    probe.style.color = 'var(--bg)'; document.body.appendChild(probe);
    var page = rgba(getComputedStyle(probe).color), bg = rgba(getComputedStyle(sheet).backgroundColor); probe.remove();
    Array.prototype.forEach.call(sheet.querySelectorAll(a.sel), function (el) {
      var ink = rgba(getComputedStyle(el).color), worst = Math.min.apply(null, [page, { r: 0, g: 0, b: 0, a: 1 }, { r: 255, g: 255, b: 255, a: 1 }].map(function (behind) { var under = over(bg, behind); return ratio(over(ink, under), under); }));
      out.push({ what: (el.id ? '#' + el.id : el.tagName.toLowerCase()) + ' "' + el.textContent.trim().slice(0, 18) + '"', size: parseFloat(getComputedStyle(el).fontSize), ratio: Math.round(worst * 100) / 100 });
    });
    return out;
  }, { sheet: sheetId, sel: sel });
}
/** A finger on the link at the foot of the Settings tab, and the sheet at rest. */
async function howOpen(t) {
  await tune.show(t, '#how-open', { block: 'end' });
  await t.page.tap('#how-open');
  await t.page.waitForFunction(function () { var s = document.getElementById('sheet-how'); return !!s && !s.hidden && s.classList.contains('open'); }, null, { timeout: 4000 }).catch(function () {});
  await sleep(750);                                    // (it has slid up, and its close button has the focus)
}
/** The sheet gone and Tune at rest again. */
async function howGone(t) {
  await t.page.waitForFunction(function () { var s = document.getElementById('sheet-how'); return !s || s.hidden; }, null, { timeout: 4000 }).catch(function () {});
  await tune.rest(t);
  await sleep(120);
}
/** The walk: the link, the sheet it opens, its words, and the two ways back. o.upTo 'opened' or 'read': no further (the steps left out read as the last one made). */
async function how(env, o) {
  o = o || {};
  var size = o.size || [390, 844], lookName = o.look || 'dark', st = {}; st[KEY] = { background: lookName };
  var t = await env.open(Object.assign({ viewport: { width: size[0], height: size[1] }, storage: st }, o.open || {})), m = { size: size.join(' x '), look: lookName };
  try {
    await sleep(600);
    m.boot = await howRead(t);
    await tune.show(t, '#how-open', { block: 'end' });
    var a = null, b = null;
    // (once the look's own fade at the launch is over)
    for (var i = 0; i < 20; i++) { b = await inks(t, 'sheet-settings', '#how-open'); if (a && JSON.stringify(a) === JSON.stringify(b)) break; a = b; await sleep(150); }
    m.linkInk = b;
    m.foot = await howRead(t);
    await howOpen(t);
    m.opened = await howRead(t);
    m.inks = await inks(t, 'sheet-how', 'h2, .how-body p, .how-body h3, .how-body b');
    m.errors = t.errors.slice();
    m.tabbed = m.end = m.escaped = m.again = m.closed = m.opened;
    if (o.upTo === 'opened') return m;
    // the words scroll with the keys: one Tab from the close button is on them, End takes them to their foot
    await t.page.keyboard.press('Tab');
    await sleep(80);
    m.tabbed = await howRead(t);
    await t.page.keyboard.press('End');
    await sleep(500);
    m.end = m.escaped = m.again = m.closed = await howRead(t);
    if (o.upTo === 'read') return m;
    // back by Escape: Tune again, where it was, the focus on the link
    await t.page.keyboard.press('Escape');
    await howGone(t);
    m.escaped = await howRead(t);
    // again, and back by the close button
    await howOpen(t);
    m.again = await howRead(t);
    await t.page.tap('#sheet-how .sheet-close');
    await howGone(t);
    m.closed = await howRead(t);
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
function howOk(m) {
  var f = m.foot.link || {}, op = m.opened, s = op.sheet || [0, 0, 0, 0];
  var missing = NAMES.filter(function (n) { var p = op.said[n[0]] || ''; return !n[2].every(function (re) { return re.test(p); }); });
  var classic = CLASSIC_ONLY.exec(op.all || '');
  var back = function (r) { return r.hidden && r.tune && r.focus === 'link' && r.tab === 'tab-time' && Math.abs(r.tuneTop - m.foot.tuneTop) <= 1 && r.scrim === 'light'; };
  var backSays = function (r) { return 'the sheet ' + (r.hidden ? 'gone' : 'STILL THERE') + ', Tune ' + (r.tune ? 'open' : 'CLOSED') + ' on ' + r.tab + ' at ' + r.tuneTop + ' px (it was at ' + m.foot.tuneTop + '), the focus on ' + r.focus; };
  var all = m.inks.concat(m.linkInk), pale = all.filter(function (x) { return x.ratio < 4.5; }), small = all.filter(function (x) { return x.size < 12; });
  var lr = f.reach || { w: 0, h: 0 }, cr = op.closeReach || { w: 0, h: 0 };
  return {
    link: { ok: f.tag === 'BUTTON' && f.type === 'button' && f.text === HOW_NAME && f.popup === 'dialog' && f.panel === 'panel-time' && f.beforeAbout && f.foot === FOOT && f.inView && m.boot.hidden && !m.boot.tune,
            detail: JSON.stringify({ tag: f.tag, type: f.type, text: f.text, popup: f.popup, panel: f.panel, after: f.after, foot: f.foot, inView: f.inView }) + '; at the boot the sheet is ' + (m.boot.hidden ? 'hidden' : 'NOT HIDDEN') },
    opens: { ok: op.open && op.tuneHidden && !op.tune && op.scrim === 'dark' && op.dialog === 'SECTION,dialog,true,how-title' && op.title === 'H2,' + HOW_NAME + ',true' && op.close === 'BUTTON,button,Close' &&
                 op.focus === 'close' && op.body.top === 0 && op.state === m.boot.state && op.links === 0,
             detail: 'the sheet ' + (op.open ? 'open' : 'NOT OPEN') + ' (' + op.dialog + '; ' + op.title + '; ' + op.close + '), Tune ' + (op.tuneHidden ? 'put away' : 'STILL THERE') + ', the scrim ' + op.scrim + ', the focus on ' + op.focus + ', the glass ' + op.state },
    names: { ok: missing.length === 0 && Object.keys(op.said).length >= NAMES.length,
             detail: missing.length ? 'NOT NAMED: ' + missing.map(function (n) { return n[1] + ' (' + (op.said[n[0]] === undefined ? 'no such paragraph' : '"' + op.said[n[0]].slice(0, 50) + '"') + ')'; }).join('; ')
                                    : NAMES.length + ' things named, each in its own paragraph, under ' + op.heads.join(', ') },
    plain: { ok: !classic && (op.all || '').length > 400, detail: classic ? 'it says "' + classic[0] + '", which only the classic sand does' : (op.all || '').split(' ').length + ' words, none of cracks, mending, knocks, shaking, spilled sand, grains or layers' },
    reads: { ok: op.body.role === 'document' && op.body.tabindex === '0' && op.body.named === 'how-title' && op.body.length > op.body.view + 40 && m.tabbed.focus === 'body' && m.end.body.top >= m.end.body.length - m.end.body.view - 2 && m.end.focus === 'body',
             detail: 'the words are ' + op.body.length + ' px long in ' + op.body.view + ' px; one Tab from the close button: the focus on ' + m.tabbed.focus + '; End: at ' + m.end.body.top + ' px' },
    back: { ok: back(m.escaped) && back(m.closed) && m.again.open && m.again.body.top === 0,
            detail: 'Escape: ' + backSays(m.escaped) + '; opened again: at ' + m.again.body.top + ' px; the close button: ' + backSays(m.closed) },
    reach: { ok: lr.w >= MIN && lr.h >= MIN && cr.w >= MIN && cr.h >= MIN && f.box[3] - f.box[1] >= MIN,
             detail: 'a tap is the link\'s over ' + lr.w + ' x ' + lr.h + ' px (drawn ' + (f.box ? (f.box[2] - f.box[0]) + ' x ' + (f.box[3] - f.box[1]) : '?') + '), the close button\'s over ' + cr.w + ' x ' + cr.h + ' px' },
    ink: { ok: m.inks.length >= 20 && m.linkInk.length === 1 && pale.length === 0 && small.length === 0,
           detail: m.size + ', ' + m.look + ': ' + all.length + ' pieces of words, the palest at ' + Math.min.apply(null, all.map(function (x) { return x.ratio; })) + ' to 1' +
                   (pale.length ? ': ' + pale.slice(0, 3).map(function (x) { return x.what + ' ' + x.ratio; }).join(', ') : '') + (small.length ? '; under 12 px: ' + small.slice(0, 2).map(function (x) { return x.what + ' ' + x.size; }).join(', ') : '') },
    fits: { ok: op.open && s[0] >= 0 && s[2] <= op.win[0] && s[1] >= 0 && s[3] <= op.win[1] && op.body.wide <= 0 && op.out.length === 0 && op.body.view >= 200,
            detail: m.size + ': the sheet from x ' + s[0] + ' to ' + s[2] + ' and y ' + s[1] + ' to ' + s[3] + ' of ' + op.win.join(' x ') + '; its words ' + (op.body.wide > 0 || op.out.length ? 'RUN OUT of their box (' + op.out.slice(0, 2).join('; ') + ')' : 'no wider than their box') + ', ' + op.body.view + ' px of them in view' },
    errors: { ok: m.errors.length === 0, detail: m.errors.slice(0, 2).join(' | ') }
  };
}

/* ---- PILL: the Patterns pill's word on a phone ---------------------------------------------- */
async function pill(env, size, quick, routes) {
  var st = {}; st[KEY] = quick ? { quick: quick } : {};
  var t = await env.open({ viewport: { width: size[0], height: size[1] }, storage: st, routes: routes }), m = { size: size.join(' x '), quick: quick || 'as they come' };
  try {
    await sleep(500);
    Object.assign(m, await t.eval(function () {
      function box(el) { var r = el.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(function (v) { return Math.round(v * 10) / 10; }); }
      var p = document.getElementById('pill-patterns'), w = p.querySelector('.pat-word'), d = document.getElementById('durations'), c = document.getElementById('pill-custom'), panel = document.querySelector('#hud-bottom .panel');
      var ws = getComputedStyle(w), wb = box(w), at = document.elementFromPoint((wb[0] + wb[2]) / 2, (wb[1] + wb[3]) / 2);
      return { word: { text: w.textContent.trim(), display: ws.display, visibility: ws.visibility, size: parseFloat(ws.fontSize), box: wb, onTop: !!at && p.contains(at) },
               pill: box(p), six: Array.prototype.map.call(d.querySelectorAll('.pill'), box), row: box(d), custom: box(c), panel: box(panel), actions: box(document.getElementById('actions')),
               order: Array.prototype.map.call(document.getElementById('duration-row').children, function (e) { return e.id; }),
               scroll: d.scrollWidth - d.clientWidth, win: [window.innerWidth, window.innerHeight] };
    }));
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
function pillOk(m) {
  var w = m.word, p = m.pill, c = m.custom, pn = m.panel, low = Math.max.apply(null, m.six.map(function (b) { return b[3]; }));
  var seen = w.display !== 'none' && w.visibility === 'visible' && w.box[2] - w.box[0] >= 30 && w.box[3] - w.box[1] >= 10 && w.onTop && w.text === 'Patterns' && w.size >= 12;
  var ownLine = p[1] >= low && p[1] >= c[3] && p[3] <= m.actions[1] + 0.5 && p[0] >= pn[0] && p[2] <= pn[2];
  var whole = m.six.length === 6 && m.six.every(function (b) { return b[0] >= m.row[0] - 0.5 && b[2] <= m.row[2] + 0.5 && b[2] <= c[0] + 0.5; }) && c[2] <= pn[2] + 0.5 && c[0] >= pn[0] && m.scroll <= 0 &&
              pn[0] >= 0 && pn[2] <= m.win[0] && pn[3] <= m.win[1];
  return {
    order: { ok: m.order.join(' ') === 'durations pill-custom pill-patterns' && c[1] < p[1], detail: m.size + ': the page has ' + m.order.join(', ') + '; to the eye Custom at y ' + c[1] + ' and Patterns at ' + p[1] },
    word: { ok: seen && ownLine && m.errors.length === 0,
            detail: m.size + ', ' + m.quick + ': the word "' + w.text + '" ' + (w.display === 'none' ? 'NOT SHOWN' : Math.round(w.box[2] - w.box[0]) + ' x ' + Math.round(w.box[3] - w.box[1]) + ' px at ' + w.size + ' px') +
                    '; the pill from y ' + p[1] + ' to ' + p[3] + ' and x ' + p[0] + ' to ' + p[2] + ' (the six end at y ' + low + ', Custom at ' + c[3] + '; the buttons begin at ' + m.actions[1] + '; the bar from x ' + pn[0] + ' to ' + pn[2] + ')' +
                    (ownLine ? '' : ': NOT ON A LINE OF ITS OWN inside the bar') + ' ' + m.errors.slice(0, 2).join(' | ') },
    fits: { ok: whole, detail: m.size + ', ' + m.quick + ': the six from x ' + (m.six[0] ? m.six[0][0] : '?') + ' to ' + (m.six[5] ? m.six[5][2] : '?') + ', Custom from ' + c[0] + ' to ' + c[2] + ', the bar to ' + pn[2] + ' of ' + m.win[0] + '; ' + (m.scroll > 0 ? m.scroll + ' px TO SCROLL' : 'no scroll') }
  };
}

/* ---- ROOM: what the pill's line moved: the glow behind the glass, and Zen's note ---------------- */
var ROOMS = [[390, 844], [375, 667], [320, 568]], FLAT = [[844, 390], [1280, 800]];
// px: how far a pool's middle may stand from the part of the glass it lights. Before the bar grew (1.25.0) the farthest of
// the three was 16, 10 and 20 px off at the three sizes; with the glow left there and the glass gone up, 28, 47 and 54.
var POOL_FAR = 21, NOTE_CLEAR = 45;
/** The pools' middles and the swell's own, in px of the screen, under each look's rule, and the glass, out of Zen and in it; and Zen's note. */
async function room(env, size, routes) {
  var t = await env.open({ viewport: { width: size[0], height: size[1] }, routes: routes }), m = { size: size.join(' x ') };
  function read() {
    return t.eval(function () {
      var root = document.documentElement, was = root.getAttribute('data-look'), b = document.getElementById('breath'), am = document.getElementById('ambient'), H = window.innerHeight, hid = b.hidden;
      var r = document.getElementById('assembly').getBoundingClientRect(), n = document.getElementById('toast').getBoundingClientRect(), out = { looks: {}, H: H };
      function middles(el) {
        return getComputedStyle(el).backgroundImage.split('radial-gradient').slice(1, 4).map(function (g) {
          var at = /at 50% (?:calc\()?([\d.]+)%(?: ([-+]) ([\d.]+)px)?/.exec(g);
          return at ? Math.round((at[1] * H / 100 + (at[2] ? (at[2] === '-' ? -1 : 1) * at[3] : 0)) * 10) / 10 : null;
        });
      }
      b.hidden = false;
      ['dark', 'light', 'fade'].forEach(function (k) {
        root.setAttribute('data-look', k === 'light' ? 'light' : 'dark');
        root.classList.toggle('look-fade', k === 'fade');
        // (the breath's three in the page's order: upper bulb, lower bulb, neck; the room's: upper, lower, and the ground)
        out.looks[k] = { breath: middles(b), room: middles(am).slice(0, 2), origin: Math.round(parseFloat(getComputedStyle(b).transformOrigin.split(' ')[1]) * 10) / 10 };
      });
      root.classList.remove('look-fade');
      if (was) root.setAttribute('data-look', was); else root.removeAttribute('data-look');
      b.hidden = hid;
      out.glass = { up: r.top + r.height / 4, neck: r.top + r.height / 2, low: r.top + r.height * 3 / 4 };
      out.note = { shown: document.getElementById('toast').classList.contains('show'), text: document.getElementById('toast').textContent, top: n.top, bottom: n.bottom };
      out.zen = document.getElementById('app').classList.contains('zen');
      return out;
    });
  }
  try {
    await sleep(900);
    m.home = await read();
    // into Zen: how far the glass and the glow have gone, frame by frame
    m.way = await t.eval(function () {
      return new Promise(function (done) {
        var out = [], t0 = performance.now(), am = document.getElementById('ambient'), a = document.getElementById('assembly');
        function note() {
          var r = a.getBoundingClientRect(), at = /at 50% (?:calc\()?[\d.]+%(?: - ([\d.]+)px)?/.exec(getComputedStyle(am).backgroundImage), now = performance.now() - t0;
          out.push([Math.round(now), r.top + r.height / 2, at && at[1] ? +at[1] : 0]);
          return now;
        }
        note();                                         // (as they stood)
        document.getElementById('btn-zen').click();
        (function f() {
          var now = note();
          if (now < 1900) requestAnimationFrame(f); else done(out);
        })();
      });
    });
    m.zen = await read();
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
function roomOk(m) {
  function each(at) { return Object.keys(at.looks).map(function (k) { return [k, at.looks[k]]; }); }
  function off(at, k) { var l = k[1], g = at.glass; return [l.breath[0] - g.up, l.breath[2] - g.neck, l.breath[1] - g.low, l.room[0] - g.up, l.room[1] - g.low]; }
  function say(at) { return each(at).map(function (k) { return k[0] + ' ' + off(at, k).slice(0, 3).map(function (v) { return v.toFixed(1); }).join(' / ') + ' (the room\'s ' + off(at, k).slice(3).map(function (v) { return v.toFixed(1); }).join(' / ') + ')'; }).join(', '); }
  function shares(at) {
    return each(at).every(function (k) { var l = k[1]; return [l.breath[0], l.breath[2], l.breath[1], l.room[0], l.room[1], l.origin].every(function (v, i) { return Math.abs(v - [0.34, 0.49, 0.64, 0.34, 0.64, 0.49][i] * at.H) <= 0.2; }); });
  }
  var n = m.zen.note, gap = n.top - m.zen.glass.neck;
  // the share of the way each has gone, the glass's neck and the glow
  var w = m.way, a = w[0], z = w[w.length - 1], apart = 0, moving = 0;
  w.forEach(function (f) {
    var g = (f[1] - a[1]) / (z[1] - a[1]), l = 1 - f[2] / a[2];
    if (g > 0.1 && g < 0.9) moving++;
    apart = Math.max(apart, Math.abs(g - l));
  });
  return {
    step: { ok: moving >= 5 && apart <= 0.15 && a[2] > 5 && z[2] === 0,
            detail: moving + ' frames on the way; the glass and the glow never more than ' + Math.round(apart * 100) + ' % of it apart' },
    pools: { ok: !m.home.zen && each(m.home).every(function (k) { return off(m.home, k).every(function (v) { return Math.abs(v) <= POOL_FAR; }) && Math.abs(k[1].origin - k[1].breath[2]) <= 0.2; }) && m.errors.length === 0,
             detail: m.size + ', a pool\'s middle less the glass\'s upper bulb / neck / lower bulb, px: ' + say(m.home) + ' ' + m.errors.slice(0, 2).join(' | ') },
    zen: { ok: m.zen.zen && shares(m.zen) && each(m.zen).every(function (k) { return Math.abs(off(m.zen, k)[1]) <= 10; }), detail: 'in Zen: ' + say(m.zen) + (shares(m.zen) ? '; at 34, 49 and 64 % of the screen' : '; NOT at their shares of the screen') },
    home: { ok: shares(m.home), detail: m.size + ': ' + each(m.home).map(function (k) { return k[0] + ' ' + k[1].breath.join(' / '); }).join(', ') + ' of ' + m.home.H + ' px' },
    note: { ok: m.zen.zen && n.shown && /come back/.test(n.text) && gap >= NOTE_CLEAR && n.bottom < m.zen.H, detail: '"' + n.text + '" from y ' + n.top.toFixed(0) + ' to ' + n.bottom.toFixed(0) + ', the neck at ' + m.zen.glass.neck.toFixed(0) + ': ' + gap.toFixed(0) + ' px under it' + (n.shown ? '' : ' (NOT SHOWN)') }
  };
}

/* ---- LINES: where a tip breaks ---------------------------------------------------------------- */
var LINE_SIZES = [[844, 390], [667, 375], [568, 320], [320, 568]];
/** Every tip's words as they fall in lines in #tip, written into it by hand. */
async function lines(env, routes) {
  var m = { tips: [], errors: [] };
  for (var i = 0; i < LINE_SIZES.length; i++) {
    var t = await env.open({ viewport: { width: LINE_SIZES[i][0], height: LINE_SIZES[i][1] }, routes: routes });
    try {
      await sleep(400);
      var got = await t.eval(function (tips) {
        var el = document.getElementById('tip'), rg = document.createRange();
        el.hidden = false;
        return tips.map(function (text) {
          el.textContent = text;
          var node = el.firstChild, rows = [], re = /\S+/g, w;
          while ((w = re.exec(text))) {
            rg.setStart(node, w.index); rg.setEnd(node, w.index + w[0].length);
            var y = Math.round(rg.getBoundingClientRect().top);
            if (!rows.length || Math.abs(rows[rows.length - 1].y - y) > 4) rows.push({ y: y, words: [] });
            rows[rows.length - 1].words.push(w[0]);
          }
          return rows.map(function (r) { return r.words.join(' '); });
        });
      }, TIPS.concat(MOUSE_TIPS.filter(function (x) { return TIPS.indexOf(x) < 0; })));
      got.forEach(function (rows) { m.tips.push({ size: LINE_SIZES[i].join(' x '), rows: rows }); });
      m.errors = m.errors.concat(t.errors);
    } finally { await t.close(); }
  }
  return m;
}
function linesOk(m) {
  var broke = m.tips.filter(function (x) { return x.rows.length > 1; }), alone = broke.filter(function (x) { return x.rows.some(function (r) { return r.indexOf(' ') < 0; }); });
  function say(list) { return list.slice(0, 3).map(function (x) { return x.size + ' "' + x.rows.join(' / ') + '"'; }).join(', '); }
  return { even: { ok: m.tips.length === LINE_SIZES.length * 7 && broke.length >= 6 && alone.length === 0 && m.errors.length === 0,
                   detail: broke.length + ' of ' + m.tips.length + ' break: ' + (alone.length ? alone.length + ' WITH A WORD ALONE: ' + say(alone) : say(broke)) + ' ' + m.errors.slice(0, 2).join(' | ') } };
}

/* ---- TWICE: Escape pressed twice, from a sheet that Tune opens (three times from Sand engine, which About opens) ---- */
var TWICE = [['How it works', '#how-open', 'sheet-how', 2], ['About', '#about-open', 'sheet-about', 2], ['Sand engine', '#version-line', 'sheet-engine', 3], ['a quick duration\'s dial', '#quick button[data-quick="1"]', 'sheet-custom', 2]];
async function twice(env, routes) {
  var t = await env.open({ routes: routes }), m = { rows: [] };
  try {
    await sleep(500);
    for (var i = 0; i < TWICE.length; i++) {
      await tune.show(t, TWICE[i][1]);
      await t.page.tap(TWICE[i][1]);
      await sleep(800);
      var was = await t.eval(function (a) {
        var s = document.getElementById(a.id), open = !!s && !s.hidden && s.classList.contains('open');
        // (all in one turn of the page: no timer of its own can run between them)
        for (var n = 0; n < a.times; n++) (document.activeElement || document.body).dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', code: 'Escape', bubbles: true, cancelable: true }));
        return open;
      }, { id: TWICE[i][2], times: TWICE[i][3] });
      await sleep(900);
      m.rows.push(await t.eval(function (a) {
        var e = document.activeElement;
        return { what: a.what, opened: a.was, open: document.querySelectorAll('.sheet.open').length, scrim: !document.getElementById('scrim').hidden, focus: !e || e === document.body ? 'none' : e.id || e.className };
      }, { what: TWICE[i][0], was: was }));
    }
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
function twiceOk(m) {
  return { focus: { ok: m.rows.length === TWICE.length && m.rows.every(function (r) { return r.opened && r.open === 0 && !r.scrim && r.focus === 'btn-settings'; }) && m.errors.length === 0,
                    detail: m.rows.map(function (r) { return r.what + (r.opened ? '' : ' (NEVER OPENED)') + ': ' + (r.open || r.scrim ? 'A SHEET STILL OPEN' : 'all closed') + ', the focus on ' + (r.focus === 'none' ? 'NOTHING' : r.focus); }).join('; ') + ' ' + m.errors.slice(0, 2).join(' | ') } };
}

/* ---- the run -------------------------------------------------------------------------------- */
(async function main() {
  var s = new H.Suite('app-firstrun');
  var env = await H.start();
  var only = env.args.only ? env.args.only.split(',') : null;
  function want(n) { return !only || only.indexOf(n) >= 0; }
  function failing(v) { return Object.keys(v).filter(function (k) { return !v[k].ok; }); }
  /** A control: the same measure on a copy with one thing undone must fail the named part. */
  async function control(label, part, measure, verdict) {
    var v, why;
    try { v = verdict(await measure()); } catch (e) { why = 'the copy could not be measured: ' + String(e && e.message || e).split('\n')[0]; }
    var bad = v ? failing(v) : [], hit = v ? bad.indexOf(part) >= 0 : false;
    s.check('CONTROL ' + label, hit, why || (hit ? 'fails: ' + v[part].detail : 'PASSES; failing only ' + (bad.join(', ') || 'nothing')));
  }
  function copyOf(file, change, mode) { return function () { return launch(env, { mode: mode, open: { routes: [broken(env, file, change)] } }); }; }
  try {
    if (want('FIRST') || want('TAP') || want('SAID')) {
      var L = launchOk(await launch(env));
      if (want('FIRST')) {
        s.check('FIRST: with nothing saved a tip shows a moment after the app has opened: "' + TIPS[0] + '", on one line over the upper bulb, under the readout and clear of the bar, inside the window', L.shows.ok, L.shows.detail);
        s.check('FIRST: left alone it stays a few seconds (3 to 8) and goes by itself, and the next one comes', L.stays.ok, L.stays.detail);
        s.check('FIRST: the four come in their order, one at a time, and after the fourth none', L.order.ok, L.order.detail);
        s.check('FIRST: they are remembered as the first one shows (the setting hintTips), and the next launch shows none', L.once.ok, L.once.detail);
      }
      if (want('TAP')) s.check('TAP: a tip takes no tap: a finger on the tip itself starts the glass under it, the tip goes at that touch, and the next tap pauses the glass', L.tap.ok, L.tap.detail);
      if (want('SAID')) s.check('SAID: each tip is put into #toast, the polite status a screen reader reads out, as it shows; #toast is never shown for it, so the words are drawn once, in #tip, which is hidden from a screen reader', L.said.ok, L.said.detail);
      s.check('FIRST: no page or console errors', L.errors.ok, L.errors.detail);
      if (want('FIRST')) {
        await control('FIRST: a style sheet that stands the tip in the toast\'s place, over the bar', 'shows', copyOf('styles.css', add('#tip { top: auto !important; bottom: 150px !important; }'), 'first'), launchOk);
        await control('FIRST: a copy whose tips stay until a touch', 'stays', function () {
          return launch(env, { mode: 'stay', open: { routes: [broken(env, 'app.js', swap('    tip.timer = setTimeout(tipGo, TIP.stay);\n', ''))] } });
        }, launchOk);
        await control('FIRST: a copy with the second and third tips the other way round', 'order', copyOf('app.js', swap(
          "    'Drag a bulb to turn it, flick to spin',\n    'Spread two fingers for Zen: the glass alone',", "    'Spread two fingers for Zen: the glass alone',\n    'Drag a bulb to turn it, flick to spin',"), 'taps'), launchOk);
        await control('FIRST: a copy that does not keep that they were shown shows them at the next launch too', 'once', copyOf('app.js', swap(
          '    if (!tipsKept()) { tip.due = false; return; }      // (kept from here on: the next launch has none. Not kept: none at this one either)\n', ''), 'again'), launchOk);
      }
      if (want('TAP')) await control('TAP: a style sheet whose tip takes taps keeps the first one from the glass', 'tap', copyOf('styles.css', add('#tip { pointer-events: auto !important; }'), 'taps'), launchOk);
      if (want('SAID')) {
        await control('SAID: a copy that does not give #toast the words', 'said', copyOf('app.js', swap("    toastEl.textContent = msg;                         // said, not shown: the toast's live region reads it out\n", ''), 'first'), launchOk);
        await control('SAID: a copy that says them with a toast draws the words twice', 'said', copyOf('app.js', swap(
          "    toastEl.textContent = msg;                         // said, not shown: the toast's live region reads it out\n", '    toast(msg, TIP.stay);\n'), 'first'), launchOk);
      }
    }
    var once = function (measure) { var p = null; return function () { return p || (p = measure()); }; };
    var appCopy = function (change) { return { routes: [broken(env, 'app.js', change)] }; };
    if (want('KEYS')) {
      var K = keysOk(await keys(env));
      s.check('KEYS: a key that is no act on the app leaves a tip where it is: Tab and Shift+Tab, which move the focus, each modifier pressed alone, and a key with Control held', K.stays.ok, K.stays.detail);
      s.check('KEYS: a key that is an act, or may be, sends it off at once: Escape, which does nothing else to a waiting glass, and a letter', K.goes.ok, K.goes.detail);
      await control('KEYS: a copy whose tip goes at any key (as it first did) loses it at Tab', 'stays', function () {
        return keys(env, appCopy(swap('function (e) { if (tipKey(e)) tipGo(); }', 'function () { tipGo(); }')));
      }, keysOk);
      await control('KEYS: a copy whose tip no key sends off', 'goes', function () {
        return keys(env, appCopy(swap('function (e) { if (tipKey(e)) tipGo(); }', 'function () {}')));
      }, keysOk);
    }
    if (want('AWAY')) {
      var A = awayOk(await away(env));
      s.check('AWAY: a tip that shows as the app goes out of sight is taken from the page at once, and no tip shows while the app is away (7 s: longer than a tip\'s stay and the pause after it)', A.unseen.ok, A.unseen.detail);
      s.check('AWAY: back in sight the tip that was not seen comes again, stays its time (3 to 8 s) and goes by itself, and the second follows', A.again.ok, A.again.detail);
      var untold = once(function () { return away(env, appCopy(swap('    tipAway(away);                     // (a tip of the first launch that showed as the app went was not seen: it comes again)\n', ''))); });
      await control('AWAY: a copy whose tips are not told that the app went leaves the tip to run out unseen, and shows the next to nobody', 'unseen', untold, awayOk);
      await control('AWAY: ... and has the second tip waiting on return, the first counted as shown', 'again', untold, awayOk);
    }
    if (want('BLOCKED')) {
      var B1 = blockedOk(await blocked(env, 'reach')), B2 = blockedOk(await blocked(env, 'write'));
      s.check('BLOCKED: where the storage cannot be reached at all (localStorage itself throws) no tip is shown, at the first launch or at the next; the way to "How it works" is in Tune all the same, and nothing fails', B1.none.ok, B1.none.detail);
      s.check('BLOCKED: ... and none where the storage reads and takes no save', B2.none.ok, B2.none.detail);
      await control('BLOCKED: a copy that shows the tips whether their setting was kept or not shows them at every launch', 'none', function () {
        return blocked(env, 'reach', appCopy(swap('    if (save()) return true;\n', '    save(); return true;\n')));
      }, blockedOk);
    }
    if (want('WAITS')) {
      var W = waitsOk(await waits(env, ['sheet', 'toast', 'zen']));
      s.check('WAITS: while a sheet is open (Tune, opened with the first tip showing and left open 4 s) no tip shows; closed by Escape, the second comes', !!W.sheet && W.sheet.ok, W.sheet ? W.sheet.detail : 'not reached');
      s.check('WAITS: a note of the app\'s own takes a showing tip\'s place: the tip is gone as the note comes (Breathing pace switched on with no touch)', !!W.place && W.place.ok, W.place ? W.place.detail : 'not reached');
      s.check('WAITS: ... and the next tip waits until the note has gone: none shows with it, and the third comes after it', !!W.holds && W.holds.ok, W.holds ? W.holds.detail : 'not reached');
      s.check('WAITS: in Zen (6.5 s, longer than Zen\'s own note keeps a tip waiting) no tip shows; Zen left by Escape, the fourth comes', !!W.zen && W.zen.ok, W.zen ? W.zen.detail : 'not reached');
      s.check('WAITS: no page or console errors', W.errors.ok, W.errors.detail);
      var HELD = "    return !!sheetOpen || !!grab || pinch.on || tip.away || app.classList.contains('zen') || performance.now() < toastUntil;";
      var never = once(function () { return waits(env, ['sheet', 'zen'], appCopy(swap(HELD, '    return false;'))); });
      await control('WAITS: a copy whose tips never wait (tipHeld answers false) shows one over the open sheet', 'sheet', never, waitsOk);
      await control('WAITS: ... and one in Zen', 'zen', never, waitsOk);
      await control('WAITS: a copy whose tips wait for everything but a sheet', 'sheet', function () {
        return waits(env, ['sheet'], appCopy(swap(HELD, HELD.replace('!!sheetOpen || ', ''))));
      }, waitsOk);
      await control('WAITS: a copy whose tips wait for everything but Zen shows one there once Zen\'s note has gone', 'zen', function () {
        return waits(env, ['zen'], appCopy(swap(HELD, HELD.replace("app.classList.contains('zen') || ", ''))));
      }, waitsOk);
      var TOAST_HOLD = '    toastUntil = performance.now() + (ms || 2200) + 400;\n', TOAST_GO = '    if (tip && tip.on) tipGo();\n';
      var deaf = once(function () { return waits(env, ['toast'], appCopy(swap(TOAST_HOLD + TOAST_GO, ''))); });
      await control('WAITS: a copy whose toast() has neither of its two lines for the tips leaves the tip under the note', 'place', deaf, waitsOk);
      await control('WAITS: ... and so a tip shows with the note', 'holds', deaf, waitsOk);
      await control('WAITS: a copy whose toast() sends the tip off and holds nothing back shows the next tip with the note', 'holds', function () {
        return waits(env, ['toast'], appCopy(swap(TOAST_HOLD, '')));
      }, waitsOk);
    }
    if (want('MOUSE')) {
      var mouseOk = function (m) { return launchOk(m, MOUSE_TIPS); };
      var mm = await launch(env, { mode: 'taps', fine: true }), M = mouseOk(mm);
      s.check('MOUSE: where the pointer is a mouse the four are a mouse\'s: "' + MOUSE_TIPS[0] + '", the same second, "' + MOUSE_TIPS[2] + '" and "' + MOUSE_TIPS[3] + '"',
              M.order.ok && mm.first.coarse === false && M.errors.ok, '(pointer: coarse) ' + mm.first.coarse + '; ' + M.order.detail + ' ' + M.errors.detail);
      await control('MOUSE: a copy that tells a mouse to spread two fingers', 'order', function () {
        return launch(env, { mode: 'taps', fine: true, open: { routes: [broken(env, 'app.js', swap("    'Double-click beside the glass for Zen',", "    'Spread two fingers for Zen: the glass alone',"))] } });
      }, mouseOk);
    }
    if (want('UPDATE')) {
      var U = updatingOk(await updating(env));
      s.check('UPDATE: a save from before the setting (someone who updates the app) is shown no tip; the save then says they were shown, and keeps its volume, its tab of Tune and its duration', U.none.ok, U.none.detail);
      await control('UPDATE: a store that takes a save without the setting for a new install shows its owner the tips', 'none', function () {
        return updating(env, { routes: [broken(env, 'app/settings.js', swap("    { id: 'hintTips', default: false,\n      from: function () { return true; } }", "    { id: 'hintTips', default: false }"))] });
      }, updatingOk);
    }
    if (want('REDUCE')) {
      var R = reducedOk(await reduced(env));
      s.check('REDUCE: with Reduce Motion a tip appears and goes where it stands: its box never moves, and it is whole or not there, never half seen', R.still.ok, R.still.detail);
      await control('REDUCE: a style sheet without the rule for Reduce Motion lets it rise and fade', 'still', function () {
        return reduced(env, { routes: [broken(env, 'styles.css', swap('  #tip, #tip.show { transform: translate(-50%, -50%); transition: none; }', ''))] });
      }, reducedOk);
    }
    if (want('HOW')) {
      var hw = howOk(await how(env));
      s.check('HOW: the button "' + HOW_NAME + '", in view at the foot of the Settings tab, which is, in this order under the quick durations, this link, the way to the About sheet and the reset link, and nothing more; until it is tapped the sheet is put away', hw.link.ok, hw.link.detail);
      s.check('HOW: one tap opens the sheet in Tune\'s place: a dialog named "' + HOW_NAME + '" with its close button, the darker scrim behind it, the focus on the close button, the words at their top, the glass as it was; it holds no link out of the app', hw.opens.ok, hw.opens.detail);
      s.check('HOW: it names, each in a paragraph of its own: what the glass is for; a tap, a drag by a bulb, a flick and a catch; a tap on the time; Patterns; that the screen stays on, and what the side button does to the bowl; Breathing pace and Real motion, with where Tune has them; two fingers and the Zen button, and the way back', hw.names.ok, hw.names.detail);
      s.check('HOW: it names nothing that only the classic sand does (the app comes with Real sand)', hw.plain.ok, hw.plain.detail);
      s.check('HOW: the words can be read with the keys: they are longer than the sheet, one Tab from the close button is on them (a document, named by the title), and End takes them to their foot', hw.reads.ok, hw.reads.detail);
      s.check('HOW: Escape, and the close button, each bring Tune back as it was left (the Settings tab, at its foot, its light scrim) with the focus on the link; opened again the sheet is at its top', hw.back.ok, hw.back.detail);
      s.check('HOW: the link and the sheet\'s close button each take a tap over 44 px or more, across and up and down', hw.reach.ok, hw.reach.detail);
      s.check('HOW: every word of the sheet, and the link that opens it, is 4.5 to 1 or more against the sheet in the dark look (over the page, and over black or white behind its blur), none under 12 px', hw.ink.ok, hw.ink.detail);
      s.check('HOW: no page or console errors', hw.errors.ok, hw.errors.detail);
      var hl = howOk(await how(env, { size: [320, 568], look: 'light', upTo: 'opened' }));
      s.check('HOW: at 320 x 568 the sheet is in the window and no word runs out of it sideways', hl.fits.ok, hl.fits.detail);
      s.check('HOW: ... and there, in the light look, every word and the link are 4.5 to 1 or more, none under 12 px', hl.ink.ok && hl.errors.ok, hl.ink.detail + ' ' + hl.errors.detail);
      // the controls: the walk on a copy with one thing undone (two or three where they are apart: each named part must fail)
      var howCopy = function (file, change, o) { return once(function () { return how(env, Object.assign({ open: { routes: [broken(env, file, change)] } }, o || {})); }); };
      await control('HOW: a page whose way in is a line of words, no button', 'link', howCopy('index.html',
        swap('<button id="how-open" class="quiet-link about-link" type="button" aria-haspopup="dialog">How it works</button>', '<p id="how-open" class="quiet-link about-link">How it works</p>'), { upTo: 'opened' }), howOk);
      await control('HOW: a copy whose Settings tab ends with a line of the page\'s measures', 'link', howCopy('app.js',
        swap('    ask();\n    // a worker that takes over meanwhile', '    ask();\n    var ml = document.createElement(\'p\'); ml.id = \'measures-line\'; ml.className = \'colophon\'; ml.hidden = true; $(\'panel-time\').appendChild(ml);\n    // a worker that takes over meanwhile'), { upTo: 'opened' }), howOk);
      var words = howCopy('index.html', function (src) {
        return swap('      <p data-how="catch"><b>Catch</b> it: touch the glass while it moves and it stops under your finger.</p>\n', '')(swap('the bowl rings only when you come back', 'the bowl rings all the same')(
          swap('lean the phone and the sand leans', 'shake the phone and the sand leaps')(
            swap(' class="sheet-body about-body how-body" role="document" tabindex="0"', ' class="sheet-body about-body how-body" role="document"')(src))));
      }, { upTo: 'read' });
      await control('HOW: a page that leaves the catch out, and has the bowl ring on a locked phone', 'names', words, howOk);
      await control('HOW: ... and tells its reader to shake the phone', 'plain', words, howOk);
      await control('HOW: ... and whose words cannot take the focus (no tabindex on them)', 'reads', words, howOk);
      await control('HOW: a copy that does not bring Tune back when the sheet closes', 'back', howCopy('app.js', swap('    if (el === sheetHow && !instant) {', '    if (false) {')), howOk);
      var styled = howCopy('styles.css', add('#how-open { min-height: 0 !important; }\n#how-open::before, #sheet-how .sheet-close::before { content: none !important; }\n.how-body h3 { color: rgba(236, 231, 223, 0.3) !important; }'), { upTo: 'opened' });
      await control('HOW: a style sheet that leaves the link and the close button as they are drawn has them under 44 px', 'reach', styled, howOk);
      await control('HOW: ... and with the headings in a pale ink they are under 4.5 to 1', 'ink', styled, howOk);
      await control('HOW: a style sheet whose paragraphs do not wrap runs out of the sheet at 320 px', 'fits',
        howCopy('styles.css', add('.how-body p { white-space: nowrap; }'), { size: [320, 568], look: 'light', upTo: 'opened' }), howOk);
    }
    if (want('PILL')) {
      var SIZES = [[390, 844], [320, 568]], QUICKS = [null, '99,99,99,99,99,99'];
      for (var si = 0; si < SIZES.length; si++) for (var qi = 0; qi < QUICKS.length; qi++) {
        var P = pillOk(await pill(env, SIZES[si], QUICKS[qi]));
        s.check('PILL: at ' + SIZES[si].join(' x ') + ', the six ' + (QUICKS[qi] ? 'all of 99' : 'as they come') + ': the Patterns pill shows its word, 12 px or more, on a line of its own under the six and Custom and over the buttons, inside the bar', P.word.ok, P.word.detail);
        s.check('PILL: ... and the six and Custom are whole in the bar, with no scroll', P.fits.ok, P.fits.detail);
        if (!qi) s.check('PILL: ... and the page has them in the order they are seen in: the six, Custom, Patterns', P.order.ok, P.order.detail);
      }
      await control('PILL: a style sheet that hides the word on a phone\'s bar (as in 1.25.0)', 'word', function () {
        return pill(env, [390, 844], null, [broken(env, 'styles.css', add('@container (max-width: 619px) { #duration-row .pill-patterns .pat-word { display: none !important; } }'))]);
      }, pillOk);
      var inRow = once(function () { return pill(env, [320, 568], '99,99,99,99,99,99', [broken(env, 'styles.css', swap('  #duration-row .pill-patterns { flex: 1 0 100%; margin-bottom: 9px; }\n', ''))]); });
      await control('PILL: a style sheet that keeps the pill, with its word, in the row of the six', 'word', inRow, pillOk);
      await control('PILL: ... where at 320 px six of 99 and Custom no longer fit', 'fits', inRow, pillOk);
      await control('PILL: a style sheet that draws Custom under Patterns, against the page\'s order', 'order', function () {
        return pill(env, [390, 844], null, [broken(env, 'styles.css', add('@container (max-width: 619px) { #duration-row .pill-custom { order: 1; } }'))]);
      }, pillOk);
    }
    if (want('ROOM')) {
      for (var ri = 0; ri < ROOMS.length; ri++) {
        var RM = roomOk(await room(env, ROOMS[ri]));
        s.check('ROOM: at ' + ROOMS[ri].join(' x ') + ' the pools of the room\'s glow and of the breathing glow stand by the glass\'s bulbs and neck (' + POOL_FAR + ' px at most), and the swell grows from the neck: in the dark look, the light, and the fade between them', RM.pools.ok, RM.pools.detail);
        s.check('ROOM: ... in Zen, where the glass has the screen, they stand where the screen has them, the neck\'s by the neck', RM.zen.ok, RM.zen.detail);
        if (!ri) s.check('ROOM: ... and on the way into Zen they go with the glass, at no moment more than 15 % of the way apart', RM.step.ok, RM.step.detail);
        s.check('ROOM: ... and Zen\'s note stands ' + NOTE_CLEAR + ' px or more under the glass\'s neck', RM.note.ok, RM.note.detail);
      }
      for (var fi = 0; fi < FLAT.length; fi++) {
        var FL = roomOk(await room(env, FLAT[fi]));
        s.check('ROOM: at ' + FLAT[fi].join(' x ') + ', where the pill\'s line moves no glass, the pools stand where they always stood: 34, 49 and 64 % of the screen', FL.home.ok, FL.home.detail);
      }
      await control('ROOM: a style sheet whose glow stays where it stood before the bar grew', 'pools', function () {
        return room(env, [390, 844], [broken(env, 'styles.css', add('#ambient { --lift: 0px !important; }'))]);
      }, roomOk);
      await control('ROOM: a style sheet whose light look alone keeps its pools there', 'pools', function () {
        return room(env, [320, 568], [broken(env, 'styles.css', add('html[data-look="light"] #breath { --lift: 0px; }'))]);
      }, roomOk);
      await control('ROOM: a style sheet that lifts the glow in Zen too', 'zen', function () {
        return room(env, [390, 844], [broken(env, 'styles.css', swap('#app.zen #ambient { --lift: 0px; transition: background 0.9s var(--ease), --lift 1.4s var(--sine); }\n', ''))]);
      }, roomOk);
      await control('ROOM: a style sheet whose glow jumps to its place in Zen', 'step', function () {
        return room(env, [390, 844], [broken(env, 'styles.css', add('#ambient, #app.zen #ambient { transition: none; }'))]);
      }, roomOk);
      await control('ROOM: a style sheet that lifts it on a phone on its side too', 'home', function () {
        return room(env, [844, 390], [broken(env, 'styles.css', swap('@media (orientation: landscape) and (max-height: 520px) { #ambient { --lift: 0px; } }\n', ''))]);
      }, roomOk);
      await control('ROOM: a style sheet with one height for the note on every phone lays it on the neck at 320 x 568', 'note', function () {
        return room(env, [320, 568], [broken(env, 'styles.css', add('@media (max-width: 899px) { #toast, #app.zen #toast { bottom: calc(var(--sab) + 221px); } }'))]);
      }, roomOk);
    }
    if (want('LINES')) {
      var LN = linesOk(await lines(env));
      s.check('LINES: where a tip must break (a phone on its side, a narrow one) no line of it is a single word: every tip, a finger\'s and a mouse\'s, at ' + LINE_SIZES.map(function (z) { return z.join(' x '); }).join(', '), LN.even.ok, LN.even.detail);
      await control('LINES: a style sheet that breaks a tip wherever the line is full leaves a word alone', 'even', function () {
        return lines(env, [broken(env, 'styles.css', add('#tip { text-wrap: wrap; }'))]);
      }, linesOk);
    }
    if (want('TWICE')) {
      var TW = twiceOk(await twice(env));
      s.check('TWICE: Escape pressed twice with nothing between (three times from Sand engine, which gives About back first), from each sheet that Tune opens (' + TWICE.map(function (x) { return x[0]; }).join(', ') + '), closes it and Tune, and the focus is on the Tune button, as at an ordinary pace', TW.focus.ok, TW.focus.detail);
      await control('TWICE: a copy that lets the closed sheet\'s focus come after all loses it', 'focus', function () {
        return twice(env, [broken(env, 'app.js', swap('    clearTimeout(sheetFocus);                          // (closed before it had the focus: a hidden sheet is given none)\n', ''))]);
      }, twiceOk);
    }
  } catch (e) {
    s.check('the suite ran', false, String(e && e.stack || e).split('\n').slice(0, 3).join(' '));
  } finally {
    await env.close();
  }
  s.done();
})();
