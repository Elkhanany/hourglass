#!/usr/bin/env node
/*
 * Stages the web release for the iOS app (docs/ios.md): exactly the files the web release ships,
 * and the version the app is built with. Run it before XcodeGen.
 *
 *  - <out>/web/ is emptied, and then holds the files of SHELL in sw.js, each in its folder ("./"
 *    is index.html), and the root LICENSE. Nothing else: not sw.js itself, nothing of lab/, docs/
 *    or tools/. A path that is missing stops it, with nothing emptied and a non-zero exit.
 *  - <out>/Version.xcconfig gives the project its three values: MARKETING_VERSION (VERSION in
 *    sw.js without "hourglass-v"), CURRENT_PROJECT_VERSION and HOURGLASS_BUNDLE_ID. The project's
 *    spec (ios/project.json) takes them from there and hardcodes none.
 *
 *   node tools/ios/stage.js [--build <n>] [--bundle-id <id>] [--out <dir>]
 *                                       --build: the build number, 1 if not given
 *                                       --bundle-id: the app's identifier, hourglass.unsigned.build
 *                                       if not given (a build that is not signed needs no other)
 *                                       --out: where to, ios/build of this checkout if not given
 *
 *   var stage = require('./tools/ios/stage.js');       (check-ios asks these)
 *   stage.list([root])       the paths that are staged, in SHELL's order, LICENSE last
 *   stage.version([root])    '1.26.0'
 *   stage.stage(options)     does it: { root, out, build, bundleId }, each with its default above
 */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm');
var ROOT = path.resolve(__dirname, '..', '..');
var BUILD = '1', BUNDLE_ID = 'hourglass.unsigned.build';

/** sw.js's SHELL and VERSION, read by running it with a stand-in for its scope. */
function worker(root) {
  var ctx = { self: { addEventListener: function () {}, location: { origin: 'http://x' } }, URL: URL };
  vm.runInNewContext(fs.readFileSync(path.join(root || ROOT, 'sw.js'), 'utf8'), ctx);
  if (!Array.isArray(ctx.SHELL) || !ctx.SHELL.length) throw new Error('sw.js has no SHELL');
  return { shell: ctx.SHELL, version: ctx.VERSION };
}

/** The paths that are staged, relative to the root: SHELL's, each once, and LICENSE. */
function list(root) {
  var out = [];
  worker(root).shell.concat(['./LICENSE']).forEach(function (u) {
    var f = path.posix.normalize(u === './' ? 'index.html' : u);
    if (path.posix.isAbsolute(f) || /^\.\.?(?:\/|$)|[\\?#]|\/$/.test(f)) throw new Error('SHELL has "' + u + '", which is not a file of the app');
    if (out.indexOf(f) < 0) out.push(f);
  });
  return out;
}

/** The release's version: VERSION in sw.js without "hourglass-v". */
function version(root) {
  var v = worker(root).version, m = /^hourglass-v(\d{1,4}\.\d{1,4}\.\d{1,4})$/.exec(v);
  if (!m) throw new Error('VERSION in sw.js is "' + v + '", not hourglass-vX.Y.Z');
  return m[1];
}

/** Stages the files and writes Version.xcconfig. Throws, before it changes anything, when something is wrong. */
function stage(o) {
  o = o || {};
  var root = o.root || ROOT, out = path.resolve(o.out || path.join(root, 'ios', 'build'));
  var build = o.build === undefined ? BUILD : String(o.build), id = o.bundleId === undefined ? BUNDLE_ID : String(o.bundleId);
  // (the forms of CFBundleVersion, as the page takes it back, and of a bundle identifier: nothing else gets into the settings file)
  if (!/^\d{1,9}(?:\.\d{1,9}){0,2}$/.test(build)) throw new Error('"' + build + '" is not a build number');
  if (!/^[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+$/.test(id)) throw new Error('"' + id + '" is not a bundle identifier');
  var files = list(root), v = version(root), web = path.join(out, 'web'), bytes = 0;
  var missing = files.filter(function (f) { var p = path.join(root, f); return !fs.existsSync(p) || !fs.statSync(p).isFile(); });
  if (missing.length) throw new Error('not in the tree: ' + missing.join(', '));

  fs.rmSync(web, { recursive: true, force: true });
  files.forEach(function (f) {
    var data = fs.readFileSync(path.join(root, f)), to = path.join(web, f);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.writeFileSync(to, data);
    bytes += data.length;
  });
  fs.writeFileSync(path.join(out, 'Version.xcconfig'),
    '// Written by tools/ios/stage.js: do not edit.\n' +
    'MARKETING_VERSION = ' + v + '\nCURRENT_PROJECT_VERSION = ' + build + '\nHOURGLASS_BUNDLE_ID = ' + id + '\n');
  return { web: web, files: files, bytes: bytes, version: v, build: build, bundleId: id };
}

module.exports = { list: list, version: version, stage: stage };

if (require.main === module) {
  var NAMES = { '--build': 'build', '--bundle-id': 'bundleId', '--out': 'out' }, argv = process.argv.slice(2), opts = {};
  for (var i = 0; i < argv.length; i += 2) {
    if (!Object.prototype.hasOwnProperty.call(NAMES, argv[i]) || !argv[i + 1]) {
      console.error('stage: what is "' + argv[i] + '"? (--build <n>, --bundle-id <id>, --out <dir>, each with its value)');
      process.exit(2);
    }
    opts[NAMES[argv[i]]] = argv[i + 1];
  }
  try {
    var r = stage(opts);
    console.log('staged ' + r.files.length + ' files, ' + Math.round(r.bytes / 1024).toLocaleString('en-US') + ' KiB (' + r.bytes.toLocaleString('en-US') + ' bytes), into ' + r.web);
    console.log('version ' + r.version + ', build ' + r.build + ', bundle identifier ' + r.bundleId);
  } catch (e) {
    console.error('stage: ' + e.message);
    process.exit(1);
  }
}
