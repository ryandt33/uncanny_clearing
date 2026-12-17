# Flowers

Part of the [look design](../README.md). Shader: `flower.fs.glsl` (procedural petal shapes per species `vC.z`). Placement and thinning: `flower.vs.glsl`.

## 1. What painters do
- **Size, spacing and temperature by distance.** Larger and warmer near; smaller, cooler and lighter toward the horizon. Overlap them, and leave sparse areas. The middle ground holds the densest mix. ([Step by Step Art: meadow in oil pastels](https://www.stepbystepart.co.uk/painting-a-vibrant-meadow-in-oil-pastels.html), [Pink Creative Crab: poppy painting](https://pinkcreativecrab.com/poppy-painting/))
- **Only a few flowers are pure colour.** "Most are muted, more so as they recede; size and detail shrink with distance." They are painted as blobs of light and dark, saturated and muted, mixed according to distance. ([painting from a photograph](https://janecrathernpop.wordpress.com/2016/03/07/4-5-3-painting-from-a-photograph/))
- **Distant flowers almost merge with the sky,** with softer edges. Small dark accents (burnt umber) at the petal bases.

## 2. What photographs and measurements show
- In the reference flower-field photo, flowers *sit in* the grass: stems and blades cross in front of them, and the ones lower in the sward are shaded. Density appears to rise with distance (grazing view), and colour converges into a texture.
- **Poppy petals** are thin and densely pigmented, with strong internal scattering. Their reflectance and transmittance match a three-layer slab model. They are strongly *translucent*: a backlit poppy glows like stained glass. ([Stavenga 2018: vividly coloured poppy flowers](https://link.springer.com/article/10.1007/s00359-018-01313-1))
- **Conical epidermal cells** give the velvet look: they *reduce gloss*, scatter light over wide angles and deepen saturation. Smooth petals (buttercup) are *glossy*, with an angle-dependent white reflection. ([Lunau 2025](https://onlinelibrary.wiley.com/doi/10.1111/plb.70050))
- Flower colour is the legitimate saturation peak of the frame (P6), but only in the colour channel the pigment reflects. A red poppy is about 0.4–0.6 in red and *very dark* in green and blue.

## 3. Counterpoints
- "Muted with distance" happens in reality through sub-pixel mixing with grass, occlusion by the sward and aerial perspective. It must not come from a desaturation slider.
- Mass flowering (the reference flower field) is a real phenomenon: some meadows really are saturated colour fields. The physics has to allow it; muting must not be forced.

## 4. Parameters (target)

| Species type | Albedo (linear) | Surface | `trans` |
|---|---|---|---|
| Red poppy | 0.45–0.6, 0.03–0.06, 0.02–0.04 | velvet (no gloss, broad sheen) | high, red (stained-glass glow) |
| Buttercup / yellow | 0.6–0.7, 0.45–0.55, 0.02–0.05 | **glossy** (smooth epidermis: white specular, rough 0.15) | medium |
| Blue (cornflower, harebell) | 0.08–0.15, 0.10–0.18, 0.35–0.5 | velvet | medium |
| White (daisy, umbellifer) | 0.6–0.75 neutral | matte | medium-high |
| Purple spikes (loosestrife) | current values ok; check against the measured range | matte | medium |

`ao`: the flower head's height relative to the local sward (from the grass height field), × scene sky visibility. Flowers low in the grass are shaded and partly hidden.

## 5. Current implementation and gaps

| Now | Issue |
|---|---|
| `c = alb*(uLE*(clamp(d*.75+.25)+bk*.5)*sh/PI + amb(n))` | **no AO at all.** Every flower gets full sun wrap plus full open-sky fill, so flowers look like evenly bright dots *on top of* the grass (screenshots 1 and 9). |
| one lighting model for all species | no gloss for buttercups and no velvet for poppies |
| `bk*.5` backlight, independent of petal thickness | translucency not tied to species |
| albedos | mostly in range; the white daisy at 0.74 is plausible |

## 6. Mechanism
- Flower heads produce parameters. `ao` comes from the head height within the sward (the grass height field is already available in `flower.vs` through the meadow map `uM`).
- Petal model: velvet (broad sheen, no gloss) or glossy (f0 0.04, rough 0.15), plus a thin-sheet transmission tied to species.
- Shared `light()` with sky visibility, so flowers under a tree edge dim with everything else.
- Far: keep the current coverage-preserving thinning. Check that the mean colour of a flower-field patch at 60 m matches the mean of the full-detail render.

## 7. Checks
- Screenshot 9 view: poppies inside the sward show a spread of brightness (low ones shaded), not uniform red dots.
- A backlit poppy view: the petals glow red against darker grass.
- A buttercup patch in side light shows white glints.
- Chroma histogram: flowers hold the top of the chroma range, with foliage in the middle (P6).
