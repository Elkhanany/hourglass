#!/usr/bin/env node
/*
 * The look in the app (release 1.14.0): the sand and the frame's finish, chosen apart.
 *
 *   DEFAULT  with nothing saved: Sahara Quartz over walnut, drawn by the renderer's own bundle
 *            (its colour table and every static layer exactly what setTheme('sahara') draws),
 *            the page's colours the style sheet's own, the chip, the sand and the finish shown
 *   SANDS    each of the nineteen tapped in Tune: its own sand in the glass over the caps the frame
 *            had, the page's colours and the chip, one radio checked, saved; one of the six
 *            over its own caps is the renderer's own bundle again
 *   FINISH   each of the six finishes tapped: the caps change and the sand stays; hidden while
 *            the frame is off; and each of the ten awareness frames: its band inlaid in its own wood or
 *            metal, told to the renderer by its name (#80)
 *   CUSTOM   Custom tapped with no colour made yet starts from a sea green and shows the well;
 *            a colour let go in the well is kept as asked and used clamped (the well shows the
 *            colour really used); 'custom' brings the last colour back; the page wears it
 *   DRAG     a colour dragged in the well: the colour table at most once a frame, the glass and
 *            frame not drawn again, nothing saved, until it is let go
 *   CHIP     the sand's name at the top opens Tune at the sands, from whichever tab was shown last: the
 *            heading Colour just under the tabs, the sand in the glass checked, in view and given the
 *            focus, one of the folded awareness sands too; while a theme is on at the themes, on the card
 *            chosen. Nothing of the look is saved, drawn or faded, the page itself does not scroll, a glass
 *            that runs runs on, and closing gives the focus back to the name
 *   GROUPS   the sands of Tune are one radio group in two, each under a heading that is seen and that
 *            names it (the nine and Custom; the ten awareness sands): one stop for Tab, and the arrow
 *            keys, Home and End go through both; Custom's colour row stands between them (#79)
 *   FOLD     the ten awareness sands and the ten awareness frames come folded, each under one row, a
 *            button 44 px tall that says what it opens and whether it is open: out of sight, out of the
 *            Tab order; a key or a tap opens them and folds them again; the group of the choice in use
 *            is open by itself, also when the app starts with one saved, and stays open (#80)
 *   THEMES   the awareness themes (#81): one line of twelve cards at the top of the Sand tab, one radio
 *            group: None, This month, and the ten, the present month's first, each with its swatch, its
 *            name, its colour and its month in words. One tap: sand, frame and glow, one save, one
 *            cross-fade, the theme's name on the chip; None gives the person's own sand and frame back,
 *            a custom one too; a sand or a frame changed by hand, a colour dragged in the well and
 *            Hourglass.setTheme end the theme, what is in the glass is kept, and None is brought into view;
 *            a reload keeps it, and nothing else is seen first; the reset link ends it; the arrow keys,
 *            Home and End go through the cards, each brought whole into view, none under 44 px
 *   MONTH    This month under a set date: the theme of the day, a month's several in turn; the person's own
 *            look in a month without one, which a sand changed by hand is part of; the cards right on the
 *            new day too when Tune was left open under None, and a chosen theme's card in view, the
 *            keyboard's focus still on it; the day changed
 *            while the app is open (looked at every 10 s, and back at the front) and while it is closed; a
 *            glass that runs or is paused keeps its look until it ends or is made new, through a
 *            reload too; dark and light are never touched; the same with Reduce Motion
 *   BACK     more of This month: a sequence standing in a rest, and a paused glass closed and opened
 *            again, keep the theme they began in; another duration brings the day's; and a glass that waits
 *            has the day's as the app comes back: by the store app's shell, by visibilitychange, by pageshow
 *            (--only back; with --only running too)
 *   FRAME    a frame of one's own or none, and the themes: a theme shows its frame over a None, which stays
 *            saved, and the card None, a month without a theme, a sand changed by hand and a reload give the bare
 *            glass back; None tapped under a theme ends it; a finish tapped turns the frame on for good; the reset link too
 *   SAVES    a save with a theme on opened by release 1.26.1 is the person's own sand and frame, and back
 *            again; the store app's shell is told the card chosen, and it comes back from what it kept; None, alone and
 *            under a theme, to release 1.27.0 and back
 *   SHIM     Hourglass.setTheme(id) is still the material of old: that sand over its own caps
 *   RELOAD   a sand, a finish and a custom colour come back after a reload
 *   NARROW   at 320 px: four sands a row in both groups, four frames a row in both groups, every name whole, the well 44 px
 *   PILL     each of the ten themes' names at the top, on a phone on its side and on narrow ones upright (with
 *            the real-motion button and without): whole in its pill, at most two lines, clear of the button
 *            beside it, the pill 44 px wide at least, and the buttons on the screen and no further along than a
 *            sand's name puts them (#81)
 *   BAR      with a mouse the line of theme cards has a bar of its own to drag; on a phone it has none, and
 *            stands as high as its cards (#81); and the keyboard's ring round a fold's row is whole (#80)
 *   EDGE     White's pale accent in the light look: a thin ring gives Play and the chosen pills their edge, on
 *            the bar 1.6 to 2.2 : 1, with their shading as it was, and through the fade; no other sand has it; the
 *            shading and the ring are there without color-mix too; and Set, the shape's button and Try again
 *            on the sheets have the ring (#79)
 *   ACCENT   each of the nineteen and a custom sand chosen in Tune, in both looks: the selected pill and
 *            the Start button wear that sand's own accent, and no two of the twenty are alike (at least
 *            10 apart, CIEDE2000: 1.20.0's black sand and lapis were golds 4.3 and 6.0 from sahara's)
 *            (release 1.20.1); pictures of the bottom bar for each go to $HOURGLASS_SHOTS
 *   NAMES    a save whose theme is a name every object has ({ v: 2, theme: 'valueOf' }) starts the
 *            app with the default look, saved so; a sound character 'toString' and an ambience
 *            'constructor' come up as the default sound, saved so (release 1.15.1)
 *
 * Every check has a control: a copy of the app (or of its style sheet) with one thing wrong
 * must fail it.
 *
 *   node tools/test/app-look.test.js [--root <dir>] [--port <n>] [--only <part>]
 */
'use strict';
var fs = require('fs');
var path = require('path');
var H = require('./stubs/harness.js');
var tune = require('./lib/tune.js');
var colour = require('./lib/colour.js');
var base = require('./lib/base.js');
var SHOTS = process.env.HOURGLASS_SHOTS || '';
var sleep = H.sleep;
var KEY = 'hourglass.settings.v1';
var SIX = ['sahara', 'volcanic', 'moonstone', 'lapis', 'rosequartz', 'seaglass'];
var NINE = SIX.concat(['garnet', 'olivine', 'amethyst']);
var AWARE = ['pink', 'gold', 'teal', 'lightblue', 'limegreen', 'darkblue', 'white', 'purple', 'grey', 'black'];   // (the awareness sands, #79)
var ALL = NINE.concat(AWARE);
var CAPS = { walnut: 'sahara', brass: 'volcanic', silver: 'moonstone', gold: 'lapis', copper: 'rosequartz', driftwood: 'seaglass' };
// the awareness frames (#80): each its band's wood or metal, as the theme whose caps they are
var BANDS = { pinkband: 'sahara', goldband: 'sahara', tealband: 'rosequartz', lightblueband: 'sahara', limegreenband: 'sahara', darkblueband: 'moonstone',
              whiteband: 'sahara', purpleband: 'lapis', greyband: 'sahara', blackband: 'moonstone' };
var NAMES = { sahara: 'Sahara Quartz', volcanic: 'Volcanic Black', moonstone: 'Moonstone', lapis: 'Lapis Lazuli', rosequartz: 'Rose Quartz', seaglass: 'Sea Glass',
              garnet: 'Red Garnet', olivine: 'Olivine', amethyst: 'Amethyst',
              pink: 'Pink', gold: 'Gold', teal: 'Teal', lightblue: 'Light Blue', limegreen: 'Lime Green', darkblue: 'Dark Blue', white: 'White', purple: 'Purple', grey: 'Grey', black: 'Black' };

/* ---- a copy with something broken, for a control (as app-tune makes them) ---------------- */
function broken(env, file, change) {
  var src = fs.readFileSync(path.join(env.root, file), 'utf8'), out = change(src);
  if (out === src) throw new Error('app-look: the control\'s change to ' + file + ' changed nothing');
  var type = /\.css$/.test(file) ? 'text/css' : /\.html$/.test(file) ? 'text/html' : 'text/javascript';
  var names = file === 'index.html' ? ['/', '/index.html'] : ['/' + file], origin = env.url.replace(/\/$/, '');
  return {
    url: function (u) { return u.origin === origin && names.indexOf(u.pathname) >= 0; },
    handler: function (route) { route.fulfill({ status: 200, contentType: type + '; charset=utf-8', body: out }); }
  };
}
function swap(from, to) {
  return function (src) {
    var n = src.split(from).length - 1;
    if (n !== 1) throw new Error('app-look: a control\'s text is in the file ' + n + ' times: ' + from.slice(0, 60));
    return src.replace(from, to);
  };
}
function add(text) { return function (src) { return src + '\n' + text + '\n'; }; }

/* ---- the page's side ----------------------------------------------------------------------- */
function pageInit() {
  window.__look = {
    hash: function (a) {
      var h = 2166136261 >>> 0, i;
      for (i = 0; i < a.length; i++) { h ^= a[i]; h = Math.imul(h, 16777619) >>> 0; }
      return h;
    },
    /** A hash of the colour table and of each static layer the renderer draws. */
    picture: function () {
      var R = window.Hourglass.renderer, L = window.__look;
      return L.hash(R.lut) + ' ' + ['c-back', 'c-front', 'c-light'].map(function (id) {
        var c = document.getElementById(id), x = c.getContext('2d');
        return L.hash(new Uint32Array(x.getImageData(0, 0, c.width, c.height).data.buffer));
      }).join(' ');
    },
    /** What the page shows of the look, and what the renderer and the save hold. */
    state: function () {
      var Hg = window.Hourglass, R = Hg.renderer, P = window.HourglassPhysics, root = document.documentElement;
      var st = JSON.parse(localStorage.getItem('hourglass.settings.v1') || '{}'), capOf = null, k;
      for (k in P.THEMES) if (P.THEMES[k].cap === R.theme.cap) capOf = k;
      var on = function (q) { return Array.prototype.map.call(document.querySelectorAll(q + ' [aria-checked="true"]'), function (b) { return b.dataset.sand || b.dataset.finish; }).join(); };
      var well = document.getElementById('sand-color'), rows = document.getElementById('sandcolor-rows');
      return {
        look: R.look, sandOf: (function () { for (var s in P.SANDS) if (P.SANDS[s].sand === R.theme.sand) return s; return R.theme.id; })(),
        capOf: capOf, inlaid: !!R.look.finish && R.theme.cap === P.FINISHES[R.look.finish].cap && Array.isArray(R.theme.cap.band), bundle: R.theme === P.THEMES[R.theme.id],
        data: root.getAttribute('data-theme'), chip: document.getElementById('theme-name').textContent, chipLabel: document.getElementById('btn-theme').getAttribute('aria-label'),
        inline: root.style.getPropertyValue('--accent'), accent: getComputedStyle(root).getPropertyValue('--accent').trim(),
        sands: on('#sands'), finishes: on('#finishes'),
        well: { shown: !!rows && !rows.hidden, value: well ? well.value : null },
        orb: document.getElementById('orb-custom').style.background,
        frame: R.frame,
        saved: { sand: st.sand, sandColor: st.sandColor, finish: st.finish, theme: st.theme, frame: st.frame },
        fading: document.getElementById('assembly').classList.contains('fade')
      };
    }
  };
}
function state(t) { return t.eval(function () { return window.__look.state(); }); }
function js(x) { return JSON.stringify(x); }
async function settle(t) {
  await t.page.waitForFunction(function () { return !document.getElementById('assembly').classList.contains('fade'); }, null, { timeout: 4000 }).catch(function () {});
  await sleep(120);
}

/* ---- DEFAULT --------------------------------------------------------------------------------- */
async function defaults(env, o) {
  var t = await env.open(Object.assign({ init: pageInit, rawStorage: {} }, o || {}));
  try {
    await sleep(900);
    var m = { a: await state(t) };
    m.pic = await t.eval(function () {
      var R = window.Hourglass.renderer, L = window.__look, out = { now: L.picture() };
      R.setTheme('sahara');
      out.bundle = L.picture();
      return out;
    });
    m.sheet = await t.eval(function () {
      var root = document.documentElement, was = root.getAttribute('data-theme');
      root.setAttribute('data-theme', 'sahara');
      var c = getComputedStyle(root).getPropertyValue('--accent').trim();
      root.setAttribute('data-theme', was);
      return c;
    });
    m.errors = t.errors.slice();
    return m;
  } finally { await t.close(); }
}
function defaultsOk(m) {
  var a = m.a;
  return {
    ok: js(a.look) === js({ sand: 'sahara', material: 'sahara' }) && a.bundle && a.capOf === 'sahara' && a.data === 'sahara' && a.chip === 'Sahara Quartz' &&
        a.chipLabel === 'Sahara Quartz, change the sand' && a.inline === '' && a.accent === '#e9b872' && a.sands === 'sahara' && a.finishes === 'walnut' && !a.well.shown && a.frame === true && a.saved.frame === true &&
        a.saved.sand === 'sahara' && a.saved.finish === 'walnut' && a.saved.sandColor === '' && a.saved.theme === 'sahara' && m.pic.now === m.pic.bundle && m.errors.length === 0,
    detail: js(a) + ' picture ' + m.pic.now + (m.pic.now === m.pic.bundle ? ' = ' : ' FOR ') + m.pic.bundle + ' ' + m.errors.slice(0, 2).join(' | ')
  };
}

/* ---- SANDS, FINISH, CHIP, SHIM, RELOAD ------------------------------------------------------- */
async function walk(env, o) {
  var t = await env.open(Object.assign({ init: pageInit }, o || {})), m = { sands: {}, finishes: {}, bundles: {} };
  try {
    await sleep(900);
    for (var i = 0; i < ALL.length; i++) {
      await tune.tap(t, '#sands [data-sand="' + ALL[i] + '"]');
      await settle(t);
      m.sands[ALL[i]] = await state(t);
    }
    // the six finishes, under Red Garnet
    await tune.tap(t, '#sands [data-sand="garnet"]'); await settle(t);
    var fins = Object.keys(CAPS);
    for (i = 0; i < fins.length; i++) {
      await tune.tap(t, '#finishes [data-finish="' + fins[i] + '"]');
      await settle(t);
      m.finishes[fins[i]] = await state(t);
    }
    // the ten awareness frames, under the same sand
    m.bands = {}; fins = Object.keys(BANDS);
    for (i = 0; i < fins.length; i++) {
      await tune.tap(t, '#finishes [data-finish="' + fins[i] + '"]');
      await settle(t);
      m.bands[fins[i]] = await state(t);
    }
    // one of the six over its own caps: the renderer's own bundle, picture for picture
    await tune.tap(t, '#sands [data-sand="lapis"]'); await settle(t);
    await tune.tap(t, '#finishes [data-finish="gold"]'); await settle(t);
    m.lapisGold = await state(t);
    m.lapisPic = await t.eval(function () { var R = window.Hourglass.renderer, L = window.__look, a = L.picture(); R.setTheme('lapis'); return [a, L.picture()]; });
    // None: the bare glass, the finish kept; and that finish again
    await tune.tap(t, '#finishes [data-finish="none"]'); await settle(t);
    m.frameOff = await state(t);
    await tune.tap(t, '#finishes [data-finish="gold"]'); await settle(t);
    m.frameOn = await state(t);
    // the shim: the material of old
    await tune.close(t);
    await t.eval(function () { window.Hourglass.setTheme('moonstone'); });
    await settle(t);
    m.shim = await state(t);
    // a reload keeps a sand and a finish
    await t.eval(function () { window.Hourglass.setSand('olivine'); window.Hourglass.setFinish('copper'); });
    await settle(t);
    await t.page.reload();
    await t.page.waitForFunction(function () { return window.Hourglass && window.__look; }, null, { timeout: 20000 });
    await sleep(900);
    m.reload = await state(t);
    m.errors = t.errors.slice();
    return m;
  } finally { await t.close(); }
}
/** The choice of Tune's Frame, whether the glass has one, and what is saved of it. */
function frameSays(a) { return (a.finishes || 'NOTHING') + ', ' + (a.frame ? 'framed' : 'bare') + ', saved ' + a.saved.frame + ' ' + a.saved.finish; }
function walkOk(m) {
  var sBad = [], fBad = [];
  var finishWas = 'walnut';
  ALL.forEach(function (id) {
    var a = m.sands[id], own = SIX.indexOf(id) >= 0;
    if (!a || a.sandOf !== id || a.look.sand !== id || a.capOf !== CAPS[finishWas] || a.data !== id || a.chip !== NAMES[id] || a.sands !== id || a.finishes !== finishWas ||
        a.saved.sand !== id || a.saved.finish !== finishWas || a.saved.theme !== (own ? id : 'seaglass') || a.inline !== '' || a.fading || a.bundle !== (id === 'sahara'))
      sBad.push(id + ' ' + js(a));
  });
  Object.keys(CAPS).forEach(function (f) {
    var a = m.finishes[f];
    if (!a || a.capOf !== CAPS[f] || a.look.material !== CAPS[f] || a.sandOf !== 'garnet' || a.finishes !== f || a.sands !== 'garnet' || a.saved.finish !== f || a.saved.sand !== 'garnet' || a.bundle)
      fBad.push(f + ' ' + js(a));
  });
  var bBad = [];
  Object.keys(BANDS).forEach(function (f) {
    var a = m.bands[f];
    if (!a || !a.inlaid || a.look.finish !== f || a.look.material !== BANDS[f] || a.sandOf !== 'garnet' || a.finishes !== f || a.saved.finish !== f || a.saved.sand !== 'garnet' || a.bundle)
      bBad.push(f + ' ' + js(a));
  });
  var lg = m.lapisGold;
  return {
    sands: { ok: sBad.length === 0, detail: sBad.length ? sBad.slice(0, 2).join(' | ') : 'the nineteen, each over walnut, Sahara Quartz alone the bundle' },
    finish: { ok: fBad.length === 0, detail: fBad.slice(0, 2).join(' | ') || 'the six caps under Red Garnet' },
    none: { ok: frameSays(m.frameOff) === 'none, bare, saved false gold' && frameSays(m.frameOn) === 'gold, framed, saved true gold' && m.frameOff.sandOf === 'lapis' && m.frameOn.sandOf === 'lapis',
            detail: 'None: ' + frameSays(m.frameOff) + '; Gold: ' + frameSays(m.frameOn) },
    bands: { ok: bBad.length === 0, detail: bBad.slice(0, 2).join(' | ') || 'the ten, each in its own wood or metal' },
    bundle: { ok: lg.bundle && lg.sandOf === 'lapis' && lg.capOf === 'lapis' && m.lapisPic[0] === m.lapisPic[1], detail: js(lg.look) + ' bundle ' + lg.bundle + ' picture ' + m.lapisPic.join(' / ') },
    shim: { ok: m.shim.bundle && m.shim.sandOf === 'moonstone' && m.shim.capOf === 'moonstone' && m.shim.saved.finish === 'silver' && m.shim.saved.theme === 'moonstone' && m.shim.finishes === 'silver',
            detail: js(m.shim) },
    reload: { ok: m.reload.sandOf === 'olivine' && m.reload.capOf === 'rosequartz' && m.reload.sands === 'olivine' && m.reload.finishes === 'copper' && m.reload.chip === 'Olivine', detail: js(m.reload) },
    errors: { ok: m.errors.length === 0, detail: m.errors.slice(0, 2).join(' | ') }
  };
}

/* ---- CUSTOM and DRAG ------------------------------------------------------------------------- */
async function custom(env, o) {
  var t = await env.open(Object.assign({ init: pageInit }, o || {})), m = {};
  try {
    await sleep(900);
    m.before = await state(t);
    await tune.tap(t, '#sands [data-sand="custom"]'); await settle(t);
    m.first = await state(t);
    m.firstClamp = await t.eval(function () { var P = window.HourglassPhysics; return P.customSand.clamp(185, 0.5, 0.5); });
    // white, let go in the well: kept as asked, used clamped, the well showing what is used
    await tune.show(t, '#sand-color');
    await t.eval(function () {
      var w = document.getElementById('sand-color');
      w.value = '#ffffff'; w.dispatchEvent(new Event('input', { bubbles: true })); w.dispatchEvent(new Event('change', { bubbles: true }));
    });
    await settle(t);
    m.white = await state(t);
    m.whiteUsed = await t.eval(function () {
      var R = window.Hourglass.renderer, P = window.HourglassPhysics, c = P.customSand.clamp(0, 0, 1);
      return { clamp: c, sand: [R.theme.sand.h, R.theme.sand.s, R.theme.sand.l], tokens: P.customSand(0, 0, 1).ui.accent };
    });
    // a drag: thirty inputs in one go, then two frames: the table once, no static layer, nothing saved
    m.drag = await t.eval(function () {
      return new Promise(function (resolve) {
        var R = window.Hourglass.renderer, n = { live: 0, full: 0, statics: 0 }, sl = R.setLook, ds = R.drawStatic, w = document.getElementById('sand-color');
        var savedWas = localStorage.getItem('hourglass.settings.v1');
        R.setLook = function (look, live) { if (live) n.live++; else n.full++; return sl.apply(R, arguments); };
        R.drawStatic = function () { n.statics++; return ds.apply(R, arguments); };
        for (var i = 0; i < 30; i++) { w.value = '#' + (0x206040 + i * 0x020100).toString(16); w.dispatchEvent(new Event('input', { bubbles: true })); }
        requestAnimationFrame(function () { requestAnimationFrame(function () {
          var mid = { live: n.live, full: n.full, statics: n.statics, saved: localStorage.getItem('hourglass.settings.v1') === savedWas, look: R.look.sand };
          w.dispatchEvent(new Event('change', { bubbles: true }));
          var end = { live: n.live, full: n.full, statics: n.statics, saved: JSON.parse(localStorage.getItem('hourglass.settings.v1')).sandColor };
          R.setLook = sl; R.drawStatic = ds;
          resolve({ mid: mid, end: end, value: w.value });
        }); });
      });
    });
    // another sand, then Custom again: the colour comes back
    await tune.tap(t, '#sands [data-sand="seaglass"]'); await settle(t);
    m.away = await state(t);
    await tune.tap(t, '#sands [data-sand="custom"]'); await settle(t);
    m.back = await state(t);
    // a reload: the custom sand chosen, its colour
    await tune.close(t);
    await t.eval(function () { window.Hourglass.setSand('custom'); }); await settle(t);
    await t.page.reload();
    await t.page.waitForFunction(function () { return window.Hourglass && window.__look; }, null, { timeout: 20000 });
    await sleep(900);
    m.reload = await state(t);
    m.errors = t.errors.slice();
    return m;
  } finally { await t.close(); }
}
function hex(c) {
  // (as the app writes it: the colour { h, s, l } as #rrggbb)
  var s = c.s, l = c.l, k = function (n) { return (n + c.h / 30) % 12; }, a = s * Math.min(l, 1 - l);
  var f = function (n) { var v = Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)))); return (v < 16 ? '0' : '') + v.toString(16); };
  return '#' + f(0) + f(8) + f(4);
}
function customOk(m) {
  var f = m.first, w = m.white, u = m.whiteUsed, d = m.drag;
  return {
    first: { ok: !m.before.well.shown && f.look.sand && typeof f.look.sand === 'object' && f.saved.sand === 'custom' && f.saved.sandColor === '185,0.5,0.5' && f.sands === 'custom' &&
                 f.well.shown && f.well.value === hex(m.firstClamp) && f.chip === 'Custom' && f.data === null && f.inline !== '' && f.orb !== '' && f.capOf === 'sahara' && f.saved.theme === 'sahara',
             detail: js(f) },
    white: { ok: w.saved.sandColor === '0,0,1' && js(w.look.sand) === js({ h: 0, s: 0, l: 1 }) && u.sand[0] === Math.round(u.clamp.h) && u.sand[2] === u.clamp.l && u.clamp.l < 1 &&
                 w.well.value === hex(u.clamp) && w.well.value !== '#ffffff' && w.inline === u.tokens,
             detail: 'saved ' + w.saved.sandColor + ', used ' + js(u.sand) + ' (clamp ' + js(u.clamp) + '), the well ' + w.well.value + ', accent ' + w.inline + ' for ' + u.tokens },
    drag: { ok: d.mid.live >= 1 && d.mid.live <= 2 && d.mid.full === 0 && d.mid.statics === 0 && d.mid.saved && typeof d.mid.look === 'object' && d.end.full === 1 && d.end.statics >= 1 && /^\d/.test(d.end.saved),
            detail: js(d) },
    again: { ok: m.away.sandOf === 'seaglass' && m.away.orb !== '' && m.back.saved.sand === 'custom' && m.back.saved.sandColor === m.drag.end.saved && m.back.well.shown,
             detail: js(m.away.saved) + ' → ' + js(m.back.saved) },
    reload: { ok: m.reload.saved.sand === 'custom' && m.reload.look.sand && typeof m.reload.look.sand === 'object' && m.reload.well.shown && m.reload.inline !== '' && m.reload.chip === 'Custom', detail: js(m.reload) },
    errors: { ok: m.errors.length === 0, detail: m.errors.slice(0, 2).join(' | ') }
  };
}

/* ---- NAMES ----------------------------------------------------------------------------------- */
// A saved name that every object has ('valueOf', 'toString', 'constructor') is no theme, sound
// character or ambience: until 1.15.1 such a theme passed the store's check and was kept and saved
// (in 1.13.0 it stopped the app at every launch; from 1.14.0 the look is drawn from the sand and
// the finish, which check their names properly), and the sounds' names were kept and saved.
async function names(env, o) {
  var m = {}, cases = [['theme', { v: 2, theme: 'valueOf' }], ['sound', { v: 2, realSand: false, character: 'toString', ambience: 'constructor' }]];
  for (var i = 0; i < cases.length; i++) {
    var raw = {}, t;
    raw[KEY] = cases[i][1];
    try { t = await env.open(Object.assign({ init: pageInit, rawStorage: raw }, o || {})); }
    catch (e) { m[cases[i][0]] = { started: false, why: String(e && e.message || e).split('\n')[0] }; continue; }
    try {
      await sleep(900);
      m[cases[i][0]] = await t.eval(function (k) {
        var st = JSON.parse(localStorage.getItem(k) || '{}'), L = window.__look.state();
        return { started: true, data: L.data, sandOf: L.sandOf, capOf: L.capOf, saved: { theme: st.theme, sand: st.sand, finish: st.finish, character: st.character, ambience: st.ambience },
                 sound: { character: window.Hourglass.audio.character, ambience: window.Hourglass.audio.ambience } };
      }, KEY);
      m[cases[i][0]].errors = t.errors.filter(function (e) { return !/WebGPU|realsand/i.test(e); });
    } finally { await t.close(); }
  }
  return m;
}
function namesOk(m) {
  var th = m.theme, so = m.sound;
  return {
    theme: { ok: !!th.started && th.data === 'sahara' && th.sandOf === 'sahara' && th.capOf === 'sahara' && th.saved.theme === 'sahara' && th.saved.sand === 'sahara' &&
                 th.saved.finish === 'walnut' && th.errors.length === 0, detail: js(th) },
    sound: { ok: !!so.started && so.saved.character === 'asmr' && so.saved.ambience === 'none' && so.sound.character === 'asmr' && so.sound.ambience === 'none' &&
                 so.errors.length === 0, detail: js(so) }
  };
}

/* ---- GROUPS (#79) ---------------------------------------------------------------------------- */
async function groups(env, o) {
  var t = await env.open(Object.assign({ init: pageInit }, o || {})), m = { keys: [] };
  try {
    await sleep(900);
    await tune.tap(t, '#sands [data-sand="custom"]'); await settle(t);
    await tune.show(t, '#sands [data-sand="pink"]');
    m.shape = await t.eval(function () {
      var g = document.getElementById('sands'), body = document.querySelector('#sheet-settings .sheet-body');
      var row = document.getElementById('sandcolor-rows').getBoundingClientRect(), of = function (id) { return document.querySelector('#sands [data-sand="' + id + '"]').getBoundingClientRect(); };
      return {
        role: g.getAttribute('role'), inner: g.querySelectorAll('[role="radiogroup"]').length,
        stops: Array.prototype.filter.call(g.querySelectorAll('[role="radio"]'), function (b) { return b.tabIndex === 0; }).length,
        groups: Array.prototype.map.call(g.querySelectorAll('[role="group"]'), function (q) {
          var h = document.getElementById(q.getAttribute('aria-labelledby')), r = h && h.getBoundingClientRect(), first = q.querySelector('[role="radio"]').getBoundingClientRect();
          return { name: h ? h.textContent : null, over: !!r && r.width > 0 && r.height > 0 && r.bottom <= first.top + 1 && getComputedStyle(h).visibility === 'visible',
                   ids: Array.prototype.map.call(q.querySelectorAll('[data-sand]'), function (b) { return b.dataset.sand; }).join() };
        }),
        rowBetween: row.height > 0 && row.top >= of('custom').bottom - 1 && row.bottom <= of('pink').top + 1,
        scrolls: body.scrollHeight > body.clientHeight + 1
      };
    });
    await t.page.focus('#sands [data-sand="custom"]');
    for (var k of ['ArrowRight', 'ArrowLeft', 'End', 'ArrowRight', 'End', 'Home']) {
      await t.page.keyboard.press(k); await settle(t);
      m.keys.push(await t.eval(function () {
        var on = document.querySelectorAll('#sands [aria-checked="true"]'), a = document.activeElement;
        return on.length === 1 && a === on[0] ? a.dataset.sand : (a && a.dataset.sand) + ' of ' + on.length;
      }));
    }
    m.errors = t.errors.slice();
    return m;
  } finally { await t.close(); }
}
function groupsOk(m) {
  var g = m.shape;
  return { ok: g.role === 'radiogroup' && g.inner === 0 && g.stops === 1 && g.groups.length === 2 && g.groups.every(function (x) { return x.over; }) &&
               g.groups[0].name === 'Colour' && g.groups[0].ids === NINE.concat(['custom']).join() && g.groups[1].name === 'Awareness colours' && g.groups[1].ids === AWARE.join() &&
               g.rowBetween && g.scrolls && m.keys.join() === 'pink,custom,black,sahara,black,sahara' && m.errors.length === 0,
           detail: js(m) };
}

/* ---- FOLD (#80) ------------------------------------------------------------------------------ */
var FOLDS = { sands: { row: '#aware-open', box: 'aware-sands', name: 'Awareness colours', group: '#sands', one: '[data-sand="pink"]', other: '[data-sand="garnet"]' },
              frames: { row: '#aware-frames-open', box: 'aware-frames', name: 'Awareness frames', group: '#finishes', one: '[data-finish="pinkband"]', other: '[data-finish="walnut"]' } };
function foldNow(t, f) {
  return t.eval(function (f) {
    var row = document.querySelector(f.row), box = document.getElementById(f.box), r = row.getBoundingClientRect(), rs = box.querySelectorAll('[role="radio"]');
    var body = document.querySelector('#sheet-settings .sheet-body').getBoundingClientRect(), b = box.getBoundingClientRect();
    return { tag: row.tagName, name: row.textContent.trim(), expanded: row.getAttribute('aria-expanded'), controls: row.getAttribute('aria-controls'), held: row.getAttribute('aria-disabled') === 'true',
             tall: r.height, wide: r.width, choices: rs.length, drawn: Array.prototype.filter.call(rs, function (x) { return x.getClientRects().length > 0; }).length,
             inView: b.height > 0 && b.top >= body.top - 1 && b.bottom <= body.bottom + 1 };
  }, f);
}
/** The part of the page the Tab key goes to from `sel`: the row, or outside the group, or a choice of the folded one. */
async function tabFrom(t, sel, f) {
  await t.page.focus(sel);
  await t.page.keyboard.press('Tab');
  return t.eval(function (f) {
    var a = document.activeElement;
    return a === document.querySelector(f.row) ? 'the row' : document.getElementById(f.box).contains(a) ? 'a choice' : document.querySelector(f.group).contains(a) ? 'the group' : 'past it';
  }, f);
}
async function folds(env, o) {
  var t = await env.open(Object.assign({ init: pageInit }, o || {})), m = { fresh: {}, saved: {} }, k, f, x;
  try {
    await sleep(900);
    for (k in FOLDS) {
      f = FOLDS[k]; x = m.fresh[k] = {};
      await tune.show(t, f.row);
      x.came = await foldNow(t, f);
      x.tab1 = await tabFrom(t, f.group + ' [aria-checked="true"]', f);
      x.tab2 = await tabFrom(t, f.row, f);
      await t.page.focus(f.row);
      await t.page.keyboard.press('Enter'); await tune.rest(t);
      x.key = await foldNow(t, f);
      await t.page.tap(f.row); await tune.rest(t);
      x.again = await foldNow(t, f);
      await tune.tap(t, f.group + ' ' + f.one); await settle(t);       // (the row tapped on the way)
      await t.page.evaluate(function (q) { window.__tune.intoView(q); }, f.row); await tune.rest(t);
      await t.page.tap(f.row, { force: true }); await tune.rest(t);      // (aria-disabled: Playwright would wait for it)
      x.held = await foldNow(t, f);
      await tune.tap(t, f.group + ' ' + f.other); await settle(t);
      x.left = await foldNow(t, f);
      await t.page.evaluate(function (q) { window.__tune.intoView(q); }, f.row); await tune.rest(t);
      await t.page.tap(f.row); await tune.rest(t);
      x.folded = await foldNow(t, f);
    }
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  t = await env.open(Object.assign({ init: pageInit, storage: { 'hourglass.settings.v1': { sand: 'grey', finish: 'greyband' } } }, o || {}));
  try {
    await sleep(900);
    for (k in FOLDS) {
      await tune.show(t, FOLDS[k].row);
      m.saved[k] = await foldNow(t, FOLDS[k]);
    }
    m.errors = m.errors.concat(t.errors);
    return m;
  } finally { await t.close(); }
}
function foldsOk(m) {
  function shut(a) { return a.expanded === 'false' && a.drawn === 0 && !a.held; }
  function open(a, held) { return a.expanded === 'true' && a.drawn === 10 && a.held === held; }
  var out = {};
  Object.keys(FOLDS).forEach(function (k) {
    var f = FOLDS[k], x = m.fresh[k], c = x.came;
    out[k] = { ok: c.tag === 'BUTTON' && c.name === f.name && c.controls === f.box && c.tall >= 44 && c.wide >= 44 && c.choices === 10 && shut(c) && x.tab1 === 'the row' && x.tab2 === 'past it' &&
                   open(x.key, false) && x.key.inView && shut(x.again) && open(x.left, false) && shut(x.folded), detail: js(x) };
    out[k + 'Held'] = { ok: open(x.held, true) && open(m.saved[k], true), detail: 'chosen ' + js(x.held) + ', saved ' + js(m.saved[k]) };
  });
  out.errors = { ok: m.errors.length === 0, detail: m.errors.slice(0, 2).join(' | ') };
  return out;
}

/* ---- THEMES, MONTH and SAVES (#81) ----------------------------------------------------------- */
// The table the owner signed off (#77): id, name, sand, colour in words, month in words.
var THEMES = [['breast', 'Breast cancer', 'pink', 'Pink', 'October'], ['childhood', 'Childhood cancer', 'gold', 'Gold', 'September'], ['ovarian', 'Ovarian cancer', 'teal', 'Teal', 'September'],
              ['prostate', 'Prostate cancer', 'lightblue', 'Light Blue', 'September'], ['lymphoma', 'Lymphoma', 'limegreen', 'Lime Green', 'September'],
              ['colorectal', 'Colorectal cancer', 'darkblue', 'Dark Blue', 'March'], ['lung', 'Lung cancer', 'white', 'White', 'November'],
              ['pancreatic', 'Pancreatic cancer', 'purple', 'Purple', 'November'], ['brain', 'Brain cancer', 'grey', 'Grey', 'May'], ['melanoma', 'Melanoma and skin cancer', 'black', 'Black', 'May']];
var THEME = {};
THEMES.forEach(function (x) { THEME[x[0]] = { name: x[1], sand: x[2], finish: x[2] + 'band', month: x[4] }; });
/**
 * `new Date()` at noon of a day that can be set (__setDay, kept over a reload; Date.now, the timers and a
 * date asked for by its parts are untouched), and what a theme does, counted: saves of the settings, looks given to the
 * renderer, cross-fades begun. And the sand the page wears in every frame, with how much of the opening veil is left.
 */
function themeInit() {
  var Real = Date, off = 0, set = Storage.prototype.setItem, n = window.__n = { saves: 0, looks: 0, fades: 0 };
  window.__setDay = function (y, m, d) {
    set.call(localStorage, '__day', [y, m, d].join());
    off = new Real(y, m - 1, d, 12).getTime() - Real.now();
  };
  var kept = localStorage.getItem('__day');
  window.__setDay.apply(null, kept ? kept.split(',').map(Number) : [2026, 10, 5]);
  function D() {
    if (!arguments.length) return new Real(Real.now() + off);
    return new (Function.prototype.bind.apply(Real, [null].concat(Array.prototype.slice.call(arguments))))();
  }
  D.prototype = Real.prototype; D.now = Real.now; D.UTC = Real.UTC; D.parse = Real.parse;
  window.Date = D;
  Storage.prototype.setItem = function (k) { if (k === 'hourglass.settings.v1') n.saves++; return set.apply(this, arguments); };
  window.__worn = [];
  (function frame() {
    var veil = document.getElementById('veil'), W = window.Hourglass;
    if (veil) window.__worn.push([+getComputedStyle(veil).opacity, document.documentElement.getAttribute('data-theme'), W ? W.renderer.look.sand : null]);
    if (window.__worn.length < 240) requestAnimationFrame(frame);
  })();
  document.addEventListener('DOMContentLoaded', function () {
    if (!window.Hourglass) return;
    var R = window.Hourglass.renderer, a = document.getElementById('assembly'), was = false;
    ['setLook', 'setTheme'].forEach(function (k) { var f = R[k]; R[k] = function () { n.looks++; return f.apply(R, arguments); }; });
    new MutationObserver(function () { var now = a.classList.contains('fade'); if (now && !was) n.fades++; was = now; }).observe(a, { attributes: true, attributeFilter: ['class'] });
  });
}
function themeInits() { return '(' + pageInit + ')();(' + themeInit + ')();'; }
async function themePage(env, o, saved, day) {
  var raw = {};
  raw[KEY] = Object.assign({ v: 3, realSand: false, hintTips: true }, saved);
  if (day) raw.__day = day;
  var t = await env.open(Object.assign({ init: new Function(themeInits()), rawStorage: raw }, o || {}));
  await sleep(900);
  return t;
}
/** state(), with the card chosen and the counts since the last time. */
function themeState(t) {
  return t.eval(function () {
    var s = window.__look.state(), st = JSON.parse(localStorage.getItem('hourglass.settings.v1')), n = window.__n, W = window.Hourglass;
    var on = document.querySelectorAll('#themes [aria-checked="true"]'), m = document.querySelector('#themes [data-aware="month"] .sm');
    var out = { sand: s.look.sand, finish: s.look.finish || s.look.material, own: [st.sand, st.finish].join(), aware: st.aware, card: Array.prototype.map.call(on, function (b) { return b.dataset.aware; }).join(),
                chip: s.chip, label: s.chipLabel, worn: s.data, sands: s.sands, finishes: s.finishes, month: m && m.textContent, state: W.timer.state, n: [n.saves, n.looks, n.fades].join(),
                look: (document.documentElement.getAttribute('data-look') || 'dark') + ' ' + st.background, folds: ['aware-sands', 'aware-frames'].map(function (i) { return document.getElementById(i).hidden ? 'shut' : 'open'; }).join() };
    n.saves = n.looks = n.fades = 0;
    return out;
  });
}
/** What is wrong with a state for a theme on (`id`), under the card `card`, with the person's own look `own`. */
function wears(a, id, card, own) {
  var x = THEME[id];
  return a.sand === x.sand && a.finish === x.finish && a.worn === x.sand && a.sands === x.sand && a.finishes === x.finish && a.chip === x.name && a.label === x.name + ', change the theme' &&
         a.own === own && a.aware === card && a.card === card && a.folds === 'open,open';
}
/** ... and for none: the sand and the finish in the glass are the person's own. */
function wearsOwn(a, card, sand, finish, material) {
  return a.sand === sand && a.finish === material && a.worn === sand && a.sands === sand && a.finishes === finish && a.chip === NAMES[sand] && a.label === NAMES[sand] + ', change the sand' && a.own === sand + ',' + finish && a.aware === card && a.card === card;
}
function card(id) { return '#themes [data-aware="' + id + '"]'; }

async function themes(env, o) {
  var t = await themePage(env, o, { sand: 'garnet', finish: 'copper', background: 'light' }), m = { on: {}, keys: [] };
  try {
    await tune.show(t, card('none'));
    m.line = await t.eval(function () {
      var g = document.getElementById('themes'), h = document.getElementById(g.getAttribute('aria-labelledby')), bs = Array.prototype.slice.call(g.children), body = document.querySelector('#sheet-settings .sheet-body');
      return { role: g.getAttribute('role'), name: h && h.textContent, first: g.parentElement.querySelector('[role="radiogroup"]') === g, tops: bs.map(function (b) { return Math.round(b.getBoundingClientRect().top); }).filter(function (y, i, a) { return a.indexOf(y) === i; }).length,
               small: bs.filter(function (b) { var r = b.getBoundingClientRect(); return r.width < 44 || r.height < 44; }).length, scrolls: g.scrollWidth > g.clientWidth, wide: body.scrollWidth <= body.clientWidth,
               stops: bs.filter(function (b) { return b.tabIndex === 0; }).length, radios: bs.filter(function (b) { return b.getAttribute('role') === 'radio' && b.tagName === 'BUTTON'; }).length,
               cards: bs.map(function (b) { return b.dataset.aware + '|' + b.querySelector('.nm').textContent + '|' + b.querySelector('.sm').textContent; }), orbs: bs.map(function (b) { return b.querySelector('.orb').className.replace('orb orb-', ''); }).join() };
    });
    await themeState(t);
    for (var i = 0; i < THEMES.length; i++) { await tune.tap(t, card(THEMES[i][0])); await settle(t); m.on[THEMES[i][0]] = await themeState(t); }
    await tune.tap(t, '#sands [data-sand="black"]'); await settle(t);
    m.same = await themeState(t);                       // (the sand the theme has already: nothing is changed)
    await tune.tap(t, card('none')); await settle(t);
    m.none = await themeState(t);
    // a theme, then a sand by hand; None is that look, and a theme and None again give it back
    await tune.tap(t, card('breast')); await settle(t); await themeState(t);
    await tune.tap(t, '#sands [data-sand="olivine"]'); await settle(t);
    m.sandBy = await themeState(t);
    await tune.tap(t, card('none')); await settle(t);
    m.sandNone = await themeState(t);
    // ... then a frame by hand
    await tune.tap(t, card('ovarian')); await settle(t);
    await tune.tap(t, '#finishes [data-finish="walnut"]'); await settle(t);
    m.frameBy = await themeState(t);
    // a custom sand of one's own comes back in its colour
    await t.eval(function () { window.Hourglass.setSand({ h: 185, s: 0.5, l: 0.5 }); }); await settle(t);
    await tune.tap(t, card('lung')); await settle(t);
    m.customOn = await themeState(t);
    m.customCard = await t.eval(function () { var b = document.querySelector('#themes [data-aware="none"] .orb'); return b.style.background === document.getElementById('orb-custom').style.background && b.style.background !== ''; });
    await tune.tap(t, card('none')); await settle(t);
    m.customOff = await t.eval(function () { var s = window.__look.state(); return { look: s.look.sand, chip: s.chip, well: s.well.shown, saved: s.saved.sandColor }; });
    // the keys, on the line: from None; each card taken brought whole into view
    await tune.show(t, card('none'));
    await t.page.focus(card('none'));
    for (var k of ['ArrowRight', 'ArrowRight', 'End', 'ArrowRight', 'ArrowLeft', 'Home']) {
      await t.page.keyboard.press(k); await settle(t);
      m.keys.push(await t.eval(function () {
        var a = document.activeElement, r = a.getBoundingClientRect(), g = document.getElementById('themes').getBoundingClientRect(), on = document.querySelectorAll('#themes [aria-checked="true"]');
        return (a === on[0] && on.length === 1 && a.tabIndex === 0 ? a.dataset.aware : 'ASTRAY') + (r.left >= g.left - 0.5 && r.right <= g.right + 0.5 ? '' : ' CUT');
      }));
    }
    // a theme far along the line ended by hand: the card chosen then, None, is in view (inLine: the card checked, and whether it lies in the line)
    m.inLine = [];
    await tune.tap(t, card('lung')); await settle(t); m.inLine.push(await inLine(t));
    await tune.tap(t, '#sands [data-sand="olivine"]'); await settle(t); m.inLine.push(await inLine(t));
    // ... by a colour dragged in the well: looked at while it is dragged (nothing is saved yet), and let go
    await tune.tap(t, card('pancreatic')); await settle(t); m.inLine.push(await inLine(t)); await themeState(t);
    await well(t, 'input', '#3377bb'); await sleep(120);
    m.inLine.push(await inLine(t)); m.dragged = await themeState(t);
    await well(t, 'change', '#3377bb'); await settle(t);
    m.dropped = await themeState(t);
    // ... and by Hourglass.setTheme
    await tune.tap(t, card('colorectal')); await settle(t); m.inLine.push(await inLine(t)); await themeState(t);
    await t.eval(function () { window.Hourglass.setTheme('lapis'); }); await settle(t);
    m.inLine.push(await inLine(t)); m.setTheme = await themeState(t);
    // a theme chosen by hand and a reload: the theme, its card, and no other sand on the page or in the glass from the first frame that is seen
    await t.eval(function () { window.Hourglass.setSand('garnet'); window.Hourglass.setFinish('copper'); }); await settle(t);
    await tune.tap(t, card('breast')); await settle(t);
    await t.page.reload();
    await t.page.waitForFunction(function () { return window.Hourglass && window.__look; }, null, { timeout: 20000 });
    await sleep(1800);
    m.reload = await themeState(t);
    m.seen = await t.eval(function () { var w = window.__worn.filter(function (x) { return x[0] < 0.999; }); return { frames: w.length, sands: w.map(function (x) { return x[1] + '/' + x[2]; }).filter(function (x, i, a) { return a.indexOf(x) === i; }).join() }; });
    // the reset link ends it
    await tune.show(t, '#tune-reset'); await themeState(t);
    await tune.tap(t, '#tune-reset'); await sleep(700); await t.page.tap('#tune-reset'); await settle(t);
    m.reset = await themeState(t);
    m.errors = t.errors.slice();
    return m;
  } finally { await t.close(); }
}
/** The card checked, whether it lies whole inside the line, and whether None does. */
function inLine(t) {
  return t.eval(function () {
    var g = document.getElementById('themes'), l = g.getBoundingClientRect();
    function inside(b) { var r = b.getBoundingClientRect(); return r.width > 0 && r.left >= l.left - 0.5 && r.right <= l.right + 0.5; }
    var on = g.querySelectorAll('[aria-checked="true"]');
    return (on.length === 1 ? on[0].dataset.aware : on.length + ' cards') + (on[0] && inside(on[0]) ? ' in' : ' out') + (inside(g.querySelector('[data-aware="none"]')) ? '' : ', None out');
  });
}
/** What the browser's picker tells the colour well: 'input' as the colour is dragged, 'change' as it is let go. */
function well(t, kind, hex) {
  return t.eval(function (a) { var w = document.getElementById('sand-color'); w.value = a[1]; w.dispatchEvent(new Event(a[0], { bubbles: true })); }, [kind, hex]);
}
function themesOk(m) {
  var l = m.line, want = ['none|None|Your own sand and frame', 'month|This month|Breast cancer'].concat(THEMES.map(function (x) { return x[0] + '|' + x[1] + '|' + x[3] + ', ' + x[4] + (x[0] === 'breast' ? ', this month' : ''); }));
  var bad = THEMES.filter(function (x) { var a = m.on[x[0]]; return !wears(a, x[0], x[0], 'garnet,copper') || a.n !== '1,1,1' || a.look !== 'light light'; }).map(function (x) { return x[0] + ' ' + js(m.on[x[0]]); });
  return {
    line: { ok: l.role === 'radiogroup' && l.name === 'Awareness themes' && l.first && l.tops === 1 && l.small === 0 && l.scrolls && l.wide && l.stops === 1 && l.radios === 12 && js(l.cards) === js(want) &&
                l.orbs === ['garnet', 'pink'].concat(THEMES.map(function (x) { return x[2]; })).join(), detail: js(l) },
    tap: { ok: bad.length === 0, detail: bad.slice(0, 2).join(' | ') || 'the ten, each one save, one look, one cross-fade' },
    none: { ok: wearsOwn(m.none, 'none', 'garnet', 'copper', 'rosequartz') && m.none.n === '1,1,1' && m.same.n === '0,0,0' && m.same.aware === 'melanoma', detail: js(m.none) + ', the theme\'s own sand tapped: ' + js(m.same) },
    byHand: { ok: m.sandBy.sand === 'olivine' && m.sandBy.finish === 'pinkband' && m.sandBy.own === 'olivine,pinkband' && m.sandBy.card === 'none' && m.sandBy.aware === 'none' && m.sandBy.chip === 'Olivine' && m.sandBy.n === '1,1,1' &&
                  m.sandNone.sand === 'olivine' && m.sandNone.own === 'olivine,pinkband' && m.frameBy.sand === 'teal' && m.frameBy.finish === 'sahara' && m.frameBy.own === 'teal,walnut' && m.frameBy.card === 'none' && m.frameBy.chip === 'Teal',
              detail: js(m.sandBy) + ' ' + js(m.frameBy) },
    inView: { ok: m.inLine.join('; ') === 'lung in, None out; none in; pancreatic in, None out; none in; colorectal in, None out; none in', detail: m.inLine.join('; ') },
    dragged: { ok: m.dragged.card === 'none' && m.dragged.chip === 'Custom' && m.dragged.label === 'Custom, change the sand' && m.dragged.worn === null && m.dragged.sands === 'custom' && m.dragged.finishes === 'purpleband' && typeof m.dragged.sand === 'object' && /^0,/.test(m.dragged.n) &&
                   m.dropped.card === 'none' && m.dropped.aware === 'none' && m.dropped.own === 'custom,purpleband' && m.dropped.chip === 'Custom' && m.dropped.finish === 'purpleband' && /^1,/.test(m.dropped.n), detail: js(m.dragged) + ' let go: ' + js(m.dropped) },
    setTheme: { ok: wearsOwn(m.setTheme, 'none', 'lapis', 'gold', 'lapis') && /^1,/.test(m.setTheme.n), detail: js(m.setTheme) },
    custom: { ok: m.customOn.sand === 'white' && m.customOn.own === 'custom,walnut' && m.customCard && js(m.customOff.look) === js({ h: 185, s: 0.5, l: 0.5 }) && m.customOff.chip === 'Custom' && m.customOff.well && m.customOff.saved === '185,0.5,0.5',
              detail: js(m.customOff) },
    keys: { ok: m.keys.join() === 'month,breast,melanoma,none,melanoma,none', detail: m.keys.join() },
    reload: { ok: wears(m.reload, 'breast', 'breast', 'garnet,copper') && m.seen.frames > 5 && m.seen.sands === 'pink/pink', detail: js(m.reload) + ' seen ' + js(m.seen) },
    reset: { ok: wearsOwn(m.reset, 'none', 'sahara', 'walnut', 'sahara') && m.reset.n === '1,1,1', detail: js(m.reset) },
    errors: { ok: m.errors.length === 0, detail: m.errors.slice(0, 2).join(' | ') }
  };
}

/* ---- CHIP ------------------------------------------------------------------------------------- */
/**
 * The sand's name tapped, by a finger, and Tune at rest: the tab, where the heading Colour and the choice in use
 * stand in the rows' box, what has the focus, what was saved, drawn or faded, and every element outside the
 * rows that was scrolled meanwhile; then Tune closed, and what has the focus.
 */
async function named(t) {
  await themeState(t);
  var before = await t.eval(function () {
    var moved = window.__moved = [];
    if (!window.__movedOn) {
      window.__movedOn = true;
      (function look() {
        [document.scrollingElement, document.body, document.getElementById('app'), document.getElementById('sheet-settings')].forEach(function (e) {
          var what = (e.id || e.tagName) + ' ' + e.scrollTop + ',' + e.scrollLeft;
          if ((e.scrollTop || e.scrollLeft) && window.__moved.indexOf(what) < 0) window.__moved.push(what);
        });
        requestAnimationFrame(look);
      })();
    }
    var st = JSON.parse(localStorage.getItem('hourglass.settings.v1')); delete st.tuneTab;
    return JSON.stringify(st);
  });
  await t.page.tap('#btn-theme');
  await tune.rest(t); await sleep(120);
  var m = await t.eval(function (was) {
    var body = document.querySelector('#sheet-settings .sheet-body'), b = body.getBoundingClientRect(), f = document.activeElement, r = f.getBoundingClientRect();
    var st = JSON.parse(localStorage.getItem('hourglass.settings.v1')), tab = st.tuneTab; delete st.tuneTab;
    var line = f.closest('#themes'), l = line && line.getBoundingClientRect();
    return { open: window.__tune.isOpen(), tab: document.querySelector('#tune-tabs [aria-selected="true"]').dataset.tab + '/' + tab, head: Math.round((document.getElementById('sands-head').getBoundingClientRect().top - b.top) * 10) / 10,
             top: body.scrollTop, focus: f.dataset.sand || f.dataset.aware || f.id || f.className || f.tagName, checked: f.getAttribute('aria-checked') === 'true',
             clear: r.height > 0 && r.top >= b.top + (body.scrollTop > 2 ? 16 : 0) - 0.5 && r.bottom <= b.bottom - (sheetMore() ? 44 : 0) + 0.5 && (!l || (r.left >= l.left - 0.5 && r.right <= l.right + 0.5)),
             same: JSON.stringify(st) === was, moved: window.__moved.join('; ') };
    function sheetMore() { return document.getElementById('sheet-settings').classList.contains('more-below'); }
  }, before);
  m.is = await themeState(t);
  await t.page.tap('#sheet-settings .sheet-close'); await sleep(700);
  m.back = await t.eval(function () { return document.activeElement.id; });
  m.after = await themeState(t);
  return m;
}
async function chip(env, o) {
  var m = { tabs: {} }, t, i, tabs = ['sand', 'glass', 'sound', 'time'];
  t = await themePage(env, o, { sand: 'garnet', finish: 'copper', durationMs: 600000 });
  try {
    for (i = 0; i < tabs.length; i++) {
      await tune.open(t); await t.page.tap('#tune-tabs [data-tab="' + tabs[i] + '"]'); await tune.close(t); await sleep(600);
      m.tabs[tabs[i]] = await named(t);
    }
    await t.eval(function () { window.Hourglass.setSand('black'); }); await settle(t);
    m.black = await named(t);
    await t.eval(function () { window.Hourglass.setSand({ h: 185, s: 0.5, l: 0.5 }); }); await settle(t);
    m.custom = await named(t);
    // under a theme, its card far along the line; Tune left on another tab
    await tune.tap(t, card('lung')); await settle(t); await t.page.tap('#tab-sound'); await tune.close(t); await sleep(600);
    m.lung = await named(t);
    await tune.tap(t, card('month')); await settle(t); await t.page.tap('#tab-glass'); await tune.close(t); await sleep(600);
    m.month = await named(t);
    // a glass that runs
    await tune.tap(t, card('none')); await settle(t); await tune.close(t); await sleep(600);
    await t.eval(function () { window.Hourglass.setSand('garnet'); }); await settle(t);
    await t.page.tap('#btn-play'); await sleep(900);
    m.ran = await t.eval(function () { var W = window.Hourglass; return { state: W.timer.state, bottom: W.sim.nBottom, sand: W.renderer.look.sand }; });
    m.running = await named(t);
    m.runs = await t.eval(function () { var W = window.Hourglass; return { state: W.timer.state, bottom: W.sim.nBottom, sand: W.renderer.look.sand }; });
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  t = await themePage(env, Object.assign({ viewport: { width: 320, height: 568 } }, o || {}), { sand: 'sahara', finish: 'copper', tuneTab: 'time' });
  try {
    m.small = await named(t);
    await t.eval(function () { window.Hourglass.setSand('garnet'); }); await settle(t);
    m.smallGarnet = await named(t);
    await t.eval(function () { window.Hourglass.setSand('black'); }); await settle(t);
    m.smallBlack = await named(t);
    m.errors = m.errors.concat(t.errors);
  } finally { await t.close(); }
  return m;
}
function chipOk(m) {
  function at(a, sand) { return a.open && a.tab === 'sand/sand' && a.focus === sand && a.checked && a.clear && a.back === 'btn-theme'; }
  function under(a, sand) { return at(a, sand) && Math.abs(a.head - 16) <= 1; }
  // (the last sands need the rows further up: the heading may then stand above the edge)
  function down(a, sand) { return at(a, sand) && a.head <= 17 && a.top > 20; }
  function still(a) { return a.same && /^[01],0,0$/.test(a.is.n) && a.after.n === '0,0,0' && a.is.chip === a.after.chip; }
  function says(a) { return a.tab + ' ' + a.focus + (a.checked ? '' : ' (not the choice in use)') + (a.clear ? '' : ' OUT OF VIEW') + ', the heading at ' + a.head + ', then ' + a.back; }
  var tabs = Object.keys(m.tabs).map(function (k) { return m.tabs[k]; }), all = tabs.concat([m.black, m.custom, m.lung, m.month, m.running, m.small, m.smallGarnet, m.smallBlack]);
  return {
    opens: { ok: tabs.length === 4 && tabs.every(function (a) { return under(a, 'garnet'); }), detail: tabs.map(says).join('; ') },
    others: { ok: down(m.black, 'black') && down(m.custom, 'custom'), detail: says(m.black) + '; ' + says(m.custom) },
    still: { ok: all.every(still) && tabs[0].is.n === '0,0,0' && tabs[1].is.n === '1,0,0' && tabs[1].is.chip === 'Red Garnet', detail: all.map(function (a) { return a.is.chip + ' ' + a.is.n + (a.same ? '' : ' SAVED'); }).join('; ') },
    themes: { ok: at(m.lung, 'lung') && m.lung.top === 0 && m.lung.is.chip === 'Lung cancer' && at(m.month, 'month') && m.month.top === 0 && m.month.is.chip === 'Breast cancer', detail: says(m.lung) + ', scrolled ' + m.lung.top + '; ' + says(m.month) + ', scrolled ' + m.month.top },
    page: { ok: all.every(function (a) { return a.moved === ''; }), detail: all.map(function (a) { return a.moved; }).filter(Boolean).slice(0, 3).join(' | ') || 'nothing but the rows' },
    runs: { ok: m.ran.state === 'running' && m.runs.state === 'running' && m.runs.bottom > m.ran.bottom && m.runs.sand === 'garnet' && under(m.running, 'garnet'), detail: js(m.ran) + ' then ' + js(m.runs) },
    small: { ok: under(m.small, 'sahara') && down(m.smallGarnet, 'garnet') && down(m.smallBlack, 'black'), detail: says(m.small) + '; ' + says(m.smallGarnet) + '; ' + says(m.smallBlack) },
    errors: { ok: m.errors.length === 0, detail: m.errors.slice(0, 2).join(' | ') }
  };
}

/** Tune opened by the name and by its button; a sheet opened from it and closed, which brings Tune back; Tune closed: what has the focus. */
async function chipBack(env, o) {
  var t = await themePage(env, o, { sand: 'garnet', finish: 'copper' }), m = { errors: [] };
  try {
    for (var by of ['btn-theme', 'btn-settings']) {
      for (var from of [['about', '#about-open', '#sheet-about'], ['how', '#how-open', '#sheet-how'], ['quick', '#quick button', '#sheet-custom']]) {
        await t.page.tap('#' + by); await tune.rest(t); await sleep(120);
        await tune.tap(t, from[1]); await sleep(700);
        var there = await open(from[2]);
        await t.page.tap(from[2] + ' .sheet-close'); await sleep(700); await tune.rest(t);
        there = there && !(await open(from[2])) && (await open('#sheet-settings'));
        await t.page.tap('#sheet-settings .sheet-close'); await sleep(700);
        m[by + ' ' + from[0]] = (there ? '' : 'NOT THERE AND BACK, ') + (await t.eval(function () { return document.activeElement.id || document.activeElement.tagName; }));
      }
    }
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
  function open(sel) { return t.eval(function (q) { return document.querySelector(q).classList.contains('open'); }, sel); }
}
function chipBackOk(m) {
  function one(by, from) { var is = m[by + ' ' + from]; return { ok: is === by, detail: by + ', ' + from + ', closed: ' + is }; }
  var b = ['about', 'how', 'quick'].map(function (f) { return one('btn-settings', f); });
  return { about: one('btn-theme', 'about'), how: one('btn-theme', 'how'), quick: one('btn-theme', 'quick'),
           button: { ok: b.every(function (x) { return x.ok; }), detail: b.map(function (x) { return x.detail; }).join('; ') },
           errors: { ok: m.errors.length === 0, detail: m.errors.slice(0, 2).join(' | ') || 'none' } };
}

/** The day set, and the page told as a phone tells it (it comes to the front). */
async function dayIs(t, y, mo, d, quiet) {
  await t.eval(function (a) { window.__setDay(a[0], a[1], a[2]); if (!a[3]) window.dispatchEvent(new Event('focus')); }, [y, mo, d, !!quiet]);
  if (!quiet) await settle(t);
}
async function reloaded(t) {
  await t.page.reload();
  await t.page.waitForFunction(function () { return window.Hourglass && window.__look; }, null, { timeout: 20000 });
  await sleep(1200);
}
async function month(env, o) {
  var t = await themePage(env, o, { sand: 'garnet', finish: 'copper', durationMs: 600000 }, '2026,9,2'), m = {}, i;
  try {
    m.came = await themeState(t);
    // None chosen and Tune left open on the Sand tab: the day moves on, and the page is shown again
    await tune.show(t, card('none')); await themeState(t);
    m.left = [];
    for (i of [[2026, 9, 3], [2026, 10, 31], [2026, 11, 1], [2026, 12, 1], [2026, 9, 2]]) {
      await dayIs(t, i[0], i[1], i[2], true);
      await t.eval(function () { document.dispatchEvent(new Event('visibilitychange')); }); await settle(t);
      m.left.push({ is: await themeState(t), cards: await t.eval(function () {
        var c = Array.prototype.slice.call(document.querySelectorAll('#themes [data-aware]'));
        return { orb: c[1].querySelector('.orb').className, order: c.slice(0, 6).map(function (b) { return b.dataset.aware; }).join(),
                 marked: c.filter(function (b) { return /, this month$/.test(b.querySelector('.sm').textContent); }).map(function (b) { return b.dataset.aware; }).join() };
      }) });
    }
    await tune.tap(t, card('month')); await settle(t);
    m.second = await themeState(t);
    m.order = await t.eval(function () { return Array.prototype.map.call(document.querySelectorAll('#themes [data-aware]'), function (b) { return b.dataset.aware; }).join(); });
    m.marks = await t.eval(function () { return Array.prototype.filter.call(document.querySelectorAll('#themes .sm'), function (e) { return /, this month$/.test(e.textContent); }).length; });
    // open and in front, no event: the next day is found by the clock
    await dayIs(t, 2026, 9, 3, true);
    await t.page.waitForFunction(function () { return window.Hourglass.renderer.look.sand === 'lightblue'; }, null, { timeout: 12500 }).catch(function () {});
    await settle(t);
    m.clock = await themeState(t);
    // Tune left open: the turns through a month; a month of one theme; none
    m.days = [];
    for (i of [[2026, 9, 4], [2026, 9, 5], [2026, 9, 30], [2026, 10, 1], [2026, 10, 31], [2026, 11, 1], [2026, 11, 2], [2026, 5, 31], [2027, 3, 9]]) { await dayIs(t, i[0], i[1], i[2]); m.days.push(await themeState(t)); }
    await dayIs(t, 2026, 12, 24);
    m.december = await themeState(t);
    m.decemberMarks = await t.eval(function () { return Array.prototype.filter.call(document.querySelectorAll('#themes .sm'), function (e) { return /, this month$/.test(e.textContent); }).length; });
    await tune.tap(t, '#sands [data-sand="olivine"]'); await settle(t);
    m.ownIn = await themeState(t);                      // (the person's own look changed: This month stays)
    await dayIs(t, 2027, 3, 1); m.march = await themeState(t);
    await dayIs(t, 2027, 4, 1); m.april = await themeState(t);
    // closed over the change of day
    await tune.close(t);
    await dayIs(t, 2027, 5, 1, true); await reloaded(t);
    m.closed = await themeState(t);
    // chosen and unchosen within a month, and one by hand that stays
    await tune.tap(t, card('none')); await settle(t); m.off = await themeState(t);
    await tune.tap(t, card('month')); await settle(t); m.again = await themeState(t);
    await tune.tap(t, card('lung')); await settle(t); await dayIs(t, 2027, 9, 1); m.hand = await themeState(t);
    // ... and its card stays in view as a new month's order moves it along the open line: forwards, and back
    await tune.tap(t, card('breast')); await settle(t); m.handLine = [await inLine(t)];
    for (i of [10, 11, 9]) { await dayIs(t, 2027, i, 1); m.handLine.push(await inLine(t)); }
    // ... and the keyboard's focus on it, as November puts it before October's card
    await dayIs(t, 2027, 10, 1); await tune.tap(t, card('lung')); await settle(t);
    await t.page.focus(card('lung'));
    await dayIs(t, 2027, 11, 1);
    m.focus = await t.eval(function () {
      var a = document.activeElement, c = Array.prototype.map.call(document.querySelectorAll('#themes [data-aware]'), function (b) { return b.dataset.aware; });
      return { on: a === document.body ? 'the body' : a.dataset.aware || a.id, order: c.slice(0, 5).join() };
    });
    m.focus.line = await inLine(t);
    await dayIs(t, 2027, 9, 1);
    // a sand by hand under This month's theme: None, and the next day changes nothing
    await tune.tap(t, card('month')); await settle(t);
    await tune.tap(t, '#sands [data-sand="lapis"]'); await settle(t);
    await dayIs(t, 2027, 9, 2); m.handSand = await themeState(t);
    // the reset link in a month without a theme, with nothing else to put back
    await t.eval(function () { window.Hourglass.setTheme('sahara'); }); await settle(t);
    await dayIs(t, 2027, 12, 1);
    await tune.tap(t, card('month')); await settle(t); await themeState(t);
    await tune.tap(t, '#tune-reset'); await sleep(700); await t.page.tap('#tune-reset'); await settle(t);
    m.reset = await themeState(t);
    m.errors = t.errors.slice();
    return m;
  } finally { await t.close(); }
}
function monthOk(m) {
  var G = 'garnet,copper', wantDays = ['lymphoma', 'childhood', 'ovarian', 'breast', 'breast', 'lung', 'pancreatic', 'brain', 'colorectal'];
  var bad = wantDays.filter(function (id, i) { return !wears(m.days[i], id, 'month', G) || m.days[i].month !== THEME[id].name || !/^0,/.test(m.days[i].n) || m.days[i].look !== 'dark dark'; });
  var ow = function (a, c, s) { return wearsOwn(a, c, s, 'copper', 'rosequartz'); };
  // the days Tune was left open on under None: This month's words, its swatch, the cards that stand first and those marked
  var SEPT = 'childhood,ovarian,prostate,lymphoma', wantLeft = [['Prostate cancer', 'lightblue', SEPT, SEPT], ['Breast cancer', 'pink', 'breast', 'breast'], ['Lung cancer', 'white', 'lung,pancreatic', 'lung,pancreatic'],
    ['No theme in December', 'garnet', '', ''], ['Ovarian cancer', 'teal', SEPT, SEPT]];
  var stale = wantLeft.filter(function (w, i) {
    var a = m.left[i].is, c = m.left[i].cards;
    return !ow(a, 'none', 'garnet') || a.n !== '0,0,0' || a.month !== w[0] || c.orb !== 'orb orb-' + w[1] || (c.order + ',').indexOf('none,month,' + (w[2] && w[2] + ',')) !== 0 || c.marked !== w[3];
  });
  return {
    left: { ok: stale.length === 0, detail: m.left.map(function (x) { return x.is.month + ' (' + x.cards.orb + '), marked: ' + (x.cards.marked || 'none') + ', ' + x.is.chip + ' ' + x.is.n; }).join('; ') },
    came: { ok: ow(m.came, 'none', 'garnet') && m.came.month === 'Ovarian cancer', detail: js(m.came) },
    chosen: { ok: wears(m.second, 'ovarian', 'month', G) && m.second.n === '1,1,1' && m.order === 'none,month,childhood,ovarian,prostate,lymphoma,breast,colorectal,lung,pancreatic,brain,melanoma' && m.marks === 4, detail: js(m.second) + ' ' + m.order },
    clock: { ok: wears(m.clock, 'prostate', 'month', G) && m.clock.n === '0,1,1', detail: js(m.clock) },
    turns: { ok: bad.length === 0, detail: bad.join() || m.days.map(function (a) { return a.chip; }).join(', ') },
    without: { ok: ow(m.december, 'month', 'garnet') && m.december.month === 'No theme in December' && m.decemberMarks === 0 && ow(m.ownIn, 'month', 'olivine') && wears(m.march, 'colorectal', 'month', 'olivine,copper') && ow(m.april, 'month', 'olivine'),
               detail: js(m.december) + ' ' + js(m.ownIn) + ' ' + js(m.april) },
    closed: { ok: wears(m.closed, 'brain', 'month', 'olivine,copper'), detail: js(m.closed) },
    unchosen: { ok: ow(m.off, 'none', 'olivine') && wears(m.again, 'brain', 'month', 'olivine,copper'), detail: js(m.off) + ' ' + js(m.again) },
    byHand: { ok: wears(m.hand, 'lung', 'lung', 'olivine,copper') && m.hand.month === 'Childhood cancer' && m.handSand.card === 'none' && m.handSand.aware === 'none' && m.handSand.own === 'lapis,goldband' && m.handSand.sand === 'lapis', detail: js(m.hand) + ' ' + js(m.handSand) },
    moved: { ok: m.handLine.join('; ') === 'breast in, None out; breast in, None out; breast in, None out; breast in, None out', detail: m.handLine.join('; ') },
    focus: { ok: m.focus.on === 'lung' && m.focus.line === 'lung in, None out' && m.focus.order === 'none,month,lung,pancreatic,breast', detail: 'the focus on ' + m.focus.on + '; ' + m.focus.line + '; the line ' + m.focus.order },
    reset: { ok: wearsOwn(m.reset, 'none', 'sahara', 'walnut', 'sahara'), detail: js(m.reset) },
    errors: { ok: m.errors.length === 0, detail: m.errors.slice(0, 2).join(' | ') }
  };
}

/** This month and a glass in the middle of its run. */
async function running(env, o) {
  var t = await themePage(env, o, { sand: 'garnet', finish: 'copper', durationMs: 600000, aware: 'month' }, '2026,9,30'), m = {};
  async function newDay(y, mo, d) { await dayIs(t, y, mo, d); return themeState(t); }
  try {
    m.at = await themeState(t);
    await t.eval(function () { window.Hourglass.start(); }); await sleep(300);
    m.runs = await newDay(2026, 10, 1);
    await t.eval(function () { window.Hourglass.pause(); });
    m.paused = await newDay(2026, 10, 1);
    await t.eval(function () { window.Hourglass.start(); }); await sleep(200);
    // closed as it runs, opened again: the same glass in the same look
    await reloaded(t);
    m.reopened = await themeState(t);
    // made new: the new glass is the new day's, and it changes unseen, in no fade of its own
    await t.eval(function () { window.Hourglass.reset(); });
    await t.page.waitForFunction(function () { return !document.getElementById('app').classList.contains('sweep') && window.Hourglass.timer.state === 'idle'; }, null, { timeout: 5000 });
    await settle(t);
    m.fresh = await themeState(t);
    // at its end
    await t.eval(function () { window.Hourglass.start(); }); await sleep(300);
    m.runs2 = await newDay(2026, 11, 1);
    await t.eval(function () { window.Hourglass.timer.rem = 200; });
    await t.page.waitForFunction(function () { return window.Hourglass.timer.state === 'done'; }, null, { timeout: 6000 });
    await settle(t);
    m.ended = await themeState(t);
    // a glass begun in the person's own look keeps that, closed and opened in a month with a theme
    await dayIs(t, 2026, 12, 1);
    await t.eval(function () { window.Hourglass.reset(); }); await sleep(1500);
    await t.eval(function () { window.Hourglass.start(); }); await sleep(300);
    await dayIs(t, 2027, 3, 1, true); await reloaded(t);
    m.ownKept = await themeState(t);
    // a card chosen by hand is at once, running or not
    await tune.tap(t, card('breast')); await settle(t);
    m.hand = await themeState(t);
    m.errors = t.errors.slice();
    return m;
  } finally { await t.close(); }
}
function runningOk(m) {
  var G = 'garnet,copper', later = function (a, id, next) { return wears(a, id, 'month', G) && a.month === THEME[next].name + ', after this glass' && a.n === '0,0,0'; };
  return {
    waits: { ok: wears(m.at, 'ovarian', 'month', G) && m.runs.state === 'running' && later(m.runs, 'ovarian', 'breast') && m.paused.state === 'paused' && later(m.paused, 'ovarian', 'breast') && m.runs2.state === 'running' && later(m.runs2, 'breast', 'lung'),
             detail: js(m.runs) + ' ' + js(m.paused) },
    reopened: { ok: m.reopened.state === 'running' && wears(m.reopened, 'ovarian', 'month', G) && m.ownKept.state === 'running' && wearsOwn(m.ownKept, 'month', 'garnet', 'copper', 'rosequartz') && m.ownKept.month === 'Colorectal cancer, after this glass',
                detail: js(m.reopened) + ' ' + js(m.ownKept) },
    fresh: { ok: m.fresh.state === 'idle' && wears(m.fresh, 'breast', 'month', G) && m.fresh.month === 'Breast cancer' && /^0,1,0$/.test(m.fresh.n), detail: js(m.fresh) },
    ended: { ok: m.ended.state === 'done' && wears(m.ended, 'lung', 'month', G) && m.ended.n === '0,1,1', detail: js(m.ended) },
    hand: { ok: m.hand.state === 'running' && wears(m.hand, 'breast', 'breast', G), detail: js(m.hand) },
    errors: { ok: m.errors.length === 0, detail: m.errors.slice(0, 2).join(' | ') }
  };
}

/** ... and more of the same: a rest between two rounds, a paused glass closed, another duration, and the ways back to the app. */
async function comesBack(env, o) {
  var plain = { sand: 'garnet', finish: 'copper', durationMs: 600000, aware: 'month' }, m = {}, t;
  // a sequence, its first glass run out: the rest stands while the day changes, and is paused, closed and opened again
  t = await themePage(env, o, Object.assign({}, plain, { restMs: 300000, rounds: 4 }), '2026,9,30');
  try {
    await t.eval(function () { window.Hourglass.start(); }); await sleep(300);
    await t.eval(function () { window.Hourglass.timer.rem = 200; });
    await t.page.waitForFunction(function () { return window.Hourglass.seq.phase === 1; }, null, { timeout: 6000 });
    await themeState(t);
    await dayIs(t, 2026, 10, 1);
    m.rest = await themeState(t); m.restPhase = await phase();
    await t.eval(function () { window.Hourglass.pause(); });
    await reloaded(t);
    m.restKept = await themeState(t); m.restKeptPhase = await phase();
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  // a plain glass, paused, closed over the change of day; then run on, and another duration chosen as it runs
  t = await themePage(env, o, plain, '2026,9,30');
  try {
    await t.eval(function () { window.Hourglass.start(); }); await sleep(300);
    await t.eval(function () { window.Hourglass.pause(); });
    await dayIs(t, 2026, 10, 1, true); await reloaded(t);
    m.pausedKept = await themeState(t);
    await t.eval(function () { window.Hourglass.start(); }); await sleep(200); await themeState(t);
    await t.page.tap('#durations .pill[data-quick][aria-checked="false"]');
    await t.page.waitForFunction(function () { var H = window.Hourglass; return H.timer.durationMs !== 600000 && !document.getElementById('app').classList.contains('sweep') && H.timer.state === 'running'; }, null, { timeout: 5000 });
    await settle(t);
    m.duration = await themeState(t);
    m.errors = m.errors.concat(t.errors);
  } finally { await t.close(); }
  // the ways back, each looked at in the tick of its call: no focus event, and no timer, can have done it. The store app's shell first
  var shell = 'window.webkit = { messageHandlers: { hourglass: { postMessage: function () {} } } };', raw = { __day: '2026,9,30' };
  raw[KEY] = Object.assign({ v: 3, realSand: false, hintTips: true }, plain);
  t = await env.open(Object.assign({ init: new Function(themeInits() + shell), rawStorage: raw }, o || {}));
  try {
    await sleep(900); await themeState(t);
    m.back = [];
    for (var w of [['shell', 2026, 10, 1], ['visibilitychange', 2026, 11, 1], ['pageshow', 2026, 11, 2]]) {
      m.back.push([w[0], await t.eval(function (a) {
        var root = document.documentElement, was = root.getAttribute('data-theme');
        window.__setDay(a[1], a[2], a[3]);
        if (a[0] === 'shell') window.Hourglass.shell.cameBack();
        else (a[0] === 'pageshow' ? window : document).dispatchEvent(new Event(a[0]));
        return was + ' ' + root.getAttribute('data-theme');
      }, w)]);
      await settle(t);
      m.back[m.back.length - 1].push(await themeState(t));
    }
    m.errors = m.errors.concat(t.errors);
  } finally { await t.close(); }
  return m;
  function phase() { return t.eval(function () { var q = window.Hourglass.seq; return q.phase + (q.gap ? ' between' : ''); }); }
}
function comesBackOk(m) {
  var G = 'garnet,copper', later = function (a, state) { return a.state === state && wears(a, 'ovarian', 'month', G) && a.month === 'Breast cancer, after this glass'; };
  var came = function (i, was, id) { var b = m.back[i]; return b[1] === was + ' ' + THEME[id].sand && wears(b[2], id, 'month', G) && b[2].state === 'idle' && b[2].n === '0,1,1'; };
  return {
    rest: { ok: later(m.rest, 'running') && m.restPhase === '1' && m.rest.n === '0,0,0', detail: 'phase ' + m.restPhase + ' ' + js(m.rest) },
    paused: { ok: later(m.pausedKept, 'paused') && later(m.restKept, 'paused') && m.restKeptPhase === '1', detail: js(m.pausedKept) + ', in a rest: phase ' + m.restKeptPhase + ' ' + js(m.restKept) },
    duration: { ok: m.duration.state === 'running' && wears(m.duration, 'breast', 'month', G) && m.duration.month === 'Breast cancer' && m.duration.n === '1,1,0', detail: js(m.duration) },
    shell: { ok: came(0, 'teal', 'breast'), detail: js(m.back[0]) },
    shown: { ok: came(1, 'pink', 'lung') && came(2, 'white', 'pancreatic'), detail: js(m.back.slice(1)) },
    errors: { ok: m.errors.length === 0, detail: m.errors.slice(0, 2).join(' | ') }
  };
}

/** None, alone and under a theme: saved here, opened by release 1.27.0, and here again. */
async function saves27(env, o) {
  var older = await H.start({ root: base.tree(base.REV_127), port: +env.url.split(':')[2].replace(/\D/g, '') + 1 }), m = [], t, text;
  function raw(x) { var r = {}; r[KEY] = x; return r; }
  function kept(t) { return t.eval(function (k) { return localStorage.getItem(k); }, KEY); }
  try {
    for (var aware of ['none', 'breast']) {
      var x = { errors: [] };
      t = await themePage(env, o, { sand: 'garnet', finish: 'copper', aware: aware });
      try { await tune.tap(t, aware === 'none' ? '#finishes [data-finish="none"]' : '#sands [data-sand="garnet"]'); await settle(t);
        if (aware !== 'none') { await tune.tap(t, '#finishes [data-finish="copper"]'); await settle(t); await tune.tap(t, '#finishes [data-finish="none"]'); await settle(t); await tune.tap(t, card(aware)); await settle(t); }
        x.mine = await frameNow(t); text = await kept(t); x.errors = x.errors.concat(t.errors);
      } finally { await t.close(); }
      t = await older.open({ init: new Function(themeInits()), rawStorage: raw(text) });
      try {
        await sleep(900);
        x.old = await t.eval(function (k) { var s = JSON.parse(localStorage.getItem(k)); return [document.getElementById('opt-frame').checked ? 'the switch on' : 'the switch off', window.Hourglass.renderer.frame ? 'framed' : 'bare', s.sand, s.finish, s.frame, s.aware].join(); }, KEY);
        text = await kept(t); x.errors = x.errors.concat(t.errors);
      } finally { await t.close(); }
      t = await env.open(Object.assign({ init: new Function(themeInits()), rawStorage: raw(text) }, o || {}));
      try { await sleep(900); x.back = await frameNow(t); x.errors = x.errors.concat(t.errors); } finally { await t.close(); }
      m.push(x);
    }
  } finally { await older.close(); }
  return m;
}
function saves27Ok(m) {
  var bare = 'none (Red Garnet): none, bare; own garnet,copper false; ', pink = 'breast (Breast cancer): pinkband, framed; own garnet,copper false; ';
  function one(x, here, there) { return x.mine.indexOf(here) === 0 && x.old === there && x.back.indexOf(here) === 0 && x.errors.length === 0; }
  return { ok: one(m[0], bare, 'the switch off,bare,garnet,copper,false,none') && one(m[1], pink, 'the switch off,bare,garnet,copper,false,breast'), detail: js(m) };
}
/** Saves between this release and 1.26.1 (its tree served beside this one), and the store app's shell. */
async function saves(env, o) {
  var older = await H.start({ root: base.tree('673871e'), port: +env.url.split(':')[2].replace(/\D/g, '') + 1 }), m = {}, t, text;
  var own = { sand: 'garnet', finish: 'copper', theme: 'lapis', volume: 0.3, quick: '25,5,50,10,90,3' };
  try {
    t = await themePage(env, o, Object.assign({ aware: 'breast' }, own));
    try { m.mine = await themeState(t); text = await t.eval(function (k) { return localStorage.getItem(k); }, KEY); } finally { await t.close(); }
    t = await older.open({ rawStorage: raw(text) });
    try {
      await sleep(900);
      m.old = await t.eval(function (k) { var R = window.Hourglass.renderer, s = localStorage.getItem(k); return { look: R.look, chip: document.getElementById('theme-name').textContent, text: s }; }, KEY);
      m.oldErrors = t.errors.slice();
    } finally { await t.close(); }
    // (that release has no card and neither of the two notes said once, and drops them; the version is each release's own: 4 here, 3 there;
    // and so is the engine's build stamp: a release whose engine is another build writes its own at boot (app.js loadRealSand),
    // so the save that release leaves must carry that release's stamp, read from its app.js)
    var oldStamp = (/var REALSAND_BUILD = '([^']*)';/.exec(base.show('673871e', 'app.js')) || [])[1];
    m.stamp = { release: oldStamp || null, saved: JSON.parse(m.old.text).realSandBuild === undefined ? null : JSON.parse(m.old.text).realSandBuild, here: JSON.parse(text).realSandBuild };
    m.lost = Object.keys(JSON.parse(text)).filter(function (k) { return ['aware', 'hintMatch', 'hintAwake', 'v', 'realSandBuild'].indexOf(k) < 0 && js(JSON.parse(text)[k]) !== js(JSON.parse(m.old.text)[k]); });
    t = await env.open(Object.assign({ init: new Function(themeInits()), rawStorage: raw(m.old.text) }, o || {}));
    try { await sleep(900); m.back = await themeState(t); m.backErrors = t.errors.slice(); } finally { await t.close(); }
  } finally { await older.close(); }
  // the shell of the store app: told the card chosen; and what it kept, where the page's own storage was lost
  var shell = 'window.__told = []; window.webkit = { messageHandlers: { hourglass: { postMessage: function (m) { window.__told.push(m); } } } };';
  t = await env.open(Object.assign({ init: new Function(themeInits() + shell), rawStorage: raw(js(Object.assign({ v: 3, realSand: false, hintTips: true }, own))) }, o || {}));
  try {
    await sleep(1500);
    await tune.tap(t, card('lymphoma')); await settle(t); await sleep(1100);
    m.told = await t.eval(function () { var l = window.__told.filter(function (x) { return x.type === 'settings'; }); return l.length ? l[l.length - 1].json : null; });
  } finally { await t.close(); }
  var native = 'window.HourglassNative = { contract: 1, platform: "ios", version: "1.0", build: "1", settings: ' + js(m.told) + ' };';
  t = await env.open(Object.assign({ init: new Function(themeInits() + (m.told ? native : '')), rawStorage: {} }, o || {}));
  try { await sleep(900); m.kept = await themeState(t); } finally { await t.close(); }
  return m;
  function raw(x) { var r = {}; r[KEY] = x; return r; }
}
function savesOk(m) {
  return {
    older: { ok: wears(m.mine, 'breast', 'breast', 'garnet,copper') && js(m.old.look) === js({ sand: 'garnet', material: 'rosequartz' }) && m.old.chip === 'Red Garnet' && m.lost.length === 0 && m.oldErrors.length === 0 &&
                 !!m.stamp.release && m.stamp.saved === m.stamp.release,
             detail: js(m.old.look) + ' ' + m.old.chip + ', settings that differ: ' + (m.lost.join() || 'none') + '; the engine stamp it saved ' + js(m.stamp.saved) + ' (its own ' + js(m.stamp.release) + ') ' + m.oldErrors.join(' | ') },
    back: { ok: wearsOwn(m.back, 'none', 'garnet', 'copper', 'rosequartz') && m.backErrors.length === 0, detail: js(m.back) },
    shell: { ok: !!m.told && JSON.parse(m.told).aware === 'lymphoma' && JSON.parse(m.told).sand === 'garnet' && wears(m.kept, 'lymphoma', 'lymphoma', 'garnet,copper'), detail: String(m.told).slice(-160) + ' ' + js(m.kept) }
  };
}

/* ---- FRAME ----------------------------------------------------------------------------------- */
/** The card and the chip, the frame's choice, what is in the glass and what is saved, and the saves, looks and fades since the last time. */
async function frameNow(t) {
  var a = await themeState(t), b = await t.eval(function () { return { frame: window.Hourglass.renderer.frame, saved: JSON.parse(localStorage.getItem('hourglass.settings.v1')).frame }; });
  return a.card + ' (' + a.chip + '): ' + (a.finishes || 'NOTHING') + ', ' + (b.frame ? 'framed' : 'bare') + '; own ' + a.own + ' ' + b.saved + '; ' + a.n;
}
async function frames(env, o, only) {
  var t = await themePage(env, o, { sand: 'garnet', finish: 'copper', frame: false }), m = {}, none = '#finishes [data-finish="none"]';
  async function tap(sel) { await tune.show(t, sel); await frameNow(t); await tune.tap(t, sel);   // (another tab shown is saved too: read away first)
    await settle(t); return frameNow(t); }
  async function theme(id) { await t.eval(function (x) { window.Hourglass.setAware(x, false); }, id); await settle(t); await frameNow(t); }
  try {
    m.came = await frameNow(t);
    m.on = await tap(card('breast'));
    await reloaded(t); m.reload = await frameNow(t);
    m.off = await tap(card('none'));
    await theme('breast'); m.sandBy = await tap('#sands [data-sand="olivine"]');
    m.fold = await t.eval(function () { return document.getElementById('aware-frames-open').getAttribute('aria-disabled'); });
    await theme('breast'); m.noneBy = await tap(none);
    m.twice = await tap(none);
    await theme('breast'); m.finishBy = await tap('#finishes [data-finish="walnut"]');
    await theme('ovarian'); m.kept = await tap(card('none'));
    await theme('breast'); m.sandOn = await tap('#sands [data-sand="olivine"]');
    await tap(none);
    await tune.tap(t, '#tune-reset'); await sleep(700); await t.page.tap('#tune-reset'); await settle(t);
    m.reset = await frameNow(t);
    // the same with a theme's frame over the None
    await tap(none); m.over = await tap(card('breast'));
    await tune.tap(t, '#tune-reset'); await sleep(700); await t.page.tap('#tune-reset'); await settle(t);
    m.overReset = await frameNow(t);
    await reloaded(t); m.overAgain = await frameNow(t);
    // This month, from None: a day in a month with a theme, one without, and back, the app closed over it too
    await tap(none); await tap(card('month'));
    await dayIs(t, 2026, 12, 24); m.december = await frameNow(t);
    await reloaded(t); m.decemberAgain = await frameNow(t);
    await dayIs(t, 2027, 3, 1); m.march = await frameNow(t);
    m.errors = t.errors.slice();
    return m;
  } finally { await t.close(); }
}
var FRAME_WANT = {
  came: 'none (Red Garnet): none, bare; own garnet,copper false; ', on: 'breast (Breast cancer): pinkband, framed; own garnet,copper false; 1,1,1',
  reload: 'breast (Breast cancer): pinkband, framed; own garnet,copper false; ', off: 'none (Red Garnet): none, bare; own garnet,copper false; 1,1,1',
  sandBy: 'none (Olivine): none, bare; own olivine,pinkband false; 1,1,1', noneBy: 'none (Pink): none, bare; own pink,pinkband false; 1,0,1',
  twice: 'none (Pink): none, bare; own pink,pinkband false; 0,0,0', finishBy: 'none (Pink): walnut, framed; own pink,walnut true; 1,1,1',
  kept: 'none (Pink): walnut, framed; own pink,walnut true; 1,1,1', sandOn: 'none (Olivine): pinkband, framed; own olivine,pinkband true; 1,1,1',
  reset: 'none (Sahara Quartz): walnut, framed; own sahara,walnut true; ',
  over: 'breast (Breast cancer): pinkband, framed; own sahara,walnut false; 1,1,1',
  overReset: 'none (Sahara Quartz): walnut, framed; own sahara,walnut true; ', overAgain: 'none (Sahara Quartz): walnut, framed; own sahara,walnut true; ',
  december: 'month (Sahara Quartz): none, bare; own sahara,walnut false; 0,1,1', decemberAgain: 'month (Sahara Quartz): none, bare; own sahara,walnut false; ',
  march: 'month (Colorectal cancer): darkblueband, framed; own sahara,walnut false; 0,1,1'
};
function framesOk(m) {
  function v(keys, more) {
    var bad = keys.filter(function (k) { return m[k].indexOf(FRAME_WANT[k]) !== 0; });
    return { ok: !bad.length && more !== false, detail: bad.length ? bad.map(function (k) { return k + ' ' + m[k] + ' WANTED ' + FRAME_WANT[k]; }).join(' | ') : keys.map(function (k) { return m[k]; }).join(' | ') };
  }
  return {
    on: v(['came', 'on', 'reload', 'off']), sandBy: v(['sandBy'], m.fold === null), noneBy: v(['noneBy', 'twice']), finishBy: v(['finishBy', 'kept', 'sandOn']),
    month: v(['december', 'decemberAgain', 'march']), reset: v(['reset']), over: v(['over', 'overReset', 'overAgain']), errors: { ok: m.errors.length === 0, detail: m.errors.slice(0, 2).join(' | ') || 'none' }
  };
}

/* ---- NARROW ---------------------------------------------------------------------------------- */
async function narrow(env, o) {
  var t = await env.open(Object.assign({ viewport: { width: 320, height: 568 }, init: pageInit }, o || {})), m = {};
  try {
    await sleep(900);
    await tune.tap(t, '#sands [data-sand="custom"]'); await settle(t);
    await tune.show(t, '#sands [data-sand="pink"]');   // (its group unfolded)
    await tune.show(t, '#sand-color');
    m.sand = await t.eval(function () {
      var tops = function (q) { var ys = []; Array.prototype.forEach.call(document.querySelectorAll(q), function (b) { var y = Math.round(b.getBoundingClientRect().top); if (ys.indexOf(y) < 0) ys.push(y); }); return ys.length; };
      var cut = Array.prototype.filter.call(document.querySelectorAll('#sands .nm, #finishes .nm'), function (e) { return e.getClientRects().length && e.scrollWidth > e.clientWidth + 1; }).map(function (e) { return e.textContent; });
      var w = document.getElementById('sand-color').getBoundingClientRect(), b = document.querySelector('#sands button').getBoundingClientRect();
      return { sandRows: tops('#sands [data-sand]'), cut: cut, well: [Math.round(w.width), Math.round(w.height)], button: [Math.round(b.width), Math.round(b.height)], docW: document.documentElement.scrollWidth };
    });
    await tune.show(t, '#finishes [data-finish="pinkband"]');
    m.glass = await t.eval(function () {
      var rows = function (q) { var ys = []; Array.prototype.forEach.call(document.querySelectorAll(q), function (b) { var y = Math.round(b.getBoundingClientRect().top); if (ys.indexOf(y) < 0) ys.push(y); }); return ys.length; };
      var cut = Array.prototype.filter.call(document.querySelectorAll('#finishes .nm'), function (e) { return e.scrollWidth > e.clientWidth + 1; }).map(function (e) { return e.textContent; });
      var b = document.querySelector('#finishes [data-finish="walnut"]').getBoundingClientRect(), a = document.querySelector('#finishes [data-finish="pinkband"]').getBoundingClientRect();
      return { finishRows: rows('#finishes [data-finish]:not([data-finish$="band"])'), first: rows('#finishes [data-finish="none"], #finishes [data-finish="walnut"], #finishes [data-finish="brass"], #finishes [data-finish="silver"]'), bandRows: rows('#aware-frames [data-finish]'), cut: cut, button: [Math.round(b.width), Math.round(b.height)], band: [Math.round(a.width), Math.round(a.height)] };
    });
    m.errors = t.errors.slice();
    return m;
  } finally { await t.close(); }
}
function narrowOk(m) {
  return { ok: m.sand.sandRows === 6 && m.glass.finishRows === 2 && m.glass.first === 1 && m.glass.bandRows === 3 && m.glass.cut.length === 0 && m.glass.band[0] >= 44 && m.glass.band[1] >= 44 && m.sand.cut.length === 0 && m.sand.well[0] >= 44 && m.sand.well[1] >= 44 && m.sand.button[0] >= 44 && m.sand.button[1] >= 44 &&
               m.glass.button[0] >= 44 && m.sand.docW <= 320 && m.errors.length === 0,
           detail: js(m) };
}

/* ---- PILL ------------------------------------------------------------------------------------ */
var PILL_AT = [{ w: 667, h: 375 }, { w: 844, h: 390, inset: 47 }, { w: 640, h: 400 }, { w: 320, h: 568 }, { w: 320, h: 568, motion: true },
               { w: 360, h: 740 }, { w: 360, h: 740, motion: true }, { w: 375, h: 667 }, { w: 375, h: 667, motion: true }];
/** The name at the top for a look put on through the app's own hook, at a size: the pill, its words and the buttons beside it. */
async function pill(env, o) {
  var t = await themePage(env, Object.assign({ viewport: { width: PILL_AT[0].w, height: PILL_AT[0].h } }, o || {}), {}), m = { at: [] };
  try {
    for (var i = 0; i < PILL_AT.length; i++) {
      var a = PILL_AT[i];
      await t.page.setViewportSize({ width: a.w, height: a.h });
      m.at.push(await t.eval(function (q) {
        var root = document.documentElement, W = window.Hourglass, P = window.HourglassPhysics, motion = document.getElementById('btn-motion');
        root.style.setProperty('--sal', (q.a.inset || 0) + 'px'); root.style.setProperty('--sar', (q.a.inset || 0) + 'px');
        motion.hidden = !q.a.motion;
        function box(e) { return e.getBoundingClientRect(); }
        function look() {
          var name = document.getElementById('theme-name'), chip = document.getElementById('btn-theme'), r = document.createRange(), first = q.a.motion ? motion : document.getElementById('btn-look');
          r.selectNodeContents(name);
          var words = box(r), c = box(chip);
          return { name: name.textContent, theme: chip.classList.contains('theme'), wide: c.width, clear: box(first).left - Math.max(words.right, c.right), inside: Math.min(words.top - c.top, c.bottom - words.bottom, words.left - c.left, c.right - words.right),
                   lines: Math.round(words.height / parseFloat(getComputedStyle(name).lineHeight)), end: box(document.getElementById('btn-mute')).right };
        }
        var out = { at: q.a.w + 'x' + q.a.h + (q.a.inset ? ' in ' + q.a.inset : '') + (q.a.motion ? ' motion' : ''), side: q.a.w > q.a.h, room: q.a.w - (q.a.inset || 0), sand: 0, on: [] };
        W.setAware('none');
        P.SAND_ORDER.forEach(function (id) { W.setSand(id); out.sand = Math.max(out.sand, look().end); });
        P.AWARENESS_ORDER.forEach(function (id) { W.setAware(id); out.on.push(look()); });
        return out;
      }, { a: a }));
    }
    m.errors = t.errors.slice();
    return m;
  } finally { await t.close(); }
}
function pillOk(m) {
  var bad = [], names = {}, clear = 1e9, wide = 1e9, inside = 1e9, ends = [];
  m.at.forEach(function (a) {
    var far = 0;
    a.on.forEach(function (x) {
      names[x.name] = 1; clear = Math.min(clear, x.clear); wide = Math.min(wide, x.wide); inside = Math.min(inside, x.inside); far = Math.max(far, x.end);
      var w = [];
      if (!x.theme) w.push('not a theme\'s pill');
      if (x.clear < -0.5) w.push((-x.clear).toFixed(0) + ' px over the button beside it');
      if (x.inside < 0) w.push((-x.inside).toFixed(0) + ' px out of its pill');
      if (x.lines > 2) w.push(x.lines + ' lines');
      if (x.wide < 44) w.push('the pill ' + x.wide.toFixed(0) + ' px wide');
      if (x.end > a.room) w.push('the buttons off the screen');
      if (x.end > a.sand + 0.5) w.push('the buttons ' + (x.end - a.sand).toFixed(0) + ' px further along than beside a sand');
      if (w.length) bad.push(a.at + ' ' + x.name + ': ' + w.join(', '));
    });
    if (a.side) ends.push(a.at + ' ' + far.toFixed(0) + ' (a sand ' + a.sand.toFixed(0) + ')');
  });
  if (Object.keys(names).length !== 10 || m.at.length !== PILL_AT.length) bad.push(Object.keys(names).length + ' names at ' + m.at.length + ' sizes');
  return { ok: !bad.length && !m.errors.length, detail: (bad.length ? bad.length + ' wrong: ' + bad.slice(0, 4).join('; ') + '; ' : '') + 'least: ' + clear.toFixed(1) + ' px to the button, ' + inside.toFixed(1) + ' px inside the pill, the pill ' + wide.toFixed(0) +
           ' px wide; the row\'s end on its side: ' + ends.join(', ') + ' ' + m.errors.slice(0, 2).join(' | ') };
}

/* ---- BAR ------------------------------------------------------------------------------------- */
/** The line of cards in a window with a mouse (a browser of its own: the harness's pages are a phone's, and Playwright hides every scrollbar unless told not to) and on the phone. */
async function bar(env, css) {
  function line() {
    var g = document.getElementById('themes'), s = getComputedStyle(g), c = g.children[0].getBoundingClientRect(), r = g.getBoundingClientRect(), was = g.scrollLeft;
    return { fine: matchMedia('(hover: hover) and (pointer: fine)').matches, bar: g.offsetHeight - g.clientHeight, under: r.bottom - c.bottom, more: g.scrollWidth - g.clientWidth, left: was, x: r.left, y: r.bottom, w: r.width, over: s.overflowX };
  }
  var m = {}, routes = css ? [broken(env, 'styles.css', css)] : [];
  var desk = await require('playwright').chromium.launch({ ignoreDefaultArgs: ['--hide-scrollbars'], args: ['--disable-webgl'] });
  var ctx = await desk.newContext({ viewport: { width: 1280, height: 800 }, serviceWorkers: 'block' });
  try {
    for (var i = 0; i < routes.length; i++) await ctx.route(routes[i].url, routes[i].handler);
    var p = await ctx.newPage();
    await p.goto(env.url);
    await p.waitForFunction(function () { return window.Hourglass && document.querySelectorAll('#themes button').length === 12; });
    await p.click('#btn-settings');
    await tune.rest(p);
    m.mouse = await p.evaluate(line);
    // the bar taken by the mouse near its left end and drawn along: the line goes with it, and no card is chosen
    await p.mouse.move(m.mouse.x + 30, m.mouse.y - Math.max(2, m.mouse.bar / 2));
    await p.mouse.down(); await p.mouse.move(m.mouse.x + 130, m.mouse.y - 3, { steps: 5 }); await p.mouse.up();
    await sleep(200);
    m.drawn = (await p.evaluate(line)).left;
    m.aware = await p.evaluate(function () { return document.querySelector('#themes [aria-checked="true"]').dataset.aware; });
    // the keyboard's ring round the row that folds the awareness colours: how far it reaches past the sheet's body, which cuts what is outside it
    await p.focus('#aware-open'); await p.keyboard.press('Shift+Tab'); await p.keyboard.press('Tab');
    m.ring = await p.evaluate(function () {
      var e = document.activeElement, s = getComputedStyle(e), r = e.getBoundingClientRect(), b = document.querySelector('#sheet-settings .sheet-body').getBoundingClientRect(), out = parseFloat(s.outlineOffset) + parseFloat(s.outlineWidth);
      return { id: e.id, style: s.outlineStyle, past: Math.max(b.left - r.left, r.right - b.right) + out };
    });
  } finally { await desk.close(); }
  var t = await themePage(env, { routes: routes }, {});
  try { await tune.show(t, card('none')); m.phone = await t.eval(line); } finally { await t.close(); }
  return m;
}
function barOk(m) {
  return {
    bar: { ok: m.mouse.fine && m.mouse.more > 400 && m.mouse.bar >= 6 && m.drawn > 100 && m.aware === 'none' && !m.phone.fine && m.phone.bar === 0 && m.phone.under === 0,
           detail: 'with a mouse the bar is ' + m.mouse.bar + ' px high, and drawn 100 px along it takes the line ' + m.drawn.toFixed(0) + ' of ' + m.mouse.more + ' px (chosen: ' + m.aware + '); on a phone ' + m.phone.bar + ' px, ' + m.phone.under + ' px under the cards' },
    ring: { ok: m.ring.id === 'aware-open' && m.ring.style === 'solid' && m.ring.past <= 0, detail: 'the ring round #' + m.ring.id + ' (' + m.ring.style + ') reaches ' + m.ring.past + ' px past the sheet\'s body' }
  };
}

/* ---- EDGE ------------------------------------------------------------------------------------ */
var EDGED = ['.act.primary', '#durations .pill[aria-checked="true"]', '.pill-custom'];
/** The contrast of each button's edge on the screen against the ground beside it. */
async function edgesSeen(t, sels) {
  var png = await t.page.screenshot();
  return t.eval(function (a) {
    return new Promise(function (done, fail) {
      var img = new Image();
      img.onerror = function () { fail(new Error('the picture could not be read back')); };
      img.onload = function () {
        var c = document.createElement('canvas'), k = img.width / window.innerWidth; c.width = img.width; c.height = img.height;
        var x = c.getContext('2d'); x.drawImage(img, 0, 0);
        function lum(d, i) { return [0.2126, 0.7152, 0.0722].reduce(function (a, w, j) { var v = d[i + j] / 255; return a + w * (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)); }, 0); }
        done(a[1].map(function (q) {
          // along the middle, from 5 px outside its left side to 3 px inside: the ground beside it, and the darkest pixel of its edge
          var r = document.querySelector(q).getBoundingClientRect(), d = x.getImageData(Math.round((r.left - 5) * k), Math.round((r.top + r.height / 2) * k), Math.round(8 * k), 1).data, ground = lum(d, 0), least = 1, i;
          for (i = Math.round(3 * k) * 4; i < d.length; i += 4) least = Math.min(least, lum(d, i));
          return (ground + 0.05) / (least + 0.05);
        }));
      };
      img.src = 'data:image/png;base64,' + a[0];
    });
  }, [png.toString('base64'), sels]);
}
/** The shadows of Play, the chosen duration and a pressed Custom, for every sand on paper, against the dark look's; and White's edges on the screen. */
async function edge(env, o) {
  var t = await themePage(env, o, { sand: 'white', background: 'light' }), m = {};
  try {
    m.css = await t.eval(function () {
      var root = document.documentElement, W = window.Hourglass, st = document.createElement('style'), out = { look: root.getAttribute('data-look'), other: [], n: 0 };
      document.querySelector('.pill-custom').setAttribute('aria-pressed', 'true');
      function read() { return ['.act.primary', '#durations .pill[aria-checked="true"]', '.pill-custom'].map(function (q) { return getComputedStyle(document.querySelector(q)).boxShadow; }); }
      function both() { var a = read(), b; root.removeAttribute('data-look'); b = read(); root.setAttribute('data-look', 'light'); return { light: a, dark: b }; }
      // with the pills' own transitions as they are: the fade put from its dark end to its light, and back, and its class taken off there, as the app does. What is read at once is where a transition would begin
      root.classList.add('look-fade'); root.style.setProperty('--lk', '0');
      st.textContent = '* { transition: none !important; }'; document.head.appendChild(st); read(); st.remove(); read();
      root.style.setProperty('--lk', '1'); out.live1 = read();
      root.style.setProperty('--lk', '0'); out.live0 = read();
      root.classList.remove('look-fade'); root.style.removeProperty('--lk');
      document.head.appendChild(st);
      out.white = both();
      // the fade between the looks, held at its ends: the dark look's shadows with a clear ring, and the light's
      root.classList.add('look-fade');
      root.style.setProperty('--lk', '0'); out.fade0 = read();
      root.style.setProperty('--lk', '1'); out.fade1 = read();
      root.classList.remove('look-fade'); root.style.removeProperty('--lk');
      window.HourglassPhysics.SAND_ORDER.forEach(function (id) {
        if (id === 'white') return;
        W.setSand(id); var q = both(); if (id === 'moonstone') out.plain = q.dark; if (root.getAttribute('data-theme') === id) out.n++;
        if (JSON.stringify(q.light) !== JSON.stringify(q.dark)) out.other.push(id);
      });
      W.setSand('white'); out.worn = root.getAttribute('data-theme');
      return out;
    });
    await settle(t); await sleep(700);
    m.px = await edgesSeen(t, EDGED);
    m.errors = t.errors.slice();
    return m;
  } finally { await t.close(); }
}
function plain(s) { return s.replace(/rgba\(\d+, \d+, \d+, 0\.26\)/, 'its glow'); }
function clear(r) { return !!r && / \/ 0\)$|, 0\)$/.test(r.colour); }
function edgeOk(m) {
  var c = m.css, bad = [], RING = / 0px 0px 0px 1px inset, /;
  function ring(s) { var i = s.search(RING); return i < 0 ? null : { colour: s.slice(0, i), rest: s.slice(i).replace(RING, '') }; }
  ['Play', 'the chosen duration', 'Custom'].forEach(function (n, i) {
    var a = ring(c.white.light[i]), d = ring(c.white.dark[i]), f0 = ring(c.fade0[i]);
    if (!clear(d) || plain(d.rest) !== plain(c.plain[i])) bad.push(n + ': in the dark look not a sand\'s shading and a clear ring: ' + c.white.dark[i]);
    if (!a || !d || a.rest !== d.rest || clear(a)) bad.push(n + ': not the shading it has in the dark look and a ring to be seen: ' + c.white.light[i]);
    if (c.live1[i] !== c.white.light[i] || c.live0[i] !== c.fade0[i]) bad.push(n + ': the ring does not go with the fade: ' + (c.live1[i] !== c.white.light[i] ? c.live1[i] : c.live0[i]));
    if (c.fade1[i] !== c.white.light[i]) bad.push(n + ': at the fade\'s light end ' + c.fade1[i]);
    if (!clear(f0) || !d || f0.rest !== d.rest) bad.push(n + ': at the fade\'s dark end ' + c.fade0[i]);
    if (!(m.px[i] >= 1.6 && m.px[i] <= 2.2)) bad.push(n + ': its edge ' + m.px[i].toFixed(2) + ' : 1 on the bar');
  });
  if (c.other.length || c.n !== 18) bad.push('other sands with an edge of their own on paper: ' + (c.other.join() || 'none') + ' of ' + c.n);
  return { ok: c.look === 'light' && c.worn === 'white' && !bad.length && !m.errors.length, detail: (bad.length ? bad.slice(0, 4).join('; ') + '; ' : '') + 'edges on the bar: Play ' + m.px[0].toFixed(2) + ', the chosen duration ' + m.px[1].toFixed(2) + ', Custom ' + m.px[2].toFixed(2) + ' : 1 ' + m.errors.slice(0, 2).join(' | ') };
}

/** A list of shadows that begins with a ring one px wide inside the edge: the ring's colour and the shadows after it (null: no ring). */
function ringed(s) { var x = /^((?:(?!inset).)+?) 0px 0px 0px 1px inset(?:, (.*))?$/.exec(s); return x && { colour: x[1], rest: x[2] || '' }; }
/** A style sheet as a browser that does not know color-mix reads it: the function has a name it never heard of. */
function noMix(css) { return css.replace(/color-mix\(/g, 'colour-mix('); }
/** Play and the chosen duration at rest on paper, White's and Moonstone's, under such a sheet. */
async function edgeOld(env, o) {
  var t = await themePage(env, o, { sand: 'white', background: 'light' }), m = {};
  try {
    m.css = await t.eval(function (sels) {
      var root = document.documentElement, W = window.Hourglass, st = document.createElement('style'), out = {};
      st.textContent = '* { transition: none !important; }'; document.head.appendChild(st);
      function read() { return sels.map(function (q) { return getComputedStyle(document.querySelector(q)).boxShadow; }); }
      out.look = root.getAttribute('data-look') + ' ' + root.getAttribute('data-theme') + (root.classList.contains('look-fade') ? ' FADING' : '');
      out.white = read();
      W.setSand('moonstone'); out.other = read();
      return out;
    }, EDGED.slice(0, 2));
    m.errors = t.errors.slice();
    return m;
  } finally { await t.close(); }
}
function edgeOldOk(m) {
  var c = m.css, bad = [];
  ['Play', 'the chosen duration'].forEach(function (n, i) {
    var r = ringed(c.white[i]);
    if (!r || r.colour !== 'rgb(182, 175, 165)' || !r.rest || plain(r.rest) !== plain(c.other[i])) bad.push(n + ': box-shadow ' + c.white[i]);
  });
  return { ok: c.look === 'light white' && !bad.length && !m.errors.length, detail: (bad.join('; ') || 'Play ' + c.white[0]) + ' (' + c.look + ') ' + m.errors.slice(0, 2).join(' | ') };
}

/** The sheets' buttons filled with the accent, each brought on screen as a person does: Set (the Custom sheet), Use Delta (Tune's Glass tab, Delta looked at), Try again (the sand engine's view after three failed starts). */
var ENGINE_BUILD = (/export const BUILD = '([^']+)'/.exec(fs.readFileSync(path.join(__dirname, '..', '..', 'realsand', 'build.mjs'), 'utf8')) || [])[1];
async function edgeSheets(env, o) {
  var t = await themePage(env, o, { sand: 'white', background: 'light', realSand: true, realSandFails: 3, realSandWhy: 'its self-test failed', realSandBuild: ENGINE_BUILD }), m = {};
  function shadows(sel) {
    return t.eval(function (q) {
      var root = document.documentElement, W = window.Hourglass, el = document.querySelector(q), st = document.createElement('style'), out = {};
      function read() { return getComputedStyle(el).boxShadow; }
      st.textContent = '* { transition: none !important; }'; document.head.appendChild(st);
      out.worn = root.getAttribute('data-look') + ' ' + root.getAttribute('data-theme');
      out.light = read();
      root.removeAttribute('data-look'); out.dark = read(); root.setAttribute('data-look', 'light');
      root.classList.add('look-fade');
      root.style.setProperty('--lk', '0'); out.fade0 = read();
      root.style.setProperty('--lk', '1'); out.fade1 = read();
      root.classList.remove('look-fade'); root.style.removeProperty('--lk');
      W.setSand('moonstone'); out.other = read(); W.setSand('white');
      st.remove();
      return out;
    }, sel);
  }
  async function one(sel) { await sleep(700); var px = (await edgesSeen(t, [sel]))[0], c = await shadows(sel); await settle(t); return { px: px, css: c }; }
  try {
    await t.page.tap('#pill-custom');
    m.set = await one('#custom-set');
    await t.page.tap('#sheet-custom .sheet-close'); await sleep(700);
    await tune.tap(t, '#shapes [data-shape="delta"]'); await tune.show(t, '#shape-use');
    m.use = await one('#shape-use');
    await tune.tap(t, '#version-line'); await sleep(700);
    m.again = await one('#engine-again');
    m.errors = t.errors.slice();
    return m;
  } finally { await t.close(); }
}
function edgeSheetsOk(m) {
  var bad = [], names = { set: 'Set', use: 'Use Delta', again: 'Try again' };
  Object.keys(names).forEach(function (k) {
    var c = m[k].css, a = ringed(c.light), d = ringed(c.dark), rest = c.other === 'none' ? '' : c.other, n = names[k];
    if (c.worn !== 'light white') bad.push(n + ': read in ' + c.worn);
    if (!a || clear(a) || a.rest !== rest) bad.push(n + ': on paper ' + c.light);
    if (!d || !clear(d) || d.rest !== rest) bad.push(n + ': in the dark look ' + c.dark);
    if (!clear(ringed(c.fade0)) || c.fade1 !== c.light) bad.push(n + ': at the fade\'s ends ' + c.fade0 + ' and ' + c.fade1);
    if (ringed(c.other)) bad.push(n + ': Moonstone\'s has a ring too: ' + c.other);
    if (!(m[k].px >= 1.6)) bad.push(n + ': its edge ' + m[k].px.toFixed(2) + ' : 1 on the sheet');
  });
  return { ok: !bad.length && !m.errors.length, detail: (bad.length ? bad.slice(0, 4).join('; ') + '; ' : '') + 'edges on the sheets: Set ' + m.set.px.toFixed(2) + ', Use Delta ' + m.use.px.toFixed(2) + ', Try again ' + m.again.px.toFixed(2) + ' : 1 ' + m.errors.slice(0, 2).join(' | ') };
}

/* ---- ACCENT (1.20.1) ------------------------------------------------------------------------ */
var CUSTOM_ACCENT = '#b5522e';             // a terracotta: a custom sand of its own, like none of the nineteen
var ACCENT_APART = 10;                     // CIEDE2000, the least between any two sands' accents
async function accents(env, o, look) {
  var t = await env.open(Object.assign({ init: pageInit, storage: { 'hourglass.settings.v1': { background: look } } }, o || {})), m = { look: look, sands: {} };
  try {
    await sleep(900);
    var ids = ALL.concat(['custom']);
    for (var i = 0; i < ids.length; i++) {
      await tune.tap(t, '#sands [data-sand="' + ids[i] + '"]'); await settle(t);
      if (ids[i] === 'custom') {
        await tune.show(t, '#sand-color');
        await t.eval(function (hex) {
          var w = document.getElementById('sand-color');
          w.value = hex; w.dispatchEvent(new Event('input', { bubbles: true })); w.dispatchEvent(new Event('change', { bubbles: true }));
        }, CUSTOM_ACCENT);
        await settle(t);
      }
      await tune.close(t);
      await sleep(450);                    // (a pill's colour eases in over 0.22 s)
      m.sands[ids[i]] = await t.eval(function () {
        var root = document.documentElement, pill = document.querySelector('#durations .pill[aria-checked="true"]'), go = document.getElementById('btn-play');
        return { look: root.getAttribute('data-look') || 'dark', accent: getComputedStyle(root).getPropertyValue('--accent').trim(),
                 pill: pill ? getComputedStyle(pill).backgroundColor : null, start: go ? getComputedStyle(go).backgroundColor : null };
      });
      if (SHOTS && !o) {                   // (a control's pictures are not kept)
        var box = await t.eval(function () { var r = document.querySelector('.panel').getBoundingClientRect(); return { x: 0, y: Math.max(0, r.top - 12), width: window.innerWidth, height: Math.min(window.innerHeight, r.bottom + 12) - Math.max(0, r.top - 12) }; });
        await t.page.screenshot({ path: path.join(SHOTS, 'accent-' + look + '-' + (i + 1 < 10 ? '0' : '') + (i + 1) + '-' + ids[i] + '.png'), clip: box });
      }
    }
    m.errors = t.errors.slice();
    return m;
  } finally { await t.close(); }
}
function accentsOk(m) {
  var ids = Object.keys(m.sands), bad = [], min = 1e9, pair = '', i, j;
  ids.forEach(function (id) {
    var a = m.sands[id], c = colour.rgb(a.accent), p = colour.rgb(a.pill), g = colour.rgb(a.start);
    if (a.look !== m.look || !c || !p || !g || p.join() !== c.join() || g.join() !== c.join()) bad.push(id + ' ' + js(a));
  });
  for (i = 0; i < ids.length; i++) for (j = i + 1; j < ids.length; j++) {
    var p1 = colour.rgb(m.sands[ids[i]].pill), p2 = colour.rgb(m.sands[ids[j]].pill), d = p1 && p2 ? colour.de00(p1, p2) : 0;
    if (d < min) { min = d; pair = ids[i] + '/' + ids[j]; }
    if (d < ACCENT_APART) bad.push(ids[i] + ' and ' + ids[j] + ' ' + d.toFixed(1) + ' apart');
  }
  return { ok: ids.length === 20 && bad.length === 0 && m.errors.length === 0,
           detail: (bad.slice(0, 4).join(' | ') || ids.map(function (id) { return id + ' ' + m.sands[id].pill.replace(/\s/g, ''); }).join(', ')) +
                   '; the closest ' + pair + ' ' + min.toFixed(1) + ' ' + m.errors.slice(0, 2).join(' | ') };
}

/* ---- FADESAND: the first frame of a look's fade draws the sand at the start look ------------- */
async function fadeSand(env, o) {
  var t = await env.open(Object.assign({ init: pageInit, rawStorage: {} }, o || {}));
  try {
    await sleep(900);
    var m = await t.eval(function () {
      return new Promise(function (res) {
        var R = window.Hourglass.renderer, seen = [], ds = R.drawSand, was = document.documentElement.getAttribute('data-look');
        R.setSandLight('sunlit');
        R.drawSand = function () { seen.push(R.mix); return ds.apply(R, arguments); };
        document.querySelector('#looks [data-look="light"]').click();
        var t0 = Date.now();
        (function wait() {
          // (to the fade's end, which a loaded machine may take a while to draw)
          if ((seen.length >= 3 && seen[seen.length - 1] === 1) || Date.now() - t0 > 5000) { R.drawSand = ds; res({ was: was, seen: seen, paper: R.paper }); }
          else setTimeout(wait, 50);
        })();
      });
    });
    m.errors = t.errors.slice();
    return m;
  } finally { await t.close(); }
}
function fadeSandOk(m) {
  var s = m.seen;
  return { ok: m.was !== 'light' && s.length >= 3 && s[0] < 0.5 && s[s.length - 1] === 1 && m.paper === true && m.errors.length === 0,
    detail: 'the look shares the sand was drawn at: ' + s.slice(0, 4).map(function (v) { return +v.toFixed(3); }).join(', ') + (s.length > 4 ? ' ... ' + s[s.length - 1] : '') + ' (' + s.length + ' frames) ' + m.errors.slice(0, 2).join(' | ') };
}

/* ---- the run --------------------------------------------------------------------------------- */
(async function () {
  var env = await H.start(), s = new H.Suite('app-look'), only = env.args.only;
  function wanted(name) { return !only || only.toLowerCase() === name.toLowerCase(); }
  function failing(v) { return v.ok !== undefined ? (v.ok ? [] : ['it']) : Object.keys(v).filter(function (k) { return !v[k].ok; }); }
  async function control(label, part, measure, verdict) {
    var v, why;
    try { v = verdict(await measure()); } catch (e) { why = 'the copy could not be measured: ' + String(e && e.message || e).split('\n')[0]; }
    var bad = v ? failing(v) : [], hit = v ? (part ? bad.indexOf(part) >= 0 : bad.length > 0) : false;
    s.check('CONTROL ' + label, hit, why || (hit ? 'fails: ' + (part ? v[part].detail : (v.detail || bad.join(', '))) : 'PASSES; failing only ' + (bad.join(', ') || 'nothing')));
  }
  function app(change) { return { routes: [broken(env, 'app.js', change)] }; }
  try {
    if (wanted('default')) {
      var d = defaultsOk(await defaults(env));
      s.check('DEFAULT: nothing saved: Sahara Quartz over walnut, drawn by the renderer\'s own bundle (the colour table and every static layer exactly what setTheme(\'sahara\') draws), the style sheet\'s colours, the chip ("Sahara Quartz, change the sand" to a screen reader), the sand and the finish shown, saved so', d.ok, d.detail);
      await control('DEFAULT: a copy that always puts the look together by setLook (never the bundle)', null, function () {
        return defaults(env, app(swap('    if (look.sand === fin.theme && !look.finish) renderer.setTheme(fin.theme);\n', '    if (false) renderer.setTheme(fin.theme);\n')));
      }, defaultsOk);
    }
    if (wanted('walk')) {
      var w = walkOk(await walk(env));
      s.check('SANDS: each of the nineteen tapped in Tune is the sand in the glass, over the caps the frame had (walnut); its name on the chip, its colours on the page, its radio alone checked, saved (the material follows the six only); Sahara Quartz over walnut alone the bundle', w.sands.ok, w.sands.detail);
      s.check('FINISH: each of the six finishes tapped puts its caps on the frame and leaves the sand (Red Garnet)', w.finish.ok, w.finish.detail);
      s.check('FINISH: None, the first choice of Frame, takes the frame off, alone chosen, and keeps the finish (gold) saved; a finish tapped puts the frame on again', w.none.ok, w.none.detail);
      s.check('FINISH: each of the ten awareness frames tapped puts its band on the frame, in its own wood or metal, leaves the sand (Red Garnet), and is saved', w.bands.ok, w.bands.detail);
      s.check('BUNDLE: Lapis Lazuli chosen with the gold finish is the renderer\'s own lapis, picture for picture', w.bundle.ok, w.bundle.detail);
      s.check('SHIM: Hourglass.setTheme(\'moonstone\') is the material of old: Moonstone over silver caps, the renderer\'s own bundle, saved so', w.shim.ok, w.shim.detail);
      s.check('RELOAD: Olivine over copper comes back after a reload', w.reload.ok, w.reload.detail);
      s.check('no page or console errors', w.errors.ok, w.errors.detail);
      await control('SANDS: a copy whose sand takes the caps of its own material (as the material of old)', 'sands', function () {
        return walk(env, app(swap("      if (own(P.THEMES, v)) settings.theme = v;\n", "      if (own(P.THEMES, v)) { settings.theme = v; settings.finish = P.finishOf(v); }\n")));
      }, walkOk);
      await control('FINISH: a copy that shows the finish chosen while the frame is off', 'none', function () {
        return walk(env, app(swap("return frameShown() ? finishId() : 'none';", 'return finishId();')));
      }, walkOk);
      await control('FINISH: a copy that tells the renderer the wood or metal and not the band', 'bands', function () {
        return walk(env, app(swap('    if (fin.cap.band) look.finish = fin.id;', '')));
      }, walkOk);
    }
    if (wanted('custom')) {
      var c = customOk(await custom(env));
      s.check('CUSTOM: Custom tapped with no colour made starts from a sea green (185, 50 %, 50 %), shows the well with the colour really used, names it on the chip and wears its colours (the frame keeps walnut, the material stays)', c.first.ok, c.first.detail);
      s.check('CUSTOM: white let go in the well is kept as asked ("0,0,1") and used clamped: the sand is customSand.clamp\'s, the well shows that colour, the page its accent', c.white.ok, c.white.detail);
      s.check('DRAG: thirty colours in one frame from the well: the colour table once a frame, the glass and frame not drawn, nothing saved; let go, the look is drawn and saved once', c.drag.ok, c.drag.detail);
      s.check('CUSTOM: another sand, then Custom again: the colour comes back (and its swatch keeps it meanwhile)', c.again.ok, c.again.detail);
      s.check('RELOAD: the custom sand and its colour come back after a reload', c.reload.ok, c.reload.detail);
      s.check('CUSTOM: no page or console errors', c.errors.ok, c.errors.detail);
      await control('CUSTOM: a copy whose well shows the colour asked, not the one used', 'white', function () {
        return custom(env, app(swap('    if (well && c && !live) well.value = hexOf(P.customSand.clamp(c.h, c.s, c.l));', '    if (well && c && !live) well.value = hexOf(c);')));
      }, customOk);
      await control('DRAG: a copy that draws the whole look on every move of the finger', 'drag', function () {
        return custom(env, app(swap("    $('sand-color').addEventListener('input', function (e) { var c = hslOfHex(e.target.value); if (c) dragSand(c); });",
                                    "    $('sand-color').addEventListener('input', function (e) { var c = hslOfHex(e.target.value); if (c) setSand(c); });")));
      }, customOk);
      await control('CUSTOM: a copy whose Custom does nothing until a colour is made', 'first', function () {
        return custom(env, app(swap("    if (id === 'custom' && !Store.colorOf(settings.sandColor)) setSand(CUSTOM_FIRST, true);", "    if (id === 'custom' && !Store.colorOf(settings.sandColor)) return;")));
      }, customOk);
    }
    if (wanted('chip')) {
      var ch = chipOk(await chip(env));
      s.check('CHIP: the sand\'s name at the top opens Tune at the sands from each of the four tabs: the heading Colour just under the tabs, clear of the fade there, the sand in the glass in view and given the focus; closed, the focus is on the name', ch.opens.ok, ch.opens.detail);
      s.check('CHIP: ... with the custom sand and one of the folded awareness sands in the glass too (Black, the last)', ch.others.ok, ch.others.detail);
      s.check('CHIP: ... and nothing of the look is changed: none saved (the tab alone), none given to the renderer, no cross-fade, the same name', ch.still.ok, ch.still.detail);
      s.check('CHIP: while a theme is on it opens the awareness themes, at the top of the tab, the focus on the card chosen, in view: a theme of its own card, and This month', ch.themes.ok, ch.themes.detail);
      s.check('CHIP: neither the page nor the sheet itself is scrolled by it, at any moment', ch.page.ok, ch.page.detail);
      s.check('CHIP: a glass that runs runs on, in the look it has', ch.runs.ok, ch.runs.detail);
      s.check('CHIP: all of it the same at 320 x 568, where a sand of the second row or further down brings the heading up as far as it needs to stand in view', ch.small.ok, ch.small.detail);
      s.check('CHIP: no page or console errors', ch.errors.ok, ch.errors.detail);
      await control('CHIP: a copy that gives the focus to nothing in particular (Close has it)', 'opens', function () { return chip(env, app(swap('openSheet(sheetSettings, opener, chosen);', 'openSheet(sheetSettings, opener);'))); }, chipOk);
      await control('CHIP: a copy that opens the Sand tab from its top', 'opens', function () { return chip(env, app(swap('    if (tuneBody && head) tuneTo(head, chosen);', '    if (false) tuneTo(head, chosen);'))); }, chipOk);
      await control('CHIP: a copy that leaves a sand far down below the edge', 'others', function () { return chip(env, app(swap('    if (below > 0) tuneBody.scrollTop += Math.ceil(below);\n', ''))); }, chipOk);
      await control('CHIP: a copy that steps to another sand as it opens', 'still', function () { return chip(env, app(swap("    chooseTab('sand');\n    openTune(btnTheme", "    setSand('olivine', true);\n    chooseTab('sand');\n    openTune(btnTheme"))); }, chipOk);
      await control('CHIP: a copy that opens Tune where it was', 'themes', function () { return chip(env, app(swap("    chooseTab('sand');\n    openTune(btnTheme", '    openTune(btnTheme'))); }, chipOk);
      await control('CHIP: a copy that scrolls by scrollIntoView', 'page', function () { return chip(env, app(swap('tuneTo(head, chosen);        // (measured', 'head.scrollIntoView();        // (measured'))); }, chipOk);
      await control('CHIP: a copy whose name starts the glass anew', 'runs', function () { return chip(env, app(swap("    chooseTab('sand');\n    openTune(btnTheme", "    if (T.state === 'running') $('btn-reset').click();\n    chooseTab('sand');\n    openTune(btnTheme"))); }, chipOk);
      var cb = chipBackOk(await chipBack(env));
      s.check('CHIP: Tune opened by the name, About opened from it and closed, Tune closed: the focus is on the name', cb.about.ok, cb.about.detail);
      s.check('CHIP: ... How it works in place of About: the same', cb.how.ok, cb.how.detail);
      s.check('CHIP: ... a quick duration\'s dial in place of About: the same', cb.quick.ok, cb.quick.detail);
      s.check('CHIP: ... and Tune opened by its own button: the focus is on that button, after each of the three', cb.button.ok, cb.button.detail);
      s.check('CHIP: no page or console errors, there and back', cb.errors.ok, cb.errors.detail);
      await control('CHIP: a copy that comes back from About as if its button had opened Tune', 'about', function () { return chipBack(env, app(swap('openSheet(sheetSettings, tuneOpener, aboutOpen);', 'openSheet(sheetSettings, btnSettings, aboutOpen);'))); }, chipBackOk);
      await control('CHIP: a copy that comes back so from How it works', 'how', function () { return chipBack(env, app(swap('openSheet(sheetSettings, tuneOpener, howOpen);', 'openSheet(sheetSettings, btnSettings, howOpen);'))); }, chipBackOk);
      await control('CHIP: a copy that comes back so from a quick duration\'s dial', 'quick', function () { return chipBack(env, app(swap('openSheet(sheetSettings, tuneOpener, back);', 'openSheet(sheetSettings, btnSettings, back);'))); }, chipBackOk);
      await control('CHIP: a copy that takes the name for Tune\'s opener every time', 'button', function () { return chipBack(env, app(swap('    tuneOpener = opener;\n', '    tuneOpener = btnTheme;\n'))); }, chipBackOk);
    }
    if (wanted('names')) {
      var nm = namesOk(await names(env));
      s.check('NAMES: a save of { v: 2, theme: \'valueOf\' } (a name every object has) starts the app with the default look, Sahara Quartz over walnut, saved so, with no errors', nm.theme.ok, nm.theme.detail);
      s.check('NAMES: a saved sound character \'toString\' and ambience \'constructor\' come up as the default sound (asmr, no water), saved so, with no errors', nm.sound.ok, nm.sound.detail);
      await control('NAMES: a copy of the store that checks the theme the old way (!!reg.themes[v])', 'theme', function () {
        return names(env, { routes: [broken(env, 'app/settings.js', swap('return has.call(reg.themes, v); }', 'return !!reg.themes[v]; }'))] });
      }, namesOk);
      await control('NAMES: a copy of app.js that checks the sound\'s names the old way (the table\'s entry, inherited or not)', 'sound', function () {
        return names(env, app(function (src) {
          return swap('  if (!Object.prototype.hasOwnProperty.call(window.HourglassAudio.CHARACTERS, settings.character)) settings.character = \'asmr\';',
                      '  if (!window.HourglassAudio.CHARACTERS[settings.character]) settings.character = \'asmr\';')(
                 swap('  if (!Object.prototype.hasOwnProperty.call(window.HourglassAudio.AMBIENCES, settings.ambience)) settings.ambience = \'none\';',
                      '  if (!window.HourglassAudio.AMBIENCES[settings.ambience]) settings.ambience = \'none\';')(src));
        }));
      }, namesOk);
    }
    if (wanted('accent')) {
      for (var li = 0; li < 2; li++) {
        var lk = ['dark', 'light'][li], ac = accentsOk(await accents(env, null, lk));
        s.check('ACCENT: in the ' + lk + ' look each of the nineteen and a custom sand chosen in Tune puts its own accent on the selected pill and the Start button, and no two of the twenty are within ' + ACCENT_APART + ' (CIEDE2000)', ac.ok, ac.detail);
      }
      await control('ACCENT: a style sheet with 1.20.0\'s gold for the black sand', null, function () {
        return accents(env, { routes: [broken(env, 'styles.css', swap('  --accent: #9ba2ad;', '  --accent: #d9b061;'))] }, 'dark');
      }, accentsOk);
    }
    if (wanted('fadesand')) {
      var fs = fadeSandOk(await fadeSand(env));
      s.check('FADESAND: from the dark look to the light, the first frame of the fade draws the sand at the dark look (as the page and the glass are), and the last at the light', fs.ok, fs.detail);
      await control('FADESAND: a copy that leaves the renderer at the end look until the fade\'s first step', null, function () {
        return fadeSand(env, app(swap('      if (fade) { renderer._paperMix(from); lookFadeTo(from); }', '      if (fade) { lookFadeTo(from); }')));
      }, fadeSandOk);
    }
    if (wanted('groups')) {
      var gr = groupsOk(await groups(env));
      s.check('GROUPS: Tune\'s sands are one radio group in two, Colour (the nine and Custom) and Awareness colours (the ten), each under its heading; one stop for Tab, and the arrow keys, Home and End go through both; Custom\'s colour row stands between them', gr.ok, gr.detail);
      await control('GROUPS: a page whose awareness sands are a radio group of their own', null, function () {
        return groups(env, { routes: [broken(env, 'index.html', swap('role="group" aria-labelledby="aware-open"', 'role="radiogroup" aria-labelledby="aware-open"'))] });
      }, groupsOk);
    }
    if (wanted('fold')) {
      var fo = foldsOk(await folds(env));
      ['sands', 'frames'].forEach(function (k) {
        s.check('FOLD: the ten awareness ' + k + ' come folded under one row, "' + FOLDS[k].name + '" (a button 44 px tall or more, aria-expanded and aria-controls), out of sight and out of the Tab order; a key opens them into view, a tap folds them, and again once another is chosen', fo[k].ok, fo[k].detail);
        s.check('FOLD: with one of the awareness ' + k + ' in use, just chosen or saved before, their group is open, and a tap on its row leaves it so', fo[k + 'Held'].ok, fo[k + 'Held'].detail);
      });
      s.check('FOLD: no page or console errors', fo.errors.ok, fo.errors.detail);
      await control('FOLD: a page whose awareness sands come open', 'sands', function () {
        return folds(env, { routes: [broken(env, 'index.html', swap('role="group" aria-labelledby="aware-open" hidden', 'role="group" aria-labelledby="aware-open"'))] });
      }, foldsOk);
      await control('FOLD: a style sheet that only fades the folded frames, which leaves them in the Tab order', 'frames', function () {
        return folds(env, { routes: [broken(env, 'styles.css', add('#aware-frames[hidden] { display: grid !important; opacity: 0; }'))] });
      }, foldsOk);
      await control('FOLD: a copy that does not open the group of the frame in use', 'framesHeld', function () {
        return folds(env, app(swap("    holdFold('aware-frames-open', frameShown() && P.AWARE_FINISHES.indexOf(finishId()) >= 0);\n", '')));
      }, foldsOk);
    }
    if (wanted('themes')) {
      var th = themesOk(await themes(env));
      s.check('THEMES: at the top of the Sand tab one line of twelve cards that scrolls sideways, one radio group with one stop for Tab, no card under 44 px: None ("Your own sand and frame"), This month (the theme of the day), and the ten, the present month\'s first, each its swatch, its name, its colour and its month in words, "this month" said', th.line.ok, th.line.detail);
      s.check('THEMES: one tap on each of the ten sets its sand and its frame, the page\'s colours, its name on the chip and its card alone checked, in one save, one look given to the renderer and one cross-fade; the awareness groups open; the person\'s own sand and finish stay saved, and the light look stays', th.tap.ok, th.tap.detail);
      s.check('THEMES: None gives the person\'s own sand and frame back; a tap on the sand the theme has in the glass already changes and saves nothing', th.none.ok, th.none.detail);
      s.check('THEMES: a sand changed by hand under a theme, or a frame, ends it: None is the chosen card, the rest of the look stays as it stood, and that is the person\'s own from then on', th.byHand.ok, th.byHand.detail);
      s.check('THEMES: ... and None, far back along the line by then, is brought into view: after a sand tapped, a colour dragged and Hourglass.setTheme', th.inView.ok, th.inView.detail);
      s.check('THEMES: a colour dragged in the well ends the theme as it is dragged: None the chosen card, Custom on the chip and in the glass, the theme\'s frame kept, nothing saved; let go, that is the person\'s own look, in one save', th.dragged.ok, th.dragged.detail);
      s.check('THEMES: Hourglass.setTheme ends it too: None, Lapis Lazuli in gold, in one save', th.setTheme.ok, th.setTheme.detail);
      s.check('THEMES: a custom sand of one\'s own waits under a theme, its colour on the card None, and comes back with it', th.custom.ok, th.custom.detail);
      s.check('THEMES: the arrow keys, End and Home go along the cards and round, choose as a tap does, and bring each card whole into view', th.keys.ok, th.keys.detail);
      s.check('THEMES: a reload keeps the theme, and no frame that is seen wears another sand', th.reload.ok, th.reload.detail);
      s.check('THEMES: the reset link ends it: None, Sahara Quartz and walnut, one save, one cross-fade', th.reset.ok, th.reset.detail);
      s.check('THEMES: no page or console errors', th.errors.ok, th.errors.detail);
      await control('THEMES: a copy that saves twice for a tap', 'tap', function () { return themes(env, app(swap('    if (awareShown !== was) lookChosen(soft);\n', '    if (awareShown !== was) { save(); lookChosen(soft); }\n'))); }, themesOk);
      await control('THEMES: a copy that writes the theme over the person\'s own sand and frame', 'none', function () {
        return themes(env, app(swap('    if (awareShown !== was) lookChosen(soft);\n', '    if (awareShown !== was) { if (awareShown) { settings.sand = sandId(); settings.finish = finishId(); } lookChosen(soft); }\n')));
      }, themesOk);
      await control('THEMES: a copy whose sand by hand leaves the theme\'s card chosen', 'byHand', function () { return themes(env, app(swap("    settings.aware = 'none'; awareShown = '';\n", "    awareShown = '';\n"))); }, themesOk);
      await control('THEMES: a copy that leaves the line where it was as a theme ends by hand', 'inView', function () { return themes(env, app(swap('awareEnded = false; themeChosenInView(); }', 'awareEnded = false; }'))); }, themesOk);
      await control('THEMES: a copy whose dragged colour does not end the theme', 'dragged', function () { return themes(env, app(swap("    if (!c) return;\n    ownLook();\n", "    if (!c) return;\n"))); }, themesOk);
      await control('THEMES: a copy whose Hourglass.setTheme does not end the theme', 'setTheme', function () { return themes(env, app(swap('    ownLook();\n    settings.theme = settings.sand = id;', '    settings.theme = settings.sand = id;'))); }, themesOk);
      await control('THEMES: a copy that brings no card into view, and a style sheet whose cards do not scroll as they take the focus', 'keys', function () {
        return themes(env, app(function (src) { return swap('    if (d) themesEl.scrollBy(', '    if (false) themesEl.scrollBy(')(swap("    try { rs[j].focus(); } catch (err) {}", "    try { rs[j].focus({ preventScroll: true }); } catch (err) {}")(src)); }));
      }, themesOk);
      await control('THEMES: a copy that puts the theme on only once the app is up', 'reload', function () {
        return themes(env, app(swap('  awareShown = awareAt(new Date());                   // the awareness', '  setTimeout(function () { setAware(settings.aware, true); }, 1200);   // the awareness')));
      }, themesOk);
      await control('THEMES: a copy whose cards say no month', 'line', function () { return themes(env, app(swap("P.SANDS[a.sand].name + ', ' + P.MONTHS[a.month - 1] +", "P.SANDS[a.sand].name +"))); }, themesOk);
      await control('THEMES: a copy whose reset link leaves the theme', 'reset', function () { return themes(env, app(swap("    settings.aware = settingDefault('aware'); awareShown = '';\n", '    if (false) settings.aware = 0;\n'))); }, themesOk);
    }
    if (wanted('month')) {
      var mo = monthOk(await month(env));
      s.check('MONTH: on 2 September nothing changes by itself: the card This month is not chosen as it comes, and says Ovarian cancer', mo.came.ok, mo.came.detail);
      s.check('MONTH: with None chosen and Tune left open while the day moves on, the page shown again: the card This month, its swatch, the marks "this month" and the order are the new day\'s (3 September, 31 October, 1 November, December, 2 September); the glass and the name at the top do not change, nothing is saved or drawn', mo.left.ok, mo.left.detail);
      s.check('MONTH: chosen, it is the theme of the day, its own card alone checked, in one save and one cross-fade; the four of September stand first in the line and say "this month"', mo.chosen.ok, mo.chosen.detail);
      s.check('MONTH: the next day, with the app open and in front and no event: the next theme within 12.5 s, behind one cross-fade, nothing saved', mo.clock.ok, mo.clock.detail);
      s.check('MONTH: back at the front on another day: 4 and 5 September take the fourth and the first in turn, the 30th the second, October 1 and 31 breast, November 1 and 2 lung and pancreatic, May 31 brain, March colorectal; nothing saved, and the dark look stays', mo.turns.ok, mo.turns.detail);
      s.check('MONTH: in December the card stays chosen, says "No theme in December", and the glass has the person\'s own look; a sand changed by hand there is that look, and This month goes on: March, then April with that sand', mo.without.ok, mo.without.detail);
      s.check('MONTH: the day changed while the app was closed: the theme of the new day at the start', mo.closed.ok, mo.closed.detail);
      s.check('MONTH: None within the month gives the own look at once, and This month the theme again', mo.unchosen.ok, mo.unchosen.detail);
      s.check('MONTH: a theme chosen by hand stays in another month, and the card This month beside it, Tune open, says that month\'s; a sand changed by hand under This month\'s theme ends it, and the next day changes nothing', mo.byHand.ok, mo.byHand.detail);
      s.check('MONTH: ... and its own card stays in view as another month\'s order moves it along the line, Tune open (Breast cancer in September, October, November and September)', mo.moved.ok, mo.moved.detail);
      s.check('MONTH: ... and keeps the keyboard\'s focus as it is moved (Lung cancer chosen in October, the app back in November), in view', mo.focus.ok, mo.focus.detail);
      s.check('MONTH: the reset link ends This month in a month without a theme too', mo.reset.ok, mo.reset.detail);
      s.check('MONTH: no page or console errors', mo.errors.ok, mo.errors.detail);
      await control('MONTH: a copy that does not look at the day while it is open', 'clock', function () { return month(env, app(swap('awareTimer = setInterval(function () { awareStep(false); }, 10000);', 'awareTimer = setInterval(function () {}, 10000);'))); }, monthOk);
      await control('MONTH: a copy that looks at the day only while This month is chosen (its cards are yesterday\'s)', 'left', function () { return month(env, app(swap("if (settings.aware !== 'month') { if (sheetOpen === sheetSettings) themesOfDay(); return; }", "if (settings.aware !== 'month') return;"))); }, monthOk);
      await control('MONTH: a copy that leaves the line where it was as another month\'s order moves the chosen card', 'moved', function () { return month(env, app(swap('if (b && b.offsetLeft !== at) themeChosenInView();', ''))); }, monthOk);
      await control('MONTH: a copy that does not give a card it moves its focus back', 'focus', function () { return month(env, app(swap('    if (at && at !== document.activeElement && themesEl.contains(at)) { try { at.focus({ preventScroll: true }); } catch (e) {} }\n', ''))); }, monthOk);
      await control('MONTH: a copy with the month\'s first theme all month', 'turns', function () { return month(env, { routes: [broken(env, 'sand/sands.js', swap('ids[(date.getDate() - 1) % ids.length]', 'ids[0]'))] }); }, monthOk);
      await control('MONTH: a copy where a sand changed by hand ends This month in a month without a theme', 'without', function () { return month(env, app(swap('    if (!awareShown) return;\n    settings.sand = sandId();', '    settings.sand = sandId();'))); }, monthOk);
      await control('MONTH: a copy that keeps the theme it had when the card was chosen', 'closed', function () { return month(env, app(swap("    if (settings.aware === 'month') return P.awarenessOn(date);\n", "    if (settings.aware === 'month') return P.awarenessOn(new Date(2026, 8, 2));\n"))); }, monthOk);
    }
    if (wanted('running')) {
      var ru = runningOk(await running(env)), rq = runningOk(await running(env, { reducedMotion: true }));
      s.check('RUNNING: the day changed under a glass that runs, and under one paused: its look stays, nothing drawn or saved, and the card says which theme comes "after this glass"', ru.waits.ok, ru.waits.detail);
      s.check('RUNNING: closed in the middle of its run and opened again, the glass still has the look it began in, a theme\'s or the person\'s own', ru.reopened.ok, ru.reopened.detail);
      s.check('RUNNING: made new (Reset), the glass is the new day\'s, changed between the old sand and the new with no fade of its own', ru.fresh.ok, ru.fresh.detail);
      s.check('RUNNING: at its end the new day\'s look comes, behind one cross-fade', ru.ended.ok, ru.ended.detail);
      s.check('RUNNING: a card chosen by hand is at once, under a running glass too', ru.hand.ok, ru.hand.detail);
      s.check('RUNNING: no page or console errors', ru.errors.ok, ru.errors.detail);
      s.check('RUNNING: all of it the same with Reduce Motion', failing(rq).length === 0, failing(rq).map(function (k) { return k + ' ' + rq[k].detail; }).join(' | '));
      await control('RUNNING: a copy that changes the look under a running glass', 'waits', function () { return running(env, app(swap("(!fresh && (T.state === 'running' || T.state === 'paused'))", '(false)'))); }, runningOk);
      await control('RUNNING: a copy whose session does not say the theme', 'reopened', function () { return running(env, app(swap("      if (settings.aware === 'month') s.aware = awareShown;\n", ''))); }, runningOk);
      await control('RUNNING: a copy that does not look at the day as the glass ends', 'ended', function () { return running(env, app(swap("    if (s === 'idle' || s === 'done') awareStep(false); ", '    '))); }, runningOk);
      await control('RUNNING: a copy whose new glass is changed only once it stands there', 'fresh', function () { return running(env, app(swap('    awareStep(true);  ', '    '))); }, runningOk);
    }
    if (wanted('running') || wanted('back')) {
      var cb = comesBackOk(await comesBack(env));
      s.check('BACK: the day changed while a sequence stands in the rest between two rounds: the theme it began in stays, nothing drawn or saved, and the card says which comes "after this glass"', cb.rest.ok, cb.rest.detail);
      s.check('BACK: a paused glass, closed and opened again on another day, still has the theme it began in; and so has one paused in a rest', cb.paused.ok, cb.paused.detail);
      s.check('BACK: another duration chosen as the glass runs: the new glass is the new day\'s, with no fade of its own', cb.duration.ok, cb.duration.detail);
      s.check('BACK: the store app\'s shell says the app is back (shell.cameBack): a glass that waits has the day\'s theme in that same call, behind one cross-fade, nothing saved', cb.shell.ok, cb.shell.detail);
      s.check('BACK: the page shown again in a browser (visibilitychange, and pageshow), likewise', cb.shown.ok, cb.shown.detail);
      s.check('BACK: no page or console errors', cb.errors.ok, cb.errors.detail);
      await control('BACK: a copy that takes a rest for a glass that waits', 'rest', function () { return comesBack(env, app(swap("(!fresh && (T.state === 'running' || T.state === 'paused'))", "(!fresh && !resting() && (T.state === 'running' || T.state === 'paused'))"))); }, comesBackOk);
      await control('BACK: a copy that gives only a running glass its theme back', 'paused', function () { return comesBack(env, app(swap("if (settings.aware === 'month' && state !== 'done' && (s.aware", "if (settings.aware === 'month' && state === 'running' && (s.aware"))); }, comesBackOk);
      await control('BACK: a copy that does not look at the day as a glass is made new', 'duration', function () { return comesBack(env, app(swap('    awareStep(true);  ', '    '))); }, comesBackOk);
      await control('BACK: a copy whose shell.cameBack does not look at the day', 'shell', function () { return comesBack(env, app(swap('    awareStep(false);                                  // (This month: the day may have changed)\n', ''))); }, comesBackOk);
      await control('BACK: a copy that hears only the window\'s focus', 'shown', function () {
        return comesBack(env, app(function (src) { return swap("  document.addEventListener('visibilitychange', function () { if (!document.hidden) awareStep(false); });\n", '')(swap("  window.addEventListener('pageshow', function () { awareStep(false); });\n", '')(src)); }));
      }, comesBackOk);
    }
    if (wanted('frame')) {
      var fr = framesOk(await frames(env));
      s.check('FRAME: from None (the finish copper kept) a theme puts its frame on, in one save, one look and one cross-fade, with None still saved; a reload keeps the frame, and the card None gives the bare glass back', fr.on.ok, fr.on.detail);
      s.check('FRAME: a sand changed by hand under a theme ends it, and the glass is bare again, None still saved; the awareness frames are not held open for a finish that is not in the glass', fr.sandBy.ok, fr.sandBy.detail);
      s.check('FRAME: None tapped under a theme ends it, the theme\'s sand and finish one\'s own, the frame gone; tapped again it changes and saves nothing', fr.noneBy.ok, fr.noneBy.detail);
      s.check('FRAME: a finish tapped under a theme turns the frame on for good: after another theme and the card None it is there; and a sand by hand then leaves the glass in the theme\'s finish', fr.finishBy.ok, fr.finishBy.detail);
      s.check('FRAME: This month over None: bare in a month without a theme, after a reload too, and framed in the next one that has one, with nothing saved', fr.month.ok, fr.month.detail);
      s.check('FRAME: the reset link puts the frame on, in walnut', fr.reset.ok, fr.reset.detail);
      s.check('FRAME: ... and under a theme with None saved beneath it: the frame stays on and is saved on, and a reload has it', fr.over.ok, fr.over.detail);
      s.check('FRAME: no page or console errors', fr.errors.ok, fr.errors.detail);
      var frameCopy = function (label, part, from, to) { return control('FRAME: ' + label, part, function () { return frames(env, app(swap(from, to))); }, framesOk); };
      await frameCopy('a copy whose theme leaves the glass bare', 'on', 'return !!awareShown || settings.frame;', 'return settings.frame;');
      await frameCopy('a copy that saves the theme\'s frame over a None', 'sandBy', '    settings.sand = sandId(); settings.finish = finishId();\n', '    settings.sand = sandId(); settings.finish = finishId(); settings.frame = true;\n');
      await frameCopy('a copy whose None leaves the theme\'s card chosen', 'noneBy', '      ownLook();\n      settings.frame = false; save();', '      settings.frame = false; save();');
      await frameCopy('a copy whose finish leaves the frame off', 'finishBy', '    settings.frame = true; settings.finish = id;', '    settings.finish = id;');
      await frameCopy('a copy whose frame does not follow the month', 'month', '    showFrame();                                       // (behind the fade even', '                                                       // (behind the fade even');
      await frameCopy('a copy that starts a theme over None with the glass bare', 'on', '  if (renderer.frame !== frameAsked) renderer.setFrame(frameAsked);\n', '');
      await frameCopy('a copy whose reset link leaves the frame off', 'reset', '    if (was.frame !== settings.frame) showSand();\n    showFrame();\n', '    if (was.frame !== settings.frame) showSand();\n');
      await frameCopy('a copy whose reset link leaves the None saved beneath a theme', 'over', "    settings.frame = settingDefault('frame'); settings.layers", '    settings.layers');
    }
    if (wanted('saves')) {
      var svm = await saves(env), sv = savesOk(svm);
      s.check('SAVES: a save with the breast cancer theme on, opened by release 1.26.1: the person\'s own Red Garnet over copper, every setting that release has as it was but the engine\'s stamp, which is its own, no errors', sv.older.ok, sv.older.detail);
      // (the same answer, but for the stamp: this release's, as if 1.26.1 had saved nothing of its own)
      await control('SAVES: a save that comes back with this release\'s engine stamp', 'older', async function () {
        return Object.assign({}, svm, { stamp: Object.assign({}, svm.stamp, { saved: svm.stamp.here }) });
      }, savesOk);
      s.check('SAVES: ... and what 1.26.1 saved, opened here again: no theme, the same sand and frame, no errors', sv.back.ok, sv.back.detail);
      s.check('SAVES: the store app\'s shell is told the card chosen with the settings, and with the page\'s storage lost the theme comes back from what it kept', sv.shell.ok, sv.shell.detail);
      await control('SAVES: a copy that saves the theme\'s sand and frame as the person\'s own', 'older', function () {
        return saves(env, app(swap('  function save() { return Store.save(settings); }', "  function save() { var c = JSON.parse(JSON.stringify(settings)); if (awareShown) { c.sand = sandId(); c.finish = finishId(); } return Store.save(c); }")));
      }, savesOk);
    }
    if (wanted('saves')) {
      var s7 = saves27Ok(await saves27(env));
      s.check('SAVES: None, alone and under the breast cancer theme, opened by release 1.27.0 is its frame\'s switch off, the finish copper kept, the theme too; and back here it is None, and None under the theme\'s frame, with no errors', s7.ok, s7.detail);
      await control('SAVES: a copy that saves the frame a theme shows', null, function () {
        return saves27(env, app(swap('  function save() { return Store.save(settings); }', "  function save() { var c = JSON.parse(JSON.stringify(settings)); c.frame = frameShown(); return Store.save(c); }")));
      }, saves27Ok);
    }
    if (wanted('narrow')) {
      var n = narrowOk(await narrow(env));
      s.check('NARROW: at 320 x 568, four sands a row (three rows in each of the two groups), four frames a row in both groups (None, Walnut, Brass, Silver first), every name whole, the well and every sand at least 44 px, nothing wider than the screen', n.ok, n.detail);
      await control('NARROW: a style sheet that keeps five sands a row on the narrowest phones', null, function () {
        return narrow(env, { routes: [broken(env, 'styles.css', swap('@media (max-width: 339px) { .sands { grid-template-columns: repeat(4, 1fr); } }', ''))] });
      }, narrowOk);
      await control('NARROW: a style sheet with the three frames a row of 1.27.0', null, function () {
        return narrow(env, { routes: [broken(env, 'styles.css', add('@media (max-width: 339px) { .finishes { grid-template-columns: repeat(3, 1fr); } }'))] });
      }, narrowOk);
    }
    if (wanted('pill')) {
      var pl = pillOk(await pill(env));
      s.check('PILL: the ten themes\' names at the top at 667 x 375, 844 x 390 with 47 px at each side and 640 x 400, and at 320, 360 and 375 px upright with the real-motion button and without: in the pill, two lines at most, clear of the button beside it, the pill 44 px wide or more, the buttons on the screen and no further along than the widest sand\'s name puts them', pl.ok, pl.detail);
      await control('PILL: a style sheet that lets the pill shrink under its words', null, function () {
        return pill(env, { routes: [broken(env, 'styles.css', swap('.chip.theme { min-width: min-content;', '.chip.theme { min-width: 0;'))] });
      }, pillOk);
      await control('PILL: a style sheet without the longest name\'s own rule', null, function () {
        return pill(env, { routes: [broken(env, 'styles.css', swap('  [data-theme="black"] .chip.theme {', '  [data-theme="none"] .chip.theme {'))] });
      }, pillOk);
    }
    if (wanted('bar')) {
      var br = barOk(await bar(env));
      s.check('BAR: with a mouse the line of theme cards has a bar of its own that draws it along, choosing nothing; on a phone there is none and no room is taken for it', br.bar.ok, br.bar.detail);
      await control('BAR: a style sheet that hides the bar from a mouse too', 'bar', function () {
        return bar(env, add('.themes { scrollbar-width: none !important; } .themes::-webkit-scrollbar { display: none !important; }'));
      }, barOk);
      s.check('BAR: ... and the keyboard\'s ring round the row that folds the awareness colours is whole, inside the sheet\'s body', br.ring.ok, br.ring.detail);
      await control('BAR: a style sheet that draws that ring outside the row', 'ring', function () {
        return bar(env, swap('.fold:focus-visible { outline-offset: -2px; }', ''));
      }, barOk);
    }
    if (wanted('edge')) {
      var ed = edgeOk(await edge(env));
      s.check('EDGE: in the light look White\'s Play button, chosen duration and pressed Custom have an edge 1.6 to 2.2 : 1 on the bar, a ring over the shading every sand\'s have, clear in the dark look; in the fade between the looks it comes in from nothing and goes with the fade; the other eighteen sands\' are as in the dark look', ed.ok, ed.detail);
      await control('EDGE: a style sheet without the ring', null, function () {
        return edge(env, { routes: [broken(env, 'styles.css', function (c) { return c.replace(/\n\s*inset 0 0 0 1px var\(--edge-ring\),/, '').replace('inset 0 0 0 1px var(--edge-ring), ', ''); })] });
      }, edgeOk);
      await control('EDGE: a style sheet whose ring is there at once when the fade begins', null, function () {
        return edge(env, { routes: [broken(env, 'styles.css', swap('color-mix(in srgb, transparent, color-mix(in srgb, var(--accent) 74%, #241f19) var(--lp))', 'color-mix(in srgb, var(--accent) 74%, #241f19)'))] });
      }, edgeOk);
      await control('EDGE: a style sheet whose pills come to their ring in a time of their own, after the fade', null, function () {
        return edge(env, { routes: [broken(env, 'styles.css', swap('{ transition-property: background, color, transform; }', '{ }'))] });
      }, edgeOk);
      var eo = edgeOldOk(await edgeOld(env, { routes: [broken(env, 'styles.css', noMix)] }));
      s.check('EDGE: in a browser that does not know color-mix, White\'s Play button and chosen duration on paper keep the shading every sand\'s have, with the ring in the plain colour, rgb(182, 175, 165)', eo.ok, eo.detail);
      await control('EDGE: such a browser, and a style sheet with the mix alone, no plain colour before it: the whole shadow is lost', null, function () {
        return edgeOld(env, { routes: [broken(env, 'styles.css', function (c) {
          return noMix(swap('{ --edge-ring: #b6afa5; }', '{ --edge-ring: color-mix(in srgb, var(--accent) 74%, #241f19); }')(
                       swap('@supports (color: color-mix(in srgb, red, blue)) {\n  html[data-look="light"][data-theme="white"] { --edge-ring: color-mix(in srgb, var(--accent) 74%, #241f19); }\n}\n', '')(c)));
        })] });
      }, edgeOldOk);
      var es = edgeSheetsOk(await edgeSheets(env));
      s.check('EDGE: ... and White\'s filled buttons on the sheets, Set, Use Delta and the sand engine\'s Try again, have the ring and an edge of 1.6 : 1 or more on paper, clear in the dark look and coming with the fade; and Moonstone\'s have none', es.ok, es.detail);
      await control('EDGE: a style sheet that gives the ring to the bar\'s buttons only', null, function () {
        return edgeSheets(env, { routes: [broken(env, 'styles.css', function (c) {
          return c.replace(/html\[data-theme="white"\] \.cta \{.*\n/, '').replace(/html\[data-theme="white"\] \.shape-use, .*\n/, '');
        })] });
      }, edgeSheetsOk);
    }
  } catch (e) {
    s.check('the suite ran to its end', false, String(e && e.stack || e).split('\n').slice(0, 4).join(' '));
  }
  await env.close();
  s.done();
})();
