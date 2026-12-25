# Architecture

The files and how they fit together: the layout, the controller, the page
and its look, the offline cache, running and deploying the app, the rules
every release follows, and the branches that are parked. How the sand, the
glass, the motion and the sound work is in [How it works](engines.md).

## Project structure

```
index.html  styles.css      the page and its look (one screen, six sheets)
app.js                      the controller: clock, gestures, Zen, settings, sessions
app/settings.js             the settings store: a record for every saved key, load and save
glass/                      the hourglass (pieces of HourglassPhysics, below)
  shapes.js                 the glass's geometry and the shapes it can take: makeGeometry, profile, SHAPES
  gl.js                     the glass drawn by WebGL
  renderer.js               the picture: the glass, the classic sand, the Reset's sweep, the frame and caps
  cracks.js                 cracks on the glass, its mends and their glints
  spill.js                  sand that has left the glass, falling and gathering on the desk
sand/                       the classic sand (pieces of HourglassPhysics, below)
  sim.js                    the simulation of every grain on the CPU, and the glass's lattice
  sands.js                  the sands and their colours: THEMES, SANDS, the finishes, customSand
sound/audio.js              the procedural sound engine
motion/motion.js            the phone's motion sensors
sw.js  manifest.json        offline cache and install metadata
realsand/                   the GPU sand engine: the sand lab's, and the app's sand
  boot.mjs  app-sand.mjs    what the app loads, and RealSand, the GPU sand as the app's sim
  valve.mjs                 the ledger of the sand above the neck, and the neck's meter
  solver.mjs  shaders/      the solver on WebGPU and its WGSL
  glass.mjs  fill.mjs       the glass on the solver's grid, and its fills from the app's sand
  grains.mjs  layers.mjs    the grains drawn, and layered sand on the GPU
  modes.mjs  rate.mjs  pace.mjs  felt.mjs  palette.mjs  build.mjs  LICENSES.md
lab/sand/                   the sand lab, a test page that is not the app
ios/                        the store app's native shell, in Swift (docs/ios.md)
icons/                      app icons and iPhone launch screens (icons/splash)
docs/                       the guide, how it works, the architecture, the tests and their full runs, and the designs
docs/images/                the pictures in the README and the install screenshots
CHANGELOG.md                every release, newest first, and what it changed (see Releasing)
tools/icons.html            regenerates the icons from one SVG
tools/ios/stage.js          copies the shipped files, and their version, to where the iOS project takes them
tools/audio-identity.js     run by hand: shows that a change to sound/audio.js changed no sound
tools/render-bowl.js        run by hand: renders the bowl's two sound files for the store app's notifications
tools/split-physics.js      run by hand: cuts a physics.js of a branch from before the split into the pieces
tools/test/                 development-only tests (not part of the app)
.github/                    the quick checks on every pull request, the weekly Node suites, and the pull request template
```

The app is plain files with no build step: whatever is in the repository is
what the browser runs.

## The classic sand and the glass: seven pieces

Until 1.18.0 the classic sand and the glass were one file, `physics.js`.
They are now seven classic scripts that `index.html` loads in this order,
before the sound engine: `glass/shapes.js`, `sand/sim.js`, `sand/sands.js`,
`glass/gl.js`, `glass/renderer.js`, `glass/cracks.js`, `glass/spill.js`.
Together they make one namespace, `HourglassPhysics`, with the same names
`physics.js` exported (the app's API: `Sim`, `Renderer`, `Spill`, `SANDS`,
`SHAPES`, `addShape` and the rest). Each piece is one or two of the old
file's banner sections, byte for byte, inside a wrapper:

```js
(function (root) {
  'use strict';
  var P = root.HourglassPhysics || (root.HourglassPhysics = {});
  var _ = P._ || (P._ = {});        // names the pieces share that are not the app's
  if (_.loaded !== 'glass/shapes.js') return;   // a piece before this one is missing: define nothing
  var makeGeometry = P.makeGeometry, profile = P.profile;     // what it reads from earlier pieces
  ...the section, as it was...
  P.Sim = Sim; _.WALL_BINS = WALL_BINS;                       // what it gives later pieces and the app
  _.loaded = 'sand/sim.js';
})(typeof window !== 'undefined' ? window : globalThis);
```

- A piece reads what it needs once, at load, from the pieces loaded before
  it. A name the app uses is on `HourglassPhysics`; a name only the pieces
  share is on `HourglassPhysics._`.
- Each piece but the first runs only if the one before it ran. So when a
  piece is missing from an installed copy, none after it defines anything,
  `HourglassPhysics.Spill` is missing, and `app.js`'s pre-flight check says
  the app is updating, as it did when `physics.js` was missing.
- `check-pieces` (the check group) fails a name one piece uses and another
  declares without its import line, an import from a piece loaded later, an
  export of a name the piece does not declare, and a broken chain, by file
  and line ([Tests](testing.md)). An unimported name would otherwise fail
  only when its code runs; where the WebGL glass is built such an error is
  caught and the plainer 2-D glass drawn instead.
- To add to a piece: write the code in its section; if another piece needs
  a new name, add it to the first piece's export line and the second's
  import line, and run `node tools/test/run-all.js check-`. A new piece needs
  its `<script>` tag in `index.html` (in load order), its line in `sw.js`'s
  `SHELL`, and the wrapper above.

## `app.js`, `index.html`, `styles.css`

Timer state, controls, Zen HUD, settings and the running session (stored in
`localStorage`, with the glass's damage), the glass as a body (springs for the
finger, home and the detent, a coasting spin that conserves angular momentum
as the sand moves, and a catch that stops the glass where the finger meets
it), the felt field composed for every physics step, re-timing, the Real
motion permission, screen wake lock, a frame-time governor that lightens the
physics on slow phones, and service-worker registration. The clock uses
`Date.now()` so it keeps counting while a phone sleeps. A hidden
`?debug=motion` overlay shows the sensors and the sand's state, and `&rec=N`
records N seconds of raw sensor events to a file, for tuning on a device.

The look, light or dark ("Light and dark" in `app.js`). The setting
`background` gives it: 'dark' and 'light' as they are, 'system' by the media
query `prefers-color-scheme: light` (Tune's Match phone), followed by its
change event and looked at again whenever the page comes back to the front
(`visibilitychange`, `pageshow`, `focus`, and `cameBack()` from a shell: a
phone's change of appearance may reach a sleeping page late or never). To
1.27.0 there was a fourth, 'hours', light from 7:00 to 19:00; a save that
holds it comes up as 'system', and the page says so once (`sayMatch`, at the
end of the opening or, where the page was hidden then, once it is shown; not
over another toast, and not once the background has been chosen by hand).
The page is in the light look while `html` carries `data-look="light"`; the
dark look is the page with nothing set, so it is pixel for pixel what it was.
index.html applies the saved choice by the same rule in a small script in its
head, before the stylesheet and the first paint (it reads the save before the
store has, so it still knows 'hours'; it also sets the `theme-color`,
`color-scheme` and the iPhone's status-bar metas), so the page never shows the
other look first (the launch screen before it, icons/splash and the manifest's
colours, is dark in either look: it cannot read a saved choice); app.js keeps
it from then on (`showLook`), with the metas and the moon button (`#btn-look`,
`aria-pressed`). In styles.css the light look is its own tokens
(`html[data-look="light"]`: paper `--bg` #f3f0ea, the inks, panels and sheet,
`--accent-text`, the sand's accent deepened where it is text or a thin line)
and the few rules that differ, below the dark ones, untouched. Every text
stands 4.5 to 1 or more against its ground in both looks. The dark look's
third ink, `--ink-3`, is 0.60 of the ink for that (0.38 to 1.25.0, 3.1 to 1):
6.1 on the page, 6.0 on a sheet, 5.5 on a raised row (`--raise`) and 5.0 on a
row's own choices, a ground raised twice (at 0.55 it is 4.46 there, and at
0.58, 4.78 at rest, the figures of a breathing pattern fell under 4.5 each
time a breath in lit the room behind Tune's sheet). The figures in a chosen
choice of such a row ("Calm 4·6"), whose ground is the lightest, take four
fifths of the choice's own ink, and the state line of a running glass the
sand's glow with a third of the ink in it (at four fifths of the glow Lapis,
Red Garnet and a deep colour of one's own were under 4.5 at rest; the glow
whole was under it while a breath in lit the room, see Breathing pace below).
Under `@media (prefers-contrast: more)`, the system's Increase Contrast where
the browser passes it on, both looks have stronger second and third inks,
firmer hairlines (`--hair`) and solid sheets (`--sheet-a`), by their tokens
alone, and the fade between the looks mixes those. The glass is told by
`renderer.setPaper(on)`: the rendered glass is lit by a white room with dark
cards behind it and dark flags at its sides and laid over the paper as clear
glass, with no film and no veil over the bore (`glass/gl.js`, a second program
per glass, made when first asked for, the dark one's text unchanged; see
docs/engines.md), the drawn glass is outlined in a deep ink and its bore
greyed a little so a pale sand shows, and the cracks get a dark line under
their bright one. The sand and Real sand keep their colours (Real sand draws
premultiplied over whatever lies behind it: nothing of `realsand/` changes).
Nothing is built again: a running glass runs on.

Touch targets (styles.css, "Touch targets"). A control drawn smaller than a
finger takes a tap over 44 px all the same: a `::before` with a negative
inset, which is not drawn, and the same reach for the transparent label an
iPhone's finger lands on (`.haptic`, which `hapticMount` lays over every
control with `inset: 0` in its own style, overridden here with
`!important`), as Tune's tabs and the patterns' "?" had before. The sand's
name (34 px high) reaches 5 px above and below; the top bar's buttons (40 px)
2 px all round, and each sheet's Close 2 px to either side and 4 px above
(none below, where the sheet's first row begins); a pill (38 px, 34 on a
short screen) 2 px above, which is all the row that scrolls the six shows
there, and below as far as makes 44 (the Patterns pill is a pill like the
six, and wide wherever it stands: in 1.25.0 it was 32 px wide on a phone); the
dial's arrows (34 px) 8 px away from the wheel and the 2 px towards it; the
reset link, at the foot of the Settings tab, 2 px below (the room the sheet
leaves under its last row: more, and the tab would scroll further) and above as
far as makes 44, which its own margin of 8 px keeps clear of the reach of
the link over it; the two links before it, How it works and About, are drawn 44
px tall and reach the same 2 px below; the version line in the About sheet, a
button drawn as small as the line always was (19 px), 2 px below and some 23 px
above, over the app's name, which takes no tap of its own; and the volume's slider
is 44 px high itself in the 30 px of room it had, by a negative margin, its
line where it was (the three levels under Balance are drawn as tall as they
take a tap). Nothing that is drawn moves: `app-targets` measures every
control's area with the page's own hit test, and holds that with and without
the part every control's drawn box stands where it did and the page's picture
shows no difference that is seen. (The two pictures are not the same to the
last px: a positioned control is laid out in the browser's layers otherwise,
and the fine edge of a round button then falls a part of a device px
elsewhere. Of a picture's 2.9 million px at most some 16,600 differ, 25 of them
by 16 levels or more.) Two things are left: not all of the six quick pills are
44 px wide, as six of 44 do not fit a phone's row beside Custom; and the top
bar's buttons stand 42 px apart, so the 2 px between two lies in the reach of
both, and a tap there is the right-hand one's (the later in the page). The
Custom sheet's steppers are not in that part.

Zen fills the window: the controls dim and the glass grows (`setZen`); it does
not ask for the system's full screen. It comes by a pinch, the Zen button, or
a double-click of a mouse or a pen on the background (two clicks within 0.5 s
and 8 px, each pressed and let go in place, off the glass, the bars' controls
and the sheets: `isBackground`); the button and the double-click also take it
away, and so do a pinch and `Esc`. A finger's double tap is not a double-click.
The Zen button is the way back for whoever has neither a pinch nor `Esc`: a
screen reader keeps two-finger gestures for itself, and a phone has no
keyboard. So `setZen`, which every way in and out goes through, keeps the
button's `aria-pressed` and its name ("Leave Zen" while Zen is on, the page's
own label otherwise), and the style sheet lets that one button go on taking
taps (`#app.zen #btn-zen`) where the bars' other controls take none: once
they have settled (`zen-deep`, 1.5 s in), and from the first moment with
Reduce Motion. In Full Zen it is unseen and still there, for a finger as for
a screen reader.

A new glass (Reset, or another duration) takes about a second. The old sand
is drawn into the neck: the picture of it is carried as an incompressible
sheet flows into a point sink, the square of every grain's distance from the
neck falling by the same amount, so the nearest sand goes first, a funnel
sinks into the upper bed, the heap below is eaten from its apex, and no grain
changes size on its way (0.38 s). Then the glass is made new, once, exactly as
before (`sim.reset`), and its sand is poured: the new bed is shown up to a
surface that rises as a steady pour would raise it, grain for grain, heaped
at 32° under a thread that falls from the top of the bulb and level at the
end, lit as a surface while it is one, with the pour's own sound (0.62 s).
Only the picture is touched (`Renderer.setSweep`); the sand changes at the one
moment in between. The clock stands still meanwhile, and a glass that is to
run (another duration chosen while it ran, or Start tapped during the sweep)
starts as the last of its sand lands. Another duration chosen during the pour
is poured next; a page hidden in the middle has its glass made at once. With
Reduce Motion it is the cross-fade it was.

A work and rest sequence is the rest's length, the number of rounds, the
long break (0 for none; it is the length of the last rest, `phaseMs`) and
the index of the running phase (even: work, odd: rest); the glass is still
sized for the work time. Each work phase is calibrated when it begins, so
that the grains then above the neck last exactly its length. A rest
calibrates nothing: from 1.25.0 the glass stands through it, its sand below,
and only the clock counts (`resting()`: an odd phase that is not between two
phases; until 1.25.0 the glass turned itself over after a work phase too and
ran the rest as sand). When the clock of a phase that is not the last
reaches zero, `phaseEnd` goes by whether it is watched. Watched, a work
phase: `beginRest` begins the rest at once, less the time already past, and
the bowl sounds at 0.75 s; nothing turns. Watched, a rest: it opens a gap
(`seq.gap`): the bowl at 0.75 s, the scripted turn at 1.2 s (as soon as no
hand holds the glass), and the next work from the end of that turn.
Unwatched (the page hidden, or back from a sleep), it walks the wall clock
through the phases that have passed (`seqAt`), 3.8 s for the turn after each
rest and nothing after a work phase, lays the sand in the upper bulb again
with the glass's cracks turned as often, runs it through if the phase it
comes to is a rest (`turnedUnseen`), and goes on from there, with one soft
bowl at most. A glass turned over in a rest, by the Flip button, a hand or
the phone, begins the next work at once, running, and from the last rest the
first work of a new run (`seqSwapped`). Real sand reads the clock through a
view of it (`Tview`): in a rest, once the work's last grains have had 1.95 s
to fall through, it is shown a paused glass with no end, so its valve meters
nothing and the graphics chip idles until the rest is over. The
session stores the sequence, its phase and whether the glass stands between
two phases (from 1.22.1: a glass paused before a grain fell and then turned
over also stands paused at 00:00 with its sand below, and is not; a session
saved before, which cannot say, is taken to be between them, as it was), and
from 1.25.0 the long break as a fifth item where one is set; a reload walks
the clock the same way. A session saved by a version before 1.25.0 in its
turn after a work phase is read as the rest that began when it was saved,
and one saved in the middle of a rest, its sand running then, as a standing
rest with the time it had. A session whose long break is not the settings'
is another sequence, and is not restored.

Breathing pace is more of the ambient light on a layer of its own (`#breath`,
inside `#ambient`, tinted through `--glow` like the rest; it exists only while
the light is on and is clear at rest). A pace is a cycle of parts (`PARTS`),
each the time it takes and the glow's class at its end: `in` (full), `half`
(half swelled, the first breath in of cyclic sighing) or none (at rest); a
part that ends in the class it began with holds. Each part of a breath (in,
hold, out, hold) is one CSS transition of that layer's opacity and scale on a sine ease,
so the compositor does the breathing: nothing is laid out or painted again
and no script runs per frame; a timer only begins the next part. (Chromium
still recomputes the layer's style on each frame it draws while a breath is
moving, a fraction of a millisecond.) The part is worked out from
`Date.now()` every time, and a part begun late is entered that far in (a
negative `transition-delay`), so a slow frame never shifts a breath, and a
page that was hidden or a phone that slept comes back in the breath the clock
says. When the glass is paused, finished or reset, the glow is stopped where
it is and eases back to rest in 2.4 s. On a wide screen the layer's three
pools of light take their width from the height (`--b1` to `--b3`), so the
swell stays a halo round the glass instead of a band across the screen. The
pools (one behind each bulb, one round the neck) are 1.5, 1.75 and 1.9 times
the sand's own glow (`--glow-a`) at their centres in the dark look, and 1.45,
1.7 and 1.75 on paper, where the swell is a deeper wash of the sand's colour
with a shade of 0.08 round it. On the screen, a full breath in adds two to
three times the glow the room has there of its own, and on paper over four
times the room's own wash beside the neck. Up to 1.25.0 the pools were 0.6,
0.7 and 0.75 (0.9, 1.05 and 1.1 on paper, the shade 0.05), which added about
as much again as the room's own, and on a phone the swell was too faint to
follow; paper got the smaller step up, because at two and a half times the
whole glass turns the sand's colour. The pools stand where the
glass does. Out of Zen, on a bar with the Patterns pill's own line, the neck
stands 24.5 px higher than it did (22.5 on a short screen): `--lift`, set on
`#ambient`. The room's pools and the breath's go up by it (the neck's by all
of it, the upper bulb's by half, the lower bulb's by one and a half, as the
shorter glass's bulbs do), and so does the middle the swell grows from. In
Zen, on a phone on its side and in a window of 900 px or more it is 0. It is
a registered length, so into Zen and out of it the glow travels with the
glass, on `#zoom`'s time and ease; then, and only then, the layer is painted
again (`app-firstrun`, ROOM). While the two looks fade into each
other the layer is drawn by a third rule (`html.look-fade #breath`), each
strength a straight line between the two looks', so that it is the dark
look's rule at `--lk` 0 and the paper's at 1. `app-breath` (SWELL) measures
the two looks' swell and the fade's rule at its two ends on the screen,
under each of the nineteen sands. The line under the time of a running glass
stands in that light: it wears the sand's glow with a third of the ink mixed
in (`color-mix`; the glow alone stood under 4 to 1 at a full breath in under
Lapis), and `app-breath` (INK) holds it at 4.5 to 1 or more over every px of
its ground at a full breath in, on a phone with a home-screen app's insets
(393 x 852, 59 px above), where its ground is lit most. A
saved pattern this version does not know falls back to Calm. Whether the
glow breathes, and in whose parts, is asked in one place (`lightOn`,
`lightKey`): a Calm pattern of the Patterns pill has its own say (Coherent
breathing the parts of Calm, Box breathing of Box, 4-7-8 breathing of 4-7-8,
Cyclic sighing its own, which no pace of Tune has; a Quiet sit keeps the
glow off), and otherwise the person's switch and pace (`breath`,
`breathPattern`), which no pattern ever writes. `lightApply` is called
wherever that answer may have changed (a pattern chosen or ended, Tune's
switch or one of its paces): it shows the layer at once or hides it 2.6 s
later, when the glow has eased back, and on a glow that is breathing it
begins the new parts from where the glow is.

Tune (`#sheet-settings`) is four tabs, Sand, Glass, Sound and Settings, at one
height (the fourth's key is `time`, everywhere in the code and in `tuneTab`:
it was the Time tab to 1.27.0, and only its word has changed). Its top edge
sits 44 px under the neck of the glass as it is drawn: `layout()` (and
entering or leaving Zen) sets `--tune-top` on the sheet from the glass's
centre at home, `R0.cy + R0.dy`, so the upper bulb, the neck and the stream
stay in view while anything is chosen; the sheet is never less than 220 px
tall, and a phone on its side keeps the old limit (the sheet's top 28 px under
the safe area: the glass is beside it there). The tab row never moves; what a
tab holds changes only how far it scrolls. All four panels are in
`index.html`, one of them shown (the others `hidden`), so every button is
there for the haptic labels at boot (the Glass tab's shape buttons are made by
`app.js` from the shapes registry, before the labels are put on). Tune opens
on the tab last used (the setting `tuneTab`), each tab from its top; a tap on
a tab saves it and ticks, the arrow keys, Home and End move along the tab row.
The tests find every control through this markup and nothing else, so a later
Tune must keep three things: every control inside one `[role="tabpanel"]`
inside `#sheet-settings`, each panel named by a tab's `aria-controls`, and a
panel that is not shown having the `hidden` attribute. Behind Tune the scrim
is 0.2 dark (0.5 behind the custom duration), so the colours above the sheet
read true.

The look is two choices, from release 1.14.0: the sand (Tune's Sand tab,
`#sands`, one group of radios in two: the nine of `HourglassPhysics.SANDS`
and Custom, a sand made from one colour by `customSand`, set in the well
under the swatches, the colour input itself; and, from 1.27.0, the ten
awareness sands, `AWARE_ORDER`) and the frame (the Glass tab, `#finishes`:
None, the caps of the six themes and, from 1.27.0, the ten awareness finishes,
a band inlaid in one of those, `FINISHES`). None is the setting `frame` at
false, and no record of `FINISHES`: `finish` keeps the last one chosen. The
second group of each picker comes folded under one row (`.fold`, a button
whose `aria-controls` names the group, which is `hidden` until it is opened);
the group that holds the choice in use opens by itself and stays open. (The
Sound tab's three levels fold away under Balance by the same rule of the page,
and are never held open.) Above them stands the line of the awareness themes
(`#themes`, from 1.27.0; "The awareness themes" in `app.js`), a sand and a
frame at once: while one is on, `sandId()` and `finishId()` are the theme's,
and `settings.sand` and `settings.finish` stay the person's own ([Awareness
themes](design/themes.md)). So does `settings.frame`: a theme always shows its
frame, and whether one is shown is worked out (`frameShown()`), never saved
over the person's None. `app.js` hands the renderer one of the six sands over
its own caps as the bundle it has always drawn (`renderer.setTheme`), so the
six looks of before are the same pictures, pixel for pixel; any other pair is
put together by `renderer.setLook({ sand, material })` (with `finish` too for
a band), and Real sand's palette follows each change, since it is the
renderer's colour table. A colour being dragged in the well changes the table
at most once a frame (`setLook` with `live`) and draws the glass and frame
once it is let go, then saved. The name at the top (the sand's, or the theme's
while one is on) opens Tune on the Sand tab, at the sand in the glass or,
under a theme, at the line of cards, with the focus on the one chosen; it
changes nothing by itself (to 1.27.0 it stepped to the next sand or theme).
The Tune button and the name open the sheet through one function, `openTune`.
The place is set by the sheet body's own scroll (`tuneTo`: the heading Colour
just under the tabs, then as far down as the sand in the glass needs), never by
`scrollIntoView`: the sheet is still below the screen then, and the page itself
could scroll.
`Hourglass.setTheme(id)` is still the material of before (that sand over its
own caps), for the tests and for the curious.

The last thing in the Settings tab is a quiet link, "Reset look and sound".
Its first tap asks for a second. An answer is a tap made 0.4 s or more after
the question was drawn (`resetDrawn`, the frame after the one the words were
put in; a hidden page draws none, and the question waits) and after the last
tap the link refused: neither the second half of a double tap, nor a burst of
taps, nor a tap that waited for a page held up is one. A tap within 0.4 s of
the answer asks nothing new, and a held key's repeats do nothing: one long
press asks, two presses ask and answer. The question stands until another tab
is shown, another sheet opens or Tune closes (to 1.27.0 it gave up after three
seconds); the second sets the sand (with the material that follows it), the
frame and its finish, the theme's card, layered sand, the background, the
volume, the sand's sound, the ambience and its level and its fade before the
end, the bowl (on), its rings and its level, the sand's level, Surround (off,
with its water moving) and During a rest to their records' defaults (the
custom sand's colour is kept, for its swatch; the six quick durations and Show
when it ends are kept, as the durations are), saves once, and tells the
engines only what differed, the look behind one cross-fade. Values that have
no control any more are put back too: a fade of 1 or 10 minutes, water that
stands still. Everything else is kept, Play in silent mode among it (how the
phone treats the app: put back on, it could ring in a quiet room), and nothing
is loaded again.

The Sound tab holds, under the sand's sound cards, When time is up, one
choice over three records (`endChoice`): Silent while the bowl is off
(`chime`) or its level is 0, else how often it rings (`bowlRings`). Choosing
writes the records and never renames them, for the store app's shell reads
them, and whether the bowl is heard is asked in one place, `ringsHeard()`.
Under it is Balance, a row that unfolds the three levels: the ambience's, the
sand's own (one gain in `sound/audio.js`, `gSand`, between the sand's faders
and the bus: the bowl and the ambience do not pass it) and the bowl's. The
rings are kept on the wall clock (`rings` in `app.js`: the first ring's time,
the next ring's number and the last's) and rung from the frame loop, so a
hidden page rings nothing and a ring whose time has passed is dropped, not
played late. While the bowl is still to ring, a listener on the window that
sees events first (capturing) takes the first pointer down or key and the rest
of its gesture (its lift, the click, the touch and mouse events, the key's
lift): it stops the bowl and goes no further. The ambience's fade before the
end is worked out by `app.js` from the time left (`ambFadeShare`) and handed
to the sound engine with every frame, which glides a gain after the ambience's
bus (`ambEnd`) to it. Its switch writes 5 minutes or 0; a stretch of 1 or 10
minutes saved before 1.28.0 goes on until it is switched off, and the row's
note names the stretch in force. How the sound comes in when a glass is set
running (the sand first, the ambience slowly after it) is the engine's too:
`app.js` only says when (`soundBegins` calls `begin(seconds, resumed)` at a
start and at a resume; docs/engines.md, "Coming in"). Play in silent mode is
the page's audio session, which `sound/audio.js` sets when the sound is first
unlocked and at once when the switch moves; with it off the app sets it at the
launch too. The row is the tab's last, and hidden where the browser has no
`navigator.audioSession`. Surround for headphones (`spatial`, off as the app
comes) is the sound engine's stage: `app.js` only tells the engine
(`audio.setDrift`, then `audio.setSpatial`), at the launch and when the switch
moves. Whether the water moves is `driftNow()`: the setting `spatialDrift`
(on, but for whoever chose Around to 1.27.0; the switch reads it and never
writes it) and not Reduce Motion, whose change is told to the engine at once
(`tellDrift`) and saved nowhere; the engine builds the stage, renders the
water for the step, waits for its room and crosses over by itself
(docs/engines.md, "The stage"). During a rest (the setting `restSound`, Softer
as the app comes, or Birds; a row that is there only while the glass has a
rest, `showRestRow`, called where a duration is set) is the sound engine's
too. `app.js` says three things: the mode (`audio.setRestSound`, at the launch
and when the row is tapped; nothing is made by it); that a glass with a rest
is set, or one without (`audio.prepareRest`, when a duration is set, at a
start and when the row is tapped: with Birds the engine then makes its birds,
and lets them go for a glass without a rest); and, with every frame, whether
the glass stands for a rest (`rest` in what `update` is given:
`restSounding()`, from the moment the rest begins until the turn back to work
begins). A hidden page draws no frame, so `backgroundHold` hands the engine
the change the clock will bring as well (`audio.setRest(now, seconds)`: a
rest's beginning or its end), and holds the ambience on through a rest
(`audio.hold`'s third argument). What the engine does with them is in
docs/engines.md, "During a rest".

The Settings tab holds, without a heading, Real motion, Show when it ends
(`endsAt`) and Haptics; under "While it runs" Breathing pace and Full Zen; the
six quick durations (the setting `quick`, "1,5,10,15,30,60" as the app comes);
and at its foot three quiet links, How it works, About and Reset look and
sound.

The screen is kept on while the sand runs, for 12 s after the end and while
the bowl is still to ring (`wantAwake`, `syncWakeLock`), without a switch from
1.28.0: `keepAwake`, the setting of the switch there was, is kept for an older
release and read by nothing. A device that refuses is told of once
(`sayAwake`, `hintAwake`), and one refusal is not enough: some browsers want a
touch first, so the page asks again at the next one. The note is due only
after a Start or a resume by hand in this launch (`awakeAsk`), when a request
made within a second of a touch that counts (`handAt`: a finger lifted, a
click, a key, never a finger put down) was refused too, or where there is no
wake lock at all. A glass found running at a launch says nothing.

The six pills under the glass are made from `quick` and nothing else:
`index.html` has six empty pills, and `app.js` (`showQuick`) writes each one's
minutes, its `data-min` and its name, and the six buttons of the Settings tab.
A button opens the custom duration's own sheet in a mode of its own
(`customMode`: its minutes only, 1 to 99, no seconds and no rest, "Set 10
min"); Set saves `quick` and redraws the pills at once (`setQuick`), and the
sheet closing, set or not, brings Tune back with the focus on that button. The
lit pill is the first whose minutes are the glass's; the glass itself is never
changed by a pill's number. Show when it ends is a span (`#ends`) put into the
state line while a glass runs (not paused, turning, between two phases or
done): `Date.now()` plus the time left, formatted by `Intl.DateTimeFormat` in
the language's short time (`timeStyle: 'short'`), worked out again only when
its minute changes and written only when its words do (`showEnds`, once a
frame). It is hidden from a screen reader (the state line is a polite live
region, and an end that moves, a glass on its side, would be read out every
minute); the time's own label carries it instead.

The Patterns pill (`#pill-patterns`, from 1.25.0) stands after the six
quick pills and Custom, outside the six's radio group: a button that opens a
sheet (`#sheet-patterns`), never a duration itself. It shows its glyph and
its word on every bar (from 1.26.0). Where it is drawn is the style sheet's alone: the
row (`#duration-row`) may break in one place, and on a bar under 620 px (a
phone's, a phone on its side, a window under 900 px) the pill is as wide
as the row (a flex basis of 100 %), so it stands on a line of its own under the six and Custom; on the widest
bar it stands in the row. Nothing else ever wraps: the six ask for no width
of their own (a flex basis of 0) and take what Custom leaves, scrolling if
that is too little, as before. The pill is last in the page too (in
1.25.0 it came before Custom) and nothing is reordered by the style sheet,
so the eye, a keyboard and a screen reader meet the row in one order
everywhere. A bar's layout is a matter of its width alone, never of what
Custom's label says: the glass, which is laid out between the bars, must
not change size as a pattern is chosen. The bar is 49 px taller where the
pill has its line (38 px and the 2 px over and 9 px under it that the six
have; 45 on a short screen, where a pill is 34 px), the glass between the
bars that much smaller, and the toast's place above the bar that much
higher. In
1.25.0 the pill was the glyph alone on such a bar, 32 px wide between the
six and Custom, and the six stood closer for it (30 px at least, 27 on the
narrowest phones); they have the 34 and 30 px back that they had before it. The nine patterns are a
table in `app.js` (`PATTERNS`, in the order of `PATTERN_ORDER`, in the two
groups of `PATTERN_GROUPS`): each its name, its figures (work, rest, rounds
and long break, in ms), what its row shows on the right, and the words of
its card, typed there from checked sources and never loaded (the guide
lists the sources in full). The sheet is built from the table the first
time it opens (`buildPatterns`): under each group's heading a row for each
pattern, a button that chooses it and, beside it, a "?" that folds its card
open under the row (one card at a time; a press holds it open, a mouse or a
pen resting 220 ms on the "?" opens it for as long as it stays). The sheet
keeps the height it opened at, so an opening card scrolls inside it and
moves nothing from under the pointer (`patHold`). Choosing
(`choosePattern`) writes the long break and the pattern's id (the setting
`pattern`) and calls `setDuration` with the rest of its figures and `keep`
false, so the glass is filled and waits, even if one was running. The
pattern is only ever cleared, in one place (`checkPattern`, called by
`setDuration` and once at the boot): a Focus pattern when any of its four
figures no longer holds, a Calm one when a rest is set (its length is
free). A quick pill clears it outright, and Tune's breathing switch or one
of its paces ends a Calm pattern (`endCalm`), the glass keeping its time.
`syncPills` gives the pill its accent ring and its name for a screen
reader ("Patterns: 25/5") while a pattern is the glass's; the figures stay
on Custom or on the quick pill of that length. The Custom sheet's Long
break row (`#long-row`: Off, or 1 to 60 minutes) is shown with a rest and
steps only with two rounds or more; Set writes the setting `longMs` before
it calls `setDuration`, which keeps it only with a rest and two rounds.
The sheet's three steppers (Then rest, Rounds, Long break) have buttons of
44 by 44 px in rows of 52 px. Each value is a polite live region, which a
screen reader reads whenever it is written, so `showDraft` writes a value
only when its words change (`sayDraft`): a step is read as the one value it
changed. A tap is one step; held, a stepper steps after 450 ms and then
every 110 ms. The click that ends a hold must step no further, and it is
known by its time: the first click within `STEP_LIFT` (700 ms) of the
hold's last step, with no press of a finger before it (`pointerdown`
forgets the hold, and so does that click: a key pressed straight after it
is a press). A hold that ends off the button has no click; a click alone
within that time, a key's or a screen reader's, is then taken for it, once.
Up to 1.25.0 a flag said that a hold had run until the next press or click
cleared it, so after such a hold the flag took the next press from a
keyboard or a screen reader, which is a click alone, however much later it
came.

At the top of the Glass tab, a tap on a shape only shows it; the button under
it, "Use Lozenge" by the shape's name, saves the setting `shape` and the
session, and loads the page again. It is there only for a shape that is not
the one in use. Before it reloads it puts `glass` in sessionStorage's
`hourglass.openNow` (the note that already skips the held veil), and the next
start reads that note once and opens Tune on the Glass tab at once, with no
slide. (The sand engine's "Try again" loads the page again the same way, with
`engine` in that note: below.) Both go through `loadAgain`, which fades the
glass (the class `regrain`) and calls `location.reload()`. Should the page
still be there 5 s later, the glass is shown again; in the store app, where
only a shell that refused the reload explains it, the note is taken back and a
toast asks for the app to be closed and opened again.

About (`#sheet-about`; About and licences to 1.27.0) is the fourth sheet,
opened by a quiet link (`#about-open`, a button of the page's own markup) at
the foot of Tune's Settings tab. Its first block is in the page from the
start, for things are written into it by id long before it opens: the app's
name; the version line (`versionLine`), the button that opens the sand
engine's view; and the colophon, the sentence that counts the grains
(`sandColophon`). The rest `app.js` puts after it the first time it opens
(`buildAbout`), from a list of blocks (`ABOUT`, each an id and a function that
fills its box): its licence in one sentence, where the source is, and the
notices of the sand engine's solver and shaders. One more thing to say there
(the project's copyright line, a privacy or a support link, the patterns'
sources) is one more block in that list. Three things about it are decided:

- **The notices are typed in `app.js`** (`NOTICES`: under each name its
  paragraphs), word for word as `realsand/LICENSES.md` has them, and are
  not read from that file, though the file ships with the app. Read from
  the file, the sheet would need a request each time it opened, and would
  show no notice before the offline copy is installed, in a browser
  without a worker, in a copy with that file missing, or where the page
  is served some other way; a notice that a licence asks to go with every
  copy must not depend on any of that. The cost is two copies of 400
  words, and `check-licences` holds them to each other: it runs this
  section of `app.js` on a stand-in page and compares what it builds with
  the file.
- **The release is the page's own.** The sheet's version and the tag it
  names ("this version is the tag v1.25.0") come from `pageVersion()`,
  which reads `index.html`'s `hourglass-version` meta, as the version line
  does; no number is typed. The link beside it goes to the repository's
  page, which always exists, never to the tag's own address.
- **The link opens outside the app** (`target="_blank"`,
  `rel="noopener"`): it is the only link the page has, it is made only
  when the sheet is first built, and it is inside a sheet that is put away
  (`hidden`) whenever the glass is in play; while a sheet slides down its
  link takes no tap (`styles.css`).

The sheet takes Tune's place and gives it back: opening it puts Tune away at
once, as a quick duration's dial does, and closing it (the close button, the
scrim, `Esc`) opens Tune again on the Settings tab, scrolled as it was (put
back by `app.js`, `about.back`: some browsers forget how far a hidden sheet was
scrolled; a quick duration's dial does the same with `quickBack`), with the
focus on the link. Its body is a `role="document"` that takes the
focus, so the keys scroll it, and its text can be selected, as nothing else on
the page can but that of the two sheets below, whose bodies are of the same
class (`user-select: text`; a long press there is not swallowed by the page's
`contextmenu` handler).

How it works (`#sheet-how`, from 1.26.0) is the fifth sheet, of the same
family: opened by a quiet link (`#how-open`) at the foot of the Settings tab,
above the way to the About sheet, it takes Tune's place and gives it back in
the same way (`closeSheet`; `how.back` keeps how far Tune was scrolled), and
its body wears the About sheet's rules (`about-body`: a `role="document"` that
takes the focus, words that can be selected). It says what the glass is for
and everything it answers to: a tap, a drag by a bulb, a flick, a catch, the
waist; a tap on the time; Patterns; that the screen stays on, and what the
side button does; Breathing pace and Real motion, with the tab that has each;
Zen, by two fingers or its button. Unlike the About sheet's, its words are
`index.html`'s own, a paragraph a thing, each marked with what it is about
(`data-how`), and `app.js` builds nothing but the end of the sentence on the
screen, which is another in the store app (`#how-screen`): they hold no number
that could go stale and nothing that must agree with another file. Two things
about them are decided. They name only what the app does as it comes, with the
sand it comes with (Real sand): no cracks, mending, knocks, shaking, spilled
sand, grains or layers, which are the classic sand's. And they are a finger's
words: the app is a phone's first, and the Zen button, which a mouse can
press, is named beside the two fingers.

The sand engine's view (`#sheet-engine`, titled "Sand engine", from 1.26.0)
is the sixth sheet, of the same family: an empty shell in `index.html`, filled
by `app.js` ("The sand engine's view"). It takes the About sheet's place and
gives it back the same way, scrolled as it was, the focus on the version line;
from there a second step gives Tune back (to 1.27.0 the line was in Tune, and
one step did). `engine.back` keeps how far About was scrolled. It says on the page what only the report of `?debug=sand` said
from 1.22.1 to 1.25.0, at an address an installed app cannot open. Its way in
is the version line, which `app.js` makes a button for it (`versionButton`);
`versionLine` only writes the line's words, so whoever changes the words
changes nothing of the button. While an update waits it writes the About link's
words too, into the span `#about-word`: the button itself holds the label an
iPhone's finger lands on. Each time the words are written, an observer on
the button makes its `aria-label` of them and "Sand engine", and gives the
button back the label an iPhone's finger lands on (`hapticMount`), which new
words would take away with them. On a page without the sheet the line is the
plain paragraph it was.

The view is a list of boxes (`ENGINE`), made the first time it opens. Those
that say something of the engine are filled each time it opens, and again
whenever the state changes while it is open (`engineTold`, called by
`showReal` and by the handover): the first box, a `role="status"`, holds
which sand runs and what happens next, one sentence each from a table keyed by
the state (`ENGINE_SAYS`, over which `ENGINE_SAYS_APP` has the store app's own
words where the web's would be untrue there); the second the figures
(`engineFacts`): the state by a name, the reason given with it (`realWhy`),
the failed starts counted (`realSandFails`), the engine's build, and from the
engine's `stats()` the times of its start and the heat guard's trips, with the
graphics devices lost in this session (`realLossN`), each only where there is
one. "Try again" shows in the states `failed` and `gaveup` alone. It sets
`realSandFails` to 0, clears `realSandWhy`, saves the settings and the
session, and loads the page again, as a shape's button does. With no
connection, no worker in control and no bundle to answer (`navigator.onLine`,
`workerInControl`, `bundled()`) the browser would put its own error page in
the app's place, so it says so in a toast and changes nothing. Its note in
`hourglass.openNow` is `engine`, on which the next start opens the view again
at once, with no slide (`engineReopen`), after `loadRealSand` has begun the new
start, so that the view says how it goes; closed, it gives way to About, and
that to Tune at the foot of its Settings tab, as if it had been opened from
there. That is the only way out of `gaveup` short of a new
engine build: nothing else asks for the engine again. What counts as a failed
start is as it was (`realFail`): a file of the engine that cannot be loaded
counts, unless the phone has no connection. "Copy the report" calls
`copyReport`, which `?debug=sand` calls too; its toast stands just above the
sheet, as a toast said over Tune does. The last box holds the page's measures
(`measures`: how the device lays the app out), which to 1.25.0 a tap on the
version line showed for 8 s in a line of their own at the tab's foot. The
report (`realReport`) also holds the app's release (`release`, and the shell's
version and build in `native`), and the state of the sound's context
(`audio.context`: `none` until a touch has made it, then the browser's own
word), its sample rate and whether the app is muted.

The first launch's tips (`app.js`, "The first launch"; from 1.26.0) are four lines of
`TIPS`, shown one at a time in `#tip`, a paragraph over the upper bulb in
the toast's dress (`tipPlace` puts it at 0.62 of the way from the neck to
the glass's top, where the glass stands at home; a new layout moves a tip
that shows). They are due on a new install only: `tipsBegin`, called as
the opening veil begins to lift, does nothing once the setting `hintTips`
is true. The first comes `TIP.first` (1.2 s) later; each stays `TIP.stay`
(5.2 s) and goes by itself, or at once at any `pointerdown` or any
`keydown` that may be an act (heard on the window, on the way down, and
never stopped), and the next comes `TIP.gap` (0.7 s) after it. A key that is
no act leaves it (`tipKey`): `Tab`, which only moves the focus, a modifier
pressed alone, and any key with Control, Alt or Meta held, which is the
browser's. `hintTips` is set and saved as the first tip shows, so a launch
cut short before it shows them the next time. Six things about them are
decided:

- **A tip takes no tap.** `#tip` has `pointer-events: none`, so whatever is
  under it takes the touch: the glass must start on the first tap, tip or
  no tip.
- **A tip waits its turn** (`tipHeld`): while a sheet is open, in Zen, with
  a finger on the glass or two on the screen, with the app out of sight, and
  until a toast has gone (`toastUntil`, which `toast` sets). A toast takes
  a showing tip's place (`toast` calls `tipGo`), so the two never show
  together.
- **A tip nobody saw is not counted.** `comeOrGo`, which hears that the app
  goes out of sight or is back from the browser and from a shell, tells
  `tipAway`: a tip that shows as the app goes is taken from the page at
  once, and `tipNext`, which waits while the app is away, shows the same one
  again on return.
- **No tips where they cannot be remembered** (`tipsKept`). The store's
  `save()` answers true when the save was written. Where it was not (the
  storage is blocked or full) the setting is put back to false and no tip
  is shown: they would come at every launch, to someone who may have had
  the app for months.
- **A screen reader hears it through `#toast`**, the page's polite status:
  `tipNext` writes the tip's words into it and does not show it, and
  `#tip` is `aria-hidden`. The words are on the screen once and said once.
  (A second live region would be one more thing for a screen reader to
  meet in the page; the toast already says what the app has to say.)
- **A save from before the setting has had them.** `hintTips` has a `from`
  that answers true for any save without the key, so nobody who updates is
  shown tips for an app they know. Only a launch with nothing saved shows
  them.

The words are a finger's where the pointer is coarse and a mouse's
elsewhere (the first and the last say Click; the third is a double-click
beside the glass). With Reduce Motion a tip has no rise and no fade
(`styles.css`). In the store app (below, "The bridge to a native shell") a
tip reaches the shell only as the save it makes: the store's `onsave`
tells the settings with `hintTips` true as the first tip shows, like any
other save that was written. A tip calls neither `buzz()` nor
`saveSession()`, so no `buzz` is asked for it and the `session` told at
the launch stands (`app-bridge`, its `tips` group).

A toast said while Tune is open (the breathing hint, a Real motion message)
would lie on the rows it is about, so it sits just above the sheet, its
lower edge 4 px over the sheet's top, placed from where the sheet really is
(at the top of the screen on a phone on its side), and it fades when the
sheet is closed. Said anywhere else, a toast keeps its place above the
controls (higher where the Patterns pill has its own line and the bar is
taller: every window under 900 px; 16 px less on a short screen, whose bar
is lower). In Zen on a short phone it stands 30 px lower still, at the
dimmed bar's top, clear of the grown glass's neck.

## `app/settings.js`

What the app keeps from one launch to the next is one JSON object in
`localStorage`, under `hourglass.settings.v1`. The settings store holds it as
a table of records, one for every saved key (54 today), in the order the
keys are saved:

- `id`, the key;
- `default`, its value on a new install. Its type is the setting's type: a
  saved value of another type is dropped;
- `valid(value, reg)`, where a value must be checked: false puts the default
  back (the material must be one of `HourglassPhysics.THEMES`, the sand one
  of `SANDS` or `'custom'`, the custom colour "h,s,l" or nothing, the finish
  one of `FINISHES`, the accelerometer's sign 1 or -1, Tune's tab one of the
  four, the quick durations six whole minute counts of 1 to 99, `quickOf`: one
  bad count and all six are the default). A record whose choices are gone
  answers false to everything, so that its default is always put back: the
  grain and the sand's light, from 1.28.0. A name is one of a table's only
  when the table has it as its own: a name every object has (`toString`,
  `valueOf`, `__proto__` ...) is none, and gives the default. It does not
  clamp: a value outside its range comes up as the default, not as the nearest
  end;
- `from(saved, reg)`, where a setting is made from older ones: the value for
  a save that has no such key yet. A migration is keyed on its own key being
  absent, never on a version, so that settings can ship in any order
  ([settings design 5.1](design/settings.md)). It is handed the save as it
  was read, before any type is checked, so it must stand any value under any
  key; one that throws, or gives another type, costs its own key the
  default. Two records have had one since release 1.14.0: `sand`, which a save from
  before takes from its material (`theme`), and `finish`, the caps of that
  material (`HourglassPhysics.finishOf`: Sahara Quartz walnut, Volcanic Black
  brass, Moonstone silver, Lapis Lazuli gold, Rose Quartz copper, Sea Glass
  driftwood), so that an old glass looks as it did. A third, `hintTips`,
  reads no older key at all: that there is a save is its answer (below).

After the shape come the Sound tab's five (settings design 3.3), each with
the sound as it was for its default, so a save from before them comes up
sounding the same: `sandLevel` (0 to 1, Tune's Sand over 100, default 1),
`bowlLevel` (0 to 2, Tune's Bowl over 50, default 1), `bowlRings` ('once',
'three' or 'tap'), `ambFade` (0 for off, or 60000, 300000 or 600000 ms) and
`silentRing` (true). A level out of its range, or a choice that is none of
its record's, is the default. Then come the Settings tab's two: `quick`
("1,5,10,15,30,60") and `endsAt` (false). The 44th (1.19.0) is `background`:
'dark' (the default, the app as it has always looked), 'light' or 'system'
(and 'hours' to 1.27.0, below); any other value is 'dark', and a save from
before it comes up dark. The reset link of Tune puts it back to 'dark' with
the look. The 45th (1.21.0) is `sandLight`: 'sunlit', the sand lit by one key
light, always from 1.28.0 (to 1.27.0 also 'soft', the even light of before).
The 46th (1.23.0) is `spatial` (false): Surround for headphones on, the sound
engine's stage. A save from before it comes up with it off, the app never sets
it by itself, and the reset link turns it off. The 47th (1.24.0) is
`spatialDrift` (true): with the stage on, the water moves. False is the Around
of 1.24.0 to 1.27.0, which stands still; no control writes it any more, and
the reset link puts it back on. Three came with 1.25.0. The 48th is `longMs`
(0): the long break in ms, 0 for none, else whole minutes from 1 to 60;
anything else is 0. The 49th is `restSound` ('soft'): how the sound changes
while the glass stands for a rest, 'soft' or 'birds'; any other value, and a
save from before it, is 'soft', and the reset link puts it back to that. The
50th is `pattern` (''): the id of the pattern the glass was set from, one of
the nine of `app.js`'s `PATTERNS` (the store keeps the same nine names,
`PATTERN_IDS`), or nothing; a name that is none of them is nothing. The 51st
came with 1.26.0: `hintTips` (false), the first launch's tips were shown.
Nothing saved is a new install, on which they are due; `app.js` sets it as the
first tip shows. Its `from` gives true for any save without the key, whatever
the save holds, so a save from before the tips, which belongs to someone who
knows the app, comes up with them shown. It is the app's own note and no
choice of the person's: no control of Tune sets it, and the reset link leaves
it alone. The 52nd came with 1.27.0: `aware` ('none'), the awareness theme's
card: 'none', 'month' or a theme's id; anything else is 'none', and the reset
link puts it back to that. `sand` and `finish` stay the person's own while a
theme is on, and so does `frame` ([settings design 3.1](design/settings.md)).
The last two came with 1.28.0 and are notes of the app's own, said once:
`hintMatch` (true), that the background now matches the phone, false only
where the version step changed Daytime; and `hintAwake` (false), that this
device lets the screen go dark. One older record has no control and is read by
nothing, `keepAwake`: it is kept so that 1.27.0 finds the switch as it was
left.

`HourglassSettings.load(storage, search, reg)` gives the values: the
defaults; over them the saved values of the right type; the version steps
(the settings carry `v`; a save of no version, or of version 1 or 2, comes up
with Real sand on, once; one from before version 4 has Daytime turned into
Match phone, with its note due, and a Surround that is off set to move when it
is turned on; the values then say version 4: [settings design
5.1](design/settings.md)); the checks; and the repairs that read two keys
(`?t=300` sets the duration and ends a saved sequence; once it has been
applied, `app.js` takes `t=` out of the address with `history.replaceState`,
every other item kept (`unpreset(search)`), so that a reload is a plain launch
and keeps the running glass; `?t=` also takes the long break and the pattern
away; a rest out of range is no rest; without a rest there is one round;
without a rest and two rounds or more there is no long break; a custom sand
without a colour is its material's sand). `save(values)` writes them back.
Storage that throws, or cannot be reached at all (private mode, storage
blocked), runs with the defaults and saves nothing. `save()` answers true when
the save was written, and nothing when it was not (from 1.26.0: the first
launch's tips ask it). When the load could not read the storage (`getItem`
threw) but writing works, `save()` first reads it again: while that throws
too, nothing is written; once it reads, a save that is missing or is not JSON
is written as usual, and a save that is there is left as it is for the rest of
that launch (the next launch reads it). One failed read never writes the
defaults over the settings. The file reads nothing when it loads, so the tests
load it in Node as it is. After a save that was written, and only then, the
store calls `HourglassSettings.onsave` (from 1.26.0) with the JSON text it
wrote, if a function is there: `app.js` sets one where a native shell keeps a
copy of the settings (below, "The bridge to a native shell"); in a browser it
is `null`.

`app.js` keeps the loaded values as `settings`, writes them and calls
`save()`. Everything that applies a setting stays in `app.js`, in its order:
the grain's pace before the Sim is built, layers before the glass is filled,
the sound engine's fields before the saved character and ambience are checked
against the engine's own, and every control's handler, which saves, tells the
engine and buzzes inside its tap (an iPhone ticks, and asks for motion, only
from inside one). The store draws nothing and binds none of today's
controls. For the plain switches of a later Tune it has
`bindSwitch(el, key, after)`: the switch shows the loaded value from when it
is bound, and when it flips, the value is set, saved, and `after(value)`
called, in that order, inside the event.

To add a setting: one record at the end of the table, after the ones there,
with a `from` if an older save should come up with something other than the
default; then its row, its handler, its line at the boot, its lines in the
Tune trace's driver, and the two kept traces made again. The steps are in
[Engines](engines.md#adding-a-sand-a-glass-shape-a-sound-or-a-setting).
`settings-unit` needs no change for it.

Three checks hold the store, and whatever is built on it, each to a file in
`tools/test/base/`. The loader's file is the app before the store: the
Settings section of the last release before it (1.11.0, whose section is
1.10.0's byte for byte; `tools/test/lib/base.js` names its commit). The two
traces are a reviewed record: each holds the tree named in its file's
`from`. They were first made from that release, then made again whenever a
setting or a control was added on purpose, each time in a commit of its own
that says what changed and nothing else; that chain of commits is what ties
them to the app before the store. (A trace suite run with `--base <commit>`
also runs that commit and prints how it differs from the kept trace: a
report for whoever makes a trace again, which passes and fails nothing.)

- the loader (`settings-unit`, in Node): the old Settings section of
  `app.js`, kept byte for byte, and the store are run on the same 500 saved
  states (keys missing, wrong types, values out of range, saves that are not
  JSON, `?t=` queries, with and without a version, storage that throws) and
  must give the same settings in the same order, the same saved JSON byte for
  byte, and the same again on a second launch. So must the Settings section
  `app.js` has today, the few lines that call the store, run as `app.js` runs
  them: the storage handed over as a function (a blocked storage throws when
  it is reached, and the store reaches it inside its own try), and the query
  given to the preset (a shortcut starts a new glass over a saved session).
  The old section knows the 31 keys the app had then: they are the store's
  first records, in their order, and a record added since is left out of
  this comparison. Four differences are made on purpose, and held: a saved
  theme that is a name every object has (`toString`, `valueOf` ...) is the
  default material, where the old section kept it; and where reading the
  storage throws, the store writes nothing, where the old section wrote the
  defaults; the version in the save is the store's; and a grain of 1 or 2 comes
  up 0. The suite also holds the names: every `settings.…` in `app.js` is a
  record, and every record is named there;
- the boot (`app-boot-trace`, in the browser): for six saved states, what
  the app reads and saves and what it calls on the Sim, the Renderer, the
  sound engine and the motion sensors until it has started, in order;
- Tune (`app-tune-trace`, in the browser): for every control that changes a
  setting, what its tap saves, calls and buzzes, and what follows (the
  cross-fade, the answer to the motion question, the reload a shape makes).
  The controls are named for what they set, not for the page's markup, so a
  new Tune is compared with the same file. Every switch, choice and slider
  of Tune's sheet must be one the trace drives.

A setting or a control added on purpose changes the two traces: each suite,
run with `--write`, writes its file from the tree just run, in a commit of
its own that says what changed and nothing else, and whose diff is read.

## The bridge to a native shell

In the store app the page runs inside a native shell, an iPhone app whose
one screen is a web view on the bundled files. What crosses between the two
is one contract, [The bridge](design/bridge.md): every message and every
field, both ways. The page's half, from 1.26.0, is the section "The bridge" of `app.js`;
the suite `app-bridge` tries it against a stub of the shell
([Tests](testing.md)). The shell itself is in `ios/`: [The iOS app](ios.md)
says how it is built and what it does with the bridge so far.

- **Shell to page, before the page's scripts**: one object,
  `window.HourglassNative` (the contract's version, the platform, the
  shell's version and build, the system's build, the settings the shell
  kept). `nativeMode()` gives it checked, or `null`: in a browser, and for
  an object with one field wrong, which counts as not there. It is the one
  place that says whether the page is bundled; `window.Hourglass.native`
  shows the same. `bundled()` is true when it gives an object, and what the
  page says differently in the store app asks that: the version line (the
  release and the app's build, no worker asked), the sand engine's view where
  the engine's files do not match, and the note of a page that could not start
  ("Hourglass could not start. Close it and open it again." where a browser's
  copy says it is updating). That note is also said by the last lines of
  `index.html`, when `app.js` itself is missing: they cannot ask `bundled()`,
  so they test the object themselves, field by field as `readNative()` does.
  So does the first script in the head of `index.html` (from 1.26.1), which
  puts the settings the shell kept into `localStorage` when the page has none
  there, before the look is read; a save of the page's own is never written
  over. `check-shell` holds the three tests to the same answers. A bundled
  page registers no service worker. The suite `app-bundled` tries all of it
  with the object stubbed, and without it.
- **Page to shell**: messages through one handler,
  `window.webkit.messageHandlers.hourglass` (`shellPort`). `session` is
  what the glass is doing and when it will end, as wall-clock times, with
  a sequence's phases still to end; it is told from `saveSession()`, where
  every change of state ends, and from `tickClock()`, which sees an end
  that moves with no change of state (a turn, a glass on its side, sand
  poured in), the latter at most once a second. `buzz` is every pattern
  `buzz()` is asked for: with a shell the page plays no haptics itself and
  lays no switch over its controls. `look` is the look in use
  (`showLook()`), `settings` the settings as the store wrote them (its
  `onsave`), at most one a second; what is held back goes out as the page
  goes away, and before it loads itself again (`loadAgain()`).
- **Shell to page, while it runs**: `window.Hourglass.shell`, made only
  with the handler. `wentAway()` and `cameBack()` run what the page runs
  when it is hidden and shown (`comeOrGo()`, which the browser's own
  `visibilitychange` calls too), `interruptionEnded()` asks the sound to
  run again, `quickAction(ms)` makes a new glass that waits, and
  `endSignalled(at)` says the shell has signalled that end itself:
  `finish()` then asks for no bowl, no rings and no buzz, and a bowl
  still to ring (`bowlOwed`, `audio.onstate`) is not rung.

That handler is the one test the messages and the calls stand behind:
without it nothing of them runs and nothing is added to the page, so a
browser has the app as it was. Nothing waits for the shell, and a message
that cannot be posted is dropped.

## `sw.js`, `manifest.json`

Offline first. An installed copy is a snapshot of one release: the app's
files (`SHELL`) come only from the cache named by `VERSION`, and only an
install writes that cache, all of the files or none (`cache.addAll`). When
the last file is in, the install reads the server's `sw.js` once more and
fails unless it still names the same `VERSION`: a deploy that came during
the download would leave files of two releases in the cache, and such a copy
is not kept. So an installed copy holds one release. Lookups ignore the
server's `Vary` header (`ignoreVary`): the entries are this release's own
files, and a lookup that missed would miss at every launch. Nothing refreshes
them in the background: a new release reaches a phone only as a new `VERSION`,
whose install fills a cache of its own; the old one is deleted when the new
worker takes over. An install that fails (a file that would not download)
deletes the cache it made and leaves the installed release as it was. Should a
file be missing from the cache all the same (a hole), it comes from the
network, and the worker fills its cache again, whole, but only if the server's
`sw.js` still names the same `VERSION`; if it names another, the worker looks
for that release, whose install fills its own cache (that one launch can run a
file of the newer release beside the installed ones: the one case left in
which two releases meet). Offline, a hole cannot be filled: the page then
finds a script missing and says "Hourglass is updating. Open it again with a
connection." instead of building anything (`app.js`'s pre-flight check, which
`check-shell` tries by running the page's scripts with each one left out; when
`app.js` itself or the style sheet is the hole, the last lines of `index.html`
say it), and the next launch with a connection repairs the copy. Online the
same note reads "Hourglass is updating. Open it again in a moment.": an older
copy with a hole, met by a server that has moved on, fills the hole with the
newer release's file, and that file may need one the old page never loads (the
settings store, from 1.13.0 on, and from 1.28.0 a store of version 4 or later:
`missingParts`); the newer release installs meanwhile and the next launch runs
it. In the store app (`bundled()`, see The bridge to a native shell) there is
no copy to repair and no update on its way: the same note, from the same two
places, reads "Hourglass could not start. Close it and open it again.", with
or without a connection. Other paths under the scope (the launch screens, the
install screenshots) are answered from the cache and refreshed in the
background, as before; offline, a navigation that is not cached gets the app's
page.

The worker answers which release it serves: a message `{ type: 'version' }`
with a port gets `{ version: VERSION }`. `index.html` says the page's own
release in `<meta name="hourglass-version">`, equal to `VERSION`
(`check-release`). The version line in the About sheet shows both, made by
`app.js` (it is also the button that opens the sand engine's view, which
changes nothing of its words): "Version 1.10.0" when they agree; "· offline
copy not installed yet" with no worker or no answer within a second; "· update
1.11.0 ready: close and reopen" when a newer release was installed while the
page ran; "· offline copy 1.9.1" when the installed copy is another release
than the page and not a newer one. While an update waits, the link to the
About sheet at the foot of Tune's Settings tab says so too. In the store app
the line is the release and the app's own build, "Version 1.10.0 · build 42",
and the worker is not asked: the files are the bundle's.

Every path is relative (`./`), including `start_url` and `scope`, so the
app works from a sub-directory such as `/hourglass/`. The shell includes
the GPU sand engine the app loads with Real sand on (`realsand/`: its
modules, its shaders and its licences), so Real sand works offline. The
sand lab's pages (`lab/`, `NETWORK_ONLY` in `sw.js`) are not the app: the
worker leaves them to the network, and a lab page's own requests for the
engine (`realsand/`, `LAB_SHARED`) go to the network too and are never
stored (the worker tells them by the request's client), so the lab shows a
new engine on its next load. The lab never touches the app's cache: a lab
page that meets an engine of another build says so, with both stamps.

## Icons and launch screens

`icons/` holds the SVG source and the PNG sizes the manifest and iOS need.
`tools/icons.html` regenerates all of them in the browser from one SVG
template; it is not part of the installed app. `icons/splash/` holds dark
launch screens for current iPhone sizes, so an app opened from the home screen
never flashes white before its first frame. They are dark in the light look
too, as are the manifest's `background_color` and `theme_color` (a PC
window's splash): a launch screen cannot follow a saved choice, so a light
look's launch shows the dark screen and then the page in paper.

## Running locally

Any static file server works. The page must be served over `http://localhost`
or HTTPS for the service worker to register (in the store app,
`bundled()`, none is registered).

```bash
npm start                      # or: python3 -m http.server 8000
```

Then open `http://localhost:8000/`.

## Deploying to GitHub Pages

1. Merge to `main`.
2. Repository **Settings → Pages → Build and deployment**: *Deploy from a
   branch*, branch `main`, folder `/ (root)`.
3. Open `https://<user>.github.io/hourglass/`.

The empty `.nojekyll` file in the repository root tells Pages to serve the files
as they are, without running Jekyll.

When you change any shipped file, raise `VERSION` in `sw.js` (see Releasing,
below): an installed copy changes only with `VERSION`. An installed app picks
up a new release on its second launch after the deploy: the first launch runs
the release it has and installs the new one meanwhile (the version line in
About then says the update is ready), and the next one runs the new release.

## Releasing

A release is what the service worker installs on a phone: everything in
`SHELL`, under one `VERSION`. A change that is not a release (the documents,
the tests, the lab) needs none of this. For every change to a shipped file:

1. **`VERSION` goes up.** Any change to `sw.js` or to a file in its `SHELL`
   raises `VERSION` in `sw.js`, as a version number greater than both
   `origin/main`'s and the one the branch started from, and `index.html`'s
   `hourglass-version` meta equal to it. Without it, installed
   copies never see the change. `check-release` holds a branch to this.
2. **A new, moved or removed file** has its `<script>` tag in `index.html`
   (if the page loads it), its line in `SHELL` (one path that does not exist
   fails the whole install), and its row in `realsand/LICENSES.md` if it is
   under `realsand/` or `lab/sand/`. `check-shell` and `check-licences` find
   what is missing. A notice added to that file, or changed in it, is typed
   into `app.js`'s `NOTICES` in the same commit: the About sheet shows what
   `app.js` holds, and `check-licences` fails while the two differ.
3. **A change under `realsand/`** raises the engine's build stamp in all four
   places together: `realsand/build.mjs`, the line "Engine build" in
   `realsand/shaders/common.inc.wgsl`, `REALSAND_BUILD` in `app.js` and
   `BUILD_EXPECTED` in `lab/sand/main.mjs`. `realsand-shell` checks that they
   match, and that every module and shader the engine loads is in `SHELL`.
   A fifth follows: `BUILD_EXPECTED` in `lab/light/test.mjs`, which
   `light-page` holds to the engine's, and with it that page's own build
   (`PAGE_BUILD`, in its six files) and the hash `light-page` keeps.
4. **A new, moved or removed file the page loads ships only once the phone
   runs release 1.10.0 or later**, the first with the snapshot worker: its
   version line shows its version with nothing after the number. Before it, an
   update interrupted on its way could leave the installed copy unable to
   start offline until one launch with a connection.
5. **The check group, the suites the change touches, and `app-upgrade`
   run** (see [Tests](testing.md)). Every suite, every `app-*` and `e2e-*`
   among them, runs once a week on `main` instead of before each release (the
   owner's decision of 2026-12-01). Timing checks are judged on a quiet
   machine: a failure under load is run again alone before it counts. Each
   of those full runs is written down in [Test runs](test-runs.md), with
   its commit, its failures and how each went when run again alone: the
   newest entry says which commit was last tested whole.
6. **The pull request adds the release's entry to
   [`CHANGELOG.md`](../CHANGELOG.md)**, at the top: the version, the day of
   the merge, and two or three plain lines on what changes on the phone. A
   store build's "What's New" is written from these entries.
7. **After the merge, the release commit is tagged `v<version>` and the tag
   is pushed:** `git tag -a v<version> <commit> -m "Release <version>"`,
   then `git push origin v<version>`. The release commit is the one on
   `main` in which `VERSION` became that version: the pull request's merge.
   Every store build is cut from a tagged commit, and its tag is on the
   remote before the build is uploaded: the tag is where the build's source
   is offered.
8. **After the merge, on a phone with the app installed:** open it once with a
   connection, close it, and open it again; the version line in About shows
   the new version and nothing after it. Then, in airplane mode, it opens and
   runs.

## Parked branches

Four branches on the remote hold work that was stopped on purpose. All four
are parked until after the store release: until then none is merged, and
none may be merged as it stands. Each entry says what the branch holds, its
state against `main` at `b51c3e1` (release 1.25.0), and what to do first if
it is taken up. An unmerged branch that is not in this list is not parked:
it is work in hand, or a leftover to be settled and deleted.

- **The light lab's test page 6** (the branch whose name ends in `light-page-6`; 7 commits, tip `c889593`; the light lab's test
  page, its two suites and `docs/design/light.md`; no shipped file). Test
  page 6 of the light lab: the page's measuring bursts are sized to the
  device, so that no command buffer holds the graphics chip for more than
  0.8 s, and the results an earlier page kept are still offered after an
  update. **Until it lands, the light test page on `main` is not to be run
  on a phone:** its bursts are of fixed sizes, and on a slow phone one of
  them can hold the graphics chip for longer than the 3 s after which a
  browser ends its graphics process.
  - *State:* it cannot merge as it is. `main` has used page build 6 for
    another change (`PAGE_BUILD` in `lab/light/measure.mjs`, raised with
    engine build 12 in 1.23.1); the branch names engine build 11
    (`BUILD_EXPECTED` in `lab/light/test.mjs`) where `main` has 12; and a
    trial merge conflicts in `tools/test/light-page.test.js`, which keeps
    the hash of the page's files.
  - *First:* merge `main` into it, make its page build 7 in the page's six
    files, name engine build 12, write the hash again, and run `light-page`,
    `light-unit` and `light-page-smoke`.
- **The 3D sand trial's frame-rate page 5** (the branch whose name ends in `sand3d-fps-page5`; 8 commits, tip `26a05d7`; the light lab's
  frame-rate page, its suite `light-sand3d-fps`, and their text in
  `docs/design/light.md` and `docs/testing.md`; no shipped file). Frame-rate
  page 5 for the 3D sand trial: one tap climbs a ladder of cheaper settings
  of the light, measures the sand alone beside it, and stops a run whose
  wait for the graphics gets no answer. `main` has page 4 (`PAGE_STAMP` in
  `lab/light/sand3d-fps.mjs`).
  - *State:* described in its own documents up to its tip. A trial merge
    with `main` has no conflict.
  - *First:* merge `main` into it and run `light-sand3d-fps`, `light-unit`,
    `light-page` and the check group on the merged tree, before the page is
    opened on a phone.
- **`wip/light-sand3d`** (6 commits, tip `83d2626`; the light engine's
  `wgsl/sand3d.mjs` and `light.mjs`, and section 7 of
  `docs/design/light.md`; no shipped file). Round 3 of the 3D sand trial: a
  grain's colour from a low-pass grid of the slice, the bounce tint, pale
  grains kept against the tone, and the glass's veil given back over the
  sand.
  - *State:* unfinished. Its tip ("round 3, build 2") was stopped part way
    and, as its own message says, has never been run or checked. The last
    commit the document describes is `c03443d`, the one before it. A trial
    merge conflicts in `docs/design/light.md`.
  - *First:* go back to `c03443d`, or run and check the tip's change to
    `sand3d.mjs` before anything is built on it.
- **`wip/eng8-tilt-wip`** (12 commits, tip `4da6e99`, paused on 27 November
  2026). The unfinished surface push for steep heaps: left to the solver, a
  bed that is leaned slowly stands too steep and then slides as a block
  (one of the lab's known faults, section 12 of
  [Real sand: the design](design/real-sand.md)); the push sets the sand of
  such a surface moving down it, behind a gate that leaves a poured heap
  alone.
  - *State:* a trial, paused. It starts from release 1.18.0 and changes
    shipped files (the engine under `realsand/`, `app.js`,
    `app/settings.js`, `sand/sim.js`) under 1.18.0's `VERSION`; it names
    engine build 8, and `main` is at build 12. A trial merge conflicts in
    eight files.
  - *First:* build the idea again on the current engine, from the branch's
    own account of it (section 7.2 of its `docs/design/real-sand.md`). Do
    not rebase it, and do not merge it.

## Standing decisions

These hold until a change says otherwise, with its reason.

- **No build step, no framework, no dependency.** What is in the repository
  is what the browser runs. Playwright is a development dependency of the
  tests only. The store app wraps the same files and changes nothing of
  this (next).
- **The store app is a small hand-written Swift shell** (#87) around the
  very files the web release ships: one web view, no app framework, no
  package. Of Apple's own it uses UIKit, WebKit and, for a local notification
  at the end of a glass, UserNotifications (#95).
  The live site in a web view would not be a self-contained app, a native
  rewrite would be a second Hourglass, and a wrapper framework adds packages
  and migrations but no capability. `ios/project.json` is the project; the
  Xcode project made from it is not committed. More in
  [The iOS app](ios.md).
- **The store app's origin is `app://hourglass/`, for good** (#89). The
  page's storage belongs to the scheme and the host: another one would
  start every person from empty.
- **The store app needs iOS 26.0, on an iPhone, in portrait** (#90): Real
  sand needs WebGPU. An older phone keeps the web app.
- **No network code in `ios/`** (#92): no `URLSession`, no third-party
  code. The web view loads nothing outside its own origin, and a link out
  goes to the system. The listing's privacy answer rests on it.
- **Classic scripts for every file the page loads; ES modules only behind
  the WebGPU switch.** `index.html` loads the seven pieces of `glass/` and
  `sand/`, `sound/audio.js`, `motion/motion.js`, `app/settings.js` and
  `app.js` as classic ES5 scripts. A
  syntax error stops a whole file, and an old parser rejects a file that
  holds `import()`, so
  `app.js` stays classic and appends `realsand/boot.mjs`, the only module
  the app loads, and only where `navigator.gpu` exists (and the hidden
  setting `realSand`, which only the tests turn off, is on). `check-shell` checks every classic script for module syntax,
  `import()` and the kinds of syntax newer than ES5 that it lists
  ([Tests](testing.md)). The
  Node suites load the pieces, joined, as one classic script into isolated
  contexts, two versions side by side (an old `physics.js` beside today's
  pieces), which ES modules would not allow without a flag.
- **The classic sand is always built.** It is the glass's model under Real
  sand too (its geometry, capacity, cracks and flaws), the source of every
  fill of the GPU sand (each grain's place and colour), the record the sound
  reads, and the fallback in the same frame when the GPU sand fails.
- **The baselines.** The sand and its picture are pinned to earlier
  versions read from git: f446085's `physics.js` (`sim-identity`: with
  nothing moving, every grain lands as it did; `sim-flip`;
  `render-regression`: with no cracks, the picture pixel for pixel, and
  `drawSand`'s time within 5 %), f446085's `audio.js` (`audio-levels`: the
  sand's level), and 7f71786's colour table (`sim-tone`: layered sand off is
  the table it always was). The settings are held to release 1.27.0, 422c49c
  (`base.REV_127`), the last before Tune lost its switches: its own store and
  its own page read what this one saves (`settings-unit`, `app-upgrade`,
  `app-look`). A change that only moves code passes them with
  no change of baseline; a change to the drawing that must change pixels
  ships its new baseline in a commit of its own, reviewed. What the app
  does with its settings is pinned the same way, to files kept in
  `tools/test/base/` (above, under `app/settings.js`): a Tune that changes
  what a control does, on purpose, ships its new trace in a commit of its
  own.
- **Every shipped change raises `VERSION`** (above).
- **The service worker takes over at once** (`skipWaiting`,
  `clients.claim`): an app on an iPhone's home screen is suspended far more
  often than it is closed, and an update would otherwise wait for days.
  So the snapshot holds at load: the files a page loads as it starts come
  from one release, but files it loads later (the engine's modules and
  shaders) can come from a newer one; the build stamps catch that, and the
  page keeps the classic sand until its next launch.
- **Every release is installed whole or not at all** (the snapshot worker,
  1.10.0): no file of the app is refreshed on its own, a failed install
  leaves nothing behind, and a hole is filled only from the same release.
  The cost: a change shipped without a new `VERSION` never reaches a phone,
  which is why `check-release` runs on every pull request.
- **Real sand is the only sand** (the default from 1.10.0, [settings design
  5](design/settings.md); from 1.22.0 Tune has no switch for it): the app
  never writes it off, and the classic sand is the fallback, always there to
  run instead. Why it runs is said in the sand engine's view (from 1.26.0),
  which the version line opens, and in the report that view and
  `?debug=sand` copy (until 1.22.1 a quiet line at the foot of Tune's Sand tab
  said it; from then to 1.25.0 the report alone did, which an installed app
  could not reach). Beside it, which sand runs shows only in the colophon of
  the About sheet, "on the graphics chip" while Real sand runs, and in a
  takeover's toast. A browser that cannot have it is remembered by its user
  agent and tried again after seven days, an iOS update that changes the user
  agent or a new engine build. One where Real sand has run before is not
  remembered so (from 1.23.1): no adapter there is a pause for that launch. A
  graphics device lost for any reason, the browser's own `destroyed` too,
  gives the sand to the classic engine in that frame, running or not; no new
  device is made by itself within 30 s of a loss, and at most two in a page
  session ([engines](engines.md), "A lost device"). The setting `realSand`
  stays as a hidden switch: the settings' version 3 turned it on once for
  everyone (a save of 1.21.1 could hold the old switch's off), and the test
  harness seeds every page with a version-3 save with it off
  (`tools/test/lib/seed.js`), the classic sand, unless the test asks for Real
  sand.
- **One place decides which way the glass leans** (from 1.22.1):
  `gravTarget(m, held, base)` in `app.js`, from the phone's motion
  (`motion.heading`, `motion.flat`) and the clock's turn (`grav.base`, set
  by `tiltSwap()`): lying flat the glass stands as the clock has it, held it
  follows the heading. The replays run that function from `app.js` itself
  (`tools/test/lib/replay-offline.js`), and whatever comes to read the
  glass's pose (tilt physics, a light that stays in the room) reads it
  there, not the sensors.
- **What an iPhone allows a web app** decides a good deal: motion permission
  is forgotten when the app is closed, so it is asked for by a tap at each
  launch; there is no vibration API, so a tap is felt through a switch control
  under the finger; a locked phone stops the page, so the bowl is heard only
  while the app is on screen, which the app therefore keeps on while the sand
  runs; WebGPU needs iOS 26; the screen wake lock needs iOS 18.4 in a
  home-screen app; a home-screen app keeps its own storage and opens at its
  own address. The [guide's browser notes](guide.md#browser-notes) say what
  each means for the person using it.

## Design documents

`docs/design/` holds the designs the code was built from. A code comment
that cites "(design N)" or "(design N.M)" means that section of [Real sand:
the design](design/real-sand.md). "(settings design N)" means that section of
[Settings: the design](design/settings.md), which holds the settings design's
sections as they are built: so far section 2 with 2.2 (Tune in four tabs and
their one height), section 3.1 (the awareness themes' record), sections 3.3
and 3.4 (the Sound tab's and the Settings tab's rows) and section 5 (Real sand
as the default). "(bridge design N)" means that section of [The
bridge](design/bridge.md), the contract between the page and the store app's
native shell. [Awareness themes](design/themes.md) holds the table of the
themes, its sources and its sign-off, the rule for them, and every word they
show.
