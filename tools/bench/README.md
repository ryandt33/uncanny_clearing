# Meadow benchmark guide

## First run on the 8 GB M1

Use native Apple silicon Node 24 and a local installation of Google Chrome. The lockfile includes the macOS ARM packages. From the extracted project folder run the following commands.

```sh
npm ci
npm run bench:m1
```

No separate server, shader compiler or browser download is needed. For a nonstandard Chrome install set the environment variable `CHROME` to its executable path. The runner binds only to localhost, opens a temporary Chrome profile, closes it when finished and prints paths to `index.html` and `results.json` under `.bench/m1/<timestamp>/`. Open the HTML locally. Keep the JSON for comparisons. A run without `complete: true` in the JSON was interrupted.

Use AC power with Low Power Mode off for a repeatable baseline. Close other copies of Meadow. On an 8 GB machine watch Activity Monitor's Memory Pressure and Swap Used. The report records browser, adapter, dimensions, shadow limits, timing samples and available power settings. An unexpected rendering backend, a software adapter or a change to internal resolution fails the run.

Six 300-frame routes cover the woods, a camera turn, a pond approach, low sun, a gale and the thaw. Each starts with 16 untimed frames. The runner fixes simulation steps at 1/60 s, checks physical 1920 × 1080 even on Retina, sets full desktop density and uses Realism. It limits the headless WebGPU queue to two frames. Report each route separately. Look at the 95th percentile, missed frames and longest slow streak alongside throughput. A 60 fps frame budget is 16.67 ms. Browser timing alone cannot prove display scanout or sustained thermal behaviour.

Optional checks after the first run follow.

```sh
npm run bench:m1 -- --visible
npm run bench:m1 -- --seconds 1200
npm run bench:m1 -- --backend gl
npm run bench:m1 -- --timers --cases pond,gale
```

Visible mode uses normal browser pacing. Compare against its own baseline. The endurance run repeats the six routes in full until at least 1,200 seconds have elapsed. The WebGL2 run uses a separate backend. Optional GPU timestamps require device support. Start with the plain command to avoid instrumenting the first measurement.

## Retina and fast years

The original benchmark defaults to Ultra. Choose a preset and target size explicitly to reproduce the MacBook display test. The first command measures the six camera routes. The next two each traverse one simulated year facing the pond in a mature forest, starting with automatic weather. Change the frame count in proportion to the target simulation rate if you change `--fps`.

```sh
npm run bench:m1 -- --quality performance --sizes 3024x1964 --fps 30
npm run bench:m1 -- --quality performance --sizes 3024x1964 --fps 30 --views years --cases y15 --frames 450
npm run bench:m1 -- --quality performance --sizes 3024x1964 --fps 30 --views years --cases y4 --frames 120
```

The `years` views also include `y60`, `y180` and `y600`. Each case uses the same camera. At 30 simulation steps per second the frame budget is 33.33 ms. Report throughput and frame times separately. A short run from the opening view can be faster than a full year at age 30.

## Developer checks

The [branch motion checks](../../docs/work/branch-motion.md) cover limb length, gusts and single-frame brightness reversals.

`npm test` checks release dates, clustered leaves, wind integration, downstream flow, stone wakes, reed contact and tree geometry. `npm run lint` and `npm run build` check the working tree and production bundle. The following tools use `npm run dev` on port 5173 in another terminal. Pass `--url` if the address differs.

```sh
node tools/bench/suite.mjs --mode smoke --out .bench/smoke
node tools/bench/suite.mjs --mode smoke --backend gl --out .bench/gl
node tools/bench/startup.mjs http://127.0.0.1:5173/ .bench/startup
node tools/bench/suite.mjs --views weather --images --out .bench/weather
node tools/bench/suite.mjs --views settled --images --out .bench/snow
node tools/bench/drifts.mjs http://127.0.0.1:5173/ .bench/drifts
node tools/bench/suite.mjs --mode motion --views routes --frames 300 --fps 90 --sizes 7680x2160 --out .bench/wide
node tools/bench/suite.mjs --mode profile --views v6 --out .bench/passes
node tools/bench/suite.mjs --mode memory --views v6 --out .bench/allocations
```

To compare two revisions, serve the pinned reference checkout separately on port 5174. Use the same device, browser, settings and cameras. Paired runs keep both scenes resident. Avoid two full scenes on a memory-constrained machine.

```sh
node tools/bench/suite.mjs --ref http://127.0.0.1:5174/ --sizes 1920x1080,7680x2160 --views v6 --images --cold --rounds 7 --frames 20 --out .bench/paired
```

- The default static mode alternates the client order between rounds. Read the median elapsed time per frame for a batch and the median paired difference. These measure fixed-view throughput. Use motion mode for animation.
- `--cold` reloads between views to isolate histories. `--reverse` checks order sensitivity. `--views` accepts a camera file, and `--cases` selects a comma-separated subset. `--vars` accepts JSON initialization flags for the candidate.
- `--images` saves PNGs outside timed batches. Click a paired view in the report and move the divider. Motion mode records evenly spaced frames after timing. `--sequence` saves every frame as JPEG, or PNG with `--images`. Allow extra disk space.
- Per-pass timestamps can split passes and change scheduling. Memory mode counts logical application allocations. It cannot report macOS memory pressure, driver allocations or compression.
- The Linux headless flags select Vulkan locally. macOS uses Chrome's native graphics selection. The suite rejects software adapters for hardware runs.

