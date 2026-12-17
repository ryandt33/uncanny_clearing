// node tools/bench/bench.mjs url outDir '{windowVars}' [views.json] [img 0|1] → per-view ms at the G9's 7680x2160, and PNGs
// windowVars e.g. {"__gpu":1} for the WebGPU back end; __W/__H/__rs override size and render scale.
import { launch, open } from './gpu.mjs'; import fs from 'fs'; import { dirname, join } from 'path'; import { fileURLToPath } from 'url';
const here = dirname(fileURLToPath(import.meta.url));
const [url, out, wv = '{}', vf = join(here, 'v6.json'), img = '1'] = process.argv.slice(2); fs.mkdirSync(out, { recursive: true });
const views = JSON.parse(fs.readFileSync(vf)); const b = await launch();
const { page, errs } = await open(b, url, JSON.parse(wv), { __tk: 0.12 });
const res = {};
for (const v of views) {
  const r = await page.evaluate(async ([v, img]) => { const s = window.__sim; s.set(v); const u = await s.shot(window.__W || 7680, window.__H || 2160, img ? 1 : 2, window.__rs || 1); const ms = []; for (let i = 0; i < 3; i++) ms.push(await s.bench(12)); ms.sort((a, b) => a - b); return { u, ms: ms[1] }; }, [v, +img]);
  if (r.u) fs.writeFileSync(`${out}/${v.name}.png`, Buffer.from(r.u.split(',')[1], 'base64'));
  res[v.name] = +r.ms.toFixed(2);
}
const vals = Object.values(res); res.mean = +(vals.reduce((a, b) => a + b, 0) / vals.length).toFixed(2);
console.log(JSON.stringify(res), errs.slice(0, 5)); await b.close();
