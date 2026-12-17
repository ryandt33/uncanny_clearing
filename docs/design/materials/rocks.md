# Rocks and boulders

Part of the [look design](../README.md). Shader: `solid.fs.glsl`, the `vM<1.5` branch (triplanar rock layer 8, crevice moss).

## 1. What painters do
- **Three planes, one dominant.** Top (light), side (mid-tone, usually the largest area) and bottom (shadow, darkest). Even round boulders have planes; the terminator falls on a plane edge, and cracks and cast shadows change direction where they cross a plane. ([John Muir Laws: drawing rocks](https://johnmuirlaws.com/how-to-draw-rocks/), [Landscapes in Pastel: rocks](https://landscapesinpastel.blogspot.com/2010/05/chapter-fourteen-rocks.html))
- **Detail lives in the half-light plane.** Over-detailing every plane "destroys the illusion of light and shade". ([Painting Pro Guide: rocks](https://paintingproguide.com/how-to-paint-rocks-in-oil-painting-tips/))
- **One material across the light:** if the shadow is purple, the light side carries a lavender; never yellow in sun, blue in shade and red in the half-light.
- **Rocks don't float:** dark contact shadows at the base, with reflected light from the ground under the shadow side.
- **Natural rocks are muted** by dust, lichen and erosion. Lichen is a stippled, pale grey-green accent, kept subtle.

## 2. What measurements show
- **Lichen dominates the colour of exposed rock.** As little as 30% cover masks the spectrum of a flat rock, and 60–80% obscures even granite's features. Lichen and rock mix *linearly* by area, because the lichen layer is optically thick, so an area-weighted colour blend is physically right. Dark crustose lichen *darkens* pale granite. ([Ager & Milton 1987](https://pubs.geoscienceworld.org/seg/geophysics/article-abstract/52/7/898/68946/Spectral-reflectance-of-lichens-and-their-effects), [granite weathering and lichens](https://www.sciencedirect.com/science/article/abs/pii/0034425794900450), [Rautiainen 2024: lichen spectroscopy](https://onlinelibrary.wiley.com/doi/full/10.1002/ece3.11110))
- Granite and dolomite are among the brighter rocks; andesite and tuff are darker ([MDPI 2025](https://www.mdpi.com/2072-4292/17/12/1974)).
- Typical weathered and lichened field-boulder albedo is 0.15–0.30. Fresh broken granite is 0.3–0.4; wet rock is ×0.5–0.7 (low porosity, so it darkens less than soil).

## 3. Counterpoints
- A sun-bleached, lichen-free limestone *can* be near white (0.5+). That is a deliberate choice, not a default.
- **Screenshots 1 and 3:** the near-white rocks are the most obvious "pasted on" element. They are too bright *and* lit by open-sky fill while sitting in long grass. A rock half-buried in a sward sees much less sky on its lower half.

## 4. Parameters (target)

| Parameter | Value |
|---|---|
| `albedo` | granite or gneiss base 0.18–0.28, neutral to slightly warm; × linear area mix with lichens (crustose grey 0.25–0.35, crustose dark 0.06–0.10, foliose yellow-green 0.2–0.3) |
| `rough` | 0.7–0.9; polished or wet facets 0.3 |
| `porosity` | 0.3–0.5 (wet → ×0.6–0.7) |
| `ao` | crevices from the triplanar height × burial (contact with the grass height and the ground) × sky visibility |
| lichen cover | by exposure: more on tops and the damp side, none where wet-polished |

## 5. Current implementation and gaps

| Now | Issue |
|---|---|
| triplanar rock layer 8, crevice moss on upward faces | good structure. **Measure the layer's albedo**: the screenshots suggest it is about 0.5 or more |
| no lichen layer | lichen is the main colour-bearer of field rocks in reality |
| no contact or burial occlusion | rocks float on the grass: no dark ring at the base, no grass-height occlusion |
| `alb*=1-.42*uWet` | rock darkens like soil; should be less (low porosity) |

## 6. Mechanism
- Produce parameters: base albedo calibrated, lichen area mix by exposure mask, moss in crevices (existing).
- Burial occlusion uses the local grass height (from the meadow map) to darken the lower part of the rock. Contact occlusion comes from the visibility volume plus the screen-space GI near field.
- Shared `light()`; the bounce term gives the reflected light under the shadow side.

## 7. Checks
- Albedo view: rocks at 0.15–0.30 unless deliberately bleached.
- Screenshot 1 and 3 views: rocks sit in zone V (lit tops VI), not VIII; there is a visible dark contact band at the grass line.
- Grayscale squint test: rocks read as part of the meadow's value family, not as holes punched in it.
