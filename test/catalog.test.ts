import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, describe, it } from 'node:test';

import {
  applicationsLine,
  buildCatalog,
  renderCatalog,
  renderIndex,
  stagePacks,
} from '../src/core/packs/catalog.js';
import { packCatalog } from '../src/core/packs/commands.js';
import { listPackDirs } from '../src/core/packs/manifest.js';
import { scaffoldPack } from '../src/core/packs/scaffold.js';
import { writeEntry } from './helpers/ledger.js';
import { makePack, repo, tmpRoot } from './helpers/pack.js';

const tmp = tmpRoot();
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

type Proof = Parameters<typeof writeEntry>[1];

/**
 * A repo-like root with one pack (alpha-to-beta) whose ledger entries are `proof` (none = no ledger folder content) and
 * one experimental scaffold (gamma-to-delta). The ledger sits in `<root>/proofs`, where `buildCatalog` finds it.
 */
function makeRoot(name: string, proof: Proof | null = {}): string {
  const root = path.join(tmp, name);
  fs.mkdirSync(path.join(root, 'packs'), { recursive: true });
  fs.mkdirSync(path.join(root, 'proofs'), { recursive: true });
  fs.writeFileSync(path.join(root, 'package.json'), '{}');
  fs.cpSync(makePack(tmp), path.join(root, 'packs', 'alpha-to-beta'), { recursive: true });
  if (proof) writeEntry(path.join(root, 'proofs'), { runId: '123456', ...proof });
  scaffoldPack({ name: 'gamma-to-delta', root });
  return root;
}

describe('catalog', () => {
  it('the catalog builds for the repository packs; PACKS.md is a short page, not a generated table', () => {
    const text = renderCatalog(buildCatalog(repo));
    for (const d of listPackDirs(repo).map((p) => path.basename(p)))
      assert.match(text, new RegExp(`\\[${d}\\]`));
    const page = fs.readFileSync(path.join(repo, 'PACKS.md'), 'utf8');
    assert.ok(!page.includes('| Pack | Mode |'), 'PACKS.md must not carry the generated table');
  });

  it('renders a sorted, deterministic table with status, maintainers, versions and proof', () => {
    const root = makeRoot('render');
    const entries = buildCatalog(root);
    assert.deepEqual(
      entries.map((e) => e.id),
      ['alpha-to-beta', 'gamma-to-delta'],
    );
    const md = renderCatalog(entries);
    assert.equal(md, renderCatalog(buildCatalog(root)));
    assert.ok(!md.includes(root), 'no absolute paths');
    assert.ok(!/20\d\d-\d\d-\d\d/.test(md), 'no dates');
    assert.match(
      md,
      /\| \[alpha-to-beta\]\(packs\/alpha-to-beta\) \| app \| verified \| \[@octocat\]\(https:\/\/github.com\/octocat\) \| alpha: Alpha 1; beta: Beta 2 \| /,
    );
    assert.match(
      md,
      /\[attested proof run\]\(https:\/\/github.com\/farisbasha\/rewrite-anything\/actions\/runs\/123456\)/,
    );
    assert.match(md, /\| \[gamma-to-delta\]\(packs\/gamma-to-delta\) \| app \| experimental \|/);
  });

  it('a failing latest proof shows the pack as experimental, and a migrated entry says it is not attested', () => {
    const failing = makeRoot('demoted', { result: 'fail' });
    assert.match(renderCatalog(buildCatalog(failing)), /\| experimental \|/);
    const migrated = makeRoot('migrated', { provenance: 'migrated' });
    assert.match(renderCatalog(buildCatalog(migrated)), /reproduced in CI, not yet attested/);
    assert.equal(buildCatalog(migrated)[0].provenance, 'migrated');
  });

  it('counts an application once when it is proven on several surfaces', () => {
    const row = (name: string, surface: string, result: string) => ({
      name,
      surface,
      result,
      run: 'r',
      provenOn: '2026-12-17',
    });
    const both = [row('first application', 'ios', 'pass'), row('first application', 'android', 'pass')];
    assert.equal(applicationsLine(both), 'proven on 1 application');
    const oneFails = [row('first application', 'ios', 'pass'), row('first application', 'android', 'fail')];
    assert.equal(applicationsLine(oneFails), '0 of 1 application pass (first application does not)');
    const twoApps = [...both, row('driftnote', 'ios', 'pass'), row('driftnote', 'android', 'fail')];
    assert.equal(applicationsLine(twoApps), '1 of 2 applications pass (driftnote does not)');
  });

  it('says how many applications a pack is proven on, and names one that does not pass', () => {
    const one = buildCatalog(makeRoot('apps1'))[0];
    assert.equal(one.applicationsLine, 'proven on 1 application');
    const root = makeRoot('apps2');
    writeEntry(path.join(root, 'proofs'), {
      runId: '123457',
      app: 'driftnote',
      recorded: '2026-12-12T00:00:00.000Z',
    });
    const two = buildCatalog(root)[0];
    assert.equal(two.applicationsLine, 'proven on 2 applications');
    assert.equal(two.status, 'verified');
    assert.match(renderCatalog(buildCatalog(root)), /proven on 2 applications/);
    const bad = makeRoot('apps-bad');
    writeEntry(path.join(bad, 'proofs'), {
      runId: '123457',
      app: 'driftnote',
      result: 'fail',
      recorded: '2026-12-12T00:00:00.000Z',
    });
    const e = buildCatalog(bad)[0];
    assert.equal(e.applicationsLine, '1 of 2 applications pass (driftnote does not)');
    assert.equal(e.status, 'experimental');
    assert.deepEqual(
      e.applications.map((a) => [a.name, a.result]),
      [
        ['first application', 'pass'],
        ['driftnote', 'fail'],
      ],
    );
  });

  it('without a ledger every pack is experimental', () => {
    const root = makeRoot('noledger', null);
    fs.rmSync(path.join(root, 'proofs'), { recursive: true });
    assert.deepEqual(
      buildCatalog(root).map((e) => e.status),
      ['experimental', 'experimental'],
    );
  });

  it('throws on an invalid pack instead of listing it', () => {
    const root = makeRoot('invalid');
    fs.rmSync(path.join(root, 'packs/gamma-to-delta/pack.yaml'));
    assert.throws(() => buildCatalog(root), /invalid/);
  });

  it('--check passes when current and fails when stale', () => {
    const root = makeRoot('check');
    const log = console.log;
    const err = console.error;
    console.log = () => {};
    console.error = () => {};
    try {
      assert.equal(packCatalog({ check: true, out: 'CAT.md' }, root), 1, 'missing file counts as stale');
      assert.equal(packCatalog({ out: 'CAT.md' }, root), 0);
      assert.equal(packCatalog({ check: true, out: 'CAT.md' }, root), 0);
      fs.appendFileSync(path.join(root, 'CAT.md'), 'x\n');
      assert.equal(packCatalog({ check: true, out: 'CAT.md' }, root), 1);
    } finally {
      console.log = log;
      console.error = err;
    }
  });
});

describe('packaging', () => {
  it('stagePacks ships verified packs only and indexes all of them', () => {
    const root = makeRoot('stage');
    const out = path.join(tmp, 'stage-out');
    const r = stagePacks(root, out);
    assert.deepEqual(r, { shipped: ['alpha-to-beta'], skipped: ['gamma-to-delta'] });
    assert.ok(fs.existsSync(path.join(out, 'alpha-to-beta/SKILL.md')));
    assert.ok(!fs.existsSync(path.join(out, 'gamma-to-delta')));
    const index = JSON.parse(fs.readFileSync(path.join(out, 'index.json'), 'utf8'));
    assert.equal(index.schema, 'rewrite-anything/pack-index@0');
    assert.deepEqual(
      index.packs.map((p: { id: string; shipped: boolean; status: string }) => [p.id, p.shipped, p.status]),
      [
        ['alpha-to-beta', true, 'verified'],
        ['gamma-to-delta', false, 'experimental'],
      ],
    );
    assert.equal(
      index.packs[1].url,
      'https://github.com/farisbasha/rewrite-anything/tree/main/packs/gamma-to-delta',
    );
  });

  it('a pack whose latest proof failed is not shipped', () => {
    const root = makeRoot('stage-demoted', { result: 'fail' });
    assert.deepEqual(stagePacks(root, path.join(tmp, 'stage-out2')).shipped, []);
  });

  it('the repository index lists the gold pack as not shipped (experimental)', () => {
    const idx = JSON.parse(renderIndex(buildCatalog(repo)));
    const gold = idx.packs.find((p: { id: string }) => p.id === 'expo-to-swiftui');
    assert.equal(gold.shipped, false);
  });
});
