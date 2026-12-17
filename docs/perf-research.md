# Performance research spike

The goal is 60 fps (16.7 ms) at native 7680×2160 on max settings, with no render scaling and no visual loss. Each technique below is a candidate that we measure, one at a time, against the current build using the bench rig: 11 views, perceptual PSNR and SSIM against the baseline images.

## Where the time goes today

Measured at native resolution. The mean frame is 31.5 ms, and the worst view (winter) is 38.8 ms.

| Cost | ms | Notes |
|---|---|---|
| Geometry, independent of resolution | ~16 | 70–120M triangles a frame |
| ↳ conifer needles | 4.0 | |
| ↳ broadleaf leaves | 2.2 | |
| ↳ twigs | 1.4 | 6.5 in winter, mostly shadows |
| ↳ trunks | 0.8 | |
| Ground shader (pass) | 6.0 | about 50 texture reads per pixel |
| Edge woodland (pass) | 6.7 | full trees, row behind row |
| Water reflection (pass) | 3.2 | the whole scene again, at half resolution |
| MSAA depth resolve | 2.3 | WebGL offers no faster path |
| Shared lighting at native | 5.8 | `shadow()` 3.2, `amb()` 1.6, `fogc()` 1.0 |
| Post chain floor | ~5 | |

Per-pass rows overlap the geometry split, because each pass contains both geometry and shading, so the rows don't sum to the frame. The frame is limited by geometry first and per-pixel shading second.

## What WebGPU on this machine offers

Chrome 131 on the RTX 4090 (Vulkan) exposes:
- `timestamp-query`, for real per-pass GPU timing;
- `subgroups`;
- `indirect-first-instance`;
- `chromium-experimental-multi-draw-indirect`;
- `clip-distances`;
- `float32-filterable`.

It does not expose 64-bit atomics. Chrome 157–160 adds a narrower `atomic-vec2u-min-max` feature, but 131 doesn't have it. Core WebGPU has no multi-draw-indirect, so the design should use one indirect draw per mesh and treat multi-draw-indirect as an optional speed-up. ([Chrome large-scene guide](https://developer.chrome.com/docs/modern-web-guidance/guides/performance/large-scene-rendering), [Chrome 157–160](https://developer.chrome.com/blog/new-in-webgpu-157-160))

Chrome's own guidance applies here: **for many copies of one mesh, WebGPU is not faster than WebGL2.** The gain comes only from moving visibility and level-of-detail decisions onto the GPU. A straight port would not help.

## Candidates

Each entry gives the technique, the evidence for it, why it fits this scene, the expected gain, its effect on the look, and how to measure it.

"WebGL" means it can be tried in the current build without the port. Those are the cheapest to prove first.

### A. Draw only what can be seen

**1. GPU-resident scene, compute culling, indirect draws** (WebGPU)
- **Technique:** trees, shoots, grass tiles and plant patches live in GPU buffers. A compute pass culls them against the frustum and writes the draw counts.
- **Evidence:** Chrome's large-scene guide; three.js and PlayCanvas use the same pattern.
- **Fit:** CPU work today is per tree and per chunk, and the GPU idles on submission gaps. This is the foundation that #2, #3, #5 and #11 build on.
- **Expected gain:** small on its own.
- **Look:** none.
- **Measure:** frame time and CPU submit time against WebGL on the same views.

**2. Two-phase Hi-Z occlusion culling, per cluster** (WebGPU)
- **Technique:**
  1. Draw the clusters that were visible last frame.
  2. Build a depth pyramid.
  3. Test the rest against it and draw any that have newly appeared, in the same frame, so nothing pops in.
- **Evidence:** the standard method in Nanite and Unity's GPU Resident Drawer. Bevy and VTK have WebGPU implementations. Remedy culls meshlets "down to single-pixel precision" for Alan Wake 2's vegetation. ([Kruskonja](https://medium.com/@mil_kru/two-pass-occlusion-culling-4100edcad501), [Bevy PR](https://github.com/bevyengine/bevy/pull/17413), [VTK](https://www.kitware.com/webgpu-occlusion-culling-in-vtk/), [Remedy](https://gdcvault.com/play/1034310/Large-Scale-GPU-Based-Skinning))
- **Fit:** the edge woodland is drawn row behind row, and crowns hide crowns. A cluster here is a shoot (its leaves or needles), a trunk segment or a grass tile.
- **Expected gain:** unknown until measured. This is the single largest lever on the 16 ms geometry floor and the 6.7 ms edge.
- **Look:** none; a culled cluster is one that is truly hidden.
- **Measure first:** the WebGL occlusion-query hook (below) gives the per-object ceiling before any porting.

**3. Per-cluster level of detail by screen-space error** (WebGPU)
- **Technique:** thinning and mesh choice are decided per shoot cluster from its own projected size, on the GPU. Today they are decided per tree from distance on the CPU.
- **Evidence:** Nanite's cluster LOD; UE 5.7 Nanite Foliage. ([80.lv](https://80.lv/articles/get-a-glimpse-of-nanite-foliage-with-voxel-representation-in-ue5-7))
- **Fit:** a tall tree today gets one level for its whole crown, so its near side and far side get the same detail. Per-cluster choice uses the same pixel-consistent rules, applied more precisely.
- **Expected gain:** needles and leaves, which together cost 6.2 ms.
- **Look:** none at equal error; it removes the per-tree detail bands.
- **Measure:** triangles and ms per view, plus the close pine view for geometry changes.

**4. Sub-pixel needles and twigs drawn by a compute rasterizer** (WebGPU, later)
- **Technique:** triangles smaller than a pixel are rasterised in a compute shader instead of the hardware rasterizer.
- **Evidence:** Nanite is about 3× faster for pixel-sized triangles this way. Frostbite rasterises hair strands in software, and there's a WebGPU reimplementation. CuRast reports 2–12× on dense meshes. ([Bevy virtual geometry](https://jms55.github.io/posts/2024-11-14-virtual-geometry-bevy-0-15/), [Frostbite hair](https://advances.realtimerendering.com/s2019/hair_presentation_final.pdf), [frostbitten-hair-webgpu](https://github.com/Scthe/frostbitten-hair-webgpu), [CuRast](https://arxiv.org/pdf/2604.21749))
- **Fit:** needles are long and sub-pixel wide, which is the worst case for the hardware rasterizer with 4× MSAA.
- **Look:** better. Analytic coverage gives steadier thin needles than MSAA does.
- **Blocker:** it needs a 64-bit atomic min, which Chrome 131 lacks. A packed 32-bit workaround is possible.
- **Order:** last among the geometry items.

### B. Compute once, reuse everywhere

**5. Hierarchical wind: one field, springs per tree and branch, leaf flutter**
- **Technique:**
  - A compute pass updates a 2D wind field each frame: base flow, gusts travelling as fronts, and small vortices.
  - Each tree and major branch carries a spring–damper state that responds to the field.
  - Leaves and needles inherit that motion and add only a cheap local flutter.
- **Evidence:** Ghost of Tsushima: "volume over accuracy"; wind is base + noise + "vorticles"; millions of blades. Pivot Painter cascades trunk → branch → leaf. Alan Wake 2 animates about 300k vegetation bones in compute each frame. ([Rockenbeck slides](https://media.gdcvault.com/GDC+2021/Rockenbeck-Bill-Blowing+from+the+West.pdf), [Pivot Painter 2](https://dev.epicgames.com/documentation/en-us/unreal-engine/pivot-painter-tool-2.0-in-unreal-engine), [PC Gamer on AW2](https://www.pcgamer.com/remedys-plant-bone-tech-is-just-one-of-the-reasons-alan-wake-2-is-the-best-looking-videogame-of-2023/))
- **Fit:** today `sway()` and the flutter sines run per vertex. They run again for both shadow maps and the reflection, so up to four times for every vertex.
- **Look:** better and deliberately different. Gusts roll visibly across grass and crowns, and branches have inertia. Judged by eye from a clip.
- **Measure:** the per-vertex share of the cost (#6 test), then frame time.

**6. Cache static per-shoot shape; animate only the motion** (WebGL first, using transform feedback)
- **Technique:** compute each leaf's and needle's shape once, and keep it until growth moves it by a meaningful fraction of a pixel.
- **Fit:** `leaf.vs` rebuilds that shape for every vertex, every pass, every frame. That includes the spiral placement, the bit-reversed thinning rank, several `normalize`/`cross` calls, and the droop curves. The shape changes only as the tree grows, which is far slower than the frame rate.
- **Expected gain:** whatever share of the 16 ms floor is vertex math, as opposed to raster work.
- **Measure first:** a variant of `leaf.vs` with the shape math replaced by a cached buffer, timed at low resolution where the vertex cost dominates.

**7. Grass: per-blade attributes computed once, a bend field, and LOD vertex counts** (WebGL first)
- **Evidence:** Ghost of Tsushima animates over a million blades for about 2 ms on a PS4. It uses 15-vertex and 7-vertex LODs and, for short grass, one blade's vertices for several blades. ([GDC Vault](https://gdcvault.com/play/1027033/Advanced-Graphics-Summit-Procedural-Grass), [slides](https://archive.thedatadungeon.com/ghost_of_tsushima_2020/documents/gdc_2021/gdc_2021_procedural_grass_in_got.pdf))
- **Fit:** `grass.vs` runs about 10 hashes, 4 texture reads, a clump search and a loop for **every vertex**. All of it describes the blade, not the vertex, and it stays the same from frame to frame.
- **Look:** none for the cache. The bend field is part of #5.
- **Measure:** grass pass ms (2.1 native), diff against the baseline.

### C. Shade each pixel once, and cheaper

**8. Sample the MSAA depth directly instead of resolving it** (WebGPU)
- **Technique:** WebGPU can read a multisampled depth texture in a shader, so the post passes can read the samples they need.
- **Fit:** this replaces the 2.3 ms ANGLE blit.
- **Look:** none.
- **Measure:** frame time at native.

**9. Visibility buffer for foliage and grass** (WebGPU, conditional)
- **Technique:** draw triangle and instance IDs first, then shade each pixel once. Optionally, decoupled-visibility MSAA.
- **Evidence:** filmicworlds measured roughly 3–5 ms against 25 ms for 4× MSAA on dense tiny triangles. A WebGPU grass test found forward shading *faster* above 200k instances, but on Apple tile-based GPUs. ([filmicworlds](https://filmicworlds.com/blog/decoupled-visibility-multisampling/), [Cinevva part 21](https://app.cinevva.com/blog/2026-05-06-open-world-browser-part-21-visibility-buffer))
- **Fit:** `shadow()`, `amb()` and `fogc()` (5.8 ms) run for every overlapping foliage layer.
- **Look:** none.
- **Measure:** only after #2 and #3, because culling removes much of the overdraw this would save.

**10. Ambient light from the sky as 9 spherical-harmonic numbers, fog colour from a small table** (WebGL)
- **Technique:**
  - `amb()` does two filtered panorama reads per fragment, at mip levels 6 and 7. A level-2 spherical-harmonic fit of that panorama, refit when the sky repaints, gives the same diffuse light from 9 numbers.
  - `fogc()`'s sky lookup becomes a small per-frame table indexed by direction.
- **Fit:** these are the 1.6 ms and 1.0 ms items.
- **Look:** it should match. Mip 7 of the panorama is already very low frequency.
- **Measure:** the diff matters most here; check dLuma and the pond view.

**11. Ground material cache (runtime virtual texture)** (WebGL)
- **Technique:** the ground shader's material layers change only with season, snow and wetness. Bake them into a world-space texture cache around the camera, at a resolution finer than a screen pixel, and refresh it in tiles as conditions change. Lighting stays per pixel. This is the same idea as Far Cry 4's adaptive virtual texturing (cited from memory, not re-checked in this pass).
- **Fit:** the ground pass is 6.0 ms at native, with about 50 reads per pixel; a cache read is about 3.
- **Look:** none, if the texel stays under the pixel size; the "ground" view at 0.5 m sets that bar.
- **Measure:** ground pass ms, plus the diff for the ground and pond views.

### D. Shadows and the reflection

**12. Static shadow layer cached, only moving casters redrawn** (WebGL)
- **Technique:** terrain and trunk bases go into a cached depth map. Each frame that map is copied in, and only wind-moved casters are drawn over it.
- **Evidence:** Insomniac CSM scrolling, id Tech's static shadow cache. Our cascades are already fixed in the world, which these methods require. ([Insomniac](https://advances.realtimerendering.com/s2012/insomniac/Acton-CSM_Scrolling(Siggraph2012).pdf), [id Studio](https://idstudio.idsoftware.com/lighting-and-rendering/shadows))
- **Fit:**
  - The sun moves about 12° a minute at the default day speed.
  - A shadow texel is about 1.2 cm.
  - So the static layer needs a refresh only when the sun has turned far enough to shift it by a fraction of a texel: roughly every 0.1°, or every 30–40 frames.
- **Look:** none, if the refresh threshold is under a texel.
- **Measure:** the shadow pass ms (2.0), and winter, where twig shadows dominate.

**13. Shadow casters at the shadow map's own resolution** (WebGPU, alongside #3)
- **Technique:** pick each caster cluster's detail by its size in shadow texels, not by its screen distance.
- **Fit:** a 1 mm needle is a tenth of a texel. At that size a shoot's shadow is set by its silhouette, not its individual needles.
- **Look:** needs a careful check. Shadow dappling is very visible, so compare shadow-only images.
- **Measure:** winter (6.5 ms of twigs), pine.

**14. Reflection drawn at its own pixel scale, with its own culling** (WebGPU, alongside #2 and #3)
- **Technique:** the half-resolution, ripple-blurred reflection gets its own level of detail and its own occlusion culling.
- **Fit:** today it draws the whole scene again at main-view detail, for 3.2 ms.
- **Look:** none at equal pixel error.
- **Measure:** the reflect pass, pond view.

### E. Distant aggregates (most realism upside, most risk)

**15. Aggregate canopy where leaves are sub-pixel**
- **Technique:** once a cluster's leaves are each under a pixel, draw it as a filtered volume (voxel) that carries its coverage and a distribution of normals.
- **Evidence:** UE 5.7 Nanite Foliage voxels claim zero overdraw at distance, about 2× in one test. Horizon Forbidden West uses voxel LODs, and the microflake / deep prefiltering work covers this. ([80.lv](https://80.lv/articles/200-trillion-polygons-scene-with-nanite-foliage-voxelization-in-ue5-7), [Deep Appearance Prefiltering](https://arxiv.org/pdf/2211.05932))
- **Look:** potentially better: no distant shimmer. The risk is a visible seam where it hands over to real geometry.
- **Measure:** the edge woodland and "far" views.

**16. Distant grass handed over to terrain shading**
- **Technique:** blade tops fade into a terrain colour and normal that matches them, while distant blades are thinned by coverage.
- **Evidence:** Ghost of Tsushima's "far LOD texture on terrain", JCGT 2015, and a Three.js implementation with stochastic crossfades. ([JCGT](https://jcgt.org/published/0004/01/02/paper-lowres.pdf), [DrusnielGrass](https://github.com/danielsobrado/DrusnielGrass))
- **Look:** a risk. Our pixel-consistent thinning already covers part of this.

### Considered and set aside

| Technique | Why it is out |
|---|---|
| Render scaling, upscaling, variable-rate shading | Ruled out by the goal; variable-rate shading isn't in WebGPU anyway. |
| Updating visible things at lower rates (far cascade every N frames) | It shows as temporal stepping; it would count as a visual compromise. |
| `shader-f16` | Ada runs non-tensor FP16 at FP32 rate, so little to gain. |
| Depth prepass, POM skip, reflection scissor | Already measured: no gain. |

## Proposed order

1. **Measure two unknowns in WebGL, about an hour.**
   - The occlusion ceiling: hooks are in place.
   - The vertex-math share of the geometry floor: leaf and grass variants with the shape math stubbed.

   These two numbers decide how #2, #6 and #7 rank.
2. **WebGL wins that need no port, one at a time with diffs:**
   - #12 shadow cache;
   - #10 sky spherical harmonics and fog table;
   - #7 grass attributes;
   - #6 shape cache;
   - #11 ground cache.
3. **WebGPU core:** #1 + #8, trees only, compared with WebGL.
4. **Then:** #2, #3, #13, #14, then #5.
5. **Last:** #9, #4, #15 and #16, only where measurements justify them.
