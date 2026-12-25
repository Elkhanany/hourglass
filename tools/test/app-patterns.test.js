/*
 * Patterns (1.25.0): the Patterns pill, its sheet and cards, the light of a pattern, the standing
 * rest and the long break.
 *
 * The Patterns pill comes after the six quick pills and Custom (on a phone's bar on a line of its own under them); its sheet lists nine named patterns
 * in two groups (Focus, Calm), each row with a "?" that unfolds a card (one at a time; a press holds
 * it under its row, a mouse or pen resting on the "?" shows it over the list and leaving takes it
 * away; Esc folds it before it closes the sheet). Choosing a row sets the glass as that row and
 * saves "pattern"; setting the glass any other way ends it. A Calm pattern lights the breathing
 * light at its own pace, Quiet sit keeps it off; the person's own breathing switch and pace are
 * never written by a pattern.
 *
 *  FIT       the bar (six pills, Patterns, Custom) whole with no scroll at 320 to 1280 px, both
 *            looks, with and without a current pattern, the quick durations as they come and long;
 *            "25·5 ×4+15" above 340 px, "25·5 ×4+" at 320; the longest with a long break.
 *  PILL      the pill's place, name, glyph-and-ring when a pattern is current, its word on every bar (in the
 *            row on the widest, on a line of its own on a phone's);
 *            the glyph a rhythm on two levels, 18 to 20 px, in the bar's own stroke.
 *  MENU      the sheet: the rows, figures, lengths and spoken names (the breath) as typed, the group
 *            notes, every card folded. CARDS: the source line 4.5 to 1 or more in both looks.
 *  Q         a "?": opens its card, folds the other, a press again folds it; aria-expanded; each
 *            "?" alone in its whole 44 x 44 px square.
 *  HOVER     a mouse or pen resting on a "?" (220 ms) shows its card, leaving takes it away, a press
 *            holds it; a finger's tap is a press. Over the list: nothing moves, a pinned card stays,
 *            down every "?" each its own, wholly in the sheet, no fade under Reduce Motion.
 *  ESC       Esc folds an open card first (the focus on its "?"), then closes the sheet.
 *  SCROLL    a card opened by a press low in the sheet is brought into view.
 *  CHOOSE    a row sets the glass, the rest, the rounds, the long break and "pattern"; on a running
 *            glass the new one waits.
 *  KEEP      what ends a pattern: a quick pill, Custom, Tune's breathing for a Calm one, a preset,
 *            a launch with a glass no longer that pattern's.
 *  UNTOUCHED choosing never writes the person's breathing switch or pace.
 *  LIGHT     a Calm pattern lights the light at its pace; Quiet sit keeps it off; parts changed on a
 *            light already breathing begin again.
 *  SIGH      the physiological sigh's three parts: half a breath in, the rest of it, a long out.
 *  PACES     calm, box and deep as recorded from 9426982, part by part (the three paces unchanged).
 *  BEGIN     a light begun mid-cycle: the person's paces back-dated by the parts before the first
 *            out-breath; a pattern's light at its glass's own time.
 *  HALF      .half: three quarters of the light, scaled 1.07; no scale under Reduce Motion.
 *
 * The standing rest and the long break:
 *
 * From 1.25.0 a work phase that runs out rings the soft bowl and its rest begins at once: the glass
 * stands with its sand below, the neck shut, and only the clock counts the rest. When the rest runs
 * out the bowl rings and the glass turns itself over into the next work; the last rest (or the long
 * break) ends the sequence with the completion bowl. In a rest no sand is poured, a Flip, a hand turn
 * or the phone's turn is back to work, running (in the last rest: round 1 again, no completion bowl;
 * paused where Pause was pressed while it turned, or the phone turned a paused rest over), and the
 * phone laid on its side does not stop its clock. A sequence may end with a long break in
 * place of its last rest. Until 1.25.0 the glass turned itself over after a work too, and ran the
 * rest as sand.
 *
 *  STAND     a watched work end: one soft bowl, the rest at once (no gap, no turn), its grains above
 *            gone within 1.5 s and the neck shut, the readout counting the rest; at its end the bowl,
 *            the gap, the turn and the next work, its sand above.
 *  POUR      in a rest a hold pours nothing and says "Resting until the next round", once a hold.
 *  FLIPREST  the Flip button in a rest, running and paused, and in the last rest; the phone's turn;
 *            a hand turn past half a turn and back keeps the rest's time; the readout's roll.
 *  SIDE      the phone on its side: in a rest the clock counts, in a work it stands (as ever).
 *  LONG      a long break: "25·5 ×4+15", spoken ", then a long break of 15 minutes", "Long break",
 *            its length, the completion bowl at its end.
 *  CUSTOM-H  Custom's sheet keeps its height with rest Off, rest at one round and at four; the Long
 *            break row cannot be set at one round, and says "with 2 rounds or more" then; Set writes
 *            the long break only with two or more.
 *  AWAY      hidden through a work end, a rest end, and both: the phase, the sand, the time (to 50
 *            ms), the turns, one bowl, the toast once.
 *  LEGACY    sessions saved by 1.23.0, (a) to (h) (spec 7.6).
 *  TOASTS    "Resting. Flip to start the next round" once a page load, again after a reload.
 *  RM        Reduce Motion: no fade at a work's end, the fade at a rest's end as before.
 *  SOFT      the sound of a rest in the app (Softer): the ambience's soft path follows the glass
 *            standing for its rest, and is exactly as it was again once the next work has begun.
 *  END       the end of a sequence's last rest: the dry water never comes back above where it was at
 *            the end while the ambience recedes under the bowl (Softer and Birds, shown and hidden, a
 *            long break, and past the moment the rest's sound ends); the next Start or a reset brings
 *            the rest's gains back to exactly 0.
 *  HIDDEN    hidden a second before a work's end (no frames): the softening is scheduled for that
 *            end and the return for the rest's end (no settle); the interval's calls add nothing;
 *            shown again and paused in the rest, the sound stays at the rest's level.
 *  BIRDS     Tune's "During a rest": Softer | Birds, saved and told; the birds are never made at a launch,
 *            made at the Start of a sequence with Birds chosen, and let go with Softer. A running
 *            sequence found at a launch: no birds before a touch, and after one they play in its rest
 *            (heard above 1.5 kHz). Birds pressed in Tune is heard for about 8 s, the water as it was,
 *            then kept silent for the glass's rest, and let go with it (a quick duration); Softer ends
 *            it. With no water the Ambience level row is there while Birds is chosen and the glass has
 *            a rest.
 *
 * The fix round's timing (against 84f5fe1's app.js, 1.25.0 before it, where that shows the fault, and
 * against one change that undoes the fix):
 *
 *  TURN-REST Pause pressed while the Flip turns a running rest over: the next work, paused. The phone
 *            turned over in a paused rest: the next work, paused (the last rest: round 1, paused, no
 *            completion bowl); in a running rest: running, as before.
 *  WISH      a pattern chosen 150 or 600 ms after a quick pill on a running glass (and under Reduce
 *            Motion): the new glass waits, the latest wish.
 *  IN-STEP   a pattern's light keeps to its glass: at the start, after a reload, a pause, a time
 *            hidden and a turn; Box ends as its breath out ends, 4-7-8 after four whole breaths.
 *  LAST-REST a rest with no next round (a one-round glass's, the long break): "Resting. Flip to start
 *            again", a hold "Resting until time is up"; a first rest as before; the toast about 4 s.
 *  HALF-ON   the person's pace pressed over Cyclic sighing's half-swelled glow: no jump.
 *  SWITCH    Tune's breathing switch under a Calm pattern shows what the light does, with "Set by
 *            the pattern: <name>" under it; one press ends the pattern and asks for the other; the
 *            line takes no room otherwise, and is the description's colour in both looks.
 *  IDS       the nine pattern ids of the app are the settings store's, and no other.
 *  OLD APP   the controls' old scripts (lib/oldapp.js) start on a page that has lost elements they take.
 *            (And each case asks that the app starts under every one of its controls.)
 *
 * Every check has a control, run in the suite and reported as "control failed as expected": 9426982's
 * app.js served in place of app.js (the app before the standing rest), 84f5fe1's own files (the
 * Patterns pill as the review found it, before the fix round's timing and look), or a copy of a
 * file with one change that undoes the part checked (a fault), under which the same check must fail.
 *
 *   (--record-paces prints PACE_FIXTURE again from 9426982's app.js.)
 *   node tools/test/app-patterns.test.js [--root <dir>] [--port <n>] [--only fit|pill|menu|q|hover|esc|scroll|choose|keep|untouched|light|sigh|paces|begin|half|stand|pour|fliprest|side|long|customh|away|legacy|toasts|rm|soft|end|hidden|birds|turnrest|wish|instep|lastrest|halfon|switch|ids|oldapp] [--nocontrol]
 */
'use strict';
var fs = require('fs'), path = require('path');
var H = require('./stubs/harness.js');
var base = require('./lib/base.js');
var OLDAPP = require('./lib/oldapp.js');
var tune = require('./lib/tune.js');
var sleep = H.sleep;

var OLD = '9426982';
var BOWL = 750, SETTLE = 1200, TURN = 2600, GAP = SETTLE + TURN;      // app.js: SEQ_BOWL, SEQ_SETTLE, SEQ_TURN
var SKEY = 'hourglass.session.v1', KEY = 'hourglass.settings.v1';
var REST_SAY = 'Resting. Flip to start the next round', POUR_SAY = 'Resting until the next round';

/**
 * Before the page's scripts: Date.now() can be moved on (__jump, also across a reload: __skewNext), the page hidden (__hide); every toast is noted (__toasts).
 * With { freeze: true } a hidden page has no frames either, as a real hidden tab: what the page's frames ask for meanwhile waits until it is shown.
 */
function pageInit(o) {
  var real = Date.now;
  var skew = (+sessionStorage.getItem('__skew') || 0) + (+sessionStorage.getItem('__skewNext') || 0);
  sessionStorage.removeItem('__skewNext');
  sessionStorage.setItem('__skew', String(skew));
  Date.now = function () { return real.call(Date) + skew; };
  window.__jump = function (ms) { skew += ms; sessionStorage.setItem('__skew', String(skew)); };
  window.__hidden = false;
  Object.defineProperty(document, 'hidden', { configurable: true, get: function () { return window.__hidden; } });
  var held = [], raf = window.requestAnimationFrame.bind(window);
  if (o && o.freeze) window.requestAnimationFrame = function (cb) { if (window.__hidden) { held.push(cb); return 0; } return raf(cb); };
  window.__hide = function (on) {
    window.__hidden = !!on; document.dispatchEvent(new Event('visibilitychange'));
    if (!on) held.splice(0).forEach(function (cb) { raf(cb); });
  };
  window.__toasts = [];
  document.addEventListener('DOMContentLoaded', function () {
    var el = document.getElementById('toast');
    if (!el) return;
    if (el.textContent) window.__toasts.push(el.textContent);       // (one shown as the app started, before this)
    new MutationObserver(function () { var x = el.textContent; if (x) window.__toasts.push(x); })
      .observe(el, { childList: true, characterData: true, subtree: true });
  });
}

/* ---- controls ------------------------------------------------------------------------------ */
function serve(env, file, body) {
  var origin = env.url.replace(/\/$/, '');
  return { url: function (u) { return u.origin === origin && u.pathname === '/' + file; }, handler: function (route) {
    route.fulfill({ status: 200, contentType: 'text/javascript', body: body });
  } };
}
/** 9426982's app.js in place of app.js: the app before the standing rest (lib/oldapp.js: with what today's page has lost of its own). */
function oldApp(env) { return OLDAPP.serveOld(env, OLD); }
/** app.js with each [from, to] changed once (each `from` must be there exactly once). */
function fault(pairs) {
  return function (env) {
    var src = fs.readFileSync(path.join(env.root, 'app.js'), 'utf8');
    pairs.forEach(function (p) {
      if (src.split(p[0]).length !== 2) throw new Error('control: "' + p[0] + '" is not in app.js exactly once');
      src = src.replace(p[0], p[1]);
    });
    return serve(env, 'app.js', src);
  };
}
var OLD_APP = { name: '9426982\'s app.js', route: oldApp };
/** 84f5fe1's app.js in place of app.js: 1.25.0 before its fix round's timing fixes (TURN-REST to IDS). */
var PRE = '84f5fe1';
function preApp(env) { return OLDAPP.serveOld(env, PRE); }
/** 84f5fe1's sound engine in place of today's, with an empty setDrift, which today's app.js calls at the launch and that engine had not (the app would not start, and no check would be asked). */
function preAudio(env) {
  return serveType(env, 'sound/audio.js', base.show(PRE, 'sound/audio.js') + '\nif (!HourglassAudio.prototype.setDrift) HourglassAudio.prototype.setDrift = function () {};\n');
}
var PRE_APP = { name: PRE + '\'s app.js', route: preApp };

/* ---- page helpers -------------------------------------------------------------------------- */
function until(t, fn, ms, arg) {
  return t.page.waitForFunction(fn, arg, { timeout: ms || 15000, polling: 50 }).then(function () { return true; }, function () { return false; });
}
function secs(sh) { var m = /^(\d\d):(\d\d)\.(\d)$/.exec(sh || ''); return m ? +m[1] * 60 + +m[2] + +m[3] / 10 : NaN; }
function near(a, b, tol) { return Math.abs(a - b) <= tol; }
function read(t) {
  return t.eval(function () {
    var H = window.Hourglass, T = H.timer;
    return { now: Date.now(), tick: T.lastTick, state: T.state, rem: T.rem, phase: H.seq.phase, gap: H.seq.gap, rest: H.seq.rest, rounds: H.seq.rounds,
             top: H.sim.nTop, total: H.sim.total, want: H.topAt(T.rem), rate: T.rate, flip: H.flip.active, flips: window.__mon ? __mon.flips : -1,
             gate: H.sim.gateOpen, status: document.getElementById('status').textContent,
             shown: document.getElementById('readout').textContent.replace(/\s+/g, ''), label: document.getElementById('custom-label').textContent,
             aria: document.getElementById('pill-custom').getAttribute('aria-label'), pass: document.getElementById('app').classList.contains('pass'),
             toasts: (window.__toasts || []).slice(), chimes: (window.__pat ? window.__pat.chimes : []).slice() };
  });
}
/** Every frame from now on (after the app's own): phase, gap, turning, sand above, gate, state, rem, readout, status, pass; and every bowl asked for. → window.__pat */
function record(t) {
  return t.eval(function () {
    var H = window.Hourglass, app = document.getElementById('app'), st = document.getElementById('status'), ro = document.getElementById('readout');
    var r = window.__pat = { frames: [], chimes: [] };
    var chime = H.audio.chime;
    H.audio.chime = function (delay, soft) { r.chimes.push({ t: Date.now(), soft: !!soft, phase: H.seq.phase, delay: delay || 0 }); return chime.apply(H.audio, arguments); };
    (function f() {
      r.frames.push([Date.now(), H.seq.phase, H.seq.gap ? 1 : 0, H.flip.active ? 1 : 0, H.sim.nTop, H.sim.gateOpen ? 1 : 0, H.timer.state, Math.round(H.timer.rem),
                     ro.textContent.replace(/\s+/g, ''), st.textContent, app.classList.contains('pass') ? 1 : 0, H.flip.mode || '', H.flip.active && H.flip.swapped ? 1 : 0, H.sim.angle]);
      requestAnimationFrame(f);
    })();
  });
}
var F = { t: 0, phase: 1, gap: 2, flip: 3, top: 4, gate: 5, state: 6, rem: 7, shown: 8, status: 9, pass: 10, mode: 11, swapped: 12, angle: 13 };
function frames(t, from) { return t.eval(function (k) { return window.__pat.frames.slice(k || 0); }, from || 0); }
function mark(t) { return t.eval(function () { return window.__pat.frames.length; }); }
function jumpTo(t, before) { return t.eval(function (b) { window.__jump(window.Hourglass.timer.rem - b); }, before); }

/**
 * A case: run(env, routes) → [{ k, label, ok, detail }]. Run on the tree; then under each control,
 * whose listed checks must fail. A control run that throws fails every check it lists.
 */
/** env for one control: every page it opens is watched, and `dead` gets each that did not start, or threw as it did. */
function watched(env, name, dead) {
  var e = Object.create(env);
  e.open = async function (o) {
    var t;
    try { t = await env.open(o); } catch (x) { dead.push(name + ': ' + String(x && x.message || x).split('\n')[0]); throw x; }
    var threw = t.errors.filter(function (q) { return /^pageerror/.test(q); });
    if (threw.length) dead.push(name + ': ' + threw[0]);
    return t;
  };
  return e;
}
async function runCase(s, env, name, run, controls) {
  var res = await run(env, []);
  res.forEach(function (r) { s.check(name + ': ' + r.label, r.ok, r.detail); });
  if (env.args.nocontrol) return;
  var dead = [];
  for (var i = 0; i < controls.length; i++) {
    var c = controls[i], rc = null, err = '';
    try { rc = await run(watched(env, c.name, dead), [].concat(c.route(env))); } catch (e) { err = String(e && e.message || e).split('\n')[0]; }
    // (a control that names no checks undoes the whole case: every check of it but "no errors" must fail)
    (c.checks || res.filter(function (q) { return q.k !== 'errors'; }).map(function (q) { return q.k; })).forEach(function (k) {
      var r = rc && rc.filter(function (q) { return q.k === k; })[0];
      var mine = res.filter(function (q) { return q.k === k; })[0];
      s.check(name + ': ' + (mine ? mine.label : k) + ' — control (' + c.name + ') failed as expected', !r || !r.ok,
              r ? (r.ok ? 'passed under the control: ' : 'failed: ') + r.detail : 'the run did not finish: ' + err);
    });
  }
  // (a control whose app never started fails every check, and says nothing of any)
  s.check(name + ': the app starts under each of its controls (' + controls.length + '), with no error as it does', dead.length === 0, dead.join('; '));
}
function result(k, label, ok, detail) { return { k: k, label: label, ok: !!ok, detail: detail }; }

/* ---------------------------------------------------------------------- */
/* STAND */
async function stand(env, routes) {
  var t = await env.open({ init: pageInit, routes: routes });
  var WORK = 10000, REST = 10000, out = [];
  try {
    await t.eval(function (a) { window.Hourglass.setDuration(a[0], a[1], 2); }, [WORK, REST]);
    await sleep(1400);
    await record(t);
    await t.eval(function () { window.Hourglass.start(); });
    await sleep(600);
    await jumpTo(t, 1500);
    await until(t, function () { return window.Hourglass.seq.phase === 1; }, 8000);
    await sleep(2600);
    var A = await read(t);
    await jumpTo(t, 1500);
    await until(t, function () { var H = window.Hourglass; return H.seq.phase === 2 && !H.flip.active; }, 12000);
    await sleep(400);
    var B = await read(t), fr = await frames(t);
    var i1 = -1, i;
    for (i = 0; i < fr.length; i++) if (fr[i][F.phase] === 1) { i1 = i; break; }
    var e1 = i1 >= 0 ? fr[i1] : null, tE = e1 ? e1[F.t] : NaN;
    var ch1 = B.chimes.filter(function (c) { return c.t <= tE + 50; });
    out.push(result('end', 'at the work\'s end one soft bowl, and the rest at once: phase 1, no gap, no turn, its whole time, "Rest · 1 of 2"',
      e1 && e1[F.gap] === 0 && e1[F.flip] === 0 && near(e1[F.rem], REST, 60) && e1[F.status] === 'Rest · 1 of 2' && ch1.length === 1 && ch1[0].soft &&
      fr.slice(0, i1).every(function (q) { return q[F.flip] === 0 && q[F.gap] === 0; }),
      JSON.stringify({ first: e1 && { gap: e1[F.gap], flip: e1[F.flip], rem: e1[F.rem], status: e1[F.status] }, bowls: ch1.map(function (c) { return c.soft ? 'soft' : 'full'; }) })));
    // the rest, standing: from the end until the rest runs out (its gap)
    var rest = fr.filter(function (q) { return q[F.phase] === 1 && q[F.gap] === 0; });
    var k0 = -1;
    for (i = 0; i < rest.length; i++) if (rest[i][F.top] === 0) { k0 = i; break; }
    var after = k0 >= 0 ? rest.slice(k0 + 1) : [];
    out.push(result('drain', 'the grains still above at the bowl are gone within 1.5 s, and from then on none is above and the neck is shut',
      k0 >= 0 && rest[k0][F.t] - tE <= 1500 && after.length > 30 && after.every(function (q) { return q[F.top] === 0 && q[F.gate] === 0; }),
      (k0 >= 0 ? 'top empty ' + (rest[k0][F.t] - tE) + ' ms after the end; ' : 'top never empty; ') + after.filter(function (q) { return q[F.top] > 0; }).length +
      ' later frames with sand above, ' + after.filter(function (q) { return q[F.gate]; }).length + ' with the neck open, of ' + after.length));
    out.push(result('count', 'no turn through the rest, the sand below, and the readout counting the rest (2.6 s in: its whole time less that)',
      rest.every(function (q) { return q[F.flip] === 0; }) && A.phase === 1 && A.top === 0 && near(A.rem, REST - (A.tick - tE), 120) && near(secs(A.shown), A.rem / 1000, 0.15),
      JSON.stringify({ phase: A.phase, top: A.top, rem: Math.round(A.rem), expected: Math.round(REST - (A.tick - tE)), shown: A.shown })));
    var g = fr.filter(function (q) { return q[F.phase] === 1 && q[F.gap] === 1; }), turned = g.some(function (q) { return q[F.flip] && q[F.mode] === 'script'; });
    var w2 = fr.filter(function (q) { return q[F.phase] === 2; })[0];
    out.push(result('turn', 'at the rest\'s end the bowl, the gap and the turn, then the second work with all its sand above',
      g.length > 0 && turned && w2 && w2[F.top] > 0.98 * B.total && w2[F.flip] === 0 && B.phase === 2 && B.state === 'running' && B.status === 'Work · 2 of 2' &&
      B.chimes.filter(function (c) { return c.soft; }).length === 2,
      JSON.stringify({ gapFrames: g.length, turned: turned, first: w2 && [w2[F.top], w2[F.flip]], phase: B.phase, state: B.state, top: B.top, total: B.total, status: B.status, bowls: B.chimes.length })));
    out.push(result('errors', 'no page or console errors', t.errors.length === 0, t.errors.slice(0, 3).join(' | ')));
  } finally { await t.close(); }
  return out;
}

/* ---------------------------------------------------------------------- */
/* POUR */
async function pourCase(env, routes) {
  var t = await env.open({ init: pageInit, routes: routes });
  var out = [];
  try {
    await t.eval(function () { window.Hourglass.setDuration(10000, 20000, 2); });
    await sleep(1400);
    await t.eval(function () { window.Hourglass.start(); });
    await sleep(600);
    await jumpTo(t, 1500);
    await until(t, function () { return window.Hourglass.seq.phase === 1; }, 8000);
    await sleep(2000);
    var a = await read(t);
    var b = await t.eval(function () { var r = document.getElementById('btn-sand').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    var n0 = a.toasts.length;
    for (var k = 0; k < 2; k++) {
      await t.touch.down(b.x, b.y);
      await sleep(900);
      await t.touch.up();
      await sleep(400);
    }
    var c = await read(t);
    var said = c.toasts.slice(n0).filter(function (x) { return x !== REST_SAY; });
    out.push(result('pour', 'in a rest two holds of + Sand pour nothing (the sand, its count and the time as they were) and say "' + POUR_SAY + '" once each',
      a.phase === 1 && c.phase === 1 && a.top === 0 && c.top === 0 && c.total === a.total && c.rem < a.rem && c.rem > a.rem - 4000 &&
      said.length === 2 && said[0] === POUR_SAY && said[1] === POUR_SAY,
      JSON.stringify({ phase: [a.phase, c.phase], top: [a.top, c.top], total: [a.total, c.total], rem: [Math.round(a.rem), Math.round(c.rem)], said: said })));
  } finally { await t.close(); }
  return out;
}

/* ---------------------------------------------------------------------- */
/* FLIPREST */
async function flipLanded(t) {
  await until(t, function () { var H = window.Hourglass; return H.flip.active; }, 3000);
  await until(t, function () { var H = window.Hourglass; return !H.flip.active && H.body.mode === 'rest' && H.sim.angle === 0; }, 9000);
  await sleep(500);
}
async function fingerTurn(t, sweep, ms, back) {
  var g = await t.glass(), R = 0.2 * g.h, R1 = R + 22, a0 = -Math.PI / 2;
  await t.touch.down(g.cx + R * Math.cos(a0), g.cy + R * Math.sin(a0));
  await sleep(30);
  await t.touch.move(g.cx + R1 * Math.cos(a0), g.cy + R1 * Math.sin(a0));
  await sleep(50);
  await t.touch.path(function (u) { var a = a0 + sweep * (back ? 1 - Math.abs(2 * u - 1) : u); return { x: g.cx + R1 * Math.cos(a), y: g.cy + R1 * Math.sin(a) }; }, ms);
  await sleep(250);
  await t.touch.up();
}
async function flipRest(env, routes) {
  var t = await env.open({ init: pageInit, routes: routes });
  var WORK = 20000, REST = 10000, out = [];
  try {
    await t.eval(function (a) { window.Hourglass.setDuration(a[0], a[1], 3); }, [WORK, REST]);
    await sleep(1400);
    await record(t);
    // (a) the Flip button in a running rest
    await t.eval(function () { window.Hourglass.start(); });
    await sleep(600);
    await jumpTo(t, 1500);
    await until(t, function () { return window.Hourglass.seq.phase === 1; }, 8000);
    await sleep(1500);
    var a0 = await read(t), f0 = await mark(t);
    await t.page.tap('#btn-flip');
    await flipLanded(t);
    var a1 = await read(t), fa = await frames(t, f0);
    out.push(result('r', 'the Flip button in a running rest: the next work, running, its sand above, no bowl',
      a0.phase === 1 && a0.state === 'running' && a1.phase === 2 && a1.state === 'running' && a1.top > 0.9 * a1.total && a1.chimes.length === a0.chimes.length &&
      a1.status === 'Work · 2 of 3',
      JSON.stringify({ before: [a0.phase, a0.state], after: [a1.phase, a1.state, a1.top, a1.total, a1.status], bowls: a1.chimes.length - a0.chimes.length })));
    // the roll: from the rest's time up to the work's, never down, no step bigger than a frame's share
    var turning = fa.filter(function (q) { return q[F.flip]; });
    var v = turning.map(function (q) { return secs(q[F.shown]); }), mono = v.every(function (x, j) { return !j || x >= v[j - 1] - 1e-9; });
    // each frame's readout is where the turn has brought it: from the rest's time (its clock stands while the glass turns) to the
    // work's whole time, as a smoothstep of the angle (frame: f = |angle| / π), to the readout's tenth; so it moves only as the
    // glass turns, with no step of its own
    var off = 0, offAt = '';
    for (var j = 0; j < turning.length; j++) {
      var q = turning[j], f = Math.min(1, Math.abs(q[F.angle]) / Math.PI), from = q[F.rem] / 1000;
      f = f * f * (3 - 2 * f);
      var x = from + (WORK / 1000 - from) * f, d = Math.abs(v[j] - x);
      if (d > off) { off = d; offAt = q[F.shown] + ' at ' + (q[F.angle] * 180 / Math.PI).toFixed(1) + ' deg, expected ' + x.toFixed(2); }
    }
    var landed = fa.filter(function (q, j) { return j > 0 && !q[F.flip] && fa[j - 1][F.flip]; })[0];
    out.push(result('roll', 'its readout rolls from the rest\'s time up to the work\'s whole time as it turns: never down, every frame where the turn has brought it (no step of its own), landing there',
      turning.length > 5 && mono && near(v[0], a0.rem / 1000, 1.6) && off <= 0.11 && landed && near(secs(landed[F.shown]), WORK / 1000, 0.25),
      'from ' + v[0] + ' to ' + v[v.length - 1] + ', landed ' + (landed ? landed[F.shown] : 'none') + (mono ? '' : ', fell back') + '; furthest from the turn\'s ' + off.toFixed(2) + ' s (' + offAt + ')'));
    // (b) paused in a rest, then the Flip button: running
    await jumpTo(t, 1500);
    await until(t, function () { return window.Hourglass.seq.phase === 3; }, 8000);
    await sleep(800);
    await t.eval(function () { window.Hourglass.pause(); });
    await sleep(300);
    var b0 = await read(t);
    await t.page.tap('#btn-flip');
    await flipLanded(t);
    var b1 = await read(t);
    out.push(result('rp', 'the Flip button in a paused rest: the next work, running',
      b0.phase === 3 && b0.state === 'paused' && b1.phase === 4 && b1.state === 'running' && b1.top > 0.9 * b1.total && b1.chimes.length === b0.chimes.length,
      JSON.stringify({ before: [b0.phase, b0.state], after: [b1.phase, b1.state, b1.top, b1.total] })));
    // (c) the last rest: round 1 again, running, no completion bowl
    await jumpTo(t, 1500);
    await until(t, function () { return window.Hourglass.seq.phase === 5; }, 8000);
    await sleep(800);
    var c0 = await read(t);
    await t.page.tap('#btn-flip');
    await flipLanded(t);
    await sleep(800);
    var c1 = await read(t);
    out.push(result('last', 'the Flip button in the last rest: round 1 again, running, and no completion bowl',
      c0.phase === 5 && c0.state === 'running' && c1.phase === 0 && c1.state === 'running' && c1.status === 'Work · 1 of 3' && c1.top > 0.9 * c1.total &&
      c1.chimes.length === c0.chimes.length,
      JSON.stringify({ before: [c0.phase, c0.state], after: [c1.phase, c1.state, c1.status], bowls: c1.chimes.slice(c0.chimes.length).map(function (q) { return q.soft ? 'soft' : 'full'; }) })));
    // (d) a hand turn past half a turn and back, in a rest (paused, so that its clock stands): still the rest, its time kept
    await jumpTo(t, 1500);
    await until(t, function () { return window.Hourglass.seq.phase === 1; }, 8000);
    await sleep(1500);
    await t.eval(function () { window.Hourglass.pause(); });
    await sleep(300);
    var h0 = await mark(t), d0 = await read(t);
    await fingerTurn(t, 200 * Math.PI / 180, 2400, true);
    await until(t, function () { var H = window.Hourglass; return !H.flip.active && H.body.mode === 'rest' && H.sim.angle === 0; }, 8000);
    await sleep(400);
    var d1 = await read(t), fh = await frames(t, h0);
    var s0 = -1, s1 = -1, sw = 0;
    for (j = 0; j < fh.length; j++) {
      if (fh[j][F.flip] && s0 < 0) s0 = j;
      if (j && fh[j][F.flip] && fh[j - 1][F.flip] && fh[j][F.swapped] !== fh[j - 1][F.swapped]) sw++;
      if (s0 >= 0 && !fh[j][F.flip]) { s1 = j; break; }
    }
    // (swapped past half a turn, and back: the swap back may come in the frame the glass lands, so at least one is seen turning;
    //  that it came back is that it is still the paused rest, not the next work, which a turn left swapped would begin, running)
    var kept = s0 > 0 && s1 > 0 ? fh[s1][F.rem] - fh[s0 - 1][F.rem] : NaN;
    out.push(result('back', 'a hand turn past half a turn and back in a paused rest: still in the rest, paused, its time kept through the turn (to 50 ms)',
      d0.phase === 1 && d0.state === 'paused' && d1.phase === 1 && d1.state === 'paused' && sw >= 1 && Math.abs(kept) <= 50 && Math.abs(d1.rem - d0.rem) <= 50 && d1.top === 0,
      JSON.stringify({ phase: [d0.phase, d1.phase], state: [d0.state, d1.state], swaps: sw, before: Math.round(d0.rem), after: Math.round(d1.rem), rem: s0 > 0 && s1 > 0 ? [fh[s0 - 1][F.rem], fh[s1][F.rem]] : null, top: d1.top })));
    out.push(result('errors', 'no page or console errors', t.errors.length === 0, t.errors.slice(0, 3).join(' | ')));
  } finally { await t.close(); }
  return out;
}
/* the phone's turn (tiltSwap), and the phone on its side (SIDE): the motion stub */
async function phoneTo(t, heading, ms) {
  await t.eval(function (h) { window.__motion.heading = h; }, heading);
  await sleep(ms || 1400);
}
async function tiltRest(env, routes) {
  var t = await env.open({ init: pageInit, routes: routes, motionStub: true, storage: { 'hourglass.settings.v1': { tilt: true } } });
  var out = [];
  try {
    await sleep(800);
    await t.eval(function () { window.Hourglass.setDuration(20000, 10000, 2); });
    await sleep(1400);
    await record(t);
    await t.eval(function () { window.Hourglass.start(); });
    await sleep(600);
    await jumpTo(t, 1500);
    await until(t, function () { return window.Hourglass.seq.phase === 1; }, 8000);
    await sleep(1500);
    var a = await read(t);
    await phoneTo(t, Math.PI, 2600);
    var b = await read(t);
    out.push(result('tilt', 'the phone turned over in a rest: the next work, running, its sand above, no bowl',
      a.phase === 1 && a.state === 'running' && b.phase === 2 && b.state === 'running' && b.top > 0.85 * b.total && b.chimes.length === a.chimes.length,
      JSON.stringify({ before: [a.phase, a.state, a.top], after: [b.phase, b.state, b.top, b.total] })));
    await t.eval(function () { window.Hourglass.pause(); window.__motion.heading = 0; });
    await sleep(1500);
  } finally { await t.close(); }
  return out;
}
async function side(env, routes) {
  var t = await env.open({ init: pageInit, routes: routes, motionStub: true, storage: { 'hourglass.settings.v1': { tilt: true } } });
  var out = [], ON_SIDE = Math.acos(0.2);
  try {
    await sleep(800);
    await t.eval(function () { window.Hourglass.setDuration(20000, 20000, 2); });
    await sleep(1400);
    await t.eval(function () { window.Hourglass.start(); });
    await sleep(600);
    await jumpTo(t, 1500);
    await until(t, function () { return window.Hourglass.seq.phase === 1; }, 8000);
    await sleep(800);
    await phoneTo(t, ON_SIDE, 1200);
    var a0 = await read(t);
    await sleep(1500);
    var a1 = await read(t), gy = await t.eval(function () { return window.Hourglass.sim.gy; });
    out.push(result('rest', 'the phone on its side (gy 0.2) in a rest: the clock still counts',
      a0.phase === 1 && a1.phase === 1 && near(gy, 0.2, 0.08) && near(a0.rem - a1.rem, a1.tick - a0.tick, 60) && a1.tick - a0.tick > 1300,
      JSON.stringify({ phase: [a0.phase, a1.phase], gy: +gy.toFixed(2), counted: Math.round(a0.rem - a1.rem), wall: a1.tick - a0.tick })));
    await phoneTo(t, 0, 1200);
    await jumpTo(t, 1500);
    await until(t, function () { var H = window.Hourglass; return H.seq.phase === 2 && !H.flip.active; }, 12000);
    await sleep(1000);
    await phoneTo(t, ON_SIDE, 1200);
    var w0 = await read(t);
    await sleep(1500);
    var w1 = await read(t);
    out.push(result('work', 'on its side in a work: the clock stands, as ever', w0.phase === 2 && w1.phase === 2 && w1.state === 'running' && Math.abs(w1.rem - w0.rem) <= 20,
      JSON.stringify({ phase: [w0.phase, w1.phase], rem: [Math.round(w0.rem), Math.round(w1.rem)] })));
    await t.eval(function () { window.Hourglass.pause(); window.__motion.heading = 0; });
    await sleep(1500);
  } finally { await t.close(); }
  return out;
}

/* ---------------------------------------------------------------------- */
/* LONG */
async function longCase(env, routes) {
  var WORK = 1500000, REST = 300000, LONG = 900000, st = {};
  st[KEY] = { durationMs: WORK, restMs: REST, rounds: 4, longMs: LONG };
  var t = await env.open({ init: pageInit, routes: routes, storage: st });
  var out = [];
  try {
    await sleep(1200);
    var a = await read(t);
    out.push(result('label', 'the Custom pill reads "25·5 ×4+15" and says ", then a long break of 15 minutes"',
      a.label === '25·5 ×4+15' && a.aria === 'Custom duration: 25 minutes, then rest 5 minutes, 4 rounds, then a long break of 15 minutes',
      '"' + a.label + '" / "' + a.aria + '"'));
    await record(t);
    await t.eval(function () { window.Hourglass.start(); });
    await sleep(600);
    // the clock moved on to 1.5 s before the last work's end (an unwatched jump: seqAt), then that end watched
    await t.eval(function (a) { window.__jump(window.Hourglass.timer.rem + 3 * (a.rest + a.gap + a.work) - 1500); }, { rest: REST, gap: GAP, work: WORK });
    await until(t, function () { return window.Hourglass.seq.phase === 7; }, 9000);
    await sleep(600);
    var b = await read(t), fr = await frames(t);
    var e7 = fr.filter(function (q) { return q[F.phase] === 7; })[0];
    await t.eval(function () { window.Hourglass.pause(); });
    await sleep(300);
    var p = await read(t);
    await t.eval(function () { window.Hourglass.start(); });
    await sleep(300);
    var p1 = await read(t);
    out.push(result('state', 'the long break follows the last work at once, standing: "Long break" (paused: "Long break · paused"), its whole 15 minutes on the clock',
      e7 && near(e7[F.rem], LONG, 60) && e7[F.status] === 'Long break' && e7[F.flip] === 0 && b.top === 0 && p.status === 'Long break · paused' && p1.status === 'Long break',
      JSON.stringify({ first: e7 && { rem: e7[F.rem], status: e7[F.status], flip: e7[F.flip] }, top: b.top, paused: p.status, resumed: p1.status })));
    await jumpTo(t, 1500);
    await until(t, function () { return window.Hourglass.timer.state === 'done'; }, 9000);
    await sleep(500);
    var c = await read(t);
    var full = c.chimes.filter(function (q) { return !q.soft; }), held = p1.now - p.now;
    out.push(result('end', 'it lasts its 15 minutes on the clock and ends with the completion bowl, once',
      e7 && full.length === 1 && c.state === 'done' && near(full[0].t - e7[F.t] - held, LONG, 200) && c.chimes.filter(function (q) { return q.soft && q.t > e7[F.t] + 100; }).length === 0,
      JSON.stringify({ state: c.state, bowls: c.chimes.map(function (q) { return q.soft ? 'soft' : 'full'; }), lasted: e7 && full[0] ? Math.round(full[0].t - e7[F.t] - held) : null })));
  } finally { await t.close(); }
  return out;
}

/* ---------------------------------------------------------------------- */
/* CUSTOM-H */
async function customH(env, routes) {
  var t = await env.open({ routes: routes });
  var out = [];
  function sheet() {
    return t.eval(function () {
      var b = document.querySelector('#sheet-custom .sheet-body'), r = b.getBoundingClientRect();
      function off(k) { return document.querySelector('#seq [data-seq="' + k + '"]').getAttribute('aria-disabled') === 'true'; }
      return { h: +r.height.toFixed(2), sh: b.scrollHeight, long: document.getElementById('long-out').textContent, row: !document.getElementById('long-row').hidden,
               off: [off('long:-1'), off('long:1')], rounds: document.getElementById('rounds-out').textContent, rest: document.getElementById('rest-out').textContent };
    });
  }
  function tap(k, n) { return t.eval(function (a) { var el = document.querySelector('#seq [data-seq="' + a[0] + '"]'); for (var i = 0; i < a[1]; i++) el.click(); }, [k, n]); }
  try {
    var hs = {};
    var sizes = [[393, 852], [320, 568]];
    for (var i = 0; i < sizes.length; i++) {
      await t.page.setViewportSize({ width: sizes[i][0], height: sizes[i][1] });
      await sleep(400);
      await t.page.tap('#pill-custom');
      await sleep(800);
      var off = await sheet();
      await tap('rest:1', 5); await sleep(150);
      var one = await sheet();
      await tap('rounds:1', 3); await sleep(150);
      var four = await sheet();
      hs[sizes[i][0]] = [off, one, four];
      await tap('rounds:-1', 3); await tap('rest:-1', 5); await sleep(150);
      await t.page.tap('#sheet-custom .sheet-close');
      await sleep(700);
    }
    var same = Object.keys(hs).every(function (w) { var q = hs[w]; return near(q[0].h, q[1].h, 0.5) && near(q[0].h, q[2].h, 0.5) && q[0].sh === q[1].sh && q[0].sh === q[2].sh; });
    out.push(result('height', 'the sheet keeps its height with rest Off, rest 5 at one round and rest 5 at four rounds (393 and 320 px wide)', same,
      JSON.stringify(Object.keys(hs).map(function (w) { return w + ': ' + hs[w].map(function (q) { return q.h + '/' + q.sh; }).join(', '); }))));
    await t.page.setViewportSize({ width: 393, height: 852 });
    await sleep(400);
    await t.page.tap('#pill-custom');
    await sleep(800);
    await tap('rest:1', 5); await sleep(100);
    var r1 = await sheet();
    await tap('long:1', 3); await sleep(100);
    var r1b = await sheet();
    await tap('rounds:1', 3); await tap('long:1', 3); await sleep(100);
    var r4 = await sheet();
    await tap('rounds:-1', 3); await sleep(100);
    var back1 = await sheet();
    out.push(result('row', 'the Long break row: shown with a rest, Off and not to be set at one round (both buttons unavailable, a tap does nothing); set at four rounds; Off again at one',
      r1.row && r1.long === 'Off' && r1.off[0] && r1.off[1] && r1b.long === 'Off' && r4.long === '3 min' && !r4.off[0] && !r4.off[1] && back1.long === 'Off' && back1.off[1],
      JSON.stringify({ one: r1, tapped: r1b.long, four: { long: r4.long, off: r4.off }, back: { long: back1.long, off: back1.off } })));
    // Set at four rounds writes the long break; at one round, 0
    await tap('rounds:1', 3); await sleep(100);
    await t.page.tap('#custom-set');
    await sleep(1100);
    var s4 = await t.eval(function (k) { var st = JSON.parse(localStorage.getItem(k)); return [st.restMs, st.rounds, st.longMs, document.getElementById('custom-label').textContent]; }, KEY);
    await t.page.tap('#pill-custom');
    await sleep(800);
    var reopened = await sheet();
    await tap('rounds:-1', 3); await sleep(100);
    await t.page.tap('#custom-set');
    await sleep(1100);
    var s1 = await t.eval(function (k) { var st = JSON.parse(localStorage.getItem(k)); return [st.restMs, st.rounds, st.longMs, document.getElementById('custom-label').textContent]; }, KEY);
    out.push(result('set', 'Set writes the long break with four rounds ("5·5 ×4+3", 3 min, shown again when Custom is opened) and 0 with one round',
      s4.join() === '300000,4,180000,5·5 ×4+3' && reopened.long === '3 min' && s1.join() === '300000,1,0,5·5',
      JSON.stringify({ four: s4, reopened: reopened.long, one: s1 })));
  } finally { await t.close(); }
  return out;
}

/** CUSTOM-H, the word: "with 2 rounds or more" in the Long break row (and its steppers' description) while it cannot be set, with no jump in the sheet. */
async function customWhy(env, routes) {
  var why = [], still = [];
  for (var vp of [[393, 852], [360, 780], [320, 568]]) {
    var t = await env.open({ routes: routes, viewport: { width: vp[0], height: vp[1] } });
    try {
      await sleep(400);
      await t.page.tap('#pill-custom');
      await sleep(800);
      var state = function () {
        return t.eval(function () {
          var w = document.getElementById('long-why'), set = document.getElementById('custom-set').getBoundingClientRect(), sheet = document.getElementById('sheet-custom').getBoundingClientRect();
          var row = document.getElementById('long-row'), d = [].map.call(document.querySelectorAll('#seq [data-seq^="long:"]'), function (b) {
            var id = b.getAttribute('aria-describedby'), el = id && document.getElementById(id);
            return el ? el.textContent : '';
          });
          return { shown: !!w && !w.hidden && !row.hidden && w.getBoundingClientRect().height > 0, text: w ? w.textContent : null, desc: d.join('|'),
                   setY: Math.round(set.top * 10) / 10, top: Math.round(sheet.top * 10) / 10, h: Math.round(sheet.height * 10) / 10, rowH: row.hidden ? 0 : Math.round(row.getBoundingClientRect().height * 10) / 10 };
        });
      };
      var tap = function (k) { return t.eval(function (q) { document.querySelector('#seq [data-seq="' + q + '"]').click(); }, k); };
      var s0 = await state();                                   // rest Off
      await tap('rest:1'); await sleep(150); var s1 = await state();   // rest 1, one round: cannot be set
      await tap('rounds:1'); await sleep(150); var s2 = await state(); // two rounds: it can
      await tap('long:1'); await sleep(150); var s3 = await state();   // long 1
      await tap('rounds:-1'); await sleep(150); var s4 = await state(); // one round again
      var W = 'with 2 rounds or more', S = [s0, s1, s2, s3, s4];
      if (!(s1.shown && s1.text === W && s1.desc === W + '|' + W && !s2.shown && s2.desc === '|' && !s3.shown && s4.shown && s4.desc === W + '|' + W))
        why.push(vp[0] + ' ' + JSON.stringify(S.map(function (x) { return [x.shown, x.desc]; })));
      if (!S.every(function (x) { return x.setY === s0.setY && x.top === s0.top && x.h === s0.h; }) || !S.slice(1).every(function (x) { return x.rowH === s1.rowH; }))
        still.push(vp[0] + ' ' + JSON.stringify(S.map(function (x) { return [x.setY, x.top, x.h, x.rowH]; })));
    } finally { await t.close(); }
  }
  return [
    result('why', 'with a rest at one round the Long break row says "with 2 rounds or more" (and its two steppers are described by it); at two rounds the word goes, at one again it is back (393, 360 and 320 px)',
      why.length === 0, why.join(' | ') || 'as said'),
    result('still', 'the sheet does not jump: the Set button, the sheet\'s top and height the same with rest Off, rest at one round, two rounds, a long break and one round again, the Long break row one height (393, 360 and 320 px)',
      still.length === 0, still.join(' | ') || 'still')
  ];
}

/* ---------------------------------------------------------------------- */
/* AWAY */
async function away(env, routes) {
  var t = await env.open({ init: pageInit, routes: routes });
  var WORK = 1500000, REST = 300000, out = [];
  try {
    await t.eval(function (a) { window.Hourglass.setDuration(a[0], a[1], 3); }, [WORK, REST]);
    await sleep(1400);
    await record(t);
    await t.eval(function () { window.Hourglass.start(); });
    await sleep(1200);
    // hidden through a work's end: 5 s into its rest (a bowl less than 10 s late still sounds)
    async function hidden(ms) {
      var j = await t.eval(function (ms) {
        var H = window.Hourglass;
        window.__hide(true);
        var q = { rem: H.timer.rem, tick: H.timer.lastTick, chimes: window.__pat.chimes.length, toasts: window.__toasts.length, flips: __mon.flips };
        window.__jump(q.rem + ms);
        return q;
      }, ms);
      await sleep(900);
      await t.eval(function () { window.__hide(false); });
      await sleep(600);
      var r = await read(t);
      r.bowls = r.chimes.slice(j.chimes); r.said = r.toasts.slice(j.toasts).filter(function (x) { return x === REST_SAY; }); r.turns = r.flips - j.flips;
      return { j: j, r: r };
    }
    var A = await hidden(5000), a = A.r, wantA = REST - (a.tick - A.j.tick - A.j.rem);
    out.push(result('work', 'hidden through a work\'s end: back in its rest (as the clock says, to 50 ms), standing, all the sand below, no turn, one bowl, "' + REST_SAY + '" once',
      a.phase === 1 && a.state === 'running' && near(a.rem, wantA, 50) && a.top === 0 && a.turns === 0 && a.bowls.length === 1 && a.bowls[0].soft && a.said.length === 1,
      JSON.stringify({ phase: a.phase, rem: Math.round(a.rem), expected: Math.round(wantA), top: a.top, turns: a.turns, bowls: a.bowls.length, said: a.said.length })));
    var B = await hidden(GAP + 5000), b = B.r, wantB = WORK - (b.tick - B.j.tick - B.j.rem - GAP);
    out.push(result('rest', 'hidden through a rest\'s end: in the next work (as the clock says, to 50 ms, the turn\'s time taken), turned once, its sand above as the clock says, one bowl',
      b.phase === 2 && b.state === 'running' && near(b.rem, wantB, 50) && b.turns === 1 && b.bowls.length === 1 && Math.abs(b.top - b.want) <= Math.max(3, 0.5 * b.rate) + 1 && b.top > 0.9 * b.total,
      JSON.stringify({ phase: b.phase, rem: Math.round(b.rem), expected: Math.round(wantB), turns: b.turns, bowls: b.bowls.length, top: b.top, want: +b.want.toFixed(1) })));
    var C = await hidden(REST + GAP + 5000), c = C.r, wantC = WORK - (c.tick - C.j.tick - C.j.rem - REST - GAP);
    out.push(result('both', 'hidden through a work\'s end and its rest\'s: in the next work (to 50 ms: one turn\'s time, not two), turned once, one bowl',
      c.phase === 4 && c.state === 'running' && near(c.rem, wantC, 50) && c.turns === 1 && c.bowls.length === 1 && c.top > 0.9 * c.total,
      JSON.stringify({ phase: c.phase, rem: Math.round(c.rem), expected: Math.round(wantC), turns: c.turns, bowls: c.bowls.length, top: c.top })));
  } finally { await t.close(); }
  return out;
}

/* ---------------------------------------------------------------------- */
/* LEGACY: sessions as 1.23.0 saved them, written over the page's own as it goes */
async function legacy(env, routes) {
  var t = await env.open({ init: pageInit, routes: routes });
  var WORK = 600000, REST = 300000, out = [];
  async function load(rec, ago, longMs) {
    await t.eval(function () { var H = window.Hourglass; if (H.timer.state === 'idle') H.start(); });
    await sleep(300);
    await t.eval(function (a) {
      window.addEventListener('pagehide', function () {
        var s = JSON.parse(localStorage.getItem(a.skey));
        s.seq = a.rec.seq; s.state = a.rec.state; s.rem = a.rec.rem; s.top = 300; s.at = Date.now() - a.ago;
        sessionStorage.setItem('__at', String(s.at));
        localStorage.setItem(a.skey, JSON.stringify(s));
        if (a.longMs) { var st = JSON.parse(localStorage.getItem(a.key)); st.longMs = a.longMs; localStorage.setItem(a.key, JSON.stringify(st)); }
      });
    }, { skey: SKEY, key: KEY, rec: rec, ago: ago, longMs: longMs || 0 });
    await t.reload();
    await sleep(900);
    var r = await read(t);
    r.at = await t.eval(function () { return +sessionStorage.getItem('__at'); });
    return r;
  }
  function show(r) { return JSON.stringify({ state: r.state, phase: r.phase, gap: r.gap ? 1 : 0, rem: Math.round(r.rem), top: r.top, status: r.status }); }
  try {
    await t.eval(function (a) { window.Hourglass.setDuration(a[0], a[1], 2); }, [WORK, REST]);
    await sleep(1400);
    var a = await load({ seq: [REST, 2, 1, 0], state: 'running', rem: 200000 }, 30000), wa = 200000 - (a.tick - a.at);
    out.push(result('a', '(a) saved running in the middle of a rest: a standing rest, its sand below, its time less the time away',
      a.state === 'running' && a.phase === 1 && !a.gap && near(a.rem, wa, 40) && a.top === 0 && a.status === 'Rest · 1 of 2', show(a) + ', expected rem ' + Math.round(wa)));
    var b = await load({ seq: [REST, 2, 0, 1], state: 'running', rem: 0 }, 30000), wb = REST - (b.tick - b.at);
    out.push(result('b', '(b) saved running between a work and its rest (gap 1): the rest, begun when it was saved, standing',
      b.state === 'running' && b.phase === 1 && !b.gap && near(b.rem, wb, 40) && b.top === 0 && b.status === 'Rest · 1 of 2', show(b) + ', expected rem ' + Math.round(wb)));
    var c = await load({ seq: [REST, 2, 0, 1], state: 'paused', rem: 0 }, 30000);
    out.push(result('c', '(c) saved paused between a work and its rest (gap 1): the rest, paused at its whole time, standing',
      c.state === 'paused' && c.phase === 1 && !c.gap && c.rem === REST && c.top === 0 && c.status === 'Rest · 1 of 2 · paused', show(c)));
    var d = await load({ seq: [REST, 2, 0], state: 'paused', rem: 0 }, 30000);
    out.push(result('d', '(d) saved before 1.22.1, paused at 00:00 in a work (three items): the rest, paused at its whole time, standing',
      d.state === 'paused' && d.phase === 1 && !d.gap && d.rem === REST && d.top === 0 && d.status === 'Rest · 1 of 2 · paused', show(d)));
    var f = await load({ seq: [REST, 2, 1, 0], state: 'paused', rem: 200000 }, 30000);
    out.push(result('f', '(f) saved paused in the middle of a rest: a standing rest, paused, its time as saved',
      f.state === 'paused' && f.phase === 1 && !f.gap && f.rem === 200000 && f.top === 0 && f.status === 'Rest · 1 of 2 · paused', show(f)));
    var g = await load({ seq: [REST, 2, 1, 1], state: 'paused', rem: 0 }, 30000);
    await t.eval(function () { window.Hourglass.start(); });
    await until(t, function () { var H = window.Hourglass; return H.seq.phase === 2 && !H.flip.active; }, 9000);
    await sleep(400);
    var g2 = await read(t);
    out.push(result('g', '(g) saved paused at a rest\'s end (gap 1): between the rest and the next work, as ever; Start turns it into the work, its sand above',
      g.state === 'paused' && g.phase === 1 && g.gap > 0 && g.rem === 0 && g.top === 0 && g2.phase === 2 && g2.state === 'running' && g2.top > 0.9 * g2.total,
      show(g) + ' → ' + show(g2)));
    var h = await load({ seq: [REST, 2, 1], state: 'paused', rem: 0 }, 30000);
    out.push(result('h', '(h) saved before 1.22.1, paused at 00:00 in a rest (three items): between the rest and the next work, as ever',
      h.state === 'paused' && h.phase === 1 && h.gap > 0 && h.rem === 0 && h.top === 0 && h.status === 'Rest · 1 of 2 · paused', show(h)));
    var e = await load({ seq: [REST, 2, 1, 0], state: 'running', rem: 200000 }, 30000, 900000);
    out.push(result('e', '(e) four items (no long break) where a 15-minute long break is now set: another sequence, not restored',
      e.state === 'idle' && e.phase === 0 && e.rem === WORK, show(e)));
  } finally { await t.close(); }
  return out;
}

/* ---------------------------------------------------------------------- */
/* TOASTS */
async function toasts(env, routes) {
  var t = await env.open({ init: pageInit, routes: routes });
  var out = [];
  try {
    await t.eval(function () { window.Hourglass.setDuration(10000, 20000, 3); });
    await sleep(1400);
    await t.eval(function () { window.Hourglass.start(); });
    await sleep(600);
    await jumpTo(t, 1500);
    await until(t, function () { return window.Hourglass.seq.phase === 1; }, 8000);
    await sleep(1200);
    var a = await read(t);
    await jumpTo(t, 1500);
    await until(t, function () { var H = window.Hourglass; return H.seq.phase === 2 && !H.flip.active; }, 12000);
    await jumpTo(t, 1500);
    await until(t, function () { return window.Hourglass.seq.phase === 3; }, 8000);
    await sleep(1200);
    var b = await read(t);
    function n(r) { return r.toasts.filter(function (x) { return x === REST_SAY; }).length; }
    out.push(result('once', 'at the first rest "' + REST_SAY + '", and not again at the second', a.phase === 1 && n(a) === 1 && b.phase === 3 && n(b) === 1,
      JSON.stringify({ first: [a.phase, n(a)], second: [b.phase, n(b)] })));
    await t.reload();
    await sleep(1800);
    var c = await read(t);
    out.push(result('reload', '... and once more after a reload in a rest', c.phase === 3 && c.state === 'running' && n(c) === 1, JSON.stringify({ phase: c.phase, state: c.state, said: n(c) })));
  } finally { await t.close(); }
  return out;
}

/* ---------------------------------------------------------------------- */
/* RM */
async function rm(env, routes) {
  var t = await env.open({ init: pageInit, routes: routes, reducedMotion: true });
  var out = [];
  try {
    await t.eval(function () { window.Hourglass.setDuration(10000, 10000, 2); });
    await sleep(1400);
    await record(t);
    await t.eval(function () { window.Hourglass.start(); });
    await sleep(600);
    await jumpTo(t, 1500);
    await until(t, function () { return window.Hourglass.seq.phase === 1; }, 9000);
    await sleep(1500);
    await jumpTo(t, 1500);
    await until(t, function () { var H = window.Hourglass; return H.seq.phase === 2; }, 12000);
    await sleep(800);
    var fr = await frames(t), r = await read(t);
    var early = fr.filter(function (q) { return q[F.phase] === 0 || (q[F.phase] === 1 && !q[F.gap]); });
    var late = fr.filter(function (q) { return q[F.phase] === 1 && q[F.gap]; });
    var turned = fr.some(function (q) { return q[F.flip]; });
    out.push(result('rm', 'Reduce Motion: no fade (the pass) at the work\'s end, the rest standing at once; the fade at the rest\'s end, as before, into the work with its sand above',
      early.length > 30 && early.every(function (q) { return !q[F.pass]; }) && late.some(function (q) { return q[F.pass]; }) && !turned && r.phase === 2 && r.top > 0.9 * r.total,
      JSON.stringify({ passAtWorkEnd: early.filter(function (q) { return q[F.pass]; }).length, passAtRestEnd: late.filter(function (q) { return q[F.pass]; }).length, turned: turned, phase: r.phase, top: r.top })));
  } finally { await t.close(); }
  return out;
}


/* ---------------------------------------------------------------------- */
/* The sound of a rest (sound/audio.js setRest, prepareRest, auditionBirds; app.js restSounding, nextRestChangeS) */
var D_REST = Math.pow(10, -10 / 20) - 1;          // restDuck in a rest of Softer: the dry water at −10 dB
function gains(t) {
  return t.eval(function () {
    var a = window.Hourglass.audio;
    return { duck: a.restDuck ? a.restDuck.gain.value : null, soft: a.restSoft ? a.restSoft.gain.value : null, running: a.isRunning(), phase: window.Hourglass.seq.phase,
             flip: window.Hourglass.flip.active, ctx: a.ctx ? a.ctx.currentTime : null };
  });
}
async function softApp(env, routes) {
  var st = {}; st[KEY] = { ambience: 'brook' };
  var t = await env.open({ init: pageInit, routes: routes, storage: st });
  var out = [];
  try {
    await t.eval(function () { window.Hourglass.setDuration(10000, 10000, 2); });
    await sleep(1400);
    await t.eval(function () { window.Hourglass.audio.unlock(); window.Hourglass.start(); });   // (as a first touch would: the sound engine made)
    await sleep(800);
    var w = await gains(t);
    await jumpTo(t, 1500);
    await until(t, function () { return window.Hourglass.seq.phase === 1; }, 9000);
    await sleep(3000);
    var r = await gains(t);
    await jumpTo(t, 1500);
    await until(t, function () { var H = window.Hourglass; return H.seq.phase === 2 && !H.seq.gap && !H.flip.active; }, 15000);
    // read 8.5τ after the rest's sound was ended (by the context's clock, as the engine set it), in the page: before
    // 10τ, where Chromium puts a setTarget on its target of itself, so that a copy with no exact value can fail
    var b = await t.eval(function () {
      return new Promise(function (done) {
        var a = window.Hourglass.audio, p = a._rp.duck, at = p.t + 8.5 * a.constructor.REST.tauOut;
        (function look() {
          if (a.ctx.currentTime < at) { setTimeout(look, 10); return; }
          done({ duck: a.restDuck.gain.value, soft: a.restSoft.gain.value, running: a.isRunning(), phase: window.Hourglass.seq.phase,
                 flip: window.Hourglass.flip.active, ctx: a.ctx.currentTime, since: +(a.ctx.currentTime - p.t).toFixed(3) });
        })();
      });
    });
    out.push(result('work', 'in a work the soft path is shut: restDuck and restSoft exactly 0', w.running && w.duck === 0 && w.soft === 0, JSON.stringify(w)));
    out.push(result('rest', 'the glass standing for its rest: the dry water going down to −10 dB (restDuck past 60 % of the way to ' + D_REST.toFixed(3) + ' 3 s in) and the soft copy up',
      r.phase === 1 && r.duck < 0.6 * D_REST && r.soft > 0.6 * (1 + D_REST), JSON.stringify(r)));
    out.push(result('back', 'in the next work, 8τ after its turn began (read at 8.5τ): both exactly 0 again', b.phase === 2 && b.duck === 0 && b.soft === 0, JSON.stringify(b)));
  } finally { await t.close(); }
  return out;
}

async function hiddenRest(env, routes) {
  var st = {}; st[KEY] = { ambience: 'brook' };
  var WORK = 10000, REST = 10000;
  var t = await env.open({ init: pageInit, initArg: { freeze: true }, routes: routes, storage: st });
  var out = [];
  try {
    await t.eval(function (a) { window.Hourglass.setDuration(a[0], a[1], 2); }, [WORK, REST]);
    await sleep(1400);
    await t.eval(function () { window.Hourglass.audio.unlock(); window.Hourglass.start(); });   // (as a first touch would: the sound engine made)
    await sleep(800);
    // every automation of restDuck's gain from now on, with the context's time as it was asked
    var h = await t.eval(function () {
      var a = window.Hourglass.audio, p = a.restDuck.gain, ev = window.__restEv = [];
      ['setValueAtTime', 'setTargetAtTime', 'linearRampToValueAtTime', 'cancelScheduledValues', 'cancelAndHoldAtTime'].forEach(function (m) {
        var f = p[m];
        if (f) p[m] = function () { ev.push([m, a.ctx.currentTime].concat([].slice.call(arguments))); return f.apply(p, arguments); };
      });
      var H = window.Hourglass;
      window.__jump(H.timer.rem - 1000);
      window.__hide(true);                                 // (the hidden handler ticks the clock: 1 s of the work is left)
      return { now: a.ctx.currentTime, rem: H.timer.rem, phase: H.seq.phase, running: a.isRunning() };
    });
    await sleep(1600);                                      // through the work's end, hidden
    var e1 = await t.eval(function () { return { ev: window.__restEv.slice(), phase: window.Hourglass.seq.phase, rem: window.Hourglass.timer.rem }; });
    await sleep(4000);                                      // ten calls of the 400 ms interval
    var e2 = await t.eval(function () { return window.__restEv.length; });
    var end = h.now + h.rem / 1000, back = end + REST / 1000;
    var targets = e1.ev.filter(function (q) { return q[0] === 'setTargetAtTime'; });
    var down = targets.filter(function (q) { return Math.abs(q[2] - D_REST) < 1e-3 && Math.abs(q[4] - 1.5) < 1e-6; });
    var up = targets.filter(function (q) { return q[2] === 0 && Math.abs(q[4] - 0.8) < 1e-6; });
    out.push(result('ahead', 'hidden a second before a work\'s end, no frames: the softening is set for that end (within 0.15 s) and the return for the rest\'s end, the settle not waited for (within 0.15 s)',
      h.running && e1.phase === 1 && down.length >= 1 && Math.abs(down[0][3] - end) < 0.15 && up.length >= 1 && Math.abs(up[up.length - 1][3] - back) < 0.15,
      JSON.stringify({ hidden: h, workEnd: +end.toFixed(3), restEnd: +back.toFixed(3), down: down.map(function (q) { return +q[3].toFixed(3); }), up: up.map(function (q) { return +q[3].toFixed(3); }), all: e1.ev.length })));
    out.push(result('quiet', 'ten more calls of the hidden interval add nothing', e2 === e1.ev.length && e1.ev.length > 0, e1.ev.length + ' then ' + e2));
    // shown again and paused in the rest: the scheduled return is taken back, the sound stays at the rest's level past it
    await t.eval(function () { window.__hide(false); });
    await sleep(500);
    await t.eval(function () { window.Hourglass.pause(); });
    var waitS = Math.max(0, (back + 1.2) - (await gains(t)).ctx);
    await sleep(Math.round(waitS * 1000));
    var p = await gains(t);
    var st2 = await t.eval(function () { return window.Hourglass.timer.state; });
    out.push(result('held', 'shown, then paused in the rest: 1.2 s after the return that had been set the dry water is still at the rest\'s −10 dB (within 0.02)',
      st2 === 'paused' && p.phase === 1 && p.ctx > back + 1 && Math.abs(p.duck - D_REST) < 0.02, JSON.stringify({ state: st2, gains: p, setFor: +back.toFixed(3) })));
  } finally { await t.close(); }
  return out;
}

async function birdsApp(env, routes) {
  var out = [];
  // a launch with Birds and a sequence stored: nothing made
  var st = {}; st[KEY] = { ambience: 'brook', restSound: 'birds', durationMs: 1500000, restMs: 300000, rounds: 4 };
  var t = await env.open({ init: pageInit, routes: routes, storage: st });
  try {
    await sleep(2500);
    var a = await t.eval(function () { var A = window.Hourglass.audio, B = A._birds;   // (named, not the buffers: printed whole they are megabytes)
      return { mode: A.restSound, birds: B ? (B.srcs ? 'playing' : B.job ? 'being made' : B.raw ? 'made, not playing' : 'made') : null, rest: window.Hourglass.seq.rest }; });
    out.push(result('boot', 'a launch with Birds and a sequence stored makes no birds (the mode only)', a.mode === 'birds' && a.rest === 300000 && a.birds === null, JSON.stringify(a)));
    await t.eval(function () { window.Hourglass.audio.unlock(); window.Hourglass.start(); });   // (as a first touch would: the sound engine made)
    var made = await until(t, function () { var b = window.Hourglass.audio._birds; return !!(b && b.srcs); }, 6000);
    var b = await t.eval(function () { var B = window.Hourglass.audio._birds; return { made: !!(B && B.srcs), rem: window.Hourglass.timer.rem, phase: window.Hourglass.seq.phase }; });
    out.push(result('start', 'the Start of a sequence of 25 minutes with Birds: the birds made and playing (silent) within 6 s, its rest still 25 minutes away', made && b.phase === 0 && b.rem > 1400000, JSON.stringify(b)));
  } finally { await t.close(); }
  // the row
  t = await env.open({ init: pageInit, routes: routes, storage: (function () { var q = {}; q[KEY] = { durationMs: 1500000, restMs: 300000, rounds: 4 }; return q; })() });
  try {
    await sleep(1200);
    var row = function () {
      return t.eval(function (key) {
        var g = document.getElementById('rest-sound'), on = g ? [].slice.call(g.querySelectorAll('[role="radio"]')).filter(function (x) { return x.getAttribute('aria-checked') === 'true'; }) : [];
        var A = window.Hourglass.audio, B = A._birds;
        return { words: g ? [].slice.call(g.querySelectorAll('button')).map(function (x) { return x.textContent.trim(); }).join('|') : null, on: on.map(function (x) { return x.dataset.restSound; }).join(),
                 saved: (JSON.parse(localStorage.getItem(key) || '{}')).restSound, mode: A.restSound, birds: !!B, made: !!(B && (B.srcs || B.job || B.raw)) };
      }, KEY);
    };
    var r0 = await row();
    await tune.tap(t, '[data-rest-sound="birds"]');
    await sleep(300);
    var made = await until(t, function () { var b = window.Hourglass.audio._birds; return !!(b && b.srcs); }, 6000);
    var r1 = await row();
    await tune.tap(t, '[data-rest-sound="soft"]');
    await sleep(300);
    var r2 = await row();
    out.push(result('row', 'Tune\'s "During a rest": Softer | Birds, Softer as the app comes; Birds checked alone, saved, told, and with a rest set made; Softer again saved, told, and the birds let go',
      r0.words === 'Softer|Birds' && r0.on === 'soft' && r0.mode === 'soft' && !r0.birds && r1.on === 'birds' && r1.saved === 'birds' && r1.mode === 'birds' && made &&
      r2.on === 'soft' && r2.saved === 'soft' && r2.mode === 'soft' && !r2.birds,
      JSON.stringify({ before: r0, birds: r1, soft: r2 })));
  } finally { await t.close(); }
  return out;
}

/** The birds as the engine has them, and their gains: (in the page) */
function birdState(t) {
  return t.eval(function () {
    var a = window.Hourglass.audio, b = a._birds, H = window.Hourglass, S = a.constructor._birdSynth;
    return { ready: !!a.ready, birds: b ? (b.srcs ? (b.srcs.length === 2 ? 'playing' : b.srcs.length + ' sources') : b.raw ? 'made, not playing' : 'being made') : 'none',
             bird: a.birdBus ? a.birdBus.gain.value : null, course: a.birdCourse ? a.birdCourse.gain.value : null,
             duck: a.restDuck ? a.restDuck.gain.value : null, soft: a.restSoft ? a.restSoft.gain.value : null,
             kb: S && a.ready ? S.BIRD.K * a._ambGain() : null, state: H.timer.state, phase: H.seq.phase };
  });
}
/**
 * BIRDS, more (the sound round's fixes): a running sequence found at a launch with Birds makes nothing
 * before a touch, and its birds play in its rest after one (heard above 1.5 kHz); Birds pressed in Tune
 * is heard for about 8 s, then kept silent for the glass's rest and let go with the rest; Softer ends that; the Ambience level
 * row is there with Birds and no water.
 */
async function birdsMore(env, routes) {
  var out = [], t, errs = [];
  // a running sequence with Birds and no water, found at a launch
  t = await env.open({ init: pageInit, routes: routes, storage: store({ ambience: 'none', restSound: 'birds', chime: false, durationMs: 20000, restMs: 30000, rounds: 2 }) });
  try {
    await sleep(1500);
    await t.eval(function () { window.Hourglass.audio.unlock(); window.Hourglass.start(); });
    await sleep(2500);
    await t.eval(function () { window.dispatchEvent(new Event('pagehide')); });
    await sleep(200);
    await t.reload();
    await sleep(3000);
    var L = await birdState(t);
    out.push(result('launch', 'a running sequence with Birds found at a launch: before any touch the engine is not made and no birds are', L.state === 'running' && !L.ready && L.birds === 'none', JSON.stringify(L)));
    await t.eval(function () { window.Hourglass.audio.unlock(); });                      // (the first touch)
    await until(t, function () { var b = window.Hourglass.audio._birds; return !!(b && b.srcs); }, 6000);
    // the output above 1.5 kHz (two 2nd-order highpasses), its level every 100 ms
    await t.eval(function () {
      var a = window.Hourglass.audio, c = a.ctx, h1 = c.createBiquadFilter(), h2 = c.createBiquadFilter(), an = c.createAnalyser(), buf = new Float32Array(2048), lv = window.__hi = [];
      h1.type = h2.type = 'highpass'; h1.frequency.value = h2.frequency.value = 1500; an.fftSize = 2048;
      a.out.connect(h1); h1.connect(h2); h2.connect(an);
      window.__hiIv = setInterval(function () { an.getFloatTimeDomainData(buf); var s = 0; for (var i = 0; i < buf.length; i++) s += buf[i] * buf[i]; lv.push([window.Hourglass.seq.phase, s > 0 ? 10 * Math.log10(s / buf.length) : -200]); }, 100);
      window.__jump(window.Hourglass.timer.rem - 1500);
    });
    await until(t, function () { return window.Hourglass.seq.phase === 1; }, 9000);
    await sleep(5000);
    var R = await birdState(t);
    await sleep(15000);
    var hi = await t.eval(function () { clearInterval(window.__hiIv); return window.__hi.filter(function (q) { return q[0] === 1; }).map(function (q) { return q[1]; }); });
    var rest = hi.slice(40).sort(function (x, y) { return x - y; });                    // (4 s into the rest on: the birds faded in)
    var med = rest.length ? rest[Math.floor(rest.length / 2)] : -200, top = rest.length ? rest[rest.length - 1] : -200, over = rest.filter(function (v) { return v >= med + 12; }).length;
    out.push(result('restored', 'after the first touch, in its rest: the birds made and playing, their gain open to their level (within 2 %) and their course open; heard above 1.5 kHz (the loudest 100 ms at least 12 dB over the median, three times or more, and over −90 dBFS)',
      R.phase === 1 && R.birds === 'playing' && R.kb > 0 && Math.abs(R.bird - R.kb) <= 0.02 * R.kb && R.course > 0.99 && rest.length >= 100 && top >= med + 12 && over >= 3 && top > -90,
      JSON.stringify({ rest: R, above1k5: { readings: rest.length, median: +med.toFixed(1), loudest: +top.toFixed(1), over12: over } })));
  } finally { errs = errs.concat(t.errors); await t.close(); }
  // Birds pressed in Tune, on a glass with a rest that waits (a plain one has no row for it), a brook running: heard for
  // about 8 s, the water as it was, then silent and kept for the rest; a glass without a rest, and they are let go
  var REST_GLASS = { ambience: 'brook', durationMs: 1500000, restMs: 300000, rounds: 4 };
  t = await env.open({ init: pageInit, routes: routes, storage: store(REST_GLASS) });
  try {
    await sleep(1200);
    await tune.tap(t, '[data-rest-sound="birds"]');
    var A = [];
    for (var i = 0; i < 28; i++) { await sleep(500); A.push(await birdState(t)); }
    var open = A.filter(function (q) { return q.kb > 0 && q.bird >= 0.95 * q.kb && q.course > 0.99; }).length;
    var dry = A.every(function (q) { return q.duck === 0 && q.soft === 0; }), last = A[A.length - 1];
    out.push(result('audition', 'Birds pressed in Tune with a glass that has a rest, waiting: their gain opens to their level (95 %) with their course, the water not softened (restDuck and restSoft exactly 0); 14 s on the gain is exactly 0, and the birds are kept for the rest',
      open >= 4 && dry && last.bird === 0 && last.birds === 'playing',
      JSON.stringify({ open: open + ' of ' + A.length + ' readings', level: A[0].kb, water: dry ? 'as it was' : 'softened', each: A.filter(function (q, k) { return k % 4 === 3; }).map(function (q) { return [q.birds, +(q.bird || 0).toFixed(4), +(q.course || 0).toFixed(3)]; }), last: last })));
    await tune.close(t); await sleep(400);
    await t.page.tap('#durations [data-quick="1"]');
    await until(t, function () { return !window.Hourglass.audio._birds; }, 6000);
    var gone = await birdState(t);
    out.push(result('let-go', '... and a quick duration, which has no rest, lets them go', gone.birds === 'none' && last.birds === 'playing', JSON.stringify(gone)));
  } finally { errs = errs.concat(t.errors); await t.close(); }
  // Birds pressed, then Softer 3 s on: the audition ends, the birds let go
  t = await env.open({ init: pageInit, routes: routes, storage: store(REST_GLASS) });
  try {
    await sleep(1200);
    await tune.tap(t, '[data-rest-sound="birds"]');
    await sleep(3000);
    var s0 = await birdState(t);
    await tune.tap(t, '[data-rest-sound="soft"]');
    await sleep(5000);
    var s1 = await birdState(t);
    out.push(result('softer', 'Softer pressed during that audition: it ends (their gain exactly 0 within 5 s) and the birds are let go',
      s0.kb > 0 && s0.bird >= 0.9 * s0.kb && s1.bird === 0 && s1.birds === 'none', JSON.stringify({ birds: s0, softer: s1 })));
  } finally { errs = errs.concat(t.errors); await t.close(); }
  // the Ambience level row (in Balance, unfolded): with no water, there while Birds is chosen and the glass has a rest
  t = await env.open({ init: pageInit, routes: routes, storage: store({ ambience: 'none', restSound: 'birds', durationMs: 1500000, restMs: 300000, rounds: 4 }) });
  try {
    await sleep(1200);
    var shown = function () { return t.eval(function () { var r = document.getElementById('amb-row'); return !r.hidden && r.getClientRects().length > 0 ? 'shown' : (r.hidden ? 'hidden' : 'no box'); }); };
    await tune.show(t, '#sand-level');                    // (the fold open: a row in it has a box, or is hidden)
    var w0 = await shown();
    await tune.tap(t, '[data-rest-sound="soft"]');
    await sleep(300);
    var w1 = await shown();
    await tune.tap(t, '[data-rest-sound="birds"]');
    await sleep(300);
    var w2 = await shown();
    await t.eval(function () { window.Hourglass.setDuration(300000); });      // (as a quick duration does)
    await sleep(300);
    var w3 = await shown();
    out.push(result('level-row', 'no water chosen, a glass with a rest: the Ambience level row is there with Birds (at a launch, and Birds pressed again) and not with Softer; and it goes with the rest',
      w0 === 'shown' && w1 === 'hidden' && w2 === 'shown' && w3 === 'hidden', JSON.stringify({ launch: w0, softer: w1, birds: w2, noRest: w3 })));
  } finally { errs = errs.concat(t.errors); await t.close(); }
  out.push(result('errors', 'no page or console errors', errs.length === 0, errs.slice(0, 3).join(' | ')));
  return out;
}

/**
 * END (the sound round's fixes): the end of a sequence's last rest. The dry water (ambBus × ambEnd ×
 * (1 + restDuck)) never comes back above where it was at the end while the ambience recedes under the
 * bowl, Softer and Birds, the page shown and hidden, and a long break; the next Start or a reset brings
 * the rest's gains back to exactly 0.
 */
async function endVariant(env, routes, v) {
  var t = await env.open({ init: pageInit, initArg: v.hidden ? { freeze: true } : undefined, routes: routes,
                           storage: store({ ambience: 'brook', ambienceLevel: 0.5, chime: false, restSound: v.mode, longMs: v.long || 0 }) });
  try {
    await t.eval(function (n) { window.Hourglass.setDuration(10000, 10000, n); }, v.rounds);
    await sleep(1400);
    // the sound engine made (as a first touch would) and the brook playing before the Start, so that its coming in
    // (3 s from the Start) is over long before the end: made late, under load, it can still be rising at the end,
    // which is the ambience arriving and no rest's doing
    await t.eval(function () { window.Hourglass.audio.unlock(); });
    await until(t, function () { var a = window.Hourglass.audio; return a.ready && a.ctx.state === 'running' && !!a._amb; }, 30000);
    await t.eval(function () { window.Hourglass.start(); });
    for (var k = 0; k < 60; k++) {                                              // into the last rest, a work's end at a time
      await sleep(800);
      var ph = await t.eval(function () { var H = window.Hourglass; return [H.seq.phase, H.seq.gap, H.flip.active, H.timer.state]; });
      if (ph[0] === 2 * v.rounds - 1 && !ph[1] && !ph[2]) break;
      if (!ph[1] && !ph[2] && ph[3] === 'running') await t.eval(function () { var T = window.Hourglass.timer; if (T.rem > 1600) window.__jump(T.rem - 1500); });
    }
    await sleep(3000);
    await t.eval(function (hid) {
      var Hg = window.Hourglass, a = Hg.audio, log = window.__end = [];
      window.__endIv = setInterval(function () {
        log.push([Date.now(), Hg.timer.state, a.ambBus.gain.value * a.ambEnd.gain.value * (1 + a.restDuck.gain.value), !!a._rise]);
      }, 20);
      window.__jump(Hg.timer.rem - 1500);
      if (hid) window.__hide(true);
    }, !!v.hidden);
    await sleep(1500 + v.watch * 1000);
    var log = await t.eval(function () { return window.__end.slice(); });
    var A = await t.eval(function () { var a = window.Hourglass.audio; return a._ambGain() * a.ambEnd.gain.value; });   // (the water's own level)
    if (v.hidden) await t.eval(function () { window.__hide(false); });
    var res = { name: v.name, back: null };
    var iE = -1;
    for (var j = 0; j < log.length; j++) if (log[j][1] === 'done') { iE = j; break; }
    if (iE < 0) { res.ok = false; res.say = 'never done'; }
    else {
      // (above: more than 2 % over the end's value and more than 80 dB under the water's own level; the dry water is
      // exactly 0 at the end of a long rest with Birds)
      var vE = log[iE][2], after = log.slice(iE), mx = after[0], at5 = null, lim = vE * 1.02 + 1e-4 * A;
      after.forEach(function (q) { if (q[2] > mx[2]) mx = q; if (at5 === null && q[0] - log[iE][0] >= 5000) at5 = q[2]; });
      res.ok = A > 0 && mx[2] <= lim && at5 !== null && at5 <= 0.5 * vE;
      var g = function (x) { return x === null ? '?' : x.toPrecision(3); };
      res.say = 'at the end ' + g(vE) + ', highest after ' + g(mx[2]) + ' (' + ((mx[0] - log[iE][0]) / 1000).toFixed(2) + ' s on' + (mx[2] > lim ? ', ABOVE ' + g(lim) : '') +
                '), 5 s on ' + g(at5) + ', watched ' + ((log[log.length - 1][0] - log[iE][0]) / 1000).toFixed(1) + ' s (the water\'s level ' + g(A) +
                (log[iE][3] ? '; the ambience still coming in at the end' : '') + ')';
    }
    if (v.then) {
      await t.eval(function (how) { if (how === 'start') window.Hourglass.start(); else window.Hourglass.reset(); }, v.then);
      await sleep(7500);                                                          // (8τ of the slowest, restDuck's 0.8 s, and some)
      res.back = await t.eval(function () { var a = window.Hourglass.audio; return { duck: a.restDuck.gain.value, soft: a.restSoft.gain.value, bird: a.birdBus.gain.value, state: window.Hourglass.timer.state, phase: window.Hourglass.seq.phase }; });
      res.back.how = v.then;
    }
    await t.eval(function () { clearInterval(window.__endIv); });
    res.errors = t.errors.slice();
    return res;
  } finally { await t.close(); }
}
async function endCase(env, routes) {
  var V = [
    { name: 'Softer, shown', mode: 'soft', rounds: 1, watch: 8, then: 'start' },
    { name: 'Birds, shown, past the end of the rest\'s sound', mode: 'birds', rounds: 1, watch: 23 },
    { name: 'Softer, hidden', mode: 'soft', rounds: 1, watch: 8, hidden: true, then: 'reset' },
    { name: 'Birds, hidden', mode: 'birds', rounds: 1, watch: 8, hidden: true, then: 'start' },
    { name: 'Softer, a long break', mode: 'soft', rounds: 2, long: 10000, watch: 8 }
  ];
  var R = await Promise.all(V.map(function (v) { return endVariant(env, routes, v); }));
  var say = function (r) { return r.name + ': ' + r.say; };
  var out = [];
  out.push(result('soft', 'a one-round glass with Softer, shown: the dry water never above its level at the glass\'s end (2 %, and 80 dB under the water\'s own level counted as silence), and receding (half of it at most 5 s on)', R[0].ok, say(R[0])));
  out.push(result('birds', 'the same with Birds, watched 23 s: past the moment the rest\'s sound ends (20.75 s after the end) the dry water still never comes back up', R[1].ok, say(R[1])));
  out.push(result('hidden', 'the same with the page hidden through the end (no frames), Softer and Birds', R[2].ok && R[3].ok, say(R[2]) + '; ' + say(R[3])));
  out.push(result('long', 'the same at the end of a long break', R[4].ok, say(R[4])));
  var backs = [R[0], R[2], R[3]].map(function (r) { return r.back; });
  out.push(result('back', 'the next Start (Softer shown, Birds hidden) or a reset (Softer hidden) within the rest\'s sound: 7.5 s on restDuck, restSoft and the birds\' gain are exactly 0',
    backs.every(function (b) { return b && b.duck === 0 && b.soft === 0 && b.bird === 0; }), JSON.stringify(backs)));
  var errs = [].concat.apply([], R.map(function (r) { return r.errors || []; }));
  out.push(result('errors', 'no page or console errors', errs.length === 0, errs.slice(0, 3).join(' | ')));
  return out;
}

/* ---------------------------------------------------------------------- */

/* ====================================================================== */
/* The pill, the menu, the cards, choosing and keeping a pattern, and the light (spec sections 2 to 6) */

/** A file of the tree served with each [from, to] changed once (each `from` must be there exactly once). */
function faultIn(file, pairs) {
  return function (env) {
    var src = fs.readFileSync(path.join(env.root, file), 'utf8');
    pairs.forEach(function (p) {
      if (src.split(p[0]).length !== 2) throw new Error('control: "' + p[0] + '" is not in ' + file + ' exactly once');
      src = src.replace(p[0], p[1]);
    });
    return serveType(env, file, src);
  };
}
function serveType(env, file, body) {
  var origin = env.url.replace(/\/$/, '');
  var html = file === 'index.html', type = html ? 'text/html; charset=utf-8' : /\.css$/.test(file) ? 'text/css' : 'text/javascript';
  return { url: function (u) { return u.origin === origin && (u.pathname === '/' + file || (html && u.pathname === '/')); }, handler: function (route) {
    route.fulfill({ status: 200, contentType: type, body: body });
  } };
}
var oldCss = null;
var OLD_CSS = { name: '9426982\'s styles.css', route: function (env) { if (oldCss === null) oldCss = base.show(OLD, 'styles.css'); return serveType(env, 'styles.css', oldCss); } };
/** 84f5fe1's own files in place of the tree's: the Patterns pill and its sheet as the review found them (before the hover, hit-area, label, glyph, words and contrast fixes). Its app.js over today's page finds there what that page has lost (lib/oldapp.js). */
var PAT = '84f5fe1', patSrc = {};
function patOld(files) {
  return { name: PAT + '\'s ' + files.join(' and '), route: function (env) {
    var origin = env.url.replace(/\/$/, '');
    return files.map(function (file) {
      if (file === 'app.js' && files.indexOf('index.html') < 0) return OLDAPP.serveOld(env, PAT);
      if (!patSrc[file]) patSrc[file] = base.show(PAT, file);
      var html = file === 'index.html', type = html ? 'text/html' : /\.css$/.test(file) ? 'text/css' : 'text/javascript';
      return { url: function (u) { return u.origin === origin && (u.pathname === '/' + file || (html && u.pathname === '/')); }, handler: function (route) {
        route.fulfill({ status: 200, contentType: type, body: patSrc[file] });
      } };
    });
  } };
}
/**
 * 84f5fe1's glyph alone, in today's page and style sheet: its drawing, and its one rule. (Its whole
 * index.html is no control any more: today's app.js does not start on that page, and the check failed
 * for that and not for the glyph.)
 */
function patGlyph(env) {
  function one(text, re, what) { var m = text.match(re); if (!m) throw new Error('control: no ' + what); return m[0]; }
  var DRAWN = /id="pill-patterns"[^>]*>\s*<svg[\s\S]*?<\/svg>/, RULE = /#duration-row \.pill-patterns \.ic \{[^}]*\}/;
  var now = function (file) { return fs.readFileSync(path.join(env.root, file), 'utf8'); };
  return [faultIn('index.html', [[one(now('index.html'), DRAWN, 'glyph in index.html'), one(base.show(PAT, 'index.html'), DRAWN, 'glyph in index.html at ' + PAT)]])(env),
          faultIn('styles.css', [[one(now('styles.css'), RULE, 'rule for the glyph'), one(base.show(PAT, 'styles.css'), RULE, 'rule for the glyph at ' + PAT)]])(env)];
}
function settingsOf(t) { return t.eval(function (k) { return JSON.parse(localStorage.getItem(k) || '{}'); }, KEY); }
function store(o) { var st = {}; st[KEY] = o; return st; }

// what the menu shows, typed here from the checked sources (spec 2.1 to 2.3)
var ROWS = [
  ['focus', 'pomodoro', '25/5', '×4+15', '', '25/5, 25 minutes, then rest 5 minutes, 4 rounds, then a long break of 15 minutes', [1500000, 300000, 4, 900000]],
  ['focus', '52-17', '52/17', '', '', '52/17, 52 minutes, then rest 17 minutes', [3120000, 1020000, 1, 0]],
  ['focus', '50-10', '50/10', '', '', '50/10, 50 minutes, then rest 10 minutes', [3000000, 600000, 1, 0]],
  ['focus', '90-20', '90/20', '', '', '90/20, 90 minutes, then rest 20 minutes', [5400000, 1200000, 1, 0]],
  ['calm', 'coherent', 'Coherent breathing', '4·6', '5 min', 'Coherent breathing, in 4, out 6, 5 minutes', [300000, 0, 1, 0]],
  ['calm', 'box', 'Box breathing', '4·4·4·4', '5 min', 'Box breathing, in 4, hold 4, out 4, hold 4, 5 minutes', [300000, 0, 1, 0]],
  ['calm', '478', '4-7-8 breathing', '×4', '', '4-7-8 breathing, four breaths, 1 minute 16 seconds', [76000, 0, 1, 0]],
  ['calm', 'sigh', 'Cyclic sighing', '', '5 min', 'Cyclic sighing, 5 minutes', [300000, 0, 1, 0]],
  ['calm', 'sit', 'Quiet sit', '', '10 min', 'Quiet sit, 10 minutes', [600000, 0, 1, 0]]
];
var CARDS = {
  pomodoro: [['pat-aka', 'Known as the Pomodoro Technique®'], ['pat-ev', 'Tested in small studies'],
    ['pat-text', '25 minutes of work, a 3–5 minute break (here 5); after four, a longer 15–30 minute break (here 15). Devised by Francesco Cirillo as a student in the late 1980s; described in his 2006 paper. Small student studies give mixed results against breaks taken at will.'],
    ['pat-caution', 'Pomodoro Technique® is a trademark claimed by Francesco Cirillo. This app is not affiliated with or endorsed by him.'],
    ['pat-src', 'Cirillo, The Pomodoro Technique, 2006']],
  '52-17': [['pat-ev', 'A company\'s own data'],
    ['pat-text', '52 minutes of work, 17 off. In 2014 DeskTime, a time-tracking company, reported this as the rhythm of its top 10% of users, ranked by its own app-based score. Not peer-reviewed; its later data gave 112/26 (2021) and 75/33 (2025).'],
    ['pat-src', 'DeskTime in The Daily Muse, 2014 (Mashable copy); DeskTime blog, 2024']],
  '50-10': [['pat-ev', 'A convention, no single source'],
    ['pat-text', '50 minutes of work, a 10-minute break: a common rule of thumb with no single author. UK workplace guidance on screen work gives \'5–10 minutes after 50–60 minutes\' as an example of short, frequent breaks. Not tested as a timer pattern.'],
    ['pat-src', 'Convention; example from HSE screen-work guidance, 2003']],
  '90-20': [['pat-ev', 'An idea from research, not tested as a timer'],
    ['pat-text', '90 minutes of work, 20 of rest. Drawn from Kleitman\'s idea of a roughly 90-minute rest–activity cycle, clear in sleep but disputed when awake, and turned into a break rule by Rossi (1991). Not tested as a timer.'],
    ['pat-src', 'Kleitman, 1982 (abstract); Kirkus review of Rossi & Nimmons, 1991']],
  coherent: [['pat-ev', 'Tested in trials, mostly with biofeedback'],
    ['pat-text', 'Slow breathing at about six breaths a minute, here in for 4 seconds and out for 6. From heart-rhythm biofeedback research by Vaschillo and Lehrer. Trials, mostly with biofeedback and weeks of practice, show modest drops in stress and anxiety. Breathe gently; stop if dizzy.'],
    ['pat-src', 'Lehrer, Vaschillo & Vaschillo, 2000; Lehrer et al. meta-analysis, 2020']],
  box: [['pat-ev', 'Tested in small studies'],
    ['pat-text', 'Breathe in 4, hold 4, out 4, hold 4. Used for stress in police and military training, and taught as "box breathing" by former Navy SEAL Mark Divine. Small studies only; in one trial it did no better than brief meditation.'],
    ['pat-caution', 'Shorten all counts if straining. Stop if dizzy.'],
    ['pat-src', 'Divine, Time, 2016; Balban et al., Cell Reports Medicine, 2023']],
  '478': [['pat-ev', 'Tested in small studies'],
    ['pat-text', 'In through the nose for 4, hold for 7, out through the mouth for 8, four times. Taught by physician Andrew Weil. A few small studies, mixed results. Weil suggests no more than four breaths at a time at first.'],
    ['pat-caution', 'Light-headedness may occur at first; stop if dizzy.'],
    ['pat-src', 'Weil, 4-7-8 Breath (patient handout, University of Arizona)']],
  sigh: [['pat-ev', 'Tested in one small trial'],
    ['pat-text', 'Two breaths in through the nose, the second a short top-up, then a long, slow breath out. In one small Stanford trial (2023), 5 minutes a day lifted mood a little more than brief meditation; anxiety fell equally. The light\'s timing is ours.'],
    ['pat-caution', 'Exhale slowly without forcing; stop if dizzy.'],
    ['pat-src', 'Balban et al., Cell Reports Medicine, 2023']],
  sit: [['pat-ev', 'Taught programmes tested in trials'],
    ['pat-text', 'Sit quietly for 10 or 20 minutes; the light stays off. Taught meditation programmes show small-to-moderate drops in anxiety, depression and pain in randomised trials. A plain silent sit is less studied. Stop if it brings up distress. Not a treatment.'],
    ['pat-src', 'Goyal et al., JAMA Internal Medicine, 2014']],
  focus: [['pat-text', 'Short breaks tend to leave people less tired and more energetic, but their effect on how much gets done is small or unclear. In small student studies, fixed breaks and breaks taken at will have each come out ahead; no schedule is proven best.']],
  calm: [['pat-text', 'Breathing exercises have been tested in small randomised trials. Taken together, they show a small-to-moderate drop in reported stress, but the patterns are rarely compared with each other, and none is a treatment.']]
};

async function openMenu(t) {
  await t.eval(function () { document.getElementById('pill-patterns').click(); });
  await sleep(650);
}
function sheetShut(t) { return t.eval(function () { var s = document.getElementById('sheet-patterns'); return !s.classList.contains('open'); }); }

/* FIT */
async function fitCase(env, routes) {
  var bad = [], n = 0, out = [];
  var labels = [['Custom', null], ['25·5 ×4', [1500000, 300000, 4]], ['25·5 ×4+', 'pomodoro'], ['52·17', '52-17'], ['90·20', '90-20']];
  for (var w of [393, 360, 320, 600, 768, 1280]) for (var look of (w === 393 || w === 320 || w === 1280 ? ['dark', 'light'] : ['dark'])) {
    for (var quick of ['1,5,10,15,30,60', '99,99,99,99,99,99']) {
      var t = await env.open({ viewport: { width: w, height: w > 1000 ? 800 : 740 }, routes: routes, storage: store({ quick: quick, background: look }) });
      try {
        await sleep(500);
        var ls = labels.concat(w === 393 || w === 360 ? [['99:59·60 ×12', [5999000, 3600000, 12]]] : []);
        for (var i = 0; i < ls.length; i++) {
          var m = await t.eval(function (a) {
            var H = window.Hourglass, l = a.l;
            if (l[1] === null) H.setDuration(+a.q.split(',')[0] * 60000);
            else if (typeof l[1] === 'string') H.choosePattern(l[1]);
            else H.setDuration(l[1][0], l[1][1], l[1][2]);
            var d = document.getElementById('durations'), row = document.getElementById('duration-row'), c = document.getElementById('pill-custom');
            return { label: document.getElementById('custom-label').innerText, over: d.scrollWidth - d.clientWidth,   // (what the pill shows)
                     out: Math.round((c.getBoundingClientRect().right - row.getBoundingClientRect().right) * 10) / 10 };
          }, { l: ls[i], q: quick });
          n++;
          var want = ls[i][1] === 'pomodoro' && w > 340 ? '25·5 ×4+15' : ls[i][0];   // (the long break's minutes on any bar wider than 340 px)
          if (m.label !== want || m.over !== 0 || m.out > 0.5) bad.push(w + ' ' + look + ' ' + quick.slice(0, 2) + ' ' + JSON.stringify(m));
        }
        if (t.errors.length) bad.push(w + ' errors ' + t.errors[0]);
      } catch (e) { bad.push(w + ' ' + String(e.message || e).split('\n')[0]); } finally { await t.close(); }
    }
  }
  out.push(result('fit', 'the six, the Patterns pill and Custom with no scroll at 393, 360, 320, 600, 768 and 1280 px (both looks at 393, 320 and 1280), both quick lists, five labels ("25·5 ×4+15", at 320 "25·5 ×4+") and at 393 and 360 the longest',
    bad.length === 0 && n === 96, n + ' rows measured; ' + (bad.slice(0, 4).join(' | ') || 'all whole')));
  return out;
}
/** FIT, the long break: 25/5's "25·5 ×4+15" above 340 px and "+" alone at 320, and the longest figures with a long break, with no scroll. */
async function fitLongCase(env, routes) {
  var bad = [], maxBad = [], n = 0, nMax = 0;
  var SAY = 'Custom duration: 25 minutes, then rest 5 minutes, 4 rounds, then a long break of 15 minutes';
  function measure(t) {
    return t.eval(function () {
      var d = document.getElementById('durations'), row = document.getElementById('duration-row'), c = document.getElementById('pill-custom');
      return { label: document.getElementById('custom-label').innerText, aria: c.getAttribute('aria-label'), over: d.scrollWidth - d.clientWidth, rowOver: row.scrollWidth - row.clientWidth,
               out: Math.round((c.getBoundingClientRect().right - row.getBoundingClientRect().right) * 10) / 10 };
    });
  }
  for (var w of [430, 393, 360, 320, 1280]) for (var look of ['dark', 'light']) for (var quick of ['1,5,10,15,30,60', '99,99,99,99,99,99']) {
    // the longest a sequence can be, ending on the longest break (99:59, rest 60, ×12, long 60), saved and loaded
    var t = await env.open({ viewport: { width: w, height: w > 1000 ? 800 : 740 }, routes: routes,
                             storage: store({ quick: quick, background: look, durationMs: 5999000, restMs: 3600000, rounds: 12, longMs: 3600000 }) });
    try {
      await sleep(500);
      var tag = w + ' ' + look + ' ' + quick.slice(0, 2) + ' ';
      if (w !== 320) {   // (at 320 px even "99:59·60 ×12", with no long break, has never fitted)
        var x = await measure(t);
        nMax++;
        if (x.label.indexOf('99:59·60 ×12+') !== 0 || x.over !== 0 || x.rowOver !== 0 || x.out > 0.5) maxBad.push(tag + JSON.stringify(x));
      }
      await t.eval(function () { window.Hourglass.choosePattern('pomodoro'); });
      await sleep(100);
      var m = await measure(t);
      n++;
      if (m.label !== (w > 340 ? '25·5 ×4+15' : '25·5 ×4+') || m.aria !== SAY || m.over !== 0 || m.rowOver !== 0 || m.out > 0.5) bad.push(tag + JSON.stringify(m));
      if (t.errors.length) bad.push(tag + 'errors ' + t.errors[0]);
    } catch (e) { bad.push(w + ' ' + String(e.message || e).split('\n')[0]); } finally { await t.close(); }
  }
  return [
    result('fit25', '25/5 chosen: "25·5 ×4+15" on the pill at 430, 393, 360 and 1280 px and "25·5 ×4+" at 320, said in full as before, the row and the durations with no scroll, Custom inside (both looks, both quick lists)',
      bad.length === 0 && n === 20, n + ' bars; ' + (bad.slice(0, 3).join(' | ') || 'all whole')),
    result('fitmax', 'the longest figures with a long break (99:59, rest 60, ×12, long 60) with no scroll at 430, 393, 360 and 1280 px (both looks, both quick lists)',
      maxBad.length === 0 && nMax === 16, nMax + ' bars; ' + (maxBad.slice(0, 3).join(' | ') || 'all whole'))
  ];
}

/* PILL */
async function pillCase(env, routes) {
  var out = [];
  async function look(t) {
    // (read once the pill's own colour and ring have finished their 0.2 s glide: under load that can take longer than the wait)
    for (var i = 0; i < 30 && await t.eval(function () { var p = document.getElementById('pill-patterns'); return p.getAnimations({ subtree: true }).length > 0; }); i++) await sleep(100);
    return t.eval(function () {
      var p = document.getElementById('pill-patterns'), cs = getComputedStyle(p), probe = document.createElement('i');
      probe.style.color = document.documentElement.dataset.look === 'light' ? 'var(--accent-text)' : 'var(--accent)';
      p.parentNode.appendChild(probe);
      var acc = getComputedStyle(probe).color; probe.remove();
      // (where it stands: in the row of the six and Custom, or on a line of its own under them, as wide as the row)
      var pr = p.getBoundingClientRect(), dr = document.getElementById('durations').getBoundingClientRect(), cr = document.getElementById('pill-custom').getBoundingClientRect();
      return { cur: p.classList.contains('cur'), label: p.getAttribute('aria-label'), color: cs.color, acc: acc, ring: cs.boxShadow, bg: cs.backgroundColor,
               stroke: getComputedStyle(p.querySelector('.ic')).stroke, word: getComputedStyle(p.querySelector('.pat-word')).display, width: Math.round(pr.width),
               row: Math.round(document.getElementById('duration-row').getBoundingClientRect().width), inRow: Math.abs(pr.top - cr.top) < 1 && cr.left >= dr.right - 0.5 && pr.left >= cr.right - 0.5,
               under: pr.top >= cr.bottom - 0.5 && pr.top >= dr.top + 30 };
    });
  }
  for (var lk of ['dark', 'light']) {
    var t = await env.open({ routes: routes, viewport: { width: 393, height: 852 }, storage: store({ background: lk }) });
    try {
      await sleep(400);
      var dom = await t.eval(function () {
        var p = document.getElementById('pill-patterns'), d = document.getElementById('durations');
        return { prev: p.previousElementSibling && p.previousElementSibling.id, first: d.nextElementSibling && d.nextElementSibling.id, last: !p.nextElementSibling, inGroup: !!p.closest('[role="radiogroup"]'),
                 popup: p.getAttribute('aria-haspopup'), pressed: p.hasAttribute('aria-pressed'), checked: p.hasAttribute('aria-checked'), role: p.getAttribute('role') };
      });
      // the glyph: a rhythm on two levels, drawn 18 to 20 px in the stroke of the bar's own icons (Reset's)
      var g = await t.eval(function () {
        var ic = document.querySelector('#pill-patterns .ic'), r = ic.getBoundingClientRect(), d = ic.querySelector('path').getAttribute('d');
        var ys = (d.match(/M\s*[\d.]+[ ,][\d.]+/g) || []).map(function (m) { return +m.replace(/^M\s*/, '').split(/[ ,]/)[1]; });
        var lv = ys.filter(function (y, i) { return ys.indexOf(y) === i; }).sort(function (p, q) { return p - q; });
        var len = {}, seg, re = /M\s*[\d.]+[ ,]([\d.]+)\s*h\s*([\d.]+)/g;
        while ((seg = re.exec(d))) (len[+seg[1]] = len[+seg[1]] || []).push(+seg[2]);
        var mean = function (y) { var l = len[y] || []; return l.length ? l.reduce(function (p, q) { return p + q; }, 0) / l.length : 0; };
        var fam = document.querySelector('#btn-reset .ic'), fr = fam.getBoundingClientRect();
        return { w: +r.width.toFixed(1), h: +r.height.toFixed(1), levels: lv, strokes: ys.length, longHigh: lv.length === 2 && mean(lv[0]) > mean(lv[1]) && (len[lv[0]] || []).length >= 2 && (len[lv[1]] || []).length >= 2, sw: +(parseFloat(getComputedStyle(ic).strokeWidth) * r.width / 24).toFixed(2),
                 fam: +(parseFloat(getComputedStyle(fam).strokeWidth) * fr.width / 24).toFixed(2), cap: getComputedStyle(ic).strokeLinecap };
      });
      var a = await look(t);
      await t.eval(function () { window.Hourglass.choosePattern('pomodoro'); });
      await sleep(400);
      var b = await look(t);
      await t.eval(function () { document.querySelector('#durations .pill').click(); });
      await sleep(400);
      var c = await look(t);
      if (lk === 'dark') {
        out.push(result('dom', 'after the durations and Custom, the last of the row, outside the radio group, aria-haspopup "dialog", no aria-pressed, aria-checked or role',
          dom.first === 'pill-custom' && dom.prev === 'pill-custom' && dom.last && !dom.inGroup && dom.popup === 'dialog' && !dom.pressed && !dom.checked && dom.role === null, JSON.stringify(dom)));
        out.push(result('label', 'said "Patterns", then "Patterns: 25/5" with 25/5 chosen, and "Patterns" again after a quick pill',
          a.label === 'Patterns' && b.label === 'Patterns: 25/5' && c.label === 'Patterns' && !a.cur && b.cur && !c.cur, JSON.stringify([a.label, b.label, c.label])));
        out.push(result('word', 'at 393 px the glyph and the word "Patterns", on a line of its own under the six and Custom, as wide as the row (in 1.25.0 the glyph alone, 32 px wide, in their row)',
          a.word !== 'none' && a.under && !a.inRow && a.width === a.row && a.row > 300, JSON.stringify({ word: a.word, width: a.width, row: a.row, under: a.under, inRow: a.inRow })));
        out.push(result('glyph', 'the glyph reads as a control: 18 to 20 px, strokes on two levels at least 6 units apart (long high, short low, repeated), round caps, the stroke of the bar\'s icons (within 0.15 px)',
          g.w >= 18 && g.w <= 20 && g.levels.length === 2 && g.levels[1] - g.levels[0] >= 6 && g.strokes >= 4 && g.longHigh && g.cap === 'round' && Math.abs(g.sw - g.fam) <= 0.15, JSON.stringify(g)));
      }
      out.push(result('cur-' + lk, 'in the ' + lk + ' look a current pattern takes the accent in the glyph and the 1 px ring, with no fill',
        b.color === b.acc && b.stroke === b.acc && b.ring.indexOf(b.acc) >= 0 && b.bg === 'rgba(0, 0, 0, 0)' && a.color !== a.acc,
        JSON.stringify({ none: { color: a.color }, cur: b })));
    } finally { await t.close(); }
  }
  var t2 = await env.open({ routes: routes, viewport: { width: 1280, height: 800 } });
  try {
    await sleep(400);
    var w = await look(t2);
    out.push(result('wide', 'at 1280 px the glyph and the word "Patterns", in the row after the six and Custom', w.word !== 'none' && w.width > 60 && w.inRow && !w.under,
      JSON.stringify({ word: w.word, width: w.width, inRow: w.inRow, under: w.under })));
  } finally { await t2.close(); }
  return out;
}

/* MENU and CARDS */
async function menuCase(env, routes) {
  var t = await env.open({ routes: routes });
  var out = [];
  try {
    await sleep(400);
    await openMenu(t);
    var m = await t.eval(function () {
      var s = document.getElementById('sheet-patterns');
      var groups = [].map.call(s.querySelectorAll('.pat-group'), function (g) {
        return { head: g.querySelector('h3').textContent, picks: [].map.call(g.querySelectorAll('.pat-pick'), function (b) {
          var f = b.querySelector('.pat-fig'), len = f.querySelector('span');
          return [b.dataset.pattern, b.querySelector('.pat-name').textContent, len ? f.textContent.slice(0, f.textContent.length - len.textContent.length) : f.textContent,
                  len ? len.textContent : '', b.getAttribute('aria-label'),
                  b.parentNode.classList.contains('pat-row') && !!b.nextElementSibling && b.nextElementSibling.classList.contains('pat-q') && !b.querySelector('.pat-q')];
        }) };
      });
      return { title: s.querySelector('h2').textContent, groups: groups, titles: s.querySelectorAll('[title]').length, links: s.querySelectorAll('a, img').length,
               patRows: s.querySelectorAll('.pat-row').length, qs: s.querySelectorAll('.pat-q').length,
               extra: [].filter.call(s.querySelectorAll('.pat-row *'), function (e) { return !/^(pat-pick|pat-name|pat-fig|pat-len|pat-q|)$/.test(e.className); }).length };
    });
    var want = ROWS.map(function (r) { return [r[1], r[2], r[3], r[4], r[5], true]; });
    var got = [].concat.apply([], m.groups.map(function (g) { return g.picks; }));
    out.push(result('menu', 'the sheet "Patterns": Focus (4) and Calm (5) in the approved order, each pick\'s name, figures and spoken name exact, the pick and its "?" siblings',
      m.title === 'Patterns' && m.groups.length === 2 && m.groups[0].head === 'Focus' && m.groups[1].head === 'Calm' && m.groups[0].picks.length === 4 &&
      m.groups[1].picks.length === 5 && JSON.stringify(got) === JSON.stringify(want) && m.qs === 11,
      JSON.stringify(got.filter(function (g, i) { return JSON.stringify(g) !== JSON.stringify(want[i]); }).slice(0, 2)) + ' ' + JSON.stringify({ heads: m.groups.map(function (g) { return g.head; }), qs: m.qs })));
    var by = {}; got.forEach(function (g) { by[g[0]] = g; });
    out.push(result('breath', 'the Calm rows say their breath: Coherent "in 4, out 6", Box "in 4, hold 4, out 4, hold 4", 4-7-8 "four breaths" (its figure "×4"); Cyclic sighing and Quiet sit their lengths alone',
      !!(by.coherent && by.box && by['478'] && by.sigh && by.sit) && by.coherent[4] === 'Coherent breathing, in 4, out 6, 5 minutes' && by.box[4] === 'Box breathing, in 4, hold 4, out 4, hold 4, 5 minutes' &&
      by['478'][2] === '×4' && by['478'][4] === '4-7-8 breathing, four breaths, 1 minute 16 seconds' && by.sigh[4] === 'Cyclic sighing, 5 minutes' && by.sit[4] === 'Quiet sit, 10 minutes',
      JSON.stringify(['coherent', 'box', '478', 'sigh', 'sit'].map(function (k) { return by[k] && [by[k][2], by[k][4]]; }))));
    out.push(result('bare', 'nothing else in the sheet: no title attributes, links, images, badges or icons in the rows',
      m.titles === 0 && m.links === 0 && m.extra === 0 && m.patRows === 9, JSON.stringify({ titles: m.titles, links: m.links, extra: m.extra, patRows: m.patRows })));
    var c = await t.eval(function () {
      var o = {};
      [].forEach.call(document.querySelectorAll('#sheet-patterns .pat-card'), function (card) {
        o[card.id.replace('pat-card-', '')] = { hidden: card.hidden, p: [].map.call(card.children, function (p) { return [p.className, p.textContent]; }),
          under: (card.previousElementSibling && (card.previousElementSibling.querySelector('.pat-q') || {}).getAttribute) ? card.previousElementSibling.querySelector('.pat-q').getAttribute('aria-controls') === card.id : false };
      });
      return o;
    });
    var diff = Object.keys(CARDS).filter(function (k) { return !c[k] || JSON.stringify(c[k].p) !== JSON.stringify(CARDS[k]); });
    out.push(result('cards', 'every card\'s words exactly as checked, in the order known-as, evidence, text, caution, source (cautions on 25/5, Box, 4-7-8, Cyclic sighing only); the group notes alone',
      diff.length === 0 && Object.keys(c).length === 11, diff.length ? diff[0] + ': ' + JSON.stringify(c[diff[0]] && c[diff[0]].p) : Object.keys(c).length + ' cards'));
    out.push(result('folded', 'each card folded at first, directly under its row (or its heading)',
      Object.keys(c).length === 11 && Object.keys(c).every(function (k) { return c[k].hidden && c[k].under; }), JSON.stringify(Object.keys(c).filter(function (k) { return !(c[k].hidden && c[k].under); }))));
    out.push(result('errors', 'no page or console errors', t.errors.length === 0, t.errors.slice(0, 3).join(' | ')));
  } finally { await t.close(); }
  return out;
}

/** CARDS, the source line: its ink on the sheet 4.5 to 1 or more in both looks, over the page and over black or white behind the sheet's blur, and on a passing card. */
async function srcCase(env, routes) {
  var got = {};
  for (var lk of ['dark', 'light']) {
    var t = await env.open({ routes: routes, viewport: { width: 393, height: 852 }, storage: store({ background: lk }) });
    try {
      await sleep(500);
      await openMenu(t);
      await t.eval(function () { document.querySelector('.pat-q[aria-controls="pat-card-52-17"]').click(); });
      var read = function () {
        return t.eval(function () {
          function rgba(s) { var m = s.match(/[\d.]+/g).map(Number); return { r: m[0], g: m[1], b: m[2], a: m.length > 3 ? m[3] : 1 }; }
          function over(f, b) { return { r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1 }; }
          function lum(c) { return [c.r, c.g, c.b].map(function (v) { v /= 255; return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }).reduce(function (s, v, i) { return s + v * [0.2126, 0.7152, 0.0722][i]; }, 0); }
          function ratio(a, b) { var x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); }
          var src = document.querySelector('#pat-card-52-17 .pat-src'), sheet = document.getElementById('sheet-patterns'), probe = document.createElement('i');
          probe.style.color = 'var(--bg)'; document.body.appendChild(probe);
          var page = rgba(getComputedStyle(probe).color); probe.remove();
          var ink = rgba(getComputedStyle(src).color), bg = rgba(getComputedStyle(sheet).backgroundColor);
          var on = [page, { r: 0, g: 0, b: 0, a: 1 }, { r: 255, g: 255, b: 255, a: 1 }, null].map(function (behind) {
            var under = behind ? over(bg, behind) : { r: bg.r, g: bg.g, b: bg.b, a: 1 };   // (null: a passing card, the sheet's colour unblended)
            return Math.round(ratio(over(ink, under), under) * 100) / 100;
          });
          return { ink: getComputedStyle(src).color, sheet: getComputedStyle(sheet).backgroundColor, shown: !src.closest('.pat-card').hidden, ratios: on };
        });
      };
      var a = await read(), b;
      for (var i = 0; i < 20; i++) { await sleep(150); b = await read(); if (JSON.stringify(a) === JSON.stringify(b)) break; a = b; }   // (once the look's own fade is over)
      got[lk] = b;
    } finally { await t.close(); }
  }
  return [result('src', 'a card\'s source line, its smallest words, at 4.5 to 1 or more against the sheet in both looks (the sheet over the page, black or white, and a passing card\'s own colour)',
    ['dark', 'light'].every(function (k) { return got[k] && got[k].shown && Math.min.apply(null, got[k].ratios) >= 4.5; }), JSON.stringify(got))];
}

/* Q, HOVER, ESC */
function cardState(t) {
  return t.eval(function () {
    var H = window.Hourglass, s = JSON.parse(localStorage.getItem('hourglass.settings.v1') || '{}');
    return { open: [].filter.call(document.querySelectorAll('.pat-card'), function (c) { return !c.hidden; }).map(function (c) { return c.id; }),
             expanded: [].filter.call(document.querySelectorAll('.pat-q'), function (q) { return q.getAttribute('aria-expanded') === 'true'; }).map(function (q) { return q.getAttribute('aria-controls'); }),
             pattern: s.pattern, state: H.timer.state, ms: H.timer.durationMs, focus: document.activeElement && (document.activeElement.id || document.activeElement.getAttribute('aria-controls')),
             sheet: document.getElementById('sheet-patterns').classList.contains('open') };
  });
}
async function qCase(env, routes) {
  var t = await env.open({ routes: routes });
  var out = [];
  try {
    await sleep(400);
    var s0 = await cardState(t);
    await openMenu(t);
    var q = function (id) { return t.eval(function (i) { document.querySelector('.pat-q[aria-controls="pat-card-' + i + '"]').click(); }, id); };
    await q('pomodoro'); await sleep(150);
    var a = await cardState(t);
    await q('box'); await sleep(150);
    var b = await cardState(t);
    await q('box'); await sleep(150);
    var c = await cardState(t);
    await t.page.focus('.pat-q[aria-controls="pat-card-calm"]');
    await t.page.keyboard.press('Enter'); await sleep(150);
    var d = await cardState(t);
    await t.page.keyboard.press(' '); await sleep(150);
    var e = await cardState(t);
    out.push(result('open', 'a press on "?" opens its card, aria-expanded true on that "?" (whose aria-controls names it)',
      JSON.stringify(a.open) === '["pat-card-pomodoro"]' && JSON.stringify(a.expanded) === '["pat-card-pomodoro"]', JSON.stringify(a)));
    out.push(result('others', 'a press on another "?" folds the first: one card open at a time',
      JSON.stringify(b.open) === '["pat-card-box"]' && JSON.stringify(b.expanded) === '["pat-card-box"]', JSON.stringify(b)));
    out.push(result('fold', 'a second press folds it; Enter and Space on a focused "?" open and fold as a press',
      c.open.length === 0 && c.expanded.length === 0 && JSON.stringify(d.open) === '["pat-card-calm"]' && e.open.length === 0, JSON.stringify([c.open, d.open, e.open])));
    out.push(result('still', 'a "?" never chooses: the pattern, the glass\'s state and time as they were, the sheet still open',
      [a, b, c, d, e].every(function (x) { return x.pattern === s0.pattern && x.state === s0.state && x.ms === s0.ms && x.sheet; }), JSON.stringify({ before: s0, after: e })));
  } finally { await t.close(); }
  return out;
}
/**
 * Q, the hit area: every "?" (the group headings' and 90/20's too) has a target of 44 x 44 px or more,
 * inside its own row or heading and overlapping no other, and an elementFromPoint scan finds that "?"
 * at every whole pixel of it (but a 1 px rim: the browser rounds a point to a pixel, which can tip a
 * point on the edge into the next target).
 */
async function qHitCase(env, routes) {
  var bad = [], n = 0;
  for (var vp of [[430, 932], [393, 852], [1280, 800]]) {
    var t = await env.open({ routes: routes, viewport: { width: vp[0], height: vp[1] } });
    try {
      await sleep(400);
      await openMenu(t);
      var r = await t.eval(function () {
        var qs = [].slice.call(document.querySelectorAll('#sheet-patterns .pat-q')), misses = [];
        function target(q) {
          var b = q.getBoundingClientRect(), cs = getComputedStyle(q, '::before'), inset = function (k) { return cs.content === 'none' ? 0 : parseFloat(cs[k]) || 0; };
          return { l: b.left + inset('left'), t: b.top + inset('top'), r: b.right - inset('right'), b: b.bottom - inset('bottom') };
        }
        qs.forEach(function (q) {
          q.scrollIntoView({ block: 'center' });
          var id = q.getAttribute('aria-controls').replace('pat-card-', ''), g = target(q), row = q.parentNode.getBoundingClientRect(), why = [];
          if (g.r - g.l < 44 - 0.01 || g.b - g.t < 44 - 0.01) why.push('target ' + (g.r - g.l).toFixed(2) + ' x ' + (g.b - g.t).toFixed(2));
          if (g.t < row.top - 0.01 || g.b > row.bottom + 0.01 || g.l < row.left - 0.01 || g.r > row.right + 0.01) why.push('outside its row (' + [g.t, g.b, row.top, row.bottom].map(function (v) { return v.toFixed(1); }).join(',') + ')');
          qs.forEach(function (o) {
            if (o === q) return;
            var h = target(o);
            if (h.l < g.r - 0.01 && g.l < h.r - 0.01 && h.t < g.b - 0.01 && g.t < h.b - 0.01) why.push('overlaps ' + o.getAttribute('aria-controls').replace('pat-card-', ''));
          });
          var x0 = Math.ceil(g.l) + 1, y0 = Math.ceil(g.t) + 1, x1 = Math.floor(g.r) - 1, y1 = Math.floor(g.b) - 1, miss = 0, pts = 0, first = '';
          for (var y = y0; y < y1; y++) for (var x = x0; x < x1; x++) {
            var el = document.elementFromPoint(x, y);
            pts++;
            if (!el || el.closest('.pat-q') !== q) { miss++; if (!first) first = (x - g.l).toFixed(1) + ',' + (y - g.t).toFixed(1) + ' ' + (el ? (el.id || el.className || el.tagName) : 'none'); }
          }
          if (miss) why.push(miss + ' of ' + pts + ' pixels elsewhere (first ' + first + ')');
          if (why.length) misses.push(id + ': ' + why.join('; '));
        });
        return { count: qs.length, misses: misses };
      });
      n += r.count;
      r.misses.forEach(function (m) { bad.push(vp[0] + ' ' + m); });
    } finally { await t.close(); }
  }
  return [result('hit', 'every "?" (eleven: nine rows and two headings) has a 44 x 44 px target or more, inside its own row or heading, overlapping no other, and answers at every pixel of it (a 1 px rim aside), at 430, 393 and 1280 px',
    bad.length === 0 && n === 33, n + ' "?"; ' + (bad.slice(0, 4).join(' | ') || 'all whole'))];
}
async function hoverCase(env, routes) {
  var t = await env.open({ routes: routes, viewport: { width: 1280, height: 800 } });
  var out = [];
  try {
    await sleep(400);
    await openMenu(t);
    var box = async function (id) { var b = await t.page.locator('.pat-q[aria-controls="pat-card-' + id + '"]').boundingBox(); return { x: b.x + b.width / 2, y: b.y + b.height / 2 }; };
    var away = await t.eval(function () { var r = document.getElementById('patterns-title').getBoundingClientRect(); return { x: r.left + 5, y: r.top + 5 }; });
    await t.page.mouse.move(away.x, away.y); await sleep(100);
    var p = await box('52-17');
    await t.page.mouse.move(p.x, p.y); await sleep(150);
    var r150 = await cardState(t);   // still resting on it: read before the mouse leaves (leaving folds a card a pointer opened)
    await t.page.mouse.move(away.x, away.y); await sleep(350);
    await t.page.mouse.move(p.x, p.y); await sleep(400);
    var r400 = await cardState(t);
    await t.page.mouse.move(away.x, away.y); await sleep(200);
    var left = await cardState(t);
    out.push(result('brief', 'a mouse resting 150 ms on a "?" opens nothing', r150.open.length === 0, JSON.stringify(r150.open)));
    out.push(result('rest', 'resting 400 ms (past 220 ms) shows its card, not marked expanded (a screen reader has the pressed card only); the mouse leaving takes it away (a card a pointer opened is not held)',
      JSON.stringify(r400.open) === '["pat-card-52-17"]' && r400.expanded.length === 0 && left.open.length === 0 && left.expanded.length === 0,
      JSON.stringify([r400.open, left.open])));
    await t.page.mouse.move(p.x, p.y); await sleep(400);
    await t.page.mouse.down(); await t.page.mouse.up(); await sleep(100);
    await t.page.mouse.move(away.x, away.y); await sleep(300);
    var pinned = await cardState(t);
    await t.page.mouse.move(p.x, p.y); await sleep(50);
    await t.page.mouse.down(); await t.page.mouse.up(); await sleep(100);
    await t.page.mouse.move(away.x, away.y); await sleep(300);
    var unpinned = await cardState(t);
    out.push(result('pin', 'a press on a card the mouse opened holds it when the mouse leaves; a press again folds it',
      JSON.stringify(pinned.open) === '["pat-card-52-17"]' && unpinned.open.length === 0, JSON.stringify([pinned.open, unpinned.open])));
    // a pen as a mouse; a finger never hovers, its tap is a press
    var pen = function (type, id) {
      return t.eval(function (a) {
        var q = document.querySelector('.pat-q[aria-controls="pat-card-' + a.id + '"]');
        q.dispatchEvent(new PointerEvent(a.type, { pointerType: 'pen', bubbles: false, relatedTarget: document.getElementById('patterns-title') }));
      }, { type: type, id: id });
    };
    await pen('pointerenter', 'box'); await sleep(400);
    var pe = await cardState(t);
    await pen('pointerleave', 'box'); await sleep(100);
    var pl = await cardState(t);
    var tp = await box('sit');
    await t.page.touchscreen.tap(tp.x, tp.y); await sleep(500);
    var tap1 = await cardState(t);
    await t.page.mouse.move(away.x, away.y); await sleep(100);
    await t.eval(function () { var q = document.querySelector('.pat-q[aria-controls="pat-card-sit"]'); q.dispatchEvent(new PointerEvent('pointerleave', { pointerType: 'touch' })); });
    await sleep(200);
    var tap1b = await cardState(t);
    tp = await box('sit');   // a pressed card is scrolled into view: the finger taps the "?" where it is now
    await t.page.touchscreen.tap(tp.x, tp.y); await sleep(300);
    var tap2 = await cardState(t);
    out.push(result('pen', 'a pen resting on a "?" opens its card and leaving folds it, as a mouse',
      JSON.stringify(pe.open) === '["pat-card-box"]' && pl.open.length === 0, JSON.stringify([pe.open, pl.open])));
    out.push(result('touch', 'a tap is a press: the card opens and stays (no hover, nothing folds it on its own), a second tap folds it',
      JSON.stringify(tap1.open) === '["pat-card-sit"]' && JSON.stringify(tap1b.open) === '["pat-card-sit"]' && tap2.open.length === 0, JSON.stringify([tap1.open, tap1b.open, tap2.open])));
    out.push(result('errors', 'no page or console errors', t.errors.length === 0, t.errors.slice(0, 3).join(' | ')));
  } finally { await t.close(); }
  return out;
}
/**
 * HOVER, over the list: a resting pointer shows that row's card lifted over the list, beside its row
 * and clear of the "?" column; nothing under the pointer moves, the sheet does not scroll, a pinned
 * card stays; down every "?" and back, each its own; a press pins it; no fade under Reduce Motion.
 */
async function hoverOverCase(env, routes) {
  var out = [];
  function look(t) {
    return t.eval(function () {
      var body = document.querySelector('#sheet-patterns .pat-body'), sheet = document.getElementById('sheet-patterns'), bb = body.getBoundingClientRect(), sb = sheet.getBoundingClientRect();
      function box(r) { return [r.left, r.top, r.right, r.bottom].map(function (v) { return Math.round(v * 10) / 10; }); }
      var qs = [].map.call(sheet.querySelectorAll('.pat-q'), function (q) { return { id: q.getAttribute('aria-controls').replace('pat-card-', ''), box: box(q.getBoundingClientRect()), exp: q.getAttribute('aria-expanded') === 'true' }; });
      var cards = [].filter.call(sheet.querySelectorAll('.pat-card'), function (c) { return !c.hidden; }).map(function (c) {
        var q = sheet.querySelector('.pat-q[aria-controls="' + c.id + '"]'), row = q.parentNode.getBoundingClientRect(), cs = getComputedStyle(c);
        return { id: c.id.replace('pat-card-', ''), box: box(c.getBoundingClientRect()), row: box(row), q: box(q.getBoundingClientRect()), hiddenToAT: c.getAttribute('aria-hidden') === 'true',
                 inline: cs.position === 'static', trans: cs.transitionDuration, anims: c.getAnimations().length, opacity: cs.opacity };
      });
      return { qs: qs, cards: cards, scroll: body.scrollTop, body: box(bb), sheet: box(sb) };
    });
  }
  function centre(v, id) { var q = v.qs.filter(function (x) { return x.id === id; })[0]; return { x: (q.box[0] + q.box[2]) / 2, y: (q.box[1] + q.box[3]) / 2 }; }
  function qsAt(v) { return v.qs.map(function (q) { return q.box.join(','); }).join(' '); }
  // a passing card wholly inside the sheet's box and the rows' box, clear of every "?" and of its own row
  function placed(v, c) {
    var inS = c.box[0] >= v.sheet[0] - 0.5 && c.box[1] >= v.sheet[1] - 0.5 && c.box[2] <= v.sheet[2] + 0.5 && c.box[3] <= v.sheet[3] + 0.5;
    var inB = c.box[1] >= v.body[1] - 0.5 && c.box[3] <= v.body[3] + 0.5;
    var clearQ = v.qs.every(function (q) { return c.box[2] <= q.box[0] - 8 || c.box[3] <= q.box[1] || c.box[1] >= q.box[3]; });
    var clearRow = c.box[3] <= c.row[1] + 0.5 || c.box[1] >= c.row[3] - 0.5;
    return inS && inB && clearQ && clearRow;
  }
  var t = await env.open({ routes: routes, viewport: { width: 1280, height: 800 } });
  try {
    await sleep(400);
    await openMenu(t);
    var away = await t.eval(function () { var r = document.getElementById('patterns-title').getBoundingClientRect(); return { x: r.left + 5, y: r.top + 5 }; });
    // a card pinned above (25/5, by a press), then a rest on a "?" below it (52/17), read every 80 ms
    var v0 = await look(t), p = centre(v0, 'pomodoro');
    await t.page.mouse.move(p.x, p.y); await t.page.mouse.down(); await t.page.mouse.up();
    await t.page.mouse.move(away.x, away.y); await sleep(400);
    var v1 = await look(t), q = centre(v1, '52-17'), seen = [];
    await t.page.mouse.move(q.x, q.y);
    for (var i = 0; i < 6; i++) { await sleep(80); seen.push(await look(t)); }
    var at = seen[seen.length - 1];
    out.push(result('over', 'with 25/5\'s card pinned above, a rest on 52/17\'s "?": after 400 ms its own card shows, 25/5\'s stays open throughout, and every "?" keeps its place (the one under the pointer too)',
      seen.every(function (v) { return v.cards.some(function (c) { return c.id === 'pomodoro' && c.inline; }) && qsAt(v) === qsAt(v1); }) &&
      at.cards.some(function (c) { return c.id === '52-17'; }) && at.scroll === v1.scroll,
      JSON.stringify(seen.map(function (v) { return v.cards.map(function (c) { return c.id + (c.inline ? '' : '*'); }).join(',') + (qsAt(v) === qsAt(v1) ? '' : ' moved') + (v.scroll === v1.scroll ? '' : ' scrolled'); }))));
    // 25/5 folded by a press again; then down every "?" and back up three, with no press
    p = centre(at, 'pomodoro');
    await t.page.mouse.move(p.x, p.y); await t.page.mouse.down(); await t.page.mouse.up();
    await t.page.mouse.move(away.x, away.y); await sleep(400);
    var v2 = await look(t), ids = v2.qs.map(function (x) { return x.id; }), path = ids.concat(ids.slice(-4, -1).reverse()), walk = [], tooAT = [];
    for (var k = 0; k < path.length; k++) {
      var c = centre(v2, path[k]);
      await t.page.mouse.move(c.x, c.y, { steps: 4 }); await sleep(320);
      var v = await look(t), shown = v.cards.map(function (x) { return x.id; });
      walk.push({ at: path[k], shown: shown.join(','), still: qsAt(v) === qsAt(v2) && v.scroll === v2.scroll, placed: v.cards.length === 1 && placed(v, v.cards[0]), card: v.cards[0] });
      if (v.cards.length !== 1 || !v.cards[0].hiddenToAT || v.qs.some(function (x) { return x.exp; })) tooAT.push(path[k]);
    }
    out.push(result('travel', 'down all eleven "?" from Focus to Quiet sit and back up three, no press: each shows its own card and only that one, nothing moves and the sheet does not scroll',
      walk.length === 14 && walk.every(function (w) { return w.shown === w.at && w.still; }),
      JSON.stringify(walk.filter(function (w) { return w.shown !== w.at || !w.still; }).map(function (w) { return w.at + '→' + w.shown + (w.still ? '' : ' moved'); }).slice(0, 4)) + ' of ' + walk.length));
    out.push(result('inside', 'each card shown so (the last rows\' too) lies wholly inside the sheet\'s box and the rows\' box, clear of its own row and of every "?" (8 px or more to the left of the column)',
      walk.length === 14 && walk.every(function (w) { return w.placed; }),
      JSON.stringify(walk.filter(function (w) { return !w.placed; }).map(function (w) { return w.at + ' ' + JSON.stringify(w.card && { box: w.card.box, row: w.card.row }); }).slice(0, 3)) + ' sheet ' + v2.sheet.join(',') + ' rows ' + v2.body.join(',')));
    // a press on the "?" under the pointer pins its card: under its row, marked expanded
    var last = path[path.length - 1];
    await t.page.mouse.down(); await t.page.mouse.up(); await sleep(300);
    var pin = await look(t), pc = pin.cards.filter(function (x) { return x.id === last; })[0], pq = pin.qs.filter(function (x) { return x.id === last; })[0];
    out.push(result('aria', 'a card shown so is hidden from screen readers and its "?" not marked expanded (keyboard and screen readers have the pressed card only); a press on that "?" pins it under its row, marked expanded',
      tooAT.length === 0 && pin.cards.length === 1 && !!pc && pc.inline && !pc.hiddenToAT && pq.exp,
      JSON.stringify({ notHidden: tooAT, pinned: pc && { inline: pc.inline, hiddenToAT: pc.hiddenToAT }, expanded: pq && pq.exp })));
    out.push(result('errors', 'no page or console errors', t.errors.length === 0, t.errors.slice(0, 3).join(' | ')));
  } finally { await t.close(); }
  // Reduce Motion: shown at once, no transition, no animation, nothing moved
  var u = await env.open({ routes: routes, viewport: { width: 1280, height: 800 }, reducedMotion: true });
  try {
    await sleep(400);
    await openMenu(u);
    var w0 = await look(u), aw = await u.eval(function () { var r = document.getElementById('patterns-title').getBoundingClientRect(); return { x: r.left + 5, y: r.top + 5 }; });
    await u.page.mouse.move(aw.x, aw.y); await sleep(100);
    var cq = centre(w0, 'box');
    await u.page.mouse.move(cq.x, cq.y); await sleep(400);
    var w1 = await look(u), bc = w1.cards.filter(function (x) { return x.id === 'box'; })[0];
    out.push(result('rm', 'under Reduce Motion the card shows whole at once (no transition, no animation, opacity 1) and nothing under the pointer moves',
      !!bc && !bc.inline && bc.trans.split(',').every(function (d) { return parseFloat(d) === 0; }) && bc.anims === 0 && bc.opacity === '1' && qsAt(w1) === qsAt(w0),
      JSON.stringify(bc ? { inline: bc.inline, trans: bc.trans, anims: bc.anims, opacity: bc.opacity, moved: qsAt(w1) !== qsAt(w0) } : w1.cards.map(function (x) { return x.id; }))));
  } finally { await u.close(); }
  return out;
}
async function escCase(env, routes) {
  var t = await env.open({ routes: routes });
  var out = [];
  try {
    await sleep(400);
    await t.page.focus('#pill-patterns');
    await t.page.keyboard.press('Enter'); await sleep(700);
    await t.eval(function () { document.querySelector('.pat-q[aria-controls="pat-card-478"]').click(); });
    await sleep(150);
    var a = await cardState(t);
    await t.page.keyboard.press('Escape'); await sleep(150);
    var b = await cardState(t);
    await t.page.keyboard.press('Escape'); await sleep(700);
    var c = await cardState(t);
    out.push(result('fold', 'Esc with a card open folds it, the focus on its "?", the sheet still open',
      JSON.stringify(a.open) === '["pat-card-478"]' && b.open.length === 0 && b.expanded.length === 0 && b.focus === 'pat-card-478' && b.sheet, JSON.stringify([a.open, b])));
    out.push(result('close', 'Esc again closes the sheet, the focus back on the pill', !c.sheet && c.focus === 'pill-patterns', JSON.stringify(c)));
  } finally { await t.close(); }
  return out;
}

/* SCROLL */
async function scrollCase(env, routes) {
  var t = await env.open({ routes: routes, viewport: { width: 320, height: 568 } });
  var out = [];
  try {
    await sleep(400);
    await openMenu(t);
    var head = function () { return t.eval(function () { return Math.round(document.querySelector('#sheet-patterns .sheet-head').getBoundingClientRect().top); }); };
    await sleep(600);   // (the sheet settled: its rise is 0.55 s)
    var h0 = await head();
    await t.eval(function () { document.querySelector('.pat-q[aria-controls="pat-card-sit"]').click(); });
    await sleep(900);
    var m = await t.eval(function () {
      var b = document.querySelector('#sheet-patterns .pat-body'), c = document.getElementById('pat-card-sit'), rb = b.getBoundingClientRect(), rc = c.getBoundingClientRect();
      return { body: [Math.round(rb.top), Math.round(rb.bottom)], card: [Math.round(rc.top), Math.round(rc.bottom)], scrolls: b.scrollHeight > b.clientHeight, top: b.scrollTop };
    });
    var h1 = await head();
    out.push(result('view', 'at 320 x 568 the sheet scrolls inside itself, and the last card opened is brought wholly into its view; the sheet\'s head stays put',
      m.scrolls && m.card[0] >= m.body[0] - 0.5 && m.card[1] <= m.body[1] + 0.5 && h0 === h1, JSON.stringify(m) + ' head ' + h0 + '→' + h1));
  } finally { await t.close(); }
  return out;
}

/* CHOOSE */
async function chooseCase(env, routes) {
  var t = await env.open({ routes: routes });
  var out = [], bad = { idle: [], running: [], current: [] };
  try {
    await sleep(400);
    for (var run of [false, true]) for (var i = 0; i < ROWS.length; i++) {
      var r = ROWS[i];
      if (run) { await t.eval(function () { window.Hourglass.start(); }); await sleep(300); }
      await openMenu(t);
      await t.eval(function (id) { document.querySelector('.pat-pick[data-pattern="' + id + '"]').click(); }, r[1]);
      await sleep(700);
      var s = await settingsOf(t), c = await cardState(t);
      var ok = s.durationMs === r[6][0] && s.restMs === r[6][1] && s.rounds === r[6][2] && s.longMs === r[6][3] && s.pattern === r[1] &&
               c.state === 'idle' && !c.sheet && c.focus === 'pill-patterns';
      if (!ok) bad[run ? 'running' : 'idle'].push(r[1] + ' ' + JSON.stringify({ s: [s.durationMs, s.restMs, s.rounds, s.longMs, s.pattern], c: c }));
      if (!run) {
        await openMenu(t);
        var cur = await t.eval(function () { return [].filter.call(document.querySelectorAll('.pat-pick'), function (b) { return b.getAttribute('aria-current') === 'true'; }).map(function (b) { return b.dataset.pattern; }); });
        if (JSON.stringify(cur) !== JSON.stringify([r[1]])) bad.current.push(r[1] + ' ' + JSON.stringify(cur));
        await t.eval(function () { document.querySelector('#sheet-patterns .sheet-close').click(); });
        await sleep(650);
      }
    }
    out.push(result('idle', 'each of the nine chosen from a waiting glass: its four figures saved, the pattern, waiting, the sheet closed, the focus on the pill', bad.idle.length === 0, bad.idle.slice(0, 2).join(' | ')));
    out.push(result('running', '... and from a running glass: the same, and it waits for Start', bad.running.length === 0, bad.running.slice(0, 2).join(' | ')));
    out.push(result('current', 'at the next open aria-current is on that pick alone', bad.current.length === 0, bad.current.slice(0, 2).join(' | ')));
    out.push(result('errors', 'no page or console errors', t.errors.length === 0, t.errors.slice(0, 3).join(' | ')));
  } finally { await t.close(); }
  return out;
}

/* KEEP */
async function keepCase(env, routes) {
  var t = await env.open({ routes: routes });
  var out = [];
  var choose = function (id) { return t.eval(function (i) { window.Hourglass.choosePattern(i); }, id); };
  var custom = async function (clicks) {   // (a click at a time: a wheel's step glides, and is read where it settles)
    await t.eval(function () { document.getElementById('pill-custom').click(); }); await sleep(300);
    for (var c of clicks) { await t.eval(function (s) { document.querySelector(s).click(); }, c); await sleep(350); }
    await t.eval(function () { document.getElementById('custom-set').click(); }); await sleep(700);
  };
  var pat = async function () { var s = await settingsOf(t); return s.pattern; };
  try {
    await sleep(400);
    await choose('pomodoro'); await custom([]);
    var k1 = await settingsOf(t);
    await custom(['[data-seq="rounds:-1"]']);
    var k2 = await settingsOf(t);
    out.push(result('focus', 'Custom Set with 25/5\'s four figures keeps 25/5; with 3 rounds it ends it',
      k1.pattern === 'pomodoro' && k1.longMs === 900000 && k2.pattern === '' && k2.rounds === 3, JSON.stringify([[k1.pattern, k1.longMs], [k2.pattern, k2.rounds]])));
    await choose('coherent');
    await custom(['[data-step="min:+1"]', '[data-step="min:+1"]', '[data-step="min:+1"]', '[data-step="min:+1"]', '[data-step="min:+1"]']);
    var k3 = await settingsOf(t);
    await custom(['[data-seq="rest:1"]']);
    var k4 = await settingsOf(t);
    out.push(result('calm', 'Coherent set to 10:00 in Custom stays Coherent; with a rest of 1 minute it ends',
      k3.pattern === 'coherent' && k3.durationMs === 600000 && k4.pattern === '' && k4.restMs === 60000, JSON.stringify([[k3.pattern, k3.durationMs], [k4.pattern, k4.restMs]])));
    await choose('pomodoro');
    await t.eval(function () { document.querySelector('#durations .pill').click(); }); await sleep(300);
    var k5 = await settingsOf(t);
    await choose('coherent');
    await t.eval(function () { document.querySelector('#durations .pill[data-min="5"]').click(); }); await sleep(300);
    var k6 = await settingsOf(t);
    out.push(result('quick', 'a quick pill ends a pattern, even quick "5" over Coherent (whose figures it would fit)',
      k5.pattern === '' && k5.longMs === 0 && k6.pattern === '' && k6.durationMs === 300000, JSON.stringify([[k5.pattern, k5.longMs], [k6.pattern, k6.durationMs]])));
    await choose('pomodoro');
    await t.eval(function () { window.Hourglass.setDuration(600000, 0, 1); }); await sleep(300);
    var k7 = await settingsOf(t);
    out.push(result('hook', 'the test hook\'s setDuration with no rest leaves no long break and no pattern', k7.longMs === 0 && k7.pattern === '', JSON.stringify([k7.longMs, k7.pattern])));
    await choose('coherent');
    await t.eval(function () { document.getElementById('opt-breath').click(); }); await sleep(300);
    var k8 = await settingsOf(t);
    await t.eval(function () { document.getElementById('opt-breath').click(); }); await sleep(300);
    await choose('52-17');
    await t.eval(function () { document.getElementById('opt-breath').click(); }); await sleep(300);
    var k9 = await settingsOf(t);
    await t.eval(function () { document.getElementById('opt-breath').click(); }); await sleep(300);
    await choose('box');
    await t.eval(function () { document.querySelector('#breaths button[data-breath="deep"]').click(); }); await sleep(300);
    var k9b = await settingsOf(t);
    out.push(result('tune', 'Tune\'s breathing switch ends Coherent but not 52/17; its pace ends Box (and the glass keeps its time)',
      k8.pattern === '' && k8.durationMs === 300000 && k9.pattern === '52-17' && k9b.pattern === '' && k9b.breathPattern === 'deep', JSON.stringify([k8.pattern, k9.pattern, k9b.pattern])));
    // the boot's check: a pattern whose figures were changed in storage meanwhile
    await choose('pomodoro');
    await t.eval(function (k) {
      window.addEventListener('pagehide', function () { var s = JSON.parse(localStorage.getItem(k)); s.rounds = 3; localStorage.setItem(k, JSON.stringify(s)); });
    }, KEY);
    await t.reload(); await sleep(600);
    var k10 = await settingsOf(t), k10l = await t.eval(function () { return document.getElementById('pill-patterns').getAttribute('aria-label'); });
    await choose('box');
    await t.reload(); await sleep(600);
    var k11 = await settingsOf(t), k11l = await t.eval(function () { return document.getElementById('pill-patterns').getAttribute('aria-label'); });
    out.push(result('boot', 'at launch a pattern whose figures were changed meanwhile is ended (and saved so); one whose figures hold is kept',
      k10.pattern === '' && k10.rounds === 3 && k10l === 'Patterns' && k11.pattern === 'box' && k11l === 'Patterns: Box breathing', JSON.stringify([k10.pattern, k10l, k11.pattern, k11l])));
    await choose('pomodoro');
    await t.page.goto(env.url + '?t=300');
    await t.page.waitForFunction(function () { return window.Hourglass && window.__mon && window.__mon.hooked; }, null, { timeout: 15000 });
    await sleep(500);
    var k12 = await settingsOf(t);
    out.push(result('qt', 'a ?t=300 link ends the pattern and the long break', k12.pattern === '' && k12.longMs === 0 && k12.durationMs === 300000, JSON.stringify([k12.pattern, k12.longMs, k12.durationMs])));
    out.push(result('errors', 'no page or console errors', t.errors.length === 0, t.errors.slice(0, 3).join(' | ')));
  } finally { await t.close(); }
  return out;
}

/* UNTOUCHED */
async function untouchedCase(env, routes) {
  var out = [], bad = [];
  for (var own of [{ breath: true, breathPattern: 'deep' }, { breath: false, breathPattern: 'box' }]) {
    var t = await env.open({ routes: routes, storage: store(own) });
    var raw = function () { return t.eval(function (k) { var s = JSON.parse(localStorage.getItem(k)); return JSON.stringify(s.breath) + '|' + JSON.stringify(s.breathPattern); }, KEY); };
    try {
      await sleep(400);
      var r0 = await raw();
      for (var i = 0; i < ROWS.length; i++) {
        await openMenu(t);
        await t.eval(function (id) { document.querySelector('.pat-pick[data-pattern="' + id + '"]').click(); }, ROWS[i][1]);
        await sleep(400);
        var a = await raw();
        await t.eval(function () { window.Hourglass.start(); });
        await sleep(3000);
        var b = await raw();
        await t.eval(function () { window.Hourglass.reset(false); });
        await t.reload(); await sleep(400);
        var c = await raw();
        if (a !== r0 || b !== r0 || c !== r0) bad.push(ROWS[i][1] + ' ' + [r0, a, b, c].join(' / '));
      }
    } finally { await t.close(); }
  }
  out.push(result('same', 'the stored breath and breathPattern byte for byte the same after choosing each of the nine, 3 s of it running and a reload (both own settings)',
    bad.length === 0, bad.slice(0, 2).join(' | ') || 'unchanged'));
  return out;
}

/* the breath on a clock of the test's own: Date.now held and moved, breathStep's timers taken (not set) */
function breathInit() {
  var real = Date.now, st = window.setTimeout;
  var bc = window.__bc = { on: false, now: 0, q: [] };
  Date.now = function () { return bc.on ? bc.now : real.call(Date); };
  window.setTimeout = function (fn, ms) {
    if (bc.on && fn && fn.name === 'breathStep') { bc.q.push([fn, ms]); return 0; }
    return st.apply(window, arguments);
  };
}
/** In the page: run `plan` ([['run', ms] | ['pace', name] | ['begin'] | ['start']]) on the held clock; every step noted [t, class, duration, delay, tag]. */
function breathDrive(plan) {
  var H = window.Hourglass, el = document.getElementById('breath'), bc = window.__bc, rec = [], T0;
  function cls() { return el.classList.contains('in') ? 'in' : el.classList.contains('half') ? 'half' : ''; }
  function note(tag) { rec.push([bc.now - T0, cls(), el.style.transitionDuration, el.style.transitionDelay, tag || '']); }
  bc.now = Math.round(Date.now()); bc.on = true; T0 = bc.now; bc.q = [];
  plan.forEach(function (s) {
    if (s[0] === 'start') { H.start(); note('start'); }
    else if (s[0] === 'pace') { bc.q = []; document.querySelector('#breaths button[data-breath="' + s[1] + '"]').click(); note(s[1]); }
    else if (s[0] === 'begin') { bc.q = []; H.debug.breathBegin(); rec.push(['t0', bc.now - H.breath.t0]); note('begin'); }
    else if (s[0] === 'run') {
      var end = bc.now + s[1];
      while (bc.q.length) {
        var j = bc.q[bc.q.length - 1];
        if (bc.now + j[1] > end) break;
        bc.q = [];
        bc.now += j[1]; j[0](); note();
      }
      bc.now = end;
    }
  });
  bc.on = false;
  return rec;
}
// calm (start) 2 cycles; at 22 s mid-in Box; at 64 s mid-in 4-7-8; at 112 s mid-in calm; on to 132 s
var PACE_PLAN = [['start'], ['run', 22000], ['pace', 'box'], ['run', 42000], ['pace', 'deep'], ['run', 48000], ['pace', 'calm'], ['run', 20000]];
// typed once from 9426982's app.js on this plan (node tools/test/app-patterns.test.js --record-paces); the new app must give it entry by entry
var PACE_FIXTURE = [
  [0, 'in', '4000ms', '0ms', 'start'], [4000, '', '6000ms', '0ms', ''], [10000, 'in', '4000ms', '0ms', ''], [14000, '', '6000ms', '0ms', ''],
  [20000, 'in', '4000ms', '0ms', ''], [22000, '', '4000ms', '0ms', 'box'], [26000, '', '', '', ''], [30000, 'in', '4000ms', '0ms', ''],
  [34000, 'in', '', '', ''], [38000, '', '4000ms', '0ms', ''], [42000, '', '', '', ''], [46000, 'in', '4000ms', '0ms', ''],
  [50000, 'in', '', '', ''], [54000, '', '4000ms', '0ms', ''], [58000, '', '', '', ''], [62000, 'in', '4000ms', '0ms', ''],
  [64000, '', '8000ms', '0ms', 'deep'], [72000, 'in', '4000ms', '0ms', ''], [76000, 'in', '', '', ''], [83000, '', '8000ms', '0ms', ''],
  [91000, 'in', '4000ms', '0ms', ''], [95000, 'in', '', '', ''], [102000, '', '8000ms', '0ms', ''], [110000, 'in', '4000ms', '0ms', ''],
  [112000, '', '6000ms', '0ms', 'calm'], [118000, 'in', '4000ms', '0ms', ''], [122000, '', '6000ms', '0ms', ''], [128000, 'in', '4000ms', '0ms', ''],
  [132000, '', '6000ms', '0ms', '']
];
async function pacesCase(env, routes) {
  var t = await env.open({ routes: routes, init: breathInit, storage: store({ breath: true, breathPattern: 'calm' }) });
  var out = [];
  try {
    await sleep(400);
    await t.eval(function () { window.Hourglass.setDuration(600000); });
    await sleep(1500);                                  // (the Reset pour runs on the page's own clock: done before the clock is held)
    var rec = await t.eval(breathDrive, PACE_PLAN);
    if (env.args.recordPaces) console.log('PACE_FIXTURE ' + JSON.stringify(rec));
    var first = -1;
    for (var i = 0; i < Math.max(rec.length, PACE_FIXTURE.length); i++) if (JSON.stringify(rec[i]) !== JSON.stringify(PACE_FIXTURE[i])) { first = i; break; }
    out.push(result('paces', 'calm, box and deep with no pattern, two cycles each and a new pace begun mid-breath: every step (time, class, duration, delay) as 9426982 gave it',
      first < 0 && rec.length === PACE_FIXTURE.length && rec.length > 20, first < 0 ? rec.length + ' steps the same' : 'step ' + first + ': ' + JSON.stringify(rec[first]) + ' (was ' + JSON.stringify(PACE_FIXTURE[first]) + ')'));
    out.push(result('errors', 'no page or console errors', t.errors.length === 0, t.errors.slice(0, 3).join(' | ')));
  } finally { await t.close(); }
  return out;
}
/* SIGH and BEGIN */
async function sighCase(env, routes) {
  var t = await env.open({ routes: routes, init: breathInit, storage: store({ breath: false }) });
  var out = [];
  try {
    await sleep(400);
    await t.eval(function () { window.Hourglass.choosePattern('sigh'); });
    await sleep(1500);
    var rec = await t.eval(breathDrive, [['start'], ['run', 20000]]);
    var got = rec.map(function (r) { return [r[0], r[1], r[2], parseFloat(r[3]) || 0]; });
    var want = [[0, 'half', '2500ms', 0], [2500, 'in', '1000ms', 0], [3500, '', '6500ms', 0], [10000, 'half', '2500ms', 0], [12500, 'in', '1000ms', 0], [13500, '', '6500ms', 0], [20000, 'half', '2500ms', 0]];
    out.push(result('sigh', 'Cyclic sighing over two cycles: half swelled over 2.5 s, a top-up to full over 1 s, out over 6.5 s, each from the class the part before ended in',
      JSON.stringify(got) === JSON.stringify(want), JSON.stringify(got)));
  } finally { await t.close(); }
  return out;
}
async function beginCase(env, routes) {
  var out = [], got = {};
  for (var k of ['calm', 'box', 'deep', 'sigh']) {
    var t = await env.open({ routes: routes, init: breathInit, storage: store(k === 'sigh' ? { breath: false } : { breath: true, breathPattern: k }) });
    try {
      await sleep(400);
      if (k === 'sigh') await t.eval(function () { window.Hourglass.choosePattern('sigh'); });
      else await t.eval(function () { window.Hourglass.setDuration(600000); });
      await sleep(1500);
      var rec = await t.eval(breathDrive, [['start'], ['run', 1000], ['begin']]);
      var r = rec.filter(function (x) { return x[0] === 't0'; })[0];
      got[k] = { back: r && r[1], cls: rec[rec.length - 1][1] };
    } finally { await t.close(); }
  }
  // (a Calm pattern's light is the glass's own: Cyclic sighing, begun again 1 s into its glass, is 1000 ms in, where its glass is)
  out.push(result('begin', 'begun again from a swelled glow (1 s into the in-breath): the person\'s paces back-dated by the parts before the first out-step, 4000, 8000 and 11000 ms for calm, box and deep; Cyclic sighing (a pattern) 1000 ms, its glass\'s own time',
    got.calm.back === 4000 && got.box.back === 8000 && got.deep.back === 11000 && got.sigh.back === 1000, JSON.stringify(got)));
  return out;
}
/* HALF */
async function halfCase(env, routes) {
  var out = [], got = {};
  for (var v of [['dark', false], ['light', false], ['dark', true]]) {
    var t = await env.open({ routes: routes, reducedMotion: v[1], storage: store({ background: v[0], breath: true }) });
    try {
      await sleep(400);
      got[v[0] + (v[1] ? '-rm' : '')] = await t.eval(function () {
        var el = document.getElementById('breath');
        el.style.transition = 'none'; el.classList.remove('in'); el.classList.add('half');
        var cs = getComputedStyle(el), o = { op: cs.opacity, tf: cs.transform };
        el.classList.remove('half'); el.style.transition = '';
        return o;
      });
    } finally { await t.close(); }
  }
  var scale = 'matrix(1.07, 0, 0, 1.07, 0, 0)';
  out.push(result('half', '.half: opacity .75 and scale 1.07 in the dark and the light look; under Reduce Motion no scale',
    got.dark.op === '0.75' && got.dark.tf === scale && got.light.op === '0.75' && got.light.tf === scale && got['dark-rm'].op === '0.75' && got['dark-rm'].tf === 'none', JSON.stringify(got)));
  return out;
}
/* LIGHT */
async function lightCase(env, routes) {
  var out = [];
  var st = function (t) { return t.eval(function () { var H = window.Hourglass, el = document.getElementById('breath'); return { on: H.breath.on, hidden: el.hidden }; }); };
  // the Calm four light it with the person's switch off
  var t = await env.open({ routes: routes, storage: store({ breath: false }) });
  var lit = {};
  try {
    await sleep(400);
    for (var id of ['coherent', 'box', '478', 'sigh']) {
      await t.eval(function (i) { var H = window.Hourglass; H.choosePattern(i); H.start(); }, id);
      await sleep(1600);
      lit[id] = await st(t);
      lit[id].lit = await t.eval(function () { var c = document.getElementById('breath').classList; return c.contains('in') || c.contains('half'); });
    }
    await t.eval(function () { var H = window.Hourglass; H.choosePattern('pomodoro'); H.start(); });
    await sleep(800);
    var focusOff = await st(t);
    out.push(result('calm', 'Coherent, Box, 4-7-8 and Cyclic sighing light the glow and breathe while running, with the person\'s switch off; a Focus pattern then follows the switch (off)',
      ['coherent', 'box', '478', 'sigh'].every(function (k) { return lit[k].on && !lit[k].hidden && lit[k].lit; }) && !focusOff.on, JSON.stringify({ lit: lit, focus: focusOff })));
  } finally { await t.close(); }
  // Quiet sit keeps it off with the switch on: hidden once the glow has eased back, not at once; a Focus pattern follows the switch (on)
  var t2 = await env.open({ routes: routes, storage: store({ breath: true }) });
  try {
    await sleep(400);
    await t2.eval(function () { var H = window.Hourglass; H.choosePattern('coherent'); H.start(); });
    await sleep(1500);
    var before = await st(t2);
    await t2.eval(function () { var H = window.Hourglass; H.choosePattern('sit'); H.start(); });
    await sleep(600);
    var soon = await st(t2);
    await sleep(2600);
    var later = await st(t2);
    await t2.eval(function () { window.Hourglass.choosePattern('52-17'); });
    await sleep(1500);   // (a start waits for the Reset's pour)
    await t2.eval(function () { window.Hourglass.start(); });
    await sleep(600);
    var focusOn = await st(t2);
    out.push(result('sit', 'Quiet sit keeps the glow off with the switch on: not breathing, the layer still there 0.6 s after (easing back), gone by 3.2 s; then 52/17 follows the switch (on)',
      before.on && !soon.on && !soon.hidden && !later.on && later.hidden && focusOn.on && !focusOn.hidden, JSON.stringify({ before: before, soon: soon, later: later, focus: focusOn })));
  } finally { await t2.close(); }
  // a new rhythm: Box after Coherent; and the person's pace touched over a glowing Calm pattern
  var t3 = await env.open({ routes: routes, init: breathInit, storage: store({ breath: true, breathPattern: 'calm' }) });
  try {
    await sleep(400);
    var choose = async function (id) { await t3.eval(function (i) { window.Hourglass.choosePattern(i); }, id); await sleep(1500); };
    await choose('coherent');
    await t3.eval(breathDrive, [['start'], ['run', 12000]]);
    await choose('box');
    var boxPart = await t3.eval(breathDrive, [['start'], ['run', 16000]]);
    var gaps = boxPart.slice(1).map(function (r, i) { return r[0] - boxPart[i][0]; });
    await choose('coherent');
    var rec2 = await t3.eval(breathDrive, [['start'], ['run', 2000], ['pace', 'box'], ['run', 20000]]);
    var s = await settingsOf(t3);
    var after = rec2.slice(rec2.map(function (r) { return r[4]; }).indexOf('box'));
    var g2 = after.slice(1).map(function (r, i) { return r[0] - after[i][0]; });
    out.push(result('parts', 'Box chosen after Coherent breathes Box\'s parts (4000 ms each); the person\'s pace touched over a glowing Coherent ends it and begins that pace from where the glow is',
      JSON.stringify(gaps) === '[4000,4000,4000,4000]' && boxPart[1] && boxPart[0][1] === 'in' && boxPart[0][2] === '4000ms' && boxPart[1][1] === 'in' && boxPart[1][2] === '' &&   // (in 4 s, then held: as 9426982's box)
      s.pattern === '' && s.breathPattern === 'box' &&
      after[0][2] === '4000ms' && g2.slice(1).every(function (g) { return g === 4000; }) && g2.length >= 4,
      JSON.stringify({ gaps: gaps, box: boxPart.slice(0, 2), after: g2, pattern: s.pattern, pace: s.breathPattern, first: after[0] })));
  } finally { await t3.close(); }
  return out;
}

/* ---------------------------------------------------------------------- */
/* The fix round's timing (TURN-REST to IDS): each control is 84f5fe1's app.js (PRE_APP), and where it helps a fault */

/* TURN-REST: Pause pressed while the Flip turns a running rest over */
async function turnRest(env, routes) {
  var t = await env.open({ init: pageInit, routes: routes });
  var WORK = 60000, REST = 60000, out = [];
  try {
    await t.eval(function (a) { window.Hourglass.setDuration(a[0], a[1], 3); }, [WORK, REST]);
    await sleep(1400);
    await record(t);
    await t.eval(function () { window.Hourglass.start(); });
    await sleep(600);
    await jumpTo(t, 1500);
    await until(t, function () { return window.Hourglass.seq.phase === 1; }, 8000);
    await sleep(1000);
    var a0 = await read(t);
    await t.page.tap('#btn-flip');
    await until(t, function () { return window.Hourglass.flip.active; }, 3000);
    await sleep(400);
    await t.page.tap('#btn-play');                       // Pause, while it turns
    var a1 = await read(t);
    await until(t, function () { var H = window.Hourglass; return !H.flip.active && H.body.mode === 'rest' && H.sim.angle === 0; }, 9000);
    await sleep(1200);
    var a2 = await read(t);
    out.push(result('pause', 'Pause pressed while the Flip turns a running rest over: the next work, paused ("Work · 2 of 3 · paused"), its whole time, its sand above, no bowl',
      a0.phase === 1 && a0.state === 'running' && a1.flip && a2.phase === 2 && a2.state === 'paused' && a2.status === 'Work · 2 of 3 · paused' &&
      near(a2.rem, WORK, 50) && a2.top > 0.9 * a2.total && a2.chimes.length === a0.chimes.length,
      JSON.stringify({ before: [a0.phase, a0.state], turning: a1.flip, after: [a2.phase, a2.state, a2.status, Math.round(a2.rem), a2.top, a2.total], bowls: a2.chimes.length - a0.chimes.length })));
    out.push(result('errors', 'no page or console errors', t.errors.length === 0, t.errors.slice(0, 3).join(' | ')));
  } finally { await t.close(); }
  return out;
}
/* ... and the phone's own turn in a rest: a paused rest, a running one, the last (paused) */
async function phoneRest(env, routes) {
  var t = await env.open({ init: pageInit, routes: routes, motionStub: true, storage: { 'hourglass.settings.v1': { tilt: true } } });
  var WORK = 20000, out = [];
  function bowls(a, b) { return b.chimes.slice(a.chimes.length).map(function (q) { return q.soft ? 'soft' : 'full'; }); }
  try {
    await sleep(800);
    await t.eval(function (w) { window.Hourglass.setDuration(w, 10000, 3); }, WORK);
    await sleep(1400);
    await record(t);
    await t.eval(function () { window.Hourglass.start(); });
    await sleep(600);
    // (a) the first rest, paused; the phone turned over
    await jumpTo(t, 1500);
    await until(t, function () { return window.Hourglass.seq.phase === 1; }, 8000);
    await sleep(1500);
    await t.eval(function () { window.Hourglass.pause(); });
    await sleep(300);
    var a = await read(t);
    await phoneTo(t, Math.PI, 2600);
    var b = await read(t);
    out.push(result('paused', 'the phone turned over in a paused rest: the next work, paused ("Work · 2 of 3 · paused"), its whole time, its sand above, no bowl',
      a.phase === 1 && a.state === 'paused' && b.phase === 2 && b.state === 'paused' && b.status === 'Work · 2 of 3 · paused' && near(b.rem, WORK, 50) &&
      b.top > 0.85 * b.total && bowls(a, b).length === 0,
      JSON.stringify({ before: [a.phase, a.state], after: [b.phase, b.state, b.status, Math.round(b.rem), b.top, b.total], bowls: bowls(a, b) })));
    // (b) the second rest, running; the phone turned back
    await t.eval(function () { window.Hourglass.start(); });
    await sleep(600);
    await jumpTo(t, 1500);
    await until(t, function () { return window.Hourglass.seq.phase === 3; }, 8000);
    await sleep(1500);
    var c = await read(t);
    await phoneTo(t, 0, 2600);
    var d = await read(t);
    out.push(result('running', 'the phone turned over in a running rest: the next work, running ("Work · 3 of 3"), no bowl',
      c.phase === 3 && c.state === 'running' && d.phase === 4 && d.state === 'running' && d.status === 'Work · 3 of 3' && d.top > 0.85 * d.total && bowls(c, d).length === 0,
      JSON.stringify({ before: [c.phase, c.state], after: [d.phase, d.state, d.status, d.top, d.total], bowls: bowls(c, d) })));
    // (c) the last rest, paused: round 1 again, paused, and no completion bowl
    await jumpTo(t, 1500);
    await until(t, function () { return window.Hourglass.seq.phase === 5; }, 8000);
    await sleep(1500);
    await t.eval(function () { window.Hourglass.pause(); });
    await sleep(300);
    var e = await read(t);
    await phoneTo(t, Math.PI, 2600);
    await sleep(800);
    var f = await read(t);
    out.push(result('last', 'the phone turned over in the last rest, paused: round 1 again, paused ("Work · 1 of 3 · paused"), its whole time, no completion bowl',
      e.phase === 5 && e.state === 'paused' && f.phase === 0 && f.state === 'paused' && f.status === 'Work · 1 of 3 · paused' && near(f.rem, WORK, 50) && bowls(e, f).length === 0,
      JSON.stringify({ before: [e.phase, e.state], after: [f.phase, f.state, f.status, Math.round(f.rem)], bowls: bowls(e, f) })));
    out.push(result('errors', 'no page or console errors', t.errors.length === 0, t.errors.slice(0, 3).join(' | ')));
    await t.eval(function () { window.Hourglass.pause(); window.__motion.heading = 0; });
    await sleep(1500);
  } finally { await t.close(); }
  return out;
}

/* WISH: a pattern chosen while the glass of a quick pill is still being made: it waits (the latest wish) */
async function wishCase(env, routes) {
  var out = [], got = {}, bad = [];
  // [quick pill, ms after it, Reduce Motion]: the sweep's first half and its second; the cross-fade early and late
  for (var v of [['10', 150, false], ['5', 600, false], ['10', 150, true], ['10', 300, true]]) {
    var t = await env.open({ init: pageInit, routes: routes, reducedMotion: v[2] });
    try {
      await t.eval(function () { window.Hourglass.setDuration(600000); });
      await sleep(1500);
      await t.eval(function () { window.Hourglass.start(); });
      await sleep(1200);
      await t.eval(function (a) { document.querySelector('#durations .pill[data-min="' + a[0] + '"]').click(); }, v);
      await sleep(v[1]);
      await t.eval(function () { window.Hourglass.choosePattern('box'); });
      await sleep(2500);
      var r = await read(t), s = await settingsOf(t), lit = await t.eval(function () { return window.Hourglass.breath.on; });
      var k = v[0] + ' then ' + v[1] + ' ms' + (v[2] ? ', Reduce Motion' : '');
      got[k] = [r.state, r.shown, s.pattern, lit];
      if (!(r.state === 'idle' && r.rem === 300000 && r.shown === '05:00.0' && s.pattern === 'box' && !lit && t.errors.length === 0)) bad.push(k);
    } finally { await t.close(); }
  }
  out.push(result('wait', 'Box chosen 150 ms and 600 ms after a quick pill on a running glass (and 150 and 300 ms under Reduce Motion): it waits at 05:00.0, Box, the light still',
    bad.length === 0, (bad.length ? 'not waiting: ' + bad.join(', ') + '; ' : '') + JSON.stringify(got)));
  return out;
}

/* IN-STEP: a pattern's light keeps to its glass (light minus glass, folded into the cycle) */
function lightVsGlass(t, cycle) {
  return t.eval(function (c) {
    var H = window.Hourglass, T = H.timer, now = Date.now(), el = document.getElementById('breath');
    var g = T.durationMs - T.rem + (T.state === 'running' && !H.flip.active ? now - T.lastTick : 0), l = now - H.breath.t0;
    var d = ((l - g) % c + c) % c; if (d >= c / 2) d -= c;
    return { d: Math.round(d), glass: Math.round(g), left: Math.round(T.durationMs - g), cls: el.classList.contains('in') ? 'in' : el.classList.contains('half') ? 'half' : '', state: T.state, on: H.breath.on };
  }, cycle);
}
/** where in `parts` (ms) the glass's time g falls: what is left of that part */
function partLeft(parts, g) {
  var cycle = parts.reduce(function (a, b) { return a + b; }, 0), e = g % cycle, i = 0;
  while (e >= parts[i]) { e -= parts[i]; i++; }
  return parts[i] - e;
}
async function inStep(env, routes) {
  var out = [], BOX = 16000, ok = function (r) { return r.on && r.state === 'running' && Math.abs(r.d) <= 120; };
  var t = await env.open({ init: pageInit, routes: routes, storage: store({ breath: false }) });
  try {
    await t.eval(function () { window.Hourglass.choosePattern('box'); });
    await sleep(1500);
    await t.eval(function () { window.Hourglass.start(); });
    await sleep(1000);
    var r0 = await lightVsGlass(t, BOX);
    await sleep(4000);
    await t.reload();
    await sleep(1200);
    var r1 = await lightVsGlass(t, BOX);
    out.push(result('reload', 'Box: at the start, and after a reload 5 s in, the light is where its glass is (to 120 ms)', ok(r0) && ok(r1), JSON.stringify({ start: r0, reload: r1 })));
    await t.eval(function () { window.Hourglass.pause(); });
    await sleep(1600);
    await t.eval(function () { window.Hourglass.start(); });
    await sleep(300);
    var r2 = await lightVsGlass(t, BOX);
    await t.eval(function () { window.__hide(true); });
    await sleep(500);
    await t.eval(function () { window.__jump(7000); });
    await sleep(400);
    await t.eval(function () { window.__hide(false); });
    await sleep(300);
    var r3 = await lightVsGlass(t, BOX);
    out.push(result('resume', '... paused 1.6 s and resumed, then hidden 7 s and back: the light where its glass is, each time', ok(r2) && ok(r3), JSON.stringify({ resume: r2, hidden: r3 })));
    await t.page.tap('#btn-flip');
    await until(t, function () { return window.Hourglass.flip.active; }, 3000);
    await until(t, function () { return !window.Hourglass.flip.active; }, 9000);
    await sleep(4600);                                    // (the next part has begun: Box's parts are 4 s)
    var r4 = await lightVsGlass(t, BOX);
    out.push(result('turn', '... turned over by the Flip button (its time turned with it): by the next part the light is where its glass is', ok(r4) && r4.glass > 200000, JSON.stringify(r4)));
    await t.eval(function () { window.__hide(true); });
    await jumpTo(t, 2000);
    await sleep(100);
    await t.eval(function () { window.__hide(false); });
    await sleep(200);
    var r5 = await lightVsGlass(t, BOX), left5 = partLeft([4000, 4000, 4000, 4000], r5.glass);
    out.push(result('box-end', '... and 2 s before its end the light breathes out, and that breath out ends as the glass does (to 120 ms)',
      ok(r5) && r5.cls === '' && Math.abs(left5 - r5.left) <= 120, JSON.stringify({ at: r5, partLeft: left5 })));
    out.push(result('errors', 'no page or console errors', t.errors.length === 0, t.errors.slice(0, 3).join(' | ')));
  } finally { await t.close(); }
  // 4-7-8: four whole breaths, its last out-breath ending with the glass (paused once on the way)
  var DEEP = 19000, t2 = await env.open({ init: pageInit, routes: routes, storage: store({ breath: false }) });
  try {
    await t2.eval(function () { window.Hourglass.choosePattern('478'); });
    await sleep(1500);
    await t2.eval(function () { window.Hourglass.start(); });
    await sleep(2500);
    await t2.eval(function () { window.Hourglass.pause(); });
    await sleep(1500);
    await t2.eval(function () { window.Hourglass.start(); });
    await sleep(500);
    await t2.eval(function () { window.__hide(true); });
    await jumpTo(t2, 2000);
    await sleep(100);
    await t2.eval(function () { window.__hide(false); });
    await sleep(200);
    var q = await lightVsGlass(t2, DEEP), leftQ = partLeft([4000, 7000, 8000, 0], q.glass);
    out.push(result('deep-end', '4-7-8 (76 s), paused once: 2 s before its end the light breathes out, and that fourth breath out ends as the glass does (to 120 ms)',
      ok(q) && q.cls === '' && Math.abs(leftQ - q.left) <= 120, JSON.stringify({ at: q, partLeft: leftQ })));
  } finally { await t2.close(); }
  return out;
}

/* LAST-REST: what a rest with no next round says (a one-round glass's rest, the long break); a first rest as before */
async function lastRestCase(env, routes) {
  var out = [], AGAIN = 'Resting. Flip to start again', UP = 'Resting until time is up';
  async function hold(t) {
    var b = await t.eval(function () { var r = document.getElementById('btn-sand').getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
    await t.touch.down(b.x, b.y); await sleep(900); await t.touch.up(); await sleep(400);
  }
  function said(r, from) { return r.toasts.slice(from || 0); }
  // (a) a one-round glass with a rest: its rest is the last; and the toast's time on screen
  var t = await env.open({ init: pageInit, routes: routes });
  var one, shown = NaN;
  try {
    await t.eval(function () { window.Hourglass.setDuration(10000, 20000, 1); });
    await sleep(1400);
    await t.eval(function () { window.Hourglass.start(); });
    await sleep(600);
    await jumpTo(t, 1500);
    await until(t, function () { return window.Hourglass.seq.phase === 1; }, 8000);
    if (await until(t, function () { return document.getElementById('toast').classList.contains('show'); }, 3000)) {
      var t0 = Date.now();
      if (await until(t, function () { return !document.getElementById('toast').classList.contains('show'); }, 8000)) shown = Date.now() - t0;
    }
    await hold(t);
    one = await read(t);
  } finally { await t.close(); }
  // (b) the long break (2 rounds): reached in one page load (said at the first rest already), then said again after a reload
  var st = {}; st[KEY] = { durationMs: 10000, restMs: 10000, rounds: 2, longMs: 60000 };
  var t2 = await env.open({ init: pageInit, routes: routes, storage: st });
  var first, lng;
  try {
    await sleep(1200);
    await t2.eval(function () { window.Hourglass.start(); });
    await sleep(600);
    await jumpTo(t2, 1500);
    await until(t2, function () { return window.Hourglass.seq.phase === 1; }, 8000);
    await sleep(1000);
    await hold(t2);
    first = await read(t2);
    await jumpTo(t2, 1500);
    await until(t2, function () { var H = window.Hourglass; return H.seq.phase === 2 && !H.flip.active; }, 12000);
    await jumpTo(t2, 1500);
    await until(t2, function () { return window.Hourglass.seq.phase === 3; }, 8000);
    await sleep(800);
    await t2.reload();
    await sleep(1800);
    await hold(t2);
    lng = await read(t2);
  } finally { await t2.close(); }
  out.push(result('one', 'a one-round glass\'s rest says "' + AGAIN + '" (once) and a hold of + Sand "' + UP + '"',
    one.phase === 1 && JSON.stringify(said(one)) === JSON.stringify([AGAIN, UP]), JSON.stringify({ phase: one.phase, said: said(one) })));
  out.push(result('long', 'the long break, after a reload, says "' + AGAIN + '" and a hold "' + UP + '"; the first rest of two, before it, "' + REST_SAY + '" and "' + POUR_SAY + '" as ever',
    first.phase === 1 && JSON.stringify(said(first)) === JSON.stringify([REST_SAY, POUR_SAY]) && lng.phase === 3 && lng.status === 'Long break' &&
    JSON.stringify(said(lng)) === JSON.stringify([AGAIN, UP]), JSON.stringify({ first: [first.phase, said(first)], long: [lng.phase, lng.status, said(lng)] })));
  out.push(result('time', 'that once-only toast stays about 4 s (3.6 to 4.6 s)', shown >= 3600 && shown <= 4600, shown + ' ms'));
  return out;
}

/* HALF-ON: Cyclic sighing half swelled, the person's pace pressed: the glow swells on from where it is */
async function halfOnCase(env, routes) {
  var out = [];
  var t = await env.open({ routes: routes, storage: store({ breath: true, breathPattern: 'calm' }) });
  try {
    await sleep(400);
    await t.eval(function () { window.Hourglass.choosePattern('sigh'); });
    await sleep(1500);
    await t.eval(function () { window.Hourglass.start(); });
    await sleep(1500);                                   // (1.5 s into its first in-breath: half swelled over 2.5 s)
    var r = await t.eval(function () {
      var el = document.getElementById('breath'), o = { before: +getComputedStyle(el).opacity, cls: el.className };
      document.querySelector('#breaths button[data-breath="calm"]').click();
      o.after = +getComputedStyle(el).opacity;
      return o;
    });
    await sleep(100);
    r.at100 = await t.eval(function () { return +getComputedStyle(document.getElementById('breath')).opacity; });
    await sleep(1000);
    r.at1100 = await t.eval(function () { return +getComputedStyle(document.getElementById('breath')).opacity; });
    r.pattern = (await settingsOf(t)).pattern;
    out.push(result('on', 'Calm pressed over Cyclic sighing\'s half-swelled glow: the pattern ends, and the glow swells on from where it is (no jump: within .03 at once, .05 at 0.1 s, higher at 1.1 s, below full)',
      r.cls === 'half' && r.before > 0.2 && r.before < 0.7 && Math.abs(r.after - r.before) <= 0.03 && Math.abs(r.at100 - r.before) <= 0.05 &&
      r.at1100 > r.before + 0.02 && r.at1100 < 0.95 && r.pattern === '', JSON.stringify(r)));
    out.push(result('errors', 'no page or console errors', t.errors.length === 0, t.errors.slice(0, 3).join(' | ')));
  } finally { await t.close(); }
  return out;
}

/* SWITCH: Tune's breathing switch under a Calm pattern shows what the light does; one press ends it, asking the other */
async function switchCase(env, routes) {
  var out = [], shows = [], press = [], got = {};
  function look(t) {
    return t.eval(function (k) {
      var H = window.Hourglass, s = JSON.parse(localStorage.getItem(k) || '{}'), line = document.getElementById('breath-set');
      return { shown: document.getElementById('opt-breath').checked, own: s.breath, pattern: s.pattern, lit: H.breath.on, line: line && !line.hidden ? line.textContent : '' };
    }, KEY);
  }
  for (var v of [[false, 'coherent', 'Coherent breathing'], [true, 'coherent', 'Coherent breathing'], [true, 'sit', 'Quiet sit'], [false, 'sit', 'Quiet sit']]) {
    var t = await env.open({ routes: routes, storage: store({ breath: v[0], breathPattern: 'calm' }) });
    var k = 'own ' + (v[0] ? 'on' : 'off') + ' + ' + v[1], lights = v[1] !== 'sit';
    try {
      await sleep(400);
      await t.eval(function (p) { window.Hourglass.choosePattern(p); }, v[1]);
      await sleep(1500);
      await t.eval(function () { window.Hourglass.start(); });
      await sleep(600);
      var a = await look(t);
      await tune.tap(t, '#opt-breath');
      await sleep(500);
      var b = await look(t);
      got[k] = { before: a, after: b };
      if (!(a.shown === lights && a.lit === lights && a.line === 'Set by the pattern: ' + v[2] && a.own === v[0] && a.pattern === v[1])) shows.push(k);
      // the press asks for the other: the pattern ended, the person's own switch the opposite of what was shown, the light with it
      if (!(b.pattern === '' && b.own === !lights && b.shown === !lights && b.lit === !lights && b.line === '' && t.errors.length === 0)) press.push(k);
    } finally { await t.close(); }
  }
  out.push(result('shows', 'under Coherent the switch shows on, under Quiet sit off, whatever the person\'s own; and under it "Set by the pattern: <its name>"',
    shows.length === 0, (shows.length ? 'wrong: ' + shows.join(', ') + '; ' : '') + JSON.stringify(got)));
  out.push(result('press', 'one press ends the pattern and sets the person\'s own to the other: own off or on + Coherent: off, light off; own on or off + Quiet sit: on, light on; the line gone',
    press.length === 0, (press.length ? 'wrong: ' + press.join(', ') + '; ' : '') + JSON.stringify(got)));
  // the line takes no room unless a Calm pattern holds the light; and it is the description's colour in each look
  var rows = {}, cols = {};
  for (var bg of ['dark', 'light']) {
    var t2 = await env.open({ routes: routes, storage: store({ background: bg, breath: false }) });
    try {
      await sleep(400);
      await tune.show(t2, '#opt-breath');
      await sleep(400);
      var m = function () {
        return t2.eval(function () {
          // the row's words: its name and its description, one gap between them; the line, shown, adds itself and a gap
          var sp = document.getElementById('opt-breath').closest('.row').querySelector('span'), line = document.getElementById('breath-set');
          var gap = parseFloat(getComputedStyle(sp).rowGap) || 0, two = sp.querySelector('b').getBoundingClientRect().height + sp.querySelector('small').getBoundingClientRect().height + gap;
          return { h: sp.getBoundingClientRect().height, two: two, gap: gap, lineH: line ? line.getBoundingClientRect().height : -1, line: line ? getComputedStyle(line).color : '', desc: getComputedStyle(sp.querySelector('small')).color };
        });
      };
      var none = await m();
      await t2.eval(function () { window.Hourglass.choosePattern('52-17'); }); await sleep(300);
      var focus = await m();
      await t2.eval(function () { window.Hourglass.choosePattern('box'); }); await sleep(300);
      var calm = await m();
      var r1 = function (x) { return Math.round(x * 10) / 10; };
      rows[bg] = { none: [r1(none.h), r1(none.two)], focus: [r1(focus.h), r1(focus.two)], calm: [r1(calm.h), r1(calm.two + calm.gap + calm.lineH)], line: [none.lineH, focus.lineH, calm.lineH] };
      cols[bg] = { line: calm.line, desc: calm.desc };
    } finally { await t2.close(); }
  }
  out.push(result('room', 'with no pattern or a Focus one the line takes no room (the words as tall as the name and the description alone); under Box it shows and has its own room; both looks',
    ['dark', 'light'].every(function (b) {
      var r = rows[b];
      return r && near(r.none[0], r.none[1], 0.5) && near(r.focus[0], r.focus[1], 0.5) && r.line[0] === 0 && r.line[1] === 0 && r.line[2] > 8 && near(r.calm[0], r.calm[1], 0.5);
    }), JSON.stringify(rows)));
  out.push(result('look', 'the line is the description\'s colour in the dark look and in the light look, and the two looks differ',
    cols.dark && cols.light && cols.dark.line === cols.dark.desc && cols.light.line === cols.light.desc && cols.dark.line !== cols.light.line && cols.dark.line !== '',
    JSON.stringify(cols)));
  return out;
}

/* IDS: the patterns the app offers and the ids the settings store takes are the same nine */
async function idsCase(env, routes) {
  var out = [];
  var t = await env.open({ routes: routes });
  try {
    await sleep(400);
    await openMenu(t);
    var r = await t.eval(async function () {
      var rec = window.HourglassSettings.RECORDS.filter(function (x) { return x.id === 'pattern'; })[0];
      var app = Object.keys(window.Hourglass.patterns).sort();
      var rows = [].map.call(document.querySelectorAll('.pat-pick'), function (b) { return b.dataset.pattern; }).sort();
      // the store's own list, read from the file the page was given
      var src = await (await fetch('app/settings.js', { cache: 'no-store' })).text();
      var m = /var PATTERN_IDS = \[([^\]]*)\]/.exec(src), store = m ? m[1].split(',').map(function (x) { return x.trim().replace(/^'|'$/g, ''); }).filter(Boolean).sort() : null;
      var near = ['', 'Pomodoro', 'box ', ' box', 'calm', 'deep', 'custom', '52/17', '4-7-8', 'Quiet sit', 'constructor', 'toString', '__proto__', 'hasOwnProperty', 0, null, true];
      return { app: app, rows: rows, store: store, refused: app.filter(function (id) { return !rec.valid(id); }), taken: near.filter(function (v) { return rec.valid(v); }).map(String) };
    });
    out.push(result('ids', 'every pattern the app offers (its table and the sheet\'s nine rows) passes the store\'s test, the store\'s list is those nine and no other, and near-misses are refused',
      r.app.length === 9 && JSON.stringify(r.rows) === JSON.stringify(r.app) && JSON.stringify(r.store) === JSON.stringify(r.app) && r.refused.length === 0 && r.taken.length === 0,
      JSON.stringify(r)));
    out.push(result('errors', 'no page or console errors', t.errors.length === 0, t.errors.slice(0, 3).join(' | ')));
  } finally { await t.close(); }
  return out;
}

/* ---------------------------------------------------------------------- */
/* OLD APP: what the controls above stand on. An old app.js over a page that has lost what it takes. */
var GONE = ['opt-chime', 'opt-awake', 'opt-frame', 'grains'];
/** Today's page with the ids of `gone` taken out, and an old script over it: whether the app starts, what it throws, and what is in the helper's box. */
async function oldOver(env, rev, gone, bare) {
  var origin = env.url.replace(/\/$/, ''), html = fs.readFileSync(path.join(env.root, 'index.html'), 'utf8');
  gone.forEach(function (id) { html = html.replace(' id="' + id + '"', ''); });
  var context = await env.browser.newContext({ serviceWorkers: 'block' });
  try {
    await context.route(function (u) { return u.origin === origin && (u.pathname === '/' || u.pathname === '/index.html'); }, function (route) {
      route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html });
    });
    var r = bare ? serve(env, 'app.js', OLDAPP.source(rev, null, true)) : OLDAPP.serveOld(env, rev);
    await context.route(r.url, r.handler);
    var page = await context.newPage(), threw = [];
    page.on('pageerror', function (e) { threw.push(String(e && e.message)); });
    await page.goto(env.url);
    await sleep(700);
    return await page.evaluate(function (a) {
      var box = document.querySelector(a.sel);
      return { started: !!(window.Hourglass && window.Hourglass.timer), threw: a.threw, hidden: !box || box.getClientRects().length === 0,
               added: box ? Array.prototype.map.call(box.querySelectorAll('[id]'), function (el) { return el.id + ' ' + el.tagName.toLowerCase() + (el.getAttribute('type') ? ' ' + el.getAttribute('type') : ''); }) : [] };
    }, { sel: OLDAPP.BOX, threw: threw });
  } finally { await context.close(); }
}
async function oldAppCase(s, env) {
  var revs = [OLD, PRE], want = ['opt-chime input checkbox', 'opt-awake input checkbox', 'opt-frame input checkbox', 'grains div'];
  for (var i = 0; i < revs.length; i++) {
    var a = await oldOver(env, revs[i], GONE), one = await oldOver(env, revs[i], ['opt-chime']);
    s.check('OLD APP: ' + revs[i] + '\'s app.js starts, with no error, on a page without ' + GONE.join(', ') + ': an empty element of the same tag and type stands in for each, in a box nobody sees',
            a.started && a.threw.length === 0 && a.hidden && want.every(function (w) { return a.added.indexOf(w) >= 0; }) && one.started && one.threw.length === 0, JSON.stringify(a));
    if (env.args.nocontrol) continue;
    var b = await oldOver(env, revs[i], ['opt-chime'], true);
    s.check('OLD APP: ... control: without the lines in front the same script throws on a page that has lost #opt-chime alone, and the app never starts',
            !b.started && b.threw.length > 0 && /null/.test(b.threw[0]) && b.added.length === 0, JSON.stringify(b));
  }
  if (env.args.nocontrol) return;
  var dead = [], page = patOld(['index.html']);
  try { await (await watched(env, page.name, dead).open({ routes: page.route(env) })).close(); } catch (e) {}
  s.check('OLD APP: ... control: a page on which the app does not start (' + page.name + ') is named by the watch each case keeps on its controls', dead.length === 1 && dead[0].indexOf(page.name) === 0, dead.join('; ') || 'NOT NOTICED');
}

(async function main() {
  var s = new H.Suite('app-patterns');
  var env = await H.start();
  env.args.nocontrol = process.argv.indexOf('--nocontrol') > 0;
  env.args.recordPaces = process.argv.indexOf('--record-paces') > 0;
  var only = env.args.only;
  if (env.args.recordPaces) { await pacesCase(env, [OLD_APP.route(env)]); await env.close(); return; }
  var F_APP = function (from, to) { return faultIn('app.js', [[from, to]]); }, F_CSS = function (from, to) { return faultIn('styles.css', [[from, to]]); };
  var WATCHED_END = 'if (watched && !(seq.phase & 1)) {';
  var cases = [
    ['fit', 'FIT', fitCase, [{ name: OLD_CSS.name, route: OLD_CSS.route, checks: ['fit'] }, { name: patOld(['app.js']).name, route: patOld(['app.js']).route, checks: ['fit'] }]],
    ['fit', 'FIT', fitLongCase, [
      { name: patOld(['app.js']).name, route: patOld(['app.js']).route, checks: ['fit25', 'fitmax'] },
      { name: 'a fault: the long break\'s minutes shown on a bar of 340 px or less', route: F_CSS('  #duration-row .pill-custom .long-min { display: none; }', ''), checks: ['fit25'] },
      { name: 'a fault: the longest label keeps its minutes on a row under 340 px', route: F_CSS('  #duration-row .pill-custom.longest .long-min { display: none; }\n', ''), checks: ['fitmax'] }]],
    ['pill', 'PILL', pillCase, [
      { name: OLD_APP.name, route: OLD_APP.route, checks: ['label', 'cur-dark', 'cur-light'] },
      { name: OLD_CSS.name, route: OLD_CSS.route, checks: ['word', 'cur-dark', 'cur-light'] },
      { name: 'a fault: the pill on its own line on every bar', route: F_CSS('@container (max-width: 619px) {\n  #duration-row .pill-patterns { flex: 1 0 100%;', '@container (max-width: 4000px) {\n  #duration-row .pill-patterns { flex: 1 0 100%;'), checks: ['wide'] },
      { name: 'a fault: the word hidden on a phone\'s bar', route: F_CSS('#duration-row .pill-patterns .ic { width: 20px;', '@container (max-width: 619px) { #duration-row .pill-patterns .pat-word { display: none; } }\n#duration-row .pill-patterns .ic { width: 20px;'), checks: ['word'] },
      { name: PAT + '\'s glyph', route: patGlyph, checks: ['glyph'] }]],
    ['menu', 'MENU', menuCase, [
      { name: OLD_APP.name, route: OLD_APP.route, checks: ['menu', 'bare', 'cards', 'folded'] },
      { name: 'a fault: one evidence label not as checked', route: F_APP("ev: 'Tested in one small trial'", "ev: 'Tested in a small trial'"), checks: ['cards'] },
      { name: 'a fault: the trademark line without "claimed"', route: F_APP('is a trademark claimed by Francesco Cirillo.', 'is a trademark of Francesco Cirillo.'), checks: ['cards'] },
      { name: 'a fault: the Calm note as it was before revision 2', route: F_APP('trials. Taken together, they show', 'trials. Pooled, they show'), checks: ['cards'] },
      { name: 'a fault: the Quiet sit card without its last words (revision 2)', route: F_APP('Stop if it brings up distress. Not a treatment.', 'Stop if it brings up distress.'), checks: ['cards'] },
      { name: patOld(['app.js']).name, route: patOld(['app.js']).route, checks: ['menu', 'breath', 'cards'] }]],
    ['menu', 'CARDS', srcCase, [{ name: patOld(['styles.css']).name, route: patOld(['styles.css']).route, checks: ['src'] }]],
    ['q', 'Q', qCase, [
      { name: OLD_APP.name, route: OLD_APP.route, checks: ['open', 'others', 'fold'] },
      { name: 'a fault: a card opened leaves the other open', route: F_APP('    if (pat.open && pat.open !== card) patFold();\n', ''), checks: ['others'] }]],
    ['q', 'Q', qHitCase, [{ name: patOld(['styles.css']).name, route: patOld(['styles.css']).route, checks: ['hit'] }]],
    ['hover', 'HOVER', hoverCase, [
      { name: 'a fault: the rest needed 100 ms', route: F_APP('if (card.hidden) patOpenCard(card, false); }, 220);', 'if (card.hidden) patOpenCard(card, false); }, 100);'), checks: ['brief'] },
      { name: 'a fault: the rest needed 2 s', route: F_APP('if (card.hidden) patOpenCard(card, false); }, 220);', 'if (card.hidden) patOpenCard(card, false); }, 2000);'), checks: ['rest', 'pen'] },
      { name: 'a fault: a press folds a card a pointer opened', route: F_APP('if (pat.open !== card) patOpenCard(card, true);', 'if (pat.peek === card) patUnpeek(); else if (pat.open !== card) patOpenCard(card, true);'), checks: ['pin'] },
      { name: OLD_APP.name, route: OLD_APP.route, checks: ['touch'] }]],
    ['hover', 'HOVER', hoverOverCase, [
      { name: patOld(['app.js', 'styles.css']).name, route: patOld(['app.js', 'styles.css']).route, checks: ['over', 'travel', 'inside', 'aria', 'rm'] },
      { name: 'a fault: a card shown by a resting pointer folds the pinned one', route: F_APP('  function patPeek(card) {\n    patUnpeek();\n', '  function patPeek(card) {\n    patUnpeek(); patFold();\n'), checks: ['over'] },
      { name: 'a fault: the card shown across the "?" column', route: F_APP("card.style.width = (qr.left - 9 - b.left - 4) + 'px';", "card.style.width = (b.width - 4) + 'px';"), checks: ['travel', 'inside'] },
      { name: 'a fault: the card always below its row', route: F_APP('    if (h <= below) top = row.bottom;', '    if (true) top = row.bottom;'), checks: ['inside'] },
      { name: 'a fault: the card fades in', route: F_CSS('.pat-card.peek {\n', '.pat-card.peek {\n  transition: opacity 0.2s;\n'), checks: ['rm'] }]],
    ['esc', 'ESC', escCase, [
      { name: 'a fault: Esc closes the sheet with a card open', route: F_APP('if (sheetOpen === sheetPatterns && pat.open) {', 'if (false) {'), checks: ['fold'] },
      { name: OLD_APP.name, route: OLD_APP.route, checks: ['fold'] }]],
    ['scroll', 'SCROLL', scrollCase, [{ name: 'a fault: an opened card not brought into view', route: F_APP('    if (by) {', '    if (false) {'), checks: ['view'] }]],
    ['choose', 'CHOOSE', chooseCase, [
      { name: OLD_APP.name, route: OLD_APP.route, checks: ['idle', 'running', 'current'] },
      { name: 'a fault: choosing on a running glass starts the new one', route: F_APP('setDuration(p.work, p.rest, p.rounds, false);', 'setDuration(p.work, p.rest, p.rounds);'), checks: ['running'] }]],
    ['keep', 'KEEP', keepCase, [
      { name: 'a fault: setDuration does not check the pattern', route: F_APP('    checkPattern(false);                                // (a pattern', '    // (a pattern'), checks: ['focus', 'calm', 'hook'] },
      { name: 'a fault: a quick pill does not end the pattern', route: F_APP("settings.pattern = ''; settings.longMs = 0;         // (a quick", '// (a quick'), checks: ['quick'] },
      { name: 'a fault: Tune\'s breathing never ends a Calm pattern', route: F_APP("if (!p || p.group !== 'calm') return false;", 'return false;'), checks: ['tune'] },
      { name: 'a fault: no check at launch, and ?t= leaves the pattern', route: function (env) {
        return [faultIn('app.js', [['  checkPattern(true);                                 // (a pattern whose', '  // (a pattern whose']])(env),
                faultIn('app/settings.js', [["values.longMs = 0; values.pattern = ''; }", 'values.longMs = 0; }']])(env)]; }, checks: ['boot', 'qt'] }]],
    ['untouched', 'UNTOUCHED', untouchedCase, [{ name: 'a fault: choosing writes the person\'s pace', route: F_APP('    settings.pattern = id;\n', "    settings.pattern = id; settings.breathPattern = 'calm';\n"), checks: ['same'] }]],
    ['light', 'LIGHT', lightCase, [
      { name: OLD_APP.name, route: OLD_APP.route, checks: ['calm', 'sit', 'parts'] },
      { name: 'a fault: the Calm four do not light it', route: F_APP("if (p === 'coherent' || p === 'box' || p === '478' || p === 'sigh') return true;", ''), checks: ['calm'] },
      { name: 'a fault: Quiet sit does not keep it off', route: F_APP("if (p === 'sit') return false;", ''), checks: ['sit'] },
      { name: 'a fault: new parts on a glow already breathing not begun again', route: F_APP('if (again && breath.on) breathBegin();', ''), checks: ['parts'] }]],
    ['sigh', 'SIGH', sighCase, [
      { name: OLD_APP.name, route: OLD_APP.route, checks: ['sigh'] },
      { name: 'a fault: the first breath in swells wholly', route: F_APP("sigh: [[2500, 'half']", "sigh: [[2500, 'in']"), checks: ['sigh'] }]],
    ['paces', 'PACES', pacesCase, [{ name: 'a fault: one part of box 1 ms longer', route: F_APP("box: [[4000, 'in'], [4000, 'in']", "box: [[4001, 'in'], [4000, 'in']"), checks: ['paces'] }]],
    ['half', 'HALF', halfCase, [
      { name: OLD_CSS.name, route: OLD_CSS.route, checks: ['half'] },
      { name: 'a fault: .half scaled under Reduce Motion', route: F_CSS('#breath, #breath.in, #breath.half { transform: none; }', '#breath, #breath.in { transform: none; }'), checks: ['half'] }]],
    ['begin', 'BEGIN', beginCase, [
      { name: 'a fault: the glass\'s own time read as 0 (a pattern\'s light begun anew, as until this round\'s fixes)', route: F_APP('    return T.durationMs - T.rem + live;\n', '    return 0;\n'), checks: ['begin'] },
      { name: PRE_APP.name, route: PRE_APP.route, checks: ['begin'] },
      { name: 'a fault: back-dated by the first part only', route: F_APP("P[k][1] !== ''; k++", 'k < 1; k++'), checks: ['begin'] }]],
    ['stand', 'STAND', stand, [
      { name: OLD_APP.name, route: OLD_APP.route, checks: ['end', 'drain', 'count'] },
      { name: 'a fault: a rest\'s watched end taken as a work\'s (no gap, no turn)', route: fault([[WATCHED_END, 'if (watched) {']]), checks: ['turn'] }]],
    ['pour', 'POUR', pourCase, [OLD_APP]],
    ['fliprest', 'FLIPREST', flipRest, [
      { name: OLD_APP.name, route: OLD_APP.route, checks: ['r', 'roll', 'rp', 'last'] },
      { name: 'a fault: swapEnds swaps the time in a rest too', route: fault([['    if (!resting()) T.rem = there;\n    flip.swapped = !flip.swapped;', '    T.rem = there;\n    flip.swapped = !flip.swapped;']]), checks: ['back'] }]],
    ['fliprest', 'FLIPREST', tiltRest, [{ name: OLD_APP.name, route: OLD_APP.route, checks: ['tilt'] }]],
    ['side', 'SIDE', side, [
      { name: 'a fault: on its side the clock stands in a rest too', route: fault([['(!resting() && grav.on && sim.gy < 0.7)', '(grav.on && sim.gy < 0.7)']]), checks: ['rest'] },
      { name: 'a fault: on its side the clock never stands', route: fault([['(!resting() && grav.on && sim.gy < 0.7)', '(false && grav.on && sim.gy < 0.7)']]), checks: ['work'] }]],
    ['long', 'LONG', longCase, [{ name: OLD_APP.name, route: OLD_APP.route, checks: ['label', 'state', 'end'] }]],
    ['customh', 'CUSTOM-H', customH, [{ name: OLD_APP.name, route: OLD_APP.route, checks: ['height', 'row', 'set'] }]],
    ['customh', 'CUSTOM-H', customWhy, [
      { name: patOld(['app.js', 'index.html']).name, route: patOld(['app.js', 'index.html']).route, checks: ['why'] },
      { name: 'a fault: the word may wrap', route: F_CSS('#long-why { white-space: nowrap; }', '#long-why { }'), checks: ['still'] }]],
    ['away', 'AWAY', away, [
      { name: OLD_APP.name, route: OLD_APP.route, checks: ['work', 'both'] },
      { name: 'a fault: a work landed in unseen gets its sand below', route: fault([['turnedUnseen(at[2], isRest(at[0]));', 'turnedUnseen(at[2], true);']]), checks: ['rest'] }]],
    ['legacy', 'LEGACY', legacy, [
      { name: OLD_APP.name, route: OLD_APP.route, checks: ['a', 'b', 'c', 'd', 'f', 'e'] },
      { name: 'a fault: the rule for a work\'s end read for a rest\'s end too', route: fault([['if (seq.rest && !(ph & 1) && ph < 2 * seq.rounds - 1 && rem <= 0', 'if (seq.rest && ph < 2 * seq.rounds - 1 && rem <= 0']]), checks: ['g', 'h'] }]],
    ['toasts', 'TOASTS', toasts, [OLD_APP]],
    ['rm', 'RM', rm, [OLD_APP]],
    ['soft', 'SOFT', softApp, [
      { name: 'a fault: the frame never says the glass stands for a rest', route: fault([['AU.rest = restSounding();', 'AU.rest = false;']]), checks: ['rest'] },
      { name: 'a fault: the frame says a rest all through a sequence', route: fault([['AU.rest = restSounding();', 'AU.rest = !!seq.rest;']]), checks: ['work', 'back'] },
      { name: 'a fault: the rest\'s gains left on their asymptote (sound/audio.js: no exact value 8τ on)', route: faultIn('sound/audio.js', [['      if (!nx || end < nx[0]) g.setValueAtTime(s[1], Math.max(end, t));\n', '']]), checks: ['back'] }]],
    ['end', 'END', endCase, [
      { name: PRE_APP.name, route: PRE_APP.route, checks: ['soft', 'birds', 'hidden', 'long'] },
      { name: 'a fault: the sound of the last rest not ended by a Start or a reset', route: fault([['      if (flip.active || resetting) restTail = 0;\n', ''],
        ['    restTail = 0;\n    if (!(T.state === \'running\'', '    if (Date.now() < restTail) return true;\n    if (!(T.state === \'running\'']]), checks: ['back'] }]],
    ['hidden', 'HIDDEN', hiddenRest, [
      { name: 'a fault: nothing set for a hidden page', route: fault([['audio.setRest(restSounding(), nextRestChangeS());', '']]), checks: ['ahead', 'quiet'] },
      { name: 'a fault: paused, the rest no longer sounds', route: fault([["    if (!(T.state === 'running' || T.state === 'paused')) return false;", "    if (T.state !== 'running') return false;"]]), checks: ['held'] }]],
    ['birds', 'BIRDS', birdsApp, [
      // (the app asking at the launch is not enough since the sound round's fixes: the engine makes nothing before it is ready)
      { name: 'a fault: the birds made at the launch (the app asks then, and the engine makes them before it is ready)', route: function (env) {
        return [faultIn('app.js', [['audio.setRestSound(settings.restSound);              //', 'audio.setRestSound(settings.restSound); audio.prepareRest(true); //']])(env),
                faultIn('sound/audio.js', [["if (this.restSound !== 'birds' || !this.ready) return;", "if (this.restSound !== 'birds') return;"]])(env)]; }, checks: ['boot'] },
      { name: 'a fault: nothing made at a Start', route: fault([['    if (seq.rest) audio.prepareRest(true);\n', '']]), checks: ['start'] },
      { name: OLD_APP.name, route: OLD_APP.route, checks: ['row'] }]],
    ['birds', 'BIRDS', birdsMore, [
      { name: PRE + '\'s sound/audio.js', route: preAudio, checks: ['launch', 'restored', 'audition', 'softer'] },
      { name: 'a fault: birds asked for before the engine was ready never made once it is (sound/audio.js)', route: faultIn('sound/audio.js', [['    else if (this._restSet) this.prepareRest(true);\n', '']]), checks: ['restored'] },
      { name: PRE_APP.name, route: PRE_APP.route, checks: ['audition', 'softer', 'level-row'] },
      { name: 'a fault: the birds let go though the glass has a rest (sound/audio.js)', route: faultIn('sound/audio.js', [['if (self._birdPreview === pv && !self._restSet) self._birdsRelease();', 'if (self._birdPreview === pv) self._birdsRelease();']]), checks: ['audition'] },
      { name: 'a fault: a new duration does not tell the engine that the rest is gone', route: fault([['    audio.prepareRest(seq.rest > 0);                    // (Birds: made now for a glass with a rest, let go for one without)\n', '']]), checks: ['let-go'] },
      { name: 'a fault: the level row with a water only', route: fault([["ambRow.hidden = settings.ambience === 'none' && !(settings.restSound === 'birds' && seq.rest > 0);", "ambRow.hidden = settings.ambience === 'none';"]]), checks: ['level-row'] },
      { name: 'a fault: the level row with Birds, rest or none (as up to 1.27.0)', route: fault([["!(settings.restSound === 'birds' && seq.rest > 0);", "settings.restSound !== 'birds';"]]), checks: ['level-row'] }]],
    // the fix round's timing (84f5fe1: 1.25.0 before it)
    ['turnrest', 'TURN-REST', turnRest, [PRE_APP,
      { name: 'a fault: a turn out of a rest always back to work running', route: F_APP("return paused ? 'paused' : 'running'; }", "return 'running'; }"), checks: ['pause'] }]],
    ['turnrest', 'TURN-REST', phoneRest, [
      { name: PRE_APP.name, route: PRE_APP.route, checks: ['paused', 'last'] },
      { name: 'a fault: a turn out of a rest always back to work running', route: F_APP("return paused ? 'paused' : 'running'; }", "return 'running'; }"), checks: ['paused', 'last'] },
      { name: 'a fault: the phone\'s turn out of a rest always lands paused', route: F_APP("seqSwapped(stateAfterSwap(was, false), was === 'paused')", 'seqSwapped(stateAfterSwap(was, false), true)'), checks: ['running'] }]],
    ['wish', 'WISH', wishCase, [PRE_APP,
      { name: 'a fault: a new glass\'s wish not taken while it is being made (only another duration is)', route: F_APP('      if (!asIs) {\n', '      if (false) {\n'), checks: ['wait'] }]],
    // (under 84f5fe1 a turn moves the glass's time and leaves the light's, so the gap after it depends
    // on when the turn came, and it fell within 120 ms once (-80 ms); the turn and the end are checked
    // by the fault alone)
    ['instep', 'IN-STEP', inStep, [
      { name: PRE_APP.name, route: PRE_APP.route, checks: ['reload', 'resume', 'deep-end'] },
      { name: 'a fault: a pattern\'s light never counted from its glass again at a step', route: F_APP('if (Math.abs(g - breath.t0) > 250) {', 'if (false) {'), checks: ['turn', 'box-end'] }]],
    ['lastrest', 'LAST-REST', lastRestCase, [PRE_APP,
      { name: 'a fault: the first rest taken for the last', route: F_APP('function lastRest() { return seq.phase === 2 * seq.rounds - 1; }', 'function lastRest() { return seq.phase === 1; }'), checks: ['long'] },
      { name: 'a fault: the once-only toast for the usual time', route: F_APP("'Resting. Flip to start the next round', 4000);", "'Resting. Flip to start the next round');"), checks: ['time'] }]],
    ['halfon', 'HALF-ON', halfOnCase, [PRE_APP,
      { name: 'a fault: a half-swelled glow begun again from rest', route: F_APP("breathStep(c === 'half' ? 'glide' : undefined);", 'breathStep();'), checks: ['on'] }]],
    ['switch', 'SWITCH', switchCase, [
      { name: PRE_APP.name, route: PRE_APP.route, checks: ['shows', 'press', 'room'] },
      { name: 'a fault: the switch shows the person\'s own setting', route: F_APP('optBreath.checked = calm ? lightOn() : settings.breath;', 'optBreath.checked = settings.breath;'), checks: ['shows', 'press'] },
      { name: 'a fault: the line never shown', route: F_APP('breathSet.hidden = !calm;', 'breathSet.hidden = true;'), checks: ['shows', 'room'] },
      { name: 'a fault: the line always there (empty with no Calm pattern)', route: F_APP('breathSet.hidden = !calm;', 'breathSet.hidden = false;'), checks: ['room'] },
      { name: 'a fault: the line one colour in both looks', route: F_CSS('.row small {', '#breath-set { color: #8a8580; }\n.row small {'), checks: ['look'] }]],
    ['ids', 'IDS', idsCase, [
      { name: 'a fault: the store without Quiet sit', route: function (env) { return faultIn('app/settings.js', [["'sigh', 'sit'];", "'sigh'];"]])(env); }, checks: ['ids'] },
      { name: 'a fault: the store takes one id more', route: function (env) { return faultIn('app/settings.js', [["'sigh', 'sit'];", "'sigh', 'sit', 'calm'];"]])(env); }, checks: ['ids'] }]]
  ];
  for (var i = 0; i < cases.length; i++) {
    var c = cases[i];
    if (only && only !== c[0]) continue;
    try {
      await runCase(s, env, c[1], c[2], c[3]);
    } catch (e) {
      s.check(c[1] + ': no exception', false, e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : String(e));
    }
  }
  if (!only || only === 'oldapp') {
    try { await oldAppCase(s, env); } catch (e) { s.check('OLD APP: no exception', false, e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : String(e)); }
  }
  await env.close();
  s.done();
})();
