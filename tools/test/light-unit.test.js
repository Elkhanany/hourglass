#!/usr/bin/env node
/*
 * The light engine's core in Node (lab/light/engine/; light plan B.6, "light-unit"), in seconds:
 *   tables      every shape's bore and outer surface: closed ends, the outer surface at least the
 *               bore plus the wall, each pyramid node bounding its children and its rows
 *   gl.js       the one outer surface is gl.js's: shapeTable's own bytes (its code, read out of
 *               glass/gl.js and run here) for the eight other shapes, the classic rOut formula
 *               (its GLSL lines still in gl.js); the collar's width is renderer.js's shapeMarks'
 *   frame       the frame's lathe records carry today's frame geometry (makeGeometry, _drawFront)
 *   schemas     the scene and the light states: the defaults pass, are JSON-able and versioned;
 *               broken ones are refused with their reasons; the sun's and the moon's sand blocks are
 *               sand/sands.js SUNLIT, the home light its KEY_LIGHT
 *   sun path    home is today's key exactly; the path's ends; the window holds the glass's beam
 *               along the whole path
 *   pose.js     against a transcription of applyBody's kf and hold (app.js:1665-1690, its lines
 *               still in app.js); the lift and tableY under C1b (a), (b) and (c); the roll (C1c)
 *   no DOM      nothing in lab/light/engine/ names the page, the window, timers or clocks
 *   API         createLight on a stand-in device: the API's surface, labels on every GPU object,
 *               error scopes in pairs, encode records only, a failed set leaves the one in use
 *   hf          the precision alias, f32 and f16, and nothing else differs
 * Each check has its control: a copy that breaks the rule must fail it.
 *
 *   node tools/test/light-unit.test.js
 */
'use strict';
var fs = require('fs'), path = require('path'), vm = require('vm'), os = require('os');
var paths = require('./lib/paths.js');
var L = require('./lib/load-physics.js');
var P = L.P;
var ROOT = paths.ROOT, ENGINE = path.join(ROOT, 'lab', 'light', 'engine');
var Pr = require(path.join(ENGINE, 'profile.js'));
var Po = require(path.join(ENGINE, 'pose.js'));

var count = 0, failures = 0;
function check(ok, what, detail) {
  count++; if (!ok) failures++;
  console.log((ok ? 'ok    ' : 'FAIL  ') + what + (detail ? '  — ' + detail : ''));
}
function fmt(x) { return typeof x === 'number' ? +x.toPrecision(6) : x; }

/* ---- tables ---------------------------------------------------------------------------- */
function tableFaults(rec) {
  var out = [], N = rec.n, i, y, rin, rout, eps = 1e-3;
  if (rec.outer[N - 1] !== 0) out.push('the outer surface is open at its end (' + rec.outer[N - 1] + ')');
  // (the bore ends in a face at y = HB: about the neck's width for the shapes of f, a point for the teardrop; past it, nothing)
  if (!(rec.bore[N - 1] <= rec.RN + 0.05 * (rec.R - rec.RN))) out.push('the bore is open at its end (' + rec.bore[N - 1] + ')');
  for (i = 0; i < 4 * N; i++) {
    y = i / (4 * N - 1) * rec.boreY;
    rin = Pr.at(rec.bore, 0, rec.boreY, y); rout = Pr.at(rec.outer, 0, rec.outerY, y);
    // (the teardrop's outer surface is its bore stretched by the wall (gl.js rOut): across the shoulder it is thinner
    // than the wall, 0.72 of it at its thinnest; the other shapes' is the bore pushed out along its normal. Within two
    // walls of the closed end the outer surface need only enclose the bore)
    var need = y < rec.boreY - 2 * rec.wall ? rin + rec.wall * (rec.shape === 'classic' ? 0.7 : 0.999) : rin;
    if (rout < need - eps) { out.push('at y ' + fmt(y) + ' the outer surface (' + fmt(rout) + ') is inside the bore plus the wall (' + fmt(need) + ')'); break; }
  }
  return out.concat(pyramidFaults(rec.bore, rec.borePyr, 'bore'), pyramidFaults(rec.outer, rec.outerPyr, 'outer'));
}
function pyramidFaults(rows, pyr, name) {
  var out = [], Lf = pyr.leaves, j, s, a, b;
  for (j = 1; j < Lf; j++) {
    if (pyr.max[j] < pyr.max[2 * j] || pyr.max[j] < pyr.max[2 * j + 1]) { out.push(name + ' max node ' + j + ' below a child'); break; }
    if (pyr.min[j] > pyr.min[2 * j] || pyr.min[j] > pyr.min[2 * j + 1]) { out.push(name + ' min node ' + j + ' above a child'); break; }
  }
  for (s = 0; s < Lf; s++) {
    a = s < rows.length ? rows[s] : 0; b = s + 1 < rows.length ? rows[s + 1] : 0;
    if (pyr.max[Lf + s] < Math.max(a, b) || pyr.min[Lf + s] > Math.min(a, b)) { out.push(name + ' leaf ' + s + ' does not bound its rows'); break; }
  }
  return out;
}
var recs = {};
P.SHAPE_ORDER.forEach(function (id) { recs[id] = Pr.glassRecord(P.makeGeometry(1.08, id), P.profile); });
var bad = [];
P.SHAPE_ORDER.forEach(function (id) { tableFaults(recs[id]).forEach(function (f) { bad.push(id + ': ' + f); }); });
check(bad.length === 0, 'tables, all nine shapes: closed ends, the outer surface at least the bore plus the wall (the teardrop: 0.7 of it, as gl.js draws it), each pyramid node bounds its children and its rows', bad.slice(0, 3).join('; '));
(function () {
  var r = recs.classic, broken = Object.assign({}, r, { outer: Float32Array.from(r.outer) });
  broken.outer[300] = r.bore[Math.round(300 * r.outerY / r.boreY)] * 0.5;
  var p2 = Pr.pyramid(r.outer); p2.max[5] = 0;
  check(tableFaults(broken).length > 0 && pyramidFaults(r.outer, p2, 'outer').length > 0,
    'control: an outer surface dented into the bore, and a pyramid node below its children, are found');
})();
(function () {
  var g = P.makeGeometry(1.3, 'delta'), r = Pr.glassRecord(g, P.profile, { n: 257 });
  check(r.n === 257 && r.borePyr.leaves === 256 && tableFaults(r).length === 0, 'a table of 257 rows (another q) has 256 leaves and holds the same rules');
})();

/* ---- the one outer surface is gl.js's ---------------------------------------------------- */
var glSrc = fs.readFileSync(path.join(ROOT, 'glass', 'gl.js'), 'utf8');
function glShapeTable(src, profile) {
  var a = src.indexOf('  function shapeTable(g) {'), b = src.indexOf('\n  }\n', a) + 4;
  if (a < 0 || b < 4) throw new Error('shapeTable is no longer in glass/gl.js');
  var ctx = { profile: profile, TABLE_N: 1024, Math: Math, Float64Array: Float64Array, Uint8Array: Uint8Array };
  vm.createContext(ctx);
  vm.runInContext(src.slice(a, b) + '\nthis.shapeTable = shapeTable;', ctx);
  return ctx.shapeTable;
}
var shapeTable = glShapeTable(glSrc, P.profile), diffs = [];
P.SHAPE_ORDER.forEach(function (id) {
  var g = P.makeGeometry(1.08, id);
  if (!g.shape) return;
  var want = shapeTable(g), mine = Pr.tableBytes(Pr.boreRows(g, P.profile), Pr.outerRows(g, P.profile)), n = 0;
  for (var i = 0; i < want.data.length; i++) if (want.data[i] !== mine.data[i]) n++;
  if (n || want.k !== mine.k) diffs.push(id + ' ' + n + ' bytes');
});
check(diffs.length === 0, 'the eight other shapes: profile.js gives gl.js shapeTable\'s own bytes (its code run here), byte for byte', diffs.join(', '));
(function () {
  // control: profile.js with the waist's bead 1 % heavier differs from gl.js
  var src = fs.readFileSync(path.join(ENGINE, 'profile.js'), 'utf8').replace('var ue = Math.sqrt(0.0035), bead = 1.15 *', 'var ue = Math.sqrt(0.0035), bead = 1.1615 *');
  var ctx = { globalThis: {}, module: { exports: {} } }; ctx.globalThis = ctx;
  vm.createContext(ctx); vm.runInContext(src, ctx);
  var g = P.makeGeometry(1.08, 'bell'), mine = ctx.module.exports.tableBytes(ctx.module.exports.boreRows(g, P.profile), ctx.module.exports.outerRows(g, P.profile));
  var want = shapeTable(g), n = 0;
  for (var i = 0; i < want.data.length; i++) if (want.data[i] !== mine.data[i]) n++;
  check(n > 0, 'control: a profile.js with the bead 1 % heavier no longer gives gl.js\'s bytes (' + n + ' differ)');
})();
(function () {
  // the classic: gl.js's GLSL rOut, transcribed, against profile.js; and its lines still in gl.js
  var lines = ['float rOut(float y) {', 'float u = abs(y) / (uGeo.y + uWall);', 'if (u >= 1.0) return 0.0;',
    'return prof(u) + uWall * (1.0 + 1.15 * exp(-u * u / 0.0035)) * (1.0 - smoothstep(0.985, 1.0, u));'];
  var missing = lines.filter(function (l) { return glSrc.indexOf(l) < 0; });
  function glslSmooth(a, b, x) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
  function glslProf(u, g) {
    if (u >= 1) return 0;
    var c = g.equator;
    if (u <= c) return g.RN + (g.R - g.RN) * Math.sin(1.5707963 * Math.pow(u / c, 1.22));
    var w = (u - c) / (1 - c);
    return g.R * Math.sqrt(Math.max(0, 1 - Math.pow(w, 2.3)));
  }
  var worst = 0, at = 0;
  [1.08, 1.3, 1.08 * Math.SQRT2, 2.16].forEach(function (q) {
    var g = P.makeGeometry(q), r = Pr.glassRecord(g, P.profile);
    for (var i = 0; i < r.n; i++) {
      var y = i / (r.n - 1) * r.outerY, u = y / (g.HB + g.wall);
      var want = u >= 1 ? 0 : glslProf(u, g) + g.wall * (1 + 1.15 * Math.exp(-u * u / 0.0035)) * (1 - glslSmooth(0.985, 1, u));
      var e = Math.abs(want - r.outer[i]);
      if (e > worst) { worst = e; at = y; }
    }
  });
  check(missing.length === 0 && worst < 2e-5, 'the classic glass: profile.js is gl.js\'s rOut (its GLSL lines still in gl.js) at four q, to ' + worst.toExponential(1) + ' cells (f32 rows)',
    missing.length ? 'gl.js no longer has: ' + missing.join(' | ') : 'worst at y ' + fmt(at));
})();
(function () {
  var bad2 = [];
  P.SHAPE_ORDER.forEach(function (id) {
    var g = P.makeGeometry(1.08, id), want = g.shape ? P._.shapeMarks(g).colW : g.R * 0.62, mine = Pr.collarHalf(g, P.profile);
    if (Math.abs(want - mine) > 1e-9) bad2.push(id + ' ' + fmt(mine) + ' against ' + fmt(want));
  });
  check(bad2.length === 0, 'the collar\'s half-width is renderer.js\'s (shapeMarks colW; 0.62 R for the classic) for all nine', bad2.join(', '));
})();

/* ---- the frame's lathe records ------------------------------------------------------------ */
(function () {
  var g = P.makeGeometry(1.08), q = g.q, parts = recs.classic.parts, by = {};
  parts.forEach(function (p) { by[p.id] = p; });
  var cap = by.cap, post = by['post-right'], faults = [];
  function r(p, t) { return Pr.at(p.rows, p.y0, p.y1, t); }
  if (!cap || !post || !by['post-left'] || parts.length !== 3) faults.push('the parts are ' + parts.map(function (p) { return p.id; }).join(', '));
  else {
    if (Math.abs(r(cap, g.HB + 8.5 * q) - g.capHalf) > 1e-3) faults.push('the slab\'s half-width ' + fmt(r(cap, g.HB + 8.5 * q)) + ', not capHalf ' + fmt(g.capHalf));
    if (Math.abs(r(cap, g.HB) - 0.62 * g.R) > 1e-3) faults.push('the collar\'s ' + fmt(r(cap, g.HB)));
    if (Math.abs(cap.y1 - (g.HB + 14 * q)) > 1e-9 || cap.y0 !== g.HB - 3.5 * q) faults.push('the cap from ' + cap.y0 + ' to ' + cap.y1);
    if (Math.abs(cap.y1 + Po.tableY(g, true)) > 1e-9) faults.push('the slab\'s foot is not the table');
    if (Math.abs(r(post, g.HB - 40 * q) - 1.7 * q) > 1e-3 || Math.abs(r(post, g.HB - 9 * q) - 2.9 * q) > 1e-3 || Math.abs(r(post, 0) - 2.61 * q) > 2e-2) faults.push('the post\'s turnings');
    if (post.axis[0] !== g.postX || by['post-left'].axis[0] !== -g.postX || !cap.mirror || !post.mirror) faults.push('the parts\' axes or mirroring');
    if (Pr.frameParts(g, P.profile, { frame: 'none' }).length !== 0) faults.push('parts without the frame');
    var ring = Pr.frameParts(g, P.profile, { frame: 'ring', tableY: Po.tableY(g, 'ring') });
    if (ring.length !== 1 || !ring[0].room || ring[0].mirror || Math.abs(ring[0].base - Po.tableY(g, 'ring')) > 1e-9 ||
      Math.abs(ring[0].base + ring[0].y1 - (-(g.HB + g.wall) + Po.RING.sink * q)) > 1e-9) faults.push('the ring');
  }
  check(faults.length === 0, 'the frame\'s lathe records: the cap (collar colW, slab capHalf from HB + 3q to the table at HB + 14q), the two posts (1.7q, swells 2.9q, ring 2.6q), none without the frame, C7\'s ring on the table', faults.join('; '));
})();

/* ---- the rest needs the modules ------------------------------------------------------------ */
(async function () {
  try {
    var url = function (f) { return require('url').pathToFileURL(path.join(ENGINE, f)).href; };
    installGpuGlobals();
    var S = await import(url('scene.mjs'));
    var C = await import(url('wgsl/common.mjs'));
    var E = await import(url('light.mjs'));
    globalThis.__lightCommon = C;

    /* ---- schemas ---- */
    var sc = S.defaultScene(), sun = S.sunState(sc), moon = S.moonState(sc), cool = S.moonState(sc, 'cool'), soft = S.veiled(sun);
    var probs = [S.sceneProblems(sc)].concat([sun, moon, cool, soft].map(S.lightProblems));
    check(probs.every(function (p) { return p.length === 0; }) && sc.v === 1 && sun.v === 1 &&
      JSON.stringify(JSON.parse(JSON.stringify(sc))) === JSON.stringify(sc) && JSON.stringify(JSON.parse(JSON.stringify(moon))) === JSON.stringify(moon),
      'the default scene and the light states (sun, moon neutral and cool, Soft: the sun veiled) pass, are versioned and JSON-able', JSON.stringify(probs));
    var broken = [
      ['scene v 2', S.sceneProblems(Object.assign({}, sc, { v: 2 }))],
      ['camera.k 0', S.sceneProblems(Object.assign({}, sc, { camera: { k: 0 } }))],
      ['a wall in front', S.sceneProblems(Object.assign({}, sc, { room: Object.assign({}, sc.room, { wall: { z: 40, albedo: [0.5, 0.5, 0.5] } }) }))],
      ['frame "stand"', S.sceneProblems(Object.assign({}, sc, { frame: 'stand' }))],
      ['finish "oak"', S.sceneProblems(Object.assign({}, sc, { finish: 'oak' }))],
      ['a light with an edge', S.lightProblems(Object.assign({}, sun, { edge: [1, 1, 1] }))],
      ['a light below the horizon', S.lightProblems(Object.assign({}, sun, { dir: [0, -1, 0] }))],
      ['veil 2', S.lightProblems(Object.assign({}, sun, { veil: 2 }))],
      ['a tone with white below its knee', S.lightProblems(Object.assign({}, sun, { tone: Object.assign({}, sun.tone, { white: 0.5 }) }))],
      ['a sand block without K', S.lightProblems(Object.assign({}, sun, { sand: Object.assign({}, sun.sand, { K: undefined }) }))]
    ];
    var passed = broken.filter(function (b) { return b[1].length === 0; }).map(function (b) { return b[0]; });
    check(passed.length === 0, 'control: ten broken scenes and light states are each refused, with a reason', 'let through: ' + passed.join(', '));
    var keys = ['A', 'K', 'X', 'wrap', 'C', 'kw', 'kd', 'ks', 'wd', 'hlK', 'sat', 'crest'];
    function sameSand(a, b) { return keys.every(function (k) { return a[k] === b[k]; }) && a.tint.join() === b.tint.join(); }
    check(sameSand(S.SUNLIT.paper, P.SUNLIT.paper) && sameSand(S.SUNLIT.dark, P.SUNLIT.dark) && sameSand(sun.sand, P.SUNLIT.paper) && sameSand(moon.sand, P.SUNLIT.dark),
      'the sun\'s sand block is sands.js SUNLIT.paper, the moon\'s SUNLIT.dark');
    check(!sameSand(Object.assign({}, P.SUNLIT.paper, { K: 0.87 }), sun.sand), 'control: a SUNLIT.paper with K 0.87 is not the sun\'s');

    /* ---- the sun path and the window ---- */
    var path0 = S.sunPath(sc), home = path0.dir(path0.home), key = P.KEY_LIGHT;
    var dk = Math.hypot(home[0] - key[0], home[1] - key[1], home[2] - key[2]);
    check(dk < 1e-12 && Math.abs(path0.at(-1).elev - 8) < 1e-12 && Math.abs(path0.at(1).elev - 8) < 1e-12 && Math.abs(path0.at(0).elev - 50) < 1e-12 &&
      Math.abs(path0.at(1).azim - path0.at(-1).azim - 2 * sc.sunPath.sweep) < 1e-9,
      'the sun path: home is today\'s KEY_LIGHT (to ' + dk.toExponential(1) + '), 8 degrees at dawn and dusk, 50 at noon, a sweep of ' + 2 * sc.sunPath.sweep + ' degrees about the window\'s normal');
    function beamHeld(win, scene) {
      var p = S.sunPath(scene), miss = 0, worst = 0;
      for (var i = 0; i <= 40; i++) {
        var Ld = p.dir(-1 + 2 * i / 40), ln = Ld[0] * win.normal[0] + Ld[1] * win.normal[1] + Ld[2] * win.normal[2];
        [-120, 0, 120].forEach(function (x) { [-230, 0, 230].forEach(function (y) { [-120, 0, 120].forEach(function (z) {
          var t = ((win.centre[0] - x) * win.normal[0] + (win.centre[1] - y) * win.normal[1] + (win.centre[2] - z) * win.normal[2]) / ln;
          var h = [x + t * Ld[0] - win.centre[0], y + t * Ld[1] - win.centre[1], z + t * Ld[2] - win.centre[2]];
          var a = Math.abs(h[0] * win.eu[0] + h[2] * win.eu[2]) - (win.half[0] - win.frame), b = Math.abs(h[1]) - (win.half[1] - win.frame);
          if (a > 0 || b > 0) miss++;
          worst = Math.max(worst, a, b);
        }); }); });
      }
      return { miss: miss, worst: worst };
    }
    var w0 = S.designWindow(sc), held = beamHeld(w0, sc);
    check(held.miss === 0, 'the window holds the glass\'s beam (its box from the table up) for every sun on the path, inside its frame', held.miss + ' rays miss, by up to ' + fmt(held.worst));
    var small = JSON.parse(JSON.stringify(w0)); small.half[1] *= 0.6;
    check(beamHeld(small, sc).miss > 0, 'control: a window 40 % lower loses part of the beam');

    /* ---- pose.js against applyBody ---- */
    var app = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
    var applyLines = ['var dg = Math.sqrt(lw * lw + lh * lh);', 'return Math.min(1, window.innerWidth * 0.97 / dg, window.innerHeight * 0.97 / dg);',
      'var lw = R0.width * zkNow, lh = R0.height * zkNow, kf = 1;', 'var c = Math.abs(Math.cos(th)), s = Math.abs(Math.sin(th));',
      'var bw = c * lw + s * lh, bh = s * lw + c * lh;', 'kf = Math.min(1, window.innerWidth * 0.97 / bw, window.innerHeight * 0.97 / bh);',
      'if (w > 3) kfHold = kfMinimum(lw, lh);', 'kfHold += (1 - kfHold) * (1 - Math.exp(-dtMs / 250));', 'if (kfHold > 0.9999) kfHold = 1;',
      'kfNow = kf < kfHold ? kf : kfHold;'];
    var gone = applyLines.filter(function (l) { return app.indexOf(l) < 0; });
    check(gone.length === 0, 'app.js applyBody still has the arithmetic transcribed here', gone.join(' | '));
    /** applyBody's kf and hold, transcribed (app.js:1660-1684), the window's size given. */
    function applyBody(st, vw, vh, theta, omega, lw, lh, dtMs) {
      var th = theta, w = omega < 0 ? -omega : omega, kf = 1;
      if (th) {
        var c = Math.abs(Math.cos(th)), s = Math.abs(Math.sin(th));
        var bw = c * lw + s * lh, bh = s * lw + c * lh;
        kf = Math.min(1, vw * 0.97 / bw, vh * 0.97 / bh);
      }
      if (w > 3) { var dg = Math.sqrt(lw * lw + lh * lh); st.kfHold = Math.min(1, vw * 0.97 / dg, vh * 0.97 / dg); }
      else if (st.kfHold < 1) {
        st.kfHold += (1 - st.kfHold) * (1 - Math.exp(-dtMs / 250));
        if (st.kfHold > 0.9999) st.kfHold = 1;
      }
      return kf < st.kfHold ? kf : st.kfHold;
    }
    function compare(PoseApi) {
      var worst = 0, n = 0, screens = [[393, 852], [1280, 800], [852, 393], [768, 1024]];
      screens.forEach(function (sz) {
        var g = P.makeGeometry(sz[0] < 700 ? 1.08 : 1.3), sc0 = 1.49, lw = g.AW * sc0, lh = g.AH * sc0;
        var a = { kfHold: 1 }, b = 1;
        // a flick (spin), a Flip, a slow turn: theta and omega over 4 s, frames of 16.7 ms
        for (var f = 0; f < 240; f++) {
          var t = f / 60, theta = Math.PI * Math.min(1, t / 2.6) * (f > 200 ? 0 : 1) + (f < 60 ? 0.7 * Math.sin(t * 9) : 0), omega = f < 50 ? 8 : (f < 120 ? 2 : 0);
          var want = applyBody(a, sz[0], sz[1], theta, omega, lw, lh, 16.7);
          var got = PoseApi.fit({ mode: 'a', lift: false, theta: theta, omega: omega, lw: lw, lh: lh, vw: sz[0], vh: sz[1], kfHold: b, dtMs: 16.7 });
          b = got.kfHold;
          worst = Math.max(worst, Math.abs(got.kf - want), Math.abs(got.kfHold - a.kfHold)); n++;
        }
      });
      return { worst: worst, n: n };
    }
    var cmp = compare(Po);
    check(cmp.worst === 0, 'pose.js fit with no lift is applyBody\'s kf and hold exactly, ' + cmp.n + ' frames of a flick, a Flip and a turn on four screens', 'worst ' + cmp.worst);
    (function () {
      var src = fs.readFileSync(path.join(ENGINE, 'pose.js'), 'utf8').replace('kf = Math.min(1, vw * 0.97 / bw, vh * 0.97 / bh);', 'kf = Math.min(1, vw * 0.98 / bw, vh * 0.97 / bh);');
      var ctx = { module: { exports: {} } }; ctx.globalThis = ctx;
      vm.createContext(ctx); vm.runInContext(src, ctx);
      check(compare(ctx.module.exports).worst > 0, 'control: a pose.js fitting to 98 % of the width is not applyBody');
    })();

    /* ---- the lift, tableY and the camera under C1b (a), (b), (c) ---- */
    (function () {
      var faults = [], g = P.makeGeometry(1.08), q = g.q, scale = 1.49, W = 393, H = 852;
      var base = { geo: g, frame: true, base: 0, omega: 0, body: { px: 0, py: 0 }, zkNow: 1, scale: scale, home: { cx: W / 2, cy: H / 2 },
        box: { w: g.AW * scale, h: g.AH * scale }, view: { w: W, h: H }, kfHold: 1, dtMs: 16 };
      var ty = Po.tableY(g, true);
      if (Math.abs(ty + (g.HB + 14 * q)) > 1e-12 || Math.abs(Po.tableY(g, false) + (g.HB + g.wall) * 1.04) > 1e-9 || Math.abs(Po.tableY(g, 'ring') + (g.HB + g.wall + 5 * q)) > 1e-9)
        faults.push('tableY ' + [Po.tableY(g, true), Po.tableY(g, false), Po.tableY(g, 'ring')].map(fmt).join(', '));
      var e = Po.extents(g, true);
      for (var i = 0; i <= 72; i++) {
        var th = i / 72 * Math.PI;
        ['a', 'b', 'c'].forEach(function (mode) {
          var p = Po.poseFor(Object.assign({}, base, { mode: mode, angle: th }));
          var kG = p.glass.k, low = p.glass.y - kG * (e.h * Math.abs(Math.cos(th)) + e.w * Math.abs(Math.sin(th)));
          if (low < ty - 1e-9) faults.push(mode + ' at ' + fmt(th) + ': the turned glass goes ' + fmt(ty - low) + ' cells into the table');
          var today = Po.fit({ mode: 'a', lift: false, theta: th, omega: 0, lw: base.box.w, lh: base.box.h, vw: W, vh: H, kfHold: 1, dtMs: 16 }).kf;
          var onScreen = p.camera.s * p.glass.k;
          if (mode === 'a') {
            if (Math.abs(p.glass.k - 1) > 0 || p.kf > today + 1e-12) faults.push('a: k ' + p.glass.k + ', kf ' + fmt(p.kf) + ' above today\'s ' + fmt(today));
            var bh = Math.abs(Math.sin(th)) * base.box.w + Math.abs(Math.cos(th)) * base.box.h;
            if (th && p.kf * bh / 2 + p.liftPx > 0.97 * H / 2 + 1e-6) faults.push('a at ' + fmt(th) + ': the lifted box leaves the screen');
            if (Math.abs(onScreen - scale * p.kf) > 1e-9) faults.push('a: the glass is not today\'s size on screen');
          } else if (mode === 'b') {
            if (Math.abs(p.camera.s - scale) > 1e-12 || Math.abs(p.glass.k - p.kf) > 1e-12) faults.push('b: the room moved or the glass did not shrink');
          } else if (p.kf !== 1 || p.glass.k !== 1 || p.camera.s !== scale) faults.push('c: something shrank');
          if (Math.abs(p.camera.cy - (H / 2 - p.liftPx)) > 1e-9 || Math.abs(p.glass.y - p.lift) > 1e-12) faults.push(mode + ': the lift is not where the glass is');
        });
      }
      // with the lift switched off the turned glass (a) goes into the table: the check above can fail
      var thW = Math.atan2(e.w, e.h), off = Po.poseFor(Object.assign({}, base, { mode: 'a', angle: thW, lift: false }));
      var lowOff = off.glass.y - (e.h * Math.cos(thW) + e.w * Math.sin(thW));
      var ctl = lowOff >= ty;
      // the roll (C1c): the glass's angle in the room is angle + base - roll; on screen it stays at angle + base
      var rolled = Po.poseFor(Object.assign({}, base, { mode: 'a', angle: 0.3, base: Math.PI, roll: Math.PI }));
      var pt = [37, 120, 0], scr = Po.toScreen(rolled, Po.glassToRoom(rolled, pt), 0.15);
      var css = function (p, ang) { var c = Math.cos(ang), s = Math.sin(ang), x = p[0], y = -p[1]; return [x * c - y * s, x * s + y * c]; };
      var want = css(pt, 0.3 + Math.PI), s0 = rolled.camera.s;
      var dr = Math.hypot(scr[0] - (rolled.camera.cx + s0 * want[0]), scr[1] - (rolled.camera.cy + s0 * want[1]));
      if (Math.abs(rolled.glass.theta - 0.3) > 1e-12 || dr > 1e-9) faults.push('roll: theta ' + rolled.glass.theta + ', ' + fmt(dr) + ' px off');
      check(faults.length === 0 && !ctl, 'pose.js: tableY with the frame, hovering (C7) and in the ring; under C1b (a), (b), (c) the turned glass never goes into the table; (a) keeps today\'s size, fits the lifted box; (b) shrinks the glass in a still room; (c) shrinks nothing; the roll keeps the glass at angle + base on screen (control: no lift goes ' + fmt(ty - lowOff) + ' cells into the table)', faults.slice(0, 3).join('; '));
    })();

    /* ---- no DOM in the engine ---- */
    var FORBID = /\b(document|window|navigator|fetch|requestAnimationFrame|cancelAnimationFrame|devicePixelRatio|setTimeout|setInterval|clearTimeout|clearInterval|performance|Date|localStorage|sessionStorage|XMLHttpRequest|importScripts|addEventListener)\b/;
    function domFaults(dir) {
      var out = [];
      (function walk(d) {
        fs.readdirSync(d).forEach(function (f) {
          var p = path.join(d, f);
          if (fs.statSync(p).isDirectory()) return walk(p);
          if (!/\.(m?js|wgsl)$/.test(f)) return;
          fs.readFileSync(p, 'utf8').split('\n').forEach(function (line, i) {
            // the code of the line: no comments, no strings (a room has a window: scene.window, window: { } are its own)
            var code = line.replace(/\/\/.*$/, '').replace(/^\s*\*.*$/, '').replace(/\/\*.*?\*\//g, '')
              .replace(/'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"/g, "''");
            var re = new RegExp(FORBID.source, 'g'), m;
            while ((m = re.exec(code))) {
              var pre = code.slice(0, m.index), post = code.slice(m.index + m[0].length);
              if (/\.\s*$/.test(pre) || /^\s*:/.test(post)) continue;
              out.push(path.relative(ROOT, p) + ':' + (i + 1) + ' ' + m[0]);
            }
          });
        });
      })(dir);
      return out;
    }
    var dom = domFaults(ENGINE);
    check(dom.length === 0, 'no DOM in lab/light/engine/: no document, window, navigator, fetch, frames, DPR, timers or clocks (' + fs.readdirSync(ENGINE).length + ' entries walked)', dom.slice(0, 4).join(', '));
    (function () {
      var tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'light-lint-'));
      fs.writeFileSync(path.join(tmp, 'bad.mjs'), 'export const w = () => document.body.clientWidth;\n');
      fs.writeFileSync(path.join(tmp, 'bad2.js'), 'var t = performance.now();\nvar o = { window: 1 }, v = o.window;\nvar d = window.innerWidth;\n');
      var df = domFaults(tmp);
      check(df.length === 3, 'control: a module that reads document, one that reads performance and window, are found (a scene\'s own window is not)', df.join(', '));
      fs.rmSync(tmp, { recursive: true, force: true });
    })();

    /* ---- the precision alias ---- */
    var a32 = E.wgslFor('composite', false), a16 = E.wgslFor('composite', true);
    function aliasOk(s32, s16) {
      return s32.indexOf('alias hf = f32;\n') === 0 && s16.indexOf('enable f16;\nalias hf = f16;\n') === 0 &&
        s32.slice('alias hf = f32;\n'.length) === s16.slice('enable f16;\nalias hf = f16;\n'.length) && /vec3<hf>/.test(s32);
    }
    check(aliasOk(a32, a16), 'hf: the composite\'s colours are written in hf, f32 by default and f16 with shader-f16; nothing else differs');
    check(!aliasOk(a32.replace('alias hf = f32;\n', ''), a16), 'control: a composite without the alias fails');

    /* ---- the lathes as the WGSL reads them ---- */
    (function () {
      var g = recs.florence, pk = E.packLathes(g), faults = [];
      var items = [g.bore, g.outer].concat(g.parts.map(function (p) { return p.rows; }));
      items.forEach(function (rows, i) {
        var r = pk.recs.subarray(16 * i, 16 * i + 16), off = r[6], n = r[4], lv = r[5];
        for (var j = 0; j < n; j++) if (pk.data[off + j] !== Math.fround(rows[j])) { faults.push('record ' + i + ' row ' + j); break; }
        var mx = r[7], mn = r[8], pyr = i === 0 ? g.borePyr : i === 1 ? g.outerPyr : g.parts[i - 2].pyr;
        if (lv !== pyr.leaves || pk.data[mx + 1] !== pyr.max[1] || pk.data[mn + 1] !== pyr.min[1]) faults.push('record ' + i + ' pyramid');
      });
      check(faults.length === 0 && pk.nParts === 3, 'packLathes: every table and pyramid where its record says, bore, outer surface and the three parts', faults.join(', '));
    })();

    /* ---- the window's penumbra stretch ---- */
    (function () {
      var w = S.designWindow(sc), Ld = S.sunPath(sc).dir(0.3), st = E.penumbraStretch(Ld, w.normal, w.eu, w.ev);
      // by finite differences: turn the ray a little each way across it, see where it crosses the plane
      var n = w.normal, P0 = [0, 0, 0], t0 = (w.centre[0] * n[0] + w.centre[1] * n[1] + w.centre[2] * n[2]) / (Ld[0] * n[0] + Ld[1] * n[1] + Ld[2] * n[2]);
      function hit(d) { var t = (w.centre[0] * n[0] + w.centre[1] * n[1] + w.centre[2] * n[2]) / (d[0] * n[0] + d[1] * n[1] + d[2] * n[2]); return [P0[0] + t * d[0], P0[1] + t * d[1], P0[2] + t * d[2]]; }
      var nrm = function (v) { var l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
      var q1 = nrm([Ld[1] * 0 - Ld[2] * 1, Ld[2] * 0 - Ld[0] * 0, Ld[0] * 1 - Ld[1] * 0]);
      q1 = nrm([Ld[1] * 0 - Ld[2] * 1, Ld[2] * 0 - Ld[0] * 0, Ld[0] * 1 - Ld[1] * 0]);
      var crossv = function (a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; };
      q1 = nrm(crossv(Ld, [0, 1, 0])); var q2 = crossv(Ld, q1), dd = 1e-6, h0 = hit(Ld);
      var du = [q1, q2].map(function (q) { var h = hit(nrm([Ld[0] + dd * q[0], Ld[1] + dd * q[1], Ld[2] + dd * q[2]])); return [(h[0] - h0[0]) * w.eu[0] + (h[2] - h0[2]) * w.eu[2], h[1] - h0[1]]; });
      var ju = Math.hypot(du[0][0], du[1][0]) / dd / t0, jv = Math.hypot(du[0][1], du[1][1]) / dd / t0;
      check(Math.abs(ju - st[0]) < 1e-3 * ju && Math.abs(jv - st[1]) < 1e-3 * jv, 'the window\'s penumbra stretch along its width and height is the plane\'s own (finite differences: ' + fmt(ju) + ', ' + fmt(jv) + ')',
        'engine ' + st.map(fmt).join(', '));
    })();

    /* ---- the API on a stand-in device ---- */
    await apiChecks(E, S);
  } catch (e) {
    check(false, 'the suite ran to its end', e && e.stack || e);
  }
  console.log(failures ? 'light-unit: ' + failures + ' of ' + count + ' checks FAILED' : 'light-unit: all ' + count + ' checks passed');
  process.exit(failures ? 1 : 0);
})();

/* ---- a stand-in device -------------------------------------------------------------------- */
function installGpuGlobals() {
  globalThis.GPUShaderStage = { VERTEX: 1, FRAGMENT: 2, COMPUTE: 4 };
  globalThis.GPUBufferUsage = { MAP_READ: 1, MAP_WRITE: 2, COPY_SRC: 4, COPY_DST: 8, INDEX: 16, VERTEX: 32, UNIFORM: 64, STORAGE: 128, INDIRECT: 256, QUERY_RESOLVE: 512 };
  globalThis.GPUTextureUsage = { COPY_SRC: 1, COPY_DST: 2, TEXTURE_BINDING: 4, STORAGE_BINDING: 8, RENDER_ATTACHMENT: 16 };
}
/**
 * A device that makes plain objects and writes down what is asked of it: every object made (its
 * kind, label, and whether encode was running), the error scopes pushed and popped, the passes an
 * encoder recorded. o.fail: the next popped validation scope reports an error (a set that fails).
 */
function standInDevice(o) {
  o = o || {};
  var log = { made: [], pushed: 0, popped: 0, encoding: false, failNext: false, destroyed: 0 };
  function obj(kind, d) {
    var x = { kind: kind, label: d && d.label, destroy: function () { x.gone = true; log.destroyed++; } };
    log.made.push({ kind: kind, label: x.label, encoding: log.encoding });
    return x;
  }
  var dev = {
    log: log, features: new Set(o.features || []), limits: { maxTextureDimension2D: 8192 },
    queue: { writeBuffer: function (b, off, data) { if (b && b.label === 'light/frame uniforms') log.frame = new Float32Array(data.buffer ? data.buffer.slice(0) : data); },
      writeTexture: function () {}, submit: function () {} },
    createBuffer: function (d) { return obj('buffer', d); },
    createTexture: function (d) {
      var t = obj('texture', d);
      t.width = d.size[0]; t.height = d.size[1];
      t.createView = function (vd) { return obj('view', vd); };
      return t;
    },
    createSampler: function (d) { return obj('sampler', d); },
    createBindGroupLayout: function (d) { return obj('bind group layout', d); },
    createPipelineLayout: function (d) { return obj('pipeline layout', d); },
    createBindGroup: function (d) { return obj('bind group', d); },
    createShaderModule: function (d) { var m = obj('module', d); m.getCompilationInfo = function () { return Promise.resolve({ messages: [] }); }; return m; },
    createRenderPipelineAsync: function (d) { return Promise.resolve(obj('render pipeline', d)); },
    createComputePipelineAsync: function (d) { return Promise.resolve(obj('compute pipeline', d)); },
    pushErrorScope: function () { log.pushed++; },
    popErrorScope: function () {
      log.popped++;
      // (the scopes come off in the order validation, then the others: report on the first one popped after a failNext)
      if (log.failNext) { log.failNext = false; return Promise.resolve({ message: 'a stand-in validation error' }); }
      return Promise.resolve(null);
    }
  };
  return dev;
}
function standInEncoder(dev) {
  var rec = { passes: [], calls: 0 };
  function pass(kind, d) {
    var p = { kind: kind, label: d.label, draws: 0, scissors: 0, ended: false };
    rec.passes.push(p);
    return {
      setPipeline: function () { rec.calls++; }, setBindGroup: function () { rec.calls++; },
      setScissorRect: function () { p.scissors++; }, draw: function () { p.draws++; }, dispatchWorkgroups: function () { p.draws++; },
      end: function () { p.ended = true; }
    };
  }
  return {
    rec: rec,
    beginRenderPass: function (d) { return pass('render', d); },
    beginComputePass: function (d) { return pass('compute', d); }
  };
}

async function apiChecks(E, S) {
  var dev = standInDevice(), errors = [];
  var light = await E.createLight({ device: dev, format: 'bgra8unorm', features: [], onError: function (s) { errors.push(s); } });
  var api = ['setScene', 'setGlass', 'setLights', 'setQuality', 'setSize', 'setInputs', 'sandTarget', 'sandLight', 'encode', 'bench', 'stats', 'rebuild', 'destroy'];
  var missing = api.filter(function (k) { return typeof light[k] !== 'function'; });
  check(missing.length === 0 && E.LIGHT_BUILD && light.build === E.LIGHT_BUILD, 'the API of B.2: ' + api.join(', ') + '; the build stamp ' + E.LIGHT_BUILD, missing.join(', '));
  var sc = S.defaultScene(), g = P.makeGeometry(1.08);
  light.setScene(sc);
  var before = light.sandTarget();
  await light.setGlass(g, P.profile);
  await light.setSize({ w: 393, h: 852, dpr: 3, cellPx: 1.49 });
  light.setLights(S.sunState(sc), S.moonState(sc), 0);
  var st = light.sandTarget();
  // Real sand's canvas (realsand/app-sand.mjs layout): #c-sand's box at the device's pixels, the dpr lowered by 0.25 to 4.2 Mpx
  var rs = function (cssW, cssH, d) { d = Math.max(1, Math.min(d, 3)); while (cssW * d * cssH * d > 4.2e6 && d > 1) d -= 0.25; return { w: Math.round(cssW * d), h: Math.round(cssH * d), dpr: d }; };
  var want = rs(g.W * 1.49, g.H * 1.49, 3);
  check(before === null && st && st.format === 'bgra8unorm' && st.w === want.w && st.h === want.h && Math.abs(st.cellToTexel.scaleX - st.w / g.W) < 1e-12 &&
    st.cellToTexel.x0 === st.w / 2 && dev.log.made.some(function (m) { return m.label === 'light/sand layer'; }),
    'sandTarget: none before a glass; then the sand layer in Real sand\'s canvas format over the W x H cells, the size Real sand\'s canvas would have (' + want.w + ' x ' + want.h + ' at dpr ' + want.dpr + ')',
    st && JSON.stringify({ w: st.w, h: st.h, c: st.cellToTexel }));
  var unlabelled = dev.log.made.filter(function (m) { return !(typeof m.label === 'string' && /^light\//.test(m.label)); });
  check(unlabelled.length === 0, 'every GPU object the light made is labelled light/... (' + dev.log.made.length + ' made)', unlabelled.slice(0, 3).map(function (m) { return m.kind; }).join(', '));
  check([{ label: 'light/x' }, { label: undefined }].filter(function (m) { return !(typeof m.label === 'string' && /^light\//.test(m.label)); }).length === 1,
    'control: an object without a label is caught by that check');
  check(dev.log.pushed === dev.log.popped && dev.log.pushed > 0, 'error scopes: every one pushed is popped (' + dev.log.pushed + ')');
  // a frame
  var pose = globalThis.HourglassLight.pose.poseFor({ mode: 'a', geo: g, frame: true, angle: 0.4, base: 0, omega: 0, body: { px: 0, py: 0 }, zkNow: 1, scale: 1.49,
    home: { cx: 196, cy: 426 }, box: { w: g.AW * 1.49, h: g.AH * 1.49 }, view: { w: 393, h: 852 }, kfHold: 1, dtMs: 16 });
  var target = dev.createTexture({ label: 'light/test target', size: [1179, 2556] });
  var madeBefore = dev.log.made.length, enc = standInEncoder(dev);
  dev.log.encoding = true;
  light.encode(enc, target, pose, { now: 0, sandMoved: true, slices: 1 });
  dev.log.encoding = false;
  var madeIn = dev.log.made.slice(madeBefore).filter(function (m) { return m.kind !== 'view' || m.label !== 'light/target view'; });
  var kinds = enc.rec.passes.map(function (p) { return p.label; });
  var levels = Math.log2(512) + 1;
  var scOf = function (re) { return enc.rec.passes.filter(function (p) { return re.test(p.label); }).reduce(function (s, p) { return s + p.scissors; }, 0); };
  check(madeIn.length === 0 && enc.rec.passes.every(function (p) { return p.ended; }) && kinds[0] === 'light/sand occupancy' &&
    kinds.filter(function (k) { return /shadow raw A$/.test(k); }).length === 1 && kinds.filter(function (k) { return /shadow mip A/.test(k); }).length === levels - 1 &&
    kinds.indexOf('light/shadow soft A') > 0 && scOf(/bake A/) === E.BAKE_SLICES && scOf(/bake B/) === 1 && kinds[kinds.length - 1] === 'light/composite' &&
    light.stats().passes === kinds.length && light.stats().slicesPending === E.BAKE_SLICES - 1,
    'a first frame records only (no GPU object made but the target\'s one view): the occupancy, set A\'s shadow map (raw, ' + (levels - 1) + ' mips, soft), set A\'s whole bake (' + E.BAKE_SLICES + ' slices: in use, none yet), one slice of B\'s (the budget), the composite last',
    'made: ' + madeIn.map(function (m) { return m.label; }).join(', ') + '; passes: ' + kinds.join(', '));
  // the next frame, the glass still: only the composite and a bake slice of the second set (B: the moon)
  enc = standInEncoder(dev);
  light.encode(enc, target, pose, { now: 16, sandMoved: false, slices: 1 });
  var k2 = enc.rec.passes.map(function (p) { return p.label; });
  check(k2.length === 2 && k2[0] === 'light/bake B' && enc.rec.passes[0].scissors === 1 && k2[1] === 'light/composite' && light.stats().slicesPending === E.BAKE_SLICES - 2,
    'the next frame, nothing moved: one slice of set B\'s bake within the budget of one, then the composite', k2.join(', '));
  // a move: the shadow map again, no occupancy (the sand is not due)
  var pose2 = JSON.parse(JSON.stringify(pose)); pose2.glass.theta += 0.1;
  enc = standInEncoder(dev);
  light.encode(enc, target, pose2, { now: 32, sandMoved: true, slices: 0 });
  var k3 = enc.rec.passes.map(function (p) { return p.label; });
  check(k3[0] === 'light/shadow raw A' && k3.indexOf('light/sand occupancy') < 0 && k3[k3.length - 1] === 'light/composite' && !k3.some(function (k) { return /bake/.test(k); }),
    'a frame of a move: set A\'s shadow map again; the sand\'s part waits its half second; no slice with a budget of none', k3.join(', '));
  // the frame's uniforms, as the WGSL reads them (common.mjs's one list): a few fields against what was said
  (function () {
    var C = globalThis.__lightCommon, F = dev.log.frame, g2 = pose2.glass, faults = [];
    function at(name, k) { return F[C.FRAME_AT[name] + k]; }
    var near = function (a, b) { return Math.abs(a - b) <= 1e-5 * Math.max(1, Math.abs(b)); };
    if (!near(at('cam', 0), pose2.camera.cx) || !near(at('cam', 2), pose2.camera.s) || !near(at('cam2', 0), sc.camera.k) || at('cam2', 3) !== 96) faults.push('camera');
    if (!near(at('gls', 2), g2.theta) || !near(at('gls2', 0), Math.cos(g2.theta)) || !near(at('gls2', 1), Math.sin(g2.theta))) faults.push('glass');
    if (!near(at('edge', 0), 9 / 255) || !near(at('edge', 2), 12 / 255)) faults.push('edge ' + at('edge', 0));
    var w = S.designWindow(sc);
    if (!near(at('win0', 0), w.centre[0] * g.q) || !near(at('win4', 1), w.half[1] * g.q) || at('win0', 3) !== w.panes[0]) faults.push('window');
    if (!near(at('geo2', 0), -(g.HB + 14 * g.q)) || at('geo2', 1) !== 1 || at('geo2', 2) !== 3) faults.push('table, frame or parts');
    var L0 = C.LIGHTS_AT, L1 = C.LIGHTS_AT + 4 * C.LIGHT_VEC4, sun = S.sunState(sc), moon = S.moonState(sc);
    if (!near(F[L0 + C.LIGHT_AT.dir + 3], sun.E) || !near(F[L1 + C.LIGHT_AT.dir + 3], moon.E) || !near(F[L0 + C.LIGHT_AT.pen], Math.tan(sun.disc))) faults.push('light blocks');
    if (!near(F[L0 + C.LIGHT_AT.sm2 + 3], 1)) faults.push('shadow map frame of set A not marked made');
    check(faults.length === 0, 'the frame\'s uniforms are written where the WGSL reads them: camera, glass, edge, window (room units times q), table, the two light blocks, the shadow map\'s frame', faults.join(', '));
    var shifted = new Float32Array(F); shifted.copyWithin(C.FRAME_AT.cam, C.FRAME_AT.cam + 1);
    check(!near(shifted[C.FRAME_AT.cam], pose2.camera.cx), 'control: the camera written one float over is caught');
  })();
  // the look fade: both light sets' shadow maps when both are shown; only the second's at its end
  light.setLights(S.sunState(sc), S.moonState(sc), 0.5);
  enc = standInEncoder(dev);
  light.encode(enc, target, pose2, { now: 40, sandMoved: false, slices: 0 });
  var k4 = enc.rec.passes.map(function (p) { return p.label; });
  // (set A's map is still the pose's and the light's: only B's is new)
  var both = k4.indexOf('light/shadow raw A') < 0 && k4.indexOf('light/shadow raw B') >= 0 && k4.indexOf('light/bake B') >= 0;
  light.setLights(S.sunState(sc), S.moonState(sc), 1);
  var pose3 = JSON.parse(JSON.stringify(pose2)); pose3.glass.theta += 0.05;
  enc = standInEncoder(dev);
  light.encode(enc, target, pose3, { now: 48, sandMoved: false, slices: 0 });
  var k5 = enc.rec.passes.map(function (p) { return p.label; });
  check(both && k5.indexOf('light/shadow raw B') >= 0 && k5.indexOf('light/shadow raw A') < 0 && Math.abs(dev.log.frame[globalThis.__lightCommon.FRAME_AT.mixT] - 1) < 1e-9,
    'the look fade: half way set B is drawn too: its shadow map is made and its bake finished at once (A\'s are still good); at its end, the glass moved, only set B\'s map is made again, and the mix is 1', k4.join(', ') + ' | ' + k5.join(', '));
  light.setLights(S.sunState(sc), S.moonState(sc), 0);
  // sandLight: the key in the glass's frame
  var sl = light.sandLight(pose), K = globalThis.HourglassLight && S.KEY_LIGHT, th = pose.glass.theta;
  var wantKey = [Math.cos(th) * K[0] - Math.sin(th) * K[1], Math.sin(th) * K[0] + Math.cos(th) * K[1], K[2]];
  check(Math.hypot(sl.key[0] - wantKey[0], sl.key[1] - wantKey[1], sl.key[2] - wantKey[2]) < 1e-12 && sl.K === S.SUNLIT.paper.K && sl.soft === 0 &&
    Math.abs(Math.hypot.apply(null, sl.half) - 1) < 1e-12,
    'sandLight: the home key turned back by the glass\'s angle in the room (as Real sand turns KEY_LIGHT), the sun\'s sand block, a unit half vector');
  // a set that fails is not used: the old one stays, onError hears of it
  var errs0 = light.stats().errors, cur = light.cur;
  dev.log.failNext = true;
  var threw = false;
  try { await light.setSize({ w: 400, h: 860, dpr: 3, cellPx: 1.5 }); } catch (e) { threw = true; }
  var stAfter = light.sandTarget();
  check(threw && light.cur === cur && stAfter.w === st.w && light.stats().errors === errs0 + 1 && errors.length > 0 && /light\/set/.test(errors[errors.length - 1]),
    'the fence: a set whose error scope reports an error is thrown away; the set in use stays, the error is counted and told (' + errors[errors.length - 1] + ')');
  // a good one is made aside and comes in only between frames
  var p3 = light.setSize({ w: 400, h: 860, dpr: 3, cellPx: 1.5 });
  await p3;
  var stillOld = light.cur === cur;
  var st3 = light.sandTarget();
  check(stillOld && light.cur !== cur && st3.w !== st.w, 'a new sand layer is made aside and swapped in at the next sandTarget (or encode), not before');
  var destroyedBefore = dev.log.destroyed;
  light.destroy();
  check(dev.log.destroyed > destroyedBefore, 'destroy: the light\'s textures and buffers are destroyed (' + (dev.log.destroyed - destroyedBefore) + ')');
  // stats
  var s = light.stats();
  check(['passes', 'slicesPending', 'bytes', 'errors'].every(function (k) { return k in s; }), 'stats: passes, slicesPending, bytes, errors');
}
