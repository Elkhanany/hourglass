#!/usr/bin/env node
/*
 * The test guards themselves, in Node, in a moment (the check group: node tools/test/run-all.js
 * check-). The suites must test the app as it ships, and fail loudly when the layout changes
 * under them, instead of quietly testing less. So:
 *  - lib/paths.js reads the page's scripts from index.html: the classic ones, in document order
 *    (a module script, a commented-out tag and a query left out), the one named motion.js
 *    wherever it lives, and the parts of HourglassPhysics, which run as one program when joined;
 *  - there is no L.PHYSICS: a suite that still reads it (written for one physics.js) fails at
 *    once, with a message that says what to use;
 *  - the browser harness (stubs/harness.js) refuses a tree that lacks a script index.html loads,
 *    naming it, before it starts a server or a browser; and its one stand-in, the motion stub,
 *    is served at the path index.html gives motion.js, wherever that is.
 * (app-regression checks in the browser that the page gets every script as the tree has it.)
 * And the runs that are meant to run something must:
 *  - the runner (run-all.js) fails when its filter matches no suite, so a mistyped filter or a
 *    renamed file is not a green run of nothing;
 *  - with --log <file> the runner writes the run down as it goes (docs/test-runs.md is made of
 *    these): the command, the commit and whether the working tree was that commit's, the start,
 *    each suite's result, seconds and last line, the failed checks, and the suites that run only
 *    when named and were not in the run, which a plain run still leaves out; a second run is
 *    written after the first;
 *  - GitHub's workflow (.github/workflows/checks.yml) runs the check group and then a list of
 *    Node suites by name. Every suite that needs no browser (none of the files it requires asks
 *    for Playwright) is either in that list or in LEFT_OUT below, with its reason, and every name
 *    in the two lists is such a suite: a new suite cannot be left out by forgetting it;
 *  - the weekly workflow (.github/workflows/weekly.yml) runs, on a schedule and when asked, every
 *    suite of LEFT_OUT but those of BY_HAND, and nothing else.
 * And every question a suite asks a page through the harness (t.eval, of stubs/harness.js and of
 * lib/replay-iphone.js) has an end and a small answer (lib/ask.js): it ends after 30 s with an
 * error that names it, and an answer of more than 20,000 values is refused in the page, with a
 * message that says so, unless that one question raises the count (o.max).
 * And the steps for a new setting (docs/engines.md, "The row count") name every suite that
 * counts Tune's rows (`.rows === N`), so one who adds a row changes them all.
 * Each rule has its control: a tree or a suite that breaks it must fail.
 *
 *   node tools/test/check-harness.test.js
 */
'use strict';
var fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm'), cp = require('child_process');
var paths = require('./lib/paths.js');
var H = require('./stubs/harness.js');
var ASK = require('./lib/ask.js');
var count = 0, failures = 0;
function check(ok, what, detail) {
  count++; if (!ok) failures++;
  console.log((ok ? 'ok    ' : 'FAIL  ') + what + (detail ? '  — ' + detail : ''));
}

var TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'hourglass-check-'));
/** A made-up tree: { 'index.html': text, 'a.js': text, ... } written under TMP/name. */
function tree(name, files) {
  var dir = path.join(TMP, name);
  Object.keys(files).forEach(function (f) {
    fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
    fs.writeFileSync(path.join(dir, f), files[f]);
  });
  return dir;
}
/**
 * The Node suites GitHub does not run on a pull request, by name, with the reason. A suite that
 * needs no browser and is not here must be in the workflow's SUITES. Those left out for their
 * length run once a week on GitHub (.github/workflows/weekly.yml names them); those of BY_HAND
 * run nowhere on GitHub, only by hand with the browser suites (docs/testing.md).
 */
var LEFT_OUT_WHY = {
  'replay-phone': '1.5 to 2 minutes: once a week', 'sim-conservation': '1.5 to 2 minutes: once a week',
  'sim-fracture': '1.5 to 2 minutes: once a week', 'sim-shape': '1.5 to 2 minutes: once a week',
  'sim-grain': '25 to 40 s: once a week', 'sim-repose': '25 to 40 s: once a week', 'sim-tone': '25 to 40 s: once a week',
  'realsand-model': 'about a minute: once a week',
  'sim-perf': 'timings, which a shared machine cannot judge: by hand'
};
var LEFT_OUT = Object.keys(LEFT_OUT_WHY);
var BY_HAND = ['sim-perf'];
/** Does this file, or a file of this folder it requires (however deep), ask for Playwright? */
function loadsBrowser(file, seen) {
  seen = seen || {};
  if (seen[file]) return false;
  seen[file] = true;
  var src = fs.readFileSync(file, 'utf8'), m, re = /\brequire\(\s*['"]([^'"]+)['"]\s*\)/g;
  while ((m = re.exec(src))) {
    if (m[1] === 'playwright' || /^playwright[-/]/.test(m[1])) return true;
    if (m[1][0] !== '.') continue;
    var dep = path.resolve(path.dirname(file), m[1]);
    if (!/\.js$/.test(dep)) dep += '.js';
    if (fs.existsSync(dep) && loadsBrowser(dep, seen)) return true;       // (a path in a comment's example may not be a file)
  }
  return false;
}
/** The names in the workflow's SUITES (a folded YAML scalar: the indented lines after "SUITES: >-"). */
function workflowSuites(yml) {
  var lines = yml.split('\n'), at = -1, out = [];
  lines.forEach(function (l, k) { if (/^\s*SUITES:\s*>-\s*$/.test(l)) at = k; });
  if (at < 0) return out;
  var indent = /^\s*/.exec(lines[at])[0].length;
  for (var k = at + 1; k < lines.length && (/^\s*$/.test(lines[k]) || /^\s*/.exec(lines[k])[0].length > indent); k++) {
    lines[k].trim().split(/\s+/).filter(Boolean).forEach(function (n) { out.push(n); });
  }
  return out;
}
/** kinds: { suite name: 'node' | 'browser' } for every *.test.js; listed: the workflow's; left: LEFT_OUT. */
function workflowProblems(kinds, listed, left) {
  var out = [];
  Object.keys(kinds).sort().forEach(function (n) {
    if (kinds[n] !== 'node' || /^check-/.test(n)) return;                 // the check group is the workflow's first step
    if (listed.indexOf(n) < 0 && left.indexOf(n) < 0) out.push(n + ' needs no browser but is neither in the workflow\'s SUITES nor in LEFT_OUT');
    if (listed.indexOf(n) >= 0 && left.indexOf(n) >= 0) out.push(n + ' is in both lists');
  });
  listed.concat(left).forEach(function (n, k) {
    var where = k < listed.length ? 'the workflow\'s SUITES' : 'LEFT_OUT';
    if (!kinds[n]) out.push(n + ' (' + where + '): no such suite');
    else if (kinds[n] !== 'node') out.push(n + ' (' + where + ') needs a browser, which GitHub\'s run has not');
    else if (/^check-/.test(n)) out.push(n + ' (' + where + ') is in the check group already');
  });
  listed.forEach(function (n, k) { if (listed.indexOf(n) !== k) out.push(n + ' is in the workflow\'s SUITES twice'); });
  return out;
}
/**
 * weekly: the weekly workflow's SUITES; left: LEFT_OUT; byHand: BY_HAND. Every suite the pull-request run leaves
 * out is in the weekly list or by hand, not both, and the weekly list holds nothing else and no name twice.
 */
function weeklyProblems(weekly, left, byHand) {
  var out = [];
  left.forEach(function (n) {
    var w = weekly.indexOf(n) >= 0, h = byHand.indexOf(n) >= 0;
    if (!w && !h) out.push(n + ' is left out of the pull-request run, and is neither in the weekly workflow\'s SUITES nor in BY_HAND');
    if (w && h) out.push(n + ' is in the weekly workflow\'s SUITES and in BY_HAND');
  });
  weekly.forEach(function (n, k) {
    if (left.indexOf(n) < 0) out.push(n + ' (the weekly workflow\'s SUITES) is not in LEFT_OUT');
    if (weekly.indexOf(n) !== k) out.push(n + ' is in the weekly workflow\'s SUITES twice');
  });
  byHand.forEach(function (n) { if (left.indexOf(n) < 0) out.push(n + ' (BY_HAND) is not in LEFT_OUT'); });
  return out;
}
/** What the weekly workflow's text must have: a schedule, a start by hand, and the whole history (sim-tone and sim-shape read git). */
function weeklyShape(yml) {
  var out = [];
  if (!/^on:\n(?:[ \t]+.*\n|\n)*?[ \t]+schedule:\n[ \t]+- cron: '[^'\n]+'/m.test(yml)) out.push('no schedule (on: schedule: - cron)');
  if (!/^[ \t]+workflow_dispatch:[ \t]*$/m.test(yml)) out.push('no start by hand (workflow_dispatch)');
  if (!/^[ \t]+fetch-depth: 0[ \t]*$/m.test(yml)) out.push('no whole history (fetch-depth: 0)');
  return out;
}
/**
 * The environment for git on a made-up checkout: nothing of a git that may be running this check (a hook sets
 * GIT_DIR, and a commit would then go to the real repository), and none of the machine's own settings (its ignores,
 * hooks or signing).
 */
function gitEnv() {
  var env = {};
  Object.keys(process.env).forEach(function (k) { if (!/^GIT_/.test(k)) env[k] = process.env[k]; });
  env.GIT_CONFIG_GLOBAL = os.devNull;
  env.GIT_CONFIG_NOSYSTEM = '1';
  return env;
}
/** git in dir, with that environment: what it printed, or null when it failed. */
function gitIn(dir, args) {
  var r = cp.spawnSync('git', ['-c', 'user.name=check', '-c', 'user.email=check@localhost', '-c', 'commit.gpgsign=false', '-c', 'core.hooksPath=' + os.devNull].concat(args),
    { cwd: dir, env: gitEnv(), encoding: 'utf8' });
  return r.status === 0 ? r.stdout.trim() : null;
}
/**
 * The runner's --log, on a made-up folder of suites that is a git checkout of its own: one suite that passes, one that
 * fails (its FAIL line has a bar and a backtick), and two that run only when named (each leaves a file beside the
 * folder when it runs). The runner, whose text is given so that a changed copy can be tried, runs three times into one
 * log kept in the checkout: every suite; then the filter "gpu"; then, with a file added to the folder, the filter "aa-".
 * Then twice more into a log in a folder new to the checkout, which git names by its folder alone unless asked for
 * every file. Returns what is wrong with the runs and the logs: [] when nothing is.
 */
function logRun(name, runnerSrc) {
  var dir = tree(name, {
    'run-all.js': runnerSrc,
    'aa-good.test.js': "console.log('ok    one');\nconsole.log('aa-good: 1/1 passed');\n",
    'bb-bad.test.js': "console.log('FAIL  a | b `c`');\nconsole.log('bb-bad: 0/1 passed');\nprocess.exit(1);\n",
    'realsand-gpu.test.js': "require('fs').writeFileSync(__dirname + '-ran-gpu', '');\nconsole.log('realsand-gpu: 1/1 passed');\n",
    'lab-sand.test.js': "require('fs').writeFileSync(__dirname + '-ran-lab', '');\nconsole.log('lab-sand: 1/1 passed');\n"
  });
  var out = [], logFile = path.join(dir, 'run.md'), ran = function (which) { return fs.existsSync(dir + '-ran-' + which); };
  gitIn(dir, ['init', '-q']);
  var top = gitIn(dir, ['rev-parse', '--show-toplevel']);
  if (top === null || fs.realpathSync(top) !== fs.realpathSync(dir)) return ['git made no checkout of the made-up folder'];
  gitIn(dir, ['add', '.']);
  gitIn(dir, ['commit', '-q', '-m', 'made-up suites']);
  var head = gitIn(dir, ['rev-parse', 'HEAD']);
  if (!/^[0-9a-f]{40,}$/.test(head || '')) return ['git made no commit in the made-up folder'];
  var run = function (args, file) { return cp.spawnSync(process.execPath, [path.join(dir, 'run-all.js')].concat(args, ['--log', file || logFile]), { env: gitEnv(), encoding: 'utf8' }); };
  var read = function () { return fs.existsSync(logFile) ? fs.readFileSync(logFile, 'utf8') : ''; };
  var has = function (text, what, line) { if (text.indexOf(line) < 0) out.push(what + ': the log lacks "' + line + '"'); };

  var before = Date.now(), r1 = run(['--port', '8999']), after = Date.now(), log1 = read();
  if (r1.status !== 1 || !/1 of 2 suites passed/.test(r1.stdout)) out.push('the plain run: exit ' + r1.status + ', "' + r1.stdout.trim().split('\n').pop() + '" (one of the two suites fails)');
  if (!log1) out.push('the plain run wrote no log');
  else {
    has(log1, 'the plain run', '#### `node tools/test/run-all.js --port 8999`\n');
    has(log1, 'the plain run', '- Commit: `' + head + '`, the working tree clean\n');
    var started = Date.parse((/^- Started: (\S+Z)$/m.exec(log1) || [])[1]);
    if (!(started >= before - 1000 && started <= after)) out.push('the plain run: no start in the log within the run (' + (/^- Started:.*$/m.exec(log1) || [''])[0] + ')');
    has(log1, 'the plain run', '- Suites: every suite but those that run only when named (2)\n');
    has(log1, 'the plain run', '- Only when named, not in this run: `lab-sand`, `realsand-gpu`\n');
    if (!/^\| aa-good \| ok \| \d+ \| `aa-good: 1\/1 passed` \|$/m.test(log1)) out.push('the plain run: no row for aa-good as ok, with its seconds and last line');
    if (!/^\| bb-bad \| FAIL \| \d+ \| `bb-bad: 0\/1 passed` \|$/m.test(log1)) out.push('the plain run: no row for bb-bad as FAIL, with its seconds and last line');
    if (!/^1 of 2 suites passed in \d+ s; failed: bb-bad\.$/m.test(log1)) out.push('the plain run: no count that names bb-bad as failed');
    has(log1, 'the plain run', '- `bb-bad`\n  - `FAIL  a \\| b \'c\'`\n');
    if (/realsand-gpu \||lab-sand \|/.test(log1)) out.push('the plain run: a suite that runs only when named has a row');
  }
  if (ran('gpu') || ran('lab')) out.push('the plain run ran a suite that runs only when named (' + (ran('gpu') ? 'realsand-gpu' : 'lab-sand') + ')');

  var r2 = run(['gpu']), log2 = read(), second = log2.slice(log1.length);
  if (r2.status !== 0 || !ran('gpu') || ran('lab')) out.push('the run of "gpu": exit ' + r2.status + ', realsand-gpu ' + (ran('gpu') ? 'run' : 'not run') + ', lab-sand ' + (ran('lab') ? 'run' : 'not run'));
  if (!log1 || log2.indexOf(log1) !== 0 || !second) out.push('the run of "gpu" is not written after the first run\'s log');
  else {
    has(second, 'the run of "gpu"', '\n#### `node tools/test/run-all.js gpu`\n');
    has(second, 'the run of "gpu"', '- Commit: `' + head + '`, the working tree clean\n');      // the log itself, new in the folder, is no change
    has(second, 'the run of "gpu"', '- Suites: the one that matches "gpu"\n');
    has(second, 'the run of "gpu"', '- Only when named, not in this run: `lab-sand`\n');
    if (!/^\| realsand-gpu \| ok \| \d+ \| `realsand-gpu: 1\/1 passed` \|$/m.test(second)) out.push('the run of "gpu": no row for realsand-gpu as ok');
    if (!/^1 of 1 suites passed in \d+ s\.$/m.test(second)) out.push('the run of "gpu": no count');
  }

  fs.writeFileSync(path.join(dir, 'added.js'), '// not committed\n');
  var r3 = run(['aa-']), third = read().slice(log2.length);
  if (r3.status !== 0) out.push('the run of "aa-": exit ' + r3.status);
  has(third, 'the run of "aa-", a file added', '- Commit: `' + head + '`, with 1 uncommitted change (a run of the working tree, not of the commit)\n');

  // a log in a folder of its own, new to the checkout: at its second run the folder is there, and only the file in it is the log
  var apart = path.join(dir, 'logs', 'run.md');
  fs.mkdirSync(path.dirname(apart));
  run(['aa-'], apart);
  var r5 = run(['aa-'], apart), fifth = (fs.existsSync(apart) ? fs.readFileSync(apart, 'utf8') : '').split('\n#### ')[1] || '';
  if (r5.status !== 0) out.push('the second run with its log in a new folder: exit ' + r5.status);
  has(fifth, 'the second run with its log in a new folder', '- Commit: `' + head + '`, with 2 uncommitted changes (a run of the working tree, not of the commit)\n');   // (added.js and the first log)
  return out;
}
function page(tags) { return '<!doctype html><html><head><meta charset="utf-8"></head><body>\n' + tags.join('\n') + '\n</body></html>\n'; }

(async function () {
  try {
    /* ---- lib/paths.js ---- */
    var scripts = paths.classicScripts(), parts = paths.physicsParts();
    var missingHere = scripts.filter(function (f) { return !fs.existsSync(path.join(paths.ROOT, f)); });
    check(scripts.length >= 4 && scripts[scripts.length - 1] === 'app.js' && missingHere.length === 0 && parts.length >= 1 &&
          parts.every(function (f) { return scripts.indexOf(f) >= 0; }),
      'paths.js: index.html loads ' + scripts.join(', ') + '; HourglassPhysics is made by ' + parts.join(', '), missingHere.join(', '));
    var L = require('./lib/load-physics.js');
    check(L.physicsSource() === paths.physicsSource() && typeof L.P.Sim === 'function' && typeof L.P.Renderer === 'function' &&
          typeof L.loadIsolated(L.physicsSource()).Sim === 'function',
      'load-physics.js loads those parts (L.P has Sim and Renderer), and L.physicsSource() is their text, which runs in a vm as one program');

    // a page cut into pieces, as the planned glass/ and sand/ folders would be
    var piece = function (body) { return '(function (root) {\n  var P = root.HourglassPhysics || (root.HourglassPhysics = {});\n  ' + body + '\n})(typeof window !== "undefined" ? window : globalThis);\n'; };
    var cutDir = tree('cut', {
      'index.html': page([
        '<script src="./glass/shapes.js" defer></script>',
        '<!-- <script src="./old.js"></script> -->',
        '<script src="./sand/sim.js?v=2" defer></script>',
        '<script type="text/javascript" src="./sound/audio.js"></script>',
        '<script src="./motion/motion.js" defer></script>',
        '<script type="module" src="./realsand/boot.mjs"></script>',
        '<script src="./app.js" defer></script>']),
      'glass/shapes.js': piece('P.shape = 1;'),
      'sand/sim.js': piece('P.Sim = function () {}; P.Sim.shape = P.shape;'),
      'sound/audio.js': 'window.HourglassAudio = function () {}; var P = window.HourglassPhysics;\n',
      'motion/motion.js': 'window.HourglassMotion = function () {};\n',
      'app.js': 'var P = window.HourglassPhysics;\n'
    });
    var cs = paths.classicScripts(cutDir), pp = paths.physicsParts(cutDir), ctx = {};
    vm.createContext(ctx);
    vm.runInContext(paths.physicsSource(cutDir), ctx);
    check(cs.join() === 'glass/shapes.js,sand/sim.js,sound/audio.js,motion/motion.js,app.js' && pp.join() === 'glass/shapes.js,sand/sim.js' &&
          paths.script('motion.js', cutDir) === 'motion/motion.js' && ctx.HourglassPhysics && ctx.HourglassPhysics.Sim.shape === 1,
      '... on a page cut into pieces: the classic scripts in order (no module, no comment, no query), motion.js found in motion/, the two parts of HourglassPhysics joined into one program (control)',
      JSON.stringify({ classic: cs, parts: pp }));
    var threw = null;
    try { paths.script('motion.js', tree('nomotion', { 'index.html': page(['<script src="./app.js"></script>']), 'app.js': '' })); } catch (e) { threw = e.message; }
    check(threw && /no script named motion\.js/.test(threw), '... and asking for a script index.html does not load fails, naming it (control)', threw);

    /* ---- L.PHYSICS is gone ---- */
    var got = null;
    try { got = L.PHYSICS; } catch (e) { got = e; }
    check(got instanceof Error && /L\.PHYSICS is gone/.test(got.message) && /physicsSource/.test(got.message), 'L.PHYSICS throws, saying what to use instead', String(got && got.message));
    // a suite written for one physics.js (as an older branch's would be), run as the runner runs it
    var suite = path.join(TMP, 'old-style.test.js');
    fs.writeFileSync(suite, "'use strict';\nvar fs = require('fs');\nvar L = require(" + JSON.stringify(path.join(__dirname, 'lib', 'load-physics.js')) +
      ");\nvar SRC = fs.readFileSync(L.PHYSICS, 'utf8');\nconsole.log('read ' + SRC.length);\n");
    var r = cp.spawnSync(process.execPath, [suite], { encoding: 'utf8' });
    check(r.status !== 0 && /L\.PHYSICS is gone/.test(r.stderr) && !/^read /m.test(r.stdout), '... so a suite that reads it fails at once, by name (control)', 'exit ' + r.status + ': ' + (r.stderr.split('\n').filter(function (l) { return /Error: L\.PHYSICS/.test(l); })[0] || '').trim());

    /* ---- the browser harness ---- */
    check(H.treeProblems(paths.ROOT).length === 0, 'the harness finds this checkout whole (every script index.html loads is in it)', H.treeProblems(paths.ROOT).join('; '));
    var whole = {};
    scripts.forEach(function (f) { whole[f] = fs.readFileSync(path.join(paths.ROOT, f), 'utf8'); });
    whole['index.html'] = fs.readFileSync(paths.INDEX, 'utf8');
    var gone = paths.script('motion.js'), noMotion = Object.assign({}, whole);
    delete noMotion[gone];
    var dirA = tree('lacking', noMotion);
    var pA = H.treeProblems(dirA), startErr = null;
    try { await H.start({ root: dirA, port: 1 }); } catch (e) { startErr = e.message; }
    check(pA.length === 1 && pA[0].indexOf('index.html loads ' + gone + ', which is not in') === 0 && startErr && startErr.indexOf(gone) >= 0,
      '... and refuses a copy without ' + gone + ', naming it, before any server or browser starts (control)', startErr);
    var withPiece = Object.assign({}, whole);
    withPiece['index.html'] = whole['index.html'].replace(/(<script src="\.\/app\.js")/, '<script src="./glass/frames.js" defer></script>\n$1');
    var pB = H.treeProblems(tree('newpiece', withPiece));
    check(pB.length === 1 && /glass\/frames\.js/.test(pB[0]), '... and one whose index.html names a piece that is not there (control)', pB.join('; '));
    var si = H.standInPaths(paths.ROOT), siCut = H.standInPaths(cutDir), stub = path.join(__dirname, 'stubs', 'motion-stub.js');
    check(Object.keys(si).join() === '/' + gone && si['/' + gone] === stub && Object.keys(siCut).join() === '/motion/motion.js' && siCut['/motion/motion.js'] === stub,
      'the motion stub is served at motion.js\'s own path (/' + gone + '), and follows it when it moves (/motion/motion.js) (control)', JSON.stringify(Object.keys(siCut)));

    /* ---- the runner and GitHub's list of suites ---- */
    var runner = path.join(__dirname, 'run-all.js');
    var rr = cp.spawnSync(process.execPath, [runner, 'no-such-suite-'], { encoding: 'utf8' });
    check(rr.status === 1 && /no suite matches "no-such-suite-"/.test(rr.stdout),
      'run-all.js fails when its filter matches no suite', 'exit ' + rr.status + ': ' + rr.stdout.trim().split('\n').pop());
    var runnerSrc = fs.readFileSync(runner, 'utf8'), lp = logRun('log', runnerSrc);
    check(lp.length === 0, 'run-all.js --log writes the run down: the command, the commit and that the tree is clean (the log itself aside, also in a folder of its own; a file added is said), the start, ' +
      'each suite\'s result, seconds and last line, the failed checks (a bar and a backtick made safe), the suites that run only when named and did not; a second run after the first',
      lp.join('; '));
    var noLog = runnerSrc.replace('function log(text) { if (logFile) fs.appendFileSync(logFile, text); }', 'function log(text) {}'),
        allOk = runnerSrc.replace("' | ' + (ok ? 'ok' : 'FAIL') + ' | '", "' | ' + 'ok' + ' | '"),
        gpuToo = runnerSrc.replace("'realsand-gpu': 'gpu'", "'realsand-gpu': ''"),
        ownLog = runnerSrc.replace('l.slice(3) !== own', 'true'),
        byFolder = runnerSrc.replace(", '--untracked-files=all'", '');
    var c1 = logRun('log-none', noLog), c2 = logRun('log-allok', allOk), c3 = logRun('log-gputoo', gpuToo), c4 = logRun('log-own', ownLog), c5 = logRun('log-folder', byFolder);
    check([noLog, allOk, gpuToo, ownLog, byFolder].every(function (v) { return v !== runnerSrc; }) && /wrote no log/.test(c1.join()) && c2.length === 1 && /no row for bb-bad as FAIL/.test(c2[0]) &&
          /ran a suite that runs only when named \(realsand-gpu\)/.test(c3.join()) && c4.length === 3 && /the run of "gpu": the log lacks "- Commit: .*the working tree clean/.test(c4[0]) &&
          c5.length === 1 && /its log in a new folder: the log lacks "- Commit: .*with 2 uncommitted changes/.test(c5[0]),
      '... and that check finds a runner that writes no log, one that writes a failed suite down as ok, one that runs realsand-gpu with the rest, one that counts its own log as a change, ' +
      'and one that asks git for a new folder by its name alone (control)',
      [c1, c2, c3, c4, c5].map(function (c) { return c.length + ': ' + (c[0] || '').slice(0, 90); }).join(' | '));
    var wf = fs.readFileSync(path.join(paths.ROOT, '.github', 'workflows', 'checks.yml'), 'utf8');
    var listed = workflowSuites(wf), tests = fs.readdirSync(__dirname).filter(function (f) { return /\.test\.js$/.test(f); }).sort();
    var kinds = {};
    tests.forEach(function (f) { kinds[f.replace('.test.js', '')] = loadsBrowser(path.join(__dirname, f)) ? 'browser' : 'node'; });
    var nodeOnes = Object.keys(kinds).filter(function (n) { return kinds[n] === 'node'; });
    check(/run-all\.js check-\s*$/m.test(wf) && listed.length >= 20 && nodeOnes.length >= 30 && kinds['app-regression'] === 'browser' && kinds['e2e-permission'] === 'browser' && kinds['replay-finger'] === 'browser',
      'the workflow runs the check group, then ' + listed.length + ' suites by name; of the ' + tests.length + ' suites here ' + nodeOnes.length +
      ' need no browser (e2e-permission and replay-finger do, through a file they require)');
    var wp = workflowProblems(kinds, listed, LEFT_OUT);
    check(wp.length === 0, 'every suite that needs no browser is in the workflow\'s list or in LEFT_OUT (' + LEFT_OUT.length + ', each with its reason), and every name in them is such a suite', wp.join('; '));
    var kinds2 = Object.assign({}, kinds, { 'sim-madeup': 'node' });
    var w1 = workflowProblems(kinds2, listed, LEFT_OUT), w2 = workflowProblems(kinds, listed.concat(['sim-nofile', 'app-regression']), LEFT_OUT),
        w3 = workflowProblems(kinds, listed.filter(function (n) { return n !== 'realsand-felt'; }), LEFT_OUT), w4 = workflowProblems(kinds, listed.concat(['sim-perf']), LEFT_OUT);
    check(w1.length === wp.length + 1 && /sim-madeup/.test(w1.join()) && w2.length === wp.length + 2 && /sim-nofile.*no such suite/.test(w2.join()) && /app-regression.*browser/.test(w2.join()) &&
          w3.length === wp.length + 1 && /realsand-felt/.test(w3.join()) && w4.length === wp.length + 1 && /sim-perf.*both/.test(w4.join()),
      '... and that check finds a new suite in neither list, realsand-felt left out of the workflow, a listed name with no file, a listed browser suite, and a name in both lists (control)',
      [w1, w2, w3, w4].map(function (w) { return w.join('; '); }).join(' | '));

    var weeklyYml = fs.readFileSync(path.join(paths.ROOT, '.github', 'workflows', 'weekly.yml'), 'utf8'), weekly = workflowSuites(weeklyYml);
    var kp = weeklyProblems(weekly, LEFT_OUT, BY_HAND).concat(weeklyShape(weeklyYml));
    check(kp.length === 0 && weekly.length === LEFT_OUT.length - BY_HAND.length,
      'the weekly workflow runs, on a schedule and when asked, with the whole history, the ' + weekly.length + ' suites the pull-request run leaves out for their length; ' +
      BY_HAND.join(', ') + ' is left to a run by hand', kp.join('; '));
    var k1 = weeklyProblems(weekly.filter(function (n) { return n !== 'sim-tone'; }), LEFT_OUT, BY_HAND), k2 = weeklyProblems(weekly.concat(['sim-perf']), LEFT_OUT, BY_HAND),
        k3 = weeklyProblems(weekly.concat(['sim-identity', 'replay-phone']), LEFT_OUT, BY_HAND), k4 = weeklyShape(weeklyYml.replace(/^[ \t]+schedule:\n[ \t]+- cron:.*\n/m, '')),
        k5 = weeklyShape(weeklyYml.replace(/fetch-depth: 0/, 'fetch-depth: 1')), k6 = weeklyShape(weeklyYml.replace(/^[ \t]+workflow_dispatch:.*\n/m, ''));
    check(k1.length === 1 && /sim-tone.*neither/.test(k1[0]) && k2.length === 1 && /sim-perf.*and in BY_HAND/.test(k2[0]) && k3.length === 2 && /sim-identity.*not in LEFT_OUT/.test(k3.join()) &&
          /replay-phone.*twice/.test(k3.join()) && k4.length === 1 && /no schedule/.test(k4[0]) && k5.length === 1 && /whole history/.test(k5[0]) && k6.length === 1 && /no start by hand/.test(k6[0]),
      '... and that check finds sim-tone left out of the weekly list, sim-perf in it, a suite the pull-request run has, a name twice, a workflow with no schedule, one with a shallow checkout ' +
      'and one that cannot be started by hand (control)',
      [k1, k2, k3, k4, k5, k6].map(function (k) { return k.join('; '); }).join(' | '));

    /* ---- every question to a page has an end and a small answer (lib/ask.js) ---- */
    // a page stood in for by Node: the function the harness hands to page.evaluate, called here
    var inNode = function (fn, arg) { return Promise.resolve().then(function () { return typeof fn === 'function' ? fn(arg) : fn; }); };
    var outcome = function (p) { return p.then(function (v) { return { ok: true, v: v }; }, function (e) { return { ok: false, said: String(e && e.message || e) }; }); };
    var numbers = function (n) { var a = []; for (var i = 0; i < n; i++) a.push(i); return a; };
    var src = String(numbers);
    var listOf = new Function('n', 'return (' + src + ')(n);');
    var small = await outcome(ASK.ask(inNode, listOf, 100)), big = await outcome(ASK.ask(inNode, listOf, 20001));
    var deep = await outcome(ASK.ask(inNode, new Function('n', 'var f = (' + src + '); return { a: f(15000), b: { c: f(6000) } };'), 0));
    var raised = await outcome(ASK.ask(inNode, listOf, 20001, { max: 30000 })), typed = await outcome(ASK.ask(inNode, function () { return new Float64Array(100000); }));
    var never = await outcome(ASK.ask(inNode, function waitsForever() { return new Promise(function () {}); }, null, { ms: 60 }));
    check(ASK.ASK_MS === 30000 && ASK.ANSWER_MAX === 20000 && small.ok && small.v.length === 100 && typed.ok && typed.v.length === 100000 &&
          !big.ok && /^a page was asked \(function anonymous\(n/.test(big.said) && /more than 20000 values/.test(big.said) && !deep.ok && /more than 20000 values/.test(deep.said) &&
          raised.ok && raised.v.length === 20001 && !never.ok && /^a page was asked \(function waitsForever\(\).*: nothing after 0\.06 s$/.test(never.said),
      'a question to a page ends after 30 s with an error that names it; an answer of more than 20,000 values (an array of 20,001, or 21,000 in an object) is refused in the page, ' +
      'with a message that names the question and says to measure in the page; one question may raise the count (o.max); a typed array is one value',
      JSON.stringify({ small: small.ok, big: big.said, deep: deep.said, raised: raised.ok, typed: typed.ok, never: never.said }).slice(0, 600));
    var BOUNDED = /eval: function \(fn, arg, o\) \{ return ASK\.ask\(evaluate, fn, arg, o\); \}/;
    var bare = function (text) { return BOUNDED.test(text) && !/eval: function \(fn, arg\) \{ return page\.evaluate\(fn, arg\); \}/.test(text); };
    var hs = fs.readFileSync(path.join(__dirname, 'stubs', 'harness.js'), 'utf8'), rs = fs.readFileSync(path.join(__dirname, 'lib', 'replay-iphone.js'), 'utf8');
    check(bare(hs) && bare(rs) && /evaluate = page\.evaluate\.bind\(page\)/.test(hs) && /evaluate = page\.evaluate\.bind\(page\)/.test(rs),
      'the harness\'s t.eval asks through it, in stubs/harness.js and in lib/replay-iphone.js');
    var unbounded = hs.replace(BOUNDED, 'eval: function (fn, arg) { return page.evaluate(fn, arg); }');
    check(unbounded !== hs && !bare(unbounded), '... and a harness whose t.eval asks the page as before (no end, any answer) is found out (control)');
    /* ---- the suites that count Tune's rows, named in the steps for a new setting ---- */
    // (each compares with the one number, ROWS of lib/tune.js, and is found by that name)
    var BY_ROWS = /\.rows === \w+\.ROWS\b/, BY_NUMBER = /\.rows === \d+/;
    var textOf = function (f) { return fs.readFileSync(path.join(__dirname, f), 'utf8'); }, bareName = function (f) { return f.replace('.test.js', ''); };
    var counting = tests.filter(function (f) { return BY_ROWS.test(textOf(f)); }).map(bareName);
    var typed = tests.filter(function (f) { return BY_NUMBER.test(textOf(f)); }).map(bareName);
    var TUNE = require('./lib/tune.js'), asBefore = textOf('app-regression.test.js').replace(BY_ROWS, '.rows === ' + TUNE.ROWS);
    check(TUNE.ROWS > 0 && typed.length === 0, 'no suite types how many rows Tune has: the number is lib/tune.js\'s ROWS (' + TUNE.ROWS + ')', typed.join(', '));
    check(BY_NUMBER.test(asBefore) && !BY_ROWS.test(asBefore), '... and a suite that types the number is found out (control)');
    var engines = fs.readFileSync(path.join(paths.ROOT, 'docs', 'engines.md'), 'utf8');
    var step = (/\n7\. The row count:([\s\S]*?)\n\n/.exec(engines) || [])[1] || '';
    var unnamed = function (text) { return counting.filter(function (n) { return text.indexOf('`' + n + '`') < 0; }); };
    check(counting.length >= 6 && step && unnamed(step).length === 0,
      'the steps for a new setting name every suite that counts Tune\'s rows (' + counting.join(', ') + ')', unnamed(step).join(', '));
    var asShipped = " five suites count Tune's rows (`app-regression`,\n   `e2e-calm`, `app-breath`, `app-sequence`, `app-realsand`), so a new row\n   changes those on purpose.";
    check(unnamed(asShipped).length > 0 && unnamed(asShipped).indexOf('app-tune') >= 0,
      '... and that check finds app-tune missing from the step as release 1.21.1 had it (control)', unnamed(asShipped).join(', '));
  } catch (e) {
    check(false, 'no exception', e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : String(e));
  } finally {
    try { fs.rmSync(TMP, { recursive: true, force: true }); } catch (e) {}
  }
  console.log('check-harness: ' + (count - failures) + '/' + count + ' passed');
  if (failures) process.exitCode = 1;
})();
