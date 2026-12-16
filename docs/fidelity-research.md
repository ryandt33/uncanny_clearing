# Fidelity research spike

The goal is for the meadow to read as a photograph of a real place, not a stylised render. This note gathers reference values, what is wrong today and why, and what each pass will change. Views were checked with the gallery renders described at the end.

## 1. Colour and tone

**Reference**
- **Albedo in linear space** (physicallybased.info, Shinsoj albedo chart, Lagarde's charts):
  - Single grass blade: about 0.10. A whole grass canopy: 0.20–0.25. physicallybased.info gives grass as linear (0.105, 0.133, 0.041).
  - Leaves: 0.07–0.20.
  - Oak bark: about 0.10.
  - Dark soil: about 0.17. Dry sand: about 0.40.
  - Nothing natural is below 0.02 or above 0.9.
- **AgX:** it rolls highlights towards white without the ACES lime and orange hue skews. Expect at most about 1.1× saturation afterwards, not more.

**Today**
- The final pass multiplies saturation by **1.25** in daylight, which is what makes the greens lime and the autumn orange flat.
- A strong unsharp mask (×5.5) etches halos around every leaf and blade. Real lenses are softer than that. TAA needs a little sharpening back, not this much.

**Targets**
- Saturation at about 1.0 in daylight.
- Sharpening at about a third of today's.
- Keep AgX and the split tone, but make them subtler.

## 2. Leaves

**Reference**
- **Gloss:** measured leaf BRDFs (Bousquet 2005/2006) fit Cook-Torrance with an effective index n ≈ 1.4–1.5 and roughness σ ≈ 0.3–0.5. Beech is σ 0.32, oak about 0.4, and hazel is nearly Lambertian because it's hairy.
  - The specular lobe barely changes with wavelength, so highlights are white sheen, never green. It matters mostly at grazing angles.
- **Transmission:** diffuse transmittance is similar in size to diffuse reflectance (roughly 0.05–0.15 in the green), and its colour is yellower.
  - Real backlit leaves glow a warmer yellow-green than their front face, but not brighter than the sky behind them.
- **Games and engines:**
  - Crysis (GPU Gems 3, ch. 16): two-sided lighting with a wrapped back term and pre-baked AO.
  - Frostbite (GDC 2011): cheap thickness-based translucency.
  - UE Two-Sided Foliage: subsurface colour sets transmission, and specular stays low. Unigine even advises zero specular on foliage when highlights look wrong.

**Today**
- Roughness is 0.5 with a 0.75 direct highlight. Environment specular survives inside the crown, so shaded leaves still shine.
- The vein normal is driven at 2.4×, which gives the leathery orange-peel relief seen up close.
- Transmission is `albedo × (1.7, 1.75, 0.5) × 1.3`, which is several times too bright and makes the lime glow.
- There is little leaf-to-leaf variation in hue or value.

**Targets**
- **Gloss:** roughness about 0.6, the highlight weight about halved, and environment specular strongly occluded inside the crown.
- **Veins:** vein relief at about 1×.
- **Transmission:** about 0.8× albedo, shifted towards yellow.
- **Variation:** per-leaf variation in value (±15%) and hue (slightly yellower or bluer).
- **Autumn:** colours go through a mixed stage, with green, yellow, orange and brown on the same tree.

## 3. Young trees

**Reference**
- **Apical dominance:** strong apical dominance keeps saplings sparse.
  - Open-grown white ash 2 m tall "often have only two or three pairs of lateral branches, and sometimes none" (USDA silvics).
  - Side shoots grow at about half the leader's rate.
- **Raimbault's phases:** a single leader with a few weak laterals, then stronger laterals, then the crown opens into a few equal limbs.
- **Branch form:** branches are straight-ish between nodes and bend at nodes. They're not noodles.

**Today**
- Space colonisation receives about 14 + 185·g^1.5 attraction points per stage from the start. A 2–4 year old tree therefore fills its small envelope with as many laterals as space allows.
- A random direction term (0.34) makes every segment wander.

**Targets**
- **Sparse young crowns:** scale attractors and new laterals by age, so that a tree under about 15% of its final height carries a leader plus a handful of laterals. Shorten laterals relative to the leader while young.
- **Straighter branches:** cut the random walk to about 0.15, so wood reads straight between nodes.

## 4. Ferns, ground plants and mushrooms

**Reference**
- **Bracken** is bipinnate to tripinnate: 12–15 pinnae per frond, each with 11–18 pinnules that leave the axis at 45–60°. The pinnules are alternate, with rolled edges, and the lower pinnae are largest (a triangular outline).
  - Infinigen models ferns the same way: pinnules instanced along pinnae, pinnae along a rachis, with gravity droop and age curl.
- **Mushrooms** (common meadow and woodland species: field mushroom, fairy ring champignon, brown mottlegills) have matte caps in tan, beige or brown, often darker at the centre and paler at the rim. They have a slight velvety sheen at grazing angles and no specular gloss. Gills show as darker brown under the cap, and stems are paler than the caps.

**Today**
- Fern fronds are blurry close up, because the frond detail is a smooth texture rather than a sharp cut-out.
- Mushrooms are near-white and shiny, with identical caps.

**Targets**
- Fern pinnules as crisp alpha cut-outs with a visible rachis, and a darker, less saturated green.
- Mushroom caps in tan or brown with a centre-to-rim gradient, rough (roughness ≥ 0.8), with darker gills and per-cap size and tint variation.

## 5. Wood, rocks and ground

**Today**
- Fallen logs and stumps are near-white with a regular scaly moss pattern. The cut stump top is a flat green lid.
- The brook bed is uniform cobbles.

**Targets**
- Logs in bark brown (albedo about 0.08–0.12).
- Moss as soft, irregular patches with a broken edge, darker and less saturated.
- Stump tops show cut wood that has weathered grey, with moss creeping in from the rim.
- Brook gravel with a mix of sizes, partly silted over.

## 6. Budget

With rendering on the 4090, the frame is about 19 ms at 1080p:

| Pass | Time |
| --- | --- |
| Shadows | about 3.5 ms |
| Meadow trees | about 2.5 ms |
| Grass | about 2.5–3 ms |
| Forest edge | about 3 ms |
| Exposure meter readback (now every 8th frame) | was about 4 ms of stall |

VRAM use is about 1.5 GB, so higher-resolution leaf and bark textures and a 4096² shadow cascade (done) are cheap. Shading cost per pixel is the thing to watch.

## Sources

- Bousquet et al. 2005, [Leaf BRDF measurements and model for specular and diffuse components](https://www.ipgp.fr/~jacquemoud/publications/bousquet2005a.pdf), and [2006 multispectral follow-up](https://www.ipgp.fr/~jacquemoud/publications/bousquet2006d.pdf)
- Habel et al., [Physically based real-time translucency for leaves](https://www.cg.tuwien.ac.at/research/publications/2007/Habel_2007_RTT/Habel_2007_RTT-Preprint.pdf)
- Wang et al., [Real-time rendering of plant leaves](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/leaf.pdf)
- Sousa, [Vegetation procedural animation and shading in Crysis](https://developer.nvidia.com/gpugems/gpugems3/part-iii-rendering/chapter-16-vegetation-procedural-animation-and-shading-crysis) (GPU Gems 3)
- Barré-Brisebois & Bouchard, [Approximating translucency](https://www.slideshare.net/slideshow/colin-barrebrisebois-gdc-2011-approximating-translucency-for-a-fast-cheap-and-convincing-subsurface-scattering-look-7170855/7170855) (GDC 2011)
- [Unreal Engine shading models](https://dev.epicgames.com/documentation/en-us/unreal-engine/shading-models-in-unreal-engine), [Unigine vegetation authoring tips](https://developer.unigine.com/en/docs/future/content/tutorials/vegetation/)
- [physicallybased.info](https://physicallybased.info/), [Shinsoj albedo chart](https://github.com/shinsoj/techart/blob/master/albedo_chart/albedo_chart.md)
- [AgX vs ACES comparison (HDRP tonemapper)](https://github.com/stylovich/HDRP-Tonemapper), [three.js AgX discussion](https://discourse.threejs.org/t/is-agx-tonemapping-implemented-correctly/60609)
- USDA Forest Service, [White ash silvics](https://research.fs.usda.gov/silvics/white-ash); [Apical dominance](https://en.wikipedia.org/wiki/Apical_dominance); [Raimbault's tree development model](https://livingnatureweb.wordpress.com/2017/09/21/natural-architecture-development-of-trees-according-to-p-raimbault/); Journal of Arboriculture 6(4), [Structural development of trees](https://auf.isa-arbor.com/content/6/4/105)
- [Bracken frond description](https://www.northernontarioflora.ca/description.cfm?speciesid=1003637); [Halarewicz 2008, bracken morphology](http://www.ejpau.media.pl/volume11/issue4/art-24.html); [Infinigen procedural ferns](https://arxiv.org/pdf/2306.09310) (appendix G.3.4)

## Checking

To render the fixed reference views headless on the real GPU, launch Chrome with `--headless=new --use-angle=vulkan --use-vulkan=native --enable-features=Vulkan,VulkanFromANGLE,DefaultANGLEVulkan --disable-vulkan-surface`. Then use `window.__test` and `__sim.shot()`.

In the dev build, set `window.__gpuprof = 1` and read `__meadow.R.gpu` for GPU time per pass.

## Results log (pass 2)

- Saplings: leaf clusters that form early in a tree's life are thinned (22% kept at birth, rising to 100% by 42% of its growth; leader clusters are halved). Grown crowns are unaffected because those clusters age out of the visible `[g-life, g)` window.
- Bark on logs and stumps: warmer and darker (about 0.08–0.1 albedo) instead of bleached grey. Mushroom stems and caps are darker tan.
- Painted texture arrays (bark/soil, normals, leaf atlas) are 2048² on desktop GPUs. The leaf/fern atlas was 512².
- Depth of field aperture reduced by a third.
- Bracken is now bipinnate in the shader: notched pinnules, pale midribs, a fold, and darker margins. The detail fades out between 3 and 10 m.
- Still to do: soil reads orange, brook-bed cobbles are uniform, poppies are oversaturated, and some meadow broadleaf plants look like blobs.

## Results log (pass 3)

- Saplings: young trees also show fewer leaves per shoot. Leaf amount is scaled by `lerp(0.07, 1, ss(0.1, 0.75, g))` through the same random-retirement order as autumn leaf drop, so leaves fill in smoothly with age. Young leaves are up to 25% smaller, and the lower stem of a young tree is bare.
- Ferns: near plants (chunks within 24 m) draw bracken as geometry, with a rachis and 14 pairs of tapered pinnae per frond. The pinnules are still an alpha notch along each pinna. Distant ferns keep the strip cards.
- Pine needles: near and mid-distance conifers draw 56 needles per shoot as thin camera-facing strips, set in a spiral and clustered toward the shoot tips. Shadows, impostor bakes and far trees keep the cards. Pine colour shifted toward glaucous blue-green.
- Fly agaric: a 28-segment mesh with a gill surface, a hanging ring, a bulbous base with scale rings, and a stem about as tall as the cap is wide. Warts are irregular veil flakes from jittered cells. The cap is red at the centre and orange at the margin, with a striate edge.
- Cost: about +1.4 ms at 1080p on the RTX 4090 (23.1 ms median in the smoke scene).

## Bark research and rebuild (pass 4)

### What real bark is
- **Fracture-based bark** (oak, ash, pine and most mature trunks). Girth growth stretches the old outer bark until it tears. The tears are lens-shaped and longitudinal. They taper at both ends, run slightly oblique, interlace with their neighbours rather than meeting end to end, and widen with age. Between them, rigid plates of the original surface keep their weathered texture. The fissure interior is fresher, darker, warmer and fibrous. Several scales coexist: old fissure floors can crack again. (Lefebvre & Neyret 2002)
- **Oak** (*Q. robur*): grey-brown to near-black, deeply furrowed, breaking into long blocky plates. A patent description of a robur hybrid gives plates about 9 cm long × 1.3–3.2 cm wide.
- **Scots pine**: thick, darker and coarser bark low on the trunk; papery orange bark higher up.
- **Albedo**: oak, pine and spruce bark are dark, with visible reflectance as low as about 0.07. Birch is 0.22–0.55. Pine and birch scatter slightly forward because their surfaces are smoother. (Juola et al. 2020, 2022)
- **Shading**: rough natural surfaces are not Lambertian plus gloss. They flatten, back-scatter toward the light, and are dominated by micro-shadowing in their cavities (Oren & Nayar 1994; Burley 2012). "Plastic" bark comes from rounded height fields, a specular or sky sheen on the ridges, and low-contrast albedo.

### What was done
- `tex.fs`: a periodic fracture field `frac()`. Lens fissures with tapering ends, slant, wobble and width variation along their length. Adjacent fissures merge with a smooth minimum so they form a connected, interlacing net.
- **Oak**: three fissure scales, steep V walls, a dark fibrous interior, cross-checks that break plates into blocks, domed plates with fibre grain and pits, crustose lichen, and plate albedo of about 0.09–0.15.
- **Pine**: blocky plates of stacked scales, wide red-brown fissures, and orange where scales have flaked off. In the shader, the upper stem turns to papery orange flakes.
- **Smooth barks**: sparse fine fissures and grit.
- **Birch**: grit and peel lines.
- **Grit layer** (layer 10): grains, pits and wandering fibres, sampled at 6.3× the bark scale within about 12 m for normals and albedo. The fibres use 1D wandering noise; stretched value noise showed its cell grid.
- **`tree.fs` and log bark in `solid.fs`**:
  - Parallax to 24 m with up to 40 steps, and self-shadowing to 16 m.
  - Crevice occlusion from the parallax hit height.
  - Oren–Nayar diffuse (`onD` in `mat.glsl`).
  - Specular and sky reflection about 0.1× when dry, returning when wet.
  - Algae on the north side of the lower trunk, rain streaks, smoother bark on thin branches.
- **Logs**: radius wobble cut from ±10% to ±4.5%, more rings and radial segments.

### Branches
- Space colonisation with weak momentum, followed by two strong smoothing passes, gave meandering, curled, rounded limbs. Capping the turning rate alone made it worse: it produced constant-curvature arcs that orbit attractors the tip can't reach.
- **Now**: shoots run straight for 1–3 steps and change course only at nodes, by up to about 26° (forks up to 60°). A tip whose attractors lie behind it stops. A limb that strays more than about 57° from its starting heading is pulled back. One light smoothing pass. More radial segments on mid-sized limbs.

### Mushrooms
- A single fly-agaric ring, placed beside the birch at (-12.5, 13.5) at the wood edge. The fungus is mycorrhizal with birch.

### Sources
- [Lefebvre & Neyret, Synthesizing Bark (EGWR 2002)](https://inria.hal.science/inria-00537488/file/bark.pdf)
- [Juola et al. 2022, A spectral analysis of stem bark for boreal and temperate tree species](https://onlinelibrary.wiley.com/doi/full/10.1002/ece3.8718)
- [Juola, Hovi et al. 2020, Multiangular spectra of tree bark](https://silvafennica.fi/article/10331)
- [Oren & Nayar, Generalization of Lambert's Reflectance Model](https://www.cs.columbia.edu/CAVE/publications/pdfs/Oren_SIGGRAPH94.pdf)
- [Burley, Physically Based Shading at Disney](https://media.disneyanimation.com/uploads/production/publication_asset/48/asset/s2012_pbs_disney_brdf_notes_v3.pdf)
- [Mikkelsen, Practical Real-Time Hex-Tiling (JCGT 2022)](https://jcgt.org/published/0011/03/05/paper-lowres.pdf), not yet used; a candidate for breaking up bark tiling.
- [Runions et al., Space colonization (2007)](https://algorithmicbotany.org/papers/colonization.egwnp2007.pdf)
- [NC State Extension, Quercus robur](https://plants.ces.ncsu.edu/plants/quercus-robur/)
