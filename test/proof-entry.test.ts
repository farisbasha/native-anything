import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath, pathToFileURL } from 'node:url';

// The proof posters print a ledger entry's numbers through brand/src/proof-entry.mjs; these tests pin what it derives and
// that a tampered report or a changed snapshot is caught.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
type Derived = Record<string, unknown> & {
  pass: number;
  total: number;
  states: number;
  viewports: string[];
  structurePct: number;
  diffPxMax: number;
  consoleClean: boolean;
  stateResults: Record<string, string>;
};
const load = async () =>
  (await import(pathToFileURL(path.join(root, 'brand/src/proof-entry.mjs')).href)) as {
    deriveProofEntry: (dir: string, key: string) => Derived;
    diffProofEntry: (a: unknown, b: unknown) => string[];
  };

const KEY = 'react-vite-to-nextjs/2026-12-17-123-demo';
function ledger(
  results: Array<{ id: string; diffPx?: number; coverage?: number; console?: string; status?: string }>,
  { badSha = false } = {},
) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-proof-entry-'));
  const base = path.join(dir, ...KEY.split('/'));
  fs.mkdirSync(base, { recursive: true });
  const pass = results.filter((r) => (r.status ?? 'pass') === 'pass').length;
  const report = {
    noiseFloor: { status: 'measured', worstClusterPx: 0 },
    comparator: { thresholds: { pixelBudgetPx: 0, pixelBudgetSource: 'noise-floor' } },
    results: results.map((r) => ({
      id: r.id,
      status: r.status ?? 'pass',
      metrics: {
        diffPx: r.diffPx ?? 0,
        structure: { coverage: r.coverage ?? 1 },
        console: r.console ?? 'pass',
      },
    })),
    summary: { total: results.length, pass, verdict: pass === results.length ? 'pass' : 'fail' },
  };
  const raw = JSON.stringify(report);
  fs.writeFileSync(path.join(base, 'report.json'), raw);
  const sha256 = badSha ? '0'.repeat(64) : crypto.createHash('sha256').update(raw).digest('hex');
  const meta = {
    pack: 'react-vite-to-nextjs',
    app: 'demo',
    result: 'pass',
    run: { id: '123', url: 'https://example.invalid/runs/123' },
    report: { file: 'report.json', sha256 },
    original: { repo: 'https://github.com/o/r', sha: 'e36b31a8112d' },
    provenance: 'attested',
    waivers: 0,
  };
  fs.writeFileSync(path.join(base, 'meta.json'), JSON.stringify(meta));
  return dir;
}

test('derives the poster numbers from a ledger entry', async () => {
  const { deriveProofEntry } = await load();
  const dir = ledger([
    { id: 'a@desktop-1280' },
    { id: 'a@galaxy-a22-5g', diffPx: 3 },
    { id: 'b@desktop-1280', coverage: 0.987 },
    { id: 'b@galaxy-a22-5g', console: 'fail' },
  ]);
  const e = deriveProofEntry(dir, KEY);
  assert.equal(e.pass, 4);
  assert.equal(e.total, 4);
  assert.equal(e.states, 2);
  assert.deepEqual(e.viewports, ['desktop-1280', 'galaxy-a22-5g']);
  assert.equal(e.structurePct, 98.7);
  assert.equal(e.diffPxMax, 3);
  assert.equal(e.consoleClean, false);
  assert.equal(e.stateResults['a@desktop-1280'], 'pass');
});

test('a report that does not match its recorded sha256 is refused', async () => {
  const { deriveProofEntry } = await load();
  assert.throws(() => deriveProofEntry(ledger([{ id: 'a@desktop-1280' }], { badSha: true }), KEY), /sha256/);
});

test('a state missing at one viewport is refused (the states x viewports wording would be wrong)', async () => {
  const { deriveProofEntry } = await load();
  assert.throws(
    () =>
      deriveProofEntry(
        ledger([{ id: 'a@desktop-1280' }, { id: 'a@galaxy-a22-5g' }, { id: 'b@desktop-1280' }]),
        KEY,
      ),
    /states x/,
  );
});

test('a snapshot that differs from the ledger entry is reported field by field', async () => {
  const { deriveProofEntry, diffProofEntry } = await load();
  const live = deriveProofEntry(ledger([{ id: 'a@desktop-1280' }, { id: 'a@galaxy-a22-5g' }]), KEY);
  assert.deepEqual(diffProofEntry(live, live), []);
  const d = diffProofEntry({ ...live, pass: 1 }, live);
  assert.equal(d.length, 1);
  assert.match(d[0], /^pass: snapshot 1, ledger 2$/);
});

test('the committed proof poster snapshot matches the ledger when the ledger is present', async () => {
  const { deriveProofEntry, diffProofEntry } = await load();
  const dir = process.env.RWA_LEDGER ?? path.join(root, 'proofs');
  const snapFile = path.join(root, 'brand/posters/proof-entries.json');
  if (!fs.existsSync(dir) || !fs.existsSync(snapFile)) return;
  const snap = JSON.parse(fs.readFileSync(snapFile, 'utf8')).entries as Record<string, unknown>;
  for (const [key, e] of Object.entries(snap))
    assert.deepEqual(diffProofEntry(e, deriveProofEntry(dir, key)), [], key);
});
