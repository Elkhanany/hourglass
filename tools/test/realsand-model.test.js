#!/usr/bin/env node
/*
 * Real sand's rheology on the model of its solver (tools/test/lib/realsand-model.js), in Node:
 * what realsand-rheology asks of the engine on a graphics chip, asked here of the same
 * arithmetic in plain JavaScript, in a minute and a half and with every other suite. The
 * scenarios and the measures are that suite's (lib/rheology.js), and so is the bed: a half-run
 * 1-minute glass (4,752 points), half of it poured through the throttled neck, settled.
 *
 *  - the heap under the stream stands at repose, and the bed comes to rest;
 *  - left alone it lies still: no frame with 1 % of a bulb's points moving, none faster than 2 %
 *    of a free fall over the glass (it may fall asleep), no point across the shut neck;
 *  - leaned 10 degrees the heap's steepened flank lets go in the first frames, at its surface,
 *    over a bed that stays put; it is at rest within 2 s with nothing left over 37.5 degrees, and
 *    then stays;
 *  - the control, the sand as it was (solver.mjs SAND_BEFORE) in the same bed: it stands.
 *
 * It is the model that is checked here, not the shaders: realsand-rheology holds the model to
 * the engine (one substep from the same bed), and runs only when named.
 *
 *   node tools/test/realsand-model.test.js [--all] [--before] [--material <json>] [--gravity <x>]
 *
 *   --all       every scenario of lib/rheology.js, measured and printed (about 5 minutes)
 *   --before, --material, --gravity   another sand, as realsand-rheology's: nothing is checked
 */
'use strict';
var path = require('path');
var url = require('url');
var R = require('./lib/rheology.js');
var M = require('./lib/realsand-model.js');
var ROOT = require('./lib/paths.js').ROOT;

function arg(name, def) {
  var i = process.argv.indexOf(name);
  return i > 0 && i + 1 < process.argv.length ? process.argv[i + 1] : def;
}
function flag(name) { return process.argv.indexOf(name) > 0; }
var ALL = flag('--all'), BEFORE = flag('--before'), MATERIAL = arg('--material', ''), GRAVITY = parseFloat(arg('--gravity', '0')) || 0;
var TRIAL = !!(BEFORE || MATERIAL || GRAVITY);

var failures = 0, count = 0, t0 = Date.now();
function log(s) { console.log(s); }
function check(cond, what) {
  count++;
  if (cond) log('ok    ' + what);
  else { failures++; log('FAIL  ' + what); }
  return cond;
}
var f1 = R.f1, f2 = R.f2, pc = R.pc;

async function main() {
  var SOL = await import(url.pathToFileURL(path.join(ROOT, 'realsand', 'solver.mjs')).href);
  var mat = Object.assign({}, BEFORE ? SOL.SAND_BEFORE : {}, MATERIAL ? JSON.parse(MATERIAL) : {});
  var o = { material: mat };
  // (more gravity with the substep rate raised by its square root: the bed's softness kept)
  if (GRAVITY) { o.gravity = GRAVITY; o.hz = Math.round(480 * Math.sqrt(GRAVITY)); }
  var engine = await M.engine(o);
  var built = await M.build(engine), heap = built.heap;
  log('the bed: ' + engine.snap.n + ' points, half poured in ' + f1(built.pour) + ' s, ' + (built.quiet ? 'at rest ' : 'NOT at rest ') + f1(built.settle) + ' s after the neck shut; the heap\'s flanks ' +
    f1(heap.left) + ' and ' + f1(heap.right) + ' degrees (its steepest ' + R.WINDOW + ' cells ' + f1(heap.steepest) + '); above the neck ' + f1(built.crater.left) + ' and ' + f1(built.crater.right) + (TRIAL ? '; a trial: ' + JSON.stringify(o) : ''));
  var all = R.scenarios(), want = ALL ? all.map(function (s) { return s.id; }) : ['rest', 'lean10'], results = {};
  for (var i = 0; i < want.length; i++) results[want[i]] = await R.run(engine, all.filter(function (s) { return s.id === want[i]; })[0], { log: log });

  if (!TRIAL) {
    check(built.quiet, 'the half-run bed comes to rest once its neck is shut (within ' + f1(built.settle) + ' s)');
    check(heap.left >= 25 && heap.left <= 34 && heap.right >= 25 && heap.right <= 34 && heap.steepest <= 39,
      'the heap under the stream stands at repose: its flanks at 25 to 34 degrees, no ' + R.WINDOW + ' cells of it over 39 (' + f1(heap.left) + ' and ' + f1(heap.right) + ', steepest ' + f1(heap.steepest) + ')');
    var crossed = Object.keys(results).filter(function (k) { return results[k].above0 !== results[k].above1; });
    check(crossed.length === 0, 'no point crosses the shut neck (' + built.above + ' above throughout)' + (crossed.length ? ': ' + crossed.join(', ') : ''));
    var r = results.rest;
    check(r.bulbs[0].held && r.bulbs[1].held && r.bulbs[0].moved < 0.01 && r.bulbs[1].moved < 0.01,
      'left alone, the bed lies still: in no frame do 1 % of a bulb\'s points move (fastest hundredth ' + f2(r.bulbs[0].peakP99 * r.vRef) + ' and ' + f2(r.bulbs[1].peakP99 * r.vRef) + ' cells/s)');
    check(r.movingTally <= 3, 'and it may fall asleep: ' + r.movingTally + ' points faster than 2 % of a free fall over the glass (modes.mjs asks for 3 at most)');
    var lo = results.lean10.bulbs[1];
    check(lo.first !== null && lo.first <= 0.05, 'leaned 10 degrees, the heap\'s steepened flank lets go at once (the first frame with 1 % of it moving: ' + (lo.first === null ? 'none' : f2(60 * lo.first) + ' frames of 1/60 s') + ')');
    check(lo.rest !== null && lo.rest <= 2, 'and is at rest within 2 s (' + (lo.rest === null ? 'not within 4' : f2(lo.rest)) + ' s)');
    check(lo.steepest <= 37.5, 'no ' + R.WINDOW + ' cells of the heap are left standing over 37.5 degrees (' + f1(lo.steepest) + '; the lean had made its steepest ' + f1(heap.steepest + 10) + ')');
    check(lo.movedTop >= 0.25 && lo.movedLower <= 0.05, 'it fails at its surface, over a bed that stays put: ' + pc(lo.movedTop) + ' of the top quarter of its depth moved a cell or more (25 % and over), ' + pc(lo.movedLower) + ' of its lower half (5 % at most)');
    check(lo.creep.com <= 0.15 && lo.creep.mean <= 0.3, 'and once at rest it stays: over the next 3 s its centre moves ' + f2(lo.creep.com) + ' cells (0.15 at most) and its surface ' + f2(lo.creep.mean) + ' on average (0.3 at most)');
    // the control: the sand as it was, in the same bed, leaned the same 10 degrees
    var before = await M.engine({ material: SOL.SAND_BEFORE });
    before.snap = engine.snap;
    log('control: the same bed leaned 10 degrees, the sand as it was before');
    var c = (await R.run(before, all.filter(function (s) { return s.id === 'lean10'; })[0], { log: log, max: 3, after: 0 })).bulbs[1];
    check(c.steepest > 37.5 || !(c.movedTop >= 0.25), 'control: the sand as it was fails those checks (it stands at ' + f1(c.steepest) + ' degrees, ' + pc(c.movedTop) + ' of its top quarter moved)');
  }
  log('realsand-model: ' + (failures ? failures + ' of ' + count + ' checks FAILED' : 'all ' + count + ' checks passed') + (TRIAL ? ' (a trial: nothing of the sand checked)' : '') + ' (' + ((Date.now() - t0) / 1000).toFixed(1) + ' s)');
  process.exit(failures ? 1 : 0);
}
main().catch(function (e) { console.error(e); process.exit(1); });
