#!/usr/bin/env python3
"""Measures the shadow under each probe surface (lib/main.dart: white surfaces 160 x 56 pt at x 40, y 150 + 200 i, on white).

Usage: measure.py <capture.png> [scale=3]
For each elevation it reads the column through the middle of the surface below its bottom edge, turns the grey into shadow alpha
(white background, black shadow: alpha = 1 - value / 255) and fits one gaussian edge: alpha(y) = a * Phi((d - y) / s), y in pt below
the edge. Prints a, d (how far the shadow shape is moved down) and s (sigma), plus the raw column. Standard library + Pillow only."""
import math
import sys

from PIL import Image

ELEVATIONS = [2, 6, 12]


def phi(x):
    return 0.5 * (1 + math.erf(x / math.sqrt(2)))


def fit(ys, al):
    best = None
    for a100 in range(5, 41):
        a = a100 / 100
        for d10 in range(0, 400):
            d = d10 / 10
            for s10 in range(2, 300, 2):
                s = s10 / 10
                err = sum((a * phi((d - y) / s) - v) ** 2 for y, v in zip(ys, al))
                if best is None or err < best[0]:
                    best = (err, a, d, s)
    return best


def main():
    img = Image.open(sys.argv[1]).convert('L')
    scale = float(sys.argv[2]) if len(sys.argv) > 2 else 3.0
    x = round((40 + 80) * scale)
    for i, e in enumerate(ELEVATIONS):
        bottom = round((150 + 200 * i + 56) * scale)
        ys, al = [], []
        for dy in range(0, round(60 * scale)):
            v = img.getpixel((x, bottom + dy))
            ys.append(dy / scale)
            al.append(1 - v / 255)
        coarse = [(y, v) for y, v in zip(ys, al)][:: max(1, int(scale))]
        err, a, d, s = fit([y for y, _ in coarse], [v for _, v in coarse])
        print(f'elevation {e}: alpha {a:.2f}, offset {d:.1f} pt, sigma {s:.1f} pt (fit error {err:.4f})')
        print('  column (pt below the edge: alpha):', ' '.join(f'{y:.1f}:{v:.3f}' for y, v in coarse[:40]))


if __name__ == '__main__':
    main()
