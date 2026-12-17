# Look research: coherent light, natural materials, water, and switchable styles

Written 2026-12-17. It is based on the user's screenshots, on their reference photos, and on three passes of research: painting, photography, then rendering. It ends with an audit of our current light model and a ranked rebuild plan.

## 0. The diagnosis in one paragraph

Each surface computes its light alone. It gets direct sun, an ambient term sampled from the open sky, and a colour of its own. Nothing in that light comes from the scene: what blocks the sky above, what bounces nearby, how far away the surface is, what the eye is adapted to. Detail is also equally strong at every scale and distance: per-leaf, per-blade and per-pebble variation. The large structures are missing: masses in shadow, a dark treeline, haze layers.

Painters, photographers and the best real-time renderers all solve the same problem: they impose a **scene-scale value structure** first and let detail live inside it. Our weak frames show the missing structure. Our strong frames are the ones where backlight or haze happens to create it.

---

## 1. Painting and art technique

### 1.1 Values come from plane orientation (Carlson's theory of angles)
The sky is the light source, so the value of each plane depends on how much sky it faces. From lightest to darkest:
1. sky;
2. flat ground;
3. slanted planes (hills, banks);
4. upright planes (trees, trunks).

The darkest value in the ground plane is lighter than the lightest value in the trees. Painters keep each mass inside its own value band and vary colour, not value, within it. Upright masses are the darkest thing in a sunny landscape. Calm water mirrors the sky; ruffled water is darker.
- [Landscape Atelier: Carlson's theory of angles](https://thelandscapeatelier.com/2021/01/01/carlsons-theory-of-angles-an-introduction/)
- [Mark Norseth: model of the theory](https://www.marknorseth.com/carlsons-angles-and-consequent-values/)
- [Painting Lessons With Marla](https://paintinglessonswithmarla.com/56-carlsons-theory-of-angles/)

**For us:** this is exactly sky visibility (the cosine-weighted fraction of open sky each point sees). A tree flank sees about half the sky, and less still where other trees block it. Ground in the open sees all of it, ground under a crown little. If we compute that, the four value bands appear without any art direction.

### 1.2 Simplify into masses: "paint the shapes of light and dark the leaves make, not the leaves"
- Squint to group values.
- Aim for about four value shapes.
- Distant trees merge into a single mass.
- Vary hue *inside* a value family, never value.
- [Mitch Albala: simplification and massing](https://mitchalbala.com/book-excerpt-simplification-and-massing/)
- [Artists Network: see the forest not the trees](https://www.artistsnetwork.com/art-subjects/plein-air/see-the-forest-not-the-trees/)
- [M. Francis McCarthy: a landscape painter's guide to trees](https://mfrancismccarthy.substack.com/p/a-landscape-painters-guide-to-trees)

**For us:** our per-leaf random brightness (`vC.x`, about ±25% on albedo, plus texture `t.r`) is the opposite of massing. Leaf brightness should come from position in the crown (outer and sunlit versus inner and occluded). Per-leaf randomness should go mostly into hue, with small amplitude.

### 1.3 Lose most edges; sky holes are darker than the sky
- Soften or lose about 90% of edges and keep sharp edges only at the focus. Lost edges let a tree melt into its background.
- Only the largest sky holes in a crown are as light as the sky; small ones are darker. Sky holes appear mostly in the shadow side.
- [OutdoorPainter: 7 principles for a forest](https://www.outdoorpainter.com/7-principles-painting-forest-landscapes/)
- [OutdoorPainter: lost edges](https://www.outdoorpainter.com/why-this-works-lost-edges-graduated-chroma-for-depth/)
- [Michael Chesley Johnson: sky holes](https://mchesleyjohnson.substack.com/p/sky-holes)

**For us:**
- Small gaps in distant crowns should not show full-brightness sky. This is a coverage and aggregate issue: thinned or distant foliage should filter toward "crown seen through haze", not "leaf, then a hole, then sky".
- At 7680 px every edge is resolved and sharp, so an edge-softening term driven by depth and contrast is a realism tool, not just a stylisation tool.

### 1.4 Warm light, cool shade, and the effect is subtle
- Sun is warm and the skylight filling the shadows is cool; a red hat goes orange in sun and violet in shade.
- At sunset shadows can be warm themselves, but they are still cooler than the lit planes.
- Bounce can overpower the rule (Sorolla).
- Will Kemp: it is "much, much more subtle than people expect".
- [OutdoorPainter: Sorolla and the colour of light](https://www.outdoorpainter.com/sorolla-and-painting-the-color-of-light/)
- [Will Kemp: shadows in sunlight](https://willkempartschool.com/five-simple-steps-painting-realistic-shadows-in-sunlight/)

**For us:** golden hour is orange everywhere because our shadows are lit by an ambient term that was itself tinted toward the sun, and there is no white balance. Shade must be lit by the *sky* (blue at golden hour), and the camera should partly adapt to the illuminant.

### 1.5 Monet's "enveloppe": the same light spread over everything
- Impressionists unified a picture with one atmospheric light that touches every object; shadows are coloured, not black.
- Optical mixing of adjacent strokes brightens rather than muddies.
- [Wikipedia: Charing Cross Bridge series](https://en.wikipedia.org/wiki/Charing_Cross_Bridge_(Monet_series))
- [Weimar thesis on l'enveloppe](https://www.uni-weimar.de/uploads/tx_showcase/200519_Master_Thesis_MediaArchitecture_L_enveloppe_ANV.pdf)
- [Wikipedia: Neo-Impressionism](https://en.wikipedia.org/wiki/Neo-Impressionism)

**For us:** the "enveloppe" is in-scattered light along the view ray (aerial perspective), plus sky light as the shared fill. One physically based atmosphere term applied to *every* surface, foliage included, is the single cheapest coherence win.

### 1.6 Water as painters see it
- Reflections drop straight down.
- Light objects reflect darker and dark objects reflect lighter; water always softens what it mirrors (a dark green tree reflects lighter and greyer).
- Wind ripples are horizontal breaks across vertical reflections, and moving water stretches reflections vertically.
- [Lori McNee: water and reflections](https://lorimcnee.com/tips-for-painting-water-and-reflection/)
- [Paul Cheney: painting water](https://paulcheney.ca/painting-water/)
- [Russell Collection: water reflections](https://russell-collection.com/how-to-paint-water-reflections/)

**For us:** this is Fresnel (reflectance of 2% to 100% compresses the reflected range) plus turbid in-scatter (adds a floor that lifts darks), plus anisotropic ripple normals. Our pond shows neither a recognisable mirror nor the lifted darks.

### 1.7 Watercolour physics, which matters for the style modes
The effects, after Curtis et al.:
- wet-in-wet bleeding;
- **edge darkening** (the coffee-ring effect: pigment migrates to a drying edge);
- backruns and blooms;
- **granulation** (pigment settles in the paper valleys);
- dry-brush;
- glazing (transparent layers multiply).

Sources:
- [Curtis et al. 1997, "Computer-Generated Watercolor"](https://grail.cs.washington.edu/projects/watercolor/paper_small.pdf)
- [WPI: properties of watercolour](https://davis.wpi.edu/~matt/courses/watercolor/properties.html)

---

## 2. Photography

### 2.1 Foliage sheen: the polariser lesson
- Leaves have a waxy cuticle that reflects the *sky* as a fine sheen.
- That sheen washes foliage toward pale, milky, blue-grey, and it is there even on cloudy days.
- A polariser removes it, and saturation jumps. Saturating in post cannot reproduce that, because the white reflections remain.
- So what the eye sees without a filter is *less* saturated than the leaf pigment, and the desaturation is *view-dependent* (strongest at grazing angles and on wet leaves).
- [Todd Henson: polariser on woods](https://toddhensonphotography.com/blog/effects-of-polarizing-filter-waterfalls-woods)
- [Outdoor Photographer: fall colour filters](https://www.outdoorphotographer.com/photography-gear/photo-accessories/the-right-filters-for-fall-color/)

**For us:** our leaves have a small GGX lobe for the sun and an `envS` term scaled down to 0.06–0.15. Real leaves reflect about 4% of the *whole sky* by Fresnel at normal incidence and much more at grazing angles. Over a distant crown that is a large grey-blue veil. This is the main reason our distant foliage looks like saturated paint. *Raising* physically correct sky specular will *desaturate* foliage naturally and differently with angle, which a global saturation slider cannot do.

### 2.2 Dynamic range and placement (zone system)
- Zone V is middle grey. Zone III is the darkest *fully textured* shadow (dark foliage sits at III to IV); zone VII is the brightest textured highlight.
- Landscape photographers place the key shadow on III to IV and let sunlit gaps go to VIII or IX.
- [Wikipedia: Zone System](https://en.wikipedia.org/wiki/Zone_System)
- [photographyFYI: zone system exposure](https://photography-fyi.com/techniques/zone-system-exposure)
- Sunny forest scenes span 8–13 stops from shade to gaps; overcast spans 4–6. ([Fstoppers](https://fstoppers.com/education/5-weather-conditions-pros-hunt-and-how-use-them-715893), [Photosolutions: flat forest photos](https://photosolutions.co/posts/why-your-forest-photos-look-flat-and-what-the-light-is-actually-doing/))

**For us:** we can target zones directly.
- The treeline should land on zone III to IV.
- Open meadow should land on V to VI.
- The sky goes above that.
- Dappled sun pools can clip slightly.

Our current images put foliage at V to VI with lime highlights at VIII, which is too bright and too contrasty inside the mass.

### 2.3 Local tone mapping: why photos look natural and games don't
- Wronski: every RAW editor (Lightroom, ACR) applies *local* tone mapping by default.
- Games use one global curve, and with physically based sun and sky that cannot hold both a sunlit meadow and a shaded treeline without crushing one or the other.
- Ghost of Tsushima uses a bilateral grid (64×32×64 in log luminance, blended 40/60 with a wide Gaussian, about 0.25 ms on PS4). UE5 ships "Local Exposure", also a bilateral grid.
- [Wronski 2016: localized tonemapping](https://bartwronski.com/2016/08/29/localized-tonemapping/)
- [Wronski 2022: exposure fusion](https://bartwronski.com/2022/02/28/exposure-fusion-local-tonemapping-for-real-time-rendering/)

**For us:** this pairs with sky visibility. Physically correct darkness under the treeline (zone II) is then lifted gently to zone III, as a camera and the eye would. Neither change looks right without the other.

### 2.4 White balance
- Patry (Ghost of Tsushima) lets the white point follow the illuminant, using a Von Kries adaptation in Bradford LMS folded into the tone-map matrix at zero cost.
- He also moved the ACEScg red primary to stop reds shifting to yellow.
- [Patry, "Real-Time Samurai Cinema" slides](https://advances.realtimerendering.com/s2021/jpatry_advances2021/index.html)
- [Glowybits blog](https://www.glowybits.com/blog/2022/12/18/ghost_talks/)

**For us:** our `uTn` is a fixed ±5% tint. Adapting partially (say 60–80%) to the current sun plus sky illuminant fixes the "orange filter" at golden hour while keeping the warmth in the highlights.

### 2.5 Lens and sensor cues
These are small but cumulative: very slight veiling glare (contrast loss in darks near bright sky), soft highlight roll-off rather than clipping, a little chromatic softness at the extreme edges of a 32:9 frame, and depth of field only when a subject is close.

These sit *after* the light is right and are mostly cosmetic. Veiling glare matters most: it is why a treeline against a bright sky never reads as pure black in photos.

---

## 3. Rendering: what production renderers do

### 3.1 Sky visibility as the backbone of indirect light (Ghost of Tsushima)
- They store monochrome degree-2 spherical-harmonic (SH) sky visibility per probe: 16×16×3 per 200 m tile, plus dense tetrahedral probes around structures.
- At runtime: project the sky to SH, multiply by visibility, then convolve.
- Bounce is "bounced sky visibility" captured under a white sky, times the average sky colour.
- Sun bounce uses imaginary ground and wall planes, scaled by the sun's colour and the cloud shadow.
- Total cost is well under 0.3 ms on a PS4.
- [Patry 2021 slides](https://advances.realtimerendering.com/s2021/jpatry_advances2021/index.html)

### 3.2 Large-scale occlusion for forests specifically
- Horizon-based sky visibility baked into terrain clipmaps.
- A canopy height field for occlusion under forests. It cannot do self-shadowing inside a tree, so pair it with crown occlusion.
- Near field in screen space plus a far-field voxel clipmap built from tree opacity volumes, which gives "large-scale darkening under trees" (Chlorophyll Engine).
- Per-impostor baked sky visibility `a + b·up`, plus normal spread (SmartImposter).
- [Bruneton & Neyret, real-time forest lighting](https://www.researchgate.net/publication/267701063_Rendering_Realistic_Trees_and_Forests_in_Real_Time)
- [SmartImposter](https://github.com/SamG-Coder/SmartImposter)

**For us:**
- We already have a 160 m canopy map (`uCan`) and a height map.
- A small **3D sky-visibility volume** over the playable area would serve every surface: ground, grass, plants, leaves, trunks, rocks and water. A suggested start is 2 m horizontal × 1 m vertical cells, about 80×80×24, built from tree crowns as density ellipsoids plus terrain horizon.
- Store it as SH-L1 or as "visibility plus bent direction".
- It is rebuilt only when trees grow or the season changes, so it is close to free per frame.

### 3.3 Crown occlusion and normals
These are standard methods:
- Per-vertex or analytic crown AO: leaves darken from the outside in. Use the depth inside a fitted ellipsoid or a density field.
- Crown-shaped "sphere/ellipsoid" normals blended with true leaf normals, to stop lighting noise.
- Precomputed per-vertex AO.

Sources:
- [Expressive illumination of foliage via implicit surfaces (EG NPH 2007)](https://researchgate.net/publication/30013147_Expressive_Illumination_of_Foliage_Based_on_Implicit_Surfaces)
- [Fast tree AO approximation](https://www.researchgate.net/publication/4347353_Fast_Tree_Ambient_Occlusion_Approximation)
- [Kusternig 2008, dynamic vegetation](https://old.cescg.org/CESCG-2008/papers/VUT-Kusternig-Alexander.pdf)
- Leaf transmittance is about 5–20% ([Habel 2007, physically based leaf translucency](https://www.cg.tuwien.ac.at/research/publications/2007/Habel_2007_RTT/Habel_2007_RTT-Preprint.pdf)).

**For us:**
- `vC.y` is already a per-leaf AO. Its range and its *relationship to the sun* are the issue: inner leaves still receive full direct sun wherever the shadow map lets light through.
- The shadow map *does* handle the sun.
- The ambient, the sky sheen and the bounce should all be scaled by crown depth *and* by the scene sky-visibility volume.
- Crown-blended normals (for example 50% ellipsoid at distance, fading to 0% up close) will turn speckle into masses at distance without losing near detail.

### 3.4 Physical albedo for vegetation
- Measured green-leaf reflectance is about 8–20% at 550 nm and 3–8% in blue and red, giving a linear albedo of about (0.05, 0.12, 0.03). That is roughly sRGB (65, 97, 45).
- Transmittance is about 5–15%.
- Dry grass is brighter (0.25–0.35); bark is 0.1–0.2; lichen-covered rock 0.2–0.35.
- Sources: [Habel 2007](https://www.cg.tuwien.ac.at/research/publications/2007/Habel_2007_RTT/Habel_2007_RTT-Preprint.pdf), [ARS canopy inversion](https://www.tucson.ars.ag.gov/unit/publications/PDFfiles/MSM_1811.pdf), and the LOPEX and PROSPECT databases.

**For us:** audit every albedo against this. Rocks and the pebble rim near white are a clear outlier. The lime highlights suggest leaf albedo times sun is far over the green peak.

### 3.5 Atmosphere and aerial perspective
Hillaire 2020 (UE's sky):
- small LUTs: transmittance, multiple scattering, sky view;
- a **camera-frustum aerial-perspective volume** (32×32×32 RGBA16F: in-scatter RGB, transmittance A) applied to every surface;
- shadows can be folded into the volume.

There is a WebGPU implementation.
- [Hillaire 2020 slides](https://blog.selfshadow.com/publications/s2020-shading-course/hillaire/s2020_pbs_hillaire_slides.pdf)
- [webgpu-sky-atmosphere](https://github.com/JolifantoBambla/webgpu-sky-atmosphere)
- Ghost of Tsushima haze froxels: 128×64×64 from 10 cm to 100 km, built in an async pass in about 0.5 ms on PS4.

**For us:**
- Our `fogc` is a single exponential plus a sky lookup.
- A froxel aerial-perspective volume, with sun shadows from our shadow map and cloud shadow, gives:
  - distance layering;
  - god rays through the canopy (the reference sun-ray forest image);
  - haze-lifted far shadows.
- One volume replaces the per-pixel `fogc` math in every shader, and also our separate `vol` pass, so it should be roughly cost-neutral or cheaper.

### 3.6 Grass the Tsushima way
- Clump-owned colour, height and lean.
- AO from blade height *and* local density: dark at the base, lit at the tips.
- Distant terrain blends toward the grass-tip colour.
- [csarko.sh: grass, wind and trails in a browser meadow](https://csarko.sh/research/grass-and-trail-realism)
- [Ghost of Tsushima grass (summary)](https://jairsantana.com/posts/grass/)

Our grass already looks good per the user. The missing part is the density-driven base darkening, and the sky-visibility volume would give it for free.

### 3.7 Wet surfaces and shorelines (Lagarde)
- Porous materials darken when wet because water fills the pores: at porosity 1, albedo is about ×0.2–0.3 (strongly darker).
- Gloss rises toward water (F0 0.02).
- Puddles and flood levels are a single "accumulated water" control.
- The specular dries faster than the darkening.
- [Lagarde: physically based wet surfaces 3a](https://seblagarde.wordpress.com/2013/03/19/water-drop-3a-physically-based-wet-surfaces/) and [3b](https://seblagarde.wordpress.com/2013/04/14/water-drop-3b-physically-based-wet-surfaces/)

### 3.8 Water
- Fresnel is the most important single term.
- Absorption follows Beer–Lambert (red dies first); turbid water adds single-scatter in-scatter.
- Reflections: screen-space reflection with a sky fallback, plus our planar reflection pass.
- Foam and shore terms; swamp and pond presets.
- [Game Developer: deep water animation and rendering](https://www.gamedeveloper.com/programming/deep-water-animation-and-rendering)
- [Crytek GDC08 water](https://media.gdcvault.com/gdc08/slides/S6172i1.pdf)
- [Example engine PR: absorption, scatter, SSR, swamp preset](https://github.com/ArndRosemeier/Engine/pull/27)

### 3.9 Stylisation: what makes switchable styles feasible
MNPR (Montesdeoca et al.) is a real-time framework with *shared control semantics across styles*: watercolour, oil and charcoal run on the same parameters. It has four levels of control: global presets, proxy, painted maps, and material. Presets switch pipelines interactively.
- [MNPR paper (HAL)](https://inria.hal.science/hal-01814332/document)
- [Art-directed watercolour stylisation](https://www.sciencedirect.com/science/article/abs/pii/S0097849317300316)

Other techniques:
- **Anisotropic Kuwahara filtering** (Kyprianidis) for oil and gouache, steered by a structure tensor. [Maxime Heckel: painterly shaders on the web](https://blog.maximeheckel.com/posts/on-crafting-painterly-shaders/), [Unity implementation](https://www.danlivings.co.uk/blog/oil-painting-effect-shader-unity/)
- **World-space strokes** for frame-to-frame coherence; strokes stay constant-size on screen. [Disney: fin textures for painterly aesthetics](https://studios.disneyresearch.com/wp-content/uploads/2019/03/Fin-Textures-for-Real-Time-Painterly-Aesthetics.pdf), [Real-time painterly terrains](https://cvit.iiit.ac.in/images/ConferencePapers/2008/Shiben08Painterly.pdf)
- **"Hyper-realist rendering"** (Akleman et al. 2024): decompose into illumination and shading images, then pass them through stylistic transfer functions. This is exactly the abstraction that makes a realism-to-style slider continuous. [arXiv 2401.12853](https://arxiv.org/html/2401.12853)

---

## 4. Audit: our current model against the above

| Area | Now | Issue | Target |
|---|---|---|---|
| Ambient / sky light | `amb(n)`: two blurred-sky lookups plus a ground bounce. The same for every surface anywhere in the world. Screen-space GI adds contact AO and one bounce. | No large-scale occlusion: forest edge, crown interior and grass base all get open-sky fill. | A scene sky-visibility volume (SH-L1 or bent visibility) × sky SH, plus sky-visibility bounce (Tsushima). Screen-space GI stays for contact. |
| Crown lighting | Per-leaf AO `vC.y`, per-leaf random albedo `vC.x` ±25%, texture `t.r`, true leaf normals. | Speckle at every distance; no massing. | Crown-depth AO, crown-blended normals with distance, random variation moved into hue at low amplitude. |
| Foliage specular | Sun GGX ×0.35–0.4, `envS` ×0.06–0.15. | Sky sheen far below physical, so foliage is too saturated at distance. | Physical cuticle Fresnel reflecting the sky, scaled by sky visibility. |
| Albedo | Hand-tuned per material. | Rocks and pebbles too bright; leaf highlights lime. | Calibrate to measured ranges (§3.4), with a debug view of albedo zones. |
| Haze | `fogc`: exponential distance plus a height falloff, sky colour lookup. Separate `vol` pass. | Weak layering; nothing in the haze carries shadows. | Froxel aerial perspective (Hillaire) with shadowed in-scatter: god rays and layering in one volume. |
| Tone | Global AgX (−8.5, 10.5, 1.6), saturation 0.76–0.9, fixed tint `uTn`, sharpening. | Global curve plus no white balance gives orange golden hour and crushed or lifted masses. | Exposure from illuminance, partial Von Kries white balance, local tone mapping (bilateral grid), veiling glare. |
| Water | Planar-ish reflection pass, ripple normals, pebble texture floor. | Floor visible everywhere (not turbid), no recognisable mirror, flat Fresnel feel, uniform ripples, outlined shore. | Turbid Beer–Lambert plus in-scatter, Fresnel-correct mirror using the reflection pass with SSR detail, gust-patch ripples, wet shore band, instanced pebbles. |
| Detail | Full detail everywhere (by design), 7680 px. | Every edge sharp; noise resolves. | Physically motivated softening: veiling glare, aggregate filtering of distant foliage, no extra sharpening on foliage. |

---

## 5. Rebuild plan (ranked by visual impact per cost)

Each step goes through the same loop as the perf work: hypothesis, then A/B on the same views (`tools/bench`), then image comparison. Every change sits behind a debug flag until adopted.

1. **Calibration harness.** Add a debug view that shows albedo, luminance in zones (false colour), sky visibility and the haze term. Add a reference board of grey and green chips placed in the scene. This costs almost nothing and makes everything after it measurable.
2. **Scene sky-visibility volume.** Built from terrain horizon, crown ellipsoids and the canopy density map, as SH-L1 per cell, with a compute rebuild on change. It feeds `amb()` everywhere, and grass base AO falls out of it. *Expected result:* a dark treeline, deep canopy interiors and a coherent meadow. *Expected cost:* close to zero per frame; it may let the screen-space GI taps drop (−1 to 2 ms).
3. **Foliage materials.** Measured albedo, physical sky sheen, crown-depth AO and crown-blended normals, with per-leaf randomness moved into hue. *Result:* massing and natural grey-green at distance.
4. **Aerial perspective volume with shadowed in-scatter.** Replaces `fogc` and the `vol` pass. *Result:* layering and god rays. *Cost:* about neutral.
5. **Photographic pipeline.** Exposure from illuminance, partial white balance, local tone mapping (bilateral grid, about 0.3–0.6 ms at native), veiling glare. Re-tune AgX and saturation afterwards; they may become simpler.
6. **Water rework.** Turbid optics, Fresnel mirror, gust-driven ripple patches, wet shore, contact rings, darker and waxier lily pads with shadows. **Instanced pebble geometry** along the shore and in the shallows, with wet darkening. This should be designed to extend to the later brook and stream.
7. **Style layer** (§6).

Deferred by the user: **tree and branch wind.** It is currently a rubbery, continuous sway (`sway()` in `scene.glsl`). The target is a stiff trunk, a branch hierarchy with lagged spring response, gusts and fast leaf flutter. Grass wind is good and stays as it is.

---

## 6. Switchable styles with sliders: feasibility

Yes, provided the styles are built as **interpretation layers over one physical scene**, not as separate renderers. The scene keeps its geometry, light transport and materials. A style is a point in a small continuous control space, so presets are named points and sliders move between them. Following MNPR and the illumination/shading split of Akleman et al., the controls would be:

| Control | Realism (0) | Toward painterly (1) | Implementation |
|---|---|---|---|
| **Abstraction** | full detail | masses and strokes | anisotropic Kuwahara radius, steered by a structure tensor. It can also lower foliage LOD, so painterly modes get *cheaper* geometry. |
| **Value massing** | physical | grouped into about four bands per Carlson plane | local tone-map strength plus quantisation of the sky-visibility and illumination buffers |
| **Edges** | physical | lost and found, darkened (watercolour) | depth/normal edge detection; edge-darkening term on wash boundaries |
| **Palette** | physical | limited, temperature-split | hue remap of the illumination versus albedo layers (warm light, cool shade amplified) |
| **Medium** | none | paper grain, granulation, canvas | world-space or screen-space textures modulating pigment density |
| **Stroke** | none | world-anchored brush marks | stroke normal and alpha textures in world space (coherent under motion) |

Presets such as "Realism", "Watercolour", "Gouache" and "Oil sketch" are vectors in this space, so moving between them is a smooth interpolation, not a dramatic switch.

The key insight is that **the value structure work in §5 is the foundation for the styles too.** A watercolour filter over an unstructured image looks like a filtered photo. Over a well-massed image it looks painted.

Risks:
- Kuwahara at 7680×2160 is several milliseconds. The painterly modes can pay for it with lower geometric detail.
- Temporal stability with TAA: strokes must be world-anchored.
- Wet-in-wet and backruns are inherently simulation-like. They are best approximated with screen-space noise-driven blooms rather than fluid simulation.
