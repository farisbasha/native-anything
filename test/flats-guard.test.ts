import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PNG } from 'pngjs';
import { parseConfig } from '../src/core/config.js';
import { DEFAULT_THRESHOLDS, judge } from '../src/core/scoring.js';
import { buildIgnoreMask, comparePngs, flatsMismatch } from '../src/modes/app/comparators/pixel.js';
import { flatsAppearanceWarnings, variantConfig, variantsOf } from '../src/modes/app/matrix/run.js';

// The flats guard (docs/trust/ink-consistency.md, fix A): declared flats that match no dominant colour of either
// capture are a config error. It fired on exactly the five screens of the hosted dark SwiftUI run 49833826615, which
// was judged with the light flats.
type RGB = [number, number, number];

function page(bg: RGB, card: RGB): PNG {
  const w = 120;
  const h = 200;
  const img = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const inCard = y >= 40 && y < 120 && x >= 10 && x < 110;
      const ink = y >= 60 && y < 64 && x >= 20 && x < 60;
      const c: RGB = ink ? [128, 64, 200] : inCard ? card : bg;
      img.data.set([...c, 255], i);
    }
  return img;
}

const LIGHT = ['#FFFFFF', '#F0F0F3', '#E0E1E6'];
const DARK = ['#000000', '#1A1B1E', '#2E3135'];
const darkPage = () => page([0, 0, 0], [26, 27, 30]);
const lightPage = () => page([255, 255, 255], [240, 240, 243]);
const opts = (flats: string[] | 'auto') => ({ scale: 1, topMaskPt: 0, bottomMaskPt: 0, flats });
const frames = null;

describe('flats guard', () => {
  it('dark captures judged with the light flats: config error, even when the captures are identical', () => {
    const { result } = comparePngs(darkPage(), darkPage(), opts(LIGHT));
    assert.equal(result.flatsMismatch, true);
    assert.deepEqual(result.dominantColors, ['#000000', '#1A1B1E']);
    assert.equal(result.inkMatch, 100);
    const v = judge(result, frames, DEFAULT_THRESHOLDS);
    assert.equal(v.status, 'fail');
    assert.match(v.reasons[0], /^config error: none of the declared flats \(#FFFFFF, #F0F0F3, #E0E1E6\)/);
  });

  it('the matching flats: no guard field at all, so older records read the same', () => {
    for (const [img, flats] of [
      [darkPage, DARK],
      [lightPage, LIGHT],
    ] as const) {
      const { result } = comparePngs(img(), img(), opts(flats));
      assert.equal('flatsMismatch' in result, false);
      assert.equal('dominantColors' in result, false);
    }
  });

  it('one declared flat within the flat tolerance of one dominant colour of either capture is enough', () => {
    // #050505 is within 6 of #000000; only the port is dark here, the original light.
    const r = flatsMismatch(lightPage(), darkPage(), buildIgnoreMask(120, 200, opts([])), [
      '#123456',
      '#050505',
    ]);
    assert.equal(r.mismatch, false);
    const far = flatsMismatch(lightPage(), darkPage(), buildIgnoreMask(120, 200, opts([])), ['#070707']);
    assert.equal(far.mismatch, true);
  });

  it('no dominant colour in either capture: still a config error, with a message that says so', () => {
    // a gradient page: no exact colour covers 10 %
    const grad = () => {
      const img = new PNG({ width: 120, height: 200 });
      for (let p = 0; p < 120 * 200; p++) img.data.set([p % 256, (p >> 8) % 256, 128, 255], p * 4);
      return img;
    };
    const { result } = comparePngs(grad(), grad(), opts(LIGHT));
    assert.equal(result.flatsMismatch, true);
    assert.deepEqual(result.dominantColors, []);
    const v = judge(result, frames, DEFAULT_THRESHOLDS);
    assert.equal(v.status, 'fail');
    assert.match(v.reasons[0], /no colour covers 10 % or more of either capture/);
  });

  it('`auto` and an empty list are never a mismatch', () => {
    for (const flats of ['auto', []] as const) {
      const { result } = comparePngs(darkPage(), darkPage(), opts(flats as string[] | 'auto'));
      assert.equal(result.flatsMismatch, undefined);
    }
  });

  it('stricter only: the guard never turns a failing screen into a pass', () => {
    const { result } = comparePngs(darkPage(), lightPage(), opts(LIGHT));
    assert.equal(result.flatsMismatch, undefined); // the light original has #FFFFFF
    const v = judge({ ...result, flatsMismatch: true }, frames, DEFAULT_THRESHOLDS);
    assert.equal(v.status, 'fail');
  });
});

describe('appearance matrix and declared flats', () => {
  const cfg = parseConfig(
    {
      appearance: 'light',
      flats: LIGHT,
      original: { bundleId: 'a', scheme: 's' },
      native: { bundleId: 'b', app: 'x.app' },
      screens: [{ name: 'today', route: '/' }],
      matrix: { appearance: ['light', 'dark'], fontScale: [1, 2] },
    },
    '/tmp/proj',
  );

  it('a dark variant keeps the light flats, so the guard fails its screens', () => {
    const dark = variantsOf(cfg).find((v) => v.appearance === 'dark');
    assert.ok(dark);
    const vc = variantConfig(cfg, dark);
    assert.deepEqual(vc.flats, LIGHT);
    const { result } = comparePngs(darkPage(), darkPage(), opts(vc.flats as string[]));
    assert.equal(judge(result, frames, DEFAULT_THRESHOLDS).status, 'fail');
  });

  it('`rwa matrix` warns for each variant in another appearance than the config, and only when flats are declared', () => {
    const w = flatsAppearanceWarnings(cfg, variantsOf(cfg));
    assert.equal(w.length, 1);
    assert.match(w[0], /^dark-f1-en: the config's flats .* are its light surfaces/);
    assert.deepEqual(flatsAppearanceWarnings({ ...cfg, flats: 'auto' }, variantsOf(cfg)), []);
  });
});
