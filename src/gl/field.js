import { UN } from './programList';
import { hash, ss } from '../core/math';
import { HS, snowH, forestD } from '../world/terrain';
import { SP } from '../world/species';
import { trees } from '../world/layout';
import { S } from '../sim/state';
import { STEP, nEvents, startOf, stepIn, manual, leafShift } from '../sim/climate';

// The ground ledger on the GPU (docs/design/research/leaves-and-snow.md §6): snow and leaf litter as a field over
// the meadow, stepped every 6 h of season time by fld.fs from what sim/climate.js says fell, blew and thawed, and
// blended between steps by fldd.fs into the texture the scene reads (uFld). A jump in time integrates afresh from
// the last late July, a day at a time.
export function createField(gl, { h, PG, quad }) {
  const { tex, fbo, bt } = h,
    FLT = gl.FLOAT,
    N = HS,
    st = [0, 1, 2].map(() => {
      const t = tex(N, N, gl.RGBA32F, gl.RGBA, FLT, null, { near: 1 });
      return { t, f: fbo(t), w: N, h: N };
    }),
    tD = tex(N, N, gl.RGBA16F, gl.RGBA, gl.HALF_FLOAT, null),
    dD = { t: tD, f: fbo(tD), w: N, h: N },
    CS = 160,
    src = new Float32Array(CS * CS * 2),
    tSrc = tex(CS, CS, gl.RG32F, gl.RG, FLT, src, { near: 1 }),
    // what the wind blows off each texel this hop (fldq.fs), and the obstacles that shelter the lee (2 per metre):
    // bushes and the low skirts of conifers stand in the wind; broadleaf trunks barely, and only in their footprint
    tQ = tex(N, N, gl.RG32F, gl.RG, FLT, null, { near: 1 }),
    dQ = { t: tQ, f: fbo(tQ), w: N, h: N },
    OS = 320,
    ob = new Float32Array(OS * OS),
    tOb = tex(OS, OS, gl.R16F, gl.RED, FLT, ob),
    // per 4 m grass chunk, the shallowest snow in it, read back now and then (WebGPU only: WebGL would stall)
    tR = tex(40, 40, gl.R32F, gl.RED, FLT, null, { near: 1 }),
    dR = { t: tR, f: fbo(tR), w: 40, h: 40 },
    cm = new Float32Array(1600);
  let nR = 0,
    rBusy = false,
    gen = 0;
  // mean of the drift template over the land: the catch is normalised by it, so the meadow's mean fall is the sky's
  let sm = 0,
    sn = 0;
  for (let i = 0; i < HS * HS; i++)
    if (snowH[i] > 0.006) {
      sm += snowH[i];
      sn++;
    }
  const mc = sn / Math.max(sm, 1e-6);
  let prev = 0,
    cur = 1,
    free = 2,
    tF = NaN, // the time of the current state
    srcKey = '';

  // leaf source: each broadleaf crown's leaves (leaf area index ~4 over its crown) as a footprint nudged downwind by
  // the autumn wind, and the tree's own drop timing (leafState's offset e), mass-weighted per metre cell
  const forestLitter = new Float32Array(CS * CS);
  for (let j = 0; j < CS; j++)
    for (let i = 0; i < CS; i++)
      forestLitter[j * CS + i] = 2.4 * ss(-3.5, 4, forestD(i - 79.5, j - 79.5));
  function source() {
    let g = 0;
    for (const t of trees) g += t.dead ? 0 : t.gc || 0;
    const key = trees.length + '|' + g.toFixed(1);
    if (key === srcKey) return;
    srcKey = key;
    const m = forestLitter.slice(), e = new Float32Array(CS * CS);
    for (const t of trees) {
      const q = SP[t.k],
        gc = t.gc;
      if (q.ever || t.dead || gc < 0.06) continue;
      const R = (t.bush ? 0.8 : 1) * q.R * q.H * gc * t.sc * 1.08,
        hh = q.H * gc * t.sc,
        sg = 0.62 * R + 0.18 * hh,
        cx = t.x + 80 + 0.86 * 0.3 * hh,
        cz = t.z + 80 - 0.51 * 0.3 * hh,
        A = (4 * ss(0.05, 0.3, gc) * R * R) / (2 * sg * sg),
        ee = (t.k === 'birch' ? -0.02 : t.k === 'oak' ? 0.03 : 0) + (hash((t.x * 19) | 0, (t.z * 23) | 0) - 0.5) * 0.035,
        // most leaves fall under the crown; a fifth ride the wind three crowns out (dispersal kernels are long-tailed)
        s2 = 3 * sg,
        r = 2.6 * s2;
      for (let j = Math.max(0, (cz - r) | 0); j < Math.min(CS, cz + r + 1); j++)
        for (let i = Math.max(0, (cx - r) | 0); i < Math.min(CS, cx + r + 1); i++) {
          const d2 = (i + 0.5 - cx) ** 2 + (j + 0.5 - cz) ** 2,
            v = A * (0.8 * Math.exp(-d2 / (2 * sg * sg)) + 0.2 * (sg / s2) ** 2 * Math.exp(-d2 / (2 * s2 * s2))),
            k = j * CS + i;
          e[k] += ee * v;
          m[k] += v;
        }
    }
    ob.fill(0);
    for (const t of trees) {
      const q = SP[t.k],
        gc = t.gc;
      if (t.dead || gc < 0.06) continue;
      const hh = q.H * gc * t.sc,
        R = (t.bush ? 0.8 : 1) * q.R * q.H * gc * t.sc * 1.08,
        // A leafless trunk shelters only a narrow wake. Bushes and low
        // evergreen skirts remain wider obstacles to drifting snow.
        [H, r] = t.bush
          ? [hh * 0.75, R * 0.85]
          : q.ever
            ? [Math.min(2.4, hh * 0.3), R * 0.5]
            : [Math.min(0.55, hh * 0.08), 0.18 + 0.027 * hh],
        cx = (t.x + 80) * 2,
        cz = (t.z + 80) * 2,
        rr = r * 2 + 1;
      for (let j = Math.max(0, (cz - rr) | 0); j < Math.min(OS, cz + rr + 1); j++)
        for (let i = Math.max(0, (cx - rr) | 0); i < Math.min(OS, cx + rr + 1); i++) {
          const d = Math.hypot(i + 0.5 - cx, j + 0.5 - cz) / 2,
            k = j * OS + i;
          ob[k] = Math.max(ob[k], H * (1 - ss(r * 0.7, r + 0.3, d)));
        }
    }
    bt(UN.uOb, tOb);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, OS, OS, gl.RED, FLT, ob);
    for (let k = 0; k < CS * CS; k++) {
      src[k * 2] = m[k];
      src[k * 2 + 1] = m[k] > 1e-6 ? e[k] / m[k] : 0;
    }
    bt(31, tSrc);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, CS, CS, gl.RG, FLT, src);
  }
  // the pond holds snow while it is frozen (weather.js W.ice, on the season): continuous, so the thaw is gradual
  const ice = (t) => {
    const s = t - Math.floor(t);
    return ss(0.8, 0.87, s) * (1 - ss(0.94, 0.99, s));
  };
  const clear = (d) => {
    gl.bindFramebuffer(gl.FRAMEBUFFER, d.f);
    gl.viewport(0, 0, N, N);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
  };
  function step(t0, t1, n, fast = false) {
    const q = stepIn(t0, t1, n),
      sw = manual.snow;
    manual.snow = 0;
    bt(29, st[cur].t);
    bt(31, tSrc);
    quad(PG.fld, st[free], (u) => {
      gl.uniform1f(u('uSn'), q.sn + sw);
      gl.uniform1f(u('uMc'), mc);
      gl.uniform1f(u('uDays'), q.days);
      gl.uniform1f(u('uTm'), q.tm);
      gl.uniform1f(u('uPdd'), q.pdd);
      gl.uniform1f(u('uDdf'), q.ddf);
      gl.uniform1f(u('uKl'), q.kl);
      gl.uniform1f(u('uKa'), q.ka);
      gl.uniform4f(u('uLd'), q.s0, q.s1, leafShift(t0, n), leafShift(t1, n));
      gl.uniform1f(u('uIce'), ice(t1));
    });
    [prev, cur, free] = [cur, free, prev];
    tF = t1;
    // drifting in hops of a metre (a day of full gale is four), then the snow slumps where it is too steep
    const hops = q.drift > 0.01 ? Math.min(fast ? 2 : 8, Math.ceil(q.drift * 4)) : 0;
    for (let i = 0; i < Math.max(hops, 1); i++) {
      if (hops) {
        bt(29, st[cur].t);
        bt(UN.uOb, tOb);
        quad(PG.fldq, dQ, (u) => {
          gl.uniform2f(u('uWd'), q.wd[0], q.wd[1]);
          gl.uniform1f(u('uIce'), ice(t1));
          gl.uniform1f(u('uDr'), (1.2 * q.drift) / hops);
        });
      }
      bt(29, st[cur].t);
      bt(30, tQ);
      quad(PG.fldw, st[free], (u) => {
        gl.uniform2f(u('uWd'), q.wd[0], q.wd[1]);
        gl.uniform1f(u('uDw'), hops ? 1 : 0);
        gl.uniform1f(u('uCreep'), (0.085 * q.days) / Math.max(1, hops));
        gl.uniform1f(u('uIce'), ice(t1));
      });
      [cur, free] = [free, cur];
    }
    // leaves on the open water float downwind and a little to the shallows, and fetch up on the bank
    // Combine the water drift over fast-forward intervals. A single
    // conservative upwind hop cannot move more than 1/sqrt(2) cells.
    const drift = 0.08 + 0.5 * Math.min(1, q.drift / Math.max(q.days, 1e-3));
    // Even at the thinnest margins the ice lock in fldl.fs then holds
    // every cell. No floating leaf can be advected to a neighbour.
    const np = ice(t1) >= 0.44 ? 0 : fast ? 1 : Math.min(8, Math.ceil(8 * q.days));
    for (let i = 0; i < np; i++) {
      bt(29, st[cur].t);
      quad(PG.fldl, st[free], (u) => {
        gl.uniform2f(u('uWd'), q.wd[0], q.wd[1]);
        gl.uniform1f(u('uIce'), ice(t1));
        gl.uniform1f(u('uSp'), fast ? Math.min(0.7, 8 * q.days * drift) : drift);
      });
      [cur, free] = [free, cur];
    }
  }
  // bring the ledger up to T and draw the blend into uFld (unit 28)
  function update(T, batch) {
    source();
    const n = nEvents(S.yr);
    // The 15 s and 4 s clocks traverse several six-hour steps per frame.
    // Integrate precipitation, melt and leaf fall over the whole interval
    // once. Keep the calendar grid and interpolation independent of FPS.
    const stride = batch ? Math.max(1, Math.ceil(1 / (30 * S.yr * STEP))) : 1;
    const dt = STEP * stride;
    if (!(T >= tF - 1e-9) || T - tF > Math.max(40 * STEP, 4 * dt)) {
      // a jump (or the first frame): start from bare ground at the last late July and run up, a day at a time
      clear(st[cur]);
      clear(st[prev]);
      cm.fill(0); // the chunk read-back is stale until the next one lands
      gen++;
      nR = 0;
      manual.snow = 0;
      tF = startOf(T);
      while (T - tF > 1 / 365 + dt) step(tF, tF + 1 / 365, n);
    }
    if (stride > 1) {
      const due = Math.floor((T - tF) / dt);
      if (due > 0) step(tF, tF + due * dt, n, true);
    } else {
      let k = 0;
      while (T >= tF + STEP && k++ < 40) step(tF, tF + STEP, n);
    }
    const al = Math.min(Math.max((T - tF) / dt, 0), 1); // drawn a step behind, so it never jumps
    bt(29, st[prev].t);
    bt(30, st[cur].t);
    quad(PG.fldd, dD, (u) => gl.uniform1f(u('uAl'), al));
    if (gl._peek && !rBusy && nR++ % 20 === 0) {
      bt(29, st[prev].t);
      quad(PG.fldr, dR, () => {});
      rBusy = true;
      const g = gen;
      gl._peek(tR, 0, 0, 40, 40).then((r) => {
        if (g === gen) cm.set(r);
        rBusy = false;
      });
    }
    bt(28, tD);
  }
  // shallowest snow (m) in grass chunk i, j (4 m squares, -20..19)
  const chunkMin = (i, j) => (i < -20 || j < -20 || i > 19 || j > 19 ? 0 : cm[(j + 20) * 40 + i + 20]);
  return { update, chunkMin, tD, tSrc, tOb };
}
