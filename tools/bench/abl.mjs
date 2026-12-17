// node tools/bench/abl.mjs url views.json W H '{"name":{dbg},...}' ['{windowVars}'] [rounds] → ms per view per config.
// Configs are switched live in one page and interleaved round by round (A B A B ...), keeping each config's
// fastest round: background GPU load (video calls etc.) only ever adds time, so the minimum is the cleanest.
// A config sets window.__dbg; its keys mc/pull/nolst/noPyr/pyrK and any __-prefixed key set window vars.
import { launch, open } from './gpu.mjs'; import fs from 'fs';
const [url, vf, W, H, cf, wv = '{}', R = '5'] = process.argv.slice(2);
const views = JSON.parse(fs.readFileSync(vf)), cfgs = JSON.parse(cf);
const b = await launch(); const { page, errs } = await open(b, url, { __bench: 1, ...JSON.parse(wv) });
const res = {};
for (const v of views) {
  res[v.name] = await page.evaluate(async ([v, W, H, cfgs, R]) => {
    const s = window.__sim; s.set(v); window.__dbg = null; await s.shot(W, H, 2, 1);
    const clear = () => { window.__dbg = null; for (const d of Object.values(cfgs)) for (const q in d) if (q.startsWith('__')) window[q] = undefined; for (const x of ['mc', 'pull', 'nolst', 'noPyr', 'pyrK']) window['__' + x] = undefined; };
    const use = (d) => { clear(); window.__dbg = d; for (const x of ['mc', 'pull', 'nolst', 'noPyr', 'pyrK']) window['__' + x] = d[x]; for (const k in d) if (k.startsWith('__')) window[k] = d[k]; };
    const o = {};
    for (let r = 0; r < R; r++) for (const [k, d] of Object.entries(cfgs)) { use(d); await s.bench(3); const t = await s.bench(8); o[k] = Math.min(o[k] ?? 1e9, t); }
    clear(); for (const k in o) o[k] = +o[k].toFixed(2); return o;
  }, [v, +W, +H, cfgs, +R]);
  console.log(v.name, JSON.stringify(res[v.name]));
}
const keys = Object.keys(cfgs), mean = {}; for (const k of keys) mean[k] = +(views.reduce((a, v) => a + res[v.name][k], 0) / views.length).toFixed(2);
console.log('MEAN', JSON.stringify(mean), errs.slice(0, 3)); await b.close();
