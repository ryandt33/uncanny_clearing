# WebGPU performance and memory review

The targets allow **16.67 ms per frame at 1920 × 1080** on the base 8 GB M1 and **11.11 ms at 7680 × 2160** on the RTX 4090. The wide view shades eight times as many output pixels. Both tests should run at render scale 1 with the same camera, simulation and antialiasing. M1 frame time and system memory pressure still need measurement on the target Mac.

## Index

| Area | Where to look | Cost to check |
| --- | --- | --- |
| WebGPU setup | `src/gpu/glw.js`, `createGLW` | Adapter limits, optional format support, timestamp queries |
| Dispatch | `src/gpu/glw.js` | Vertex and bind group reuse, pipeline changes, uniform uploads |
| Shadow maps | `src/gl/renderer.js`, `shmm.fs.glsl` | Two 8K depth tiles, min and max per shadow tile in `src/gpu/shadowBounds.js`, filtering |
| Reflections | `src/gl/renderer.js`, `water.fs.glsl` | Mirrored geometry, reflection mip chain, projected water samples in `src/gpu/reflection.js` |
| Main pass | `src/gl/renderer.js`, `src/gpu/glw.js` | Four samples per pixel, refraction source, color and depth resolves in `src/gpu/packed.js` |
| Postprocessing | `src/gl/renderer.js` | GI pyramid, volumetrics, composition, temporal history, lens and styles |
| Allocation lifetime | `src/gl/renderer.js`, `src/gl/geometry.js`, `src/gpu/glw.js` | Window resize, scene switches, deferred destruction, caches |
| Measurements | `tools/bench/suite.mjs`, `tools/bench/resources.mjs` | Separate timing, image, motion and memory runs |

## Memory accounting

Start the application and run the suite in a separate terminal. Use the URL printed by the dev server if it differs from the default.

```sh
node tools/bench/suite.mjs --mode memory --cases boot,winter --sizes 1920x1080,7680x2160 --out .bench/memory
```

The optional instrumentation counts bytes in WebGPU buffers and textures created by Meadow until explicit destruction. It accounts for mips, array layers, sample count and format, with four bytes assumed for `depth24plus`. It also totals the logical sizes of attachments whose contents must be loaded, stored or resolved per render pass. Driver compression, tiling, browser overhead, implicit garbage collection, CPU assets, working sets and presentation textures are outside these counts. Measure actual memory pressure separately using Activity Monitor or Instruments on the Mac. Run timing trials with the memory instrumentation disabled.

The first comparison used the original scene and an intermediate build with dispatch caching, pass and target reuse, in-pass MSAA color resolve and vegetation changes. Each cell shows the original → intermediate value in MiB for the boot camera on the 4090. The memory comparison predates the later shadow, water and meadow changes.

| Resource | 1920 × 1080 | 7680 × 2160 |
| --- | ---: | ---: |
| Live texture payload | 1,674.0 → 1,617.7 | 3,434.0 → 2,994.9 |
| Live buffer payload | 97.9 → 66.6 | 110.8 → 81.2 |
| Payload read by attachment load operations per frame | 907.0 → 110.7 | 3,140.3 → 885.9 |
| Payload retained by attachment store operations per frame | 1,009.2 → 816.4 | 3,957.6 → 2,415.2 |
| Color resolve destinations per frame | 31.6 → 31.6 | 253.1 → 253.1 |
| Texture copy destinations per frame | 15.8 → 15.8 | 126.6 → 126.6 |

Boot recorded 39 → 37 render passes and 7 → 0 new bind groups on a warm frame. The high-water mark when switching from boot to winter at wide resolution fell from 5,557.8 to 4,650.2 MiB. This includes overlap while replacing targets. The load and store totals indicate how much data a pass promises to preserve. Physical bus traffic depends on the GPU and implementation.

### Later integrated memory check

After expanding the meadow, the suite switched from 1920 × 1080 to 7680 × 2160, then 1921 × 1081 and 1537 × 865. It exercised both branches of the viewport-size decision and odd-sized mip chains in one browser. These boot rows predate eager retirement of replaced targets.

| Resource | 1920 × 1080 | 7680 × 2160 |
| --- | ---: | ---: |
| Live texture payload (MiB) | 1,296.7 | 2,572.5 |
| Live buffer payload (MiB) | 67.2 | 88.4 |
| Attachment load payload per frame (MiB) | 110.7 | 632.8 |
| Attachment store payload per frame (MiB) | 492.4 | 2,179.5 |
| Hardware color resolve destinations (MiB) | 31.6 | 0 |
| Render passes | 35 | 37 |

The wide build averages the four color samples in the depth pass. Those writes are included in attachment stores. The hardware resolve counter only tracks WebGPU `resolveTarget` operations. The observer counts render passes separately from compute work.

[WebGPU resource destruction](https://gpuweb.github.io/gpuweb/#dom-gputexture-destroy) allows the browser to retire memory after earlier submissions finish. Meadow releases replaced resources immediately when no encoder is pending. In a simulated eight-resize sequence that included two consecutive wide allocations and an odd-sized 7681 × 2161 view, the peak requested payload fell from 4,118 to 2,650 MiB. The same sequence exercised fallback without packed HDR.

### Largest allocations to watch

| Allocation | Logical size in MiB | Why it matters |
| --- | ---: | --- |
| Two 11-layer and one 6-layer 2048² RGBA8 material arrays with mips | 597.3 | Fixed at all output resolutions |
| 16384 × 8192 shadow depth atlas | 512 → 256 | Depth16 on WebGPU, full XY sampling density |
| Two 12-layer 1280 × 640 RGBA8 impostor arrays | 100 | Fixed at all output resolutions |
| Original two shadow tile min/max images | 64 + 4 | Read the full atlas every update |
| Three 2048 × 1024 RGBA16F sky images with mips | 64 | Fixed at all output resolutions |
| One four-sample RGBA16F color attachment | 63.3 / 506.3 | 1080p / wide |
| One four-sample depth attachment | 31.6 / 253.1 | 1080p / wide |
| Each full-resolution single-sample RGBA16F image | 15.8 / 126.6 | 1080p / wide |

On the M1, the first two entries together account for about 853 MiB in the compact depth path before the viewport-dependent targets or the application's CPU allocations. A smaller viewport alone cannot address that cost. A promising later memory experiment is offline texture compression with device capability checks, keeping normals and alpha-tested coverage under image comparison. Observe peak allocation during upload as well as steady state. Separate CPU and GPU payloads still compete for the same physical memory on Apple silicon.

## Changes and experiments

- **Dispatch.** Reuse vertex state while its buffers and layout are unchanged. Reuse bind groups for unchanged resource views and avoid redundant draw state changes. Invalidate caches when their resources change. Reserve an 8 MiB uniform arena with a flush fallback instead of a permanent 32 MiB allocation on each side of the upload. A CPU-only replay helps isolate dispatch overhead, but frame rate claims require the browser benchmark.
- **Render passes.** Clear the whole shadow atlas once. Start a pass with a clear when the pass replaces its entire output. Preserve previous values where depth, blending or partial updates need them. Alias the lens destination with the composition image only after temporal reconstruction has consumed it. Allocate style targets on demand and store scalar volumetric output in R16F.
- **MSAA.** Resolve color into the correct destination at pass end. When water needs the opaque scene for refraction, retain the multisampled color until the water pass and provide a separate resolved source. Discard multisampled color on its last use. This reduces pass boundaries while preserving alpha-to-coverage. On the 4090 this change alone was close to timing noise. [Apple’s Metal performance session](https://developer.apple.com/videos/play/wwdc2020/10632/?time=1819) and [load and store guidance](https://developer.apple.com/documentation/metal/setting-load-and-store-actions/) explain why this path is worth testing on a tile-based GPU.
- **Depth.** Copy sample zero into R32F through a color output for single-sample readers. Directly sampling the multisampled depth attachment from each consumer was slower in the wide test. Preserve the sample convention because it affects edges, reprojection and occlusion.
- **Texture lifetimes.** Dispose the previous generated forest when the Xeno seed changes. Keep the shared Earth resources alive. A CPU replay with WebGPU resource accounting and the sequence Earth → 1 → 2 → 3 → 4 → 1 → Earth reduced the final live buffer payload from 381.6 to 102.8 MiB. This is a lifetime test using a simulated device.
- **Packed HDR experiment.** RG11B10 has no alpha and fewer mantissa bits, especially in blue. The [WebGPU render pipeline validation rules](https://gpuweb.github.io/gpuweb/#validating-gpurenderpipelinedescriptor) require an alpha-capable first color target for alpha-to-coverage. Keep alpha coverage on a write-masked disposable target and RGB on the packed target when testing that format. The format requires renderability support. A [transient attachment](https://developer.chrome.com/blog/new-in-webgpu-146) can allow the driver to avoid allocating backing memory. Initial tests found a small systematic darkening. See the rounding and resolve measurements below.
- **Reflections.** A GPU probe records which reflection tiles are sampled by the current water shader, including projected displacement. Expand the tile mask for bilinear filtering and mip footprints. Write near depth for unused tiles before the mirrored draw. This avoids GPU readback and stale visibility while moving the camera. Keep the mask and water sample in sync when editing the water shader.

### Isolated 4090 experiments

Times are arithmetic means of per-camera median wall-clock milliseconds from five alternating rounds. Depth and packed HDR used boot, winter and summer with 16 frames per round. Reflection used those views plus north pond, bank rain and ice with 12 frames per round. Each row has its own reference build. These deltas cannot be added together.

| Experiment | Output | Reference (ms) | Candidate (ms) |
| --- | --- | ---: | ---: |
| Resolve depth to R32F | 7680 × 2160 | 31.45 | 31.04 |
| Multisampled depth in every consumer | 7680 × 2160 | 31.40 | 31.72 |
| Packed HDR in reflection, GI pyramid and scene | 7680 × 2160 | 31.93 | 29.72 |
| Reflection tile demand | 1920 × 1080 | 9.73 | 9.76 |
| Reflection tile demand | 7680 × 2160 | 31.22 | 30.68 |

The initial reflection probe matched all 12 captures byte for byte. Recheck after edits to the water projection, roughness mip, ripples, banks or sample count. Packed targets need dark gradients, highlights, snow, slow camera motion and temporal history tested separately.

## Follow-up experiments in the expanded meadow

The next set used five alternating rounds of 14 frames on the 4090, except for the corrected packed-color run at 12 frames. The table reports means of per-view medians. The narrow three-camera subset consists of boot, winter and summer. The water suite adds north pond, bank rain and ice. Each experiment uses its own reference, and different development builds include nearby work.

| Change | Cameras | Output | Reference (ms) | Candidate (ms) |
| --- | --- | --- | ---: | ---: |
| Parallel shadow tile reduction | Three | Wide | 28.51 | 27.11 |
| Depth16 atlas with adjusted polygon offset | Six standard | 1080p | 8.77 | 8.58 |
| Depth16 atlas with adjusted polygon offset | Six standard | Wide | 25.23 | 24.40 |
| Fewer varyings in depth and coverage shaders | Three | 1080p | 8.47 | 8.51 |
| Fewer varyings in depth and coverage shaders | Three | Wide | 26.14 | 25.61 |
| Depth shader changes plus precomputed shadow kernel | Six standard | 1080p | 8.72 | 8.31 |
| Depth shader changes plus precomputed shadow kernel | Six standard | Wide | 24.63 | 23.47 |
| Reflection probe after opaque depth | Six water checks | Wide | 26.84 | 25.90 |
| Rounded packed HDR with explicit color average | Three | Wide | 27.22 | 25.51 |

### Shadow filtering and depth

The two fixed world-space projections still use 8192 × 8192 samples each on the test adapter. [Metal depth16Unorm](https://developer.apple.com/documentation/metal/mtlpixelformat/depth16unorm) stores two bytes per depth value. The orthographic depth ranges of 276 m and 364 m give 4.21 mm and 5.55 mm increments. Zeroing the constant polygon offset avoids another two increments of separation while retaining the slope-based bias. Across six 1080p captures, the largest mean luminance shift was +0.041 display steps or less, and RGB RMS error stayed below 0.25 steps. Check self-shadowing at grazing angles before relying on a new adapter.

When the viewport justifies tile bounds, a compute workgroup uses [WGSL textureGather](https://www.w3.org/TR/WGSL/#texturegather) to find one min/max pair for each 16 × 16 block. The second pass examines nine neighbouring pairs. This replaces 64 MiB of scratch image storage with 4 MiB and reduces the dilation from 144 loads per pixel to nine. The original and parallel variants matched the tested wide captures. At small sizes the filter bypasses the bounds fetch completely. The six rotated percentage-closer samples retain their original radii and angular spacing. A single sine/cosine pair rotates their precomputed offsets.

### Packed color validation

A 4096 × 4 synthetic gradient on the Lovelace adapter exposed a half-step negative bias in raw packed mantissas, plus further truncation when resolving nonidentical samples. Pre-rounding each RGB output to the nearest representable mantissa with ties to even removed the bias for constant samples. Averaging all four samples in float before rounding the result removed most remaining error. The [Microsoft packing example](https://github.com/microsoft/DirectX-Graphics-Samples/blob/master/MiniEngine/Core/Shaders/PixelPacking_R11G11B10.hlsli) documents the per-channel exponent and mantissa layout. The renderer keeps full precision in temporal history.

With the combined resolve, mean luminance differences at wide resolution were +0.013, −0.006 and +0.006 display steps for boot, winter and summer. RGB RMS errors were 0.288, 0.384 and 0.189. In all three images the 99th percentile absolute channel error was at most one. Individual outliers reached 63 steps. Counting pixels with any channel off by at least eight, the worst case was 2,119 of 16,588,800 pixels in winter. The largest four-connected cluster was seven pixels. Include motion and edge checks when reviewing this approximation.

### Pipeline selection and testing

The renderer reevaluates the threshold of 7.4 million drawing-buffer pixels whenever it allocates targets. Larger WebGPU targets use the deferred reflection probe and, when supported, compact RGB in the scene, reflection and GI pyramid. Smaller views retain RGBA16F scene targets and the conventional reflection pass. Use `--vars '{"__packed":0,"__waterDemand":0}'` for a full-precision wide control, or `--vars '{"__packed":7,"__waterDemand":1}'` to force both paths at 1080p. Packed bits 1, 2 and 4 control reflection, GI color and multisampled scene respectively. Set `__d16` to zero before startup for the original shadow depth format.

The generated water probe runs against the opaque multisample depth as a read-only attachment. Its conservative comparison keeps any pixel where at least one opaque sample might leave water visible. It computes the same projected UV as the water shader and covers neighbouring 32-pixel reflection tiles for filtering. All six wide test captures in this trial were byte-identical. The shader generator validates the probe bindings and extra packed entry points with Naga. Run `npm run wgsl` after GLSL changes.

## Final terrain, shadow and resolve trials

These isolated RTX 4090 comparisons used the expanded meadow. The numbers are means of per-camera median frame times, with a separate baseline for each experiment. The trial builds changed between rows, so the improvements do not add up to a final frame rate.

| Trial | Output | Views | Rounds × frames | Reference (ms) | Candidate (ms) |
| --- | --- | ---: | ---: | ---: | ---: |
| 21 Terrain filtering | Wide | 4 | 7 × 20 | 23.41 | 22.08 |
| 22 Shadow leaf specialization | 1080p | 4 | 5 × 12 | 9.31 | 8.82 |
| 22 Shadow leaf specialization | Wide | 4 | 5 × 12 | 22.79 | 22.39 |
| 25 Solid depth prepass | 1080p | 4 | 6 × 12 | 7.93 | 7.79 |
| 25 Solid depth prepass | Wide | 4 | 6 × 12 | 20.29 | 19.63 |
| 28 Resolve only water tiles | Wide | 6 | 5 × 15 | 18.22 | 17.79 |

**Terrain.** The texture footprint keeps its longest axis and gradually widens the short axis to limit anisotropy to 4×. Filtering is unchanged within five metres and the limit takes full effect at 18 metres. In the boot, high, far and winter views, RGB RMS error stayed below 0.23 display steps. The largest connected region with any channel differing by eight or more steps was five pixels. Use `--vars '{"__terrainAF":[0,5,18,1]}'` for an uncapped control. Check low camera angles and moving foreground textures on the Mac.

**Depth.** The leaf shadow pass can apply its 0.5 opacity threshold directly because dividing by a positive edge width leaves the sign unchanged. It retains the same filtered opacity and distance compensation. All eight images matched exactly across boot, high, far and summer. Drawing solid depth before material evaluation reduced hidden shading in boot, far, winter and summer. For this trial the worst RGB RMS error across eight images was 0.044 steps. The resulting shader pair uses invariant vertex positions to keep depth comparisons stable. Set `__dbg.noSolidDepth` to disable just the extra depth pass. Test this setting on the M1 because tile-based GPUs may already eliminate some hidden fragments.

**Water.** The wide compact path keeps the opaque resolve outside 64 × 64 tiles where water might have changed the image. The six water views matched byte for byte. Use `--vars '{"__waterTiles":0}'` to compare with a full second resolve. A separate attempt to avoid the particle color copy cost another 127 MiB at wide resolution and saved less than 0.1 ms, so it was dropped.

**Shadow quality.** Trial 29 kept six filtered samples and varied their angle and radial phase across the 16-frame temporal sequence. Static filtering remains available via `__dbg.noShadowJitter` and applies when history is unavailable. On a 432 × 448 patch of snow centred at (305, 478) in the 1080p fresh view, the 99th percentile of absolute luminance residual against a Gaussian blur (σ = 1.25 pixels) fell from 14.01 to 6.52 display steps. This measures the reduction in visible stippling in that crop. Inspect fine shadows in motion independently.

## Base M1 acceptance procedure

1. Confirm the hardware adapter, browser version, validation errors, requested limits and actual shadow and drawing-buffer sizes. Verify the pixel dimensions after Retina scaling. Two 8192 × 8192 shadow cascades require a maximum texture dimension of at least 16384. Treat software fallback and altered quality as separate results. At 1080p the default scene uses RGBA16F without requiring the optional packed HDR format.
2. Use 1920 × 1080 drawing-buffer pixels, render scale 1, fixed simulation inputs and matching antialiasing. Record paired static runs for the six standard cameras, then motion trials with frame pacing and a bounded GPU queue. Include rain, ice and the expanded meadow. A steady 60 Hz display can hide a slow GPU queue.
3. Repeat while plugged in after thermal warmup. Record frame-time distributions, sustained throughput, Activity Monitor memory pressure and swap changes over a long run, including resize, scene switches and Xeno seed changes. Browser app memory and WebGPU allocation counts answer different questions.
4. Check reference images, motion stability, water boundaries, foliage silhouettes, shadows, dark gradients and color bias. Flag any quality tradeoff separately from an equal-fidelity optimization. A faster result on the 4090 does not establish M1 throughput.
