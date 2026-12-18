// Live startup smoke test. A touch viewport exercises the mobile path on the host GPU.
import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { launch } from './gpu.mjs';

const url = process.argv[2] || 'http://127.0.0.1:5173/';
const browser = await launch();
try {
  await mkdir('.bench/mobile', { recursive: true });
  const page = await browser.newPage({
    viewport: { width: 393, height: 852 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true,
  });
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => {
    if (m.type() === 'error' || m.text().includes('GL_INVALID')) errors.push(m.text());
  });
  await page.addInitScript(() => {
    localStorage.setItem('living-meadow-quality', 'ultra');
    if (!window.GPUCommandEncoder) return;
    const proto = GPUCommandEncoder.prototype;
    const begin = proto.beginRenderPass;
    window.depthOnlyPasses = 0;
    proto.beginRenderPass = function (descriptor) {
      const colors = descriptor.colorAttachments;
      if (descriptor.depthStencilAttachment && !colors.some(Boolean)) {
        if (colors.length) throw Error('Depth-only pass has unused color attachment slots');
        window.depthOnlyPasses++;
      }
      return begin.call(this, descriptor);
    };
  });
  for (const query of ['?debug', '?debug&gl']) {
    await page.goto(new URL(query, url).href);
    try {
      await page.waitForFunction(() => /Animation frame 10|Failed|Engine failed/.test(
        document.querySelector('#diagnostics pre')?.textContent.split('\n\n')[0]), null, { timeout: 120000 });
      const report = await page.locator('#diagnostics pre').textContent();
      const run = JSON.parse(report.split('\n\n')[0]);
      console.log(run);
      assert.equal(run.error, undefined);
      assert.equal(run.quality, 'low');
      if (run.backend === 'WebGPU') assert.ok(await page.evaluate(() => window.depthOnlyPasses > 0));
      if (query.includes('gl')) assert.equal(run.backend, 'WebGL2');
      assert.ok(run.resolution[0] * run.resolution[1] <= 320000);
      assert.equal(run.shadowSize, 1024);
      await page.waitForFunction(() => getComputedStyle(document.querySelector('#load')).opacity === '0');
      await page.waitForFunction(() => document.querySelector('#diagnostics pre').textContent
        .split('\n\n')[0].includes('Animation frame 60'));
      // Read before the browser presents and clears the frame. Headless Vulkan
      // can omit the GPU surface from a screenshot of the page compositor.
      const capture = await page.evaluate(async () => {
        const png = await new Promise(resolve => requestAnimationFrame(() =>
          resolve(document.querySelector('#gl').toDataURL())));
        const frame = new Image();
        frame.src = png;
        await frame.decode();
        const thumb = document.createElement('canvas');
        thumb.width = thumb.height = 32;
        const ctx = thumb.getContext('2d');
        ctx.drawImage(frame, 0, 0, 32, 32);
        const green = ctx.getImageData(0, 0, 32, 32).data.filter((_, i) => i % 4 === 1);
        return { png, range: Math.max(...green) - Math.min(...green) };
      });
      await writeFile('.bench/mobile/' + run.backend + '.png', Buffer.from(capture.png.split(',')[1], 'base64'));
      console.log('Canvas green channel range', capture.range);
      assert.ok(capture.range > 20, 'Expected a visible scene');
      await page.locator('#quality').evaluate(select => {
        select.value = 'performance';
        select.dispatchEvent(new Event('change'));
      });
      await page.waitForFunction(() => document.querySelector('#quality').value === 'performance');
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      assert.deepEqual(errors, []);
      await page.goto(new URL('?report', url).href);
      await page.waitForSelector('#diagnostics pre');
      const saved = await page.locator('#diagnostics pre').textContent();
      assert.ok(saved.includes(run.started) && saved.includes('Animation frame 10'));
      assert.equal(await page.evaluate(() => !!window.__meadow), false);
    } catch (e) {
      console.error(errors.slice(0, 5), await page.locator('#diagnostics pre').textContent());
      throw e;
    }
  }
  await page.close();
  const desktop = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  await desktop.goto(new URL('?debug', url).href);
  await desktop.waitForFunction(() => document.querySelector('#diagnostics pre')?.textContent.includes('Animation frame 10'),
    null, { timeout: 120000 });
  const run = JSON.parse(await desktop.locator('#diagnostics pre').textContent());
  console.log('Desktop', run.backend, run.quality, run.resolution);
  assert.ok(['performance', 'ultra'].includes(run.quality));
  assert.deepEqual(run.resolution, [1280, 720]);
} finally {
  await browser.close();
}
