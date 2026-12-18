import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { PNG } from 'pngjs';

import { compareTrees, toleranceFloor } from '../src/modes/app/structural/compare.js';
import { inkRects, sampleStyles } from '../src/modes/app/structural/sample.js';
import {
  type ElementTree,
  type ItemRole,
  TREE_SCHEMA,
  type TreeItem,
} from '../src/modes/app/structural/types.js';

function canvas(w: number, h: number, bg: [number, number, number]): PNG {
  const png = new PNG({ width: w, height: h });
  for (let i = 0; i < w * h; i++) {
    png.data[i * 4] = bg[0];
    png.data[i * 4 + 1] = bg[1];
    png.data[i * 4 + 2] = bg[2];
    png.data[i * 4 + 3] = 255;
  }
  return png;
}
function fill(png: PNG, x: number, y: number, w: number, h: number, c: [number, number, number]) {
  for (let yy = y; yy < y + h; yy++)
    for (let xx = x; xx < x + w; xx++) {
      const i = (yy * png.width + xx) * 4;
      png.data[i] = c[0];
      png.data[i + 1] = c[1];
      png.data[i + 2] = c[2];
    }
}
const item = (id: string, text: string, rect: TreeItem['rect'], extra: Partial<TreeItem> = {}): TreeItem => ({
  id,
  role: 'text' as ItemRole,
  name: '',
  text,
  rect,
  depth: 1,
  interactive: false,
  ...extra,
});
const tree = (items: TreeItem[], w = 100, h = 100): ElementTree => ({
  schema: TREE_SCHEMA,
  source: 'test',
  viewport: { w, h, scale: 1 },
  contentTop: 0,
  contentBottom: h,
  items,
});

describe('structural: ink boxes and colours from pixels', () => {
  it('ink box is the drawn text, not the layout box; text colour is read from dense ink', () => {
    const png = canvas(100, 60, [250, 250, 255]);
    fill(png, 12, 20, 30, 12, [20, 40, 80]); // the "text"
    const t = tree([item('a', 'Hi', { x: 0, y: 10, w: 100, h: 40 })], 100, 60); // stretched layout box
    const ink = inkRects(t, png);
    assert.deepEqual(ink.items[0].ink, { x: 12, y: 20, w: 30, h: 12 });
    assert.deepEqual(ink.items[0].rect, { x: 0, y: 10, w: 100, h: 40 }, 'layout rect is kept');
    const s = sampleStyles(ink, png);
    assert.equal(s.items[0].style?.fg, '#142850');
    assert.equal(s.items[0].style?.bg, '#fafaff');
  });

  it('mostly-glyph regions still find the background from the outer ring', () => {
    const png = canvas(60, 40, [255, 255, 255]);
    fill(png, 8, 8, 44, 24, [30, 30, 30]); // dense bold text
    const t = tree([item('a', 'BOLD', { x: 4, y: 4, w: 52, h: 32 })], 60, 40);
    const s = sampleStyles(inkRects(t, png), png);
    assert.equal(s.items[0].style?.fg, '#1e1e1e');
  });

  it('a rounded pill around the text is not counted as ink', () => {
    const png = canvas(80, 40, [240, 240, 240]);
    fill(png, 0, 0, 80, 40, [255, 255, 255]); // pill bg
    for (const [x, y] of [
      [0, 0],
      [79, 0],
      [0, 39],
      [79, 39],
    ])
      fill(png, x, y, 1, 1, [240, 240, 240]); // cut corners
    fill(png, 30, 15, 20, 10, [10, 10, 10]);
    const t = tree([item('a', 'X', { x: 0, y: 0, w: 80, h: 40 })], 80, 40);
    assert.deepEqual(inkRects(t, png).items[0].ink, { x: 30, y: 15, w: 20, h: 10 });
  });
});

describe('structural: position by anchor, symbols, thin glyphs', () => {
  const web = tree([item('a', 'Title text', { x: 12, y: 40, w: 200, h: 30 })], 360, 400);
  it('a string 6 % wider in another font keeps its left edge and passes', () => {
    const native = tree([item('a', 'Title text', { x: 12, y: 40, w: 212, h: 30 })], 360, 400);
    assert.equal(compareTrees(web, native).verdict, 'pass');
  });
  it('a 14 dp shift of the same text fails on every anchor', () => {
    const native = tree([item('a', 'Title text', { x: 26, y: 40, w: 200, h: 30 })], 360, 400);
    const r = compareTrees(web, native);
    assert.equal(r.verdict, 'fail');
    assert.ok(r.findings.some((f) => f.kind === 'position'));
  });
  it('a symbol-only icon glyph is not judged on ink size (fallback fonts differ) but still on position', () => {
    const w = tree([item('a', '↻', { x: 20, y: 20, w: 20, h: 24 })], 360, 400);
    const sameSpot = tree([item('a', '↻', { x: 22, y: 24, w: 16, h: 16 })], 360, 400);
    assert.equal(compareTrees(w, sameSpot).verdict, 'pass');
    const moved = tree([item('a', '↻', { x: 60, y: 90, w: 16, h: 16 })], 360, 400);
    assert.equal(compareTrees(w, moved).verdict, 'fail');
  });
  it('variation selectors and the comma React Native puts between child labels are not text differences', () => {
    const w = tree(
      [
        item(
          'a',
          '',
          { x: 12, y: 40, w: 300, h: 60 },
          { role: 'button', interactive: true, name: 'Daily 10 questions' },
        ),
      ],
      360,
      400,
    );
    const n = tree(
      [
        item(
          'a',
          '',
          { x: 12, y: 40, w: 300, h: 60 },
          { role: 'button', interactive: true, name: 'Daily, 10 questions' },
        ),
      ],
      360,
      400,
    );
    assert.equal(compareTrees(w, n).verdict, 'pass');
    const sun = compareTrees(
      tree([item('a', '☀', { x: 5, y: 5, w: 20, h: 20 })]),
      tree([item('a', '☀︎', { x: 5, y: 5, w: 20, h: 20 })]),
    );
    assert.equal(sun.verdict, 'pass');
  });
});

/**
 * #729: a web pair in `lines` mode keeps the declared colour of a text item and samples an interactive one (whose text box is not
 * measured). When only one side's element is interactive (an `onclick` attribute on the original, a React listener the tree cannot
 * see on the port), the same pixels were compared as declared on one side and sampled on the other. Now the pair is read the same
 * way: when either side is interactive, the ink sampled on both sides is compared.
 */
describe('structural: a text pair is read the same way on both sides (#729)', () => {
  const glyph = (png: PNG, c: [number, number, number]) => fill(png, 40, 20, 8, 12, c);
  const side = (interactive: boolean, declared: string): ElementTree => ({
    ...tree(
      [
        item(
          'p',
          '✏',
          { x: 37, y: 18, w: 14, h: 16 },
          { interactive, style: { fg: declared, bg: '#f9f9f9', source: 'css' } },
        ),
      ],
      100,
      60,
    ),
    source: 'web',
  });
  const sampled = (t: ElementTree, png: PNG) => sampleStyles(t, png, 1, { keepDeclaredText: true });
  // web pairs are judged at the same-browser floor (web-cli.ts)
  const cmp = (x: ElementTree, y: ElementTree) => compareTrees(x, y, { tolerances: toleranceFloor(x, y) });

  it('identical pixels pass when only the original is interactive', () => {
    const a = canvas(100, 60, [249, 249, 249]);
    glyph(a, [25, 25, 25]);
    const b = canvas(100, 60, [249, 249, 249]);
    glyph(b, [25, 25, 25]);
    const r = cmp(sampled(side(true, '#333333'), a), sampled(side(false, '#333333'), b));
    assert.equal(r.findings.filter((f) => f.kind === 'color').length, 0, JSON.stringify(r.findings));
  });

  it('a real colour difference on interactive text still fails', () => {
    const a = canvas(100, 60, [249, 249, 249]);
    glyph(a, [25, 25, 25]);
    const b = canvas(100, 60, [249, 249, 249]);
    glyph(b, [200, 30, 30]);
    const r = cmp(sampled(side(true, '#333333'), a), sampled(side(false, '#333333'), b));
    assert.ok(
      r.findings.some((f) => f.kind === 'color'),
      'the drawn colour differs',
    );
    const both = cmp(sampled(side(true, '#333333'), a), sampled(side(true, '#333333'), b));
    assert.ok(
      both.findings.some((f) => f.kind === 'color'),
      'both interactive, as before',
    );
  });

  it('a non-interactive pair still compares the declared colours', () => {
    const a = canvas(100, 60, [249, 249, 249]);
    glyph(a, [25, 25, 25]);
    const r = cmp(sampled(side(false, '#333333'), a), sampled(side(false, '#cc0000'), a));
    assert.ok(
      r.findings.some((f) => f.kind === 'color'),
      'declared colours differ',
    );
  });
});
