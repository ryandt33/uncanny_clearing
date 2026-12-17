# Twigs and branches

Part of the [look design](../README.md). Shader: `leaf.fs.glsl`, the `vTy>8` geometric-twig path (with `uTwig`). Main branches use `tree.fs.glsl` (see [bark](bark.md)).

## 1. What painters do
- **In leaf, structure is hidden.** "In summer it's one solid mass of foliage, so you can't see inside" (Hockney on the Warter trees). Summer foliage hides the tree's structure; only the lower, thicker limbs show, as *negative shapes* between foliage masses. ([Andrew Wright: bare branches](https://www.painters-online.co.uk/tips-techniques/nature/articles/the-appeal-of-bare-branches-by-andrew-wright/), [Wikipedia: Bigger Trees Near Warter](https://en.wikipedia.org/wiki/Bigger_Trees_Near_Warter))
- **Bare twig masses read as a colour haze, not lines.** "When seen as a mass, the branches of birch trees can take on a striking wine colour" (David Bellamy). Distant bare crowns are scumbled as a muted purple or greyed green into the sky, with a few sky holes; it is "virtually impossible to make out individual twigs at the extremity". ([Bellamy: winter trees](https://www.painters-online.co.uk/tips-techniques/watercolour/articles/painting-winter-trees-with-david-bellamy/), [KEM Studios: bare winter trees](http://kemstudios.blogspot.com/2017/12/a-tip-for-painting-bare-winter-trees.html))
- **Mass first, then carve.** Block in the whole crown as a mass, then cut branches into it with sky colour (negative painting). Individual twigs are never painted one by one.

## 2. What photographs show
- Birch crowns at distance form "a purple haze", and the twigs of closer trees "merge into a charcoal smudge against the pale winter sky". Willows make a golden haze. ([The Urban Countryman](https://theurbancountryman.weebly.com/blog/archives/01-2013))
- In leaf, branches inside the crown are in deep shade. They show as dark lines only through gaps, and are almost never lighter than the leaves around them.
- In autumn, as leaves thin, the twig structure appears *gradually*, dark against the remaining lit leaves.

## 3. What renderers do
- **Twigs thinner than a pixel can't produce a crown's density as geometry** (crucible PR: 1 cm twigs are under a pixel at 14 m and shimmer). Working fixes ([crucible twigs](https://github.com/codepawl/crucible/pull/2973), [city: bare crowns haze](https://github.com/nathanjmetz/city/pull/426)):
  - mip-filtered twig textures that blur into a haze;
  - **coverage boosted with distance and viewing angle**, so a far bare crown becomes a grey-brown veil;
  - a species haze colour.
- This is P10: below a pixel, render the statistics (coverage plus mean colour), not the instances.

## 4. Counterpoints
- Up close, the winter tracery *is* the beauty of a bare tree. It must stay crisp and resolved where it is larger than a pixel.
- Twigs are not invisible in leaf. Near the crown edge and in sparse species (birch, young trees) they show. The control is physical (occlusion and shade), not a visibility switch.
- The haze must not wash out the crown silhouette. Bare crowns against the sky need their sky holes.

## 5. Parameters (target)

| Parameter | Value |
|---|---|
| `albedo` | the species twig colour: birch wine-purple-brown 0.08–0.15; most species grey-brown 0.06–0.12; willow golden 0.15–0.25. Young shoots are lighter and warmer only by about 1.2×, not 1.25 × (0.95–1.65) as now |
| `rough` | 0.6–0.8; young smooth shoots 0.4 (a slight sheen) |
| `ao` | **crown depth** (the same field as the leaves) × leaf-presence occlusion (season `uLf.z`) × scene sky visibility |
| `cov` (far) | aggregate coverage: projected twig density per pixel, rendered as a crown-shaped veil once twigs fall below about 1 px; keeps the species haze colour |

## 6. Current implementation and gaps

| Now | Issue |
|---|---|
| `alb = uCb*(.95+.7*vC.x)*1.25*(.8+.3*sin(...))` | twigs are 1.2–2.0× the bark colour, *lighter than the leaves*: the red-brown "wireframe" over the autumn crown |
| no `ao` term at all on twigs | twigs inside the crown get full sky ambient and full sun wherever the shadow map has gaps; leaves get ao² |
| `Am = mix(Am, lum(Am), .5)*.85` | another private ambient tint (P1) |
| no far aggregate | distant bare crowns lose density (thin geometry), or shimmer |

## 7. Mechanism
- Twigs read the same crown-depth field and sky visibility as the leaves, plus leaf-presence occlusion: in full leaf, a twig at crown depth d is darkened by the expected leaf cover in front of it.
- Albedo is calibrated to the species table. The young-shoot lightening is small.
- **Far bare crowns:** past the twig-size-below-a-pixel distance, a crown veil (the existing crown ellipsoid, rendered with coverage from twig density and the species haze colour) fades in as the twig geometry thins. Mean coverage and colour are preserved (P10 check).

## 8. Checks
- Autumn view (screenshot 3): twig lines in the crown are darker than the surrounding leaves and visible only in gaps.
- Winter wide view: distant bare crowns read as tinted veils with sky holes, matching the photo references (purple-brown birch).
- Twig shimmer: frame-to-frame flicker metric on a winter view at 40 m.
