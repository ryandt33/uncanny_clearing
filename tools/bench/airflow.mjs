import { SHOOT_WORDS, SHOOT_BYTES } from '../../src/world/branchWind.js';
// Check the wind integral and the inverse clock used by leaf.vs, including
// scrubbing and both gales. No browser or hardware acceleration required.
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';
import { createAirflow } from '../../src/sim/airflow.js';

const hooks = registerHooks({
  resolve(specifier, context, resolve) {
    return resolve(specifier.startsWith('.') && !specifier.endsWith('.js') ? specifier + '.js' : specifier, context);
  },
});
const { autumnGales, GALE_LENGTH, leafShift } = await import('../../src/sim/climate.js');
const { S } = await import('../../src/sim/state.js');
const { leafState } = await import('../../src/sim/growth.js');
const { growTree } = await import('../../src/world/growTree.js');
const { SP } = await import('../../src/world/species.js');
const { hashSlot } = await import('../../src/gl/plantSlots.js');
hooks.deregister();

const air = createAirflow();
const east = { wd: [1, 0], wind: 1.4, drift: 0.8 };
const north = { wd: [0, -1], wind: 0.3, drift: 0 };
const base = 7200;
const origin = [...air.sample(base, east)];
assert.deepEqual([...air.sample(base, east)], origin);
const next = [...air.sample(base + 1 / 60, north)];
for (const [i, v] of [0.7, -0.15, 0.4, 0].entries()) {
  assert(Math.abs(next[i] - origin[i] - v / 60) < 1e-10, 'A wind change teleported particles');
}
assert.deepEqual([...air.sample(base, east)], origin);
air.reset();
assert.deepEqual([...air.sample(5, north)], [0, -1.5, 0, -0]);
const ramp = (fps) => {
  air.reset();
  for (let i = 0; i <= fps; i++) air.sample(i / fps, { ...east, wind: i / fps });
  return air.sample(1, { ...east, wind: 1 })[0];
};
assert(Math.abs(ramp(30) - ramp(144)) < 1e-12 && Math.abs(ramp(30) - 0.5) < 1e-12);

// Independent CPU translation of the shader. Cross-check the result against
// the actual growth curve (which is evaluated in the other direction).
function releaseDate(target, start, advance) {
  const x = target - start;
  if (x <= 0) return target;
  if (x >= GALE_LENGTH + advance) return target - advance;
  let t = x / (GALE_LENGTH + advance);
  for (let i = 0; i < 3; i++) {
    const err = t * GALE_LENGTH + advance * t * t * (3 - 2 * t) - x;
    t -= err / (GALE_LENGTH + 6 * advance * t * (1 - t));
  }
  return start + GALE_LENGTH * t;
}
const release = (target, [a, x, b, y]) => releaseDate(releaseDate(target, a, x), b, y);
let worst = 0;
for (let year = 0; year < 60; year++)
  for (const n of [1, 2, 3, 4]) {
    const gusts = autumnGales(year + 0.68, n);
    assert(gusts[2] > gusts[0] + GALE_LENGTH);
    let last = 0;
    for (let i = 0; i <= 2000; i++) {
      const s = 0.55 + (0.27 * i) / 2000;
      const actual = release(s - leafShift(year + s, n), gusts);
      assert(actual > last);
      last = actual;
      worst = Math.max(worst, Math.abs(actual - s) * 600);
    }
  }
assert(worst < 0.00001);
S.T = 30.68;
const gales = autumnGales(S.T);
const time = (start, fraction) => release(start + 0.11 * (0.5 - Math.sin(Math.asin(2 * fraction - 1) / 3)), gales);
for (const k of ['oak', 'birch', 'maple', 'cherry']) {
  const tree = { x: -3, z: 7 };
  const { dropStart } = leafState(k, tree, 0.68);
  for (let i = 1; i < 1000; i++) {
    const fraction = i / 1000,
      date = time(dropStart, fraction);
    const f = (s) => leafState(k, tree, s).amt;
    assert(f(date - 1e-6) > fraction && f(date + 1e-6) < fraction);
  }
}

// Sample real shoots. Test for short groups of releases without stripping
// entire regions at once or changing the tree's mean seasonal progression.
const fract = (x) => x - Math.floor(x);
let total = 0,
  coherent = 0,
  scattered = 0;
const buckets = new Uint32Array(10);
for (const k of ['birch', 'oak', 'maple']) {
  const { cb, n } = growTree(573, k),
    p = new Float32Array(cb),
    packed = new Int8Array(cb);
  for (let s = 0; s < n; s++) {
    const rn = packed[s * SHOOT_BYTES + 19] / 254 + 0.5;
    const [x, y, z] = [17, 31, 57].map((o, j) => Math.floor(p[s * SHOOT_WORDS + j] * 1.25 + 7.38 * o));
    const g = hashSlot(x + hashSlot(y + hashSlot(z))) / 4294967296;
    let close = 0;
    for (let i = 0; i < SP[k].nl; i++) {
      const ri = fract(rn * 91.7 + i * 0.618);
      const single = fract(ri * 43.7 + rn * 19.3) >= 0.81;
      const group = single ? fract(g * 7.61 + ri * 5.43) : g;
      const f = Math.max(0.0001, fract(group + 0.009 * (rn - 0.5) + 0.005 * (ri - 0.5)));
      buckets[Math.floor(10 * f)]++;
      if (Math.abs(time(0.62, f) - time(0.62, g)) * 600 < 0.75) close++;
      if (single) scattered++;
      total++;
    }
    if (close >= 3) coherent += close;
  }
}
assert(total > 10000);
assert(coherent / total > 0.7);
assert(scattered / total > 0.1 && scattered / total < 0.28);
for (const n of buckets) assert(Math.abs(n / total - 0.1) < 0.035);
console.log({ leafSamples: total, groupedWithin750ms: coherent, individual: scattered, maxClockErrorSeconds: worst });
