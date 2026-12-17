import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { compareTrees, normalise } from '../src/modes/app/structural/compare.js';
import {
  type ElementTree,
  type ItemRole,
  type Rect,
  TREE_SCHEMA,
  type TreeItem,
} from '../src/modes/app/structural/types.js';

/**
 * Texts of one row are joined into one visual run when they touch (`coalesce`). Whether they touch must be measured on the
 * same frame on both sides: the text's own frame (its line box, or its ink), never an element box that includes padding on
 * one side only. Seventh sample (Taskify, run 50015560229): two badges 6 dp apart as padded web boxes, 26 dp apart as text,
 * were joined on the web side only.
 */

const item = (id: string, text: string, rect: Rect, extra: Partial<TreeItem> = {}): TreeItem => ({
  id,
  role: 'text' as ItemRole,
  name: '',
  text,
  rect,
  depth: 1,
  interactive: false,
  style: { fg: '#1c1f23', fontSize: 12, source: 'css' },
  ...extra,
});
const tree = (items: TreeItem[], source: 'web' | 'rn-tree'): ElementTree => ({
  schema: TREE_SCHEMA,
  source,
  viewport: { w: 384, h: 762, scale: 2 },
  contentTop: 0,
  contentBottom: 762,
  items,
  capabilities: source === 'web' ? { textBox: 'lines' } : { textBox: 'lines', spans: true, roleGroups: [] },
});

/** A web badge: a padded element box (10 dp left and right, 4 dp top and bottom) around its text line. */
const badge = (id: string, text: string, x: number, w: number, y = 200): TreeItem =>
  item(id, text, { x: x - 10, y: y - 4, w: w + 20, h: 24 }, { textRect: { x, y, w, h: 16 } });
/** A port text: React Native measures the text line itself (the padding is on the view around it). */
const line = (id: string, text: string, x: number, w: number, y = 200): TreeItem =>
  item(id, text, { x, y, w, h: 16 }, { textRect: { x, y, w, h: 16 } });

// Measured on the seventh sample's dashboard-scrolled state: "High" box 33..79.6, text 43..69.6; "To Do" 6 dp to the right.
const WEB_BADGES = () => tree([badge('w1', 'High', 43, 26.6), badge('w2', 'To Do', 95.6, 32)], 'web');

describe('text runs: the gap between neighbours is measured on the text frame on both sides', () => {
  it('two padded web badges and two bare port texts at the same text positions: two texts on each side, pass', () => {
    const web = WEB_BADGES();
    const port = tree([line('p1', 'High', 43, 27), line('p2', 'To Do', 95.6, 32)], 'rn-tree');
    assert.deepEqual(
      normalise(web, [], undefined, true, true).map((n) => n.label),
      ['High', 'To Do'],
    );
    assert.deepEqual(
      normalise(port, [], undefined, true, true).map((n) => n.label),
      ['High', 'To Do'],
    );
    const r = compareTrees(web, port);
    assert.equal(r.verdict, 'pass', JSON.stringify(r.findings));
    assert.equal(r.counts.matched, 2);
  });

  it('texts that touch as drawn are still one run on both sides', () => {
    // one string split over two inline elements on the web (no padding), one Text in the port
    const web = tree(
      [
        item('w1', '12', { x: 40, y: 100, w: 18, h: 20 }, { textRect: { x: 40, y: 100, w: 18, h: 20 } }),
        item('w2', '+ 7', { x: 58, y: 100, w: 30, h: 20 }, { textRect: { x: 58, y: 100, w: 30, h: 20 } }),
      ],
      'web',
    );
    const port = tree([line('p1', '12+ 7', 40, 48, 100)], 'rn-tree');
    assert.deepEqual(
      normalise(web, [], undefined, true, true).map((n) => n.label),
      ['12+ 7'],
    );
    const r = compareTrees(web, port);
    assert.equal(r.verdict, 'pass', JSON.stringify(r.findings));
  });

  it('three touching parts on the web are one run, measured from the run so far, not from its first part', () => {
    const web = tree(
      [
        item('w1', 'Total', { x: 40, y: 100, w: 40, h: 20 }, { textRect: { x: 40, y: 100, w: 40, h: 20 } }),
        item('w2', '12', { x: 84, y: 100, w: 18, h: 20 }, { textRect: { x: 84, y: 100, w: 18, h: 20 } }),
        item('w3', 'items', { x: 106, y: 100, w: 40, h: 20 }, { textRect: { x: 106, y: 100, w: 40, h: 20 } }),
      ],
      'web',
    );
    // one run (texts are matched by their characters, without spaces)
    assert.deepEqual(
      normalise(web, [], undefined, true, true).map((n) => n.key),
      ['Total12items'],
    );
    const port = tree([line('p1', 'Total 12 items', 40, 106, 100)], 'rn-tree');
    const r = compareTrees(web, port);
    assert.equal(r.verdict, 'pass', JSON.stringify(r.findings));
  });

  it('a port that draws the two badges as one Text still fails', () => {
    const port = tree([line('p1', 'HighTo Do', 43, 60)], 'rn-tree');
    const r = compareTrees(WEB_BADGES(), port);
    assert.equal(r.verdict, 'fail');
    assert.ok(
      r.findings.some((f) => f.kind === 'missing' || f.kind === 'extra' || f.kind === 'text'),
      JSON.stringify(r.findings.map((f) => f.message)),
    );
  });

  it('a missing badge is still missing', () => {
    const port = tree([line('p1', 'High', 43, 27)], 'rn-tree');
    const r = compareTrees(WEB_BADGES(), port);
    assert.equal(r.verdict, 'fail');
    assert.ok(
      r.findings.some((f) => f.kind === 'missing' && /To Do/.test(f.message)),
      JSON.stringify(r.findings.map((f) => f.message)),
    );
  });

  it('ink frames (screenshot path): the gap is measured on the ink, not on the element box', () => {
    // element boxes touch (padding), the drawn ink is 26 dp apart: two texts; ink that touches: one run
    const apart = tree(
      [
        item('a', 'High', { x: 33, y: 196, w: 46.6, h: 24 }, { ink: { x: 43, y: 202, w: 26.6, h: 12 } }),
        item('b', 'To Do', { x: 79.6, y: 196, w: 52, h: 24 }, { ink: { x: 95.6, y: 202, w: 32, h: 12 } }),
      ],
      'web',
    );
    assert.deepEqual(
      normalise(apart, [], undefined, false, false).map((n) => n.label),
      ['High', 'To Do'],
    );
    const touching = tree(
      [
        item('a', '12', { x: 30, y: 96, w: 30, h: 28 }, { ink: { x: 40, y: 104, w: 18, h: 12 } }),
        item('b', '+7', { x: 60, y: 96, w: 30, h: 28 }, { ink: { x: 60, y: 104, w: 18, h: 12 } }),
      ],
      'web',
    );
    assert.deepEqual(
      normalise(touching, [], undefined, false, false).map((n) => n.label),
      ['12+7'],
    );
  });

  it('without a measured text frame the element box is used, as before', () => {
    const t = tree(
      [
        item('a', 'Left', { x: 20, y: 100, w: 40, h: 20 }),
        item('b', 'Right', { x: 62, y: 100, w: 40, h: 20 }),
      ],
      'web',
    );
    assert.deepEqual(
      normalise(t, [], undefined, false, false).map((n) => n.label),
      ['LeftRight'],
    );
  });
});
