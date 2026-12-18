// Usage and interpretation in tools/bench/README.md. All timings use wall time unless explicitly noted.
import { readFileSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { parseArgs } from 'node:util';
import { platform, release, totalmem } from 'node:os';
import { launch, open, args, waitReady } from './gpu.mjs';
import { trackWebGPU } from './resources.mjs';
import { report } from './report.mjs';
import { profiles } from '../../src/gl/quality.js';

const defaults = {
  url: 'http://127.0.0.1:5173/',
  out: '.bench/suite',
  mode: 'static',
  backend: 'gpu',
  sizes: '1920x1080',
  quality: '',
  views: 'v6',
  cases: '',
  frames: '16',
  rounds: '5',
  ref: '',
  vars: '{}',
  label: '',
  warmup: '16',
  seconds: '0',
  fps: '60',
  queue: '',
};
const { values: o } = parseArgs({
  options: {
    ...Object.fromEntries(Object.entries(defaults).map(([k, v]) => [k, { type: 'string', default: v }])),
    sequence: { type: 'boolean' },
    images: { type: 'boolean' },
    visible: { type: 'boolean' },
    reverse: { type: 'boolean' },
    timers: { type: 'boolean' },
    cold: { type: 'boolean' },
  },
});
const { mode, out, backend } = o;
const integer = (key, min = 1) => {
  const n = Number(o[key]);
  if (!Number.isInteger(n) || n < min) throw Error('Invalid --' + key);
  return n;
};
const gpu = backend === 'gpu',
  rounds = integer('rounds'),
  frames = integer('frames'),
  warmup = integer('warmup');
if (!['static', 'memory', 'smoke', 'motion', 'profile'].includes(mode) || !['gpu', 'gl'].includes(backend))
  throw Error('Invalid mode or backend');
if (o.quality && !Object.hasOwn(profiles, o.quality))
  throw Error('Expected --quality ' + Object.keys(profiles).join(' | '));
if (o.sequence && mode !== 'motion') throw Error('--sequence requires --mode motion');
if (mode === 'memory' && !gpu) throw Error('Memory tracking requires WebGPU');
if (o.ref && mode !== 'static') throw Error('Paired runs require --mode static');
const sizes = o.sizes.split(',').map((s) => {
  if (!/^\d+x\d+$/.test(s)) throw Error('Bad resolution ' + s);
  const [width, height] = s.split('x').map(Number);
  if (Math.min(width, height) < 64) throw Error('Target too small');
  return { width, height };
});
const views = JSON.parse(
  readFileSync(o.views.endsWith('.json') ? o.views : new URL('./' + o.views + '.json', import.meta.url)),
).filter((v) => !o.cases || o.cases.split(',').includes(v.name));
if (
  !views.length ||
  views.some((v) => !/^[a-z0-9_-]+$/i.test(v.name)) ||
  new Set(views.map((v) => v.name)).size !== views.length
)
  throw Error('Invalid or empty camera list');
if (o.reverse) views.reverse();
const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const median = (a) => {
  const t = [...a].sort((a, b) => a - b);
  return (t[t.length >> 1] + t[(t.length - 1) >> 1]) / 2;
};
const cmd = (name, argv) => {
  try {
    return execFileSync(name, argv, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return null;
  }
};
const result = {
  date: new Date().toISOString(),
  host: {
    platform: platform(),
    release: release(),
    ram: totalmem(),
    mac:
      platform() === 'darwin'
        ? {
            chip: cmd('sysctl', ['-n', 'machdep.cpu.brand_string']),
            graphics: cmd('system_profiler', ['SPDisplaysDataType'])
              ?.split('\n')
              .filter((l) => /Total Number of Cores|Chipset Model|Resolution|Refresh Rate/.test(l)),
            power: cmd('pmset', ['-g', 'custom'])
              ?.split('\n')
              .filter((l) => /lowpowermode|powermode|Power:/.test(l)),
          }
        : undefined,
    gpu: cmd('nvidia-smi', ['--query-gpu=name,driver_version,power.limit', '--format=csv,noheader']),
  },
  checkout: cmd('git', ['rev-parse', 'HEAD']),
  dirty: cmd('git', ['status', '--porcelain']),
  options: o,
  flags: o.visible ? [] : args,
  views,
  runs: [],
  rows: [],
};
mkdirSync(out, { recursive: true });
const save = () => writeFileSync(join(out, 'results.json'), JSON.stringify(result, null, 2) + '\n');
const browser = await launch([], o.visible);
async function connect(name, url, size) {
  const start = performance.now();
  const flags = {
    ...(name === 'candidate' ? JSON.parse(o.vars) : {}),
    ...(name === 'candidate' && o.quality ? { __quality: o.quality } : {}),
    __bench: 1,
    __gpu: +gpu,
    __n: warmup,
    __ql: 1.15,
    __hi: 1,
    __full: true,
  };
  const { page, errs } = await open(
    browser,
    url,
    flags,
    {},
    {
      init: mode === 'memory' ? trackWebGPU : undefined,
      viewport: mode === 'motion' ? size : undefined,
    },
  );
  const bootMs = performance.now() - start;
  const info = await page.evaluate(async (gpu) => {
    const s = window.__sim,
      m = window.__meadow;
    if (s.gpu !== gpu) throw Error('Unexpected backend');
    const gl = m?.gl || (!gpu && document.querySelector('#gl').getContext('webgl2'));
    const a = gpu ? (await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' }))?.info : null;
    const adapter = gpu
      ? [a?.vendor, a?.architecture, a?.device, a?.description].filter(Boolean).join(' ')
      : gl.getParameter(gl.getExtension('WEBGL_debug_renderer_info')?.UNMASKED_RENDERER_WEBGL || gl.RENDERER);
    if (!adapter || a?.isFallbackAdapter || /swiftshader|llvmpipe|software/i.test(adapter))
      throw Error('Cannot verify hardware adapter ' + adapter);
    window.__initial = { S: { ...s.S }, cam: { ...s.cam } };
    return {
      adapter,
      scanned: m?.R.dbgTex.tx?.scanned,
      ratio: devicePixelRatio,
      initial: window.__initial,
      shadows: m?.R.dbgTex.SZ,
      quality: s.info().quality,
      msaa: m?.R.dbgTex.SAMP,
      css: [innerWidth, innerHeight],
    };
  }, gpu);
  if (flags.__quality && info.quality !== flags.__quality)
    throw Error('Expected ' + flags.__quality + ' quality, got ' + info.quality);
  const metadata = { name, url, bootMs, flags, ...info };
  result.runs.push(metadata);
  console.log(name, info.adapter, 'boot ms', Math.round(bootMs));
  return { name, page, errs, metadata };
}
async function verify(c) {
  const errors = await c.page.evaluate(() =>
    [
      window.__meadow?.gl.isContextLost() && 'Graphics device lost',
      ...(window.__meadow?.gl.stats?.().errs || []),
      window.__sim.err(),
    ].filter(Boolean),
  );
  if (c.errs.length || errors.length) throw Error(JSON.stringify([...c.errs, ...errors].slice(0, 5)));
}
async function prepare(c, v, { width: w, height: h }, capture) {
  const { png, ...state } = await c.page.evaluate(
    async ({ v, w, h, capture }) => {
      const s = window.__sim,
        m = window.__meadow,
        init = window.__initial;
      s.set({ ...v, S: { ...init.S, ...v.S }, cam: { ...init.cam, ...v.cam } });
      const start = performance.now();
      const png = await s.shot(w, h, capture ? 1 : 2, 1);
      const info = s.info(),
        tg = m?.R.dbgTex.tg;
      if (info.ql !== 1.15 || info.rs !== 1 || (tg && (tg.col.w !== w || tg.col.h !== h)))
        throw Error('Unexpected scene quality or resolution');
      return {
        png,
        setupMs: performance.now() - start,
        info,
        trianglesK: s.prof(),
        vertices: s.inv(),
        camera: { ...s.cam },
        width: w,
        height: h,
        msaa: tg?.ms?.col?.[0]?.x?.samples ?? m?.R.dbgTex.SAMP,
        weather: { ...s.W },
      };
    },
    { v, w, h, capture },
  );
  if (capture) {
    if (!png?.startsWith('data:image/png;base64,')) throw Error('Missing PNG');
    const dir = join(out, c.name, w + 'x' + h);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, v.name + '.png'), Buffer.from(png.split(',')[1], 'base64'));
  }
  await verify(c);
  return state;
}
async function diagnostic(c) {
  if (mode === 'memory')
    return c.page.evaluate(async () => {
      const { gl, R } = window.__meadow;
      window.__resources.reset();
      gl.resetStats();
      R.render();
      await gl.done();
      return { ...window.__resources.read(), ...gl.stats() };
    });
  if (mode === 'profile')
    return c.page.evaluate(async (frames) => {
      const { R } = window.__meadow;
      for (const k in R.gpu) delete R.gpu[k];
      window.__gpuprof = 1;
      try {
        for (let i = 0; i < frames; i++) {
          R.render();
          await new Promise((r) => setTimeout(r, 0));
        }
        await window.__sim.bench(1);
        await new Promise((r) => setTimeout(r, 160));
        if (!Object.keys(R.gpu).length) throw Error('GPU timestamps unavailable');
        return { ...R.gpu };
      } finally {
        window.__gpuprof = 0;
      }
    }, frames);
}
async function smoke(c) {
  const m = await import('../../src/sim/state.js');
  const scenarios = [
    ...Object.entries(m.STYLES).map(([name, ST]) => ({ name, ST })),
    { name: 'xeno', AL: { mode: 2, seed: 17 } },
    { name: 'psychedelic', AL: { mode: 1, seed: 17 } },
    { name: 'winter', S: { T: 50.93, wx: 'rain' } },
    { name: 'rewind', S: { T: 0.3, wx: 'fair' } },
  ];
  for (const v of scenarios) {
    const state = await prepare(c, v, sizes[0], true);
    result.rows.push({ view: v.name, ...sizes[0], ...state });
    save();
  }
  await c.page.evaluate(() => {
    const s = window.__sim;
    const n = s.info().planted;
    for (let i = 1; i <= 14 && s.info().planted === n; i++) s.plant(-i, -4);
    if (s.info().planted !== n + 1) throw Error('Failed to plant');
  });
  await c.page.reload();
  await waitReady(c.page);
  if ((await c.page.evaluate(() => window.__sim.info().planted)) !== 1) throw Error('Tree lost on reload');
  await verify(c);
  console.log('Styles, worlds, scrubbing and planting passed');
}
try {
  result.browser = browser.version();
  const sys = await (await browser.newBrowserCDPSession()).send('SystemInfo.getInfo');
  result.renderer = sys.gpu.auxAttributes?.glRenderer;
  result.devices = sys.gpu.devices;
  if (mode === 'motion') {
    const { motion } = await import('./motion.mjs');
    for (const size of sizes) {
      const c = await connect('candidate', o.url, size);
      await motion(
        c.page,
        size,
        views,
        {
          frames,
          warmup,
          seconds: integer('seconds', 0),
          fps: integer('fps'),
          queue: o.queue === '' ? (o.visible || !gpu ? 0 : 2) : integer('queue', 0),
          timers: o.timers,
          images: o.images,
          sequence: o.sequence,
          out,
        },
        (row) => {
          result.rows.push(row);
          save();
        },
      );
      await verify(c);
      await c.page.close();
    }
  } else {
    const clients = [];
    if (o.ref) clients.push(await connect('reference', o.ref));
    clients.push(await connect('candidate', o.url));
    if (mode === 'smoke') await smoke(clients[0]);
    else
      for (const size of sizes)
        for (const v of views) {
          const row = { view: v.name, ...size };
          for (const c of clients) {
            if (o.cold && result.rows.length) {
              const t = performance.now();
              await c.page.reload();
              await waitReady(c.page);
              await c.page.evaluate(() => {
                const s = window.__sim;
                window.__initial = { S: { ...s.S }, cam: { ...s.cam } };
              });
              (row.reloadMs ??= {})[c.name] = performance.now() - t;
            }
            row[c.name] = { ...(await prepare(c, v, size, o.images)), samples: [] };
            if (mode === 'static') await c.page.evaluate(() => window.__sim.bench(5));
            else row[c.name].diagnostic = await diagnostic(c);
          }
          if (mode === 'static') {
            for (let i = 0; i < rounds; i++)
              for (const c of i % 2 ? [...clients].reverse() : clients) {
                const t = await c.page.evaluate(async (n) => {
                  await window.__sim.bench(2);
                  return window.__sim.bench(n);
                }, frames);
                if (!Number.isFinite(t) || t <= 0) throw Error('Invalid measurement');
                row[c.name].samples.push(t);
              }
            for (const c of clients) row[c.name].medianMs = median(row[c.name].samples);
            if (o.ref) row.pairedDeltaMs = median(row.candidate.samples.map((t, i) => t - row.reference.samples[i]));
          }
          for (const c of clients) await verify(c);
          result.rows.push(row);
          save();
          console.log(
            size.width,
            v.name,
            ...clients.map((c) => row[c.name].medianMs?.toFixed(2) ?? row[c.name].diagnostic?.passes ?? 'profile'),
            row.pairedDeltaMs?.toFixed(2) ?? '',
          );
        }
    if (mode === 'static')
      for (const size of sizes) {
        const rows = result.rows.filter((r) => r.width === size.width && r.height === size.height);
        console.log(size.width, 'mean', ...clients.map((c) => mean(rows.map((r) => r[c.name].medianMs)).toFixed(2)));
      }
  }
  result.complete = true;
} finally {
  save();
  await browser.close();
  report(result, out);
}
