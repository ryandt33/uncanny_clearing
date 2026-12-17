# Pebbles and the shore

Part of the [look design](../README.md). Currently a pebble *normal layer* (`txn(...,6.)` where `pk>0`) in the terrain branch of `solid.fs.glsl`, forming a constant-width band around the pond. The user wants **real pebble geometry**, designed so the later brook and stream can reuse it.

## 1. What painters and observers note
- **A natural pond has no rim.** "In nature ponds bleed into marshy ground rather than ending abruptly"; "a wider, more gradual edge looks more natural than a thin ring". ([Urban Lotus: edging a pond naturally](https://urbanlotusproject.org/how-to-edge-a-pond/), [Wildby: wildlife pond edging](https://wildby.design/wildlife-pond-edging-ideas/))
- **Zones from dry ground to open water** ([Massachusetts pondshore community](https://www.mass.gov/doc/acidic-pondshorelakeshore-community-0/download), [Pond Informer: native edge plants](https://pondinformer.com/native-pond-edge-plants/)):
  1. upland grass;
  2. damp margin (rushes, spike-rush in saturated soil);
  3. exposed mud or gravel, wider when the water level drops in late summer;
  4. emergents (reeds, bulrush) standing *in* the shallows;
  5. floating leaves;
  6. open water.

  Shores scoured by ice or a changing water level are sparse and gravelly; gentle muddy shores are vegetated.
- **Mixed sizes, sorted by energy:** larger stones up the bank, finer gravel at the waterline (garden-design consensus; true sorting depends on wave energy, and a pond is low-energy, so expect a muddy, fine-grained edge with occasional stones). Clusters, not an even spread.
- **The painters' water rule applies at the edge:** wet stones go dark, and their tops catch a sky highlight.

## 2. What renderers do
- **Pebble banks sloping into the riverbed, with a wet-stone darkening band and silt; seasonal grey in rain and ice in winter** ([theCabin PR](https://github.com/barnabyg/theCabin/pull/81)).
- **Flattened, water-worn stones scattered without overlap,** with a packing control (below 1 lets them overlap and lean, like shingle) and wet darkening plus a water film ([rays.rust procedural pebbles](https://github.com/peterbraden/rays.rust/pull/108)).
- GPU-generated pebbles from control cages in a mesh shader ([procedural resurfacing](https://www.researchgate.net/publication/390922071_Real-time_procedural_resurfacing_using_GPU_mesh_shader)).
- Wetness follows Lagarde: porosity darkening, a water layer at f0 0.02, gloss toward 1, puddles and flood level as one "accumulated water" control ([Lagarde 3b](https://seblagarde.wordpress.com/2013/04/14/water-drop-3b-physically-based-wet-surfaces/)).

## 3. Counterpoints
- More pebbles is not more realistic. A pond edge is mostly **mud, roots and plants**, with stones in clusters. The current failure is *uniformity* (a constant band), not a lack of stones.
- Geometry only where it resolves. Below about 1.5 px a pebble is texture. The switch must preserve the mean colour and the wet sheen (P10).

## 4. Design
- **The shore is a field, not a band.** A signed distance to the water (already available from the height map and water level `WY`) plus noise-driven *zones*: mud, gravel, stone cluster, vegetated. The zone width varies 0.3–3 m along the shore, with occasional bare stretches.
- **Pebble instances:**
  - flattened ellipsoids with a few low-frequency displacements;
  - 3–4 shape archetypes × random scale (1–12 cm) and rotation;
  - scattered by a blue-noise density field from the zones;
  - sorted: finer near the water, coarse clusters higher;
  - partly *embedded*: centre below the ground by 20–50% of the height;
  - drawn as instanced meshes with distance-based thinning (the same pixel-consistent approach as the grass), handing over to the existing pebble normal layer below about 1.5 px.
- **Materials:**
  - pebble albedo 0.12–0.35 (mixed lithologies: grey, brown, the occasional white quartz);
  - roughness 0.6 dry;
  - porosity 0.4 → wet ×0.6, gloss 0.1;
  - wetness = f(height above the water line, splash noise, recent rain): a 5–20 cm darker band above the water;
  - submerged stones are shaded by the [water](water.md) optics (absorption and in-scatter), so they fade with depth.
- **Contact:** each pebble darkens the ground around it (a small baked contact term in the instance's ground footprint) so stones sit *in* the mud.
- **Reusable for streams:** the same instancing and wetness driven by a flow field later (spray band, moss on the stream-side faces).

## 5. Current implementation and gaps

| Now | Issue |
|---|---|
| pebble normal layer in a uniform band (`pk`) | **reads as a drawn outline** (screenshots 1 and 9) |
| no wet band | the edge has the same albedo at the water line |
| no zones | no mud, no gaps, no vegetated stretches |

## 6. Checks
- Screenshot 9 view: no continuous constant-width band; there are visible mud and vegetated stretches.
- Wet band visible after rain, narrower in dry weather.
- Mean-colour match across the geometry-to-texture switch.
- Perf: the pebble pass under 0.3 ms at native (instanced, mostly in the depth prepass shadow).
