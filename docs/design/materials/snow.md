# Snow and frost

Part of the [look design](../README.md). Snow is not a separate shader: every material mixes toward a snow albedo using `uSnow`, drift depth `sD` on the terrain, ledges on bark, and frost `uFrost`.

## 1. What painters do
- **Snow is not white.** Sunlit snow is a barely warm white; pure white is reserved for the brightest highlights. At least three whites (blue-white, warm white, pure white). ([Samuel Earp: painting snow](https://samuelearp.com/blog/painting-snow/), [Artists Network: snow isn't always cool](https://www.artistsnetwork.com/art-mediums/pastel/snow-isnt-always-cool-tips-painting-snow-using-warm-colors/))
- **Shadows are sky-lit:** light blue to blue-violet on clear days, grey under overcast. They sit in the *upper-middle* values, never dark, and are full of warm reflected light. Common mistakes: shadows too blue, too dark, black or grey. ([Skyrye: drawing snow](https://skyryedesign.com/art/drawing/nature-plant/how-to-draw-snow/))
- **Sparkle comes from warm–cool contrast,** and at sunset the highlights take pink and orange.

## 2. What the physics shows
- In the visible, **snow albedo is above 97% and nearly Lambertian,** independent of grain size and angle ([Hudson et al. 2006](https://atmos.washington.edu/~sgw/PAPERS/2006_BRDF.pdf)).
  - Forward scattering grows with grain size and at grazing incidence.
  - There is a small backscatter peak.
  - Aged snow darkens mainly through *impurities* (dust, litter), not grain growth ([NASA: spectral BRDF of snow](https://ntrs.nasa.gov/citations/19890000947), [ISSW 2014: hoar](https://arc.lib.montana.edu/snow-science/objects/ISSW14_paper_P1.44.pdf)).
- **Surface hoar** departs from Lambertian scattering: it sparkles (glints from flat crystals).

## 3. Counterpoints
- An albedo of 0.97 needs the camera to be right (P8). With a global exposure, snow scenes go grey or blow out. Snow is the test case for exposure from illuminance.
- "Shadows too blue" is the painters' own warning. Sky irradiance plus bounce from the sunlit snow (very strong, since albedo is about 1) keeps them luminous and less blue. That bounce term matters more for snow than for anything else.

## 4. Parameters (target)

| Parameter | Value |
|---|---|
| fresh snow | 0.90–0.95 neutral (in our display range; physically about 0.97) |
| old snow | 0.75–0.85, with impurity tint (litter brown under trees) |
| rough / glints | 0.6 base; a sparse glint layer (stochastic micro-facets) for fresh and hoar snow, stable under TAA (P11) |
| forward lobe | mild, stronger for old and coarse snow |
| bounce | snow-to-snow bounce from `bounce()` with the ground albedo set to the snow albedo |
| frost | hoar on grass tips and leaf edges: albedo 0.7–0.85, sparkle, melts first where sunlit |

## 5. Current implementation and gaps

| Now | Issue |
|---|---|
| snow albedo `vec3(.82,.86,.92)` across materials; terrain `vec3(.78,.84,.93)`–`(.88,.90,.94)` | fixed cool-tinted albedo: the blue is baked into the material instead of coming from the sky light. Should be neutral, ≥0.9. |
| no glints | snow lacks its signature sparkle |
| global AgX exposure | snow scenes depend on the camera model (E1) |

## 6. Mechanism
- A neutral high albedo (from the shared snow parameters), so the colour comes from the sun, sky and bounce.
- A glint layer from world-space hashed facets (stable under TAA).
- Exposure from illuminance keeps snow at zone VII–VIII.

## 7. Checks
- Winter wide view: sunlit snow zone VII–VIII, shaded snow V–VI (upper-middle), with shadow chroma blue-violet but moderate.
- Snow albedo in the albedo view is neutral.
- Glint flicker metric under camera motion within the P11 bound.
