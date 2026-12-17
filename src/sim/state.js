// Live simulation state, shared by the sim, renderer and controls.
// S: clock and settings. W: weather. E: sun, sky and season derived each frame. cam: eased camera, cg: its goal.
export const S = { T: 0.3, tod: 17.0, D: 2.72, play: true, yr: 600, day: 1800, wx: 'auto', t: 0, tool: 'look', sp: 'oak' };
export const W = { cov: 0.28, dark: 0, rain: 0, snow: 0, fog: 0, wind: 0.35, wet: 0, acc: 0, flash: 0 };
export const E = {};
// style controls (docs/design README §F, look-research §6): 0 = physical render. ab abstraction, vm value massing,
// ed edges, pal palette, med medium, stk stroke. Presets are points in this space; the renderer eases toward it.
export const ST = { ab: 0, vm: 0, ed: 0, pal: 0, med: 0, stk: 0, cut: 0, stp: 0, obj: 0, wb: 0, chc: 0, ir: 0 };
export const STYLES = {
  real: { ab: 0, vm: 0, ed: 0, pal: 0, med: 0, stk: 0 },
  water: { ab: 0.75, vm: 0.45, ed: 0.8, pal: 0.3, med: 0.9, stk: 0 },
  gouache: { ab: 0.55, vm: 0.75, ed: 0.3, pal: 0.6, med: 0.35, stk: 0.25 },
  oil: { ab: 0.7, vm: 0.45, ed: 0.2, pal: 0.45, med: 0.3, stk: 0.9 },
  paper: { obj: 1 },
  mosaic: { ab: 0.6, cut: 1, stp: 1 },
  wood: { ab: 0.55, wb: 1 },
  charcoal: { ab: 0.35, chc: 1 },
  infrared: { ir: 1 },
  oilir: { ab: 0.7, vm: 0.45, ed: 0.2, pal: 0.45, med: 0.3, stk: 0.9, ir: 1 },
};
export const cam = { x: 2.6, z: 2, h: 2.2, yaw: 0.9, pitch: 0.1, d: 16.6 },
  cg = { ...cam };
export const YM = 60; // years on the timeline
export const AL = { mode: 0, seed: 1 }; // alien world: 0 Earth, 1 Psychedelic, 2 Xeno, and the seed that draws it (sim/alien.js)
export const flags = { fast: 0 }; // frames of fast sky repainting left after a jump in time or weather
