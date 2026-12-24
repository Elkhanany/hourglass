#!/usr/bin/env node
/*
 * The frame's finishes (#80): the six draw what they drew before there were bands, and a band
 * changes nothing but the slabs' middle and the posts' rings.
 *
 *   SIX     each of the six finishes, over its own sand (setTheme) and over Red Garnet
 *           (setLook), in the dark look and the light, on the whole glass and frame drawn in 2-D:
 *           the three static layers (back, front, light) hashed, against the last release
 *           before the bands (673871e: its seven scripts joined, from git). Every one identical.
 *           Control: a copy of this tree whose walnut has a band must differ, in walnut alone,
 *           on the back and front layers and not on the light.
 *   BANDS   each of the ten awareness finishes against its own wood or metal under the same
 *           sand: the light layer the same; on the front layer the pixels that differ lie in
 *           the two slabs' middle, their whole width; on the back in the two posts' rings; and
 *           both layers are still point-symmetric, since they turn with the glass (within 2
 *           levels of 255, where a part is solid: the browser smooths the round corners' edges
 *           a little unlike to the left and the right, as it does without a band). Control: a copy whose band
 *           lies a tenth of a slab off the middle must fail.
 *
 *   node tools/test/render-frames.test.js [port]        exits 0 when every case passes
 *
 * The page and the builds are served from memory (Playwright's routing); nothing listens on the
 * port and no files are written.
 */
'use strict';
var fs = require('fs');
var path = require('path');
var L = require('./lib/load-physics.js');
var paths = require('./lib/paths.js');
var chromium = require('playwright').chromium;

var ORIGIN = 'http://localhost:' + (+(process.argv[2] || process.env.PORT || 8803)) + '/';
var BEFORE = '673871e';                // the last release before the bands
var PARTS = paths.physicsParts();
var SIX = { walnut: 'sahara', brass: 'volcanic', silver: 'moonstone', gold: 'lapis', copper: 'rosequartz', driftwood: 'seaglass' };

function join(read) { return PARTS.map(read).join('\n;\n'); }
var CUR = join(function (f) { return fs.readFileSync(path.join(L.ROOT, f), 'utf8'); });
var OLD = join(function (f) { return L.gitShow(BEFORE, f); });
function swap(src, from, to) {
  var n = src.split(from).length - 1;
  if (n !== 1) throw new Error('render-frames: a control\'s text is in the source ' + n + ' times: ' + from);
  return src.replace(from, to);
}
var WALNUT = swap(CUR, "theme: 'sahara', cap: THEMES.sahara.cap }", "theme: 'sahara', cap: (THEMES.sahara.cap.band = [234, 118, 174], THEMES.sahara.cap) }");
var OFF = swap(CUR, 'sy + g.slabH * 0.36, sy + g.slabH * 0.64', 'sy + g.slabH * 0.46, sy + g.slabH * 0.74');

var failures = 0, count = 0;
function check(name, ok, detail) {
  count++; if (!ok) failures++;
  console.log((ok ? 'PASS  ' : 'FAIL  ') + name + (detail ? '  (' + detail + ')' : ''));
}

/* ---- the page's side ---- */
function pageSide() {
  var P = window.HourglassPhysics, els = {}, ren;
  ['back', 'sand', 'bloom', 'front', 'light'].forEach(function (n) { els[n] = document.body.appendChild(document.createElement('canvas')); });
  var sim = new P.Sim({ scale: 1.08, seed: 1234567, granular: false });
  sim.reset(Math.round(sim.capacity * 0.5));
  ren = new P.Renderer(sim, els);
  ren.setFrame(true); ren.layout(374, 718, 3);
  function px(n) { var c = els[n]; return c.getContext('2d').getImageData(0, 0, c.width, c.height).data; }
  function fnv(b) { var h = 0x811c9dc5; for (var i = 0; i < b.length; i++) { h ^= b[i]; h = Math.imul(h, 16777619); } return (h >>> 0).toString(16); }
  /** The three layers' hashes of each of the six materials, over its own sand and Red Garnet, dark and light. */
  window.six = function (six) {
    var out = {};
    [false, true].forEach(function (paper) {
      ren.setPaper(paper);
      Object.keys(six).forEach(function (f) {
        ['own', 'garnet'].forEach(function (sand) {
          if (sand === 'own') ren.setTheme(six[f]); else ren.setLook({ sand: 'garnet', material: six[f] });
          ['back', 'front', 'light'].forEach(function (n) { out[[f, sand, paper ? 'light look' : 'dark look', n].join(', ')] = els[n].width + 'x' + els[n].height + ' ' + fnv(px(n)); });
        });
      });
    });
    return out;
  };
  /** A finish against its material alone: where each layer differs (in cells from the middle), and how far a layer is from its own half turn. */
  window.band = function (id, sand, paper) {
    var g = sim.geo, S = ren.scale * ren.dpr, a = {}, out = { geo: { yC: g.HB + 3 * g.q, slabH: g.slabH, capHalf: g.capHalf, postX: g.postX, q: g.q } };
    ren.setPaper(paper);
    ren.setLook({ sand: sand, material: P.FINISHES[id].theme });
    ['back', 'front', 'light'].forEach(function (n) { a[n] = px(n); });
    ren.setLook({ sand: sand, finish: id });
    ['back', 'front', 'light'].forEach(function (n) {
      var b = px(n), w = els[n].width, h = els[n].height, i, x, y, k, turn = 0, r = { n: 0, x0: 1e9, x1: 0, y0: 1e9, y1: 0 };   // (|x| and |y| of what differs)
      for (i = 0; i < b.length; i += 4) {
        for (k = 0; k < 4; k++) if (b[i + k] !== a[n][i + k]) break;
        if (k < 4) {
          x = Math.abs(((i / 4) % w + 0.5 - w / 2) / S); y = Math.abs((Math.floor(i / 4 / w) + 0.5 - h / 2) / S);
          r.n++; r.x0 = Math.min(r.x0, x); r.x1 = Math.max(r.x1, x); r.y0 = Math.min(r.y0, y); r.y1 = Math.max(r.y1, y);
          if (b[i + 3] === 255 && b[b.length - 1 - i] === 255) for (k = 0; k < 3; k++) turn = Math.max(turn, Math.abs(b[i + k] - b[b.length - 4 - i + k]));
        }
      }
      r.turn = turn;
      out[n] = r;
    });
    return out;
  };
}

async function open(browser, src) {
  var ctx = await browser.newContext({ viewport: { width: 400, height: 800 } }), page = await ctx.newPage();
  page.errors = [];
  page.on('pageerror', function (e) { page.errors.push(e.message); });
  await page.route(ORIGIN + '**', function (route) {
    var js = /build\.js$/.test(route.request().url());
    route.fulfill({ status: 200, contentType: (js ? 'text/javascript' : 'text/html') + '; charset=utf-8',
                    body: js ? src : '<!doctype html><html><body><script src="build.js"></script></body></html>' });
  });
  await page.goto(ORIGIN + 'index.html');
  await page.evaluate(pageSide);
  return page;
}
function differ(a, b) { return Object.keys(b).filter(function (k) { return a[k] !== b[k]; }); }
/** What is wrong with where a band is drawn: '' when nothing is. */
function wrong(m) {
  var g = m.geo, f = m.front, b = m.back, one = 1.2 / 3, mid = g.yC + g.slabH / 2, out = [];   // (`one`: the edge of a pixel, in cells)
  if (m.light.n) out.push('the light layer differs in ' + m.light.n);
  if (!f.n || f.x1 < g.capHalf - 2 * g.q || f.y0 < mid - 0.19 * g.slabH - one || f.y1 > mid + 0.19 * g.slabH + one || Math.abs((f.y0 + f.y1) / 2 - mid) > one) out.push('front ' + JSON.stringify(f));
  if (!b.n || b.x0 < g.postX - 2.7 * g.q - one || b.x1 > g.postX + 2.7 * g.q + one || b.y1 > 1.6 * g.q + one) out.push('back ' + JSON.stringify(b));
  if (f.turn > 2 || b.turn > 2) out.push('not point-symmetric: ' + f.turn + ', ' + b.turn);
  return out.join('; ');
}

(async function () {
  var browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader'] });
  var cur = await open(browser, CUR), old = await open(browser, OLD), wal = await open(browser, WALNUT), off = await open(browser, OFF);
  var a = await cur.evaluate(function (s) { return window.six(s); }, SIX), b = await old.evaluate(function (s) { return window.six(s); }, SIX), c = await wal.evaluate(function (s) { return window.six(s); }, SIX);
  var d = differ(a, b), dc = differ(c, b), hashes = Object.keys(b).map(function (k) { return b[k]; });
  check('SIX: the back, front and light layers of the six finishes, each over its own sand and over Red Garnet, in both looks, are what ' + BEFORE + ' draws, pixel for pixel',
        Object.keys(b).length === 72 && d.length === 0 && hashes.filter(function (h, i) { return hashes.indexOf(h) === i; }).length >= 36,
        (d.slice(0, 4).join(' | ') || '72 layers identical') + ', ' + hashes.filter(function (h, i) { return hashes.indexOf(h) === i; }).length + ' of them unlike each other');
  check('SIX: control: a copy whose walnut has a band differs in walnut\'s back and front layers, and nowhere else',
        dc.length === 8 && dc.every(function (k) { return /^walnut, .*(back|front)$/.test(k); }), dc.length + ' layers: ' + dc.slice(0, 2).join(' | '));

  var ids = await cur.evaluate(function () { return window.HourglassPhysics.AWARE_FINISHES; }), bad = [], n = 0, m, w;
  for (var i = 0; i < ids.length; i++) for (var p = 0; p < 2; p++) for (var sand of [ids[i].replace(/band$/, ''), 'garnet']) {
    m = await cur.evaluate(function (x) { return window.band(x[0], x[1], x[2]); }, [ids[i], sand, !!p]);
    w = wrong(m); n++;
    if (w) bad.push(ids[i] + ' over ' + sand + (p ? ', light' : ', dark') + ': ' + w);
  }
  check('BANDS: each of the ten awareness finishes, over its own sand and over Red Garnet, in both looks, differs from its wood or metal only along the middle of the two slabs and in the two posts\' rings, and still turns with the glass',
        ids.length === 10 && n === 40 && bad.length === 0, bad.slice(0, 2).join(' | ') || n + ' pictures; the last: front ' + JSON.stringify(m.front) + ', back ' + JSON.stringify(m.back));
  m = await off.evaluate(function () { return window.band('pinkband', 'pink', false); });
  check('BANDS: control: a copy whose band lies a tenth of a slab off the middle fails', /^front/.test(wrong(m)), wrong(m) || 'PASSES');
  var errs = cur.errors.concat(old.errors, wal.errors, off.errors);
  check('no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
  await browser.close();
  console.log(failures ? 'render-frames: ' + failures + ' of ' + count + ' cases FAILED' : 'render-frames: all ' + count + ' cases passed');
  process.exit(failures ? 1 : 0);
})().catch(function (e) {
  console.log('FAIL  harness: ' + (e && e.stack ? e.stack : e));
  process.exit(1);
});
