# Trees and vegetation

The first experiments used the original 29 m meadow. The twig and bark tests use the expanded 41 m meadow. Treat the two sets of measurements separately. The [work dossier](../performance-and-fidelity-dossier.md) defines the two hardware targets and the quality checks.

## Where the work goes

| Source | Work | Cost to watch |
| --- | --- | --- |
| [Tree growth](../../src/world/growTree.js) | A seeded, 46-stage, space-colonizing growth model builds paths and ages. Rootward accumulation sets girth. Swept rings join into tubes and fork collars. | Geometry can be shared by species and variant. Growth and pruning happen in the vertex shader, so a whole tube can be submitted while it still has zero radius. |
| [Geometry](../../src/gl/geometry.js) | Each shoot is 24 bytes with position, birth time, packed direction and seed, and death time. Draws use one or four shoots per instance. | One nearby pine shoot expands to four spirals of 56 two-segment needles, or 896 triangles. Each broadleaf shoot carries up to nine leaves. |
| [Tree renderer](../../src/gl/renderer.js) | Draws the meadow and woodland edge separately. Each can contribute to two shadow cascades, a mirror pass for the meadow, and main-view geometry. | The detailed broadleaf colour and depth passes duplicate vertex work. The prepass avoids much more expensive shading through overlapping leaves. |
| [Foliage shape](../../src/gl/shaders/leaf.vs.glsl) | Reconstructs twig sprays, spiralling needles, broadleaf blades, spring growth, autumn detachment, flutter and litter landing. | Distance thinning uses a stable bit-reversed rank. A zero-sized primitive in this shader has already cost a vertex invocation. |
| [Leaf material](../../src/gl/shaders/leaf.fs.glsl) | Uses painted coverage, translucency, local shadow visibility, reflected sky, frost and snow. | Alpha-to-coverage and discard limit early rejection. Geometric needles use opaque shading. |
| [Bark](../../src/gl/shaders/tree.fs.glsl) | Dense displaced shell near the trunk, parallax traversal elsewhere, fine grit, wetness, algae, moss, snow and sky illumination. | A flared radius based on view distance can make a small, distant twig pay for the same material as a trunk. |
| [Grass](../../src/gl/shaders/grass.vs.glsl) and [plants](../../src/gl/shaders/plant.vs.glsl) | Chunk-level culling, changes in blade count and segment count, and procedural growth against the dynamic meadow field. | Tiny geometry, overlapping coverage and a wind field shared with branches. Distant thinning must retain apparent coverage through snow and thaw. |

On the RTX 4090, the original six static views at 7680 × 2160 cost **3.19–8.36 ms for the meadow trees** and **1.42–5.26 ms for the forest edge** in separate GPU timestamp intervals. Additional tree work is present in reflection and shadow intervals. These measurements include the cost of splitting render passes for timing. Removing geometry can reveal more expensive pixels behind it, so the differences from individual feature switches are not additive.

## Changes that preserve coverage

- **Needle index ranges.** Reverse the six-bit needle rank once while building each template. Store the original-order index ranges for each surviving set. Keep a rounding margin and the original shader fade. Pine and gorse share the same templates when their spiral counts agree.
- **Age bins for branch tubes.** A quad between two collapsed rings is degenerate even after sway. Eight growth bins omit quads only when both rings stay collapsed throughout that bin. Preserve the four existing branch-detail prefixes. Use 16-bit indices when every index is below the WebGL restart sentinel. Retain only the shell source rings after upload. A CPU comparison across 18 seeded meshes checked 5,644,304 age and level-of-detail quad decisions. Their combined tube uploads fell from 43,313,912 to 36,190,272 bytes.
- **Shadow caster volumes.** Sweep a cylinder enclosing each tree along the light ray. Intersect that interval with the eye and reflected side planes and include an allowance for wind, filter taps, receiver offset and jitter. Keep uncertain casters, including falling leaves. A deterministic CPU stress test sampled 2,097,152 cases and found no exposed receiver from a rejected caster.
- **WebGPU leaf depth comparison.** Both generated vertex shaders are identical. Test for equal depth on the colour pass after the matching prepass. Leave the WebGL comparison alone.
- **Shoot culling.** Transform the camera planes into tree-local space. Expand them for the largest leaf or needle envelope, wind, and an extra reuse margin. Reuse a filtered stream until the plane motion can exceed that margin anywhere in the crown. Preserve the original order and packed bytes. Skip this compaction while rank-based thinning needs the original instance index or a leaf can drift outside the bounds.

The initial index-range trial alone was inside run-to-run timing noise. Keep the distinction between fewer submitted primitives and a measured frame-time improvement. In the original six 1080p views, the combined conservative changes and pebble filtering reproduced the control pixels.

## Distant conifers

The first proxy used one opaque, curved ribbon per spiral. Its widths were fitted to CPU estimates of the projected union of 18,000 sprays across distances and directions. This version was faster, but native-size inspection showed paddle-like forms and large snow highlights at the edges of the ultrawide image. Reject that version.

The revised proxy keeps the same shoot anchors, fan, wind, and lighting. A stable per-spray rank picks the representation through a transition interval. Camera depth and radial perspective stretch control the switch so a spray stretched across the side of the ultrawide display stays detailed. The source needle texture supplies filtered gaps, snow variation and broken-up highlights. A coverage prepass protects the more expensive colour pass.

Across boot, far, winter and summer on the original meadow, the revised version improved mean time by about 0.50 ms at 1920 × 1080 and 0.68 ms at 7680 × 2160 in the initial paired RTX 4090 trial. The quarter-scale SSIM means were 0.9932 and 0.9934. The lowest native winter score improved from 0.9490 for the first proxy to 0.9917 for the revised one. Whole-frame mean luminance changed by at most 0.08 on the 0–255 scale. Distant clusters now read as shoots with a softer texture. A motion comparison is still important at the transition.

## Small broad leaves

For small projected leaves, two triangles approximating the leaf outline can carry the same wind motion, growth, sun and reflected light. Species-specific shape factors approximate the shaded area of the alpha-tested blade. Stable per-leaf ranks spread the change over a range of projected sizes. The same perspective stretch correction as the conifers keeps larger side-of-screen silhouettes detailed. Once all leaves have switched to opaque geometry, omit the coverage prepass and the texture discard for that draw.

Four paired views on the original meadow decreased mean time by about 0.41 ms at 1920 × 1080 and 0.59 ms at 7680 × 2160. Mean quarter-scale SSIM was 0.9979 and 0.9993, with a maximum mean luminance change of 0.06. Recheck in windy, backlit and falling-leaf scenes when changing the threshold.

## Twigs on the expanded meadow

The twig spray now grows along short quadratic curves. Anchor each side shoot to its parent's curve and reduce segment counts with projected size. A separate opaque material and conservative filtered instance stream reduce wasted work. At winter's most visible close-ups this changes the silhouettes on purpose. The original twig strips had blunt ends and several disconnected pieces.

The four paired views had a mean improvement of about 0.15 ms at each size with substantial timing variation. At native resolution, winter's quarter-scale SSIM fell to 0.9231 and mean brightness rose by 0.81. Individual changed twigs are especially visible against the sky. Review the top of the winter view just right of centre at native size when updating these sweeps. Summer's score was 0.9955 and brightness changed by 0.03.

## Bark and close inspection

The displaced trunk shell can write depth before the covered, more expensive underlayer. An estimate of the ray's projected length limits parallax steps on small features, retaining binary refinement for larger ones. A separate estimate of metres per pixel fades the grit layer as it becomes unresolved. Use explicit texture gradients in conditional material layers so minification remains defined. On the seven 1080p close views used for this change, mean frame time fell from 6.76 to 6.52 ms. All seven quarter-scale SSIM scores rounded to 1.0000. The control also skipped material samples with provably zero weights.

The original oak's continuous grooves and the pine's oversized repeating plates were conspicuous up close. Two local [CC0 bark scans](../../public/bark/README.md) replace these material layers, keeping their existing texture slots. The material derives normals, cavity and roughness from the scanned heights. The relief displacement and fine grit are gentler to preserve the variations in the real surfaces. The compressed files add about 14 MiB to disk and incur transient CPU memory during decoding. No additional persistent GPU texture arrays are required. The original generators remain as independent fallbacks for missing, invalid or unavailable maps. This is an appearance change. A short 1080p run showed noisy differences in frame time and cannot establish a speedup.

## Branch curvature and needle attachment

The main branch at a fork follows the thickest shoot. That shoot may have started as a lateral and retain a sharp bend. Three local smoothing passes weight adjacent segments by length and damp the larger changes of direction. The shared nodes carry the attached forks and foliage with them. Root position, tip positions and shoot birth dates are preserved. Across 18 seeded meshes the 95th percentile change of direction on 10–20 mm radius branches fell from 40.9° to 20.7°. Check the bare twigs in the close winter view for the visual difference. Terminal shoots now taper to a small tip while retaining the distant minimum width.

A near conifer previously drew 56 separate needles per spiral with square ends and no supporting shoot. The three-triangle pointed needle and the connecting woody stems use about 21% fewer triangles per nearby four-spiral cluster. Area compensation at the middle vertex retains tuft density. The six paired close pine views saved 0.54–1.29 million submitted triangles each with no clear timing change. The attachment change is most apparent left of the pine trunk.

At the next distance level a flat needle can use one triangle. Width and length were checked against sampled projected unions of the original strips. Keep the interpolated normal proportional to the narrowing cross section, then renormalize it in the fragment shader. This matters for the visible line of snow on the upper side. In the 7680 × 2160 pine view the first triangular version reduced brightness by 11.57 levels in one 240 × 240 patch. The corrected interpolation changed that same patch by +1.13, with unchanged RMS contrast. Mean brightness for the whole frame changed by +0.03 and quarter-scale SSIM was 0.9973. The largest tested saving was about 2.58 million triangles in that view.

## Thin branches and shared lighting

For distant side branches a projected-radius test allows the tube to become a camera-facing strip. Both sides use the tangent of the original centreline. Width is corrected by the ratio of the inscribed polygon perimeter to the circular perimeter. The material, main attachment points, age bins and projected snow response remain active. The full tube stays available nearby and for shadows. Additional buffers cost about 6.63 MB for the 18 Earth meshes. The five-view test saved 0.72–1.46 million submitted triangles at 1080p, averaging about 0.16 ms, with native timing inside run-to-run variation. At 1080p and native, mean quarter-scale SSIM was 0.9978 and 0.9996 respectively. Review winter when changing the projected-radius threshold.

The surface lighting calculation shares one local sky visibility volume lookup between diffuse and reflected sky directions. Both directions retain their own visibility evaluations. This produced byte-identical images for all 12 resolution and camera combinations. The 7680 × 2160 trial improved mean time by 0.23 ms, with a 0.02 ms slowdown at 1080p.

## Reusing draw lists and combining foliage coverage

Each visible crown now selects its shoot stream, distance thresholds and template once per pass. The colour and depth draws consume the same ordered lists. A mock renderer running two sets of 120 frames for each of six native views reduced mean CPU submission time from 1.66 to 1.52 ms. The six 1080p GPU views had identical screenshots and no clear end-to-end timing change.

A WebGPU trial writes broadleaf and distant conifer coverage before shading either one. The opaque needles, outlines and wood can then occlude both. Across four 7680 × 2160 views, paired frame time fell by an average 0.37 ms. The largest whole-frame RGB root mean square difference was under 0.10 on a 0–255 scale. A separate depth pass for the individual needles reduced the gain. Extending it to distant leaf outlines cost more time than it saved. The WebGL, baking and shadow passes keep their original draw order.

## Birch leaf detail

The original close birch blade had flat shoulders where it reached the sides of its rectangle. The revised [leaf texture generator](../../src/gl/shaders/lf.fs.glsl) rounds the base, curves the centre vein, adds a narrow petiole and gives the rim two scales of teeth. Larger teeth follow the lateral vein ends. The [Woodland Trust silver birch profile](https://www.woodlandtrust.org.uk/trees-woods-and-wildlife/british-trees/a-z-of-british-trees/silver-birch/) and [TCV silver birch guide](https://www.tcv.org.uk/i-dig-trees-tree-library/silver-birch/) informed the shape.

The generator runs once at startup. Colour and shadow passes use the same mip chain. A 1024 × 1024 CPU model estimated mean alpha at 51.97% before and 51.86% after. The autumn crown comparison at 1280 × 720 shows the largest change on the nearby golden leaves. This was an appearance check, with too few frames to judge performance. The species still shares one blade texture, so close clusters can show some repetition.

## Reproducing the checks

Use Node 22.15 or later for the [CPU checks](../../tools/bench/geometry.mjs). They verify index bounds, the retained order of needles for every template rank, unchanged leaf birth dates, the two tube simplification paths and randomized shadow receivers. The checks are deterministic and complement the on-device tests. [Tree views](../../tools/bench/trees.json) include bark, winter twigs and crown details for manual inspection.

```sh
node tools/bench/geometry.mjs
node tools/bench/suite.mjs --views tools/bench/trees.json --cases oakbark,pinebark,baretwigs,needles2 --images --out .bench/tree-detail
```

The second command needs the local Vite server. To compare two checkouts, add `--ref` and its server URL. Keep the same viewport size, season and camera for the comparison. Inspect full-resolution crops in addition to frame-level scores.

## Research and design choices

- [Lefebvre and Neyret, Synthesizing Bark](https://evasion.imag.fr/Membres/Sylvain.Lefebvre/these/bark/) describe age, branch continuity and texture distortion as separate concerns. Keep the fork coordinates and age-based growth when replacing the source of bark detail.
- [Kuth and colleagues, Real-Time GPU Tree Generation](https://coburggraphicslab.github.io/files/Kuth25RTG.pdf#page=4) discuss merging foliage at distance. Here the procedural shoot is the stable grouping unit. Preserve each original branch attachment and switch the grouping gradually.
- [NVIDIA GPU Gems, Managing Visibility for Per-Pixel Lighting](https://developer.nvidia.com/gpugems/gpugems/part-ii-lighting-and-shadows/chapter-15-managing-visibility-pixel-lighting) and [Bittner and colleagues, Shadow Caster Culling for Efficient Shadow Mapping](https://dcgi.fel.cvut.cz/publications/2011/bittner-i3d-scc/) explain why a caster outside the eye frustum can still be visible through its shadow. The reflected frustum is also a receiver here.
- [Apple, Optimize Metal Performance for Apple Silicon Macs](https://developer.apple.com/videos/play/wwdc2020/10632/?time=1017) describes hidden surface removal, alpha-tested feedback fragments and the cost of a redundant depth prepass. These are reasons to test opaque foliage and single-pass alternatives directly on the base M1.
- [Chrome, Rendering Scenes with Thousands of Different Objects](https://developer.chrome.com/docs/modern-web-guidance/guides/performance/large-scene-rendering) covers indirect drawing and reducing submission overhead. For this scene, a separate depth hierarchy between opaque rendering and the forest edge would interrupt a multisampled render pass. Measure the resulting memory traffic before adopting it.
- [Wyman and McGuire, Improved Alpha Testing Using Hashed Sampling](https://cwyman.org/papers/tvcg17_hashedAlphaExtended.pdf) discuss minified foliage coverage and temporal stability. Stable ranks on shoots and leaves avoid introducing a new per-frame random selection.

A 4090 measurement does not establish performance on Apple silicon. Compare on the requested 8 GB base M1 before assigning a device default or declaring the 60 fps target reached.
