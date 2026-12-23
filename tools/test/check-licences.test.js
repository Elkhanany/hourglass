#!/usr/bin/env node
/*
 * The licence check, in Node, in a moment (the check group: node tools/test/run-all.js check-).
 *
 * realsand/LICENSES.md says, file by file, what the sand engine and the sand lab are derived
 * from and under which licence (Smoosh's MIT, EA's BSD-3-Clause, or this project's GPL). It
 * stays true only if every file is in it and every file it names is there. So:
 *  - every file under realsand/ and lab/sand/ is named in the table's first column (the
 *    LICENSES.md files themselves are the notices, not rows);
 *  - every file the first column names exists;
 *  - every file of this repository the second column names as a source exists (a file moved or
 *    split, as physics.js was, must be renamed in the table in the same commit); names the
 *    table gives to Smoosh or EA (in a part of the cell that names them) are theirs, not ours.
 * How names are read: a name in backticks with a file's extension (or a folder's /). In the
 * first column a name with a / is under realsand/ unless it begins with lab/, and a bare name
 * is in the folder of the name before it in the cell (realsand/ at first). In the second
 * column a bare name is the app's (the repository's root) or else the lab's (lab/sand/).
 * And the project's own licence is stated one way: GPL-3.0-or-later (package.json, the README).
 * A file of the page or the lab that states it (a header's "License: GPL-3.0...") says
 * GPL-3.0-or-later, not the bare GPL-3.0. The page's files are the root's and the scripts
 * index.html loads, wherever they live (app/settings.js). The engine's files (realsand/)
 * still say GPL-3.0: they change with the next engine build (docs/architecture.md,
 * "Releasing", rule 3), the README says what they mean until then, and this check counts them
 * without failing.
 * The notices. Smoosh's MIT licence and EA's BSD-3-Clause ask that their copyright line and
 * their text go with every copy. The file has them, and so has the app, in a sheet a person can
 * open (Tune, "About and licences"), since nobody can open a file of an installed app. So:
 *  - each licence the table names for an original (MIT, BSD-3-Clause) has one notice in the
 *    file: a heading that names it, then its text in a fence, with a copyright line and the
 *    licence's own words whole (each part of the licence begins and ends as it does, in
 *    order, and the count of its words is the licence's);
 *  - the sheet shows them: app.js's "About and licences" section is run here as it is, on a
 *    stand-in page, its link tapped, and the notices in what it built are the file's, the same
 *    names in the same order, word for word (white space apart);
 *  - the sheet names the release's tag in the source, "v" and the version, and that version
 *    is index.html's hourglass-version, which is sw.js's VERSION: it is read where the version
 *    line reads it, never typed (on a page of another version the sheet names that one). The
 *    link beside it goes to the repository's own page, not to a tag's, and opens outside the app.
 * Each rule has its control: the same check on a table, a tree or a copy of app.js that breaks
 * it must fail.
 *
 *   node tools/test/check-licences.test.js
 */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var paths = require('./lib/paths.js');
var ROOT = paths.ROOT, TABLE = 'realsand/LICENSES.md', DIRS = ['realsand', 'lab/sand'];
var count = 0, failures = 0;
function check(ok, what, detail) {
  count++; if (!ok) failures++;
  console.log((ok ? 'ok    ' : 'FAIL  ') + what + (detail ? '  — ' + detail : ''));
}

var FILE = /^[\w.\-/]+(?:\.(?:mjs|js|wgsl|css|html|md|json)|\/)$/;
function names(cell) {
  var out = [], m, re = /`([^`]+)`/g;
  while ((m = re.exec(cell))) if (FILE.test(m[1])) out.push(m[1]);
  return out;
}

/** The table's rows: [{ line, files: [repo paths], sources: [repo paths], cells }]. */
function rows(md) {
  var out = [];
  md.split('\n').forEach(function (l, k) {
    if (!/^\|/.test(l) || /^\|\s*-/.test(l) || /^\|\s*File\s*\|/.test(l)) return;
    var cells = l.split('|').slice(1, -1);
    if (cells.length < 3) return;
    var dir = 'realsand/', files = [];
    names(cells[0]).forEach(function (n) {
      var p = n.indexOf('/') < 0 ? dir + n : /^lab\//.test(n) ? n : 'realsand/' + n;
      dir = /\/$/.test(p) ? p : p.slice(0, p.lastIndexOf('/') + 1);
      files.push(p);
    });
    var sources = [];
    cells[1].split(';').forEach(function (part) {
      if (/\b(?:Smoosh|EA)\b/.test(part)) return;               // their files, not ours
      names(part).forEach(function (n) { sources.push(n); });
    });
    out.push({ line: k + 1, files: files, sources: sources, cells: cells });
  });
  return out;
}

/** What is wrong: { unnamed, missing, sources } given the table, the tree's files and exists(). */
function problems(md, tree, exists) {
  var rs = rows(md), namedSet = {};
  rs.forEach(function (r) { r.files.forEach(function (f) { namedSet[f] = r.line; }); });
  var unnamed = tree.filter(function (f) { return !namedSet[f] && path.posix.basename(f) !== 'LICENSES.md'; });
  var missing = [], sources = [];
  rs.forEach(function (r) {
    r.files.forEach(function (f) { if (!exists(f.replace(/\/$/, ''))) missing.push(f + ' (line ' + r.line + ')'); });
    r.sources.forEach(function (n) {
      var at = n.indexOf('/') >= 0 ? [n] : [n, 'lab/sand/' + n];
      if (!at.some(exists)) sources.push(n + ' (line ' + r.line + ')');
    });
  });
  return { rows: rs, unnamed: unnamed, missing: missing, sources: sources };
}

function walk(dir) {
  var out = [];
  fs.readdirSync(path.join(ROOT, dir)).forEach(function (f) {
    var p = dir + '/' + f;
    if (fs.statSync(path.join(ROOT, p)).isDirectory()) out = out.concat(walk(p));
    else out.push(p);
  });
  return out;
}
function exists(f) { return fs.existsSync(path.join(ROOT, f)); }

var MD = fs.readFileSync(path.join(ROOT, TABLE), 'utf8');
var TREE = [].concat.apply([], DIRS.map(walk)).sort();
var P = problems(MD, TREE, exists);
var nNamed = P.rows.reduce(function (a, r) { return a + r.files.length; }, 0), nSrc = P.rows.reduce(function (a, r) { return a + r.sources.length; }, 0);
check(P.rows.length >= 15 && nNamed >= 30, TREE.length + ' files under ' + DIRS.join('/ and ') + '/; the table has ' + P.rows.length + ' rows naming ' + nNamed + ' files and ' + nSrc + ' sources of ours');
check(P.unnamed.length === 0, 'every file under realsand/ and lab/sand/ is named in ' + TABLE, P.unnamed.join(', '));
check(P.missing.length === 0, 'every file the table names exists', P.missing.join(', '));
check(P.sources.length === 0, 'every file of this repository the table names as a source exists', P.sources.join(', '));

// controls
// (each control is judged by what it adds to the real tree's own findings)
function added(list, base) { return list.filter(function (x) { return base.indexOf(x) < 0; }); }
var c1 = problems(MD, TREE.concat(['realsand/extra.mjs', 'lab/sand/extra.css', 'realsand/shaders/extra.wgsl']), exists);
c1.unnamed = added(c1.unnamed, P.unnamed);
check(c1.unnamed.length === 3, '... a new file under realsand/, realsand/shaders/ or lab/sand/ that the table does not name is found (control)', c1.unnamed.join(', '));
var c2 = problems(MD.replace('`rate.mjs`', '`rates.mjs`').replace('`lab.css`', '`lab2.css`'), TREE, exists);
c2.missing = added(c2.missing, P.missing); c2.unnamed = added(c2.unnamed, P.unnamed);
check(c2.missing.length === 2 && c2.unnamed.length === 2 && /rates\.mjs/.test(c2.missing.join()) && /lab\/sand\/lab2\.css/.test(c2.missing.join()),
  '... a name in the table with no file, and the file it should have named, are found (control)', c2.missing.concat(c2.unnamed).join(', '));
var GONE = 'sand/sim.js', nGone = P.rows.filter(function (r) { return r.sources.indexOf(GONE) >= 0; }).length;
var c3 = problems(MD, TREE, function (f) { return f !== GONE && exists(f); });
c3.sources = added(c3.sources, P.sources);
check(nGone >= 3 && c3.sources.length === nGone && c3.sources.every(function (s) { return s.indexOf(GONE + ' ') === 0; }),
  '... ' + GONE + ' gone from the tree (split or moved) is found in each of the ' + nGone + ' rows that name it as a source (control)', c3.sources.join(', '));
var c4 = problems(MD, TREE, function (f) { return f !== 'lab/sand/main.mjs' && exists(f); });
check(c4.sources.some(function (s) { return /^main\.mjs /.test(s); }) && c4.missing.some(function (s) { return /lab\/sand\/main\.mjs/.test(s); }),
  '... a bare name in the second column is looked for in lab/sand/ too (the lab page\'s main.mjs) (control)', c4.sources.concat(c4.missing).join(', '));
var smoosh = P.rows.some(function (r) { return /src\/smoosh\.mjs/.test(r.cells[1]); }) && !P.rows.some(function (r) { return r.sources.indexOf('src/smoosh.mjs') >= 0; });
check(smoosh, '... and Smoosh\'s and EA\'s own files (src/smoosh.mjs, density.wgsl) are not looked for here');

/* ---- the project's own licence, stated one way ---- */
var OURS = 'GPL-3.0-or-later';
/** The lines of a text that state the GPL-3.0 without "-or-later": ['line N: ...', ...]. */
function bare(text) {
  var out = [];
  text.split('\n').forEach(function (l, k) { if (/GPL-3\.0(?!-or-later)/.test(l)) out.push('line ' + (k + 1) + ': ' + l.trim().slice(0, 70)); });
  return out;
}
var pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')), readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8');
/** The files of the page and the labs: the root's, the scripts index.html loads wherever they live (`scripts`), lab/sand/ and lab/light/ (all this project's own: no row of the table). */
function ownFiles(scripts) {
  var list = fs.readdirSync(ROOT).filter(function (f) { return /\.(?:js|mjs|css|html|json)$/.test(f); }).concat(walk('lab/sand'), walk('lab/light'));
  scripts.forEach(function (f) { if (list.indexOf(f) < 0) list.push(f); });
  return list.sort();
}
/** Which of these files state the licence, and the lines that state it bare: { stated, bare }. text(f) gives a file's text. */
function licenceIn(files, text) {
  var out = { stated: [], bare: [] };
  files.forEach(function (f) {
    var t = text(f);
    if (/GPL-3\.0/.test(t)) out.stated.push(f);
    bare(t).forEach(function (b) { out.bare.push(f + ' ' + b); });
  });
  return out;
}
function textOf(f) { return fs.readFileSync(path.join(ROOT, f), 'utf8'); }
var PAGE = paths.classicScripts(), OWN = ownFiles(PAGE), lic = licenceIn(OWN, textOf), stated = lic.stated, bareOnes = lic.bare;
var engineBare = walk('realsand').filter(function (f) { return bare(fs.readFileSync(path.join(ROOT, f), 'utf8')).length; });
check(pkg.license === OURS && /^## License\n+GPL-3\.0-or-later\./m.test(readme) && stated.length >= 10 && bareOnes.length === 0 &&
      (engineBare.length === 0 || /Where a file's header says GPL-3\.0, it\s+means this licence/.test(readme)),
  'the licence is ' + OURS + ' in package.json, the README and each of the ' + stated.length + ' files of the page and the lab that state it (' +
  engineBare.length + ' files under realsand/ say GPL-3.0 until the next engine build; the README says what that means)', bareOnes.join('; '));
var c5 = bare(' * Zero dependencies. License: GPL-3.0.\n * second line\n  Part of the Hourglass project (GPL-3.0); the solver\n'),
    c6 = bare(' * License: GPL-3.0-or-later.\n  (GPL-3.0-or-later); "license": "GPL-3.0-or-later"\n');
check(c5.length === 2 && /^line 1: /.test(c5[0]) && /^line 3: /.test(c5[1]) && c6.length === 0,
  '... and that check finds a header with the bare GPL-3.0, and none in one that says ' + OURS + ' (control)', c5.join('; '));
// a script the page loads from a folder of its own is one of its files
var inFolder = PAGE.filter(function (f) { return f.indexOf('/') >= 0; });
var c7 = licenceIn(ownFiles(PAGE.concat(['control-only/piece.js'])), function (f) { return f === 'control-only/piece.js' ? '/*\n * License: GPL-3.0.\n */\n' : textOf(f); });
check(PAGE.every(function (f) { return OWN.indexOf(f) >= 0; }) && added(c7.bare, bareOnes).length === 1 && /^control-only\/piece\.js line 2: /.test(added(c7.bare, bareOnes)[0]) &&
      inFolder.every(function (f) { return ownFiles([]).indexOf(f) < 0; }),            // (the root's files and the lab's alone would leave them unread)
  '... the scripts index.html loads are among those files wherever they live (' + (inFolder.join(', ') || 'none in a folder now') +
  '), and one in a folder whose header has the bare GPL-3.0 is found (control)', added(c7.bare, bareOnes).join('; '));

// the light lab (lab/light/, all this project's own) states it as the page does
var lightOwn = OWN.filter(function (f) { return f.indexOf('lab/light/') === 0; }), lightStated = stated.filter(function (f) { return f.indexOf('lab/light/') === 0; });
var c8 = licenceIn(OWN, function (f) { return f === 'lab/light/stills.mjs' ? '/*\n * License: GPL-3.0.\n */\n' : textOf(f); });
check(lightOwn.length >= 15 && lightStated.length >= 12 && added(c8.bare, bareOnes).length === 1 && /^lab\/light\/stills\.mjs line 2: /.test(added(c8.bare, bareOnes)[0]),
  '... the light lab\'s ' + lightOwn.length + ' files are among them (' + lightStated.length + ' state the licence), and one of them with the bare GPL-3.0 is found (control)', added(c8.bare, bareOnes).join('; '));

/* ---- the notices: whole in the file, and shown by the app ---- */
function words(t) { return String(t).replace(/\s+/g, ' ').trim(); }
/** The notices of a LICENSES.md: every heading followed by a fenced text: [{ name, text }], the text's white space made single spaces. */
function noticesOf(md) {
  var out = [], re = /^## +(.+?) *\n+```[^\n]*\n([\s\S]*?)\n```/gm, m;
  while ((m = re.exec(md))) out.push({ name: m[1], text: words(m[2]) });
  return out;
}
// What each licence's own words are, as far as this check needs them: what stands before its copyright line
// and right after it, the words each of its parts begins and ends with, in order, and how many words it has
// without the copyright line. (The parts between are held by the count, and by the second copy in app.js.)
var LICENCES = [
  { id: 'MIT', head: /\bMIT\b/, before: 'MIT License', after: 'Permission is hereby granted, free of charge, to any person obtaining a copy', count: 164, parts: [
    'MIT License',
    'Permission is hereby granted, free of charge, to any person obtaining a copy',
    'subject to the following conditions:',
    'The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.',
    'THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED,',
    'IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY,',
    'OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.'] },
  { id: 'BSD-3-Clause', head: /\bBSD-3-Clause\b/, before: '', after: 'Redistribution and use in source and binary forms, with or without modification,', count: 217, parts: [
    'Redistribution and use in source and binary forms, with or without modification,',
    'are permitted provided that the following conditions are met:',
    '1. Redistributions of source code must retain the above copyright notice, this list of conditions and the following disclaimer.',
    '2. Redistributions in binary form must reproduce the above copyright notice, this list of conditions and the following disclaimer',
    'in the documentation and/or other materials provided with the distribution.',
    '3. Neither the name of',
    'may be used to endorse or promote products derived from this software without specific prior written permission.',
    'THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS" AND ANY EXPRESS OR IMPLIED WARRANTIES,',
    'ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT OWNER OR CONTRIBUTORS BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES',
    'EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.'] }
];
/** What a notice lacks of licence L: [] when it has its copyright line and the licence's words whole. */
function noticeLacks(text, L) {
  var out = [], t = words(text), at = t.indexOf(L.after), line = at >= L.before.length && t.indexOf(L.before) === 0 ? t.slice(L.before.length, at).trim() : null, from = 0;
  if (line === null) out.push('does not begin "' + (L.before ? L.before + ', ' : '') + 'Copyright ..., ' + L.after.slice(0, 30) + '..."');
  else if (!/^Copyright \(c\) \d{4} \S.*\S$/.test(line)) out.push('its copyright line is "' + line + '"');
  L.parts.forEach(function (part) {
    var i = t.indexOf(part, from);
    if (i < 0) out.push((t.indexOf(part) < 0 ? 'lacks' : 'has out of its place') + ' "' + (part.length > 60 ? part.slice(0, 57) + '...' : part) + '"');
    else from = i + part.length;
  });
  var last = L.parts[L.parts.length - 1], n = (line ? words(t.replace(line, ' ')) : t).split(' ').length;
  if (t.slice(-last.length) !== last) out.push('does not end "...' + last.slice(-40) + '"');
  if (n !== L.count) out.push('has ' + n + ' words without its copyright line, where the licence has ' + L.count);
  return out;
}
/** The licences the table's third column names for the originals (the GPL is this project's own: LICENSE, at the root). */
function namedLicences(md) {
  var col = rows(md).map(function (r) { return r.cells[2]; }).join(' | ');
  return LICENCES.filter(function (L) { return L.head.test(col); });
}
/** What is wrong with a LICENSES.md's notices: each licence its table names has one, whole; and no fenced text stands under a heading that names none of them. */
function fileProblems(md) {
  if (md === null) return [NOTHING];
  var ns = noticesOf(md), out = [], named = namedLicences(md);
  if (named.length !== LICENCES.length) out.push('the table names ' + (named.map(function (L) { return L.id; }).join(', ') || 'no licence') + ' for the originals, not ' + LICENCES.map(function (L) { return L.id; }).join(' and '));
  LICENCES.forEach(function (L) {
    var mine = ns.filter(function (n) { return L.head.test(n.name); });
    if (mine.length !== 1) { out.push(L.id + ': ' + (mine.length || 'no') + ' notice' + (mine.length > 1 ? 's' : '') + ' under a heading that names it'); return; }
    noticeLacks(mine[0].text, L).forEach(function (x) { out.push('"' + mine[0].name + '" ' + x); });
  });
  ns.forEach(function (n) { if (!LICENCES.some(function (L) { return L.head.test(n.name); })) out.push('"' + n.name + '" is a notice of none of them'); });
  return out;
}
var FILE_NOTICES = noticesOf(MD), fp = fileProblems(MD);
check(fp.length === 0 && FILE_NOTICES.length === 2, TABLE + ' has the full text of each licence its table names for an original, with its copyright line: ' +
  FILE_NOTICES.map(function (n) { return '"' + n.name + '" (' + n.text.split(' ').length + ' words)'; }).join(', '), fp.join('; '));
// controls: the file with a notice gone, cut short, without its copyright line, with a part taken out of the middle, and with its heading no longer naming the licence
// (a control whose own change finds nothing to change, its text gone from the file, gives null: its check then fails, saying so)
var NOTHING = 'THE CONTROL\'S OWN CHANGE CHANGED NOTHING (the text it changes is no longer there)';
function cut(md, from, to) { var out = md.replace(from, to); return out === md ? null : out; }
var f1 = fileProblems(cut(MD, /## Smoosh: MIT License\n+```\n[\s\S]*?\n```\n/, '')),
    f2 = fileProblems(cut(MD, /\nTHIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS[^\n]*\n/, '\n')),
    f3 = fileProblems(cut(MD, 'Copyright (c) 2024 Alex Birch & Erik Sombroek\n\n', '')),
    f4 = fileProblems(cut(MD, 'FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. ', '')),
    f5 = fileProblems(cut(MD, '## EA PB-MPM: BSD-3-Clause', '## EA PB-MPM')),
    f6 = fileProblems(cut(MD, 'Copyright (c) 2024 Electronic Arts Inc. All rights reserved.', '(c) Electronic Arts'));
check(f1.length === 1 && /^MIT: no notice/.test(f1[0]) && f2.length >= 2 && f2.every(function (x) { return /^"EA PB-MPM: BSD-3-Clause" /.test(x); }) && /does not end/.test(f2.join()) &&
      f3.length === 1 && /Smoosh.*copyright line|Smoosh.*does not begin/.test(f3[0]) && f4.length === 1 && /has 157 words/.test(f4[0]) &&
      f5.length === 2 && /^BSD-3-Clause: no notice/.test(f5[0]) && /is a notice of none/.test(f5[1]) && f6.length === 1 && /its copyright line is/.test(f6[0]),
  '... a file without the MIT notice, with the BSD disclaimer cut off, without Smoosh\'s copyright line, with seven words gone from the middle of the MIT text, with a heading that no longer names its licence, and with EA\'s copyright line no copyright line, each fails with its own findings (control)',
  [f1, f2, f3, f4, f5, f6].map(function (f, i) { return (i + 1) + ': ' + (f.join(', ') || 'NOTHING FOUND'); }).join(' | '));

/* the sheet: app.js's own code, run on a stand-in page */
/** A banner's section of app.js: from the line that opens its banner to the line before the next banner. */
function section(src, title) {
  var lines = src.split('\n'), open = /^\s*\/\* =+\s*$/, at = [];
  lines.forEach(function (l, i) { if (i > 0 && open.test(lines[i - 1]) && l.replace(/^\s*\*\s+/, '').trim() === title) at.push(i - 1); });
  if (at.length !== 1) throw new Error('app.js has ' + (at.length || 'no') + ' section titled "' + title + '"');
  var end = at[0] + 2;
  while (end < lines.length && !open.test(lines[end])) end++;
  return lines.slice(at[0], end).join('\n') + '\n';
}
/** One function of app.js's top level (two spaces in), as text. */
function fnText(src, name) {
  var m = new RegExp('\\n  function ' + name + '\\([^)]*\\) \\{\\n[\\s\\S]*?\\n  \\}\\n').exec(src);
  if (!m) throw new Error('app.js has no function ' + name + ' to run');
  return m[0];
}
/** A stand-in element: what the sheet's code asks of one (a class, attributes, children, its words). */
function El(tag) { this.tagName = String(tag).toUpperCase(); this.className = ''; this.attrs = {}; this.children = []; this.own = ''; }
El.prototype.appendChild = function (c) { this.children.push(c); return c; };
El.prototype.setAttribute = function (k, v) { this.attrs[k] = String(v); };
Object.defineProperty(El.prototype, 'textContent', {
  get: function () { return this.own + this.children.map(function (c) { return c.textContent; }).join(''); },
  set: function (v) { this.children = []; this.own = String(v); }
});
function all(el, test, out) {
  out = out || [];
  (el.children || []).forEach(function (c) { if (c instanceof El) { if (test(c)) out.push(c); all(c, test, out); } });
  return out;
}
/**
 * The About sheet as app.js builds it: its "About and licences" section (with the two functions it
 * takes from elsewhere in app.js, patEl and pageVersion, as they are) run on a stand-in page whose
 * hourglass-version is `version`, and its link tapped. What the sheet then holds:
 * { blocks, notices: [{ name, text }], text, links: [{ href, target, rel, text }], opened, focusable }.
 */
function aboutBuilt(appSrc, version) {
  var body = new El('div'), taps = [], opened = [];
  var page = {
    document: {
      createElement: function (t) { return new El(t); },
      createTextNode: function (t) { return { textContent: String(t) }; },
      querySelector: function (q) { return /hourglass-version/.test(q) ? { getAttribute: function (k) { return k === 'content' ? version : null; } } : null; }
    },
    sheetAbout: { id: 'sheet-about', querySelector: function (q) { return q === '.about-body' ? body : null; } },
    aboutOpen: { addEventListener: function (type, fn) { if (type === 'click') taps.push(fn); } },
    buzz: function () {}, openSheet: function (el) { opened.push(el && el.id); }, tuneBody: { scrollTop: 0 }
  };
  vm.runInNewContext('(function () {\n' + fnText(appSrc, 'patEl') + fnText(appSrc, 'pageVersion') + section(appSrc, 'About and licences') + '\n})();', page, { filename: 'app.js (About and licences)' });
  if (taps.length !== 1) throw new Error('the section gives its link ' + taps.length + ' click listeners');
  taps[0]();
  taps[0]();                                           // (opened again: built once)
  return {
    blocks: body.children.map(function (b) { return b.attrs['data-block'] || ''; }),
    notices: all(body, function (e) { return e.className === 'about-notice'; }).map(function (n) {
      return { name: n.children.length ? words(n.children[0].textContent) : '', text: words(n.children.slice(1).map(function (c) { return c.textContent; }).join(' ')) };
    }),
    text: words(body.children.map(function (b) { return b.textContent; }).join(' ')),
    links: all(body, function (e) { return e.tagName === 'A'; }).map(function (a) { return { href: a.href, target: a.target, rel: a.rel, text: a.textContent }; }),
    opened: opened
  };
}
/** How a sheet's notices differ from a file's: [] when they are the same names in the same order, word for word. */
function sheetDiffers(built, fileNotices) {
  var out = [];
  if (built.notices.length !== fileNotices.length) out.push('the sheet shows ' + built.notices.length + ' notices, the file has ' + fileNotices.length);
  fileNotices.forEach(function (f, i) {
    var b = built.notices[i];
    if (!b) return;
    if (b.name !== f.name) out.push('notice ' + (i + 1) + ' is named "' + b.name + '" in the sheet, "' + f.name + '" in the file');
    if (b.text !== f.text) {
      var x = b.text.split(' '), y = f.text.split(' '), k = 0;
      while (k < x.length && k < y.length && x[k] === y[k]) k++;
      out.push('"' + f.name + '": the sheet has ' + x.length + ' words, the file ' + y.length + '; they part at word ' + (k + 1) + ' ("' + (x[k] || '(the end)') + '" for "' + (y[k] || '(the end)') + '")');
    }
  });
  return out;
}
var APP = textOf('app.js'), META = paths.attr((/<meta\b[^>]*\bname=["']?hourglass-version["']?[^>]*>/i.exec(textOf('index.html')) || [''])[0], 'content');
var swBox = { self: { addEventListener: function () {}, location: { origin: 'http://x' } }, URL: URL };
vm.runInNewContext(textOf('sw.js'), swBox);
var VERSION = String(swBox.VERSION);
var built = null, builtWhy = '';
try { built = aboutBuilt(APP, META); } catch (e) { builtWhy = String(e && e.message || e).split('\n')[0]; }
var sd = built ? sheetDiffers(built, FILE_NOTICES) : [builtWhy];
check(!!built && sd.length === 0 && built.notices.length === 2 && built.opened.join() === 'sheet-about,sheet-about',
  'the sheet app.js builds (its "About and licences" section run on a stand-in page, its link tapped) shows the file\'s notices, the same names in the same order, word for word' +
  (built ? ': ' + built.notices.map(function (n) { return '"' + n.name + '"'; }).join(', ') + ', after the blocks ' + built.blocks.join(', ') : ''), sd.join('; '));
// controls: copies of app.js with a notice gone from its table, a word changed, a paragraph gone, and a sheet that
// leaves the texts out though the table has them; and the file changed where app.js is not
function appCopy(from, to) { var out = APP.replace(from, to); return out === APP ? null : out; }
function differs(src, notices) {
  if (src === null || notices === null) return [NOTHING];
  try { return sheetDiffers(aboutBuilt(src, META), notices || FILE_NOTICES); } catch (e) { return ['could not be built: ' + String(e && e.message || e).split('\n')[0]]; }
}
var yearMd = cut(MD, 'Copyright (c) 2024 Alex Birch & Erik Sombroek', 'Copyright (c) 2025 Alex Birch & Erik Sombroek');
var s1 = differs(appCopy(/,\n    \{ name: 'EA PB-MPM: BSD-3-Clause', text: \[\n[\s\S]*?\n    \] \}\n  \];/, '\n  ];')),
    s2 = differs(appCopy('WARRANTIES OF MERCHANTABILITY, FITNESS', 'WARRANTIES OF MERCHANTIBILITY, FITNESS')),
    s3 = differs(appCopy(/      'The above copyright notice and this permission notice shall be included[^\n]*\n/, '')),
    s4 = differs(appCopy("        n.text.forEach(function (t) { one.appendChild(patEl('p', '', t)); });\n", '')),
    s5 = differs(APP, yearMd === null ? null : noticesOf(yearMd)),
    s6 = differs(appCopy("{ name: 'Smoosh: MIT License', text: [", "{ name: 'MIT License', text: ["));
check(s1.length === 1 && /shows 1 notices, the file has 2/.test(s1[0]) && s2.length === 1 && /MERCHANTIBILITY/.test(s2[0]) && s3.length === 1 && /Smoosh.*they part at word/.test(s3[0]) &&
      s4.length === 2 && /the sheet has 1 words/.test(s4[0]) && s5.length === 1 && /"2024" for "2025"/.test(s5[0]) && s6.length === 1 && /is named "MIT License" in the sheet/.test(s6[0]),
  '... a copy of app.js without the BSD notice, with one word of the MIT text misspelt, with a paragraph of it gone, whose sheet leaves the texts out of each notice (the table whole), and with a notice under another name, ' +
  'and the file with a year changed that app.js has not, each fails (control)',
  [s1, s2, s3, s4, s5, s6].map(function (f, i) { return (i + 1) + ': ' + (f.join(', ') || 'NOTHING FOUND'); }).join(' | '));

/** What is wrong with what a built sheet says of the source, on a page of `version` whose worker names `swVersion`: [] when in order. */
function sourceProblems(b, version, swVersion) {
  var out = [], tag = /this version is the tag (\S+?)\.(?= |$)/.exec(b.text), a = b.links[0];
  if (version === null || 'hourglass-v' + version !== swVersion) out.push('index.html\'s hourglass-version is ' + version + ', sw.js\'s VERSION ' + swVersion);
  if (!tag) out.push('the sheet names no tag ("this version is the tag v...")');
  else if (tag[1] !== 'v' + version) out.push('the sheet names the tag ' + tag[1] + ' on a page of version ' + version);
  if (b.text.indexOf('Version ' + version + ' ') < 0) out.push('the sheet does not say "Version ' + version + '"');
  if (b.links.length !== 1) out.push('the sheet has ' + b.links.length + ' links');
  else {
    if (!/^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(a.href)) out.push('the link goes to ' + a.href + ', not to a repository\'s own page');
    if (a.target !== '_blank' || !/(^| )noopener( |$)/.test(a.rel || '')) out.push('the link does not open outside the app (target ' + JSON.stringify(a.target) + ', rel ' + JSON.stringify(a.rel) + ')');
    if (a.href.indexOf(a.text) < 0 || !a.text) out.push('the link\'s words are "' + a.text + '", not its address');
  }
  return out;
}
var OTHER = '9.87.6', builtOther = null;
try { builtOther = aboutBuilt(APP, OTHER); } catch (e) { /* (said by the check above) */ }
var sp = built && builtOther ? sourceProblems(built, META, VERSION).concat(sourceProblems(builtOther, OTHER, 'hourglass-v' + OTHER)) : ['the sheet could not be built'];
check(sp.length === 0, 'the sheet says "Version ' + META + '" and names the tag v' + META + ', index.html\'s hourglass-version and sw.js\'s VERSION (' + VERSION + '); the number is the page\'s, typed nowhere ' +
  '(on a page of version ' + OTHER + ' the same code names v' + OTHER + '); its one link goes to the repository\'s own page' + (built && built.links[0] ? ' (' + built.links[0].href + ')' : '') + ', never to a tag\'s, and opens outside the app',
  sp.join('; '));
function sourceOf(src, version, sw) {
  if (src === null) return [NOTHING];
  try { return sourceProblems(aboutBuilt(src, version), version, sw); } catch (e) { return ['could not be built: ' + String(e && e.message || e).split('\n')[0]]; }
}
var t1 = sourceOf(appCopy("    return v === 'unknown' ? '' : 'v' + v;\n", "    return 'v" + META + "';\n"), OTHER, 'hourglass-v' + OTHER),
    t2 = sourceOf(APP, META, 'hourglass-v' + OTHER),
    t3 = sourceOf(appCopy("  var SOURCE_URL = 'https://github.com/Elkhanany/hourglass';", "  var SOURCE_URL = 'https://github.com/Elkhanany/hourglass/tree/v" + META + "';"), META, VERSION),
    t4 = sourceOf(appCopy("      a.target = '_blank'; a.rel = 'noopener';", "      a.target = '_blank';"), META, VERSION),
    t5 = sourceOf(appCopy("      a.target = '_blank'; a.rel = 'noopener';", "      a.rel = 'noopener';"), META, VERSION),
    t6 = sourceOf(appCopy("tag ? '; this version is the tag ' + tag + '.' : '.'", "'.'"), META, VERSION);
check(t1.length === 1 && /names the tag v/.test(t1[0]) && t2.length === 1 && /sw\.js's VERSION/.test(t2[0]) && t3.length === 1 && /not to a repository's own page/.test(t3[0]) &&
      t4.length === 1 && /does not open outside the app/.test(t4[0]) && t5.length === 1 && /does not open outside the app/.test(t5[0]) && t6.length === 1 && /names no tag/.test(t6[0]),
  '... a copy of app.js with the tag\'s number typed (found on a page of another version), a page whose version is not the worker\'s, a link to the tag\'s address, a link without rel="noopener", one without target="_blank", ' +
  'and a sheet that names no tag, each fails with its own one finding (control)',
  [t1, t2, t3, t4, t5, t6].map(function (f, i) { return (i + 1) + ': ' + (f.join(', ') || 'NOTHING FOUND'); }).join(' | '));

console.log('check-licences: ' + (count - failures) + '/' + count + ' passed');
if (failures) process.exitCode = 1;
