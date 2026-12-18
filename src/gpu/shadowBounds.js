// Reducing to one pair of extrema per 16 × 16 atlas tile first means the
// final dilation reads 9 values instead of 144. The 4 MiB intermediate buffer
// replaces a 64 MiB RG32Float image for the 16K × 8K atlas.
export const reductionSource = `
@group(0) @binding(0) var depths: texture_depth_2d;
@group(0) @binding(1) var nearestDepth: sampler;
@group(0) @binding(2) var<storage, read_write> ranges: array<vec2f>;

fn range(p: vec2u, side: u32) -> vec2f {
  let inv = 1. / vec2f(textureDimensions(depths));
  var lo = vec4f(1.);
  var hi = vec4f(0.);
  for (var y = 1u; y < side; y += 2u) {
    for (var x = 1u; x < side; x += 2u) {
      let d = textureGather(depths, nearestDepth, vec2f(p + vec2u(x, y)) * inv);
      lo = min(lo, d);
      hi = max(hi, d);
    }
  }
  let l = min(lo.xy, lo.zw);
  let h = max(hi.xy, hi.zw);
  return vec2f(min(l.x, l.y), max(h.x, h.y));
}

var<workgroup> partial: array<vec2f, 128>;
fn four(i: u32, stride: u32) -> vec2f {
  let a = partial[i];
  let b = partial[i + stride];
  let c = partial[i + stride * 2u];
  let d = partial[i + stride * 3u];
  return vec2f(min(min(a.x, b.x), min(c.x, d.x)), max(max(a.y, b.y), max(c.y, d.y)));
}

@compute @workgroup_size(16, 8)
fn reduce(@builtin(global_invocation_id) p: vec3u, @builtin(local_invocation_index) i: u32) {
  // The atlas dimensions are powers of two and divisible by 64.
  partial[i] = range(p.xy * 4u, 4u);
  workgroupBarrier();
  if (p.x % 4u == 0u) { partial[i] = four(i, 1u); }
  workgroupBarrier();
  if (p.x % 4u == 0u && p.y % 4u == 0u) {
    let cols = textureDimensions(depths).x / 16u;
    ranges[(p.y / 4u) * cols + p.x / 4u] = four(i, 16u);
  }
}

`;

export const dilationSource = `
@group(0) @binding(0) var<storage, read> ranges: array<vec2f>;
override cols: u32;
override rows: u32;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f {
  return vec4f(vec2f(f32(i & 1u), f32(i >> 1u)) * 4. - 1., 0., 1.);
}
@fragment fn fs(@builtin(position) p: vec4f) -> @location(0) vec2f {
  var lo = 1.;
  var hi = 0.;
  for (var dy = -1; dy <= 1; dy++) {
    let y = u32(clamp(i32(p.y) + dy, 0, i32(rows) - 1));
    for (var dx = -1; dx <= 1; dx++) {
      let x = u32(clamp(i32(p.x) + dx, 0, i32(cols) - 1));
      let d = ranges[y * cols + x];
      lo = min(lo, d.x);
      hi = max(hi, d.y);
    }
  }
  return vec2f(lo, hi);
}
`;

export function createShadowBounds(device, atlas, output) {
  const cols = output.width, rows = output.height;
  const buffer = device.createBuffer({ size: cols * rows * 8, usage: GPUBufferUsage.STORAGE });
  const reduce = device.createComputePipeline({
    layout: 'auto', compute: { module: device.createShaderModule({ code: reductionSource }), entryPoint: 'reduce' },
  });
  const input = device.createBindGroup({
    layout: reduce.getBindGroupLayout(0),
    entries: [
      { binding: 0, resource: atlas.createView() },
      { binding: 1, resource: device.createSampler() },
      { binding: 2, resource: { buffer } },
    ],
  });
  const module = device.createShaderModule({ code: dilationSource });
  const dilate = device.createRenderPipeline({
    layout: 'auto', vertex: { module, entryPoint: 'vs' },
    fragment: { module, entryPoint: 'fs', constants: { cols, rows }, targets: [{ format: output.format }] },
  });
  const tiles = device.createBindGroup({ layout: dilate.getBindGroupLayout(0), entries: [{ binding: 0, resource: { buffer } }] });
  const view = output.createView();
  return (begin) => {
    const c = begin({}, true);
    c.setPipeline(reduce);
    c.setBindGroup(0, input);
    c.dispatchWorkgroups(cols / 4, rows / 2);
    c.end();
    const r = begin({ colorAttachments: [{ view, loadOp: 'clear', storeOp: 'store' }] });
    r.setPipeline(dilate);
    r.setBindGroup(0, tiles);
    r.draw(3);
    r.end();
  };
}
