// A static flow field following both brooks and the pond. Pack two 20 × 160 m strips
// side by side, sheared along the northern channel (flowUV in water.fs). This spends
// the texels on water, resolving ~8 cm wakes with one 4 MiB RGBA8 texture.
// Left half: world velocity (m/s), riffle strength, brook weight.
// Right half: standing surface slope, aeration, wake direction.
import { clamp, hash, lerp, n2, ss } from '../core/math';
import { BROOK, pondD, ter, WY } from './terrain';

export const FLOW_W = 512,
  FLOW_H = 2048;
const N = FLOW_W / 2,
  step = 160 / FLOW_H;
const centre = (z) => 7.5 - 0.53 * clamp(z - 1, 0, 65);
const at = (i, j) => (j * FLOW_W + i) * 4;
const signed = (v) => 128 + Math.round(127 * clamp(v, -1, 1));
const byte = (v) => Math.round(255 * clamp(v, 0, 1));
const IN = BROOK[1],
  OUT = BROOK[0];

// Iterate only the texels near a channel segment or a stone.
function region(x, z, r, visit) {
  const row = (z + 80) / step - 0.5,
    pad = r / step;
  for (let j = Math.max(0, Math.ceil(row - pad)); j <= Math.min(FLOW_H - 1, row + pad); j++) {
    const pz = (j + 0.5) * step - 80;
    const cx = centre(pz),
      col = (x - cx) / step + N / 2 - 0.5;
    for (let i = Math.max(0, Math.ceil(col - pad)); i <= Math.min(N - 1, col + pad); i++)
      visit(at(i, j), (i + 0.5 - N / 2) * step + cx, pz, j * N + i);
  }
}

// Speed rises where the banks narrow. Use a smoothly changing tangent at bends
// to avoid showing the control polygon in the reflections.
const reaches = [OUT, IN].map((line, branch) => {
  let distance = 0;
  return line.map(([x, z], i) => {
    if (i) distance += Math.hypot(x - line[i - 1][0], z - line[i - 1][1]);
    const [ax, az] = line[Math.max(0, i - 2)],
      [bx, bz] = line[Math.min(line.length - 1, i + 2)];
    const inv = (branch ? -1 : 1) / (Math.hypot(bx - ax, bz - az) || 1);
    const tx = (bx - ax) * inv,
      tz = (bz - az) * inv;
    const [cx, cz] = line[Math.max(0, i - 6)],
      [dx, dz] = line[Math.min(line.length - 1, i + 6)];
    const bend = Math.abs((x - cx) * (dz - z) - (z - cz) * (dx - x));
    const width = 0.46 + 0.42 * n2(x * 0.21 + 5, z * 0.21) + 0.12 * n2(x * 1.3, z * 1.3);
    const riffle = ss(0.34, 0.86, 0.42 * (1 - width) + 0.25 * bend + 0.64 * n2(x * 0.42, z * 0.42));
    const speed = clamp(0.32 * (0.78 / width) ** 1.5 * (0.85 + 0.66 * riffle), 0.18, 0.69);
    return { x, z, tx, tz, width, speed, riffle, distance };
  });
});

// These same stones are embedded in the mesh by buildSolid. Keep placement
// independent of the random sequence for the surrounding trees and plants.
export const BROOK_STONES = [];
for (const [branch, line] of reaches.entries()) {
  let next = branch ? 3.5 : 4.1;
  for (const [i, p] of line.entries()) {
    if (p.distance < next || p.distance > 55) continue;
    const r = (k) => hash(211 * branch + 17 * i + 3, k * 57 + 313);
    const side = r(0) < 0.5 ? -1 : 1;
    const count = 1 + Math.floor(2.3 * r(1));
    for (let j = 0; j < count; j++) {
      const offset = side * p.width * (0.1 + 0.36 * r(2) + 0.36 * j);
      const along = j * (0.25 + 0.16 * r(6));
      const x = p.x - p.tz * offset + p.tx * along,
        z = p.z + p.tx * offset + p.tz * along;
      const depth = WY - ter(x, z);
      if (depth < 0.035) continue;
      const radius = (j ? 0.09 : 0.145) + r(9 + j) * (j ? 0.065 : 0.085);
      const top = (j ? 0.008 : 0.041) + r(12 + j) * (j ? 0.05 : 0.085);
      BROOK_STONES.push({ x, z, radius, top, tx: p.tx, tz: p.tz });
    }
    next = p.distance + 2.6 + r(8) * 4.4;
  }
}

export const FLOW = (() => {
  const F = new Uint8Array(FLOW_W * FLOW_H * 4);
  const D = new Float32Array(N * FLOW_H).fill(5);
  for (let o = 0; o < F.length; o += 4) F[o] = F[o + 1] = 128;
  for (const line of reaches) {
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1],
        b = line[i],
        dx = b.x - a.x,
        dz = b.z - a.z;
      const inv = 1 / (dx * dx + dz * dz);
      region(a.x, a.z, 2, (o, x, z, k) => {
        const t = clamp(((x - a.x) * dx + (z - a.z) * dz) * inv, 0, 1);
        const ex = x - a.x - t * dx,
          ez = z - a.z - t * dz;
        const d2 = ex * ex + ez * ez;
        if (d2 >= D[k]) return;
        D[k] = d2;
        const width = lerp(a.width, b.width, t);
        const profile = Math.max(0, 1 - d2 / (width + 0.14) ** 2);
        const speed = lerp(a.speed, b.speed, t) * profile;
        F[o] = signed(speed * lerp(a.tx, b.tx, t));
        F[o + 1] = signed(speed * lerp(a.tz, b.tz, t));
        F[o + 2] = byte(lerp(a.riffle, b.riffle, t) * profile);
        F[o + 3] = byte(1 - ss(1, 2.25, d2));
      });
    }
  }

  // Blend a weak potential flow through the pool into both mouths.
  const [ax, az] = IN[0],
    [bx, bz] = OUT[0];
  region(6.3, 4.9, 8, (o, x, z) => {
    const w = ss(-0.45, 1.55, pondD(x, z));
    if (w >= 1) return;
    const ra = (x - ax) ** 2 + (z - az) ** 2 + 0.6,
      rb = (x - bx) ** 2 + (z - bz) ** 2 + 0.6;
    const vx = (x - ax) / ra - (x - bx) / rb,
      vz = (z - az) / ra - (z - bz) / rb;
    const scale = Math.min(0.09, 0.12 / (Math.hypot(vx, vz) || 1));
    F[o] = signed(lerp(vx * scale, (F[o] - 128) / 127, w));
    F[o + 1] = signed(lerp(vz * scale, (F[o + 1] - 128) / 127, w));
    F[o + 2] = Math.round(F[o + 2] * w);
    F[o + 3] = Math.round(F[o + 3] * w);
  });

  // Analytic local flow around a circular obstacle, with a slower, aerated wake.
  // The bow and V waves stay anchored to the stone while ripples pass through.
  for (const { x, z, tx, tz, radius } of BROOK_STONES) {
    const r = 0.8 * radius;
    // Orient over the whole wake with its stone's fixed channel tangent.
    // A pointwise velocity frame would shear the foam apart at the bow.
    const direction = byte(0.5 + Math.atan2(tz, tx) / (2 * Math.PI));
    region(x, z, 1.65, (o, px, pz) => {
      const dx = px - x,
        dz = pz - z,
        d = Math.hypot(dx, dz);
      if (!F[o + 3]) return;
      const along = dx * tx + dz * tz,
        side = -dx * tz + dz * tx;
      const end = 1 - ss(1, 1.55, d);
      const v = Math.max(0.001, d * d);
      const k = Math.min(0.94, (r * r) / v) * (1 - ss(0.42, 0.86, d));
      const downstream = ss(0, 0.18, along) * end;
      const trail = downstream * Math.exp(-along * 1.2 - (side / (r + 0.12 * Math.max(0, along) + 0.03)) ** 2);
      const vx = (F[o] - 128) / 127,
        vz = (F[o + 1] - 128) / 127,
        speed = Math.hypot(vx, vz);
      F[o] = signed((vx + speed * k * (tx - (2 * dx * along) / v)) * (1 - 0.54 * trail));
      F[o + 1] = signed((vz + speed * k * (tz - (2 * dz * along) / v)) * (1 - 0.54 * trail));
      const u = (d - r - 0.052) / (0.054 + 0.25 * r);
      const bow = Math.exp(-u * u) * (1 - ss(-0.03, 0.8, along / (d + 0.001)));
      const offset = Math.abs(side) - r * 0.77 - 0.27 * along;
      const tail = downstream * Math.exp(-along * 0.86 - (offset / 0.24) ** 2);
      const wave = 0.13 * tail * Math.sin(offset * 24 + 1.4);
      const slope = (-0.2 * u * bow) / Math.max(0.001, d);
      const j = o + 4 * N;
      const sx = slope * dx + wave * (-tz * Math.sign(side) - 0.27 * tx);
      const sz = slope * dz + wave * (tx * Math.sign(side) - 0.27 * tz);
      F[j] = signed((F[j] - 128) / 127 + sx / 0.24);
      F[j + 1] = signed((F[j + 1] - 128) / 127 + sz / 0.24);
      const foam = byte(0.48 * bow + 0.98 * trail + 0.23 * tail);
      F[o + 2] = Math.max(F[o + 2], byte(0.72 * bow + 0.85 * trail + 0.8 * tail));
      if (foam >= F[j + 2]) {
        F[j + 2] = foam;
        F[j + 3] = direction;
      }
    });
  }
  return F;
})();
