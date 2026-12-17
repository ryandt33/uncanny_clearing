// node tools/bench/pair.mjs outDir '{view}' '{"cfg":{dbg},...}' [W H] → for each config, WebGL and WebGPU images of the view
// (outDir/gl/<cfg>.png, outDir/gpu/<cfg>.png); compare with cmp.py outDir/gl outDir/gpu
import { launch, open } from './gpu.mjs'; import fs from 'fs';
const [out, vw, cf, W = 1920, H = 1080] = process.argv.slice(2), cfgs = JSON.parse(cf);
const b = await launch();
for (const [k, vars] of [['gl', {}], ['gpu', { __gpu: 1 }]]) {
  fs.mkdirSync(`${out}/${k}`, { recursive: true });
  const { page, errs } = await open(b, 'http://localhost:5173/', vars);
  for (const [c, d] of Object.entries(cfgs)) {
    const u = await page.evaluate(async ([v, W, H, d]) => { window.__dbg = d; window.__n = d.__n || 24; window.__sim.set(v); return await window.__sim.shot(W, H, 1, 1); }, [JSON.parse(vw), +W, +H, d]);
    fs.writeFileSync(`${out}/${k}/${c}.png`, Buffer.from(u.split(',')[1], 'base64'));
  }
  if (errs.length) console.log(k, errs.slice(0, 3));
  await page.close();
}
await b.close();
