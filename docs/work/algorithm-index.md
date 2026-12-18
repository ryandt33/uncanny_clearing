# Meadow renderer inventory and 4090 reference

18 December 2026 · [Work dossier](../performance-and-fidelity-dossier.md) · [GPU resource accounting](gpu.md) · [Geometry](geometry.md)

## Reference method

The pinned WebGPU source is revision `fa4f2da`. The WebGL2 control additionally corrects the original uniform setter mismatch in [programs.js](../../src/gl/programs.js). The environment was Linux, Chrome 159.0.8154.107, RTX 4090 with driver 580.196.07, an advertised power limit of 450 W and a headless Vulkan browser. Runs used Realism, full density, 1.15 detail, native internal dimensions, 4× MSAA and 16 warm-up frames. Local artifact directories under `.bench/audit` are excluded from source control.

Each reference time below is a median of five synchronized 16-frame batches. Browser startup, screenshot copies and image encoding occur separately. The mean weights each [camera](../../tools/bench/v6.json) equally. Neither a driver utilization reading nor a single static batch can establish sustained presentation.

| View | WebGL2 1080p | WebGPU 1080p | WebGL2 7680×2160 | WebGPU 7680×2160 |
| --- | ---: | ---: | ---: | ---: |
| Opening | 13.62 | 12.92 | 33.52 | 33.88 |
| High | 15.86 | 15.05 | 35.36 | 35.81 |
| Far | 16.47 | 15.18 | 33.56 | 31.47 |
| Winter | 13.38 | 12.96 | 36.09 | 33.86 |
| Pine | 9.98 | 10.04 | 20.94 | 20.36 |
| Summer | 16.33 | 15.81 | 31.50 | 32.67 |
| **Mean ms** | **14.27** | **13.66** | **31.83** | **31.34** |

## Where the original frame went

The [pass profiler](../../tools/bench/prof.mjs) measures GPU timestamps for 30 frames per view and tracks an exponential moving average. Each row reports the mean of the six resulting values in milliseconds. Markers can split a pass and add load/store overhead. CPU encoding and the final queue drain are outside these numbers. The original renderer's triangle counters omit several draw paths including terrain and billboards. The last column is the count reported by those counters in millions at 1080p and at 7680×2160, respectively. A dash denotes unavailable data.

| Section | GL 1080 | GPU 1080 | GL wide | GPU wide | Triangles M |
| --- | ---: | ---: | ---: | ---: | ---: |
| Shadows | 2.42 | 2.96 | 2.35 | 3.04 | 8.67 / 8.67 |
| Shadow bounds and mirror | 1.09 | 1.83 | 2.30 | 3.20 | 1.18 / 1.37 |
| Meadow trees | 2.56 | 2.59 | 6.31 | 6.38 | 15.17 / 20.06 |
| Grass and flowers | 0.79 | 0.68 | 1.37 | 1.21 | 3.15 / 4.11 |
| Ferns and plants | 0.84 | 0.83 | 1.54 | 1.65 | 13.66 / 18.39 |
| Terrain and solid props | 0.44 | 0.46 | 3.15 | 3.30 | — |
| Pebbles | 0.39 | 0.39 | 0.76 | 0.72 | 2.54 / 4.73 |
| Forest edge | 1.61 | 1.43 | 3.41 | 3.38 | 13.14 / 18.88 |
| Distant woodland | 0.15 | 0.15 | 0.90 | 0.90 | — |
| Sky and water | 0.12 | 0.15 | 0.68 | 0.86 | — |
| Resolve and indirect light | 0.35 | 0.34 | 2.84 | 2.77 | — |
| Volume | 0.11 | 0.09 | 0.72 | 0.56 | — |
| Composite and TAA | 0.09 | 0.10 | 0.89 | 0.92 | — |
| Particles | 0.01 | 0.01 | 0.06 | 0.01 | — |
| Bloom and output | 0.07 | 0.09 | 0.51 | 0.47 | — |
| Other | 0.00 | 0.19 | 0.00 | 0.19 | — |
| **Total** | **11.04** | **12.27** | **27.78** | **29.58** | **57.51 / 76.21** |

A separate three-camera size sweep on WebGPU took 10.66 ms at 960×540, 13.41 ms at 1080p, 20.54 ms at 3840×2160, and 34.25 ms at the wider target. Shrinking the pixel count by 75% at 1080p only recovered 2.75 ms. The fixed shadow map and dense vegetation explain much of that floor. At 7680×2160 the field of view also changes, so extrapolating solely from pixel count is misleading.

In the live reference replay, CPU work alone had medians of 4.8–9.6 ms on the six routes. The 150-frame instrumented screen-time proxy had 95th percentiles of 13.7–19.2 ms. Splitting the frame into timers can perturb the result. Use the untimed GPU query option for ordinary throughput runs and repeat with `--timers` to diagnose the GPU share.
