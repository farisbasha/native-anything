import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { COMMANDS } from '../../src/commands/index.js';
import { loadTypes } from '../../src/core/contrib/types.js';
import { LEGACY_NAME_RE } from '../../src/core/legacy-names.js';

// The contributor cards (harness/contrib/<type>.md) in the rule format of the harness design: one `##` per rule with
// id, when, level, check, then Do / Don't / Why. Checked here until `rwa rules lint` covers harness/contrib.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const types = loadTypes(root);
const read = (rel: string) => fs.readFileSync(path.join(root, rel), 'utf8');
const cards = [
  ...types.types.flatMap((t) =>
    [t.card as string, ...(t.cards ?? [])].map((file) => ({
      id: t.id,
      file,
      allowed: [...t.must_pass, t.scaffold ?? '', ...(t.scaffold_api ?? []), ...(t.tools ?? [])],
    })),
  ),
  { id: 'pull-request', file: 'harness/contrib/pull-request.md', allowed: [] as string[] },
];
/** Commands every card may name. */
const SHARED = ['rwa pr ready', 'rwa agents sync'];
const norm = (c: string) => c.replace(/\{[^}]+\}|<[^>]+>/g, '<>').trim();

test('every type has a card under 60 lines', () => {
  for (const c of cards) {
    assert.ok(c.file, `${c.id}: no card in types.yaml`);
    const lines = read(c.file).trimEnd().split('\n').length;
    assert.ok(lines < 60, `${c.file}: ${lines} lines`);
  }
});

test("cards follow the rule format: unique ids, metadata, Do / Don't / Why", () => {
  const seen = new Set<string>();
  for (const c of cards) {
    const rules = read(c.file).split(/^## /m).slice(1);
    assert.ok(rules.length >= 3, `${c.file}: at least three rules`);
    for (const r of rules) {
      const id = r.split(' ')[0];
      // a type's extra cards may add a suffix: contrib.pack-api.01 is a card of type pack
      assert.match(id, new RegExp(`^contrib\\.${c.id}(-[a-z]+)?\\.\\d{2}$`), `${c.file}: id ${id}`);
      assert.ok(!seen.has(id), `duplicate ${id}`);
      seen.add(id);
      assert.match(
        r,
        new RegExp(`^- when: type=${c.id}, step=(understand|choose|scaffold|implement|prove|submit)$`, 'm'),
        id,
      );
      assert.match(r, /^- level: (must|should)$/m, id);
      assert.match(r, /^- check: \S/m, id);
      for (const k of ['Do:', "Don't:", 'Why:']) assert.match(r, new RegExp(`^${k}`, 'm'), `${id}: ${k}`);
      assert.ok(r.split(/\s+/).length <= 120, `${id}: over 120 words`);
    }
  }
});

test("every command a card names is in its type's must_pass or scaffold", () => {
  for (const c of cards) {
    const allowed = new Set([...c.allowed, ...SHARED].filter(Boolean).map(norm));
    for (const m of read(c.file).matchAll(/`((?:rwa|npm|node|[A-Z_]+=\S+ npm) [^`]*)`/g))
      assert.ok(
        allowed.has(norm(m[1])) || m[1].startsWith('rwa pr ready '),
        `${c.file}: \`${m[1]}\` is not a command of type ${c.id}`,
      );
  }
});

test('cards use plain words: no hedges, em dashes, emoji or old names', () => {
  for (const c of cards) {
    const t = read(c.file);
    assert.doesNotMatch(t, /\btry to\b|where possible|\bgenerally\b/i, c.file);
    assert.doesNotMatch(t, /—|\p{Extended_Pictographic}/u, c.file);
    assert.doesNotMatch(t, LEGACY_NAME_RE, c.file);
  }
});

test('the first card of a type with more cards names each of them, in order', () => {
  for (const t of types.types.filter((x) => x.cards?.length)) {
    const text = read(t.card as string);
    let at = -1;
    for (const f of t.cards ?? []) {
      const short = f.replace(/^harness\/contrib\//, '');
      const i = text.indexOf(`\`${short}\``);
      assert.ok(i > at, `${t.card}: names \`${short}\` after the card before it`);
      at = i;
    }
  }
});

test('every rwa command a type teaches in tools exists', () => {
  for (const t of types.types)
    for (const c of t.tools ?? []) {
      const m = /^rwa (\S+)/.exec(c);
      if (m) assert.ok(COMMANDS[m[1]] || ['web', 'mcp'].includes(m[1]), `${t.id}: ${c}`);
    }
});
