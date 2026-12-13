/*
 * Layered sand, in the app: the Tune switch (Material, after Frame).
 *   - off by default: the sim and the renderer have no layers, the colour
 *     table is the plain one, the main screen has not gained a button
 *   - the row: 'Layered sand' / 'Two tones that settle into strata as they
 *     fall', a labelled switch like the others; it fits at 360 and 430 px
 *   - turned on: behind the cross-fade the sand in the glass is laid in two
 *     tones where it lies (the lattice, the timer and the sand's count are
 *     untouched), the companion tone never most of it; the setting is saved
 *   - two changes tapped within one cross-fade (the switch and Frame, the
 *     switch and a material) are both made
 *   - it survives a reload; a new glass is filled in bands; running, poured
 *     into and flipped, every grain keeps its tone (the census holds)
 *   - a restored session rebuilds its bands
 *   - a glass turned over: the tumbled sand settles into strata again,
 *     above and below the neck, and every grain keeps its tone
 *   - turned off: one tone again, and the colour table is the plain one
 *   - Reduce Motion: the same, without errors
 *
 *   node tools/test/app-layers.test.js [--root <dir>] [--port <n>]
 */
'use strict';
var H = require('./stubs/harness.js');
var sleep = H.sleep;

/** What the page says about its layers (and enough of the glass to see that nothing else moved). */
function probe(t) {
  return t.eval(function () {
    var Hg = window.Hourglass, sim = Hg.sim, ren = Hg.renderer, el = document.getElementById('opt-layers');
    function fnv(a) { var h = -2128831035; for (var i = 0; i < a.length; i++) { h ^= a[i]; h = Math.imul(h, 16777619); } return h >>> 0; }
    var saved = null;
    try { saved = JSON.parse(localStorage.getItem('hourglass.settings.v1') || 'null'); } catch (e) {}
    var c = sim.census();
    return {
      checked: el.checked, sim: sim.layers, ren: ren.layers, tones: sim.tones(), total: sim.total, nTop: sim.nTop,
      census: c.total === sim.total && c.top === sim.nTop,
      saved: saved ? saved.layers : undefined, lut: fnv(new Uint8Array(ren.lut.buffer)), cell: fnv(sim.cell),
      state: Hg.timer.state, rem: Hg.timer.rem
    };
  });
}
async function openTune(t) {
  await t.page.tap('#btn-settings');
  await sleep(700);
  await t.page.$eval('#opt-layers', function (el) { el.scrollIntoView({ block: 'center' }); });
  await sleep(250);
}
async function closeTune(t) {
  await t.page.tap('#sheet-settings .sheet-close');
  await sleep(600);
}

/** Click `first`, and `second` 150 ms later (in the page, so the gap is exact); what the page says once the cross-fade is over. */
function twoTaps(t, first, second) {
  return t.eval(function (a) {
    return new Promise(function (resolve) {
      document.querySelector(a.first).click();
      setTimeout(function () {
        document.querySelector(a.second).click();
        setTimeout(function () {
          var Hg = window.Hourglass, Ph = window.HourglassPhysics, saved = JSON.parse(localStorage.getItem('hourglass.settings.v1')), theme = null;
          for (var id in Ph.THEMES) if (Ph.THEMES[id] === Hg.renderer.theme) theme = id;
          resolve({
            checked: document.getElementById('opt-layers').checked, sim: Hg.sim.layers, ren: Hg.renderer.layers, frame: Hg.renderer.frame, theme: theme,
            savedLayers: saved.layers, savedFrame: saved.frame, savedTheme: saved.theme,
            fading: document.getElementById('assembly').classList.contains('fade')
          });
        }, 1200);
      }, 150);
    });
  }, { first: first, second: second });
}

async function testSwitch(s, env) {
  var t = await env.open({ motionStub: true });
  var ui = await t.eval(function () {
    var el = document.getElementById('opt-layers'), row = el.closest('.row'), rows = Array.prototype.slice.call(document.querySelectorAll('#sheet-settings .row'));
    var frame = document.getElementById('opt-frame').closest('.row');
    return {
      title: row.querySelector('b').textContent, note: row.querySelector('small').textContent,
      label: row.tagName === 'LABEL' && row.getAttribute('for') === 'opt-layers', role: el.getAttribute('role'), type: el.type,
      afterFrame: rows.indexOf(row) === rows.indexOf(frame) + 1 && row.parentNode === frame.parentNode,
      material: row.parentNode.previousElementSibling.id === 'themes',
      top: document.querySelectorAll('#hud-top button').length, bottom: document.querySelectorAll('#hud-bottom button').length
    };
  });
  s.check('ROW: "Layered sand", with its note', ui.title === 'Layered sand' && ui.note === 'Two tones that settle into strata as they fall', JSON.stringify([ui.title, ui.note]));
  s.check('ROW: a labelled switch like the others, after Frame in Material', ui.label && ui.role === 'switch' && ui.type === 'checkbox' && ui.afterFrame && ui.material, JSON.stringify(ui));
  s.check('ROW: the main screen has not gained a button (3 top, 12 bottom)', ui.top === 3 && ui.bottom === 12, ui.top + ' / ' + ui.bottom);
  var p0 = await probe(t);
  s.check('OFF by default: no layers in the sim or the renderer, nothing saved as on', !p0.checked && p0.sim === false && p0.ren === false && !p0.saved, JSON.stringify(p0));

  // the row at the widths of small and large phones
  var widths = [360, 430];
  for (var wi = 0; wi < widths.length; wi++) {
    var w = widths[wi];
    await t.page.setViewportSize({ width: w, height: 800 });
    await sleep(500);
    await openTune(t);
    var fit = await t.eval(function () {
      var el = document.getElementById('opt-layers'), row = el.closest('.row'), r = row.getBoundingClientRect(), sw = el.getBoundingClientRect();
      var sm = row.querySelector('small').getBoundingClientRect(), body = document.querySelector('#sheet-settings .sheet-body');
      return { w: window.innerWidth, row: [r.left, r.right, r.height], sw: [sw.left, sw.right], smRight: sm.right, over: body.scrollWidth - body.clientWidth, doc: document.documentElement.scrollWidth };
    });
    s.check('ROW: fits at ' + w + ' px (nothing clipped, the note clear of the switch)',
            fit.row[0] >= 0 && fit.row[1] <= fit.w && fit.sw[1] <= fit.row[1] && fit.smRight <= fit.sw[0] - 6 && fit.over <= 0 && fit.doc <= fit.w && fit.row[2] <= 76, JSON.stringify(fit));
    await closeTune(t);
  }
  await t.page.setViewportSize({ width: 390, height: 844 });
  await sleep(500);

  // on
  await openTune(t);
  await t.page.tap('#opt-layers');
  await sleep(1100);                                   // the cross-fade
  var p1 = await probe(t);
  s.check('ON: the switch, the sim and the renderer', p1.checked && p1.sim === true && p1.ren === true, JSON.stringify(p1));
  s.check('ON: saved with the other settings', p1.saved === true, String(p1.saved));
  s.check('ON: two tones, the companion never most of the sand', p1.tones[0] > 0 && p1.tones[1] > 0.2 * p1.total && p1.tones[1] <= p1.tones[0] && p1.tones[0] + p1.tones[1] === p1.total, p1.tones.join(' + '));
  s.check('ON: the sand itself is untouched (lattice, count, timer)', p1.cell === p0.cell && p1.total === p0.total && p1.state === p0.state && p1.rem === p0.rem && p1.census, JSON.stringify({ cell: [p0.cell, p1.cell], total: [p0.total, p1.total] }));
  s.check('ON: the colour table has changed', p1.lut !== p0.lut);

  // two changes within one cross-fade (the second 150 ms after the first, while the glass is still fading out): both are made
  var r1 = await twoTaps(t, '#opt-layers', '#opt-frame');
  s.check('QUICK TAPS: Layered sand off, then Frame off: neither change is lost',
          r1.checked === false && r1.sim === false && r1.ren === false && r1.frame === false && r1.savedLayers === false && r1.savedFrame === false && !r1.fading, JSON.stringify(r1));
  var r2 = await twoTaps(t, '#opt-layers', '#themes .card[data-theme-id="lapis"]');
  s.check('QUICK TAPS: Layered sand on, then a material: the sand is layered and the material is drawn',
          r2.checked === true && r2.sim === true && r2.ren === true && r2.theme === 'lapis' && r2.savedTheme === 'lapis' && !r2.fading, JSON.stringify(r2));
  var r3 = await twoTaps(t, '#themes .card[data-theme-id="sahara"]', '#opt-frame');
  s.check('QUICK TAPS: a material, then Frame on: the material is drawn and the frame is back',
          r3.theme === 'sahara' && r3.frame === true && r3.sim === true && r3.ren === true && r3.savedFrame === true && !r3.fading, JSON.stringify(r3));
  await closeTune(t);

  // a reload keeps it; a new glass is filled in bands; running, pouring and a flip keep every tone
  await t.reload();
  await sleep(600);
  var p2 = await probe(t);
  s.check('RELOAD: still on, the fill laid in two tones', p2.checked && p2.sim && p2.ren && p2.tones[0] > 0 && p2.tones[1] > 0 && p2.tones[1] <= p2.tones[0], JSON.stringify(p2));
  await t.page.tap('#durations .pill[data-min="1"]');
  await sleep(900);
  var p3 = await probe(t);
  s.check('NEW GLASS: a 1 min glass is filled in two tones', p3.total !== p2.total && p3.tones[0] + p3.tones[1] === p3.total && p3.tones[1] > 0.2 * p3.total && p3.tones[1] <= p3.tones[0], p3.tones.join(' + '));
  await t.page.tap('#btn-play');
  await sleep(2500);
  var p4 = await probe(t);
  s.check('RUNNING: every grain keeps its tone', p4.state === 'running' && p4.nTop < p3.nTop && p4.tones[0] === p3.tones[0] && p4.tones[1] === p3.tones[1] && p4.census, JSON.stringify({ before: p3.tones, after: p4.tones, nTop: p4.nTop }));
  // (the Sand button, held for half a second)
  var b = await t.page.$eval('#btn-sand', function (el) { var r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 }; });
  await t.touch.tap(b.x, b.y, 500);
  await sleep(1500);
  var p5 = await probe(t);
  s.check('POUR: the sand poured in is counted, tone by tone', p5.total > p4.total + 100 && p5.tones[0] + p5.tones[1] === p5.total && p5.tones[0] >= p4.tones[0] && p5.tones[1] >= p4.tones[1] && p5.census,
          (p5.total - p4.total) + ' grains: ' + p4.tones.join(' + ') + ' → ' + p5.tones.join(' + '));
  await t.page.tap('#btn-flip');
  await sleep(3600);
  var p6 = await probe(t);
  s.check('FLIP: every grain keeps its tone', p6.tones[0] === p5.tones[0] && p6.tones[1] === p5.tones[1] && p6.census, p6.tones.join(' + '));

  // a restored session rebuilds its bands
  await sleep(1200);
  await t.reload();
  await sleep(800);
  var p7 = await probe(t);
  s.check('SESSION: restored running, with layers, in two tones', p7.state === 'running' && p7.sim && p7.total === p6.total && p7.tones[0] > 0 && p7.tones[1] > 0 && p7.tones[0] + p7.tones[1] === p7.total && p7.census, JSON.stringify(p7));

  // off again
  await t.page.tap('#btn-play');                       // pause: the controls stay
  await sleep(500);
  await openTune(t);
  await t.page.tap('#opt-layers');
  await sleep(1100);
  var p8 = await probe(t);
  s.check('OFF again: the switch, the sim, the renderer and the saved setting', !p8.checked && p8.sim === false && p8.ren === false && p8.saved === false, JSON.stringify(p8));
  s.check('OFF again: the colour table is the plain one', p8.lut === p0.lut, p8.lut + ' vs ' + p0.lut);
  s.check('OFF again: bit 7 of the seeds is noise once more (about half the grains)', Math.abs(p8.tones[1] / p8.total - 0.5) < 0.04, (100 * p8.tones[1] / p8.total).toFixed(1) + ' %');
  await H.invariants(s, t, 'layers');
  await t.close();
}

/** How blended each bed is: the share of grains lying on one of the other tone, above and below the neck (about 0.4 in a blend, low in strata). */
function blend(t) {
  return t.eval(function () {
    var Hg = window.Hourglass, sim = Hg.sim, W = sim.W, out = [0, 0];
    for (var b = 0; b < 2; b++) {
      var y0 = b ? sim.gateY + 1 : sim.topY, y1 = b ? sim.H - 2 : sim.gateY - 2, n = 0, d = 0;
      for (var y = y0; y <= y1; y++) {
        for (var x = 1; x < W - 1; x++) {
          var i = y * W + x;
          if (sim.cell[i] < 2 || sim.cell[i + W] < 2) continue;
          n++;
          if ((sim.seed[i] ^ sim.seed[i + W]) & 128) d++;
        }
      }
      out[b] = n > 200 ? d / n : 0;
    }
    return { u: out, turning: Hg.flip.active, tones: sim.tones(), state: Hg.timer.state, nTop: sim.nTop, total: sim.total };
  });
}

async function testTurn(s, env) {
  var t = await env.open({ motionStub: true, storage: { 'hourglass.settings.v1': { layers: true, muted: true, durationMs: 60000 } } });
  await sleep(600);
  await t.page.tap('#btn-play');
  for (var k = 0; k < 150; k++) {                      // until a third of the sand has run (20 s, longer on a slow machine)
    await sleep(200);
    var run = await blend(t);
    if (run.nTop < 0.67 * run.total) break;
  }
  await t.page.tap('#btn-play');                       // paused: the glass keeps its sand while it is turned and watched
  await sleep(500);
  var a = await blend(t);
  s.check('TURN: before it, bands above and strata below', a.state === 'paused' && a.nTop < 0.7 * a.total && a.u[0] < 0.2 && a.u[1] < 0.3,
          JSON.stringify(a));
  await t.page.tap('#btn-flip');
  var peak = [0, 0], b = null, t0 = Date.now(), turned = 0;
  while (Date.now() - t0 < 30000) {
    await sleep(120);
    b = await blend(t);
    if (b.turning) continue;
    if (!turned) turned = Date.now();
    if (b.u[0] > peak[0]) peak[0] = b.u[0];
    if (b.u[1] > peak[1]) peak[1] = b.u[1];
    if (b.u[0] < 0.25 && b.u[1] < 0.25 && Date.now() - turned > 1500) break;
  }
  s.check('TURN: the tumbled sand settles into strata again, above and below the neck', !b.turning && b.u[0] < 0.25 && b.u[1] < 0.25,
          'unlike ' + b.u[0].toFixed(2) + ' above, ' + b.u[1].toFixed(2) + ' below, ' + ((Date.now() - turned) / 1000).toFixed(1) + ' s after the turn');
  s.note('TURN: the blend the turn left', 'unlike up to ' + peak[0].toFixed(2) + ' above, ' + peak[1].toFixed(2) + ' below (about 0.4 when it is left alone)');
  s.check('TURN: every grain keeps its tone; the glass is still paused', b.tones[0] === a.tones[0] && b.tones[1] === a.tones[1] && b.state === 'paused',
          a.tones.join(' + ') + ' → ' + b.tones.join(' + ') + ', ' + b.state);
  await H.invariants(s, t, 'turn');
  await t.close();
}

async function testReduced(s, env) {
  var t = await env.open({ motionStub: true, reducedMotion: true, storage: { 'hourglass.settings.v1': { layers: true, muted: true } } });
  await sleep(600);
  var p = await probe(t);
  s.check('REDUCE MOTION: a saved "on" starts with layers', p.checked && p.sim && p.ren && p.tones[1] > 0 && p.tones[1] <= p.tones[0], JSON.stringify(p));
  await openTune(t);
  await t.page.tap('#opt-layers');
  await sleep(1100);
  var q = await probe(t);
  s.check('REDUCE MOTION: the switch turns it off', !q.checked && q.sim === false && q.ren === false && q.saved === false && q.cell === p.cell);
  s.check('REDUCE MOTION: no page or console errors', t.errors.length === 0, t.errors.slice(0, 3).join(' | '));
  await t.close();
}

(async function () {
  var env = await H.start();
  var s = new H.Suite('app-layers');
  try {
    await testSwitch(s, env);
    await testTurn(s, env);
    await testReduced(s, env);
  } catch (e) {
    s.check('the suite ran to its end', false, String(e && e.stack || e));
  }
  await env.close();
  s.done();
})();
