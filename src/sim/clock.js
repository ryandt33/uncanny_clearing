import { S, YM } from './state';

// Moves time on. Nights run faster. Returns true when the timeline reaches its end.
export function advanceClock(dt) {
  S.t += dt;
  if (S.play) {
    const n = S.tod < 4.6 || S.tod > 21.4 ? 1.9 : 1;
    const dd = (dt / S.day) * n; // S.day: real seconds per (daytime-paced) day
    S.tod = (S.tod + dd * 24) % 24;
    S.D += dd;
    S.T += dt / S.yr;
    if (S.T >= YM) {
      S.T = YM - 0.0005;
      return true;
    }
  }
  return false;
}
