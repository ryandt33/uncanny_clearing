# Branch motion and leaf stability

18 December 2026 · Comparison against `1099ec2`

## Why the branches looked elastic

The original vertex shader sampled a gust for each point on the wood. It also used the point's azimuth and position to set the phase of three fast oscillations. Two ends of a short piece of wood could be moving in opposite directions. Changing the wind direction moved the gust texture by an amount proportional to the entire elapsed time.

[James measured a silver maple](https://joa.isa-arbor.com/request.asp?ArticleID=3318&JournalID=1&Type=2) with a common dominant frequency around 0.33 Hz in its trunk and large limbs. [Tadrist and colleagues](https://pmc.ncbi.nlm.nih.gov/articles/PMC6000177/) separated individual leaf flutter from the larger branch motion that becomes more prominent in stronger wind. [Zioma’s GPU animation chapter](https://developer.nvidia.com/gpugems/gpugems3/part-i-geometry/chapter-6-gpu-generated-procedural-wind-animations-trees) describes moving branches about their attachment points. The measurements inform the relative motion here. The coefficients are artistic choices for this meadow.

## What moves

- [Tree growth](../../src/world/branchWind.js) records the fork where each primary limb leaves the main stem. Side branches and shoots inherit that fork. Quantized coordinates, a thickness-dependent response and a twist variation add four bytes to each tube vertex and each shoot. The same data survives conversion to distant strips, thinning, and visibility filtering.
- [Tree wind](../../src/sim/treeWind.js) evaluates the steady response of two damped modes to travelling gusts. Height, species proportions, foliage and seed vary the response. A shared clock allows deterministic scrubbing. Each visible tree reuses the same pose in shadows, the reflection, depth and colour.
- [The vertex transform](../../src/gl/shaders/scene.glsl) bends the trunk, follows its tangent and rotates each limb around its own fork. Descendants move as a unit. [Fine shoots and leaves](../../src/gl/shaders/leaf.vs.glsl) turn about their local bases. This approximates tree mechanics. It does not simulate stress at every joint.
- The first pass made the wood too quiet. The revision increases branch travel in ordinary breezes, shifts more motion into the slower limb response and reduces quick blade rotation. Leaves choose their lit side before flutter. The temporal filter now reads the previous unjittered image at the reconstructed pixel position. Previously, a stationary camera shifted the history sample again, especially visible where leaves meet the sky.

## Verification on the RTX 4090

The [vertex test](../../tools/bench/branch-motion.mjs) samples the production WebGL vertex shader at 80 instants over eight seconds at wind strength 1.5. It measures the peak absolute change in length of mature side segments at least 3 cm long. The old and new shaders use identical centre lines. The extreme values below exclude the deformable main axis.

| Species | Segments | Original 95th percentile | Revised 95th percentile | Revised peak movement from rest |
| --- | ---: | ---: | ---: | ---: |
| Oak | 5,266 | 11.38% | 0.00029% | 19.4 cm |
| Birch | 1,801 | 8.02% | 0.00030% | 42.8 cm |
| Pine | 1,476 | 6.38% | 0.00029% | 61.8 cm |

The following comparison uses the first branch pass and the final revision. Each fixed camera ran for five seconds at 40 simulation steps per second at 1280 × 720. A reversal counts a pixel that brightens then darkens, or vice versa, by at least 11 of 255 levels on both sides of a single frame. The table gives the median fraction of pixels over 188 measured frames per view. JPEG encoding, passing edges and rain contribute, so these are scene-specific indicators of shimmer.

| View | First pass | Revised |
| --- | ---: | ---: |
| Bare oak | 4.074% | 0.171% |
| Oak in a storm | 2.862% | 1.231% |
| Birch | 2.326% | 0.135% |
| Pine | 2.471% | 0.191% |
| Oak foliage | 1.869% | 0.072% |

At 1920 × 1080 on the 4090, five paired rounds of 14 frames per fixed view averaged 6.33 ms before this work and 6.34 ms in the final revision. Treat this difference as within measurement noise. Both WebGPU and WebGL2 passed the style, time and planting checks. The M1 remains untested.

## Repeat the checks

Run `npm test` for the hierarchy, buffer layout and clock tests. With `npm run dev` on port 5173, run the following from the project root.

```sh
node tools/bench/branch-motion.mjs
node tools/bench/suite.mjs --mode motion --views wind --sequence --frames 200 --fps 40 --sizes 1280x720 --out .bench/wind
python3 tools/bench/flicker.py .bench/wind/motion/1280x720
```

The Python measurement needs NumPy and Pillow. To compare the original vertex transform, supply the development URL and a second argument pointing to the reference checkout's `src/gl/shaders` directory. Keep the current development server for both shaders.

