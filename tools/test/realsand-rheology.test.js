#!/usr/bin/env node
/*
 * Real sand's rheology: how the GPU sand answers a field (tools/test/lib/rheology.js has the
 * scenarios and the measures). The engine itself, driven through the sand lab's page
 * (lab/sand/, window.__lab) on Chromium's WebGPU in software (SwiftShader): slow, so everything
 * is in simulated time, on the 1-minute amount of the coarse grid (4,752 points), and the suite
 * runs only when named (run-all.js realsand-rheology).
 *
 * The bed every scenario starts from is a half-run glass: the 1-minute amount settled on the shut
 * neck, half of it let through in a thin stream (the neck's throttle, as the app's valve runs a
 * glass: the lab's open neck pours seven times as much, and a heap under such a stream is another
 * heap), the neck shut again as the app's valve shuts a paused glass, and the sand left to come to
 * rest: a crater above, a heap below.
 *
 * Checked, for the sand as it is (the default scenarios: rest, lean10, lean30, tilt; about 20
 * minutes): the heap under the stream stands at repose; left alone the bed lies still and may
 * fall asleep; leaned 10 degrees the heap's steepened flank lets go in the first frames, at its
 * surface, over a bed that stays put, is at rest within 2 s with nothing left over 37.5 degrees,
 * and then stays; leaned 30 degrees both beds end at repose to gravity, not levelled; tilted
 * slowly the heap lets go before 15 degrees, never stands steep, and lies at repose at the end;
 * no point crosses the shut neck. The control is the sand as it was (solver.mjs SAND_BEFORE) in
 * the same bed: leaned 10 degrees it stands. And the model of the solver that realsand-model runs
 * in Node (lib/realsand-model.js) is held to the engine: one substep from the bed on the chip and
 * in the model, the points and the sand's stored volume compared.
 *
 *   node tools/test/realsand-rheology.test.js [--port <n>] [--only lean30,tilt] [--all]
 *        [--before] [--json <file>] [--state <file>] [--hz <n>] [--amount <points>]
 *        [--material <json>] [--gravity <x>] [--max <s>] [--after <s>] [--pour <cells/s>]
 *
 *   --all       every scenario (rest; leans of 10, 20, 30, 45, 60 and 90 degrees; the slow tilt;
 *               the flip; the push), about 35 minutes; without it the four the checks need
 *   --only      those scenarios (lib/rheology.js scenarios())
 *   --before    the sand as it was before (solver.mjs SAND_BEFORE): the measures are printed and
 *               nothing is checked
 *   --json      the measures written to a file
 *   --state     the settled bed kept in a file, and read from it when it is there (a bed is the
 *               material's and the gravity's own: the file's name should say which)
 *   --hz        the substep rate held there (auto Hz off)
 *   --material  an override of the material's parameters, --gravity the sand's gravity over the
 *               classic sand's (the substep rate raised by its square root): for trying a sand
 *               (nothing is checked)
 *   --max       the longest wait for rest (4 s), --after how long a bed at rest is watched (3 s),
 *   --pour      the throttle the bed is poured through (18 cells/s), --amount the bed's points
 */
'use strict';
var path = require('path');
var fs = require('fs');
var url = require('url');
var srv = require('./lib/static-server.js');
var playwright = require('playwright');
var R = require('./lib/rheology.js');
var MODEL = require('./lib/realsand-model.js');

function arg(name, def) {
  var i = process.argv.indexOf(name);
  return i > 0 && i + 1 < process.argv.length ? process.argv[i + 1] : def;
}
function flag(name) { return process.argv.indexOf(name) > 0; }
var PORT = parseInt(arg('--port', process.env.PORT || '8996'), 10);
var ONLY = (arg('--only', '') || '').split(',').filter(Boolean);
var ALL = flag('--all'), BEFORE = flag('--before');
var JSON_OUT = arg('--json', ''), STATE = arg('--state', '');
var HZ = parseInt(arg('--hz', '0'), 10) || 0;
var AMOUNT = parseInt(arg('--amount', '0'), 10) || 0;
var MATERIAL = arg('--material', ''), GRAVITY = parseFloat(arg('--gravity', '0')) || 0;
var MAX = parseFloat(arg('--max', '0')) || 0, AFTER = arg('--after', '');
// the stream the bed is poured by: the neck's throttle, cells/s (18: half the 1-minute amount in about 6 s; the app's
// own stream for that glass is a fifth of it, and the heap it leaves stands the same: measured on a model of the
// solver, 29.3 degrees at 18 and 30.2 at 6)
var POUR = parseFloat(arg('--pour', '18')) || 18;
// the bed is at rest once under 0.5 % of each bulb's points have moved for this long (s)
var SETTLED = 1.5, WINDOW = R.WINDOW;
var ROOT = require('./lib/paths.js').ROOT;
var URL0 = 'http://127.0.0.1:' + PORT + '/lab/sand/?offscreen=1&res=S&amount=minute';
var TRIAL = !!(MATERIAL || GRAVITY || BEFORE);

var failures = 0, count = 0, t0 = Date.now();
function log(s) { console.log(s); }
function check(cond, what) {
  count++;
  if (cond) log('  ok    ' + what);
  else { failures++; log('  FAIL  ' + what); }
  return cond;
}

async function main() {
  var G = await import(url.pathToFileURL(path.join(ROOT, 'realsand', 'glass.mjs')).href);
  var server = srv.start(PORT, ROOT);
  var browser = await playwright.chromium.launch({ channel: 'chromium', args: ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader'] });
  var errors = [];
  var page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  page.on('pageerror', function (e) { errors.push(e.message); });
  page.on('console', function (m) { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errors.push(m.text()); });
  var L = function (fn, a) { return page.evaluate(fn, a); };

  await page.goto(URL0);
  var info = await L(function () { return window.__lab.ready; });
  await L(function () { window.__lab.manual(true); });
  var set = {};
  if (BEFORE) set.sand = 'before';
  if (MATERIAL) set.override = JSON.parse(MATERIAL);
  // (more gravity with the substep rate and the cap raised by its square root, as the lab's button gives it: the bed's softness kept)
  if (GRAVITY) { set.gScale = GRAVITY; set.hz = Math.round(480 * Math.sqrt(GRAVITY)); set.cap = Math.round(24 * Math.sqrt(GRAVITY)); }
  if (HZ) { set.hz = HZ; set.auto = false; }
  await L(function (s) { return window.__lab.settings(s); }, set);
  info = await L(function () { return window.__lab.info(); });
  var cost = await L(function () { return window.__lab.cost(); });
  var glass = G.buildGlass({ s: info.glass.s, neckMin: info.settings.neckMin });
  log('adapter: ' + JSON.stringify(info.adapter) + '; glass ' + info.glass.W + 'x' + info.glass.H + '; gravity ' + R.f1(info.g) + ' cells/s^2' +
    '; ' + cost.perSubstep + ' dispatches a substep at ' + cost.iterations + ' iterations, ' + (HZ ? HZ + ' Hz held' : cost.base + ' Hz and auto Hz') +
    (TRIAL ? '; a trial: ' + JSON.stringify(set) : ''));

  var engine = {
    info: { G: info.g, HBc: info.glass.HBc, glass: glass, sampleField: G.sampleField },
    snap: null,
    restore: function () { return L(function (s) { return window.__lab.restore(s); }, engine.snap); },
    input: function (o) { return L(function (o) { window.__lab.setInput(o); }, o); },
    flip: function () { return L(function () { window.__lab.flip(); }); },
    advance: function (s) { return L(function (s) { return window.__lab.advance(s).then(function () { return null; }); }, s); },
    sample: function () { return L(function () { return window.__lab.sample(); }); }
  };

  /* ---- the bed: a half-run glass, settled ---- */
  var built = null;
  if (STATE && fs.existsSync(STATE)) {
    engine.snap = JSON.parse(fs.readFileSync(STATE, 'utf8'));
    log('the bed: read from ' + STATE + ' (' + engine.snap.n + ' points)');
  } else {
    var tb = Date.now();
    var up = { mode: 'manual', gravity: [0, 1], rate: 'crowd' };
    await L(function (o) { return window.__lab.reset(o); }, AMOUNT ? { fill: 'top', points: AMOUNT, gate: 1e9 } : { fill: 'top', amount: 'minute', gate: 1e9 });
    await engine.input(Object.assign({ gate: true }, up));
    await engine.advance(0.5);
    var s = R.decode(await engine.sample()), n = s.n, half = Math.floor(n / 2), tp = 0;
    // (the lab's gate is a floor of its own across the neck: off from here, or with the valve's membrane it holds grains on the line)
    await engine.input(Object.assign({ neck: { vcap: POUR }, gate: false }, up));
    while (tp < 60) {
      await engine.advance(0.1); tp += 0.1;
      s = await engine.sample();
      if (s.below >= half) break;
    }
    await engine.input(Object.assign({ neck: 'shut', gate: false }, up));
    var ts = 0, quiet = 0, vSmall = R.V_SMALL * Math.sqrt(info.g * info.glass.HBc), sp = R.decode(await engine.sample());
    while (ts < 8 && quiet < SETTLED) {
      await engine.advance(0.1); ts += 0.1;
      s = R.decode(await engine.sample());
      var ix = R.bulbs(s), mv = Math.max(R.bulbStats(s, sp, s, ix[0], vSmall).moving, R.bulbStats(s, sp, s, ix[1], vSmall).moving);
      sp = s;
      // (at rest, and at the base rate: a bed is as stiff as its substep rate, and settles anew when the rate changes)
      quiet = mv < R.REST_SHARE && s.hz === cost.base ? quiet + 0.1 : 0;
    }
    engine.snap = await L(function () { return window.__lab.snapshot(); });
    built = { pour: tp, settle: ts, quiet: quiet >= SETTLED };
    log('the bed: ' + n + ' points, half poured in ' + R.f2(tp) + ' s, ' + (built.quiet ? 'at rest ' + R.f1(ts - SETTLED) + ' s after the neck shut' : 'NOT at rest ' + R.f1(ts) + ' s after the neck shut') +
      ' (' + Math.round((Date.now() - tb) / 1000) + ' s of this machine\'s time)');
    if (STATE) fs.writeFileSync(STATE, JSON.stringify(engine.snap));
  }
  // the bed as it lies: the heap under the stream and the crater over the neck
  await engine.restore();
  var s00 = R.decode(await engine.sample()), ix0 = R.bulbs(s00);
  var heap = R.flanks(s00, ix0[1], glass, G.sampleField), crater = R.flanks(s00, ix0[0], glass, G.sampleField);
  log('  the heap\'s flanks ' + R.f1(heap.left) + ' and ' + R.f1(heap.right) + ' degrees (its steepest ' + WINDOW + ' cells ' + R.f1(heap.steepest) + '); above the neck ' + R.f1(crater.left) + ' and ' + R.f1(crater.right) + ' (' + R.f1(crater.steepest) + '); ' + ix0[0].length + ' points above');

  /* ---- the model of the solver (lib/realsand-model.js) held to the engine: one substep from this bed ---- */
  var agree = null;
  if (!TRIAL) {
    var up1 = { mode: 'manual', gravity: [0, 1], neck: 'shut', gate: false, rate: 'crowd' };
    await engine.restore(); await engine.input(up1);
    await L(function () { return window.__lab.step(1).then(function () { return null; }); });
    var g1 = R.floats((await L(function () { return window.__lab.snapshot(); })).data), a1 = R.floats(engine.snap.data);
    var me = await MODEL.engine({}); me.snap = engine.snap;
    await me.restore(); await me.input(up1); me.step({ vcap: 0 });
    var m1 = me.model.dump(), n1 = engine.snap.n, far = 0, way = 0, vg = 0, vm = 0;
    var ldet = function (d, o) { return Math.log(Math.abs(d[o + 4] * d[o + 7] - d[o + 5] * d[o + 6])); };
    for (var q = 0; q < n1; q++) {
      var o1 = q * 24;
      far = Math.max(far, Math.hypot(g1[o1] - m1[o1], g1[o1 + 1] - m1[o1 + 1]));
      way = Math.max(way, Math.hypot(g1[o1] - a1[o1], g1[o1 + 1] - a1[o1 + 1]));
      vg += ldet(g1, o1); vm += ldet(m1, o1);
    }
    agree = { far: far, way: way, volume: (vg - vm) / n1 };
  }

  /* ---- the scenarios ---- */
  var all = R.scenarios(), want = ONLY.length ? ONLY : (ALL ? all.map(function (s) { return s.id; }) : ['rest', 'lean10', 'lean30', 'tilt']);
  var unknown = want.filter(function (id) { return !all.some(function (s) { return s.id === id; }); });
  if (unknown.length) throw new Error('no scenario named ' + unknown.join(', ') + ' (there are: ' + all.map(function (s) { return s.id; }).join(', ') + ')');
  var results = {};
  for (var i = 0; i < want.length; i++) {
    var sc = all.filter(function (s) { return s.id === want[i]; })[0], tw = Date.now();
    var o = { log: log };
    if (MAX) o.max = MAX;
    if (AFTER !== '') o.after = parseFloat(AFTER);
    var r = await R.run(engine, sc, o);
    r.wall = (Date.now() - tw) / 1000;
    results[sc.id] = r;
  }
  /* ---- what dry sand does (lib/rheology.js has each measure): checked for the sand as it is ---- */
  var f1 = R.f1, f2 = R.f2, pc = R.pc;
  var unchanged = Object.keys(results).filter(function (k) { return results[k].above0 !== results[k].above1; });
  if (!TRIAL) {
    check(built === null || built.quiet, 'the half-run bed comes to rest once its neck is shut' + (built ? ' (within ' + f1(built.settle) + ' s, ' + SETTLED + ' s of them still)' : ''));
    check(heap.left >= 25 && heap.left <= 34 && heap.right >= 25 && heap.right <= 34 && heap.steepest <= 39,
      'the heap under the stream stands at repose: its flanks at 25 to 34 degrees, no ' + WINDOW + ' cells of it over 39 (' + f1(heap.left) + ' and ' + f1(heap.right) + ', steepest ' + f1(heap.steepest) + ')');
    check(unchanged.length === 0, 'no point crosses the shut neck, leaned, turned or pushed' + (unchanged.length ? ' (' + unchanged.map(function (k) { return k + ': ' + results[k].above0 + ' -> ' + results[k].above1; }).join(', ') + ')' : ' (' + ix0[0].length + ' above throughout)'));
    // (measured: 2.8e-5 cells and 1.3e-7. With rot() as it was, the engine's stored volume fell 3.5 in 10,000 short of
    // the model's in this one substep, the points still within 3 in 10,000 of a cell: how its inexact rotations were found)
    check(agree.far <= 0.001 && Math.abs(agree.volume) <= 2e-5, 'the model of the solver agrees with the engine over one substep from this bed: no point over 0.001 cells apart (' + agree.far.toExponential(1) +
      '; the farthest went ' + agree.way.toExponential(1) + '), the sand\'s stored volume (the mean log of det F) within 2 in 100,000 (' + agree.volume.toExponential(1) + ')');
    var r, lo, tp;
    if ((r = results.rest)) {
      check(r.bulbs[0].held && r.bulbs[1].held && r.bulbs[0].moved < 0.01 && r.bulbs[1].moved < 0.01,
        'left alone, the bed lies still: in no frame do 1 % of a bulb\'s points move (fastest hundredth ' + f2(r.bulbs[0].peakP99 * r.vRef) + ' and ' + f2(r.bulbs[1].peakP99 * r.vRef) + ' cells/s; ' + pc(r.bulbs[1].moved) + ' of the heap over a cell from its place after a second)');
      check(r.movingTally !== null && r.movingTally <= 3, 'and it may fall asleep: ' + r.movingTally + ' points faster than 2 % of a free fall over the glass (modes.mjs asks for 3 at most)');
    }
    if ((r = results.lean10)) {
      lo = r.bulbs[1];
      check(lo.first !== null && lo.first <= 0.05, 'leaned 10 degrees, the heap\'s steepened flank lets go at once (the first frame with 1 % of it moving: ' + (lo.first === null ? 'none' : f2(1000 * lo.first / 16.667) + ' frames of 1/60 s') + ')');
      check(lo.rest !== null && lo.rest <= 2, 'and is at rest within 2 s (' + (lo.rest === null ? 'not within ' + (MAX || 4) : f2(lo.rest)) + ' s, ' + f1(lo.restTr) + ' free-fall times of a bulb)');
      check(lo.steepest <= 37.5, 'no ' + WINDOW + ' cells of the heap are left standing over 37.5 degrees (' + f1(lo.steepest) + '; before the lean ' + f1(heap.steepest) + ', the lean made it ' + f1(heap.steepest + 10) + ')');
      check(lo.movedTop >= 0.25 && lo.movedLower <= 0.05, 'it fails at its surface, over a bed that stays put: ' + pc(lo.movedTop) + ' of the top quarter of its depth moved a cell or more (25 % and over), ' + pc(lo.movedLower) + ' of its lower half (5 % at most)');
      check(lo.creep && lo.creep.com <= 0.15 && lo.creep.mean <= 0.3, 'and once at rest it stays: over the next ' + (AFTER === '' ? 3 : AFTER) + ' s its centre moves ' + f2(lo.creep && lo.creep.com) + ' cells (0.15 at most) and its surface ' + f2(lo.creep && lo.creep.mean) + ' on average (0.3 at most: a grain\'s own jitter in its bin is about 0.1)');
    }
    if ((r = results.lean30)) {
      lo = r.bulbs[1]; tp = r.bulbs[0];
      check(lo.first !== null && lo.first <= 0.05 && tp.first !== null && tp.first <= 0.05, 'leaned 30 degrees, both beds move in the first frames (' + f2(1000 * lo.first / 16.667) + ' and ' + f2(1000 * tp.first / 16.667) + ' frames of 1/60 s)');
      check(lo.rest !== null && lo.rest <= 1.5 && tp.rest !== null && tp.rest <= 1.5, 'and are at rest within 1.5 s (the heap ' + f2(lo.rest) + ' s, the bed above ' + f2(tp.rest) + ' s)');
      check(lo.steepest <= 37 && tp.steepest <= 37, 'their surfaces end at repose to gravity: nothing over 37 degrees (' + f1(lo.steepest) + ' and ' + f1(tp.steepest) + ')');
      check(lo.face >= 21 && (!(tp.face === tp.face) || tp.face >= 21), 'and not levelled like a liquid\'s: where the sand ran, it stopped at 21 degrees or over (' + f1(lo.face) + (tp.face === tp.face ? ' and ' + f1(tp.face) : '') + ')');
      check(lo.creep && lo.creep.com <= 0.15 && tp.creep.com <= 0.15, 'then they stay: their centres move ' + f2(lo.creep && lo.creep.com) + ' and ' + f2(tp.creep && tp.creep.com) + ' cells in the next ' + (AFTER === '' ? 3 : AFTER) + ' s');
    }
    if ((r = results.tilt)) {
      lo = r.bulbs[1];
      check(lo.first !== null && lo.first <= 3, 'tilted slowly, the heap lets go before the glass has leaned 15 degrees (at ' + (lo.first === null ? 'no time' : f1(5 * lo.first) + ' degrees, its flank then at ' + f1((heap.left + heap.right) / 2 + 5 * lo.first)) + ')');
      check(lo.stood <= 50, 'and never stands steep: no ' + WINDOW + ' cells of it over 50 degrees at any time (' + f1(lo.stood) + ')');
      check(lo.steepest <= 39 && lo.face >= 29 && lo.face <= 37, 'at 45 degrees it lies at repose: where it ran it stopped at 29 to 37 degrees, nothing over 39 (' + f1(lo.face) + ', steepest ' + f1(lo.steepest) + ')');
      check(lo.rest !== null && lo.rest <= 1.5, 'at rest within 1.5 s of the tilt\'s end (' + (lo.rest === null ? 'not within ' + (MAX || 4) : f2(lo.rest)) + ' s)');
    }
    // the control: the sand as it was (solver.mjs SAND_BEFORE) in the same bed, leaned the same 10 degrees
    if (results.lean10) {
      await L(function () { return window.__lab.settings({ sand: 'before' }); });
      log('control: the same bed leaned 10 degrees, the sand as it was before');
      var c = await R.run(engine, all.filter(function (s) { return s.id === 'lean10'; })[0], { log: log, max: 3, after: 0 }), cl = c.bulbs[1];
      results.control = c;
      await L(function () { return window.__lab.settings({ sand: 'now' }); });
      check(cl.steepest > 37.5 || !(cl.movedTop >= 0.25), 'control: the sand as it was fails those checks (it stands at ' + f1(cl.steepest) + ' degrees, ' + pc(cl.movedTop) + ' of its top quarter moved)');
    }
  }
  if (JSON_OUT) {
    var slim = {};
    Object.keys(results).forEach(function (k) { slim[k] = Object.assign({}, results[k]); });
    fs.writeFileSync(JSON_OUT, JSON.stringify({ set: set, gravity: info.g, cost: cost, built: built, results: slim }, null, 1));
  }
  check(errors.length === 0, 'no page errors' + (errors.length ? ': ' + errors.slice(0, 3).join(' | ') : ''));
  await browser.close();
  server.close();
  log('\n' + (failures ? failures + ' of ' + count + ' checks FAILED' : 'all ' + count + ' checks passed') + ' (' + want.join(', ') + (TRIAL ? '; a trial, nothing of the sand checked' : '') + '; ' + Math.round((Date.now() - t0) / 1000) + ' s)');
  process.exit(failures ? 1 : 0);
}
main().catch(function (e) { console.error(e); process.exit(1); });
