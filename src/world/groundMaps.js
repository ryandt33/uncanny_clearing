// Per-texel ground maps over the 160 m square: M = grass/flower/bare masks, G2 = lush/dry/variation,
// HG = height + snow depth packed for an RG16F texture.
import { clamp, n2, ss } from '../core/math';
import { HS, ht, snowH, mnd, wetD, trailD, forestD, pondD } from './terrain';

export function buildGroundMaps() {
  const MS = 1024,
    M = new Uint8Array(MS * MS * 4),
    G2 = new Uint8Array(MS * MS * 4);
  for (let j = 0; j < MS; j++)
    for (let i = 0; i < MS; i++) {
      const x = ((i + 0.5) / MS) * 160 - 80,
        z = ((j + 0.5) / MS) * 160 - 80;
      const wd = wetD(x, z),
        td = trailD(x, z),
        tr = 1 - ss(0.1, 0.62, td),
        hm = mnd[j * HS + i],
        lush = clamp(
          n2(x * 0.1 + 60, z * 0.1) * 0.7 + (0.55 - ht[j * HS + i]) * 0.45 + 0.35 * (1 - ss(0.4, 4, wd)) - hm * 0.5,
          0,
          1,
        ),
        dry = clamp(n2(x * 0.12 + 20, z * 0.12 + 8) * 0.75 + hm * 1.1 - 0.12, 0, 1),
        fd = forestD(x, z),
        fs = ss(-2.5, 5, fd + 1.6 * (n2(x * 0.5, z * 0.5) - 0.5)),
        bare = clamp(
          ss(0.8, 0.92, n2(x * 0.5 + 7, z * 0.5) * 0.7 + n2(x * 1.5, z * 1.5) * 0.3) * 0.6 +
            fs * 0.25 * n2(x * 0.7, z * 0.7),
          0,
          1,
        );
      const sh = ss(0.02, 0.3, wd + 0.35 * (n2(x * 2.5, z * 2.5) - 0.5)) * (1 - 0.88 * bare) * (1 - 0.86 * fs),
        t = n2(x * 0.16 + 3, z * 0.16) * 0.65 + n2(x * 0.6, z * 0.6 + 8) * 0.35,
        f = n2(x * 0.2 + 30, z * 0.2 + 11) * 0.7 + n2(x * 0.9, z * 0.9) * 0.3;
      const mg = ss(0.6, 3.6, pondD(x, z) + 0.8 * (n2(x * 0.7, z * 0.7) - 0.5));
      M.set(
        [
          255 * sh * (0.62 + 0.38 * n2(x * 1.3, z * 1.3)) * (0.55 + 0.45 * mg),
          255 * sh * mg * (0.04 + 0.96 * ss(0.36, 0.7, t * 0.8 + 0.25 * lush + 0.12 * (1 - ss(0.5, 2.5, wd)))),
          255 * sh * (1 - 0.7 * tr) * ss(0.25, 0.62, f),
          255 * bare,
        ],
        (j * MS + i) * 4,
      );
      G2.set(
        [
          255 * lush,
          255 * dry,
          255 * ss(0.45, 0.75, n2(x * 0.22 + 3, z * 0.22 + 70) * 0.65 + n2(x * 0.9, z * 0.9 + 5) * 0.35),
          255 * clamp(n2(x * 0.5 + 11, z * 0.5) * 0.6 + n2(x * 2.1, z * 2.1 + 50) * 0.4, 0, 1),
        ],
        (j * MS + i) * 4,
      );
    }
  const HG = new Float32Array(HS * HS * 2);
  for (let i = 0; i < HS * HS; i++) {
    HG[i * 2] = ht[i];
    HG[i * 2 + 1] = snowH[i];
  }
  return { MS, M, G2, HG };
}
