import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';

import * as lib from '../src/core/ledger/ledger.js';
import { writeEntry } from './helpers/ledger.js';
import { goldReport } from './helpers/pack.js';

const root = path.resolve(import.meta.dirname, '..', '..');
type Item = {
  pack: string;
  reportPath: string;
  siblings: string[];
  entry: { meta: { run: { id: string } } };
};
const { planRefresh, applyRefresh } = (await import(path.join(root, 'scripts', 'refresh-showcase.mjs'))) as {
  planRefresh: (root: string, ledger: unknown, lib: unknown, only?: string[]) => Item[];
  applyRefresh: (item: Item, download: (runId: string, dest: string) => boolean) => string;
};

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'refresh-showcase-'));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const gold = JSON.parse(fs.readFileSync(goldReport, 'utf8'));
const report = (pass: number) => {
  const r = JSON.parse(JSON.stringify(gold));
  r.summary = { ...r.summary, total: 5, pass, fail: 5 - pass, verdict: pass === 5 ? 'pass' : 'fail' };
  r.environment = { tools: { ios: '26.5' } };
  return `${JSON.stringify(r, null, 2)}\n`;
};

/** A repository with one pack whose committed report shows `shown` passes, and a ledger with a newer entry of `latest`. */
function setup(name: string, shown: number, latest: number, readme = '# Proof\n') {
  const repo = path.join(tmp, name);
  const pack = path.join(repo, 'packs', 'alpha-to-beta');
  fs.mkdirSync(path.join(pack, 'proof'), { recursive: true });
  fs.writeFileSync(
    path.join(pack, 'pack.yaml'),
    'id: alpha-to-beta\nproof:\n  report: proof/proof-report.v0.json\n',
  );
  fs.writeFileSync(path.join(pack, 'proof', 'proof-report.v0.json'), report(shown));
  fs.writeFileSync(path.join(pack, 'proof', 'findings.json'), '{"old":true}\n');
  fs.writeFileSync(path.join(pack, 'proof', 'README.md'), readme);
  const dir = path.join(repo, 'proofs');
  writeEntry(dir, {
    runId: '11',
    surface: 'ios',
    report: report(shown),
    recorded: '2026-12-17T01:00:00.000Z',
  });
  writeEntry(dir, {
    runId: '22',
    surface: 'ios',
    report: report(latest),
    recorded: '2026-12-18T01:00:00.000Z',
  });
  return { repo, pack, ledger: lib.loadLedger(dir) };
}
/** A fake `gh run download`: the run's artifact holds the report and a findings.json next to it. */
const artifact =
  (body: string, findings = '{"new":true}\n') =>
  (_run: string, dest: string) => {
    fs.mkdirSync(path.join(dest, 'api-proof'), { recursive: true });
    fs.writeFileSync(path.join(dest, 'api-proof', 'proof-report.v0.json'), body);
    fs.writeFileSync(path.join(dest, 'api-proof', 'findings.json'), findings);
    return true;
  };

describe('refresh-showcase: the committed report follows the ledger', () => {
  it('replaces a contradicted report with the newest entry of its surface, byte for byte, and its findings from the artifact', () => {
    const { repo, pack, ledger } = setup('stale', 5, 4);
    const plan = planRefresh(repo, ledger, lib);
    assert.equal(plan.length, 1);
    assert.equal(plan[0].entry.meta.run.id, '22');
    assert.equal(applyRefresh(plan[0], artifact(report(4))), '');
    assert.equal(fs.readFileSync(path.join(pack, 'proof', 'proof-report.v0.json'), 'utf8'), report(4));
    assert.equal(fs.readFileSync(path.join(pack, 'proof', 'findings.json'), 'utf8'), '{"new":true}\n');
    assert.equal(planRefresh(repo, ledger, lib).length, 0, 'nothing left to refresh');
  });

  it('leaves a report that matches the ledger alone', () => {
    const { repo, ledger } = setup('same', 4, 4);
    assert.equal(planRefresh(repo, ledger, lib).length, 0);
  });

  it('never touches a pack whose README names its showcase run', () => {
    const { repo, ledger } = setup('named', 5, 4, '# Proof\n\nShowcase run: 11\n');
    assert.equal(planRefresh(repo, ledger, lib).length, 0);
  });

  it('writes nothing when the artifact has no matching report or no sibling, or cannot be downloaded', () => {
    for (const [why, dl] of [
      ['another report in the artifact', artifact(report(3))],
      ['no download', () => false],
    ] as const) {
      const { repo, pack, ledger } = setup(`none-${why.length}`, 5, 4);
      const before = fs.readFileSync(path.join(pack, 'proof', 'proof-report.v0.json'), 'utf8');
      const [item] = planRefresh(repo, ledger, lib);
      assert.notEqual(applyRefresh(item, dl), '', why);
      assert.equal(fs.readFileSync(path.join(pack, 'proof', 'proof-report.v0.json'), 'utf8'), before, why);
      assert.equal(fs.readFileSync(path.join(pack, 'proof', 'findings.json'), 'utf8'), '{"old":true}\n', why);
    }
  });
});
