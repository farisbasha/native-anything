import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PNG } from 'pngjs';
import { comparePngs } from '../src/modes/app/comparators/pixel.js';

type Paint = (set: (x: number, y: number, rgb: [number, number, number]) => void) => void;

function shot(paint: Paint): PNG {
  const w = 120;
  const h = 200;
  const img = new PNG({ width: w, height: h });
  const set = (x: number, y: number, [r, g, b]: [number, number, number]) => {
    const i = (y * w + x) * 4;
    img.data[i] = r;
    img.data[i + 1] = g;
    img.data[i + 2] = b;
    img.data[i + 3] = 255;
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) set(x, y, [255, 255, 255]);
  paint(set);
  return img;
}

const bar =
  (x0: number, y0: number, x1: number, y1: number, c: [number, number, number]): Paint =>
  (set) => {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) set(x, y, c);
  };
const base = { scale: 1, topMaskPt: 0, bottomMaskPt: 0, flats: ['#FFFFFF'] };

describe('edge band (judge option, off by default)', () => {
  const a = shot(bar(20, 50, 100, 54, [0, 0, 0]));
  // the same stroke one pixel taller on both sides: an edge-only difference
  const heavier = shot(bar(20, 49, 100, 55, [0, 0, 0]));
  const recoloured = shot(bar(20, 50, 100, 54, [200, 0, 0]));
  const missing = shot(() => {});
  const shifted3 = shot(bar(20, 53, 100, 57, [0, 0, 0]));

  it('is off by default: scores equal an explicit band of 0', () => {
    const x = comparePngs(a, heavier, base).result;
    const y = comparePngs(a, heavier, { ...base, edgeBandPx: 0 }).result;
    assert.equal(x.inkMatch, y.inkMatch);
    assert.ok(x.diffPx > 0);
  });

  it('excuses a stroke that is one pixel heavier, and nothing more', () => {
    const off = comparePngs(a, heavier, base).result;
    const on = comparePngs(a, heavier, { ...base, edgeBandPx: 1 }).result;
    assert.ok(on.diffPx < off.diffPx);
    assert.ok(on.inkMatch > off.inkMatch);
  });

  it('still counts a recoloured, a missing and a 3 px shifted element', () => {
    for (const b of [recoloured, missing, shifted3]) {
      const off = comparePngs(a, b, base).result;
      const on = comparePngs(a, b, { ...base, edgeBandPx: 1 }).result;
      assert.ok(on.diffPx > 0, 'still a difference');
      assert.ok(on.diffPx >= off.diffPx * 0.5, `band 1 removed too much (${off.diffPx} -> ${on.diffPx})`);
    }
    assert.equal(
      comparePngs(a, recoloured, { ...base, edgeBandPx: 1 }).result.diffPx,
      comparePngs(a, recoloured, base).result.diffPx,
    );
    assert.equal(
      comparePngs(a, missing, { ...base, edgeBandPx: 1 }).result.diffPx,
      comparePngs(a, missing, base).result.diffPx,
    );
  });
});
