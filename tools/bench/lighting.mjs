// Capture matched weather / exposure diagnostics. No timing claims -- this deliberately reads frames back.
// node tools/bench/lighting.mjs URL outputDir [quick|water|dusk|full|transition] [gpu|gl] [auto|fixed]
import { Buffer } from 'node:buffer';
import process from 'node:process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, open } from './gpu.mjs';

const [url, out, mode = 'quick', backend = 'gpu', meter = 'auto'] = process.argv.slice(2);
if (
  !url ||
  !out ||
  !['quick', 'water', 'dusk', 'full', 'transition'].includes(mode) ||
  !['gpu', 'gl'].includes(backend) ||
  !['auto', 'fixed'].includes(meter)
)
  throw new Error('Expected URL outputDir [quick|water|dusk|full|transition] [gpu|gl] [auto|fixed]');
mkdirSync(out, { recursive: true });
const manifest = (name) => JSON.parse(readFileSync(new URL('./' + name + '.json', import.meta.url), 'utf8'));
const wide = { x: 2.6, z: 2, h: 2.2, yaw: 0.9, pitch: 0.1, d: 16.6 };
const bank = { x: 6.3, z: 4.9, h: 1.0, yaw: 2.2, pitch: 0.15, d: 8 };
const wood = { x: -6.6, z: 0.9, h: 1.3, yaw: 1, pitch: 0.05, d: 1.4 };
const requests = [];
if (mode !== 'dusk') {
  for (const view of [
    ...manifest('water'),
    ...manifest('brook'),
    ...['clear', 'rain', 'storm'].map((wx) => ({ name: 'bank-' + wx, S: { T: 0.45, tod: 17.5, wx }, cam: bank })),
    { name: 'grazing', S: { T: 30.4, tod: 17.5, wx: 'clear' }, cam: { ...bank, h: 0.4, d: 4, pitch: 0 } },
    { name: 'ice', S: { T: 30.88, tod: 13, wx: 'clear' }, cam: bank },
  ])
    requests.push({ ...view, w: 1440, h: 810, frames: 12 });
}
if (mode !== 'water') {
  // Full sweeps sample the day hourly, and 15:00-21:00 every five minutes, spanning seasonal sunsets.
  const full = mode === 'full' || mode === 'dusk';
  const times = full
    ? Array.from({ length: 288 }, (_, n) => n * 5).filter((m) => m % 60 === 0 || (m >= 900 && m <= 1260))
    : [0, 12, 15, 16, 16.5, 17, 17.25, 17.5, 17.75, 18, 18.5, 19, 19.5, 19.75, 20, 20.25, 20.5, 21, 21.5, 22].map(
        (h) => h * 60,
      );
  for (const T of full ? [0.3, 30.55, 30.8] : [0.3, 30.55])
    for (const [name, cam] of Object.entries(full ? { wide, bank, wood } : { wide }))
      for (const m of mode === 'transition'
        ? (() => {
            const t = T < 1 ? 1190 : 1085;
            return [0, 720, 960, 990, ...Array.from({ length: 36 }, (_, k) => t - 60 + k * 5)];
          })()
        : times)
        requests.push({
          name: [name, Math.round(T * 100), String(m).padStart(4, '0')].join('-'),
          S: { T, tod: m / 60, wx: 'fair' },
          cam,
          w: 640,
          h: 360,
          frames: 5,
        });
}
const browser = await launch();
try {
  const { page, errs } = await open(browser, url, {
    __gpu: +(backend === 'gpu'),
    __bench: 1,
    ...(meter === 'fixed' ? { __lt: 0 } : {}),
  });
  const rows = [];
  for (const request of requests) {
    const { png, ...row } = await page.evaluate(
      async ({ v, meter, backend }) => {
        const s = window.__sim;
        if (s.gpu !== (backend === 'gpu')) throw new Error('Unexpected rendering backend');
        window.__n = v.frames;
        const state = { ...v, S: { ...v.S, D: 2.72, t: 0, yr: 600, play: false } };
        // Fixed metering is anchored to local noon. Bypass shot()'s second env() update for that control.
        let png;
        if (meter === 'fixed') {
          if (!window.__meadow) throw new Error('Fixed metering requires the dev server');
          s.set({ ...state, S: { ...state.S, tod: 12 } });
          const noon = s.E.exp;
          const { R, gl } = window.__meadow;
          s.set(state);
          s.E.exp = noon;
          const cv = document.getElementById('gl');
          cv.width = v.w;
          cv.height = v.h;
          R.rs = 1;
          R.targets(v.w, v.h);
          R.skyAll();
          R.resetHistory();
          for (let n = 0; n < v.frames; n++) R.render();
          png = s.gpu ? await gl.canvasPNG(false) : cv.toDataURL('image/png');
        } else {
          s.set(state);
          png = await s.shot(v.w, v.h, 1, 1);
        }
        const E = s.E;
        const m = window.__meadow;
        return {
          ...v,
          backend,
          meter,
          sunDegrees: (Math.asin(E.sun[1]) * 180) / Math.PI,
          day: E.day,
          key: E.key,
          skyKey: E.skyKey,
          shadowStrength: E.shK,
          baseExposure: E.exp,
          light: E.LE,
          sun: E.sE,
          night: E.night,
          snow: s.W.cover,
          ...(m?.R?.lighting ?? {}),
          png,
        };
      },
      { v: request, meter, backend },
    );
    writeFileSync(join(out, row.name + '.png'), Buffer.from(png.split(',')[1], 'base64'));
    rows.push(row);
    if (errs.length) throw new Error(errs.slice(0, 4).join('\n'));
    if (rows.length % 50 === 0 || rows.length === requests.length) {
      writeFileSync(join(out, 'lighting.json'), JSON.stringify(rows, null, 2) + '\n');
      console.log(rows.length + '/' + requests.length, row.name);
    }
  }
} finally {
  await browser.close();
}
