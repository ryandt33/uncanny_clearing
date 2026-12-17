// node tools/bench/smoke.mjs url '{windowVars}' → streams page errors while loading, then renders one view and prints stats
import { launch } from './gpu.mjs';
const [url, wv = '{}'] = process.argv.slice(2);
const b = await launch(); const page = await b.newPage({ viewport: { width: 1280, height: 720 } });
page.on('pageerror', (e) => console.log('PAGEERR', e.message));
page.on('console', (m) => console.log('CONSOLE', m.type(), m.text().slice(0, 400)));
await page.addInitScript((e) => { window.__test = 1; window.__hi = 1; window.__n = 4; window.__ql = 1.15; Object.assign(window, JSON.parse(e)); }, wv);
await page.goto(url);
try { await page.waitForFunction(() => window.__sim, null, { timeout: 90000 }); } catch { console.log('LOAD TIMEOUT', await page.evaluate(() => document.getElementById('loadt')?.textContent)); await b.close(); process.exit(1); }
const r = await page.evaluate(async () => { const s = window.__sim; s.set({ S: { T: 30.62, tod: 11, wx: 'fair' }, cam: { x: 0, z: 0, h: 2, yaw: 0.4, pitch: 0.6, d: 30 } }); const t0 = performance.now(); await s.shot(1920, 1080, 2, 1); const t1 = performance.now(); const ms = await s.bench(10);
  const g = window.__meadow?.gl; return { shot: t1 - t0, ms, stats: g && g.stats && g.stats() }; });
console.log(JSON.stringify(r)); await b.close();
