// node tools/bench/shot1.mjs url out.png '{windowVars}' '{view}' [W H] → one image
import { launch, open } from './gpu.mjs'; import fs from 'fs';
const [url, out, wv = '{}', vw, W = 1920, H = 1080] = process.argv.slice(2);
const b = await launch(); const { page, errs } = await open(b, url, JSON.parse(wv));
const u = await page.evaluate(async ([v, W, H]) => { window.__sim.set(v); return await window.__sim.shot(W, H, 1, 1); }, [JSON.parse(vw), +W, +H]);
fs.writeFileSync(out, Buffer.from(u.split(',')[1], 'base64')); console.log(out, errs.slice(0, 3)); await b.close();
