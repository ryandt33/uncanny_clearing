# Dusk, water and stream review

## Where to look

| Area | Source | Work and failure modes |
| --- | --- | --- |
| Atmospheric lighting | [weather.js](../../src/sim/weather.js) and [pano.fs](../../src/gl/shaders/pano.fs.glsl) | Direct sun and moon, shadow strength, optical depth and residual sky light. Check the handover after the solar disc disappears. |
| Exposure | [renderer.js](../../src/gl/renderer.js) and [scene.glsl](../../src/gl/shaders/scene.glsl) | An incident-light estimate is adjusted for snow and a fan of 12 sky-visibility probes. The surface receives the actual sky textures and spatial shading. |
| Water geometry and shading | [water.fs](../../src/gl/shaders/water.fs.glsl), [sky.fs](../../src/gl/shaders/sky.fs.glsl) and [reflection demand](../../src/gpu/reflection.js) | A flat mirror, projected surface normals, filtered reflection, refraction, absorption, in-scatter, direct specular light, ice and litter. Screen-space transmission can miss hidden or off-screen objects. |
| Current | [flow.js](../../src/world/flow.js), [solid.js](../../src/world/solid.js) and [water.fs](../../src/gl/shaders/water.fs.glsl) | A static current over the actual channels drives traveling surface detail. Obstacles need the same placement in the mesh and velocity field. |
| Banks | [pebbles.js](../../src/world/pebbles.js), [pebble.fs](../../src/gl/shaders/pebble.fs.glsl) and [solid.fs](../../src/gl/shaders/solid.fs.glsl) | The mesh and water sample different resolutions of the same bed. Check angular depth intersections, floating gravel and overly bright submerged stones. |
| Verification | [lighting.mjs](../../tools/bench/lighting.mjs) and [lighting.py](../../tools/bench/lighting.py) | Matched cameras, metering controls, saved frames, measurements and plots. |

## What made late afternoon look like night

Three things coincided. First, the incident meter counted too much direct light after the surrounding trees had shaded the clearing. Second, the direct shadow multiplier dropped toward zero while the sun still contributed light and exposure was increasing. That produced a flash through the tree line. Third, single scattering in the panorama faded before the night sky filled in. The first attempt fixed the flash but left a deep trough after sunset.

The new meter discounts the typical obstruction by the surrounding woodland at low solar elevation, reaching its original direct estimate by about 21°. The existing visible-sky probes still respond to local cover. The sun retains its shadows while its energy falls with atmospheric transmittance and disc visibility. Moonlight begins to build while high air still catches the sun. A small term in the sky panorama approximates lingering scattered light. The height of the Earth's shadow near the horizon is approximately half the planetary radius times the squared solar depression in radians. Its exponential falloff uses a fitted 16 km length and the view ray's existing optical depth. The meter uses the same falloff. None of this adds a render target, a screen readback or a per-material atmospheric march.

The design follows the incident-metering discussion in [Patry, Real-Time Samurai Cinema](https://advances.realtimerendering.com/s2021/jpatry_advances2021.pdf) and uses [Wilkie and colleagues' fitted atmosphere](https://cgg.mff.cuni.cz/publications/skymodel-2021/) as a reference for post-sunset illumination. The fit here is an approximation for this scene. It has no absolute lux calibration and the horizon factor cannot tell when a specific gap in a moving crown reveals the sun.

### Isolated observations

The reference is revision `fa4f2da`. These tests use the original 29 m clearing on the RTX 4090, before changes to forest layout. Two fair-weather runs use the same wide view, paused time, 640 × 360 and five accumulated frames. Luma is the spatial mean of weighted tone-mapped RGB values on a 0–255 scale. The numbers describe the displayed picture. They do not measure physical radiance.

| Scene and simulation time | Solar elevation | Original | First revision | Revised twilight |
| --- | ---: | ---: | ---: | ---: |
| Mature, noon | +43.88° | 45.2 | 45.2 | 45.2 |
| Mature, 16:00 | +20.62° | 43.0 | 46.8 | 43.1 |
| Mature, 17:30 | +5.76° | 24.7 | 32.3 | 33.3 |
| Mature, 18:00 | +0.65° | 69.4 | 29.8 | 32.3 |
| Mature, 18:30 | −4.46° | 2.8 | 9.6 | 18.7 |
| Mature, 19:00 | −9.51° | 21.8 | 15.2 | 17.6 |
| Mature, midnight | −42.12° | 17.7 | 17.7 | 17.7 |
| Young, noon | +66.42° | 85.0 | 85.1 | 85.1 |
| Young, 19:00 | +7.40° | 46.4 | 59.0 | 59.8 |
| Young, 19:45 | +0.80° | 85.6 | 59.6 | 63.3 |
| Young, 20:15 | −3.26° | 8.3 | 24.9 | 40.7 |
| Young, 20:30 | −5.18° | 8.3 | 19.4 | 34.2 |
| Young, 21:00 | −8.73° | 32.1 | 27.0 | 33.2 |
| Young, midnight | −19.58° | 32.4 | 32.4 | 32.5 |

At 5-minute spacing, mature woodland remained between 32.3 and 34.6 from 17:05 through 18:00. It reached 17.2 at 18:40. A slight evening glow remains in the young clearing. A larger clearing or a change to canopy density can change the best low-angle exposure. Recheck the raised woodland horizon assumption on the integrated scene.

## Pond and shallow water

- Differentiate the existing smooth value-noise interpolation and ripple rings analytically. Each octave now evaluates one lattice. Local gust strength and the slowly changing bank envelope are held constant for that derivative. The original evaluated the whole surface three times, including repeated flow, gust, rain and splash work.
- Use a single refracted direction for the exact unpolarized dielectric Fresnel term and the path through the surface. The air-to-water ratio is 0.75, giving 2.04% normal-incidence reflectance. See [PBRT, specular reflection and transmission](https://www.pbr-book.org/4ed/Reflection_Models/Specular_Reflection_and_Transmission).
- Project the reflected world direction through the camera, soften the displacement against the bank and select the reflection mip from roughness and pixel density. Omit the solar disc in the mirror sky so the direct microfacet lobe supplies the glint once. The footprint is a small-scale approximation inspired by [Bruneton, Neyret and Holzschuch, Real-time Realistic Ocean Lighting](https://evasion.inrialpes.fr/Publications/2010/BNH10/). It reuses the reflection pyramid and stays within the mirror mask's supported four mip levels.
- Project the refracted ray to the local bed and reconstruct a candidate height from scene depth. Reject foreground stems and above-water samples. Near the viewport edge fade the shift over three offsets to limit stretching. The narrower initial fade smeared the last row of inlet stones. [Sousa, Generic Refraction Simulation](https://developer.nvidia.com/gpugems/gpugems2/part-ii-shading-lighting-and-shadows/chapter-19-generic-refraction-simulation) discusses screen-space leakage and masking.
- Apply exponential attenuation along a downward lighting path plus the upward viewing path. Keep the [selected pond jade](../design/materials/water.md) with RGB attenuation 1.70, 1.15 and 1.40 per metre. The clearer brook uses 0.86, 0.42 and 0.44. Both draw reflected and scattered light from the same sky and shadowed sun as the banks. These are appearance choices for a homogeneous approximation. See [PBRT, transmittance](https://www.pbr-book.org/4ed/Volume_Scattering/Transmittance).
- Pass an unwrapped azimuth around each lily pad. Correct the radial interpolation at the centre before evaluating curvature and veins. Soften the specular lobe as the pad shrinks. This removes a spiral highlight on the near pads.

The 12 matched 1440 × 810 water tests include overhead and grazing views, incoming and outgoing channels, rain, storm and ice. Near the pond at 13:18, mean luma changed from 62.6 to 62.7. At the inlet the lower-centre patch rose from 102.3 to 112.7 as more of the bed became visible. These observations predate the new brook current. The original `sky+water` interval included opaque-scene resolve work and reached roughly 1.06 ms at 7680 × 2160. The separate mirror pass was larger. The primary goal of this shader work is fidelity. The [GPU report](gpu.md) covers the cost of generating the mirror.

## Moving brook

The original 512² field spread its samples across all 160 m. With a channel sometimes little more than a metre wide, four or five samples had to describe the entire cross-section. The old texture frame also rotated about the world origin as the local flow turned. That stretched the pattern over bends and obscured the sense of downstream motion.

The revised [flow map](../../src/world/flow.js) packs two 20 × 160 m strips into a single 512 × 2048 RGBA8 texture. Each strip follows the general north–south drift of the centreline. It has a spacing of about 7.8 cm in X and Z, with some shear. One stores velocity, riffle strength and the transition into the pool. The other stores standing surface slope, aeration and the direction of the wake. The added GPU texture payload is 3 MiB. The bearing function and width assume the current channel layout. Check the field bounds when moving the brook.

- The northern branch flows into the pond. The southern branch flows out. Segment projection avoids speed steps between samples on the curved centreline. The model accelerates the middle of narrow reaches, leaves slack water at the banks and blends into a weak source and sink through the pool.
- The field and mesh share 36 seeded standing stones. The velocity perturbation uses the idealized [flow around a cylinder](https://web.mit.edu/fluids-modules/www/potential_flows/Lectures/lec10/lecture10.pdf#page=16). Add a slower turbulent region downstream, a bow and a pair of diverging wake crests. Speed and wake strength vary from reach to reach. The flat mirror remains consistent because these small waves change normals, without changing the mean water level.
- Two overlapping, advected fields move ripples and entrained air. This draws on [Vlachos, Water Flow in Portal 2](https://advances.realtimerendering.com/s2010/Vlachos-Waterflow%28SIGGRAPH%202010%20Advanced%20RealTime%20Rendering%20Course%29.pdf) and the separation of scales in [Real-time Simulation of Large Bodies of Water with Small Scale Details](https://diglib.eg.org/items/d0320015-4b07-416b-8f41-047485c9f7f3). Large foam patches in the first trial and a dotted grid in the second were both visible from above. The selected version uses a fixed axis per wake, distorted fine streaks and a separate breakup scale. Light comes from the local sky and shadowed sun. The velocity and slope fields are approximations for a fixed bed and do not simulate changing discharge.
- The same mineral texture gives nearby bank rocks and pebbles a fine grain. A submerged stone has a much weaker reflecting boundary than a polished stone in air. Use a fitted normal-incidence reflectance of 0.004 underwater and suppress the previous second sky reflection. The water surface still supplies its own air–water reflection.
- An archived control shows triangular bands where displaced snow intersected the flat ice plane. Match full snow cover at 3 cm and fade across the depth contact. The underlying geometry still consists of two surfaces, so inspect shallow margins during thaw.

A CPU read of the filtered map found forward flow at all 394 tested outlet points and 378 inlet points, excluding the pond and map boundaries. Median centreline speeds were 0.371 and 0.374 m/s. The corresponding mean speeds at a 0.7 m lateral offset were 0.112 and 0.089 m/s. The 36 stones all had greater aeration 30 cm downstream than 30 cm upstream. The pond centre had zero foam and zero brook weight.

The motion control held each of two cameras downstream of a stone and looked back up the channel. At 1280 × 720 and 30 sampled instants/s, the expected motion in the lower centre is down the picture. Dense optical flow on the fixed rectangle x = 500–804, y = 425–694 gave a median vertical motion of 1.61 px/frame at the outlet and 1.93 at the inlet among pixels moving over 1 px/frame. The median fraction moving downstream exceeded 99% across the 59 frame pairs for both cameras. This checks apparent motion with temporal history enabled. It says nothing about the hardware's achievable display rate.

## Reproduction

Run the development server, then use its URL in these commands. The fixed control locks incident exposure to the same scene's noon value and disables the local tone lift. The sky visibility and snow terms remain active and are logged. Both metering modes use the benchmark path.

```sh
node tools/bench/lighting.mjs http://127.0.0.1:5173 .bench/lighting-quick quick gpu
node tools/bench/lighting.mjs http://127.0.0.1:5173 .bench/lighting-auto dusk gpu auto
node tools/bench/lighting.mjs http://127.0.0.1:5173 .bench/lighting-fixed dusk gpu fixed
node tools/bench/stream.mjs http://127.0.0.1:5173 .bench/stream-quick quick gpu
node tools/bench/stream.mjs http://127.0.0.1:5173 .bench/stream-motion motion gpu
python3 tools/bench/lighting.py .bench/lighting-auto --plot > .bench/lighting-auto/stats.csv
python3 tools/bench/lighting.py .bench/lighting-fixed --plot > .bench/lighting-fixed/stats.csv
```

`quick` saves 52 frames. `transition` samples every five minutes around the two tested sunsets. `dusk` covers three seasons and three cameras, hourly over a full day and every five minutes from 15:00 to 21:00. `full` also includes the water shots. Use `gl` for the WebGL control. The Python report needs NumPy and Pillow, with Matplotlib optional for plotting. The charts show solar elevation, the meter's estimated direct and diffuse contributions, sky visibility, exposure, whole-frame luma and fixed regions. The crops stay fixed on the screen and can contain moving leaves or sky. Compare each camera with itself. Capturing frames and resetting simulation history are deliberately outside throughput tests.

## Floating leaves and thawing ice

The water originally drew three layers of uniformly sized ellipses on a 10 cm grid. [The water shader](../../src/gl/shaders/water.fs.glsl) now samples the same species silhouettes and veins as the live canopy. Three independently rotated grids share the litter amount and freshness in the simulation. Slack water holds more leaves, surface ripples displace their outlines, and ice freezes the displacement. Distant or unresolved leaves use average cover. Reusing the existing leaf array requires one additional sampler in visible water and no new allocation. The reflection-demand shader keeps its original projection and excludes this shading work.

The comparison covered thawing reeds, autumn reeds, an overhead pond, ice and a late bank. The visibly repeated brown ellipses near the inlet became smaller, irregular wet leaves with partial reflection. The fully snow-covered ice control was unchanged. These are still procedurally placed instances of the local litter density. An individual floating leaf cannot be tracked as the same leaf that fell from a particular branch.

The last close ice check isolated the grainy bands from direct sunlight and from the water pass. They survived with only diffuse ambient light on the ground. Very small changes in the upward snow normal were sampling widely separated azimuths of the sky panorama. Near-flat snow now blends towards a stable overhead sample for diffuse light. An independent issue exposed the submerged channel wall as a dark strip at a hard 3 cm depth threshold. The displaced snow and the water now use a consistent 12–30 mm transition, and the ice contact fade depends on the local snow cover.

Integrated stills at 1440 × 810 included winter, a frozen riffle, reeds in deep snow, partial thaw and floating litter. The sharp central bands disappeared. A faint seam can still be seen at the far edge of the frozen riffle, where the displaced terrain triangles intersect the flat water surface. Fine dotted shadow filtering remains visible in parts of the banks. The [settled snow cameras](../../tools/bench/settled.json) include the affected views. GPU diagnostics for these checks were collected on the RTX 4090.
