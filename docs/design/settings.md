# Settings: the design, as built so far

The settings design plans Tune's overhaul in steps, each its own release.
This file holds the parts that are built, each in short: section 2, Tune in
four tabs (release 1.13.0); section 3.1, the awareness themes (release
1.27.0); sections 3.3 and 3.4, the Sound tab's and the Settings tab's own rows
(release 1.17.0, and 1.28.0, "Fewer switches", which settled what had one
right answer); and section 5, Real sand as the default (release 1.10.0).
Section numbers are the design's own, so that a code comment can cite
"(settings design 5.2)". The guide says what each row does; the sands and
finishes (1.14.0) and the glass shapes (1.15.0) are described in
[Architecture](../architecture.md) and the guide.

Section 5's **Real sand** row went in 1.22.0 (Real sand is the only sand,
the setting a hidden switch the tests use), and the line at the foot of
the Sand tab that took over its words while the classic sand stood in went
in 1.22.1: what 5.2 says the row says, and its `data-state`, held until
then. From 1.22.1 to 1.25.0 the state and the reason were kept for the
report alone (`?debug=sand`), and nothing on the page said why the classic
sand stands in; from 1.26.0 the sand engine's view, which the version line
opens, says them, and copies the report ([Architecture](../architecture.md)).

---

## 2. Tune in four tabs

Tune is one sheet of four tabs, Sand, Glass, Sound and Settings, one panel
shown at a time. (The fourth read "Time" to 1.27.0. Only its word changed: its
key is `time` in the page, in the code and in `tuneTab`, so no saved value
moved and an older release opens the same tab.) The tab shown last is saved
(`tuneTab`) and Tune opens on it, at its top. The tab row is a tablist: one
tab selected and alone in the Tab order, the arrow keys, Home and End moving
between the tabs. Everything that can be set in Tune is in one of the four
panels.

A row of Tune is there when it does something: the fade only with an ambience,
the sound of a rest only for a glass with one, the choice for silent mode only
where the browser gives a page one, the button that builds a shape only for
another shape than the one in use. A row that is away keeps what was chosen in
it.

### 2.2 One height

The sheet has one height on all four tabs: its top edge sits 44 px under
the neck of the glass as it is drawn (`TUNE_GAP` in `app.js`), so that the
upper bulb, the neck and the stream stay in view while anything is chosen.
It is never shorter than 220 px (`TUNE_MIN`); a phone on its side keeps the
older limit, 28 px from the top. A tab too long for the sheet scrolls
inside it, and the tab row stays where it is.

## 3. The tabs' own rows

### 3.1 The Sand tab: the awareness themes

From release 1.27.0 the Sand tab begins with one line of cards, the
[awareness themes](themes.md). They need one record, the 52nd: `aware`, the
card chosen, `none` (as the app comes, and for a save from before it),
`month` or a theme's id. The person's own sand and frame need no record of
their own to go back to: while a theme is on, `sand` and `finish` stay the
person's, and what the glass shows is worked out from `aware` and, for
`month`, from the date. So the theme of the day is never saved, None gives
back exactly what was there, and a page from before the themes opens the same
save with the person's own look. A sand or a frame changed by hand under a
theme is the one time the theme's are written into `sand` and `finish`.

The frame follows the same rule (from release 1.28.0). A theme always shows
its frame, but `frame` stays the person's: false is a glass without one, the
frame *None*, and it stands saved under a theme. What is shown is worked out
(`frameShown()`: a theme's, or `frame`), so the card None, a month without a
theme or a sand chosen by hand gives the bare glass back. Only a finish
chosen by hand writes `frame` true, only *None* writes it false, and the reset
link puts it back. *None* is the page's own choice and no finish: it is in
neither the registry of the finishes nor `finish`, which keeps the last one
chosen.

The theme a glass runs in belongs to the glass, not to the settings: while
This month is chosen the kept session (`hourglass.session.v1`) says it
(`aware`, empty for none), so that a glass opened again on another day runs on
in the look it began in.

### 3.3 The Sound tab

In the order of the page: the volume; the ambience, with its fade before the
end; the sand's sound; When time is up; Balance; the sound of a rest; Surround
for headphones; silent mode. Each has a default that is the sound as it was
before the row came.

- **The fade** (`ambFade`: 0 for off, else the stretch in ms) is one switch,
  shown with an ambience. On is the last 5 minutes. A saved 1 or 10 minutes,
  a choice to 1.27.0, is still a good value and goes on until the switch is
  turned off; the note under it names the stretch in force, "at most", for a
  glass shorter than twice that fades over its last half.
- **When time is up** is one choice over three records: *Silent*, or how often
  the bowl rings (`bowlRings`: once, three times, or until a tap). *Silent*
  is what a bowl that is off (`chime` false) or at level 0 (`bowlLevel`)
  shows, and nothing saved is rewritten to show it. Chosen, it writes `chime`
  false and keeps the rings and the level; a ring writes `chime` true and
  itself, and gives a level of 0 its default back. One tap is one save. The
  records stay as they were because the store app's shell reads them ([the
  bridge](bridge.md), 4.4).
- **Balance** is a row that unfolds the three levels: the ambience's
  (`ambienceLevel`; with an ambience, or with *Birds* and a rest), the sand's
  own sounds and the glass's (`sandLevel`), and the bowl's (not with
  *Silent*). It comes folded, always, and says "Balance: sand off" with the
  sand at 0. A bowl's slider drawn to 0 shows *Silent* at once, but its row
  stays until the slider is left, or it would vanish under the finger.
- **During a rest** (`restSound`), shown for a glass with a rest.
- **Surround for headphones** (`spatial`) is one switch. Whether the water
  moves in it is `spatialDrift` and the system's Reduce Motion together; the
  switch reads that record and never writes it, so that an *Around* chosen to
  1.27.0 stands still through off and on. The reset link puts it back to
  true.
- **Play in silent mode** (`silentRing`, the page's audio session) is the
  last row, and there is none where the browser lets no page choose.

### 3.4 The Settings tab

First the rows without a heading: Real motion (from the Sand tab, 1.28.0),
Show when it ends (`endsAt`) and Haptics. Then *While it runs*: Breathing pace
with its paces, and Full Zen. Then the six quick durations under the glass,
each set by the person with the custom-duration dial (`quick`). The tab ends
with three quiet links: How it works, About, and Reset look and sound.

About holds what stood at the foot of the Sand tab to 1.27.0: the version
line, which opens the sand engine's view, and the sentence that counts the
grains. The view closed gives About back, and About closed gives Tune. While a
newer release waits, the link itself says so ("About · update 1.28.1 ready").

The reset link puts the look and the sound back as a new install has them: a
first tap asks, a second does it, and everything else is kept. The question
stands until another tab is shown, another sheet opens or Tune closes. (To
1.27.0 it gave up after three seconds, which is short for whoever listens to
the page.) It puts back what has no control any more too: a fade of 1 or 10
minutes, and water that stands still.

**The screen** has no row. It is kept on while the sand runs and while the
bowl is still to ring. `keepAwake`, the switch to 1.27.0, stays a record,
unread, so that an older release finds it as it was. A device that refuses is
told of once (`hintAwake`): only after a Start or a resume by hand, and only
when a request made within a touch that counts was refused too, for some
browsers want a touch first.

---

## 5. Real sand as the default

Real sand (the GPU sand engine, [Real sand: the design](real-sand.md)) is on
by default. Where it cannot run, the classic sand runs as it always has,
and the app says why; the switch is the person's alone.

### 5.1 The setting and the migrations

- `realSand` defaults to `true`.
- **The settings' version.** The settings carry `v` (4 today). At load each
  version step newer than the save's `v` runs once, on the saved values,
  before they are checked; a save without a numeric `v` is older than all of
  them. After loading, `v` is the newest (the typed copy of the saved keys
  would otherwise carry an older `v` over the default). A step is for what a
  save cannot say by itself:
  - **Version 2** (1.10.0): `realSand: true`. Every launch before 1.10.0
    saved `realSand: false` (boot saves the whole object), so such a save
    cannot tell "never touched" from "turned off".
  - **Version 3** (1.22.0): `realSand: true` once more, for the switch that
    could have turned it off is gone. From then on a saved `realSand: false`
    is kept (the tests' hidden switch).
  - **Version 4** (1.28.0), two lines. Daytime is gone from Background:
    `background: 'hours'` becomes `'system'`, *Match phone*, and `hintMatch`
    false, so that a note says so once. And `spatialDrift` becomes true where
    `spatial` is false: off may hide an *Around* once tried, and the switch
    that is off then means the moving water when it is turned on.

    The script at the top of `index.html` reads the saved text before any
    step has run. It therefore still knows the word `hours`, or the first
    launch after the update would open in the wrong look.
- **A choice that is gone, without a step.** `sandLight` and `grain` are
  still records, and their `valid` answers false to every value, so *Soft*,
  *Fine* and *Finest* come up as the defaults and are saved so. This is the
  one place where a release does not give an older one everything back: on
  1.27.0 again, those and Daytime have to be chosen again. Everything else
  1.27.0 can show is as it was left, `keepAwake` among it (`settings-unit`,
  BACK AND FORTH, against 1.27.0's own store).
- Every other migration is keyed on the absence of its own key in the raw
  saved object, never on `v`, so each can ship alone in any order.
- **A new engine build gives a device that gave up a fresh try.**
  `realSandBuild` keeps the engine build that `realSandFails`, `realSandWhy`
  and `realSandNa` were found with. At boot, a build other than
  `REALSAND_BUILD` clears the three and stores the new build.

### 5.2 Not available: never greyed for good

- **No WebGPU at all** (`navigator.gpu` missing): the row said *Needs WebGPU
  (iOS 26 or later). Tap to try again* (until 1.22.0; the report says so
  now). It costs nothing to find, so it is
  found again at every launch, and nothing is stored: the first launch
  after an iOS update that brings WebGPU has Real sand.
- **WebGPU, but no adapter or only a software one** (`noadapter`,
  `fallback`): this costs a load of the engine's modules to find out. The
  failure stores the browser's user agent in `realSandNa` (and the reason in
  `realSandWhy`). While `navigator.userAgent` is that one, a launch knows
  it is not available without requesting anything under `realsand/`.
  An iOS update that changes the user agent ends it at the next launch; so
  do seven days (`realSandNaAt` holds when it was found), since whether an
  update changes a home-screen app's user agent has not been seen on a
  phone.
- **A restart is not a verdict.** The same failure from a start made again
  in a session that saw the chip reset, lost or not answering (the
  watchdog's new engine, the retry of a start that a reset cut short) may
  only be the chip on its way back. Nothing is stored or counted: the row
  said *Real sand could not restart; it will try again next launch* (the
  report says it could not restart now), the
  classic sand runs for the session, and the next launch tries again.
- **A failure in a page that was put away is not believed.** iOS may refuse
  an adapter to a page in the background. A capability failure in a start
  during which the page was hidden at any time is treated as a start cut
  short by hiding: nothing is stored, and it is tried again once the page
  is in view.
- **The switch is never disabled** (until 1.22.0, when it went). In this
  state the switch showed off and the note ended with "Tap to try again"; a
  tap cleared `realSandNa`, `realSandWhy` and `realSandFails` and reloaded,
  as the switch always did.
- The app never writes the setting off.
- The row carried its bare state in `data-state` (`on`, `starting`, `off`,
  `na`, `failed`, `gaveup`, `updating`, `lost`, `paused`), so tests read the
  state, not the wording; from 1.22.1 they read the report's `state`.

### 5.3 The launch

The classic sand shows first and Real sand cross-fades in once the engine
has drawn its first frame (0.6 s in Chrome to 3.4 s in a home-screen web app
opened cold, on an iPhone). The design holds the dark opening veil up to 1 s
longer for that frame, so that most launches open straight on Real sand: the
veil waits while Real sand is starting, at most 1 s from the first frame, then
fades up as before. A reload that should open at once ("Use Lozenge", a
shape's button) sets sessionStorage `hourglass.openNow` before it reloads; the
boot takes the key and does not wait.

### 5.4 The hang watchdog

The one failure nothing else covers: the GPU stops answering without losing
the device. Frames in flight are let go by the pace valve after 3 s, the
next run takes the last readback slot, and from then on every frame is
skipped: the picture freezes while the clock runs. The engine's own stall
rule counts runs, and no run is made then, so it never fires.

- **The rule** (in `app.js`, so that no engine file changes): while the GPU
  sand is the app's sim, the page is in view and drawing frames, and the
  engine is awake, the app reads the engine's count of readbacks every
  250 ms. If it has not moved for 4 s of wall-clock time, the GPU is taken
  as lost. An idle, paused or finished glass whose sand is still puts the
  engine to sleep, and a sleeping engine reads nothing back, so its clock
  starts again; so does the page coming back into view, and any second in
  which no frame was drawn.
- **Then** the loss path: the engine's ledger to the CPU Sim (`syncCpu`),
  the CPU sand in this frame with the clock untouched, a toast and the note
  *Real sand paused: the graphics chip stopped answering*, the stopped
  engine destroyed once the canvases have cross-faded, and a new engine
  after 2 s once the page is in view. The third time within ten minutes is
  final: the classic sand for the rest of the session, with its note.

### 5.5 What no longer applies, and what changes with it

| item | with Real sand on |
|---|---|
| Grain | Gone from Tune with 1.28.0. (To 1.27.0 it was hidden while the setting was on and the state was `on`, `starting` or `lost`, and shown otherwise.) |
| "Shaking it hard can crack the glass" (Real motion's note) | Hidden while the setting is on and the state is `on`, `starting` or `lost`, since Real sand's glass does not crack; shown otherwise (the classic sand runs, or will for the session). |
| "Uses more battery" | Removed from the row. |
| Crack hints, "spilled" in the colophon | Never fire under Real sand; nothing to change. |

### 5.7 Tests

- **The harness** seeds every page: `{ v: 3, realSand: false }` merged under
  whatever the test seeds in `hourglass.settings.v1`
  (`tools/test/lib/seed.js`), so the suites go on measuring the classic sand;
  a test seeds `realSand: true` to have Real sand, or `rawStorage` for exactly
  what it gives. The suites that open the app outside the harness
  (`render-app`, `audio-api`, `lib/replay-iphone.js`) seed the same.
- **`app-realsand`**: the existing cases read `data-state`; new cases
  DEFAULT-NA (and NA-HIDDEN), DEFAULT-MOCK (with the opening), MIGRATE,
  BUILD and HANG, each with its control.
