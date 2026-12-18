// Every desktop preset keeps the canvas, opaque colour, depth, history and
// final pass at the display's pixel resolution. Budget secondary views and
// subpixel geometry separately from the foreground.
export const profiles = {
  low: {
    samples: 1, shadows: 1024, reflection: 6, lighting: 5,
    anisotropy: 1, edge: 16, leafPixels: 24, spray: 2, fern: 5, grass: 0.32,
  },
  ultra: {
    samples: 4, shadows: 8192, reflection: 2, lighting: 2,
  },
  balanced: {
    samples: 1, shadows: 4096, reflection: 4, lighting: 3,
    anisotropy: 2, edge: 28, leafPixels: 9, spray: 6, fern: 10, grass: 0.68,
  },
  performance: {
    samples: 1, shadows: 3072, reflection: 5, lighting: 4,
    anisotropy: 1, edge: 21, leafPixels: 16, spray: 3, fern: 7, grass: 0.48,
  },
};

const storageKey = 'living-meadow-quality';
export function initialQuality(gl, test, coarse) {
  const requested = new URLSearchParams(location.search).get('quality') || window.__quality;
  if (Object.hasOwn(profiles, requested)) return requested;
  // Deterministic checks and historical comparisons start at full quality.
  if (test) return 'ultra';
  // Never restore an expensive desktop preset on a touch-first device.
  if (coarse) return 'low';
  try {
    const saved = localStorage.getItem(storageKey);
    if (Object.hasOwn(profiles, saved)) return saved;
  } catch { /* Private browsing may disable storage. */ }
  return gl.apple ? 'performance' : 'ultra';
}

export function saveQuality(name) {
  try {
    localStorage.setItem(storageKey, name);
  } catch { /* The selection still applies to this session. */ }
}
