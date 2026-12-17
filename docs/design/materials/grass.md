# Grass

Part of the [look design](../README.md). Shaders: `grass.vs.glsl` and `grass.fs.glsl`. **The user rates grass as the best-looking element.** Changes here are plumbing (shared light, a physical directional response) that keeps the current look, not a restyle.

## 1. What painters do
- **Planes before blades.** A field is a few large planes, each angled slightly differently to the light. Each clump is *darker and warmer at the bottom* and lighter where the tops catch light. Tall grass is "a soft-edged block of colour with a dark lower half and a lighter, more broken top". ([Painting Pro Guide: grass](https://paintingproguide.com/how-to-paint-grass-in-oil-painting-tips/), [Prominent Painting: natural grass](https://prominentpainting.com/how-to-paint-natural-grass-in-acrylic/))
- **Dark under-layer first.** "Grass often looks flat because you are using a single shade of green and ignoring the dark under-layers." Shadow masses make the grass sit *in* the scene.
- **Distance:** cooler, lighter and softer as the field recedes. Strokes turn horizontal in the distance and vertical in the foreground. Far fields become a blur of green and yellow.
- **Irregularity:** dense and sparse areas, dry stalks and seed heads.

## 2. What photographs and measurements show
- **The hot spot (opposition effect).** A grass canopy is *brightest looking directly away from the sun* (sun behind the viewer), because every visible blade is lit and its shadow is hidden behind it. Looking toward the sun, the same field is several times darker, with translucent glow and specular glints on the blades.
  - Single blades are close to Lambertian; the retro-reflection is a *canopy* effect, and it is stronger in long, tilted grass.
  - The visible-band difference between backscatter and forward scatter can reach 95% at 45°.

  ([Wikipedia: opposition surge](https://en.wikipedia.org/wiki/Opposition_surge), [ES 771 lecture](http://academic.emporia.edu/aberjame/remote/lec10/lec10.htm), [grass retroreflection, J. Photonics Energy 2025](https://www.spiedigitallibrary.org/journals/journal-of-photonics-for-energy/volume-15/issue-3/032702/Impact-of-grass-retroreflection-on-bifacial-solar-panel-electricity-yield/10.1117/1.JPE.15.032702.full), [Hapke 1996: shadow hiding](https://www.sciencedirect.com/science/article/abs/pii/003442579500257X))
- **Consequence for our screenshots:** in the golden-hour frame, the sun is behind the camera, so the field is in its hot spot. It *should* be bright and flat, with little visible shadow. What makes it look wrong is the orange cast (no white balance) and the lack of depth inside the grass, not the flatness itself.
- Ghost of Tsushima: **clumps** own colour, height and lean; AO comes from blade height × local density; distant terrain blends toward the tip colour. ([grass summary](https://jairsantana.com/posts/grass/))

## 3. Counterpoints
- The hot spot is narrow (a few degrees of sharp peak, plus a broad lobe). Exaggerated, it reads as a spotlight around the camera's shadow.
- Dry grass in late summer is much lighter (albedo 0.25–0.35) and straw-coloured. That is a legitimate bright plane, not a calibration error.
- Don't break what works: the current clump colouring, seasonal seed heads and blade height ramps stay.

## 4. Parameters (target)

| Parameter | Value |
|---|---|
| `albedo` | fresh 0.04–0.08, 0.07–0.12, 0.02–0.05; dry 0.20–0.35 straw; seed heads by species (current values) |
| `trans` | 0.08–0.15, green-dominant for fresh grass; dry grass glows golden when backlit |
| `rough`, `sheen` | 0.35–0.5 cuticle; grass blades are waxy, with glints in forward scatter |
| `ao` | blade height × local density (already `vC.z`) × scene sky visibility |
| canopy hot spot | a view-dependent canopy term: `1 + k·exp(-angle(V, -L)/w)`, where angle(V, −L) is the angle between the view direction and the direction away from the sun; `k` grows with height and density, `w` about 5–10° |

## 5. Current implementation and gaps

| Now | Issue |
|---|---|
| `alb*vec3(1.5,1.5,.5)*uLE*(bk*.85+.13)*sh*vC.x` | the translucency is boosted yellow and has a constant 0.13 floor, so it shows even without backlight. Part of the golden-hour orange. |
| `nl=clamp(d*.8+.2)` | a wrap fill on the front face |
| `sp = pow(...,26)*(.03+.2*uWet)` Phong | a small spec; no sky sheen at grazing angles |
| `amb(n)*vC.z*1.05` | open sky × blade AO; grass under a tree gets open-sky fill (but the canopy map already modulates *placement*) |
| no hot spot | the directional character of a field is missing (bright away from the sun, dark and glinting toward it) |

## 6. Mechanism
- Grass keeps its own colour logic. It produces parameters, and the shared `light()` adds:
  - scene sky visibility;
  - a physical thin-sheet transmission with no floor;
  - the cuticle sky sheen;
  - a **canopy hot-spot factor**, a small analytic term applied to the direct and sky-diffuse parts, scaled by density.
- **Distance:** blend toward the terrain at the existing switch, keeping the mean, including the mean of the hot-spot response.

## 7. Checks
- A/B images must keep the current grass look in neutral light: PSNR against the current render in the "summer" and "ground" views at midday with the sun to the side. It should change only in the shade.
- Two views of the same field with the sun behind and then ahead of the camera: the measured luminance ratio should be 2–4× (from the measurements).
- Golden hour: shaded grass has blue-side chroma, sunlit grass orange-side (P4).
