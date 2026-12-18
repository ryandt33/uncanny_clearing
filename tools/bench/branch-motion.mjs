// Capture centre lines directly from the production WebGL vertex shader.
// Use the same generated geometry and texture for either shader revision.
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import assert from 'node:assert/strict';
import { launch, open } from './gpu.mjs';
import { TUBE_WORDS } from '../../src/world/branchWind.js';

const [url = 'http://127.0.0.1:5173/', reference] = process.argv.slice(2);
function source(folder) {
  return [
    '#version 300 es',
    '#define SHADOW',
    ...['common', 'paper', 'scene', 'tree.vs'].map((name) => readFileSync(join(folder, name + '.glsl'), 'utf8')),
  ].join('\n');
}
const shaders = { current: source('src/gl/shaders') };
if (reference) shaders.reference = source(reference);
const browser = await launch();
try {
  const { page, errs } = await open(browser, url, { __gpu: 0 });
  const rows = await page.evaluate(
    async ({ shaders, words }) => {
      const { gl, R, trees } = window.__meadow;
      const { growTree } = await import('/src/world/growTree.js');
      const { treeWind } = await import('/src/sim/treeWind.js');
      const { SP } = await import('/src/world/species.js');
      const results = [];
      function compile(type, src) {
        const s = gl.createShader(type);
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
        return s;
      }
      const fs = compile(
        gl.FRAGMENT_SHADER,
        '#version 300 es\nprecision highp float; out vec4 o; void main(){o=vec4(1.);}',
      );
      gl.activeTexture(gl.TEXTURE6);
      gl.bindTexture(gl.TEXTURE_2D_ARRAY, R.dbgTex.tX);
      gl.enable(gl.RASTERIZER_DISCARD);
      for (const [label, src] of Object.entries(shaders)) {
        const program = gl.createProgram();
        gl.attachShader(program, compile(gl.VERTEX_SHADER, src));
        gl.attachShader(program, fs);
        gl.transformFeedbackVaryings(program, ['vO'], gl.INTERLEAVED_ATTRIBS);
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
        gl.useProgram(program);
        const loc = (name) => gl.getUniformLocation(program, name);
        const tLoc = loc('uT'),
          windLoc = loc('uBend');
        gl.uniform1i(loc('uTx'), 6);
        gl.uniform2f(loc('uWd'), 0.86, -0.51);
        for (const key of ['oak', 'birch', 'pine']) {
          const tree = trees.find((t) => t.k === key);
          const mesh = growTree(1000 + tree.i * 37 + key.length * 311 + key.charCodeAt(0), key);
          const data = new Float32Array(mesh.vb);
          const samples = [];
          for (let i = 0; i < mesh.lod[0];) {
            const a = mesh.ix[i],
              b = mesh.ix[i + 2];
            i += (b - a - 1) * 6;
            const start = a * words,
              end = b * words;
            // Exclude the leader, dead wood and the tiny collars inside forks.
            if (!data[start + 13] || data[start + 8] < 1 || data[end + 8] < 1 || data[end + 7] > 1) continue;
            if (
              Math.hypot(data[start] - data[end], data[start + 1] - data[end + 1], data[start + 2] - data[end + 2]) <
              0.03
            )
              continue;
            for (const p of [start, end]) samples.push(data[p], data[p + 1], data[p + 2], data[p + 13]);
          }
          const count = samples.length / 4,
            base = new Float32Array(count * 3),
            frame = new Float32Array(count * 3);
          gl.bindVertexArray(gl.createVertexArray());
          gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
          gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(samples), gl.STATIC_DRAW);
          for (const [at, size, offset] of [
            [0, 3, 0],
            [5, 1, 12],
          ]) {
            gl.enableVertexAttribArray(at);
            gl.vertexAttribPointer(at, size, gl.FLOAT, false, 16, offset);
          }
          // g=T=1 gives the centre of each mature ring, independent of its radius.
          gl.vertexAttrib4f(3, 1, 9, 0, 0);
          gl.uniform4f(loc('uTr'), tree.x, tree.y, tree.z, tree.rot);
          gl.uniform4f(loc('uTg'), 1, tree.sc, tree.ph, 0);
          const buf = gl.createBuffer();
          gl.bindBufferBase(gl.TRANSFORM_FEEDBACK_BUFFER, 0, buf);
          gl.bufferData(gl.TRANSFORM_FEEDBACK_BUFFER, frame.byteLength, gl.STREAM_READ);
          const bend = new Float32Array(4);
          function capture(time, wind, out) {
            gl.uniform1f(tLoc, time);
            gl.uniform1f(loc('uWind'), wind);
            gl.uniform4fv(windLoc, treeWind(bend, tree, SP[key], 1, { wind, wd: [0.86, -0.51] }, time));
            gl.beginTransformFeedback(gl.POINTS);
            gl.drawArrays(gl.POINTS, 0, count);
            gl.endTransformFeedback();
            gl.getBufferSubData(gl.TRANSFORM_FEEDBACK_BUFFER, 0, out);
            if (gl.getError()) throw Error('Vertex readback failed');
          }
          capture(0, 0, base);
          const length = (f, i) => Math.hypot(f[i] - f[i + 3], f[i + 1] - f[i + 4], f[i + 2] - f[i + 5]);
          const peak = new Float64Array(count / 2);
          let motion = 0;
          for (let j = 0; j < 80; j++) {
            capture(12 + j / 10, 1.5, frame);
            for (let i = 0; i < frame.length; i += 6) {
              const strain = Math.abs(length(frame, i) / length(base, i) - 1);
              peak[i / 6] = Math.max(peak[i / 6], strain);
              motion = Math.max(
                motion,
                Math.hypot(frame[i] - base[i], frame[i + 1] - base[i + 1], frame[i + 2] - base[i + 2]),
              );
            }
          }
          peak.sort();
          results.push({
            label,
            key,
            segments: peak.length,
            p95PeakPercent: 100 * peak[Math.floor(0.95 * peak.length)],
            maxPercent: 100 * peak.at(-1),
            maxMovementCm: 100 * motion,
          });
        }
      }
      return results;
    },
    { shaders, words: TUBE_WORDS },
  );
  console.table(rows);
  assert.deepEqual(errs, []);
  for (const row of rows.filter((row) => row.label === 'current')) {
    assert(row.segments > 100 && row.maxMovementCm > 1, 'No measurable limb motion');
    assert(row.maxPercent < 0.02, 'Rigid limb stretched under wind');
  }
} finally {
  await browser.close();
}
