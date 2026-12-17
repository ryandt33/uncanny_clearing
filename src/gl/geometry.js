import { TAU } from '../core/math';
import { SP } from '../world/species';
import { growTree } from '../world/growTree';
import { impI, impE } from '../world/layout';

// Static meshes: ground and props, instanced grass/plant/flower/mushroom cards, leaf and twig cards,
// baked-wood billboards, and tree meshes grown on first use and cached by species and variant.
export function createGeometry(gl, { buf, attr, vao }, solid) {
  const FLT = gl.FLOAT;
  const vSolid = vao(() => {
    buf(solid.V);
    attr(0, 3, FLT, 0, 40, 0);
    attr(1, 3, FLT, 0, 40, 12);
    attr(2, 2, FLT, 0, 40, 24);
    attr(3, 2, FLT, 0, 40, 32);
    buf(solid.I, gl.ELEMENT_ARRAY_BUFFER);
  });
  const nSolid = solid.I.length;
  const gm = (b, ts) => {
    const V = [],
      I = [];
    for (let k = 0; k < b; k++) {
      const o = V.length / 3;
      ts.forEach((t, i) => {
        if (i === ts.length - 1) {
          V.push(k, 0, t);
          I.push(o + i * 2 - 2, o + i * 2 - 1, o + i * 2);
        } else {
          V.push(k, -1, t, k, 1, t);
          if (i) I.push(o + i * 2 - 2, o + i * 2 - 1, o + i * 2, o + i * 2 - 1, o + i * 2 + 1, o + i * 2);
        }
      });
    }
    const n = I.length;
    return {
      n,
      nv: V.length / 3,
      v: vao(() => {
        buf(new Float32Array(V));
        attr(0, 3, FLT, 0, 12, 0);
        buf(new Uint16Array(I), gl.ELEMENT_ARRAY_BUFFER);
      }),
    };
  };
  const gA = gm(3, [0, 0.3, 0.58, 0.82, 1]),
    gB = gm(3, [0, 0.5, 1]),
    gC = gm(4, [0, 1]),
    gP = gm(9, [0, 0.12, 0.28, 0.45, 0.62, 0.8, 1]);
  // bracken as real geometry for near plants: per frond a rachis strip and NP pairs of tapered pinnae.
  // aG: frond, across (-1..1), position t along the frond, w (0 rachis; ±(1+u) a pinna on that side, u along it)
  const gF = (() => {
    const V = [],
      I = [],
      NP = 14,
      strip = (rows) => {
        const o = V.length / 4;
        rows.forEach((r, i) => {
          V.push(r[0], -1, r[1], r[2], r[0], 1, r[1], r[2]);
          if (i) I.push(o + i * 2 - 2, o + i * 2 - 1, o + i * 2, o + i * 2 - 1, o + i * 2 + 1, o + i * 2);
        });
      };
    for (let f = 0; f < 9; f++) {
      strip([0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9, 1].map((t) => [f, t, 0]));
      for (let k = 0; k < NP; k++)
        for (const sd of [-1, 1]) {
          const tp = 0.1 + (0.86 * (k + 0.5 + sd * 0.18)) / NP;
          strip([0, 0.25, 0.5, 0.75, 1].map((u) => [f, tp, sd * (1 + u)]));
        }
    }
    return {
      n: I.length,
      nv: V.length / 4,
      v: vao(() => {
        buf(new Float32Array(V));
        attr(0, 4, FLT, 0, 16, 0);
        buf(new Uint16Array(I), gl.ELEMENT_ARRAY_BUFFER);
      }),
    };
  })();
  const shr = (() => {
    const V = [],
      I = [],
      S = 28; // parts: 0 stem, 1 cap top, 2 gills under the cap, 3 the hanging ring (fly agaric only)
    for (const [pt, n] of [
      [0, 10],
      [1, 12],
      [2, 4],
      [3, 3],
    ]) {
      const o = V.length / 3;
      for (let i = 0; i <= n; i++) for (let j = 0; j <= S; j++) V.push((j / S) * TAU, i / n, pt);
      for (let i = 0; i < n; i++)
        for (let j = 0; j < S; j++) {
          const a = o + i * (S + 1) + j;
          I.push(a, a + 1, a + S + 1, a + 1, a + S + 2, a + S + 1);
        }
    }
    return {
      n: I.length,
      v: vao(() => {
        buf(new Float32Array(V));
        attr(0, 3, FLT, 0, 12, 0);
        buf(new Uint16Array(I), gl.ELEMENT_ARRAY_BUFFER);
      }),
    };
  })();
  const flw = (() => {
    const V = [],
      I = [];
    for (let i = 0; i <= 3; i++) V.push(0, -1, i / 3, 0, 1, i / 3);
    for (let i = 0; i < 3; i++) I.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    for (let y = -1; y <= 1; y++) for (let x = -1; x <= 1; x++) V.push(1, x, y);
    for (let y = 0; y < 2; y++)
      for (let x = 0; x < 2; x++) {
        const a = 8 + y * 3 + x;
        I.push(a, a + 1, a + 3, a + 1, a + 4, a + 3);
      }
    const n = I.length;
    return {
      n,
      v: vao(() => {
        buf(new Float32Array(V));
        attr(0, 3, FLT, 0, 12, 0);
        buf(new Uint16Array(I), gl.ELEMENT_ARRAY_BUFFER);
      }),
    };
  })();
  const bQ = buf(new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1])),
    vQ = vao(() => {
      gl.bindBuffer(gl.ARRAY_BUFFER, bQ);
      attr(0, 2, FLT, 0, 8, 0);
    });
  // a template mesh (aL = 3 floats) copied M times, the copy index in aL.w, for M clusters per instance
  const MC = [1, 4];
  const rep = (V, I, extra = {}) => {
    const o = { ...extra, n: I.length, nv: V.length / 3 };
    o.r = {};
    for (const M of MC) {
      if (o.nv * M > 65535) break;
      const V4 = [],
        I4 = [];
      for (let c = 0; c < M; c++) {
        for (let i = 0; i < V.length; i += 3) V4.push(V[i], V[i + 1], V[i + 2], c);
        for (const x of I) I4.push(x + c * o.nv);
      }
      o.r[M] = { n: I4.length, b: buf(new Float32Array(V4)), i: buf(new Uint16Array(I4), gl.ELEMENT_ARRAY_BUFFER) };
    }
    return o;
  };
  const lm = (n, f) => {
    const V = [],
      I = [];
    for (let i = 0; i < n; i++) {
      const o = V.length / 3;
      if (f) {
        for (const u of [0, 0.5, 1]) for (const v of [-1, 0, 1]) V.push(u, v, i);
        for (let y = 0; y < 2; y++)
          for (let x = 0; x < 2; x++) {
            const a = o + y * 3 + x;
            I.push(a, a + 1, a + 3, a + 1, a + 4, a + 3);
          }
      } else {
        V.push(0, -1, i, 0, 1, i, 1, -1, i, 1, 1, i);
        I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
      }
    }
    return rep(V, I);
  };
  const TW = (() => {
    const V = [],
      I = [];
    for (let i = 0; i < 5; i++) {
      const o = V.length / 3;
      for (const t of [0, 0.5, 1]) V.push(t, -1, i, t, 1, i);
      I.push(o, o + 1, o + 2, o + 1, o + 3, o + 2, o + 2, o + 3, o + 4, o + 3, o + 5, o + 4);
    }
    return rep(V, I);
  })();
  // conifer needles as geometry: per shoot spray NN thin strips, aL = (t along the needle, side, spray*64 + needle)
  // Built at 56, 28, 14 and 7 needles per shoot; only the nearest 56 mesh bends each needle (two segments), the rest
  // draw single straight segments. Further away, where a needle is narrower than a pixel, the sparser
  // meshes draw proportionally wider needles (leaf.vs), so a shoot covers the same area and looks the same.
  const ndl = (sprays, NN, bend) => {
      const T = bend ? [0, 0.5, 1] : [0, 1];
      const V = [],
        I = [];
      for (let j = 0; j < sprays; j++)
        for (let m = 0; m < NN; m++) {
          const o = V.length / 3;
          for (const t of T) V.push(t, -1, j * 64 + m, t, 1, j * 64 + m);
          for (let s = 0; s < T.length - 1; s++) I.push(o + 2 * s, o + 2 * s + 1, o + 2 * s + 2, o + 2 * s + 1, o + 2 * s + 3, o + 2 * s + 2);
        }
      return rep(V, I, { nn: NN });
    };
  for (const k in SP) {
    SP[k].m = [lm(SP[k].nl, 1), lm(SP[k].nl, 0), lm(3, 0), TW];
    // a needle's droop is only resolvable close up: past ~8 m its midpoint sits under a quarter pixel from the
    // straight segment, so the curved (two-segment) needles are kept for the nearest trees only
    if (SP[k].ty === 4)
      for (const [nn, b] of [
        [56, 1],
        [56, 0],
        [28, 0],
        [14, 0],
        [7, 0],
      ])
        SP[k].m.push(ndl(Math.ceil(SP[k].nl / 2), nn, b));
  }
  function upload(g, k) {
    const m = { k, tbs: g.tbs, n: g.n, lod: g.lod, nodes: g.nodes, cb: window.__cullStat ? g.cb : null };
    m.v = vao(() => {
      buf(g.vb);
      attr(0, 3, FLT, 0, 52, 0);
      attr(1, 3, FLT, 0, 52, 12);
      attr(2, 4, gl.BYTE, 1, 52, 24);
      attr(3, 4, FLT, 0, 52, 28);
      attr(4, 2, FLT, 0, 52, 44);
      buf(g.ix, gl.ELEMENT_ARRAY_BUFFER);
    });
    // a cluster stream (24 bytes per cluster) with one vertex array per template and clusters-per-instance;
    // padded so the spare copies of a draw's last instance read inside the buffer (stride up to 16, 4 copies)
    const stream = (bytes) => {
      const cb = new Uint8Array(bytes.byteLength + 4 * 16 * 24 * 2);
      cb.set(bytes);
      const b = buf(cb),
        lv = {};
      for (const M of MC)
        lv[M] = SP[k].m.map((L) =>
          vao(() => {
            gl.bindBuffer(gl.ARRAY_BUFFER, L.r[M].b);
            attr(0, 4, FLT, 0, 16, 0);
            gl.bindBuffer(gl.ARRAY_BUFFER, b);
            for (let l = 1; l <= 3 * M; l++) {
              gl.enableVertexAttribArray(l);
              gl.vertexAttribDivisor(l, 1);
            }
            gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, L.r[M].i);
          }),
        );
      return { b, lv };
    };
    Object.assign(m, stream(new Uint8Array(g.cb)));
    // twigs: leaf.vs draws a twig spray on only 46% of clusters, chosen by the cluster's own random byte. Each
    // thinning stride k gets its own stream of just those clusters (and only every k-th), so the rest are never
    // run through the vertex shader at all. The kept set is a slight superset; the shader still makes the call.
    {
      const C8 = new Int8Array(g.cb),
        nc = g.tbs.length;
      m.tw = {};
      for (const k of [1, 2, 4, 8]) {
        const keep = [];
        for (let i = 0; i < nc; i += k) {
          const rn = Math.max(C8[i * 24 + 19] / 127, -1) * 0.5 + 0.5,
            f = rn * 77.7 - Math.floor(rn * 77.7);
          if (f <= 0.4605 || f > 0.9999) keep.push(i);
        }
        const by = new Uint8Array(keep.length * 24),
          src = new Uint8Array(g.cb),
          tb = new Float32Array(keep.length);
        keep.forEach((i, j) => {
          by.set(src.subarray(i * 24, i * 24 + 24), j * 24);
          tb[j] = g.tbs[i];
        });
        m.tw[k] = { ...stream(by), tbs: tb };
      }
    }
    return m;
  }
  const pool = {};
  const mesh = (k, i) =>
    pool[k + i] || (pool[k + i] = upload(growTree(1000 + i * 37 + k.length * 311 + k.charCodeAt(0), k), k));
  const nImp = impI.length / 8,
    nImpE = impE.length / 8,
    mkI = (A) =>
      vao(() => {
        gl.bindBuffer(gl.ARRAY_BUFFER, bQ);
        attr(0, 2, FLT, 0, 8, 0);
        buf(new Float32Array(A));
        attr(1, 4, FLT, 0, 32, 0, 1);
        attr(2, 4, FLT, 0, 32, 16, 1);
      }),
    impV = mkI(impI),
    impVE = mkI(impE);
  return { vSolid, nSolid, gA, gB, gC, gP, gF, shr, flw, bQ, vQ, TW, mesh, impV, impVE, nImp, nImpE };
}
