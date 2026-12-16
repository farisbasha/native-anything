import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { DEFAULT_THRESHOLDS, judge } from '../src/core/scoring.js';
import { createImage, fillRect } from '../src/core/util/png.js';
import { comparePngs } from '../src/modes/app/comparators/pixel.js';

const opts = { scale: 3, topMaskPt: 10, bottomMaskPt: 5, flats: ['#FFFFFF', '#F0F0F3'] };
const page = (bg: [number, number, number], textX = 30) => {
  const img = createImage(90, 180);
  fillRect(img, 0, 0, 90, 180, bg);
  fillRect(img, textX, 60, 24, 9, [0, 0, 0]);
  return img;
};

describe('flat surface colour check', () => {
  it('identical pages have no surface difference', () => {
    const { result } = comparePngs(page([255, 255, 255]), page([255, 255, 255]), opts);
    assert.equal(result.surfaceClusterPx, 0);
  });

  it('a whole background 15 levels off is flagged and fails the judge, with a reason', () => {
    const { result } = comparePngs(page([255, 255, 255]), page([240, 240, 243]), opts);
    assert.ok(result.surfaceClusterPx > DEFAULT_THRESHOLDS.maxClusterPx, `${result.surfaceClusterPx}`);
    const v = judge(result, null, DEFAULT_THRESHOLDS);
    assert.notEqual(v.status, 'pass');
    assert.ok(v.reasons.some((r) => r.includes('flat surface')));
  });

  it('differences inside the flat tolerance (6 levels) stay invisible, by design', () => {
    const { result } = comparePngs(page([255, 255, 255]), page([250, 250, 252]), opts);
    assert.equal(result.surfaceClusterPx, 0);
  });

  it('a moved text block (edges, not flat surface) is not a surface difference', () => {
    const { result } = comparePngs(page([255, 255, 255], 30), page([255, 255, 255], 36), opts);
    assert.equal(result.surfaceClusterPx, 0);
  });

  it('old records without the field are treated as 0', () => {
    const { result } = comparePngs(page([255, 255, 255]), page([255, 255, 255]), opts);
    const old = { ...result } as Partial<typeof result>;
    delete old.surfaceClusterPx;
    assert.equal(judge(old as typeof result, null, DEFAULT_THRESHOLDS).status, 'candidate');
  });
});
