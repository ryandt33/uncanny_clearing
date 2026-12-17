// Pebbles at the water's edge and on the brook beds, as real stones (docs/design/materials/pebbles.md).
// The shore is a field, not a band: along it, noise picks zones (mud, gravel, stone clusters, vegetated stretches)
// whose widths wander, so there is never a constant-width ring. Brook beds are gravelly (the current sorts them:
// coarser mid-stream, finer at the banks); the pond is a low-energy, muddy edge with clustered stones.
// PEB_D: FS x FS (0..1) pebble cover over the 160 m map, shared with the ground shader, which draws the pebble texture
// where the stones are too small on screen to be geometry. PEB: instances, 8 floats each: x, y, z, size (m),
// flatness (height / width), yaw, tilt, stone (rock type and tint in one hash).
import { n2, clamp, ss, hash } from '../core/math';
import { FS, pondD, brookD, ter } from './terrain';

const LIM = 60; // past this the forest closes in; nobody sees the stones

// the ground as drawn: solid.js's sinh-spaced grid (N, K, centre c: keep in step with it), each quad split into the
// triangles (a, d, b) and (b, d, f). Stones sit on this surface, not on ter(), which is finer than the mesh: in a brook's
// concave channel the drawn ground lies above ter() and would bury them.
const GN = 350,
  GK = 3.6,
  GC = [3, 2.5],
  gS = (i) => (Math.sinh(((i / GN) * 2 - 1) * GK) / Math.sinh(GK)) * 320,
  gI = (x) => ((Math.asinh((x / 320) * Math.sinh(GK)) / GK + 1) / 2) * GN;
export function groundY(x, z) {
  const u = gI(x - GC[0]),
    w = gI(z - GC[1]),
    i = Math.floor(u),
    j = Math.floor(w),
    x0 = GC[0] + gS(i),
    x1 = GC[0] + gS(i + 1),
    z0 = GC[1] + gS(j),
    z1 = GC[1] + gS(j + 1),
    fx = (x - x0) / (x1 - x0),
    fz = (z - z0) / (z1 - z0);
  const ha = ter(x0, z0),
    hb = ter(x1, z0),
    hd = ter(x0, z1);
  if (fx + fz <= 1) return ha + (hb - ha) * fx + (hd - ha) * fz;
  const hf = ter(x1, z1);
  return hf + (hd - hf) * (1 - fx) + (hb - hf) * (1 - fz);
}

const zone = (x, z, brook) => {
  // slow noise along the shore: 0 mud, then gravel, then stone clusters; vegetated stretches thin everything
  const a = n2(x * 0.23 + 3.1, z * 0.23 - 1.7),
    b = n2(x * 0.71 - 4.2, z * 0.71 + 2.9),
    veg = ss(0.62, 0.78, n2(x * 0.17 + 8, z * 0.17 + 5));
  const mud = brook ? 0.1 : ss(0.55, 0.35, a),
    clus = ss(0.55, 0.75, a * 0.6 + b * 0.5);
  return { mud, clus, veg };
};

// cover and size for a point: d = signed distance to the water's edge (negative in the water)
function cover(x, z) {
  const dp = pondD(x, z),
    db = brookD(x, z),
    brook = db < dp,
    d = Math.min(dp, db);
  // the band: the margin wanders 0.3-1.6 m up the bank and down into the shallows
  const up = 0.3 + 1.3 * n2(x * 0.31 + 1, z * 0.31 - 3),
    down = brook ? 2 : 0.6 + 0.9 * n2(x * 0.27 - 6, z * 0.27 + 2);
  if (d > up || d < -down) return null;
  const { mud, clus, veg } = zone(x, z, brook);
  const edge = ss(up, up * 0.4, d) * ss(-down, -down * 0.5, d);
  const c = clamp(edge * (1 - 0.85 * mud) * (1 - 0.8 * veg) * (brook ? 1 : 0.85), 0, 1);
  return { c, d, brook, clus, up };
}

export const { PEB, PEB_D } = (() => {
  const D = new Float32Array(FS * FS),
    L = [];
  const cs = 160 / FS;
  for (let j = 0; j < FS; j++)
    for (let i = 0; i < FS; i++) {
      const x = (i + 0.5) * cs - 80,
        z = (j + 0.5) * cs - 80;
      if (Math.abs(x) > LIM || Math.abs(z) > LIM) continue;
      const k = cover(x, z);
      if (!k) continue;
      D[j * FS + i] = k.c;
      // stones in this cell: density per m2 by zone (gravel dense and fine, clusters coarse)
      const dens = k.c * (k.brook ? 380 : 260) * (1 - 0.45 * k.clus),
        n = dens * cs * cs;
      let m = Math.floor(n) + (hash(i * 7 + 1, j * 13 + 5) < n % 1 ? 1 : 0);
      for (let s = 0; s < m; s++) {
        const r = (q) => hash(i * 131 + s * 17 + q * 7919, j * 257 + s * 31 + q * 104729);
        const px = x + (r(1) - 0.5) * cs,
          pz = z + (r(2) - 0.5) * cs,
          kk = cover(px, pz);
        if (!kk || r(3) > kk.c / Math.max(k.c, 1e-3)) continue;
        // size: fine at the waterline, coarser up the bank and mid-stream; clusters hold the big ones
        const u = r(4),
          base = kk.brook ? 0.026 + 0.04 * ss(0, -0.8, kk.d) : 0.02 + 0.03 * ss(0, kk.up, kk.d),
          sz = base * Math.exp(1.1 * (u - 0.5) * 2) * (1 + 2.2 * kk.clus * ss(0.7, 1, r(5)));
        const fl = 0.35 + 0.35 * r(6),
          y = groundY(px, pz) - sz * fl * (0.15 + 0.25 * r(7)); // partly embedded
        L.push(px, y, pz, Math.min(sz, 0.16), fl, r(8) * 6.283, (r(9) - 0.5) * 0.5, r(10));
      }
    }
  return { PEB: new Float32Array(L), PEB_D: D };
})();
