import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { it } from 'node:test';

const repo = path.resolve(import.meta.dirname, '../..');
const pack = path.join(repo, 'packs/expo-to-swiftui');

it('expo-to-swiftui pack has the PLAN section 9 shape', () => {
  const yaml = fs.readFileSync(path.join(pack, 'pack.yaml'), 'utf8');
  for (const key of ['id:', 'from:', 'to:', 'mode:', 'maintainers:', 'tested_versions:']) {
    assert.ok(yaml.includes(key), `pack.yaml needs ${key}`);
  }
  assert.ok(!/^status:/m.test(yaml), 'status is computed from the proof ledger, never typed');
  assert.match(yaml, /^id: expo-to-swiftui$/m);
  for (const f of ['SKILL.md', 'AGENTS.md', 'poster.json', 'mappings/README.md', 'checklists/pre-port.md']) {
    assert.ok(fs.existsSync(path.join(pack, f)), `missing ${f}`);
  }
  for (const d of ['mappings', 'checklists', 'examples', 'proof', 'snippets']) {
    assert.ok(fs.statSync(path.join(pack, d)).isDirectory(), `missing ${d}/`);
  }
  JSON.parse(fs.readFileSync(path.join(pack, 'poster.json'), 'utf8'));
});

it('relative links inside the pack resolve', () => {
  const missing: string[] = [];
  const walk = (d: string): string[] =>
    fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => {
      const p = path.join(d, e.name);
      return e.isDirectory() ? walk(p) : p.endsWith('.md') ? [p] : [];
    });
  for (const f of walk(pack)) {
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/\]\(((?:\.\.?\/)[^)#]+)(?:#[^)]*)?\)/g)) {
      if (!fs.existsSync(path.resolve(path.dirname(f), m[1])))
        missing.push(`${path.relative(repo, f)} -> ${m[1]}`);
    }
  }
  assert.deepEqual(missing, []);
});

it('proof paths in pack.yaml exist', () => {
  const yaml = fs.readFileSync(path.join(pack, 'pack.yaml'), 'utf8');
  for (const m of yaml.matchAll(/^\s+(?:report|board): (\S+)/gm)) {
    assert.ok(fs.existsSync(path.resolve(pack, m[1])), `missing ${m[1]}`);
  }
});
