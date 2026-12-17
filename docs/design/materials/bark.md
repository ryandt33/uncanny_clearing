# Bark and trunks

Part of the [look design](../README.md). Shader: `src/gl/shaders/tree.fs.glsl`. Bark layers in the `uTx` and `uNm` arrays, selected by species (`uBk`).

## 1. What painters do
- **Cylinder first, texture second.** Decide the light and dark bands before any bark: light, core shadow, transition, and **reflected light** on the shadow edge (bounce from the ground or nearby foliage, painted softer, paler and cooler). Flat, tube-like trunks come from texture without form. ([mclelun: trunk tutorial](http://www.mclelun.com/2018/03/tree-trunk-tutorial.html), [Lee Hammond: drawing bark](https://www.artistsnetwork.com/art-mediums/drawing/draw-tree-bark-hammond/), [Samuel Earp: gum trees](https://samuelearp.com/blog/paint-gum-trees/))
- **Texture lives at the terminator and in the light.** Ridges catch light and grooves go dark. Bark is shown mainly where light turns to shadow; in full shadow it is merely suggested.
- **Highlights are never stark.** Bark reflects light subtly.
- **Surroundings tint the trunk.** A trunk in a forest is cooler and darker than one in the open.
- **Vertical grain** with horizontal breaks at branch joints.

## 2. What photographs show
- Trunks inside a stand are among the darkest verticals, often near zone II–III, and often *backlit* against a lit clearing, which turns them into silhouettes with rim light.
- **Birch** is the exception: white bark, zone VII, very visible. The sun side of a birch measures about 0.10 more reflective than the north side ([Juola 2020](https://www.silvafennica.fi/article/10331/author/19684)).
- Moss and lichen sit low on the trunk and on the shaded, damp side. Lichen is *lighter* (grey-green to silver); moss is a darker, saturated green.
- Wet bark goes much darker and slightly glossy, in streaks where water runs.

## 3. What the measurements and renderers say
- **Bark spectra** ([Juola 2022](https://onlinelibrary.wiley.com/doi/full/10.1002/ece3.8718)):
  - Visible reflectance is *low* and rises steadily with wavelength (a brownish ramp).
  - Darkest: oak, pine, spruce, maple, aspen, black alder. Lighter: ash, grey alder, linden. Birch is the brightest and the most variable.
  - Pine and birch scatter *forward*, because of their smooth bark, which gives a sheen at grazing light.
- Typical visible albedo is about 0.05–0.15 for dark bark and 0.3–0.5 for birch (general knowledge; check against the Juola figures).
- **Lichens** are much brighter in the visible than green plants; **mosses** have leaf-like spectra ([high-latitude plant spectra](https://iopscience.iop.org/article/10.1088/2515-7620/ac5365)).
- **Rendering practice:**
  - Height-driven colour: weathered, lichen-grey ridge tops and near-black damp fissures.
  - Moss placed by susceptibility, upward orientation and moisture.
  - Cavity wetness.
  - "Bark looked like wax or plastic until mid-scale roughness was added and the furrow walls received no direct sun."

  ([texturize: bark](https://texturize.app/generators/bark), [Silphium: GLSL bark](https://silphiumdesign.com/gen-organic-bark-texture-using-glsl-shaders/), [codevember spruce bark](https://github.com/ttillberg/codevember-2026/pull/110))

## 4. Counterpoints
- **Reflected light must be physical.** Painters exaggerate it as a design device. Ours should come from the `bounce()` field (sunlit ground below, foliage around), so it is strong beside a sunny meadow and absent in a dark stand.
- **"Texture only in the light"** happens naturally with correct crevice shadowing (POM shadow, cavity). Do not suppress texture in shadow by hand; the sky light falling inside fissures does that.
- **Birch must stay bright.** Global albedo calibration must not drag the exceptions down.

## 5. Parameters (target)

| Parameter | Value |
|---|---|
| `albedo` | dark species 0.05–0.12 (brown ramp, R > G > B); ash and linden 0.12–0.2; birch 0.35–0.55 white with black lenticels |
| `rough` | 0.6–0.95 from the bark map; birch and young pine 0.45–0.6 (forward sheen) |
| `f0` | 0.03 |
| `porosity` | 0.7–0.9 (bark soaks); moss 1.0 |
| `ao` | crevice (POM and cavity) × crown occlusion from the scene sky visibility × ground contact |
| layers | lichen (light grey-green, albedo 0.2–0.35) on ridges and the lit-but-damp side; moss (0.05–0.12, saturated) low and in crevices; algae dust on the north side (already present) |

## 6. Current implementation and gaps

The current shader is already rich: POM with self-shadow, crevice occlusion, a grit detail layer, Oren–Nayar (`onD`), rain tracks, north-side algae, crevice moss, snow ledges and pine flakes.

Gaps:

| Now | Issue |
|---|---|
| `Am = mix(Am, lum(Am)*(.97,1,1.05), .55)` | **a private ambient desaturation** to make trunks look neutral. This breaks P1. Shared light with correct visibility would make it unnecessary. |
| `ao *= (1 - .45*smoothstep(1.5,4,vO.y))` | a hand-made "inside the crown" darkening by height. It should come from the sky-visibility volume. |
| `amb(n)` open sky | a trunk inside a stand gets open-sky fill (P2). This is a large part of why stands look too light. |
| `ggx * (.12+.88*uWet)`, `envS * (.012+.5*uWet)` | dry bark specular at 12% and sky specular at 1%, with no forward sheen for birch and pine |
| `alb *= 1-.38*uWet` | uniform wet darkening; should be a porosity-based two-layer model, stronger in crevices and on run-off streaks |
| no bounce term | no reflected light from sunlit ground onto the shaded side; painters' first cue for roundness |
| no lichen layer | ridges lack the pale lichen that makes real bark read at distance |

## 7. Mechanism
- Produce the parameters; the shared `light()` adds `bounce()`, which supplies the reflected light.
- Wetness uses the porosity model from the [material model](../README.md#c-the-material-model).
- Lichen layer: ridge mask (`h0` high) × a damp-orientation mask, at albedo 0.2–0.35, desaturated green-grey.

## 8. Checks
- Stand vs solitary tree at midday: the trunk inside a stand is ≥ 1.5 stops darker than one in the open.
- Shaded side of a trunk beside a sunlit meadow: visibly lifted by warm bounce compared with the same trunk over dark ground.
- Albedo view: birch 0.35–0.55, other species inside their range.
- Wet vs dry A/B: crevices and streaks darken more than ridges.
