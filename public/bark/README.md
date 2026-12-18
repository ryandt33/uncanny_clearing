# Bark texture sources

These four JPEGs are the original 2K diffuse and displacement maps from [Poly Haven](https://polyhaven.com/license). Each author released the maps under [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/). No attribution is required. The samples represent tree bark, with the original species and scale used as guides for this meadow.

| Local files | Source and artist | Resolution | Normalized displacement interval |
| --- | --- | --- | --- |
| `jolcham_oak_bark_01_{diff,disp}_2k.jpg` | [Jolcham Oak Bark 01](https://polyhaven.com/a/jolcham_oak_bark_01), Charlotte Baglioni | 2048 × 4096 | 0.25–0.75 |
| `pine_bark_{diff,disp}_2k.jpg` | [Pine Bark](https://polyhaven.com/a/pine_bark), Dimitrios Savva | 2048 × 2048 | 0.36–0.89 |

## Acquisition

The app loads the included files from this directory. To reproduce the download in a new directory, run the following in Bash or Zsh.

```sh
curl --fail --location --remote-name-all \
  'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/jolcham_oak_bark_01/jolcham_oak_bark_01_{diff,disp}_2k.jpg' \
  'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/pine_bark/pine_bark_{diff,disp}_2k.jpg'
```

SHA-256 digests of the distributed files follow.

```text
2eb8d1e79a64827ad70b20bc80bec2171494a442310099ac88d15970a46e6c5f  jolcham_oak_bark_01_diff_2k.jpg
42ef3801d43309a15f69c3c6c515d8577eb14763e367c204e1663cd0894e809f  jolcham_oak_bark_01_disp_2k.jpg
741f333ab9f8a0996d8a53905b5ac792fab77d7ccb8cac5fbaed8c99b9f6abd5  pine_bark_diff_2k.jpg
066b021e6192eb49019bde474bf55323d7f0f13706f32c308d96ac1dbcba7c3c  pine_bark_disp_2k.jpg
```

## Runtime conversion

The loader resizes the flipped scans to the square material layer size at startup, then compensates for the taller oak scan by halving the vertical texture coordinate and vertical height gradient. Diffuse RGB uses the sRGB transfer function to recover linear reflectance. For height, the source sample is a scalar in [0, 1]. Subtract the low endpoint of the interval above, divide by the interval width, clamp to [0, 1], and store in the existing alpha channel. The intervals span the bulk of each scan's heights and limit isolated outliers. The normal, roughness and cavity maps and their mips are then generated locally.

Each scanned layer has its own procedural fallback. If either JPEG of one pair is missing or cannot be decoded, the other species can still use its scan. Set `window.__dbg = { noBarkMaps: 1 }` before startup to exercise the all-procedural path. The app never contacts Poly Haven while running.
