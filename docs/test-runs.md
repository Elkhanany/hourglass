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

`node tools/test/run-all.js` with no filter runs every suite but five, one
after another. The five run only when named, each alone, because they draw
with WebGPU in software and most take long: `realsand-gpu`, `lab-sand`,
`light-gpu`, `light-page-smoke` and `light-sand3d-fps`. A full run is the
plain run and those five. At release 1.25.0 that is 79 suites and 5, of 84.

A suite that fails in the plain run is run again alone, and the entry says
how that went: timing checks are judged on a quiet machine, and a failure
under load counts only once the suite has failed alone too. Headless
Chromium now and then never finishes a sound render ([Tests](testing.md),
under `audio-spatial`); a suite stopped by that is run again in the same
way.

GitHub's weekly workflow (`.github/workflows/weekly.yml`) runs seven of the
slower Node suites on `main` and writes them to its run's summary in the
form below. It is a part, not a full run: no browser suite is in it.

## Making an entry

In a clean checkout of the commit, on a machine that does nothing else:

```bash
node tools/test/run-all.js --port 8900 --log run.md   # the plain run
node tools/test/run-all.js app-sound --log run.md     # each suite that failed, again, alone
node tools/test/run-all.js realsand-gpu --log run.md  # the five that run only when named
node tools/test/run-all.js lab-sand --log run.md
node tools/test/run-all.js light-gpu --log run.md
node tools/test/run-all.js light-page-smoke --log run.md
node tools/test/run-all.js light-sand3d-fps --log run.md
```

With `--log <file>` the runner writes each run after what the file holds, as
a section of Markdown: the command; the commit, and whether the working tree
was that commit's (the log itself aside); when it started; Node and the
machine's kind; which suites were in the run, and which of the five were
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

**Only when named.** <each of the five: its result, or that it was not run
and why>

**Verdict.** <one line: tested whole, or what stands against it>
```

`lab-sand` records the lab's open problems as failing checks: its line says
how many failed and whether they are the ones of the run before. An entry
changes no shipped file: it is not a release.

## The runs

Newest first. No run is recorded here yet: the first entry is added by the
next full run.

### Before this file

A full run was written into the pull request that followed it: what the run
of `main` at `6ef0371` (1.22.1) found is in pull request #45, and the
results of the run of `main` at `e8539de` (1.25.0) are in pull request #53.
