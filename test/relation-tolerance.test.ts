import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { compareTrees } from '../src/modes/app/structural/compare.js';
import type { ElementTree, Rect, TreeItem } from '../src/modes/app/structural/types.js';

/**
 * A row or column relation is a fault only when the two items moved relative to each other by more than the position tolerance (8 dp).
 * Eleventh sample, reports (run 50406888222): "Total Income" (a 16 dp line, its centre 10.5 dp below an icon-rail link's in the original,
 * 7.1 dp in the port) crossed the "same row" threshold of half the smaller height (8 dp) by a 3.4 dp shift that the position check accepts
 * (worst 3.2 dp): a `relation` finding with nothing out of place. The frames below are the run's, the port's moved by its 24 dp inset.
 */
const fr = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });
let n = 0;
const item = (over: Partial<TreeItem>): TreeItem => ({
  id: `i${n++}`,
  role: 'text',
  name: '',
  text: '',
  rect: fr(0, 0, 1, 1),
  depth: 1,
  interactive: false,
  ...over,
});
const tree = (source: 'web' | 'rn-tree', items: TreeItem[]): ElementTree => ({
  schema: 'rwa.element-tree.v0',
  source,
  viewport: { w: 384, h: 808, scale: 2.8125 },
  contentTop: 0,
  contentBottom: 808,
  capabilities: { textBox: 'lines' },
  items,
});
const line = (text: string, rect: Rect, line: Rect = rect) => item({ text, rect, textRect: line });
const link = (y: number) =>
  item({ role: 'link', name: 'Reports', interactive: true, rect: fr(8, y, 48, 45) });

const web = tree('web', [
  line('Showing 6 matching transactions', fr(96, 396, 257, 15), fr(96, 396, 192, 15)),
  link(458),
  line('Total Income', fr(95, 471, 259, 40), fr(95, 483, 79.8, 16)),
]);

describe('relation findings respect the position tolerance', () => {
  it('a 3.4 dp relative shift across the same-row threshold is not a relation fault (eleventh sample, reports)', () => {
    const port = tree('rn-tree', [
      line('Showing 6 matching transactions', fr(96, 392.7, 257.1, 15.3), fr(96, 392.7, 193.4, 15.3)),
      link(458.1),
      line('Total Income', fr(95.3, 479.8, 81.1, 16), fr(95.3, 479.8, 80.8, 16)),
    ]);
    const r = compareTrees(web, port);
    assert.deepEqual(
      r.findings.filter((f) => f.kind === 'relation').map((f) => f.message),
      [],
    );
  });

  it('two texts side by side that become a column (12 dp line, 30 dp lower) are still a relation fault', () => {
    const row = (y2: number, x2: number) => [
      line('Amount', fr(20, 300, 60, 12)),
      line('Due date', fr(x2, y2, 60, 12)),
    ];
    const r = compareTrees(tree('web', row(300, 200)), tree('rn-tree', row(330, 20)));
    assert.ok(
      r.findings.some((f) => f.kind === 'relation'),
      JSON.stringify(r.findings.map((f) => f.message)),
    );
  });
});
