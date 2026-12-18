import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PNG } from 'pngjs';

import { judge, whereText } from '../src/core/scoring.js';
import type { DiffWhere, Element, PixelResult } from '../src/core/types.js';
import { buildIgnoreMask, comparePngs } from '../src/modes/app/comparators/pixel.js';
import { diffWhere, spotsIn } from '../src/modes/app/comparators/where.js';

const W = 60;
const H = 40;
/** A white W x H capture; `paint` draws filled boxes (px). */
function img(paint: [number, number, number, number, [number, number, number]][] = []): PNG {
  const p = new PNG({ width: W, height: H });
  p.data.fill(255);
  for (const [x, y, w, h, c] of paint)
    for (let yy = y; yy < y + h; yy++)
      for (let xx = x; xx < x + w; xx++) {
        const i = (yy * W + xx) * 4;
        p.data[i] = c[0];
        p.data[i + 1] = c[1];
        p.data[i + 2] = c[2];
      }
  return p;
}
const opts = { scale: 1, topMaskPt: 0, bottomMaskPt: 0, flats: ['#FFFFFF'] };
const el = (label: string, x: number, y: number, w: number, h: number): Element => ({ label, x, y, w, h });
const BLACK: [number, number, number] = [0, 0, 0];
const GREY: [number, number, number] = [150, 150, 150];

describe('diffWhere: which labelled element holds the counted diff', () => {
  // a card (container label) holding a title and a letter; the letter is recoloured in the port
  const card = el('Card, Title, T', 0, 0, 60, 40);
  const title = el('Title', 4, 4, 30, 10);
  const letter = el('T', 40, 20, 10, 10);
  const original = img([
    [6, 6, 20, 6, BLACK],
    [42, 22, 6, 6, BLACK],
  ]);
  const port = img([
    [6, 6, 20, 6, BLACK],
    [42, 22, 6, 6, GREY],
  ]);

  it('gives each counted pixel to the innermost element, not the card around it', () => {
    const { result, diff } = comparePngs(original, port, opts);
    const ignore = buildIgnoreMask(W, H, opts);
    const spots = spotsIn(diff, ignore, [card, title, letter], [], 1);
    assert.equal(spots[0].label, 'T');
    assert.equal(spots[0].share, 100);
    assert.ok(result.diffPx > 0);
  });

  it('names the label the port has in the same place when it differs', () => {
    const { diff } = comparePngs(original, port, opts);
    const ignore = buildIgnoreMask(W, H, opts);
    const spots = spotsIn(diff, ignore, [card, title, letter], [el('t', 40, 20, 10, 10)], 1);
    assert.equal(spots[0].label, 'T');
    assert.equal(spots[0].port, 't');
  });

  it('keeps elements under 10 % of the counted pixels out, at most 3 names', () => {
    const many = img([
      [0, 0, 10, 10, BLACK],
      [12, 0, 10, 10, BLACK],
      [24, 0, 10, 10, BLACK],
      [36, 0, 10, 10, BLACK],
      [48, 0, 3, 3, BLACK],
    ]);
    const { diff } = comparePngs(img(), many, opts);
    const ignore = buildIgnoreMask(W, H, opts);
    const els = [
      el('A', 0, 0, 10, 10),
      el('B', 12, 0, 10, 10),
      el('C', 24, 0, 10, 10),
      el('D', 36, 0, 10, 10),
      el('E', 48, 0, 3, 3),
    ];
    const spots = spotsIn(diff, ignore, els, [], 1);
    assert.equal(spots.length, 3);
    assert.ok(spots.every((s) => s.share >= 10));
    assert.ok(!spots.some((s) => s.label === 'E'));
  });

  it("marks pixels inside a port-only element as the port's", () => {
    const { diff } = comparePngs(img(), img([[10, 20, 8, 8, BLACK]]), opts);
    const ignore = buildIgnoreMask(W, H, opts);
    const spots = spotsIn(diff, ignore, [title], [el('Extra', 10, 20, 8, 8)], 1);
    assert.deepEqual(spots, [{ label: 'Extra', share: 100, side: 'port' }]);
  });

  it('only looks at the failed checks and leaves a passing screen alone', () => {
    const a = img([[6, 6, 20, 6, BLACK]]);
    const { result, diff } = comparePngs(a, a, opts);
    const w = diffWhere(
      { a, b: a, diff, pixel: result, opts, original: [title], port: [title] },
      {
        inkMatch: 98.5,
        maxClusterPx: 150,
      },
    );
    assert.deepEqual(w, {});
  });

  it('names the element under a recoloured flat surface', () => {
    // a chip: 20x12 flat fill, the port's a darker grey; both uniform around most pixels
    const a = img([[20, 10, 24, 16, [230, 230, 235]]]);
    const b = img([[20, 10, 24, 16, [200, 200, 210]]]);
    const { result, diff } = comparePngs(a, b, { ...opts, flats: ['#FFFFFF', '#E6E6EB'] });
    assert.ok(result.surfaceClusterPx > 0);
    const w = diffWhere(
      {
        a,
        b,
        diff,
        pixel: result,
        opts: { ...opts, flats: ['#FFFFFF', '#E6E6EB'] },
        original: [el('Edit', 20, 10, 24, 16)],
        port: [],
      },
      { inkMatch: 98.5, maxClusterPx: 0 },
    );
    assert.equal(w.surface?.[0].label, 'Edit');
    assert.equal(w.surface?.[0].share, 100);
  });

  it('gives the surface share by differing pixels, not by the area of the box', () => {
    // the recoloured chip sits inside a large card whose own pixels did not change
    const a = img([[20, 10, 24, 16, [230, 230, 235]]]);
    const b = img([[20, 10, 24, 16, [200, 200, 210]]]);
    const o = { ...opts, flats: ['#FFFFFF', '#E6E6EB'] };
    const { result, diff } = comparePngs(a, b, o);
    const w = diffWhere(
      {
        a,
        b,
        diff,
        pixel: result,
        opts: o,
        original: [el('Card', 0, 0, 60, 40), el('Edit', 20, 10, 24, 16), el('Other', 0, 0, 10, 10)],
        port: [],
      },
      { inkMatch: 0, maxClusterPx: 0 },
    );
    assert.deepEqual(w.surface, [{ label: 'Edit', share: 100 }]);
  });
});

describe('judge: reasons name the element, the verdict stays the same', () => {
  const t = {
    inkMatch: 98.5,
    framePt: 2,
    maxClusterPx: 150,
    closeInkMatch: 96.5,
    closeFrameShare: 0.8,
    textColourDelta: 64,
  };
  const pixel = {
    inkMatch: 98.2,
    largestClusterPx: 200,
    surfaceClusterPx: 300,
    clusters: [{ x: 1, y: 2, w: 3, h: 4, pixels: 200 }],
  } as unknown as PixelResult;
  const where: DiffWhere = {
    ink: [
      { label: 'Today', share: 71 },
      { label: 'THU, 17 DECEMBER', share: 12 },
    ],
    cluster: [{ label: 'Daily progress', share: 90, port: 'Daily Progress' }],
    surface: [],
  };

  it('appends the names to the ink, cluster and surface lines', () => {
    const v = judge(pixel, null, t, where);
    assert.equal(
      v.reasons[0],
      'ink match 98.2% < 98.5%, mostly in "Today" (71 %), "THU, 17 DECEMBER" (12 %)',
    );
    assert.equal(
      v.reasons[1],
      'largest diff cluster 200 px² > 150 px² at [1,2 3x4] px, mostly in "Daily progress" (90 %, the port has "Daily Progress" there)',
    );
    assert.match(v.reasons[2], /tolerance, no labelled element holds 10 % of it$/);
  });

  it('gives the same status with and without names, and the old lines without them', () => {
    const named = judge(pixel, null, t, where);
    const plain = judge(pixel, null, t);
    assert.equal(named.status, plain.status);
    assert.equal(named.reasons.length, plain.reasons.length);
    assert.equal(plain.reasons[0], 'ink match 98.2% < 98.5%');
    for (let i = 0; i < plain.reasons.length; i++) assert.ok(named.reasons[i].startsWith(plain.reasons[i]));
  });

  it('formats a port-only element and a long label', () => {
    assert.equal(
      whereText([{ label: 'Extra', share: 100, side: 'port' }]),
      ', mostly in "Extra" (100 %, only in the port)',
    );
    assert.match(whereText([{ label: 'x'.repeat(60), share: 50 }]), /"x{40}…" \(50 %\)$/);
  });
});

describe('spotsIn: one name per label', () => {
  it('adds up two boxes with the same label (a button and its text)', () => {
    const W2 = 60;
    const a = new PNG({ width: W2, height: 40 });
    a.data.fill(255);
    const b = new PNG({ width: W2, height: 40 });
    b.data.fill(255);
    for (let y = 10; y < 20; y++) for (let x = 10; x < 30; x++) b.data[(y * W2 + x) * 4] = 0;
    const o = { scale: 1, topMaskPt: 0, bottomMaskPt: 0, flats: ['#FFFFFF'] };
    const { diff } = comparePngs(a, b, o);
    const spots = spotsIn(
      diff,
      buildIgnoreMask(W2, 40, o),
      [el('Edit', 10, 10, 20, 10), el('Edit', 15, 12, 10, 6)],
      [],
      1,
    );
    assert.deepEqual(spots, [{ label: 'Edit', share: 100 }]);
  });
});
