import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import {
  type CompareOptions,
  compareTrees,
  DEFAULT_TOLERANCES,
  deltaE,
  type Finding,
  similarity,
} from '../src/modes/app/structural/compare.js';
import { deriveTolerances, measureNoise } from '../src/modes/app/structural/noise.js';
import type { ElementTree, TreeItem } from '../src/modes/app/structural/types.js';

const repo = path.resolve(import.meta.dirname, '../..');
const load = (n: string): ElementTree =>
  JSON.parse(fs.readFileSync(path.join(repo, 'test/fixtures/structural', n), 'utf8'));
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));

/** What a faithful native render of the same screen looks like: status bar offset, small metric drift. */
function faithfulNative(web: ElementTree): ElementTree {
  const t = clone(web);
  t.source = 'android-uiautomator';
  t.contentTop = 24;
  t.contentBottom = 800;
  t.viewport = { w: 360, h: 824, scale: 2 };
  for (const i of t.items) {
    i.rect.y += 24;
    // Drift is the same for everything on one visual row (a real renderer shifts a row, not each glyph):
    // up to +-1.5 dp and +-3 % size.
    const d = ((Math.round(i.rect.y / 10) * 7) % 5) - 2;
    i.rect.x += d * 0.75;
    i.rect.y += d * 0.5;
    i.rect.w *= 1 + d * 0.015;
    i.rect.h *= 1 + d * 0.01;
  }
  return t;
}

const kinds = (fs: Finding[]) => [...new Set(fs.map((f) => f.kind))].sort();
const find = (t: ElementTree, pred: (i: TreeItem) => boolean) => {
  const hit = t.items.find(pred);
  assert.ok(hit, 'fixture item exists');
  return hit;
};

describe('structural comparator: faithful ports pass', () => {
  for (const name of ['shiyi-home.tree.json', 'shiyi-daily.tree.json']) {
    it(`${name}: identical tree is a perfect match`, () => {
      const t = load(name);
      const r = compareTrees(t, clone(t));
      assert.equal(r.verdict, 'pass');
      assert.equal(r.coverage, 1);
      assert.equal(r.counts.missing + r.counts.extra, 0);
    });

    it(`${name}: status-bar offset and small metric drift still pass`, () => {
      const web = load(name);
      const r = compareTrees(web, faithfulNative(web));
      assert.equal(r.verdict, 'pass', r.findings.map((f) => f.message).join('\n'));
    });
  }

  it('a string split into per-character spans on one side equals one Text on the other', () => {
    const web = load('shiyi-daily.tree.json');
    const merged = clone(web);
    // web has "1","1" style digit spans for options; native draws "11" as one Text. Emulate the reverse too.
    const digits = merged.items.filter((i) => i.role === 'text' && /^\d$/.test(i.text));
    assert.ok(digits.length >= 2, 'fixture has per-digit spans');
    const r = compareTrees(merged, web);
    assert.equal(r.verdict, 'pass');
    // splitting a one-run text into two touching halves must not change the verdict
    const split = clone(web);
    const target = find(split, (i) => i.role === 'text' && i.text === '每日练习');
    const half = target.rect.w / 2;
    const second: TreeItem = {
      ...clone(target),
      id: 'split',
      text: '练习',
      rect: { ...target.rect, x: target.rect.x + half, w: half },
    };
    target.text = '每日';
    target.rect.w = half;
    split.items.push(second);
    assert.equal(compareTrees(web, split).verdict, 'pass');
  });

  it('ignores listed texts (system overlays)', () => {
    const web = load('shiyi-home.tree.json');
    const n = clone(web);
    n.items.push({
      id: 'dev',
      role: 'text',
      name: '',
      text: 'Expo Go dev menu',
      rect: { x: 40, y: 500, w: 100, h: 20 },
      depth: 1,
      interactive: false,
    });
    assert.equal(compareTrees(web, n).verdict, 'fail');
    assert.equal(compareTrees(web, n, { ignoreText: ['Expo Go dev menu'] }).verdict, 'pass');
  });
});

describe('structural comparator: seeded defects are caught (mutation table)', () => {
  const web = load('shiyi-home.tree.json');
  const run = (mutate: (t: ElementTree) => void, opts: CompareOptions = {}) => {
    const native = faithfulNative(web);
    mutate(native);
    return compareTrees(web, native, opts);
  };
  const defects: Array<{ name: string; expect: string[]; mutate: (t: ElementTree) => void }> = [
    {
      name: 'missing text',
      expect: ['missing'],
      mutate: (t) => {
        t.items = t.items.filter((i) => i.text !== '一年级下册');
      },
    },
    {
      name: 'missing button',
      expect: ['missing'],
      mutate: (t) => {
        t.items = t.items
          .filter((i) => i.name !== '专项练习 选一个题型')
          .filter((i) => !i.text.includes('专项练习') && !i.text.includes('选一个题型') && i.text !== '◇');
      },
    },
    {
      name: 'wrong text',
      expect: ['text'],
      mutate: (t) => {
        find(t, (i) => i.text === '每天一点点，数字会越来越熟。').text = '每天一点点，数字会越来越熟练。';
      },
    },
    {
      name: 'extra text',
      expect: ['extra'],
      mutate: (t) => {
        t.items.push({
          id: 'x',
          role: 'text',
          name: '',
          text: 'Beta',
          rect: { x: 300, y: 120, w: 40, h: 20 },
          depth: 1,
          interactive: false,
        });
      },
    },
    {
      name: 'swapped order of two cards',
      expect: ['order', 'position'],
      mutate: (t) => {
        const a = t.items.filter(
          (i) => i.text === '每日练习' || i.text === '10 道小题' || i.name.startsWith('每日练习'),
        );
        const b = t.items.filter(
          (i) => i.text === '专项练习' || i.text === '选一个题型' || i.name.startsWith('专项练习'),
        );
        const dy = 184; // card height + gap
        for (const i of a) i.rect.y += dy;
        for (const i of b) i.rect.y -= dy;
      },
    },
    {
      name: 'block shifted 40 dp down',
      expect: ['position'],
      mutate: (t) => {
        for (const i of t.items) if (i.rect.y > 300) i.rect.y += 40;
      },
    },
    {
      name: 'title 35 % larger',
      expect: ['size'],
      mutate: (t) => {
        const h = find(t, (i) => i.role === 'heading');
        h.rect.w *= 1.35;
        h.rect.h *= 1.35;
      },
    },
    {
      name: 'card 30 % shorter',
      expect: ['size'],
      mutate: (t) => {
        const c = find(t, (i) => i.interactive && i.name.startsWith('每日练习'));
        c.rect.h *= 0.7;
      },
    },
    {
      name: 'button rendered as plain text',
      expect: [], // a control that lost its role is a missing control plus an extra text
      mutate: (t) => {
        const b = find(t, (i) => i.interactive && i.name === '回首页');
        b.interactive = false;
        b.role = 'text';
        b.text = '回首页';
      },
    },
    {
      name: 'row turned into column',
      expect: ['relation', 'position'],
      mutate: (t) => {
        const top = t.items.filter((i) => i.rect.y < 120 + 24 && i.interactive);
        const second = top.find((i) => i.name === '回首页');
        assert.ok(second);
        second.rect.y += 60;
      },
    },
  ];

  for (const d of defects) {
    it(`catches: ${d.name}`, () => {
      const r = run(d.mutate);
      assert.equal(r.verdict, 'fail');
      for (const k of d.expect)
        assert.ok(
          kinds(r.findings).includes(k as Finding['kind']),
          `expected ${k}, got ${kinds(r.findings)}`,
        );
      for (const f of r.findings) assert.ok(f.hint.length > 10, 'every finding carries a fix hint');
    });
  }

  it('button rendered as a link: caught between two full-precision trees, a platform limit against Android', () => {
    const web = load('shiyi-home.tree.json');
    const asLink = (t: ElementTree) => {
      find(t, (i) => i.interactive && i.name === '回首页').role = 'link';
    };
    const sameSource = clone(web);
    asLink(sameSource);
    assert.ok(kinds(compareTrees(web, sameSource).findings).includes('role'));
    // uiautomator has no link role (see test/role-families.test.ts): not a finding, an info note
    const android = faithfulNative(web);
    asLink(android);
    const r = compareTrees(web, android);
    assert.ok(!kinds(r.findings).includes('role'));
    assert.ok(r.notes.some((n) => n.kind === 'role-precision'));
  });

  it('catches a wrong text colour and a wrong card background when colours are sampled', () => {
    const w = load('shiyi-home.tree.json');
    for (const i of w.items) i.style = { ...i.style, source: 'pixels' };
    const base = faithfulNative(w);
    assert.equal(compareTrees(w, base).verdict, 'pass');
    const textMut = clone(base);
    find(textMut, (i) => i.text === '一年级下册').style = {
      ...find(w, (i) => i.text === '一年级下册').style,
      fg: '#d9480f',
    };
    assert.ok(kinds(compareTrees(w, textMut).findings).includes('color'));
    const boxMut = clone(base);
    const card = find(boxMut, (i) => i.interactive && i.name.startsWith('每日练习'));
    card.style = { ...card.style, bg: '#ffe0e0' };
    assert.ok(kinds(compareTrees(w, boxMut).findings).includes('background'));
  });

  it('a slightly different colour inside the tolerance is not a defect', () => {
    const w = load('shiyi-home.tree.json');
    for (const i of w.items) i.style = { ...i.style, source: 'pixels' };
    const n = faithfulNative(w);
    const t = find(n, (i) => i.text === '一年级下册');
    t.style = { ...t.style, fg: '#657689' }; // 63748a nudged
    assert.equal(compareTrees(w, n).verdict, 'pass');
  });
});

describe('structural comparator: noise floor', () => {
  it('same tree twice has zero noise; derived tolerances never drop below the platform floor', () => {
    const t = load('shiyi-home.tree.json');
    const noise = measureNoise(t, clone(t));
    assert.deepEqual(
      [noise.position, noise.textSize, noise.boxSize, noise.color, noise.unmatched],
      [0, 0, 0, 0, 0],
    );
    const tol = deriveTolerances([noise]);
    assert.deepEqual(tol, DEFAULT_TOLERANCES);
  });

  it('measured noise only widens tolerances', () => {
    const t = load('shiyi-home.tree.json');
    const jitter = clone(t);
    for (const i of jitter.items) i.rect.x += 7;
    const noise = measureNoise(t, jitter);
    assert.ok(noise.position >= 7);
    const tol = deriveTolerances([noise]);
    assert.ok(tol.position >= 14);
    assert.equal(tol.textSize, DEFAULT_TOLERANCES.textSize);
  });
});

describe('structural comparator: helpers', () => {
  it('deltaE is 0 for equal colours and grows with difference', () => {
    assert.equal(deltaE('#336699', '#336699'), 0);
    assert.ok(deltaE('#000000', '#ffffff') > 90);
    assert.ok(deltaE('#63748a', '#657689') < 3);
  });
  it('similarity scores edits', () => {
    assert.equal(similarity('abc', 'abc'), 1);
    assert.ok(similarity('每天一点点', '每天一点') > 0.7);
    assert.ok(similarity('abc', 'xyz') < 0.1);
  });
});
