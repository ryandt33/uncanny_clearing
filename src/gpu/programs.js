import { WGSL } from './shaders.gen.js';

// The WebGPU twin of gl/programs.js: one program record per generated WGSL program, with the same PG[id].p / .u()
// shape the renderer uses. `final` drawn to the canvas swaps to its unflipped variant inside glw.
export function createProgramsGPU(gl) {
  const PG = {};
  for (const id in WGSL) {
    const p = gl._program(id, WGSL[id]);
    PG[id] = { p, u: p.loc };
  }
  PG.final.p.cv = PG['final@cv'].p;
  return { PG, finish: () => gl._check() };
}
