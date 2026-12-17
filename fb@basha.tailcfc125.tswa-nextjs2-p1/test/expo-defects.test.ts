import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';
import { pathToFileURL } from 'node:url';

const repo = path.resolve(import.meta.dirname, '../..');
const proof = path.join(repo, 'packs/react-web-to-expo/proof');
const read = (f: string) => JSON.parse(fs.readFileSync(f, 'utf8'));

interface Defect {
  id: string;
  state: string;
  file: string;
  find: string;
  replace: string;
  mistake: string;
  expect: string[];
  element: string;
}
interface Found {
  kind: string;
  message: string;
  ref?: { label: string };
}
const tool = (await import(pathToFileURL(path.join(repo, 'scripts/expo-defects.mjs')).href)) as {
  plant(source: string, d: Defect): string;
  judge(
    d: Defect,
    clean: Found[],
    state?: { findings: Found[]; notCaptured?: boolean },
  ): { result: string; findings: Found[] };
};

const union = /export type FindingKind =([\s\S]*?);/.exec(
  fs.readFileSync(path.join(repo, 'src/modes/app/structural/compare.ts'), 'utf8'),
)?.[1];
const kinds = new Set([...(union ?? '').matchAll(/'([a-z-]+)'/g)].map((m) => m[1]));

describe('seeded defects of the web-to-Expo samples', () => {
  const lists = fs.readdirSync(proof).filter((d) => fs.existsSync(path.join(proof, d, 'defects.json')));
  it('covers at least two samples', () => assert.ok(lists.length >= 2));

  for (const sample of lists)
    it(`${sample}: every defect changes the port, in a state of the flow, with kinds the judge knows`, () => {
      const { defects } = read(path.join(proof, sample, 'defects.json')) as { defects: Defect[] };
      const ci = read(path.join(proof, sample, 'ci.json'));
      const states = read(path.join(repo, ci.flow)).states.map((s: { name: string }) => s.name);
      assert.ok(defects.length >= 12);
      assert.equal(new Set(defects.map((d) => d.id)).size, defects.length);
      for (const d of defects) {
        const source = fs.readFileSync(path.join(repo, ci.port, d.file), 'utf8');
        assert.notEqual(tool.plant(source, d), source, d.id);
        assert.ok(states.includes(d.state), `${d.id}: ${d.state}`);
        for (const k of d.expect) assert.ok(kinds.has(k), `${d.id}: ${k}`);
        new RegExp(d.element, 'i');
      }
    });

  const d: Defect = {
    id: 'x',
    state: 's',
    file: 'f',
    find: 'a',
    replace: 'b',
    mistake: '',
    expect: ['color'],
    element: 'Save',
  };
  const hit = { kind: 'color', message: 'text colour differs', ref: { label: 'Save' } };
  it('counts a finding of the expected kind on the element, and nothing else', () => {
    assert.equal(tool.judge(d, [], { findings: [hit] }).result, 'caught');
    assert.equal(tool.judge(d, [hit], { findings: [hit] }).result, 'missed');
    assert.equal(
      tool.judge(d, [], { findings: [{ ...hit, ref: { label: 'Cancel' } }] }).result,
      'other finding only',
    );
    assert.equal(
      tool.judge(d, [], { findings: [{ ...hit, kind: 'position' }] }).result,
      'other finding only',
    );
    assert.equal(tool.judge(d, [], { findings: [] }).result, 'missed');
  });
  it('a defect that was not captured is an error, never a catch', () => {
    assert.equal(tool.judge(d, [], undefined).result, 'error');
    assert.equal(tool.judge(d, [], { findings: [hit], notCaptured: true }).result, 'error');
  });
  it('refuses a defect whose place is gone', () => assert.throws(() => tool.plant('zzz', d), /not in f/));
});
