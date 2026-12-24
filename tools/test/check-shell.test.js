#!/usr/bin/env node
/*
 * The shell check, in Node, in a moment (the check group: node tools/test/run-all.js check-).
 *
 * The service worker installs every path of its SHELL with cache.addAll, which fails the whole
 * install if one is missing, and the installed app works offline with what the shell holds. The
 * page loads its scripts as classic scripts, before the one door to module code (Real sand,
 * behind the switch and navigator.gpu): a syntax error there stops the whole file on an older
 * WebKit. So:
 *  - every src and href of index.html (quoted or not), every url() and @import of a stylesheet
 *    it names, and every icon of manifest.json is a file that exists and is in SHELL; the named
 *    exceptions to SHELL are the launch screens (icons/splash/: iOS reads them when the app is
 *    added to the home screen) and the manifest's screenshots (docs/images/: for the install sheet);
 *  - an inline script of index.html (a script tag without src: the page has three, one that puts
 *    back the settings the store app kept, one that reads the look before the first paint, and one
 *    that says "Hourglass is updating" when app.js itself or the stylesheet is missing from the
 *    offline copy) is read by the same syntax check as the classic files, and none is a module;
 *  - every SHELL path is a file that exists, and none is there twice;
 *  - no classic script (the scripts index.html loads, from lib/paths.js, and sw.js, which is
 *    registered as a classic worker) has any of these kinds of newer syntax: module syntax,
 *    import(), =>, let, const, template strings, class, ?. and ??, async functions, await,
 *    for-of, ... (spread and rest), **, generators, a default or destructured parameter,
 *    var with a pattern, catch without a binding, and a shorthand method; with strings, comments
 *    and regular expressions blanked first, so that a word inside them is not taken for code.
 *    It is a scan by line, not a parser: shorthand properties ({ a, b }), computed keys, a
 *    destructuring assignment and a parameter list over several lines are not seen;
 *  - whichever script is missing from the copy (a hole, offline), the last one, app.js, finds
 *    what it lacks before it builds anything and says "Hourglass is updating. Open it again
 *    with a connection." instead of throwing: the page's scripts are run here in its order, in
 *    a bare context, once with each of the others left out. When the browser is online it
 *    says "Hourglass is updating. Open it again in a moment." instead, and index.html's last
 *    lines (app.js not started) say the same words, online and offline;
 *  - in the store app (the native mode object a shell sets, window.HourglassNative:
 *    docs/design/bridge.md) no update is on its way: both say "Hourglass could not start. Close
 *    it and open it again." instead, online and offline, and an object with one field wrong is
 *    none (the update words). index.html's last lines test the object themselves, app.js not
 *    being there to ask: their test and app.js's readNative() give the same answer for every
 *    object of lib/native-table.js, a getter that throws and none at all. So does the test in
 *    index.html's keptSettings(), which gives the settings the shell kept before app.js runs: each
 *    object is tried with sound settings in it too, so that one refused for another field gives none.
 * Each rule has its control: the same check on a copy that breaks it must fail.
 *
 *   node tools/test/check-shell.test.js
 */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var paths = require('./lib/paths.js');
var blank = require('./lib/scan.js').blank;
var ROOT = paths.ROOT;
var count = 0, failures = 0;
function check(ok, what, detail) {
  count++; if (!ok) failures++;
  console.log((ok ? 'ok    ' : 'FAIL  ') + what + (detail ? '  — ' + detail : ''));
}
function read(f) { return fs.readFileSync(path.join(ROOT, f), 'utf8'); }

/* ---- the worker's SHELL, read by running sw.js with a stand-in for its scope ---- */
function shellOf(swSrc) {
  var ctx = { self: { addEventListener: function () {}, location: { origin: 'http://x' } }, URL: URL };
  vm.runInNewContext(swSrc, ctx);
  return ctx.SHELL;
}
function norm(u) { return u === './' ? 'index.html' : u.replace(/^\.\//, '').split(/[?#]/)[0]; }

/* ---- 1. what the page and the manifest name, against SHELL ---- */
var EXCEPT = [
  { why: 'a launch screen (iOS reads it when the app is added to the home screen)', test: function (f) { return /^icons\/splash\/splash-\d+x\d+\.png$/.test(f); } },
  { why: 'a screenshot of the manifest (for the install sheet)', test: function (f, man) { return (man.screenshots || []).some(function (s) { return norm(s.src) === f; }); } }
];
function elsewhere(u) { return /^(?:[a-z]+:|#|\/\/)/i.test(u); }       // other sites, data:, mail, anchors
/** What a stylesheet names: its url()s and @imports, relative to its own folder. */
function namedByCss(f, css) {
  var out = [], m, re = /url\(\s*(?:"([^"]*)"|'([^']*)'|([^)"'\s]+))\s*\)|@import\s+(?:"([^"]*)"|'([^']*)')/gi;
  css = css.replace(/\/\*[\s\S]*?\*\//g, '');
  while ((m = re.exec(css))) {
    var u = m[1] || m[2] || m[3] || m[4] || m[5] || '';
    if (!u || elsewhere(u)) continue;
    out.push({ f: path.posix.normalize(path.posix.join(path.posix.dirname(f), u.split(/[?#]/)[0])), from: f });
  }
  return out;
}
/** readCss(f) gives a stylesheet's text (null if it is not there); the real tree's by default. */
function named(html, man, readCss) {
  var out = [], m, re = /\b(?:src|href)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+))/gi;
  readCss = readCss || function (f) { return fs.existsSync(path.join(ROOT, f)) ? read(f) : null; };
  html = html.replace(/<!--[\s\S]*?-->/g, '');
  while ((m = re.exec(html))) {
    var u = m[1] !== undefined ? m[1] : m[2] !== undefined ? m[2] : m[3];
    if (!u || elsewhere(u)) continue;
    out.push({ f: norm(u), from: 'index.html' });
  }
  out.filter(function (n) { return /\.css$/.test(n.f); }).forEach(function (n) {
    var css = readCss(n.f);
    if (css !== null) out = out.concat(namedByCss(n.f, css));
  });
  (man.icons || []).forEach(function (i) { out.push({ f: norm(i.src), from: 'manifest.json icons' }); });
  (man.shortcuts || []).forEach(function (s) { (s.icons || []).forEach(function (i) { out.push({ f: norm(i.src), from: 'manifest.json shortcuts' }); }); });
  (man.screenshots || []).forEach(function (s) { out.push({ f: norm(s.src), from: 'manifest.json screenshots' }); });
  return out;
}
function notInShell(list, shell, man) {
  var inShell = {};
  shell.forEach(function (u) { inShell[norm(u)] = true; });
  return list.filter(function (n) {
    return !inShell[n.f] && !EXCEPT.some(function (e) { return e.test(n.f, man); });
  }).map(function (n) { return n.f + ' (' + n.from + ')'; });
}
/** The inline scripts of a page: its script tags that have no src and whose type, if any, is JavaScript: [{ line, code, module }]. */
function inlineScripts(html) {
  var out = [], m, re = /<script\b([^>]*)>([\s\S]*?)<\/script>/gi, clean = html.replace(/<!--[\s\S]*?-->/g, function (c) { return c.replace(/[^\n]/g, ' '); });
  while ((m = re.exec(clean))) {
    var type = paths.attr(m[1], 'type');
    if (paths.attr(m[1], 'src') || (type && !/^(?:module|(?:text|application)\/(?:x-)?(?:java|ecma)script)$/i.test(type))) continue;   // a file, or data
    out.push({ line: clean.slice(0, m.index).split('\n').length, code: m[2], module: /^module$/i.test(type || '') });
  }
  return out;
}
/** What is wrong with them: a module, or newer syntax, by the same list as the classic files: ['the inline script at line N: ...', ...]. */
function inlineProblems(html) {
  var bad = [];
  inlineScripts(html).forEach(function (sc) {
    if (sc.module) bad.push('the inline script at line ' + sc.line + ': a module');
    newer(sc.code).forEach(function (b) { bad.push('the inline script at line ' + sc.line + ', its ' + b); });
  });
  return bad;
}
function added(list, base) { return list.filter(function (x) { return base.indexOf(x) < 0; }); }
function absent(shell, root) {
  return shell.filter(function (u) {
    var p = path.join(root || ROOT, norm(u));
    return !fs.existsSync(p) || fs.statSync(p).isDirectory();
  });
}

var SHELL = shellOf(read('sw.js')), MAN = JSON.parse(read('manifest.json')), HTML = read('index.html');
var NAMED = named(HTML, MAN);
check(Array.isArray(SHELL) && SHELL.length > 10 && SHELL.indexOf('./') >= 0 && SHELL.indexOf('./index.html') >= 0,
  'sw.js has its SHELL, with the page itself (./ and ./index.html)', SHELL && SHELL.length + ' paths');
var scripts = paths.classicScripts();
check(scripts.length >= 4 && scripts[scripts.length - 1] === 'app.js', 'index.html loads its classic scripts, app.js last', scripts.join(', '));
var out = notInShell(NAMED, SHELL, MAN), excepted = NAMED.filter(function (n) { return EXCEPT.some(function (e) { return e.test(n.f, MAN); }); });
check(NAMED.length >= 20 && out.length === 0, 'every src and href of index.html, every url() and @import of its stylesheet and every icon of manifest.json (' + NAMED.length + ') is in SHELL, but the ' +
  excepted.length + ' named exceptions (launch screens, screenshots)', out.join(', '));
// controls, each judged by what it adds to the real tree's own findings: a SHELL without
// motion.js and without the 512 px icon; a page that links a new file, with and without quotes;
// a stylesheet that names a font and imports another sheet
var cut = SHELL.filter(function (u) { return u !== './' + paths.script('motion.js') && u !== './icons/icon-512.png'; });
var c1 = added(notInShell(NAMED, cut, MAN), out);
check(c1.length === 2 && /motion\.js/.test(c1[0] + c1[1]) && /icon-512/.test(c1[0] + c1[1]), '... and that check finds a script and an icon left out of SHELL (control)', c1.join(', '));
var c2 = added(notInShell(named(HTML.replace('</body>', '<script src="./glass/new-piece.js" defer></script></body>'), MAN), SHELL, MAN), out);
check(c2.length === 1 && c2[0].indexOf('glass/new-piece.js') === 0, '... and a script tag whose file SHELL does not name (control)', c2.join(', '));
var c2b = added(notInShell(named(HTML.replace('</body>', '<script src=./control-only/extra.js defer></script><link rel=preload href=control-only/extra.png></body>'), MAN), SHELL, MAN), out);
var tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'hourglass-shell-'));
fs.writeFileSync(path.join(tmp, 'index.html'), '<script src=./extra.js defer></script>\n<script type=module src=./m.mjs></script>\n<script src=\'./app.js\'></script>');
var c2c = paths.classicScripts(tmp);
fs.rmSync(tmp, { recursive: true, force: true });
check(c2b.length === 2 && /^control-only\/extra\.js /.test(c2b[0]) && /^control-only\/extra\.png /.test(c2b[1]) && c2c.join() === 'extra.js,app.js',
  '... and a src and an href without quotes, which lib/paths.js reads as scripts too (control)', c2b.join(', ') + '; ' + c2c.join(', '));
var CSS = read('styles.css');
var c2d = added(notInShell(named(HTML, MAN, function () {
  return CSS + '\n@font-face { src: url("./control-only/serif.woff2"), url(data:font/woff2;base64,AAAA); }\n@import \'./control-only/extra.css\';\n.a { background: url(control-only/paper.png) }\n/* url(./commented.png) */\n';
}), SHELL, MAN), out);
check(c2d.length === 3 && /^control-only\/serif\.woff2 \(styles\.css\)/.test(c2d[0]) && /^control-only\/extra\.css /.test(c2d[1]) && /^control-only\/paper\.png /.test(c2d[2]),
  '... and a url() and an @import of the stylesheet that SHELL does not name, but not a data: URL or one in a comment (control)', c2d.join(', '));
// every file the page, its stylesheet and the manifest name exists, the exceptions to SHELL included
function notThere(list) { return list.filter(function (n) { return absent([n.f]).length; }).map(function (n) { return n.f + ' (' + n.from + ')'; }); }
var gone = notThere(NAMED);
check(gone.length === 0, 'every file they name exists, the launch screens and the screenshots included', gone.join(', '));
var c2e = added(notThere(named(HTML.replace('</head>', '<link rel="apple-touch-startup-image" href="./icons/splash/splash-1x9999.png"></head>'), MAN)), gone);
check(c2e.length === 1 && /^icons\/splash\/splash-1x9999\.png/.test(c2e[0]) && EXCEPT[0].test('icons/splash/splash-1x9999.png', MAN),
  '... and that check finds a launch screen the page names that is not in the tree (control)', c2e.join(', '));
/* ---- 2. every SHELL path exists, once ---- */
var missing = absent(SHELL);
check(missing.length === 0, 'every path in SHELL is a file that exists (cache.addAll fails the install on one that is not)', missing.join(', '));
var c3 = absent(SHELL.concat(['./physics2.js', './icons']));
check(c3.length === 2, '... and that check finds a path that is not there and a folder (control)', c3.join(', '));
function twice(shell) { return shell.filter(function (u, i) { return shell.indexOf(u) !== i; }); }
var dup = twice(SHELL);
check(dup.length === 0, 'no path is in SHELL twice', dup.join(', '));
var c3b = added(twice(SHELL.concat([SHELL[SHELL.length - 1], './index.html'])), dup);
check(c3b.length === 2 && c3b[0] === SHELL[SHELL.length - 1] && c3b[1] === './index.html', '... and that check finds a path added a second time (control)', c3b.join(', '));

/* ---- 3. the classic scripts parse on an older WebKit ---- */
var NEWER = [
  { what: 'module syntax (import or export)', re: /(?<![.\w$])(?:import|export)\b(?!\s*[:(])/ },
  { what: 'import()', re: /(?<![.\w$])import\s*\(/ },
  { what: '=>', re: /=>/ },
  { what: 'let', re: /(?<![.\w$])let\b(?!\s*:)/ },
  { what: 'const', re: /(?<![.\w$])const\b(?!\s*:)/ },
  { what: 'class', re: /(?<![.\w$])class\b(?!\s*:)/ },
  { what: '?.', re: /\?\.(?!\d)/ },
  { what: '??', re: /\?\?/ },
  { what: 'an async function', re: /(?<![.\w$])async\s+function\b/ },
  { what: 'await', re: /(?<![.\w$])await\s+[\w$(\[]/ },
  { what: 'for-of', re: /(?<![.\w$])for\s*\(\s*(?:var\s+)?[\w$\[\]{},\s]+\sof\s/ },
  { what: '... (spread or rest)', re: /\.\.\./ },
  { what: '**', re: /\*\*/ },
  { what: 'a generator (function*)', re: /(?<![.\w$])function\s*\*/ },
  { what: 'a default parameter', re: /(?<![.\w$])function\b[^(]*\([^)]*=/ },
  { what: 'a destructured parameter', re: /(?<![.\w$])function\b[^(]*\([^)]*[\[{]/ },
  { what: 'var with a pattern', re: /(?<![.\w$])var\s*[\[{]/ },
  { what: 'catch without a binding', re: /(?<![.\w$])catch\s*\{/ },
  { what: 'a shorthand method', re: /^\s*(?:async\s+|\*\s*)?(?!(?:if|for|while|switch|catch|function|with)\b)[A-Za-z_$][\w$]*\s*\([^()]*\)\s*\{\s*$/ }
];
/** The newer syntax of these kinds in a classic script: ['line N: what', ...]. */
function newer(src) {
  var b = blank(src), found = b.templates.map(function (t) { return 'line ' + t.line + ': a template string'; });
  b.code.split('\n').forEach(function (l, k) {
    NEWER.forEach(function (t) { if (t.re.test(l)) found.push('line ' + (k + 1) + ': ' + t.what); });
  });
  return found;
}
var CLASSIC = scripts.concat(['sw.js']);
CLASSIC.forEach(function (f) {
  var bad = newer(read(f));
  check(bad.length === 0, f + ' is a classic script with none of the ' + (NEWER.length + 1) + ' kinds of newer syntax this check knows (from module syntax and => to shorthand methods: the list is at the top of this file)',
    bad.slice(0, 6).join('; '));
});
// controls: each token in code is found; the same words in strings, comments and regular
// expressions, a ternary before a decimal and property names that are keywords are not
var SAMPLES = {
  'module syntax (import or export)': ['import x from "./x.js";', 'export default 1;', 'export function f() {}', 'import "./side.js";'],
  'import()': ['var p = import("./realsand/boot.mjs");'],
  '=>': ['var f = (a) => a + 1;'],
  'let': ['let a = 1;', 'for (let i = 0; i < 2; i++) {}'],
  'const': ['const a = 1;'],
  'class': ['class A { }'],
  '?.': ['var y = a?.b;', 'f?.(1);'],
  '??': ['var y = a ?? 1;'],
  'an async function': ['async function f() {}', 'var f = async function () {};'],
  'await': ['var r = await fetch(u);', 'await (p);'],
  'for-of': ['for (var x of list) {}', 'for (x of list) f(x);'],
  '... (spread or rest)': ['f(...args);', 'function g(a, ...rest) {}', 'var a = [...b];'],
  '**': ['var p = a ** 2;', 'a **= 2;'],
  'a generator (function*)': ['function* g() {}', 'var g = function *() {};'],
  'a default parameter': ['function f(a, b = 2) {}', 'var f = function (a = g()) {};'],
  'a destructured parameter': ['function f({ a, b }) {}', 'function f(x, [a, b]) {}'],
  'var with a pattern': ['var { a, b } = o;', 'var [a, b] = o;'],
  'catch without a binding': ['try { f(); } catch { g(); }'],
  'a shorthand method': ['  start(a, b) {', '  async stop() {'],
  'a template string': ['var s = `a ${b}`;']
};
var missed = [];
Object.keys(SAMPLES).forEach(function (what) {
  SAMPLES[what].forEach(function (code) {
    var got = newer('var z = 1;\n' + code + '\n');
    if (!got.some(function (g) { return g === 'line 2: ' + what; })) missed.push(code + ' → ' + (got.join('; ') || 'nothing'));
  });
});
check(missed.length === 0, '... and that check finds each of them in code (control: ' + Object.keys(SAMPLES).length + ' kinds)', missed.join(' | '));
var clean = [
  'var s = "const x = () => y ?? z?.w; `t`";', "var t = 'let a; class B {} import(\\'x\\')';", '// let x = 1; export default 2; a => b',
  '/* const y = `z`; ?? ?. */', 'var r = /=>|\\?\\?|`/g, q = /[/]let/.test(s);', 'var h = a ? .5 : 1, k = a ? b : c;',
  'var o = { class: 1, let: 2, const: 3, import: 4, export: 5 }; o.class = o.let + o.const + o.import + o.export;',
  'var d = a / b / c, e = (x) / 2;', 'if (/^import\\b/.test(s)) f();', 'return /const/.test(s);',
  'var o2 = { async: 1, await: 2, of: 3 }; var of = o2.of * 2, async = o2.async; f(async, of); o2.await(1);',
  'for (var k in o) {}', 'for (var i = 0, of = 2; i < of; i++) {}', 'function f(a, b) { a = 1; var q = [a, b], w = { a: a }; }',
  'try { f(); } catch (e) { g(); }', 'var m = a * b * c, s2 = "a ** b ... c";', '/** a doc comment ... */ var y2 = 1.5.toFixed(1);',
  '  if (a) {', '  while (f(a)) {', '  f(a, function (x) {', '  } else if (ok(a)) {', '  P.go = function (a, b) {', '  get size() { return 1; },',
  '  switch (a) {', '  for (;;) {', '  return function () {', '    go(a)) {'
].join('\n');
var flagged = newer(clean);
check(flagged.length === 0, '... and finds none where the words are only in strings, comments and regular expressions, a ternary, a division, a property or variable name, or in the ES5 forms beside them (control)', flagged.join('; '));
// and on a real file: a const added to a copy of motion.js, and a template string to app.js
var mot = read(paths.script('motion.js')), app = read('app.js');
var c4 = added(newer(mot + '\nconst EXTRA = 1;\n'), newer(mot)), c5 = added(newer(app.replace(/var REALSAND_BUILD = '([^']+)'/, 'var REALSAND_BUILD = `$1`')), newer(app));
check(c4.length === 1 && /const/.test(c4[0]) && c5.length === 1 && /template/.test(c5[0]), '... and in a copy of motion.js with a const and of app.js with a template string (control)', c4.concat(c5).join('; '));

// the page's inline script, by the same list
var inline = inlineScripts(HTML), inlineBad = inlineProblems(HTML);
check(inlineBad.length === 0, 'index.html\'s inline script' + (inline.length === 1 ? '' : 's') + ' (' + inline.length + ': a script tag with no src) ' + (inline.length === 1 ? 'is' : 'are') + ' read by the same check as the classic files: no module, none of the kinds of newer syntax', inlineBad.slice(0, 6).join('; '));
var c6 = inlineProblems(HTML.replace('</body>', '<!-- <script>const hidden = 1;</script> -->\n<script>const x = 1;</script>\n<script type="module">var y = 2;</script>\n<script type="application/json">{"const": 1}</script></body>'));
check(added(c6, inlineBad).length === 2 && /const/.test(c6.join(';')) && /a module/.test(c6.join(';')),
  '... and that check finds a const in a script tag with no src, and an inline module, but not a script in a comment or a tag that holds data (control)', c6.join('; '));

/* ---- 4. a script missing from the copy: app.js says so, and builds nothing ---- */
var UPDATING = 'Hourglass is updating. Open it again with a connection.';
/** The page's scripts run in order in a bare context, but `skip`: what app.js put on the page, warned, and what threw. */
function launch(skip, appSrc, nav, native) {
  var notes = [], warns = [], threw = [];
  function el() { return { style: {}, setAttribute: function () {}, appendChild: function () {} }; }
  var box = {
    console: { warn: function (m) { warns.push(String(m)); }, log: function () {}, info: function () {}, error: function () {} },
    document: { createElement: el, getElementById: function () { return null; }, body: { appendChild: function (n) { notes.push(n.textContent); } } },
    navigator: nav || {}, location: { search: '' }
  };
  if (native !== undefined) box.HourglassNative = native;      // (what a shell sets before the page's scripts)
  box.window = box;
  vm.createContext(box);
  scripts.forEach(function (f) {
    if (f === skip) return;
    try { vm.runInContext(f === 'app.js' && appSrc ? appSrc : read(f), box, { filename: f }); } catch (e) { threw.push(f + ': ' + String(e && e.message).split('\n')[0]); }
  });
  return { notes: notes, warns: warns, threw: threw };
}
function saysUpdating(r) {
  return r.notes.length === 1 && r.notes[0] === UPDATING && r.warns.length === 1 && /missing Hourglass/.test(r.warns[0]) &&
    !r.threw.some(function (t) { return t.indexOf('app.js: ') === 0; });
}
var others = scripts.slice(0, -1), holes = others.map(function (f) { return { f: f, r: launch(f) }; });
var notSaid = holes.filter(function (h) { return !saysUpdating(h.r); }).map(function (h) { return h.f + ' (' + (h.r.threw.join('; ') || h.r.notes.join() || 'nothing said') + ')'; });
check(others.length >= 4 && notSaid.length === 0, 'with any one of the scripts before it missing (' + others.join(', ') + '), app.js says "' + UPDATING + '", names what it lacks, and throws nothing',
  notSaid.join(' | ') || holes.map(function (h) { return h.r.warns[0].replace(/^.*missing /, ''); }).join(' | '));
var whole = launch(null);
check(whole.notes.length === 0 && whole.warns.length === 0, '... and with none missing it says no such thing (it goes on to build the page, which is not here) (control)', whole.notes.concat(whole.warns).join(' | '));
// control: a copy of app.js that does not ask for the last of them goes on without it, and throws
var lastOther = others[others.length - 1], lastGlobal = (/missing (Hourglass\w+)/.exec(launch(lastOther).warns[0] || '') || [])[1] || '';
var blind = app.split('\n').filter(function (l) { return !(lastGlobal && l.indexOf("out.push('" + lastGlobal + "')") >= 0); }).join('\n');
var c7 = launch(lastOther, blind);
check(blind !== app && !saysUpdating(c7) && c7.threw.some(function (t) { return t.indexOf('app.js: ') === 0; }),
  '... and a copy of app.js that does not ask for ' + lastGlobal + ' goes on without ' + lastOther + ' and throws (control)', c7.threw.join('; '));


// With a connection the words are another (an older copy with a hole, filled from a server that
// has moved on, runs this app.js beside its own page while the new release installs): open it
// again in a moment. Offline, as before. index.html's last lines say the same, both ways.
var UPDATING_ONLINE = 'Hourglass is updating. Open it again in a moment.', ONLINE_WORDS = "navigator.onLine ? '" + UPDATING_ONLINE + "' : ";
var on = launch(lastOther, null, { onLine: true }), off = launch(lastOther, null, { onLine: false });
check(on.notes.join() === UPDATING_ONLINE && off.notes.join() === UPDATING,
  'with ' + lastOther + ' missing, app.js says "' + UPDATING_ONLINE + '" when the browser is online, and "' + UPDATING + '" when it is not', JSON.stringify({ online: on.notes, offline: off.notes }));
var c8 = launch(lastOther, app.split(ONLINE_WORDS).join(''), { onLine: true });
check(app.split(ONLINE_WORDS).length === 2 && c8.notes.join() === UPDATING,
  '... and a copy of app.js without its online words says "' + UPDATING + '" online (control)', c8.notes.join());
/** index.html's last lines run as at the page's load event, app.js not started: what they put on the page. */
function lastLines(html, nav, native) {
  var notes = [], load = [];
  var box = {
    addEventListener: function (t, fn) { if (t === 'load') load.push(fn); },
    document: { getElementById: function () { return null; }, querySelector: function () { return null; },
                createElement: function () { return { style: {}, setAttribute: function () {} }; }, body: { appendChild: function (n) { notes.push(n.textContent); } } },
    navigator: nav
  };
  if (native !== undefined) box.HourglassNative = native;
  box.window = box;
  vm.createContext(box);
  inlineScripts(html).forEach(function (sc) { try { vm.runInContext(sc.code, box); } catch (e) { notes.push('threw: ' + e.message); } });
  load.forEach(function (fn) { try { fn(); } catch (e) { notes.push('threw: ' + e.message); } });
  return notes;
}
var pOn = lastLines(HTML, { onLine: true }), pOff = lastLines(HTML, { onLine: false });
check(pOn.join() === UPDATING_ONLINE && pOff.join() === UPDATING,
  'index.html\'s last lines, with app.js not started, say the same: "' + UPDATING_ONLINE + '" online, "' + UPDATING + '" offline', JSON.stringify({ online: pOn, offline: pOff }));
var c9 = lastLines(HTML.split(ONLINE_WORDS).join(''), { onLine: true });
check(HTML.split(ONLINE_WORDS).length === 2 && c9.join() === UPDATING,
  '... and a copy of the page without its online words says "' + UPDATING + '" online (control)', c9.join());

/* ---- 5. the store app: no update is on its way, the page could not start ---- */
// With the native mode object a shell sets before the page's scripts, a missing script is no
// update: app.js says that the app could not start, with or without a connection, and index.html's
// last lines say the same. An object with one field wrong is no object: the update words.
var NOT_STARTED = 'Hourglass could not start. Close it and open it again.', ASKS_BUNDLED = 'bundled() ? NOT_STARTED :';
var NATIVE = { contract: 1, platform: 'ios', version: '1.0.0', build: '42' }, DAMAGED = { contract: 1, platform: 'ios', version: '1.0.0', build: 42 };
var ONLINE = { onLine: true }, OFFLINE = { onLine: false };
function saysOnly(r, words) {
  return r.notes.length === 1 && r.notes[0] === words && r.warns.length === 1 && /missing Hourglass/.test(r.warns[0]) && !r.threw.some(function (t) { return t.indexOf('app.js: ') === 0; });
}
var bOn = launch(lastOther, null, ONLINE, NATIVE), bOff = launch(lastOther, null, OFFLINE, NATIVE), bEach = others.filter(function (f) { return !saysOnly(launch(f, null, OFFLINE, NATIVE), NOT_STARTED); });
check(saysOnly(bOn, NOT_STARTED) && saysOnly(bOff, NOT_STARTED) && bEach.length === 0,
  'in the store app (the native mode object set), with any one of the scripts before it missing, app.js says "' + NOT_STARTED + '", online and offline, names what it lacks, and throws nothing',
  JSON.stringify({ online: bOn.notes, offline: bOff.notes, threw: bOn.threw.concat(bOff.threw), not: bEach }));
var c10 = launch(lastOther, app.split(ASKS_BUNDLED).join(''), ONLINE, NATIVE);
check(app.split(ASKS_BUNDLED).length === 2 && c10.notes.join() === UPDATING_ONLINE,
  '... and a copy of app.js whose note does not ask whether the page is bundled says "' + UPDATING_ONLINE + '" there (control)', c10.notes.join());
var dOn = launch(lastOther, null, ONLINE, DAMAGED), dOff = launch(lastOther, null, OFFLINE, DAMAGED);
check(saysOnly(dOn, UPDATING_ONLINE) && saysOnly(dOff, UPDATING),
  'a native mode object with one field wrong (its build a number) is none: app.js says the update\'s words, online and offline', JSON.stringify({ online: dOn.notes, offline: dOff.notes }));
var ANY = '  function bundled() { return nativeMode() !== null; }\n';
var c11 = launch(lastOther, app.split(ANY).join('  function bundled() { return !!window.HourglassNative; }\n'), ONLINE, DAMAGED);
check(app.split(ANY).length === 2 && c11.notes.join() === NOT_STARTED,
  '... and a copy of app.js that takes any object for the native mode object says "' + NOT_STARTED + '" for that one (control)', c11.notes.join());
var lOn = lastLines(HTML, ONLINE, NATIVE), lOff = lastLines(HTML, OFFLINE, NATIVE), lBad = lastLines(HTML, ONLINE, DAMAGED), lBadOff = lastLines(HTML, OFFLINE, DAMAGED);
check(lOn.join() === NOT_STARTED && lOff.join() === NOT_STARTED && lBad.join() === UPDATING_ONLINE && lBadOff.join() === UPDATING,
  'index.html\'s last lines, with app.js not started, say the same in the store app: "' + NOT_STARTED + '", online and offline; and the update\'s words for the object with one field wrong',
  JSON.stringify({ online: lOn, offline: lOff, damaged: lBad.concat(lBadOff) }));
var c12 = lastLines(HTML.split(ASKS_BUNDLED).join(''), ONLINE, NATIVE);
check(HTML.split(ASKS_BUNDLED).length === 2 && c12.join() === UPDATING_ONLINE,
  '... and a copy of the page whose last lines do not ask whether it is bundled says "' + UPDATING_ONLINE + '" there (control)', c12.join());

// The two tests of the object, app.js's readNative() and the one in index.html's last lines, each
// taken from its file and run on every object of the table (lib/native-table.js), on one with a
// getter that throws and on none at all: the same answer, and the answer the table names.
var TABLE = require('./lib/native-table.js').nativeTable();
/** A function declared in `src` at `indent`, by name, made in a bare context whose window is `win`. */
function taken(src, name, indent, win) {
  var m = new RegExp('\\n' + indent + 'function ' + name + '\\(\\) \\{[\\s\\S]*?\\n' + indent + '\\}\\n').exec(src);
  if (!m) return null;
  var box = { window: win };
  vm.createContext(box);
  return vm.runInContext('(function () {' + m[0] + 'return ' + name + '; })()', box);
}
/** Where the two tests differ, or differ from the table: ['name: app.js takes it, the page does not', ...]. */
function nativeDiffers(appSrc, html) {
  var win = {}, read = taken(appSrc, 'readNative', '  ', win), page = null, bad = [];
  inlineScripts(html).forEach(function (sc) { page = page || taken(sc.code, 'bundled', '    ', win); });
  if (!read || !page) return ['no ' + (read ? 'bundled() in index.html\'s last lines' : 'readNative() in app.js')];
  var thrower = { contract: 1, platform: 'ios', build: '42' };
  Object.defineProperty(thrower, 'version', { enumerable: true, get: function () { throw new Error('no'); } });
  var cases = TABLE.refused.map(function (c) { return [c[0], c[1], false]; }).concat(TABLE.taken.map(function (c) { return [c[0], c[1], true]; }), [['a getter that throws', thrower, false]]);
  cases.forEach(function (c) {
    win.HourglassNative = c[1];
    var a, p;
    try { a = read() !== null; } catch (e) { a = 'threw'; }
    try { p = page(); } catch (e2) { p = 'threw'; }
    if (a !== c[2] || p !== c[2]) bad.push(c[0] + ': app.js ' + (a === true ? 'takes it' : a === false ? 'does not' : a) + ', the page ' + (p === true ? 'takes it' : p === false ? 'does not' : p));
  });
  delete win.HourglassNative;
  if (read() !== null || page() !== false) bad.push('no object at all: taken');
  return bad;
}
var differs = nativeDiffers(app, HTML);
check(differs.length === 0, 'app.js\'s readNative() and the test in index.html\'s last lines give the same answer, the table\'s, for each of ' + TABLE.refused.length +
  ' damaged native mode objects, ' + TABLE.taken.length + ' sound ones, one with a getter that throws and none at all', differs.slice(0, 4).join(' | '));
var LOOSE = "          typeof o.build === 'string' && /^\\d{1,9}(\\.\\d{1,9}){0,2}$/.test(o.build) &&\n";
var c13 = nativeDiffers(app, HTML.split(LOOSE).join('')), c14 = nativeDiffers(app, HTML.split('s.length <= 100000 && ').join(''));
check(HTML.split(LOOSE).length === 2 && c13.length === 6 && c13.every(function (d) { return /build/.test(d) && /the page takes it/.test(d); }) &&
  HTML.split('s.length <= 100000 && ').length === 2 && c14.length === 1 && /longer than 100,000: app\.js does not, the page takes it/.test(c14[0]),
  '... and a copy of the page whose test leaves the build out, or the settings\' length, differs from app.js on just those objects (control)', c13.concat(c14).join(' | '));
// ... and each limit moved by one, up or down, in the page alone: [what, the text once in the page, the text then].
var LIMITS = [
  ['a contract to 10000', 'o.contract <= 9999', 'o.contract <= 10000'], ['a contract to 9998', 'o.contract <= 9999', 'o.contract <= 9998'],
  ['a platform to 17', '[a-z0-9]{1,15}$/.test(o.platform)', '[a-z0-9]{1,16}$/.test(o.platform)'], ['a platform to 15', '[a-z0-9]{1,15}$/.test(o.platform)', '[a-z0-9]{1,14}$/.test(o.platform)'],
  ['a version\'s part to 5', '/^\\d{1,4}(\\.\\d{1,4}){0,2}$/.test(o.version)', '/^\\d{1,5}(\\.\\d{1,5}){0,2}$/.test(o.version)'],
  ['a version\'s part to 3', '/^\\d{1,4}(\\.\\d{1,4}){0,2}$/.test(o.version)', '/^\\d{1,3}(\\.\\d{1,3}){0,2}$/.test(o.version)'],
  ['a build\'s part to 10', '/^\\d{1,9}(\\.\\d{1,9}){0,2}$/.test(o.build)', '/^\\d{1,10}(\\.\\d{1,10}){0,2}$/.test(o.build)'],
  ['a build\'s part to 8', '/^\\d{1,9}(\\.\\d{1,9}){0,2}$/.test(o.build)', '/^\\d{1,8}(\\.\\d{1,8}){0,2}$/.test(o.build)'],
  ['an osBuild to 17', '[0-9A-Za-z]{1,16}$/.test(b)', '[0-9A-Za-z]{1,17}$/.test(b)'], ['an osBuild to 15', '[0-9A-Za-z]{1,16}$/.test(b)', '[0-9A-Za-z]{1,15}$/.test(b)'],
  ['the settings to 100,001', 's.length <= 100000', 's.length <= 100001'], ['the settings to 99,999', 's.length <= 100000', 's.length <= 99999']
];
var limitsMissed = LIMITS.filter(function (l) { return HTML.split(l[1]).length !== 2 || nativeDiffers(app, HTML.split(l[1]).join(l[2])).length === 0; });
check(limitsMissed.length === 0, '... and so does a copy whose test has any one limit of length moved by one, up or down (' + LIMITS.length + ' copies: control)',
  limitsMissed.map(function (l) { return l[0]; }).join(' | '));

// The third test, index.html's keptSettings(): the settings the shell kept, or null, where
// readNative() gives the same or refuses the object. An object of the table with no settings of
// its own is tried once more with sound ones: without them both would give none, whatever the test.
var KEPT = '{"background":"light","volume":0.3}';
function withKept(o) {
  if (!o || typeof o !== 'object' || (o.settings !== undefined && o.settings !== null)) return null;
  var c = Array.isArray(o) ? o.slice() : {}, k;
  for (k in o) c[k] = o[k];
  c.settings = KEPT;
  return c;
}
function keptDiffers(html) {
  var win = {}, read = taken(app, 'readNative', '  ', win), kept = null, bad = [], cases = [], n = 0;
  inlineScripts(html).forEach(function (sc) { kept = kept || taken(sc.code, 'keptSettings', '      ', win); });
  if (!read || !kept) return { n: 0, bad: ['no keptSettings() in index.html'] };
  var thrower = { contract: 1, platform: 'ios', build: '42', settings: KEPT };
  Object.defineProperty(thrower, 'version', { enumerable: true, get: function () { throw new Error('no'); } });
  TABLE.refused.map(function (c) { return [c[0], c[1], null]; }).concat(TABLE.taken.map(function (c) { return [c[0], c[1], c[2].settings]; })).forEach(function (c) {
    var more = withKept(c[1]);
    cases.push(c);
    if (more) cases.push([c[0] + ', with settings', more, TABLE.taken.some(function (t) { return t[0] === c[0]; }) ? KEPT : null]);
  });
  cases.push(['a getter that throws', thrower, null], ['no object at all', undefined, null]);
  cases.forEach(function (c) {
    var a, k;
    win.HourglassNative = c[1]; n++;
    try { a = read(); a = a && a.settings; } catch (e) { a = 'threw'; }
    try { k = kept(); } catch (e2) { k = 'threw'; }
    if (a !== c[2] || k !== c[2]) bad.push(c[0] + ': app.js ' + String(a).slice(0, 40) + ', the page ' + String(k).slice(0, 40));
  });
  return { n: n, bad: bad };
}
var keptBad = keptDiffers(HTML);
check(keptBad.n > TABLE.refused.length + TABLE.taken.length + 30 && keptBad.bad.length === 0, 'index.html\'s keptSettings(), which puts back the settings the shell kept, gives those readNative() gives, and none where it refuses the object (' +
  keptBad.n + ' objects: the table\'s, and those without settings once more with sound ones)', keptBad.bad.slice(0, 4).join(' | '));
// controls: a copy that leaves out any one field's test, and one with any one limit moved
var KEPT_FIELDS = [
  ['the kind of object', "plain.call(n) === '[object Object]' &&", 'true &&'],   // (the first after the `return`: with nothing in its place the line would end there, and give undefined)
  ['the contract', "typeof n.contract === 'number' && n.contract === Math.floor(n.contract) && n.contract >= 1 && n.contract <= 9999 &&"],
  ['the platform', "typeof n.platform === 'string' && /^[a-z][a-z0-9]{1,15}$/.test(n.platform) &&"],
  ['the version', "typeof n.version === 'string' && /^\\d{1,4}(\\.\\d{1,4}){0,2}$/.test(n.version) &&"],
  ['the build', "typeof n.build === 'string' && /^\\d{1,9}(\\.\\d{1,9}){0,2}$/.test(n.build) &&"],
  ['the osBuild', "(k === undefined || k === null || (typeof k === 'string' && /^[0-9A-Za-z]{1,16}$/.test(k))) &&"],
  ['the settings\' type', "typeof t === 'string' && "], ['the settings\' length', 't.length <= 100000 && '],
  ['what the settings\' text is', " && plain.call(JSON.parse(t)) === '[object Object]'"]
].map(function (f) { return [f[0] + ' left out', f[1], f[2] || '']; });
var KEPT_LIMITS = LIMITS.map(function (l) {
  function there(x) { return x.replace(/\bo\./g, 'n.').replace('test(b)', 'test(k)').replace('s.length', 't.length'); }
  return [l[0], there(l[1]), there(l[2])];
});
var keptMissed = KEPT_FIELDS.concat(KEPT_LIMITS).filter(function (l) { return HTML.split(l[1]).length !== 2 || keptDiffers(HTML.split(l[1]).join(l[2])).bad.length === 0; });
check(keptMissed.length === 0, '... and a copy whose keptSettings() leaves out any one of its tests, or has any one limit of length moved by one, differs (' + (KEPT_FIELDS.length + KEPT_LIMITS.length) + ' copies: control)',
  keptMissed.map(function (l) { return l[0]; }).join(' | '));

console.log('check-shell: ' + (count - failures) + '/' + count + ' passed');
if (failures) process.exitCode = 1;
