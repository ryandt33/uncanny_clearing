// Every shader program: [id, vertex body (0 = full-screen triangle), fragment body, defines, preamble].
// Preamble: 0 common only, 1 common + scene, 2 common + post. Shared by the WebGL builder (programs.js) and the
// WGSL generator (tools/wgsl.mjs), so both back ends always hold the same set.
export const PROGRAMS = (() => {
  const L = [
    ['tex', 0, 'tex.fs', '', 0],
    ['n3', 0, 'n3.fs', '', 0],
    ['nrm', 0, 'nrm.fs', '', 0],
    ['lf', 0, 'lf.fs', '', 0],
    ['pano', 0, 'pano.fs', '', 0],
  ];
  for (const n of ['tree', 'leaf', 'solid']) {
    L.push([n, n + '.vs', n + '.fs', '', 1], [n + 'S', n + '.vs', n + '.fs', '#define SHADOW\n', 1]);
    if (n !== 'solid') L.push([n + 'B', n + '.vs', n + '.fs', '#define BAKE\n', 1]);
    // leaf depth prepass: the colour pass's alpha-to-coverage mask and depth, nothing else
    // the displaced bark shell of trunks near the camera (tree.vs displaces, tree.fs drops its parallax)
    if (n === 'tree') L.push(['treeD', 'tree.vs', 'tree.fs', '#define BRANCH\n', 1]);
    if (n === 'tree') L.push(['treeH', 'tree.vs', 'tree.fs', '#define SHELL\n', 1]);
    if (n === 'leaf') L.push(['leafP', 'leaf.vs', 'leaf.fs', '#define SHADOW\n#define PRE\n', 1]);
    // geometric conifer needles in the main view: opaque, so no discard and no alpha-to-coverage, and early depth works
    if (n === 'leaf') L.push(['leafN', 'leaf.vs', 'leaf.fs', '#define NDL\n', 1]);
    if (n === 'leaf') L.push(['leafSN', 'leaf.vs', 'leaf.fs', '#define NDL\n#define SPRAY\n', 1]);
    if (n === 'leaf') L.push(['leafSNP', 'leaf.vs', 'leaf.fs', '#define NDL\n#define SPRAY\n#define SHADOW\n#define PRE\n', 1]);
    if (n === 'leaf') L.push(['leafD', 'leaf.vs', 'leaf.fs', '#define OUTLINE\n', 1]);
    if (n === 'leaf') L.push(
      ['twig', 'leaf.vs', 'leaf.fs', '#define TWIG\n', 1],
      ['twigS', 'leaf.vs', 'leaf.fs', '#define TWIG\n#define SHADOW\n', 1],
      ['twigC', 'leaf.vs', 'leaf.fs', '#define TWIG\n#define CLIP\n', 1],
    );
    // the water-reflection pass clips at the surface; the main pass is compiled without that discard so early depth
    // rejection stays on
    L.push([n + 'C', n + '.vs', n + '.fs', '#define CLIP\n', 1]);
  }
  for (const n of ['grass', 'flower', 'water', 'sky', 'part', 'imp', 'plant', 'shroom', 'pebble']) L.push([n, n + '.vs', n + '.fs', '', 1]);
  L.push(['skylight', 0, 'skylight.fs', '', 1]);
  L.push(['impC', 'imp.vs', 'imp.fs', '#define CLIP\n', 1]);
  for (const n of ['down', 'up', 'final', 'shmm', 'svol', 'fld', 'fldd', 'fldq', 'fldw', 'fldr', 'fldl']) L.push([n, 0, n + '.fs', '', 0]);
  for (const n of ['gi', 'vol', 'comp', 'taa', 'meter', 'pyr', 'sst', 'kuw', 'pl', 'pm', 'sty']) L.push([n, 0, n + '.fs', '', 2]);
  return L;
})();
// fragment bodies that take the material helpers (normal maps, POM, GGX) unless drawn for shadow or bake
export const MAT = ['tree.fs', 'leaf.fs', 'solid.fs', 'water.fs', 'shroom.fs', 'plant.fs', 'imp.fs', 'pebble.fs', 'flower.fs'];
// fragment bodies that take the cut-paper palette (paper.glsl)
export const PAPER = ['sty.fs'];
// texture unit for each sampler uniform
export const UN = {
  uSkA: 0, uSkB: 1, uHt: 2, uM: 3, uCan: 4, uSh: 5, uTx: 6, uRf: 7, uA: 8, uB: 9, uC: 10,
  uDp: 11, uN3: 12, uG2: 13, uIa: 14, uIb: 15, uLfT: 16, uNm: 17, uZp: 19, uCp: 20, uShM: 18, uShD: 21, uSV: 22, uDn: 23, uSkLight: 23, uFl: 24, uScn: 25, uPd: 26, uPl: 27,
  // Obstacles are only sampled while advancing the field. The water
  // pass rebinds uScn later. Stay within WebGL2's 32 slots on this Mac.
  uFld: 28, uFp: 29, uFq: 30, uSrc: 31, uOb: 25,
};
