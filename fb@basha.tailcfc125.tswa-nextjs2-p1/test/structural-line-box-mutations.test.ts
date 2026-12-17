import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import { compareTrees, type Finding } from '../src/modes/app/structural/compare.js';
import { deriveTolerances, measureNoise } from '../src/modes/app/structural/noise.js';
import { textBoxMode } from '../src/modes/app/structural/sample.js';
import type { ElementTree, TreeItem } from '../src/modes/app/structural/types.js';

/**
 * The recorded fourth-sample captures after the port fix and the line-box measurement (Chrome 158 against the SM-A226B,
 * in-app tree source; proof/todomvc/rerun): the faithful port passes in line-box mode, the noise runs are clean, and ten planted
 * defects are caught offline on the recorded phone trees (no phone, no screenshot: line-box mode reads none).
 */
const dir = path.resolve(import.meta.dirname, '../../packs/react-web-to-expo/proof/todomvc/rerun');
const load = (side: string, state: string): ElementTree =>
  JSON.parse(fs.readFileSync(path.join(dir, side, `${state}.tree.json`), 'utf8'));
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const STATES = ['empty', 'todos', 'active', 'completed'];
const kinds = (fs: Finding[]) => [...new Set(fs.map((f) => f.kind))].sort();
/** Moves or resizes a text: its element box and its line box together, as a real layout change does. */
const moveText = (i: TreeItem, dy: number) => {
  i.rect.y += dy;
  if (i.textRect) i.textRect.y += dy;
};
const idx = (t: ElementTree, text: string) => {
  const i = t.items.findIndex((x) => x.text === text || x.name === text);
  assert.ok(i >= 0, `item ${text}`);
  return i;
};

describe('line-box check on the recorded todomvc captures', () => {
  for (const s of STATES)
    it(`${s}: faithful port passes with no findings, line-box mode`, () => {
      const ref = load('web-a', s);
      const cand = load('and-a', s);
      assert.equal(textBoxMode(ref, cand), 'lines');
      const r = compareTrees(ref, cand);
      assert.equal(r.verdict, 'pass', JSON.stringify(r.findings));
      assert.equal(r.findings.length, 0);
      assert.equal(r.coverage, 1);
    });

  it('noise: web twice and android twice match item for item and widen nothing', () => {
    const floors = [];
    for (const s of STATES)
      for (const side of [
        ['web-a', 'web-b'],
        ['and-a', 'and-b'],
      ]) {
        const f = measureNoise(load(side[0], s), load(side[1], s));
        assert.equal(f.unmatched, 0, `${side.join('/')} ${s}`);
        floors.push(f);
      }
    assert.deepEqual(deriveTolerances(floors), {
      position: 8,
      textSize: 0.15,
      boxSize: 0.1,
      sizeSlack: 4,
      color: 14,
      typeScale: 0.12,
    });
  });

  const base = () => ({ ref: load('web-a', 'todos'), cand: clone(load('and-a', 'todos')) });
  const mutations: Array<{
    name: string;
    expect: string[];
    apply: (c: ElementTree) => void;
    ref?: (r: ElementTree) => void;
  }> = [
    {
      name: 'missing text',
      expect: ['missing'],
      apply: (c) => c.items.splice(idx(c, 'Water the plants'), 1),
    },
    {
      name: 'changed text',
      expect: ['text'],
      apply: (c) => {
        const i = c.items[idx(c, 'Buy milk and eggs')];
        i.text = 'Buy milk and eggz';
        if (i.spans) i.spans = [{ ...i.spans[0], text: i.text }];
      },
    },
    {
      name: 'missing control',
      expect: ['missing'],
      apply: (c) => {
        const i = idx(c, 'Active');
        c.items.splice(i, 2); // the button and its label
      },
    },
    {
      name: 'extra text',
      expect: ['extra'],
      apply: (c) =>
        c.items.push({
          id: 'x1',
          role: 'text',
          name: '',
          text: 'Sync everything',
          rect: { x: 15, y: 300, w: 120, h: 20 },
          depth: 1,
          interactive: false,
        } as TreeItem),
    },
    {
      name: 'swapped order',
      expect: ['order'],
      apply: (c) => {
        const a = c.items[idx(c, 'Buy milk and eggs')];
        const b = c.items[idx(c, 'Water the plants')];
        const dy = b.rect.y - a.rect.y;
        moveText(a, dy);
        moveText(b, -dy);
      },
    },
    {
      name: 'shifted block',
      expect: ['position'],
      apply: (c) => {
        for (const t of ['Buy milk and eggs', 'Write the weekly report']) moveText(c.items[idx(c, t)], 40);
      },
    },
    {
      name: 'larger type',
      expect: ['size', 'type-scale'],
      apply: (c) => {
        const i = c.items[idx(c, 'Read two chapters')];
        i.rect.h *= 1.35;
        if (i.textRect) {
          i.textRect.h *= 1.35;
          i.textRect.w *= 1.35;
        }
        if (i.style) i.style.fontSize = 33;
      },
    },
    {
      name: 'smaller control',
      expect: ['size'],
      apply: (c) => {
        c.items[idx(c, 'Completed')].rect.h = 14;
      },
    },
    {
      name: 'wrong text colour',
      expect: ['color'],
      apply: (c) => {
        const i = c.items[idx(c, 'Read two chapters')];
        if (i.style) i.style.fg = '#d04040';
      },
    },
    {
      name: 'wrong background colour (control, colours injected as the screenshot sampler would set them)',
      expect: ['background'],
      ref: (r) => {
        r.items[idx(r, 'Completed')].style = { ...r.items[idx(r, 'Completed')].style, bg: '#ffffff' };
      },
      apply: (c) => {
        c.items[idx(c, 'Completed')].style = { ...c.items[idx(c, 'Completed')].style, bg: '#ffd9d9' };
      },
    },
    {
      name: 'accessibility label removed (the original has it visually hidden)',
      expect: ['missing'],
      apply: (c) => {
        c.items.splice(idx(c, 'Toggle All Input'), 1);
      },
    },
  ];
  for (const m of mutations)
    it(`catches: ${m.name}`, () => {
      const { ref, cand } = base();
      const r0 = clone(ref);
      if (m.ref) m.ref(r0);
      const c0 = clone(cand);
      if (m.ref) m.ref(c0); // same colour on both sides first: the baseline for the planted change
      m.apply(c0);
      const r = compareTrees(r0, c0);
      assert.equal(r.verdict, 'fail');
      for (const k of m.expect)
        assert.ok(
          kinds(r.findings).includes(k as Finding['kind']),
          `${m.name}: ${k} in ${kinds(r.findings)}`,
        );
      assert.ok(
        r.findings.every((f) => f.hint.length > 10),
        'every finding carries a fix hint',
      );
    });
});
