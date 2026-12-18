# Living Oak Meadow | Performance and photorealism work dossier

18 December 2026 · Planning brief · Reference revision `fa4f2da`

**Status** · [Implementation and handoff](work/handoff.md) · [Benchmark guide](../tools/bench/README.md) · [Algorithm index](work/algorithm-index.md)

## 1. What success looks like

A player can walk from deep woodland to the pond at dusk, look closely at bark and water, plant a sapling and watch winter settle in. Motion stays smooth, detail holds up at walking distance, and the light changes continuously as the sun disappears behind the trees.

| Target | Drawing buffer | Sustained goal | Frame budget |
| --- | --- | ---: | ---: |
| Base Apple M1 MacBook, 8 GB unified memory | 1920 × 1080 | 60 fps | 16.67 ms |
| GeForce RTX 4090 | 7680 × 2160 | 90 fps | 11.11 ms |

Use native scene resolution, full desktop density and Realism as the acceptance baseline. Record actual internal dimensions, device pixel ratio, sample counts and quality settings. Keep adaptive resolution and density off for comparisons. Report any reconstruction experiments separately. The wide target has eight times the pixels and requires twelve times the output pixels per second. Its wider field of view may also expose more geometry.

**Priority order.** Preserve the living world and improve realism. Meet both frame budgets with the same visible quality. Spend additional load time and disk space where they save work during play. Preserve planting, saved worlds, all 60 years of growth, time scrubbing, weather, artistic styles and seeded alien modes. Run compatibility checks on those modes and report their costs separately.

**Proposed acceptance test.** For each representative walking route, sustain the target average throughput with p95 frame work within budget. Report p50, p95, p99, worst frame, missed refreshes and consecutive stalls per route. Measure actual presentation separately on a display capable of the target refresh. Include a 20-minute mixed route to expose thermal throttling and memory growth. Report startup, first use and timeline jumps separately, including time to a stable correct image. Publish misses alongside passes. Only a run on the specified hardware can establish success.

## 2. First investigation

The reported 4090 load at 1080p is the first case to reproduce. High utilization alone cannot tell us how much work fits in one frame. The [earlier performance study](perf-research.md) recorded 31.5 ms on average at 7680 × 2160, an estimated 16 ms geometry cost and 70–120 million triangles per frame. Those are historical leads. The renderer, materials and seasonal simulation have changed since then.

1. Record the actual interactive browser, adapter, power state, refresh rate, backend, CSS size, drawing buffer, scene targets and frame pacing. Check for software rendering, unexpected scaling, presentation limits and test-only behavior. Repeat with the ordinary launch URL and `?gpu`.
2. Replay exactly the same view at 960 × 540, 1920 × 1080 and 3840 × 2160. Repeat at 3840 × 1080 and 7680 × 2160 with a fixed wide camera. Compare within each aspect ratio. Hold geometry selection constant for a diagnostic run, then restore normal selection.
3. If time barely changes with pixel count, isolate CPU submission, vertex processing, shadow maps and fixed-size updates. If it rises sharply, isolate overdraw, material sampling, render-target traffic and post-processing. Compare pond visible and hidden, bare and leafy trees, still and moving cameras.
4. Disable one category at a time to bound recoverable time. Verify conclusions with a second experiment that retains coverage or depth where possible. Removing trees also changes shadows and the pixels behind them. Savings from overlapping experiments cannot be added together.

**First decision.** Publish a frame breakdown for both resolutions and both backends. Pick the first implementation from the largest reproducible, recoverable cost. If the old geometry estimate still holds, geometry alone exceeds the 4090 budget.

## 3. Working algorithm index

Expand this into a measured inventory before committing to a redesign. For each row record inputs, outputs, update triggers, dependencies, passes, draw and triangle counts, CPU and GPU time, allocated bytes, estimated traffic, visual purpose and a reproducible test. Mark unavailable counters explicitly.

| Area and source | Current approach | First question or experiment |
|---|---|---|
| [Loop](../src/index.js), [controls](../src/ui/controls.js) | Animation loop, eased camera, simulation and HUD | Split input, simulation, CPU encoding, queue waits and presentation. Trace allocation spikes during walking and planting. |
| [Terrain](../src/world/terrain.js), [layout](../src/world/layout.js), [geometry](../src/gl/geometry.js) | Seeded world, static meshes, instancing and tree caches | Count duplicate buffers and uploads. Identify immutable work suitable for offline baking or workers. |
| [Tree growth](../src/world/growTree.js), [tree draws](../src/gl/renderer.js) | Staged procedural branches, leaf clusters, distance selection and baked woodland | Measure projected size, rejected clusters and repeated vertex work separately in camera, light and mirror views. |
| [Ground maps](../src/world/groundMaps.js), [grass](../src/gl/shaders/grass.vs.glsl) | Masked placement, chunk selection and blade animation | Quantify hidden blades, subpixel triangles and overdraw. Test coverage-preserving distant ground shading. |
| [Shadows](../src/gl/renderer.js), [sky visibility](../src/gl/skyvis.js) | Two light projections, shadow bounds, canopy and sky visibility updates | Separate static and moving casters. Test tighter bounds and reuse with explicit invalidation for sun, growth, wind and snow. |
| [Weather](../src/sim/weather.js), [climate](../src/sim/climate.js), [field](../src/gl/field.js) | Seasonal events, GPU snow and litter integration, time-jump replay | Trace normal steps, readbacks and jumps. Compare stepped playback with direct seeks. Check stale grass culling after thaw. |
| [Flow](../src/world/flow.js), [water](../src/gl/shaders/water.fs.glsl) | Flow map, mirrored scene, reflection mip chain and water shading | Measure reflected geometry, mip cost and visible water area. Check existing reflection detail selection before changing it. |
| [Textures](../src/gl/textures.js), [materials](../src/gl/shaders/mat.glsl) | Generated maps, normal mapping, parallax and specular response | Inspect texture footprints, filtering, grazing angles and sample counts. Compare baked detail against live evaluation. |
| [Renderer](../src/gl/renderer.js), [final image](../src/gl/shaders/final.fs.glsl) | Sky updates, atmosphere, exposure, temporal history, tone mapping and optional styles | Inventory full-screen reads and writes, copies and target lifetimes. Separate sky refresh spikes from steady cost. |
| [WebGPU adapter](../src/gpu/glw.js), [shader generator](../tools/wgsl.mjs) | WebGL-shaped calls, cached pipelines and bindings, generated WGSL | Count pass breaks, attachment loads and stores, uniform copies, pipeline misses and synchronization. Compare a direct WebGPU implementation of one expensive pass. |

## 4. Benchmark suite and evidence

Build on [the existing tools](../tools/bench/) and deterministic `window.__sim` hooks. Preserve a reference build, scene manifests and captures from the pinned revision. Use one command per suite with machine-readable results and an HTML comparison report.

- **Smoke.** Boot, verify hardware adapter and requested backend, render a known view, plant and reload, scrub backward and forward, switch styles and worlds. Fail on browser errors, missing output, invalid shader compilation or device loss.
- **Static throughput.** Keep the six [v6 views](../tools/bench/v6.json) and add close bark, young tree, dense understory, pond, brook, snow, rain and dusk. Warm pipelines and histories. Alternate baseline and candidate in at least five paired runs. Retain raw samples and report median paired change and variability. Retest changes within noise.
- **Live motion.** Replay fixed-time inputs for a forest walk, fast pan, pond approach, sunset, autumn gale and winter thaw. Use the real update loop. Capture individual frame intervals, CPU work and asynchronous GPU timings where supported. Validate pacing in an ordinary visible browser with default flags.
- **Memory and endurance.** Inventory buffers, textures including mips and samples, staging allocations, CPU copies and peak overlap during loading or resizing. Observe process memory, system pressure and swap on the 8 GB machine. Avoid double counting shared allocations. Stress repeated planting, world switches and seeks. Set a resident memory budget from measured headroom.
- **Image quality.** Save lossless matched frames, detail crops, difference maps and short motion sequences. Compare against repeated baseline captures to establish normal variation. Use SSIM and perceptual error alongside visual inspection. Check silhouettes, fine branches, shimmer, ghosting, disocclusion, reflection stability and shadow movement. Require exact matches for deterministic changes intended to preserve every pixel where the baseline is repeatable. Review intentional improvements against photographic references and preserve the original comparisons.

**Harness corrections before relying on results.** The current [batch runner](../tools/bench/bench.mjs) reports the median of three 12-frame averages. It cannot measure individual stalls. The [profiler](../tools/bench/prof.mjs) enables `__bench` while the batch runner does not, which changes canopy and history behavior. Align flags, reset camera and simulation history between cases, verify order independence and keep capture/readback outside timed intervals. Keep a separate cold-cache test. Use the existing Linux Vulkan launcher only on compatible hosts. Add a macOS launch path and verify the actual adapter. Record browser, OS, driver, GPU core count, power mode, revision, seed and flags with every result.

## 5. Research and implementation strategy

After profiling, search primary papers, production rendering talks, Apple GPU guidance, WebGPU specifications and browser implementation notes. Start with the local [performance](perf-research.md), [fidelity](fidelity-research.md), [lighting](look-research.md) and [seasonal](design/research/leaves-and-snow.md) studies. For each candidate log source links, assumptions, browser support, expected savings bounded by the measured pass cost, added memory, failure cases and a small falsifiable experiment. Revisit earlier negative results only when the workload or implementation has materially changed.

| Order to investigate | Prototype | Keep it when |
|---|---|---|
| 1. Avoid invisible work | Conservative cluster bounds, per-view culling and projected-size selection. Test hierarchical depth and indirect draws against CPU lists. | Net frame time falls after list construction. Rapid turns, wind, growth and mirror views reveal no missing geometry. |
| 2. Reduce repeated work | Cache immutable attributes and stable shadow regions. Separate live deformation from static shape. Bake distant canopy coverage and normal distributions. | Cache invalidation survives planting and time changes. Dappled shadows and distant crowns stay stable in motion. |
| 3. Reduce memory traffic | Trace attachment lifetimes, discard unused outputs, reuse non-overlapping targets, test pass fusion and compact formats. Compare compute against render passes on each device. | Memory pressure or time falls without banding, precision loss, extra stalls or thermal regression. |
| 4. Spend detail where visible | Allocate branch segments by projected curvature, introduce filtered near-field material detail and tune water and light transport together. | Close views visibly improve while distant views and the whole-frame budget hold. |

**Backend decision.** Keep WebGL2 as a control during experiments. Compare the existing WebGPU adapter with direct WebGPU passes where profiling warrants it. Adopt WebGPU alone if it wins across the target workloads and runs reliably on the M1. If results diverge, prefer shared scene data and device-specific scheduling. Avoid maintaining two full renderers without a measured benefit. While the generator is in use, edit GLSL and regenerate WGSL through `npm run wgsl`.

## 6. Photorealism investigations

Follow the [design principles and material chapters](design/README.md). Capture each reported issue before changing it. These are hypotheses to test.

- **Angular trees.** Orbit saplings, mature trunks and bare winter crowns against the sky. Separate centerline kinks, low radial tessellation, abrupt taper, normals and detail transitions. Compare curvature-adaptive swept branches and smoother junctions. Preserve species identity and continuity across growth stages.
- **Weak close textures.** Capture bark, soil, stone and leaves at fixed distances and grazing angles under dry, wet and low sunlight. Inspect UV stretch, texel density, mip choice and roughness. Compare generated maps with licensed scanned materials, multiscale detail and filtered normals. Track provenance, physical scale, compressed footprint and repetition.
- **Resin-like water.** Compare overhead and grazing views of shallow brook and deep pond under clear and overcast skies. Isolate reflection, transmitted bed light, depth absorption, surface roughness, direct highlights and bloom. Check for duplicated light and incorrect depth at banks. Preserve moving reflections and readable shallows.
- **Unusually dark late afternoon.** Sweep a full day in several seasons, sampling every five minutes from 16:00 to 19:00 and around actual sunset. Compare open ground, canopy and pond with fixed and automatic exposure. Plot solar elevation, direct and diffuse light, sky visibility, exposure and fixed-patch luminance. Inspect the sun-to-moon transition. A tree can block the solar disc while the surrounding sky still illuminates the meadow. Preserve local shade and diagnose any scene-wide collapse or rebound.

## 7. Delivery and decision points

1. **Reference package.** Pinned build, reproduction of the reported load, camera routes, visual issue gallery and hardware manifest.
2. **Measured audit.** Algorithm index with pass timings, memory inventory, scaling curves, online research bibliography and ranked experiments. Identify the gap to each budget in milliseconds.
3. **Prototype reports.** Isolated changes with a toggle or reversible commit, paired timings, images, motion review and a keep or discard decision. Run an early M1 check before committing to a renderer rewrite.
4. **Integrated candidate.** Remeasure combined changes, remove losing paths and run the full regression suite. Reinvest verified savings in the highest-impact visual defects.
5. **Verdict.** Publish per-device results, remaining bottlenecks, quality comparisons, reproduction commands and any unverified targets. If M1 access is unavailable, provide a portable runner and leave M1 acceptance open.

The first implementation milestone is a trustworthy explanation of the 1080p load. The first optimization follows that evidence.
