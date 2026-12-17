import { WGSL } from './shaders.gen.js';

// The WebGPU twin of gl/programs.js: one program record per generated WGSL program, with the same PG[id].p / .u()
// shape the renderer uses. `final` drawn to the canvas swaps to its unflipped variant inside glw.
export function createProgramsGPU(gl) {
  const PG = {};
  for (const id in WGSL) {
    const p = gl._program(id, WGSL[id]);
    PG[id] = { p, u: p.loc };
  }
  for (const id of ['final', 'sty']) PG[id].p.cv = PG[id + '@cv'].p;
  return { PG, finish: () => gl._check() };
}
