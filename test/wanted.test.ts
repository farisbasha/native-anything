import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { describe, it } from 'node:test';

import type { CatalogEntry } from '../src/core/packs/catalog.js';
import { buildCatalog } from '../src/core/packs/catalog.js';
import { parseManifest } from '../src/core/packs/manifest.js';
import { renderPack } from '../src/core/packs/scaffold.js';
import {
  CATEGORIES,
  loadWanted,
  validateWanted,
  type WantedEntry,
  type WantedFile,
  wantedRows,
} from '../src/core/packs/wanted.js';

const repo = path.resolve(import.meta.dirname, '../..');
const file = loadWanted(repo) as WantedFile;

const entry = (over: Partial<WantedEntry> = {}): WantedEntry => ({
  id: 'alpha-to-beta',
  category: 'backend',
  from: { framework: 'express', name: 'Express' },
  to: { framework: 'hono', name: 'Hono' },
  proof: 'api',
  difficulty: 'S',
  difficulty_why: 'Small.',
  why: 'A reason.',
  ...over,
});
const fileWith = (entries: WantedEntry[]): WantedFile => ({ ...file, entries });
const pack = (id: string, status: CatalogEntry['status'], proof?: string): CatalogEntry =>
  ({ id, status, proof, path: `packs/${id}` }) as CatalogEntry;

describe('wanted catalogue (packs/wanted.yaml)', () => {
  it('the committed file is valid: unique ids, known categories, stacks or needs_stack, cards that exist', () => {
    assert.ok(file, 'packs/wanted.yaml is missing');
    assert.deepEqual(validateWanted(file, repo), []);
  });

  it('lists at least 120 pairs that have no pack yet, in every category', () => {
    const packs = new Set(fs.readdirSync(path.join(repo, 'packs')));
    const open = file.entries.filter((e) => !packs.has(e.id));
    assert.ok(open.length >= 120, `${open.length} open pairs`);
    for (const c of Object.keys(CATEGORIES))
      assert.ok(
        file.entries.some((e) => e.category === c),
        `no entry in ${c}`,
      );
  });

  it('every category and difficulty has its issue label in .github/labels.yml', () => {
    const labels = fs.readFileSync(path.join(repo, '.github/labels.yml'), 'utf8');
    for (const l of [
      'pack-wanted',
      ...Object.keys(CATEGORIES).map((c) => `wanted:${c}`),
      'difficulty:S',
      'difficulty:M',
      'difficulty:L',
    ])
      assert.ok(labels.includes(`- name: "${l}"`), l);
  });

  it('statuses come from the packs and the ledger, never from the file', () => {
    const f = fileWith([
      entry({ id: 'a-to-b' }),
      entry({ id: 'c-to-d', issue: 7, claim: { by: 'octocat', since: '2026-12-01' } }),
      entry({ id: 'e-to-f' }),
      entry({ id: 'g-to-h' }),
      entry({ id: 'i-to-j' }),
    ]);
    const rows = wantedRows(f, [
      pack('e-to-f', 'experimental'),
      pack('g-to-h', 'experimental', 'packs/g-to-h/proof/proof-report.v0.json'),
      pack('i-to-j', 'verified', 'packs/i-to-j/proof/proof-report.v0.json'),
    ]);
    assert.deepEqual(
      rows.map((r) => [r.id, r.status]),
      [
        ['a-to-b', 'wanted'],
        ['c-to-d', 'claimed'],
        ['e-to-f', 'in progress'],
        ['g-to-h', 'experimental'],
        ['i-to-j', 'verified'],
      ],
    );
    assert.equal(rows[0].card, file.cards.api);
  });

  it('every row of the real file joins with the real packs (a landed pack flips its row)', () => {
    const rows = wantedRows(file, buildCatalog(repo));
    const ids = new Set(fs.readdirSync(path.join(repo, 'packs')));
    for (const r of rows) {
      if (ids.has(r.id)) assert.notEqual(r.status, 'wanted', r.id);
      else assert.ok(r.status === 'wanted' || r.status === 'claimed', r.id);
    }
  });

  it('a claim expires after 30 days without a pull request', () => {
    const f = fileWith([entry({ issue: 3, claim: { by: 'octocat', since: '2026-11-01' } })]);
    assert.equal(wantedRows(f, [], new Date('2026-11-20'))[0].claimExpired, undefined);
    assert.equal(wantedRows(f, [], new Date('2026-12-15'))[0].claimExpired, true);
  });

  it('refuses a typed status, a gap without a reason, a wrong needs_stack and a duplicate id', () => {
    const bad = validateWanted(
      fileWith([
        { ...entry(), status: 'verified' } as unknown as WantedEntry,
        entry({ id: 'x-to-y', proof: 'gap' }),
        entry({ id: 'p-to-q', from: { framework: 'cobol', name: 'COBOL' } }),
        entry({ id: 'p-to-q' }),
        entry({ id: 'not-a-pack-id' }),
        entry({ id: 'r-to-s', sample: { url: 'https://example.org', licence: 'GPL-3.0' } }),
      ]),
      repo,
    ).join('\n');
    assert.match(bad, /alpha-to-beta: status is never typed/);
    assert.match(bad, /x-to-y: a gap entry must say/);
    assert.match(bad, /p-to-q: needs_stack must be \[from\]/);
    assert.match(bad, /p-to-q: duplicate id/);
    assert.match(bad, /not-a-pack-id: .*-to-/);
    assert.match(bad, /r-to-s: sample.licence "GPL-3.0"/);
  });

  it('every entry scaffolds a pack.yaml that parses (names with brackets and slashes included)', () => {
    for (const e of file.entries) {
      const y = renderPack({ name: e.id, wanted: e }).files.get('pack.yaml') ?? '';
      const m = parseManifest(y);
      assert.ok(m.ok, `${e.id}: ${m.ok ? '' : m.errors.join('; ')}`);
      if (m.ok) assert.equal(m.manifest.title, `${e.from.name} to ${e.to.name}`, e.id);
    }
  });

  it('rwa new pack <id> fills the pack from its entry; other ids render as before', () => {
    const w = file.entries.find((e) => e.proof === 'web' && e.sample) as WantedEntry;
    const y = renderPack({ name: w.id, wanted: w }).files.get('pack.yaml') ?? '';
    assert.match(y, new RegExp(`title: "${w.from.name} to ${w.to.name}"`));
    assert.match(y, new RegExp(`framework: ${w.from.framework}\\n`));
    assert.match(y, /^driver: web$/m);
    assert.ok(y.includes(`source: ${w.sample?.url}`));
    assert.ok(y.startsWith('# From the wanted catalogue'));
    const api = file.entries.find((e) => e.proof === 'api') as WantedEntry;
    assert.match(renderPack({ name: api.id, wanted: api }).files.get('pack.yaml') ?? '', /^mode: api$/m);
    // no entry: byte-identical to the plain scaffold (test/expected/pack-*.txt pin that one)
    assert.equal(
      renderPack({ name: 'alpha-to-beta' }).files.get('pack.yaml'),
      renderPack({ name: 'alpha-to-beta', wanted: entry({ id: 'other-to-pair' }) }).files.get('pack.yaml'),
    );
  });
});
