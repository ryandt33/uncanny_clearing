// The last word of both vertex formats is the same primary fork. Use
// whole float attributes so a four-shoot draw fits WebGL's input limit.
export const TUBE_WORDS = 14;
export const SHOOT_WORDS = 7;
export const TUBE_BYTES = 4 * TUBE_WORDS;
export const SHOOT_BYTES = 4 * SHOOT_WORDS;

// Walk the actual growth graph once, in parent-first order. Main-axis
// nodes use zero. A side limb and all of its descendants inherit a pivot
// and one response, even if the limb crosses another part of the crown.
export function branchForks(pos, parent, main, radius) {
  const words = new Uint32Array(pos.length);
  const byte = (v) => Math.max(0, Math.min(255, Math.round(v)));
  for (let i = 1; i < pos.length; i++) {
    const p = parent[i];
    if (words[p] || main[p] === i) {
      words[i] = words[p];
      continue;
    }
    const [x, y, z] = pos[p];
    // The high byte stays in 64..95 so the word is always a finite,
    // normal float. Decode with floatBitsToUint in the shared shader.
    const flex = Math.min(7, Math.round(7 / (1 + (radius(i) / 0.043) ** 2)));
    const phase = Math.imul(i, 0x9e3779b1) >>> 30;
    words[i] = byte(128 + 16 * x) | (byte(12 * y) << 8) | (byte(128 + 16 * z) << 16) | ((64 + 4 * flex + phase) << 24);
  }
  return words;
}
