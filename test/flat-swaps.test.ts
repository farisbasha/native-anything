import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PNG } from 'pngjs';
import { comparePngs } from '../src/modes/app/comparators/pixel.js';

type RGB = [number, number, number];

/** A page (`bg`) with a card (`card`) from row `top` to row `bottom` and a short black text stroke inside it. */
function page(bg: RGB, card: RGB, top: number, bottom: number): PNG {
  const w = 120;
  const h = 200;
  const img = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const inCard = y >= top && y < bottom && x >= 10 && x < 110;
      const ink = y >= 60 && y < 64 && x >= 20 && x < 60;
      const c: RGB = ink ? [0, 0, 0] : inCard ? card : bg;
      img.data[i] = c[0];
      img.data[i + 1] = c[1];
      img.data[i + 2] = c[2];
      img.data[i + 3] = 255;
    }
  return img;
}

const light = { bg: [255, 255, 255] as RGB, card: [240, 240, 243] as RGB, flats: ['#FFFFFF', '#F0F0F3'] };
const dark = { bg: [0, 0, 0] as RGB, card: [26, 27, 30] as RGB, flats: ['#000000', '#1A1B1E'] };
const opts = (flats: string[]) => ({ scale: 1, topMaskPt: 0, bottomMaskPt: 0, flats });

describe('flat swaps (judge option, off by default)', () => {
  it('without the option, the same 1 px card-edge shift counts in dark and not in light', () => {
    const l = comparePngs(
      page(light.bg, light.card, 40, 120),
      page(light.bg, light.card, 40, 119),
      opts(light.flats),
    );
    const d = comparePngs(
      page(dark.bg, dark.card, 40, 120),
      page(dark.bg, dark.card, 40, 119),
      opts(dark.flats),
    );
    assert.equal(l.result.diffPx, 0);
    assert.equal(d.result.diffPx, 100);
  });

  it('with the option, the shift counts the same in both modes', () => {
    for (const m of [light, dark]) {
      const r = comparePngs(page(m.bg, m.card, 40, 120), page(m.bg, m.card, 40, 119), {
        ...opts(m.flats),
        countFlatSwaps: true,
      });
      assert.equal(r.result.diffPx, 100);
    }
  });

  it('only adds counted pixels: identical captures stay at 0, and the off score is never lower', () => {
    const a = page(light.bg, light.card, 40, 120);
    assert.equal(comparePngs(a, a, { ...opts(light.flats), countFlatSwaps: true }).result.diffPx, 0);
    const b = page(dark.bg, dark.card, 41, 118);
    const da = page(dark.bg, dark.card, 40, 120);
    const off = comparePngs(da, b, opts(dark.flats)).result;
    const on = comparePngs(da, b, { ...opts(dark.flats), countFlatSwaps: true }).result;
    assert.ok(on.diffPx >= off.diffPx);
    assert.ok(on.inkMatch <= off.inkMatch);
  });

  it('ignores flats closer than the flat tolerance and pixels that are not a flat in both captures', () => {
    const near = comparePngs(
      page(light.bg, [252, 252, 252], 40, 120),
      page(light.bg, [252, 252, 252], 40, 119),
      {
        ...opts(['#FFFFFF', '#FCFCFC']),
        countFlatSwaps: true,
      },
    );
    assert.equal(near.result.diffPx, 0);
  });

  it('does not count a small difference across the border of two close flats (#F8FAFC and #FFFFFF overlap at +-6)', () => {
    const run = (x: RGB, y: RGB) =>
      comparePngs(page(x, x, 40, 120), page(y, y, 40, 120), {
        ...opts(['#F8FAFC', '#FFFFFF']),
        countFlatSwaps: true,
      }).result.diffPx;
    assert.equal(run([254, 254, 254], [255, 255, 255]), 0);
    assert.ok(run([248, 250, 252], [255, 255, 255]) > 0);
  });
});
