import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import { walkHostTree } from '../packs/react-web-to-expo/snippets/rwa-rn-tree.js';
import { findChrome, PROFILES, serveStatic, WebSession } from '../src/modes/app/drivers/web/capture.js';
import { type RnDump, rnTreeToTree } from '../src/modes/app/structural/adapters/rn-tree.js';
import { compareTrees } from '../src/modes/app/structural/compare.js';
import type { ElementTree, Rect, TreeItem } from '../src/modes/app/structural/types.js';

/**
 * The name of a form field follows the platform's accessibility tree, on both sides: its label, else its placeholder (HTML-AAM;
 * Chrome lists `placeholder` as the name source), never its value. A screen reader announces the value as the value. Eleventh
 * sample: the web driver named an unlabelled date field by its value and an unlabelled select "", the in-app walker named every
 * unlabelled TextInput by its value, so a select ported as a TextInput was `extra` and its web field `missing` (run 50406888222).
 */
const repo = path.resolve(import.meta.dirname, '../..');
const chrome = (() => {
  try {
    return findChrome();
  } catch {
    return null;
  }
})();

describe('field names: the web driver names fields as Chrome does', {
  skip: chrome ? false : 'Chrome not installed',
}, () => {
  it('equals the name in Chrome own accessibility tree for every field, and keeps the value as text', async () => {
    const srv = await serveStatic(path.join(repo, 'test/fixtures/web'));
    try {
      const s = await WebSession.open({ profile: PROFILES['android-emulator-34'] });
      try {
        await s.goto(`${srv.url}/fields.html`);
        const send = (
          s as unknown as { send: (m: string, p?: object) => Promise<Record<string, unknown>> }
        ).send.bind(s);
        const ax = (await send('Accessibility.getFullAXTree', {})) as {
          nodes: { backendDOMNodeId?: number; role?: { value: string }; name?: { value: string } }[];
        };
        const dom = (await send('DOM.getDocument', { depth: -1 })) as { root: DomNode };
        type DomNode = { backendNodeId: number; attributes?: string[]; children?: DomNode[] };
        const byId = new Map<number, string>();
        const walk = (n: DomNode) => {
          const i = n.attributes?.indexOf('id') ?? -1;
          if (n.attributes && i >= 0) byId.set(n.backendNodeId, n.attributes[i + 1]);
          for (const k of n.children ?? []) walk(k);
        };
        walk(dom.root);
        const chromeName = new Map<string, string>();
        for (const n of ax.nodes) {
          const id = n.backendDOMNodeId !== undefined ? byId.get(n.backendDOMNodeId) : undefined;
          if (id && n.name) chromeName.set(id, n.name.value);
        }
        const tree = await s.tree();
        const fields = tree.items.filter((i) => i.role === 'textbox');
        assert.equal(fields.length, 7);
        const ids = ['s1', 'd1', 't1', 't2', 't3', 's2', 't4'];
        assert.deepEqual(
          fields.map((f) => f.name),
          ids.map((id) => chromeName.get(id)),
        );
        assert.deepEqual(
          ids.map((id) => chromeName.get(id)),
          ['', '', 'e.g. 999', '', 'Search', 'Kind', 'Amount'],
        );
        assert.equal(fields[3].text, 'typed', 'the value is still read, as the field text');
      } finally {
        await s.close();
      }
    } finally {
      await srv.close();
    }
  });
});

type F = {
  tag: number;
  type?: unknown;
  memoizedProps?: unknown;
  stateNode?: unknown;
  child?: F | null;
  sibling?: F | null;
};
const host = (type: string, props: Record<string, unknown>, ...kids: F[]): F => {
  const f: F = { tag: 5, type, memoizedProps: props, stateNode: { frame: props.__frame } };
  f.child = kids[0] ?? null;
  kids.forEach((k, i) => {
    k.sibling = kids[i + 1] ?? null;
  });
  return f;
};
const fr = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });
const walk = (f: F) =>
  walkHostTree(
    f as never,
    {
      window: { w: 384, h: 800 },
      frameOf: (x: { stateNode?: { frame?: Rect } }) => x.stateNode?.frame ?? null,
    } as never,
  );

describe('field names: the in-app walker names a TextInput as Android announces its label', () => {
  it('label, else placeholder, never the value', async () => {
    const nodes = await walk(
      host(
        'RCTView',
        { __frame: fr(0, 0, 384, 800) },
        host('AndroidTextInput', { __frame: fr(16, 100, 300, 40), value: 'Food' }),
        host('AndroidTextInput', { __frame: fr(16, 150, 300, 40), placeholder: 'e.g. 999', value: '' }),
        host('AndroidTextInput', { __frame: fr(16, 200, 300, 40), placeholder: 'Search', value: 'zzzz' }),
        host('AndroidTextInput', {
          __frame: fr(16, 250, 300, 40),
          accessibilityLabel: 'Amount',
          value: '12',
        }),
      ),
    );
    assert.deepEqual(
      nodes.map((n) => [n.role, n.name, n.text]),
      [
        ['textbox', '', 'Food'],
        ['textbox', 'e.g. 999', ''],
        ['textbox', 'Search', 'zzzz'],
        ['textbox', 'Amount', '12'],
      ],
    );
  });

  it('an unlabelled select ported as a TextInput matches the unnamed web select: no missing, no extra', async () => {
    const nodes = await walk(
      host(
        'RCTView',
        { __frame: fr(0, 0, 384, 800) },
        // an icon rail link with no name on the same rows, as in the eleventh sample
        host('RCTView', { __frame: fr(8, 100, 48, 45), accessibilityRole: 'link', onPress: () => {} }),
        host('RCTText', { __frame: fr(78, 60, 100, 20) }, { tag: 6, memoizedProps: 'Category' }),
        host('AndroidTextInput', { __frame: fr(78, 100, 294, 42), value: 'Food' }),
      ),
    );
    const dump: RnDump = {
      schema: 'rwa.rn-tree.v0',
      window: { w: 384, h: 800, scale: 2, fontScale: 1 },
      root: fr(0, 0, 384, 800),
      nodes: nodes as RnDump['nodes'],
    };
    const port = rnTreeToTree(dump, {
      scale: 2,
      screen: { w: 768, h: 1600 },
      statusBarDp: 0,
      navBarDp: 0,
      origin: { x: 0, y: 0 },
    });
    const item = (over: Partial<TreeItem>): TreeItem => ({
      id: `w${over.rect?.y}`,
      role: 'text',
      name: '',
      text: '',
      rect: fr(0, 0, 1, 1),
      depth: 1,
      interactive: false,
      ...over,
    });
    const web: ElementTree = {
      schema: 'rwa.element-tree.v0',
      source: 'web',
      viewport: { w: 384, h: 800, scale: 2 },
      contentTop: 0,
      contentBottom: 800,
      items: [
        item({ role: 'link', name: '', interactive: true, rect: fr(8, 100, 48, 45) }),
        item({ text: 'Category', rect: fr(78, 60, 100, 20) }),
        item({ role: 'textbox', name: '', text: 'Food', interactive: true, rect: fr(78, 100, 294, 42) }),
      ],
    };
    const r = compareTrees(web, port);
    assert.equal(r.counts.missing, 0, JSON.stringify(r.findings));
    assert.equal(r.counts.extra, 0, JSON.stringify(r.findings));
    assert.ok(!r.findings.some((f) => f.kind === 'role'), JSON.stringify(r.findings));
  });

  it('pack rule form.13: a select as a TextInput that does not open the keyboard stays enabled; editable={false} is disabled', async () => {
    const nodes = await walk(
      host(
        'RCTView',
        { __frame: fr(0, 0, 384, 800) },
        host('AndroidTextInput', {
          __frame: fr(16, 100, 300, 40),
          value: 'Food',
          showSoftInputOnFocus: false,
          caretHidden: true,
        }),
        host('AndroidTextInput', { __frame: fr(16, 150, 300, 40), value: 'Monthly', editable: false }),
      ),
    );
    assert.deepEqual(
      nodes.map((n) => [n.name, n.text, !!n.disabled]),
      [
        ['', 'Food', false],
        ['', 'Monthly', true],
      ],
    );
  });

  it('the eleventh sample budget-create as recorded: a field named only by its value is unnamed, every item matched, no role finding', () => {
    const dir = path.join(repo, 'test/fixtures/structural/field-names');
    const read = (f: string) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')) as ElementTree;
    const r = compareTrees(read('web-a.tree.json'), read('native-a.tree.json'));
    assert.equal(r.counts.missing, 0, JSON.stringify(r.findings.filter((f) => f.kind === 'missing')));
    assert.equal(r.counts.extra, 0, JSON.stringify(r.findings.filter((f) => f.kind === 'extra')));
    assert.ok(!r.findings.some((f) => f.kind === 'role'));
  });
});
