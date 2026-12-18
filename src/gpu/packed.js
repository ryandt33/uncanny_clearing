// Round before the attachment conversion. Some drivers truncate at the
// render target, which darkens the scene and shifts the less precise blue
// channel even more. Preserve alpha for blending and coverage.
export const roundRGB = `
fn roundHDR(c: vec4f) -> vec4f {
  let bits = bitcast<vec3u>(clamp(c.rgb, vec3f(0.), vec3f(65024., 65024., 64512.)));
  // 6, 6 and 5 explicit mantissa bits. At exact midpoints choose even to
  // avoid a systematic bias in successive 2x2 downsampling steps.
  let odd = (bits >> vec3u(17u, 17u, 18u)) & vec3u(1u);
  let biased = bits + vec3u(0xffffu, 0xffffu, 0x1ffffu) + odd;
  let q = bitcast<vec3f>(biased & vec3u(0xfffe0000u, 0xfffe0000u, 0xfffc0000u));
  return vec4f(q, c.a);
}
`;

// Average in float before the final format conversion. A hardware packed
// resolve on the test GPU truncated mixed samples even after input rounding.
export const resolveRGB = `
@group(0) @binding(0) var colors: texture_multisampled_2d<f32>;
@group(0) @binding(1) var depths: texture_depth_multisampled_2d;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  let q = vec2f(f32(i & 1u), f32(i >> 1u)) * 4. - 1.;
  return vec4f(q, 0., 1.);
}
// Outside these tiles the earlier opaque resolve already contains the
// exact same average and depth. Skip rasterization for those tiles.
@group(0) @binding(2) var<storage, read> tiles: array<u32>;
@vertex fn vsWet(@builtin(vertex_index) i: u32, @builtin(instance_index) k: u32) -> @builtin(position) vec4f {
  if (tiles[arrayLength(&tiles) / 2u + k] == 0u) { return vec4f(2., 2., 0., 1.); }
  let size = textureDimensions(colors);
  let cols = (size.x + 63u) / 64u;
  let p = vec2u(k % cols, k / cols) + vec2u(i & 1u, i >> 1u);
  let q = min(vec2f(p) * 64. / vec2f(size), vec2f(1.));
  return vec4f(q.x * 2. - 1., 1. - q.y * 2., 0., 1.);
}
struct Output {
  @location(0) color: vec4f,
  @location(1) depth: f32,
};
${roundRGB}
@fragment fn fs(@builtin(position) p: vec4f) -> Output {
  let q = vec2i(p.xy);
  let avg = (textureLoad(colors, q, 0) + textureLoad(colors, q, 1)
          + textureLoad(colors, q, 2) + textureLoad(colors, q, 3)) * .25;
  return Output(roundHDR(avg), textureLoad(depths, q, 0));
}`;
