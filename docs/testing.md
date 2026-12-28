# Tests

Development-only tests live in `tools/test` and are not part of the app (the
service worker does not cache them). They need Node 22 and Playwright with
Chromium:

```bash
npm install && npx playwright install chromium
npm test                       # every suite, one line each (about 45 minutes)
npm run test:physics           # the simulation only, in Node (about 3 minutes)
node tools/test/app-gestures.test.js     # any single suite
node tools/test/run-all.js --port 8900   # every suite on one port, one after another
node tools/test/run-all.js --log run.md  # and the run written down, for docs/test-runs.md
node tools/test/run-all.js realsand-gpu  # Real sand on WebGPU in software (only when named)
node tools/test/run-all.js check-        # the check group, in Node, in seconds
```

- `check-*`: the check group, in Node, in seconds, each rule with a control
  that must fail. `check-shell`: every file `index.html` (a name without
  quotes too), its stylesheet (`url()`, `@import`) and the manifest name
  exists and is in the service worker's `SHELL` (the launch screens and the
  install screenshots excepted from `SHELL`), the page's three inline scripts
  (the settings the store app kept, the look before the first paint, the
  "Hourglass is updating" note) are held to the same syntax rule as the files,
  every `SHELL` path exists, once, and no classic script (the page's and
  `sw.js`) has module syntax, `import()` or any of the kinds of syntax newer
  than ES5 that the check lists (`=>`, `let`, `const`, template strings,
  `class`, `?.`, `??`, `async`, `await`, for-of, `...`, `**`, generators,
  default and destructured parameters, shorthand methods). It scans line by
  line and is not a parser: shorthand properties, computed keys and a
  destructuring assignment are not seen. And whichever of the page's scripts
  is missing from the copy, `app.js` says the page is updating instead of
  throwing (the scripts are run in the page's order, in a bare context, with
  each one left out). With the native mode object a shell sets
  (`window.HourglassNative`, [the bridge](design/bridge.md)) it says
  instead that the app could not start, online and offline, and so do the
  last lines of `index.html`; an object with one field wrong is none. Those
  last lines test the object themselves, `app.js` not being there to ask:
  their test and `app.js`'s `readNative()` must give the same answer, the
  table's, for every object of `lib/native-table.js` (47 damaged, 7
  sound, among them each field at the limit of its length and one past it),
  for one with a getter that throws and for none at all; a copy of
  the page whose test leaves one field out must differ on just those
  objects, and so must one with any one limit moved by one. The same holds
  for `keptSettings()` in the head of `index.html`, which gives the settings
  the shell kept: they must be those `readNative()` gives, with sound
  settings put into every object that has none, and a copy that leaves out
  any one of its tests, or has any one limit moved, must differ.
  `check-licences`:
  every file under `realsand/` and `lab/sand/` is in `realsand/LICENSES.md`,
  every file the table names exists, and a file of the page (the root's, and
  the scripts `index.html` loads wherever they live) or the lab that states
  the project's licence says GPL-3.0-or-later. And the notices: each licence
  the table names for an original (MIT, BSD-3-Clause) has one notice in the
  file, a heading that names it and then its text in a fence, with a copyright
  line and the licence's own words whole (each part of the licence begins and
  ends as it does, in order, and it has the licence's count of words); the
  About sheet shows them (the "About and licences" section of `app.js`, with
  the two functions it takes from elsewhere in the file, is run as it is on
  a stand-in page, its link tapped, and the notices in what it built are
  the file's: the same names in the same order, word for word, white space
  apart); and the tag the sheet names is "v" and `index.html`'s
  `hourglass-version`, which is `sw.js`'s `VERSION`, read where the version
  line reads it and typed nowhere (on a stand-in page of another version the
  same code names that one), beside one link that goes to the repository's
  own page, never a tag's, and opens outside the app. The controls: the
  file without a notice, with one cut short, without a copyright line, with
  words gone from its middle, with a heading that names no licence; copies
  of `app.js` without a notice, with a word misspelt, a paragraph gone, a
  sheet that leaves the texts out, a notice under another name, and the
  file changed where `app.js` is not; a tag typed, a page whose version is
  not the worker's, a link to the tag's address, a link without
  `rel="noopener"` or without `target="_blank"`, a sheet that names no tag.
  `check-release`: a branch that changes a shipped file
  (`sw.js` or a path of its `SHELL`) raises `VERSION` above both the
  merge-base's and `origin/main`'s, as a version number, and `index.html`
  has its `hourglass-version` meta, equal to it; and the `VERSION` an
  installed copy reads from the server's `sw.js` (the worker's own
  `served()`, taken from `sw.js` and run on its text) is the one running
  `sw.js` gives (copies with the line in double quotes, with a comment above
  it naming another `VERSION`, or with the value built from parts must
  fail); it needs `origin/main` (`HOURGLASS_MAIN=<ref>` names another). `check-harness`: the test guards
  themselves: `tools/test/lib/paths.js` reads the page's scripts from
  `index.html`, a suite that still reads one `physics.js` fails at once, the
  browser harness refuses a tree that lacks a script the page loads, naming it,
  no suite types how many rows Tune has (the number is `ROWS` of `lib/tune.js`,
  and the suites that compare with it are named in the steps for a new setting,
  [Engines](engines.md#adding-a-sand-a-glass-shape-a-sound-or-a-setting)),
  `run-all.js` fails when its filter matches no suite, with `--log` it
  writes the run down (on a made-up folder of suites that is a git checkout
  of its own: the command, the commit and that the tree is clean, its own
  log aside, also where the log is in a folder new to the checkout, and a
  file added said; the start; each suite's result, seconds and last line; a
  failed suite's checks, a bar and a backtick made safe; the suites that
  run only when named left out of a plain run and named apart; a second run
  written after the first; a runner that writes no log, one that writes a
  failed suite down as ok, one that runs `realsand-gpu` with the rest, one
  that counts its own log as a change and one that has git name a new
  folder and not the files in it must fail), and
  every suite that needs no browser is either in GitHub's list or in the
  check's own list of the eight a pull request leaves out, of which the
  weekly workflow's list holds all but `sim-perf`, the one left to a run by
  hand (a weekly list without one of them, with `sim-perf`, with a suite
  the pull request runs or with a name twice, and a workflow with no
  schedule, with a shallow checkout or with no start by hand, must fail);
  and every question a suite asks
  a page through the harness (`t.eval`, of `stubs/harness.js` and
  `lib/replay-iphone.js`, through `lib/ask.js`) ends after 30 s with an
  error that names it, and an answer of more than 20,000 values is refused
  in the page with a message that says so (a typed array is one value; one
  question may raise the count with `t.eval(fn, arg, { max })`; a harness
  whose `t.eval` asks as before is found out).
  `check-registry`: the sound cards of `index.html` and the
  registry of `sound/audio.js` say the same (the ids, names and icons of
  `HourglassAudio.characters()` and `.ambiences()`, in order, each card a
  choice of its group); a character, an ambience or a glass shape that is
  not whole is refused by name (`defineCharacter`, `defineAmbience`,
  `addShape`), and so is one with a field nothing reads, which is a field
  misspelt (the fields the records hold are pinned to the fields a record
  may); and the shapes of `glass/shapes.js` are whole records that
  `checkShape` finds nothing wrong with.
  `check-pieces`: the seven pieces of `HourglassPhysics` (`glass/` and
  `sand/`, in the order `index.html` loads them) fit together. Each piece's
  top-level names are found exactly (its text run without its wrapper in a
  fresh context, with Node's `vm`, no parser); every name it uses that
  another piece declares (comments, strings and regular expressions blanked,
  a name after `.` and an object key left out) must be in its import line,
  and every import must be exported, on the same `P` or `_`, by a piece
  loaded before it; every export is a name the piece declares; and each
  piece says it ran and, but the first, waits for the one before it, which
  is also run: with each piece left out in turn, no piece after it adds a
  name. A failure names the piece, the name and the line. Its controls: an
  import line without one name, the pieces in reverse order, an import from
  the wrong namespace, an export of a name not declared, a name read in code
  but only named in a comment or a string, a piece that does not wait and
  one that does not say it ran.
  `check-ios`: what the store app ([The iOS app](ios.md)) is built from,
  without Xcode. The Swift sources are read as text, comments and strings
  told from code; no Swift is compiled. The version is `sw.js`'s, and the
  project (`ios/project.json`) holds no version, bundle identifier or team
  of its own. The staged files are `SHELL` and `LICENSE`, and a real staging
  into a temporary folder holds just those, byte for byte. Every message
  `app.js` posts has its case in the shell. Every field the shell reads of a
  message is one the page sends in a message of that type, and the fields of
  a phase are held apart from the session's own. The words sent as values
  (the states, the kinds of a phase, the looks) are the contract's on both
  sides. Every call the shell makes is a function of
  `window.Hourglass.shell`, and the native mode object has the fields the
  page reads. So one of these names changed on one side alone fails. A new
  field that the page sends and the shell does not read is no fault. What
  the shell does with a message is not looked at here: the unit tests of
  the app read one of each type. The shell adds one user
  script to the page, the native mode object at the document's start, and no
  other. It tells the page nothing of the safe areas, so the page must watch
  them by itself:
  `index.html` has `#safe`, the style sheet gives it the safe areas as its
  padding, and `app.js` watches its border box and measures the glass again
  when it changes. That the glass follows is not seen here: `app-mode`
  (SAFE) sees it in a browser, and a unit test of the app changes the safe
  areas in the simulator and holds that the glass follows with no `resize`
  event. The two notices of
  `realsand/LICENSES.md` are the texts they were (by a hash), and the project
  uses no package. `Info.plist`, as the project gives it, has the launch
  screen, the scene, portrait, iPhone and iOS 26.0, and none of the keys the
  app must not have; the privacy manifest is a whole property list. The
  three quick actions have the seconds of `manifest.json`'s shortcuts, in the
  same order, with the plain durations as titles. The
  origin is `app://hourglass/` in the code and in the guide, the Web
  Inspector is off by default, and the shell's content types cover every
  kind of file in `SHELL`. The Swift sources of `ios/` use no network API,
  the app imports four Apple frameworks and no other, and no source of
  another kind may lie there. It also holds the bowl's two sound files:
  16-bit PCM WAV, under 30 seconds, at most 2,000,000 bytes, neither silent
  nor clipped, ending in silence, and the very files `tools/render-bowl.js`
  made, by their hashes. Those two are the only sound files `ios/` may hold,
  and the names the notifications ask for (`EndSchedule.swift`) are theirs. A
  request is given the sound of that name, the system's only where the file is
  missing, and none where the notice has none. The soft bowl's file is quieter
  than the other by as much as `chime()` makes it in the app, within 0.5 dB.
  Whether the bowl is heard is asked by the shell as by the page: the four
  settings of `ringsHeard()` in `app.js`, with the names, the types, the
  defaults and the checks of `app/settings.js`. The page's own store and rule
  are also given the texts in the table of `BowlSettingsTests`, and must answer
  each as the table does. The iOS job runs the unit tests, the UI tests and the
  system tests in this order and says that its simulator is new, the smoke
  test then holds that the question about notifications comes, and only the
  app's own source asks it. That job has two legs, `macos-26` with Xcode 26
  and `xcode-27` with a pinned Xcode 27 and a pinned iOS 27. Neither is a
  larger runner, neither stops the other, and each keeps its results under its
  own name. Which steps run is worked out from the workflow's conditions, for
  each leg and event: on `macos-26` everything, always; on `xcode-27` the
  build always, and the simulator, the tests and the results only once a week
  and by hand. The workflow must have both those triggers, and a build or a
  test that fails must fail the job. The step that chooses the simulator is
  run on made-up lists of devices: it takes the plain iPhone of the newest
  iOS, or of the version its leg names and of no other.
  Its controls are copies
  of these files with one thing wrong, more than a hundred of them. A web
  change can fail it: a new kind of file in `SHELL` needs a row in
  `ios/App/WebFiles.swift`, and a new message to the shell needs its case in
  `ios/App/PageMessage.swift`.
- `node tools/ios/stage.js` puts the files of the web release where the iOS
  project takes them: it empties `ios/build/web/`, copies in the files of
  `SHELL` and the root `LICENSE`, and writes the version, the build number
  (`--build <n>`) and the bundle identifier (`--bundle-id <id>`) to
  `ios/build/Version.xcconfig`. It prints the count and the size, and stops
  with an error when a file is missing. `--out <dir>` stages elsewhere, which
  is how `check-ios` tries it. `ios/build/` is not in git.
- The Swift code is built and tested on GitHub, on a Mac, by the iOS
  pull-request job: [The iOS app](ios.md) describes it. What the unit tests
  of the newer parts hold:
  - **The end of a glass (#95).** `EndScheduleTests` holds which
    notifications a session gives, and `EndSignalTests` going away and coming
    back, with a stand-in for the system and a clock of its own: also a
    return just before the end, at it and 100 ms after it, and going away
    twice with the end in between. `EndNotificationsTests` holds that a
    request carries the bowl's own sound and that the bowl's two files are at
    the root of the built app. Apple does not say how two sounds compare, so
    a way of comparing is used only if it is right about sounds that are
    known. A probe line says what was compared, and `check-ios` holds the
    line of the source in any case. The class also hands two notifications to
    the simulator's own system without permission: the system answers and
    keeps none, so this shows nothing about taking them back. None of these
    tests asks for permission.
  - **Whether the bowl is heard (#95).** `BowlSettingsTests` has a table of
    settings' texts, each with its answer: each of the four settings by
    itself, missing, of another type and out of range. `EndScheduleTests`
    holds that the notifications are the same but for their sound.
    `EndSignalTests` holds that the settings of the moment of going away
    count, and what becomes of ones that come later. A test in `BridgeTests`
    holds that the settings the page tells get there. `EndNotificationsTests`
    holds that such a request has no sound, not even the system's, and that
    one that comes with the app on the screen is shown without one; a probe
    line says which requests had a sound.
  - **Taking the notifications back (#95).** `TakenBackTests` needs the
    permission, so it is in a target of its own that runs after the smoke
    test has answered "Allow". It holds that two notifications wait in the
    simulator's own system, that the end's alone is left when it is to be
    kept, and that none is left when all are taken back. It lets one more
    come while the app is in front, and holds that it is shown, and then
    gone. Another, without a sound, must be shown as well. In the job it
    fails if the permission is not there. Elsewhere it is skipped then. The
    locked phone is not tested: #108.
  - **The word to the page (#95).** A test in `BridgeTests` gives the app's
    own web view a bridge with a clock of the test's, and writes down the
    calls in the page. It holds `endSignalled` before `cameBack` on a return
    after the end, `endSignalled` alone a second before the end, and none on
    an early return.
  - **The haptics (#97).** `HapticPatternTests` holds what each pattern the
    page sends becomes, and odd ones: empty, zeros, an even count, far too
    long, more than three taps. `HapticsTests` plays to a list in place of
    the phone: the gap of a crack is kept, a new pattern drops the rest of
    the old, nothing is played while the app is not active, and an end the
    shell signalled is left out while another is played. A test in
    `BridgeTests` takes the two together through going away and coming back.
  - **The quick actions (#99).** `QuickActionTests` holds the table of the
    quick actions, their address and the items in the built app. It loads a
    page with `?t=900` and looks for 15 minutes chosen and waiting. It also
    gives the app's own page a quick action, once while it runs (no reload)
    and once with its functions taken away (loaded again with the glass). The
    Home Screen's own menu is not tested: it is looked at on a phone. Nor is
    a launch from an item: `check-ios` holds the lines that hand the item on
    and keep its glass for the first load.
  - **The smoke test.** Its tap is the first Start, so the system's question
    about notifications may come up there: the test looks for it in
    SpringBoard, answers it with Allow, and says in a `HOURGLASS-PROBE` line
    what it found. In the job the question must come, and not before the tap:
    the job says that its simulator is new ([The iOS app](ios.md)). Anywhere
    else the test passes without the question too. At its end it opens Tune,
    its Settings tab and About, and says in a line of the same kind which sand
    the colophon there names ("Real sand" or "the classic sand"; "not told" is
    a way in that no longer finds the sentence). That line fails nothing: it
    is to be read in the job's log.
- `node tools/render-bowl.js` renders the bowl's sound files for the store
  app, and with `--check` compares a new rendering with the files there. It
  needs Chromium, and writes nothing with `--check`.
- What the simulator's web view can do (#86), as the job's first run printed
  it on 23 December 2026: the `macos-26` image, Xcode 26.6, the iPhone 17
  simulator of iOS 26.5. `'gpu' in navigator` is true, but
  `navigator.gpu.requestAdapter()` gives `null`. So Real sand does not run
  there (its report says "na", "Needs WebGPU (iOS 26 or later)"), and the
  classic sand is shown: a screenshot of the job shows the classic sand, and
  Real sand needs a phone. The page is a secure context, and `localStorage`
  can be written. The engine's modules import (`realsand/boot.mjs`), and a
  shader is fetched with status 200. Each run tests the import and the
  shader, and prints the other answers in the step "The probe's lines".
  The job also runs on the `xcode-27` image, with Xcode 27.2, because uploads
  to the App Store will need the iOS 27 SDK. On a pull request it only builds
  there. Once a week and by hand it also runs the tests, in a simulator of
  iOS 27.0 ([The iOS app](ios.md) says why, and how to start them). The first
  run on that image, on 24 December 2026, showed that the app and its tests
  compile with that SDK and that the simulator starts. Then the machine was
  lost. So what that simulator's web view can do is still not known. The same
  lines log it, and it is written down here after the first weekly run, or
  run by hand, that finishes.
- On GitHub, every pull request and every push to `main` runs the check
  group and the Node suites that take seconds (`.github/workflows/checks.yml`
  lists them; about three minutes, no browser and no `npm install`). The
  browser suites, the longer Node suites (`replay-phone`, `sim-conservation`,
  `sim-fracture`, `sim-shape`, `sim-grain`, `sim-repose`, `sim-tone`,
  `sim-perf`) and `realsand-gpu` are run by hand, as above, and their
  results go in the pull request (`.github/pull_request_template.md`).
  Once a week, and when asked, GitHub also runs the longer Node suites but
  `sim-perf` on `main` (`.github/workflows/weekly.yml`; `sim-perf` is
  timings, which a shared machine cannot judge), and writes each one's
  result to the run's summary. GitHub runs a schedule on the default branch
  only, and stops it in a public repository after 60 days without activity
  there; it is then enabled again by hand.
- Every suite runs once a week on `main`, by hand: the browser suites are
  in no workflow. That full run is written down in
  [Test runs](test-runs.md), which says what an entry holds. The runner
  writes most of it: `node tools/test/run-all.js --log <file>` adds the run
  to the file as Markdown (the command, the commit and whether the working
  tree was that commit's, the start, each suite's result, seconds and last
  line as it ends, the failed checks, and the suites that run only when
  named and were not in the run).
- `settings-unit`, `app-boot-trace` and `app-tune-trace` hold the settings
  store (`app/settings.js`), and whatever is built on it, each against a
  file kept in `tools/test/base/` (see
  [the architecture](architecture.md#appsettingsjs)): `settings-unit` to
  the app before the store, the two traces to their reviewed record. `settings-unit`, in
  Node, in a moment: the records are well formed, and the first 31 are the
  old settings' keys and defaults in their order; the old Settings section
  of `app.js`, kept byte for byte, and the store give the same on 500 saved
  states (keys missing, wrong types, values out of range, saves that are not
  JSON, `?t=` queries, with and without a version, storage that throws): the
  same settings in the same order, the same saved JSON byte for byte, the
  same calls on storage, and the same again on a second launch, and nine
  stores that differ in one thing each are found out; but for the
  differences made on purpose, each held as the store must give it: a saved
  theme that is a name every object has (each own name of
  `Object.prototype`, each a case), which the old section kept, is the
  default material (and a store that checks it the old way must fail); where
  `getItem` throws, the old section saved the defaults over the save, and
  the store reads again and writes nothing (one failed read at the launch,
  with writing working, keeps the save through every save of that launch,
  and a copy of the store that writes without reading again must fail);
  each of those names, saved as the theme, the sand, the finish or the
  shape, comes up and is saved as the default (copies that look the theme,
  the sand or the finish up the loose way must fail); the Settings section
  `app.js` has today (the lines that call the store, cut by its banners and
  run as `app.js` runs them) gives the same on the 500 too, and five copies
  of it with one thing changed are found out (the Storage handed over itself,
  which a blocked storage then throws from; the preset asked without the
  query); a record added after the old 31 is left out of the comparison, so
  a new setting changes nothing here, and one put among them is found out;
  the Sound tab's five keys (the five records after the shape, in their
  order, the sound as it was by default; saves of 1.13.0, 1.10.0 and 1.15.1
  come up with them and every other value as saved; each value of their
  range kept, 28 out of it or of the wrong type and a name every object has
  as the rings the default; seven stores with one thing wrong in them found
  out); the version steps (Real sand on, once, for a save from before version
  2, and once more for one from before version 3: a save of 1.21.1 with the old
  switch off opens on Real sand; set off after that, it stays off; a store
  without version 3's step is found out, and the 500 launches hold the version
  as a third difference made on purpose, today's 4 for 2, and as a fourth, from
  1.28.0, a grain of 1 or 2 that comes up and is saved 0; version 4's step,
  1.28.0: the background's and Surround's below); a
  record's `from` and the steps' order, on a made-up store, and an example
  for every `from` the app has, which must come up with something other
  than the default; the Settings tab's two records (`quick` then `endsAt`,
  right after the Sound tab's five, "1,5,10,15,30,60" and
  false by default, right before the background): saves of
  1.13.0, 1.10.0 and 1.15.0 come up with both defaults and every other
  setting as they give them, good sets of six (two the same, all 99) are
  kept, and eighteen bad ones (five or seven counts, a nought, 100, a
  fraction, "01", letters, spaces, not a string) are the default six as a
  whole, and are saved so (a store that keeps any string, one that keeps a
  set with bad counts in it, one with the two the other way round, one
  whose switch is on by default and one with the two before the Sound tab's
  five must fail); the background (the 44th record: dark, light and system
  kept; 'hours', Daytime to 1.27.0, is 'system' with its note due in a save of
  version 2, of version 3 and of none, and in a version-4 save, which no
  release writes, dark; a store without the step, where Daytime comes up dark
  in silence, and one whose step forgets the note must fail); the sand's light
  (`sandLight`, the 45th record, right after the background, 'sunlit' by
  default: saves of 1.13.0, 1.10.0 and 1.20.0 come up sunlit with every other
  setting as they give them, and from 1.28.0 'soft' comes up and is saved
  sunlit too, as eight other values are; a store that still takes soft, one
  that keeps any value, one that is soft by default and one with it before the
  background must fail); `spatial` (Surround for headphones on), the 46th
  record, right after the sand's light: off by default and for saves of 1.13.0,
  1.10.0, 1.20.0 and 1.22.1, on and off kept, anything else off and saved so (a
  store with it on by default, one with it before the background, one with it
  before the sand's light and one without it must fail); `spatialDrift` (the
  water moves), the 47th record, right after `spatial`: on by default, so saves
  of 1.13.0, 1.10.0, 1.22.1 and 1.23.0 (the stage on, and off) come up with it
  on and every other setting as they give them, on and off kept with the stage
  on or in a version-4 save, seven other values (a word, a number, null, an
  array, an object) on and saved so; from 1.28.0 there is a step for it, so
  that a save from before version 4 with the stage off comes up with it on (a
  store with it off by default, one with it before `spatial`, one without it,
  one whose record is not a boolean, one without the step's line and one whose
  step does not ask whether the stage is off must fail); the three records of
  1.25.0 after it, in
  their order, each with stores that have one thing wrong and must fail:
  `longMs` (the long break, the 48th: 0 by default and for a save from
  before it, whole minutes from 1 to 60 kept, anything else 0, and none
  without a rest and two rounds or after a `?t=`), `restSound` (the sound at
  rest, the 49th: 'soft' by default and for a save from before it, 'birds'
  kept, anything else 'soft' and saved so) and `pattern` (the 50th:
  nothing by default, each of the nine ids kept, anything else nothing,
  among them a name in another case, the row's own name and a name every object
  has; a `?t=` ends it); `hintTips` (the first launch's tips were
  shown, the 51st: false with nothing saved, and still false at
  the launch after that first save; true, and saved so, for a save of
  1.13.0, 1.10.0 and 1.25.0, an empty one and one of the version alone,
  every other setting as they give it; a saved true or false kept; what is
  no boolean false; a store whose record has no `from`, one with the tips
  shown by default, one with the record before the pattern and one that
  takes only a save with a version for someone who knows the app must
  fail); `aware` (the awareness theme's card, the 52nd: 'none' by
  default and for a save from before it, 'month' and the ten ids kept, the
  person's own sand and finish as saved under each, anything else 'none'; a
  store that writes a theme over them must fail); the two notes said once
  (1.28.0: `hintMatch` then `hintAwake`, the 53rd and 54th and last; the first
  said and the second not, by default and for a save from before them, each
  kept as saved; the two swapped must fail); BACK AND FORTH, the way back to an
  older release: a save of 1.27.0 with everything changed is opened by this
  store, again, by 1.27.0's own store (read from git, `base.REV_127`) and by
  this one, over one storage, and everything 1.27.0 can show is as it was (the
  screen left to go dark, no frame with its finish kept, a 10-minute fade,
  Around, no bowl with its rings, a bowl at 0, Birds, the Time tab) but Soft,
  the finer grain and Daytime, named one by one with what each comes back as (a
  store that writes the screen's switch on, and one that drops `spatialDrift`,
  must fail); OFF WITH AN OLD AROUND, the four pairs of `spatial` and
  `spatialDrift` through off, on, a relaunch and a visit to 1.27.0 (a store
  without the step's line leaves one pair still, and only that one);
  the names (every `settings.…` in `app.js` is a record,
  every record but the version is named there, or is on a short list of those
  kept for an older release, `keepAwake`; none is read by a computed name);
  `bindSwitch` (the loaded value shown as it binds; then set, save
  and the callback inside the event); `onsave` (null until it is set; then
  told once of each save that was written, with the text written, and of
  none that wrote nothing: a storage that refused, one that cannot be
  reached, a save left alone after a failed read; a listener that throws
  stops no save; a store that tells of every save is found out); what
  `save()` answers (true for a save that was written and for no other, in
  eight cases, with a store that answers nothing and one that always answers
  true as controls); and that
  the file reads nothing when it loads. `app-boot-trace`, in the browser: what the app
  reads, saves and calls on the Sim, the Renderer, the sound engine and the
  sensors as it starts, in order, for six saved states (nothing saved; a
  save from before version 2 with everything changed; Real motion left on; a
  damaged save; `?t=45` over a saved sequence; a glass in the Delta shape); a copy of `app.js` that gives
  the sound engine `muted` before `volume` must fail. `app-tune-trace`: what
  each of the controls that change a setting (the twenty sands, the custom
  sand's colour well, the sixteen finishes, the twelve cards of the awareness
  themes, the two rows that unfold the awareness sands and frames, and the
  glass shapes among them; the suite's check "the controls driven are the
  kept trace's" says how many)
  saves, calls and buzzes in its own tap, and what follows it (what the cross-fade sets, the answer to
  the motion question, the boot after the reload a used shape makes); a copy of
  `app.js` whose When time is up saves after it has told the sound engine,
  and whose Haptics switch has lost its buzz, must fail at those. Every
  switch, choice and slider of Tune's sheet must be one the trace drives
  (`DRIVE` in `tools/test/lib/trace.js`), so a control added to Tune and not to
  the driver fails instead of going untraced; a copy of the page with one
  switch more must be found out. A button of Tune that sets nothing is one of
  them: the row that unfolds Balance, and the ways to How it works, to the
  About sheet and, from there, to the sand engine's view, each with the tap and
  the close button of the sheet it opens. Once in the walk Tune is closed and
  opened again by a control, which the suite asks for. Each control is tapped
  on a page at rest:
  no fade of the glass, no sweep, swap or new grain, and no change of look
  still fading (`html.look-fade`). A tap that finds the look before's fade
  not yet drawn a frame (a frame very late, under load) is a change back
  while the page still shows the look asked for: the app ends it at once,
  the sand told its light in the tap (`setSandLight`) and the glass already
  drawn by `setPaper`, where from rest it draws the glass at the start look
  (`drawGlass`) and tells the sand in the fade's frames; until 1.21.1 the
  driver did not wait for the fade, and the moon button's entry could flip
  so. The two kept traces are the reviewed
  record of the tree named in each file's `from`, not a recording of the
  app before the store: run with `--write`, a trace suite writes its file
  from the tree just run, and that is how a setting or a control added on
  purpose gets its new trace, in a commit of its own that says what changed
  and nothing else (the new key in the saves, the new control's lines),
  whose diff is read. Run with `--base <commit>` (or
  `HOURGLASS_BASE=<commit>`), a trace suite also runs that commit's tree and
  prints how it differs from the kept trace, as a report for whoever makes
  a trace again; it passes and fails nothing, since an older commit cannot
  have the keys and controls added since. `settings-unit --base <commit>`
  is its own: the kept section must be that commit's (with `--write`, it is
  written from it). The kept Settings
  section is the app before the store (release 1.10.0's, with its 31 keys,
  which release 1.11.0 kept byte for byte): a setting added to the store is
  not added to it, and it is not made again. The two traces were first made from
  release 1.11.0, whose new engine build (6) is in their saves, made again
  (`--write`) from the tree that joined it with the new Tune (release
  1.13.0), and made again for release 1.14.0, the sand and the frame's
  finish chosen apart: the keys `sand`, `sandColor` and `finish` at the end
  of every full save, the six material cards' lines replaced by those of the
  ten sands, the custom sand's colour well (a colour let go: `input`, then
  `change`) and the six finishes, and the chip's line by the sand chip's.
  Every other control's entry is as it was but for the boot after a reload
  at the end of the walk, which now draws Volcanic Black over walnut (the
  chip steps the sands alone) with `setLook` where it drew the volcanic
  bundle. The trace's recorder writes a small record of plain values (the
  look handed to `setLook`) as it is, where it wrote "(an object)". They
  were made again (`--write`) from the tree that joined that release with
  the glass shapes (release 1.15.0): against the sands release's files they
  differ only in the key `shape` at the end of every full save, the build
  stamp 7 for 6, the sixth boot (a save in the delta shape) and the lines of
  the nine shape controls; against the shapes' files, only in what the sands
  release brought, as above. The Tune trace was made again for release
  1.15.1, the reset link's two taps moved from the start of the walk (where
  nothing differed from the defaults, and its save was empty) to just before
  Real sand: its entries now save the sand, the volume and the ambience
  level put back and tell the sound engine, and the Real sand boot that
  follows, and the last save, draw and hold Sahara Quartz at the default
  volume and level; no other entry changed. The Tune trace was made again
  for release 1.16.0, which offers Trumpet and Florence: two new entries,
  each shape looked at, between Ampoule and Onion, and nothing else. Both
  traces were made again for release 1.17.0, the Sound tab's and the Time
  tab's settings: seven keys at the end of every full save (`sandLevel`,
  `bowlLevel`, `bowlRings`, `ambFade`, `silentRing`, `quick`, `endsAt`); in
  the Tune trace, 28 new entries (the Sand level, the fade before the end
  and its three lengths, the three Rings, the Bowl level, Sound in silent
  mode; the six quick durations with the dial, Show when it ends), and the
  reset link's second tap, whose save now also puts back the Sand and Bowl
  levels, Rings and the fade, and which tells the sound engine those two
  levels; no other entry changed. Both were made again for release 1.19.0,
  the background: the key `background` ('dark') at the end of every full
  save; in every boot one read of the settings more, first (index.html's
  early script, which puts the light or dark look on the page before its
  first paint); in the Tune trace five new entries (the background Light,
  Device, Daytime and Dark, and the moon button), and the reset link's second
  tap, whose save also puts back the background and which tells the renderer
  the dark look (`setPaper`); and the boots after the five reloads of the
  walk between the moon button and the reset (two shapes used, the three
  grains), which now open in the light look the button left (`setPaper`
  true); no other entry changed. `renderer.setPaper` is one of the calls a
  setting causes (kept after the boot, as `setTheme` is). Both were made
  again for release 1.20.0, engine build 8: the stamp "8" for "7" wherever a
  boot saves it, and in the sixth boot (a save of build 7's stamp, now an
  earlier build's) one save more at its end, the new stamp; no other entry
  changed. Both were made again for release 1.21.0, the sand's light and
  engine build 9: the key `sandLight` ('sunlit') at the end of every full
  save and the stamp "9" for "8"; in every boot `renderer.setSandLight`
  after `setFrame` and `renderer.prepareSun` before `layout` (a boot in the
  light look one `setSandLight` more after `setPaper`); in the Tune trace
  two new entries (Light: Soft and Sunlit), and one `renderer.drawGlass`
  more at each change of look and at the reset link's second tap (the glass
  drawn at the fade's start); no other entry changed. Both were made again
  for release 1.22.0, Real sand without its switch and engine build 11:
  `v` 3 for 2 in every full save and the stamp "11" for "10"; in the four
  boots of a version-2 save with Real sand off, `realSand` true in the first
  full save and in the saved settings (the version 3 step); in the Tune
  trace the entry "Real sand: on" gone, and its last save with `realSand`
  false (the harness's seed) and `tuneTab` 'time' (the walk ends at the
  reset link); no other entry changed. The boot trace was made again for
  release 1.23.0, Headphones: Spatial: the key `spatial` (false) at the end
  of every full save (twelve of them), and nothing else. The Tune trace was
  made again for it too: two new entries (Headphones: Spatial on and off,
  each saving `spatial` and telling the sound engine `setSpatial`), after
  the Bowl level's, and `spatial` in the last save; the reset link's second
  tap saves only what it changes, and the switch is off by then, so its
  entry is as it was. No other entry changed. Both were made again for
  release 1.23.1, engine build 12: the stamp "12" for "11" wherever a save
  holds it (twelve places in the boot trace, one in the Tune trace), and
  nothing else. Both were made again for
  release 1.24.0, Headphones: Off, Around or Drift: in the boot trace one
  call more per boot, `audio.setDrift(true)` (six), and the key
  `spatialDrift` (true) at the end of the twelve full saves; in the Tune
  trace the two Headphones entries become three in the same place (Around:
  saves `spatial` true and `spatialDrift` false, tells the engine
  `setDrift(false)` then `setSpatial(true, {arrive: true})`; Drift: saves
  `spatialDrift` true, `setDrift(true)`, `setSpatial(true, {arrive:
  false})`; Off: saves `spatial` false, `setDrift(true)`, `setSpatial(false,
  {arrive: false})`), one `setDrift(true)` more in each boot after the
  walk's reloads, and `spatialDrift` in the last save. No other entry
  changed. Both were made again
  twice for release 1.25.0, as its three records came. First for the long
  break: the key `longMs` (0) at the end of every full save, and nothing
  else. Then for the sound of a rest and the pattern together: the
  keys `restSound` ('soft') and `pattern` ('') at the end of every full
  save; in every boot one call more, `audio.setRestSound` (the boot tells
  the engine how a rest sounds; it makes nothing); in the Tune trace two new
  entries (At rest: Birds, then Softer, each saving `restSound` and telling
  the sound engine `setRestSound` and `prepareRest`), after Headphones:
  Spatial's, and `audio.prepareRest(false)` in the tap on the 10 minute
  pill (a duration set says whether the glass has a rest); the reset link's
  second tap saves only what it changes, and At rest is Softer by then, so
  its entry is as it was. No other entry changed. The Tune trace was made
  again for 1.25.0's sound fixes: in the entry At rest: Birds one call
  more, `audio.auditionBirds` after `prepareRest` (Birds pressed is heard
  for about 8 seconds). No other entry changed. Both were made again for
  1.25.0 after joining 1.24.0, from the joined tree: against 1.24.0's they
  differ only by 1.25.0's changes above (its three keys after
  `spatialDrift`, `setRestSound` in every boot, the At rest entries after
  the three Headphones entries), and against 1.25.0's before the join only
  by 1.23.1's and 1.24.0's above. The Tune trace was made again for About
  and licences, the link at the foot of the Sand tab: two new entries
  between Light: Sunlit and the reset link's first tap (the sheet opened:
  one buzz and nothing saved or told; the sheet closed by its close
  button, Tune again: nothing), and nothing else: no other entry changed,
  nor the settings saved at the end. Both were made again for the rest of
  1.26.0, from the tree that joined its four later pieces. The boot trace,
  for the first launch's tips: the key `hintTips` after `pattern` in every
  full save, false at the first launch (its tips are due, and come after the
  boot that is traced) and true in the five boots from a save, which have
  had them; and nothing else. The Tune trace, for the version line as a
  button and for "How it works": four new entries, two between Light:
  Sunlit and the About sheet's (the sand engine's view opened by the
  version line: one buzz and nothing saved or told; the view closed by its
  close button, Tune again: nothing) and two between the About sheet's and
  the reset link's first tap ("How it works" opened: one buzz and nothing
  saved or told; closed by its close button, Tune again: nothing); and
  `hintTips` (true) at the end of the settings saved. No other entry
  changed. Both were made again for release 1.27.0, the awareness themes: the
  key `aware`, 'none', at the end of every full save; and in the Tune trace 34
  new entries, the twelve cards, the ten awareness sands, the ten awareness
  frames and the two rows that unfold those. No other entry changed. Both were
  made again for release 1.28.0, fewer switches, stage by stage, each time from
  the tree of that stage. First the settings' version 4 and Match phone: in
  every save `v` 4 for 3 and the keys `hintMatch` (true) and `hintAwake`
  (false) at the end; in the Tune trace "background: device" is "background:
  match phone" with the same events, and Daytime and the two lines of Keep
  screen awake are gone. Then the sand's one light and one grain: in the boot
  trace the two boots whose saves hold a finer grain no longer call
  `Sim.setPace`, build the Sim at scale 1.08 (1.53 and 2.16 before), fill it
  with the classic glass's count and save `grain` 0; in the Tune trace the
  three grains and the two lights are gone, and "Tune closed", which sets
  nothing, stands after the shapes. Then the end of the glass: the completion
  bowl's two lines and the three Rings gave way to six (Balance unfolded,
  Silent, Once after it, Until a tap, the bowl's level at 0, and 3 times, which
  gives the level back). Then the fade's three lengths went and Headphones'
  three steps became Surround on and off: on saves the switch alone, then tells
  the engine `setDrift` and `setSpatial` with the arrival. Then the frame: off
  and on became None, and Walnut from None. Then the Settings tab: How it
  works, About, the sand engine's view opened from About and About given back.
  Last the name at the top, which opens Tune at the sands where it stepped to
  the next one, and a sand chosen before the reset link, so that its save still
  has a sand to put back. Every other entry is as it was. A traced page is on 5
  October (the recorder sets the day of `new Date()`), so that the awareness
  themes trace the same on any day; to 1.27.0 it was at noon too, for Daytime.
  The two traces use three ports: the suite's own and the next two.
- `sim-*`: the simulation, in Node. `sim-identity` runs it side by side with
  the version before motion (f446085, read from git) and checks that, with
  nothing moving, every grain lands exactly as before. `sim-tone` covers
  layered sand: the fill's pattern, its own for every seed and the same for
  the same one; each tone's count through an idle run, a flip, a spin,
  shaking, a cracking tumble, a leaking breach, pours and a fast-forward; the
  sand falling identically with layers on and off; the heap settling into
  strata; turned sand settling into a new pattern each time, not a blend; the
  colour table with layers off against 7f71786. `sim-repose` covers sand off
  the upright (from 1.29.0 it leans its glass by `app.js`'s own `leanTo`,
  read as the replays read it, where it kept a copy of the app's easing): repose at held leans, a slow steady tilt followed as it
  comes (and waited out, then rushed, by the sand as first shipped), a
  running glass tilted from straight or picked up, which gives nothing up in
  bulk as it leaves the upright (and did), the slump after the Flip, falling sand
  gathering speed, a bed's momentum under a jolt and a finger's carry, the
  thread in the air, shaking against walking, the timer while leaned and to
  its end, the census and each tone's count; every case that can is also run
  with `granular: false`, which must fail it. `sim-identity`'s lean and
  scripted-flip cases pin the engine with `granular: false`; its upright
  cases run with it on. `sim-grain` covers finer sand: Fine and Finest
  against the classic sand in the clock, the thread, the settling after a
  Flip and a lean, and the first crack, and that `setPace(1)` puts every
  constant back. (`HOURGLASS_PACE=2 node tools/test/sim-fracture.test.js`
  runs any `sim-*` suite on finer sand; what a suite counts in cells or in
  grains then comes out larger.) `sim-shape` covers other glass shapes
  (`HourglassPhysics.SHAPES`; Tune offers those whose record says so): for every
  registered shape, the classic teardrop first as the reference, what the
  sand needs of the lattice at every size the app builds, the clock of a
  one-minute glass upright, leaned 12 degrees and on Finest sand, the fullest
  glass fitting under the neck, the Flip, pours that fill it to exactly its
  cap, layered sand, a hard shake that must never write sand into the glass,
  and going quiet after hard jerks; and that glasses the sand cannot use are
  refused by name, each by its own rule. It also holds the registry to its
  rules: the records (the classic first, which shapes Tune may offer),
  `addShape` taking a whole record and refusing one that is not, and
  `checkShape` saying what a Sim would refuse a glass with, without building
  one, at the pace it is asked for.
  (`HOURGLASS_SHAPE=delta node tools/test/sim-clock.test.js` runs any `sim-*`
  suite on another shape; many state what the teardrop does, so some of
  their cases then fail without anything being wrong.) The
  others cover cracks, leaks, mending and saving (`p0`), conservation,
  sanity, flight, fracture, spinning, knocking, leak, flip, persistence,
  determinism, the valve, the clock and performance.
- `render-*`: the crack paths, their redraw and the spilled sand's physics in
  Node; cracks, their glint, kintsugi and the spill in the real app; and,
  with no cracks, the picture against f446085, pixel for pixel (a Renderer
  as it comes draws the sand Soft, so that comparison is Soft's).
  `render-unit` also holds the sunlit sand, in Node (and its
  frame of a swap: in the app's own order, the sand drawn before the glass,
  the lit flank stays on the screen's left in the frame the lattice is
  turned end for end, when `drawSand` is given the glass's angle of that
  frame; lit by the angle the glass was last drawn at, the control, the
  shaded side is lit for that frame): on a
  still, symmetric heap the left flank (toward the key) has at least 2.2
  times the right's mean relative luminance in either look (measured 2.6), and with the glass turned over the lit flank is the one on
  the screen's left (controls: the same heap drawn Soft, about 1 : 1, and a
  key that does not turn back with the glass); Soft draws the sand's buffer
  and the bloom byte for byte as 19c84db (release 1.20.0) did, three running
  glasses (upright, turned over, leaned), in the dark look; in the light look
  the same with no grain in the air (the beds of a sand that is not pale),
  while the grains in the air are drawn anew and Moonstone's beds are deeper
  in the light look only; hashed against that commit's own pieces
  (`HOURGLASS_SOFT_BASE` names another; control: the same frames drawn
  Sunlit differ); the tables are made once per shape, again on a change of
  look or sand and on each frame of a fade, again for the light on a turn of
  0.01 rad and not below, and never on a still frame (control: a look made
  anew every frame is counted), and `prepareSun` makes the shape's and the
  look's before the first frame, which then draws the same picture (control:
  the first frame without it builds them); and no pixel of sand, sunlit, lies outside
  the glass's edge on any shape, upright, turned over and leaned, in both
  looks (control: a drawing without the edge mask is found out). Five more,
  each against the tree as it was: in the light look the most visible pixel
  of a grain in the air down the middle of the lower bulb, against the page
  seen through clear glass (247, 242, 234), the least of three frames, is at
  least 2.5 : 1 for Moonstone, Sea Glass, a pale colour (45, 0.2, 0.97) and,
  from 1.27.0, White under both lights, and Sahara's not below 19c84db's (control: 19c84db's
  own grains, 2.0 to 2.2; it has no White); Sahara's lit flank in the light look has at least
  1.2 times Soft's OKLab chroma and is lighter (control: the sunlit sand as
  first built, d7a050c, 1.13, `HOURGLASS_SUN_FIRST` names another); on a heap
  with a staircase surface and one kind of grain, the column-to-column step
  of the shaded flank's level 4 to 10 cells down is under 4 % (control: as
  first built, 5.2 %); in the dark look a resting bed's brightest bloom under
  Sunlit is within 10 % of Soft's for Volcanic and Garnet (control: as first
  built, every glint feeding 0.7, 1.22 and 1.48); and a custom colour is lit
  by its own `sun` record (control: a theme without it gets Sahara's).
  From release 1.27.0 it also holds the lit flank of the pale sands on paper:
  in the light look, sunlit, White's and Moonstone's stand off the page seen
  through the glass by at least 1.45 : 1 (measured 1.45 and 1.46; control:
  White with its key dimmed to 0.80 only, 1.26).
  `render-shape` draws every glass shape as the app would, once with the
  drawn glass and once with the WebGL glass, and reads the layers back: no
  pixel of sand outside the glass, mid-run and through the Reset sweep; the
  glass's wall on the shape's own curve, and as thick all along; the collars
  covering the ends; the layers their own half turn; the lights on the
  glass; cracks on it. For the WebGL glass it also holds that the classic
  teardrop's shader is still the text it always was, that another shape's
  shader reads its table at full precision, that the picture comes back
  after a lost context, and that a device which refuses that shader is
  given the drawn glass of the same shape. On white (the light look) the
  rendered glass of every shape is clear: its two layers read back from WebGL
  and laid over the paper in numbers, an empty bulb within 2.0 (CIELAB) of
  #f3f0ea at the median and 0.95 of its luminance, away from the wall and
  the highlights; a flat patch of Sahara's colour behind the near wall
  keeping 0.93 of its chroma and its L* within 3 %, and no more than 1.04 of
  its L* toward the wall; the rim darker than the paper all round the outline
  (0.40 under its luminance at the palest point, 0.84 at the median; the
  waist, where the walls meet, left out); the room's highlights there. Its
  control is the same glass with the film put back as it was before (the
  alpha lifted to the sheen under the steep exposure, the grey veil over the
  bore), which must fail in every shape.
- `render-frames` (release 1.27.0): the back, front and light layers of the
  six finishes, each over its own sand and Red Garnet, in both looks, pixel
  for pixel what release 1.26.1 (673871e) draws (a copy whose walnut has a
  band must differ, in walnut alone); and each of the ten awareness finishes
  against its own wood or metal: different only along the middle of the two
  slabs and in the two posts' rings, and the same after a half turn (a copy
  whose band is a tenth of a slab off the middle must fail).
- `look-unit`: the sands, in Node: the nine of `SANDS` and the ten
  awareness sands (the first six the sands of `THEMES`, field for field,
  their tables the renderer's own) and
  `customSand` over a sweep of 6336 colours against what the colour table,
  layered sand and the eye need; what `customSand.clamp` makes of a colour;
  the theme `setLook` puts together from a sand and a theme's caps; the
  sunlit sand's `sun` record of each of the nineteen and of 144 custom colours, in
  range (the paper key 0.55 to 1.4: a pale sand's dimmed, a dark one's
  raised, a dark custom colour's over 1.2), the custom rule near every
  preset's (a bad record is the control); the
  six finishes (each a theme's caps, named by its material, and the swatch
  Tune draws in its tones); the ten awareness finishes (release 1.27.0), each
  one of those with a band, the band its sand's colour and at least 25
  (CIEDE2000) off its wood or metal (a brown band in walnut and a grey one in
  silver must fail), put on, kept and taken off by `setLook`; the ten awareness themes, held to the signed table
  (`docs/design/themes.md`), and the theme of each day of two years (a month's
  first theme all month must fail); and the page's colours and swatch of each sand
  in `styles.css`; and (release 1.20.1) every sand its own accent: no two
  of the nineteen closer than 10 (CIEDE2000, `lib/colour.js`), each a fill with
  its ink (4.5 to 1) and, mixed with the deep brown as the light look writes
  it, a text on the paper and a sheet that keeps the accent's hue; a black,
  a navy, a dark brown and a white custom sand each its own (a black not
  sahara's gold), with 1.20.0's accents and custom rule as the control that
  must fail; and (release 1.27.0) every sand its own grains: the mean colours
  of two sands' beds at least 3.5 apart, and of the beds or their companion
  tones at least 10, so that White is told from Moonstone and Black from
  Volcanic Black by more than the accent (the white and the black
  `customSand` makes must fail). It is in GitHub's list.
- `motion-*` and `audio-*`: the sensor pipeline (against a model of a phone
  being shaken, in each browser's sign convention) and its permission (and,
  in `motion-sensors`, `flat` from 1.22.1: pitched back from upright through
  flat, the phone is flat below 20.5° from flat, 13° past it too, held only
  once it has been past 30° for 150 ms of readings (`flatHold`: upright at
  the start and 31° past flat clear after 150 ms; re-pinned on purpose, as
  one reading past 30° cleared it before), and rocked in the band between
  it stays as it came, both ways; on a table, one reading at 31° and a
  50 ms run at 35° leave it flat, and 200 ms at 35° clear it; tipped 13° to
  either side it is flat, held on its side (gamma 90°, -90°) clear after
  150 ms with onOrient's heading. On 1.22.0's `motion.js`, which has no such
  flag, the first check fails; on fe2447a's, without the hold, all three;
  a pitch-only rule fails the rolled one), and
  the sound engine's calls and levels, and the water ambiences: that each
  starts, switches and stops leaving nothing behind, their levels, that
  nothing clips behind the sand, their synthesis slices, and the fallback for
  browsers that refuse low sample rates; and the Sound tab's levels: the
  Sand level at 100 is the sand as it was, to the last bits, against the
  engine of d16fdcd (`HOURGLASS_SOUND_BASE` names another), at 50 the law
  (50/100)^1.5 with the compressor and the clipper made plain, at 0 the sand
  silent while the bowl and an ambience play as they do with no sand; the
  Bowl level at 50 is the bowl as it was, at 100 with Volume at 100 its peak
  printed and nothing into the clipper's end, at 0 silent; each with its
  control (a gain of 0.99, a level heard as its plain value, the base engine,
  a bowl or an ambience routed through the sand's gain, a bowl 30 dB over the top, a
  copy that ignores the bowl's level). `audio-levels` renders every
  character of the registry behind every ambience its tables name, and an
  ambience that makes a sound and is in neither table (its level, the
  clipper) fails there instead of going unmeasured. A change to `audio.js` that should
  change no sound has a tool of its own, run by hand because it must be told
  what to compare with: `node tools/audio-identity.js --base <commit>` runs
  that commit's engine and the checkout's from the same random numbers and
  compares the tables, the sand's material and every ambience's loops sample
  for sample (in Node), and every character and ambience through the graph
  (in Chromium), to within what a render there differs from itself.
  `audio-levels` also holds the bed
  of a glass that is moved while no stream runs (before the start, paused,
  finished), fed what the classic sand gives the app for that motion:
  silence at rest; a 1.5 g 5 Hz shake, 2 g up and down and a lean past the
  slope each within 3 dB of the level it was built at, the lean louder on
  its low side (leaned with the right edge low, in the right ear; a sand
  reporting a quarter of the shake's feeds fails the level's
  check, its control); the lean heard only where no stream runs (the
  same slides under a running stream leave the rush at nothing); and a glass
  that stands, turned over: through the turn and the sand's slide after it
  the rush only falls after its peak, with no gap at the turn's end and no
  second onset, while a running glass turned over keeps the turn's own rush
  alone (its control). `audio-api`
  also checks that one touch is enough, in a Chromium launched with its own
  autoplay policy (sound only after a gesture, as on an iPhone; the page is
  driven by an init script and reports on its console, since a script
  evaluated from outside counts as a gesture): on a fresh page with the
  glass idle the bed's feeds play nothing; after one touch that starts
  nothing (the glass taken, moved and let go) the context runs and the same
  feeds thump, rush and shimmer, with sound at the output; the same events
  made by a script leave the context suspended (the control).
  How the sound comes in when a glass is set running (release 1.20.1,
  docs/engines.md "Coming in") is measured in both. `audio-levels` renders
  the engine with its `begin()` called as the app calls it, Ocean with the
  compressor and the clipper made plain and against the same render with
  its bus open all along, so that the levels read are the envelope alone,
  tenth of a second by tenth: at a start the ambience silent at 1 s (40 dB
  under its settled level), 30.5, 13.5 and 3.5 dB under it at 4, 6 and 8 s,
  within 1 dB from 10 s on, never more than 1.5 dB from one tenth of a
  second to the next once above -50 dB, and nothing heard in the first
  50 ms; the sand's stream against the same stream with no rise (the same
  random numbers: only its level differs): from silence over 1.5 s, its
  first grains struck softly, the same sound as without a rise from 3 s
  on; a short glass's shorter wait and rise, over before its fade before
  the end; a resume (3 s and 0.6 s, no wait); a pause in the middle of the
  start's rise, then a resume (no step, not louder than before the pause,
  never ahead of the start's own rise); the fade before the end beginning
  under a rise (never louder than the rise alone nor than the fade alone,
  one turn, no step); the page hidden while it rises; and what is not changed: an audition and a glass
  that only runs (the bowl, a thump, a clack, a tap, a shake, a turn, mute
  and unmute, the page hidden and back) are the engine of release 1.20.0
  to the last bits (`HOURGLASS_START_BASE` names another commit than
  0693c1f), and a thump, a clack, a tap, a shake and the bowl under a rise
  are what they are without one. Its controls are copies of the engine
  with one thing changed, loaded beside it: `begin()` doing nothing (the
  sound as it was), a rise twice as long, no rule for a short glass, a
  resume that always takes its own short rise, a fade before the end
  written onto the rise's own gain, an audition that waits for the rise, a bus that
  opens more slowly, and a rise put on all of the sand's sounds; each fails
  the check it is the control of. Every render of these cases is a call of
  its own with a watchdog: one that has not ended after 90 s is made once
  more on a fresh page, and the suite prints how many were.
  `node tools/test/audio-levels.test.js --only start` runs these cases
  alone (two minutes). `audio-api` has the same in the real app, by the
  engine's own clock (case 15; `--only start` runs it alone, about three
  minutes): a tap on the glass tells the engine of a start once, with the
  glass's 300 s, and Ocean's bus is still shut a second later, 10 to 18 dB
  under its level at 6 s and within 1 dB at 10.8 s; a pause and a tap tell
  it of a resume; the Flip button on the running glass and a sequence's own
  turn tell it nothing, and the bus holds at its level through them;
  another duration picked while it runs, a finished glass turned over by Start to run
  again, and a finished glass given new sand (paused, but not run since)
  are starts. Its controls are copies of `app.js` handed to a fresh page:
  one that never tells the engine, one that tells it whenever the glass is
  set running, one that takes every start from paused for a resume.
- `motion-latency` (from 1.29.0): the input path measured in input time, in
  Node, in seconds. `lib/replay-input.js` runs the real `motion.js` and
  `app.js`'s own input path (its text: `gravTarget`, `leanTo`, `stepGravity`,
  `stepLean`, the step loop, the held glass's spring) on a virtual clock: 60
  readings and 60 frames a second, two 120 Hz steps a frame, the mean of 12
  phases between the readings and the frames. A, the lean after a turn (20°
  at once: half way after 4.2 ms and nine tenths after 7.5, where 1.28.0
  took 68 and 224; in 80 ms and in 250 ms, and how far past the end); B,
  behind a phone turning at 5 to 360° a second and rocked 15° either way at
  2 Hz (0 ms from 45° a second, where it was 94); C, a jolt of 1 g from its
  reading to the hand-over to the sand (11.9 ms, at worst 18.3: 28.6 and
  35.0); D, the jitter at rest (leaned 10° with the sensors' noise and a
  tremor of 0.15°: 22 thousandths of a degree rms, 28 before; standing
  straight exactly 0 and never woken); E, the finger: the held glass behind
  it, carried and turned, measured and held where it is, and the glass as it
  is drawn: behind the finger carried and turned, the bound of its turn
  ahead of the glass, the rejoin after a letting go, and that the glass
  itself is to the last digit what it is with nothing drawn ahead; F, what must stay:
  leaving the upright from nothing, turned over past 100° for 200 ms and
  not for a glitch, a phone laid flat, Real motion switched off, Reduce
  Motion as gentle as it was, and `frame()` calling the path in the order
  the suite plays it; G, what
  Real sand's power modes are told at rest (the lean's change within 50 ms,
  the turn's rate and its change, the felt acceleration, on the replays'
  still hand, palm and table and with a tremor added: each under the
  engine's thresholds, `realsand/modes.mjs`), `wakeAll` in every frame whose
  lean changed, and no stamp nor time asked of the motion later than the
  frame's own. The controls are copies of `app.js` and `motion.js` with one
  thing put back as it was or left out, each of which must fail its measure
  (the lean eased over 100 ms whatever the phone does, the readings read
  17 ms behind, every tremor taken for a turn, the zone left with a step or
  never gone, a slowing phone carried on as fast as it was, the rotation
  rate taken on trust, the field composed before the lean, a lean that does
  not wake, a look-ahead of a frame, a glass drawn where the body is, no
  bound on the drawn turn, a letting go with a step, the drawn place fed
  back into the body). 25 cases. `node tools/test/motion-latency.test.js --measure [--app f]
  [--motion f]` prints the figures of any pair of files. It is in GitHub's
  list.
- `audio-spatial`: the stage (`setSpatial` and `setDrift`, Tune's
  *Surround for headphones*, off as the app comes; its two steps, Around, which
  stands still, and Drift, whose water moves, are the engine's own, and the app
  picks one), offline renders
  as `audio-levels` makes them, fed frame by frame as `app.js` feeds the
  engine. A scene is on Drift unless it is given `drift: false` (Around);
  the sand is the same on both, the bowl's checks are made on Around, the
  water's NOSELF on both. Every check has a control that must fail; the
  controls of the checks new in 1.24.0 fail on 9426982 (the release before)
  or, for Drift's movement, on Around. **Run it alone** (its COST group
  times renders). The checks are listed, with their controls, at the head of
  the file; in short:
  - OFF: with the switch untouched, and switched on and then off before
    anything plays, the sand mix is the base engine's (`HOURGLASS_SPATIAL_BASE`)
    to within what a render here differs from itself; switched on while it
    plays and off again, the base engine's a second and a half later. Bit
    for bit is `audio-identity`'s (`--base 9426982`).
  - The sand: LEVEL (within 1 dB of itself without the stage, every
    character, 60 and 300 grains a second; nothing into the end of the soft
    clipper), EQFIT (the correction within 1.5 dB rms of the diffuse field
    turned over), SLOPE (the frontal cue kept, 0.75 or more), LOUD (each
    character within 1 LU of Off), ROOM (ROOMIACC, DRR 6..10 dB, REFL), ILD50
    (single landings left and right of the glass, twice 9426982's),
    LANDSHARE, LEAN (8 dB or more, the glass still in front), ARRIVE (in
    from the right when switched on by hand, no click), NOSELF (a steady
    glass does not wander: five seeds, 90 s each; the controls a slow sweep
    and the landings swayed), PLACE and TURN, IMAGE, MONO, STILL, POSE.
  - WATER: each ambience from loops rendered for the stage, within 1 dB of
    itself, wide, with no more nodes than without the stage, at most 16 MB
    (MEM); SCENE, FRONTFREE, XOVER, XMID, XLOW, LOWIACC, BANK, DRIPS,
    DRIPREP; NOSELF and NOSELF-OCEAN (on Around the placed water stands
    still, by its level difference, the brook's bloops alone by their ITD
    and the waterfall's pool alone by its tilt too; on Drift each moving layer is found out by the same check, its
    control); CLICK at the crossovers; the fade, the Ambience level and a
    change of ambience as without the stage.
  - BOWL (Around): within 1 dB of the bowl without the stage, to the right
    and steady, its place in the mix only while it rings, stopped by a tap,
    the switch thrown while it rings leaves it where it began.
  - DRIFT (Drift against Around, each control Around): DRIFT-BROOK, the
    bubbles' ITD (300..700 Hz) moves 200 µs or more over 90 s; DRIFT-RAIN,
    the rain's ILD (2..8 kHz) 0.8 dB or more; DRIFT-POOL and DRIFT-TRICKLE,
    over 70 % of their sway (measured against still renders at the path's
    two ends); DRIFT-OCEAN, the surf's crests run outward, 300 µs or more and
    steadily, in four of six waves; DRIFT-BOWL, the bowl from the right
    (300 µs or more in its first seconds) to the left (-150 µs or less).
    SPEED: as rendered, 3 degrees a second or less (the crests 9), the
    bowl's glide 20 steps a second or less and from +55 to -30 degrees (the
    controls: the paths three times as wide, the glide in a third of the
    time). MEM: on Drift and with the step changed Around -> Drift -> Around
    while the water plays, 16 MB or less at most, the step left let go of
    (the control: the rain's loop twice as long). CLICK: Off -> Around ->
    Drift -> Around -> Drift -> Off under a tone placed in a swaying layer,
    no step over -40 dBFS above 4 kHz (the control: no crossfade); the
    bowl's glide adds nothing above 8 kHz, within 1 dB of Around (the
    control: the one panner moved while it is heard).
  - SOAK: ten minutes on Drift in the harness (the brook, a turn through
    Around, the rain; a bowl every 20 s, struck again 1.5 s into its glide):
    the last minute of each water renders in at most 1.15 times its first,
    each minute's level within 0.5 dB, the same connections after each
    crossing (the bowl's own voices aside: each strike's oscillators stay
    connected to its gain, Off too, and go with it), no more steps to come
    on the bowl's panners than one strike gives. Controls: a crossing that
    never lets go of the old loops; the water creeping up 0.2 dB a minute;
    strikes that do not clear the steps first. It takes about an hour.
  - SWITCH, HIDDEN, FAIL, START as before: no step over -40 dBFS when the
    switch is thrown about, nothing left connected after ten throws, the
    volume and levels as without the stage, a held glass sounding, a failed
    room render tried again only at a start or a resume, the gentle start.
  - COST: ten seconds of a running glass (60 grains a second) render with
    the stage on in at most 1.4 times the time without it, alone and with a
    brook: nine rounds taken in turn, the order moved on by one each round
    and turned round every other round, each render against its own round's
    render without the stage, and the median of the nine; every round's
    times and ratios are printed as INFO lines (the control: the water
    played live through four panners of its own and the bowl's place never
    leaving the mix costs more). A timing: it holds on a machine that does
    nothing else, and other work on the machine moves it by a tenth either
    way.

  Headless Chromium now and then never finishes an offline render that has
  HRTF panners in it. It happens when the render has to wait for the browser
  to load its HRTF data (the data is loaded on a thread of its own when the
  first HRTF panner is made): of 80 first renders, each in its own browser, 5
  hung; of 64 that made their panners and gave the load a second and a half
  before rendering, none did, nor did any later render on a page. A suspend
  every frame makes no difference, and a page whose render hung does not
  always close. So each fresh page here first makes one panner, keeps it and
  waits; each render still has a 90 s watchdog and is done once more in a
  fresh browser, and the suite prints how many hung
  (`HOURGLASS_SPATIAL_WATCHDOG_MS` set small makes every render count as
  hung, to try that path). The engine does the same in the app: it renders
  its room only once its live speakers are heard to sound, and gives up
  after 8 s. `HOURGLASS_SPATIAL_PRINT=1` prints every measure and the
  residuals `STAGE.tone` is set from; `HOURGLASS_SPATIAL_ONLY=<regexp>` runs
  only those groups (off, level, eq, loud, room, ild, landshare, arrive,
  sandstill, place, turn, image, still, pose, water and its parts, bowl,
  drift, soak, switch, hidden, fail, start, cost); `HOURGLASS_SPATIAL_AUDIO=<file>` holds
  another copy of `sound/audio.js` to the suite (a merge being tried).
- `audio-rest`: the sound of a rest (`setRest`, `setRestSound`,
  `prepareRest`; Tune's *During a rest*), offline renders at 48 kHz fed every
  50 ms as `app.js` feeds the engine. SOFT: outside a rest the ambience is
  9426982's (no rest: the same samples; after one, within 80 dB once 8τ
  have passed), in a rest the dry water glides to -10 dB and a copy
  low-passed at 900 Hz comes in at -10 dB (τ 1.5 s in, 0.8 s back), set
  again at once when the context runs again, the same with no
  `cancelAndHoldAtTime`, Birds chosen mid-rest heard at once, a change said
  ahead (a hidden page) at its time, ten calls what one makes, and the same
  end said again from a clock a few milliseconds off (the page's against the
  context's) sets nothing again wherever it falls. BIRDS: under
  8 MB, never on the stage with Surround on (Around or Drift), fades τ 1.0 s
  in and 0.5 s out then exactly 0, Pause closes their course, the Ambience
  slider moves them, eleven phrases all different, the first and last 0.1 s of
  every slot silent (both seams of the loop among them), none made before the
  engine is ready and any made set playing once it is (84f5fe1's engine as its
  control). BIRD-GATE: in 450 s never two phrases at once, each where the plan
  puts it in its slot (within 0.1 s) and the heard slots 2, 3 or 4 apart, the
  gaps from start to start over five minutes no cycle (more than four values,
  no period of 1 to 8 gaps; its control has every phrase 0.3 s in, as before),
  the whole order the same again only at 429 s, two renders the same samples.
  BIRD-LVL: the birds' 50 ms peak 12 ± 2 dB under the waters' median long-term
  level, centroid 1.5 to 6 kHz, nothing above 7 kHz within 30 dB of the peak,
  the phrases made at 22.05 kHz and at 44.1 kHz alike within 1 dB below 7 kHz
  (nothing folded). Every check has a control, a copy of the engine with one
  change that must fail (`--measure` prints the levels only).
- `app-*`: the app's own acceptance tests (permission, gestures, motion,
  re-timing, session, the existing flow), on the app as it ships
  (`app-motion` also has the classic sand heard before the start: nothing at
  rest; leaned past the slope, thousands of slides a second and the rush,
  softly, in the ear of the side the sand runs to (leaned one way and then
  the other, each against where the sand's centre went); shaken, the rush
  and the shimmer; no stream and
  no ambience in either; and the same lean under a running stream leaving
  the rush at nothing, its control; and SIDES: every sound that has a side
  (the hiss, the thumps, a slam, a leak, a single grain's landing, the
  glass's creak, crack, its growth and a chip) heard where the listener sees
  its sand, the glass upright or turned half round by a finger, the phone
  upright or upside down with the glass swapped; its controls are made by
  hand, app.js's heardSide() returning 1 and the hiss not turned by the
  phone's roll; and START, `--only start`: the phone's motion never starts
  a glass. After Reset the stub's phone is turned over and back three times
  in a row: upright again the glass is as after Reset each time (idle, the
  clock unchanged, the status line, the Start button, nothing saved), in
  between it waits too with its sand below, its clock at 0 and the readout
  showing the time it will run, its whole time (from 1.22.1, where it read
  00:00.0: the checks that pinned 00:00.0 on purpose, `waitsBelow` in
  START WAITING, START FINISHED and TURNS, now pin the whole time, and
  fail on 1.22.0), also while Start turns it over, nothing of an ended
  glass happens (no bowl, no ending buzz, no wake lock asked for, no session
  saved) and no grain passes the neck in any step, also on its side and
  shaken; there the Flip button turns it back to wait, Start turns it over
  and runs it, and a tap starts a waiting glass. A 10 s glass run out and a
  work and rest sequence run out, turned over by the phone, wait as after
  Reset (the sequence at its first glass); the Flip button and a finger's
  turn leave a finished glass waiting too (from 1.20.2), and Start runs it; a running glass runs on with its
  clock swapped (in TILTSWAP); a paused one stays paused, also one paused
  with all its sand above, which in between, its sand below, shows its
  whole time, the time Start runs it, and frame by frame reads it as the
  Flip button turns it over and back (re-pinned in 1.22.1: the check said
  00:00.0 in between in a comment and looked at nothing; fe2447a reads
  00:00.0 and its Flip button's frames roll down to it). SAND (1.22.1):
  **Sand** on a glass that waits with its sand below pours none and says
  "Turn the glass over to add sand" with a 30 ms buzz, once a tap and once a
  hold, the readout staying at the whole time, and so does one paused before
  a grain fell and turned over by the Flip button, staying paused at its
  whole time, while a finished glass takes sand as ever (fe2447a pours;
  f78d015 pours into the paused one, its readout falling to 00:08.0; a copy
  that refuses sand to a finished glass too fails the last). Its controls: the tree before the rule, made
  with `git archive e375591` and given as `--root`, fails the waiting, the
  finished, the sequence and the last paused checks; by hand on a copy of
  the tree, `stateAfterSwap()` without `byPhone &&` fails the Flip button's
  and the finger's checks and Start in between, without `&& was !==
  'running'` the running one,
  with a paused glass sent to wait the paused one, and `seqSwapped()`
  without `|| next === 'idle'` the sequence's). TURNS, `--only turns`
  (1.20.2): no turn by hand starts a glass either. A finger's drag-turn, a
  flick, the Flip button and `F`, each on a glass that waits, one that has
  run out, one that is paused and one that runs, over and back: a waiting
  glass waits with its sand below (showing its whole time) and then above, a finished one
  with its sand above (its full time) and then below, a paused one stays
  paused with its time swapped and back, a running one runs on; after one
  more turn Start (for the Flip button and `F`) or a tap on the glass (for
  the finger's turns) starts each of the first three. Its control is the
  tree at f7e10b9 (`git archive`, given as `--root`), where a turned
  finished glass runs. MIDTURN, `--only midturn` (1.22.0): while the Flip
  button turns the glass, Space on a running glass lands it paused and it
  stays so, Start on it turned again lands it running, Start while a
  waiting glass turns runs it as it lands (turned over again, its sand
  below), and the page hidden 0.4 s into a running glass's turn (its frames
  held, as a phone's are) for 3 s sets the turn down at once, the clock
  swapped, and counts the 3 s. Its control is `bc25789` (`git archive`,
  `--root`), where all four fail. Every script `index.html` loads
  script `index.html` loads is served as it is, except that a suite may ask
  for the motion stub (`stubs/motion-stub.js`, driven by the test), which is
  then served at `motion.js`'s path. Real sand is the app's only sand, and
  this Chromium has `navigator.gpu` but no adapter, so every page a suite
  opens starts from a saved `{ v: 3, realSand: false }` (the hidden switch,
  in a save of the version whose step leaves it alone) merged under what
  the suite seeds itself (`lib/seed.js`, in the harness and in the suites
  that open the app on their own: `render-app`, `audio-api` and
  `lib/replay-iphone.js`): the suites measure the classic sand, as before.
  (Version 3 on purpose, though the store is at 4: each page then runs the last
  step once, as an upgraded person's does.) A page seeds `realSand: true` to
  have Real sand, or `rawStorage` for exactly
  what it gives (`{}`: a first launch). A page with a save, which is every
  page but those, is shown no tip of the first launch: a save without
  `hintTips` has had them (the record's `from`). A first launch is, as on a
  phone: its tips come 1.2 s after the app has opened, take no tap, put
  their words into `#toast` without showing it, and save `hintTips` once
  (`app-firstrun` holds all that; a suite that opens a first launch and watches
  the toast's words, or the save, sees them). This Chromium also refuses every
  screen wake lock, at the launch and within a touch alike, so the harness
  gives each page one that is granted as a phone grants it (refused while the
  page is hidden, let go when it is), and a page opened with `wakeLock:
  'refused'` is refused every time; `app-regression` holds both (LOCK). A page
  a suite opens without the harness keeps the browser's refusal. A control that
  needs an older `app.js` gets it over today's page through `lib/oldapp.js`
  (`serveOld(env, rev, change)`), which puts a few lines in front of the old
  script: for every id that commit's page had and today's has not, an empty
  hidden element of the same tag and type. Without them the old script would
  throw at an element that is gone, and the control would fail for a wrong
  reason. Today's `app.js` is never served over an old `index.html` in a
  control: it would not start. `app-upgrade` seeds nothing: it runs
  the app as an iPhone would after the update, Real sand on. `app-session`
  ends with the app's shortcut: `./?t=300` over a saved session of a running
  5-minute glass is a new glass, after a plain launch has picked that glass
  up (the control); then, launched at `./?t=300`, a running glass is kept with
  its time through the browser's reload and the app's own for a shape used,
  looked at first or among others, and so is a duration picked after the launch
  (the control: a copy of `app.js` that leaves `?t=` in the address loses all
  four; Real sand's switch, whose reload was a fifth, went in 1.22.0). The
  crack's pixels are compared in the page, the patch before a reload kept
  in its `sessionStorage`. `app-breath` covers breathing pace: the Tune row and what is
  saved, the toast's place just above the sheet, the three patterns against
  the wall clock, a blocked main thread, a hidden page and a long sleep,
  easing back to rest, Reduce Motion, Full Zen, the landscape halo, a damaged
  saved pattern, and that only a compositor transition of opacity and scale
  ever runs; and SWELL, how strong the light of a full breath in is on the
  screen. On a standing glass, under each of the nineteen sands, the layer is
  held at rest and at `.in` and the screen is read at four places: beside
  the glass's neck, through the upper bulb above the sand, through the empty
  lower bulb, and at the screen's left edge; and once more with the sand's
  colour taken out of the room (`--glow-a: 0`), which leaves the room's own
  ground, and on paper the breath's shade. What the sand's light adds at a
  full breath in is held as a multiple of what the room has there of its own
  (the sand's colour, its strength and the glass's tint are in both, and
  cancel): in the dark look at least 2 beside the neck and 1.5 through each
  bulb (it is 3.0 to 3.2 and 2.1 to 2.5), on paper at least 3.6 of the wash
  beside the neck (4.2 to 4.6) and a shade that darkens the edge by at least
  6.5 levels (7.9); and the rule that draws the layer while the looks fade
  (`html.look-fade`, held at `--lk` 0 and 1) gives each look's own swell at
  its end, as strong and the same picture to a level. The controls:
  1.25.0's three rules served after the style sheet's own, whose swell was
  too faint to follow (1.3 and 0.9 to 1.05; 2.9 to 3.0 and 5.3 levels: every
  sand falls short at every place), and the fade's rule alone left at them
  (55 and 21 levels from its looks' pictures). INK (`--only ink`): the line
  under the time of a running glass stands in the room where the breath
  swells. On a phone with a home-screen app's insets (393 x 852, 59 px
  above: of the screens tried, the line's ground is lit most there), with
  the layer held at rest and at `.in`, the line's
  ink as the browser resolves it is laid over every px of the screen within
  the words' box (the words hidden, the picture read by `lib/png.js`), under
  each of the nineteen sands and a deep blue of one's own: no px leaves it under
  4.5 to 1 (the lowest is 4.9, under the deep blue; 5.4 under the first nine). The
  control is the line in the sand's glow alone, as it first was: at a full
  breath in it falls under 4.5 in the deep sands (Lapis 3.8, Red Garnet 4.0,
  the deep blue 3.4), and under none at rest.
  `app-sequence` covers work and rest: the Custom sheet's rest and
  rounds, a watched sequence (the length and last grain of every phase, the
  bowls, the turns, Zen), pause, Flip and Reset inside a phase, the clock
  moved on through phase ends (asleep, hidden), reloads, and Reduce Motion;
  and AGAIN (1.22.1): a finished sequence (20 s work, 10 s rest) turned over
  by Start, the Flip button and a finger, and after a reload that finds it
  finished, every frame's readout rolling up from 00:00.0 to the first
  glass's 00:20.0 as it turns, never past it, and landing there with no
  step (fe2447a rolls to the rest's 00:10.0 and steps as it lands). RELOAD
  also (1.22.1) reloads a glass paused before a grain fell and turned over
  by the Flip button: it comes back as it was, at 01:00.0, + Sand says to
  turn it over and Start runs its work (0ef3d93 takes it to be between two
  phases: 00:00.0, no word, Start on to the rest), and the same glass in a
  session saved before, without the word, comes back between two phases as
  then. GAP (1.22.1): paused between two phases, turned by a finger 200
  degrees, past half a turn and back, and by the Flip button, every
  frame's readout never above the next phase's time, no step from one frame
  to the next, landing on it (or on 00:00.0 when turned back); 0ef3d93 and
  a62b75d step 20 s and 30 s at the swaps under the hand. STEP (`--only
  step`): the sheet's three steppers on a page of their own. All six buttons
  are 44 by 44 px at least, at 390 px wide and at 320, with one round and
  with two, in rows of 52 px; a step writes only the live value it changed,
  once (every write under `#seq` is counted: the long break's too where a
  step on Rounds turns it off or back on, and nothing at the end of a
  range); the click that ends a hold steps no further, and it is one click:
  a click alone in the page's next turn after it (a key or a screen reader
  pressed straight after the lift) is one step; after a hold that ends off
  the button (the finger slid away, and no click follows), the next press
  from a keyboard (Enter, then Space) and from a screen reader (a click
  alone), 0.9 s on, each step as usual, and a tap at once after such a hold
  is one step. Each has its control, a copy with one thing broken handed to
  the page in place of the file: a style sheet with the buttons 40 px high,
  one with the rows padded as before (56 px), an `app.js` that writes all
  three values at every step, one that forgets a hold at once, one whose
  click does not forget the hold, one whose press of a finger does not
  forget the hold before it, and one with the flag that 1.25.0 had. The
  1.25.0 tree itself (`--root`) fails the size, the values and the press
  after the hold. From 1.25.0 the
  rest stands still (no turn at a work's end, its sand below, only the clock
  counting it) and a sequence may end on a long break: `app-sequence`'s
  cases were rewritten for that with the same precision (the bowl and the
  rest at once at a work's end, the turn only after a rest, the Long break
  row and the "25·5 ×4+" label, a five-item session, a three-item session
  paused at 00:00 in a work coming back as its rest), and `app-patterns`
  covers the rest and the long break on their own: STAND (the end, the
  drain, no grain counted, the turn after it), POUR, FLIPREST (Flip and a
  hand in a rest, the readout's roll, a turn past half and back in a paused
  rest), SIDE, LONG, CUSTOM-H, AWAY (hidden through a work's end, a rest's
  end, and both), LEGACY (sessions saved before 1.25.0), TOASTS and RM,
  and the sound of a rest in the app: SOFT (the frame says the rest), HIDDEN
  (a hidden page, no frames: the change set ahead for the clock's own ends,
  the settle not waited for; paused in the rest it stays), END (the end of a
  sequence's last rest: the dry water never comes back above where it was
  at the end, Softer and Birds, shown and hidden, a long break, and past the
  moment the rest's sound ends; the next Start or a reset puts the rest's
  gains back at exactly 0) and BIRDS (Tune's *During a rest*, nothing made at a
  launch, made at a Start, let go with Softer; a running sequence found at a
  launch makes no birds before a touch and plays them in its rest after one,
  heard above 1.5 kHz; Birds pressed in Tune, on a glass with a rest, heard for
  about 8 s, the water as it was, then silent and kept for the rest, let go by
  a quick duration, which takes the rest away, and Softer ends it; with no
  water the Ambience level is there with Birds on a glass with a rest, and gone
  after a duration without one). SOFT's checks in a
  work and in the next one have controls of their own (the frame saying a
  rest all through, the gains left on their asymptote); the next one is read
  at 8.5τ by the context's clock, since past 10τ Chromium puts a setTarget on
  its target by itself and that control could not fail.
  Every check there has a control that must fail: 9426982's `app.js` served in
  place of the tree's (through `lib/oldapp.js`), or a fault put into it
  (`--nocontrol` skips them); each case watches the pages its controls open and
  asks that the app started in all of them, for a control whose app never
  starts fails everything and proves nothing. OLD APP (`--only oldapp`) holds
  that watch and `lib/oldapp.js`: on a page without four elements the old
  scripts take, each starts, and on one without the bowl's old switch alone it
  throws where the lines in front are left out. The same suite holds the
  Patterns pill, each case with its
  controls: FIT (the bar of six pills, Patterns and Custom whole, with no
  scroll, from 320 to 1280 px in both looks), PILL (its place after the
  quick pills and Custom, outside their group; its name, and its ring and
  glyph in the accent while a pattern is the glass's; the word shown on
  every bar, in the row on the widest and on a line of its own under the
  six and Custom on a phone's), MENU and CARDS (the nine rows in their
  two groups, their figures, and every card's words exactly as checked, from
  a fixture typed in the suite: known-as, evidence, text, caution, source;
  no link, image or title in the sheet), Q, HOVER and ESC (a press opens a
  card and holds it, folding the one before; a mouse or pen resting 220 ms
  opens it while it stays; a finger's tap is a press; `Esc` folds a card
  first, then closes the sheet), SCROLL (a card opened by a press low in a
  short sheet is brought into view, the head still), CHOOSE (each of the
  nine, from a waiting and from a running glass: the four figures and
  `pattern` saved, the glass waiting, the focus back on the pill), KEEP
  (what ends a pattern and what does not: Custom's Set, a quick pill, `?t=`,
  Tune's breathing for a Calm one, a launch whose figures are no longer the
  pattern's), UNTOUCHED (the saved `breath` and `breathPattern` the same
  bytes before and after each pattern is chosen, run and reloaded), and the
  light: LIGHT (a Calm pattern lights the glow with the switch off, a Quiet
  sit keeps it off with the switch on, new parts on a glow that is
  breathing begin again), SIGH (half at 2.5 s, full at 3.5 s, at rest at
  10 s), PACES (Calm, Box and 4-7-8 part by part as 9426982 breathes them),
  BEGIN (the person's paces back-dated by the parts before the first
  out-breath; a pattern's light at its glass's own time) and HALF
  (`#breath.half`: opacity 0.75 and scale 1.07, no scale with Reduce
  Motion). The fix round's timing has its own cases, their controls
  84f5fe1's `app.js` (1.25.0 before it) where it shows the fault, and one
  change that undoes the fix: TURN-REST (Pause pressed while the
  Flip turns a rest over lands the next work paused; the phone's turn of a
  paused rest leaves the next work paused, of the last rest round 1 paused,
  no completion bowl; of a running rest, running), WISH (a pattern chosen
  150 or 600 ms after a quick pill on a running glass, and under Reduce
  Motion: the new glass waits), IN-STEP (a pattern's light where its glass
  is, to 120 ms, at the start and after a reload, a pause, a time hidden
  and a turn; Box ends as its breath out ends, 4-7-8 after its fourth),
  LAST-REST (a one-round glass's rest and the long break say "Resting. Flip
  to start again" and, to a hold, "Resting until time is up"; a first rest
  as before; the once-only toast on screen 3.6 to 4.6 s), HALF-ON (the
  person's pace pressed over Cyclic sighing's half-swelled glow: no jump),
  SWITCH (Tune's breathing switch under a Calm pattern shows what the light
  does, with "Set by the pattern: <name>" under it; one press ends the
  pattern and asks for the other, the four cases; the line takes no room
  otherwise and is the description's colour in both looks) and IDS (the
  app's nine pattern ids are the settings store's, and no other).
  The review's look and words round added, each beside the
  case it extends and each with a control on 84f5fe1's own files: FIT's long
  break (`25·5 ×4+15` above 340 px and `25·5 ×4+` at 320, the longest figures
  with a long break, no scroll), PILL's glyph (a rhythm on two levels, 18 to
  20 px, the bar's stroke), MENU's spoken breath (*in 4, out 6*, *four
  breaths*) and CARDS (the source line 4.5 to 1 or more in both looks), Q's
  hit area (every **?** a 44 x 44 px target of its own, no two overlapping,
  answering at every pixel of it), HOVER over the list (with a card pinned
  above, a rest on a **?** below shows its own card and moves nothing; down
  all eleven and back, each its own, wholly inside the sheet; hidden from
  screen readers until a press; no fade under Reduce Motion) and CUSTOM-H's
  *with 2 rounds or more* (shown and described while the long break cannot
  be set, the sheet still). MENU's card words are those of the checked
  data's second revision and the 25/5 line *a trademark claimed by*; their
  controls are 84f5fe1's `app.js` and three faults that put an old string
  back. `app-realsand`'s REAL-REST checks the GPU sand's
  view of the clock through a rest (`Tview`: running at 00:00 for the bowl
  and the settle, then paused with no end, asleep). One of its controls is
  9426982's `app.js` (1.23.0, whose glass turns over at the work's end),
  given the engine stamp of the `app.js` under test: an `app.js` that names
  another build than the engine served never takes the engine up, and from
  1.23.1's build 12 that control timed out instead of failing its check.
  `app-realsand` covers Real sand in this harness, which has no WebGPU
  adapter, reading its state and the reason given with it from the report
  (`Hourglass.realSandReport()`, what `?debug=sand` copies), since nothing
  in Tune says them (the sand engine's view does, and VIEW, below, reads
  it): in every case nothing stands beside the colophon but the version line,
  whatever it might be called or say
  (`stubs/page-init.js` lists what is there, `__sandFoot`; from 1.28.0 the
  colophon and the version line are the first block of the About sheet, and the
  Sand tab ends with Layered sand's row: both places are looked at), and the
  old
  line's ids and words are nowhere in the tab (until 1.22.1 the line
  `#fallback-line` said the sand was drawn without the graphics chip while
  the classic sand stood in, with "Copy a report" after a failure; the
  checks that look, OFF, NOGPU, HANDOVER, LOSS, FAIL, STAMP, SLOW, WAKE,
  LIFE, QUIET, NOREBUILD, DEFAULT-NA, DEFAULT-MOCK, MIGRATE, RESTART and
  HANG, find nothing there and the fallback still taken, and fail on
  1.22.0, whose page has the line; a copy that adds a quiet line of other
  words after the version line fails OFF's two, as the checks that looked
  only for the old ids and words did not):
  Tune offers no choice of sand (no row, switch or note for it, `ROWS` rows and
  no more); the hidden switch off, nothing
  under `realsand/` is requested, nothing is said, and Real motion's crack
  sentence is shown; on with the real engine, it finds no
  adapter ("na", "Needs WebGPU (iOS 26 or later)"), the setting stays on and
  the browser's user agent is kept; with nothing saved (a first launch), the
  engine is loaded once, the next launch loads nothing, and another user
  agent (an iOS update) tries again, while a failure in a page that was
  hidden meanwhile keeps nothing; a failure to start says why in the report
  alone, and while Real sand runs nothing shows either; a save without a
  version or of version 1 comes up on, once, so does a save of 1.21.1
  (version 2) with Real sand off, and a version-3 save that is off stays off
  (and a save with Soft and Fine comes up sunlit and in the classic grain); a
  new engine build forgets three
  failed starts and a kept user agent; the dark opening waits for the GPU
  sand's first frame (not on a reload marked `hourglass.openNow`); the
  watchdog: the GPU stopping while the glass runs in view gives the CPU sand
  after 4 s at the engine's counts, the clock untouched, a new engine after
  2 s, and the CPU sand for the session the third time in ten minutes, with
  a glass that still ends on time, and it never fires on an idle, paused or
  finished glass with its readbacks held, a calm running one, or one hidden
  10 s; on with the real adapter on a mock graphics chip whose neck
  is the valve test's model (`stubs/realsand-mock-boot.mjs`, served as
  `realsand/boot.mjs`): the handover, a 10 s glass whose last grain leaves
  within 30 ms of 00:00.0 and whose count reads 0 within 3 frames after and
  never before, Reset, a pour, a hidden gap caught up by a transfer, a Flip,
  the canvas turned by CSS while the chip's runs are held at a swap, and a
  chip lost mid-run (the CPU sand at the same counts in the same frame, the
  clock untouched, the toast, then back), and what audio.js is given (the
  stream's flow from the grains released, landings after their fall, events
  in range, poured sand landing in the top bulb, and of the bed, in a glass
  that is not moved, nothing: no thumps, slams or slides, no landing buzz;
  and the sound's stage, Surround for headphones, fed from the GPU sand as from
  the classic every frame: the turn, the upper bulb's share, the slide's
  bulb, `flat`, the rush and the leak in the glass, and each landing in the
  glass's own frame, the place heard turned back; 1.22.1's tree, run with
  `--root`, fails it);
  the bed heard when the glass is moved (`sounds`), with the mock engine
  saying what its sand does (`__mockEnv.feeds`: the frame record as an
  engine fills it, written only in frames in which the engine ran;
  `__mockEnv.tally`: fields merged into the mock chip's readbacks), the
  phone shaken through the motion stub: before the start, running, paused
  and finished, every thump and slam the engine reported is given to
  `audio.update` in that frame and played, the slides at their rate, the
  agitation and the landing buzz, with the stream and the ambience on only
  while the glass runs, and each time the same shake with the engine saying
  nothing gives nothing (the control); its sand still, the engine sleeps
  within 1.5 s although it was reporting sound until then, and nothing more
  is given (sand that moves keeps it awake and heard, the control), and a
  jolt brings the sound back within 3 frames; hidden, no update at all, the
  rush and the shimmer let go (back in view it is heard again); muted, or
  with the volume at 0, the feeds come and the output is silence, read by an
  analyser on the sound engine's last node (unmuted, it is not); and the
  engine's own ears, with nothing said for it: the mock chip's readbacks
  carry each bulb's bed, the upper one sliding within itself, then falling
  as one body and stopped by the glass, and the real adapter's slides, agitation and
  one landing, at the energy of that fall, reach `audio.update` and are
  played (the same bed at rest in the records gives nothing); a start
  that fails keeps the setting and stops after three launches (an engine
  file that cannot be had with no connection is not counted); a start made
  again in the same session that finds no adapter keeps nothing, "Needs
  WebGPU" is believed for seven days, and a start that took over gives the
  retries back; a stale build stamp says it is updating;
  a start held 4 s, as slow as an iPhone's home-screen web app opened cold
  (the CPU sand shown and running meanwhile, the boot veil held 1 s and no longer, the
  canvases cross-faded only once the engine has drawn, the clock's end not
  moved by the handover, nothing counted, the glass on time); the screen
  wake lock held while the GPU sand runs (a stand-in for the browser's,
  which a headless Chromium refuses), let go while hidden and taken back,
  and every gap caught up by a transfer, also one past the end; the
  graphics chip lost while hidden (silent, rebuilt on return), in view (the
  toast, rebuilt after 30 s, the session's rule from 1.23.1), and a second time within 10 minutes (the CPU
  sand for the session, nothing counted), lost just after the engine adopted
  the sand or just after a rebuild handed it back (never handed to the lost
  engine), and a rebuild that finds no device; the colophon with About left
  open as the sand changes hands (`colophon`, 1.22.1: through a
  slow start's takeover, a loss and the rebuild it gives the count of the
  sand that runs, and "on the graphics chip" only while Real sand runs; a copy
  whose handover does not write it keeps what it said as the sheet opened);
  the phone's motion never
  starting a glass (`waits`: on the mock chip with the motion stub, after
  Reset the phone turned over and back three times: the glass waits each
  time, the clock unchanged, every point the chip holds above the neck
  again and all below in between, showing the time it will run (05:00.0;
  re-pinned in 1.22.1 from the 00:00.0 it read until then, which fails it
  now), the valve shut and no point across by the
  plant's count or the adapter's; a glass run out and turned over waits the
  same way and a tap runs it out on time; the control is `app.js` with
  `stateAfterSwap()` as it was, where the same turns end the glass and then
  run it); points stuck above after a
  sequence ended while hidden (moved by the residue rule); the GPU sand
  asleep drawn again after a theme, a turn of the screen and the frame None;
  the handover held until a Flip is over; and a glass that does not
  crack: the drop that cracks the CPU sand's glass (its control) only thumps
  and clacks, quick knocks crack
  nothing, a crack from before stays, leaks nothing and mends, Reset makes
  it whole, and a theme or layered sand chosen while the GPU sand runs (the
  new colours at once; a re-tone that moves no grain); and `?debug=sand`
  and its "copy the report", which carries the start-up times and the
  stream's first fall to the reports (a home-screen web app cannot open
  `?debug=sand`: its report is the one the sand engine's view copies). Its
  VIEW case (`--only view`) holds the sand engine's view, the sheet that the
  version line opens: the line is a button, underlined, its words unchanged,
  named for a screen reader by them and "Sand engine"; the view takes the About
  sheet's place and gives it back scrolled where it was, the focus on the
  version line, and About then gives Tune back. It says which sand runs and why
  in eight states: on (the
  mock engine taken over), na (the real engine, which finds no adapter
  here), failed (the mock engine's self-test), gaveup (three failed
  starts saved with this engine build, nothing asked for), starting (an
  engine 30 s slow), off (nothing asked for), updating (an engine of
  another build) and paused (no adapter where Real sand has run before), with
  the state by its name, the reason, the failed starts and the engine's build,
  and "Try again" in failed and gaveup only. On Real sand its figures hold the
  start's times as the engine's `stats()` have them, the heat guard once it has
  tripped (said for the engine) and the graphics chip once it was lost;
  left open while the device is lost, it says the new state; "Copy the
  report" copies `realSandReport()` (the state, the reason, the start's
  times, the log) with the toast above the sheet, and the report holds the
  state of the sound's context. Where the clipboard refuses, the report is
  copied by hand from a field ("Copied", or "Could not copy" where that
  fails too) and the focus is still on the button. "Try again" with no
  connection and no worker says so and loads nothing, with a worker it
  loads the page as ever; under a running glass of 2:00 the time left goes
  on by the clock across the load. "Try again" forgets the failed starts and
  loads the page again: the engine is asked for once more, and the view is
  open again and says how it went (a self-test that still fails: one failed
  start, "Try again" again; an engine that starts: Real sand, and no "Try
  again"). And the whole road: the engine's module served as `text/plain`
  (a shell that serves `.mjs` files under the wrong content type) for three
  launches, "failed", "failed", "gaveup"; the fourth asks for nothing and
  the view says so; once the module is served, "Try again" brings Real sand
  back, and the colophon says "on the graphics chip". The controls are
  copies of `app.js` with one thing undone: the version line left a plain
  line; a view that says of every state what it says of "off"; one that
  never offers "Try again" and one that always does; one whose figures,
  telling, copying and sound are left out; one that lets the focus fall,
  one that looks for no connection and one that keeps no session; and a "Try
  again" that forgets nothing, under which the page loads again, three failed
  starts are still counted and Real sand never comes back. Its LIGHT case holds
  that the sand's light and the look reach Real sand, with the real adapter and
  the app's own Renderer on the mock chip: at the handover the engine is told
  the sunlit light and the look shown, and its frames are drawn with that
  look's constants and the room's key; a change of look is told on the frames
  of the fade, with shares between the looks that never go back, and ends on
  exactly the light look's; the engine told Soft (by the test, for no row asks
  for it from 1.28.0) takes the light out of its frames and the classic sand's,
  and Sunlit puts it back; with a slow start over a save with Soft, the look
  changed while the engine is not ready breaks nothing, and the engine takes
  over sunlit and in the look of then (control: an app that hands over the dark
  look's light). Its other control is an app that never tells the engine, which
  stays soft.
  Its GONE case (1.23.1) holds a lost graphics device and the session's rule
  for new ones. The device lost with reason `destroyed` and no message (what
  a browser tells when its graphics process was ended) while the glass
  runs, waits, is paused or has finished: the classic sand is the sim before
  another frame, at the ledger's counts, the clock untouched, its canvas
  shown, with the toast; the control, the engine with 1.23.0's rule, keeps
  the dead engine on screen. Lost as the real `start()` runs its self-test
  or the real `adopt()` settles: "starting" again, nothing counted, a new
  device 30 s after the loss, which takes over; the controls, the engine
  without its lines for it, count a failed self-test, or never end the
  start. Every engine losing its sand 3 s after it takes over, a new device
  always to be had: told losses give one new device, 30 s on, and the second
  is final; told and untold by turns (the watchdog), so that neither the
  engine's rule nor the watchdog's ends it, give two new devices in the
  session, none sooner than 30 s after a loss, and the third loss is final;
  the controls, `app.js` with a wait of 0 s or with 99 devices allowed, make
  them sooner or make a third. No adapter at a launch where Real sand has
  run before (`hourglass.realSandRan`, which a first takeover stores):
  paused for that launch, nothing kept, the next launch asks again; where it
  never ran, kept for the user agent as ever (the control). After 1.23.1 the
  older cases that wait for a rebuilt or a new engine (LOSS, LIFE, HANG,
  RESTART, COLOPHON and others) wait the session's 30 s where they waited
  2 s, on glasses long enough for it; what they hold is as it was.
  The monitor every suite runs (`stubs/page-init.js`) follows
  `Hourglass.sim` when Real sand takes over, and checks the GPU's readbacks
  against its count (`audit()`). `app-regression`'s service worker check
  serves a new build of the engine midway: the app keeps its cached engine,
  a lab page gets the new one at once, and nothing a lab page fetched is
  stored; a lab page written for yet another build says so, with both
  stamps, loads once and leaves the app's cache whole, and the app then
  starts offline.
  `app-upgrade` covers what an installed copy does when a release comes, in
  Chromium with the service worker on, the app served from a scratch copy
  swapped under the same address, and offline meaning the server stopped:
  `origin/main` installed, then this tree, two launches with a connection
  and one offline (no error, no 504, one cache, and the version line
  "Version X.Y.Z" with nothing after it), then a newer release installed
  while the page is open (the line says the update is ready); a deploy
  that lands while an install is downloading (no copy of two releases is
  kept, and the next launches end on the newer one, whole); a server that
  sends `Vary: Accept` (a launch of the installed copy asks it for
  nothing); `app.js` itself or the style sheet missing from the cache (the
  page still says it is updating); a release
  whose `SHELL` names a missing file (its install fails, leaves no cache,
  and the installed release runs whole, online and offline); a script taken
  out of the cache (offline the page says it is updating; one launch with a
  connection fills the cache again, from the same release only); an older
  release (1.10.0) with `app.js` taken out of its cache, met online by this
  tree (the page says to open it again in a moment, not "with a
  connection", and the next launch runs this tree; its control is this tree
  with the online words taken out); the same for 1.18.0 (f7671de), whose
  page loads the settings store but whose renderer has none of the light
  look's parts (`missingParts()` names them: the same words, nothing built, no
  error; its control, this tree without that look, throws); and for 1.27.0
  (`base.REV_127` of `lib/base.js`, the release before Tune lost its switches),
  whose page and store have not what this script takes (`missingParts()` asks
  for a store of version 4 or later; its control, a copy that does not ask,
  throws nothing: it builds over the old page and says nothing); a lab
  page that meets another build (the app's cache stays whole); and an update
  that never finishes over a copy installed before the snapshot worker
  (13a9772's worker fetches each file it answers into its copy, so offline
  the copy is mixed: this tree's page without its settings store, a file the
  old page never asked for; from a release that moves files, without every
  script at its new place too. The page says it is updating and throws
  nothing, and runs again with a connection). Its controls run 13a9772's worker and
  lab (v1.9.0, a release before the snapshot worker), which fail the
  same checks: an empty cache left by the failed install, the next release's
  files on the page, the engine dropped from the cache; and a copy of
  `app.js` that starts without asking whether its parts are there, which
  throws in the mixed copy (the words then come from the page's own last
  lines; with those taken out as well, it says nothing). And old saves
  (`--only "old saves"`): each of the six materials, chosen with its own card
  in release 1.13.0 and in release 1.10.0 (with layered sand on, the bowl
  off and the rain), comes through the update to this tree with the same
  colour table, caps and picture, drawn by the renderer's own bundle, the
  page's accent the sand's own (the same as before but for Volcanic Black's
  and Lapis Lazuli's, new in 1.20.1), saved
  as that sand over its own finish, and every other setting as it was,
  online and offline (what the app keeps of its Real sand engine aside); a copy
  without the finish's migration is found out. And SAVES 1.27 (`--only "saves
  1.27"`): 1.27.0, installed, writes a save with what 1.28.0 changed or took
  out of sight (Daytime, Soft, Finest, the screen left to go dark, no frame,
  Around, no bowl, a 10-minute fade); then this tree over it: the first frame
  is in the browser's look, the note on the background is said once, the sand
  is sunlit and classic, and every other thing is as it was; then 1.27.0 served
  and installed again: it opens with no error and shows what it can. Its
  controls are this tree without the version step, which comes up dark and says
  nothing, and one whose store still takes Soft. It needs `origin/main`,
  422c49c (release 1.27.0), d6482bd (release 1.13.0), 5911e24 (release 1.10.0),
  f7671de (release 1.18.0) and 13a9772 from git (`HOURGLASS_MAIN=<ref>` names another first release;
  the old saves are always made by those two releases).
  `app-tune` (`--only spatial`) also covers Surround for headphones, the switch
  above Play in silent mode (rewritten for 1.28.0; to 1.27.0 a row of three,
  Off, Around and Drift): off as the app comes; it saves `spatial` alone and
  tells the sound engine `setDrift` then `setSpatial`, the glass's arrival
  asked for as it goes on, whose stage then comes in and is taken down by
  itself in the browser's own audio; the line about AirPods is shown, and tied
  to the switch for a screen reader, only while it is on; a reload comes up as
  saved; a save of 1.23.0 with the stage on moves, a saved Around stands still,
  through off and on too, and one left behind an Off moves once it is on; with
  Reduce Motion the water is told to stand still at the launch, by the switch
  and as the setting changes, each way, and nothing of it is saved (the
  controls: the engine not told, an arrival asked for going off, the line left
  tied, a switch that writes `spatialDrift`, a store without its step and one
  with another default, a copy that does not ask for Reduce Motion and one that
  does not follow it). `app-tune` covers Tune's four tabs: one panel shown and
  remembered, the sand's one light (LIGHT, `--only light`: a save with Soft
  opens sunlit and is saved so, and the Sand tab has no row for the light or
  the grain; controls: a store that still takes Soft, a page with the row put
  back; and through a Flip every frame of the classic sand is drawn with the
  glass's angle of that frame, the swap's too, where a copy that draws it
  without is half a turn off: the control), the
  tab row in one place on every tab, and within a finger's reach on each
  (a tab whose button has left the screen is counted against it, not left
  unmeasured), the sheet's top 44 px under the neck,
  the tabs as a screen reader meets them, the haptic labels on every button
  at boot, the reset link (what it puts back, the sand, the frame and its
  finish among it, the Sand and Bowl levels, When time is up, the fade before
  the end, Surround (off, its water moving) and During a rest, seventeen things
  in all, with controls that leave one as it was, and what it keeps, the
  custom sand's colour, Play in silent mode, the six quick durations and Show
  when it ends among it, with a control that puts silent mode back on and one
  that puts the quick durations and Show when it ends back; its first tap's
  question said to a screen reader through a status drawn nowhere, still
  standing after 5 s and given up by another tab, by the Settings tab's own
  button, by closing Tune and by opening About; a double tap one tap, as the
  question and as the answer, after which the link asks nothing new, also
  where the answer holds the page for 0.5 s and the second of two real touches
  220 ms apart is handled late, by the haptic label of an iPhone too; an
  answer made 0.4 s or more after the question was drawn and after the last
  tap refused: two real touches 550 ms apart on a page held up for 0.9 s,
  before the first is handled or in the frame after it, only ask, and so do
  three touches 260 ms apart and Enter held down for 0.65 s with its repeats,
  and the next tap or press answers each; Enter twice, or Space, 0.6 s apart
  asks and answers; a copy that does not disarm as a tab is shown must
  fail, one that leaves the tab already shown alone, one that asks again at
  the second half of an answer, one that takes the time a tap is handled for
  the time it was made, one that does not ask how long its question has been
  on the screen, one that counts from when the question was put in the page
  and one from the frame before it is drawn, one in which a refused tap does
  not start the 0.4 s again, one that leaves a held key its repeats, one that
  takes no key, and one that takes a double tap for its answer), each
  tab taking a tap 3 px above and below what is drawn of it (`--only
  target`, at 393 x 852 and 320 x 568, its reach clear of the close button,
  the next tab and the rows), the focus kept in an open sheet by Tab and
  Shift+Tab (`--only focus`, Tune and the custom-duration sheet), every
  radio group one Tab stop with the arrows, Home and End choosing in it and
  saving what a tap saves, and the groups themselves held to a list of names,
  eleven of them (`--only radios`, with a control for each), `lib/tune.js`'s
  own way to what stands in the About sheet, and back to Tune's own controls
  from there (`--only reach`), and the
  "more below" hint (`--only hint`): at 393 x 852 a tab that can scroll
  shows it at its top and in its middle and not at its end (every tab can, at
  that size); a
  scrolled tab fades its rows under the tab row; a finger on the hint
  reaches the row under it (the lowest point of the hint over a control
  that does not load the page again: on the Sand tab at its top, or, where
  no row or sand lies under its hint, as since the sheet stands taller, on
  the first of the other tabs that has one there; the row is read again by
  its name after the tap, since a switch may show a row more and scroll its
  tab); the sheet, the tab row and each tab's
  first row stand where they did before the hint (on the Sand tab the
  line of theme cards stands there from 1.27.0, its top 530 px down, where the
  first material card and from 1.14.0 the first sand stood, and the first
  sand is 96 px lower, at 626; all of it 25 px
  higher than to 1.25.0, with the glass, since the bar under it is a line
  taller for the Patterns pill, and the sheet's top, 44 px under the neck,
  430, 341 and 477 px down at the three sizes of `--only top`); a row that
  comes or goes by no tap keeps it right ("Your colour", as the custom sand is
  given to the app from outside Tune, taken away, and found again at the next
  launch, with Real sand failing to load meanwhile and no line at the tab's
  foot; to 1.27.0 it was Grain that came and went; measured as a browser that
  does not anchor its scroll shows it, the tab's body given `overflow-anchor:
  none` for this case; a page without a `ResizeObserver` misses the row and
  must fail); and Reduce Motion shows it without a fade. The suites reach a
  control of Tune through `lib/tune.js`, which opens the sheet and taps the tab
  whose panel holds it, read from the page; what stands in the About sheet it
  reaches by the link there, and it closes About when a control of Tune is
  asked for. The number of Tune's rows is written there, once (`ROWS`).
  `app-tune` (`--only ABOUT`) also covers the About sheet: at the foot of the
  Settings tab, between "How it works" and the reset link, there is a button of
  that name, 44 px tall, which says so when an update is ready ("About · update
  1.28.1 ready") and is "About" otherwise, and until it is first tapped the
  page holds no link at all; the sheet's first block, the name, the version
  line and the colophon, is in the page before that; one tap opens the
  sheet in Tune's place, a dialog with its close button and the focus on
  it; it says the app's name and the page's own version, the licence
  sentence, where the source is and the tag "v" and that version; it shows
  the notices of the tree's `realsand/LICENSES.md` (read by the suite)
  word for word; its words are longer than the sheet and scroll with the
  keys (one `Tab` from the close button is on them, `End` and `Home`), a
  selection of the sheet holds them, and a long press on them is left to
  the browser, as nowhere else on the page; Tab and Shift+Tab stay in the
  sheet; Escape and the close button each bring Tune back on the Settings tab
  at its foot with the focus on the link, also in a browser that forgets
  how far a hidden sheet was scrolled (the suite makes this Chromium
  forget), and the sheet is built once; with Tune closed too the sheet is
  put away and its link has no box. With the network off, and no worker
  installed, the tap shows both notices whole and the page asks for
  nothing (the control reads the notices from the file as the sheet
  opens). The link is the repository's own page, its words the address,
  `target="_blank"` and `rel="noopener"`: a tap opens it in a page of its
  own, with no `window.opener`, and the app's page stays as it was, the
  sheet open and the glass running (the address is answered by the suite,
  never by the network); pressed while the sheet goes down, the link
  takes no tap. At 320 x 568 in both looks and 390 x 844 in the light one
  the sheet is in the window, no word runs out of it sideways, and every
  word, and the link that opens it, is 4.5 to 1 or more against the sheet
  over the page, black or white, none under 12 px. On an iPhone's shape a
  finger on the link ticks. Each has its control: a copy of the page, of
  `app.js` or of the style sheet with that one thing undone.
  `app-time` covers the Settings tab's own rows (settings design 3.4): its
  order (Real motion, Show when it ends and Haptics; While it runs: Breathing
  pace and Full Zen; Quick durations; then How it works, About and the reset
  link); the six quick
  durations, each set in turn with the custom duration's dial in its
  minutes-only mode, the pill under the glass changed at once, saved, Tune
  back with the focus on that button, and the six as set after a reload;
  the lit pill (the first of two the same; a pill changed while the glass
  runs leaves it running with its time, the light follows the number,
  none the same lights Custom); the dial closed three ways without Set
  (nothing changes); the keyboard and the names a screen reader meets
  ("Quick duration 3: 10 minutes, change", "Set quick duration 3 to 12
  minutes"); at 320 x 568, in a browser that forgets how far a hidden sheet
  was scrolled, Tune back from the dial where it was, the button in view (a
  copy that does not put the place back must fail); the tab at 393 x 852, 375 x 667 and 320 x 568 (no sideways
  scroll, nothing outside the sheet or cut, buttons of 44 px at least) and
  six "99" pills under the glass at 320 px; and Show when it ends with a
  clock the test sets and a fixed locale and time zone (en-GB in
  Europe/Berlin, en-US in America/New_York): "Flowing · ends 14:34" and
  "2:34 PM", the same over a minute boundary with nothing written to the
  page, later after sand is added, right after a turn, gone while paused
  and later by the pause, gone at the end, across midnight, the phase's end
  in a work and rest sequence, the switch off giving today's words exactly
  at every step, the switch in Tune, Zen and a short screen, and the time
  zone changed while the glass runs (Berlin to New York, the end given in
  the new zone within 10 s). Every check
  has a control (`--only order|quick|lit|cancel|keys|fit|ends`).
  `app-mode` covers light and dark, the Zen button and the double-click
  (release 1.19.0): each of the three backgrounds saved comes up in its look
  (the page's `data-look`, its theme-color, color-scheme and status-bar
  metas, the renderer's shading, the moon button's state and the Tune row's
  choice); the three choices in Tune's Glass tab change the look with
  nothing built again (a look is read once its fade is over); the moon button turns to the other look and back, kept
  over a reload, and turns Match phone into a choice of its own; a save
  of 1.18.0 comes up dark; the reset link puts it back to dark; the first
  frame painted is in the right look for every choice (an init script reads the
  page at its first animation frame; a copy of the page without its early
  script must fail), and so is the first frame of a save of 1.27.0 with
  Daytime, in a light and in a dark browser (a copy whose early script no
  longer knows the word must fail); Match phone with the browser's colour
  scheme emulated light and dark, changed while open, and changed with no event
  while the page was away, on each of the three ways back (copies of `app.js`
  without the scheme's listener and without the look on return must fail);
  UPGRADE, the save with Daytime: Match phone chosen and saved, and the note
  that says so once, not at the next launch, not on a hidden page but as it is
  shown, never once the moon button or the reset link has settled the
  background, and only after a rest's own note has been read (a copy without
  each of these must fail); a running glass keeps its time within 40 ms over
  four changes of
  look; the contrast of every text of the bars, the state line, all four tabs
  to their last row, the dial sheet and the Patterns sheet against its
  ground, from computed styles, with the breathing pace on (its pattern's
  row is a row's own choices, a ground raised twice, one of them chosen, with
  figures in them), 4.5 to 1 or more in the light look at 393 x 852 and
  320 x 568 (a paler third ink must fail) and in the dark look, the third
  ink included (the third ink as it was to 1.25.0, 0.38 of the ink, must
  fail, and so must figures left in the third ink in a chosen choice); the
  state line of a running glass in each of the nineteen sands and a deep colour
  of one's own, in both looks (in four fifths of the glow, as to 1.25.0,
  Lapis, Red Garnet and the deep colour must fail); MORE, with the system
  asking for more contrast (`prefers-contrast: more`, emulated): the second
  and third inks stronger, the hairlines at least twice as firm and a
  sheet's ground solid in both looks, half way through a change of look
  each half way between the two looks' stronger ones, every text 4.5 to 1
  and every text in the page's three inks 7 to 1 (a style sheet without
  the rule, and one whose fade does not know it, must fail); the glass's outline on white, from the screen's
  pixels along a line through the empty lower bulb, for the drawn glass and
  (software WebGL) the rendered one (without the light shading each must
  fail); Moonstone, White (from 1.27.0) and a very pale custom sand against the paper,
  the bed at least 1.3 : 1 (the same measure on a ground of the sand's own colour must fail); the Background
  row and the dial sheet at 393 x 852 and 320 x 568; the Zen button's name
  and icon, not pressed, and in Zen the same button pressed and "Leave Zen"
  (an app that leaves its name alone must fail); and the double-click of a
  mouse into and out of Zen and Full Zen,
  not on the glass, a button or a pill, not by a finger, not with a second
  click 0.75 s late, nothing started or turned (copies without it, with a
  finger's taken, with a 2 s wait must fail), on the Zen button its own two
  clicks, in and out again (a button that only brings Zen must fail); and a
  keyboard alone (Tab,
  Enter, then Escape or Enter again) and a mouse alone (the button, then a
  double-click or the button again where it was, dim and in Full Zen) in and
  out (a button that only brings Zen, and a style sheet without the button's
  own rule, must fail).
  Release 1.20.1 added: GROUND, the ground one from the top edge of the
  screen to the bottom, as the home-screen app has it (the insets, 47 px above
  and 34 px below, put in through the page's own variables, and `100dvh`
  served 34 px short of the window), at 390 x 844, 393 x 852, 430 x 932, 375 x
  667 and 320 x 568, in Zen and with Tune open, in both looks: the app's box is
  the window's, and four columns near the sides, scanned from the screen's
  pixels (5 above each point against 5 below), step by no more than 12 levels
  outside a control (the app's box 100dvh tall again must fail); FADE, a
  change of look held half way (its animation paused, `--lk` at 0.5) lies
  between the two looks for the room beside the glass, the bar, the glass's
  drawn layers, the body's colour and the theme-color, with a glass running
  (an app without the fade must fail), and the rendered glass (software
  WebGL, its two canvases read alone on a grey) between its two programs' pictures (one that only switches program
  must fail); each end of a fade exactly the look as the app opens in it, to
  the pixel; LAUNCH, no fade at the launch in either look (a page that put
  its look on after the first frame and faded to it must fail); REDUCE, at
  once with Reduce Motion (an app that fades all the same must fail); TWICE,
  two and three quick changes, each made in a fade held 40 % of its way, end
  exactly dark and light, and each new fade starts from the very point the
  page shows (an app that starts each change again from the look it left must
  fail); PACE, a running glass keeps
  the wall clock's time over three fades and the glass is redrawn in each
  frame in under 16 ms; PILLS, the six pills and Custom whole with no scroll
  at every width from 320 to 2560 px, also with six of 99, a phone's pills 34
  px wide at least and 30 on the narrowest (in 1.25.0, with the
  Patterns glyph in their row, 30 and 27; without the bar's own measure the
  last pill is cut at 1280 px).
  Release 1.20.2 added to GROUND a layout viewport shorter than the window,
  as an iPhone's home-screen app in the light look can lay the page out: the
  body and the app's box end 59 px short at the bottom, or begin 59 px down,
  and the canvas (the root's colour) shows there. At 393 x 852 and 375 x 667,
  plain, in Zen and with Tune open, in both looks, and half way through a
  fade either way, the four columns find no step where the room meets the
  canvas; on the ground as it was (`oldGround()`: no flat edge to the room,
  the canvas the page's own colour, the scrim to the edges) they must find
  one in the light look at both ends and sizes, with Tune open at the top in
  both looks and half way through a fade. The bottom bar's own shadow was
  taken out of the picture before the scan until 1.22.0, as the bar is out of
  the scan: it reaches past the app's box, which cuts it at its foot, and
  half way through a fade it read 11 there at x = W - 7 in one run and 14 in
  the next (the computed colours the same, the browser's raster of the box a
  level apart); without it the ground meets the canvas at 5 to 8. From
  1.22.0 the shadow is in the picture again (the paper's from a quarter of
  the way through a fade; the dark one half way to the paper, as before,
  steps by up to 20 there: its control), and from 1.22.1 a case held half
  way is scanned once its picture holds still (two screenshots 120 ms apart
  the same): taken within a few frames of the hold, about one picture in two
  was a level darker inside the app's box than the one the page settles on,
  its styles the same, which put the measure at the box's foot at 13
  against the 12 and failed GROUND about one run in two. FIRST
  reads the canvas as the
  room's edge (`#ece9e2` light, `#090a0c` dark) and the body as the page's
  colour. STANDALONE (1.21.1): in a home-screen app the app's box is exactly the
  layout viewport's, never taller, and the bar and Tune end where they do in
  a tab, at 393 x 852, 1280 x 800 and 412 x 915 in both looks. A test browser
  cannot be a home-screen app and its vh is its window, so the home-screen
  app is played: every `@media (display-mode: standalone)` made true and
  every 100vh and 100lvh 56 px more than the window shows, as on an iPhone
  whose web view showed about 796 of its 852 pt while vh measured the whole
  screen. The control is the stylesheet of 2aba504 (release 1.21.0, whose
  home-screen rule, from 1.20.2, made the box as tall as the larger of the
  window, 100vh and 100lvh) played the same way: its box and bar run past
  the window, and the bar's foot is lost. MEASURES: a tap on the version line,
  in the About sheet, opens the sand engine's view, and the last thing in
  it is one small line of the page's measures, exactly what the page reads,
  in words that can be selected; nothing appears at the Sand tab's foot
  (to 1.25.0 the line came there for 8 s), the view opened again in a
  narrower window says that window's, and nothing is stored (the control: an
  `app.js` that leaves the measures out of the view). At 320 x 568, with
  three failed starts saved so that the view has the most to say, the view
  is longer than the screen has room for: scrolled to its end, the measures
  are in sight whole and its close button still is (the control: a page
  whose view does not scroll, where they lie below the screen's foot). And
  every text of the view stands 4.5 to 1 or more against its ground in both
  looks, measured as CONTRAST measures (the control: its small words in a
  paler grey). SAFE (1.26.1): the safe areas that come late, as a web view
  gives them. A page laid out with insets of 0 is given 62 px above and 34
  below, with no `resize`: the glass goes to stand between the top bar and
  the panel, at 402 x 874 and 375 x 667 (the control: an `app.js` that does
  not watch `#safe`, whose glass stays over the bar).
  The screen's pixels (a screenshot, read back in the page) and the glass's
  drawn layers are kept and measured in the page, and only the measure comes
  to Node: a mean, a scan's result, a distance, or a picture's size, hash
  (FNV-1a) and sum where two pages' pictures must be the same to the pixel.
  Pixels as numbers never cross: each value of an answer costs Playwright's
  protocol about 5 µs and 200 bytes in Node (1.63, measured), and the two
  drawn layers are 19 million of them at 390 x 844, 100 s and over 3 GB a
  picture. In this suite every question to a page ends after 30 s, an answer
  of more than 20,000 values is refused in the page (`lib/ask.js`, which
  every suite's `t.eval` has too), a case that is stopped
  so fails by name and the next one runs, and the suite stops itself if its
  own process passes 1 GB.
  `HOURGLASS_SHOTS=<folder>` keeps pictures of both looks. It runs alone
  (`--only CHOICES,TUNE,...` for parts).
  `app-look` covers the sand and the frame's finish chosen apart (release
  1.14.0): with nothing saved the glass and the page exactly as they were,
  the renderer's own bundle; each of the nineteen sands tapped in Tune over the
  caps the frame had, and None, each of the six finishes and the ten awareness
  frames under one sand (None is the frame off with the finish kept, and a
  finish turns it on); FRAME AND THEMES (release 1.28.0), the person's None
  under a theme: from None a theme puts its frame on with the glass's None
  still saved, and the card None, a month without a theme and a reload give the
  bare glass back; None chosen under a theme ends it, a sand chosen under it
  ends it and the glass is bare again, a finish chosen under it turns the frame
  on for good, and the reset link puts it back (controls: a frame shown without
  asking for the theme, a sand by hand that saves the frame on, a None that
  leaves the theme's card chosen); the second groups of
  the sands and the frames folded under one row each, out of the Tab order,
  opened by a key or a tap and held open while one of them is in use (FOLD,
  release 1.27.0); one of the six over its own caps the bundle,
  picture for picture; Custom with no colour made (a sea green, the well
  shown), a colour let go in the well kept as asked and used clamped, the
  well showing the colour used; a colour dragged (the table once a frame,
  nothing drawn or saved until it is let go); the name at the top (CHIP,
  rewritten for 1.28.0; to 1.27.0 a tap on it stepped to the next sand), which
  opens Tune at the sands from any tab, changes, saves and fades nothing,
  leaves a running glass running and the page itself unscrolled, has the focus
  on the sand in the glass, a custom one too, brought into view where it is one
  of the folded ten, also at 320 x 568, or, under a theme, on its card, and
  gets the focus back as Tune closes (`--only chip`; controls: a copy that gives the
  focus to Close, one that opens Tune where it was or at the tab's top, one
  that leaves a sand below the edge, one that steps to another sand, one that
  scrolls by `scrollIntoView` and so moves the page, one that starts the glass
  anew); the two groups of sands under their headings, one stop for `Tab` and
  one run for the arrow keys (GROUPS); the awareness themes (release
  1.27.0): the line of cards and its words, each theme in one tap, one save
  and one cross-fade, None, a sand or a frame changed by hand, a
  colour dragged in the well and `Hourglass.setTheme`, each of which ends the
  theme and brings None into view on the line (a copy that leaves the line
  where it was must fail), the keys, a
  reload whose first frames wear the theme already, the reset link (THEMES);
  This month under a set date, open and closed over a change of day, in months
  with one theme, several and none, and the cards' words, marks and order right
  when Tune was left open under None over a change of day (a copy that looks at
  the day only under This month must fail), a theme's own card kept in view as
  another month's order moves it (a copy that leaves the line must fail), and
  the keyboard's focus still on it (Lung cancer from October to November; a
  copy that does not give the focus back leaves it on the page's body and must
  fail) (MONTH); a glass in the middle of
  its run, through a reload, with Reduce Motion too (RUNNING); a rest between
  two rounds, a paused glass closed and opened again on another day, another
  duration, and the app's return by the store app's shell (`shell.cameBack`),
  `visibilitychange` and `pageshow`, each read in the tick of its call (BACK,
  `--only back`, and with `--only running` too; a control for each); the
  ten themes' names at the top at 667 x 375, 844 x 390 with 47 px at each
  side and 640 x 400, and at 320, 360 and 375 px upright with the real-motion
  button and without: each whole in its pill on two lines at most, clear of
  the button beside it, the pill 44 px wide or more, the buttons no further
  along than the widest sand's name puts them (PILL, `--only pill`; a style
  sheet that lets the pill shrink under its words must fail, and one without
  the longest name's own rule); with a mouse the line of cards has a bar of
  its own that draws it along and chooses nothing, a phone has none and gives
  it no room, and the keyboard's ring round a row that folds is whole inside
  the sheet (BAR, `--only bar`, in a browser of its own that shows scroll
  bars; a control for each); in the light look White's Play button, chosen
  duration and pressed Custom have an edge of 1.6 to 2.2 : 1 on the bar, a
  ring over the shading every sand's have, clear in the dark look, that comes
  in and goes with the fade between the looks, and the other eighteen sands
  have none (EDGE, `--only edge`; a style sheet without the ring must fail,
  one whose ring is there at once when the fade begins, and one whose pills
  come to it in a time of their own; in a browser that does not know
  `color-mix`, given as a style sheet with the function misspelt, Play and the
  chosen duration keep their shading and have the ring in its plain colour,
  where a sheet with the mix alone loses the whole shadow and must fail; and
  Set in the Custom sheet, a shape's button and the sand engine's "Try again"
  have the ring too, an edge of 1.6 : 1 or more on their sheets, clear in the
  dark look and absent with Moonstone, where a sheet with the ring on the bar
  only must fail); and a save with a theme
  opened by release 1.26.1 and back (every setting as it was, but the engine
  stamp, which that release writes as its own, 12), and by way of the store
  app's shell, and
  one with None under a theme opened by 1.27.0 (SAVES); `Hourglass.setTheme` as
  the material of old; reloads; and at 320 px four sands and four frames a row,
  and the ten awareness frames in rows of the same; ACCENT (release 1.20.1):
  each
  of the nineteen and a custom sand chosen in Tune, in both looks, puts its own
  accent on the selected pill and the Start button, no two of the twenty within
  10 (CIEDE2000; a style sheet with 1.20.0's gold for the black sand must
  fail), with pictures of the bottom bar for each under `HOURGLASS_SHOTS`;
  FADESAND: from the dark look to the light, the first frame of the fade
  draws the sunlit sand at the dark look's share (as the page and the glass
  are) and the last at the light (control: a copy that leaves the renderer
  at the end look until the fade's first step draws its first frame at 1).
  Each check has a control.
  `app-layers` covers layered sand: the Tune switch, its saving, a new glass,
  pour, flip, a restored session and Reduce Motion. `app-sound` covers the
  Sound tab's own rows (`--only
  layout,end,balance,levels,rings,tap,twice,two,quiet,away,rounds,awake,asleep,back,fade,rest,silent,restored,return,rendered,owed`):
  LAYOUT, at 393 x 852, 375 x 667 and 320 x 568 with every row there (an
  ambience, a rest, Surround on, an audio session, Balance unfolded), the rows
  in the design's order and words, silent mode last, nothing wider than the
  sheet, no sideways scroll, no word cut off, each row of choices as wide as
  its group, 44 px for every control, each named for a screen reader, the
  bowl's level gone with Silent and its note there, the fade gone with no
  ambience; END (1.28.0), When time is up: each saved state shown and none
  rewritten at the launch, Silent for a bowl that is off and for one at 0, what
  a tap saves and tells, one save a tap, a bowl at 0 given its level back by a
  ring, the bowl heard once as it comes back from Silent and not from one ring
  to another, the slider drawn to 0 that shows Silent at once and keeps its row
  until it is left, and the press that takes the focus away landing where it
  was aimed (the row goes 300 ms later), both notes, the browser's and the
  store app's, and the spoken names, each of which begins with the words on its
  button; BALANCE (1.28.0), the fold of the three levels: closed as it comes
  and out of the Tab order, opened by a tap and by Enter, its last row clear of
  the sheet's lower fade at 320 x 568, "Balance: sand off" with the sand at 0,
  the ambience's level there with Birds only while the glass has a rest; the
  Sand and
  Bowl sliders saved, told to the sound engine and shown again after a
  reload; on a clock the test moves (Date.now() shifted): the rings of Once, 3
  times (8.5 and 17 s after the first) and Until a tap (every 8.5 s,
  the last within 10 minutes), the first tap on the glass, the first button
  (Tune) and the first key (F) used up by stopping the bowl and the next one
  working, Start tapped twice 0.25 s apart (by a finger, by a mouse) where
  only the first is used up, two fingers landing together on the glass while
  the bowl is due (near its top, across its middle) only stopping it, the
  glass not turned (a copy that takes the second finger for a new gesture must
  fail; with Once two fingers do nothing), no rings and no tap taken when the
  bowl cannot
  be heard (muted, Volume at 0, Bowl at 0) and the rings stopped when it
  becomes so, nothing rung while the page is hidden and nothing late when it is
  back (and nothing after 10 minutes away), a sequence's soft bowl once
  between phases with the next phase not held and the last end ringing as often
  as chosen, the wake lock held for the rings, whatever a save from before
  1.28.0 says of the switch there was (a copy that still heeds it must fail);
  and a device that refuses the lock told of once (1.28.0), at the first Start
  by a tap and never again, nothing said with a lock given, on a hidden page or
  over a glass found running at the launch, where a lock that waits for a touch
  is held after the first one and uses no note up, and a device without any
  lock is told of at the first resume by hand (copies that speak from the first
  refusal, that never remember and that speak on a hidden page must fail);
  a glass found run out 8 s late ringing its rings 8.5 s apart from the late
  bowl and one found 11 minutes late ringing no rings, one that ran out while
  the engine's context was stopped (the lock screen) ringing its bowl once
  when the context runs again (1.22.1; fe2447a rings none), with 3 times and
  Until a tap the rings counted from that bowl, the next 8.5 s after it
  (back 0.3 s before a ring was due on the end's count: f78d015 rings it
  0.45 s from the bowl), Until a tap's last no later than 10 minutes after
  the end and the wake lock held for them, and with the context stopped until
  a touch the tap that stops the bowl ringing nothing (f78d015 rings the bowl
  after it; copies without the count, the bound, the wake lock or the tap's
  forgetting each fail theirs), the clock set back an
  hour after the end ending the rings and letting the screen go;
  the fade's share at given times left for each length saved (1 and 10 minutes
  come from before 1.28.0: on, kept, and 5 once switched off and on; the row's
  note names the length in force; a store that takes 5 alone and a note that
  always says 5 must fail), a glass shorter than twice the stretch, pause, sand
  added and a turn (the engine's gain
  gliding, no step), the switch off as before and only a sequence's last
  phase; REST (1.28.0), the row During a rest there only for a glass with a
  rest, gone with a quick duration and back with the next rest, Birds kept
  meanwhile (controls: never hidden, a new duration that does not tell it); and
  with `navigator.audioSession` stubbed, 'playback' or 'ambient' at the launch,
  after the first tap and at once on the switch, and without one no row, the
  saved value kept and nothing thrown (control: the row left shown); a glass
  found
  running at a launch coming in as at a Start (RESTORED: the start's rise
  set, and the launch's begin the only one, counted from the launch: the
  context's first run is no return; from 1.22.1 a return's rise is a
  start's too, so the count is what tells them apart, and a copy that takes
  the first run for a return fails it); and RETURN (1.22.1, re-pinned on
  purpose from the resume's rise to the start's): a running 2-minute glass,
  its sound at its level, the page hidden and the engine's context
  suspended (the lock screen), then shown, its sound read as it is heard
  (the output's gain times the hush bed's, and times the ambience's bus,
  every 25 ms): the sand under -20 dB 0.1 s after the return, rising
  throughout its 1.5 s (no fall of more than 3 dB: the stream breathes),
  never above its level before the lock as it comes in, at its level after
  it; the ambience silent about 2 s, then rising, at its level by 10.5 s,
  never above it; one begin, a start's. Back with about a second left (a
  20 s glass), the ambience under -20 dB 0.3 s after the return; and a
  window whose context keeps running while it is hidden and shown (a
  computer's): no begin, no rise. And as it is rendered (an AudioWorklet tap
  on the output, the page busy for its first 60 ms back): every block after
  the lock until the rise begins under -40 dB against the output's level
  before it; and so by the other ways back (`--only rendered`, each on a page
  of its own): muted before the lock and unmuted by M as the first gesture
  back, and the volume set while the context is stopped, the context then
  run from outside the engine (until 1.22.1 both brought the sound from
  before the lock back first: 0ef3d93 fails them, up to about 0 dB); and
  three ways each kept silent by one part of the engine alone: the context
  run from outside the engine (the hush as it stops), the stop told late
  and the context resumed as the page is shown (the hush in `_recover`),
  the stop not told and the context resumed by a key (the hush in
  `unlock`). Their controls: fe2447a fails the sand, the ambience and the
  tail, and f78d015 the rendered blocks (27 of them the sound from before
  the lock, at about 0 dB); copies of `app.js` without the begin, with the
  resume's rise, and with a begin at every show, and of `audio.js` with the
  sand's beds left where they were as the context runs again, or a stopped
  context's output left where it was, each fail theirs; and for the other
  ways, `audio.js` setting the output to the volume while the context is
  stopped fails the first two, and without each one of the three hushes
  its own way. Each check has
  a control, a copy of `app.js`, `audio.js` or the style sheet with that one
  thing undone. About 6 minutes. `app-ambience` covers the six
  ambience cards: the radio group as a screen reader meets it, two rows of
  three from 320 to 430 px and in landscape, choosing, saving and restoring.
  `app-gestures` also covers Zen: none by itself, in by spreading two fingers
  or the Zen button, out by pinching, `Esc` or the Zen button again, and
  unchanged by taps, by
  playing with the glass, by a second finger while it is carried, and by a
  pinch while a sheet is open; the Zen button's pressed state and name
  ("Leave Zen") follow a pinch, `Esc` and the button, and the way back is
  said on the way in only. ZEN BUTTON, the button as the way back
  (`--only zen` runs it too): a finger taps where the button is, Zen is left
  to settle, each control of the two bars is asked whether a finger would
  land on it (`elementFromPoint` at its centre: every one before Zen, the Zen
  button alone in it), a tap where the mute button is mutes nothing, and a
  tap where the Zen button is leaves Zen; so in plain Zen (the bars at
  12 %), in Full Zen (at 0), in Full Zen on a phone that cannot vibrate,
  where the tap lands on the button's haptic label, and with Reduce Motion
  0.3 s after the tap that brought Zen, before anything has settled. Its
  controls, each a copy that must fail its check: a button that only brings
  Zen, a `setZen` that leaves the button as it was, the button's state kept
  in its own handler (a pinch then leaves it not pressed), the way back said
  on the way out too, a style sheet without the button's rule (settled Full
  Zen, the same on a phone that cannot vibrate, and Reduce Motion), and one
  that lets every button take taps in Zen.
  `app-haptics` covers the iPhone's taps: a
  label over a hidden switch on every control and on the stage, the switch
  flipping exactly when the app asked for a tap, every control still doing
  its work once, and scrolling, pouring, carrying and pinching unchanged.
  `app-targets` covers the touch targets (`--only
  BARS,TUNE,DIAL,PATTERNS,SHARED,ENGINE,HOW,LABEL,SAME`): at 390 x 844 every control
  outside the glass (a button, a slider, the colour well, a switch's whole
  row, the readout) takes a tap over 44 px or more of height, and of width
  but for the six quick pills. The measure is the page's own hit test
  (`elementsFromPoint`, which takes whole px): from a control's middle
  outward along the two lines through it, px by px, for as long as the tap
  is the control's, each control of a sheet brought to the middle of its
  tab first. The bars, also with the tilt button shown; Tune's four tabs with
  every control there: the breathing pattern's row, an ambience and its fade, a
  rest, an audio session (a stand-in every page of the suite is given),
  Surround on, a shape looked at so that its button is there, and Balance and
  the awareness sands and frames unfolded. What is found is held to a list of
  names, `TUNE_NAMES`, both ways (from 1.28.0, in place of a least number): a
  control that is missing fails, and so does one that is not on the list, so a
  control added to Tune is added there too (a run that leaves Balance folded
  must name its three sliders, one that leaves the awareness groups folded
  those twenty, and a switch more in the page must be named; a style sheet that
  draws an awareness sand 40 px high must fail); the Custom sheet's
  Close, arrows and Set (its three steppers are
  left to the Custom sheet's own checks); the Patterns sheet. ENGINE: the
  sand engine's view, opened by the version line with three failed starts
  saved: its Close, "Try again" and "Copy the report" (without "Touch
  targets" its Close is under 44 px again, and only it). HOW: the two quiet
  links at the foot of the Settings tab, "How it works" and "About", each where
  it stands in Tune, the Close of the sheet each opens, and the version line in
  About: those five and no other (without "Touch targets" the two Close
  buttons and the version line are under 44 px again, and only they: the links
  are drawn 44 px tall). SHARED: a
  point that is under another control's undrawn reach as well counts for
  both, and is found only in the 2 px between two of the top bar's buttons,
  which stand 42 px apart. LABEL, in a browser of an iPhone's shape: every
  control wears its label, the areas are the same under the labels, and a
  click 1.5 px above one pill and 3.5 px below the next chooses each and
  flips its switch. SAME: with and without the style sheet's "Touch
  targets" part every control's drawn box stands where it did and the
  page's picture shows no difference that is seen, in 24 pictures (the bars
  at 390 x 844 in both looks, at 390 x 600 and 320 x 568; Tune's four tabs
  at their tops and ends, the dial sheet and the Patterns sheet in both
  looks). Two launches of one style sheet give the same picture to the px,
  and the case says so first; with and without the part they do not: a
  positioned control is laid out in the browser's layers otherwise, and the
  fine edge of a round button or a letter falls a part of a device px
  elsewhere. `lib/png.js` reads the two screenshots (Node's zlib, no
  dependency) and counts the px that differ by 16 levels or more in a
  channel: a picture may hold 100 of them (the most met is 25, of 2.9
  million px). A style sheet that makes the chip itself 44 px high must
  fail it (some 32,000 such px, and the chip's box), and so must one that
  draws the chip's swatch 1 px to the right, every box where it was (some
  370). A change of under 16 levels everywhere is not found by this
  measure; the check says how many px differ at all (some 16,600 at most). The control of the
  rest is the style sheet without that part, as it was to 1.25.0: the 21
  controls drawn smaller (eight pills, the chip, three top buttons, three
  Close buttons, four arrows, the reset link, the volume's slider)
  are under 44 px again, and only they, and the two clicks beside the pills
  choose nothing.
  About 3 minutes.
  `app-firstrun` covers the first launch, "How it works" and the Patterns
  pill's word (`--only FIRST,TAP,SAID,KEYS,AWAY,BLOCKED,WAITS,MOUSE,UPDATE,REDUCE,HOW,PILL,ROOM,LINES,TWICE`). Its
  pages are opened with `rawStorage`: `{}`, a new install, or a save of the
  suite's own; a recorder put in before the page's scripts notes, frame by
  frame, the tip that shows, the toast's words and whether the toast is
  shown. FIRST: with nothing saved the first tip comes within 6 s, the
  words typed in the suite, on one line over the upper bulb (between the
  glass's top and its neck, on its axis), under the readout, clear of the
  bar and inside the window; left alone it goes after 3 to 8 s and the
  next comes; the four come in their order and then none; `hintTips` is
  saved by the time the first shows, and the next launch shows none in 3 s.
  TAP: a finger on the tip itself, which stands over the upper bulb, starts
  the glass, the tip gone within 0.6 s of the touch, and the next tap
  pauses it. KEYS: `Tab` twice and Shift+Tab (the focus moves on and back),
  each modifier alone and Control+L leave the first tip where it is; Escape
  sends it off within 0.6 s, and a letter the second. AWAY: 7 s out of sight
  with the first tip showing: it is out of the page at once, none shows
  meanwhile, and on return the same tip comes again, stays its time and is
  followed by the second. BLOCKED: with `localStorage` itself throwing, and
  with every write refused, two launches show no tip in 3.5 s each, and "How
  it works" is in Tune all the same. WAITS: with a tip showing Tune is
  opened and left open for 4 s, then Breathing pace is switched on with no
  touch (its note takes the tip's place), then Zen is entered for 6.5 s: no
  tip shows meanwhile, and the next comes within 2 s of the end of each.
  SAID: at each tip `#toast` (role status, polite) holds that
  tip's words and is not shown, in no frame of the launch, and `#tip` is
  hidden from a screen reader. MOUSE: with the media query a finger is
  known by answering no, the four are a mouse's. UPDATE: a save without
  the setting shows no tip in 3.5 s, and is then saved with the tips shown
  and its own volume, tab and duration. REDUCE: with Reduce Motion the
  tip's box is at one place in every frame it is in the page, and it is
  whole or clear in each, never between. HOW: the link (a button at the foot of
  the Settings tab, before the way to the About sheet and the reset link), the
  sheet (a
  dialog in Tune's place, the focus on its close button, no link in it),
  its words (each of eleven things in the paragraph that is about it, by the
  words a reader looks for: what the glass is for, the tap, the drag, the
  flick, the catch, the time, Patterns, the screen that stays on, Breathing
  pace, Real motion, Zen;
  and none of the classic sand's own: a crack, mending, gold, a knock,
  shaking, spilled sand, grains, layers), the keys (`Tab` to the words,
  `End` to their foot), the two ways back (Escape and the close button:
  Tune on the Settings tab, scrolled as it was, the focus on the link), a tap's
  reach over the link and the close button (44 px or more both ways, by
  the page's hit test), and every word's ink against the sheet (4.5 to 1 or
  more over the page and over black or white behind the blur, none under
  12 px), in the dark look at 390 x 844 and in the light at 320 x 568,
  where no word runs out of the sheet. PILL: at 390 x 844 and 320 x 568,
  with the six as they come and all of 99, the word is drawn (12 px or
  more, nothing over it), the pill is on a line of its own under the six
  and Custom, over the buttons and inside the bar, and the six and Custom
  are whole with no scroll; the page has them in the order they are seen in.
  ROOM: at 390 x 844, 375 x 667 and 320 x 568 the middles of the glow's
  pools (the room's two and the breath's three, in the dark look, the light
  and the fade) are read from the page and stand 21 px at most from the
  glass's bulbs and neck, the swell growing from the neck's; in Zen, at
  844 x 390 and at 1280 x 800 they stand at 34, 49 and 64 % of the screen;
  on the way into Zen glass and glow are never more than 15 % of the way
  apart; and Zen's note is 45 px or more under the neck. LINES: each tip's
  words as they fall in `#tip` on three phones on their side and at 320 px:
  no line is one word. TWICE: Escape twice in one turn of the page, from
  How it works, from About and from a quick duration's dial, and three times
  from the sand engine's view, which About stands behind: every sheet closed,
  the focus on the Tune button. Each
  check has a control, the same walk on a
  copy with one thing undone: the tip stood over the bar, never going by
  itself, two tips the other way round, the setting not kept, a tip that
  takes taps, a tip that goes at any key and one that goes at none, tips not
  told that the app went out of sight, tips shown whether they are
  remembered or not, tips that wait for nothing, for all but a sheet and for
  all but Zen, a toast that neither sends a tip off nor holds the next, and
  one that only sends it off, the words not given to `#toast`, the words said with a
  toast (drawn twice), a mouse told to spread two fingers, a store that
  takes a save without the setting for a new install, the style sheet
  without its rule for Reduce Motion; the link a line of words, a line of
  the page's measures still under the link at the tab's foot, the catch
  left out, the reader told to shake the phone, the words unable to take
  the focus, Tune not brought back, the link and the close button as they
  are drawn, the headings in a pale ink, paragraphs that do not wrap; the
  word hidden, the pill kept in the row (where six of 99 and Custom no
  longer fit at 320 px), and Custom drawn under it; the glow left where it
  stood, in one look alone too, lifted in Zen or on a phone on its side,
  and jumping into Zen; one height for the note on every phone; a tip
  broken wherever its line is full; and the focus of a closed sheet not
  called off. About 7 minutes.
  `app-shape` covers the glass's shape (`--only pick,look,use,shapes,sand,full,old`):
  the Glass tab's Shape section above the frame's, the nine offered shapes
  in their order, three a row, drawn at one scale, the one in use drawn
  large, and a shape held back not shown (Trumpet, held on the test's page
  alone, since Tune offers every shape); a tap that only shows a shape (nothing saved, nothing loaded
  again, the glass behind unchanged); the button that builds it ("Use Lozenge",
  by the shape's name; none for the shape in use) at 40 % of a
  5-minute glass (the page built again in the shape and Tune open again on
  the Glass tab, the time left kept within a frame, the sand the same share
  of the new full glass, the glass out at 00:00.0 on time); every offered
  shape on the classic sand (a 60-minute glass filled to its cap, a 10 s
  glass out on time); in both, the last grain leaves within a frame before
  00:00.0 or two after it, so sand that runs out early fails as late sand
  does (the control: a copy whose valve aims 3 s ahead); the shapes drawn in the sand chosen in the Sand tab
  (not the material's) and repainted when it changes; the Sand button of a
  full glass (Delta's and Trumpet's at 60 minutes); and saves of 1.14.0 (sand, colour and finish, no shape),
  1.13.0 and 1.10.0, and ones naming a held-back shape (held on its page)
  or an unknown one, as the classic glass, every other setting as it was.
  Each check has a control. About 7 minutes.
  `app-grain` holds that the sand has one grain, the classic, from 1.28.0:
  MIGRATE, a save with Fine and one with Finest open at the classic scale and
  pace, saved 0, with no choice of grain on the page; SESSION, a glass kept
  running in Finest goes on in the classic sand, its time within 0.3 s and its
  share of sand as it was, and one kept with a crack comes back whole (the
  control of both is a copy of the store that still takes 1 and 2); and SAME,
  run on that copy, since what reads the setting stays in `app.js`: the finest
  sand is four times the grains at twice the scale and pace, keeps the clock
  and runs out with it, and Sand adds time as fast (a pour not scaled to the
  grain, a pace never set and a clock that keeps too much sand above the neck
  must fail). `app-reset` covers a new glass: Reset taking about a second, the
  old sand
  leaving the picture (the upper bed first), the glass made new once, in
  between, the new sand rising to the full bed, no time passing and no sand
  moving through the neck meanwhile; another duration while the glass runs,
  Start tapped during the sweep, another duration during the pour, the page
  hidden in the middle, and the plain cross-fade with Reduce Motion.
  `app-retime` covers a neck held back by a hard shake, twice: with the glass
  held whole, where the backlog must be re-timed exactly once, and cracked by
  the shake as the app meets it, where spilled sand and backlog cancel in
  part and the run is re-timed only where that is needed.
  `app-bridge` covers the page's half of the contract with the store app's
  native shell ([the bridge](design/bridge.md)), against a stub: the one
  message handler the contract names, which keeps what it is sent, and a
  native mode object, both set before any script of the page runs
  (`--only native,session,sand,sequence,end,calls,told,reload,tips,throws,nohandler`).
  `native`: the object is read at the launch, whole and frozen; some forty
  damaged ones (a wrong type, a wrong form, a getter that throws) count as
  not there, and it is read with or without the handler. `session`: the
  snapshots of the launch, Start, Pause, Start again, the glass on its side
  and the Flip button's turn (held, then the new end), a change of state
  told in the turn it happens in, and nothing told while the glass runs on;
  and a new glass in a running one's place, held while it is made with its
  own whole run left (a plain glass, a sequence, another length chosen
  while the first is poured, and Reduce Motion's cross-fade).
  `sand`: sand poured in moves the end at every frame and is told at most
  once a second, the last word after the finger lifts; in a paused glass
  too, where only the clock's tick tells it. `sequence`: a pattern's eight
  phases with their kinds, rounds and ends, the turn after each rest
  counted; the ends told at the start are the ends told later; paused, no
  ends; and a rest that runs out watched. `end`: a glass that runs out
  (done, and the end's buzz with its time); an end signalled by the stub
  before the page finds it (no bowl, no rings, no buzz) and after (the bowl
  still to ring stays silent on return; and, found in view with the sound
  running and When time is up as it comes, the bowl that rings is stopped); a
  page
  that still runs at the end, hidden, told in the last 2 s before it;
  another end rings as ever.
  `calls`: `wentAway`, `cameBack` with the browser's own event left out (the
  clock's return, and the look, told once, where the phone's own changed
  meanwhile under Match phone),
  `interruptionEnded` and `quickAction`, and what each refuses. `told`: the
  look, the settings (as the store wrote them, at most one a second, none
  for a save that was not written, the last told as the page goes) and the
  haptics (a tap's pattern, at most one in 50 ms, none with Haptics off,
  never the page's own vibration, no switch over the controls on an
  iPhone's shape), every message of the contract's form. `reload`: the
  page's own reload, by a shape used within a second of another save: the
  settings held back are told in the tap's turn, before the page
  hides, and once (the messages are kept in `sessionStorage`, over the
  reload; the control tells them only after `pagehide`). `tips`: a new
  install in the shell (`rawStorage` `{}`: every other page of the suite
  holds the save the harness seeds, and is shown no tip), where the first
  launch's four tips show, the first left to go by itself and the others
  sent off by a key: the shell is asked for no buzz, the session is told
  once, at the launch, and by no tip, and the settings are told with
  `hintTips` false until the first tip shows and true from then on, the
  last told the text in the page's storage (the controls: a tip that ticks
  as it shows, a first tip that starts the glass, a page that does not keep
  that the tips were shown). `throws`: a
  handler that throws at every message breaks nothing. `nohandler`: without
  the handler nothing is posted, the page's own haptics are used, and the
  page adds nothing to `window` or to its handle beyond what the contract
  names. The clock is moved and the page hidden by the test, as in
  `app-sound`. Each check has a control: a copy of `app.js` or of
  `app/settings.js` with the one thing undone, under which it must fail (a
  case's controls run side by side; `--nocontrol` leaves them out). About
  3.5 minutes. Whether a shell and a phone do their part is not tested
  here: the contract lists what only a phone can show.
  `app-bundled` covers what the page says differently where it is the store
  app's (`bundled()`: the native mode object there and sound), with the
  object stubbed before the page's scripts, and that nothing changes
  without it (`--only version,note,words,worker,engine,settings`). `version`: with
  the stub the version line is the release and the app's build and nothing
  more ("Version 1.26.0 · build 42"), and a stand-in worker in control, which
  counts what it is asked, is never asked: not at the launch, not when Tune
  is opened, not when a worker takes over; the line is still the button
  that opens the sand engine's view, named for a screen reader by its words
  and "Sand engine": a tap opens that sheet in the About sheet's place, and its
  close button gives About back, the focus on the line and its words as they
  were;
  without the stub, and with an
  object whose build is a number, the line asks the worker as ever (an
  update ready, the same release, no offline copy yet). `note`: a page
  that could not start, a file answered 404: one script (`app.js`'s
  pre-flight speaks), `app.js` itself or the style sheet (the last lines
  of `index.html` do). With the stub it says "Hourglass could not start.
  Close it and open it again.", with a connection and without one; without
  the stub, and with the damaged object, that it is updating, in the
  words for a connection and for none. `words`: the rows of Tune that spoke of
  a browser or of a ringer switch, in both editions: no row for silent mode
  without an audio session (a copy that leaves it there must fail) and Play in
  silent mode with one, in the words of `index.html`'s own markup; Silent's
  note, which names the notification in the store app alone, is held by
  `app-sound` (END); the paragraph on the screen in "How it works" with its two
  endings, the bowl that rings only when you come back, or a notification that
  can tell you; and with the stub nothing the page holds, shown or hidden, text
  or a control's name, speaks of a browser or of a ringer: the sand
  engine's view among it, which is made when it first opens and so is
  opened first, and "How it works", whose words are the page's own. Nor
  does what the page can come to say and does not hold yet, read from the
  `app.js` it was served: the two sentences and the name the sand engine's
  view has for each state of Real sand, the reasons given with a state, and
  the first launch's tips, a finger's and a mouse's. `worker`: with the stub
  no service worker is registered, though the page is served over http;
  without it, and with a damaged object, `./sw.js` is, as ever. `engine`:
  the sand engine's view with engine files of another build, in the store
  app's words and in the web's, neither of which speaks of a page; the
  report's release and native build, and the note that says what it holds;
  "Try again" with no connection, which the bundle answers; and a shell
  that refuses that reload, after which the glass is shown again, a note
  says what to do and the button answers again. `settings`: nothing saved
  and settings the shell kept: they stand where the page's own would be
  before any script file has run, the first frame is in their look, and the app
  comes up with them; what a shell kept of 1.27.0 with Daytime opens light in a
  light browser, with Match phone chosen. A save of the page's own, sound,
  damaged or
  empty, is left as it is; a kept text that is not one object's JSON, or too
  long, puts nothing back, and neither does any damaged object of
  `lib/native-table.js` with sound settings in it, or no object; and where
  the storage cannot be read, written or reached the page starts with its
  defaults and nothing is thrown (the controls: a copy of `index.html` that
  puts them over the page's own save, one that takes a damaged object's
  settings, one that puts them back after the look is read, and others).
  Each check has
  a control: a copy of `app.js` or of `index.html` with the one thing
  undone (the line that asks the worker all the same, the version line left
  the plain line it was, the note that does
  not ask whether it is bundled, a test of the object that leaves its build
  out, the store app's words said in a browser too, the old words; a sand
  engine's view whose report names the browser, a "How it works" in which
  the browser asks for Real motion, a state's sentence and a tip that name
  a browser), under
  which it must fail (`--nocontrol` leaves them out). About three
  minutes.
  What a shell and a phone make of it is not tested here.
- `realsand-*`: the parts of the GPU sand engine (`realsand/`) that need no
  GPU, in Node, in seconds. `realsand-valve` checks the valve
  (`realsand/valve.mjs`), which keeps the count above the neck in the app's
  whole grains and meters the GPU's neck, against a model of that neck and of
  the app's clock (`tools/test/lib/realsand-plant.js`): six grain settings
  with pours, Flips, spins, a tilt swap in a pour with frames skipped, a sleep
  and its catch-up (also with a pour while its transfer is owed), a Reset;
  long glasses, also run again by a Flip after their end, the slowest and
  fastest rests, a throttle stronger or weaker than the valve assumes, calm,
  a phone held in the hand, shaking, a straggler, readbacks 15 frames late, a
  bed that first settles on the shut neck. No point may leave so that fewer
  are above than the clock's target in any substep, the count must be the
  clock's own while the neck keeps up and must never go back, the top bulb
  must never be empty while the clock runs, and the last point must leave
  within one substep of 00:00.0; readbacks that stop must be noticed within
  60 runs; the first version's bookkeeping, kept as its control, lets sand
  through early.
  `realsand-fill` checks the fills (exactly the points asked for on every
  grid and amount, all inside the glass; a target that is not a number is
  refused), every glass shape as Real sand builds it (the same after a half
  turn, the solver's widened neck stopping at the widest row, the fills
  from the app's own sand exact; a copy with the neck widened to the far
  end is its control), the grains' colour seeds against the grain shader's own hash, and
  the felt jolts' film against the lab's code from before they moved to
  `realsand/`.
  `realsand-felt` checks how the glass's motion reaches the sand
  (`GlassFelt`) at a phone's lambda: live answers a flick in the substep the
  hand moves and is over 25 ms after the hand stops, gives a sliding bed the
  film's impulse (a lone push 91 %, a shake 2.6 times what the film held
  half a second behind gave), passes jitter and every push off or into the
  floor exactly (a shake up and down is not turned into a lift), keeps what
  the cap holds back, gives the bed the same push however the phone is held
  (upright, leaning, on its side, upside down), and is not late through the
  real `motion.js` on the replay streams; its control is the film, 0.5 s
  behind under a shake.
  `realsand-rheology` (from build 14; only when named, about 22 minutes
  for `--all`, the ten scenarios) runs the engine through the lab's page on
  WebGPU in software: a half-run 1-minute glass poured through the
  throttled neck, then left alone, leaned 10, 20, 30, 45, 60 and 90
  degrees, tilted at 5 degrees a second to 45, turned over, and pushed
  sideways at 1 g for 0.1 s; per bulb the time to the first motion and to
  rest, the steepest ten cells of free surface against gravity, where an
  avalanche ran and stopped, the share of the lower half of the bed's depth
  that moved, how far the centre goes in the 3 s after rest, the speeds
  against a free fall's, the count above a shut neck and the dispatches a
  second. 22 checks; the control is the sand as it was (`SAND_BEFORE`), and
  the solver's model (`lib/realsand-model.js`) is held to the engine over
  one substep (0.001 cells and 2e-5; the last whole run measured 2.8e-5
  and 1.3e-7, before that bound was tightened to these). `realsand-model`
  (Node, a minute, once a week on GitHub) runs the same bed and measures on
  that model.
  `realsand-latency` (from build 13) measures the engine's share of the
  delay from the hand to the sand, in app time, on the adapter with a mock
  chip that has a clock (a frame's work told done at once, at the next
  refresh or a display frame later; light, busy and without room): a lean
  at 5 and 30° a second, a push of 0.1 g and a jolt of 0.5 g on a glass
  asleep, calm and full, from the first sample that carries the motion to
  the run that uses it and to the refresh that shows it; the pictures a
  second over the first half second; the first run after a wake (this
  frame's own time, not the frame's cap); what the modes cost a phone lying
  still and held still (the same milliseconds in each mode as the old
  modes); sim/real with and without room. Its controls are the power modes
  as they were (`lib/realsand-modes-old.mjs`: 300 ms for the push asleep,
  208 for the slow lean) and one frame in flight.
  `realsand-adapter` checks `RealSand` (`realsand/app-sand.mjs`), the
  adapter through which the app runs the GPU sand as its `sim`, on a mock
  engine whose neck is the valve test's model, inside a copy of the app's
  frame (also every glass shape: its fill and a 10 s and a 5-minute glass
  out on time, with a control whose neck passes too little): every `sim.` member the app and the audio use, with the CPU Sim's
  type; what RealSand reads from the classic sand (the contract's third
  group: its namespace, `P.Sim` and the CPU Sim beyond the Sim's members,
  each there and none private, with a copy of `app-sand.mjs` that reads
  `cpu._rec` and `P.Sim.FOO` as its control), and its refusal, naming what is
  missing, without the namespace, with one that lacks values, or with a CPU
  Sim without `layerState()`; the fills from the CPU Sim's lattice (exact counts, each grain's
  colour); each place where the sand sets the clock (a start after the end,
  the Flip's swap, a tilt swap, a glass that waits turned over by the phone
  and back three times (it still waits, the valve shut and no point across;
  the copy of the app with its rule as it was is the control), pours, a
  re-time after a starved neck, a
  sequence's next phase turned unseen, also while hidden, a session restored
  at boot, the catch-up after the page was hidden, also across the end, with
  a swap while its transfer is on the way, and with a transfer that never
  comes back, and the finish), every glass ending with its last point out at
  00:00.0 and never reading empty while a point is above; blows that thump
  without damage, mending, the brim, the scales of a phone and a tablet and
  the Fine and Finest grains, the start-up's failures, a phone held still in
  the hand (calm, and no motion for the clock), the heat guard (and its
  log), sleep, a device lost around a lock, and the canvas turned half a
  turn while its picture is from before a swap; and the stage 1b review's
  cases: a lost engine never ready nor taken over, a handover after the CPU
  caught up (by a transfer, the count never back up), a brief lock while the
  device opened, the picture drawn again while asleep, and one shader
  library a page with the shaders' build checked; and the bed's sounds, the
  mock solver saying what its sand does (`tools/test/lib/realsand-beds.js`
  sums a bed from groups of points as the shader does): a bed that falls
  and is stopped by the glass feeds one thump of the classic sand's energy
  for that landing, in the frame its readback comes, before the start,
  running, paused and (the lower bulb's) finished; one stopped at the far
  end a slam; one that the field slowed, or that stopped sideways, nothing;
  sand sliding within a bed the classic's slides at the calibrated share, in
  every frame also when calm draws every other, and a bed moving as one body
  none; a shaken bed's agitation, 0 again at rest; nothing at rest, hidden
  or asleep, and a glass that sleeps as soon with sound in its readbacks as
  without; each with its control (the same scene on an engine that hears
  nothing, or the motion that must not sound). And the rules that keep the
  sound to what a bed did: the plug of the stream under the neck of a glass
  just started (5 points slowing from 59 to 27 cells/s, as the real engine
  gave them) feeds nothing, where the same speeds of a bed land a thump;
  sand sliding within a bed is heard while the bed is packed, not while it
  is thrown loose or packs again, nor while it moves along the glass as a
  body (across the glass it is: the control); sand sliding back down the
  wall into a still bed (half its points moving, the bed's mean falling at
  1.4 times the speed of the faintest landing) lands nothing, where the same
  fall of the whole bed as one body lands a thump (the control); a landing is the same thump
  at 60, 120 and 180 runs a second; at a slow pace (a run every 2, 4 or 6
  frames, every phase) a toss lands one thump a fall within 1.5 dB of its
  energy and at most a run late, and so does a flick (thrown up by the field
  turned round, then falling), from the engine's fastest fall between
  readbacks (`bed.peak`, from build 8; the readbacks alone, the control,
  land none or one far too weak in some phases); the engine is asked for
  those fastest falls only while a fall is possible (never while running or
  held still in the hand; a flick from its first run until 0.5 s after its
  last sample); woken from sleep by a flick within a frame on a slow display
  (frames of 50 ms), the first run covers only the time since the jolt and
  holds no field longer than its own (the control, the time since clamped
  at 0 as before, covers the whole frame); after a second without readbacks the
  agitation that had faded stays faded; and the same motion of the same GPU
  bed is the same sound at the phone's, a tablet's, the Fine and the Finest
  lattice. A lost device and the bound in time (1.23.1), each with a
  control that runs a copy of the engine's modules with one thing undone: a
  device lost with reason `destroyed` while the glass runs, waits, is paused
  or has finished is told at once (asleep too, with no run made), the CPU
  Sim at the ledger's counts and the clock untouched (control: 1.23.0's
  rule, nothing told); the engine's own `destroy()` at its four sites is no
  loss (control: without the mark, the device let go after a failed start
  is taken for one); the app's answer (`opts.afterLoss`) sets the wait
  before the rebuild, or ends the tries; a device lost in the pipelines, the
  self-test or the settle, its work failing or never answered, is `lost`
  (control: `compile`, `selftest`, or a start that hangs); the settle
  commits nothing while hidden and then runs 24 times 8 substeps (control:
  all of it while hidden); on a chip whose frames are done within 250 ms the
  bound is never set and every frame has the substeps of the engine without
  it; on one that takes 100 ms a substep no buffer after the first two holds
  over 300 ms of work (control: 600 ms).
  The sand's light (`setLight`): a `RealSand` is soft until told;
  told Sunlit, the glass asleep is drawn once more with the classic sand's
  key (`KEY_LIGHT`), the look's constants with the sand's own in them as
  the Renderer gives them, and the Renderer's sunlit colour table, each
  seed's kind in its alpha byte (another sand has another key: the
  control); the grains have the drawn bore's half-width per row; the same
  light again draws nothing, and each step of a fade is drawn once with its
  own table and constants, a + (b - a) m; the key is turned back by the
  glass's angle against the room, and in the first frame after a swap it is
  upright again with the points and the relief starts afresh (a key turned
  back by the rotor's CSS angle, a frame old, would point down and to the
  right there: the control); Soft again leaves every other field of the
  look as it was, and `_look()`'s text is the base's with the one field
  added (a grain drawn a little larger is found out); with no Renderer to
  give the tables the sand draws on soft, no error.
  `realsand-shell` checks the service worker's shell for Real sand: every
  path in it exists (one missing would fail the whole install), every module
  `realsand/boot.mjs` loads and every shader of the engine is in it, and
  `app.js`, the lab, the engine and its shaders name the same build stamp.
  The sunlit sand's relief shader (`relief.wgsl`), which the grains load
  beside their own, is named by them, held by the shell and named in the
  engine's licences; its control is a shell without it, found out by the
  check on the shaders the engine names.
  `realsand-gpu` runs only when named (`node tools/test/run-all.js
  realsand-gpu`, about 47 minutes on a shared four-core machine, every core
  busy, when Tune offered seven shapes; SHAPES takes about 5 minutes for
  each shape Tune offers, and it offers nine now): the app with Real sand
  and layered sand on the real engine, on Chromium's WebGPU in software
  (SwiftShader), loaded with `?offscreen=1`. Software runs the sand at a few
  hundredths of real time, so once the engine has started the page's clock
  is made virtual (its time, frames and timers driven by the test, a frame
  at a time, each once the chip has done the last), and the sand runs at
  real time in it. Eleven cases, the first nine on 10 s glasses: the start and the handover;
  the bed's sounds before the start (nothing while asleep; flicked along the
  glass as `motion.js` reports a flick, a thump of the energy of the bed's
  fastest fall, fed within 6 frames of that fall and as loud as the classic
  Sim's for the same flick, stepped in Node beside it, within a factor of 2
  of the level `audio.js` plays, the agitation within a factor of 2;
  nothing with the readbacks unheard, its control; thrown, the bed is not
  heard as sliding: the slides fed are well under its motion within itself,
  which was fed in full before; shaken sideways, no thump
  and the agitation and slides within a factor of 2 of the classic's;
  leaned, sound only as far as the sand moved, and the glass seen to reach
  the 30 degrees, within 1 degree, as the classic Sim does (each move sets
  the motion object's `flat` false beside its heading and `seenOrient`
  true, so the glass eases over 100 ms as for a phone really held; from
  1.22.1 a flat phone leaves the glass standing, and the page's motion
  object, never started and with no reading, counts as flat, as
  `motion.js` starts it: with the heading alone the glass stood); at a
  slow pace, a run every
  3 frames of at least 20 substeps (24, the cap), in force from the flick's
  first frame, the same flick lands one or two thumps in the upper bulb, no
  slam, within 1.5 dB of the thump at a run a frame, from build 8; the same
  slow pace from the readbacks alone is logged, not checked);
  a glass to its end, its last grain crossing within one frame after
  00:00.0 by the chip's own record, with no catch-up and no residue, and,
  left alone from Start to the end, no thump or slam and next to no
  agitation, the few crowded points under the neck never heard as a bed
  (taken for one, the same readbacks' plug is heard as a bed: the
  control); Reset;
  a Flip at 4 s; a pour, then real motion turning the glass over while sand
  is poured (the phone held clear of flat, turned over: the test sets the
  motion object's `flat` false and its heading, and leaves `seenOrient`
  false, so the glass eases over 240 ms as this turn did before 1.22.1,
  where a phone really held eases over 100 ms, since `motion.js` sets
  `flat` false only in the reading that sets `seenOrient` true; with
  `grav.target` alone, the drive this case used, which turned the glass
  only until 1.22.1, the glass stood; with no swap the check on its time
  says how far the glass leaned and what the motion said; afterwards the
  hold is let go, the motion object's `flat` and heading plain fields
  again, `flat` true); 30 s hidden and
  caught up by one transfer; and the chip lost mid-run (the CPU sand at the
  same counts in the same frame, the clock untouched, then back; from 1.23.1
  the device is destroyed from outside the engine and tells the loss itself,
  with the reason `destroyed`, where the case told it by hand before, and
  the rebuild comes 30 s of the page's time on). LIT is
  the sunlit sand, measured on the engine's own canvas (the test tells the
  engine and the classic sand the light, for Tune has no row for it from
  1.28.0):
  under Sunlit the sand's side toward the screen's left is the brighter by
  at least 1.2 to 1 in relative luminance, upright and at rest, in both
  looks; and the control, on the very same grains:
  each frame's ratio of the two sides over that of the base's canvas (below)
  in the same frame and the same pixels, a picture of the same grains with
  no light of the engine's, so that the bed's own shape and layers cancel,
  is 1 under Soft (0.9 to 1.1) and at least 1.2 under Sunlit in both looks.
  Soft is the picture of before: the grain renderer of the commit
  before the sunlit sand (`19c84db`, release 1.20.0, its `grains.mjs` and `grains.wgsl`
  taken from git; `HOURGLASS_SOFT_BASE` names another, as for `render-unit`)
  draws the same points with the same look in the same commands on a canvas
  of its own, and the two canvases are equal byte for byte at rest, with
  the stream running, at every fourth frame of a full turn and after it,
  the streaks set aside there (from build 11 both draw every grain sharp:
  the streak's shape is new); under Sunlit nearly every pixel differs (the
  control). The streak (1.22.0, engine build 11): nine grains in free
  flight, drawn alone with the engine's look for a 60 Hz and a 30 Hz
  display, by this tree and by `bc25789`'s renderer with its rule of one
  display frame: this tree's streak is as long at 30 Hz as at 60 Hz, the
  third behind the grain under 0.6 of the alpha of the third at it, and in
  the light look its head as dark on the page as `bc25789`'s and its tail
  paler by at least 0.05; `bc25789`'s is half as long again at 30 Hz and
  even along its length (the controls). After that turn,
  with the engine's points turned end for end, a new glass is lit from the
  screen's left as before. Through a second full turn, under Sunlit, the key
  each frame is drawn with, as the screen then shows the canvas, is the
  room's (`KEY_LIGHT`) in every frame, the swap's too, and while the glass
  leans on its way over (17 to 57 degrees) the lit side is the screen's
  left; the key turned back by the rotor's CSS angle as it stood when the
  frame was drawn, which the soft bead goes by, is a frame behind the turn
  (the control). A bed that has turned over lies to one side of the glass,
  so there the new glass is measured, not the bed. LIT takes about four
  minutes with the engine's start (`--only boot,lit`). RELIEF (1.21.1,
  engine build 10) throws the sunlit sand's beds about: a full 60-minute
  glass of layered Rose Quartz, each frame drawn three times from the same
  points, by the engine, by 19c84db's grain renderer (the soft picture, no
  light of the engine's) and by 2aba504's sunlit one (release 1.21.0, whose
  beds' tops were their highest points). On each canvas the light's own
  share is the log of its luminance over the soft picture's, in 6 x 6 px
  blocks. The settled bed, in both looks, gives the bound: twice its largest
  step between neighbouring columns across the bed's top 50 pt (the columns
  at the bed's sides left out, where the contact shade at the glass is the
  light's own edge). Sloshed (the phone held clear of flat at 43 degrees
  for half a second and back, held as POUR's turn is, `seenOrient` left
  false: the glass is seen to lean between 33 and 44 degrees, 37.6 by its
  240 ms ease; with `grav.target` alone, the drive this case used, which
  leaned the glass only until 1.22.1, the glass stood, and the light's
  checks passed all the same) and shaken (1.5 g from side to side at 5 Hz),
  in both looks, the engine's light has no step over that bound and no
  straight vertical edge in that band over 6 blocks (36 px, 18 pt:
  neighbouring blocks differing by over 0.2 in the same direction, block
  under block); 2aba504's, on the very
  same grains in the very same frames, goes over the bound in every one of
  them, on one measure or both (the check is a step over it or an edge over
  6 blocks: the control, its bars and blocks). In three runs with a real
  slosh its steps were about 0.33 to 1.46 and its edges 6 to 18 blocks (18
  the whole band; one shake went over by its step alone, 0.33 with an edge
  of 6), against a bound of 0.219 to 0.243, where the engine's steps were
  0.07 to 0.14 and its edges up to 4 blocks. And the settled bed keeps
  LIT's margin, lit from the screen's left (1.2 : 1 and over, in both
  looks). RELIEF takes about 13
  minutes with the engine's start (`--only relief`); with `--shots` it saves each canvas of each frame
  it measures, and sand poured in and a flip under way besides
  (`HOURGLASS_RELIEF_SANDS=rosequartz,sahara` for more sands). TURNED: a bed
  of points laid in the upper bulb is drawn by a grain renderer of this tree
  and one of bc25789 (release 1.21.1, engine build 10; `HOURGLASS_TURN_BASE`
  names another), each with its relief pass, and the relief read back:
  upright the two agree to the bit; with the glass turned over (gravity up
  the grid, the bed against the cap) this tree finds the bed's free face,
  trusted and lit as the same face upright, while the base takes the bed's
  end against the cap, trusts it and shades it (the control); on its side
  no column is trusted, while the base trusts the bulb's roof (the control).
  A minute or so with the engine's start (`--only turned`). Then each shape Tune
  offers, the page loaded in
  it: a 60-minute glass filled to its cap with exactly the ledger's points
  on the chip, and a 10 s glass whose last grain crosses within one frame
  after 00:00.0. With `--shots <dir>` it saves pictures of the app with
  Real sand on, each shape mid-run among them. `--only <case>[,<case>...]`
  (BOOT, SOUND, RUN, RESET, FLIP, POUR, HIDDEN, LOSS, LIT, RELIEF, TURNED, SHAPES, as its log
  names them, any letter case) runs those cases alone, in that order: the
  engine is always started, a case sets up what it needs from the one
  before it, a name that is no case is an error that lists them, and the
  last line names the cases run, so the run is never read as the whole
  suite (`node tools/test/realsand-gpu.test.js --only reset`, about 20 seconds).
  `--shapes <id>[,<id>...]` runs SHAPES in those shapes instead of every
  shape Tune offers, one held back offered on the test's page
  (`--only shapes --shapes trumpet,florence`, about 5 minutes a shape);
  the last line names them.
- `e2e-*`: the integration scenarios on the real modules: calm (E1, E11),
  motion (E2, E3, E14, E15), timer (E4, E5), gestures (E6–E8), session (E9, E10),
  permission (E12) and performance (E13). E15 is the phone's motion never
  starting a glass, through the real `motion.js`: after Reset the phone is
  pitched back from upright through flat to 35° past it and brought forward
  again, three times; the glass waits each time (with its sand below
  showing the time it will run, from 1.22.1), and a glass that has run
  out waits the same way until a tap (the control: the tree before the
  rule, as for `app-motion`). E16 (1.22.1) is a phone lying flat, or
  nearly, leaving the glass alone, through the real `motion.js`: pitched
  back 13° past flat (its heading at the top edge) the glass is not turned,
  nor at 25° past flat come from flat and rocked between 21° and 29°; at
  35° it is turned, and back at 25° and rocked it stays turned; upright it
  is turned back; a running glass is not turned at 13° and is turned at
  35°, running on with its clock swapped. The control is 1.22.0's tree
  (`git archive a62b75d`, `--root`, `--only e16`), where 13° past flat turns
  the glass over. Four more pages (from 1.22.1's fix round): turned over at
  60° past flat, laid on the table and Reset, the new glass stands upright
  (no turn within 3 s, its sand above, its whole time), and started there
  with a minute picked while it runs it runs on, upright; a running glass
  held at 50° and rolled about its long side onto its face runs 6 s in 6 s
  face down, standing; lying flat and tipped 13° to either side, a running
  glass stands and runs, and held on its side (gamma 90°) it lies on its
  side as before, its clock still; held the other way up and laid on the
  table, a running glass stays turned and runs on. Controls: fe2447a fails
  the Reset, the minute and face down (it runs 0 s there); 1.22.0's tree
  the 13° tip to a side; a copy whose flat phone always stands the glass
  upright the one laid turned; a pitch-only flat rule the one on its side.
  And the sound's stage (Surround for headphones; from 1.23.0) is told the
  same:
  `audio.update`'s `flat` is `motion.js`'s, held at 50°, laid on the table
  and lifted to 40° from flat (false, true, false); the control, a copy of
  `app.js` that does not tell it, fails.
- `replay-*`: the glass under a real hand, built from the replay harness in
  `tools/test/lib` (`replay-iphone.js`, `replay-probe.js`, `replay-streams.js`,
  `replay-offline.js`). `replay-phone` runs models of an iPhone's sensor
  streams (walking, running, set-downs, palm taps, a drop, shakes on four
  axes) through the real `motion.js` and `Sim` on a virtual clock, in Node,
  the glass leaning where `app.js`'s own `gravTarget` says (read from
  `app.js` and run as it is, so the replay cannot drift from the app).
  `replay-finger` drives the app on an emulated iPhone with real touch
  events: drops, slams, throws, knocks with a finger's scatter, flicks, and
  the handling that must never mark the glass. Both state what must crack and
  what must never. The breach that must spill is asked for four minutes into a
  five-minute glass, with the sand over every stretch of wall a landing can
  break, and once more with the flaw put in the highest of them (controls: a
  leak that stops too soon, and the same glass after two minutes, whose breach
  lies above the sand and rightly spills nothing).

Each prints one line per check and exits non-zero on a failure. The browser
tests serve the app themselves: `app-*` and `e2e-*` take `--port <n>` (default
8804) and `--root <dir>` to test another checkout, the `render-*`, `audio-*`
and `motion-permission` tests take the port as their first argument, and all
of them read `PORT`. `run-all.js` gives each suite its own port from 8811
up, or with `--port <n>` that one port to every suite in turn; with
`--log <file>` it also writes the run down
([Test runs](test-runs.md)). `lab-sand`
and `realsand-gpu`, the two that need WebGPU in software and take a long
while, run only when their name is given (`run-all.js lab-`,
`run-all.js realsand-gpu`). `light-sand3d-fps` is the suite of the light lab's
sand frame-rate page (`lab/light/sand3d-fps.html`), in Chromium with WebGPU in
software, about three minutes; like `light-page-smoke` it runs only when the
filter names "light" (`run-all.js light-sand3d-fps`). It models the phone's
queue from the test's side: before the page's script, `GPUQueue.prototype.submit`
and `onSubmittedWorkDone` are wrapped so that each frame of the page completes a
set time after the one before it (the owner's iPhone at full size: 195 ms a
frame with the flat sand, 235 ms with the 3D sand), and the model counts the
frames in flight itself. With that it holds the page's rule for what may be in
flight (two frames only under 450 ms a frame, one up to 1000 ms, too slow over
it; a first frame alone), a tripped flat sand skipping the 3D, the losses of
the graphics before the tap, at boot and with a result on screen, a perfect 60
with `?bursts=0`, broken values in storage, a pagehide before a finished run,
and the pair arithmetic on made-up numbers. `--root <dir>` serves another
checkout (the page as it was: each check's control). The model's runs keep the
sand at rest (`?still=1`): SwiftShader's own frames are slower than the phone's,
and with moving sand Real sand's readbacks would hold the live glass back to
SwiftShader's pace. Shared helpers live in `tools/test/lib`: the app's clock,
the hand and phone motion profiles with a device-event synthesiser for both
accelerometer sign conventions, and a zero-dependency static server
(`node tools/test/lib/static-server.js <port> [root]`).

Without a GPU, Chromium shades the WebGL glass in software and every frame of
a turn takes most of a second, so the app and integration tests use the
app's own 2-D glass unless given `--webgl`. For the same reason the frame-time
budgets are best judged on a device: there the canvases are handed to the
GPU to composite, while here the main thread copies them in software and
another thread composites them. `e2e-perf` with `--trace` notes how each
stretch was spent, telling the app's own work from that.

The earlier versions some suites compare with (the baselines), and what each
pins, are listed under *Standing decisions* in
[Architecture](architecture.md#standing-decisions). They are read from git
as they were (`git show f446085:physics.js`, `f446085:audio.js`), at the
paths those commits had.

### Where the tests find the app's files

`tools/test/lib/paths.js` is the one place a test learns a path from. The
page's scripts come from `index.html` itself: `classicScripts()` lists the
classic scripts in document order, `script('motion.js')` finds the one of
that name wherever it lives (`motion/motion.js`), `physicsParts()` the
scripts that make `HourglassPhysics` (the seven pieces), `physicsSource()`
their texts joined into one program, the same as the page's script tags run
one after another, and `piece(f)` the text of one file. `lib/load-physics.js`
loads that program for the Node suites (`L.P`, `L.loadIsolated(src)`,
`L.baseline()`). There is no `L.PHYSICS`: a suite written for one
`physics.js` fails at once, saying what to use. So a file that moves or is
cut into pieces needs its `<script>` tag and its `SHELL` line, and no suite
changes.

### A branch that still edits physics.js

`tools/split-physics.js` cut `physics.js` into the pieces, and is kept for a
branch made before the cut. It needs the acorn parser, which is not a
dependency of the app or of the tests; put it in a folder of its own:

```bash
npm install --prefix /tmp/acorn acorn@8.18.0
ACORN=/tmp/acorn/node_modules/acorn node tools/split-physics.js <physics.js> <outRoot>
```

It cuts the file at its own banners, takes every import and export from a
scope walk of the code (nobody writes those lines), refuses a cut in which a
piece would read a name from a piece loaded after it, and checks what it
wrote: each section in its piece byte for byte, the same public names, and a
Sim stepped 400 times to the same lattice. The recipe for such a branch:

1. Merge the last `physics.js` before the cut into the branch's
   (`git merge-file`, with the common ancestor as the base), or merge `main`
   into the branch before the cut.
2. Run `tools/split-physics.js` on the result into the branch's tree (the
   root): it writes the seven pieces with the branch's new imports and
   exports; remove `physics.js`.
3. Find the branch's tests that name `physics.js` or read `L.PHYSICS`, and
   port them in the same commit: `L.physicsSource()` where a test serves or
   reads the whole text, `paths.piece('sand/sim.js')` for one piece.
4. Run `node tools/test/run-all.js check-` (`check-pieces` above all) and
   the branch's own suites on the pieces (`render-shape` and
   `render-regression` at least) before calling it done.

## Lab: sand test page

`lab/sand/` is a separate test page, **not the app**: nothing in the app
loads it, and it changes nothing in the app. It tries a different sand
engine, position-based MPM (EA's PB-MPM, by way of the Smoosh solver) on
WebGPU, in the app's classic glass, so the sand can be judged by eye and by
hand on an iPhone before anything in the app changes. The engine itself
(the solver, its shaders, the glass on the solver's grid, the palette, the
GPU's pace, the fills, the grains' drawing, auto Hz and the glass's jolts as
the sand feels them) lives in `realsand/`, which the lab imports, and which
the app loads with Real sand on. The engine also has the metered neck
that is to keep the app's time exact with this sand (`realsand/valve.mjs`
keeps the count; the solver's throttle just above the counting line and its
membrane, which lets a grain cross only downward and only with a ticket,
hold the sand above to the clock's target in every substep; a flip pass
turns the grains end for end when the glass is swapped); it is off unless a
run is given the valve's words, so the lab's sand behaves as before. Open
`https://elkhanany.github.io/hourglass/lab/sand/` in Safari (iOS 26 or
later, which has WebGPU). The phone's motion (**Real motion**), a finger on
the glass, **Flip** and **Reset** move the sand; the buttons choose the
material (coarse and fine sand, water, syrup), the speed (the app's slow
motion, or true gravity for a glass 11 cm tall), the amount and the grid.
It opens on the coarse grid with the 1-minute amount: on an iPhone
(iOS 26.5) the 1-minute amounts held real time at app speed, coarse the only
one that also held real speed, while the medium grid with a quarter glass
ran 8 frames a second at 0.39 of real time, 350 to 730 ms behind. The
sand's realism is judged on the coarse grid only (the scoreboard, the lab
test). On the first visit it times that for a couple of seconds and moves
to a quarter glass, on the same grid, only if the phone has room for it at
the pour's peak rate (scaled from that timing by the phone's own measured
ratio), and says what it did; an amount or grid chosen by hand is kept for
the next visit instead (Copy results says which). At most two frames of
work go to the GPU at a time, and a frame's substeps (the GPU budget) are
cut when frames had to be skipped because the GPU was still busy and raised
while it keeps up, never below what the base rate needs to keep real time
unless the GPU cannot give even that (`realsand/pace.mjs`). Predicted, not
yet measured on a phone: what is on screen follows the phone within about
two frames. Most of the gain over 5cc11b3 is the smaller default: at the
old pace the medium quarter glass trailed the phone by 350 to 730 ms, while
the coarse 1-minute bed took 31 ms from submit to done. When the GPU cannot
keep up the sand runs slower than real time instead, and the HUD says
BEHIND (GPU budget). (More, "N in flight" and "GPU budget", go back toward
the old pace, to compare: up to 3 frames in flight, no budget; a budget
set from the measured time instead, as in 9b0a9f1, would fall to one
substep a frame on a phone whose light frames report about a display frame
whatever their work, as one iPhone's did, and nearly stop the sand:
`tools/test/lab-pace.test.js` keeps that rule as its control. The same
suite holds the bound in time of 1.23.1, `pace.slow`: in its models of a
chip that takes 40 ms a substep, at 30 and 60 Hz, no buffer after the first
two holds over 0.3 s of work, where without the bound buffers of 0.8 to
1.6 s go on for seconds; and at 0.4 to 0.6 ms a substep the bound is never
set and every frame has the very substeps it has without it.)
**Benchmark** and **Flow test** measure the phone, and **Copy results**
puts a plain-text report on the clipboard to send back: it opens with the
pace and the last two seconds (frames drawn, display rate, lag in display
frames, the GPU's time a substep), and after a Benchmark with the answers:
whether the default holds real time at each speed, and what each costly
option (spread, blur, 8 iterations, yield in the loop) costs against it.
While the sand
moves fast the page runs more substeps a second (auto Hz, shown in the HUD),
so a falling stream or a thrown bed is not held to the solver's one cell a
substep, but only as far as the GPU's budget allows (HELD in the HUD); at
real speed true g wants more substeps than a phone gives, so there the
fastest grains are held to a cell a substep and fall slower than real, and
the HUD says so; at app speed the glass's motion (the finger's, the phone's)
reaches the slowed sand live: the part of a push along the sand's floor
beyond its friction is made as fast as a slowed film of it would make it, at
once, so a jerk moves the bed toward the trailing wall at once (about a third
as far as the slowed film), and a push off or into the floor is felt as it is
(More, "jolts", plays it as slow motion, as the slowed film the lab used
before, or plain). A grain in flight is drawn as the streak it
makes in one display frame, as the eye sees a falling grain, so the stream
through the neck reads as a thread (More, "blur", shortens it or turns it
off); a grain with sand crowded around it is drawn sharp, because the eye
follows a bed that is jerked, shaken or turned as a whole (drawn as
streaks, such a bed looked like brushed hair or straw). Each
grain remembers how tightly it is packed (shaking packs it), and grains
that crowd inside a cell step apart (the spread pass; More, "spread", turns
it off, two fewer dispatches a substep, 14 instead of 16), so a bed at rest no longer
swells and a fast turn or a jerk no longer tears it. From build 14 sand
yields inside the solver's iterations, on a cone of its own width, the
solver's rotations are exact and the wall stops no more than its friction
times what it bore (`docs/engines.md`, "How the sand stands and flows"):
a leaned bed lets go at its surface at once and lies still. More, "sand",
sets the sand as it was (`SAND_BEFORE` in `realsand/solver.mjs`: yielding
at a substep's end, the old cone) beside the sand of now; it replaces More,
"yield" (to build 13 the yield inside the iterations was a choice, off as
the lab came, because the Flip's cone spread to about 20 degrees with it:
that is still so, below). More, "gravity", runs the sand's world at ×2.25
with the substep rate and its cap raised by half (720 Hz), to judge a
brisker sand and its heat on a phone. Copy results says how exact the
chip's `sin` and `cos` are (sin² + cos² at its worst). Still open: sand
thrown down, or under a fat stream, spreads nearly flat (after the Flip the
fallen beds lie under 22 degrees, a released column at 24), a heap lets go
at about 38 degrees and lies at 27 to 29, and a deep bed gives under its
own weight. `lab-sand`'s cases 2, 3 and 5 hold the old heaps and fail by
it (6 of the 21 checks of cases 2, 3, 5, 6, 10 and 18 run together); case
16 pours the sand as it was, since its control needs the sparse stream. To test: turn on
Portrait Orientation Lock in Control Center (otherwise turning the phone
turns the page, and the page says so), and turn Low Power Mode off (it
halves the display rate). It loads nothing from anywhere else and registers
no service worker of its own; the app's service worker (`sw.js`, whose
scope covers `lab/`) leaves everything under `lab/` to the network and never
caches it, and answers the lab page's requests for the engine (`realsand/`,
which the app caches for Real sand) from the network too, without storing
them, so an update shows on the next load (`app-regression` checks this).
Should an engine of another build reach the lab all the same (a build stamp
other than the page's), the lab says so in its status line, with both
stamps, and asks for a reload with a connection; it leaves the app's caches
alone, since the app's installed copy is a snapshot that only an install
writes (`app-regression` and `app-upgrade` check this too). Its
solver keeps Smoosh's MIT and EA's BSD-3-Clause notices
(`realsand/LICENSES.md`).
The engine, `realsand/`, is its own folder so that the lab and the app
(with Real sand on) load the same files: the solver and its shaders, the glass on the
solver's grid, the fills, the grains' drawing, auto Hz, the felt jolts, the
GPU's pace, and the valve (`valve.mjs`), which keeps the count above the
neck in the app's whole grains and meters the GPU's neck once a frame.
`realsand/build.mjs` holds a build stamp, raised whenever the engine's code
changes (a module or a shader; not for a change in comments alone); Copy
results says which stamp the lab found and which it was written for.
**Timer** (under More) runs the sand as the app will: it fills the
app's amount for a glass (10 s, 1, 10 or 60 minutes, or the 60-minute amount
timed to 4 or 30 minutes; the app's square-root rule on its phone glass, so
1,155 grains for 10 s and 21,917 for an hour, 1.69 points a grain on the
coarse grid) in coarse sand at app speed, lets it settle 0.5 s on the shut
neck, then runs the app's clock, tail and breathing included, through the
valve. The HUD shows the count against the clock's target, the GPU's
shortfall in points, the queue resting on the line, the throttle's speed
(vcap), refused crossings a second and the stream's first fall from the
neck to the floor; at the end, when the last grain left against 00:00.0,
and any grains left above (the residue, which the app will move by a
transfer). Flip turns the glass with the neck shut and the clock stopped,
and swaps the bulbs when the turn ends. Before its clock starts the Timer
times the GPU on its bed by a burst: with nothing else in flight, 24 and 96
substeps ten times each, the cost a substep being the difference of the
medians over 72, which takes out a submit's fixed latency (**GPU cost** does
the same on the bed in the glass). More, **mode**: full (every frame, auto
Hz: the lab as it was, its default), calm (30 frames a second at the same
480 substeps a second, auto Hz off) or auto, the app's rules: full while the
glass is turned, touched or felt to move, at a run's start, in its tail and
for 2 s after; calm otherwise; asleep, with no GPU work at all, once nothing
runs and the sand is still, until it is touched, felt to move or leaned more
than a degree from where it fell asleep (the phone's motion is read every
frame, asleep too); and a heat guard that drops to calm a glass that has run
under 0.6 of real time for 20 s in a row. A Timer starts in auto unless
a mode was chosen by hand. **Rotor probe** (`?rotor=1`; `&bed=10s` or another
Timer glass for a smaller bed) is the app's stack
of canvases: the grains' canvas between two WebGL canvases in a div that CSS
turns, with the 60-minute bed spinning freely at up to 16 rad/s on a shut
neck and the bulbs swapped at every half turn; a frame whose run is skipped
while the canvas still shows the bed from before a swap turns that canvas
half a turn itself (an option skips every third run), and a mark at the far
end of the bulb that holds the sand shows a frame with the sand in the
wrong bulb. Copy results adds the Timer's record and ends, the bursts, the
time spent in each mode, the Rotor probe's counts and a lifecycle log
(visibility changes, a lost device with its reason and the time since the
page was shown, the start-up times).
`node tools/test/lab-sand.test.js [--port <n>] [--only 2,6,9] [--shots <dir>]`
runs it headless in Chromium with WebGPU in software (SwiftShader), on its
coarse grid with little sand and the clock driven by the test; it takes
about an hour and a half, and its speeds say nothing about a phone. Cases 10
to 18 measure the realism found wanting in November 2026 (a bed at rest, a
slow and a fast turn, a jerk, shaking, a press at real speed, the drawn
stream, syrup, creep), with the measures in `tools/test/lib/sand-measures.js`;
case 19 the live loop's pace (at most two frames of work in flight, the lag
within two display frames, or on this software GPU, where a single substep
takes longer than a display frame, two such frames and one display frame;
the old pace is its control); case 20 the Timer (a 10 s glass with a Flip,
and the 1-minute amount timed to 12 s: no grain crosses below the clock's
target, the last one leaves in the substep that holds 00:00.0 or after it,
within a frame, no residue, for the 10 s glass under 0.5 % of the runs
short in the bulk (from 2 s after the start, its first 2 s logged apart),
and the burst puts the
sand back exactly); case 21 the modes on a resting bed (calm and full
alternated ten times move it less than half a cell, and in auto a still bed
sleeps until touched, leaned 5 degrees or turned); case 22 the Rotor probe (the sand always in
the bulb the ledger says, and the canvas turned exactly in the frames whose
run was skipped since a swap); case 23 the glass shaken through its own path,
as the phone's motion comes, live against the slowed film (along the floor
the sand is still 0.15 s after the hand stops, where the film still
sloshes; up and down the bed heaps and is not thrown up in a column). `node tools/test/lab-timer.test.js` checks
the Timer's arithmetic in Node in a second: the amounts, the clock, the
modes (a jolt of 0.3 g wakes a sleeping glass in its own frame) and the
heat guard. Cases 12, 13 and 18 hold the sand to no worse
than 5cc11b3 and say real sand's target beside it: passing them is not
realism. `node tools/test/lab-pace.test.js` checks the pace in Node in a
second, against models of a phone's GPU. The tests step the sand with auto
Hz free to reach 1440 (2880 at real speed); `__lab.settings({ hzMax: 960 })`
steps it as a phone's GPU budget may hold it, which changes how a jerk
settles. The lab test's failing checks
are the sand's open problems, so `run-all.js` runs `lab-sand` only when
asked (`node tools/test/run-all.js lab-`); `lab-timer` and `lab-pace`, in
Node, run with every other suite.
