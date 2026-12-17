# Ground: soil, paths, leaf litter, moss

Part of the [look design](../README.md). Shader: `solid.fs.glsl`, the terrain branch (`vM<.5`): ground layers, the canopy map `can`, wetness and puddles, frost, snow drifts, and the pebble normal layer near water.

## 1. What painters do
- **The ground plane is the second-lightest plane** (after the sky) in Carlson's scheme. Its *shadows* are still lighter than the lit trees.
- **Dappled light is painted as pools with negative shapes:** irregular light patches of varied size, surrounded by deep shadow, and painted *around* (negative painting) so the light emerges from the dark. Too many highlights make it flat. ([cypaint: forest light](https://cypaint.com/article/how-to-paint-light-in-a-forest))
- **Shadows on the ground** are cool blue-grey glazes; direct sun is golden. Glaze rather than mix to avoid mud.
- **Leaf litter** is stippled and splattered as a texture field, never painted leaf by leaf. Add a few specific objects (acorns, cones, roots, fungi) to anchor it.

## 2. What photographs and measurements show
- **Wet soil is about half as bright.** Across 26 soils, wetting cut albedo by 32–58% (mean 45%):
  - Pima: 0.22 dry → 0.115 wet;
  - darkest: 0.067 → 0.026 in the visible;
  - sand: 0.25–0.45 dry;
  - dry clay: 0.15–0.35;
  - black organic soil: under 0.1.

  The mechanism is total internal reflection in the water films, which traps light. ([Arizona thesis: soil albedo](https://repository.arizona.edu/bitstream/handle/10150/191203/azu_td_hy_e9791_1996_31_sip1_w.pdf?sequence=1&isAllowed=y), [Gottschalk 2026 review](https://agritrop.cirad.fr/617107/1/Gottschalk2026%20Reflecting%20on%20surface%20albedo%20and%20climate.pdf))
- **Moss crusts:** 0.20 dry → 0.11 hydrated ([Xiao & Bowker 2020, via review](https://www.researchgate.net/publication/398827604_Reflecting_on_surface_albedo_and_climate)).
- **Dappled light (sun flecks)** under a canopy is the scene's strongest local contrast: 8–13 stops between flecks and deep shade.
- Under a closed canopy the light that isn't a sun fleck is low and green-tinged, because it has been transmitted through leaves.

## 3. Counterpoints
- Forest soil is dark organic matter (0.05–0.12). Meadow soil under grass is rarely seen bare. A bright path (0.2–0.3 dry) is a legitimate light shape.
- Sun flecks are *pinhole images of the sun*: round or elliptical, with soft edges set by the gap height. They are not leaf-shaped. Our shadow map produces them naturally if the filtering keeps their soft edges.

## 4. Parameters (target)

| Surface | Dry albedo | Wet | Porosity |
|---|---|---|---|
| Forest humus | 0.05–0.10 | ×0.5 | 1.0 |
| Meadow soil / path | 0.12–0.25 | ×0.5 | 0.9 |
| Leaf litter (brown, dry) | 0.10–0.20, warm | ×0.6 | 0.8 |
| Needle litter | 0.08–0.14, orange-brown | ×0.6 | 0.8 |
| Ground moss | 0.06–0.12 G, saturated | ×0.6 | 1.0 |
| Pebble shore / gravel | see [pebbles](pebbles.md) | | |

## 5. Current implementation and gaps

| Now | Issue |
|---|---|
| `ao*=1-.38*can.r` (end of solid.fs) | ground under the canopy is dimmed by a fixed 38%. A partial P2: no horizon, no crown shape, and the same factor in all lighting. |
| `lt = can.g*uLit*...` light term | canopy light pools exist; check they come from the shadow map, not a painted mask |
| `alb*=1-.42*uWet` (shared by solids) plus puddles | uniform darkening; should be porosity-driven (−45% on soil, much less on rock) |
| grass-to-soil switch in the distance | should keep the mean of the grass, including its hot spot (see [grass](grass.md)) |

## 6. Mechanism
- The ground produces parameters (layers, wetness via porosity). `ao` comes from the scene sky visibility plus micro-cavity terms. Remove the fixed `can.r` factor once the visibility volume exists; this is the reference case for the volume.
- Sun flecks: from the cascades with physically sized penumbrae. Check that PCF and the tile early-out keep the soft edges.

## 7. Checks
- False colour: an open meadow is zone V–VI; ground under a crown is III–IV, with sun flecks at VII–VIII.
- A path after rain: soil darkens about 45%, the gravel and rock edges less.
- No fixed canopy factor left in the shaders (grep).
