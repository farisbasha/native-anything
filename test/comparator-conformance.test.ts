import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import { conformanceFile, defaultFixture } from '../src/commands/conformance.js';
import { renderComparator } from '../src/core/packs/scaffold.js';
import {
  type ComparatorKit,
  type ConformanceResult,
  conformanceProblems,
  runConformance,
} from '../src/modes/app/comparators/kit.js';
import { KITS } from '../src/modes/app/comparators/registry.js';

const repo = path.resolve(import.meta.dirname, '../..');
const committedDir = path.join(repo, 'docs/trust');

// One generic conformance test for EVERY registered comparator: a contributor who adds a registry line gets it for free.
for (const entry of KITS) {
  describe(`comparator conformance: ${entry.id}`, () => {
    const kit = entry.build(defaultFixture()) as ComparatorKit<unknown> | null;
    it('builds from the shipped fixture', () => assert.ok(kit, 'no kit'));
    if (!kit) return;
    const result = runConformance(kit);
    const text = `${JSON.stringify(result, null, 2)}\n`;
    const file = path.join(committedDir, conformanceFile(entry.id));

    it('passes every clean recorded input and raises no false alarm', () => {
      assert.equal(result.summary.cleanFalseAlarms, 0);
      assert.equal(result.summary.falseAlarms, 0);
    });
    it('catches every planted defect it is applied to', () => assert.deepEqual(result.summary.missedIds, []));
    it('has unique case ids and at least five planted defect types', () => {
      const ids = [...kit.planted, ...kit.benign].map((c) => c.id);
      assert.equal(new Set(ids).size, ids.length);
      assert.ok(kit.planted.length >= 5);
    });
    it('is deterministic', () => assert.equal(`${JSON.stringify(runConformance(kit), null, 2)}\n`, text));
    it('has a current committed table (rwa conformance <id> --out docs/trust)', () => {
      assert.ok(fs.existsSync(file), `${file} missing`);
      const committed = fs.readFileSync(file, 'utf8');
      assert.deepEqual(conformanceProblems(result, JSON.parse(committed), committed, text), []);
    });
  });
}

describe('conformanceProblems', () => {
  const base = (over: Partial<ConformanceResult['summary']>): ConformanceResult =>
    ({
      summary: {
        plantedTrials: 10,
        caught: 10,
        catchRate: 100,
        benignTrials: 5,
        falseAlarms: 0,
        cleanFalseAlarms: 0,
        missedIds: [],
        ...over,
      },
    }) as ConformanceResult;
  it('flags a catch rate below the committed one (ratchet)', () => {
    assert.ok(
      conformanceProblems(base({ catchRate: 90 }), base({}), 'a', 'a').some((p) =>
        p.includes('catch rate fell'),
      ),
    );
  });
  it('flags a false alarm and a stale table', () => {
    assert.ok(conformanceProblems(base({ falseAlarms: 1 }), null).some((p) => p.includes('benign')));
    assert.ok(conformanceProblems(base({}), base({}), 'old', 'new').some((p) => p.includes('stale')));
  });
});

describe('rwa new comparator', () => {
  it('renders the module, the kit and a test with no unresolved variables', () => {
    const { files } = renderComparator({ id: 'my-check' });
    assert.deepEqual([...files.keys()].sort(), [
      '../../../../test/comparator-my-check.test.ts',
      'README.md',
      'compare.ts',
      'kit.ts',
    ]);
    for (const v of files.values()) assert.ok(!v.includes('{{'));
    assert.ok(files.get('compare.ts')?.includes('myCheckComparator'));
  });
  it('rejects a bad id', () => assert.throws(() => renderComparator({ id: 'My Check' })));
});
