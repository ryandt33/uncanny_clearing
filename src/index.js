// Boot sequence and main loop. Importing this module builds the terrain and the layout of the meadow.
import { TEST } from './core/flags';
import { SP } from './world/species';
import { growTree } from './world/growTree';
import { buildSolid } from './world/solid';
import { buildGroundMaps } from './world/groundMaps';
import { trees, tree, rings0 } from './world/layout';
import { ter } from './world/terrain';
import { S, W, E, cam, cg, ST, AL } from './sim/state';
import { weather, env } from './sim/weather';
import { createHelpers } from './gl/helpers';
import { createPrograms } from './gl/programs';
import { createTextures, materialSize } from './gl/textures';
import { loadBark } from './gl/bark';
import { createGeometry } from './gl/geometry';
import { createRenderer } from './gl/renderer';
import { createGLW } from './gpu/glw';
import { createProgramsGPU } from './gpu/programs';
import { createControls } from './ui/controls';

const $ = (i) => document.getElementById(i);
let started = false;

export function boot() {
  if (started) return;
  started = true;
  let cv = $('gl');
  const load = $('load'),
    loadt = $('loadt');
  const fail = (t) => {
    load.classList.remove('off');
    loadt.textContent = t;
  };
  const tick = (t) => {
    loadt.textContent = t;
    return new Promise((r) => setTimeout(r, 20));
  };
  run().catch((e) => {
    console.error(e);
    fail('Something went wrong while building the meadow.\n' + e.message);
  });

  async function run() {
    // Keep explicit backend selection for comparison tools and troubleshooting.
    // Older deterministic scripts expect WebGL unless they request WebGPU.
    const params = new URLSearchParams(location.search);
    const preferGPU = !params.has('gl') && (params.has('gpu') || (window.__gpu ?? !TEST));
    let gl, P;
    const fallback = () => {
      gl = cv.getContext('webgl2', {
        antialias: false,
        alpha: false,
        powerPreference: 'high-performance',
        preserveDrawingBuffer: TEST,
      });
      if (!gl || !gl.getExtension('EXT_color_buffer_float'))
        throw Error('The meadow needs hardware acceleration with WebGPU or WebGL2 and floating-point colour buffers.');
      P = createPrograms(gl);
    };
    // A canvas that acquired a WebGPU context cannot switch context types.
    // Replace it before installing event handlers if the driver rejects setup.
    const retry = (e) => {
      console.warn('WebGPU initialization failed, switching to WebGL2.', e);
      gl?.dev?.destroy();
      const fresh = cv.cloneNode(false);
      cv.replaceWith(fresh);
      cv = fresh;
      fallback();
    };
    if (preferGPU) {
      try {
        gl = await createGLW(cv);
        if (gl) P = createProgramsGPU(gl);
      } catch (e) {
        retry(e);
      }
    }
    if (!gl) fallback();
    const bark = loadBark(materialSize(gl));
    // Compile the shaders while the CPU builds the scene.
    await tick('Growing the trees');
    const solid = buildSolid();
    await tick('Sowing the meadow');
    const ground = buildGroundMaps();
    await tick('Preparing the light');
    try {
      await P.finish();
    } catch (e) {
      if (!gl.isGPU) throw e;
      retry(e);
      await P.finish();
    }
    const GPU = !!gl.isGPU;
    const PG = P.PG;
    const h = createHelpers(gl),
      tx = createTextures(gl, { PG, h, bark: await bark }),
      geo = createGeometry(gl, h, solid);
    const R = createRenderer(gl, cv, { PG, h, tx, geo, solid, ground });
    const ui = createControls(R);
    // dev-only handle for poking at the live loop from the console or a test driver
    if (import.meta.env.DEV) window.__meadow = { S, W, E, cam, cg, R, ui, trees, gl };
    cv.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      dead = 1;
      fail('The graphics chip reset. Reload the page to start again.');
    });

    // ===== main loop =====
    let dead = 0,
      last = 0,
      avg = 16,
      nf = 0;
    if (GPU) gl.dev.lost.then((info) => {
      if (info.reason === 'destroyed') return;
      dead = 1;
      fail('The graphics device reset. Reload the page to start again.');
    });
    function frame(now) {
      if (dead) return;
      requestAnimationFrame(frame);
      const raw = (now - last) / 1000 || 0.016;
      last = now;
      if (raw > 1.5 && nf > 5) {
        return;
      }
      const dt = Math.min(raw, 0.12);
      avg += (Math.min(raw * 1000, 200) - avg) * 0.06;
      nf++;
      R.adapt(avg, nf);
      R.size();
      ui.update(dt);
      weather(dt);
      env();
      R.skyStep(dt, avg);
      R.render();
      if (nf % 6 === 0) ui.hud();
    }

    ui.marks();
    weather(-1);
    env();
    R.size();
    await tick('Raising the forest');
    R.bakeWood();
    // deterministic hooks for headless tests: set window.__test before load, then drive window.__sim
    if (TEST) {
      window.__sim = {
        dump(unit, L, sz) {
          const t = unit,
            f = gl.createFramebuffer();
          gl.bindFramebuffer(gl.FRAMEBUFFER, f);
          gl.activeTexture(gl.TEXTURE0 + t);
          const x = gl.getParameter(gl.TEXTURE_BINDING_2D_ARRAY);
          gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, x, 0, L);
          const d = new Uint8Array(sz * sz * 4);
          gl.readPixels(0, 0, sz, sz, gl.RGBA, gl.UNSIGNED_BYTE, d);
          const c = document.createElement('canvas');
          c.width = sz * 2;
          c.height = sz;
          const g = c.getContext('2d'),
            a = g.createImageData(sz, sz),
            b = g.createImageData(sz, sz);
          for (let i = 0; i < sz * sz; i++) {
            for (let k = 0; k < 3; k++) {
              a.data[i * 4 + k] = Math.min(255, Math.pow(d[i * 4 + k] / 255, unit === 6 ? 0.4545 : 1) * 255);
              b.data[i * 4 + k] = d[i * 4 + 3];
            }
            a.data[i * 4 + 3] = b.data[i * 4 + 3] = 255;
          }
          g.putImageData(a, 0, 0);
          g.putImageData(b, sz, 0);
          return c.toDataURL('image/png');
        },
        S,
        W,
        E,
        cam,
        trees,
        SP,
        plant: ui.plant,
        ground: ui.ground,
        tree,
        growTree,
        set(o) {
          Object.assign(S, o.S || {});
          Object.assign(cam, o.cam || {});
          for (const k in ST) ST[k] = 0;
          Object.assign(ST, o.ST || {});
          Object.assign(AL, { mode: 0, seed: 1 }, o.AL || {});
          weather(-1);
          env();
        },
        gpu: GPU,
        shot(w, h, png, rs) {
          cv.width = w;
          cv.height = h;
          if (rs) R.rs = rs;
          R.targets(Math.round(w * (rs || 1)), Math.round(h * (rs || 1)));
          weather(-1);
          env();
          R.skyAll();
          R.resetHistory();
          for (let i = 0; i < (window.__n || 7); i++) R.render();
          ui.hud();
          if (GPU) return png === 2 ? gl.done().then(() => '') : gl.canvasPNG(!png);
          gl.finish();
          return png === 2 ? '' : png ? cv.toDataURL('image/png') : cv.toDataURL('image/jpeg', 0.93);
        },
        // Time a batch of frames, ending with a queue drain or a one-pixel WebGL readback.
        bench(n) {
          if (GPU)
            return (async () => {
              R.render();
              await gl.done();
              const t0 = performance.now();
              for (let i = 0; i < n; i++) R.render();
              await gl.done();
              return (performance.now() - t0) / n;
            })();
          const px = new Uint8Array(4),
            sync = () => {
              gl.bindFramebuffer(gl.FRAMEBUFFER, null);
              gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
            };
          R.render();
          sync();
          const t0 = performance.now();
          for (let i = 0; i < n; i++) R.render();
          sync();
          return (performance.now() - t0) / n;
        },
        gi: (v) => {
          R.gi = v;
        },
        meter: R.meter,
        occPoll: R.occPoll,
        inv: () => R.inv,
        occClear: R.occClear,
        occ: () => { window.__occq = 1; R.render(); window.__occq = 0; },
        err: () => gl.getError(),
        prof: () => R.prof,
        sites: (y) => rings0(y),
        ter,
        info: () => ({
          tris: Math.round(R.drawn),
          T: S.T,
          rs: R.rs,
          ql: R.ql,
          quality: R.quality,
          avg,
          nf,
          planted: trees.filter((t) => t.user).length,
        }),
      };
      if (!window.__live) {
        load.classList.add('off');
        return;
      }
    }
    await tick('Opening the sky');
    R.size();
    R.skyAll();
    R.render();
    load.classList.add('off');
    ui.tool('look');
    ui.note.hidden = true;
    ui.hud();
    requestAnimationFrame((t) => {
      last = t;
      frame(t);
    });
  }
}
