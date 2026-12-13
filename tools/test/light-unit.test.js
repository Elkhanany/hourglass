#!/usr/bin/env node
/*
 * The light engine's core in Node (lab/light/engine/; light plan B.6, "light-unit"), in seconds:
 *   tables      every shape's bore and outer surface: closed ends, the outer surface at least the
 *               bore plus the wall, each pyramid node bounding its children and its rows
 *   gl.js       the one outer surface is gl.js's: shapeTable's own bytes (its code, read out of
 *               glass/gl.js and run here) for the eight other shapes, the classic rOut and prof
 *               formulas (their GLSL lines still in gl.js); the collar's width is renderer.js's shapeMarks'
 *   frame       the frame's lathe records carry today's frame geometry (makeGeometry, _drawFront)
 *   schemas     the scene and the light states: the defaults pass, are JSON-able and versioned;
 *               broken ones are refused with their reasons; the sun's and the moon's sand blocks are
 *               sand/sands.js SUNLIT, the home light its KEY_LIGHT
 *   sun path    home is today's key exactly; the path's ends; the window holds the glass's beam
 *               along the whole path
 *   pose.js     against a transcription of applyBody's kf and hold (app.js:1665-1690, its lines
 *               still in app.js); the lift and tableY under C1b (a), (b) and (c); the roll (C1c)
 *   no DOM      nothing in lab/light/engine/ names the page, the window or its sizes, timers or clocks,
 *               nor the global object itself (but its HourglassLight): not by its names (globalThis,
 *               self, window), not in the classic pieces as their root, arguments[0] or this, nor as
 *               their wrapper used as a value; read in code only (codeOf: comments, strings, regular
 *               expressions and a template literal's text are not code, its ${ } is)
 *   start       (the join) createLight's start set holds the composite at the host's first quality
 *               in place of the core's, and its optics' env and caustics wait for a setQuality
 *   API         createLight on a stand-in device: the API's surface, labels on every GPU object,
 *               error scopes in pairs and every object made inside them, encode records only, a
 *               failed set leaves the one in use, destroy leaves nothing; sandLight's key and eye
 *               turned into the glass's frame as pose.js turns it (several of their controls are
 *               copies of light.mjs broken one way: brokenEngine; each runs on its own, and one whose
 *               edit no longer applies to light.mjs is one failed check naming it, the rest still run)
 *   hosts       the still renderer, the web host and the test page read nothing of the light but
 *               its API (the caustics' state and the glass's record through inspect())
 *   hf          the precision alias, f32 and f16, and nothing else differs
 *   optics      (A2b) what the optics make, once and labelled; the env on a set's first frame; the
 *               caustics' job only once the glass has rested, in slices, resolved after the last,
 *               faded in and out, refreshed while the sand flows; their uniforms; the job's photons
 *               and atlas cover the glass and its straight shadow
 *   inlined     every pipeline's WGSL, each call inlined (a software adapter compiles it so at its first
 *               draw), stays under a budget
 *   stills      the still renderer's pure parts: the stills in lab/light/scenes/, a still's metrics (the
 *               edge rule's rows, regions by the mask), the sand's mean colour, png.mjs both ways
 *   metrics     (A3/A4, B.6 (b)) CIEDE2000 against Sharma, Wu and Dalal's pairs; a region's CIELAB;
 *               the NaN marks (black pixels); the shadow off the room's terms; the silhouette worked
 *               out for an upright glass against a sphere's own, and measured off a mask; the
 *               caustics' atlas; the gradient (B.9's dark-gradient check: the dither's spread, no
 *               band); a drawing held to its baseline (compareMetrics) within TOLERANCE
 *   the tool    tools/light-stills.js: the 23 stills and the two sheets as B.8 lists them, each still
 *               a scene that passes, still 22 between the controls, the sheets kept out of the tree;
 *               the sand layers (outside the tree) held to lab/light/sand.json's sha256 and size, and
 *               every baseline of a still drawn from one naming it so (a drawing that names its layer
 *               is out of a baseline that names none)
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

var count = 0, failures = 0, SSs = null;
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
  var open = Object.assign({}, r, { outer: Float32Array.from(r.outer) }); open.outer[256] = r.outer[200];
  check(tableFaults(open).length > 0, 'control: that table with its outer surface left open at its end is caught', tableFaults(open)[0]);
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
  // the classic: gl.js's GLSL rOut and the prof it calls (uGeo: R, HB, RN, the equator), transcribed, against
  // profile.js; and their lines still in gl.js, so that a change to either there is seen here
  var lines = ['float prof(float u) {', 'if (u >= 1.0) return 0.0;', 'float c = uGeo.w;',
    'if (u <= c) return uGeo.z + (uGeo.x - uGeo.z) * sin(1.5707963 * pow(u / c, 1.22));', 'float w = (u - c) / (1.0 - c);',
    'return uGeo.x * sqrt(max(0.0, 1.0 - pow(w, 2.3)));',
    'float rOut(float y) {', 'float u = abs(y) / (uGeo.y + uWall);',
    'return prof(u) + uWall * (1.0 + 1.15 * exp(-u * u / 0.0035)) * (1.0 - smoothstep(0.985, 1.0, u));'];
  var missingIn = function (src) { return lines.filter(function (l) { return src.indexOf(l) < 0; }); };
  var missing = missingIn(glSrc);
  function glslSmooth(a, b, x) { var t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
  function glslProfOf(ex) {
    return function (u, g) {
      if (u >= 1) return 0;
      var c = g.equator;
      if (u <= c) return g.RN + (g.R - g.RN) * Math.sin(1.5707963 * Math.pow(u / c, ex));
      var w = (u - c) / (1 - c);
      return g.R * Math.sqrt(Math.max(0, 1 - Math.pow(w, 2.3)));
    };
  }
  function worstOff(glslProf) {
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
    return { worst: worst, at: at };
  }
  var wo = worstOff(glslProfOf(1.22)), worst = wo.worst;
  check(missing.length === 0 && worst < 2e-5, 'the classic glass: profile.js is gl.js\'s rOut and prof (their GLSL lines still in gl.js) at four q, to ' + worst.toExponential(1) + ' cells (f32 rows)',
    missing.length ? 'gl.js no longer has: ' + missing.join(' | ') : 'worst at y ' + fmt(wo.at));
  var glHurt = glSrc.replace('pow(u / c, 1.22)', 'pow(u / c, 1.25)'), off = worstOff(glslProfOf(1.25)).worst;
  check(glHurt !== glSrc && missingIn(glHurt).length === 1 && off > 2e-5,
    'control: a gl.js whose prof rises with u to the 1.25 is caught by its lines, and that prof transcribed is ' + fmt(off) + ' cells off');
})();
(function () {
  var bad2 = [];
  P.SHAPE_ORDER.forEach(function (id) {
    var g = P.makeGeometry(1.08, id), want = g.shape ? P._.shapeMarks(g).colW : g.R * 0.62, mine = Pr.collarHalf(g, P.profile);
    if (Math.abs(want - mine) > 1e-9) bad2.push(id + ' ' + fmt(mine) + ' against ' + fmt(want));
  });
  check(bad2.length === 0, 'the collar\'s half-width is renderer.js\'s (shapeMarks colW; 0.62 R for the classic) for all nine', bad2.join(', '));
  // control: a profile.js whose classic collar is 0.63 R
  var src = fs.readFileSync(path.join(ENGINE, 'profile.js'), 'utf8'), hurt = src.replace('if (!g.shape) return g.R * 0.62;', 'if (!g.shape) return g.R * 0.63;');
  var ctx = { module: { exports: {} } }; ctx.globalThis = ctx;
  vm.createContext(ctx); vm.runInContext(hurt, ctx);
  var g0 = P.makeGeometry(1.08);
  check(hurt !== src && Math.abs(ctx.module.exports.collarHalf(g0, P.profile) - g0.R * 0.62) > 1e-3, 'control: a profile.js whose classic collar is 0.63 R is not renderer.js\'s');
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
    var caps = Pr.frameParts(g, P.profile, { frame: 'caps' });
    if (caps.length !== 1 || caps[0].id !== 'cap' || JSON.stringify(caps[0]) !== JSON.stringify(cap)) faults.push('the caps alone are not the frame\'s cap');
    if (Po.tableY(g, 'caps') !== Po.tableY(g, true) || JSON.stringify(Po.extents(g, 'caps')) !== JSON.stringify(Po.extents(g, true))) faults.push('the caps alone do not stand as the frame does');
    var ring = Pr.frameParts(g, P.profile, { frame: 'ring', tableY: Po.tableY(g, 'ring') });
    if (ring.length !== 1 || !ring[0].room || ring[0].mirror || Math.abs(ring[0].base - Po.tableY(g, 'ring')) > 1e-9 ||
      Math.abs(ring[0].base + ring[0].y1 - (-(g.HB + g.wall) + Po.RING.sink * q)) > 1e-9) faults.push('the ring');
  }
  check(faults.length === 0, 'the frame\'s lathe records: the cap (collar colW, slab capHalf from HB + 3q to the table at HB + 14q), the two posts (1.7q, swells 2.9q, ring 2.6q), none without the frame, C7\'s ring on the table; the caps alone (the reference\'s) the same cap, standing as the frame does', faults.join('; '));
  check(Pr.frameParts(g, P.profile, { frame: 'frame' }).length === 3 && Pr.frameParts(g, P.profile, { frame: 'caps' }).length === 1,
    'control: the frame has its two posts as well (3 parts against the caps\' 1)');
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
    globalThis.__lightEngine = E;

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
      ['a sand block without K', S.lightProblems(Object.assign({}, sun, { sand: Object.assign({}, sun.sand, { K: undefined }) }))],
      ['a window seen 100 times its sky', S.lightProblems(Object.assign({}, sun, { windowSeen: 100 }))]
    ];
    var passed = broken.filter(function (b) { return b[1].length === 0; }).map(function (b) { return b[0]; });
    check(passed.length === 0, 'control: eleven broken scenes and light states are each refused, with a reason', 'let through: ' + passed.join(', '));
    function fadeFaults(mix) {
      var mixed = mix(Object.assign({}, sun, { windowSeen: 4 }), Object.assign({}, moon, { windowSeen: 2 }), 0.25), plain = mix(Object.assign({}, sun, { windowSeen: undefined }), moon, 0.5);
      var out = [];
      if (mixed.windowSeen !== 3.5) out.push('4 and 2 a quarter way: ' + mixed.windowSeen);
      if (plain.windowSeen !== (1 + moon.windowSeen) / 2) out.push('none and the moon\'s half way: ' + plain.windowSeen);
      if (S.lightProblems(mixed).length) out.push(S.lightProblems(mixed).join('; '));
      return out;
    }
    check(fadeFaults(S.mixLights).length === 0, 'the look fade mixes the window as reflections see it (windowSeen; 1 when a state leaves it out)', fadeFaults(S.mixLights).join('; '));
    var keepA = function (a, b, t) { var m = S.mixLights(a, b, t); m.windowSeen = a.windowSeen === undefined ? 1 : a.windowSeen; return m; };
    check(fadeFaults(keepA).length === 2, 'control: a fade that keeps the first state\'s window is caught', fadeFaults(keepA).join('; '));
    var keys = ['A', 'K', 'X', 'wrap', 'C', 'kw', 'kd', 'ks', 'wd', 'hlK', 'sat', 'crest'];
    function sameSand(a, b) { return keys.every(function (k) { return a[k] === b[k]; }) && a.tint.join() === b.tint.join(); }
    check(sameSand(S.SUNLIT.paper, P.SUNLIT.paper) && sameSand(S.SUNLIT.dark, P.SUNLIT.dark) && sameSand(sun.sand, P.SUNLIT.paper) && sameSand(moon.sand, P.SUNLIT.dark),
      'the sun\'s sand block is sands.js SUNLIT.paper, the moon\'s SUNLIT.dark');
    check(!sameSand(Object.assign({}, P.SUNLIT.paper, { K: 0.87 }), sun.sand), 'control: a SUNLIT.paper with K 0.87 is not the sun\'s');

    /* ---- the sun path and the window ---- */
    var key = P.KEY_LIGHT;
    function pathFaults(scene) {
      var p0 = S.sunPath(scene), home = p0.dir(p0.home), out = [];
      var dk = Math.hypot(home[0] - key[0], home[1] - key[1], home[2] - key[2]);
      if (!(dk < 1e-12)) out.push('home is ' + fmt(dk) + ' from KEY_LIGHT');
      if (Math.abs(p0.at(-1).elev - 8) > 1e-12 || Math.abs(p0.at(1).elev - 8) > 1e-12) out.push('the ends at ' + fmt(p0.at(-1).elev) + ', ' + fmt(p0.at(1).elev) + ' degrees');
      if (Math.abs(p0.at(0).elev - 50) > 1e-12) out.push('noon at ' + fmt(p0.at(0).elev) + ' degrees');
      if (Math.abs(p0.at(1).azim - p0.at(-1).azim - 2 * scene.sunPath.sweep) > 1e-9) out.push('the sweep');
      return { out: out, dk: dk };
    }
    var pf = pathFaults(sc);
    check(pf.out.length === 0, 'the sun path: home is today\'s KEY_LIGHT (to ' + pf.dk.toExponential(1) + '), 8 degrees at dawn and dusk, 50 at noon, a sweep of ' + 2 * sc.sunPath.sweep + ' degrees about the window\'s normal', pf.out.join('; '));
    var moved = pathFaults(Object.assign({}, sc, { sunPath: Object.assign({}, sc.sunPath, { home: 0.3, elev: [8, 52] }) }));
    check(moved.out.length === 2, 'control: a path whose home is set at 0.3 and whose noon is 52 degrees is caught on both', moved.out.join('; '));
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
    var goneIn = function (text) { return applyLines.filter(function (l) { return text.indexOf(l) < 0; }); }, gone = goneIn(app);
    check(gone.length === 0, 'app.js applyBody still has the arithmetic transcribed here', gone.join(' | '));
    var app98 = app.replace('kf = Math.min(1, window.innerWidth * 0.97 / bw, window.innerHeight * 0.97 / bh);', 'kf = Math.min(1, window.innerWidth * 0.98 / bw, window.innerHeight * 0.97 / bh);');
    check(app98 !== app && goneIn(app98).length === 1, 'control: an app.js that fits the turned box to 98 % of the width is caught', goneIn(app98).join(''));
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
    // the page's and the Worker's names: the global object itself (but globalThis.HourglassLight, the engine's own
    // namespace, and the classic pieces' wrapper as their function's argument), its timers, clocks, sizes, storage,
    // media queries, images and the like
    var FORBID = ['document', 'window', 'self', 'globalThis', 'navigator', 'location', 'screen', 'innerWidth', 'innerHeight', 'outerWidth', 'outerHeight',
      'visualViewport', 'ResizeObserver', 'fetch', 'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback', 'queueMicrotask',
      'setTimeout', 'setInterval', 'setImmediate', 'clearTimeout', 'clearInterval', 'clearImmediate', 'scheduler', 'MessageChannel', 'postMessage',
      'devicePixelRatio', 'matchMedia', 'getComputedStyle', 'performance', 'Date', 'localStorage', 'sessionStorage', 'indexedDB', 'XMLHttpRequest', 'WebSocket',
      'importScripts', 'addEventListener', 'removeEventListener', 'Image', 'OffscreenCanvas', 'createImageBitmap', 'process', 'eval', 'Function'];
    var GLOBALS = /\b(globalThis|self|window|top|parent|frames)\s*\??\.\s*$/;
    // the classic pieces' wrapper as codeOf leaves it (its 'undefined' a string)
    var WRAPPER = "(typeof globalThis !== '' ? globalThis : this)";
    /**
     * A file's code as the lint reads it: its comments left out, each string and regular expression '', a template
     * literal's text left out but its ${ } kept (code), every newline kept (each line keeps its number). A scanner,
     * not a parser: a / opens a regular expression where a value is due (after an operator, a bracket or return), else
     * it divides.
     */
    function codeOf(src) {
      var out = '', i = 0, n = src.length, stack = [], depth = 0, last = '', j;
      var put = function (s) { out += s; var t = s.replace(/\s+/g, ''); if (t) last = (last + t).slice(-12); };
      var KEYWORD = /(^|[^\w$])(return|typeof|case|do|else|in|of|new|delete|void|throw|instanceof|yield|await)$/;
      while (i < n) {
        var c = src[i], d = src[i + 1];
        if (stack.length && stack[stack.length - 1] === '`') {
          // a template literal's text: only its end, an escape and a ${ count
          if (c === '`') { stack.pop(); put('`'); i++; }
          else if (c === '$' && d === '{') { stack.push(depth); put('${'); depth++; i += 2; }
          else { if (c === '\n' || (c === '\\' && d === '\n')) out += '\n'; i += c === '\\' ? 2 : 1; }
          continue;
        }
        if (c === '/' && d === '/') { while (i < n && src[i] !== '\n') i++; continue; }
        if (c === '/' && d === '*') { j = src.indexOf('*/', i + 2); j = j < 0 ? n : j + 2; out += src.slice(i, j).replace(/[^\n]/g, ''); i = j; continue; }
        if (c === "'" || c === '"') {
          var nl = '';
          for (j = i + 1; j < n && src[j] !== c && src[j] !== '\n'; j++) if (src[j] === '\\') { if (src[j + 1] === '\n') nl += '\n'; j++; }
          put("''"); out += nl; i = j < n && src[j] === c ? j + 1 : j;
          continue;
        }
        if (c === '`') { stack.push('`'); put('`'); i++; continue; }
        if (c === '/' && (!last || (/[(,=:[!&|?{};+\-*%<>~^]$/.test(last) && !/(\+\+|--)$/.test(last)) || KEYWORD.test(last))) {
          // a regular expression: to its closing / on the line (not one in a [class]), and its flags
          var cls = false;
          for (j = i + 1; j < n && src[j] !== '\n'; j++) {
            if (src[j] === '\\') { j++; continue; }
            if (cls) { if (src[j] === ']') cls = false; } else if (src[j] === '[') cls = true; else if (src[j] === '/') break;
          }
          if (j < n && src[j] === '/') { j++; while (j < n && /[\w$]/.test(src[j])) j++; put("''"); i = j; continue; }
        }
        if (c === '{') depth++;
        else if (c === '}') {
          depth--;
          // the end of a template literal's ${ }: back to its text
          if (stack.length && stack[stack.length - 1] === depth) { stack.pop(); put('}'); i++; continue; }
        }
        put(c); i++;
      }
      return out;
    }
    /**
     * The DOM, timers and clocks a folder's code names, as file:line name (codeOf: comments, strings, regular
     * expressions and a template literal's text left out). A classic piece (the dual form: its function given the
     * wrapper, })(wrapper);) has the global object as its function's parameter (root), its arguments[0] and, were it
     * not strict, its this: each of those names is the global object there, but root.HourglassLight.
     */
    function domFaults(dir) {
      var out = [];
      (function walk(d) {
        fs.readdirSync(d).forEach(function (f) {
          var p = path.join(d, f);
          if (fs.statSync(p).isDirectory()) return walk(p);
          if (!/\.(m?js|wgsl)$/.test(f)) return;
          var code = codeOf(fs.readFileSync(p, 'utf8')).split(WRAPPER).join('(WRAPPER)');
          var dual = /\}\s*\)\s*\(WRAPPER\)\s*;?\s*$/m.test(code), head = /\(\s*function\s*\(\s*([A-Za-z_$][\w$]*)\s*\)/.exec(code);
          var own = dual ? [head ? head[1] : 'root', 'arguments', 'this'] : [];
          var names = new RegExp('\\b(' + FORBID.concat(own, ['WRAPPER']).join('|') + ')\\b', 'g'), prevEnd = '';
          code.split('\n').forEach(function (line, i) {
            var m, at = path.relative(ROOT, p) + ':' + (i + 1) + ' ';
            names.lastIndex = 0;
            while ((m = names.exec(line))) {
              var name = m[0], pre = line.slice(0, m.index), post = line.slice(m.index + name.length);
              // the classic pieces' wrapper: their function's argument, })(wrapper);, and nothing else (as a value it is the global object)
              if (name === 'WRAPPER') { if (!(dual && /\}\s*\)\s*\($/.test(pre) && /^\)\s*;?\s*$/.test(post))) out.push(at + 'the wrapper as a value'); continue; }
              // a field of something else (o.window), but not of the global object (globalThis.performance, self.setTimeout); a spread (...self) is none
              if (/(^|[^.])\.\s*$|\?\.\s*$/.test(pre) && !GLOBALS.test(pre)) continue;
              // a key ({ window: 1 }, or at a line's start where the line before ends in { or ,), but not a name taken out of an
              // object ({ devicePixelRatio: dpr } = ...) nor a choice's middle at a line's start (fast ?\n performance : null)
              if (/^\s*:/.test(post) && !/\}\s*=(?!=|>)/.test(post) && (/[{,]\s*$/.test(pre) || (/^\s*$/.test(pre) && /[{,]$/.test(prevEnd)))) continue;
              // the engine's own namespace on the global object; a classic piece's parameter where its function takes it
              if ((name === 'globalThis' || name === own[0]) && /^\s*\.\s*HourglassLight\b/.test(post)) continue;
              if (name === own[0] && /\(\s*function\s*\(\s*$/.test(pre) && /^\s*\)/.test(post)) continue;
              // a WGSL attribute (@location(0))
              if (/@\s*$/.test(pre)) continue;
              out.push(at + name);
            }
            if (line.trim()) prevEnd = line.trim().slice(-1);
          });
        });
      })(dir);
      return out;
    }
    var dom = domFaults(ENGINE);
    check(dom.length === 0, 'no DOM in lab/light/engine/: no document, window, its sizes, navigator, fetch, frames, DPR, timers, clocks or the global object (but its HourglassLight), by name, as the classic pieces\' root or their wrapper used as a value (' + fs.readdirSync(ENGINE).length + ' entries walked)', dom.slice(0, 4).join(', '));
    (function () {
      var tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'light-lint-'));
      // planted files: their lines, and the lines the lint must find (each other line it must not)
      var planted = {
        'bad.mjs': [['export const w = () => document.body.clientWidth;'], [1]],
        'bad2.js': [['var t = performance.now();', 'var o = { window: 1 }, v = o.window;', 'var d = window.innerWidth;'], [1, 3]],
        // the ways round the first lint (step 1's review), then what is the engine's own
        'bad3.mjs': [['const t = globalThis.performance.now();', 'self.setTimeout(f, 0);', 'queueMicrotask(f);', 'requestIdleCallback(f);',
          'const { devicePixelRatio: dpr } = globalThis;', 'const w = ok ? window : null;',
          'const Pose = globalThis.HourglassLight.pose;', '(function (root) { var NS = root.HourglassLight || (root.HourglassLight = {}); })(typeof globalThis !== \'undefined\' ? globalThis : this);',
          'const room = {', '  window: 2,', '  frames: 3 };', 'const n = room.frames + room.window;'], [1, 2, 3, 4, 5, 6]],
        // the ways round the second (step 1's second review), then what is the engine's own: comments, strings, a template's
        // text, a regular expression, a division, a key after a comment
        'bad4.mjs': [[
          'const a = (typeof globalThis !== \'undefined\' ? globalThis : this).performance.now();', 'const g = (typeof globalThis !== \'undefined\' ? globalThis : this);',
          'export function px(cells) {', '  return cells', '    * devicePixelRatio;', '}',
          'export function clock(fast) {', '  return fast ?', '    performance : null;', '}',
          'const u = [\'https://example.org\', performance.now()];',
          'const w = innerWidth;', 'const h = innerHeight;', 'const ow = outerWidth;', 'const oh = outerHeight;', 'const vv = visualViewport;',
          'scheduler.postTask(f, { delay: 16 });', 'const mc = new MessageChannel();', 'postMessage(1);', 'new ResizeObserver(f);',
          'const s = `the glass\'s ${document.title}, it\'s`;', 'const o = { ...self };',
          '/**', ' * the window, performance and self, in a comment', ' */', 'const url = \'https://example.org/window\'; // performance.now()',
          'const wgsl = `@location(0) window ${n}', 'performance: document`;', 'const re = /window|performance/g, half = w / 2 / h;',
          'const room = {', '  // its window', '  window: 2 };'], [1, 2, 5, 9, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22]],
        // a classic piece: its root, its arguments[0] and its this are the global object, but root.HourglassLight; a key named root is not
        'dual.js': [['(function (root) {', '  \'use strict\';', '  var NS = root.HourglassLight || (root.HourglassLight = {});',
          '  function now() { return root.performance.now(); }', '  function later(f) { return root.setTimeout(f, 16); }', '  var dpr = root.devicePixelRatio || 1;',
          '  var p = root[\'performance\'];', '  var g = root;', '  var a = arguments[0];', '  var t = this;', '  root.x = 1;',
          '  NS.dual = { root: 1 };', '})(typeof globalThis !== \'undefined\' ? globalThis : this);'], [4, 5, 6, 7, 8, 9, 10, 11]]
      };
      Object.keys(planted).forEach(function (f) { fs.writeFileSync(path.join(tmp, f), planted[f][0].join('\n') + '\n'); });
      var df = domFaults(tmp), at = function (f) {
        var ls = df.filter(function (x) { return x.indexOf(f + ':') >= 0; }).map(function (x) { return +x.split(':')[1].split(' ')[0]; });
        return ls.filter(function (l, k) { return ls.indexOf(l) === k; }).sort(function (a, b) { return a - b; });
      };
      var off = Object.keys(planted).filter(function (f) { return at(f).join() !== planted[f][1].join(); });
      check(off.length === 0,
        'control: document, performance and window are found, and the ways round the lint: globalThis.performance, self.setTimeout, queueMicrotask, requestIdleCallback, a name taken out of globalThis, window in a choice; ' +
        'the classic pieces\' wrapper as a value, their root (a field, an index, an alias, a write), arguments[0] and this, a line in code that starts with *, a choice\'s middle at a line\'s start, a // in a string before the name, ' +
        'the window\'s sizes, scheduler, MessageChannel, postMessage, ResizeObserver, a name in a template literal\'s ${ } between apostrophes, a spread; not a scene\'s own window, the engine\'s HourglassLight, ' +
        'the classic pieces\' wrapper as their argument, a key named root, comments, strings, a template\'s text, a regular expression or a division',
        off.map(function (f) { return f + ' found ' + at(f).join(',') + ' (want ' + planted[f][1].join(',') + ')'; }).join('; ') + ' | ' + df.join(', '));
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
      var g = recs.florence, pk = E.packLathes(g);
      function packFaults(pk) {
        var faults = [], items = [g.bore, g.outer].concat(g.parts.map(function (p) { return p.rows; }));
        items.forEach(function (rows, i) {
          var r = pk.recs.subarray(16 * i, 16 * i + 16), off = r[6], n = r[4], lv = r[5];
          for (var j = 0; j < n; j++) if (pk.data[off + j] !== Math.fround(rows[j])) { faults.push('record ' + i + ' row ' + j); break; }
          var mx = r[7], mn = r[8], pyr = i === 0 ? g.borePyr : i === 1 ? g.outerPyr : g.parts[i - 2].pyr;
          if (lv !== pyr.leaves || pk.data[mx + 1] !== pyr.max[1] || pk.data[mn + 1] !== pyr.min[1]) faults.push('record ' + i + ' pyramid');
        });
        return faults;
      }
      var faults = packFaults(pk);
      check(faults.length === 0 && pk.nParts === 3, 'packLathes: every table and pyramid where its record says, bore, outer surface and the three parts', faults.join(', '));
      // control: the outer surface's record pointing one row on, and a part's pyramid at the next part's
      var hurt = { data: pk.data, recs: Float32Array.from(pk.recs), nParts: pk.nParts };
      hurt.recs[16 + 6] += 1; hurt.recs[32 + 7] = pk.recs[48 + 7];
      check(packFaults(hurt).length === 2, 'control: a record that points one row on, and one with another part\'s pyramid, are caught', packFaults(hurt).join(', '));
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
      var held = function (s2) { return Math.abs(ju - s2[0]) < 1e-3 * ju && Math.abs(jv - s2[1]) < 1e-3 * jv; };
      check(held(st), 'the window\'s penumbra stretch along its width and height is the plane\'s own (finite differences: ' + fmt(ju) + ', ' + fmt(jv) + ')',
        'engine ' + st.map(fmt).join(', '));
      var swapped = E.penumbraStretch(Ld, w.normal, w.ev, w.eu), flat = [1, 1];
      check(!held(swapped) && !held(flat), 'control: the stretch with the window\'s two axes swapped (' + swapped.map(fmt).join(', ') + '), and none at all, are caught');
    })();

    /* ---- the start set: the composite at the host's first quality, the optics' parts after the first frame ---- */
    await startChecks(E);

    /* ---- the API on a stand-in device ---- */
    await apiChecks(E, S);

    /* ---- the optics (A2b): what they make, when their work is due, the caustics' job ---- */
    await opticsChecks(E, S, C);

    /* ---- the WGSL as a software adapter compiles it: every call inlined ---- */
    inlineChecks(E);
    reservedChecks(E);
    hostChecks();

    /* ---- the still renderer's pure parts: a still's scene, its metrics, the PNGs ---- */
    await stillChecks(S);

    /* ---- A3/A4: the stills' metrics (B.6 (b)), how a drawing is held to its baseline, the stills' tool ---- */
    await metricChecks();
    SSs = await import(require('url').pathToFileURL(path.join(ROOT, 'lab', 'light', 'still-scene.mjs')).href);
    stillsToolChecks();
  } catch (e) {
    check(false, 'the suite ran to its end', e && e.stack || e);
  }
  brokenDirs.forEach(function (d) { fs.rmSync(d, { recursive: true, force: true }); });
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
 * kind, label, whether encode was running, how many error scopes were open, the object), the error
 * scopes pushed and popped, the passes an encoder recorded. log.failNext: the next popped scope
 * reports an error (a set that fails).
 */
function standInDevice(o) {
  o = o || {};
  var log = { made: [], pushed: 0, popped: 0, depth: 0, encoding: false, failNext: false, destroyed: 0 };
  function obj(kind, d) {
    var x = { kind: kind, label: d && d.label, destroy: function () { if (!x.gone) log.destroyed++; x.gone = true; } };
    log.made.push({ kind: kind, label: x.label, encoding: log.encoding, depth: log.depth, ref: x });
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
    pushErrorScope: function () { log.pushed++; log.depth++; },
    popErrorScope: function () {
      log.popped++; log.depth--;
      // (the scopes come off in the order validation, then the others: report on the first one popped after a failNext)
      if (log.failNext) { log.failNext = false; return Promise.resolve({ message: 'a stand-in validation error' }); }
      return Promise.resolve(null);
    }
  };
  return dev;
}
function standInEncoder(dev) {
  var rec = { passes: [], calls: 0, clears: 0 };
  function pass(kind, d) {
    var p = { kind: kind, label: d.label, draws: 0, scissors: 0, ended: false, dispatch: [] };
    rec.passes.push(p);
    return {
      setPipeline: function () { rec.calls++; }, setBindGroup: function () { rec.calls++; },
      setScissorRect: function () { p.scissors++; }, draw: function () { p.draws++; },
      dispatchWorkgroups: function (x, y, z) { p.draws++; p.dispatch.push([x, y || 1, z || 1]); },
      end: function () { p.ended = true; }
    };
  }
  return {
    rec: rec,
    beginRenderPass: function (d) { return pass('render', d); },
    beginComputePass: function (d) { return pass('compute', d); },
    clearBuffer: function () { rec.clears++; rec.passes.push({ kind: 'clear', label: 'clear', ended: true, dispatch: [] }); },
    copyBufferToBuffer: function () {}
  };
}

/**
 * A copy of lab/light/engine/ with light.mjs's text changed (each [old, new] found there exactly once),
 * imported: a broken engine, for a control. Its folder goes at the end of the suite (brokenDirs). An edit
 * whose text is not in light.mjs once throws (brokenEdit): brokenControl tells it as that control's failure.
 */
var brokenDirs = [];
async function brokenEngine(edits) {
  var tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'light-engine-'));
  brokenDirs.push(tmp);
  fs.cpSync(ENGINE, tmp, { recursive: true });
  var f = path.join(tmp, 'light.mjs'), src = fs.readFileSync(f, 'utf8');
  edits.forEach(function (e) {
    var n = src.split(e[0]).length - 1;
    if (n !== 1) { var err = new Error('brokenEngine: "' + e[0].slice(0, 60) + '" is in light.mjs ' + n + ' times'); err.brokenEdit = true; throw err; }
    src = src.replace(e[0], e[1]);
  });
  fs.writeFileSync(f, src);
  return import(require('url').pathToFileURL(f).href);
}
/**
 * One control on a broken engine (its brokenEngine and its check, in run): when it throws, as when its edit no
 * longer applies to light.mjs (the line it breaks was changed), that is one failed check naming the control, and
 * the suite goes on with the rest. rec: the check (a stand-in for the guard's own control).
 */
async function brokenControl(name, run, rec) {
  try { await run(); } catch (e) {
    (rec || check)(false, 'control (' + name + '): ' + (e && e.brokenEdit ? 'its edit no longer applies to light.mjs: bring the edit up to date with the line it breaks' : 'it threw'),
      String(e && e.message || e));
  }
}
/** A light on a stand-in device: the default scene, the classic glass, a phone's size, the sun and the moon. */
async function standInLight(E, S) {
  var dev = standInDevice(), errors = [];
  var light = await E.createLight({ device: dev, format: 'bgra8unorm', features: [], onError: function (s) { errors.push(s); } });
  var sc = S.defaultScene(), g = P.makeGeometry(1.08);
  light.setScene(sc);
  await light.setGlass(g, P.profile);
  await light.setSize({ w: 393, h: 852, dpr: 3, cellPx: 1.49 });
  light.setLights(S.sunState(sc), S.moonState(sc), 0);
  return { dev: dev, light: light, sc: sc, g: g, errors: errors };
}
/** The objects the light made outside encode with fewer than its three error scopes open (B.2's fence: none). */
function outsideScopes(log) {
  return log.made.filter(function (m) { return !m.encoding && m.depth < 3 && m.label !== 'light/test target'; });
}
/** The light's textures and buffers not destroyed (after its destroy: none). */
function leftOver(log) {
  return log.made.filter(function (m) { return (m.kind === 'texture' || m.kind === 'buffer') && m.label !== 'light/test target' && !m.ref.gone; });
}
/**
 * sandLight against the room's key and eye ((0, k, 1): the oblique camera looks along (0, -k, -1)) turned into
 * the glass's frame by pose.js's own turn (glassToRoom turns the glass's frame into the room; at -theta it turns
 * the room into the glass's frame, its inverse, checked), and half way between them, at seven angles.
 */
function sandLightFaults(light, L, k) {
  var faults = [], nrm = function (v) { var l = Math.hypot(v[0], v[1], v[2]); return [v[0] / l, v[1] / l, v[2] / l]; };
  var off = function (a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); };
  [0, 0.4, 1.1, Math.PI / 2, 2.3, Math.PI, -0.7].forEach(function (th) {
    var toGlass = function (v) { return Po.glassToRoom({ glass: { x: 0, y: 0, theta: -th, k: 1 } }, v); };
    var back = Po.glassToRoom({ glass: { x: 0, y: 0, theta: th, k: 1 } }, toGlass([0.3, -0.5, 0.8]));
    if (off(back, [0.3, -0.5, 0.8]) > 1e-12) faults.push('the turn by -theta is not glassToRoom\'s inverse at ' + fmt(th));
    var key = nrm(toGlass(L)), eye = nrm(toGlass([0, k, 1])), half = nrm([key[0] + eye[0], key[1] + eye[1], key[2] + eye[2]]);
    var sl = light.sandLight({ glass: { x: 0, y: 0, theta: th, k: 1 }, camera: { cx: 0, cy: 0, s: 1, roll: 0 } });
    if (!sl || off(sl.key, key) > 1e-12 || off(sl.eye, eye) > 1e-12 || off(sl.half, half) > 1e-12)
      faults.push('at ' + fmt(th) + ' rad: ' + (sl ? 'key ' + fmt(off(sl.key, key)) + ', eye ' + fmt(off(sl.eye, eye)) + ', half ' + fmt(off(sl.half, half)) + ' off' : 'none'));
  });
  return faults;
}

/** What is wrong with a light's first frame (madeIn: objects made in encode but the target's view; rec: the encoder's record), [] when nothing. */
function firstFrameFaults(E, madeIn, rec, stats) {
  var kinds = rec.passes.map(function (p) { return p.label; }), levels = Math.log2(512) + 1, out = [];
  var scOf = function (re) { return rec.passes.filter(function (p) { return re.test(p.label); }).reduce(function (s, p) { return s + p.scissors; }, 0); };
  if (madeIn.length) out.push('made in encode: ' + madeIn.map(function (m) { return m.label; }).join(', '));
  if (!rec.passes.every(function (p) { return p.ended; })) out.push('a pass not ended');
  if (kinds[0] !== 'light/sand occupancy') out.push('the occupancy not first');
  if (kinds.filter(function (k) { return /shadow raw A$/.test(k); }).length !== 1 || kinds.filter(function (k) { return /shadow mip A/.test(k); }).length !== levels - 1 || kinds.indexOf('light/shadow soft A') < 0) out.push('set A\'s shadow map');
  if (scOf(/bake A/) !== E.BAKE_SLICES || scOf(/bake B/) !== 1) out.push('the bakes: A ' + scOf(/bake A/) + ', B ' + scOf(/bake B/));
  if (kinds[kinds.length - 1] !== 'light/composite') out.push('the composite not last');
  if (stats.passes !== kinds.length || stats.slicesPending !== E.BAKE_SLICES - 1) out.push('stats ' + stats.passes + ', ' + stats.slicesPending);
  return out;
}
/** What is wrong with the next frame, nothing moved (one slice of set B's bake, then the composite). */
function nextFrameFaults(E, rec, stats) {
  var k2 = rec.passes.map(function (p) { return p.label; });
  return k2.length === 2 && k2[0] === 'light/bake B' && rec.passes[0].scissors === 1 && k2[1] === 'light/composite' && stats.slicesPending === E.BAKE_SLICES - 2 ? [] : [k2.join(', ') + ' (' + stats.slicesPending + ' pending)'];
}
/** What is wrong with a frame of a move with a budget of none (set A's shadow map again, no occupancy within its half second, no bake). */
function moveFrameFaults(rec) {
  var k3 = rec.passes.map(function (p) { return p.label; });
  return k3[0] === 'light/shadow raw A' && k3.indexOf('light/sand occupancy') < 0 && k3[k3.length - 1] === 'light/composite' && !k3.some(function (k) { return /bake/.test(k); }) ? [] : [k3.join(', ')];
}
/** The three frames of apiChecks (the first, the next with nothing moved, a move) on a light of engine E: their faults. */
async function threeFrames(E, S) {
  var t = await standInLight(E, S), dev = t.dev, light = t.light, g = t.g;
  var pose = Po.poseFor({ mode: 'a', geo: g, frame: true, angle: 0.4, base: 0, omega: 0, body: { px: 0, py: 0 }, zkNow: 1, scale: 1.49,
    home: { cx: 196, cy: 426 }, box: { w: g.AW * 1.49, h: g.AH * 1.49 }, view: { w: 393, h: 852 }, kfHold: 1, dtMs: 16 });
  var target = dev.createTexture({ label: 'light/test target', size: [1179, 2556] });
  light.sandTarget();
  var madeBefore = dev.log.made.length, enc = standInEncoder(dev);
  dev.log.encoding = true;
  light.encode(enc, target, pose, { now: 0, sandMoved: true, slices: 1 });
  dev.log.encoding = false;
  var madeIn = dev.log.made.slice(madeBefore).filter(function (m) { return m.kind !== 'view' || m.label !== 'light/target view'; });
  var first = firstFrameFaults(E, madeIn, enc.rec, light.stats());
  enc = standInEncoder(dev);
  light.encode(enc, target, pose, { now: 16, sandMoved: false, slices: 1 });
  var next = nextFrameFaults(E, enc.rec, light.stats());
  var pose2 = JSON.parse(JSON.stringify(pose)); pose2.glass.theta += 0.1;
  enc = standInEncoder(dev);
  light.encode(enc, target, pose2, { now: 32, sandMoved: true, slices: 0 });
  return { first: first, next: next, move: moveFrameFaults(enc.rec) };
}

async function apiChecks(E, S) {
  var dev = standInDevice(), errors = [];
  var light = await E.createLight({ device: dev, format: 'bgra8unorm', features: [], onError: function (s) { errors.push(s); } });
  var api = ['setScene', 'setGlass', 'setLights', 'setQuality', 'setSize', 'setInputs', 'sandTarget', 'sandLight', 'encode', 'bench', 'stats', 'inspect', 'rebuild', 'destroy'];
  var apiMissing = function (o) { return api.filter(function (k) { return typeof o[k] !== 'function'; }); }, missing = apiMissing(light);
  check(missing.length === 0 && E.LIGHT_BUILD && light.build === E.LIGHT_BUILD, 'the API of B.2: ' + api.join(', ') + '; the build stamp ' + E.LIGHT_BUILD, missing.join(', '));
  var without = {}; api.forEach(function (k) { if (k !== 'sandLight') without[k] = light[k]; });
  check(apiMissing(without).join() === 'sandLight', 'control: a light without sandLight is caught');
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
  var targetOk = function (t) {
    return !!t && t.format === 'bgra8unorm' && t.w === want.w && t.h === want.h && Math.abs(t.cellToTexel.scaleX - t.w / g.W) < 1e-12 && t.cellToTexel.x0 === t.w / 2;
  };
  check(before === null && targetOk(st) && dev.log.made.some(function (m) { return m.label === 'light/sand layer'; }),
    'sandTarget: none before a glass; then the sand layer in Real sand\'s canvas format over the W x H cells, the size Real sand\'s canvas would have (' + want.w + ' x ' + want.h + ' at dpr ' + want.dpr + ')',
    st && JSON.stringify({ w: st.w, h: st.h, c: st.cellToTexel }));
  check(!targetOk(Object.assign({}, st, { w: 1179, h: 2556 })), 'control: a sand layer the size of the screen (1179 x 2556) is not Real sand\'s canvas');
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
  var kinds = enc.rec.passes.map(function (p) { return p.label; }), ff = firstFrameFaults(E, madeIn, enc.rec, light.stats());
  check(ff.length === 0,
    'a first frame records only (no GPU object made but the target\'s one view): the occupancy, set A\'s shadow map (raw, ' + Math.log2(512) + ' mips, soft), set A\'s whole bake (' + E.BAKE_SLICES + ' slices: in use, none yet), one slice of B\'s (the budget), the composite last',
    ff.join('; ') + '; passes: ' + kinds.join(', '));
  // the next frame, the glass still: only the composite and a bake slice of the second set (B: the moon)
  enc = standInEncoder(dev);
  light.encode(enc, target, pose, { now: 16, sandMoved: false, slices: 1 });
  var nf = nextFrameFaults(E, enc.rec, light.stats());
  check(nf.length === 0, 'the next frame, nothing moved: one slice of set B\'s bake within the budget of one, then the composite', enc.rec.passes.map(function (p) { return p.label; }).join(', '));
  // a move: the shadow map again, no occupancy (the sand is not due)
  var pose2 = JSON.parse(JSON.stringify(pose)); pose2.glass.theta += 0.1;
  enc = standInEncoder(dev);
  light.encode(enc, target, pose2, { now: 32, sandMoved: true, slices: 0 });
  var mf = moveFrameFaults(enc.rec);
  check(mf.length === 0, 'a frame of a move: set A\'s shadow map again; the sand\'s part waits its half second; no slice with a budget of none', enc.rec.passes.map(function (p) { return p.label; }).join(', '));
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
  var slFaults = sandLightFaults(light, S.sunState(sc).dir, sc.camera.k);
  check(Math.hypot(sl.key[0] - wantKey[0], sl.key[1] - wantKey[1], sl.key[2] - wantKey[2]) < 1e-12 && sl.K === S.SUNLIT.paper.K && sl.soft === 0 &&
    Math.abs(Math.hypot.apply(null, sl.half) - 1) < 1e-12 && slFaults.length === 0,
    'sandLight: the home key turned back by the glass\'s angle in the room (as Real sand turns KEY_LIGHT), the eye (0, k, 1) turned the same way and the half vector between them (pose.js\'s turn, seven angles), the sun\'s sand block', slFaults.join('; '));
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
  var out = outsideScopes(dev.log);
  check(out.length === 0 && dev.log.made.filter(function (m) { return !m.encoding; }).length > 100,
    'the fence: every GPU object the light made outside encode was made inside its three error scopes (' + dev.log.made.length + ' made; in encode only the target\'s view)',
    out.slice(0, 4).map(function (m) { return m.kind + ' ' + m.label + ' (' + m.depth + ' scopes)'; }).join(', '));
  var destroyedBefore = dev.log.destroyed;
  light.destroy();
  var left = leftOver(dev.log);
  check(dev.log.destroyed > destroyedBefore && left.length === 0, 'destroy: every texture and buffer the light made is destroyed (' + (dev.log.destroyed - destroyedBefore) + ' at its destroy)',
    left.slice(0, 4).map(function (m) { return m.kind + ' ' + m.label; }).join(', '));
  // stats
  var s = light.stats(), statsOk = function (x) { return ['passes', 'slicesPending', 'bytes', 'errors'].every(function (k) { return k in x; }); };
  check(statsOk(s), 'stats: passes, slicesPending, bytes, errors');
  check(!statsOk({ passes: 1, slicesPending: 0, errors: 0 }), 'control: stats without bytes are caught');
  await brokenApiChecks(S);
}

/**
 * The controls of apiChecks that need a broken engine (brokenEngine): each check above, run on a copy of
 * light.mjs that breaks its rule, must fail. Each runs on its own (brokenControl): one whose edit no longer
 * applies is one failed check, and the rest still run.
 */
async function brokenApiChecks(S) {
  // the fence: a bind group made after the set's scopes were popped
  await brokenControl('a bind group made outside the set\'s error scopes', async function () {
    var E1 = await brokenEngine([['    const prev = this.next;\n    this.next = nx;', '    nx.stray = d.createBindGroup({ label: \'light/stray group\', layout: st.g0, entries: [] });\n    const prev = this.next;\n    this.next = nx;']]);
    var t1 = await standInLight(E1, S), out1 = outsideScopes(t1.dev.log);
    check(out1.length >= 1 && out1.every(function (m) { return m.label === 'light/stray group'; }), 'control: a bind group made outside the set\'s error scopes is caught (one a set)',
      out1.map(function (m) { return m.label + ' (' + m.depth + ')'; }).join(', '));
  });
  // sandLight: the eye turned the other way (as it was)
  await brokenControl('sandLight with the eye turned the other way', async function () {
    var E2 = await brokenEngine([['eye = norm([-s * k, c * k, 1])', 'eye = norm([s * k, c * k, 1])']]);
    var t2 = await standInLight(E2, S), f2 = sandLightFaults(t2.light, S.sunState(t2.sc).dir, t2.sc.camera.k);
    check(f2.length === 5, 'control: sandLight with the eye turned the other way from the key is off at the five angles whose sine is not 0', f2.join('; '));
  });
  // the fence: a set whose error scope reports an error, taken all the same
  await brokenControl('an engine that does not hear its error scopes', async function () {
    var E3 = await brokenEngine([['const err = thrown || ev || eo || ei;', 'const err = thrown;']]);
    var t3 = await standInLight(E3, S), cur3 = t3.light.cur, threw3 = false;
    t3.dev.log.failNext = true;
    try { await t3.light.setSize({ w: 400, h: 860, dpr: 3, cellPx: 1.5 }); } catch (e) { threw3 = true; }
    t3.light.sandTarget();
    check(!threw3 && t3.light.cur !== cur3, 'control: an engine that does not hear its error scopes takes the failed set (the fence check sees it)');
  });
  // the swap: a set swapped in at once, not between frames
  await brokenControl('an engine that swaps a new set in at once', async function () {
    var E4 = await brokenEngine([['    if (prev) this._drop(prev, [nx, this.cur]);\n    if (!this.cur) this._swap();', '    if (prev) this._drop(prev, [nx, this.cur]);\n    this._swap();']]);
    var t4 = await standInLight(E4, S), cur4 = t4.light.cur;
    await t4.light.setSize({ w: 400, h: 860, dpr: 3, cellPx: 1.5 });
    check(t4.light.cur !== cur4, 'control: an engine that swaps a new set in as soon as it is made fails the between-frames check (the set in use changed before any frame)');
  });
  // the three frames: the scenario on the engine as it is has no fault; each broken one way is caught on its frame
  // (a broken engine whose edit no longer applies is told by its brokenControl, and left out of the check below)
  var ok3 = await threeFrames(globalThis.__lightEngine, S), b6 = null, b7 = null, b8 = null;
  await brokenControl('an engine that makes a buffer in encode', async function () {
    b6 = await threeFrames(await brokenEngine([['  encode(enc, target, pose, { now = 0, sandMoved = false, slices = 1, tile = null } = {}) {\n    this._swap();',
      '  encode(enc, target, pose, { now = 0, sandMoved = false, slices = 1, tile = null } = {}) {\n    this._swap();\n    this.device.createBuffer({ label: \'light/in encode\', size: 16, usage: 64 });']]), S);
  });
  await brokenControl('an engine that spends the whole bake at once', async function () {
    b7 = await threeFrames(await brokenEngine([['const nb = whole ? p.bakeLeft : Math.min(p.bakeLeft, left);', 'const nb = p.bakeLeft;']]), S);
  });
  await brokenControl('an engine that reads the sand at every move', async function () {
    b8 = await threeFrames(await brokenEngine([['(sandMoved && now - this.occAt >= SAND_SHADOW_MS)', 'sandMoved']]), S);
  });
  check(!ok3.first.length && !ok3.next.length && !ok3.move.length && (!b6 || b6.first.length > 0) && (!b7 || b7.next.length > 0) && (!b8 || b8.move.length > 0),
    'control: an engine that makes a buffer in encode fails the first frame\'s check, one that spends the whole bake at once the next frame\'s, one that reads the sand at every move the move\'s (the engine as it is, none)',
    JSON.stringify({ asIs: ok3, inEncode: b6 && b6.first, wholeBake: b7 && b7.next, everyMove: b8 && b8.move }));
  // destroy: one that destroys nothing
  await brokenControl('a destroy that destroys nothing', async function () {
    var E5 = await brokenEngine([['  destroy() {\n    const st = this.st;', '  destroy() {\n    return;\n    const st = this.st;']]);
    var t5 = await standInLight(E5, S);
    t5.light.destroy();
    check(leftOver(t5.dev.log).length > 10, 'control: a destroy that destroys nothing leaves ' + leftOver(t5.dev.log).length + ' textures and buffers, caught');
  });
  // the guard itself: a control whose edit no longer applies (here, text that is not in light.mjs) is one failed check
  // that names it, heard by a stand-in for check; and the suite goes on to the next line
  var heard = [];
  await brokenControl('a stand-in', function () { return brokenEngine([['no such text in light.mjs', '']]); }, function (ok, what, detail) { heard.push({ ok: ok, what: what, detail: detail }); });
  check(heard.length === 1 && heard[0].ok === false && /^control \(a stand-in\): its edit no longer applies to light\.mjs/.test(heard[0].what) && /is in light\.mjs 0 times/.test(heard[0].detail),
    'a control whose edit no longer applies to light.mjs is one failed check that names it, and the suite goes on (an edit of text not in light.mjs)', JSON.stringify(heard));
}

/* ---- the start set (B.2, "Start"; the join) ---------------------------------------------------- */
/**
 * The start set holds the composite at the step's optics; caustics and the environment come after the
 * first frame: createLight({ quality }) compiles that composite in place of the core's, and makes none of
 * its optics' other parts until a setQuality asks for them (the test page asks once its first frame is done).
 */
async function startChecks(E) {
  async function started(quality) {
    var dev = standInDevice(), light = await E.createLight({ device: dev, format: 'bgra8unorm', features: [], onError: function () {}, quality: quality });
    return { dev: dev, light: light, labels: function () { return dev.log.made.map(function (m) { return m.label; }); } };
  }
  var comps = function (list) { return list.filter(function (l) { return /^light\/composite \d+ (f32|f16)$/.test(l); }); };
  var parts = function (list) { return list.filter(function (l) { return /^light\/(env|caustic photons|caustic resolve)$/.test(l); }); };
  var bits = E.OPTICS_LEVELS.step2, want = 'light/composite ' + bits + ' f32';
  var a = await started({ optics: 'step2', precision: 'f32' }), core = await started(null);
  var la = a.labels(), lc = core.labels();
  check(comps(la).join() === want && parts(la).length === 0 && a.light.stats().quality.active === bits + ':f32' && comps(lc).join() === 'light/composite 0 f32',
    'the start set: given step 2\'s optics, the composite at those (' + want + ') in place of the core\'s, and neither the env nor the caustics\' pipelines yet; given none, the core\'s (control)',
    JSON.stringify({ given: comps(la).concat(parts(la)), none: comps(lc) }));
  await a.light.setQuality({ optics: 'step2', precision: 'f32' });
  var la2 = a.labels();
  check(comps(la2).join() === want && parts(la2).sort().join() === 'light/caustic photons,light/caustic resolve,light/env' && a.light.stats().quality.active === bits + ':f32',
    '... then a setQuality at the same optics (after the first frame) makes the env and the caustics\' pipelines, and no composite again', parts(la2).join(', '));
  var refused = null;
  try { await started({ optics: 'step2', shadowSize: 1024 }); } catch (e) { refused = String(e && e.message || e); }
  check(refused && /optics and precision only/.test(refused), '... and a start quality with more than its optics and precision is refused (the rest is setQuality\'s)', refused);
}

/* ---- the optics (A2b) on the stand-in device ------------------------------------------------- */
async function opticsChecks(E, S, C) {
  var Pose = globalThis.HourglassLight.pose;
  async function lightWith(optics) {
    var dev = standInDevice(), light = await E.createLight({ device: dev, format: 'bgra8unorm', features: [], onError: function () {} });
    var sc = S.defaultScene(), g = P.makeGeometry(1.08);
    light.setScene(sc);
    await light.setGlass(g, P.profile);
    await light.setSize({ w: 393, h: 852, dpr: 3, cellPx: 1.49 });
    light.setLights(S.sunState(sc), null, 0);
    var made0 = dev.log.made.length;
    await light.setQuality({ optics: optics, causticSpacing: 1, photonsPerSlice: 32768 });
    var pose = Pose.poseFor({ mode: 'a', geo: g, frame: true, angle: 0, base: 0, omega: 0, body: { px: 0, py: 0 }, zkNow: 1, scale: 1.49,
      home: { cx: 196, cy: 426 }, box: { w: g.AW * 1.49, h: g.AH * 1.49 }, view: { w: 393, h: 852 }, kfHold: 1, dtMs: 16 });
    var target = dev.createTexture({ label: 'light/test target', size: [1179, 2556] });
    return { dev: dev, light: light, g: g, sc: sc, pose: pose, target: target, madeQ: dev.log.made.slice(made0) };
  }
  function frame(t, now, slices, pose, sandMoved) {
    var enc = standInEncoder(t.dev);
    t.light.encode(enc, t.target, pose || t.pose, { now: now, sandMoved: !!sandMoved, slices: slices });
    return enc.rec;
  }
  var labels = function (rec) { return rec.passes.map(function (p) { return p.label; }); };
  var A = await lightWith('all');
  var madeL = A.madeQ.map(function (m) { return m.label; });
  var want = ['light/env module', 'light/env', 'light/caustic photons module', 'light/caustic resolve module', 'light/caustic photons', 'light/caustic resolve',
    'light/caustic sums', 'light/caustics A0', 'light/caustics A1', 'light/caustics B0', 'light/caustics B1', 'light/caustic photons A group', 'light/composite group 0'];
  var lack = want.filter(function (l) { return madeL.indexOf(l) < 0; });
  check(lack.length === 0 && A.madeQ.every(function (m) { return /^light\//.test(m.label || ''); }) && A.madeQ.every(function (m) { return !m.encoding; }),
    'every optic asked for: the env\'s pipeline, the caustics\' two pipelines, their sums and four textures, made once outside a frame, labelled; the composite\'s groups made again with them', lack.join(', '));
  // the first frame: the set in use's env with its four mips (the glass's caustics wait for it to settle)
  var r0 = frame(A, 0, 1, null, true), l0 = labels(r0);
  var envOk = l0.indexOf('light/env A') >= 0 && [1, 2, 3, 4].every(function (i) { return l0.indexOf('light/env mip A ' + i) > l0.indexOf('light/env A'); }) && !l0.some(function (k) { return /caustic/.test(k); });
  // B's bake comes in, nothing of the caustics until the glass has rested 150 ms
  var r1 = frame(A, 50, 64), r2 = frame(A, 100, 64);
  var quiet = !labels(r1).concat(labels(r2)).some(function (k) { return /caustic/.test(k); });
  var jb = A.light._causticJob(0, A.pose), seq = [], now = 150, levelAt = [];
  for (var i = 0; i < jb.S + 2; i++, now += 16) { seq.push(frame(A, now, 1)); levelAt.push(A.light.stats().caustics[0].level); }
  var photonsAt = seq.map(function (r) { return r.passes.filter(function (p) { return p.label === 'light/caustic photons A'; }).reduce(function (a, p) { return a + p.dispatch[0][1]; }, 0); });
  var resolveAt = seq.map(function (r) { return labels(r).indexOf('light/caustic resolve A') >= 0; });
  var lastP = photonsAt.reduce(function (a, n, k) { return n ? k : a; }, -1);
  var sliced = photonsAt.slice(0, jb.S).every(function (n) { return n === 1; }) && photonsAt.reduce(function (a, b) { return a + b; }, 0) === jb.S &&
    seq[0].clears === 1 && resolveAt.indexOf(true) === lastP && resolveAt.lastIndexOf(true) === lastP && seq[0].passes[seq[0].passes.length - 1].label === 'light/composite';
  var st = A.light.stats().caustics[0], ins = A.light.inspect(), own = A.light.per.map(function (p) { return p.caus; });
  var insOk = function (x) {
    return x.caustics.length === 2 && x.caustics.every(function (c, i) { return c.made === !!own[i].made && c.front === own[i].front && JSON.stringify(c.frame) === JSON.stringify(own[i].frame); }) &&
      x.caustics[0].made && x.glass === A.light.glassRec && x.causticTextures && x.causticSums;
  };
  check(insOk(ins), 'inspect(): per light set the caustics\' state (made, the newer texture, the atlas\'s frame) and the glass\'s record, as the light holds them, beside its sums and textures');
  check(!insOk(Object.assign({}, ins, { caustics: [Object.assign({}, ins.caustics[0], { front: 1 - ins.caustics[0].front }), ins.caustics[1]] })), 'control: the other caustic texture named as the newer is caught');
  check(envOk && quiet && sliced && st.made && levelAt[lastP] === 0 && jb.S > 1,
    'the work the optics add: the env of the set in use on its first frame (the map and 4 mips); the caustics only once the glass has rested 150 ms, then one photon slice a frame within a budget of one (' +
    jb.S + ' slices, the sums cleared at the first), resolved into the set\'s newer texture after the last, shown from strength 0', 'env ' + envOk + ', quiet ' + quiet + ', slices ' + JSON.stringify(photonsAt) + ', resolve ' + JSON.stringify(resolveAt) + ', made ' + st.made + ' level ' + st.level);
  // the fade in over 400 ms, the uniforms where the WGSL reads them
  var tDone = 150 + 16 * lastP;
  frame(A, tDone + 200, 0); var half = A.light.stats().caustics[0].level;
  frame(A, tDone + 400, 0); var whole = A.light.stats().caustics[0].level;
  now = tDone + 400;
  var F = A.dev.log.frame, L0 = C.LIGHTS_AT, fr = A.light.stats().caustics[0].frame;
  var near = function (a, b) { return Math.abs(a - b) <= 1e-5 * Math.max(1, Math.abs(b)); };
  var uni = near(F[L0 + C.LIGHT_AT.ca0], fr.x0) && near(F[L0 + C.LIGHT_AT.ca0 + 1], fr.tau) && F[L0 + C.LIGHT_AT.ca0 + 2] === fr.W && F[L0 + C.LIGHT_AT.ca1 + 1] === fr.Rt &&
    F[L0 + C.LIGHT_AT.ca1 + 3] === 1 && near(F[L0 + C.LIGHT_AT.ca2], 1) && F[L0 + C.LIGHT_AT.ca2 + 1] === 1 && F[L0 + C.LIGHT_AT.env] === 1;
  check(Math.abs(half - 0.5) < 0.05 && whole === 1 && uni, 'the caustics fade in over 400 ms (half way ' + fmt(half) + ', then whole); their atlas, strength and share, and the env\'s, written where the WGSL reads them', 'uniforms ' + uni);
  // a move: out over 150 ms, no slices while it moves; at rest again, a new job
  var mv = JSON.parse(JSON.stringify(A.pose)), lv = [], busy = false, t0 = now;
  for (var j = 1; j <= 12; j++) { mv.glass.theta += 0.02; var rm = frame(A, t0 + 16 * j, 4, mv); lv.push(A.light.stats().caustics[0].level); busy = busy || labels(rm).some(function (k) { return /caustic/.test(k); }); }
  var still = [], tr = t0 + 16 * 12;
  for (var k2 = 1; k2 <= 14; k2++) still.push(labels(frame(A, tr + 16 * k2, 64, mv)).some(function (k) { return /caustic photons/.test(k); }));
  check(!busy && lv[9] === 0 && lv[8] > 0 && lv[0] > 0.8 && still.indexOf(true) === 9,
    'a move: the caustics go out over 150 ms (' + lv.slice(0, 10).map(fmt).join(', ') + ') and none is made while the glass moves; at rest again a new job starts once it has rested 150 ms', JSON.stringify(still));
  // the sand flowing: a refresh at most every 2 s, cross-faded from the older texture to the newer
  var tq = tr + 16 * 14 + 2500, cs0 = A.light.stats().caustics[0].frame;
  frame(A, tq, 64, mv, true);
  var mix0 = A.light.stats().caustics[0].mix, lvl0 = A.light.stats().caustics[0].level;
  frame(A, tq + 200, 0, mv);
  var mix1 = A.light.stats().caustics[0].mix;
  check(mix0 === 0 && lvl0 === 1 && Math.abs(mix1 - 0.5) < 0.05 && JSON.stringify(A.light.stats().caustics[0].frame) === JSON.stringify(cs0),
    'the sand flowing: its caustics made again (2 s after the last) and cross-faded from the older texture to the newer (share 0, then ' + fmt(mix1) + ' 200 ms on), the strength whole, the same atlas');
  // control: without the CAUSTICS bit nothing of it is made or due
  var N = await lightWith(C.OPTICS_LEVELS.step3 & ~C.OPTICS.CAUSTICS);
  frame(N, 0, 1, null, true);
  var nseq = [];
  for (var n = 0; n < 8; n++) nseq.push(frame(N, 150 + 16 * n, 4));
  var nlab = nseq.map(labels).reduce(function (a, b) { return a.concat(b); }, []);
  check(!nlab.some(function (k) { return /caustic/.test(k); }) && !N.madeQ.some(function (m) { return /caustic/.test(m.label); }) && !N.light.stats().caustics[0].made,
    'control: without the CAUSTICS bit no caustic pipeline, sums or slice is made, and none is shown');
  // the caustics' job: its photons cover the glass's box across the light; its atlas holds the box's straight shadow
  (function () {
    function covers(job, pose) {
      var d = job.data, o = [d[0], d[1], d[2]], eu = [d[4], d[5], d[6]], ev = [d[8], d[9], d[10]], L = [d[12], d[13], d[14]], h = job.h, fr = job.frame, out = [];
      var dot = function (a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; };
      var g = A.light.glassRec;
      [-1, 1].forEach(function (sx) { [-1, 1].forEach(function (sy) { [-1, 1].forEach(function (sz) {
        var P3 = Pose.glassToRoom(pose, [sx * g.rMax, sy * g.outerY, sz * g.rMax]), q = [P3[0] - o[0], P3[1] - o[1], P3[2] - o[2]];
        var u = dot(q, eu) / (h * h), v = dot(q, ev) / (h * h);
        if (u < 0 || u > d[7] || v < 0 || v > d[11]) out.push('grid ' + [sx, sy, sz]);
        // its straight shadow on the table (y = yt, behind the front edge) or else the wall
        var tt = (P3[1] - fr.yt) / L[1], z = P3[2] - tt * L[2], x = P3[0] - tt * L[0], s, r;
        if (L[1] > 0 && z >= fr.zw) { s = (x - fr.x0) / fr.tau; r = (fr.zf - z) / fr.tau; }
        else { var tw = (P3[2] - fr.zw) / L[2]; s = (P3[0] - tw * L[0] - fr.x0) / fr.tau; r = fr.Rt + (P3[1] - tw * L[1] - fr.yt) / fr.tau; }
        if (s < 0 || s > fr.W || r < 0 || r > fr.H) out.push('atlas ' + [sx, sy, sz]);
      }); }); });
      return out;
    }
    var j0 = A.light._causticJob(0, A.pose), f0 = covers(j0, A.pose);
    var far = JSON.parse(JSON.stringify(A.pose)); far.glass.x += 180;
    var f1 = covers(j0, far);
    check(f0.length === 0 && j0.frame.tau >= 1 && j0.frame.W <= E.CAUSTIC_TEX && j0.frame.H <= E.CAUSTIC_TEX,
      'the caustics\' job: its photon grid covers the glass\'s box across the light, its atlas (texel ' + fmt(j0.frame.tau) + ' cells, ' + j0.frame.W + ' x ' + j0.frame.H + ') the box\'s straight shadow on the table and the wall', f0.join(', '));
    check(f1.length > 0, 'control: that job does not cover the glass moved 180 cells along the table', f1.slice(0, 3).join(', '));
  })();
}

/* ---- the hosts (the still renderer, the test page) read nothing of the light but its API ------------ */
var LIGHT_API = ['setScene', 'setGlass', 'setLights', 'setQuality', 'setSize', 'setInputs', 'sandTarget', 'sandLight', 'encode', 'bench', 'stats', 'inspect', 'rebuild', 'destroy', 'build', 'kind'];
/** The names a host's code reads off its light that are not the light's API (comments and strings left out). */
function hostPeeks(text) {
  var out = [];
  text.split('\n').forEach(function (line, i) {
    var code = line.replace(/\/\/.*$/, '').replace(/^\s*\*.*$/, '').replace(/\/\*.*?\*\//g, '').replace(/'(?:[^'\\]|\\.)*'|"(?:[^"\\]|\\.)*"|`(?:[^`\\]|\\.)*`/g, "''");
    var re = /(^|[^.\w$])light\.([A-Za-z_$][\w$]*)/g, m;
    while ((m = re.exec(code))) if (LIGHT_API.indexOf(m[2]) < 0) out.push((i + 1) + ' light.' + m[2]);
  });
  return out;
}
function hostChecks() {
  var files = ['lab/light/stills.mjs', 'lab/light/test.mjs', 'lab/light/host-web.mjs', 'lab/light/test-gpu.mjs', 'lab/light/measure.mjs', 'lab/light/sand3d-fps.mjs'], peeks = [];
  files.forEach(function (f) { hostPeeks(fs.readFileSync(path.join(ROOT, f), 'utf8')).forEach(function (x) { peeks.push(f + ':' + x); }); });
  check(peeks.length === 0, 'the hosts (' + files.map(function (f) { return path.basename(f); }).join(', ') + ') read nothing of the light but its API (B.2; the caustics\' state and the glass\'s record through inspect())', peeks.join(', '));
  var was = 'const ins = light.inspect(), cs = light.per && light.per[0] && light.per[0].caus, fr = cs && cs.frame;\nconst rec = light.glassRec, Pr = self.HourglassLight.profile;\n';
  var wasPeeks = hostPeeks(was).map(function (x) { return x.split(' ')[1]; });
  check(wasPeeks.indexOf('light.per') >= 0 && wasPeeks.indexOf('light.glassRec') >= 0, 'control: the still renderer as it was (light.per[0].caus, light.glassRec) is caught', hostPeeks(was).join(', '));
}

/* ---- every call inlined (SwiftShader compiles a shader so at its first draw) --------------------- */
function inlinedSize(code, entry) {
  var src = code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, ''), fns = {}, re = /fn\s+([A-Za-z_]\w*)\s*\(/g, m;
  while ((m = re.exec(src))) {
    var i = src.indexOf('{', m.index), depth = 0, j = i;
    for (; j < src.length; j++) { if (src[j] === '{') depth++; else if (src[j] === '}') { depth--; if (!depth) break; } }
    fns[m[1]] = src.slice(i + 1, j);
  }
  var memo = {};
  function size(name, stack) {
    if (memo[name] !== undefined) return memo[name];
    if (stack.indexOf(name) >= 0) return 0;
    var body = fns[name], total = (body.match(/;/g) || []).length;
    Object.keys(fns).forEach(function (callee) {
      if (callee === name) return;
      var n = (body.match(new RegExp('\\b' + callee + '\\s*\\(', 'g')) || []).length;
      if (n) total += n * size(callee, stack.concat(name));
    });
    memo[name] = total;
    return total;
  }
  return size(entry, []);
}
function inlineChecks(E) {
  // the composite once grew to about 50,000 statements inlined and its first draw lost the device in software; the
  // core's 8,700 drew in 13 s. Every pipeline is held under 8,000: a heavy function is called from one place.
  var BUDGET = 8000, entries = { composite: 'fsComposite', shadowRaw: 'fsShadowRaw', bake: 'fsBake', env: 'fsEnv', causticPhoton: 'csPhoton', causticResolve: 'fsCausticResolve' };
  var sizes = {};
  Object.keys(entries).forEach(function (k) { sizes[k] = inlinedSize(E.wgslFor(k), entries[k]); });
  check(Object.keys(sizes).every(function (k) { return sizes[k] > 0 && sizes[k] <= BUDGET; }),
    'every pipeline\'s WGSL inlined whole stays under ' + BUDGET + ' statements (' + Object.keys(sizes).map(function (k) { return k + ' ' + sizes[k]; }).join(', ') + ')');
  var three = E.wgslFor('composite').replace('let e = shadeSet(r, s, fp);', 'let e = shadeSet(r, s, fp) + shadeSet(r, 1u, fp) + shadeSet(r, 0u, fp);');
  var big = inlinedSize(three, 'fsComposite');
  check(three !== E.wgslFor('composite') && big > BUDGET, 'control: a composite that calls shadeSet in three places, as it once did, is over it (' + big + ')');
}

/* ---- WGSL's reserved words (a browser refuses a module that names one; Node finds it first) ------- */
var WGSL_RESERVED = ('NULL Self abstract active alignas alignof as asm asm_fragment async attribute auto await become binding_array cast catch ' +
  'class co_await co_return co_yield coherent column_major common compile compile_fragment concept const_cast consteval constexpr constinit ' +
  'crate debugger decltype delete demote demote_to_helper do dynamic_cast enum explicit export extends extern external fallthrough filter ' +
  'final finally friend from fxgroup get goto groupshared highp impl implements import inline instanceof interface layout lowp macro ' +
  'macro_rules match mediump meta mod module move mut mutable namespace new nil noexcept noinline nointerpolation noperspective null nullptr ' +
  'of operator package packoffset partition pass patch pixelfragment precise precision premerge priv protected pub public readonly ref ' +
  'regardless register reinterpret_cast require resource restrict self set shared sizeof smooth snorm static static_assert static_cast std ' +
  'subroutine super target template this thread_local throw trait try type typedef typeid typename typeof union unless unorm unsafe unsized ' +
  'use using varying virtual volatile wgsl where with writeonly yield').split(' ');
function reservedIn(code) {
  var src = code.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, ''), set = {}, found = {}, m, re = /[A-Za-z_][A-Za-z0-9_]*/g;
  WGSL_RESERVED.forEach(function (w) { set[w] = true; });
  while ((m = re.exec(src))) if (set[m[0]] === true) found[m[0]] = (found[m[0]] || 0) + 1;
  return found;
}
function reservedChecks(E) {
  var hits = [];
  E.PIPELINE_KINDS.forEach(function (k) { var f = reservedIn(E.wgslFor(k)); if (Object.keys(f).length) hits.push(k + ' ' + JSON.stringify(f)); });
  var f16 = reservedIn(E.wgslFor('composite', true));
  if (Object.keys(f16).length) hits.push('composite f16 ' + JSON.stringify(f16));
  check(hits.length === 0, 'no pipeline\'s WGSL names one of WGSL\'s reserved words (' + E.PIPELINE_KINDS.length + ' pipelines and the f16 composite; comments aside)', hits.join('; '));
  var named = E.wgslFor('shadowRaw').replace('L.mirror = c.y > 0.5;', 'L.mirror = c.y > 0.5; let smooth = 1.0;');
  var caught = reservedIn(named);
  check(named !== E.wgslFor('shadowRaw') && caught.smooth === 1, 'control: a field named smooth (a browser refused it once) is caught', JSON.stringify(caught));
}

/* ---- the still renderer's pure parts ---------------------------------------------------------- */
async function stillChecks(S) {
  var url = function (f) { return require('url').pathToFileURL(path.join(ROOT, 'lab', 'light', f)).href; };
  var SS = await import(url('still-scene.mjs')), PNG = await import(url('png.mjs'));
  var dir = path.join(ROOT, 'lab', 'light', 'scenes'), names = fs.readdirSync(dir).filter(function (f) { return /\.json$/.test(f); });
  var bad = [];
  names.forEach(function (f) {
    var s = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), p = SS.stillProblems(s);
    if (p.length || s.name + '.json' !== f) { bad.push(f + ': ' + p.join('; ')); return; }
    var r = SS.resolveStill(s);
    if (!(r.size.w > 0 && r.quality.optics && r.lights.a.v === 1 && /^#[0-9a-f]{6}$/i.test(r.edge) && S.sceneProblems(r.scene).length === 0)) bad.push(f + ': not made whole');
  });
  check(names.length >= 3 && bad.length === 0, 'the stills in lab/light/scenes/ (' + names.join(', ') + ') pass, are named as their files, and are made whole (every default, the scene merged and checked, the light states made)', bad.join(' | '));
  var broken = [
    { v: 2, name: 'a' }, { v: 1, name: 'a b' }, { v: 1, name: 'a', size: { w: 5, h: 900 } }, { v: 1, name: 'a', edge: 'red' },
    { v: 1, name: 'a', sand: { name: '../x' } }, { v: 1, name: 'a', light: { kind: 'lamp' } }, { v: 1, name: 'a', pose: { mode: 'd' } },
    { v: 1, name: 'a', scene: { finish: 'teak' } }, { v: 1, name: 'a', fade: { light: { kind: 'moon' }, mix: 2 } }, { v: 1, name: 'a', render: { band: 0 } },
    { v: 1, name: 'a', light: { kind: 'sun', veil: 3 } }, { v: 1, name: 'a', sandColor: [1, 2, 3] }
  ];
  var through = broken.filter(function (s) { return SS.stillProblems(s).length === 0; });
  check(through.length === 0, 'control: twelve broken stills are each refused, with a reason', through.map(JSON.stringify).join(' | '));
  // the edge rule's rows (the composite's: fc.y within dpr of either end) and the metrics that read them
  var rows3 = SS.edgeRows(2556, 3), comp = fs.readFileSync(path.join(ROOT, 'lab', 'light', 'engine', 'wgsl', 'composite.mjs'), 'utf8');
  var W = 40, H = 30, img = new Uint8Array(W * H * 4).fill(200), mask = new Uint8Array(W * H * 4);
  SS.edgeRows(H, 2).forEach(function (y) { for (var x = 0; x < W; x++) img.set([236, 233, 226, 255], 4 * (y * W + x)); });
  for (var p2 = 0; p2 < W * H; p2++) img[4 * p2 + 3] = 255;
  for (var y = 10; y < 20; y++) for (var x = 10; x < 30; x++) { mask[4 * (y * W + x)] = 255; if (x >= 20) mask[4 * (y * W + x) + 2] = 255; img[4 * (y * W + x)] = 100; }
  var mt = SS.stillMetrics(img, W, H, { edge: '#ece9e2', dpr: 2, mask: mask, band: 2 });
  check(JSON.stringify(rows3) === '[0,1,2,2553,2554,2555]' && /fromEdge < dpr\.y/.test(comp) && mt.edge.wrong === 0 && mt.edge.px === 4 * W &&
    mt.regions.glass.px === 200 && mt.regions.card.px === 100 && mt.regions.glass.mean[0] === 100 && mt.regions.room.px === W * H - 200,
    'a still\'s metrics: the edge rule\'s exact rows as the composite has them (3 each end at dpr 3), the pixels there that are not the edge, the regions by the mask (glass, card, part, room) with their means');
  img[0] = 0;
  check(SS.stillMetrics(img, W, H, { edge: '#ece9e2', dpr: 2, mask: mask }).edge.wrong === 1, 'control: one pixel of those rows off the edge colour is counted');
  // the sand's mean colour, off a premultiplied, encoded layer
  var lay = new Uint8Array(4 * 4); lay.set([107, 88, 60, 128, 214, 176, 120, 255, 0, 0, 0, 0, 0, 0, 0, 0]);
  var mc = SS.meanSandColor(lay), dec = function (v) { return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  var wantC = [214, 176, 120].map(function (v, i) { return (dec(Math.min(1, [107, 88, 60][i] / 128)) * 128 / 255 + dec(v / 255)) / (128 / 255 + 1); });
  var meanOk = function (c) { return !!c && c.every(function (v, i) { return Math.abs(v - wantC[i]) < 1e-12; }); };
  check(meanOk(mc) && SS.meanSandColor(new Uint8Array(8)) === null,
    'the sand\'s mean colour: each covered texel\'s own colour (rgb over alpha) decoded, weighted by its cover; none for an empty layer');
  // control: the premultiplied bytes decoded as they are (not over their alpha), or every texel counted alike
  var asIs = [0, 1, 2].map(function (k) { return (dec([107, 88, 60][k] / 255) * 128 / 255 + dec([214, 176, 120][k] / 255)) / (128 / 255 + 1); });
  var alike = [0, 1, 2].map(function (k) { return (dec(Math.min(1, [107, 88, 60][k] / 128)) + dec([214, 176, 120][k] / 255)) / 2; });
  check(!meanOk(asIs) && !meanOk(alike), 'control: the layer\'s bytes decoded as they are (premultiplied), and a mean that counts every texel alike, are not it');
  // the still's dither (resolveStill, for the gradient check's control): on unless a still says false
  var dz = { v: 1, name: 'd' };
  check(SS.resolveStill(dz).dither === true && SS.resolveStill(Object.assign({}, dz, { dither: false })).dither === false &&
    SS.stillProblems(Object.assign({}, dz, { dither: 'no' })).length === 1, 'a still is drawn with the dither unless it says dither: false (the gradient check\'s control); dither: \'no\' is refused');
  // the PNGs: what png.mjs writes, zlib reads back to the same bytes; it reads every row filter (A1's sand layers come so)
  var zlib = require('zlib'), w = 7, h = 5, rgba = new Uint8Array(w * h * 4);
  for (var q = 0; q < rgba.length; q++) rgba[q] = (q * 37 + (q >> 3) * 11) & 255;
  var enc = await PNG.encodePNG(w, h, rgba, { Still: 'test' });
  var idat = null, dv = new DataView(enc.buffer, enc.byteOffset, enc.byteLength);
  for (var at = 8; at + 12 <= enc.length; at += 12 + dv.getUint32(at)) {
    if (String.fromCharCode.apply(null, enc.subarray(at + 4, at + 8)) === 'IDAT') idat = enc.subarray(at + 8, at + 8 + dv.getUint32(at));
  }
  var raw = zlib.inflateSync(Buffer.from(idat)), back = new Uint8Array(w * h * 4);
  for (var yy = 0; yy < h; yy++) back.set(raw.subarray(yy * (w * 4 + 1) + 1, (yy + 1) * (w * 4 + 1)), yy * w * 4);
  var filt = Buffer.alloc((w * 4 + 1) * h);
  for (var y2 = 0; y2 < h; y2++) {
    var f = y2 % 5; filt[y2 * (w * 4 + 1)] = f;
    for (var x2 = 0; x2 < w * 4; x2++) {
      var o = y2 * w * 4 + x2, a = x2 >= 4 ? rgba[o - 4] : 0, b = y2 ? rgba[o - w * 4] : 0, c = x2 >= 4 && y2 ? rgba[o - w * 4 - 4] : 0, pr;
      if (f === 0) pr = 0; else if (f === 1) pr = a; else if (f === 2) pr = b; else if (f === 3) pr = (a + b) >> 1;
      else { var pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); pr = pa <= pb && pa <= pc ? a : (pb <= pc ? b : c); }
      filt[y2 * (w * 4 + 1) + 1 + x2] = (rgba[o] - pr) & 255;
    }
  }
  var crc = function (bytes) { return PNG.crc32(bytes); };
  function chunk(type, data) {
    var t = Buffer.concat([Buffer.from(type, 'latin1'), data]), len = Buffer.alloc(4), c4 = Buffer.alloc(4);
    len.writeUInt32BE(data.length, 0); c4.writeUInt32BE(crc(new Uint8Array(t)), 0);
    return Buffer.concat([len, t, c4]);
  }
  var ihdr = Buffer.alloc(13); ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4); ihdr[8] = 8; ihdr[9] = 6;
  var png5 = Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(filt)), chunk('IEND', Buffer.alloc(0))]);
  var d5 = await PNG.decodePNG(new Uint8Array(png5)), dme = await PNG.decodePNG(enc);
  var same = function (x, y) { if (x.length !== y.length) return false; for (var i2 = 0; i2 < x.length; i2++) if (x[i2] !== y[i2]) return false; return true; };
  check(same(back, rgba) && same(d5.rgba, rgba) && same(dme.rgba, rgba) && dme.texts.Still === 'test' && d5.w === w && d5.h === h,
    'png.mjs: what it writes is the same bytes to zlib, with its text; it reads back its own and a PNG with every row filter (0-4), byte for byte');
  var hurt = new Uint8Array(enc); hurt[hurt.length - 20] ^= 1;
  var refused = false;
  try { await PNG.decodePNG(hurt); } catch (e) { refused = /CRC/.test(e.message); }
  check(refused, 'control: a PNG with one bit changed is refused by its CRC');
}

/* ---- A3/A4: the stills' metrics, their comparison, the stills' tool --------------------------- */
async function metricChecks() {
  var SS = await import(require('url').pathToFileURL(path.join(ROOT, 'lab', 'light', 'still-scene.mjs')).href);
  // CIEDE2000: Sharma, Wu and Dalal (2005), table 1, pairs 1, 2, 7, 17, 25, 26, 27, 34
  var pairs = [[[50, 2.6772, -79.7751], [50, 0, -82.7485], 2.0425], [[50, 3.1571, -77.2803], [50, 0, -82.7485], 2.8615],
    [[50, 0, 0], [50, -1, 2], 2.3669], [[50, 2.5, 0], [73, 25, -18], 27.1492], [[60.2574, -34.0099, 36.2677], [60.4626, -34.1751, 39.4387], 1.2644],
    [[63.0109, -31.0961, -5.8663], [62.8187, -29.7946, -4.0864], 1.2630], [[61.2901, 3.7196, -5.3901], [61.4292, 2.2480, -4.9620], 1.8731],
    [[2.0776, 0.0795, -1.1350], [0.9033, -0.0636, -0.5514], 0.9082]];
  var off = pairs.filter(function (q) { return Math.abs(SS.deltaE2000(q[0], q[1]) - q[2]) > 5e-5 || Math.abs(SS.deltaE2000(q[1], q[0]) - q[2]) > 5e-5; });
  check(off.length === 0, 'CIEDE2000 gives Sharma, Wu and Dalal\'s values for eight of their pairs to 4 decimals, both ways round', JSON.stringify(off));
  var e76 = function (a, b) { return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]); };
  check(Math.abs(e76(pairs[0][0], pairs[0][1]) - pairs[0][2]) > 1, 'control: the plain distance in CIELAB (ΔE 1976) misses pair 1 by ' + fmt(e76(pairs[0][0], pairs[0][1]) - pairs[0][2]));
  var white = SS.linearToLab([1, 1, 1]), grey = SS.linearToLab([0.18, 0.18, 0.18]), red = SS.linearToLab([1, 0, 0]);
  check(Math.abs(white[0] - 100) < 1e-4 && Math.hypot(white[1], white[2]) < 1e-3 && Math.abs(grey[0] - 49.496) < 0.01 && Math.hypot(grey[1], grey[2]) < 1e-3 &&
    Math.abs(red[0] - 53.24) < 0.01 && Math.abs(red[1] - 80.09) < 0.02 && Math.abs(red[2] - 67.20) < 0.02,
    'CIELAB of linear sRGB (D65): white (100, 0, 0), 18 % grey L 49.50 and neutral, the red primary (53.24, 80.09, 67.20)', JSON.stringify([white, grey, red].map(function (v) { return v.map(fmt); })));
  var greyEnc = SS.linearToLab([0.461, 0.461, 0.461]);
  check(Math.abs(greyEnc[0] - 49.496) > 20, 'control: 18 % grey given as its encoded value (0.461) is not L 49.50 (L ' + fmt(greyEnc[0]) + ')');
  // a still's pixels: the NaN marks (black, but not in the edge rows), the regions' CIELAB, the shadow off the terms
  var W = 40, H = 30, dpr = 2, img = new Uint8Array(W * H * 4).fill(200), mask = new Uint8Array(W * H * 4), terms = new Uint8Array(W * H * 4);
  for (var p = 0; p < W * H; p++) { img[4 * p + 3] = 255; terms[4 * p] = 255; terms[4 * p + 2] = 64; }
  SS.edgeRows(H, dpr).forEach(function (y) { for (var x = 0; x < W; x++) img.set([0, 0, 0, 255], 4 * (y * W + x)); });
  img.set([0, 0, 0, 0], 4 * (2 * W + 7));
  for (var y = 10; y < 14; y++) for (var x = 20; x < 26; x++) terms[4 * (y * W + x)] = 40;
  for (var y2 = 0; y2 < 3; y2++) for (var x2 = 0; x2 < W; x2++) terms.set([255, 0, 255, 255], 4 * ((27 + y2) * W + x2));
  var m = SS.stillMetrics(img, W, H, { edge: '#000000', dpr: dpr, mask: mask, terms: { rgba: terms, w: W, h: H, dpr: dpr }, band: 2 });
  var grey200 = SS.linearToLab([0, 0, 0].map(function () { var c = 200 / 255; return Math.pow((c + 0.055) / 1.055, 2.4); }));
  check(m.nan === 1 && m.edge.wrong === 0 && m.shadow.px === 24 && m.shadow.cx === 11.5 && m.shadow.cy === 6 && Math.abs(m.shadow.sx - Math.sqrt(35 / 12) / 2) < 1e-3 &&
    Math.abs(m.shadow.sy - Math.sqrt(1.25) / 2) < 1e-3 && SS.deltaE2000(m.regions.roomMiddle.lab, grey200) < 1e-3,
    'a still\'s metrics: a pixel the raw composite marked (alpha 0: a NaN met) counted, the black edge rows not; the shadow (the terms\' r below one half, past the room left out): 24 px, centroid (11.5, 6) and spread, CSS px; a region\'s CIELAB', JSON.stringify({ nan: m.nan, shadow: m.shadow }));
  var t2 = terms.slice(); for (var y3 = 10; y3 < 14; y3++) for (var x3 = 20; x3 < 26; x3++) { t2[4 * (y3 * W + x3)] = 255; t2[4 * (y3 * W + x3 + 0)] = 255; }
  for (var y4 = 10; y4 < 14; y4++) for (var x4 = 23; x4 < 29; x4++) t2[4 * (y4 * W + x4)] = 40;
  var m2 = SS.stillMetrics(img, W, H, { edge: '#000000', dpr: dpr, mask: mask, terms: { rgba: t2, w: W, h: H, dpr: dpr }, band: 2 });
  check(m2.shadow.px === 24 && Math.abs(m2.shadow.cx - 13) < 1e-9, 'control: the shadow moved 3 device px moves its centroid 1.5 CSS px', JSON.stringify(m2.shadow));
  // the silhouette: a sphere's table seen by the oblique camera reaches sqrt(rho^2 - v^2 / (1 + k^2)) at a height v
  var rho = 95, N = 1024, rows = new Float32Array(N), kObl = 0.15;
  for (var i = 0; i < N; i++) { var yy = i / (N - 1) * rho; rows[i] = Math.sqrt(Math.max(0, rho * rho - yy * yy)); }
  var outerAt = function (v) { return Pr.at(rows, 0, rho, v); };
  var pose = { camera: { cx: 196.5, cy: 426, s: 1.4922, roll: 0 }, glass: { x: 0, y: 0, theta: 0, k: 1 } };
  var want = SS.silhouetteRows(outerAt, rho, kObl, pose, 3);
  var worstS = 0, worstNaive = 0;
  want.forEach(function (r) {
    var v = (pose.camera.cy - (r.y + 0.5) / 3) / pose.camera.s, x = Math.sqrt(rho * rho - v * v / (1 + kObl * kObl)), xn = Math.sqrt(rho * rho - v * v);
    worstS = Math.max(worstS, Math.abs(r.right - (pose.camera.cx + pose.camera.s * x)), Math.abs(r.left - (pose.camera.cx - pose.camera.s * x)));
    worstNaive = Math.max(worstNaive, Math.abs(r.right - (pose.camera.cx + pose.camera.s * xn)));
  });
  check(want.length === 10 && worstS < 0.01, 'the silhouette worked out at ten heights: a sphere\'s table, seen by the oblique camera, reaches the sphere\'s own outline within ' + fmt(worstS) + ' CSS px (its table\'s rows, 1024)');
  check(worstNaive > 0.5, 'control: the outline without the camera\'s obliqueness (sqrt(rho^2 - v^2)) is off by ' + fmt(worstNaive) + ' CSS px');
  check(SS.silhouetteRows(outerAt, rho, kObl, { camera: { cx: 0, cy: 0, s: 1, roll: 0.5 }, glass: { x: 0, y: 0, theta: 0, k: 1 } }, 3) === null &&
    SS.silhouetteRows(outerAt, rho, kObl, { camera: { cx: 0, cy: 0, s: 1, roll: 0 }, glass: { x: 0, y: 0, theta: 1, k: 1 } }, 3) === null,
    'the silhouette is worked out for an upright glass only (no roll, no turn): none for the others');
  // measured off a mask: pixels whose centres lie inside the outline
  var MW = 1179, MH = 2556, mk = new Uint8Array(MW * MH * 4);
  want.forEach(function (r) { for (var x5 = 0; x5 < MW; x5++) { var cx = (x5 + 0.5) / 3; if (cx > r.left && cx < r.right) mk[4 * (r.y * MW + x5)] = 255; } });
  var meas = SS.silhouetteMeasured(mk, MW, MH, 3, want);
  var shifted = new Uint8Array(mk.length); shifted.set(mk.subarray(0, mk.length - 8), 8);
  var meas2 = SS.silhouetteMeasured(shifted, MW, MH, 3, want);
  check(meas.rows.length === 10 && meas.worst <= 0.5 / 3 + 1e-9, 'the silhouette measured off a mask that covers the pixels inside the outline: within half a device pixel (' + meas.worst + ' CSS px)');
  check(meas2.worst > 0.5, 'control: the mask 2 device px to the right is caught (' + meas2.worst + ' CSS px, over the 0.5 allowed)');
  // a frame whose width in device px is not the CSS width times the DPR (393 CSS px at DPR 0.5 drawn 197 px wide, as Math.round
  // makes it; here 205, to show it plainly): the composite's own ratio across is the one to measure at
  var dX = 205 / 393, dY = 0.5, want5 = SS.silhouetteRows(outerAt, rho, kObl, pose, { x: dX, y: dY }), mk5 = new Uint8Array(205 * 426 * 4);
  want5.forEach(function (r) { for (var x7 = 0; x7 < 205; x7++) { var cx7 = (x7 + 0.5) / dX; if (cx7 > r.left && cx7 < r.right) mk5[4 * (r.y * 205 + x7)] = 255; } });
  var own = SS.silhouetteMeasured(mk5, 205, 426, { x: dX, y: dY }, want5), nominal = SS.silhouetteMeasured(mk5, 205, 426, 0.5, want5);
  check(own.worst <= 0.5 / dX + 1e-9, 'the silhouette of a frame not drawn at its nominal DPR across is measured at the composite\'s own ratio (' + own.worst + ' CSS px)');
  check(nominal.worst > 2, 'control: measured at the nominal DPR it is off by ' + nominal.worst + ' CSS px');
  // the caustics' atlas
  var fr = { W: 4, H: 3, tau: 2, x0: -4, Rt: 2, zf: 100, yt: -50 }, share = new Float64Array([0, 0.5, -0.25, 0, 0, 0, 0, 0, 0, 1.5, -0.5, 0.25]);
  var co = SS.causticOf(share, fr);
  var atlasOk = function (c) { return c.peak === 1.5 && c.at.on === 'wall' && c.at.x === -1 && c.at.y === -49 && c.gain === 9 && c.loss === 3; };
  check(atlasOk(co), 'the caustics\' atlas: its peak (1.5) and where (the wall, x -1, y -49 cells), the light it adds (9 cells^2) and takes back (3)', JSON.stringify(co));
  var share2 = Float64Array.from(share); share2[10] = 0.5; share2[1] = 1.6;
  var co2 = SS.causticOf(share2, fr);
  check(!atlasOk(co2), 'control: an atlas with the light taken back on the wall added instead, and its peak on the table, is caught', JSON.stringify(co2));
  // the gradient (B.9, banding in the moonlit dark): a smooth dark ramp down the picture, three levels over 128 rows,
  // rounded to 8 bits with the composite's dither (triangular, a level each way) and without it
  var GW = 96, GH = 128, seed = 12345, rnd = function () { seed = (Math.imul(seed, 1103515245) + 12345) >>> 0; return seed / 4294967296; };
  var ramp = function (dith) {
    var px = new Uint8Array(GW * GH * 4);
    for (var y = 0; y < GH; y++) for (var x = 0; x < GW; x++) for (var k = 0; k < 4; k++) {
      var v = k === 3 ? 255 : Math.round(40 + 3 * y / GH + (dith ? rnd() + rnd() - 1 : 0));
      px[4 * (y * GW + x) + k] = Math.max(0, Math.min(255, v));
    }
    return SS.stillMetrics(px, GW, GH, { edge: '#282828', dpr: 1, band: 4 });
  };
  var gd = ramp(true), gn = ramp(false);
  var gBase = { still: 'g', optics: 1, size: { Wd: GW, Hd: GH }, edge: { wrong: 0 }, nan: 0, regions: {}, gradient: gd.gradient };
  var held = function (m) { return SS.compareMetrics(gBase, Object.assign({}, gBase, { gradient: m.gradient })).lines.filter(function (l) { return /dither|band/.test(l.what); }); };
  var hd = held(gd), hn = held(gn);
  check(gd.gradient.blocks === 36 && hd.length === 2 && hd.every(function (l) { return l.ok; }),
    'the gradient: a dark ramp rounded with the dither keeps a spread of luma in its 16 px blocks (median ' + gd.gradient.blockStd + ' level, ' + gd.gradient.blocks + ' blocks) and no run of one colour down a column longer than ' + gd.gradient.longestRun + ' px; held where the baseline has it',
    JSON.stringify(gd.gradient));
  check(hn.length === 2 && hn.every(function (l) { return !l.ok; }),
    'control: the same ramp rounded without the dither fails both (median spread ' + gn.gradient.blockStd + ', a run of ' + gn.gradient.longestRun + ' px)', JSON.stringify(gn.gradient));
  // a drawing held to its baseline
  var base = { still: 'a.all', optics: 191, size: { Wd: 100, Hd: 200 }, edge: { wrong: 0 }, nan: 0,
    regions: { glass: { px: 5000, lab: [70, 5, 20] }, room: { px: 9000, lab: [80, 4, 18] } }, shadow: { px: 900, cx: 50, cy: 120, sx: 10, sy: 6 },
    causticAtlas: { peak: 1.2, gain: 300, loss: 200 }, silhouette: { rows: new Array(10).fill({}), worst: 0.2 } };
  var same = JSON.parse(JSON.stringify(base));
  var c0 = SS.compareMetrics(base, same);
  var bend = function (f) { var x6 = JSON.parse(JSON.stringify(base)); f(x6); return SS.compareMetrics(base, x6).ok; };
  var caught = {
    colour: bend(function (x6) { x6.regions.room.lab = [82.5, 4, 18]; }), px: bend(function (x6) { x6.regions.glass.px = 5050; }),
    shadow: bend(function (x6) { x6.shadow.cx = 51.7; }), spread: bend(function (x6) { x6.shadow.sx = 10.4; }), peak: bend(function (x6) { x6.causticAtlas.peak = 1.27; }),
    gain: bend(function (x6) { x6.causticAtlas.gain = 310; }), silhouette: bend(function (x6) { x6.silhouette.worst = 0.6; }), edge: bend(function (x6) { x6.edge.wrong = 1; }),
    nan: bend(function (x6) { x6.nan = 2; }), size: bend(function (x6) { x6.size.Wd = 99; }), optics: bend(function (x6) { x6.optics = 75; })
  };
  var within = bend(function (x6) { x6.regions.room.lab = [80.5, 4.2, 18.3]; x6.shadow.cx = 50.8; x6.causticAtlas.peak = 1.23; x6.silhouette.worst = 0.45; });
  // the silhouette's tolerance follows the mask's grain: half a device pixel and a little at DPR 1, 0.5 CSS px at DPR 3
  var at = function (dpr, worst) { var b = JSON.parse(JSON.stringify(base)); b.size.dpr = dpr; var x6 = JSON.parse(JSON.stringify(b)); x6.silhouette.worst = worst; return SS.compareMetrics(b, x6).ok; };
  check(at(1, 0.54) && !at(1, 0.56) && at(3, 0.5) && !at(3, 0.52), 'the silhouette is held to 0.5 CSS px at DPR 3 and to half a device pixel and 0.05 at DPR 1 (0.54 passes there, 0.56 does not)');
  check(c0.ok && c0.lines.length >= 12 && within, 'a drawing within its baseline\'s tolerances passes (' + c0.lines.length + ' lines: the edge, NaN, each region\'s ΔE and pixels, the shadow, the caustics, the silhouette)');
  var missed = Object.keys(caught).filter(function (k) { return caught[k]; });
  check(missed.length === 0, 'control: each of eleven changes past a tolerance is caught (a region\'s colour by ΔE ' + fmt(SS.deltaE2000([80, 4, 18], [82.5, 4, 18])) + ', its pixels by 1 %, the shadow 1.7 px over, its spread 4 %, the caustics\' peak 6 % and gain 3.3 %, the silhouette 0.6 px, an edge pixel, NaN, another size, other optics)', missed.join(', '));
}

function stillsToolChecks() {
  var T = require(path.join(ROOT, 'tools', 'light-stills.js'));
  var plan = ['8+9', '10+11', '12+13', '5+14', '15+16', '1+17', '18+19', '2+7', '20+21'];
  /** What is not as B.8 lists them in a list of stills and the two sheets (none when all is). */
  function listFaults(STILLS, SHEETS) {
    var out = [], nums = STILLS.map(function (s) { return s.n; });
    var scenes = STILLS.filter(function (s) { return !fs.existsSync(path.join(ROOT, 'lab', 'light', 'scenes', s.scene + '.json')); });
    var cellsOf = function (sh) { return [].concat.apply([], SHEETS[sh].rows.map(function (r) { return r.cells; })).filter(function (c) { return typeof c === 'number'; }); };
    var look = cellsOf('look'), ch = cellsOf('choices'), pairs = SHEETS.choices.rows.map(function (r) { return r.cells.map(function (c) { return typeof c === 'number' ? c : c && c.note ? 'note' : '-'; }).join('+'); });
    var refs = [].concat.apply([], SHEETS.look.rows.map(function (r) { return r.cells; })).filter(function (c) { return c && c.ref; }).map(function (c) { return c.ref; });
    if (JSON.stringify(nums) !== JSON.stringify(Array.from({ length: 23 }, function (_, i) { return i + 1; }))) out.push('the stills are ' + nums.join(','));
    if (scenes.length) out.push('no scene for ' + scenes.map(function (s) { return s.scene; }).join(', '));
    if (JSON.stringify(look.slice().sort(function (a, b) { return a - b; })) !== '[1,2,3,4,5,6,7]' || JSON.stringify(refs) !== '[1,2,3]') out.push('the look sheet');
    var lost = plan.filter(function (q) { return pairs.indexOf(q) < 0; });
    if (lost.length) out.push('the choices lack ' + lost.join(', '));
    if (ch.indexOf(22) < 0 || ch.indexOf(23) < 0) out.push('the choices lack 22 or 23');
    return out;
  }
  var lf = listFaults(T.STILLS, T.SHEETS);
  check(lf.length === 0, 'tools/light-stills.js: the 23 stills, each a scene in lab/light/scenes/; the look sheet: the owner\'s three panels beside 1-6, and 7; the choices: the pairs of B.8 (C1a 8+9 ... C8 2+7), then 20-23', lf.join('; '));
  var dropped = T.STILLS.filter(function (s) { return s.n !== 14; }), noPair = JSON.parse(JSON.stringify(T.SHEETS));
  noPair.choices.rows = noPair.choices.rows.filter(function (r) { return !/^C2 /.test(r.head); });
  check(listFaults(dropped, T.SHEETS).length > 0 && listFaults(T.STILLS, noPair).length > 0, 'control: the list with still 14 dropped, and the choices without C2\'s pair, are caught',
    listFaults(dropped, T.SHEETS).concat(listFaults(T.STILLS, noPair)).join('; '));
  var sc = function (n) { return JSON.parse(fs.readFileSync(path.join(ROOT, 'lab', 'light', 'scenes', T.STILLS[n - 1].scene + '.json'), 'utf8')); };
  /** Whether the stills' scenes are as B.8 has them, given a scene by its still's number. */
  function asPlanned(sc) {
    var s10 = sc(10), s11 = sc(11), s12 = sc(12), s13 = sc(13), s22 = sc(22), s23 = sc(23), s9 = sc(9), s17 = sc(17), s7 = sc(7);
    return s10.pose.mode === 'a' && s11.pose.mode === 'b' && Math.abs(s10.pose.angle - Math.PI / 2) < 1e-9 && s10.pose.omega > 3 && s12.sand.turned === true && s13.sand.turned === true &&
      Math.abs(s13.pose.roll - Math.PI) < 1e-9 && T.STILLS[11].turn && T.STILLS[12].turn && s22.pose.zkNow < 1 && s22.pose.home && T.STILLS[21].bars &&
      s23.size.w === 1280 && s23.size.h === 800 && Math.abs(s9.pose.roll + Math.PI / 6) < 1e-9 && s17.light.veil === 1 && s7.light.tint === 'cool';
  }
  check(asPlanned(sc),
    'the stills\' scenes as B.8 has them: 10 and 11 mid-Flip at 90 degrees (mode a, b; the hold), 12 and 13 the swapped sand (13 righted, roll pi; both shown turned), 22 between the controls (the bars laid over), 23 1280 x 800, 9 rolled -30 degrees, 17 veiled, 7 the cool moon');
  check(!asPlanned(function (n) { var x = sc(n); if (n === 10) x.pose.angle = 80 * Math.PI / 180; return x; }), 'control: still 10 at 80 degrees is not mid-Flip at 90');
  // the sand layers (outside the tree) are the ones sand.json names, byte for byte (F4): the tool refuses any other
  var man = JSON.parse(fs.readFileSync(T.SAND_MANIFEST, 'utf8')), named = {};
  fs.readdirSync(path.join(ROOT, 'lab', 'light', 'scenes')).forEach(function (f) {
    var x = JSON.parse(fs.readFileSync(path.join(ROOT, 'lab', 'light', 'scenes', f), 'utf8'));
    if (x.sand && x.sand.name) named[x.sand.name] = true;
  });
  var unnamed = Object.keys(named).filter(function (n) { return !man.layers[n] || !/^[0-9a-f]{64}$/.test(man.layers[n].sha256) || !(man.layers[n].bytes > 0); });
  var bytes = Buffer.from('a sand layer, as bytes'), mine = { layers: { 'sahara-test': T.sandInputOf('sahara-test', bytes) } };
  var hurt = Buffer.from(bytes); hurt[3] ^= 1;
  check(unnamed.length === 0 && Object.keys(named).length === 10 && T.sandProblem('sahara-test', bytes, mine) === null,
    'lab/light/sand.json names the sha256 and size of each of the ' + Object.keys(named).length + ' sand layers the scenes name; the tool takes a layer whose bytes are those', unnamed.join(', '));
  check(/not the one the baselines were drawn from/.test(T.sandProblem('sahara-test', hurt, mine) || '') && /names no sand layer/.test(T.sandProblem('sahara-noon', bytes, mine) || ''),
    'control: a layer with one bit changed, and one sand.json does not name, are refused', T.sandProblem('sahara-test', hurt, mine));
  var b0 = T.baselineOf({ still: 'x', optics: 1, size: { Wd: 8, Hd: 8 }, edge: { wrong: 0 }, nan: 0, regions: {}, gradient: { blocks: 3, blockStd: 0.4, longestRun: 9 }, sandInput: mine.layers['sahara-test'] });
  var other = Object.assign({}, b0, { sandInput: T.sandInputOf('sahara-test', hurt) });
  var sameSand = function (n) { return SSs.compareMetrics(b0, n).lines.filter(function (l) { return /sand layer/.test(l.what); }); };
  check(b0.gradient && b0.sandInput && sameSand(b0).length === 1 && sameSand(b0)[0].ok && !sameSand(other)[0].ok,
    'a baseline keeps the gradient and the sand layer\'s sha256; a drawing from another layer is told apart from one of the engine (control: one bit changed)');
  // a baseline that names no layer: a drawing that names one is out of it (it cannot tell the layer); one that names none
  // (A3's drawings, made before the tool named them; the probes' synthetic sand) is held without it
  var bNone = Object.assign({}, b0, { sandInput: null }), sandLines = function (b, n) { return SSs.compareMetrics(b, n).lines.filter(function (l) { return /sand layer/.test(l.what); }); };
  var outNone = sandLines(bNone, b0), heldNone = SSs.compareMetrics(bNone, Object.assign({}, b0, { sandInput: null }));
  check(outNone.length === 1 && !outNone[0].ok && !SSs.compareMetrics(bNone, b0).ok && heldNone.ok && sandLines(bNone, heldNone).length === 0,
    'a drawing that names its sand layer is out of a baseline that names none (the baseline must keep it); one that names none is held without it', JSON.stringify(outNone));
  // the baselines in the tree: each of a still drawn from a sand layer names it as lab/light/sand.json has it; a probe's names none
  var bdir = path.join(ROOT, 'lab', 'light', 'baselines');
  // (a baseline's file is <scene>.<level>.dpr<d>.json; the layer its still was drawn from, { name, sha256, bytes }, or null)
  var layerOf = function (file) {
    var s = JSON.parse(fs.readFileSync(path.join(ROOT, 'lab', 'light', 'scenes', file.split('.')[0] + '.json'), 'utf8')).sand, nm = s && s.name, L = nm && man.layers[nm];
    return nm ? { name: nm, sha256: L ? L.sha256 : '(not in sand.json)', bytes: L ? L.bytes : 0 } : null;
  };
  var baseSandFaults = function (files) {
    return files.filter(function (x) { return JSON.stringify(x.base.sandInput || null) !== JSON.stringify(layerOf(x.name)); }).map(function (x) {
      var si = x.base.sandInput, w = layerOf(x.name);
      return x.name + ': ' + (si ? si.name + ' ' + String(si.sha256).slice(0, 12) : 'none') + (w ? ' (want ' + w.name + ' ' + w.sha256.slice(0, 12) + ')' : ' (its scene names none)');
    });
  };
  var baseFiles = fs.readdirSync(bdir).filter(function (f) { return /\.json$/.test(f); }).sort().map(function (f) { return { name: f, base: JSON.parse(fs.readFileSync(path.join(bdir, f), 'utf8')) }; });
  var withSand = baseFiles.filter(function (x) { return layerOf(x.name); }), bsf = baseSandFaults(baseFiles);
  check(bsf.length === 0 && withSand.length === 50 && baseFiles.length === 56,
    'each of the ' + withSand.length + ' baselines of a still drawn from a sand layer names it (sandInput) as lab/light/sand.json has it, so check tells a drawing from another layer; the ' + (baseFiles.length - withSand.length) + ' probes\' name none', bsf.slice(0, 4).join('; '));
  // control: the same baselines as they should be pass; one without its layer, one naming another layer's sha256, and a probe naming one, are each caught
  var asTheyShould = baseFiles.map(function (x) { return { name: x.name, base: Object.assign({}, x.base, { sandInput: layerOf(x.name) }) }; });
  var oneOff = function (k, si) { return asTheyShould.map(function (x, i) { return i === k ? { name: x.name, base: Object.assign({}, x.base, { sandInput: si }) } : x; }); };
  var k0 = asTheyShould.indexOf(asTheyShould.filter(function (x) { return x.base.sandInput; })[0]), kp = asTheyShould.indexOf(asTheyShould.filter(function (x) { return !x.base.sandInput; })[0]);
  var oth = Object.assign({}, asTheyShould[k0].base.sandInput, { sha256: man.layers['sahara-dark'].sha256 === asTheyShould[k0].base.sandInput.sha256 ? man.layers['sahara-light'].sha256 : man.layers['sahara-dark'].sha256 });
  var ctlSand = [baseSandFaults(asTheyShould), baseSandFaults(oneOff(k0, null)), baseSandFaults(oneOff(k0, oth)), baseSandFaults(oneOff(kp, oth))];
  check(ctlSand[0].length === 0 && ctlSand[1].length === 1 && ctlSand[2].length === 1 && ctlSand[3].length === 1,
    'control: a baseline without its layer, one naming another layer\'s sha256, and a probe\'s naming a layer, are each caught', ctlSand.slice(1).map(function (f) { return f.join(', '); }).join('; '));
  var inside = T.sheetsDirProblem(path.join(ROOT, 'lab', 'x')) !== null && T.sheetsDirProblem(ROOT) !== null && T.sheetsDirProblem(os.tmpdir()) === null;
  check(inside, 'the sheets (they carry the owner\'s picture) are refused a folder inside the tree; one outside it is taken');
  // What the worker answers with must reach the tool through the page: the fields of the worker's answer, the
  // page's resolve and what the tool reads off it. Control: the page as it was (it left out the room's terms).
  var src = function (f) { return fs.readFileSync(path.join(ROOT, f), 'utf8'); };
  var fieldsOf = function (text, re) { var m = re.exec(text); return m ? m[1].split(',').map(function (f) { return f.split(':')[0].trim(); }).filter(Boolean).sort() : null; };
  var passProblem = function (worker, page, tool) {
    var sent = fieldsOf(worker, /self\.postMessage\(\{\s*id,\s*ok:\s*true,([^}]*)\}/), kept = fieldsOf(page, /w\.resolve\(\{([^}]*)\}\)/);
    var m = /const out = await window\.lightStills\.render[\s\S]*?return \{([^}]*)\}/.exec(tool), read = [];
    if (m) m[1].replace(/out\.(\w+)/g, function (_, f) { if (read.indexOf(f) < 0) read.push(f); return _; });
    if (!sent || !kept || !m) return 'not found: ' + [!sent && 'the worker\'s answer', !kept && 'the page\'s resolve', !m && 'the tool\'s read'].filter(Boolean).join(', ');
    var lost = sent.filter(function (f) { return kept.indexOf(f) < 0; }).concat(read.filter(function (f) { return kept.indexOf(f) < 0; }));
    return lost.length ? 'not passed on: ' + lost.join(', ') : null;
  };
  var wk = src('lab/light/stills.mjs'), pg = src('lab/light/stills.html'), tl = src('tools/light-stills.js');
  var oldPage = pg.replace('terms: d.terms, ', ''), now = passProblem(wk, pg, tl), was = passProblem(wk, oldPage, tl);
  check(now === null && oldPage !== pg && was !== null && /terms/.test(was),
    'lab/light/stills.html passes on all the worker answers with (png, mask, terms, metrics), all the tool reads; control: the page without terms', 'now ' + now + '; control ' + was);
}
