#!/usr/bin/env node
/*
 * The bowl as sound files, for the store app's notifications (#70). A notification can only play
 * a file that is in the app, and the app has none: every sound of it is synthesised as it plays.
 * So the bowl is rendered once, here, from the app's own engine (sound/audio.js), and the files are
 * kept in the repository. A tool run by hand (development only, not shipped, not a suite):
 *
 *   node tools/render-bowl.js            renders both files and writes them
 *   node tools/render-bowl.js --check    renders them and compares them with the ones there
 *   ... [--out <folder>] [--port <n>]
 *
 *   bowl.wav       the end of a glass: chime()
 *   bowl-soft.wav  the end of a phase of a sequence: chime(delay, true)
 *
 * Run it again after a change to the bowl (_bell, chime), to the small room (makeRoomIR) or to the
 * output chain (_build) in sound/audio.js, listen to the files beside the app's own bowl, and put
 * the two hashes it prints into tools/test/check-ios.test.js (SOUND_HASH), which holds the files
 * to them.
 *
 * What is rendered: HourglassAudio as the app comes, in headless Chromium on an OfflineAudioContext
 * (as tools/audio-identity.js does): the character asmr, Headphones off, no ambience, an uncracked
 * glass, the bowl at its own level. The glass is silent but for the bowl.
 *
 * The file:
 *  - 48 kHz, stereo, 16-bit linear PCM. 48 kHz is the rate the engine is rendered at and the one an
 *    iPhone plays at, so nothing converts it. Stereo, because the engine's bowl is: each partial is
 *    two tones a little apart, one to the left and one to the right, and in one channel they would
 *    beat against each other harder than they do in the app.
 *  - It begins at the strike, and it lasts as long as the bowl does: the partials stop 8.5 s after
 *    the strike (6.8 s for the soft one), and the room rings 0.35 s more.
 *  - The last second is faded to zero. The bowl is more than 45 dB down by then: only its very
 *    end is touched.
 *  - One gain for both files: it brings the peak of bowl.wav to 1 dB under full scale. So the soft bowl
 *    is quieter than the other by as much as it is in the app. The tool prints both peaks and the
 *    difference. How loud a notification is as a whole, is the phone's to say.
 *
 * Two runs give the same bytes. Four things see to that:
 *  - the random numbers (the room's tail) come from a seed;
 *  - the clock the engine cuts its work by is a counter;
 *  - its timers do not run: one takes the bowl out of the graph by the wall clock, which on a slow
 *    machine would come before the render is done;
 *  - Chromium adds up what goes into a node in no fixed order, so the last bit of a sum of three or
 *    more differs from run to run. The bowl's ten tones meet in one node, so here they are added two
 *    at a time, always the same two.
 * The tool renders each file twice and stops if the two differ. Another version of Chromium, or
 * another kind of processor, may give other last bits: then --check says how far apart they are.
 *
 * The page is served from memory through Playwright's routing: nothing listens on the port
 * (default $PORT, else 8803). Exits 0 when the files are
 * written, or, with --check, are the same.
 */
'use strict';
var fs = require('fs'), path = require('path'), crypto = require('crypto');
var paths = require('./test/lib/paths.js');

var OUT = path.join(paths.ROOT, 'ios', 'App', 'Sounds'), PORT = +process.env.PORT || 8803, CHECK = false;
var argv = process.argv.slice(2);
for (var ai = 0; ai < argv.length; ai++) {
  if (argv[ai] === '--check') CHECK = true;
  else if (argv[ai] === '--out' && argv[ai + 1]) OUT = path.resolve(argv[++ai]);
  else if (argv[ai] === '--port' && +argv[ai + 1]) PORT = +argv[++ai];
  else { console.error('render-bowl: what is "' + argv[ai] + '"? (--check, --out <folder>, --port <n>)'); process.exit(2); }
}

var SR = 48000, SEED = 1;
var ROOM = 0.4;                          // s after the partials stop: the room's 0.35 s and a little
var FADE = 1;                            // s, the last ones
var PEAK = Math.pow(10, -1 / 20);        // 1 dB under full scale: the peak of the first file, which sets the gain of both
var FILES = [
  { name: 'bowl.wav', soft: false },
  { name: 'bowl-soft.wav', soft: true }
];

/** In the page: one bowl, from its strike to `room` s after its partials stop: { l, r } as base64 of 32-bit samples, and what came before it. */
function pageCode() {
  function seeded(a) {                   // mulberry32
    return function () {
      a |= 0; a = a + 0x6D2B79F5 | 0;
      var t = Math.imul(a ^ a >>> 15, 1 | a);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  /** Run fn with every sum into one node made of sums of two: a node's second input and those after it come through a gain of 1 each. */
  function inPairs(ctx, fn) {
    var connect = AudioNode.prototype.connect, last = new Map();
    AudioNode.prototype.connect = function (to) {
      if (arguments.length !== 1 || !(to instanceof GainNode)) return connect.apply(this, arguments);
      var at = last.get(to) || to, more = ctx.createGain();
      connect.call(this, at);
      connect.call(more, at);
      last.set(to, more);
      return to;
    };
    try { fn(); } finally { AudioNode.prototype.connect = connect; }
  }
  function base64(f32) {
    var b = new Uint8Array(f32.buffer, f32.byteOffset, f32.byteLength), s = '', i;
    for (i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768));
    return btoa(s);
  }
  window.__bowl = function (soft, SR, seed, room) {
    var real = { random: Math.random, timeout: window.setTimeout }, clock = 0;
    function restore() { Math.random = real.random; window.setTimeout = real.timeout; delete performance.now; }
    Math.random = seeded(seed);
    performance.now = function () { return (clock += 0.05); };
    window.setTimeout = function () { return 0; };
    var LEAD = 1;                        // s before the strike: the master's fade in is long over by then
    var off = new OfflineAudioContext(2, SR * 12, SR);
    // the engine plays only while its context runs; an offline one reads 'suspended' until it is rendered
    Object.defineProperty(off, 'state', { get: function () { return 'running'; } });
    var a = new window.HourglassAudio(), as = [a.character, a.ambience, a.cracked, a.bowlLevel, a._spatialWant].join();
    if (as !== 'asmr,none,intact,1,false') throw new Error('the engine does not come as this tool says: ' + as);
    a.ctx = off;
    a._finishPrep();                     // its material, as prepare() would have made it by now
    a._build();
    inPairs(off, function () { a.chime(LEAD, soft); });
    if (a._bowls.length !== 1) throw new Error('chime() rang no bowl');
    var from = Math.round((LEAD + 0.03) * SR);                         // (chime() strikes 0.03 s after its delay)
    var to = Math.round((a._bowls[0].end + room) * SR);
    if (to > off.length) throw new Error('the bowl rings longer than is rendered');
    return off.startRendering().then(function (buf) {
      restore();
      var l = buf.getChannelData(0), r = buf.getChannelData(1), before = 0;
      for (var i = 0; i < from; i++) before = Math.max(before, Math.abs(l[i]), Math.abs(r[i]));
      return { l: base64(l.slice(from, to)), r: base64(r.slice(from, to)), before: before };
    }, function (e) { restore(); throw e; });
  };
}

function floats(b64) {
  var b = Buffer.from(b64, 'base64'), out = new Float32Array(b.length / 4);
  for (var i = 0; i < out.length; i++) out[i] = b.readFloatLE(i * 4);
  return out;
}
/** The two channels as a file: the last FADE s faded out, times `gain` (0: the one that brings the peak to PEAK), 16-bit PCM behind the plain 44-byte header. */
function wav(l, r, gain) {
  var n = l.length, fade = Math.round(FADE * SR), peak = 0, i, x, data = n * 4, b = Buffer.alloc(44 + data);
  function faded(v, k) { x = (n - 1 - k) / fade; return x < 1 ? v * x * x * (3 - 2 * x) : v; }
  for (i = 0; i < n; i++) peak = Math.max(peak, Math.abs(faded(l[i], i)), Math.abs(faded(r[i], i)));
  if (!(peak > 0)) throw new Error('the render is silent');
  if (!gain) gain = PEAK * 32767 / peak;
  b.write('RIFF', 0, 'latin1'); b.writeUInt32LE(36 + data, 4); b.write('WAVEfmt ', 8, 'latin1');
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(2, 22);              // PCM, 2 channels
  b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 4, 28); b.writeUInt16LE(4, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36, 'latin1'); b.writeUInt32LE(data, 40);
  for (i = 0; i < n; i++) {
    b.writeInt16LE(Math.round(faded(l[i], i) * gain), 44 + i * 4);
    b.writeInt16LE(Math.round(faded(r[i], i) * gain), 46 + i * 4);
  }
  return { bytes: b, peak: peak, gain: gain };
}
function db(v) { return v > 0 ? (20 * Math.log10(v)).toFixed(1) + ' dB' : 'nothing'; }
function sha(b) { return crypto.createHash('sha256').update(b).digest('hex'); }
/** How far one file is from another: the samples that differ, and by how much at most (of 32768). */
function apart(a, b) {
  if (a.length !== b.length) return 'another length: ' + a.length + ' bytes, not ' + b.length;
  var n = 0, most = 0;
  for (var i = 44; i < a.length; i += 2) { var d = Math.abs(a.readInt16LE(i) - b.readInt16LE(i)); if (d) n++; if (d > most) most = d; }
  return n + ' of ' + (a.length - 44) / 2 + ' samples differ, by ' + most + ' of 32768 at most';
}

(async function () {
  var ORIGIN = 'http://localhost:' + PORT + '/', failed = false, peaks = [], gain = 0;
  var browser = await require('playwright').chromium.launch();
  try {
    var page = await browser.newPage(), errors = [];
    page.on('pageerror', function (e) { errors.push(e.message); });
    await page.route(ORIGIN + '**', function (r) {
      var u = r.request().url().slice(ORIGIN.length);
      if (u === '') return r.fulfill({ contentType: 'text/html', body: '<!doctype html><meta charset="utf-8"><script src="/audio.js"></script>' });
      if (u === 'audio.js') return r.fulfill({ contentType: 'text/javascript', body: paths.piece(paths.script('audio.js')) });
      return r.fulfill({ status: 404, body: '' });
    });
    await page.goto(ORIGIN);
    await page.evaluate(pageCode);
    console.log('render-bowl: ' + paths.script('audio.js') + ' in Chromium ' + browser.version());
    if (!CHECK) fs.mkdirSync(OUT, { recursive: true });
    for (var i = 0; i < FILES.length; i++) {
      var F = FILES[i], file = path.join(OUT, F.name), made = [];
      for (var k = 0; k < 2; k++) {
        var got = await page.evaluate(function (a) { return window.__bowl(a[0], a[1], a[2], a[3]); }, [F.soft, SR, SEED, ROOM]);
        if (got.before > 1e-6) throw new Error('there is a sound before the strike: ' + db(got.before));
        made.push(wav(floats(got.l), floats(got.r), gain));
      }
      var b = made[0].bytes, n = (b.length - 44) / 4, s = 0;
      if (!b.equals(made[1].bytes)) throw new Error(F.name + ' rendered twice is not the same: ' + apart(b, made[1].bytes));
      for (var j = 44; j < b.length; j += 2) s += Math.pow(b.readInt16LE(j) / 32768, 2);
      gain = made[0].gain;               // (the first file's, for the next too)
      peaks.push(made[0].peak);
      console.log(F.name + ': ' + (n / SR).toFixed(2) + ' s, ' + SR + ' Hz, 2 channels, 16-bit PCM, ' + b.length.toLocaleString('en-US') + ' bytes, peak ' + db(made[0].peak * gain / 32767) +
        ', RMS ' + db(Math.sqrt(s / (n * 2))) + ' (in the app its peak is ' + db(made[0].peak) + ' at the volume the app comes with)');
      console.log('  sha256 ' + sha(b));
      if (!CHECK) fs.writeFileSync(file, b);
      else {
        var there = fs.existsSync(file) ? fs.readFileSync(file) : null, same = !!there && there.equals(b);
        if (!same) failed = true;
        console.log('  ' + (same ? 'the file there is the same' : 'NOT the file there: ' + (there ? apart(b, there) : 'there is none')));
      }
    }
    console.log('the soft bowl is ' + db(peaks[0] / peaks[1]) + ' under the other, in the files as in the app');
    if (errors.length) throw new Error('page errors: ' + errors.join(' | '));
  } finally {
    await browser.close();
  }
  if (!CHECK) console.log('written into ' + path.relative(process.cwd(), OUT));
  process.exit(failed ? 1 : 0);
})().catch(function (e) { console.error('render-bowl: ' + (e && e.stack || e)); process.exit(1); });
