import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  compareTrees,
  DEFAULT_TOLERANCES,
  SAME_BROWSER_TOLERANCES,
  sameBrowser,
  toleranceFloor,
} from '../src/modes/app/structural/compare.js';
import { deriveTolerances } from '../src/modes/app/structural/noise.js';
import type { ElementTree, ItemStyle, TreeItem } from '../src/modes/app/structural/types.js';

const style = (over: ItemStyle = {}): ItemStyle => ({
  fg: '#333333',
  bg: '#ffffff',
  fontSize: 16,
  fontWeight: 400,
  radius: 0,
  source: 'css',
  ...over,
});

let n = 0;
const item = (over: Partial<TreeItem> & Pick<TreeItem, 'role' | 'rect'>): TreeItem => ({
  id: `n${n++}`,
  name: '',
  text: '',
  depth: 1,
  interactive: false,
  style: style(),
  ...over,
});

/** A page of one heading, one tab strip and a form, as the web driver reports it. */
function page(opts: { state?: boolean } = { state: true }): ElementTree {
  n = 0;
  const detail = opts.state !== false;
  return {
    schema: 'rwa.element-tree.v0',
    source: 'web',
    viewport: { w: 1280, h: 900, scale: 1 },
    contentTop: 0,
    contentBottom: 900,
    capabilities: { textBox: 'lines', ...(detail ? { state: true } : {}) },
    items: [
      item({
        role: 'heading',
        text: 'conduit',
        rect: { x: 100, y: 40, w: 120, h: 40 },
        textRect: { x: 100, y: 40, w: 120, h: 40 },
      }),
      item({
        role: 'link',
        name: 'global-feed',
        text: 'Global Feed',
        interactive: true,
        rect: { x: 100, y: 120, w: 111, h: 42 },
        style: style({ fg: '#33aa44', borders: { b: '2px #33aa44' }, decoration: undefined }),
        ...(detail ? { shown: 'Global Feed', states: { current: 'page' } } : {}),
      }),
      item({
        role: 'link',
        name: 'your-feed',
        text: 'Your Feed',
        interactive: true,
        rect: { x: 230, y: 120, w: 90, h: 42 },
        ...(detail ? { shown: 'Your Feed' } : {}),
      }),
      item({
        role: 'text',
        text: 'Favorited (3)',
        rect: { x: 100, y: 200, w: 140, h: 24 },
        textRect: { x: 100, y: 200, w: 140, h: 24 },
      }),
      item({
        role: 'checkbox',
        name: 'Remember me',
        interactive: true,
        rect: { x: 100, y: 260, w: 20, h: 20 },
        ...(detail ? { states: { checked: true } } : {}),
      }),
    ],
  };
}

const edit = (t: ElementTree, name: string, f: (i: TreeItem) => void): ElementTree => {
  const c = structuredClone(t);
  const it = c.items.find((i) => i.name === name || i.text === name);
  assert.ok(it, `${name} exists`);
  f(it);
  return c;
};
const kinds = (a: ElementTree, b: ElementTree) => [
  ...new Set(compareTrees(a, b).findings.map((f) => f.kind)),
];

describe('same-browser structural check: tolerances', () => {
  it('two web trees use the same-browser floor, a web tree against anything else the platform floor', () => {
    const web = page();
    const android = { ...structuredClone(web), source: 'android-uiautomator' };
    assert.equal(sameBrowser(web, structuredClone(web)), true);
    assert.equal(sameBrowser(web, android), false);
    assert.deepEqual(toleranceFloor(web, structuredClone(web)), SAME_BROWSER_TOLERANCES);
    assert.deepEqual(toleranceFloor(web, android), DEFAULT_TOLERANCES);
  });

  it('is never looser than the platform floor, and measured noise only widens it', () => {
    for (const k of Object.keys(DEFAULT_TOLERANCES) as (keyof typeof DEFAULT_TOLERANCES)[])
      assert.ok(SAME_BROWSER_TOLERANCES[k] <= DEFAULT_TOLERANCES[k], k);
    const noisy = {
      matched: 10,
      unmatched: 0,
      position: 3,
      textSize: 0.05,
      boxSize: 0.01,
      color: 0,
    };
    const t = deriveTolerances([noisy], SAME_BROWSER_TOLERANCES);
    assert.equal(t.position, 6);
    assert.equal(t.textSize, 0.1);
    assert.equal(t.boxSize, 0.02);
    assert.equal(t.color, 3);
  });

  it('a 4 px shift of a label fails between two web trees and passes against a native tree', () => {
    const web = page();
    const shifted = edit(web, 'Favorited (3)', (i) => {
      i.rect.x += 4;
      if (i.textRect) i.textRect.x += 4;
    });
    assert.deepEqual(kinds(web, shifted), ['position']);
    const native = { ...shifted, source: 'android-uiautomator', capabilities: {} };
    const base = { ...web, source: 'android-uiautomator', capabilities: {} };
    assert.equal(compareTrees(base, native).verdict, 'pass');
  });

  it('a label one space wider (about 4 px) fails', () => {
    const web = page();
    const wider = edit(web, 'Your Feed', (i) => {
      i.rect.w += 4;
    });
    assert.equal(compareTrees(web, wider).verdict, 'fail');
  });

  it('a brand colour a few levels off (dE 5) fails on a control', () => {
    const web = page();
    const off = edit(web, 'global-feed', (i) => {
      i.style = style({ fg: '#2ea043', borders: { b: '2px #33aa44' } });
    });
    assert.ok(kinds(web, off).includes('color'));
  });
});

describe('same-browser structural check: what a control reads and shows', () => {
  it('flags a control whose visible text changed while its accessible name did not', () => {
    const web = page();
    const changed = edit(web, 'global-feed', (i) => {
      i.text = 'Global Feeds';
      i.shown = 'Global Feeds';
      i.rect.w = 117.7;
    });
    const r = compareTrees(web, changed);
    assert.equal(r.verdict, 'fail');
    assert.ok(r.findings.some((f) => f.kind === 'text' && /reads "Global Feeds"/.test(f.message)));
  });

  it('works with a capture from the older driver (no shown text): the control own text is compared', () => {
    const web = page({ state: false });
    const changed = edit(web, 'global-feed', (i) => {
      i.text = 'Global Feeds';
    });
    assert.ok(compareTrees(web, changed).findings.some((f) => f.kind === 'text'));
  });

  it('flags the text colour of a control (an active tab that lost its class)', () => {
    const web = page();
    const lost = edit(web, 'global-feed', (i) => {
      i.style = style({ fg: '#ababab', borders: { b: '2px #33aa44' } });
    });
    assert.ok(kinds(web, lost).includes('color'));
  });

  it('does not flag a text node split into pieces that reads the same', () => {
    const web = page();
    const split = edit(web, 'Favorited (3)', (i) => {
      i.text = 'Favorited ( 3 )';
    });
    assert.equal(compareTrees(web, split).verdict, 'pass');
  });
});

describe('same-browser structural check: state and style, with the newer driver on both sides', () => {
  it('aria-current dropped', () => {
    const web = page();
    const lost = edit(web, 'global-feed', (i) => {
      i.states = undefined;
    });
    const r = compareTrees(web, lost);
    assert.ok(r.findings.some((f) => f.kind === 'state' && /current/.test(f.message)));
  });

  it('checked, disabled, expanded and pressed differ', () => {
    const web = page();
    const a = edit(web, 'Remember me', (i) => {
      i.states = {};
    });
    assert.ok(kinds(web, a).includes('state'));
    const b = edit(web, 'Remember me', (i) => {
      i.states = { checked: true, disabled: true };
    });
    assert.ok(kinds(web, b).includes('state'));
    const c = edit(web, 'Your Feed', (i) => {
      i.states = { expanded: false };
    });
    assert.ok(kinds(web, c).includes('state'));
    const d = edit(web, 'Your Feed', (i) => {
      i.states = { pressed: true };
    });
    assert.ok(kinds(web, d).includes('state'));
  });

  it('a border of the active tab dropped, a different width or colour', () => {
    const web = page();
    const none = edit(web, 'global-feed', (i) => {
      i.style = style({ fg: '#33aa44' });
    });
    assert.ok(kinds(web, none).includes('style'));
    const wide = edit(web, 'global-feed', (i) => {
      i.style = style({ fg: '#33aa44', borders: { b: '4px #33aa44' } });
    });
    assert.ok(kinds(web, wide).includes('style'));
    const other = edit(web, 'global-feed', (i) => {
      i.style = style({ fg: '#33aa44', borders: { b: '2px #aa3344' } });
    });
    assert.ok(kinds(web, other).includes('style'));
  });

  it('underline and opacity', () => {
    const web = page();
    const u = edit(web, 'Your Feed', (i) => {
      i.style = style({ decoration: 'underline' });
    });
    assert.ok(kinds(web, u).includes('style'));
    const o = edit(web, 'Your Feed', (i) => {
      i.style = style({ opacity: 0.5 });
    });
    assert.ok(kinds(web, o).includes('style'));
  });

  it('is not judged when one side comes from the older driver (no fields to compare)', () => {
    const web = page();
    const old = page({ state: false });
    for (const i of old.items) {
      i.states = undefined;
      i.shown = undefined;
    }
    assert.deepEqual(kinds(web, old), []);
  });

  it('a clean pair of trees has no finding', () => {
    assert.equal(compareTrees(page(), page()).findings.length, 0);
  });
});
