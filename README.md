# Living oak meadow

A real-time WebGPU meadow with a WebGL2 fallback that lives through sixty years of seasons and weather. You can walk around, plant saplings and scrub the timeline to watch them grow.

```sh
npm ci
npm run dev      # http://localhost:5173
npm run build    # static site in dist/, host anywhere
npm run preview  # serve dist/ locally
npm test         # deterministic foliage, water and geometry checks
npm run lint
npm run format
```

`Living oak meadow.html` is the original single-file version, kept as the reference.

## Graphics quality

Open **More → Quality** to switch presets. Except on Low, desktop rendering keeps the main scene, depth, temporal history and output at the display's pixel resolution, up to 2× device pixel ratio. Desktop selections are saved in this browser.

- **Low** starts automatically on devices with a coarse primary pointer, even after a higher setting was saved. It starts near 320,000 internal pixels or fewer, uses single sampling and smaller shadows, and adapts resolution as frame times settle. Low launches use smaller material and sky textures and one shared mesh per tree species. Changing quality during a session keeps these startup assets until reload.
- **Performance** is the default on Apple WebGPU desktops. It targets 30 fps on this M1 Pro. It uses temporal antialiasing, reduces distant vegetation detail and budgets fewer pixels for shadows, reflections and indirect lighting. A stationary camera can reuse the reflection for one frame.
- **Balanced** keeps more foliage detail and higher resolution lighting and reflections.
- **Ultra** keeps the original four-sample rendering on WebGPU and is the default elsewhere. WebGL2 retains its supported multisampling except on Low.

For a single launch, append `?quality=low`, `?quality=performance`, `?quality=balanced` or `?quality=ultra`. Fast years can still cost more during leaf fall and snowfall. On Performance and Balanced, the 15 s and 4 s settings combine snow and leaf updates over the elapsed calendar interval. The clock keeps its selected speed.

## Mobile startup diagnostics

Open `?quality=low&debug` and expand **Meadow diagnostics** to check the renderer, startup stages, internal resolution, frame rate and estimated material texture memory. JavaScript heap usage appears when the browser exposes it. Neither figure measures total GPU memory. Add `&gl` to test WebGL2.

After a crash open `?report` on the same site in the same browser. The report opens without loading the engine. **Copy report** copies the last two recorded starts. Touch devices, Low launches and debug sessions save checkpoints locally when browser storage is available. A checkpoint indicates progress, not proof of the crash cause.

With the dev server running, `node tools/bench/mobile.mjs` exercises the default backend and WebGL2 in a touch viewport on the host GPU. Supply a different server URL as the first argument if needed.

## Test on an M1 MacBook

Use native Apple silicon Node 24 and Google Chrome. Run `npm ci` once from the project folder, then `npm run bench:m1`. The command starts and closes its own local server. It measures six moving views at a fixed 1920 × 1080, prints the results and saves an HTML report and raw samples under `.bench/m1/`. Keep the Mac plugged in and close the interactive meadow while measuring.

To check the native 3024 × 1964 target, run `npm run bench:m1 -- --quality performance --sizes 3024x1964 --fps 30`. The [benchmark guide](tools/bench/README.md) also covers complete fast years.

For an interactive walk use `npm run dev`. The default renderer tries WebGPU first. Append `?gl` to the URL to check WebGL2. The interactive window follows the display and can have a different pixel count from the benchmark.

See the [benchmark guide](tools/bench/README.md), [current results](docs/work/handoff.md) and [rendering inventory](docs/work/algorithm-index.md).

## Layout

```
index.html              page markup: canvas, HUD, control panel. The engine drives it by element id.
public/icon.svg
src/
  main.js               entry point: calls boot()
  index.js              boot sequence, main loop, test hooks (window.__sim)
  style.css
  core/math.js          seeded RNG, noise, vector and matrix helpers
  core/flags.js         TEST / CALM / COARSE / LOWSKY, read once at startup
  world/                CPU-side world building, pure apart from the shared RNG
    terrain.js          pond, brook, forest edge, height and snow fields (built on import)
    species.js          tree species parameters
    growTree.js         space-colonisation tree growth into branch and leaf buffers
    solid.js            ground mesh, rocks, logs, stumps, reeds, lily pads
    layout.js           where every tree, bush and baked-wood billboard stands, plus the fairy rings
    groundMaps.js       grass, flower and soil masks
  sim/                  state (S, W, E, cam), clock, weather and sun, growth and leaf state
  gl/
    shaders/*.glsl      GLSL chunks, imported with ?raw. common/scene/post/mat are preambles that get prepended.
    programs.js         assembles and compiles programs, binds sampler units
    helpers.js          texture, framebuffer, buffer and VAO wrappers
    textures.js         GPU-painted textures, sky panoramas, shadow atlas
    geometry.js         static and instanced meshes, tree mesh cache
    renderer.js         per-frame GPU work: shadows, reflection, scene passes, sky, post chain
  ui/controls.js        HUD, pointer and keyboard input, planting, saved saplings
```

The development server ignores benchmark captures and limits dependency discovery to the application entry point. After editing GLSL or shader variants, run `npm run wgsl` with Naga available to regenerate `src/gpu/shaders.gen.js`. The generated module ships with the project.

## Checking a change

The world is deterministic. Set `window.__test = 1` before the page loads and `window.__sim` appears once the meadow is built:

```js
__sim.set({ S: { T: 30.45, tod: 13, wx: 'clear' }, cam: { yaw: 2.1, d: 12 } });
__sim.shot(640, 360); // renders a fixed number of frames and returns a JPEG data URL
__sim.info(); // triangle count, quality settings, planted count
```

Use the same GPU, browser and camera sequence when checking pixel equality. The benchmark rejects software rendering.
