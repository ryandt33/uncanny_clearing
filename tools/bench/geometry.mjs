import { TUBE_WORDS, TUBE_BYTES, SHOOT_WORDS, branchForks } from '../../src/world/branchWind.js';
// Node 22.15+. Deterministic CPU checks for the data submitted to both tree renderers.
// Run separately from frame-time measurements. No graphics adapter or server is required.
import { treeWind, windReach } from '../../src/sim/treeWind.js';
import assert from 'node:assert/strict';
import { registerHooks } from 'node:module';

globalThis.window = { __test: 1, __hi: 1 };
globalThis.matchMedia = () => ({ matches: false });
const hooks = registerHooks({
  resolve(specifier, context, resolve) {
    return resolve(specifier.startsWith('.') && !specifier.endsWith('.js') ? specifier + '.js' : specifier, context);
  },
});
const { setSeed, rr, rnd, nrm, cross, view, persp, mm } = await import('../../src/core/math.js');
const { growTree } = await import('../../src/world/growTree.js');
const { SP } = await import('../../src/world/species.js');
const { createGeometry } = await import('../../src/gl/geometry.js');
const { treeShadowTest } = await import('../../src/gl/treeShadows.js');
const { branchStrips, tubeRanges } = await import('../../src/gl/tube.js');
hooks.deregister();

// Separate forks may cross in space. The parent links must win, even
// when two terminal shoots occupy exactly the same position.
const fork = branchForks(
  [
    [0, 0, 0],
    [0, 3, 0],
    [0, 6, 0],
    [-1, 4, 0],
    [1, 4, 0],
    [0, 5, 1],
    [0, 5, 1],
  ],
  [-1, 0, 1, 1, 1, 3, 4],
  [1, 2, -1, 5, 6, -1, -1],
  (i) => (i === 3 ? 0.1 : 0.02),
);
assert.deepEqual([...fork.slice(0, 3)], [0, 0, 0]);
assert(fork[3] && fork[4] && fork[3] !== fork[4]);
assert.equal(fork[3], fork[5]);
assert.equal(fork[4], fork[6]);
assert(fork[3] >>> 26 < fork[4] >>> 26, 'Thicker limb must have lower compliance');
assert.equal((fork[3] >>> 8) & 255, 3 * 12);

const tree = { x: 1, z: -3, rot: 1, ph: 2.1, sc: 1.15 };
const pose = (time, wind, heading = 0) =>
  treeWind(new Float32Array(4), tree, SP.oak, 1, { wind, wd: [Math.cos(heading), Math.sin(heading)] }, time);
const initial = pose(22, 1.5);
assert.deepEqual([...pose(22, 0)], [0, 0, 0, 0]);
assert.notDeepEqual(pose(23, 1.5), initial);
assert.deepEqual(pose(22, 1.5), initial, 'Pose depends on camera or on previous frames');
for (let i = 0; i < 900; i++) {
  const a = pose(i / 30, 1.5),
    b = pose(i / 30, 0.2);
  assert(a.every(Number.isFinite));
  assert(Math.hypot(...a) > Math.hypot(...b));
  assert(windReach(12, 6, 1.5, a) <= windReach(12, 6, 1.5));
}
// A late change in weather heading rotates the load smoothly, without
// multiplying the angle change by the age of the scene.
const long = pose(86400, 1);
assert(Math.hypot(...pose(86400, 1, 0.001).map((v, i) => v - long[i])) < 0.0011 * Math.hypot(...long));

// Capture generated template buffers directly. Verify all index streams, including
// the four-cluster copies, fit their vertex buffers and every retained needle is
// in the original order. In particular the woody stems have a reserved rank of zero.
const helpers = { buf: (data) => data, attr() {}, vao: (run) => run() };
const gl = { createBuffer: () => ({}), bindBuffer() {}, bufferData() {} };
createGeometry(gl, helpers, { V: [], I: [] });
const reverse6 = Array.from({ length: 64 }, (_, x) =>
  parseInt(x.toString(2).padStart(6, '0').split('').reverse().join(''), 2),
);
const templates = new Set(Object.values(SP).flatMap((q) => q.m));
let ranks = 0;
for (const template of templates) {
  for (const [copies, draw] of Object.entries(template.r)) {
    assert.equal(draw.n, template.n * Number(copies));
    assert.equal(draw.b.length, template.nv * 4 * Number(copies));
    assert.equal(draw.n % 3, 0);
    for (const v of draw.i) assert(v < 65535 && v * 4 < draw.b.length, 'Template index out of range');
    for (const [cut, range] of draw.ranges.entries()) {
      if (!range) continue;
      const start = range.offset / draw.i.BYTES_PER_ELEMENT;
      let k = start;
      for (let i = 0; i < draw.n; i++) {
        const v = draw.i[i],
          ordinal = ((draw.b[4 * v + 2] % 64) * 56) / template.nn;
        if (reverse6[ordinal] < cut) assert.equal(draw.i[k++], v, 'Needle rank or order changed');
      }
      assert.equal(k - start, range.n);
      assert.equal(range.n % 3, 0);
      ranks++;
    }
  }
}
assert(ranks > 0);

// Substituting a strip must keep each live segment in the same order. Check
// both ring centres, their previous growth positions, and both age fields.
let stripSegments = 0,
  stripBytes = 0;
function checkStrips(mesh, tubes) {
  const strips = branchStrips(mesh);
  if (!strips) return;
  stripBytes += strips.vertices.byteLength + strips.indices.byteLength;
  const f = new Float32Array(tubes.vertices.buffer),
    g = new Float32Array(strips.vertices.buffer);
  for (const [age, range] of tubes.ranges.entries()) {
    const strip = strips.ranges[age];
    for (const level of [1, 2]) {
      const base = range.offset / tubes.indices.BYTES_PER_ELEMENT;
      const first = strip.offset / strips.indices.BYTES_PER_ELEMENT;
      let k = first + (level === 1 ? strip.lod[1] : 0);
      for (let i = base + range.lod[level]; i < base + range.lod[0];) {
        const a = tubes.indices[i],
          b = tubes.indices[i + 2],
          sides = b - a - 1;
        assert(sides >= 4 && sides <= 24);
        for (const endpoint of [0, 2]) {
          const ring = tubes.indices[i + endpoint],
            pair = strips.indices[k + endpoint];
          assert((pair + 2) * TUBE_BYTES <= strips.vertices.byteLength);
          for (const field of [0, 1, 2, 3, 4, 5, 7, 8, 9, 10, 12, 13]) {
            const expected = f[TUBE_WORDS * ring + field];
            assert.equal(g[TUBE_WORDS * pair + field], expected);
            assert.equal(g[TUBE_WORDS * (pair + 1) + field], expected);
          }
        }
        stripSegments++;
        i += sides * 6;
        k += 6;
      }
      assert.equal(k, first + strip.lod[0]);
    }
  }
}

// Every omitted tube quad has both rings collapsed for the *entire* age bin.
// A single live ring is sufficient for one of its triangles to be visible.
let attachedShoots = 0;
let quads = 0,
  meshes = 0,
  sourceBytes = 0,
  uploadBytes = 0;
for (const key of Object.keys(SP)) {
  for (let variant = 0; variant < 2; variant++) {
    const seed = 1000 + variant * 37 + key.length * 311 + key.charCodeAt(0);
    const mesh = growTree(seed, key);
    const control = growTree(seed, key, false);
    assert.equal(mesh.nodes, control.nodes);
    assert.deepEqual(mesh.tbs, control.tbs, 'Branch smoothing changed a shoot birth time');
    const tubes = tubeRanges(mesh);
    checkStrips(mesh, tubes);
    const { vertices, indices, ranges } = tubes;
    const f = new Float32Array(mesh.vb);
    const index = mesh.ix;
    const tubeWords = new Uint32Array(mesh.vb);
    const shootWords = new Uint32Array(mesh.cb);
    const pivots = new Set();
    for (let i = 0; i < mesh.lod[0]; i += 6) {
      const start = tubeWords[index[i] * TUBE_WORDS + 13];
      const end = tubeWords[index[i + 2] * TUBE_WORDS + 13];
      assert.equal(start, end, 'A limb changed its pivot between rings');
      assert(!start || (start >>> 24 >= 64 && start >>> 24 <= 95));
      pivots.add(start);
    }
    for (let i = 0; i < mesh.n; i++) {
      const word = shootWords[i * SHOOT_WORDS + 6];
      assert(pivots.has(word), 'Shoot pivot absent from its tree');
      if (word) attachedShoots++;
    }
    meshes++;
    sourceBytes += mesh.vb.byteLength + mesh.ix.byteLength;
    uploadBytes += vertices.byteLength + indices.byteLength;
    for (const [age, range] of ranges.entries()) {
      const lo = age / ranges.length,
        hi = (age + 1) / ranges.length;
      for (let level = 0; level < mesh.lod.length; level++) {
        let k = range.offset / indices.BYTES_PER_ELEMENT;
        const stop = k + range.lod[level];
        assert(stop <= indices.length && range.lod[level] % 6 === 0);
        for (let q = 0; q < mesh.lod[level]; q += 6) {
          quads++;
          if (k < stop && index[q] === indices[k] && index[q + 2] === indices[k + 2]) {
            for (let corner = 0; corner < 6; corner++) {
              const v = indices[k++];
              assert.equal(v, index[q + corner]);
              assert((v + 1) * TUBE_BYTES <= vertices.byteLength);
              if (indices.BYTES_PER_ELEMENT === 2) assert(v !== 65535);
            }
          } else {
            for (let corner = 0; corner < 6; corner++) {
              const v = index[q + corner] * TUBE_WORDS;
              assert(f[v + 7] > hi || f[v + 8] + 0.05 < lo, 'Skipped a potentially live branch');
            }
          }
        }
        assert.equal(k, stop, 'Unexpected trailing tube indices');
      }
    }
  }
}
assert(meshes && quads && stripSegments);

// Stress the shadow-caster rejection against independent points in the eye and
// reflected frusta. This supplements the analytic bounds with seeded examples.
setSeed(339);
const water = -0.15;
let rejected = 0,
  samples = 0;
for (let v = 0; v < 1024; v++) {
  const light = nrm([rr(-1, 1), rr(0, 1), rr(-1, 1)]);
  const p = [rr(-42, 42), rr(0.2, 18), rr(-42, 42)];
  const forward = nrm([rr(-1, 1), rr(-1, 1), rr(-1, 1)]),
    side = nrm(cross(forward, [0, 1, 0]));
  const width = v % 2 ? 7680 : 1920,
    height = v % 2 ? 2160 : 1080;
  const vp = mm(persp((0.43 * width) / height, 0.43, 0.12, 700), view(p, side, cross(side, forward), forward));
  const visible = treeShadowTest(vp, light, rnd(), water, width, height, v % 3 === 0 ? 4096 : 8192);
  for (let i = 0; i < 2048; i++) {
    const bounds = { top: rr(1, 14), base: -0.12, radius: rr(1, 7) };
    const t = { x: rr(-55, 55), y: rr(-1, 4), z: rr(-55, 55), sc: rr(0.45, 1.5), mesh: { bounds } };
    if (visible(t)) continue;
    rejected++;
    const a = rr(0, 2 * Math.PI),
      r = bounds.radius * t.sc + 1.45,
      d = rr(0, 100);
    const x = t.x + r * Math.cos(a) - d * light[0],
      z = t.z + r * Math.sin(a) - d * light[2];
    const y = t.y + rr(-1, bounds.top * t.sc + 1.45) - d * light[1];
    if (y < -8) continue;
    for (const h of [y, 2 * water - y]) {
      const clip = (k) => vp[k] * x + vp[k + 4] * h + vp[k + 8] * z + vp[k + 12];
      assert(Math.max(Math.abs(clip(0)), Math.abs(clip(1))) > clip(3), 'Rejected caster reaches a visible receiver');
      samples++;
    }
  }
}
assert(samples && rejected && attachedShoots > 1000);
console.log({
  templates: templates.size,
  ranks,
  meshes,
  quads,
  sourceBytes,
  uploadBytes,
  stripSegments,
  stripBytes,
  attachedShoots,
  rejected,
  samples,
});
