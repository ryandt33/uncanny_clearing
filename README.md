# Living oak meadow

A real-time WebGL2 meadow that lives through sixty years of seasons and weather. You can walk around, plant saplings and scrub the timeline to watch them grow.

```sh
npm install
npm run dev      # http://localhost:5173
npm run build    # static site in dist/, host anywhere
npm run preview  # serve dist/ locally
npm run lint
npm run format
```

`Living oak meadow.html` is the original single-file version, kept as the reference.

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

No framework and no Vite config: the defaults cover everything.

## Checking a change

The world is deterministic. Set `window.__test = 1` before the page loads and `window.__sim` appears once the meadow is built:

```js
__sim.set({ S: { T: 30.45, tod: 13, wx: 'clear' }, cam: { yaw: 2.1, d: 12 } });
__sim.shot(640, 360); // renders a fixed number of frames and returns a JPEG data URL
__sim.info(); // triangle count, quality settings, planted count
```

A refactor that is meant to change nothing should render byte-identical shots before and after. Headless Chrome with `--use-angle=swiftshader` works for this.
