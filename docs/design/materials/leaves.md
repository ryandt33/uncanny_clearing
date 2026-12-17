# Leaves (broadleaf)

Part of the [look design](../README.md). Shader: `src/gl/shaders/leaf.fs.glsl`, textured-leaf path. Geometry: `leaf.vs.glsl` and the shoot clusters from `geometry.js`.

## 1. What painters do
- **Clusters, not leaves.** A crown is a set of rounded clumps, "like broccoli florets". Each clump has its own light side, half-tone and shadow side. Painters work from big to small: crown masses, then lobes, then clumps, then a few leaf edges, and the leaf edges only at the focal point. They plan three value families per crown: light, half-tone, shadow. ([Sunstrike: painting lifelike foliage](https://sunstrikestudios.com/en/blog/realistic_foliage_painting/), [Chidanand M: realistic trees in watercolour](https://chidanandm.substack.com/p/how-to-paint-realistic-trees-and))
- **Shadow lives under and inside.** Shadow areas are the undersides of clumps, the interior where light doesn't reach, and anything behind another mass. Highlights go on the clump tops.
- **Colour by light type.** Painters keep three separate ranges:
  - sunlit: lighter *but less saturated*, because strong light washes colour out;
  - shadow: cooler, often with a touch of the complement or violet rather than black;
  - transmitted glow: *the most vivid greens* in the picture.
- **Edges.** In deep shadow, edges are lost completely. Crisp leaf rims are kept only for the focal point or a backlit silhouette (a halo).
- **Process** (Samuel Earp, plein air): paint the shadow crown first, then the sun clumps, then half-tones to bridge them; push the background into shadow so the sun clumps read. ([Samuel Earp: trees and leaves](https://samuelearp.com/blog/how-to-paint-trees-and-leaves/))

## 2. What photographs show
- **Front light is the worst light for foliage.** Leaves look flat, opaque and dull, because light bouncing straight back off the cuticle "deadens the colour" (Michael Frye). This is the sky and sun sheen: a white, unpolarised-looking veil. ([Michael Frye: autumn light](https://www.michaelfrye.com/2014/10/29/autumn-light/))
- **Backlight makes leaves glow.** The leaf "stops being a dark surface and becomes a lit filter". Veins show, edges halo, and colour is most saturated. The glow is strongest against a dark background. ([ePHOTOzine: backlit leaves](https://www.ephotozine.com/article/how-to-photograph-autumn-backlit-leaves--20387), [Cam-strap: making leaves glow](https://cam-strap.com/blogs/camstrap-sangle-appareil-photo/why-leaves-look-flat-and-how-to-make-them-glow))
- **Overhead sun** gives pale highlights on leaves and near-black shade under the trees. **Overcast** removes the glare, so colour saturates naturally. **Side light** shows the clump form best.
- **A polariser** removes the cuticle sheen and saturation jumps (see the [research notes, §2.1](../../look-research.md)).

## 3. What the measurements and renderers say
- **The cuticle is a real specular layer.** Bousquet et al. 2005 measured leaf BRDF on both faces and found two components:
  - *Specular*: Torrance–Sparrow, wavelength-independent (white), driven by cuticle roughness.
  - *Diffuse*: near-Lambertian, carrying the pigment colour.

  Fitted values (480–880 nm) ([PDF](https://www.ipgp.fr/~jacquemoud/publications/bousquet2005a.pdf)):

  | Species | n | Roughness σ | Surface |
  |---|---|---|---|
  | Laurel | 1.22–1.5 | 0.078 | thick waxy cuticle |
  | Beech | 1.56 | 0.29 | |
  | Hazel | 1.68 | 0.46 | hairy |

  The specular part stays under about 0.1 of directional reflectance, **"but this could still represent half" of total reflectance in the visible**, because the diffuse green is so dark. Undersides (abaxial) are rougher and lighter, and can be more specular in some species. ([Four-species BRDF study, 2025](https://www.sciencedirect.com/science/article/pii/S2643651525001414))
- **Real-time leaf model:** Wang et al. (SIGGRAPH 2005) store, per face, an albedo map, a specular intensity map and a roughness map, plus a thickness map. Diffuse reflectance and transmittance come from a slab subsurface model: transmitted light is diffuse, and thin regions transmit more. ([Microsoft Research PDF](https://www.microsoft.com/en-us/research/wp-content/uploads/2016/02/leaf.pdf))
- **Transmittance** is about 5–20% of incident light, dominated by green at about 510–550 nm ([Habel 2007](https://www.cg.tuwien.ac.at/research/publications/2007/Habel_2007_RTT/Habel_2007_RTT-Preprint.pdf)). Linear albedo is about (0.05, 0.12, 0.03) on the top face.
- **Crown-scale shading** uses three methods:
  - per-vertex or analytic AO that darkens from the outside in;
  - normals blended toward the crown or clump shape to cut lighting noise;
  - density-field AO, as in "Expressive illumination of foliage" (EG NPH 2007).

  ([implicit-surface foliage](https://researchgate.net/publication/30013147_Expressive_Illumination_of_Foliage_Based_on_Implicit_Surfaces), [Kusternig 2008](https://old.cescg.org/CESCG-2008/papers/VUT-Kusternig-Alexander.pdf))
- Horizon Zero Dawn deliberately departs from physical absorption and scattering for art direction, but keeps one translucency model for all vegetation. ([HZD vegetation summary](https://quicks.ai/summary/between-tech-and-art-the-vegetation-of-horizon-zero-dawn))

## 4. Counterpoints
- **Massing must not smooth a crown into a lump.** Up close, real leaves do differ leaf to leaf: sun flecks, specular glints from individual tilted leaves, holes. The hedge-ball failure (the second screenshot) is over-massing combined with a lack of interior light.
- **"The most vivid green is the glow" only holds when backlit.** In front light the brightest leaves are *desaturated* (sheen), so a fixed transmission tint must not leak into front-lit views.
- **Physical sheen at full strength over-greys distant crowns on overcast days,** when the sky is bright and even. That is correct in reality, but it must be checked against overcast reference photos, not assumed.
- **Painter's cool shade is subtle.** It should come from the blue sky light, not be added by hand.

## 5. Parameters (target)

| Parameter | Top face | Underside | Notes |
|---|---|---|---|
| `albedo` (linear) | 0.05–0.10, 0.09–0.15, 0.03–0.06 | about 1.3× lighter, slightly bluer | from species colour `uCg`, × texture; per-leaf value ±8% max |
| `rough` | 0.30–0.45 (GGX α 0.2–0.35); waxy species (holly, laurel) 0.15 | 0.5–0.6 | plus Toksvig widening at distance |
| `f0` | 0.04 (n ≈ 1.5) | 0.04 | white: the specular is wavelength-independent |
| `sheen` | 1.0 (physical) | 0.7 | the sky specular is *not* scaled down |
| `trans` | 0.06–0.15 green-dominant, × (1 − thickness) | same | vivid; view-weighted forward lobe |
| `ao` | crown depth × clump-interior × contact | | structural only |
| `N` | leaf → clump sphere → crown ellipsoid by projected size | | §7 |

Autumn: albedo moves along measured senescence (chlorophyll loss: yellow is carotenoids, red is anthocyanin), with albedo rising to 0.3–0.5 in red and green. Transmission becomes yellow, orange or red and is the most saturated thing in the frame when backlit.

## 6. Current implementation and gaps (leaf.fs.glsl)

| Now | Issue |
|---|---|
| `g = uCg*(.70+.42*vC.x+.34*t.r)` | **per-leaf random value about ±30%**: the speckle at every distance (violates P3) |
| `ggx(...)*cav*.4` sun specular, `envS(...)*ao³*(.08–.15)` sky specular | **cuticle specular at 15–40% of physical**: foliage over-saturated, no front-light "deadening", no distance grey-green (violates P6) |
| `nl = clamp(d*.88+.12)` wrap diffuse | wrap lighting fakes transmission and fill on the *front* face, which flattens clumps |
| `bk = clamp(-d*.75+.25)` back term, `vl = pow(dot(-v,uL),5)` | the translucency is partly always on (the +0.25 floor), so shade-side leaves glow without backlight |
| `amb(n)*ao*ao` | open-sky ambient everywhere (violates P1/P2); the ao² from `vC.y` is the only interior darkening |
| leaf normal only (+ the detail normal near) | no clump or crown blending, so lighting noise at distance |
| no tie to the scene's sky visibility | crowns at the treeline are as lit as a solitary tree |

## 7. Mechanism in the model
1. **Parameters only.** `leaf.fs` produces `albedo`, `rough`, `trans`, `sheen`, `ao` and `N`, and calls the shared `light()` (README §C2).
2. **Hierarchical normals.** `N = normalize(mix(mix(nLeaf, nClump, a), nCrown, b))`.
   - `nClump` comes from the shoot-cluster centre, which `leaf.vs` already has per cluster.
   - `nCrown` comes from the crown ellipsoid.
   - `a` and `b` grow as the projected leaf size and clump size fall below about 2 px. Up close, `a` is about 0.25, keeping some clump roundness as painters do.
3. **Structural AO:**
   - crown depth: the distance inside the ellipsoid, normalised;
   - clump interior: the leaf's position within its shoot cluster;
   - the scene sky visibility from the shared volume.

   This replaces the random value.
4. **Translucency:** a thin-sheet lobe driven only by light actually arriving on the back face (sun × shadow × max(−N·L, 0)), plus the sky from behind. No constant floor.
5. **Sheen:** physical GGX and sky specular at f0 0.04, with occlusion from the sky-visibility cone. No artificial scale.
6. **Per-leaf variation:** hue ±3–5° and value ±8%, plus season-driven per-leaf timing (already present via `au`).

## 8. Checks
- **Front-lit vs backlit:** the same crown, with the sun behind the camera and then in front of it. Front-lit chroma should be clearly lower than backlit, as in the photographs.
- **Speckle statistic:** luminance standard deviation inside the crown mask at 10, 40 and 120 m, compared with the old shader and with the reference photos (P3 check).
- **Treeline zone:** a midday wide view with the false-colour treeline in zone III–IV.
- **Albedo view:** all leaves inside the §5 range.
- **Perf:** fewer ALU ops than the current shader, since all lighting moves to the shared function. Measure with `tools/bench/abl.mjs`.
