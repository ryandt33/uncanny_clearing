# Water (pond now; brook and stream later)

Part of the [look design](../README.md). Shaders: `water.vs.glsl` and `water.fs.glsl`. Reflection texture `uRf`, from the half-resolution, ripple-blurred reflection pass in the renderer. The user reports that the pond often looks "flat, like epoxy".

## 1. What painters do
- **Reflections drop straight down,** the same height as the object, and are *softened*: light objects reflect darker, dark objects reflect lighter. A dark green tree reflects as a lighter, greyer green. ([Lori McNee](https://lorimcnee.com/tips-for-painting-water-and-reflection/), [Watercolour Workout](https://watercolourworkout.substack.com/p/two-for-one))
- **Calm water:** vertical reflection columns; the surface itself is suggested by a few level strokes. **Wind:** broken horizontal strokes dragged across the reflections, and lines lifted out. ([Paul Cheney](https://paulcheney.ca/painting-water/))
- Carlson: calm water mirrors the sky and is light; **ruffled water is darker**.
- A pond is read mostly through its **reflections of the banks**, not through its own colour.

## 2. What photographs and physics show
- **Pond water is dark and coloured.** Humic (CDOM) water absorbs blue most strongly, so it turns yellow-brown and dark. Measured diffuse attenuation Kd (m⁻¹) ([water clarity](https://en.wikipedia.org/wiki/Water_clarity), via [csarko.sh: photorealistic water](https://csarko.sh/research/photorealistic-water-rendering)):

  | Lake | Secchi depth | Red (610 nm) | Green (545 nm) | Blue (465 nm) |
  |---|---|---|---|---|
  | moderately humic forest lake | 1.8 m | 1.1 | 1.5 | 3.5 |
  | small brown forest lake | 1.0 m | 2.4 | 3.7 | 8 |

  Rule of thumb: Kd ≈ 1.7 / Secchi depth; humic bog water is dark (absorbing), clay-turbid water is bright and milky (scattering). ([Lee 2015: Secchi depth theory](https://bpb-us-w2.wpmucdn.com/blogs.umb.edu/dist/d/1690/files/2015/08/Leeetal_2015_Secchi-24r1gkr.pdf))
- **Cat's paws.** A gust raises a patch of capillary ripples (wavelength under 1.7 cm) a few metres across, lasting seconds. The patch looks *darker*, because its ripples tilt the reflected sky away from the eye; its outline can brighten. When the gust passes, surface tension flattens the water "almost instantly" back to a mirror. Clean-water ripples lose about two thirds of their height in about 4 s. ([Natural Navigator: cat's paws](https://www.naturalnavigator.com/news/2017/11/cats-paws-on-water/), [Wikipedia: capillary wave](https://en.wikipedia.org/wiki/Capillary_wave))
- **Sheltered ponds are mostly mirror,** with the best reflections in the calm between gusts and at dawn and dusk.
- **Fresnel** (f0 0.02): looking down you see *into* the water; toward the far bank it becomes a mirror. That gradient across the surface is the strongest single cue.

## 3. What renderers do
- Fresnel blend of reflection and refraction; Beer–Lambert absorption plus single-scatter in-scatter over the real path length; SSR with a sky fallback; a swamp preset. ([Game Developer: deep water](https://www.gamedeveloper.com/programming/deep-water-animation-and-rendering), [engine PR](https://github.com/ArndRosemeier/Engine/pull/27))
- **Gusts as roughness, not tint:**
  - a world-space gust field drifting downwind drives ripple slope and roughness;
  - "painting patches dark looked like cloud shadows";
  - ragged-edged thresholds give scalloped patches;
  - patches cover about a third of the surface in light wind.

  ([Vind](https://github.com/Dooiereier/Vind), [brush3d cat's paws](https://github.com/CelestialLemon/brush3d-renderer/pull/44), [compline cat's paws](https://github.com/salvagedisc/compline/pull/32), [mobile-regatta](https://github.com/reederphill/mobile-regatta/issues/604))
- Small lakes look like ponds, not like a shrunken sea: no swell, few waves, mostly mirror ([Assisi #753](https://github.com/DaFrancc/Assisi/issues/753)).

## 4. Counterpoints
- **Clear upland pools and streams exist.** The brook will need low Kd and a visible bed. Water type must be a parameter (humic, turbid-clay, clear), not a constant.
- Mirror-calm water can look *fake* if it is perfectly still: keep a faint micro-ripple and floating debris and pollen.
- The half-resolution, ripple-blurred reflection pass is right for ruffled water and too soft for a mirror. Reflection sharpness must follow local roughness.

## 5. Parameters (target)

| Parameter | Value |
|---|---|
| `f0` | 0.02 |
| absorption Kd (m⁻¹, R/G/B) | pond (2026-12-18, user's choice): lightly algal green, a muted Suzhou-canal jade, 1.7 / 1.15 / 1.4 with in-scatter (.02,.033,.027); formerly humic 1.5 / 2.2 / 5; clear brook: 0.35 / 0.08 / 0.06 (pure-water-like); clay-turbid: 1 / 1 / 1.3 with high scattering |
| scattering | single-albedo in-scatter colour: olive-brown for humic, from Kd and a scattering ratio |
| roughness | 0.01–0.02 calm; 0.08–0.15 under a gust patch; driven by the gust field |
| ripple slope | calm micro-ripple at about 10% plus the gust field |
| reflection | sharp where calm (full-resolution or SSR detail), blurred where rough |
| shore | see [pebbles](pebbles.md): wet band, contact rings around reeds and stems |

## 6. Current implementation and gaps

The structure is good: Fresnel (f0 0.02), refraction to the bed (4-step depth iteration), Beer–Lambert `T3`, an in-scatter body, caustics, rain rings, splash rings, ice and foam.

| Now | Issue |
|---|---|
| `T3 = exp(-pth*vec3(1.02,.66,.86))` | **3–5× too clear and the wrong hue** (green transmits best; blue almost as well as red). The bed shows everywhere: the "epoxy" look. |
| `body = vec3(.014,.020,.013)*...` | in-scatter very dark and green-grey; no humic brown |
| `W = .25+uWind` ripple amplitude everywhere, plus normal-map ripples at `k=.05+.16*uWind` | uniform ripples; no calm mirror areas, no gust patches |
| `uRf` half-resolution, ripple-blurred | the mirror is never sharp, so the banks are not recognisable in the reflection |
| `bl` bed lighting with caustics `cs` up to ×1.8 | strong caustics on a turbid pond floor are unrealistic beyond the shallow margin |
| `amb(vec3(0,1,0))` | open-sky body and bed fill (P1) |
| lily pads (separate) | glow pale; need the [leaf](leaves.md) model with a waxy cuticle (rough 0.15, strong sky specular), dark green albedo, edge curl, contact shadow on the water |

## 7. Mechanism
1. **Water type** parameters (Kd, scattering) per water body. The pond is now lightly algal green-teal (the user preferred it to humic tea-brown).
2. **Gust field:** a 2D world-space field drifting with `uWd`. It drives ripple slope and roughness, never colour, and decays by surface tension (about 4 s) after a gust.
3. **Reflection sharpness:** blend the full-resolution reflection (or SSR on the main depth buffer) with the blurred `uRf` by local roughness.
4. **Shared air and sky:** body in-scatter lit by the shared sky irradiance × sky visibility (banks shade the pond edges).
5. **Caustics** only where the path is short (under about 0.3 m) and the sun is unshadowed.
6. **Lily pads** move to the leaf material with a floating-leaf preset, plus a contact shadow on the bed.
7. **The brook later** uses the same model with a clear water type, a flow field driving the normals and foam, and the pebble system for the bed.

## 8. Checks
- Screenshot 9 view: the bed is visible only within about 0.3–0.5 m of the shore, and the middle is dark olive-brown with bank reflections.
- Fresnel gradient: the near water shows into the pond; the far water mirrors the bank.
- Gust patches appear, travel downwind and relax to a mirror within seconds; no darkening tint without ripples.
- The reflected treeline is recognisable (a sharp mirror in the calm) and softened lighter, per the painters' rule (this falls out of Fresnel plus in-scatter).
