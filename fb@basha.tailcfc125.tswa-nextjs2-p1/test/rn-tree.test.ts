import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import {
  currentFiber,
  type DumpNode,
  dumpFromFiber,
  flattenStyle,
  textRectOf,
  toHex,
  walkHostTree,
} from '../packs/react-web-to-expo/snippets/rwa-rn-tree.js';
import { calibrateOrigin, type RnDump, rnTreeToTree } from '../src/modes/app/structural/adapters/rn-tree.js';
import { compareTrees } from '../src/modes/app/structural/compare.js';
import type { ElementTree, TreeItem } from '../src/modes/app/structural/types.js';

/**
 * The in-app React Native tree source: the walker (runs inside the app, here on a synthetic fiber tree),
 * the adapter (dump to neutral tree) and what the comparator does with it (spans, link vs button).
 */

type F = {
  tag: number;
  type?: string;
  memoizedProps?: unknown;
  stateNode?: unknown;
  child?: F | null;
  sibling?: F | null;
};
const host = (type: string, props: Record<string, unknown>, ...kids: F[]): F =>
  link({ tag: 5, type, memoizedProps: props, stateNode: { frame: props.__frame } }, kids);
const raw = (s: string): F => ({ tag: 6, memoizedProps: s });
const comp = (...kids: F[]): F => link({ tag: 0 }, kids);
function link(f: F, kids: F[]): F {
  f.child = kids[0] ?? null;
  kids.forEach((k, i) => {
    k.sibling = kids[i + 1] ?? null;
  });
  return f;
}
const env = {
  frameOf: (f: { stateNode?: unknown }) => (f.stateNode as { frame?: DumpNode['frame'] })?.frame ?? null,
};
const fr = (x: number, y: number, w: number, h: number) => ({ x, y, w, h });

describe('walkHostTree', () => {
  it('reads nested Text spans as one node with styles, and link and button apart', async () => {
    const tree = host(
      'RCTView',
      {},
      comp(
        host(
          'RCTText',
          { __frame: fr(16, 100, 300, 20), style: [{ fontSize: 16, color: '#374151' }, false] },
          raw('Best streak: '),
          host('RCTVirtualText', { style: { fontWeight: 'bold', color: '#111827' } }, raw('11 days')),
        ),
      ),
      host(
        'RCTView',
        { __frame: fr(16, 200, 80, 32), accessibilityRole: 'link', onClick: () => {} },
        host('RCTText', { __frame: fr(20, 206, 60, 20) }, raw('Stats')),
      ),
      host(
        'RCTView',
        { __frame: fr(100, 200, 80, 32), accessibilityRole: 'button', accessibilityLabel: 'Add habit' },
        host('RCTText', { __frame: fr(104, 206, 60, 20) }, raw('+ Add')),
      ),
    );
    const nodes = await walkHostTree(tree as never, env as never);
    const para = nodes[0];
    assert.equal(para.kind, 'text');
    assert.equal(para.text, 'Best streak: 11 days');
    assert.equal(para.spans?.length, 2);
    assert.deepEqual(para.spans?.[1], { text: '11 days', fg: '#111827', fontSize: 16, fontWeight: 700 });
    assert.equal(para.spans?.[0].fontWeight, undefined);
    assert.equal(para.style?.fg, '#374151');
    const link = nodes.find((n) => n.role === 'link');
    assert.equal(link?.name, 'Stats');
    assert.equal(link?.interactive, true);
    const button = nodes.find((n) => n.role === 'button');
    assert.equal(button?.name, 'Add habit');
  });

  it('marks nested link spans, skips display none and opacity 0, flags aria-hidden', async () => {
    const tree = host(
      'RCTView',
      {},
      host(
        'RCTText',
        { __frame: fr(0, 0, 200, 20) },
        raw('See '),
        host('RCTVirtualText', { accessibilityRole: 'link' }, raw('the docs')),
      ),
      host('RCTText', { __frame: fr(0, 30, 50, 20), style: { display: 'none' } }, raw('gone')),
      host('RCTText', { __frame: fr(0, 60, 50, 20), style: { opacity: 0 } }, raw('invisible')),
      host('RCTView', { 'aria-hidden': true }, host('RCTText', { __frame: fr(0, 90, 50, 20) }, raw('deco'))),
    );
    const nodes = await walkHostTree(tree as never, env as never);
    assert.deepEqual(
      nodes.map((n) => n.text),
      ['See the docs', 'deco'],
    );
    assert.equal(nodes[0].spans?.[1].link, true);
    assert.equal(nodes[1].hidden, true);
  });

  it('reads text inputs, images, switches and drops nodes without a frame', async () => {
    const tree = host(
      'RCTView',
      {},
      host('AndroidTextInput', { __frame: fr(0, 0, 200, 40), placeholder: 'Name', value: '' }),
      host('RCTImageView', { __frame: fr(0, 50, 24, 24), accessibilityLabel: 'logo' }),
      host('AndroidSwitch', { __frame: fr(0, 80, 50, 30), value: true, accessibilityLabel: 'Dark' }),
      host('RCTText', {}, raw('no frame')),
    );
    const nodes = await walkHostTree(tree as never, env as never);
    assert.deepEqual(
      nodes.map((n) => [n.role, n.name]),
      [
        ['textbox', 'Name'],
        ['image', 'logo'],
        ['switch', 'Dark'],
      ],
    );
    assert.equal(nodes[2].checked, true);
  });

  it('lists a view that only carries an accessibility label as a label node, never as a control or a text', async () => {
    const tree = host(
      'RCTView',
      {},
      host('RCTView', {
        __frame: fr(0, 66, 45, 65),
        accessibilityLabel: 'Toggle All Input',
        accessible: true,
      }),
      host('RCTView', { __frame: fr(0, 140, 45, 65) }),
    );
    const nodes = await walkHostTree(tree as never, env as never);
    assert.deepEqual(
      nodes.map((n) => [n.kind, n.role, n.name, n.text, n.interactive]),
      [['label', 'container', 'Toggle All Input', '', false]],
    );
    const t = rnTreeToTree(dumpOf(nodes), opts);
    assert.equal(t.items[0].role, 'container');
    assert.equal(t.items[0].name, 'Toggle All Input');
  });

  it('resolves asynchronous frames (measureInWindow) and builds the dump', async () => {
    const tree = host(
      'RCTView',
      { __frame: fr(0, 0, 384, 700) },
      host('RCTText', { __frame: fr(8, 8, 100, 20) }, raw('Hi')),
    );
    const asyncEnv = {
      frameOf: async (f: { stateNode?: unknown }) =>
        (f.stateNode as { frame?: DumpNode['frame'] })?.frame ?? null,
    };
    const dump = await dumpFromFiber(
      tree as never,
      { w: 384, h: 800, scale: 2.8, fontScale: 1 },
      '0.88.2',
      asyncEnv as never,
    );
    assert.equal(dump.schema, 'rwa.rn-tree.v0');
    assert.equal(dump.nodes.length, 1);
    assert.deepEqual(dump.root, fr(0, 0, 384, 700));
  });
});

describe('text line boxes (onTextLayout)', () => {
  it('textRectOf: lines are relative to the content box (padding and border added), box is their union', () => {
    const r = textRectOf(
      fr(0, 100, 384, 59),
      { paddingTop: 15, paddingBottom: 15, paddingLeft: 60, paddingRight: 15 },
      [{ x: 0, y: 0, width: 246.2, height: 28.8 }],
    );
    assert.deepEqual(r, { x: 60, y: 115, w: 246.2, h: 28.8 });
    const two = textRectOf(fr(10, 10, 300, 80), { padding: 8, borderWidth: 1 }, [
      { x: 0, y: 0, width: 200, height: 24 },
      { x: 40, y: 24, width: 120, height: 24 },
    ]);
    assert.deepEqual(two, { x: 19, y: 19, w: 200, h: 48 });
    assert.equal(textRectOf(fr(0, 0, 10, 10), {}, []), undefined);
    assert.equal(textRectOf(fr(0, 0, 10, 10), {}, undefined), undefined);
  });

  it('the walker reads the lines the patched Text stored on its onTextLayout callback', async () => {
    const cb = Object.assign(() => {}, { __rwaLines: [{ x: 0, y: 0, width: 90, height: 20 }] });
    const tree = host(
      'RCTView',
      {},
      host(
        'RCTText',
        { __frame: fr(16, 40, 352, 24), onTextLayout: cb, style: { paddingLeft: 4 } },
        raw('Hello'),
      ),
      host('RCTText', { __frame: fr(16, 80, 352, 24) }, raw('No lines yet')),
    );
    const nodes = await walkHostTree(tree as never, env as never);
    assert.deepEqual(nodes[0].textRect, { x: 20, y: 40, w: 90, h: 20 });
    assert.equal(nodes[1].textRect, undefined);
  });
});

describe('real-device faults', () => {
  it('a ScrollView is a container, never a control, and its texts are still read', async () => {
    const tree = host(
      'RCTView',
      {},
      host(
        'RCTScrollView',
        { __frame: fr(0, 60, 384, 700), onResponderGrant: () => {} },
        host('RCTText', { __frame: fr(16, 100, 200, 20) }, raw('Rewards')),
      ),
    );
    const nodes = await walkHostTree(tree as never, env as never);
    assert.deepEqual(
      nodes.map((n) => [n.kind, n.text]),
      [['text', 'Rewards']],
    );
  });

  it('reads the current fiber when a ref hands out the stale alternate', () => {
    type G = F & { return?: G | null; alternate?: G | null };
    const text = { tag: 5, type: 'RCTText' } as G;
    const staleView = { tag: 5, type: 'RCTView', child: null } as G; // describes the previous render: no children
    const currentView = { tag: 5, type: 'RCTView', stateNode: { id: 1 }, child: text } as G;
    staleView.stateNode = currentView.stateNode;
    staleView.alternate = currentView;
    currentView.alternate = staleView;
    const hostRoot = { tag: 3, child: currentView, stateNode: { current: null as unknown } } as G;
    (hostRoot.stateNode as { current: unknown }).current = hostRoot;
    staleView.return = hostRoot;
    currentView.return = hostRoot;
    assert.equal(currentFiber(staleView as never), currentView);
    assert.equal(currentFiber(currentView as never), currentView);
  });
});

describe('helpers', () => {
  it('flattens styles and reads colours', () => {
    assert.deepEqual(flattenStyle([{ a: 1 }, [{ b: 2 }, null], false, { a: 3 }]), { a: 3, b: 2 });
    assert.equal(toHex('#abc'), '#aabbcc');
    assert.equal(toHex('rgba(255, 0, 0, 0.5)'), '#ff0000');
    assert.equal(toHex('rgba(0,0,0,0)'), undefined);
    assert.equal(toHex(0xff112233), '#112233');
    assert.equal(toHex('papayawhip'), undefined);
  });

  it('the module is one file with no imports (copy-into-port) and gated by the doc', () => {
    const src = fs.readFileSync(
      path.resolve(import.meta.dirname, '../../packs/react-web-to-expo/snippets/rwa-rn-tree.ts'),
      'utf8',
    );
    assert.equal(/^import\s/m.test(src), false, 'no static imports: React Native is required lazily');
    assert.match(src, /__DEV__ && process\.env\.EXPO_PUBLIC_RWA_TREE === '1'/);
  });
});

const dumpOf = (nodes: DumpNode[]): RnDump => ({
  schema: 'rwa.rn-tree.v0',
  window: { w: 384, h: 800, scale: 2.8125, fontScale: 1 },
  root: fr(0, 0, 384, 800),
  nodes,
});
/** The dump is relative to the app window; the window starts below a 24 dp status bar. */
const opts = {
  scale: 2.8125,
  screen: { w: 1080, h: 2408 },
  statusBarDp: 24,
  navBarDp: 24,
  origin: { x: 0, y: 24 },
};

describe('rnTreeToTree', () => {
  const node = (over: Partial<DumpNode>): DumpNode => ({
    kind: 'text',
    role: 'text',
    name: '',
    text: 'x',
    frame: fr(0, 0, 10, 10),
    depth: 0,
    interactive: false,
    type: 'RCTText',
    ...over,
  });

  it('declares what it can see: roles apart, spans, text style, no boxes', () => {
    const t = rnTreeToTree(dumpOf([node({ text: 'Hello', frame: fr(16, 40, 80, 20) })]), opts);
    assert.equal(t.source, 'rn-tree');
    assert.deepEqual(t.capabilities?.roleGroups, []);
    assert.equal(t.capabilities?.spans, true);
    assert.equal(t.capabilities?.boxes, false);
    assert.equal(t.items[0].rect.y, 64);
    assert.equal(
      rnTreeToTree(dumpOf([node({ frame: fr(0, 10, 5, 5) })]), { ...opts, origin: { x: 1, y: 30 } }).items[0]
        .rect.y,
      40,
    );
  });

  it('drops an unnamed image that has exactly the frame of a named control (its own logo)', () => {
    const node = (o: Partial<DumpNode>): DumpNode => ({
      kind: 'control',
      role: 'link',
      name: 'Home',
      text: '',
      frame: fr(16, 16, 24, 28),
      depth: 1,
      interactive: true,
      type: 'RCTView',
      ...o,
    });
    const tree = rnTreeToTree(
      dumpOf([
        node({}),
        node({ kind: 'image', role: 'image', name: '', interactive: false, type: 'RCTImageView' }),
        node({
          kind: 'image',
          role: 'image',
          name: '',
          interactive: false,
          type: 'RCTImageView',
          frame: fr(20, 20, 10, 10),
        }),
      ]),
      opts,
    );
    assert.deepEqual(
      tree.items.map((i) => i.role),
      ['link', 'image'],
    );
  });

  it('rejects another schema', () => {
    assert.throws(
      () => rnTreeToTree({ ...dumpOf([]), schema: 'nope' }, opts),
      /not an rwa\.rn-tree\.v0 dump/,
    );
  });

  it('calibrates the origin from texts shared with a uiautomator tree', () => {
    const d = dumpOf([
      node({ text: 'Alpha', frame: fr(16, 10, 50, 20) }),
      node({ text: 'Beta', frame: fr(16, 50, 50, 20) }),
      node({ text: 'Gamma', frame: fr(16, 90, 50, 20) }),
    ]);
    const uia: ElementTree = {
      schema: 'rwa.element-tree.v0',
      source: 'android-uiautomator',
      viewport: { w: 384, h: 856, scale: 2.8125 },
      contentTop: 24,
      contentBottom: 832,
      items: [34, 74, 114].map((y, i) => ({
        id: `n${i}`,
        role: 'text',
        name: '',
        text: ['Alpha', 'Beta', 'Gamma'][i],
        rect: { x: 16, y, w: 50, h: 20 },
        depth: 0,
        interactive: false,
      })),
    };
    assert.deepEqual(calibrateOrigin(d, uia), { x: 0, y: 24, samples: 3 });
    assert.equal(calibrateOrigin(dumpOf([node({ text: 'zzz' })]), uia), undefined);
  });

  /** A uiautomator tree holding exactly these items. */
  const uiaOf = (items: Partial<TreeItem>[]): ElementTree => ({
    schema: 'rwa.element-tree.v0',
    source: 'android-uiautomator',
    viewport: { w: 384, h: 856, scale: 2.8125 },
    contentTop: 24,
    contentBottom: 832,
    items: items.map((i, n) => ({
      id: `n${n}`,
      role: 'text',
      name: '',
      text: '',
      rect: fr(0, 0, 1, 1),
      depth: 0,
      interactive: false,
      ...i,
    })),
  });
  const pill = (label: string, x: number) => ({
    // what uiautomator shows for a pill button: the padded control named after its text, then the text inside it
    control: { role: 'button' as const, name: label, rect: fr(x, 100, 80, 36), interactive: true },
    text: { text: label, rect: fr(x + 16, 108, 48, 20) },
    dump: node({ text: label, frame: fr(x + 16, 108, 48, 20) }),
  });

  it('never measures a text against the padded control that carries its name', () => {
    const p = ['One', 'Two', 'Three'].map((l, i) => pill(l, 16 + i * 90));
    const uia = uiaOf(p.flatMap((x) => [x.control, x.text]));
    assert.deepEqual(calibrateOrigin(dumpOf(p.map((x) => x.dump)), uia), { x: 0, y: 0, samples: 3 });
  });

  it('has no samples when only the controls are in the uiautomator tree', () => {
    const p = ['One', 'Two', 'Three'].map((l, i) => pill(l, 16 + i * 90));
    assert.equal(calibrateOrigin(dumpOf(p.map((x) => x.dump)), uiaOf(p.map((x) => x.control))), undefined);
  });

  it('ignores a text whose frame has another size on the other side (clipped, padded or another element)', () => {
    const d = dumpOf([
      node({ text: 'A', frame: fr(16, 10, 50, 20) }),
      node({ text: 'B', frame: fr(16, 50, 50, 20) }),
      node({ text: 'C', frame: fr(16, 90, 50, 20) }),
    ]);
    const uia = uiaOf([
      { text: 'A', rect: fr(16, 34, 50.3, 19.9) },
      { text: 'B', rect: fr(16, 74, 50, 20) },
      { text: 'C', rect: fr(0, 90, 82, 52) },
    ]);
    assert.deepEqual(calibrateOrigin(d, uia), { x: 0, y: 24, samples: 2 });
  });

  it('ignores a text that repeats a different number of times, because the pairing is a guess', () => {
    const row = (y: number) => node({ text: 'Edit', frame: fr(300, y, 40, 20) });
    const d = dumpOf([
      row(10),
      row(60),
      row(110),
      node({ text: 'A', frame: fr(16, 10, 50, 20) }),
      node({ text: 'B', frame: fr(16, 60, 50, 20) }),
    ]);
    const uia = uiaOf([
      { text: 'Edit', rect: fr(300, 84, 40, 20) },
      { text: 'Edit', rect: fr(300, 134, 40, 20) },
      { text: 'A', rect: fr(16, 34, 50, 20) },
      { text: 'B', rect: fr(16, 84, 50, 20) },
    ]);
    assert.deepEqual(calibrateOrigin(d, uia), { x: 0, y: 24, samples: 2 });
  });

  it('does not use a text field, whose frame includes its padding', () => {
    const d = dumpOf([node({ text: 'Ann', frame: fr(16, 10, 50, 20) })]);
    const uia = uiaOf([{ role: 'textbox', text: 'Ann', rect: fr(16, 34, 50, 20), interactive: true }]);
    assert.equal(calibrateOrigin(d, uia, 1), undefined);
  });
});

/** A web tree and an RN tree of the same screen, built by hand. */
const webText = (id: string, text: string, y: number, extra: Partial<TreeItem> = {}): TreeItem => ({
  id,
  role: 'text',
  name: '',
  text,
  rect: { x: 16, y, w: 300, h: 20 },
  depth: 1,
  interactive: false,
  style: { fg: '#374151', fontSize: 16, fontWeight: 400, source: 'css' },
  ...extra,
});
const webTree = (items: TreeItem[]): ElementTree => ({
  schema: 'rwa.element-tree.v0',
  source: 'web',
  viewport: { w: 384, h: 762, scale: 2.8125 },
  contentTop: 0,
  contentBottom: 762,
  items,
});
const webPara = (): TreeItem[] => [
  webText('n0', 'Best streak:', 100, {
    spans: [
      { text: 'Best streak: ', fg: '#374151', fontWeight: 400 },
      { text: '11 days', fg: '#111827', fontWeight: 700 },
    ],
  }),
  webText('n1', '11 days', 100, {
    spanOf: 'n0',
    rect: { x: 100, y: 100, w: 60, h: 20 },
    style: { fg: '#111827', fontSize: 16, fontWeight: 700, source: 'css' },
  }),
];
const rnPara = (boldWeight: number | undefined): DumpNode => ({
  kind: 'text',
  role: 'text',
  name: '',
  text: 'Best streak: 11 days',
  spans: [
    { text: 'Best streak: ', fg: '#374151', fontSize: 16 },
    { text: '11 days', fg: '#111827', fontSize: 16, fontWeight: boldWeight },
  ],
  frame: fr(16, 100, 300, 20),
  depth: 1,
  interactive: false,
  type: 'RCTText',
  style: { fg: '#374151', fontSize: 16, fontWeight: 400 },
});

describe('comparator with the in-app tree', () => {
  it('a nested bold span is one text on both sides and passes', () => {
    const r = compareTrees(webTree(webPara()), rnTreeToTree(dumpOf([rnPara(700)]), opts));
    assert.equal(r.verdict, 'pass', JSON.stringify(r.findings));
    assert.equal(r.counts.missing + r.counts.extra, 0);
  });

  it('catches the wrong part being bold, with the run and a fix hint', () => {
    const r = compareTrees(webTree(webPara()), rnTreeToTree(dumpOf([rnPara(undefined)]), opts));
    assert.equal(r.verdict, 'fail');
    const f = r.findings.find((x) => x.kind === 'span');
    assert.ok(f, 'span finding');
    assert.match(
      f.message,
      /"11days" inside "Best streak: 11 days" is regular in the port, bold in the original/,
    );
    assert.match(f.hint, /nested <Text>/);
  });

  it('keeps uiautomator behaviour: spans are not compared and inline items stay separate', () => {
    const uia: ElementTree = {
      ...webTree([]),
      source: 'android-uiautomator',
      capabilities: {
        boxes: false,
        headings: false,
        textStyle: false,
        roleGroups: [['button', 'link']],
        spans: false,
      },
      items: [webText('u0', 'Best streak: 11 days', 100)],
    };
    const r = compareTrees(webTree(webPara()), uia);
    assert.equal(
      r.findings.some((f) => f.kind === 'span'),
      false,
    );
  });

  it('tells a link from a button, which uiautomator cannot', () => {
    const web = webTree([
      {
        id: 'n0',
        role: 'link',
        name: 'Stats',
        text: 'Stats',
        rect: { x: 16, y: 50, w: 60, h: 24 },
        depth: 1,
        interactive: true,
      },
    ]);
    const ctl = (role: string): DumpNode => ({
      kind: 'control',
      role,
      name: 'Stats',
      text: '',
      frame: fr(16, 50, 60, 24),
      depth: 1,
      interactive: true,
      type: 'RCTView',
    });
    const ok = compareTrees(web, rnTreeToTree(dumpOf([ctl('link')]), opts));
    assert.equal(ok.verdict, 'pass');
    assert.equal(ok.notes.length, 0, 'no role-precision note: this source can express links');
    const bad = compareTrees(web, rnTreeToTree(dumpOf([ctl('button')]), opts));
    assert.equal(bad.verdict, 'fail');
    assert.ok(
      bad.findings.some((f) => f.kind === 'role' && /link in the original and a button/.test(f.message)),
    );
  });
});
