import { LOWSKY } from '../core/flags';

export function materialSize(gl, low) {
  if (low) return 512;
  return !LOWSKY && gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 8192 ? 2048 : 1024;
}

// Textures painted once on the GPU at startup, the sky panoramas and the shadow atlas.
export function createTextures(gl, { PG, h, low, bark = [] }) {
  const { tex, fbo, bt, VA0 } = h,
    AN = gl.getExtension('EXT_texture_filter_anisotropic');
  // scanned and procedural bark and soil, as tiling textures with mip levels
  // painted at 2048² where the GPU allows (about 0.6 GB for the three arrays), 1024² / 512² on small devices
  const TR = materialSize(gl, low), HI = TR === 2048;
  const tX = gl.createTexture();
  bt(6, tX, gl.TEXTURE_2D_ARRAY);
  gl.texStorage3D(gl.TEXTURE_2D_ARRAY, Math.log2(TR) + 1, gl.RGBA8, TR, TR, 11);
  // Skip an incompatible size if startup switched to another graphics device.
  const scanned = bark.map((bytes) => bytes?.length === TR * TR * 4);
  for (let i = 0; i < bark.length; i++) {
    if (scanned[i]) gl.texSubImage3D(gl.TEXTURE_2D_ARRAY, 0, 0, 0, i, TR, TR, 1, gl.RGBA, gl.UNSIGNED_BYTE, bark[i]);
    bark[i] = null;
  }
  const oakV = scanned[0] ? 0.5 : 1; // the oak scan covers twice the distance vertically
  gl.bindVertexArray(VA0);
  {
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.viewport(0, 0, TR, TR);
    gl.useProgram(PG.tex.p);
    gl.uniform1f(PG.tex.u('uR'), TR);
    for (let i = 0; i < 11; i++) {
      if (scanned[i]) continue;
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, tX, 0, i);
      gl.uniform1f(PG.tex.u('uK'), i);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }
  gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
  for (const [a, b] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.REPEAT],
    [gl.TEXTURE_WRAP_T, gl.REPEAT],
  ])
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, a, b);
  // normal / roughness / cavity maps derived from those heights, and the painted leaves
  const arr = (u, w, h, l, n, id) => {
    const t = gl.createTexture();
    bt(u, t, gl.TEXTURE_2D_ARRAY);
    gl.texStorage3D(gl.TEXTURE_2D_ARRAY, l, gl.RGBA8, w, h, n);
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.viewport(0, 0, w, h);
    gl.useProgram(PG[id].p);
    gl.uniform1f(PG[id].u('uR'), w);
    if (id === 'nrm') gl.uniform1f(PG[id].u('uOakV'), oakV);
    gl.bindVertexArray(VA0);
    for (let i = 0; i < n; i++) {
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, t, 0, i);
      gl.uniform1f(PG[id].u('uK'), i);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.deleteFramebuffer(f);
    bt(u, t, gl.TEXTURE_2D_ARRAY);
    gl.generateMipmap(gl.TEXTURE_2D_ARRAY);
    const cl = id === 'lf' ? gl.CLAMP_TO_EDGE : gl.REPEAT;
    for (const [a, b] of [
      [gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR],
      [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
      [gl.TEXTURE_WRAP_S, cl],
      [gl.TEXTURE_WRAP_T, cl],
    ])
      gl.texParameteri(gl.TEXTURE_2D_ARRAY, a, b);
    return t;
  };
  const normals = arr(17, TR, TR, Math.log2(TR) + 1, 11, 'nrm'); // layer 10: bark grit
  const LR = low ? 256 : HI ? 2048 : 512;
  const leaves = arr(16, LR, LR, Math.log2(LR) + 1, 6, 'lf');
  function filtering(limit = 16) {
    if (!AN) return;
    for (const [unit, map, max] of [[6, tX, 12], [16, leaves, 8], [17, normals, 8]]) {
      bt(unit, map, gl.TEXTURE_2D_ARRAY);
      gl.texParameterf(gl.TEXTURE_2D_ARRAY, AN.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(limit, max));
    }
  }
  // tiling 3D noise for the clouds
  const tN3 = gl.createTexture();
  bt(12, tN3, gl.TEXTURE_3D);
  gl.texStorage3D(gl.TEXTURE_3D, 1, gl.RGBA8, 64, 64, 64);
  for (const [a, b] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.REPEAT],
    [gl.TEXTURE_WRAP_T, gl.REPEAT],
    [gl.TEXTURE_WRAP_R, gl.REPEAT],
  ])
    gl.texParameteri(gl.TEXTURE_3D, a, b);
  {
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.viewport(0, 0, 64, 64);
    gl.useProgram(PG.n3.p);
    for (let i = 0; i < 64; i++) {
      gl.framebufferTextureLayer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, tN3, 0, i);
      gl.uniform1f(PG.n3.u('uZ'), (i + 0.5) / 64);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }
  // sky panoramas: two shown, one being painted
  const SW = low ? 512 : LOWSKY ? 1024 : 2048,
    SH = SW / 2,
    pano = [0, 1, 2].map(() => {
      const t = tex(SW, SH, gl.RGBA16F, 0, 0, null, { mip: Math.log2(SW), rep: 1 });
      return { t, f: fbo(t) };
    });
  return { scanned, oakV, filtering, tX, tN3, pano, SW, SH };
}

// Reallocate only the shadow atlas when the user changes the lighting
// budget. Painted materials, sky and tree geometry stay resident.
export function createShadowAtlas(gl, { bt }, limit) {
  const T2 = gl.TEXTURE_2D;
  const MX = gl.getParameter(gl.MAX_TEXTURE_SIZE),
    SZ = Math.min(limit, MX >= 16384 && !LOWSKY ? 8192 : MX >= 8192 ? 4096 : MX >= 4096 ? 2048 : 1024),
    compactDepth = gl.isGPU && window.__d16 !== 0,
    tS = gl.createTexture();
  bt(5, tS);
  // At D16 one representable step spans 4.21 / 5.55 mm on the inner /
  // outer orthographic cascades. XY resolution is controlled independently.
  gl.texStorage2D(T2, 1, compactDepth ? gl.DEPTH_COMPONENT16 : gl.DEPTH_COMPONENT24, SZ * 2, SZ);
  for (const [a, b] of [
    [gl.TEXTURE_MIN_FILTER, gl.LINEAR],
    [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_COMPARE_MODE, gl.COMPARE_REF_TO_TEXTURE],
    [gl.TEXTURE_COMPARE_FUNC, gl.LEQUAL],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE],
    [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE],
  ])
    gl.texParameteri(T2, a, b);
  const fSh = gl.createFramebuffer();
  gl.bindFramebuffer(gl.FRAMEBUFFER, fSh);
  gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, T2, tS, 0);
  gl.drawBuffers([gl.NONE]);
  gl.readBuffer(gl.NONE);
  return { SZ, tS, fSh, compactDepth };
}
