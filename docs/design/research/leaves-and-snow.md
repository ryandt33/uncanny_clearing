# Falling, drifting, piling, decaying: leaves and snow

Research spike, December 2026. The question: how should leaves and snow fall, blow, pile and decay in the meadow,
and can that movement make the frame **cheaper** rather than more expensive?

The short answer is yes. Both leaves and snow move **matter**: from an expensive place (canopy cards, upright grass
blades, airborne particles) to a cheap one (a ground surface). If the renderer keeps an honest ledger of where the
matter is, the scene sheds geometry exactly when it gains visual interest. Section 5 turns that into proposals.

Contents:

1. What the physics says: leaves
2. What the physics says: snow
3. How artists, films and animators handle it
4. How games and graphics research have built it
5. Proposals: implementations and rendering pipelines
6. Recommended plan, risks, open questions
7. Sources

Numbers marked *(est.)* are my estimates from first principles or general knowledge, not from a cited source; treat
them as starting values to tune.

---

## 0. Where the meadow is today

| Phenomenon | Current implementation | Character |
| --- | --- | --- |
| Leaves on trees | `leafState()` (sim/growth.js): leaf amount ramps down with season, per species, a little jitter per tree | Deterministic in season; leaf count really falls, so canopy cost already drops in late autumn |
| Falling leaves | `part.vs` type 2: up to 500 stateless particles in a 26 m box around the camera, drifting with the global wind and a sinusoidal wobble | Decorative; not linked to any tree or to the ground |
| Leaf litter | `solid.fs`: ground albedo blended toward a litter colour by `uLit` (season gate) × canopy map × noise | A colour, not matter: it appears and vanishes by date, never piles, never decays |
| Falling snow | `part.vs` type 1: stateless particles, wind drift and wobble | Decorative |
| Snow cover | `snowD()` (scene.glsl): `terrain drift template (hmap.g) × cover^1.15 × (1 − ½ canopy)`; terrain vertices lifted by it; grass/plants buried when shorter than it | Shaped once by terrain and scaled by a global cover value: no wind history, no piles against things |
| Wind | One global direction `uWd = (0.86, −0.51)`, speed from weather, gusts from a scrolling noise texture | Coherent and cheap, but never sheltered or steered by terrain and trees |

What's already right: there's one wind for everything (the "Ghibli rule", §3). Snow already buries grass, so grass
blades are culled under it in the vertex shader. Leaf amount on trees already declines.

What's missing:
- **Conservation.** Nothing connects the canopy, the air and the ground.
- **History.** Today's ground ignores yesterday's wind.
- **Redistribution.** Nothing moves once it lands.
- **Decay.** Litter never ages.

---

## 1. What the physics says: leaves

### 1.1 How a leaf falls

- **Two regimes, set by shape and stiffness.**
  - A thin plate falling through air at leaf scale (Reynolds number ~10²–10³) either **flutters** or **tumbles**.
    Fluttering is a side-to-side pendulum glide; tumbling is end-over-end autorotation with a steady sideways drift.
  - Which one it does depends mostly on the dimensionless moment of inertia (thickness and stiffness relative to
    width). Thin, flat leaves flutter. Thicker, stiffer or curled ones tumble. Between the two there's a chaotic,
    asymmetric band (Andersen, Pesavento & Wang 2005a, b).
  - Disks show the same family of motions, plus chaotic transitions between them (Field et al. 1997).
- **The forces are unusual.** On a tumbling plate, lift is dominated by the product of linear and angular velocity
  (rotational lift), not by velocity squared as on a wing. Translational lift dominates the gliding parts of flutter.
- **The leaf rises at each turning point.** In both flutter and tumble, the centre of mass briefly *climbs* at the
  turns (Andersen et al. 2005b; Pesavento & Wang 2004). This is the signature that makes a leaf read as "light". A
  simple sine wobble on a straight descent misses it.
- **Shape changes speed and range.**
  - Simple, symmetric, few-lobed leaves (elm, apple) fall fastest and land near the trunk. Lobes and asymmetry slow
    the descent by 15–30% and carry leaves further (Biviano & Jensen 2025).
  - In their water-tank tests most real leaves, even lobed oak, fell within ~10% of the fastest shape.
  - Implication: species differ in *how far* they spread their litter, not just in colour.
- **Speed in air.** The cited studies use water tanks or don't publish an air figure.
  - *(est.)* A dry broadleaf settles at roughly **1–2 m/s** averaged over its zig-zag.
  - A leaf leaving a 10 m crown takes ~5–10 s to land. In a 5 m/s wind it travels **25–50 m** downwind on the way:
    horizontal drift ≈ release height × wind speed ÷ settling speed.

### 1.2 Where the litter ends up

- **Litter falls downwind of the crown, then keeps moving.**
  - Litterfall models assume isotropic dispersal around each crown only in calm conditions. With wind, the
    dispersal kernel has to be anisotropic, stretched downwind (Staelens et al.).
  - Litter traps catch what falls, but the forest floor holds what *stays*. In one Allegheny Plateau study,
    elevated-trap catch didn't even correlate with the floor (cited in Toronto slope-aspect draft).
- **Barriers and hollows are sinks.**
  - Marked-leaf studies show episodic downslope movement by wind.
  - Litter mass upslope of fallen logs reached **up to 11× the stand average** (Orndorff & Lang 1981).
  - Microtopographic depressions and tree bases trap litter (Facelli & Pickett 1991). Windthrow pit-and-mound
    terrain holds litter and deeper snow for decades (Sass et al. 2018).
  - Slope patches act as sources or sinks, so a microtopography map is enough to predict the movement (Korean J. Biol.
    Sci. 2001).
- **Light, small leaves move more.**
  - Oak litter moves further from where it fell than the smaller leaves or leaflets of hickory (*Carya*) and maple
    (*Acer*).
  - Fluid-based models such as DUET deliberately omit redistribution once litter is on the ground. That's the gap a
    game can fill cheaply.

### 1.3 How litter decays

- Decay is roughly exponential: mass remaining after t years is about exp(−k·t) (Olson). One-year *k* values from a
  temperate litterbag study:

  | Species | k (per year) | Mass left after a year |
  | --- | --- | --- |
  | Red maple | 0.91 | ≈ 45% |
  | Sugar maple | 0.84 | ≈ 48% |
  | Hickory | 0.68 | — |
  | White oak | 0.65 | ≈ 54–64% (the oaks together) |
  | Chestnut oak | 0.53 | ″ |
  | Black oak | 0.47 | ″ |
  | Beech | 0.43 | ≈ 66% |

  Broadleaf forests turn over about 40% of the litter mass in the first year; conifers about 29%.
- **Long-term decay is slower than first-year decay.** Time-integrated *k* is about 75% of the one-year value.
- **Moisture and warmth drive it.** Drought slows maple decay more than species mixing does.
- **What it means visually** *(est.)*:
  1. A fresh leaf keeps its autumn colour for days to a couple of weeks.
  2. It browns and darkens with the first rains.
  3. It flattens and mats under snow.
  4. By the next summer it's a dark, fragmented layer that new growth covers.
  
  Maple carpets vanish fastest; oak and beech linger into spring. That makes a good seasonal "clock" the viewer can
  read.

---

## 2. What the physics says: snow

### 2.1 Falling flakes

- **Flakes are slow.**
  - Snowflake aggregates fall at **~0.4–1.2 m/s** in still air.
  - All solid precipitation measured fell between 0.5 and 3 m/s; unrimed side planes were slowest and graupel fastest
    (Locatelli & Hobbs 1974).
  - Riming speeds aggregates up ~1.3×.
  - Field means: aggregates 0.72 m/s, graupel 0.90 m/s (Garrett & Yuter 2014).
- **So wind dominates.**
  - At 5 m/s wind and 0.8 m/s fall, a flake travels ~6 m sideways per metre it drops, so snow falls at a steep slant.
    Straight-down snow is a telltale fake (§3).
  - Turbulence makes flakes fall at different speeds, so their apparent sizes and speeds vary along a single sight line.

### 2.2 Blowing and drifting

- **Snow only moves above a threshold wind.** Measured 10 m-height threshold winds:

  | Snow | Range | Average |
  | --- | --- | --- |
  | Dry | 4–11 m/s | 7.7 m/s |
  | Wet | 7–14 m/s | 9.9 m/s |

  Fresh snow moves more easily than aged snow (mean threshold 7.5 vs 8.0 m/s). The threshold depends on temperature
  through how strongly grains bond (Li & Pomeroy 1997).
  
  Consequence: in light winds snow stays where it lands. Drifting is an *event*: strong wind over cold, fresh snow.
- **Transport modes.**
  - Saltation: grains hopping in a layer within a few cm of the surface. This is the drifting you see as surface
    "smoke".
  - Suspension: the dominant mode once wind shear passes ~0.4 m/s.
  - Each grid cell is a mass balance: precipitation + deposition − erosion − sublimation (Liston & Sturm 1998).
- **Terrain steers it, cheaply.**
  - SnowTran-3D adjusts wind speed per cell by slope and curvature. Convex and windward ground speeds wind up and
    *erodes*; concave and lee ground slows it and *deposits* (Liston & Sturm 1998).
  - Vegetation holds snow: a cell must fill its vegetation "snow-holding depth" before wind can move any of it.
    So grass and shrubs anchor the first snow.
  - At fine cell sizes, naive lee deposition grows piles taller than the obstacle. Later work caps lee drifts at
    observed equilibrium drift profiles (Liston et al. 2007). We'll need the same cap.
- **Snow sublimates while blowing.** At 20 m/s, −15 °C and 70% humidity, it loses ~1 mm water equivalent per hour,
  so long blizzards *thin* the pack (Pomeroy & Brun).

### 2.3 Piles, caps, cornices

- **Angle of repose: ~38–41° typical** (40.75 ± 2.5° for 455 µm grains at −10 °C).
- **Cohesion changes everything near melting.**
  - Below about −22 °C cohesion is negligible: dry, sandy snow.
  - Above −5 °C cohesion "drastically increases". Heaps can stand at **90°** (cylindrical caps on posts), and
    cornices overhang (Willibald et al. 2020; Eidevåg et al. 2022).
  - So mild snow makes tall caps on stumps, rocks and fence posts; cold snow makes low, smooth drifts.

### 2.4 Settling, melting, trees

- **Density.**
  - New snow is **50–150 kg/m³**: 50 in cold climates, 150 in warm, moist ones, ~100 typical. It settles toward
    ~500 kg/m³ by late season.
  - Early compaction is fast. Lab samples of fresh dendritic snow lost 6–8% of their depth per day.
  - Visually, a fresh 20 cm fall is noticeably lower two days later, and its edges round over.
- **Canopy interception.**
  - Trees catch snow up to a maximum load that scales with leaf area (LAI). Interception efficiency falls as the load
    grows.
  - Intercepted snow **unloads exponentially with time**. With temperatures above freezing it all drips or slides off
    within ~6 h, because warm branches bend and bonds weaken (Hedstrom & Pomeroy 1998; Gelfan et al. 2004).
  - Net effect: less snow under conifers, and clumps thumping down from branches on a thaw day. That's a lovely,
    cheap event.

---

## 3. How artists, films and animators handle it

- **One wind, many rhythms (Ghibli).**
  - Wind is invisible, so it's drawn through what it moves: grass, hair, cloth, leaves and dust all respond *at the
    same time, in different rhythms, in one direction*.
  - *Nausicaä* spent a vast number of cels on plant motion just to make wind strength and direction felt.
  - This is already the meadow's rule (P1/P9 in the design README); falling matter has to obey it too.
- **Animators treat the falling leaf as an inverted pendulum.**
  - It moves on S-shaped arcs: fastest at the bottom of each swing, easing and cresting at the top.
  - On a flat stretch it slides at near-constant speed. On a steep downward stretch it eases out. At the top it
    "slowly crests over" the path (Garcia, *Physics of Paths of Action*).
  - Student exercises list the beats: back-and-forth fall → wind gust (speed up) → spin → **land and rest ~½ s**.
    The rest is what sells the landing.
  - This is the cartoon form of the physics in §1.1, including the rise at each turn.
- **Cinematography of snow.**
  - **Backlight reveals falling snow; flat front light hides it.** A dark background and backlit flakes read as a
    moving texture.
  - Out-of-focus near flakes become glittering bokeh orbs.
  - Shutter speed sets the character: 1/400–1/800 s freezes flakes; 1/30 s or slower streaks them; 1/15–1/60 s is
    the "dreamy" look.
  - Productions mix real ground snow for wide shots with controlled falling snow for close shots, plus CG flakes.
- **What makes CG snow look fake.**
  - All flakes the same size and speed.
  - Flakes too sharp or too bright, as if pasted on.
  - Snow falling straight down.
  - Snow that ignores the scene's light colour.

**Implications for us:**
- Let the *existing* light and the motion blur we already have (or a per-flake streak length from the camera's
  shutter model, §E of the README) do the work.
- Make flakes visible mainly against shade and backlight.
- Give every falling thing a size and speed *distribution*.
- Slant snow by wind ÷ fall speed.
- Give leaves a crest and a rise at each turn and a moment of rest on landing.

---

## 4. How games and graphics research have built it

### 4.1 Accumulation and stability

- **Fearing (SIGGRAPH 2000).** The classic two-part model:
  - **Accumulation:** decide how much snow each surface receives by shooting particles *upward* to the sky,
    "raytracing for path visibility". This handles flake flutter, dusting and wind.
  - **Stability:** move snow off unstable places by many small simultaneous avalanches between neighbouring sites.
  - It handles obstacles that support or block snow, edge transit, wind mass transport, and other granular
    materials (sand, flour).
  - Its two halves map directly onto a top-down exposure map (accumulation) and a talus relaxation pass (stability).
- **Feldman & O'Brien (SIGGRAPH 2002 sketch).** Fearing's model driven by an incompressible fluid wind field.
- **GPU thermal erosion (Jákó & Tóth, Eurographics 2011).**
  - Material moves from a cell to its 8 neighbours only where the slope exceeds the talus angle ("virtual pipes"),
    in parallel on the GPU, at interactive rates.
  - It's exactly the stability step for snow and leaf piles. The open implementations warn about errors in the
    paper's maths, so derive it ourselves.
- **Top-down snow mask (Company of Heroes 2).**
  - A camera above the world renders a depth map of the closest surfaces; a pixel lower than that depth gets no snow.
  - The same map doubles as a heightfield for ambient occlusion.
  - Tracks come from rendering moving objects top-down into an additive texture.
  - Unity's Global Snow does the same with a 512–4096 px top-down depth map.
  - One open implementation slants the projection along the wind-blown fall direction, a neat trick for lee
    shadows.
  - Our canopy map (`uCan`) is already this kind of map.
- **Deformable snow (Batman: Arkham Origins, GDC 2014).**
  - Snow-affecting objects are rendered from *below* with an ankle-high orthographic frustum, then filtered and
    accumulated in a ping-pong texture.
  - Fast and low-memory enough for an open world. Tessellation was added on PC.
  - Red Dead Redemption 2's tracks need its tessellation setting; player reports of blocky distant tracks that sharpen
    as you approach suggest a coarse stored map refined near the camera (forum evidence only, not confirmed by
    Rockstar).
- **Film-grade dynamics (Stomakhin et al., Disney, SIGGRAPH 2013).**
  - Snow as an elasto-plastic continuum in a Material Point Method (MPM). Fracture and clumping are automatic.
  - Far too expensive for us, but it's the reference for how snow *breaks*: clumps, cracks, crumbles.

### 4.2 Wind and particles

- **Ghost of Tsushima (GDC 2021).**
  - **Wind:** one global wind vector, with magnitude modulated by Perlin noise over the world, plus hundreds of
    "vorticles": invisible spheres that add a vortex, a linear gust or a blast. Footfalls are local sources too.
    The motto: **"volume over accuracy"**.
  - **Particles:** fully on the GPU, ~100K, with vorticle compute feeding both smoke and *leaf* particles.
  - **Terrain:** the wind doesn't flow around hills. Particles sample the heightmap a few points ahead and lift over
    terrain, because "wind carrying stuff into the side of a mountain" looks bad.
  - The title is from a Buson haiku about fallen leaves blown from the west gathering in the east. That gathering is
    exactly what we're after.
- **God of War (2019).** Runs a full 3D GPU fluid sim for wind.
- **Falling-leaf motion on the GPU.**
  - Wei et al. 2003 ("Blowing in the Wind") drive light objects with a lattice-Boltzmann wind field. It's physically
    rich but hard to art-direct and costly for many objects.
  - Vázquez & Balsa (2007) render thousands of leaves along precomputed falling paths with low memory.
  - A later GPU paper (Computational Visual Media) synthesizes massive leaf fall from analysed motion described by
    low-dimensional features.
  - Lesson: **parameterize trajectories, don't integrate fluids.**
- **GPU particles colliding with the depth buffer.**
  - The standard way (AMD/GDC 2014, Wicked Engine, Niagara "Scene Depth", Unity VFX Graph): project the particle,
    compare with depth, bounce or stop using the depth-derived normal.
  - The limit is that only on-screen surfaces collide.
  - Engines offer a "die on contact" mode, the natural hook for **depositing** into a ground texture. No published
    write-up of that last step turned up, so we'd design it ourselves.

### 4.3 Simplification as a principle

- **Stochastic simplification (Cook et al., Pixar 2007).**
  - With aggregate detail (many small elements), randomly remove a fraction of them, scale the survivors up to keep
    total area, and pull their colour variance toward the mean.
  - Driven by screen size, motion blur and depth of field. Used in production as late as *The Good Dinosaur*.
  - The meadow's grass already does this (fewer, wider blades with distance). It's the license for everything in
    §5.3.

---

## 5. Proposals: implementations and rendering pipelines

### 5.1 The idea: a ledger, and a hand-off from particles to fields

Track **where the matter is**, in four places that each have a cheap representation:

```
  canopy  ──fall──▶  air  ──land──▶  ground (fresh) ──decay / melt──▶  gone (humus, meltwater)
  (leaf cards,     (particles,      (field texture:               (ground colour only)
   branch snow)     near camera)     depth, mass, age)
                                         │  ▲
                                         └──┘  wind redistribution, avalanching
```

- **Canopy** is already rendered and already shrinks (`leafState`). Make its decline *follow the weather*: frost and
  storms strip leaves faster. Then the canopy budget drops on the same days the ground gains litter.
- **Air** is the only place with per-element cost. It's bounded by a near-camera box, and the count follows the
  actual transfer rate, not a constant.
- **Ground** is a few textures over the 160 m meadow. Matter here costs a texel, not a draw.
- **Gone** costs nothing.

The movement is reductionist in four ways:
1. Leaves leaving the canopy remove leaf cards.
2. Snow and litter cover the ground, removing grass, flowers, small plants and pebbles: whole chunks, not just
   blades.
3. Clumping merges many small things into one smooth surface (a drift is one displaced terrain patch, not 10⁶
   flakes).
4. Decay turns geometry into colour.

### 5.2 Foundation: the ground ledger (an Eulerian field)

Two ping-pong RGBA16F textures over the meadow:
- At 512²: 31 cm per texel, ~4 MB.
- At 1024²: 16 cm per texel, enough for a pile against a 30 cm stone.

| Channel | Meaning |
| --- | --- |
| A.r | snow depth (m, as settled snow) |
| A.g | snow age/density (drives cohesion, angle of repose, albedo, settling) |
| A.b | fresh litter mass (kg/m², or "leaf layers") |
| A.a | litter age (drives colour fresh → brown → dark, matting, decay) |
| B | static or slowly varying: shelter/exposure, obstacle height (stones, logs, trunks), vegetation holding depth |

**One update step** is a handful of full-screen fragment passes. They work on both the WebGL2 path and the WebGPU
shim, and need no compute shaders:

1. **Source.**
   - Snow: snowfall × (1 − canopy interception) + canopy unloading.
   - Leaves: leaf-drop rate for each tree, deposited as an **anisotropic kernel**: the crown footprint shifted and
     stretched downwind by `h·U/v_s` (§1.1), with `v_s` per species (lobed leaves travel further).
2. **Transport.** Only where wind exceeds the threshold:
   - snow: dry 7.7 m/s / wet 9.9 m/s at 10 m, scaled to our wind;
   - leaves: a lower, tunable threshold *(est. ~3–5 m/s)*.
   
   A semi-Lagrangian advection of the mobile layer (everything above the vegetation-holding depth). The wind is
   locally sped up on convex or windward ground and slowed in concave or lee ground and behind obstacles (Liston's
   slope/curvature weights plus a shelter term from obstacle height). Slowing wind deposits.
3. **Stability.** A talus relaxation (Jákó's 8 virtual pipes):
   - snow repose angle ~38° when cold and dry, rising toward vertical near 0 °C (caps, cornice lips);
   - leaves need a looser, lower angle *(est. ~30°)*;
   - lee drifts are capped at an equilibrium profile so piles never outgrow their obstacle (Liston 2007).
4. **Ageing.**
   - Snow settles by a few % per day when fresh, slowing as it densifies. It melts with positive degree-hours and
     rain, and sublimates in blizzards.
   - Litter decays as exp(−k·t) with species *k* (§1.3), scaled by wetness and warmth and paused under snow.

Cost estimate *(est.)*: each pass touches 1M texels with a few taps, about 0.02–0.05 ms on the target GPU. A step is
under 0.3 ms. Steps can run once per simulated hour and be spread over frames, so the per-frame cost is
**negligible**.

**Consumers**, each a small change:
- `snowD()` reads A.r instead of the analytic template.
- Terrain displacement, the grass and plant burial test, and the snow material all follow automatically.
- `solid.fs` litter reads A.b and A.a instead of the season gate.
- Water: litter rafts on the pond edge. The field just doesn't deposit over water and pushes mass to the shore.

**Time travel** matters because the year slider, the bench and the presets jump in time.
- The 'auto' weather is a deterministic function of the day number (`weather.js`: noise of `S.D`), so the past can be
  re-run.
- On a jump, fast-forward the field over a trailing window *(est. 120 days at 6 h steps = 480 steps, ~100 ms, once)*.
- When time flows normally, step incrementally.
- With a fixed weather preset (Clear, Snow...), integrate the window under the 'auto' climate and only the last day
  under the preset. Otherwise "Snow" would mean "it has snowed for four months".

### 5.3 Pipelines for each visual layer

**A. Falling things (air). Three options:**

| Option | Description | Verdict |
| --- | --- | --- |
| A1. Stateless analytic particles (today's approach, upgraded) | Each particle's path is a closed-form function of time and its seed. It's decorative, but its *count* follows the field's actual source rate. | **Recommended first.** Near-zero CPU, deterministic for the bench, no state. |
| A2. GPU-state particles | Transform feedback in WebGL2, storage buffers in WebGPU; positions integrated each frame and stopped by heightmap or depth collision. Landing could splat into the field ("die and deposit"). | Later, WebGPU path. It gives honest local landing (a leaf caught on a stone stays there), but needs two code paths and loses bench determinism. |
| A3. Wind-field fluid (2D or 3D grid) | As in God of War. | Rejected: cost and art-direction. The field's local wind factors give most of the look. |

A1 upgraded means:
- **Leaves:** motion from a parameterized flutter/tumble model per species. A pendulum arc with the crest and rise at
  each turn (§1.1, §3), tumble for curled or stiff leaves, a slow spin about the leaf axis, and a size and speed
  distribution.
- **Landing:** flatten onto the ground over ~0.5 s rather than disappear; the "rest" beat.
- **Snow:** slant by `U/v_s`, a size and speed distribution, visibility weighted toward shade and backlight. Large
  near-camera flakes are the existing particles. Distance gets thinned and enlarged per Cook et al.
- **Clumps:** a third type for snow unloading from branches (falls fast, bursts to powder on impact) and for leaf
  bursts in gusts.
- **Lifting over terrain:** sample the heightmap ahead, as Tsushima does.
- **One wind:** particles read the same local wind factor as the field, so falling snow visibly accelerates over a
  ridge and settles in a lee.

**B. Things on the ground (piles, drifts, mats).**

| Option | Description | Cost | Verdict |
| --- | --- | --- | --- |
| B1. Field displacement + material | The terrain mesh is lifted by snow depth and litter thickness; normals come from the field; the material blends snow, fresh litter, aged litter, soil. Micro-detail (individual leaf outlines, sparkle) is procedural in the fragment shader, keyed to the field. | ~free | **Recommended base.** It's what makes drifts and piles *shapes*. |
| B2. Near-camera litter cards | Instanced flat leaf cards generated from the field inside ~10–15 m. Count ∝ fresh litter mass; stable per-texel hashing so they never swim; stacked and tilted in piles; species shape and colour from the source trees; age darkens and flattens them. Beyond the radius, B1 alone. | Bounded by radius; replaces grass in the same area (C) | **Recommended second.** Gives the "crunchy carpet" up close. |
| B3. Snow caps and lips as geometry | Caps on stones, stumps and logs from a cohesion-dependent repose angle (A.g). Today's solid snow is a shader blend; add a vertex lift on top-facing solid surfaces by local field depth. | Small | Third. |
| B4. Tracks and deformation | Batman/CoH2-style top-down capture. | — | Not needed until something walks in the meadow. |

**C. The reductions (the performance case).** Each removes work the scene does today:

| Reduction | Mechanism | Expected saving *(est.)* |
| --- | --- | --- |
| C1. Buried chunks skip entirely | A tiny per-chunk "max depth over chunk" mip of the field (40×40 for 4 m chunks), read back asynchronously a few frames late. Grass, flower, plant and pebble chunks whose tallest element is under the snow or litter surface aren't drawn at all. Today each buried blade still runs its vertex shader and is discarded. | Large in winter: most grass, flower and plant vertex work disappears under a full cover |
| C2. Litter mat suppresses the herb layer | Ecologically true: litter suppresses ground vegetation. Where fresh litter is thick, short grass blades drop out (same burial test as snow, with litter thickness), shifting cost from grass blades to cheaper litter cards (B2) or the field material (B1). | Moderate, autumn |
| C3. Canopy follows the weather | Leaf cards removed as they fall (already proportional), with the timing tied to frost and storm events, so the large crown cost drops when the ground starts carrying the scene. Twig sprays (a separate stream) thin with leaf loss. | Moderate, late autumn |
| C4. Clumping as level of detail | Many particles → one field. Distant falling snow becomes fewer, larger, softer flakes (Cook et al.); at distance it's a volumetric haze term (already in the fog). Distant drifts are just terrain. | Bounded particle cost regardless of storm strength |
| C5. Decay to colour | Aged litter leaves B2 (cards) for B1 (material only); old snow stops being "fresh" (no sparkle pass) and becomes a plain albedo. | Small, but grows through the season |
| C6. Amortized simulation | Field steps spread over frames; impostor-like reuse of the field for shadows (snow surfaces are smooth, so the shadow map resolution there can drop) | Small |

The headline is C1 plus C2. Grass, flowers and plants are drawn as instanced geometry over the whole meadow. In
winter and late autumn the ledger tells us, honestly, that most of them are under something.

### 5.4 Rendering details that matter for the look

- **Snow material** comes from the field age.
  - Fresh: low density, high albedo, sparkle, strong subsurface translucency at crests.
  - Settled: smoother, slightly lower albedo.
  - Wind-packed: matte, with sastrugi-like grooves aligned to the transport direction. That's cheap: anisotropic
    noise along the wind vector, weighted by how much transport the texel saw.
- **Drift shapes** form naturally from the transport and talus steps:
  - a smooth windward slope, a steeper lee face at the repose angle;
  - scoured hollows around trunks and stones, where wind accelerates around obstacles;
  - tails downwind of every obstacle.
- **Litter colour by age.** Species autumn colour → brown in 1–3 wet weeks → dark brown and matted under or after snow →
  almost soil by summer. Per-species *k* keeps maple carpets short-lived and oak and beech persistent.
- **Light.**
  - Falling snow brightens against shade and backlight (§3). Use the existing sun and sky visibility; the visibility
    should come from lighting, never from a constant brightness.
  - Snow on the ground lifts the meadow's bounce light. The GI pass already reads albedo.

---

## 6. Recommended plan, risks, open questions

### 6.1 Phases

1. **Ledger plus consumers, no visual change in intent.**
   - Build the field, the sources and ageing, with time-jump fast-forward.
   - Point `snowD()` and litter at it.
   - Bench across seasons: snow and litter should appear where and when they do today, but with history. The snow
     after a storm stays until it melts.
2. **Wind redistribution and stability.**
   - Local wind factors, transport above threshold, talus with a cohesion-dependent angle, lee caps.
   - Check drifts behind trees and stones, scour on the knoll, leaf banks against logs and the brook's banks.
3. **Reductions.**
   - C1 chunk culling and C2 litter mat.
   - Measure: winter and late-autumn native frame time before and after, with image diffs.
4. **Air.**
   - Physical flutter/tumble leaves, slanted snow, clumps, terrain lift, landing rest.
   - Particle counts tied to the ledger's rates.
5. **Near detail.** B2 litter cards and B3 snow caps.
6. **(Later, WebGPU)** A2 stateful particles that deposit into the field.

### 6.2 Risks

- **Field resolution vs pile scale.**
  - 1024² gives 16 cm texels: good for drifts and banks, too coarse for a leaf caught on a single blade.
  - Fill the gap with procedural detail keyed to the field, not with resolution.
- **Lee drifts outgrowing obstacles** is a known artifact at fine resolution (Liston). We need the equilibrium cap
  from the start.
- **Determinism.** Fast-forward must give the same field for the same time. That means no frame-time dependence in
  the steps: fixed simulated dt, and the weather sampled from the deterministic climate function.
- **Two back ends.** Keep every step a fragment pass. Splatting (A2) needs float blending: `EXT_float_blend` on
  WebGL2, standard on WebGPU.
- **Async readback (C1)** in the WebGPU shim: verify `readPixels` into a buffer works without a stall, or keep the
  culling decision on the GPU with a per-chunk flag the vertex shader reads, giving early-out for the whole instance.
  WebGL2 has no indirect draws.
- **Art direction.** Physical drift can bury things the composition needs: the pond edge, the path. Expose a
  "wind strength on the ground" multiplier and a per-region holding depth.

### 6.3 Decisions (2026-12-17)

1. **Memory:** litter stays visible until about June (season ≈ 0.25–0.3), then fades. Tunable.
2. **Heavy snow:** approximate a few heavy drifting snowfalls a year, not a physical threshold that rarely triggers.
3. **Scale with the year speed.** The day clock (`S.D`, which drives the weather noise) and the season clock (`S.T`)
   are independent, so snow events are scheduled on the season clock and scaled by the cycle length:
   - **Fast cycles** (year ≤ 15 s): one dramatic heavy snowfall with drifting, a cover that holds, then clears in
     spring.
   - **Slow cycles** (minutes per year): several storms, with melts between, so the cover ebbs and flows.
4. **Order:** build the phases in sequence; the order between reductions and air doesn't matter.

### 6.5 As built (2026-12-18)

Phases 1–5 are in. Phase 6 (stateful GPU particles depositing into the field) is not built.

| Piece | Where | What it does |
|---|---|---|
| Climate | `src/sim/climate.js` | Deterministic in season time. Snow spells per winter: 1 long heavy spell when the year runs in ≤15 s, else 2/3/4 falls (≤60 / ≤180 / slower) with thaws between (temperature anomaly ±2.5–3.5 °C on slow years only). Drift-wind tails on each fall, dry blows, two autumn gales. `stepIn(t0,t1)` integrates fall (exact, sin² bumps), positive degree-days, drift work k³·days and direction, litter and freshness decay. Melt factor rises 3.5→7 mm/°C·day into spring. |
| Mean column | `ledgerCover()` in climate.js | Same physics without drifting, on the CPU; sets `W.cover` (so branch, plant and frost looks follow the ledger) and `W.depth`. |
| Weather | `src/sim/weather.js` | Auto weather snows only during the climate's spells (the cloud noise never snows), wind rises with drift events; `W.drift`, `W.wd` (wind direction, now drives `uWd`). Hand-picked snowy weather adds fresh snow to both ledgers. |
| Field | `src/gl/field.js` | 1024² RGBA32F states (r depth m, g density, b litter layers, a freshness), three rotating, stepped every 6 h of season time (`fld.fs`), drawn a step behind as a blend into RGBA16F `uFld` (`fldd.fs`). A jump in time clears and integrates from the last late July a day at a time (~0.1 ms per day step). |
| Leaf source | field.js `source()` | Per broadleaf: leaf-area-index-4 Gaussian footprint nudged downwind, with the tree's own drop offset; the woods beyond shed 2.4 layers. Rebuilt only when the trees change. The shader takes the exact difference of `leafState`'s drop curve over the step, including the gale offset (`leafShift`). |
| Drifting | `fldq.fs`, `fldw.fs` | Winstral Sx over 5.6 m upwind (ground + snow + obstacle map of bushes, conifer skirts, trunks); exposed loose snow (and dry fresh leaves) hop 1 m downwind by a conservative bilinear gather, 6% of blown snow sublimates; lees fill until their surface removes the shelter. Symmetric 8-neighbour slumping past ~38° (steeper when settled). Open water swallows snow; the frozen pond keeps it. |
| Consumers | `scene.glsl fld()/snowD()`, `solid.fs`, `grass.vs`, `water.fs`, `pebble.fs` | Ground height and normals from the field's snow; litter coverage `1−e^(−1.7b)` coloured fresh→brown→dark by freshness; snow on ice; snow caps on stones and logs only where snow lies around them. |
| Reductions | `grass.vs`, field.js `chunkMin` | Past 10 cm of snow only stiff stems (first 12% of instance ids) stand; chunks under that much snow everywhere draw only those ids (async read-back, WebGPU only). Litter smothers short blades. |
| Crowns | `growth.js leafState` | Gales strip leaves early (`leafShift`), shared with the litter source. In autumn each leaf stays full size until it drops (no shrinking into the twig). |
| Air | `part.vs/fs`, `partList()` | Snow slants with gusts, size-dependent speed, in a near box and a deep 64 m box; heavy falls close the view to ~150 m (`uFog`) under a dark low sky. Drift streamers over snow, skittering leaves in gales, clumps off loaded crowns. Spring petals. |

Tuning knobs worth knowing: litter decay `kl` and the spring pulse in `stepIn`; event totals in `winter()`; catch weight `.6` and interception in `fld.fs`; drift coefficient `1.2·drift` and hop count in `field.js`; `E.shed / 1800`.

### 6.6 Revision after review (2026-12-18)

User feedback: the hand-offs showed (tree leaves vanished, separate particles appeared and vanished, separate litter cards); snow read as an overlay; storms were not heavy; the ground under thin snow seemed to grow.

- **One leaf, one journey** (`leaf.vs`): an autumn leaf is never culled at its turn. The time since it let go is `(its threshold − keep) / uFal.x` (keep lost per real second, from `leafState`). It eases off the swaying twig, falls at 0.75–1.4 m/s with a small prevailing drift, fluttering (swing tilt, glide, crest lift) or tumbling (30%), and lands flat at a spot fixed by the leaf alone. It browns with the ledger's freshness (`vLy`, leaf.fs) and thins as the litter rots (`F.b`). Snow (`F.r`) and the end of winter remove it. Near broadleaves (<40 m) keep drawing until snow covers the meadow. The falling-leaf particles and the litter cards are gone. Lying leaves are dropped from the shadow map but kept in the depth prepass (`SHADOW && !PRE`).
- A thick litter fall smothers 85% of the sward under the crowns (`grass.vs`), so the carpet shows.
- **Snow never lifts the ground**: the first 3 cm fill the thatch and relief (`snowLift`, solid.vs), white from the first millimetres and patchy until filled (`snG`); plants are buried, never raised.
- **Pond**: snow deeper than 3 cm on the frozen pond lies on the ice (surface = ice level + depth, solid.vs/fs), never lifted from the bed; the ledger takes the ice as a continuous value (margins thaw first) and snow on rotting ice sinks away over days, so the thaw is gradual; the ground is wholly snow wherever it has started to rise, so no brown swell at drift edges or the waterline.
- **Storms**: two flake layers (16k near, 30k in a 64 m box), extinction up to ~0.02/m, darker sky during spells.

### 6.7 Leaves on the water (2026-12-18)

- Shed leaves now land on the pond as well as the ground (fld.fs), and the ground's wind-drift pass no longer moves litter that is on water (fldq.fs).
- `fldl.fs` floats them. It is an upwind, mass-conserving advection on open water. Speed follows the drift wind, from about 10 cm a day in calm air to about 70 cm a day in a gale, plus a weak pull toward the shallows. It runs 8 passes per day of season time.
- Land never passes litter on, so leaves fetch up as a wrack line along the downwind bank. Grass smothering and the ground's litter shading pick that line up unchanged.
- Floating leaves waterlog and sink at 4% a day. When the pond freezes they are held in place under the ice, and snow on the ice hides them.
- The leaf source map now has a long tail: 20% of each tree's leaves go into a Gaussian three times as wide. Leaves reach the open meadow and the pond, and the total is unchanged.
- water.fs draws the floating litter as three jittered layers of 10 cm leaf shapes. Their total coverage matches the ledger amount. They are matte and darkened for wetness, and fade to the average colour beyond 12–30 m.
- leaf.vs lands individual falling leaves on the water surface (WY + 3 mm), not on the pond bed.

### 6.4 Open questions (answered above)

1. **How fast does the world remember?**
   - Real decay leaves last autumn's oak litter visible into June.
   - Do you want the full physical persistence, or a compressed version that reads within the app's year-in-10-minutes
     clock?
2. **Manual weather presets.** Should "Snow" mean "it's snowing now, on top of whatever this date's climate gave",
   which is my default? Or a stylized "deep winter" regardless of date?
3. **How much the wind moves things.** Real drifting needs ~8 m/s at 10 m height; the meadow's wind rarely gets
   there. Keep it physical, so drifting is rare and dramatic? Or lower thresholds so the effect is visible most
   winter days?
4. **Priority between phases 3 (reductions) and 4 (air).** The reductions are where performance comes from; the air
   is where the drama is.

---

## 7. Sources

**Leaf fall and litter**

- Andersen, Pesavento & Wang (2005). *Unsteady aerodynamics of fluttering and tumbling plates.* J. Fluid Mech. 541,
  65–90. [Semantic Scholar](https://www.semanticscholar.org/paper/Unsteady-aerodynamics-of-fluttering-and-tumbling-67-Andersen-Pesavento/d49b12c42b17594f52102d6ba4c82926ae9789ab)
- Andersen, Pesavento & Wang (2005). *Analysis of transitions between fluttering, tumbling and steady descent of
  falling cards.* J. Fluid Mech. 541, 91–104. [PDF](https://dragonfly.tam.cornell.edu/publications/2005_JFM_Andersen_Pesavento_Wang_b.pdf)
- Biviano & Jensen (2025). *Settling aerodynamics is a driver of symmetry in deciduous tree leaves.* J. R. Soc.
  Interface. [Article](https://royalsocietypublishing.org/rsif/article/22/226/20240654/235857/Settling-aerodynamics-is-a-driver-of-symmetry-in) ·
  [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC12055283/) ·
  [Science News summary](https://www.sciencenews.org/article/leaf-geometry-fall-tree-carbon)
- *Leaf Shape and Self-Mulching by Trees: A Hypothesis* (2023). Symmetry. [MDPI](https://www.mdpi.com/2073-8994/15/6/1198)
- Staelens et al. *A model of wind-influenced leaf litterfall in a mixed hardwood forest.* [ResearchGate](https://www.researchgate.net/publication/237866042_A_model_of_wind-influenced_leaf_litterfall_in_a_mixed_hardwood_forest)
- McDanold et al. (2023). *DUET: a mechanistic model of leaf litter and herbaceous spatial distribution.* Ecol.
  Modelling. [USFS PDF](https://www.fs.usda.gov/rm/pubs_journals/2023/rmrs_2023_mcdanold_j001.pdf)
- Forest leaf litter along an urban–rural gradient (cites Orndorff & Lang 1981 on 11× litter above logs; Facelli &
  Pickett 1991). [PDF](https://tpyoung.ucdavis.edu/sites/g/files/dgvnsk4821/files/inline-files/forest%20leaf%20litter%20quantity.pdf)
- Litter transport by wind and microtopography. Korean J. Biol. Sci. (2001). [PDF](https://www.tandfonline.com/doi/pdf/10.1080/12265071.2001.9647622)
- Variability in aboveground carbon driven by slope aspect (litter redistribution, trap vs floor). [Draft](https://utoronto.scholaris.ca/server/api/core/bitstreams/609b207f-1171-448f-ad84-a58f4d9705a8/content)
- Sass et al. (2018). Disturbance-generated microsites (pit-and-mound, litter and snow retention). [PDF](https://site.uvm.edu/tdamato/files/2021/05/Sass-et-al.-2018-CJFR.pdf)
- Mesophication of upland oak forests: species decay rates (k values). [USFS PDF](https://research.fs.usda.gov/download/treesearch/64097.pdf)
- Long-term patterns of mass loss during decomposition (time-integrated k ≈ 75% of one-year k). [USFS PDF](https://research.fs.usda.gov/download/treesearch/36546.pdf)
- Sugar maple litter decay and drought. [PMC](https://www.ncbi.nlm.nih.gov/pmc/articles/PMC12086977/)
- Beech litter decomposition. [PMC](https://pmc.ncbi.nlm.nih.gov/articles/PMC2981742/)

**Snow**

- Locatelli & Hobbs (1974). *Fall speeds and masses of solid precipitation particles.* JGR 79. [PDF](https://www.atmos.albany.edu/facstaff/rfovell/ATM562/locatelli-hobbs-1974.pdf)
- Garrett & Yuter (2014). Riming, temperature and turbulence on fall speed. GRL. [Wiley](https://agupubs.onlinelibrary.wiley.com/doi/full/10.1002/2014GL061016)
- Snowflake fall speeds in the surface layer (2025). ACP. [Article](https://acp.copernicus.org/articles/25/16729/2025/)
- Li & Pomeroy (1997). *Estimates of threshold wind speeds for snow transport.* J. Appl. Meteor. [AMS](https://journals.ametsoc.org/view/journals/apme/36/3/1520-0450_1997_036_0205_eotwsf_2.0.co_2.xml)
- Pomeroy & Brun. *Physical properties of snow.* [PDF](https://www.inscc.utah.edu/~campbell/snowdynamics/reading/Pomeroy.pdf)
- Liston & Sturm (1998). *A snow-transport model for complex terrain* (SnowTran-3D). [ResearchGate](https://www.researchgate.net/publication/319938624_A_snow-transport_model_for_complex_terrain)
- Liston et al. (2007). *Simulating complex snow distributions in windy environments using SnowTran-3D.* [ResearchGate](https://www.researchgate.net/publication/228744729_Simulating_complex_snow_distributions_in_windy_environments_using_SnowTran-3D)
- Liston & Elder (2006). *SnowModel.* [USFS PDF](https://www.fs.usda.gov/rm/pubs_other/rmrs_2006_liston_g001.pdf)
- Willibald et al. (2020). *Angle of repose experiments with snow: role of grain shape and cohesion.* J. Glaciol. [Cambridge](https://www.cambridge.org/core/journals/journal-of-glaciology/article/angle-of-repose-experiments-with-snow-role-of-grain-shape-and-cohesion/B45F663C64F56568AFD2B9E2BFA113A6)
- Eidevåg et al. (2022). *Angle of repose of snow: cohesive properties.* [Chalmers PDF](https://research.chalmers.se/publication/528014/file/528014_Fulltext.pdf)
- Snow particle motion in cornice formation (2025). The Cryosphere. [Article](https://tc.copernicus.org/articles/19/5389/2025/)
- Revisiting snow settlement with microstructural knowledge (2026). The Cryosphere. [Article](https://tc.copernicus.org/articles/20/1257/2026/)
- X-ray microtomography of new-snow densification. J. Glaciol. [Cambridge](https://www.cambridge.org/core/journals/journal-of-glaciology/article/xray-microtomography-analysis-of-isothermal-densification-of-new-snow-under-external-mechanical-stress/E4D7CFE488A1EC34B51FE9EE6C2DE5D9)
- Judson & Doesken. *Density of freshly fallen snow in the central Rocky Mountains.* [PDF](https://climate.colostate.edu/pdfs/Judson_Doesken_DensityFreshFallenSnow_BAMS.pdf)
- Hedstrom & Pomeroy (1998). *Measurements and modelling of snow interception in the boreal forest.* [PDF](https://research-groups.usask.ca/hydrology/documents/pubs/papers/hedstrom_pomeroy_1998.pdf)
- Cebulski & Pomeroy (2025). Snow interception and canopy ablation parameterisations (review). [WIREs Water](https://wires.onlinelibrary.wiley.com/doi/full/10.1002/wat2.70010)

**Art, film, animation**

- Garcia. *Physics of Paths of Action* (animation tutorial). [PDF](http://www.algarcia.org/AnimationPhysics/PathAction_Tutorial.pdf)
- Falling-leaf animation exercise (principles and beats). [Page](https://mrsseckler.weebly.com/leaf.html)
- *Nausicaä* as an artefact of animation (wind through plant motion). [note.com](https://note.com/moomoo/n/n7d1d235bfcc5?hl=en)
- *Current Genres of Fate: Wind in Miyazaki.* 3 Quarks Daily. [Essay](https://3quarksdaily.com/3quarksdaily/2016/07/current-genres-of-fate-wind-in-miyazaki.html)
- Ghibli aesthetic explained (one wind, many rhythms). [Article](https://www.mlecznymlecz.com/what-makes-ghibli-look-like-ghibli-ghibli-aesthetic-explained/)
- Camera settings for falling snow. [Guide](https://markus-hagner-photography.com/camera-settings-for-photographing-falling-snow/)
- Snow as a film technique. [ScreenWeaver](https://www.screenweaver.ai/film-techniques/atmosphere/snow)
- Fake snow (history of practical snow). [Wikipedia](https://en.wikipedia.org/wiki/Fake_snow)
- Snow machines and lighting cues (backlight, low-lying snow). [Guide](https://www.siteruisfx.com/guides/integrate-snow-machine-with-lighting.html)

**Games and graphics**

- Fearing (2000). *Computer modelling of fallen snow.* SIGGRAPH. [PDF](https://graphics.stanford.edu/courses/cs448-01-spring/papers/fearing.pdf)
- Feldman & O'Brien (2002). *Modeling the accumulation of wind-driven snow.* [ACM](https://dl.acm.org/doi/10.1145/1242073.1242231)
- *A real time computer model for wind-driven fallen snow.* [ACM](https://dl.acm.org/doi/10.1145/1899950.1899976)
- Jákó & Tóth (2011). *Fast hydraulic and thermal erosion on GPU.* [CESCG PDF](https://old.cescg.org/CESCG-2011/papers/TUBudapest-Jako-Balazs.pdf) ·
  [Unity implementation](https://github.com/bshishov/UnityTerrainErosionGPU)
- Barrero. *Company of Heroes 2 rendering tech* (top-down snow mask, tracks). [PDF](https://www.gamedevs.org/uploads/company-of-heroes-2-rendering-tech.pdf)
- Barré-Brisebois (2014). *Deformable snow rendering in Batman: Arkham Origins.* GDC. [Slides](https://media.gdcvault.com/GDC2014/Presentations/Barre-Brisebois_Colin_Deformable_Snow_Rendering.pdf) ·
  [Vault](https://gdcvault.com/play/1020177/Deformable-Snow-Rendering-in-Batman)
- *Real-time rendering of accumulated snow.* [ResearchGate](https://www.researchgate.net/publication/249762382_Real-time_Rendering_of_Accumulated_Snow)
- Unity Global Snow (top-down depth coverage). [Docs](https://kronnect.com/docs/global-snow-urp/parameters/)
- Wind-slanted snow occlusion map (open implementation). [GitHub PR](https://github.com/true-sim/effects-weather/pull/5)
- Red Dead Redemption 2 snow and tessellation (player reports only). [Steam thread](https://steamcommunity.com/app/1174180/discussions/0/2961642185092923091/)
- Stomakhin et al. (2013). *A material point method for snow simulation.* [Disney](https://disneyanimation.com/publications/a-material-point-method-for-snow-simulation/)
- Rockenbeck (2021). *Blowing from the West: Simulating wind in Ghost of Tsushima.* GDC. [Vault](https://gdcvault.com/play/1027124/Blowing-from-the-West-Simulating) ·
  [Slides PDF](https://media.gdcvault.com/GDC+2021/Rockenbeck-Bill-Blowing+from+the+West.pdf)
- Ghost of Tsushima particles lifting over terrain (secondary notes). [GitHub issue](https://github.com/anweather/boatgame/issues/1182)
- Wind simulation resources (God of War 3D fluid wind). [gpvm.org](https://gpvm.org/resources/categories/physical-simulation/wind/)
- Vázquez & Balsa (2007). *Real time falling leaves.* [UPC](https://upcommons.upc.edu/server/api/core/bitstreams/80fb9693-6566-4ca8-ba25-96ba5559cab1/content)
- *GPU based real-time simulation of massive falling leaves.* Computational Visual Media. [Springer](https://link.springer.com/article/10.1007/s41095-015-0025-1)
- Thomas (2014). *Compute-based GPU particle systems.* GDC. [PDF](https://media.gdcvault.com/GDC2014/Presentations/Gareth_Thomas_Compute-based_GPU_Particle.pdf)
- Wicked Engine. *GPU-based particle simulation* (depth-buffer collision). [Blog](https://wickedengine.net/2017/11/gpu-based-particle-simulation/)
- Cook, Halstead, Planck & Ryu (2007). *Stochastic simplification of aggregate detail.* [ACM](https://dl.acm.org/doi/10.1145/1275808.1276476)
- Pixar. *Environment rendering optimization for The Good Dinosaur.* [ACM](https://dl.acm.org/doi/abs/10.1145/2775280.2792545)
