// Visible snow depth, water content and neighbourhood slopes on the central 80 m of the terrain.
// Run outside timing tests. The field readbacks and still captures stall rendering.
import process from 'node:process';
import { Buffer } from 'node:buffer';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, open } from './gpu.mjs';
const [url, out] = process.argv.slice(2);
if (!url || !out) throw Error('Expected URL and output directory');
mkdirSync(out, { recursive: true });
const views = (file) => JSON.parse(readFileSync(new URL(file + '.json', import.meta.url), 'utf8'));
const winter = views('settled');
const first = views('weather')[0];
const browser = await launch();
try {
  const { page, errs } = await open(browser, url, { __gpu: 1, __bench: 1, __n: 9 });
  const rows = [];
  for (const v of [
    first,
    ...winter.filter((v) =>
      ['winter', 'ice', 'bank-snow', 'fresh', 'partial', 'first-cap', 'pine-crown'].includes(v.name),
    ),
  ]) {
    const { png, ...r } = await page.evaluate(async (v) => {
      const s = window.__sim;
      if (!s.gpu) throw Error('Expected WebGPU for field readback');
      s.set({ ...v, S: { ...v.S, D: 2.72, yr: 600, play: false, t: v.S.t || 0 } });
      const png = await s.shot(1440, 810, 1, 1);
      const { gl, R } = window.__meadow;
      const { tField, tH } = R.dbgTex;
      const n = 512,
        cell = 160 / 1024;
      const sample = (target, ch = 'r') => gl._peek(target, 256, 256, n, n, 1, 0, 0, ch);
      const d = await sample(tField),
        rho = await sample(tField, 'g'),
        bed = await sample(tH);
      const h = new Float32Array(n * n);
      let water = 0,
        snow = 0,
        peak = 0,
        max = 0;
      for (let i = 0; i < n * n; i++) {
        h[i] = Math.max(bed[i], -0.15) + d[i];
        water += rho[i] * d[i];
        snow += d[i];
        if (d[i] > max) {
          peak = i;
          max = d[i];
        }
      }
      const depths = [],
        slopes = [],
        convex = [];
      let edges = 0,
        spikes = 0;
      for (let j = 1; j < n - 1; j++)
        for (let i = 1; i < n - 1; i++) {
          const k = j * n + i;
          if (d[k] <= 0.04 || bed[k] < -0.1) continue;
          const slope = Math.hypot(h[k + 1] - h[k - 1], h[k + n] - h[k - n]) / (2 * cell);
          const height = h[k] - (h[k - 1] + h[k + 1] + h[k + n] + h[k - n]) * 0.25;
          depths.push(d[k]);
          slopes.push(slope);
          convex.push(height);
          if (slope > 0.6) edges++;
          if (height > 0.04) spikes++;
        }
      const quantiles = (a) => {
        a.sort((a, b) => a - b);
        return [0.5, 0.9, 0.99, 0.999, 1].map((q) => +(a[Math.floor((a.length - 1) * q)] ?? 0).toFixed(4));
      };
      return {
        png,
        mean: +(snow / (n * n)).toFixed(4),
        water_mm: +((water * 1000) / (n * n)).toFixed(3),
        max: +max.toFixed(4),
        peak: [peak % n, Math.floor(peak / n)].map((a) => (a - n / 2 + 0.5) * cell),
        depths: quantiles(depths),
        slopes: quantiles(slopes),
        convex: quantiles(convex),
        covered: depths.length,
        edges,
        spikes,
      };
    }, v);
    if (errs.length) throw Error(errs.slice(0, 4).join('\n'));
    writeFileSync(join(out, v.name + '.png'), Buffer.from(png.split(',')[1], 'base64'));
    console.log(v.name, r.mean, r.water_mm, r.max, r.edges, r.spikes);
    rows.push({ ...v, ...r });
  }
  writeFileSync(join(out, 'drifts.json'), JSON.stringify(rows, null, 2) + '\n');
} finally {
  await browser.close();
}
