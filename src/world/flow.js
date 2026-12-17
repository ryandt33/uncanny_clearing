// The water's flow: one field for the brooks and the pond, so ripples, foam and reflections travel downstream together.
// The north brook feeds the pond and the south brook drains it. In a brook the current follows the channel, fastest
// mid-stream and where the channel narrows, slack at the banks (a laminar profile across); in the pond a slow drift
// runs from the inlet's mouth to the outlet's, dying away from the line between them.
// FLOW: FS x FS RGBA8 over the 160 m map: r,g = velocity (x,z) at 0.5 +- 0.5 per FLOW_V m/s; b = rough water (narrows
// and bends, where riffles and foam form); a = 1 in a brook channel (0 in the pond).
import { n2, clamp } from '../core/math';
import { BROOK, FS, pondD } from './terrain';

export const FLOW_V = 0.8;
const IN = BROOK[1],
  OUT = BROOK[0];

export const FLOW = (() => {
  const N = FS,
    D = new Float32Array(N * N).fill(9),
    VX = new Float32Array(N * N),
    VZ = new Float32Array(N * N),
    RG = new Float32Array(N * N),
    R = 3; // metres either side of a channel's centre line
  const q = Math.ceil((R / 160) * N);
  for (const [L, dir] of [
    [IN, -1],
    [OUT, 1],
  ]) {
    for (let i = 0; i < L.length; i++) {
      const p = L[i],
        a = L[Math.max(0, i - 2)],
        b = L[Math.min(L.length - 1, i + 2)];
      let tx = (b[0] - a[0]) * dir,
        tz = (b[1] - a[1]) * dir;
      const tl = Math.hypot(tx, tz) || 1;
      tx /= tl;
      tz /= tl;
      // bend: how sharply the channel turns here (riffles and foam on the outside of bends)
      const c = L[Math.max(0, i - 6)],
        d = L[Math.min(L.length - 1, i + 6)],
        bend = Math.abs((p[0] - c[0]) * (d[1] - p[1]) - (p[1] - c[1]) * (d[0] - p[0])) / 1.5;
      // the channel's half-width here, as terrain.js carves it (brookD)
      const hw = 0.46 + 0.42 * n2(p[0] * 0.21 + 5, p[1] * 0.21),
        u = ((p[0] + 80) / 160) * N,
        v = ((p[1] + 80) / 160) * N;
      for (let j = Math.max(0, (v - q) | 0); j <= Math.min(N - 1, v + q); j++)
        for (let k = Math.max(0, (u - q) | 0); k <= Math.min(N - 1, u + q); k++) {
          const x = ((k + 0.5) / N) * 160 - 80,
            z = ((j + 0.5) / N) * 160 - 80,
            e = Math.hypot(x - p[0], z - p[1]),
            o = j * N + k;
          if (e >= D[o]) continue;
          D[o] = e;
          // speed: continuity makes a narrow channel run faster; laminar profile across it, slack at the banks
          const s = 0.32 * (0.85 / (hw + 0.4)) * Math.max(0, 1 - (e / (hw + 0.25)) ** 2);
          VX[o] = tx * s;
          VZ[o] = tz * s;
          RG[o] = clamp(bend * 0.5 + (0.85 - hw) * 0.8, 0, 1);
        }
    }
  }
  // the pond: a slow drift from the inlet mouth to the outlet mouth, strongest on the line between them
  const A = IN[0],
    B = OUT[0];
  for (let j = 0; j < N; j++)
    for (let k = 0; k < N; k++) {
      const x = ((k + 0.5) / N) * 160 - 80,
        z = ((j + 0.5) / N) * 160 - 80,
        o = j * N + k;
      if (pondD(x, z) > 0.4) continue;
      // a source at the inlet, a sink at the outlet: the potential flow between them
      const ax = x - A[0],
        az = z - A[1],
        bx = x - B[0],
        bz = z - B[1],
        ra = ax * ax + az * az + 0.6,
        rb = bx * bx + bz * bz + 0.6;
      let vx = ax / ra - bx / rb,
        vz = az / ra - bz / rb;
      const m = Math.hypot(vx, vz) || 1,
        s = Math.min(0.12, m * 0.09);
      vx = (vx / m) * s;
      vz = (vz / m) * s;
      VX[o] = vx;
      VZ[o] = vz;
      RG[o] *= 0.3;
      D[o] = 9; // still water: not a channel (a = 0)
    }
  const F = new Uint8Array(N * N * 4);
  for (let o = 0; o < N * N; o++) {
    F[o * 4] = clamp(Math.round((0.5 + (0.5 * VX[o]) / FLOW_V) * 255), 0, 255);
    F[o * 4 + 1] = clamp(Math.round((0.5 + (0.5 * VZ[o]) / FLOW_V) * 255), 0, 255);
    F[o * 4 + 2] = Math.round(RG[o] * 255);
    F[o * 4 + 3] = D[o] < R ? 255 : 0;
  }
  return F;
})();
