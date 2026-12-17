# Ferns and understory plants

Part of the [look design](../README.md). Shaders: `plant.vs.glsl` and `plant.fs.glsl` (ferns, bracken, broadleaf herbs, reeds; real geometry up close per the realism feedback).

## 1. What painters do
- **Form comes from angle and occlusion, not colour.** James Gurney, painting ferns in overcast light: "the fronds were roughly one colour, so the changes in lightness came from variations in the angle of the surface in relation to the sky [and] the degree to which they were overshadowed or occluded by fronds above them". This is P2 restated by a master. ([Gurney: ferns in overcast light](https://gurneyjourney.blogspot.com/2021/09/ferns-in-overcast-light.html))
- **Leaflet sides alternate.** One side of each pinna is darker, the other lighter and slightly yellower, and the pattern reverses across the main stem. Overlaps get darker green. ([Lizzie Harper: bracken and ferns](https://lizzieharper.co.uk/2021/08/illustrating-bracken-and-ferns/))
- **Backlit ferns:** keep the light holes crisp and bright and paint the shadow colour *around* the lit fronds. Background ferns are blue-green. ([Fearless Brush: backlit leaves](https://fearlessbrush.com/2020/10/25/painting-backlit-leaves-with-watercolor/))
- Soft shadows from one frond fall across its neighbours, and extra fronds are hinted in the shadow for depth.

## 2. What botany says
- **Shade plants are darker and thinner.** Shade-adapted leaves are larger and thinner, with **more chlorophyll (darker green)**, *thinner cuticle and less wax* (less surface reflection, so they look more saturated and velvety-dark), and a higher chlorophyll-to-carotenoid ratio. Sun leaves are lighter, waxier and sometimes red-tinged. ([Field Studies Council: sun and shade leaves](https://www.field-studies-council.org/resources/14-16-biology/photosynthesis/comparing-sun-and-shade/), [Gabriel Hemery: sun and shade leaves](https://gabrielhemery.com/blog/2011/06/20/sun-and-shade-leaves/), [Dörken 2018: silver fir sun and shade leaves](https://onlinelibrary.wiley.com/doi/full/10.1111/pce.13213))
- Thin fronds transmit well, so backlit bracken glows. Autumn bracken turns rusty orange-brown (already modelled with `vK.y`).

## 3. Counterpoints
- "Lime ferns" (screenshot 3) are not a fern problem; they come from the shared light being wrong. A constant yellow-boosted translucency floor in sunlight makes ferns glow even when front-lit.
- Up close, frond structure (the alternating pinnae) is the detail that sells realism. Massing applies to *colour and value variance*, not to the geometry.

## 4. Parameters (target)

| Parameter | Value |
|---|---|
| `albedo` | fresh fern 0.03–0.06, 0.07–0.12, 0.02–0.04 (current 0.036–0.13 G is right); shade-grown −15% and bluer; sun-grown +10% and yellower |
| `rough` / `sheen` | shade plants rough 0.5, sheen 0.6 (thin cuticle); sun plants 0.35, sheen 1.0 |
| `trans` | thin fronds 0.10–0.18; must vanish without backlight |
| `ao` | frond-over-frond occlusion (height within the plant) × sky visibility × the plant's own canopy (the existing `vC.w`) |
| pinna sidedness | alternating ±6% value across the rachis (the Harper pattern), structural |

## 5. Current implementation and gaps

| Now | Issue |
|---|---|
| `alb*vec3(1.6,1.6,.5)*uLE*(bk*.7+.12)*sh` | **the lime source:** a yellow-boosted (1.6, 1.6, 0.5) translucency with a 0.12 constant floor, applied in direct sun whether backlit or not |
| `clamp(d*.85+.15)` | wrap fill |
| `shadow(vP, vec3(0,1,0), ...)` | the shadow-bias normal is fixed upward; fine for bias, but leaves frond self-shadowing to the map |
| `amb(n)*vC.w*1.1` | open sky × the plant's own AO; no scene visibility. Ferns under trees get open-sky fill, yet they grow *because* of shade (the canopy map places them). |
| no sun/shade adaptation | the same albedo and gloss everywhere |

## 6. Mechanism
- Produce parameters. The sun/shade adaptation is read from the canopy map at the plant's root, which is already sampled in `plant.vs` (`can`).
- Translucency comes from the shared thin-sheet term: back-face light only, no floor, with the colour from the albedo's own spectrum (no hand-made yellow boost).
- Pinna sidedness as a structural value term.

## 7. Checks
- Screenshot 3 conditions: the ferns' chroma and value sit inside the range of the surrounding grass, not above it, unless backlit.
- A backlit fern view: fronds glow, shadow fronds are dark, and light holes are crisp.
- Albedo view: shade-placed ferns are darker than sun-placed ones.
