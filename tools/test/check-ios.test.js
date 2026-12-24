#!/usr/bin/env node
/*
 * The iOS check, in Node, in a moment (the check group: node tools/test/run-all.js check-).
 *
 * The store app (docs/ios.md) is the web release's files in a native shell, so a change of the
 * web app alone can break it, and no compiler of the web app's would say so. This needs no Xcode:
 * it reads the project's spec (ios/project.json), the Swift sources as text, and runs the staging
 * step (tools/ios/stage.js). The rules:
 *  - version: the version the staging step finds is VERSION in sw.js without "hourglass-v"; the
 *    spec takes version, build and bundle identifier from the file that step writes, and holds
 *    none of its own, and no team;
 *  - bundle: what is staged is SHELL and LICENSE, nothing of lab/, docs/ or tools/; a real staging
 *    into a temporary folder holds exactly those files, byte for byte; the spec puts them in the
 *    app as the folder "web", where the Swift sources look for them;
 *  - bridge (docs/design/bridge.md): every message app.js posts is one the Swift sources read,
 *    every field they read of a message is one the page sends in a message of that type (a
 *    phase's fields apart from the session's own), the words sent as values (the states, a
 *    phase's kinds, the looks) are the contract's on both sides, every call they make is a
 *    function of window.Hourglass.shell, and the native mode object has the fields the page
 *    reads; the handler's name and the contract's version are the same on both sides;
 *  - user scripts: the shell adds one to the page, the native mode object at the document's start,
 *    and no other;
 *  - safe areas (docs/design/bridge.md 6): the shell tells the page nothing of them, so the page the
 *    app carries watches them by itself: index.html has the element #safe, styles.css gives it the
 *    safe areas as its padding, and app.js watches its border box and measures again when it changes;
 *  - licences: LICENSE is staged; realsand/LICENSES.md has the two notices with their copyright
 *    lines, unchanged (by a hash kept here); the project uses no package;
 *  - Info.plist, read from the spec's info.properties: the launch screen in the page's dark
 *    colour, the scene life cycle, no export question, the words for motion, portrait and iPhone
 *    only, iOS 26.0, and none of the keys the app must not have; PrivacyInfo.xcprivacy is there,
 *    a well-formed property list that says what docs/ios.md says;
 *  - quick actions: the spec has three Home Screen items, whose types the Swift table maps to the
 *    seconds of manifest.json's shortcuts, in their order; their titles are the plain durations; an
 *    item that opens the app is loaded at the origin with "?t=" and the seconds, and the scene takes
 *    the item in both ways it may come; the screen that is opened with a glass keeps it for its first
 *    load, which no unit test sees: a second screen would share the app's stored data;
 *  - the order of the tests: the unit tests, the smoke test, which holds in the job that the system's
 *    question about notifications comes at the first Start, and last the tests that need its answer;
 *    the job (.github/workflows/ios.yml) tells the tests that its simulator is fresh, by the name they
 *    read, and nothing but the app's own ask() asks;
 *  - which steps the job runs, by leg and event, worked out from the workflow's own conditions: on
 *    macos-26 all of them on every event; on xcode-27 the build on every event, and the simulator's
 *    steps on the schedule and by hand alone. The workflow has those two triggers beside the pull
 *    request, or the iOS 27 tests would run nowhere. A build or a test that fails fails the job;
 *  - the job's two legs: it runs on macos-26 and on xcode-27 and on no other image, neither a larger
 *    runner, and one leg does not stop the other; each has its Xcode by a path with its version, and
 *    the second a simulator version too; what the matrix says is what the steps use, and nothing is
 *    kept under a name the legs share;
 *  - the job's choice of a simulator: the step's own script is run here on made-up lists of devices.
 *    With no version it takes the plain iPhone of the newest iOS; with one it takes the plain iPhone
 *    of that version, or stops and says why;
 *  - origin: "app://hourglass/" in the one Swift constant and in docs/ios.md;
 *  - inspector: off by default, on in the Debug configuration alone;
 *  - files: nothing in ios/ but Swift sources, the spec, the privacy manifest, the asset
 *    catalogue and the two sound files: a source of another kind would be compiled, and the
 *    network rule does not read it;
 *  - network: no network API in ios/, and in the app no other address to load than the origin, by
 *    itself or with a quick action's glass;
 *  - content types: the Swift table has its nine rows and covers every extension in SHELL;
 *  - sounds: the bowl's two files (tools/render-bowl.js) are what a notification can play: WAV,
 *    16-bit PCM, under 30 seconds, not silent, not clipped, ending in silence, not too large; and
 *    they are the ones the tool made, by the hashes it prints. (Rendering them again needs a
 *    browser, so it is not done here: node tools/render-bowl.js --check.) The names the notifications
 *    ask for (EndSchedule.swift) are those two, the end's and the soft one: a wrong name is no error on
 *    the phone, only another sound. And a request is given the sound of its name, not the system's, and
 *    none where its notice has none. The soft bowl's file is quieter than the other by as much as
 *    chime() in sound/audio.js makes it in the app;
 *  - whether the bowl is heard: the shell (BowlSettings.swift) reads the four settings that ringsHeard()
 *    in app.js asks, by their names, with the defaults and the checks of app/settings.js, and asks the
 *    same of them; and the table of its unit test (BowlSettingsTests.swift) is given to the page's own
 *    store and rule, which must answer every row alike.
 * The Swift sources are scanned, not parsed: comments and strings are told from code, and the
 * rest is a search for the forms the sources use. A form that a rule cannot read is a failure.
 * Each rule has its controls: a copy that breaks it must fail, with that rule's own words.
 *
 *   node tools/test/check-ios.test.js
 */
'use strict';
var fs = require('fs'), os = require('os'), path = require('path'), vm = require('vm'), cp = require('child_process'), crypto = require('crypto');
var paths = require('./lib/paths.js');
var blank = require('./lib/scan.js').blank;
var STAGE = path.join(paths.ROOT, 'tools', 'ios', 'stage.js');
var stage = require(STAGE);
var ROOT = paths.ROOT;
var count = 0, failures = 0;
function check(ok, what, detail) {
  count++; if (!ok) failures++;
  console.log((ok ? 'ok    ' : 'FAIL  ') + what + (detail ? '  — ' + detail : ''));
}
function read(f) { return fs.readFileSync(path.join(ROOT, f), 'utf8'); }
function has(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
function same(a, b) { return JSON.stringify(a) === JSON.stringify(b); }

/* ---- what is read: the tree the rules judge, so that a control can judge a changed copy of it ---- */
/** Every file under a folder, relative to it, sorted; `skip` names what is not looked into. */
function walk(dir, skip) {
  var out = [];
  (function go(rel) {
    fs.readdirSync(path.join(dir, rel)).forEach(function (n) {
      var f = rel ? rel + '/' + n : n;
      if (skip && skip.test(f)) return;
      if (fs.statSync(path.join(dir, f)).isDirectory()) go(f); else out.push(f);
    });
  })('');
  return out.sort();
}
/** sw.js's SHELL and VERSION, read by running it here, apart from the staging step's own reading. */
function worker(src) {
  var ctx = { self: { addEventListener: function () {}, location: { origin: 'http://x' } }, URL: URL };
  vm.runInNewContext(src, ctx);
  return { shell: Array.prototype.slice.call(ctx.SHELL), version: ctx.VERSION };
}
var SPEC = 'ios/project.json', PRIVACY = 'ios/App/PrivacyInfo.xcprivacy', DOC = 'docs/ios.md', NOTICES = 'realsand/LICENSES.md', JOB = '.github/workflows/ios.yml';
var WORKER = worker(read('sw.js'));
var TREE = { 'app.js': read('app.js'), 'index.html': read('index.html'), 'styles.css': read('styles.css'), 'manifest.json': read('manifest.json'),
  'app/settings.js': read('app/settings.js'), 'sound/audio.js': read('sound/audio.js') };
TREE[DOC] = read(DOC);
TREE[JOB] = read(JOB);
TREE[NOTICES] = read(NOTICES);
walk(path.join(ROOT, 'ios'), /^build$|\.xcodeproj$|(?:^|\/)\.DS_Store$/).forEach(function (f) {
  TREE['ios/' + f] = /\.wav$/.test(f) ? fs.readFileSync(path.join(ROOT, 'ios', f)) : read('ios/' + f);      // (a sound file as its bytes)
});

function specOf(tree) { return JSON.parse(tree[SPEC]); }
function swiftFiles(tree, folder) { return Object.keys(tree).filter(function (f) { return /\.swift$/.test(f) && f.indexOf(folder) === 0; }); }
/** Every key of a JSON value, however deep: fn(key, value, 'targets.Hourglass.settings'). */
function eachKey(v, fn, at) {
  if (!v || typeof v !== 'object') return;
  Object.keys(v).forEach(function (k) {
    if (!Array.isArray(v)) fn(k, v[k], at || '');
    eachKey(v[k], fn, (at ? at + '.' : '') + k);
  });
}
/** Every text in a JSON value, its keys left out: ['26.0', ...]. */
function texts(v) {
  if (typeof v === 'string') return [v];
  return v && typeof v === 'object' ? [].concat.apply([], Object.keys(v).map(function (k) { return texts(v[k]); })) : [];
}

/**
 * Swift, told apart: { code, text, strings }. `code` has comments and the words of strings turned to spaces, `text` has
 * only the comments so (both as long as the source, lines kept), `strings` are the strings: [{ at, end, value }],
 * the value as written between the quotes. What stands in \( ) in a string is code.
 */
function swift(src) {
  var code = src.split(''), text = src.split(''), strings = [], n = src.length;
  function wipe(to, a, b) { for (var k = a; k < b && k < n; k++) if (to[k] !== '\n') to[k] = ' '; }
  function string(i, hashes, quote) {
    var from = i, at = i, close = quote + hashes, open = '\\' + hashes + '(', value;
    for (;;) {
      if (i >= n || (quote.length === 1 && src[i] === '\n')) throw new Error('a string that does not end, at line ' + src.slice(0, from).split('\n').length);
      if (src.startsWith(close, i)) break;
      if (src.startsWith(open, i)) { wipe(code, at, i + open.length); i = at = run(i + open.length, true); continue; }
      i += src[i] === '\\' && !hashes ? 2 : 1;
    }
    wipe(code, at, i);
    value = src.slice(from, i);
    strings.push({ at: from, end: i, value: value });
    return i + close.length;
  }
  function run(i, inside) {
    var depth = 0, m;
    while (i < n) {
      if (src.startsWith('//', i)) { var e = src.indexOf('\n', i); if (e < 0) e = n; wipe(code, i, e); wipe(text, i, e); i = e; continue; }
      if (src.startsWith('/*', i)) {
        var j = i + 2, d = 1;                                              // (Swift's nest)
        while (j < n && d) { if (src.startsWith('/*', j)) { d++; j += 2; } else if (src.startsWith('*/', j)) { d--; j += 2; } else j++; }
        wipe(code, i, j); wipe(text, i, j); i = j; continue;
      }
      if ((m = /^(#*)("""|")/.exec(src.slice(i, i + 8)))) { i = string(i + m[0].length, m[1], m[2]); continue; }
      if (inside && src[i] === '(') depth++;
      if (inside && src[i] === ')' && depth-- === 0) return i + 1;
      i++;
    }
    return i;
  }
  run(0, false);
  strings.sort(function (a, b) { return a.at - b.at; });
  return { code: code.join(''), text: text.join(''), strings: strings };
}
/** The span between the bracket that opens at or after `from` and its own closing one: [start, end], or null. */
function within(code, from, open, close) {
  var a = code.indexOf(open, from), depth = 0;
  for (var k = a; a >= 0 && k < code.length; k++) {
    if (code[k] === open) depth++;
    if (code[k] === close && --depth === 0) return [a + 1, k];
  }
  return null;
}
/** The strings of a part of a Swift source that a pattern of its code opens: null when the pattern is not there. */
function bodyOf(s, re, open, close) {
  var m = re.exec(s.code), w = m && within(s.code, m.index + m[0].length - 1, open, close);
  if (!w) return null;
  return { code: s.code.slice(w[0], w[1]), text: s.text.slice(w[0], w[1]), strings: s.strings.filter(function (x) { return x.at >= w[0] && x.end <= w[1]; }).map(function (x) { return x.value; }) };
}
/** The value of `static let <name> = <value>` in a Swift source, as it is written; null without it. */
function constant(tree, f, name) {
  var m = has(tree, f) && new RegExp('\\bstatic\\s+let\\s+' + name + '\\s*(?::\\s*\\w+\\s*)?=\\s*(.+)').exec(swift(tree[f]).text);
  return m ? m[1].trim() : null;
}

/* ---- the controls ---- */
/** A copy of the tree with one file's text changed (`from` a text or a pattern, `to` what takes its place); null when that changes nothing. */
function edit(f, from, to, tree) {
  var out = Object.assign({}, tree || TREE);
  out[f] = out[f].replace(from, to);
  return out[f] === (tree || TREE)[f] ? null : out;
}
/** A copy of the tree with the spec changed by fn(spec, its app target). */
function editSpec(fn) {
  var spec = specOf(TREE), before = JSON.stringify(spec);
  fn(spec, spec.targets.Hourglass);
  return JSON.stringify(spec) === before ? null : put(SPEC, JSON.stringify(spec));
}
/** A copy of the tree with a file added, or taken away (null). */
function put(f, text) { var out = Object.assign({}, TREE); if (text === null) delete out[f]; else out[f] = text; return out; }
/**
 * cases: [what, the changed copy, what the rule must say of it]. Each copy must be a change, and the rule must find in
 * it what it does not find in the real tree, and nothing else that is new.
 */
function controls(what, rule, cases) {
  var real = rule(TREE), missed = [];
  cases.forEach(function (c) {
    var got = c[1] === null ? [] : rule(c[1]).filter(function (p) { return real.indexOf(p) < 0; });
    if (c[1] === null) missed.push(c[0] + ' → the control changed nothing (what it changes is no longer there)');
    else if (!got.length || !got.every(function (p) { return c[2].test(p); })) missed.push(c[0] + ' → ' + (got.join('; ') || 'nothing found'));
  });
  check(missed.length === 0, '... and ' + what + ' must fail: ' + cases.map(function (c) { return c[0]; }).join('; ') + ' (control: ' + cases.length + ')', missed.join(' | '));
}
function rule(what, fn) { var p = fn(TREE); check(p.length === 0, what, p.join('; ')); }

/* ---- 1. the version, the build, the identifier: from the staging step, never from the spec ---- */
function versionProblem(derived, sw) {
  return 'hourglass-v' + derived === sw && /^\d+\.\d+\.\d+$/.test(derived) ? [] : ['the staging step says version ' + derived + ', sw.js says ' + sw];
}
var V = stage.version(), vp = versionProblem(V, WORKER.version);
check(vp.length === 0, 'the version the staging step finds is VERSION in sw.js without "hourglass-v": ' + V, vp.join('; '));
check(versionProblem(V, WORKER.version + '1').length === 1 && versionProblem(WORKER.version, WORKER.version).length === 1,
  '... and another number, or the whole of VERSION, must fail (control)');

var FROM_STAGING = 'build/Version.xcconfig';
function specOwn(tree) {
  var out = [], spec = specOf(tree), app = spec.targets.Hourglass, P = app.info.properties;
  if (!same(spec.configFiles, { Debug: FROM_STAGING, Release: FROM_STAGING })) out.push('configFiles is not ' + FROM_STAGING + ' for Debug and Release');
  if (P.CFBundleShortVersionString !== '$(MARKETING_VERSION)') out.push('CFBundleShortVersionString is "' + P.CFBundleShortVersionString + '"');
  if (P.CFBundleVersion !== '$(CURRENT_PROJECT_VERSION)') out.push('CFBundleVersion is "' + P.CFBundleVersion + '"');
  if (app.info.path !== 'build/Info.plist') out.push('Info.plist is written to ' + app.info.path);
  Object.keys(spec.targets).forEach(function (t) {
    var s = spec.targets[t].settings, id = s && s.base && s.base.PRODUCT_BUNDLE_IDENTIFIER;
    if (!/^\$\(HOURGLASS_BUNDLE_ID\)/.test(id || '')) out.push(t + '\'s PRODUCT_BUNDLE_IDENTIFIER is "' + id + '"');
  });
  eachKey(spec, function (k, v, at) {
    if (/^(?:MARKETING_VERSION|CURRENT_PROJECT_VERSION|HOURGLASS_BUNDLE_ID)\b|^bundleIdPrefix$|team|^PROVISIONING_PROFILE/i.test(k)) out.push(at + ' sets ' + k);
    if (k === 'PRODUCT_BUNDLE_IDENTIFIER' && !/^\$\(HOURGLASS_BUNDLE_ID\)(?:\.(?:tests|uitests|systemtests))?$/.test(v)) out.push(at + ' has the identifier "' + v + '"');
    if (k === 'CFBundleIdentifier' && v !== '$(PRODUCT_BUNDLE_IDENTIFIER)') out.push(at + ' has the identifier "' + v + '"');
  });
  texts(spec).forEach(function (t) { if (/\d+\.\d+\.\d+/.test(t)) out.push('the spec has the version "' + t + '"'); });
  // an identifier of somebody's own, anywhere in ios/ (the system's own apps may be named by a test)
  Object.keys(tree).filter(function (f) { return f.indexOf('ios/') === 0; }).forEach(function (f) {
    var all = f === SPEC ? texts(spec) : /\.swift$/.test(f) ? swift(tree[f]).strings.map(function (s) { return s.value; }) : [];
    all.forEach(function (t) { if (/^(?!com\.apple\.)(?:com|org|net|io|dev|me|app|co)\.[\w-]+\.[\w.-]+$/i.test(t)) out.push(f + ' has the identifier "' + t + '"'); });
    if (/\.(?:plist|xcconfig|entitlements)$/.test(f)) out.push(f + ' is in the repository: these come from the spec and the staging step');
  });
  return out;
}
rule('the spec takes version, build and bundle identifier from ' + FROM_STAGING + ', which the staging step writes, and holds none, and no team', specOwn);
controls('a spec', specOwn, [
  ['with a version typed', editSpec(function (s, a) { a.info.properties.CFBundleShortVersionString = V; }), /CFBundleShortVersionString is|has the version/],
  ['with a build typed', editSpec(function (s, a) { a.info.properties.CFBundleVersion = '42'; }), /CFBundleVersion is "42"/],
  ['with MARKETING_VERSION set', editSpec(function (s, a) { a.settings.base.MARKETING_VERSION = '1.26'; }), /sets MARKETING_VERSION/],
  ['with an identifier typed', editSpec(function (s) { s.targets.HourglassTests.settings.base.PRODUCT_BUNDLE_IDENTIFIER = 'org.example.glass'; }), /org\.example\.glass/],
  ['with an identifier in one configuration', editSpec(function (s, a) { a.settings.configs.Debug.PRODUCT_BUNDLE_IDENTIFIER = 'glass'; }), /identifier "glass"/],
  ['with a team', editSpec(function (s) { s.settings = { DEVELOPMENT_TEAM: 'X' }; }), /sets DEVELOPMENT_TEAM/],
  ['with its own settings file', editSpec(function (s) { s.configFiles.Release = 'release.xcconfig'; }), /configFiles is not/],
  ['beside a Swift source with an identifier', edit('ios/App/SettingsMirror.swift', '"hourglass.settings"', '"org.example.glass"'), /SettingsMirror\.swift has the identifier/],
  ['beside an Info.plist of its own', put('ios/App/Info.plist', '<plist/>'), /Info\.plist is in the repository/]
]);

/* ---- 2. the bundle: SHELL and LICENSE ---- */
var WANT = WORKER.shell.map(function (u) { return u === './' ? 'index.html' : u.replace(/^\.\//, ''); }).concat(['LICENSE'])
  .filter(function (f, i, a) { return a.indexOf(f) === i; }).sort();
/** What is wrong with a list of staged files, against the list there should be. */
function listProblems(got, want) {
  var out = [];
  got.forEach(function (f, i) {
    if (want.indexOf(f) < 0) out.push('more than SHELL and LICENSE: ' + f);
    if (got.indexOf(f) !== i) out.push('twice: ' + f);
    if (/^(?:lab|docs|tools|ios|\.github|icons\/splash)\/|^sw\.js$/.test(f)) out.push('not for the app: ' + f);
  });
  want.forEach(function (f) { if (got.indexOf(f) < 0) out.push('not staged: ' + f); });
  return out;
}
var LIST = stage.list(), lp = listProblems(LIST, WANT);
check(lp.length === 0 && LIST.length > 40, 'the staging step\'s list is SHELL and LICENSE: ' + LIST.length + ' files, nothing of lab/, docs/ or tools/', lp.join('; '));
var l1 = listProblems(LIST.concat(['icons/extra.png']), WANT), l2 = listProblems(LIST.concat(['lab/sand/index.html']), WANT.concat(['lab/sand/index.html'])),
    l3 = listProblems(LIST.filter(function (f) { return f !== 'realsand/boot.mjs'; }), WANT), l4 = listProblems(LIST.concat(['app.js']), WANT);
check(l1.length === 1 && /more than.*extra\.png/.test(l1[0]) && l2.length === 1 && /not for the app: lab/.test(l2[0]) && l3.length === 1 && /not staged: realsand\/boot\.mjs/.test(l3[0]) && l4.length === 1 && /twice/.test(l4[0]),
  '... and a list with one file more, with a lab file that SHELL names too, with one file less, and with one twice must fail (control)', [l1, l2, l3, l4].map(function (l) { return l.join(', '); }).join(' | '));

/** What is wrong with a staged folder, against the files of the tree it was staged from. */
function stagedProblems(dir, root, want) {
  var got = walk(dir);
  return listProblems(got, want).concat(got.filter(function (f) {
    return want.indexOf(f) >= 0 && !fs.readFileSync(path.join(dir, f)).equals(fs.readFileSync(path.join(root, f)));
  }).map(function (f) { return 'not the same bytes: ' + f; }));
}
/** Version.xcconfig as { NAME: value }. */
function settingsOf(text) {
  var out = {};
  text.split('\n').forEach(function (l) { var m = /^(\w+) = (.*)$/.exec(l); if (m) out[m[1]] = m[2]; else if (l && !/^\/\//.test(l)) out['?'] = l; });
  return out;
}
function runStage(args) { return cp.spawnSync(process.execPath, [STAGE].concat(args), { encoding: 'utf8' }); }

var TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'hourglass-ios-'));
try {
  var out = path.join(TMP, 'build'), web = path.join(out, 'web');
  fs.mkdirSync(path.join(web, 'old'), { recursive: true });
  fs.writeFileSync(path.join(web, 'old', 'left.js'), 'from an earlier staging');
  var r = runStage(['--out', out]), sp = r.status === 0 ? stagedProblems(web, ROOT, WANT) : ['exit ' + r.status + ': ' + r.stderr.trim()];
  var size = WANT.reduce(function (n, f) { return n + fs.statSync(path.join(ROOT, f)).size; }, 0);
  check(sp.length === 0 && r.stdout.indexOf('staged ' + WANT.length + ' files') === 0 && r.stdout.indexOf(size.toLocaleString('en-US') + ' bytes') > 0,
    'a real staging holds exactly those files, byte for byte, with nothing left of an earlier one, and says their count and size', sp.join('; ') || r.stdout.split('\n')[0].replace(/, into .*/, ''));
  var set1 = settingsOf(fs.readFileSync(path.join(out, 'Version.xcconfig'), 'utf8'));
  runStage(['--out', out, '--build', '42', '--bundle-id', 'made.up.identifier']);
  var set2 = settingsOf(fs.readFileSync(path.join(out, 'Version.xcconfig'), 'utf8'));
  check(same(set1, { MARKETING_VERSION: V, CURRENT_PROJECT_VERSION: '1', HOURGLASS_BUNDLE_ID: 'hourglass.unsigned.build' }) &&
        same(set2, { MARKETING_VERSION: V, CURRENT_PROJECT_VERSION: '42', HOURGLASS_BUNDLE_ID: 'made.up.identifier' }),
    '... and it writes the three values the project is built with, the build and the identifier as they are given', JSON.stringify(set2));
  fs.writeFileSync(path.join(web, 'sw.js'), '');
  fs.appendFileSync(path.join(web, 'app.js'), ' ');
  fs.unlinkSync(path.join(web, 'LICENSE'));
  var s1 = stagedProblems(web, ROOT, WANT);
  check(s1.length === 4 && /sw\.js/.test(s1[0] + s1[1]) && s1[2] === 'not staged: LICENSE' && s1[3] === 'not the same bytes: app.js',
    '... and a staged folder with sw.js in it, a byte more in app.js and no LICENSE must fail (control)', s1.join('; '));

  // a made-up tree: whole, then with a path of SHELL that is not there, and with one that leaves the tree
  var made = path.join(TMP, 'made'), mk = function (shell, v) { fs.writeFileSync(path.join(made, 'sw.js'), 'var VERSION = \'' + v + '\', SHELL = ' + JSON.stringify(shell) + ';\n'); };
  var attempt = function (o) { try { return stage.stage(Object.assign({ root: made }, o)); } catch (e) { return String(e.message); } };
  fs.mkdirSync(path.join(made, 'a'), { recursive: true });
  ['index.html', 'a/b.js', 'LICENSE', 'unnamed.js'].forEach(function (f) { fs.writeFileSync(path.join(made, f), f); });
  mk(['./', './index.html', './a/b.js', './LICENSE'], 'hourglass-v1.2.3');
  var whole = attempt(), at = path.join(made, 'ios', 'build', 'web');
  mk(['./', './a/b.js', './a/gone.js'], 'hourglass-v1.2.3');
  var gone = attempt(), after = walk(at).join();
  mk(['./', './a'], 'hourglass-v1.2.3'); var folder = attempt();
  mk(['./', '../outside.js'], 'hourglass-v1.2.3'); var leaves = attempt();
  mk(['./'], '1.2.3'); var noVersion = attempt();
  mk(['./'], 'hourglass-v1.2.3');
  var badBuild = attempt({ build: '1\nX = 2' }), badId = attempt({ bundleId: 'a.b // c' }), badWord = runStage(['--builds', '2']);
  check(whole.version === '1.2.3' && whole.files.join() === 'index.html,a/b.js,LICENSE' && after === 'LICENSE,a/b.js,index.html' && /not in the tree: a\/gone\.js$/.test(gone) && /not in the tree: a$/.test(folder) &&
        /"\.\.\/outside\.js"/.test(leaves) && /VERSION in sw\.js is "1\.2\.3"/.test(noVersion) && /not a build number/.test(badBuild) && /not a bundle identifier/.test(badId) && badWord.status === 2,
    'the staging step stages LICENSE once where SHELL names it too; it stops, with what it staged before left as it was, at a path that is missing, a folder, a path that leaves the tree, ' +
    'a VERSION of another form, a build number or an identifier that is none, and an option it does not know (control)',
    [gone, folder, leaves, noVersion, badBuild.split('\n')[0], badId, 'exit ' + badWord.status].join(' | '));
  // the command itself: a copy of the tool in a tree that lacks a file ends with an error
  fs.mkdirSync(path.join(made, 'tools', 'ios'), { recursive: true });
  fs.copyFileSync(STAGE, path.join(made, 'tools', 'ios', 'stage.js'));
  mk(['./', './gone.js'], 'hourglass-v1.2.3');
  var cmd = cp.spawnSync(process.execPath, [path.join(made, 'tools', 'ios', 'stage.js')], { encoding: 'utf8' });
  check(cmd.status === 1 && /not in the tree: gone\.js/.test(cmd.stderr), '... and the command then ends with an error and exit 1 (control)', 'exit ' + cmd.status + ': ' + cmd.stderr.trim());
} finally {
  fs.rmSync(TMP, { recursive: true, force: true });
}

var FILES_SWIFT = 'ios/App/WebFiles.swift';
function folderProblems(tree) {
  var out = [], src = specOf(tree).targets.Hourglass.sources, webs = src.filter(function (s) { return /^build\b/.test(s.path); });
  if (webs.length !== 1 || !same(webs[0], { path: 'build/web', type: 'folder', buildPhase: 'resources' })) out.push('the spec does not add build/web as a folder of resources: ' + JSON.stringify(webs));
  if (!src.some(function (s) { return same(s, { path: 'App' }); })) out.push('the spec does not take the whole of ios/App');
  if (src.length !== 2) out.push('the app has ' + src.length + ' sources, not App and build/web alone');
  if (!/\.appendingPathComponent\("web", isDirectory: true\)/.test(swift(tree[FILES_SWIFT]).text)) out.push(FILES_SWIFT + ' does not look in the folder "web"');
  return out;
}
rule('the spec puts the staged folder in the app as "web", its tree kept, where WebFiles.swift looks for it', folderProblems);
controls('a spec', folderProblems, [
  ['that takes the files as a group', editSpec(function (s, a) { delete a.sources[1].type; }), /build\/web as a folder/],
  ['without the folder', editSpec(function (s, a) { a.sources.pop(); }), /build\/web as a folder|has 1 sources/],
  ['with a file of the web app besides', editSpec(function (s, a) { a.sources.push({ path: '../app.js' }); }), /has 3 sources/],
  ['beside a Swift source that looks elsewhere', edit(FILES_SWIFT, '"web", isDirectory', '"www", isDirectory'), /the folder "web"/]
]);

/* ---- 3. the bridge ---- */
var MESSAGE = 'ios/App/PageMessage.swift', SESSION = 'ios/App/GlassSession.swift', CALL = 'ios/App/PageCall.swift', MODE = 'ios/App/NativeMode.swift', BRIDGE = 'ios/App/Bridge.swift', LOOK = 'ios/App/Look.swift';
/** The keys of the object literal whose bracket opens at or after `from`, its own only: [{ key, value, at, end }], the value as code, and where it stands. */
function keysAt(code, from) {
  var w = within(code, from, '{', '}'), out = [], depth = 0, a, k, m;
  if (!w) return out;
  for (a = k = w[0]; k <= w[1]; k++) {
    if (k === w[1] || (code[k] === ',' && !depth)) {
      if ((m = /^\s*(\w+)\s*:/.exec(code.slice(a, k)))) out.push({ key: m[1], value: code.slice(a + m[0].length, k).trim(), at: a + m[0].length, end: k });
      a = k + 1;
    } else if (/[({[]/.test(code[k])) depth++;
    else if (/[)}\]]/.test(code[k])) depth--;
  }
  return out;
}
function names(list) { return list.map(function (x) { return x.key; }); }
function once(list) { return list.filter(function (x, i, a) { return a.indexOf(x) === i; }); }
// the words sent as values, as the contract has them (bridge design 4.1 and 4.3), and the Swift enum that reads each
var WORDS = {
  'session.state': { words: ['done', 'idle', 'paused', 'running'], file: SESSION, name: 'State' },
  'session.phases.kind': { words: ['long', 'rest', 'work'], file: SESSION, name: 'Kind' },
  'look.look': { words: ['dark', 'light'], file: LOOK, name: 'Name' }
};
/** The words a stretch of app.js has in quotes. */
function quoted(src, a, b) { return (src.slice(a, b).match(/'\w+'|"\w+"/g) || []).map(function (x) { return x.slice(1, -1); }); }
/** The words the page's timer has as its state: what it begins with, what setState() is given, what T.state is set to or compared with. */
function stateWords(src, code) {
  var out = [], t = /\bvar T\s*=\s*(?=\{)/.exec(code), re = /(?<![.\w$])setState(?=\()|\bT\.state\s*(?:[!=]==?|=)\s*/g, m, w;
  if (t) keysAt(code, t.index).forEach(function (k) { if (k.key === 'state') out = quoted(src, k.at, k.end); });
  while ((m = re.exec(code))) {
    if (m[0] === 'setState') { w = within(code, m.index, '(', ')'); out = out.concat(quoted(src, w[0], w[1])); }
    else if ((w = /^(['"])(\w+)\1/.exec(src.slice(m.index + m[0].length)))) out.push(w[2]);
  }
  return once(out).sort();
}
/**
 * The page's side, read from app.js: { types, fields, words, calls, handler, contract, reads, problems }. `fields` are kept
 * by where they stand: '*' those of every message, 'session' the session's own, 'session.phases' those of an entry of its
 * phases. `words` are the values of WORDS the same way; one whose field is not sent is left out (the fields then say so).
 */
function pageSide(src) {
  var code = blank(src).code, out = { types: [], fields: { '*': [] }, words: {}, calls: [], problems: [] }, m, re = /(?<![.\w$])(function\s+)?tell\s*\(/g;
  function sent(where, list) { out.fields[where] = once((out.fields[where] || []).concat(list)); }
  while ((m = re.exec(code))) {
    if (m[1]) {
      // tell() itself: what it puts in every message
      var own = within(code, m.index, '{', '}'), set = /\bmsg\.(\w+)\s*=/g, k;
      while (own && (k = set.exec(code.slice(own[0], own[1])))) sent('*', [k[1]]);
      continue;
    }
    var arg = m.index + m[0].length, t = /^\s*(['"])(\w+)\1\s*,\s*/.exec(src.slice(arg));
    if (!t) { out.problems.push('app.js line ' + src.slice(0, arg).split('\n').length + ': a message whose type this check cannot read'); continue; }
    out.types.push(t[2]);
    // its fields: those of the object given, or of the name given, as the function around it fills it; and what a field
    // that is itself a name is filled with, in a place of its own (type.field)
    var rest = arg + t[0].length, begin = code.lastIndexOf('\n  function ', arg), around = code.slice(begin, rest), word = /^(\w+)\s*\)/.exec(code.slice(rest));
    var filled = function (v, where) {
      var fill = new RegExp('(?<![.\\w$])' + v + '(?:\\s*=\\s*(?=\\{)|\\.push\\(\\s*(?=\\{)|\\.(\\w+)\\s*=(?!=))', 'g'), g;
      while ((g = fill.exec(around))) {
        if (g[1]) { sent(where, [g[1]]); continue; }
        var keys = keysAt(code, begin + g.index + g[0].length);
        sent(where, names(keys));
        keys.forEach(function (f) { if (where + '.' + f.key === 'session.phases.kind') out.words[where + '.' + f.key] = once(quoted(src, f.at, f.end)).sort(); });
      }
    };
    sent(t[2], []);
    if (word) { filled(word[1], t[2]); continue; }
    keysAt(code, rest).forEach(function (f) {
      sent(t[2], [f.key]);
      if (/^\w+$/.test(f.value)) filled(f.value, t[2] + '.' + f.key);
      // a word that is a name here: the timer's state as it is, and a look the page has colours for
      if (t[2] + '.' + f.key === 'session.state') {
        if (f.value === 'state' && (around.match(/(?<![.\w$])state\s*=(?!=)/g) || []).length === 1 && /\bvar state = T\.state[,;]/.test(around)) out.words['session.state'] = stateWords(src, code);
        else out.problems.push('app.js sends a state that is not the timer\'s own as it is: ' + src.slice(f.at, f.end).trim());
      }
      if (t[2] + '.' + f.key === 'look.look') {
        var page = /\bvar LOOK_PAGE\s*=\s*(?=\{)/.exec(code);
        if (page && f.value === 'look' && code.indexOf('LOOK_PAGE[look]', rest) > 0) out.words['look.look'] = names(keysAt(code, page.index)).sort();
        else out.problems.push('app.js sends a look that is not a key of LOOK_PAGE as it is: ' + src.slice(f.at, f.end).trim());
      }
    });
  }
  if (code.split('shellPort.postMessage(').length !== 2) out.problems.push('app.js posts to the shell in another place than tell()');
  out.handler = (/\bmessageHandlers\.(\w+)/.exec(code) || [])[1];
  out.contract = +(/\bvar CONTRACT\s*=\s*(\d+)/.exec(code) || [])[1];
  var shell = /\bwindow\.Hourglass\.shell\s*=\s*(?=\{)/.exec(code);
  if (shell) out.calls = names(keysAt(code, shell.index)); else out.problems.push('app.js makes no window.Hourglass.shell');
  var rn = /\bfunction readNative\s*\(\s*\)\s*\{/.exec(code), rb = rn && within(code, rn.index, '{', '}');
  out.reads = once((rb ? code.slice(rb[0], rb[1]).match(/(?<![.\w$])o\.\w+/g) || [] : []).map(function (x) { return x.slice(2); })).sort();
  return out;
}
/** The words of `enum <name>: String { case ... }` in a Swift source, sorted; null when there is none this check can read. */
function enumWords(tree, f, name) {
  var b = bodyOf(swift(tree[f]), new RegExp('\\benum\\s+' + name + '\\s*:\\s*String\\s*\\{'), '{', '}'), out = [];
  if (!b) return null;
  b.text.split('\n').forEach(function (l) {
    if (!l.trim() || !out) return;
    var m = /^\s*case\s+(.+?)\s*$/.exec(l);
    if (!m) { out = null; return; }
    m[1].split(/\s*,\s*/).forEach(function (c) { var w = /^(\w+)(?:\s*=\s*"([^"]*)")?$/.exec(c); if (!w) out = null; else if (out) out.push(w[2] === undefined ? w[1] : w[2]); });
  });
  return out && out.sort();
}
/**
 * The fields the shell reads of a message, kept as pageSide keeps them, into out.types, out.fields and out.problems:
 * '*' what PageMessage.read looks at before it knows the type; then for each case what stands in it, and in the function
 * or the init the message is handed to. message["x"] is a field of the message; entry["x"] is one of an entry of the
 * list that `entry` is found to come from. A field read anywhere else in the two files is a problem.
 */
function shellFields(tree, out) {
  var msg = swift(tree[MESSAGE]), files = [msg, swift(tree[SESSION])], ANY = /(\w+)\["(\w+)"\]/g, seen = {}, told = 0, all = 0;
  function add(where, f) { out.fields[where] = once((out.fields[where] || []).concat([f])); }
  /** The field of the message a name in this body comes from: `entry = item as?`, `for item in list`, `list = message["phases"]`. */
  function origin(b, name) {
    for (var hop = 0; hop < 6; hop++) {
      var field = new RegExp('\\b' + name + '\\s*=\\s*message\\["(\\w+)"\\]').exec(b.text);
      if (field) return field[1];
      var from = new RegExp('\\bfor\\s+' + name + '\\s+in\\s+(\\w+)|\\b' + name + '\\s*=\\s*(\\w+)\\s+as\\?').exec(b.code);
      if (!from) return null;
      name = from[1] || from[2];
    }
    return null;
  }
  function reads(b, type) {
    var m, re = new RegExp(ANY.source, 'g'), from;
    while ((m = re.exec(b.text))) {
      told++;
      if (m[1] === 'message') { add(type, m[2]); continue; }
      from = origin(b, m[1]);
      if (from && type !== '*') add(type + '.' + from, m[2]); else out.problems.push('the shell reads ' + m[0] + ', and this check cannot tell of which message');
    }
  }
  var fn = bodyOf(msg, /\bfunc\s+read\s*\([^)]*\)[^{]*\{/, '{', '}'), at = fn ? fn.code.search(/\bswitch\s+type\s*\{/) : -1, sw = at < 0 ? null : within(fn.code, at, '{', '}');
  if (!sw) { out.problems.push(MESSAGE + ' has no switch over the type'); return; }
  reads({ code: fn.code.slice(0, at), text: fn.text.slice(0, at) }, '*');
  var labels = [], re = /\bcase\s+((?:"\w+"\s*,?\s*)+):|\bdefault\s*:/g, text = fn.text.slice(sw[0], sw[1]), code = fn.code.slice(sw[0], sw[1]), m;
  while ((m = re.exec(text))) labels.push({ types: m[1] ? m[1].match(/\w+/g) : [], from: m.index, to: m.index + m[0].length });
  labels.forEach(function (l, i) {
    var end = i + 1 < labels.length ? labels[i + 1].from : text.length, part = { code: code.slice(l.to, end), text: text.slice(l.to, end) }, handed = /\b(\w+)\((?:message: )?message\)/g, h;
    var bodies = [part];
    while ((h = handed.exec(part.code))) {
      var body = bodyOf(msg, new RegExp('\\bfunc\\s+' + h[1] + '\\s*\\([^)]*\\)[^{]*\\{'), '{', '}') ||
                 (new RegExp('\\bstruct\\s+' + h[1] + '\\b').test(files[1].code) ? bodyOf(files[1], /\binit\?\(message:[^)]*\)\s*\{/, '{', '}') : null);
      if (body) bodies.push(body); else out.problems.push(MESSAGE + ' hands a message to ' + h[1] + ', which this check cannot find');
    }
    out.types = out.types.concat(l.types);
    bodies.forEach(function (b) {
      var before = told;
      l.types.forEach(function (t) { told = before; reads(b, t); });
      if (seen[b.text]) told = before;                                       // (one function for two cases is counted once)
      seen[b.text] = true;
    });
  });
  files.forEach(function (s) { all += (s.text.match(ANY) || []).length; });
  if (all !== told) out.problems.push('the shell reads ' + all + ' fields, ' + (all - told) + ' of them where this check cannot tell of which message');
}
/** The shell's side, read from the Swift sources: the same names. */
function shellSide(tree) {
  var out = { types: [], fields: {}, words: {}, problems: [] }, call = swift(tree[CALL]), mode = swift(tree[MODE]), m, re;
  shellFields(tree, out);
  Object.keys(WORDS).forEach(function (w) { out.words[w] = enumWords(tree, WORDS[w].file, WORDS[w].name); });
  var fn = bodyOf(call, /\bvar\s+function\s*:\s*String\s*\{/, '{', '}');
  out.calls = (fn ? fn.strings : []).map(function (s) {
    var c = /^(\w+)\((?:\\\(\w+\))?\)$/.exec(s);
    if (!c) out.problems.push(CALL + ': a call this check cannot read, "' + s + '"');
    return c ? c[1] : null;
  }).filter(Boolean);
  if (!call.strings.some(function (s) { return s.value === 'window.Hourglass && window.Hourglass.shell ? window.Hourglass.shell.'; })) out.problems.push(CALL + ' does not call window.Hourglass.shell, guarded');
  // every script the shell runs in the page is one of those two
  swiftFiles(tree, 'ios/App/').forEach(function (f) {
    var code = swift(tree[f]).code, js = /\b(evaluateJavaScript|callAsyncJavaScript|WKUserScript)\s*\(\s*([^,)]*)/g, j;
    while ((j = js.exec(code))) if (f !== BRIDGE || !/^(?:call\.script|source: source)$/.test(j[2].trim())) out.problems.push(f + ' runs another script in the page: ' + j[1] + '(' + j[2]);
  });
  if (!/\bcontroller\.add\(self, name: Bridge\.handlerName\)/.test(swift(tree[BRIDGE]).code)) out.problems.push(BRIDGE + ' does not add its handler by handlerName');
  out.handler = (/^"(\w+)"$/.exec(constant(tree, BRIDGE, 'handlerName') || '') || [])[1];
  out.contract = +constant(tree, MODE, 'contract');
  var obj = bodyOf(mode, /\bvar\s+object\s*:[^=]*=\s*\[/, '[', ']');
  out.reads = [];
  if (obj) { re = /"(\w+)"\s*:/g; while ((m = re.exec(obj.text))) out.reads.push(m[1]); }
  re = /\bobject\["(\w+)"\]\s*=/g; while ((m = re.exec(mode.text))) out.reads.push(m[1]);
  out.reads.sort();
  if (!mode.strings.some(function (s) { return s.value === 'window.HourglassNative = Object.freeze('; })) out.problems.push(MODE + ' does not set window.HourglassNative');
  return out;
}
function bridgeProblems(tree) {
  var page = pageSide(tree['app.js']), shell = shellSide(tree), out = page.problems.concat(shell.problems);
  if (page.types.length < 4) out.push('app.js posts ' + page.types.length + ' messages, not the four of the contract');
  if (!shell.calls.length) out.push(CALL + ' has no call this check can find');
  page.types.forEach(function (t) { if (shell.types.indexOf(t) < 0) out.push('app.js posts "' + t + '", which ' + MESSAGE + ' does not read'); });
  // one way only: the page may send a new field that this shell does not read (bridge design 2)
  Object.keys(shell.fields).forEach(function (w) {
    var type = w.split('.')[0], sent = (page.fields[w] || []).concat(w.indexOf('.') < 0 ? page.fields['*'] : []), of = w === '*' ? 'every message' : w === type ? w : 'an entry of ' + w;
    if (type !== '*' && page.types.indexOf(type) < 0) return;                // (a message app.js does not post)
    shell.fields[w].forEach(function (f) { if (sent.indexOf(f) < 0) out.push('the shell reads the field "' + f + '" of ' + of + ', which app.js does not send there'); });
  });
  Object.keys(WORDS).forEach(function (w) {
    var want = WORDS[w].words;
    if (!shell.words[w]) out.push(WORDS[w].file + ' has no enum ' + WORDS[w].name + ' this check can read');
    else if (!same(shell.words[w], want)) out.push('the shell knows the words ' + shell.words[w].join(', ') + ' for ' + w + ', the contract ' + want.join(', '));
    if (page.words[w] && !same(page.words[w], want)) out.push('app.js has the words ' + page.words[w].join(', ') + ' for ' + w + ', the contract ' + want.join(', '));
  });
  shell.calls.forEach(function (c) { if (page.calls.indexOf(c) < 0) out.push(CALL + ' calls ' + c + '(), which window.Hourglass.shell in app.js does not have'); });
  if (!page.handler || page.handler !== shell.handler) out.push('the handler is "' + shell.handler + '" in the shell, and app.js looks for "' + page.handler + '"');
  if (!page.contract || page.contract !== shell.contract) out.push('the contract is ' + shell.contract + ' in the shell and ' + page.contract + ' in app.js');
  if (!page.reads.length || !same(page.reads, shell.reads)) out.push('window.HourglassNative has ' + shell.reads.join(', ') + '; app.js reads ' + page.reads.join(', '));
  return out;
}
var PAGE = pageSide(TREE['app.js']), SHELLS = shellSide(TREE);
rule('the bridge: the messages app.js posts (' + PAGE.types.join(', ') + ') are read by the shell, with fields the page sends in that message (' + texts(SHELLS.fields).length + ' read) and the contract\'s words for ' + Object.keys(PAGE.words).join(', ') + '; the shell\'s calls (' + SHELLS.calls.join(', ') +
  ') are functions of window.Hourglass.shell; the native mode object has the fields the page reads (' + PAGE.reads.join(', ') + '); handler "' + PAGE.handler + '" and contract ' + PAGE.contract + ' on both sides', bridgeProblems);
controls('one side changed alone', bridgeProblems, [
  ['a message renamed in app.js', edit('app.js', "tell('look',", "tell('theme',"), /posts "theme"/],
  ['a message renamed in Swift', edit(MESSAGE, 'case "buzz":', 'case "tap":'), /posts "buzz"/],
  ['a message named in a Swift comment only', edit(MESSAGE, 'case "settings":', 'case "other": // case "settings":'), /posts "settings"/],
  ['a message the shell has not', edit('app.js', "tell('settings',", "tell('extra', {}); tell('settings',"), /posts "extra"/],
  ['a type that is no plain word', edit('app.js', "tell('look',", 'tell(look,'), /cannot read|posts 3 messages|the field "(?:look|background)"/],
  ['a message past tell()', edit('app.js', "tell('look',", "shellPort.postMessage({ type: 'look' }); tell('look',"), /another place than tell/],
  ['a field renamed in app.js', edit('app.js', "{ json: keptText }", "{ text: keptText }"), /the field "json"/],
  ['a field of a phase renamed in app.js', edit('app.js', "phases.push({ kind:", "phases.push({ sort:"), /the field "kind" of an entry of session\.phases/],
  ['the session\'s end renamed in app.js, though a phase has one of that name', edit('app.js', 'endsAt: going ?', 'endsOn: going ?'), /^the shell reads the field "endsAt" of session,/],
  ['a phase\'s end renamed in app.js, though the session has one of that name', edit('app.js', /endsAt: Math\.round\(T\.lastTick \+ list/, 'endsOn: Math.round(T.lastTick + list'), /^the shell reads the field "endsAt" of an entry of session\.phases,/],
  ['the list of phases renamed in app.js', edit('app.js', 'phases: phases', 'parts: phases'), /of session,|of an entry of session\.phases,/],
  ['the session\'s end read by the name of a buzz\'s', edit(SESSION, /message\["endsAt"\]/g, 'message["endAt"]'), /^the shell reads the field "endAt" of session,/],
  ['a phase\'s end read by the name of the session\'s time', edit(SESSION, 'entry["endsAt"]', 'entry["at"]'), /^the shell reads the field "at" of an entry of session\.phases,/],
  ['a buzz\'s end read by the name of the session\'s', edit(MESSAGE, 'message["endAt"]', 'message["endsAt"]'), /^the shell reads the field "endsAt" of buzz,/],
  ['a field read past the cases', edit(MESSAGE, 'private static func readBuzz', 'static func at(_ message: [String: Any]) -> Any? { return message["at"] }\n    private static func readBuzz'), /cannot tell of which message/],
  ['a field renamed in Swift', edit(SESSION, 'message["held"]', 'message["still"]'), /the field "still"/],
  ['a call renamed in app.js', edit('app.js', 'shell = { wentAway: wentAway', 'shell = { goneAway: wentAway'), /calls wentAway\(\)/],
  ['a call renamed in Swift', edit(CALL, '"cameBack()"', '"isBack()"'), /calls isBack\(\)/],
  ['a call with an argument renamed in Swift', edit(CALL, '"endSignalled(', '"endTold('), /calls endTold\(\)/],
  ['a script past PageCall', edit(BRIDGE, 'evaluateJavaScript(call.script)', 'evaluateJavaScript("window.Hourglass.shell.cameBack()")'), /another script/],
  ['a user script past NativeMode', edit(BRIDGE, 'WKUserScript(source: source,', 'WKUserScript(source: Bridge.other,'), /another script/],
  ['window.Hourglass.shell renamed in app.js', edit('app.js', 'window.Hourglass.shell = {', 'window.Hourglass.app = {'), /makes no window\.Hourglass\.shell|does not have/],
  ['the handler renamed in Swift', edit(BRIDGE, 'handlerName = "hourglass"', 'handlerName = "glass"'), /the handler is "glass"/],
  ['the contract\'s version raised in app.js', edit('app.js', /var CONTRACT = \d+/, 'var CONTRACT = 99'), /the contract is/],
  ['a field of the native mode object renamed in Swift', edit(MODE, '"platform": ', '"system": '), /HourglassNative has/],
  ['a field of it left out', edit(MODE, 'object["settings"] = settings', '_ = settings'), /HourglassNative has/],
  ['a state renamed in Swift', edit(SESSION, 'case paused', 'case paused = "stopped"'), /^the shell knows the words .*stopped.* for session\.state/],
  ['a kind of phase renamed in Swift', edit(SESSION, 'case long', 'case long = "longrest"'), /^the shell knows the words longrest.* for session\.phases\.kind/],
  ['a look renamed in Swift', edit(LOOK, 'case light', 'case light = "bright"'), /^the shell knows the words bright.* for look\.look/],
  ['a state renamed in app.js', edit('app.js', "setState('paused')", "setState('stopped')"), /^app\.js has the words .*stopped.* for session\.state/],
  ['a state changed as app.js sends it', edit('app.js', 'state: state, held:', "state: state === 'paused' ? 'stopped' : state, held:"), /^app\.js sends a state that is not/],
  ['a kind of phase renamed in app.js', edit('app.js', "? 'long' : 'rest'", "? 'longrest' : 'rest'"), /^app\.js has the words longrest.* for session\.phases\.kind/],
  ['a look renamed in app.js', edit('app.js', "light: ['#f3f0ea'", "bright: ['#f3f0ea'"), /^app\.js has the words bright.* for look\.look/]
]);
var newer = edit('app.js', 'remainingMs: Math.round(', 'pace: 1, remainingMs: Math.round(');
check(newer !== null && pageSide(newer['app.js']).fields.session.indexOf('pace') >= 0 && same(bridgeProblems(newer), bridgeProblems(TREE)),
  '... and a field more in app.js, which a shell leaves alone, is no fault (control)', newer ? bridgeProblems(newer).join('; ') : 'the control changed nothing');

/* ---- 3b. the shell's one user script, and the safe areas, which are the page's own work ---- */
/** The one user script is the native mode object, set before the page's scripts: how Bridge.swift adds it, as code. */
var ONLY_SCRIPT = /\bguard let source = NativeMode\.current\(settings: settings\.kept\)\.script else \{ return \}\s*controller\.addUserScript\(WKUserScript\(source: source, injectionTime: \.atDocumentStart, forMainFrameOnly: true\)\)/;
function userScriptProblems(tree) {
  var out = [];
  swiftFiles(tree, 'ios/App/').forEach(function (f) {
    var code = swift(tree[f]).code, own = f === BRIDGE ? 1 : 0;
    if (own && !ONLY_SCRIPT.test(code)) out.push(BRIDGE + ' does not add the native mode object as a user script at the document\'s start');
    ['addUserScript', 'WKUserScript'].forEach(function (w) {
      var n = (code.match(new RegExp('\\b' + w + '\\b', 'g')) || []).length;
      if (n > own) out.push(f + ' has ' + w + ' ' + n + ' times, not ' + own + ': the shell adds no other user script than the native mode one');
    });
  });
  return out;
}
rule('the shell adds one user script to the page, the native mode object at the document\'s start, and no other', userScriptProblems);
var ADDS = '        controller.addUserScript(WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: true))\n';
controls('a shell', userScriptProblems, [
  ['with a second user script', edit(BRIDGE, ADDS, ADDS + ADDS.replace('Start', 'End')), /no other user script/],
  ['with one made elsewhere', edit(BRIDGE, ADDS, ADDS + '        controller.addUserScript(more)\n'), /addUserScript 2 times/],
  ['with one in another file', put('ios/App/More.swift', 'import WebKit\nfunc more(_ controller: WKUserContentController, _ script: WKUserScript) { controller.addUserScript(script) }\n'), /^ios\/App\/More\.swift has/],
  ['whose one script is not the native mode object', edit(BRIDGE, 'NativeMode.current(settings: settings.kept).script', 'settings.kept'), /does not add the native mode object/],
  ['whose one script comes too late', edit(BRIDGE, 'injectionTime: .atDocumentStart', 'injectionTime: .atDocumentEnd'), /does not add the native mode object/]
]);

/**
 * The shell tells the page nothing of its safe areas (#145): the page it carries must watch them by itself, as it does
 * from release 1.26.1. Read as text here; tools/test/app-mode.test.js (SAFE) and the app's unit tests see the glass move.
 */
function safeProblems(tree) {
  var out = [], app = tree['app.js'];
  if ((tree['index.html'].replace(/<!--[\s\S]*?-->/g, '').match(/<div id="safe"/g) || []).length !== 1) out.push('index.html has no one element #safe');
  var css = /(?:^|\n)#safe \{([^}]*)\}/.exec(tree['styles.css']);
  if (!css || !/\bpadding: var\(--sat\) var\(--sar\) var\(--sab\) var\(--sal\);/.test(css[1]) || !/\bwidth: 0; height: 0;/.test(css[1])) out.push('styles.css does not give #safe the safe areas as its padding, and no size of its own');
  if (!/\n  if \(window\.ResizeObserver\) new ResizeObserver\(safeMoved\)\.observe\(\$\('safe'\), \{ box: 'border-box' \}\);/.test(app)) out.push('app.js does not watch the border box of #safe');
  if (!/\n  function safeMoved\(\) \{[^\n]*\bqueueLayout\(\);[^\n]*\}/.test(app)) out.push('app.js does not measure again when #safe changes');
  return out;
}
rule('the safe areas: the page the app carries watches them by itself: it has #safe, with them as its padding, watches its border box and measures again when that changes', safeProblems);
controls('a page', safeProblems, [
  ['with the element renamed in index.html', edit('index.html', 'id="safe"', 'id="insets"'), /index\.html has no/],
  ['whose styles.css has lost its padding', edit('styles.css', 'padding: var(--sat) var(--sar) var(--sab) var(--sal);', ''), /styles\.css does not/],
  ['whose watch is commented out in app.js', edit('app.js', 'if (window.ResizeObserver) new ResizeObserver(safeMoved)', '// if (window.ResizeObserver) new ResizeObserver(safeMoved)'), /does not watch the border box/],
  ['that watches the content box, which is always empty', edit('app.js', "observe($('safe'), { box: 'border-box' })", "observe($('safe'))"), /does not watch the border box/],
  ['that watches and measures nothing', edit('app.js', /\n  function safeMoved\(\) \{[^\n]*/, '\n  function safeMoved() { }'), /does not measure again/]
]);

/* ---- 4. the licences ---- */
// each notice's text, its white space made single spaces, as release 1.26.0 has it: a licence is not edited
var NOTICE = [
  { heading: 'Smoosh: MIT License', line: 'Copyright (c) 2024 Alex Birch & Erik Sombroek', hash: '4b32a3a2be9e117bbb17701f6b8bebda19e87a7d4353c6b0f379ba886ef3dcee' },
  { heading: 'EA PB-MPM: BSD-3-Clause', line: 'Copyright (c) 2024 Electronic Arts Inc. All rights reserved.', hash: '305207e0c14a387909631eb2ab57e5937da212cf1d1581eb2dcc40953855d392' }
];
function noticeProblems(tree) {
  var out = [], re = /^## +(.+?) *\n+```[^\n]*\n([\s\S]*?)\n```/gm, m, got = {};
  while ((m = re.exec(tree[NOTICES]))) got[m[1]] = m[2].replace(/\s+/g, ' ').trim();
  NOTICE.forEach(function (n) {
    var t = has(got, n.heading) ? got[n.heading] : null;
    if (t === null) { out.push(NOTICES + ' has no notice "' + n.heading + '"'); return; }
    if (t.indexOf(n.line) < 0) out.push('"' + n.heading + '" has lost its copyright line');
    var h = crypto.createHash('sha256').update(t).digest('hex');
    if (h !== n.hash) out.push('"' + n.heading + '" is not the text it was (' + h.slice(0, 12) + ')');
  });
  return out;
}
rule('the app takes the licences with it: ' + NOTICES + ' has the MIT and the BSD-3-Clause notice, unchanged, with their copyright lines', noticeProblems);
controls('a file', noticeProblems, [
  ['without a notice', edit(NOTICES, '## Smoosh: MIT License', '## Smoosh'), /no notice "Smoosh/],
  ['without a copyright line', edit(NOTICES, 'Copyright (c) 2024 Electronic Arts Inc. All rights reserved.\n', ''), /^"EA/],
  ['with one word changed', edit(NOTICES, 'free of charge, to any person', 'free of charge, to a person'), /not the text it was/]
]);
var LINE = 'has lost its copyright line', noLine = edit(NOTICES, 'Copyright (c) 2024 Alex Birch & Erik Sombroek', ''), noLine2 = edit(NOTICES, NOTICE[1].line, '');
function lineLost(tree) { return tree ? noticeProblems(tree).filter(function (p) { return p.indexOf(LINE) > 0; }).length : -1; }
check(lineLost(noLine) === 1 && lineLost(noLine2) === 1 && lineLost(edit(NOTICES, 'free of charge, to any person', 'free of charge, to a person')) === 0,
  '... and it is the line that is missed, not the text\'s hash alone: each notice without its line is said to have lost it, and one with another word changed is not (control)',
  [noLine, noLine2].map(lineLost).join(', '));
function licenceStaged(list) { return ['LICENSE', NOTICES].filter(function (f) { return list.indexOf(f) < 0; }); }
check(licenceStaged(LIST).length === 0 && /GNU GENERAL PUBLIC LICENSE\s+Version 3,/.test(read('LICENSE').slice(0, 200)) &&
      licenceStaged(LIST.filter(function (f) { return f !== 'LICENSE'; })).join() === 'LICENSE' && licenceStaged(LIST.filter(function (f) { return f !== NOTICES; })).join() === NOTICES,
  'both are staged: LICENSE, the GPL\'s version 3, and ' + NOTICES + ' (a list without either must fail: control)', licenceStaged(LIST).join(', '));

function packageProblems(tree) {
  var out = [], spec = specOf(tree);
  eachKey(spec, function (k, v, at) {
    if (/^(?:packages|localPackages|projectReferences|include|carthage|buildToolPlugins)$/i.test(k)) out.push('the spec has ' + (at ? at + '.' : '') + k);
  });
  Object.keys(spec.targets).forEach(function (t) {
    (spec.targets[t].dependencies || []).forEach(function (d) { if (Object.keys(d).join() !== 'target' || !has(spec.targets, d.target)) out.push(t + ' depends on ' + JSON.stringify(d)); });
  });
  Object.keys(tree).forEach(function (f) {
    if (/^ios\/(?:.*\/)?(?:Package\.(?:swift|resolved)|Podfile(?:\.lock)?|Cartfile(?:\.\w+)?|[^/]+\.(?:framework|xcframework|a|dylib)(?:\/.*)?)$/.test(f)) out.push(f + ' is a package');
  });
  return out;
}
rule('the project uses no package: its targets depend on each other alone', packageProblems);
controls('a project', packageProblems, [
  ['that names a package', editSpec(function (s) { s.packages = { Extra: { url: 'https://example.org/extra', from: '1.0.0' } }; }), /has packages/],
  ['whose app depends on one', editSpec(function (s, a) { a.dependencies = [{ package: 'Extra' }]; }), /depends on \{"package"/],
  ['with a framework of the system', editSpec(function (s, a) { a.dependencies = [{ sdk: 'Network.framework' }]; }), /depends on \{"sdk"/],
  ['with a Podfile', put('ios/Podfile', ''), /Podfile is a package/]
]);

/* ---- 5. Info.plist, from the spec, and the privacy manifest ---- */
var MOTION = 'Motion is used so the sand follows the way you hold, tilt and shake the phone. It never leaves your device.';
var DARK = '#0b0c0e';
/** A colour of the asset catalogue as #rrggbb, or null. */
function colour(tree, name) {
  var f = 'ios/App/Assets.xcassets/' + name + '.colorset/Contents.json', c;
  if (!has(tree, f)) return null;
  c = JSON.parse(tree[f]).colors;
  if (c.length !== 1 || !c[0].color) return null;                          // (a second one would be the light look's or another device's)
  c = c[0].color.components;
  return '#' + ['red', 'green', 'blue'].map(function (k) { return (/^0x([0-9A-Fa-f]{2})$/.exec(c[k]) || [0, '??'])[1].toLowerCase(); }).join('');
}
function infoProblems(tree) {
  var out = [], spec = specOf(tree), app = spec.targets.Hourglass, P = app.info.properties;
  var launch = P.UILaunchScreen || {}, scene = P.UIApplicationSceneManifest || {}, roles = (scene.UISceneConfigurations || {}).UIWindowSceneSessionRoleApplication || [];
  if (!launch.UIColorName || colour(tree, launch.UIColorName) !== DARK) out.push('the launch screen (UILaunchScreen, UIColorName) is not a colour that is ' + DARK);
  if (constant(tree, 'ios/App/Look.swift', 'atLaunch') !== 'Look(name: .dark, background: "' + DARK + '")') out.push('the web view does not begin in ' + DARK + ' (Look.atLaunch)');
  if (roles.length !== 1 || roles[0].UISceneDelegateClassName !== '$(PRODUCT_MODULE_NAME).SceneDelegate' || has(roles[0], 'UISceneStoryboardFile') || scene.UIApplicationSupportsMultipleScenes !== false) {
    out.push('the scene manifest is not one scene of SceneDelegate, in code');
  }
  if (!swiftFiles(tree, 'ios/App/').some(function (f) { return /\bclass SceneDelegate\s*:[^{]*\bUIWindowSceneDelegate\b/.test(swift(tree[f]).code); })) out.push('no class SceneDelegate is a UIWindowSceneDelegate');
  if (P.ITSAppUsesNonExemptEncryption !== false) out.push('ITSAppUsesNonExemptEncryption is not false');
  if (P.NSMotionUsageDescription !== MOTION) out.push('NSMotionUsageDescription is not the sentence of #92');
  if (!same(P.UISupportedInterfaceOrientations, ['UIInterfaceOrientationPortrait'])) out.push('UISupportedInterfaceOrientations is not portrait alone');
  if (!spec.options || !same(spec.options.deploymentTarget, { iOS: '26.0' })) out.push('the deployment target is not iOS 26.0');
  Object.keys(spec.targets).forEach(function (t) {
    var base = (spec.targets[t].settings || {}).base || {};
    if (spec.targets[t].platform !== 'iOS') out.push(t + ' is not for iOS alone');
    if (base.TARGETED_DEVICE_FAMILY !== '1') out.push(t + ' is not for iPhone alone (TARGETED_DEVICE_FAMILY "1")');
  });
  if (app.settings.base.GENERATE_INFOPLIST_FILE !== 'NO') out.push('Xcode may add to the app\'s Info.plist (GENERATE_INFOPLIST_FILE)');
  // wherever it stands: in the properties, for one kind of device ("...~ipad"), or as a build setting ("INFOPLIST_KEY_...")
  eachKey(spec, function (k, v, at) {
    var key = k.replace(/^INFOPLIST_KEY_/, '').replace(/[~[].*$/, '');
    if (/^(?:UIRequiresFullScreen|UIBackgroundModes|NSAppTransportSecurity|UIMainStoryboardFile|UILaunchStoryboardName|NSAlarmKitUsageDescription)$/.test(key)) out.push(at + ' has ' + k);
    if (/^UISupportedInterfaceOrientations/.test(key) && !(at === 'targets.Hourglass.info.properties' && k === 'UISupportedInterfaceOrientations')) out.push(at + ' has a second ' + k);
    if (key === 'deploymentTarget' && at !== 'options' || key === 'IPHONEOS_DEPLOYMENT_TARGET') out.push(at + ' has a deployment target of its own');
    if (key === 'TARGETED_DEVICE_FAMILY' && v !== '1') out.push(at + ' is for more than the iPhone (' + k + ' "' + v + '")');
  });
  return out;
}
rule('Info.plist: the launch screen and the web view begin in ' + DARK + ', one scene in code, no export question, the words for motion, portrait, iPhone, iOS 26.0; no UIRequiresFullScreen, UIBackgroundModes or NSAppTransportSecurity', infoProblems);
controls('a project', infoProblems, [
  ['without a launch screen', editSpec(function (s, a) { delete a.info.properties.UILaunchScreen; }), /launch screen/],
  ['whose launch colour is another', edit('ios/App/Assets.xcassets/LaunchBackground.colorset/Contents.json', '0x0B', '0xFF'), /launch screen/],
  ['whose web view begins in another colour', edit('ios/App/Look.swift', 'background: "#0b0c0e"', 'background: "#ffffff"'), /Look\.atLaunch/],
  ['without the scene manifest', editSpec(function (s, a) { delete a.info.properties.UIApplicationSceneManifest; }), /scene manifest/],
  ['with a storyboard', editSpec(function (s, a) { a.info.properties.UIApplicationSceneManifest.UISceneConfigurations.UIWindowSceneSessionRoleApplication[0].UISceneStoryboardFile = 'Main'; }), /scene manifest/],
  ['whose scene class is renamed', edit('ios/App/SceneDelegate.swift', 'class SceneDelegate', 'class MainScene'), /no class SceneDelegate/],
  ['without the export answer', editSpec(function (s, a) { delete a.info.properties.ITSAppUsesNonExemptEncryption; }), /ITSAppUses/],
  ['with the export answer as a word', editSpec(function (s, a) { a.info.properties.ITSAppUsesNonExemptEncryption = 'NO'; }), /ITSAppUses/],
  ['with other words for motion', editSpec(function (s, a) { a.info.properties.NSMotionUsageDescription = 'For motion.'; }), /NSMotionUsage/],
  ['with landscape', editSpec(function (s, a) { a.info.properties.UISupportedInterfaceOrientations.push('UIInterfaceOrientationLandscapeLeft'); }), /portrait alone/],
  ['with landscape on an iPad', editSpec(function (s, a) { a.info.properties['UISupportedInterfaceOrientations~ipad'] = []; }), /a second UISupported/],
  ['for iPad too', editSpec(function (s, a) { a.settings.base.TARGETED_DEVICE_FAMILY = '1,2'; }), /iPhone/],
  ['for iPad in one configuration', editSpec(function (s, a) { a.settings.configs.Release = { TARGETED_DEVICE_FAMILY: '1,2' }; }), /more than the iPhone/],
  ['for iOS 18', editSpec(function (s) { s.options.deploymentTarget.iOS = '18.0'; }), /not iOS 26\.0/],
  ['with a target for iOS 18', editSpec(function (s, a) { a.deploymentTarget = '18.0'; }), /of its own/],
  ['with UIRequiresFullScreen', editSpec(function (s, a) { a.info.properties.UIRequiresFullScreen = true; }), /has UIRequiresFullScreen/],
  ['with UIBackgroundModes', editSpec(function (s, a) { a.info.properties.UIBackgroundModes = ['audio']; }), /has UIBackgroundModes/],
  ['with NSAppTransportSecurity', editSpec(function (s, a) { a.info.properties.NSAppTransportSecurity = {}; }), /has NSAppTransportSecurity/],
  ['with one of them as a build setting', editSpec(function (s, a) { a.settings.base.INFOPLIST_KEY_UIRequiresFullScreen = 'YES'; }), /has INFOPLIST_KEY_UIRequiresFullScreen/]
]);

/* ---- 5b. the Home Screen quick actions ---- */
var QUICK = 'ios/App/QuickAction.swift', SCENE = 'ios/App/SceneDelegate.swift';
/** The Swift table from an item's type to its seconds: { 'glass.300': 300 }; null when it is not there, or a row is not of that form. */
function quickTable(tree) {
  var b = has(tree, QUICK) && bodyOf(swift(tree[QUICK]), /\bstatic\s+let\s+seconds\s*:\s*\[String\s*:\s*Int\]\s*=\s*\[/, '[', ']'), out = {}, rows, ok;
  if (!b) return null;
  rows = b.text.split(',').map(function (r) { return r.trim(); }).filter(Boolean);
  ok = rows.every(function (r) { var m = /^"([^"\\]+)"\s*:\s*(\d+)$/.exec(r); if (!m || has(out, m[1])) return false; out[m[1]] = +m[2]; return true; });
  return ok ? out : null;
}
function quickProblems(tree) {
  var out = [], items = specOf(tree).targets.Hourglass.info.properties.UIApplicationShortcutItems || [], table = quickTable(tree);
  var want = JSON.parse(tree['manifest.json']).shortcuts.map(function (s) { var m = /^\.\/\?t=(\d+)$/.exec(s.url); return m ? +m[1] : s.url; });
  var got = items.map(function (it) { return table && has(table, it.UIApplicationShortcutItemType) ? table[it.UIApplicationShortcutItemType] : null; });
  var quick = has(tree, QUICK) ? swift(tree[QUICK]) : { code: '', text: '' }, scene = swift(tree[SCENE]).code, shell = swift(tree['ios/App/WebShell.swift']).code;
  if (items.length !== 3) out.push('the spec has ' + items.length + ' quick actions, not three');
  if (!table) out.push(QUICK + ' has no table of seconds this check can read');
  items.forEach(function (it, i) {
    var type = it.UIApplicationShortcutItemType, title = it.UIApplicationShortcutItemTitle;
    if (table && got[i] === null) out.push('the item "' + type + '" is not in the Swift table');
    else if (table && title !== got[i] / 60 + ' minutes') out.push('the item of ' + got[i] + ' s has the title "' + title + '"');
    if (!/^[a-z][a-z0-9.]*$/.test(it.UIApplicationShortcutItemIconSymbolName || '')) out.push('the item "' + type + '" has no symbol for its icon');
  });
  if (table && Object.keys(table).some(function (t) { return !items.some(function (it) { return it.UIApplicationShortcutItemType === t; }); })) out.push('the Swift table has a type that no item has');
  if (table && got.indexOf(null) < 0 && !same(got, want)) out.push('the items are of ' + got.join(', ') + ' s, the shortcuts of manifest.json of ' + want.join(', '));
  if (!/\bguard let seconds = seconds\[type\] else \{ return nil \}\s*return seconds \* 1000\s*\}/.test(quick.code)) out.push(QUICK + ' does not give a type\'s seconds in ms, and nothing for another type');
  if (!/\bfunc address\(durationMs: Int\) -> URL \{\s*return URL\(string: Origin\.address \+ "\?t=" \+ String\(durationMs \/ 1000\)\)!\s*\}/.test(quick.text)) out.push(QUICK + ' does not make the address of the origin, "?t=" and the seconds');
  // (each near miss of these compiles, and an item then does nothing)
  if (!/\bconnectionOptions\.shortcutItem\.flatMap \{ QuickAction\.durationMs\(ofType: \$0\.type\) \}/.test(scene) || !/\bWebShell\(quickActionMs: quick\)/.test(scene)) out.push(SCENE + ' does not hand on an item that opens the app');
  if (!/\bfunc windowScene\(_ windowScene: UIWindowScene, performActionFor shortcutItem: UIApplicationShortcutItem,\s*completionHandler: @escaping \(Bool\) -> Void\) \{/.test(scene) || !/\bshell\.quickAction\(durationMs: durationMs\)/.test(scene)) out.push(SCENE + ' does not take an item with the app open');
  if (!/\bself\.waitingMs = quickActionMs\b/.test(shell)) out.push('WebShell.swift does not keep the glass it is opened with');
  if (!/\bbridge\.quickAction\(durationMs: durationMs\)/.test(shell)) out.push('WebShell.swift does not tell the running page');
  return out;
}
rule('the quick actions: three items, of the seconds of manifest.json\'s shortcuts by the Swift table (' + Object.keys(quickTable(TREE) || {}).join(', ') + '), titled with their plain durations, taken with the app closed and open', quickProblems);
controls('a project', quickProblems, [
  ['without the items', editSpec(function (s, a) { delete a.info.properties.UIApplicationShortcutItems; }), /has 0 quick actions|type that no item has|the items are of/],
  ['with a fourth item', editSpec(function (s, a) { var l = a.info.properties.UIApplicationShortcutItems; l.push(l[0]); }), /has 4 quick actions|the items are of/],
  ['with two items changed about', editSpec(function (s, a) { a.info.properties.UIApplicationShortcutItems.reverse(); }), /^the items are of 1800, 900, 300 s/],
  ['with a title in seconds', editSpec(function (s, a) { a.info.properties.UIApplicationShortcutItems[1].UIApplicationShortcutItemTitle = '900 seconds'; }), /^the item of 900 s has the title/],
  ['with an item of an unknown type', editSpec(function (s, a) { a.info.properties.UIApplicationShortcutItems[2].UIApplicationShortcutItemType = 'glass.30'; }), /^the item "glass\.30" is not in the Swift table|type that no item has/],
  ['with an item without an icon', editSpec(function (s, a) { delete a.info.properties.UIApplicationShortcutItems[0].UIApplicationShortcutItemIconSymbolName; }), /has no symbol/],
  ['whose web manifest has another duration', edit('manifest.json', './?t=1800', './?t=2700'), /^the items are of .*2700$/],
  ['whose Swift table has another number', edit(QUICK, '"glass.900": 900', '"glass.900": 960'), /^the item of 960 s has the title|^the items are of/],
  ['whose Swift table has a row in a comment', edit(QUICK, '"glass.900": 900,', '// "glass.900": 900,'), /^the item "glass\.900" is not/],
  ['whose Swift table has a row more', edit(QUICK, '"glass.900": 900,', '"glass.900": 900, "glass.600": 600,'), /^the Swift table has a type that no item has/],
  ['whose Swift table cannot be read', edit(QUICK, '"glass.900": 900', '"glass.900": 15 * 60'), /no table of seconds/],
  ['that gives seconds for ms', edit(QUICK, 'seconds * 1000', 'seconds'), /does not give a type's seconds in ms/],
  ['that loads another query', edit(QUICK, '"?t=" +', '"?d=" +'), /does not make the address/],
  ['that does not read the item it is opened with', edit(SCENE, 'connectionOptions.shortcutItem', 'other.shortcutItem'), /an item that opens the app/],
  ['whose web view\'s screen forgets the item it is opened with', edit('ios/App/WebShell.swift', 'self.waitingMs = quickActionMs', 'self.waitingMs = nil'), /^WebShell\.swift does not keep the glass it is opened with$/],
  ['whose scene has a near miss of the system\'s function', edit(SCENE, 'performActionFor shortcutItem', 'performAction shortcutItem'), /with the app open/],
  ['that does not tell the page', edit('ios/App/WebShell.swift', 'bridge.quickAction(', 'bridge.quick('), /does not tell the running page/]
]);

/** A property list in XML as a value; throws, saying why, when it is not one. */
function plist(xml) {
  var body = xml.replace(/^\s*<\?xml version="1\.0" encoding="UTF-8"\?>\s*/, '').replace(/^<!DOCTYPE plist [^>]*>\s*/, '');
  if (!/^<\?xml /.test(xml)) throw new Error('no XML declaration');
  if (/<!--/.test(body)) body = body.replace(/<!--[\s\S]*?-->/g, '');
  var toks = body.match(/<[^>]*>|[^<]+/g) || [], i = 0;
  function space() { while (i < toks.length && /^\s+$/.test(toks[i])) i++; }
  function next(want) { space(); var t = toks[i++]; if (want && t !== want) throw new Error((t || 'the end').trim() + ' where ' + want + ' should be'); return t; }
  function word(tag) {
    var t = toks[i][0] === '<' ? '' : toks[i++];
    if (/&(?!(?:amp|lt|gt|quot|apos);)/.test(t)) throw new Error('a bare & in "' + t + '"');
    if (toks[i++] !== '</' + tag + '>') throw new Error('<' + tag + '> does not end');
    return t;
  }
  function value() {
    var t = next(), out;
    if (t === '<true/>') return true;
    if (t === '<false/>') return false;
    if (t === '<array/>') return [];
    if (t === '<dict/>') return {};
    if (t === '<string>') return word('string');
    if (t === '<array>') { out = []; for (space(); toks[i] !== '</array>'; space()) out.push(value()); i++; return out; }
    if (t === '<dict>') {
      out = {};
      for (space(); toks[i] !== '</dict>'; space()) {
        next('<key>');
        var k = word('key');
        if (has(out, k)) throw new Error(k + ' is there twice');
        out[k] = value();
      }
      i++;
      return out;
    }
    throw new Error((t || 'the end').trim() + ' where a value should be');
  }
  next('<plist version="1.0">');
  var v = value();
  next('</plist>'); space();
  if (i < toks.length) throw new Error('more after </plist>');
  return v;
}
var DECLARED = {
  NSPrivacyTracking: false, NSPrivacyTrackingDomains: [], NSPrivacyCollectedDataTypes: [],
  NSPrivacyAccessedAPITypes: [{ NSPrivacyAccessedAPIType: 'NSPrivacyAccessedAPICategoryUserDefaults', NSPrivacyAccessedAPITypeReasons: ['CA92.1'] }]
};
function privacyProblems(tree) {
  if (!has(tree, PRIVACY)) return [PRIVACY + ' is not there'];
  var got, out = [];
  try { got = plist(tree[PRIVACY]); } catch (e) { return [PRIVACY + ' is not a well-formed property list: ' + e.message]; }
  Object.keys(got).concat(Object.keys(DECLARED)).filter(function (k, i, a) { return a.indexOf(k) === i; }).forEach(function (k) {
    if (!same(got[k], DECLARED[k])) out.push(k + ' is ' + JSON.stringify(got[k]) + ', not ' + JSON.stringify(DECLARED[k]));
  });
  return out;
}
rule('PrivacyInfo.xcprivacy is in the app, a well-formed property list: no tracking, nothing collected, UserDefaults for the reason CA92.1', privacyProblems);
controls('a manifest', privacyProblems, [
  ['that is not there', put(PRIVACY, null), /is not there/],
  ['cut short', edit(PRIVACY, /<\/dict>\s*<\/plist>\s*$/, ''), /not a well-formed/],
  ['with a tag that does not end', edit(PRIVACY, 'CA92.1</string>', 'CA92.1'), /not a well-formed/],
  ['with a key that has no value', edit(PRIVACY, '<false/>', ''), /not a well-formed/],
  ['that says it tracks', edit(PRIVACY, '<false/>', '<true/>'), /NSPrivacyTracking is true/],
  ['with another reason', edit(PRIVACY, 'CA92.1', '1C8F.1'), /NSPrivacyAccessedAPITypes is/],
  ['with a key misspelt', edit(PRIVACY, 'NSPrivacyTrackingDomains', 'NSPrivacyTrackingDomain'), /^NSPrivacyTrackingDomain/]
]);

/* ---- 6. the origin, for good ---- */
var ORIGIN = 'app://hourglass/', ORIGIN_SWIFT = 'ios/App/Origin.swift';
function originProblems(tree) {
  var out = [], held = [], code = swift(tree[ORIGIN_SWIFT]).code;
  if (constant(tree, ORIGIN_SWIFT, 'address') !== '"' + ORIGIN + '"') out.push('Origin.address is ' + constant(tree, ORIGIN_SWIFT, 'address') + ', not "' + ORIGIN + '"');
  swiftFiles(tree, 'ios/App/').forEach(function (f) { swift(tree[f]).strings.forEach(function (s) { if (/^[a-z][a-z0-9+.-]*:\/\//i.test(s.value)) held.push(f + ' "' + s.value + '"'); }); });
  if (held.length !== 1) out.push('an address is written in ' + held.length + ' places of the app, not the one: ' + held.join(', '));
  if (!/\bstatic let url = URL\(string: address\)!/.test(code) || !/\bstatic let scheme = url\.scheme!/.test(code) || !/\bstatic let host = url\.host!/.test(code)) out.push('Origin\'s url, scheme and host are not taken from its address');
  if (!swiftFiles(tree, 'ios/App/').some(function (f) { return /\bsetURLSchemeHandler\([^\n]*forURLScheme: Origin\.scheme\)/.test(swift(tree[f]).code); })) out.push('the web view\'s scheme is not Origin.scheme');
  if (!has(tree, DOC) || tree[DOC].indexOf('`' + ORIGIN + '`') < 0) out.push(DOC + ' does not name the origin `' + ORIGIN + '`');
  return out;
}
rule('the origin is "' + ORIGIN + '" in the one Swift constant, which the web view\'s scheme is taken from, and in ' + DOC, originProblems);
controls('an origin', originProblems, [
  ['with another host', edit(ORIGIN_SWIFT, '"app://hourglass/"', '"app://localhost/"'), /Origin\.address is "app:\/\/localhost/],
  ['with another scheme', edit(ORIGIN_SWIFT, '"app://hourglass/"', '"hourglass://app/"'), /Origin\.address is/],
  ['written a second time', edit('ios/App/WebShell.swift', 'URLRequest(url: Origin.url)', 'URLRequest(url: URL(string: "app://hourglass/index.html")!)'), /in 2 places/],
  ['whose scheme is typed again', edit('ios/App/WebShell.swift', 'forURLScheme: Origin.scheme', 'forURLScheme: "app"'), /not Origin\.scheme/],
  ['that ' + DOC + ' does not name', edit(DOC, /app:\/\/hourglass\//g, 'app://glass/'), /does not name the origin/]
]);

/* ---- 7. the Web Inspector, off by default ---- */
function inspectProblems(tree) {
  var out = [], spec = specOf(tree), app = spec.targets.Hourglass, on = 'targets.Hourglass.settings.configs.Debug', sets = 0;
  if (app.info.properties.HourglassInspectable !== '$(HOURGLASS_INSPECTABLE)') out.push('HourglassInspectable is not taken from the build setting');
  if (app.settings.base.HOURGLASS_INSPECTABLE !== 'NO') out.push('HOURGLASS_INSPECTABLE is not "NO" by default');
  eachKey(spec, function (k, v, at) { if (/^HOURGLASS_INSPECTABLE\b/.test(k) && v !== 'NO' && !(v === 'YES' && at === on)) out.push(at + ' sets ' + k + ' to ' + JSON.stringify(v)); });
  if ((app.settings.configs.Debug || {}).HOURGLASS_INSPECTABLE !== 'YES') out.push('the Debug configuration does not turn it on');
  if (!spec.schemes.Hourglass.archive || spec.schemes.Hourglass.archive.config !== 'Release') out.push('an archive is not made with the Release configuration');
  swiftFiles(tree, 'ios/App/').forEach(function (f) {
    var s = swift(tree[f]), re = /\.isInspectable\s*=(?!=)\s*([^\n;}]*)/g, m;
    while ((m = re.exec(s.code))) { sets++; if (m[1].trim() !== 'WebShell.isInspectable') out.push(f + ' sets isInspectable to ' + m[1].trim()); }
    if (/\bsetValue\([^\n]*nspectable/.test(s.text)) out.push(f + ' sets isInspectable by its name');
  });
  if (sets !== 1) out.push('isInspectable is set in ' + sets + ' places, not one');
  var get = bodyOf(swift(tree['ios/App/WebShell.swift']), /\bstatic var isInspectable: Bool \{/, '{', '}');
  if (!get || get.text.trim() !== 'return Bundle.main.object(forInfoDictionaryKey: inspectableKey) as? String == "YES"' || constant(tree, 'ios/App/WebShell.swift', 'inspectableKey') !== '"HourglassInspectable"') {
    out.push('WebShell.isInspectable is not the key HourglassInspectable being "YES"');
  }
  return out;
}
rule('the Web Inspector is off by default: HOURGLASS_INSPECTABLE is NO, YES in the Debug configuration alone, and nothing else turns it on', inspectProblems);
controls('a project', inspectProblems, [
  ['with it on by default', editSpec(function (s, a) { a.settings.base.HOURGLASS_INSPECTABLE = 'YES'; }), /not "NO" by default|settings\.base sets/],
  ['with no default', editSpec(function (s, a) { delete a.settings.base.HOURGLASS_INSPECTABLE; }), /not "NO" by default/],
  ['with it on in Release', editSpec(function (s, a) { a.settings.configs.Release = { HOURGLASS_INSPECTABLE: 'YES' }; }), /configs\.Release sets/],
  ['whose key is typed', editSpec(function (s, a) { a.info.properties.HourglassInspectable = 'YES'; }), /not taken from the build setting/],
  ['that archives with Debug', editSpec(function (s) { s.schemes.Hourglass.archive.config = 'Debug'; }), /archive/],
  ['whose code turns it on', edit('ios/App/WebShell.swift', 'webView.isInspectable = WebShell.isInspectable', 'webView.isInspectable = true'), /sets isInspectable to true/],
  ['whose code reads the key the other way', edit('ios/App/WebShell.swift', 'as? String == "YES"', 'as? String != "NO"'), /being "YES"/]
]);

/* ---- 8. what lies in ios/, and no network ---- */
// XcodeGen compiles every kind of source it finds in the folders the spec names (C, Objective-C, C++, Metal, ...), so what
// may lie there is a list: anything else is a problem, whatever it holds
var MAY_LIE = [/^ios\/(?:App|Tests|UITests|SystemTests)\/(?:[^\/]+\/)*[^\/]+\.swift$/, /^ios\/App\/Assets\.xcassets\/.+$/, /^ios\/App\/Sounds\/bowl(?:-soft)?\.wav$/];
function kindProblems(tree) {
  return Object.keys(tree).filter(function (f) { return f.indexOf('ios/') === 0 && f !== SPEC && f !== PRIVACY && !MAY_LIE.some(function (re) { return re.test(f); }); })
    .map(function (f) { return f + ' is of a kind that ios/ may not have'; });
}
rule('ios/ holds Swift sources in its four folders, the spec, the privacy manifest, the asset catalogue and the bowl\'s two sound files, and nothing else', kindProblems);
controls('a tree', kindProblems, [
  ['with an Objective-C source', put('ios/App/Net.m', '[[NSURLSession sharedSession] dataTaskWithURL:url];\n'), /^ios\/App\/Net\.m is/],
  ['with a C++ source in a folder of its own', put('ios/App/Net/Net.cc', ''), /Net\.cc is/],
  ['with a C source among the unit tests', put('ios/Tests/Net.c', ''), /Tests\/Net\.c is/],
  ['with a header among the UI tests', put('ios/UITests/Net.h', ''), /UITests\/Net\.h is/],
  ['with an Objective-C source among the system tests', put('ios/SystemTests/Net.m', ''), /SystemTests\/Net\.m is/],
  ['with a Swift source outside the four folders', put('ios/Extra/Net.swift', ''), /Extra\/Net\.swift is/],
  ['with a third sound file', put('ios/App/Sounds/bell.wav', ''), /Sounds\/bell\.wav is/],
  ['with a sound file in another place', put('ios/App/bowl.wav', ''), /App\/bowl\.wav is/]
]);
// what opens a connection, in the system's frameworks a Swift source could use; then, for the app's own sources, what they may import
var NET = /\b(?:(?:NS)?URLSession\w*|NSURLConnection|URLDownload|NW[A-Z]\w+|nw_\w+|CF(?:HTTP|Socket|Host|NetService|ReadStream|WriteStream|Stream|FTP|URLConnection|Network)\w*|(?:NS)?NetService\w*|SCNetwork\w*|MC(?:Session|NearbyService)\w*|SFSafariViewController|ASWebAuthenticationSession|getaddrinfo|gethostbyname|AsyncImage)\b|\b(?:socket|getStreamsToHost)\s*\(|\bimport\s+(?:Network|CFNetwork|SafariServices|MultipeerConnectivity|FoundationNetworking)\b/g;
var MAY_IMPORT = ['Foundation', 'UIKit', 'UserNotifications', 'WebKit'];
function networkProblems(tree) {
  var out = [];
  swiftFiles(tree, 'ios/').forEach(function (f) {
    var s = swift(tree[f]), app = f.indexOf('ios/App/') === 0, m, re;
    (s.code.match(NET) || []).forEach(function (n) { out.push(f + ' uses ' + n); });
    if (!app) return;
    re = /(?:^|\n)[ \t]*(?:@\w+(?:\([^)]*\))?[ \t]+)*import[ \t]+(?:(?:class|struct|enum|protocol|func|var|let|typealias)[ \t]+)?(\w+)/g;
    while ((m = re.exec(s.code))) if (MAY_IMPORT.indexOf(m[1]) < 0) out.push(f + ' imports ' + m[1]);
    // what the web view, or a read by address, is given
    re = /\bURLRequest\s*\(([^\n]*)/g;
    while ((m = re.exec(s.code))) if (!/^url: (?:Origin\.url|QuickAction\.address\(durationMs: durationMs\))\)/.test(m[1])) out.push(f + ' makes a request for another address: URLRequest(' + m[1].trim());
    if (/\b(?:NS)?(?:Data|String|Array|Dictionary|XMLParser)\s*\(\s*contentsOf(?:URL)?\s*:/.test(s.code)) out.push(f + ' reads an address (contentsOf)');
    s.strings.forEach(function (x) { if (/\b(?:https?|wss?|ftp):\/\//i.test(x.value)) out.push(f + ' has the address "' + x.value + '"'); });
  });
  return out;
}
rule('no network API in the ' + swiftFiles(TREE, 'ios/').length + ' Swift sources of ios/; the app imports ' + MAY_IMPORT.join(', ') + ' alone, and loads the origin alone, by itself or with a quick action\'s glass', networkProblems);
var WS = 'ios/App/WebShell.swift';
controls('a source', networkProblems, [
  ['with URLSession', edit(WS, 'super.viewDidLoad()', 'super.viewDidLoad(); _ = URLSession.shared'), /uses URLSession/],
  ['with URLSession in the words of a string', edit(WS, 'fatalError("WebShell', 'fatalError("\\(URLSession.shared) WebShell'), /uses URLSession/],
  ['of the unit tests with it', edit('ios/Tests/OriginTests.swift', 'final class', 'let s = URLSessionConfiguration.default\nfinal class'), /Tests.*uses URLSessionConfiguration/],
  ['with the Network framework', edit(WS, 'import UIKit', 'import UIKit\nimport Network'), /uses import Network|imports Network/],
  ['that imports another framework', edit(WS, 'import UIKit', 'import UIKit\nimport SwiftUI'), /imports SwiftUI/],
  ['that loads another address', edit(WS, 'URLRequest(url: Origin.url)', 'URLRequest(url: other)'), /another address/],
  ['that loads another address beside a quick action\'s', edit(WS, 'URLRequest(url: QuickAction.address(durationMs: durationMs))', 'URLRequest(url: QuickAction.other(durationMs: durationMs))'), /another address/],
  ['that reads one', edit(WS, 'super.viewDidLoad()', 'super.viewDidLoad(); _ = try? Data(contentsOf: other)'), /contentsOf/],
  ['that holds one', edit(WS, '"wentAway"', '"https://example.org"'), /has the address/]
]);
var words = edit(WS, 'import UIKit', '// No URLSession here, nor import Network.\n/* nor /* a nested */ NWConnection */\nimport UIKit');
check(words !== null && same(networkProblems(words), networkProblems(TREE)), '... and the same words in a comment are no use of them (control)', words ? networkProblems(words).join('; ') : 'the control changed nothing');

/* ---- 9. the content types ---- */
var TYPES = { html: 'text/html', css: 'text/css', js: 'text/javascript', mjs: 'text/javascript', json: 'application/json', svg: 'image/svg+xml', png: 'image/png', md: 'text/plain', wgsl: 'text/plain' };
function typeProblems(tree, shell) {
  var out = [], s = swift(tree[FILES_SWIFT]), t = bodyOf(s, /\bstatic let contentTypes\s*:\s*\[String: String\]\s*=\s*\[/, '[', ']'), got = {}, m, re = /"([^"]*)"\s*:\s*"([^"]*)"/g;
  if (!t) return ['WebFiles.contentTypes is not a table this check can read'];
  while ((m = re.exec(t.text))) { if (has(got, m[1])) out.push('.' + m[1] + ' is there twice'); got[m[1]] = m[2]; }
  if (t.text.replace(re, '').replace(/[\s,]/g, '')) out.push('a row this check cannot read');
  Object.keys(TYPES).forEach(function (k) { if (got[k] !== TYPES[k]) out.push('.' + k + ' is ' + (got[k] || 'missing') + ', not ' + TYPES[k]); });
  Object.keys(got).forEach(function (k) { if (!has(TYPES, k)) out.push('.' + k + ' is a row more'); });
  (shell || WORKER.shell).forEach(function (u) {
    var e = path.posix.extname(u === './' ? 'index.html' : u).slice(1);
    if (!has(got, e)) out.push('SHELL has ' + u + ', and the table no .' + e);
  });
  swiftFiles(tree, 'ios/App/').forEach(function (f) { if (/\bUTType\w*|\bmimeType\s*\(/.test(swift(tree[f]).code)) out.push(f + ' asks the system for a type'); });
  return out;
}
rule('the content types: the Swift table has the nine rows, no more, and covers every extension in SHELL; the system is not asked', typeProblems);
controls('a table', typeProblems, [
  ['without a row', edit(FILES_SWIFT, '        "wgsl": "text/plain"\n', ''), /wgsl/],
  ['with a row in a comment only', edit(FILES_SWIFT, '"mjs": "text/javascript",', '// "mjs": "text/javascript",'), /mjs/],
  ['with a type changed', edit(FILES_SWIFT, '"js": "text/javascript"', '"js": "application/javascript"'), /\.js is application/],
  ['with a row more', edit(FILES_SWIFT, '"css": "text/css",', '"css": "text/css", "txt": "text/plain",'), /\.txt is a row more/],
  ['beside a question to the system', edit(FILES_SWIFT, 'static let contentTypes', 'static let other = UTType.html\n    static let contentTypes'), /asks the system/]
]);
var fontShell = typeProblems(TREE, WORKER.shell.concat(['./app/serif.woff2'])).filter(function (p) { return typeProblems(TREE).indexOf(p) < 0; });
check(fontShell.length === 1 && /serif\.woff2.*no \.woff2/.test(fontShell[0]), '... and a file of a new kind added to SHELL must fail until the table has it (control)', fontShell.join('; '));

/* ---- 10. the bowl's sound files ---- */
// What a notification can play, and what tools/render-bowl.js made. The hashes are the ones it prints.
var SOUND_HASH = {
  'ios/App/Sounds/bowl.wav': '06122157a333344f156bf5e37b71060cb35d14138f1ee78eb0a2d9efaf348b7e',
  'ios/App/Sounds/bowl-soft.wav': '4fda1ec79aa5dd581fe56c5f5f8e2d0661d9bbb9c1a841718a729a2f0dfaba29'
};
var SOUNDS = Object.keys(SOUND_HASH);
// under `seconds`, at most `bytes`; a peak and an RMS of at least these shares of full scale (20 and 40 dB under it: the
// soft bowl, the quieter file, has its peak 5.6 dB and its RMS 23.1 dB under it); the last `end` s in silence
var SOUND = { seconds: 30, bytes: 2000000, peak: 0.1, rms: 0.01, end: 0.01 };
/** What is wrong with a sound file, from its bytes. */
function soundProblem(b) {
  if (b.length < 12 || b.toString('latin1', 0, 4) !== 'RIFF' || b.toString('latin1', 8, 12) !== 'WAVE') return ['is not RIFF/WAVE'];
  var at = 12, fmt = null, data = null, out = [];
  if (b.readUInt32LE(4) !== b.length - 8) return ['is not as long as its header says'];
  while (at + 8 <= b.length) {
    var id = b.toString('latin1', at, at + 4), size = b.readUInt32LE(at + 4), part = b.subarray(at + 8, at + 8 + size);
    if (part.length < size) return ['is not as long as its header says'];
    if (id === 'fmt ' && size >= 16) fmt = part;
    if (id === 'data') data = part;
    at += 8 + size + size % 2;
  }
  if (!fmt || !data) return ['has no format or no samples'];
  var channels = fmt.readUInt16LE(2), rate = fmt.readUInt32LE(4), step = channels * 2;
  if (fmt.readUInt16LE(0) !== 1 || fmt.readUInt16LE(14) !== 16 || fmt.readUInt16LE(12) !== step || fmt.readUInt32LE(8) !== rate * step || !rate || (channels !== 1 && channels !== 2)) {
    return ['is not 16-bit linear PCM in one or two channels'];
  }
  var n = Math.floor(data.length / 2), last = n - Math.round(SOUND.end * rate) * channels, peak = 0, sum = 0, end = 0;
  for (var i = 0; i < n; i++) {
    var v = Math.abs(data.readInt16LE(i * 2));
    if (v > peak) peak = v;
    if (i >= last && v > end) end = v;
    sum += v * v;
  }
  if (!(n / channels / rate < SOUND.seconds)) out.push('lasts ' + (n / channels / rate).toFixed(1) + ' s');
  if (b.length > SOUND.bytes) out.push('has ' + b.length + ' bytes');
  if (!(peak >= SOUND.peak * 32768)) out.push('is silent: its peak is ' + peak + ' of 32768');
  else if (!(Math.sqrt(sum / n) >= SOUND.rms * 32768)) out.push('is as good as silent: its RMS is ' + Math.sqrt(sum / n).toFixed(1) + ' of 32768');
  if (peak >= 32767) out.push('reaches full scale');
  if (end > 1) out.push('does not end in silence: ' + end + ' of 32768 in its last ' + SOUND.end + ' s');
  return out;
}
function soundProblems(tree) {
  return [].concat.apply([], SOUNDS.map(function (f) {
    return has(tree, f) ? soundProblem(tree[f]).map(function (p) { return f + ' ' + p; }) : [f + ' is not there'];
  }));
}
/** A sound file made here: `seconds` of fn(t) (-1..1) at `rate`, in one channel; `float`: as 32-bit floats. */
function tone(seconds, rate, fn, float) {
  var n = Math.round(seconds * rate), size = float ? 4 : 2, b = Buffer.alloc(44 + n * size), i;
  b.write('RIFF', 0, 'latin1'); b.writeUInt32LE(36 + n * size, 4); b.write('WAVEfmt ', 8, 'latin1');
  b.writeUInt32LE(16, 16); b.writeUInt16LE(float ? 3 : 1, 20); b.writeUInt16LE(1, 22);
  b.writeUInt32LE(rate, 24); b.writeUInt32LE(rate * size, 28); b.writeUInt16LE(size, 32); b.writeUInt16LE(size * 8, 34);
  b.write('data', 36, 'latin1'); b.writeUInt32LE(n * size, 40);
  for (i = 0; i < n; i++) if (float) b.writeFloatLE(fn(i / rate), 44 + i * 4); else b.writeInt16LE(Math.round(fn(i / rate) * 32767), 44 + i * 2);
  return b;
}
/** A tone that dies away and is over 0.1 s before `seconds`. */
function dying(seconds, level) { return function (t) { return level * Math.sin(2 * Math.PI * 350 * t) * Math.max(0, 1 - t / (seconds - 0.1)); }; }
rule('the bowl\'s sound files are WAV, 16-bit PCM, under ' + SOUND.seconds + ' s and ' + SOUND.bytes.toLocaleString('en-US') + ' bytes, neither silent nor clipped, and end in silence: ' +
  SOUNDS.map(function (f) { return path.basename(f) + (has(TREE, f) ? ' ' + TREE[f].length.toLocaleString('en-US') + ' bytes' : ''); }).join(', '), soundProblems);
var BOWL = SOUNDS[0], cut = has(TREE, BOWL) ? Buffer.from(TREE[BOWL].subarray(0, 44 + 4 * 48000 * 2)) : null;      // (its first two seconds, with a header that says so)
if (cut) { cut.writeUInt32LE(cut.length - 8, 4); cut.writeUInt32LE(cut.length - 44, 40); }
check(soundProblem(tone(29, 8000, dying(29, 0.5))).length === 0, 'a made-up file of 29 seconds that is all right passes (so each of these fails for its own fault)', soundProblem(tone(29, 8000, dying(29, 0.5))).join('; '));
controls('a sound file', soundProblems, [
  ['that is not there', put(BOWL, null), /bowl\.wav is not there$/],
  ['that is silent', put(BOWL, tone(2, 8000, function () { return 0; })), /is silent/],
  ['with one click in silence', put(BOWL, tone(2, 8000, function (t) { return t === 1 ? 0.5 : 0; })), /as good as silent/],
  ['of 31 seconds', put(BOWL, tone(31, 8000, dying(31, 0.5))), /lasts 31\.0 s/],
  ['of 32-bit floats', put(BOWL, tone(2, 8000, dying(2, 0.5), true)), /not 16-bit linear PCM/],
  ['cut off in the middle of the sound', cut && put(BOWL, cut), /does not end in silence/],
  ['shorter than its header says', has(TREE, BOWL) ? put(BOWL, TREE[BOWL].subarray(0, 200000)) : null, /not as long as/],
  ['that is clipped', put(BOWL, tone(2, 8000, function (t) { return Math.max(-1, Math.min(1, dying(2, 1.5)(t))); })), /reaches full scale/],
  ['of 29 seconds at 48 kHz', put(BOWL, tone(29, 48000, dying(29, 0.5))), /has 2784044 bytes/],
  ['of another kind', put(BOWL, Buffer.from('caff' + new Array(50).join(' '))), /not RIFF\/WAVE/]
]);
function madeProblems(tree) {
  return SOUNDS.filter(function (f) { return has(tree, f) && crypto.createHash('sha256').update(tree[f]).digest('hex') !== SOUND_HASH[f]; })
    .map(function (f) { return f + ' is not the file tools/render-bowl.js made (after a new rendering, put the hash it prints here)'; });
}
function nudged(b) { var c = Buffer.from(b); c[50000] ^= 1; return c; }
rule('... and they are the ones tools/render-bowl.js made, by the hashes it printed', madeProblems);
controls('a sound file', madeProblems, [
  ['with one bit changed', has(TREE, BOWL) ? put(BOWL, nudged(TREE[BOWL])) : null, /bowl\.wav is not the file/],
  ['that is the other one', has(TREE, BOWL) ? put(SOUNDS[1], TREE[BOWL]) : null, /bowl-soft\.wav is not the file/]
]);
/** The soft bowl's file against the end's: as much quieter as chime() makes it in the app, within LEVEL_SLACK dB. */
var AUDIO = 'sound/audio.js', LEVEL_SLACK = 0.5;
/** A file's peak in dB of full scale; the header is the plain one of 44 bytes. */
function peakDb(b) { var p = 0; for (var i = 44; i + 1 < b.length; i += 2) p = Math.max(p, Math.abs(b.readInt16LE(i))); return 20 * Math.log10(p / 32768); }
function levelProblems(tree) {
  var m = /\bHourglassAudio\.prototype\.chime = function \(delay, soft\) \{[\s\S]*?\(soft \? ([\d.]+) : ([\d.]+)\) \* this\.bowlLevel/.exec(tree[AUDIO]);
  if (!m) return [AUDIO + ' has no two levels of the bowl this check can read in chime()'];
  if (!SOUNDS.every(function (f) { return has(tree, f); })) return [];                 // (said above)
  var app = 20 * Math.log10(m[2] / m[1]), files = peakDb(tree[SOUNDS[0]]) - peakDb(tree[SOUNDS[1]]);
  return Math.abs(app - files) <= LEVEL_SLACK ? [] : ['the soft bowl\'s file is ' + files.toFixed(1) + ' dB under the other, in the app it is ' + app.toFixed(1) + ' dB under it'];
}
/** A file as it is, every sample times `by`. */
function times(b, by) { var c = Buffer.from(b); for (var i = 44; i + 1 < c.length; i += 2) c.writeInt16LE(Math.round(b.readInt16LE(i) * by), i); return c; }
rule('... and the soft one is quieter than the other by as much as in the app, within ' + LEVEL_SLACK + ' dB', levelProblems);
controls('a pair', levelProblems, [
  ['of files with the same peak', has(TREE, BOWL) ? put(SOUNDS[1], TREE[BOWL]) : null, /file is 0\.0 dB under the other/],
  ['whose soft one is too quiet', has(TREE, SOUNDS[1]) ? put(SOUNDS[1], times(TREE[SOUNDS[1]], 0.8)) : null, /file is 6\.\d dB under the other/],
  ['made before the levels in the app were changed', edit(AUDIO, '(soft ? 0.07 : 0.12)', '(soft ? 0.05 : 0.12)'), /in the app it is 7\.6 dB/],
  ['beside an engine that has them in another form', edit(AUDIO, '(soft ? 0.07 : 0.12)', 'SOFT[+soft]'), /no two levels/]
]);
/** The sounds the notifications name, by their constants in EndSchedule.swift, against the files. */
var SCHEDULE = 'ios/App/EndSchedule.swift';
function soundNameProblems(tree) {
  return [['endSound', SOUNDS[0]], ['phaseSound', SOUNDS[1]]].filter(function (p) { return constant(tree, SCHEDULE, p[0]) !== '"' + path.basename(p[1]) + '"'; })
    .map(function (p) { return SCHEDULE + ' has ' + p[0] + ' = ' + constant(tree, SCHEDULE, p[0]) + ', the file is ' + path.basename(p[1]); });
}
rule('the notifications ask for those two files by name: the end ' + path.basename(SOUNDS[0]) + ', a phase end ' + path.basename(SOUNDS[1]), soundNameProblems);
controls('a schedule', soundNameProblems, [
  ['with a name that is no file\'s', edit(SCHEDULE, '"bowl.wav"', '"bowl.caf"'), /endSound = "bowl\.caf"/],
  ['whose phase end has the end\'s bowl', edit(SCHEDULE, '"bowl-soft.wav"', '"bowl.wav"'), /phaseSound = "bowl\.wav"/],
  ['without the constant', edit(SCHEDULE, 'static let endSound', 'static let sound'), /endSound = null/]
]);
/** A request's sound: the file of the notice's name, and the system's own only where the bundle has no such file. */
var REQUESTS = 'ios/App/EndNotifications.swift';
function requestSoundProblems(tree) {
  var code = has(tree, REQUESTS) ? swift(tree[REQUESTS]).code : '', out = [];
  if (!same(code.match(/\bcontent\.sound\s*=[^\n]*/g), ['content.sound = sound(notice.sound)'])) out.push(REQUESTS + ' does not give a request the sound of its notice');
  if (!/\bfunc sound\(_ file: String\?\) -> UNNotificationSound\? \{\s*guard let file = file else \{ return nil \}\s*return isInTheBundle\(file\) \? UNNotificationSound\(named: UNNotificationSoundName\(rawValue: file\)\) : UNNotificationSound\.default\s*\}/.test(code)) out.push(REQUESTS + ' does not make a sound of the file\'s name');
  return out;
}
rule('... and a request carries the sound of that name, the system\'s own only where the file is missing, and none where the notice has none', requestSoundProblems);
controls('a request', requestSoundProblems, [
  ['with the system\'s sound', edit(REQUESTS, 'content.sound = sound(notice.sound)', 'content.sound = .default'), /does not give a request the sound of its notice$/],
  ['with the system\'s sound where the notice has none', edit(REQUESTS, 'guard let file = file else { return nil }', 'guard let file = file else { return .default }'), /does not make a sound of the file's name$/],
  ['with no sound', edit(REQUESTS, 'content.sound = sound(notice.sound)', ''), /does not give a request the sound of its notice$/],
  ['whose sound is always the system\'s', edit(REQUESTS, /return isInTheBundle\(file\) \?[^\n]*/, 'return UNNotificationSound.default'), /does not make a sound of the file's name$/],
  ['whose sound is the system\'s where the file is there', edit(REQUESTS, 'return isInTheBundle(file) ?', 'return !isInTheBundle(file) ?'), /does not make a sound of the file's name$/]
]);

/* ---- 10b. whether the bowl is heard: the page's rule, in Swift ---- */
var HEARD = 'ios/App/BowlSettings.swift', HEARD_TESTS = 'ios/Tests/BowlSettingsTests.swift', STORE = 'app/settings.js';
/** The page's store, made here from its source; null where it does not run. */
function storeOf(tree) {
  var ctx = {};
  try { vm.runInNewContext(tree[STORE], ctx); } catch (e) { return null; }
  return ctx.HourglassSettings ? ctx.HourglassSettings : null;
}
/** What a rule asks, from its one line, a && b && ...: ['chime', '!muted', 'volume > 0', ...], `of` taken off each name; null without the line. */
function terms(code, re, of) {
  var m = re.exec(code);
  return m ? m[1].split('&&').map(function (t) { return t.trim().replace(/^!!/, '').replace(of, ''); }) : null;
}
var RINGS = /\bfunction ringsHeard\(\) \{\s*return ([^;{}]+);\s*\}/;
function heardProblems(tree) {
  var out = [], store = storeOf(tree), page = terms(blank(tree['app.js']).code, RINGS, 'settings.');
  var swiftCode = has(tree, HEARD) ? swift(tree[HEARD]).code : '', shell = terms(swiftCode, /\bvar isHeard: Bool \{\s*return ([^;{}]+?)\s*\}/, '');
  if (!page) out.push('app.js has no ringsHeard() of one line this check can read');
  if (!shell) out.push(HEARD + ' has no isHeard of one line this check can read');
  if (!store) return out.concat(STORE + ' does not run here');
  if (page && shell && !same(page, shell)) out.push('the page rings its bowl for ' + page.join(' && ') + ', the shell for ' + shell.join(' && '));
  // what the shell reads: each `var` with a default, its line that reads it, its check
  var vars = {}, re = /\n    var (\w+) = ([\w.]+)(?=\n)/g, m;
  while ((m = re.exec(swiftCode))) vars[m[1]] = m[2];
  var asked = (page || []).map(function (t) { return (/\w+/.exec(t) || [''])[0]; }), cases = /\bcase ([\w, ]+)/.exec(swiftCode);
  if (!same(Object.keys(vars).sort(), asked.slice().sort())) out.push('the page asks ' + asked.join(', ') + ', ' + HEARD + ' has ' + Object.keys(vars).join(', '));
  if (!cases || !same(cases[1].split(/,\s*/).sort(), Object.keys(vars).sort())) out.push(HEARD + ' does not read its settings by their own names');
  Object.keys(vars).forEach(function (k) {
    var r = Array.prototype.filter.call(store.RECORDS, function (x) { return x.id === k; })[0], type = r && { boolean: 'Bool', number: 'Double' }[typeof r.default];
    if (!r) { out.push(STORE + ' has no record "' + k + '"'); return; }
    if (vars[k] !== String(r.default) && !(type === 'Double' && +vars[k] === r.default)) out.push('the default of ' + k + ' is ' + r.default + ' in the page, ' + vars[k] + ' in the shell');
    var reads = new RegExp('if let value = try\\? kept\\.decode\\(' + type + '\\.self, forKey: \\.' + k + '\\)(, BowlSettings\\.bowlLevels\\.contains\\(value\\))? \\{ ' + k + ' = value \\}').exec(swiftCode);
    if (!reads) out.push(HEARD + ' does not read ' + k + ' as the page\'s ' + typeof r.default);
    else if (!!r.valid !== !!reads[1]) out.push(k + ' is ' + (r.valid ? '' : 'not ') + 'checked in the page, and ' + (reads[1] ? '' : 'not ') + 'in the shell');
    else if (r.valid) {
      var range = /\bstatic let bowlLevels = ([\d.]+)\.\.\.([\d.]+)(?=\n)/.exec(swiftCode);
      if (!range || ![-1, -0.001, 0, 0.001, 0.5, 1, 1.5, 1.999, 2, 2.001, 3, 50, 100].every(function (v) { return !!r.valid(v) === (v >= +range[1] && v <= +range[2]); })) out.push('the range of ' + k + ' is not the page\'s');
    }
  });
  return out;
}
rule('whether the bowl is heard: the shell asks what ringsHeard() in app.js asks (' + (terms(blank(TREE['app.js']).code, RINGS, 'settings.') || []).join(' && ') + ') of the same settings, with the names, the types, the defaults and the checks of ' + STORE, heardProblems);
controls('one side changed alone', heardProblems, [
  ['a condition added in app.js', edit('app.js', "settings.volume > 0 && settings.bowlLevel > 0; }", "settings.volume > 0 && settings.bowlLevel > 0 && settings.silentRing; }"), /^the page rings its bowl for .*silentRing|^the page asks .*silentRing/],
  ['a condition left out in app.js', edit('app.js', 'return !!settings.chime && !settings.muted &&', 'return !!settings.chime &&'), /^the page rings its bowl for chime && volume|^the page asks chime, volume/],
  ['a level compared otherwise in app.js', edit('app.js', 'settings.volume > 0 && settings.bowlLevel > 0; }', 'settings.volume > 0.1 && settings.bowlLevel > 0; }'), /^the page rings its bowl for .*volume > 0\.1/],
  ['ringsHeard() in another form', edit('app.js', 'function ringsHeard() { return', 'function ringsHeard() { if (silent) return false; return'), /no ringsHeard\(\) of one line|^the page asks/],
  ['a record renamed', edit(STORE, "{ id: 'muted',", "{ id: 'mute',"), /has no record "muted"/],
  ['a default changed in the page', edit(STORE, "{ id: 'chime', default: true }", "{ id: 'chime', default: false }"), /^the default of chime is false in the page, true in the shell/],
  ['a default changed in Swift', edit(HEARD, 'var volume = 0.8', 'var volume = 0.0'), /^the default of volume is 0\.8 in the page, 0\.0 in the shell/],
  ['a record given a check in the page', edit(STORE, "{ id: 'volume', default: 0.8 }", "{ id: 'volume', default: 0.8, valid: function (v) { return v >= 0 && v <= 1; } }"), /^volume is checked in the page, and not in the shell/],
  ['a range changed in the page', edit(STORE, 'return v >= 0 && v <= 2; }', 'return v >= 0 && v <= 1; }'), /^the range of bowlLevel is not/],
  ['the check left out in Swift', edit(HEARD, ', BowlSettings.bowlLevels.contains(value)', ''), /^bowlLevel is checked in the page, and not in the shell/],
  ['a setting read as another type in Swift', edit(HEARD, 'decode(Bool.self, forKey: .muted)', 'decode(Double.self, forKey: .muted)'), /does not read muted as the page's boolean/],
  ['a setting read by another name in Swift', edit(HEARD, 'case chime, muted, volume, bowlLevel', 'case chime, muted, volume, bowlLevel = "bowl"'), /does not read its settings by their own names/],
  ['the mute not asked in Swift', edit(HEARD, 'return chime && !muted &&', 'return chime &&'), /^the page rings its bowl for .*, the shell for chime && volume/]
]);
/** The unit test's table, each row a text and whether the bowl is heard: what the page makes of the same text. */
function heardTable(tree) {
  var out = [], re = /\n +\(#"(.*)"#, (true|false)\)(?=,?\n)/g, m;
  while (has(tree, HEARD_TESTS) && (m = re.exec(tree[HEARD_TESTS]))) out.push([m[1], m[2] === 'true']);
  return out;
}
function heardTableProblems(tree) {
  var rows = heardTable(tree), store = storeOf(tree), rings = RINGS.exec(tree['app.js']);
  if (rows.length < 20 || rows.length !== (tree[HEARD_TESTS] || '').split('(#"').length - 1) return [HEARD_TESTS + ' has a table this check cannot read'];
  if (!store || !rings) return ['the page\'s store or its ringsHeard() cannot be tried here'];
  return rows.filter(function (r) {
    var reg = { themes: {}, sands: {}, finishes: {}, shapes: {}, finishOf: function () { return ''; } };
    var settings = store.load({ getItem: function () { return r[0]; } }, '', reg);
    return vm.runInNewContext('!!(' + rings[1] + ')', { settings: settings }) !== r[1];
  }).map(function (r) { return 'the page ' + (r[1] ? 'does not ring' : 'rings') + ' its bowl by ' + r[0]; });
}
rule('... and the page\'s own store and rule say the same as the table of its unit test: ' + heardTable(TREE).length + ' texts, with settings that are missing, of another type and out of range', heardTableProblems);
controls('a table', heardTableProblems, [
  ['with a wrong answer', edit(HEARD_TESTS, '(#"{"muted":1}"#, true)', '(#"{"muted":1}"#, false)'), /^the page rings its bowl by \{"muted":1\}$/],
  ['beside a page that takes a mute of any type', edit(STORE, 'if (typeof saved[r.id] === typeof r.default) values', 'values'), /^the page (?:does not ring|rings) its bowl by/],
  ['beside a new version of the settings that sets the mute', edit(STORE, '{ v: 3, run: function (values) {', '{ v: 3, run: function (values) { values.muted = true;'), /^the page does not ring its bowl by/],
  ['with a row in another form', edit(HEARD_TESTS, '(#"{"volume":0}"#, false)', '(#"{"volume":0}"#, !true)'), /cannot read$/]
]);

/* ---- 11. the order of the tests, and the job's word that its simulator is fresh ---- */
var SMOKE = 'ios/UITests/SmokeTests.swift', TAKEN = 'ios/SystemTests/TakenBackTests.swift', FRESH = 'HOURGLASS_FRESH';
function orderProblems(tree) {
  var out = [], spec = specOf(tree), order = spec.schemes.Hourglass.test.targets;
  if (!same(order, ['HourglassTests', 'HourglassUITests', 'HourglassSystemTests'])) out.push('the scheme tests ' + order.join(', ') + ', in this order');
  // (the one step that runs the tests, from its name to the next step's)
  var step = /\n      - name: Build and test\n([\s\S]*?)(?=\n\n|\n      - |$)/.exec(tree[JOB]);
  if (!step || !new RegExp('\\n        env:\\n(?:          .*\\n)*?          TEST_RUNNER_' + FRESH + ": '1'\\n").test('\n' + step[1])) out.push(JOB + ' does not tell the tests that the simulator is fresh');
  [SMOKE, TAKEN].forEach(function (f) {
    if (!has(tree, f) || swift(tree[f]).text.indexOf('let isFresh = ProcessInfo.processInfo.environment["' + FRESH + '"] == "1"') < 0) out.push(f + ' does not read the job\'s word');
  });
  if (!has(tree, SMOKE) || !/\bif isFresh \{\s*XCTAssertTrue\(isAnswered,/.test(swift(tree[SMOKE]).code)) out.push(SMOKE + ' does not hold that the question comes');
  var ask = swiftFiles(tree, 'ios/').filter(function (f) { return /\brequestAuthorization\b/.test(swift(tree[f]).code); });
  if (!same(ask, [REQUESTS])) out.push('the permission for notifications is asked for in ' + (ask.join(', ') || 'no file'));
  return out;
}
rule('the unit tests, the UI tests and the system tests run in this order; the job says that its simulator is fresh, and the smoke test then holds that the question about notifications comes; only the app asks it', orderProblems);
controls('a project', orderProblems, [
  ['whose system tests come first', editSpec(function (s) { s.schemes.Hourglass.test.targets.reverse(); }), /^the scheme tests HourglassSystemTests, /],
  ['whose system tests are not run', editSpec(function (s) { s.schemes.Hourglass.test.targets.pop(); }), /^the scheme tests HourglassTests, HourglassUITests, in/],
  ['whose job does not say it', edit(JOB, "          TEST_RUNNER_HOURGLASS_FRESH: '1'\n", ''), /ios\.yml does not tell the tests/],
  ['whose job says it without the two words', edit(JOB, 'TEST_RUNNER_HOURGLASS_FRESH:', 'HOURGLASS_FRESH:'), /ios\.yml does not tell the tests/],
  ['whose smoke test reads another name', edit(SMOKE, 'environment["HOURGLASS_FRESH"]', 'environment["TEST_RUNNER_HOURGLASS_FRESH"]'), /SmokeTests\.swift does not read the job's word$/],
  ['whose system tests read another name', edit(TAKEN, 'environment["HOURGLASS_FRESH"]', 'environment["FRESH"]'), /TakenBackTests\.swift does not read the job's word$/],
  ['whose smoke test only looks', edit(SMOKE, 'XCTAssertTrue(isAnswered,', '_ = (isAnswered,'), /does not hold that the question comes$/],
  ['whose unit tests ask too', edit('ios/Tests/EndNotificationsTests.swift', 'let center = UNUserNotificationCenter.current()', 'let center = UNUserNotificationCenter.current(); center.requestAuthorization { _, _ in }'), /^the permission for notifications is asked for in .*EndNotificationsTests/],
  ['that never asks', edit(REQUESTS, 'requestAuthorization(options:', 'request(options:'), /asked for in no file$/]
]);

/* ---- 11b. which steps run, on which leg and on which event ---- */
var EVENTS = ['pull_request', 'schedule', 'workflow_dispatch'];
var EARLY = 'Build before the simulator starts', WHY = 'Say why the tests are not run here', TESTS = 'Build and test';
var SIMULATED = ['Start the simulator', TESTS], KEEPING = ["The probe's lines", 'Take the screenshots out of the result bundle', 'Keep the results'];
/** What a workflow's expression gives, ctx = { matrix, github, env }, in a run nobody cancelled; it throws on a form it does not know. */
function valueOf(expr, ctx) {
  if (!/^(?:'[^']*'|(?:matrix|github|env)\.[A-Za-z_-]+|cancelled\(\)|&&|\|\||[!=]=|[!() ])+$/.test(expr)) throw new Error(expr);
  return vm.runInNewContext(expr.replace(/'([^']*)'|(matrix|github|env)\.([A-Za-z_-]+)|cancelled\(\)/g, function (all, text, of, key) {
    if (of && !has(ctx[of], key)) throw new Error(all);
    return all === 'cancelled()' ? 'false' : JSON.stringify(of ? ctx[of][key] : text);
  }));
}
/** The events on which a step runs on a leg; failed: a step before it has failed. */
function eventsOf(step, leg, tests, failed) {
  var line = /^ {6}(?:- | {2})if: *(.*)$/m.exec(step), expr = line ? (/^\$\{\{ (.*) \}\}$/.exec(line[1]) || [0, line[1] || '?'])[1] : 'true';
  if (failed && !/cancelled\(\)/.test(expr)) return [];      // (GitHub's own rule: a condition that asks nothing of the kind means success)
  return EVENTS.filter(function (event) {
    var ctx = { matrix: leg, github: { event_name: event }, env: {} };
    ctx.env.RUN_TESTS = String(valueOf(tests, ctx));           // (an env value is text)
    return !line || valueOf(expr, ctx);
  });
}
function stepProblems(tree) {
  var out = [], yml = yamlOf(tree), legs = legsOf(yml), steps = stepsOf(yml), on = (/\non:\n((?: .*\n|\n)+)/.exec(yml) || [])[1] || '';
  var triggers = (on.match(/^ {2}\S.*$/gm) || []).map(function (t) { return t.trim().replace(/:.*$/, ''); });
  if (!same(triggers.slice().sort(), EVENTS)) out.push('the workflow is started by ' + triggers.join(', '));
  if (triggers.indexOf('schedule') >= 0 && !/^ {2}schedule:\n {4}- cron: '\d+ \d+ \* \* [0-6]'\n(?! {4})/m.test(on)) out.push('the schedule is not once a week');
  if (/^ {4}if:/m.test(yml)) out.push('the job has a condition of its own');
  var names = steps.map(function (t) { return (/^      - (?:name: )?(.*)/.exec(t) || [])[1]; });
  [EARLY, WHY].concat(SIMULATED, KEEPING).forEach(function (n) { if (names.filter(function (m) { return m === n; }).length !== 1) out.push('the job has not one step "' + n + '"'); });
  if (names.indexOf(EARLY) > names.indexOf(SIMULATED[0])) out.push('the simulator starts before the build');
  // (set once, for the whole job: a step could set it again, for itself or for those after it)
  var tests = /\n    env:\n(?: {6}.*\n)*? {6}RUN_TESTS: \$\{\{ (.*) \}\}\n/.exec(yml);
  if (!tests || yml.match(/\bRUN_TESTS(?::|=(?!=))/g).length !== 1) return out.concat('RUN_TESTS is not set once, for the whole job');
  if (!legs) return out.concat('the steps of each leg cannot be told: the matrix is not one list of legs');
  steps.forEach(function (t, i) {
    var n = names[i], simulated = SIMULATED.indexOf(n) >= 0, keeping = KEEPING.indexOf(n) >= 0;
    if (!simulated && /\bsimctl +(?!list\b)|\bxcodebuild test\b/.test(t)) out.push('the step "' + n + '" uses the simulator beside those that may');
    if (/^ {8}continue-on-error:/m.test(t) && n === TESTS) out.push('the tests may fail unseen');
    if ((n === EARLY && !/\n {10}xcodebuild build-for-testing \\\n/.test(t)) || (n === TESTS && !/\n {10}xcodebuild test \\\n/.test(t))) out.push('the step "' + n + '" does not do what its name says');
    if ((n === EARLY || n === TESTS) && !/ \|\| status=\$\?\n[\s\S]*\n {10}exit \$status\s*$/.test(t)) out.push('the step "' + n + '" does not end as xcodebuild did');
    legs.forEach(function (l) {
      var first = l.image === 'macos-26', leg = {};
      Object.keys(l).forEach(function (k) { leg[k] = /^(?:true|false)$/.test(l[k]) ? l[k] === 'true' : l[k].replace(/^'(.*)'$/, '$1'); });
      var tested = first ? EVENTS : EVENTS.slice(1);
      var want = simulated || keeping ? tested : n === EARLY ? (first ? [] : EVENTS) : n === WHY ? EVENTS.filter(function (e) { return tested.indexOf(e) < 0; }) : EVENTS;
      [false, true].forEach(function (failed) {
        var due = failed && !keeping ? [] : want, got;
        try { got = eventsOf(t, leg, tests[1], failed); } catch (e) { got = ['a condition this check cannot read (' + e.message + ')']; }
        if (!same(got, due)) out.push('the step "' + n + '" on ' + l.image + (failed ? ' after a failure' : '') + ': ' + (got.join(', ') || 'never') + '; not ' + (due.join(', ') || 'never'));
      });
    });
  });
  return out;
}
rule('the iOS job runs every step on macos-26 on every event; on xcode-27 it builds on every event, and starts the simulator, tests and keeps the results on the schedule and by hand alone; the workflow has both triggers, and a build or a test that fails fails the job', stepProblems);
var ALL_BUT = "RUN_TESTS: ${{ matrix.tests-on-pull-requests || github.event_name != 'pull_request' }}";
/** A copy of the job with a line put in, or the condition replaced, in the step of this name. */
function inStep(name, line) {
  return edit(JOB, new RegExp('(      - name: ' + name + '\\n)(        if: .*\\n)?'), function (all, head, was) { return head + (/^if:/.test(line) ? '' : was || '') + '        ' + line + '\n'; });
}
controls('a job', stepProblems, [
  ['whose tests are left out of pull requests on macos-26 too', edit(JOB, ALL_BUT, "RUN_TESTS: ${{ github.event_name != 'pull_request' }}"), /^the step "[^"]+" on macos-26(?: after a failure)?: .*; not /],
  ['... or by its matrix', edit(JOB, /(\n {12}tests-on-pull-requests:) true\n/, '$1 false\n'), /^the step "[^"]+" on macos-26(?: after a failure)?: .*; not /],
  ['whose tests never run on xcode-27', edit(JOB, ALL_BUT, 'RUN_TESTS: ${{ matrix.tests-on-pull-requests }}'), /^the step "[^"]+" on xcode-27(?: after a failure)?: .*; not /],
  ['whose tests run on xcode-27 by hand alone', edit(JOB, ALL_BUT, "RUN_TESTS: ${{ matrix.tests-on-pull-requests || github.event_name == 'workflow_dispatch' }}"), /^the step "[^"]+" on xcode-27(?: after a failure)?: .*; not /],
  ['whose tests run on xcode-27 on a pull request', edit(JOB, /(\n {12}tests-on-pull-requests:) false\n/, '$1 true\n'), /^the step "[^"]+" on xcode-27(?: after a failure)?: .*; not /],
  ['with the test step for one leg alone', inStep(TESTS, "if: ${{ matrix.image == 'macos-26' }}"), /^the step "Build and test" on xcode-27: never; not schedule, workflow_dispatch$/],
  ['whose simulator starts on every event', inStep(SIMULATED[0], "if: ${{ env.RUN_TESTS }}"), /^the step "Start the simulator" on xcode-27: pull_request, schedule, workflow_dispatch; not schedule, workflow_dispatch$/],
  ['whose early build is for pull requests alone', inStep(EARLY, "if: ${{ matrix.build-first && github.event_name == 'pull_request' }}"), /^the step "Build before the simulator starts" on xcode-27: pull_request; not pull_request, schedule, workflow_dispatch$/],
  ['whose second leg does not build first', edit(JOB, 'build-first: true', 'build-first: false'), /^the step "Build before the simulator starts" on xcode-27: never; not /],
  ['whose Xcode project is made on one leg alone', inStep('Generate the Xcode project', "if: ${{ matrix.image == 'macos-26' }}"), /^the step "Generate the Xcode project" on xcode-27: never; not /],
  ['that says nothing where it does not test', inStep(WHY, 'if: ${{ cancelled() }}'), /^the step "Say why the tests are not run here" on xcode-27: never; not pull_request$/],
  ['that keeps the results on every event', inStep(KEEPING[2], 'if: ${{ !cancelled() }}'), /^the step "Keep the results" on xcode-27(?: after a failure)?: pull_request, schedule, workflow_dispatch; not schedule, workflow_dispatch$/],
  ['that keeps no results after a failure', inStep(KEEPING[2], "if: ${{ env.RUN_TESTS == 'true' }}"), /^the step "Keep the results" on (?:macos-26|xcode-27) after a failure: never; not /],
  ['with a condition of another kind', inStep(TESTS, "if: ${{ contains(github.ref, 'main') }}"), /^the step "Build and test" on (?:macos-26|xcode-27): a condition this check cannot read/],
  ['with a condition for all of it', edit(JOB, '    runs-on:', "    if: ${{ github.event_name == 'pull_request' }}\n    runs-on:"), /^the job has a condition of its own$/],
  ['that sets the value again on its way', edit(JOB, '          xcodebuild -version\n', '          xcodebuild -version\n          echo "RUN_TESTS=true" >> "$GITHUB_ENV"\n'), /^RUN_TESTS is not set once/],
  ['that starts the simulator in another step', edit(JOB, '          xcrun simctl list devices available -j >', '          xcrun simctl boot "iPhone 17"\n          xcrun simctl list devices available -j >'), /^the step "Choose a simulator" uses the simulator beside those that may$/],
  ['without the schedule', edit(JOB, /  schedule:\n    - cron: .*\n/, ''), /^the workflow is started by pull_request, workflow_dispatch$/],
  ['whose schedule is once a month', edit(JOB, /- cron: '.*'/, "- cron: '41 4 3 * *'"), /^the schedule is not once a week$/],
  ['without a start by hand', edit(JOB, '  workflow_dispatch:\n', ''), /^the workflow is started by pull_request, schedule$/],
  ['whose tests may fail', inStep(TESTS, 'continue-on-error: true'), /^the tests may fail unseen$/],
  ['whose build passes when it failed', edit(JOB, /(tee "\$RESULTS\/build\.log"[\s\S]*?)exit \$status/, '$1exit 0'), /^the step "Build before the simulator starts" does not end as xcodebuild did$/],
  ['whose build builds nothing', edit(JOB, '          xcodebuild build-for-testing \\\n', '          xcodebuild -list \\\n'), /^the step "Build before the simulator starts" does not do what its name says$/]
]);

/* ---- 12. the job's two legs ---- */
/** The workflow without its comments: a "#" at a line's start or after a space, in no quotes of ours. */
function yamlOf(tree) { return tree[JOB].replace(/^[ \t]*#.*\n/gm, '').replace(/ +# .*$/gm, ''); }
/** The matrix's legs, each { key: its value as written }; null if the matrix is not one list "include" and nothing else. */
function legsOf(yml) {
  var m = /\n      matrix:\n((?: {8}.*\n)+)/.exec(yml);
  if (!m || !/^ {8}include:\n(?: {10}.*\n)+$/.test(m[1])) return null;
  var legs = [], odd = false;
  m[1].split('\n').slice(1, -1).forEach(function (line) {
    var kv = /^ {10}(- | {2})([a-z-]+): (\S.*)$/.exec(line);
    if (!kv || (kv[1] === '  ' && !legs.length)) { odd = true; return; }
    if (kv[1] === '- ') legs.push({});
    legs[legs.length - 1][kv[2]] = kv[3];
  });
  return odd ? null : legs;
}
/** The steps, each from its "- " to the next's. */
function stepsOf(yml) { return (yml.split('\n    steps:\n')[1] || '').split(/^(?=      - )/m).filter(function (t) { return t.trim(); }); }
var LARGER = /-x?large$/;
function legProblems(tree) {
  var out = [], yml = yamlOf(tree), legs = legsOf(yml), steps = stepsOf(yml);
  var jobs = (yml.split('\njobs:\n')[1] || '').match(/^ {2}\S.*$/gm) || [];
  if (!same(jobs, ['  simulator:'])) out.push('the jobs are ' + jobs.map(function (j) { return j.trim(); }).join(' '));
  if (!legs) return out.concat('the matrix is not one list of legs');
  var plain = legs.map(function (l) { return String(l.image).replace(LARGER, ''); });
  if (!same(plain, ['macos-26', 'xcode-27'])) return out.concat('the legs are ' + plain.join(', '));
  legs.forEach(function (l, i) {
    if (LARGER.test(l.image)) out.push(l.image + ' is a larger runner');
    if (!(i ? /^\/Applications\/Xcode_27\.\d+(?:\.\d+)?\.app$/ : /^\/Applications\/Xcode_26\.\d+(?:\.\d+)?\.app$/).test(l.xcode)) out.push(plain[i] + ' names no pinned Xcode ' + (i ? 27 : 26) + ': ' + l.xcode);
    ['job-minutes', 'boot-minutes', 'test-minutes'].forEach(function (k) { if (!/^[1-9]\d*$/.test(l[k])) out.push(plain[i] + ' has no time limit ' + k); });
  });
  if (legs[0].ios !== "''") out.push('macos-26 does not take the newest iOS: ' + legs[0].ios);
  // (in quotes: 27.0 without them reaches the script as "27")
  if (!/^'27\.\d+'$/.test(legs[1].ios)) out.push('xcode-27 names no pinned iOS 27 version: ' + legs[1].ios);
  if (!/\n      fail-fast: false\n/.test(yml)) out.push('a leg that fails stops the other');
  if (/^ *(?:- )?continue-on-error:/m.test(yml.replace(/\n      - name: Build and test\n[\s\S]*?(?=\n\n)/, ''))) out.push('something in the job may fail unseen');
  [['    runs-on: ${{ matrix.image }}', 'the runner is not the leg\'s'], ['    timeout-minutes: ${{ matrix.job-minutes }}', 'the job\'s time limit is not the leg\'s'],
    ["    name: ${{ (matrix.tests-on-pull-requests || github.event_name != 'pull_request') && 'Build and test in a simulator' || 'Build only' }} (${{ matrix.image }})", 'the job\'s name does not say the leg and what it does'], ['      LEG: ${{ matrix.image }}', 'LEG is not the leg\'s name'],
    ['      XCODE: ${{ matrix.xcode }}', 'XCODE is not the leg\'s'], ['      IOS_VERSION: ${{ matrix.ios }}', 'IOS_VERSION is not the leg\'s'],
    ['        timeout-minutes: ${{ matrix.boot-minutes }}', 'the simulator\'s time limit is not the leg\'s'], ['        timeout-minutes: ${{ matrix.test-minutes }}', 'the tests\' time limit is not the leg\'s']
  ].forEach(function (w) { if (yml.split('\n').indexOf(w[0]) < 0) out.push(w[1]); });
  // set once and for the whole job: a second value nearer to a step would win
  ['LEG', 'XCODE', 'IOS_VERSION', 'DEVELOPER_DIR'].forEach(function (k) {
    var n = (yml.match(new RegExp('^ *' + k + ':', 'gm')) || []).length;
    if (n > (k === 'DEVELOPER_DIR' ? 0 : 1)) out.push(k + ' is set a second time');
  });
  if (!/\n          export DEVELOPER_DIR="\$XCODE\/Contents\/Developer"\n          echo "DEVELOPER_DIR=\$DEVELOPER_DIR" >> "\$GITHUB_ENV"\n/.test(yml)) out.push('the leg\'s Xcode is not the one selected');
  steps.forEach(function (t) {
    if (/uses: actions\/upload-artifact@/.test(t) && !/^ {10}name: \S*\$\{\{ matrix\.image \}\}$/m.test(t)) out.push('the results are not kept under the leg\'s name');
    (t.match(/::(?:error|warning|group)\b[^:]*::.*/g) || []).forEach(function (line) { if (!/::(?:\$LEG: |' \+ leg \+ ': )/.test(line)) out.push('a line does not say its leg: ' + line.trim()); });
  });
  return out;
}
rule('the iOS job has two legs, macos-26 with a pinned Xcode 26 and the newest iOS, and xcode-27 with a pinned Xcode 27 and a pinned iOS 27; neither is a larger runner, neither stops the other, and what each prints and keeps has its name', legProblems);
var LEG2 = "          - image: xcode-27\n", X27 = /( +xcode: \/Applications\/Xcode)_27[\d.]*\.app/, X26 = /( +xcode: \/Applications\/Xcode)_26[\d.]*\.app/, I27 = /ios: '27\.\d+'/;
controls('a job', legProblems, [
  ['with one leg', edit(JOB, /          - image: xcode-27\n(?: {12}.*\n)+/, ''), /^the legs are macos-26$/],
  ['with a third leg', edit(JOB, LEG2, '          - image: macos-15\n' + LEG2), /^the legs are macos-26, macos-15, xcode-27$/],
  ['whose second leg is on another image', edit(JOB, LEG2, '          - image: macos-latest\n'), /^the legs are macos-26, macos-latest$/],
  ['whose matrix leaves a leg out again', edit(JOB, '    runs-on:', '        exclude:\n          - image: xcode-27\n    runs-on:'), /^the matrix is not one list of legs$/],
  ['with a second job', edit(JOB, '\njobs:\n', '\njobs:\n  other:\n    runs-on: macos-26\n'), /^the jobs are other: simulator:$/],
  ['whose first leg is a larger runner', edit(JOB, '- image: macos-26\n', '- image: macos-26-xlarge\n'), /^macos-26-xlarge is a larger runner$/],
  ['whose second leg is a larger runner', edit(JOB, LEG2, '          - image: xcode-27-xlarge\n'), /^xcode-27-xlarge is a larger runner$/],
  ['whose legs do not run on their images', edit(JOB, 'runs-on: ${{ matrix.image }}', 'runs-on: macos-26'), /^the runner is not the leg's$/],
  ['whose second leg takes the image\'s default Xcode', edit(JOB, X27, '$1.app'), /^xcode-27 names no pinned Xcode 27/],
  ['whose second leg has Xcode 26', edit(JOB, X27, '$1_26.6.app'), /^xcode-27 names no pinned Xcode 27/],
  ['whose first leg has Xcode 27', edit(JOB, X26, '$1_27.2.app'), /^macos-26 names no pinned Xcode 26/],
  ['whose second leg names no simulator version', edit(JOB, I27, "ios: ''"), /^xcode-27 names no pinned iOS 27 version/],
  ['whose second leg has its version without quotes', edit(JOB, I27, 'ios: 27.0'), /^xcode-27 names no pinned iOS 27 version/],
  ['whose first leg names a version', edit(JOB, "ios: ''", "ios: '26.4'"), /^macos-26 does not take the newest iOS/],
  ['whose version does not reach the script', edit(JOB, 'IOS_VERSION: ${{ matrix.ios }}', "IOS_VERSION: ''"), /^IOS_VERSION is not the leg's$/],
  ['whose Xcode is one for both', edit(JOB, 'XCODE: ${{ matrix.xcode }}', 'XCODE: /Applications/Xcode_26.6.app'), /^XCODE is not the leg's$/],
  ['whose tests are given another Xcode', edit(JOB, "          TEST_RUNNER_HOURGLASS_FRESH: '1'\n", "          TEST_RUNNER_HOURGLASS_FRESH: '1'\n          DEVELOPER_DIR: /Applications/Xcode.app/Contents/Developer\n"), /^DEVELOPER_DIR is set a second time$/],
  ['that does not select the Xcode', edit(JOB, 'export DEVELOPER_DIR="$XCODE/Contents/Developer"', 'export DEVELOPER_DIR="$(xcode-select -p)"'), /^the leg's Xcode is not the one selected$/],
  ['whose legs stop each other', edit(JOB, 'fail-fast: false', 'fail-fast: true'), /^a leg that fails stops the other$/],
  ['whose failure is not seen', edit(JOB, '    runs-on:', '    continue-on-error: true\n    runs-on:'), /^something in the job may fail unseen$/],
  ['with no time limit for a leg', edit(JOB, /            test-minutes: \d+\n(?=    runs-on)/, ''), /^xcode-27 has no time limit test-minutes$/],
  ['with one time limit for both', edit(JOB, 'timeout-minutes: ${{ matrix.job-minutes }}', 'timeout-minutes: 60'), /^the job's time limit is not the leg's$/],
  ['whose simulators have one time limit', edit(JOB, 'timeout-minutes: ${{ matrix.boot-minutes }}', 'timeout-minutes: 10'), /^the simulator's time limit is not the leg's$/],
  ['whose tests have one time limit', edit(JOB, 'timeout-minutes: ${{ matrix.test-minutes }}', 'timeout-minutes: 35'), /^the tests' time limit is not the leg's$/],
  ['whose LEG is one name for both', edit(JOB, 'LEG: ${{ matrix.image }}', 'LEG: ios'), /^LEG is not the leg's name$/],
  ['whose legs keep one name', edit(JOB, 'name: ios-results-${{ matrix.image }}', 'name: ios-results'), /^the results are not kept under the leg's name$/],
  ['whose early build may fail', inStep(EARLY, 'continue-on-error: true'), /^something in the job may fail unseen$/],
  ['whose legs have one name', edit(JOB, "'Build only' }} (${{ matrix.image }})", "'Build only' }}"), /^the job's name does not say the leg and what it does$/],
  ['whose name says that it tests where it only builds', edit(JOB, "|| 'Build only' }}", "|| 'Build and test in a simulator' }}"), /^the job's name does not say the leg and what it does$/],
  ['with a warning that does not say its leg', edit(JOB, '::warning::$LEG: the result', '::warning::the result'), /^a line does not say its leg/]
]);

/* ---- 13. the job's choice of a simulator: its own script, on made-up lists ---- */
/** "simctl list devices available -j", in little: { 'iOS-27-0': [names] }; an id is the runtime and the name. */
function deviceList(o) {
  var devices = {};
  Object.keys(o).forEach(function (k) { devices['com.apple.CoreSimulator.SimRuntime.' + k] = o[k].map(function (n) { return { udid: k + '/' + n, name: n, isAvailable: true, state: 'Shutdown' }; }); });
  return JSON.stringify({ devices: devices });
}
var ORDINARY = ['iPhone 18 Pro', 'iPhone 18 Pro Max', 'iPhone Air', 'iPhone 17e', 'iPhone 17', 'iPad (A16)'];
var LIST26 = { 'iOS-26-2': ['iPhone 17 Pro', 'iPhone 17', 'iPhone 16e'], 'iOS-26-5': ['iPhone 17 Pro', 'iPhone 17 Pro Max', 'iPhone 17e', 'iPhone Air', 'iPhone 17', 'iPad (A16)'], 'iOS-26-4': ['iPhone 17'], 'tvOS-26-5': ['Apple TV 4K'] };
var LIST27 = { 'iOS-27-0': ORDINARY, 'iOS-27-1': ['iPhone Duo'], 'iOS-27-2': ORDINARY.concat('iPhone Duo'), 'watchOS-27-2': ['Apple Watch SE 3 (40mm)'] };
/** What the step's script does with a list: { id, said }, id null when it stops. */
function choose(script, list, version) {
  var dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hourglass-choose-'));
  try {
    fs.writeFileSync(path.join(dir, 'devices.json'), deviceList(list)); fs.writeFileSync(path.join(dir, 'env'), '');
    var run = cp.spawnSync(process.execPath, ['-', path.join(dir, 'devices.json')], { input: script, encoding: 'utf8', env: { LEG: 'a-leg', IOS_VERSION: version, GITHUB_ENV: path.join(dir, 'env') } });
    var id = /^SIMULATOR_ID=(.*)\n$/.exec(fs.readFileSync(path.join(dir, 'env'), 'utf8'));
    return { id: run.status === 0 && id ? id[1] : null, stopped: run.status === 1 && !id, said: run.stdout + run.stderr };
  } finally { fs.rmSync(dir, { recursive: true, force: true }); }
}
var CHOICES = [      // [what, the list, the version, the id it must take or null, what the log must say]
  ['macos-26, no version', LIST26, '', 'iOS-26-5/iPhone 17', /Wanted: the newest iOS[\s\S]*Chosen: iPhone 17, iOS 26\.5\.0, .*\(a-leg\)/],
  ['macos-26, iOS 26.4', LIST26, '26.4', 'iOS-26-4/iPhone 17', /Wanted: the plain iPhone of iOS 26\.4[\s\S]*Chosen: iPhone 17, iOS 26\.4\.0/],
  ['xcode-27, no version', LIST27, '', 'iOS-27-2/iPhone 17', /Chosen: iPhone 17, iOS 27\.2\.0/],
  ['xcode-27, iOS 27.0', LIST27, '27.0', 'iOS-27-0/iPhone 17', /Wanted: the plain iPhone of iOS 27\.0[\s\S]*Chosen: iPhone 17, iOS 27\.0\.0/],
  ['a patch of iOS 27.0', { 'iOS-27-0-1': ['iPhone 17'], 'iOS-27-2': ORDINARY }, '27.0', 'iOS-27-0-1/iPhone 17', /Chosen: iPhone 17, iOS 27\.0\.1/],
  ['iOS 27.0 is gone', { 'iOS-27-1': LIST27['iOS-27-1'], 'iOS-27-2': LIST27['iOS-27-2'] }, '27.0', null, /::error::a-leg: no iPhone simulator of iOS 27\.0 on this image/],
  ['iOS 27.0 has only an iPad', { 'iOS-27-0': ['iPad (A16)'], 'iOS-27-2': ORDINARY }, '27.0', null, /::error::a-leg: no iPhone simulator of iOS 27\.0 on this image/],
  ['iOS 27.1 has only an iPhone Duo', LIST27, '27.1', null, /::error::a-leg: no plain iPhone of iOS 27\.1 on this image, only iPhone Duo/],
  ['a version cut short', LIST27, '27', null, /::error::a-leg: "27" is not a version like 27\.0/],
  ['no version and no plain iPhone', { 'iOS-26-5': ['iPhone 17 Pro', 'iPhone Air'] }, '', 'iOS-26-5/iPhone 17 Pro', /Chosen: iPhone 17 Pro/],
  ['no iPhone at all', { 'iOS-26-5': ['iPad (A16)'] }, '', null, /::error::a-leg: no iPhone simulator on this image/]
];
function choiceProblems(tree) {
  var m = /\n      - name: Choose a simulator\n        run: \|\n          xcrun simctl list devices available -j > "\$RUNNER_TEMP\/devices\.json"\n          node - "\$RUNNER_TEMP\/devices\.json" <<'JS'\n([\s\S]*?\n)          JS\n/.exec(tree[JOB]);
  if (!m) return ['the step that chooses the simulator is in a form this check cannot read'];
  var script = m[1].replace(/^ {10}/gm, '');
  return CHOICES.reduce(function (out, c) {
    var got = choose(script, c[1], c[2]);
    if (c[3] === null ? !got.stopped : got.id !== c[3]) out.push(c[0] + ' → ' + (got.id || 'nothing') + ', not ' + (c[3] || 'a stop'));
    else if (!c[4].test(got.said)) out.push(c[0] + ' → the log does not say it: ' + got.said.trim().split('\n').pop());
    return out;
  }, []);
}
rule('the job chooses the plain iPhone of the newest iOS, or of the version its leg names and of no other, says which, and stops with the reason when there is none (' + CHOICES.length + ' made-up lists)', choiceProblems);
controls('a choice', choiceProblems, [
  ['that forgets the version', edit(JOB, "process.env.IOS_VERSION || ''", "''"), /^(?:macos-26, iOS 26\.4|xcode-27, iOS 27\.0|a patch of|iOS 27\.|a version cut)/],
  ['that takes the newest when the version is gone', edit(JOB, "if (!from.length) stop('no iPhone simulator of iOS ' + wanted + ' on this image');", 'if (!from.length) from = runtimes;'), /^iOS 27\.0 (?:is gone|has only an iPad) →/],
  ['that takes an iPhone Duo for the plain one', edit(JOB, 'return r.phones.some(plain); });', 'return r.phones.length; });'), /^iOS 27\.1 has only an iPhone Duo → iOS-27-1/],
  ['that takes the oldest iOS', edit(JOB, 'return b.version[0] - a.version[0] || b.version[1] - a.version[1]', 'return a.version[0] - b.version[0] || a.version[1] - b.version[1]'), /^(?:macos-26|xcode-27), no version →/],
  ['that takes the first iPhone', edit(JOB, 'return plain(b) - plain(a); })[0]', 'return 0; })[0]'), /→ iOS-2\S+iPhone 1[78] Pro, not /],
  ['that does not say what was wanted', edit(JOB, "console.log('Wanted: '", "String('Wanted: '"), /the log does not say it/]
]);

console.log('check-ios: ' + (count - failures) + '/' + count + ' passed');
if (failures) process.exitCode = 1;
