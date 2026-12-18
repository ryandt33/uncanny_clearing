// A demand map for the planar mirror. Evaluate the water's actual displacement
// in the main view. The mirror can then reject tiles outside the resulting UVs,
// even when there are several disjoint patches of brook and pond.

// Place depth-zero rectangles over unused mirror tiles. Expand by a full tile
// on each side to include bilinear and mip footprints (water reads through LOD 4).
const blockerSource = `@group(0) @binding(0) var<storage, read> tiles: array<u32>;
@group(0) @binding(1) var<uniform> size: vec4u;
@vertex fn vs(@builtin(vertex_index) i: u32, @builtin(instance_index) k: u32) -> @builtin(position) vec4f {
    let tile = vec2i(i32(k % size.z), i32(k / size.z));
    for (var y = max(0, tile.y - 1); y <= min(i32(size.w) - 1, tile.y + 1); y++) {
        for (var x = max(0, tile.x - 1); x <= min(i32(size.z) - 1, tile.x + 1); x++) {
            if (tiles[y * i32(size.z) + x] != 0u) { return vec4f(2., 2., 0., 1.); }
        }
    }
    let xy = (vec2f(tile) + vec2f(f32(i & 1u), f32(i >> 1u))) * 32. / vec2f(size.xy);
    return vec4f(xy.x * 2. - 1., 1. - xy.y * 2., 0., 1.);
}
@fragment fn fs() -> @location(0) vec4f { return vec4f(0.); }
`;

export function createReflectionDemand(dev, source) {
  const G = GPUBufferUsage;
  const maxSide = Math.ceil(dev.limits.maxTextureDimension2D / 64);
  // The first half marks 32px reflection tiles. The second marks 64px
  // tiles in the main framebuffer, where water can affect the MSAA resolve.
  const mask = dev.createBuffer({ size: Math.max(maxSide * maxSide, 1) * 8, usage: G.STORAGE | G.COPY_DST });
  const dims = dev.createBuffer({ size: 16, usage: G.UNIFORM | G.COPY_DST });
  const probe = dev.createShaderModule({ code: source, label: 'reflection demand' });
  const blocker = dev.createShaderModule({ code: blockerSource, label: 'reflection mask' });
  const layout = dev.createBindGroupLayout({
    entries: [
      { binding: 0, visibility: 2, buffer: { type: 'storage' } },
      { binding: 1, visibility: 2, texture: { sampleType: 'depth', multisampled: true } },
    ],
  });
  let output, target, tiles, pipeline, probeGroupLayout, fill, input, fillFormat;
  return {
    mask,
    write(enc, begin, reflection, water, base, bgl, globals, offset, textures, vb, depth) {
      // A new MSAA attachment means a new target set, even at the same size.
      if (target !== depth) {
        target = depth;
        output = dev.createBindGroup({ layout, entries: [
          { binding: 0, resource: { buffer: mask } }, { binding: 1, resource: depth },
        ] });
        const cols = Math.ceil(reflection.w / 32), rows = Math.ceil(reflection.h / 32);
        tiles = cols * rows;
        dev.queue.writeBuffer(dims, 0, new Uint32Array([reflection.w, reflection.h, cols, rows]));
      }
      if (probeGroupLayout !== bgl) {
        probeGroupLayout = bgl;
        pipeline = dev.createRenderPipeline({
          layout: dev.createPipelineLayout({ bindGroupLayouts: [base, bgl, layout] }),
          vertex: { module: water.vm, entryPoint: 'main', buffers: [{ arrayStride: 8,
            attributes: [{ shaderLocation: 0, format: 'float32x2', offset: 0 }] }] },
          fragment: { module: probe, entryPoint: 'main', targets: [] },
          depthStencil: { format: 'depth24plus', depthWriteEnabled: false, depthCompare: 'always' },
          primitive: { topology: 'triangle-strip', frontFace: 'cw' },
          multisample: { count: 4 },
        });
      }
      enc.clearBuffer(mask);
      const pass = begin({ colorAttachments: [], depthStencilAttachment: { view: target, depthReadOnly: true } });
      pass.setPipeline(pipeline);
      pass.setBindGroup(0, globals, [offset]);
      pass.setBindGroup(1, textures);
      pass.setBindGroup(2, output);
      pass.setVertexBuffer(0, vb);
      pass.draw(4);
      pass.end();
    },
    block(pass, color, depth) {
      if (!fill || fillFormat !== color) {
        fill = dev.createRenderPipeline({
          layout: 'auto', vertex: { module: blocker, entryPoint: 'vs' },
          fragment: { module: blocker, entryPoint: 'fs', targets: [{ format: color, writeMask: 0 }] },
          primitive: { topology: 'triangle-strip' },
          depthStencil: { format: depth, depthWriteEnabled: true, depthCompare: 'always' },
        });
        fillFormat = color;
        input = dev.createBindGroup({ layout: fill.getBindGroupLayout(0), entries: [
          { binding: 0, resource: { buffer: mask } }, { binding: 1, resource: { buffer: dims } },
        ] });
      }
      pass.setPipeline(fill);
      pass.setBindGroup(0, input);
      pass.draw(4, tiles);
    },
  };
}
