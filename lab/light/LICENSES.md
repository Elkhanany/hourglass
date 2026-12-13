# Licences of the light lab

Everything here is this project's, under GPL-3.0-or-later: the light engine (`engine/`), the still
renderer (`stills.html`, `stills.mjs`, `still-scene.mjs`, `png.mjs`, the scenes in `scenes/`,
their numbers in `baselines/` and their sand layers' fingerprints in `sand.json`), the web host
(`host-web.mjs`) and the phone test page (`index.html`, `test.mjs`, `test.css`, `test-gpu.mjs`,
`measure.mjs`, `probe-baseline.json`). So is the sand3d trial's frame-rate page
(`sand3d-fps.html`, `sand3d-fps.mjs`), which runs Real sand and the light as the test page does.

The test page runs Real sand from `../../realsand/`, whose solver and shaders derive from Smoosh
(MIT) and EA's PB-MPM (BSD-3-Clause); those licences, file by file, with the full texts, are in
`../../realsand/LICENSES.md`. The page and the still renderer read the glass's shapes from
`../../glass/shapes.js` (ours).

`tools/test/check-licences.test.js` walks this folder: a file here that states its licence must
say GPL-3.0-or-later. Its table, `realsand/LICENSES.md`, names none of these files (a file the app
ships, so a row for one here would need a release, and none derives from another project's work);
until the light engine moves out of `lab/`, this notice is kept by hand.
