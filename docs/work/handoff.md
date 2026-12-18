# Meadow handoff to the base M1

18 December 2026 · Source snapshot based on `fa4f2da`

The next hardware check is 1920 × 1080 on an 8 GB M1 MacBook. Use native Node 24 and Google Chrome. Run `npm ci` once, then `npm run bench:m1`. The [benchmark guide](../../tools/bench/README.md) explains how to read the results and repeat the test. No measurements on Apple hardware have been made.

## What changed

The [branch motion follow-up](branch-motion.md) describes the updated wind response, leaf stability and measurements after the original handoff.

- The irregular clearing scales in both axes by √2. The nominal radius grew from 29 to 41 m, doubling its area. The stream, pond, paths and close landscape features retain their world positions.
- [Water and dusk](lighting.md) covers the incoming and outgoing current, ripples, shallow bed, 36 riffle stones and downstream wakes, reflected light, and late-afternoon illumination under tree cover.
- [Trees](geometry.md) covers curved twigs, smoother bark geometry, finer birch outlines and distant foliage. The [oak and pine scans](../../public/bark/README.md) are included locally.
- [Ground and ice](terrain.md) covers rain, thatch, stones, shoreline contact, snow settling, and the thin layer of snow over frozen water.
- [Rendering inventory](algorithm-index.md) and [GPU tests](gpu.md) cover the reference costs and individual changes. The interactive build tries WebGPU first, with a WebGL2 fallback. Full desktop density and four-sample antialiasing stay enabled on the tested RTX device. View-dependent work includes foliage, terrain layers, shadow bounds and reflection sampling. The final woodland atlas stores two normal components in its second image, saving 25 MiB with identical captures across six views at both resolutions.

### Airborne leaves and snow

Nearby deciduous shoots share wind impulses in roughly 80 cm regions. Some leaves still detach individually. [The release clock](../../src/sim/climate.js) matches the same seasonal loss curve the trees use, so another gust can strip new leaves without accelerating the ones already in flight. [The leaf shader](../../src/gl/shaders/leaf.vs.glsl) separates their lift, side slip, tumbling, landing and resting phases. Frustum checks keep drift from just outside the frame visible. Near-bank floating leaves sample the same silhouettes as the trees. These are procedural approximations inspired by [falling plate experiments](https://dragonfly.tam.cornell.edu/publications/S002211200500594Xa.pdf).

[Wind displacement](../../src/sim/airflow.js) accumulates over time. Snow moves through a world-space volume with eddies shared between neighbours and individual settling speeds. [Particle shading](../../src/gl/shaders/part.fs.glsl) uses local sky light, cloud and canopy shadows, depth, fog and softer contact with solid objects. The [snow turbulence study](https://arxiv.org/abs/2006.09502) informed this treatment. No fluid solver is involved. The settled snow field moves water mass when drifting and compacting.

In a fixed-seed sample of 395,179 leaf slots, 321,438 fell within 750 ms of their group's date, in groups of at least three. The shore checks found downstream travel at all 772 sampled channel points, wakes downstream of all 36 stones and 838 reed bases in contact with the bank. Repeat these checks with `npm test`.

## Measurements and limits

The RTX 4090 ran Linux and Chrome 159. These headless samples measure browser throughput. They do not establish the frame rate of a physical monitor.

| Motion route | Final 1080p fps | Final 1080p 95th percentile, ms | Earlier 7680 × 2160 fps |
| --- | ---: | ---: | ---: |
| Woods | 145.9 | 8.7 | 59.0 |
| Turn | 155.5 | 8.6 | 61.5 |
| Pond | 105.1 | 14.1 | 50.4 |
| Sunset | 105.5 | 13.5 | 52.2 |
| Gale | 109.0 | 14.6 | 68.2 |
| Thaw | 139.9 | 10.8 | 58.9 |

The 1080p column uses 300 frames per route and 60 simulation steps per second. The earlier wide run used 210 frames, 90 steps per second and GPU timestamps, before the last art and snow fixes. The 90 fps wide goal remains unmet. The two columns have different pacing and are not a resolution scaling test. Performance experiments stopped at the requested handoff.

For a matched static comparison earlier in development, the six-view reference averaged 13.53 ms at 1080p and 32.45 ms wide. The first integrated version averaged 7.66 ms and 21.03 ms respectively in the same paired run. These are fixed-camera batch figures. Later changes include the wind and snow revisions.

The startup and fallback checks cover resizes, WebGPU unavailable, shader rejection, styles, time jumps and planting persistence. Linux headless Vulkan can omit WebGPU content from compositor screenshots. The startup test reads back the frame directly in that configuration. A separate windowed check on a virtual display showed the scene before and after resizing.

A faint seam remains where distant ice meets the bank in a close view, and some bank shadows have fine dots. Memory pressure and extended thermal behaviour still need measurement on the Mac. The 4090 tests use neither a simulated M1 nor a proxy score.

