/*
 * The bridge: the page's half of the contract between the page and the store app's native
 * shell (docs/design/bridge.md), tried against a stub of the shell. No shell exists here: the
 * stub is the one message handler the contract names (window.webkit.messageHandlers.hourglass),
 * which keeps what it is sent, and a native mode object (window.HourglassNative), both set before
 * any script of the page runs, as a shell sets them.
 *
 *   native     the native mode object, checked: a sound one is read at the launch, whole, and
 *              frozen; left-out fields are null; a field the contract does not name is not read;
 *              and each of some forty damaged ones (a wrong type, a wrong form, a getter that
 *              throws) counts as not there. It is read with or without the handler
 *   session    the snapshots: the launch (idle), Start (running, the end as a wall-clock time),
 *              nothing while the glass runs on, Pause, Start again, the Flip button's turn (held,
 *              then the end the turned glass has), the glass on its side (held; then the end,
 *              later by the time it lay). A change of state is told in the turn it happens in. A
 *              new glass in a running one's place is held while it is made (the sweep, and the
 *              cross-fade of Reduce Motion), and what is told meanwhile is the new glass's whole
 *              run, never the old one's time left: a plain glass, a sequence, and another length
 *              chosen while the first is being poured
 *   sand       + Sand held: the end moves at every frame, and is told at most once a second, the
 *              last word after the finger lifts
 *   sequence   a pattern's eight phases, their kinds, rounds and ends, the turn after each rest
 *              counted; the ends told at the start are the ends told later (after a rest, and
 *              through a turn); paused, no ends; and between a rest and the next work, watched
 *   end        a glass that runs out: done, and the end's buzz with its time, the end the first
 *              snapshot named; an end signalled by the stub, before the page finds it (no bowl
 *              asked, no rings, no buzz) and after (the bowl still to ring stays silent on return);
 *              another end than the one named rings as ever, and a bad time is refused. Found in
 *              view with the sound running and When time is up as it comes (Once), then signalled: the
 *              bowl that rings is stopped. And a page that still runs at the end, hidden: the
 *              stub's word in the last 2 s before it is taken, and the page is silent
 *   calls      each call from the shell: wentAway (a turn set down, the session saved and told at
 *              once), cameBack with the browser's own event left out (the clock's return, Match phone's
 *              look, the sound running again), interruptionEnded (the sound), quickAction (a new
 *              plain glass, waiting, whatever the glass was doing; a bad length refused)
 *   told       the look, the settings and the haptics: one look at the launch and one at each
 *              change; the settings as the store wrote them, at most one a second, the last told
 *              as the page goes, none for a save that was not written; a tap's pattern, none with
 *              Haptics off, at most one in 50 ms, never the page's own vibration, and on an
 *              iPhone's shape no switch laid over the controls; every message of the contract's
 *              form
 *   reload     the page's own reload (another shape used, within a second of another save): the
 *              settings held back are told in the tap's turn, before the page hides, and once; the
 *              text is the one the new page reads and tells first
 *   tips       a new install in the shell (nothing saved), where the first launch's four tips
 *              show: a tip is words and no tap, so the shell is asked for no buzz; the session is
 *              told once, at the launch, and no tip tells it again; and the settings, told with
 *              hintTips false until the first tip shows, are told with it true from then on, as
 *              the store wrote them. (Every other page of this suite holds a save, as the harness
 *              seeds one, and is shown no tip)
 *   throws     a handler that throws at every message: the glass starts, pauses, ends and rings
 *              as ever, and a page that meets it from its first message starts
 *   nohandler  without the handler nothing is posted, nothing is asked of window.webkit but that
 *              one handler, the page's own haptics are used, the store has no listener, and the
 *              page adds nothing to window or to its handle beyond what the contract names
 *
 * Each check has its control: a copy of app.js (or of app/settings.js) with the one thing undone,
 * served in its place, under which the check must fail. The clock is moved by the test
 * (Date.now), and the page is hidden by it, as app-sound does.
 *
 *   node tools/test/app-bridge.test.js [--root <dir>] [--port <n>] [--only native,session,sand,sequence,end,calls,told,reload,tips,throws,nohandler] [--nocontrol]
 */
'use strict';
var fs = require('fs'), path = require('path');
var H = require('./stubs/harness.js');
var nativeTable = require('./lib/native-table.js').nativeTable;
var sleep = H.sleep;

var KEY = 'hourglass.settings.v1', SKEY = 'hourglass.session.v1';
var TURN = 3800;                     // app.js: SEQ_SETTLE + SEQ_TURN, the turn after each rest
var END_BUZZ = [16, 110, 16, 110, 42];
var NATIVE = { contract: 1, platform: 'ios', version: '1.25.0', build: '42', osBuild: '23B85' };

/* ---- the page's side: a clock the test moves, a page it hides, the shell's stub -------------- */
function shellInit(a) {
  var real = Date.now, skew = 0;
  Date.now = function () { return real.call(Date) + skew; };
  window.__jump = function (ms) { skew += ms; };
  window.__hidden = false;
  Object.defineProperty(document, 'hidden', { configurable: true, get: function () { return window.__hidden; } });
  // `quiet`: the page is hidden or shown and the browser's event does not come
  window.__hide = function (on, quiet) { window.__hidden = !!on; if (!quiet) document.dispatchEvent(new Event('visibilitychange')); };
  if (a.noVibrate) { try { Object.defineProperty(navigator, 'vibrate', { value: undefined, configurable: true }); } catch (e) {} }
  else {
    window.__vib = [];
    try { navigator.vibrate = function (p) { window.__vib.push(JSON.stringify(p)); return true; }; } catch (e2) {}
  }
  var S = window.__shell = [];
  S.threw = 0; S.asked = []; S.window = 0;
  if (a.handler === 'decoy') {
    // no handler of the contract's name: whatever else is asked of window.webkit is kept, and so is a message to the window
    window.webkit = { messageHandlers: new Proxy({}, { get: function (o, name) { S.asked.push(String(name)); return undefined; } }) };
    var post = window.postMessage;
    window.postMessage = function () { S.window++; return post.apply(window, arguments); };
  } else if (a.handler) {
    window.webkit = { messageHandlers: { hourglass: { postMessage: function (m) {
      if (a.handler === 'throws' || (a.handler === 'later' && window.__throwNow)) { S.threw++; throw new Error('the shell is gone'); }
      S.push({ t: performance.now(), now: Date.now(), m: JSON.parse(JSON.stringify(m)) });
    } } } };
  }
  if (a.native !== null && a.native !== undefined) window.HourglassNative = a.native;
  // `tips`: each tip of the first launch as it shows, its words and when (for the case that opens a new install)
  if (a.tips) {
    var seen = window.__tips = [], last = '';
    (function frame() {
      var e = document.getElementById('tip'), on = !!e && !e.hidden && e.classList.contains('show') ? e.textContent : '';
      if (on !== last) { last = on; if (on) seen.push({ t: performance.now(), text: on }); }
      requestAnimationFrame(frame);
    })();
  }
  // what window has before any script of the page runs (the stubs above and the harness's own are there)
  window.__before = Object.getOwnPropertyNames(window).concat(['__before']);
}
function opts(o, extra) {
  var out = { init: shellInit, initArg: { handler: o.handler === undefined ? true : o.handler, native: o.native === undefined ? NATIVE : o.native, noVibrate: !!o.noVibrate, tips: !!o.tips },
              routes: o.routes || [] }, k;
  for (k in (extra || {})) out[k] = extra[k];
  return out;
}

/* ---- a copy with one thing undone, for a control ---------------------------------------------- */
function fault(file, pairs) {
  return function (env) {
    var src = fs.readFileSync(path.join(env.root, file), 'utf8'), origin = env.url.replace(/\/$/, '');
    pairs.forEach(function (p) {
      if (src.split(p[0]).length !== 2) throw new Error('control: "' + p[0].slice(0, 70) + '" is not in ' + file + ' exactly once');
      src = src.replace(p[0], function () { return p[1]; });
    });
    return { url: function (u) { return u.origin === origin && u.pathname === '/' + file; },
             handler: function (route) { route.fulfill({ status: 200, contentType: 'text/javascript; charset=utf-8', body: src }); } };
  };
}
/**
 * A case: run(env, routes, control) -> { key: { label, ok, detail } }. Run on the tree, alone; then
 * under each control { name, route, checks }, whose named checks must fail in a run that finishes
 * (a case's controls run side by side: each has only to fail, and `stop` ends one once its checks
 * are made). --nocontrol leaves them out.
 */
async function group(s, env, name, run, controls) {
  var res = await run(env, []);
  Object.keys(res).forEach(function (k) { s.check(res[k].label, res[k].ok, res[k].detail); });
  if (env.args.nocontrol) return;
  var runs = await Promise.all(controls.map(function (c) {
    return run(env, [c.route(env)], c).then(function (rc) { return { rc: rc, err: '' }; }, function (e) { return { rc: null, err: String(e && e.message || e).split('\n')[0] }; });
  }));
  controls.forEach(function (c, i) {
    var rc = runs[i].rc;
    c.checks.forEach(function (k) {
      var r = rc && rc[k];
      s.check(name.toUpperCase() + ': ... and a copy ' + c.name + ' fails "' + (res[k] ? res[k].label : k).slice(0, 70) + '" (control)', !!r && !r.ok,
              r ? (r.ok ? 'PASSES under the control: ' : 'fails: ') + r.detail.slice(0, 400) : (rc ? 'the control\'s run has no such check' : 'the control\'s run did not finish: ' + runs[i].err));
    });
  });
}
function res(label, ok, detail) { return { label: label, ok: !!ok, detail: detail === undefined ? '' : String(detail) }; }

/* ---- reading the stub ------------------------------------------------------------------------- */
var j = JSON.stringify;
function log(t) { return t.eval(function () { return window.__shell.slice(); }); }
function of(list, type) { return list.filter(function (x) { return x.m.type === type; }); }
function near(a, b, tol) { return typeof a === 'number' && typeof b === 'number' && Math.abs(a - b) <= tol; }
async function until(t, fn, arg, ms) {
  try { await t.page.waitForFunction(fn, arg, { timeout: ms || 8000, polling: 30 }); return true; } catch (e) { return false; }
}
/** Something done in the page, and what the shell was told in that same turn. */
function turn(t, fn, arg) {
  return t.eval(function (a) {
    var n = window.__shell.length, f = new Function('arg', 'return (' + a.fn + ')(arg);');
    var got = f(a.arg), Hg = window.Hourglass;
    return { got: got, told: window.__shell.slice(n), to: window.__shell.length, now: Date.now(), rem: Hg.timer.rem, tick: Hg.timer.lastTick, state: Hg.timer.state };
  }, { fn: String(fn), arg: arg === undefined ? null : arg });
}
/** The contract's form of a message: [] when it is as the contract says, else what is wrong. */
var FORMS = {
  session: { at: 'number', state: 'string', held: 'boolean', durationMs: 'number', rounds: 'number', remainingMs: 'number', endsAt: 'number|null', phases: 'array' },
  buzz: { pattern: 'array', endAt: 'number|absent' },
  look: { look: 'string', background: 'string' },
  settings: { json: 'string' }
};
function kindOf(v) { return v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v; }
function formProblems(list) {
  var bad = [];
  list.forEach(function (x) {
    var m = x.m, f = FORMS[m.type], k;
    if (!f) { bad.push('a message of type ' + j(m.type)); return; }
    if (m.v !== 1) bad.push(m.type + ' has v ' + j(m.v));
    for (k in f) {
      var want = f[k].split('|'), got = k in m ? kindOf(m[k]) : 'absent';
      if (want.indexOf(got) < 0) bad.push(m.type + '.' + k + ' is ' + got);
    }
    for (k in m) if (k !== 'type' && k !== 'v' && !(k in f)) bad.push(m.type + ' has ' + k + ', which the contract does not name');
    if (m.type === 'session') {
      if (['idle', 'running', 'paused', 'done'].indexOf(m.state) < 0) bad.push('session.state ' + j(m.state));
      if ((m.endsAt !== null) !== (m.state === 'running' && !m.held)) bad.push('session.endsAt ' + m.endsAt + ' while ' + m.state + (m.held ? ', held' : ''));
      if (m.endsAt !== null && Math.abs(m.at + m.remainingMs - m.endsAt) > 1) bad.push('session.at + remainingMs is not endsAt');
      (m.phases || []).forEach(function (p) {
        if (['work', 'rest', 'long'].indexOf(p.kind) < 0 || typeof p.round !== 'number' || typeof p.endsAt !== 'number' || Object.keys(p).length !== 3) bad.push('a phase ' + j(p));
      });
      if (m.phases.length && m.phases[m.phases.length - 1].endsAt !== m.endsAt) bad.push('the last phase does not end at endsAt');
    }
    if (m.type === 'buzz' && !(m.pattern.length > 0 && m.pattern.every(function (n) { return typeof n === 'number' && n >= 0; }))) bad.push('buzz.pattern ' + j(m.pattern));
    if (m.type === 'look' && !((m.look === 'dark' && m.background === '#0b0c0e') || (m.look === 'light' && m.background === '#f3f0ea'))) bad.push('look ' + j(m));
  });
  return bad;
}
/** Every bowl asked for, with the state of the sound engine's context at the time. */
function watchBowl(t) {
  return t.eval(function () {
    var A = window.Hourglass.audio, w = window.__bowl = [], chime = A.chime;
    A.chime = function (delay, soft) { w.push({ now: Date.now(), delay: delay || 0, soft: !!soft, ctx: A.ctx ? A.ctx.state : 'none', hidden: document.hidden }); return chime.apply(A, arguments); };
  });
}
/** The clock moved on, 0.7 s at a time (so the glass is watched, as on a phone in the hand), to `before` ms before the end. */
async function toward(t, before) {
  for (var i = 0; i < 60; i++) {
    var left = await t.eval(function () { var T = window.Hourglass.timer; return T.state === 'running' ? T.rem : -1; });
    if (left < 0 || left <= before + 20) return;
    await t.eval(function (ms) { window.__jump(ms); }, Math.min(700, left - before));
    await sleep(40);
  }
}

/* ---------------------------------------------------------------------------------------------- */
/* NATIVE */
// (the table of native mode objects, sound and damaged: lib/native-table.js, which check-shell reads too)
async function nativeCase(env, routes) {
  var out = {}, text = '{"theme":"sahara","volume":0.8}', given = { contract: 1, platform: 'ios', version: '1.25.0', build: '42', osBuild: '23B85', settings: text, colour: 'red' };
  var t = await env.open(opts({ routes: routes, native: given }));
  try {
    await sleep(300);
    var a = await t.eval(function (made) {   // (the table is made in the page: an array sent there would lose its fields)
      var tb = new Function('return (' + made + ')();')();
      var Hg = window.Hourglass, n = Hg.native, was = JSON.stringify(window.HourglassNative), o = { native: n, frozen: !!n && Object.isFrozen(n), same: false, wrong: [] };
      // the page's own readNative, taken from the app.js it was served, on each object of the table
      return fetch('./app.js').then(function (r) { return r.text(); }).then(function (src) {
        var m = /\n  function readNative\(\) \{[\s\S]*?\n  \}\n/.exec(src);
        if (!m) { o.wrong.push('app.js has no readNative()'); return o; }
        var read = new Function(m[0] + '\nreturn readNative;')(), keep = window.HourglassNative;
        tb.refused.forEach(function (c) { window.HourglassNative = c[1]; var g = read(); if (g !== null) o.wrong.push(c[0] + ' was taken: ' + JSON.stringify(g)); });
        tb.taken.forEach(function (c) { window.HourglassNative = c[1]; var g = read(); if (JSON.stringify(g) !== JSON.stringify(c[2])) o.wrong.push(c[0] + ' gave ' + JSON.stringify(g)); });
        var thrower = { contract: 1, platform: 'ios', build: '42' };
        Object.defineProperty(thrower, 'version', { enumerable: true, get: function () { throw new Error('no'); } });
        window.HourglassNative = thrower;
        try { if (read() !== null) o.wrong.push('a getter that throws was taken'); } catch (e) { o.wrong.push('a getter that throws threw out of readNative'); }
        delete window.HourglassNative;
        if (read() !== null) o.wrong.push('no object at all was taken');
        window.HourglassNative = keep;
        o.same = JSON.stringify(window.HourglassNative) === was;
        o.n = tb.refused.length + 2; o.m = tb.taken.length;
        return o;
      });
    }, String(nativeTable));
    var want = { contract: 1, platform: 'ios', version: '1.25.0', build: '42', osBuild: '23B85', settings: text };
    out.read = res('NATIVE: the native mode object the shell set is read at the launch: its six fields as given (the settings as their text), frozen, a field the contract does not name left out, the shell\'s own object untouched',
      j(a.native) === j(want) && a.frozen && a.same && t.errors.length === 0, j(a.native) + (a.frozen ? ', frozen' : ', NOT frozen') + (t.errors.length ? '; ' + t.errors.join(' | ') : ''));
    out.table = res('NATIVE: every field is untrusted: each of ' + a.n + ' damaged objects (not an object, a field missing, of another type or out of its form, settings that are no JSON of one object, a getter that throws, none at all) counts as not there, and each of ' + a.m + ' sound ones is taken as it should be',
      a.wrong.length === 0, a.wrong.slice(0, 4).join(' | '));
  } finally { await t.close(); }
  // without the handler: the object is read all the same (the two are tested apart), and a damaged one is none
  var u = await env.open(opts({ routes: routes, handler: false, native: NATIVE }));
  var w = await env.open(opts({ routes: routes, handler: false, native: { contract: 1, platform: 'ios', version: '1.25.0', build: 42 } }));
  try {
    await sleep(200);
    var b = await u.eval(function () { return { native: window.Hourglass.native, shell: 'shell' in window.Hourglass }; });
    var c = await w.eval(function () { return { native: window.Hourglass.native, has: 'native' in window.Hourglass }; });
    out.apart = res('NATIVE: with no handler the object is read all the same and no call of the shell\'s is made; one whose build is a number is null at the launch',
      j(b.native) === j({ contract: 1, platform: 'ios', version: '1.25.0', build: '42', osBuild: '23B85', settings: null }) && !b.shell && c.native === null && c.has && !u.errors.length && !w.errors.length,
      j(b) + ' / ' + j(c));
  } finally { await u.close(); await w.close(); }
  return out;
}

/* ---------------------------------------------------------------------------------------------- */
/* SESSION: the launch, Start, Pause, the Flip button's turn, the glass on its side */
async function sessionCase(env, routes, c) {
  var st = {}; st[KEY] = { tilt: true };
  var t = await env.open(opts({ routes: routes }, { motionStub: true, storage: st })), out = {};
  try {
    await sleep(700);
    var boot = await log(t), s0 = of(boot, 'session');
    out.boot = res('SESSION: at the launch the shell is told the glass waits: one session, idle, no end, nothing left to run, no phases, 5:00 its length',
      s0.length === 1 && s0[0].m.state === 'idle' && s0[0].m.endsAt === null && s0[0].m.remainingMs === 0 && s0[0].m.phases.length === 0 && s0[0].m.durationMs === 300000 && s0[0].m.rounds === 1,
      j(s0.map(function (x) { return x.m; })));
    var a = await turn(t, function () { window.Hourglass.start(); }), sa = of(a.told, 'session');
    out.start = res('SESSION: Start is told in the turn it happens in: running, not held, the end the wall-clock time 5:00 on (within 5 ms), all of it left',
      sa.length === 1 && sa[0].m.state === 'running' && sa[0].m.held === false && near(sa[0].m.endsAt, a.now + 300000, 5) && near(sa[0].m.remainingMs, 300000, 5) && near(sa[0].m.at, a.now, 5),
      j(sa.map(function (x) { return x.m; })) + ' at ' + a.now);
    await sleep(1300);
    var n1 = (await log(t)).length;
    var b = await turn(t, function () { window.Hourglass.pause(); }), sb = of(b.told, 'session');
    out.quiet = res('SESSION: a glass that runs undisturbed tells nothing: no session in the 1.3 s after its start',
      of((await log(t)).slice(a.to, n1), 'session').length === 0, (n1 - a.to) + ' messages of any kind');
    out.pause = res('SESSION: Pause is told in its turn: paused, no end, the time left as the clock has it',
      sb.length === 1 && sb[0].m.state === 'paused' && sb[0].m.endsAt === null && near(sb[0].m.remainingMs, b.rem, 2) && b.rem < 299000,
      j(sb.map(function (x) { return x.m; })) + ', the clock ' + Math.round(b.rem));
    await sleep(300);
    var r = await turn(t, function () { window.Hourglass.start(); }), sr = of(r.told, 'session');
    out.resume = res('SESSION: Start again: running, the end that time left from now',
      sr.length === 1 && sr[0].m.state === 'running' && near(sr[0].m.endsAt, r.now + b.rem, 5), j(sr.map(function (x) { return x.m; })));
    if (c && c.stop === 'resume') return out;
    var endBefore = sr.length ? sr[0].m.endsAt : NaN;

    // on its side (Real motion): the clock stands, with no change of state
    await sleep(1100);
    var n3 = (await log(t)).length, e0 = endBefore;
    var t0 = await t.eval(function (h) { window.__motion.heading = h; return Date.now(); }, Math.acos(0.2));
    var lay = await until(t, function (n) { return window.__shell.slice(n).some(function (x) { return x.m.type === 'session' && x.m.held; }); }, n3, 2000);
    await sleep(1500);
    var sd = await t.eval(function () { return { gy: window.Hourglass.sim.gy, rem: window.Hourglass.timer.rem, state: window.Hourglass.timer.state }; });
    var n4 = (await log(t)).length;
    var t1 = await t.eval(function () { window.__motion.heading = 0; return Date.now(); });
    await until(t, function (n) { return window.__shell.slice(n).some(function (x) { return x.m.type === 'session' && !x.m.held; }); }, n4, 2000);
    await sleep(200);
    var mid4 = await log(t), side = of(mid4.slice(n3, n4), 'session'), up = of(mid4.slice(n4), 'session');
    var sh = side[0] ? side[0].m : {}, su = up.length ? up[up.length - 1].m : {}, lying = t1 - t0, sure = await t.eval(function () { var T = window.Hourglass.timer; return T.lastTick + T.rem; });
    out.side = res('SESSION: the glass on its side (the phone held so) is told: held, no end, the time left standing; stood up again, the end is later by the time it lay (within 0.7 s) and is the page\'s own',
      lay && side.length === 1 && sh.state === 'running' && sh.held === true && sh.endsAt === null && near(sh.remainingMs, sd.rem, 30) && sd.gy < 0.7 &&
      up.length >= 1 && up.length <= 2 && su.held === false && near(su.endsAt, sure, 20) && near(su.endsAt - e0, lying, 700) && su.endsAt - e0 > 1000,
      'on its side ' + j(side.map(function (x) { return [x.m.held, x.m.endsAt, x.m.remainingMs]; })) + ' (gy ' + sd.gy.toFixed(2) + ', the clock ' + Math.round(sd.rem) + '); up ' +
      j(up.map(function (x) { return [x.m.held, x.m.endsAt]; })) + ': the end ' + Math.round(su.endsAt - e0) + ' ms later after ' + lying + ' ms on its side');
    // the Flip button's turn: the clock stands while the glass turns, and the turned glass has another end
    await sleep(900);
    var n2 = (await log(t)).length;
    endBefore = su.endsAt;
    await t.eval(function () { window.Hourglass.flipNow(false); });
    await until(t, function (n) { return window.__shell.slice(n).some(function (x) { return x.m.type === 'session' && x.m.held; }); }, n2, 1800);
    var mid = await t.eval(function () { return { turning: window.Hourglass.flip.active, rem: window.Hourglass.timer.rem }; });
    await until(t, function () { return !window.Hourglass.flip.active; }, null, 6000);
    await until(t, function (n) { var s = window.__shell.slice(n).filter(function (x) { return x.m.type === 'session'; }); return s.length > 1 && !s[s.length - 1].m.held; }, n2, 1500);
    var fl = of((await log(t)).slice(n2), 'session'), after = await t.eval(function () { var T = window.Hourglass.timer; return { end: T.lastTick + T.rem, state: T.state }; });
    var fe = fl.length ? fl[fl.length - 1].m : {};
    out.flip = res('SESSION: the Flip button\'s turn is told though the state does not change: held with no end while the glass turns (once, or again a second on with the time left it has past its half turn), then the end the turned glass has (the page\'s own, within 20 ms; another than before)',
      (fl.length === 2 || fl.length === 3) && fl.slice(0, -1).every(function (x) { return x.m.state === 'running' && x.m.held === true && x.m.endsAt === null; }) && mid.turning &&
      fl.slice(0, -1).some(function (x) { return near(x.m.remainingMs, mid.rem, 30); }) &&
      fe.state === 'running' && fe.held === false && near(fe.endsAt, after.end, 20) && Math.abs(fe.endsAt - endBefore) > 1000,
      j(fl.map(function (x) { return [x.m.state, x.m.held, x.m.endsAt, x.m.remainingMs]; })) + ', the page\'s end ' + Math.round(after.end) + ', before the turn ' + endBefore);

    var all = await log(t), bad = formProblems(all);
    out.form = res('SESSION: every message of this run (' + all.length + ') is of the contract\'s form, and none came but for a reason above (' + of(all, 'session').length + ' sessions)',
      bad.length === 0 && of(all, 'session').length <= 10 && t.errors.length === 0, bad.slice(0, 3).join(' | ') + (t.errors.length ? ' ' + t.errors.join(' | ') : ''));
  } finally { await t.close(); }
  return out;
}

/** What each session told from message n on says: [state, held, durationMs, remainingMs, endsAt]. */
function saidOf(list, n) { return of(list.slice(n), 'session').map(function (x) { return [x.m.state, x.m.held, x.m.durationMs, x.m.remainingMs, x.m.endsAt]; }); }
/** A new glass in a running one's place: told as held while it is made, with its own whole run. */
async function anewCase(env, routes, c) {
  var out = {}, t = await env.open(opts({ routes: routes })), n, a, b, whole = 3 * 600000 + 3 * 120000 + 2 * TURN;
  var held = function (list, dur, left) { var h = list.filter(function (x) { return x[1]; }); return h.length >= 1 && h.every(function (x) { return x[0] === 'running' && x[2] === dur && x[3] === left && x[4] === null; }); };
  var ends = function () { var T = window.Hourglass.timer; return T.lastTick + T.rem; };
  try {
    await sleep(600);
    await t.eval(function () { window.Hourglass.start(); });
    await sleep(300);
    n = (await log(t)).length;
    await t.eval(function () { window.Hourglass.shell.quickAction(60000); });
    await until(t, function () { return window.Hourglass.timer.state === 'idle' && !document.getElementById('app').classList.contains('sweep'); }, null, 5000);
    await sleep(300);
    a = saidOf(await log(t), n);
    // a running glass again, and a sequence chosen that runs on at once
    await t.eval(function () { window.Hourglass.start(); });
    await sleep(300);
    n = (await log(t)).length;
    await t.eval(function () { window.Hourglass.setDuration(600000, 120000, 3); });
    await until(t, function (k) { var s = window.__shell.slice(k).filter(function (x) { return x.m.type === 'session'; }); return s.length > 1 && s[s.length - 1].m.endsAt !== null; }, n, 6000);
    b = saidOf(await log(t), n);
    var end = await t.eval(ends), lb = b[b.length - 1] || [];
    out.anew = res('SESSION: a new glass in a running one\'s place is told as held, with no end, while it is made, and what is left is the new glass\'s whole run, not the old one\'s time: 1:00 by a quick action, which then waits; and three rounds of 10:00 and 2:00, the turns between counted, which then run to the page\'s own end',
      held(a, 60000, 60000) && a[a.length - 1][0] === 'idle' && a[a.length - 1][2] === 60000 && a.every(function (x) { return x[2] === 60000 && x[4] === null; }) &&
      held(b, 600000, whole) && lb[0] === 'running' && lb[1] === false && near(lb[4], end + whole - 600000, 20) && t.errors.length === 0, j(a) + ' then ' + j(b) + ' ' + t.errors.join(' | '));
    if (c && c.stop === 'anew') return out;
    // another length chosen while the sand of the last is being poured
    n = (await log(t)).length;
    await t.eval(function () {
      var Hg = window.Hourglass;
      Hg.setDuration(60000);
      (function frame() { if (Hg.timer.rem === 60000) Hg.setDuration(120000); else requestAnimationFrame(frame); })();
    });
    await until(t, function (k) { var s = window.__shell.slice(k).filter(function (x) { return x.m.type === 'session'; }), l = s.length ? s[s.length - 1].m : {}; return l.durationMs === 120000 && l.endsAt !== null; }, n, 8000);
    a = saidOf(await log(t), n);
    b = a.filter(function (x) { return x[2] === 120000; });
    out.twice = res('SESSION: ... and another length chosen while that glass is being poured: from then on the later one\'s, held with 2:00 left, then running',
      held(b, 120000, 120000) && b.length < a.length && b[b.length - 1][1] === false && b[b.length - 1][4] !== null && t.errors.length === 0, j(a) + ' ' + t.errors.join(' | '));
  } finally { await t.close(); }
  if (c && c.stop === 'twice') return out;
  // Reduce Motion: the new glass by a cross-fade, 0.46 s
  var u = await env.open(opts({ routes: routes }, { reducedMotion: true }));
  try {
    await sleep(600);
    await u.eval(function () { window.Hourglass.start(); });
    await sleep(300);
    n = (await log(u)).length;
    await u.eval(function () { window.Hourglass.setDuration(60000); });
    await sleep(2200);
    a = saidOf(await log(u), n);
    var own = await u.eval(ends), la = a[a.length - 1] || [];
    out.fade = res('SESSION: ... and the same where Reduce Motion has a cross-fade in the sweep\'s place: held with the new glass\'s 1:00 left and no end, then running to the page\'s own',
      held(a, 60000, 60000) && a[0][1] === true && la[1] === false && near(la[4], own, 20) && u.errors.length === 0, j(a) + ', the page\'s end ' + Math.round(own) + ' ' + u.errors.join(' | '));
  } finally { await u.close(); }
  return out;
}

/* ---------------------------------------------------------------------------------------------- */
/* SAND: + Sand held */
async function sandCase(env, routes, c) {
  var t = await env.open(opts({ routes: routes })), out = {};
  try {
    await sleep(600);
    var a = await turn(t, function () { window.Hourglass.start(); }), e0 = of(a.told, 'session')[0].m.endsAt;
    await sleep(1200);
    var n0 = (await log(t)).length;
    var box = await t.eval(function () { var r = document.getElementById('btn-sand').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    await t.touch.down(box.x, box.y);
    await sleep(2300);
    var n1 = (await log(t)).length, mid = await t.eval(function () { return window.Hourglass.timer.rem; });
    await t.touch.up();
    await sleep(1300);
    var all = await log(t), told = of(all.slice(n0), 'session'), during = of(all.slice(n0, n1), 'session');
    var end = await t.eval(function () { var T = window.Hourglass.timer; return { end: T.lastTick + T.rem, state: T.state, total: window.Hourglass.sim.total }; });
    var gaps = told.map(function (x, i) { return i ? Math.round(x.t - told[i - 1].t) : 0; }).slice(1), last = told.length ? told[told.length - 1].m : {};
    out.pour = res('SAND: sand poured in for 2.3 s moves the end at every frame, and the shell is told at most once a second (2 to 4 sessions here, 950 ms or more apart), the last word after the finger lifts: the page\'s own end (within 20 ms), over 30 s later than before',
      mid > 330000 && during.length >= 1 && told.length >= 2 && told.length <= 4 && gaps.every(function (g) { return g >= 950; }) &&
      last.state === 'running' && last.held === false && near(last.endsAt, end.end, 20) && last.endsAt - e0 > 30000,
      told.length + ' sessions, ' + during.length + ' of them while it poured, ' + j(gaps.slice(0, 6)) + ' ms apart; the end ' + Math.round((last.endsAt - e0) / 1000) + ' s later, the page\'s ' + Math.round(end.end - last.endsAt) + ' ms from the last told');
    if (c && c.stop === 'pour') return out;
    // paused: nothing is saved while the sand pours, and the clock's tick alone tells the time left as it grows
    var p0 = await turn(t, function () { window.Hourglass.pause(); });
    await sleep(1100);
    var n2 = (await log(t)).length;
    await t.touch.down(box.x, box.y);
    await sleep(1600);
    var n3 = (await log(t)).length;
    await t.touch.up();
    await sleep(1200);
    var pl = await log(t), pd = of(pl.slice(n2, n3), 'session'), pa = of(pl.slice(n2), 'session'), pe = pa.length ? pa[pa.length - 1].m : {};
    var rem = await t.eval(function () { return window.Hourglass.timer.rem; });
    out.paused = res('SAND: poured into a paused glass, the time left is told while it pours (the tick tells it: nothing is saved then), once a second at most, and the last told is the page\'s own, over 20 s more than before',
      pd.length >= 1 && pa.length >= 2 && pa.length <= 3 && pa.every(function (x) { return x.m.state === 'paused' && x.m.endsAt === null; }) && near(pe.remainingMs, rem, 2) && rem - p0.rem > 20000,
      pd.length + ' told while it poured, ' + pa.length + ' in all; the last ' + pe.remainingMs + ' ms left, the page\'s ' + Math.round(rem) + ', before ' + Math.round(p0.rem));
    out.errors = res('SAND: no page or console errors', t.errors.length === 0, t.errors.join(' | '));
  } finally { await t.close(); }
  return out;
}

/* ---------------------------------------------------------------------------------------------- */
/* SEQUENCE */
async function sequenceCase(env, routes, c) {
  var t = await env.open(opts({ routes: routes })), out = {};
  try {
    await sleep(500);
    await t.eval(function () { window.Hourglass.choosePattern('pomodoro'); });       // 25 minutes, 5 of rest, four rounds, a long break of 15
    await sleep(1400);
    var a = await turn(t, function () { window.Hourglass.start(); }), m = (of(a.told, 'session')[0] || { m: { phases: [] } }).m;
    var W = 1500000, R = 300000, L = 900000, T0 = a.tick, want = [], e = T0, i;
    for (i = 0; i < 8; i++) {
      e += (i & 1) ? (i === 7 ? L : R) : W;
      if (i > 0 && !(i & 1)) e += TURN;                                              // (the turn after each rest)
      want.push({ kind: (i & 1) ? (i === 7 ? 'long' : 'rest') : 'work', round: (i >> 1) + 1, endsAt: e });
    }
    var off = m.phases.map(function (p, k) { return want[k] ? p.endsAt - want[k].endsAt : NaN; });
    out.phases = res('SEQUENCE: a pattern of four rounds started: its eight phases still to end, work and rest by turns and the long break last, each with its round and its end, the 3.8 s turn after each rest counted (each within 3 ms); the last is the end of the glass',
      m.state === 'running' && m.phases.length === 8 && m.rounds === 4 && m.durationMs === W &&
      m.phases.every(function (p, k) { return p.kind === want[k].kind && p.round === want[k].round && Math.abs(p.endsAt - want[k].endsAt) <= 3; }) && m.endsAt === m.phases[7].endsAt,
      j(m.phases.map(function (p) { return p.kind + ' ' + p.round; })) + ', ends off by ' + j(off) + ' ms');
    // the clock moved on past the work (5 s into the rest), then past the rest and its turn (8 s into the next work)
    var n1 = (await log(t)).length;
    await t.eval(function () { window.__jump(window.Hourglass.timer.rem + 5000); });
    await until(t, function (n) { return window.__shell.slice(n).some(function (x) { return x.m.type === 'session'; }); }, n1, 4000);
    var r1 = of((await log(t)).slice(n1), 'session').pop(), n2 = (await log(t)).length;
    await t.eval(function (turnMs) { window.__jump(window.Hourglass.timer.rem + turnMs + 8000); }, TURN);
    await until(t, function (n) { return window.__shell.slice(n).some(function (x) { return x.m.type === 'session' && x.m.phases.length === 6; }); }, n2, 4000);
    var r2 = of((await log(t)).slice(n2), 'session').pop();
    var p1 = r1 ? r1.m.phases : [], p2 = r2 ? r2.m.phases : [];
    out.kept = res('SEQUENCE: the ends told at the start are the ends told later: in the first rest seven phases are left, the rest\'s end as it was told; in the second work six, its end as it was told, the turn before it counted (each within 3 ms)',
      p1.length === 7 && p1[0].kind === 'rest' && p1[0].round === 1 && near(p1[0].endsAt, want[1].endsAt, 3) && near(r1.m.endsAt, want[7].endsAt, 3) &&
      p2.length === 6 && p2[0].kind === 'work' && p2[0].round === 2 && near(p2[0].endsAt, want[2].endsAt, 3) && near(r2.m.endsAt, want[7].endsAt, 3),
      'in the rest ' + p1.length + ' phases, the first ' + j(p1[0]) + ' (told ' + want[1].endsAt + '); in the work ' + p2.length + ', the first ' + j(p2[0]) + ' (told ' + want[2].endsAt + ')');
    var p = await turn(t, function () { window.Hourglass.pause(); }), pm = (of(p.told, 'session')[0] || { m: {} }).m;
    out.paused = res('SEQUENCE: paused, it has no ends: no phases, and the time left is what the whole sequence still has to run',
      pm.state === 'paused' && pm.endsAt === null && pm.phases && pm.phases.length === 0 && near(pm.remainingMs, want[7].endsAt - p.tick, 3),
      j([pm.state, pm.endsAt, pm.phases && pm.phases.length, pm.remainingMs]) + ' with ' + (want[7].endsAt - p.tick) + ' ms to the end told');

    if (c && c.stop === 'paused') return out;
    // a short one, watched: between a rest and the next work the glass turns itself over
    // (a quick pill first, which puts the pattern and its long break away)
    await t.eval(function () { document.querySelector('#durations .pill[data-min]').click(); window.Hourglass.setDuration(10000, 10000, 2, false); });
    await sleep(1600);
    var b = await turn(t, function () { window.Hourglass.start(); }), b0 = b.tick, n3 = (await log(t)).length;
    await toward(t, 400);
    await until(t, function () { return window.Hourglass.seq.phase === 1; }, null, 4000);
    await toward(t, 400);
    var gap = await until(t, function () { return window.Hourglass.seq.gap > 0; }, null, 4000);
    await sleep(100);
    var g = of((await log(t)).slice(n3), 'session').filter(function (x) { return x.m.phases.length === 2; }).pop(), gp = g ? g.m.phases : [];
    var sq = await t.eval(function () { return { gap: window.Hourglass.seq.gap, phase: window.Hourglass.seq.phase, state: window.Hourglass.timer.state }; });
    out.gap = res('SEQUENCE: a rest that runs out watched: while the glass turns itself over, the work to come ends 3.8 s and its length after the rest ran out, and the last rest its length later (each within 30 ms of what the start told)',
      gap && sq.phase === 1 && sq.state === 'running' && gp.length === 2 && gp[0].kind === 'work' && gp[0].round === 2 && near(gp[0].endsAt, sq.gap + TURN + 10000, 3) &&
      near(gp[0].endsAt, b0 + 20000 + TURN + 10000, 30) && gp[1].kind === 'rest' && near(gp[1].endsAt, gp[0].endsAt + 10000, 3) && g.m.endsAt === gp[1].endsAt,
      j(gp) + '; the rest ran out at ' + sq.gap + ', the start was at ' + b0);
    var bad = formProblems(await log(t));
    out.form = res('SEQUENCE: every message of this run is of the contract\'s form; no page or console errors', bad.length === 0 && t.errors.length === 0, bad.slice(0, 3).join(' | ') + ' ' + t.errors.join(' | '));
  } finally { await t.close(); }
  return out;
}

/* ---------------------------------------------------------------------------------------------- */
/* END: a glass that runs out, and an end the shell has signalled itself */
function tenSeconds(env, routes, asItComes) {
  var st = {}; st[KEY] = asItComes ? { durationMs: 10000 } : { durationMs: 10000, chime: true, bowlRings: 'three' };
  return env.open(opts({ routes: routes }, { storage: st }));
}
async function begun(t) {
  await sleep(600);
  await watchBowl(t);
  var a = await turn(t, function () { window.Hourglass.audio.unlock(); window.Hourglass.start(); });
  await until(t, function () { return window.Hourglass.audio.ctx && window.Hourglass.audio.ctx.state === 'running'; }, null, 4000);
  return (of(a.told, 'session')[0] || { m: {} }).m.endsAt;
}
/** The glass runs out in view. `other`: the shell has signalled another end than this one, and bad times. */
async function endPlain(env, routes) {
  var t = await tenSeconds(env, routes), out = {};
  try {
    var E = await begun(t);
    var said = await t.eval(function (e) {
      var S = window.Hourglass.shell;
      return [S.endSignalled(e - 30000), S.endSignalled('soon'), S.endSignalled(NaN), S.endSignalled(Date.now() + 60000), S.endSignalled(-5), S.endSignalled()];
    }, E);
    await toward(t, 700);
    await until(t, function () { return window.Hourglass.timer.state === 'done'; }, null, 5000);
    await sleep(300);
    var all = await log(t), ss = of(all, 'session'), bz = of(all, 'buzz').filter(function (x) { return 'endAt' in x.m; });
    var d = ss.length ? ss[ss.length - 1].m : {}, w = await t.eval(function () { return { bowl: window.__bowl, rings: window.Hourglass.debug.rings, state: window.Hourglass.timer.state }; });
    out.done = res('END: the glass runs out: the shell is told done, no end, nothing left; and the end\'s buzz once, its five parts, with the end\'s time, the end the first snapshot named (within 60 ms)',
      w.state === 'done' && d.state === 'done' && d.endsAt === null && d.remainingMs === 0 && bz.length === 1 && j(bz[0].m.pattern) === j(END_BUZZ) && near(bz[0].m.endAt, E, 60),
      'the last session ' + j([d.state, d.endsAt, d.remainingMs]) + '; the end\'s buzz ' + j(bz.map(function (x) { return x.m; })) + '; the end told at the start ' + E);
    out.other = res('END: an end the shell signalled that is another end (30 s earlier) changes nothing: the bowl is asked for, 0.75 s on, and the rings begin; a time that is no number, none, below 0 or still to come is refused',
      j(said) === j([true, false, false, false, false, false]) && w.bowl.length === 1 && w.bowl[0].delay === 0.75 && !!w.rings,
      'the calls gave ' + j(said) + '; bowls asked for ' + j(w.bowl.map(function (b) { return b.delay; })) + ', rings ' + j(w.rings));
    var bad = formProblems(all);
    out.form = res('END: every message of this run is of the contract\'s form; no page or console errors', bad.length === 0 && t.errors.length === 0, bad.slice(0, 3).join(' | ') + ' ' + t.errors.join(' | '));
  } finally { await t.close(); }
  return out;
}
/** The phone locked before the end; back after it, the shell's word first: the page finds the end already signalled. */
async function endBefore(env, routes) {
  var t = await tenSeconds(env, routes), out = {};
  try {
    var E = await begun(t);
    await sleep(300);
    await t.eval(function () { window.__hide(true); return window.Hourglass.audio.ctx.suspend(); });
    await sleep(300);
    var n0 = (await log(t)).length;
    // (in one turn, so that no tick of the hidden page finds the end first: a locked phone's page does not run)
    var r = await t.eval(function (e) {
      window.__jump(window.Hourglass.timer.rem + 8000);
      var took = window.Hourglass.shell.endSignalled(e);
      window.__hide(false);
      return { took: took, state: window.Hourglass.timer.state };
    }, E);
    await until(t, function () { return window.Hourglass.audio.ctx.state === 'running'; }, null, 5000);
    await sleep(1300);
    var all = await log(t), told = all.slice(n0);
    var w = await t.eval(function () { var A = window.Hourglass.audio; return { bowl: window.__bowl, rings: window.Hourglass.debug.rings, state: window.Hourglass.timer.state, ringing: A._bowls.length, ctx: A.ctx.state }; });
    out.before = res('END: an end the shell signalled, said before the page finds it (the phone was locked): the glass is done and the shell told so, and the page asks for no bowl, begins no rings and asks for no buzz',
      r.took === true && r.state === 'done' && w.state === 'done' && w.ctx === 'running' && w.bowl.length === 0 && w.ringing === 0 && w.rings === null &&
      of(told, 'buzz').length === 0 && of(told, 'session').some(function (x) { return x.m.state === 'done'; }) && t.errors.length === 0,
      'the call gave ' + r.took + ', the glass ' + w.state + '; bowls asked for ' + j(w.bowl) + ', ringing ' + w.ringing + ', rings ' + j(w.rings) + ', buzzes ' + j(of(told, 'buzz').map(function (x) { return x.m; })) + ' ' + t.errors.join(' | '));
  } finally { await t.close(); }
  return out;
}
/** The end found while the page was hidden and its sound stopped (the bowl still to ring); then the shell's word, and back. */
async function endAfter(env, routes) {
  var t = await tenSeconds(env, routes), out = {};
  try {
    var E = await begun(t);
    await sleep(300);
    await t.eval(function () { window.__hide(true); return window.Hourglass.audio.ctx.suspend(); });
    await t.eval(function () { window.__jump(window.Hourglass.timer.rem + 8000); });
    await until(t, function () { return window.Hourglass.timer.state === 'done'; }, null, 4000);      // (the hidden page's clock finds the end)
    var away = await t.eval(function () { return { state: window.Hourglass.timer.state, ctx: window.Hourglass.audio.ctx.state, rings: window.Hourglass.debug.rings, asked: window.__bowl.length }; });
    var took = await t.eval(function (e) { var r = window.Hourglass.shell.endSignalled(e); window.__hide(false); return r; }, E);
    await until(t, function () { return window.Hourglass.audio.ctx.state === 'running'; }, null, 5000);
    await sleep(1800);
    var w = await t.eval(function () {
      var A = window.Hourglass.audio;
      return { heard: window.__bowl.filter(function (b) { return b.ctx === 'running'; }), rings: window.Hourglass.debug.rings, state: window.Hourglass.timer.state, ringing: A._bowls.length, ctx: A.ctx.state };
    });
    out.after = res('END: an end signalled by the shell leaves the bowl silent on return: found while away with the sound stopped (its bowl still to ring, its rings due), then the shell\'s word, then back: no bowl is asked for once the sound runs, none rings, and the rings are gone',
      away.state === 'done' && away.ctx === 'suspended' && !!away.rings && took === true && w.state === 'done' && w.ctx === 'running' && w.heard.length === 0 && w.ringing === 0 && w.rings === null && t.errors.length === 0,
      'away: ' + j(away) + '; the call gave ' + took + '; back: bowls asked for with the sound running ' + j(w.heard) + ', ringing ' + w.ringing + ', rings ' + j(w.rings) + ' ' + t.errors.join(' | '));
  } finally { await t.close(); }
  return out;
}

/** The end found in view, the sound running and When time is up as it comes (Once): the bowl rings; then the shell's word. */
async function endFound(env, routes) {
  var t = await tenSeconds(env, routes, true), out = {};
  function now() { return t.eval(function () { var A = window.Hourglass.audio; return { state: window.Hourglass.timer.state, ctx: A.ctx.state, asked: window.__bowl.length, ringing: A._bowls.length, rings: window.Hourglass.debug.rings }; }); }
  try {
    var E = await begun(t);
    await toward(t, 700);
    await until(t, function () { return window.Hourglass.timer.state === 'done'; }, null, 5000);
    await sleep(1200);                 // (the bowl sounds 0.75 s after the end)
    var a = await now(), took = await t.eval(function (e) { return window.Hourglass.shell.endSignalled(e); }, E), b = await now();
    out.found = res('END: an end found in view with the sound running and When time is up as it comes (Once) rings its bowl; signalled by the shell then, no bowl is left ringing',
      a.state === 'done' && a.ctx === 'running' && a.asked === 1 && a.ringing === 1 && a.rings === null && took === true && b.ringing === 0 && b.state === 'done' && t.errors.length === 0,
      j(a) + ', the call gave ' + took + ', then ' + j(b) + ' ' + t.errors.join(' | '));
  } finally { await t.close(); }
  return out;
}
/** A page that still runs at the end, hidden (a shell that keeps it running): the shell's word in the last 2 s before the end. */
async function endAhead(env, routes) {
  var t = await tenSeconds(env, routes), out = {};
  try {
    var E = await begun(t);
    await toward(t, 1500);
    var n0 = (await log(t)).length;
    var r = await t.eval(function (e) { window.__hide(true); return { took: window.Hourglass.shell.endSignalled(e), before: e - Date.now(), state: window.Hourglass.timer.state }; }, E);
    await until(t, function () { return window.Hourglass.timer.state === 'done'; }, null, 5000);
    await sleep(1200);
    var told = (await log(t)).slice(n0), w = await t.eval(function () { return { bowl: window.__bowl.length, rings: window.Hourglass.debug.rings, state: window.Hourglass.timer.state, ringing: window.Hourglass.audio._bowls.length }; });
    out.ahead = res('END: a page that still runs at the end, hidden, told of it by the shell in the last 2 s before it: the word is taken, and the page finds the end in silence: done, no bowl, no rings, no buzz',
      r.took === true && r.before > 0 && r.state === 'running' && w.state === 'done' && w.bowl === 0 && w.ringing === 0 && w.rings === null && of(told, 'buzz').length === 0 &&
      of(told, 'session').some(function (x) { return x.m.state === 'done'; }) && t.errors.length === 0, j(r) + ' then ' + j(w) + ', buzzes ' + of(told, 'buzz').length + ' ' + t.errors.join(' | '));
  } finally { await t.close(); }
  return out;
}

/* ---------------------------------------------------------------------------------------------- */
/* CALLS: what the shell calls */
/** The browser's light or dark setting as the test sets it (window.__light), and no event when it turns: a phone's may not reach a sleeping page. */
function silentScheme(a) {
  (window.__shellInit = SHELL_INIT)(a);
  var real = window.matchMedia.bind(window);
  window.__light = false;
  window.matchMedia = function (q) {
    if (q !== '(prefers-color-scheme: light)') return real(q);
    return { get matches() { return window.__light; }, addEventListener: function () {}, addListener: function () {} };
  };
}
async function callsCase(env, routes, c) {
  var st = {}; st[KEY] = { background: 'system' };
  var t = await env.open(opts({ routes: routes }, { storage: st, init: new Function('a', silentScheme.toString().replace('SHELL_INIT', '(' + shellInit + ')') + '\nsilentScheme(a);') })), out = {};
  try {
    await sleep(600);
    await t.eval(function () {
      var Hg = window.Hourglass, A = Hg.audio, c = window.__calls = { hold: 0, reset: 0 }, hold = A.hold, reset = Hg.motion.reset;
      A.hold = function () { c.hold++; return hold.apply(A, arguments); };
      Hg.motion.reset = function () { c.reset++; return reset.apply(Hg.motion, arguments); };
      A.unlock(); Hg.start();
    });
    await until(t, function () { return window.Hourglass.audio.ctx && window.Hourglass.audio.ctx.state === 'running'; }, null, 4000);
    await sleep(300);
    await t.eval(function () { window.Hourglass.flipNow(false); });
    await sleep(500);
    // wentAway, the page still in view as far as the browser says: a turn under way is set down, the session saved and told
    var a = await turn(t, function () {
      var Hg = window.Hourglass, was = Hg.flip.active, h0 = window.__calls.hold, r = Hg.shell.wentAway();
      var saved = JSON.parse(localStorage.getItem('hourglass.session.v1') || 'null');
      return { r: r, was: was, turning: Hg.flip.active, hold: window.__calls.hold - h0, savedAt: saved ? saved.at : 0, savedRem: saved ? saved.rem : -1, hidden: document.hidden };
    });
    var sa = of(a.told, 'session'), la = sa.length ? sa[sa.length - 1].m : {};
    out.away = res('CALLS: wentAway() does what the page does when it is hidden, though the browser has not said so: a turn under way is set down at once, the sound held, the session saved, and the shell told the glass\'s last word in that turn (running, not held, the page\'s own end), though a second has not passed since it was last told',
      a.got.r === true && a.got.was && !a.got.turning && a.got.hold >= 1 && !a.got.hidden && near(a.got.savedAt, a.now, 5) && near(a.got.savedRem, a.rem, 2) &&
      sa.length >= 1 && la.state === 'running' && la.held === false && near(la.endsAt, a.tick + a.rem, 5),
      j(a.got) + '; told ' + j(sa.map(function (x) { return [x.m.state, x.m.held, x.m.endsAt]; })) + ', the page\'s end ' + Math.round(a.tick + a.rem));
    if (c && c.stop === 'away') return out;
    var twice = await t.eval(function () { var S = window.Hourglass.shell; return [S.wentAway(), S.cameBack(), S.cameBack()]; });

    // cameBack, where the browser's own event does not come: hidden and its sound stopped, then in view again with no event
    await t.eval(function () { window.__hide(true); return window.Hourglass.audio.ctx.suspend(); });
    await sleep(300);
    await t.eval(function () { window.__hide(false, true); });
    await sleep(500);
    var b0 = await t.eval(function () { return { ctx: window.Hourglass.audio.ctx.state, reset: window.__calls.reset }; });
    var b = await turn(t, function () {
      // (Match phone: the phone's setting turned while the app was away, and no event said so)
      var was = document.documentElement.getAttribute('data-look') === 'light';
      window.__light = !was;
      var r = window.Hourglass.shell.cameBack();
      return { r: r, reset: window.__calls.reset, was: was, light: document.documentElement.getAttribute('data-look') === 'light' };
    });
    var ran = await until(t, function () { return window.Hourglass.audio.ctx.state === 'running'; }, null, 3000);
    out.back = res('CALLS: cameBack() does what the page does when it is shown again, where the browser\'s own event did not come: the clock\'s return (the sensors\' history dropped, once)',
      b.got.r === true && b.got.reset === b0.reset + 1, 'motion.reset ' + b0.reset + ' -> ' + b.got.reset);
    out.look = res('CALLS: ... Match phone\'s look looked at again in that turn (the phone\'s setting had turned, with no event: the other look, and the shell told it once)',
      b.got.light === !b.got.was && of(b.told, 'look').length === 1 && of(b.told, 'look')[0].m.look === (b.got.was ? 'dark' : 'light'),
      'light ' + b.got.was + ' -> ' + b.got.light + ', told ' + j(of(b.told, 'look').map(function (x) { return x.m.look; })));
    out.sound = res('CALLS: ... and the sound brought back: its context, stopped while the page was away and still stopped in view, runs again',
      b0.ctx === 'suspended' && ran, 'the context ' + b0.ctx + ' before the call, ' + (ran ? 'running' : 'NOT running') + ' after');
    out.twice = res('CALLS: said twice, or back with nothing to come back from, each is taken and breaks nothing', j(twice) === j([true, true, true]) && t.errors.length === 0, j(twice) + ' ' + t.errors.join(' | '));

    // interruptionEnded: the sound alone
    await t.eval(function () { window.__hide(true); return window.Hourglass.audio.ctx.suspend(); });
    await sleep(300);
    await t.eval(function () { window.__hide(false, true); });
    await sleep(400);
    var c0 = await t.eval(function () { return { ctx: window.Hourglass.audio.ctx.state, reset: window.__calls.reset }; });
    var c = await turn(t, function () { return { r: window.Hourglass.shell.interruptionEnded(), reset: window.__calls.reset }; });
    var ran2 = await until(t, function () { return window.Hourglass.audio.ctx.state === 'running'; }, null, 3000);
    out.interruption = res('CALLS: interruptionEnded() asks the sound to run again, and nothing else: its context, stopped, runs; the clock\'s return is not done',
      c0.ctx === 'suspended' && c.got.r === true && ran2 && c.got.reset === c0.reset, 'the context ' + c0.ctx + ' -> ' + (ran2 ? 'running' : 'NOT running') + '; motion.reset ' + c0.reset + ' -> ' + c.got.reset);

    // quickAction: a pattern set and running, then the quick action's 15 minutes
    await t.eval(function () { window.Hourglass.choosePattern('pomodoro'); });
    await sleep(1400);
    await t.eval(function () { window.Hourglass.start(); });
    await sleep(300);
    var q0 = await t.eval(function () { return { state: window.Hourglass.timer.state, rest: window.Hourglass.seq.rest }; });
    var q = await turn(t, function () { return window.Hourglass.shell.quickAction(900000); });
    await sleep(1500);
    var q1 = await t.eval(function (key) {
      var Hg = window.Hourglass, T = Hg.timer, s = JSON.parse(localStorage.getItem(key) || '{}');
      return { state: T.state, dur: T.durationMs, rem: T.rem, rest: Hg.seq.rest, saved: [s.durationMs, s.restMs, s.rounds, s.longMs, s.pattern], lit: (document.querySelector('.pill[aria-checked="true"]') || {}).textContent || '' };
    }, KEY);
    out.quick = res('CALLS: quickAction(900000) on a running pattern: a new plain glass of 15 minutes, waiting for Start, as a launch at "./?t=900" gives: no rest, no rounds, no long break, no pattern, saved so, its pill lit',
      q0.state === 'running' && q0.rest === 300000 && q.got === true && q1.state === 'idle' && q1.dur === 900000 && q1.rem === 900000 && q1.rest === 0 &&
      j(q1.saved) === j([900000, 0, 1, 0, '']) && /^15/.test(q1.lit),
      'before ' + j(q0) + '; the call gave ' + q.got + '; after ' + j(q1));
    var bad = await t.eval(function () {
      var S = window.Hourglass.shell, T = window.Hourglass.timer;
      var got = [S.quickAction('900000'), S.quickAction(NaN), S.quickAction(), S.quickAction(null), S.quickAction(9999), S.quickAction(5999001), S.quickAction(Infinity)];
      return { got: got, dur: T.durationMs, state: T.state };
    });
    out.refused = res('CALLS: quickAction with a length that is no number, or under 10 s or over 99:59, is refused, and the glass is left as it is',
      j(bad.got) === j([false, false, false, false, false, false, false]) && bad.dur === 900000 && bad.state === 'idle' && t.errors.length === 0, j(bad) + ' ' + t.errors.join(' | '));
  } finally { await t.close(); }
  return out;
}

/* ---------------------------------------------------------------------------------------------- */
/* TOLD: the look, the settings, the haptics */
async function toldCase(env, routes, c) {
  var t = await env.open(opts({ routes: routes })), out = {};
  function lastIs(list, text) { return list.length > 0 && list[list.length - 1].m.json === text; }
  try {
    await sleep(1500);                                   // (the launch's saves told, the second a second after the first)
    var boot = await log(t), lk = of(boot, 'look'), kp = of(boot, 'settings');
    var saved = await t.eval(function (key) { return localStorage.getItem(key); }, KEY);
    out.look = res('TOLD: the look is told at the launch, once: dark, and the page\'s colour', lk.length === 1 && lk[0].m.look === 'dark' && lk[0].m.background === '#0b0c0e', j(lk.map(function (x) { return x.m; })));
    var l2 = await turn(t, function () { document.getElementById('btn-look').click(); }), lt = of(l2.told, 'look');
    out.relook = res('TOLD: ... and at a change, once, in its turn: the moon button gives light, and the paper\'s colour', lt.length === 1 && lt[0].m.look === 'light' && lt[0].m.background === '#f3f0ea', j(lt.map(function (x) { return x.m; })));
    out.kept = res('TOLD: the settings are told at the launch as the store wrote them: the last told is the text in the page\'s storage, byte for byte (at most two at a launch, a second apart)',
      kp.length <= 2 && lastIs(kp, saved) && (kp.length < 2 || kp[1].t - kp[0].t >= 950), kp.length + ' told; the last ' + (lastIs(kp, saved) ? 'is' : 'is NOT') + ' the saved text');
    if (c && c.stop === 'kept') return out;
    // a save that was not written is not told
    await sleep(1100);                                   // (the change of look's own save told meanwhile)
    var n1 = (await log(t)).length;
    var nw = await t.eval(function (key) {
      var set = Storage.prototype.setItem, was = localStorage.getItem(key);
      Storage.prototype.setItem = function (k) { if (k === key) throw new Error('full'); return set.apply(this, arguments); };
      document.getElementById('opt-ends').click();
      Storage.prototype.setItem = set;
      return { same: localStorage.getItem(key) === was };
    }, KEY);
    await sleep(1200);
    var un = of((await log(t)).slice(n1), 'settings');
    out.unwritten = res('TOLD: a save the storage refused is not told: the shell keeps what the page last wrote', nw.same && un.length === 0, un.length + ' told, the storage ' + (nw.same ? 'as it was' : 'CHANGED'));
    if (c && c.stop === 'unwritten') return out;

    // the haptics: a tap's pattern, to the shell alone
    var z = await turn(t, function () { document.getElementById('btn-mute').click(); return window.__vib.length; }), zb = of(z.told, 'buzz');
    out.buzz = res('TOLD: a tap that ticks asks the shell for its pattern, once ([8] for the mute button), and the page vibrates nothing itself', zb.length === 1 && j(zb[0].m.pattern) === '[8]' && !('endAt' in zb[0].m) && z.got === 0,
      j(zb.map(function (x) { return x.m; })) + ', navigator.vibrate called ' + z.got + ' times');
    await sleep(120);
    var many = await turn(t, function () { for (var i = 0; i < 10; i++) document.getElementById('btn-mute').click(); });
    await sleep(120);
    var one = await turn(t, function () { document.getElementById('btn-mute').click(); });
    out.rate = res('TOLD: ten taps in one turn ask for one buzz (at most one in 50 ms; the rest are dropped, not kept), and a tap 120 ms later for its own',
      of(many.told, 'buzz').length === 1 && of(one.told, 'buzz').length === 1, of(many.told, 'buzz').length + ' for the ten, ' + of(one.told, 'buzz').length + ' for the one after');

    // the settings: a slider saves at every step
    var n0 = (await log(t)).length;
    await t.eval(function () {
      var v = document.getElementById('volume'), i = 0;
      return new Promise(function (done) {
        (function step() {
          v.value = String(30 + i); v.dispatchEvent(new Event('input', { bubbles: true }));
          if (++i < 30) setTimeout(step, 10); else done();
        })();
      });
    });
    await sleep(1300);
    var sl = of((await log(t)).slice(n0), 'settings'), now = await t.eval(function (key) { return localStorage.getItem(key); }, KEY);
    out.slide = res('TOLD: a slider moved through 30 steps in a third of a second saves 30 times and tells the shell twice at most, a second apart, the last the text in the page\'s storage (the volume 0.59)',
      sl.length <= 2 && lastIs(sl, now) && JSON.parse(now).volume === 0.59 && (sl.length < 2 || sl[1].t - sl[0].t >= 950),
      sl.length + ' told' + (sl.length > 1 ? ', ' + Math.round(sl[1].t - sl[0].t) + ' ms apart' : '') + '; the last ' + (lastIs(sl, now) ? 'is' : 'is NOT') + ' the saved text');
    // one held back is told as the page goes
    await sleep(800);                                    // (a second and more since the slider's last: the first press is told at once, and the second is the one held back)
    await t.eval(function () { document.getElementById('opt-ends').click(); });
    await sleep(100);
    var g = await turn(t, function () {
      function told() { return window.__shell.filter(function (x) { return x.m.type === 'settings'; }); }
      document.getElementById('opt-ends').click();                                        // (held back: the last was told under a second ago)
      var held = told().length;
      window.__hide(true);
      var after = told();
      return { held: held, told: after.length, last: after.length > 0 && after[after.length - 1].m.json === localStorage.getItem('hourglass.settings.v1') };
    });
    await t.eval(function () { window.__hide(false); });
    out.going = res('TOLD: a save held back (the last was told under a second before) is told as the page goes away, in that turn: the shell has the last text before the page stops',
      g.got.told === g.got.held + 1 && g.got.last, j(g.got));

    // Haptics off: nothing is asked
    await t.eval(function () { document.getElementById('opt-haptics').click(); });
    await sleep(120);
    var off = await turn(t, function () { document.getElementById('btn-mute').click(); return window.Hourglass.audio.muted; });
    out.off = res('TOLD: with Haptics off no buzz is asked of the shell', of(off.told, 'buzz').length === 0, of(off.told, 'buzz').length + ' asked');
    var all = await log(t), bad = formProblems(all);
    out.form = res('TOLD: every message of this run (' + all.length + ') is of the contract\'s form: its type, v 1, the fields the contract names and no other; no page or console errors',
      bad.length === 0 && t.errors.length === 0, bad.slice(0, 3).join(' | ') + ' ' + t.errors.join(' | '));
  } finally { await t.close(); }
  // an iPhone's shape (a touch screen, no navigator.vibrate): no switch is laid over the controls, and a tap still asks the shell
  var p = await env.open(opts({ routes: routes, noVibrate: true }));
  try {
    await sleep(400);
    var ph = await turn(p, function () {
      document.getElementById('btn-mute').click();
      return { labels: document.querySelectorAll('.haptic').length, vibrate: typeof navigator.vibrate, touch: 'ontouchstart' in window || navigator.maxTouchPoints > 0 };
    });
    out.phone = res('TOLD: on an iPhone\'s shape (a touch screen, no navigator.vibrate) no switch is laid over any control, and a tap asks the shell for its buzz',
      ph.got.labels === 0 && ph.got.vibrate === 'undefined' && ph.got.touch && of(ph.told, 'buzz').length === 1 && p.errors.length === 0, j(ph.got) + ', buzzes ' + of(ph.told, 'buzz').length + ' ' + p.errors.join(' | '));
  } finally { await p.close(); }
  return out;
}

/* ---------------------------------------------------------------------------------------------- */
/* RELOAD: the page loads itself again with a save held back */
/** Kept over the reload (sessionStorage): every settings message, and each pagehide, in the order they came, with the load they came in. */
function reloadInit() {
  var post = window.webkit.messageHandlers.hourglass, was = post.postMessage, load = +(sessionStorage.getItem('__loads') || 0) + 1;
  sessionStorage.setItem('__loads', String(load));
  function keep(what) { var l = JSON.parse(sessionStorage.getItem('__kept') || '[]'); l.push([load, what]); sessionStorage.setItem('__kept', JSON.stringify(l)); }
  post.postMessage = function (m) { if (m.type === 'settings') keep(m.json); return was.call(post, m); };
  // (before the page's own listeners, so what the page tells as it hides comes after the mark)
  window.addEventListener('pagehide', function () { keep('pagehide'); });
}
async function reloadCase(env, routes) {
  var t = await env.open(opts({ routes: routes })), out = {};
  try {
    // (the page is open with its stub already: the log is laid over it for the next load, which is the one looked at)
    await t.context.addInitScript(reloadInit);
    await t.reload();
    await sleep(2600);                                   // (the launch's saves told, and more than a second since the last)
    var a = await t.eval(function (key) {
      document.getElementById('opt-ends').click();                                        // told at once
      var first = localStorage.getItem(key), n0 = JSON.parse(sessionStorage.getItem('__kept')).length;
      document.querySelector('#shapes [data-shape="delta"]').click();                     // (only looked at: nothing saved)
      document.getElementById('shape-use').click();                                       // saved within the second, and the page loads itself again
      return { first: first, second: localStorage.getItem(key), n0: n0, n1: JSON.parse(sessionStorage.getItem('__kept')).length };
    }, KEY);
    var came = await until(t, function () { return sessionStorage.getItem('__loads') === '2' && !!window.Hourglass; }, null, 8000);
    await sleep(600);
    var kept = await t.eval(function () { return JSON.parse(sessionStorage.getItem('__kept')); });
    var old = kept.filter(function (k) { return k[0] === 1; }).map(function (k) { return k[1]; }), hid = old.indexOf('pagehide'), next = kept.filter(function (k) { return k[0] === 2; });
    var told = old.map(function (x, i) { return x === a.second ? i : -1; }).filter(function (i) { return i >= 0; });
    var says = 'loaded again ' + came + '; in the tap\'s turn ' + (a.n1 - a.n0) + '; told at ' + j(told) + ' of ' + old.length + ', pagehide at ' + hid + '; the new page told ' + next.length;
    out.held = res('RELOAD: a setting saved within a second of another, by the tap that makes the page load itself again (another shape used): the text held back is told in that turn, before the page hides, and exactly once; and it is the text the new page starts from',
      came && a.first !== a.second && JSON.parse(a.first).shape !== 'delta' && JSON.parse(a.second).shape === 'delta' && old[a.n0 - 1] === a.first && a.n1 === a.n0 + 1 && hid > 0 && told.length === 1 && told[0] < hid &&
      next.length > 0 && next[0][1] !== 'pagehide' && JSON.parse(next[0][1]).shape === 'delta' && t.errors.length === 0,
      says + ' ' + t.errors.join(' | '));
  } finally { await t.close(); }
  return out;
}

/* ---------------------------------------------------------------------------------------------- */
/* TIPS: a new install in the shell, where the first launch's tips show */
async function tipsCase(env, routes) {
  // nothing saved: a new install (every other page of this suite holds the save the harness seeds, and is shown no tip)
  var t = await env.open(opts({ routes: routes, tips: true }, { rawStorage: {} })), out = {};
  function count(n) { return until(t, function (n) { return window.__tips.length >= n; }, n, 9000); }
  function none() { return until(t, function () { var e = document.getElementById('tip'); return !e || e.hidden || !e.classList.contains('show'); }, null, 9000); }
  try {
    // the first tip is left to go by itself; the other three are sent off by a key that is an act and does nothing else here
    // (Escape, with no sheet open and out of Zen; Tab or a modifier alone would leave the tip where it is)
    var came = await count(1), went = came && await none();
    for (var n = 2; n <= 4 && went; n++) {
      if (!(await count(n))) break;
      await sleep(250);
      await t.page.keyboard.press('Escape');
      await none();
    }
    await sleep(1600);                                   // (a telling of the settings held back for its second; and no fifth tip)
    var all = await log(t), tips = await t.eval(function () { return window.__tips.slice(); });
    var saved = await t.eval(function (key) { return localStorage.getItem(key); }, KEY), has = saved ? JSON.parse(saved) : {};
    var bz = of(all, 'buzz'), ss = of(all, 'session'), kp = of(all, 'settings').map(function (x) { return { t: x.t, shown: JSON.parse(x.m.json).hintTips, json: x.m.json }; });
    var t0 = tips.length ? tips[0].t : Infinity, shownAt = kp.map(function (x) { return x.shown; }).indexOf(true);
    var due = shownAt < 0 ? kp : kp.slice(0, shownAt), after = shownAt < 0 ? [] : kp.slice(shownAt);
    var says = tips.length + ' tips (' + tips.map(function (x) { return j(x.text); }).join(', ') + ')';
    out.quiet = res('TIPS: on a new install in the store app the four tips show and go, the first by itself and the others at a key, and the shell is asked for no buzz: a tip is words, and no tap (Haptics on)',
      tips.length === 4 && has.haptics === true && bz.length === 0, says + '; ' + bz.length + ' buzzes asked' + (bz.length ? ': ' + j(bz.slice(0, 3).map(function (x) { return x.m.pattern; })) : '') + ', Haptics ' + (has.haptics ? 'on' : 'OFF'));
    out.session = res('TIPS: ... and the session is told once, at the launch, as on any launch (a glass that waits, no end): no tip tells it again or changes what it says',
      tips.length === 4 && ss.length === 1 && ss[0].m.state === 'idle' && ss[0].m.endsAt === null && ss[0].t < t0, ss.length + ' told: ' + j(ss.map(function (x) { return x.m.state; })) + '; the first tip ' + Math.round(t0 - (ss[0] ? ss[0].t : 0)) + ' ms after the first');
    out.kept = res('TIPS: ... and the settings, told with hintTips false until the first tip shows, are told with it true from then on, as the store wrote them: the last told is the text in the page\'s storage; every message is of the contract\'s form, and no page or console errors',
      tips.length === 4 && due.length >= 1 && after.length >= 1 && after.every(function (x) { return x.shown === true; }) && after[0].t >= t0 - 500 && after[after.length - 1].json === saved && has.hintTips === true &&
      formProblems(all).length === 0 && t.errors.length === 0,
      due.length + ' told before with it false, ' + after.length + ' with it true' + (after.length ? ', the first ' + Math.round(after[0].t - t0) + ' ms from the first tip' : '') +
      '; the last ' + (after.length && after[after.length - 1].json === saved ? 'is' : 'is NOT') + ' the saved text ' + formProblems(all).slice(0, 2).join(' | ') + ' ' + t.errors.slice(0, 2).join(' | '));
  } finally { await t.close(); }
  return out;
}

/* ---------------------------------------------------------------------------------------------- */
/* THROWS: a handler that throws */
async function throwsCase(env, routes) {
  var st = {}, out = {}, why = '';
  st[KEY] = { durationMs: 10000, chime: true };
  var t = await env.open(opts({ routes: routes, handler: 'later' }, { storage: st }));
  try {
    await sleep(600);
    await watchBowl(t);
    var r = { state: '?', bowl: [], threw: 0, saved: false };
    try {
      await t.eval(function () { window.__throwNow = true; window.Hourglass.audio.unlock(); window.Hourglass.start(); });
      await sleep(400);
      await t.eval(function () { window.Hourglass.pause(); });
      await t.eval(function () { window.Hourglass.start(); document.getElementById('btn-look').click(); document.getElementById('btn-mute').click(); });
      await until(t, function () { return window.Hourglass.audio.ctx && window.Hourglass.audio.ctx.state === 'running'; }, null, 4000);
      await toward(t, 700);
      await until(t, function () { return window.Hourglass.timer.state === 'done'; }, null, 5000);
      await sleep(300);
      r = await t.eval(function (key) {
        return { state: window.Hourglass.timer.state, bowl: window.__bowl.map(function (b) { return b.delay; }), threw: window.__shell.threw,
                 saved: !!JSON.parse(localStorage.getItem(key) || 'null'), light: document.documentElement.getAttribute('data-look') === 'light' };
      }, SKEY);
    } catch (e) { why = String(e && e.message || e).split('\n')[0]; }
    out.runs = res('THROWS: a handler that throws at every message (six or more here) breaks nothing: the glass starts, pauses, runs out and asks for its bowl, the look changes, the session is saved, and no error leaves the page',
      !why && r.state === 'done' && j(r.bowl) === '[0.75]' && r.threw >= 6 && r.saved && r.light && t.errors.length === 0, j(r) + ' ' + why + ' ' + t.errors.slice(0, 2).join(' | '));
  } finally { await t.close(); }
  // from its first message: the page still starts (a plain page of the browser's, opened here so that a copy that cannot start is seen in 2.5 s)
  var ctx = await env.browser.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: 'block' }), errors = [];
  try {
    await ctx.addInitScript(shellInit, { handler: 'throws', native: NATIVE });
    for (var i = 0; i < routes.length; i++) await ctx.route(routes[i].url, routes[i].handler);
    var page = await ctx.newPage();
    page.on('pageerror', function (e) { errors.push(e && e.message); });
    await page.goto(env.url);
    await sleep(2500);
    var b = await page.evaluate(function () { return { started: !!window.Hourglass, threw: window.__shell.threw, note: !!document.getElementById('updating') }; });
    out.starts = res('THROWS: a page whose handler throws from its first message starts all the same', b.started && b.threw >= 3 && errors.length === 0, j(b) + ' ' + errors.slice(0, 2).join(' | '));
  } finally { await ctx.close(); }
  return out;
}

/* ---------------------------------------------------------------------------------------------- */
/* NOHANDLER: the web app */
var PAGE_GLOBALS = ['Hourglass', 'HourglassAudio', 'HourglassMotion', 'HourglassPhysics', 'HourglassSettings'];
async function nohandlerCase(env, routes) {
  var st = {}, out = {};
  st[KEY] = { durationMs: 10000, chime: true };
  var t = await env.open(opts({ routes: routes, handler: 'decoy', native: null }, { storage: st }));
  var w = await env.open(opts({ routes: [] }));                                       // (the same page with the handler: its handle, to compare)
  try {
    await sleep(600);
    await t.eval(function () { window.Hourglass.audio.unlock(); window.Hourglass.start(); });
    await sleep(400);
    await t.eval(function () { window.Hourglass.pause(); });
    await t.eval(function () { window.Hourglass.start(); document.getElementById('btn-look').click(); document.getElementById('btn-mute').click(); });
    await t.eval(function () { window.__hide(true); window.__hide(false); });
    await toward(t, 700);
    await until(t, function () { return window.Hourglass.timer.state === 'done'; }, null, 5000);
    await sleep(300);
    var r = await t.eval(function () {
      var S = window.__shell, before = window.__before, added = Object.getOwnPropertyNames(window).filter(function (k) { return before.indexOf(k) < 0; }).sort();
      return { state: window.Hourglass.timer.state, sent: S.length, leak: window.__leak || 0, toWindow: S.window, asked: S.asked.slice(0, 20),
               added: added, handle: Object.keys(window.Hourglass), native: window.Hourglass.native, onsave: window.HourglassSettings.onsave === null, vib: window.__vib };
    });
    var hw = await w.eval(function () { return Object.keys(window.Hourglass); });
    out.posts = res('NOHANDLER: without the handler nothing is posted through a run to the end (start, pause, a change of look, a tap, hidden and shown, the end): nothing to the stub, to any other handler or to the window; of window.webkit only the one handler is asked for, once (the one test)',
      r.state === 'done' && r.sent === 0 && r.leak === 0 && r.toWindow === 0 && j(r.asked) === j(['hourglass']), j({ state: r.state, sent: r.sent + r.leak, toWindow: r.toWindow, asked: r.asked }));
    out.haptics = res('NOHANDLER: ... the page\'s own haptics are used as ever (the end\'s five-part pattern among what it vibrates), and the store has no listener',
      r.vib.indexOf(j(END_BUZZ)) >= 0 && r.vib.indexOf('8') >= 0 && r.onsave, 'vibrated ' + r.vib.join(' ') + '; the store\'s onsave ' + (r.onsave ? 'null' : 'SET'));
    out.adds = res('NOHANDLER: ... and the page adds nothing beyond what the contract names: on window its five globals as ever, no native mode object of its own making; on its handle `native` (null here) and no `shell`, which is all the handle has more with the handler',
      j(r.added) === j(PAGE_GLOBALS) && r.native === null && r.handle.indexOf('native') >= 0 && r.handle.indexOf('shell') < 0 &&
      j(hw.filter(function (k) { return r.handle.indexOf(k) < 0; })) === j(['shell']) && r.handle.every(function (k) { return hw.indexOf(k) >= 0; }) && t.errors.length === 0,
      'added to window: ' + r.added.join(', ') + '; on the handle with the handler and not without: ' + j(hw.filter(function (k) { return r.handle.indexOf(k) < 0; })) + ' ' + t.errors.join(' | '));
  } finally { await t.close(); await w.close(); }
  return out;
}

/* ---- the controls ----------------------------------------------------------------------------- */
var SAVE_HOOK = '    if (shellPort) tellSession(false);                 // the store app: its shell is told too (The bridge)\n';
var TICK_HOOK = '    if (shellPort) tellSession(false);         // the store app: an end that has moved since it was last told (The bridge)\n';
var EVERY = '      if (!away && t - s.at < TELL_EVERY) return;\n';
var TIP_ON = '    tip.on = true;\n';       // (tipNext(): the tip shows from here)
var CONTROLS = {
  native: [
    { name: 'whose readNative takes a build of any type and settings of any text', checks: ['table', 'apart'], route: fault('app.js', [
      ['      if (typeof out.build !== \'string\' || !/^\\d{1,9}(\\.\\d{1,9}){0,2}$/.test(out.build)) return null;\n', ''],
      [' ||\n          plain.call(JSON.parse(out.settings)) !== \'[object Object]\')) return null;', ')) return null;']]) },
    { name: 'that hands on the shell\'s own object, unchecked', checks: ['read'], route: fault('app.js', [['      return Object.freeze(out);\n', '      return o;\n']]) }
  ],
  session: [
    { name: 'whose saveSession() does not tell the shell (the next frame\'s tick does)', checks: ['pause'], stop: 'resume', route: fault('app.js', [[SAVE_HOOK, '']]) },
    { name: 'that tells the shell no session, from saveSession() or from the tick', checks: ['boot', 'start', 'resume'], stop: 'resume', route: fault('app.js', [[SAVE_HOOK, ''], [TICK_HOOK, '']]) },
    { name: 'that tells only a change of state, of phase or of the glass (an end that only moves is told when the page goes)', checks: ['flip', 'side'], route: fault('app.js', [
      ['      if (held === s.held && Math.abs(time - s.time) <= TELL_SLACK) return;\n' + EVERY, '      if (!away) return;\n']]) }
  ],
  sand: [
    { name: 'that tells every end that has moved, however soon after the last', checks: ['pour'], stop: 'pour', route: fault('app.js', [[EVERY, '']]) },
    { name: 'whose tickClock() does not tell the shell', checks: ['paused'], route: fault('app.js', [[TICK_HOOK, '']]) }
  ],
  sequence: [
    { name: 'that leaves the turn after a rest out of the ends', checks: ['phases', 'gap'], route: fault('app.js', [
      ['      if (i & 1) t += turn;                                        // (a turn follows each rest but the last)\n', ''],
      ['      t = T.state === \'running\' ? Math.max(0, seq.gap + turn - T.lastTick) : turn;\n', '      t = 0;\n']]) },
    { name: 'that tells a paused sequence\'s phases', checks: ['paused'], stop: 'paused', route: fault('app.js', [['    if (going && seq.rest) sessionLeft(list);\n', '    if (seq.rest) sessionLeft(list);\n']]) }
  ],
  calls: [
    { name: 'whose calls do less (wentAway nothing, cameBack neither the return, the look nor the sound, interruptionEnded nothing, quickAction a glass that runs on and takes any number)',
      checks: ['away', 'back', 'look', 'sound', 'interruption', 'quick', 'refused'], route: fault('app.js', [
        ['  function wentAway() { comeOrGo(true); return true; }\n', '  function wentAway() { return true; }\n'],
        ['    comeOrGo(false);\n    if (settings.background === \'system\') showLook();\n    awareStep(false);                                  // (This month: the day may have changed)\n    audio._recover();\n    return true;\n', '    return true;\n'],
        ['  function interruptionEnded() { audio._recover(); return true; }\n', '  function interruptionEnded() { return true; }\n'],
        ['    if (typeof ms !== \'number\' || !(ms >= 10000 && ms <= 5999000)) return false;\n', '    if (typeof ms !== \'number\') return false;\n'],
        ['    setDuration(ms, 0, 1, false);\n', '    setDuration(ms, 0, 1);\n']]) },
    { name: 'that keeps the session\'s last word back as the page goes (told when its second is up)', checks: ['away'], stop: 'away', route: fault('app.js', [
      ['      shellFlush();                    // (the store app: its shell has the glass\'s last word before the page stops)\n', '']]) }
  ],
  told: [
    { name: 'that tells no look, every save, every buzz and Haptics off or on, and lays the iPhone\'s switches', checks: ['look', 'relook', 'slide', 'rate', 'off', 'phone'], route: fault('app.js', [
      ['    if (shellPort) tellLook(look);                     // the store app: its shell paints what lies around the page (The bridge)\n', ''],
      ['    if (keptTimer) return;\n    var wait = TELL_EVERY - (performance.now() - keptAt);\n    if (wait <= 0) settingsNow(); else keptTimer = setTimeout(settingsNow, wait);\n', '    settingsNow();\n'],
      ['    if (endAt === undefined && t - buzzAt < BUZZ_EVERY) return;\n', ''],
      ['    if (!settings.haptics) return;\n    if (shellPort) {', '    if (shellPort) {'],
      ['  var HAPTIC_TAPS = !shellPort && !navigator.vibrate', '  var HAPTIC_TAPS = !navigator.vibrate']]) },
    { name: 'that vibrates as well, sends no version, and tells nothing held back as the page goes', checks: ['buzz', 'form', 'going'], route: fault('app.js', [
      ['    if (shellPort) { tellBuzz(pattern, endAt); return; }', '    if (shellPort) tellBuzz(pattern, endAt);'],
      ['    msg.type = type; msg.v = CONTRACT;\n', '    msg.type = type;\n'],
      ['    tellSession(true);\n    settingsNow();\n', '    tellSession(true);\n']]) },
    { name: 'of app/settings.js that tells of a save whether it was written or not', checks: ['unwritten'], stop: 'unwritten', route: fault('app/settings.js', [
      ['      } catch (e) { return; }\n', '      } catch (e) { json = JSON.stringify(values || current); }\n']]) },
    { name: 'of app/settings.js that tells of no save', checks: ['kept'], stop: 'kept', route: fault('app/settings.js', [['if (typeof api.onsave === \'function\')', 'if (false)']]) }
  ],
  reload: [
    { name: 'that loads itself again and tells nothing held back first (it goes at pagehide)', checks: ['held'], route: fault('app.js', [
      ['    shellFlush();                                    // (the store app: its shell has the fade to take a save held back, which it hands to the new page)\n', '']]) }
  ],
  tips: [
    { name: 'whose tip ticks as it shows', checks: ['quiet'], route: fault('app.js', [[TIP_ON, '    tip.on = true; buzz(8);\n']]) },
    { name: 'whose first tip starts the glass', checks: ['session'], route: fault('app.js', [[TIP_ON, '    tip.on = true; if (tip.i === 0) start();\n']]) },
    { name: 'that does not keep that the tips were shown', checks: ['kept'], route: fault('app.js', [
      ['    if (!tipsKept()) { tip.due = false; return; }', '    if (false) { tip.due = false; return; }']]) }
  ],
  throws: [
    { name: 'whose message to the shell is not guarded', checks: ['runs', 'starts'], route: fault('app.js', [
      ['    try { shellPort.postMessage(msg); } catch (e) { /* (nothing to do: the page runs on as the web app does) */ }\n', '    shellPort.postMessage(msg);\n']]) }
  ],
  nohandler: [
    { name: 'that does not test for the handler (a port is made where there is none)', checks: ['posts', 'haptics', 'adds'], route: fault('app.js', [
      ['  } catch (e) { shellPort = null; }\n', '  } catch (e) { shellPort = null; }\n  shellPort = { postMessage: function () { window.__leak = (window.__leak || 0) + 1; } };\n']]) }
  ]
};
var END_CONTROLS = {
  plain: [{ name: 'that takes any end for the one the shell signalled', checks: ['other'], route: fault('app.js', [
    ['  function shellSignalled(at) { return shellEnd > 0 && Math.abs(at - shellEnd) <= END_SLACK; }\n', '  function shellSignalled(at) { return shellEnd > 0; }\n']]) },
          { name: 'that gives the end\'s buzz no time', checks: ['done'], route: fault('app.js', [['    if (endAt !== undefined) msg.endAt = Math.round(endAt);\n', '']]) }],
  before: [{ name: 'whose finish() does not ask whether the shell signalled the end', checks: ['before'], route: fault('app.js', [
    ['    var told = shellSignalled(bowlEnd - BOWL_AT);\n', '    var told = false;\n']]) }],
  after: [{ name: 'whose endSignalled() stops nothing of an end already found', checks: ['after'], route: fault('app.js', [
    ['    if (T.state === \'done\' && shellSignalled(bowlEnd - BOWL_AT)) { ringsStop(true); audio.stopChime(); }\n', '']]) }],
  found: [{ name: 'whose endSignalled() stops nothing of an end already found', checks: ['found'], route: fault('app.js', [
    ['    if (T.state === \'done\' && shellSignalled(bowlEnd - BOWL_AT)) { ringsStop(true); audio.stopChime(); }\n', '']]) },
          { name: 'whose endSignalled() ends the rings and leaves the bowl', checks: ['found'], route: fault('app.js', [
    ['{ ringsStop(true); audio.stopChime(); }\n', '{ ringsStop(true); }\n']]) }],
  ahead: [{ name: 'whose endSignalled() refuses every time still to come', checks: ['ahead'], route: fault('app.js', [
    ['!(at > 0) || at > Date.now() + END_SLACK)', '!(at > 0) || at > Date.now())']]) }]
};
var ANEW_CONTROLS = [
  { name: 'that tells the old glass\'s time left while the new one is made', checks: ['anew'], stop: 'anew', route: fault('app.js', [
    ['(glassComing() ? sessionWhole() : sessionLeft(null))', 'sessionLeft(null)']]) },
  { name: 'that forgets the length chosen while a glass is poured', checks: ['twice'], stop: 'twice', route: fault('app.js', [
    ['sweep.phase === 2 && !sweep.redo)', 'sweep.phase === 2)']]) },
  { name: 'whose clock is not held through the cross-fade', checks: ['fade'], route: fault('app.js', [
    ['return !!sweep || resetting || (', 'return !!sweep || (']]) }
];

/* ---- the run ---------------------------------------------------------------------------------- */
(async function main() {
  var s = new H.Suite('app-bridge');
  var env = await H.start();
  var only = env.args.only ? env.args.only.split(',') : null;
  env.args.nocontrol = process.argv.indexOf('--nocontrol') > 0;
  function wanted(name) { return !only || only.indexOf(name) >= 0; }
  try {
    if (wanted('native')) await group(s, env, 'native', nativeCase, CONTROLS.native);
    if (wanted('session')) {
      await group(s, env, 'session', sessionCase, CONTROLS.session);
      await group(s, env, 'session', anewCase, ANEW_CONTROLS);
    }
    if (wanted('sand')) await group(s, env, 'sand', sandCase, CONTROLS.sand);
    if (wanted('sequence')) await group(s, env, 'sequence', sequenceCase, CONTROLS.sequence);
    if (wanted('end')) {
      await group(s, env, 'end', endPlain, END_CONTROLS.plain);
      await group(s, env, 'end', endBefore, END_CONTROLS.before);
      await group(s, env, 'end', endAfter, END_CONTROLS.after);
      await group(s, env, 'end', endFound, END_CONTROLS.found);
      await group(s, env, 'end', endAhead, END_CONTROLS.ahead);
    }
    if (wanted('calls')) await group(s, env, 'calls', callsCase, CONTROLS.calls);
    if (wanted('told')) await group(s, env, 'told', toldCase, CONTROLS.told);
    if (wanted('reload')) await group(s, env, 'reload', reloadCase, CONTROLS.reload);
    if (wanted('tips')) await group(s, env, 'tips', tipsCase, CONTROLS.tips);
    if (wanted('throws')) await group(s, env, 'throws', throwsCase, CONTROLS.throws);
    if (wanted('nohandler')) await group(s, env, 'nohandler', nohandlerCase, CONTROLS.nohandler);
  } catch (e) {
    s.check('no exception', false, e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : String(e));
  } finally {
    await env.close();
  }
  s.done();
})();
