// Test the ordinary animation loop with no __test, __gpu, or forced quality.
// Run against the development server for access to the hardware diagnostics.
import process from 'node:process';
import { Buffer } from 'node:buffer';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch } from './gpu.mjs';

const [url = 'http://127.0.0.1:5173/', out = '.bench/startup', mode = 'headless'] = process.argv.slice(2);
const visible = mode === 'visible';
const browser = await launch([], visible);
const results = [];
mkdirSync(out, { recursive: true });
try {
  for (const [name, query, expect] of [
    ['auto', '', 'gpu'],
    ['explicit', '?gpu', 'gpu'],
    ['legacy', '?gl', 'gl'],
    ['unavailable', '', 'gl'],
    ['rejected', '', 'gl'],
  ]) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await page.addInitScript((name) => {
      if (name === 'unavailable') Object.defineProperty(navigator, 'gpu', { value: undefined });
      if (name === 'rejected' && window.GPUDevice)
        GPUDevice.prototype.createShaderModule = () => {
          throw Error('Test shader rejection');
        };
    }, name);
    const start = performance.now();
    await page.goto(new URL(query || '.', url).href);
    await page.waitForFunction(
      () =>
        document.querySelector('#load')?.classList.contains('off') ||
        /wrong|reset/.test(document.querySelector('#loadt')?.textContent),
      null,
      { timeout: 90000 },
    );
    const boot = performance.now() - start;
    async function check() {
      return page.evaluate(async () => {
        if (!window.__meadow)
          throw Error(document.querySelector('#loadt')?.textContent || 'Missing development diagnostics');
        const { gl, R } = window.__meadow;
        const frame = () => new Promise((r) => requestAnimationFrame(() => r(performance.now())));
        const intervals = [];
        let last = await frame();
        for (let i = 0; i < 40; i++) {
          const t = await frame();
          intervals.push(t - last);
          last = t;
        }
        if (gl.isGPU) await gl.done();
        const { w, h } = R.dbgTex.tg.col;
        const canvas = document.querySelector('#gl');
        return {
          backend: gl.isGPU ? 'gpu' : 'gl',
          width: canvas.width,
          height: canvas.height,
          w,
          h,
          intervals,
          ratio: devicePixelRatio,
          rs: R.rs,
          ql: R.ql,
          errors: [...(gl.stats?.().errs || []), gl.getError(), gl.isContextLost() && 'Lost device'].filter(Boolean),
        };
      });
    }
    const first = await check();
    // Odd dimensions exercise mip rounding, viewport, and partial tiles.
    await page.setViewportSize({ width: 1537, height: 865 });
    const resized = await check();
    // Chromium's Linux headless Vulkan compositor can omit the WebGPU layer
    // in screenshots. Read the actual frame before presentation. Use browser
    // screenshots as well in a visible window to verify presentation.
    const direct = first.backend === 'gpu' && !visible && process.platform === 'linux';
    const png = direct
      ? Buffer.from(
          (
            await page.evaluate(
              () =>
                new Promise((resolve, reject) => {
                  requestAnimationFrame(() => window.__meadow.gl.canvasPNG().then(resolve, reject));
                }),
            )
          ).split(',')[1],
          'base64',
        )
      : await page.locator('#gl').screenshot();
    writeFileSync(join(out, name + '.png'), png);
    const variation = await page.evaluate(
      async (uri) => {
        const image = new Image();
        image.src = uri;
        await image.decode();
        const ctx = new OffscreenCanvas(64, 36).getContext('2d');
        // Exclude the controls so that a blank background cannot pass.
        ctx.drawImage(image, 0, image.height * 0.2, image.width, image.height * 0.4, 0, 0, 64, 36);
        const data = ctx.getImageData(0, 0, 64, 36).data;
        let min = 765,
          max = 0;
        for (let i = 0; i < data.length; i += 4) {
          const sum = data[i] + data[i + 1] + data[i + 2];
          min = Math.min(min, sum);
          max = Math.max(max, sum);
        }
        return max - min;
      },
      'data:image/png;base64,' + png.toString('base64'),
    );
    if (variation < 24) errors.push('Blank startup frame');
    for (const r of [first, resized]) {
      errors.push(...r.errors);
      if (r.backend !== expect || r.width !== r.w || r.h !== r.height || r.rs !== 1) errors.push(JSON.stringify(r));
    }
    if (first.w !== 1280 || resized.w !== 1537) errors.push('Wrong canvas dimensions');
    results.push({ name, boot, first, resized, errors, direct, variation });
    writeFileSync(join(out, 'startup.json'), JSON.stringify(results, null, 2) + '\n');
    console.log(name, first.backend, Math.round(boot), 'ms', errors.length, 'errors');
    await page.close();
    if (errors.length) throw Error(errors[0]);
  }
} finally {
  await browser.close();
}
