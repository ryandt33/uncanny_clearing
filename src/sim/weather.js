import { TAU, clamp, lerp, n2, ss, hash, nrm, mul, mix3, lum } from '../core/math';
import { CALM } from '../core/flags';
import { S, W, E } from './state';
import { xeno } from './alien';
import { snowRate, windAt, tMean, ledgerCover, manual } from './climate';

// weather(dt): ease W towards the chosen or wandering weather (dt<0 snaps). env(): sun, moon, light and season colours into E.
export const WX = {
  clear: [0.1, 0, 0, 0, 0.2],
  fair: [0.34, 0, 0, 0, 0.35],
  cloudy: [0.72, 0.22, 0, 0, 0.55],
  rain: [0.93, 0.5, 0.75, 0.12, 0.7],
  storm: [1, 0.85, 1, 0.15, 1.5],
  fog: [0.55, 0.1, 0, 1, 0.06],
};
export function weather(dt) {
  const s = S.T - Math.floor(S.T),
    auto = S.wx === 'auto',
    // the climate's daily mean (sim/climate.js: its winter anomalies and snow spells) with the hour's swing on top
    temp = (auto ? tMean(S.T) : 9.2 + 12.8 * Math.cos(TAU * (s - 0.4))) + 3.1 * Math.cos((TAU * (S.tod - 15)) / 24);
  let w; // cover, dark, rain, fog, wind, snow (-1: from the rain and the cold)
  if (auto) {
    const c = n2(S.D * 0.62 + 3.1, 7.7) * 0.75 + n2(S.D * 1.7, 1.2) * 0.25,
      hot = ss(17, 24, temp),
      f = ss(0.55, 0.75, n2(S.D * 0.8 + 50, 3)) * (1 - ss(7.5, 10.5, S.tod)) * ss(3, 5, S.tod) * (1 - ss(0.55, 0.7, c)),
      // snow comes only from the climate's spells, so the ground ledger and the sky agree; drift winds blow with them
      sr = ss(0.004, 0.09, snowRate(S.T)),
      dw = windAt(S.T).k;
    w = [
      Math.max(ss(0.22, 0.74, c) * 0.96 + 0.06, 0.55 + 0.42 * sr),
      Math.max(ss(0.52, 0.85, c) * (0.5 + 0.4 * hot), 0.55 * sr), // a heavy fall is a dark, low sky
      ss(0.6, 0.74, c) * (1 - sr),
      f * 0.8 + 0.1 * ss(0.6, 0.75, c),
      Math.max(0.22 + 0.9 * ss(0.3, 0.85, n2(S.D * 1.3 + 9, 5)) * (0.5 + c), 0.4 + 1.25 * dw),
      sr,
    ];
  } else {
    const q = WX[S.wx];
    w = [q[0], q[1], q[2], q[3], q[4], -1];
  }
  const k = dt < 0 ? 1 : 1 - Math.exp(-dt * (auto ? 0.55 : 1.3)),
    cold = 1 - ss(0.2, 2.4, temp);
  W.cov = lerp(W.cov, w[0], k);
  W.dark = lerp(W.dark, w[1] * (1 - 0.55 * cold), k);
  W.rain = lerp(W.rain, w[2] * (1 - cold), k);
  W.snow = lerp(W.snow, w[5] < 0 ? w[2] * cold : w[5], k); // auto: the climate's spells, never the cloud noise
  W.fog = lerp(W.fog, w[3], k);
  W.wind = lerp(W.wind, w[4] * (auto ? 1 : 1 - 0.4 * cold), k);
  W.storm = W.rain > 0.72 && W.dark > 0.6;
  {
    // the drift wind (sim/climate.js): how hard it blows over the ground, and which way the wind comes from
    const d = auto ? windAt(S.T) : { k: ss(0.9, 1.5, W.wind), a: Math.atan2(-0.51, 0.86) };
    W.drift = lerp(W.drift || 0, d.k, k);
    const ax = lerp((W.wd || [0.86, -0.51])[0], Math.cos(d.a), k),
      az = lerp((W.wd || [0.86, -0.51])[1], Math.sin(d.a), k),
      l = Math.hypot(ax, az) || 1;
    W.wd = [ax / l, az / l];
  }
  W.wet = clamp(dt < 0 ? ss(0.1, 0.5, W.rain) : W.wet + dt * (W.rain > 0.1 ? W.rain * 0.22 : -0.035), 0, 1);
  // snow on the ground: the ledger's mean column (sim/climate.js). A hand-picked snowy sky adds to it as it falls.
  if (!auto && dt > 0 && S.play && W.snow > 0.05) {
    const f = W.snow * 0.08 * ((dt / S.yr) * 365); // up to ~8 cm of fresh snow a day of season time
    manual.snow += f;
    manual.colSnow = (manual.colSnow || 0) + f;
  }
  W.cover = ledgerCover(S.T);
  W.acc = W.cover;
  W.ice = ss(0.8, 0.87, s) * (1 - ss(0.94, 0.99, s));
  W.temp = temp;
  W.frost =
    ss(4.5, -0.5, temp) *
    (1 - ss(8.5, 12, S.tod)) *
    (S.tod < 13 ? 1 : ss(20, 23, S.tod)) *
    (1 - W.cover) *
    (1 - W.rain) *
    (1 - 0.6 * ss(0.5, 0.9, W.cov));
  W.fl = 0;
  if (W.storm && !CALM) {
    const q = S.t / 7.3,
      i = Math.floor(q),
      f = (q - i) * 7.3 - hash(i, 3) * 4;
    if (f > 0 && f < 0.9 && hash(i, 8) > 0.35)
      W.fl = (Math.exp(-f * 7) + 0.5 * Math.exp(-Math.abs(f - 0.22) * 14)) * 1.5;
  }
}
export const keyc = (s, ks) => {
  for (let i = 0; i < ks.length; i++) {
    const a = ks[i],
      b = ks[(i + 1) % ks.length],
      e = b[0] + (i === ks.length - 1 ? 1 : 0);
    let x = s;
    if (i === ks.length - 1 && s < ks[0][0]) x += 1;
    if (x >= a[0] && x < e) return mix3(a[1], b[1], ss(a[0], e, x));
  }
  return ks[0][1];
};
export function env() {
  const s = S.T - Math.floor(S.T),
    lat = (47 * Math.PI) / 180,
    dec = 0.4091 * Math.cos(TAU * (s - 0.306)),
    H = ((S.tod - 12) / 24) * TAU,
    az0 = (212 * Math.PI) / 180;
  const body = (H, dec) => {
    const y = Math.sin(lat) * Math.sin(dec) + Math.cos(lat) * Math.cos(dec) * Math.cos(H),
      w = Math.cos(dec) * Math.sin(H),
      so = -Math.cos(lat) * Math.sin(dec) + Math.sin(lat) * Math.cos(dec) * Math.cos(H);
    const a = az0;
    return nrm([so * Math.cos(a) - w * Math.sin(a), y, so * Math.sin(a) + w * Math.cos(a)]);
  };
  const sun = body(H, dec),
    mu = clamp((((S.tod + 12) % 24) / 24 - 0.5) / 0.3, -1, 1),
    mAlt = 0.98 - 0.16 * mu * mu,
    mAz = -mu * 1.05,
    moon = nrm([
      Math.cos(mAlt) * (Math.cos(mAz) * Math.cos(az0) - Math.sin(mAz) * Math.sin(az0)),
      Math.sin(mAlt),
      Math.cos(mAlt) * (Math.cos(mAz) * Math.sin(az0) + Math.sin(mAz) * Math.cos(az0)),
    ]);
  const trans = (d) => {
    let od = [0, 0];
    const RE = 6.36e6,
      RA = 6.42e6,
      y = RE + 20,
      m = Math.max(d[1], 0.032),
      b = y * m,
      L = -b + Math.sqrt(b * b - y * y + RA * RA),
      c = Math.sqrt(1 - m * m);
    for (let i = 0; i < 40; i++) {
      const t = L * ((i + 0.5) / 40) ** 2,
        dt = (L * 2 * (i + 0.5)) / 1600,
        h = Math.max(0, Math.hypot(t * c, y + t * m) - RE);
      od[0] += Math.exp(-h / 8000) * dt;
      od[1] += Math.exp(-h / 1200) * dt;
    }
    // Rayleigh scattering and the absorbing gas per channel: Earth's, or an alien world's (sim/alien.js xeno)
    return [0, 1, 2].map((i) => Math.exp(-(X.br[i] + X.bo[i]) * od[0] * 0.92 - 6.6e-6 * od[1]));
  };
  const X = xeno();
  let sE = mul(trans(sun), 24 * ss(-0.022, 0.03, sun[1])).map((v, i) => v * X.star[i]),
    mE = mul(trans(moon), 1);
  // Moonlight builds while the upper atmosphere is still sunlit. Waiting until
  // the Sun is three degrees below the horizon left a black gap at civil twilight.
  const dk = 1 - ss(-0.16, 0.015, sun[1]);
  E.night = dk;
  {
    const l = lum(sE);
    sE = mix3(sE, [l * 1.35, l * 0.95, l * 0.62], 0.42 * (1 - ss(0.05, 0.3, sun[1])));
  }
  const me = [0.2 * mE[0], 0.29 * mE[1], 0.46 * mE[2]].map((v) => v * dk * ss(0.02, 0.2, moon[1]));
  const day = lum(sE) > lum(me);
  E.sun = sun;
  E.moon = moon;
  E.L = day ? sun : moon;
  if (E.L[1] < 0.02) E.L = nrm([E.L[0], 0.02, E.L[2]]);
  E.LEc = day ? sE : me;
  const thr = Math.pow(1 - ss(0.45, 1, W.cov), 1.4) * (1 - 0.75 * W.fog);
  E.LE = mul(E.LEc, thr * (day ? 1.35 : 1));
  E.sE = sE;
  E.day = day;
  // Transmittance and disc visibility already attenuate low sunlight. Fading
  // the shadow separately made the Sun shine straight through the tree line.
  E.shK = day ? 1 : 0.72;
  const tw = ss(-0.28, 0.18, sun[1]);
  // Approximate the clearing’s average horizon. Most of its direct light is
  // intercepted by the surrounding woods at low sun, well before sunset.
  const direct = day ? 0.36 + 0.64 * ss(0.07, 0.36, sun[1]) : 1;
  // Keep the meter's residual sky term in step with the lit atmosphere in
  // pano.fs. When the upper atmosphere goes dark, the moon sets the key.
  const shadowHeight = 0.5 * 6.36e6 * Math.min(0, sun[1]) ** 2;
  const est = 0.012 + 0.1 * Math.exp(-shadowHeight / 16000) + 0.45 * ss(-0.06, 0.12, sun[1]) + 1.35 * Math.max(sun[1], 0);
  const amb = est * (1 - 0.5 * W.dark) * (1 + 0.25 * W.cov);
  E.skyKey = amb * 0.95; // diffuse term estimated by the incident meter, also logged by tools/bench/lighting.mjs
  E.key = direct * lum(E.LE) * (1 - 0.45 * clamp(W.cov * 2, 0, 0.66)) * (0.065 + 0.27 * E.L[1]) + E.skyKey;
  E.exp =
    1.56 *
    Math.pow(E.key, -0.8) *
    lerp(0.78, 1, tw) *
    /* no snow-cover boost: incident metering already puts sunlit snow at zone VII-VIII */
    Math.pow(2, -1.8 * W.dark) * // bad weather stays lower-key (P8): the meter would expose rain like sun; eye and photographer let it go moody
    (1 + 0.25 * ss(-0.12, -0.02, sun[1]) * (1 - ss(0, 0.12, sun[1])));
  E.season = s;
  E.g1 = keyc(s, [
    [0.04, [0.085, 0.105, 0.035]],
    [0.16, [0.085, 0.165, 0.028]],
    [0.32, [0.082, 0.14, 0.03]],
    [0.48, [0.115, 0.135, 0.04]],
    [0.64, [0.125, 0.112, 0.045]],
    [0.8, [0.115, 0.098, 0.052]],
  ]);
  E.g2 = keyc(s, [
    [0.04, [0.2, 0.165, 0.085]],
    [0.16, [0.135, 0.185, 0.045]],
    [0.32, [0.235, 0.215, 0.08]],
    [0.48, [0.315, 0.245, 0.105]],
    [0.64, [0.27, 0.195, 0.085]],
    [0.8, [0.205, 0.16, 0.085]],
  ]);
  E.hill = mix3(
    keyc(s, [
      [0.03, [0.1, 0.085, 0.06]],
      [0.16, [0.075, 0.13, 0.03]],
      [0.4, [0.045, 0.085, 0.024]],
      [0.56, [0.12, 0.095, 0.03]],
      [0.63, [0.19, 0.095, 0.03]],
      [0.76, [0.1, 0.08, 0.06]],
    ]),
    [0.45, 0.5, 0.56],
    W.cover * 0.75,
  );
  E.fl = [
    ss(0.1, 0.22, s) * (1 - ss(0.5, 0.62, s)),
    ss(0.08, 0.16, s) * (1 - ss(0.36, 0.46, s)),
    ss(0.2, 0.29, s) * (1 - ss(0.38, 0.46, s)),
    ss(0.24, 0.33, s) * (1 - ss(0.46, 0.56, s)),
  ];
}
