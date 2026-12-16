// Thin wrappers for textures, framebuffers, buffers and vertex arrays.
export function createHelpers(gl) {
  const T2 = gl.TEXTURE_2D;
  const tex = (w, h, ifm, f, t, d, o = {}) => {
    const x = gl.createTexture();
    gl.bindTexture(T2, x);
    if (o.mip) gl.texStorage2D(T2, o.mip, ifm, w, h);
    else gl.texImage2D(T2, 0, ifm, w, h, 0, f, t, d);
    gl.texParameteri(T2, gl.TEXTURE_MIN_FILTER, o.mip ? gl.LINEAR_MIPMAP_LINEAR : o.near ? gl.NEAREST : gl.LINEAR);
    gl.texParameteri(T2, gl.TEXTURE_MAG_FILTER, o.near ? gl.NEAREST : gl.LINEAR);
    gl.texParameteri(T2, gl.TEXTURE_WRAP_S, o.rep ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(T2, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return x;
  };
  const fbo = (t, l = 0) => {
    const f = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, f);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, T2, t, l);
    return f;
  };
  const VA0 = gl.createVertexArray();
  const bt = (u, t, k = T2) => {
    gl.activeTexture(gl.TEXTURE0 + u);
    gl.bindTexture(k, t);
  };
  const buf = (d, t = gl.ARRAY_BUFFER) => {
    const b = gl.createBuffer();
    gl.bindBuffer(t, b);
    gl.bufferData(t, d, gl.STATIC_DRAW);
    return b;
  };
  const attr = (l, n, t, nm, st, of, dv = 0) => {
    gl.enableVertexAttribArray(l);
    gl.vertexAttribPointer(l, n, t, nm, st, of);
    gl.vertexAttribDivisor(l, dv);
  };
  const vao = (f) => {
    const v = gl.createVertexArray();
    gl.bindVertexArray(v);
    f();
    gl.bindVertexArray(null);
    return v;
  };
  return { tex, fbo, bt, buf, attr, vao, VA0 };
}
