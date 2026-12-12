/*
 * Patterns (1.25.0): the standing rest and the long break.
 *
 * From 1.25.0 a work phase that runs out rings the soft bowl and its rest begins at once: the glass
 * stands with its sand below, the neck shut, and only the clock counts the rest. When the rest runs
 * out the bowl rings and the glass turns itself over into the next work; the last rest (or the long
 * break) ends the sequence with the completion bowl. In a rest no sand is poured, a Flip, a hand turn
 * or the phone's turn is back to work, running (in the last rest: round 1 again, no completion bowl),
 * and the phone laid on its side does not stop its clock. A sequence may end with a long break in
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
 *  LONG      a long break: "25·5 ×4+", spoken ", then a long break of 15 minutes", "Long break",
 *            its length, the completion bowl at its end.
 *  CUSTOM-H  Custom's sheet keeps its height with rest Off, rest at one round and at four; the Long
 *            break row cannot be set at one round; Set writes the long break only with two or more.
 *  AWAY      hidden through a work end, a rest end, and both: the phase, the sand, the time (to 50
 *            ms), the turns, one bowl, the toast once.
 *  LEGACY    sessions saved by 1.23.0, (a) to (h) (spec 7.6).
 *  TOASTS    "Resting. Flip to start the next round" once a page load, again after a reload.
 *  RM        Reduce Motion: no fade at a work's end, the fade at a rest's end as before.
 *  SOFT      the sound of a rest in the app (Softer): the ambience's soft path follows the glass
 *            standing for its rest, and is exactly as it was again once the next work has begun.
 *  HIDDEN    hidden a second before a work's end (no frames): the softening is scheduled for that
 *            end and the return for the rest's end (no settle); the interval's calls add nothing;
 *            shown again and paused in the rest, the sound stays at the rest's level.
 *  BIRDS     Tune's "At rest": Softer | Birds, saved and told; the birds are never made at a launch,
 *            made at the Start of a sequence with Birds chosen, and let go with Softer.
 *
 * Every check has a control, run in the suite and reported as "control failed as expected": 9426982's
 * app.js served in place of app.js (the app before the standing rest), or a copy of app.js with one
 * change that undoes the part checked (a fault), under which the same check must fail.
 *
 *   node tools/test/app-patterns.test.js [--root <dir>] [--port <n>] [--only stand|pour|fliprest|side|long|customh|away|legacy|toasts|rm|soft|hidden|birds] [--nocontrol]
 */
'use strict';
var fs = require('fs'), path = require('path');
var H = require('./stubs/harness.js');
var base = require('./lib/base.js');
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
/** 9426982's app.js in place of app.js: the app before the standing rest. */
var oldSrc = null;
function oldApp(env) { if (oldSrc === null) oldSrc = base.show(OLD, 'app.js'); return serve(env, 'app.js', oldSrc); }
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
async function runCase(s, env, name, run, controls) {
  var res = await run(env, []);
  res.forEach(function (r) { s.check(name + ': ' + r.label, r.ok, r.detail); });
  if (env.args.nocontrol) return;
  for (var i = 0; i < controls.length; i++) {
    var c = controls[i], rc = null, err = '';
    try { rc = await run(env, [c.route(env)]); } catch (e) { err = String(e && e.message || e).split('\n')[0]; }
    // (a control that names no checks undoes the whole case: every check of it but "no errors" must fail)
    (c.checks || res.filter(function (q) { return q.k !== 'errors'; }).map(function (q) { return q.k; })).forEach(function (k) {
      var r = rc && rc.filter(function (q) { return q.k === k; })[0];
      var mine = res.filter(function (q) { return q.k === k; })[0];
      s.check(name + ': ' + (mine ? mine.label : k) + ' — control (' + c.name + ') failed as expected', !r || !r.ok,
              r ? (r.ok ? 'passed under the control: ' : 'failed: ') + r.detail : 'the run did not finish: ' + err);
    });
  }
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
    out.push(result('label', 'the Custom pill reads "25·5 ×4+" and says ", then a long break of 15 minutes"',
      a.label === '25·5 ×4+' && a.aria === 'Custom duration: 25 minutes, then rest 5 minutes, 4 rounds, then a long break of 15 minutes',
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
    out.push(result('set', 'Set writes the long break with four rounds ("5·5 ×4+", 3 min, shown again when Custom is opened) and 0 with one round',
      s4.join() === '300000,4,180000,5·5 ×4+' && reopened.long === '3 min' && s1.join() === '300000,1,0,5·5',
      JSON.stringify({ four: s4, reopened: reopened.long, one: s1 })));
  } finally { await t.close(); }
  return out;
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
/* The sound of a rest (sound/audio.js setRest; app.js restSounding, nextRestChangeS, restSoon) */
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
    await sleep(7000);
    var b = await gains(t);
    out.push(result('work', 'in a work the soft path is shut: restDuck and restSoft exactly 0', w.running && w.duck === 0 && w.soft === 0, JSON.stringify(w)));
    out.push(result('rest', 'the glass standing for its rest: the dry water going down to −10 dB (restDuck past 60 % of the way to ' + D_REST.toFixed(3) + ' 3 s in) and the soft copy up',
      r.phase === 1 && r.duck < 0.6 * D_REST && r.soft > 0.6 * (1 + D_REST), JSON.stringify(r)));
    out.push(result('back', 'in the next work, 8τ after its turn began: both exactly 0 again', b.phase === 2 && b.duck === 0 && b.soft === 0, JSON.stringify(b)));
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
    var a = await t.eval(function () { var A = window.Hourglass.audio; return { mode: A.restSound, birds: A._birds, rest: window.Hourglass.seq.rest }; });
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
    out.push(result('row', 'Tune\'s "At rest": Softer | Birds, Softer as the app comes; Birds checked alone, saved, told, and with a rest set made; Softer again saved, told, and the birds let go',
      r0.words === 'Softer|Birds' && r0.on === 'soft' && r0.mode === 'soft' && !r0.birds && r1.on === 'birds' && r1.saved === 'birds' && r1.mode === 'birds' && made &&
      r2.on === 'soft' && r2.saved === 'soft' && r2.mode === 'soft' && !r2.birds,
      JSON.stringify({ before: r0, birds: r1, soft: r2 })));
  } finally { await t.close(); }
  return out;
}

/* ---------------------------------------------------------------------- */

(async function main() {
  var s = new H.Suite('app-patterns');
  var env = await H.start();
  env.args.nocontrol = process.argv.indexOf('--nocontrol') > 0;
  var only = env.args.only;
  var WATCHED_END = 'if (watched && !(seq.phase & 1)) {';
  var cases = [
    ['stand', 'STAND', stand, [
      { name: OLD_APP.name, route: OLD_APP.route, checks: ['end', 'drain', 'count'] },
      { name: 'a fault: a rest\'s watched end taken as a work\'s (no gap, no turn)', route: fault([[WATCHED_END, 'if (watched) {']]), checks: ['turn'] }]],
    ['pour', 'POUR', pourCase, [OLD_APP]],
    ['fliprest', 'FLIPREST', flipRest, [
      { name: OLD_APP.name, route: OLD_APP.route, checks: ['r', 'roll', 'rp', 'last'] },
      { name: 'a fault: swapEnds swaps the time in a rest too', route: fault([['if (!resting()) T.rem = there;', 'T.rem = there;']]), checks: ['back'] }]],
    ['fliprest', 'FLIPREST', tiltRest, [{ name: OLD_APP.name, route: OLD_APP.route, checks: ['tilt'] }]],
    ['side', 'SIDE', side, [
      { name: 'a fault: on its side the clock stands in a rest too', route: fault([['(!resting() && grav.on && sim.gy < 0.7)', '(grav.on && sim.gy < 0.7)']]), checks: ['rest'] },
      { name: 'a fault: on its side the clock never stands', route: fault([['(!resting() && grav.on && sim.gy < 0.7)', '(false && grav.on && sim.gy < 0.7)']]), checks: ['work'] }]],
    ['long', 'LONG', longCase, [{ name: OLD_APP.name, route: OLD_APP.route, checks: ['label', 'state', 'end'] }]],
    ['customh', 'CUSTOM-H', customH, [{ name: OLD_APP.name, route: OLD_APP.route, checks: ['height', 'row', 'set'] }]],
    ['away', 'AWAY', away, [
      { name: OLD_APP.name, route: OLD_APP.route, checks: ['work', 'both'] },
      { name: 'a fault: a work landed in unseen gets its sand below', route: fault([['turnedUnseen(at[2], isRest(at[0]));', 'turnedUnseen(at[2], true);']]), checks: ['rest'] }]],
    ['legacy', 'LEGACY', legacy, [
      { name: OLD_APP.name, route: OLD_APP.route, checks: ['a', 'b', 'c', 'd', 'f', 'e'] },
      { name: 'a fault: the rule for a work\'s end read for a rest\'s end too', route: fault([['if (seq.rest && !(ph & 1) && ph < 2 * seq.rounds - 1 && rem <= 0', 'if (seq.rest && ph < 2 * seq.rounds - 1 && rem <= 0']]), checks: ['g', 'h'] }]],
    ['toasts', 'TOASTS', toasts, [OLD_APP]],
    ['rm', 'RM', rm, [OLD_APP]],
    ['soft', 'SOFT', softApp, [{ name: 'a fault: the frame never says the glass stands for a rest', route: fault([['AU.rest = restSounding();', 'AU.rest = false;']]), checks: ['rest'] }]],
    ['hidden', 'HIDDEN', hiddenRest, [
      { name: 'a fault: nothing set for a hidden page', route: fault([['audio.setRest(restSounding(), nextRestChangeS());', '']]), checks: ['ahead', 'quiet'] },
      { name: 'a fault: paused, the rest no longer sounds', route: fault([["if (!seq.rest || !(T.state === 'running' || T.state === 'paused')) return false;", "if (!seq.rest || T.state !== 'running') return false;"]]), checks: ['held'] }]],
    ['birds', 'BIRDS', birdsApp, [
      { name: 'a fault: the birds made at the launch', route: fault([['audio.setRestSound(settings.restSound);              //', 'audio.setRestSound(settings.restSound); audio.prepareRest(true); //']]), checks: ['boot'] },
      { name: 'a fault: nothing made at a Start', route: fault([['if (seq.rest) audio.prepareRest(true);              //', '//']]), checks: ['start'] },
      { name: OLD_APP.name, route: OLD_APP.route, checks: ['row'] }]]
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
  await env.close();
  s.done();
})();
