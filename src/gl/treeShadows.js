// Unanimated local cylinder containing all branch centre lines and shoot origins at every age.
export function treeBounds({ vb, ix, lod, cb }) {
  const v = new Float32Array(vb), c = new Float32Array(cb);
  let top = 0, base = 0, r2 = 0, n = 0;
  function include(a, i) {
    r2 = Math.max(r2, a[i] ** 2 + a[i + 2] ** 2);
    base = Math.min(base, a[i + 1]);
    top = Math.max(top, a[i + 1]);
  }
  for (let i = 0; i < lod[0]; i++) n = Math.max(n, ix[i] + 1);
  for (let i = 0; i < n * 13; i += 13) {
    include(v, i);
    include(v, i + 3);
  }
  for (let i = 0; i < c.length; i += 6) include(c, i);
  return { top, base, radius: Math.sqrt(r2) };
}

// Each shadow receiver is inside either the viewer's frustum (including the air shafts) or
// the reflected frustum. A caster can be outside both. Sweep its cylinder down the light ray
// and reject only if no point on that sweep can intersect either frustum.
export function treeShadowTest(vp, light, wind, water, width, height, size) {
  // Include receiver bias and the widest possible PCF filter on either shadow projection.
  const pad = 0.15 + 1024 / size;
  function planes(mirror) {
    const out = [];
    for (let k = 0; k < 4; k++) {
      const i = k >> 1, sign = k & 1 ? -1 : 1;
      const w = 1 + 4 / (i ? height : width); // two pixels for jitter and MSAA edges
      const x = w * vp[3] + sign * vp[i],
        y = w * vp[7] + sign * vp[4 + i],
        z = w * vp[11] + sign * vp[8 + i],
        d = w * vp[15] + sign * vp[12 + i];
      const b = mirror ? -y : y;
      out.push({ x, y: b, z, d: d + (mirror ? 2 * water * y : 0),
        radial: Math.hypot(x, z), up: Math.abs(y), slope: x * light[0] + b * light[1] + z * light[2] });
    }
    return out;
  }
  const eye = planes(false), reflected = planes(true);
  function reaches(planes, x, y, z, radius, halfHeight) {
    // The pond bottom is at -1.3 m. Stop well below all receivers, including the sky rays.
    let min = 0, max = light[1] > 0 ? (y + halfHeight + 8) / light[1] : Infinity;
    for (const p of planes) {
      const v = p.x * x + p.y * y + p.z * z + p.d + p.radial * radius + p.up * halfHeight;
      // v - slope * t >= 0
      if (p.slope > 0) max = Math.min(max, v / p.slope);
      else if (p.slope < 0) min = Math.max(min, v / p.slope);
      else if (v < 0) return false;
      if (min > max) return false;
    }
    return true;
  }
  return (t) => {
    const { top, base, radius } = t.mesh.bounds, sc = t.sc;
    // Earth meshes. The widest flared trunk ring (including the buried origin) is below
    // 2.1 scaled metres. The shadow pass's three leaf cards and twig sprays extend < 1.6 m.
    const extra = Math.max(2.1 * sc, 1.6);
    const h = top * sc + extra, r = radius * sc + extra;
    // Absolute displacement envelope of scene.glsl sway(): trunk, downward sag, limbs,
    // twigs and leaf flutter. No occlusion history or previous camera is involved.
    const gust = wind * 1.25, bend = gust * h * h * 0.0025,
      sway = bend + bend * bend / Math.max(2 * h, 1) +
        gust * (0.014 * r ** 1.5 + 0.008 * r) + wind * 0.07;
    const e = extra + sway + pad;
    const y = t.y + 0.5 * (top + base) * sc, half = 0.5 * (top - base) * sc + e,
      rad = radius * sc + e;
    return reaches(eye, t.x, y, t.z, rad, half) || reaches(reflected, t.x, y, t.z, rad, half);
  };
}
