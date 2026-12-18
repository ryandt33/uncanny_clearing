import { windReach } from '../sim/treeWind';
import { SHOOT_WORDS, SHOOT_BYTES } from '../world/branchWind';
// Frustum culling below the tree level for the main view. A pine shoot can cost 896 triangles.
// Cull in tree-local metres and preserve the ordering of the surviving 28-byte records. An
// expanded frustum lets a tree reuse its filtered list through camera jitter and small moves.
export function createShootCull(gl) {
  const cache = new WeakMap(), p = new Float64Array(16), margin = 0.12;
  let packed = new Int32Array(0);
  return (t, q, vp, eye, wind, pose, a, b, tw) => {
    const m = tw || t.mesh, bounds = t.mesh.bounds, sc = t.sc, nd = q.ty === 4;
    // Earth only, unit thinning, ordinary size. Bound the shoot extension, sway and flutter.
    // See leaf.vs for the maximum twig displacement, spray length and needle length.
    const twig = tw ? 2.1 * q.twig : nd ? 0.72 * q.twig + 1.31 * q.L + 2.15 * q.W : q.twig + 1.7 * q.L;
    const h = bounds.top * sc + twig, r = bounds.radius * sc + twig;
    const motion = windReach(h,r,wind,pose);
    const width = nd || tw ? 0.02 + (tw ? 0.00035 : 0.0030) * (Math.hypot(t.x - eye[0], t.y - eye[1], t.z - eye[2]) + h + r + motion) : 0;
    const radius = (twig + motion + width + 0.01) / sc,
      ym = (bounds.top + bounds.base) * 0.5, yr = (bounds.top - bounds.base) * 0.5;
    const co = Math.cos(t.rot), si = Math.sin(t.rot);
    const old = cache.get(t);
    let inside = true, valid = old && old.m === m && old.a === a && old.b === b;
    for (let k = 0; k < 4; k++) {
      const i = k >> 1, s = k & 1 ? -1 : 1;
      const x = vp[3] + s * vp[i], y = vp[7] + s * vp[4 + i], z = vp[11] + s * vp[8 + i];
      const f = 1 / Math.sqrt(x * x + y * y + z * z), j = 4 * k;
      p[j] = (x * co - z * si) * f;
      p[j + 1] = y * f;
      p[j + 2] = (x * si + z * co) * f;
      p[j + 3] = (x * t.x + y * t.y + z * t.z + vp[15] + s * vp[12 + i]) * f / sc + radius;
      const d = p[j + 1] * ym + p[j + 3],
        ext = Math.sqrt(x * x + z * z) * f * bounds.radius + Math.abs(y) * f * yr;
      if (d < -ext) return { n: 0 };
      if (d < ext) inside = false;
      // The cached test included a margin. Reuse if this plane cannot move that far inward
      // at any shoot in the cylinder. The cache also works for the second (colour) pass.
      if (valid) {
        const a = old.planes, dy = p[j + 1] - a[j + 1];
        const drift = p[j + 3] - a[j + 3] + dy * ym + Math.abs(dy) * yr +
          (Math.abs(p[j] - a[j]) + Math.abs(p[j + 2] - a[j + 2])) * bounds.radius;
        if (drift > margin) valid = false;
      }
    }
    if (inside) return null;
    if (valid) return old.result;
    const entry = old || { planes: new Float64Array(16), cap: 0 };
    if (!old) cache.set(t, entry);
    entry.m = m;
    entry.a = a;
    entry.b = b;
    entry.planes.set(p);
    const f = new Float32Array(m.cb), data = new Int32Array(m.cb);
    if ((b - a) * SHOOT_WORDS > packed.length) packed = new Int32Array((b - a + 512) * SHOOT_WORDS);
    let n = 0;
    for (let i = SHOOT_WORDS * a; i < SHOOT_WORDS * b; i += SHOOT_WORDS) {
      const x = f[i], y = f[i + 1], z = f[i + 2];
      if (p[0] * x + p[1] * y + p[2] * z + p[3] < -margin ||
          p[4] * x + p[5] * y + p[6] * z + p[7] < -margin ||
          p[8] * x + p[9] * y + p[10] * z + p[11] < -margin ||
          p[12] * x + p[13] * y + p[14] * z + p[15] < -margin) continue;
      // Copy words, preserving even those packed direction bytes that look like a float NaN.
      for (let j = 0; j < SHOOT_WORDS; j++) packed[n * SHOOT_WORDS + j] = data[i + j];
      n++;
    }
    if (!n) return (entry.result = { n: 0 });
    if (n >= (b - a) * 0.92) return (entry.result = null);
    entry.buffer ||= gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, entry.buffer);
    if (entry.cap < n + 3) {
      entry.cap = n + 256;
      gl.bufferData(gl.ARRAY_BUFFER, entry.cap * SHOOT_BYTES, gl.DYNAMIC_DRAW);
    }
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, packed.subarray(0, n * SHOOT_WORDS));
    return (entry.result = { b: entry.buffer, lv: m.lv, n });
  };
}
