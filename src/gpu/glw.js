// WebGPU back end with the WebGL2 calls the renderer uses. Every pass writes the same bytes WebGL would: shaders come
// from tools/wgsl.mjs with a y flip and depth remap, so viewports, scissors, gl_FragCoord and uv match as written.
// Render passes open lazily on the first draw into a framebuffer and close when anything else needs the encoder.
// Uniforms live per program on the CPU and are copied to an arena per draw (dynamic offsets); texture bind groups
// and pipelines are cached by what they hold.
import { UN } from '../gl/programList';

const G = GPUBufferUsage,
  TU = GPUTextureUsage;

export async function createGLW(cv) {
  if (!navigator.gpu) return null;
  const ad = await navigator.gpu.requestAdapter({ powerPreference: 'high-performance' });
  if (!ad) return null;
  const want = ['float32-filterable', 'float32-blendable', 'timestamp-query'],
    feats = want.filter((f) => ad.features.has(f));
  const L = ad.limits,
    lim = {};
  for (const k of [
    'maxTextureDimension2D',
    'maxTextureDimension3D',
    'maxTextureArrayLayers',
    'maxVertexBuffers',
    'maxVertexAttributes',
    'maxBufferSize',
    'maxSampledTexturesPerShaderStage',
    'maxSamplersPerShaderStage',
    'maxBindingsPerBindGroup',
    'maxColorAttachmentBytesPerSample',
    'maxInterStageShaderVariables',
    'maxStorageBufferBindingSize',
    'maxUniformBufferBindingSize',
  ])
    if (L[k]) lim[k] = L[k];
  const dev = await ad.requestDevice({ requiredFeatures: feats, requiredLimits: lim });
  const F32F = feats.includes('float32-filterable'),
    F32B = feats.includes('float32-blendable');
  const ctx = cv.getContext('webgpu'),
    CF = navigator.gpu.getPreferredCanvasFormat();
  ctx.configure({ device: dev, format: CF, alphaMode: 'opaque', usage: TU.RENDER_ATTACHMENT | TU.COPY_SRC });
  const errs = [];
  dev.addEventListener('uncapturederror', (e) => {
    if (errs.length < 20) {
      errs.push(e.error.message);
      console.error('WebGPU:', e.error.message);
    }
  });
  let lost = null;
  dev.lost.then((i) => (lost = i));

  const gl = { isGPU: true, dev, errs, canvas: cv };
  for (const k of Object.getOwnPropertyNames(WebGL2RenderingContext))
    if (/^[A-Z0-9_]+$/.test(k)) gl[k] = WebGL2RenderingContext[k];
  const K = gl;
  let nid = 1;

  // ----- formats
  const FMT = {
    [K.RGBA8]: ['rgba8unorm', 4],
    [K.RGBA]: ['rgba8unorm', 4],
    [K.RGBA16F]: ['rgba16float', 8],
    [K.RG16F]: ['rg16float', 4],
    [K.R16F]: ['r16float', 2],
    [K.RG8]: ['rg8unorm', 2],
    [K.R8]: ['r8unorm', 1],
    [K.R32F]: ['r32float', 4],
    [K.RG32F]: ['rg32float', 8],
    [K.RGBA32F]: ['rgba32float', 16],
    [K.DEPTH_COMPONENT24]: ['depth24plus', 0],
  };
  const isDepth = (f) => f.startsWith('depth');
  const f2h = (() => {
    const fb = new Float32Array(1),
      ib = new Uint32Array(fb.buffer);
    return (v) => {
      fb[0] = v;
      const x = ib[0],
        s = (x >>> 16) & 0x8000,
        e = ((x >>> 23) & 0xff) - 112,
        m = x & 0x7fffff;
      if (e <= 0) return s | ((e > -10 ? (m | 0x800000) >> (1 - e) : 0) + 0x1000) >> 13;
      if (e >= 31) return s | 0x7c00 | (((x >>> 23) & 0xff) === 255 && m ? 0x200 : 0);
      return s | (((e << 23) | m) + 0x1000) >> 13;
    };
  })();

  // ----- deferred destruction (resources may still be referenced by the encoder being built)
  let grave = [];
  const bury = (o) => o && grave.push(o);

  // ----- encoder, passes, uniform arena
  let enc = null,
    pass = null,
    passFb = null,
    serial = 1;
  const ARENA = 32 << 20;
  const arena = dev.createBuffer({ size: ARENA, usage: G.UNIFORM | G.COPY_DST }),
    stage = new Uint8Array(ARENA);
  let used = 0,
    UMAX = 256;
  const E = () => enc || (enc = dev.createCommandEncoder());
  // GPU profiling (window.__gpuprof): each render pass is timed and charged to the section named by the last _mark()
  const TS = feats.includes('timestamp-query'),
    QN = 4096;
  let qs = null,
    qi = 0,
    qLab = [];

  const qBufs = [];
  gl.gpuT = {};
  const rpass = (d) => {
    if (TS && window.__gpuprof && qi + 2 <= QN) {
      if (!qs) qs = dev.createQuerySet({ type: 'timestamp', count: QN });
      d.timestampWrites = { querySet: qs, beginningOfPassWriteIndex: qi, endOfPassWriteIndex: qi + 1 };
      qLab.push(null);
      qi += 2;
    }
    return E().beginRenderPass(d);
  };
  // like the WebGL timer queries, a mark names the work since the previous mark
  gl._mark = (n) => {
    endPass();
    for (let i = 0; i < qLab.length; i++) if (qLab[i] === null) qLab[i] = n;
  };
  function resolveTimes() {
    if (!qi) return;
    const n = qi,
      lab = qLab;
    const rb = qBufs.pop() || dev.createBuffer({ size: QN * 8, usage: G.QUERY_RESOLVE | G.COPY_SRC }),
      mb = dev.createBuffer({ size: n * 8, usage: G.COPY_DST | G.MAP_READ });
    enc.resolveQuerySet(qs, 0, n, rb, 0);
    enc.copyBufferToBuffer(rb, 0, mb, 0, n * 8);
    qi = 0;
    qLab = [];
    const done = () =>
      mb.mapAsync(GPUMapMode.READ).then(() => {
        const t = new BigUint64Array(mb.getMappedRange()),
          acc = {};
        for (let i = 0; i < lab.length; i++) acc[lab[i] || 'other'] = (acc[lab[i] || 'other'] || 0) + Number(t[2 * i + 1] - t[2 * i]) / 1e6;
        mb.destroy();
        qBufs.push(rb);
        for (const k in acc) gl.gpuT[k] = gl.gpuT[k] == null ? acc[k] : gl.gpuT[k] * 0.8 + acc[k] * 0.2;
      });
    return done;
  }
  function endPass() {
    if (pass) {
      pass.end();
      pass = null;
      passFb = null;
    }
  }
  function flush() {
    endPass();
    if (!enc) return;
    if (used) dev.queue.writeBuffer(arena, 0, stage, 0, Math.ceil(used / 4) * 4);
    const rt = resolveTimes();
    dev.queue.submit([enc.finish()]);
    if (rt) rt();
    enc = null;
    used = 0;
    serial++;
    for (const o of grave) o.destroy();
    grave = [];
  }
  const touch = (r) => (r.ser = serial);
  const beforeWrite = (r) => {
    if (r.ser === serial && enc) flush();
  };

  // ----- buffers
  const bufTarget = {},
    newBuf = () => ({ id: nid++, g: null, size: 0 });
  gl.createBuffer = newBuf;
  gl.bindBuffer = (t, b) => {
    if (t === K.ELEMENT_ARRAY_BUFFER) vao.el = b;
    else bufTarget[t] = b;
  };
  const curBuf = (t) => (t === K.ELEMENT_ARRAY_BUFFER ? vao.el : bufTarget[t]);
  gl.bufferData = (t, d, usage) => {
    const b = curBuf(t);
    if (!b) return;
    const n = typeof d === 'number' ? d : d.byteLength;
    if (b.g) bury(b.g);
    b.size = Math.max(4, Math.ceil(n / 4) * 4);
    b.g = dev.createBuffer({ size: b.size, usage: G.VERTEX | G.INDEX | G.COPY_DST | G.COPY_SRC });
    b.ser = 0;
    if (typeof d !== 'number') write(b, 0, d instanceof ArrayBuffer ? new Uint8Array(d) : new Uint8Array(d.buffer, d.byteOffset, d.byteLength));
  };
  function write(b, off, u8) {
    beforeWrite(b);
    if (u8.byteLength % 4) {
      const p = new Uint8Array(Math.ceil(u8.byteLength / 4) * 4);
      p.set(u8);
      u8 = p;
    }
    dev.queue.writeBuffer(b.g, off, u8.buffer, u8.byteOffset, u8.byteLength);
  }
  gl.bufferSubData = (t, off, src, so = 0, len) => {
    const b = curBuf(t),
      e = src.BYTES_PER_ELEMENT || 1;
    len = len ?? src.length - so;
    write(b, off, new Uint8Array(src.buffer, src.byteOffset + so * e, len * e));
  };
  gl.deleteBuffer = (b) => b && bury(b.g);

  // ----- vertex arrays
  const mkVao = () => ({ id: nid++, at: [], el: null });
  const VA_DEF = mkVao();
  let vao = VA_DEF;
  gl.createVertexArray = mkVao;
  gl.bindVertexArray = (v) => (vao = v || VA_DEF);
  const att = (l) => vao.at[l] || (vao.at[l] = { en: false, b: null, n: 4, t: K.FLOAT, nm: false, st: 0, of: 0, dv: 0 });
  gl.enableVertexAttribArray = (l) => (att(l).en = true);
  gl.disableVertexAttribArray = (l) => (att(l).en = false);
  gl.vertexAttribPointer = (l, n, t, nm, st, of) => Object.assign(att(l), { b: bufTarget[K.ARRAY_BUFFER], n, t, nm, st, of });
  gl.vertexAttribDivisor = (l, d) => (att(l).dv = d);
  const VF = (a) => {
    if (a.t === K.FLOAT) return [a.n === 1 ? 'float32' : 'float32x' + a.n, 4 * a.n];
    if (a.t === K.BYTE) return [(a.nm ? 'snorm8x' : 'sint8x') + a.n, a.n];
    if (a.t === K.UNSIGNED_BYTE) return [(a.nm ? 'unorm8x' : 'uint8x') + a.n, a.n];
    if (a.t === K.SHORT) return [(a.nm ? 'snorm16x' : 'sint16x') + a.n, 2 * a.n];
    throw Error('vertex type ' + a.t);
  };
  const ZB = dev.createBuffer({ size: 64, usage: G.VERTEX });

  // ----- textures and samplers
  const units = [];
  let unit = 0;
  const T2 = K.TEXTURE_2D,
    TA = K.TEXTURE_2D_ARRAY,
    T3 = K.TEXTURE_3D;
  const kindOf = { [T2]: '2d', [TA]: '2d-array', [T3]: '3d' };
  const P0 = () => ({
    [K.TEXTURE_MIN_FILTER]: K.NEAREST_MIPMAP_LINEAR,
    [K.TEXTURE_MAG_FILTER]: K.LINEAR,
    [K.TEXTURE_WRAP_S]: K.REPEAT,
    [K.TEXTURE_WRAP_T]: K.REPEAT,
    [K.TEXTURE_WRAP_R]: K.REPEAT,
    [K.TEXTURE_COMPARE_MODE]: K.NONE,
    [K.TEXTURE_COMPARE_FUNC]: K.LEQUAL,
    [K.TEXTURE_BASE_LEVEL]: 0,
    [K.TEXTURE_MAX_LEVEL]: 1000,
    aniso: 1,
  });
  gl.createTexture = () => ({ id: nid++, g: null, p: P0(), views: new Map(), smp: null });
  gl.activeTexture = (u) => (unit = u - K.TEXTURE0);
  gl.bindTexture = (t, x) => {
    (units[unit] || (units[unit] = {}))[t] = x;
    if (x && !x.kind) x.kind = kindOf[t];
  };
  const curTex = (t) => units[unit] && units[unit][t];
  function alloc(x, t, levels, ifm, w, h, d, samples = 1) {
    const [f, bpp] = FMT[ifm];
    if (x.g) bury(x.g);
    x.kind = kindOf[t] || '2d';
    Object.assign(x, { f, bpp, w, h, d, levels, samples });
    x.g = dev.createTexture({
      size: [w, h, d],
      format: f,
      mipLevelCount: levels,
      sampleCount: samples,
      dimension: x.kind === '3d' ? '3d' : '2d',
      usage:
        TU.TEXTURE_BINDING | TU.RENDER_ATTACHMENT | (isDepth(f) || samples > 1 ? 0 : TU.COPY_SRC | TU.COPY_DST),
    });
    x.views.clear();
    x.ser = 0;
  }
  gl.texStorage2D = (t, l, ifm, w, h) => alloc(curTex(t), t, l, ifm, w, h, 1);
  gl.texStorage3D = (t, l, ifm, w, h, d) => alloc(curTex(t), t, l, ifm, w, h, d);
  function upload(x, lv, ox, oy, w, h, ty, data) {
    if (!data) return;
    beforeWrite(x);
    let src = data;
    if (x.f.includes('16float') && ty === K.FLOAT) {
      src = new Uint16Array(data.length);
      for (let i = 0; i < data.length; i++) src[i] = f2h(data[i]);
    }
    const u8 = new Uint8Array(src.buffer, src.byteOffset, w * h * x.bpp);
    dev.queue.writeTexture({ texture: x.g, mipLevel: lv, origin: [ox, oy, 0] }, u8, { bytesPerRow: w * x.bpp, rowsPerImage: h }, [w, h, 1]);
  }
  gl.texImage2D = (t, lv, ifm, w, h, b, f, ty, data) => {
    const x = curTex(t);
    alloc(x, t, 1, ifm, w, h, 1);
    upload(x, lv, 0, 0, w, h, ty, data);
  };
  gl.texSubImage2D = (t, lv, ox, oy, w, h, f, ty, data) => upload(curTex(t), lv, ox, oy, w, h, ty, data);
  gl.texParameteri = gl.texParameterf = (t, k, v) => {
    const x = curTex(t);
    if (k === 0x84fe) x.p.aniso = v;
    else x.p[k] = v;
    x.smp = null;
  };
  // as in WebGL, a deleted texture is unbound from every unit (sampling it then reads as empty)
  gl.deleteTexture = (x) => {
    if (!x) return;
    bury(x.g);
    x.g = null;
    for (const u of units) if (u) for (const t in u) if (u[t] === x) u[t] = null;
  };
  gl.pixelStorei = () => {};
  gl.getExtension = (n) =>
    n === 'EXT_texture_filter_anisotropic'
      ? { TEXTURE_MAX_ANISOTROPY_EXT: 0x84fe }
      : n === 'EXT_color_buffer_float'
        ? {}
        : null;
  gl.getParameter = (p) => (p === K.MAX_TEXTURE_SIZE ? dev.limits.maxTextureDimension2D : null);
  gl.getInternalformatParameter = () => new Int32Array([4]);
  gl.getError = () => 0;

  const flt = (f) => (f === K.NEAREST || f === K.NEAREST_MIPMAP_NEAREST || f === K.NEAREST_MIPMAP_LINEAR ? 'nearest' : 'linear');
  const ADDR = { [K.REPEAT]: 'repeat', [K.CLAMP_TO_EDGE]: 'clamp-to-edge', [K.MIRRORED_REPEAT]: 'mirror-repeat' };
  const smpCache = new Map();
  function sampler(x, nf) {
    const p = x.p,
      mn = p[K.TEXTURE_MIN_FILTER],
      mip = mn === K.LINEAR_MIPMAP_LINEAR || mn === K.NEAREST_MIPMAP_LINEAR ? 'linear' : 'nearest',
      hasMip = mn !== K.LINEAR && mn !== K.NEAREST,
      d = {
        addressModeU: ADDR[p[K.TEXTURE_WRAP_S]],
        addressModeV: ADDR[p[K.TEXTURE_WRAP_T]],
        addressModeW: ADDR[p[K.TEXTURE_WRAP_R]],
        magFilter: nf ? 'nearest' : flt(p[K.TEXTURE_MAG_FILTER]),
        minFilter: nf ? 'nearest' : flt(mn),
        mipmapFilter: nf ? 'nearest' : mip,
        lodMaxClamp: hasMip ? 32 : 0,
      };
    if (p[K.TEXTURE_COMPARE_MODE] === K.COMPARE_REF_TO_TEXTURE) d.compare = 'less-equal';
    if (p.aniso > 1 && d.magFilter === 'linear' && d.minFilter === 'linear' && d.mipmapFilter === 'linear')
      d.maxAnisotropy = Math.min(16, Math.round(p.aniso));
    const k = JSON.stringify(d);
    let s = smpCache.get(k);
    if (!s) smpCache.set(k, (s = { id: nid++, g: dev.createSampler(d) }));
    return s;
  }
  function view(x, dim, base, count, layer = 0, layers) {
    const k = dim + base + ',' + count + ',' + layer + ',' + layers;
    let v = x.views.get(k);
    if (!v) {
      const d = { dimension: dim, baseMipLevel: base, mipLevelCount: count };
      if (dim !== '3d') Object.assign(d, { baseArrayLayer: layer, arrayLayerCount: layers ?? (dim === '2d-array' ? x.d - layer : 1) });
      x.views.set(k, (v = { id: nid++, g: x.g.createView(d) }));
    }
    return v;
  }
  const bindView = (x) => {
    const b = Math.min(x.p[K.TEXTURE_BASE_LEVEL], x.levels - 1),
      m = Math.min(x.p[K.TEXTURE_MAX_LEVEL], x.levels - 1);
    return view(x, x.kind, b, Math.max(1, m - b + 1));
  };
  // stand-ins for units with nothing bound (WebGL samples those as black)
  const dummy = {};
  const dummyOf = (k) => {
    if (dummy[k]) return dummy[k];
    const x = gl.createTexture(),
      t = k === '3d' ? T3 : k === '2d-array' ? TA : T2;
    x.kind = kindOf[t];
    alloc(x, t, 1, k === 'shadow' || k === 'depth' ? K.DEPTH_COMPONENT24 : K.RGBA8, 1, 1, 1);
    if (k === 'shadow') x.p[K.TEXTURE_COMPARE_MODE] = K.COMPARE_REF_TO_TEXTURE;
    return (dummy[k] = x);
  };

  // ----- mipmaps: each level a linear 2x2 average of the one above, per layer
  const mipMod = dev.createShaderModule({
    code: `@group(0) @binding(0) var t: texture_2d<f32>; @group(0) @binding(1) var s: sampler;
struct O { @builtin(position) p: vec4f, @location(0) u: vec2f };
@vertex fn vs(@builtin(vertex_index) i: u32) -> O { let q = vec2f(f32(i & 1u), f32(i >> 1u)) * 4. - 1.; return O(vec4f(q, 0., 1.), vec2f(q.x * .5 + .5, .5 - q.y * .5)); }
@fragment fn fs(o: O) -> @location(0) vec4f { return textureSampleLevel(t, s, o.u, 0.); }`,
  });
  const mipPipe = {},
    linS = dev.createSampler({ minFilter: 'linear', magFilter: 'linear' });
  gl.generateMipmap = (t) => {
    const x = curTex(t);
    endPass();
    const p =
      mipPipe[x.f] ||
      (mipPipe[x.f] = dev.createRenderPipeline({
        layout: 'auto',
        vertex: { module: mipMod, entryPoint: 'vs' },
        fragment: { module: mipMod, entryPoint: 'fs', targets: [{ format: x.f }] },
        primitive: { topology: 'triangle-list' },
      }));
    const n = x.kind === '2d-array' ? x.d : 1;
    for (let l = 1; l < x.levels; l++)
      for (let a = 0; a < n; a++) {
        const ps = rpass({
          colorAttachments: [{ view: view(x, '2d', l, 1, a, 1).g, loadOp: 'clear', storeOp: 'store' }],
        });
        ps.setPipeline(p);
        ps.setBindGroup(
          0,
          dev.createBindGroup({
            layout: p.getBindGroupLayout(0),
            entries: [
              { binding: 0, resource: view(x, '2d', l - 1, 1, a, 1).g },
              { binding: 1, resource: linS },
            ],
          }),
        );
        ps.draw(3);
        ps.end();
      }
    touch(x);
  };

  // ----- framebuffers and renderbuffers
  const mkFb = () => ({ id: nid++, col: [], dep: null, db: [K.COLOR_ATTACHMENT0], ver: 0 });
  const FB_DEF = { id: 0, canvas: true, col: [], dep: null, db: [K.BACK], ver: 0 };
  let drawFb = FB_DEF,
    readFb = FB_DEF,
    rbCur = null;
  gl.createFramebuffer = mkFb;
  gl.bindFramebuffer = (t, f) => {
    f = f || FB_DEF;
    if (t === K.FRAMEBUFFER || t === K.DRAW_FRAMEBUFFER) drawFb = f;
    if (t === K.FRAMEBUFFER || t === K.READ_FRAMEBUFFER) readFb = f;
  };
  const setAtt = (a, o) => {
    const f = drawFb;
    if (a === K.DEPTH_ATTACHMENT) f.dep = o;
    else f.col[a - K.COLOR_ATTACHMENT0] = o;
    f.ver++;
  };
  gl.framebufferTexture2D = (t, a, tt, x, l) => setAtt(a, x && { x, l, layer: 0 });
  gl.framebufferTextureLayer = (t, a, x, l, layer) => setAtt(a, x && { x, l, layer });
  gl.createRenderbuffer = () => ({ id: nid++, g: null, p: P0(), views: new Map(), kind: '2d' });
  gl.bindRenderbuffer = (t, r) => (rbCur = r);
  gl.renderbufferStorage = (t, ifm, w, h) => alloc(rbCur, T2, 1, ifm, w, h, 1);
  gl.renderbufferStorageMultisample = (t, n, ifm, w, h) => alloc(rbCur, T2, 1, ifm, w, h, 1, Math.max(1, n));
  gl.framebufferRenderbuffer = (t, a, rt, r) => setAtt(a, r && { x: r, l: 0, layer: 0 });
  gl.drawBuffers = (b) => {
    drawFb.db = b.slice();
    drawFb.ver++;
  };
  gl.readBuffer = () => {};
  gl.deleteFramebuffer = () => {};
  gl.deleteRenderbuffer = (r) => r && bury(r.g);
  let canvasTex = null;
  const cvAtt = () => {
    if (!canvasTex) {
      const g = ctx.getCurrentTexture();
      canvasTex = { id: nid++, g, f: CF, w: g.width, h: g.height, d: 1, levels: 1, samples: 1, kind: '2d', views: new Map() };
      queueMicrotask(() => (canvasTex = null));
    }
    return { x: canvasTex, l: 0, layer: 0 };
  };
  // the attachments a draw into framebuffer f writes, in fragment output order
  function targetsOf(f) {
    const cols = f.canvas ? [cvAtt()] : f.db.map((b) => (b === K.NONE ? null : f.col[b - K.COLOR_ATTACHMENT0] || null));
    return { cols, dep: f.canvas ? null : f.dep };
  }
  const attView = (a) =>
    a.x.kind === '3d' ? view(a.x, '3d', a.l, 1) : view(a.x, '2d', a.l, 1, a.layer, 1);

  // ----- fixed-function state
  const cap = {};
  gl.enable = (c) => (cap[c] = true);
  gl.disable = (c) => (cap[c] = false);
  let depthMask = true,
    depthFunc = K.LESS,
    cmask = [true, true, true, true],
    bf = [K.ONE, K.ZERO, K.ONE, K.ZERO],
    poff = [0, 0],
    cc = [0, 0, 0, 0];
  const vp = [0, 0, cv.width, cv.height],
    sc = [0, 0, cv.width, cv.height];
  gl.depthMask = (m) => (depthMask = m);
  gl.depthFunc = (f) => (depthFunc = f);
  gl.colorMask = (r, g, b, a) => (cmask = [r, g, b, a]);
  gl.blendFuncSeparate = (a, b, c, d) => (bf = [a, b, c, d]);
  gl.blendFunc = (a, b) => (bf = [a, b, a, b]);
  gl.polygonOffset = (f, u) => (poff = [f, u]);
  gl.clearColor = (r, g, b, a) => (cc = [r, g, b, a]);
  gl.viewport = (x, y, w, h) => {
    vp[0] = x;
    vp[1] = y;
    vp[2] = w;
    vp[3] = h;
    vpDirty = true;
  };
  gl.scissor = (x, y, w, h) => {
    sc[0] = x;
    sc[1] = y;
    sc[2] = w;
    sc[3] = h;
  };
  let vpDirty = true,
    scKey = '';
  const CMP = {
    [K.NEVER]: 'never',
    [K.LESS]: 'less',
    [K.EQUAL]: 'equal',
    [K.LEQUAL]: 'less-equal',
    [K.GREATER]: 'greater',
    [K.NOTEQUAL]: 'not-equal',
    [K.GEQUAL]: 'greater-equal',
    [K.ALWAYS]: 'always',
  };
  const BF = {
    [K.ZERO]: 'zero',
    [K.ONE]: 'one',
    [K.SRC_ALPHA]: 'src-alpha',
    [K.ONE_MINUS_SRC_ALPHA]: 'one-minus-src-alpha',
    [K.DST_ALPHA]: 'dst-alpha',
    [K.ONE_MINUS_DST_ALPHA]: 'one-minus-dst-alpha',
    [K.SRC_COLOR]: 'src',
    [K.ONE_MINUS_SRC_COLOR]: 'one-minus-src',
    [K.DST_COLOR]: 'dst',
    [K.ONE_MINUS_DST_COLOR]: 'one-minus-dst',
  };

  // ----- programs
  const BGL0 = dev.createBindGroupLayout({
    entries: [{ binding: 0, visibility: 3, buffer: { type: 'uniform', hasDynamicOffset: true } }],
  });
  let BG0 = null;
  const progs = [];
  gl._program = (id, s) => {
    const p = {
      id,
      vm: dev.createShaderModule({ code: s.vs, label: id + '.vs' }),
      fm: dev.createShaderModule({ code: s.fs, label: id + '.fs' }),
      U: s.U,
      size: s.size,
      tex: s.tex.map((t) => ({ ...t, u: UN[t.n], tt: t.k === '3d' ? T3 : t.k === '2d-array' ? TA : T2 })),
      attrs: s.attrs,
      outs: s.outs,
      ub: new ArrayBuffer(s.size),
      locs: {},
    };
    p.f32 = new Float32Array(p.ub);
    p.i32 = new Int32Array(p.ub);
    p.u8 = new Uint8Array(p.ub);
    p.loc = (n) => {
      if (n in p.locs) return p.locs[n];
      const u = p.U[n];
      return (p.locs[n] = u ? { p, o: u[0] >> 2, ty: u[1], len: u[2], st: u[3] >> 2, int: /^i/.test(u[1]) } : null);
    };
    UMAX = Math.max(UMAX, Math.ceil(s.size / 256) * 256);
    BG0 = null;
    progs.push(p);
    return p;
  };
  gl._check = async () => {
    const bad = [];
    for (const p of progs)
      for (const m of [p.vm, p.fm]) {
        const i = await m.getCompilationInfo();
        for (const e of i.messages) if (e.type === 'error') bad.push(m.label + ':' + e.lineNum + ' ' + e.message);
      }
    if (bad.length) throw Error(bad.slice(0, 4).join('\n'));
  };
  let prog = null;
  gl.useProgram = (p) => (prog = p);
  const sv = (l, ...v) => {
    if (!l) return;
    const a = l.int ? l.p.i32 : l.p.f32;
    for (let i = 0; i < v.length; i++) a[l.o + i] = v[i];
  };
  gl.uniform1f = gl.uniform1i = (l, x) => sv(l, x);
  gl.uniform2f = gl.uniform2i = (l, x, y) => sv(l, x, y);
  gl.uniform3f = (l, x, y, z) => sv(l, x, y, z);
  gl.uniform4f = (l, x, y, z, w) => sv(l, x, y, z, w);
  const svv = (n) => (l, v) => {
    if (!l || !v) return;
    const a = l.int ? l.p.i32 : l.p.f32;
    if (!l.len) {
      for (let i = 0; i < n; i++) a[l.o + i] = v[i];
      return;
    }
    const c = Math.min(l.len, Math.floor(v.length / n));
    for (let e = 0; e < c; e++) for (let i = 0; i < n; i++) a[l.o + e * l.st + i] = v[e * n + i];
  };
  gl.uniform1fv = svv(1);
  gl.uniform2fv = svv(2);
  gl.uniform3fv = svv(3);
  gl.uniform4fv = svv(4);
  gl.uniformMatrix4fv = (l, t, m) => {
    if (l && m) l.p.f32.set(m.length === 16 ? m : m.subarray(0, 16), l.o);
  };
  gl.getUniformLocation = (p, n) => p.loc(n);

  // ----- passes
  function beginPass(f, clr) {
    endPass();
    const { cols, dep } = targetsOf(f);
    const ca = cols.map((a, i) => {
      if (!a) return null;
      touch(a.x);
      const c = clr && clr.c ? clr.c : null;
      const o = { view: attView(a).g, loadOp: c ? 'clear' : 'load', storeOp: 'store' };
      if (c) o.clearValue = c;

      if (a.x.kind === '3d') o.depthSlice = a.layer;
      return o;
    });
    const d = {
      colorAttachments: ca,
    };
    if (dep) {
      touch(dep.x);
      d.depthStencilAttachment = {
        view: attView(dep).g,
        depthLoadOp: clr && clr.d ? 'clear' : 'load',
        depthClearValue: 1,
        depthStoreOp: 'store',
      };
    }
    pass = rpass(d);
    passFb = f;
    passVer = f.ver;
    const a0 = cols.find(Boolean) || dep;
    passW = a0.x.w >> a0.l || 1;
    passH = a0.x.h >> a0.l || 1;
    passFmt =
      cols.map((a) => (a ? a.x.f : '-')).join(',') + '|' + (dep ? dep.x.f : '-') + '|' + a0.x.samples;
    passCols = cols;
    passDep = dep;
    passSamples = a0.x.samples;
    vpDirty = true;
    scKey = '';
    curPipe = null;
  }
  let passVer = 0,
    passW = 0,
    passH = 0,
    passFmt = '',
    passCols = [],
    passDep = null,
    passSamples = 1,
    curPipe = null;
  const ensurePass = () => {
    if (!pass || passFb !== drawFb || passVer !== drawFb.ver || (drawFb.canvas && !canvasTex)) beginPass(drawFb);
  };
  function applyVS() {
    if (vpDirty) {
      pass.setViewport(vp[0], vp[1], vp[2], vp[3], 0, 1);
      vpDirty = false;
    }
    let x = 0,
      y = 0,
      w = passW,
      h = passH;
    if (cap[K.RASTERIZER_DISCARD]) {
      // measurement only: vertex work runs, one pixel at most is rasterised
      w = h = 1;
    } else if (cap[K.SCISSOR_TEST]) {
      x = Math.max(0, sc[0]);
      y = Math.max(0, sc[1]);
      w = Math.max(0, Math.min(passW, sc[0] + sc[2]) - x);
      h = Math.max(0, Math.min(passH, sc[1] + sc[3]) - y);
    }
    const k = x + ',' + y + ',' + w + ',' + h;
    if (k !== scKey) {
      pass.setScissorRect(x, y, w, h);
      scKey = k;
    }
    return w > 0 && h > 0;
  }

  // depth-only clear of a scissored region: a full-screen triangle at depth 1 with the test off
  const clrMod = dev.createShaderModule({
    code: `@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { let q = vec2f(f32(i & 1u), f32(i >> 1u)) * 4. - 1.; return vec4f(q, 1., 1.); }`,
  });
  const clrPipe = {};
  gl.clear = (bits) => {
    const f = drawFb,
      cb = !!(bits & K.COLOR_BUFFER_BIT),
      db = !!(bits & K.DEPTH_BUFFER_BIT);
    const { cols, dep } = targetsOf(f),
      a0 = cols.find(Boolean) || dep,
      W = a0.x.w >> a0.l,
      H = a0.x.h >> a0.l;
    const full = !cap[K.SCISSOR_TEST] || (sc[0] <= 0 && sc[1] <= 0 && sc[0] + sc[2] >= W && sc[1] + sc[3] >= H);
    if (full && (!cb || cmask.every(Boolean))) {
      beginPass(f, { c: cb ? cc : null, d: db && !!dep && depthMask });
      return;
    }
    if (cb) throw Error('glw: partial colour clear not supported');
    if (!db || !dep || !depthMask) return;
    ensurePass();
    const key = passFmt;
    const p =
      clrPipe[key] ||
      (clrPipe[key] = dev.createRenderPipeline({
        layout: 'auto',
        vertex: { module: clrMod, entryPoint: 'vs' },
        primitive: { topology: 'triangle-list' },
        depthStencil: { format: dep.x.f, depthWriteEnabled: true, depthCompare: 'always' },
        multisample: { count: passSamples },
        fragment: undefined,
      }));
    if (passCols.some(Boolean)) throw Error('glw: depth clear quad with colour targets');
    if (!applyVS()) return;
    pass.setPipeline(p);
    curPipe = null;
    pass.draw(3);
  };

  // ----- draws
  const pipeCache = new Map(),
    bglCache = new Map(),
    bgCache = new Map();
  let nDraw = 0;
  function texBinding(p, nf) {
    let sig = '';
    const ent = [];
    for (const t of p.tex) {
      let x = units[t.u] && units[t.u][t.tt];
      if (!x || !x.g) x = dummyOf(t.k);
      touch(x);
      const dep = isDepth(x.f),
        st = t.k === 'shadow' ? 'depth' : dep || (x.f.endsWith('32float') && !F32F) ? 'unfilterable-float' : 'float';
      sig += st[0];
      ent.push([t, x, st]);
    }
    let bgl = bglCache.get(p.id + sig);
    if (!bgl) {
      const e = [];
      for (const [t, , st] of ent) {
        const vd = t.k === '2d-array' ? '2d-array' : t.k === '3d' ? '3d' : '2d';
        e.push({ binding: t.b, visibility: 3, texture: { sampleType: st, viewDimension: vd } });
        e.push({
          binding: t.b + 1,
          visibility: 3,
          sampler: { type: st === 'depth' ? 'comparison' : st === 'unfilterable-float' ? 'non-filtering' : 'filtering' },
        });
      }
      bgl = dev.createBindGroupLayout({ entries: e });
      bgl.pl = dev.createPipelineLayout({ bindGroupLayouts: [BGL0, bgl] });
      bglCache.set(p.id + sig, bgl);
    }
    let key = p.id + sig;
    const res = [];
    for (const [t, x, st] of ent) {
      const v = bindView(x),
        s = x.smp && x.smpNf === (st === 'unfilterable-float') ? x.smp : ((x.smpNf = st === 'unfilterable-float'), (x.smp = sampler(x, x.smpNf)));
      key += ':' + v.id + '.' + s.id;
      res.push({ binding: t.b, resource: v.g }, { binding: t.b + 1, resource: s.g });
    }
    let bg = bgCache.get(key);
    if (!bg) {
      if (bgCache.size > 4096) bgCache.clear();
      bgCache.set(key, (bg = dev.createBindGroup({ layout: bgl, entries: res })));
    }
    return [bgl, bg, sig];
  }
  function vertexLayout(p) {
    const slots = [],
      bufs = [];
    let key = '';
    for (const [loc] of p.attrs) {
      const a = vao.at[loc];
      if (!a || !a.en || !a.b) {
        key += 'z' + loc + ';';
        slots.push({ arrayStride: 0, stepMode: 'instance', attributes: [{ shaderLocation: loc, format: 'float32x4', offset: 0 }] });
        bufs.push([ZB, 0]);
        continue;
      }
      const [fmt, sz] = VF(a),
        st = a.st || sz,
        step = a.dv ? 'instance' : 'vertex';
      let s = null;
      for (let i = 0; i < slots.length; i++) {
        const q = slots[i];
        if (q.b === a.b && q.arrayStride === st && q.stepMode === step && a.of >= q.base && a.of - q.base + sz <= st) {
          s = q;
          break;
        }
      }
      if (!s) {
        s = { b: a.b, base: a.of, arrayStride: st, stepMode: step, attributes: [] };
        slots.push(s);
        bufs.push([a.b, a.of]);
      }
      s.attributes.push({ shaderLocation: loc, format: fmt, offset: a.of - s.base });
    }
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      if (s.b) {
        touch(s.b);
        bufs[i][0] = s.b.g;
        key += s.arrayStride + s.stepMode[0] + s.attributes.map((t) => t.shaderLocation + t.format + '@' + t.offset).join(',') + ';';
      }
    }
    return [slots, bufs, key];
  }
  function draw(mode, count, inst, idx, first) {
    if (count <= 0 || inst <= 0) return;
    if (!prog) return;
    ensurePass();
    const P = drawFb.canvas && prog.cv ? prog.cv : prog;
    // measurement: __dbg.triv = ['leaf', ...] shades those programs with a constant colour
    const TV = window.__dbg && window.__dbg.triv && window.__dbg.triv.includes(P.id);
    if (!applyVS()) return;
    const nf = 0;
    const [bgl, bg, sig] = texBinding(P, nf);
    const [slots, bufs, vkey] = vertexLayout(P);
    const dt = cap[K.DEPTH_TEST] && !!passDep,
      bl = !!cap[K.BLEND],
      a2c = !!cap[K.SAMPLE_ALPHA_TO_COVERAGE] && passSamples > 1,
      po = !!cap[K.POLYGON_OFFSET_FILL];
    const key =
      P.id + '|' + sig + '|' + vkey + '|' + mode + '|' + passFmt + '|' + (dt ? depthMask + '' + depthFunc : '-') + '|' +
      (bl ? bf.join(',') : '-') + '|' + (TV ? 'T' : '') + a2c + '|' + cmask.join('') + '|' + (po ? poff.join(',') : '-') + '|' + (idx ? idx.f : '');
    let pl = pipeCache.get(key);
    if (!pl) {
      const wm = (cmask[0] ? 1 : 0) | (cmask[1] ? 2 : 0) | (cmask[2] ? 4 : 0) | (cmask[3] ? 8 : 0);
      const targets = passCols.map((a, i) => {
        if (!a) return null;
        const t = { format: a.x.f, writeMask: i < P.outs ? wm : 0 };
        if (bl && (a.x.f !== 'r32float' || F32B))
          t.blend = {
            color: { srcFactor: BF[bf[0]], dstFactor: BF[bf[1]], operation: 'add' },
            alpha: { srcFactor: BF[bf[2]], dstFactor: BF[bf[3]], operation: 'add' },
          };
        return t;
      });
      const d = {
        layout: bgl.pl,
        vertex: { module: P.vm, entryPoint: 'main', buffers: slots.map((s) => ({ arrayStride: s.arrayStride, stepMode: s.stepMode, attributes: s.attributes })) },
        fragment: TV ? { module: trivMod(P.outs), entryPoint: 'main', targets } : { module: P.fm, entryPoint: 'main', targets },
        primitive: { topology: mode === K.TRIANGLE_STRIP ? 'triangle-strip' : 'triangle-list', frontFace: 'cw', cullMode: 'none' },
        multisample: { count: passSamples, alphaToCoverageEnabled: a2c },
      };
      if (passDep)
        d.depthStencil = {
          format: passDep.x.f,
          depthWriteEnabled: dt && depthMask,
          depthCompare: dt ? CMP[depthFunc] : 'always',
          depthBias: po ? Math.round(poff[1]) : 0,
          depthBiasSlopeScale: po ? poff[0] : 0,
        };
      pl = dev.createRenderPipeline(d);
      pipeCache.set(key, pl);
    }
    if (pl !== curPipe) {
      pass.setPipeline(pl);
      curPipe = pl;
    }
    // uniforms
    if (used + UMAX > ARENA) {
      flush();
      return draw(mode, count, inst, idx, first);
    }
    if (!BG0) BG0 = dev.createBindGroup({ layout: BGL0, entries: [{ binding: 0, resource: { buffer: arena, size: UMAX } }] });
    stage.set(P === prog ? P.u8 : prog.u8, used);
    pass.setBindGroup(0, BG0, [used]);
    used += Math.ceil(Math.max(P.size, 16) / 256) * 256;
    pass.setBindGroup(1, bg);
    for (let i = 0; i < bufs.length; i++) pass.setVertexBuffer(i, bufs[i][0], bufs[i][1]);
    if (idx) {
      touch(idx.b);
      pass.setIndexBuffer(idx.b.g, idx.f);
      pass.drawIndexed(count, inst, first, 0, 0);
    } else pass.draw(count, inst, first, 0);
    nDraw++;
    if (gl._log) gl._log.push([P.id, drawFb.id, count, inst, first, P.U.uTr ? Array.from(prog.f32.subarray(P.U.uTr[0] >> 2, (P.U.uTr[0] >> 2) + 4)).map((v) => +v.toFixed(2)).join(',') : '', key, bufs.map((b) => b[0].size + '@' + b[1]).join(' '), idx && idx.b.size + ':' + idx.b.g.size, P.U.uTg ? Array.from(prog.f32.subarray(P.U.uTg[0] >> 2, (P.U.uTg[0] >> 2) + 4)).map((v) => +v.toFixed(3)).join(',') : '']);
  }
  const trivMods = {};
  const trivMod = (n) =>
    trivMods[n] ||
    (trivMods[n] = dev.createShaderModule({
      code: `struct O { ${Array.from({ length: n }, (_, i) => `@location(${i}) o${i}: vec4f,`).join(' ')} };
@fragment fn main() -> O { var o: O; ${Array.from({ length: n }, (_, i) => `o.o${i} = vec4f(.2, .3, .1, 1.);`).join(' ')} return o; }`,
    }));
  const IDX = { [K.UNSIGNED_SHORT]: ['uint16', 2], [K.UNSIGNED_INT]: ['uint32', 4] };
  gl.drawArrays = (m, f, n) => draw(m, n, 1, null, f);
  gl.drawArraysInstanced = (m, f, n, i) => draw(m, n, i, null, f);
  gl.drawElements = (m, n, t, o) => draw(m, n, 1, { b: vao.el, f: IDX[t][0] }, o / IDX[t][1]);
  gl.drawElementsInstanced = (m, n, t, o, i) => draw(m, n, i, { b: vao.el, f: IDX[t][0] }, o / IDX[t][1]);

  // ----- blits: MSAA colour resolves in a pass of its own, MSAA depth through a shader reading sample 0
  const dresMod = dev.createShaderModule({
    code: `@group(0) @binding(0) var t: texture_depth_multisampled_2d;
@vertex fn vs(@builtin(vertex_index) i: u32) -> @builtin(position) vec4f { let q = vec2f(f32(i & 1u), f32(i >> 1u)) * 4. - 1.; return vec4f(q, 0., 1.); }
@fragment fn fs(@builtin(position) p: vec4f) -> @builtin(frag_depth) f32 { return textureLoad(t, vec2i(p.xy), 0); }`,
  });
  let dresPipe = null;
  gl.blitFramebuffer = (sx0, sy0, sx1, sy1, dx0, dy0, dx1, dy1, mask) => {
    endPass();
    const s = targetsOf(readFb),
      d = targetsOf(drawFb);
    if (mask & K.COLOR_BUFFER_BIT) {
      const a = s.cols[0] || readFb.col[0],
        b = d.cols[0];
      touch(a.x);
      touch(b.x);
      if (a.x.samples > 1) {
        const ps = rpass({
          colorAttachments: [{ view: attView(a).g, resolveTarget: attView(b).g, loadOp: 'load', storeOp: 'store' }],
        });
        ps.end();
      } else
        E().copyTextureToTexture(
          { texture: a.x.g, mipLevel: a.l, origin: [sx0, sy0, a.layer] },
          { texture: b.x.g, mipLevel: b.l, origin: [dx0, dy0, b.layer] },
          [sx1 - sx0, sy1 - sy0, 1],
        );
    }
    if (mask & K.DEPTH_BUFFER_BIT && s.dep && d.dep) {
      touch(s.dep.x);
      touch(d.dep.x);
      dresPipe =
        dresPipe ||
        dev.createRenderPipeline({
          layout: 'auto',
          vertex: { module: dresMod, entryPoint: 'vs' },
          fragment: { module: dresMod, entryPoint: 'fs', targets: [] },
          primitive: { topology: 'triangle-list' },
          depthStencil: { format: d.dep.x.f, depthWriteEnabled: true, depthCompare: 'always' },
        });
      const ps = rpass({
        colorAttachments: [],
        depthStencilAttachment: { view: attView(d.dep).g, depthLoadOp: 'load', depthStoreOp: 'store' },
      });
      ps.setPipeline(dresPipe);
      ps.setBindGroup(0, dev.createBindGroup({ layout: dresPipe.getBindGroupLayout(0), entries: [{ binding: 0, resource: attView(s.dep).g }] }));
      ps.draw(3);
      ps.end();
    }
  };

  // ----- sync, readback and odds
  gl.flush = flush;
  gl.finish = flush;
  gl.readPixels = (x, y, w, h, f, t, d) => {
    if (d && d.fill) d.fill(0);
  };
  gl.fenceSync = () => ({});
  gl.clientWaitSync = () => K.TIMEOUT_EXPIRED;
  gl.deleteSync = () => {};
  gl.createQuery = () => ({});
  gl.deleteQuery = () => {};
  gl.beginQuery = gl.endQuery = () => {};
  gl.getQueryParameter = () => 0;
  gl.isContextLost = () => !!lost;
  // debug: bytes of a buffer object
  gl._readBuf = async (b) => {
    flush();
    const rb = dev.createBuffer({ size: b.size, usage: G.COPY_DST | G.MAP_READ }),
      e = dev.createCommandEncoder();
    e.copyBufferToBuffer(b.g, 0, rb, 0, b.size);
    dev.queue.submit([e.finish()]);
    await rb.mapAsync(GPUMapMode.READ);
    const r = new Uint8Array(rb.getMappedRange()).slice();
    rb.destroy();
    return r;
  };
  // debug: read a w x h block of a depth (or float) texture at level 0, as floats
  gl._peek = async (x, ox, oy, w, h, step = 1, lv = 0, layer = 0, ch = 'r') => {
    flush();
    const dep = isDepth(x.f);
    const m = dev.createShaderModule({
      code: `@group(0) @binding(0) var t: ${dep ? 'texture_depth_2d' : 'texture_2d<f32>'}; @group(0) @binding(1) var<storage, read_write> o: array<f32>;
@compute @workgroup_size(8, 8) fn main(@builtin(global_invocation_id) g: vec3u) { if (g.x >= ${w}u || g.y >= ${h}u) { return; }
  let v = textureLoad(t, vec2i(${ox}, ${oy}) + vec2i(g.xy) * ${step}, 0); o[g.y * ${w}u + g.x] = ${dep ? 'v' : 'v.' + ch}; }`,
    });
    const p = dev.createComputePipeline({ layout: 'auto', compute: { module: m, entryPoint: 'main' } });
    const sb = dev.createBuffer({ size: w * h * 4, usage: G.STORAGE | G.COPY_SRC }),
      rb = dev.createBuffer({ size: w * h * 4, usage: G.COPY_DST | G.MAP_READ });
    const e = dev.createCommandEncoder(),
      c = e.beginComputePass();
    c.setPipeline(p);
    c.setBindGroup(0, dev.createBindGroup({ layout: p.getBindGroupLayout(0), entries: [{ binding: 0, resource: x.g.createView({ dimension: '2d', baseMipLevel: lv, mipLevelCount: 1, baseArrayLayer: layer, arrayLayerCount: 1 }) }, { binding: 1, resource: { buffer: sb } }] }));
    c.dispatchWorkgroups(Math.ceil(w / 8), Math.ceil(h / 8));
    c.end();
    e.copyBufferToBuffer(sb, 0, rb, 0, w * h * 4);
    dev.queue.submit([e.finish()]);
    await rb.mapAsync(GPUMapMode.READ);
    const r = new Float32Array(rb.getMappedRange()).slice();
    rb.destroy();
    sb.destroy();
    return r;
  };
  gl.stats = () => ({ draws: nDraw, pipes: pipeCache.size, bgs: bgCache.size, errs: errs.slice() });
  gl.resetStats = () => (nDraw = 0);
  // wait for the GPU, e.g. to time frames
  gl.done = async () => {
    flush();
    await dev.queue.onSubmittedWorkDone();
  };
  // the canvas as a PNG data URL: copy the frame being shown before it is presented
  gl.canvasPNG = async (jpeg) => {
    endPass();
    const t = cvAtt().x,
      w = t.w,
      h = t.h,
      bpr = Math.ceil((w * 4) / 256) * 256,
      b = dev.createBuffer({ size: bpr * h, usage: G.COPY_DST | G.MAP_READ });
    E().copyTextureToBuffer({ texture: t.g }, { buffer: b, bytesPerRow: bpr }, [w, h, 1]);
    flush();
    await b.mapAsync(GPUMapMode.READ);
    const src = new Uint8Array(b.getMappedRange()),
      img = new ImageData(w, h),
      bgr = CF === 'bgra8unorm';
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * bpr + x * 4,
          o = (y * w + x) * 4;
        img.data[o] = src[i + (bgr ? 2 : 0)];
        img.data[o + 1] = src[i + 1];
        img.data[o + 2] = src[i + (bgr ? 0 : 2)];
        img.data[o + 3] = 255;
      }
    b.destroy();
    const c = new OffscreenCanvas(w, h);
    c.getContext('2d').putImageData(img, 0, 0);
    const bl = await c.convertToBlob(jpeg ? { type: 'image/jpeg', quality: 0.93 } : { type: 'image/png' });
    return await new Promise((r) => {
      const fr = new FileReader();
      fr.onload = () => r(fr.result);
      fr.readAsDataURL(bl);
    });
  };
  return gl;
}
