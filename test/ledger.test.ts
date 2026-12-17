import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { after, describe, it } from 'node:test';

import { addEntry } from '../src/core/ledger/add.js';
import { loadLedger, resolveLedgerDir, validateMeta } from '../src/core/ledger/ledger.js';
import { proofStatus } from '../src/core/ledger/status.js';
import { ledgerOf, writeEntry } from './helpers/ledger.js';
import { goldReport, repo, tmpRoot } from './helpers/pack.js';

const tmp = tmpRoot();
after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const cli = path.join(repo, 'dist/src/cli.js');
const SHA = 'b'.repeat(40);
const RUN = { id: '777', url: 'https://github.com/farisbasha/rewrite-anything/actions/runs/777' };
let n = 0;

/** A judge-job artifact folder: the report (optional) and proof-meta.json. */
function artifact(opts: { report?: string | null; meta?: Record<string, unknown> } = {}): string {
  const dir = path.join(tmp, `art${n++}`);
  fs.mkdirSync(dir, { recursive: true });
  if (opts.report !== null)
    fs.writeFileSync(
      path.join(dir, 'proof-report.v0.json'),
      opts.report ?? fs.readFileSync(goldReport, 'utf8'),
    );
  fs.writeFileSync(
    path.join(dir, 'proof-meta.json'),
    JSON.stringify({
      pack: 'alpha-to-beta',
      kind: 'prove',
      mode: 'api',
      judgeSha: SHA,
      portTree: 'c'.repeat(40),
      ...opts.meta,
    }),
  );
  return dir;
}
const add = (a: string, ledgerDir: string, over: Partial<Parameters<typeof addEntry>[0]> = {}) =>
  addEntry({
    artifactDir: a,
    ledgerDir,
    run: RUN,
    event: 'workflow_dispatch',
    judgeOnMain: () => true,
    ...over,
  });
const ledgerDir = () => path.join(tmp, `ledger${n++}`);

describe('ledger: publish step (addEntry)', () => {
  it('writes an entry whose verdict comes from the report, with a matching hash', () => {
    const d = ledgerDir();
    const r = add(artifact(), d);
    assert.equal(r.meta.result, 'pass');
    assert.equal(r.meta.provenance, 'attested');
    assert.equal(r.meta.port.tree, 'c'.repeat(40));
    const l = loadLedger(d);
    assert.equal(l.entries.length, 1);
    assert.equal(l.entries[0].counts, true);
    assert.deepEqual(validateMeta(l.entries[0].meta, 'alpha-to-beta'), []);
  });

  it('a pull request run, or a judge commit that is not on main, never writes the ledger', () => {
    const d = ledgerDir();
    assert.throws(() => add(artifact(), d, { event: 'pull_request' }), /never write the ledger/);
    assert.throws(() => add(artifact(), d, { event: 'pull_request_target' }), /never write the ledger/);
    assert.throws(() => add(artifact(), d, { judgeOnMain: () => false }), /not on main/);
    assert.equal(fs.existsSync(d), false, 'nothing was written');
  });

  it('a failing report is recorded as fail; a missing or invalid report as error', () => {
    const rep = JSON.parse(fs.readFileSync(goldReport, 'utf8'));
    rep.summary.verdict = 'fail';
    rep.summary.pass -= 1;
    rep.summary.fail += 1;
    rep.results[0].status = 'fail';
    assert.equal(add(artifact({ report: JSON.stringify(rep) }), ledgerDir()).meta.result, 'fail');
    const none = add(artifact({ report: null }), ledgerDir());
    assert.equal(none.meta.result, 'error');
    assert.match(fs.readFileSync(none.reportPath, 'utf8'), /no report/);
    assert.equal(add(artifact({ report: '{"schema":"x"}' }), ledgerDir()).meta.result, 'error');
  });

  it('a report the port dropped next to the real one is not read: only proof-report.v0.json counts', () => {
    const a = artifact({ report: null });
    fs.writeFileSync(path.join(a, 'report.json'), fs.readFileSync(goldReport, 'utf8'));
    assert.equal(add(a, ledgerDir()).meta.result, 'error');
  });

  it('an iOS proof carries the shared-user label into the catalog', () => {
    const d = ledgerDir();
    const r = add(artifact({ meta: { isolation: 'shared-user' } }), d);
    assert.equal(r.meta.isolation, 'shared-user');
    assert.equal(
      add(artifact({ meta: { isolation: 'anything-else' } }), ledgerDir()).meta.isolation,
      undefined,
    );
  });

  it('records the application a proof ran on; the field is a slug, and absent means the first application', () => {
    const d = ledgerDir();
    const r = add(artifact({ meta: { app: 'driftnote' } }), d);
    assert.equal(r.meta.app, 'driftnote');
    assert.deepEqual(validateMeta(r.meta, 'alpha-to-beta'), []);
    assert.equal(add(artifact(), ledgerDir()).meta.app, undefined);
    assert.throws(() => add(artifact({ meta: { app: 'Drift Note' } }), ledgerDir()), /app must be/);
    assert.match(validateMeta({ ...r.meta, app: '../x' }, 'alpha-to-beta').join(), /app must be/);
  });

  it('one run that proves two applications writes two entries, and both count', () => {
    const d = ledgerDir();
    const now = new Date('2026-12-17T08:30:00Z');
    const first = add(artifact({ meta: { mode: 'web' } }), d, { now });
    const second = add(artifact({ meta: { mode: 'web', app: 'tennis-shop' } }), d, { now });
    assert.equal(first.folder, `2026-12-17-${RUN.id}`, 'the first application keeps the old folder name');
    assert.equal(second.folder, `2026-12-17-${RUN.id}-tennis-shop`);
    const l = loadLedger(d);
    assert.equal(l.skipped.length, 0);
    assert.deepEqual(
      l.forPack('alpha-to-beta').map((e) => e.meta.app ?? ''),
      ['tennis-shop', ''],
    );
    const st = proofStatus(l, 'alpha-to-beta', now);
    assert.deepEqual(st.apps.map((a) => [a.app, a.passing]).sort(), [
      ['', true],
      ['tennis-shop', true],
    ]);
    // the same application twice in one run is still refused
    assert.throws(
      () => add(artifact({ meta: { mode: 'web', app: 'tennis-shop' } }), d, { now }),
      /already exists/,
    );
  });

  it('entries are append-only and the meta must be well formed', () => {
    const d = ledgerDir();
    const a = artifact();
    const now = new Date('2026-12-16T10:00:00Z');
    add(a, d, { now });
    assert.throws(() => add(a, d, { now }), /already exists/);
    assert.throws(() => add(artifact({ meta: { pack: 'Bad_Pack' } }), ledgerDir()), /pack/);
    assert.throws(() => add(artifact({ meta: { judgeSha: 'main' } }), ledgerDir()), /full commit hash/);
    assert.throws(() => add(artifact({ meta: { kind: 'sideways' } }), ledgerDir()), /kind/);
  });
});

describe('ledger: reading and status', () => {
  it('skips junk folders and refuses entries whose hash, pack or run does not match', () => {
    const d = ledgerDir();
    writeEntry(d, {});
    writeEntry(d, { tamper: true });
    fs.mkdirSync(path.join(d, 'alpha-to-beta', 'junk'), { recursive: true });
    const l = loadLedger(d);
    assert.equal(l.entries.filter((e) => e.counts).length, 1);
    assert.equal(l.entries.filter((e) => !e.counts).length, 1);
    assert.equal(l.skipped.length, 1);
    const k = writeEntry(d, { runId: '9' });
    const mf = path.join(d, k, 'meta.json');
    const m = JSON.parse(fs.readFileSync(mf, 'utf8'));
    m.run.url = 'https://github.com/someone-else/fork/actions/runs/9';
    fs.writeFileSync(mf, JSON.stringify(m));
    assert.match(
      loadLedger(d)
        .entries.find((e) => e.key === k)
        ?.problems.join() ?? '',
      /run\.url/,
    );
    m.run.url = 'https://github.com/farisbasha/rewrite-anything/actions/runs/9';
    m.pack = 'other-to-pack';
    fs.writeFileSync(mf, JSON.stringify(m));
    assert.match(
      loadLedger(d)
        .entries.find((e) => e.key === k)
        ?.problems.join() ?? '',
      /does not match its folder/,
    );
  });

  it('an attested entry without an attestation block does not count', () => {
    const d = ledgerDir();
    const k = writeEntry(d, {});
    const mf = path.join(d, k, 'meta.json');
    const m = JSON.parse(fs.readFileSync(mf, 'utf8'));
    delete m.attestation;
    fs.writeFileSync(mf, JSON.stringify(m));
    assert.equal(loadLedger(d).entries[0].counts, false);
  });

  it('reports a changed port without demoting', () => {
    const l = ledgerOf(tmp, 'port', [{ portTree: 'a'.repeat(40) }]);
    const now = new Date('2026-12-20T00:00:00Z');
    assert.equal(proofStatus(l, 'alpha-to-beta', now, 'a'.repeat(40)).portChanged, false);
    const st = proofStatus(l, 'alpha-to-beta', now, 'd'.repeat(40));
    assert.equal(st.portChanged, true);
    assert.deepEqual(st.reasons, []);
  });

  it('RWA_LEDGER and --ledger point at the folder; ./proofs is the default', () => {
    const root = path.join(tmp, 'resolve');
    fs.mkdirSync(path.join(root, 'proofs'), { recursive: true });
    assert.equal(resolveLedgerDir(root), path.join(root, 'proofs'));
    assert.equal(resolveLedgerDir(path.join(tmp, 'nowhere')), undefined);
    assert.equal(resolveLedgerDir(root, path.join(tmp, 'nowhere')), undefined);
  });
});

describe('ledger: command line', () => {
  const run = (...a: string[]) => spawnSync(process.execPath, [cli, ...a], { cwd: repo, encoding: 'utf8' });
  it('list, show and verify work on a ledger folder; verify fails on a tampered report', () => {
    const d = ledgerDir();
    writeEntry(d, { runId: '1' });
    assert.match(run('ledger', 'list', '--ledger', d).stdout, /alpha-to-beta\/.*prove.*pass.*attested/);
    assert.match(run('ledger', 'show', 'alpha-to-beta', '--ledger', d).stdout, /run https:\/\/github.com/);
    assert.equal(run('ledger', 'verify', '--ledger', d).status, 0);
    writeEntry(d, { runId: '2', tamper: true });
    const v = run('ledger', 'verify', '--ledger', d);
    assert.equal(v.status, 1);
    assert.match(v.stderr, /sha256/);
  });

  it('pack check --ledger prints the computed status', () => {
    const d = ledgerDir();
    const none = run('pack', 'check', 'packs/express-to-fastify', '--ledger', d);
    assert.match(none.stdout, /experimental/);
  });
});

describe('ledger: a run a person cancelled (proposal, docs/proof-ledger.md#cancelled-runs)', () => {
  const failing = () => {
    const rep = JSON.parse(fs.readFileSync(goldReport, 'utf8'));
    rep.summary.verdict = 'fail';
    rep.summary.pass -= 1;
    rep.summary.fail += 1;
    rep.results[0].status = 'fail';
    return JSON.stringify(rep);
  };
  it('is recorded as cancelled with who cancelled it, unless something had already failed', () => {
    const none = add(artifact({ report: null }), ledgerDir(), { cancelledBy: 'farisbasha' });
    assert.equal(none.meta.result, 'cancelled');
    assert.equal(none.meta.cancelledBy, 'farisbasha');
    assert.equal(
      add(artifact(), ledgerDir(), { cancelledBy: 'x' }).meta.result,
      'cancelled',
      'a pass cut short is not a pass',
    );
    const failed = add(artifact({ report: failing() }), ledgerDir(), { cancelledBy: 'x' });
    assert.equal(failed.meta.result, 'fail', 'a failure before the cancel counts');
    assert.equal(failed.meta.cancelledBy, undefined);
    assert.throws(() => add(artifact(), ledgerDir(), { cancelledBy: '$(id)' }), /GitHub login/);
    assert.equal(
      add(artifact({ report: null }), ledgerDir()).meta.result,
      'error',
      'without a person it stays an error',
    );
  });

  it('only a cancelled entry names a person', () => {
    const d = ledgerDir();
    const key = writeEntry(d, { result: 'cancelled', noCancelledBy: true });
    const meta = JSON.parse(fs.readFileSync(path.join(d, key, 'meta.json'), 'utf8'));
    assert.match(validateMeta(meta).join(), /cancelledBy is set exactly when/);
    assert.deepEqual(validateMeta({ ...meta, cancelledBy: 'a' }), []);
    assert.match(validateMeta({ ...meta, result: 'pass', cancelledBy: 'a' }).join(), /cancelledBy/);
  });

  const now = new Date('2026-12-20T00:00:00.000Z');
  const status = (entries: Parameters<typeof ledgerOf>[2]) =>
    proofStatus(ledgerOf(tmp, `cancel${n++}`, entries), 'alpha-to-beta', now);
  const at = (day: number) => `2026-12-1${day}T00:00:00.000Z`;

  it('does not decide: the proof before it does, and it is listed', () => {
    const st = status([{ recorded: at(1) }, { recorded: at(2), result: 'cancelled' }]);
    assert.deepEqual(st.reasons, []);
    assert.equal(st.cancelled.length, 1);
    assert.equal(st.entry?.meta.result, 'pass');
    const failed = status([
      { recorded: at(1), result: 'fail' },
      { recorded: at(2), result: 'cancelled' },
    ]);
    assert.match(failed.reasons.join(), /failed/, 'a cancel never hides a failing proof before it');
  });

  it(`cancelling every new proof does not keep an old pass alive (${2} in a row demote)`, () => {
    const st = status([
      { recorded: at(1) },
      { recorded: at(2), result: 'cancelled' },
      { recorded: at(3), result: 'cancelled' },
    ]);
    assert.match(st.reasons.join(), /last 2 proofs were cancelled/);
    const again = status([
      { recorded: at(1), result: 'cancelled' },
      { recorded: at(2) },
      { recorded: at(3), result: 'cancelled' },
    ]);
    assert.deepEqual(again.reasons, [], 'only cancels after the deciding proof count');
  });

  it('a timeout is not a person: only the annotation "The run was canceled by @login." names one', async () => {
    const { cancelledBy } = (await import(path.join(repo, 'scripts', 'run-cancelled-by.mjs'))) as {
      cancelledBy(m: string[]): string;
    };
    assert.equal(
      cancelledBy(['The run was canceled by @farisbasha.', 'The operation was canceled.']),
      'farisbasha',
    );
    assert.equal(
      cancelledBy(['The job running on runner X has exceeded the maximum execution time of 150 minutes.']),
      '',
    );
    assert.equal(cancelledBy(['The run was canceled by @a.', 'The run was canceled by @b.']), '');
    assert.equal(cancelledBy(['The run was canceled by @a; rm -rf.']), '');
    // a port can print the cancel line itself, then hang: GitHub's time-limit annotation still makes it an error
    assert.equal(
      cancelledBy([
        'The run was canceled by @farisbasha.',
        'The job running on runner X has exceeded the maximum execution time of 20 minutes.',
      ]),
      '',
    );
  });
});
