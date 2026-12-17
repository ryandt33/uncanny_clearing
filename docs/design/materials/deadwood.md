# Deadwood: stumps, fallen logs, root plates

Part of the [look design](../README.md). Shader: `solid.fs.glsl`. Covers the fallen-timber bark branch, the cut faces with rings (`vM>4.5`), and the root plate (`vK>6.5`).

## 1. What painters and observers note
- Deadwood is a **colour story of decay**. The colour of a rotting log depends mainly on how it is being decomposed:
  - brown rot: orange-brown, cubical cracking;
  - white rot: pale, nearly white, stringy;
  - blue-green cup fungi stain it teal.

  ([Northern Woodlands: the wood rot rainbow](https://northernwoodlands.org/outside_story/article/wood-rot))
- **Exposed wood goes silver-grey.** UV degrades lignin in the top 0.1 mm: first yellowing, then rain leaches the colour and the surface turns **silver** (loose cellulose fibres scatter light) and blue-grey (melanised staining fungi). Earlywood weathers faster than latewood, so the grain shows as relief. ([BioResources: wood weathering review](https://bioresources.cnr.ncsu.edu/resources/natural-accelerated-and-simulated-weathering-of-wood-a-review/), [Eur. J. Wood Prod. 2012](https://link.springer.com/article/10.1007/s00107-011-0520-8))
- **Decay classes** (log, stump) ([Błońska 2017](https://esj-journals.onlinelibrary.wiley.com/doi/10.1007/s11284-016-1430-3)):

  | Class | Appearance |
  |---|---|
  | I | natural wood colour, bark intact |
  | III | faded wood, fragmented bark |
  | IV | small pieces, oval cross-section, no bark |
  | 25–50 years | mosses and lichens blanket the log; a "nurse log" with seedlings in rows |

## 2. What renderers found
Practical rules from engine work ([deadwood comes alive](https://github.com/TobiasMidtgard/Engine/pull/197), [stumps weather with age](https://github.com/TobiasMidtgard/Engine/pull/208)):
- Bark on dead logs desaturates toward grey; birch white and pine orange go with it.
- **Moss on logs is darker and more olive than the forest-floor moss, so it doesn't read lime in sun.**
- A cut stump face silvers after about 1.5 years and rots dark and soft after about 5.

## 3. Counterpoints
- A fresh windthrow keeps live bark colour and a fresh, *light* cut or torn face, and that is a legitimate accent. The problem is when *every* log is fresh.
- Root plates (a torn-up soil disc) are dark: soil plus roots, damp, mostly facing sideways or down. They should be among the darkest things in a clearing, never warm orange in sunlight unless lit by low sun and dry.

## 4. Parameters (target)

| Part | Albedo (linear) | Rough | Notes |
|---|---|---|---|
| Fresh dead bark | the species bark × 0.9, desaturated 20% | 0.8–0.95 | |
| Old log, bark-free silvered wood | 0.18–0.30, neutral to blue-grey | 0.7 | silver sheen: mild forward scattering at grazing angles |
| Brown-rot wood | 0.10–0.18, orange-brown | 0.95 | crumbly cubical normal |
| White-rot wood | 0.25–0.40, pale cream | 0.9 | stringy |
| Fresh cut face | 0.30–0.45, warm | 0.6 | rings, checks (already modelled) |
| Weathered cut face | 0.15–0.25, grey | 0.8 | after about 1.5 years |
| Root plate soil | 0.05–0.10, wet × 0.5 | 0.95 | roots 0.08–0.15 |
| Log moss | 0.04–0.08, olive | 0.95 | darker than ground moss |

`porosity` is high (0.9): logs stay wet long after rain.

## 5. Current implementation and gaps

| Now | Issue |
|---|---|
| Fallen timber uses "the same fractured oak bark as the standing trees" for every log | no decay stage: every log is fresh oak; no silvering, no rot colours |
| Cut faces have rings and checks with an age term (`vK`) | good start; add silvering over the age |
| Root plate albedo 0.05–0.13 plus moss | values fine; the orange look in screenshot 3 comes from the golden-hour light with no white balance and no sky-visibility darkening (it faces sideways under the crowns) |
| `ao*=1-.38*can.r` | the canopy map dims solids (a partial P2); replace with the sky-visibility volume |
| `alb*=1-.42*uWet` | uniform wetness; should use porosity |

## 6. Mechanism
- A per-log `decay` value in 0..1 (from its age; it could be seeded per instance in the scene list) drives:
  - bark coverage (fragments drop out as decay rises);
  - colour: bark → silver or brown-rot → moss blanket;
  - normal softening and cross-section (rounded off at class IV).
- Moss albedo is shared with the [ground](ground.md) moss but darker and more olive on logs (log moss sits higher and drier).
- Root plate: dark wet soil plus root strands; it faces sideways, so it gets little sky visibility and goes naturally dark.

## 7. Checks
- A scene with three log ages side by side reads as fresh, weathered and mossy in grayscale as well as in colour.
- Screenshot 3 conditions (golden hour): root plate in zone II–III, not orange.
- Albedo view: the log moss is darker than the ground moss.
