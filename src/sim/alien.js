// Alien worlds, each drawn whole from one seed, so a world can be named, shared and brought back. AL.mode 0 leaves the
// meadow exactly as it is.
//   1 Psychedelic: free distortion. The light's hue turned, the land in clashing colour patches, twisted trees,
//     corkscrew grass, glowing specimens, a ringed planet (uAlA..uAlF; scene.glsl alienOf, alW).
//   2 Xeno: the same meadow under other physics. A star of another temperature, an atmosphere with its own scattering
//     and absorbing gas (sky and sunlight from one model, weather.js and pano.fs), a plant pigment suited to that
//     star, and a few new tree species grown by the ordinary growth rules from new parameters (xenoFlora).
// Floating stones and the planet belong to both.
import { AL } from './state';

const rng = (a) => () => {
  a = (a + 0x6d2b79f5) | 0;
  let t = Math.imul(a ^ (a >>> 15), 1 | a);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;
const sst = (a, b, x) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1);
  return t * t * (3 - 2 * t);
};
let key = null,
  P = null;

// seven vec4s, in the order the shaders read them (uAlA..uAlF, uXe)
export function alienParams() {
  const k = AL.mode + ':' + AL.seed;
  if (k === key) return P;
  const r = rng(AL.seed * 2654435761);
  r();
  P = [
    [AL.mode === 1 ? 1 : 0, r() * TAU, 1.2 + 0.9 * r(), 0.8 + 2.4 * r()], // on, global hue turn, chroma gain, patch hue swing
    [0.03 + 0.12 * r(), (r() - 0.5) * 0.5, 0.1 + 0.45 * r(), 0.03 + 0.1 * r()], // patch frequency, tree twist, tree bulge, grass spiral
    [0.1 + 0.6 * r(), 0.08 + 0.45 * r(), 0.25 + 1.2 * r(), 2 + 14 * r()], // grass stretch, floating stones share, float height, mushroom scale
    [r() * TAU, 0.52 + 0.48 * r(), 0.08 + 0.18 * r(), (r() - 0.5) * 1.4], // planet azimuth, elevation, angular radius, ring tilt
    [r() * TAU, r() * TAU, 0.02 + 0.1 * r(), r() * TAU], // planet hue, liquid hue, glowing share, glow hue
    [Math.exp((r() - 0.5) * 2.2), 1 + 6 * r() * r(), 1 + 4 * r() * r(), 1 + 5 * r() * r()], // crown stretch (<1 parasols, >1 spires), boulder scale, grass width, flower scale
  ];
  const X = xeno();
  P.push([AL.mode === 2 ? 1 : 0, X.pig, X.pc, X.pl]); // uXe: on, pigment hue turn (from chlorophyll green), chroma, lightness
  key = k;
  return P;
}

// a star's colour from its temperature (blackbody, fitted; Tanner Helland), scaled to unit luminance
function bb(T) {
  const t = T / 100;
  const r = t <= 66 ? 255 : 329.7 * Math.pow(t - 60, -0.1332),
    g = t <= 66 ? 99.47 * Math.log(t) - 161.12 : 288.12 * Math.pow(t - 60, -0.0755),
    b = t >= 66 ? 255 : t <= 19 ? 0 : 138.52 * Math.log(t - 10) - 305.04;
  const c = [r, g, b].map((v) => Math.pow(Math.min(Math.max(v, 0), 255) / 255, 2.2)),
    l = c[0] * 0.2126 + c[1] * 0.7152 + c[2] * 0.0722;
  return c.map((v) => v / l);
}

// the Xeno world's physics, from the seed alone. Earth's values when the mode is off, so nothing else changes.
const EARTH = { br: [5.8e-6, 13.5e-6, 33.1e-6], bo: [0.65e-6, 1.88e-6, 0.085e-6], star: [1, 1, 1], pig: 0, pc: 1, pl: 1 };
let xk = null,
  XV = EARTH;
export function xeno() {
  if (AL.mode !== 2) return EARTH;
  if (xk === AL.seed) return XV;
  const r = rng(AL.seed * 2246822519 + 7);
  r();
  // the star: 2700 K (a red dwarf's orange light) to 9500 K (white-blue), with Sun-like ones rarer
  const T = lerp(2700, 9500, Math.pow(r(), 0.85)),
    // scattering by particles of another size: Rayleigh (gas molecules) goes as wavelength^-4; larger particles flatten
    // it toward white, a denser atmosphere deepens it. Wavelengths 680/550/440 nm, scaled so the green matches Earth's.
    k = lerp(1.2, 6, r()),
    den = lerp(0.6, 2.4, r()),
    br = [680, 550, 440].map((w) => 13.5e-6 * den * Math.pow(550 / w, k)),
    // an absorbing gas (ozone's role) with its own band: a lobe over the three channels, peak and strength seeded
    pk = r() * 3,
    st = lerp(0.3, 7, r() * r()),
    bo = [0, 1, 2].map((i) => st * 1e-6 * Math.exp(-Math.pow((i - pk) / 0.8, 2)) + 0.05e-6);
  // plant pigment suited to the starlight: photosynthesis takes what is plentiful and reflects the rest. Under a cool
  // star leaves go dark, purple to near black; Sun-like light keeps them green to teal; a hot star's plants reflect
  // its overabundant blue, turning yellow to orange. Hues in Oklab degrees, chlorophyll green at 142.
  const hc = T < 4000 ? lerp(320, 345, r()) : T < 5200 ? lerp(350, 395, r()) : T < 6800 ? lerp(160, 215, r()) : lerp(55, 85, r());
  const pl = T < 4000 ? lerp(0.35, 0.6, r()) : 1 - 0.15 * r();
  XV = { T, k, den, br, bo, star: bb(T), pig: ((hc - 142) / 180) * Math.PI, pc: lerp(0.9, 1.4, r()), pl };
  xk = AL.seed;
  return XV;
}

// New tree species for the Xeno world: a few archetypes, each a full set of growth parameters, so every tree of one
// kind grows the same way (one crown form, one branching habit) and the kinds stay distinct and everywhere.
// Shape families for the crown profile (width against height within the crown, 0 base .. 1 top).
const PROF = [
  (t) => Math.pow(Math.max(0, 1 - t), 0.9) * 0.95 + 0.05, // cone
  (t) => Math.pow(sst(0.45, 1, t), 0.6) * (1 - sst(0.93, 1, t) * 0.7), // parasol: all the crown at the top
  () => 0.55, // column
  (t) => Math.pow(Math.min(Math.max(t, 0), 1), 0.7) * 0.9 + 0.1, // vase: widening upward
  (t) => Math.sqrt(Math.max(0, Math.sin(Math.PI * Math.min(Math.max(t, 0), 1)))), // globe
  (t) => (0.55 + 0.45 * Math.cos(t * TAU * 2.5)) * (1 - t * 0.6), // tiers: whorls of limbs with gaps between
];
export const PROFN = ['cone', 'parasol', 'column', 'vase', 'globe', 'tiers'];
let fk = null,
  FV = null;
export function xenoFlora() {
  if (AL.mode !== 2) return null;
  if (fk === AL.seed) return FV;
  const r = rng(AL.seed * 3266489917 + 11);
  r();
  const arch = (shrub) => {
    const pf = Math.floor(r() * PROF.length);
    return {
      pf,
      prof: PROF[pf],
      hs: shrub ? lerp(0.8, 1.5, r()) : lerp(0.6, 1.7, r()), // height relative to the kind it replaces
      R: lerp(0.18, 0.95, r()),
      clr: shrub ? lerp(0.05, 0.3, r()) : lerp(0.1, 0.65, r()), // clear trunk before the crown
      ap: lerp(0.3, 1, r()), // apical dominance: one leader, or many equal stems
      trop: lerp(-0.35, 0.45, r()), // weeping (negative) to reaching up
      hz: r() < 0.4 ? lerp(0.2, 0.9, r()) : 0, // limbs drawn to the horizontal: flat tiers
      fa: lerp(0.05, 0.75, r()), // fork angle (cosine bound): low opens wide forks
      att: lerp(0.6, 1.3, r()),
      L: lerp(0.06, 0.32, r()),
      W: lerp(0.15, 0.9, r()),
      drp: lerp(0, 0.8, r()),
    };
  };
  const A = [arch(0), arch(0), arch(0), arch(1)];
  // which archetype each kind becomes: broadleaves share two, conifers a third, shrubs the fourth
  const map = { oak: 0, maple: 0, cherry: 0, birch: 1, willow: 1, pine: 2, hazel: 3, thorn: 3, gorse: 3 };
  FV = { A, map, key: 'x' + AL.seed };
  fk = AL.seed;
  return FV;
}

export const randomSeed = () => 1 + Math.floor(Math.random() * 999998);
