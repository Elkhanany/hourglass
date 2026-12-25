# The iOS app

The store app is the web app in a native shell. The shell is a small iPhone
app whose one screen is a web view (`WKWebView`), and the web view shows the
very files the web release ships, from the app's own bundle. This page says
how the shell is built, what is fixed about it, and what it does not do yet.
What crosses between the page and the shell is written down in
[The bridge](design/bridge.md).

**What the shell is not.** It is not a second Hourglass: the glass, the
sand, the sound, the clock and every setting are the page's. It does not
open the live site, and it loads nothing from the network. It holds no
third-party code.

**What has been tried.** The Swift sources were written without a Mac. The
first compiler that sees them against the iOS SDK is the macOS runner of the
pull-request job (#94). It has compiled them, and the page runs in the
simulator there, with the classic sand ([Tests](testing.md) has what that
simulator's web view can do). What only a phone can show is listed in the
bridge's section 7, and for the notifications at the foot of this page.

## The files

```
ios/project.json            the project, an XcodeGen spec written as JSON; Info.plist's keys are in it
ios/App/                    the app
  AppDelegate.swift         the entry
  SceneDelegate.swift       the one scene and its window; going away and coming back; the quick actions
  WebShell.swift            the one screen: the web view, the status bar, links out, reloads
  Origin.swift              the origin, and where an address may go
  WebFiles.swift            which file and which content type a request gets: plain functions
  BundleSchemeHandler.swift hands those answers to the web view
  Bridge.swift              the native mode object, the message handler, the calls
  NativeMode.swift          window.HourglassNative as a script
  PageMessage.swift         a message from the page, read and checked
  GlassSession.swift        the `session` message
  PageCall.swift            the calls into the page, as scripts
  QuickAction.swift         the Home Screen quick actions: which glass an item names, and the page's address with it
  Look.swift                the `look` message, and the status bar and colours it gives
  SettingsMirror.swift      the shell's copy of the settings, in UserDefaults
  BowlSettings.swift        whether the bowl is heard by those settings, by the page's own rule: a plain function
  ReloadGuard.swift         three reloads within a minute, and no more
  StoppedNote.swift         the native note with "Try again"
  EndSchedule.swift         from the page's last session to the list of notifications: a plain function
  EndSignal.swift           when they are put up and taken back, and which end was signalled
  EndNotifications.swift    the system's side: the permission, the requests, taking them back
  HapticPattern.swift       what a haptic pattern becomes: plain values, no Apple framework
  Haptics.swift             plays the `buzz` message with the system's feedback generators
  PrivacyInfo.xcprivacy     the privacy manifest
  Assets.xcassets           the launch screen's colour
  Sounds/bowl.wav           the bowl at the end of a glass, for the notification (#70)
  Sounds/bowl-soft.wav      the soft bowl at the end of a phase of a sequence
ios/Tests/                  the unit tests, target HourglassTests, run inside the app
ios/UITests/                the UI tests, target HourglassUITests
ios/SystemTests/            the tests that need the permission for notifications, target HourglassSystemTests, run last
ios/build/                  not in git: the staged files, Version.xcconfig, Info.plist
ios/Hourglass.xcodeproj     not in git: XcodeGen writes it
```

In the built app the staged files are the folder `web`, their tree kept. The
two sound files lie at the app's root, where the system looks for them.

## What is fixed

- **The origin is `app://hourglass/`, for good.** The page is loaded from
  that address. A web view keeps `localStorage` by scheme and host, and the
  settings and the running glass live there: with another scheme or host
  everybody would start from empty after an update (#89). `Origin.address`
  is the one place that holds it.
- **The content types are the shell's own table** (`WebFiles.contentTypes`).
  The system is not asked: it may not know `.mjs` or `.wgsl`, and a module
  that is not sent as JavaScript does not load. An answer is an HTTP answer,
  200 with the file, or 404 for a file that is not there, for an extension
  that is not in the table and for a path that would leave the folder. (The
  root `LICENSE` is in the bundle, but has no extension, so the page cannot
  ask for it.)
- **No network code in `ios/`.** No `URLSession`, no other network API, no
  package (#92), and no source in another language than Swift. A link that
  leaves the origin, `https:` or `mailto:`, is refused in the web view and
  handed to the system. Any other address is refused and opened nowhere.
- **iOS 26.0, iPhone only, portrait only** (#90). Real sand needs WebGPU,
  which WebKit has from iOS 26. An older phone keeps the web app.
- **The scene life cycle, in code**: no storyboard, no SwiftUI. An app built
  with the iOS 27 SDK does not start without it. `UIRequiresFullScreen` is
  not set.
- **The launch screen is the dark page's colour**, `#0b0c0e`, in the light
  look too, and so is the web view's background until the page has told its
  look.
- **`Info.plist` is written by XcodeGen** from the spec's `info.properties`.
  It has no `NSAppTransportSecurity` and no `UIBackgroundModes`. Local
  notifications need no key there.
- **Four Apple frameworks**: Foundation, UIKit, WebKit, and UserNotifications
  for the end of a glass (#95). `check-ios` holds the list.
- **Nothing in the repository names a real bundle identifier or a team.** The
  version, the build and the identifier come from `ios/build/Version.xcconfig`,
  which the staging step writes. The version is the web release's
  (`VERSION` in `sw.js`). The other two are given to the step as
  `--build <n>` and `--bundle-id <id>`. Left out, they are 1 and the
  placeholder `hourglass.unsigned.build`.
- **The Web Inspector is off by default.** The build setting
  `HOURGLASS_INSPECTABLE` is `NO`, and `YES` in the Debug configuration. It
  reaches the code as the `Info.plist` key `HourglassInspectable` (#91).
- **The privacy manifest names only what the code calls**: `UserDefaults`,
  with the reason `CA92.1`. The reload guard reads the date, not the time
  since the phone started, which would need a reason of its own. Look at the
  manifest again after every change of the Swift code. Local notifications,
  the haptics and the quick actions need no reason.
- **The bowl is also two sound files** (#70). A notification can only play a
  file that is in the app, so `tools/render-bowl.js` renders the bowl from the
  app's own engine in headless Chromium: the default character, Surround off,
  an uncracked glass, the bowl at its own level. `bowl.wav` lasts 8.9 s and
  `bowl-soft.wav` 7.2 s, as long as the bowl rings and the room after it. Both
  are 48 kHz stereo, 16-bit PCM, faded to zero over the last second; together
  they are 3.1 MB. There is one bowl for everyone: the files do not follow the
  chosen sound character, a cracked glass or how high Tune's Bowl level is; at
  0 the notification has no sound at all (below). Both files have the same
  gain. `bowl.wav` has its peak 1 dB under full scale, and `bowl-soft.wav` is
  4.6 dB quieter, as in the app. How loud the two are together, the phone
  decides. The tool is run by hand, two runs on one machine give the same
  bytes, and `check-ios` holds the files to the hashes it prints, and their
  difference to the levels in the engine.

## Building it on a Mac

You need Xcode 26, Node 22 and
[XcodeGen](https://github.com/yonaskolb/XcodeGen). From the repository's
root:

```bash
node tools/ios/stage.js                            # the web files and Version.xcconfig, into ios/build
xcodegen generate --spec ios/project.json          # writes ios/Hourglass.xcodeproj
open ios/Hourglass.xcodeproj                       # then run the scheme Hourglass in a simulator
```

Or without opening Xcode:

```bash
xcodebuild test -project ios/Hourglass.xcodeproj -scheme Hourglass \
  -destination 'platform=iOS Simulator,name=iPhone 17,OS=26.5' CODE_SIGNING_ALLOWED=NO
```

Stage first: XcodeGen stops when the staged folder or `Version.xcconfig` is
not there. Stage again after every change of a web file, or the app shows
the old one. Generate again after a change of `ios/project.json` or when a
file is added to `ios/`. Signing is not set up, so this runs in a simulator,
not on a phone.

A simulator of iOS 26.5 has no WebGPU adapter, so the classic sand runs
there ([Tests](testing.md)). What a simulator of iOS 27 has is not known yet.

## The pull-request job

`.github/workflows/ios.yml` builds the app and runs its tests on GitHub, so
a change can be checked without a Mac. It has one job, which runs twice, on
two standard runners. The two runs are its legs. They run side by side, and
one that fails does not stop the other.

| The leg | Xcode | The simulator | On a pull request | Once a week and by hand |
|---|---|---|---|---|
| `macos-26` | 26.6, which the app is built with today | the plain iPhone of the newest iOS on the image | builds and tests | builds and tests |
| `xcode-27` | 27.2 | the plain iPhone of iOS 27.0 | only builds | builds and tests |

**Why two.** From April 2027 uploads to the App Store need the iOS 27 SDK.
The second leg shows on every pull request whether the same sources build
with it (#90). Once a week and by hand it also runs the tests, which log what
the web view of an iOS 27 simulator can do (#86). It does not move the app to
Xcode 27: that is #127. `check-ios` holds that the job has these two legs,
each with a pinned Xcode, and the second with a pinned iOS. It also holds
which steps run on which leg and event.

**Why iOS 27.0.** The `xcode-27` image has no iOS 26. Its iOS 27.1 has only
an iPhone Duo, which is not an ordinary iPhone, and one project reported that
27.2 did not start there. iOS 27.0 has ordinary iPhones, and starts.
A new image may drop it. Then the step "Choose a simulator" fails and
lists the versions there are: change `ios` of that leg in the workflow.

**Why the second leg only builds on a pull request.** Its first run, on
24 December 2026, showed this:

- The app and its three test bundles compile with the iOS 27 SDK, unchanged.
  The build took 33 seconds.
- The simulator of iOS 27.0 started, in 86 seconds.
- About 26 minutes into "Build and test" GitHub lost the machine ("The hosted
  runner lost communication with the server"). No log of that step was kept.

So whether the tests pass there is not known, nor what that simulator's web
view can do. The first weekly run, or run by hand, that finishes will show
both, and the answers are then written down in [Tests](testing.md).

The lost machine is a known fault of the image, not of the app: a started
simulator keeps the whole machine busy
([the report](https://github.com/actions/runner-images/issues/15553)). A leg
that can be lost like this must not hold up a pull request. So there it stops
after the build, which starts no simulator, and says so in its log. Its name
is then "Build only (xcode-27)".

**To run the tests of iOS 27 by hand.** Actions, "iOS", "Run workflow",
choose the branch, "Run workflow". Both legs then do everything. `xcode-27`
may take up to two hours. If its machine is lost, run it again.

**When to put them back on pull requests.** When the report above is closed
and some weekly runs in a row have finished (#127). Then set
`tests-on-pull-requests` of the `xcode-27` leg to `true` in the workflow, and
change what `check-ios` expects of that leg.

**When it runs.** On a pull request that touches `ios/`, `tools/ios/`, the
workflow file, a shipped web file or the root `LICENSE`. Once a week on
`main`, because the runner's image changes. And by hand: Actions, "iOS", "Run
workflow". A new push to a pull request stops the run before it. A pull
request that touches none of these files has no iOS run at all, so do not
make the job a required check: such a pull request would wait for it for
ever.

**What it does.** It selects Xcode by its path, stages the web files with the
run's number as the build number, installs XcodeGen and generates the
project. Then it picks an iPhone simulator, of the iOS its leg names or else
of the newest on the image, and the log says which was wanted and which was
chosen. The `xcode-27` leg now builds the app and the tests, before any
simulator runs, and on a pull request it ends here. Then the job starts the
simulator, and runs `xcodebuild test` with code signing off: the unit tests,
then the UI tests, then the system tests.

**The question about notifications.** The order of the tests is part of what
they show, and `check-ios` holds it. The simulator is new, so nobody has been
asked on it. The unit tests ask nobody, and one of them holds that nobody has
been asked. The smoke test starts the first glass. The system's question must
come then, and not before the tap, or the test fails. It is answered with
"Allow". The system tests come last and need that answer: they hand
notifications to the system and look whether they are taken back.

The job says that its simulator is new. It sets the environment variable
`TEST_RUNNER_HOURGLASS_FRESH` to 1, and `xcodebuild` hands it to the tests as
`HOURGLASS_FRESH`. Without it, on your own Mac for one, the smoke test passes
whether the question comes or not, and the system tests are skipped where
notifications are not allowed. The variable's way to the tests is not proven
until a run shows it: the smoke test writes what it was told in a probe line,
and the job warns if that was "no".

**It needs no secret.** The app is not signed, so there is no certificate and
no key. The job can only read the repository, and it runs only GitHub's own
actions, each pinned to a full commit. XcodeGen is pinned to a version, and
its zip to a SHA-256. The signed release job is another job, and comes with
#83 and #84.

**What it keeps.** An artefact for each leg, `ios-results-macos-26` and
`ios-results-xcode-27`, for 14 days, after a failure too. They are at the
foot of the run's page. A leg that only builds keeps none: its errors are in
the log of the build step.

| In each | What it is |
|---|---|
| `summary.txt` | the errors, and one line for each test: what stands under the folded log |
| `summary.json` | Xcode's own summary of the results, with the text of each failure |
| `attachments/` | the tests' screenshots and texts as plain files; `manifest.json` says which test each is from |
| `xcodebuild.log` | the whole log |
| `build.log` | only from the `xcode-27` leg: the log of the build before the simulator starts |

The result bundle (`.xcresult`) is not kept: only Xcode opens it, and it can
be very large. No video is kept either. The scheme in `ios/project.json`
turns Xcode's own screen capture off (`captureScreenshotsAutomatically`), so
no recording is made, and the job copies only pictures and texts out of the
bundle. The screenshots are those the tests take themselves. `manifest.json`
may name a file of another kind that was not kept.

**How to read a failure.** Each leg has its name behind the job's, and so
have its errors and warnings. If only `xcode-27` is red, the app of today is
not broken. On a pull request it then does not compile with the coming SDK,
or a step before the build failed. In a weekly run or one by hand its tests
may have failed, or the image is at fault. If the run says "The hosted runner
lost communication with the server", the machine was lost: run it again.
Otherwise look at the first step that is red.

| The red step | What it means |
|---|---|
| Select Xcode | the image dropped that Xcode; the log lists those it has. Change `xcode` of that leg in the workflow |
| Stage the web files | `tools/ios/stage.js` stopped, and its message says why |
| Install XcodeGen | the download failed, or the zip is not the one that was pinned. Do not change the SHA-256 without finding out why |
| Generate the Xcode project | `ios/project.json` is wrong, or names a file that is not there |
| Choose a simulator | the image has no iPhone of the version the leg names, or none at all; the message says which |
| Build before the simulator starts | the build failed: the app or a test does not compile. Only the `xcode-27` leg has this step |
| Start the simulator | the runner, not the app. Run the job again |
| Build and test | the app or a test; on `xcode-27` also the simulator, if the error is that no device was found |

In "Build and test" the full log is folded. Under it stand only the errors
and one line for each test. A line with `error:` and a Swift file is the
compiler, or a failed assertion if it also names a test. If no test line is
there, the build failed; or, on `xcode-27`, where the build was done in the
step before, xcodebuild did not reach the simulator: read the error. If a UI
test failed, look at its screenshot first. A test that fails at
`app.launch()` with "Failed to get background assertion for target app" is
the simulator's fault, on a slow machine: run the job again (it happened once
on `macos-26`, with every other test passing).

The step "The probe's lines" shows the lines the tests print with the mark
`HOURGLASS-PROBE`: what the web view in the simulator can do. They are for
reading, and do not make the job fail. Among them: how the page's glass
followed its safe areas, whether the two sound files are in the app, and
what the system's question about notifications looked like, if it came, how
two sounds were compared, which requests had a sound with the bowl heard and
not, and what was left when the notifications were taken back.

## What the shell does with the bridge today

Before the page's scripts the shell sets `window.HourglassNative`, at every
load: the contract's version 1, `ios`, the app's version and build, the
system's build, and the settings it kept.

| Message | What the shell does |
|---|---|
| `session` | keeps the latest one, in memory; the notifications are worked out from it when the app goes away |
| `buzz` | plays it: taps by the phone's own feedback generators (below) |
| `look` | sets the status bar's ink, and the colour behind the page |
| `settings` | keeps the text in `UserDefaults` under `hourglass.settings`, and gives it to the next load; reads from it whether the bowl is heard |

A message of another version or an unknown type, or with a field of the
wrong type or form, is dropped.

**The safe areas.** The web view gives the page its safe areas only after the
page's first frame, and sends no event then. The page has laid its glass out
without them by that time. From web release 1.26.1 the page watches its safe
areas itself and measures the glass again when they change; the shell sends
it nothing for this, no `resize` and no script. So a store build must carry
web release 1.26.1 or later: with an older page the glass would stay too
large and lie over the clock. `check-ios` holds that the page in the
repository has that watch, and that the shell adds one user script to the
page, the native mode object, and no other. `BridgeTests` looks in the app's
own web view whether the glass stands between the bars. Another test there
makes the safe areas larger while the app runs, and holds that the glass
follows with no `resize` at all, neither on the window nor on the visual
viewport. One probe line shows how a page's safe areas come as it loads, and
what its glass does then (#145).

**The haptics.** An iPhone's taps have no length, so each length a pattern
has "on" becomes one tap of a strength: up to 12 ms a light one, up to 22 a
medium one, above that a heavy one. The pauses between are kept: a crack is a
light and a medium tap 48 ms apart, a crack mended two light ones 70 ms
apart. The end of a glass is the system's own success notification.
`HapticPattern` holds the table, and leaves out more than three taps and any
tap later than a second. The first tap is played as the message comes. A new
pattern takes the place of one still playing: the taps the old one has left
are dropped. Nothing is played while the app is not active. A `buzz` with
`endAt` for an end the shell has signalled itself is left out: the page may
have sent it before it was told (bridge, 5.5). The page looks at its own
Haptics setting before it asks, so the shell does not. The simulator has
nothing to feel: the tests look at a list of what would be played.

| Call | When the shell makes it |
|---|---|
| `wentAway()` | the scene goes to the background; the system is asked for the time the page needs to answer and the shell needs to hand over the notifications |
| `cameBack()` | the scene becomes active |
| `endSignalled(at)` | on return, before `cameBack()`, if the end's notification was put up and its time has passed, or is less than a second away; 1 s before the end, if the app is away and still runs then; and as the app goes away again without having been active, if the end passed in between |
| `quickAction(durationMs)` | a Home Screen quick action is chosen while the app is open |
| `interruptionEnded()` | never yet: #100 |

**The end of a glass while the app is away** (#95). When the page has said its
last word, the shell hands the system one local notification for the end and
one for each earlier phase end of a sequence, 24 at most. With more, the end
and the 23 soonest phase ends are kept. A glass that is paused, held, finished
or not started has none, and neither has an end less than a second away. The
end sounds `bowl.wav` and a phase end `bowl-soft.wav`, the quieter one; if a
file is missing, the system's own sound is used. When the app is active again,
all of them are taken back, waiting or shown, also those that an earlier run of
the app left. One is kept: the end's, on a return within its last second if the
page has been told to keep silent, and on a return within the second after it.
It may still be on its way then, and the page keeps silent for it. Their
identifiers all begin with `hourglass.glass.`, and nothing else is touched. If
the system had ended the app meanwhile, the page finds the finished glass at
the launch and rings nothing by itself, so nothing needs to be told. There is
no background mode and no silent audio.

**No sound where the bowl would not be heard.** The notification is then
shown without a sound, at the end and at a phase end alike. The rule is the
page's own, `ringsHeard()` in `app.js`: the bowl is not **Silent** under **When
time is up**, the app is not muted, and **Volume** and **Bowl** are above 0.
(**Silent** is what Tune shows for a bowl switched off, `chime` false, and for
one at level 0.) `BowlSettings` reads the four from the settings' text the
page last told, with the page's defaults: a setting that is missing or of
another type has its default, and with no text at all the bowl is heard, as
when the app is new. `check-ios` holds the names, the defaults and the rule to
the page's. The settings that count are those of the moment the app goes away.
The page may hold a change back for up to a second, but it tells the last one
as it goes away, before it answers `wentAway()`, and the shell waits for that
answer. So a mute in the last second before leaving counts. If settings come
later all the same, the notifications that still wait are made again. If the
page does not run and cannot answer, the last settings it told count, and so
they do if its storage refuses a save, for the page tells only what it has
saved. A notification that is kept on the way back stays as it was made, and
one that comes with the app on the screen has a sound only if it was made with
one. How loud the notification is does not follow **Volume** or **Bowl**: the
phone decides that.

**Permission.** The app asks to send notifications when a glass is started,
never at the launch: also not when a glass already runs as the app is opened,
for then the next Start asks. The system shows its question once. Refused, or
not answered yet, nothing is scheduled and the app works as before. The
permission is looked up each time the app goes away. So a change made in
Settings while a glass runs counts from the next time the app goes away. An
end already handed to the system is taken as signalled: if notifications are
turned off after that, the page keeps silent for it on return, though no
notification is to be expected.

**Quick actions** (#99). Touch and hold on the app's icon offers 5, 15 and 30
minutes, the web manifest's three shortcuts. The items are in the spec's
`info.properties`; the type of each names its glass (`glass.300` is 300
seconds), and `QuickAction.swift` has the table. An item of any other type
does nothing. If the item opens the app, the page is loaded at
`app://hourglass/?t=300`, as from the web app's shortcut. If the app is
already open, the page is told by `quickAction(durationMs)` and is not loaded
again. If no page answers, because it has not started yet or its process has
ended, or if the note "Hourglass has stopped." is shown, the page is loaded
with the glass in its address. Either way the new glass waits for Start, and
a running glass gives way to it, its notifications with it. `check-ios` holds
the items, the table and `manifest.json` together.

From web release 1.26.1 the page starts with the settings it is given back
when it has none of its own: they are not lost if the system clears the web
view's storage (bridge, section 3). The running glass is not kept by the
shell, and is lost then.

**A page that ends.** The system may end the web view's process at any time.
The shell then loads the page again, and the page brings its glass back from
what it saved. After three such loads within a minute it stops, and shows
"Hourglass has stopped." with a button, "Try again".

## What is not built yet

- Signing, the release job and TestFlight: #83, #84, and the release half of
  #94.
- The notification at the end of a glass has not been tried on a locked
  phone: #108. Only a phone can show these two as well:
  - The phone's clock set by hand while a glass runs and the app is away. The
    shell and the page go by the clock. Whether the system's waiting
    notification follows the clock too, or counts the seconds, is not known.
    To try it: start a 10-minute glass, leave the app, and set the clock 20
    minutes forward. See whether the notification comes at once or after 10
    minutes. Then the same with the clock set back.
  - Notifications turned off in Settings while a glass runs and the app is
    away. No notification should come, and the page is silent on return
    (Permission, above).

  A phase end that was signalled is not told to the page, so back within 10 s
  of it the page still rings its soft bowl.
- How the notifications sound has not been judged on a phone (#108): whether
  the soft bowl is still heard well enough at the end of a phase, 4.6 dB
  quieter than the end's; that one without a sound is shown on the locked
  phone; and whether the phone stays still then too, or vibrates.
- An alarm: #96.
- The haptics are built, but how each feels has not been judged on a phone:
  the rest of #97.
- Motion without the system's question: #98. Until then it asks, as in a browser.
- The end of an interruption of the sound, and the sound's recovery: #100.
- The app icon: #114. Until then the build names none
  (`ASSETCATALOG_COMPILER_APPICON_NAME` is empty).
- The count of ended web processes and the last page error in the sand
  engine's report, and the test-build actions: the rest of #91.
- The settings that come back have not been tried in the app. The page's
  half is built, and tested in a browser against a stub. A test in the app
  that clears the web view's storage is the rest of #89.
- What the web view of an iOS 27 simulator can do is not written down yet.
  The job's `xcode-27` leg logs it in the probe's lines, once a week and by
  hand. After the first such run that finishes the answers go into
  [Tests](testing.md): the rest of #86. That run also shows whether the tests
  pass there: the rest of #90. That the sources build there is shown.
- The app is not built with Xcode 27 for a release: #127.
  The feedback generators are then to be made with their view: the forms
  without one are deprecated in the iOS 27 SDK.
