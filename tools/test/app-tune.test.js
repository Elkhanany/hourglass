#!/usr/bin/env node
/*
 * The new Tune, in the app: four tabs, Sand · Glass · Sound · Settings, at one height (settings
 * design 2 and 3; round 1, step 3).
 *
 *   PANELS    one panel shown at a time, from the boot on; a tap on a tab shows its panel and
 *             no other; everything that can be set in Tune is in one of the four panels
 *   REMEMBER  the tab last shown is saved (tuneTab) and Tune opens on it, from its top: after
 *             a close, and after the page is loaded again; a tab shown again starts at its top;
 *             a saved name that is no tab comes up as Sand
 *   PLACE     the tab row and the close button stand at the same place on all four tabs, at
 *             390 × 844, 375 × 667 and 430 × 932; a tab that scrolls (under a finger, and to
 *             its end) leaves them, the sheet and the page where they were
 *   TOP       the sheet's top edge is 44 px under the glass's neck at those three sizes (430,
 *             341 and 477 px down: 24 px higher than to 1.25.0, the bar being a line taller for
 *             the Patterns pill and the glass standing higher over it), again once the frame is
 *             switched off (the glass sits larger) and when the window changes size; its lower
 *             edge is the screen's
 *   TARGET    each tab takes a tap 3 px above and 3 px below its drawn box (at 393 × 852 and
 *             320 × 568), and its reach covers neither the close button, the gap to the next
 *             tab, nor the rows under the tab row
 *   SIDE      a phone on its side keeps the old limit, 28 px from the top, on every tab
 *   FLOOR     a very short screen still gets 220 px of sheet
 *   SCRIM     behind Tune the scrim is light (0.2), behind the custom sheet as it was (0.5); a
 *             tap on it above the sheet closes Tune and does not start the glass
 *   ARIA      what a screen reader meets: a dialog named Tune, a tablist of four tabs, each
 *             with its panel and named by it, one selected and alone in the tab order
 *   KEYS      with the focus on a tab the arrows (round the ends), Home and End show and save
 *             the tab they move to and take the focus there, without a buzz; elsewhere they do
 *             nothing; Escape closes
 *   RADIOS    the radio groups are the ones on a list, by name; every radio group is one Tab stop, its checked option; in a group the arrows (round
 *             the ends), Home and End move the focus and choose, saving what a tap saves (Tune's
 *             groups, and the durations under the glass)
 *   REACH     lib/tune.js, which every suite reaches a control through, brings what stands in the
 *             About sheet within reach too, and Tune's own controls after it
 *   FOCUS     with a keyboard the focus stays in an open sheet: Tab twenty times and Shift+Tab
 *             twenty times from the close button never leave Tune (on the Sand and the Settings
 *             tab) nor the custom-duration sheet, and go round from the last control to the
 *             first and back
 *   HAPTIC    on an iPhone's shape every button and switch row of all four panels, the tabs
 *             and the reset link carry their haptic label from the boot, before Tune is ever
 *             opened, and still with it open and shapes looked at; a tab's tap and the link's taps tick
 *   TOAST     said while Tune is open, a toast sits just above the sheet, 4 px clear of it, and
 *             goes with it
 *   RESET     "Reset look and sound": the first tap only asks (and goes on asking, 5 s later too, until
 *             another tab is shown, the Settings tab's own button is tapped, Tune is closed or About is
 *             opened from it; a double tap is one tap, as the question and as the answer, also where the
 *             answer's own work holds the page and the second tap is handled late, by the haptic label too; an
 *             answer is made 0.4 s or more after the question was drawn and after the last tap refused, so two
 *             taps on a page held up, before the first is handled or after it, only ask, and so do a burst of
 *             taps and a key held down); the second puts back the seventeen settings it names and no other (the sand
 *             and its finish among them, the background, the Sand and Bowl levels, how often the bowl rings, the fade before
 *             the end, Surround (off, its water moving) and During a rest; the custom sand's colour is kept, and so is Play in silent mode), tells the
 *             engines what differed and nothing else, in order, rings no bowl, says so above the
 *             sheet, and loads nothing again; the first tap's question is said to a screen reader
 *             through a polite status drawn nowhere, emptied when the question is taken back or answered
 *   SPATIAL   the Sound tab's row "Surround for headphones", above "Play in silent mode": a
 *             switch, off as the app comes; it saves spatial alone, tells the sound engine setDrift
 *             then setSpatial (the glass's arrival asked for as it goes on), and the stage comes in
 *             and is taken down by itself; the line about AirPods shows, and describes the switch,
 *             only while it is on; a reload comes up as saved. A save of 1.23.0 with the stage on
 *             moves; a saved Around stands still, after off and on too; Off saved over an old
 *             Around moves once it is on. With Reduce Motion the engine is told still, each way as
 *             it changes, and nothing of it is saved (Reset puts the row back: RESET)
 *   HINT      at 393 × 852: a tab with more below shows it (its rows fade into the sheet's lower
 *             edge, a small chevron under them) from the moment it is shown at its top, and not
 *             once it is scrolled to its end (since 1.15.0 every tab has more below at its top,
 *             Glass too, with its shapes above the frame); a tab scrolled
 *             from its top fades its rows out under the tab row; neither edge takes a tap (a
 *             finger on the hint reaches the row under it) or is read out, and neither moves the
 *             sheet, the tab row or any row from where they were at 122a7fd; rows that appear or
 *             go by themselves ("Your colour"; and no line at the Sand tab's foot, in any state,
 *             from 1.22.1) keep it right; with reduced motion they
 *             appear and go without a fade
 *   ABOUT     "About": a button at the foot of the Settings tab, between the ways to "How it works" and to the
 *             reset (44 px tall; until its first tap the page holds no link); one tap opens a sheet in
 *             Tune's place, a dialog with the focus on its close button. Its first block is in the page from
 *             the start: the app's name, the version line (a button), what that opens, and the count of the
 *             grains. The sheet says
 *             and the page's own version, the licence in one sentence, where the source is and the
 *             tag "v" and that version, and shows the notices of realsand/LICENSES.md word for
 *             word; the words scroll with the keys and can be selected (a long press on them is
 *             left to the browser); Tab stays in the sheet;
 *             Escape and the close button bring Tune back at the Settings tab's foot, the focus on the
 *             link (also in a browser that forgets a hidden sheet's scroll); the sheet is built
 *             once; with the network off it shows the same and the page asks for nothing; the
 *             source's address is the page's one link, to the repository's own page, and a tap
 *             opens it in a page of its own while the app stays as it is; a sheet on its way down
 *             takes no tap on it, and put away it has no box; at 320 x 568 in both looks nothing
 *             runs out of the sheet and every word is 4.5 to 1 or more; on an iPhone's shape the
 *             link ticks
 *
 * Every check has its control: the same measurements on a copy of the app with that one thing
 * broken (a rule more in the style sheet, a listener more after app.js, an attribute changed in
 * the page), which must fail the check. The copy is handed to the page in place of the file it
 * stands for; nothing is written, and the tree served is the app as it ships.
 *
 * Controls are reached through lib/tune.js, which finds a control's tab from the page.
 *
 *   node tools/test/app-tune.test.js [--port <n>] [--root <dir>] [--only <case>]
 */
'use strict';
var fs = require('fs'), path = require('path');
var H = require('./stubs/harness.js');
var tune = require('./lib/tune.js');
var trace = require('./lib/trace.js');
var sleep = H.sleep;

var KEY = 'hourglass.settings.v1';
var TABS = ['sand', 'glass', 'sound', 'time'], NAMES = ['Sand', 'Glass', 'Sound', 'Settings'];   // (Settings: its key is 'time', the name it had to 1.27.0)
var GAP = 44;                                        // the sheet's top edge under the neck (px)
var SIZES = [[390, 844], [375, 667], [430, 932]];
// the sheet's top as measured on the app (to 1.25.0: 454, 365 and 502; the Patterns pill's own line in the bar, 49 px, lifts the neck by half of that)
var TOP_AT = { '390 x 844': 430, '375 x 667': 341, '430 x 932': 477 };
var ASK = 'Reset look and sound', SURE = 'Tap again to reset them', DONE = 'Look and sound reset';
// what the reset puts back: a new install's values
var BACK = { theme: 'sahara', sand: 'sahara', finish: 'walnut', frame: true, layers: false, background: 'dark', volume: 0.8, character: 'asmr', ambience: 'none', ambienceLevel: 0.5, chime: true,
             sandLevel: 1, bowlLevel: 1, bowlRings: 'once', ambFade: 0, spatial: false, spatialDrift: true, restSound: 'soft' };
// (Surround is one of the seventeen the reset names, held in two records: the stage on, and whether its water moves)
var BACK_NAMED = 17;

/* ---- a copy with something broken, for a control ---------------------------------------- */
/** A route that hands the page a file of the tree with `change` made to it (text → text). */
function broken(env, file, change) {
  var src = fs.readFileSync(path.join(env.root, file), 'utf8'), out = change(src);
  if (out === src) throw new Error('app-tune: the control\'s change to ' + file + ' changed nothing');
  var type = /\.css$/.test(file) ? 'text/css' : /\.html$/.test(file) ? 'text/html' : 'text/javascript';
  var names = file === 'index.html' ? ['/', '/index.html'] : ['/' + file], origin = env.url.replace(/\/$/, '');
  return {
    url: function (u) { return u.origin === origin && names.indexOf(u.pathname) >= 0; },
    handler: function (route) { route.fulfill({ status: 200, contentType: type + '; charset=utf-8', body: out }); }
  };
}
function add(text) { return function (src) { return src + '\n' + text + '\n'; }; }
function swap(re, to) {
  return function (src) {
    var n = (src.match(new RegExp(re.source, 'g')) || []).length;
    if (n !== 1) throw new Error('app-tune: a control\'s text is in the file ' + n + ' times: ' + re.source);
    return src.replace(re, to);
  };
}
/** Code that runs once app.js has (a listener more, a button more), as a self-contained ES5 block. */
function after(fn) { return add(';(' + fn.toString() + ')();'); }
/** A script the page runs before any of its own (index.html's scripts are deferred; this one is not). */
function before(fn) { return add('<script>(' + fn.toString() + ')();</script>'); }

/* ---- reading the page -------------------------------------------------------------------- */
function saved(t) { return t.eval(function (k) { return JSON.parse(localStorage.getItem(k) || 'null'); }, KEY); }
function near(a, b, tol) { return Math.abs(a - b) <= tol; }
function same(a, b, tol) { return a.length === b.length && a.every(function (v, i) { return near(v, b[i], tol); }); }

/** The tabs and the panels as they are now. */
function look(t) {
  return t.eval(function () {
    var s = document.getElementById('sheet-settings'), tabs = window.__tune.tabs();
    var panels = Array.prototype.map.call(s.querySelectorAll('[role="tabpanel"]'), function (p) {
      var r = p.getBoundingClientRect();
      return { id: p.id, hidden: p.hidden, away: p.hidden || getComputedStyle(p).display === 'none', box: p.getClientRects().length > 0 && r.width > 0 && r.height > 0 };
    });
    var body = s.querySelector('.sheet-body');
    return {
      open: window.__tune.isOpen(), n: tabs.length, panels: panels.length,
      selected: tabs.filter(function (x) { return x.selected === 'true'; }).map(function (x) { return x.key; }),
      unselected: tabs.filter(function (x) { return x.selected === 'false'; }).length,
      inOrder: tabs.filter(function (x) { return x.tabindex === 0; }).map(function (x) { return x.key; }),
      panelOf: tabs.reduce(function (o, x) { o[x.key] = x.controls; return o; }, {}),
      on: panels.filter(function (p) { return !p.away; }).map(function (p) { return p.id; }),          // not put away
      drawn: panels.filter(function (p) { return p.box; }).map(function (p) { return p.id; }),         // on screen
      hidden: panels.filter(function (p) { return p.hidden; }).length,
      top: body ? body.scrollTop : -1,
      focus: document.activeElement ? document.activeElement.id || document.activeElement.className : ''
    };
  });
}
/** Does the page show this tab, and no other? */
function shows(L, key) {
  var p = L.panelOf[key];
  return L.n === 4 && L.panels === 4 && L.selected.join() === key && L.unselected === 3 && L.inOrder.join() === key &&
    L.on.join() === p && L.hidden === 3 && (!L.open || L.drawn.join() === p);
}
function brief(L) { return 'selected ' + (L.selected.join('+') || 'none') + ', shown ' + (L.on.join('+') || 'none') + (L.open ? ', on screen ' + (L.drawn.join('+') || 'none') : ''); }
/** A finger on a tab (by its name in the page), and the sheet at rest again. */
async function tapTab(t, key) {
  await t.page.tap('#sheet-settings [role="tab"][data-tab="' + key + '"]');
  await tune.rest(t);
}

/* ---- PANELS ------------------------------------------------------------------------------ */
async function panels(env, o) {
  var t = await env.open(o || {}), m = { each: [] };
  try {
    await sleep(600);
    m.boot = await look(t);
    m.loose = await t.eval(function () {
      // what a person can set or press in Tune, and is in no panel (the head's tabs and close button apart)
      var s = document.getElementById('sheet-settings');
      return Array.prototype.filter.call(s.querySelectorAll('.row, .slider-row, [role="radiogroup"], input, select, a, button:not(.sheet-close):not([role="tab"])'), function (el) {
        return !el.closest('[role="tabpanel"]');
      }).map(function (el) { return el.id || el.className || el.tagName; });
    });
    await tune.open(t);
    m.opened = await look(t);
    var order = [TABS[1], TABS[2], TABS[3], TABS[0], TABS[2]];
    for (var i = 0; i < order.length; i++) {
      await tapTab(t, order[i]);
      m.each.push({ key: order[i], look: await look(t) });
    }
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
function panelsOk(m) {
  var bad = m.each.filter(function (e) { return !shows(e.look, e.key); });
  return {
    boot: { ok: !m.boot.open && shows(m.boot, 'sand') && shows(m.opened, 'sand'), detail: 'closed: ' + brief(m.boot) + '; opened: ' + brief(m.opened) },
    taps: { ok: bad.length === 0 && m.each.length === 5, detail: bad.length ? 'after a tap on ' + bad[0].key + ': ' + brief(bad[0].look) : m.each.map(function (e) { return e.key; }).join(', ') + ': each alone' },
    loose: { ok: m.loose.length === 0, detail: m.loose.join(', ') },
    errors: { ok: m.errors.length === 0, detail: m.errors.slice(0, 2).join(' | ') }
  };
}

/* ---- REMEMBER ---------------------------------------------------------------------------- */
async function remember(env, o) {
  var t = await env.open(o || {}), m = {};
  function scrollTo(px) { return t.eval(function (y) { var b = document.querySelector('#sheet-settings .sheet-body'); b.scrollTop = y; return b.scrollTop; }, px); }
  try {
    await sleep(600);
    await tune.open(t);
    await tapTab(t, 'sound');
    m.saved1 = (await saved(t)).tuneTab;
    m.scrolled1 = await scrollTo(150);
    await tune.close(t);
    m.closed = await look(t);
    await tune.open(t);
    m.reopened = await look(t);
    // another tab and back: from its top
    await tapTab(t, 'time');
    m.scrolled2 = await scrollTo(90);
    await tapTab(t, 'sound');
    m.back = await look(t);
    await scrollTo(150);
    await tapTab(t, 'sound');                          // the tab already shown
    m.again = await look(t);
    m.saved2 = (await saved(t)).tuneTab;
    await tune.close(t);
    await t.reload();
    await sleep(600);
    m.loaded = await look(t);
    m.saved3 = (await saved(t)).tuneTab;
    await tune.open(t);
    m.loadedOpen = await look(t);
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
function rememberOk(m) {
  return {
    close: { ok: m.saved1 === 'sound' && m.scrolled1 > 100 && shows(m.closed, 'sound') && shows(m.reopened, 'sound') && m.reopened.top === 0,
             detail: 'saved "' + m.saved1 + '", scrolled ' + m.scrolled1 + ' px; closed: ' + brief(m.closed) + '; opened again: ' + brief(m.reopened) + ' at ' + m.reopened.top + ' px' },
    top: { ok: m.scrolled2 > 50 && shows(m.back, 'sound') && m.back.top === 0 && shows(m.again, 'sound') && m.again.top === 0 && m.saved2 === 'sound',
           detail: 'Settings scrolled ' + m.scrolled2 + ' px; back on Sound at ' + m.back.top + ' px; tapped again at ' + m.again.top + ' px' },
    reload: { ok: m.saved3 === 'sound' && !m.loaded.open && shows(m.loaded, 'sound') && shows(m.loadedOpen, 'sound') && m.loadedOpen.top === 0,
              detail: 'saved "' + m.saved3 + '"; loaded: ' + brief(m.loaded) + '; opened: ' + brief(m.loadedOpen) },
    errors: { ok: m.errors.length === 0, detail: m.errors.slice(0, 2).join(' | ') }
  };
}
/** A saved tab that is none: the page comes up on Sand. */
async function rememberBad(env) {
  var out = [];
  for (var v of ['lagoon', 3, '']) {
    var t = await env.open({ storage: { 'hourglass.settings.v1': { tuneTab: v } } });
    try { await sleep(400); var L = await look(t); out.push({ v: v, ok: shows(L, 'sand') && t.errors.length === 0, detail: JSON.stringify(v) + ': ' + brief(L) }); } finally { await t.close(); }
  }
  return out;
}

/* ---- SPATIAL: Surround for headphones --------------------------------------------------- */
// A switch in the Sound tab, above "Play in silent mode". Its record is `spatial` (the stage on); `spatialDrift`
// (the water may move) is read and never written by it: false is an Around chosen before 1.28.0, which stands
// still. Each tap tells the sound engine setDrift and then setSpatial, the glass's arrival asked for as it goes on.
async function spatialRow(env, o) {
  o = o || {};
  var t = await env.open({ storage: o.save ? { 'hourglass.settings.v1': o.save } : {}, routes: o.routes || [], reducedMotion: !!o.reduced }), m = {};
  function state() {
    return t.eval(function (key) {
      var el = document.getElementById('opt-spatial'), row = el && el.closest('.row'), air = document.getElementById('spatial-airpods'), a = window.Hourglass.audio;
      var saved = JSON.parse(localStorage.getItem(key) || '{}');
      return {
        row: row ? [row.tagName, row.className, row.getAttribute('for')].join('|') : null, role: el && [el.type, el.className, el.getAttribute('role')].join('|'),
        name: row ? row.querySelector('b').textContent : null, note: row ? row.querySelector('small').textContent : null,
        panel: row && row.closest('[role="tabpanel"]') ? row.closest('[role="tabpanel"]').id : null, next: row && row.nextElementSibling ? row.nextElementSibling.id : null,
        steps: document.querySelectorAll('[data-spatial]').length,
        checked: el && el.checked, air: air ? [air.getClientRects().length > 0, air.textContent] : null, tied: el && el.getAttribute('aria-describedby'),
        saved: [saved.spatial, saved.spatialDrift], want: a._spatialWant, drift: a._drift, on: a._spatial, running: a.isRunning(),
        stage: a._stage ? a._stage.x : -1,                // (the engine's stage: 0 built, 1 crossing in, 2 on, 3 crossing out; -1 none)
        calls: (window.__spl || []).splice(0)
      };
    }, KEY);
  }
  /** What the app tells the sound engine of the stage, in order, from here on (the engine itself still does it). */
  function listen() {
    return t.eval(function () {
      var a = window.Hourglass.audio, d = a.setDrift, sp = a.setSpatial, L = window.__spl = [];
      a.setDrift = function (on) { L.push(['setDrift', on]); return d.apply(this, arguments); };
      a.setSpatial = function (on, opts) { L.push(['setSpatial', on, opts === undefined ? '(none)' : JSON.parse(JSON.stringify(opts))]); return sp.apply(this, arguments); };
    });
  }
  async function press() { await tune.tap(t, '#opt-spatial'); await sleep(300); return state(); }
  try {
    await sleep(600);
    await tune.show(t, '#opt-spatial');
    m.boot = await state();
    await listen();
    if (o.save) {                                        // a save: as it comes up, and after two taps
      m.once = await press();
      m.twice = await press();
      if (o.reduced) {                                   // Reduce Motion taken off, and put on again, Surround on or off as it is
        await t.page.emulateMedia({ reducedMotion: 'no-preference' }); await sleep(200);
        m.moves = await state();
        await t.page.emulateMedia({ reducedMotion: 'reduce' }); await sleep(200);
        m.still = await state();
      }
      m.errors = t.errors.slice();
      return m;
    }
    m.turnedOn = await press();
    // (the engine crosses over by itself, once its speakers sound and its room is made: up to ten seconds for it)
    m.came = m.turnedOn;
    for (var i = 0; i < 48 && !(m.came.on && m.came.stage === 2); i++) { await sleep(250); m.came = await state(); }
    m.off = await press();
    m.left = m.off;                                      // (crossed back, the stage is taken down: a second for it)
    for (i = 0; i < 12 && m.left.stage !== -1; i++) { await sleep(250); m.left = await state(); }
    m.again = await press();
    await t.reload();
    await sleep(600);
    await tune.show(t, '#opt-spatial');
    m.reload = await state();
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
var SPL_NOTE = 'Sound all around you, with both sides in', SPL_AIR = 'With AirPods, set Spatial Audio to Off for this app in Control Centre.';
/** The calls of one tap, as they should be. */
function splTold(st, drift, on) { return JSON.stringify(st.calls) === JSON.stringify([['setDrift', drift], ['setSpatial', on, { arrive: on }]]); }
/** One state: the switch, the two records, what the engine wants. */
function splIs(st, on, savedDrift, moves) { return st.checked === on && st.saved.join() === on + ',' + savedDrift && st.want === on && st.drift === moves; }
function splSays(st) { return (st.checked ? 'on' : 'off') + ' saved ' + JSON.stringify(st.saved) + ' engine ' + JSON.stringify([st.want, st.drift]) + ' told ' + JSON.stringify(st.calls); }
/** The line about AirPods: drawn and tied to the switch, or neither. */
function splLine(st, on) { return !!st.air && st.air[0] === on && st.air[1] === SPL_AIR && st.tied === (on ? 'spatial-airpods' : null); }
function spatialRowOk(m) {
  var b = m.boot, all = [b, m.turnedOn, m.off, m.again, m.reload];
  return {
    row: { ok: b.row === 'LABEL|row|opt-spatial' && b.role === 'checkbox|switch|switch' && b.name === 'Surround for headphones' && b.note === SPL_NOTE && b.panel === 'panel-sound' && b.next === 'silent-row' &&
               b.steps === 0 && b.checked === false && !b.saved[0] && b.want === false && b.drift === true && b.on === false && m.errors.length === 0,
           detail: JSON.stringify(b) + ' ' + m.errors.slice(0, 2).join(' | ') },
    saved: { ok: splIs(m.turnedOn, true, true, true) && ((m.came.on === true && m.came.stage === 2) || !m.came.running) && splIs(m.off, false, true, true) && m.off.on === false && m.left.stage === -1 &&
                 splIs(m.again, true, true, true) && splIs(m.reload, true, true, true),
             detail: 'on: ' + splSays(m.turnedOn) + ', the stage ' + (m.came.on && m.came.stage === 2 ? 'came in' : 'did not come in (the sound ' + (m.came.running ? 'runs' : 'does not run') + ', stage ' + m.came.stage + ')') +
                     '; off: ' + splSays(m.off) + (m.left.stage === -1 ? ', the stage taken down' : ', AND THE STAGE IS STILL THERE (' + m.left.stage + ')') + '; on: ' + splSays(m.again) + '; a reload: ' + splSays(m.reload) },
    told: { ok: splTold(m.turnedOn, true, true) && splTold(m.off, true, false) && splTold(m.again, true, true), detail: [m.turnedOn, m.off, m.again].map(function (x) { return JSON.stringify(x.calls); }).join('; ') },
    line: { ok: all.every(function (x) { return splLine(x, x.checked); }), detail: all.map(function (x) { return (x.checked ? 'on' : 'off') + ': ' + (x.air && x.air[0] ? 'shown' : 'hidden') + ', described by ' + x.tied; }).join('; ') }
  };
}
/** A save: what it comes up as, and what two taps make of it. `on`: Surround as saved; `drift`: spatialDrift as it is kept; `moves`: what the engine is told. */
function spatialSaveOk(on, drift, moves) {
  return function (m) {
    return { save: { ok: splIs(m.boot, on, drift, moves) && splIs(m.once, !on, drift, moves) && splTold(m.once, moves, !on) && splIs(m.twice, on, drift, moves) && splTold(m.twice, moves, on) && m.errors.length === 0,
                     detail: ['comes up ' + splSays(m.boot), 'then ' + splSays(m.once), 'then ' + splSays(m.twice)].join('; ') + ' ' + m.errors.slice(0, 2).join(' | ') } };
  };
}
function spatialReducedOk(m) {
  var v = spatialSaveOk(true, true, false)(m).save;
  return { still: v,
           follows: { ok: JSON.stringify(m.moves.calls) === '[["setDrift",true]]' && splIs(m.moves, true, true, true) && JSON.stringify(m.still.calls) === '[["setDrift",false]]' && splIs(m.still, true, true, false),
                      detail: 'taken off: ' + splSays(m.moves) + '; on again: ' + splSays(m.still) } };
}

/* ---- LIGHT: a save with Soft opens sunlit ------------------------------------------------ */
// To 1.27.0 the Sand tab had a row "Light" (Sunlit, Soft). From 1.28.0 the sand is always sunlit: a save with
// Soft comes up so, and is saved so, and Tune has no row for it. What the engine does with 'soft': render-unit.
async function lightSaved(env, o) {
  o = o || {};
  var t = await env.open({ storage: { 'hourglass.settings.v1': { sandLight: 'soft', volume: 0.3 } }, routes: o.routes || [] }), m = {};
  try {
    await sleep(700);
    await tune.show(t, '#opt-layers');
    m = await t.eval(function () {
      var o = JSON.parse(localStorage.getItem('hourglass.settings.v1') || '{}');
      return { saved: o.sandLight, volume: o.volume, sunlit: window.Hourglass.renderer.sunlit, row: document.querySelectorAll('#lights, #light-row, [data-light]').length,
               words: Array.prototype.filter.call(document.querySelectorAll('#panel-sand .row b'), function (b) { return /^(Light|Grain)$/.test(b.textContent.trim()); }).length };
    });
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
function lightSavedOk(m) {
  return { saved: { ok: m.saved === 'sunlit' && m.sunlit === true && m.volume === 0.3 && m.errors.length === 0, detail: JSON.stringify(m) },
           row: { ok: m.row === 0 && m.words === 0, detail: m.row + ' elements of the old row, ' + m.words + ' rows named Light or Grain' } };
}
// Through a Flip the classic sand is drawn with the glass's angle of the same frame (renderer.drawSand(rot)): the
// sunlit sand's key stays in the room in the frame of the swap too. Each frame's sunlit drawing is watched: how far
// the angle its key is turned back by lies from the glass's angle against the room as the frame ends.
async function lightTurn(env, o) {
  o = o || {};
  var t = await env.open({ storage: { 'hourglass.settings.v1': { durationMs: 60000 } }, routes: o.routes || [] }), m = {};
  try {
    await sleep(600);
    await t.eval(function () {
      var Hg = window.Hourglass, R = Hg.renderer, draw = R._drawSunlit, W = window.__turn = { frames: 0, worst: 0, swaps: 0, atSwap: null, last: null };
      function off(a) { a = Math.abs(a) % (2 * Math.PI); return a > Math.PI ? 2 * Math.PI - a : a; }
      var flip = Hg.sim.completeFlip, swapped = false;
      Hg.sim.completeFlip = function () { swapped = true; W.swaps++; return flip.apply(this, arguments); };
      R._drawSunlit = function () {
        var d = off(this.lightRot - (Hg.sim.angle + Hg.sim.tilt));
        W.frames++; if (d > W.worst) W.worst = d;
        if (swapped) { swapped = false; W.atSwap = d; }
        return draw.apply(this, arguments);
      };
      Hg.start();
    });
    await sleep(500);
    await t.eval(function () { window.Hourglass.flipNow(); });
    await t.page.waitForFunction(function () { return !window.Hourglass.flip.active && window.__turn.swaps >= 1; }, null, { timeout: 15000, polling: 50 });
    await sleep(300);
    m = await t.eval(function () { var W = window.__turn; return { frames: W.frames, worst: W.worst, swaps: W.swaps, atSwap: W.atSwap, sunlit: window.Hourglass.renderer.sunlit }; });
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
function lightTurnOk(m) {
  return { turn: { ok: m.sunlit === true && m.frames >= 30 && m.swaps === 1 && m.atSwap !== null && m.atSwap < 1e-6 && m.worst < 1e-6 && m.errors.length === 0,
                   detail: m.frames + ' frames drawn sunlit through a Flip, the key\'s angle at most ' + m.worst.toFixed(4) + ' rad from the glass\'s, ' +
                           (m.atSwap === null ? 'no swap seen' : m.atSwap.toFixed(4) + ' in the swap\'s frame') + ' ' + m.errors.slice(0, 2).join(' | ') } };
}

/* ---- PLACE and TOP: one phone size ------------------------------------------------------- */
function geo(t) {
  return t.eval(function () {
    var a = document.getElementById('assembly').getBoundingClientRect(), s = document.getElementById('sheet-settings'), r = s.getBoundingClientRect();
    return { neck: a.top + a.height / 2, prop: s.style.getPropertyValue('--tune-top').trim(), top: r.top, bottom: r.bottom, height: r.height,
             ih: window.innerHeight, iw: window.innerWidth, open: window.__tune.isOpen() };
  });
}
/** Where the tab row, the close button and the sheet stand, and what scrolls the tab shown. */
function place(t) {
  return t.eval(function () {
    var s = document.getElementById('sheet-settings'), row = s.querySelector('[role="tablist"]'), x = s.querySelector('.sheet-close');
    var shown = s.querySelector('[role="tabpanel"]:not([hidden])'), sc = shown && shown.firstElementChild ? window.__tune.scroller(shown.firstElementChild) : null;
    function R(el) { var r = el.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; }
    var q = sc ? sc.getBoundingClientRect() : null;
    return {
      row: row ? R(row) : [], close: x ? R(x) : [], sheet: R(s),
      scroller: sc ? (sc.id ? '#' + sc.id : '.' + String(sc.className).split(' ')[0]) : '(none)',
      view: sc ? sc.clientHeight : 0, length: sc ? sc.scrollHeight : 0, scrolled: sc ? sc.scrollTop : 0, viewBox: q ? [q.left, q.top, q.right, q.bottom] : null,
      page: (document.scrollingElement ? document.scrollingElement.scrollTop : 0) + document.getElementById('app').scrollTop
    };
  });
}
/**
 * One phone: where the sheet stands against the neck, where the tab row stands on each tab, and
 * what a scroll does to it. o.extra: the frame taken off, and the window made another size.
 */
async function sized(env, size, o) {
  o = o || {};
  var t = await env.open(Object.assign({ viewport: { width: size[0], height: size[1] } }, o.open || {})), m = { size: size.join(' x '), tabs: [] };
  try {
    await sleep(700);
    m.closed = await geo(t);
    await tune.open(t);
    m.opened = await geo(t);
    // (a tab whose button a finger cannot reach, the tab row having left the screen, is
    // recorded as such: PLACE fails on it, where it would otherwise end the measuring)
    var reach = async function (key) {
      try { await tapTab(t, key); return true; } catch (e) { if (!/Timeout/.test(String(e && e.message))) throw e; return false; }
    };
    for (var k = 0; k < TABS.length; k++) {
      var at = await reach(TABS[k]);
      var p = await place(t);
      p.key = TABS[k];
      if (!at) p.unreached = true;
      m.tabs.push(p);
    }
    // the tab with the most to scroll: under a finger, then to its end
    var long = m.tabs.filter(function (q) { return !q.unreached; }).sort(function (a, b) { return (b.length - b.view) - (a.length - a.view); })[0] || m.tabs[0];
    m.long = long.key;
    await reach(long.key);
    var p0 = await place(t), vb = p0.viewBox;
    if (vb) {
      var x = (vb[0] + vb[2]) / 2, y0 = vb[1] + 0.75 * (vb[3] - vb[1]), dy = Math.min(170, y0 - vb[1] - 12);
      await t.touch.down(x, y0);
      await t.touch.path(function (u) { return { x: x, y: y0 - dy * u }; }, 350);
      await t.touch.up();
      await sleep(700);
    }
    m.finger = await place(t);
    m.finger.look = await look(t);
    await t.eval(function () {
      var s = document.getElementById('sheet-settings'), shown = s.querySelector('[role="tabpanel"]:not([hidden])');
      var sc = shown && shown.firstElementChild ? window.__tune.scroller(shown.firstElementChild) : null;
      if (sc) sc.scrollTop = sc.scrollHeight;
    });
    await tune.rest(t);
    m.end = await place(t);
    m.start = p0;
    if (o.extra) {
      // None, the frame taken off: the bare glass sits larger, and layout() runs behind the cross-fade
      await tune.tap(t, '#finishes [data-finish="none"]');
      await sleep(1300);
      await tune.rest(t);
      m.noFrame = await geo(t);
      m.noFrame.frame = await t.eval(function () { return window.Hourglass.renderer.frame; });
      // the window made another size (a phone turned back and forth lays the page out the same way)
      await t.page.setViewportSize({ width: o.extra[0], height: o.extra[1] });
      await sleep(900);
      await tune.rest(t);
      m.resized = await geo(t);
    }
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
/**
 * The sheet's top edge is where the neck puts it: the property is the neck + 44 px, rounded to a
 * whole pixel, and the sheet is there, within 1 px (the contract's tolerance: half a pixel of
 * rounding, and the glass is drawn up to a tenth of a pixel from where the app reckons it, its
 * transform being written in tenths). That the sheet FOLLOWS the neck is checked apart, by how
 * far each moved (frame, resize), not by this tolerance.
 */
function under(g) { return /^\d+px$/.test(g.prop) && near(parseFloat(g.prop), g.neck + GAP, 1) && near(g.top, parseFloat(g.prop), 0.5); }
function topSays(g) { return 'neck at ' + g.neck.toFixed(1) + ', --tune-top ' + (g.prop || 'not set') + ', the sheet\'s top at ' + g.top.toFixed(1); }
function sizedOk(m) {
  var first = m.tabs[0], moved = m.tabs.filter(function (p) { return !same(p.row, first.row, 0.5) || !same(p.close, first.close, 0.5) || !same(p.sheet, first.sheet, 0.5); });
  var unreached = m.tabs.filter(function (p) { return p.unreached; });
  var mid = function (p) { return ((p.row[1] + p.row[3]) / 2).toFixed(1); };
  var still = function (p) { return same(p.row, m.start.row, 0.5) && same(p.close, m.start.close, 0.5) && same(p.sheet, m.start.sheet, 0.5) && p.page === 0; };
  var out = {
    place: { ok: m.tabs.length === 4 && first.row.length === 4 && moved.length === 0 && unreached.length === 0 && first.row[3] - first.row[1] >= 30,
             detail: m.size + ': the tab row\'s centre at y ' + m.tabs.map(mid).join(', ') + ' (Sand, Glass, Sound, Settings); ' + first.view + ' px of rows in view; the tabs are ' +
                     m.tabs.map(function (p) { return p.length; }).join(', ') + ' px long' + (moved.length ? '; MOVED on ' + moved.map(function (p) { return p.key; }).join(', ') : '') +
                     (unreached.length ? '; NOT REACHED (its tab could not be tapped): ' + unreached.map(function (p) { return p.key; }).join(', ') : '') },
    scroll: { ok: m.start.scroller === '.sheet-body' && m.start.length - m.start.view > 100 && m.finger.scrolled > 100 && still(m.finger) && shows(m.finger.look, m.long) &&
                  m.end.scrolled >= m.end.length - m.end.view - 1 && m.end.scrolled > m.finger.scrolled - 1 && still(m.end),
              detail: m.size + ': ' + m.long + ' (' + m.start.length + ' px in ' + m.start.view + ') scrolls in ' + m.start.scroller + ': ' + Math.round(m.finger.scrolled) + ' px under a finger, ' +
                      Math.round(m.end.scrolled) + ' px at its end; the tab row at y ' + mid(m.start) + ', then ' + mid(m.finger) + ', then ' + mid(m.end) + '; the page scrolled ' + (m.finger.page + m.end.page) + ' px' },
    top: { ok: !m.closed.open && m.opened.open && under(m.opened) && near(m.opened.neck, m.closed.neck, 0.01) && m.closed.prop === m.opened.prop &&
               near(m.opened.top, TOP_AT[m.size], 1) && near(m.opened.bottom, m.opened.ih, 0.5) && m.opened.neck > 0,
           detail: m.size + ': ' + topSays(m.opened) + ' (' + (m.opened.top - m.opened.neck).toFixed(1) + ' px under; pinned at ' + TOP_AT[m.size] + '), its lower edge at ' +
                   m.opened.bottom.toFixed(1) + ' of ' + m.opened.ih + '; ' + Math.round(100 * m.opened.height / m.opened.ih) + ' % of the screen' },
    errors: { ok: m.errors.length === 0, detail: m.errors.slice(0, 2).join(' | ') }
  };
  if (m.noFrame) {
    // (the neck moves a pixel here; within the rounding above a sheet left where it was could pass, so the sheet must have moved as far as the neck did)
    var dn = m.noFrame.neck - m.opened.neck, dt = m.noFrame.top - m.opened.top;
    out.frame = { ok: m.noFrame.frame === false && under(m.noFrame) && Math.abs(dn) >= 0.5 && Math.abs(dt - dn) <= 0.75,
                  detail: 'the frame off: ' + topSays(m.noFrame) + ' (the neck was at ' + m.opened.neck.toFixed(1) + ', the sheet\'s top at ' + m.opened.top.toFixed(1) + ')' };
    out.resize = { ok: under(m.resized) && m.resized.ih !== m.opened.ih && near(m.resized.bottom, m.resized.ih, 0.5),
                   detail: 'made ' + m.resized.iw + ' x ' + m.resized.ih + ': ' + topSays(m.resized) };
  }
  return out;
}

/* ---- SIDE, FLOOR ------------------------------------------------------------------------- */
async function odd(env, size, o) {
  var t = await env.open(Object.assign({ viewport: { width: size[0], height: size[1] } }, o || {})), m = { size: size.join(' x '), tabs: [] };
  try {
    await sleep(700);
    await tune.open(t);
    m.g = await geo(t);
    for (var k = 0; k < TABS.length; k++) { await tapTab(t, TABS[k]); m.tabs.push(await place(t)); }
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
function oddSame(m) { return m.tabs.length === 4 && m.tabs.every(function (p) { return same(p.row, m.tabs[0].row, 0.5) && same(p.sheet, m.tabs[0].sheet, 0.5); }); }
function sideOk(m) {
  return { ok: near(m.g.top, 28, 1) && near(m.g.bottom, m.g.ih, 0.5) && oddSame(m) && m.errors.length === 0,
           detail: m.size + ': the sheet from ' + m.g.top.toFixed(1) + ' to ' + m.g.bottom.toFixed(1) + ' of ' + m.g.ih + ' (--tune-top ' + m.g.prop + ', the neck at ' + m.g.neck.toFixed(1) + ')' };
}
function floorOk(m) {
  // (the floor must be what holds the sheet up here, or the size proves nothing)
  var binds = m.g.neck + GAP > m.g.ih - 220 + 0.5;
  return { ok: binds && near(m.g.height, 220, 1) && near(m.g.bottom, m.g.ih, 0.5) && oddSame(m) && m.errors.length === 0,
           detail: m.size + ': the neck at ' + m.g.neck.toFixed(1) + ', so ' + (m.g.ih - m.g.neck - GAP).toFixed(1) + ' px under it' + (binds ? '' : ' (THE FLOOR IS NOT REACHED AT THIS SIZE)') +
                   '; the sheet is ' + m.g.height.toFixed(1) + ' px tall' };
}

/* ---- SCRIM ------------------------------------------------------------------------------- */
async function scrim(env, o) {
  var t = await env.open(o || {}), m = {};
  function read() {
    return t.eval(function () {
      var sc = document.getElementById('scrim');
      return { light: sc.classList.contains('light'), bg: getComputedStyle(sc).backgroundColor, shown: !sc.hidden && sc.classList.contains('open'),
               tune: window.__tune.isOpen(), custom: !document.getElementById('sheet-custom').hidden, state: window.Hourglass.timer.state };
    });
  }
  try {
    await sleep(700);
    await tune.open(t);
    await sleep(600);                                  // (the scrim's own fade)
    m.tune = await read();
    var g = await geo(t);
    await t.touch.tap(g.iw / 2, g.neck - 70, 60);      // on the upper bulb, above the sheet
    await t.page.waitForFunction(function () { return document.getElementById('sheet-settings').hidden; }, null, { timeout: 4000 }).catch(function () {});
    await sleep(200);
    m.after = await read();
    await t.page.tap('#readout');                      // the custom-duration sheet
    await sleep(900);
    m.custom = await read();
    await t.page.keyboard.press('Escape');
    await sleep(700);
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
function scrimOk(m) {
  return {
    light: { ok: m.tune.tune && m.tune.shown && m.tune.light && m.tune.bg === 'rgba(4, 5, 6, 0.2)' && m.custom.custom && m.custom.shown && !m.custom.light && m.custom.bg === 'rgba(4, 5, 6, 0.5)',
             detail: 'behind Tune ' + m.tune.bg + (m.tune.light ? ' (light)' : '') + ', behind the custom sheet ' + m.custom.bg + (m.custom.light ? ' (light)' : '') },
    tap: { ok: m.tune.tune && !m.after.tune && m.tune.state === 'idle' && m.after.state === 'idle' && m.errors.length === 0,
           detail: 'Tune ' + (m.after.tune ? 'still open' : 'closed') + ', the glass ' + m.after.state + ' ' + m.errors.slice(0, 2).join(' | ') }
  };
}

/* ---- ARIA -------------------------------------------------------------------------------- */
async function aria(env, o) {
  var t = await env.open(o || {}), m;
  try {
    await sleep(600);
    await tune.open(t);
    m = await t.eval(function () {
      var s = document.getElementById('sheet-settings'), title = document.getElementById('settings-title'), list = s.querySelector('[role="tablist"]');
      var body = s.querySelector('.sheet-body'), close = s.querySelector('.sheet-close'), head = s.querySelector('.sheet-head'), tabs = window.__tune.tabs();
      var tr = title ? title.getBoundingClientRect() : null, lr = list ? list.getBoundingClientRect() : null, cr = close ? close.getBoundingClientRect() : null;
      return {
        dialog: [s.getAttribute('role'), s.getAttribute('aria-modal'), s.getAttribute('aria-labelledby')],
        title: title ? [title.tagName, title.textContent.trim(), s.contains(title), tr.width <= 1.01 && tr.height <= 1.01] : null,
        list: list ? [list.id, list.getAttribute('aria-labelledby'), list.children.length, !!head && head.contains(list)] : null,
        tabs: tabs,
        inBody: tabs.map(function (x) { var p = document.getElementById(x.controls); return !!p && p.parentNode === body; }),
        close: close ? [close.tagName, close.getAttribute('type'), close.getAttribute('aria-label')] : null,
        rowThenClose: !!lr && !!cr && lr.right <= cr.left + 0.5 && lr.left < cr.left,
        opener: document.getElementById('btn-settings').getAttribute('aria-label'),
        scrollers: Array.prototype.filter.call(s.querySelectorAll('*'), function (el) { var oy = getComputedStyle(el).overflowY; return oy === 'auto' || oy === 'scroll'; })
          .map(function (el) { return el.id ? '#' + el.id : '.' + String(el.className).split(' ')[0]; })
      };
    });
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
function ariaOk(m) {
  var bad = [];
  if (m.dialog.join() !== 'dialog,true,settings-title') bad.push('the sheet is ' + m.dialog.join(' '));
  if (!m.title || m.title.join() !== 'H2,Tune,true,true') bad.push('the title is ' + JSON.stringify(m.title));
  if (!m.list || m.list.join() !== 'tune-tabs,settings-title,4,true') bad.push('the tab row is ' + JSON.stringify(m.list));
  if (m.tabs.length !== 4) bad.push(m.tabs.length + ' tabs');
  m.tabs.forEach(function (x, i) {
    var want = { id: 'tab-' + TABS[i], name: NAMES[i], key: TABS[i], tag: 'BUTTON', type: 'button', controls: 'panel-' + TABS[i], inList: true };
    Object.keys(want).forEach(function (k) { if (x[k] !== want[k]) bad.push('tab ' + (i + 1) + ': ' + k + ' ' + JSON.stringify(x[k]) + ' for ' + JSON.stringify(want[k])); });
    if (x.selected !== 'true' && x.selected !== 'false') bad.push(x.id + ': aria-selected ' + x.selected);
    if (x.tabindex !== (x.selected === 'true' ? 0 : -1)) bad.push(x.id + ': tabindex ' + x.tabindex + ' with aria-selected ' + x.selected);
    var p = x.panel;
    if (!p || p.role !== 'tabpanel' || p.labelledby !== x.id || !p.inTune || !m.inBody[i]) bad.push(x.id + ': its panel is ' + JSON.stringify(p) + (m.inBody[i] ? '' : ', not a child of the sheet\'s body'));
  });
  if (m.tabs.filter(function (x) { return x.selected === 'true'; }).length !== 1) bad.push('not one tab selected');
  if (!m.close || m.close.join() !== 'BUTTON,button,Close' || !m.rowThenClose) bad.push('the close button is ' + JSON.stringify(m.close) + (m.rowThenClose ? '' : ', not after the tab row'));
  if (m.opener !== 'Tune: sand, glass, sound and settings') bad.push('the Tune button says "' + m.opener + '"');
  if (m.scrollers.join() !== '.sheet-body') bad.push('what scrolls in the sheet: ' + (m.scrollers.join(', ') || 'nothing'));
  if (m.errors.length) bad.push(m.errors[0]);
  return { ok: bad.length === 0, detail: bad.slice(0, 4).join('; ') };
}

/* ---- KEYS -------------------------------------------------------------------------------- */
// each key and the tab it must lead to, from Sand
var WALK = [['ArrowRight', 'glass'], ['ArrowRight', 'sound'], ['ArrowRight', 'time'], ['ArrowRight', 'sand'], ['ArrowLeft', 'time'], ['Home', 'sand'], ['End', 'time'], ['ArrowLeft', 'sound']];
async function keys(env, o) {
  var t = await env.open(Object.assign({ init: trace.recorder }, o || {})), m = { steps: [] };
  async function step(key, want) {
    await t.page.keyboard.press(key);
    await sleep(140);
    var r = await t.eval(function (k) { return { saved: JSON.parse(localStorage.getItem(k) || '{}').tuneTab, events: window.__trace.take() }; }, KEY);
    r.key = key; r.want = want; r.look = await look(t);
    return r;
  }
  try {
    await sleep(600);
    await tune.open(t);
    await sleep(200);                                  // (the close button has taken the focus)
    m.focus0 = (await look(t)).focus;
    await t.page.keyboard.press('Shift+Tab');          // back from the close button: the one tab in the tab order
    await sleep(100);
    m.focus1 = (await look(t)).focus;
    await t.eval(function () { var el = document.querySelector('#sheet-settings [role="tab"][aria-selected="true"]'); if (el) el.focus(); window.__trace.take(); });
    for (var i = 0; i < WALK.length; i++) m.steps.push(await step(WALK[i][0], WALK[i][1]));
    // a key that leads nowhere new: Home on the first tab
    await step('Home', 'sand');
    m.homeAgain = await step('Home', 'sand');
    // the focus elsewhere in the sheet: the keys are not the tabs'
    await t.eval(function () { document.querySelector('#sheet-settings .sheet-close').focus(); });
    m.elsewhere = await step('ArrowRight', 'sand');
    await t.page.keyboard.press('Escape');
    await t.page.waitForFunction(function () { return document.getElementById('sheet-settings').hidden; }, null, { timeout: 4000 }).catch(function () {});
    m.closed = !(await look(t)).open;
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
function keysOk(m) {
  var bad = m.steps.filter(function (r) {
    return !(shows(r.look, r.want) && r.look.focus === 'tab-' + r.want && r.saved === r.want && JSON.stringify(r.events) === JSON.stringify([['save', { tuneTab: r.want }]]) && r.look.top === 0);
  });
  var quiet = function (r) { return shows(r.look, r.want) && r.saved === r.want && r.events.length === 0; };
  return {
    walk: { ok: bad.length === 0 && m.steps.length === WALK.length,
            detail: bad.length ? bad[0].key + ' for ' + bad[0].want + ': ' + brief(bad[0].look) + ', focus on ' + bad[0].look.focus + ', saved "' + bad[0].saved + '", ' + JSON.stringify(bad[0].events)
                               : m.steps.map(function (r) { return r.key.replace('Arrow', '') + ' ' + r.want; }).join(', ') },
    rest: { ok: m.focus0 === 'icon-btn sheet-close' && m.focus1 === 'tab-sand' && quiet(m.homeAgain) && m.homeAgain.look.focus === 'tab-sand' && quiet(m.elsewhere) && m.closed && m.errors.length === 0,
            detail: 'opened with the focus on ' + m.focus0 + ', Shift+Tab to ' + m.focus1 + '; Home on Sand: ' + JSON.stringify(m.homeAgain.events) + '; ArrowRight from the close button: ' + brief(m.elsewhere.look) +
                    ' ' + JSON.stringify(m.elsewhere.events) + '; Escape ' + (m.closed ? 'closed it' : 'DID NOT CLOSE IT') + ' ' + m.errors.slice(0, 2).join(' | ') }
  };
}

/* ---- HAPTIC ------------------------------------------------------------------------------ */
/** An iPhone has no navigator.vibrate. */
function noVibrate() {
  try { delete Navigator.prototype.vibrate; } catch (e) {}
  if (navigator.vibrate) { try { Object.defineProperty(navigator, 'vibrate', { value: undefined, configurable: true }); } catch (e2) {} }
}
async function haptic(env, o) {
  var t = await env.open(Object.assign({ init: noVibrate }, o || {})), m = {};
  function sw(sel) { return t.eval(function (q) { var el = document.querySelector(q); return el && el._haptic ? el._haptic.querySelector('input').checked : null; }, sel); }
  /** A finger on a control: did its hidden switch flip (which is when the phone ticks)? */
  async function tapOn(sel, wait) {
    var c = await t.eval(function (q) { var r = document.querySelector(q).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel), a = await sw(sel);
    await t.touch.tap(c.x, c.y, 60);
    await sleep(wait || 350);
    return (await sw(sel)) !== a;
  }
  try {
    await sleep(900);
    var COUNT = function () {
      var s = document.getElementById('sheet-settings'), hosts = Array.prototype.slice.call(s.querySelectorAll('button, label.row')), bad = [], per = {};
      hosts.forEach(function (h) {
        var l = h._haptic, ok = !!l && l.parentNode === h && l.matches('label.haptic[aria-hidden="true"]') && l.querySelectorAll('input[type="checkbox"][switch]').length === 1;
        var p = h.closest('[role="tabpanel"]'), at = p ? p.id : (h.getAttribute('role') === 'tab' ? 'tabs' : 'head');
        per[at] = per[at] || [0, 0];
        per[at][0]++;
        if (ok) per[at][1]++; else bad.push(h.id || h.getAttribute('for') || (h.textContent || '').trim().slice(0, 24));
      });
      return { vibrate: typeof navigator.vibrate, opened: window.__tune.isOpen(), hosts: hosts.length, bad: bad, per: per, labels: s.querySelectorAll('.haptic').length,
               reset: !!document.getElementById('tune-reset') && !!document.getElementById('tune-reset')._haptic };
    };
    m.boot = await t.eval(COUNT);
    await tune.open(t);
    // Tune open, two shapes looked at and the one in use again: the button's words have been written three times and more
    for (var sh of ['delta', 'bell', 'classic']) await t.eval(function (id) { document.querySelector('#shapes [data-shape="' + id + '"]').click(); }, sh);
    m.open = await t.eval(COUNT);
    await tune.show(t, '#sands [data-sand="sahara"]');
    m.tab = await tapOn('#sheet-settings [role="tab"][data-tab="glass"]');
    m.tabLook = await look(t);
    m.tabAgain = await tapOn('#sheet-settings [role="tab"][data-tab="glass"]');
    await tune.show(t, '#tune-reset');
    m.ask = await tapOn('#tune-reset', 250);
    m.asked = await t.eval(function () { return document.getElementById('tune-reset').getAttribute('data-state'); });
    await sleep(450);
    m.sure = await tapOn('#tune-reset', 350);
    m.done = await t.eval(function () { var q = document.getElementById('toast'); return document.getElementById('tune-reset').getAttribute('data-state') + ': ' + (q.classList.contains('show') ? q.textContent : ''); });
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
function hapticOk(m) {
  var b = m.boot, op = m.open, P = TABS.map(function (k) { return 'panel-' + k; });
  var whole = P.every(function (id) { return b.per[id] && b.per[id][0] > 0; }) && !!b.per.tabs && b.per.tabs[0] === 4;
  return {
    boot: { ok: b.vibrate === 'undefined' && !b.opened && whole && b.bad.length === 0 && b.labels === b.hosts && b.reset,
            detail: P.concat(['tabs', 'head']).map(function (id) { return id.replace('panel-', '') + ' ' + (b.per[id] ? b.per[id][1] + ' of ' + b.per[id][0] : 'none'); }).join(', ') +
                    (b.bad.length ? '; without: ' + b.bad.join(', ') : '') + '; ' + b.labels + ' labels in the sheet' },
    open: { ok: op.opened && op.bad.length === 0 && op.hosts >= b.hosts && op.labels === op.hosts, detail: op.labels + ' labels on ' + op.hosts + ' buttons and rows' + (op.bad.length ? '; without: ' + op.bad.join(', ') : '') },
    taps: { ok: m.tab && shows(m.tabLook, 'glass') && m.tabAgain && m.ask && m.asked === 'armed' && m.sure && m.done === 'idle: ' + DONE && m.errors.length === 0,
            detail: 'a tab ' + m.tab + ' (' + brief(m.tabLook) + '), the tab shown ' + m.tabAgain + ', the link ' + m.ask + ' (' + m.asked + ') and ' + m.sure + ' (' + m.done + ') ' + m.errors.slice(0, 2).join(' | ') }
  };
}

/* ---- TOAST ------------------------------------------------------------------------------- */
function toastBox(t) {
  return t.eval(function () {
    var q = document.getElementById('toast'), r = q.getBoundingClientRect(), s = document.getElementById('sheet-settings').getBoundingClientRect();
    var row = document.querySelector('#sheet-settings [role="tablist"]'), a = document.getElementById('assembly').getBoundingClientRect();
    return { text: q.textContent, shown: q.classList.contains('show'), high: q.classList.contains('high'), opacity: +getComputedStyle(q).opacity,
             box: [r.left, r.top, r.right, r.bottom], sheet: s.top, row: row ? row.getBoundingClientRect().top : -1, neck: a.top + a.height / 2, iw: window.innerWidth };
  });
}
/** A toast said above the sheet: its lower edge 4 px over the sheet's top, centred, on the screen, over no tab. */
function above(b) {
  return b.shown && b.high && b.opacity > 0.9 && near(b.box[3], b.sheet - 4, 1) && near((b.box[0] + b.box[2]) / 2, b.iw / 2, 1) && b.box[1] >= 0 && b.box[3] <= b.row && b.box[3] - b.box[1] > 20;
}
function toastSays(b) {
  return '"' + b.text + '"' + (b.shown ? '' : ' NOT SHOWN') + (b.high ? '' : ' (not marked high)') + ' from y ' + b.box[1].toFixed(1) + ' to ' + b.box[3].toFixed(1) + ', centred at x ' +
    ((b.box[0] + b.box[2]) / 2).toFixed(1) + '; the sheet begins at ' + b.sheet.toFixed(1) + ', the neck is at ' + b.neck.toFixed(1);
}
async function toast(env, o) {
  var t = await env.open(o || {}), m = {};
  try {
    await sleep(600);
    await tune.tap(t, '#opt-breath');                  // Breathing pace says how to follow it
    await sleep(500);
    m.up = await toastBox(t);
    await tune.close(t);
    m.gone = await toastBox(t);
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
function toastOk(m) {
  return { ok: above(m.up) && /Breathe in/.test(m.up.text) && !m.gone.shown && m.errors.length === 0,
           detail: toastSays(m.up) + '; with Tune closed it is ' + (m.gone.shown ? 'STILL SHOWN' : 'gone') + ' ' + m.errors.slice(0, 2).join(' | ') };
}

/* ---- TARGET ------------------------------------------------------------------------------ */
// Each tab is drawn 36 px tall; it takes a tap over 44 (4 px more above and below), with nothing moved.
var TARGET_SIZES = [[393, 852], [320, 568]], TARGET_ORDER = ['glass', 'sound', 'time', 'sand'];
async function target(env, size, o) {
  var t = await env.open(Object.assign({ viewport: { width: size[0], height: size[1] } }, o || {})), m = { size: size.join(' x '), taps: [] };
  function boxes() {
    return t.eval(function () {
      var s = document.getElementById('sheet-settings'), r = function (el) { var b = el.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom]; };
      var o = { tabs: {}, close: r(s.querySelector('.sheet-close')), body: r(s.querySelector('.sheet-body')) };
      Array.prototype.forEach.call(s.querySelectorAll('[role="tab"]'), function (b) { o.tabs[b.getAttribute('data-tab')] = r(b); });
      // (each tab's word: how much room it leaves on either side in the tab, and by how much it could grow)
      o.words = Array.prototype.map.call(s.querySelectorAll('[role="tab"]'), function (b) {
        var q = document.createRange(), w, t = b.getBoundingClientRect();
        q.selectNodeContents(b.firstChild); w = q.getBoundingClientRect();
        return { word: b.textContent.trim(), wide: w.width, lines: q.getClientRects().length, left: w.left - t.left, right: t.right - w.right, room: t.width / w.width };
      });
      return o;
    });
  }
  /** What a finger at (x, y) would reach: the tab's key, 'close', or what else. */
  function at(x, y) {
    return t.eval(function (p) {
      var el = document.elementFromPoint(p[0], p[1]);
      if (el && el.classList.contains('haptic') && el._host) el = el._host;   // (an iPhone's label over a control: the control is what a tap reaches)
      var tab = el && el.closest('[role="tab"]');
      return tab ? tab.getAttribute('data-tab') : el && el.closest('.sheet-close') ? 'close' : el ? (el.id || el.className || el.tagName) : null;
    }, [x, y]);
  }
  try {
    await sleep(600);
    await tune.open(t);
    await sleep(400);
    m.box = await boxes();
    var B = m.box.tabs;
    // the taps: 3 px above each tab, then 3 px below, each tab in turn (so each tap changes the tab shown).
    // What is under the point is read first (the page's own hit test); the tap itself is a click at
    // that exact point, not a touch, which the browser would move onto the nearest control by itself.
    for (var e = 0; e < 2; e++) {
      for (var i = 0; i < TARGET_ORDER.length; i++) {
        var k = TARGET_ORDER[i], b = B[k], x = (b[0] + b[2]) / 2, y = e ? b[3] + 3 : b[1] - 3;
        var hit = await at(x, y);
        await t.page.mouse.click(x, y);
        await tune.rest(t);
        var sel = await t.eval(function () { var el = document.querySelector('#sheet-settings [role="tab"][aria-selected="true"]'); return el ? el.getAttribute('data-tab') : null; });
        m.taps.push({ tab: k, where: e ? 'below' : 'above', y: y, hit: hit, selected: sel });
      }
    }
    // what the reach must leave alone
    var c = m.box.close, keys = Object.keys(B);
    m.close = await at((c[0] + c[2]) / 2, (c[1] + c[3]) / 2);
    m.closeEdge = await at(c[0] + 1, (c[1] + c[3]) / 2);
    m.gaps = [];
    for (var j = 0; j + 1 < keys.length; j++) {
      var l = B[keys[j]], r2 = B[keys[j + 1]], gx = (l[2] + r2[0]) / 2;
      m.gaps.push(await at(gx, l[1] - 3), await at(gx, (l[1] + l[3]) / 2), await at(gx, l[3] + 3));
    }
    m.rows = await at((m.box.body[0] + m.box.body[2]) / 2, m.box.body[1] + 1);
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
function targetOk(m) {
  var missed = m.taps.filter(function (x) { return x.selected !== x.tab || x.hit !== x.tab; });
  var B = m.box.tabs, reach = Object.keys(B).map(function (k) { return B[k][3] + 4; }), bodyTop = m.box.body[1];
  var taps = { ok: missed.length === 0 && m.taps.length === 8,
               detail: m.size + ': ' + (missed.length ? 'MISSED ' + missed.map(function (x) { return x.where + ' ' + x.tab + ' (the point is ' + x.hit + '\'s; shown: ' + x.selected + ')'; }).join(', ')
                                                      : 'all eight taps (3 px above and below each of the four) chose their tab') + ' ' + m.errors.slice(0, 2).join(' | ') };
  var clear = { ok: m.close === 'close' && m.closeEdge === 'close' && m.gaps.every(function (g) { return g && TARGET_ORDER.indexOf(g) < 0; }) && TARGET_ORDER.indexOf(m.rows) < 0 &&
                    reach.every(function (y) { return y <= bodyTop; }),
                detail: m.size + ': the close button reaches ' + m.close + ' (its edge ' + m.closeEdge + '); between the tabs ' + JSON.stringify(m.gaps) + '; the rows\' top ' + m.rows +
                        '; the tabs reach down to ' + Math.max.apply(null, reach) + ', the rows start at ' + bodyTop };
  // (the letters of an iPhone are up to a fifth wider than this browser's: a word must have that room)
  var cut = m.box.words.filter(function (w) { return w.lines !== 1 || w.left < 0 || w.right < 0 || w.room < 1.2; });
  var words = { ok: m.box.words.length === 4 && m.box.words.map(function (w) { return w.word; }).join() === NAMES.join() && cut.length === 0,
                detail: m.size + ': ' + (cut.length ? 'CUT OR TOO TIGHT: ' + cut.map(function (w) { return w.word; }).join(', ') + '; ' : '') +
                        m.box.words.map(function (w) { return w.word + ' ' + w.wide.toFixed(1) + ' px, ' + w.left.toFixed(1) + ' and ' + w.right.toFixed(1) + ' px beside it'; }).join('; ') };
  return { taps: taps, clear: clear, words: words };
}

/* ---- FOCUS ------------------------------------------------------------------------------- */
/** From the close button of the open sheet `id`: Tab `n` times, then (from the close button again) Shift+Tab `n` times. */
async function tabWalk(t, id, n) {
  function where() {
    return t.eval(function (id) {
      var s = document.getElementById(id), a = document.activeElement;
      var name = !a ? '' : a.id || (a.getAttribute('aria-label') || (a.textContent || '').replace(/\s+/g, ' ').trim()).slice(0, 24) || a.tagName;
      // (the sheet's own stops, as Tab meets them: shown, enabled, in the tab order)
      var stops = Array.prototype.filter.call(s.querySelectorAll('button, [href], input, select, textarea, [tabindex]'), function (c) {
        return c.tabIndex >= 0 && !c.disabled && c.getClientRects().length && getComputedStyle(c).visibility !== 'hidden';
      });
      return { inside: !!a && a !== s && s.contains(a), name: name, at: stops.indexOf(a), stops: stops.length };
    }, id);
  }
  var w = { fwd: [], back: [] };
  for (var dir = 0; dir < 2; dir++) {
    await t.eval(function (id) { document.querySelector('#' + id + ' .sheet-close').focus(); }, id);
    await sleep(60);
    w[dir ? 'back' : 'fwd'].push(await where());
    for (var i = 0; i < n; i++) {
      await t.page.keyboard.press(dir ? 'Shift+Tab' : 'Tab');
      await sleep(40);
      w[dir ? 'back' : 'fwd'].push(await where());
    }
  }
  return w;
}
async function focus(env, o) {
  var t = await env.open(o || {}), m = {};
  try {
    await sleep(600);
    await tune.open(t);
    await sleep(300);
    m.sand = await tabWalk(t, 'sheet-settings', 20);
    await tapTab(t, 'time');
    m.time = await tabWalk(t, 'sheet-settings', 20);
    await tune.close(t);
    await sleep(700);
    await t.page.tap('#readout');                      // the custom-duration sheet: the same open and close
    await sleep(900);
    m.custom = await tabWalk(t, 'sheet-custom', 20);
    await t.page.keyboard.press('Escape');
    await t.page.waitForFunction(function () { return document.getElementById('sheet-custom').hidden; }, null, { timeout: 4000 }).catch(function () {});
    m.closed = await t.eval(function () { return document.getElementById('sheet-custom').hidden; });
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
/** A walk that never leaves the sheet, and goes round: Tab from its last stop to its first, Shift+Tab from its first to its last. */
function walkOk(w) {
  var all = w.fwd.concat(w.back), out = all.filter(function (r) { return !r.inside; });
  var round = function (seq, from, to) {
    for (var i = 1; i < seq.length; i++) if (seq[i - 1].at === from(seq[i - 1]) && seq[i].at === to(seq[i])) return true;
    return false;
  };
  var fwdRound = round(w.fwd, function (r) { return r.stops - 1; }, function () { return 0; });
  var backRound = round(w.back, function () { return 0; }, function (r) { return r.stops - 1; });
  return { ok: out.length === 0 && fwdRound && backRound && all.length === 42,
           detail: (out.length ? 'LEFT THE SHEET for ' + out.map(function (r) { return r.name; }).slice(0, 3).join(', ') + '; ' : '') +
                   'Tab: ' + w.fwd.map(function (r) { return r.name; }).join(' > ') + (fwdRound ? ' (round from the last to the first)' : ' (NEVER ROUND)') +
                   '; Shift+Tab: ' + w.back.map(function (r) { return r.name; }).join(' < ') + (backRound ? ' (round from the first to the last)' : ' (NEVER ROUND)') };
}
function focusOk(m) {
  var sd = walkOk(m.sand), tm = walkOk(m.time), cu = walkOk(m.custom);
  return {
    tune: { ok: sd.ok && tm.ok, detail: 'Sand: ' + sd.detail + ' | Settings: ' + tm.detail },
    custom: { ok: cu.ok && m.closed && m.errors.length === 0, detail: cu.detail + (m.closed ? '; Escape closed it' : '; ESCAPE DID NOT CLOSE IT') + ' ' + m.errors.slice(0, 2).join(' | ') }
  };
}

/* ---- RESET ------------------------------------------------------------------------------- */
// A save with everything the reset names changed, and with what it must keep changed too (the
// mute button, a sequence, breathing, Full Zen, the screen not kept awake, what the app
// has learned and hinted). Real motion is left off: left on, it has a life of its own at the boot.
var CHANGED = {
  theme: 'lapis', sand: 'garnet', sandColor: '185,0.5,0.5', finish: 'copper', frame: false, layers: true, background: 'light', volume: 0.35, character: 'bamboo', ambience: 'rain', ambienceLevel: 0.7, chime: false,
  sandLevel: 0.4, bowlLevel: 1.6, bowlRings: 'tap', ambFade: 600000, silentRing: false, spatial: true, spatialDrift: false, restSound: 'birds',
  muted: true, zenFull: true, keepAwake: false, breath: true, breathPattern: 'box', durationMs: 600000, restMs: 120000, rounds: 3,
  motionSign: -1, mendNotes: 2, hintCrack: true, hintZen: 3, hintMotion: 3, tuneTab: 'time',
  quick: '2,25,3,45,90,99', endsAt: true                // (the Settings tab's: kept, as the durations are)
};
/** The reset link, the saved settings as text, and what the page and the engines show of the nine. */
function resetState(t) {
  return t.eval(function (key) {
    var Hg = window.Hourglass, el = document.getElementById('tune-reset'), q = document.getElementById('toast'), a = Hg.audio;
    var say = document.getElementById('tune-reset-say'), sb = say ? say.getBoundingClientRect() : null;
    var one = function (sel) { var c = document.querySelector(sel); return c ? (c.dataset.sand || c.dataset.finish || c.dataset.character || c.dataset.ambience) : null; };
    return {
      link: el ? [el.getAttribute('data-state'), (el.textContent || '').replace(/\s+/g, ' ').trim()] : null,
      saved: localStorage.getItem(key),
      shown: { theme: [document.documentElement.dataset.theme, one('#sands [aria-checked="true"]'), document.getElementById('theme-name') ? document.getElementById('theme-name').textContent : ''],
               finish: one('#finishes [aria-checked="true"]'), look: [Hg.renderer.look.sand, Hg.renderer.look.material],
               frame: ['none', ''].indexOf(one('#finishes [aria-checked="true"]') || '') < 0, layers: document.getElementById('opt-layers').checked,
               volume: [document.getElementById('volume').value, document.getElementById('volume-out').textContent],
               character: one('#characters [aria-checked="true"]'), ambience: one('#ambiences [aria-checked="true"]'), ambRow: !document.getElementById('amb-row').hidden,
               ambLevel: [document.getElementById('amb-level').value, document.getElementById('amb-out').textContent],
               sandLevel: [document.getElementById('sand-level').value, document.getElementById('sand-level-out').textContent],
               bowlLevel: [document.getElementById('bowl-level').value, document.getElementById('bowl-level-out').textContent], bowlRow: !document.getElementById('bowl-level-row').hidden,
               balance: document.getElementById('balance-open').textContent.trim(),
               rings: (document.querySelector('#rings [aria-checked="true"]') || {}).getAttribute ? document.querySelector('#rings [aria-checked="true"]').dataset.rings : null,
               fade: document.getElementById('opt-ambfade').checked, fadeRows: !document.getElementById('ambfade-rows').hidden, silent: document.getElementById('opt-silent').checked,
               spatial: document.getElementById('opt-spatial').checked,
               restSound: (document.querySelector('#rest-sound [aria-checked="true"]') || { dataset: {} }).dataset.restSound },
      engines: { frame: Hg.renderer.frame, layers: [Hg.sim.layers, Hg.renderer.layers], volume: a.volume, muted: a.muted, character: a.character, ambience: a.ambience,
                 ambLevel: a.ambLevel, chime: a.chimeEnabled, sandLevel: a.sandLevel, bowlLevel: a.bowlLevel, silentRing: a.silentRing, spatial: a._spatialWant, spatialDrift: a._drift,
                 restSound: a.restSound },
      toast: q.classList.contains('show') ? q.textContent : '',
      // (the polite status only a screen reader hears: its words, its role, where it is and how big it is drawn)
      say: say ? { text: say.textContent, role: say.getAttribute('role'), live: say.getAttribute('aria-live'), inSheet: !!say.closest('#sheet-settings'),
                   inPanel: !!say.closest('[role="tabpanel"]'), drawn: [sb.width, sb.height] } : null,
      alive: window.__alive === 1, state: Hg.timer.state, rem: Hg.timer.rem, events: window.__trace.take()
    };
  }, KEY);
}
/**
 * In the page: the clicks a finger or a key makes on the link from here on (when each was made, by its own
 * time, and when it was handled), when the question each asked was drawn (the frame after its own), and
 * the keys pressed there. `hold`: the page is held up for so long at the first tap, 'before' the link
 * hears it, 'after' (in the frame that would draw the question) or 'both'. Returns the link's middle.
 */
function watchLink(hold) {
  var el = document.getElementById('tune-reset'), b = el.getBoundingClientRect(), W = window.__link, held = false;
  function busy() { var t0 = performance.now(); while (performance.now() - t0 < hold.ms) { /* (the page is held up) */ } }
  if (!W) {
    W = window.__link = {};
    // (heard on the document, after the link itself)
    document.addEventListener('click', function (e) {
      if (!e.isTrusted || !el.contains(e.target)) return;
      W.clicks.push({ made: Math.round(e.timeStamp), handled: Math.round(performance.now()) });
      if (W.clicks.length === 1 && hold && hold.where !== 'before') requestAnimationFrame(busy);
      if (el.getAttribute('data-state') === 'armed' && !W.armed) {
        requestAnimationFrame(function () { requestAnimationFrame(function () { W.drawn.push(Math.round(performance.now())); }); });
      }
      W.armed = el.getAttribute('data-state') === 'armed';
    });
    document.addEventListener('keydown', function (e) {
      if (e.target === el) W.keys.push({ key: e.key, repeat: e.repeat, at: Math.round(e.timeStamp) });
    }, true);
    if (hold && hold.where !== 'after') document.addEventListener('pointerdown', function () { if (!held) { held = true; busy(); } }, true);
  }
  W.clicks = []; W.drawn = []; W.keys = []; W.armed = el.getAttribute('data-state') === 'armed';
  return { x: b.left + b.width / 2, y: b.top + b.height / 2 };
}
/** Real touches at one place, so many ms apart. Nothing is waited for between them: a page held up answers none. */
async function touches(t, at, gaps) {
  var sent = [t.touch.down(at.x, at.y), t.touch.up()];
  for (var i = 0; i < gaps.length; i++) {
    await sleep(gaps[i]);
    sent.push(t.touch.down(at.x, at.y), t.touch.up());
  }
  await Promise.all(sent);
}
var DOUBLE_GAP = 220;
async function reset(env, o) {
  o = o || {};
  var t = await env.open(Object.assign({ init: trace.recorder, storage: { 'hourglass.settings.v1': o.save || CHANGED } }, o.open || {})), m = {};
  var link = '#tune-reset';
  try {
    await sleep(900);
    await t.eval(function () { window.__alive = 1; });
    await tune.show(t, link);
    m.place = await t.eval(function () {
      var el = document.getElementById('tune-reset'), p = el && el.closest('[role="tabpanel"]');
      return el ? { tag: el.tagName, type: el.getAttribute('type'), row: el.classList.contains('row') || !!el.closest('.row'), panel: p ? p.id : null, last: !!p && p.lastElementChild === el,
                    rows: document.querySelectorAll('#sheet-settings .row').length } : null;
    });
    await t.eval(function () { window.__trace.take(); });
    m.idle = await resetState(t);
    // the first tap only asks, and more than five seconds later it asks still (to 1.27.0 it gave up after three)
    await t.page.tap(link);
    var t0 = Date.now();
    await sleep(700);
    m.asked = await resetState(t);
    await t.page.waitForFunction(function () { return document.getElementById('tune-reset').getAttribute('data-state') !== 'armed'; }, null, { timeout: 4800 }).catch(function () {});
    m.waited = Date.now() - t0;
    m.still = await resetState(t);
    // another tab shown; asked again, and Tune closed; asked again, and the About sheet opened and closed
    await tapTab(t, 'sound');
    await tapTab(t, 'time');
    m.otherTab = await resetState(t);
    await tune.show(t, link);
    await t.page.tap(link);
    await sleep(150);
    await tune.close(t);
    await tune.show(t, link);
    m.closed = await resetState(t);
    await t.page.tap(link);
    await sleep(150);
    m.asks = (await resetState(t)).link[0];
    await aboutOpen(t);
    await t.page.keyboard.press('Escape');
    await aboutGone(t);
    await tune.show(t, link);
    m.about = await resetState(t);
    // a double tap is one tap (two real touches, the second made once the question is drawn), and still only asks
    for (var tries = 1; ; tries++) {
      var at = await t.eval(watchLink), w;
      await touches(t, at, [DOUBLE_GAP]);
      await sleep(700);
      m.double = await resetState(t);
      w = await t.eval(function () { return window.__link; });
      m.pair = w.clicks.length === 2 ? { apart: w.clicks[1].made - w.clicks[0].made, drawn: w.drawn[0] - w.clicks[0].made } : null;
      if (m.pair && m.pair.apart < 390 && m.pair.apart > m.pair.drawn + 20) break;
      if (tries === 3) throw new Error('no double tap on a question that is drawn in three goes: ' + JSON.stringify(w));
      await tapTab(t, 'time');                         // (not a double tap, or a page held up: the question taken back, and again)
      await tune.show(t, link);
      await resetState(t);
    }
    // the second tap
    await t.page.tap(link);
    await sleep(120);
    m.done = await resetState(t);
    await sleep(400);                                  // (the toast comes in over 0.3 s)
    m.doneToast = await toastBox(t);
    await sleep(500);                                  // the cross-fade
    m.later = await resetState(t);
    // and once more, with nothing left to put back
    await sleep(1800);                                 // (the toast has gone)
    await t.page.tap(link);
    await sleep(700);
    await t.eval(function () { window.__trace.take(); });
    await t.page.tap(link);
    await sleep(700);
    m.again = await resetState(t);
    // the question answered by a double tap: it is one answer, and asks nothing new
    await sleep(500);
    await t.page.tap(link);
    await sleep(700);
    m.askedLast = (await resetState(t)).link[0];
    await t.eval(function () { var el = document.getElementById('tune-reset'); el.click(); el.click(); });
    await sleep(500);
    m.twice = await resetState(t);
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
/** The question asked on the Settings tab, and the Settings tab's own button tapped. */
async function resetSameTab(env, o) {
  var t = await env.open(Object.assign({ init: trace.recorder, storage: { 'hourglass.settings.v1': CHANGED } }, o || {})), m = {};
  try {
    await sleep(900);
    await tune.show(t, '#tune-reset');
    await t.page.tap('#tune-reset');
    await sleep(300);
    m.asked = await resetState(t);
    await tapTab(t, 'time');
    m.after = await resetState(t);
    m.tab = await t.eval(function () { return document.querySelector('#tune-tabs [aria-selected="true"]').dataset.tab; });
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
function resetSameTabOk(m) {
  var said = function (st) { return st.say ? st.say.text : null; };
  return { ok: m.asked.link.join('|') === 'armed|' + SURE && said(m.asked) === SURE && m.tab === 'time' && m.after.link.join('|') === 'idle|' + ASK && said(m.after) === '' && m.after.saved === m.asked.saved && m.errors.length === 0,
           detail: 'asked: the link ' + m.asked.link.join(': ') + '; its own tab tapped (' + m.tab + ' shown): the link ' + m.after.link.join(': ') + ', the status ' + JSON.stringify(said(m.after)) + ' ' + m.errors.slice(0, 2).join(' | ') };
}
/**
 * The question answered by a real double tap (two touches BUSY_GAP ms apart) while the answer's own work
 * holds the page: the reset's save takes BUSY_MS longer here (localStorage.setItem, once), so the second
 * tap is handled only after it. The page tells when each click was made and when it was handled. A pair
 * the machine did not send as a double tap, or a page that was not held up, measures nothing: again, three times at most.
 */
var BUSY_GAP = 220, BUSY_MS = 500;
// `phone`: as on an iPhone, where the finger lands on the control's haptic label and the link hears a click the label hands on.
async function resetBusy(env, phone, o) {
  for (var tries = 1; ; tries++) {
    var m = await resetBusyOnce(env, phone, o), c = m.clicks;
    if (c.length === 2 && c[1].made - c[0].made > 100 && c[1].made - c[0].made < 400 && c[1].handled - c[0].handled >= BUSY_MS) return m;
    if (tries === 3) throw new Error('no double tap on a busy page in three goes: ' + JSON.stringify(c));
  }
}
async function resetBusyOnce(env, phone, o) {
  var routes = (phone ? [broken(env, 'index.html', before(noVibrate))] : []).concat(o && o.routes || []);
  var t = await env.open({ init: trace.recorder, storage: { 'hourglass.settings.v1': CHANGED }, routes: routes }), m = { phone: !!phone };
  try {
    await sleep(900);
    await tune.show(t, '#tune-reset');
    await t.page.tap('#tune-reset');
    await sleep(700);
    var at = await t.eval(function (busy) {
      var el = document.getElementById('tune-reset'), b = el.getBoundingClientRect(), set = Storage.prototype.setItem, held = false;
      window.__clicks = [];
      document.addEventListener('click', function (e) {
        // (the finger's own click: not the one a label hands on, nor its switch's)
        if (e.isTrusted && el.contains(e.target) && e.target.tagName !== 'INPUT') window.__clicks.push({ made: Math.round(e.timeStamp), handled: Math.round(performance.now()) });
      }, true);
      Storage.prototype.setItem = function () {
        var r = set.apply(this, arguments), t0 = performance.now();
        if (!held && window.__clicks.length) { held = true; while (performance.now() - t0 < busy) { /* (the page is busy) */ } }
        return r;
      };
      return { x: b.left + b.width / 2, y: b.top + b.height / 2, label: !!el._haptic };
    }, BUSY_MS);
    m.label = at.label;
    m.asked = await resetState(t);
    // (nothing is waited for between the touches: the page answers none of them while it is busy)
    var sent = [t.touch.down(at.x, at.y), t.touch.up()];
    await sleep(BUSY_GAP);
    sent.push(t.touch.down(at.x, at.y), t.touch.up());
    await Promise.all(sent);
    await sleep(1200);
    m.done = await resetState(t);
    m.clicks = await t.eval(function () { return window.__clicks; });
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
/** One answer: `once` (one save and one buzz of it, the look put back), and `idle` (the link and the status ask nothing new). */
function resetBusyOk(m) {
  var saves = m.done.events.filter(function (e) { return e[0] === 'save'; }), buzzes = m.done.events.filter(function (e) { return e[0] === 'buzz'; }), c = m.clicks;
  // (an iPhone's ticks are its labels' own, and in no trace: HAPTIC)
  var buzzed = JSON.stringify(buzzes), one = m.phone ? '[]' : '[["buzz",12]]';
  var how = (m.label ? 'by its haptic label, ' : '') + 'the two taps ' + (c[1].made - c[0].made) + ' ms apart, handled ' + (c[1].handled - c[0].handled) + ' ms apart: ';
  return {
    once: { ok: m.label === m.phone && m.asked.link[0] === 'armed' && saves.length === 1 && saves[0][1].background === 'dark' && buzzed.indexOf(one.slice(0, -1)) === 0 && m.errors.length === 0,
            detail: how + saves.length + ' saved, buzzes ' + buzzed + ' ' + m.errors.slice(0, 2).join(' | ') },
    idle: { ok: m.done.link.join('|') === 'idle|' + ASK && !!m.done.say && m.done.say.text === '' && buzzed === one,
            detail: how + 'the link ' + m.done.link.join(': ') + ', the status ' + JSON.stringify(m.done.say ? m.done.say.text : null) + ', buzzes ' + buzzed }
  };
}
/**
 * Quick or late taps on the idle link that only ask, and a tap after them that answers, all real touches.
 *   HELD_BEFORE   two, HELD_GAP ms apart, no double tap, the page held up for HELD_MS as the first lands: the
 *                 link comes to both at once
 *   HELD_AFTER    the same two, the page held up in the frame after the first was handled: the question is in
 *                 the page, not yet drawn, when the second is made
 *   BURST         three, BURST_GAP ms apart: the third more than 0.4 s after the question was drawn, and less
 *                 than that after the second
 * `made` says whether the taps came as they were meant to (the machine may be late): if not they measure
 * nothing, and it is done again, three times at most.
 */
var HELD_GAP = 550, HELD_MS = 900, BURST_GAP = 260;
var HELD_BEFORE = { gaps: [HELD_GAP], hold: { where: 'before', ms: HELD_MS }, made: function (c) {
  return c[1].made - c[0].made >= 450 && c[0].handled > c[1].made && c[1].handled - c[0].handled < 300;
} };
var HELD_AFTER = { gaps: [HELD_GAP], hold: { where: 'after', ms: HELD_MS }, made: function (c, drawn) {
  return c[1].made - c[0].handled >= 420 && c[0].handled - c[0].made < 300 && drawn > c[1].made && c[1].handled - c[0].handled >= 420;
} };
var BURST = { gaps: [BURST_GAP, BURST_GAP], made: function (c, drawn) {
  return c[1].made - c[0].made < 390 && c[2].made - c[1].made < 390 && c[2].made - drawn >= 410;
} };
async function resetTaps(env, how, o) {
  for (var tries = 1; ; tries++) {
    var m = await resetTapsOnce(env, how, o);
    if (m.clicks.length === how.gaps.length + 1 && m.drawn > 0 && how.made(m.clicks, m.drawn)) return m;
    if (tries === 3) throw new Error('the taps did not come as meant in three goes: ' + JSON.stringify([m.clicks, m.drawn]));
  }
}
async function resetTapsOnce(env, how, o) {
  var t = await env.open(Object.assign({ init: trace.recorder, storage: { 'hourglass.settings.v1': CHANGED } }, o || {})), m = {};
  try {
    await sleep(900);
    await tune.show(t, '#tune-reset');
    var at = await t.eval(watchLink, how.hold);
    m.idle = await resetState(t);
    await touches(t, at, how.gaps);
    await sleep(1000);
    var w = await t.eval(function () { return window.__link; });
    m.clicks = w.clicks.slice(); m.drawn = w.drawn[0];
    m.asked = await resetState(t);
    await t.page.tap('#tune-reset');
    await sleep(300);
    m.done = await resetState(t);
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
/** `asks` (the taps only ask: nothing saved, one buzz), and `answers` (the tap after them does). */
function resetTapsOk(m) {
  var c = m.clicks, saves = m.done.events.filter(function (e) { return e[0] === 'save'; }), t0 = c[0].made;
  return {
    asks: { ok: m.idle.link[0] === 'idle' && m.asked.link.join('|') === 'armed|' + SURE && m.asked.saved === m.idle.saved && JSON.stringify(m.asked.events) === '[["buzz",8]]' && m.errors.length === 0,
            detail: 'taps made at ' + c.map(function (x) { return x.made - t0; }).join(', ') + ' ms and handled at ' + c.map(function (x) { return x.handled - t0; }).join(', ') + ', the question drawn at ' + (m.drawn - t0) +
                    ': the link ' + m.asked.link.join(': ') + ', ' + JSON.stringify(m.asked.events).slice(0, 120) + (m.asked.saved === m.idle.saved ? '' : ' AND THE SAVE CHANGED') + ' ' + m.errors.slice(0, 2).join(' | ') },
    answers: { ok: m.done.link.join('|') === 'idle|' + ASK && saves.length === 1 && saves[0][1].background === 'dark',
               detail: 'the tap after them: the link ' + m.done.link.join(': ') + ', ' + saves.length + ' saved' }
  };
}
/**
 * The link by the keyboard: Enter held down for KEY_HELD ms, with a keyboard's own repeats (the first after
 * half a second, then 30 a second), and a press after it; Enter twice, KEY_GAP ms apart; the same two of
 * Space. Keys that came too late or too early measure nothing: again, three times at most.
 */
var KEY_HELD = 650, KEY_GAP = 600;
async function resetKeys(env, o) {
  for (var tries = 1; ; tries++) {
    var m = await resetKeysOnce(env, o);
    if (m.late.length === 0) return m;
    if (tries === 3) throw new Error('the keys did not come as meant in three goes: ' + m.late.join('; '));
  }
}
async function resetKeysOnce(env, o) {
  var t = await env.open(Object.assign({ init: trace.recorder, storage: { 'hourglass.settings.v1': CHANGED } }, o || {})), m = { late: [] }, kb = t.page.keyboard;
  function watched() { return t.eval(function () { return window.__link; }); }
  /** A question still up is taken back, whatever came before: each of the four begins at the idle link. */
  async function fresh() {
    await tapTab(t, 'time');
    await tune.show(t, '#tune-reset');
    await t.page.focus('#tune-reset');
    await resetState(t);
  }
  async function held(key) {
    await fresh();
    await t.eval(watchLink);
    var t0 = Date.now();
    await kb.down(key);                                // (a key that is down already comes as its repeat)
    await sleep(500);
    while (Date.now() - t0 < KEY_HELD) { await kb.down(key); await sleep(33); }
    await kb.up(key);
    await sleep(700);
    var w = await watched(), rep = w.keys.filter(function (k) { return k.repeat; }), last = rep.length ? rep[rep.length - 1].at : 0;
    // (Space clicks as it is let go: there its question is drawn after the last repeat)
    if (rep.length < 2 || (key === 'Enter' && last - w.drawn[0] < 410)) m.late.push(key + ' held: ' + JSON.stringify(w));
    var st = await resetState(t);
    st.keys = key + ' down for ' + (last - w.keys[0].at) + ' ms, ' + rep.length + ' repeats';
    return st;
  }
  async function twice(key) {
    await fresh();
    await t.eval(watchLink);
    await kb.press(key);
    await sleep(KEY_GAP);
    await kb.press(key);
    await sleep(700);
    var w = await watched(), first = w.keys[0], second = w.keys[1];
    if (w.keys.length !== 2 || (w.drawn.length && second.at - w.drawn[0] < 410)) m.late.push(key + ' twice: ' + JSON.stringify(w));
    var st = await resetState(t);
    st.keys = key + ', ' + key + ' ' + (second.at - first.at) + ' ms apart';
    return st;
  }
  try {
    await sleep(900);
    await tune.show(t, '#tune-reset');
    m.idle = await resetState(t);
    m.held = await held('Enter');
    await kb.press('Enter');
    await sleep(700);
    m.answered = await resetState(t);
    m.enter = await twice('Enter');
    m.space = await twice('Space');
    m.spaceHeld = await held('Space');
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
/** `held` (one long press asks, saves nothing, and the next press answers), and `presses` (two presses ask and answer, Enter and Space). */
function resetKeysOk(m) {
  var saves = m.answered.events.filter(function (e) { return e[0] === 'save'; });
  var both = function (st) { return st.link.join('|') === 'idle|' + ASK && JSON.stringify(st.events) === '[["buzz",8],["save",{}],["buzz",12]]'; };
  var asks = function (st) { return st.link.join('|') === 'armed|' + SURE && JSON.stringify(st.events) === '[["buzz",8]]'; };
  var says = function (st) { return st.keys + ': the link ' + st.link.join(': ') + ', ' + JSON.stringify(st.events).slice(0, 120); };
  return {
    held: { ok: m.idle.link[0] === 'idle' && asks(m.held) && m.held.saved === m.idle.saved && m.answered.link.join('|') === 'idle|' + ASK && saves.length === 1 && saves[0][1].background === 'dark' &&
                asks(m.spaceHeld) && m.errors.length === 0,
            detail: says(m.held) + (m.held.saved === m.idle.saved ? '' : ' AND THE SAVE CHANGED') + '; the next press: ' + m.answered.link.join(': ') + ', ' + saves.length + ' saved; ' + says(m.spaceHeld) + ' ' + m.errors.slice(0, 2).join(' | ') },
    presses: { ok: both(m.enter) && both(m.space), detail: says(m.enter) + '; ' + says(m.space) }
  };
}
function names(ev) { return ev.map(function (e) { return e[0]; }); }
/** A trace as text, each save's keys in one order (what is saved is compared, not the order the recorder lists it in). */
function evText(ev) {
  return JSON.stringify(ev.map(function (e) {
    return e.map(function (a) {
      if (!a || typeof a !== 'object' || Array.isArray(a)) return a;
      var o = {}; Object.keys(a).sort().forEach(function (k) { o[k] = a[k]; }); return o;
    });
  }));
}
/** The keys of two saves (as text) that differ, apart from those in `but`. */
function differing(a, b, but) {
  var x = JSON.parse(a), y = JSON.parse(b), out = [];
  Object.keys(x).concat(Object.keys(y)).forEach(function (k) {
    if (out.indexOf(k) < 0 && !(but && k in but) && JSON.stringify(x[k]) !== JSON.stringify(y[k])) out.push(k);
  });
  return out;
}
function resetOk(m, save) {
  save = save || CHANGED;
  var before = m.idle.saved, was = JSON.parse(before), now = JSON.parse(m.done.saved);
  // (what differed: as the app had it before the tap, a sand and a finish made from the saved material included)
  var keys = Object.keys(BACK), differ = keys.filter(function (k) { return was[k] !== BACK[k]; });
  var untouched = function (st) { return st.saved === before && st.alive; };
  var quiet = function (st) { return names(st.events).filter(function (n) { return n !== 'buzz'; }).length === 0; };
  // 1. the first tap
  var ask = {
    ok: !!m.place && m.place.tag === 'BUTTON' && m.place.type === 'button' && !m.place.row && m.place.panel === 'panel-time' && m.place.last && m.place.rows === tune.ROWS &&
        m.idle.link.join('|') === 'idle|' + ASK && m.asked.link.join('|') === 'armed|' + SURE && untouched(m.asked) && JSON.stringify(m.asked.events) === '[["buzz",8]]' &&
        m.still.link.join('|') === 'armed|' + SURE && untouched(m.still) && m.still.events.length === 0 && m.waited >= 5000,
    detail: JSON.stringify(m.place) + '; ' + m.idle.link.join(': ') + ' → ' + m.asked.link.join(': ') + ' ' + JSON.stringify(m.asked.events) + (untouched(m.asked) ? '' : ' AND THE SAVE CHANGED') +
            ' → after ' + (m.waited / 1000).toFixed(1) + ' s ' + m.still.link.join(': ') + (untouched(m.still) ? '' : ' AND THE SAVE CHANGED')
  };
  // (showing another tab saves that tab: tuneTab is not the reset's)
  var gives = {
    ok: m.otherTab.link.join('|') === 'idle|' + ASK && differing(m.otherTab.saved, before).length === 0 && m.closed.link.join('|') === 'idle|' + ASK && untouched(m.closed) &&
        m.asks === 'armed' && m.about.link.join('|') === 'idle|' + ASK && untouched(m.about) &&
        m.double.link.join('|') === 'armed|' + SURE && untouched(m.double) && quiet(m.double),
    detail: 'another tab shown: ' + m.otherTab.link[0] + '; Tune closed: ' + m.closed.link[0] + '; asked again (' + m.asks + ') and About opened: ' + m.about.link[0] + '; a double tap (' + m.pair.apart + ' ms apart, the question drawn after ' + m.pair.drawn + ' ms): ' + m.double.link[0] + ' ' + JSON.stringify(m.double.events) +
            (untouched(m.double) ? '' : ' AND THE SAVE CHANGED')
  };
  // 2. what is put back, and what is kept
  var notBack = keys.filter(function (k) { return now[k] !== BACK[k]; }), lost = differing(before, m.done.saved, BACK);
  var defaults = keys.filter(function (k) { return m.defaults && m.defaults[k] !== BACK[k]; });
  var back = {
    ok: notBack.length === 0 && defaults.length === 0 && differ.every(function (k) { return !(k in save) || was[k] === save[k]; }) && Object.keys(was).join() === Object.keys(now).join(),
    detail: notBack.length ? 'not put back: ' + notBack.map(function (k) { return k + ' ' + JSON.stringify(now[k]); }).join(', ')
                           : differ.length + ' of the ' + keys.length + ' records of the ' + BACK_NAMED + ' it names differed (' + differ.join(', ') + '), all are a new install\'s'
  };
  var kept = {
    ok: lost.length === 0 && Object.keys(was).length >= 32 && m.done.alive && m.later.alive && m.done.state === m.idle.state && m.done.rem === m.idle.rem && m.later.saved === m.done.saved,
    detail: lost.length ? 'changed besides the seventeen: ' + lost.map(function (k) { return k + ' ' + JSON.stringify(was[k]) + ' → ' + JSON.stringify(now[k]); }).join(', ')
                        : (Object.keys(was).length - keys.length) + ' other keys as they were (muted ' + now.muted + ', breath ' + now.breath + ' ' + now.breathPattern +
                          ', zenFull ' + now.zenFull + ', keepAwake ' + now.keepAwake + ', silentRing ' + now.silentRing + ', tuneTab ' + now.tuneTab + '); the page not loaded again: ' + (m.done.alive && m.later.alive) +
                          '; the glass ' + m.done.state
  };
  // 3. what the engines are told, in order: only what differed
  // (the background is shown at once, in the tap: the dark look, by the renderer's shading)
  var told = { background: ['renderer.setPaper', false], volume: ['audio.setVolume', BACK.volume], character: ['audio.setCharacter', BACK.character], ambience: ['audio.setAmbience', BACK.ambience, false],
               ambienceLevel: ['audio.setAmbienceLevel', BACK.ambienceLevel, false], chime: ['audio.setChimeEnabled', BACK.chime],
               sandLevel: ['audio.setSandLevel', BACK.sandLevel], bowlLevel: ['audio.setBowlLevel', BACK.bowlLevel] };
  // (Surround's two records are one row: if either differed, whether the water moves and then the stage; then During a rest, last)
  var toldSpatial = [['audio.setDrift', BACK.spatialDrift], ['audio.setSpatial', BACK.spatial]], toldRest = ['audio.setRestSound', BACK.restSound];
  // (the sand, its finish and the material are one look: one call, Sahara Quartz over walnut, the renderer's own bundle)
  var faded = { look: [['renderer.setTheme', BACK.theme]], frame: [['renderer.setFrame', BACK.frame]], layers: [['sim.setLayers', BACK.layers], ['renderer.setLayers', BACK.layers]] };
  var change = {}, wantNow, wantLater = [];
  differ.forEach(function (k) { change[k] = BACK[k]; });
  wantNow = [['save', change]].concat(Object.keys(told).filter(function (k) { return differ.indexOf(k) >= 0; }).map(function (k) { return told[k]; }));
  if (differ.indexOf('spatial') >= 0 || differ.indexOf('spatialDrift') >= 0) wantNow = wantNow.concat(toldSpatial);
  if (differ.indexOf('restSound') >= 0) wantNow.push(toldRest);
  if (!('haptics' in save) || save.haptics) wantNow.push(['buzz', 12]);
  Object.keys(faded).forEach(function (k) {
    if (k === 'look' ? differ.some(function (d) { return d === 'theme' || d === 'sand' || d === 'finish'; }) : differ.indexOf(k) >= 0) wantLater = wantLater.concat(faded[k]);
  });
  var engines = {
    ok: evText(m.done.events) === evText(wantNow) && JSON.stringify(m.later.events) === JSON.stringify(wantLater),
    detail: 'in the tap ' + JSON.stringify(m.done.events) + (evText(m.done.events) === evText(wantNow) ? '' : ' FOR ' + JSON.stringify(wantNow)) +
            '; behind the cross-fade ' + JSON.stringify(m.later.events) + (JSON.stringify(m.later.events) === JSON.stringify(wantLater) ? '' : ' FOR ' + JSON.stringify(wantLater))
  };
  // 4. what the page shows, and what it says
  var sh = m.later.shown, en = m.later.engines;
  var shown = {
    ok: sh.theme[0] === BACK.sand && sh.theme[1] === BACK.sand && sh.theme[2] === 'Sahara Quartz' && sh.finish === BACK.finish && sh.look.join() === 'sahara,sahara' &&
        now.sandColor === (save.sandColor || '') && sh.frame === BACK.frame && sh.layers === BACK.layers && sh.volume.join() === '80,80' && sh.character === BACK.character &&
        sh.ambience === BACK.ambience && sh.ambRow === false && sh.ambLevel[0] === '50' && sh.balance === 'Balance' &&
        en.frame === BACK.frame && en.layers.join() === 'false,false' && en.volume === BACK.volume && en.character === BACK.character && en.ambience === BACK.ambience &&
        en.ambLevel === BACK.ambienceLevel && en.chime === BACK.chime && en.muted === !!save.muted &&
        sh.sandLevel.join() === '100,100' && sh.bowlLevel.join() === '50,50' && sh.bowlRow === BACK.chime && sh.rings === BACK.bowlRings && sh.fade === false && sh.fadeRows === false &&
        en.sandLevel === BACK.sandLevel && en.bowlLevel === BACK.bowlLevel &&
        sh.silent === ('silentRing' in save ? save.silentRing : true) && en.silentRing === sh.silent && sh.spatial === false && en.spatial === BACK.spatial && en.spatialDrift === BACK.spatialDrift &&
        sh.restSound === BACK.restSound && en.restSound === BACK.restSound,
    detail: JSON.stringify(sh) + ' ' + JSON.stringify(en)
  };
  var says = {
    ok: m.done.link.join('|') === 'idle|' + ASK && m.done.toast === DONE && above(m.doneToast),
    detail: 'the link ' + m.done.link.join(': ') + '; ' + toastSays(m.doneToast)
  };
  // 5. with nothing left to put back: saved once, no engine told
  var wantAgain = [['save', {}]].concat(!('haptics' in save) || save.haptics ? [['buzz', 12]] : []);
  var again = {
    ok: JSON.stringify(m.again.events) === JSON.stringify(wantAgain) && m.again.saved === m.done.saved && m.again.link[0] === 'idle' && m.again.toast === DONE && m.errors.length === 0,
    detail: JSON.stringify(m.again.events) + ' ' + m.errors.slice(0, 2).join(' | ')
  };
  // ... and answered by a double tap: once, the link idle after it, the status empty
  var twice = {
    ok: m.askedLast === 'armed' && JSON.stringify(m.twice.events) === JSON.stringify(wantAgain) && m.twice.saved === m.done.saved && m.twice.link.join('|') === 'idle|' + ASK &&
        !!m.twice.say && m.twice.say.text === '',
    detail: 'asked (' + m.askedLast + '), then two taps: ' + JSON.stringify(m.twice.events) + ', the link ' + m.twice.link.join(': ') + ', the status ' + JSON.stringify(m.twice.say ? m.twice.say.text : null)
  };
  // 6. the first tap's question is said to a screen reader too: a polite status in the sheet, drawn
  // nowhere, holds it while the link is armed, and is empty once the question is taken back or answered
  var sayText = function (st) { return st.say ? st.say.text : null; };
  var sv = m.asked.say;
  var speaks = {
    ok: !!sv && sv.role === 'status' && sv.live === 'polite' && sv.inSheet && !sv.inPanel && sv.drawn[0] <= 1 && sv.drawn[1] <= 1 &&
        sayText(m.idle) === '' && sayText(m.asked) === SURE && m.asked.toast === '' && sayText(m.still) === SURE && sayText(m.otherTab) === '' && sayText(m.about) === '' &&
        sayText(m.closed) === '' && sayText(m.double) === SURE && sayText(m.done) === '' && sayText(m.again) === '',
    detail: (sv ? JSON.stringify({ role: sv.role, live: sv.live, inSheet: sv.inSheet, inPanel: sv.inPanel, drawn: sv.drawn }) : 'no status') +
            '; said: idle ' + JSON.stringify(sayText(m.idle)) + ', first tap ' + JSON.stringify(sayText(m.asked)) + ' (toast ' + JSON.stringify(m.asked.toast) + '), after 5 s ' +
            JSON.stringify(sayText(m.still)) + ', another tab ' + JSON.stringify(sayText(m.otherTab)) + ', Tune closed ' + JSON.stringify(sayText(m.closed)) +
            ', a double tap ' + JSON.stringify(sayText(m.double)) + ', answered ' + JSON.stringify(sayText(m.done)) + ', again ' + JSON.stringify(sayText(m.again))
  };
  return { ask: ask, gives: gives, back: back, kept: kept, engines: engines, shown: shown, says: says, again: again, twice: twice, speaks: speaks };
}

/* ---- HINT -------------------------------------------------------------------------------- */
// At 393 x 852, at 122a7fd (the Tune before its edges; measured with the same page, deviceScaleFactor
// 2 and 3 alike): the sheet, the tab row, the scroller and each tab's first row (its first card,
// row or slider row), [left, top, right, bottom] in CSS px. The edges are laid over the rows and
// must move none of them.
var HINT_SIZE = [393, 852];
// (All of it stands 25 px higher than at 122a7fd, and than to 1.25.0, where the sheet's top was at 459: the bar under the
// glass is a line taller for the Patterns pill, the glass stands higher over it, and the sheet's top is 44 px under its
// neck. Nothing else moved: each box is as wide and as tall as it was, and the rows' box ends where it did.)
var BEFORE = {
  sheet: [0, 434, 393, 852], tabs: [16, 454, 329, 496], body: [16, 502, 377, 836],
  // (Sand's first control is its first sand since 1.14.0, measured at 393 x 852 with the edges taken out of the page;
  // it stood where the first material card stood, its top at 530, to 1.26.1. From 1.27.0 the line of the awareness themes
  // stands there, and the first sand, as wide and as tall as it was, 96 px lower: the line's 56 and the heading over the sands)
  sand: [16, 626, 85, 715.05],
  row: { sand: [16, 530, 377, 586], glass: [16, 530, 377, 776], sound: [20, 516, 373, 546], time: [16, 514, 377, 600.75] }
};
// (The Settings tab's first row is Real motion since 1.28.0, measured again with the edges taken out of the
// page: no heading stands over it, so its card begins 12 px under the rows' own top)
// (1.15.0: the Glass tab's first row is its shape picker, .shape-pick, in the place where the
// frame's row stood at 122a7fd ([16, 555, 377, 609.25] then); it is taller, and the frames are
// now under it)
/** The edges as they are now: shown or not (their opacity, once a transition is done), where, and what they are. */
function edges(t) {
  return t.eval(function () {
    var s = document.getElementById('sheet-settings'), b = s.querySelector('.sheet-body'), p = s.querySelector('[role="tabpanel"]:not([hidden])');
    var top = s.querySelector('.edge-top'), more = s.querySelector('.edge-more'), mark = more ? more.querySelector('svg path, svg polyline') : null;
    function R(el) { var r = el.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom].map(function (v) { return Math.round(v * 100) / 100; }); }
    function look(el) {
      if (!el) return null;
      var cs = getComputedStyle(el);
      return { box: R(el), opacity: +cs.opacity, events: cs.pointerEvents, hidden: el.getAttribute('aria-hidden'), fade: cs.transitionDuration, kids: el.querySelectorAll('*').length };
    }
    var row = p ? p.querySelector('#themes, .row, .slider-row, .shape-pick, .quick-pick') : null, sand = p ? p.querySelector('#sands [data-sand]') : null;
    return {
      tab: p ? p.getAttribute('data-tab') : null, scrolled: b.scrollTop, left: b.scrollHeight - b.clientHeight - b.scrollTop, length: b.scrollHeight, view: b.clientHeight,
      sheet: R(s), tabs: R(document.getElementById('tune-tabs')), body: R(b), row: row ? R(row) : null, sand: sand ? R(sand) : null,
      top: look(top), more: look(more), mark: mark ? R(mark) : null, markEvents: mark ? getComputedStyle(mark.ownerSVGElement).pointerEvents : null,
      own: (function () { var g = document.getElementById('sandcolor-rows'); return !!g && !g.hidden && g.getClientRects().length > 0; })(),
      report: (function () { var a = document.getElementById('realsand-report'); return !!a && !a.hidden && a.getClientRects().length > 0; })(),
      line: (function () { var l = document.getElementById('fallback-line'); return !!l && !l.hidden && l.getClientRects().length > 0; })()
    };
  });
}
function scrollBody(t, where) {
  return t.eval(function (w) {
    var b = document.querySelector('#sheet-settings .sheet-body');
    b.scrollTop = w === 'end' ? b.scrollHeight : w === 'middle' ? Math.round((b.scrollHeight - b.clientHeight) / 2) : typeof w === 'number' ? w : 0;
    return b.scrollTop;
  }, where);
}
/** Each tab at its top, then each tab that scrolls in its middle and at its end; then a finger on the hint's place. */
async function hint(env, o) {
  o = o || {};
  var t = await env.open(Object.assign({ viewport: { width: HINT_SIZE[0], height: HINT_SIZE[1] } }, o.open || {})), m = { at: {}, middle: {}, end: {} };
  try {
    await sleep(700);
    await tune.open(t);
    for (var k = 0; k < TABS.length; k++) {
      await tapTab(t, TABS[k]);
      if (o.reduced) { m.at[TABS[k]] = await edges(t); continue; }      // (read at once: nothing may fade)
      await sleep(400);
      m.at[TABS[k]] = await edges(t);
    }
    if (o.reduced) {
      // scrolled and back: each edge is there, or not, in the very frame after
      await tapTab(t, 'sand');
      await scrollBody(t, 'middle'); await t.eval(function () { return new Promise(function (r) { requestAnimationFrame(function () { r(); }); }); });
      m.middle.sand = await edges(t);
    } else {
      for (k = 0; k < TABS.length; k++) {
        if (m.at[TABS[k]].left <= 2) continue;
        await tapTab(t, TABS[k]);
        await scrollBody(t, 'middle'); await sleep(400);
        m.middle[TABS[k]] = await edges(t);
        await scrollBody(t, 'end'); await sleep(400);
        m.end[TABS[k]] = await edges(t);
      }
      // a finger where the hint is, on a tab at its top: the row or sand under it answers (the lowest
      // point of the hint over one). The Sand tab first; where its hint lies over no row or sand (as
      // when Grain's name and note were under it there, which took no tap),
      // the first of the other tabs whose hint lies over one
      var e, pt, onTab = null, TRY = ['sand', 'time', 'sound', 'glass'];
      var STATE = function (q) {
        var p = document.querySelector('#sheet-settings [role="tabpanel"]:not([hidden])'), hosts = p.querySelectorAll('#sands [data-sand], label.row'), host = null, i, r;
        for (i = 0; i < hosts.length; i++) { r = hosts[i].getBoundingClientRect(); if (q.x >= r.left && q.x <= r.right && q.y >= r.top && q.y <= r.bottom) host = hosts[i]; }
        var hit = document.elementFromPoint(q.x, q.y);
        var name = !host ? null : host.dataset.sand ? 'the ' + host.dataset.sand + ' sand' : 'the row of #' + host.htmlFor;
        var on = !host ? null : host.dataset.sand ? host.getAttribute('aria-checked') : String(document.getElementById(host.htmlFor).checked);
        return { host: name, on: on, hit: hit ? (hit.closest('.edge') ? 'the hint' : hit.closest('#sands [data-sand], label.row') ? 'a row' : hit.tagName) : null,
                 sel: !host ? null : host.dataset.sand ? '#sands [data-sand="' + host.dataset.sand + '"]' : 'label.row[for="' + host.htmlFor + '"]' };
      };
      // (the same row or sand after the tap, wherever it then stands: a switch may show a row more and scroll its tab)
      var AGAIN = function (sel) {
        var host = sel ? document.querySelector(sel) : null;
        return { host: !host ? null : host.dataset.sand ? 'the ' + host.dataset.sand + ' sand' : 'the row of #' + host.htmlFor,
                 on: !host ? null : host.dataset.sand ? host.getAttribute('aria-checked') : String(document.getElementById(host.htmlFor).checked) };
      };
      for (var ti = 0; ti < TRY.length && !onTab; ti++) {
        await tapTab(t, TRY[ti]); await sleep(400);
        e = await edges(t); pt = { x: (e.body[0] + e.body[2]) / 2, y: e.body[3] - 10 };
        for (var y = e.body[3] - 10; e.more && y > e.more.box[1] + 4; y -= 4) {
          var under = await t.eval(STATE, { x: pt.x, y: y });
          if (under.host) { pt.y = y; onTab = TRY[ti]; break; }
        }
      }
      m.tap = { at: pt, tab: onTab, more: e.more ? e.more.opacity : null, before: await t.eval(STATE, pt) };
      await t.touch.tap(pt.x, pt.y, 60);
      await sleep(500);
      m.tap.after = await t.eval(AGAIN, m.tap.before.sel);
    }
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
/**
 * A row that appears and goes by itself on the Sand tab, with no tap and no scroll: "Your colour",
 * under the sands while the custom sand is in the glass. The app is told the sand from outside
 * Tune (Hourglass.setSand), with the tab scrolled to its end: the row appears under a scroll that does
 * not move; it goes with the next sand; the next launch comes up with it (the custom sand is
 * saved), and there it goes and comes once more. (To 1.27.0 the row was Grain, and what brought it
 * was Real sand failing to start. Real sand is still on here and still fails to load: until 1.22.1
 * a line at the tab's foot said so, with "Copy a report", and none may come.)
 */
async function hintRows(env, o) {
  o = o || {};
  var m = {};
  var refuse = { url: '**/realsand/boot.mjs', handler: function (route) { route.abort('failed').catch(function () {}); } };
  // As a browser that does not anchor its scroll: a row that appears above what is in view pushes it down,
  // and no scroll comes of it, so the hint can only follow the row itself. (This Chromium anchors: it keeps
  // what is in view where it is by scrolling, and the hint would follow that scroll.)
  var noAnchor = function () {
    document.addEventListener('DOMContentLoaded', function () {
      var st = document.createElement('style');
      st.textContent = '#sheet-settings .sheet-body { overflow-anchor: none; }';
      document.head.appendChild(st);
    });
  };
  var t = await env.open({ viewport: { width: HINT_SIZE[0], height: HINT_SIZE[1] }, storage: { 'hourglass.settings.v1': { realSand: true, sand: 'sahara' } },
                           init: noAnchor, routes: [refuse].concat(o.routes || []) });
  // (Real sand has failed to load, and whatever that shows is shown)
  async function settled() {
    await t.page.waitForFunction(function () { return JSON.parse(window.Hourglass.realSandReport()).state === 'failed'; }, null, { timeout: 15000 });
    await sleep(700);
  }
  async function sandTab(name) {
    await tune.open(t); await tapTab(t, 'sand'); await sleep(400);
    m[name] = await edges(t);
    await end(name);
  }
  async function end(name) { await scrollBody(t, 'end'); await sleep(400); m[name + 'End'] = await edges(t); }
  async function sand(name, v) {
    await t.eval(function (v) { window.Hourglass.setSand(v); }, v); await sleep(900);
    m[name] = await edges(t);
    await end(name);
  }
  var OWN = { h: 185, s: 0.5, l: 0.5 };
  try {
    await settled();
    await sandTab('plain');
    await sand('own', OWN);
    await sand('gone', 'sahara');
    await t.eval(function (v) { window.Hourglass.setSand(v); }, OWN); await sleep(400);
    await t.page.reload({ timeout: 15000 });
    await t.page.waitForFunction(function () { return window.Hourglass && window.__mon && window.__mon.hooked; }, null, { timeout: 15000 });
    await settled();
    await sandTab('next');                             // the next launch: the row there from the start
    await sand('nextGone', 'sahara');
    await sand('nextOwn', OWN);
    m.errors = t.errors.filter(function (e) { return !/boot\.mjs|ERR_FAILED|Failed to load resource/.test(e); });
  } finally { await t.close(); }
  return m;
}
function op(e, which) { return e && e[which] ? e[which].opacity : -1; }
function showsHint(e) { return op(e, 'more') >= 0.99 && e.left > 2; }
function noHint(e) { return op(e, 'more') <= 0.01; }
function edgeSays(e) { return e ? e.tab + ' ' + Math.round(e.scrolled) + '/' + (e.length - e.view) + ' px: hint ' + op(e, 'more') + ', top edge ' + op(e, 'top') : 'not read'; }
function hintOk(m) {
  var at = m.at, scrolls = TABS.filter(function (k) { return at[k] && at[k].left > 2; });
  var e0 = at.sand || {}, more = e0.more || {}, top = e0.top || {};
  var placeBad = TABS.filter(function (k) {
    var e = at[k];
    return !e || !same(e.sheet, BEFORE.sheet, 0.5) || !same(e.tabs, BEFORE.tabs, 0.5) || !same(e.body, BEFORE.body, 0.5) || !e.row || !same(e.row, BEFORE.row[k], 0.5) ||
           (k === 'sand' && (!e.sand || !same(e.sand, BEFORE.sand, 0.5)));
  });
  var tap = m.tap || {}, b = tap.before || {}, a = tap.after || {};
  return {
    tabs: { ok: scrolls.join() === 'sand,glass,sound,time' && scrolls.every(function (k) { return showsHint(at[k]) && op(at[k], 'top') <= 0.01; }),
            detail: TABS.map(function (k) { return edgeSays(at[k]); }).join('; ') },
    middle: { ok: Object.keys(m.middle).join() === 'sand,glass,sound,time' && Object.keys(m.middle).every(function (k) { var e = m.middle[k]; return showsHint(e) && op(e, 'top') >= 0.99 && e.scrolled > 2; }),
              detail: Object.keys(m.middle).map(function (k) { return edgeSays(m.middle[k]); }).join('; ') || 'no tab scrolled' },
    end: { ok: Object.keys(m.end).join() === 'sand,glass,sound,time' && Object.keys(m.end).every(function (k) { var e = m.end[k]; return noHint(e) && e.left <= 2 && op(e, 'top') >= 0.99; }),
           detail: Object.keys(m.end).map(function (k) { return edgeSays(m.end[k]); }).join('; ') || 'no tab scrolled' },
    what: { ok: more.hidden === 'true' && top.hidden === 'true' && more.events === 'none' && top.events === 'none' && e0.markEvents === 'none' && top.kids === 0 &&
                !!e0.mark && near(more.box[3], e0.body[3], 0.5) && near(top.box[1], e0.body[1], 0.5) && more.box[3] - more.box[1] >= 24 && top.box[3] - top.box[1] <= 24 &&
                e0.mark[1] >= e0.body[3] - 1 && e0.mark[3] <= e0.sheet[3] && e0.mark[2] - e0.mark[0] <= 16,
            detail: 'the hint ' + JSON.stringify(more) + ', its chevron ' + JSON.stringify(e0.mark) + ' (pointer-events ' + e0.markEvents + ') under the rows\' lower edge at ' + e0.body[3] +
                    '; the top edge ' + JSON.stringify(top) },
    tap: { ok: tap.more >= 0.99 && !!b.host && a.host === b.host && a.on !== b.on && b.hit !== 'the hint',
           detail: 'a finger at ' + JSON.stringify(tap.at) + ' on the hint of ' + (tap.tab ? 'the ' + tap.tab + ' tab' : 'NO TAB (no row under any tab\'s hint)') + ' (shown: ' + tap.more + '): under it ' + b.host + ' (hit test: ' + b.hit + '), ' + b.on + ' → ' + a.on },
    place: { ok: placeBad.length === 0,
             detail: placeBad.length ? 'MOVED on ' + placeBad.map(function (k) { var e = at[k] || {}; return k + ': sheet ' + JSON.stringify(e.sheet) + ', tabs ' + JSON.stringify(e.tabs) + ', rows in ' + JSON.stringify(e.body) + ', first row ' + JSON.stringify(e.row) + ', first sand ' + JSON.stringify(e.sand); }).join('; ')
                                     : 'on all four tabs as at 122a7fd: the sheet ' + JSON.stringify(BEFORE.sheet) + ', the tab row ' + JSON.stringify(BEFORE.tabs) + ', the rows in ' + JSON.stringify(BEFORE.body) +
                                       ', the first rows at ' + TABS.map(function (k) { return k + ' ' + at[k].row[1]; }).join(', ') },
    errors: { ok: m.errors.length === 0, detail: m.errors.slice(0, 2).join(' | ') }
  };
}
function hintRowsOk(m) {
  // (said: the row there; quiet: gone. No line at the foot, nor its link, in any state)
  var foot = function (e) { return e.line || e.report; };
  var quiet = function (e) { return !e.own && !foot(e); }, said = function (e) { return e.own && !foot(e); };
  var atEnd = function (e) { return noHint(e) && e.left <= 2; }, still = function (e, was) { return near(e.scrolled, was.scrolled, 1); };
  var want = {
    plain: function (e) { return quiet(e) && showsHint(e); }, plainEnd: function (e) { return quiet(e) && atEnd(e); },
    own: function (e) { return said(e) && showsHint(e) && still(e, m.plainEnd); }, ownEnd: function (e) { return said(e) && atEnd(e); },
    gone: function (e) { return quiet(e) && atEnd(e); }, goneEnd: function (e) { return quiet(e) && atEnd(e); },
    next: function (e) { return said(e) && showsHint(e); }, nextEnd: function (e) { return said(e) && atEnd(e); },
    nextGone: function (e) { return quiet(e) && atEnd(e); }, nextGoneEnd: function (e) { return quiet(e) && atEnd(e); },
    nextOwn: function (e) { return said(e) && showsHint(e) && still(e, m.nextGoneEnd); }, nextOwnEnd: function (e) { return said(e) && atEnd(e); }
  };
  var steps = Object.keys(want), bad = steps.filter(function (k) { return !m[k] || !want[k](m[k]); });
  return { ok: bad.length === 0 && m.errors.length === 0,
           detail: (bad.length ? 'WRONG at ' + bad.join(', ') + ': ' : '') + steps.map(function (k) { var e = m[k]; return k + ' (Your colour ' + (e && e.own ? 'shown' : 'hidden') + (e && foot(e) ? ', A LINE AT THE FOOT' : '') + ') ' + edgeSays(e); }).join('; ') + ' ' + m.errors.slice(0, 2).join(' | ') };
}
function hintReducedOk(m) {
  var s = m.at.sand || {}, g = m.at.glass || {}, mid = m.middle.sand || {};
  return { ok: s.more && s.more.fade === '0s' && s.top.fade === '0s' && showsHint(s) && showsHint(g) && op(g, 'top') <= 0.01 && op(mid, 'top') >= 0.99 && showsHint(mid),
           detail: 'fades ' + (s.more ? s.more.fade + ' and ' + s.top.fade : 'not read') + '; read at once: ' + [s, g, mid].map(edgeSays).join('; ') };
}

/* ---- RADIOS ------------------------------------------------------------------------------ */
// Every group of the page, by name, in the order of the alphabet: the durations under the glass and Tune's.
var RADIO_GROUPS = ['ambiences', 'breaths', 'characters', 'durations', 'finishes', 'looks', 'rest-sound', 'rings', 'sands', 'shapes', 'themes'];
// The groups whose arrow keys are tried in Tune (rest-sound is left out: its row shows only for a glass with a rest).
var RADIO_TRY = ['sands', 'shapes', 'finishes', 'looks', 'ambiences', 'characters', 'rings', 'breaths'];
async function radios(env, o) {
  o = o || {};
  var st = {}; st[KEY] = { ambience: 'brook', ambFade: 300000, chime: true, breath: true };
  var t = await env.open({ storage: st, routes: o.routes || [] }), m = { groups: [], tried: [], pills: null };
  function stops() {
    return t.eval(function () {
      return Array.prototype.map.call(document.querySelectorAll('[role="radiogroup"]'), function (g) {
        var rs = Array.prototype.filter.call(g.querySelectorAll('[role="radio"]'), function (r) { return !r.hidden && !r.disabled; });
        var on = rs.filter(function (r) { return r.getAttribute('aria-checked') === 'true'; });
        return { id: g.id, n: rs.length, zero: rs.filter(function (r) { return r.tabIndex === 0; }).map(function (r) { return rs.indexOf(r); }),
                 checked: on.map(function (r) { return rs.indexOf(r); }) };
      });
    });
  }
  function state(id) {
    return t.eval(function (id) {
      var g = document.getElementById(id), rs = Array.prototype.filter.call(g.querySelectorAll('[role="radio"]'), function (r) { return !r.hidden && !r.disabled && r.getClientRects().length; });
      return { n: rs.length, focus: rs.indexOf(document.activeElement), checked: rs.map(function (r) { return r.getAttribute('aria-checked') === 'true'; }).indexOf(true),
               zero: rs.filter(function (r) { return r.tabIndex === 0; }).map(function (r) { return rs.indexOf(r); }) };
    }, id);
  }
  try {
    await sleep(700);
    m.groups = await stops();
    for (var i = 0; i < RADIO_TRY.length; i++) {
      var id = RADIO_TRY[i];
      await tune.show(t, '#' + id);
      await sleep(250);
      // the group's Tab stop takes the focus, as Tab brings it there
      var ok = await t.eval(function (id) {
        var g = document.getElementById(id), r = Array.prototype.filter.call(g.querySelectorAll('[role="radio"]'), function (x) { return x.tabIndex === 0; })[0];
        if (!r || !r.getClientRects().length) return false;
        r.focus(); return true;
      }, id);
      if (!ok) { m.tried.push({ id: id, shown: false }); continue; }
      var a = await state(id), was = await saved(t);
      await t.page.keyboard.press('ArrowRight');
      await sleep(350);
      var b = await state(id), now = await saved(t);
      await t.page.keyboard.press('ArrowLeft');
      await sleep(350);
      var c = await state(id);
      await t.page.keyboard.press('End');
      await sleep(350);
      var d = await state(id), more = [];
      // round the ends both ways, the other two arrows, and Home: from the last, ArrowRight to the first,
      // ArrowUp to the last, ArrowDown to the first and on to the second, Home to the first
      for (var key of ['ArrowRight', 'ArrowUp', 'ArrowDown', 'ArrowDown', 'Home']) {
        await t.page.keyboard.press(key);
        await sleep(350);
        more.push(await state(id));
      }
      await t.page.keyboard.press('End');                 // (left on the last, as before: with no ambience, say, the fade's group would hide)
      await sleep(350);
      var changed = Object.keys(now || {}).filter(function (k) { return JSON.stringify(now[k]) !== JSON.stringify((was || {})[k]); });
      m.tried.push({ id: id, shown: true, a: a, b: b, c: c, d: d, more: more, changed: changed });
    }
    // the durations under the glass, with Tune closed
    await tune.close(t);
    await sleep(300);
    m.pills = await t.eval(function () { var r = Array.prototype.filter.call(document.querySelectorAll('#durations [role="radio"]'), function (x) { return x.tabIndex === 0; })[0]; if (r) r.focus(); return { at: r ? r.dataset.quick : null, dur: window.Hourglass.timer.durationMs }; });
    await t.page.keyboard.press('ArrowRight');
    await sleep(400);
    m.pills.after = await t.eval(function () {
      var a = document.activeElement;
      return { focus: a && a.dataset ? a.dataset.quick : null, checked: a ? a.getAttribute('aria-checked') : null, dur: window.Hourglass.timer.durationMs,
               saved: JSON.parse(localStorage.getItem('hourglass.settings.v1')).durationMs };
    });
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
function radiosOk(m) {
  var badStops = m.groups.filter(function (g) { return g.zero.length !== 1 || g.zero[0] !== (g.checked.length ? g.checked[0] : 0); });
  var shown = m.tried.filter(function (x) { return x.shown; });
  var badKeys = shown.filter(function (x) {
    var nx = (x.a.checked + 1) % x.a.n;
    var want = [0, x.a.n - 1, 0, 1 % x.a.n, 0];          // (after End: ArrowRight, ArrowUp, ArrowDown, ArrowDown, Home)
    return !(x.b.focus === nx && x.b.checked === nx && x.b.zero.join() === String(nx) &&
             x.c.focus === x.a.checked && x.c.checked === x.a.checked && x.d.focus === x.a.n - 1 && x.d.checked === x.a.n - 1 &&
             x.more.every(function (y, k) { return y.focus === want[k] && y.checked === want[k] && y.zero.join() === String(want[k]); }));
  });
  var ids = m.groups.map(function (g) { return g.id || '(no id)'; }).sort();
  var lost = RADIO_GROUPS.filter(function (id) { return ids.indexOf(id) < 0; }), extra = ids.filter(function (id) { return RADIO_GROUPS.indexOf(id) < 0; });
  var rings = shown.filter(function (x) { return x.id === 'rings'; })[0], sands = shown.filter(function (x) { return x.id === 'sands'; })[0];
  var p = m.pills;
  return {
    names: { ok: ids.join() === RADIO_GROUPS.join(),
             detail: ids.join(', ') + (lost.length ? '; MISSING ' + lost.join(', ') : '') + (extra.length ? '; NOT ON THE LIST ' + extra.join(', ') : '') },
    stops: { ok: m.groups.length > 0 && badStops.length === 0,
             detail: m.groups.length + ' radio groups; ' + (badStops.length ? 'not one stop, the checked one: ' + badStops.map(function (g) { return g.id + ' (stops ' + g.zero.join(',') + ' of ' + g.n + ', checked ' + g.checked.join(',') + ')'; }).join('; ') : 'each one Tab stop, its checked option') },
    keys: { ok: shown.length >= 8 && badKeys.length === 0 && !m.errors.length,
            detail: shown.map(function (x) { return x.id + ' ' + x.a.checked + '->' + x.b.checked + ' (focus ' + x.b.focus + ')->' + x.c.checked + ', End ' + x.d.checked + '/' + (x.a.n - 1) + ', then ' + x.more.map(function (y) { return y.checked; }).join(','); }).join('; ') +
                    (badKeys.length ? '; WRONG ' + badKeys.map(function (x) { return x.id; }).join(', ') : '') + '; not shown: ' + m.tried.filter(function (x) { return !x.shown; }).map(function (x) { return x.id; }).join(', ') + (m.errors.length ? '; ' + m.errors.join(' | ') : '') },
    saves: { ok: !!rings && rings.changed.indexOf('bowlRings') >= 0 && !!sands && sands.changed.indexOf('sand') >= 0 && !!p && p.after.focus === String((+p.at + 1) % 6) && p.after.checked === 'true' && p.after.dur !== p.dur && p.after.saved === p.after.dur,
             detail: 'saved by ArrowRight: When time is up ' + (rings ? rings.changed.join(',') : '?') + ', Sand ' + (sands ? sands.changed.join(',') : '?') + '; the durations under the glass: pill ' + (p && p.at) + ' -> ' + (p && p.after.focus) + ' (' + (p && p.after.checked) + '), ' + (p && p.dur) + ' -> ' + (p && p.after.dur) + ' ms, saved ' + (p && p.after.saved) }
  };
}

/* ---- ABOUT ------------------------------------------------------------------------------- */
// "About": a quiet link at the foot of the Settings tab, and the
// sheet it opens over Tune. The sheet's words are app.js's own (typed there, never loaded); what a
// notice must say is read here from the tree's realsand/LICENSES.md.
var ABOUT_NAME = 'About';
var ABOUT_APP = /^Hourglass Version (\d+\.\d+\.\d+)(?: · offline copy not installed yet)? Opens Sand engine: which sand runs, and why\. \d[\d,. ]* grains, each one simulated\. Every sound is synthesised live\.$/;
var ABOUT_LICENCE = 'Hourglass is free software under the GNU General Public License, version 3 or later, and comes without any warranty.';
function oneSpace(s) { return String(s).replace(/\s+/g, ' ').trim(); }
/** The notices of the tree's realsand/LICENSES.md, each heading followed by a fenced text: [{ name, text }], white space single. */
function fileNotices(root) {
  var md = fs.readFileSync(path.join(root, 'realsand', 'LICENSES.md'), 'utf8'), out = [], re = /^## +(.+?) *\n+```[^\n]*\n([\s\S]*?)\n```/gm, m;
  while ((m = re.exec(md))) out.push({ name: m[1], text: oneSpace(m[2]) });
  return out;
}
/** The About sheet, its link and what is round them, as the page has them now. */
function aboutRead(t) {
  return t.eval(function () {
    function words(s) { return String(s).replace(/\s+/g, ' ').trim(); }
    var s = document.getElementById('sheet-about'), b = s && s.querySelector('.about-body'), link = document.getElementById('about-open'), a = b && b.querySelector('a');
    var sc = document.getElementById('scrim'), act = document.activeElement, meta = document.querySelector('meta[name="hourglass-version"]');
    var title = document.getElementById('about-title'), close = s && s.querySelector('.sheet-close'), tb = document.querySelector('#sheet-settings .sheet-body');
    var br = b ? b.getBoundingClientRect() : null, sr = s ? s.getBoundingClientRect() : null, lr = link ? link.getBoundingClientRect() : null, tr = tb.getBoundingClientRect();
    function block(id) { var el = b && b.querySelector('[data-block="' + id + '"]'); return el ? words(el.innerText) : null; }
    var prev = link && link.previousElementSibling, panel = link && link.closest('[role="tabpanel"]');
    return {
      open: !!s && !s.hidden && s.classList.contains('open'), hidden: !s || s.hidden, drawn: !!s && s.getClientRects().length > 0,
      tune: window.__tune.isOpen(), tuneHidden: document.getElementById('sheet-settings').hidden, tuneTop: tb.scrollTop, tuneMax: tb.scrollHeight - tb.clientHeight,
      tab: (document.querySelector('#sheet-settings [role="tab"][aria-selected="true"]') || {}).id || null,
      scrim: !sc.hidden && sc.classList.contains('open') ? (sc.classList.contains('light') ? 'light' : 'dark') : 'none',
      dialog: s ? [s.tagName, s.getAttribute('role'), s.getAttribute('aria-modal'), s.getAttribute('aria-labelledby')].join() : null,
      title: title ? [title.tagName, words(title.textContent), !!s && s.contains(title)].join() : null,
      close: close ? [close.tagName, close.getAttribute('type'), close.getAttribute('aria-label')].join() : null,
      focus: !act || act === document.body ? 'none' : act === close ? 'close' : act === link ? 'link' : act === b ? 'body' : act === a ? 'a' : act.id || act.className || act.tagName,
      meta: meta ? meta.getAttribute('content') : null,
      blocks: b ? Array.prototype.map.call(b.children, function (x) { return x.getAttribute('data-block'); }) : [],
      app: block('app'), licence: block('licence'), source: block('source'),
      notices: b ? Array.prototype.map.call(b.querySelectorAll('.about-notice'), function (n) {
        var h = n.querySelector('h4');
        return { name: h ? words(h.innerText) : '', text: words(Array.prototype.map.call(n.querySelectorAll('p'), function (p) { return p.innerText; }).join(' ')) };
      }) : [],
      links: Array.prototype.map.call(document.querySelectorAll('a'), function (x) {
        return { href: x.getAttribute('href'), target: x.getAttribute('target'), rel: x.getAttribute('rel'), text: words(x.textContent), inAbout: !!b && b.contains(x),
                 boxes: x.getClientRects().length, events: getComputedStyle(x).pointerEvents };
      }),
      body: b ? { role: b.getAttribute('role'), tabindex: b.getAttribute('tabindex'), named: b.getAttribute('aria-labelledby'), view: b.clientHeight, length: b.scrollHeight, wide: b.scrollWidth - b.clientWidth, top: b.scrollTop,
                  box: [br.left, br.top, br.right, br.bottom] } : null,
      sheet: sr ? [sr.left, sr.top, sr.right, sr.bottom] : null, win: [window.innerWidth, window.innerHeight],
      // what the first block tells a screen reader: the button's spoken name, and the line under it passed by
      spoken: b && b.querySelector('#version-line') ? [b.querySelector('#version-line').tagName, b.querySelector('#version-line').getAttribute('aria-label'), b.querySelector('.about-opens').getAttribute('aria-hidden')] : null,
      // the way in: the button at the tab's foot
      link: link ? { tag: link.tagName, type: link.getAttribute('type'), text: words(link.textContent), popup: link.getAttribute('aria-haspopup'), panel: panel ? panel.id : null,
                     after: prev ? prev.id : null, next: link.nextElementSibling ? link.nextElementSibling.id || link.nextElementSibling.tagName : null,
                     last: !!link.nextElementSibling && link.nextElementSibling.id === 'tune-reset' && !link.nextElementSibling.nextElementSibling, box: [lr.left, lr.top, lr.right, lr.bottom],
                     inView: lr.height > 0 && lr.top >= tr.top - 0.5 && lr.bottom <= tr.bottom + 0.5 } : null,
      state: window.Hourglass.timer.state
    };
  });
}
/** The sheet with the id `id` stands still: its top has not moved for 150 ms (it slides up and down). */
function sheetStill(t, id) {
  return t.eval(function (id) {
    return new Promise(function (resolve) {
      var t0 = performance.now(), since = t0, last = null;
      (function tick() {
        var s = document.getElementById(id), now = performance.now(), key = s ? [s.hidden, s.className, s.getBoundingClientRect().top].join(' ') : 'none';
        if (key !== last) { last = key; since = now; }
        if (now - since >= 150 || now - t0 > 3000) return resolve(now - since >= 150);
        setTimeout(tick, 30);
      })();
    });
  }, id);
}
/** The sheet's words have stopped scrolling (a key scrolls them over a few frames): how far they are, unchanged for 150 ms. */
function wordsStill(t) {
  return t.eval(function () {
    return new Promise(function (resolve) {
      var b = document.querySelector('#sheet-about .about-body'), t0 = performance.now(), since = t0, last = -1;
      (function tick() {
        var now = performance.now();
        if (b.scrollTop !== last) { last = b.scrollTop; since = now; }
        if (now - since >= 150 || now - t0 > 3000) return resolve(last);
        setTimeout(tick, 30);
      })();
    });
  });
}
/** A finger on the link at the foot of the Settings tab, and the About sheet at rest. */
async function aboutOpen(t) {
  await tune.show(t, '#about-open', { block: 'end' });
  await t.page.tap('#about-open');
  await t.page.waitForFunction(function () { var s = document.getElementById('sheet-about'); return !!s && !s.hidden && s.classList.contains('open'); }, null, { timeout: 4000 }).catch(function () {});
  await sheetStill(t, 'sheet-about');
  await sleep(120);                                  // (the close button has taken the focus)
}
/** The About sheet gone and Tune at rest again (the sheet slides for half a second before it is put away). */
async function aboutGone(t) {
  await t.page.waitForFunction(function () { var s = document.getElementById('sheet-about'); return !s || s.hidden; }, null, { timeout: 4000 }).catch(function () {});
  await tune.rest(t);
  await sleep(120);
}
/** The walk: the link, the sheet it opens, its words, reading them with the keys and selecting them, the focus kept in, and the two ways back. */
async function about(env, o) {
  o = o || {};
  var t = await env.open(Object.assign({}, o.open || {})), m = {};
  try {
    await sleep(600);
    m.boot = await aboutRead(t);
    await tune.show(t, '#about-open', { block: 'end' });
    m.foot = await aboutRead(t);
    await aboutOpen(t);
    m.opened = await aboutRead(t);
    // reading: one Tab from the close button is on the words; End takes them to their foot, Home back
    await t.page.keyboard.press('Tab');
    await sleep(80);
    m.tabbed = await aboutRead(t);
    await t.page.keyboard.press('End');
    await sleep(120);
    await wordsStill(t);
    m.end = await aboutRead(t);
    await t.page.keyboard.press('Home');
    await sleep(120);
    await wordsStill(t);
    m.home = await aboutRead(t);
    // selecting: the words of the sheet taken as a selection, as a finger or a mouse would take them
    m.picked = await t.eval(function () {
      var b = document.querySelector('#sheet-about .about-body'), sel = window.getSelection(), r = document.createRange();
      sel.removeAllRanges(); r.selectNodeContents(b); sel.addRange(r);
      var got = String(sel).replace(/\s+/g, ' ').trim(), p = b.querySelector('.about-notice p');
      sel.removeAllRanges();
      return { text: got, rule: p ? getComputedStyle(p).userSelect : null };
    });
    // a long press there is the browser's own (its menu, to copy the words); everywhere else the page keeps it away
    m.menu = await t.eval(function () {
      function left(el) { var e = new MouseEvent('contextmenu', { bubbles: true, cancelable: true }); el.dispatchEvent(e); return !e.defaultPrevented; }
      return { words: left(document.querySelector('#sheet-about .about-body p')), title: left(document.getElementById('about-title')), glass: left(document.getElementById('stage')) };
    });
    m.walk = await tabWalk(t, 'sheet-about', 20);
    // back, by Escape: Tune again, where it was, the focus on the link
    await t.eval(function () { document.querySelector('#sheet-about .sheet-close').focus(); });
    await t.page.keyboard.press('Escape');
    await aboutGone(t);
    m.escaped = await aboutRead(t);
    // again, and back by the close button
    await aboutOpen(t);
    m.again = await aboutRead(t);
    await t.page.tap('#sheet-about .sheet-close');
    await aboutGone(t);
    m.closed = await aboutRead(t);
    // Tune closed too: the glass in play again, and nothing of the sheet in reach
    await tune.close(t);
    await sleep(200);
    m.play = await aboutRead(t);
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
function aboutOk(m, notices) {
  var f = m.foot.link || {}, op = m.opened, tag = /this version is the tag (\S+?)\.$/.exec(op.source || ''), a = op.links.filter(function (x) { return x.inAbout; });
  var same = function (got) { return got.length === notices.length && notices.length >= 2 && notices.every(function (n, i) { return got[i].name === n.name && got[i].text === n.text; }); };
  var whole = notices.every(function (n) { return m.picked.text.indexOf(n.text.slice(0, 300)) >= 0; });
  var back = function (r) { return r.hidden && r.tune && r.focus === 'link' && r.tab === 'tab-time' && near(r.tuneTop, m.foot.tuneTop, 1) && r.scrim === 'light'; };
  var backSays = function (r) { return 'the sheet ' + (r.hidden ? 'gone' : 'STILL THERE') + ', Tune ' + (r.tune ? 'open' : 'CLOSED') + ' on ' + r.tab + ' at ' + r.tuneTop + ' px (it was at ' + m.foot.tuneTop + '), the focus on ' + r.focus; };
  var wk = walkOk(m.walk);
  return {
    link: { ok: f.tag === 'BUTTON' && f.type === 'button' && f.text === ABOUT_NAME && f.popup === 'dialog' && f.panel === 'panel-time' && f.after === 'how-open' && f.last && m.boot.blocks.join() === 'app' &&
                f.box[3] - f.box[1] >= 44 && f.inView && m.boot.hidden && !m.boot.drawn && m.boot.links.length === 0,
            detail: JSON.stringify(f) + '; at the boot the sheet is ' + (m.boot.hidden ? 'hidden' : 'NOT HIDDEN') + ', holds the block ' + m.boot.blocks.join() + ', and the page has ' + m.boot.links.length + ' links' },
    opens: { ok: op.open && op.tuneHidden && !op.tune && op.scrim === 'dark' && op.dialog === 'SECTION,dialog,true,about-title' && op.title === 'H2,' + ABOUT_NAME + ',true' && op.close === 'BUTTON,button,Close' &&
                 op.focus === 'close' && op.body.top === 0 && op.state === m.boot.state,
             detail: 'the sheet ' + (op.open ? 'open' : 'NOT OPEN') + ' (' + op.dialog + '; ' + op.title + '; ' + op.close + '), Tune ' + (op.tuneHidden ? 'put away' : 'STILL THERE') + ', the scrim ' + op.scrim + ', the focus on ' + op.focus },
    says: { ok: op.blocks.join() === 'app,licence,source,notices' && ABOUT_APP.test(op.app) && ABOUT_APP.exec(op.app)[1] === op.meta && !!op.spoken && op.spoken[0] === 'BUTTON' && /^Version .*\. Sand engine$/.test(op.spoken[1]) && op.spoken[2] === 'true' && /^\d+\.\d+\.\d+$/.test(op.meta || '') && op.licence === ABOUT_LICENCE &&
                !!tag && tag[1] === 'v' + op.meta && a.length === 1 && op.source === 'The source is at ' + a[0].text + '; this version is the tag v' + op.meta + '.',
            detail: JSON.stringify({ blocks: op.blocks, app: op.app, spoken: op.spoken, meta: op.meta, licence: op.licence, source: op.source }) },
    notices: { ok: same(op.notices), detail: op.notices.map(function (n, i) { var w = notices[i]; return '"' + n.name + '" ' + n.text.split(' ').length + ' words' + (w && w.text === n.text && w.name === n.name ? '' : ' (NOT THE FILE\'S' + (w ? ' "' + w.name + '", ' + w.text.split(' ').length + ' words' : '') + ')'); }).join(', ') || 'none shown' },
    reads: { ok: op.body.role === 'document' && op.body.tabindex === '0' && op.body.named === 'about-title' && op.body.length > op.body.view + 100 && m.tabbed.focus === 'body' &&
                 m.end.body.top >= m.end.body.length - m.end.body.view - 2 && m.end.focus === 'body' && m.home.body.top === 0,
             detail: 'the words are ' + op.body.length + ' px long in ' + op.body.view + ' px; one Tab from the close button: the focus on ' + m.tabbed.focus + '; End: at ' + m.end.body.top + ' px; Home: at ' + m.home.body.top + ' px' },
    selects: { ok: m.picked.rule === 'text' && whole && m.picked.text.indexOf(ABOUT_LICENCE) >= 0 && m.menu.words && !m.menu.title && !m.menu.glass,
               detail: 'user-select ' + m.picked.rule + '; a selection of the sheet holds ' + m.picked.text.split(' ').length + ' words' + (whole ? ', both notices among them' : ', NOT BOTH NOTICES') +
                       '; the browser\'s own menu is ' + (m.menu.words ? 'left to the words' : 'KEPT FROM THE WORDS') + ', and kept from the sheet\'s title (' + !m.menu.title + ') and the glass (' + !m.menu.glass + ')' },
    trap: { ok: wk.ok, detail: wk.detail },
    back: { ok: back(m.escaped) && back(m.closed) && m.again.open && m.again.blocks.length === 4 && same(m.again.notices) && m.again.body.top === 0,
            detail: 'Escape: ' + backSays(m.escaped) + '; opened again: ' + m.again.blocks.length + ' blocks, ' + m.again.notices.length + ' notices, at ' + m.again.body.top + ' px; the close button: ' + backSays(m.closed) },
    play: { ok: m.play.hidden && !m.play.drawn && !m.play.tune && m.play.scrim === 'none' && m.play.links.length === 1 && m.play.links[0].boxes === 0 && m.play.links[0].inAbout,
            detail: 'with no sheet open: the About sheet ' + (m.play.drawn ? 'DRAWN' : 'not drawn') + ', ' + m.play.links.length + ' link in the page, with ' + (m.play.links[0] ? m.play.links[0].boxes : '?') + ' boxes' },
    errors: { ok: m.errors.length === 0, detail: m.errors.slice(0, 2).join(' | ') }
  };
}

/** With the network off: the link tapped, and what the sheet shows; every request the page makes from the tap on. */
async function aboutOffline(env, o) {
  var t = await env.open(o || {}), m = { requests: [] };
  try {
    await sleep(600);
    await tune.show(t, '#about-open', { block: 'end' });
    t.page.on('request', function (r) { m.requests.push(r.url()); });
    await t.context.setOffline(true);
    await aboutOpen(t);
    await sleep(600);                                 // (time for anything the sheet asked for to fail)
    m.opened = await aboutRead(t);
    m.online = await t.eval(function () { return navigator.onLine; });
    await t.context.setOffline(false);
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
function aboutOfflineOk(m, notices) {
  var got = m.opened.notices, same = got.length === notices.length && notices.every(function (n, i) { return got[i].name === n.name && got[i].text === n.text; });
  return { offline: { ok: m.online === false && m.opened.open && same && m.requests.length === 0 && m.opened.licence === ABOUT_LICENCE && m.errors.length === 0,
                      detail: 'navigator.onLine ' + m.online + '; ' + got.length + ' notices shown' + (same ? ', the file\'s word for word' : ', NOT THE FILE\'S') + '; ' + m.requests.length + ' requests from the tap on ' +
                              m.requests.slice(0, 2).join(' ') + ' ' + m.errors.slice(0, 2).join(' | ') } };
}

/** The source's link: what it is, where a tap on it leads (a page of its own, the app left as it is), and that a sheet on its way down takes no tap on it. */
async function aboutOut(env, o) {
  o = o || {};
  var asked = [], hub = { url: function (u) { return u.hostname === 'github.com'; },
    handler: function (route) { asked.push(route.request().url()); route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: '<!doctype html><title>the source</title>' }); } };
  var t = await env.open(Object.assign({}, o, { routes: [hub].concat(o.routes || []) })), m = { asked: asked };
  try {
    await sleep(600);
    await t.eval(function () { window.__same = Math.random(); window.Hourglass.start(); });
    m.mark = await t.eval(function () { return window.__same; });
    await sleep(300);
    await aboutOpen(t);
    m.opened = await aboutRead(t);
    var came = t.context.waitForEvent('page', { timeout: 3000 }).catch(function () { return null; });
    await t.page.tap('#sheet-about .about-body a');
    var pop = await came;
    m.popup = null;
    if (pop) {
      await pop.waitForLoadState('domcontentloaded').catch(function () {});
      m.popup = { url: pop.url(), opener: await pop.evaluate(function () { return window.opener === null; }).catch(function () { return null; }) };
      await pop.close();
    }
    await sleep(300);
    m.url = t.page.url();
    m.after = await aboutRead(t).catch(function () { return null; });           // (null: the app's own page went to the link)
    m.markAfter = await t.page.evaluate(function () { return window.__same; }).catch(function () { return null; });
    // on its way down: the close button pressed, and the link asked at once, before the sheet is put away
    m.closing = m.after ? await t.eval(function () {
      var s = document.getElementById('sheet-about'), a = s.querySelector('.about-body a'), was = getComputedStyle(a).pointerEvents;
      s.querySelector('.sheet-close').click();
      return { was: was, open: s.classList.contains('open'), hidden: s.hidden, events: getComputedStyle(a).pointerEvents };
    }) : null;
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
var REPO_PAGE = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/;
function aboutOutOk(m) {
  var a = (m.opened.links || []).filter(function (x) { return x.inAbout; })[0] || {}, p = m.popup, c = m.closing;
  return {
    link: { ok: m.opened.links.length === 1 && REPO_PAGE.test(a.href || '') && a.target === '_blank' && /(^| )noopener( |$)/.test(a.rel || '') && a.href === 'https://' + a.text && a.events === 'auto',
            detail: JSON.stringify(m.opened.links) },
    out: { ok: !!p && p.url === a.href && p.opener === true && m.asked.length === 1 && m.asked[0] === a.href && !!m.after && m.after.open && m.markAfter === m.mark && m.url.indexOf('github.com') < 0 &&
               m.after.state === 'running' && m.errors.length === 0,
           detail: (p ? 'a page of its own at ' + p.url + (p.opener ? ', with no way back to the app' : ', WITH window.opener') : 'NO PAGE OF ITS OWN') + '; the app\'s page ' +
                   (m.after && m.markAfter === m.mark ? 'as it was (' + m.url + '), the sheet ' + (m.after.open ? 'open' : 'CLOSED') + ', the glass ' + m.after.state : 'GONE to ' + m.url) + ' ' + m.errors.slice(0, 2).join(' | ') },
    down: { ok: !!c && c.was === 'auto' && !c.open && !c.hidden && c.events === 'none',
            detail: c ? 'open: the link takes taps (' + c.was + '); the close button pressed, the sheet still in the page (' + (c.hidden ? 'hidden' : 'not hidden') + '): ' + c.events : 'not measured' }
  };
}

/** How it fits and reads at one size in one look: nothing wider than the sheet, the sheet in the window, and every word's ink against the sheet. */
async function aboutFit(env, size, lookName, o) {
  var t = await env.open(Object.assign({ viewport: { width: size[0], height: size[1] }, storage: { 'hourglass.settings.v1': { background: lookName } } }, o || {})), m = { size: size.join(' x '), look: lookName };
  function inks(sheetId, sel) {
    return t.eval(function (a) {
      function rgba(s) { var m = s.match(/[\d.]+/g).map(Number); return { r: m[0], g: m[1], b: m[2], a: m.length > 3 ? m[3] : 1 }; }
      function over(f, b) { return { r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 }; }
      function lum(c) { return [c.r, c.g, c.b].map(function (v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce(function (s, v, i) { return s + v * [0.2126, 0.7152, 0.0722][i]; }, 0); }
      function ratio(x, y) { var p = lum(x), q = lum(y); return (Math.max(p, q) + 0.05) / (Math.min(p, q) + 0.05); }
      var sheet = document.getElementById(a.sheet), probe = document.createElement('i'), out = [];
      probe.style.color = 'var(--bg)'; document.body.appendChild(probe);
      var page = rgba(getComputedStyle(probe).color), bg = rgba(getComputedStyle(sheet).backgroundColor); probe.remove();
      // (the sheet is a little clear over a blur of what is behind it: over the page, and over black and white at the worst)
      Array.prototype.forEach.call(sheet.querySelectorAll(a.sel), function (el) {
        var ink = rgba(getComputedStyle(el).color), worst = Math.min.apply(null, [page, { r: 0, g: 0, b: 0, a: 1 }, { r: 255, g: 255, b: 255, a: 1 }].map(function (behind) { var under = over(bg, behind); return ratio(over(ink, under), under); }));
        out.push({ what: (el.id ? '#' + el.id : el.tagName.toLowerCase() + (el.className ? '.' + String(el.className).split(' ')[0] : '')) + ' "' + el.textContent.trim().slice(0, 18) + '"', size: parseFloat(getComputedStyle(el).fontSize), ratio: Math.round(worst * 100) / 100 });
      });
      return out;
    }, { sheet: sheetId, sel: sel });
  }
  try {
    await sleep(600);
    await tune.show(t, '#about-open', { block: 'end' });
    var a = null, b = null;
    // (once the look's own fade at the launch is over)
    for (var i = 0; i < 20; i++) { b = await inks('sheet-settings', '#about-open'); if (a && JSON.stringify(a) === JSON.stringify(b)) break; a = b; await sleep(150); }
    m.linkInk = b;
    m.foot = await aboutRead(t);
    await aboutOpen(t);
    m.opened = await aboutRead(t);
    m.inks = await inks('sheet-about', 'h2, .about-body p, .about-body h3, .about-body h4, .about-body a, #version-line');
    // the words' own boxes (a long word that will not break is wider than its paragraph)
    m.out = await t.eval(function () {
      var b = document.querySelector('#sheet-about .about-body'), br = b.getBoundingClientRect(), r = document.createRange(), bad = [];
      Array.prototype.forEach.call(b.querySelectorAll('p, h3, h4, a, button'), function (el) {
        r.selectNodeContents(el);
        Array.prototype.forEach.call(r.getClientRects(), function (q) { if (q.width > 0 && (q.right > br.right + 0.5 || q.left < br.left - 0.5)) bad.push(el.textContent.trim().slice(0, 24) + ' to ' + Math.round(q.right)); });
      });
      return bad.filter(function (x, i) { return bad.indexOf(x) === i; });
    });
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
function aboutFitOk(m) {
  var op = m.opened, s = op.sheet, f = m.foot.link, pale = m.inks.concat(m.linkInk).filter(function (x) { return x.ratio < 4.5; }), small = m.inks.filter(function (x) { return x.size < 12; });
  var lows = m.inks.concat(m.linkInk).map(function (x) { return x.ratio; });
  return {
    fits: { ok: op.open && s[0] >= -0.5 && s[2] <= op.win[0] + 0.5 && s[1] >= 0 && s[3] <= op.win[1] + 0.5 && op.body.wide <= 0 && m.out.length === 0 && op.body.box[0] >= s[0] && op.body.box[2] <= s[2] &&
                op.body.view >= 200 && !!f && f.box[0] >= 0 && f.box[2] <= op.win[0] && f.box[3] - f.box[1] >= 44 && f.inView && m.errors.length === 0,
            detail: m.size + ', ' + m.look + ': the sheet from x ' + s[0] + ' to ' + s[2] + ' and y ' + s[1] + ' to ' + s[3] + ' of ' + op.win.join(' x ') + '; its words ' + (op.body.wide > 0 ? op.body.wide + ' px WIDER than their box' : 'no wider than their box') +
                    (m.out.length ? ', OUT OF IT: ' + m.out.slice(0, 3).join('; ') : '') + ', ' + op.body.view + ' px of them in view; the link ' + (f ? Math.round(f.box[2] - f.box[0]) + ' x ' + Math.round(f.box[3] - f.box[1]) + ' px' : 'missing') + ' ' + m.errors.slice(0, 2).join(' | ') },
    ink: { ok: m.inks.length >= 16 && m.linkInk.length === 1 && pale.length === 0 && small.length === 0,
           detail: m.size + ', ' + m.look + ': ' + (m.inks.length + 1) + ' pieces of words, the palest at ' + Math.min.apply(null, lows) + ' to 1' + (pale.length ? ': ' + pale.slice(0, 3).map(function (x) { return x.what + ' ' + x.ratio; }).join(', ') : '') +
                   (small.length ? '; under 12 px: ' + small.slice(0, 2).map(function (x) { return x.what + ' ' + x.size; }).join(', ') : '') }
  };
}

/**
 * In a browser that forgets how far a sheet was scrolled once it is put away (display: none), as
 * some do where this Chromium does not: Tune at the foot of its Settings tab, the About sheet opened
 * and closed, and how far Tune is scrolled when it is back.
 */
async function aboutForgets(env, o) {
  var t = await env.open(o || {}), m = {};
  try {
    await sleep(600);
    await t.eval(function () {
      var s = document.getElementById('sheet-settings'), b = s.querySelector('.sheet-body'), d = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'hidden');
      Object.defineProperty(s, 'hidden', { configurable: true, get: function () { return d.get.call(this); }, set: function (v) { d.set.call(this, v); if (!v) b.scrollTop = 0; } });
    });
    await tune.show(t, '#about-open', { block: 'end' });
    m.foot = await aboutRead(t);
    await aboutOpen(t);
    await t.page.keyboard.press('Escape');
    await aboutGone(t);
    m.back = await aboutRead(t);
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
function aboutForgetsOk(m) {
  return { ok: m.foot.tuneTop > 100 && m.back.tune && near(m.back.tuneTop, m.foot.tuneTop, 1) && m.back.link.inView && m.back.focus === 'link' && m.errors.length === 0,
           detail: 'Tune was at ' + m.foot.tuneTop + ' px of ' + m.foot.tuneMax + '; back from the sheet it is at ' + m.back.tuneTop + ' px, the link ' + (m.back.link.inView ? 'in view' : 'OUT OF VIEW') + ', the focus on ' + m.back.focus + ' ' + m.errors.slice(0, 2).join(' | ') };
}

/** On an iPhone's shape: the link carries its haptic label from the boot, and a finger on it ticks. */
async function aboutTick(env, o) {
  var t = await env.open(Object.assign({ init: noVibrate }, o || {})), m = {};
  function sw() { return t.eval(function () { var el = document.getElementById('about-open'); return el && el._haptic ? el._haptic.querySelector('input').checked : null; }); }
  try {
    await sleep(900);
    m.boot = await sw();
    await tune.show(t, '#about-open', { block: 'end' });
    var c = await t.eval(function () { var r = document.getElementById('about-open').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    await t.touch.tap(c.x, c.y, 60);
    await sleep(400);
    m.after = await sw();
    m.open = (await aboutRead(t)).open;
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
function aboutTickOk(m) {
  return { ok: m.boot === false && m.after === true && m.open && m.errors.length === 0,
           detail: 'its hidden switch at the boot: ' + m.boot + '; after a finger on the link: ' + m.after + '; the sheet ' + (m.open ? 'open' : 'NOT OPEN') + ' ' + m.errors.slice(0, 2).join(' | ') };
}

/* ---- REACH ------------------------------------------------------------------------------- */
// lib/tune.js brings an element of the About sheet within a finger's reach, and Tune's own after it.
async function reach(env, o) {
  var t = await env.open({ routes: (o && o.routes) || [] }), m = {}, SEL = '#sheet-about .about-body';
  var at = function (sel) {
    return t.eval(function (q) {
      var el = document.querySelector(q), r = el.getBoundingClientRect(), hit = document.elementFromPoint((r.left + r.right) / 2, Math.min(r.bottom, innerHeight) - 30), s = document.getElementById('sheet-about');
      return { hit: !!hit && (el.contains(hit) || !!hit.closest('label[for="' + el.id + '"]') || hit === el), about: !s.hidden && s.classList.contains('open'), tune: window.__tune.isOpen() };
    }, sel);
  };
  try {
    await sleep(500);
    m.where = await tune.where(t, SEL);
    m.did = await tune.show(t, SEL, { block: 'nearest' });
    m.there = await at(SEL);
    m.again = await tune.show(t, SEL, { block: 'nearest' });
    m.back = await tune.show(t, 'label.row[for="opt-haptics"]');
    m.tune = await t.eval(function () { var s = document.getElementById('sheet-about'); return { about: !s.hidden, open: window.__tune.isOpen(), shown: window.__tune.where('#opt-haptics').shown }; });
    // About open again: open() gives Tune back, and close() from there leaves no sheet open
    var sheets = function () { return t.eval(function () { return window.__tune.aboutIsOpen() + ' ' + window.__tune.isOpen(); }); };
    await tune.show(t, SEL, { block: 'nearest' });
    m.over = [await sheets(), (await tune.where(t, SEL)).shown, await tune.open(t), await sheets(), (await tune.where(t, SEL)).shown];
    await tune.show(t, SEL, { block: 'nearest' });
    m.shut = [await sheets(), await tune.close(t), await sheets()];
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
function reachOk(m) {
  return { ok: m.where.found && m.where.inAbout && !m.where.inTune && !m.where.aboutOpen && m.did.about === true && m.there.hit && m.there.about && !m.there.tune && m.again.about === false &&
               m.back.aboutClosed === true && !m.tune.about && m.tune.open && m.tune.shown &&
               m.over.join() === 'true false,true,true,false true,false' && m.shut.join() === 'true false,true,false false' && m.errors.length === 0,
           detail: JSON.stringify(m) };
}

/* ---- the run ----------------------------------------------------------------------------- */
function failing(v) { return Object.keys(v).filter(function (k) { return !v[k].ok; }); }
(async function () {
  var env = await H.start(), s = new H.Suite('app-tune'), only = env.args.only;
  function wanted(name) { return !only || only.toLowerCase() === name.toLowerCase(); }
  /** A control: the same measurements on a broken copy must fail `part` of the check (and say how). */
  async function control(label, part, measure, verdict) {
    var v, why;
    try { v = verdict(await measure()); } catch (e) { why = 'the copy could not be measured: ' + String(e && e.message || e).split('\n')[0]; }
    var bad = v ? (v.ok === undefined ? failing(v) : (v.ok ? [] : ['it'])) : [];
    var hit = v ? (part ? bad.indexOf(part) >= 0 : bad.length > 0) : false;
    s.check('CONTROL ' + label, hit, why || (hit ? 'fails: ' + (part ? v[part].detail : (v.detail || bad.join(', '))) : 'PASSES; failing only ' + (bad.join(', ') || 'nothing')));
  }
  try {
    if (wanted('panels')) {
      var p = panelsOk(await panels(env));
      s.check('PANELS: at the boot, and with Tune opened, one panel is shown (Sand) and its tab is the one selected', p.boot.ok, p.boot.detail);
      s.check('PANELS: a tap on a tab shows its panel and no other, and selects it alone', p.taps.ok, p.taps.detail);
      s.check('PANELS: everything that can be set or pressed in Tune is in one of the four panels', p.loose.ok, p.loose.detail);
      s.check('PANELS: no page or console errors', p.errors.ok, p.errors.detail);
      await control('PANELS: a style sheet that draws a hidden panel shows more than one', 'taps', function () {
        return panels(env, { routes: [broken(env, 'styles.css', add('#sheet-settings [role="tabpanel"][hidden] { display: block !important; }'))] });
      }, panelsOk);
      await control('PANELS: a page with a switch outside the panels is found out', 'loose', function () {
        return panels(env, { routes: [broken(env, 'index.html', swap(/<div id="panel-sand"/, '<label class="row" for="opt-loose"><span><b>Loose</b></span><input id="opt-loose" class="switch" type="checkbox" role="switch"></label><div id="panel-sand"'))] });
      }, panelsOk);
    }

    if (wanted('remember')) {
      var r = rememberOk(await remember(env));
      s.check('REMEMBER: the tab shown is saved (tuneTab), and after a close Tune opens on it, from its top', r.close.ok, r.close.detail);
      s.check('REMEMBER: a tab shown again, from another tab or by a tap on itself, starts at its top', r.top.ok, r.top.detail);
      s.check('REMEMBER: loaded again, the page comes up on that tab and Tune opens on it', r.reload.ok, r.reload.detail);
      s.check('REMEMBER: no page or console errors', r.errors.ok, r.errors.detail);
      var rb = await rememberBad(env);
      s.check('REMEMBER: a saved tab that is none ("lagoon", 3, "") comes up as Sand', rb.every(function (x) { return x.ok; }), rb.map(function (x) { return x.detail; }).join('; '));
      await control('REMEMBER: a copy that shows the first tab at every opening has forgotten it after a close', 'close', function () {
        return remember(env, { routes: [broken(env, 'app.js', after(function () {
          document.getElementById('btn-settings').addEventListener('click', function () { var b = document.querySelector('#sheet-settings [role="tab"]'); if (b) b.click(); });
        }))] });
      }, rememberOk);
      await control('REMEMBER: a copy whose settings have no record for the tab has forgotten it after a reload', 'reload', function () {
        return remember(env, { routes: [broken(env, 'app/settings.js', after(function () {
          var R = window.HourglassSettings.RECORDS;
          for (var i = R.length - 1; i >= 0; i--) if (R[i].id === 'tuneTab') R.splice(i, 1);
        }))] });
      }, rememberOk);
      await control('REMEMBER: a copy whose sheet keeps its scroll from one opening to the next does not open from the top', 'close', function () {
        return remember(env, { routes: [broken(env, 'app.js', after(function () {
          var b = document.querySelector('#sheet-settings .sheet-body'), at = 0;
          b.addEventListener('scroll', function () { if (b.scrollTop > 0) at = b.scrollTop; });
          document.getElementById('btn-settings').addEventListener('click', function () { b.scrollTop = at; });
        }))] });
      }, rememberOk);
    }

    if (wanted('place') || wanted('top')) {
      for (var i = 0; i < SIZES.length; i++) {
        var z = sizedOk(await sized(env, SIZES[i], i === 0 ? { extra: [375, 667] } : {}));
        s.check('PLACE: the tab row, the close button and the sheet stand at the same place on all four tabs', z.place.ok, z.place.detail);
        s.check('PLACE: a tab that scrolls, under a finger and to its end, leaves the tab row, the sheet and the page where they were', z.scroll.ok, z.scroll.detail);
        s.check('TOP: the sheet\'s top edge is 44 px under the glass\'s neck, and its lower edge is the screen\'s', z.top.ok, z.top.detail);
        if (z.frame) {
          s.check('TOP: the frame taken off by None (the bare glass sits larger): the sheet\'s top follows the neck', z.frame.ok, z.frame.detail);
          s.check('TOP: the window made another size: the sheet\'s top follows the neck', z.resize.ok, z.resize.detail);
        }
        s.check('PLACE, TOP at ' + SIZES[i].join(' x ') + ': no page or console errors', z.errors.ok, z.errors.detail);
      }
      await control('PLACE: a style sheet whose sheet is as tall as its tab moves the tab row from tab to tab', 'place', function () {
        return sized(env, SIZES[0], { open: { routes: [broken(env, 'styles.css', add('.sheet.tune { top: auto !important; }'))] } });
      }, sizedOk);
      await control('PLACE: a style sheet whose whole sheet scrolls, not its body, takes the tab row along', 'scroll', function () {
        return sized(env, SIZES[0], { open: { routes: [broken(env, 'styles.css', add('#sheet-settings.sheet { display: block !important; overflow-y: auto !important; }\n#sheet-settings .sheet-body { overflow: visible !important; }'))] } });
      }, sizedOk);
      await control('TOP: a style sheet that puts the sheet at half the screen, whatever the glass, is not under the neck', 'top', function () {
        return sized(env, SIZES[1], { open: { routes: [broken(env, 'styles.css', add('#sheet-settings { --tune-top: 50% !important; }'))] } });
      }, sizedOk);
      await control('TOP: a copy that places the sheet once, at the boot, does not follow the glass when the frame goes', 'frame', function () {
        return sized(env, SIZES[0], { extra: [375, 667], open: { routes: [broken(env, 'app.js', after(function () {
          var s = document.getElementById('sheet-settings'), was = s.style.getPropertyValue('--tune-top'), set = s.style.setProperty;
          s.style.setProperty = function (k, v) { return set.call(this, k, k === '--tune-top' ? was : v); };
        }))] } });
      }, sizedOk);
    }

    if (wanted('side')) {
      var sd = sideOk(await odd(env, [844, 390]));
      s.check('SIDE: a phone on its side keeps the old limit: the sheet from 28 px under the top to the bottom, on every tab', sd.ok, sd.detail);
      await control('SIDE: a style sheet without the rule for a phone on its side puts the sheet under the neck there too', null, function () {
        return odd(env, [844, 390], { routes: [broken(env, 'styles.css', add('@media (orientation: landscape) and (max-height: 520px) { .sheet.tune { top: var(--tune-top, 46%) !important; } }'))] });
      }, sideOk);
    }
    if (wanted('floor')) {
      // (320 x 400: to 1.25.0 the floor held the sheet up at 320 x 440 too; the glass stands higher over the taller bar
      // since, and at that size the sheet is 221 px tall by the neck alone)
      var fl = floorOk(await odd(env, [320, 400]));
      s.check('FLOOR: on a very short screen the sheet is still 220 px tall, on every tab', fl.ok, fl.detail);
      await control('FLOOR: a copy that puts the sheet 44 px under the neck however little is left is shorter', null, function () {
        return odd(env, [320, 400], { routes: [broken(env, 'app.js', after(function () {
          var s = document.getElementById('sheet-settings'), set = s.style.setProperty;
          function neck() { var a = document.getElementById('assembly').getBoundingClientRect(); return Math.round(a.top + a.height / 2 + 44) + 'px'; }
          s.style.setProperty = function (k, v) { return set.call(this, k, k === '--tune-top' ? neck() : v); };
          set.call(s.style, '--tune-top', neck());
        }))] });
      }, floorOk);
    }

    if (wanted('scrim')) {
      var sc = scrimOk(await scrim(env));
      s.check('SCRIM: behind Tune it is light (0.2), behind the custom sheet as it was (0.5)', sc.light.ok, sc.light.detail);
      s.check('SCRIM: a tap on it above the sheet, on the glass, closes Tune and does not start the glass', sc.tap.ok, sc.tap.detail);
      await control('SCRIM: a style sheet whose light scrim is as dark as the other', 'light', function () {
        return scrim(env, { routes: [broken(env, 'styles.css', add('#scrim.light { background: rgba(4, 5, 6, 0.5) !important; }'))] });
      }, scrimOk);
      await control('SCRIM: a copy whose scrim lets the tap through to the glass starts it', 'tap', function () {
        return scrim(env, { routes: [broken(env, 'app.js', after(function () {
          document.getElementById('scrim').addEventListener('click', function () { window.Hourglass.start(); });
        }))] });
      }, scrimOk);
    }

    if (wanted('aria')) {
      var a = ariaOk(await aria(env));
      s.check('ARIA: a dialog named by the hidden title "Tune"; a tablist of four tabs, Sand, Glass, Sound, Settings, each a button with its panel (a tabpanel in the sheet\'s body, named by its tab), ' +
              'one selected and alone in the tab order; then the close button; the body the one thing that scrolls; the Tune button says what is in it', a.ok, a.detail);
      await control('ARIA: a page whose Glass tab names a panel that is not there', null, function () {
        return aria(env, { routes: [broken(env, 'index.html', swap(/aria-controls="panel-glass"/, 'aria-controls="panel-glas"'))] });
      }, ariaOk);
      await control('ARIA: a page whose Sound panel is named by no tab', null, function () {
        return aria(env, { routes: [broken(env, 'index.html', swap(/ aria-labelledby="tab-sound"/, ''))] });
      }, ariaOk);
    }

    if (wanted('keys')) {
      var k = keysOk(await keys(env));
      s.check('KEYS: with the focus on a tab, ArrowRight and ArrowLeft go round the row, Home and End to its ends: the tab is shown from its top, saved, and has the focus; no buzz, no engine told',
              k.walk.ok, k.walk.detail);
      s.check('KEYS: Tune opens with the focus on the close button, Shift+Tab leads to the selected tab; a key that leads nowhere new saves nothing; with the focus elsewhere the arrows are not the tabs\'; Escape closes',
              k.rest.ok, k.rest.detail);
      await control('KEYS: a page that swallows the arrow keys, Home and End', 'walk', function () {
        return keys(env, { routes: [broken(env, 'index.html', before(function () {
          window.addEventListener('keydown', function (e) { if (/^(Arrow|Home$|End$)/.test(e.key)) e.stopImmediatePropagation(); }, true);
        }))] });
      }, keysOk);
      await control('KEYS: a copy whose keys buzz as a tap does', 'walk', function () {
        return keys(env, { routes: [broken(env, 'app.js', after(function () {
          document.getElementById('tune-tabs').addEventListener('keydown', function (e) { if (/^(Arrow|Home$|End$)/.test(e.key)) navigator.vibrate(8); });
        }))] });
      }, keysOk);
      await control('KEYS: a copy whose arrows move the tabs from anywhere in the sheet', 'rest', function () {
        return keys(env, { routes: [broken(env, 'app.js', after(function () {
          document.getElementById('sheet-settings').addEventListener('keydown', function (e) {
            if (e.key !== 'ArrowRight' || (e.target.getAttribute && e.target.getAttribute('role') === 'tab')) return;
            var tabs = document.querySelectorAll('#sheet-settings [role="tab"]'), i = 0;
            while (i < tabs.length && tabs[i].getAttribute('aria-selected') !== 'true') i++;
            tabs[(i + 1) % tabs.length].click();
          });
        }))] });
      }, keysOk);
    }

    if (wanted('spatial')) {
      var spl = spatialRowOk(await spatialRow(env));
      s.check('SPATIAL: the Sound tab has the row "Surround for headphones" above "Play in silent mode": one switch with its note, off as the app comes, and no Off, Around and Drift', spl.row.ok, spl.row.detail);
      s.check('SPATIAL: on, it saves spatial alone (spatialDrift as it was) and the engine\'s stage comes in, the water moving; off, the stage is taken down; a reload comes up as saved', spl.saved.ok, spl.saved.detail);
      s.check('SPATIAL: each tap tells the sound engine setDrift and then setSpatial, and asks for the glass\'s arrival as it goes on alone', spl.told.ok, spl.told.detail);
      s.check('SPATIAL: the line about AirPods is shown, and is the switch\'s description, while it is on, and neither while it is off', spl.line.ok, spl.line.detail);
      var V123 = { v: 3, spatial: true }, AROUND = { v: 3, spatial: true, spatialDrift: false }, OFF_AROUND = { v: 3, spatial: false, spatialDrift: false };
      var saves = async function (label, save, on, drift, moves) { var r = spatialSaveOk(on, drift, moves)(await spatialRow(env, { save: save })).save; s.check('SPATIAL: ' + label, r.ok, r.detail); };
      await saves('a save of 1.23.0 with the stage on (no spatialDrift) comes up on, the water moving', V123, true, true, true);
      await saves('a saved Around comes up on and stands still, and after off and on it stands still again', AROUND, true, false, false);
      await saves('Off saved over an old Around comes up off, and turned on the water moves', OFF_AROUND, false, true, true);
      var rdm = spatialReducedOk(await spatialRow(env, { save: V123, reduced: true }));
      s.check('SPATIAL: with Reduce Motion the engine is told that the water stands still, at the launch and by the switch, and spatialDrift stays saved as it was', rdm.still.ok, rdm.still.detail);
      s.check('SPATIAL: ... Reduce Motion taken off while it is on, the engine is told to move, and on again, to stand still; nothing is saved of it', rdm.follows.ok, rdm.follows.detail);
      var splCopy = function (label, part, o, verdict, re, to, file) {
        return control('SPATIAL: ' + label, part, function () { return spatialRow(env, Object.assign({ routes: [broken(env, file || 'app.js', swap(re, to))] }, o)); }, verdict);
      };
      await splCopy('a copy whose switch does not tell the sound engine setDrift', 'told', {}, spatialRowOk, /    tellDrift\(\);\n    audio\.setSpatial/, '    audio.setSpatial');
      await splCopy('a copy that asks for the arrival as it goes off too', 'told', {}, spatialRowOk, /\{ arrive: settings\.spatial \}/, '{ arrive: true }');
      await splCopy('a copy that leaves the hidden line about AirPods tied to the switch', 'line', {}, spatialRowOk, /    else optSpatial\.removeAttribute\('aria-describedby'\);\n/, '');
      await splCopy('a copy whose switch saves the moving water over an Around', 'save', { save: AROUND }, spatialSaveOk(true, false, false), /settings\.spatial = e\.target\.checked; save\(\);/, 'settings.spatial = e.target.checked; settings.spatialDrift = true; save();');
      await splCopy('a store without the step for an Around behind Off', 'save', { save: OFF_AROUND }, spatialSaveOk(false, true, true), /      if \(values\.spatial === false\) values\.spatialDrift = true;\n/, '', 'app/settings.js');
      await splCopy('a store whose spatialDrift is off by default (a save of 1.23.0 stands still)', 'save', { save: V123 }, spatialSaveOk(true, true, true), /\{ id: 'spatialDrift', default: true \}/, "{ id: 'spatialDrift', default: false }", 'app/settings.js');
      await splCopy('a copy that does not ask for Reduce Motion', 'still', { save: V123, reduced: true }, spatialReducedOk, /return settings\.spatialDrift && !reduceMotion;/, 'return settings.spatialDrift;');
      await splCopy('a copy that does not follow Reduce Motion as it changes', 'follows', { save: V123, reduced: true }, spatialReducedOk, /if \(driftNow\(\) !== driftTold\) tellDrift\(\);/, 'if (driftTold && !driftNow()) tellDrift();');
    }

    if (wanted('light')) {
      var ls = lightSavedOk(await lightSaved(env));
      s.check('LIGHT: a save with Soft opens with the sunlit sand, is saved sunlit, its other settings kept', ls.saved.ok, ls.saved.detail);
      s.check('LIGHT: ... and the Sand tab has no row "Light" and none for the grain', ls.row.ok, ls.row.detail);
      await control('LIGHT: a copy whose store still takes Soft', 'saved', function () {
        return lightSaved(env, { routes: [broken(env, 'app/settings.js', swap(/(\{ id: 'sandLight', default: 'sunlit',\n      valid: )function \(\) \{ return false; \}/, "$1function (v) { return v === 'soft'; }"))] });
      }, lightSavedOk);
      await control('LIGHT: a page that has the row again', 'row', function () {
        return lightSaved(env, { routes: [broken(env, 'index.html', swap(/<div class="rows rows-single" id="rows-sand">\n/, '$&<div class="row" id="light-row"><span><b>Light</b></span></div>\n'))] });
      }, lightSavedOk);
      var lt = lightTurnOk(await lightTurn(env));
      s.check('LIGHT: through a Flip the classic sand is drawn with the glass\'s angle of the same frame: the sunlit key stays in the room, in the frame of the swap too', lt.turn.ok, lt.turn.detail);
      await control('LIGHT: a copy that draws the sand without the frame\'s angle (the key a frame old: half a turn off in the swap\'s frame)', 'turn', function () {
        return lightTurn(env, { routes: [broken(env, 'app.js', swap(/      else renderer\.drawSand\(sim\.angle \+ show\.ot \+ sim\.tilt\);/, '      else renderer.drawSand();'))] });
      }, lightTurnOk);
    }

    if (wanted('reach')) {
      var rc = reachOk(await reach(env));
      s.check('REACH: the tests\' way to a control (lib/tune.js) finds what stands in the About sheet: Tune opened, the link tapped, the sheet at rest; again without a tap; and a control of Tune after it closes About first, as opening Tune does; and closing Tune from there leaves no sheet open', rc.ok, rc.detail);
      var dead = null;
      try {
        await reach(env, { routes: [broken(env, 'app.js', swap(/      openSheet\(sheetAbout, null\);[^\n]*\n/, '\n'))] });
      } catch (e) { dead = String(e && e.message || e).split('\n')[0]; }
      s.check('CONTROL REACH: a copy whose link opens nothing is named as such', !!dead && dead.indexOf('a tap on #about-open did not open the About sheet') >= 0, dead || 'IT PASSED');
    }

    if (wanted('radios')) {
      var rd = radiosOk(await radios(env));
      s.check('RADIOS: the radio groups are those on the list, by name, no fewer and no more: ' + RADIO_GROUPS.join(', '), rd.names.ok, rd.names.detail);
      s.check('RADIOS: every radio group (the durations under the glass and Tune\'s) is one stop in the Tab order: its checked option', rd.stops.ok, rd.stops.detail);
      s.check('RADIOS: in Tune\'s groups ArrowRight moves the focus to the next option and chooses it (it alone the Tab stop), ArrowLeft back, End to the last; from the last ArrowRight round to the first, ArrowUp round to the last, ArrowDown to the first and the second, Home to the first', rd.keys.ok, rd.keys.detail);
      s.check('RADIOS: ... and a key saves what a tap saves (When time is up, Colour), and the durations under the glass take the arrows too', rd.saves.ok, rd.saves.detail);
      await control('RADIOS: a page whose choices of When time is up are no radio group any more', 'names', function () {
        return radios(env, { routes: [broken(env, 'index.html', swap(/(<div id="rings"[^>]*?) role="radiogroup"/, '$1'))] });
      }, radiosOk);
      await control('RADIOS: a copy with every option its own Tab stop (as up to 1.19.0)', 'stops', function () {
        return radios(env, { routes: [broken(env, 'app.js', swap(/  function rove\(g\) \{\n/, '  function rove(g) { return;\n'))] });
      }, radiosOk);
      await control('RADIOS: a copy without the arrow keys in a radio group (as up to 1.19.0)', 'keys', function () {
        return radios(env, { routes: [broken(env, 'app.js', swap(/if \(!r \|\| !r\.getAttribute \|\| r\.getAttribute\('role'\) !== 'radio'/, 'if (true'))] });
      }, radiosOk);
      await control('RADIOS: a copy whose arrows stop at the ends and that has no Home, ArrowUp or ArrowDown', 'keys', function () {
        return radios(env, { routes: [broken(env, 'app.js', swap(/    j = e\.key === 'ArrowRight' \|\| e\.key === 'ArrowDown' \? \(i \+ 1\) % n : e\.key === 'ArrowLeft' \|\| e\.key === 'ArrowUp' \? \(i \+ n - 1\) % n :\n        e\.key === 'Home' \? 0 : e\.key === 'End' \? n - 1 : -1;/,
          "    j = e.key === 'ArrowRight' ? Math.min(i + 1, n - 1) : e.key === 'ArrowLeft' ? Math.max(i - 1, 0) : e.key === 'End' ? n - 1 : -1;"))] });
      }, radiosOk);
    }

    if (wanted('target')) {
      for (var ts = 0; ts < TARGET_SIZES.length; ts++) {
        var tg = targetOk(await target(env, TARGET_SIZES[ts]));
        s.check('TARGET: at ' + TARGET_SIZES[ts].join(' x ') + ' a tap 3 px above and 3 px below each tab\'s drawn box chooses that tab', tg.taps.ok, tg.taps.detail);
        s.check('TARGET: at ' + TARGET_SIZES[ts].join(' x ') + ' a tab\'s reach covers neither the close button, the gap to the next tab, nor the rows under the tab row', tg.clear.ok, tg.clear.detail);
        s.check('TARGET: at ' + TARGET_SIZES[ts].join(' x ') + ' no tab\'s word is cut (' + NAMES.join(', ') + '), nor would be in letters a fifth wider, as an iPhone\'s are', tg.words.ok, tg.words.detail);
      }
      for (var tc = 0; tc < TARGET_SIZES.length; tc++) {
        await control('TARGET: a style sheet without the tabs\' reach (each tab takes taps only on what is drawn of it) at ' + TARGET_SIZES[tc].join(' x '), 'taps', (function (size) {
          return function () {
            return target(env, size, { routes: [broken(env, 'styles.css', function (src) {
              return swap(/\.tabs button > \.haptic \{[^}]*\}/, '')(swap(/\.tabs button::before \{[^}]*\}/, '')(src));
            })] });
          };
        })(TARGET_SIZES[tc]), targetOk);
      }
      await control('TARGET: a page whose fourth tab has a longer word is cut at 320 x 568', 'words', function () {
        return target(env, [320, 568], { routes: [broken(env, 'index.html', swap(/tabindex="-1">Settings<\/button>/, 'tabindex="-1">Preferences</button>'))] });
      }, function (m) { m.box.words[3].word = m.box.words[3].word.replace('Preferences', 'Settings'); return targetOk(m); });
      await control('TARGET: a style sheet whose four tabs are as wide as each other leaves "Settings" too little room at 320 x 568', 'words', function () {
        return target(env, [320, 568], { routes: [broken(env, 'styles.css', swap(/ \.tabs \{ grid-template-columns: repeat\(3, 1fr\) 1\.25fr; \}/, ''))] });
      }, targetOk);
    }

    if (wanted('focus')) {
      var fo = focusOk(await focus(env));
      s.check('FOCUS: in Tune (on the Sand and the Settings tab), Tab twenty times and Shift+Tab twenty times from the close button never leave the sheet, and go round from its last control to its first and back', fo.tune.ok, fo.tune.detail);
      s.check('FOCUS: the same in the custom-duration sheet, and Escape still closes it', fo.custom.ok, fo.custom.detail);
      var noRound = function () { return focus(env, { routes: [broken(env, 'app.js', swap(/if \(e\.key === 'Tab'\) \{ if \(sheetOpen\) keepTabIn\(sheetOpen, e\); return; \}/, ''))] }); };
      await control('FOCUS: a copy whose sheets let Tab go on to the page behind the scrim (Tune)', 'tune', noRound, focusOk);
      await control('FOCUS: a copy whose sheets let Tab go on to the page behind the scrim (the custom-duration sheet)', 'custom', noRound, focusOk);
    }

    if (wanted('haptic')) {
      var h = hapticOk(await haptic(env));
      s.check('HAPTIC: at the boot, before Tune is ever opened, every button and switch row of all four panels, the four tabs and the reset link carry one haptic label each, and there are no others',
              h.boot.ok, h.boot.detail);
      s.check('HAPTIC: ... and still do with Tune open and shapes looked at, the button that uses one among them, whose words change', h.open.ok, h.open.detail);
      s.check('HAPTIC: a tap on a tab ticks (also on the tab already shown), and so do both taps on the reset link', h.taps.ok, h.taps.detail);
      await control('HAPTIC: a copy that makes a button of a panel after the labels are laid leaves it without one', 'boot', function () {
        return haptic(env, { routes: [broken(env, 'app.js', after(function () {
          var p = document.getElementById('panel-glass'), b = document.createElement('button');
          b.type = 'button'; b.id = 'made-late'; b.textContent = 'Made late';
          if (p) p.appendChild(b);
        }))] });
      }, hapticOk);
      await control('HAPTIC: a copy that writes the shape\'s words into the button itself', 'open', function () {
        return haptic(env, { routes: [broken(env, 'app.js', swap(/\$\('shape-use-text'\)\.textContent = /, 'shapeUse.textContent = '))] });
      }, hapticOk);
      await control('HAPTIC: a copy whose tabs ask for no tick', 'taps', function () {
        return haptic(env, { routes: [broken(env, 'index.html', before(function () {
          // (the tab row's own listener is not reached: the tab is shown here, silently)
          document.addEventListener('click', function (e) {
            var b = e.target && e.target.closest ? e.target.closest('#tune-tabs [role="tab"]') : null;
            if (!b || e.target.closest('.haptic')) return;
            e.stopImmediatePropagation();
            var tabs = document.querySelectorAll('#tune-tabs [role="tab"]');
            for (var i = 0; i < tabs.length; i++) {
              var on = tabs[i] === b;
              tabs[i].setAttribute('aria-selected', on ? 'true' : 'false'); tabs[i].tabIndex = on ? 0 : -1;
              document.getElementById(tabs[i].getAttribute('aria-controls')).hidden = !on;
            }
          }, true);
        }))] });
      }, hapticOk);
    }

    if (wanted('toast')) {
      var q = toastOk(await toast(env));
      s.check('TOAST: said while Tune is open, it sits just above the sheet (its lower edge 4 px over the sheet\'s top), centred, over no tab and no row, and goes when Tune is closed', q.ok, q.detail);
      await control('TOAST: a style sheet that leaves it where it is said with no sheet open puts it on the rows', null, function () {
        return toast(env, { routes: [broken(env, 'styles.css', add('#toast.high { bottom: calc(var(--sab) + 172px) !important; top: auto !important; }'))] });
      }, toastOk);
      await control('TOAST: a copy that keeps it up when Tune is closed', null, function () {
        return toast(env, { routes: [broken(env, 'app.js', after(function () {
          var q = document.getElementById('toast');
          document.querySelector('#sheet-settings .sheet-close').addEventListener('click', function () { q.classList.add('show'); });
        }))] });
      }, toastOk);
    }

    if (wanted('reset')) {
      var m = await reset(env);
      m.defaults = await (async function () {
        var t = await env.open({});
        try { return await t.eval(function () { var o = {}; window.HourglassSettings.RECORDS.forEach(function (r) { o[r.id] = r.default; }); return o; }); } finally { await t.close(); }
      })();
      var v = resetOk(m);
      s.check('RESET: the link is a button at the end of the Settings tab, no row; its first tap only asks ("' + SURE + '", one buzz, nothing set or saved), and more than 5 s later it asks still', v.ask.ok, v.ask.detail);
      s.check('RESET: the question is taken back when another tab is shown, when Tune is closed and when the About sheet is opened from the tab; a double tap is one tap and still only asks', v.gives.ok, v.gives.detail);
      s.check('RESET: the second tap puts back the seventeen it names (the sand, the material that follows it, the finish, frame, layered sand, the background, volume, sand sound and the Sand level, ambience, its level and its fade before the end, bowl, how often it rings and the Bowl level, Surround, its two records: the stage off and its water moving, During a rest), each to a new install\'s value', v.back.ok, v.back.detail);
      s.check('RESET: ... and keeps every other saved setting byte for byte (the custom sand\'s colour too, for its swatch; Play in silent mode as it was set, off here; the six quick durations and "Show when it ends" as they were set), loads nothing again and leaves the glass as it is', v.kept.ok, v.kept.detail);
      s.check('RESET: saved once, then the sound engine told its ten in order (Surround: whether the water moves, then the stage; then During a rest, last) and one buzz, inside the tap; the look (one call for sand and finish), the frame and the layers behind one cross-fade; the bowl is not rung', v.engines.ok, v.engines.detail);
      s.check('RESET: the controls and the engines show it (the mute button left as it was)', v.shown.ok, v.shown.detail);
      s.check('RESET: the link is as it was, and "' + DONE + '" is said just above the sheet', v.says.ok, v.says.detail);
      s.check('RESET: with nothing left to put back it saves once, tells no engine, and says so again', v.again.ok, v.again.detail);
      s.check('RESET: the question answered by a double tap puts back once: saved once, one buzz, and the link and the status ask nothing new', v.twice.ok, v.twice.detail);
      s.check('RESET: the first tap\'s "' + SURE + '" is said to a screen reader through a polite status in the sheet that is drawn nowhere (no toast), and it is emptied when another tab is shown, Tune is closed, About is opened or the second tap answers', v.speaks.ok, v.speaks.detail);
      var st = resetSameTabOk(await resetSameTab(env));
      s.check('RESET: ... and by a tap on the Settings tab\'s own button, though that tab is the one shown', st.ok, st.detail);
      var by = resetBusyOk(await resetBusy(env));
      s.check('RESET: answered by a real double tap (two touches ' + BUSY_GAP + ' ms apart) while its own work holds the page for ' + BUSY_MS + ' ms: one reset, one save', by.once.ok, by.once.detail);
      s.check('RESET: ... and the second tap, handled that much later, asks nothing new: the link and the status are idle', by.idle.ok, by.idle.detail);
      var bp = resetBusyOk(await resetBusy(env, true));
      s.check('RESET: ... the same on an iPhone\'s shape, where the tap reaches the link by way of its haptic label', bp.once.ok && bp.idle.ok, (bp.once.ok ? bp.idle : bp.once).detail);
      var hb = resetTapsOk(await resetTaps(env, HELD_BEFORE));
      s.check('RESET: two real touches ' + HELD_GAP + ' ms apart on a page held up for ' + HELD_MS + ' ms as the first lands, so that both are handled at once: the link asks, and nothing is saved', hb.asks.ok, hb.asks.detail);
      s.check('RESET: ... and a tap after them, the question on the screen, answers', hb.answers.ok, hb.answers.detail);
      var ha = resetTapsOk(await resetTaps(env, HELD_AFTER));
      s.check('RESET: the same two touches, the page held up for ' + HELD_MS + ' ms in the frame after the first was handled, so that the second is made before the question is drawn: the link asks, and nothing is saved', ha.asks.ok, ha.asks.detail);
      s.check('RESET: ... and a tap after them answers', ha.answers.ok, ha.answers.detail);
      var bu = resetTapsOk(await resetTaps(env, BURST));
      s.check('RESET: a burst, three real touches ' + BURST_GAP + ' ms apart, the third more than 0.4 s after the question was drawn: the link asks, and nothing is saved', bu.asks.ok, bu.asks.detail);
      s.check('RESET: ... and a tap a second later answers', bu.answers.ok, bu.answers.detail);
      var ky = resetKeysOk(await resetKeys(env));
      s.check('RESET: Enter held down on the link for ' + KEY_HELD + ' ms, with the keyboard\'s own repeats, asks once and saves nothing, and the next press answers; Space held asks once too', ky.held.ok, ky.held.detail);
      s.check('RESET: Enter twice ' + KEY_GAP + ' ms apart asks and answers, and so does Space', ky.presses.ok, ky.presses.detail);
      // a save where only the material differs, and Haptics is off: one thing told, no buzz, Haptics still off
      var SOME = { theme: 'volcanic', haptics: false, tuneTab: 'time' }, m2 = await reset(env, { save: SOME }), v2 = resetOk(m2, SOME);
      s.check('RESET: from a save of 1.13.0 where only the material differs (Volcanic Black, so brass caps), with Haptics off: only the sand, its finish and the material are saved and set, no engine of the sound is told, nothing buzzes, Haptics stays off',
              v2.back.ok && v2.kept.ok && v2.engines.ok && v2.shown.ok && JSON.parse(m2.done.saved).haptics === false && JSON.stringify(m2.asked.events) === '[]',
              [v2.back, v2.kept, v2.engines].filter(function (x) { return !x.ok; }).map(function (x) { return x.detail; }).join('; ') || v2.engines.detail);
      // the controls
      var copy = function (fn, file) { return function () { return reset(env, { open: { routes: [broken(env, file || 'app.js', after(fn))] } }); }; };
      await control('RESET: a link that needs no second tap (it answers itself 0.6 s later)', 'ask', copy(function () {
        var el = document.getElementById('tune-reset'), busy = false;
        el.addEventListener('click', function () {
          if (busy || el.getAttribute('data-state') !== 'armed') return;
          busy = true;
          setTimeout(function () { el.click(); busy = false; }, 600);
        });
      }), resetOk);
      await control('RESET: a link that gives up after 3 s, as to 1.27.0', 'ask', function () {
        return reset(env, { open: { routes: [broken(env, 'app.js', swap(/        resetTapAt = now;\n/, '$&        setTimeout(resetDisarm, 3000);\n'))] } });
      }, resetOk);
      await control('RESET: a copy whose question stands though another tab was shown (no resetDisarm in showTab)', 'gives', function () {
        return reset(env, { open: { routes: [broken(env, 'app.js', swap(/    tuneEdges\(\);\n    resetDisarm\(\);\n/, '    tuneEdges();\n'))] } });
      }, resetOk);
      await control('RESET: a copy whose question stands though Tune gave way to About', 'gives', function () {
        return reset(env, { open: { routes: [broken(env, 'app.js', swap(/    if \(el === sheetSettings\) resetDisarm\(\);\n/, "    if (el === sheetSettings && !instant) resetDisarm();\n"))] } });
      }, resetOk);
      await control('RESET: a copy whose link asks again at the second half of a double tap that answered', 'twice', function () {
        return reset(env, { open: { routes: [broken(env, 'app.js', swap(/        if \(now - resetDoneAt < RESET_DOUBLE_MS\) return;[^\n]*\n/, ''))] } });
      }, resetOk);
      await control('RESET: a copy that takes the time a tap is handled for the time it was made', 'idle', function () {
        return resetBusy(env, false, { routes: [broken(env, 'app.js', swap(/      var now = tappedAt\(e\);\n/, '      var now = performance.now();\n'))] });
      }, resetBusyOk);
      await control('RESET: a copy whose haptic label hands the tap on without the time it was made (an iPhone\'s shape)', 'idle', function () {
        return resetBusy(env, true, { routes: [broken(env, 'app.js', swap(/      tapMade = e\.timeStamp;[^\n]*\n/, ''))] });
      }, resetBusyOk);
      await control('RESET: a copy that does not ask how long its question has been on the screen', 'asks', function () {
        return resetTaps(env, HELD_BEFORE, { routes: [broken(env, 'app.js', swap(/ \|\| now - resetAskedAt < RESET_DOUBLE_MS\)/, ')'))] });
      }, resetTapsOk);
      await control('RESET: a copy that counts from when the question was put in the page, not from when it was drawn', 'asks', function () {
        return resetTaps(env, HELD_AFTER, { routes: [broken(env, 'app.js', swap(/        resetDrawn\(\);\n/, '        resetAskedAt = performance.now();\n'))] });
      }, resetTapsOk);
      await control('RESET: a copy that counts from the frame before the question is drawn (its first callback)', 'asks', function () {
        return resetTaps(env, HELD_AFTER, { routes: [broken(env, 'app.js', swap(/      requestAnimationFrame\((function \(\) \{ if \(ask === resetAsks\) resetAskedAt = performance\.now\(\); \})\);\n/, '      ($1)();\n'))] });
      }, resetTapsOk);
      await control('RESET: a copy in which a refused tap does not start the 0.4 s again', 'asks', function () {
        return resetTaps(env, BURST, { routes: [broken(env, 'app.js', swap(/\{ resetTapAt = now; return; \}/, 'return;'))] });
      }, resetTapsOk);
      await control('RESET: a copy whose link leaves a held key its repeats', 'held', function () {
        return resetKeys(env, { routes: [broken(env, 'app.js', swap(/    tuneReset\.addEventListener\('keydown', function \(e\) \{\n[^\n]*\n    \}\);\n/, ''))] });
      }, resetKeysOk);
      await control('RESET: a copy whose link takes no press of a key at all', 'presses', function () {
        return resetKeys(env, { routes: [broken(env, 'app.js', swap(/if \(e\.repeat && \(e\.key === 'Enter' \|\| e\.key === ' '\)\)/, "if (e.key === 'Enter' || e.key === ' ')"))] });
      }, resetKeysOk);
      await control('RESET: a copy that leaves showTab at once for the tab already shown', null, function () {
        return resetSameTab(env, { routes: [broken(env, 'app.js', swap(/    if \(!found && tabBtns\.length\) id = tabBtns\[0\]\.dataset\.tab;\n/,
          "$&    for (i = 0; i < tabBtns.length; i++) if (tabBtns[i].dataset.tab === id && tabBtns[i].getAttribute('aria-selected') === 'true') return id;\n"))] });
      }, resetSameTabOk);
      // (no pause asked of a tap: the second of two touches, made once the question is drawn, answers it)
      await control('RESET: a link that takes a double tap for its answer', 'gives', function () {
        return reset(env, { open: { routes: [broken(env, 'app.js', swap(/  var RESET_DOUBLE_MS = 400;/, '  var RESET_DOUBLE_MS = 0;'))] } });
      }, resetOk);
      await control('RESET: a copy that puts Full Zen back too', 'kept', copy(function () {
        var el = document.getElementById('tune-reset'), armed = false;
        document.addEventListener('click', function (e) { if (e.target && e.target.closest && e.target.closest('#tune-reset')) armed = el.getAttribute('data-state') === 'armed'; }, true);
        el.addEventListener('click', function () {
          var z = document.getElementById('opt-zen');
          if (armed && el.getAttribute('data-state') === 'idle' && z.checked) z.click();
        });
      }), resetOk);
      await control('RESET: a copy that puts the six quick durations and "Show when it ends" back too', 'kept', copy(function () {
        var el = document.getElementById('tune-reset'), armed = false;
        document.addEventListener('click', function (e) { if (e.target && e.target.closest && e.target.closest('#tune-reset')) armed = el.getAttribute('data-state') === 'armed'; }, true);
        el.addEventListener('click', function () {
          if (!(armed && el.getAttribute('data-state') === 'idle')) return;
          var st = JSON.parse(localStorage.getItem('hourglass.settings.v1'));
          st.quick = '1,5,10,15,30,60'; st.endsAt = false;
          localStorage.setItem('hourglass.settings.v1', JSON.stringify(st));
        });
      }), resetOk);
      await control('RESET: a copy that leaves the volume as it was', 'back', copy(function () {
        var el = document.getElementById('tune-reset'), armed = false, was = 0;
        document.addEventListener('click', function (e) {
          if (!(e.target && e.target.closest && e.target.closest('#tune-reset'))) return;
          armed = el.getAttribute('data-state') === 'armed'; was = document.getElementById('volume').value;
        }, true);
        el.addEventListener('click', function () {
          var v = document.getElementById('volume');
          if (armed && el.getAttribute('data-state') === 'idle') { v.value = was; v.dispatchEvent(new Event('input', { bubbles: true })); }
        });
      }), resetOk);
      await control('RESET: a copy that puts the stage back Off but leaves an Around as it was (spatialDrift)', 'back', function () {
        return reset(env, { open: { routes: [broken(env, 'app.js', swap(/ settings\.spatialDrift = settingDefault\('spatialDrift'\);\n/, '\n'))] } });
      }, resetOk);
      await control('RESET: a copy that puts Surround back without telling the sound engine setDrift', 'engines', function () {
        return reset(env, { open: { routes: [broken(env, 'app.js', swap(/      tellDrift\(\); audio\.setSpatial\(settings\.spatial\);/, '      audio.setSpatial(settings.spatial);'))] } });
      }, resetOk);
      await control('RESET: a copy that leaves the frame\'s finish as it was', 'back', copy(function () {
        var el = document.getElementById('tune-reset'), armed = false, was = null;
        document.addEventListener('click', function (e) {
          if (!(e.target && e.target.closest && e.target.closest('#tune-reset'))) return;
          armed = el.getAttribute('data-state') === 'armed';
          was = JSON.parse(localStorage.getItem('hourglass.settings.v1')).finish;
        }, true);
        el.addEventListener('click', function () { if (armed && el.getAttribute('data-state') === 'idle') window.Hourglass.setFinish(was); });
      }), resetOk);
      await control('RESET: a copy that rings the bowl as it puts it back', 'engines', copy(function () {
        var el = document.getElementById('tune-reset'), armed = false;
        document.addEventListener('click', function (e) { if (e.target && e.target.closest && e.target.closest('#tune-reset')) armed = el.getAttribute('data-state') === 'armed'; }, true);
        el.addEventListener('click', function () { if (armed && el.getAttribute('data-state') === 'idle') window.Hourglass.audio.chime(0); });
      }), resetOk);
      await control('RESET: a copy that tells the sound engine everything, differing or not', 'again', copy(function () {
        var el = document.getElementById('tune-reset'), armed = false;
        document.addEventListener('click', function (e) { if (e.target && e.target.closest && e.target.closest('#tune-reset')) armed = el.getAttribute('data-state') === 'armed'; }, true);
        el.addEventListener('click', function () { var a = window.Hourglass.audio; if (armed && el.getAttribute('data-state') === 'idle') a.setVolume(a.volume); });
      }), resetOk);
      await control('RESET: a copy whose first tap only changes the link\'s words (nothing said to a screen reader)', 'speaks', function () {
        return reset(env, { open: { routes: [broken(env, 'app.js', swap(/if \(resetSay\) resetSay\.textContent = RESET_SURE;/, ''))] } });
      }, resetOk);
      await control('RESET: a copy that leaves the question in the status once it is taken back', 'speaks', function () {
        return reset(env, { open: { routes: [broken(env, 'app.js', swap(/if \(resetSay\) resetSay\.textContent = '';/, ''))] } });
      }, resetOk);
      await control('RESET: a copy that leaves the Sand level as it was', 'back', function () {
        return reset(env, { open: { routes: [broken(env, 'app.js', swap(/settings\.sandLevel = settingDefault\('sandLevel'\); /, ''))] } });
      }, resetOk);
      await control('RESET: a copy that leaves the Bowl level as it was', 'back', function () {
        return reset(env, { open: { routes: [broken(env, 'app.js', swap(/(settingDefault\('sandLevel'\);) settings\.bowlLevel = settingDefault\('bowlLevel'\);/, '$1'))] } });
      }, resetOk);
      await control('RESET: a copy that leaves how often the bowl rings as it was', 'back', function () {
        return reset(env, { open: { routes: [broken(env, 'app.js', swap(/settings\.bowlRings = settingDefault\('bowlRings'\); /, ''))] } });
      }, resetOk);
      await control('RESET: a copy that puts the bowl back and still shows Silent, without the bowl\'s level', 'shown', function () {
        return reset(env, { open: { routes: [broken(env, 'app.js', swap(/    showBowl\(\);\n    if \(was\.ambFade/, '    if (was.ambFade'))] } });
      }, resetOk);
      await control('RESET: a copy that leaves the fade before the end as it was', 'back', function () {
        return reset(env, { open: { routes: [broken(env, 'app.js', swap(/ settings\.ambFade = settingDefault\('ambFade'\);/, ''))] } });
      }, resetOk);
      await control('RESET: a copy that puts Play in silent mode back on too', 'kept', function () {
        return reset(env, { open: { routes: [broken(env, 'app.js', swap(/settings\.bowlRings = settingDefault\('bowlRings'\); /, "settings.bowlRings = settingDefault('bowlRings'); settings.silentRing = settingDefault('silentRing'); "))] } });
      }, resetOk);
      await control('RESET: a copy that says it done in the usual place, on the rows', 'says', function () {
        return reset(env, { open: { routes: [broken(env, 'styles.css', add('#toast.high { bottom: calc(var(--sab) + 172px) !important; top: auto !important; }'))] } });
      }, resetOk);
    }

    if (wanted('hint')) {
      var hn = hintOk(await hint(env));
      s.check('HINT: at 393 x 852 every tab (Sand, Glass, Sound and Settings), shown at its top, shows that there is more below, with no top edge', hn.tabs.ok, hn.tabs.detail);
      s.check('HINT: scrolled to the middle, the rows fade out under the tab row and the hint still shows', hn.middle.ok, hn.middle.detail);
      s.check('HINT: scrolled to the end (within 2 px), the hint is gone and the top edge stays', hn.end.ok, hn.end.detail);
      s.check('HINT: the hint lies over the rows\' lower edge, its chevron under them; both edges are hidden from a screen reader and take no pointer', hn.what.ok, hn.what.detail);
      s.check('HINT: a finger on the hint reaches the row under it', hn.tap.ok, hn.tap.detail);
      s.check('HINT: the sheet, the tab row, the rows\' box and every tab\'s first row stand where they stood at 122a7fd (the first sand 96 px lower, under the line of the awareness themes; the Settings tab from its first row now, Real motion, with no heading over it)', hn.place.ok, hn.place.detail);
      s.check('HINT: no page or console errors', hn.errors.ok, hn.errors.detail);
      var hr = hintRowsOk(await hintRows(env));
      s.check('HINT: a row that appears and goes by itself keeps it right: "Your colour" appearing under a tab scrolled to its end (the custom sand in the glass, with no tap in Tune) brings the hint back, and going takes it away; the same after the next launch, which comes up with the row; right at the top and at the end; and no line at the tab\'s foot in any state, Real sand failing to load all the while', hr.ok, hr.detail);
      var hd = hintReducedOk(await hint(env, { reduced: true, open: { reducedMotion: true } }));
      s.check('HINT: with reduced motion the edges appear and go at once, without a fade', hd.ok, hd.detail);
      var css = function (rule) { return function () { return hint(env, { open: { routes: [broken(env, 'styles.css', add(rule))] } }); }; };
      await control('HINT: a hint never drawn (a style sheet that always hides it) is missing on every tab at its top', 'tabs', css('#sheet-settings .edge-more { opacity: 0 !important; }'), hintOk);
      await control('HINT: a hint drawn always (a style sheet that never hides it) shows at the end', 'end', css('#sheet-settings .edge-more { opacity: 1 !important; }'), hintOk);
      await control('HINT: a style sheet with no top edge cuts the rows hard under the tab row', 'middle', css('#sheet-settings .edge-top { opacity: 0 !important; }'), hintOk);
      await control('HINT: a hint that takes taps (pointer-events put back to auto) stops the finger', 'tap', css('#sheet-settings .edge-more { pointer-events: auto !important; }'), hintOk);
      await control('HINT: a page whose hint a screen reader would read (aria-hidden taken off it) is found out', 'what', function () {
        return hint(env, { open: { routes: [broken(env, 'index.html', swap(/<div class="edge edge-more" aria-hidden="true">/, '<div class="edge edge-more">'))] } });
      }, hintOk);
      await control('HINT: an edge that takes room moves the rows', 'place', css('#sheet-settings .edge-top { margin-bottom: 0 !important; }'), hintOk);
      await control('HINT: a copy that reads the scroll only when it moves (not when a tab is opened or shown) shows no hint on a tab opened at its top', 'tabs', function () {
        return hint(env, { open: { routes: [broken(env, 'app.js', function (src) {
          return [/var edgeWatch = new ResizeObserver\(function \(\) \{ tuneEdges\(\); \}\);/, /tuneEdges\(\);\n    resetDisarm\(\);/, /tuneEdges\(\);\n    buzz\(8\);/]
            .reduce(function (out, re, i) { return swap(re, ['var edgeWatch = { observe: function () {} };', 'resetDisarm();', 'buzz(8);'][i])(out); }, src);
        })] } });
      }, hintOk);
      await control('HINT: a page with no ResizeObserver (rows that change are not seen) misses "Your colour" appearing', null, function () {
        return hintRows(env, { routes: [broken(env, 'index.html', before(function () { window.ResizeObserver = undefined; }))] });
      }, hintRowsOk);
      await control('HINT: a style sheet that fades the edges with reduced motion too', null, function () {
        return hint(env, { reduced: true, open: { reducedMotion: true, routes: [broken(env, 'styles.css', add('#sheet-settings .edge { transition: opacity 0.25s !important; }'))] } });
      }, hintReducedOk);
    }

    if (wanted('about')) {
      var NOTICES = fileNotices(env.root), noticeNames = NOTICES.map(function (n) { return '"' + n.name + '"'; }).join(' and ');
      var ab = aboutOk(await about(env), NOTICES);
      s.check('ABOUT: under the way to "How it works" (app-firstrun) the Settings tab has the button "' + ABOUT_NAME + '", in view at the tab\'s foot and 44 px tall or more, and after it only the reset link, with which the tab ends; until it is first tapped the page holds no link at all, and the sheet is put away, its first block alone in it', ab.link.ok, ab.link.detail);
      s.check('ABOUT: one tap opens the sheet in Tune\'s place: a dialog named "' + ABOUT_NAME + '" with its close button, the darker scrim behind it, the focus on the close button, the words at their top, the glass as it was', ab.opens.ok, ab.opens.detail);
      s.check('ABOUT: it says, in four blocks: Hourglass, the page\'s own version (a button, spoken with "Sand engine" at its end), what a tap on it opens (not said again to a screen reader) and how many grains there are; that it is free software under the GNU General Public License, version 3 or later, without warranty; where the source is, and that this version is the tag "v" and that same version', ab.says.ok, ab.says.detail);
      s.check('ABOUT: it shows the ' + NOTICES.length + ' notices of realsand/LICENSES.md, ' + noticeNames + ', each under its name with its copyright line, word for word', ab.notices.ok, ab.notices.detail);
      s.check('ABOUT: the words can be read with the keys: they are longer than the sheet, one Tab from the close button is on them (a document, named by the title), End takes them to their foot and Home back', ab.reads.ok, ab.reads.detail);
      s.check('ABOUT: the words can be selected (the rest of the page takes no selection): a selection of the sheet holds the licence sentence and both notices, and a long press on them is left to the browser (its menu, to copy them), as nowhere else on the page', ab.selects.ok, ab.selects.detail);
      s.check('ABOUT: with a keyboard the focus stays in the sheet: Tab twenty times and Shift+Tab twenty times from the close button never leave it, and go round from its last stop to its first and back', ab.trap.ok, ab.trap.detail);
      s.check('ABOUT: Escape, and the close button, each bring Tune back as it was left (the Settings tab, at its foot, its light scrim) with the focus on the link; opened again the sheet is the same, built once, from its top', ab.back.ok, ab.back.detail);
      s.check('ABOUT: with Tune closed too and the glass in play, the sheet is put away: its link has no box for a tap to find', ab.play.ok, ab.play.detail);
      s.check('ABOUT: no page or console errors', ab.errors.ok, ab.errors.detail);
      var ao = aboutOfflineOk(await aboutOffline(env), NOTICES);
      s.check('ABOUT: with the network off (and no offline copy: no worker is installed here) the tap shows the sheet with both notices whole, and the page asks for nothing', ao.offline.ok, ao.offline.detail);
      var au = aboutOutOk(await aboutOut(env));
      s.check('ABOUT: the source\'s address is the page\'s one link: to the repository\'s own page (no tag\'s), its words the address, target="_blank" and rel="noopener"', au.link.ok, au.link.detail);
      s.check('ABOUT: a tap on it opens that address in a page of its own, with no way back into the app, and leaves the app as it is: the same page, the sheet open, the glass running', au.out.ok, au.out.detail);
      s.check('ABOUT: a sheet on its way down takes no tap on its link (open, it does)', au.down.ok, au.down.detail);
      var FITS = [[[320, 568], 'dark'], [[320, 568], 'light'], [[390, 844], 'light']];
      for (var fi = 0; fi < FITS.length; fi++) {
        var af = aboutFitOk(await aboutFit(env, FITS[fi][0], FITS[fi][1]));
        s.check('ABOUT: at ' + FITS[fi][0].join(' x ') + ' in the ' + FITS[fi][1] + ' look the sheet is in the window and no word runs out of it sideways; the link that opens it is whole, 44 px tall', af.fits.ok, af.fits.detail);
        s.check('ABOUT: ... and every word of the sheet, and the link that opens it, is 4.5 to 1 or more against the sheet (over the page, and over black or white behind its blur), none under 12 px', af.ink.ok, af.ink.detail);
      }
      var ag = aboutForgetsOk(await aboutForgets(env));
      s.check('ABOUT: in a browser that forgets how far a hidden sheet was scrolled, Tune still comes back at the foot of its Settings tab, the link in view with the focus on it', ag.ok, ag.detail);
      var at = aboutTickOk(await aboutTick(env));
      s.check('ABOUT: on an iPhone\'s shape the link carries its haptic label from the boot, and a finger on it ticks and opens the sheet', at.ok, at.detail);

      // the controls
      var withNotices = function (v) { return function (m) { return v(m, NOTICES); }; };
      var aboutCopy = function (file, change, measure) { return function () { return (measure || about)(env, { open: { routes: [broken(env, file, change)] } }); }; };
      await control('ABOUT: a page whose way in is a line of words, no button', 'link', aboutCopy('index.html',
        swap(/<button id="about-open" class="quiet-link about-link" type="button" aria-haspopup="dialog"><span id="about-word">About<\/span><\/button>/, '<p id="about-open" class="quiet-link about-link"><span id="about-word">About</span></p>')), withNotices(aboutOk));
      await control('ABOUT: a page whose sheet is no dialog', 'opens', aboutCopy('index.html', swap(/<section id="sheet-about" class="sheet" role="dialog" aria-modal="true"/, '<section id="sheet-about" class="sheet"')), withNotices(aboutOk));
      await control('ABOUT: a page whose first block does not count the grains', 'says', aboutCopy('index.html', swap(/<p class="colophon"><span id="grain-count">/, '<p class="colophon" hidden><span id="grain-count">')), withNotices(aboutOk));
      await control('ABOUT: a copy with the tag\'s number typed', 'says', aboutCopy('app.js', swap(/    return v === 'unknown' \? '' : 'v' \+ v;\n/, "    return 'v0.0.1';\n")), withNotices(aboutOk));
      await control('ABOUT: a copy with one word of the MIT notice misspelt', 'notices', aboutCopy('app.js', swap(/WARRANTIES OF MERCHANTABILITY, FITNESS/, 'WARRANTIES OF MERCHANTIBILITY, FITNESS')), withNotices(aboutOk));
      await control('ABOUT: a copy whose sheet names the notices and leaves their texts out', 'notices', aboutCopy('app.js', swap(/        n\.text\.forEach\(function \(t\) \{ one\.appendChild\(patEl\('p', '', t\)\); \}\);\n/, '')), withNotices(aboutOk));
      await control('ABOUT: a page whose words cannot take the focus (no tabindex on them)', 'reads', aboutCopy('index.html', swap(/ role="document" tabindex="0" aria-labelledby="about-title"/, ' role="document" aria-labelledby="about-title"')), withNotices(aboutOk));
      await control('ABOUT: a style sheet that leaves the sheet\'s words as the rest of the page, not to be selected', 'selects', aboutCopy('styles.css', add('.about-body { -webkit-user-select: none !important; user-select: none !important; }')), withNotices(aboutOk));
      await control('ABOUT: a copy that keeps the browser\'s menu from the sheet\'s words as from the rest of the page', 'selects', aboutCopy('app.js', swap(/    if \(e\.target && e\.target\.closest && e\.target\.closest\('\.about-body'\)\) return;\n/, '')), withNotices(aboutOk));
      await control('ABOUT: a copy whose sheets let Tab go on to the page behind the scrim', 'trap', aboutCopy('app.js', swap(/if \(e\.key === 'Tab'\) \{ if \(sheetOpen\) keepTabIn\(sheetOpen, e\); return; \}/, '')), withNotices(aboutOk));
      await control('ABOUT: a copy that does not bring Tune back when the sheet closes', 'back', aboutCopy('app.js', swap(/    if \(el === sheetAbout && !instant\) \{/, '    if (false) {')), withNotices(aboutOk));
      await control('ABOUT: a copy that builds the sheet anew at every opening', 'back', aboutCopy('app.js', swap(/      if \(!about\.built\) buildAbout\(\);/, '      buildAbout();')), withNotices(aboutOk));
      await control('ABOUT: a style sheet that leaves a closed sheet in the page', 'play', aboutCopy('styles.css', add('#sheet-about[hidden] { display: flex !important; }')), withNotices(aboutOk));
      await control('ABOUT: a copy that reads the notices from the file when the sheet opens shows none with the network off', 'offline', function () {
        return aboutOffline(env, { routes: [broken(env, 'app.js', swap(/      NOTICES\.forEach\(function \(n\) \{\n([\s\S]*?)\n      \}\);\n    \} \}\n  \];/, function (all, inner) {
          return "      fetch('./realsand/LICENSES.md').then(function (r) { return r.text(); }).then(function () {\n      NOTICES.forEach(function (n) {\n" + inner + '\n      });\n      });\n    } }\n  ];';
        }))] });
      }, withNotices(aboutOfflineOk));
      var outCopy = function (file, change) { return function () { return aboutOut(env, { routes: [broken(env, file, change)] }); }; };
      await control('ABOUT: a copy whose link has no rel="noopener"', 'link', outCopy('app.js', swap(/      a\.target = '_blank'; a\.rel = 'noopener';/, "      a.target = '_blank';")), aboutOutOk);
      await control('ABOUT: a copy whose link goes to the tag\'s address', 'link', outCopy('app.js', swap(/  var SOURCE_URL = 'https:\/\/github\.com\/Elkhanany\/hourglass';/, "  var SOURCE_URL = 'https://github.com/Elkhanany/hourglass/tree/v1.0.0';")), aboutOutOk);
      await control('ABOUT: a copy whose link opens in the app\'s own page', 'out', outCopy('app.js', swap(/      a\.target = '_blank'; a\.rel = 'noopener';/, "      a.rel = 'noopener';")), aboutOutOk);
      await control('ABOUT: a style sheet whose closing sheet still takes taps on its link', 'down', outCopy('styles.css', add('.sheet:not(.open) a { pointer-events: auto !important; }')), aboutOutOk);
      await control('ABOUT: a style sheet whose paragraphs do not wrap runs out of the sheet at 320 px', 'fits', function () {
        return aboutFit(env, [320, 568], 'dark', { routes: [broken(env, 'styles.css', add('.about-body p { white-space: nowrap !important; }'))] });
      }, aboutFitOk);
      // (the third ink as it was to 1.25.0, 0.38 of the ink: from 1.26.0 the third ink itself, 0.60, stands 4.5 to 1 here)
      await control('ABOUT: a style sheet with the notices in the third ink as it was to 1.25.0 is too pale in the dark look', 'ink', function () {
        return aboutFit(env, [320, 568], 'dark', { routes: [broken(env, 'styles.css', add('.about-notice p { color: rgba(236, 231, 223, 0.38) !important; }'))] });
      }, aboutFitOk);
      await control('ABOUT: a style sheet with the link that opens it in the third ink as it was to 1.25.0 is too pale in the dark look', 'ink', function () {
        return aboutFit(env, [320, 568], 'dark', { routes: [broken(env, 'styles.css', add('.about-link { color: rgba(236, 231, 223, 0.38) !important; }'))] });
      }, aboutFitOk);
      await control('ABOUT: a copy that does not put Tune\'s scroll back comes back at the top there', null, function () {
        return aboutForgets(env, { routes: [broken(env, 'app.js', swap(/      if \(tuneBody\) tuneBody\.scrollTop = about\.back;[^\n]*\n/, ''))] });
      }, aboutForgetsOk);
      await control('ABOUT: a copy whose link asks for no tick', null, function () {
        return aboutTick(env, { routes: [broken(env, 'app.js', swap(/      buzz\(8\);\n      if \(!about\.built\) buildAbout\(\);/, '      if (!about.built) buildAbout();'))] });
      }, aboutTickOk);
    }
  } catch (e) {
    s.check('the suite ran to its end', false, String(e && e.stack || e).split('\n').slice(0, 4).join(' '));
  }
  await env.close();
  s.done();
})();
