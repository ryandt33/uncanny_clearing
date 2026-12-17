import { TAU, setSeed, rr, rnd, gs, hash, n2, add, sub, mul, nrm, cross, dot, len, lerp } from '../core/math';
import { WY, PC, BROOK, pondD, wetD, trailD, ter } from './terrain';

// ===== ground, rocks, reeds, lily pads =====
export function buildSolid() {
  setSeed(5);
  const V = [],
    I = [];
  const vert = (p, n, m, e = 0, u = 0, v = 0) => {
    V.push(p[0], p[1], p[2], n[0], n[1], n[2], m, e, u, v);
    return V.length / 10 - 1;
  };
  const N = 350, // grid also mirrored in pebbles.js (groundY): keep in step
    K = 3.6,
    c = [3, 2.5],
    S = (i) => (Math.sinh(((i / N) * 2 - 1) * K) / Math.sinh(K)) * 320;
  for (let j = 0; j <= N; j++)
    for (let i = 0; i <= N; i++) {
      const x = c[0] + S(i),
        z = c[1] + S(j),
        e = 0.08;
      vert([x, ter(x, z), z], nrm([ter(x - e, z) - ter(x + e, z), 2 * e, ter(x, z - e) - ter(x, z + e)]), 0);
    }
  for (let j = 0; j < N; j++)
    for (let i = 0; i < N; i++) {
      const a = j * (N + 1) + i,
        b = a + 1,
        d = a + N + 1,
        f = d + 1;
      I.push(a, d, b, b, d, f);
    }
  const nt = I.length;
  const rock = (x, z, r) => {
    const U = r > 0.8 ? 44 : r < 0.15 ? 14 : 28,
      W = r > 0.8 ? 26 : r < 0.15 ? 9 : 16,
      o = rr(0, 99),
      sq = [rr(0.8, 1.25), rr(0.45, 0.7), rr(0.8, 1.25)],
      y0 = ter(x, z) + r * 0.12;
    const f = (d) => {
      let k = 1;
      for (let q = 0; q < 9; q++) {
        const m = nrm([hash(q, o | 0) * 2 - 1, hash(q + 40, o | 0) * 2 - 1, hash(q + 80, o | 0) * 2 - 1]);
        k = Math.min(k, 0.74 / Math.max(0.1, dot(m, d)) + 0.04);
      }
      return (
        r *
        k *
        (1 +
          0.24 * (n2(d[0] * 2.6 + o, d[1] * 2.6 + d[2] * 2) - 0.5) +
          0.11 * (n2(d[0] * 6 + o, d[1] * 7 + d[2] * 5) - 0.5) +
          0.05 * (n2(d[0] * 9 + o, d[2] * 9 + d[1] * 6) - 0.5))
      );
    };
    const pt = (i, j) => {
      const a = ((i % U) / U) * TAU,
        b = (j / W) * Math.PI,
        d = [Math.sin(b) * Math.cos(a), Math.cos(b), Math.sin(b) * Math.sin(a)],
        k = f(d);
      return [x + d[0] * k * sq[0], y0 + d[1] * k * sq[1], z + d[2] * k * sq[2]];
    };
    const b0 = V.length / 10;
    for (let j = 0; j <= W; j++)
      for (let i = 0; i <= U; i++) {
        let n = cross(sub(pt(i, Math.min(W, j + 1)), pt(i, Math.max(0, j - 1))), sub(pt(i + 1, j), pt(i + U - 1, j)));
        if (len(n) < 1e-7) n = [0, j ? -1 : 1, 0];
        n = nrm(n);
        const p = pt(i, j);
        if (dot(n, sub(p, [x, y0, z])) < 0) n = mul(n, -1);
        vert(p, n, 1);
      }
    for (let j = 0; j < W; j++)
      for (let i = 0; i < U; i++) {
        const a = b0 + j * (U + 1) + i;
        I.push(a, a + 1, a + U + 1, a + 1, a + U + 2, a + U + 1);
      }
  };
  const shore = (a, d) => {
    let r = 2;
    while (pondD(PC[0] + Math.cos(a) * r, PC[1] + Math.sin(a) * r) < d) r += 0.03;
    return [PC[0] + Math.cos(a) * r, PC[1] + Math.sin(a) * r];
  };
  for (const a of [2.55, 2.72, 3.5, 3.62, 3.9, 4.75, 5.35, 0.12, 1.65, 1.78])
    for (let k = 0; k < 3; k++) {
      const [x, z] = shore(a + gs() * 0.09, rr(-0.5, 0.25));
      rock(x, z, k ? rr(0.07, 0.16) : rr(0.2, 0.38));
    }
  // half-buried boulders, brook stones, fallen timber
  for (let i = 0, g = 0; i < 15 && g++ < 300;) {
    const cx = rr(-32, 32),
      cz = rr(-32, 32);
    if (Math.hypot(cx, cz) < 5 || wetD(cx, cz) < 1 || trailD(cx, cz) < 0.7) continue;
    i++;
    const m = (2 + rnd() * 4) | 0;
    for (let k = 0; k < m; k++)
      rock(cx + gs() * (k ? 1.5 : 0.1), cz + gs() * (k ? 1.5 : 0.1), k ? rr(0.08, 0.24) : rr(0.3, 0.68));
  }
  for (const L of BROOK)
    for (let i = 20; i < L.length * 0.62; i += rr(5, 16) | 0) {
      const p = L[i];
      rock(p[0] + gs() * 0.75, p[1] + gs() * 0.75, rr(0.06, 0.2));
    }
  const tube = (P, R, m, sd) => {
    const S = R[0] < 0.05 ? 12 : R[0] < 0.12 ? 18 : 32,
      b0 = V.length / 10;
    let ln = 0;
    P.forEach((p, i) => {
      if (i) ln += len(sub(p, P[i - 1]));
      const t = nrm(sub(P[Math.min(i + 1, P.length - 1)], P[Math.max(i - 1, 0)])),
        u = nrm(cross(t, [0.1, 1, 0.05])),
        w = cross(u, t);
      for (let j = 0; j <= S; j++) {
        const a = (j / S) * TAU,
          n = add(mul(u, Math.cos(a)), w, Math.sin(a)),
          k = R[i] * (1 + 0.045 * Math.sin(a * 3 + i * 0.37 + sd) + 0.025 * Math.sin(a * 5 - i * 0.6 + sd * 2));
        vert(add(p, n, k), n, m, sd, (j / S) * Math.max(1, Math.round(R[0] * 5)), ln * 0.9 + sd * 0.37);
        if (i && j < S) {
          const q = b0 + i * (S + 1) + j;
          I.push(q - S - 1, q - S, q, q - S, q + 1, q);
        }
      }
    });
    for (const e of [0, P.length - 1]) {
      const c = vert(P[e], nrm(sub(P[e], P[e ? e - 1 : 1])), 5, sd, 0, 0),
        r0 = b0 + e * (S + 1),
        n = nrm(sub(P[e], P[e ? e - 1 : 1]));
      let pv = 0;
      for (let j = 0; j <= S; j++) {
        const o = (r0 + j) * 10,
          v = vert([V[o], V[o + 1], V[o + 2]], n, 5, sd, 1, j / S);
        if (j) I.push(c, pv, v);
        pv = v;
      }
    }
  };
  const log = (x, z, a, L, r, sd) => {
    const P = [],
      R = [];
    for (let i = 0; i <= 28; i++) {
      const t = i / 28,
        X = x + Math.cos(a) * L * t + Math.sin(a) * L * 0.1 * Math.sin(t * 3.6 + sd),
        Z = z + Math.sin(a) * L * t - Math.cos(a) * L * 0.1 * Math.sin(t * 3.6 + sd);
      P.push([
        X,
        ter(X, Z) * 0.88 +
          (ter(x, z) + (ter(x + Math.cos(a) * L, z + Math.sin(a) * L) - ter(x, z)) * t) * 0.12 +
          r * 0.55 +
          0.05 * Math.sin(t * 5 + sd),
        Z,
      ]);
      R.push(r * (1.12 - 0.62 * t) * (i ? 1 : 1.15));
    }
    tube(P, R, 4, sd);
    const q = P[19];
    for (let k = 0; k < 2; k++) {
      const b = a + (k ? 0.9 : -0.8),
        B = [],
        C = [];
      for (let i = 0; i <= 5; i++) {
        const t = i / 5;
        B.push([q[0] + Math.cos(b) * t * r * 4.5, q[1] + t * r * (k ? 1.5 : 2.6), q[2] + Math.sin(b) * t * r * 4.5]);
        C.push(r * 0.28 * (1 - 0.7 * t));
      }
      tube(B, C, 4, sd + k);
    }
  };
  log(-7.2, 7.6, 0.5, 4.6, 0.27, 1);
  log(15.2, -5.6, 2.5, 3.6, 0.2, 2);
  log(4.2, -17.5, 0.2, 3.4, 0.2, 4);
  log(-9, 21, 2.1, 4, 0.24, 5);
  // the old windthrow: a great trunk down across the grass with its root plate standing
  {
    const x = -15.5,
      z = -7.5,
      a = 0.95,
      L = 9.5,
      ca = Math.cos(a),
      sa = Math.sin(a),
      P = [],
      R = [];
    for (let i = 0; i <= 32; i++) {
      const t = i / 32,
        X = x + ca * L * t - sa * 0.5 * Math.sin(t * 2.6),
        Z = z + sa * L * t + ca * 0.5 * Math.sin(t * 2.6);
      P.push([X, ter(X, Z) + 0.34 + 0.42 * Math.pow(1 - t, 2) - 0.05 * t, Z]);
      R.push(0.5 * (1.12 - 0.72 * t));
    }
    tube(P, R, 4, 11);
    // the root plate: a torn disc of soil and roots standing on edge at the butt, lumpy and partly sunk, with the
    // roots leaving its face and rim (not one point in the trunk's centre)
    {
      const q = P[0],
        A = nrm(sub(P[0], P[2])),
        U0 = nrm(cross(A, [0, 1, 0])),
        W0 = cross(U0, A),
        RP = 1.75,
        TH = 0.32,
        o = rr(0, 99),
        C0 = add(q, A, 0.16),
        U = 48,
        Wn = 20,
        pt = (i, j) => {
          const a = ((i % U) / U) * TAU,
            b = (j / Wn) * Math.PI,
            d = [Math.sin(b) * Math.cos(a), Math.sin(b) * Math.sin(a), Math.cos(b)],
            rim = 1 + 0.22 * (n2(Math.cos(a) * 1.7 + o, Math.sin(a) * 1.7) - 0.5) + 0.1 * Math.sin(a * 7 + o),
            k = 1 + 0.18 * (n2(d[0] * 3 + o, d[1] * 3 + d[2] * 2) - 0.5);
          let p = add(add(add(C0, U0, d[0] * RP * rim * k), W0, d[1] * RP * 0.92 * rim * k), A, d[2] * TH * (1 + 0.6 * (n2(d[0] * 5, d[1] * 5 + o) - 0.5)));
          p[1] = Math.max(p[1], ter(p[0], p[2]) - 0.25);
          return p;
        };
      const b0 = V.length / 10;
      for (let j = 0; j <= Wn; j++)
        for (let i = 0; i <= U; i++) {
          let n = cross(sub(pt(i, Math.min(Wn, j + 1)), pt(i, Math.max(0, j - 1))), sub(pt(i + 1, j), pt(i + U - 1, j)));
          if (len(n) < 1e-7) n = mul(A, j ? -1 : 1);
          n = nrm(n);
          const p = pt(i, j);
          if (dot(n, sub(p, C0)) < 0) n = mul(n, -1);
          vert(p, n, 1, 7);
        }
      for (let j = 0; j < Wn; j++)
        for (let i = 0; i < U; i++) {
          const a = b0 + j * (U + 1) + i;
          I.push(a, a + U + 1, a + 1, a + 1, a + U + 1, a + U + 2);
        }
      // main roots radiate from the butt across the face of the plate and run out past its rim, bending down;
      // a fringe of thinner roots hangs from the rim, torn off short
      const root = (b, r0, r1, l, rad0, rad1, sd, fr) => {
        const B = [],
          Cr = [],
          K = 12;
        for (let k = 0; k <= K; k++) {
          const t = k / K,
            rr0 = lerp(r0, r1, t),
            bb = b + 0.12 * Math.sin(t * 5 + sd) + 0.06 * Math.sin(t * 13 + sd * 2),
            out = Math.max(0, rr0 - 1),
            p = add(add(add(C0, U0, Math.cos(bb) * RP * Math.min(rr0, 1) + Math.cos(bb) * out * l), W0, Math.sin(bb) * RP * 0.92 * Math.min(rr0, 1) + Math.sin(bb) * out * l), A, TH * fr + 0.05 * Math.sin(t * 7 + sd));
          p[1] -= out * out * l * 0.9;
          p[1] = Math.max(p[1], ter(p[0], p[2]) - 0.12);
          B.push(p);
          Cr.push(lerp(rad0, rad1, Math.pow(t, 0.8)));
        }
        tube(B, Cr, 4, sd);
      };
      for (let i = 0; i < 13; i++) {
        const b = (i / 13) * TAU + rr(-0.2, 0.2);
        root(b, 0.12, rr(1.08, 1.35), rr(0.8, 1.6), rr(0.11, 0.17), rr(0.035, 0.06), i, 0.62);
      }
      for (let i = 0; i < 40; i++) {
        const b = rr(0, TAU);
        root(b, rr(0.86, 0.98), rr(1.05, 1.3), rr(0.4, 1.1), rr(0.025, 0.05), rr(0.008, 0.02), 40 + i, rr(-0.3, 0.5));
      }
    }
    for (let k = 0; k < 6; k++) {
      const i = ((5 + k * 1.9) * 2) | 0,
        q = P[i],
        b = a + (k % 2 ? 1 : -1) * rr(0.7, 1.3),
        l = rr(0.8, 2.3),
        B = [],
        C = [];
      for (let j = 0; j <= 6; j++) {
        const t = j / 6;
        B.push([q[0] + Math.cos(b) * l * t, q[1] + l * t * rr(0.45, 0.6) - 0.3 * t * t, q[2] + Math.sin(b) * l * t]);
        C.push(R[i] * 0.42 * (1 - 0.8 * t));
      }
      tube(B, C, 4, k + 20);
    }
    for (const [q, n] of [
      [P[8], 0],
      [P[14], 1],
      [P[18], 2],
    ])
      for (let k = 0; k < 6; k++) {
        const sd = k % 2 ? 1 : -1,
          w = rr(0.06, 0.15),
          o = add(add(q, [ca, 0, sa], rr(-0.35, 0.35)), [-sa * sd, rr(-0.4, 0.5), ca * sd], 0.36),
          b0 = vert(o, [0, 1, 0], 5, 0.5);
        for (let j = 0; j <= 9; j++) {
          const e = (j / 9 - 0.5) * 3;
          vert(
            [
              o[0] + (-sa * sd * Math.cos(e) + ca * Math.sin(e)) * w,
              o[1] - 0.012,
              o[2] + (ca * sd * Math.cos(e) + sa * Math.sin(e)) * w,
            ],
            [0, 0.8, 0],
            5,
            0.9,
          );
          if (j) I.push(b0, b0 + j, b0 + j + 1);
        }
      }
  }
  rock(-9.5, -11.5, 1.25);
  rock(-8.2, -10.6, 0.45);
  rock(-10.9, -10.5, 0.3);
  rock(13.5, 7.5, 0.85);
  rock(14.4, 6.8, 0.4);
  rock(-19, 9, 1.05);
  rock(-17.8, 9.8, 0.5);
  for (const [x, z, w] of [
    [-5.4, 10.4, 1],
    [17.4, -12, 0.8],
    [7.5, 17.5, 1.2],
  ]) {
    const y = ter(x, z);
    tube(
      [0, 1, 2, 3, 4, 5].map((i) => [x + i * 0.01, y - 0.12 + i * 0.105 * w, z]),
      [0.62, 0.47, 0.39, 0.36, 0.35, 0.345].map((r) => r * w),
      4,
      x,
    );
    for (let i = 0; i < 7; i++) {
      const b = (i / 7) * TAU + rr(-0.25, 0.25),
        l = rr(0.5, 1.15) * w,
        B = [],
        C = [];
      for (let k = 0; k <= 5; k++) {
        const t = k / 5,
          X = x + Math.cos(b + t * 0.4) * (0.28 + l * t) * w,
          Z = z + Math.sin(b + t * 0.4) * (0.28 + l * t) * w;
        B.push([X, ter(X, Z) + 0.16 * w * (1 - t) * (1 - t) - 0.03 * t, Z]);
        C.push(0.13 * w * (1 - 0.8 * t));
      }
      tube(B, C, 4, i);
    }
  }
  for (let i = 0; i < 120; i++) {
    const x = rr(-32, 32),
      z = rr(-32, 32),
      a = rr(0, TAU),
      L = rr(0.5, 1.7),
      r = rr(0.008, 0.022),
      y = ter(x, z);
    if (wetD(x, z) < 0.3) continue;
    tube(
      [0, 1, 2, 3, 4].map((j) => {
        const t = j / 4,
          X = x + Math.cos(a + t * 0.5) * L * t,
          Z = z + Math.sin(a + t * 0.5) * L * t;
        return [X, ter(X, Z) + r + 0.02 + 0.05 * Math.sin(t * 3), Z];
      }),
      [r, r * 0.9, r * 0.8, r * 0.6, r * 0.3],
      4,
      i,
    );
  }
  for (const [a, m] of [
    [2.15, 90],
    [2.35, 60],
    [4.35, 80],
    [4.6, 110],
    [5.7, 60],
    [1.35, 50],
  ])
    for (let i = 0; i < m; i++) {
      const [x, z] = shore(a + gs() * 0.13, rr(-0.75, 0.1)),
        y = ter(x, z),
        h = rr(0.7, 1.6),
        az = rr(0, TAU),
        bn = rr(0.03, 0.4),
        w = rr(0.005, 0.009),
        f = az + 1.57,
        wx = Math.cos(f) * w,
        wz = Math.sin(f) * w,
        s = rnd(),
        SG = 7,
        b0 = V.length / 10;
      for (let k = 0; k <= SG; k++) {
        const t = k / SG,
          o = bn * h * t * t,
          q = 1 - t * t * 0.95,
          X = x + Math.cos(az) * o,
          Z = z + Math.sin(az) * o,
          Y = y + h * (t - 0.2 * bn * t * t),
          n = nrm([Math.cos(az), 0.4, Math.sin(az)]);
        vert([X - wx * q, Y, Z - wz * q], n, 2, s);
        vert([X + wx * q, Y, Z + wz * q], n, 2, s);
        if (k) {
          const a = b0 + k * 2 - 2;
          I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
        }
      }
    }
  for (const L of BROOK)
    for (let c = 12; c < L.length * 0.6; c += (14 + rnd() * 34) | 0) {
      const p = L[c],
        m = (8 + rnd() * 30) | 0,
        sd = rnd() < 0.5 ? 1 : -1,
        t = nrm([L[c + 1][0] - p[0], 0, L[c + 1][1] - p[1]]);
      for (let i = 0; i < m; i++) {
        const o = sd * rr(0.35, 1.15),
          x = p[0] - t[2] * o + t[0] * gs() * 0.9,
          z = p[1] + t[0] * o + t[2] * gs() * 0.9,
          y = ter(x, z);
        if (y > WY + 0.25) continue;
        const h = rr(0.45, 1.15),
          az = rr(0, TAU),
          bn = rr(0.05, 0.5),
          w = rr(0.004, 0.008),
          f = az + 1.57,
          wx = Math.cos(f) * w,
          wz = Math.sin(f) * w,
          s = rnd(),
          b0 = V.length / 10;
        for (let k = 0; k <= 5; k++) {
          const t = k / 5,
            o = bn * h * t * t,
            q = 1 - t * t * 0.95,
            X = x + Math.cos(az) * o,
            Z = z + Math.sin(az) * o,
            Y = y + h * (t - 0.2 * bn * t * t),
            n = nrm([Math.cos(az), 0.4, Math.sin(az)]);
          vert([X - wx * q, Y, Z - wz * q], n, 2, s);
          vert([X + wx * q, Y, Z + wz * q], n, 2, s);
          if (k) {
            const a = b0 + k * 2 - 2;
            I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
          }
        }
      }
    }
  const pads = [];
  for (const [a, r] of [
    [2.9, 2.6],
    [0.6, 2.7],
    [4.9, 2.4],
  ])
    for (let i = 0; i < 70 && pads.length < 46; i++) {
      const x = PC[0] + Math.cos(a) * r + gs() * 0.75,
        z = PC[1] + Math.sin(a) * r + gs() * 0.75,
        q = rr(0.07, 0.15);
      if (pondD(x, z) > -0.35 || pads.some((p) => Math.hypot(p[0] - x, p[1] - z) < (p[2] + q) * 0.92)) continue;
      pads.push([x, z, q]);
      const t = rr(0, TAU),
        s = rnd() * 0.9 + 0.05,
        b0 = vert([x, WY + 0.008, z], [0, 1, 0], 3, s, 0, 0);
      for (let k = 0; k <= 18; k++) {
        const an = t + 0.18 + (k / 18) * (TAU - 0.36),
          rd = q * (1 + 0.03 * Math.sin(an * 7));
        vert(
          [x + Math.cos(an) * rd, WY + 0.012 + 0.004 * Math.sin(an * 3), z + Math.sin(an) * rd],
          [0, 1, 0],
          3,
          s,
          1,
          k / 18,
        );
        if (k) I.push(b0, b0 + k, b0 + k + 1);
      }
    }
  return { V: new Float32Array(V), I: new Uint32Array(I), nt };
}
