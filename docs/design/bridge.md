# The bridge: the contract between the page and its native shell

Hourglass is a web page. In the store app the same page runs inside a
native shell: an iPhone app whose one screen is a web view (a `WKWebView`)
showing the bundled files. A few things must cross between the two: when
the glass will end, the haptics, the look, the settings, the app's going
and coming. This file is the contract for all of it: every message and
every field, both ways, with its type, its unit, when it is sent and what
the other side may count on. The shell's half is to be written from this
file alone.

The page's half is built: the section "The bridge" of `app.js`, tried
against a stub of the shell by `tools/test/app-bridge.test.js`, and what
the page says differently in the store app by
`tools/test/app-bundled.test.js` ([Tests](../testing.md)). The shell's
half is in `ios/`; [The iOS app](../ios.md) says how much of it is built.
Where this file and the code disagree about the page's half, the code
is wrong.

Section numbers are for citing: "(bridge design 4.1)".

---

## 1. The three ways across

| Way | Direction | When | What |
|---|---|---|---|
| The native mode object, `window.HourglassNative` | shell to page | once, before any script of the page runs | where the page runs: the shell's version and build, and the settings it kept (section 3) |
| Messages, `window.webkit.messageHandlers.hourglass.postMessage(...)` | page to shell | while the page runs | `session`, `buzz`, `look`, `settings` (section 4) |
| Calls, the functions of `window.Hourglass.shell` | shell to page | while the page runs | `wentAway`, `cameBack`, `interruptionEnded`, `quickAction`, `endSignalled` (section 5) |

Rules that hold for all three:

- **Nobody waits.** No message has a reply and no call has a result the
  page needs. The page never waits for the shell, and it is the whole app
  without it: a shell that is gone, slow or wrong leaves the glass as the
  web app has it. A `postMessage` that throws is caught and forgotten.
- **Nothing is trusted.** The page checks the type and the form of every
  field of the native mode object and of every argument of a call, and
  refuses what is wrong. The shell should treat a message the same way.
- **What is not known is left alone.** The shell ignores a message `type`
  it does not know and a field it does not know. The page does not read a
  field of the native mode object that this file does not name.
- **Times are wall-clock times**: whole milliseconds since 1 January 1970
  UTC, the page's `Date.now()`, which on a phone is the phone's own clock.
  Lengths are whole milliseconds. A field whose name ends in `At` is a
  time; one that ends in `Ms` is a length.
- **The two are tested apart.** The handler is the one test the page's
  messages and calls stand behind (section 4). The native mode object is
  read whether the handler is there or not. A shell sets both.
- **The shell adds nothing else to the page.** One object and one handler:
  no function on `window` or `navigator` (no `navigator.vibrate`: the page
  asks for its haptics by message), no event of its own, and it never writes
  the page's storage. It leaves nothing behind on the page.

## 2. Versions

The contract has a version, a whole number. This file describes version
**1**.

- The shell says the version it was built for in the native mode object
  (`contract`). The page says the version it speaks in every message (`v`).
- The number goes up only for a change that an older reader would get
  wrong: a field's meaning, unit or type changed, a field or a message
  taken away, a rule of timing changed. What an older reader can ignore (a
  new message type, a new field that may be left out, a new call) is added
  without a new number, and is written into this file.
- The page and the shell ship in one bundle, so in a release both speak the
  same version. The numbers are there for builds in the making, and for a
  check that holds the two together.
- The page does not refuse a shell of another version. It speaks its own;
  the shell, which reads `v`, drops a message of a version it does not
  know.

## 3. Shell to page, before the page's scripts: `window.HourglassNative`

One plain object, set on `window` before any script of the page runs: a
user script injected at the start of the document, in the main frame only.
It holds only data (no functions), and the shell should freeze it. Built as
JSON it is already a script: `window.HourglassNative = Object.freeze(<the
JSON>);`.

Why this name. The page's own globals are `HourglassPhysics`,
`HourglassAudio`, `HourglassMotion` and `HourglassSettings`: it sits with
them, and no browser will ever define it. It is not put on
`window.Hourglass`, the page's handle: `app.js` makes that object anew as
it starts, so anything set there beforehand would be lost. And `Native`
says who wrote it.

| Field | Type | Form | |
|---|---|---|---|
| `contract` | number | a whole number from 1 to 9999 | the version of this contract the shell was built for: 1 |
| `platform` | string | `/^[a-z][a-z0-9]{1,15}$/` | the shell's platform. `"ios"` is the only one today |
| `version` | string | one to three numbers with dots, `/^\d{1,4}(\.\d{1,4}){0,2}$/` | the shell's version as the store shows it (`CFBundleShortVersionString`): `"1.0.0"` |
| `build` | string | one to three numbers with dots, `/^\d{1,9}(\.\d{1,9}){0,2}$/` | the shell's build (`CFBundleVersion`): `"42"`. A string, not a number |
| `osBuild` | string, or left out | letters and digits, `/^[0-9A-Za-z]{1,16}$/` | the operating system's build: `"23B85"` |
| `settings` | string, or left out | JSON text of one object, 100,000 characters at most | the settings the shell kept: the `json` of the last `settings` message it received (4.4), character for character. Left out when it has none |

`contract`, `platform`, `version` and `build` must be there. `osBuild` and
`settings` may be left out, or be `null`.

```js
window.HourglassNative = Object.freeze({
  contract: 1,
  platform: "ios",
  version: "1.0.0",
  build: "42",
  osBuild: "23B85",
  settings: "{\"theme\":\"sahara\",\"volume\":0.8}"
});
```

What the page does with it:

- `app.js` reads the object once, as it starts, and checks every field
  (`readNative()`). One field of the wrong type or out of its form, a
  getter that throws, or a value that is no plain object, and the whole
  object counts as not there: the page is then the web app. A damaged
  object means "not bundled"; nothing of it is used in part.
- `nativeMode()` in `app.js` gives the checked object, frozen, with
  `osBuild` and `settings` as `null` where they were left out, or `null`.
  It is the one place that decides whether the page is bundled; whatever
  comes to ask asks `bundled()`, which is true when it gives an object.
  The same value is on the page's handle as `window.Hourglass.native`, for
  a look in the inspector and for the tests.
- Bundled, these read or go otherwise than in a browser:
  - **The version line**, in the About sheet (at the foot of Tune's Sand tab
    to 1.27.0), is the page's own release (`index.html`'s `hourglass-version`)
    and `build`, and nothing more: "Version 1.26.0 · build 42". No service
    worker is asked: the files are the bundle's, and there is no offline copy
    to compare with. `version` is not shown. Only its words change: the line
    is the button it is in a browser (from 1.26.0), and a tap on it opens the
    sand engine's view, "Sand engine", which says which sand runs and why.
  - **The note of a page that could not start** (a file missing from the
    bundle, or one that would not load) reads "Hourglass could not start.
    Close it and open it again.", with or without a connection: in a
    browser it says that the app is updating, which a store app never is.
    `app.js` says it when another script is missing. When `app.js` itself
    or the style sheet is, the last lines of `index.html` do, and since
    `app.js` is then not there to ask, they test `window.HourglassNative`
    themselves, field by field as `readNative()` does. The tests are
    held to the same answers (`check-shell`).
  - **No service worker is registered**, whatever the bundle is served
    over. This is a rule of the contract: the files come with the app, and
    a worker would go on answering with the last release's files after the
    app was updated, with nothing on the page to show it.
  - **The sand engine's view**, where the engine's files do not match the
    page (a bundle put together wrong), says that Real sand cannot start in
    this version of the app. In a browser it says that an update is on its
    way. The report it copies has the page's release, and in `native` the
    shell's `version` and `build` (`null` in a browser).
  - **"Try again"** in that view loads the page again with or without a
    connection: the bundle answers. In a browser with no connection and no
    worker it says so and loads nothing.
- **The settings come back** (from 1.26.1). When the page finds no settings
  of its own (the key `hourglass.settings.v1` is absent from
  `localStorage`), it puts the text of `settings` there, as it is. The
  first script of `index.html` does this, before anything reads them: the
  first frame is in the kept look, and `app/settings.js` then reads the
  text as if the page had saved it, with its checks of every record.
  - Settings of the page's own are never written over, not even damaged
    ones.
  - `app.js` is not there yet to ask, so that script tests the object
    itself, field by field as `readNative()` does. `check-shell` holds it to
    the same answers. One field wrong, and nothing is put back.
  - Storage that cannot be read or written is left, and the page starts
    with its defaults.
- Nothing else follows from it: see section 6.

The object is set at **every** load of the page, not once in a run of the
app: the page may load itself again (4.5). `settings` is then the latest
text the shell was sent, not the one it had when the app was opened. (A
user script holds the text it was made with: put a new one in its place
when a `settings` message comes.)

What the shell may assume: the page never writes to the object, and reads
it only as it starts (at each load in the first script of `index.html` and
in `app.js`, and once more in the last lines of `index.html` when the page
could not start).

## 4. Page to shell: messages

The page posts to one message handler, which the shell registers under the
name `hourglass` (`WKUserContentController`, `add(_:name:)`):

```js
window.webkit.messageHandlers.hourglass.postMessage({ type: "look", v: 1, look: "dark", background: "#0b0c0e" });
```

**The one feature test.** As it starts, `app.js` looks once for
`window.webkit.messageHandlers.hourglass` with a function `postMessage`
(`shellPort`). Everything in this section and the next stands behind that
one test. Without the handler the page posts nothing, makes no
`window.Hourglass.shell`, uses its own haptics, and adds nothing to
`window` or to its handle but `window.Hourglass.native` (which is `null` in
a browser).

Every message is one plain object with:

| Field | Type | |
|---|---|---|
| `type` | string | `"session"`, `"buzz"`, `"look"` or `"settings"` |
| `v` | number | the contract's version the page speaks: 1 |

and the fields of its type, below. Numbers are whole. A message is posted
in the turn in which the thing it tells of happens, unless its own rate
holds it back (each type says how often it may come), and messages arrive
in the order they were posted. The web view hands each one over as it is
made: an object as a dictionary, an array as an array, a number as a number
(whole, though it comes as a floating-point one), a boolean as a boolean,
`null` as a null object, never as a missing key.

At the launch the shell receives one `look`, one `session` (a glass that
waits, or the glass the page found from its last run: running, paused or
done) and one `settings`, and one or two more `settings` in the first
three seconds or so (what the page finds out as it starts is saved, a
second apart at least). It must not count on the order of the first
three. On a new install, where the page shows the first launch's four tips
(from 1.26.0), one more `settings` follows as the first tip shows: the page
keeps that they were shown (`hintTips`). A tip is told in no other way: it is
words on the page, asks for no `buzz` and changes nothing of the `session`.
Every load of the page is a launch in this sense, the page's own reloads too
(4.5).

### 4.1 `session`: what the glass is doing, and when it will end

| Field | Type | |
|---|---|---|
| `at` | number | when this was written: a time |
| `state` | string | `"idle"`: a glass waits, not started. `"running"`. `"paused"`. `"done"`: it has run out |
| `held` | boolean | `true` only while `running` with the clock standing still: the glass is being turned over, lies on its side (Real motion), or is being made new (Reset, another length, `quickAction`: about a second). No end is known then |
| `durationMs` | number | the length the glass is set to (in a sequence: of each work), 10,000 to 5,999,000 |
| `rounds` | number | 1 for a plain glass; a sequence's rounds, 1 to 12 |
| `remainingMs` | number | `running` or `paused`: what the clock still has to run to the end (a sequence: to the end of its last phase, the turns between counted). 0 when `idle` or `done`. While a new glass is being made it is that glass's whole run, as `durationMs` is its length, and nothing of the old one's |
| `endsAt` | number, or `null` | the expected end, a time: when the glass (a sequence: its last phase) runs out if nothing more is done to it. A number only while `running` and not `held`; then `at + remainingMs` is `endsAt` |
| `phases` | array | a sequence, `running` and not `held`: one entry for each phase still to end, in order, 24 at most; the last entry's `endsAt` is the message's own. Empty otherwise: a plain glass, and any glass that is idle, paused, held or done |

An entry of `phases`:

| Field | Type | |
|---|---|---|
| `kind` | string | `"work"`, `"rest"`, or `"long"`: the long break that takes the last rest's place |
| `round` | number | which round it belongs to, from 1 |
| `endsAt` | number | when that phase runs out: a time |

A sequence is work and rest by turns. A rest follows its work at once.
After each rest but the last the glass turns itself over, which takes
3.8 s, and the next work begins as the turn ends: the ends in `phases`
count that turn. While the glass turns between a rest and a work, the list
begins with the work to come.

```js
{ type: "session", v: 1, at: 1798024412331, state: "running", held: false,
  durationMs: 300000, rounds: 1, remainingMs: 299999, endsAt: 1798024712330, phases: [] }

{ type: "session", v: 1, at: 1798026379625, state: "running", held: false,
  durationMs: 1500000, rounds: 2, remainingMs: 3603800, endsAt: 1798029983425,
  phases: [ { kind: "work", round: 1, endsAt: 1798027879625 }, { kind: "rest", round: 1, endsAt: 1798028179625 },
            { kind: "work", round: 2, endsAt: 1798029683425 }, { kind: "rest", round: 2, endsAt: 1798029983425 } ] }
```

When it is sent:

- At the launch, once.
- **At once**, in the turn it happens: every change of `state` (Start,
  Pause, the end, Reset, a glass given sand after it ran out), every phase
  of a sequence that begins, the moment a rest runs out and the glass
  begins to turn, and every new glass (another length, another sequence).
- **At most once a second**, when only `held`, `endsAt` or `remainingMs`
  has changed, the last two by more than 250 ms: the glass turned over or
  laid on its side (the clock stops, and goes on later with another end),
  sand poured in with **+ Sand** (the end moves at every frame). The second
  counts from the last `session` of any kind. What is held back is sent
  when the second is up; the last word always comes.
- **As the page goes away** (hidden, closing, or `wentAway()`): whatever
  was held back, at once.
- Never otherwise. A glass that runs undisturbed sends nothing between its
  start and its end.

What the shell may assume:

- Each `session` is the whole truth as of its `at` and replaces the one
  before it. Nothing is a difference from an earlier message.
- A number in `endsAt` is the page's own clock: the page finds the end at
  that time to the millisecond, unless it is told otherwise first. The
  page keeps time by the phone's clock, so a clock set by hand moves when
  the glass ends, to the same `endsAt`.
- While the page does not run (the phone locked, the app in the
  background) nothing changes these times. The page's last word before
  that is the one that holds.
- `held: true` means the page itself does not know the end: a glass on its
  side stays so, its time standing still, for as long as it lies there.
  Nothing should be scheduled for it. A glass being made new is held for
  about a second; what comes of it, a glass that waits or one that runs,
  is told next. The same goes for `paused`, `idle`
  and `done`.
- A sequence's own turn, when somebody watches it, takes as long as it
  takes to draw: the work after it may begin a little later than `phases`
  said, and a new `session` then says so.

### 4.2 `buzz`: a haptic

With the handler there, the page plays no haptics itself: no
`navigator.vibrate`, and none of the switches it lays over its controls in
a browser on an iPhone. Each tap it would have played is asked of the
shell.

| Field | Type | |
|---|---|---|
| `pattern` | array of numbers | lengths in ms: on, off, on, ... as `navigator.vibrate` takes them. One, three or five numbers |
| `endAt` | number, or left out | only in the buzz for the end of a glass: that end's time |

The patterns in use today: a single length from 4 to 30 (the longer, the
heavier: 8 is a tap on a control, 10 Start and Pause, 14 a turn begun, 22
a turn landed, 30 a refusal such as "The glass is full"); `[8, 40, 18]`,
the glass cracked; `[10, 60, 10]`, a crack mended; and
`[16, 110, 16, 110, 42]`, the end of a glass. How each feels is the
shell's to decide.

When it is sent: whenever the page would tick, and only with **Haptics**
on in Tune (the page tests its own setting; the shell need not). At most
one in any 50 ms: one asked for sooner is dropped, not kept for later (a
tick that comes late is worse than none). The end's buzz is never dropped.

What the shell may assume: a `buzz` asks for one haptic now. It needs no
answer. One with `endAt` is the end of a glass: a shell that has signalled
that same end itself (5.5) may leave it out.

### 4.3 `look`: light or dark

| Field | Type | |
|---|---|---|
| `look` | string | `"dark"` or `"light"`: the look the page is in |
| `background` | string | the page's colour as `#rrggbb`: `"#0b0c0e"` dark, `"#f3f0ea"` light |

Sent at the launch, and once at each change: the moon button, Tune's choice,
the system's own setting where the page follows it (*Match phone*), also one
that changed while the page was away. Never twice for the same look.

What the shell may assume: the page paints the whole screen, the safe
areas too. `look` is for what the shell itself draws around or over it:
the status bar's ink, and the colour behind the web view.

### 4.4 `settings`: the settings, for the shell to keep

| Field | Type | |
|---|---|---|
| `json` | string | the settings as the page wrote them to its own storage: the JSON text of one object, about 1 KB |

The keys are the records of `app/settings.js`: 51 of them in 1.26.0, the
last `hintTips`, the page's own note that the first launch's tips were
shown; 52 in 1.27.0, the last `aware`, the awareness themes' card that is
chosen; 54 in 1.28.0, the last two `hintMatch` and `hintAwake`, the page's own
notes that two sentences were said ([Architecture](../architecture.md) lists
them). The shell keeps the text and hands it back, unchanged, as
`HourglassNative.settings` at the next launch (section 3), where the page uses
it if it has lost its own. The shell may read a key from it (today's reads
`chime`, `muted`, `volume` and `bowlLevel`, to know whether the bowl would be
heard; *Silent* under *When time is up* is `chime` false, or a `bowlLevel` of
0); it never changes it, and it never writes the page's storage.

When it is sent: after a save that was written to the page's storage, and
only then (a save the storage refused is not told, so the shell's copy
stays the last that was written). The first at once; after that at most
one a second, always the latest text (a slider saves at every step). As
the page goes away, or loads itself again (4.5), what was held back is
sent at once. The same text is
not sent twice in one load of the page; a page that loads again sends it
again (4.5).

What the shell may assume: the last `settings` it received is what the
page will start with at its next launch, from its own storage or, if that
was lost, from the shell.

### 4.5 The page loads itself again

The page calls `location.reload()` in two places, each at something the
person did, the running glass saved first:

- the button that builds another shape in Tune's Glass tab (**Use Lozenge**,
  by the shape's name);
- **Try again** in Sand engine, after a start of Real sand that failed.

(To 1.27.0 there was a third, another **Grain** in Tune.)

Before it does, the page sends what it held back of the `session` and the
`settings` (from 1.26.1), in the turn of the tap. The load begins 320 ms
later, when the glass has faded: the shell has that long to put the new
text into the native mode object.

The web view may load it again too (after its process has ended, for
one). For the shell every load is a launch inside one run of the app:

- The reload must be allowed: a navigation policy that lets only the first
  load through would refuse it. Refused, the page shows its glass again 5 s
  later and asks the person to close the app and open it again.
- `sessionStorage` must live through it: the page keeps a note there
  (`hourglass.openNow`) of the sheet to open again.
- The native mode object must be there again, with the latest `settings`
  (section 3).
- `window.Hourglass.shell` is gone until the new page has started. The
  guard of section 5 covers that.
- The launch's messages come again: the `look`, the `session` (a running
  glass has the end it had), and the `settings`, with the very text sent
  before it if nothing changed.

## 5. Shell to page: the calls

Five functions on `window.Hourglass.shell`, which exists only where the
handler does. The shell calls them with `evaluateJavaScript`. The page may
not have started (a file missing from the bundle, a call that comes too
soon), so every call is guarded:

```js
window.Hourglass && window.Hourglass.shell ? window.Hourglass.shell.cameBack() : null
```

Each returns `true` when it was taken, `false` when what it was given was
refused; the guard gives `null` where there is no page to call. None
throws for a bad argument. Each may be called twice, or when there is
nothing for it to do: nothing breaks. They may be called from the launch's
`session` message on.

### 5.1 `wentAway()`

The app has left the screen. The page does what it does when the browser
tells it that it is hidden: the clock is brought up to the moment, a turn
under way is set down, a hand on the glass lets go, the sound is set to
run without the page, the running glass is saved, and the shell is sent
the session's and the settings' last word (4.1, 4.4). Those messages are
posted before the call returns.

Call it when the app goes to the background. The page listens to the
browser's own event too (`visibilitychange`); the call is for where that
event comes late or not at all, and both together do no harm.

### 5.2 `cameBack()`

The app is on the screen again. The page does what it does when the browser
tells it that it is shown: the clock catches up (an end that passed meanwhile
is found now), the phone's light or dark setting is looked at again where the
page follows it (*Match phone*), the screen is kept awake again, and the sound
is asked to run again.

Call it when the app becomes active. If an end was signalled while it was
away, call `endSignalled` first (5.5).

### 5.3 `interruptionEnded()`

A call, an alarm or another app's sound has ended. The page asks its sound
engine to run again; the sound comes in by itself once it does. Nothing
else is done.

Call it when the system says that an interruption of the sound has ended.
The shell only listens for that: the sound's session stays the page's own
(section 6).

### 5.4 `quickAction(durationMs)`

A Home Screen quick action, with the app already open.

| Argument | Type | |
|---|---|---|
| `durationMs` | number | the glass's length in ms, 10,000 to 5,999,000 (10 s to 99:59) |

The page makes a new plain glass of that length (no rest, no rounds, no
pattern), the length rounded to a whole second, and leaves it waiting for
**Start**, whatever the glass was
doing: what a launch at `./?t=<seconds>` gives, which is how a quick
action opens the app when it is not running. Anything but a number in
that range is refused, and the glass is left as it is. The shell takes `null`
or an error in answer to this call to mean that no page runs, and loads the
page at `./?t=<seconds>` instead.

### 5.5 `endSignalled(at)`

The end of the glass was signalled by the shell already: a notification
rang while the phone was locked. The page then stays silent for that end.

| Argument | Type | |
|---|---|---|
| `at` | number | the end that was signalled: the `endsAt` of the `session` it was scheduled from |

The page takes `at` and the end it finds to be the same end when they are
within 2 s of each other. For that end, and no other:

- if the page has not found the end yet (the usual case: the page did not
  run while the phone was locked), then, when it does, the glass is `done` as
  ever, but the page asks for no bowl, begins no rings (**3 times** or **Until
  a tap** under Tune's **When time is up**) and sends no `buzz`;
- if the page has found it already (it ran once more before the call
  came), the bowl it asked for is stopped, a bowl still to ring because
  the sound was stopped is not rung, and the rings are ended. The end's
  `buzz` has been sent by then: it carries `endAt`, so the shell can leave
  it out.

The call may come before or after the page finds the end; both are
allowed for, because on a return the page may run before the shell's call
reaches it. An end other than the one named rings as ever. A value that
is no number, not above 0, or more than 2 s in the future is refused: an
end cannot be spoken for in advance, since the glass may yet be paused,
turned or given sand, and a word that held then would leave its end
silent. Within the last 2 s the call is taken, and a page that still runs
then finds that end in silence (5.6).

### 5.6 A locked phone, step by step

1. The glass runs. The last `session` says `running`, `endsAt` E.
2. The app goes to the background. The shell calls `wentAway()`, takes the
   last `session` it has, and schedules a notification for E (and one for
   each earlier entry of `phases`). For a `session` that is paused, held,
   idle or done it schedules nothing.
3. The page stops. At E the system delivers the notification.
4. The person comes back after E. The shell calls `endSignalled(E)`, then
   `cameBack()`. The page finds the end: `session` `done`, no bowl, no
   buzz.
5. Or the person comes back before E. The shell takes its notifications
   back and calls `cameBack()`. The glass runs on, and rings its own bowl
   at E.

**This holds only where the page stops in the background** (step 3). A page
that is hidden and still runs finds the end itself, at E: it asks for its
bowl, begins its rings and sends the end's `buzz`. That is so in the few
seconds before the system stops the app, and for as long as a shell keeps
it running (background audio, for one). A notification at E would then be
a second signal for the same end. So a shell that is itself still running
as E comes, with the page alive, chooses one of the two:

- **The page signals.** The shell takes its notification for E back (or,
  if it means to keep the page running, schedules none) and leaves the end
  to the page.
- **The shell signals.** It keeps its notification and calls
  `endSignalled(E)` in the last 2 s before E, not sooner (sooner is
  refused). The page is then silent for that end.

Today's shell takes the second. It does not keep the app running, but the
page may run on for some seconds. If the shell still runs then, it calls
`endSignalled(E)` one second before E and leaves its notification up, also if
the person comes back within that second. On a return within the second after
E it leaves it up too, for it may still be on its way.

For the earlier ends in `phases` there is only the first way: the page
rings its soft bowl at each phase's end that it finds as it happens, and
no call silences that. A shell that keeps the page running schedules
nothing for them. A shell whose page was stopped before E does as the
steps say, though the page may have run on for some seconds. Today's shell
schedules the phase ends when the app goes away. One that falls in the few
seconds in which the page still runs may have both its soft bowl and its
notification.

## 6. What is not in the contract yet

Said plainly, so that nobody builds on it:

- **The note of a page that could not start names nobody to write to.**
  The support address is to be added to its words once there is one: the
  place is marked `SUPPORT ADDRESS` in `app.js`'s `updating()` and in the
  last lines of `index.html`, which hold the same words.
- **Only the wordings of section 3 follow from the native mode object**, and
  two more: *Silent*'s note in Tune, which names the notification beside the
  bowl, and the paragraph on the screen in How it works, which ends with the
  notification. The rows about motion, about headphones and about Zen read as
  in a browser.
- **Only the end of the glass can be signalled.** A phase end of a
  sequence that the shell signalled is not told to the page: back within
  10 s of it, the page still rings its soft bowl.
- **Rings stay the page's.** A bowl that rings again (**3 times**, **Until a
  tap**) is rung only by the page, in view. The shell signals an end once.
- **Keeping the screen awake** is the page's own wake lock. There is no
  message for it.
- **No word from the page that it has started, or could not.** The first
  `session` is the nearest thing; a page that could not start sends
  nothing.
- **No request to the shell for a reload**, for a sound that will not come
  back. (The page's own reloads are in 4.5.)
- **The running glass is not kept by the shell.** `session` is for
  scheduling, not for bringing a glass back: that is the page's own saved
  session.
- **Motion, its permission, and the sound's audio session** are the page's
  alone.
- **One platform.** `platform` is `"ios"`; nothing reads it yet.

### What the page asks of the web view

No message carries these. A shell that leaves one out has a page with
something dead in it, and no word of it:

- **The engine's modules are served as JavaScript.** The files that end in
  `.mjs` (`realsand/`) are ES modules: they load only under a JavaScript
  content type, `text/javascript`. Under any other Real sand never starts;
  the classic sand runs, Sand engine says that the sand engine could not
  be loaded, and after three launches the page no longer asks for it until
  the person taps **Try again** there.
- **The page's own reloads are allowed**, and `sessionStorage` lives
  through them (4.5).
- **The one outside link opens in the system browser.** It is the source's
  address in the About sheet, an `https:` link with `target="_blank"`. A web
  view opens no new window by itself: the shell is asked for one
  (`WKUIDelegate`), opens the address in the system browser and gives no
  window. The page never leaves the app.
- **The safe areas, whenever they come.** The page lays its glass out
  between the bars. The bars keep clear of the safe areas
  (`env(safe-area-inset-*)`) by the style sheet alone. A web view may give
  the page those areas only after its first frame, and no event comes with
  them. From 1.26.1 the page watches them itself: it watches the border box
  of the element `#safe`, whose padding is the safe areas, and measures
  the glass again when they change. The shell sends nothing for it, and need
  only let the web view fill the screen. To 1.26.0 the page measured again
  only at a `resize`, and the glass lay over the clock and behind the panel:
  a store build must carry web release 1.26.1 or later (#145).

## 7. What only a phone can show

The page's half is tried against a stub in a desktop browser's engine.
These are open until a shell runs on a phone:

- whether the messages `wentAway()` posts reach the shell before the page
  stops, and in what order the shell sees them and the call's result;
- whether the web view sends `visibilitychange` at all, and whether
  `cameBack()` and `interruptionEnded()` bring the sound back without a
  touch;
- how long the page runs on after the app has gone to the background, and
  whether its bowl is heard there (5.6);
- how each `buzz` should feel;
- whether the first frame is in the right look;
- whether closing the app and opening it again, as the note of a page that
  could not start asks, loads the page afresh: an app that only went to the
  background keeps its web view, and the page with it.

## 8. Where it is

- `app.js`, section "The bridge": `nativeMode()`, `bundled()`,
  `shellPort`, `tell()`,
  `tellSession()`, `tellBuzz()`, `tellLook()`, `tellSettings()`,
  `endSignalled()`, `shellFlush()`. The hooks: `saveSession()` and
  `tickClock()` (the session), `buzz()`, `showLook()`, the store's
  `onsave` (`app/settings.js`), `finish()` (an end already signalled) and
  `comeOrGo()` (hidden and shown). The calls are at the foot of the file,
  with the handle.
- `index.html`: `keptSettings()`, in the first script of its head, puts the
  settings the shell kept back. `loadAgain()` in `app.js` sends what is
  held back before the page loads itself again, and `safeMoved()` measures
  the glass again when the safe areas change.
- What asks `bundled()`: `versionLine()`, *Silent*'s note (`#rings-note`) and
  the end of How it works' paragraph on the screen (`#how-screen`), the
  pre-flight's `updating()`, the worker's registration, and for the sand
  engine's view `engineWord()`, `engineAgain()` and `loadAgain()` (the page's
  own reload), in `app.js`; the last lines of `index.html` have a test of
  their own.
- `tools/test/app-bridge.test.js`: the stub and the checks, each with a
  copy of the page that must fail it; its `reload` group is the page's own
  reload with a save held back, and its `tips` group a new install in the
  shell, where the first launch's tips show.
- `tools/test/app-bundled.test.js`: the version line, the note, the worker
  and the sand engine's view with the native mode object stubbed, and
  without it, a reload that is refused, and the settings that come back;
  `tools/test/check-shell.test.js` holds the three tests of the object to
  the same answers (`tools/test/lib/native-table.js` is the table they are
  tried on). The safe areas that come late are the group `SAFE` of
  `tools/test/app-mode.test.js`.
