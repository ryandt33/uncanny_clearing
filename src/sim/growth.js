import { hash, ss, mix3 } from '../core/math';
import { SP } from '../world/species';
import { S } from './state';
import { leafShift } from './climate';

// grow: a tree's size (0..1) at year T. leafState: how much leaf, autumn colour and blossom it carries at season s.
export const grow = (t, T) => {
  if (t.g) return t.g;
  const sf = (q) => Math.floor(q) + ss(0, 0.55, q - Math.floor(q)) * 0.93 + 0.07 * (q - Math.floor(q));
  const a = (sf(T) - sf(t.b)) * t.rate;
  if (a <= 0) return 0;
  return (1 - Math.exp(-Math.pow((a + 0.6) / SP[t.k].tau, 1.22))) * 0.985;
};
export const leafState = (k, t, s) => {
  if (t.dead) return { amt: 0, aut: 0, bl: 0, c: [0, 0, 0] };
  const q = SP[k],
    sh = (hash((t.x * 19) | 0, (t.z * 23) | 0) - 0.5) * 0.035,
    e = (k === 'birch' ? -0.02 : k === 'oak' ? 0.03 : 0) + sh;
  if (q.ever) return { amt: 1, aut: 0, bl: 0, c: mix3(q.sp, q.su, ss(0.05, 0.4, s)) };
  const bl = q.blossom ? ss(0.07, 0.11, s) * (1 - ss(0.155, 0.2, s)) : 0,
    g = s > 0.55 ? leafShift(Math.floor(S.T) + s) : 0; // gales strip the crowns (sim/climate.js)
  const amt = Math.max(ss(0.06 + e, 0.17 + e, s) * (1 - ss(0.625 + e + g, 0.735 + e + g, s)), 0);
  return {
    amt: q.blossom ? amt * ss(0.12, 0.2, s) : amt,
    d0: 0.625 + e + g, // the autumn drop's start: keep = 1 - smoothstep(d0, d0 + .11, s) (leaf.vs inverts it per leaf)
    aut: ss(0.49 + e, 0.645 + e, s),
    bl,
    c: mix3(q.sp, q.su, ss(0.1, 0.34, s)),
  };
};
