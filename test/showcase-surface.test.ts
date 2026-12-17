import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import { entryApp, entrySurface, loadLedger, PRIMARY_APP } from '../src/core/ledger/ledger.js';
import { writeEntry } from './helpers/ledger.js';
import { goldReport } from './helpers/pack.js';

const root = path.resolve(import.meta.dirname, '..', '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'showcase-'));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const { showcaseMismatch, reportSurface } = (await import(path.join(root, 'scripts', 'showcase.mjs'))) as {
  showcaseMismatch: (...a: unknown[]) => string;
  reportSurface: (r: unknown) => string | undefined;
};

type Lib = { entryApp: unknown; PRIMARY_APP: string; entrySurface: unknown };
type E = { meta: { run: { id: string } } };
const shownApi = (await import(path.join(root, 'scripts', 'showcase.mjs'))) as {
  shownEntry: (entries: unknown[], lib: Lib, reportPath: string | undefined) => E | undefined;
  shownBySurface: (entries: unknown[], lib: Lib) => Record<string, E>;
};

const gold = JSON.parse(fs.readFileSync(goldReport, 'utf8'));
/** A report with a given pass count and the environment of a run on `surface`. */
const report = (surface: 'ios' | 'android', pass: number) => {
  const r = JSON.parse(JSON.stringify(gold));
  r.summary = { ...r.summary, total: 5, pass, fail: 5 - pass, verdict: pass === 5 ? 'pass' : 'fail' };
  r.environment = { tools: surface === 'ios' ? { ios: '26.5' } : { emulator: 'api34' } };
  return JSON.stringify(r);
};

describe('check-proofs: the showcase report is compared with the newest entry of its own surface', () => {
  const dir = path.join(tmp, 'ledger');
  const pack = path.join(tmp, 'packs', 'alpha-to-beta');
  fs.mkdirSync(path.join(pack, 'proof'), { recursive: true });
  // iOS pass (older), Android fail (newer): the old rule compared an iOS showcase with the newer Android entry
  writeEntry(dir, {
    runId: '1',
    surface: 'ios',
    workflow: 'iOS proof (hosted macOS)',
    report: report('ios', 5),
    recorded: '2026-12-17T01:00:00.000Z',
  });
  writeEntry(dir, {
    runId: '2',
    surface: 'android',
    workflow: 'Android proof (hosted emulator)',
    report: report('android', 4),
    recorded: '2026-12-17T02:00:00.000Z',
  });
  const entries = loadLedger(dir).forPack('alpha-to-beta');
  const show = (r: string) => {
    const f = path.join(pack, 'proof', 'proof-report.v0.json');
    fs.writeFileSync(f, r);
    return showcaseMismatch(pack, f, entries, tmp, entrySurface);
  };

  it('reads the surface from the environment of the run', () => {
    assert.equal(reportSurface(JSON.parse(report('ios', 5))), 'ios');
    assert.equal(reportSurface(JSON.parse(report('android', 4))), 'android');
    assert.equal(reportSurface({ mode: 'api' }), 'api');
    assert.equal(reportSurface({ environment: { tools: { chrome: '1' } } }), 'web');
    assert.equal(reportSurface({}), undefined);
  });

  it('an iOS showcase that matches the newest iOS entry passes, though a newer Android entry differs', () => {
    assert.equal(show(report('ios', 5)), '');
  });

  it('an Android showcase is held to the Android entry', () => {
    assert.equal(show(report('android', 4)), '');
    assert.match(show(report('android', 5)), /latest android ledger entry \(run 2\)/);
  });

  it('an iOS showcase that no longer matches the newest iOS entry is reported with the surface named', () => {
    assert.match(show(report('ios', 3)), /latest ios ledger entry \(run 1\)/);
  });

  it('a showcase of a surface with no entry claims nothing the ledger can contradict', () => {
    const only = loadLedger(path.join(tmp, 'ledger'))
      .forPack('alpha-to-beta')
      .filter((e) => e.meta.run.id === '2');
    const f = path.join(pack, 'proof', 'proof-report.v0.json');
    fs.writeFileSync(f, report('ios', 5));
    assert.equal(showcaseMismatch(pack, f, only, tmp, entrySurface), '');
  });

  it('a report that does not say its surface is compared with the newest entry, as before', () => {
    const r = JSON.parse(report('ios', 5));
    delete r.environment;
    assert.match(show(JSON.stringify(r)), /run 2/);
  });
});

describe('shown numbers come from the first application, whatever a second application recorded later', () => {
  const dir = path.join(tmp, 'ledger-apps');
  const pack = path.join(tmp, 'packs', 'gamma-to-delta');
  fs.mkdirSync(path.join(pack, 'proof'), { recursive: true });
  const r7 = JSON.parse(report('ios', 5));
  r7.summary = { ...r7.summary, total: 7, pass: 7, fail: 0, verdict: 'pass' };
  writeEntry(dir, {
    pack: 'gamma-to-delta',
    runId: '10',
    surface: 'ios',
    workflow: 'iOS proof (hosted macOS)',
    report: report('ios', 5),
    recorded: '2026-12-17T01:00:00.000Z',
  });
  writeEntry(dir, {
    pack: 'gamma-to-delta',
    runId: '11',
    surface: 'android',
    workflow: 'Android proof (hosted emulator)',
    report: report('android', 4),
    recorded: '2026-12-17T02:00:00.000Z',
  });
  // a NEWER proof of a second application (7 of 7) must not replace the first application's numbers
  writeEntry(dir, {
    pack: 'gamma-to-delta',
    app: 'second-app',
    runId: '12',
    surface: 'ios',
    workflow: 'iOS proof (hosted macOS)',
    report: JSON.stringify(r7),
    recorded: '2026-12-17T03:00:00.000Z',
  });
  const lib = { entryApp, PRIMARY_APP, entrySurface };
  const entries = () => loadLedger(dir).forPack('gamma-to-delta');
  const { shownEntry, shownBySurface } = shownApi;

  it("picks the first application on the showcase report's surface", () => {
    const f = path.join(pack, 'proof', 'proof-report.v0.json');
    fs.writeFileSync(f, report('ios', 5));
    assert.equal(shownEntry(entries(), lib, f)?.meta.run.id, '10');
  });

  it('without a showcase report, the newest first-application entry, never the second application', () => {
    assert.equal(shownEntry(entries(), lib, undefined)?.meta.run.id, '11');
  });

  it('per surface, the first application only', () => {
    const s = shownBySurface(entries(), lib);
    assert.equal(s.ios?.meta.run.id, '10');
    assert.equal(s.android?.meta.run.id, '11');
  });

  it('a pack proven only on a second application still shows that one', () => {
    const only = entries().filter((e) => e.meta.run.id === '12');
    assert.equal(shownEntry(only, lib, undefined)?.meta.run.id, '12');
  });
});
