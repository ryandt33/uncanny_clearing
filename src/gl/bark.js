// Original CC0 map pairs, dimensions and height ranges are documented in public/bark/README.md.
// The first index is the existing material layer. Decode to its existing format, linear RGBA8.
const maps = [
  [0, 'jolcham_oak_bark_01', 0.25, 0.75],
  [3, 'pine_bark', 0.36, 0.89],
];

async function pixels(blob, ctx, size) {
  const img = await createImageBitmap(blob, { resizeWidth: size, resizeHeight: size, resizeQuality: 'high' });
  try {
    ctx.drawImage(img, 0, 0, size, size);
    return ctx.getImageData(0, 0, size, size).data;
  } finally {
    img.close();
  }
}

// Fetch only the local assets while shader compilation and tree growth are running.
// The two layers can fall back independently. Failure must never prevent startup.
export async function loadBark(size) {
  if (window.__dbg?.noBarkMaps || !window.createImageBitmap) return [];
  const layers = [];
  const abort = new AbortController();
  const timer = setTimeout(() => abort.abort(), 12000);
  try {
    const files = await Promise.allSettled(maps.map(([, name]) =>
      Promise.all(['diff', 'disp'].map(async (type) => {
        const url = import.meta.env.BASE_URL + 'bark/' + name + '_' + type + '_2k.jpg';
        const response = await fetch(url, { signal: abort.signal });
        if (!response.ok) throw Error('Missing bark map ' + url);
        return response.blob();
      })),
    ));
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true });
    if (!ctx) return [];
    ctx.setTransform(1, 0, 0, -1, 0, size);
    const linear = Uint8Array.from({ length: 256 }, (_, i) => {
      const v = i / 255;
      return Math.round(255 * (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    });
    // Bound temporary memory by decoding one pair at a time. Height is a scalar, never sRGB.
    for (const [k, [layer, , lo, hi]] of maps.entries()) {
      try {
        if (files[k].status === 'rejected') throw files[k].reason;
        const [color, relief] = files[k].value;
        const rgba = await pixels(color, ctx, size);
        const height = await pixels(relief, ctx, size);
        for (let p = 0; p < rgba.length; p += 4) {
          rgba[p] = linear[rgba[p]];
          rgba[p + 1] = linear[rgba[p + 1]];
          rgba[p + 2] = linear[rgba[p + 2]];
          rgba[p + 3] = (height[p] - 255 * lo) / (hi - lo);
        }
        layers[layer] = new Uint8Array(rgba.buffer, rgba.byteOffset, rgba.byteLength);
      } catch (error) {
        console.warn('Using procedural bark for layer ' + layer, error);
      }
    }
    canvas.width = canvas.height = 1;
    return layers;
  } catch (error) {
    console.warn('Using procedural bark.', error);
    return [];
  } finally {
    clearTimeout(timer);
  }
}
