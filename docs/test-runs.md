# Test runs

The record of the full test runs: which commit of `main` was last tested
whole, and with what result. A pull request runs only part of the suites
(the check group and the quick Node suites, on GitHub, and by hand the
suites the change touches); every suite runs once a week on `main`
([Tests](testing.md); step 5 of "Releasing" in
[the architecture](architecture.md#releasing)). This file is where that
weekly run is written down, so that a release, and a store build above all,
can name the run it rests on.

## What a full run is

`node tools/test/run-all.js` with no filter runs every suite but six, one
after another. The six run only when named, each alone, because they draw
with WebGPU in software and most take long: `realsand-gpu`,
`realsand-rheology`, `lab-sand`, `light-gpu`, `light-page-smoke` and
`light-sand3d-fps`. A full run is the plain run and those six. At release 1.30.0 that is 88 suites and 6, of 94.

A suite that fails in the plain run is run again alone, and the entry says
how that went: timing checks are judged on a quiet machine, and a failure
under load counts only once the suite has failed alone too. Headless
Chromium now and then never finishes a sound render ([Tests](testing.md),
under `audio-spatial`); a suite stopped by that is run again in the same
way.

GitHub's weekly workflow (`.github/workflows/weekly.yml`) runs eight of the
slower Node suites on `main` and writes them to its run's summary in the
form below. It is a part, not a full run: no browser suite is in it.

## Making an entry

In a clean checkout of the commit, on a machine that does nothing else:

```bash
node tools/test/run-all.js --port 8900 --log run.md   # the plain run
node tools/test/run-all.js app-sound --log run.md     # each suite that failed, again, alone
node tools/test/run-all.js realsand-gpu --log run.md  # the six that run only when named
node tools/test/run-all.js lab-sand --log run.md
node tools/test/run-all.js light-gpu --log run.md
node tools/test/run-all.js light-page-smoke --log run.md
node tools/test/run-all.js light-sand3d-fps --log run.md
node tools/test/run-all.js realsand-rheology --log run.md
```

With `--log <file>` the runner writes each run after what the file holds, as
a section of Markdown: the command; the commit, and whether the working tree
was that commit's (the log itself aside); when it started; Node and the
machine's kind; which suites were in the run, and which of the six were
not; a table with each suite's result, its seconds and the last line it
printed, written as the suite ends; and at the end the count, the suites
that failed and up to five of each one's failed checks. A section with no
count at its end is a run that was stopped.

An entry is those sections, copied as they are, under a heading with the
date, the commit and its release, and three parts written by hand:

```markdown
### <date>: main at <commit> (<release>)

<the sections of run.md>

**Failures.** <for each failed suite: the check that failed, whether the
suite passed when run again alone, and what was done if it did not>

**Only when named.** <each of the six: its result, or that it was not run
and why>

**Verdict.** <one line: tested whole, or what stands against it>
```

`lab-sand` records the lab's open problems as failing checks: its line says
how many failed and whether they are the ones of the run before. An entry
changes no shipped file: it is not a release.

## The runs

Newest first.

### 2026-12-27: main at bca7328 (1.30.0)

- Commit: `bca7328fe03367eb294afe9cc15962e423e04554`, the working tree clean
- Started: 2026-12-27T08:00Z; ended 2026-12-28
- Node v22.23.5 on linux x64, four cores
- Made with one call of the runner for each suite, not one call for all: the
  browser suites in two lanes at a time, and those that measure time or need
  the whole machine alone. The rows below are the runner's own, joined into
  one table for each group. `app-look`, `realsand-gpu` and `lab-sand` were
  run by their own command, the last two in parts.

#### The check group and the Node suites

| Suite | Result | Seconds | Last line |
| --- | --- | ---: | --- |
| check-harness | ok | 3 | `check-harness: 25/25 passed` |
| check-ios | ok | 6 | `check-ios: 67/67 passed` |
| check-licences | ok | 0 | `check-licences: 19/19 passed` |
| check-pieces | ok | 8 | `check-pieces: 9/9 passed` |
| check-registry | ok | 0 | `check-registry: 20/20 passed` |
| check-release | ok | 0 | `check-release: 4/4 passed` |
| check-shell | ok | 1 | `check-shell: 48/48 passed` |
| realsand-shell | ok | 0 | `realsand-shell: 18/18 passed` |
| realsand-adapter | ok | 15 | `realsand-adapter: all 131 checks passed (15.3 s)` |
| realsand-valve | ok | 6 | `realsand-valve: all 85 checks passed (5.6 s)` |
| realsand-fill | ok | 8 | `realsand-fill: all 8 checks passed (7.6 s)` |
| realsand-felt | ok | 0 | `realsand-felt: all 15 checks passed (0.1 s)` |
| realsand-latency | ok | 12 | `realsand-latency: all 16 checks passed (12.4 s)` |
| realsand-model | ok | 64 | `realsand-model: all 11 checks passed (64.4 s)` |
| lab-pace | ok | 0 | `lab-pace: all 60 checks passed (0 s)` |
| lab-timer | ok | 0 | `lab-timer: all 19 checks passed (0.0 s)` |
| motion-sensors | ok | 2 | `145/145 passed` |
| motion-latency | ok | 9 | `motion-latency: all 25 cases passed (9 s)` |
| render-unit | ok | 11 | `render-unit: all 27 cases passed` |
| settings-unit | ok | 2 | `settings-unit: 70/70 passed` |
| look-unit | ok | 2 | `look-unit: all 15 cases passed` |
| light-unit | ok | 1 | `light-unit: all 122 checks passed` |
| light-page | ok | 0 | `light-page: 101/101 passed` |
| replay-phone | ok | 31 | `replay-phone: all 21 cases passed (31 s)` |

24 of 24 suites passed.

Of the `sim-*` suites, GitHub ran all but `sim-perf` at this commit, and
they passed (the workflows Checks, 2026-12-27, and Weekly, 2026-12-28).
`sim-perf` was not run.

#### The browser suites, two lanes

| Suite | Result | Seconds | Last line |
| --- | --- | ---: | --- |
| app-patterns | ok | 2625 | `app-patterns: 360/360 passed in 2624.4 s` |
| app-sequence | ok | 372 | `app-sequence: 150/150 passed in 371.9 s` |
| app-breath | ok | 376 | `app-breath: 98/98 passed in 375.0 s` |
| app-time | ok | 372 | `app-time: 52/52 passed in 370.9 s` |
| app-session | ok | 35 | `app-session: 18/18 passed in 34.7 s` |
| app-regression | ok | 37 | `app-regression: 33/33 passed in 36.3 s` |
| app-reset | ok | 59 | `app-reset: 21/21 passed in 58.0 s` |
| app-layers | ok | 38 | `app-layers: 32/32 passed in 36.8 s` |
| app-gestures | ok | 107 | `app-gestures: 116/116 passed in 106.6 s` |
| app-grain | ok | 151 | `app-grain: 18/18 passed in 150.7 s` |
| app-haptics | ok | 34 | `app-haptics: 25/25 passed in 33.1 s` |
| app-shape | ok | 740 | `app-shape: 37/37 passed in 739.5 s` |
| app-retime | ok | 130 | `app-retime: 18/18 passed in 129.9 s` |
| app-permission | ok | 26 | `app-permission: 36/36 passed in 25.4 s` |
| app-motion | ok | 525 | `app-motion: 135/135 passed in 524.7 s` |
| app-ambience | ok | 23 | `app-ambience: 29/29 passed in 22.1 s` |
| e2e-calm | ok | 63 | `e2e-calm (E1, E11): 41/41 passed in 62.1 s` |
| e2e-gestures | ok | 90 | `e2e-gestures (E6, E7, E8): 105/105 passed in 89.1 s` |
| e2e-timer | ok | 218 | `e2e-timer (E4, E5): 29/29 passed in 217.7 s` |
| e2e-motion | ok | 300 | `e2e-motion (E2, E3, E14, E15, E16): 78/78 passed in 299.4 s` |
| e2e-permission | ok | 26 | `e2e-permission (E12, real motion.js): 36/36 passed in 25.7 s` |
| e2e-session | ok | 8 | `e2e-session (E9, E10): 11/11 passed in 7.9 s` |
| render-app | ok | 28 | `render-app: all 6 cases passed` |
| render-regression | ok | 18 | `render-regression: all 5 cases passed` |
| render-shape | ok | 118 | `render-shape: all 39 cases passed` |
| render-frames | ok | 31 | `render-frames: all 5 cases passed` |
| app-realsand | ok | 1768 | `app-realsand: 331/331 passed in 1767.0 s` |
| app-sound | ok | 1366 | `app-sound: 188/188 passed in 1365.7 s` |
| app-tune | FAIL | 1427 | `app-tune: 221/222 passed in 1425.9 s` |
| app-mode | ok | 846 | `app-mode: 96/96 passed in 845.2 s` |
| audio-spatial | ok | 2316 | `190/190 passed` |
| audio-levels | ok | 201 | `74 checks, 0 failed` |
| audio-rest | ok | 178 | `audio-rest: 47/47 passed` |
| motion-permission | ok | 2 | `8/8 passed` |
| replay-finger | ok | 301 | `replay-finger: 39/39 passed in 300.4 s` |
| app-bridge | ok | 204 | `app-bridge: 109/109 passed in 203.3 s` |
| app-bundled | ok | 192 | `app-bundled: 69/69 passed in 191.8 s` |
| app-firstrun | ok | 339 | `app-firstrun: 99/99 passed in 338.0 s` |
| app-targets | ok | 192 | `app-targets: 31/31 passed in 191.2 s` |

38 of 39 suites passed.

#### Alone

| Suite | Result | Seconds | Last line |
| --- | --- | ---: | --- |
| app-look | FAIL | 2024 | `app-look: 168/169 passed in 2023.1 s` |
| app-tune-trace | ok | 43 | `app-tune-trace: 163/163 passed in 42.3 s` |
| app-boot-trace | ok | 7 | `app-boot-trace: 16/16 passed in 6.0 s` |
| app-upgrade | ok | 268 | `app-upgrade: 48/48 passed in 267.0 s` |
| audio-api | ok | 265 | `46/46 passed` |
| e2e-perf | FAIL | 54 | `e2e-perf (E13): 16/19 passed in 53.3 s` |

4 of 6 suites passed.

#### Only when named, each alone

| Suite | Result | Seconds | Last line |
| --- | --- | ---: | --- |
| light-page-smoke | ok | 788 | `light-page-smoke: 72/72 passed in 788 s` |
| light-gpu | ok | 900 | `light-gpu: all 57 checks passed` |
| light-sand3d-fps | ok | 264 | `light-sand3d-fps: 47/47 passed` |
| realsand-rheology | ok | 687 | `all 22 checks passed (rest, lean10, lean30, tilt; 687 s)` |
| realsand-gpu | ok | 4077 | `90/90 passed` in its 12 parts, each `--only <part>` |
| lab-sand | FAIL | 6398 | `12 of 108 checks FAILED` in its 4 parts, `--only 1,2,3,4,5,6`, `7,8,9,10,11,12`, `13,14,15,16,17,18,19` and `20,21,22,23` |

5 of 6 suites passed.

**Failures.** Four suites.

- `app-tune`, 1 of 222: a control of the LIGHT group could not be made,
  because the line of `app.js` it breaks was rewritten in fd75ef9 (1.29.0).
  A fault of the test, and the same alone. The pull request that adds this
  entry mends it: LIGHT alone then passes 6 of 6.
- `app-look`, 1 of 169: SAVES compared the engine's build stamp in the save
  that release 1.26.1 leaves with the stamp of now, and each release writes
  its own. A fault of the test, mended in the same pull request: SAVES alone
  then passes 7 of 7, a control of the stamp among them. (In the lanes this
  suite was stopped at a limit of 1,200 s, too short for it: the row is its
  run alone.)
- `e2e-perf`, 3 of 19, all of them speeds: a long task after the hard shake,
  the governor's step 0.13 s late, and what the shake adds to a frame. Run
  again alone, only the last fails every time; the others come and go, here
  and at 1.26.0 to 1.29.0 alike, with the software drawing of headless
  Chromium. No limit was changed.
- `lab-sand`, below.

**Only when named.** `light-page-smoke`, `light-gpu`, `light-sand3d-fps`,
`realsand-rheology` and `realsand-gpu` passed. `lab-sand`: 12 of 108 checks
failed, and they are not the 7 of the run before (1.25.0), since 1.30.0 made
the sand yield inside the solve. Four of those 7 now pass: the bed that
holds under its angle of repose, at app speed and at real speed, the bed at
rest that keeps its volume at real speed, and syrup. The 12:

- six in cases 2, 3 and 5, the heaps, which release 1.30.0 named itself
  ([Tests](testing.md)): fast sand now lies too flat. One of them, the cone
  after the second Flip, failed before too (1.4 degrees then, 23.2 now);
- two open since before, both nearer their limits: the face after a slow
  turn (28.0 degrees and just under it, 22.2 before; 28 wanted) and the bed
  after a fast turn (19.8 degrees, 18.6 before; 22 wanted);
- two in case 9, new, at real speed only, which the app does not use: after
  a shake the bed's area grows 11.2 % and a heap's 16.1 % (10 % at most;
  2.5 and 0.4 % at 1.29.0). The same checks pass at app speed;
- one in case 23, new, at app speed: a bed shaken up and down rises 21.8
  cells (20 at most; 11.8 at 1.29.0). It comes with 8699e3c, "sand yields
  inside the solve": 17.0 cells at the commit before it, 23.4 at it;
- one in case 19, new: the pace's budget holds the substeps back in every
  frame, but auto Hz hardly at all or not at all. The sand of now asks for
  lower rates, so there is little to hold. It failed in 4 runs of 4 here and
  in none of 3 at 1.29.0.

Cases 9, 19 and 23 were run again alone, and at 1.29.0 beside it: the
figures of 9 and 23 repeat to the last digit. No check of the lab was
changed.

**Verdict.** Tested whole but for `sim-perf`: no failure in the app's own
suites but two faults of tests, mended, and the speeds of `e2e-perf`. What
stands open is the lab's: sand that yields inside the solve lies too flat
after a fast pour, and leaps higher than the lab allows when it is shaken up
and down, which the app's Real sand shares.

### Before this file

A full run was written into the pull request that followed it: what the run
of `main` at `6ef0371` (1.22.1) found is in pull request #45, and the
results of the run of `main` at `e8539de` (1.25.0) are in pull request #53.
