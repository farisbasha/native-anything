import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PNG } from 'pngjs';

import { DEFAULT_THRESHOLDS, judge } from '../src/core/scoring.js';
import type { Element, PixelResult } from '../src/core/types.js';
import { colourChanges, elementColours, leafElements } from '../src/modes/app/comparators/colour.js';

const W = 80;
const H = 40;
type Box = [number, number, number, number, [number, number, number]];
function img(boxes: Box[]): PNG {
  const p = new PNG({ width: W, height: H });
  p.data.fill(255);
  for (const [x, y, w, h, c] of boxes)
    for (let yy = y; yy < y + h; yy++)
      for (let xx = x; xx < x + w; xx++) {
        const i = (yy * W + xx) * 4;
        [p.data[i], p.data[i + 1], p.data[i + 2]] = c;
      }
  return p;
}
const el = (label: string, x: number, y: number, w: number, h: number): Element => ({ label, x, y, w, h });
const opts = { scale: 1, topMaskPt: 0, bottomMaskPt: 0, flats: ['#FFFFFF'] };
/** A "glyph": a 3 px stroke frame in colour c (real 14 dp strokes are 3 to 4 px), with a grey anti-aliased ring around it. */
const glyph = (x: number, y: number, c: [number, number, number], aa = 200): Box[] => [
  [x - 1, y - 1, 12, 14, [aa, aa, aa]],
  [x, y, 10, 12, c],
  [x + 3, y + 3, 4, 6, [255, 255, 255]],
];
const card = el('Card, T', 0, 0, 80, 40);
const letter = el('T', 20, 10, 14, 16);

describe("elementColours: the colour of each leaf element's ink", () => {
  it('keeps leaves only, never the card around them', () => {
    assert.deepEqual(
      leafElements([card, letter]).map((e) => e.label),
      ['T'],
    );
    // two boxes of the same size are both leaves
    assert.equal(leafElements([letter, { ...letter, label: 'T2' }]).length, 2);
  });

  it('finds a glyph painted in the muted grey instead of black (#469)', () => {
    const a = img(glyph(22, 12, [0, 0, 0]));
    const b = img(glyph(22, 12, [185, 187, 198]));
    const [c] = colourChanges(a, b, [card, letter], opts, 64);
    assert.equal(c.label, 'T');
    assert.equal(c.original, '#000000');
    assert.equal(c.port, '#B9BBC6');
    assert.equal(c.delta, 198);
  });

  it('ignores other anti-aliasing and a 1 px shift: the core colour stays', () => {
    const a = img(glyph(22, 12, [0, 0, 0], 200));
    const b = img(glyph(23, 12, [0, 0, 0], 120));
    assert.deepEqual(colourChanges(a, b, [letter], opts, 64), []);
    assert.equal(elementColours(a, b, [letter], opts)[0].delta, 0);
  });

  it('skips an element with no ink, and an element inside a masked band', () => {
    const a = img([]);
    assert.deepEqual(elementColours(a, a, [letter], opts), []);
    const g = img(glyph(22, 12, [0, 0, 0]));
    const r = img(glyph(22, 12, [255, 0, 0]));
    assert.deepEqual(colourChanges(g, r, [letter], { ...opts, topMaskPt: 30 }, 64), []);
  });

  it('a difference of the threshold itself is not a finding', () => {
    const a = img(glyph(22, 12, [0, 0, 0]));
    const b = img(glyph(22, 12, [64, 64, 64]));
    assert.deepEqual(colourChanges(a, b, [letter], opts, 64), []);
    assert.equal(colourChanges(a, img(glyph(22, 12, [65, 65, 65])), [letter], opts, 64).length, 1);
  });
});

describe('judge: an element in another colour stops a pass', () => {
  const pixel = {
    inkMatch: 99.4,
    largestClusterPx: 18,
    surfaceClusterPx: 0,
    clusters: [],
  } as unknown as PixelResult;
  const frames = {
    rnElements: 1,
    nativeElements: 1,
    matched: 1,
    missing: 0,
    withinPt: 1,
    textBox: 0,
    worstDeltaPt: 0,
    rows: [{ label: 'T', status: 'ok' as const, delta: 0, rn: letter, native: letter }],
    extra: [],
  };
  const change = { label: 'T', original: '#000000', port: '#B9BBC6', delta: 198 };

  it('passes without findings, is close with one, and names it', () => {
    assert.equal(judge(pixel, frames, DEFAULT_THRESHOLDS).status, 'pass');
    assert.equal(judge(pixel, frames, DEFAULT_THRESHOLDS, undefined, []).status, 'pass');
    const v = judge(pixel, frames, DEFAULT_THRESHOLDS, undefined, [change]);
    assert.equal(v.status, 'close');
    assert.equal(
      v.reasons.at(-1),
      'ink colour differs in 1 element(s) by more than 64 levels: "T" #000000 in the original, #B9BBC6 in the port',
    );
  });

  it('says "not found" when the port shows background where the ink was', () => {
    const v = judge(pixel, frames, DEFAULT_THRESHOLDS, undefined, [
      { ...change, port: '#FFFFFF', delta: 255, inkGone: true },
    ]);
    assert.match(
      v.reasons.at(-1) ?? '',
      /"T" #000000 in the original, not found in the port \(background there/,
    );
    const a = img(glyph(22, 12, [0, 0, 0]));
    assert.equal(elementColours(a, img([]), [letter], opts)[0].inkGone, true);
    assert.equal(
      elementColours(a, img(glyph(22, 12, [185, 187, 198])), [letter], opts)[0].inkGone,
      undefined,
    );
  });

  it('is no candidate either when frames were not read', () => {
    assert.equal(judge(pixel, null, DEFAULT_THRESHOLDS, undefined, [change]).status, 'close');
  });
});

describe('elementColours: within the frame tolerance', () => {
  // at 3 px per pt: the box [7,3 5x6] pt is [21,9 15x18] px, around the glyph at 22,12
  const small = el('T', 7, 3, 5, 6);
  it('finds the same glyph 5 px away (under 2 pt at 3 px per pt): no change', () => {
    const a = img(glyph(22, 12, [0, 0, 0]));
    const b = img(glyph(27, 12, [0, 0, 0]));
    assert.equal(elementColours(a, b, [small], { ...opts, scale: 3 }, 2)[0].delta, 0);
    // beyond the tolerance (6 px) plus the 1 px reach it cannot be matched
    assert.ok(
      elementColours(a, img(glyph(45, 12, [0, 0, 0])), [small], { ...opts, scale: 3 }, 2)[0].delta > 64,
    );
  });
  it('a recoloured glyph stays a change at any offset', () => {
    const a = img(glyph(22, 12, [0, 0, 0]));
    const b = img(glyph(27, 12, [185, 187, 198]));
    assert.equal(colourChanges(a, b, [small], { ...opts, scale: 3 }, 64, 2)[0]?.delta, 198);
  });
});
