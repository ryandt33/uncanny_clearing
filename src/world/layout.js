// Where everything stands: meadow trees and thickets, the forest's front ranks, the baked wood beyond,
// and the yearly fairy rings. Built once at import; the RNG is reseeded per block.
import { TAU, setSeed, rr, rnd, gs, hash, n2 } from '../core/math';
import { BROOK, CLEARING_RADIUS, edgeR, brookD, trailD, wetD, ter } from './terrain';
import { SP } from './species';

// ----- the trees of the meadow
export const trees = [],
  far = [];
export const tree = (x, z, b, k, i, o = {}) => ({
  x,
  z,
  y: ter(x, z) - 0.02,
  b,
  k,
  i,
  rot: hash((x * 97) | 0, (z * 89) | 0) * TAU,
  sc: 0.88 + 0.26 * hash((z * 71) | 0, (x * 53) | 0),
  rate: 0.85 + 0.3 * hash((x * 31) | 0, (z * 17) | 0),
  ph: hash((x * 11) | 0, (z * 13) | 0) * 20,
  ...o,
});
trees.push(tree(0, 0, -47, 'oak', 0, { sc: 0.96, rate: 1.0, rot: 2.2 }));
setSeed(2024);
{
  const ks = ['birch', 'maple', 'oak', 'pine', 'cherry', 'birch', 'maple', 'cherry', 'oak'],
    bs = [-1.7, -1.3, -1.5, -1.1, -0.9, -0.5, -0.1, 2.5, 4, 7, 9, 12, 15, 18, 22, 26, 30, 35, 40];
  // Preserve the opening scene's saplings. Later arrivals spread into the
  // wider glades, leaving space around the long-lived landmark trees.
  const landmarks = [[-12.5, 13.5], [-14.2, 12.4], [-21, -2], [19.5, -17], [2, -22], [20.5, 9.5]];
  let n = 0,
    g = 0;
  while (n < bs.length && g++ < 3000) {
    const a = rr(0, TAU),
      r = n < 7 ? rr(6, 14) : rr(13, edgeR(a) - 4.5),
      x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    const vx = x * 0.783 + z * 0.622;
    if (n < 5 && (vx < -9 || vx > 7)) continue;
    if (n >= 7 && landmarks.some(([u, v]) => Math.hypot(u - x, v - z) < 6.5)) continue;
    if (wetD(x, z) < 1.3 || trailD(x, z) < 0.9 || trees.some((t) => Math.hypot(t.x - x, t.z - z) < (n < 7 ? 4.3 : 6.5)))
      continue;
    trees.push(tree(x, z, bs[n], ks[n % 9], n % 2));
    n++;
  }
}
setSeed(40);
{
  const ks = ['oak', 'maple', 'birch', 'oak', 'pine', 'maple']; // first ranks of the wood are real trees; behind them it carries on as baked ones
  for (let i = 0, q = 0; i < 74 && q++ < 9000;) {
    const a = rnd() * TAU,
      fd = Math.pow(rnd(), 0.8) * 6.5,
      r = edgeR(a) + fd + 0.3,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    if (brookD(x, z) < 1 || far.some((t) => Math.hypot(t.x - x, t.z - z) < 3.3)) continue;
    i++;
    far.push(
      tree(x, z, 0, ks[((n2(x * 0.07, z * 0.07) * 9 + rnd() * 2) | 0) % 6], rnd() < 0.5 ? 0 : 1, {
        g: rr(0.7, 0.97),
        sc: rr(1, 1.42),
        y: ter(x, z) - 0.06,
      }),
    );
  }
}
setSeed(5150);
{
  // thickets: willow on the banks, hazel and hawthorn in company, gorse on the drier rises
  const free = (x, z, r) =>
    wetD(x, z) > 0.25 &&
    trailD(x, z) > 0.75 &&
    !trees.some((t) => Math.hypot(t.x - x, t.z - z) < (SP[t.k].H < 4 ? r : 2.6)) &&
    Math.hypot(x, z) > 3.6;
  const put = (x, z, k, s, age) => trees.push(tree(x, z, -age, k, rnd() < 0.5 ? 0 : 1, { sc: s, bush: 1 }));
  for (const L of BROOK)
    for (let i = 34; i < L.length * 0.8; i += (26 + rnd() * 44) | 0) {
      const p = L[i],
        a = rr(0, TAU),
        r = rr(1.2, 2.3),
        x = p[0] + Math.cos(a) * r,
        z = p[1] + Math.sin(a) * r;
      if (free(x, z, 1.1) && !(Math.hypot(x - 9.6, z - 0.5) < 2.6)) put(x, z, 'willow', rr(0.45, 1.1), rr(4, 22));
    }
  for (let g = 0, q = 0; g < 30 && q++ < 900;) {
    const a = rr(0, TAU),
      r = rr(13, edgeR(a) + 1.5),
      cx = Math.cos(a) * r,
      cz = Math.sin(a) * r,
      v = cx * 0.783 + cz * 0.622;
    if ((v > 4 && r < 28) || !free(cx, cz, 2)) continue;
    g++;
    const k = ['thorn', 'hazel', 'gorse', 'thorn', 'gorse'][g % 5],
      m = (1 + rnd() * 4.6) | 0;
    for (let i = 0; i < m; i++) {
      const x = cx + gs() * 1.7,
        z = cz + gs() * 1.7;
      if (free(x, z, 0.8)) put(x, z, rnd() < 0.2 ? 'hazel' : k, rr(0.5, 1.3) * (i ? 0.85 : 1.15), rr(4, 28));
    }
  }
  for (let i = 0; i < 58; i++) {
    const a = rr(0, TAU),
      r = edgeR(a) + rr(-2.6, 1.6),
      x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    if (brookD(x, z) > 0.5)
      far.push(
        tree(x, z, 0, ['thorn', 'hazel', 'hazel'][i % 3], i & 1, { g: rr(0.6, 0.97), sc: rr(0.8, 1.5), bush: 1 }),
      );
  }
}
trees.push(
  tree(-12.5, 13.5, -38, 'birch', 1, { sc: 1.05 }),
  tree(-14.2, 12.4, -30, 'birch', 0, { sc: 0.95 }),
  tree(-21, -2, -34, 'pine', 1, { sc: 1 }),
  tree(19.5, -17, -32, 'maple', 1, { sc: 1 }),
  tree(2, -22, -26, 'cherry', 1, { sc: 1.05 }),
  tree(20.5, 9.5, -60, 'oak', 1, { dead: 1, sc: 0.82 }),
);
// baked wood: positions thin out with distance but run to the skyline
export const IK = ['oak', 'birch', 'maple', 'pine', 'hazel', 'thorn'],
  impI = [];
setSeed(777);
{
  const cells = new Map(),
    key = (x, z) => (Math.floor(x / 4) + 500) * 1000 + Math.floor(z / 4) + 500;
  const ok = (x, z, d) => {
    const X = Math.floor(x / 4),
      Z = Math.floor(z / 4),
      R = Math.ceil(d / 4);
    for (let i = -R; i <= R; i++)
      for (let j = -R; j <= R; j++)
        for (const p of cells.get((X + i + 500) * 1000 + Z + j + 500) || [])
          if (Math.hypot(p[0] - x, p[1] - z) < d) return false;
    return true;
  };
  for (const t of far)
    if (!t.bush) {
      const k = key(t.x, t.z);
      (cells.get(k) || cells.set(k, []).get(k)).push([t.x, t.z]);
    }
  for (const [f0, f1, n, d] of [
    [6, 16, 620, 2.6],
    [14, 42, 1150, 3.5],
    [40, 110, 1500, 5.4],
    [108, 260, 1500, 9.5],
  ])
    for (let i = 0; i < n; i++)
      for (let q = 0; q < 5; q++) {
        const a = rnd() * TAU,
          r = edgeR(a) + Math.sqrt(rnd() * ((CLEARING_RADIUS + f1) ** 2 - (CLEARING_RADIUS + f0) ** 2) + (CLEARING_RADIUS + f0) ** 2) - CLEARING_RADIUS,
          x = Math.cos(a) * r,
          z = Math.sin(a) * r;
        if (!ok(x, z, d) || (r < 76 && brookD(x, z) < 0.9)) continue;
        const k = key(x, z);
        (cells.get(k) || cells.set(k, []).get(k)).push([x, z]);
        const m = n2(x * 0.045 + 9, z * 0.045),
          L =
            m > 0.58
              ? rnd() < 0.75
                ? 3
                : 0
              : [0, 2, 1, 0, 2, 3][((n2(x * 0.08, z * 0.08 + 30) * 6 + rnd() * 2) | 0) % 6];
        impI.push(x, ter(x, z) - 0.15, z, rr(0.95, 1.55) * (r > 120 ? 1.15 : 1), rnd() * TAU, L, rnd(), 0);
        break;
      }
  for (let i = 0; i < 520; i++) {
    const a = rnd() * TAU,
      r = edgeR(a) + rr(1.5, 15),
      x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    if (brookD(x, z) < 0.6) continue;
    impI.push(x, ter(x, z) - 0.06, z, rr(0.6, 1.5), rnd() * TAU, 4 + ((rnd() * 2) | 0), rnd(), 0);
  }
}
export const impE = [];
for (const t of far) {
  const L = IK.indexOf(t.k === 'cherry' ? 'maple' : t.k === 'willow' ? 'hazel' : t.k);
  impE.push(t.x, t.y, t.z, (t.sc * t.g) / 0.95, t.rot, L, t.ph / 20, 0);
}
export const rings0 = (y) => {
  // a single fairy ring of fly agarics, half hidden under a birch at the wood's edge (the fungus lives with birch roots).
  // It shifts a little round the tree from year to year, and skips the odd year.
  const o = [],
    R = (i) => hash(y * 131 + i * 17 + 3, i * 29 + y * 7),
    b = trees.find((t) => t.k === 'birch' && !t.user && Math.hypot(t.x + 12.5, t.z - 13.5) < 0.5) || { x: -12.5, z: 13.5 };
  if (R(0) > 0.12)
    for (let k = 0; k < 12; k++) {
      const a = 2.3 + (R(k + 1) - 0.5) * 2.2,
        r = 1.6 + R(k + 20) * 0.8,
        x = b.x + Math.cos(a) * r,
        z = b.z + Math.sin(a) * r;
      if (wetD(x, z) < 2 || trees.some((t) => t !== b && !t.user && Math.hypot(t.x - x, t.z - z) < 1.6)) continue;
      o.push([x, z, 0.85 + R(k + 40) * 0.4, R(k + 60) * 0.98]);
      break;
    }
  while (o.length < 16) o.push([0, 0, 0, 0]);
  return o.slice(0, 16);
};
