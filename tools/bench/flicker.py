"""Count isolated brightness reversals in fixed-view, consecutive captures.

Run with one or more suite motion/<size> folders. Use matching frame rate,
view settings, output format and frame count. Fast-moving edges, lightning
and precipitation can also trigger this metric. Inspect the clips alongside it.
"""
from pathlib import Path
import argparse

import numpy as np
from PIL import Image


def reversals(folder, skip, threshold):
    files = sorted(folder.glob("*.png")) or sorted(folder.glob("*.jpg"))
    if len(files) < skip + 3:
        raise ValueError(f"Too few consecutive images in {folder}")
    counts = []
    sharpness = []
    last = delta = None
    for index, file in enumerate(files[skip:], skip):
        if int(file.stem) != index:
            raise ValueError(f"Missing frame {index} in {folder}")
        with Image.open(file) as im:
            current = np.asarray(im.convert("L"), dtype=np.int16)
        if last is not None:
            step = current - last
            if delta is not None:
                # Falling then rising, or rising then falling by at least
                # the threshold on both sides of a single frame.
                flash = ((step >= threshold) & (delta <= -threshold)) | (
                    (step <= -threshold) & (delta >= threshold)
                )
                counts.append(100 * flash.mean())
                sharpness.append(np.abs(np.diff(current, axis=1)).mean())
            delta = step
        last = current
    return len(counts), np.median(counts), np.median(sharpness)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directories", nargs="+", type=Path)
    parser.add_argument("--skip", type=int, default=10)
    parser.add_argument("--threshold", type=int, default=11)
    args = parser.parse_args()
    if args.skip < 0 or not 1 <= args.threshold <= 255:
        parser.error("Use a nonnegative skip and a threshold of 1–255")
    for directory in args.directories:
        print(directory)
        views = sorted(p for p in directory.iterdir() if p.is_dir())
        if not views:
            parser.error("Expected a motion/<size> folder")
        for view in views:
            n, pct, edge = reversals(view, args.skip, args.threshold)
            print(f"{view.name:15} {n:4d} frames   {pct:.4f}% reversals    mean edge contrast {edge:.2f}",flush=True)

