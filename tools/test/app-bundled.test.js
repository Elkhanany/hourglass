/*
 * Bundled mode: what the page says where it is the store app's, its files in the app's bundle
 * (app.js's bundled(): the native mode object a shell sets before the page's scripts,
 * window.HourglassNative, there and sound; docs/design/bridge.md, section 3). No shell exists
 * here: the object is a stub, set before any script of the page runs, as a shell sets it.
 *
 *   version   Tune's version line. With the stub it is the release and the app's build and
 *             nothing more ("Version 1.26.0 · build 42"), and the worker is never asked: not at
 *             the launch, not when Tune is opened, not when a worker takes over. It is still
 *             the button that opens the sand engine's view (app.js, versionButton): named for a
 *             screen reader by its words and "Sand engine", a tap opens that sheet in Tune's
 *             place, and its close button gives Tune back with the line as it was. Without the
 *             stub, and with an object that has one field wrong, the line is as ever: it asks
 *             the worker and says what the answer means (an update ready, the same release), or
 *             that no offline copy is installed yet. The worker is a stand-in that answers and
 *             counts what it is asked
 *   note      a page that could not start, a file withheld (a 404, as a file missing from the
 *             bundle): one of the scripts (app.js's pre-flight says so), app.js itself, or the
 *             style sheet (index.html's last lines do). With the stub the page says "Hourglass
 *             could not start. Close it and open it again.", with or without a connection.
 *             Without the stub it says that it is updating, as ever: to open it again in a
 *             moment with a connection, with a connection without one. An object with one
 *             field wrong is no object: the update's words
 *   words     the row of Tune that spoke of a browser or of a ringer switch, in both editions:
 *             Play in silent mode where there is a choice (the words of the markup itself),
 *             and no row where there is none; and with the stub
 *             nothing the page holds, shown or hidden, speaks of a browser or a ringer: the
 *             sand engine's view among it (it is made when it first opens, so it is opened
 *             first) and "How it works", whose words are the page's own but for one ending: what
 *             becomes of the bowl on a locked phone, which rings only when you come back in a
 *             browser, and can be a notification in the store app. Nor does anything the
 *             page can come to say and does not hold yet, read from the app.js it was served:
 *             what the sand engine's view says of each state of Real sand, the web's words and
 *             the store app's own, the reasons given with a state, and the first launch's tips,
 *             a finger's and a mouse's
 *   worker    the service worker. With the stub the page registers none, though it is served
 *             over http as here (a shell might serve its bundle so): the stand-in for
 *             navigator.serviceWorker counts what is registered. Without the stub, and with an
 *             object that has one field wrong, the page registers ./sw.js once it has loaded,
 *             as ever
 *   engine    the sand engine's view in the store app. Engine files that do not match (the
 *             module's build stamp is not the page's: the state "updating") are no update on
 *             its way there: with the stub the view says that Real sand cannot start in this
 *             version of the app, and nothing of an update or of opening the app again; without
 *             it, the web's words. Nothing the view says with the stub speaks of a page. The
 *             report holds the app's release, and with the stub the shell's version and build
 *             (null without it); the note above "Copy the report" names what the report holds,
 *             the user agent among it. And "Try again" with no connection: the bundle answers
 *             for the page, so it is asked for again (in a browser with no worker it is not:
 *             app-realsand's VIEW). The test then cancels the load, as a shell that refuses
 *             the reload: 5 s on the glass shows again, a note says to close the app and open it
 *             again, the mark for the new launch is gone, and the button answers a second tap
 *
 *   settings  the settings the shell kept come back (index.html, keptSettings()). Nothing saved and
 *             a kept text with the light look and two more settings changed: before any script file
 *             has run the text is where the page's own save would be and the page is light, its first
 *             frame too, and the app comes up with those settings. A save of the page's own, sound,
 *             damaged or empty, is left as it is. A kept text that is not JSON of one object, or too
 *             long, or no text, and every damaged object of lib/native-table.js, with sound
 *             settings in it: nothing is put back, and the page starts with its defaults; so it
 *             does with no object. A kept copy of 1.27.0 with Daytime, in a light browser: the first
 *             frame light, and Match phone chosen. Storage that cannot be read, written or reached: the page starts,
 *             and nothing is thrown
 *
 * Each check has its control: a copy of app.js or of index.html with the one thing undone,
 * served in its place, under which the check must fail.
 *
 *   node tools/test/app-bundled.test.js [--root <dir>] [--port <n>] [--only version,note,words,worker,engine,settings] [--nocontrol]
 */
'use strict';
var fs = require('fs'), path = require('path');
var H = require('./stubs/harness.js');
var paths = require('./lib/paths.js');
var seed = require('./lib/seed.js');
var nativeTable = require('./lib/native-table.js').nativeTable;
var tune = require('./lib/tune.js');
var sleep = H.sleep, j = JSON.stringify;

var NOT_STARTED = 'Hourglass could not start. Close it and open it again.';
var UPDATING = 'Hourglass is updating. Open it again with a connection.';          // without a connection
var UPDATING_ONLINE = 'Hourglass is updating. Open it again in a moment.';           // with one
var SILENT = 'Off: quiet when the phone is, and your own music plays on.';
var SCREEN = 'The screen stays on while the sand runs, where the device allows it. The side button may turn it off: the time goes on, and ';
var SCREEN_WEB = 'the bowl rings only when you come back.', SCREEN_APP = 'a notification can tell you when time is up.';
var NATIVE = { contract: 1, platform: 'ios', version: '1.0.0', build: '42', osBuild: '23B85' };
var DAMAGED = { contract: 1, platform: 'ios', version: '1.0.0', build: 42 };         // one field wrong: its build a number
var NEWER = '99.0.0';                // the release the stand-in worker answers with

/* ---- the page's side, before any of its scripts ---------------------------------------------- */
function pageInit(a) {
  if (a.native !== null && a.native !== undefined) window.HourglassNative = a.native;
  if (a.offline) Object.defineProperty(navigator, 'onLine', { configurable: true, get: function () { return false; } });
  // a worker in control that answers the version line's question, and counts what it is asked
  if (a.worker) {
    var W = window.__worker = { asked: 0, change: null, registered: [] };
    var fake = {
      controller: { postMessage: function (m, ports) {
        W.asked++;
        if (m && m.type === 'version' && ports && ports[0]) ports[0].postMessage({ version: 'hourglass-v' + a.worker });
      } },
      addEventListener: function (type, fn) { if (type === 'controllerchange') W.change = fn; },
      removeEventListener: function () {},
      register: function (url) { W.registered.push(String(url)); return Promise.resolve({}); }
    };
    Object.defineProperty(navigator, 'serviceWorker', { configurable: true, get: function () { return fake; } });
  }
  // a phone that has WebGPU to ask (the page asks for the sand engine only where navigator.gpu is)
  if (a.gpu && !('gpu' in navigator)) { try { Object.defineProperty(Navigator.prototype, 'gpu', { configurable: true, value: {} }); } catch (e) {} }
  // a phone that lets a page choose how it sounds in silent mode
  if (a.session) {
    var s = { type: 'auto' };
    Object.defineProperty(navigator, 'audioSession', { configurable: true, value: s });
  }
}
function init(o) {
  return { native: o.native === undefined ? null : o.native, offline: !!o.offline, worker: o.worker || '', session: !!o.session, gpu: !!o.gpu };
}

/* ---- a copy with one thing undone, for a control ---------------------------------------------- */
function fault(file, pairs) {
  return function (env) {
    var src = fs.readFileSync(path.join(env.root, file), 'utf8'), origin = env.url.replace(/\/$/, ''), page = file === 'index.html';
    pairs.forEach(function (p) {
      if (src.split(p[0]).length !== 2) throw new Error('control: "' + p[0].slice(0, 70) + '" is not in ' + file + ' exactly once');
      src = src.replace(p[0], function () { return p[1]; });
    });
    return { url: function (u) { return u.origin === origin && (u.pathname === '/' + file || (page && u.pathname === '/')); },
             handler: function (route) { route.fulfill({ status: 200, contentType: (page ? 'text/html' : 'text/javascript') + '; charset=utf-8', body: src }); } };
  };
}
/**
 * A case: run(env, routes, keys) -> { key: { label, ok, detail } }; with `keys`, only those are
 * made. Run on the tree; then under each control { name, routes, checks }, whose named checks
 * must fail in a run that finishes. --nocontrol leaves the controls out.
 */
async function group(s, env, name, run, controls) {
  var res = await run(env, [], null);
  Object.keys(res).forEach(function (k) { s.check(res[k].label, res[k].ok, res[k].detail); });
  if (env.args.nocontrol) return;
  for (var i = 0; i < controls.length; i++) {
    var c = controls[i], rc = null, err = '';
    try { rc = await run(env, c.routes.map(function (r) { return r(env); }), c.checks); } catch (e) { err = String(e && e.message || e).split('\n')[0]; }
    c.checks.forEach(function (k) {
      var r = rc && rc[k];
      s.check(name.toUpperCase() + ': ... and a copy ' + c.name + ' fails "' + (res[k] ? res[k].label : k).slice(0, 70) + '" (control)', !!r && !r.ok,
              r ? (r.ok ? 'PASSES under the control: ' : 'fails: ') + r.detail.slice(0, 400) : (rc ? 'the control\'s run has no such check' : 'the control\'s run did not finish: ' + err));
    });
  }
}
function res(label, ok, detail) { return { label: label, ok: !!ok, detail: detail === undefined ? '' : String(detail) }; }
function wants(keys, k) { return !keys || keys.indexOf(k) >= 0; }
/** The page's own release (index.html's hourglass-version), as the tree served has it. */
function releaseOf(root) {
  var m = /<meta\s+name=["']hourglass-version["']\s+content=["']([^"']+)["']/i.exec(fs.readFileSync(path.join(root, 'index.html'), 'utf8'));
  return m ? m[1] : 'unknown';
}

/* ---------------------------------------------------------------------------------------------- */
/* VERSION */
/** Tune's version line once it has its answer, and what the stand-in worker was asked. */
async function lineOf(t) {
  var end = Date.now() + 3000, v;
  for (;;) {
    v = await t.eval(function () {
      var l = document.getElementById('version-line'), W = window.__worker;
      return { text: l ? l.textContent : null, state: l ? l.getAttribute('data-state') : null, asked: W ? W.asked : -1, listens: !!(W && W.change),
               about: (document.getElementById('about-open') || { textContent: null }).textContent.replace(/\s+/g, ' ').trim() };
    });
    if (v.state !== 'asking' || Date.now() > end) return v;
    await sleep(60);
  }
}
/** Tune opened and a worker taking over: the two things at which the line asks again. */
async function askAgain(t) {
  await t.eval(function () { document.getElementById('btn-settings').click(); if (window.__worker && window.__worker.change) window.__worker.change(); });
  await sleep(1300);                 // (longer than the second the line waits for an answer)
  return lineOf(t);
}
async function versionCase(env, routes, keys) {
  var out = {}, rel = releaseOf(env.root), t, a, b;
  if (wants(keys, 'bundled')) {
    t = await env.open({ init: pageInit, initArg: init({ native: NATIVE, worker: NEWER }), routes: routes });
    try {
      a = await lineOf(t); b = await askAgain(t);
      out.bundled = res('VERSION: with the native mode object the line reads "Version ' + rel + ' · build 42", the release and the app\'s build and nothing more, and the worker in control is never asked: not at the launch, not when Tune is opened, not when a worker takes over',
        a.text === 'Version ' + rel + ' · build 42' && a.state === 'bundled' && a.asked === 0 && b.text === a.text && b.state === 'bundled' && b.asked === 0 && t.errors.length === 0,
        j(a) + ' then ' + j(b) + (t.errors.length ? '; ' + t.errors.slice(0, 2).join(' | ') : ''));
    } finally { await t.close(); }
  }
  if (wants(keys, 'button')) {
    t = await env.open({ init: pageInit, initArg: init({ native: NATIVE, worker: NEWER }), routes: routes });
    try {
      a = await lineOf(t);
      var el = await t.eval(function () {
        var l = document.getElementById('version-line');
        return { tag: l.tagName, label: l.getAttribute('aria-label'), popup: l.getAttribute('aria-haspopup') };
      });
      await tune.tap(t, '#version-line');
      await sleep(900);
      var opened = await t.eval(function () {
        var e = document.getElementById('sheet-engine'), tn = document.getElementById('sheet-settings'), h = document.getElementById('engine-title'), now = e ? e.querySelector('.engine-now') : null;
        return { open: !!e && !e.hidden && e.classList.contains('open'), tune: !tn.hidden && tn.classList.contains('open'), title: h ? h.textContent : null, now: now ? now.textContent : null };
      });
      if (opened.open) { await t.page.tap('#sheet-engine .sheet-close'); await sleep(1000); }
      b = await lineOf(t);
      var closed = await t.eval(function () {
        var e = document.getElementById('sheet-engine'), tn = document.getElementById('sheet-settings'), f = document.activeElement;
        return { open: !!e && !e.hidden && e.classList.contains('open'), about: window.__tune.aboutIsOpen(), tune: !tn.hidden && tn.classList.contains('open'), focus: f ? f.id : null };
      });
      out.button = res('VERSION: ... and the line is still the button that opens the sand engine\'s view: named "Version ' + rel + ' · build 42. Sand engine" for a screen reader; a tap opens the sheet "Sand engine" in the About sheet\'s place, which says which sand runs; its close button gives About back, the focus on the line and its words as they were; and the worker is asked at none of it',
        a.text === 'Version ' + rel + ' · build 42' && el.tag === 'BUTTON' && el.label === a.text + '. Sand engine' && el.popup === 'dialog' &&
        opened.open && !opened.tune && opened.title === 'Sand engine' && /sand is running/.test(opened.now || '') &&
        !closed.open && closed.about && !closed.tune && closed.focus === 'version-line' && b.text === a.text && b.state === 'bundled' && b.asked === 0 && t.errors.length === 0,
        j(el) + ' opened: ' + j(opened) + ' closed: ' + j(closed) + ' then ' + j(b) + (t.errors.length ? '; ' + t.errors.slice(0, 2).join(' | ') : ''));
    } finally { await t.close(); }
  }
  if (wants(keys, 'web') || wants(keys, 'link') || wants(keys, 'asks')) {
    t = await env.open({ init: pageInit, initArg: init({ worker: NEWER }), routes: routes });
    var u = await env.open({ init: pageInit, initArg: init({ worker: rel }), routes: routes });
    var w = await env.open({ init: pageInit, initArg: init({}), routes: routes });
    try {
      a = await lineOf(t); b = await askAgain(t);
      var same = await lineOf(u), none = await lineOf(w);
      out.web = res('VERSION: without it the line is as ever: the worker is asked, at the launch and again when Tune is opened ("· update ' + NEWER + ' ready: close and reopen"; "Version ' + rel + '" alone when it answers the same release), and with no worker "· offline copy not installed yet"',
        a.text === 'Version ' + rel + ' · update ' + NEWER + ' ready: close and reopen' && a.state === 'update' && a.asked >= 1 && a.listens && b.asked > a.asked && b.text === a.text &&
        same.text === 'Version ' + rel && same.state === 'same' && none.text === 'Version ' + rel + ' · offline copy not installed yet' && none.state === 'none' &&
        t.errors.length + u.errors.length + w.errors.length === 0,
        j(a) + ' then ' + j(b) + '; the same release: ' + j(same) + '; no worker: ' + j(none) + ' ' + t.errors.concat(u.errors, w.errors).slice(0, 2).join(' | '));
      // the way to the About sheet says it too, so that nobody has to open the sheet to learn of it
      out.link = res('VERSION: ... and the link at the foot of the Settings tab reads "About · update ' + NEWER + ' ready" where a newer release is installed, and "About" where the same one is, or none',
        b.about === 'About · update ' + NEWER + ' ready' && same.about === 'About' && none.about === 'About', j([b.about, same.about, none.about]));
      // asked again too as the sand's name is tapped, and as the About sheet is opened
      var asks = [];
      for (var id of ['btn-theme', 'about-open']) {
        var was = (await lineOf(t)).asked;
        await t.eval(function (q) { document.getElementById(q).click(); }, id);
        await sleep(1300);
        asks.push([id, was, (await lineOf(t)).asked]);
      }
      out.asks = res('VERSION: ... and the worker is asked again when the sand\'s name is tapped and when the About sheet is opened', asks.every(function (x) { return x[2] > x[1]; }), j(asks));
    } finally { await t.close(); await u.close(); await w.close(); }
  }
  if (wants(keys, 'damaged')) {
    t = await env.open({ init: pageInit, initArg: init({ native: DAMAGED, worker: NEWER }), routes: routes });
    try {
      a = await lineOf(t);
      out.damaged = res('VERSION: a native mode object with one field wrong (its build a number) is none: the line asks the worker and says what it answers, as in a browser',
        a.text === 'Version ' + rel + ' · update ' + NEWER + ' ready: close and reopen' && a.state === 'update' && a.asked >= 1 && t.errors.length === 0, j(a) + ' ' + t.errors.slice(0, 2).join(' | '));
    } finally { await t.close(); }
  }
  return out;
}

/* ---------------------------------------------------------------------------------------------- */
/* NOTE */
/**
 * A page that may not start, opened without the harness's wait for the app: `withheld` (paths
 * of the tree) answered 404. What it says over itself (#updating) once its load event has come,
 * whether the app was built, and what threw.
 */
async function bare(env, o, withheld, routes) {
  var origin = env.url.replace(/\/$/, ''), gone = withheld.map(function (f) { return '/' + f; });
  var context = await env.browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  try {
    await context.addInitScript(seed.seedOnce, seed.storageFor({}));
    await context.addInitScript(pageInit, init(o));
    for (var i = 0; i < routes.length; i++) await context.route(routes[i].url, routes[i].handler);
    await context.route(function (u) { return u.origin === origin && gone.indexOf(u.pathname) >= 0; }, function (route) {
      route.fulfill({ status: 404, contentType: 'text/plain; charset=utf-8', body: 'Not found' });
    });
    var page = await context.newPage(), threw = [];
    page.on('pageerror', function (e) { threw.push(String(e && e.message).split('\n')[0]); });
    await page.goto(env.url, { waitUntil: 'load', timeout: 20000 });
    try { await page.waitForFunction(function () { return !!document.getElementById('updating'); }, null, { timeout: 4000, polling: 50 }); } catch (e) { /* (it says nothing: read below) */ }
    await sleep(150);
    var r = await page.evaluate(function () {
      var all = document.querySelectorAll('#updating'), u = all[0];
      return { note: u ? u.textContent : null, notes: all.length, alert: !!u && u.getAttribute('role') === 'alert', built: !!(window.Hourglass && window.Hourglass.sim), handle: !!window.Hourglass };
    });
    r.threw = threw;
    return r;
  } finally { await context.close(); }
}
/** One page for each of `list` ([what is withheld, options]), side by side. */
function bares(env, list, routes) {
  return Promise.all(list.map(function (x) { return bare(env, x[1], x[0], routes); }));
}
function said(r, words, built) { return r.note === words && r.notes === 1 && r.alert && r.built === !!built && r.threw.length === 0; }
function tell(list) { return list.map(function (r) { return j(r.note) + (r.built ? ' (the app built)' : '') + (r.threw.length ? ' threw: ' + r.threw[0] : ''); }).join(' / '); }
async function noteCase(env, routes, keys) {
  var out = {}, script = [paths.script('audio.js', env.root)], app = ['app.js'], css = ['styles.css'], r;
  var on = { native: NATIVE }, off = { native: NATIVE, offline: true };
  if (wants(keys, 'script')) {
    r = await bares(env, [[script, on], [script, off]], routes);
    out.script = res('NOTE: with the native mode object and a script withheld (' + script[0] + '), the page says "' + NOT_STARTED + '", with a connection and without one, builds nothing and throws nothing',
      said(r[0], NOT_STARTED) && said(r[1], NOT_STARTED) && !r[0].handle, tell(r));
  }
  if (wants(keys, 'app')) {
    r = await bares(env, [[app, on], [app, off]], routes);
    out.app = res('NOTE: ... and with app.js itself withheld it says the same, by index.html\'s last lines',
      said(r[0], NOT_STARTED) && said(r[1], NOT_STARTED) && !r[0].handle, tell(r));
  }
  if (wants(keys, 'css')) {
    r = await bares(env, [[css, on]], routes);
    out.css = res('NOTE: ... and with the style sheet withheld, over the app that runs unstyled', said(r[0], NOT_STARTED, true), tell(r));
  }
  if (wants(keys, 'web') || wants(keys, 'link') || wants(keys, 'asks')) {
    r = await bares(env, [[script, {}], [app, {}], [css, {}], [script, { offline: true }], [app, { offline: true }]], routes);
    out.web = res('NOTE: without it the page says that it is updating, as ever: "' + UPDATING_ONLINE + '" with a connection (a script, app.js or the style sheet withheld), "' + UPDATING + '" without one',
      said(r[0], UPDATING_ONLINE) && said(r[1], UPDATING_ONLINE) && said(r[2], UPDATING_ONLINE, true) && said(r[3], UPDATING) && said(r[4], UPDATING), tell(r));
  }
  if (wants(keys, 'damaged')) {
    r = await bares(env, [[script, { native: DAMAGED }], [app, { native: DAMAGED }]], routes);
    out.damaged = res('NOTE: a native mode object with one field wrong (its build a number) is none: the update\'s words, from app.js and from index.html\'s last lines alike',
      said(r[0], UPDATING_ONLINE) && said(r[1], UPDATING_ONLINE), tell(r));
  }
  return out;
}

/* ---------------------------------------------------------------------------------------------- */
/* WORDS */
/** The row's note, the paragraph of "How it works" on the screen, and every word the page holds: its text, shown or hidden, and what its controls are called. */
function wordsOf(t) {
  return t.eval(function () {
    var text = [], all = document.body.querySelectorAll('*'), i, k, el, v;
    for (i = 0; i < all.length; i++) {
      el = all[i];
      if (/^(SCRIPT|STYLE|NOSCRIPT)$/.test(el.tagName)) continue;
      for (k = 0; k < el.childNodes.length; k++) if (el.childNodes[k].nodeType === 3 && el.childNodes[k].nodeValue.trim()) text.push(el.childNodes[k].nodeValue.trim());
      ['aria-label', 'title', 'alt', 'placeholder'].forEach(function (n) { v = el.getAttribute(n); if (v) text.push(v); });
    }
    var bad = text.filter(function (s) { return /browser|ringer/i.test(s); });
    return { screen: document.querySelector('#sheet-how [data-how="screen"]').textContent.replace(/\s+/g, ' ').trim(), silent: document.getElementById('silent-note').textContent, silentRow: !document.getElementById('silent-row').hidden, session: !!navigator.audioSession, n: text.length, bad: bad.slice(0, 6), native: !!window.Hourglass.native,
             engine: document.querySelectorAll('#sheet-engine [data-block]').length, how: document.querySelectorAll('#sheet-how [data-how]').length };
  });
}
/**
 * What the page can come to say and does not hold yet, from the app.js it was served: the sand
 * engine's view's two sentences for each state of Real sand and each state's name, the reasons
 * given with a state, and the first launch's tips, a finger's and a mouse's. How many of each
 * were read, and those that speak of a browser or a ringer.
 */
function tablesOf(t) {
  return t.eval(function () {
    return fetch('./app.js').then(function (r) { return r.text(); }).then(function (src) {
      function strings(re) {
        var m = re.exec(src), out = [], q = /'((?:[^'\\]|\\.)*)'/g, s;
        if (m) while ((s = q.exec(m[0]))) out.push(s[1]);
        return out;
      }
      var says = strings(/\n  var ENGINE_SAYS = \{[\s\S]*?\n  \};/).concat(strings(/\n  var ENGINE_SAYS_APP = \{[\s\S]*?\n  \};/));
      var names = strings(/\n  var ENGINE_STATE = \{[\s\S]*?\};/).concat(strings(/\n  var ENGINE_STATE_APP = \{[\s\S]*?\};/));
      var why = strings(/\n  var REAL_WHY = \{[\s\S]*?\n  \};/).concat(strings(/\n  var REAL_NO_MORE = [^\n]*/)), tips = strings(/\n  var TIPS = [\s\S]*?\n  \];/);
      var bad = says.concat(names, why, tips).filter(function (s) { return /browser|ringer/i.test(s); });
      return { says: says.length, names: names.length, why: why.length, tips: tips.length, bad: bad.slice(0, 6) };
    });
  });
}
/** #silent-note as index.html itself has it, before any script has touched it. */
function markupNote(t) {
  return t.eval(function () {
    return fetch('./index.html').then(function (r) { return r.text(); }).then(function (html) {
      var n = new DOMParser().parseFromString(html, 'text/html').getElementById('silent-note');
      return n ? n.textContent : null;
    });
  });
}
async function wordsCase(env, routes, keys) {
  var out = {}, t, u, a, b;
  if (wants(keys, 'rows') || wants(keys, 'markup')) {
    // in a browser: a phone that offers no choice of the sound, and one that does
    t = await env.open({ init: pageInit, initArg: init({}), routes: routes });
    u = await env.open({ init: pageInit, initArg: init({ session: true }), routes: routes });
    try {
      await sleep(300);
      a = await wordsOf(t); b = await wordsOf(u);
      var own = await markupNote(u);
      out.rows = res('WORDS: Play in silent mode has no row where there is no choice, and says "' + SILENT + '" where there is',
        !a.session && !a.silentRow && b.session && b.silentRow && b.silent === SILENT && t.errors.length + u.errors.length === 0,
        j({ row: a.silentRow, session: a.session }) + ' / with a choice: ' + j({ row: b.silentRow, silent: b.silent }) + ' ' + t.errors.concat(u.errors).slice(0, 2).join(' | '));
      out.markup = res('WORDS: ... the words of the page\'s own markup, which shows them before any script runs', own === SILENT && b.silent === own, 'index.html: ' + j(own) + '; the page: ' + j(b.silent));
    } finally { await t.close(); await u.close(); }
  }
  if (wants(keys, 'bundled')) {
    // in the store app: the same two phones
    t = await env.open({ init: pageInit, initArg: init({ native: NATIVE }), routes: routes });
    u = await env.open({ init: pageInit, initArg: init({ native: NATIVE, session: true }), routes: routes });
    try {
      await sleep(300);
      // (the sand engine's view is made when it first opens: the version line opens it, so that its words are in the page)
      await tune.tap(t, '#version-line'); await tune.tap(u, '#version-line');
      await sleep(900);
      a = await wordsOf(t); b = await wordsOf(u);
      out.bundled = res('WORDS: with the native mode object the rows say the same, and nothing the page holds (its text, shown or hidden, and what its controls are called), the sand engine\'s view opened and "How it works" among it, speaks of a browser or of a ringer',
        a.native && b.native && !a.silentRow && b.silentRow && b.silent === SILENT &&
        a.n > 150 && a.engine >= 5 && b.engine >= 5 && a.how >= 10 && a.bad.length === 0 && b.bad.length === 0 && t.errors.length + u.errors.length === 0,
        a.n + ' pieces of text read, the sand engine\'s ' + a.engine + ' boxes and the ' + a.how + ' paragraphs of "How it works" among them; ' +
        (a.bad.concat(b.bad).length ? 'found: ' + j(a.bad.concat(b.bad)) : 'none speaks of either') + ' ' + t.errors.concat(u.errors).slice(0, 2).join(' | '));
    } finally { await t.close(); await u.close(); }
  }
  if (wants(keys, 'screen')) {
    t = await env.open({ init: pageInit, initArg: init({}), routes: routes });
    u = await env.open({ init: pageInit, initArg: init({ native: NATIVE }), routes: routes });
    try {
      await sleep(300);
      a = await wordsOf(t); b = await wordsOf(u);
      out.screen = res('WORDS: "How it works" says that the screen stays on, and what the side button does: in a browser "' + SCREEN_WEB + '", with the native mode object "' + SCREEN_APP + '"',
        a.screen === SCREEN + SCREEN_WEB && b.screen === SCREEN + SCREEN_APP && t.errors.length + u.errors.length === 0, j(a.screen) + ' / ' + j(b.screen) + ' ' + t.errors.concat(u.errors).slice(0, 2).join(' | '));
    } finally { await t.close(); await u.close(); }
  }
  if (wants(keys, 'says')) {
    t = await env.open({ init: pageInit, initArg: init({ native: NATIVE }), routes: routes });
    try {
      a = await tablesOf(t);
      out.says = res('WORDS: ... nor does anything the page can come to say and does not hold yet, as the app.js it was served has it: the sand engine\'s view for each state of Real sand (two sentences and a name each, and the store app\'s own for engine files that do not match), the reasons given with a state, and the first launch\'s tips, a finger\'s and a mouse\'s',
        a.says >= 20 && a.names >= 10 && a.why >= 11 && a.tips >= 8 && a.bad.length === 0 && t.errors.length === 0,
        a.says + ' sentences, ' + a.names + ' names, ' + a.why + ' reasons and ' + a.tips + ' pieces of the tips read; ' + (a.bad.length ? 'found: ' + j(a.bad) : 'none speaks of either') + ' ' + t.errors.slice(0, 2).join(' | '));
    } finally { await t.close(); }
  }
  return out;
}

/* ---------------------------------------------------------------------------------------------- */
/* WORKER */
/** What the page has registered with the stand-in for navigator.serviceWorker, a while after its load event. */
async function registeredBy(env, native, routes) {
  var t = await env.open({ init: pageInit, initArg: init({ native: native, worker: NEWER }), routes: routes });
  try {
    await sleep(600);
    var r = await t.eval(function () { return { urls: window.__worker.registered.slice(), loaded: document.readyState, scheme: location.protocol }; });
    r.errors = t.errors.slice(0, 2);
    return r;
  } finally { await t.close(); }
}
async function workerCase(env, routes, keys) {
  var out = {}, a, b;
  if (wants(keys, 'bundled')) {
    a = await registeredBy(env, NATIVE, routes);
    out.bundled = res('WORKER: with the native mode object the page registers no service worker, though it is served over http',
      a.loaded === 'complete' && a.scheme === 'http:' && a.urls.length === 0 && a.errors.length === 0, j(a));
  }
  if (wants(keys, 'web') || wants(keys, 'link') || wants(keys, 'asks')) {
    a = await registeredBy(env, null, routes); b = await registeredBy(env, DAMAGED, routes);
    out.web = res('WORKER: without it, and with an object that has one field wrong, the page registers ./sw.js once it has loaded, as ever',
      j(a.urls) === '["./sw.js"]' && j(b.urls) === '["./sw.js"]' && a.errors.length + b.errors.length === 0, j(a) + ' / ' + j(b));
  }
  return out;
}

/* ---------------------------------------------------------------------------------------------- */
/* ENGINE */
var KEY = 'hourglass.settings.v1';
/** The build of the sand engine app.js was written for (a save that names another has its failed starts forgotten). */
function engineBuild(root) { return /\n  var REALSAND_BUILD = '([^']+)'/.exec(fs.readFileSync(path.join(root, 'app.js'), 'utf8'))[1]; }
/** The sand engine's module of another build than the page's: a mix of old and new files. */
function mixedEngine(env) {
  var origin = env.url.replace(/\/$/, '');
  return { url: function (u) { return u.origin === origin && u.pathname === '/realsand/boot.mjs'; },
           handler: function (route) { route.fulfill({ status: 200, contentType: 'text/javascript; charset=utf-8', body: 'window.Hourglass.attachRealSand(function () {}, "another-build");' }); } };
}
/** The sand engine's view opened by the version line: what it says, all its text, the note above "Copy the report", and the report. */
async function engineRead(t) {
  await tune.tap(t, '#version-line');
  await sleep(900);
  return t.eval(function () {
    var e = document.getElementById('sheet-engine'), w = function (q) { var x = e.querySelector(q); return x ? x.textContent : null; }, state = null;
    Array.prototype.forEach.call(e.querySelectorAll('.engine-facts > div'), function (d) { if (d.querySelector('dt').textContent === 'State') state = d.querySelector('dd').textContent; });
    var r = JSON.parse(window.Hourglass.realSandReport());
    return { open: !e.hidden && e.classList.contains('open'), now: w('.engine-now'), next: w('.engine-next'), name: state, note: w('[data-block="report"] .engine-note'),
             text: e.textContent, report: { state: r.state, release: r.release, native: r.native, ua: r.ua === navigator.userAgent } };
  });
}
async function mixedPage(env, native, routes) {
  var st = {}; st[KEY] = { realSand: true };
  var t = await env.open({ init: pageInit, initArg: init({ native: native, gpu: true }), storage: st, routes: [mixedEngine(env)].concat(routes) });
  try {
    try { await t.page.waitForFunction(function () { return JSON.parse(window.Hourglass.realSandReport()).state === 'updating'; }, null, { timeout: 8000, polling: 50 }); } catch (e) { /* (read below) */ }
    var r = await engineRead(t);
    r.errors = t.errors.slice(0, 2);
    return r;
  } finally { await t.close(); }
}
/** The store app's view after three failed starts, with no connection, and a shell that refuses the reload: what the first tap on "Try again" does, 5 s later, and what a second does. */
async function refusedCase(env, routes) {
  var origin = env.url.replace(/\/$/, ''), asked = 0, st = {}, o = {};
  st[KEY] = { realSand: true, realSandFails: 3, realSandWhy: 'its self-test failed', realSandBuild: engineBuild(env.root) };
  var gate = { url: function (u) { return u.origin === origin && u.pathname === '/'; },
               handler: function (route) { asked++; if (asked === 1) route.continue(); else route.abort('aborted'); } };   // (cancelled, as a shell's navigation policy does it: the page stays)
  var t = await env.open({ init: pageInit, initArg: init({ native: NATIVE, offline: true, gpu: true }), storage: st, routes: [gate].concat(routes) });
  function now() {
    return t.eval(function () {
      return { faded: document.getElementById('app').classList.contains('regrain'), mark: sessionStorage.getItem('hourglass.openNow'), toast: document.getElementById('toast').textContent,
               fails: JSON.parse(localStorage.getItem('hourglass.settings.v1')).realSandFails };
    });
  }
  try {
    o.view = await engineRead(t);
    await t.page.tap('#engine-again');
    await sleep(900);
    o.tapped = await now(); o.tapped.asked = asked - 1;
    await sleep(5200);
    o.later = await now();
    await t.page.tap('#engine-again');
    await sleep(900);
    o.again = await now(); o.again.asked = asked - 1;
    o.errors = t.errors.filter(function (e) { return /^pageerror/.test(e); });
  } finally { await t.close(); }
  return o;
}
async function engineCase(env, routes, keys) {
  var out = {}, rel = releaseOf(env.root), a = null, b = null, o, parts = /version.*time.*user agent.*glass.*sound.*log/;
  if (wants(keys, 'updating') || wants(keys, 'report')) a = await mixedPage(env, NATIVE, routes);
  if (wants(keys, 'web') || wants(keys, 'report')) b = await mixedPage(env, null, routes);
  function brief(r) { return j([r.open, r.report.state, r.name, r.now, r.next]) + ' ' + r.errors.join(' | '); }
  if (wants(keys, 'updating')) out.updating = res('ENGINE: with the native mode object, engine files that do not match the page: the sand engine\'s view says that Real sand cannot start in this version of the app ("Cannot start"), nothing of an update or of opening the app again, and nothing in the view speaks of a page',
    a.open && a.report.state === 'updating' && a.name === 'Cannot start' && a.now === 'The classic sand is running.' &&
    a.next === 'Real sand cannot start in this version of the app: the sand engine\'s files do not match each other.' && !/update|open it again|\bpages?\b|browser/i.test(a.text) && a.errors.length === 0, brief(a));
  if (wants(keys, 'web')) out.web = res('ENGINE: ... without it, that an update is on its way ("Updating"), and to close the app and open it again; nothing in the view speaks of a page there either',
    b.open && b.report.state === 'updating' && b.name === 'Updating' && /^An update is on its way: .* Close the app and open it again\.$/.test(b.next || '') && !/\bpages?\b/i.test(b.text) && b.errors.length === 0, brief(b));
  if (wants(keys, 'report')) out.report = res('ENGINE: the report holds the app\'s release ("' + rel + '"), and with the native mode object the shell\'s version and build, null without it; the note above "Copy the report" names the app\'s version, the time, the user agent, the glass, the sound and the log',
    a.report.release === rel && b.report.release === rel && j(a.report.native) === '{"version":"1.0.0","build":"42"}' && b.report.native === null && a.report.ua && parts.test(a.note || '') && b.note === a.note,
    j(a.report) + ' / ' + j(b.report) + '; ' + a.note);
  if (wants(keys, 'offline') || wants(keys, 'refused')) {
    o = await refusedCase(env, routes);
    out.offline = res('ENGINE: with the native mode object and no connection "Try again" loads the page again all the same (the bundle answers), and the failed starts are forgotten',
      o.view.open && o.view.report.state === 'gaveup' && o.tapped.asked === 1 && o.tapped.faded && o.tapped.fails === 0 && o.errors.length === 0, j([o.view.report.state, o.tapped]) + ' ' + o.errors.join(' | '));
    out.refused = res('ENGINE: ... and a shell that refuses the reload does not leave the glass faded: 5 s on it shows again, a note says "Close the app and open it again for this to take effect", the mark for the new launch is gone, and the button answers a second tap',
      o.tapped.faded && o.tapped.mark === 'engine' && !o.later.faded && o.later.mark === null && o.later.toast === 'Close the app and open it again for this to take effect' && o.again.asked === 2 && o.again.faded,
      j(o.tapped) + ' then ' + j(o.later) + ' then ' + j(o.again));
  }
  return out;
}

/* ---------------------------------------------------------------------------------------------- */
/* SETTINGS: what the shell kept, put back where the page has no settings of its own */
// (Real sand off, as in every page of the harness; the look and two more changed)
var KEPT = '{"v":3,"realSand":false,"hintTips":true,"background":"light","volume":0.3,"endsAt":true}';
/** The page as it stands before any script file has run (deferred scripts run just after readyState is "interactive"), and at its first frame. */
function earlyInit(a) {
  function now() {
    var root = document.documentElement, saved;
    try { saved = localStorage.getItem(a.key); } catch (e) { saved = 'cannot be read'; }
    return { saved: saved, look: root.getAttribute('data-look'), ground: getComputedStyle(root).backgroundColor, theme: document.querySelector('meta[name="theme-color"]').content, ran: 'HourglassPhysics' in window };
  }
  document.addEventListener('readystatechange', function () { if (document.readyState === 'interactive') window.__early = now(); });
  requestAnimationFrame(function () { window.__frame = { look: document.documentElement.getAttribute('data-look'), ground: getComputedStyle(document.documentElement).backgroundColor }; });
  if (a.native) window.HourglassNative = a.native;
  if (a.storage === 'unreachable') Object.defineProperty(window, 'localStorage', { configurable: true, get: function () { throw new Error('no storage'); } });
  else if (a.storage) {
    var P = Storage.prototype, name = a.storage === 'unread' ? 'getItem' : 'setItem', was = P[name];
    P[name] = function (k) { if (k === a.key) throw new Error('refused'); return was.apply(this, arguments); };
  }
}
function withSettings(text) { return Object.assign({}, NATIVE, { settings: text }); }
/** A page opened with `raw` saved (null: nothing) and the native mode object `native`: before the app, at the first frame, and once it runs. */
async function restored(env, routes, native, raw, storage) {
  var st = {};
  if (raw !== null) st[KEY] = raw;
  var t = await env.open({ rawStorage: st, init: earlyInit, initArg: { key: KEY, native: native, storage: storage || '' }, routes: routes });
  try {
    await sleep(400);
    var r = await t.eval(function () {
      return { early: window.__early, frame: window.__frame, choice: (document.querySelector('#looks [aria-checked="true"]') || { dataset: {} }).dataset.look, look: document.documentElement.getAttribute('data-look'), volume: document.getElementById('volume').value, ends: document.getElementById('opt-ends').checked };
    });
    r.errors = t.errors.filter(function (e) { return /^pageerror/.test(e); });
    return r;
  } finally { await t.close(); }
}
var LIGHT_EDGE = 'rgb(236, 233, 226)', DARK_EDGE = 'rgb(9, 10, 12)';
function defaults(r, saved) {
  return r.early.saved === saved && !r.early.ran && r.early.look === null && r.early.ground === DARK_EDGE && r.frame.look === null && r.look !== 'light' && r.volume === '80' && r.ends === false && r.errors.length === 0;
}
/** Each damaged object of the table, with sound settings where it has none of its own: the names of those of which anything was put back. No script file is loaded: index.html's own lines alone. */
async function tableRows(env, routes) {
  var context = await env.browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }), bad = [], n = nativeTable().refused.length;
  try {
    // (the table is made in the page: NaN and Infinity do not cross to it)
    await context.addInitScript({ content: '(function () { var c = (' + String(nativeTable) + ')().refused[+/row=(\\d+)/.exec(location.search)[1]], o = c[1];' +
      ' localStorage.clear(); window.__row = c[0];' +
      ' if (o && typeof o === "object" && (o.settings === undefined || o.settings === null)) o.settings = ' + j(KEPT) + ';' +
      ' window.HourglassNative = o; })();' });
    for (var i = 0; i < routes.length; i++) await context.route(routes[i].url, routes[i].handler);
    await context.route(/\.js$/, function (route) { route.abort(); });
    var page = await context.newPage();
    for (var k = 0; k < n; k++) {
      await page.goto(env.url + '?row=' + k, { waitUntil: 'domcontentloaded' });
      var r = await page.evaluate(function (key) { return { row: window.__row, saved: localStorage.getItem(key), look: document.documentElement.getAttribute('data-look') }; }, KEY);
      if (r.saved !== null || r.look !== null) bad.push(r.row + ': ' + String(r.saved).slice(0, 40));
    }
  } finally { await context.close(); }
  return { n: n, bad: bad };
}
async function settingsCase(env, routes, keys) {
  var out = {}, r, i, bad, list;
  if (wants(keys, 'kept')) {
    r = await restored(env, routes, withSettings(KEPT), null);
    out.kept = res('SETTINGS: nothing saved and the shell kept some (the light look, the volume at 30, "Show when it ends" on): before any script file has run they are where the page\'s own would be, letter for letter, and the page is light, its first frame too; and the app comes up with those settings',
      r.early.saved === KEPT && !r.early.ran && r.early.look === 'light' && r.early.ground === LIGHT_EDGE && r.early.theme === '#f3f0ea' && r.frame.look === 'light' && r.frame.ground === LIGHT_EDGE &&
      r.look === 'light' && r.volume === '30' && r.ends === true && r.errors.length === 0, j(r));
  }
  if (wants(keys, 'daytime')) {
    // (what the shell kept of 1.27.0, with a background that is gone; the harness's browser is a light one)
    r = await restored(env, routes, withSettings(KEPT.replace('"light"', '"hours"')), null);
    var chose = r.choice;
    out.daytime = res('SETTINGS: a kept copy of 1.27.0 with Daytime, in a light browser: the page is light before any script file has run and at its first frame, and the app comes up light with Match phone chosen',
      !r.early.ran && r.early.look === 'light' && r.early.ground === LIGHT_EDGE && r.frame.look === 'light' && r.frame.ground === LIGHT_EDGE && r.look === 'light' && chose === 'system' && r.volume === '30' && r.errors.length === 0, j(r));
  }
  if (wants(keys, 'own')) {
    list = [['sound', '{"v":3,"realSand":false,"background":"dark"}'], ['not JSON', '{"background":'], ['empty', '']]; bad = [];
    for (i = 0; i < list.length; i++) {
      r = await restored(env, routes, withSettings(KEPT), list[i][1]);
      if (!defaults(r, list[i][1])) bad.push(list[i][0] + ' ' + j(r));
    }
    out.own = res('SETTINGS: with a save of the page\'s own, a sound one, one that is not JSON and an empty one, what the shell kept is ignored: the save is as it was when the app starts, and the app has nothing of the shell\'s', bad.length === 0, bad.join(' | ') || 'all three');
  }
  if (wants(keys, 'damaged')) {
    list = [['not JSON', '{"background":"light"'], ['an array', '[{"background":"light"}]'], ['null', null], ['the text null', 'null'], ['too long', '{"background":"light","a":"' + new Array(100000).join('x') + '"}'], ['a number', 5]]; bad = [];
    for (i = 0; i < list.length; i++) {
      r = await restored(env, routes, withSettings(list[i][1]), null);
      if (!defaults(r, null)) bad.push(list[i][0] + ' ' + j(r).slice(0, 300));
    }
    out.damaged = res('SETTINGS: kept settings that are not JSON, an array, null, the text "null", over 100,000 characters or a number: nothing is put back, and the page starts with its defaults, dark', bad.length === 0, bad.join(' | ') || 'all six');
  }
  if (wants(keys, 'table')) {
    r = await tableRows(env, routes);
    var d = await restored(env, routes, Object.assign({}, DAMAGED, { settings: KEPT }), null);
    out.table = res('SETTINGS: each of the ' + r.n + ' damaged native mode objects of the table, with sound settings in it, puts nothing back; and the app started with one of them (its build a number) has its defaults',
      r.n > 40 && r.bad.length === 0 && defaults(d, null), r.bad.slice(0, 4).join(' | ') + ' ' + j(d));
  }
  if (wants(keys, 'web') || wants(keys, 'link') || wants(keys, 'asks')) {
    r = await restored(env, routes, null, null);
    var none = await restored(env, routes, NATIVE, null);
    out.web = res('SETTINGS: with no native mode object, and with one that holds no settings, nothing is put into the page\'s storage, and it starts with its defaults', defaults(r, null) && defaults(none, null), j(r) + ' / ' + j(none));
  }
  if (wants(keys, 'storage')) {
    list = ['unread', 'unwritten', 'unreachable']; bad = [];
    for (i = 0; i < list.length; i++) {
      r = await restored(env, routes, withSettings(KEPT), null, list[i]);
      if (!defaults(r, list[i] === 'unwritten' ? null : 'cannot be read')) bad.push(list[i] + ' ' + j(r));
    }
    out.storage = res('SETTINGS: storage that cannot be read, cannot be written or cannot be reached: nothing is put back, nothing is thrown, and the page starts with its defaults', bad.length === 0, bad.join(' | ') || 'all three');
  }
  return out;
}

/* ---- the controls ----------------------------------------------------------------------------- */
var ASKS = 'bundled() ? NOT_STARTED :';
// (the two tests of the object, each without its look at the build: the object with a number there is then taken)
var LOOSE_APP = ['      if (typeof out.build !== \'string\' || !/^\\d{1,9}(\\.\\d{1,9}){0,2}$/.test(out.build)) return null;\n', ''];
var LOOSE_PAGE = ['          typeof o.build === \'string\' && /^\\d{1,9}(\\.\\d{1,9}){0,2}$/.test(o.build) &&\n', ''];
// (the line of index.html that puts the kept settings back)
var PUT_BACK = 'if (kept !== null && localStorage.getItem(KEY) === null) localStorage.setItem(KEY, kept);';
var CONTROLS = {
  version: [
    { name: 'of app.js whose version line asks the worker in the store app too', checks: ['bundled'], routes: [fault('app.js', [
      ['      if (bundled()) { line.textContent = \'Version \' + mine + \' · build \' + nativeMode().build; line.setAttribute(\'data-state\', \'bundled\'); return; }\n', '']])] },
    { name: 'of app.js that writes the store app\'s line and asks the worker all the same', checks: ['bundled'], routes: [fault('app.js', [
      ['      if (bundled()) { line.textContent', '      if (bundled()) { if (sw && sw.controller) sw.controller.postMessage({ type: \'version\' }); line.textContent']])] },
    { name: 'of app.js whose test of the native mode object leaves its build out', checks: ['damaged'], routes: [fault('app.js', [LOOSE_APP])] },
    { name: 'of app.js whose link to the About sheet says nothing of an update', checks: ['link'], routes: [fault('app.js', [
      ["      if (word) word.textContent = state === 'update' ? 'About · update ' + theirs + ' ready' : 'About';\n", '']])] },
    { name: 'of app.js that asks the worker again only at the Tune button', checks: ['asks'], routes: [fault('app.js', [
      ['[btnSettings, btnTheme, aboutOpen].forEach(', '[btnSettings].forEach(']])] },
    { name: 'of app.js that leaves the version line the plain line it was', checks: ['button'], routes: [fault('app.js', [
      ['    if (!sheetEngine || !engineBody) return patEl(\'p\', \'colophon version\');', '    if (app) return patEl(\'p\', \'colophon version\');']])] }
  ],
  note: [
    { name: 'of app.js whose note does not ask whether the page is bundled', checks: ['script'], routes: [fault('app.js', [[ASKS, '']])] },
    { name: 'of index.html whose last lines do not ask whether the page is bundled', checks: ['app', 'css'], routes: [fault('index.html', [[ASKS, '']])] },
    { name: 'of app.js and of index.html whose tests of the native mode object leave its build out', checks: ['damaged'], routes: [fault('app.js', [LOOSE_APP]), fault('index.html', [LOOSE_PAGE])] },
    { name: 'of app.js and of index.html that say the store app\'s words in a browser too', checks: ['web'], routes: [
      fault('app.js', [[ASKS, 'true ? NOT_STARTED :']]), fault('index.html', [[ASKS, 'true ? NOT_STARTED :']])] }
  ],
  words: [
    { name: 'of app.js that leaves the row where there is no choice', checks: ['rows', 'bundled'], routes: [fault('app.js', [
      ['    if (silentRow) silentRow.hidden = !choice;\n', '']])] },
    { name: 'of index.html whose markup still speaks of the ringer switch', checks: ['rows', 'bundled', 'markup'], routes: [fault('index.html', [
      ['<small id="silent-note">' + SILENT + '</small>', '<small id="silent-note">On: plays with the ringer off. Off: follows the ringer switch, and other music plays on.</small>']])] },
    { name: 'of app.js that leaves the screen\'s paragraph as the web has it in the store app too', checks: ['screen'], routes: [fault('app.js', [
      ['  if (bundled() && $(\'how-screen\'))', '  if (false && $(\'how-screen\'))']])] },
    { name: 'of app.js whose sand engine\'s view says that its report names the browser', checks: ['bundled'], routes: [fault('app.js', [
      ['the kind of device and the software it runs', 'the kind of device and the browser it runs']])] },
    { name: 'of index.html whose "How it works" has the browser ask for Real motion', checks: ['bundled'], routes: [fault('index.html', [
      ['The phone may ask you to allow it.', 'The browser may ask you to allow it.']])] },
    { name: 'of app.js whose sand engine\'s view says, where Real sand cannot run, that this browser cannot run it', checks: ['says'], routes: [fault('app.js', [
      ['Real sand cannot run on this device for now.', 'Real sand cannot run in this browser for now.']])] },
    { name: 'of app.js whose first tip names the browser', checks: ['says'], routes: [fault('app.js', [
      ['\'Tap the glass to start, and to pause\'', '\'Tap the glass in your browser to start it\'']])] }
  ],
  worker: [
    { name: 'of app.js that registers its worker in the store app too', checks: ['bundled'], routes: [fault('app.js', [
      [' && /^https?:$/.test(location.protocol) && !bundled()) {', ' && /^https?:$/.test(location.protocol)) {']])] },
    { name: 'of app.js that never registers its worker', checks: ['web'], routes: [fault('app.js', [
      [' && /^https?:$/.test(location.protocol) && !bundled()) {', ' && /^https?:$/.test(location.protocol) && bundled()) {']])] }
  ],
  engine: [
    { name: 'of app.js whose sand engine\'s view has the web\'s words in the store app too', checks: ['updating'], routes: [fault('app.js', [
      ['(bundled() && own[realState]) || web[realState]', 'web[realState]']])] },
    { name: 'of app.js whose sand engine\'s view speaks of the page', checks: ['updating', 'web'], routes: [fault('app.js', [
      ['How this device lays the app out', 'How this device lays the page out']])] },
    { name: 'of app.js whose sand engine\'s view has the store app\'s words in a browser too', checks: ['web'], routes: [fault('app.js', [
      ['(bundled() && own[realState]) || web[realState]', 'own[realState] || web[realState]']])] },
    { name: 'of app.js whose report leaves the release and the shell\'s build out', checks: ['report'], routes: [fault('app.js', [
      ['      release: pageVersion(), native: shell ? { version: shell.version, build: shell.build } : null,\n', '']])] },
    { name: 'of app.js whose note leaves the user agent out', checks: ['report'], routes: [fault('app.js', [
      ['the user agent (the kind of device and the software it runs), ', '']])] },
    { name: 'of app.js whose "Try again" asks for a connection in the store app too', checks: ['offline'], routes: [fault('app.js', [
      ['navigator.onLine === false && !bundled() && !workerInControl()', 'navigator.onLine === false && !workerInControl()']])] },
    { name: 'of app.js that waits for its reload for ever', checks: ['refused'], routes: [fault('app.js', [
      ['    }, RELOAD_FADE + RELOAD_LOST);', '    }, 1e9);']])] }
  ],
  settings: [
    { name: 'of index.html that puts nothing back', checks: ['kept'], routes: [fault('index.html', [
      [PUT_BACK, '']])] },
    { name: 'of index.html whose first look no longer knows Daytime', checks: ['daytime'], routes: [fault('index.html', [
      ['b === \'system\' || b === \'hours\'', 'b === \'system\'']])] },
    { name: 'of index.html that puts them back only after the look is read', checks: ['kept'], routes: [fault('index.html', [
      [PUT_BACK, 'document.addEventListener(\'readystatechange\', function () { if (localStorage.getItem(KEY) === null) localStorage.setItem(KEY, kept); });']])] },
    { name: 'of index.html that puts them over a save of the page\'s own', checks: ['own'], routes: [fault('index.html', [
      [' && localStorage.getItem(KEY) === null)', ')']])] },
    { name: 'of index.html that does not look what the kept text is', checks: ['damaged'], routes: [fault('index.html', [
      [' && plain.call(JSON.parse(t)) === \'[object Object]\' ? t : null;', ' ? t : null;']])] },
    { name: 'of index.html that takes a damaged object\'s settings (its build is not looked at)', checks: ['table'], routes: [fault('index.html', [
      ['            typeof n.build === \'string\' && /^\\d{1,9}(\\.\\d{1,9}){0,2}$/.test(n.build) &&\n', '']])] },
    { name: 'of index.html that writes what it was given, settings or none', checks: ['web'], routes: [fault('index.html', [
      ['if (kept !== null && localStorage', 'if (localStorage']])] },
    { name: 'of index.html that does not catch what the storage throws', checks: ['storage'], routes: [fault('index.html', [
      ['      } catch (e) { /* (storage that cannot be read or written:', '      } catch (e) { throw e; /* (storage that cannot be read or written:']])] }
  ]
};

/* ---- the run ---------------------------------------------------------------------------------- */
(async function main() {
  var s = new H.Suite('app-bundled');
  var env = await H.start();
  var only = env.args.only ? env.args.only.split(',') : null;
  env.args.nocontrol = process.argv.indexOf('--nocontrol') > 0;
  function wanted(name) { return !only || only.indexOf(name) >= 0; }
  try {
    if (wanted('version')) await group(s, env, 'version', versionCase, CONTROLS.version);
    if (wanted('note')) await group(s, env, 'note', noteCase, CONTROLS.note);
    if (wanted('words')) await group(s, env, 'words', wordsCase, CONTROLS.words);
    if (wanted('worker')) await group(s, env, 'worker', workerCase, CONTROLS.worker);
    if (wanted('engine')) await group(s, env, 'engine', engineCase, CONTROLS.engine);
    if (wanted('settings')) await group(s, env, 'settings', settingsCase, CONTROLS.settings);
  } catch (e) {
    s.check('no exception', false, e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : String(e));
  } finally {
    await env.close();
  }
  s.done();
})();
