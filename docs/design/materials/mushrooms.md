# Mushrooms

Part of the [look design](../README.md). Shaders: `shroom.vs.glsl` and `shroom.fs.glsl` (species-true shapes, per the realism feedback). Mushrooms are small accents; the risk is that they pop like the rocks and flowers do.

## 1. What photographs show
- **Caps are glossy** (fly agaric) or matte and velvety (boletes), and **glisten after rain**: colours intensify, with raindrops on the caps. Photographers polarise away the glare. ([Nature TTL: mushroom photography](https://www.naturettl.com/mushroom-photography/), [myconote: fly agaric](https://myconote.com/en/blog/fly-agaric-what-it-looks-like))
- **Age changes the cap:** fly agaric runs from scarlet to orange-red and pales with age. Rain washes off the white warts, and old caps flatten and curl up, holding water.
- **Gills and caps are translucent:** backlit gills look "almost like flames", and the cap edge glows with the sun low behind it. ([robertcanis: fungi photography](https://www.robertcanis.com/how-to-photograph-fungi))
- **Gills and stems sit in the cap's shadow,** much darker than the cap from a low angle.
- They are usually in dappled woodland light on litter, and colour reads best in soft, even light.

## 2. Counterpoints
- Mushrooms are where saturation is *earned* (P6), but only as *accents in shade*. A scarlet cap in deep woodland shade sits at a moderate value. It reads by hue, not brightness.
- Real gloss is a sky reflection: under a canopy it reflects the canopy (dark green), not white sky. This falls out of the shared specular plus sky visibility.

## 3. Parameters (target)

| Part | Albedo | Surface | `trans` |
|---|---|---|---|
| Fly agaric cap | 0.45–0.6 R, 0.05–0.10 G, 0.03 B (young) → paler orange with age | glossy cuticle: rough 0.2, f0 0.04; wet → 0.08 | medium (the cap edge glows) |
| White warts | 0.7 | matte | low |
| Bolete cap | 0.15–0.3 brown | velvety (rough 0.8, sheen lobe) | low |
| Gills | 0.5–0.7 cream / white | matte | high (flame-like backlight) |
| Stems | 0.4–0.7 | matte | medium |

`ao`: cap-over-gill occlusion (structural, strong), × litter contact × sky visibility.

## 4. Current implementation and gaps
- Check `shroom.fs`:
  - it uses `clamp(d*.75+.25)` wrap ("thin, slightly translucent flesh") and open-sky `amb` (the same pattern as the other foliage shaders);
  - gill occlusion under the cap needs verifying;
  - wet gloss and age variation.
- Move to the shared model: parameters only, with translucency as a back-face lobe.

## 5. Checks
- Woodland-shade view: the cap reads by hue at zone IV–V, not as a bright dot.
- After rain: caps glisten with a canopy-coloured reflection.
- Backlit: cap edges and gills glow.
