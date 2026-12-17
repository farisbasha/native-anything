import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

// The seeded-defect patch tables (examples/<pair>/rig/mutants.json, run by scripts/api-proof/mutants.mjs): every patch
// must apply to the port exactly once, and every pair must plant the same defect ids so the tables stay comparable.
const root = path.resolve(import.meta.dirname, '../..');
const examples = path.join(root, 'examples');
const dirs = fs
  .readdirSync(examples)
  .filter((d) => fs.existsSync(path.join(examples, d, 'rig/mutants.json')));

describe('seeded-defect patch tables', () => {
  it('exist for the three Next.js ports', () => {
    for (const t of ['express', 'hono', 'fastify']) assert.ok(dirs.includes(`api-nextjs-api-to-${t}`), t);
  });
  for (const d of dirs) {
    it(`${d}: every patch applies exactly once and a miss carries its reason`, () => {
      const proof = JSON.parse(fs.readFileSync(path.join(examples, d, 'proof.json'), 'utf8'));
      const table = JSON.parse(fs.readFileSync(path.join(examples, d, 'rig/mutants.json'), 'utf8'));
      assert.equal(table.schema, 'rewrite-anything/seeded-defect-patches@0');
      const ids = new Set<string>();
      for (const m of table.defects) {
        assert.ok(!ids.has(m.id), `duplicate ${m.id}`);
        ids.add(m.id);
        const file = path.join(examples, d, proof.portDir, table.root || 'src', m.file);
        assert.ok(fs.existsSync(file), `${m.id}: ${m.file} missing`);
        const n = fs.readFileSync(file, 'utf8').split(m.old).length - 1;
        assert.equal(n, 1, `${m.id}: old text occurs ${n} times in ${m.file}`);
        assert.notEqual(m.old, m.new, `${m.id}: the patch changes nothing`);
        if (m.expectedCaught === false)
          assert.ok(m.missReason, `${m.id}: an expected miss needs a missReason`);
      }
    });
  }
  it('the three Next.js ports plant the same defect ids', () => {
    const idsOf = (t: string) =>
      JSON.parse(fs.readFileSync(path.join(examples, `api-nextjs-api-to-${t}`, 'rig/mutants.json'), 'utf8'))
        .defects.map((m: { id: string }) => m.id)
        .sort();
    assert.deepEqual(idsOf('hono'), idsOf('express'));
    assert.deepEqual(idsOf('fastify'), idsOf('express'));
    assert.equal(idsOf('express').length, 12);
  });
});
