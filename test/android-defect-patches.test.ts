import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

// examples/<port>/defect-patches.json (planted by scripts/android-defect-patch.mjs, scored through defects.json): every edit applies
// to the port exactly once, changes something, and has an entry in defects.json under the same id.
const examples = path.join(path.resolve(import.meta.dirname, '../..'), 'examples');
const dirs = fs
  .readdirSync(examples)
  .filter((d) => fs.existsSync(path.join(examples, d, 'defect-patches.json')));

describe('app defect patch tables', () => {
  it('exist for the Streakly Compose and Flutter ports', () =>
    assert.ok(dirs.includes('streakly-compose') && dirs.includes('streakly-flutter')));
  for (const d of dirs) {
    it(`${d}: every edit applies exactly once and is scored`, () => {
      const table = JSON.parse(fs.readFileSync(path.join(examples, d, 'defect-patches.json'), 'utf8'));
      const scored = JSON.parse(fs.readFileSync(path.join(examples, d, 'defects.json'), 'utf8'));
      const ids = new Set<string>();
      for (const p of table.defects as { id: string; file: string; old: string; new: string }[]) {
        assert.ok(!ids.has(p.id), `duplicate ${p.id}`);
        ids.add(p.id);
        const text = fs.readFileSync(path.join(examples, d, p.file), 'utf8');
        assert.equal(
          text.split(p.old).length - 1,
          1,
          `${p.id}: old text must occur exactly once in ${p.file}`,
        );
        assert.notEqual(p.old, p.new, `${p.id}: changes nothing`);
      }
      assert.deepEqual(
        new Set((scored.defects as { id: string }[]).map((x) => x.id)),
        ids,
        'defects.json and defect-patches.json list the same ids',
      );
      assert.ok(ids.size >= 12, `${ids.size} defects, at least 12 are planted`);
    });
  }
});
