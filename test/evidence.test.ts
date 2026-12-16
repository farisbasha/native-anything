import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { after, describe, it } from 'node:test';

import { computeEvidence, EVIDENCE_MARK, renderEvidence } from '../src/core/ci/evidence.js';
import { loadLedger } from '../src/core/ledger/ledger.js';
import { writeEntry } from './helpers/ledger.js';
import { goldReport, makePack, repo, tmpRoot } from './helpers/pack.js';

const tmp = tmpRoot();
after(() => fs.rmSync(tmp, { recursive: true, force: true }));
let n = 0;

function write(root: string, rel: string, text: string): void {
  fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
  fs.writeFileSync(path.join(root, rel), text);
}
const json = (v: unknown): string => `${JSON.stringify(v, null, 2)}\n`;

/** Two checkouts with the same content: base and head. */
function pair(): { base: string; head: string } {
  const root = path.join(tmp, `pr${n++}`);
  const base = path.join(root, 'base');
  const head = path.join(root, 'head');
  for (const r of [base, head]) {
    write(r, 'package.json', '{}');
    write(
      r,
      'examples/app/rewrite-anything.config.json',
      json({
        title: 'x',
        screens: [{ name: 'home' }],
        thresholds: { inkMatch: 98.5, framePt: 2 },
        waivers: [],
      }),
    );
    write(r, 'examples/app/parity/parity-report.v0.json', fs.readFileSync(goldReport, 'utf8'));
    write(
      r,
      'docs/trust/selftest.json',
      json({
        summary: {
          planted: { catchRate: 71.3 },
          benign: { falseAlarms: 4 },
          clean: { falseAlarms: 0 },
          missedIds: ['a', 'b'],
        },
      }),
    );
    write(r, 'src/core/scoring.ts', 'export const x = 1;\n');
  }
  return { base, head };
}

describe('PR evidence', () => {
  it('says nothing when nothing proof-relevant changed', () => {
    const { base, head } = pair();
    const ev = computeEvidence(base, head);
    assert.equal(ev.empty, true);
    assert.match(renderEvidence(ev), /changes no pack, waiver, threshold/);
  });

  it('a test PR that adds a mask shows "1 waiver added"', () => {
    const { base, head } = pair();
    write(
      head,
      'examples/app/rewrite-anything.config.json',
      json({
        title: 'x',
        screens: [{ name: 'home', masks: [{ x: 0, y: 0, w: 10, h: 10 }] }],
        thresholds: { inkMatch: 98.5, framePt: 2 },
        waivers: [],
      }),
    );
    const md = renderEvidence(computeEvidence(base, head));
    assert.match(md, /Waivers: 1 added, 0 removed/);
    assert.match(md, /added `mask:home` in `examples\/app\/rewrite-anything\.config\.json`/);
    assert.ok(md.startsWith(EVIDENCE_MARK));
  });

  it('flags loosened thresholds (lower ink match, higher frame distance) and tightened ones', () => {
    const { base, head } = pair();
    write(
      head,
      'examples/app/rewrite-anything.config.json',
      json({
        title: 'x',
        screens: [{ name: 'home' }],
        thresholds: { inkMatch: 90, framePt: 1 },
        waivers: [],
      }),
    );
    const ev = computeEvidence(base, head);
    assert.deepEqual(
      ev.thresholds.map((t) => [t.key, t.direction]),
      [
        ['framePt', 'tightened'],
        ['inkMatch', 'loosened'],
      ],
    );
    assert.match(renderEvidence(ev), /\*\*loosened\*\*/);
  });

  it('a committed report that flips its verdict or an item is listed', () => {
    const { base, head } = pair();
    const r = JSON.parse(fs.readFileSync(goldReport, 'utf8'));
    r.results[0].status = 'fail';
    r.summary.verdict = 'fail';
    write(head, 'examples/app/parity/parity-report.v0.json', JSON.stringify(r));
    const ev = computeEvidence(base, head);
    assert.equal(ev.flips.length, 1);
    assert.equal(ev.flips[0].base, 'pass');
    assert.equal(ev.flips[0].head, 'fail');
    assert.match(renderEvidence(ev), /verdict pass to fail/);
  });

  it('a waiver added to a committed report is counted', () => {
    const { base, head } = pair();
    const r = JSON.parse(fs.readFileSync(goldReport, 'utf8'));
    r.waivers = [...(r.waivers ?? []), { id: 'new-one', reason: 'because' }];
    write(head, 'examples/app/parity/parity-report.v0.json', JSON.stringify(r));
    assert.equal(computeEvidence(base, head).waivers[0].added[0], 'waiver:new-one');
  });

  it('a judge change shows the self-test before and after, or asks for the table', () => {
    const { base, head } = pair();
    write(head, 'src/core/scoring.ts', 'export const x = 2;\n');
    const noTable = computeEvidence(base, head);
    assert.equal(noTable.judgeChange, true);
    assert.match(renderEvidence(noTable), /did not: run `rwa selftest`/);
    write(
      head,
      'docs/trust/selftest.json',
      json({
        summary: {
          planted: { catchRate: 80.1 },
          benign: { falseAlarms: 4 },
          clean: { falseAlarms: 0 },
          missedIds: ['a'],
        },
      }),
    );
    const md = renderEvidence(computeEvidence(base, head));
    assert.match(md, /\| Planted defects caught \| 71\.3 % \| 80\.1 % \|/);
    assert.match(md, /Newly caught: b/);
  });

  it('a pack change shows the status before and after, computed from the ledger', () => {
    const { base, head } = pair();
    for (const r of [base, head])
      fs.cpSync(makePack(tmp), path.join(r, 'packs', 'alpha-to-beta'), { recursive: true });
    const ledgerDir = path.join(tmp, `ev-ledger${n++}`);
    writeEntry(ledgerDir, {});
    fs.appendFileSync(path.join(head, 'packs/alpha-to-beta/mappings/a.md'), '\nTODO(pack) not done\n');
    const ev = computeEvidence(base, head, {
      ledger: loadLedger(ledgerDir),
      now: new Date('2026-12-20T00:00:00Z'),
    });
    assert.deepEqual(ev.packs, [
      { id: 'alpha-to-beta', base: 'verified', head: 'experimental', change: 'changed' },
    ]);
    assert.match(
      renderEvidence(ev),
      /\| alpha-to-beta \| changed \| verified \| experimental \(changed\) \|/,
    );
  });

  it('a symlinked pack manifest in the pull request is never followed', () => {
    const { base, head } = pair();
    fs.mkdirSync(path.join(head, 'packs/evil-to-pack'), { recursive: true });
    fs.symlinkSync('/etc/hosts', path.join(head, 'packs/evil-to-pack/pack.yaml'));
    const ev = computeEvidence(base, head);
    assert.ok(ev.packs.every((p) => p.head === undefined));
  });

  it('the CLI writes the comment file and exits 0', () => {
    const { base, head } = pair();
    write(
      head,
      'examples/app/rewrite-anything.config.json',
      json({ title: 'x', screens: [{ name: 'home', masks: [{ x: 0 }] }], waivers: [] }),
    );
    const out = path.join(tmp, `comment${n++}.md`);
    const r = spawnSync(
      process.execPath,
      [path.join(repo, 'dist/src/cli.js'), 'ci', 'evidence', '--base', base, '--head', head, '--out', out],
      { encoding: 'utf8' },
    );
    assert.equal(r.status, 0, r.stderr);
    assert.match(fs.readFileSync(out, 'utf8'), /Waivers: 1 added/);
  });
});
