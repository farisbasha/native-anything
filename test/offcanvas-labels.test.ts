import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { walkHostTree } from '../packs/react-web-to-expo/snippets/rwa-rn-tree.js';
import { type RnDump, rnTreeToTree } from '../src/modes/app/structural/adapters/rn-tree.js';
import { compareTrees } from '../src/modes/app/structural/compare.js';
import type { ElementTree, Rect, TreeItem } from '../src/modes/app/structural/types.js';

/**
 * Pack rule `react-web-to-expo/a11y.10`: a closed off-canvas menu that the web only moves off screen stays in the accessibility tree,
 * so the port keeps it mounted, off screen by layout, with an accessibility label on every plain Text. Tenth sample (FitPulse): the
 * port unmounted it and every signed-in state had 14 labels `missing`. This pins what the rule says against the real walker and check.
 */
const fr = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });
let n = 0;
const item = (over: Partial<TreeItem>): TreeItem => ({
  id: `w${n++}`,
  role: 'text',
  name: '',
  text: '',
  rect: fr(0, 0, 1, 1),
  depth: 1,
  interactive: false,
  ...over,
});

/** The original: a visible title, and the closed sidebar moved off screen by `transform: translateX(-100%)` (visually hidden). */
const web: ElementTree = {
  schema: 'rwa.element-tree.v0',
  source: 'web',
  viewport: { w: 384, h: 800, scale: 2 },
  contentTop: 0,
  contentBottom: 800,
  items: [
    item({ text: 'Good morning', rect: fr(16, 100, 200, 30) }),
    item({ text: 'FitPulse', rect: fr(-200, 20, 80, 20), visuallyHidden: true }),
    item({
      role: 'link',
      name: 'Exercise library',
      text: 'Exercise library',
      interactive: true,
      rect: fr(-236, 80, 224, 40),
      visuallyHidden: true,
    }),
  ],
};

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
const raw = (s: string): F => ({ tag: 6, memoizedProps: s });

/** The port: the title, and the sidebar as `drawer` says (absent, mounted without labels, mounted with labels). */
async function port(drawer: 'unmounted' | 'mounted' | 'labelled'): Promise<ElementTree> {
  const kids: F[] = [host('RCTText', { __frame: fr(16, 100, 200, 30) }, raw('Good morning'))];
  if (drawer !== 'unmounted')
    kids.push(
      // position: 'absolute', left: -248, width: 248: off screen by layout, not hidden from accessibility
      host(
        'RCTView',
        { __frame: fr(-248, 0, 248, 800), style: { position: 'absolute', left: -248, width: 248 } },
        host(
          'RCTText',
          {
            __frame: fr(-200, 20, 80, 20),
            ...(drawer === 'labelled' ? { accessibilityLabel: 'FitPulse' } : {}),
          },
          raw('FitPulse'),
        ),
        host(
          'RCTText',
          { __frame: fr(-236, 80, 224, 40), accessibilityRole: 'link' },
          raw('Exercise library'),
        ),
      ),
    );
  const nodes = await walkHostTree(host('RCTView', { __frame: fr(0, 0, 384, 800) }, ...kids), {
    window: { w: 384, h: 800 },
    frameOf: (x) => (x.stateNode as { frame?: Rect } | undefined)?.frame ?? null,
  });
  const dump: RnDump = {
    schema: 'rwa.rn-tree.v0',
    window: { w: 384, h: 800, scale: 2, fontScale: 1 },
    root: fr(0, 0, 384, 800),
    nodes: nodes as RnDump['nodes'],
  };
  return rnTreeToTree(dump, {
    scale: 2,
    screen: { w: 768, h: 1600 },
    statusBarDp: 0,
    navBarDp: 0,
    origin: { x: 0, y: 0 },
  });
}

const missing = (t: ElementTree) =>
  compareTrees(web, t)
    .findings.filter((f) => f.kind === 'missing')
    .map((f) => f.message);

describe('pack rule a11y.10: a closed off-canvas menu the web only moves', () => {
  it('unmounted in the port: every label of the menu is missing', async () => {
    const m = missing(await port('unmounted'));
    assert.equal(m.length, 2, m.join('\n'));
    assert.ok(m.some((x) => x.includes('"FitPulse"')));
    assert.ok(m.some((x) => x.includes('"Exercise library"')));
  });

  it('mounted off screen: the link counts by its name, a plain Text needs its label', async () => {
    const m = missing(await port('mounted'));
    assert.deepEqual(m, [
      'accessibility label "FitPulse" (visually hidden in the original) is not in the port',
    ]);
  });

  it('mounted off screen with labels: no missing and no extra item, the menu is not visible text', async () => {
    const r = compareTrees(web, await port('labelled'));
    assert.equal(r.counts.missing, 0, JSON.stringify(r.findings));
    assert.equal(r.counts.extra, 0, JSON.stringify(r.findings));
  });
});
