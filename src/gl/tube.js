import { TUBE_WORDS, TUBE_BYTES } from '../world/branchWind';

// A pair of adjacent branch rings becomes a strip of quads. If both rings have zero radius,
// each triangle has two identical corners even after the wind transform (tree.vs). Exclude
// these quads before the vertex stage, conservatively for an entire eighth of the life span.
// Keep the original order, including all four LOD prefixes, and draw the same mesh throughout.
export function tubeRanges({ vb, ix, lod }) {
  const f = new Float32Array(vb),
    n = lod[0];
  let vertices = 0;
  for (let i = 0; i < n; i++) vertices = Math.max(vertices, ix[i] + 1);
  // The all-ones index is reserved by WebGL2 for primitive restart.
  const Index = vertices <= 65535 ? Uint16Array : Uint32Array;
  const indices = new Index(n * 8),
    ranges = [];
  indices.set(ix.subarray(0, n));
  let end = n;
  for (let b = 0; b < 7; b++) {
    const lo = b / 8 - 1e-5,
      hi = (b + 1) / 8 + 1e-5,
      range = { offset: end * Index.BYTES_PER_ELEMENT, lod: [] };
    let count = 0;
    for (let q = lod.length - 1; q >= 0; q--) {
      for (let i = lod[q + 1] || 0; i < lod[q]; i += 6) {
        const a = ix[i] * TUBE_WORDS, z = ix[i + 2] * TUBE_WORDS;
        // The first ring radius grows after aT.x and fades out by aT.y + .05.
        if ((f[a + 7] > hi || f[a + 8] + 0.05 < lo) && (f[z + 7] > hi || f[z + 8] + 0.05 < lo)) continue;
        for (let j = 0; j < 6; j++) indices[end++] = ix[i + j];
        count += 6;
      }
      range.lod[q] = count;
    }
    ranges.push(range);
  }
  // The oldest trees need nearly the entire mesh.
  ranges.push({ offset: 0, lod });
  return { vertices: new Uint8Array(vb, 0, vertices * TUBE_BYTES), indices: indices.subarray(0, end), ranges };
}

// A distant branch only a couple of pixels across can use two silhouette
// vertices per growth ring. Retain every node, attachment, age and bark row.
// Prefixes correspond to the same 36 and 16 mm thresholds as growTree.
export function branchStrips({ vb, ix, lod }) {
  const first = lod[2], end = lod[0];
  if (first === end) return null;
  const src = new Uint8Array(vb), data = new Float32Array(vb);
  // At least four quads per segment and at most two rings per segment.
  const capacity = (end - first) / 24;
  const buf = new ArrayBuffer(capacity * 4 * TUBE_BYTES), raw = new Uint8Array(buf);
  const f = new Float32Array(buf), b = new Int8Array(buf);
  const indices = new Uint32Array(capacity * 6);
  let vertices = 0, n = 0, split = 0;
  const ring = (v, left, right, sides) => {
    const x = data[right * TUBE_WORDS] - data[left * TUBE_WORDS];
    const y = data[right * TUBE_WORDS + 1] - data[left * TUBE_WORDS + 1];
    const z = data[right * TUBE_WORDS + 2] - data[left * TUBE_WORDS + 2];
    const s = 127 / Math.max(1e-8, Math.hypot(x, y, z));
    // Projected mean width of the original regular polygon relative to a circle.
    const radius = Math.sin(Math.PI / sides) * sides / Math.PI;
    for (let j = 0; j < 2; j++, vertices++) {
      const k = vertices * TUBE_BYTES, p = v * TUBE_BYTES;
      raw.set(src.subarray(p, p + TUBE_BYTES), k);
      const off = k + 24;
      b[off] = Math.round(x * s);
      b[off + 1] = Math.round(y * s);
      b[off + 2] = Math.round(z * s);
      b[off + 3] = (j ? 1 : -1) * (src[p + 27] > 127 ? 64 : 127);
      f[vertices * TUBE_WORDS + 11] = radius;
    }
  };
  let prev = -1;
  for (let i = first; i < end;) {
    if (i === lod[1]) split = n;
    const a = ix[i], z = ix[i + 2], sides = z - a - 1;
    if (a !== prev) ring(a, a, z, sides);
    i += 6 * sides;
    const next = i < end && ix[i] === z ? ix[i + 2] : z;
    ring(z, a, next, sides);
    const v = vertices - 4;
    indices[n++] = v;
    indices[n++] = v + 1;
    indices[n++] = v + 2;
    indices[n++] = v + 1;
    indices[n++] = v + 3;
    indices[n++] = v + 2;
    prev = z;
  }
  if (lod[1] === end) split = n;
  return tubeRanges({ vb: buf, ix: indices, lod: [n, split] });
}
