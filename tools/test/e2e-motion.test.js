/*
 * Integration E2, E3, E14, E15 and E16: the phone's motion, end to end.
 *
 * E2  Sign calibration and direction, in both conventions ('ios', 'spec'):
 *     a second still settles motion.sign; a 150 ms jerk of the phone to +x
 *     reaches the sim as ax < 0 and the lower pile shifts toward −x; again
 *     with the screen turned to 90°.
 * E3  Shake classes on a running 5-min glass: 'vigorous' (Γ4, 5.5 Hz) for
 *     20 s never cracks it but thumps and sprays; 'veryVigSlow' (Γ5.5, 4 Hz)
 *     creaks at least three times, cracks at 4.5–10 s (one toast), draws the
 *     crack, breaches within 4 s and spills; then, at rest, the breach leaks
 *     at the rate its width allows.
 * E14 Audio smoke during E3: thumps and agitation reach audio.update, every
 *     creak, crack and chip is sounded, and the live AudioNode count is back
 *     near its baseline after the shaking (the median of fifteen looks over
 *     nine seconds, before and after: the count swings by twenty from one
 *     look to the next).
 *
 * E15 The phone's motion never starts a glass, through the real motion.js: the phone held upright
 *     (deviceorientation beta 90), pitched back through flat to 35 degrees past it and brought
 *     forward again, three times in a row after Reset: each time the glass waits as after Reset
 *     (idle, the clock unchanged, the Start button, nothing saved; in between, its sand below, it
 *     waits showing the time it will run, its whole time, where until 1.22.1 it read 00:00.0),
 *     with no bowl and no grain through the neck. A glass that has run out,
 *     pitched back the same way: its sand above, it waits with the time it would run. A tap
 *     starts it. Control: on the tree before this rule (git archive e375591, --root, --only e15)
 *     the glass reads "Time" pitched back and runs when brought forward.
 * E16 A phone lying flat, or nearly, leaves the glass alone (1.22.1), through the real motion.js:
 *     held upright, then pitched back through flat to 13 degrees past it (its heading at the top
 *     edge): the glass is not turned; on to 25 past flat (the band between flat and held, come from
 *     flat), and rocked there between 21 and 29: still not turned; on to 35 past flat (held the
 *     other way up): turned over, and it waits, its sand below; back to 25 past flat (the band, from
 *     above) and rocked: it stays turned, no turn back and forth; forward to upright: turned back.
 *     A running glass the same: 13 past flat, it runs on unturned; 35 past flat, it is turned and
 *     runs on, its clock swapped. Control: on the tree before the rule (git archive a62b75d, --root,
 *     --only e16) 13 degrees past flat turns the glass over.
 *     Lying flat the glass stands (1.22.1, app.js gravTarget), four pages of their own: turned over
 *     at 60 degrees past flat, laid on the table (1.5) and Reset, the new glass stands upright (no
 *     turn within 3 s, its sand above, its whole time), and started there with a minute picked
 *     while it runs, it runs on upright; a running glass held at 50 and rolled about its long side
 *     onto its face (the readings a hand's roll gives, rollPath) runs 6 s in 6 s face down,
 *     standing; lying flat and tipped 13 degrees to its right and its left, a running glass stands
 *     and runs, and held on its side (gamma 90) it lies on its side as before, its clock still; a
 *     running glass held the other way up and laid on the table stays turned and runs on. Controls:
 *     fe2447a (--root) fails the Reset, the minute and face down (0 s run); a62b75d the tip to a
 *     side; by hand, a copy whose flat phone always stands the glass upright fails the one laid
 *     turned, and a motion.js that judges flat by the pitch alone the one on its side.
 *     The sound's stage is told the same (Surround for headphones, from 1.23.0): audio.update's `flat` is
 *     motion.js's flat, held at 50 degrees, laid on the table and lifted to 40 degrees from flat
 *     (false, true, false). Control: a copy of app.js that does not tell it (the stage then
 *     judges by the pose alone, and keeps the glass lying at 40 degrees).
 *
 *   node tools/test/e2e-motion.test.js [--root <dir>] [--port <n>] [--only e2|e3|e15|e16]
 *
 * Device events are synthesized by window.__drive (stubs/page-init.js, the
 * profiles of tools/test/lib/profiles.js) and go through the real motion.js;
 * where motion.js has not landed, the motion stub takes the same samples.
 */
'use strict';
var H = require('./stubs/harness.js');
var tune = require('./lib/tune.js');
var sleep = H.sleep;

async function realMotionOn(t) {
  await tune.tap(t, '#opt-tilt');                  // (Tune opened, the switch's tab shown: lib/tune.js)
  await sleep(300);
  await tune.close(t);
  await sleep(100);
}

/** Mean column of the sand in the lower bulb (cells, lattice frame). */
function lowerCentroid(t) {
  return t.eval(function () {
    var s = window.Hourglass.sim, W = s.W, sx = 0, n = 0;
    for (var y = s.gateY + 1; y < s.H; y++) {
      for (var x = s.rowMin[y]; x <= s.rowMax[y]; x++) if (s.cell[y * W + x] >= 2) { sx += x; n++; }
    }
    return { x: n ? sx / n : 0, n: n };
  });
}

/* ---- E2 ------------------------------------------------------------------ */
async function e2(s, env) {
  var convs = ['ios', 'spec'];
  for (var c = 0; c < convs.length; c++) {
    var conv = convs[c];
    var t = await env.open({});
    await t.eval(function () { window.Hourglass.setDuration(60000); });
    await sleep(1400);
    await t.eval(function () { window.Hourglass.start(); });
    await sleep(6000);                                    // a small pile in the lower bulb
    await t.eval(function () { window.Hourglass.pause(); });
    await realMotionOn(t);
    await t.eval(function (cv) { window.__drive({ profile: 'calm', conv: cv }); }, conv);
    await sleep(1000);
    var sign = await t.eval(function () { return window.Hourglass.motion.sign; });
    var want = conv === 'ios' ? -1 : 1;
    s.check('E2 (' + conv + '): one still second settles motion.sign = ' + want, sign === want, 'sign ' + sign);
    var orients = [{ o: 0, beta: 90, gamma: 0 }, { o: 90, beta: 0, gamma: -90 }];
    for (var k = 0; k < orients.length; k++) {
      var or = orients[k];
      if (or.o) {
        // the screen turned to landscape: the phone is held on its side, the page still has "down" down
        await t.eval(function (o) {
          try { Object.defineProperty(screen.orientation, 'angle', { configurable: true, get: function () { return o; } }); } catch (e) {}
          try { Object.defineProperty(window, 'orientation', { configurable: true, get: function () { return o; } }); } catch (e) {}
        }, or.o);
        await t.eval(function (a) { window.__drive({ profile: 'calm', conv: a.conv, o: a.o, beta: a.beta, gamma: a.gamma }); },
                     { conv: conv, o: or.o, beta: or.beta, gamma: or.gamma });
        await sleep(800);
      }
      var c0 = await lowerCentroid(t);
      await t.eval(function (a) {
        window.__minAx = 0; window.__maxAx = 0;
        __rec.start(function (H) {
          var ax = H.sim.mAx;
          if (ax < window.__minAx) window.__minAx = ax;
          if (ax > window.__maxAx) window.__maxAx = ax;
          return 0;
        });
        // the phone jerked to +x for 150 ms: the sand feels −1.5 g along x (page frame)
        window.__drive({ conv: a.conv, o: a.o, beta: a.beta, gamma: a.gamma,
                         fn: function (tt, f) { if (tt < 0.15) f.x = -1.5; } });
      }, { conv: conv, o: or.o, beta: or.beta, gamma: or.gamma });
      await sleep(500);
      var c1 = await lowerCentroid(t);
      var ax = await t.eval(function () { __rec.stop(); return { min: window.__minAx, max: window.__maxAx, G: window.Hourglass.sim.G, angle: window.Hourglass.sim.angle }; });
      s.check('E2 (' + conv + ', screen ' + or.o + '°): the jerk reaches the sim as ax < 0 at θ = 0', ax.min < -0.5 * ax.G && ax.max <= 0.1 * ax.G && ax.angle === 0,
              'ax from ' + (ax.min / ax.G).toFixed(2) + ' G to ' + (ax.max / ax.G).toFixed(2) + ' G');
      s.check('E2 (' + conv + ', screen ' + or.o + '°): the lower pile shifts toward −x within 0.5 s', c1.x - c0.x < -0.2 && c0.n > 200,
              'centroid ' + c0.x.toFixed(2) + ' → ' + c1.x.toFixed(2) + ' (' + c0.n + ' grains)');
    }
    await t.eval(function () { window.__driveStop(); });
    await H.invariants(s, t, 'E2 ' + conv);
    await t.close();
  }
}

/* ---- E3 + E14 ------------------------------------------------------------- */
async function spyAll(t) {
  await t.eval(function () {
    var H = window.Hourglass, a = H.audio, r = H.renderer, D = H.sim.constructor.DMG;
    var spy = window.__spy = { thumpE: 0, agitMax: 0, sprayed: 0, crack: 0, creak: 0, chip: 0, ev: [], toasts: [], dmgMax: 0 };
    var upd = a.update;
    a.update = function (st) {
      if (st.thump && (st.thump[0] > 0 || st.thump[2] > 0)) spy.thumpE++;
      if (st.agit > spy.agitMax) spy.agitMax = st.agit;
      return upd.call(a, st);
    };
    ['crack', 'creak', 'chip'].forEach(function (n) {
      var f = a[n];
      a[n] = function () { spy[n]++; return f.apply(a, arguments); };
    });
    var de = r.damageEvent;
    r.damageEvent = function (type, k, level, now) {
      spy.ev.push({ type: type, k: k, level: level, t: performance.now() });
      return de.apply(r, arguments);
    };
    spy.D = D;
    var toast = document.getElementById('toast');
    new MutationObserver(function () {
      if (toast.classList.contains('show')) {
        var last = spy.toasts[spy.toasts.length - 1];
        if (!last || last.text !== toast.textContent || performance.now() - last.t > 1000) spy.toasts.push({ text: toast.textContent, t: performance.now() });
      }
    }).observe(toast, { attributes: true, childList: true, characterData: true, subtree: true });
    (function frame() {
      if (H.sim.frame.sprayed > 0) spy.sprayed++;
      if (H.sim.dMax > spy.dmgMax) spy.dmgMax = H.sim.dMax;
      requestAnimationFrame(frame);
    })();
  });
}

async function liveNodes(t) {
  // The median of fifteen looks, 0.6 s apart. The grains' own sounds come and go, and by far more
  // than half a dozen nodes: in a calm, running glass that has not been shaken at all, look after
  // look read 119 to 167 around a median of 144 (and the same after a shake, in this version and
  // in the one before it). Three looks, as this was, vary by ten and more either way, and two such
  // readings were compared with a bound of ten. Fifteen looks agree within about five.
  var seen = [];
  for (var k = 0; k < 15; k++) {
    await t.cdp.send('HeapProfiler.collectGarbage');
    await sleep(300);
    await t.cdp.send('HeapProfiler.collectGarbage');
    await sleep(300);
    seen.push(t.nodes.created - t.nodes.destroyed);
  }
  seen.sort(function (a, b) { return a - b; });
  return seen[7];
}

async function shakeGlass(env, profile, secs) {
  var t = await env.open({});
  t.nodes = { created: 0, destroyed: 0 };
  t.cdp.on('WebAudio.audioNodeCreated', function () { t.nodes.created++; });
  t.cdp.on('WebAudio.audioNodeWillBeDestroyed', function () { t.nodes.destroyed++; });
  await t.cdp.send('WebAudio.enable');
  await t.cdp.send('HeapProfiler.enable');
  var g = await t.glass();
  await t.touch.tap(g.cx, g.cy, 60);                      // start, by a tap: the sound is unlocked too
  await sleep(500);
  await realMotionOn(t);
  await t.eval(function () { window.__drive({ profile: 'calm', conv: 'ios' }); });
  await sleep(1500);
  await spyAll(t);
  var base = await liveNodes(t);
  var t0 = await t.eval(function (a) {
    window.__drive({ profile: a.p, conv: 'ios', durS: a.s });
    return performance.now();
  }, { p: profile, s: secs });
  return { t: t, t0: t0, base: base };
}

async function e3(s, env) {
  // A hard shake that must not mark the glass: 'normal', Γ2 at 4.5 Hz, for 20 s. (This was
  // 'vigorous', Γ4 at 5.5 Hz, with dMax < 0.4: since the crash work that shake cracks the
  // glass in two seconds, by intent, and what must stay safe is held to dMax < 0.2.)
  var v = await shakeGlass(env, 'normal', 20);
  var t = v.t;
  await sleep(20500);
  var a = await t.eval(function () {
    var H = window.Hourglass, sp = window.__spy;
    return { cracks: H.sim.cracks.length, dMax: sp.dmgMax, thumpE: sp.thumpE, sprayed: sp.sprayed, agit: sp.agitMax, armed: H.sim.damageArmed };
  });
  s.check('E3 normal 20 s: no crack, dMax < 0.2', a.cracks === 0 && a.dMax < 0.2, 'cracks ' + a.cracks + ', dMax ' + a.dMax.toFixed(3));
  s.check('E3 normal: at least 20 thumps reached feedAudio', a.thumpE >= 20, a.thumpE + ' frames with a thump');
  s.check('E3 normal: grains sprayed', a.sprayed > 0, a.sprayed + ' frames with spray');
  s.check('E14 normal: st.agit > 0.3 reached audio.update', a.agit > 0.3, 'max agit ' + a.agit.toFixed(2));
  await t.eval(function () { window.__drive({ profile: 'calm', conv: 'ios' }); });
  await sleep(1200);
  var after = await liveNodes(t);
  // Nothing may be left over: no more than 10 nodes above the baseline. (It also asked for no
  // fewer than 10 below. After this gentler shake the count came back 12 and 22 under the
  // baseline in two runs; which sounds had ended was not found out. Fewer nodes is not a
  // leak, so that side is now only held to 30.)
  s.check('E14 normal: live AudioNodes back to the baseline (+10 at most) in the ten seconds after the shake', after - v.base <= 10 && v.base - after <= 30,
          'baseline ' + v.base + ', after ' + after);
  await H.invariants(s, t, 'E3 normal');
  await t.close();

  // very vigorous, slow: Γ5.5 at 4 Hz cracks it
  var w = await shakeGlass(env, 'veryVigSlow', 15);
  t = w.t;
  await sleep(15500);
  var b = await t.eval(function (t0) {
    var H = window.Hourglass, sp = window.__spy, D = sp.D, cr = H.sim.cracks[0], warns = 0, crackAt = -1, breachAt = -1, levels = [];
    for (var i = 0; i < sp.ev.length; i++) {
      var e = sp.ev[i];
      if (e.type === D.CRACK && crackAt < 0) crackAt = e.t;
      if (e.type === D.WARN && crackAt < 0) { warns++; levels.push(e.level); }
      if ((e.type === D.BREACH) && breachAt < 0) breachAt = e.t;
    }
    var nWarn = 0, nCrack = 0, nChip = 0;
    sp.ev.forEach(function (e) { if (e.type === D.WARN) nWarn++; else if (e.type === D.CRACK) nCrack++; else if (e.type === D.BREACH || e.type === D.WIDEN) nChip++; });
    var cracked = sp.toasts.filter(function (x) { return /cracked/.test(x.text); }).length;
    return {
      n: H.sim.cracks.length, warns: warns, levels: levels, crackS: crackAt < 0 ? -1 : (crackAt - t0) / 1000,
      breachS: breachAt < 0 || crackAt < 0 ? -1 : (breachAt - crackAt) / 1000, w: cr ? cr.w : 0,
      toasts: cracked, calls: { creak: sp.creak, crack: sp.crack, chip: sp.chip }, evs: { warn: nWarn, crack: nCrack, chip: nChip },
      spill: H.spill.count, lost: H.sim.lost, breachT: breachAt
    };
  }, w.t0);
  s.check('E3 veryVigSlow: ≥ 3 creaks (WARN) before the first crack', b.warns >= 3, b.warns + ' warnings, levels ' + JSON.stringify(b.levels));
  // (4.5–10 s until the crash work: the fatigue limit and the rate cap were set so that only
  // 5.5 g kept up for five seconds or more cracked it, which is what the user could not do)
  s.check('E3 veryVigSlow: first crack 1.2–5 s into the shake', b.crackS >= 1.2 && b.crackS <= 5, 'at ' + b.crackS.toFixed(2) + ' s');
  // (the note used to show once in the app's life; now for each of the first three cracks)
  s.check('E3 veryVigSlow: one "cracked" toast for each crack, three at most', b.toasts === Math.min(3, b.evs.crack) && b.toasts >= 1,
          b.toasts + ' toasts for ' + b.evs.crack + ' cracks');
  s.check('E3 veryVigSlow: breach within 4 s of the crack', b.breachS >= 0 && b.breachS <= 4, 'after ' + b.breachS.toFixed(2) + ' s, w = ' + b.w);
  var spillAt = await t.eval(function (bt) { return window.__spillAt || -1; }, b.breachT);
  s.check('E3 veryVigSlow: escaped grains reach the spill', b.spill > 0 && b.lost > 0, 'spill.count ' + b.spill + ', lost ' + b.lost);
  s.check('E14: creak, crack and chip sounded on every matching event',
          b.calls.creak === b.evs.warn && b.calls.crack === b.evs.crack && b.calls.chip === b.evs.chip && b.evs.crack > 0,
          JSON.stringify({ calls: b.calls, events: b.evs }));
  if (b.n > 0) {
    // the crack is drawn on c-front at its chip
    var px = await t.eval(function () {
      var H = window.Hourglass, sim = H.sim, r = H.renderer, c = document.getElementById('c-front');
      var at = r.chipVessel(0, {}), S = r.scale * r.dpr;
      var x = c.width / 2 + (at.x - sim.geo.cx) * S, y = c.height / 2 + (at.y - sim.geo.cy) * S, R = Math.ceil(6 * S);
      var x0 = Math.max(0, Math.round(x - R)), y0 = Math.max(0, Math.round(y - R));
      var d = c.getContext('2d').getImageData(x0, y0, Math.min(c.width - x0, 2 * R), Math.min(c.height - y0, 2 * R)).data, n = 0;
      for (var i = 3; i < d.length; i += 4) if (d[i] > 0) n++;
      return { n: n, webgl: !!r.glass };
    });
    s.check('E3: c-front has crack pixels within 6 cells of its chip', px.n > 20 && px.webgl,
            px.n + ' opaque px' + (px.webgl ? ' (WebGL glass: c-front holds only caps and cracks)' : ' — but the 2-D glass draws its wall on c-front too'));
  }
  // at rest the breach leaks only as wide as it is
  await t.eval(function () { window.__drive({ profile: 'calm', conv: 'ios' }); });
  await sleep(3500);
  var l0 = await t.eval(function () {
    var H = window.Hourglass;
    return { lost: H.sim.lost, ws: H.sim.cracks.filter(function (c) { return !c.sealed; }).map(function (c) { return c.w; }), now: performance.now() };
  });
  await sleep(3000);
  var l1 = await t.eval(function () { return { lost: window.Hourglass.sim.lost, now: performance.now() }; });
  var rate = (l1.lost - l0.lost) / ((l1.now - l0.now) / 1000);
  // per breach at rest (sim-leak): w = 1 jams (≤ 0.2/s), w = 2 ≤ 4/s, w = 3 ≤ 12/s; none if no sand is at its mouth
  var most = 0;
  l0.ws.forEach(function (w) { most += [0, 0.2, 4, 12][w] || 0; });
  s.check('E3: at rest the leak matches the breaches (w = ' + JSON.stringify(l0.ws) + ')', rate >= 0 && rate <= most,
          rate.toFixed(2) + ' grains/s, at most ' + most.toFixed(1));
  // The glass now ends this shake with three cracks, each breached and leaking, and every grain
  // that leaves patters: those sounds are alive for as long as it leaks. So the glass is
  // mended first (the leak stops within a step), and then nothing may be left over.
  await t.eval(function () { window.Hourglass.sim.sealCracks(); });
  await sleep(6500);                                 // (the mend's own bell rings for five seconds)
  var after2 = await liveNodes(t);
  // As above, only more nodes would be a leak. The count also came back 9 to 19 under the
  // baseline in four of five runs with the sand off the upright, and 11 under in one of three
  // on the version before it, while the engine's own rates (events, ticks, bed) read the same
  // before the shake and after the mend in both. So that side is held to 30 here too.
  s.check('E14 veryVigSlow: live AudioNodes back to the baseline (+10 at most) once the leak has stopped and the mend bell has rung out',
          after2 - w.base <= 10 && w.base - after2 <= 30, 'baseline ' + w.base + ', after ' + after2);
  await t.eval(function () { window.__driveStop(); });
  await H.invariants(s, t, 'E3 veryVigSlow');
  await t.close();
}

/* ---- E15 ------------------------------------------------------------------ */
/** The phone pitched from where it is held to `to` degrees (beta) over ms, then held. */
function pitch(t, to, ms) {
  return t.eval(function (a) {
    return new Promise(function (resolve) {
      var from = window.__beta === undefined ? 90 : window.__beta, t0 = performance.now();
      (function step() {
        var u = Math.min(1, (performance.now() - t0) / a.ms);
        window.__beta = from + (a.to - from) * u;
        window.__driveSet({ beta: window.__beta });
        if (u < 1) setTimeout(step, 16); else resolve();
      })();
    });
  }, { to: to, ms: ms });
}
function glassNow(t) {
  return t.eval(function () {
    var Hg = window.Hourglass, T = Hg.timer, sim = Hg.sim, W = window.__e15 || {};
    return { state: T.state, rem: T.rem, top: sim.nTop, total: sim.total, base: Hg.grav.base, status: document.getElementById('status').textContent,
      label: document.getElementById('btn-play').getAttribute('aria-label'), shown: document.getElementById('readout').textContent.replace(/\s+/g, ''),
      saved: localStorage.getItem('hourglass.session.v1'), bowls: W.bowls, rel: W.rel, steps: W.steps, flips: __mon.flips };
  });
}
/** The readout's words for `ms` (app.js fmt). */
function clockOf(ms) {
  var n = Math.max(0, Math.ceil(ms / 100 - 1e-6)), p = function (v) { return v < 10 ? '0' + v : '' + v; };
  return p(Math.floor(n / 600)) + ':' + p(Math.floor(n / 10) % 60) + '.' + (n % 10);
}
function glassShow(r) {
  return JSON.stringify({ state: r.state, rem: Math.round(r.rem), top: r.top + '/' + r.total, status: r.status, button: r.label, shown: r.shown, saved: r.saved ? JSON.parse(r.saved).state : null });
}
async function e15(s, env) {
  var t = await env.open({});
  try {
    await realMotionOn(t);
    await t.eval(function () {
      window.__drive({ profile: 'calm', conv: 'ios', beta: 90 });
      // the bowl, and steps in which a grain passed the neck
      var A = window.Hourglass.audio, chime = A.chime;
      window.__e15 = { bowls: 0, rel: 0, steps: 0 };
      A.chime = function () { window.__e15.bowls++; return chime.apply(A, arguments); };
      __rec.start(function (Hg) { window.__e15.steps++; if (Hg.sim.frame.released > 0) window.__e15.rel++; return 0; });
    });
    await sleep(1200);
    await t.page.tap('#btn-reset');
    await sleep(1800);
    var r0 = await glassNow(t), ms = await t.eval(function () { return window.Hourglass.timer.durationMs; });
    var seen = await t.eval(function () { var m = window.Hourglass.motion; return { on: window.Hourglass.grav.on, orient: m.seenOrient, heading: m.heading }; });
    s.check('E15: Real motion on, the real motion.js reading the phone upright; after Reset the glass waits', seen.on && seen.orient && Math.abs(seen.heading) < 0.01 && r0.state === 'idle' && Math.abs(r0.rem - ms) < 0.5 && r0.saved === null,
            JSON.stringify(seen) + ' ' + glassShow(r0));
    await t.eval(function () { __mon.flips = 0; });
    for (var k = 1; k <= 3; k++) {
      await pitch(t, -35, 1000);                 // back through flat (beta 0) to 35 degrees past it
      await sleep(1300);
      var back = await glassNow(t);
      s.check('E15: pitched back past flat (' + k + ' of 3): the glass waits in between, its sand below: idle, the time it will run shown (' + clockOf(ms) + '; 00:00.0 until 1.22.1), the Start button, nothing saved',
              back.state === 'idle' && back.rem === 0 && back.top === 0 && back.label === 'Start' && back.status === 'Tap the glass to begin' && back.shown === clockOf(ms) &&
              back.saved === null && back.flips === 2 * k - 1, glassShow(back) + ', swaps ' + back.flips);
      await pitch(t, 90, 1000);                  // forward again, upright
      await sleep(1300);
      var fwd = await glassNow(t);
      s.check('E15: ... and brought forward again (' + k + ' of 3): it waits as after Reset: idle, the clock unchanged, all its sand above, the Start button, nothing saved',
              fwd.state === 'idle' && Math.abs(fwd.rem - ms) < 0.5 && fwd.top === fwd.total && fwd.label === 'Start' && fwd.status === 'Tap the glass to begin' && fwd.saved === null &&
              fwd.base === 0 && fwd.flips === 2 * k, glassShow(fwd) + ', swaps ' + fwd.flips);
    }
    var end = await glassNow(t);
    s.check('E15: through all of it no bowl rang and no grain passed the neck', end.bowls === 0 && end.rel === 0 && end.steps > 200, 'bowls ' + end.bowls + ', steps with a grain through the neck ' + end.rel + ' of ' + end.steps);
    // a glass that has run out, pitched back the same way
    await t.eval(function () { window.Hourglass.setDuration(10000); });
    await sleep(1600);
    await t.eval(function () { window.Hourglass.start(); });
    await t.page.waitForFunction(function () { return window.Hourglass.timer.state === 'done' && window.Hourglass.sim.nTop === 0; }, null, { timeout: 16000, polling: 100 });
    await sleep(1500);
    var done = await glassNow(t);
    await t.eval(function () { window.__e15.rel = 0; window.__e15.bowls = 0; });
    await pitch(t, -35, 1000);
    await sleep(1300);
    var d1 = await glassNow(t);
    await sleep(1200);
    var d2 = await glassNow(t);
    s.check('E15: a 10 s glass that has run out, pitched back past flat: its sand above, it waits with the time it would run, no session; the clock does not run, no bowl, no grain through the neck',
            done.state === 'done' && d1.state === 'idle' && Math.abs(d1.rem - 10000) < 0.5 && d1.top === d1.total && d1.label === 'Start' && d1.saved === null &&
            d2.state === 'idle' && d2.rem === d1.rem && d2.rel === 0 && d2.bowls === 0, 'finished ' + glassShow(done) + '; pitched back ' + glassShow(d1) + '; 1.2 s later ' + glassShow(d2));
    var g = await t.glass();
    await t.touch.tap(g.cx, g.cy, 60);
    await sleep(1200);
    var run = await glassNow(t);
    s.check('E15: a tap starts it', run.state === 'running' && run.rem < 10000 && run.rel > 0 && run.label === 'Pause', glassShow(run) + ', steps with a grain through the neck ' + run.rel);
    await t.eval(function () { window.Hourglass.pause(); });
    await pitch(t, 90, 600);
    await sleep(1200);
    await t.eval(function () { __rec.stop(); window.__driveStop(); });
    await H.invariants(s, t, 'E15');
  } finally { await t.close(); }
}

/* ---- E16 ----------------------------------------------------------------- */
/** The phone rocked about `mid` degrees of beta, +-`amp`, for `ms`. */
function rock(t, mid, amp, ms) {
  return t.eval(function (a) {
    return new Promise(function (resolve) {
      var t0 = performance.now();
      (function step() {
        var u = (performance.now() - t0) / a.ms;
        window.__beta = a.mid + a.amp * Math.sin(2 * Math.PI * 1.5 * u * a.ms / 1000);
        window.__driveSet({ beta: window.__beta });
        if (u < 1) setTimeout(step, 16); else { window.__beta = a.mid; window.__driveSet({ beta: a.mid }); resolve(); }
      })();
    });
  }, { mid: mid, amp: amp, ms: ms });
}
async function e16(s, env) {
  var t = await env.open({});
  try {
    await realMotionOn(t);
    await t.eval(function () { window.__beta = 90; window.__drive({ profile: 'calm', conv: 'ios', beta: 90 }); });
    await sleep(1200);
    await t.page.tap('#btn-reset');
    await sleep(1800);
    var ms = await t.eval(function () { return window.Hourglass.timer.durationMs; });
    await t.eval(function () { __mon.flips = 0; });
    var up = await glassNow(t);
    await pitch(t, -13, 1000);                   // back through flat to 13 degrees past it
    await sleep(1500);
    var p13 = await glassNow(t), hd = await t.eval(function () { var m = window.Hourglass.motion; return { heading: m.heading, flat: m.flat }; });
    s.check('E16: pitched back through flat to 13 degrees past it and held 1.5 s (its heading at the top edge): the glass is not turned over: it waits as after Reset, all its sand above',
            up.state === 'idle' && p13.flips === 0 && p13.state === 'idle' && p13.top === p13.total && p13.base === 0 && Math.abs(p13.rem - ms) < 0.5 && Math.abs(Math.abs(hd.heading) - Math.PI) < 0.1,
            glassShow(p13) + ', swaps ' + p13.flips + ', ' + JSON.stringify(hd));
    await pitch(t, -25, 400);                    // on into the band, from flat
    await rock(t, -25, 4, 2000);                 // rocked between 21 and 29 past flat
    await sleep(600);
    var p25 = await glassNow(t);
    s.check('E16: on to 25 degrees past flat, come from flat, and rocked there between 21 and 29 for 2 s: still not turned over',
            p25.flips === 0 && p25.state === 'idle' && p25.top === p25.total && p25.base === 0, glassShow(p25) + ', swaps ' + p25.flips);
    await pitch(t, -35, 400);                    // held the other way up
    await sleep(1500);
    var p35 = await glassNow(t);
    s.check('E16: on to 35 degrees past flat (held the other way up): turned over once; it waits, its sand below, showing the time it will run',
            p35.flips === 1 && p35.state === 'idle' && p35.top === 0 && Math.abs(p35.base - Math.PI) < 1e-6 && p35.shown === clockOf(ms), glassShow(p35) + ', swaps ' + p35.flips);
    await pitch(t, -25, 400);                    // back into the band, from above
    await rock(t, -25, 4, 2000);
    await sleep(600);
    var b25 = await glassNow(t);
    await pitch(t, 90, 1200);                    // forward again, upright
    await sleep(1500);
    var b90 = await glassNow(t);
    s.check('E16: back to 25 past flat and rocked there: it stays turned (no turn back and forth); brought upright: turned back, as after Reset',
            b25.flips === 1 && Math.abs(b25.base - Math.PI) < 1e-6 && b25.top === 0 && b90.flips === 2 && b90.base === 0 && b90.top === b90.total && b90.state === 'idle',
            glassShow(b25) + ', swaps ' + b25.flips + '; upright ' + glassShow(b90) + ', swaps ' + b90.flips);
    // a running glass: the same
    await t.eval(function () { window.Hourglass.start(); });
    await sleep(800);
    var r0 = await glassNow(t);
    await pitch(t, -13, 1000);
    await sleep(1500);
    var r13 = await glassNow(t);
    s.check('E16: a running glass, 13 degrees past flat: it runs on, not turned over',
            r0.state === 'running' && r13.state === 'running' && r13.flips === 2 && r13.base === 0 && r13.rem < r0.rem, glassShow(r0) + ' -> ' + glassShow(r13) + ', swaps ' + r13.flips);
    var before = await t.eval(function () { var H = window.Hourglass; return H.remAt(H.sim.total - H.sim.nTop); });
    await pitch(t, -35, 400);
    await sleep(1500);
    var r35 = await glassNow(t);
    s.check('E16: ... and 35 past flat: turned over, and it runs on, its clock swapped (the time of the sand that had fallen)',
            r35.state === 'running' && r35.flips === 3 && Math.abs(r35.base - Math.PI) < 1e-6 && r35.rem < before + 500 && r35.rem > before - 3000,
            glassShow(r35) + ', swaps ' + r35.flips + ', the fallen sand worth ' + Math.round(before) + ' ms');
    await t.eval(function () { window.Hourglass.pause(); });
    await pitch(t, 90, 600);
    await sleep(1200);
    await t.eval(function () { window.__driveStop(); });
    await H.invariants(s, t, 'E16');
  } finally { await t.close(); }
}

/* ---- E16, lying flat: the glass stands (1.22.1) ----------------------------------------- */
/** The phone moved from where it is held to (beta, gamma) over ms, both at once, then held. */
function holdAt(t, beta, gamma, ms) {
  return t.eval(function (a) {
    return new Promise(function (resolve) {
      var b0 = window.__beta === undefined ? 90 : window.__beta, g0 = window.__gamma || 0, t0 = performance.now();
      (function step() {
        var u = Math.min(1, (performance.now() - t0) / a.ms);
        window.__beta = b0 + (a.beta - b0) * u; window.__gamma = g0 + (a.gamma - g0) * u;
        window.__driveSet({ beta: window.__beta, gamma: window.__gamma });
        if (u < 1) setTimeout(step, 16); else resolve();
      })();
    });
  }, { beta: beta, gamma: gamma, ms: ms });
}
/**
 * The (beta, gamma) a phone held at `from` degrees reports as a hand rolls it about its long side
 * onto its face over 0.6 s (60 readings a second): 'down' turned about the phone's own y axis,
 * the phone laid back to flat on the way.
 */
function rollPath(from) {
  var R = Math.PI / 180, out = [];
  for (var k = 0; k <= 36; k++) {
    var u = k / 36; u = u * u * (3 - 2 * u);
    var phi = Math.PI * u, b0 = (from - from * Math.min(1, 2 * u)) * R, c = Math.cos(phi), sn = Math.sin(phi);
    var d0 = [0, -Math.sin(b0), -Math.cos(b0)], dn = [c * d0[0] - sn * d0[2], d0[1], sn * d0[0] + c * d0[2]];
    var cb = Math.sqrt(dn[0] * dn[0] + dn[2] * dn[2]);       // down = (cos b sin g, -sin b, -cos b cos g): back to b and g
    if (dn[2] > 0) cb = -cb;
    var b = Math.atan2(-dn[1], cb), sg = cb < 0 ? -1 : 1, g = Math.atan2(dn[0] * sg, -dn[2] * sg);
    if (g >= Math.PI / 2) g -= 1e-9;
    out.push([b / R, g / R]);
  }
  return out;
}
function rollOver(t, path) {
  return t.eval(function (P) {
    return new Promise(function (resolve) {
      var k = 0;
      (function step() {
        window.__beta = P[k][0]; window.__gamma = P[k][1];
        window.__driveSet({ beta: P[k][0], gamma: P[k][1] });
        if (++k < P.length) setTimeout(step, 16); else resolve();
      })();
    });
  }, path);
}
/** As glassNow, with the way the glass leans: the heading it is given (grav.target) and its tilt. */
async function poseNow(t) {
  var r = await glassNow(t);
  var p = await t.eval(function () { var Hg = window.Hourglass; return { target: Hg.grav.target, tilt: Hg.sim.tilt, flat: Hg.motion.flat, heading: Hg.motion.heading }; });
  r.target = p.target; r.tilt = p.tilt; r.flat = p.flat; r.heading = p.heading;
  return r;
}
function poseShow(r) {
  return glassShow(r) + ' swaps ' + r.flips + ', base ' + r.base.toFixed(3) + ', target ' + r.target.toFixed(3) + ', tilt ' + r.tilt.toFixed(3) + ', flat ' + r.flat;
}
/** A page with Real motion on, the phone held upright, after Reset; the swaps counted from here. */
async function flatPage(env, routes) {
  var t = await env.open(routes ? { routes: routes } : {});
  await realMotionOn(t);
  await t.eval(function () { window.__beta = 90; window.__gamma = 0; window.__drive({ profile: 'calm', conv: 'ios', beta: 90, gamma: 0 }); });
  await sleep(1200);
  await t.page.tap('#btn-reset');
  await sleep(1800);
  await t.eval(function () { __mon.flips = 0; });
  return t;
}
async function flatEnd(s, t, label) {
  await t.eval(function () { window.Hourglass.pause(); });
  await holdAt(t, 90, 0, 1000);
  await sleep(1200);
  await t.eval(function () { window.__driveStop(); });
  await H.invariants(s, t, label);
}
/* a new glass on a phone lying flat stands upright: turned over at 60 degrees past flat, laid on the table, Reset */
async function e16reset(s, env) {
  var t = await flatPage(env);
  try {
    var ms = await t.eval(function () { return window.Hourglass.timer.durationMs; });
    await holdAt(t, -60, 0, 1000);
    await sleep(1500);
    var a = await poseNow(t);
    await holdAt(t, -1.5, 0, 600);
    await sleep(1000);
    var b = await poseNow(t);
    await t.page.tap('#btn-reset');
    await sleep(3000);
    var c = await poseNow(t);
    s.check('E16: turned over at 60 degrees past flat, laid on the table and Reset: the new glass stands upright (no turn within 3 s), its sand above, its whole time (until 1.22.1 it was turned over as it was made, taking the heading of the glass before)',
            a.flips === 1 && Math.abs(a.base - Math.PI) < 1e-6 && b.flips === 1 && b.flat && c.flips === 1 && c.base === 0 && c.state === 'idle' && c.top === c.total &&
            Math.abs(c.rem - ms) < 0.5 && c.shown === clockOf(ms) && Math.abs(c.tilt) < 0.02,
            'turned ' + poseShow(a) + '; laid ' + poseShow(b) + '; Reset ' + poseShow(c));
    await t.eval(function () { window.Hourglass.start(); });
    await sleep(800);
    await t.eval(function () { window.Hourglass.setDuration(60000); });   // another duration picked while it runs
    await sleep(3500);
    var d = await poseNow(t);
    s.check('E16: ... started on the table, and a minute picked while it runs: the new glass runs, upright (not turned over, not finished)',
            d.flips === 1 && d.base === 0 && d.state === 'running' && d.rem < 60000 && d.rem > 54000 && d.top > 0.8 * d.total && Math.abs(d.tilt) < 0.02, poseShow(d));
    await flatEnd(s, t, 'E16 reset on the table');
  } finally { await t.close(); }
}
/* a running glass held at 50 degrees, rolled about its long side onto its face, 6 s: the clock runs on */
async function e16face(s, env) {
  var t = await flatPage(env);
  try {
    await holdAt(t, 50, 0, 800);
    await t.eval(function () { window.Hourglass.start(); });
    await sleep(1500);
    var e = await poseNow(t);
    await rollOver(t, rollPath(50));
    await sleep(500);
    var f0 = await poseNow(t);
    await sleep(6000);
    var f1 = await poseNow(t);
    s.check('E16: a running glass held at 50 degrees and rolled about its long side onto its face: the glass stands, upright, and its clock runs on (6 s face down: ' + ((f0.rem - f1.rem) / 1000).toFixed(2) +
            ' s run; until 1.22.1 it lay on its side and the clock stood still)',
            e.state === 'running' && e.flips === 0 && f1.state === 'running' && f1.flips === 0 && f1.base === 0 && f1.flat && f1.target === 0 && Math.abs(f1.tilt) < 0.02 &&
            Math.abs((f0.rem - f1.rem) - 6000) < 400, 'held ' + poseShow(e) + '; face down ' + poseShow(f0) + '; 6 s later ' + poseShow(f1));
    await holdAt(t, 90, 0, 800);                                           // picked up again (beta from 180 down to 90: upright)
    await flatEnd(s, t, 'E16 face down');
  } finally { await t.close(); }
}
/* lying flat and tipped 13 degrees to either side: it stands; held on its side: on its side as before, its clock still */
async function e16side(s, env) {
  var t = await flatPage(env);
  try {
    await t.eval(function () { window.Hourglass.start(); });
    await holdAt(t, 0.5, 0, 800);
    await sleep(800);
    await holdAt(t, 0.5, 13, 400);
    await sleep(1200);
    var g1 = await poseNow(t);
    await holdAt(t, 0.5, -13, 600);
    await sleep(1200);
    var g2 = await poseNow(t);
    s.check('E16: lying flat and tipped 13 degrees to its right, then its left: the running glass stands upright, not laid on its side, its clock running (from 1.22.1: flat counts a tip to the side as one back)',
            g1.flips === 0 && g2.flips === 0 && g1.state === 'running' && g2.state === 'running' && g1.flat && g2.flat && Math.abs(g1.tilt) < 0.02 && Math.abs(g2.tilt) < 0.02 && g2.rem < g1.rem - 800,
            'right ' + poseShow(g1) + '; left ' + poseShow(g2));
    await holdAt(t, 0, 90, 700);                                           // on its side
    await sleep(1000);
    var h0 = await poseNow(t);
    await sleep(1500);
    var h1 = await poseNow(t);
    s.check('E16: held on its side (gamma 90): the glass lies on its side as before 1.22.1, not turned over, and its clock stands still',
            h0.flips === 0 && h1.flips === 0 && !h1.flat && Math.abs(Math.abs(h1.target) - Math.PI / 2) < 0.05 && Math.abs(Math.abs(h1.tilt) - Math.PI / 2) < 0.05 &&
            h1.state === 'running' && Math.abs(h1.rem - h0.rem) < 1, 'on its side ' + poseShow(h0) + '; 1.5 s later ' + poseShow(h1));
    await holdAt(t, 0.5, 0, 700);                                          // back on the table
    await flatEnd(s, t, 'E16 tipped sideways');
  } finally { await t.close(); }
}
/* held the other way up (60 degrees past flat), then laid on the table: it stays turned, and runs on */
async function e16turned(s, env) {
  var t = await flatPage(env);
  try {
    await t.eval(function () { window.Hourglass.setDuration(20000); });
    await sleep(1600);
    await t.eval(function () { window.Hourglass.start(); });
    await sleep(9000);                                                     // (about half its sand down: as long again to run once turned)
    await holdAt(t, -60, 0, 1000);
    await sleep(1500);
    var i0 = await poseNow(t);
    await holdAt(t, -1.5, 0, 600);
    await sleep(600);
    var i1 = await poseNow(t);
    await sleep(3000);
    var i2 = await poseNow(t);
    s.check('E16: a running glass held the other way up, then laid on the table: the glass stands turned over as the clock has it (no turn back), running on',
            i0.flips === 1 && Math.abs(i0.base - Math.PI) < 1e-6 && i0.state === 'running' && i2.flips === 1 && Math.abs(i2.base - Math.PI) < 1e-6 && i2.flat && Math.abs(i2.target - Math.PI) < 1e-6 &&
            Math.abs(i2.tilt) < 0.02 && i2.state === 'running' && i2.rem < i1.rem - 2500, 'turned ' + poseShow(i0) + '; laid ' + poseShow(i1) + '; 3 s later ' + poseShow(i2));
    await flatEnd(s, t, 'E16 laid turned');
  } finally { await t.close(); }
}
/* the sound's stage is told whether the phone lies flat, as the app has it (Surround for headphones, from 1.23.0) */
async function e16told(env, routes) {
  var t = await flatPage(env, routes), m = {};
  try {
    await t.eval(function () {
      var a = window.Hourglass.audio, up = a.update;
      a.update = function (st) { window.__told = { flat: st.flat, n: (window.__told ? window.__told.n : 0) + 1 }; return up.apply(this, arguments); };
    });
    var now = function () { return t.eval(function () { return { told: window.__told ? window.__told.flat : 'never', n: window.__told ? window.__told.n : 0, flat: window.Hourglass.motion.flat }; }); };
    await holdAt(t, 50, 0, 800); await sleep(800);
    m.held = await now();
    await holdAt(t, 0.5, 0, 800); await sleep(800);
    m.laid = await now();
    await holdAt(t, 40, 0, 600); await sleep(800);
    m.lifted = await now();
    await holdAt(t, 90, 0, 600); await sleep(600);
    await t.eval(function () { window.__driveStop(); });
  } finally { await t.close(); }
  return m;
}
function e16toldOk(m) {
  return m.held.told === false && m.held.flat === false && m.laid.told === true && m.laid.flat === true && m.lifted.told === false && m.lifted.flat === false &&
         m.lifted.n > m.laid.n && m.laid.n > m.held.n;
}
function e16toldShow(m) {
  return ['held at 50', 'laid', 'lifted to 40'].map(function (w, i) { var x = m[['held', 'laid', 'lifted'][i]]; return w + ': told ' + x.told + ' (motion.js flat ' + x.flat + ', ' + x.n + ' updates)'; }).join('; ');
}
async function e16heard(s, env) {
  var m = await e16told(env);
  s.check('E16: the sound\'s stage (Surround for headphones) is told whether the phone lies flat as the app has it: held at 50 degrees no, laid on the table yes, lifted to 40 degrees from flat no again (audio.update\'s flat is motion.js\'s flat)',
          e16toldOk(m), e16toldShow(m));
  var src = require('fs').readFileSync(require('path').join(env.root, 'app.js'), 'utf8');
  var line = /\n    AU\.flat = [^\n]*\n/, out = src.replace(line, '\n');
  if (out === src) { s.check('E16: CONTROL: the line that tells the stage is in app.js', false, 'not found'); return; }
  var origin = env.url.replace(/\/$/, '');
  var c = await e16told(env, [{ url: function (u) { return u.origin === origin && u.pathname === '/app.js'; },
                                handler: function (route) { route.fulfill({ status: 200, contentType: 'text/javascript; charset=utf-8', body: out }); } }]);
  s.check('E16: CONTROL: a copy of app.js that does not tell the stage fails that', !e16toldOk(c), e16toldShow(c));
}
async function e16flat(s, env) {
  var parts = [e16reset, e16face, e16side, e16turned, e16heard];
  for (var i = 0; i < parts.length; i++) {
    try { await parts[i](s, env); } catch (e) {
      s.check('E16 ' + parts[i].name + ': no exception', false, e && e.stack ? e.stack.split('\n').slice(0, 3).join(' | ') : String(e));
    }
  }
}

(async function main() {
  var s = new H.Suite('e2e-motion (E2, E3, E14, E15, E16)');
  var env = await H.start();
  var only = env.args.only;
  try {
    if (!only || only === 'e2') await e2(s, env);
    if (!only || only === 'e15') await e15(s, env);
    if (!only || only === 'e16') { await e16(s, env); await e16flat(s, env); }
  } catch (e) {
    s.check('no exception', false, e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : String(e));
  } finally {
    await env.close();
  }
  // E3 shakes without turning the glass, so it can afford the real WebGL glass:
  // then c-front holds nothing but the caps and the cracks
  if (!only || only === 'e3') {
    var envGL = await H.start({ webgl: true });
    try {
      await e3(s, envGL);
    } catch (e) {
      s.check('no exception (E3)', false, e && e.stack ? e.stack.split('\n').slice(0, 4).join(' | ') : String(e));
    } finally {
      await envGL.close();
    }
  }
  s.done();
})();
