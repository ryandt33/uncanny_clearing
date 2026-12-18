// Compare the same water at successive points in time. Frame reads are outside the performance suite.
// node tools/bench/stream.mjs URL outputDir [quick|motion|banks] [gpu|gl]
import { Buffer } from 'node:buffer';
import process from 'node:process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch, open } from './gpu.mjs';

const [url, out, mode = 'quick', backend = 'gpu'] = process.argv.slice(2);
if (!url || !out || !['quick', 'motion', 'banks'].includes(mode) || !['gpu', 'gl'].includes(backend))
  throw new Error('Expected URL outputDir [quick|motion|banks] [gpu|gl]');
mkdirSync(out, { recursive: true });
const S = { T: 0.45, tod: 13.3, wx: 'fair' };
const shots = [
  { name: 'out-rock', S, cam: { x: 8.83, z: -3.5, h: 0.09, yaw: -2.61, pitch: 0.33, d: 1.65 } },
  { name: 'in-rock', S, cam: { x: 2.69, z: 10.0, h: 0.08, yaw: 2.61, pitch: 0.45, d: 1.8 } },
  { name: 'out-mouth', S, cam: { x: 10.18, z: -0.1, h: 0.04, yaw: -0.43, pitch: 0.52, d: 2.2 } },
  { name: 'in-mouth', S, cam: { x: 0.34, z: 12.43, h: 0.06, yaw: -1.21, pitch: 0.31, d: 1.7 } },
  { name: 'out-flat', S, cam: { x: 8.8, z: -3.5, h: 0.02, yaw: 2.0, pitch: 1.38, d: 2.2 } },
  { name: 'in-flat', S, cam: { x: 2.67, z: 10, h: 0.02, yaw: 2.0, pitch: 1.38, d: 2.2 } },
  { name: 'ice-riffle', S: { ...S, T: 30.89 }, cam: { x: 2.69, z: 10, h: 0.08, yaw: 2.61, pitch: 0.45, d: 1.8 } },
  { name: 'thaw-riffle', S: { ...S, T: 30.955 }, cam: { x: 8.83, z: -3.5, h: 0.09, yaw: -2.61, pitch: 0.33, d: 1.65 } },
  { name: 'storm-riffle', S: { ...S, wx: 'rain' }, cam: { x: 2.69, z: 10, h: 0.08, yaw: 2.61, pitch: 0.45, d: 1.8 } },
  ...JSON.parse(readFileSync(new URL('./brook.json', import.meta.url), 'utf8')),
];
const nearReeds = { x: 9.3, z: -1.49, h: 0.06, yaw: 1.33, pitch: 0.32, d: 1.48 };
const banks = [
  { name: 'out-reeds', S, cam: nearReeds },
  { name: 'out-reeds-rain', S: { ...S, wx: 'rain' }, cam: nearReeds },
  { name: 'out-reeds-winter', S: { ...S, T: 30.88 }, cam: nearReeds },
  { name: 'in-reeds', S, cam: { x: -0.61, z: 13.57, h: 0.02, yaw: -2.7, pitch: 0.42, d: 1.46 } },
  { name: 'pond-reeds', S, cam: { x: 5.42, z: 1.6, h: 0.18, yaw: 0.16, pitch: 0.22, d: 1.46 } },
  { name: 'pond-bed', S, cam: { x: 9.34, z: 2.81, h: 0.08, yaw: -1.08, pitch: 0.92, d: 1.52 } },
  {
    name: 'pond-bed-late',
    S: { ...S, tod: 17.5 },
    cam: { x: 9.34, z: 2.81, h: 0.08, yaw: -1.08, pitch: 0.92, d: 1.52 },
  },
  { name: 'grass-bed', S, cam: { x: 1.2, z: 11.78, h: 0.01, yaw: 2.2, pitch: 0.68, d: 0.94 } },
  { name: 'ground', S: { ...S, T: 30.65 }, cam: { x: -6.6, z: 0.9, h: 0.05, yaw: 1.0, pitch: 0.7, d: 0.84 } },
  { name: 'ground-autumn', S: { ...S, T: 30.74 }, cam: { x: 1.45, z: -1.05, h: 0.01, yaw: -1.4, pitch: 0.74, d: 0.6 } },
];
const browser = await launch();
try {
  const { page, errs } = await open(browser, url, { __gpu: +(backend === 'gpu'), __bench: 1, __n: 9 });
  const rows = [];
  for (const view of mode === 'quick' ? shots : mode === 'banks' ? banks : shots.slice(0, 2)) {
    const n = mode === 'motion' ? 60 : 1;
    for (let i = 0; i < n; i++) {
      const png = await page.evaluate(
        async ({ v, t, motion, backend }) => {
          const s = window.__sim;
          if (s.gpu !== (backend === 'gpu')) throw new Error('Unexpected rendering backend');
          if (!t || !motion) {
            s.set({ ...v, S: { ...v.S, D: 2.72, t, yr: 600, play: false } });
            return s.shot(1280, 720, 1, 1);
          }
          // Preserve temporal history, including its response to moving reflections.
          const { R, gl } = window.__meadow;
          s.S.t = t;
          R.render();
          return s.gpu ? gl.canvasPNG(false) : document.getElementById('gl').toDataURL('image/png');
        },
        { v: view, t: i / 30, motion: mode === 'motion', backend },
      );
      const file = view.name + (n > 1 ? '-' + String(i).padStart(3, '0') : '') + '.png';
      writeFileSync(join(out, file), Buffer.from(png.split(',')[1], 'base64'));
      rows.push({ ...view, t: i / 30, backend, file });
      if (errs.length) throw new Error(errs.slice(0, 4).join('\n'));
    }
    console.log(view.name, n);
  }
  writeFileSync(join(out, 'stream.json'), JSON.stringify(rows, null, 2) + '\n');
} finally {
  await browser.close();
}
