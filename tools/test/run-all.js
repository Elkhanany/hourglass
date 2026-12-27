#!/usr/bin/env node
/*
 * Run every suite in tools/test, one after another, each on its own port,
 * and print a one-line summary per suite. The app itself needs nothing; the
 * tests need Node 22 and Playwright with Chromium (npm install, then
 * npx playwright install chromium).
 *
 *   node tools/test/run-all.js [filter] [--port <n>] [--log <file>]
 *                                             filter: e.g. "sim-" runs the physics only;
 *                                             "lab-" runs the lab pages' suites,
 *                                             lab-sand's browser run included;
 *                                             "realsand-" the sand engine's (Node,
 *                                             seconds: realsand-valve, -fill, -felt, -adapter,
 *                                             -latency, -shell; and -model, the sand's rheology
 *                                             on a model of the solver, about a minute);
 *                                             "app-realsand" the Real sand
 *                                             switch in the app on a mock graphics chip
 *                                             (about 25 minutes: its loss cases wait the 30 s between a loss and a new device); "realsand-gpu" the app's
 *                                             Real sand on WebGPU in software (about an
 *                                             hour with the nine shapes, run only when
 *                                             named; see docs/testing.md);
 *                                             "realsand-rheology" how the GPU sand answers a
 *                                             lean, a tilt, a turn and a push (the same
 *                                             software WebGPU, about 25 minutes, run only
 *                                             when named)
 *                                             --port: every suite on that one port (they
 *                                             run one at a time); else each on its own,
 *                                             from 8811 up
 *                                             --log: the run is also written to that file,
 *                                             as Markdown, after what the file holds: the
 *                                             command, the commit and whether the working
 *                                             tree was clean, when it started, each suite's
 *                                             result, seconds and last line as the suite
 *                                             ends, the suites that run only when named and
 *                                             were not in this run, and at the end the
 *                                             count and the failed checks. An entry of
 *                                             docs/test-runs.md is made of such sections.
 */
'use strict';
var fs = require('fs'), path = require('path'), cp = require('child_process');
var argv = process.argv.slice(2), filter = '', fixedPort = 0, logFile = null, said = [];
for (var ai = 0; ai < argv.length; ai++) {
  if (argv[ai] === '--port') { fixedPort = +argv[++ai]; said.push('--port ' + fixedPort); }
  else if (argv[ai] === '--log') {
    logFile = argv[++ai];
    if (!logFile) { console.log('--log needs the name of a file'); process.exit(1); }
  }
  else { filter = argv[ai]; said.push(filter); }
}
var port = 8810, failed = [], t0 = Date.now();
// The suites that run only when the filter names them, each with the word the filter must hold.
// lab-sand tests the separate lab page in a browser with WebGPU in software: it
// runs about an hour and a half and records open problems as failing checks,
// so it runs only when the filter names it ("lab"). The lab's Node suites
// (lab-pace, lab-timer: seconds) run with the rest. realsand-gpu runs the app's
// Real sand on WebGPU in software (about an hour with the nine shapes, every
// core busy; see docs/testing.md): it too
// runs only when named ("gpu"), and so does realsand-rheology, how the GPU sand answers a lean,
// a tilt, a turn and a push, on the same software WebGPU through the lab's page (about 25 minutes;
// "rheology"). So do the light lab's three in a browser:
// light-page-smoke and light-sand3d-fps ("light"), and light-gpu ("light-gpu").
var NAMED_ONLY = {
  'lab-sand': 'lab', 'light-page-smoke': 'light', 'light-sand3d-fps': 'light',
  'realsand-gpu': 'gpu', 'realsand-rheology': 'rheology', 'light-gpu': 'light-gpu'
};
function name(f) { return f.replace('.test.js', ''); }
/** The word a filter must hold for this suite to run, or null for a suite that runs with the rest. */
function onlyWith(n) { return Object.prototype.hasOwnProperty.call(NAMED_ONLY, n) ? NAMED_ONLY[n] : null; }
var all = fs.readdirSync(__dirname).filter(function (f) { return /\.test\.js$/.test(f); }).sort();
var files = all.filter(function (f) {
  var word = onlyWith(name(f));
  return f.indexOf(filter) >= 0 && (word === null || filter.indexOf(word) >= 0);
});
// a filter that matches no suite (a mistyped one, or a renamed file) is a failure, not a green run of nothing
if (!files.length) { console.log('no suite matches "' + filter + '"'); process.exit(1); }

/* ---- the log (--log <file>): Markdown, one section a run, written as the run goes ---- */
function log(text) { if (logFile) fs.appendFileSync(logFile, text); }
/** A line of a suite's output for a table's cell or a list: a code span, with a bar and a backtick made safe. */
function code(line) { return '`' + (String(line).replace(/`/g, '\'').replace(/\|/g, '\\|') || '(no output)') + '`'; }
function git(args) {
  try { return cp.execFileSync('git', args, { cwd: __dirname, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).replace(/\s+$/, ''); }
  catch (e) { return null; }
}
/**
 * "- Commit: ..." for the log: the checkout's HEAD, and whether the files run are that commit's (the log itself aside).
 * git is asked for every untracked file by name: of a folder new to the checkout it would else name the folder alone,
 * and a log kept in such a folder would be counted as a change.
 */
function commitLine() {
  var head = git(['rev-parse', 'HEAD']), top = git(['rev-parse', '--show-toplevel']), status = git(['status', '--porcelain', '--untracked-files=all']);
  if (!head || top === null || status === null) return '- Commit: unknown (git gave none here)\n';
  var own = path.relative(top, path.resolve(logFile)).split(path.sep).join('/');
  var n = status.split('\n').filter(function (l) { return l && l.slice(3) !== own; }).length;
  return '- Commit: `' + head + '`, ' + (n ? 'with ' + n + ' uncommitted ' + (n === 1 ? 'change' : 'changes') +
    ' (a run of the working tree, not of the commit)' : 'the working tree clean') + '\n';
}
if (logFile) {
  var apart = all.map(name).filter(function (n) { return onlyWith(n) !== null && files.indexOf(n + '.test.js') < 0; });
  try {
    log((fs.existsSync(logFile) && fs.statSync(logFile).size ? '\n' : '') +
      '#### `node tools/test/run-all.js' + (said.length ? ' ' + said.join(' ') : '') + '`\n\n' +
      commitLine() +
      '- Started: ' + new Date(t0).toISOString().replace(/\.\d+Z$/, 'Z') + '\n' +
      '- Node ' + process.version + ' on ' + process.platform + ' ' + process.arch + '\n' +
      '- Suites: ' + (filter ? (files.length === 1 ? 'the one that matches "' : 'the ' + files.length + ' that match "') + filter + '"' :
        'every suite but those that run only when named (' + files.length + ')') + '\n' +
      '- Only when named, not in this run: ' + (apart.length ? apart.map(function (n) { return '`' + n + '`'; }).join(', ') : 'none') + '\n\n' +
      '| Suite | Result | Seconds | Last line |\n| --- | --- | ---: | --- |\n');
  } catch (e) { console.log('--log: cannot write ' + logFile + ' (' + e.message + ')'); process.exit(1); }
}
var failedChecks = '';
files.forEach(function (f) {
  var t = Date.now();
  port = fixedPort || port + 1;
  var r = cp.spawnSync(process.execPath, [path.join(__dirname, f)], {
    env: Object.assign({}, process.env, { PORT: String(port) }), encoding: 'utf8', maxBuffer: 64 << 20
  });
  var lines = ((r.stdout || '') + (r.stderr || '')).trim().split('\n'), ok = r.status === 0;
  var secs = Math.round((Date.now() - t) / 1000), last = lines[lines.length - 1].slice(0, 100);
  var fails = ok ? [] : lines.filter(function (l) { return /FAIL/.test(l); }).slice(0, 5).map(function (l) { return l.slice(0, 160); });
  if (!ok) failed.push(f);
  console.log((ok ? 'ok    ' : 'FAIL  ') + name(f).padEnd(20) + String(secs).padStart(4) + ' s   ' + last);
  fails.forEach(function (l) { console.log('        ' + l); });
  log('| ' + name(f) + ' | ' + (ok ? 'ok' : 'FAIL') + ' | ' + secs + ' | ' + code(last) + ' |\n');
  if (!ok) failedChecks += '- `' + name(f) + '`' + (fails.length ? '' : ': no line of its output says FAIL') + '\n' +
    fails.map(function (l) { return '  - ' + code(l.trim()) + '\n'; }).join('');
});
var total = Math.round((Date.now() - t0) / 1000), passed = files.length - failed.length;
console.log('\n' + passed + ' of ' + files.length + ' suites passed in ' + total + ' s' + (failed.length ? '; failed: ' + failed.join(', ') : ''));
log('\n' + passed + ' of ' + files.length + ' suites passed in ' + total + ' s' +
  (failed.length ? '; failed: ' + failed.map(name).join(', ') + '.\n\nFailed checks (at most five of a suite):\n\n' + failedChecks : '.\n'));
process.exit(failed.length ? 1 : 0);
