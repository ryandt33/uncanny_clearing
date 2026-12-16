import { SHADERS } from './shaders';

// Every program is a preamble (common + scene, post or nothing) plus a vertex and fragment body.
// Programs compile in parallel where the driver allows; finish() waits, checks and binds sampler units.
export function createPrograms(gl) {
  const PAR = gl.getExtension('KHR_parallel_shader_compile');
  const src = (n) => SHADERS[n],
    QV = '#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(p,0,1);}';
  // texture unit for each sampler uniform
  const UN = {
    uSkA: 0,
    uSkB: 1,
    uHt: 2,
    uM: 3,
    uCan: 4,
    uSh: 5,
    uTx: 6,
    uRf: 7,
    uA: 8,
    uB: 9,
    uC: 10,
    uDp: 11,
    uN3: 12,
    uG2: 13,
    uIa: 14,
    uIb: 15,
    uLfT: 16,
    uNm: 17,
  };
  const PG = {};
  const mkp = (id, vs, fs, def = '', sc = 1) => {
    const p = gl.createProgram(),
      sh = [];
    const hd = '#version 300 es\n' + def + src('common') + (sc === 2 ? src('post') : sc ? src('scene') : '');
    const mt = sc === 1 && !/SHADOW|BAKE/.test(def) && ['tree.fs', 'leaf.fs', 'solid.fs', 'water.fs', 'shroom.fs', 'plant.fs'].includes(fs) ? src('mat') : '';
    for (const [t, s] of [
      [gl.VERTEX_SHADER, vs ? hd + src(vs) : QV],
      [gl.FRAGMENT_SHADER, hd + mt + src(fs)],
    ]) {
      const x = gl.createShader(t);
      gl.shaderSource(x, s);
      gl.compileShader(x);
      gl.attachShader(p, x);
      sh.push(x);
    }
    gl.linkProgram(p);
    PG[id] = { p, sh };
  };
  mkp('tex', 0, 'tex.fs', '', 0);
  mkp('n3', 0, 'n3.fs', '', 0);
  mkp('nrm', 0, 'nrm.fs', '', 0);
  mkp('lf', 0, 'lf.fs', '', 0);
  mkp('pano', 0, 'pano.fs', '', 0);
  for (const n of ['tree', 'leaf', 'solid']) {
    mkp(n, n + '.vs', n + '.fs');
    mkp(n + 'S', n + '.vs', n + '.fs', '#define SHADOW\n');
    if (n !== 'solid') mkp(n + 'B', n + '.vs', n + '.fs', '#define BAKE\n');
    // the water-reflection pass clips at the surface; the main pass is compiled without that discard so early depth
    // rejection stays on
    mkp(n + 'C', n + '.vs', n + '.fs', '#define CLIP\n');
  }
  for (const n of ['grass', 'flower', 'water', 'sky', 'part', 'imp', 'plant', 'shroom']) mkp(n, n + '.vs', n + '.fs');
  mkp('impC', 'imp.vs', 'imp.fs', '#define CLIP\n');
  for (const n of ['down', 'up', 'final']) mkp(n, 0, n + '.fs', '', 0);
  for (const n of ['gi', 'vol', 'comp', 'taa', 'dof', 'meter']) mkp(n, 0, n + '.fs', '', 2);
  const fin = async (id) => {
    const q = PG[id];
    if (PAR)
      while (!gl.getProgramParameter(q.p, PAR.COMPLETION_STATUS_KHR)) await new Promise((r) => setTimeout(r, 20));
    if (!gl.getProgramParameter(q.p, gl.LINK_STATUS))
      throw Error(
        id + ': ' + q.sh.map((s) => gl.getShaderInfoLog(s) || '').join('') + (gl.getProgramInfoLog(q.p) || ''),
      );
    const u = {};
    q.u = (n) => (n in u ? u[n] : (u[n] = gl.getUniformLocation(q.p, n)));
    gl.useProgram(q.p);
    for (const n in UN) if (q.u(n)) gl.uniform1i(q.u(n), UN[n]);
  };
  return {
    PG,
    finish: async () => {
      for (const id in PG) await fin(id);
    },
  };
}
