import { treeWind } from '../sim/treeWind';
import { SHOOT_WORDS, SHOOT_BYTES } from '../world/branchWind';
import { createAirflow } from '../sim/airflow';
import { fernLevel } from './bracken';
import { TAU, clamp, lerp, ss, n2, add, sub, mul, nrm, cross, dot, lum, mm, view, persp } from '../core/math';
import { TEST, COARSE, LOWSKY } from '../core/flags';
import { WY, PC, BROOK, CLEARING_SCALE, HS, pondD, forestD, edgeR, pl, ter } from '../world/terrain';
import { SP } from '../world/species';
import { trees, far, IK, rings0 } from '../world/layout';
import { AL, S, W, E, cam, flags, ST } from '../sim/state';
import { alienParams, xeno, xenoFlora } from '../sim/alien';
import { applyFlora } from '../world/species';
import { autumnGales, GALE_LENGTH } from '../sim/climate';
import { grow, leafState } from '../sim/growth';
import { svDensity, svAt, SV } from './skyvis';
import { FLOW, FLOW_W, FLOW_H } from '../world/flow';
import { PEB, buildShoreMap } from '../world/pebbles';
import { createField } from './field';
import { plantSlots } from './plantSlots';
import { treeShadowTest } from './treeShadows';
import { createShootCull } from './shootCull';
import { profiles } from './quality';
import { createShadowAtlas } from './textures';

// Owns every GPU resource that changes with the frame: ground and canopy maps, render targets,
// the shadow cascades, the sky painter, the draw passes and the post chain. One render() per frame.
export function createRenderer(gl, cv, { PG, h, tx, geo, solid, ground, quality }) {
  const FLT = gl.FLOAT,
    HF = gl.HALF_FLOAT,
    T2 = gl.TEXTURE_2D;
  const { tex, fbo, bt, VA0 } = h,
    { tX, tN3, pano, SW, SH } = tx,
    { MS, M, G2, HG } = ground;
  const { vSolid, nSolid, gA, gB, gC, gP, gF, shr, flw, vQ, mesh, impV, impVE, nImp, nImpE, PBA } = geo;
  const lowStart = quality === 'low';
  let budget = profiles[quality], optimized = quality !== 'ultra';
  tx.filtering(budget.anisotropy);
  let { SZ, tS, fSh, compactDepth } = createShadowAtlas(gl, h, budget.shadows);
  // ----- ground and canopy maps
  const tG2 = tex(MS, MS, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, G2),
    tH = tex(HS, HS, gl.RG16F, gl.RG, FLT, HG),
    tM = tex(MS, MS, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, M),
    CS = 160,
    can = new Uint8Array(CS * CS * 2);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const tC = tex(CS, CS, gl.RG8, gl.RG, gl.UNSIGNED_BYTE, can);
  let site = rings0(0),
    siteY = 0;
  const M0 = M.slice();
  function clearing() {
    M.set(M0);
    for (const p of site)
      if (p[2] > 0.3) {
        const R = p[2] + 1.8,
          i0 = (((p[0] - R + 80) / 160) * MS) | 0,
          j0 = (((p[1] - R + 80) / 160) * MS) | 0,
          n = (((2 * R) / 160) * MS) | 0;
        for (let j = j0; j <= j0 + n; j++)
          for (let i = i0; i <= i0 + n; i++) {
            if (i < 0 || j < 0 || i >= MS || j >= MS) continue;
            const d = Math.hypot(((i + 0.5) / MS) * 160 - 80 - p[0], ((j + 0.5) / MS) * 160 - 80 - p[1]),
              k = (j * MS + i) * 4,
              e = 1 - ss(p[2] + 0.45, p[2] + 1.7, d),
              rg = Math.exp(-(((d - p[2]) / 0.22) ** 2));
            M[k] = M[k] * (1 - 0.7 * e + 0.55 * rg * e);
            M[k + 1] = M[k + 1] * (1 - e);
            M[k + 2] = M[k + 2] * (1 - 0.8 * e);
          }
      }
    for (const t of trees) {
      const R = 1.5,
        i0 = (((t.x - R + 80) / 160) * MS) | 0,
        j0 = (((t.z - R + 80) / 160) * MS) | 0,
        n = (((2 * R) / 160) * MS) | 0;
      for (let j = j0; j <= j0 + n; j++)
        for (let i = i0; i <= i0 + n; i++) {
          if (i < 0 || j < 0 || i >= MS || j >= MS) continue;
          const d =
              Math.hypot(((i + 0.5) / MS) * 160 - 80 - t.x, ((j + 0.5) / MS) * 160 - 80 - t.z) +
              0.25 * (n2(i * 0.5, j * 0.5) - 0.5),
            k = (j * MS + i) * 4;
          M[k] = Math.min(M[k], M0[k] * ss(0.12, 0.75, d));
          M[k + 1] = Math.min(M[k + 1], M0[k + 1] * ss(0.7, 1.5, d));
          M[k + 2] = Math.min(M[k + 2], M0[k + 2] * ss(0.4, 1.1, d));
        }
    }
    bt(3, tM);
    gl.texSubImage2D(T2, 0, 0, 0, MS, MS, gl.RGBA, gl.UNSIGNED_BYTE, M);
  }
  const can0 = new Uint8Array(CS * CS * 2);
  for (let j = 0; j < CS; j++)
    for (let i = 0; i < CS; i++) {
      const f = forestD(i - 79.5, j - 79.5) + 2.2 * (n2(i * 0.4, j * 0.4) - 0.5),
        v = ss(-3.5, 4, f);
      can0[(j * CS + i) * 2] = v * 195;
      can0[(j * CS + i) * 2 + 1] = v * 235;
    }
  function canopy() {
    can.set(can0);
    const s = E.season;
    for (const t of trees) {
      const g = t.gc;
      if (g < 0.06 || t.dead) continue;
      const q = SP[t.k],
        R = (t.bush ? 0.8 : 1) * q.R * q.H * g * t.sc * 1.08,
        ls = leafState(t.k, t, s),
        a = 255 * ss(0.05, 0.3, g);
      const dens = 0.4 + 0.5 * ls.amt;
      const x0 = t.x + 80,
        z0 = t.z + 80;
      for (let j = Math.max(0, (z0 - R - 2) | 0); j < Math.min(CS, z0 + R + 2); j++)
        for (let i = Math.max(0, (x0 - R - 2) | 0); i < Math.min(CS, x0 + R + 2); i++) {
          const d = Math.hypot(i + 0.5 - x0, j + 0.5 - z0) / R,
            k = (j * CS + i) * 2;
          can[k] = Math.max(can[k], a * dens * (1 - ss(0.35, 1.12, d)));
          if (!q.ever) can[k + 1] = Math.max(can[k + 1], a * (1 - ss(0.6, 1.5, d)));
        }
    }
    plCheck = true;
    bt(4, tC);
    gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
    gl.texSubImage2D(T2, 0, 0, 0, CS, CS, gl.RG, gl.UNSIGNED_BYTE, can);
  }

  // ----- sky visibility volume (skyvis.js, svol.fs): rebaked only when the woods change (season step, growth)
  // the water's flow field (world/flow.js): brooks and pond, read by water.fs
  const tFl = tex(FLOW_W, FLOW_H, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, FLOW);
  // shore pebble cover (world/pebbles.js): the ground draws its pebble texture from it only past the stones' reach
  const terrainCount = solid.nt;
  const shore = buildShoreMap(solid.V, gl.getParameter(gl.MAX_TEXTURE_SIZE));
  const tPd = tex(shore.w, shore.h, gl.R8, gl.RED, gl.UNSIGNED_BYTE, shore.data);
  const tDn = tex(SV.AT, SV.AT, gl.R8, gl.RED, gl.UNSIGNED_BYTE, null);
  const volume = () => {
    const t = tex(SV.AT, SV.AT, gl.RGBA16F, gl.RGBA, HF, null);
    return { t, f: fbo(t), w: SV.AT, h: SV.AT };
  };
  let activeSV = volume(), nextSV, pendingSV, svA,
    svKey = '', svRays = 0, svTime = -Infinity,
    svD = null,
    svC = [0.1, 0.22, 0.06],
    svCam = 1;
  function skyVol() {
    let g = 0;
    for (const t of trees) g += t.gc || 0;
    const rapid = optimized && S.play && S.yr <= 15;
    const rows = rapid ? (S.yr <= 4 ? 40 : 20) : 10;
    const key = Math.round(E.season * 200) + '|' + g.toFixed(1) + '|' + rows;
    // The full 48-ray visibility bake can cost more than a frame. Spread
    // gradual growth over several frames, then publish all layers at once.
    // A scrub can cross an entire season before an old bake finishes.
    // Restart from the new date and refresh all layers on a history reset.
    const gradual = optimized && hist > 0;
    const jumped = S.T < svTime || S.T - svTime > 0.12;
    if (pendingSV && (!gradual || jumped || pendingSV.rows !== rows)) {
      pendingSV = null;
      svKey = '';
    }
    if (!pendingSV) {
      if (key === svKey && (gradual || svRays === 48)) return;
      svKey = key;
      svTime = S.T;
      const r = svDensity(E.season);
      svD = r.D;
      svC = r.scat;
      // Tiny changes to isolated density samples do not justify another
      // bake. Compare with the last baked atlas so differences accumulate.
      // When slowing down or pausing, restore the full ray count.
      const rays = gradual && rapid ? (S.yr <= 4 ? 12 : 20) : 48;
      if (gradual && svRays >= rays && svA && !r.A.some((a, i) => Math.abs(a - svA[i]) > 1)) return;
      pendingSV = { row: 0, rows: gradual ? rows : SV.AT, rays, data: r.A };
      if (gradual) nextSV ??= volume();
      bt(23, tDn);
      gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
      gl.texSubImage2D(T2, 0, 0, 0, SV.AT, SV.AT, gl.RED, gl.UNSIGNED_BYTE, r.A);
    }
    bt(23, tDn);
    bt(2, tH);
    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);
    const { row, rows: count, rays } = pendingSV;
    if (gradual) {
      gl.enable(gl.SCISSOR_TEST);
      gl.scissor(0, row, SV.AT, count);
    }
    quad(PG.svol, gradual ? nextSV : activeSV, (u) => gl.uniform1f(u('uRays'), rays), gradual);
    gl.disable(gl.SCISSOR_TEST);
    bt(23, null);
    pendingSV.row += count;
    if (pendingSV.row >= SV.AT) {
      svA = pendingSV.data;
      svRays = rays;
      if (gradual) [activeSV, nextSV] = [nextSV, activeSV];
      pendingSV = null;
    }
  }

  // ----- render targets
  let hist = 0,
    hi = 0,
    PVP = null,
    ad = 1,
    S_gi = 1;
  let RW = 0,
    RH = 0,
    rs = COARSE && !TEST ? 0.75 : 1,
    ql = window.__ql ?? (lowStart ? 0.4 : COARSE && !TEST ? 0.55 : TEST ? 0.85 : 1.15),
    // FULL: everything is drawn at its highest detail at every distance, so nothing changes as the camera approaches
    FULL = window.__full ?? (!COARSE && !lowStart),
    tg = null;
  const maxSamples = Math.min(4, Math.max(...gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES), 0));
  let SAMP = (gl.isGPU || quality === 'low') ? budget.samples : maxSamples;
  function setQuality(name) {
    if (name === quality || !Object.hasOwn(profiles, name)) return;
    if (name === 'low' || quality === 'low') {
      rs0 = 0;
      ql = name === 'low' ? 0.4 : COARSE ? 0.55 : 1.15;
      FULL = name !== 'low' && !COARSE;
    }
    quality = name;
    budget = profiles[name];
    optimized = quality !== 'ultra';
    SAMP = (gl.isGPU || quality === 'low') ? budget.samples : maxSamples;
    tx.filtering(budget.anisotropy);
    gl.deleteTexture(tS);
    gl.deleteFramebuffer(fSh);
    if (shm) for (const level of shm) if (level) {
      gl.deleteTexture(level.t);
      gl.deleteFramebuffer(level.f);
    }
    shm = null;
    svKey = '';
    pendingSV = null;
    pebbleCamera = null;
    ({ SZ, tS, fSh, compactDepth } = createShadowAtlas(gl, h, budget.shadows));
    if (tg) {
      const old = tg;
      size();
      if (tg === old) targets(RW, RH);
    }
  }
  function targets(w, h) {
    if (tg) {
      for (const t of tg.tx) gl.deleteTexture(t);
      for (const r of tg.rb) gl.deleteRenderbuffer(r);
      for (const f of tg.fb) gl.deleteFramebuffer(f);
    }
    const o = { tx: [], rb: [], fb: [] };
    // Working-set reductions pay off at wide resolutions. Re-evaluate on
    // resize, including when moving between a laptop and a large display.
    o.single = gl.isGPU && SAMP === 1;
    o.wide = gl.isGPU && !optimized && w * h > 7_400_000;
    const packed = gl.canPackHDR && !o.single ? (window.__packed ?? (o.wide ? 7 : 0)) : 0;
    o.compact = !!(packed & 4);
    const sceneColor = packed & 4 ? gl.R11F_G11F_B10F : gl.RGBA16F;
    const T = (w, h, op, format = gl.RGBA16F) => {
        const t = tex(w, h, format, format === gl.R16F ? gl.RED : format === gl.RG16F ? gl.RG : gl.RGBA, HF, null, op);
        o.tx.push(t);
        const f = fbo(t);
        o.fb.push(f);
        return { t, f, w, h };
      },
      R = (f, s, n, w, h) => {
        const r = gl.createRenderbuffer();
        gl.bindRenderbuffer(gl.RENDERBUFFER, r);
        // WebGL can round a request for one sample up to four.
        if (!gl.isGPU && n === 1) gl.renderbufferStorage(gl.RENDERBUFFER, f, w, h);
        else gl.renderbufferStorageMultisample(gl.RENDERBUFFER, n, f, w, h);
        gl.framebufferRenderbuffer(gl.FRAMEBUFFER, s, gl.RENDERBUFFER, r);
        o.rb.push(r);
      };
    o.col = T(w, h, undefined, sceneColor);
    {
      const t = gl.createTexture();
      bt(11, t);
      gl.texStorage2D(T2, 1, gl.isGPU ? gl.R32F : gl.DEPTH_COMPONENT24, w, h);
      for (const a of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(T2, a, gl.NEAREST);
      for (const a of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(T2, a, gl.CLAMP_TO_EDGE);
      gl.bindFramebuffer(gl.FRAMEBUFFER, o.col.f);
      if (gl.isGPU) gl._resolveDepthTo(o.col.f, t);
      else gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, T2, t, 0);
      o.tx.push(t);
      o.dep = t;
    }
    o.cmp = T(w, h);
    o.h = [T(w, h), T(w, h)];
    // TAA consumes cmp before the particle copy. Styles need their own
    // persistent targets for stop motion, only after the first styled frame.
    o.lens = o.cmp;
    o.ensureStyles = () => {
      o.sty = T(w, h);
      o.sst = T(Math.max(2, w >> 1), Math.max(2, h >> 1));
      o.kuw = T(w, h);
      // cut paper: a colour field at 4 px (1080p) per texel (pl.fs), then blurred within objects (pm.fs)
      const k = 4 * Math.max(h, 1) / 1080, pw = Math.max(2, Math.round(w / k)), ph = Math.max(2, Math.round(h / k));
      o.pId = T(pw, ph);
      o.pMj = T(pw, ph);
    };
    if (optimized) o.skylight = T(192, 384);
    o.gi = T(Math.max(2, Math.floor(w / budget.lighting)), Math.max(2, Math.floor(h / budget.lighting)));
    // vol.fs writes only one scattering term, sampled as .r in comp.fs.
    o.vol = T(o.gi.w, o.gi.h, undefined, optimized ? gl.RG16F : gl.R16F);
    {
      // GI gather pyramids (pyr.fs): far taps read coarse levels, so the gather stays in cache at any width
      o.pyrK = clamp(Math.round(window.__pyrK ?? 3), 0, 6);
      // gi.fs bounds the radius to .22 of the half-height plus a one-pixel
      // bias. Allocate only the levels that cone can sample.
      const pw = Math.max(2, w >> 1),
        ph = Math.max(2, h >> 1),
        L = clamp(Math.floor(Math.log2(0.22 * ph + 1.001)) + 1 - o.pyrK, 1, 6),
        mk = (f, flt) => {
          const t = gl.createTexture();
          gl.bindTexture(T2, t);
          gl.texStorage2D(T2, L, f, pw, ph);
          gl.texParameteri(T2, gl.TEXTURE_MIN_FILTER, flt);
          gl.texParameteri(T2, gl.TEXTURE_MAG_FILTER, flt === gl.NEAREST_MIPMAP_NEAREST ? gl.NEAREST : gl.LINEAR);
          for (const a of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(T2, a, gl.CLAMP_TO_EDGE);
          o.tx.push(t);
          return t;
        };
      o.zp = mk(gl.R32F, gl.NEAREST_MIPMAP_NEAREST);
      o.cp = mk(packed & 2 ? gl.R11F_G11F_B10F : gl.RGBA16F, gl.LINEAR_MIPMAP_NEAREST);
      o.pl = [];
      for (let l = 0; l < L; l++) {
        const f = gl.createFramebuffer();
        gl.bindFramebuffer(gl.FRAMEBUFFER, f);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, T2, o.zp, l);
        gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT1, T2, o.cp, l);
        gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
        o.fb.push(f);
        o.pl.push({ f, w: Math.max(1, pw >> l), h: Math.max(1, ph >> l) });
      }
    }
    o.mt = T(16, 9);
    hist = 0;
    o.ms = gl.createFramebuffer();
    o.fb.push(o.ms);
    gl.bindFramebuffer(gl.FRAMEBUFFER, o.ms);
    if (o.single) gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, T2, o.col.t, 0);
    else R(sceneColor, gl.COLOR_ATTACHMENT0, SAMP, w, h);
    if (o.compact) o.rb.push(gl._coverageTarget(o.ms, w, h, SAMP));
    R(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT, SAMP, w, h);
    const rw = Math.max(32, Math.floor(w / budget.reflection)),
      rh = Math.max(32, Math.floor(h / budget.reflection));
    o.rf = T(rw, rh, { mip: 6 }, packed & 1 ? gl.R11F_G11F_B10F : gl.RGBA16F);
    gl.bindFramebuffer(gl.FRAMEBUFFER, o.rf.f);
    R(gl.DEPTH_COMPONENT24, gl.DEPTH_ATTACHMENT, 0, rw, rh);
    o.dn = [];
    o.up = [];
    o.bloomStart = optimized ? 1 : 0;
    let a = w >> o.bloomStart,
      b = h >> o.bloomStart;
    for (let i = 0; i < 6 - o.bloomStart; i++) {
      a = Math.max(2, a >> 1);
      b = Math.max(2, b >> 1);
      o.dn.push(T(a, b));
      if (i < 5 - o.bloomStart) o.up.push(T(a, b));
    }
    tg = o;
    RW = w;
    RH = h;
  }

  // ----- camera
  let C = {},
    fr = 0;
  function camera(asp) {
    const cp = Math.cos(cam.pitch),
      gy = Math.max(pl(cam.x, cam.z), WY),
      t = [cam.x, gy + cam.h, cam.z];
    const p = add(t, [cp * Math.sin(cam.yaw), Math.sin(cam.pitch), cp * Math.cos(cam.yaw)], cam.d);
    {
      const l = Math.hypot(p[0], p[2]),
        m = edgeR(Math.atan2(p[2], p[0])) - 1.2;
      if (l > m) {
        p[0] *= m / l;
        p[2] *= m / l;
      }
      p[1] = Math.min(p[1], gy + 16 * CLEARING_SCALE);
    }
    p[1] = Math.max(
      p[1],
      Math.max(Math.hypot(p[0], p[2]) < 79 ? pl(p[0], p[2]) : ter(p[0], p[2]), WY) + 0.3 + 0.3 * (W.cover || 0),
    );
    const w = nrm(sub(t, p)),
      u = nrm(cross(w, [0, 1, 0])),
      v = cross(u, w);
    const fy = 0.43 * (asp < 1.15 ? Math.min(1.6, 1.15 / asp) : 1),
      fx = fy * asp;
    const V = view(p, u, v, w),
      P = persp(fx, fy, 0.12, 700);
    const VN = mm(P, V);
    const hl = (i, b) => {
        let f = 1,
          r = 0;
        while (i) {
          f /= b;
          r += f * (i % b);
          i = (i / b) | 0;
        }
        return r;
      },
      q = (fr % 16) + 1;
    const j = [((hl(q, 2) - 0.5) * 2) / RW, ((hl(q, 3) - 0.5) * 2) / RH];
    P[8] = -j[0];
    P[9] = -j[1];
    return { p, u, v, w, fx, fy, V, P, VP: mm(P, V), VN, j, t };
  }
  const vis = (VP, x, y, z, r) => {
    for (let k = 0; k < 4; k++) {
      const i = k >> 1,
        s = k & 1 ? -1 : 1;
      const a = VP[3] + s * VP[i],
        b = VP[7] + s * VP[4 + i],
        c = VP[11] + s * VP[8 + i],
        d = VP[15] + s * VP[12 + i];
      if (a * x + b * y + c * z + d < -r * Math.hypot(a, b, c)) return false;
    }
    return VP[3] * x + VP[7] * y + VP[11] * z + VP[15] > -r;
  };
  function cascade(R, c) {
    const L = E.L,
      u = nrm(cross(L, [0, 1, 0.01])),
      v = cross(u, L);
    const px = (2 * R) / SZ;
    let a = dot(u, c),
      b = dot(v, c);
    a = Math.round(a / px) * px;
    b = Math.round(b / px) * px;
    const d = dot(L, c);
    const D = R + 90;
    return new Float32Array([
      u[0] / R,
      v[0] / R,
      -L[0] / D,
      0,
      u[1] / R,
      v[1] / R,
      -L[1] / D,
      0,
      u[2] / R,
      v[2] / R,
      -L[2] / D,
      0,
      -a / R,
      -b / R,
      d / D,
      1,
    ]);
  }
  let S0, S1;
  // shadow tile bounds (shmm.fs): min/max depth per 16x16 atlas tile, then widened to the 3x3 neighbourhood. shTap()
  // returns at once where all its taps must agree, which is nearly everywhere: only penumbrae take the six taps
  // Building bounds reads the entire shadow map. For smaller views the six
  // depth comparisons are cheaper than this extra pass over 134M texels.
  let shm = null;
  const reduceBounds = gl.isGPU;
  const buildShadowTargets = () => [2, 4].map((s) => {
    if (reduceBounds && s === 2) return null;
    const t = gl.createTexture();
    bt(18, t);
    gl.texStorage2D(T2, 1, gl.RG32F, (SZ * 2) >> s, SZ >> s);
    for (const a of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(T2, a, gl.NEAREST);
    for (const a of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(T2, a, gl.CLAMP_TO_EDGE);
    return { t, f: fbo(t), w: (SZ * 2) >> s, h: SZ >> s };
  });
  function shadowBounds() {
    shm ??= buildShadowTargets();
    if (reduceBounds) return gl._shadowBounds(tS, shm[1].t);
    // read as raw depth: compare off, and nearest filtering (WebGL treats a linearly filtered depth texture
    // without compare as incomplete)
    const flt = (f, c) => {
      gl.texParameteri(T2, gl.TEXTURE_COMPARE_MODE, c);
      for (const a of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(T2, a, f);
    };
    bt(21, tS);
    flt(gl.NEAREST, gl.NONE);
    quad(PG.shmm, shm[0], (u) => gl.uniform1f(u('uSt'), 0));
    bt(21, shm[0].t);
    quad(PG.shmm, shm[1], (u) => gl.uniform1f(u('uSt'), 1));
    bt(21, null);
    bt(5, tS);
    flt(gl.LINEAR, gl.COMPARE_REF_TO_TEXTURE);
  }
  const com = (id, VP, eye, clip) => {
    const q = PG[clip > -90 && PG[id + 'C'] ? id + 'C' : id],
      u = q.u;
    gl.useProgram(q.p);
    const f = (n, v) => {
        const l = u(n);
        if (l) gl.uniform1f(l, v);
      },
      v3 = (n, v) => {
        const l = u(n);
        if (l) gl.uniform3fv(l, v);
      };
    gl.uniformMatrix4fv(u('uVP'), false, VP);
    if (u('uS0')) gl.uniformMatrix4fv(u('uS0'), false, S0);
    if (u('uS1')) gl.uniformMatrix4fv(u('uS1'), false, S1);
    const temporal = SAMP === 1 && clip < -90 && !id.endsWith('B');
    gl.uniform2f(u('uQuality'), optimized ? 1 : 0, temporal ? (fr * 5 & 15) / 16 : -1);
    v3('uCam', eye);
    v3('uL', E.L);
    v3('uLE', E.LE);
    f('uPap', STc.obj > 0.5 && !DB('noStyle') ? 1 : 0); // cut-paper pieces (scene.glsl fogp)
    f('uPx', pX);
    f('uIr', STc.ir > 0.5 && !DB('noStyle') ? 1 : 0); // infrared film (scene.glsl irOf)
    alienParams().forEach((v, i) => { const l = u(i < 6 ? 'uAl' + 'ABCDEF'[i] : 'uXe'); if (l) gl.uniform4fv(l, v); }); // alien world (sim/alien.js)
    if (u('uWd')) gl.uniform2f(u('uWd'), ...(W.wd || [0.86, -0.51]));
    if (u('uCO')) gl.uniform2f(u('uCO'), S.t * 0.0032, S.t * -0.0016);
    f('uSkM', skM);
    f('uSVon', DB('noSV') ? 0 : 1);
    f('uSVf', window.__svf ?? 0.5);
    if (u('uSVc')) gl.uniform3fv(u('uSVc'), svC);
    f('uSnow', W.cover);
    f('uWet', W.wet);
    f('uFog', 0.0008 + 0.006 * W.rain + 0.004 * W.snow + 0.018 * Math.pow(W.snow, 1.6) + 0.02 * W.fog * W.fog + 0.0004 * W.cov); // heavy snow closes the view to ~150 m
    f('uT', S.t);
    f('uWind', W.wind);
    f('uCov', W.cov);
    f('uFlash', W.fl);
    f('uClip', clip);
    f('uSeason', E.season);
    f('uFrost', W.frost || 0);
    f('uYr', Math.floor(S.T + 0.2)); // the flower year turns in December, when nothing is in bloom, so no pattern jumps
    f('uShK', E.shK);
    f('uShPx', 1 / (optimized ? 8192 : SZ));
    // Visit all 16 camera jitter phases independently in radius and
    // azimuth. A negative angle keeps the original static filter on
    // particles, paper cutouts and frames without temporal reconstruction.
    const jitter = hist && id !== 'part' && STc.obj <= .5 && !DB('noTaa') && !DB('noShadowJitter');
    gl.uniform2f(u('uShadowPhase'), jitter ? (fr * 7 & 15) * (TAU / 16) : -1, (fr * 5 & 15) / 16);
    v3('uGr', E.g1);
    v3('uGr2', E.g2);
    return q;
  };
  const lb = (a, x) => {
    let l = 0,
      h = a.length;
    while (l < h) {
      const m = (l + h) >> 1;
      if (a[m] < x) l = m + 1;
      else h = m;
    }
    return l;
  };
  let drawn = 0;
  // TEMP measurement hooks: window.__dbg = { rdX: 1 } runs category X's vertex shaders with the rasteriser off, skX skips its draws
  const INV = {};
  const iv = (k, n) => { INV[k] = (INV[k] || 0) + n; };
  const DB = (k) => window.__dbg && window.__dbg[k];
  const RD = (k, on) => { if (DB('rd' + k)) on ? gl.enable(gl.RASTERIZER_DISCARD) : gl.disable(gl.RASTERIZER_DISCARD); };
  const p2 = (x) => 1 << Math.floor(Math.log2(x) + 0.0001); // largest power of two <= x
  // clusters per instance for each kind of leaf draw (window.__mc overrides while measuring)
  const MC0 = { leaf: 4, sleaf: 4, nd: 4, twig: 4, stwig: 4 };
  const mcOf = (c) => (window.__mc && window.__mc[c]) || MC0[c];
  // bind cluster stream S for template ni: M clusters per instance, every k-th cluster from a0
  function clusters(S, M, ni, a0, k, n, u) {
    gl.bindVertexArray(S.lv[M][ni]);
    const sparse = k === 16 && S.sparse16;
    gl.bindBuffer(gl.ARRAY_BUFFER, sparse || S.b);
    if (sparse) {
      a0 /= k;
      k = 1;
    }
    const st = SHOOT_BYTES * k * M;
    for (let c = 0; c < M; c++) {
      const o = (a0 + c * k) * SHOOT_BYTES,
        l = 1 + 3 * c;
      gl.vertexAttribPointer(l, 4, FLT, false, st, o);
      gl.vertexAttribPointer(l + 1, 4, gl.BYTE, true, st, o + 16);
      gl.vertexAttribPointer(l + 2, 2, FLT, false, st, o + 20);
    }
    gl.uniform2f(u('uMC'), M, n);
  }
  const cullShoots = createShootCull(gl), cullTwigs = createShootCull(gl);
  let castsShadow;
  const windCache = new WeakMap();
  let windFrame = 0;
  function drawTrees(list, VP, eye, clip, sh, lq, bk, inner) {
    const s = E.season;
    const reduced = optimized && !bk;
    const mirror = clip > -90;
    const edge = reduced && list === far && !sh && !mirror;
    const vs = [];
    for (const t of list) {
      const g = t.gc;
      if (g <= 0.004) continue;
      const q = SP[t.k],
        h = q.H * g * t.sc,
        r = h * 0.62 + 0.4;
      // The outer wood has a baked, season-aware version at the same root.
      // Dither in the impostor as the branches and shoots taper away.
      const range = Math.hypot(t.x - eye[0], t.z - eye[2]);
      t.fade = edge ? ss(budget.edge, budget.edge + 8, range) : 0;
      if (t.fade === 1) continue;
      const hidden = !vis(VP, t.x, t.y + h * 0.5, t.z, r) ||
        (OCC.hid && !sh && !bk && clip < -90 && OCC.hid.has(t));
      const autumn = !q.ever && !bk && !t.dead && s > 0.55 && s < 0.99 && (W.depth || 0) < 0.06;
      if (hidden && !autumn) continue;
      // outer cascade: a caster whose whole shadow column lies well inside the inner cascade's sharp zone is never
      // looked up there (shadow() and the light shafts read the outer map only beyond 0.8 of the inner one)
      if (inner) {
        const y = t.y + h * 0.5,
          ax = inner[0] * t.x + inner[4] * y + inner[8] * t.z + inner[12],
          ay = inner[1] * t.x + inner[5] * y + inner[9] * t.z + inner[13],
          rr = r * Math.hypot(inner[0], inner[4], inner[8]);
        if (Math.max(Math.abs(ax), Math.abs(ay)) + rr < 0.76) continue;
      }
      const depth = reduced ? Math.hypot(range, Math.max(0, eye[1] - t.y - h)) : range;
      const d = Math.max(0.5, depth - h * 0.3) * (t.bush ? 1.5 : 1);
      // A landing leaf is also represented in the ground and water fields.
      // Keep individual flights nearby and cross-fade into those fields
      // with distance and as snow covers the litter late in the year.
      const jr = !autumn ? 0 : !reduced ? +(d < 40) :
        (1 - (mirror || sh ? ss(3, 8, d) : ss(4, 14, d))) *
        (1 - ss(0.84, 0.97, s)) * (1 - ss(0.02, 0.06, W.depth || 0));
      if (hidden && !jr) continue;
      const ls = leafState(t.k, t, s);
      const drift = ls.amt < 1 ? jr : 0;
      if (hidden) {
        // A gust can carry a group into view from an off-screen or occluded
        // crown. Bound the travel in leaf.vs including the lateral flutter.
        if (!drift) continue;
        const reach = 3.2 + 0.38 * (h + 4);
        const radius = r + 0.65 * reach + 1.9 + 0.8 * W.wind;
        if (!vis(VP, t.x + 0.43 * reach, t.y + h * 0.5, t.z - 0.255 * reach, radius)) continue;
      }
      // Reuse the same pose for bark, shoots, both shadow cascades and reflections.
      let wind = windCache.get(t);
      if (!wind) {
        wind = { frame: -1, pose: new Float32Array(4) };
        windCache.set(t, wind);
      }
      if (wind.frame !== windFrame) {
        treeWind(wind.pose, t, q, ls.amt, W, S.t);
        wind.frame = windFrame;
      }
      if (sh && castsShadow && t.mesh && t.pop == null && !drift && !castsShadow(t, wind.pose)) continue;
      vs.push([t, g, q, d, h, ls, reduced ? drift : jr, hidden]);
    }
    // nearest first, so crowns behind crowns are rejected by the depth test before they are shaded
    if (!sh && !bk) vs.sort((a, b) => a[3] - b[3]);
    const pop = (t) =>
      t.pop == null
        ? 1
        : ((p) => (p >= 1 ? 1 : 1 - Math.pow(1 - p, 3) * Math.cos(p * 7)))(clamp((S.t - t.pop) / 1.3, 0, 1));
    // trunks and branches go after the foliage: bark hidden behind nearer crowns is then rejected by the depth
    // test instead of shaded and overwritten (the picture is the same; about 2 ms at 7680x2160)
    const LF = !DB('trunkFirst');
    // bark relief as geometry (the displaced shell) within SHD metres; relief depth by bark (oak, birch, smooth, pine)
    const SHELL = !sh && !bk && clip <= -90 && !DB('noShell'),
      SHD = 10,
      BKD = [0.029, 0.004, 0.008, 0.034],
      barkV = (q) => q.bark === 0 ? (tx.oakV ?? 1) : 1,
      near = [];
    const barkScale = !sh && !bk && !DB('noBarkLOD') && !DB('noBarkFilter')
      ? (clip > -90 ? tg.rf.h : RH) / (2 * C.fy) : 0;
    const earlyShell = SHELL && !DB('noBarkLOD') && !DB('noEarlyShell');
    const shells = () => {
      if (!near.length) return;
      const ph = com('treeH', VP, eye, clip),
        uh = ph.u;
      if (uh('uBarkPx')) gl.uniform1f(uh('uBarkPx'), barkScale);
      for (const [t, g, q, shl] of near) {
        const sc = t.sc * pop(t);
        gl.uniform4f(uh('uTr'), t.x, t.y, t.z, t.rot);
        gl.uniform4f(uh('uTg'), g, sc, t.ph, 0);
        gl.uniform4fv(uh('uBend'), windCache.get(t).pose);
        gl.uniform4f(uh('uShl'), shl.top, BKD[q.bark] / sc, q.bark, barkV(q));
        gl.uniform1f(uh('uBk'), q.bark);
        gl.uniform3fv(uh('uBc'), q.bc);
        gl.bindVertexArray(shl.v);
        gl.drawElements(gl.TRIANGLES, shl.n, gl.UNSIGNED_INT, 0);
        drawn += shl.n / 3;
      }
    };
    // Perspective magnifies the edges of an ultrawide view. Account for both
    // camera depth and the extra radial stretch instead of using range alone.
    const projectedRange = (t, h, d) => {
      const x = t.x - eye[0], y = t.y + h * 0.6 - eye[1], z = t.z - eye[2];
      const dz = Math.max(0, x * C.w[0] + y * C.w[1] + z * C.w[2]);
      const stretch = dz / Math.max(0.01, Math.hypot(x, y, z));
      return d * stretch * stretch;
    };
    const trunks = () => {
    const strips = [];
    // The plain stem is tucked under the displaced bark. Draw the visible surface
    // first so the more expensive relief traversal of the hidden stem fails depth.
    if (SHELL) for (const [t, g, q, d, , , , hidden] of vs) {
      if (hidden) continue;
      const shl = d < SHD && (t.mesh || (t.mesh = mesh(t.k, t.i))).shell();
      if (shl) near.push([t, g, q, shl]);
    }
    if (earlyShell) shells();
    const p = com(bk ? 'treeB' : sh ? 'treeS' : 'tree', VP, eye, clip),
      u = p.u;
    if (bk) gl.uniform3fv(u('uBr'), bk);
    gl.uniform1f(u('uBk'), 0);
    if (u('uBarkPx')) gl.uniform1f(u('uBarkPx'), barkScale);
    for (const [t, g, q, d, h, , , hidden] of vs) {
      if (hidden) continue;
      const m = t.mesh || (t.mesh = mesh(t.k, t.i));
      const z = sh
        ? lq > 2
          ? 40
          : lq > 1.5
            ? 16
            : 8
        : (d / (1 + h * 0.1)) * lq * (q.ever || (E.season > 0.06 && E.season < 0.7) ? 1 : 0.45);
      const fl = FULL && !bk && !sh && lq < 2;
      let L = fl ? 0 : z < 7 ? 0 : z < 15 ? 1 : z < 34 ? 2 : 3;
      gl.uniform4f(u('uTr'), t.x, t.y, t.z, t.rot);
      gl.uniform4f(u('uTg'), g, t.sc * pop(t), t.ph, t.fade);
      gl.uniform4fv(u('uBend'), windCache.get(t).pose);
      if (!sh) {
        gl.uniform1f(u('uBk'), q.bark);
        gl.uniform3fv(u('uBc'), q.bc);
      }
      // a trunk near the camera gets its bark as geometry (the displaced shell); its plain stem tucks inside it
      const shl = SHELL && d < SHD && m.shell();
      if (u('uShl')) gl.uniform4f(u('uShl'), shl ? shl.top : -1, 0, 0, barkV(q));
      gl.bindVertexArray(m.v);
      if (DB('skTrunk')) continue;
      RD('Trunk', 1);
      const bin = DB('noAgeCull') ? 7 : Math.min(7, Math.floor(g * 8));
      const r = m.ranges[bin];
      if (fl && m.strips && !AL.mode && STc.obj < 0.5 && t.pop == null && !DB('noBranchStrips')) {
        const range = (reduced ? d : projectedRange(t, h, d)) / (t.bush ? 1.5 : 1);
        const cap = 2 * C.fy * range / (RH * t.sc) * (window.__branchPx || (reduced ? 4 : 1.8));
        if (cap >= 0.016) {
          L = cap >= 0.036 ? 2 : 1;
          const qd = m.strips.ranges[bin], offset = L === 1 ? qd.lod[1] : 0;
          if (qd.lod[0] > offset)
            strips.push([t, g, q, m.strips, qd.lod[0] - offset, qd.offset + offset * m.strips.bytes]);
        }
      }
      if (reduced && (sh || mirror)) L = Math.max(L, d < 10 && !inner ? 2 : 3);
      if (reduced && d > 22) L = Math.max(L, 2);
      gl.drawElements(gl.TRIANGLES, r.lod[L], m.indexType, r.offset);
      RD('Trunk', 0);
      drawn += r.lod[L] / 3;
    }
    if (strips.length) {
      const us = com('treeD', VP, eye, clip).u;
      gl.uniform1f(us('uBarkPx'), barkScale);
      for (const [t, g, q, m, n, offset] of strips) {
        gl.uniform4f(us('uTr'), t.x, t.y, t.z, t.rot);
        gl.uniform4f(us('uTg'), g, t.sc, t.ph, t.fade);
        gl.uniform4fv(us('uBend'), windCache.get(t).pose);
        gl.uniform4f(us('uShl'), -1, 0, 0, barkV(q));
        gl.uniform1f(us('uBk'), q.bark);
        gl.uniform3fv(us('uBc'), q.bc);
        gl.bindVertexArray(m.v);
        gl.drawElements(gl.TRIANGLES, n, m.type, offset);
        drawn += n / 3;
      }
    }
    if (!earlyShell) shells();
    };
    for (const v of vs) v[0].mesh || (v[0].mesh = mesh(v[0].k, v[0].i));
    if (!LF) trunks();
    let p, u;
    // depth prepass (main view): the leaf shader discards and sets alpha-to-coverage, so with depth writes on the GPU
    // must shade every layer of a crown before it can depth-test. A cheap pass first lays down the same coverage and
    // depth; the colour pass then runs with depth writes off, early depth rejection works, and each sample is shaded once
    const PRE = !sh && !bk && clip <= -90 && !DB('noPre') &&
      (!reduced || s < 0.6);
    // Draw mode 0 covers broad leaves, 1 individual needles, 2 all foliage, 3 distant pine sprays.
    // Both conifer modes share the needle material. As the real needle diameter
    // falls below half a pixel, trade individual spirals for fitted shoot silhouettes.
    const sprayDistance = window.__sprayDistance || (reduced ? budget.spray : clamp(13 * RH / 2160, 10, 24));
    // Mode 4 draws the distant leaf as opaque geometry. Through the transition
    // band the ordinary prepass and colour shaders draw both shapes in one pass.
    const outlinePx = window.__leafPx || 13;
    const NS = !sh && !bk && clip <= -90 && !DB('noNdl');
    const outlines = NS && FULL && !AL.mode && STc.obj < 0.5 && !DB('noLeafOutlines');
    // Each pass uses up to six leaf programs. Choose detail, shoot bounds and
    // wind-safe stream once per visible crown, preserving order within each draw.
    const draws = [[], [], [], [], []];
    const fl = FULL && !bk && !sh && lq < 2;
    const pS = STc.obj > 0.5 && !DB('noStyle') ? 2 : 1;
    for (const [t, g, q, d, h, ls, jr] of vs) {
      const m = t.mesh;
      if (ls.amt < 0.01 && ls.bl < 0.01 && !jr) continue;
      const a = lb(m.tbs, g - q.life),
        b = lb(m.tbs, g);
      if (b <= a) continue;
      // As projected leaves shrink, increase the size of survivors by sqrt(kc) to keep the crown covered.
      const pixels = reduced ? budget.leafPixels : 3;
      const kc = fl && q.ty !== 4 ? clamp(Math.pow((pixels * 0.86 * d) / (RH * q.L), 2), 1, 16) :
        fl && reduced && q.ty === 4 && d > sprayDistance * 1.65 ? clamp((d / 11) ** 1.4, 1, 4) : 1;
      let k = fl ? p2(kc) : sh ? (lq > 2 ? 2 : 1) : p2(clamp((d * lq) / (q.ty === 4 ? 30 : 21) / Math.sqrt(ql), 1, 8));
      // Flatten the curl of distant leaves while keeping their colour and silhouette.
      const li = sh || (reduced && mirror) ? 2 : fl ? (d > (reduced ? 3 : 10) ? 1 : 0) : d * lq > 19 ? 2 : d * lq < 7 ? 0 : 1,
        nd = q.ty === 4 && !sh && !bk && li < 2,
        bundle = nd && fl && NS && !AL.mode && STc.obj < 0.5 && !DB('noNeedleSprays') ?
          ss(sprayDistance, 1.65 * sprayDistance, reduced ? d : projectedRange(t, h, d)) : 0,
        outline = outlines && !nd && li === 1 && (!jr || reduced) ?
          reduced ? ss(7, 12, d) : ss(10, 14, d) * (1 - ss(0.7 * outlinePx, outlinePx,
            (RH * q.L) / (0.86 * Math.max(projectedRange(t, h, d), 0.1)))) : 0,
        kn = fl ? clamp(d / (reduced ? 2 : 8), 1, 8) : 1; // needle thinning: survivors widen by kn so a shoot covers the same area
      if (li === 2 && !sh && !fl) k = Math.max(1, k >> 1);
      if (reduced && (sh || mirror)) k = inner || d > 25 ? 4 : d > 9 ? 2 : 1;
      const a0 = Math.ceil(a / k) * k;
      if (a0 >= b) continue;
      // With kc = 1 the rank-based fade is identically 1, so the shader never needs the
      // original cluster index. Falling leaves can travel well beyond the view of their tree.
      const clipped = fl && kc === 1 && !AL.mode && pS === 1 && t.pop == null &&
        (!jr || ls.amt >= 1) && !DB('noShootCull') && cullShoots(t, q, VP, eye, W.wind, windCache.get(t).pose, a0, b);
      const n = clipped ? clipped.n : Math.floor((b - a0 - 1) / k) + 1,
        MC1 = mcOf(nd ? 'nd' : sh ? 'sleaf' : 'leaf'),
        // WebGL caps a vertex stride at 255 bytes (28*k*M); thinned WebGL draws fall back to one cluster per instance
        MCn = gl.isGPU || SHOOT_BYTES * k * MC1 <= 255 ? MC1 : 1;
      if (!n) continue;
      const template = nd ? 4 + (kn < 2 ? (d < (reduced ? 1 : 8) ? 0 : 1) : kn < 4 ? 2 : kn < 8 ? 3 : 4) : li;
      const draw = { t, g, q, m, ls, jr, b, kc, k, li, nd, kn, a0, clipped, n, MCn, template, transition: nd ? bundle : outline };
      if (!NS) draws[2].push(draw);
      else if (nd) {
        if (bundle < 1) draws[1].push(draw);
        if (bundle > 0) draws[3].push(draw);
      } else draws[outline === 1 && !jr ? 4 : 0].push(draw);
    }
    const leaves = (id, only = 2) => {
      // Legacy twig draws reuse the leaf program, even for a bare crown.
      if (!draws[only].length && !bk && !DB('noTwigCurves')) return;
      p = com(id, VP, eye, clip);
      u = p.u;
      if (bk) gl.uniform3fv(u('uBr'), bk);
      else if (!sh && only !== 1 && only !== 4) gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      if (u('uDbg')) gl.uniform1f(u('uDbg'), DB('vsLeaf') ? 1 : 0);
      if (u('uGales')) {
        gl.uniform4fv(u('uGales'), autumnGales(S.T));
        gl.uniform1f(u('uGaleLen'), GALE_LENGTH);
      }
      for (const draw of draws[only]) {
        const { t, g, q, m, ls, jr, b, kc, k, li, nd, kn, a0, clipped, n, MCn, transition } = draw;
        const ni = only === 3 ? 9 : draw.template,
          L = q.m[ni],
          nL = li === 2 ? 3 : q.nl,
          lk = li === 2 ? Math.sqrt(q.nl / 3) * 0.94 : 1;
        gl.uniform4f(u('uTr'), t.x, t.y, t.z, t.rot);
        gl.uniform4f(u('uTg'), g, t.sc * pop(t), t.ph, transition);
        gl.uniform4fv(u('uBend'), windCache.get(t).pose);
        // young trees carry few leaves per shoot: retire the same random leaves the autumn drop would, so they fill in smoothly with age
        gl.uniform4f(u('uLf'), q.L * pS, q.W * pS, (ls.amt * (q.ever ? 1 : lerp(0.07, 1, ss(0.1, 0.75, g)))) / (pS > 1 ? pS * pS * 10 : 1), ls.aut); // fewer than they are bigger: an open crown of distinct pieces
        gl.uniform4f(u('uSp'), nL, q.twig / lk, pS, q.ty);
        gl.uniform2f(u('uBl'), ls.bl, ((q.ever ? 1 : lerp(0.07, 1, ss(0.1, 0.75, g))) * 1.15) / (pS > 1 ? pS * pS * 10 : 1)); // y: keep at full leaf
        if (u('uFal')) {
          gl.uniform4f(u('uFal'), ls.dropStart ?? 1, jr, 1 - ss(0.93, 0.99, s), S.yr);
        }
        gl.uniform1f(u('uLife'), q.life);
        gl.uniform1f(u('uH'), q.H);
        gl.uniform1f(u('uDrp'), q.drp);
        gl.uniform1f(u('uKS'), (lk * Math.sqrt((fl ? kc : k) * (1 - t.fade)) * clamp(0.36 + g * 1.2, 0.5, 1) * lerp(0.75, 1, ss(0.15, 0.5, g))) / t.sc);
        if (!sh) {
          gl.uniform3fv(u('uCg'), ls.c);
          gl.uniform3fv(u('uCa'), q.a1);
          gl.uniform3fv(u('uCb'), nd ? q.bc : q.a2);
        }
        if (u('uNd')) gl.uniform1f(u('uNd'), nd ? L.nn : 0);
        if (u('uKn')) gl.uniform1f(u('uKn'), kn);
        if (u('uTh')) gl.uniform3f(u('uTh'), kc, a0, k);
        clusters(clipped || m, MCn, ni, clipped ? 0 : a0, k, n, u);
        const ck = q.ty === 4 ? 'Nd' : 'Leaf';
        if (window.__cullStat && window.__CS && m.cb) {
          // TEMP: how many of this draw's cluster vertices belong to clusters wholly outside the view
          const F = new Float32Array(m.cb), sc = g * t.sc * pop(t), cs = Math.cos(t.rot), sn = Math.sin(t.rot),
            rr = (q.L * 2.2 + q.twig * 1.2) * sc + 0.05, key = (sh ? 'sh' : clip > -90 ? 'rf' : bk ? 'bk' : 'main') + ck, st = (window.__CS[key] = window.__CS[key] || [0, 0]);
          for (let c = a0; c < b; c += k) {
            const x = F[c * SHOOT_WORDS] * sc, y = F[c * SHOOT_WORDS + 1] * sc, z = F[c * SHOOT_WORDS + 2] * sc;
            st[0] += L.nv;
            if (vis(VP, cs * x + sn * z + t.x, y + t.y, -sn * x + cs * z + t.z, rr)) st[1] += L.nv;
          }
        }
        if (DB('sk' + ck)) continue;
        RD(ck, 1);
        // Keep a small roundoff margin over the shader cutoff at 64 / uKn.
        const mesh = L.r[MCn],
          idx = nd && !DB('noNeedleRanges') ? mesh.ranges[Math.ceil(64 / kn + 1e-4)] || mesh : mesh;
        iv((sh ? 's' : '') + ck, (L.nv * n * idx.n) / mesh.n);
        gl.drawElementsInstanced(gl.TRIANGLES, idx.n, gl.UNSIGNED_SHORT, idx.offset, Math.ceil(n / MCn));
        RD(ck, 0);
        drawn += (idx.n / 3) * Math.ceil(n / MCn);
      }
      gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    };
    const curved = !bk && !DB('noTwigCurves');
    const sprays = NS && FULL && !DB('noNeedleSprays');
    const earlySprays = sprays && PRE && gl.isGPU && !DB('noSprayPre');
    const equal = PRE && gl.isGPU && !DB('noLeafEqual');
    // Let broadleaf and spray coverage hide each other before any expensive
    // shading. Opaque needles, distant outlines and wood can then hide both.
    // The fallback twig path needs the regular leaf program to stay bound.
    const ordered = NS && equal && curved && (!sprays || earlySprays) && !DB('noLeafOrder');
    if (NS && !ordered) {
      leaves('leafN', 1);
      if (sprays) {
        if (earlySprays) {
          gl.colorMask(false, false, false, false);
          leaves('leafSNP', 3);
          gl.colorMask(true, true, true, false);
          gl.depthMask(false);
          gl.depthFunc(gl.EQUAL);
        }
        leaves('leafSN', 3);
        if (earlySprays) {
          gl.depthFunc(gl.LEQUAL);
          gl.depthMask(true);
        }
      }
    }
    if (PRE) {
      gl.colorMask(false, false, false, false);
      leaves('leafP', NS ? 0 : 2);
      if (ordered && sprays) leaves('leafSNP', 3);
      gl.colorMask(true, true, true, true);
    }
    if (ordered) leaves('leafN', 1);
    if (outlines) leaves('leafD', 4);
    const colour = () => {
      if (PRE) {
        gl.depthMask(false);
        // Matching WebGPU vertex programs let the depth test reject transparent texels too.
        if (equal) gl.depthFunc(gl.EQUAL);
      }
      if (ordered && sprays) {
        gl.colorMask(true, true, true, false);
        leaves('leafSN', 3);
        gl.colorMask(true, true, true, true);
      }
      leaves(bk ? 'leafB' : sh ? 'leafS' : 'leaf', NS ? 0 : 2);
      if (PRE) {
        gl.depthFunc(gl.LEQUAL);
        gl.depthMask(true);
      }
    };
    if (!ordered) colour();
    // The opaque twig shader has no alpha test or discard in either depth-writing view.
    if (curved) {
      p = com(sh ? 'twigS' : 'twig', VP, eye, clip);
      u = p.u;
      if (u('uDbg')) gl.uniform1f(u('uDbg'), DB('vsLeaf') ? 1 : 0);
    }
    if (u('uTwig')) gl.uniform1f(u('uTwig'), 1);
    for (const [t, g, q, d, h, ls, , hidden] of vs) {
      if (hidden || t.dead === 1 || q.ty === 4) continue;
      const m = t.mesh, bare = 1 - ls.amt;
      // full detail keeps every twig, except inside a crown in full leaf beyond 30 m, where the leaves hide them anyway
      if (sh ? bare < 0.5 : FULL && !bk && lq < 2 ? bare < 0.2 && d > 30 : d * lq > lerp(13, 46, bare)) continue;
      // young trees carry few twigs: the brush of fine twigs only builds up as the crown matures
      const stride = reduced ? (sh ? 4 : mirror ? 8 : p2(clamp(d / 8, 1, 8))) : 1;
      const k = Math.max(stride, g < 0.3 ? 8 : g < 0.5 ? 4 : g < 0.7 ? 2 : 1, (FULL && !bk && lq < 2) || sh ? 1 : p2(clamp((d * lq) / lerp(7, 12, bare) / Math.sqrt(ql), 1, 8)));
      // Fade out the curvature before replacing each strip by a shorter template.
      const distance = !curved || sh || clip > -90 ? d : projectedRange(t, h, d);
      const z = distance * 0.42 / q.twig;
      const detail = !curved ? 1 : reduced && (sh || mirror) ? 0 : sh ? (lq > 2 ? 0 : 1) : 2 - ss(4, 10, z) - ss(13, 24, z);
      const level = detail <= 0 ? 4 : detail <= 1 ? 3 : 5, L = q.m[level];
      gl.uniform4f(u('uTr'), t.x, t.y, t.z, t.rot);
      gl.uniform4f(u('uTg'), g, t.sc * pop(t), t.ph, detail);
      gl.uniform4fv(u('uBend'), windCache.get(t).pose);
      gl.uniform4f(u('uSp'), q.nl, q.twig, 1, q.ty);
      gl.uniform1f(u('uLife'), q.life);
      gl.uniform1f(u('uH'), q.H);
      gl.uniform1f(u('uDrp'), q.drp);
      gl.uniform1f(u('uKS'), clamp(0.5 + g * 1.1, 0.5, 1) * (1 - t.fade) / t.sc); // thinned twigs stay their real length: no long loose sticks on young trees
      if (u('uCb')) gl.uniform3fv(u('uCb'), q.bc);
      // the twig stream for stride k holds only every k-th cluster that can carry a twig spray
      const tw = m.tw[k],
        a0 = lb(tw.tbs, g - q.life + 0.04),
        b = lb(tw.tbs, g),
        MCn = mcOf(sh ? 'stwig' : 'twig');
      if (b <= a0) continue;
      const clipped = curved && !sh && clip <= -90 && tw.cb && !AL.mode && t.pop == null &&
        !DB('noShootCull') && cullTwigs(t, q, VP, eye, W.wind, windCache.get(t).pose, a0, b, tw);
      const n = clipped ? clipped.n : b - a0;
      if (!n) continue;
      clusters(clipped || tw, MCn, level, clipped ? 0 : a0, 1, n, u);
      if (DB('skTwig')) continue;
      RD('Twig', 1);
      iv((sh ? 's' : '') + 'Twig', L.nv * n);
      gl.drawElementsInstanced(gl.TRIANGLES, L.r[MCn].n, gl.UNSIGNED_SHORT, 0, Math.ceil(n / MCn));
      RD('Twig', 0);
      drawn += (L.r[MCn].n / 3) * Math.ceil(n / MCn);
    }
    if (u('uTwig')) gl.uniform1f(u('uTwig'), 0);
    if (LF) trunks();
    if (ordered) colour();
  }
  function drawSolid(VP, eye, clip, sh, includeGround = !sh) {
    const p = com(sh ? 'solidS' : 'solid', VP, eye, clip),
      u = p.u,
      s = E.season;
    gl.uniform2f(
      u('uRd'),
      lerp(0.55, 1, ss(0.08, 0.28, s) * (1 - ss(0.72, 0.85, s) * 0.45) * (1 - ss(0.86, 1, s))),
      ss(0.12, 0.3, s) * (1 - ss(0.56, 0.68, s)),
    );
    if (!sh) {
      gl.uniform4fv(u('uTerrainAF'), window.__terrainAF || [4, 5, 18, 1]);
      gl.uniform3fv(u('uLc'), [0.2, 0.108, 0.042]); // freshly fallen leaves; the ledger browns and darkens them
    }
    gl.bindVertexArray(vSolid);
    if (!includeGround) gl.drawElements(gl.TRIANGLES, nSolid - terrainCount, gl.UNSIGNED_INT, terrainCount * 4);
    else gl.drawElements(gl.TRIANGLES, nSolid, gl.UNSIGNED_INT, 0);
  }
  function drawSky(mir) {
    const p = com('sky', C.VP, C.p, -99),
      u = p.u;
    gl.uniform3fv(u('uU'), C.u);
    gl.uniform3fv(u('uV'), C.v);
    gl.uniform3fv(u('uW'), C.w);
    gl.uniform2f(u('uF'), C.fx, C.fy);
    gl.uniform1f(u('uMir'), mir);
    gl.uniform2fv(u('uJ'), C.j);
    gl.uniform3fv(u('uSD'), E.sun);
    gl.uniform3fv(u('uSC'), E.sE);
    gl.uniform3fv(u('uMD'), E.moon);
    gl.uniform1f(u('uNight'), E.night * (1 - W.fog * 0.8));
    gl.uniform1f(u('uRot'), (S.tod / 24) * TAU);
    gl.bindVertexArray(VA0);
    gl.depthFunc(gl.LEQUAL);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  // Chunk positions, heights and biome weights are independent of the camera and season.
  const chunks = [];
  // Follow the actual edge, including a band of undergrowth behind the
  // first tree trunks. A circular cutoff leaves bare gaps on the long lobes.
  for (let j = -16; j < 16; j++)
    for (let i = -16; i < 16; i++) {
      const x = i * 4 + 2, z = j * 4 + 2;
      const edge = forestD(x,z);
      if (edge <= 9)
        chunks.push({ x, z, i, j, y: pl(x, z), bank: pondD(x, z) >= -3.2, density: edge > 6 ? 0.35 : 1 });
    }
  function drawGrass() {
    const p = com('grass', C.VP, C.p, -99),
      u = p.u,
      s = E.season;
    // season curves meet at the year wrap (s = 0 is 1 March): through winter last year's grass is matted down by snow
    // and frost onto the early-spring state, which keeps a straw thatch and some standing dead stems
    const lw = ss(0.85, 1, s),
      gh = lerp(0.66, 1.18, ss(0.04, 0.3, s)) * (1 - 0.38 * ss(0.6, 0.85, s)) * (1 - 0.09 * lw),
      den = lerp(1.0, 1.55, ss(0.08, 0.3, s) * (1 - 0.7 * ss(0.58, 0.8, s))) * (1 - 0.06 * lw),
      list = [];
    gl.uniform4f(
      u('uGs'),
      gh * (1 - 0.12 * W.cover),
      lerp(0.42, 1, ss(0.12, 0.34, s)) * (1 - 0.35 * ss(0.6, 0.8, s)) * (1 - 0.35 * lw),
      // late winter into early spring: last year's grass lies matted where the snow pressed it down
      1 + 0.5 * W.wet + 0.5 * W.cover + 0.7 * ss(0.8, 0.95, s) + 0.7 * (1 - ss(0.04, 0.14, s)) * (s < 0.5 ? 1 : 0),
      0,
    );
    for (const { x, y, z, i, j, bank, density } of chunks) {
      if (!bank || !vis(C.VP, x, y + 0.2, z, 3.1)) continue;
      if (OCC.hid && OCC.hid.has('g' + i + ',' + j)) continue;
      list.push([Math.hypot(x - C.p[0], z - C.p[2]), i, j, density]);
    }
    list.sort((a, b) => a[0] - b[0]);
    let cur = null;
    for (const [d, i, j, density] of list) {
      // instances needed by the chunk's nearest blade; each blade then thins itself by its own distance (grass.vs)
      const dd = Math.max(d - 3.8, 0),
        amount = optimized ? lerp(1, budget.grass, ss(2, 14, dd)) : 1,
        mul = ql * den * density * amount * (STc.obj > 0.5 && !DB('noStyle') ? 0.035 : 1), // cut paper: fewer, wider blades
        n0 = clamp(3800 * Math.pow(7 / Math.max(dd, 7), 1.05), 380, 3800) * mul,
        m = dd < (optimized ? 5 : 16) ? gA : dd < (optimized ? 21 : 34) ? gB : gC,
        // a chunk under 10 cm of snow everywhere: only the stiff stems stand, the first ~12% of the ids (grass.vs)
        n = fld.chunkMin(i, j) > 0.11 ? n0 * 0.12 : n0;
      if (m !== cur) {
        gl.bindVertexArray(m.v);
        cur = m;
      }
      gl.uniform2i(u('uCh'), i, j);
      gl.uniform4f(u('uN'), n, 1 / amount, mul, 3800);
      if (DB('skGrass')) continue;
      RD('Grass', 1);
      iv('Grass', m.nv * Math.ceil(n));
      gl.drawElementsInstanced(gl.TRIANGLES, m.n, gl.UNSIGNED_SHORT, 0, Math.ceil(n));
      RD('Grass', 0);
      drawn += (m.n / 3) * n;
    }
    if (s > 0.0) {
      const q = com('flower', C.VP, C.p, -99),
        v = q.u;
      gl.uniform4fv(v('uFb'), E.fl);
      gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
      gl.bindVertexArray(flw.v);
      for (const [d, i, j] of list) {
        const n = Math.round(520 * Math.min(1, ql + 0.1)) * clamp(Math.pow(14 / Math.max(d - 3.8, 14), 1.2), 0.12, 1);
        gl.uniform2i(v('uCh'), i, j);
        gl.uniform4f(v('uN'), Math.round(520 * Math.min(1, ql + 0.1)), 0, 0, 0);
        gl.drawElementsInstanced(gl.TRIANGLES, flw.n, gl.UNSIGNED_SHORT, 0, Math.ceil(n));
      }
      gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    }
  }
  // ----- plant candidates. Only the canopy changes after initialization.
  const PN = Math.round(64 * ql);
  const {ids: plIds, update: updatePlants} = plantSlots(chunks,PN,M0,G2,MS,HG,HS,can,CS);
  let plBuf = null;
  function plantLists() {
    if (!plBuf) {
      plBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, plBuf);
      updatePlants();
      gl.bufferData(gl.ARRAY_BUFFER, plIds, gl.DYNAMIC_DRAW);
      for (const v of [gP.v, gF.v]) {
        gl.bindVertexArray(v);
        gl.enableVertexAttribArray(1);
        gl.vertexAttribDivisor(1, 1);
      }
    } else {
      gl.bindBuffer(gl.ARRAY_BUFFER, plBuf);
      updatePlants((o,n)=>gl.bufferSubData(gl.ARRAY_BUFFER, o*4, plIds, o, n));
    }
  }
  let plCheck = true;
  const rings = Array.from({ length: 8 }, () => [0, 0, -99, 0]);
  let ri = 0;
  function drawPlants() {
    const s = E.season,
      up = ss(0.09, 0.24, s) * (1 - 0.8 * ss(0.7, 0.8, s)) * (1 - ss(0.86, 1, s)),
      p = com('plant', C.VP, C.p, -99),
      u = p.u;
    if (u('uDbg')) gl.uniform1f(u('uDbg'), DB('vsPlant') ? 1 : 0);
    gl.uniform4f(u('uPl'), up, Math.min(1, ss(0.5, 0.64, s) + (1 - ss(0.1, 0.2, s))), ss(0.07, 0.2, s) * (1 - ss(0.6, 0.74, s)), 0);
    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    const LST = !window.__nolst;
    if (LST && plCheck) {
      plantLists();
      plCheck = false;
    }
    gl.uniform1f(u('uLst'), 0);
    const ub = ss(0.07, 0.2, s) * (1 - ss(0.6, 0.74, s));
    gl.bindVertexArray(gP.v);
    for (const { x, y, z, i, j, plantOffset:o, cards, ferns } of chunks) {
        if (!vis(C.VP, x, y + 0.4, z, 3.2)) continue;
        const d = FULL && !optimized ? 0 : Math.hypot(x - C.p[0], z - C.p[2]);
        if (OCC.hid && OCC.hid.has('p' + i + ',' + j)) continue;
        const n = Math.round((FULL ? 64 : clamp(64 * (1.15 - d / 64), 12, 64)) * ql);
        gl.uniform2i(u('uCh'), i, j);
        // near chunks: ferns as real geometry, the other plants as cards; far chunks: everything as cards
        const nr = optimized ? d < budget.fern : FULL || d < 24;
        if (DB('skPlant')) continue;
        RD('Plant', 1);
        if (LST && (nr || optimized)) {
          // listed slots only: the slot ids ascend, so the first ones under n are this chunk's draw
          const cnt = (b, m) => {
              if (n >= PN) return m;
              let k = 0;
              while (k < m && plIds[b + k] < n) k++;
              return k;
            },
            nc = ub > 0.04 ? cnt(o + PN, cards) : 0,
            nf = up > 0.04 ? cnt(o, ferns) : 0;
          gl.uniform1f(u('uLst'), 1);
          if (nc) {
            gl.bindVertexArray(gP.v);
            gl.bindBuffer(gl.ARRAY_BUFFER, plBuf);
            gl.vertexAttribPointer(1, 1, FLT, false, 4, (o + PN) * 4);
            gl.uniform4f(u('uN'), n, 1, 2, 0);
            iv('Plant', gP.nv * nc);
            gl.drawElementsInstanced(gl.TRIANGLES, gP.n, gl.UNSIGNED_SHORT, 0, nc);
            drawn += (gP.n / 3) * nc;
          }
          if (nf) {
            gl.bindVertexArray(nr ? gF.v : gP.v);
            gl.bindBuffer(gl.ARRAY_BUFFER, plBuf);
            gl.vertexAttribPointer(1, 1, FLT, false, 4, o * 4);
            gl.uniform4f(u('uN'), n, 1, nr ? 1 : 3, 0);
            const depth=(x-C.p[0])*C.w[0]+(y-C.p[1])*C.w[1]+(z-C.p[2])*C.w[2]-3.4;
            const span=.92*.19*(.35+.65*up)*RH/(2*C.fy*Math.max(depth,.1));
            const fern=!nr ? gP : DB('fullFern')?gF:fernLevel(gF.levels,span);
            iv('Fern', fern.nv * nf);
            gl.drawElementsInstanced(gl.TRIANGLES, fern.n, gl.UNSIGNED_SHORT, fern.offset || 0, nf);
            drawn += (fern.n / 3) * nf;
          }
          gl.uniform1f(u('uLst'), 0);
          RD('Plant', 0);
          continue;
        }
        gl.bindVertexArray(gP.v);
        gl.uniform4f(u('uN'), n, 1, nr ? 2 : 0, 0);
        iv('Plant', gP.nv * n);
        gl.drawElementsInstanced(gl.TRIANGLES, gP.n, gl.UNSIGNED_SHORT, 0, n);
        drawn += (gP.n / 3) * n;
        if (nr) {
          gl.bindVertexArray(gF.v);
          gl.uniform4f(u('uN'), n, 1, 1, 0);
          iv('Fern', gF.nv * n);
          gl.drawElementsInstanced(gl.TRIANGLES, gF.n, gl.UNSIGNED_SHORT, 0, n);
          drawn += (gF.n / 3) * n;
        }
        RD('Plant', 0);
      }
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    const g = ss(0.49, 0.57, s) * (1 - ss(0.71, 0.76, s)) * (1 - W.cover);
    if (g > 0.02 && (!optimized || AL.mode ||
        site.some(([x,z,r]) => r > 0 && vis(C.VP, x, ter(x, z) + 0.25, z, r * 1.3 + 1)))) {
      const q = com('shroom', C.VP, C.p, -99),
        v = q.u;
      gl.uniform4fv(v('uSt'), site.flat());
      gl.uniform1f(v('uGrow'), g);
      gl.bindVertexArray(shr.v);
      gl.drawElementsInstanced(gl.TRIANGLES, shr.n, gl.UNSIGNED_SHORT, 0, 480);
    }
  }
  // ----- the wood beyond: every species photographed from eight sides, with and without leaves
  const IC = lowStart ? 96 : LOWSKY && !TEST ? 160 : 320,
    tI = [0, 1].map((i) => {
      const t = gl.createTexture();
      bt(14 + i, t, gl.TEXTURE_2D_ARRAY);
      // The first atlas stores leaf fraction, tint, occlusion and
      // coverage. Only visible texels need the second atlas of normals.
      gl.texStorage3D(gl.TEXTURE_2D_ARRAY, 7, i ? gl.RG8 : gl.RGBA8, IC * 4, IC * 2, 12);
      for (const [a, b] of [
        [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR],
        [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
        [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
        [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
      ])
        gl.texParameteri(gl.TEXTURE_2D_ARRAY, a, b);
      return t;
    }),
    impZ = [];
  function bakeWood() {
    const steps = bakeSteps();
    while (!steps.next().done) { /* synchronous desktop bake */ }
  }
  function* bakeSteps() {
    if (window.__nobake) return;
    impZ.length = 0;
    const f = gl.createFramebuffer(),
      r = gl.createRenderbuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, r);
    gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT24, IC * 4, IC * 2);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, r);
    gl.drawBuffers([gl.COLOR_ATTACHMENT0, gl.COLOR_ATTACHMENT1]);
    const os = E.season,
      ow = W.wind;
    W.wind = 0;
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.depthFunc(gl.LEQUAL);
    for (const [L, k] of IK.entries()) {
      const q = SP[k],
        g = 0.95,
        H = q.H * g * 1.1,
        Wd = Math.max(q.R * q.H * g * 1.32, H * 0.24);
      impZ.push(Wd, H);
      for (let b = 0; b < 2; b++) {
        E.season = b ? 0.9 : 0.32;
        const t = { x: 0, y: 0, z: 0, k, i: 0, rot: 0, sc: 1, ph: 0, gc: g, bush: 0, dead: b && !q.ever ? 2 : 0 };
        for (let i = 0; i < 2; i++)
          gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0 + i, tI[i], 0, L * 2 + b);
        gl.viewport(0, 0, IC * 4, IC * 2);
        gl.clearColor(0, 0, 0, 0);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        for (let a = 0; a < 8; a++) {
          const an = (a / 8) * TAU,
            F = [Math.sin(an), 0, Math.cos(an)],
            Rt = [F[2], 0, -F[0]];
          gl.viewport((a % 4) * IC, (a >> 2) * IC, IC, IC);
          const D = 40,
            VP = new Float32Array([
              Rt[0] / Wd,
              0,
              -F[0] / D,
              0,
              0,
              2 / H,
              0,
              0,
              Rt[2] / Wd,
              0,
              -F[2] / D,
              0,
              0,
              -1,
              0,
              1,
            ]);
          drawTrees([t], VP, [F[0] * 3, H * 0.5, F[2] * 3], -99, false, 0.01, Rt);
        }
      }
      yield L;
    }
    E.season = os;
    W.wind = ow;
    for (const i of [0, 1]) {
      bt(14 + i, tI[i], gl.TEXTURE_2D_ARRAY);
      gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    }
    gl.deleteFramebuffer(f);
    gl.deleteRenderbuffer(r);
  }
  function drawWood(VP, eye, clip, edge) {
    const p = com('imp', VP, eye, clip),
      u = p.u,
      s = E.season,
      a = [],
      b = [],
      c = [],
      z = [];
    for (const k of IK) {
      const l = leafState(k, { x: 1, z: 1 }, s),
        q = SP[k];
      a.push(...l.c);
      b.push(...q.a1);
      c.push(...q.a2);
      z.push(l.amt, l.aut);
    }
    const pad = (x, n) => {
      while (x.length < n) x.push(0);
      return new Float32Array(x);
    };
    gl.uniform3fv(u('uPg'), pad(a, 21));
    gl.uniform3fv(u('uPa'), pad(b, 21));
    gl.uniform3fv(u('uPb'), pad(c, 21));
    gl.uniform2fv(u('uPs'), pad(z, 14));
    gl.uniform2fv(u('uSz'), pad([...impZ], 14));
    gl.enable(gl.SAMPLE_ALPHA_TO_COVERAGE);
    gl.uniform1f(u('uEdge'), 0);
    gl.bindVertexArray(impV);
    gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nImp);
    if (edge || optimized) {
      if (!edge) gl.uniform1f(u('uEdge'), budget.edge);
      gl.bindVertexArray(impVE);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, nImpE);
    }
    gl.disable(gl.SAMPLE_ALPHA_TO_COVERAGE);
  }
  // shore and brook-bed pebbles as geometry: each stone is drawn while it covers about 1.5 px or more, with the denser
  // mesh once it is big on screen; smaller ones are left to the ground's pebble texture (P10)
  const pbL = [0, 1, 2, 3].map(() => [new Float32Array(4096 * 8), new Float32Array(4096 * 8)]),
    pbN = [0, 1, 2, 3].map(() => [0, 0]);
  // The banks never move. Reuse instance buffers while the camera is still,
  // using the unjittered view with a two-pixel margin for all TAA samples.
  let pebbleCamera = null, pebbleCull = false;
  function drawPebbles(VP, eye) {
    if (DB('noPeb') || !PEB.length) return;
    const m = C.VN, k = RH / (2 * C.fy);
    const cull = AL.mode === 0 && !DB('noPebCull');
    const refresh = !pebbleCamera || pebbleCull !== cull || pebbleCamera.k !== k ||
      m.some((v, i) => v !== pebbleCamera.m[i]) || eye.some((v, i) => v !== pebbleCamera.eye[i]);
    if (refresh) {
      pebbleCamera = { m, eye, k };
      pebbleCull = cull;
      for (const a of pbN) a[0] = a[1] = 0;
      // The longest archetype radius is 0.575 times its size. Alien stones can
      // also grow and float, so retain the original selection in those worlds.
      const fx = C.fx * (1 + 4 / RW), fy = C.fy * (1 + 4 / RH),
        sx = Math.sqrt(1 + fx * fx) * 0.58, sy = Math.sqrt(1 + fy * fy) * 0.58;
      const { u, v, w } = C;
      for (let i = 0; i < PEB.length; i += 8) {
        const dx = PEB[i] - eye[0], dy = PEB[i + 1] - eye[1], dz = PEB[i + 2] - eye[2],
          z = dx * w[0] + dy * w[1] + dz * w[2], size = PEB[i + 3];
        if (z < -0.3) continue;
        if (cull && (Math.abs(dx * u[0] + dy * u[1] + dz * u[2]) > fx * z + sx * size ||
                     Math.abs(dx * v[0] + dy * v[1] + dz * v[2]) > fy * z + sy * size)) continue;
        const px = (size * k) / Math.max(Math.sqrt(dx * dx + dy * dy + dz * dz), 0.1);
        if (px < (optimized ? 4 : 1.5)) continue;
        const a = Math.floor((PEB[i + 7] * 37.7) % 1 * 4), l = px > (optimized ? 28 : 14) ? 0 : 1;
        let L = pbL[a][l];
        const n = pbN[a][l];
        if ((n + 1) * 8 > L.length) {
          const grow = new Float32Array(L.length * 2);
          grow.set(L);
          L = pbL[a][l] = grow;
        }
        for (let j = 0; j < 8; j++) L[n * 8 + j] = PEB[i + j];
        pbN[a][l] = n + 1;
      }
    }
    com('pebble', VP, eye, -99);
    for (let a = 0; a < 4; a++)
      for (let l = 0; l < 2; l++) {
        const n = pbN[a][l], g = PBA[a][l];
        if (!n) continue;
        if (refresh) {
          gl.bindBuffer(gl.ARRAY_BUFFER, g.ib);
          if (n > g.cap) {
            g.cap = pbL[a][l].length / 8;
            gl.bufferData(gl.ARRAY_BUFFER, pbL[a][l], gl.DYNAMIC_DRAW);
          } else gl.bufferSubData(gl.ARRAY_BUFFER, 0, pbL[a][l], 0, n * 8);
        }
        gl.bindVertexArray(g.v);
        gl.drawElementsInstanced(gl.TRIANGLES, g.n, gl.UNSIGNED_SHORT, 0, n);
        drawn += (g.n / 3) * n;
      }
  }
  function drawWater(scene, probe = false) {
    const p = com('water', C.VP, C.p, -99),
      u = p.u;
    bt(7, tg.rf.t);
    bt(25, scene);
    bt(11, tg.dep);
    gl.uniform3fv(u('uFw'), C.w);
    gl.uniform2f(u('uZAB'), -(700 + 0.12) / (700 - 0.12), (-2 * 700 * 0.12) / (700 - 0.12));
    gl.uniform2f(u('uRes'), RW, RH);
    gl.uniform1f(u('uIce'), W.ice);
    gl.uniform1f(u('uRain'), W.rain);
    gl.uniform4fv(u('uRings'), rings.flat());
    gl.bindVertexArray(vQ);
    if (probe) return gl._probeWater(tg.rf, tg.ms);
    gl.enable(gl.BLEND);
    gl.blendFuncSeparate(gl.ONE_MINUS_DST_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disable(gl.BLEND);
  }
  const airflow = createAirflow();
  function partList() {
    const s = E.season,
      L = [];
    if (W.rain > 0.03) L.push([0, [22, 14, 22], 2600 * W.rain]);
    // snow in two depths: the near flakes you see fall, and a deep box of distant ones that thickens the air
    if (W.snow > 0.03) L.push([1, [64, 26, 64], 30000 * Math.pow(W.snow, 1.3), null, 1], [1, [20, 16, 20], 22800 * W.snow]);
    // autumn leaves are no particles: each falls from its own twig to its own spot (leaf.vs). Spring petals are.
    const pet = ss(0.13, 0.155, s) * (1 - ss(0.19, 0.22, s));
    if (pet > 0.02) L.push([2, [26, 8, 26], 380 * pet, [0.85, 0.66, 0.7]]);
    const ff =
      (1 - E.night) *
      (ss(0.17, 0.21, s) * (1 - ss(0.27, 0.31, s)) + 0.7 * ss(0.36, 0.4, s) * (1 - ss(0.47, 0.52, s))) *
      (1 - W.rain) *
      (1 - W.fog);
    if (ff > 0.05) L.push([3, [26, 6, 26], 240 * ff]);
    // the drift wind's ground sheet: snow streaming off the drifts, or the fallen leaves skittering in a gale
    // (part.vs gates each by the ledger under it); and snow knocked off the loaded crowns
    const dr = W.drift || 0;
    if (dr > 0.05 && W.cover > 0.05) L.push([4, [30, 4, 30], 9000 * dr, null, dr]);
    else if (dr > 0.05 && s > 0.55 && s < 0.95) L.push([5, [26, 4, 26], 1400 * dr, [0.3, 0.16, 0.06], dr]);
    const ul = W.cover * ss(0.45, 1.1, W.wind) * (1 - ss(0.1, 0.4, W.snow));
    if (ul > 0.03) L.push([6, [26, 12, 26], 260 * ul]);
    return L;
  }
  function drawParts(L, air) {
    gl.enable(gl.BLEND);
    gl.depthMask(false);
    // Draw after temporal resolve in its stable projection. The depth buffer
    // still belongs to the jittered scene, whose nearest texel is unchanged
    // for the sub-half-pixel Halton offsets used by the camera.
    const { u } = com('part', C.VN, C.p, -99);
    gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ZERO, gl.ONE);
    gl.uniform4f(u('uAir'), air[0], air[1], air[2], air[3]);
    gl.uniform3fv(u('uRt'), C.u);
    gl.uniform3fv(u('uUp'), C.v);
    gl.bindVertexArray(vQ);
    for (const [ty, b, n, c, dr] of L) {
      gl.uniform2f(u('uPart'), (2 * C.fy) / RH, n);
      gl.uniform1f(u('uTy'), ty);
      gl.uniform3fv(u('uBx'), b);
      if (u('uLc')) gl.uniform3fv(u('uLc'), c || [1, 1, 1]);
      if (u('uDr')) gl.uniform1f(u('uDr'), dr || 0);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, Math.ceil(n));
    }
    gl.depthMask(true);
    gl.disable(gl.BLEND);
  }

  // ----- sky painting
  let pa = 0,
    pb = 1,
    pc = 2,
    row = 0,
    skM = 1;
  function skyBand(n) {
    const p = PG.pano,
      u = p.u;
    gl.useProgram(p.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, pano[pc].f);
    gl.viewport(0, 0, SW, SH);
    gl.enable(gl.SCISSOR_TEST);
    gl.scissor(0, row, SW, n);
    if (row === 0) {
      skyU = {
        sun: E.sun,
        L: E.L,
        LE: E.day ? E.LEc : mul(E.LEc, 0.45),
        hill: E.hill,
        cov: W.cov,
        dk: W.dark,
        nt: E.night,
        fog: W.fog,
        t: S.t,
      };
    }
    const q = skyU;
    gl.uniform3fv(u('uSun'), q.sun);
    gl.uniform3fv(u('uLd'), q.L);
    gl.uniform3fv(u('uLc'), q.LE);
    gl.uniform3fv(u('uHill'), q.hill);
    gl.uniform2f(u('uRes'), SW, SH);
    gl.uniform2f(u('uOff'), q.t * 0.0032 * 1.4, q.t * -0.0016 * 1.4);
    gl.uniform1f(u('uCv'), q.cov);
    gl.uniform1f(u('uDk'), q.dk);
    gl.uniform1f(u('uNt'), q.nt);
    gl.uniform1f(u('uFl'), W.fl * 0.6);
    gl.uniform1f(u('uHz'), 1 + 4 * q.fog);
    gl.uniform1f(u('uMorph'), q.t * 0.004);
    {
      const X = xeno();
      gl.uniform3fv(u('uBR'), X.br);
      gl.uniform3fv(u('uBO'), X.bo);
      gl.uniform3fv(u('uStar'), X.star);
    }
    gl.uniform1i(u('uSt'), LOWSKY ? 44 : 56);
    bt(12, tN3, gl.TEXTURE_3D);
    gl.bindVertexArray(VA0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.disable(gl.SCISSOR_TEST);
    row += n;
    if (row >= SH) {
      row = 0;
      bt(0, pano[pc].t);
      gl.generateMipmap(T2);
      const o = pa;
      pa = pb;
      pb = pc;
      pc = o;
      return true;
    }
    return false;
  }
  let skyU = null;
  const skyAll = () => {
    row = 0;
    skyBand(SH);
    const k = pa;
    skM = 1;
    return k;
  };

  // ----- one frame
  // measurement: bounds that never decide, so every point takes all six taps
  const shmOff = (() => {
    const t = gl.createTexture();
    bt(18, t);
    gl.texImage2D(T2, 0, gl.RG32F, 1, 1, 0, gl.RG, FLT, new Float32Array([-1, 2]));
    for (const a of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(T2, a, gl.NEAREST);
    return t;
  })();
  function bindAll() {
    bt(11, null);
    bt(0, pano[pa].t);
    bt(1, pano[pb].t);
    bt(2, tH);
    bt(3, tM);
    bt(4, tC);
    bt(13, tG2);
    bt(5, tS);
    bt(6, tX, gl.TEXTURE_2D_ARRAY);
    bt(14, tI[0], gl.TEXTURE_2D_ARRAY);
    bt(15, tI[1], gl.TEXTURE_2D_ARRAY);
    bt(22, activeSV.t);
    bt(24, tFl);
    bt(26, tPd);
  }
  const quad = (p, d, fn, partial = false) => {
    gl.useProgram(p.p);
    gl.bindFramebuffer(gl.FRAMEBUFFER, d ? d.f : null);
    // These triangles overwrite the full target. WebGPU can initialize the
    // render pass on chip instead of loading every pixel from the last frame.
    if (gl.isGPU && !partial) gl.clear(gl.COLOR_BUFFER_BIT);
    const w = d ? d.w : cv.width,
      h = d ? d.h : cv.height;
    gl.viewport(0, 0, w, h);
    if (p.u('uRes')) gl.uniform2f(p.u('uRes'), w, h);
    fn(p.u);
    gl.bindVertexArray(VA0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  const fld = createField(gl, { h, PG, quad });
  const STc = Object.fromEntries(Object.keys(ST).map((k) => [k, 0])); // style controls as drawn (eased toward ST)
  let pX = 1; // last frame's exposure, for the cut-paper pieces
  let stK = -1; // stop-motion: the current step
  let PRO = {};
  // Per-pass GPU timing (dev): set window.__gpuprof = 1, read R.gpu for smoothed ms per pass.
  const TQ = gl.getExtension('EXT_disjoint_timer_query_webgl2'),
    gpuQ = [],
    gpuT = {};
  let gpuCur = null;
  const gpuMark = (n) => {
    if (gl.isGPU) {
      if (window.__gpuprof) gl._mark(n);
      return;
    }
    if (!TQ || !window.__gpuprof) return;
    if (gpuCur) {
      gl.endQuery(TQ.TIME_ELAPSED_EXT);
      gpuQ.push([n, gpuCur]);
      gpuCur = null;
    }
    if (n !== 'end') {
      gpuCur = gl.createQuery();
      gl.beginQuery(TQ.TIME_ELAPSED_EXT, gpuCur);
    }
    while (gpuQ.length && gl.getQueryParameter(gpuQ[0][1], gl.QUERY_RESULT_AVAILABLE)) {
      const [k, q] = gpuQ.shift();
      if (!gl.getParameter(TQ.GPU_DISJOINT_EXT)) {
        const ms = gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6;
        gpuT[k] = gpuT[k] == null ? ms : gpuT[k] * 0.9 + ms * 0.1;
      }
      gl.deleteQuery(q);
    }
  };
  const mark = (n) => {
    PRO[n] = Math.round((drawn - (PRO._ || 0)) / 1e3);
    PRO._ = drawn;
    gpuMark(n);
  };
  function render() {
    frameSteps(false).next();
  }
  function* frameSteps(staged) {
    // an alien world's own tree species (sim/alien.js xenoFlora): regrow lazily (the mesh pool is keyed by flora) and
    // re-bake the distant impostors from the new trees
    if (applyFlora(xenoFlora())) {
      for (const t of trees) t.mesh = null;
      for (const t of far) t.mesh = null;
      bakeWood();
    }
    if (gl.isGPU) gl._earthLighting(optimized && !AL.mode && STc.ir <= 0.5 &&
      STc.obj <= 0.5 && !DB('noSV'));
    fr++;
    windFrame++;
    drawn = 0;
    PRO = {};
    for (const k in INV) delete INV[k];
    C = camera(RW / RH);
    const still = optimized && hist > 0 && C.VN.every((v, i) => v === PVP[i]);
    for (const t of trees) t.gc = grow(t, S.T);
    for (const t of far) t.gc = t.g;
    {
      const y = Math.floor(S.T);
      if (y !== siteY) {
        siteY = y;
        site = rings0(y);
        clearing();
      }
    }
    if ((TEST && !window.__bench) || fr % 12 === 1) canopy();
    if (!DB('noSV')) skyVol();
    gpuMark('start');
    bindAll();
    fld.update(S.T, optimized);
    if (tg.skylight) {
      quad(PG.skylight, tg.skylight, (u) => gl.uniform1f(u('uSkM'), skM));
      bt(23, tg.skylight.t);
    }
    // shadow cascades are fixed in the world, not carried with the camera: the inner one covers the whole meadow,
    // the outer one the wood's edge, so a shadow looks the same however near or far it is seen from
    S0 = cascade(48, [0, 2, 0]);
    S1n = cascade(92, [0, 3, 0]);
    gl.enable(gl.DEPTH_TEST);
    gl.depthMask(true);
    gl.depthFunc(gl.LEQUAL);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fSh);
    gl.disable(gl.SCISSOR_TEST);
    gl.enable(gl.POLYGON_OFFSET_FILL);
    // Constant offset uses depth format units. Two D16 steps would
    // introduce an extra 8 to 11 mm of separation from the receiver.
    gl.polygonOffset(optimized ? 1.6 * SZ / 8192 : 1.6, compactDepth ? 0 : 2);
    const le = add(C.p, E.L, 1);
    castsShadow = !AL.mode && STc.obj <= 0.5 && !DB('noCasterCull') &&
      treeShadowTest(C.VP, E.L, W.wind, WY, RW, RH, SZ);
    if (lum(E.LE) > 0.004 && !DB('noSh')) {
      // When both cascades are redrawn, clear once at pass start. A partial
      // clear would reload the entire atlas and draw two depth-only quads.
      if (S1n) gl.clear(gl.DEPTH_BUFFER_BIT);
      gl.enable(gl.SCISSOR_TEST);
      for (const k of S1n ? [0, 1] : [0]) {
        gl.viewport(k * SZ, 0, SZ, SZ);
        gl.scissor(k * SZ, 0, SZ, SZ);
        if (!S1n) gl.clear(gl.DEPTH_BUFFER_BIT);
        const m = k ? S1n : S0;
        if (!DB('shT')) drawTrees(trees, m, le, -99, true, k ? 2.6 : 1.6, null, k ? S0 : null);
        if (!DB('shF')) drawTrees(far, m, le, -99, true, k ? 5 : 3, null, k ? S0 : null);
        if (!DB('shS')) drawSolid(m, le, -99, true);
      }
    }
    mark('shadow');
    if (staged) yield 'Painting reflections';
    if (S1n) S1 = S1n;
    S1n = null;
    gl.disable(gl.SCISSOR_TEST);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    const useBounds = lum(E.LE) > 0.004 && !DB('noSh') && !DB('noSB') &&
      (DB('bounds') || (!optimized && RW * RH > SZ * SZ * 0.11));
    if (useBounds) shadowBounds();
    bt(18, useBounds && !DB('noShM') ? shm[1].t : shmOff);
    const pond =
      vis(C.VP, PC[0], WY, PC[1], 5.2) ||
      BROOK.some((L) => {
        for (let i = 20; i < L.length * 0.75; i += 22) {
          const p = L[i];
          if (Math.hypot(p[0] - C.p[0], p[1] - C.p[2]) < 46 && vis(C.VP, p[0], WY, p[1], 2.6)) return true;
        }
        return false;
      });
    const reflect = pond && !DB('noRf');
    const water = pond && !DB('noWater');
    const demand = gl.isGPU && !optimized && water && reflect && (window.__waterDemand ?? tg.wide);
    function mirror() {
      const R = new Float32Array([1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1, 0, 0, 2 * WY, 0, 1]),
        VP = mm(C.VP, R),
        eye = [C.p[0], 2 * WY - C.p[1], C.p[2]];
      if (demand) drawWater(tg.col.t, true);
      gl.bindFramebuffer(gl.FRAMEBUFFER, tg.rf.f);
      gl.viewport(0, 0, tg.rf.w, tg.rf.h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (demand) gl._blockWater();
      if (!DB('rfS')) drawSolid(VP, eye, WY + 0.005, false);
      if (!DB('rfT')) drawTrees(trees, VP, eye, WY, false, 2.4);
      if (!DB('rfW')) drawWood(VP, eye, WY, 1);
      drawSky(1);
      bt(7, tg.rf.t);
      gl.generateMipmap(T2);
    }
    // With a stationary camera reuse the mirror for at most one frame.
    // Ripples, wakes and surface lighting update on every frame.
    const reuse = still && (quality === 'performance' || quality === 'low') &&
      tg.lastMirror === fr - 1 && Math.abs(S.T - tg.refTime) <= 0.01 && W.fl < 0.01;
    if (reflect && !demand && !reuse) {
      mirror();
      tg.lastMirror = W.fl < 0.01 ? fr : null;
      tg.refTime = S.T;
    }
    mark(demand ? 'bounds' : 'reflect');
    if (staged) yield 'Drawing the meadow';
    // WebGPU can write resolved colour at the end of each scene pass. The
    // opaque pass resolves into cmp if the water needs to sample it. That keeps
    // the water's own resolve destination separate until refraction is done.
    // Per-category profiling splits the opaque pass, so keep explicit blits there.
    // Compact color needs an explicitly rounded average. Combine it with depth extraction.
    const inline = gl.isGPU && !tg.single && !tg.compact && !window.__gpuprof && !DB('noInlineResolve') && !DB('noBlit');
    const blit = inline || tg.single ? gl.DEPTH_BUFFER_BIT : gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT;
    if (gl.isGPU) gl._resolveTo(tg.ms, inline ? (water ? tg.cmp.f : tg.col.f) : null, inline && !water);
    gl.bindFramebuffer(gl.FRAMEBUFFER, tg.ms);
    gl.viewport(0, 0, RW, RH);
    gl.colorMask(true, true, true, true);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.colorMask(true, true, true, false);
    const solidDepth = gl.isGPU && !DB('noSolid') && !DB('noSolidDepth');
    if (solidDepth) {
      // Reuse the caster shader with the camera matrix and include the
      // ground. Rocks and banks can then hide vegetation and pebbles.
      gl.colorMask(false, false, false, false);
      drawSolid(C.VP, C.p, -99, true, true);
      gl.colorMask(true, true, true, false);
      mark('solid depth');
    }
    // opaque occluders first and the heavy ground shader after them, so ground hidden by grass and plants is
    // rejected by the depth test instead of shaded
    if (!DB('noTrees')) drawTrees(trees, C.VP, C.p, -99, false, 1);
    mark('trees');
    drawGrass();
    mark('grass');
    drawPlants();
    mark('plants');
    if (!solidDepth) {
      if (!DB('noSolid')) drawSolid(C.VP, C.p, -99, false);
      mark('solid');
    }
    drawPebbles(C.VP, C.p);
    mark('pebbles');
    if (!DB('noEdge')) drawTrees(far, C.VP, C.p, -99, false, 1.4);
    mark('edge');
    if (solidDepth) {
      // Only shade ground samples that survived all foreground geometry.
      gl.depthMask(false);
      gl.depthFunc(gl.EQUAL);
      drawSolid(C.VP, C.p, -99, false);
      gl.depthFunc(gl.LEQUAL);
      gl.depthMask(true);
      mark('solid');
    }
    if (!DB('noWood')) drawWood(C.VP, C.p, -99);
    gl.colorMask(true, true, true, true);
    if (!DB('noSky')) drawSky(0);
    mark('wood');
    if (window.__occq) occQuery();
    if (water) {
      // the water refracts the real scene beneath it: resolve the opaque scene (colour and depth) first, so the water,
      // drawn into the multisampled target, can read it without a feedback loop
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, tg.ms);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, tg.col.f);
      gl.blitFramebuffer(0, 0, RW, RH, 0, 0, RW, RH, blit, gl.NEAREST);
      if (tg.single) {
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, tg.cmp.f);
        gl.blitFramebuffer(0, 0, RW, RH, 0, 0, RW, RH, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      }
      // Use all opaque depth samples to skip reflections hidden behind a
      // bank or foreground object. Keep the earlier order for WebGL.
      if (demand) {
        mirror();
        mark('reflect');
      }
      // One final draw, then only resolved colour and multisampled depth survive.
      if (inline) gl._resolveTo(tg.ms, tg.col.f, true);
      gl.bindFramebuffer(gl.FRAMEBUFFER, tg.ms);
      gl.viewport(0, 0, RW, RH);
      drawWater(inline || tg.single ? tg.cmp.t : tg.col.t);
    }
    mark('sky+water');
    if (staged) yield 'Lighting the meadow';
    gl.bindFramebuffer(gl.READ_FRAMEBUFFER, tg.ms);
    gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, tg.col.f);
    if (!DB('noBlit')) {
      // The opaque resolve is still valid outside the water footprint.
      const local = demand && tg.compact && window.__waterTiles !== 0;
      gl.blitFramebuffer(0, 0, RW, RH, 0, 0, RW, RH, blit, gl.NEAREST, local);
    }
    gl.disable(gl.DEPTH_TEST);
    const pu = (u) => {
      const A = -(700 + 0.12) / (700 - 0.12),
        B = (-2 * 700 * 0.12) / (700 - 0.12);
      if (u('uPj')) gl.uniform4f(u('uPj'), C.fx, C.fy, A, B);
      if (u('uJt')) gl.uniform2fv(u('uJt'), C.j);
      for (const [n, v] of [
        ['uCm', C.p],
        ['uU', C.u],
        ['uV', C.v],
        ['uW', C.w],
      ])
        if (u(n)) gl.uniform3fv(u(n), v);
      if (u('uFr')) gl.uniform1f(u('uFr'), fr);
      if (u('uLightScale')) gl.uniform1f(u('uLightScale'), budget.lighting);
    };
    // incident metering (P8): the light falling on what is looked at (the sky the subject sees, from the volume),
    // not reflected light, so snow, a dark trunk or the sky in frame do not swing it. Points 1.5 m up along the line
    // of sight from the orbit target; normalised to the open meadow (~0.5 here: the clearing is ringed by 20 m wood), so only shade opens the exposure up (by a bit
    // under half its stops, as the eye does)
    if (svD && !DB('noSV') && (fr % 4 === 0 || TEST)) {
      // a power mean (p 4) over a fan of points across the view: exposure keys on the lit part of the frame and lets
      // the shaded masses go dark (P3), as a photographer metering the subject does
      let m = 0;
      for (const k of [0.6, 1, 1.6, 2.5])
        for (const l of [-0.35, 0, 0.35]) {
          const x = C.p[0] + (C.w[0] + C.u[0] * l) * cam.d * k,
            z = C.p[2] + (C.w[2] + C.u[2] * l) * cam.d * k;
          m += svAt(svD, x, pl(x, z) + 1.5, z) ** 4 / 12;
        }
      m = m ** 0.25;
      svCam += (m - svCam) * (TEST && !window.__live ? 1 : 0.25);
    }
    const E0 = E.exp * ad * Math.pow(clamp(svCam / 0.5, 0.08, 1), -(window.__svx ?? 0.45));
    pX = E0;
    bt(11, tg.dep);
    bt(8, tg.col.t);
    const GP = !window.__noPyr && !DB('noGi');
    if (GP) {
      tg.pl.forEach((d, l) => {
        for (const t of [tg.zp, tg.cp]) {
          bt(l ? (t === tg.zp ? 19 : 20) : 0, t);
          gl.texParameteri(T2, gl.TEXTURE_BASE_LEVEL, Math.max(0, l - 1));
          gl.texParameteri(T2, gl.TEXTURE_MAX_LEVEL, Math.max(0, l - 1));
        }
        if (!l) {
          bt(19, null);
          bt(20, null);
        }
        quad(PG.pyr, d, (u) => gl.uniform1f(u('uLv'), l - 1));
      });
      for (const [t, k] of [
        [tg.zp, 19],
        [tg.cp, 20],
      ]) {
        bt(k, t);
        gl.texParameteri(T2, gl.TEXTURE_BASE_LEVEL, 0);
        gl.texParameteri(T2, gl.TEXTURE_MAX_LEVEL, tg.pl.length - 1);
      }
      bt(0, pano[pa].t);
    }
    if (!DB('noGi'))
      quad(PG.gi, tg.gi, (u) => {
        pu(u);
        gl.uniform1f(u('uPyr'), GP ? tg.pyrK : 99);
      });
    mark('resolve+gi');
    if (!DB('noVol')) quad(PG.vol, tg.vol, (u) => {
      pu(u);
      gl.uniformMatrix4fv(u('uS0'), false, S0);
      gl.uniformMatrix4fv(u('uS1'), false, S1);
      gl.uniform3fv(u('uL'), E.L);
      // background aerosol by season: cold winter air is dry and clean, late summer air is humid and hazy
      const sz = E.season, wn = Math.max(ss(0.74, 0.86, sz), 1 - ss(0.08, 0.2, sz));
      gl.uniform1f(u('uDen'), 0.0018 * (1 - (window.__aer ?? 0.75) * wn) + 0.032 * W.fog + 0.006 * W.rain);
      gl.uniform1f(u('uMist'), W.fog);
      gl.uniform1f(u('uCov'), W.cov);
      gl.uniform2f(u('uCO'), S.t * 0.0032, S.t * -0.0016);
    });
    mark('vol');
    bt(9, tg.gi.t);
    bt(10, tg.vol.t);
    if (!DB('noComp')) quad(PG.comp, tg.cmp, (u) => {
      pu(u);
      const pap = STc.obj > 0.5 && !DB('noStyle'); // paper pieces are display colours: no GI, no air light
      gl.uniform3fv(u('uLE'), pap ? [0, 0, 0] : E.LE);
      gl.uniform1f(u('uGI'), pap ? 0 : S_gi);
      gl.uniform1f(u('uFd'), 0.016 + 0.06 * W.fog);
    });
    const nh = 1 - hi;
    bt(8, tg.cmp.t);
    bt(9, tg.h[hi].t);
    if (!DB('noTaa')) quad(PG.taa, tg.h[nh], (u) => {
      pu(u);
      gl.uniform1f(u('uExp'), E0);
      bt(10, tg.dn[3 - tg.bloomStart].t);
      gl.uniform1f(u('uLT'), DB('noBloom') ? 0 : (window.__lt ?? 0.35));
      gl.uniformMatrix4fv(u('uPV'), false, PVP || C.VN);
      gl.uniform1f(u('uStill'), still ? 1 : 0);
      gl.uniform1f(u('uMixK'), hist ? Math.max(1 / (hist + 1), TEST && !window.__live && !window.__bench ? 0.04 : 0.12) : 1);
    });
    mark('comp+taa');
    if (staged) yield 'Finishing the view';
    hi = nh;
    hist++;
    PVP = C.VN;
    // exposure is set for the light, not metered from the frame: turning towards a dark trunk or the sky must not
    // brighten or darken the scene. The meter only runs for test diagnostics.
    bt(8, tg.h[hi].t);
    if (TEST && !window.__live && !window.__bench) {
      quad(PG.meter, tg.mt, pu);
      const d = new Float32Array(576);
      gl.readPixels(0, 0, 16, 9, gl.RGBA, FLT, d);
      meterG = meterOf(d);
    }
    mark('meter');
    ad += (2.25 * (1 - 0.42 * W.cover) - ad) * (TEST && !window.__live ? 1 : 0.05); // snow brightens the scene: expose down
    // no autofocus depth of field: focus must not shift with whatever is in the middle of the frame. With no
    // aperture the lens pass was an exact copy, so the TAA output is used directly, copied only when particles
    // must be drawn over it (they must stay out of the TAA history)
    let src = tg.h[hi];
    const air = airflow.sample(S.t, W);
    const particles = DB('noParticles') ? [] : partList();
    if (particles.length) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, tg.h[hi].f);
      gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, tg.lens.f);
      gl.blitFramebuffer(0, 0, RW, RH, 0, 0, RW, RH, gl.COLOR_BUFFER_BIT, gl.NEAREST);
      gl.bindFramebuffer(gl.FRAMEBUFFER, tg.lens.f);
      gl.viewport(0, 0, RW, RH);
      bindAll();
      bt(11, tg.dep);
      drawParts(particles, air);
      gl.disable(gl.DEPTH_TEST);
      src = tg.lens;
    }
    mark('particles');
    const src0 = src;
    if (!DB('noBloom')) tg.dn.forEach((d, i) => {
      bt(8, src.t);
      quad(PG.down, d, (u) => {
        gl.uniform1f(u('uTh'), i ? 0 : E0);
      });
      src = d;
    });
    let hb = tg.dn.at(-1);
    for (let i = tg.up.length - 1; i >= 0 && !DB('noBloom'); i--) {
      bt(8, hb.t);
      bt(9, tg.dn[i].t);
      quad(PG.up, tg.up[i], () => {});
      hb = tg.up[i];
    }
    // style layer: ease toward the chosen point in style space (a smooth change, never a switch), then skip both
    // passes entirely while the image is physical
    let sOn = 0;
    for (const k in ST) {
      STc[k] += (ST[k] - STc[k]) * (TEST && !window.__live ? 1 : 0.06);
      if (Math.abs(STc[k] - ST[k]) < 1e-3) STc[k] = ST[k];
      if (k !== 'ir') sOn = Math.max(sOn, STc[k]); // infrared lives in the scene shaders, not the style passes
    }
    sOn = sOn > 0.003 && !DB('noStyle');
    if (sOn && !tg.sty) {
      gl.activeTexture(gl.TEXTURE0 + 8);
      tg.ensureStyles();
      stK = -1;
    }
    bt(8, src0.t);
    bt(9, hb.t);
    // stop motion: the styled picture changes only 12 times a second (the world underneath runs smoothly); between
    // steps every style input is held, so only the last pass draws
    let hold = false;
    if (sOn && STc.stp > 0.5 && !TEST) {
      const k = Math.floor(performance.now() / 83.3);
      hold = k === stK;
      stK = k;
    }
    if (!DB('noFinal') && !hold) quad(PG.final, sOn ? tg.sty : null, (u) => {
      gl.uniform1f(u('uExp'), E0);
      bt(10, tg.dn[3 - tg.bloomStart].t);
      gl.uniform1f(u('uLT'), DB('noBloom') ? 0 : (window.__lt ?? 0.35));
      gl.uniform1f(u('uFr'), TEST ? 1 : fr);
      gl.uniform1f(u('uPap'), STc.obj > 0.5 && !DB('noStyle') ? 1 : 0); // paper pieces: display colours already
      gl.uniform4fv(u('uAlA'), alienParams()[0]); // alien world: global hue turn
      gl.uniform1f(u('uBloom'), optimized ? 0.0575 : 0.05);
      gl.uniform1f(u('uSh2'), 1.8 + 2 * (1 - rs)); // light sharpening to offset TAA softness
      gl.uniform1f(u('uZone'), DB('zone') ? 1 : 0); // calibration: Adams zone false colour (docs/design C)
      // AgX over 10.5 stops instead of its stock 16.5: the stock range left the darkest 1% of a sunny frame at 0.21 and read as haze
      gl.uniform3f(u('uAgx'), -8.5, 10.5, 1.6);
      gl.uniform1f(u('uSat'), lerp(0.9, 0.76, E.night) * (1 - 0.12 * W.dark));
      const w = ss(0.35, 0.05, E.sun[1]) * (1 - E.night);
      gl.uniform3f(u('uTn'), 1 + 0.05 * w - 0.05 * E.night, 1, 1 - 0.06 * w + 0.14 * E.night);
    });
    if (sOn) {
      const sc = Math.max(cv.height, 1) / 1080;
      if (!hold) {
        bt(8, tg.sty.t);
        quad(PG.sst, tg.sst, () => {});
        bt(8, tg.sty.t);
        bt(9, tg.sst.t);
        if (STc.ab > 0.005) quad(PG.kuw, tg.kuw, (u) => gl.uniform2f(u('uK'), STc.ab, sc));
        if (STc.cut > 0.005) {
          bt(8, STc.ab > 0.005 ? tg.kuw.t : tg.sty.t);
          bt(11, tg.dep);
          quad(PG.pl, tg.pId, (u) => pu(u));
          bt(8, tg.pId.t);
          quad(PG.pm, tg.pMj, (u) => gl.uniform4f(u('uP'), 1.6, 0, 0, 0)); // off texel centres, so taps filter
        }
      }
      bt(8, tg.sty.t);
      bt(9, tg.sst.t);
      bt(10, tg.kuw.t);
      bt(11, tg.dep);
      bt(27, tg.pMj.t);
      quad(PG.sty, null, (u) => {
        pu(u);
        gl.uniform4f(u('uS3'), STc.wb, STc.chc, W.rain, W.snow);
        gl.uniform4f(u('uS4'), TEST ? 3 : performance.now() / 1000, 0, 0, 0);
        gl.uniform4f(u('uS2'), STc.cut, TEST || STc.stp <= 0.5 ? 1 : stK % 251, STc.obj, STc.stp > 0.5 ? 1 : 0);
        gl.uniform4f(u('uS0'), STc.ab, STc.vm, STc.ed, STc.pal);
        gl.uniform4f(u('uS1'), STc.med, STc.stk, sc, TEST ? 1 : fr % 64);
      });
    }
    mark('bloom+final');
    gpuMark('end');
    if (gl.isGPU) gl.flush();
  }
  // ---- TEMP occlusion experiment
  const OCC = { hid: null, q: [] };
  let OP = null;
  function occQuery() {
    if (!OP) {
      const mk = (t, src) => { const sh = gl.createShader(t); gl.shaderSource(sh, src); gl.compileShader(sh); return sh; };
      OP = gl.createProgram();
      gl.attachShader(OP, mk(gl.VERTEX_SHADER, `#version 300 es
uniform mat4 uVP;uniform vec3 uA,uB;const int ix[36]=int[36](0,1,3,0,3,2,4,6,7,4,7,5,0,4,5,0,5,1,2,3,7,2,7,6,0,2,6,0,6,4,1,5,7,1,7,3);
void main(){int c=ix[gl_VertexID];gl_Position=uVP*vec4(mix(uA,uB,vec3(c&1,(c>>1)&1,(c>>2)&1)),1.);}`));
      gl.attachShader(OP, mk(gl.FRAGMENT_SHADER, `#version 300 es
precision highp float;out vec4 o;void main(){o=vec4(1);}`));
      gl.linkProgram(OP);
    }
    gl.useProgram(OP);
    gl.uniformMatrix4fv(gl.getUniformLocation(OP, 'uVP'), false, C.VP);
    const la = gl.getUniformLocation(OP, 'uA'), lb2 = gl.getUniformLocation(OP, 'uB');
    gl.depthMask(false); gl.colorMask(false, false, false, false); gl.depthFunc(gl.LEQUAL); gl.disable(gl.CULL_FACE);
    gl.bindVertexArray(VA0);
    const items = [];
    for (const t of [...trees, ...far]) {
      const g = t.gc; if (g <= 0.004) continue;
      const h = SP[t.k].H * g * t.sc, r = h * 0.62 + 0.4;
      items.push([t, [t.x - r, t.y - 0.6, t.z - r], [t.x + r, t.y + h * 1.1 + 0.3, t.z + r], SP[t.k]]);
    }
    for (let j = -20; j < 20; j++) for (let i = -20; i < 20; i++) {
      const x0 = i * 4, z0 = j * 4; let lo = 1e9, hi = -1e9;
      for (let a = 0; a <= 4; a += 1) for (let b = 0; b <= 4; b += 1) { const y = pl(x0 + a, z0 + b); lo = Math.min(lo, y); hi = Math.max(hi, y); }
      items.push(['g' + i + ',' + j, [x0 - 0.6, lo - 0.3, z0 - 0.6], [x0 + 4.6, hi + 1.8, z0 + 4.6]]);
      items.push(['p' + i + ',' + j, [x0 - 0.8, lo - 0.3, z0 - 0.8], [x0 + 4.8, hi + 2.4, z0 + 4.8]]);
    }
    OCC.q = [];
    for (const [k, A, B, q] of items) {
      if (C.p[0] > A[0] && C.p[0] < B[0] && C.p[1] > A[1] && C.p[1] < B[1] && C.p[2] > A[2] && C.p[2] < B[2]) continue;
      const qq = gl.createQuery();
      gl.beginQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE, qq);
      gl.uniform3fv(la, A); gl.uniform3fv(lb2, B);
      gl.drawArrays(gl.TRIANGLES, 0, 36);
      gl.endQuery(gl.ANY_SAMPLES_PASSED_CONSERVATIVE);
      OCC.q.push([k, qq, q]);
    }
    gl.depthMask(true); gl.colorMask(true, true, true, true);
  }
  function occPoll() {
    const hid = new Set(); let nt = 0, ht = 0, ng = 0, hg = 0, np = 0, hp = 0, pend = 0;
    for (const [k, q] of OCC.q) {
      if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) { pend++; continue; }
      const v = gl.getQueryParameter(q, gl.QUERY_RESULT);
      const isT = typeof k !== 'string', isG = !isT && k[0] === 'g';
      if (isT) nt++; else if (isG) ng++; else np++;
      if (!v) { hid.add(k); if (isT) ht++; else if (isG) hg++; else hp++; }
      gl.deleteQuery(q);
    }
    OCC.q = [];
    OCC.hid = hid;
    return { pend, trees: [ht, nt], grass: [hg, ng], plants: [hp, np] };
  }
  let S1n = null, meterG = 0;
  function meterOf(d) {
    let a = 0,
      w = 0;
    for (let y = 0; y < 9; y++)
      for (let x = 0; x < 16; x++) {
        const k = Math.exp(-(((x - 7.5) / 9) ** 2 + ((y - 3.6) / 5) ** 2));
        a += k * d[(y * 16 + x) * 4];
        w += k;
      }
    return Math.exp(a / w) * E.exp;
  }

  // ----- per-frame helpers for the main loop
  let rsLo = 0.6,
    rs0 = 0;
  function size() {
    const low = quality === 'low';
    const dp = Math.min(devicePixelRatio || 1, low ? 1.5 : 2),
      w = Math.max(64, (innerWidth * dp) | 0),
      h = Math.max(64, (innerHeight * dp) | 0);
    if (!rs0 || cv.width !== w || cv.height !== h) {
      cv.width = w;
      cv.height = h;
      const px = w * h;
      // Reset the Low pixel budget on rotation or viewport changes.
      rsLo = low ? Math.min(0.6, Math.sqrt(180000 / px)) : COARSE ? clamp(Math.sqrt(1.7e6 / px), 0.5, 1) : 1;
      if (!rs0 || low) {
        rs0 = 1;
        rs = low ? Math.min(0.75, Math.sqrt(320000 / px)) : COARSE ? clamp(Math.sqrt(3.2e6 / px), 0.5, 1) : 1;
      }
    }
    const a = Math.max(48, (w * rs) | 0),
      b = Math.max(48, (h * rs) | 0);
    if (a !== RW || b !== RH) targets(a, b);
  }
  // trade resolution and density against frame time
  function adapt(avg, nf) {
    if (quality === 'low') {
      // Leave time for retired targets to drain before allocating larger ones.
      if (nf % 60 === 0) {
        const cap = Math.min(1, Math.sqrt(600000 / (cv.width * cv.height)));
        if (avg > 35) rs = Math.max(rsLo, rs - 0.08);
        else if (avg < 20 && nf % 240 === 0) rs = Math.min(cap, rs + 0.05);
      }
      return;
    }
    if (!COARSE) return;
    if (nf % 40 === 0 && nf > 60) {
      // Density (ql) is left alone while running so plants and leaves never pop in or out mid-scene.
      // Only render resolution adapts; density drops (once per 10 s at most) only if resolution is already at its floor.
      if (avg > 27) {
        if (rs > rsLo * 0.75) rs = Math.max(rsLo * 0.75, rs - 0.08);
        else if (avg > 40 && ql > 0.4 && nf % 600 === 0) ql = Math.max(0.4, ql - 0.15);
      } else if (avg < 18.5 && nf % 240 === 0 && rs < 1) rs = Math.min(1, rs + 0.08);
    }
  }
  // paint a band of the next sky panorama and cross-fade to it once complete
  let dur = 0.3,
    tSw = 0;
  function skyStep(dt, avg) {
    const n = flags.fast > 0 ? SH / 2 : avg > 45 ? SH / 12 : SH / 32;
    if (skyBand(Math.ceil(n))) {
      dur = Math.max(0.08, S.t - tSw);
      tSw = S.t;
      skM = flags.fast > 0 ? 1 : 0;
      if (flags.fast > 0) flags.fast--;
    }
    skM = Math.min(1, skM + dt / dur);
  }
  const ripple = (x, z) => {
    rings[ri] = [x, z, S.t, 1];
    ri = (ri + 1) % 8;
  };
  return {
    size,
    setQuality,
    get quality() {
      return quality;
    },
    adapt,
    skyStep,
    render,
    frameSteps,
    skyAll,
    bakeWood,
    bakeSteps,
    skySlice() {
      if (!skyBand(SH / 8)) return false;
      skM = 1;
      return true;
    },
    get resolution() { return [RW, RH]; },
    targets,
    clearing,
    ripple,
    resetHistory() {
      airflow.reset();
      hist = 0;
      fr = 0;
    },
    get C() {
      return C;
    },
    get gi() {
      return S_gi;
    },
    set gi(v) {
      S_gi = v;
    },
    get rs() {
      return rs;
    },
    set rs(v) {
      rs = v;
    },
    get lighting() {
      return { skyVisibility: svCam, actualExposure: pX };
    },
    get ad() {
      return ad;
    },
    get ql() {
      return ql;
    },
    get drawn() {
      return drawn;
    },
    get prof() {
      return PRO;
    },
    get gpu() {
      return gl.isGPU ? gl.gpuT : gpuT;
    },
    meter: () => [meterG, ad],
    occPoll,
    get inv() {
      return { ...INV };
    },
    occClear: () => { OCC.hid = null; },
    get dbgTex() {
      return { tS, SZ, SAMP, tg, pano, pa, tX, SW, SH, tField: fld.tD, tH, tM, tC, tG2, tI, tx, shm };
    },
  };
}
