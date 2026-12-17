# Conifer needles

Part of the [look design](../README.md). Shader: `leaf.fs.glsl` (the `vTy>9.5` geometric-needle path; the `leafN` program in the main view). Geometry: `leaf.vs.glsl`, the `uNd>.5` branch, with 56/28/14/7 needles per shoot and `uKn` thinning.

## 1. What painters do
- **Build in tiers, dark core first.** Paint the trunk, then the branch tiers from the top down, each wider. The interior goes in as a dark mass; lighter, *cooler* touches go on the outer tips of each tier. Pine branches droop, then curve up at the ends. ([etchr: pine trees](https://etchrlab.com/blogs/news/drawing-and-painting-pine-trees), [lavaritte: digital trees](https://lavaritte.com/blogs/paint-trees/))
- **A dark silhouette with light gaps.** Conifers are the darkest uprights in a landscape. To avoid a flat cut-out, leave small gaps between tiers where light or sky shows through.
- **Even darkness kills the texture.** Deepen the shade with glazes over a base layer rather than painting it uniformly black.
- **Distance:** far conifers turn grey-green, close to the sky's value, and are reduced to silhouettes. Near ones carry the richest darks.

## 2. What photographs show
- A spruce or pine in full sun is still mostly dark: the sunlit tips are a thin skin over a deep interior. In backlight the edges of each tier halo; sun through a dense crown is rare.
- Glaucous species (blue spruce, some pines) look silvery blue-grey because of their **epicuticular wax**. The wax is strongest in summer and acts as photoprotection ([Rautiainen 2018 review](https://www.mdpi.com/2072-4292/10/2/207)).
- At distance a conifer stand is a smooth, dark, slightly blue mass: the darkest plane in Carlson's scheme.

## 3. What the measurements and renderers say
- **Shoot clumping darkens the shoot.** Needles are densely packed into shoots, and light bounces between them before it escapes. The measured **shoot albedo is consistently lower than the needle albedo** across 400–1800 nm ([needle to shoot upscaling](https://www.academia.edu/31460097/A_note_on_upscaling_coniferous_needle_spectra_to_shoot_spectral_albedo)).
- **STAR** (shoot silhouette area / total needle area) is the standard aggregate measure ([Smolander & Stenberg 2003](https://www.sciencedirect.com/science/article/abs/pii/S0034425703001986)):
  - a convex shoot has STAR 0.25;
  - real shoots are lower;
  - Norway spruce crowns measure 0.075–0.25 ([TLS crown clumping](https://www.researchgate.net/publication/347770917_Crown_level_clumping_in_Norway_spruce_from_terrestrial_laser_scanning_measurements)).

  The average number of needle layers in a shoot is 1/(4·STAR).
- **Specular from the convex needle surfaces** increases forward scattering and recollision ([Optical model of a conifer shoot](https://www.sciencedirect.com/science/article/abs/pii/S0022407323002339)).

## 4. Counterpoints
- **Dark is not black.** The interior must keep texture (zone III), so the sky-visibility and bounce light matter more here than on any other material.
- **Pixel-consistent thinning (`uKn`) preserves coverage, but not the *shoot's* lower albedo.** When needles thin and widen, the darkening from layered needles must be kept, or distant conifers lighten. This is P10: preserve the mean.
- **Wax bloom varies by species.** Scots pine is grey-green, Norway spruce dark green, and only the glaucous species get the blue sheen.

## 5. Parameters (target)

| Parameter | Value | Notes |
|---|---|---|
| `albedo` | 0.03–0.06, 0.05–0.09, 0.02–0.04 (needle) | darker than broadleaf |
| shoot factor | × 0.6–0.8 on indirect light, from shoot depth (needle position within the shoot spiral) and 1/(4·STAR) layers | structural, not random |
| `rough` | 0.25–0.35; waxy and glaucous 0.35–0.5 with a bluish-white `f0` tint (wax scattering) | |
| `sheen` | 1.0 | the cylindrical needle shows a line highlight |
| `trans` | 0.03–0.06 | needles are thick; little glow except at tier edges in backlight |
| `ao` | crown depth (`rf` in leaf.vs) × shoot depth × the scene sky visibility | |
| `N` | needle cylinder → shoot sphere → tier/crown cone by projected size | |

## 6. Current implementation and gaps

| Now | Issue |
|---|---|
| `alb = uCg*(.72+.5*vC.x)*(.8+.35*vU.x)` | per-needle random value about ±25% plus the along-needle ramp: speckle |
| `ao = vC.y` from the crown radius `rf` (good) | there is a crown-depth AO, but no shoot-level darkening |
| wrap `nl = d*.8+.2`; `vl = pow(...,5)` back term | the fake fill on the front faces flattens the tiers |
| `ggx*.35`, `envS*ao³*.06` | sheen at about 6–35% of physical |
| `amb(n)*ao*ao` | open-sky fill (P1/P2) |

## 7. Mechanism
- Produce parameters only.
- **Shoot depth:** each needle's index within the spiral, `m` in leaf.vs, gives a shoot-interior factor. It also feeds the thinning: when `uKn` widens needles, the factor shifts so the shoot mean stays put.
- **Hierarchical normals:** needle → shoot → tier/cone.
- Shared `light()`.

## 8. Checks
- Mean luminance of a conifer crown mask at 10, 40 and 120 m: it should stay flat across the `uKn` thinning steps (P10).
- Pine view: the conifer mass sits darker than the broadleaf masses and lands in zone III.
- Speckle statistic as in [leaves](leaves.md).
