// Live simulation state, shared by the sim, renderer and controls.
// S: clock and settings. W: weather. E: sun, sky and season derived each frame. cam: eased camera, cg: its goal.
export const S = { T: 0.3, tod: 17.0, D: 2.72, play: true, yr: 600, day: 1800, wx: 'auto', t: 0, tool: 'look', sp: 'oak' };
export const W = { cov: 0.28, dark: 0, rain: 0, snow: 0, fog: 0, wind: 0.35, wet: 0, acc: 0, flash: 0 };
export const E = {};
export const cam = { x: 2.6, z: 2, h: 2.2, yaw: 0.9, pitch: 0.1, d: 16.6 },
  cg = { ...cam };
export const YM = 60; // years on the timeline
export const flags = { fast: 0 }; // frames of fast sky repainting left after a jump in time or weather
