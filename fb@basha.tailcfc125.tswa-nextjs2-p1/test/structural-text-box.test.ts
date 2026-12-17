import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import { PNG } from 'pngjs';

import { findChrome, PROFILES, serveStatic, WebSession } from '../src/modes/app/drivers/web/capture.js';
import { rnTreeToTree } from '../src/modes/app/structural/adapters/rn-tree.js';
import { compareTrees, hiddenLabels } from '../src/modes/app/structural/compare.js';
import { inkRects, sampleStyles, textBoxMode } from '../src/modes/app/structural/sample.js';
import {
  type ElementTree,
  type ItemRole,
  TREE_SCHEMA,
  type TreeItem,
} from '../src/modes/app/structural/types.js';

const repo = path.resolve(import.meta.dirname, '../..');

const item = (id: string, text: string, rect: TreeItem['rect'], extra: Partial<TreeItem> = {}): TreeItem => ({
  id,
  role: 'text' as ItemRole,
  name: '',
  text,
  rect,
  depth: 1,
  interactive: false,
  style: { fg: '#222222', fontSize: 24, source: 'css' },
  ...extra,
});

function tree(items: TreeItem[], source: string, textBox?: 'lines', contentTop = 0): ElementTree {
  return {
    schema: TREE_SCHEMA,
    source,
    viewport: { w: 384, h: 762, scale: 2 },
    contentTop,
    contentBottom: 762,
    items,
    capabilities: { boxes: false, ...(textBox ? { textBox } : {}) },
  };
}

// The todomvc shape that failed the fourth sample: a padded row label. Its element box is 384 x 58.8 on the web; on the phone the
// React Native Text host reports 247 x 59 at another x (padding and stretch differ in kind), but the lines themselves are the same.
const rows = [
  ['Buy milk and eggs', 196, 246],
  ['Write the weekly report', 255.8, 290],
];
const web = tree(
  rows.map(([t, y, w], i) =>
    item(
      `n${i}`,
      t as string,
      { x: 0, y: y as number, w: 384, h: 58.8 },
      { textRect: { x: 60, y: (y as number) + 15, w: w as number, h: 28.8 } },
    ),
  ),
  'web',
  'lines',
);
const rn = tree(
  rows.map(([t, y, w], i) =>
    item(
      `n${i}`,
      t as string,
      { x: 20, y: (y as number) + 0.2 + 23, w: 247, h: 59 },
      { textRect: { x: 60.4, y: (y as number) + 15.2 + 23, w: (w as number) + 0.6, h: 28.8 } },
    ),
  ),
  'rn-tree',
  'lines',
  23,
);

describe('text frames: measured line boxes (capabilities.textBox)', () => {
  it('line boxes are compared as they are when both sides declare them', () => {
    assert.equal(textBoxMode(web, rn), 'lines');
    const r = compareTrees(web, rn);
    assert.equal(r.verdict, 'pass');
    assert.ok(r.worst.textSize < 0.01);
  });

  it('without line boxes the same two trees are judged on their element boxes and differ (the old gap)', () => {
    const r = compareTrees(web, rn, { textBox: 'ink' });
    assert.equal(r.verdict, 'fail');
    assert.ok(r.findings.some((f) => f.kind === 'size'));
  });

  it('one side that does not declare line boxes (uiautomator) means drawn ink for both', () => {
    const uia = { ...rn, source: 'android-uiautomator', capabilities: { boxes: false } };
    assert.equal(textBoxMode(web, uia), 'ink');
    assert.equal(textBoxMode(uia, web), 'ink');
    assert.equal(textBoxMode({ ...web, capabilities: undefined }, rn), 'ink');
  });

  it('an override forces either mode', () => {
    assert.equal(textBoxMode(web, rn, 'ink'), 'ink');
    assert.equal(textBoxMode(web, { ...rn, capabilities: undefined }, 'lines'), 'lines');
  });

  it('the in-app tree declares line boxes only when every text has one', () => {
    const node = (text: string, textRect?: { x: number; y: number; w: number; h: number }) => ({
      kind: 'text' as const,
      role: 'text',
      name: '',
      text,
      frame: { x: 0, y: 40, w: 384, h: 59 },
      ...(textRect ? { textRect } : {}),
      depth: 1,
      interactive: false,
      type: 'RCTText',
    });
    const dump = (nodes: ReturnType<typeof node>[]) => ({
      schema: 'rwa.rn-tree.v0',
      window: { w: 384, h: 800, scale: 2.8125, fontScale: 1 },
      root: { x: 0, y: 0, w: 384, h: 800 },
      nodes,
    });
    const o = { scale: 2.8125, screen: { w: 1080, h: 2408 }, statusBarDp: 23, navBarDp: 0 };
    const withRect = { x: 60, y: 55, w: 100, h: 29 };
    const all = rnTreeToTree(dump([node('One', withRect), node('Two', withRect)]), o);
    assert.equal(all.capabilities?.textBox, 'lines');
    assert.deepEqual(all.items[0].textRect, withRect);
    const some = rnTreeToTree(dump([node('One', withRect), node('Two')]), o);
    assert.equal(some.capabilities?.textBox, undefined);
    assert.equal(rnTreeToTree(dump([]), o).capabilities?.textBox, undefined);
  });

  it('a bigger text is still caught on line boxes (a taller line box)', () => {
    const big = clone(rn);
    big.items[0].textRect = { x: 60.4, y: 234, w: 246.6, h: 46 };
    big.items[0].rect.h *= 1.6;
    big.items[0].style = { fg: '#222222', fontSize: 38, source: 'css' };
    const r = compareTrees(web, big);
    assert.equal(r.verdict, 'fail');
    assert.ok(r.findings.some((f) => f.kind === 'size' || f.kind === 'type-scale'));
  });

  it('sampleStyles keeps a declared text colour and does not read the screenshot for it', () => {
    const png = new PNG({ width: 768, height: 1524 });
    png.data.fill(255);
    // a black stripe across the whole row: sampling would turn the text colour black
    for (let y = 400; y < 520; y++)
      for (let x = 0; x < 768; x++) png.data.fill(0, (y * 768 + x) * 4, (y * 768 + x) * 4 + 3);
    const kept = sampleStyles(web, png, 2, { keepDeclaredText: true });
    assert.equal(kept.items[0].style?.fg, '#222222');
    assert.equal(kept.items[0].style?.source, 'css');
    const sampled = sampleStyles(inkRects(web, png, 2), png, 2);
    assert.equal(sampled.items[0].style?.source, 'pixels');
  });
});

function clone<T>(x: T): T {
  return JSON.parse(JSON.stringify(x));
}

describe('visually hidden labels', () => {
  const hiddenWeb = (): ElementTree => {
    const t = clone(web);
    t.items.push(
      item(
        'f1',
        '',
        { x: 0, y: 130, w: 384, h: 65 },
        { role: 'textbox', name: 'New Todo Input', interactive: true },
      ),
      item('h1', 'New Todo Input', { x: 383, y: 129, w: 1, h: 1 }, { visuallyHidden: true }),
      item(
        'h2',
        'Toggle All Input',
        { x: 0, y: 131, w: 45, h: 65 },
        { visuallyHidden: true, style: { fontSize: 0 } },
      ),
    );
    return t;
  };
  const port = (names: string[]): ElementTree => {
    const t = clone(rn);
    // the field is a textbox; any other label sits on a view that is not a control (the original's toggle-all checkbox is invisible)
    for (const [i, n] of names.entries())
      t.items.push(
        item(
          `c${i}`,
          '',
          { x: 0, y: 130 + 23 + i * 70, w: 384, h: 65 },
          i === 0 ? { role: 'textbox', name: n, interactive: true } : { name: n },
        ),
      );
    return t;
  };

  it('are not visible text: no missing text when the port has no such Text', () => {
    const r = compareTrees(hiddenWeb(), port(['New Todo Input', 'Toggle All Input']));
    assert.equal(r.verdict, 'pass', JSON.stringify(r.findings));
    assert.equal(r.counts.missing, 0);
    assert.equal(r.counts.ref, 3, 'the two visible texts and the field count, the hidden labels do not');
  });

  it('are checked against accessibility labels: a missing label is a named finding with a fix', () => {
    const r = compareTrees(hiddenWeb(), port(['New Todo Input']));
    assert.equal(r.verdict, 'fail');
    const f = r.findings.find((x) => x.message.includes('Toggle All Input'));
    assert.ok(f);
    assert.equal(f.kind, 'missing');
    assert.match(f.message, /accessibility label/);
    assert.match(f.hint, /accessibilityLabel=/);
  });

  it('a port that draws the hidden text as visible text is not an accessibility label', () => {
    const t = port(['New Todo Input']);
    t.items.push(item('v', 'Toggle All Input', { x: 0, y: 300, w: 100, h: 20 }));
    const r = compareTrees(hiddenWeb(), t);
    assert.ok(r.findings.some((f) => f.kind === 'missing' && /accessibility label/.test(f.message)));
    assert.ok(r.findings.some((f) => f.kind === 'extra'));
  });

  it('hiddenLabels lists them once and honours the ignore list', () => {
    const t = hiddenWeb();
    t.items.push(item('h3', 'New Todo Input', { x: 5, y: 5, w: 1, h: 1 }, { visuallyHidden: true }));
    assert.deepEqual(hiddenLabels(t), ['New Todo Input', 'Toggle All Input']);
    assert.deepEqual(hiddenLabels(t, ['Toggle All Input']), ['New Todo Input']);
  });

  it('hidden text in the port is not an extra text either', () => {
    const t = port(['New Todo Input', 'Toggle All Input']);
    t.items.push(item('x', 'Skip to content', { x: 0, y: 0, w: 1, h: 1 }, { visuallyHidden: true }));
    assert.equal(compareTrees(hiddenWeb(), t).counts.extra, 0);
  });
});

const chrome = (() => {
  try {
    return findChrome();
  } catch {
    return null;
  }
})();

describe('web driver marks screen-reader-only content', {
  skip: chrome ? false : 'Chrome not installed',
}, () => {
  it('sr-only, clip-path, off-screen and font-size 0 are visuallyHidden; visible text is not', async () => {
    const srv = await serveStatic(path.join(repo, 'test/fixtures/web'));
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-srtest-'));
    try {
      const s = await WebSession.open({ profile: PROFILES['galaxy-a22-5g'] });
      try {
        await s.goto(`${srv.url}/sr-only.html`);
        const t = await s.capture(path.join(out, 'a'));
        assert.equal(t.capabilities?.textBox, 'lines');
        const flag = (txt: string) =>
          t.items.find((i) => i.text === txt || i.name === txt)?.visuallyHidden === true;
        for (const txt of [
          'Search field',
          'Clipped path text',
          'Off screen text',
          'Zero size label',
          'Nested hidden',
        ])
          assert.ok(flag(txt), `${txt} is visuallyHidden`);
        for (const txt of ['Visible title', 'Visible paragraph', 'Last visible']) {
          const it = t.items.find((i) => i.text === txt);
          assert.ok(it, `${txt} is listed`);
          assert.ok(!it.visuallyHidden, `${txt} is not hidden`);
        }
        // the labelled input keeps its name; the sr-only label text never counts as visible text of the page
        assert.equal(t.items.find((i) => i.role === 'textbox')?.name, 'Search field');
        assert.deepEqual(hiddenLabels(t).sort(), [
          'Clipped path text',
          'Nested hidden',
          'Off screen text',
          'Search field',
          'Zero size label',
        ]);
      } finally {
        await s.close();
      }
    } finally {
      await srv.close();
      fs.rmSync(out, { recursive: true, force: true });
    }
  });
});

describe('web driver reports line boxes', { skip: chrome ? false : 'Chrome not installed' }, () => {
  it('textRect is the text itself: no padding, no child control, widened to the line height, inline children included', async () => {
    const srv = await serveStatic(path.join(repo, 'test/fixtures/web'));
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-runtest-'));
    try {
      const s = await WebSession.open({ profile: PROFILES['galaxy-a22-5g'] });
      try {
        await s.goto(`${srv.url}/text-runs.html`);
        const t = await s.capture(path.join(out, 'a'));
        const by = (txt: string) => t.items.find((i) => i.text.startsWith(txt));
        const padded = by('A padded paragraph');
        assert.ok(padded?.textRect);
        // the element is the full row with padding; the lines start at the padding and cover the bold run too
        assert.equal(Math.round(padded.rect.w), 384);
        assert.ok(Math.abs(padded.textRect.x - 60) < 1, `x ${padded.textRect.x}`);
        assert.ok(padded.textRect.w > 200 && padded.textRect.w < 324 + 1, `w ${padded.textRect.w}`);
        assert.ok(
          Math.abs(padded.textRect.h - 24) < 0.6 || Math.abs(padded.textRect.h - 48) < 0.6,
          `h ${padded.textRect.h} is whole 24 px line boxes`,
        );
        const label = by('Name');
        assert.ok(label?.textRect);
        assert.ok(label.rect.h > 40, 'the label element holds the input');
        assert.ok(
          Math.abs(label.textRect.h - 20) < 0.6,
          `label text is one 20 px line, not ${label.textRect.h}`,
        );
        assert.ok(label.textRect.w < 60, `label text is narrow, ${label.textRect.w}`);
        const centred = by('Centred');
        assert.ok(
          centred?.textRect && centred.textRect.w < 100 && centred.textRect.x > 140,
          'centred text keeps its own x',
        );
        const h1 = by('Big title');
        assert.ok(
          h1?.textRect && Math.abs(h1.textRect.h - 24) < 0.6,
          'line-height 24 px, not the 37 px content area',
        );
      } finally {
        await s.close();
      }
    } finally {
      await srv.close();
      fs.rmSync(out, { recursive: true, force: true });
    }
  });
});

describe('styled runs with characters outside the BMP', () => {
  const rect = { x: 20, y: 100, w: 200, h: 24 };
  const label = '\u{1F3CB}\uFE0F Gymlog';
  const web = () =>
    tree(
      [item('t', label, rect, { style: { fg: '#222222', fontSize: 24, fontWeight: 700, source: 'css' } })],
      'web',
    );
  const port = (weight: number) =>
    tree([item('t', label, rect, { spans: [{ text: label, fontWeight: weight }] })], 'rn-tree');

  it('compares a bold emoji heading without crashing', () => {
    const r = compareTrees(web(), port(700));
    assert.equal(r.findings.filter((f) => f.kind === 'span').length, 0);
  });

  it('still reports a run whose weight differs', () => {
    const r = compareTrees(web(), port(400));
    const spans = r.findings.filter((f) => f.kind === 'span');
    assert.equal(spans.length, 1);
    assert.match(spans[0].message, /Gymlog/);
  });
});
