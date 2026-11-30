# Licences of the light test page

The page's own files here (`index.html`, `test.mjs`, `test.css`, `test-gpu.mjs`, `measure.mjs`,
and the stand-in for the light engine, `standin.mjs`) are this project's: GPL-3.0-or-later.

The page runs Real sand from `../../realsand/`, whose solver and shaders derive from Smoosh (MIT)
and EA's PB-MPM (BSD-3-Clause); those licences, file by file, with the full texts, are in
`../../realsand/LICENSES.md`. It reads the glass's shapes from `../../glass/shapes.js` (ours).

`tools/test/check-licences.test.js` does not walk this folder: its table is
`realsand/LICENSES.md`, a file the app ships, so a row for a file here would need a release.
Until the light engine moves out of `lab/`, this notice is kept by hand.
