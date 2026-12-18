// Build the format-specific entry points once, before the browser loads.
import { roundRGB } from '../src/gpu/packed.js';

// Leave a single shader module per material. Specializing the common,
// terrestrial lighting path at pipeline creation lets the driver strip
// the alternate pigments, palettes and deformations for this draw.
export function earthLighting(source) {
  const off = {
    uAlA: 'vec4f(0.)', uXe: 'vec4f(0.)', uIr: '0.f', uPap: '0.f',
    uSVon: '1.f', uQuality: 'vec2f(1.,global.uQuality.y)',
  };
  const code = source.replace(/\bglobal\.(uAlA|uXe|uIr|uPap|uSVon|uQuality)\b/g,
    (read, name) => 'select(' + read + ', ' + off[name] + ', terrestrial)');
  return code === source ? source : code.replace('struct ', 'override terrestrial: bool = false;\nstruct ');
}

export function packedOutputs(source, compact, coverage) {
  if (!compact && !coverage) return source;
  const entry = source.slice(source.lastIndexOf('@fragment'));
  const output = /return FragmentOutput\(([^)]*)\);/;
  const args = output.exec(entry)?.[1].split(', ');
  if (!args || args.length > 2 || (coverage && args.length !== 1)) throw Error('Unexpected packed output');
  let code = source + roundRGB;
  if (compact) {
    // The GI pyramid writes depth first. Its last output is color, as it
    // is in the reflection pipeline with its single output.
    const values = args.slice();
    values[values.length - 1] = 'roundHDR(' + values.at(-1) + ')';
    code += entry.replace('fn main(', 'fn packedHDR(')
      .replace(output, 'return FragmentOutput(' + values.join(', ') + ');');
  }
  if (coverage) {
    // WebGPU requires an alpha-capable first target for alpha-to-coverage.
    // Target zero has its write mask disabled. Target one gets rounded RGB.
    code += 'struct Covered { @location(0) alpha: vec4f, @location(1) color: vec4f, }\n';
    code += entry.replace('fn main(', 'fn coverageHDR(').replace(' -> FragmentOutput', ' -> Covered')
      .replace(output, 'return Covered($1, roundHDR($1));');
  }
  return code;
}

export function reflectionProbe(source) {
  const test = /fn hiddenWater\((\w+): vec3<f32>\) -> bool \{[\s\S]*?\n\}/;
  const output = /return FragmentOutput\((\w+)\);/;
  if (!test.test(source) || !output.test(source)) throw Error('Missing water probe hooks');
  // Inflate the center depth by more than the four sample offsets, including
  // rounding error. Reject only if all opaque samples occlude the water.
  return source.replace(test, `@group(2) @binding(0) var<storage, read_write> tiles: array<atomic<u32>>;
@group(2) @binding(1) var opaqueDepth: texture_depth_multisampled_2d;
fn hiddenWater(p: vec3f) -> bool {
    let pix = vec2i(p.xy);
    let z = p.z - fwidth(p.z) - 0.000002;
    let hidden = z > textureLoad(opaqueDepth, pix, 0)
        && z > textureLoad(opaqueDepth, pix, 1)
        && z > textureLoad(opaqueDepth, pix, 2)
        && z > textureLoad(opaqueDepth, pix, 3);
    if (!hidden) {
        let tile = vec2u(p.xy) / 64u;
        let stride = (textureDimensions(opaqueDepth).x + 63u) / 64u;
        atomicStore(&tiles[arrayLength(&tiles) / 2u + tile.y * stride + tile.x], 1u);
    }
    return hidden;
}`).replace(' -> FragmentOutput', '').replace(output, `let dims = vec2u($1.zw);
    let uv = clamp($1.xy, vec2f(0.), vec2f(1.));
    let tile = min(vec2u(uv * vec2f(dims)), dims - 1u) / 32u;
    let stride = (dims.x + 31u) / 32u;
    atomicStore(&tiles[tile.y * stride + tile.x], 1u);`);
}
