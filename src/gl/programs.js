import { SHADERS } from './shaders';
import { PROGRAMS, MAT, PAPER, UN } from './programList';

// Every program is a preamble (common + scene, post or nothing) plus a vertex and fragment body.
// Programs compile in parallel where the driver allows; finish() waits, checks and binds sampler units.
export function createPrograms(gl) {
  const PAR = gl.getExtension('KHR_parallel_shader_compile');
  const src = (n) => SHADERS[n],
    QV = '#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(p,0,1);}';
  const PG = {};
  const mkp = (id, vs, fs, def = '', sc = 1) => {
    const p = gl.createProgram(),
      sh = [];
    const hd = '#version 300 es\n' + def + src('common') + (sc === 2 ? src('post') : sc ? src('paper') + src('scene') : '');
    const mt = sc === 1 && !/SHADOW|BAKE/.test(def) && MAT.includes(fs) ? src('mat') : PAPER.includes(fs) ? src('paper') : '';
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
  for (const [id, vs, fs, def, sc] of PROGRAMS) mkp(id, vs, fs, def, sc);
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
    // Uniform names are local to a program. uPl and uFl, for example, are also
    // a plant parameter and a lightning intensity in unrelated programs.
    const count = gl.getProgramParameter(q.p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < count; i++) {
      const { name, type } = gl.getActiveUniform(q.p, i);
      if (name in UN && [gl.SAMPLER_2D, gl.SAMPLER_2D_ARRAY, gl.SAMPLER_3D, gl.SAMPLER_2D_SHADOW, gl.UNSIGNED_INT_SAMPLER_2D].includes(type))
        gl.uniform1i(q.u(name), UN[name]);
    }
  };
  return {
    PG,
    finish: async () => {
      for (const id in PG) await fin(id);
    },
  };
}
