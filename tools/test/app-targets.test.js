/*
 * Touch targets: what takes a tap is a finger wide and a finger high.
 *
 * Apple's guidelines give 44 by 44 points as the size of a control on an iPhone. Several of the
 * app's are drawn smaller (a pill is 38 px high, the sand chip 34, a top button 40 across) and stay
 * so: each takes a tap over an area around it that is not drawn (styles.css, "Touch targets": a
 * ::before with a negative inset, and the transparent label an iPhone's finger lands on, app.js
 * hapticMount, reaching as far). Here the page's own hit test measures that area at 390 x 844: from
 * a control's middle outward, px by px along the two lines through it, for as far as a tap is still
 * the control's (the browser's hit test takes whole px, so a measure is a count of them). A control
 * is a button, a slider, the colour well, a switch's whole row or the readout; the glass is not one,
 * and neither are the dial's wheels.
 *
 *   BARS      the top bar (the sand chip, the look, Zen and mute buttons), the readout, the six
 *             quick pills, Patterns and Custom, the action row; the top bar with the tilt
 *             button shown; and the bars at 390 x 600, where a pill is drawn 34 px high
 *   TUNE      every control of Tune's four tabs, each brought to the middle of its tab: the tabs
 *             and Close, the swatches (the awareness sands and frames, and the three levels, unfolded), the choices, the switches' rows, the sliders, the quick
 *             durations, the version line (a button), the reset link (the breathing pace on, an
 *             ambience chosen and fading out: their rows show). They are held to a written list
 *             of names, TUNE_NAMES, both ways: a control that is missing fails, and so does one
 *             that is not on the list. A control added to Tune or taken away on purpose changes
 *             the list, in the commit that does it
 *   DIAL      the Custom sheet: Close, the dial's four arrows, Set (its three steppers of rest,
 *             rounds and the long break are left to the Custom sheet's own checks)
 *   PATTERNS  the Patterns sheet: Close, every row's name and "?"
 *   ENGINE    the sand engine's view, which the version line opens: Close, "Try again" and "Copy
 *             the report" (three failed starts saved, so that "Try again" shows)
 *   HOW       the two quiet links at the foot of Tune's Settings tab, "How it works" and "About",
 *             each measured where it stands in Tune, and the sheet of words each opens: its Close,
 *             and in About the version line
 *   SHARED    no area is another control's as well, but the 2 px between two of the top bar's
 *             buttons, which stand 42 px apart
 *   LABEL     in a browser of an iPhone's shape (a touch screen, no navigator.vibrate) every
 *             control wears its label, and the areas are the same; a click 1.5 px above one pill
 *             and 3.5 px below another chooses each, and its switch flips (the phone would tick)
 *   SAME      nothing that is drawn moved: with and without the style sheet's "Touch targets"
 *             every control's drawn box stands where it did, and the two pictures of the page
 *             show no difference that is seen (the bars, also on a short screen and a narrow
 *             one, Tune's four tabs at their tops and ends, the dial sheet, the Patterns sheet,
 *             both looks; the glass and its sand, which every launch scatters anew, left out of
 *             the picture). The two are not the same to the last px: a control that is
 *             positioned is laid out in the browser's layers otherwise, and the fine edge of a
 *             round button or a letter then falls a part of a device px elsewhere. Such px are
 *             few and faint; lib/png.js counts those that differ by 16 levels or more, and a
 *             picture may hold EDGE of them at most (100 of 2.9 million; 14 are met)
 *   controls  SAME: a chip made 44 px high itself, and the chip's swatch drawn 1 px aside (which
 *             no box shows), each fail it;
 *             without "Touch targets" (the style sheet as it was to 1.25.0) the pills, the chip,
 *             the top buttons, each Close, the dial's arrows, the version line, the reset link
 *             and the volume's slider are under 44 px again, and the two clicks beside the
 *             pills choose nothing; ENGINE and HOW: without it each sheet's Close is under 44 px
 *             again, and only it;
 *             TUNE: with Balance left folded the list names its three sliders, with the awareness
 *             sands and frames left folded those twenty, and with a switch more in the page that
 *             one; and the awareness sands drawn 40 px high are under 44 px, and only they
 *
 * No height is under 44 px, and no width but the six quick pills': six of 44 do not fit a 390 px
 * row with Custom beside them (the Patterns pill has a line of its own there).
 *
 *   node tools/test/app-targets.test.js [--root <dir>] [--port <n>] [--only NAME,NAME]
 */
'use strict';
var fs = require('fs'), path = require('path');
var H = require('./stubs/harness.js');
var tune = require('./lib/tune.js');
var png = require('./lib/png.js');
var sleep = H.sleep;

var KEY = 'hourglass.settings.v1';
var MIN = 44;                       // a finger, in px
// SAME: the px of a picture (1170 x 2532 at 390 x 844) that may differ by 16 levels or more with and without the part:
// the fine edges of the round buttons and a few letters. The most met is 14 (the check says it each run): 100 is seven
// times that, under a third of what the smallest move tried gives (the chip's swatch 1 px aside: some 370), and a
// three-hundredth of a chip made 10 px taller (some 32,000).
var EDGE = 100;
// what takes a tap (the switch itself is in its row; a label of a slider only names it)
var CONTROLS = 'button, input[type="range"], input[type="color"], label.row, #readout';
// the Custom sheet's steppers (rest, rounds, long break) have their own checks
var LEFT_OUT = '.stepper button';
// a state in which Tune shows all it can: the breathing pattern's row, the ambience's level and its fade
var SHOWN = { breath: true, ambience: 'rain', ambFade: 300000, muted: true };
// the sand engine's build, with which three failed starts are saved for ENGINE (with another build they would be forgotten)
var ENGINE_BUILD = (/export const BUILD = '([^']+)'/.exec(fs.readFileSync(path.join(__dirname, '..', '..', 'realsand', 'build.mjs'), 'utf8')) || [])[1];

/* ---- the page's side: one control's area, by the page's own hit test -------------------- */
function pageSide(a) {
  'use strict';
  var SEL = a.controls, OUT = a.leftOut;
  function nameOf(el) {
    if (el.id) return '#' + el.id;
    if (el.getAttribute('for')) return 'label[for=' + el.getAttribute('for') + ']';
    var host = el.closest('[id]'), pre = host ? '#' + host.id + ' ' : '', k = Object.keys(el.dataset)[0];
    if (el.getAttribute('aria-controls')) return pre + '.' + String(el.className).split(' ')[0] + '[' + el.getAttribute('aria-controls') + ']';
    if (k) return pre + '[' + k + '=' + el.dataset[k] + ']';
    return pre + (typeof el.className === 'string' && el.className ? '.' + el.className.split(' ').join('.') : el.tagName.toLowerCase());
  }
  function drawn(el) {
    if (!el.getClientRects().length || el.closest('[hidden]')) return false;
    var cs = getComputedStyle(el);
    return cs.visibility !== 'hidden' && cs.pointerEvents !== 'none';
  }
  /** The element that scrolls a control up and down, if one does. */
  function scrollerOf(el) {
    for (var p = el.parentElement; p && p !== document.body; p = p.parentElement) {
      if (/auto|scroll/.test(getComputedStyle(p).overflowY) && p.scrollHeight > p.clientHeight + 1) return p;
    }
    return null;
  }
  /** The control at the middle of what scrolls it (as near as its place allows), sideways first (the line of the awareness themes). */
  function show(el) {
    var sc = scrollerOf(el);
    var line = el.closest('#themes'), a = line && el.getBoundingClientRect(), b = line && line.getBoundingClientRect();
    if (line) line.scrollLeft += (a.left + a.width / 2) - (b.left + b.width / 2);
    if (!sc) return;
    var r = el.getBoundingClientRect(), s = sc.getBoundingClientRect();
    sc.scrollTop += (r.top + r.height / 2) - (s.top + s.height / 2);
  }
  /** Does the px at (x, y), a square from there to (x + 1, y + 1), touch the box `r`? (The hit test finds whatever touches it.) */
  function touches(x, y, r) { return x + 1 > r.left && x < r.right && y + 1 > r.top && y < r.bottom; }
  /**
   * Whose a tap on the px at (x, y) is: 2 the control's own; 1 the control's, and under another
   * control's undrawn reach as well (a strip the two share: `with` names the other); 0 not the
   * control's: something that is no control lies over it there, or another control's drawn box does.
   */
  function probe(el, x, y) {
    if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight) return { kind: 0 };
    var stack = document.elementsFromPoint(x, y), over = null, i, n, o;
    for (i = 0; i < stack.length; i++) {
      n = stack[i];
      if (n === el || el.contains(n)) return over ? { kind: 1, with: over } : { kind: 2 };
      o = n.closest(SEL);
      if (!o || touches(x, y, o.getBoundingClientRect())) return { kind: 0 };
      over = nameOf(o);
    }
    return { kind: 0 };
  }
  /**
   * From the point (x, y) outward by whole px in the direction (dx, dy), for as long as a tap is the control's:
   * how many points are its at all, how many its alone (before the first it shares), how many lie past its drawn
   * box `r`, and with whom it shares. (The browser's hit test takes whole px: a measure is a count of them.)
   */
  function span(el, x, y, dx, dy, r) {
    var own = 0, all = 0, out = 0, shared = {}, alone = true, k, p;
    for (k = 0; k < 4000; k++, x += dx, y += dy) {
      p = probe(el, x, y);
      if (!p.kind) break;
      all++;
      if (p.kind === 2 && alone) own++;
      else { alone = false; if (p.with) shared[p.with] = (shared[p.with] || 0) + 1; }
      if (!touches(x, y, r)) out++;
    }
    return { own: own, all: all, out: out, shared: shared };
  }
  function round(v) { return Math.round(v * 100) / 100; }
  function measure(el) {
    show(el);
    var r = el.getBoundingClientRect(), mx = Math.floor(r.left + r.width / 2), my = Math.floor(r.top + r.height / 2);
    var L = span(el, mx - 1, my, -1, 0, r), R = span(el, mx, my, 1, 0, r), U = span(el, mx, my - 1, 0, -1, r), D = span(el, mx, my, 0, 1, r);
    var shared = {};
    [L, R, U, D].forEach(function (q) { Object.keys(q.shared).forEach(function (k) { shared[k] = Math.max(shared[k] || 0, q.shared[k]); }); });
    return { name: nameOf(el), box: [round(r.width), round(r.height)],
      w: L.all + R.all, h: U.all + D.all,                    // its area along the two lines through its middle, with what it shares
      ownW: L.own + R.own, ownH: U.own + D.own,              // ... and what is its alone
      out: [L.out, U.out, R.out, D.out],                     // how far past its drawn box: left, up, right, down
      shared: shared, mid: probe(el, mx, my).kind === 2, label: !!el._haptic };
  }
  window.__targets = {
    /** One control, by its selector, measured where it shows (null where it is not drawn). */
    one: function (sel) { var el = document.querySelector(sel); return el && drawn(el) ? measure(el) : null; },
    /** Every control drawn inside `scope` (a selector), measured. */
    all: function (scope) {
      var root = document.querySelector(scope), out = [];
      if (!root) return out;
      Array.prototype.forEach.call(root.querySelectorAll(SEL), function (el) {
        if (!drawn(el) || (OUT && el.matches(OUT))) return;
        out.push(measure(el));
      });
      return out;
    },
    /** Every control's drawn box, in page order (for SAME: where each is, to the hundredth of a px). */
    boxes: function () {
      return Array.prototype.filter.call(document.querySelectorAll(SEL), drawn).map(function (el) {
        var r = el.getBoundingClientRect();
        return nameOf(el) + ' ' + [r.left, r.top, r.width, r.height].map(round).join(' ');
      });
    }
  };
}

/* ---- a copy of the style sheet with something changed, for a control ---------------------- */
function routed(env, file, change) {
  var src = fs.readFileSync(path.join(env.root, file), 'utf8'), out = change(src);
  if (out === src) throw new Error('control: nothing changed in ' + file);
  var origin = env.url.replace(/\/$/, '');
  return { url: function (u) { return u.origin === origin && u.pathname === '/' + file; }, handler: function (route) {
    route.fulfill({ status: 200, contentType: 'text/css', body: out });
  } };
}
/** The style sheet without its "Touch targets": every control as it is drawn, and no more (as to 1.25.0). */
function untargeted(env) {
  return routed(env, 'styles.css', function (src) {
    var from = src.indexOf(' *  Touch targets'), to = src.indexOf('/* (the touch targets end here) */');
    if (from < 0 || to < from) throw new Error('control: styles.css has no "Touch targets" part with its end marked');
    return src.slice(0, src.lastIndexOf('/*', from)) + src.slice(to + '/* (the touch targets end here) */'.length);
  });
}
/** An iPhone has no navigator.vibrate: the app then lays its labels over the controls. */
function noVibrate() {
  try { delete Navigator.prototype.vibrate; } catch (e) {}
  if (navigator.vibrate) { try { Object.defineProperty(navigator, 'vibrate', { value: undefined, configurable: true }); } catch (e2) {} }
}

/** A phone that lets a page choose how it sounds in silent mode: Tune has a row for it. */
function audioSession() { Object.defineProperty(navigator, 'audioSession', { configurable: true, value: { type: 'auto' } }); }

/** A page of the app at 390 x 844 (or o.viewport), Tune showing all it can, with the page's side of the measure. */
async function opn(env, o) {
  o = Object.assign({ viewport: { width: 390, height: 844 } }, o || {});
  var st = {}; st[KEY] = Object.assign({}, SHOWN, o.storage || {}); o.storage = st;
  if (!o.init) o.init = audioSession;
  var t = await env.open(o);
  await t.page.evaluate(pageSide, { controls: CONTROLS, leftOut: LEFT_OUT });
  return t;
}
function all(t, scope) { return t.eval(function (scope) { return window.__targets.all(scope); }, scope); }

var TABS = ['sand', 'glass', 'sound', 'time'];
/** `ids` as the page's side names a control of the group `host` with data-<key>. */
function each(host, key, ids) { return ids.split(' ').map(function (v) { return '#' + host + ' [' + key + '=' + v + ']'; }); }
var AWARE = 'pink gold teal lightblue limegreen darkblue white purple grey black';
/** Every control Tune shows in this state (SHOWN, its folds open), by name: the whole of it, tab by tab. */
var TUNE_NAMES = ['#sheet-settings .icon-btn.sheet-close', '#tab-sand', '#tab-glass', '#tab-sound', '#tab-time'].concat(
  // Sand
  each('themes', 'aware', 'none month breast childhood ovarian prostate lymphoma colorectal lung pancreatic brain melanoma'),
  each('sands', 'sand', 'sahara volcanic moonstone lapis rosequartz seaglass garnet olivine amethyst custom'),
  ['#aware-open'], each('aware-sands', 'sand', AWARE),
  ['label[for=opt-layers]'],
  // Glass
  each('shapes', 'shape', 'classic lozenge ampoule trumpet florence onion bell gourd delta'),
  ['#shape-use'], each('finishes', 'finish', 'none walnut brass silver gold copper driftwood'),
  ['#aware-frames-open'], each('aware-frames', 'finish', AWARE.split(' ').map(function (c) { return c + 'band'; }).join(' ')),
  each('looks', 'look', 'dark light system'),
  // Sound
  ['#volume'], each('ambiences', 'ambience', 'none brook rain ocean waterfall drips'),
  ['label[for=opt-ambfade]'],
  each('characters', 'character', 'asmr warm pure chime bamboo dune'),
  each('rings', 'rings', 'silent once three tap'),
  ['#balance-open', '#amb-level', '#sand-level', '#bowl-level'], each('rest-sound', 'restSound', 'soft birds'),
  ['label[for=opt-spatial]', '#silent-row'],
  // Settings
  ['label[for=opt-tilt]', 'label[for=opt-ends]', 'label[for=opt-haptics]', 'label[for=opt-breath]'], each('breaths', 'breath', 'calm box deep'),
  ['label[for=opt-zen]'], each('quick', 'quick', '0 1 2 3 4 5'),
  ['#how-open', '#about-open', '#tune-reset']);
/** The controls met that are not on the list, and those of the list not met. */
function offList(list) {
  var met = list.map(function (x) { return x.name; });
  return { missing: TUNE_NAMES.filter(function (n) { return met.indexOf(n) < 0; }), more: met.filter(function (n) { return TUNE_NAMES.indexOf(n) < 0; }) };
}
function listSays(o) { return 'missing: ' + (o.missing.join(', ') || 'none') + '; not on the list: ' + (o.more.join(', ') || 'none'); }

/* ---- the four places ---------------------------------------------------------------------- */
/** Tune's folds, the awareness sands, the awareness frames and the three levels, each unfolded by its row (they come folded away, and what is not drawn is not measured). */
var FOLDS = ['#aware-open', '#aware-frames-open', '#balance-open'];
async function unfold(t, rows) {
  for (var row of rows || FOLDS) {
    await tune.tap(t, row);
    await tune.rest(t);
    if (!await t.eval(function (q) { return document.querySelector(q).getAttribute('aria-expanded') === 'true'; }, row)) throw new Error(row + ' did not unfold its group');
  }
}
/** A shape looked at: Tune's Glass tab shows the button that uses it. */
function withShape(t) { return tune.tap(t, '#shapes [data-shape="delta"]').then(function () { return sleep(300); }); }
/** A glass with a rest set: Tune's During a rest is shown. */
function withRest(t) { return t.eval(function () { window.Hourglass.setDuration(1500000, 300000, 4); }); }
/** The controls of the named tabs of Tune, each once, with the tab it is met in first. */
async function tuneAreas(t, tabs) {
  var list = [], seen = {};
  for (var tab of tabs) {
    await tune.tap(t, '#tune-tabs [data-tab="' + tab + '"]');
    await tune.rest(t);
    (await all(t, '#sheet-settings')).forEach(function (x) { if (!seen[x.name]) { seen[x.name] = 1; x.tab = tab; list.push(x); } });
  }
  return list;
}
/** Every control of the app, each measured where it shows: { bars, tilt, tune, dial, patterns, errors }. */
async function measured(env, o) {
  var t = await opn(env, o), m = {};
  try {
    await sleep(900);
    m.bars = (await all(t, '#hud-top')).concat(await all(t, '#hud-bottom'));
    // the tilt button, shown as when Real motion waits to be allowed again: four buttons in the top bar
    await t.eval(function () { document.getElementById('btn-motion').hidden = false; });
    m.tilt = (await all(t, '#hud-top')).filter(function (x) { return x.name !== '#readout'; });
    await t.eval(function () { document.getElementById('btn-motion').hidden = true; });
    await withRest(t);
    await unfold(t);
    await withShape(t);
    m.tune = await tuneAreas(t, TABS);
    await tune.close(t);
    await sleep(700);
    await t.page.tap('#pill-custom'); await sleep(1000);
    m.dial = await all(t, '#sheet-custom');
    await t.page.tap('#sheet-custom .sheet-close'); await sleep(900);
    await t.page.tap('#pill-patterns'); await sleep(1000);
    m.patterns = await all(t, '#sheet-patterns');
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
/** The two bars' controls alone, on a screen of another size. */
async function barsAt(env, size, routes) {
  var t = await opn(env, { viewport: { width: size[0], height: size[1] }, routes: routes });
  try { await sleep(900); return (await all(t, '#hud-top')).concat(await all(t, '#hud-bottom')); }
  finally { await t.close(); }
}
var PLAIN = null;
/** The app as it is, measured once for the cases that ask. */
async function plainly(env) { return PLAIN || (PLAIN = await measured(env)); }
function quickPill(x) { return /^#durations \[quick=\d\]$/.test(x.name); }
/** What is wrong with a list of measured controls: under 44 high, under 44 wide (but a quick pill), or not its own at its middle. */
function wrong(list) {
  return list.filter(function (x) { return x.h < MIN || (x.w < MIN && !quickPill(x)) || !x.mid; });
}
function says(x) { return x.name + ' ' + x.w + ' x ' + x.h + (x.mid ? '' : ' (covered at its middle)') + ' (drawn ' + x.box.join(' x ') + ')'; }
function least(list, k) { return list.length ? Math.min.apply(null, list.map(function (x) { return x[k]; })) : 0; }
function judge(s, label, list, atLeast, extra) {
  var bad = wrong(list);
  s.check(label + ' (' + list.length + ' controls; the least height ' + least(list, 'h') + ', the least width ' + least(list.filter(function (x) { return !quickPill(x); }), 'w') + (extra || '') + ')',
    list.length >= atLeast && bad.length === 0, bad.length ? bad.map(says).join('; ') : (list.length >= atLeast ? '' : 'only ' + list.length + ' controls were found'));
}

async function areas(s, env, want) {
  var m = await plainly(env);
  if (want('BARS')) {
    var pills = m.bars.filter(quickPill);
    judge(s, 'BARS: at 390 x 844 every control of the two bars takes a tap over 44 px or more of height, and of width but for the six quick pills', m.bars, 18,
      '; the six quick pills ' + least(pills, 'w') + ' to ' + Math.max.apply(null, pills.map(function (x) { return x.w; })) + ' wide, ' + least(pills, 'h') + ' high');
    // (in 1.25.0, with the Patterns glyph in their row, every one was under 44 px; with that pill on its own line the two of one figure still are)
    s.check('BARS: the six quick pills are there, and not every one is 44 px wide as it is drawn: six of 44 do not fit the row beside Custom (' + pills.map(function (x) { return x.box[0]; }).join(', ') + ')',
      pills.length === 6 && pills.some(function (x) { return x.box[0] < MIN; }), pills.map(says).join('; '));
    judge(s, 'BARS: with the tilt button shown the top bar\'s four buttons and the chip likewise', m.tilt, 5);
    var short = await barsAt(env, [390, 600]), sp = short.filter(quickPill);
    judge(s, 'BARS: on a short screen (390 x 600), where a pill is drawn ' + (sp[0] ? sp[0].box[1] : '?') + ' px high, likewise', short, 18);
    var sc = wrong(await barsAt(env, [390, 600], [untargeted(env)])).filter(function (x) { return /pill|quick/.test(x.name); });
    s.check('... and without "Touch targets" its eight pills are ' + (sc[0] ? sc[0].h : '?') + ' px high to a tap (control)', sc.length === 8 && sp.length === 6 && sp[0].box[1] < 38, sc.map(says).join('; '));
  }
  if (want('TUNE')) {
    var twenty = function (list) { return list.filter(function (x) { return /^#aware-(sands|frames) \[/.test(x.name); }); };
    judge(s, 'TUNE: every control of Tune\'s four tabs likewise, each brought to the middle of its tab, the ' + twenty(m.tune).length + ' awareness sands and frames and the three levels unfolded among them', m.tune, TUNE_NAMES.length,
      '; the awareness sands and frames ' + least(twenty(m.tune), 'w') + ' x ' + least(twenty(m.tune), 'h') + ' at the least');
    var off = offList(m.tune);
    s.check('TUNE: they are the ' + TUNE_NAMES.length + ' controls written down here (TUNE_NAMES), by name, no fewer and no more', !off.missing.length && !off.more.length, listSays(off));
    // the controls: a fold left folded is named by what is in it; a switch more is named; and an awareness sand drawn 40 px high is found
    var fc = await opn(env, { routes: [routed(env, 'styles.css', function (src) { return src + '\n#aware-sands button { height: 40px; min-height: 0; overflow: hidden; }\n'; })] }), folded, noBalance, small, extra;
    try {
      await sleep(900);
      await withRest(fc);
      await unfold(fc, ['#balance-open']);
      await withShape(fc);
      folded = offList(await tuneAreas(fc, TABS));
      await tune.tap(fc, '#balance-open');                                    // (folded again)
      await unfold(fc, ['#aware-open', '#aware-frames-open']);
      noBalance = offList(await tuneAreas(fc, TABS));
      small = await tuneAreas(fc, ['sand', 'glass']);
      await fc.eval(function () {
        var row = document.querySelector('label[for="opt-ends"]').cloneNode(true);
        row.setAttribute('for', 'opt-extra'); row.querySelector('input').id = 'opt-extra';
        document.getElementById('panel-time').appendChild(row);
      });
      extra = offList(await tuneAreas(fc, ['time']));
    } finally { await fc.close(); }
    s.check('... and with Balance left folded the list names its three sliders, and only them (control)', noBalance.missing.join() === '#amb-level,#sand-level,#bowl-level' && !noBalance.more.length, listSays(noBalance));
    s.check('... with the two awareness groups left folded, those twenty (control)', folded.missing.length === 20 && folded.missing.every(function (n) { return /^#aware-(sands|frames) \[/.test(n); }) && !folded.more.length, listSays(folded));
    s.check('... and a switch more in the page is one that is not on the list (control)', extra.more.join() === 'label[for=opt-extra]', 'not on the list: ' + extra.more.join(', '));
    var low = wrong(small);
    s.check('... and a style sheet that draws the awareness sands 40 px high is found out by those ten, and only they (control: ' + low.slice(0, 2).map(says).join(', ') + ', ...)',
      low.length === 10 && low.every(function (x) { return /^#aware-sands \[sand=/.test(x.name) && x.h < MIN; }), low.map(says).join('; '));
  }
  if (want('DIAL')) judge(s, 'DIAL: the Custom sheet\'s Close, the dial\'s four arrows and Set likewise', m.dial, 6);
  if (want('PATTERNS')) judge(s, 'PATTERNS: the Patterns sheet\'s Close, and every row\'s name and "?", likewise', m.patterns, 15);
  if (want('SHARED')) {
    // an area two controls share: only between two of the top bar's buttons, and 2 px of it
    var everything = m.bars.concat(m.tilt, m.tune, m.dial, m.patterns), top = /^#btn-(motion|look|zen|mute)$/;
    var sharing = everything.filter(function (x) { return Object.keys(x.shared).length; });
    var odd = sharing.filter(function (x) { return !top.test(x.name) || Object.keys(x.shared).some(function (k) { return !top.test(k) || x.shared[k] > 2; }); });
    var apart = m.bars.filter(function (x) { return top.test(x.name); });
    s.check('SHARED: no area is another control\'s as well, but the 2 px between two of the top bar\'s buttons, which stand 42 px apart: each has 42 px or more of width to itself, and its whole height (' +
      apart.map(function (x) { return x.name + ' ' + x.ownW + ' of ' + x.w; }).join(', ') + ')',
      odd.length === 0 && sharing.length > 0 && sharing.every(function (x) { return x.ownW >= 42 && x.ownH >= MIN; }),
      odd.map(function (x) { return x.name + ' shares ' + JSON.stringify(x.shared); }).join('; ') || sharing.map(function (x) { return x.name + ' ' + x.ownW + ' x ' + x.ownH; }).join(', '));
  }
  if (want('BARS') || want('TUNE') || want('DIAL') || want('PATTERNS')) s.check('no page errors while the areas were measured', m.errors.length === 0, m.errors.slice(0, 2).join(' | '));

  // the control: the style sheet as it was, every control as it is drawn and no more
  var c = await measured(env, { routes: [untargeted(env)] });
  var under = wrong(c.bars.concat(c.tune, c.dial, c.patterns)).map(function (x) { return x.name; });
  var must = ['#btn-theme', '#btn-look', '#btn-zen', '#btn-mute', '#pill-patterns', '#pill-custom', '#sheet-settings .icon-btn.sheet-close', '#sheet-custom .icon-btn.sheet-close',
    '#sheet-patterns .icon-btn.sheet-close', '#sheet-custom [step=min:+1]', '#sheet-custom [step=min:-1]', '#sheet-custom [step=sec:+5]', '#sheet-custom [step=sec:-5]', '#tune-reset', '#volume']
    .concat([0, 1, 2, 3, 4, 5].map(function (k) { return '#durations [quick=' + k + ']'; }));
  var missed = must.filter(function (n) { return under.indexOf(n) < 0; }), more = under.filter(function (n) { return must.indexOf(n) < 0; });
  s.check('... and without the style sheet\'s "Touch targets" (as to 1.25.0) the ' + must.length + ' controls drawn smaller are under 44 px again, and only they (control: ' +
    wrong(c.bars.concat(c.tune, c.dial, c.patterns)).slice(0, 8).map(function (x) { return x.name + ' ' + x.w + ' x ' + x.h; }).join(', ') + ', ...)',
    missed.length === 0 && more.length === 0, 'not under: ' + missed.join(', ') + '; under as well: ' + more.join(', '));
}

/* ---- ENGINE: the sand engine's view --------------------------------------------------------- */
/** The view opened by the version line, three failed starts saved so that "Try again" shows: its controls, measured. */
async function engineAreas(env, routes) {
  var t = await opn(env, { storage: { realSand: true, realSandFails: 3, realSandWhy: 'its self-test failed', realSandBuild: ENGINE_BUILD }, routes: routes });
  try {
    await sleep(900);
    await tune.tap(t, '#version-line');
    await sleep(1000);
    return { list: await all(t, '#sheet-engine'), errors: t.errors.slice() };
  } finally { await t.close(); }
}
async function engineCase(s, env) {
  var m = await engineAreas(env), got = m.list.map(function (x) { return x.name; }).sort().join(', ');
  judge(s, 'ENGINE: the sand engine\'s view, opened by the version line with three failed starts saved: its Close, "Try again" and "Copy the report" each take a tap over 44 px or more of height and of width', m.list, 3);
  s.check('ENGINE: those three are the view\'s controls (' + got + '), and no page errors while they were measured',
    got === '#engine-again, #engine-copy, #sheet-engine .icon-btn.sheet-close' && m.errors.length === 0, got + ' ' + m.errors.slice(0, 2).join(' | '));
  var c = await engineAreas(env, [untargeted(env)]), under = wrong(c.list).map(function (x) { return x.name; });
  s.check('... and without "Touch targets" its Close is under 44 px again, and only it (control: ' + wrong(c.list).map(says).join('; ') + ')',
    under.join() === '#sheet-engine .icon-btn.sheet-close', 'under: ' + under.join(', '));
}

/* ---- HOW: the two quiet links at the Settings tab's foot, and the sheets of words they open ----- */
var WORDS = [['about', '#about-open', '#sheet-about'], ['how', '#how-open', '#sheet-how']];
/** Each link measured where it stands in Tune; then its sheet opened by it, that sheet's controls measured, and the sheet closed again. */
async function linkAreas(env, routes) {
  var t = await opn(env, { routes: routes }), m = { links: [], about: [], how: [] };
  try {
    await sleep(900);
    for (var w of WORDS) {
      await tune.show(t, w[1]);
      await tune.rest(t);
      var one = await t.eval(function (sel) { return window.__targets.one(sel); }, w[1]);
      if (one) m.links.push(one);
      await tune.tap(t, w[1]);
      await sleep(1000);
      m[w[0]] = await all(t, w[2]);
      await t.page.tap(w[2] + ' .sheet-close');
      await sleep(1000);
    }
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
async function howCase(s, env) {
  var m = await linkAreas(env), list = m.links.concat(m.about, m.how), got = list.map(function (x) { return x.name; }).sort().join(', ');
  judge(s, 'HOW: the two quiet links at the foot of Tune\'s Settings tab, "How it works" and "About", the Close of the sheet each opens, and the version line in About, each take a tap over 44 px or more of height and of width', list, 5);
  s.check('HOW: those five are what there is to measure (' + got + '): "How it works" has no control but its Close, and About the version line beside it; and no page errors while they were measured',
    got === '#about-open, #how-open, #sheet-about .icon-btn.sheet-close, #sheet-how .icon-btn.sheet-close, #version-line' && m.errors.length === 0, got + ' ' + m.errors.slice(0, 2).join(' | '));
  var c = await linkAreas(env, [untargeted(env)]), bad = wrong(c.links.concat(c.about, c.how)), under = bad.map(function (x) { return x.name; }).sort();
  s.check('... and without "Touch targets" the two sheets\' Close buttons and the version line are under 44 px again, and only they: the links are drawn 44 px tall (control: ' + bad.map(says).join('; ') + ')',
    under.join() === '#sheet-about .icon-btn.sheet-close,#sheet-how .icon-btn.sheet-close,#version-line', 'under: ' + under.join(', '));
}

/* ---- LABEL: an iPhone's finger lands on the control's label -------------------------------- */
async function labelled(env, routes) {
  var t = await opn(env, { init: noVibrate, routes: routes }), m = {};
  try {
    await sleep(900);
    m.vibrate = await t.eval(function () { return typeof navigator.vibrate; });
    m.bars = (await all(t, '#hud-top')).concat(await all(t, '#hud-bottom'));
    // two clicks beside two pills: 1.5 px above the third, 3.5 px below the fourth (a click at the exact point: a touch
    // the browser would move onto the nearest control by itself)
    m.taps = [];
    for (var q of [[2, -1.5], [3, 3.5]]) {
      var p = await t.eval(function (q) {
        var el = document.querySelector('#durations [data-quick="' + q[0] + '"]'), r = el.getBoundingClientRect();
        return { x: r.left + r.width / 2, y: q[1] < 0 ? r.top + q[1] : r.bottom + q[1], on: el._haptic ? el._haptic.querySelector('input').checked : null, minutes: parseInt(el.textContent, 10) };
      }, q);
      await t.page.mouse.click(p.x, p.y);
      await sleep(1500);                                       // (a new glass is poured)
      var after = await t.eval(function (k) {
        var el = document.querySelector('#durations [data-quick="' + k + '"]');
        return { checked: el.getAttribute('aria-checked'), on: el._haptic ? el._haptic.querySelector('input').checked : null, ms: window.Hourglass.timer.durationMs };
      }, q[0]);
      m.taps.push({ pill: p.minutes, by: q[1], chosen: after.checked === 'true' && after.ms === p.minutes * 60000, ticked: p.on !== null && after.on !== p.on });
    }
    await tune.tap(t, '#tune-tabs [data-tab="time"]');
    await tune.rest(t);
    m.tune = await all(t, '#sheet-settings');
    m.errors = t.errors.slice();
  } finally { await t.close(); }
  return m;
}
async function labelCase(s, env) {
  var m = await labelled(env), list = m.bars.concat(m.tune), bare = list.filter(function (x) { return !x.label && !/^#(volume|amb-level|sand-level|bowl-level|sand-color)$/.test(x.name); });
  s.check('LABEL: no navigator.vibrate here, as on an iPhone, and every button, switch row and the readout wears its label (' + list.length + ' controls of the bars and Tune\'s Settings tab)',
    m.vibrate === 'undefined' && list.length >= 30 && bare.length === 0, m.vibrate + '; without a label: ' + bare.map(function (x) { return x.name; }).join(', '));
  judge(s, 'LABEL: under the labels the areas are 44 px or more as well', list, 30);
  var plain = await plainly(env), was = {};
  plain.bars.forEach(function (x) { was[x.name] = x; });
  var differ = m.bars.filter(function (x) { var y = was[x.name]; return !y || y.w !== x.w || y.h !== x.h || y.out.join() !== x.out.join(); });
  s.check('LABEL: each of the bars\' controls reaches exactly as far under its label as without one', m.bars.length === plain.bars.length && differ.length === 0,
    differ.map(function (x) { return x.name + ' ' + x.out.join('/') + ' against ' + (was[x.name] ? was[x.name].out.join('/') : 'none'); }).join('; '));
  var tapsOk = m.taps.length === 2 && m.taps.every(function (x) { return x.chosen && x.ticked; });
  s.check('LABEL: a click 1.5 px above one pill and one 3.5 px below the next (' + m.taps.map(function (x) { return x.pill; }).join(' and ') + ' minutes) choose each, and each one\'s switch flips (the phone would tick)', tapsOk && m.errors.length === 0,
    JSON.stringify(m.taps) + ' ' + m.errors.slice(0, 2).join(' | '));
  var c = await labelled(env, [untargeted(env)]);
  s.check('... and without "Touch targets" neither click chooses its pill or flips its switch (control)', c.taps.every(function (x) { return !x.chosen && !x.ticked; }) && wrong(c.bars).length > 0, JSON.stringify(c.taps));
}

/* ---- SAME: nothing that is drawn moved ------------------------------------------------------ */
/**
 * Pictures of the app at rest, each a PNG, with every control's drawn box: the bars, Tune's tabs at top and end, the
 * dial, Patterns. The glass and its sand are not in them: every launch scatters the sand's tones anew, and no rule
 * of the style sheet's "Touch targets" is about the glass. Each is taken once the picture holds still (two the same,
 * 120 ms apart). Two launches of one style sheet give the same picture to the px (the case says so first).
 */
async function pictured(env, look, size, routes, parts) {
  var t = await opn(env, { storage: { background: look }, viewport: { width: size[0], height: size[1] }, reducedMotion: true, routes: routes }), out = [];
  await t.eval(function () { var st = document.createElement('style'); st.textContent = '#stage { visibility: hidden !important; }'; document.head.appendChild(st); });
  async function take(name) {
    await sleep(250);
    var a = await t.page.screenshot(), b, held = false;
    for (var i = 0; i < 20 && !held; i++) { await sleep(120); b = await t.page.screenshot(); held = a.equals(b); a = b; }
    out.push({ name: look + ' ' + size.join(' x ') + ' ' + name, png: a, still: held, boxes: await t.eval(function () { return window.__targets.boxes(); }) });
  }
  function scrolled(sheet, end) { return t.eval(function (a) { var b = document.querySelector('#' + a.sheet + ' .sheet-body'); b.scrollTop = a.end ? b.scrollHeight : 0; }, { sheet: sheet, end: end }); }
  try {
    await sleep(1800);
    await take('bars');
    if (parts) {
      for (var tab of ['sand', 'glass', 'sound', 'time']) {
        await tune.tap(t, '#tune-tabs [data-tab="' + tab + '"]');
        await tune.rest(t);
        await scrolled('sheet-settings', false); await take('Tune ' + tab);
        await scrolled('sheet-settings', true); await take('Tune ' + tab + ', its end');
      }
      await tune.close(t);
      await sleep(900);
      await t.page.tap('#pill-custom'); await sleep(1200);
      await take('dial');
      await t.page.tap('#sheet-custom .sheet-close'); await sleep(1200);
      await t.page.tap('#pill-patterns'); await sleep(1200);
      await take('Patterns');
    }
  } finally { await t.close(); }
  return out;
}
async function sameCase(s, env) {
  var plain = untargeted(env), rows = [], n = 0, moved = [], most = { seen: 0, px: 0, greatest: 0 };
  // two launches of the same page are the same picture to the px: what differs below is the style sheet's doing
  var once = await pictured(env, 'dark', [390, 844], null, false), twice = await pictured(env, 'dark', [390, 844], null, false);
  s.check('SAME: two launches of the page as it is give the same picture to the px (the bars at 390 x 844: what the next check finds is the style sheet\'s doing)',
    once[0].still && twice[0].still && once[0].png.equals(twice[0].png), JSON.stringify(png.differ(once[0].png, twice[0].png)));
  // (the volume's own box is the one thing that differs: 44 px high in the 30 px of room it had. Of it: where
  // it begins and ends from side to side, and the height of its middle, where its line is drawn)
  function unsized(b) { var v = b.split(' '); return /^#volume /.test(b) ? [v[0], v[1], v[3], +v[2] + v[4] / 2].join(' ') : b; }
  for (var q of [['dark', [390, 844], true], ['light', [390, 844], true], ['dark', [390, 600], false], ['dark', [320, 568], false]]) {
    var now = await pictured(env, q[0], q[1], null, q[2]), was = await pictured(env, q[0], q[1], [plain], q[2]);
    now.forEach(function (p, k) {
      var w = was[k], d = w ? png.differ(p.png, w.png) : { sized: false, seen: -1, px: -1, greatest: 255 };
      var same = d.sized && d.seen <= EDGE, put = !!w && p.boxes.map(unsized).join('|') === w.boxes.map(unsized).join('|');
      n++;
      if (d.sized) { most.seen = Math.max(most.seen, d.seen); most.px = Math.max(most.px, d.px); most.greatest = Math.max(most.greatest, d.greatest); }
      if (!same || !put || !p.still) rows.push(p.name + (p.still ? '' : ': the picture did not hold still') +
        (same ? '' : ': the picture differs (' + d.seen + ' px by ' + png.SEEN + ' levels or more, in ' + JSON.stringify(d.box) + ')') + (put ? '' : ': a control stands elsewhere'));
      if (w && !put) moved = moved.concat(p.boxes.filter(function (b, i) { return unsized(b) !== unsized(w.boxes[i] || ''); }).slice(0, 3));
    });
  }
  s.check('SAME: nothing that is drawn moved: with and without the style sheet\'s "Touch targets" every control\'s drawn box stands where it did, and no picture differs by more than the fine edge of a few shapes (' +
    EDGE + ' px by ' + png.SEEN + ' levels or more at most; ' + n + ' pictures: the bars at 390 x 844 in both looks, at 390 x 600 and at 320 x 568, Tune\'s four tabs at their tops and ends, the dial sheet and the Patterns sheet in both looks)',
    n === 24 && rows.length === 0, rows.join('; ') + ' ' + moved.join('; ') + ' the most met: ' + most.seen + ' px by ' + png.SEEN + ' or more, ' + most.px + ' px at all, a greatest step of ' + most.greatest);
  var nudge = routed(env, 'styles.css', function (src) { return src.replace('.chip::before { top: -5px; bottom: -5px; }', '.chip::before { top: -5px; bottom: -5px; } .chip { height: 44px; }'); });
  var c = await pictured(env, 'dark', [390, 844], [nudge], false), d = await pictured(env, 'dark', [390, 844], [plain], false);
  var cd = png.differ(c[0].png, d[0].png);
  s.check('... and a style sheet that makes the chip itself 44 px high is found out: the picture differs by far more than an edge (' + cd.seen + ' px by ' + png.SEEN + ' levels or more), and the chip\'s box (control)',
    cd.sized && cd.seen > EDGE * 10 && c[0].boxes.join('|') !== d[0].boxes.join('|'), JSON.stringify(cd));
  // ... and a move the boxes cannot find, near the allowance: the chip's swatch drawn 1 px to the right
  var aside = routed(env, 'styles.css', function (src) { return src + '\n.chip .swatch { position: relative; left: 1px; }\n'; });
  var e = await pictured(env, 'dark', [390, 844], [aside], false), ed = png.differ(e[0].png, once[0].png);
  s.check('... and one that draws the chip\'s swatch 1 px to the right, every box where it was, is found out by the picture alone (' + ed.seen + ' px by ' + png.SEEN + ' levels or more; control)',
    ed.sized && ed.seen > EDGE && e[0].boxes.join('|') === once[0].boxes.join('|'), JSON.stringify(ed));
}

(async function main() {
  var s = new H.Suite('app-targets');
  var env = await H.start();
  var only = env.args.only ? env.args.only.split(',') : null;
  var want = function (n) { return !only || only.indexOf(n) >= 0; };
  async function run(name, fn) {
    try { await fn(); }
    catch (e) { s.check(name + ': the case ran to its end', false, e && e.stack ? e.stack.split('\n').slice(0, 3).join(' ') : String(e)); }
  }
  try {
    if (['BARS', 'TUNE', 'DIAL', 'PATTERNS', 'SHARED'].some(want)) await run('BARS, TUNE, DIAL, PATTERNS, SHARED', function () { return areas(s, env, want); });
    if (want('ENGINE')) await run('ENGINE', function () { return engineCase(s, env); });
    if (want('HOW')) await run('HOW', function () { return howCase(s, env); });
    if (want('LABEL')) await run('LABEL', function () { return labelCase(s, env); });
    if (want('SAME')) await run('SAME', function () { return sameCase(s, env); });
  } finally {
    await env.close();
  }
  s.done();
})();
