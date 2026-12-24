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
bridge's section 7.

## The files

```
ios/project.json            the project, an XcodeGen spec written as JSON; Info.plist's keys are in it
ios/App/                    the app
  AppDelegate.swift         the entry
  SceneDelegate.swift       the one scene and its window; going away and coming back
  WebShell.swift            the one screen: the web view, the status bar, links out, reloads
  Origin.swift              the origin, and where an address may go
  WebFiles.swift            which file and which content type a request gets: plain functions
  BundleSchemeHandler.swift hands those answers to the web view
  Bridge.swift              the native mode object, the message handler, the calls, the safe areas' script
  NativeMode.swift          window.HourglassNative as a script
  PageMessage.swift         a message from the page, read and checked
  GlassSession.swift        the `session` message
  PageCall.swift            the calls into the page, as scripts
  Look.swift                the `look` message, and the status bar and colours it gives
  SettingsMirror.swift      the shell's copy of the settings, in UserDefaults
  ReloadGuard.swift         three reloads within a minute, and no more
  StoppedNote.swift         the native note with "Try again"
  EndSignal.swift           a stub: #95 fills it
  Haptics.swift             a stub: #97 fills it
  PrivacyInfo.xcprivacy     the privacy manifest
  Assets.xcassets           the launch screen's colour
ios/Tests/                  the unit tests, target HourglassTests, run inside the app
ios/UITests/                the UI tests, target HourglassUITests
ios/build/                  not in git: the staged files, Version.xcconfig, Info.plist
ios/Hourglass.xcodeproj     not in git: XcodeGen writes it
```

In the built app the staged files are the folder `web`, their tree kept.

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
  It has no `NSAppTransportSecurity` and no `UIBackgroundModes`.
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
  manifest again after every change of the Swift code.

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
there ([Tests](testing.md)).

## The pull-request job

`.github/workflows/ios.yml` builds the app and runs its tests on GitHub, so
a change can be checked without a Mac. It has one job, on the standard
`macos-26` runner.

**When it runs.** On a pull request that touches `ios/`, `tools/ios/`, the
workflow file, a shipped web file or the root `LICENSE`. Once a week on
`main`, because the runner's image changes. And by hand: Actions, "iOS", "Run
workflow". A new push to a pull request stops the run before it. A pull
request that touches none of these files has no iOS run at all, so do not
make the job a required check: such a pull request would wait for it for
ever.

**What it does.** It selects Xcode by its path, stages the web files with the
run's number as the build number, installs XcodeGen and generates the project.
Then it picks an iPhone simulator of the newest iOS on the image, starts it,
and runs `xcodebuild test` with code signing off: the unit tests, then the UI
tests.

**It needs no secret.** The app is not signed, so there is no certificate and
no key. The job can only read the repository, and it runs only GitHub's own
actions, each pinned to a full commit. XcodeGen is pinned to a version, and
its zip to a SHA-256. The signed release job is another job, and comes with
#83 and #84.

**What it keeps.** An artefact, `ios-results`, for 14 days, after a failure
too. It is at the foot of the run's page:

| In `ios-results` | What it is |
|---|---|
| `summary.txt` | the errors, and one line for each test: what stands under the folded log |
| `summary.json` | Xcode's own summary of the results, with the text of each failure |
| `attachments/` | the tests' screenshots and texts as plain files; `manifest.json` says which test each is from |
| `xcodebuild.log` | the whole log |

The result bundle (`.xcresult`) is not kept: only Xcode opens it, and it can
be very large. No video is kept either. The scheme in `ios/project.json`
turns Xcode's own screen capture off (`captureScreenshotsAutomatically`), so
no recording is made, and the job copies only pictures and texts out of the
bundle. The screenshots are those the tests take themselves. `manifest.json`
may name a file of another kind that was not kept.

**How to read a failure.** Look at the first step that is red.

| The red step | What it means |
|---|---|
| Select Xcode | the image dropped that Xcode; the log lists those it has. Change `XCODE` in the workflow |
| Stage the web files | `tools/ios/stage.js` stopped, and its message says why |
| Install XcodeGen | the download failed, or the zip is not the one that was pinned. Do not change the SHA-256 without finding out why |
| Generate the Xcode project | `ios/project.json` is wrong, or names a file that is not there |
| Choose a simulator, Start the simulator | the runner, not the app. Run the job again |
| Build and test | the app or a test |

In "Build and test" the full log is folded. Under it stand only the errors
and one line for each test. A line with `error:` and a Swift file is the
compiler, or a failed assertion if it also names a test. If no test line is
there, the build failed. If a UI test failed, look at its screenshot first.

The step "The probe's lines" shows the lines the tests print with the mark
`HOURGLASS-PROBE`: what the web view in the simulator can do. They are for
reading, and do not make the job fail.

## What the shell does with the bridge today

Before the page's scripts the shell sets `window.HourglassNative`, at every
load: the contract's version 1, `ios`, the app's version and build, the
system's build, and the settings it kept.

| Message | What the shell does |
|---|---|
| `session` | keeps the latest one, in memory; nothing more until #95 |
| `buzz` | takes it and drops it; #97 plays it |
| `look` | sets the status bar's ink, and the colour behind the page |
| `settings` | keeps the text in `UserDefaults` under `hourglass.settings`, and gives it to the next load |

A message of another version or an unknown type, or with a field of the
wrong type or form, is dropped.

**The safe areas.** The web view gives the page its safe areas only after the
page's first frame, and sends no event then. The page has laid its glass out
without them. To 1.26.0 the glass would stay too large and lie over the
clock. From 1.26.1 the page watches the safe areas itself. The shell still
has its own help from before, which does no harm beside the page's: at
the document's end the shell therefore runs a second script
(`Bridge.watchSafeAreas`). It watches the page's element `#safe`, whose
padding is the safe areas, and sends the page a `resize` at each change. The
page then measures again. `BridgeTests` looks in the app's own web view
whether the glass stands between the bars. Another test there makes the safe
areas larger while the app runs, and holds that the shell's script sends a
`resize` and that the glass follows. In the simulator of iOS 26.5 the web
view sent no `resize` of its own at that change, neither on the window nor
on the visual viewport: the one the page had was the script's. One probe
line shows a page without the script. The script stays until the store app
carries web release 1.26.1 or later, and is then taken out (#145).

| Call | When the shell makes it |
|---|---|
| `wentAway()` | the scene goes to the background; the system is asked for the short time the page needs to answer |
| `cameBack()` | the scene becomes active |
| `endSignalled(at)` | never yet: #95 |
| `quickAction(durationMs)` | never yet: #99 |
| `interruptionEnded()` | never yet: #100 |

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
- A notification at the end of a glass: #95. An alarm: #96.
- Haptics: #97.
- Motion without the system's question: #98. Until then it asks, as in a browser.
- Home Screen quick actions: #99.
- The end of an interruption of the sound, and the sound's recovery: #100.
- The app icon: #114. Until then the build names none
  (`ASSETCATALOG_COMPILER_APPICON_NAME` is empty).
- The count of ended web processes and the last page error in the sand
  engine's report, and the test-build actions: the rest of #91.
- The settings that come back have not been tried in the app. The page's
  half is built, and tested in a browser against a stub. A test in the app
  that clears the web view's storage is the rest of #89.
- The shell's own script for the safe areas is still to be taken out
  (#145).
- The logged run on the `xcode-27` image, with a simulator of iOS 27: the
  rest of #86 and #90. #127 moves the build to Xcode 27.
