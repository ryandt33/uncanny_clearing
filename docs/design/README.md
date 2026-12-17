# Meadow look design

This is the design knowledge base for how the meadow is lit, how its materials behave, and how the image is formed. Every rendering change should trace back to a principle here. If a change contradicts one, either the principle or the change is wrong; settle which, and update this document.

- Source notes and citations: [../look-research.md](../look-research.md)
- Material chapters: [materials/](materials/)
- Research spikes: [research/leaves-and-snow.md](research/leaves-and-snow.md) (falling, drifting, piling and decaying leaves and snow, and how that motion can make the frame cheaper)

---

## A. Principles

Each principle gives:
- its **origin** (painting, photography or physics);
- its **counterpoints** (where it breaks or is easy to overdo);
- the **mechanism** that implements it in our pipeline;
- a **check** that shows whether it holds.

The rule underneath all of them: in realism mode we never paint a principle in. We implement the *physics or perception that causes it*, and the principle then emerges. Painters' rules are the diagnostic, physics is the mechanism.

### P1. One light for everything (Monet's "enveloppe")
- **Origin:** impressionism; Ghost of Tsushima's sky-visibility lighting.
- **Rule:** every surface is lit by the *same* sun, the *same* sky and the *same* air. No material has a private ambient, fog or tint.
- **Counterpoint:** coherence is not uniformity. Local light such as dappled pools, bounce off a sunlit bank, or the backlit glow of a leaf must survive. The rule is shared *sources*, not shared *results*.
- **Mechanism:**
  - Shared fields, read by all shaders through one include (`light.glsl`): sun and shadow (the cascades plus the tile early-out), the sky-visibility volume (§B2), the sky radiance as SH, and the aerial-perspective volume (§B4).
  - No shader may sample the sky panorama directly for lighting.
- **Check:** grep for ad-hoc `skyL(` calls and private fog/tint factors in material shaders; the target is zero. Light every material in the false-colour zone view under one sun and sky; the results should differ only by albedo and orientation.

### P2. Brightness comes from how much sky a surface sees (Carlson's theory of angles)
- **Origin:** Carlson's four planes, lightest to darkest: sky, ground, slopes, uprights.
- **Rule:** the brightness of indirect light is set by the open sky a point can see, weighted by its orientation.
- **Counterpoints:**
  - Local colour can invert the order: snow, a white rock, bright autumn foliage.
  - Low sun lights the uprights and casts the ground into shade.
  - Wet or calm water mirrors the sky and can be the brightest plane.

  So the bands must be an *outcome*, never forced.
- **Mechanism:** the sky-visibility volume × the sky SH, cosine-convolved with the surface normal (§B2), plus crown and grass self-occlusion (§C4).
- **Check:**
  - On a clear midday "wide" view, the measured mean luminance should order sky > meadow > treeline.
  - The darkest ground-shadow luminance should be at least the lit-treeline average.
  - In the false-colour view, treeline lands in zone III–IV and open meadow in V–VI.

### P3. Massing: detail lives inside value groups
- **Origin:** "paint the shapes of light and dark the leaves make, not the leaves"; squinting.
- **Rule:** at any viewing distance, variation *within* a mass (one crown, one grass patch) is smaller than the contrast *between* masses. Variation inside a mass is mostly hue and texture; value variation comes from structure (depth in the crown, orientation), not randomness.
- **Counterpoints:**
  - Up close, real leaves do vary leaf to leaf: sun flecks and individual glints.
  - The rule is *scale-dependent*: the per-element variance must fall with distance in the way averaging in a pixel would make it fall, and no faster. Over-massing up close reads as a smooth lump (the "hedge ball" failure).
- **Mechanism:**
  - Per-element random value is at most ±8% (hue ±a few degrees). The rest comes from structural AO and orientation.
  - Filtering at distance is physically correct: normal-variance → roughness (Toksvig/LEAN), crown normals blended toward the crown shape as leaves drop below a pixel, aggregates for sub-pixel foliage.
- **Check:** compute the local luminance standard deviation inside crown masks at 3 distances. It should fall with distance roughly like the measured mean over a pixel footprint. Compare with the same statistic on the reference photos.

### P4. Shade is lit by the sky, sun by the sun (warm light, cool shade)
- **Origin:** plein-air painting.
- **Rule:** shadowed surfaces receive sky light (blue at midday, deeper blue at golden hour) plus bounce (green under trees, warm off sunlit ground).
- **Counterpoints:**
  - The effect is *subtle*.
  - Overcast inverts it, because the shade is relatively warm.
  - Strong bounce can dominate (Sorolla).
  - Never add a "cool tint to shadows" by hand.
- **Mechanism:** the physical sky SH (already blue) times visibility, plus sky-visibility-based bounce of the ground and canopy albedo (§B3). Partial white balance (§E2) keeps the overall cast in check.
- **Check:** at golden hour, the chroma vector of shaded ground should be on the blue side of the white point, and sunlit ground on the orange side.

### P5. The air is part of the picture (aerial perspective)
- **Origin:** Leonardo; every landscape painter; Hillaire 2020.
- **Rule:** in-scattered light and extinction along the view ray are applied to every surface, with the sun's shadows inside the air (god rays).
- **Counterpoints:**
  - On a dry clear day, haze at 100–200 m is *weak*. Rayleigh scattering is negligible at meadow scale, so the visible effect comes from aerosols and humidity.
  - Over-hazing turns everything milky. Haze strength must follow the weather and time of day (morning mist strong, dry noon weak) and never be a constant "depth tint".
- **Mechanism:** an aerial-perspective froxel volume (§B4) with aerosol density from the weather.
- **Check:** contrast of identical tree masses at 20, 80 and 160 m should fall off according to the haze extinction. The luminance of far shadows rises toward the in-scatter colour.

### P6. Physical albedo; saturation is earned, not assigned
- **Origin:** measured spectra; the polariser lesson.
- **Rule:** albedos come from measured ranges (§C3). Leaves and most foliage are dark: green reflectance is about 0.08–0.15 linear. Their apparent saturation is reduced by the sky sheen of the cuticle, as photographs show.
- **Counterpoints:**
  - Flowers, autumn leaves and lichen are genuinely saturated, and should be the saturation accents of a frame.
  - Photos that look rich are often polarised or graded. Our "realism" target is the unpolarised eye or camera, with grading as a style control.
- **Mechanism:** a calibration table per material in [materials/](materials/); a physical sheen lobe on foliage; an albedo debug view with out-of-range flags.
- **Check:** the albedo view has no material outside its measured range. The chroma histogram of a midday wide shot has most foliage at moderate chroma and flowers at the top.

### P7. Edges are lost far more often than found
- **Origin:** painting (lose 90% of edges); optics (veiling glare, aerial perspective, depth of field, pixel aggregation).
- **Rule:** an edge's contrast is what remains after the physics of distance, haze, glare and filtering acts on it. Nothing adds sharpness back to foliage.
- **Counterpoints:**
  - Up close, foliage silhouettes against the sky really are crisp.
  - Losing edges by blurring reads as smeared CG.
  - The mechanisms must be physical (haze, glare, filtering), or the result looks like a filter.
- **Mechanism:**
  - Remove or limit post-sharpening (`uSh2`) to non-foliage.
  - Veiling glare in the camera (§E3).
  - The aggregate filtering of P3; aerial perspective (P5).
- **Check:** gradient-energy spectrum of distant crown masks versus near ones; compare with the reference photos.

### P8. The camera is a model, chosen on purpose
- **Origin:** photography (zone system, local tone mapping, white balance).
- **Rule:** we simulate a good photographer's camera: exposure set from scene illuminance, partial adaptation to the illuminant, local tone mapping like a RAW developer, and highlights that roll off.
- **Counterpoints:**
  - The eye adapts more and sees more range than a camera.
  - Strong local tone mapping makes halos and an "HDR look".
  - Defaults must be subtle (the Lightroom default, not HDR art).
- **Mechanism:** §E.
- **Check:** in the false-colour view, the zone targets of P2 hold across time of day. There are no halos at the treeline against the sky (inspect the edge profile).

### P9. Coherence before effects; shared fields before per-material tricks
- **Origin:** engineering.
- **Rule:** a material may add only what is *specific* to its physics (transmission, porosity, sheen, flow). Everything general (sun, sky, bounce, air, camera) comes from shared fields, computed once and cached for as long as they stay valid.
- **Counterpoint:** a few materials genuinely need special treatment: water (refraction and reflection), and snow (subsurface scattering, glints).
- **Mechanism:** the material model (§C) as a single parameter set. Lighting through `light.glsl`. A route to shading once per pixel (visibility buffer / deferred) once every material speaks the model.
- **Check:** per-material shaders have no lighting code. Measured GPU time per frame falls as materials migrate.

### P10. Distance changes what a thing *is*, not just its size
- **Origin:** painting (simplify more as you recede); rendering (prefiltering, aggregates).
- **Rule:**
  - When elements fall below a pixel, render their statistics, not their instances: a crown becomes a volume of coverage, normal distribution and transmittance; grass becomes ground colour, roughness and a sheen.
  - Each switch must preserve mean colour, coverage and specular response, so it is invisible.
- **Counterpoint:** a switch that changes the mean or the silhouette pops. Aggregates must be verified against the full-detail render at the switch distance.
- **Mechanism:** the existing pixel-consistent thinning (cluster and needle stride with coverage compensation), plus aggregate shading terms (§C5).
- **Check:** PSNR/SSIM of the aggregate versus full detail at the switch distance, and the same mean colour per mask.

### P11. Temporal honesty
- **Rule:** nothing may rely on a noise pattern that only looks right in a still frame. Stochastic effects must converge under TAA, and wind motion must not alias.
- **Check:** the bench sequence: compare the mean of 16 frames against a single frame, and flicker metrics on fixed views.

---

## B. Light: the shared fields

All fields are read through `light.glsl` (to be created), which provides:

```glsl
vec3  sunL(P, N)       // sun radiance × shadow (cascades, tile early-out) × cloud shadow
float skyVis(P, N)     // cosine-weighted visibility of the sky from the visibility volume
vec3  skyIrr(P, N)     // sky SH irradiance × visibility (indirect diffuse)
vec3  skySpec(P, R, r) // prefiltered sky radiance × specular occlusion
vec3  bounce(P, N)     // sky-visibility-based bounce: ground and canopy albedo × incident light
vec3  air(P, c)        // aerial perspective: c × transmittance + in-scatter
```

### B1. Sun
- Shadow cascades plus the min/max tile early-out (already built), times cloud shadow.
- Transmission through leaves is a material term (§C), not a light term.

### B2. Sky visibility volume (new; the backbone)
- A 3D texture over the playable area: start at 2 m × 2 m × 1 m cells, about 80×80×24, using an RGBA16F view per cell.
- Contents: L1 SH of *visibility*, i.e. the directions that see the sky. Bent visibility is the fallback.
- **Built from:**
  - the terrain horizon, from the height map;
  - tree crowns as density ellipsoids, from the tree list (species, size, season: leaf-off crowns are thin);
  - the canopy map (`uCan`).
- **Rebuild:** a compute pass, only when trees grow or change season, or after a clearing. Spread it over frames, so it costs nothing on most frames.
- **Use:** `skyIrr = max(0, SH_sky ⊗ SH_vis)` convolved with the cosine around N. Specular occlusion comes from the visibility cone.
- **Near field:** screen-space GI stays for contact occlusion and short bounce. Its radius can shrink, because the volume handles anything over a few metres. That makes it cheaper.

### B3. Bounce
Following the "bounced sky visibility" idea from Ghost of Tsushima:
- incident sun + sky on the ground and canopy, × their mean albedo;
- re-emitted to points that *don't* see the sky (1 − visibility, weighted toward the down and side directions).

This gives green-gold light under crowns and warm light off sunlit grass into the shade.

### B4. Air (new)
- A froxel aerial-perspective volume, about 160×90×64 at native aspect, with depth slices growing exponentially from 0.1 m to about 2 km.
- In-scatter is computed from the sun (with a shadow lookup per froxel, which gives god rays), the sky SH, and aerosol density and phase from the weather.
- Applied to every surface and every transparent element.
- Replaces `fogc` and the `vol` pass.

### B5. Sky
- The panorama stays the source of truth for the sky's own appearance.
- Lighting uses its SH projection, computed once per sky update, plus a prefiltered mip chain for specular.

---

## C. The material model

### C1. One parameter set

Every surface feeds the same lighting function. The fields are:

| Field | Meaning |
|---|---|
| `albedo` | linear RGB diffuse reflectance, kept inside the material's measured range |
| `rough` | GGX roughness, already widened by normal variance (Toksvig) |
| `f0` | specular reflectance at normal incidence; 0.02–0.05 for all of ours (water 0.02, cuticle about 0.04) |
| `trans` | transmittance colour for thin translucent sheets (leaves, petals, grass blades); 0 for opaque |
| `sheen` | strength of the sky-reflecting cuticle lobe on vegetation (the polariser term) |
| `porosity` | how strongly the material darkens and smooths when wet (Lagarde) |
| `ao` | structural occlusion: crown depth, blade height × density, crevice; multiplies indirect light only |
| `N` | shading normal, after any crown or aggregate blending |
| `cov` | coverage, for alpha-to-coverage / aggregates |

### C2. The lighting function (one for all)

```
diffuse  = albedo/π · (sunL·max(N·L,0) + skyIrr + bounce) · ao
transmit = trans/π  · (sunL·max(-N·L,0)·g(V,L) + skyIrr(-N)) · ao   // thin sheet, view-weighted forward lobe g
spec     = sunL·GGX(N,V,L,rough,f0) + skySpec(R,rough)·F(f0,N·V)·specOcc   // sky sheen = this term on foliage
wet      = Lagarde two-layer: albedo·mix(1, 0.25, porosity·w); rough→0.05; f0→0.02 water layer
out      = air(P, diffuse + transmit + spec)
```

Materials only *produce parameters*: texture lookups, species variation, season, wetness. They do no lighting.

### C3. Calibration ranges

Linear albedo at about 550 nm-weighted RGB. Each material chapter refines its own row.

| Material | Albedo (linear) | Notes |
|---|---|---|
| Green leaf (top) | 0.05–0.10 / 0.09–0.15 / 0.03–0.06 | underside lighter; trans about 0.05–0.15 green |
| Conifer needle | darker than broadleaf, about 0.04–0.08 G | waxy bloom raises the sheen |
| Fresh grass | 0.06–0.12 G | dry grass 0.25–0.35, straw-coloured |
| Bark | 0.08–0.20 | birch bark 0.5–0.7 (the exception) |
| Rock (granite / lichen) | 0.15–0.35 | wet ×0.4–0.6 |
| Soil (dry / wet) | 0.10–0.25 / ×0.4–0.6 | |
| Flower petals | up to 0.5–0.7 in their dominant channel | the true saturation accents |
| Snow | 0.8–0.9 | high trans/subsurface; glints |
| Water | f0 0.02 | colour comes from absorption and in-scatter, not albedo |

### C4. Structural occlusion
Each kind of object supplies `ao` from its geometry, never from random values:
- **Crowns:** depth inside a fitted ellipsoid or density, plus shadowing between leaves.
- **Grass and plants:** relative height × local density.
- **Bark and rock:** crevices from the height or curvature texture.
- **Ground:** the canopy map plus the sky-visibility volume.

### C5. Filtering with distance
- Normal variance → roughness (Toksvig).
- Crown normals blend toward the ellipsoid as the projected leaf size drops below about 2 px.
- Aggregates keep the mean albedo, coverage, and the integral of transmission and sheen.

---

## D. Material chapters

Each chapter follows the same template:
1. What painters do.
2. What photographs show.
3. What renderers do.
4. Counterpoints.
5. Physical and measured parameters.
6. Our current implementation and its gaps.
7. Mechanism in the model.
8. Checks.

| Chapter | Status |
|---|---|
| [Leaves (broadleaf)](materials/leaves.md) | researched, design drafted |
| [Conifer needles](materials/needles.md) | researched, design drafted |
| [Bark and trunks](materials/bark.md) | researched, design drafted |
| [Twigs and branches](materials/twigs.md) | researched, design drafted |
| [Deadwood: stumps, logs, root plates](materials/deadwood.md) | researched, design drafted |
| [Grass](materials/grass.md) | researched, design drafted |
| [Flowers](materials/flowers.md) | researched, design drafted |
| [Ferns and understory plants](materials/ferns-plants.md) | researched, design drafted |
| [Ground: soil, litter, moss](materials/ground.md) | researched, design drafted |
| [Rocks](materials/rocks.md) | researched, design drafted |
| [Pebbles and shore](materials/pebbles.md) | researched, design drafted |
| [Water](materials/water.md) | researched, design drafted |
| [Snow and frost](materials/snow.md) | researched, design drafted |
| [Mushrooms](materials/mushrooms.md) | researched, design drafted |

---

## D2. Cross-cutting findings from the material research

Patterns that recur across chapters, and so belong in shared code:

1. **A private, open-sky ambient in every shader** (leaves, needles, twigs, bark, grass, plants, flowers, water, mushrooms), sometimes with a hand-made tint or desaturation (bark, twigs). The sky-visibility volume and `light()` remove all of them (P1, P2).
2. **A constant translucency floor with a yellow boost** (grass `(1.5,1.5,.5)*(bk*.85+.13)`, plants `(1.6,1.6,.5)*(bk*.7+.12)`, leaves `bk = -d*.75+.25`). This is the source of the lime ferns and the orange golden hour. Replace it with one physical thin-sheet lobe (back-face light only, the albedo's own spectrum).
3. **Wrap diffuse on the front faces** (`d*.8+.2` and similar) used as fake fill. Real fill comes from the sky and bounce.
4. **Specular scaled to 1–40% of physical** on leaves, needles, bark and grass. Restoring the cuticle sky sheen is the main fix for over-saturation (the polariser lesson).
5. **Random per-element value of ±25–30%** (leaves, needles, grass) where painters and physics want structural value (crown depth, clump side, blade height) and hue variation.
6. **Missing structural occlusion** where elements sit inside something: flowers in grass, twigs in crowns, rocks in grass, ferns under fronds.
7. **Uniform wetness** (`*(1-.38..42*uWet)`) instead of porosity: soil −45%, rock −30%, bark in crevices.
8. **The shore and water are calibrated as clear water with a drawn rim.** The fix is Kd, a gust field, a sharp mirror where calm, and a zoned shore with real pebbles.

**Performance link (P9):** items 1–4 are the same per-pixel work repeated in about ten shaders. Moving them into one shared function, fed by cached fields, is both the realism fix and the step toward shading once per pixel.

---

## E. Camera

- **E1. Exposure** from the scene's average illuminance, not its luminance, to avoid the albedo feedback loop of Infamous / Ghost of Tsushima. Highlights are clamped only when they exceed a threshold.
- **E2. White balance:** partial (about 70%) Von Kries adaptation to the sun + sky illuminant in Bradford LMS, folded into the input matrix of the tone map at no cost.
- **E3. Veiling glare:** a small wide-PSF fraction of the scene luminance added before tone mapping. It lifts the darks next to bright sky.
- **E4. Local tone mapping:** a bilateral grid in log luminance (about 64×32×64), blended with a wide Gaussian. Contrast and detail are separate controls, with Lightroom-default subtlety.
- **E5. Tone curve:** AgX, re-tuned after E1–E4. Saturation should then return close to 1, because the materials, not the curve, earn the saturation.
- **E6. Sharpening:** none on foliage; light sharpening only where TAA softens stable detail.

---

## F. Styles

Styles are interpretation layers over the same physical render. They are continuous controls, and presets are points in that control space. Details are in [../look-research.md §6](../look-research.md).

The physical render exposes separate **illumination** and **albedo** buffers, plus depth, normals, the sky-visibility value and a mass ID (crown, patch). Styles operate on those buffers. This is why the material model (§C) comes before styles.

### F.1 As built (first version)

The first version works on the tone-mapped image plus depth. It does not yet use the separate illumination and albedo buffers described above; that split is the next step. When every control is at 0, the style passes are skipped entirely, so Realism costs nothing.

**Passes.** When the style is on, `final.fs` draws into `sty` instead of the canvas, and three passes follow:

1. **`sst.fs`** (half resolution): the smoothed structure tensor of the colour gradients. It gives the edge orientation and anisotropy.
2. **`kuw.fs`** (full resolution, only when Abstraction > 0): an anisotropic Kuwahara filter with 8 smooth sectors over an ellipse aligned with the structure.
3. **`sty.fs`** (to the canvas): value massing, palette, lost-and-found edges, the transparent-pigment medium (Bousseau 2006 density model) and LIC brush streaks.

**Controls.** Six continuous controls, eased so that a change is a smooth transition: Abstraction, Value massing, Edges, Palette, Paper and Brush strokes. Watercolour, Gouache and Oil sketch are presets in this space.

**Costs at 7680×2160 (RTX 4090).**

| Configuration | Added cost |
| --- | --- |
| All style layers except Kuwahara | ≈1.4 ms |
| Kuwahara pass | ≈4 ms |

**Cut paper (`pl.fs`, `pm.fs`, the paper block in `sty.fs`, palette in `paper.glsl`).**

- **Sheets:** each sheet is the nearest of 21 construction-paper colours (Oklab, chroma weighted) to a smooth colour field.
  - The field is built at 4 px (1080p) per texel.
  - An edge-aware blur smooths it, weighted by depth with a capped penalty, so leafy edges against the sky blend.
- **Matching:** before matching, the field is scaled toward a mid-grey mean, so a dusk scene is not all black paper.
- **Cutting:** sheets are cut at full resolution.
  - Edges get a piecewise-linear snip displacement, re-seeded at every stop-motion step.
  - A sheet that is more than about 15% in front of its neighbour (in the blurred depth) gets a torn white rim and casts a shadow down and to the right.
  - A lighter piece at the same depth casts a thin shadow.
- **Stop motion:** the picture updates 12 times a second. Between steps every style pass but the last is skipped.
- **Cost:** about +6.4 ms at native resolution.
- **Lessons:**
  - Blur taps placed on texel centres alias per-texel canopy holes into a checkerboard of rims. Keep taps off the centres.
  - Matching sheets per pixel, without the smooth field, gives camouflage, not paper.

**Lessons from the Kuwahara pass.**

- It must keep its 8 sector sums in packed vec4 lanes. As arrays indexed in a loop, the sums compile to private memory under WGSL, and the pass cost 26 ms.
- A half-resolution Kuwahara pass costs about 2 ms less but visibly softens oil-sketch edges, so it stays at full resolution.
