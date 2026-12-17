// Headless Chrome on the real GPU (Vulkan ANGLE for WebGL, Dawn for WebGPU), vsync off.
import { chromium } from 'playwright-core';
const ARGS = ['--headless=new', '--use-angle=vulkan', '--use-vulkan=native', '--enable-features=Vulkan,VulkanFromANGLE,DefaultANGLEVulkan', '--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--disable-vulkan-surface', '--disable-gpu-vsync', '--disable-frame-rate-limit'];
// Chrome 159 drops the first WebGL context made just after start-up: burn one on a scratch page before the app loads
export const launch = async (extra = []) => {
  const b = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', ignoreDefaultArgs: ['--headless'], args: [...ARGS, ...extra] });
  const p = await b.newPage();
  await p.evaluate(async () => { document.createElement('canvas').getContext('webgl2'); await new Promise((r) => setTimeout(r, 2500)); });
  await p.close();
  return b;
};
export const open = async (b, url, vars = {}, extraInit = {}) => {
  const page = await b.newPage({ viewport: { width: 1280, height: 720 } });
  const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await page.addInitScript((e) => { window.__test = 1; window.__hi = 1; window.__n = 24; window.__ql = 1.15; Object.assign(window, JSON.parse(e)); }, JSON.stringify({ ...extraInit, ...vars }));
  await page.goto(url);
  await page.waitForFunction(() => window.__sim, null, { timeout: 300000 });
  return { page, errs };
};
