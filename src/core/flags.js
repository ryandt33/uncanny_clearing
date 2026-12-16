// Read once at startup. window.__test puts the page in deterministic test mode (see index.js).
export const TEST = !!window.__test,
  CALM = matchMedia('(prefers-reduced-motion:reduce)').matches,
  COARSE = matchMedia('(pointer:coarse)').matches;
export const LOWSKY = COARSE || (TEST && !window.__hi);
