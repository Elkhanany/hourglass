#!/usr/bin/env node
/*
 * The light engine's stills (light plan B.8, A3 and A4), by hand: development only, never shipped,
 * not a suite (it needs A1's sand layers and the owner's picture, which never enter the tree).
 *
 *   node tools/light-stills.js render --sand <dir> --out <dir> [--only 1,2,15] [--optics all,step2]
 *                                     [--dpr <x>] [--set '<json>'] [--force] [--any-sand] [--port <n>]
 *   node tools/light-stills.js bar    --out <dir> [--port <n>]
 *   node tools/light-stills.js sheets --out <dir> --sheets <dir> --ref <picture> [--dpr <x>]
 *   node tools/light-stills.js check  --out <dir> [--only ...] [--optics ...] [--rebase]
 *
 * render   draws the 23 stills (STILLS: each a scene of lab/light/scenes/) through
 *          lab/light/stills.html (the engine in a Worker, read back by copyTextureToBuffer), in
 *          Chromium with SwiftShader, once at every optic ('all', the sheets') and once at step 2's
 *          subset ('step2', the baseline step 2's exit is held to, not on the sheets). Per still
 *          and level: <out>/<level>/<NN>-<scene>.png, -mask.png, -terms.png and .json (the metrics,
 *          still-scene.mjs); with --dpr d, <out>/<level>-dpr<d>/ (the step 2 baselines are drawn
 *          at DPR 1: --optics step2 --dpr 1). A still drawn already is kept unless --force. --set
 *          (fields laid over each still, as still-scene.mjs deepMerge) draws variants, for tuning.
 *          A sand layer must be byte for byte the one lab/light/sand.json names (its sha256 and
 *          size: the layers the baselines were drawn from, kept outside the tree); else the still is
 *          not drawn, unless --any-sand (a trial: check then says the layer differs). Each still's
 *          metrics name the layer's sha256 (sandInput), and so does each baseline of a still drawn
 *          from a layer (light-unit holds the 50 to sand.json): a drawing from another layer is out
 *          of its baseline, as is one whose baseline names no layer.
 * bar      today's bars, from the app in this tree (the light look, between the controls, a phone of
 *          393 x 852 at DPR 3): <out>/bar.png (the bars alone, on transparency), <out>/bar.json (the
 *          non-Zen zoom and the glass's centre, which still 22's scene must carry, and where the bars
 *          blur what lies under them).
 * sheets   the two sheets (B.8, A3): "the look" (per sand: the owner's picture's panel, sunlit,
 *          moonlit; then the other moon) and "the choices" (a pair per question, then four checks),
 *          each still labelled with its number and a few plain words, composed in a page made
 *          from data URLs (never served), written as look.png and choices.png into --sheets, with a
 *          JPEG of each at most 1600 px wide (for a phone); --dpr takes the stills drawn at that DPR
 *          (a trial of the sheets from quick stills). --sheets must lie outside this tree:
 *          the owner's picture (--ref) is read from where it is and goes nowhere else.
 * check    the stills' metrics against their baselines (lab/light/baselines/<scene>.<level>.dpr<d>.json):
 *          still-scene.mjs compareMetrics, every line printed; --rebase writes the baselines anew
 *          and prints what changed (rebase from drawings that name their layer: a baseline without
 *          it fails light-unit). Exit 1 when a still is out of its tolerances.
 *
 * Every browser run belongs under the machine's exclusive lock (SwiftShader takes every core): a
 * still at DPR 3 takes two to four minutes. License: GPL-3.0-or-later.
 */
'use strict';
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');

const crypto = require('crypto');

const ROOT = path.resolve(__dirname, '..');
const SCENES = path.join(ROOT, 'lab', 'light', 'scenes');
const SAND_MANIFEST = path.join(ROOT, 'lab', 'light', 'sand.json');
const BASELINES = path.join(ROOT, 'lab', 'light', 'baselines');
const LEVELS = ['all', 'step2'];

/** The stills (B.8, A3): number, scene, a few plain words; turn: shown turned by a half turn (as the user sees it); bars: today's bars laid over it. */
const STILLS = [
  { n: 1, scene: 'sahara-sunlit', label: 'Sahara Quartz, sunlit' },
  { n: 2, scene: 'sahara-moonlit', label: 'Sahara Quartz, moonlit' },
  { n: 3, scene: 'moonstone-sunlit', label: 'Moonstone, sunlit' },
  { n: 4, scene: 'moonstone-moonlit', label: 'Moonstone, moonlit' },
  { n: 5, scene: 'rosequartz-sunlit', label: 'Rose Quartz, sunlit' },
  { n: 6, scene: 'rosequartz-moonlit', label: 'Rose Quartz, moonlit' },
  { n: 7, scene: 'sahara-moonlit-cool', label: 'Sahara Quartz, a blue moon' },
  { n: 8, scene: 'lean30-room-still', label: 'Leaned 30°: the room leans with the phone' },
  { n: 9, scene: 'lean30-level-room', label: 'Leaned 30°: the room stays level' },
  { n: 10, scene: 'flip90-pull-back', label: 'Mid-Flip: the view pulls back' },
  { n: 11, scene: 'flip90-shrink', label: 'Mid-Flip: the glass shrinks' },
  { n: 12, scene: 'upside-down-today', label: 'Upside down: the room turns too', turn: true },
  { n: 13, scene: 'upside-down-righted', label: 'Upside down: the room rights itself', turn: true },
  { n: 14, scene: 'rosequartz-own-room', label: 'Rose Quartz in a room of its own' },
  { n: 15, scene: 'sun-dawn', label: 'The sun low, morning end' },
  { n: 16, scene: 'sun-dusk', label: 'The sun low, evening end' },
  { n: 17, scene: 'sahara-soft', label: 'Soft: a veiled sun' },
  { n: 18, scene: 'no-frame-hover', label: 'No frame: hovering' },
  { n: 19, scene: 'no-frame-ring', label: 'No frame: on a ring' },
  { n: 20, scene: 'brass-sun', label: 'Brass in the sun' },
  { n: 21, scene: 'caps-only', label: 'The caps only, as in your picture' },
  { n: 22, scene: 'between-controls', label: 'Between the controls', bars: true },
  { n: 23, scene: 'pc-window', label: 'A PC window, 1280 × 800' }
];
const byN = Object.fromEntries(STILLS.map(s => [s.n, s]));

/** The sheets: rows of cells (a still's number, or { ref: the owner's panel }), each row under a heading; rec: the recommended one (C). */
const SHEETS = {
  look: {
    title: 'The look',
    sub: 'Three sands, sunlit and moonlit, beside your picture: phone size, Zen, the finished glass.',
    cols: 3,
    rows: [
      { head: 'Sahara Quartz', cells: [{ ref: 1 }, 1, 2] },
      { head: 'Moonstone', cells: [{ ref: 2 }, 3, 4] },
      { head: 'Rose Quartz with layers', cells: [{ ref: 3 }, 5, 6] },
      { head: 'The moon\'s colour (C8): 2 is the neutral moon, 7 a clearly blue one', cells: [{ note: [
        'Every picture here is the light engine\'s own,',
        'drawn in software (one sample a pixel).',
        '',
        'The sand is Real sand\'s own picture from the app,',
        'lit by today\'s light; from step 2 it takes the',
        'room\'s sun or moon.',
        '',
        'Under the moon the walnut caps stay dark: one',
        'moon lights the whole room alike. Your picture\'s',
        'dark panel lights the hourglass as a studio does.',
        '',
        'The bright panes in the glass are the window',
        '(off to the left, in front), seen in the glass.'] }, null, 7] }
    ]
  },
  choices: {
    title: 'The choices',
    sub: 'One pair for each question; the recommended one is marked.',
    cols: 2,
    rows: [
      { head: 'C1a  Leaning the phone 30°', cells: [8, 9], rec: 8 },
      { head: 'C1b  Turning the glass (mid-Flip)', cells: [10, 11], rec: 10 },
      { head: 'C1c  Upside down, as you see it', cells: [12, 13], rec: 12 },
      { head: 'C2  One room, or a room for each sand', cells: [5, 14], rec: 5 },
      { head: 'C3  Daytime: the two ends of the sun\'s path', cells: [15, 16] },
      { head: 'C6  Soft light', cells: [1, 17], rec: 17 },
      { head: 'C7  Without the frame', cells: [18, 19], rec: 18 },
      { head: 'C8  The moon\'s colour', cells: [2, 7], rec: 2 },
      { head: 'Checks: brass in the sun; the caps only', cells: [20, 21] },
      { head: 'Checks: between today\'s controls', cells: [22, { note: [
        'The bars are a screenshot of today\'s app',
        '(Chromium: no safe areas, another font);',
        'the glass\'s size and place between them',
        'are the app\'s own.'] }] },
      { head: 'Checks: a PC window', cells: [23], wide: true }
    ]
  }
};

function args(argv) {
  const o = { cmd: argv[0], port: 9861, optics: LEVELS.slice(), only: null, force: false, rebase: false, anySand: false };
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i], v = () => argv[++i];
    if (a === '--sand') o.sand = path.resolve(v());
    else if (a === '--out') o.out = path.resolve(v());
    else if (a === '--sheets') o.sheets = path.resolve(v());
    else if (a === '--ref') o.ref = path.resolve(v());
    else if (a === '--port') o.port = +v();
    else if (a === '--only') o.only = v().split(',').map(Number);
    else if (a === '--optics') o.optics = v().split(',');
    else if (a === '--dpr') o.dpr = +v();
    else if (a === '--set') o.set = JSON.parse(v());
    else if (a === '--force') o.force = true;
    else if (a === '--rebase') o.rebase = true;
    else if (a === '--any-sand') o.anySand = true;
    else throw new Error(`light-stills: what is ${a}?`);
  }
  for (const l of o.optics) if (!LEVELS.includes(l)) throw new Error(`light-stills: --optics ${l} (all, step2)`);
  if (o.only) for (const n of o.only) if (!byN[n]) throw new Error(`light-stills: no still ${n} (1-${STILLS.length})`);
  return o;
}
const inTree = p => { const r = path.relative(ROOT, path.resolve(p)); return !r.startsWith('..') && !path.isAbsolute(r); };
/** Why a folder may not take the sheets (inside this tree: they carry the owner's picture), or null. */
function sheetsDirProblem(dir) { return inTree(dir) ? `${dir} is inside the tree; the sheets carry the owner's picture and stay outside it` : null; }
/** Where a still's files go under --out: <level>[-dpr<d>]/<NN>-<scene><ext> (-dpr<d> when --dpr drew it at another DPR than its scene's). */
const fileOf = (s, level, ext, dpr) => `${level}${dpr ? '-dpr' + dpr : ''}/${String(s.n).padStart(2, '0')}-${s.scene}${ext}`;
/** A baseline's file: lab/light/baselines/<scene>.<level>.dpr<d>.json (d: the DPR it was drawn at). */
const baselineFile = (scene, level, dpr) => path.join(BASELINES, `${scene}.${level}.dpr${dpr}.json`);
const SS = () => import(pathToFileURL(path.join(ROOT, 'lab', 'light', 'still-scene.mjs')).href);

/** A sand layer's bytes, as a still's metrics name them: { name, sha256, bytes }. */
const sandInputOf = (name, bytes) => ({ name, sha256: crypto.createHash('sha256').update(bytes).digest('hex'), bytes: bytes.length });
/** Why a sand layer's bytes are not the ones sand.json names (manifest: its contents), or null when they are. */
function sandProblem(name, bytes, manifest) {
  const want = manifest && manifest.layers && manifest.layers[name];
  if (!want) return `lab/light/sand.json names no sand layer "${name}"`;
  const got = sandInputOf(name, bytes);
  if (got.bytes === want.bytes && got.sha256 === want.sha256) return null;
  return `the sand layer "${name}" is not the one the baselines were drawn from: sha256 ${got.sha256.slice(0, 16)}..., ${got.bytes} bytes, ` +
    `where lab/light/sand.json has ${want.sha256.slice(0, 16)}..., ${want.bytes} bytes (a layer made again is not byte for byte the same: ` +
    'draw the baselines again, docs/design/light.md; --any-sand draws it all the same, for a trial)';
}
const readManifest = () => JSON.parse(fs.readFileSync(SAND_MANIFEST, 'utf8'));

/** A still's JSON as its scene has it, with --dpr and --set laid over, at a level of optics. */
async function stillFor(s, level, o) {
  const { deepMerge } = await SS();
  let st = JSON.parse(fs.readFileSync(path.join(SCENES, s.scene + '.json'), 'utf8'));
  if (o.dpr) st = deepMerge(st, { size: { dpr: o.dpr } });
  if (o.set) st = deepMerge(st, o.set);
  st = deepMerge(st, { quality: { optics: level } });
  st.name = `${s.scene}.${level}`;
  return st;
}

async function launch(o, gpu) {
  const playwright = require('playwright');
  return playwright.chromium.launch({ args: gpu ? ['--enable-unsafe-webgpu', '--use-webgpu-adapter=swiftshader', '--disable-webgl'] : ['--disable-webgl'] });
}

/* ---- render ------------------------------------------------------------------------------------ */
async function render(o) {
  if (!o.out) throw new Error('light-stills render: --out <dir> (where the stills go)');
  const list = (o.only || STILLS.map(s => s.n)).map(n => byN[n]);
  const jobs = [];
  let failed = 0;
  for (const level of o.optics) for (const s of list) {
    const f = path.join(o.out, fileOf(s, level, '.json', o.dpr));
    if (!o.force && fs.existsSync(f)) { console.log(`kept   ${fileOf(s, level, '.png', o.dpr)} (drawn already)`); continue; }
    // (a sand layer that is not sand.json's is refused here, before a browser is started)
    const st = await stillFor(s, level, o);
    if (st.sand && st.sand.name && o.sand && !o.anySand) {
      const why = sandProblem(st.sand.name, fs.readFileSync(path.join(o.sand, st.sand.name + '.png')), readManifest());
      if (why) { failed++; console.log(`REFUSED ${s.n} ${s.scene} (${level}): ${why}`); continue; }
    }
    jobs.push({ s, level });
  }
  if (!jobs.length) return failed ? 1 : 0;
  const server = require('./test/lib/static-server.js').start(o.port, ROOT);
  let browser;
  try {
    browser = await launch(o, true);
    const page = await browser.newPage();
    page.on('pageerror', e => console.log('[pageerror]', e.message));
    page.on('crash', () => console.log('[page] crashed'));
    await page.goto(`http://127.0.0.1:${o.port}/lab/light/stills.html`);
    await page.waitForFunction(() => window.lightStills && window.lightStills.ready, null, { timeout: 30000 });
    for (const { s, level } of jobs) {
      const st = await stillFor(s, level, o);
      let sand = null, sandInput = null;
      if (st.sand && st.sand.name) {
        if (!o.sand) throw new Error(`light-stills: still ${s.n} names the sand layer "${st.sand.name}": --sand <dir of A1's snapshots>`);
        const bytes = fs.readFileSync(path.join(o.sand, st.sand.name + '.png')), why = sandProblem(st.sand.name, bytes, readManifest());
        if (why && !o.anySand) { failed++; console.log(`REFUSED ${s.n} ${s.scene} (${level}): ${why}`); continue; }
        if (why) console.log(`(--any-sand) ${why}`);
        sand = bytes.toString('base64');
        sandInput = sandInputOf(st.sand.name, bytes);
      }
      const t0 = Date.now();
      const r = await page.evaluate(async ([still, b64]) => {
        const bytes = b64 ? Uint8Array.from(atob(b64), c => c.charCodeAt(0)) : null;
        const enc = u8 => { let x = ''; for (let i = 0; i < u8.length; i += 32768) x += String.fromCharCode.apply(null, u8.subarray(i, i + 32768)); return btoa(x); };
        try {
          const out = await window.lightStills.render(still, bytes);
          return { ok: true, png: enc(new Uint8Array(out.png)), mask: out.mask && enc(new Uint8Array(out.mask)), terms: out.terms && enc(new Uint8Array(out.terms)), metrics: out.metrics };
        } catch (e) { return { ok: false, error: String(e.message || e) }; }
      }, [st, sand]);
      if (!r.ok) { failed++; console.log(`FAILED ${s.n} ${s.scene} (${level}): ${r.error}`); continue; }
      const base = path.join(o.out, fileOf(s, level, '', o.dpr));
      fs.mkdirSync(path.dirname(base), { recursive: true });
      fs.writeFileSync(base + '.png', Buffer.from(r.png, 'base64'));
      if (r.mask) fs.writeFileSync(base + '-mask.png', Buffer.from(r.mask, 'base64'));
      if (r.terms) fs.writeFileSync(base + '-terms.png', Buffer.from(r.terms, 'base64'));
      const m = r.metrics;
      m.n = s.n; m.wallMs = Date.now() - t0; m.sandInput = sandInput;
      fs.writeFileSync(base + '.json', JSON.stringify(m, null, 1) + '\n');
      const reg = k => (m.regions[k] ? `${k} ${m.regions[k].luma}` : null);
      console.log(`drawn  ${fileOf(s, level, '.png', o.dpr)}  ${(m.wallMs / 1000).toFixed(1)} s (due ${(m.ms.due / 1000).toFixed(1)}, composite ${(m.ms.composite / 1000).toFixed(1)}, mask ${((m.ms.mask || 0) / 1000).toFixed(1)}, terms ${((m.ms.terms || 0) / 1000).toFixed(1)})  edge wrong ${m.edge.wrong}, NaN ${m.nan}, ` +
        `${['glass', 'room', 'part'].map(reg).filter(Boolean).join(', ')}, silhouette ${m.silhouette ? m.silhouette.worst + ' px' : '-'}, errors ${m.errors.length}`);
    }
  } finally { if (browser) await browser.close(); server.close(); }
  return failed ? 1 : 0;
}

/* ---- bar --------------------------------------------------------------------------------------- */
async function bar(o) {
  if (!o.out) throw new Error('light-stills bar: --out <dir>');
  const H = require('./test/stubs/harness.js');
  const env = await H.start({ port: o.port });
  try {
    const t = await env.open({ viewport: { width: 393, height: 852 }, storage: { 'hourglass.settings.v1': { background: 'light' } } });
    await t.page.waitForTimeout(2500);
    const info = await t.page.evaluate(() => {
      const app = document.getElementById('app'), zoom = document.getElementById('zoom'), a = document.getElementById('assembly').getBoundingClientRect();
      const m = new DOMMatrix(getComputedStyle(zoom).transform === 'none' ? undefined : getComputedStyle(zoom).transform);
      const blur = [];
      for (const el of document.querySelectorAll('#hud-top *, #hud-bottom *, #hud-top, #hud-bottom')) {
        const cs = getComputedStyle(el), f = cs.backdropFilter || cs.webkitBackdropFilter;
        const r = el.getBoundingClientRect();
        if (!f || f === 'none' || r.width < 1 || r.height < 1 || cs.visibility === 'hidden' || cs.display === 'none') continue;
        blur.push({ x: r.left, y: r.top, w: r.width, h: r.height, radius: parseFloat(cs.borderTopLeftRadius) || 0, filter: f });
      }
      return { zen: app.classList.contains('zen'), look: document.documentElement.getAttribute('data-look'), zk: m.a, home: { cx: a.left + a.width / 2, cy: a.top + a.height / 2 },
        box: { w: a.width, h: a.height }, view: { w: innerWidth, h: innerHeight, dpr: devicePixelRatio }, blur };
    });
    if (info.zen || info.look !== 'light') throw new Error(`light-stills bar: the app is ${info.zen ? 'in Zen' : 'not in the light look'}`);
    await t.page.addStyleTag({ content: '#ambient, #stage, #scrim, #toast, #veil, #safe { visibility: hidden !important; } html, body, #app { background: transparent !important; }' });
    await t.page.waitForTimeout(300);
    const png = await t.page.screenshot({ omitBackground: true, type: 'png' });
    fs.mkdirSync(o.out, { recursive: true });
    fs.writeFileSync(path.join(o.out, 'bar.png'), png);
    fs.writeFileSync(path.join(o.out, 'bar.json'), JSON.stringify(info, null, 1) + '\n');
    const sc = JSON.parse(fs.readFileSync(path.join(SCENES, byN[22].scene + '.json'), 'utf8')).pose;
    const off = Math.max(Math.abs(sc.zkNow - info.zk) * 1000, Math.abs(sc.home.cx - info.home.cx), Math.abs(sc.home.cy - info.home.cy));
    console.log(`bar: the app's zoom between the controls ${info.zk.toFixed(4)}, the glass's centre (${info.home.cx.toFixed(1)}, ${info.home.cy.toFixed(1)}) CSS px; ${info.blur.length} blurred bar(s)`);
    console.log(off < 0.6 ? `still 22's scene carries them (pose.zkNow ${sc.zkNow}, home ${sc.home.cx}, ${sc.home.cy})` :
      `STILL 22's SCENE DIFFERS: pose.zkNow ${sc.zkNow}, home (${sc.home.cx}, ${sc.home.cy}); set them to the app's`);
    return off < 0.6 ? 0 : 1;
  } finally { await env.close(); }
}

/* ---- sheets ------------------------------------------------------------------------------------ */
const dataUrl = (file, type) => `data:${type};base64,${fs.readFileSync(file).toString('base64')}`;

/** In the page: compose one sheet on a canvas from the images given (window.__im), return PNG and JPEG as data URLs. */
function composeInPage(plan) {
  const im = window.__im;
  const { W, H, cells, texts, overlays, jpegW } = plan;
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const g = cv.getContext('2d');
  g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high';
  g.fillStyle = plan.bg; g.fillRect(0, 0, W, H);
  for (const c of cells) {
    const img = im[c.img];
    g.save();
    if (c.turn) { g.translate(c.x + c.w / 2, c.y + c.h / 2); g.rotate(Math.PI); g.translate(-(c.x + c.w / 2), -(c.y + c.h / 2)); }
    g.drawImage(img, c.sx, c.sy, c.sw, c.sh, c.x, c.y, c.w, c.h);
    g.restore();
    if (c.frame) { g.strokeStyle = plan.line; g.lineWidth = 1; g.strokeRect(c.x - 0.5, c.y - 0.5, c.w + 1, c.h + 1); }
  }
  for (const ov of overlays) {
    // today's bars: what lies under them blurred as the app's backdrop-filter does, then the bars' own picture over it
    const src = im[ov.under], k = ov.k;
    for (const b of ov.blur) {
      g.save();
      g.beginPath();
      if (g.roundRect) g.roundRect(ov.x + b.x * k, ov.y + b.y * k, b.w * k, b.h * k, b.radius * k); else g.rect(ov.x + b.x * k, ov.y + b.y * k, b.w * k, b.h * k);
      g.clip();
      g.filter = b.filter.replace(/(\d+(?:\.\d+)?)px/g, (_, v) => `${(+v * k).toFixed(2)}px`);
      g.drawImage(src, 0, 0, src.width, src.height, ov.x, ov.y, ov.w, ov.h);
      g.restore();
    }
    g.drawImage(im[ov.img], 0, 0, im[ov.img].width, im[ov.img].height, ov.x, ov.y, ov.w, ov.h);
  }
  for (const t of texts) {
    g.font = t.font; g.fillStyle = t.color; g.textBaseline = 'alphabetic';
    if (t.max) g.fillText(t.text, t.x, t.y, t.max); else g.fillText(t.text, t.x, t.y);     // (a maxWidth of undefined draws nothing)
  }
  const out = { png: cv.toDataURL('image/png') };
  const s = Math.min(1, jpegW / W), jc = document.createElement('canvas');
  jc.width = Math.round(W * s); jc.height = Math.round(H * s);
  const jg = jc.getContext('2d');
  jg.imageSmoothingEnabled = true; jg.imageSmoothingQuality = 'high';
  jg.drawImage(cv, 0, 0, jc.width, jc.height);
  out.jpeg = jc.toDataURL('image/jpeg', 0.9);
  out.size = [W, H, jc.width, jc.height];
  return out;
}

/** The plan of one sheet: where each still and text goes (CSS px of the stills times k). */
function planSheet(name, o, bars) {
  const sh = SHEETS[name], k = 1.5, cw = Math.round(393 * k), ch = Math.round(852 * k), gap = 24, pad = 36;
  const W = pad * 2 + sh.cols * cw + (sh.cols - 1) * gap;
  const cells = [], texts = [], overlays = [], images = {};
  const head = 30, lab = 34, font = n => `${n}px system-ui, -apple-system, "DejaVu Sans", sans-serif`;
  let y = pad + 44;
  texts.push({ text: sh.title, x: pad, y, font: `600 ${font(40)}`, color: '#ece6dc' });
  y += 34;
  texts.push({ text: sh.sub, x: pad, y, font: font(24), color: '#a9a296', max: W - 2 * pad });
  y += 30;
  for (const row of sh.rows) {
    y += gap + head;
    texts.push({ text: row.head, x: pad, y, font: `600 ${font(26)}`, color: '#d9d2c5', max: W - 2 * pad });
    y += 12;
    let rowH = ch;
    if (row.wide) {
      const s = byN[row.cells[0]], f = path.join(o.out, fileOf(s, 'all', '.png', o.dpr));
      const ww = W - 2 * pad, hh = Math.round(ww * 800 / 1280);
      images['s' + s.n] = f;
      cells.push({ img: 's' + s.n, x: pad, y: y + lab, w: ww, h: hh, frame: true });
      texts.push({ text: `${s.n}  ${s.label}`, x: pad, y: y + 26, font: font(24), color: '#ece6dc' });
      rowH = hh;
    } else {
      row.cells.forEach((c, i) => {
        const x = pad + i * (cw + gap);
        if (c === null) return;
        if (typeof c === 'object' && c.note) {
          c.note.forEach((line, j) => texts.push({ text: line, x, y: y + lab + 40 + j * 34, font: font(24), color: '#a9a296', max: cw }));
          return;
        }
        if (typeof c === 'object' && c.ref) {
          images.ref = o.ref;
          texts.push({ text: 'Your picture', x, y: y + 26, font: font(24), color: '#a9a296' });
          cells.push({ img: 'ref', ref: c.ref, x, y: y + lab, w: cw, h: ch, frame: true });
          return;
        }
        const s = byN[c], f = path.join(o.out, fileOf(s, 'all', '.png', o.dpr));
        images['s' + s.n] = f;
        const mark = row.rec === c ? '  (recommended)' : '';
        texts.push({ text: `${s.n}  ${s.label}${mark}`, x, y: y + 26, font: font(24), color: row.rec === c ? '#f1d9a6' : '#ece6dc', max: cw });
        cells.push({ img: 's' + s.n, x, y: y + lab, w: cw, h: ch, turn: !!s.turn, frame: true });
        if (s.bars && bars) {
          images.bar = path.join(o.out, 'bar.png');
          overlays.push({ under: 's' + s.n, img: 'bar', x, y: y + lab, w: cw, h: ch, k, blur: bars.blur });
        }
      });
      if (row.head.startsWith('C1c')) texts.push({ text: 'Both turned by a half turn here, as the phone held upside down shows them to you.', x: pad, y: y + lab + ch + 28, font: font(20), color: '#a9a296', max: W - 2 * pad });
    }
    y += lab + rowH + (row.head.startsWith('C1c') ? 36 : 0);
  }
  return { W, H: y + pad, cells, texts, overlays, images, bg: '#141416', line: '#2c2c30', jpegW: 1600 };
}

async function sheets(o) {
  if (!o.out || !o.sheets || !o.ref) throw new Error('light-stills sheets: --out <the stills> --sheets <dir> --ref <the owner\'s picture>');
  if (sheetsDirProblem(o.sheets)) throw new Error(`light-stills sheets: --sheets ${sheetsDirProblem(o.sheets)}`);
  if (inTree(o.ref)) throw new Error(`light-stills sheets: --ref ${o.ref} is inside the tree; the owner's picture never enters it`);
  const barsFile = path.join(o.out, 'bar.json'), bars = fs.existsSync(barsFile) ? JSON.parse(fs.readFileSync(barsFile, 'utf8')) : null;
  if (!bars) console.log('(no bar.json in --out: still 22 goes on the sheet without the bars; run "bar" first)');
  const browser = await launch(o, false);
  try {
    for (const name of ['look', 'choices']) {
      const plan = planSheet(name, o, bars);
      const page = await browser.newPage();
      await page.setContent('<!doctype html><meta charset="utf-8"><title>sheet</title><body style="margin:0;background:#141416"></body>');
      for (const [key, file] of Object.entries(plan.images)) {
        if (!fs.existsSync(file)) throw new Error(`light-stills sheets: ${file} is missing (render first)`);
        const type = /\.webp$/i.test(file) ? 'image/webp' : /\.jpe?g$/i.test(file) ? 'image/jpeg' : 'image/png';
        await page.evaluate(async ([k, url]) => { const img = new Image(); img.src = url; await img.decode(); (window.__im = window.__im || {})[k] = img; }, [key, dataUrl(file, type)]);
      }
      // the owner's panels: a third of the picture each, cut to the stills' shape about its middle
      const refSize = plan.images.ref ? await page.evaluate(() => [window.__im.ref.naturalWidth, window.__im.ref.naturalHeight]) : null;
      for (const c of plan.cells) {
        if (c.img === 'ref') {
          const pw = refSize[0] / 3, ph = refSize[1], sw = Math.min(pw, ph * c.w / c.h), sh = sw * c.h / c.w;
          Object.assign(c, { sx: (c.ref - 1) * pw + (pw - sw) / 2, sy: (ph - sh) / 2, sw, sh });
        } else {
          const [iw, ih] = await page.evaluate(k => [window.__im[k].naturalWidth, window.__im[k].naturalHeight], c.img);
          Object.assign(c, { sx: 0, sy: 0, sw: iw, sh: ih });
        }
      }
      const r = await page.evaluate(composeInPage, plan);
      fs.mkdirSync(o.sheets, { recursive: true });
      fs.writeFileSync(path.join(o.sheets, name + '.png'), Buffer.from(r.png.split(',')[1], 'base64'));
      fs.writeFileSync(path.join(o.sheets, name + '.jpg'), Buffer.from(r.jpeg.split(',')[1], 'base64'));
      console.log(`${name}: ${path.join(o.sheets, name + '.png')} ${r.size[0]} x ${r.size[1]}; ${name}.jpg ${r.size[2]} x ${r.size[3]}`);
      await page.close();
    }
  } finally { await browser.close(); }
  return 0;
}

/* ---- check ------------------------------------------------------------------------------------- */
/** What a baseline keeps of a still's metrics. */
function baselineOf(m) {
  return { still: m.still, n: m.n, build: m.build, stills: m.stills, optics: m.optics, opticsNames: m.opticsNames, size: m.size,
    edge: m.edge, nan: m.nan, regions: m.regions, shadow: m.shadow || null, causticAtlas: m.causticAtlas || null,
    silhouette: m.silhouette || null, caustics: m.caustics ? { counters: m.caustics.counters } : null,
    gradient: m.gradient || null, sandInput: m.sandInput || null };
}
async function check(o) {
  if (!o.out) throw new Error('light-stills check: --out <the stills>');
  const { compareMetrics } = await SS();
  const list = (o.only || STILLS.map(s => s.n)).map(n => byN[n]);
  let bad = 0, n = 0;
  for (const level of o.optics) for (const s of list) {
    const f = path.join(o.out, fileOf(s, level, '.json', o.dpr));
    if (!fs.existsSync(f)) { console.log(`MISSING ${fileOf(s, level, '.json', o.dpr)} (render first)`); bad++; continue; }
    const now = JSON.parse(fs.readFileSync(f, 'utf8')), bf = baselineFile(s.scene, level, now.size.dpr);
    const base = fs.existsSync(bf) ? JSON.parse(fs.readFileSync(bf, 'utf8')) : null;
    n++;
    if (!base && !o.rebase) { console.log(`NO BASELINE ${path.relative(ROOT, bf)} (--rebase writes it)`); bad++; continue; }
    const c = base ? compareMetrics(base, now) : { ok: false, lines: [{ what: 'no baseline yet', ok: false }] };
    console.log(`${c.ok ? 'ok    ' : (o.rebase ? 'change' : 'FAIL  ')} ${s.n} ${s.scene} (${level})`);
    for (const l of c.lines) if (!l.ok || process.env.VERBOSE) console.log(`         ${l.ok ? 'ok' : 'off'}  ${l.what}  base ${JSON.stringify(l.base)} now ${JSON.stringify(l.now)}`);
    if (o.rebase) { fs.mkdirSync(BASELINES, { recursive: true }); fs.writeFileSync(bf, JSON.stringify(baselineOf(now), null, 1) + '\n'); }
    else if (!c.ok) bad++;
  }
  console.log(o.rebase ? `${n} baselines written in ${path.relative(ROOT, BASELINES)}/` : `${n - bad} of ${n} stills within their tolerances`);
  return bad ? 1 : 0;
}

if (require.main === module) {
  const o = args(process.argv.slice(2));
  const run = { render, bar, sheets, check }[o.cmd];
  if (!run) { console.error('usage: node tools/light-stills.js render|bar|sheets|check ... (see the header)'); process.exit(2); }
  run(o).then(code => process.exit(code || 0), e => { console.error(e && e.stack || e); process.exit(1); });
}

module.exports = { STILLS, SHEETS, LEVELS, SAND_MANIFEST, fileOf, baselineFile, baselineOf, planSheet, sheetsDirProblem, sandProblem, sandInputOf };
