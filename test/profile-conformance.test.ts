import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

const repo = path.resolve(import.meta.dirname, '../..');
const profilesDir = path.join(repo, 'src/modes/app/profiles');

/** Profiles that predate the contributor checklist; new profiles must meet every rule below. */
const LEGACY = new Set(['rn-expo', 'swiftui', 'compose']);

const profiles = fs
  .readdirSync(profilesDir, { withFileTypes: true })
  .filter((e) => e.isDirectory())
  .map((e) => e.name);

describe('profile conformance (what `rwa new profile` promises a contributor)', () => {
  for (const name of profiles.filter((p) => !LEGACY.has(p))) {
    const dir = path.join(profilesDir, name);

    it(`${name}: has a build.ts that exports a build function`, () => {
      const f = path.join(dir, 'build.ts');
      assert.ok(fs.existsSync(f), 'build.ts is missing');
      assert.match(fs.readFileSync(f, 'utf8'), /export (async )?function build\w*\(/);
    });

    it(`${name}: has a README with the one-command check`, () => {
      const f = path.join(dir, 'README.md');
      assert.ok(fs.existsSync(f), 'README.md is missing');
      assert.match(fs.readFileSync(f, 'utf8'), /node --test dist\/test\/profile-/);
    });

    it(`${name}: has test/profile-${name}.test.ts with no test.todo left`, () => {
      const f = path.join(repo, `test/profile-${name}.test.ts`);
      assert.ok(fs.existsSync(f), `test/profile-${name}.test.ts is missing`);
      assert.doesNotMatch(fs.readFileSync(f, 'utf8'), /test\.todo\(/);
    });

    it(`${name}: no TODO(profile) markers left`, () => {
      const stack = [dir];
      const hits: string[] = [];
      while (stack.length) {
        const d = stack.pop() as string;
        for (const e of fs.readdirSync(d, { withFileTypes: true })) {
          const p = path.join(d, e.name);
          if (e.isDirectory()) stack.push(p);
          else if (/TODO\(profile\)/.test(fs.readFileSync(p, 'utf8'))) hits.push(path.relative(repo, p));
        }
      }
      assert.deepEqual(hits, []);
    });

    it(`${name}: a module table, when present, has an effort and a note on every entry`, async () => {
      const f = path.join(dir, 'inventory/modules.ts');
      if (!fs.existsSync(f)) return;
      const mod = await import(path.join(repo, 'dist/src/modes/app/profiles', name, 'inventory/modules.js'));
      assert.ok(Array.isArray(mod.MODULE_TABLE) && mod.MODULE_TABLE.length > 0, 'MODULE_TABLE is empty');
      for (const e of mod.MODULE_TABLE) {
        assert.ok(['drop', 'easy', 'medium', 'hard'].includes(e.effort), `${e.match} effort ${e.effort}`);
        assert.ok(typeof e.note === 'string' && e.note.length >= 8, `${e.match} needs a note`);
        assert.ok(e.match.length > 0 && e.match.every((m: string) => m.length > 0));
      }
    });
  }

  it('a scaffolded profile fails this check until the contributor fills it in (the template carries TODO(profile))', () => {
    const tpl = fs.readFileSync(path.join(repo, 'templates/profile/app/build.ts.tpl'), 'utf8');
    assert.match(tpl, /TODO\(profile\)/);
  });
});
