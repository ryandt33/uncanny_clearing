// Sky visibility volume (docs/design README §B2): the woods as a density grid, then a GPU bake of how much sky each
// cell sees (svol.fs). Every lit surface reads it through ambP() in scene.glsl, so the treeline, crown interiors and
// the ground under trees darken together from one source instead of per-shader fixes.
import { SP } from '../world/species';
import { pl } from '../world/terrain';
import { trees, far, impI, IK } from '../world/layout';
import { leafState } from '../sim/growth';

export const SV = { N: 80, K: 16, CELL: 2, DY: 1.5, AT: 320 };
// extinction per metre inside a crown: leaf area density ~1 m2/m3 with a projection of 0.5; bare wood (twigs) a little
// foliage extinction per metre: leaf area density ~0.7 m2/m3 x G 0.5, times clumping (leaves bunch on shoots, so
// light finds the gaps: ~0.8 for broadleaf, ~0.55 for conifer shoots)
const SIG_LEAF = 0.3,
  CLUMP_C = 0.7,
  SIG_WOOD = 0.07;

// density atlas (R8, 0..2 per metre): 4x4 tiles of 80x80, tile k = layer k (1.5 m each, measured up from the ground)
export function svDensity(season) {
  const { N, K, CELL, DY, AT } = SV,
    D = new Float32Array(N * N * K);
  // one crown: radius r(h) at height h above its base, between h0 and h1, density sg; sampled 2x2x2 per cell for coverage
  const crown = (x, z, h0, h1, rOf, sg, rMax) => {
    const rm = rMax + 1,
      i0 = Math.max(0, Math.floor((x - rm + 80) / CELL)),
      i1 = Math.min(N - 1, Math.floor((x + rm + 80) / CELL)),
      j0 = Math.max(0, Math.floor((z - rm + 80) / CELL)),
      j1 = Math.min(N - 1, Math.floor((z + rm + 80) / CELL)),
      k0 = Math.max(0, Math.floor(h0 / DY)),
      k1 = Math.min(K - 1, Math.floor(h1 / DY));
    // A crown's horizontal cross-section depends only on height. Evaluate its
    // profile twice per layer and reuse each squared distance for both samples.
    const radius2 = (y) => (y < h0 || y > h1 ? -1 : rOf(y) ** 2);
    for (let k = k0; k <= k1; k++) {
      const lo = radius2((k + 0.25) * DY), hi = radius2((k + 0.75) * DY);
      if (lo < 0 && hi < 0) continue;
      for (let j = j0; j <= j1; j++) {
        const z0 = (-80 + (j + 0.25) * CELL - z) ** 2, z1 = (-80 + (j + 0.75) * CELL - z) ** 2;
        for (let i = i0; i <= i1; i++) {
          const x0 = (-80 + (i + 0.25) * CELL - x) ** 2, x1 = (-80 + (i + 0.75) * CELL - x) ** 2;
          const c = +(x0 + z0 < lo) + (x0 + z1 < lo) + (x1 + z0 < lo) + (x1 + z1 < lo)
                  + (x0 + z0 < hi) + (x0 + z1 < hi) + (x1 + z0 < hi) + (x1 + z1 < hi);
          if (c) {
            const q = (k * N + j) * N + i;
            D[q] = Math.min(2, D[q] + (sg * c) / 8);
          }
        }
      }
    }
  };
  const tree = (t) => {
    const q = SP[t.k],
      g = t.gc ?? t.g;
    if (!q || g < 0.06) return;
    const h = q.H * g * t.sc * (t.bush ? 0.8 : 1),
      R = q.R * q.H * g * t.sc * (t.bush ? 0.8 : 1),
      amt = t.dead ? 0 : leafState(t.k, t, season).amt,
      sg = SIG_LEAF * amt * (q.ever ? CLUMP_C : 1) + SIG_WOOD,
      b = (q.clr || 0.15) * h;
    crown(t.x, t.z, b, h, (y) => R * Math.max(0.05, q.prof(Math.min(1, Math.max(0, (y - b) / (h - b))))), sg, R);
  };
  for (const t of trees) tree(t);
  for (const t of far) tree(t);
  // the baked wood beyond the real trees (impostors): an ellipsoid per instance
  for (let n = 0; n < impI.length; n += 8) {
    const x = impI[n],
      z = impI[n + 2];
    if (Math.abs(x) > 86 || Math.abs(z) > 86) continue;
    const q = SP[IK[impI[n + 5]]],
      sc = impI[n + 3];
    if (!q) continue;
    const H = q.H * 0.95 * 1.1 * sc,
      Wd = Math.max(q.R * q.H * 0.95 * 1.32, H * 0.24) * sc * 0.8,
      amt = q.ever ? 1 : leafState(IK[impI[n + 5]], { x, z, k: IK[impI[n + 5]], gc: 0.95 }, season).amt,
      c = H * 0.58,
      hh = H * 0.42;
    crown(x, z, c - hh, c + hh, (y) => Wd * Math.sqrt(Math.max(0, 1 - ((y - c) / hh) ** 2)), SIG_LEAF * amt + SIG_WOOD, Wd);
  }
  // the light the crowns scatter on to what is under them, by colour: a leaf reflects and transmits about twice its
  // albedo (green ~0.2 in all, autumn yellows and reds far more), weighted by leaf mass
  const sc = [0, 0, 0];
  let wt = 0;
  for (const t of [...trees, ...far]) {
    const q = SP[t.k],
      g = t.gc ?? t.g;
    if (!q || g < 0.06 || t.dead) continue;
    const ls = leafState(t.k, t, season),
      w = ls.amt * (q.R * q.H * g * t.sc) ** 2;
    if (w <= 0) continue;
    const a = q.a1 && q.a2 ? [0, 1, 2].map((i) => q.a1[i] * 0.5 + q.a2[i] * 0.5) : ls.c;
    for (let i = 0; i < 3; i++) sc[i] += w * (ls.c[i] + (a[i] - ls.c[i]) * ls.aut) * 2;
    wt += w;
  }
  const scat = wt ? sc.map((v) => v / wt) : [0.1, 0.22, 0.06];
  // pack into the atlas
  const A = new Uint8Array(AT * AT);
  for (let k = 0; k < K; k++) {
    const tx = (k % 4) * N,
      ty = ((k / 4) | 0) * N;
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) A[(ty + j) * AT + tx + i] = Math.round((D[(k * N + j) * N + i] / 2) * 255);
  }
  return { A, D, scat };
}

// cosine-weighted sky visibility straight up from a point (CPU, from the density grid): the camera's own light, for exposure
export function svAt(D, x, y, z) {
  const { N, K, CELL, DY } = SV;
  const dn = (px, py, pz) => {
    const th = pl(px, pz),
      yr = py - th;
    if (yr < 0) return 1e3;
    if (Math.abs(px) > 79 || Math.abs(pz) > 79) return yr < 3 ? 0.05 : yr < 17 ? 0.32 : 0;
    const i = Math.min(N - 1, Math.max(0, ((px + 80) / CELL) | 0)),
      j = Math.min(N - 1, Math.max(0, ((pz + 80) / CELL) | 0)),
      k = Math.floor(yr / DY);
    return k >= K ? 0 : D[(k * N + j) * N + i];
  };
  let v = 0,
    w = 0;
  const M = 32;
  for (let n = 0; n < M; n++) {
    const cz = (n + 0.5) / M,
      r = Math.sqrt(1 - cz * cz),
      f = n * 2.3999632,
      d = [r * Math.cos(f), cz, r * Math.sin(f)];
    let T = 1,
      s = 0.4,
      ds = 0.5;
    for (let m = 0; m < 24 && T > 0.01 && s < 100; m++) {
      const g = dn(x + d[0] * s, y + d[1] * s, z + d[2] * s);
      if (g > 100) {
        T = 0;
        break;
      }
      T *= Math.exp(-g * ds);
      s += ds;
      ds = 0.45 + 0.14 * s;
    }
    v += T * cz;
    w += cz;
  }
  return v / w;
}
