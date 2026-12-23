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
pull-request job (#94). What only a phone can show is listed in the bridge's
section 7.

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
  Bridge.swift              the native mode object, the message handler, the calls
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
  package (#92). A link that leaves the origin, `https:` or `mailto:`, is
  refused in the web view and handed to the system. Any other address is
  refused and opened nowhere.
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
- **Nothing in the repository names a bundle identifier or a team.** The
  version, the build and the identifier come from `ios/build/Version.xcconfig`,
  which the staging step writes. The version is the web release's
  (`VERSION` in `sw.js`).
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

A simulator is expected to have no WebGPU adapter, so the classic sand runs
there.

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

| Call | When the shell makes it |
|---|---|
| `wentAway()` | the scene goes to the background; the system is asked for the short time the page needs to answer |
| `cameBack()` | the scene becomes active |
| `endSignalled(at)` | never yet: #95 |
| `quickAction(durationMs)` | never yet: #99 |
| `interruptionEnded()` | never yet: #100 |

The page does nothing with the settings it is given back yet (bridge,
section 6). Until a web release does, settings are lost if the system clears
the web view's storage.

**A page that ends.** The system may end the web view's process at any time.
The shell then loads the page again, and the page brings its glass back from
what it saved. After three such loads within a minute it stops, and shows
"Hourglass has stopped." with a button, "Try again".

## What is not built yet

- The staging step `tools/ios/stage.js` (#88), the check of the shell's
  inputs (#93), the pull-request job (#94) and the simulator tests (#86)
  are the rest of this first step.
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
