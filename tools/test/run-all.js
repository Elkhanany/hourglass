#!/usr/bin/env node
/*
 * Run every suite in tools/test, one after another, each on its own port,
 * and print a one-line summary per suite. The app itself needs nothing; the
 * tests need Node 22 and Playwright with Chromium (npm install, then
 * npx playwright install chromium).
 *
 *   node tools/test/run-all.js [filter] [--port <n>]
 *                                             filter: e.g. "sim-" runs the physics only;
 *                                             "lab-" runs the lab pages' suites,
 *                                             lab-sand's browser run included;
 *                                             "realsand-" the sand engine's (Node,
 *                                             seconds: realsand-valve, -fill, -felt, -adapter,
 *                                             -shell); "app-realsand" the Real sand
 *                                             switch in the app on a mock graphics chip
 *                                             (about 25 minutes: its loss cases wait the 30 s between a loss and a new device); "realsand-gpu" the app's
 *                                             Real sand on WebGPU in software (about an
 *                                             hour with the nine shapes, run only when
 *                                             named; see docs/testing.md)
 *                                             --port: every suite on that one port (they
 *                                             run one at a time); else each on its own,
 *                                             from 8811 up
 */
'use strict';
var fs = require('fs'), path = require('path'), cp = require('child_process');
var argv = process.argv.slice(2), filter = '', fixedPort = 0;
for (var ai = 0; ai < argv.length; ai++) {
  if (argv[ai] === '--port') fixedPort = +argv[++ai];
  else filter = argv[ai];
}
var port = 8810, failed = [], t0 = Date.now();
// lab-sand tests the separate lab page in a browser with WebGPU in software: it
// runs about an hour and a half and records open problems as failing checks,
// so it runs only when the filter names it ("lab"). The lab's Node suites
// (lab-pace, lab-timer: seconds) run with the rest. realsand-gpu runs the app's
// Real sand on WebGPU in software (about an hour with the nine shapes, every
// core busy; see docs/testing.md): it too
// runs only when named ("gpu").
var files = fs.readdirSync(__dirname).filter(function (f) {
  return /\.test\.js$/.test(f) && f.indexOf(filter) >= 0 &&
    (f !== 'lab-sand.test.js' || filter.indexOf('lab') >= 0) &&
    (f !== 'light-page-smoke.test.js' || filter.indexOf('light') >= 0) &&
    (f !== 'light-sand3d-fps.test.js' || filter.indexOf('light') >= 0) &&
    (f !== 'realsand-gpu.test.js' || filter.indexOf('gpu') >= 0) && (f !== 'light-gpu.test.js' || filter.indexOf('light-gpu') >= 0);
}).sort();
// a filter that matches no suite (a mistyped one, or a renamed file) is a failure, not a green run of nothing
if (!files.length) { console.log('no suite matches "' + filter + '"'); process.exit(1); }
files.forEach(function (f) {
  var t = Date.now();
  port = fixedPort || port + 1;
  var r = cp.spawnSync(process.execPath, [path.join(__dirname, f)], {
    env: Object.assign({}, process.env, { PORT: String(port) }), encoding: 'utf8', maxBuffer: 64 << 20
  });
  var lines = ((r.stdout || '') + (r.stderr || '')).trim().split('\n'), ok = r.status === 0;
  if (!ok) failed.push(f);
  console.log((ok ? 'ok    ' : 'FAIL  ') + f.replace('.test.js', '').padEnd(20) +
    String(Math.round((Date.now() - t) / 1000)).padStart(4) + ' s   ' + lines[lines.length - 1].slice(0, 100));
  if (!ok) lines.filter(function (l) { return /FAIL/.test(l); }).slice(0, 5).forEach(function (l) { console.log('        ' + l.slice(0, 160)); });
});
console.log('\n' + (files.length - failed.length) + ' of ' + files.length + ' suites passed in ' +
  Math.round((Date.now() - t0) / 1000) + ' s' + (failed.length ? '; failed: ' + failed.join(', ') : ''));
process.exit(failed.length ? 1 : 0);
