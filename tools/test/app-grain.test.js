/*
 * The sand's grain: one, the classic, since 1.28.0. Until then Tune offered finer sand (Fine, twice the grains,
 * and Finest, four times), and people have it saved, a running glass among it. What reads the setting is still in
 * app.js (fine, fine2, Sim.setPace), and is held here on a copy of the settings store that takes 1 and 2, as
 * 1.27.0's did.
 *
 *   MIGRATE a save with Fine, and one with Finest, opens with the classic sand (scale 1.08, pace 1), saved 0, and
 *           Tune has no choice of grain (a save with Soft: app-tune LIGHT)
 *   SESSION a glass kept running in Finest (scale 2.16) goes on in the classic sand: its time within 0.3 s, its
 *           share of sand above the neck and what it holds; one kept cracked comes back whole, its time kept
 *   SAME    on that copy of the store, Finest is four times the grains at twice the scale and pace, keeps the
 *           clock (as much of its sand above the neck as there is time left), runs out with it, Sand adds time
 *           as fast as on the classic glass, and Tune says how many grains it simulates
 *
 * Controls: the copy of the store itself (MIGRATE and SESSION must fail on it), and copies of app.js with one
 * thing undone: a pour not scaled to the grain, a finer sand whose pace is never set, and a clock that keeps too much
 * of it above the neck.
 *
 *   node tools/test/app-grain.test.js [--root <dir>] [--port <n>]
 */
'use strict';
var fs = require('fs'), path = require('path');
var H = require('./stubs/harness.js');
var tune = require('./lib/tune.js');
var sleep = H.sleep;
var KEY = 'hourglass.settings.v1', SKEY = 'hourglass.session.v1';

/** A route that hands the page a file of the tree with one text in it changed (`from` must be there once). */
function changed(env, file, from, to) {
  var src = fs.readFileSync(path.join(env.root, file), 'utf8'), at = src.indexOf(from), origin = env.url.replace(/\/$/, '');
  if (src.split(from).length !== 2) throw new Error('app-grain: not once in ' + file + ': ' + from);
  var out = src.slice(0, at) + to + src.slice(at + from.length);
  return { url: function (u) { return u.origin === origin && u.pathname === '/' + file; },
           handler: function (route) { route.fulfill({ status: 200, contentType: 'text/javascript; charset=utf-8', body: out }); } };
}
/** The settings store as it was to 1.27.0 in this one thing: a saved 1 and 2 are kept. */
function takesGrain(env) {
  return changed(env, 'app/settings.js', "a save with them comes up 0)\n      valid: function () { return false; } }", "a save with them is kept)\n      valid: function (v) { return v === 1 || v === 2; } }");
}
function open(env, saved, routes, session) {
  var raw = {};
  raw[KEY] = Object.assign({ v: 3, realSand: false }, saved);
  if (session) raw[SKEY] = session;
  return env.open({ rawStorage: raw, routes: routes || [] });
}
async function center(t, sel) {
  return t.eval(function (q) { var r = document.querySelector(q).getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; }, sel);
}
function snap(t) {
  return t.eval(function (keys) {
    var W = window.Hourglass, s = W.sim, st = JSON.parse(localStorage.getItem(keys[0]) || '{}');
    return { q: s.geo.q, pace: window.HourglassPhysics.Sim.pace(), total: s.total, top: s.nTop, state: W.timer.state, rem: W.timer.rem, at: Date.now(),
             dur: W.timer.durationMs, saved: st.grain, choices: document.querySelectorAll('#grains, #grain-row, [data-grain]').length, cracks: s.cracks.length,
             main: document.getElementById('t-main').textContent, session: JSON.parse(localStorage.getItem(keys[1]) || 'null') };
  }, [KEY, SKEY]);
}
/** What the page keeps as it goes away: its session, as text. */
async function keptSession(t) {
  await t.eval(function () { window.dispatchEvent(new Event('pagehide')); });
  return t.eval(function (k) { return JSON.parse(localStorage.getItem(k) || 'null'); }, SKEY);
}
/** Hold Sand for a second on an idle glass and say how much time it added (ms). */
async function pourSecond(t) {
  var r0 = await t.eval(function () { return window.Hourglass.timer.rem; });
  var c = await center(t, '#btn-sand');
  await t.touch.down(c.x, c.y);
  await sleep(1000);
  await t.touch.up();
  await sleep(1500);
  return (await t.eval(function () { return window.Hourglass.timer.rem; })) - r0;
}
function secs(ms) { return (ms / 1000).toFixed(2) + ' s'; }

/* ---- MIGRATE ---------------------------------------------------------------------------- */
async function migrate(env, grain, routes, ms) {
  var t = await open(env, { grain: grain, durationMs: ms || 60000 }, routes);
  try { await sleep(900); var a = await snap(t); a.errors = t.errors.slice(); return a; } finally { await t.close(); }
}
function classic(a) { return a.q === 1.08 && a.pace === 1 && a.saved === 0 && a.choices === 0 && a.errors.length === 0; }
function sandSaid(a) { return 'scale ' + a.q + ', pace ' + a.pace + ', ' + a.total + ' grains, saved ' + a.saved + ', ' + a.choices + ' elements of the old row'; }

/* ---- SESSION ---------------------------------------------------------------------------- */
/** A kept session opened over a save with Finest: what the glass is a moment later, and what it was kept as. */
async function resume(env, session, routes) {
  var t = await open(env, { grain: 2, durationMs: 60000 }, routes, session);
  try { await sleep(900); var a = await snap(t); a.errors = t.errors.slice(); a.kept = session; return a; } finally { await t.close(); }
}
/** Whether it goes on in the classic sand with its time, its share above the neck and what it holds. */
function goesOn(a, full) {
  var k = a.kept, due = k.state === 'running' ? k.rem - (a.at - k.at) : k.rem, share = a.top / a.total, dueShare = k.state === 'running' ? a.rem / k.rem * k.top / k.total : k.top / k.total;
  return { ok: k.scale === 2.16 && a.q === 1.08 && a.state === k.state && Math.abs(a.rem - due) < 300 && Math.abs(share - dueShare) < 0.03 && Math.abs(a.total / full - 1) < 0.02 && a.errors.length === 0,
           detail: 'kept at scale ' + k.scale + ', ' + k.state + ' with ' + secs(k.rem) + ' and ' + k.total + ' grains; now scale ' + a.q + ', ' + a.state + ' with ' + secs(a.rem) + ' for ' + secs(due) + ', ' +
                   (share * 100).toFixed(1) + ' % above the neck for ' + (dueShare * 100).toFixed(1) + ' %, ' + a.total + ' grains for ' + full + ' ' + a.errors.join(' | ') };
}

/* ---- SAME ------------------------------------------------------------------------------- */
async function same(env, grain, routes) {
  var t = await open(env, { grain: grain, durationMs: 30000 }, routes), m = {};
  try {
    await sleep(1400);
    m.poured = await pourSecond(t);
    await t.page.tap('#btn-reset');
    await sleep(2600);
    m.full = await snap(t);
    if (grain) {
      var g = await t.glass();
      await t.touch.tap(g.cx, g.cy, 60);
      await sleep(6000);
      m.mid = await snap(t);
      await t.page.waitForFunction(function () { return window.Hourglass.timer.state === 'done'; }, null, { timeout: 60000 });
      await sleep(600);
      m.end = await snap(t);
      await tune.show(t, '#grain-count');
      m.shown = await t.eval(function () { return document.getElementById('grain-count').textContent; });
      await H.invariants({ check: function (what, ok, detail) { (m.inv = m.inv || []).push([what, ok, detail]); } }, t, 'GRAIN');
    }
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
function sameOk(m, base) {
  var mid = m.mid, e = m.end, sh = mid.top / mid.total, due = mid.rem / mid.dur;
  return {
    clock: { ok: mid.state === 'running' && Math.abs(sh - due) < 0.05 && e.main === '00:00' && e.top === 0 && e.total === m.full.total,
             detail: (sh * 100).toFixed(1) + ' % of the sand above the neck with ' + (due * 100).toFixed(1) + ' % of the time left; at the end ' + e.main + ', ' + e.top + ' above the neck' },
    pour: { ok: base.poured > 1500 && m.poured > 0.7 * base.poured && m.poured < 1.4 * base.poured, detail: 'classic +' + secs(base.poured) + ', finest +' + secs(m.poured) }
  };
}

async function run(s, env) {
  var takes = takesGrain(env), i, a;
  for (i = 1; i <= 2; i++) {
    a = await migrate(env, i);
    s.check('MIGRATE: a save with the grain ' + i + (i === 1 ? ' (Fine)' : ' (Finest)') + ' opens with the classic sand, scale 1.08 and pace 1, is saved 0, and the page has no choice of grain', classic(a), sandSaid(a) + ' ' + a.errors.join(' | '));
    a = await migrate(env, i, [takes]);
    s.check('CONTROL MIGRATE: a copy whose store still takes ' + i + ' opens with the finer sand', !classic(a) && a.saved === i && Math.abs(a.q - 1.08 * Math.sqrt(2 * i)) < 1e-9 && Math.abs(a.pace - Math.sqrt(2 * i)) < 1e-9, sandSaid(a));
  }

  // a glass of 1.27.0 in Finest, kept as the page goes away: running, and then paused with a crack in it
  var t = await open(env, { grain: 2, durationMs: 60000 }, [takes]), kept, cracked, full;
  try {
    await sleep(900);
    var g = await t.glass();
    await t.touch.tap(g.cx, g.cy, 60);
    await sleep(6000);
    kept = await keptSession(t);
    await t.touch.tap(g.cx, g.cy, 60);
    await sleep(600);
    await t.eval(function () { window.Hourglass.debug.forceCrack(20, 40, 2); });
    await sleep(400);
    cracked = await keptSession(t);
  } finally { await t.close(); }
  t = await open(env, { durationMs: 60000 });
  try { await sleep(700); full = (await snap(t)).total; } finally { await t.close(); }
  var r = goesOn(await resume(env, kept), full);
  s.check('SESSION: a glass kept running in Finest goes on in the classic sand: its time within 0.3 s, its share of sand above the neck, and what a classic glass of its time holds', r.ok, r.detail);
  r = goesOn(await resume(env, kept, [takes]), full);
  s.check('CONTROL SESSION: with a store that still takes 2 it goes on in Finest', !r.ok && /now scale 2\.16, running/.test(r.detail), r.detail);
  a = await resume(env, cracked);
  r = goesOn(a, full);
  s.check('SESSION: one kept paused with a crack in it comes back whole, its time kept', !!cracked.damage && r.ok && a.cracks === 0, (cracked.damage ? 'kept with a crack' : 'KEPT WITHOUT A CRACK') + ', ' + a.cracks + ' cracks; ' + r.detail);
  // (without its "delete s.damage" the glass comes back whole all the same: the Sim refuses a crack of a glass of another width. So the control is the store)
  a = await resume(env, cracked, [takes]);
  s.check('CONTROL SESSION: with a store that still takes 2 the crack is still there, in the finer sand', a.cracks === 1 && a.q === 2.16 && a.errors.length === 0, a.cracks + ' crack, scale ' + a.q);

  var base = await same(env, 0), m = await same(env, 2, [takes]), v = sameOk(m, base);
  var finest = function (f) { return Math.abs(f.q - 2.16) < 1e-9 && f.pace === 2 && f.total > 3.9 * base.full.total && f.total < 4.1 * base.full.total; };
  s.check('SAME: with a store that takes 2, Finest is four times the grains at twice the scale and pace', finest(m.full),
          'scale ' + m.full.q + ', pace ' + m.full.pace + ', ' + base.full.total + ' and ' + m.full.total + ' grains');
  s.check('SAME: ... as much of it is above the neck as there is time left, and it runs out with the clock: 00:00, no grain left above', v.clock.ok, v.clock.detail);
  s.check('SAME: ... a second of Sand adds as much time as on the classic glass', v.pour.ok, v.pour.detail);
  s.check('SAME: ... and Tune says how many grains it simulates', +m.shown.replace(/\D/g, '') === m.end.total, m.shown + ' shown, ' + m.end.total + ' in the glass');
  m.inv.forEach(function (c) { s.check(c[0], c[1], c[2]); });
  v = sameOk(await same(env, 2, [takes, changed(env, 'app.js', 'var POUR_RATE = 620 * fine2;', 'var POUR_RATE = 620;')]), base);
  s.check('CONTROL SAME: a copy that pours as many of the finer grains as of the classic ones adds too little time', !v.pour.ok && v.clock.ok, v.pour.detail);
  v = await migrate(env, 2, [takes, changed(env, 'app.js', '  if (fine > 1) P.Sim.setPace(fine);\n', '')], 30000);
  s.check('CONTROL SAME: a copy that never sets the finer sand\'s pace is found out', !finest(v) && finest(Object.assign({}, v, { pace: 2 })) && v.pace === 1, 'scale ' + v.q + ', pace ' + v.pace);
  v = sameOk(await same(env, 2, [takes, changed(env, 'app.js', 'var ideal = topAt(T.rem);', 'var ideal = topAt(Math.min(T.durationMs, T.rem * 1.25));')]), base);
  s.check('CONTROL SAME: a copy that keeps too much of the finer sand above the neck for the time left is found out', !v.clock.ok && v.pour.ok, v.clock.detail);
}

async function main() {
  var s = new H.Suite('app-grain');
  var env = await H.start();
  try {
    await run(s, env);
  } catch (e) {
    s.check('no exception', false, e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : String(e));
  } finally {
    await env.close();
  }
  s.done();
}

module.exports = { run: run };
if (require.main === module) main();
