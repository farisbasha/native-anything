import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import { type CompareResult, compareTrees } from '../src/modes/app/structural/compare.js';
import { roleModel } from '../src/modes/app/structural/roles.js';
import type { ElementTree, TreeItem } from '../src/modes/app/structural/types.js';

/**
 * Role capability model: a tree that cannot express a role distinction (Android uiautomator has no link role)
 * makes the comparator judge roles at the coarsest precision both sides can express, and say so in a note.
 * The planted-defect table below runs on the recorded trees of three samples (shiyi, notes, next); it proves
 * the coarser role check still catches defects that change an actionable into something else.
 */

const repo = path.resolve(import.meta.dirname, '../..');
const clone = <T>(x: T): T => JSON.parse(JSON.stringify(x));
const dirs: Record<string, [string, string]> = {
  shiyi: [
    'packs/react-web-to-expo/proof/shiyi-expo/captures/web',
    'packs/react-web-to-expo/proof/shiyi-expo/captures/android',
  ],
  notes: [
    'packs/react-web-to-expo/proof/notes-expo/captures/web',
    'packs/react-web-to-expo/proof/notes-expo/captures/android',
  ],
  next: ['packs/nextjs-to-expo/proof/captures/web-a', 'packs/nextjs-to-expo/proof/captures/and-a'],
};
const read = (d: string, s: string): ElementTree =>
  JSON.parse(fs.readFileSync(path.join(repo, d, `${s}.tree.json`), 'utf8'));
const states = (d: string) =>
  fs
    .readdirSync(path.join(repo, d))
    .filter((f) => f.endsWith('.tree.json'))
    .map((f) => f.slice(0, -10))
    .sort();

/** Findings as stable keys, so a planted defect is judged by what it ADDS to the faithful baseline. */
const keys = (r: CompareResult) => new Set(r.findings.map((f) => `${f.kind}|${f.message}`));
const added = (base: CompareResult, r: CompareResult) => [...keys(r)].filter((k) => !keys(base).has(k));

type Mutation = { id: string; apply: (t: ElementTree) => boolean };
const controls = (t: ElementTree) => t.items.filter((i) => i.interactive && i.role === 'button' && i.name);
const texts = (t: ElementTree) => t.items.filter((i) => i.role === 'text' && i.text.length > 2);

const mutations: Mutation[] = [
  {
    id: 'actionable-to-static-text',
    apply(t) {
      const c = controls(t)[0];
      if (!c) return false;
      c.role = 'text';
      c.interactive = false;
      c.text = c.name;
      return true;
    },
  },
  {
    id: 'actionable-to-textbox',
    apply(t) {
      const c = controls(t)[0];
      if (!c) return false;
      c.role = 'textbox';
      c.text = c.name;
      return true;
    },
  },
  {
    id: 'missing-control',
    apply(t) {
      const c = controls(t)[0];
      if (!c) return false;
      t.items = t.items.filter((i) => i !== c);
      return true;
    },
  },
  {
    id: 'changed-text',
    apply(t) {
      const x = texts(t)[0];
      if (!x) return false;
      x.text = `${x.text}!`;
      x.name = x.text;
      return true;
    },
  },
  {
    id: 'extra-text',
    apply(t) {
      const x = texts(t)[0];
      if (!x) return false;
      t.items.push({
        ...clone(x),
        id: 'zz',
        text: 'Beta preview',
        name: 'Beta preview',
        rect: { x: 40, y: 330, w: 80, h: 20 },
      });
      return true;
    },
  },
  {
    id: 'shifted-block',
    apply(t) {
      const moved = t.items.filter((i) => i.rect.y > 150 && i.rect.y < t.contentBottom - 90);
      for (const i of moved) i.rect.y += 40;
      return moved.length > 0;
    },
  },
  {
    id: 'smaller-control',
    apply(t) {
      const c = controls(t)[0];
      if (!c) return false;
      c.rect.h *= 0.6;
      return true;
    },
  },
];

describe('role capability model: units', () => {
  const web = { source: 'web', capabilities: undefined } as unknown as ElementTree;
  const android = { source: 'android-uiautomator', capabilities: undefined } as unknown as ElementTree;
  it('merges link and button only when a tree cannot tell them apart', () => {
    assert.equal(roleModel(web, clone(web)).limited('link', 'button'), false);
    const m = roleModel(web, android);
    assert.equal(m.limited('link', 'button'), true);
    assert.equal(m.family('link'), 'actionable');
    assert.equal(m.limited('button', 'textbox'), false);
    assert.equal(m.limited('link', 'text'), false);
    assert.notEqual(m.family('link'), m.family('heading'));
  });
  it('an explicit capability wins over the source default', () => {
    const a = { ...android, capabilities: { roleGroups: [] } } as ElementTree;
    assert.equal(roleModel(web, a).limited('link', 'button'), false);
  });
  it('groups of both trees merge transitively', () => {
    const a = { source: 'x', capabilities: { roleGroups: [['button', 'link']] } } as ElementTree;
    const b = { source: 'y', capabilities: { roleGroups: [['link', 'checkbox']] } } as ElementTree;
    const m = roleModel(a, b);
    assert.equal(m.family('button'), m.family('checkbox'));
  });
});

describe('role capability model: recorded samples', () => {
  for (const [sample, [wd, ad]] of Object.entries(dirs)) {
    it(`${sample}: faithful ports no longer fail on role; a note records the precision limit`, () => {
      let notes = 0;
      for (const s of states(wd)) {
        const r = compareTrees(read(wd, s), read(ad, s));
        assert.equal(r.findings.filter((f) => f.kind === 'role').length, 0, `${sample}/${s}`);
        notes += r.notes.length;
        for (const n of r.notes) assert.equal(n.severity, 'info');
      }
      if (sample !== 'shiyi') assert.ok(notes > 0, 'samples with links carry the note');
    });

    it(`${sample}: planted defects are still caught (a finding the faithful baseline lacks)`, () => {
      const caught: string[] = [];
      const missed: string[] = [];
      for (const m of mutations) {
        let tried = 0;
        let hit = 0;
        for (const s of states(wd)) {
          const web = read(wd, s);
          const cand = read(ad, s);
          const base = compareTrees(web, cand);
          const mut = clone(cand);
          if (!m.apply(mut)) continue;
          tried++;
          if (added(base, compareTrees(web, mut)).length > 0) hit++;
        }
        if (tried === 0) continue;
        (hit === tried ? caught : missed).push(`${m.id} ${hit}/${tried}`);
      }
      if (process.env.RWA_TABLE) console.log(`TABLE ${sample}: caught ${caught.join(', ')}`);
      assert.deepEqual(missed, [], `missed: ${missed.join(', ')}; caught: ${caught.join(', ')}`);
      assert.ok(caught.some((c) => c.startsWith('actionable-to-static-text')));
    });

    it(`${sample}: the planted actionable-to-text names the control`, () => {
      const s = states(wd)[0];
      const web = read(wd, s);
      const cand = read(ad, s);
      const mut = clone(cand);
      const label = controls(mut)[0]?.name;
      if (!label) return;
      mutations[0].apply(mut);
      const r = compareTrees(web, mut);
      assert.ok(
        r.findings.some(
          (f) => (f.kind === 'missing' || f.kind === 'role') && f.message.includes(label.slice(0, 6)),
        ),
        r.findings.map((f) => f.message).join('\n'),
      );
    });
  }

  it('a link turning into a button is NOT detectable on Android: info note, no finding', () => {
    const [wd, ad] = dirs.notes;
    const web = read(wd, 'list');
    const cand = read(ad, 'list');
    const r = compareTrees(web, cand);
    assert.ok(r.notes.some((n) => n.kind === 'role-precision' && /link\/button/.test(n.message)));
    assert.equal(r.findings.filter((f) => f.kind === 'role').length, 0);
  });

  it('web against web still reports link vs button (full precision)', () => {
    const [wd] = dirs.notes;
    const a = read(wd, 'list');
    const b = clone(a);
    const l = b.items.find((i: TreeItem) => i.role === 'link');
    assert.ok(l);
    l.role = 'button';
    const r = compareTrees(a, b);
    assert.ok(r.findings.some((f) => f.kind === 'role'));
    assert.equal(r.notes.length, 0);
  });
});
