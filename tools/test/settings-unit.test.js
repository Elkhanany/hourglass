#!/usr/bin/env node
/*
 * The settings store (app/settings.js), in Node, in a moment.
 *
 *  1. The records: one per saved key, well formed; their ids and defaults are those of the
 *     app's settings before the store, in the same order.
 *  2. The loader, differential: app.js's "Settings (persisted)" section as it was before the
 *     store (kept byte for byte in tools/test/base/app-settings-section.txt) and the store are
 *     run on the same 500 saved states (hand-written edge cases and generated ones: missing
 *     keys, wrong types, values out of range, a save that is not JSON, "?t=" queries, with and
 *     without a version, storage that throws). Each must give the same settings (the same keys
 *     in the same order, the same values), the same saved JSON byte for byte, the same calls on
 *     storage and the same answer to "was a duration asked for"; and again on a second launch
 *     from what was saved. And so must app.js's Settings section of today, the few lines that
 *     call the store, run as they run in app.js (cut by its banners) over the store.
 *     The old section knows the 31 keys the app had before the store. They are the store's
 *     first records, in their order; a record added since comes after them, and is left out of
 *     this comparison (out of the values, and out of the saved JSON where a save was written),
 *     so a new setting needs no change here.
 *     Four differences from the old section are made on purpose (deliberate(), versionNow() and
 *     classicGrain() below), and the store is held to them: a saved theme that is one of the names every object has (each own
 *     name of Object.prototype: 'toString', '__proto__', 'valueOf' ...) passed the old check,
 *     and was kept and saved (in 1.13.0 it stopped the app at every launch): the store gives the default material ('sahara');
 *     and where the storage could not be read (getItem threw), the old section saved the
 *     defaults over whatever was there: the store reads again before it writes, and while
 *     that throws too, it writes nothing (the save is left as it was); and from 1.22.0 (no
 *     switch for Real sand) a save of a version before 3 with Real sand off comes up with it
 *     on, and the version is today's (4), not 2; and from 1.28.0 (no choice of grain) a saved
 *     grain of 1 or 2 comes up, and is saved, 0.
 *  3. The migrations: the version steps (Real sand on, once, for a save from before version 2,
 *     and again for one from before version 3; Daytime and the hidden half of Surround, for one
 *     from before version 4: sections 4e, 4h and 4o),
 *     and a record's `from` (the value for a save without the key), on a made-up store; every
 *     record of the app with a `from` has its example in FROM below.
 *  4. The names: every settings.<name> in app.js is a record, every key it binds with
 *     bindSwitch is a switch, and every record is named or bound there.
 *  5. save(), a blocked storage, bindSwitch (the loaded value shown; then set, save and the
 *     callback, inside the event), onsave (told of each save that was written, with its text,
 *     and of no other), save()'s answer (true for a save that was written, and for no other),
 *     and that the file reads nothing when it loads.
 * Each rule has its control: a store, a table or a copy of app.js that breaks it must fail the
 * same check.
 *
 *   node tools/test/settings-unit.test.js [--base <commit>] [--write]
 *
 * --base <commit> (or HOURGLASS_BASE): the kept section must be that commit's, cut from its
 * app.js by its banners; with --write it is written from it (and its hash below changes).
 */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
var paths = require('./lib/paths.js');
var base = require('./lib/base.js');
var scan = require('./lib/scan.js');
var ROOT = paths.ROOT;
var count = 0, failures = 0;
function check(ok, what, detail) {
  count++; if (!ok) failures++;
  console.log((ok ? 'ok    ' : 'FAIL  ') + what + (detail ? '  — ' + detail : ''));
}
function sha(s) { return crypto.createHash('sha256').update(s).digest('hex'); }

/* ---- the store, and the section it replaced -------------------------------------------- */
var STORE_FILE = paths.script('settings.js');
require(path.join(ROOT, STORE_FILE));
var S = globalThis.HourglassSettings;
var PH = require('./lib/load-physics.js').P, THEMES = PH.THEMES;
var REG = { themes: THEMES, sands: PH.SANDS, finishes: PH.FINISHES, finishOf: PH.finishOf };      // (what app.js hands the store)
var KEY = 'hourglass.settings.v1';

// the kept section: pinned, so that a change to it is made on purpose
var SECTION_SHA = '32a9a4e87fed60ebc730bc46aed4185db1569d24c7c155f995596ea5d612dc6d';
var rev = base.asked();
if (rev && base.writing()) fs.writeFileSync(base.SECTION, base.section(base.show(rev, 'app.js'), 'Settings (persisted)'));
var SECTION = fs.readFileSync(base.SECTION, 'utf8');
check(sha(SECTION) === SECTION_SHA && /var KEY = 'hourglass\.settings\.v1';/.test(SECTION) && /function save\(\)/.test(SECTION),
  'the kept section (tools/test/base/app-settings-section.txt, ' + (SECTION.split('\n').length - 1) + ' lines) is the one this test was written against (its SHA-256)',
  sha(SECTION));
check(sha(SECTION + ' ') !== SECTION_SHA, '... and a byte more in it would fail that (control)');
if (rev) {
  var cut = null, why = '';
  try { cut = base.section(base.show(rev, 'app.js'), 'Settings (persisted)'); } catch (e) { why = String(e.stderr || e.message).trim().split('\n')[0]; }
  check(cut === SECTION, 'the kept section is app.js\'s "Settings (persisted)" section at ' + rev + ', byte for byte, cut by its banners', why);
  var moved = null;
  try { moved = base.section(base.show(rev, 'app.js').replace('var KEY = ', 'var KEY2 = '), 'Settings (persisted)'); } catch (e) {}
  check(moved !== null && moved !== SECTION, '... and that commit\'s section with one name changed is not it (control)');
}

/**
 * The old loader: the section run as it ran in app.js (strict, inside a function), in a vm
 * context whose localStorage, location and P are the test's.
 */
var refBox = { P: { THEMES: THEMES }, location: { search: '' }, __storage: null };
Object.defineProperty(refBox, 'localStorage', { get: function () { return refBox.__storage(); }, enumerable: true });
vm.createContext(refBox);
var refScript = new vm.Script('(function () {\n\'use strict\';\n' + SECTION + '\nreturn { settings: settings, save: save, qt: qt };\n})()', { filename: 'app-settings-section.txt' });

/** A localStorage of the test's: what it holds, the calls made on it, and how it fails. */
function Storage(text, mode) {
  var st = { data: {}, ops: [], reached: 0, mode: mode || 'ok' };
  if (text !== null) st.data[KEY] = text;
  st.api = {
    getItem: function (k) {
      st.ops.push('get ' + k);
      if (st.mode === 'noget') throw new Error('SecurityError');
      if (st.mode === 'getonce' && !st.failedOnce) { st.failedOnce = true; throw new Error('SecurityError'); }
      return Object.prototype.hasOwnProperty.call(st.data, k) ? st.data[k] : null;
    },
    setItem: function (k, v) {
      st.ops.push('set ' + k);
      if (st.mode === 'noset') throw new Error('QuotaExceededError');
      st.data[k] = String(v);
      st.wrote = true;
    }
  };
  /** Reaching the storage itself (window.localStorage): where storage is blocked, this throws. */
  st.reach = function () {
    st.reached++;
    if (st.mode === 'blocked') throw new Error('SecurityError: the operation is insecure');
    return st.api;
  };
  return st;
}
function entries(o) { return Object.keys(o).map(function (k) { return [k, o[k]]; }); }
/** One launch of the old loader: load, then save. */
function runRef(text, search, mode) {
  var st = Storage(text, mode);
  refBox.__storage = st.reach;
  refBox.location = { search: search };
  var r = refScript.runInContext(refBox);
  var out = { values: entries(r.settings), asked: r.qt ? +r.qt[1] * 1000 : null };
  r.save();
  out.json = Object.prototype.hasOwnProperty.call(st.data, KEY) ? st.data[KEY] : null;
  out.ops = st.ops; out.reached = st.reached; out.wrote = !!st.wrote; out.before = text; out.mode = mode;
  return out;
}
/*
 * The differences from the old section made on purpose. The old launch is made into what the store
 * must give; true when it changed something.
 *  - A storage whose getItem throws ('noget'): the old section saved the defaults over the save.
 *    The store reads again before it writes; that throws too, so it writes nothing: the save is
 *    as it was, and the calls on storage are two reads.
 *  - A saved theme that is a name every object has (an own name of Object.prototype, which THEMES
 *    only inherits) was kept by the old check (`!!THEMES[v]`); the store gives the default
 *    material: the theme 'sahara', in the values and in the JSON it wrote.
 */
var INHERITED = Object.getOwnPropertyNames(Object.prototype);
function inherited(v) { return typeof v === 'string' && INHERITED.indexOf(v) >= 0 && !Object.prototype.hasOwnProperty.call(THEMES, v); }
function deliberate(out) {
  var changed = false, o;
  if (out.mode === 'noget' && out.wrote) {
    out.json = out.before;                      // (null when nothing was saved)
    out.ops = out.ops.map(function (op) { return op.replace(/^set /, 'get '); });
    out.wrote = false;
    changed = true;
  }
  out.values.forEach(function (e) { if (e[0] === 'theme' && inherited(e[1])) { e[1] = 'sahara'; changed = true; } });
  if (changed && out.json !== null && out.wrote) {
    o = JSON.parse(out.json);
    if (inherited(o.theme)) { o.theme = 'sahara'; out.json = JSON.stringify(o); }
  }
  return changed;
}
/*
 * The third difference made on purpose (1.22.0): the store's version is a later one (4 now), and a step turns Real
 * sand on for a save whose version is not a number of 3 or more (the old section kept a false of
 * version 2). Made on the old launch, in its values and in the JSON it wrote; the number of
 * launches whose Real sand it turned on.
 */
function versionNow(out) {
  var n = 0, saved = null, o;
  try { saved = JSON.parse(out.before); } catch (e) { saved = null; }
  var keep = !!saved && typeof saved.v === 'number' && saved.v >= 3;
  out.values.forEach(function (e) {
    if (e[0] === 'v' && e[1] === 2) e[1] = 4;
    if (e[0] === 'realSand' && e[1] === false && !keep) { e[1] = true; n++; }
  });
  if (out.json !== null && out.wrote) {
    o = JSON.parse(out.json);
    if (o.v === 2) o.v = 4;
    if (n && o.realSand === false) o.realSand = true;
    out.json = JSON.stringify(o);
  }
  return n;
}
/*
 * The fourth (1.28.0): there is one grain, the classic one. The old section kept a saved 1 (fine) and 2 (finest);
 * the store gives 0. Made on the old launch, in its values and in the JSON it wrote; true when it changed something.
 */
function classicGrain(out) {
  var changed = false, o;
  out.values.forEach(function (e) { if (e[0] === 'grain' && (e[1] === 1 || e[1] === 2)) { e[1] = 0; changed = true; } });
  if (changed && out.json !== null && out.wrote) {
    o = JSON.parse(out.json);
    o.grain = 0;
    out.json = JSON.stringify(o);
  }
  return changed;
}
// The keys the app had before the store (31): the old section's, which the store's first records
// must be, in that order. A record added since comes after them.
var OLD = runRef(null, '', 'ok').values.length;
/**
 * A launch over a store, held to the old keys: the keys added since are taken out of the
 * values, and out of the saved JSON where this launch wrote it (the whole save is kept as
 * `full`: the second launch starts from it).
 */
function oldKeysOnly(out, keys, wrote) {
  var newer = keys.slice(OLD), o;
  out.full = out.json;
  if (!newer.length) return out;
  out.values = out.values.filter(function (e) { return newer.indexOf(e[0]) < 0; });
  if (out.json !== null && wrote) {
    o = JSON.parse(out.json);
    newer.forEach(function (k) { delete o[k]; });
    out.json = JSON.stringify(o);
  }
  return out;
}
/**
 * A store as a launch: load, then save. `how`: the storage handed over as the function (as
 * app.js does) or as the object.
 */
function storeRun(store, how) {
  return function (text, search, mode) {
    var st = Storage(text, mode);
    var values = store.load(how === 'object' ? st.api : st.reach, search, REG);
    var p = store.preset(search);
    var out = { values: entries(values), asked: p ? p.durationMs : null };
    store.save(values);
    out.json = Object.prototype.hasOwnProperty.call(st.data, KEY) ? st.data[KEY] : null;
    out.ops = st.ops; out.reached = st.reached;
    return oldKeysOnly(out, store.KEYS, st.wrote);
  };
}
/**
 * A Settings section of app.js over a store, as a launch: the section run as it runs in
 * app.js (strict, inside a function), where window.HourglassSettings is the store and
 * localStorage, location and P are the test's; then its save(). A section that throws is a
 * launch that built nothing.
 */
function sectionRun(text0, store) {
  var box = { P: { THEMES: THEMES }, location: { search: '' }, HourglassSettings: store, __storage: null };
  Object.defineProperty(box, 'localStorage', { get: function () { return box.__storage(); }, enumerable: true });
  box.window = box;
  vm.createContext(box);
  var script = new vm.Script('(function () {\n\'use strict\';\n' + text0 + '\nreturn { settings: settings, save: save, qt: qt };\n})()', { filename: 'app.js, Settings (persisted)' });
  return function (text, search, mode) {
    var st = Storage(text, mode), r, out;
    box.__storage = st.reach;
    box.location = { search: search };
    try { r = script.runInContext(box); } catch (e) {
      return { values: [['(the section threw: ' + e.message + ')', true]], asked: null, json: null, full: null, ops: st.ops, reached: st.reached };
    }
    out = { values: entries(r.settings), asked: r.qt ? r.qt.durationMs : null };
    r.save();
    out.json = Object.prototype.hasOwnProperty.call(st.data, KEY) ? st.data[KEY] : null;
    out.ops = st.ops; out.reached = st.reached;
    return oldKeysOnly(out, store.KEYS, st.wrote);
  };
}
function show(v) { return typeof v === 'number' && 1 / v === -Infinity ? '-0' : typeof v === 'string' ? JSON.stringify(v) : String(v); }
/** How two launches differ: [] when they are the same. */
function differ(a, b) {
  var out = [];
  var ka = a.values.map(function (e) { return e[0]; }).join(), kb = b.values.map(function (e) { return e[0]; }).join();
  if (ka !== kb) out.push('keys ' + kb + ' for ' + ka);
  else a.values.forEach(function (e, i) {
    if (!Object.is(e[1], b.values[i][1])) out.push(e[0] + ' ' + show(b.values[i][1]) + ' for ' + show(e[1]));
  });
  if (a.json !== b.json) out.push('saved ' + b.json + ' for ' + a.json);
  if (a.ops.join() !== b.ops.join()) out.push('storage calls ' + b.ops.join() + ' for ' + a.ops.join());
  if (a.reached !== b.reached) out.push('storage reached ' + b.reached + ' times for ' + a.reached);
  if (a.asked !== b.asked) out.push('duration asked ' + b.asked + ' for ' + a.asked);
  return out;
}
/**
 * A case on the old loader and on a launch over the store (storeRun, sectionRun): the first
 * launch, and a second one from what the first saved. (`handed`: the Storage was handed over
 * itself, so the store never reaches for it, and that count is left out.)
 */
function compare(run, c, handed) {
  var a = runRef(c.text, c.search, c.mode), b = run(c.text, c.search, c.mode);
  deliberate(a); versionNow(a); classicGrain(a);
  if (handed) b.reached = a.reached;
  var out = differ(a, b);
  if (!out.length && a.json !== null) {
    var a2 = runRef(a.json, '', 'ok'), b2 = run(b.full, '', 'ok');
    deliberate(a2); versionNow(a2); classicGrain(a2);
    if (handed) b2.reached = a2.reached;
    out = differ(a2, b2).map(function (d) { return 'second launch: ' + d; });
  }
  return out;
}

/* ---- 1. the records -------------------------------------------------------------------- */
/** What is wrong with a table of records: [] when it is well formed. */
function tableProblems(records) {
  var out = [], seen = {};
  records.forEach(function (r, i) {
    var t = typeof r.default;
    if (typeof r.id !== 'string' || !r.id) { out.push('record ' + i + ' has no id'); return; }
    if (seen[r.id]) out.push(r.id + ' is there twice');
    seen[r.id] = true;
    if (t !== 'string' && t !== 'number' && t !== 'boolean') out.push(r.id + ': its default is ' + (r.default === null ? 'null' : t));
    if (t === 'number' && !isFinite(r.default)) out.push(r.id + ': its default is not finite');
    if ('valid' in r && typeof r.valid !== 'function') out.push(r.id + ': valid is not a function');
    if ('from' in r && typeof r.from !== 'function') out.push(r.id + ': from is not a function');
    Object.keys(r).forEach(function (k) { if (['id', 'default', 'valid', 'from'].indexOf(k) < 0) out.push(r.id + ': an unknown field, ' + k); });
  });
  return out;
}
var fresh = runRef(null, '', 'ok'), table = tableProblems(S.RECORDS);
var ids = S.RECORDS.map(function (r) { return r.id; });
check(S.KEY === KEY && table.length === 0 && S.KEYS.join() === ids.join() && S.RECORDS.length >= 31,
  'the store has ' + S.RECORDS.length + ' records, well formed (an id, a default that is a string, a number or a boolean), under \'' + S.KEY + '\'', table.join('; '));
var bad = tableProblems([{ id: 'a', default: 1 }, { id: 'a', default: null }, { id: 'b', default: 'x', valid: 1, to: 2 }, { default: 2 }, { id: 'c', default: 1 / 0 }]);
check(bad.length === 6, '... and a table with an id twice, a default of null, a valid that is no function, an unknown field, no id and a default that is not finite fails that (control)', bad.join('; '));
function firstRecords(records) { return records.slice(0, OLD).map(function (r) { return r.id + '=' + show(r.default); }).join(' '); }
// (the version's default is the store's version: 2 then, 3 from 1.22.0, 4 from 1.28.0)
var was = fresh.values.map(function (e) { return e[0] + '=' + show(e[0] === 'v' ? S.VERSION : e[1]); }).join(' '), now = firstRecords(S.RECORDS);
check(was === now && OLD === 31, 'the first ' + OLD + ' records are the old settings\', ids and defaults, in the same order (theme to v, whose default is the version)' +
  (S.RECORDS.length > OLD ? '; ' + (S.RECORDS.length - OLD) + ' added since come after them: ' + S.KEYS.slice(OLD).join(', ') : ''), was === now ? '' : now + '  for  ' + was);
check(S.VERSION === 4 && S.STEPS.map(function (s) { return s.v; }).join() === '2,3,4', 'the settings\' version is 4, with three version steps (2, 3 and 4)');

/* ---- 2. the loader, differential ------------------------------------------------------- */
/** mulberry32: the same cases at every run. */
function rng(seed) {
  var a = seed >>> 0;
  return function () {
    a = (a + 0x6D2B79F5) >>> 0;
    var t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
var rand = rng(20261123);
function pick(list) { return list[Math.floor(rand() * list.length)]; }
// values as JSON text, so that a save can hold what JSON.stringify never writes (-0, 1e999)
var GOOD = {
  theme: Object.keys(THEMES).map(function (k) { return JSON.stringify(k); }),
  character: ['"asmr"', '"warm"', '"pure"', '"chime"', '"bamboo"', '"dune"'],
  ambience: ['"none"', '"brook"', '"rain"', '"ocean"', '"waterfall"', '"drips"'],
  breathPattern: ['"calm"', '"box"', '"deep"'],
  volume: ['0', '0.35', '0.8', '1'], ambienceLevel: ['0', '0.5', '0.72', '1'],
  durationMs: ['10000', '60000', '300000', '1500000', '3600000', '5999000'],
  restMs: ['0', '10000', '60000', '300000', '3600000'], rounds: ['1', '2', '4', '12'],
  motionSign: ['0', '1', '-1'], grain: ['0', '1', '2'],
  mendNotes: ['0', '1', '3'], hintZen: ['0', '2', '3'], hintMotion: ['0', '1', '3'],
  realSandFails: ['0', '1', '3'], realSandWhy: ['""', '"Needs WebGPU (iOS 26 or later)"'],
  realSandNa: ['""', '"Mozilla/5.0 (iPhone)"'], realSandNaAt: ['0', '1795400000000'], realSandBuild: ['""', '"4"', '"5"'],
  v: ['1', '2']
};
var ODD = {
  string: ['""', '"x"', '"granite"', '"tuba"', '"toString"', '"constructor"', '"__proto__"', '"hasOwnProperty"', '"SAHARA"', '" sahara"', '"5"', '"null"', '"\\u00fcn\\u00ef"'],
  number: ['-0', '-1', '-5', '0.5', '1.5', '2.5', '3', '5', '7', '13', '99', '9999', '9999.9', '10000.5', '3600001', '5999001', '1e21', '1e-7', '1e999', '-1e999',
           '2147483648', '4294967297', '4294967300', '-4294967295'],
  boolean: ['true', 'false']
};
var WRONG = ['null', '[]', '{}', '[1]', '{"a":1}'];
var QUERIES = ['?t=300', '?t=0', '?t=5', '?t=45', '?t=99999', '?t=100000', '?t=12x', '?x=1&t=45', '?t=45&debug=motion', '?debug=motion&t=7', '?tt=5', '?T=5', '?t=', '?t=5&t=9', '?debug=sand', '?offscreen=1&t=90'];
var tally = { missing: 0, wrongType: 0, odd: 0, query: 0, withV: 0, withoutV: 0, throws: 0, notJson: 0, notObject: 0, extra: 0, shuffled: 0 };
function oneCase() {
  var kind = pick(['sparse', 'full', 'full', 'damaged', 'damaged', 'typical']);
  var present = kind === 'sparse' ? 0.3 : kind === 'full' ? 0.9 : kind === 'damaged' ? 0.7 : 1;
  var pWrong = kind === 'damaged' ? 0.3 : kind === 'typical' ? 0 : 0.06, pOdd = kind === 'damaged' ? 0.4 : kind === 'typical' ? 0 : 0.15;
  var parts = [], c = { missing: false, wrongType: false, odd: false, hasV: false };
  S.RECORDS.slice(0, OLD).forEach(function (r) {         // (the old keys: a record added since changes none of the 500)
    var t = typeof r.default, x;
    if (r.id === 'v' ? rand() < 0.5 : rand() >= present) { c.missing = true; return; }
    if (rand() < pWrong) { x = rand() < 0.5 ? pick(WRONG) : pick(ODD[t === 'string' ? 'number' : t === 'number' ? 'boolean' : 'string']); c.wrongType = true; }
    else if (rand() < pOdd) { x = pick(ODD[t]); c.odd = true; }
    else x = GOOD[r.id] ? pick(GOOD[r.id]) : t === 'boolean' ? pick(ODD.boolean) : JSON.stringify(r.default);
    if (r.id === 'v') c.hasV = true;
    parts.push(JSON.stringify(r.id) + ':' + x);
  });
  if (rand() < 0.2) { parts.push(pick(['"sand":"blue"', '"extra":{"a":1}', '"hasOwnProperty":1', '"__proto__":{"theme":"lapis"}', '"frameStyle":3'])); c.extra = true; }
  if (rand() < 0.3) { parts.sort(function () { return rand() - 0.5; }); c.shuffled = true; }
  var m = rand();
  return { text: '{' + parts.join(',') + '}', search: rand() < 0.3 ? pick(QUERIES) : '',
           mode: m < 0.02 ? 'noget' : m < 0.05 ? 'noset' : m < 0.08 ? 'blocked' : 'ok', tags: c };
}
var CASES = [];
// by hand: nothing saved, saves that are no objects or no JSON, the version, the checks and repairs at their edges
[null, '', 'null', '{', 'undefined', '{"theme":', '5', '0', '"abc"', '"v"', 'true', 'false', '[]', '[1,2]', '{}',
 '{"v":2}', '{"realSand":false}', '{"v":1,"realSand":false}', '{"v":2,"realSand":false}', '{"v":3,"realSand":false}', '{"v":"2","realSand":false}',
 '{"v":1e999,"realSand":false}', '{"v":2.5,"realSand":false}', '{"v":1.9999,"realSand":false}', '{"v":-0,"realSand":false}', '{"v":null,"realSand":false}',
 '{"v":true,"realSand":false}', '{"v":1,"realSand":"no"}',
 '{"theme":"lapis"}', '{"theme":5}', '{"theme":""}',
 '{"motionSign":-0}', '{"motionSign":-1}', '{"motionSign":2}', '{"grain":-0}', '{"grain":2}', '{"grain":1.5}', '{"grain":3}',
 '{"durationMs":1e999}', '{"durationMs":-1e999}', '{"durationMs":0}', '{"durationMs":-0}', '{"durationMs":9999.99}', '{"durationMs":1234567.5}',
 '{"restMs":9999.9,"rounds":5}', '{"restMs":10000,"rounds":4294967300}', '{"restMs":3600000,"rounds":13}', '{"restMs":3600001,"rounds":3}',
 '{"restMs":60000,"rounds":0}', '{"restMs":60000,"rounds":-3}', '{"restMs":60000,"rounds":2.9}', '{"restMs":-0,"rounds":7}', '{"restMs":1e999,"rounds":2}',
 '{"__proto__":{"theme":"lapis"},"character":"dune"}', '{"hasOwnProperty":1,"theme":"lapis"}', '{"volume":7,"ambienceLevel":-3,"hintZen":99}',
 '{"character":"tuba","ambience":"jungle","breathPattern":"fast"}'
].concat(INHERITED.map(function (n) { return '{"theme":' + JSON.stringify(n) + '}'; }))      // (every name every object has, as a theme)
 .forEach(function (text) { CASES.push({ text: text, search: '', mode: 'ok', tags: {} }); });
QUERIES.forEach(function (q) {
  CASES.push({ text: '{"v":2,"durationMs":1500000,"restMs":300000,"rounds":4}', search: q, mode: 'ok', tags: {} });
});
['noget', 'noset', 'blocked'].forEach(function (mode) {
  CASES.push({ text: '{"v":2,"theme":"lapis","realSand":false}', search: '', mode: mode, tags: {} });
  CASES.push({ text: null, search: '?t=45', mode: mode, tags: {} });
});
var byHand = CASES.length;
while (CASES.length < 500) CASES.push(oneCase());
CASES.forEach(function (c) {
  var parsed, ok = true;
  try { parsed = JSON.parse(c.text || 'null'); } catch (e) { ok = false; }
  if (!ok) tally.notJson++;
  else if (parsed === null || typeof parsed !== 'object' || Array.isArray(parsed)) tally.notObject++;
  else if (Object.prototype.hasOwnProperty.call(parsed, 'v')) tally.withV++; else tally.withoutV++;
  if (c.tags.missing) tally.missing++;
  if (c.tags.wrongType) tally.wrongType++;
  if (c.tags.odd) tally.odd++;
  if (c.tags.extra) tally.extra++;
  if (c.tags.shuffled) tally.shuffled++;
  if (S.preset(c.search)) tally.query++;
  if (c.mode !== 'ok') tally.throws++;
});
check(CASES.length === 500 && tally.missing >= 300 && tally.wrongType >= 150 && tally.odd >= 250 && tally.query >= 80 && tally.withV >= 150 && tally.withoutV >= 150 &&
      tally.throws >= 20 && tally.notJson >= 3 && tally.notObject >= 10,
  'the 500 saved states (' + byHand + ' by hand, ' + (500 - byHand) + ' generated): ' + tally.missing + ' with keys missing, ' + tally.wrongType + ' with a value of the wrong type, ' +
  tally.odd + ' with one out of range, ' + tally.query + ' with "?t=", ' + tally.withV + ' with a version and ' + tally.withoutV + ' without, ' + tally.throws +
  ' on a storage that throws, ' + tally.notJson + ' that are not JSON, ' + tally.notObject + ' that are no object');

/** The cases on which a launch over the store differs from the old loader: [{ i, how, ... }]. */
function differing(run, handed) {
  var out = [];
  CASES.forEach(function (c, i) {
    if (handed && c.mode === 'blocked') return;                 // (a Storage in hand cannot be out of reach)
    var d = compare(run, c, handed);
    if (d.length) out.push({ i: i, how: d[0], text: c.text, search: c.search, mode: c.mode });
  });
  return out;
}
function first(list) { return list.slice(0, 3).map(function (d) { return '#' + d.i + ' ' + JSON.stringify(d.text) + ' ' + d.search + ' (' + d.mode + '): ' + d.how; }).join(' | '); }
var dFn = differing(storeRun(S, 'function')), dObj = differing(storeRun(S, 'object'), true);
var nDeliberate = CASES.filter(function (c) { var r = runRef(c.text, c.search, c.mode); return c.mode !== 'noget' && deliberate(r); }).length;
var nUnread = CASES.filter(function (c) { var r = runRef(c.text, c.search, c.mode); return c.mode === 'noget' && deliberate(r); }).length;
var nThree = CASES.filter(function (c) { var r = runRef(c.text, c.search, c.mode); deliberate(r); return versionNow(r) > 0; }).length;
var nGrain = CASES.filter(function (c) { return classicGrain(runRef(c.text, c.search, c.mode)); }).length;
var namesCovered = INHERITED.filter(function (n) { return CASES.some(function (c) { return c.text === '{"theme":' + JSON.stringify(n) + '}'; }); });
check(dFn.length === 0 && namesCovered.length === INHERITED.length && nDeliberate >= INHERITED.length && nUnread >= 4 && nThree >= 4 && nGrain >= 100,
  'the loader: on all 500, the store gives what the old section gave: the same settings in the same order, the same saved JSON byte for byte, ' +
  'the same calls on storage, the same answer to "?t=", and the same again on a second launch; but for the four differences made on purpose: on the ' + nDeliberate +
  ' whose theme is a name every object has (each of the ' + INHERITED.length + ' own names of Object.prototype among them), which the old section kept, the store gives the default material, \'sahara\'; ' +
  'on the ' + nUnread + ' whose storage cannot be read (getItem throws), where the old section saved the defaults over the save, the store reads again, and writes nothing; ' +
  'on every one, the version 4 for 2, and on the ' + nThree + ' of version 2 (or between 2 and 3) with Real sand off, which the old section kept off, the store turns it on; ' +
  'and on the ' + nGrain + ' with the grain 1 or 2, which the old section kept, the store gives 0, the classic one',
  first(dFn) + (namesCovered.length === INHERITED.length ? '' : ' (not every name is a case: ' + namesCovered.join() + ')'));
check(dObj.length === 0, '... and the same with the Storage handed over itself instead of the function that reaches it', first(dObj));

// app.js's own Settings section: the few lines that call the store, run as app.js runs them
var APP_FILE = paths.script('app.js'), APP_SRC = paths.piece(APP_FILE);
var APP_SECTION = base.section(APP_SRC, 'Settings (persisted)');
var dApp = differing(sectionRun(APP_SECTION, S));
check(dApp.length === 0 && /Store\.load\(/.test(APP_SECTION) && !/getItem|JSON\.parse/.test(APP_SECTION),
  APP_FILE + '\'s own Settings section (' + (APP_SECTION.split('\n').length - 1) + ' lines, cut by its banners: the call to the store), run as ' + APP_FILE +
  ' runs it, gives the same on all 500, the count of times storage is reached too', first(dApp));
// controls: the section with one thing changed in a line that calls the store
var blockedCases = CASES.filter(function (c) { return c.mode === 'blocked'; }).length;
var SECTION_CONTROLS = [
  ['the Storage handed over itself, so that a blocked storage is reached outside the store\'s try', /Store\.load\(function \(\) \{ return localStorage; \}/, 'Store.load(localStorage',
    function (d) { return d.filter(function (x) { return x.mode === 'blocked' && /the section threw/.test(x.how); }).length === blockedCases && blockedCases >= 10; }],
  ['the preset asked without the query', /Store\.preset\(location\.search\)/, 'Store.preset()',
    function (d) { return d.length === tally.query && d.every(function (x) { return /duration asked null/.test(x.how); }); }],
  ['the settings loaded without the query', /(Store\.load\([^\n]*?)location\.search/, '$1\'\'', function (d) { return d.length >= 60 && d.every(function (x) { return !!S.preset(x.search); }); }],
  ['the settings loaded without the themes', /\{ themes: P\.THEMES[^}]*\}/, '{}', function (d) { return d.length === 500; }],      // (whatever else the checks are handed by then)
  ['a save() that saves nothing', /function save\(\) \{ return Store\.save\(settings\); \}/, 'function save() {}', function (d) { return d.length >= 400; }]
];
var weakSection = [];
SECTION_CONTROLS.forEach(function (c) {
  var copy = APP_SECTION.replace(c[1], c[2]);
  if (copy === APP_SECTION) { weakSection.push(c[0] + ': the copy is the section itself'); return; }
  var d = differing(sectionRun(copy, S));
  if (!c[3](d)) weakSection.push(c[0] + ': ' + d.length + ' of 500 differ' + (d.length ? ', the first ' + first(d.slice(0, 1)) : ''));
});
check(weakSection.length === 0, '... and that section with one thing changed (' + SECTION_CONTROLS.map(function (c) { return c[0]; }).join('; ') +
  ') is found out, the first on each of the ' + blockedCases + ' launches whose storage cannot be reached (control)', weakSection.join(' | '));

// controls: stores that differ from the old loader in one thing each must be found out
function variant(change) {
  var recs = S.RECORDS.map(function (r) { var q = {}; Object.keys(r).forEach(function (k) { q[k] = r[k]; }); return q; });
  var o = { records: recs, steps: S.STEPS.slice(), repair: S.repair };
  change(o);
  return S.make(o.records, o.steps, o.repair);
}
var plainCopy = variant(function () {});
var dCopy = differing(storeRun(plainCopy, 'function'));
check(dCopy.length === 0, 'a store made again from the same records, steps and repairs gives the same on all 500 (the controls below change one thing each)', first(dCopy));
var CONTROLS = [
  ['two records in another order (volume after muted)', function (o) { var a = o.records[2]; o.records[2] = o.records[3]; o.records[3] = a; }, 500],
  ['version steps that do nothing', function (o) { o.steps = o.steps.map(function (st) { return { v: st.v, run: function () {} }; }); }, 20],
  ['no step of version 3 (Real sand as 1.21.1 left it, the version 3)', function (o) { o.steps[1] = { v: 3, run: function () {} }; }, 4],
  ['no version step at all (v is not set)', function (o) { o.steps.length = 0; }, 100],
  ['a theme checked as the old section checked it (!!reg.themes[v]: a name every object has passes)', function (o) { o.records[0].valid = function (v, reg) { return !!reg.themes[v]; }; }, INHERITED.length],
  ['a volume held between 0 and 1', function (o) { o.records[2].valid = function (v) { return v >= 0 && v <= 1; }; }, 5],
  ['a motionSign that keeps the zero it was given (-0)', function (o) { o.records[18].valid = function (v) { return v === 0 || v === 1 || v === -1; }; }, 1],
  ['a grain of 1 and of 2 kept, as to 1.27.0', function (o) { o.records[22].valid = function (v) { return v === 1 || v === 2; }; }, 100],
  ['a grain of 3 kept', function (o) { o.records[22].valid = function (v) { return v === 3; }; }, 1],
  ['no check of the rest and the rounds', function (o) { o.repair = function (values, search) { var p = S.preset(search); if (p) { values.durationMs = p.durationMs; values.restMs = 0; } values.durationMs = Math.max(10000, Math.min(5999000, values.durationMs)); }; }, 20],
  ['"?t=" not read', function (o) { o.repair = function (values, search, reg) { S.repair(values, '', reg); }; }, 50]
];
var weak = [];
CONTROLS.forEach(function (c) {
  var n = differing(storeRun(variant(c[1]), 'function')).length;
  if (n < c[2]) weak.push(c[0] + ': ' + n + ' of 500 differ, at least ' + c[2] + ' expected');
});
check(weak.length === 0 && S.RECORDS[2].id === 'volume' && S.RECORDS[18].id === 'motionSign' && S.RECORDS[22].id === 'grain',
  '... and each of ' + CONTROLS.length + ' stores that differ in one thing (the records\' order, the version steps, the theme\'s check, a range, the zero\'s sign, the repairs, "?t=") is found out by the 500 (control)', weak.join('; '));

// a record added since the store: after the old ones it changes nothing here (this file needs no
// change for a new setting); among them it is found out
var ADDED = { id: 'x-added', default: true, from: function (saved) { return saved.frame; } };       // (a name no record of the app has)
var atEnd = variant(function (o) { o.records.push(ADDED); }), among = variant(function (o) { o.records.splice(10, 0, ADDED); });
var dEnd = differing(storeRun(atEnd, 'function')), dEndApp = differing(sectionRun(APP_SECTION, atEnd)), dAmong = differing(storeRun(among, 'function'));
var endSt = Storage('{"v":2,"frame":false}', 'ok'), endValues = atEnd.load(endSt.reach, '', REG);
atEnd.save(endValues);
check(dEnd.length === 0 && dEndApp.length === 0 && atEnd.KEYS.length === S.KEYS.length + 1 && firstRecords(atEnd.RECORDS) === was &&
      endValues['x-added'] === false && /,"x-added":false\}$/.test(endSt.data[KEY]) && endSt.data[KEY].indexOf('"v":4') > 0,
  'a store with a record added after the old ones (a switch made from an older key) gives the same on all 500, by itself and under ' + APP_FILE +
  '\'s section: its key is left out of the comparison, and is loaded, migrated and saved last', first(dEnd.concat(dEndApp)) + ' ' + endSt.data[KEY]);
check(dAmong.length === 500 && firstRecords(among.RECORDS) !== was, '... and the same record put among the old ones is found out, by the 500 and by the records\' order (control)',
  dAmong.length + ' of 500 differ');

/* ---- 3. the migrations ----------------------------------------------------------------- */
function loadOf(store, saved, search) {
  var st = Storage(saved === null ? null : typeof saved === 'string' ? saved : JSON.stringify(saved), 'ok');
  var values = store.load(st.reach, search || '', REG);
  store.save(values);
  return { values: values, json: st.data[KEY], st: st };
}
// version 3 (1.22.0, no switch): a save of version 2 with Real sand off (turned off with the switch of
// 1.10.0 to 1.21.1) comes up on too; from version 3 a saved false (the tests' hidden switch) is kept
var V = [
  [null, true, 'nothing saved'], [{ realSand: false }, true, 'a save without a version'], [{ v: 1, realSand: false }, true, 'version 1'],
  [{ v: 2, realSand: false }, true, 'version 2, off (a save of 1.21.1)'], [{ v: 2, realSand: true }, true, 'version 2, on'],
  [{ v: 3, realSand: false }, false, 'version 3, off'], [{ v: 4, realSand: false }, false, 'version 4, off'], [{ v: 5, realSand: false }, false, 'a later version, off'],
  [{ v: '2', realSand: false }, true, 'a version that is no number']
];
var vBad = V.filter(function (c) { var r = loadOf(S, c[0]); return r.values.realSand !== c[1] || r.values.v !== 4 || JSON.parse(r.json).v !== 4; }).map(function (c) { return c[2]; });
var keptOff = [{ v: 1, realSand: false }, { v: 2, realSand: false }].map(function (first) {
  var again = loadOf(S, loadOf(S, first).json);
  again.values.realSand = false; S.save(again.values);
  return loadOf(S, again.st.data[KEY]).values.realSand;
});
check(vBad.length === 0 && keptOff.every(function (on) { return on === false; }),
  'the version steps: Real sand comes up on for a save of no version, of version 1 or of version 2 (a save of 1.21.1 with the switch off), once; the save then says version 4, and set off after that it stays off', vBad.join(', ') + (keptOff.join() === 'false,false' ? '' : ' kept: ' + keptOff.join()));
// a made-up store: a record made from an older one, and one whose `from` throws
var calls = [];
var M = S.make([
  { id: 'theme', default: 'sahara' },
  { id: 'sand', default: 'quartz', from: function (saved, reg) { calls.push(reg === REG); return saved.theme === 'lapis' ? 'blue' : saved.theme === 'volcanic' ? 7 : undefined; } },
  { id: 'finish', default: 'walnut', from: function () { throw new Error('no'); } },
  { id: 'last', default: 1, valid: function (v) { return v < 10; } },
  { id: 'v', default: 3 }
], [{ v: 2, run: function (values) { values.last = 5; } }, { v: 3, run: function (values, saved) { values.theme = saved.theme === 'old' ? 'new' : values.theme; } }]);
var F = [
  [null, 'sahara,quartz,walnut,1,3', 'nothing saved: the defaults, no from'],
  [{ theme: 'lapis', v: 3 }, 'lapis,blue,walnut,1,3', 'the key absent: from the older key'],
  [{ theme: 'lapis', sand: 'red', v: 3 }, 'lapis,red,walnut,1,3', 'the key saved: kept, no from'],
  [{ theme: 'volcanic', v: 3 }, 'volcanic,quartz,walnut,1,3', 'from gives another type: the default'],
  [{ theme: 'lapis', sand: 5, v: 3 }, 'lapis,quartz,walnut,1,3', 'the key saved with the wrong type: the default, no from'],
  [{ theme: 'x', last: 4, v: 3 }, 'x,quartz,walnut,4,3', 'a from that throws costs only its own key'],
  [{ theme: 'old', last: 4 }, 'new,quartz,walnut,5,3', 'no version: both steps, in order'],
  [{ theme: 'old', last: 4, v: 2 }, 'new,quartz,walnut,4,3', 'version 2: the third step only'],
  [{ theme: 'old', last: 40, v: 3 }, 'old,quartz,walnut,1,3', 'version 3: no step; a value out of range is the default'],
  ['[1]', 'sahara,quartz,walnut,5,3', 'an array is no save: no from (the steps run, as they did)']
];
calls.length = 0;
var fBad = F.filter(function (c) { var r = loadOf(M, c[0]); return M.KEYS.map(function (k) { return r.values[k]; }).join() !== c[1]; })
  .map(function (c) { var r = loadOf(M, c[0]); return c[2] + ' (' + M.KEYS.map(function (k) { return r.values[k]; }).join() + ')'; });
check(fBad.length === 0 && M.VERSION === 3 && calls.length > 0 && calls.every(Boolean),
  'a record\'s `from` gives the value for a save without its key (and only then; another type, or a throw, is the default), and the steps run in order for an older save (a made-up store, ' + F.length + ' cases)', fBad.join('; '));

// every record of the app that has a `from` is tried on a save of its own: the saved object (without
// the key), and the value it must come up with, which is not the default (a `from` that reads a
// misspelt older key gives the default without a word). The first launch's tips read no older key: any
// save without theirs is someone who has used the app, and comes up with them shown.
var FROM = {
  sand: [{ v: 2, theme: 'lapis' }, 'lapis'],
  finish: [{ v: 2, theme: 'lapis' }, 'gold'],
  hintTips: [{ v: 3 }, true]
};
/** What is wrong between a store's `from` records and their examples: [] when each has one that holds. */
function fromProblems(store, examples) {
  var out = [];
  store.RECORDS.forEach(function (r) {
    var ex = examples[r.id], got;
    if (!r.from) return;
    if (!ex) { out.push(r.id + ' has a from and no example'); return; }
    if (Object.prototype.hasOwnProperty.call(ex[0], r.id)) { out.push(r.id + ': its example holds the key itself, so its from never runs'); return; }
    if (Object.is(ex[1], r.default)) { out.push(r.id + ': its example comes up with the default, which a from that reads nothing gives too'); return; }
    got = loadOf(store, ex[0]).values[r.id];
    if (!Object.is(got, ex[1])) out.push(r.id + ': ' + show(got) + ' for ' + show(ex[1]) + ', from ' + JSON.stringify(ex[0]));
  });
  Object.keys(examples).forEach(function (id) {
    if (!store.RECORDS.some(function (r) { return r.id === id && r.from; })) out.push('an example for ' + id + ', which is no record with a from');
  });
  return out;
}
var withFrom = S.RECORDS.filter(function (r) { return r.from; }).map(function (r) { return r.id; }), fp = fromProblems(S, FROM);
check(fp.length === 0, 'every record with a `from` has its example, which comes up with the value named and not with the default (' +
  (withFrom.length ? withFrom.join(', ') : 'no record has one yet') + ')', fp.join('; '));
var MF = S.make([
  { id: 'frame', default: true },
  { id: 'posts', default: true, from: function (saved) { return saved.frame; } },
  { id: 'caps', default: true, from: function (saved) { return saved.fraem; } }             // (misspelt)
], []);
var f1 = fromProblems(MF, { posts: [{ frame: false }, false] }), f2 = fromProblems(MF, { posts: [{ frame: false }, false], caps: [{ frame: false }, false] });
var f3 = fromProblems(MF, { posts: [{ frame: true }, true], caps: [{ frame: false, caps: false }, false], frame: [{}, false] });
check(f1.join() === 'caps has a from and no example' && f2.length === 1 && /^caps: true for false/.test(f2[0]) &&
      f3.length === 3 && /posts: its example comes up with the default/.test(f3[0]) && /caps: its example holds the key itself/.test(f3[1]) && /an example for frame/.test(f3[2]),
  '... and a `from` without an example, one that reads a misspelt key, an example that proves nothing and one for a record without a `from` are each found (control, a made-up store)',
  [f1.join('; '), f2.join('; '), f3.join('; ')].join(' | '));

// the look (1.14.0): the sand and the frame's finish, chosen apart. A save from before has the
// material alone: each of the six comes up as its own sand over its own caps, every other key as
// it was; a saved sand and finish are kept; a custom sand needs its colour, or it is the material's
// sand; what is no sand, no finish or no colour is the default.
var SIX_CAPS = { sahara: 'walnut', volcanic: 'brass', moonstone: 'silver', lapis: 'gold', rosequartz: 'copper', seaglass: 'driftwood' };
/** What is wrong with a store's look: [] when every case holds. */
function lookProblems(store) {
  var out = [];
  Object.keys(SIX_CAPS).forEach(function (m) {
    [{ theme: m, volume: 0.3, frame: false }, { v: 2, realSand: false, theme: m, volume: 0.3, frame: false, tuneTab: 'glass' }].forEach(function (saved) {
      var r = loadOf(store, saved), back = JSON.parse(r.json);
      if (r.values.sand !== m || r.values.finish !== SIX_CAPS[m] || r.values.sandColor !== '' || r.values.theme !== m || r.values.volume !== 0.3 || r.values.frame !== false)
        out.push('material ' + m + (saved.v ? ' (v2)' : '') + ': ' + [r.values.sand, r.values.finish, r.values.theme, r.values.volume, r.values.frame].join());
      if (back.sand !== m || back.finish !== SIX_CAPS[m]) out.push('material ' + m + ': saved as ' + back.sand + '/' + back.finish);
    });
  });
  [
    [{ v: 2, theme: 'lapis', sand: 'garnet', finish: 'copper' }, 'garnet,copper,,lapis', 'a sand and a finish saved'],
    [{ v: 2, theme: 'lapis', sand: 'custom', sandColor: '185,0.5,0.5', finish: 'silver' }, 'custom,silver,185,0.5,0.5,lapis', 'a custom sand with its colour'],
    [{ v: 2, theme: 'volcanic', sand: 'custom', finish: 'gold' }, 'volcanic,gold,,volcanic', 'a custom sand without a colour: the material\'s sand'],
    [{ v: 2, theme: 'granite', sand: 'custom', sandColor: 'red' }, 'sahara,walnut,,sahara', 'a custom sand with no colour over a theme that is none'],
    [{ v: 2, theme: 'moonstone', sand: 'quartz', finish: 'tin', sandColor: '400,2,1' }, 'sahara,walnut,,moonstone', 'no sand, no finish, no colour: the defaults'],
    [{ v: 2, theme: 'moonstone', sand: 7, finish: null }, 'sahara,walnut,,moonstone', 'the wrong types: the defaults, no migration'],
    [{ v: 2, theme: 'toString' }, 'sahara,walnut,,sahara', 'a theme that is a name every object has: the default material, and no sand, no finish of it']
  ].forEach(function (c) {
    var r = loadOf(store, c[0]), got = [r.values.sand, r.values.finish, r.values.sandColor, r.values.theme].join();
    if (got !== c[1]) out.push(c[2] + ': ' + got);
  });
  return out;
}
var lp = lookProblems(S);
check(lp.length === 0, 'the look: a save of each of the six materials (with and without a version) comes up as that sand over that material\'s caps, saved so, with every other key as it was; a saved sand and finish are kept; a custom sand needs its colour; what is no sand, finish or colour is the default (19 cases)', lp.join('; '));
var lookCtl = [
  ['a finish made as the material\'s name', variant(function (o) { o.records.filter(function (r) { return r.id === 'finish'; })[0].from = function (saved) { return saved.theme; }; })],
  ['no sand made from the material', variant(function (o) { o.records.filter(function (r) { return r.id === 'sand'; })[0].from = undefined; })],
  ['no custom sand fallback', variant(function (o) { o.repair = function (values, search, reg) { var keep = values.sand; S.repair(values, search, reg); values.sand = keep; }; })],
  ['a colour not checked', variant(function (o) { o.records.filter(function (r) { return r.id === 'sandColor'; })[0].valid = undefined; })]
].map(function (c) { return c[0] + ': ' + lookProblems(c[1]).length; });
check(lookCtl.every(function (t) { return !/: 0$/.test(t); }), '... and four stores with one thing wrong in the look are each found out (control)', lookCtl.join('; '));

/* ---- 4. the names app.js uses ----------------------------------------------------------- */
/** The keys a controller binds with bindSwitch(el, 'key', …) in its code: the second argument, a string. */
function boundKeys(src) {
  var code = scan.blank(src).code, re = /\bbindSwitch\s*\(/g, m, k, out = [];     // (blank keeps every character's place)
  while ((m = re.exec(code))) {
    k = /^[^,]*,\s*(['"])([^'"\n]*)\1/.exec(src.slice(m.index + m[0].length));
    out.push(k ? k[2] : '(a key that is no string)');
  }
  return out;
}
// records app.js no longer names, and that stay for an older release that opens the save again
var KEPT_FOR_OLDER = ['keepAwake'];
/**
 * What is wrong between the settings a controller names and a store's records: [] when every
 * settings.<name> in its code (strings and comments are not code) is a record, every key it
 * binds with bindSwitch is a switch of the store, every record but the version and those kept for an older release is named or
 * bound there, and no setting is read by a computed name.
 */
function nameProblems(src, records) {
  var used = scan.members(src, 'settings'), bound = boundKeys(src), out = [];
  var keys = records.map(function (r) { return r.id; });
  used.forEach(function (n) { if (keys.indexOf(n) < 0) out.push('settings.' + n + ' is no record of the store'); });
  bound.forEach(function (k) {
    if (keys.indexOf(k) < 0 || typeof records[keys.indexOf(k)].default !== 'boolean') out.push('bindSwitch binds ' + k + ', which is no switch of the store');
  });
  keys.forEach(function (k) { if (k !== 'v' && KEPT_FOR_OLDER.indexOf(k) < 0 && used.indexOf(k) < 0 && bound.indexOf(k) < 0) out.push('the record ' + k + ' is named nowhere'); });
  if (/(?<![.\w$])settings\s*\[/.test(scan.blank(src).code)) out.push('a setting is read as settings[…], which this check cannot follow');
  return out;
}
var usedNames = scan.members(APP_SRC, 'settings'), np = nameProblems(APP_SRC, S.RECORDS);
check(np.length === 0 && usedNames.length >= 30, 'every settings.<name> in ' + APP_FILE + ' is a record of the store (' + usedNames.length + ' names; ' + boundKeys(APP_SRC).length +
  ' bound with bindSwitch, each a switch), and every record but the version and those kept for an older release (' + KEPT_FOR_OLDER.join(', ') + ') is named there', np.join('; '));
var typo = APP_SRC.replace('settings.endsAt = e.target.checked;', 'settings.endsta = e.target.checked;');
var MORE = S.RECORDS.concat([{ id: 'zzNeverNamed', default: 0 }, { id: 'zzBound', default: true }]);          // (names no record of the app has)
var n1 = nameProblems(typo, S.RECORDS), n2 = nameProblems(APP_SRC + '\nStore.bindSwitch($("opt-b"), "zzBound", f);', MORE), n3 = nameProblems(APP_SRC + '\nvar k = settings[name];', S.RECORDS);
var n4 = nameProblems(APP_SRC + '\n// settings.inAComment and Store.bindSwitch(el, "inAComment")\nvar t = "settings.inAString";', S.RECORDS);
var n5 = nameProblems(APP_SRC + '\nStore.bindSwitch($("opt-a"), \'chmie\', f);\nStore.bindSwitch(el, "volume");\nStore.bindSwitch(el, key);', S.RECORDS);
check(typo !== APP_SRC && n1.join() === 'settings.endsta is no record of the store' && n2.join() === 'the record zzNeverNamed is named nowhere' && n3.length === 1 && /settings\[/.test(n3[0]) && n4.length === 0 &&
      n5.join() === 'bindSwitch binds chmie, which is no switch of the store,bindSwitch binds volume, which is no switch of the store,bindSwitch binds (a key that is no string), which is no switch of the store',
  '... and a copy of ' + APP_FILE + ' that writes settings.endsta, a record it never names (one it only binds is named), a setting read by a computed name, and a bindSwitch on a misspelt key, on a slider and on a key that is no string ' +
  'are each found; a name in a comment or a string is not one (control)', [n1.join('; '), n2.join('; '), n3.join('; '), n4.join('; '), n5.join('; ')].join(' | '));

/* ---- 4b. the glass's shape (release 1.15.0) ---------------------------------------------- */
// The record `shape`: an id of the shapes Tune offers; anything else, and a save from before it,
// is the classic glass, with every other setting as that save gives it.
// Tune offers every registered shape, so a shape held back is made in this test's own copy of the
// registry, where the trumpet's record says offered: false (glass/shapes.js itself is not touched).
var SHAPES = (function (all) {
  var ids = Object.keys(all), copy = {};
  if (ids.some(function (id) { return !all[id].offered; })) return all;
  ids.forEach(function (id) { copy[id] = id === 'trumpet' ? Object.assign({}, all[id], { offered: false }) : all[id]; });
  return copy;
})(require('./lib/load-physics.js').P.SHAPES), REG_SH = { themes: THEMES, shapes: SHAPES };
function shapeLoad(store, saved) {
  var st = Storage(JSON.stringify(saved), 'ok');
  return store.load(st.reach, '', REG_SH);
}
var SAVE_1_13 = { theme: 'lapis', character: 'bamboo', volume: 0.35, muted: true, chime: false, tilt: true, zenFull: true, haptics: false, keepAwake: false, frame: false,
  layers: true, ambience: 'rain', ambienceLevel: 0.7, breath: true, breathPattern: 'box', durationMs: 1500000, restMs: 300000, rounds: 4, motionSign: -1, mendNotes: 2,
  hintCrack: true, hintZen: 3, grain: 1, hintMotion: 3, realSand: false, realSandFails: 1, realSandWhy: 'x', realSandNa: '', realSandNaAt: 0, realSandBuild: '6', v: 2, tuneTab: 'glass' };
var SAVE_1_10 = { theme: 'seaglass', volume: 1, ambience: 'drips', ambienceLevel: 0.2, frame: false, grain: 2, durationMs: 600000, realSand: true, realSandBuild: '5', v: 2 };
/** What is wrong with a store's shape record: [] when it holds. */
function shapeProblems(store) {
  var out = [];
  [[SAVE_1_13, 'a save of 1.13.0'], [SAVE_1_10, 'a save of 1.10.0']].forEach(function (c) {
    var old = shapeLoad(store, c[0]), withShape = shapeLoad(store, Object.assign({}, c[0], { shape: 'delta' }));
    if (old.shape !== 'classic') out.push(c[1] + ' came up as ' + show(old.shape));
    store.KEYS.forEach(function (k) {
      if (k === 'shape') return;
      if (!Object.is(old[k], withShape[k])) out.push(c[1] + ': ' + k + ' ' + show(old[k]) + ' without a shape, ' + show(withShape[k]) + ' with one');
      // (both saves are of version 2: from version 3 Real sand comes up on; and the grain is the classic one from 1.28.0)
      var want = k === 'realSand' ? true : k === 'grain' ? 0 : c[0][k];
      if (Object.prototype.hasOwnProperty.call(c[0], k) && k !== 'v' && !Object.is(old[k], want) && !(k === 'durationMs' || k === 'rounds')) out.push(c[1] + ': ' + k + ' ' + show(old[k]) + ' for ' + show(want) + ' (saved ' + show(c[0][k]) + ')');
    });
  });
  Object.keys(SHAPES).forEach(function (id) {
    var got = shapeLoad(store, { v: 2, shape: id }).shape, want = SHAPES[id].offered ? id : 'classic';
    if (got !== want) out.push(id + ' (' + (SHAPES[id].offered ? 'offered' : 'held back') + ') came up as ' + show(got));
  });
  [['heart', 'an unknown shape'], [7, 'a number'], ['', 'an empty name'], ['toString', 'a name every object has']].forEach(function (c) {
    var got = shapeLoad(store, { v: 2, shape: c[0] }).shape;
    if (got !== 'classic') out.push(c[1] + ' came up as ' + show(got));
  });
  return out;
}
var offeredIds = Object.keys(SHAPES).filter(function (id) { return SHAPES[id].offered; }), heldIds = Object.keys(SHAPES).filter(function (id) { return !SHAPES[id].offered; });
// (until the Sound and Settings tabs' keys this asked for the shape to be the last record; it is the 36th, after the finish, and the keys added since come after it)
var sp = shapeProblems(S), shapeRec = S.RECORDS[35];
check(sp.length === 0 && shapeRec.id === 'shape' && shapeRec.default === 'classic' && S.RECORDS[34].id === 'finish',
  'the shape: the 36th record, after the finish, \'classic\' by default; a save of 1.13.0 and one of 1.10.0 come up as the classic glass, every other setting as they give it; each offered shape (' + offeredIds.join(', ') +
  ') as itself; one held back (' + heldIds.join(', ') + '), an unknown one, a number, an empty name and a name every object has as the classic glass', sp.join('; '));
// controls: a store whose shape takes any name, and one that takes a shape held back
function withShapeRecord(valid) {
  return S.make(S.RECORDS.map(function (r) { return r.id === 'shape' ? { id: 'shape', default: 'classic', valid: valid } : r; }), S.STEPS, S.repair);
}
var spAny = shapeProblems(withShapeRecord(undefined));
var spHeld = shapeProblems(withShapeRecord(function (v, reg) { return Object.prototype.hasOwnProperty.call(reg.shapes, v); }));
check(spAny.length >= 3 && spHeld.length === heldIds.length && heldIds.length > 0,
  '... and a store whose shape takes any name, and one that takes a shape held back, are each found out (control)', spAny.concat(spHeld).join('; '));

/* ---- 4d. the Sound tab's keys ------------------------------------------------------------ */
// Five records after the shape, in this order: sandLevel (0..1, 1), bowlLevel (0..2, 1), bowlRings
// ('once', 'three', 'tap'; 'once'), ambFade (0, 60000, 300000, 600000 ms; 0) and silentRing (true).
// Every default is the sound as it was before them. A save from before them comes up with the
// defaults and every other value as it was saved; a value of the right type outside its range,
// or no choice of its record, is the default (it is not clamped); a name every object has, as
// the rings, is no choice either.
var SOUND_KEYS = [['sandLevel', 1], ['bowlLevel', 1], ['bowlRings', 'once'], ['ambFade', 0], ['silentRing', true]];
var SOUND_OK = { sandLevel: [0, 0.25, 0.4, 1], bowlLevel: [0, 0.5, 1.6, 2], bowlRings: ['once', 'three', 'tap'], ambFade: [0, 60000, 300000, 600000], silentRing: [false, true] };
var SOUND_BAD = { sandLevel: [-0.01, 1.01, 100, -1, '0.5', null, true], bowlLevel: [-0.5, 2.01, 50, '1', false], bowlRings: ['twice', 'Once', '', 3, true],
  ambFade: [120000, -60000, 60000.5, 1, 5, '300000', true], silentRing: ['false', 0, 1, null] };
var FULL_SAVE = Object.assign({}, SAVE_1_13, { sand: 'garnet', sandColor: '185,0.5,0.5', finish: 'copper', shape: 'delta' });
/** What is wrong with a store's Sound keys: [] when they hold. */
function soundProblems(store) {
  var out = [], i, k;
  var at = store.KEYS.indexOf('shape');
  SOUND_KEYS.forEach(function (c, j) {
    if (store.KEYS[at + 1 + j] !== c[0]) out.push(c[0] + ' is not record ' + (at + 2 + j) + ' (it is ' + (store.KEYS.indexOf(c[0]) + 1) + ')');
    var r = store.RECORDS[store.KEYS.indexOf(c[0])];
    if (!r || !Object.is(r.default, c[1])) out.push(c[0] + ': its default is ' + (r ? show(r.default) : 'missing') + ', not ' + show(c[1]));
  });
  // saves from before them: the defaults, and every other value as it was
  [[SAVE_1_13, 'a save of 1.13.0'], [SAVE_1_10, 'a save of 1.10.0'], [FULL_SAVE, 'a save of 1.15.1'], [{}, 'an empty save'], [null, 'nothing saved']].forEach(function (c) {
    var old = shapeLoad(store, c[0] || {}), without = {};
    if (c[0] === null) { var st0 = Storage(null, 'ok'); old = store.load(st0.reach, '', REG_SH); }
    SOUND_KEYS.forEach(function (s) { if (!Object.is(old[s[0]], s[1])) out.push(c[1] + ': ' + s[0] + ' came up as ' + show(old[s[0]])); });
    // the same save with all five changed: every other key the same
    var changed = Object.assign({}, c[0] || {}, { sandLevel: 0.3, bowlLevel: 1.8, bowlRings: 'tap', ambFade: 60000, silentRing: false });
    var withKeys = shapeLoad(store, changed);
    store.KEYS.forEach(function (key) {
      var mine = SOUND_KEYS.some(function (s) { return s[0] === key; });
      if (mine) { if (!Object.is(withKeys[key], changed[key])) out.push(c[1] + ' with the five set: ' + key + ' came up as ' + show(withKeys[key]) + ' for ' + show(changed[key])); return; }
      if (key === 'hintTips' && c[0] === null) return;   // (nothing saved is a first launch, its tips still to come; any save has had them: section 4l)
      if (!Object.is(old[key], withKeys[key])) out.push(c[1] + ': ' + key + ' ' + show(old[key]) + ' without the five, ' + show(withKeys[key]) + ' with them');
    });
    void without;
  });
  // each good value kept, and saved as it is
  Object.keys(SOUND_OK).forEach(function (key) {
    SOUND_OK[key].forEach(function (v) {
      var saved = { v: 2 }; saved[key] = v;
      var r = loadOf(store, saved);
      if (!Object.is(r.values[key], v)) out.push(key + ' ' + show(v) + ' came up as ' + show(r.values[key]));
      else if (!Object.is(JSON.parse(r.json)[key], v)) out.push(key + ' ' + show(v) + ' was saved as ' + show(JSON.parse(r.json)[key]));
    });
  });
  // each bad one is the default
  Object.keys(SOUND_BAD).forEach(function (key) {
    var dflt = SOUND_KEYS.filter(function (s) { return s[0] === key; })[0][1];
    SOUND_BAD[key].forEach(function (v) {
      var saved = { v: 2, volume: 0.3 }; saved[key] = v;
      var r = loadOf(store, saved);
      if (!Object.is(r.values[key], dflt)) out.push(key + ' ' + show(v) + ' (bad) came up as ' + show(r.values[key]));
      if (r.values.volume !== 0.3) out.push(key + ' ' + show(v) + ' (bad) changed the volume');
    });
  });
  // a name every object has, as the rings
  for (i = 0; i < INHERITED.length; i++) {
    k = loadOf(store, { v: 2, bowlRings: INHERITED[i] }).values.bowlRings;
    if (k !== 'once') out.push('the rings ' + show(INHERITED[i]) + ' came up as ' + show(k));
  }
  return out;
}
var sdp = soundProblems(S);
check(sdp.length === 0,
  'the Sound tab\'s keys: sandLevel, bowlLevel, bowlRings, ambFade and silentRing are the five records after the shape, in that order, with the sound as it was by default (1, 1, \'once\', 0, true); ' +
  'saves of 1.13.0, 1.10.0 and 1.15.1, an empty one and none come up with those, every other value as saved (and as with the five set); each value of their range is kept and saved; ' +
  'one outside it (' + Object.keys(SOUND_BAD).map(function (k) { return SOUND_BAD[k].length; }).reduce(function (a, b) { return a + b; }) + ' cases, the wrong types among them) and a name every object has as the rings is the default',
  sdp.slice(0, 4).join('; ') + (sdp.length > 4 ? ' (' + sdp.length + ' in all)' : ''));
// the deliberate differences: a level is not clamped (out of range is the default, not the nearest end), and the rings are looked up as their record's own
// names only. Controls: stores that break one rule each must be found out.
function soundVariant(id, change) { return variant(function (o) { change(o.records.filter(function (r) { return r.id === id; })[0], o); }); }
var SOUND_CTL = [
  ['a sand level that is not checked', soundVariant('sandLevel', function (r) { delete r.valid; })],
  ['a bowl level held to 0..1 (Bowl 100 lost)', soundVariant('bowlLevel', function (r) { r.valid = function (v) { return v >= 0 && v <= 1; }; })],
  ['the rings looked up the loose way', soundVariant('bowlRings', function (r) { r.valid = function (v) { return !!({ three: 1, tap: 1 })[v]; }; })],
  ['a fade of any length', soundVariant('ambFade', function (r) { r.valid = function (v) { return v >= 0; }; })],
  ['silent mode off by default', soundVariant('silentRing', function (r) { r.default = false; })],
  ['a sand level made from the volume for an older save', soundVariant('sandLevel', function (r) { r.from = function (saved) { return saved.volume; }; })],
  ['the bowl level before the sand level', variant(function (o) { var a = o.records.map(function (r) { return r.id; }), i = a.indexOf('sandLevel'), t = o.records[i]; o.records[i] = o.records[i + 1]; o.records[i + 1] = t; })]
].map(function (c) { var n = soundProblems(c[1]).length; return c[0] + ': ' + n; });
check(SOUND_CTL.every(function (t) { return !/: 0$/.test(t); }), '... and ' + SOUND_CTL.length + ' stores with one thing wrong in the Sound keys are each found out (control)', SOUND_CTL.join('; '));

/* ---- 4c. a name every object has (release 1.15.1) ----------------------------------------- */
// A saved name is looked up in a table of HourglassPhysics: the theme in THEMES, the sand in
// SANDS, the finish in FINISHES (and made from the theme by finishOf), the shape in SHAPES, the
// awareness theme in AWARENESS. A
// name that every object has ('toString', '__proto__', 'valueOf' ...: each own name of
// Object.prototype) is in none of them, and gives the record's default, saved alone or as the
// theme a sand and a finish are made from. (Until 1.15.1 a theme 'toString' was kept and saved;
// in 1.13.0 it stopped the app at every launch.)
var REG_ALL = { themes: THEMES, sands: PH.SANDS, finishes: PH.FINISHES, finishOf: PH.finishOf, shapes: SHAPES, awareness: PH.AWARENESS };
var LOOKED_UP = ['theme', 'sand', 'finish', 'shape', 'aware'];
/** What a store keeps of a name every object has: [] when each comes up as the default. */
function inheritedProblems(store) {
  var out = [], dflt = {};
  store.RECORDS.forEach(function (r) { dflt[r.id] = r.default; });
  LOOKED_UP.forEach(function (key) {
    INHERITED.forEach(function (n) {
      var saved = { v: 2 }, st, v;
      saved[key] = n;
      st = Storage(JSON.stringify(saved), 'ok');
      try { v = store.load(st.reach, '', REG_ALL); store.save(v); } catch (e) { out.push(key + ' ' + show(n) + ': the load threw ' + e.message); return; }
      LOOKED_UP.forEach(function (k) {
        if (v[k] !== dflt[k]) out.push(key + ' ' + show(n) + ': ' + k + ' came up as ' + show(v[k]));
        if (JSON.parse(st.data[KEY])[k] !== dflt[k]) out.push(key + ' ' + show(n) + ': ' + k + ' saved as ' + show(JSON.parse(st.data[KEY])[k]));
      });
    });
  });
  return out;
}
var ip = inheritedProblems(S);
check(ip.length === 0 && LOOKED_UP.every(function (k) { return S.KEYS.indexOf(k) >= 0; }),
  'a name every object has (the ' + INHERITED.length + ' own names of Object.prototype: ' + INHERITED.join(', ') + ') saved as the theme, the sand, the finish, the shape or the awareness theme\'s card comes up, and is saved, as the default of each of the five',
  ip.slice(0, 4).join('; ') + (ip.length > 4 ? ' (' + ip.length + ' in all)' : ''));
// controls: a store that looks a name up the loose way (the table's entry, own or inherited), in the themes, the sands or the finishes
function withValid(id, valid) { return variant(function (o) { o.records.filter(function (r) { return r.id === id; })[0].valid = valid; }); }
var LOOSE = [
  ['the theme', withValid('theme', function (v, reg) { return !!reg.themes[v]; })],
  ['the sand', withValid('sand', function (v, reg) { return v === 'custom' || (!!reg.sands && !!reg.sands[v]); })],
  ['the finish', withValid('finish', function (v, reg) { return !!reg.finishes && !!reg.finishes[v]; })]
].map(function (c) { var n = inheritedProblems(c[1]).length; return c[0] + ': ' + n + (n >= INHERITED.length ? '' : ' (too few)'); });
check(LOOSE.every(function (t) { return !/too few/.test(t); }),
  '... and a store that checks the theme, the sand or the finish the loose way (the table\'s entry, inherited or not) is found out, each on every one of the names (control)', LOOSE.join('; '));

/* ---- 4d. the Settings tab: the quick durations and "Show when it ends" ---------------------- */
// Two records after the shape and the Sound tab's five (so the last two), in this order: `quick`, the six pills under the glass as six whole
// minute counts of 1 to 99 joined by commas ("1,5,10,15,30,60" by default, today's six), and
// `endsAt`, the switch that shows when the running glass ends (off by default). A save from before
// them comes up with both defaults and every other setting as it gives it. A quick string that is
// not six such counts (one too many or too few, a number out of range, not numbers, not a string)
// is the default six as a whole: no pill of it is kept. Two the same are kept as they are.
var QUICK_DEFAULT = '1,5,10,15,30,60';
function quickLoad(store, saved) { return store.load(Storage(JSON.stringify(saved), 'ok').reach, '', REG_ALL); }
var QUICK_GOOD = ['1,5,10,15,30,60', '25,5,50,10,90,3', '99,99,99,99,99,99', '1,1,1,1,1,1', '5,5,10,15,30,60', '60,30,15,10,5,1'];
var QUICK_BAD = [['1,5,10,15,30', 'five counts'], ['1,5,10,15,30,60,90', 'seven'], ['0,5,10,15,30,60', 'a nought'], ['1,5,10,15,30,100', '100 minutes'],
  ['1,5,10,-15,30,60', 'a count below nought'], ['1,5,10,15,30,6.5', 'a fraction'], ['1,5,10,15,30,1e1', 'a number in another notation'], ['01,5,10,15,30,60', 'a count written with a nought before it'],
  ['a,b,c,d,e,f', 'no numbers'], ['1, 5, 10, 15, 30, 60', 'spaces'], ['1,5,10,15,30,60,', 'a comma more'], ['', 'an empty string'], ['toString', 'a name every object has'],
  [[1, 5, 10, 15, 30, 60], 'an array'], [151030, 'a number'], [true, 'a boolean'], [null, 'null'], [{ 0: 1 }, 'an object']];
/** What is wrong with a store's two Time records: [] when they hold. */
function timeProblems(store) {
  var out = [], keys = store.KEYS, dflt = {};
  store.RECORDS.forEach(function (r) { dflt[r.id] = r.default; });
  var at = keys.indexOf('quick');
  // (they were the last two until the background came after them, in 1.19.0: section 4e; then the sand's light, section 4f; Surround's two records after it, sections 4g and 4h; the long break, the sound at rest and the pattern, sections 4i to 4k; the first launch's tips, section 4l; the awareness theme's card, section 4m; and the two notes said once, section 4n)
  if (at < 0 || keys[at + 1] !== 'endsAt' || at !== keys.indexOf('silentRing') + 1 || keys.indexOf('silentRing') !== keys.indexOf('shape') + 5 || keys[at + 2] !== 'background' || keys[at + 3] !== 'sandLight' || keys[at + 4] !== 'spatial' || keys[at + 5] !== 'spatialDrift' || keys[at + 6] !== 'longMs' || keys[at + 7] !== 'restSound' || keys[at + 8] !== 'pattern' || keys[at + 9] !== 'hintTips' || keys[at + 10] !== 'aware' || keys[at + 11] !== 'hintMatch' || keys[at + 12] !== 'hintAwake' || at + 13 !== keys.length)
    out.push('the two records are not quick then endsAt, right after the shape and the Sound tab\'s five (silentRing), and then only the background, the sand\'s light, Surround\'s two (spatial, spatialDrift), the long break, the sound at rest, the pattern, the first launch\'s tips, the awareness theme\'s card and the two notes said once: ' + keys.slice(-15).join(', '));
  if (dflt.quick !== QUICK_DEFAULT) out.push('quick\'s default is ' + show(dflt.quick));
  if (dflt.endsAt !== false) out.push('endsAt\'s default is ' + show(dflt.endsAt));
  // a save from before them: both defaults, every other setting as it gives it
  [[SAVE_1_13, 'a save of 1.13.0'], [SAVE_1_10, 'a save of 1.10.0'], [Object.assign({}, SAVE_1_13, { shape: 'delta', sand: 'garnet', finish: 'copper', sandColor: '185,0.5,0.5' }), 'a save of 1.15.0']].forEach(function (c) {
    var old = quickLoad(store, c[0]), withTime = quickLoad(store, Object.assign({}, c[0], { quick: '25,5,50,10,90,3', endsAt: true }));
    if (old.quick !== dflt.quick || old.endsAt !== dflt.endsAt) out.push(c[1] + ' came up with quick ' + show(old.quick) + ', endsAt ' + show(old.endsAt));
    if (withTime.quick !== '25,5,50,10,90,3' || withTime.endsAt !== true) out.push(c[1] + ' with the two came up with quick ' + show(withTime.quick) + ', endsAt ' + show(withTime.endsAt));
    keys.forEach(function (k) {
      if (k === 'quick' || k === 'endsAt' || k === 'background') return;
      if (!Object.is(old[k], withTime[k])) out.push(c[1] + ': ' + k + ' ' + show(old[k]) + ' without the two, ' + show(withTime[k]) + ' with them');
    });
  });
  QUICK_GOOD.forEach(function (q) {
    var v = quickLoad(store, { v: 2, quick: q, durationMs: 600000 });
    if (v.quick !== q) out.push(show(q) + ' came up as ' + show(v.quick));
  });
  QUICK_BAD.forEach(function (c) {
    var st = Storage(JSON.stringify({ v: 2, quick: c[0], endsAt: true, volume: 0.3 }), 'ok'), v = store.load(st.reach, '', REG_ALL);
    store.save(v);
    if (v.quick !== QUICK_DEFAULT || JSON.parse(st.data[KEY]).quick !== QUICK_DEFAULT) out.push(c[1] + ' (' + JSON.stringify(c[0]) + ') came up as ' + show(v.quick));
    if (v.endsAt !== true || v.volume !== 0.3) out.push(c[1] + ': the other settings of that save were not kept');
  });
  [['yes', 'a string'], [1, 'a number'], [null, 'null']].forEach(function (c) {
    var v = quickLoad(store, { v: 2, endsAt: c[0] });
    if (v.endsAt !== false) out.push('endsAt ' + c[1] + ' came up as ' + show(v.endsAt));
  });
  return out;
}
var tp = timeProblems(S);
check(tp.length === 0 && S.quickOf(QUICK_DEFAULT).join() === '1,5,10,15,30,60',
  'the Settings tab: quick then endsAt, the 42nd and 43rd records, right after the shape and the Sound tab\'s five (\'' + QUICK_DEFAULT + '\' and false by default); a save of 1.13.0, 1.10.0 and 1.15.0 comes up with both defaults and every other setting as it gives it; ' +
  QUICK_GOOD.length + ' good sets of six (two the same, all 99, in any order) kept as they are; ' + QUICK_BAD.length + ' bad ones (five, seven, a nought, 100, a fraction, 1e1, "01", letters, spaces, not a string ...) are the default six as a whole, and saved so',
  tp.slice(0, 4).join('; ') + (tp.length > 4 ? ' (' + tp.length + ' in all)' : ''));
// controls: a store that keeps any string, one that keeps the good pills of a bad set (a deliberate difference from the rule: all or none), and one with the two the other way round
var tpAny = timeProblems(withValid('quick', undefined));
var tpPart = timeProblems(variant(function (o) {
  o.records.filter(function (r) { return r.id === 'quick'; })[0].valid = function (v) { return typeof v === 'string' && v.split(',').length === 6 && v.split(',').some(function (n) { return /^[1-9]\d?$/.test(n); }); };
}));
function recAt(o, id) { return o.records.map(function (r) { return r.id; }).indexOf(id); }
var tpOrder = timeProblems(variant(function (o) { var q = recAt(o, 'quick'), a = o.records[q]; o.records[q] = o.records[q + 1]; o.records[q + 1] = a; }));
var tpOff = timeProblems(variant(function (o) { o.records.filter(function (r) { return r.id === 'endsAt'; })[0].default = true; }));
var tpBefore = timeProblems(variant(function (o) { var two = o.records.splice(recAt(o, 'quick'), 2), at = recAt(o, 'shape'); o.records.splice.apply(o.records, [at + 1, 0].concat(two)); }));
check(tpAny.length >= QUICK_BAD.length - 8 && tpPart.length >= 3 && tpOrder.length >= 1 && tpOff.length >= 1 && tpBefore.length >= 1,
  '... and a store that keeps any quick string, one that keeps a set of six with some bad counts in it, one with endsAt before quick, one whose endsAt is on by default, and one with the two before the Sound tab\'s five are each found out (control)',
  [tpAny.length, tpPart.length, tpOrder.length, tpOff.length, tpBefore.length].join(', ') + ' problems');

/* ---- 4g. Surround for headphones: the stage on (spatial) ----------------------------------------------- */
// The 46th record, after the sand's light (only Surround's moving water, section 4h, then the long break, the sound at rest and the pattern, sections 4i to 4k,
// after it): `spatial`, false by default (the sound as it always was; the app never turns it on). A save from before it comes up false, every other setting as it gives it;
// true and false are kept; anything else (a word, a number, null) is false, and saved so.
var SPL_BAD = [['true', 'a word'], ['on', 'another word'], [1, 'a number'], [0, 'a nought'], [null, 'null'], [[true], 'an array'], [{ on: true }, 'an object']];
function spatialProblems(store) {
  var out = [], keys = store.KEYS, dflt = {};
  store.RECORDS.forEach(function (r) { dflt[r.id] = r.default; });
  if (keys.indexOf('spatial') !== 45 || keys[keys.indexOf('spatial') - 1] !== 'sandLight' || keys[keys.indexOf('spatial') + 1] !== 'spatialDrift' || keys[47] !== 'longMs' || keys[48] !== 'restSound' || keys[49] !== 'pattern' || keys[50] !== 'hintTips' || keys[51] !== 'aware' || keys.length !== 54)
    out.push('spatial is not the 46th record, right after the sand\'s light and before only spatialDrift, the long break, the sound at rest, the pattern and the first launch\'s tips: ' + keys.length + ' records, ' + keys.slice(-7).join(', '));
  if (dflt.spatial !== false) out.push('its default is ' + show(dflt.spatial));
  [[SAVE_1_13, 'a save of 1.13.0'], [SAVE_1_10, 'a save of 1.10.0'], [Object.assign({}, SAVE_1_13, { shape: 'delta', sand: 'garnet', quick: '25,5,50,10,90,3', endsAt: true, background: 'light', silentRing: false }), 'a save of 1.20.0'],
    [Object.assign({}, SAVE_1_13, { v: 3, shape: 'delta', sand: 'garnet', quick: '25,5,50,10,90,3', endsAt: true, background: 'light', silentRing: false, sandLight: 'soft' }), 'a save of 1.22.1']].forEach(function (c) {
    var old = quickLoad(store, c[0]), withIt = quickLoad(store, Object.assign({}, c[0], { spatial: true })), without = quickLoad(store, Object.assign({}, c[0], { spatial: false }));
    if (old.spatial !== false) out.push(c[1] + ' came up with spatial ' + show(old.spatial));
    if (withIt.spatial !== true) out.push(c[1] + ' with it on came up with ' + show(withIt.spatial));
    if (without.spatial !== false) out.push(c[1] + ' with it off came up with ' + show(without.spatial));
    keys.forEach(function (k) {
      if (k !== 'spatial' && !Object.is(old[k], withIt[k])) out.push(c[1] + ': ' + k + ' ' + show(old[k]) + ' without it, ' + show(withIt[k]) + ' with it');
    });
  });
  SPL_BAD.forEach(function (c) {
    var st = Storage(JSON.stringify({ v: 2, spatial: c[0], volume: 0.3 }), 'ok'), v = store.load(st.reach, '', REG_ALL);
    store.save(v);
    if (v.spatial !== false || JSON.parse(st.data[KEY]).spatial !== false) out.push(c[1] + ' (' + JSON.stringify(c[0]) + ') came up as ' + show(v.spatial));
    if (v.volume !== 0.3) out.push(c[1] + ': the other settings of that save were not kept');
  });
  return out;
}
var splp = spatialProblems(S);
check(splp.length === 0,
  'Surround for headphones, the stage on (spatial): the 46th record, after the sand\'s light and before only spatialDrift, the long break, the sound at rest and the pattern, off by default; a save of 1.13.0, 1.10.0, 1.20.0 and 1.22.1 comes up with it off, every other setting as it gives it; on and off are kept; ' +
  SPL_BAD.length + ' other values (a word, a number, null, an array, an object) are off, and saved so',
  splp.slice(0, 4).join('; ') + (splp.length > 4 ? ' (' + splp.length + ' in all)' : ''));
var splOn = spatialProblems(variant(function (o) { o.records[recAt(o, 'spatial')].default = true; }));
var splFirst = spatialProblems(variant(function (o) { var r = o.records.splice(recAt(o, 'spatial'), 1); o.records.splice.apply(o.records, [recAt(o, 'background'), 0].concat(r)); }));
var splNone = spatialProblems(variant(function (o) { o.records.splice(recAt(o, 'spatial'), 1); }));
var splBeforeLight = spatialProblems(variant(function (o) { var r = o.records.splice(recAt(o, 'spatial'), 1); o.records.splice.apply(o.records, [recAt(o, 'sandLight'), 0].concat(r)); }));
check(splOn.length >= 3 && splFirst.length >= 1 && splBeforeLight.length >= 1 && splNone.length >= 3,
  '... and a store with it on by default, one with it before the background, one with it before the sand\'s light, and one without the record are each found out (control)',
  [splOn.length, splFirst.length, splBeforeLight.length, splNone.length].join(', ') + ' problems');

/* ---- 4h. Surround for headphones: whether its water moves (spatialDrift) ------------------------------------------------- */
// The 47th record, right after `spatial` (only the long break, the sound at rest and the pattern after it, sections 4i to 4k): `spatialDrift`, true by default (with the stage on, the water moves
// slowly; to 1.27.0 the row "Headphones" showed Off, Around or Drift from the two). A save from before it comes up true, every other
// setting as it gives it, so a save of 1.23.0 with the stage on shows Drift; true and false are kept, with the stage
// on, or in a save of version 4; anything else (a word, a number, null) is true, and saved so. From 1.28.0 one switch
// (Surround) stands for the two, and on means the moving water: a save of an older version with the stage off may hide
// an Around once tried, and version 4's step makes that true (section 4o has the four pairs, to 1.27.0 and back).
var SPD_BAD = [['false', 'a word'], ['off', 'another word'], [0, 'a nought'], [1, 'a number'], [null, 'null'], [[false], 'an array'], [{ on: false }, 'an object']];
function driftProblems(store) {
  var out = [], keys = store.KEYS, dflt = {};
  store.RECORDS.forEach(function (r) { dflt[r.id] = r.default; });
  if (keys.length !== 54 || keys[46] !== 'spatialDrift' || keys[45] !== 'spatial' || keys[47] !== 'longMs' || keys[48] !== 'restSound' || keys[49] !== 'pattern' || keys[50] !== 'hintTips' || keys[51] !== 'aware') out.push('spatialDrift is not the 47th record, right after spatial and before only the long break, the sound at rest, the pattern and the first launch\'s tips: ' + keys.length + ' records, ' + keys.slice(-6).join(', '));
  if (dflt.spatialDrift !== true) out.push('its default is ' + show(dflt.spatialDrift));
  if (store.VERSION !== S.VERSION) out.push('the settings version is ' + show(store.VERSION) + ', not ' + show(S.VERSION));
  [[SAVE_1_13, 'a save of 1.13.0'], [SAVE_1_10, 'a save of 1.10.0'],
    [Object.assign({}, SAVE_1_13, { v: 3, shape: 'delta', sand: 'garnet', quick: '25,5,50,10,90,3', endsAt: true, background: 'light', silentRing: false, sandLight: 'soft' }), 'a save of 1.22.1'],
    [Object.assign({}, SAVE_1_13, { v: 3, shape: 'delta', sand: 'garnet', quick: '25,5,50,10,90,3', endsAt: true, background: 'light', silentRing: false, sandLight: 'soft', spatial: true }), 'a save of 1.23.0 with the stage on'],
    [Object.assign({}, SAVE_1_13, { v: 3, sandLight: 'soft', spatial: false }), 'a save of 1.23.0 with the stage off'],
    [Object.assign({}, SAVE_1_13, { v: 4, spatial: false }), 'a save of 1.28.0 with the stage off']].forEach(function (c) {
    var old = quickLoad(store, c[0]), off = quickLoad(store, Object.assign({}, c[0], { spatialDrift: false })), on = quickLoad(store, Object.assign({}, c[0], { spatialDrift: true }));
    if (old.spatialDrift !== true) out.push(c[1] + ' came up with spatialDrift ' + show(old.spatialDrift));
    var kept = c[0].spatial === true || c[0].v >= 4;       // (else version 4's step makes it true)
    if (off.spatialDrift !== !kept) out.push(c[1] + ' with it off came up with ' + show(off.spatialDrift));
    if (on.spatialDrift !== true) out.push(c[1] + ' with it on came up with ' + show(on.spatialDrift));
    if (old.spatial !== (c[0].spatial === true)) out.push(c[1] + ' came up with spatial ' + show(old.spatial));
    keys.forEach(function (k) {
      if (k !== 'spatialDrift' && !Object.is(old[k], off[k])) out.push(c[1] + ': ' + k + ' ' + show(old[k]) + ' without it, ' + show(off[k]) + ' with it off');
    });
  });
  SPD_BAD.forEach(function (c) {
    var st = Storage(JSON.stringify({ v: 3, spatial: true, spatialDrift: c[0], volume: 0.3 }), 'ok'), v = store.load(st.reach, '', REG_ALL);
    store.save(v);
    if (v.spatialDrift !== true || JSON.parse(st.data[KEY]).spatialDrift !== true) out.push(c[1] + ' (' + JSON.stringify(c[0]) + ') came up as ' + show(v.spatialDrift));
    if (v.volume !== 0.3 || v.spatial !== true) out.push(c[1] + ': the other settings of that save were not kept');
  });
  return out;
}
var spdp = driftProblems(S);
check(spdp.length === 0,
  'Surround\'s moving water (spatialDrift): the 47th record, right after spatial (only the long break, the sound at rest and the pattern after it), on by default; a save of 1.13.0, 1.10.0, 1.22.1 and 1.23.0 (the stage on, and off) comes up with it on, every other setting as it gives it ' +
  '(so 1.23.0\'s stage on shows Drift); on is kept, and off is kept with the stage on or in a save of version 4 (an older one with the stage off comes up on); ' + SPD_BAD.length + ' other values (a word, a number, null, an array, an object) are on, and saved so',
  spdp.slice(0, 4).join('; ') + (spdp.length > 4 ? ' (' + spdp.length + ' in all)' : ''));
var spdOff = driftProblems(variant(function (o) { o.records[recAt(o, 'spatialDrift')].default = false; }));
var spdBefore = driftProblems(variant(function (o) { var r = o.records.splice(recAt(o, 'spatialDrift'), 1); o.records.splice.apply(o.records, [recAt(o, 'spatial'), 0].concat(r)); }));
var spdNone = driftProblems(variant(function (o) { o.records.splice(recAt(o, 'spatialDrift'), 1); }));
var spdWord = driftProblems(variant(function (o) { o.records[recAt(o, 'spatialDrift')].default = 'on'; }));
var spdNoLine = driftProblems(variant(function (o) { o.steps[2] = { v: 4, run: function (values) { if (values.background === 'hours') { values.background = 'system'; values.hintMatch = false; } } }; }));
var spdAll = driftProblems(variant(function (o) { o.steps[2] = { v: 4, run: function (values, saved, reg) { S.STEPS[2].run(values, saved, reg); values.spatialDrift = true; } }; }));
check(spdOff.length >= 3 && spdBefore.length >= 1 && spdNone.length >= 3 && spdWord.length >= 3 && spdNoLine.length >= 3 && spdAll.length >= 1,
  '... and a store with it off by default, one with it before spatial, one without the record, and one whose record is not a boolean (\'on\' by default, so a word is kept), one whose step leaves an old Around under Off, and one whose step does not ask for Off (a person\'s Around would move) are each found out (control)',
  [spdOff.length, spdBefore.length, spdNone.length, spdWord.length, spdNoLine.length, spdAll.length].join(', ') + ' problems');

/* ---- 4e. the background ------------------------------------------------------------------ */
// One record after the Settings tab's two, the last (the 44th): `background`, 'dark' by default (every
// install looks as it always has), else 'light' or 'system' (Match phone: the device's own light or
// dark setting). 'hours' (Daytime, to 1.27.0) in a save of a version before 4, or of none, comes up as 'system' with its
// note due (`hintMatch` false); in a save of version 4 it is no value any more. A save from before it comes up dark, every other setting as
// it gives it; any other value (another word, another case, not a string, a name every object has)
// is dark, and saved so.
var BG_GOOD = ['dark', 'light', 'system'];
var BG_BAD = [['Light', 'another case'], ['auto', 'another word'], ['night', 'another word'], ['', 'an empty string'], [' light', 'a space before it'],
  ['toString', 'a name every object has'], ['__proto__', 'a name every object has'], [true, 'a boolean'], [1, 'a number'], [null, 'null'], [['light'], 'an array'], [{ light: 1 }, 'an object']];
function bgProblems(store) {
  var out = [], keys = store.KEYS, dflt = {};
  store.RECORDS.forEach(function (r) { dflt[r.id] = r.default; });
  // (it was the last until the sand's light came after it: section 4f; Surround's two records after that, sections 4g and 4h; and the long break, the sound at rest and the pattern, sections 4i to 4k)
  if (keys.length !== 54 || keys[43] !== 'background' || keys[42] !== 'endsAt' || keys[44] !== 'sandLight' || keys[45] !== 'spatial' || keys[46] !== 'spatialDrift' || keys[47] !== 'longMs' || keys[48] !== 'restSound' || keys[49] !== 'pattern' || keys[50] !== 'hintTips' || keys[51] !== 'aware')
    out.push('the background is not the 44th record, right after endsAt and before only the sand\'s light, Surround\'s two (spatial, spatialDrift), the long break, the sound at rest, the pattern and the first launch\'s tips: ' + keys.length + ' records, ' + keys.slice(-8).join(', '));
  if (dflt.background !== 'dark') out.push('the background\'s default is ' + show(dflt.background));
  [[SAVE_1_13, 'a save of 1.13.0'], [SAVE_1_10, 'a save of 1.10.0'], [Object.assign({}, SAVE_1_13, { shape: 'delta', sand: 'garnet', finish: 'copper', quick: '25,5,50,10,90,3', endsAt: true }), 'a save of 1.18.0']].forEach(function (c) {
    var old = quickLoad(store, c[0]), withBg = quickLoad(store, Object.assign({}, c[0], { background: 'system' }));
    if (old.background !== 'dark') out.push(c[1] + ' came up with the background ' + show(old.background));
    if (withBg.background !== 'system') out.push(c[1] + ' with the background system came up with ' + show(withBg.background));
    keys.forEach(function (k) {
      if (k !== 'background' && !Object.is(old[k], withBg[k])) out.push(c[1] + ': ' + k + ' ' + show(old[k]) + ' without the background, ' + show(withBg[k]) + ' with it');
    });
  });
  BG_GOOD.forEach(function (g) {
    var v = quickLoad(store, { v: 2, background: g });
    if (v.background !== g || v.hintMatch !== true) out.push(show(g) + ' came up as ' + show(v.background) + ' (the note ' + (v.hintMatch ? 'not due)' : 'due)'));
  });
  // Daytime: Match phone, and the note due, both saved so; the launch after that finds the same
  [[undefined, 'no version'], [2, 'version 2'], [3, 'version 3'], ['3', 'a version that is no number']].forEach(function (c) {
    var saved = { background: 'hours', volume: 0.3 }, st, v, twice;
    if (c[0] !== undefined) saved.v = c[0];
    st = Storage(JSON.stringify(saved), 'ok'); v = store.load(st.reach, '', REG_ALL);
    store.save(v);
    twice = store.load(st.reach, '', REG_ALL);
    if (v.background !== 'system' || v.hintMatch !== false) out.push('hours of ' + c[1] + ' came up as ' + show(v.background) + ', the note ' + (v.hintMatch ? 'not due' : 'due'));
    if (twice.background !== 'system' || twice.hintMatch !== false) out.push('hours of ' + c[1] + ' was saved as ' + show(twice.background) + ', the note ' + (twice.hintMatch ? 'not due' : 'due'));
    if (v.volume !== 0.3) out.push('hours of ' + c[1] + ': the other settings of that save were not kept');
  });
  var four = quickLoad(store, { v: 4, background: 'hours' });
  if (four.background !== 'dark' || four.hintMatch !== true) out.push('hours of version 4 came up as ' + show(four.background) + ', the note ' + (four.hintMatch ? 'not due' : 'due'));
  BG_BAD.forEach(function (c) {
    var st = Storage(JSON.stringify({ v: 2, background: c[0], volume: 0.3 }), 'ok'), v = store.load(st.reach, '', REG_ALL);
    store.save(v);
    if (v.background !== 'dark' || JSON.parse(st.data[KEY]).background !== 'dark') out.push(c[1] + ' (' + JSON.stringify(c[0]) + ') came up as ' + show(v.background));
    if (v.volume !== 0.3) out.push(c[1] + ': the other settings of that save were not kept');
  });
  return out;
}
var bgp = bgProblems(S);
check(bgp.length === 0,
  'the background: the 44th record, after endsAt (only the sand\'s light, Surround\'s two records, the long break, the sound at rest and the pattern after it), \'dark\' by default; a save of 1.13.0, 1.10.0 and 1.18.0 comes up dark, every other setting as it gives it; ' + BG_GOOD.join(', ') +
  ' kept as they are, with no note due; hours (Daytime) of an older version or of none comes up and is saved as system with its note due, and of version 4 is dark; ' + BG_BAD.length + ' other values (another case or word, empty, a name every object has, not a string) are dark, and saved so',
  bgp.slice(0, 4).join('; ') + (bgp.length > 4 ? ' (' + bgp.length + ' in all)' : ''));
var bgAny = bgProblems(withValid('background', undefined));
var bgLight = bgProblems(variant(function (o) { o.records[recAt(o, 'background')].default = 'light'; }));
var bgFirst = bgProblems(variant(function (o) { var r = o.records.splice(recAt(o, 'background'), 1); o.records.splice.apply(o.records, [recAt(o, 'endsAt'), 0].concat(r)); }));
var bgLoose = bgProblems(variant(function (o) { o.records[recAt(o, 'background')].valid = function (v) { return typeof v === 'string' && v.length > 0; }; }));
var bgNoStep = bgProblems(variant(function (o) { o.steps[2] = { v: 4, run: function () {} }; }));
var bgNoNote = bgProblems(variant(function (o) { o.steps[2] = { v: 4, run: function (values, saved, reg) { S.STEPS[2].run(values, saved, reg); values.hintMatch = true; } }; }));
var bgSaid = bgNoStep.join();
check(/hours of version 3 came up as "dark"/.test(bgSaid) && bgNoNote.length === 8 && bgAny.length >= 5 && bgLight.length >= 3 && bgFirst.length >= 1 && bgLoose.length >= 4,
  '... and a store that keeps any background, one that is light by default, one with the background before endsAt, one that keeps any word, one without version 4\'s step (Daytime comes up dark), and one whose step forgets the note are each found out (control)',
  [bgAny.length, bgLight.length, bgFirst.length, bgLoose.length, bgNoStep.length, bgNoNote.length].join(', ') + ' problems');

/* ---- 4f. the sand's light ------------------------------------------------------------------ */
// The 45th record, right after the background (only Surround's two records, sections 4g and 4h, and the long break, the sound at rest and the pattern, sections 4i to 4k, after it): `sandLight`, 'sunlit' by default (the sand lit by
// one key light, as the app comes from 1.21.0), and nothing else from 1.28.0: 'soft', the even light of before,
// was a choice to 1.27.0. A save from before it comes up sunlit, every other setting as it gives it; any other value, soft among them, is sunlit, and saved so.
var SL_BAD = [['soft', 'soft'], ['Soft', 'another case'], ['sun', 'another word'], ['', 'an empty string'], ['toString', 'a name every object has'],
  [true, 'a boolean'], [0, 'a number'], [null, 'null'], [['soft'], 'an array']];
function slProblems(store) {
  var out = [], keys = store.KEYS, dflt = {};
  store.RECORDS.forEach(function (r) { dflt[r.id] = r.default; });
  if (keys.indexOf('sandLight') !== 44 || keys[keys.indexOf('sandLight') - 1] !== 'background') out.push('the sand\'s light is not the 45th record, right after the background: ' + keys.slice(-3).join(', '));
  if (dflt.sandLight !== 'sunlit') out.push('the sand\'s light\'s default is ' + show(dflt.sandLight));
  [[SAVE_1_13, 'a save of 1.13.0'], [SAVE_1_10, 'a save of 1.10.0'], [Object.assign({}, SAVE_1_13, { shape: 'delta', sand: 'garnet', quick: '25,5,50,10,90,3', endsAt: true, background: 'light' }), 'a save of 1.20.0']].forEach(function (c) {
    var old = quickLoad(store, c[0]), withSl = quickLoad(store, Object.assign({}, c[0], { sandLight: 'soft' }));
    if (old.sandLight !== 'sunlit') out.push(c[1] + ' came up with the sand\'s light ' + show(old.sandLight));
    if (withSl.sandLight !== 'sunlit') out.push(c[1] + ' with the light soft came up with ' + show(withSl.sandLight));
    keys.forEach(function (k) {
      if (k !== 'sandLight' && !Object.is(old[k], withSl[k])) out.push(c[1] + ': ' + k + ' ' + show(old[k]) + ' without the sand\'s light, ' + show(withSl[k]) + ' with it');
    });
  });
  SL_BAD.forEach(function (c) {
    var st = Storage(JSON.stringify({ v: 2, sandLight: c[0], volume: 0.3 }), 'ok'), v = store.load(st.reach, '', REG_ALL);
    store.save(v);
    if (v.sandLight !== 'sunlit' || JSON.parse(st.data[KEY]).sandLight !== 'sunlit') out.push(c[1] + ' (' + JSON.stringify(c[0]) + ') came up as ' + show(v.sandLight));
    if (v.volume !== 0.3) out.push(c[1] + ': the other settings of that save were not kept');
  });
  return out;
}
var slp = slProblems(S);
check(slp.length === 0,
  'the sand\'s light: the 45th record, after the background, \'sunlit\' by default; a save of 1.13.0, 1.10.0 and 1.20.0 comes up sunlit, every other setting as it gives it, and so with the light soft; ' +
  SL_BAD.length + ' other values (soft, another case or word, empty, a name every object has, not a string) are sunlit, and saved so',
  slp.slice(0, 4).join('; ') + (slp.length > 4 ? ' (' + slp.length + ' in all)' : ''));
var slAny = slProblems(withValid('sandLight', undefined));
var slTakes = slProblems(withValid('sandLight', function (v) { return v === 'soft'; }));
var slSoft = slProblems(variant(function (o) { o.records[recAt(o, 'sandLight')].default = 'soft'; }));
var slFirst = slProblems(variant(function (o) { var r = o.records.splice(recAt(o, 'sandLight'), 1); o.records.splice.apply(o.records, [recAt(o, 'background'), 0].concat(r)); }));
check(slTakes.length === 4 && slTakes.every(function (p) { return /soft/.test(p); }) && slAny.length >= 3 && slSoft.length >= 3 && slFirst.length >= 1,
  '... and a store that takes soft (as to 1.27.0), one that keeps any value, one that is soft by default, and one with the sand\'s light before the background are each found out (control)',
  [slTakes.length, slAny.length, slSoft.length, slFirst.length].join(', ') + ' problems');

/* ---- 4i. the long break ------------------------------------------------------------------- */
// The 48th record (from 1.25.0), after Surround's moving water (only the sound at rest and the pattern after it, sections 4j and 4k): `longMs`, Custom's "Long break", 0 (off) by
// default, else whole minutes from 1 to 60 in ms. It takes a sequence's last rest's place, so it is kept only
// with a rest and two rounds or more (the repair), and a preset (?t=) ends the sequence and it with it. A save
// from before it comes up off, every other setting as it gives it; anything else is off, and saved so.
var LB_GOOD = [60000, 900000, 3600000];
var LB_BAD = [[30000, 'half a minute'], [90000, 'a minute and a half'], [3660000, '61 minutes'], [-60000, 'below nought'], ['900000', 'a word'],
  [true, 'a boolean'], [null, 'null'], [[900000], 'an array'], [Infinity, 'no end']];
var LB_SEQ = { restMs: 300000, rounds: 4 };
function lbProblems(store) {
  var out = [], keys = store.KEYS, dflt = {};
  store.RECORDS.forEach(function (r) { dflt[r.id] = r.default; });
  if (keys.length !== 54 || keys[47] !== 'longMs' || keys[46] !== 'spatialDrift' || keys[48] !== 'restSound' || keys[49] !== 'pattern' || keys[50] !== 'hintTips' || keys[51] !== 'aware') out.push('the long break is not the 48th record, right after Surround\'s moving water and before only the sound at rest, the pattern and the first launch\'s tips: ' + keys.length + ' records, ' + keys.slice(-4).join(', '));
  if (dflt.longMs !== 0) out.push('its default is ' + show(dflt.longMs));
  [[SAVE_1_13, 'a save of 1.13.0'], [SAVE_1_10, 'a save of 1.10.0'],
    [Object.assign({}, SAVE_1_13, { v: 3, shape: 'delta', sand: 'garnet', quick: '25,5,50,10,90,3', endsAt: true, background: 'light', silentRing: false, sandLight: 'soft', spatial: true }), 'a save of 1.23.0']].forEach(function (c) {
    var base = Object.assign({}, c[0], LB_SEQ), old = quickLoad(store, base), withIt = quickLoad(store, Object.assign({}, base, { longMs: 900000 }));
    if (old.longMs !== 0) out.push(c[1] + ' came up with the long break ' + show(old.longMs));
    if (withIt.longMs !== 900000) out.push(c[1] + ' with a long break of 15 minutes came up with ' + show(withIt.longMs));
    keys.forEach(function (k) {
      if (k !== 'longMs' && !Object.is(old[k], withIt[k])) out.push(c[1] + ': ' + k + ' ' + show(old[k]) + ' without it, ' + show(withIt[k]) + ' with it');
    });
  });
  LB_GOOD.forEach(function (g) {
    var v = quickLoad(store, Object.assign({ v: 2, longMs: g }, LB_SEQ));
    if (v.longMs !== g) out.push(show(g) + ' came up as ' + show(v.longMs));
  });
  LB_BAD.forEach(function (c) {
    var st = Storage(JSON.stringify(Object.assign({ v: 2, longMs: c[0], volume: 0.3 }, LB_SEQ)), 'ok'), v = store.load(st.reach, '', REG_ALL);
    store.save(v);
    if (v.longMs !== 0 || JSON.parse(st.data[KEY]).longMs !== 0) out.push(c[1] + ' (' + JSON.stringify(c[0]) + ') came up as ' + show(v.longMs));
    if (v.volume !== 0.3 || v.rounds !== 4) out.push(c[1] + ': the other settings of that save were not kept');
  });
  // kept only with a rest and two rounds or more; a preset ends it
  [[{ restMs: 0, rounds: 1 }, 'no rest'], [{ restMs: 300000, rounds: 1 }, 'one round'], [{ restMs: 5000, rounds: 4 }, 'a rest too short to keep']].forEach(function (c) {
    var v = quickLoad(store, Object.assign({ v: 2, longMs: 900000 }, c[0]));
    if (v.longMs !== 0) out.push('with ' + c[1] + ' the long break came up as ' + show(v.longMs));
  });
  var pre = store.load(Storage(JSON.stringify(Object.assign({ v: 2, longMs: 900000 }, LB_SEQ)), 'ok').reach, '?t=5', REG_ALL);
  if (pre.longMs !== 0 || pre.restMs !== 0) out.push('a preset kept the long break ' + show(pre.longMs) + ' (rest ' + show(pre.restMs) + ')');
  var two = quickLoad(store, { v: 2, longMs: 600000, restMs: 300000, rounds: 2 });
  if (two.longMs !== 600000) out.push('with a rest and two rounds the long break came up as ' + show(two.longMs));
  return out;
}
var lbp = lbProblems(S);
check(lbp.length === 0,
  'the long break: the 48th record, after Surround\'s moving water (only the sound at rest and the pattern after it), 0 (off) by default; a save of 1.13.0, 1.10.0 and 1.23.0 comes up off, every other setting as it gives it; ' + LB_GOOD.length +
  ' whole-minute values from 1 to 60 kept; ' + LB_BAD.length + ' other values (not whole minutes, over 60, below nought, not a number) are off, and saved so; off with no rest, one round or a rest too short, and after a preset; kept with a rest and two rounds',
  lbp.slice(0, 4).join('; ') + (lbp.length > 4 ? ' (' + lbp.length + ' in all)' : ''));
var lbAny = lbProblems(withValid('longMs', undefined));
var lbOn = lbProblems(variant(function (o) { o.records[recAt(o, 'longMs')].default = 900000; }));
var lbFirst = lbProblems(variant(function (o) { var r = o.records.splice(recAt(o, 'longMs'), 1); o.records.splice.apply(o.records, [recAt(o, 'spatial'), 0].concat(r)); }));
var lbNoRepair = lbProblems(variant(function (o) { var rp = o.repair; o.repair = function (values, search, reg) { var keep = values.longMs; rp(values, search, reg); values.longMs = keep; }; }));
check(lbAny.length >= 4 && lbOn.length >= 3 && lbFirst.length >= 1 && lbNoRepair.length >= 3,
  '... and a store that keeps any long break (the four numbers that are not whole minutes from 1 to 60), one with a long break by default, one with it before Surround\'s two records, and one whose repair leaves it alone are each found out (control)',
  [lbAny.length, lbOn.length, lbFirst.length, lbNoRepair.length].join(', ') + ' problems');

/* ---- 4j. the sound at rest ---------------------------------------------------------------- */
// The 49th record (from 1.25.0), after the long break (only the pattern and the first launch's tips after it, sections 4k and 4l): `restSound`, Tune's "During a rest", 'soft' by default
// (the ambience muffled and lower while the glass stands for a rest), or 'birds'. A save from before it comes up
// 'soft', every other setting as it gives it; 'birds' is kept; anything else is 'soft', and saved so.
var RS_BAD = [['Birds', 'another case'], ['bird', 'another word'], ['', 'empty'], ['constructor', 'a name every object has'], [1, 'a number'], [true, 'a boolean'], [null, 'null'], [['birds'], 'an array']];
function rsProblems(store) {
  var out = [], keys = store.KEYS, dflt = {};
  store.RECORDS.forEach(function (r) { dflt[r.id] = r.default; });
  if (keys.length !== 54 || keys[48] !== 'restSound' || keys[47] !== 'longMs' || keys[49] !== 'pattern' || keys[50] !== 'hintTips' || keys[51] !== 'aware') out.push('the sound at rest is not the 49th record, right after the long break and before only the pattern and the first launch\'s tips: ' + keys.length + ' records, ' + keys.slice(-4).join(', '));
  if (dflt.restSound !== 'soft') out.push('its default is ' + show(dflt.restSound));
  [[SAVE_1_13, 'a save of 1.13.0'], [SAVE_1_10, 'a save of 1.10.0'],
    [Object.assign({}, SAVE_1_13, { v: 3, shape: 'delta', sand: 'garnet', quick: '25,5,50,10,90,3', endsAt: true, background: 'light', silentRing: false, sandLight: 'soft', spatial: true }), 'a save of 1.23.0']].forEach(function (c) {
    var old = quickLoad(store, c[0]), withIt = quickLoad(store, Object.assign({}, c[0], { restSound: 'birds' }));
    if (old.restSound !== 'soft') out.push(c[1] + ' came up with the sound at rest ' + show(old.restSound));
    if (withIt.restSound !== 'birds') out.push(c[1] + ' with birds came up with ' + show(withIt.restSound));
    keys.forEach(function (k) {
      if (k !== 'restSound' && !Object.is(old[k], withIt[k])) out.push(c[1] + ': ' + k + ' ' + show(old[k]) + ' without it, ' + show(withIt[k]) + ' with it');
    });
  });
  RS_BAD.forEach(function (c) {
    var st = Storage(JSON.stringify({ v: 2, restSound: c[0], volume: 0.3 }), 'ok'), v = store.load(st.reach, '', REG_ALL);
    store.save(v);
    if (v.restSound !== 'soft' || JSON.parse(st.data[KEY]).restSound !== 'soft') out.push(c[1] + ' (' + JSON.stringify(c[0]) + ') came up as ' + show(v.restSound));
    if (v.volume !== 0.3) out.push(c[1] + ': the other settings of that save were not kept');
  });
  return out;
}
var rsp = rsProblems(S);
check(rsp.length === 0,
  'the sound at rest: the 49th record, after the long break (only the pattern and the first launch\'s tips after it), \'soft\' by default; a save of 1.13.0, 1.10.0 and 1.23.0 comes up soft, every other setting as it gives it; \'birds\' kept; ' +
  RS_BAD.length + ' other values (another case or word, empty, a name every object has, not a string) are soft, and saved so',
  rsp.slice(0, 4).join('; ') + (rsp.length > 4 ? ' (' + rsp.length + ' in all)' : ''));
var rsAny = rsProblems(withValid('restSound', undefined));
var rsOn = rsProblems(variant(function (o) { o.records[recAt(o, 'restSound')].default = 'birds'; }));
var rsFirst = rsProblems(variant(function (o) { var r = o.records.splice(recAt(o, 'restSound'), 1); o.records.splice.apply(o.records, [recAt(o, 'longMs'), 0].concat(r)); }));
check(rsAny.length >= 4 && rsOn.length >= 3 && rsFirst.length >= 1,
  '... and a store that keeps any value, one with birds by default, and one with the sound at rest before the long break are each found out (control)',
  [rsAny.length, rsOn.length, rsFirst.length].join(', ') + ' problems');

/* ---- 4k. the pattern ---------------------------------------------------------------------- */
// The 50th record (from 1.25.0), after the sound at rest (only the first launch's tips after it, section 4l): `pattern`, the pattern the glass was set
// from by the Patterns pill, '' (none) by default, or one of the nine ids of app.js's PATTERNS. A save from
// before it comes up '', every other setting as it gives it; each of the nine is kept; anything else is '',
// and saved so; a preset (?t=) ends it, as it ends a sequence.
var PAT_GOOD = ['pomodoro', '52-17', '50-10', '90-20', 'coherent', 'box', '478', 'sigh', 'sit'];
var PAT_BAD = [['Pomodoro', 'another case'], ['25/5', 'the row\'s name'], ['calm', 'a pace, not a pattern'], ['constructor', 'a name every object has'], [' box', 'a space before it'],
  [1, 'a number'], [true, 'a boolean'], [null, 'null'], [['box'], 'an array']];
function patProblems(store) {
  var out = [], keys = store.KEYS, dflt = {};
  store.RECORDS.forEach(function (r) { dflt[r.id] = r.default; });
  if (keys.length !== 54 || keys[49] !== 'pattern' || keys[48] !== 'restSound' || keys[50] !== 'hintTips' || keys[51] !== 'aware') out.push('the pattern is not the 50th record, right after the sound at rest and before only the first launch\'s tips: ' + keys.length + ' records, ' + keys.slice(-3).join(', '));
  if (dflt.pattern !== '') out.push('its default is ' + show(dflt.pattern));
  [[SAVE_1_13, 'a save of 1.13.0'], [SAVE_1_10, 'a save of 1.10.0'],
    [Object.assign({}, SAVE_1_13, { v: 3, shape: 'delta', sand: 'garnet', quick: '25,5,50,10,90,3', endsAt: true, background: 'light', silentRing: false, sandLight: 'soft', spatial: true }), 'a save of 1.23.0']].forEach(function (c) {
    var old = quickLoad(store, c[0]), withIt = quickLoad(store, Object.assign({}, c[0], { pattern: 'box' }));
    if (old.pattern !== '') out.push(c[1] + ' came up with the pattern ' + show(old.pattern));
    if (withIt.pattern !== 'box') out.push(c[1] + ' with Box came up with ' + show(withIt.pattern));
    keys.forEach(function (k) {
      if (k !== 'pattern' && !Object.is(old[k], withIt[k])) out.push(c[1] + ': ' + k + ' ' + show(old[k]) + ' without it, ' + show(withIt[k]) + ' with it');
    });
  });
  PAT_GOOD.forEach(function (g) {
    var v = quickLoad(store, { v: 2, pattern: g });
    if (v.pattern !== g) out.push(show(g) + ' came up as ' + show(v.pattern));
  });
  PAT_BAD.forEach(function (c) {
    var st = Storage(JSON.stringify({ v: 2, pattern: c[0], volume: 0.3 }), 'ok'), v = store.load(st.reach, '', REG_ALL);
    store.save(v);
    if (v.pattern !== '' || JSON.parse(st.data[KEY]).pattern !== '') out.push(c[1] + ' (' + JSON.stringify(c[0]) + ') came up as ' + show(v.pattern));
    if (v.volume !== 0.3) out.push(c[1] + ': the other settings of that save were not kept');
  });
  var pre = store.load(Storage(JSON.stringify({ v: 2, pattern: 'pomodoro', durationMs: 1500000, restMs: 300000, rounds: 4, longMs: 900000 }), 'ok').reach, '?t=300', REG_ALL);
  if (pre.pattern !== '') out.push('a preset kept the pattern ' + show(pre.pattern));
  return out;
}
var patp = patProblems(S);
check(patp.length === 0,
  'the pattern: the 50th record, after the sound at rest (only the first launch\'s tips after it), \'\' (none) by default; a save of 1.13.0, 1.10.0 and 1.23.0 comes up with none, every other setting as it gives it; the nine ids kept; ' +
  PAT_BAD.length + ' other values (another case, a row\'s name, a pace, a name every object has, not a string) are none, and saved so; a preset ends it',
  patp.slice(0, 4).join('; ') + (patp.length > 4 ? ' (' + patp.length + ' in all)' : ''));
var patAny = patProblems(withValid('pattern', undefined));
var patOn = patProblems(variant(function (o) { o.records[recAt(o, 'pattern')].default = 'pomodoro'; }));
var patFirst = patProblems(variant(function (o) { var r = o.records.splice(recAt(o, 'pattern'), 1); o.records.splice.apply(o.records, [recAt(o, 'restSound'), 0].concat(r)); }));
var patNoRepair = patProblems(variant(function (o) { var rp = o.repair; o.repair = function (values, search, reg) { var keep = values.pattern; rp(values, search, reg); values.pattern = keep; }; }));
check(patAny.length >= 4 && patOn.length >= 3 && patFirst.length >= 1 && patNoRepair.length >= 1,
  '... and a store that keeps any value, one with a pattern by default, one with the pattern before the sound at rest, and one whose repair leaves it after a preset are each found out (control)',
  [patAny.length, patOn.length, patFirst.length, patNoRepair.length].join(', ') + ' problems');

/* ---- 4l. the first launch's tips ---------------------------------------------------------- */
// The 51st record, after the pattern (only the awareness theme's card after it, section 4m): `hintTips`, whether the first launch's tips (app.js, "The first
// launch") were shown. Nothing saved is a new install: false, so the tips are due. Any save without the key is
// someone who has used the app (a save of any release before it, or an empty one): it comes up true, by the
// record's `from`, and is saved so, every other setting as it gives it. A saved true or false is kept; what is
// no boolean is the default (false: the tips once more, rather than never).
var TIPS_BAD = [['true', 'a string'], [1, 'a number'], [0, 'nought'], [null, 'null'], [[true], 'an array'], [{ shown: true }, 'an object']];
function tipsProblems(store) {
  var out = [], keys = store.KEYS, dflt = {};
  store.RECORDS.forEach(function (r) { dflt[r.id] = r.default; });
  if (keys.length !== 54 || keys[50] !== 'hintTips' || keys[51] !== 'aware' || keys[49] !== 'pattern') out.push('the first launch\'s tips are not the 51st record, right after the pattern and before only the awareness theme\'s card: ' + keys.length + ' records, ' + keys.slice(-3).join(', '));
  if (dflt.hintTips !== false) out.push('its default is ' + show(dflt.hintTips));
  // nothing saved: the tips are due, and the first save says so
  var st0 = Storage(null, 'ok'), fresh0 = store.load(st0.reach, '', REG_ALL);
  store.save(fresh0);
  if (fresh0.hintTips !== false || JSON.parse(st0.data[KEY]).hintTips !== false) out.push('nothing saved came up with the tips ' + show(fresh0.hintTips));
  // ... and the launch after that first save (the tips not yet shown: the app was closed before them) still has them due
  var again0 = store.load(st0.reach, '', REG_ALL);
  if (again0.hintTips !== false) out.push('a first save with the tips still due came up with ' + show(again0.hintTips));
  // a save from before the record: shown, and saved so, every other setting as it gives it
  [[SAVE_1_13, 'a save of 1.13.0'], [SAVE_1_10, 'a save of 1.10.0'], [{}, 'an empty save'], [{ v: 3 }, 'a save of the version alone'],
    [Object.assign({}, SAVE_1_13, { v: 3, shape: 'delta', sand: 'garnet', quick: '25,5,50,10,90,3', endsAt: true, background: 'light', silentRing: false, sandLight: 'soft', spatial: true, pattern: 'box' }), 'a save of 1.25.0']].forEach(function (c) {
    var st = Storage(JSON.stringify(c[0]), 'ok'), old = store.load(st.reach, '', REG_ALL);
    store.save(old);
    if (old.hintTips !== true || JSON.parse(st.data[KEY]).hintTips !== true) out.push(c[1] + ' came up with the tips ' + show(old.hintTips) + ' (saved ' + show(JSON.parse(st.data[KEY]).hintTips) + ')');
    var due = quickLoad(store, Object.assign({}, c[0], { hintTips: false })), shown = quickLoad(store, Object.assign({}, c[0], { hintTips: true }));
    if (due.hintTips !== false) out.push(c[1] + ' with the tips saved as due came up with ' + show(due.hintTips));
    if (shown.hintTips !== true) out.push(c[1] + ' with the tips saved as shown came up with ' + show(shown.hintTips));
    keys.forEach(function (k) {
      if (k !== 'hintTips' && !Object.is(old[k], due[k])) out.push(c[1] + ': ' + k + ' ' + show(old[k]) + ' without it, ' + show(due[k]) + ' with it');
    });
  });
  TIPS_BAD.forEach(function (c) {
    var st = Storage(JSON.stringify({ v: 3, hintTips: c[0], volume: 0.3 }), 'ok'), v = store.load(st.reach, '', REG_ALL);
    store.save(v);
    if (v.hintTips !== false || JSON.parse(st.data[KEY]).hintTips !== false) out.push(c[1] + ' (' + JSON.stringify(c[0]) + ') came up as ' + show(v.hintTips));
    if (v.volume !== 0.3) out.push(c[1] + ': the other settings of that save were not kept');
  });
  return out;
}
var tipsp = tipsProblems(S);
check(tipsp.length === 0,
  'the first launch\'s tips: the 51st record, after the pattern (only the awareness theme\'s card after it), false (due) with nothing saved and still due at the launch after that first save; a save of 1.13.0, 1.10.0 and 1.25.0, an empty one and one of the version alone come up with them shown, and are saved so, every other setting as it gives it; a saved true or false is kept; ' +
  TIPS_BAD.length + ' values that are no boolean are the default (due)',
  tipsp.slice(0, 4).join('; ') + (tipsp.length > 4 ? ' (' + tipsp.length + ' in all)' : ''));
var tipsNoFrom = tipsProblems(variant(function (o) { o.records[recAt(o, 'hintTips')].from = undefined; }));
var tipsShown = tipsProblems(variant(function (o) { o.records[recAt(o, 'hintTips')].default = true; }));
var tipsFirst = tipsProblems(variant(function (o) { var r = o.records.splice(recAt(o, 'hintTips'), 1); o.records.splice.apply(o.records, [recAt(o, 'pattern'), 0].concat(r)); }));
var tipsByVersion = tipsProblems(variant(function (o) { o.records[recAt(o, 'hintTips')].from = function (saved) { return typeof saved.v === 'number'; }; }));
check(tipsNoFrom.length >= 5 && tipsShown.length >= 2 && tipsFirst.length >= 1 && tipsByVersion.length >= 1 && /an empty save/.test(tipsByVersion.join()),
  '... and a store whose record has no `from` (every older save would be shown the tips), one with the tips shown by default (a new install would never see them), one with the record before the pattern, and one that takes only a save with a version for someone who knows the app are each found out (control)',
  [tipsNoFrom.length, tipsShown.length, tipsFirst.length, tipsByVersion.length].join(', ') + ' problems');

/* ---- 4m. the awareness theme's card -------------------------------------------------------- */
// The 52nd record (from 1.27.0), after the first launch's tips (only the two notes said once after it, section 4n): `aware`, the card chosen in Tune's line
// of awareness themes: 'none' by default, 'month' (This month), or one of the ten ids of P.AWARENESS. It is the
// themes' only record: `sand` and `finish` stay the person's own while a theme is on, so a save with a theme says
// both, and nothing else has to be kept to give them back. A save from before it comes up with none, every other
// setting as it gives it; anything else is none, and saved so; and it needs the table ('none' without one).
var AWARE_GOOD = ['none', 'month'].concat(PH.AWARENESS_ORDER);
var AWARE_BAD = [['Month', 'another case'], ['pink', 'a sand, not a theme'], ['pinkband', 'a finish, not a theme'], ['', 'empty'], ['breast ', 'a space after it'], ['Breast cancer', 'its name'],
  [10, 'a month\'s number'], [true, 'a boolean'], [null, 'null'], [['month'], 'an array']];
function awareProblems(store) {
  var out = [], keys = store.KEYS, dflt = {};
  store.RECORDS.forEach(function (r) { dflt[r.id] = r.default; });
  if (keys.length !== 54 || keys[51] !== 'aware' || keys[50] !== 'hintTips') out.push('the card is not the 52nd record, right after the first launch\'s tips: ' + keys.length + ' records, ' + keys.slice(-3).join(', '));
  if (dflt.aware !== 'none') out.push('its default is ' + show(dflt.aware));
  [[SAVE_1_13, 'a save of 1.13.0'], [SAVE_1_10, 'a save of 1.10.0'],
    [Object.assign({}, SAVE_1_13, { v: 3, shape: 'delta', sand: 'custom', sandColor: '185,0.5,0.5', finish: 'copper', background: 'hours', pattern: 'box', hintTips: true }), 'a save of 1.26.1']].forEach(function (c) {
    var old = quickLoad(store, c[0]);
    if (old.aware !== 'none') out.push(c[1] + ' came up with the card ' + show(old.aware));
    ['month', 'breast'].forEach(function (card) {
      var withIt = quickLoad(store, Object.assign({}, c[0], { aware: card }));
      if (withIt.aware !== card) out.push(c[1] + ' with ' + card + ' came up with ' + show(withIt.aware));
      keys.forEach(function (k) {
        if (k !== 'aware' && !Object.is(old[k], withIt[k])) out.push(c[1] + ': ' + k + ' ' + show(old[k]) + ' without it, ' + show(withIt[k]) + ' with ' + card);
      });
    });
  });
  AWARE_GOOD.forEach(function (g) {
    var v = quickLoad(store, { v: 3, aware: g });
    if (v.aware !== g) out.push(show(g) + ' came up as ' + show(v.aware));
  });
  AWARE_BAD.forEach(function (c) {
    var st = Storage(JSON.stringify({ v: 3, aware: c[0], sand: 'garnet' }), 'ok'), v = store.load(st.reach, '', REG_ALL);
    store.save(v);
    if (v.aware !== 'none' || JSON.parse(st.data[KEY]).aware !== 'none') out.push(c[1] + ' (' + JSON.stringify(c[0]) + ') came up as ' + show(v.aware));
    if (v.sand !== 'garnet') out.push(c[1] + ': the other settings of that save were not kept');
  });
  var bare = store.load(Storage('{"v":3,"aware":"breast"}', 'ok').reach, '', { themes: THEMES, sands: PH.SANDS, finishes: PH.FINISHES, finishOf: PH.finishOf, shapes: SHAPES });
  if (bare.aware !== 'none') out.push('a theme without the table of themes came up as ' + show(bare.aware));
  return out;
}
var awp = awareProblems(S);
check(awp.length === 0,
  'the awareness theme\'s card: the 52nd record, after the first launch\'s tips (only the two notes said once after it), \'none\' by default; a save of 1.13.0, 1.10.0 and 1.26.1 comes up with none, every other setting as it gives it (the person\'s own sand and finish among them, with a theme or without); none, month and the ten ids kept; ' +
  AWARE_BAD.length + ' other values (a sand, a finish, a name, another case, not a string) are none, and saved so; without the table of themes, none',
  awp.slice(0, 4).join('; ') + (awp.length > 4 ? ' (' + awp.length + ' in all)' : ''));
var awAny = awareProblems(withValid('aware', undefined));
var awOn = awareProblems(variant(function (o) { o.records[recAt(o, 'aware')].default = 'month'; }));
var awFirst = awareProblems(variant(function (o) { var r = o.records.splice(recAt(o, 'aware'), 1); o.records.splice.apply(o.records, [recAt(o, 'hintTips'), 0].concat(r)); }));
var awOver = awareProblems(variant(function (o) { var rp = o.repair; o.repair = function (values, search, reg) { rp(values, search, reg); if (values.aware === 'breast') { values.sand = 'pink'; values.finish = 'pinkband'; } }; }));
check(awAny.length >= 4 && awOn.length >= 3 && awFirst.length >= 1 && awOver.length >= 1,
  '... and a store that keeps any value, one with This month by default, one with the card before the tips, and one that writes a theme over the person\'s own sand and finish are each found out (control)',
  [awAny.length, awOn.length, awFirst.length, awOver.length].join(', ') + ' problems');

/* ---- 4n. the two notes said once ----------------------------------------------------------- */
// The 53rd and 54th records, the last (from 1.28.0): `hintMatch`, true by default (the note that the background now
// matches the phone has been said, or was never due; only version 4's step makes it false: section 4e), and
// `hintAwake`, false by default (the note that the device lets the screen go dark has not been said).
function notesProblems(store) {
  var out = [], keys = store.KEYS, dflt = {};
  store.RECORDS.forEach(function (r) { dflt[r.id] = r.default; });
  if (keys.length !== 54 || keys[52] !== 'hintMatch' || keys[53] !== 'hintAwake' || keys[51] !== 'aware') out.push('the last two of 54 records are not hintMatch then hintAwake, right after the awareness theme\'s card: ' + keys.length + ' records, ' + keys.slice(-3).join(', '));
  if (dflt.hintMatch !== true || dflt.hintAwake !== false) out.push('their defaults are ' + show(dflt.hintMatch) + ' and ' + show(dflt.hintAwake));
  [[SAVE_1_13, 'a save of 1.13.0'], [{ v: 3, background: 'system' }, 'a save of 1.27.0 with Device']].forEach(function (c) {
    var v = quickLoad(store, c[0]);
    if (v.hintMatch !== true || v.hintAwake !== false) out.push(c[1] + ' came up with ' + show(v.hintMatch) + ' and ' + show(v.hintAwake));
  });
  [[true, true], [true, false], [false, true], [false, false]].forEach(function (p) {
    var v = quickLoad(store, { v: 4, background: 'system', hintMatch: p[0], hintAwake: p[1] });
    if (v.hintMatch !== p[0] || v.hintAwake !== p[1]) out.push(p.join() + ' came up as ' + show(v.hintMatch) + ' and ' + show(v.hintAwake));
  });
  return out;
}
var ntp = notesProblems(S);
check(ntp.length === 0, 'the two notes said once: hintMatch then hintAwake, the 53rd and 54th records, the last; the first said and the second not, by default and for a save from before them; each kept as it was saved', ntp.join('; '));
var ntSwap = notesProblems(variant(function (o) { var a = o.records[52]; o.records[52] = o.records[53]; o.records[53] = a; }));
var ntDue = notesProblems(variant(function (o) { o.records[52].default = false; }));
check(ntSwap.length === 1 && ntDue.length >= 3, '... and a store with the two swapped, and one in which the note on Match phone is due by default, are found out (control)', ntSwap.concat(ntDue).join('; '));

/* ---- 4o. to 1.28.0, back to 1.27.0, and up again -------------------------------------------- */
// The store of 1.27.0, from git, and today's, over one storage.
var OLD_STORE = (function () {
  var box = {};
  vm.createContext(box);
  vm.runInContext(base.show(base.REV_127, 'app/settings.js'), box, { filename: 'settings.js of 1.27.0' });
  return box.HourglassSettings;
})();
/** One launch of a store over the text saved before it: load, save; what is saved then. */
function launchOn(store, text) {
  var st = Storage(text, 'ok');
  store.save(store.load(st.reach, '', REG_ALL));
  return st.data[KEY];
}
// Going back must lose nothing a person can see in 1.27.0, but for these, named one by one: Daytime (it is Device
// there), the sand's light (Soft is Sunlit) and its grain (Fine and Finest are Classic); each can be chosen again there.
var CHANGED_FOR_GOOD = { background: 'system', sandLight: 'sunlit', grain: 0 };
var NOT_OF_1_27 = ['hintMatch', 'hintAwake'];
/** What 1.27.0's row "Headphones" shows for a save. */
function headphones(o) { return !o.spatial ? 'Off' : o.spatialDrift ? 'Drift' : 'Around'; }
function backProblems(store) {
  var out = [];
  var full = JSON.parse(launchOn(OLD_STORE, null));
  var MINE = { theme: 'lapis', character: 'bamboo', volume: 0.35, muted: true, chime: false, bowlRings: 'tap', bowlLevel: 0, tilt: true, zenFull: true, haptics: false, keepAwake: false,
    frame: false, finish: 'brass', layers: true, ambience: 'rain', ambienceLevel: 0.7, sandLevel: 0.4, ambFade: 600000, spatial: true, spatialDrift: false, restSound: 'birds', silentRing: false,
    breath: true, breathPattern: 'box', durationMs: 1500000, restMs: 300000, rounds: 4, longMs: 900000, grain: 2, sandLight: 'soft', background: 'hours', tuneTab: 'time', sand: 'custom',
    sandColor: '185,0.5,0.5', shape: 'delta', quick: '25,5,50,10,90,3', endsAt: true, aware: 'breast', realSand: false, hintTips: true, hintCrack: true, hintZen: 3, hintMotion: 3, mendNotes: 2 };
  Object.keys(MINE).forEach(function (k) {
    if (!(k in full)) out.push('1.27.0 has no ' + k);
    full[k] = MINE[k];
  });
  var at127 = launchOn(OLD_STORE, JSON.stringify(full)), first = launchOn(store, at127), again = launchOn(store, first), back = launchOn(OLD_STORE, again), last = launchOn(store, back);
  var o127 = JSON.parse(at127), o1 = JSON.parse(first), oBack = JSON.parse(back), o2 = JSON.parse(last);
  Object.keys(MINE).forEach(function (k) { if (o127[k] !== MINE[k]) out.push('1.27.0 itself does not keep ' + k); });
  if (first !== again) out.push('a second launch of this release changed the save');
  // this release: every key as 1.27.0 left it, but those three, and the version
  Object.keys(o127).forEach(function (k) {
    var want = k === 'v' ? 4 : k in CHANGED_FOR_GOOD ? CHANGED_FOR_GOOD[k] : o127[k];
    if (o1[k] !== want) out.push('up: ' + k + ' ' + show(o1[k]) + ' for ' + show(want));
  });
  if (o1.hintMatch !== false || o1.hintAwake !== false) out.push('up: the notes ' + show(o1.hintMatch) + ' and ' + show(o1.hintAwake));
  // back on 1.27.0: everything it can show as it was
  Object.keys(o127).forEach(function (k) {
    var want = k in CHANGED_FOR_GOOD ? CHANGED_FOR_GOOD[k] : o127[k];
    if (k !== 'spatialDrift' && oBack[k] !== want) out.push('back: ' + k + ' ' + show(oBack[k]) + ' for ' + show(want));
  });
  if (headphones(oBack) !== 'Around') out.push('back: Headphones shows ' + headphones(oBack));
  NOT_OF_1_27.forEach(function (k) { if (k in oBack) out.push('back: 1.27.0 saved ' + k); });
  // and up once more: the same, with no note due, for the background was Device
  Object.keys(o1).forEach(function (k) {
    var want = k === 'hintMatch' ? true : o1[k];
    if (o2[k] !== want) out.push('up again: ' + k + ' ' + show(o2[k]) + ' for ' + show(want));
  });
  // Daytime chosen again there is changed, and said, again
  var day = JSON.parse(back); day.background = 'hours';
  var d2 = JSON.parse(launchOn(store, JSON.stringify(day)));
  if (d2.background !== 'system' || d2.hintMatch !== false) out.push('Daytime chosen again on 1.27.0 came up as ' + show(d2.background) + ', the note ' + (d2.hintMatch ? 'not due' : 'due'));
  return out;
}
var bfp = backProblems(S);
check(bfp.length === 0, 'BACK AND FORTH: a save of 1.27.0 with everything changed, opened by this store, again, by 1.27.0\'s own store and by this one: everything is as it was at each (the screen left to go dark, the frame off with its finish, a 10-minute fade, Around, no bowl with its rings, a bowl at nought, Birds and the tab "time" among them) but Daytime, which is Match phone here and Device there, Soft, which is Sunlit, and Finest, which is Classic; ' +
  'the note is due at the first opening and not after the return', bfp.join('; '));
var bfAwake = backProblems(variant(function (o) { o.steps[2] = { v: 4, run: function (values, saved, reg) { S.STEPS[2].run(values, saved, reg); values.keepAwake = true; } }; }));
var bfTakes = backProblems(variant(function (o) { o.records[recAt(o, 'sandLight')].valid = function (v) { return v === 'soft'; }; o.records[recAt(o, 'grain')].valid = function (v) { return v === 1 || v === 2; }; }));
var bfDrop = backProblems(variant(function (o) { o.records.splice(recAt(o, 'spatialDrift'), 1); }));
check(bfAwake.some(function (p) { return p === 'back: keepAwake true for false'; }) && bfDrop.some(function (p) { return p === 'back: Headphones shows Drift'; }) &&
      bfTakes.length === 4 && bfTakes.every(function (p) { return /^(up|back): (sandLight "soft"|grain 2) for /.test(p); }),
  '... and a store that writes keepAwake true, one that drops spatialDrift (Around would come back as Drift), and one that takes Soft and Finest, are found out (control)', bfAwake.concat(bfDrop, bfTakes).slice(0, 6).join('; '));

// OFF WITH AN OLD AROUND: Surround's switch is `spatial` alone, and on means the moving water but for whoever has
// Around on. The four pairs a save of 1.27.0 can hold: opened, opened again, switched off and on (the switch writes
// spatial and nothing else), back on 1.27.0, and up again.
function aroundProblems(store) {
  var out = [];
  [[false, false, 'Off, with an Around once tried', true, 'Off'], [false, true, 'Off', true, 'Off'], [true, false, 'Around', false, 'Around'], [true, true, 'Drift', true, 'Drift']].forEach(function (c) {
    var o = JSON.parse(launchOn(OLD_STORE, null)), up, back, flip, k;
    o.spatial = c[0]; o.spatialDrift = c[1];
    up = launchOn(store, JSON.stringify(o));
    [['opened', up], ['opened again', launchOn(store, up)], ['up again after 1.27.0', launchOn(store, launchOn(OLD_STORE, up))]].forEach(function (s) {
      var v = JSON.parse(s[1]);
      if (v.spatial !== c[0] || v.spatialDrift !== c[3]) out.push(c[2] + ', ' + s[0] + ': spatial ' + v.spatial + ', spatialDrift ' + v.spatialDrift);
    });
    back = JSON.parse(launchOn(OLD_STORE, up));
    if (headphones(back) !== c[4]) out.push(c[2] + ', back on 1.27.0: ' + headphones(back));
    flip = JSON.parse(up);
    for (k = 0; k < 2; k++) { flip.spatial = !flip.spatial; flip = JSON.parse(launchOn(store, JSON.stringify(flip))); }
    if (flip.spatial !== c[0] || flip.spatialDrift !== c[3]) out.push(c[2] + ', switched twice: spatial ' + flip.spatial + ', spatialDrift ' + flip.spatialDrift);
  });
  return out;
}
var oaa = aroundProblems(S);
check(oaa.length === 0, 'OFF WITH AN OLD AROUND: whoever has Around on keeps the still water, through off and on, a relaunch and a visit to 1.27.0; whoever has Off, though Around was tried once, gets the moving water when it is switched on; Drift is Drift; 1.27.0 shows the step it had', oaa.join('; '));
var oaNo = aroundProblems(variant(function (o) { o.steps[2] = { v: 4, run: function (values) { if (values.background === 'hours') { values.background = 'system'; values.hintMatch = false; } } }; }));
check(oaNo.length >= 3 && oaNo.every(function (p) { return /^Off, with an Around once tried/.test(p); }), '... and a store without the step\'s second line leaves that Off still: found out, on that pair alone (control)', oaNo.join('; '));

/* ---- 5. save, a blocked storage, bindSwitch, loading ------------------------------------ */
var st1 = Storage('{"v":2,"realSand":false,"theme":"lapis"}', 'ok'), v1 = S.load(st1.reach, '', REG);
v1.volume = 0.25; S.save();
var v2 = S.load(st1.reach, '', REG);
check(v2.volume === 0.25 && v2.theme === 'lapis' && v2 !== v1 && st1.ops.join() === 'get ' + KEY + ',set ' + KEY + ',get ' + KEY,
  'save() with no values saves those of the last load; a load reads storage once and writes nothing');
var blocked = Storage('{"v":2,"theme":"lapis"}', 'blocked'), vb = null, threw = '';
try { vb = S.load(blocked.reach, '?t=45', REG); S.save(vb); } catch (e) { threw = e.message; }
check(!threw && vb && vb.theme === 'sahara' && vb.durationMs === 45000 && blocked.reached === 2,
  'a storage that cannot be reached at all (blocked: localStorage itself throws) runs with the defaults, and "?t=" still counts', threw);
// one failed read at the launch (getItem throws once, setItem works): the save that is there is
// not written over with the defaults; one that is missing or is not JSON is written as usual
var SAVED_TEXT = '{"v":2,"theme":"lapis","durationMs":1500000,"restMs":300000,"rounds":4,"realSand":false,"grain":2,"tuneTab":"time"}';
/** What a store does over one failed read: [] when it keeps the save and writes the rest. */
function unreadProblems(store) {
  var out = [], st, v, again;
  st = Storage(SAVED_TEXT, 'getonce'); v = store.load(st.reach, '', REG); store.save(v);
  if (st.data[KEY] !== SAVED_TEXT) out.push('a save after one failed read became ' + st.data[KEY]);
  v.volume = 0.2; store.save(); store.save(v);
  if (st.data[KEY] !== SAVED_TEXT) out.push('... and after two more saves of that launch ' + st.data[KEY]);
  again = store.load(st.reach, '', REG);
  if (again.theme !== 'lapis' || again.durationMs !== 1500000 || again.rounds !== 4 || again.grain !== 0 || again.tuneTab !== 'time') out.push('the next launch read ' + JSON.stringify(again).slice(0, 120));
  st = Storage(SAVED_TEXT, 'noget'); v = store.load(st.reach, '', REG); store.save(v);
  if (st.data[KEY] !== SAVED_TEXT || st.ops.join() !== 'get ' + KEY + ',get ' + KEY) out.push('a storage whose reads all throw: ' + st.ops.join() + ' and ' + st.data[KEY]);
  [[null, 'nothing saved'], ['{"v":2,', 'a save that is not JSON'], ['[1]', 'a save that is no object']].forEach(function (c) {
    st = Storage(c[0], 'getonce'); v = store.load(st.reach, '', REG); store.save(v);
    if (!st.wrote || JSON.parse(st.data[KEY]).theme !== 'sahara') out.push(c[1] + ', after one failed read, was not written: ' + st.data[KEY]);
  });
  st = Storage(SAVED_TEXT, 'ok'); v = store.load(st.reach, '', REG); v.volume = 0.2; store.save(v);
  if (st.ops.join() !== 'get ' + KEY + ',set ' + KEY || JSON.parse(st.data[KEY]).volume !== 0.2) out.push('a launch that read as usual: ' + st.ops.join());
  return out;
}
var up = unreadProblems(S);
check(up.length === 0, 'one failed read at the launch (getItem throws once, setItem works): the save that is there is kept, through every save of that launch, and read by the next; ' +
  'a storage whose reads all throw is not written; a save that is missing, not JSON or no object is written as usual; a launch that read writes as before', up.join('; '));
// bindSwitch: set, save, then the callback, inside the event
var st2 = Storage('{"v":2,"realSand":false}', 'ok'), v3 = S.load(st2.reach, '', REG), heard = [], order = [];
var el = { addEventListener: function (type, fn) { heard.push([type, fn]); } };
S.bindSwitch(el, 'chime', function (on) { order.push('after ' + on + ' saved ' + JSON.parse(st2.data[KEY]).chime + ' value ' + v3.chime); });
heard[0][1]({ target: { checked: false } });
order.push('returned');
heard[0][1]({ target: { checked: true } });
var notSwitch = [];
['volume', 'nothing'].forEach(function (k) { try { S.bindSwitch(el, k); } catch (e) { notSwitch.push(k); } });
check(heard.length === 1 && heard[0][0] === 'change' && order.join(' | ') === 'after false saved false value false | returned | after true saved true value true' && notSwitch.join() === 'volume,nothing',
  'bindSwitch: on change the value is set, saved, and then the callback is called, in that order and before the event returns; a key that is no switch throws', order.join(' | '));
// ... and it shows the loaded value from the moment it is bound, whatever the page's markup says
/** Whether a store's bindSwitch sets the switch from the loaded value: one the markup has on for a value saved off, and the other way round. */
function showsLoaded(store) {
  var st = Storage('{"v":3,"realSand":false,"chime":true}', 'ok');
  store.load(st.reach, '', REG);
  var off = { checked: true, addEventListener: function () {} }, on = { checked: false, addEventListener: function () {} };
  store.bindSwitch(off, 'realSand'); store.bindSwitch(on, 'chime');
  return off.checked === false && on.checked === true;
}
/** The store a source of app/settings.js defines, in a context of its own. */
function storeOf(source) {
  var b = {};
  b.window = b;
  vm.createContext(b);
  vm.runInContext(source, b, { filename: STORE_FILE });
  return b.HourglassSettings;
}
var STORE_SRC = paths.piece(STORE_FILE), unloaded = '';
try { S.make(S.RECORDS, S.STEPS, S.repair).bindSwitch({ addEventListener: function () {} }, 'chime'); } catch (e) { unloaded = e.message; }
check(showsLoaded(S) && showsLoaded(storeOf(STORE_SRC)) && /bound before the settings are loaded/.test(unloaded),
  'bindSwitch sets the switch to the loaded value as it binds (a switch the page has on comes up off for a value saved off), so a switch needs no line of its own at the boot; bound before a load, it throws', unloaded);
var deaf = STORE_SRC.replace('      el.checked = !!current[key];\n', '');
check(deaf !== STORE_SRC && !showsLoaded(storeOf(deaf)), '... and a copy of ' + STORE_FILE + ' whose bindSwitch only listens leaves the switch as the page has it (control)');
// (the control of one failed read at the launch, above: a store that writes without reading again)
var oldSave = STORE_SRC.replace(/    function save\(values\) \{[\s\S]*?\n    \}\n/, "    function save(values) {\n      try { storage().setItem(KEY, JSON.stringify(values || current)); } catch (e) {}\n    }\n");
var upOld = oldSave !== STORE_SRC ? unreadProblems(storeOf(oldSave)) : ['(the copy is the file itself)'];
check(oldSave !== STORE_SRC && upOld.length >= 3 && /a save after one failed read became/.test(upOld[0]),
  '... and a copy of ' + STORE_FILE + ' whose save() writes without reading again (as up to 1.15.0) writes the defaults over the save (control)', upOld.join('; ').slice(0, 300));
// onsave: whoever keeps a copy of the settings is told of each save that was written, and of no other
/** What a store's onsave does wrong: [] when it is told of every written save, with its text, and of none that wrote nothing. */
function onsaveProblems(store) {
  var out = [], told = [], st, v;
  if (store.onsave !== null) out.push('onsave is ' + typeof store.onsave + ' before anyone sets it');
  store.onsave = function (text) { told.push(text); };
  st = Storage(SAVED_TEXT, 'ok'); v = store.load(st.reach, '', REG); v.volume = 0.2; store.save(v);
  if (told.length !== 1) out.push('a written save was told ' + told.length + ' times');
  else if (told[0] !== st.data[KEY]) out.push('a written save was told with ' + String(told[0]).slice(0, 60) + ', not the text written');
  told.length = 0; st = Storage(SAVED_TEXT, 'noset'); v = store.load(st.reach, '', REG); store.save(v);
  if (told.length) out.push('a save the storage refused was told');
  told.length = 0; st = Storage(SAVED_TEXT, 'getonce'); v = store.load(st.reach, '', REG); store.save(v);
  if (told.length) out.push('a save left alone after one failed read was told');
  told.length = 0; st = Storage(SAVED_TEXT, 'blocked'); v = store.load(st.reach, '', REG); store.save(v);
  if (told.length) out.push('a save to a storage that cannot be reached was told');
  store.onsave = function () { throw new Error('a listener that throws'); };
  st = Storage(null, 'ok'); v = store.load(st.reach, '', REG);
  try { store.save(v); if (!st.wrote) out.push('a listener that throws stopped the save'); } catch (e) { out.push('a listener that throws threw out of save()'); }
  store.onsave = null;
  return out;
}
var told1 = onsaveProblems(storeOf(STORE_SRC));
check(told1.length === 0, 'onsave: null until it is set; then called once after a save that was written, with the JSON text written; not for a save the storage refused, ' +
  'one left alone after a failed read, or a storage that cannot be reached; a listener that throws stops no save', told1.join('; '));
var loud = STORE_SRC.replace('      } catch (e) { return; }\n', '      } catch (e) { json = JSON.stringify(values || current); }\n');
var told2 = loud !== STORE_SRC ? onsaveProblems(storeOf(loud)) : [];
check(told2.length >= 2 && /refused was told/.test(told2.join()), '... and a copy of ' + STORE_FILE + ' that tells of a save whether it was written or not is found out (control)', told2.join('; '));
// save() answers whether it wrote: app.js shows the first launch's tips only where the setting that remembers them was written
var WROTE = [
  ['ok', SAVED_TEXT, true, 'a storage that takes the save'], ['ok', null, true, 'nothing saved, and a storage that takes the save'],
  ['getonce', null, true, 'nothing saved, after one failed read'],
  ['noset', SAVED_TEXT, false, 'a storage that refuses the save'], ['noset', null, false, 'nothing saved, and a storage that refuses the save'],
  ['noget', null, false, 'a storage whose reads all throw'], ['blocked', null, false, 'a storage that cannot be reached'],
  ['getonce', SAVED_TEXT, false, 'a save left alone after one failed read']
];
/** What a store's save() answers wrongly: [] when it answers true for each save that was written, and for no other. */
function wroteProblems(store) {
  var out = [];
  WROTE.forEach(function (c) {
    var st = Storage(c[1], c[0]), v = store.load(st.reach, '', REG), said = store.save(v);
    if (!!st.wrote !== c[2]) out.push(c[3] + ': the save was ' + (st.wrote ? '' : 'not ') + 'written, which is not the case meant');
    else if ((said === true) !== c[2]) out.push(c[3] + ': save() answered ' + said + ' for a save that was ' + (c[2] ? '' : 'not ') + 'written');
  });
  return out;
}
var wrote1 = wroteProblems(storeOf(STORE_SRC));
check(wrote1.length === 0, 'save() answers true when the save was written, and not when it was not: written to a storage that takes it (with a save there, with none, and with none after one failed read); ' +
  'not written where the storage refuses it, cannot be read or cannot be reached, nor where a save is left alone after one failed read (' + WROTE.length + ' cases)', wrote1.join('; '));
var mute = STORE_SRC.replace('      return true;\n    }\n', '    }\n');
var wrote2 = mute !== STORE_SRC ? wroteProblems(storeOf(mute)) : [];
var glib = STORE_SRC.replace('      } catch (e) { return; }\n', '      } catch (e) { return true; }\n').replace("      if (guard === 'kept') return;", "      if (guard === 'kept') return true;");
var wrote3 = glib !== STORE_SRC ? wroteProblems(storeOf(glib)) : [];
check(wrote2.length === 3 && wrote2.every(function (x) { return /answered undefined for a save that was written/.test(x); }) &&
      wrote3.length === 5 && wrote3.every(function (x) { return /answered true for a save that was not written/.test(x); }),
  '... and a copy of ' + STORE_FILE + ' whose save() answers nothing (as to 1.25.0) is wrong on the three that were written, and one that answers true whatever came of it on the five that were not (controls)',
  wrote2.concat(wrote3).join('; ').slice(0, 300));
// the file reads nothing when it loads: run where every global it could read is watched
var touched = [], box = {};
['localStorage', 'sessionStorage', 'location', 'document', 'navigator', 'HourglassPhysics'].forEach(function (g) {
  Object.defineProperty(box, g, { get: function () { touched.push(g); return undefined; }, enumerable: true });
});
box.window = box;
vm.createContext(box);
var src = STORE_SRC, loaded = '';
try { vm.runInContext(src, box, { filename: STORE_FILE }); } catch (e) { loaded = e.message; }
check(!loaded && touched.length === 0 && box.HourglassSettings && typeof box.HourglassSettings.load === 'function',
  STORE_FILE + ' reads nothing when it loads (no storage, no location, no document), and defines HourglassSettings', loaded || touched.join());
var early = src.replace("var KEY = 'hourglass.settings.v1';", "var KEY = 'hourglass.settings.v1', early = root.localStorage;");
try { vm.runInContext(early, box); } catch (e) {}
check(early !== src && touched.join() === 'localStorage', '... and a copy that reaches localStorage as it loads is seen to (control)', touched.join());

// the address once the preset is applied (app.js puts unpreset(location.search) in it): no "t=" the
// preset would read, and every other item of the query, in its order
function unpresetProblems(un) {
  var bad = [];
  QUERIES.concat(['?a=1&t=5&b=2', '?rec=3&t=5&t=6&debug=sand', '', '?']).forEach(function (q) {
    var left = un(q), want = q.replace(/^\?/, '').split('&').filter(function (x) { return x && !/^t=\d{1,5}$/.test(x); }).join('&');
    if (S.preset(left) || left !== (want ? '?' + want : '') ) bad.push(q + ' -> ' + JSON.stringify(left));
  });
  return bad;
}
var unBad = unpresetProblems(S.unpreset);
check(unBad.length === 0, 'unpreset: the query without the preset reads no duration and keeps every other item in its order (' + QUERIES.length + ' queries and four more)', unBad.join('; '));
var unOnce = unpresetProblems(function (q) { return q.replace(/([?&])t=\d{1,5}(&|$)/, function (m, a, b) { return b ? a : ''; }).replace(/^\?$/, ''); });
check(unOnce.length > 0, '... and one that takes out only the first "t=" leaves a preset in "?t=5&t=9" (control)', unOnce.join('; '));

console.log('settings-unit: ' + (count - failures) + '/' + count + ' passed');
if (failures) process.exitCode = 1;
