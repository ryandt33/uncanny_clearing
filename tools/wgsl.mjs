// Generates the WebGPU shaders from the GLSL sources: `npm run wgsl` (needs naga-cli 30: `cargo install naga-cli@30`).
// GLSL stays the single source. Each program is rewritten to Vulkan GLSL (one uniform block shared by both stages,
// split texture/sampler pairs, explicit varying locations), translated by naga and compacted to what its entry point
// reaches. Vertex shaders end with a y flip and a [-1,1]→[0,1] depth remap, so every off-screen target holds exactly
// the bytes WebGL would write (gl_FragCoord, dFdy, viewports and uv all match). The canvas variant of `final` skips
// the flip and mirrors gl_FragCoord instead. Output: src/gpu/shaders.gen.js with the WGSL and a layout per program.
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { tmpdir, homedir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { earthLighting, packedOutputs, reflectionProbe } from './wgslVariants.mjs';
import { PROGRAMS, MAT, PAPER } from '../src/gl/programList.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SD = join(ROOT, 'src/gl/shaders');
const NAGA = process.env.NAGA || join(homedir(), '.cargo/bin/naga');
const rd = (n) => readFileSync(join(SD, n + '.glsl'), 'utf8');
const QV = 'void main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(p,0,1);}';

// WGSL uniform-space size and alignment
const SA = {
  float: [4, 4], int: [4, 4], uint: [4, 4],
  vec2: [8, 8], ivec2: [8, 8], uvec2: [8, 8],
  vec3: [12, 16], ivec3: [12, 16], uvec3: [12, 16],
  vec4: [16, 16], ivec4: [16, 16], uvec4: [16, 16],
  mat3: [48, 16], mat4: [64, 16],
};
const TEX = {
  sampler2D: ['texture2D', 'sampler', '2d'],
  sampler2DArray: ['texture2DArray', 'sampler', '2d-array'],
  sampler3D: ['texture3D', 'sampler', '3d'],
  sampler2DShadow: ['texture2D', 'samplerShadow', 'shadow'],
  usampler2D: ['utexture2D', 'sampler', 'u2d'],
};
const clean = (s) =>
  s
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/\/\/[^\n]*/g, '')
    .replace(/precision\s+\w+\s+\w+\s*;/g, '');

// pull loose uniform declarations out of a stage, in order
function uniforms(src, uni, smp) {
  return src.replace(/\buniform\s+(?:highp\s+|mediump\s+|lowp\s+)?(\w+)\s+([\w[\]\s,]+);/g, (m, ty, names) => {
    for (let n of names.split(',')) {
      n = n.trim();
      const a = /^(\w+)\s*\[\s*(\d+)\s*\]$/.exec(n),
        name = a ? a[1] : n;
      if (TEX[ty]) {
        if (!smp.some((x) => x.n === name)) smp.push({ n: name, ty });
      } else if (!uni.some((x) => x.n === name)) uni.push({ n: name, ty, len: a ? +a[2] : 0 });
    }
    return '';
  });
}

// replace `name[expr]` with `name[expr].sw`, matching brackets
function swizzleIndex(src, name, sw) {
  const re = new RegExp('\\b' + name + '\\s*\\[', 'g');
  let out = '',
    last = 0,
    m;
  while ((m = re.exec(src))) {
    let i = m.index + m[0].length,
      d = 1;
    while (d) d += src[i] === '[' ? 1 : src[i] === ']' ? -1 : 0, i++;
    out += src.slice(last, i) + sw;
    last = re.lastIndex = i;
  }
  return out + src.slice(last);
}

// On tile renderers, outputs of transformed primitives may stay resident
// until rasterization. Only export values these depth shaders actually read.
// Removed fragment inputs have no declarations, so a new use fails the build.
const depthVaryings = {
  treeS: [], solidS: [], twigS: ['vTy'],
  leafS: ['vU', 'vTy'],
  leafP: ['vU', 'vC', 'vTy', 'vLy'],
  leafSNP: ['vU', 'vTy'],
};
function stage(src, kind, uni, smp, vary, flip, keep) {
  const io = { in: 0, out: 0 },
    attrs = [];
  src = src.replace(
    /(layout\s*\(\s*location\s*=\s*(\d+)\s*\)\s*)?\b(?:(flat|smooth|centroid)\s+)?\b(in|out)\s+(?:(flat|smooth|centroid)\s+)?(\w+)\s+([\w\s,]+);/g,
    (m, lay, ln, q1, dir, q2, ty, names) => {
      const q = q1 || q2 ? (q1 || q2) + ' ' : '';
      return names
        .split(',')
        .map((n) => {
          n = n.trim();
          if (keep && dir === (kind === 'vert' ? 'out' : 'in') && !keep.includes(n))
            return kind === 'vert' ? `${ty} ${n};` : '';
          let loc;
          if (lay) loc = +ln;
          else if (kind === 'frag' && dir === 'in') {
            loc = vary[n];
            if (loc === undefined) throw Error('fragment input without vertex output: ' + n);
          } else loc = io[dir]++;
          if (kind === 'vert' && dir === 'out') vary[n] = loc;
          if (kind === 'vert' && dir === 'in') attrs.push({ n, ty, loc });
          return `layout(location=${loc}) ${q}${dir} ${ty} ${n};`;
        })
        .join('\n');
    },
  );
  // vec2 / scalar arrays have a 16-byte stride in uniform space: hold them as vec4 arrays
  for (const u of uni)
    if (u.len && SA[u.ty][1] < 16) src = swizzleIndex(src, u.n, u.ty === 'vec2' ? '.xy' : '.x');
  let decl = '';
  smp.forEach((s, i) => {
    const [t, sm] = TEX[s.ty];
    decl += `layout(set=1,binding=${2 * i}) uniform ${t} ${s.n}_t;\nlayout(set=1,binding=${2 * i + 1}) uniform ${sm} ${s.n}_s;\n`;
    src = src.replace(
      new RegExp('\\b(texture|textureLod|textureGrad|texelFetch|textureSize|textureOffset|textureLodOffset|texelFetchOffset)\\(\\s*' + s.n + '\\s*,', 'g'),
      (m, f) => `${f}(${s.ty}(${s.n}_t,${s.n}_s),`,
    );
  });
  const blk = uni.length
    ? 'layout(std140,set=0,binding=0) uniform U {\n' +
      uni.map((u) => ` ${u.len && SA[u.ty][1] < 16 ? (u.ty.startsWith('i') ? 'ivec4' : 'vec4') : u.ty} ${u.n}${u.len ? `[${u.len}]` : ''};\n`).join('') +
      '};\n'
    : '';
  src = src.replace(/\bgl_InstanceID\b/g, 'int(gl_InstanceIndex)').replace(/\bgl_VertexID\b/g, 'int(gl_VertexIndex)');
  if (kind === 'vert') {
    src = src.replace(/\bvoid\s+main\s*\(\s*\)/, 'void main0()');
    src += flip
      ? '\nvoid main(){main0();gl_Position.y=-gl_Position.y;gl_Position.z=(gl_Position.z+gl_Position.w)*.5;}\n'
      : '\nvoid main(){main0();gl_Position.z=(gl_Position.z+gl_Position.w)*.5;}\n';
  }
  return { src: '#version 450\n' + blk + decl + src, attrs };
}

function naga(glsl, kind, dir, name) {
  const i = join(dir, name + '.' + kind),
    o = i + '.wgsl';
  writeFileSync(i, glsl);
  const r = spawnSync(NAGA, ['--input-kind', 'glsl', '--shader-stage', kind, '--entry-point', 'main', '--compact', i, o], {
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  if (r.error) throw Error('naga not found (' + NAGA + '): cargo install naga-cli@30');
  if (r.status || (r.stderr || '').trim()) throw Error(name + '.' + kind + ':\n' + (r.stderr || r.stdout));
  let w = readFileSync(o, 'utf8');
  // The camera depth and colour draws compare for exact equality.
  // Preserve the same position across both pipelines on every adapter.
  if (kind === 'vert' && ['solid', 'solidS', 'leaf', 'leafP', 'leafSN', 'leafSNP'].includes(name)) {
    if (!w.includes('@builtin(position)')) throw Error('Missing vertex position for ' + name);
    w = w.replace('@builtin(position)', '@invariant @builtin(position)');
  }
  // gath(uv) stubs (see shmm.fs) become real gathers of the stub's texture
  w = w.replace(/fn gath\((\w+): vec2<f32>\) -> vec4<f32> \{[\s\S]*?\n\}/, (m, a) => {
    const t = /textureSampleLevel\((\w+)_t, (\w+)_s/.exec(m);
    if (!t) throw Error(name + ': gath() stub without a texture');
    return `fn gath(${a}: vec2<f32>) -> vec4<f32> {\n    return textureGather(0, ${t[1]}_t, ${t[1]}_s, ${a});\n}`;
  });
  // derivatives in non-uniform control flow are fine here, as they are in WebGL
  return 'diagnostic(off, derivative_uniformity);\n' + w;
}

function build(id, vs, fs, def, sc, canvas) {
  const pre = rd('common') + (sc === 2 ? rd('post') : sc ? rd('paper') + rd('scene') : '');
  const mt = sc === 1 && !/SHADOW|BAKE/.test(def) && MAT.includes(fs) ? rd('mat') : PAPER.includes(fs) ? rd('paper') : '';
  def = '#define WGPU\n' + def; // lets a shader use what WebGL2 lacks (textureGather)
  let V = clean(def + pre + (vs ? rd(vs) : QV)),
    F = clean(def + pre + mt + rd(fs));
  if (canvas) F = F.replace(/\bgl_FragCoord\b/g, 'vec4(gl_FragCoord.x,uRes.y-gl_FragCoord.y,gl_FragCoord.zw)');
  const uni = [],
    smp = [],
    vary = {};
  V = uniforms(V, uni, smp);
  F = uniforms(F, uni, smp);
  const v = stage(V, 'vert', uni, smp, vary, !canvas, depthVaryings[id]),
    f = stage(F, 'frag', uni, smp, vary, !canvas, depthVaryings[id]);
  // uniform offsets by WGSL rules (equal to std140 once scalar/vec2 arrays are widened)
  let off = 0;
  const U = {};
  for (const u of uni) {
    const [sz, al] = SA[u.ty],
      st = u.len ? Math.max(16, Math.ceil(sz / 16) * 16) : 0;
    off = Math.ceil(off / (u.len ? 16 : al)) * (u.len ? 16 : al);
    U[u.n] = [off, u.ty, u.len, st];
    off += u.len ? st * u.len : sz;
  }
  const size = Math.max(16, Math.ceil(off / 16) * 16);
  const outs = (F.match(/layout\s*\(\s*location\s*=\s*\d+\s*\)\s*out\b/g) || []).length || 1;
  return { v, f, U, size, smp, outs };
}

const dir = mkdtempSync(join(tmpdir(), 'wgsl-'));
const out = {};
let bad = 0;
try {
  // canvas variants of the passes that can be the last one drawn (final, or the style layer after it)
  for (const [id, vs, fs, def, sc] of [...PROGRAMS, ['final@cv', 0, 'final.fs', '', 0], ['sty@cv', 0, 'sty.fs', '', 2]]) {
    try {
      const b = build(id, vs, fs, def, sc, id.endsWith('@cv'));
      const variant = sc === 1 && !def.includes('BAKE') ? earthLighting : (code) => code;
      const vw = variant(naga(b.v.src, 'vert', dir, id)),
        fw = variant(naga(b.f.src, 'frag', dir, id));
      if (/@size|@align/.test(vw + fw)) throw Error(id + ': naga padded the uniform struct; layout would not match');
      // textures the compacted stages still use, by binding
      const used = (w) => new Set([...w.matchAll(/@binding\((\d+)\)\s*var\s+(\w+)_t\s*:/g)].map((m) => m[2]));
      const uv = used(vw),
        uf = used(fw);
      // Extra entry points share the original fragment body, bindings and
      // resource layout. The water probe uses the same uniforms as water.
      const sceneColor = sc === 1 && !/BAKE/.test(def) && (!/SHADOW/.test(def) || /PRE/.test(def));
      const compact = id === 'pyr' || id === 'sky' || /CLIP/.test(def);
      const coverage = sceneColor && !/CLIP/.test(def);
      const fragment = packedOutputs(fw, compact, coverage);
      let probe;
      if (id === 'water') {
        const mask = build(id, vs, fs, def + '#define REFLECTION_DEMAND\n', sc, false);
        if (JSON.stringify([mask.U, mask.smp]) !== JSON.stringify([b.U, b.smp])) throw Error('Water probe layout mismatch');
        probe = reflectionProbe(naga(mask.f.src, 'frag', dir, 'waterMask'));
        const missing = [...used(probe)].filter((name) => !uf.has(name));
        if (missing.length) throw Error('Missing water probe bindings: ' + missing.join(', '));
      }
      for (const code of [fragment !== fw && fragment, probe]) {
        if (!code) continue;
        const file = join(dir, id + '.extra.wgsl');
        writeFileSync(file, code);
        const check = spawnSync(NAGA, [file], { encoding: 'utf8' });
        if (check.status) throw Error(id + ' WGSL variant: ' + check.stderr);
      }
      out[id] = {
        vs: vw,
        fs: fragment,
        probe,
        U: b.U,
        size: b.size,
        outs: b.outs,
        tex: b.smp
          .map((s, i) => ({ n: s.n, k: TEX[s.ty][2], b: 2 * i, v: uv.has(s.n), f: uf.has(s.n) }))
          .filter((t) => t.v || t.f),
        attrs: b.v.attrs.map((a) => [a.loc, a.ty]),
      };
    } catch (e) {
      bad++;
      console.error('FAIL', id, String(e.message).slice(0, 2000));
    }
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}
if (bad) {
  console.error(bad + ' programs failed');
  process.exit(1);
}
const js =
  '// Generated by tools/wgsl.mjs from src/gl/shaders: do not edit. Run `npm run wgsl` after changing a shader.\n' +
  'export const WGSL = ' +
  JSON.stringify(out) +
  ';\n';
writeFileSync(join(ROOT, 'src/gpu/shaders.gen.js'), js);
console.log(Object.keys(out).length + ' programs, ' + (js.length / 1024).toFixed(0) + ' KiB');
