// The land: pond, brook, forest edge, and the 1024² height and snow-depth fields (built once at import).
import { clamp, lerp, n2, ss, rr, rnd, gs, setSeed } from '../core/math';

export const WY = -0.15,
  PC = [6.3, 4.9]; // water level; pond centre
export const pondD = (x, z) => {
  const dx = x - PC[0],
    dz = z - PC[1],
    a = Math.atan2(dz, dx);
  return (
    Math.hypot(dx, dz) -
    (4 +
      0.55 * Math.sin(a * 2 + 0.7) +
      0.4 * Math.sin(a * 3 + 2.1) +
      0.2 * Math.sin(a * 5 + 1) +
      0.12 * Math.sin(a * 11))
  );
};
// ----- the lie of the land: swells, mounds and hummocks, a brook that feeds and drains the pond, a trodden trail
export const curve = (p) => {
  const o = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)],
      b = p[i],
      c = p[i + 1],
      d = p[Math.min(p.length - 1, i + 2)],
      n = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / 0.22);
    for (let k = 0; k < n; k++) {
      const t = k / n,
        f = (j) =>
          0.5 *
          (2 * b[j] +
            (c[j] - a[j]) * t +
            (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t +
            (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t);
      o.push([f(0), f(1)]);
    }
  }
  return o;
};
export const BROOK = [
  curve([
    [7.6, 3.2],
    [10.2, -1],
    [8.4, -5.2],
    [11.6, -9.4],
    [8.7, -14.6],
    [11.2, -20.5],
    [6.6, -26.6],
    [9, -35],
    [4, -44],
    [7.5, -54],
    [3, -64],
    [6, -86],
  ]),
  curve([
    [4.6, 7],
    [2.2, 11],
    [-1.4, 13.2],
    [-1.8, 17.6],
    [-6.6, 20.6],
    [-6.8, 27],
    [-12.6, 31.6],
    [-13, 40],
    [-19.6, 46.6],
    [-20, 56],
    [-27.6, 63.6],
    [-33, 86],
  ]),
];
// Double the area inside the tree line. Scaling the radial function moves the
// whole irregular boundary, while leaving the pond, channels and world texels in metres.
export const CLEARING_SCALE = Math.SQRT2, CLEARING_RADIUS = 29 * CLEARING_SCALE;
export const edgeR = (a) =>
  CLEARING_SCALE * (29 +
    3.2 * Math.sin(a * 2 + 0.6) +
    2.4 * Math.sin(a * 3 + 2.2) +
    1.5 * Math.sin(a * 5 + 0.9) +
    0.9 * Math.sin(a * 9 + 4)),
  forestD = (x, z) => Math.hypot(x, z) - edgeR(Math.atan2(z, x));
export const FS = 512,
  field = (L, R) => {
    const f = new Float32Array(FS * FS).fill(R);
    const q = ((R / 160) * FS) | 0;
    for (const p of L) {
      const u = ((p[0] + 80) / 160) * FS,
        v = ((p[1] + 80) / 160) * FS;
      for (let j = Math.max(0, (v - q) | 0); j <= Math.min(FS - 1, v + q); j++)
        for (let i = Math.max(0, (u - q) | 0); i <= Math.min(FS - 1, u + q); i++) {
          const d = (Math.hypot(i + 0.5 - u, j + 0.5 - v) * 160) / FS,
            k = j * FS + i;
          if (d < f[k]) f[k] = d;
        }
    }
    return f;
  };
export const samp = (A, N, x, z) => {
  const u = clamp(((x + 80) / 160) * N - 0.5, 0, N - 1.01),
    v = clamp(((z + 80) / 160) * N - 0.5, 0, N - 1.01),
    i = u | 0,
    j = v | 0,
    a = u - i,
    b = v - j,
    k = j * N + i;
  return lerp(lerp(A[k], A[k + 1], a), lerp(A[k + N], A[k + N + 1], a), b);
};
export const fB = field(BROOK[0].concat(BROOK[1]), 7),
  brookD = (x, z) =>
    Math.abs(x) > 80 || Math.abs(z) > 80
      ? 7
      : samp(fB, FS, x, z) - (0.46 + 0.42 * n2(x * 0.21 + 5, z * 0.21) + 0.12 * n2(x * 1.3, z * 1.3)),
  trailD = () => 3.2;
export const wetD = (x, z) => Math.min(pondD(x, z), brookD(x, z));
export const ter0 = (x, z) => {
  // Keep the steeper slopes beneath the surrounding wood. Start the
  // transition outside the old walking area so saved plantings stay put.
  const r = Math.hypot(x, z), rise = r - (CLEARING_RADIUS - 29) * ss(34, 65, r);
  return (
    0.3 +
    0.95 * n2(x * 0.055 + 9, z * 0.055 + 4) +
    0.42 * n2(x * 0.13 + 2, z * 0.13 + 7) +
    0.1 * n2(x * 0.45, z * 0.45) +
    0.45 * Math.exp(-r * r * 0.03) +
    Math.max(0, rise - 34) * 0.02 +
    Math.pow(Math.max(0, rise - 36), 1.25) * 0.052 * (0.75 + 0.5 * n2(x * 0.012 + 4, z * 0.012)) +
    (rise > 40 ? 2.4 * (n2(x * 0.03, z * 0.03) - 0.5) * Math.min(1, (rise - 40) / 30) : 0)
  );
};
export const HS = 1024,
  ht = new Float32Array(HS * HS),
  snowH = new Float32Array(HS * HS),
  mnd = new Float32Array(HS * HS);
(() => {
  const st = (x, z, rx, rz, a, h, p) => {
    const c = Math.cos(a),
      s = Math.sin(a),
      R = Math.max(rx, rz) * 1.15,
      q = HS / 160,
      i0 = Math.max(0, ((x - R + 80) * q) | 0),
      i1 = Math.min(HS - 1, ((x + R + 80) * q) | 0),
      j0 = Math.max(0, ((z - R + 80) * q) | 0),
      j1 = Math.min(HS - 1, ((z + R + 80) * q) | 0);
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const X = (i + 0.5) / q - 80 - x,
          Z = (j + 0.5) / q - 80 - z,
          w = 0.16 * (n2(X * 1.1 + h * 90, Z * 1.1 + x) - 0.5);
        const d = Math.hypot((X * c + Z * s) / rx, (Z * c - X * s) / rz) + w;
        if (d < 1) {
          const k = 1 - d * d;
          mnd[j * HS + i] += h * Math.pow(k, p);
        }
      }
  };
  setSeed(311);
  for (let i = 0; i < 190; i++) {
    const x = rr(-78, 78),
      z = rr(-78, 78),
      big = rnd();
    if (Math.hypot(x, z) < 3.5 || pondD(x, z) < 2) continue;
    const r = rr(1.6, 5.2),
      e = rr(0.45, 1);
    st(x, z, r, r * e, rr(0, 3.14), rr(0.16, 0.4) * (0.5 + r * 0.16) * (big > 0.82 ? 1.5 : 1), rr(1.3, 2.4));
  }
  for (let i = 0; i < 70; i++) {
    const x = rr(-78, 78),
      z = rr(-78, 78);
    if (Math.hypot(x, z) < 4) continue;
    const r = rr(1.2, 3.6);
    st(x, z, r, r * rr(0.5, 1), rr(0, 3.14), -rr(0.08, 0.26), 1.8);
  }
  for (let g = 0; g < 230; g++) {
    const cx = rr(-76, 76),
      cz = rr(-76, 76),
      m = rr(4, 15) | 0,
      sp = rr(0.8, 2.4);
    for (let i = 0; i < m; i++) {
      const x = cx + gs() * sp,
        z = cz + gs() * sp,
        r = rr(0.22, 0.62);
      st(x, z, r, r * rr(0.7, 1), rr(0, 3.14), rr(0.05, 0.17) * (r + 0.4), 1.3);
    }
  }
  for (let j = 0; j < HS; j++)
    for (let i = 0; i < HS; i++) {
      const x = ((i + 0.5) / HS) * 160 - 80,
        z = ((j + 0.5) / HS) * 160 - 80,
        k = j * HS + i;
      let h = ter0(x, z) + mnd[k];
      const t = trailD(x, z);
      h -= 0.085 * (1 - ss(0.12, 0.62, t));
      h = Math.max(h, WY + 0.2);
      const d = pondD(x, z);
      h = WY + 0.12 + (h - WY - 0.12) * ss(-0.2, 5.2, d);
      const b = brookD(x, z);
      if (b < 6) {
        h = WY + 0.1 + (h - WY - 0.1) * (0.22 * ss(0, 0.5, b) + 0.78 * ss(0.1, 5.6, b));
        h -= (h - WY + 0.4) * ss(0.12, -0.42, b);
      }
      h -= (h - WY + 1.15) * ss(0.45, -2.6, d);
      ht[k] = h;
    }
  // snow: settles deeper in hollows and in the lee of every rise, thins on crests, trail and banks, and is combed by the wind
  const blur = (A, r) => {
    const t = new Float32Array(HS * HS),
      o = new Float32Array(HS * HS);
    for (let j = 0; j < HS; j++) {
      let s = 0;
      for (let i = -r; i <= r; i++) s += A[j * HS + clamp(i, 0, HS - 1)];
      for (let i = 0; i < HS; i++) {
        t[j * HS + i] = s / (2 * r + 1);
        s += A[j * HS + Math.min(HS - 1, i + r + 1)] - A[j * HS + Math.max(0, i - r)];
      }
    }
    for (let i = 0; i < HS; i++) {
      let s = 0;
      for (let j = -r; j <= r; j++) s += t[clamp(j, 0, HS - 1) * HS + i];
      for (let j = 0; j < HS; j++) {
        o[j * HS + i] = s / (2 * r + 1);
        s += t[Math.min(HS - 1, j + r + 1) * HS + i] - t[Math.max(0, j - r) * HS + i];
      }
    }
    return o;
  };
  const b1 = blur(ht, 5),
    b2 = blur(b1, 12);
  const wx = 0.86,
    wz = -0.51;
  for (let j = 0; j < HS; j++)
    for (let i = 0; i < HS; i++) {
      const k = j * HS + i,
        x = ((i + 0.5) / HS) * 160 - 80,
        z = ((j + 0.5) / HS) * 160 - 80,
        a = x * wx + z * wz,
        b = x * -wz + z * wx;
      const u = clamp(i - Math.round(wx * 8), 0, HS - 1),
        v = clamp(j - Math.round(wz * 8), 0, HS - 1);
      const q = n2(x * 0.13 + 40, z * 0.13),
        dr = n2(a * 0.16 + q * 2, b * 0.42) * 0.6 + n2(a * 0.42 + 9, b * 1.1 + q * 3) * 0.4;
      let s =
        0.085 +
        0.21 * Math.pow(dr, 1.5) * (0.5 + q) +
        clamp((b2[k] - ht[k]) * 0.85, -0.05, 0.3) +
        0.085 * (n2(x * 0.75 + 70, z * 0.75) * 0.6 + n2(x * 2.3, z * 2.3 + 40) * 0.4 - 0.5) +
        clamp((b1[v * HS + u] - ht[k]) * 0.55, -0.05, 0.2) +
        0.04 * n2(x * 1.7, z * 1.7);
      s *= 1 - 0.62 * (1 - ss(0.15, 0.6, trailD(x, z)));
      s = Math.max(s, 0.006);
      s *= ss(-0.04, 0.22, wetD(x, z));
      snowH[k] = Math.min(s, 0.48);
    }
  snowH.set(blur(snowH, 1));
})();
export const pl = (x, z) => samp(ht, HS, x, z),
  ter = (x, z) => (Math.abs(x) < 79.5 && Math.abs(z) < 79.5 ? pl(x, z) : ter0(x, z));
