import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import { findChrome, PROFILES, serveStatic, WebSession } from '../src/modes/app/drivers/web/capture.js';
import { compareTrees, normalise } from '../src/modes/app/structural/compare.js';
import {
  type ElementTree,
  type ItemRole,
  TREE_SCHEMA,
  type TreeItem,
} from '../src/modes/app/structural/types.js';

const repo = path.resolve(import.meta.dirname, '../..');

const chrome = (() => {
  try {
    return findChrome();
  } catch {
    return null;
  }
})();

describe('web driver: inline formatting contexts', { skip: chrome ? false : 'Chrome not installed' }, () => {
  it('sibling inline elements under a block are one text with spans; blocks, links and flex items are not', async () => {
    const srv = await serveStatic(path.join(repo, 'test/fixtures/web'));
    const out = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-inline-'));
    try {
      const s = await WebSession.open({ profile: PROFILES['galaxy-a22-5g'] });
      try {
        await s.goto(`${srv.url}/inline-runs.html`);
        const t = await s.capture(path.join(out, 'a'));
        const runs = t.items.filter((i) => i.inlineRun);
        const by = (txt: string) => t.items.find((i) => i.text === txt);

        // title + description, inline in one block: ONE text, bold run then grey run, the siblings fold into it
        const run = runs.find((i) => i.text.startsWith('Components, JSX and props'));
        assert.ok(run, 'the card text is an inline run');
        assert.equal(run.text, 'Components, JSX and props · Functions that return UI. Props in, markup out.');
        assert.equal(run.role, 'text');
        assert.equal(run.spans?.[0].text, 'Components, JSX and props');
        assert.ok((run.spans?.[0].fontWeight ?? 0) >= 600);
        assert.equal(run.spans?.at(-1)?.fg, '#6b7280');
        for (const sib of [
          by('Components, JSX and props'),
          by('· Functions that return UI. Props in, markup out.'),
        ]) {
          assert.equal(sib?.spanOf, run.id, `${sib?.text} folds into the run`);
        }
        // the run wraps: its text box is the union of the lines
        assert.ok(run.textRect && run.textRect.h > 40, `two lines, ${run.textRect?.h}`);

        // heading with two inline parts: the run is a heading text
        const h = runs.find((i) => i.text === 'Heading tail words');
        assert.equal(h?.role, 'heading');

        // links are controls of their own: never folded into a run
        assert.ok(!runs.some((i) => /Home/.test(i.text)));
        assert.equal(by('Home')?.spanOf, undefined);
        assert.equal(by('Records')?.spanOf, undefined);

        // block siblings stay two texts; flex items are blockified, so two texts; a lone inline element is no run
        assert.ok(!runs.some((i) => /Overhead|SHOULDERS|Left|Right|Alone/.test(i.text)));
        assert.ok(by('Overhead Press') && by('SHOULDERS') && by('Left') && by('Right') && by('Alone'));
        assert.equal(by('SHOULDERS')?.spanOf, undefined);
        assert.equal(by('Left')?.spanOf, undefined);
      } finally {
        await s.close();
      }
    } finally {
      await srv.close();
      fs.rmSync(out, { recursive: true, force: true });
    }
  });
});

const item = (id: string, text: string, rect: TreeItem['rect'], extra: Partial<TreeItem> = {}): TreeItem => ({
  id,
  role: 'text' as ItemRole,
  name: '',
  text,
  rect,
  depth: 1,
  interactive: false,
  style: { fg: '#1c1f23', fontSize: 16, source: 'css' },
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

const BOLD = { text: 'Overhead Press', fg: '#1c1f23', fontWeight: 700 };
const GREY = { text: ' · SHOULDERS', fg: '#6b7280', fontWeight: 400 };
const R = (y: number, w = 200) => ({ x: 20, y, w, h: 24 });
const withRect = (it: TreeItem, r: TreeItem['rect']): TreeItem => ({ ...it, rect: r, textRect: r });

/** The web: one block holding two inline elements (the driver's output: one run with spans, the siblings folded). */
function webRun(): ElementTree {
  return tree(
    [
      withRect(
        item('n1', 'Overhead Press · SHOULDERS', R(100, 300), { inlineRun: true, spans: [BOLD, GREY] }),
        R(100, 300),
      ),
      item('n2', 'Overhead Press', R(100, 140), { spanOf: 'n1' }),
      item('n3', '· SHOULDERS', R(100, 150), { spanOf: 'n1' }),
    ],
    'web',
  );
}

describe('inline runs: the port must keep the web text-node structure', () => {
  it('inline run on the web, nested <Text> in the port: match', () => {
    const port = tree(
      [withRect(item('p1', 'Overhead Press · SHOULDERS', R(100, 300), { spans: [BOLD, GREY] }), R(100, 300))],
      'rn-tree',
    );
    const r = compareTrees(webRun(), port);
    assert.equal(r.verdict, 'pass', JSON.stringify(r.findings));
    assert.equal(r.counts.matched, 1);
  });

  it('inline run on the web, two sibling <Text> stacked in the port: caught (split text, colour carried by the wrong node)', () => {
    const port = tree(
      [
        withRect(item('p1', 'Overhead Press', R(100, 140), { spans: [BOLD] }), R(100, 140)),
        withRect(
          item('p2', '· SHOULDERS', R(124, 100), { spans: [{ ...GREY, text: '· SHOULDERS' }] }),
          R(124, 100),
        ),
      ],
      'rn-tree',
    );
    const r = compareTrees(webRun(), port);
    assert.equal(r.verdict, 'fail');
    assert.ok(r.findings.some((f) => f.kind === 'missing' || f.kind === 'text' || f.kind === 'extra'));
  });

  it('block siblings on the web (two elements, stacked), one nested <Text> in the port: caught', () => {
    const web = tree(
      [
        item('n1', 'Overhead Press', R(100, 140)),
        item('n2', 'SHOULDERS', R(124, 90), { style: { fg: '#6b7280', fontSize: 12, source: 'css' } }),
      ],
      'web',
    );
    const port = tree(
      [
        withRect(
          item('p1', 'Overhead PressSHOULDERS', R(100, 300), {
            spans: [BOLD, { ...GREY, text: 'SHOULDERS' }],
          }),
          R(100, 300),
        ),
      ],
      'rn-tree',
    );
    const r = compareTrees(web, port);
    assert.equal(r.verdict, 'fail');
    assert.ok(r.findings.some((f) => f.kind === 'missing' || f.kind === 'extra' || f.kind === 'text'));
  });

  it('block siblings on the web, two <Text> in a column in the port: match', () => {
    const web = tree(
      [
        item('n1', 'Overhead Press', R(100, 140), {
          style: { fg: '#1c1f23', fontSize: 16, fontWeight: 700, source: 'css' },
        }),
        item('n2', 'SHOULDERS', R(124, 90), { style: { fg: '#6b7280', fontSize: 16, source: 'css' } }),
      ],
      'web',
    );
    const port = tree(
      [
        withRect(item('p1', 'Overhead Press', R(100, 140), { spans: [BOLD] }), R(100, 140)),
        withRect(
          item('p2', 'SHOULDERS', R(124, 90), {
            spans: [{ ...GREY, text: 'SHOULDERS' }],
            style: { fg: '#6b7280', fontSize: 16, source: 'css' },
          }),
          R(124, 90),
        ),
      ],
      'rn-tree',
    );
    const r = compareTrees(web, port);
    assert.equal(r.verdict, 'pass', JSON.stringify(r.findings));
  });

  it('a source without spans (uiautomator) drops the synthetic run and compares the siblings as before', () => {
    const labels = (fold: boolean) => normalise(webRun(), [], undefined, fold, false).map((n) => n.label);
    assert.deepEqual(labels(false), ['Overhead Press', '· SHOULDERS']);
    assert.deepEqual(labels(true), ['Overhead Press · SHOULDERS']);
  });
});

describe('texts that are part of a control name', () => {
  it('a text with a comma inside a link is owned by the link on both sides (React Native joins names with ", ")', () => {
    const link = (id: string, name: string, r: TreeItem['rect']) =>
      item(id, '', r, { role: 'link' as ItemRole, name, interactive: true });
    const web = tree(
      [
        link('n1', 'Components, JSX and props', { x: 16, y: 90, w: 352, h: 60 }),
        item('n2', 'Components, JSX and props', R(100, 200)),
      ],
      'web',
    );
    const names = normalise(web, [], undefined, false, false).map((n) => `${n.kind}:${n.label}`);
    assert.deepEqual(names, ['control:Components JSX and props']);
  });
});
