# The light engine: step 1 as built

The light engine (`lab/light/engine/`) lights a small room, the glass and its frame by one sun (the
light look) or one moon (the dark look), and draws Real sand's grains through the glass in one
composite. Step 1 is a lab: the engine, a still renderer with 23 stills for the owner's two sheets,
and a phone test page that measures what the engine costs beside Real sand. Nothing of it is in
the app yet. This file says what step 1 built where it differs from or adds to the plan, how the
stills are drawn again, and what the checks hold. Where it and the code disagree, the code is right.

## 1. Where things are

| Path | What |
|---|---|
| `lab/light/engine/` | the engine: `light.mjs` (the API), `scene.mjs` (the room, the sun path, the light states), `pose.js` and `profile.js` (pure, dual form), `wgsl/` (the passes) |
| `lab/light/stills.html`, `stills.mjs`, `still-scene.mjs`, `png.mjs` | the still renderer (a Worker), a still's schema and metrics |
| `lab/light/scenes/`, `baselines/`, `sand.json` | the stills' scenes, their metrics' baselines, their sand layers' fingerprints |
| `lab/light/host-web.mjs` | the web host: the window's size and pixels, the canvases, the light's sand layer as Real sand's target, the fenced encode, the frames, the sunlit sand's look (step 2's app adapter starts from it) |
| `lab/light/index.html`, `test.mjs`, `measure.mjs`, `test-gpu.mjs` | the phone test page, on the web host |
| `tools/light-stills.js` | draws the stills, checks them against their baselines, lays out the sheets |
| `tools/test/light-unit.test.js`, `light-page.test.js` | Node checks (CI) |
| `tools/test/light-gpu.test.js`, `light-page-smoke.test.js` | SwiftShader checks, by hand, one browser at a time |

## 2. The API as built

The plan's API (B.2), with what step 1 added:

```
createLight({ device, format, features, onError, sandFormat, quality: { optics, precision } }) -> Promise<light>
    quality: the start set's composite at the host's first optics (B.2 "Start"); its env and caustics
    come with the first setQuality at those optics, after the first frame. sandFormat: the sand
    layer's format, Real sand's canvas format (left out: the target's when it is 8-bit, else rgba8unorm)
light.setGlass(geo, profile)          or a glass record (profile.js glassRecord)
light.setSize({ w, h, dpr, cellPx, sand })   cellPx: CSS px a cell (the sand layer at the size Real
    sand's canvas would have); sand: { w, h } forces the layer's size (the stills' snapshots)
light.setInputs({ ..., sandColor, glow, dither })   the sand's mean colour and glow; dither on or off
light.encode(enc, target, pose, { now, sandMoved, slices, tile })   tile: the target is a band of a
    larger frame (the stills draw in bands)
light.bench(enc, target, job, opts)    the test page's bursts: 'composite', 'bake', 'bake-slice',
    'shadow', 'caustic-slice'
light.inspect()                        read only, for tests and the still renderer: the caustics' sums
    and textures, per light set the caustics' state (made, the newer texture, the atlas's frame),
    the glass's record. No host reads the light's own fields (light-unit holds it).
light.sandLight(pose)                  also gives eye (the camera's direction in the glass's frame)
```

A light state gained `windowSeen`: how much brighter the window looks in a reflection than its sky
lights the room (the sun's 6, the moon's 8), as a photograph's window does; the look fade mixes it.

`sandLight`'s key and eye are both turned into the glass's frame (the grid's axes) by the glass's
angle, as `pose.js` turns the room into the glass (light-unit holds it at seven angles against
`pose.js`'s own turn). Until step 1's review the eye was turned the other way; nothing drew with it.

## 3. Choices made in step 1 (for the plan)

- **The front walls are applied in linear light**, and stay so: the two sheets the owner is judging
  were drawn so. B.2 [M6] asks for the front walls to be applied "as today's front glass layer is",
  the browser's "over" in sRGB-encoded space. The composite (`frontWalls`) multiplies what they let
  through and adds their own light in the display's linear light: an encoded add makes a haze of any
  faint reflection (a reflection of 0.02 is 0.15 encoded), and the multiply goes with it. So the sand
  seen through the walls is lighter than today's, the more so the less the walls let through. Through
  the middle of the glass, where the walls are met head on and let through about 0.92, about 5 levels:
  an encoded 0.50 gives 0.481 where today's front layer gives 0.460 (10 levels at the brightest sand,
  0.90: 0.867 against 0.828). Toward the glass's sides the walls are seen obliquely and let through
  less (Schlick's reflection is about 0.16 a surface at 70 degrees); through 0.6, up to about 45
  levels: an encoded 0.90 gives 0.717 where today's gives 0.540. Measured by light-gpu's tone case
  (its front walls' 15 cases: encoded 0.1 to 0.9 through 0.6, 0.85 and 0.92; the engine within
  0.00004 level of the rule; its control prints the worst against today's, 45.1 levels), three runs
  at 262bd20 on SwiftShader, the same each time. The other way, multiplying in encoded space and
  adding only the reflections in linear light, would change every still's glass and need every
  baseline and both sheets drawn again.
- **Step 2's caustics follow the outer reflections.** At step 2's optics (`OPTICS_LEVELS.step2`) the
  photons follow the glass's outer reflections too (`wgsl/caustics.mjs`), where B.7 puts reflection
  caustics in step 3. To decide before step 2's exit, which is held to baselines drawn so.
- **The checks' lists.** `check-licences` walks `lab/light/` with a check of its own (not a DIRS line:
  that table is `realsand/LICENSES.md`, which the app ships); `run-all` runs light-gpu only when its
  filter names "light-gpu", the smoke when it names "light". B.6 asks for app-regression's and
  app-upgrade's lab rule to cover `lab/light/index.html`; they still visit only `lab/sand/` (B.8 keeps
  them untouched in step 1).
- **The test page draws the sand sunlit**, as the app does by default: the grains in the light's sand
  layer lit by the light's own `sandLight`, the sand alone by the app's key, through Real sand's lit
  shading and its relief passes every frame. Its tone table is made from the page's palette (the app's
  is the classic sand's, which the page does not load: the cost is the same). `?sandlight=0` draws
  them unlit; the summary says which.

## 4. The stills: their inputs, and drawing them again

**The sand layers.** The stills draw Real sand's own picture: ten snapshots of the app (A1), each a
premultiplied RGBA PNG of 927 x 2028 texels in the glass's frame with a JSON of how it was made. They
never enter the tree (they are the app's own frames, not the owner's picture, but the plan keeps them
out); they are kept in the light work's private folder, `light/s1/sand/`, with A1's harness
(`light/s1/a1-tools/`) and its key-hold patch (`light/s1/a1-patch/`). That folder can be cleared:
where a durable private copy lives is open. `lab/light/sand.json` holds each layer's sha256 and size; `tools/light-stills.js render`
refuses a layer that is not byte for byte that one (`--any-sand` draws it all the same, for a trial),
and each still's metrics name the layer's sha256, as does each of the 50 baselines of a still drawn
from a layer (light-unit holds them to `sand.json`), so `check` tells a changed input from a changed
engine: a drawing from another layer is out of its baseline, even where its picture is the same (one
drawn from `sahara-light.png` written again with a comment added, the same pixels: out on that line
alone), and so is one whose baseline names no layer.

**Making the layers again** (only if they are lost; a layer made again is not byte for byte the same,
so the stills' baselines must be drawn again with it, and `sand.json` written anew):

- the app in SwiftShader with Real sand in `?offscreen=1`, the classic shape, 393 x 852 CSS px at DPR 3,
  walnut, the frame on, Grain classic, a 5-minute glass;
- a session saved paused at 45 % elapsed, so the app's own `restoreSession` fast-forwards the classic
  sand before Real sand adopts it; then 0.5 s of sand time (30 frames), and the frame drawn then;
- the variants are the same points drawn again with one thing changed (the dark look's tables, the Soft
  row, the key held at angle + base by a harness-only patch of `_litLook`), from the frame's own relief
  state: sahara light, dark and soft; lean 30 degrees with the app's key (angle + tilt) and the held one
  (angle + base); mid-Flip at 90 degrees; moonstone and rose quartz (with layers), light and dark;
- each read from the GPU texture in the frame it was drawn (premultiplied), not from the 2-D canvas.

**Drawing the stills** (each browser run under the machine's exclusive lock; `<sand>` the layers'
folder, `<out>` a folder outside the tree):

```
node tools/light-stills.js render --sand <sand> --out <out> --optics all          # the sheets' (DPR 3): 2-4 min a still
node tools/light-stills.js render --sand <sand> --out <out> --optics step2 --dpr 1  # step 2's baselines: under a minute a still
node tools/light-stills.js render --sand <sand> --out <out> --optics step2 --only 1,2,10,22   # step 2 at DPR 3
node tools/light-stills.js check  --out <out> --optics all                       # and --optics step2 [--dpr 1]; --rebase
node tools/light-stills.js bar    --out <out>                                    # today's bars, for still 22
node tools/light-stills.js sheets --out <out> --sheets <dir outside the tree> --ref <the owner's picture>
```

**The baselines** (`lab/light/baselines/<scene>.<level>.dpr<d>.json`): the 23 stills at every optic
(DPR 3, the sheets') and at step 2's subset (DPR 1); step 2's at DPR 3 too for stills 1, 2, 10 and 22
(DPR 3 is where the glass's faceting showed and the edge rule covers three rows); the probes (no files)
at both levels. A drawing is held to its baseline by `still-scene.mjs compareMetrics` (`TOLERANCE`):
each region's colour (CIEDE2000), pixels, the shadow, the caustics' atlas, the silhouette, the edge
rows and NaN; where the baseline has them, the dark gradient (B.9: the median 16 px block's spread of
luma at least 0.3 level, so the dither is there, and no run of one colour longer than 24 device px
down a column of the room, so no band; held for the moonlit stills 2, 4, 6 and 7 at both levels and in
step 2's DPR 3 baselines, and in any baseline drawn again from now on); and the sand layer, where the
drawing names one (A3's drawings, made before the tool named layers, and the probes' synthetic sand
name none and are held without it). The 38 baselines A3 wrote before then were given their layer's
name, sha256 and size from `sand.json` afterwards, with no redraw: those are the layers they were drawn
from (`light/s1/sand/`, made on 30 November and unchanged since; A3 drew from it on 1 December).

## 5. The checks

| Check | Runs | Holds |
|---|---|---|
| light-unit | Node, CI | the tables against gl.js, the frame, the scene and light states, the sun path, pose.js against applyBody, no DOM in the engine (nor the global object), the API on a stand-in device (labels, every object made inside its error scopes, encode records only, the fence, destroy), sandLight, the optics' scheduling, the WGSL's size and reserved words, the hosts' use of the API, the stills' schema and metrics, the tool |
| light-page | Node, CI | the test page's arithmetic: rhythm, bursts, the heat guard, the long run's schedule and clock (each phase ends on a whole minute: no minute of one frame, the bar at most minute 29 of 30), cold and warm, the pose, where the grains go, the sunlit sand's look and table, the probe, the results and summary; a burst's target within the device's largest texture (and test.mjs sizing every burst through it); what the page says (where it is open, the browser, the sections still to do and where the rest is done, the measures that failed, a window too large for 3x, a mix of old and new files, the results kept from earlier opens, one record an open, three at most, and their Copy, what to do when it cannot measure, from the Home Screen too, a device lost by itself and the measure it dropped, a measure that failed and what to do then, a rebuild that failed, the top's guide by where it is open, section 7's note once there are results not yet copied); section 3's rows (a measure not reached says so, never "null"); the long run's record (in localStorage under its open's key, with a Web Lock while it runs: a run cut short is said at the next open, another tab's run is not; a record kept mid-run says the run was under way) and its hidden time; the top's order (Measure and Copy results on the first screen; an earlier open's text box only when its Copy failed; a loss brings the top into view); Copy results of a full run under 40,000 characters, its log keeping the start's lines (the heat guard one line a segment); its styles (a hidden element stays hidden, a section the window's height); the stamps (every page file of one build, and their hash kept beside PAGE_BUILD) |
| light-gpu | SwiftShader, by hand | the kernels (lathe, blend, window, shadow, bend, trace, caustics, tone), whole frames, the optics, depth, the still renderer, the probes against their baselines, the order of stills in a Worker |
| light-page-smoke | SwiftShader, by hand | every section of the page in `?quick=1`, the grains in the light's layer and sunlit, every field filled, the probe against its baseline; the buttons before the start; the busy bar and Stop (the sand put back), Lose the device's bar; the quick run's minutes; a GPU error no scope catches in the results; the device lost by itself in the long run, in a measure of section 3, in Lose the device's rebuild and at the long run's wake lock (the measure dropped, the page at rest and saying what to do); the results kept across reloads, offered and marked copied (an earlier open's box hidden after its Copy, the top's buttons on the first screen); section 5 after Lose the device; a page that did not start, whose files are of two builds, open in two tabs, without storage, or with a file that did not load; the top's guide on a computer; section 7's note after new measures, and its line on a measure that failed; Costs stopped at the bake slice (no row "null"); the page hidden during the thirty minutes (its hidden time in the summary); after a loss with earlier results offered, the top in view with their Copy and Copy results; the graphics not back after Lose the device; a long run cut short by closing its page or by a reload, said at the next open, and another tab's run under way left alone |
| light-stills check | Node, on drawn stills | the 23 stills against their baselines |

Each check has a control: a copy that breaks its rule must fail it. Several of light-unit's are copies
of `light.mjs` broken one way (`brokenEngine`); each runs on its own, so one whose edit no longer
applies to `light.mjs` (the line it breaks was changed) is one failed check that names it, and the
rest of the suite still runs. light-unit's no-DOM lint reads code only (comments, strings, regular
expressions and a template literal's text are not code; its `${ }` is) and in the classic pieces
`pose.js` and `profile.js` holds their `root`, `arguments[0]`, `this` and their wrapper as the global
object too, but `root.HourglassLight`. light-gpu's tone case holds the dither at its full strength:
its dark ramp's runs of one value average 2.2 px (2.5 allowed; at half strength 4.3, its control).

## 6. The stamps

Three stamps tell which code a phone ran, and the test page says when its files are not of one build:

| Stamp | Where | Raised |
|---|---|---|
| Real sand's build | `realsand/build.mjs` `BUILD` | whenever the engine's code changes (docs/testing.md); `test.mjs` names the build it was written for (`BUILD_EXPECTED`) |
| the light's build | `lab/light/engine/light.mjs` `LIGHT_BUILD` | with the engine's optics; the probe's baseline (`probe-baseline.json`) is one light build's |
| the page's build | `lab/light/measure.mjs` `PAGE_BUILD` | whenever any of the page's own files changes (below) |

**The page's build.** The page is six files a browser can cache apart: `index.html`, `test.css`,
`test.mjs`, `measure.mjs`, `test-gpu.mjs` and `host-web.mjs` (GitHub Pages serves each with 10
minutes of cache, so a reload soon after a new version can run old files under new ones). Each
carries the stamp: `index.html`'s `light-test-build` meta (with the light's), `test.css`'s
`--page-build`, `measure.mjs`'s `PAGE_BUILD`, and the `PAGE_BUILD` that `test.mjs`, `test-gpu.mjs`
and `host-web.mjs` each have. The page compares them all and, should one differ, says "A mix of old
and new files: wait 10 minutes, then reload." (from the Home Screen, "close the app and open it
again"), and its results say which. So whenever any of the six changes from a version that has gone
live, even by a word or a comment, `PAGE_BUILD` is raised by one in all of them at once. light-page keeps
a hash of the six files beside the build (`PAGE_FILES`) and fails when they change and the build does
not; it prints their new hash, to be written there once the build is raised (while a raised build has
not gone live yet, a further change of it needs only the hash written again). The results kept for
later opens are offered only to the same build, and the first open of a new build is cold. When a new
page build goes live, the owner waits 10 minutes before opening it.

## 7. Trial: the sand as a 3D body

A lab trial, off unless a quality asks for it (`setQuality({ ..., sand3d: { tiltDeg } })`; the stills
take it as `quality.sand3d` in a scene or `--set`). Off, every pipeline's WGSL is byte for byte what
it was, the occupancy buffer has its old size, and no pass is added: the baselines, the tests and
the phone test page are as before. The code is `lab/light/engine/wgsl/sand3d.mjs`; `light.mjs` only
switches it in.

Today the sand is a card at z = 0 of the glass: Real sand's 2D slice, lit as a flat layer. The trial
draws a body that fills the bore instead, from the same slice:

- **The column table** (a compute pass beside the occupancy's, at the same times, or when the
  gravity changes): per bulb and per column across the sand's gravity (256 columns), the top of the
  bed, walked from the bulb's far end: the highest point under which a trailing 2-cell window is
  still 70 % sand (a thin trail of grains up a wall is not bed). Then opened (the stream standing
  on the pile and stray grains go), smoothed with three 13-column boxes, and moved up or down as a
  whole so that the smoothed bed holds what the opened one held (the volume is kept). Beside it, the
  bed's slope (a least-squares line through the columns: Real sand leaves a bed slanted for a while
  after a lean) and the profile less that slope, made symmetric about the axis (each column and its
  mirror averaged). 2 x 256 vec4f after the occupancy rows.
- **The body** is what is inside the bore and under that surface. A settled bed whose sink or
  source is the neck is a body of revolution about the vertical through the neck, so the surface is
  the symmetric profile revolved about it plus the slope (a flat surface stays flat as the glass
  leans, and a slanted bed a plane, not a bulge; the rim is level). Mid-turn the sand is pressed sideways: every cut across the glass's
  axis is a level segment of the bore, so the surface is extruded in depth; between the two, by how
  upright the gravity is in the glass (`rev: 'auto'`).
- **The composite** marches the body (a height-field march on each stretch of the camera's way in
  the bore; an opaque body ends the way). The normal is the bore's where the sand lies against the
  glass, else the surface's. The light is the room's sun or moon with a short self-shadow march (not
  on a face against the glass: it takes its light through the glass) and the room's soft light,
  relative to a face toward the eye, so that Real sand's own colour stays.
- **The grains** are made on the body, in the glass's own frame, so they do not swim as the camera
  or the glass moves: a 3D Voronoi of jittered points 0.8 cell apart (Real sand's grain as drawn at
  DPR 3), 27 cells looked at. Each grain takes one texel of the slice for its colour (the band, the
  palette and the seeds' spread at about its height and radius, a few cells in from the glass and
  under the crust), and a small light of its own: a rounded grain lit by the same light, the gap
  between grains a little darker, a small spread of tone. A second kind (jittered balls, 8 cells
  looked at) is behind a constant for comparison.
- **The stream** is a round column (radius 0.65 cell) about the vertical through the neck, from the
  neck down to the lower body, drawn where the slice has sand on the axis; it is lit round and takes
  its colour from the slice's stream.
- **The card** still draws the grains in flight away from the axis, shaded as a round thread.

What it does not do yet: the shadow map and the caustics still take the sand from the occupancy's
row discs; the body's surface follows the slice's one profile, so a crater or a pile is round about
the neck, not as the grains lie in depth; the gravity is given (`tiltDeg`), not read from Real
sand; and a grain's colour is a texel of the slice, so a band in depth is the band at the same
height in the slice.

**Its frame rate on the phone** (`lab/light/sand3d-fps.html`, a lab page, "frame-rate page 5"; the test page neither
loads nor links it). On the owner's iPhone page 3 found the light at today's quality far too slow at every size tried:
frame time = about 12 ms + 63 ms a megapixel of canvas with the flat sand, and 12.6 + 77 with the 3D sand (16 to 21 %
more), with the sand cut to one substep a frame by its pace. So whether the 3D sand costs frame rate can only be asked at
a setting where the flat sand keeps up. Page 5 climbs a short ladder of cheaper settings at small sizes, with the sand's
full 8 substeps every frame, measures the sand alone as a control, and lists what each part of the light costs.

Size k means a canvas of the window's CSS pixels times k (not the device's pixels), its CSS box unchanged, and the light
given the same (`setSize` with `dpr: k`; the light's sand layer never goes under one texel a CSS pixel, so it is the
same at every k up to 1). The page boots and idles at k 1 with today's light. The ladder, cheapest first: the light
turned down (`optics: 'core'`, `shadowSize: 256`) at k 0.6; the light turned down at k 1; today's light (`step2`, 512)
at k 1. `setQuality` merges, so each quality given is a whole object. A size or a quality changes only with the live
loop paused and nothing in flight, and is awaited.

One tap runs: the sand alone at k 1; the sand alone with the app's own sand layer (the light's `dpr` at the screen's
pixel ratio, the canvas kept); each rung as flat, 3D, 3D, flat; the sand alone again; the graphics chip's own pass times
(one frame each, by `timestamp-query`); the list of parts. A part (one drawing, once) is: the quality, a fresh fill, the
queue awaited; two frames alone, each awaited, with the light's clock 600 ms on so that the sand's occupancy is due;
the live loop to the canvas with exactly 8 substeps every drawn frame and at most 2 frames in flight, 400 ms uncounted,
then until the light has no slice left (2 s at most), then a window of 2 s whose ms a frame is (last drawn - first
drawn) / (drawn - 1); then, paused, twice T1 (one frame alone) and TN (N back to back, N = clamp(floor(300 / T1), 2,
12)). The sand alone is the same with no `light.encode` and no canvas texture. The parts list times units of
`light.bench` (the composite at today's light and turned down, flat and 3D; the shadow map; one caustic slice; the
composite in f16, with `step3`, with `debug: 1`), one a command buffer, up to 96 in a group.

The arithmetic is the page's `calc`, pure. A window is held when its ms a frame is over max(17.2, display / 0.97); with
under 3 frames drawn its ms a frame is its span over the frames drawn (two frames sent at once are not a rate). Per
drawing at a rung: win is the mean of its windows; A is the median of (TN - T1) / (N - 1), E = max(0, median T1 - A),
cost = A + E / 30; no cost under 3 rounds, with A not above 0, or over 16.7 ms with no window held. Its class is too
slow, else does not keep up when win is held, else keeps up. The 3D sand adds win3D - winFlat when both do not keep up
(by the frames drawn), else cost3D - costFlat when both have a cost (by the work alone). The large line is the first
that holds: the sand alone is too slow; the 3D sand costs frame rate (at a rung the flat sand keeps up with no window
held, and the 3D sand is too slow, or held in both windows by over 1.0 ms); the 3D sand fits in a frame; the light is
too slow (the flat sand does not keep up at any rung run); could not tell. A display at 30 a second (Low Power Mode)
gives could not tell.

What may be in flight follows from WebKit's watchdog: it ends its graphics process when a command buffer has not
completed 3 s after its commit, and the wait in the queue counts (page 3 lost the device by submitting 40 frames at
once). So nothing here queues over about 0.8 s of work. The page counts its own frames in flight; first frames go alone;
a second frame alone over 400 ms, three frames in a row over 400 ms in the live loop, or a T1 over 400 ms end the rung
as too slow, and with it the climb; a first frame over 1.5 s is "not measured", never a blame (in WebKit a pipeline's
Metal state is made at first use). No rung begins over 55 s after the tap and no item of the parts list over 80 s.
An await of the graphics with no answer for 5 s (a `setQuality` or a `setSize`: 20 s) stops the run, which says so and
asks nothing more. After a loss the page makes no call on the device or its objects, not even `destroy`. When it was lost and where the run
was (the rung, the drawing, the run, the step) are written at once; the next open makes no device for 20 s; the next
run, once, leaves out the step that stopped (the pass times; or everything past the lightest rung, and the costs, when
it stopped that early; else it ends before that step) and says so. A loss after the last rung had ended keeps the
result. Every report carries a step log (each step logged before its work), a breadcrumb left in localStorage for a tab
the system closed, and a ledger of what the page's own device was asked for. Switches: `?only=flat`, `?cost=0` (no T1
and TN, no pass times, no parts list), `?ledger=0`, `?still=1`, `?tier=N`; `?quick=1` and `?offscreen=1` for the smoke
run, with `?guards=1`, `?slow=rung,drawing,ms[,step]`, `?cap=x` and `?stall=ms`. Its suite is
`tools/test/light-sand3d-fps.test.js` (SwiftShader, the phone's queue modelled from the test's side; `docs/testing.md`).
