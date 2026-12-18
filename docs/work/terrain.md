# Terrain material experiments

## Index and cost

[Ground maps](../../src/world/groundMaps.js) builds static 1024² grass, soil, variation, height and snow-catch data over 160 m. [The field renderer](../../src/gl/field.js) advances snow and fallen-leaf history. [The terrain mesh](../../src/world/solid.js) shares a buffer with rocks, reeds, pads and logs. [The vertex shader](../../src/gl/shaders/solid.vs.glsl) lifts snow beyond 3 cm. [The material shader](../../src/gl/shaders/solid.fs.glsl) samples the local slope and two scales of curvature, mixes stamped soil, thatch, mineral and litter layers and shades them under the same sky and shadows as the props.

The original terrain branch sampled height and snow at the centre, four points 17 cm away, and four points 75 cm away. That is 18 bilinear samples before reading the material layers. Multiple layers take two anisotropically filtered samples at shifted coordinates to conceal repetition. A driver can issue many physical taps for one such shader instruction at a grazing angle.

The table gives isolated `solid` GPU timestamp intervals in milliseconds on the RTX 4090 at 7680 × 2160. The original 29 m layout at `fa4f2da` is the reference. Each experiment starts from that version. Shared GPU clocks, changes in adjacent pass timings and timestamp boundaries introduce variation. These numbers are directional, particularly for changes below a few tenths of a millisecond. The integrated benchmark determines the overall improvement.

| Camera | Reference | Separate terrain and prop programs | 4× filtering diagnostic | Local layer selection |
| --- | ---: | ---: | ---: | ---: |
| Boot | 4.93 | 5.72 | 2.99 | 4.83 |
| High | 3.98 | 4.37 | 4.07 | 3.68 |
| Far | 2.15 | 2.30 | 1.18 | 1.93 |
| Winter | 5.55 | 6.18 | 3.90 | 4.45 |
| Pine | 2.38 | 2.45 | 1.79 | 1.75 |
| Summer | 0.82 | 0.80 | 0.59 | 0.86 |

### Separate programs

[Apple's function specialization guidance](https://developer.apple.com/documentation/metal/using-function-specialization-to-build-pipeline-variants?language=objc) motivates removing irrelevant material paths at compile time. The trial compiled independent ground and prop programs for the direct and mirror views, then drew props first. The existing shared index buffer exposed the split directly. Both boot and winter slowed. Keep the single draw. This measures one WebGPU shader and draw arrangement on NVIDIA. Results may differ on Apple hardware.

### Filtering

A diagnostic reduced the material array anisotropy limits from 12× for colour and 8× for normals and other arrays to 4×. The large change for the low-angle boot and far views, with almost none for the higher view, is consistent with anisotropic sampling costs. This switch also changes other passes. The local selection experiment preserves the original sampler settings and carries explicit world-space pixel derivatives through nonuniform material masks. [GPU Gems, High-Quality Filtering](https://developer.nvidia.com/gpugems/gpugems/part-iv-image-processing/chapter-24-high-quality-filtering) gives background on preserving the projected footprint.

### Local layer selection

- Take the nearest shifted normal alone where its blend weight is exactly one. Compute both in the central transition.
- Test the local drift depth before fetching the large curvature stencil or painting soil, moss, straw, fallen leaves and frost. At 3 cm the snow mask has reached full opacity, puddles are gone and the broad curvature factor is replaced. The narrow four-neighbour stencil still shapes the snow surface. Cavity still modulates specular reflection, so keep that lookup.
- Skip the two thatch scales where the layer weight is zero, retaining the first scale wherever frost needs it. Reuse the pebble shift across colour and normals.
- Preserve the ledger under all weather controls. A global mean has no information about the last drifts in hollows during thaw. Recheck that view and the snow-covered pond whenever changing these conditions.

The experiment adds no texture or render target. Moving the remaining neighbourhood operations to a precomputed field deserves separate timing. The ±17 cm and ±75 cm offsets land between cells on the 15.625 cm grid. Filtering a precomputed derivative field can alter the result at shorelines and deep drifts. A 1024² RGBA16F intermediate would cost 8 MiB plus its update and sampler traffic. A full material cache has the additional cost of invalidating wetness, litter and frost while preserving the much finer close-up footprint. [Chen's adaptive virtual texture system](https://media.gdcvault.com/gdc2015/presentations/Chen_Ka_AdaptiveVirtualTexture.pdf) and [GPU Gems 2, terrain clipmaps](https://developer.nvidia.com/gpugems/gpugems2/part-i-geometric-complexity/chapter-2-terrain-rendering-using-gpu-based-geometry) describe alternatives when scale and reuse justify that machinery.

## Shore contact and material detail

The original reed mesh started at the analytical terrain height. The vertex shader then clamped submerged roots to the waterline. The drawn ground is a triangulated approximation that can differ by several centimetres. In the initial 29 m clearing, the 826 reeds exposed 503 base vertices on dry banks. With full-height plants in still air, 280 of these were more than 10 mm above their triangles. Another 1,137 submerged base vertices sat more than 10 mm above the bed.

[Solid geometry](../../src/world/solid.js) now embeds each reed in the same terrain triangle used by [the stones](../../src/world/pebbles.js). Wind bend and seasonal height use the rise from that root. Both root vertices stay buried in the 29 m test and in the expanded meadow. The latter had 838 reeds with root depths of 8.6–27.4 mm. The shallow bed, damp bank and dry upper bank use different proportions of fine grit, fragments and porous soil. The close-up pass fades from 2.8 to 8 m. Static contact under the actual stones and roots uses a strip along the channel in the same R8 texture as distant stone density. Increasing the old 512² texture to 1024 × 4096 costs 3.75 MiB. A 2048-row fallback costs 1.75 MiB extra. The first 512² texels still store the original density field.

The first bank experiment had conspicuous repeated grit. The second restricted it to smaller deposits. A third fixed standing water appearing on slopes as a continuous dark contour. Puddles now require a level surface, with a softer edge and less darkening on already wet ground. The [wet surfaces study by Sébastien Lagarde](https://seblagarde.wordpress.com/2013/04/14/water-drop-3b-physically-based-wet-surfaces/) explains the differing response of porous materials, water films and puddles. The eight dry controls were pixel-identical between the second and third experiments.

Reproduce the checks with the app running locally. The CPU test uses Node 22.15 or newer. It also checks downstream flow, wakes and the density map at both supported texture heights.

```sh
node tools/bench/check-shore.mjs
node tools/bench/stream.mjs http://127.0.0.1:5173 .bench/banks banks gpu
```

## Settled snow

[Hudson and colleagues measured snow reflectance](https://agupubs.onlinelibrary.wiley.com/doi/10.1029/2006JD007290) across a range of sun and viewing angles. Natural roughness reduced directional variation. This renderer uses a diffuse approximation with modest directional shading on drifts. It does not attempt to reproduce a particular snow sample. [Zirr and Kaplanyan's work on multiscale materials](https://research.nvidia.com/sites/default/files/pubs/2016-02_Real-time-Rendering-of/ZirrKaplanyan_MultiscaleI3D2016.pdf) motivates accounting for the pixel footprint as individual facets become unresolved.

- A fully covered ground pixel skips the soil, thatch and pebble material layers, near-bank detail and the wet surface reflection. Coverage follows the depth at that location. Snow in a hollow can outlast the average cover.
- Crystal highlights previously filled 5.3 mm square cells at high intensity. Rounded spots now have a much smaller area and fade at a pixel footprint of roughly 5 mm. In the original close bank view at 1280 × 720, the count of pixels above 247 in every colour channel fell from 119 to zero.
- Two spare channels of the existing normal texture's noise layer store filtered grain. The initial experiment reused bark detail and left a directional fibre pattern. Grain now has its own orientation and requires no extra texture allocation.
- The visible fraction of wet rock, bark, grass and leaves controls the remaining surface reflection. Snow on ledges softens the normal of the material below. Thin caps on the ground and ice share a tint based on depth, density and litter. The same snow coverage suppresses both the reflected light and the floating leaves frozen in the ice.

The table reports GPU **solid pass** milliseconds on the RTX 4090, WebGPU, 1280 × 720. The matched control already included the bank and crystal fixes. These are single diagnostic runs with the same clearing and shaders outside the experiment. The combined renderer has additional changes, including a shared sky visibility sample and a new distant terrain filter. Retest the combined build separately.

| View | Control | First powder test | Filtered grain |
| --- | ---: | ---: | ---: |
| Winter | 0.401 | 0.294 | 0.277 |
| Pine | 0.321 | 0.223 | 0.226 |
| Bank snow | 0.302 | 0.165 | 0.164 |
| Ice | 0.168 | 0.112 | 0.119 |
| Thaw grass | 0.461 | 0.325 | 0.313 |
| Boot | 0.313 | 0.294 | 0.291 |
| Dry grass | 0.087 | 0.089 | 0.089 |

The dry grass and frost images matched the control. Boot differed by 0.018 code values on average after two additional partial-cover views were inserted ahead of it. No boot pixel changed by more than five code values per channel. Inspect the partial-cover and first-snow views for the boundary between ice, open water, soil and drifts. Some fine repeating dots in soft shadow remain visible under the close pine.

```sh
node tools/bench/suite.mjs --mode profile --images --sizes 1280x720 --views settled --out .bench/snow
```

## Drift shape and conservation

The ground simulation formerly moved snow by volume and valued incoming material at a fixed density. Removing 1 cm of new snow at density 0.10 took away 1 mm of water. Crediting that same depth at density 0.30 could add 3 mm before sublimation. Uphill and downhill sides of the slope exchange also used different densities. Another source of pointed cones was adding the height of an obstacle on top of the snow that had already collected around it.

[Wind transport](../../src/gl/shaders/fldq.fs.glsl) now sends water equivalent through the existing two-channel flux texture. [The receiving cell](../../src/gl/shaders/fldw.fs.glsl) accounts for the donor volume, the existing 6% loss in transit and the recipient packing density separately. Downhill exchanges carry both depth and donor mass. A budget of at most 60% to wind and 5% to each of eight neighbours prevents overspending in a gust. The outer boundary admits no artificial inflow. On ice the snow rests on the frozen surface. An obstacle shelters snow only up to its height above the ground, and bare trunks cast a narrower wake than low evergreen branches. Gentle movement down slopes rounds the shoulders of deep drifts. Its rate scales with simulated time divided by the number of transport steps.

The [snow transport review in The Cryosphere](https://tc.copernicus.org/articles/18/1287/2024/) describes erosion and redeposition in exposed and sheltered areas. [Wind-tunnel measurements of snow after transport](https://tc.copernicus.org/articles/18/3633/2024/) document packing changes. The rates used here are artistic approximations. A synthetic 128² periodic grid used a reproducible random density field, a mound, one obstacle and prescribed wind. After 40 hops the old transport added 33.85% to the initial water amount after accounting for sublimation. The revised equations balanced to less than 0.000001% in a double-precision CPU calculation. This checks the arithmetic separately from the rendered simulation, which can also lose snow to thaw, open water and the outer boundary.

The [drift capture](../../tools/bench/drifts.mjs) reads depth, density and elevation from the renderer over the central 80 × 80 m. A sharp crest here means a point at least 4 cm above the mean of its four neighbours on the 15.625 cm grid, on land with more than 4 cm of snow. The first revised run corrected transfer and obstacle heights. The second refined bare-trunk shelter and downhill redistribution.

| View | Initial crests | First revision | Second revision | Initial → revised mean depth | Initial → revised maximum |
| --- | ---: | ---: | ---: | ---: | ---: |
| First snow | 2,329 | 254 | 58 | 27.9 → 14.5 cm | 2.07 → 1.14 m |
| Winter | 1,773 | 44 | 14 | 23.6 → 10.7 cm | 1.75 → 0.96 m |
| Ice | 1,973 | 266 | 86 | 27.9 → 14.5 cm | 1.95 → 1.12 m |
| Partial thaw | 2,393 | 13 | 2 | 23.7 → 6.5 cm | 2.27 → 0.95 m |
| First thin cap | 0 | 0 | 0 | 2.25 → 2.25 cm | 6.58 → 6.60 cm |

Snow now uncovers some grass and stones sooner. This can increase the amount of geometry rendered in a winter view. The simulation uses the existing textures and runs when the field advances. The capture includes readbacks and is separate from frame timings.

```sh
node tools/bench/drifts.mjs http://127.0.0.1:5173 .bench/drifts
```

## Caching terrain slope and curvature

An experimental pass calculated 17 cm slopes, 75 cm curvature and snow derivatives once for the 1024² grid. It skipped the update while the season was paused. This added an 8 MiB RGBA16F texture. At 7680 × 2160 the boot solid pass changed from 2.332 to 2.289 ms and the high view from 2.776 to 2.841 ms, before the cost of refreshing the map. In the close ice view 130,424 of 921,600 pixels changed by more than 5/255 in at least one channel. Interpolating across the waterline and snow threshold changes the selected support surface. The experiment was discarded.

## Packing soil and thatch attributes

The [normal-map bake](../../src/gl/shaders/nrm.fs.glsl) stores the soil's red channel or blade tint and the layer height alongside its two tangent-space normal components. This reuses two channels of the existing arrays. [Ground shading](../../src/gl/shaders/solid.fs.glsl) reads colour, height and normal together and estimates cavity from the difference between local height and a coarser mip. The first experiment reconstructed the two other soil colour channels from red everywhere. The selected version keeps the full-colour soil texture for the first 2.5 m and blends to the fitted palette by 6 m.

The second version also checks whether a neighbouring tile could affect the blend. For the nearer shifted tile with height `h`, and blend coordinate `f` folded to 0…0.5, the neighbour contributes zero whenever `f <= 0.25 h`. Even the largest possible neighbour height of one cannot then move the adjusted weight past the first smoothstep edge. This saves samples where they have no effect.

The RTX 4090 test used WebGPU at 7680 × 2160. Numbers below are GPU milliseconds for the solid pass. The control and both packed tests use identical pre-redistribution snow and the same distance-based terrain filter. The changes overlap with improvements reported in other experiments, so their savings cannot be added together.

| View | Control | Packed | Packed with near soil and selective blending |
| --- | ---: | ---: | ---: |
| Boot | 2.332 | 1.873 | 1.833 |
| High | 2.776 | 2.339 | 2.326 |
| Far | 1.074 | 0.929 | 0.929 |
| Winter | 2.727 | 2.273 | 2.239 |
| Pine | 1.088 | 1.045 | 1.061 |
| Summer | 0.701 | 0.634 | 0.626 |

A separate set of 11 close views used the corrected drifts at 1280 × 720. Mean absolute RGB change against unpacked materials was at most 0.306 code values out of 255. The largest count of pixels changing by more than five values on any channel was 224 of 921,600 in wet bare soil. This test measures similarity. The reconstructed distant palette and filtered cavity are approximations. These timing results describe one development GPU and do not establish base M1 throughput.
