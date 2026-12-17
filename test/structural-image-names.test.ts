import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { compareTrees } from '../src/modes/app/structural/compare.js';
import {
  type ElementTree,
  type Rect,
  TREE_SCHEMA,
  type TreeItem,
} from '../src/modes/app/structural/types.js';

/**
 * An image's accessible name (alt, aria-label) draws nothing: an emptied alt changes neither the screenshot nor the geometry,
 * so only the name can show it (#306). Found by the vue-to-react source mutants (avatar alt removed) and by the planted
 * defect lost-alt-text of wordpress-to-nextjs (web run 50080034951 passed 54 of 54 with every content image's alt emptied).
 */

const image = (id: string, name: string, rect: Rect, kind = 'img'): TreeItem => ({
  id,
  role: 'image',
  name,
  text: '',
  rect,
  depth: 2,
  interactive: false,
  kind,
});
const heading = (id: string): TreeItem => ({
  id,
  role: 'heading',
  name: 'Image Alignment',
  text: 'Image Alignment',
  rect: { x: 20, y: 40, w: 300, h: 40 },
  depth: 1,
  interactive: false,
  style: { fg: '#1c1f23', fontSize: 32, source: 'css' },
});
const tree = (items: TreeItem[], source = 'web'): ElementTree => ({
  schema: TREE_SCHEMA,
  source,
  viewport: { w: 1280, h: 900, scale: 1 },
  contentTop: 0,
  contentBottom: 900,
  items,
  capabilities: { textBox: 'lines' },
});
const AT = { x: 100, y: 200, w: 580, h: 300 };
const imageFindings = (a: ElementTree, b: ElementTree) =>
  compareTrees(a, b).findings.filter((f) => f.ref?.role === 'image' || f.cand?.role === 'image');

describe('structural: image names (alt, aria-label) on web trees', () => {
  it('the same alt on both sides: no finding', () => {
    const a = tree([heading('h'), image('i', 'Image Alignment 580x300', AT)]);
    const b = tree([heading('h'), image('i', 'Image Alignment 580x300', AT)]);
    assert.deepEqual(imageFindings(a, b), []);
    assert.equal(compareTrees(a, b).verdict, 'pass');
  });

  it('an emptied alt fails, naming the original alt', () => {
    const a = tree([heading('h'), image('i', 'Image Alignment 580x300', AT)]);
    const b = tree([heading('h'), image('i', '', AT)]);
    const f = imageFindings(a, b);
    assert.equal(f.length, 1);
    assert.equal(f[0].severity, 'error');
    assert.match(f[0].message, /"Image Alignment 580x300" is without a name in the port/);
    assert.equal(compareTrees(a, b).verdict, 'fail');
  });

  it('a changed alt and an alt the original does not have both fail', () => {
    const a = tree([image('i', 'canola', AT), image('j', '', { x: 700, y: 200, w: 100, h: 100 })]);
    const b = tree([image('i', 'canola2', AT), image('j', 'decoration', { x: 700, y: 200, w: 100, h: 100 })]);
    const f = imageFindings(a, b);
    assert.equal(f.length, 2);
    assert.ok(f.some((x) => /named "canola2"/.test(x.message)));
    assert.ok(f.some((x) => /\(no name\) is named "decoration"/.test(x.message)));
  });

  it('an icon that loses its aria-label fails (an svg is an image too)', () => {
    const a = tree([image('s', 'Open menu', { x: 10, y: 10, w: 24, h: 24 }, 'svg')]);
    const b = tree([image('s', '', { x: 10, y: 10, w: 24, h: 24 }, 'svg')]);
    assert.equal(imageFindings(a, b).length, 1);
  });

  it('a web original against a native port: image names are not compared (other name computation)', () => {
    const a = tree([image('i', 'Avatar', AT)]);
    const b = tree([image('i', '', AT)], 'rn-tree');
    assert.deepEqual(
      imageFindings(a, b).filter((f) => f.kind === 'text'),
      [],
    );
  });
});
