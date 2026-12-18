// Installed inside a single benchmark tab only. Add timestamps to existing passes,
// preserving normal attachment lifetimes, subpass ordering and inline resolves.
export function installFrameTimer() {
  const { gl } = window.__meadow;
  if (!gl.isGPU) {
    const ext = gl.getExtension('EXT_disjoint_timer_query_webgl2');
    if (!ext) return;
    const queries = [];
    window.__timings = {
      begin() {
        const q = gl.createQuery();
        gl.beginQuery(ext.TIME_ELAPSED_EXT, q);
        queries.push(q);
      },
      end() {
        gl.endQuery(ext.TIME_ELAPSED_EXT);
      },
      async read() {
        // Called after the end-of-route 1-pixel readback. Results appear on the next task.
        await new Promise((resolve) => setTimeout(resolve, 0));
        const disjoint = gl.getParameter(ext.GPU_DISJOINT_EXT);
        const gpu = queries.map((q) => {
          const ok = !disjoint && gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE);
          const ms = ok ? gl.getQueryParameter(q, gl.QUERY_RESULT) / 1e6 : null;
          gl.deleteQuery(q);
          return ms;
        });
        queries.length = 0;
        return gpu;
      },
    };
    return;
  }
  const dev = gl.dev;
  if (!dev.features.has('timestamp-query')) return;
  const queries = dev.createQuerySet({ type: 'timestamp', count: 2048 }),
    G = GPUBufferUsage;
  const resolve = dev.createBuffer({ size: queries.count * 8, usage: G.QUERY_RESOLVE | G.COPY_SRC });
  const frames = [],
    reads = [],
    pool = [];
  let first = -1,
    used = 0,
    overflow = false,
    spans = [];
  // A single pair would require predicting the last pass. Instead timestamp the
  // beginning of the first pass and the end of each subsequent pass. Read just
  // the first and last timestamps for each frame, including intervening GPU work.
  for (const key of ['beginRenderPass', 'beginComputePass']) {
    const proto = GPUCommandEncoder.prototype,
      begin = proto[key];
    proto[key] = function (d = {}) {
      if (first === -1 || d.timestampWrites) return begin.call(this, d);
      if (used + 2 > queries.count) {
        overflow = true;
        return begin.call(this, d);
      }
      const t = { querySet: queries };
      if (used === first) t.beginningOfPassWriteIndex = used++;
      t.endOfPassWriteIndex = used++;
      return begin.call(this, { ...d, timestampWrites: t });
    };
  }
  function flush() {
    if (!used) return;
    const reader = pool.pop() || dev.createBuffer({ size: queries.count * 8, usage: G.MAP_READ | G.COPY_DST });
    const enc = dev.createCommandEncoder();
    enc.resolveQuerySet(queries, 0, used, resolve, 0);
    enc.copyBufferToBuffer(resolve, 0, reader, 0, used * 8);
    dev.queue.submit([enc.finish()]);
    const batch = spans;
    reads.push(
      reader.mapAsync(GPUMapMode.READ).then(() => {
        const times = new BigUint64Array(reader.getMappedRange());
        for (const [index, a, b] of batch) {
          const dt = Number(times[b] - times[a]) / 1e6;
          if (dt > 0) frames[index] = dt;
        }
        reader.unmap();
        pool.push(reader);
      }),
    );
    used = 0;
    spans = [];
  }
  window.__timings = {
    begin() {
      first = used;
      overflow = false;
    },
    end() {
      const index = frames.push(null) - 1;
      if (!overflow && used > first) spans.push([index, first, used - 1]);
      first = -1;
      if (used > queries.count / 2) flush();
    },
    async read() {
      flush();
      await Promise.all(reads);
      reads.length = 0;
      return frames.splice(0);
    },
  };
}
