// Reproduce the animation loop on a fixed simulation clock. rAF intervals measure browser
// cadence, not physical scanout. Capture runs and profiling are separate from timed runs.
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { installFrameTimer } from './frameTimer.mjs';

export function summarize(samples, budget) {
  if (!samples.length || samples.some((t) => !Number.isFinite(t) || t < 0)) throw Error('Invalid timing samples');
  const ordered = [...samples].sort((a, b) => a - b);
  const p = (q) => ordered[Math.ceil(q * ordered.length) - 1];
  let misses = 0,
    maxStreak = 0,
    streak = 0;
  for (const dt of samples) {
    if (dt > budget) {
      misses++;
      maxStreak = Math.max(maxStreak, ++streak);
    } else streak = 0;
  }
  return {
    mean: samples.reduce((s, x) => s + x, 0) / samples.length,
    p50: p(0.5),
    p95: p(0.95),
    p99: p(0.99),
    max: p(1),
    misses,
    maxStreak,
  };
}
export async function motion(page, size, views, options, record) {
  const { frames, warmup, fps, seconds, queue, timers, images, sequence, out } = options;
  if (timers) await page.evaluate(installFrameTimer);
  // Use the same controls, weather and sky updates as the live loop. Imported inside the Vite page.
  await page.evaluate(async () => {
    if (!window.__meadow) throw Error('Motion routes require the Vite development server');
    const { weather, env } = await import('/src/sim/weather.js');
    const { ui, cam, cg, gl, R } = window.__meadow;
    window.__live = 1;
    window.__route = {
      set(v) {
        const init = window.__initial;
        window.__sim.set({ S: { ...init.S, ...v.S }, cam: { ...init.cam, ...v.cam } });
        Object.assign(cg, cam);
        R.size();
        R.skyAll();
        R.resetHistory();
      },
      draw(v, progress, dt, i) {
        for (const [k, to] of Object.entries(v.to || {})) cg[k] = v.cam[k] + (to - v.cam[k]) * progress;
        R.size();
        ui.update(dt);
        weather(dt);
        env();
        if (!window.__freezeSky) R.skyStep(dt, dt * 1000);
        R.render();
        if (i % 6 === 0) ui.hud();
      },
      // Bound unpresented frames in the uncapped headless runner. Waiting for
      // work *two* frames back lets the CPU and GPU still run concurrently.
      fence() {
        if (gl.isGPU) return gl.dev.queue.onSubmittedWorkDone();
        const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        return new Promise((resolve, reject) => {
          function check() {
            const code = gl.clientWaitSync(fence, 0, 0);
            if (code === gl.TIMEOUT_EXPIRED) return setTimeout(check, 0);
            gl.deleteSync(fence);
            if (code === gl.WAIT_FAILED) reject(Error('WebGL fence failed'));
            else resolve();
          }
          check();
        });
      },
      async sync() {
        if (gl.isGPU) await gl.done();
        else gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
      },
    };
  });
  const start = performance.now();
  let loop = 0;
  do {
    for (const v of views) {
      const data = await page.evaluate(
        async ({ v, frames, warmup, fps, size, queue }) => {
          const driver = window.__route,
            now = () => performance.now(),
            tick = () => new Promise((r) => requestAnimationFrame(() => r(now())));
          const setup = now();
          driver.set(v);
          for (let i = 0; i < warmup; i++) driver.draw(v, 0, 1 / fps, i);
          await driver.sync();
          const setupMs = now() - setup;
          const cv = document.querySelector('#gl');
          const { rs, ql } = window.__sim.info();
          const { col } = window.__meadow.R.dbgTex.tg;
          if (cv.width !== size.width || cv.height !== size.height ||
              col.w !== cv.width || col.h !== cv.height || rs !== 1 || ql !== 1.15)
            throw Error('Unexpected motion render size or quality');
          const intervals = [],
            cpu = [],
            pending = [],
            timer = window.__timings;
          let t = await tick();
          const t0 = t;
          for (let i = 0; i < frames; i++) {
            timer?.begin();
            driver.draw(v, (i + 1) / frames, 1 / fps, i);
            cpu.push(now() - t);
            timer?.end();
            const last = t,
              next = tick();
            if (queue) {
              pending.push(driver.fence());
              if (pending.length >= queue) await pending.shift();
            }
            await next;
            t = now();
            intervals.push(t - last);
          }
          await driver.sync();
          const elapsed = now() - t0;
          const { gl } = window.__meadow;
          return {
            elapsed,
            setupMs,
            intervals,
            cpu,
            gpuTimes: await timer?.read(),
            drainMs: elapsed - (t - t0),
            heap: performance.memory?.usedJSHeapSize,
            pipelines: gl.stats?.().pipes,
            bindings: gl.stats?.().bgs,
            final: window.__sim.info(),
          };
        },
        { v, frames, warmup, fps, size, queue },
      );
      const timing = summarize(data.intervals, 1000 / fps);
      const gpu = data.gpuTimes?.filter((t) => t != null);
      const gpuSummary = gpu?.length ? summarize(gpu, 1000 / fps) : undefined;
      record({
        view: v.name,
        ...size,
        queue,
        loop,
        ...data,
        cadence: timing,
        gpuSummary,
        cpuSummary: summarize(data.cpu, 1000 / fps),
        fps: (1000 * frames) / data.elapsed,
      });
      console.log(
        size.width,
        v.name,
        'fps',
        ((1000 * frames) / data.elapsed).toFixed(1),
        'ms',
        timing.mean.toFixed(2),
        'p95',
        timing.p95.toFixed(2),
        'cpu p50',
        summarize(data.cpu, 1000 / fps).p50.toFixed(2),
        'GPU p95',
        gpuSummary?.p95.toFixed(2) || 'n/a',
      );
      if ((images || sequence) && loop === 0) {
        const dir = join(out, 'motion', size.width + 'x' + size.height, v.name);
        mkdirSync(dir, { recursive: true });
        await page.evaluate((v) => window.__route.set(v), v);
        // Image sequences are for visual review. Encode them separately from the
        // timed pass at the same fixed simulation rate, without UI or overlays.
        const stride = sequence ? 1 : Math.max(1, Math.floor(frames / 12));
        const jpeg = sequence && !images;
        for (let i = 0; i < frames; i += stride) {
          const url = await page.evaluate(
            async ({ v, i, stride, frames, fps, warmup, jpeg }) => {
              const { gl } = window.__meadow;
              if (!i) for (let j = 0; j < warmup; j++) window.__route.draw(v, 0, 1 / fps, j);
              for (let j = i; j < Math.min(frames, i + stride); j++)
                window.__route.draw(v, (j + 1) / frames, 1 / fps, j);
              return gl.isGPU
                ? gl.canvasPNG(jpeg)
                : document.querySelector('#gl').toDataURL(jpeg ? 'image/jpeg' : 'image/png', 0.93);
            },
            { v, i, stride, frames, fps, warmup, jpeg },
          );
          writeFileSync(
            join(dir, String(Math.min(frames, i + stride) - 1).padStart(5, '0') + (jpeg ? '.jpg' : '.png')),
            Buffer.from(url.split(',')[1], 'base64'),
          );
        }
      }
    }
    loop++;
  } while (performance.now() - start < seconds * 1000);
}
