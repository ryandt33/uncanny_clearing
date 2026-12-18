import { TAU, clamp, hash, n2, ss } from '../core/math';
import { S, W } from './state';

// The year's weather as a deterministic function of the season clock (docs/design/research/leaves-and-snow.md §6).
// The ground ledger (gl/field.js on the GPU, the mean column here) integrates it, so a jump in time fast-forwards to
// the same ground. Winter w runs from late in year w (u = T - w = .79) into early year w+1 (u ~ 1.06).
//   Snow events: how many depends on how fast the year runs (S.yr, real seconds per year). A 15 s year gets one long
//   heavy spell and its thaw; slower years get 2-4 falls with thaws between, so the cover ebbs and flows.
//   Wind events: a windy tail on each fall (drifting), dry blows between, and two autumn gales that heap the leaves.
//   Temperature: the annual curve (as weather.js) plus a smooth anomaly that only slow years get.

const DAY = 1 / 365;
export const GALE_LENGTH = 0.008;
export const STEP = 0.25 * DAY; // the ledger's fixed step: 6 h of season time
export const nEvents = (yr = S.yr) => (yr <= 15 ? 1 : yr <= 60 ? 2 : yr <= 180 ? 3 : 4);
const tAnn = (s) => 9.2 + 12.8 * Math.cos(TAU * (s - 0.4));
const cache = new Map();
function winter(w, n) {
  const key = w * 8 + n;
  let v = cache.get(key);
  if (v) return v;
  const h = (i) => hash(w * 131 + 7, i * 17 + n),
    ev = [],
    wind = [],
    ang0 = Math.atan2(-0.51, 0.86); // the prevailing wind (terrain.js builds its drift template along it)
  if (n === 1) ev.push({ u0: 0.8 + 0.012 * h(1), dur: 0.06, tot: 0.95 + 0.2 * h(2) });
  else
    for (let i = 0; i < n; i++) {
      const c = 0.79 + ((i + 0.25 + 0.5 * h(i * 3 + 1)) / n) * 0.24,
        dur = 0.012 + 0.012 * h(i * 3 + 2);
      ev.push({ u0: c - dur / 2, dur, tot: 0.28 + 0.3 * h(i * 3 + 3) });
    }
  for (const [i, e] of ev.entries())
    wind.push({ u0: e.u0 + 0.55 * e.dur, dur: 0.45 * e.dur + 0.012, k: 0.75 + 0.25 * h(40 + i), a: ang0 + (h(50 + i) - 0.5) });
  for (let i = 0; i < Math.max(1, n - 1); i++)
    wind.push({ u0: 0.82 + 0.16 * h(60 + i), dur: 0.007, k: 0.65 + 0.3 * h(70 + i), a: ang0 + (h(80 + i) - 0.5) * 1.2 });
  // autumn gales (u in this year's autumn, so stored as u - 1 offsets from w+1's frame: kept in w's own u)
  for (let i = 0; i < 2; i++)
    wind.push({ u0: 0.6 + 0.07 * i + 0.05 * h(90 + i), dur: GALE_LENGTH, k: 0.7 + 0.25 * h(95 + i), a: ang0 + (h(99 + i) - 0.5) * 0.8 });
  // The two autumn gusts do not overlap. Keep their drop advances in
  // chronological order for the inverse map used by falling leaves.
  const gales = wind.slice(-2).flatMap(({ u0, k }) => [u0, 0.022 * k]);
  v = { ev, wind, gales, anom: n === 1 ? 0 : n === 2 ? 2.5 : 3.5, seed: w };
  if (cache.size > 64) cache.clear();
  cache.set(key, v);
  return v;
}
const wOf = (T) => Math.floor(T - 0.5); // which winter (and autumn) a time belongs to
// fresh snow (m of new snow) fallen in winter w from its start up to u: each event a sin^2 bump, integrated exactly
function cum(W0, u) {
  let c = 0;
  for (const e of W0.ev) {
    const x = clamp((u - e.u0) / e.dur, 0, 1);
    c += e.tot * (x - Math.sin(TAU * x) / TAU);
  }
  return c;
}
// fresh snow between t0 and t1 (years), across a winter boundary if need be
export function snowFall(t0, t1, n = nEvents()) {
  const w0 = wOf(t0),
    w1 = wOf(t1);
  if (w0 === w1) return cum(winter(w0, n), t1 - w0) - cum(winter(w0, n), t0 - w0);
  return cum(winter(w0, n), 9) - cum(winter(w0, n), t0 - w0) + cum(winter(w1, n), t1 - w1);
}
// snowfall rate (m fresh / day) at T
export function snowRate(T, n = nEvents()) {
  const w = wOf(T),
    u = T - w;
  let r = 0;
  for (const e of winter(w, n).ev) {
    const x = (u - e.u0) / e.dur;
    if (x > 0 && x < 1) r += ((e.tot * 2) / (e.dur * 365)) * Math.sin(Math.PI * x) ** 2;
  }
  return r;
}
// drift wind at T: strength k (0..1) and direction angle a (radians, xz)
export function windAt(T, n = nEvents()) {
  const w = wOf(T),
    u = T - w;
  let k = 0,
    a = Math.atan2(-0.51, 0.86);
  for (const e of winter(w, n).wind) {
    const x = (u - e.u0) / e.dur;
    if (x > 0 && x < 1) {
      const v = e.k * Math.sin(Math.PI * x) ** 0.5;
      if (v > k) {
        k = v;
        a = e.a;
      }
    }
  }
  return { k, a };
}
export const autumnGales = (T, n = nEvents()) => winter(wOf(T), n).gales;
// autumn gales strip the crowns early: an offset on the leaf-drop timing (growth.js leafState, fld.fs shed) that
// steps down across each gale, so the leaves left on the trees and the litter below move together
export function leafShift(T, n = nEvents()) {
  const w = wOf(T),
    u = T - w;
  if (u < 0.55) return 0; // held to the year's end: dropping it would put shed leaves back on the crowns
  const [a, advanceA, b, advanceB] = winter(w, n).gales;
  return -advanceA * ss(a, a + GALE_LENGTH, u) - advanceB * ss(b, b + GALE_LENGTH, u);
}
// daily-mean air temperature (C)
export function tMean(T, n = nEvents()) {
  const W0 = winter(wOf(T), n);
  let t = tAnn(T - Math.floor(T)) + W0.anom * (n2(T * 73, W0.seed * 3.7 + 0.5) * 2 - 1);
  if (snowRate(T, n) > 0.002) t = Math.min(t, -1.2); // it snows when it is cold
  return t;
}
// positive degree-days per day for a daily mean tm and a diurnal swing of +-amp (sun on the snow included)
const pdd = (tm, amp = 4.5) => {
  const x = tm / amp;
  if (x >= 1) return tm;
  if (x <= -1) return 0;
  return (amp * (Math.sqrt(1 - x * x) + x * Math.acos(-x))) / Math.PI;
};
// where a fresh integration starts for time T: the most recent late July (u = .47), when the ground holds no snow
// and last year's litter is gone
export const startOf = (T) => (T - Math.floor(T) >= 0.47 ? Math.floor(T) + 0.47 : Math.floor(T) - 0.53);
// extra snow from a hand-picked weather (W.snow outside 'auto'): metres of fresh snow waiting for the next step
export const manual = { snow: 0 };

// What one step of the ledger integrates between t0 and t1 (years). Shared by the GPU field and the mean column.
export function stepIn(t0, t1, n = nEvents()) {
  const days = (t1 - t0) * 365,
    m = Math.max(1, Math.ceil(days * 2));
  let tm = 0,
    pd = 0,
    dw = 0,
    ax = 0,
    az = 0,
    wet = 0;
  for (let i = 0; i < m; i++) {
    const t = t0 + ((i + 0.5) / m) * (t1 - t0),
      q = tMean(t, n),
      wd = windAt(t, n),
      k3 = wd.k * wd.k * wd.k;
    tm += q / m;
    pd += (pdd(q) * days) / m;
    dw += (k3 * days) / m;
    ax += Math.cos(wd.a) * k3;
    az += Math.sin(wd.a) * k3;
    wet += (ss(0.3, 3, q) * (0.5 + 0.5 * n2(t * 90, 4.1))) / m;
  }
  const s0 = t0 - Math.floor(t0),
    s1 = s0 + (t1 - t0),
    sn = snowFall(t0, t1, n);
  // litter: rot speeds with warmth and wet, slows under snow (the shader applies that); spring brings the worms and
  // the new growth that take it from April to June, so by mid-June little is left
  const spr = (s) => (s < 0.5 ? s : s - 1),
    sp = (a, b) => {
      // integral of 20*ss(.1,.17,s)*(1-ss(.24,.3,s)) from a to b (s folded to (-.5,.5]), by 6 samples
      let r = 0;
      for (let i = 0; i < 6; i++) {
        const s = spr(a + ((i + 0.5) / 6) * (b - a));
        r += 20 * ss(0.1, 0.17, s) * (1 - ss(0.24, 0.3, s));
      }
      return (r / 6) * (b - a);
    },
    kl = (0.55 + 0.11 * Math.max(tm, 0)) * (0.6 + 0.8 * wet) * (t1 - t0) + sp(s0, s1);
  const al = Math.hypot(ax, az) || 1,
    tc = (t0 + t1) / 2,
    // melt per degree-day (m of water) rises into spring as the sun climbs and the snow grows dirty and coarse
    ddf = 0.0035 + 0.0035 * ss(0.95, 1.12, tc - wOf(tc));
  return {
    ddf,
    days,
    sn,
    tm,
    pdd: pd,
    drift: dw,
    wd: [ax / al || 0.86, az / al || -0.51],
    wet,
    kl, // litter loss exponent this step
    ka: (5 + 6 * wet) * (t1 - t0), // freshness loss exponent (bright leaves go brown in about two months)
    s0,
    s1,
  };
}

// The meadow's mean snow column, on the CPU, for W.cover: the same physics as the field without the drifting.
const col = { t: NaN, swe: 0, rho: 0.1, d: 0, n: 0 };
function colStep(t0, t1, extra) {
  const q = stepIn(t0, t1, col.n),
    f = (q.sn + extra) * 0.92; // interception and the pond take a little
  colApply(col, q, f);
}
export function colApply(c, q, fresh) {
  if (fresh > 0) {
    c.swe += fresh * 0.1;
    c.d += fresh;
    c.rho = c.d > 1e-5 ? c.swe / c.d : 0.1;
  }
  if (c.swe <= 1e-6) {
    c.swe = c.d = 0;
    c.rho = 0.1;
    return;
  }
  const warm = q.tm > -1 ? 1 : 0,
    tgt = warm ? 0.5 : 0.36;
  c.rho = tgt + (c.rho - tgt) * Math.exp(-(0.06 + 0.12 * warm) * q.days);
  c.swe = Math.max(0, c.swe - (q.ddf || 0.0045) * q.pdd);
  c.d = c.swe / c.rho;
}
// advance the mean column to T and set W.cover from it
export function ledgerCover(T) {
  const n = nEvents();
  if (n !== col.n || !(T >= col.t) || T - col.t > 1.5) {
    col.n = n;
    col.t = startOf(T);
    col.swe = col.d = 0;
    col.rho = 0.1;
  }
  let extra = manual.colSnow || 0;
  manual.colSnow = 0;
  while (col.t < T - 1e-9) {
    const t1 = Math.min(T, col.t + (T - col.t > 0.05 ? DAY : STEP));
    colStep(col.t, t1, extra);
    extra = 0;
    col.t = t1;
  }
  if (extra) colApply(col, { tm: -5, days: 0, pdd: 0 }, extra);
  W.depth = col.d;
  return clamp(Math.pow(col.d / 0.16, 0.87), 0, 1);
}
