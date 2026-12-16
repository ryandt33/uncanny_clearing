// Small maths kit: seeded RNG, value noise, 3-vectors as arrays, column-major 4x4 matrices.
export const TAU = 6.2831853;
// One shared generator. World-building code reseeds it before each block so the meadow is the same every load.
let seed = 7;
export const setSeed = (v) => {
  seed = v;
};
export const rnd = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const rr = (a, b) => a + (b - a) * rnd(),
  gs = () => (rnd() + rnd() + rnd() - 1.5) * 0.93,
  clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
  lerp = (a, b, t) => a + (b - a) * t;
export const hash = (x, y) => {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
export const n2 = (x, y) => {
  const i = Math.floor(x),
    j = Math.floor(y);
  let u = x - i,
    v = y - j;
  u = u * u * (3 - 2 * u);
  v = v * v * (3 - 2 * v);
  return (
    (hash(i, j) * (1 - u) + hash(i + 1, j) * u) * (1 - v) + (hash(i, j + 1) * (1 - u) + hash(i + 1, j + 1) * u) * v
  );
};
export const ss = (a, b, x) => {
  x = clamp((x - a) / (b - a), 0, 1);
  return x * x * (3 - 2 * x);
};
export const add = (a, b, s = 1) => [a[0] + b[0] * s, a[1] + b[1] * s, a[2] + b[2] * s],
  sub = (a, b) => add(a, b, -1),
  mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]),
  nrm = (a) => mul(a, 1 / (len(a) || 1)),
  rdir = () => {
    const z = rr(-1, 1),
      a = rr(0, TAU),
      s = Math.sqrt(1 - z * z);
    return [s * Math.cos(a), z, s * Math.sin(a)];
  };
export const lum = (c) => c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
export const mm = (a, b) => {
  const o = new Float32Array(16);
  for (let c = 0; c < 4; c++)
    for (let r = 0; r < 4; r++)
      o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
  return o;
};
export const view = (p, u, v, w) =>
  new Float32Array([
    u[0],
    v[0],
    -w[0],
    0,
    u[1],
    v[1],
    -w[1],
    0,
    u[2],
    v[2],
    -w[2],
    0,
    -dot(u, p),
    -dot(v, p),
    dot(w, p),
    1,
  ]);
export const persp = (fx, fy, n, f) =>
  new Float32Array([1 / fx, 0, 0, 0, 0, 1 / fy, 0, 0, 0, 0, -(f + n) / (f - n), -1, 0, 0, (-2 * f * n) / (f - n), 0]);
