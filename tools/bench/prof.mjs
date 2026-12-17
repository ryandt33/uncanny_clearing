// node tools/bench/prof.mjs url '{windowVars}' [views.json] [W H] → smoothed GPU ms per renderer section (window.__gpuprof)
import { launch, open } from './gpu.mjs'; import fs from 'fs'; import { dirname, join } from 'path'; import { fileURLToPath } from 'url';
const here = dirname(fileURLToPath(import.meta.url));
const [url, wv = '{}', vf = join(here, 'v6.json'), W = 7680, H = 2160] = process.argv.slice(2);
const views = JSON.parse(fs.readFileSync(vf)); const b = await launch(); const { page, errs } = await open(b, url, { __bench: 1, ...JSON.parse(wv) });
for (const v of views) {
  const r = await page.evaluate(async ([v, W, H]) => { const s = window.__sim, R = window.__meadow.R; s.set(v); await s.shot(W, H, 2, 1); window.__gpuprof = 1;
    for (let i = 0; i < 30; i++) { R.render(); await new Promise((r) => setTimeout(r, 0)); } await s.bench(1); await new Promise((r) => setTimeout(r, 300)); window.__gpuprof = 0;
    const g = R.gpu, o = {}; let t = 0; for (const k in g) { o[k] = +g[k].toFixed(2); t += g[k]; } o.TOTAL = +t.toFixed(2); return o; }, [v, +W, +H]);
  console.log(v.name.padEnd(7), JSON.stringify(r));
}
console.log(errs.slice(0, 3)); await b.close();
