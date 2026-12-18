"""Summarize display luma and incident metering. Optionally write one plot per camera and season."""
import argparse
import csv
import json
import sys
from collections import defaultdict
from pathlib import Path

import numpy as np
from PIL import Image


def measure(folder, row):
    with Image.open(folder / (row['name'] + '.png')) as frame:
        if frame.size != (row['w'], row['h']):
            raise ValueError(f"{row['name']} has unexpected dimensions")
        image = np.asarray(frame.convert('RGB'), dtype=np.float32)
    h, w = image.shape[:2]
    # This intentionally measures the tone-mapped screenshot in display code values.
    weights = np.array([.2126, .7152, .0722], dtype=np.float32)
    y = image @ weights
    lower = y[h*2//3:9*h//10, w//3:2*w//3]
    middle = y[h//3:h*2//3, w//3:2*w//3]
    high = y[:h//5, w//3:2*w//3]
    return {
        'name': row['name'], 'tod': round(row['S']['tod'], 3), 'sun_deg': round(row['sunDegrees'], 2),
        'direct': round(row['light'] @ weights, 3), 'key': round(row['key'], 3),
        'base_exposure': round(row['baseExposure'], 3),
        'sky_visibility': round(row.get('skyVisibility', np.nan), 3),
        'actual_exposure': round(row.get('actualExposure', np.nan), 3),
        'luma': round(float(y.mean()), 1), 'lower': round(float(lower.mean()), 1),
        'middle': round(float(middle.mean()), 1), 'high': round(float(high.mean()), 1),
        **dict(zip(('p10', 'median', 'p90'), np.round(np.percentile(y, [10, 50, 90]), 1))),
        'highlight_pct': round(float(100 * np.mean(y >= 245)), 1),
        'direct_key': round(row['key'] - row.get('skyKey', np.nan), 4),
        'diffuse_key': round(row.get('skyKey', np.nan), 4),
        'source': 'sun' if row['day'] else 'moon', 'meter': row['meter'],
    }


def plot(folder, title, rows):
    import matplotlib
    matplotlib.use('Agg')
    import matplotlib.pyplot as plt

    rows.sort(key=lambda row: row['tod'])
    panels = [
        ('Sun elevation (°)', ['sun_deg']),
        ('Meter estimate', ['direct_key', 'diffuse_key', 'key']),
        ('Sky visibility', ['sky_visibility']),
        ('Exposure multiplier', ['base_exposure', 'actual_exposure']),
        ('Display luma (0–255)', ['luma', 'lower', 'middle', 'high']),
    ]
    fig, axes = plt.subplots(len(panels), 1, figsize=(10, 10), sharex=True, layout='constrained')
    for ax, (label, fields) in zip(axes, panels):
        for field in fields:
            values = [row[field] for row in rows]
            if np.isfinite(values).any():
                ax.plot([row['tod'] for row in rows], values, '.-', ms=3, label=field.replace('_', ' '))
        if ax.lines:
            ax.legend(loc='upper right', ncol=len(ax.lines), fontsize=8)
        ax.set_ylabel(label)
        ax.grid(alpha=.25)
    axes[0].axhline(0, color='gray', linewidth=1)
    axes[1].set_yscale('symlog', linthresh=.01)
    axes[2].set_ylim(0, 1)
    axes[-1].set_xticks(range(25))
    axes[-1].set_xlabel('Simulation hour')
    fig.suptitle(f"Meadow   •   {title}   •   {rows[0]['meter']} exposure")
    fig.savefig(folder / (title + '.png'), dpi=140)
    plt.close(fig)


def main():
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument('folder', type=Path)
    args.add_argument('--plot', action='store_true', help='Save a chart per camera and season (requires matplotlib)')
    options = args.parse_args()
    directory = options.folder
    shots = json.loads((directory / 'lighting.json').read_text())
    reports = defaultdict(list)
    for index, shot in enumerate(shots):
        row = measure(directory, shot)
        if index == 0:
            table = csv.DictWriter(sys.stdout, fieldnames=row.keys())
            table.writeheader()
        table.writerow(row)
        if options.plot and shot['name'].split('-')[0] in ['wide', 'wood', 'bank'] and shot['name'].count('-') == 2:
            reports[shot['name'].rsplit('-', 1)[0]].append(row)
    for title, rows in reports.items():
        plot(directory, title, rows)


if __name__ == '__main__':
    main()
