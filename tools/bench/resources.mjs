// Optional diagnostic, install before navigation via page.addInitScript(trackWebGPU).
// Record in a separate run from timings. Counts logical bytes requested by the
// application, not driver memory, physical traffic, GC, or presentation images.
export function trackWebGPU() {
  if (!globalThis.GPUDevice || globalThis.__resources) return;
  const bytes = {
    rg11b10ufloat: 4,
    r8unorm: 1,
    rg8unorm: 2,
    rgba8unorm: 4,
    bgra8unorm: 4,
    r16float: 2,
    rg16float: 4,
    rgba16float: 8,
    depth16unorm: 2,
    r32float: 4,
    rg32float: 8,
    rgba32float: 16,
    depth24plus: 4,
    depth32float: 4,
  };
  const grouped = new Map(),
    allocations = new WeakMap(),
    views = new WeakMap();
  const stock = { buffer: 0, texture: 0, peak: 0 };
  let counters = {};
  function reset() {
    counters = {
      passes: 0,
      submits: 0,
      loads: 0,
      stores: 0,
      resolves: 0,
      copies: 0,
      bindings: 0,
      writes: 0,
      writeBytes: 0,
      largestWrite: 0,
    };
  }
  reset();
  function record(resource, kind, name, size) {
    if (!grouped.has(name)) grouped.set(name, { size, count: 0 });
    const group = grouped.get(name);
    group.count++;
    stock[kind] += size;
    stock.peak = Math.max(stock.peak, stock.buffer + stock.texture);
    allocations.set(resource, { kind, group });
  }
  function release(resource) {
    const entry = allocations.get(resource);
    if (!entry) return;
    stock[entry.kind] -= entry.group.size;
    entry.group.count--;
    allocations.delete(resource);
  }
  function hook(type, method, after) {
    const orig = type.prototype[method];
    type.prototype[method] = function (...args) {
      const result = orig.apply(this, args);
      after(this, args, result);
      return result;
    };
  }
  hook(GPUDevice, 'createBuffer', (_, [d], b) => record(b, 'buffer', 'buffer ' + d.size, d.size));
  hook(GPUDevice, 'createTexture', (_, [d], t) => {
    const { width: w, height: h, depthOrArrayLayers: z, mipLevelCount: m, sampleCount: s, format: f } = t;
    if (!bytes[f]) throw Error('Unpriced texture format ' + f);
    let size = 0;
    for (let l = 0; l < m; l++) {
      const layers = t.dimension === '3d' ? Math.max(1, z >> l) : z;
      size += Math.max(1, w >> l) * Math.max(1, h >> l) * layers * s * bytes[f];
    }
    record(t, 'texture', f + ' ' + [w, h, z].join('×') + ' m' + m + ' s' + s, size);
  });
  hook(GPUBuffer, 'destroy', release);
  hook(GPUTexture, 'destroy', release);
  hook(GPUTexture, 'createView', (t, [d], v) => {
    const l = d?.baseMipLevel ?? 0;
    views.set(v, Math.max(1, t.width >> l) * Math.max(1, t.height >> l) * t.sampleCount * bytes[t.format]);
  });
  hook(GPUCommandEncoder, 'beginRenderPass', (_, [d]) => {
    counters.passes++;
    for (const a of [...d.colorAttachments, d.depthStencilAttachment]) {
      if (!a) continue;
      const n = views.get(a.view) ?? 0;
      if ((a.loadOp ?? a.depthLoadOp) === 'load') counters.loads += n;
      if ((a.storeOp ?? a.depthStoreOp) === 'store') counters.stores += n;
      if (a.resolveTarget) counters.resolves += views.get(a.resolveTarget) ?? 0;
    }
  });
  hook(GPUCommandEncoder, 'copyTextureToTexture', (_, [src, , dims]) => {
    const w = dims.width ?? dims[0],
      h = dims.height ?? dims[1];
    counters.copies += w * h * bytes[src.texture.format];
  });
  hook(GPUDevice, 'createBindGroup', () => counters.bindings++);
  hook(GPUQueue, 'submit', () => counters.submits++);
  hook(GPUQueue, 'writeBuffer', (_, [, , data, off = 0, size]) => {
    const stride = data.BYTES_PER_ELEMENT || 1;
    const n = size == null ? data.byteLength - off * stride : size * stride;
    counters.writes++;
    counters.writeBytes += n;
    counters.largestWrite = Math.max(counters.largestWrite, n);
  });
  globalThis.__resources = {
    reset,
    read() {
      const groups = [...grouped.entries()]
        .filter(([, g]) => g.count)
        .map(([name, { size, count }]) => ({ name, count, bytes: count * size }))
        .sort((a, b) => b.bytes - a.bytes);
      return { ...stock, ...counters, groups };
    },
  };
}
