// Run local content in a fresh browser profile. Keep the Linux Vulkan workaround off macOS.
import { chromium } from 'playwright-core';
import process from 'node:process';

const linux = process.platform === 'linux';
const chrome =
  process.env.CHROME ||
  (process.platform === 'darwin'
    ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'
    : '/usr/bin/google-chrome');
const vulkan = [
  '--use-angle=vulkan',
  '--use-vulkan=native',
  '--enable-features=Vulkan,VulkanFromANGLE,DefaultANGLEVulkan',
  '--enable-unsafe-webgpu',
  '--ignore-gpu-blocklist',
  '--disable-vulkan-surface',
];
export const args = [...(linux ? vulkan : []), '--disable-gpu-vsync', '--disable-frame-rate-limit'];

export const launch = async (extra = [], visible = false) => {
  const b = await chromium.launch({
    executablePath: chrome,
    headless: !visible,
    ignoreDefaultArgs: ['--headless'],
    args: [...(visible ? [] : ['--headless=new', ...args]), ...extra],
  });
  // Warm up ANGLE on a scratch page. The first WebGL context can be lost during startup on Chrome 159.
  if (linux) {
    const p = await b.newPage();
    await p.evaluate(async () => {
      document.createElement('canvas').getContext('webgl2');
      await new Promise((r) => setTimeout(r, 2500));
    });
    await p.close();
  }
  return b;
};
export const open = async (b, url, vars = {}, extraInit = {}, opts = {}) => {
  const page = await b.newPage({ viewport: opts.viewport || { width: 1280, height: 720 } });
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  if (opts.init) await page.addInitScript(opts.init);
  await page.addInitScript(
    (e) => {
      window.__test = 1;
      window.__hi = 1;
      window.__n = 24;
      window.__ql = 1.15;
      Object.assign(window, e);
    },
    { ...extraInit, ...vars },
  );
  await page.goto(url);
  await waitReady(page);
  return { page, errs };
};
export async function waitReady(page) {
  await page.waitForFunction(
    () => window.__sim || /wrong|can't|can’t|reset|no WebGL/.test(document.getElementById('loadt')?.textContent),
    null,
    { timeout: 120000 },
  );
  const failure = await page.evaluate(() => !window.__sim && document.getElementById('loadt').textContent);
  if (failure) throw Error(failure);
}
