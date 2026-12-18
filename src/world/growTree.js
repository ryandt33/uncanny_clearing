import { TAU, setSeed, rr, rnd, n2, hash, clamp, lerp, ss, add, sub, mul, nrm, cross, dot, len, rdir } from '../core/math';
import { TUBE_WORDS, TUBE_BYTES, SHOOT_WORDS, SHOOT_BYTES, branchForks } from './branchWind';
import { SP } from './species';

// ===== a tree grown stage by stage: the crown envelope rises and widens, new shoots compete for the space it opens,
// shaded low limbs are shed. Every point remembers when it formed, so the GPU can show the tree at any age. =====
export function growTree(sd, k, fair = true) {
  const s = SP[k];
  setSeed(sd);
  const K = 46,
    pos = [],
    par = [],
    tb = [],
    lead = [],
    off = [rr(0, 99), rr(0, 99), rr(0, 99)];
  const n3 = (x, y, z) =>
    (n2(x + y * 0.71 + off[0], z - y * 0.63 + off[1]) + n2(y * 1.1 + off[2], x * 0.6 + z * 0.8)) * 0.5;
  const asym = rr(0, TAU),
    lean = [rr(-0.035, 0.035), rr(-0.035, 0.035)];
  pos.push([0, -0.12, 0]);
  par.push(-1);
  tb.push(-0.02);
  lead.push(1);
  let L = 0,
    ld = [lean[0], 1, lean[1]],
    att = [];
  const MAX = 8200,
    dead = [0],
    td = [9],
    run = [0], // steps since this shoot last changed course
    bd = [[0, 1, 0]], // the direction each branch set out in
    nk = [0]; // children per node: a node with children that sprouts again is a new fork, not a tip extension
  const clr = (g) => s.H * g * lerp(0.4, s.clr, ss(0.1, 0.62, g));
  for (let q = 1; q <= K; q++) {
    const g = q / K,
      Hh = s.H * g,
      D = clamp(0.045 + Hh * 0.021, 0.05, 0.25),
      kill = D * 1.6,
      ap = lerp(1, s.ap, ss(0.06, 0.42, g)),
      forkP = lerp(0.12, 1, ss(0.08, 0.6, g)) * (s.H < 4 ? 1.6 : 1), // shrubs branch freely from the start
      y0 = clr(g);
    let c = 0;
    const t0 = (q - 1) / K;
    // shade pruning: side limbs overtaken by the clear-trunk height stop growing and die back
    {
      let hit = 0;
      const N = pos.length,
        sz = new Int32Array(N).fill(1);
      for (let i = N - 1; i > 0; i--) if (!dead[i]) sz[par[i]] += sz[i];
      const big = Math.max(40, N * 0.07);
      for (let i = 1; i < pos.length; i++) {
        if (dead[i]) continue;
        if (dead[par[i]]) {
          dead[i] = 1;
          td[i] = td[par[i]];
          hit = 1;
        } else if (!lead[i] && lead[par[i]] && pos[par[i]][1] < y0 && g < 0.85 && sz[i] < big) {
          dead[i] = 1;
          td[i] = t0 + rr(0.01, 0.07);
          hit = 1;
        }
      }
      if (hit)
        for (const a of att)
          if (dead[a.i]) {
            a.d = 1e9;
            a.f = 0;
          }
    }
    while (pos[L][1] < Hh * ap * 0.97 && c < 9) {
      const wob = s.ap > 0.9 ? 0.05 : 0.09;
      ld = nrm(add(ld, [rr(-wob, wob) + lean[0], 0.22, rr(-wob, wob) + lean[1]]));
      pos.push(add(pos[L], ld, D));
      run.push(0);
      bd.push([0, 1, 0]);
      par.push(L);
      nk[L]++;
      nk.push(0);
      L = pos.length - 1;
      lead.push(1);
      dead.push(0);
      td.push(9);
      tb.push(Math.max(tb[par[L]] + 0.0015, t0 + ++c / 10 / K));
    }
    const want = Math.round((14 + 185 * Math.pow(g, 1.5)) * s.att),
      na = [];
    let tries = 0;
    while (na.length < want && tries++ < want * 7) {
      const t = rnd(),
        y = y0 + (Hh - y0) * t,
        a = rr(0, TAU),
        pr =
          s.prof(t) *
          s.R *
          Hh *
          (0.58 + 0.42 * ss(0.08, 0.55, g)) *
          (1 + 0.16 * Math.sin(a * 2 + asym) + 0.08 * Math.sin(a * 3 - asym));
      const r = pr * Math.pow(rnd(), 0.42);
      const p = [Math.cos(a) * r + lean[0] * y, y, Math.sin(a) * r + lean[1] * y];
      if (Hh > 2.5 && n3(p[0] * 0.62, p[1] * 0.7, p[2] * 0.62) < 0.36) continue;
      na.push({ p, d: 1e9, i: 0, f: 0 });
    }
    att = att.filter((a) => rnd() < 0.6 && a.p[1] > y0);
    att.push(...na);
    for (let it = 0; it < 6; it++) {
      const e = pos.length;
      if (e > MAX) break;
      const m = new Map();
      att = att.filter((a) => {
        for (let j = a.f; j < e; j++) {
          if (dead[j]) continue;
          const p = pos[j],
            x = a.p[0] - p[0],
            y = a.p[1] - p[1],
            z = a.p[2] - p[2],
            d = x * x + y * y * 1.1 + z * z;
          if (d < a.d) {
            a.d = d;
            a.i = j;
          }
        }
        a.f = e;
        if (a.d < kill * kill) return false;
        if (a.d < D * D * 230) {
          const v = nrm(sub(a.p, pos[a.i]));
          if (par[a.i] >= 0 && !lead[a.i]) {
            const e = pos[a.i],
              g0 = pos[par[a.i]];
            if (v[0] * (e[0] - g0[0]) + v[1] * (e[1] - g0[1]) + v[2] * (e[2] - g0[2]) < -0.25 * D) return true;
          }
          const w = m.get(a.i);
          if (w) {
            w[0] += v[0];
            w[1] += v[1];
            w[2] += v[2];
          } else m.set(a.i, v);
        }
        return true;
      });
      if (!m.size) break;
      for (const [j, v] of m) {
        if (tb[j] < g - 0.55 && lead[j] === 0 && rnd() < 0.7) continue;
        // apical dominance: tips always extend, but new forks are rare while the tree is young, so a sapling
        // is a leader with a few laterals and the crown fills out only as it matures
        if (nk[j] > 0 && rnd() > forkP) continue;
        const pd = par[j] < 0 ? [0, 1, 0] : nrm(sub(pos[j], pos[par[j]]));
        // shoots grow straight between nodes and change course only at a node, by a limited angle; a tip whose
        // attractors lie behind it stops rather than doubling back (which is what curled branches into loops)
        const va = nrm(v),
          ext = nk[j] === 0 && par[j] >= 0;
        if (ext && dot(va, pd) < -0.05) continue;
        let d, rn;
        if (ext && run[j] < 1 + (j % 3)) {
          d = nrm(add(pd, [0, 1, 0], s.trop * 0.5));
          rn = run[j] + 1;
        } else {
          d = nrm(add(add(add(va, rdir(), 0.18), pd, ext ? 0.8 : 0.35), [0, 1, 0], s.trop));
          // habit (alien flora; both off for the meadow's own species): limbs drawn toward the horizontal, and the
          // widest angle a new fork may open from its parent
          if (s.hz) d = nrm([d[0], d[1] * (1 - s.hz), d[2]]);
          const cm = ext ? 0.9 : (s.fa ?? 0.5),
            cd = dot(d, pd);
          if (cd < cm) d = nrm(add(mul(pd, cm), nrm(sub(d, mul(pd, cd))), Math.sqrt(1 - cm * cm)));
          rn = 0;
        }
        // a limb keeps its general heading: kinks add up to wander, never to a loop
        if (ext && dot(d, bd[j]) < 0.55) d = nrm(add(add(d, bd[j], 1.2), [0, 1, 0], s.trop));
        pos.push(add(pos[j], d, D * rr(0.85, 1.15)));
        run.push(rn);
        bd.push(ext ? bd[j] : d);
        par.push(j);
        nk[j]++;
        nk.push(0);
        lead.push(0);
        dead.push(0);
        td.push(9);
        tb.push(Math.max(tb[j] + 0.0015, t0 + (it + rr(0.1, 0.9)) / 6 / K));
      }
    }
  }
  const n = pos.length,
    r2 = new Float32Array(n),
    main = new Int32Array(n).fill(-1),
    kids = new Uint16Array(n);
  for (let i = n - 1; i > 0; i--) {
    if (!r2[i]) r2[i] = s.tip * s.tip;
    r2[i] *= 1.01;
    const p = par[i];
    kids[p]++;
    if (!(td[i] < 9 && td[p] >= 9)) r2[p] += r2[i];
    // the tube through a fork follows the child that carries the girth (the leader only wins a near tie), so the
    // trunk flows into its thickest stem instead of wrapping a thin leader inside a fat side tube
    if (main[p] < 0 || r2[i] * (lead[i] ? 1.3 : 1) > r2[main[p]] * (lead[main[p]] ? 1.3 : 1)) main[p] = i;
  }
  const rad = (i) => Math.sqrt(r2[i]);
  // one light smoothing pass: enough to take the jitter out, while keeping the small kinks at the nodes real branches have
  for (let i = 1; i < n; i++)
    if (main[i] > 0) {
      const a = pos[par[i]],
        b = pos[main[i]],
        c = pos[i];
      pos[i] = [c[0] * 0.6 + (a[0] + b[0]) * 0.2, c[1] * 0.6 + (a[1] + b[1]) * 0.2, c[2] * 0.6 + (a[2] + b[2]) * 0.2];
    }
  // A thick side shoot can take over as the main axis at a fork. The resulting
  // 35–45 degree bend reads as a sharp elbow. Fair only the larger turns along
  // this axis, preserving the root and every tip. A node is shared by its fork
  // and its leaf anchors, so they all follow the same growth path after smoothing.
  if (fair) for (let pass = 0; pass < 3; pass++) {
    for (let i = 1; i < n; i++) {
      if (main[i] < 0) continue;
      const c = pos[i], a = sub(pos[par[i]], c), b = sub(pos[main[i]], c);
      const da = len(a), db = len(b);
      if (da * db < 1e-8) continue;
      const turn = 1 + dot(a, b) / (da * db);
      if (turn < 0.008) continue;
      // Weight by chord length. Uneven growth steps should keep their spacing.
      const w = 0.53 * ss(0.008, 0.085, turn) / (da + db);
      pos[i] = add(add(c, a, w * db), b, w * da);
    }
  }
  const forks = branchForks(pos, par, main, rad);
  // branch mesh
  const ch = [];
  const mk = (a, i) => {
    const c = [];
    if (a >= 0) c.push(a);
    while (i >= 0) {
      c.push(i);
      i = main[i];
    }
    if (c.length > 1) ch.push({ c, r: a >= 0 ? Math.min(rad(a) * 0.9, rad(c[1]) * 1.2) : rad(c[0]), b: a >= 0 });
  };
  mk(-1, 0);
  for (let i = 1; i < n; i++) if (main[par[i]] !== i) mk(par[i], i);
  ch.sort((a, b) => b.r - a.r);
  let nv = 0,
    ni = 0;
  for (const q of ch) {
    q.S = q.r > 0.2 ? 24 : q.r > 0.09 ? 14 : q.r > 0.035 ? 10 : q.r > 0.014 ? 6 : 4;
    nv += (q.c.length + 3) * (q.S + 1); // +3: a branch-union sweep can add up to three rings
    ni += (q.c.length + 2) * q.S * 6;
  }
  const vb = new ArrayBuffer(nv * TUBE_BYTES),
    forkWords = new Uint32Array(vb),
    F = new Float32Array(vb),
    I8 = new Int8Array(vb),
    ix = new Uint32Array(ni);
  let v = 0,
    w = 0;
  const lod = [0, 0, 0];
  let shell = null; // the trunk chain's rings, for the dense displaced bark shell drawn up close (buildShell)
  // per node: the ring frame and bark texture coordinates of the thickest tube through it, so a branch starts its
  // bark exactly where its parent's is at the fork (chains run thickest first, so the parent is always done)
  const nU = new Float32Array(n * 3),
    nV = new Float32Array(n),
    nU0 = new Float32Array(n),
    nS = new Uint8Array(n),
    nR = new Float32Array(n);
  for (const q of ch) {
    const c = q.c,
      S = q.S,
      trunk = !q.b,
      fork = forks[c[1]],
      circ = q.r * TAU * 1.25,
      rep = circ > 0.75 ? Math.max(1, Math.round(circ)) : circ,
      mir = circ <= 0.75,
      vs = circ > 0.75 ? rep / (q.r * TAU) : 1.25 + 0.5 * (1 - circ / 0.75),
      f0 = q.b && nS[c[0]],
      u0 = f0 ? nU0[c[0]] : ((q.c[1] || 0) * 0.377) % 1;
    // the pipe model drops the radius in one segment at every fork, which reads as a ring step around the stem;
    // real stems narrow through a fork over a diameter or two, so smooth the radius along the chain by arc length
    const RS = c.map((a) => rad(a)),
      AL = [0];
    for (let i = 1; i < c.length; i++) AL.push(AL[i - 1] + len(sub(pos[c[i]], pos[c[i - 1]])));
    const RS2 = RS.map((r0, i) => {
      if (q.b && i < 2) return r0;
      let sw = 0,
        sr = 0;
      const W = 1.1 * r0 + 0.015;
      for (let j = q.b ? 2 : 0; j < c.length; j++) {
        const e = (AL[j] - AL[i]) / W;
        if (e > 3) break;
        if (e < -3) continue;
        const k = Math.exp(-e * e);
        sw += k;
        sr += k * RS[j];
      }
      return sr / sw;
    });
    let u = f0 ? [nU[c[0] * 3], nU[c[0] * 3 + 1], nU[c[0] * 3 + 2]] : null,
      ln = 0,
      v0 = f0 ? nV[c[0]] : q.r * 7 * vs + u0;
    // the collar flare belongs where a side branch leaves at an angle; a fork into near-parallel stems flows on smoothly
    const pd = q.b && par[c[0]] >= 0 ? nrm(sub(pos[c[0]], pos[par[c[0]]])) : [0, 1, 0],
      fl = q.b && c.length > 1 ? 1 + 0.14 * ss(0.12, 0.45, 1 - dot(nrm(sub(pos[c[1]], pos[c[0]])), pd)) : 1;
    // rings: one per node, except at the base of a thick side branch, where the first couple of segments are
    // replaced by a sweep that leaves the parent along its axis, nested inside it, then turns and tapers into the
    // branch over about two branch diameters: a branch union reads as one grown surface instead of a pipe through a pipe
    const RG = [];
    let m0 = 1;
    if (q.b && c.length > 2 && q.r > 0.03) {
      while (m0 < c.length - 1 && AL[m0] < 3.4 * q.r) m0++;
      const B0 = pos[c[0]],
        E = pos[c[m0]],
        tE = nrm(sub(pos[c[Math.min(m0 + 1, c.length - 1)]], pos[c[m0 - 1]])),
        Lc = len(sub(E, B0)) * 0.9,
        r0 = Math.min((nR[c[0]] || rad(c[0])) * 0.82, q.r * 1.5), // nested inside the parent as drawn
        r1 = RS2[m0] * fl,
        K = Math.max(4, m0 + 2);
      for (let k = 0; k < K; k++) {
        const x = k / K,
          x2 = x * x,
          x3 = x2 * x,
          P = add(add(add(mul(B0, 2 * x3 - 3 * x2 + 1), pd, (x3 - 2 * x2 + x) * Lc), E, -2 * x3 + 3 * x2), tE, (x3 - x2) * Lc),
          nd = c[Math.max(1, Math.min(m0, Math.round(x * m0)))];
        RG.push({ a: nd, P, Q: B0, rf: lerp(r0, r1, ss(0, 1, x)), T: tb[c[1]] + (tb[nd] - tb[c[1]]) * x, Tp: tb[c[0]], dd: td[nd] });
      }
    } else m0 = 0;
    for (let i = m0; i < c.length; i++) {
      const a = c[i];
      RG.push({
        a,
        P: pos[a],
        Q: pos[i ? c[i - 1] : a],
        rf: q.b && i === 0 ? Math.min(rad(a) * 0.95, q.r * 1.55) : q.b && i === 1 ? rad(a) * fl : RS2[i],
        T: q.b && i === 0 ? tb[c[1]] : tb[a],
        Tp: i ? tb[c[i - 1]] : (q.b ? tb[c[1]] : tb[a]) - 0.001,
        dd: q.b && i === 0 ? td[c[1]] : td[a],
      });
    }
    for (let i = 0; i < RG.length; i++) {
      const { a, P, Q, rf, T, Tp, dd } = RG[i],
        t = nrm(sub(RG[Math.min(i + 1, RG.length - 1)].P, RG[Math.max(i - 1, 0)].P));
      if (!u) u = nrm(cross(t, Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]));
      u = nrm(sub(u, mul(t, dot(u, t))));
      const bi = cross(t, u);
      if (i) ln += len(sub(P, RG[i - 1].P));
      if (trunk) (shell || (shell = { R: [], rep, mir, u0 })).R.push({ P, Q, u: [...u], bi, T, dd, rf, Tp, v: ln * vs + v0 });
      if (!nS[a]) {
        nS[a] = 1;
        nU.set(u, a * 3);
        nV[a] = ln * vs + v0;
        nU0[a] = u0;
        nR[a] = rf;
      }
      for (let j = 0; j <= S; j++, v++) {
        const an = (j / S) * TAU,
          d = add(mul(u, Math.cos(an)), bi, Math.sin(an)),
          o = v * TUBE_WORDS,
          B = v * TUBE_BYTES + 24;
        forkWords[o + 13] = fork;
        F[o] = P[0];
        F[o + 1] = P[1];
        F[o + 2] = P[2];
        F[o + 3] = Q[0];
        F[o + 4] = Q[1];
        F[o + 5] = Q[2];
        I8[B] = d[0] * 127;
        I8[B + 1] = d[1] * 127;
        I8[B + 2] = d[2] * 127;
        I8[B + 3] = trunk ? 127 : fair && i + 1 === RG.length ? -127 : 0;
        F[o + 7] = T;
        F[o + 8] = dd;
        F[o + 9] = rf;
        F[o + 10] = Tp;
        F[o + 11] = mir ? u0 + rep * 0.5 * (1 - Math.abs((2 * j) / S - 1)) : (j / S) * rep;
        F[o + 12] = ln * vs + v0;
        if (i && j < S) {
          const A = v,
            Bb = v + 1,
            C = v - S - 1,
            E = v - S;
          ix[w++] = C;
          ix[w++] = E;
          ix[w++] = A;
          ix[w++] = E;
          ix[w++] = Bb;
          ix[w++] = A;
        }
      }
    }
    if (q.r > 0.016) lod[0] = w;
    if (q.r > 0.036) lod[1] = w;
    if (q.r > 0.08) lod[2] = w;
  }
  // leafy twigs, ordered by the moment they form
  const cl = [];
  for (let i = 1; i < n; i++) {
    if (rad(i) > s.leafR && tb[i] < 0.86 && !(td[i] < 9) && !(tb[i] < 0.34)) continue;
    if (lead[i] && tb[i] > 0.12 && s.ap < 0.9) continue;
    const bd = nrm(sub(pos[i], pos[par[i]])),
      out = nrm([pos[i][0], 0.12, pos[i][2]]);
    const m = s.tw + (kids[i] ? 0 : 1);
    // a sapling carries few leaves, mostly on its newest shoots: thin the clusters that form early in life.
    // They fall out of the [g-life, g) window as the tree matures, so grown crowns are untouched.
    const keep = lerp(0.22, 1, ss(0.05, 0.42, tb[i])) * (lead[i] ? 0.5 : 1);
    for (let j = 0; j < m; j++) {
      if (hash(i * 8 + j, (sd * 977 + 131) | 0) > keep) continue;
      // shoots carry on roughly along their branch, so twigs and their leaves read as attached growth, not loose sticks
      const d = nrm(add(add(add(mul(bd, 1.0), rdir(), 0.5), out, 0.2), [0, s.ty === 4 ? 0.1 : 0.12, 0]));
      cl.push([pos[i], tb[i] + rnd() * 0.012, d, rnd() * 2 - 1, td[i], forks[i]]);
    }
  }
  cl.sort((a, b) => a[1] - b[1]);
  const cb = new ArrayBuffer(cl.length * SHOOT_BYTES),
    shootForks = new Uint32Array(cb),
    CF = new Float32Array(cb),
    C8 = new Int8Array(cb),
    tbs = new Float32Array(cl.length);
  cl.forEach((c, i) => {
    const o = i * SHOOT_WORDS;
    CF[o] = c[0][0];
    CF[o + 1] = c[0][1];
    CF[o + 2] = c[0][2];
    CF[o + 3] = c[1];
    C8[i * SHOOT_BYTES + 16] = c[2][0] * 127;
    C8[i * SHOOT_BYTES + 17] = c[2][1] * 127;
    C8[i * SHOOT_BYTES + 18] = c[2][2] * 127;
    C8[i * SHOOT_BYTES + 19] = c[3] * 127;
    CF[o + 5] = c[4];
    shootForks[o + 6] = c[5];
    tbs[i] = c[1];
  });
  return { vb, ix, lod: [w, lod[0], lod[1], lod[2]], cb, tbs, n: cl.length, nodes: n, shell };
}

// the bark shell: the lower trunk again, densely tessellated (S around, a ring every `step` metres up to `top`), in the
// trunk mesh's own vertex layout, so tree.vs grows it exactly like the trunk and then displaces it by the bark relief
export function buildShell(sh, top = 5, S = 96, step = 0.015) {
  const R = sh.R,
    L = [];
  for (let i = 0; i + 1 < R.length && R[i].P[1] < top; i++) {
    const a = R[i],
      b = R[i + 1],
      n = Math.max(1, Math.ceil(len(sub(b.P, a.P)) / step));
    for (let k = 0; k < n; k++) {
      const f = k / n,
        m = (x, y) => x + (y - x) * f,
        m3 = (x, y) => [m(x[0], y[0]), m(x[1], y[1]), m(x[2], y[2])];
      L.push({ P: m3(a.P, b.P), Q: m3(a.Q, b.Q), u: nrm(m3(a.u, b.u)), bi: nrm(m3(a.bi, b.bi)), T: m(a.T, b.T), dd: m(a.dd, b.dd), rf: m(a.rf, b.rf), Tp: m(a.Tp, b.Tp), v: m(a.v, b.v) });
    }
    if (b.P[1] >= top || i + 2 === R.length) L.push(b);
  }
  const vb = new ArrayBuffer(L.length * (S + 1) * TUBE_BYTES),
    F = new Float32Array(vb),
    I8 = new Int8Array(vb),
    ix = new Uint32Array(Math.max(0, L.length - 1) * S * 6);
  let v = 0,
    w = 0;
  for (let i = 0; i < L.length; i++) {
    const { P, Q, u, bi, T, dd, rf, Tp } = L[i];
    for (let j = 0; j <= S; j++, v++) {
      const an = (j / S) * TAU,
        d = add(mul(u, Math.cos(an)), bi, Math.sin(an)),
        o = v * TUBE_WORDS,
        B = v * TUBE_BYTES + 24;
      F.set(P, o);
      F.set(Q, o + 3);
      I8[B] = d[0] * 127;
      I8[B + 1] = d[1] * 127;
      I8[B + 2] = d[2] * 127;
      I8[B + 3] = 127;
      F[o + 7] = T;
      F[o + 8] = dd;
      F[o + 9] = rf;
      F[o + 10] = Tp;
      F[o + 11] = sh.mir ? sh.u0 + sh.rep * 0.5 * (1 - Math.abs((2 * j) / S - 1)) : (j / S) * sh.rep;
      F[o + 12] = L[i].v;
      if (i && j < S) ix.set([v - S - 1, v - S, v, v - S, v + 1, v], w), (w += 6);
    }
  }
  return { vb, ix, n: w, top: Math.min(top, L.length ? L[L.length - 1].P[1] : 0) };
}
