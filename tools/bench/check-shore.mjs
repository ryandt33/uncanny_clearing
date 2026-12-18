import assert from 'node:assert/strict';
// Run with Node 22.15 or newer. Resolve extensionless project imports in the same way as Vite.
import { registerHooks } from 'node:module';
const hooks = registerHooks({
  resolve(specifier, context, resolve) {
    return resolve(specifier.startsWith('.') && !specifier.endsWith('.js') ? specifier + '.js' : specifier, context);
  },
});
const { FLOW, FLOW_W, FLOW_H, BROOK_STONES } = await import('../../src/world/flow.js');
const { BROOK, pondD, PC, FS } = await import('../../src/world/terrain.js');
const { buildSolid } = await import('../../src/world/solid.js');
const { groundY, buildShoreMap, PEB_D } = await import('../../src/world/pebbles.js');
hooks.deregister();

// Bilinear sampling of the first two quadrants of the packed RGBA8 flow map.

const W = FLOW_W,
  H = FLOW_H;
const sample = (x, z) => {
  const cx = 7.5 - 0.53 * Math.min(65, Math.max(z - 1, 0));
  const a = (0.25 + (x - cx) / 40) * W - 0.5,
    b = (z / 160 + 0.5) * H - 0.5;
  assert(a > 0 && a < W / 2 - 1 && b >= 0 && b < H - 1);
  const i = Math.floor(a),
    j = Math.floor(b),
    f = a - i,
    g = b - j,
    k = (i + j * W) * 4;
  const get = (l) =>
    ((1 - f) * FLOW[k + l] + f * FLOW[k + l + 4]) * (1 - g) +
    ((1 - f) * FLOW[k + l + 4 * W] + f * FLOW[k + l + 4 + 4 * W]) * g;
  const dx = (get(0) - 128) / 127,
    dz = (get(1) - 128) / 127;
  return { dx, dz, speed: Math.hypot(dx, dz), weight: get(3) / 255, riffle: get(2) / 255, foam: get(W * 2 + 2) / 255 };
};
for (const [id, line] of BROOK.entries()) {
  let speeds = [],
    progress = [],
    count = 0,
    slack = 0;
  for (let i = 1; i < line.length - 1; i++) {
    const [x, z] = line[i];
    if (Math.abs(z) > 78 || pondD(x, z) < 1.55) continue;
    const [a, b] = line[i + 1],
      [c, d] = line[i - 1],
      n = (id ? -1 : 1) / Math.hypot(a - c, b - d),
      tx = (a - c) * n,
      tz = (b - d) * n;
    const { dx, dz, speed, weight } = sample(x, z);
    assert(weight > 0.9);
    progress.push(dx * tx + dz * tz);
    speeds.push(speed);
    count++;
    slack += sample(x - tz * 0.7, z + tx * 0.7).speed;
  }
  speeds.sort((a, b) => a - b);
  progress.sort((a, b) => a - b);
  console.log(id, {
    count,
    speeds: [0, 0.5, 0.95, 1].map((q) => speeds[Math.floor((count - 1) * q)]),
    slack: slack / count,
    forward: progress.filter((v) => v > 0).length,
    reverse: progress.filter((v) => v <= 0).length,
  });
  assert(progress.filter((v) => v > 0).length / count > 0.98);
}
const pond = sample(...PC);
console.log({ pond });
assert(pond.weight === 0 && pond.foam === 0 && pond.speed < 0.1);
const positive = BROOK_STONES.filter(
  ({ x, z, tx, tz }) => sample(x + 0.3 * tx, z + 0.3 * tz).foam > sample(x - 0.3 * tx, z - 0.3 * tz).foam,
);
console.log({ nStones: BROOK_STONES.length, wakeIsDownstream: positive.length });
assert(BROOK_STONES.length > 0 && positive.length >= BROOK_STONES.length * 0.95);

// Each reed is a strip. Both ends of its bottom edge must meet the actual
// terrain triangle, even on steep banks and through a seasonal change.
const { V } = buildSolid();
let roots = 0,
  minimum = Infinity,
  maximum = -Infinity;
for (let i = 0; i < V.length; i += 10) {
  if (V[i + 6] !== 2 || V[i + 9] !== 0) continue;
  roots++;
  const depth = groundY(V[i], V[i + 2]) - V[i + 1];
  minimum = Math.min(depth, minimum);
  maximum = Math.max(depth, maximum);
  assert(depth > 0 && depth < 0.05, 'Reed base separated from bank');
}
assert(roots > 0 && roots % 2 === 0);
console.log({ reeds: roots / 2, minimum, maximum });

// At either supported height, the upper-left quadrant still contains the
// precise density field used for the transition to distant pebble textures.
for (const limit of [2048, 4096]) {
  const { w, h, data } = buildShoreMap(V, limit);
  assert.equal(data.length, w * h);
  assert.equal(h, limit);
  for (let j = 0; j < FS; j++)
    for (let i = 0; i < FS; i++) assert.equal(data[j * w + i], Math.round(255 * PEB_D[j * FS + i]));
  assert(data.subarray(w * FS).some((x) => x > 0));
}
