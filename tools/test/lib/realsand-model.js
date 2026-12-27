/*
 * A model of Real sand's solver in plain JavaScript: the sand of realsand/shaders/g2p2g.wgsl,
 * gridUpdate.wgsl, spreadSplat.wgsl, spreadShift.wgsl and rescale.wgsl, point for point and pass
 * for pass, in double precision, for the tests in Node (realsand-model.test.js) and for trying a
 * material in seconds where the engine on a software graphics chip takes minutes.
 *
 * What it has: sand (model 2) with both ways of yielding (solver.mjs MATERIALS, SAND_BEFORE), its
 * packing measure and compaction, the glass's wall with Coulomb friction on the grid and on the
 * points, the clamp of a node's move, the fixed-point grid (the same truncation), the spread pass,
 * auto Hz's rescale, and the metered neck shut, or throttled with a ticket for every point. What
 * it leaves out: liquids, the load pass (yieldStep 2 and 3), the neck's gate, the beds' sums, the
 * tally (a sample is made from the points), the buckets (they only say which thread takes which
 * point). The engine's last pass of a substep also solves and splats once more into a grid
 * nothing reads; the model does not.
 *
 * It is a model, not the engine: realsand-rheology holds it to the engine (one substep from the
 * same bed on the graphics chip and here: the points part by under a hundredth of a cell and the
 * stored volume agrees), and that check is what found the engine's rotations out
 * (shaders/common.inc.wgsl rot()). Past a few substeps the two part, as any two runs of a bed of
 * grains do; what a scenario measures agrees (the heap of one bed leaned 30 degrees, here and on
 * the software graphics chip: at rest in 0.55 s and 0.55 s, its points' mean speed at its highest
 * 0.050 and 0.050 of a free fall's over a bulb, their fastest hundredth 0.293 and 0.292, 65 and
 * 64 % of the lower half of its depth moved, its steepest 10 cells left at 29.2 and 29.3 degrees).
 *
 *   const M = require('./lib/realsand-model.js');
 *   const engine = await M.engine({ material, hz, iterations, auto, gravity });   // lib/rheology.js's engine
 *   await M.build(engine, { points, pour });     // the half-run bed, settled: engine.snap
 */
'use strict';
const path = require('path');
const url = require('url');
const R = require('./rheology.js');
const ROOT = require('./paths.js').ROOT;

const FP = 1e7;                                  // the grid's fixed point (solver.mjs writeSlot word 3)
const enc = v => Math.trunc(v * FP);
const APP_G = 3300, REAL_HEIGHT_MM = 110, FLIP_S = 1.2;   // lab/sand/main.mjs: the classic sand's gravity, the glass's height, the Flip

// ---- a 2 x 2 SVD as common.inc.wgsl's (matrices row-major: a b / c d); the result in S, and compose(s1, s2) = U diag Vt in C
const S = { sx: 1, sy: 1, phi: 0, theta: 0 };
function svd(a, b, c, d) {
  const E = (a + d) * 0.5, F = (a - d) * 0.5, G = (c + b) * 0.5, H = (c - b) * 0.5;
  const Q = Math.sqrt(E * E + H * H), Rr = Math.sqrt(F * F + G * G);
  S.sx = Q + Rr; S.sy = Q - Rr;
  const a1 = (F === 0 && G === 0) ? 0 : Math.atan2(G, F), a2 = (E === 0 && H === 0) ? 0 : Math.atan2(H, E);
  S.theta = (a2 - a1) * 0.5; S.phi = (a2 + a1) * 0.5;
}
const C = { a: 1, b: 0, c: 0, d: 1 };
function compose(s1, s2) {
  const cp = Math.cos(S.phi), sp = Math.sin(S.phi), ct = Math.cos(S.theta), st = Math.sin(S.theta);
  const ua = cp * s1, ub = -sp * s2, uc = sp * s1, ud = cp * s2;
  C.a = ua * ct + ub * st; C.b = -ua * st + ub * ct; C.c = uc * ct + ud * st; C.d = -uc * st + ud * ct;
}

class Model {
  /** glass: realsand/glass.mjs buildGlass's. */
  constructor(glass) {
    this.glass = glass; this.W = glass.W; this.H = glass.H;
    const N = this.W * this.H;
    this.g0 = new Float64Array(N * 4); this.g1 = new Float64Array(N * 4);
    this.touched0 = []; this.touched1 = [];
    this.mark0 = new Uint8Array(N); this.mark1 = new Uint8Array(N);
    this.wallPress = new Float32Array(N);
    this.fw = 2 * this.W + 2; this.fine = new Int32Array(this.fw * (2 * this.H + 2)); this.fineTouched = [];
    this.n = 0; this.lastHz = null; this.clamped = 0;
  }
  /** The points from the engine's records (24 floats a point: solver.mjs PARTICLE_WORDS; a matrix's words are its columns). */
  load(data, n) {
    this.n = n;
    const f = () => new Float64Array(n);
    this.x = f(); this.y = f(); this.dx = f(); this.dy = f();
    this.F = new Float64Array(4 * n); this.D = new Float64Array(4 * n);
    this.logJp = f(); this.mass = f(); this.vol = f(); this.pad = f(); this.crowd = f(); this.seed = f(); this.liq = f();
    for (let i = 0; i < n; i++) {
      const o = i * 24;
      this.x[i] = data[o]; this.y[i] = data[o + 1]; this.dx[i] = data[o + 2]; this.dy[i] = data[o + 3];
      this.F[4 * i] = data[o + 4]; this.F[4 * i + 2] = data[o + 5]; this.F[4 * i + 1] = data[o + 6]; this.F[4 * i + 3] = data[o + 7];
      this.D[4 * i] = data[o + 8]; this.D[4 * i + 2] = data[o + 9]; this.D[4 * i + 1] = data[o + 10]; this.D[4 * i + 3] = data[o + 11];
      this.liq[i] = data[o + 12]; this.logJp[i] = data[o + 13]; this.mass[i] = data[o + 16]; this.vol[i] = data[o + 17]; this.pad[i] = data[o + 19];
      this.seed[i] = data[o + 20]; this.crowd[i] = data[o + 21];
    }
    this.lastHz = null;
  }
  /** The points as the engine's records. */
  dump() {
    const n = this.n, data = new Float32Array(n * 24);
    for (let i = 0; i < n; i++) {
      const o = i * 24;
      data[o] = this.x[i]; data[o + 1] = this.y[i]; data[o + 2] = this.dx[i]; data[o + 3] = this.dy[i];
      data[o + 4] = this.F[4 * i]; data[o + 5] = this.F[4 * i + 2]; data[o + 6] = this.F[4 * i + 1]; data[o + 7] = this.F[4 * i + 3];
      data[o + 8] = this.D[4 * i]; data[o + 9] = this.D[4 * i + 2]; data[o + 10] = this.D[4 * i + 1]; data[o + 11] = this.D[4 * i + 3];
      data[o + 12] = this.liq[i]; data[o + 13] = this.logJp[i]; data[o + 15] = 1; data[o + 16] = this.mass[i]; data[o + 17] = this.vol[i]; data[o + 18] = 2;
      data[o + 19] = this.pad[i]; data[o + 20] = this.seed[i]; data[o + 21] = this.crowd[i];
    }
    return data;
  }
  /** The glass's field at a grid point, as domain.inc.wgsl samples it: into snx, sny (the way in) and sd (how far inside). */
  sdf(px, py) {
    const W = this.W, H = this.H, f = this.glass.field;
    let qx = px - 0.5, qy = py - 0.5;
    qx = qx < 0 ? 0 : (qx > W - 1.001 ? W - 1.001 : qx); qy = qy < 0 ? 0 : (qy > H - 1.001 ? H - 1.001 : qy);
    const ix = Math.floor(qx), iy = Math.floor(qy), tx = qx - ix, ty = qy - iy;
    const hx = ix + 1 < W ? ix + 1 : W - 1, hy = iy + 1 < H ? iy + 1 : H - 1;
    const a = (iy * W + ix) * 4, b = (iy * W + hx) * 4, c = (hy * W + ix) * 4, d = (hy * W + hx) * 4;
    const w00 = (1 - tx) * (1 - ty), w10 = tx * (1 - ty), w01 = (1 - tx) * ty, w11 = tx * ty;
    this.snx = f[a] * w00 + f[b] * w10 + f[c] * w01 + f[d] * w11;
    this.sny = f[a + 1] * w00 + f[b + 1] * w10 + f[c + 1] * w01 + f[d + 1] * w11;
    this.sd = f[a + 2] * w00 + f[b + 2] * w10 + f[c + 2] * w01 + f[d + 2] * w11;
  }

  /**
   * One substep, as solver.mjs run() encodes it. set: { hz, iterations, maxStep, coriolis, material };
   * f: the field { gravity [x, y] cells/s^2 (the grid's frame), omega, alpha, cor }; neck: null (open,
   * as the lab's), or { vcap }: the metered neck, shut at 0, else the throttle at vcap cells/s with a
   * ticket for every point.
   */
  substep(set, f, neck) {
    const its = set.iterations;
    if (this.lastHz && this.lastHz !== set.hz) this.rescale(set, f);
    this.lastHz = set.hz;
    let src = this.g0, dst = this.g1, ts = this.touched0, td = this.touched1, ms = this.mark0, md = this.mark1;
    for (let it = 0; it < its; it++) {
      if (it) this.gridUpdate(src, ts, set, neck, it);
      for (let k = 0; k < td.length; k++) { const a = td[k] * 4; dst[a] = 0; dst[a + 1] = 0; dst[a + 2] = 0; dst[a + 3] = 0; md[td[k]] = 0; }
      td.length = 0;
      this.g2p2g(src, dst, td, md, set, f, neck, it);
      let t = src; src = dst; dst = t; t = ts; ts = td; td = t; t = ms; ms = md; md = t;
    }
    this.g0 = src; this.g1 = dst; this.touched0 = ts; this.touched1 = td; this.mark0 = ms; this.mark1 = md;
    if (set.material.spread) this.spread(set, neck);
  }

  /** rescale.wgsl: the points' steps and gradients to a new rate, and sand's elastic strain when the rate rises. */
  rescale(set, f) {
    const r = this.lastHz / set.hz, dt = 1 / set.hz, pdt = 1 / this.lastHz, n = this.n, rr = Math.min(r, 1);
    for (let i = 0; i < n; i++) {
      this.dx[i] = this.dx[i] * r + f.gravity[0] * dt * (dt - pdt); this.dy[i] = this.dy[i] * r + f.gravity[1] * dt * (dt - pdt);
      this.D[4 * i] *= r; this.D[4 * i + 1] *= r; this.D[4 * i + 2] *= r; this.D[4 * i + 3] *= r;
      if (rr < 1) {
        svd(this.F[4 * i], this.F[4 * i + 1], this.F[4 * i + 2], this.F[4 * i + 3]);
        compose(Math.exp(Math.log(Math.max(S.sx, 1e-6)) * rr * rr), Math.exp(Math.log(Math.max(S.sy, 1e-6)) * rr * rr));
        this.F[4 * i] = C.a; this.F[4 * i + 1] = C.b; this.F[4 * i + 2] = C.c; this.F[4 * i + 3] = C.d;
      }
    }
  }

  /** gridUpdate.wgsl: the wall with its friction, the neck's throttle, the clamp. */
  gridUpdate(g, touched, set, neck, it) {
    const W = this.W, m = set.material, dt = 1 / set.hz, maxStep = set.maxStep, cx = this.glass.cx, neckY = this.glass.cy, rn = this.glass.rn, mu = m.wallFriction;
    for (let k = 0; k < touched.length; k++) {
      const node = touched[k], a = node * 4, mass = g[a + 2] / FP;
      if (mass < 1e-5) { g[a] = 0; g[a + 1] = 0; if (it === 1) this.wallPress[node] = 0; continue; }
      let ux = (g[a] / FP) / mass, uy = (g[a + 1] / FP) / mass;
      const px = (node % W) + 0.5, py = Math.floor(node / W) + 0.5;
      this.sdf(px + ux, py + uy);
      if (this.sd < 0.65) {
        let nx = this.snx, ny = this.sny; const nl = Math.max(Math.hypot(nx, ny), 1e-5); nx /= nl; ny /= nl;
        const dn = ux * nx + uy * ny;
        // Coulomb over the substep: an allowance of mu x what each pass pushed into the wall, spent by what it stops
        let allowance = mu * Math.max(0, -dn) + (it > 1 ? this.wallPress[node] : 0);
        if (dn < 0) { ux -= dn * nx; uy -= dn * ny; }
        if (allowance > 0 && dn < 1e-6) {
          const d2 = ux * nx + uy * ny, tx = ux - d2 * nx, ty = uy - d2 * ny, tl = Math.hypot(tx, ty), cut = Math.min(tl, allowance), k2 = cut / Math.max(tl, 1e-9);
          ux -= tx * k2; uy -= ty * k2;
          allowance -= cut;
        }
        this.wallPress[node] = allowance;
      } else if (it === 1) this.wallPress[node] = 0;
      if (neck && Math.abs(px - cx) < rn + 3) {
        const dy = py - neckY;
        if (dy >= 0 && dy < 2.5) uy = Math.max(uy, -(neck.vcap || 0) * dt);
        else if (dy < 0 && dy > -2.5) uy = Math.min(uy, 0);
      }
      const len = Math.hypot(ux, uy);
      if (len > maxStep) { ux *= maxStep / len; uy *= maxStep / len; if (it + 1 === set.iterations) this.clamped++; }
      g[a] = enc(ux); g[a + 1] = enc(uy);
    }
  }

  /** g2p2g.wgsl: grid to point, the end of the substep in the last pass (the return map, the move, the wall, the membrane), sand's constraint, point to grid. */
  g2p2g(src, dst, td, md, set, f, neck, it) {
    const W = this.W, H = this.H, n = this.n, m = set.material, dt = 1 / set.hz, last = it === set.iterations - 1;
    const X = this.x, Y = this.y, DX = this.dx, DY = this.dy, Fm = this.F, Dm = this.D;
    const stiff = m.stiffness, visc = m.viscosity, el = m.elasticity, restPacking = m.restPacking ?? 1, floorLoose = m.floorLoose ?? 0;
    const sinPhi = Math.sin(m.frictionAngle / 180 * 3.14159), alphaDP = Math.sqrt(2 / 3) * 2 * sinPhi / (3 - sinPhi);
    const coneK = m.coneK > 0 ? m.coneK : el + 1;
    const cmpx = m.compact ?? 0, cmpy = m.packMax ?? 1, cmpz = m.dilate ?? 1;
    const yieldLoop = (m.yieldLoop ?? 0) > 0.5, yieldScale = m.yieldScale ?? 1;
    const gx = f.gravity[0], gy = f.gravity[1], w = f.omega || 0, al = f.alpha || 0, cor = set.coriolis ? (f.cor ?? 1) : 0, cxg = this.glass.cx, cyg = this.glass.cy;
    const neckY = this.glass.cy, mu = m.wallFriction;
    const wx = [0, 0, 0], wy = [0, 0, 0];
    for (let i = 0; i < n; i++) {
      const px = X[i], py = Y[i];
      const fx0 = Math.floor(px), fy0 = Math.floor(py), ox = px - fx0 - 0.5, oy = py - fy0 - 0.5;
      wx[0] = 0.5 * (0.5 - ox) * (0.5 - ox); wx[1] = 0.75 - ox * ox; wx[2] = 0.5 * (0.5 + ox) * (0.5 + ox);
      wy[0] = 0.5 * (0.5 - oy) * (0.5 - oy); wy[1] = 0.75 - oy * oy; wy[2] = 0.5 * (0.5 + oy) * (0.5 + oy);
      const cx = fx0 - 1, cy = fy0 - 1;
      let dX = DX[i], dY = DY[i];
      let Da = Dm[4 * i], Db = Dm[4 * i + 1], Dc = Dm[4 * i + 2], Dd = Dm[4 * i + 3];
      const Fa = Fm[4 * i], Fb = Fm[4 * i + 1], Fc = Fm[4 * i + 2], Fd = Fm[4 * i + 3];
      if (it !== 0) {
        // grid to point
        let Ba = 0, Bb = 0, Bc = 0, Bd = 0, sx = 0, sy = 0, volume = 0, wFilled = 0;
        for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
          const wgt = wx[a] * wy[b], ni = cx + a, nj = cy + b, ad = (nj * W + ni) * 4;
          const ux = wgt * src[ad] / FP, uy = wgt * src[ad + 1] / FP, offx = ni - px + 0.5, offy = nj - py + 0.5;
          Ba += ux * offx; Bb += ux * offy; Bc += uy * offx; Bd += uy * offy; sx += ux; sy += uy;
          const nv = src[ad + 3] / FP;
          volume += wgt * nv; if (nv > 0.25) wFilled += wgt;
        }
        const packing = volume / Math.max(wFilled, 0.05);
        Da = Ba * 4; Db = Bb * 4; Dc = Bc * 4; Dd = Bd * 4; dX = sx; dY = sy;
        if (last) {
          this.crowd[i] = volume;
          // F = (I + D) F, then sand's return map
          svd((1 + Da) * Fa + Db * Fc, (1 + Da) * Fb + Db * Fd, Dc * Fa + (1 + Dd) * Fc, Dc * Fb + (1 + Dd) * Fd);
          let s1 = Math.min(Math.max(S.sx, 0.1), 10000), s2 = Math.min(Math.max(S.sy, 0.1), 10000);
          const phi0 = this.pad[i] > 0 ? this.pad[i] : restPacking;
          const loose = Math.min(Math.max(Math.log(phi0 / Math.max(packing, 1e-3)), 0), 1.5);
          let gammaP = 0;
          const e1 = Math.log(Math.max(Math.abs(s1), 1e-6)), e2 = Math.log(Math.max(Math.abs(s2), 1e-6)), trace = e1 + e2 + loose;
          if (trace >= 0) { s1 = 1; s2 = 1; }
          else {
            const a1 = e1 + 0.5 * loose, a2 = e2 + 0.5 * loose, h1 = a1 - trace * 0.5, h2 = a2 - trace * 0.5, frob = Math.hypot(h1, h2);
            const dg = frob + coneK * trace * alphaDP;
            if (dg > 0) { gammaP = dg; const q = dg / Math.max(frob, 1e-6); s1 = Math.exp(a1 - q * h1); s2 = Math.exp(a2 - q * h2); }
            else { s1 = Math.exp(a1); s2 = Math.exp(a2); }
          }
          this.logJp[i] = loose;
          if (cmpx > 0) {
            const taken = Math.min(Math.max(0, -(e1 + e2)), loose);
            let phi = phi0;
            if (loose > 0.02) phi += cmpx * taken * (cmpy - phi);
            phi -= cmpz * gammaP * Math.max(phi - restPacking, 0);
            this.pad[i] = Math.min(Math.max(phi, restPacking), Math.max(cmpy, restPacking));
          }
          compose(s1, s2);
          Fm[4 * i] = C.a; Fm[4 * i + 1] = C.b; Fm[4 * i + 2] = C.c; Fm[4 * i + 3] = C.d;
          // the move, inside the grid's guard
          let nx_ = Math.min(Math.max(px + dX, 4), W - 5), ny_ = Math.min(Math.max(py + dY, 4), H - 5);
          // the wall
          this.sdf(nx_, ny_);
          if (this.sd < 0.25) {
            let wnx = this.snx, wny = this.sny; const nl = Math.max(Math.hypot(wnx, wny), 1e-5); wnx /= nl; wny /= nl;
            nx_ += wnx * (0.25 - this.sd); ny_ += wny * (0.25 - this.sd);
            const dn = dX * wnx + dY * wny;
            if (dn < 0) {
              dX -= dn * wnx; dY -= dn * wny;
              const d2 = dX * wnx + dY * wny, tx = dX - d2 * wnx, ty = dY - d2 * wny, tl = Math.hypot(tx, ty), k2 = Math.min(1, mu * (-dn) / Math.max(tl, 1e-9));
              dX -= tx * k2; dY -= ty * k2;
            }
          }
          // the membrane: shut, nothing crosses; throttled, down with a ticket for every point, never up
          if (neck) {
            if (py > neckY && ny_ <= neckY) { if (!(neck.vcap > 0)) { ny_ = neckY + 0.02; dY = Math.max(dY, 0); } }
            else if (py <= neckY && ny_ > neckY) { ny_ = neckY - 0.02; dY = Math.min(dY, 0); }
          }
          // the next substep's prediction: the field the sand feels in the glass (common.inc.wgsl bodyForce)
          const rx = nx_ - cxg, ry = ny_ - cyg, vx = dX / dt, vy = dY / dt;
          const bfx = gx + w * w * rx + al * ry + cor * 2 * w * vy, bfy = gy + w * w * ry - al * rx - cor * 2 * w * vx;
          X[i] = nx_; Y[i] = ny_; DX[i] = dX + bfx * dt * dt; DY[i] = dY + bfy * dt * dt;
          Dm[4 * i] = Da; Dm[4 * i + 1] = Db; Dm[4 * i + 2] = Dc; Dm[4 * i + 3] = Dd;
          continue;
        }
      }
      // sand's constraint: the target, then the pull toward it and the viscosity
      const ta = (1 + Da) * Fa + Db * Fc, tb = (1 + Da) * Fb + Db * Fd, tc = Dc * Fa + (1 + Dd) * Fc, tdd = Dc * Fb + (1 + Dd) * Fd;
      svd(ta, tb, tc, tdd);
      let ga, gb, gc, gd;
      if (yieldLoop) {
        // the trial strain projected onto the cone of its own compression
        const e1 = Math.log(Math.max(Math.abs(S.sx), 1e-6)), e2 = Math.log(Math.max(Math.abs(S.sy), 1e-6)), trY = e1 + e2, h1 = e1 - trY * 0.5, h2 = e2 - trY * 0.5, nrm = Math.hypot(h1, h2);
        let k1 = e1, k2 = e2;
        if (trY < 0) {
          const dgY = nrm + coneK * trY * alphaDP * yieldScale;
          if (dgY > 0) { k1 = h1 * dgY / Math.max(nrm, 1e-6); k2 = h2 * dgY / Math.max(nrm, 1e-6); } else { k1 = 0; k2 = 0; }
        }
        compose(Math.exp(k1), Math.exp(k2));
        ga = C.a; gb = C.b; gc = C.c; gd = C.d;
      } else {
        // EA's target: the stretches clamped at 1 from below
        const floorSigma = Math.exp(-0.5 * floorLoose * Math.max(this.logJp[i], 0));
        compose(Math.min(Math.max(S.sx, floorSigma), 1000), Math.min(Math.max(S.sy, floorSigma), 1000));
        ga = C.a; gb = C.b; gc = C.c; gd = C.d;
        if (el !== 1) {
          const df = ta * tdd - tb * tc, cdf = Math.min(Math.max(Math.abs(df), 0.1), 1), q = 1 / ((df >= 0 ? 1 : -1) * Math.sqrt(cdf));
          ga = el * ga + (1 - el) * q * ta; gb = el * gb + (1 - el) * q * tb; gc = el * gc + (1 - el) * q * tc; gd = el * gd + (1 - el) * q * tdd;
        }
      }
      const det = Fa * Fd - Fb * Fc, ia = Fd / det, ib = -Fb / det, ic = -Fc / det, id = Fa / det;
      Da += stiff * (ga * ia + gb * ic - 1 - Da); Db += stiff * (ga * ib + gb * id - Db); Dc += stiff * (gc * ia + gd * ic - Dc); Dd += stiff * (gc * ib + gd * id - 1 - Dd);
      const sb = Db + Dc;
      Da -= visc * Da; Db -= visc * 0.5 * sb; Dc -= visc * 0.5 * sb; Dd -= visc * Dd;
      // point to grid
      const mass = this.mass[i], pv = this.vol[i];
      for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
        const wgt = wx[a] * wy[b], ni = cx + a, nj = cy + b, node = nj * W + ni, ad = node * 4, offx = ni - px + 0.5, offy = nj - py + 0.5, wm = wgt * mass;
        dst[ad] += enc(wm * (dX + Da * offx + Db * offy));
        dst[ad + 1] += enc(wm * (dY + Dc * offx + Dd * offy));
        dst[ad + 2] += enc(wm);
        dst[ad + 3] += enc(pv * wgt);
        if (!md[node]) { md[node] = 1; td.push(node); }
      }
    }
  }

  /** spreadSplat.wgsl and spreadShift.wgsl: points that crowd inside a cell step apart. */
  spread(set, neck) {
    const m = set.material, k = m.spread, thr = m.spreadThr ?? 0.8, cap = m.spreadCap ?? 0.05, fw = this.fw, fine = this.fine, n = this.n, W = this.W, H = this.H, ft = this.fineTouched;
    for (let q = 0; q < ft.length; q++) fine[ft[q]] = 0;
    ft.length = 0;
    const FS = 100000, neckY = this.glass.cy;
    for (let i = 0; i < n; i++) {
      const qx = Math.min(Math.max(this.x[i] * 2, 0), 2 * W), qy = Math.min(Math.max(this.y[i] * 2, 0), 2 * H);
      const ix = Math.floor(qx), iy = Math.floor(qy), fx = qx - ix, fy = qy - iy, a = iy * fw + ix;
      ft.push(a, a + 1, a + fw, a + fw + 1);
      fine[a] += Math.trunc((1 - fx) * (1 - fy) * FS); fine[a + 1] += Math.trunc(fx * (1 - fy) * FS);
      fine[a + fw] += Math.trunc((1 - fx) * fy * FS); fine[a + fw + 1] += Math.trunc(fx * fy * FS);
    }
    for (let i = 0; i < n; i++) {
      const qx = Math.min(Math.max(this.x[i] * 2, 0), 2 * W), qy = Math.min(Math.max(this.y[i] * 2, 0), 2 * H);
      const ix = Math.floor(qx), iy = Math.floor(qy), fx = qx - ix, fy = qy - iy, a = iy * fw + ix;
      const w00 = (1 - fx) * (1 - fy), w10 = fx * (1 - fy), w01 = (1 - fx) * fy, w11 = fx * fy;
      const o00 = fine[a] / FS - w00, o10 = fine[a + 1] / FS - w10, o01 = fine[a + fw] / FS - w01, o11 = fine[a + fw + 1] / FS - w11;
      const rho = w00 * o00 + w10 * o10 + w01 * o01 + w11 * o11;
      if (rho <= thr) continue;
      let sx = -k * (rho - thr) * ((1 - fy) * (o10 - o00) + fy * (o11 - o01)), sy = -k * (rho - thr) * ((1 - fx) * (o01 - o00) + fx * (o11 - o10));
      const len = Math.hypot(sx, sy);
      if (len > cap) { sx *= cap / len; sy *= cap / len; }
      const npx = this.x[i] + sx; let npy = this.y[i] + sy;
      if (neck && ((npy > neckY) !== (this.y[i] > neckY))) npy = this.y[i];
      this.sdf(npx, npy);
      if (this.sd < 0.3) continue;
      this.x[i] = npx; this.y[i] = npy;
    }
  }
}

/**
 * The model as an engine for lib/rheology.js, driven as the lab's page drives the solver by hand
 * (lab/sand/main.mjs fieldAt and stepN: the scripted input, the Flip, auto Hz from the fastest
 * crowded point, a 60 Hz frame's substeps at a time). o: { material: an override of
 * MATERIALS.coarse, hz (480), iterations (5), auto (true), gravity: over the classic sand's (1),
 * s: solver cells per app cell (0.65, the phone's) }.
 */
async function engine(o = {}) {
  const imp = f => import(url.pathToFileURL(path.join(ROOT, 'realsand', f)).href);
  const G = await imp('glass.mjs'), SOL = await imp('solver.mjs'), Rate = await imp('rate.mjs'), Fill = await imp('fill.mjs');
  const glass = G.buildGlass({ s: o.s || 0.65, neckMin: 5.5 });
  const material = Object.assign({}, SOL.MATERIALS.coarse, o.material || {});
  const Gc = (o.gravity || 1) * APP_G * glass.s, gReal = 9810 / (REAL_HEIGHT_MM / (2 * glass.HBc));
  const set0 = { hz: o.hz || 480, iterations: o.iterations || 5, cap: 24, maxStep: 1, coriolis: true, auto: o.auto !== false, speed: 'app', hzMax: 0 };
  const model = new Model(glass), rate = Rate.newRate(set0.hz);
  let simTime = 0, input = null, t0 = 0, tally = null, stepped = 0;
  const pose = { theta: 0, omega: 0, alpha: 0 }, flip = { active: false, t0: 0, from: 0, to: 0 };
  let lastField = { gravity: [0, -Gc], omega: 0, alpha: 0, cor: 0 };
  const set = () => ({ hz: rate.hz, iterations: set0.iterations, maxStep: set0.maxStep, coriolis: set0.coriolis, material });
  function fieldAt() {
    const dt = 1 / rate.hz;
    if (flip.active) {
      const s = (simTime - flip.t0) / FLIP_S, D = flip.to - flip.from;
      if (s >= 1) { pose.theta = flip.to; pose.omega = 0; pose.alpha = 0; flip.active = false; }
      else { const ss = Math.max(0, s); pose.theta = flip.from + D * (0.5 - 0.5 * Math.cos(Math.PI * ss)); pose.omega = D * Math.PI / 2 * Math.sin(Math.PI * ss) / FLIP_S; pose.alpha = D * Math.PI * Math.PI / 2 * Math.cos(Math.PI * ss) / (FLIP_S * FLIP_S); }
    }
    const m = input || {}, t = simTime - t0;
    let g = m.gravity || [0, 1];
    if (m.gravitySpin) { const ph = m.gravitySpin * t, c = Math.cos(ph), s = Math.sin(ph); g = [c * g[0] - s * g[1], s * g[0] + c * g[1]]; }
    let gx = g[0], gy = g[1];
    if (m.accel) { gx -= m.accel[0]; gy -= m.accel[1]; }
    const c = Math.cos(pose.theta), s = Math.sin(pose.theta), lam = Math.min(1, Gc / gReal), rl = Math.sqrt(lam);
    simTime += dt;
    lastField = { gravity: [(c * gx + s * gy) * Gc, -(-s * gx + c * gy) * Gc], omega: -(pose.omega + (m.omega || 0)) * rl, alpha: -(pose.alpha + (m.alpha || 0)) * lam, cor: rl };
    return lastField;
  }
  function crowdSpeed() {
    const dt = 1 / rate.hz, g = lastField.gravity; let mx = 0;
    for (let i = 0; i < model.n; i++) if (model.crowd[i] >= 0.6) { const v = Math.hypot(model.dx[i] / dt - g[0] * dt, model.dy[i] / dt - g[1] * dt); if (v > mx) mx = v; }
    return mx;
  }
  const e = {
    model, material, glass, rate, set: set0, fill: Fill,
    info: { G: Gc, HBc: glass.HBc, glass, sampleField: G.sampleField },
    snap: null,
    async restore() {
      model.load(R.floats(e.snap.data), e.snap.n);
      simTime = 0; input = null; pose.theta = 0; pose.omega = 0; pose.alpha = 0; flip.active = false; tally = null;
      Rate.rateReset(rate, set0.hz);
      lastField = { gravity: [0, -Gc], omega: 0, alpha: 0, cor: 0 };
    },
    async input(i) { input = Object.assign({}, i); t0 = simTime; },
    async flip() { flip.active = true; flip.t0 = simTime; flip.from = pose.theta; flip.to = pose.theta + Math.PI; },
    async advance(sec) {
      const until = simTime + sec;
      while (simTime < until - 0.25 / rate.hz) {
        if (set0.auto) Rate.chooseRate(rate, tally, { s: set0, jolt: 0, time: simTime });
        let k = set0.auto ? Math.max(1, Math.round(rate.hz / 60)) : set0.cap;
        k = Math.min(k, Math.max(1, Math.round((until - simTime) * rate.hz)));
        const st = set(), neck = input && input.neck ? (input.neck === 'shut' ? { vcap: 0 } : input.neck) : null;
        for (let j = 0; j < k; j++) { model.substep(st, fieldAt(), neck); stepped++; }
        tally = { maxSpeed: crowdSpeed() };
      }
    },
    /** One substep in the field of now (the glass upright unless an input says otherwise), for the check against the engine. */
    step(neck = null) { model.substep(set(), fieldAt(), neck); stepped++; },
    async sample() {
      const n = model.n, dt = 1 / rate.hz, g = lastField.gravity, x = new Float32Array(n), y = new Float32Array(n), vx = new Float32Array(n), vy = new Float32Array(n);
      let above = 0, moving = 0;
      const vMove = 0.02 * Math.sqrt(2 * Math.max(Math.hypot(g[0], g[1]), 1) * glass.H);
      for (let i = 0; i < n; i++) {
        x[i] = model.x[i] - glass.cx; y[i] = model.y[i] - glass.cy; vx[i] = model.dx[i] / dt - g[0] * dt; vy[i] = model.dy[i] / dt - g[1] * dt;
        if (y[i] > 0) above++;
        if (Math.hypot(vx[i], vy[i]) > vMove) moving++;
      }
      return { n, x, y, vx, vy, gravity: [g[0], g[1]], time: simTime, hz: rate.hz, stepped, dispatched: stepped * SOL.dispatchesPerSubstep(set0.iterations, material), above, below: n - above, moving, clamped: model.clamped };
    },
    /** The sand as it lies, as the lab's snapshot(). */
    snapshot() { return { n: model.n, words: 24, data: Buffer.from(model.dump().buffer).toString('base64') }; }
  };
  return e;
}

/**
 * The half-run bed of realsand-rheology, built in the model: o.points (4,752, the 1-minute
 * amount) heaped on the shut neck, half of them let through the throttle at o.pour cells/s (18),
 * the neck shut and the sand left until under 0.5 % of each bulb's points have moved for 1.5 s.
 * Leaves it in engine.snap; returns { pour, settle: s, quiet, heap, crater: lib/rheology.js flanks() }.
 */
async function build(e, o = {}) {
  const points = o.points || 4752, pour = o.pour || 18, SETTLED = 1.5;
  const pts = e.fill.makeFill(e.glass, 'top', { points }), data = e.fill.packParticles(pts, e.material);
  e.snap = { n: pts.length / 2, words: 24, data: Buffer.from(data.buffer).toString('base64') };
  await e.restore();
  const up = { mode: 'manual', gravity: [0, 1], rate: 'crowd' };
  await e.input(Object.assign({ neck: 'shut' }, up));
  await e.advance(0.5);
  await e.input(Object.assign({ neck: { vcap: pour } }, up));
  const half = Math.floor(e.snap.n / 2);
  let s, tp = 0;
  while (tp < 60) { await e.advance(0.1); tp += 0.1; s = await e.sample(); if (s.below >= half) break; }
  await e.input(Object.assign({ neck: 'shut' }, up));
  const vSmall = R.V_SMALL * Math.sqrt(e.info.G * e.info.HBc);
  let ts = 0, quiet = 0, sp = await e.sample();
  while (ts < 8 && quiet < SETTLED) {
    await e.advance(0.1); ts += 0.1;
    s = await e.sample();
    const ix = R.bulbs(s), mv = Math.max(R.bulbStats(s, sp, s, ix[0], vSmall).moving, R.bulbStats(s, sp, s, ix[1], vSmall).moving);
    quiet = mv < R.REST_SHARE && s.hz === e.set.hz ? quiet + 0.1 : 0; sp = s;
  }
  e.snap = e.snapshot();
  const ix = R.bulbs(s);
  return { pour: tp, settle: ts, quiet: quiet >= SETTLED, heap: R.flanks(s, ix[1], e.glass, e.info.sampleField), crater: R.flanks(s, ix[0], e.glass, e.info.sampleField), above: ix[0].length };
}

module.exports = { Model, engine, build };
