import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import { DETECTORS } from '../../src/core/detect/registry.js';
import { type DiscoverTruth, INVALID_CAP, rowScore, scoreDiscovery } from '../../src/core/discover/score.js';
import { validateDiscovery } from '../../src/core/discover/validate.js';

const repo = path.resolve(import.meta.dirname, '../../..');
const ev = (p: string) => path.join(repo, 'evals/discover', p);
const shop = path.join(repo, 'test/fixtures/discover/shop');
const json = (p: string) => JSON.parse(fs.readFileSync(p, 'utf8'));

// The pipeline through `rwa eval run discover` on the committed fixture, with a scripted agent (no model).
function evalRun(agent: 'scripted-good' | 'scripted-cheat') {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-de-'));
  const out = path.join(work, 'rows.jsonl');
  const r = spawnSync(
    process.execPath,
    [
      path.join(repo, 'dist/src/cli.js'),
      'eval',
      'run',
      'discover',
      '--task',
      'shop',
      '--arm',
      'playbook',
      '--agent',
      agent,
      '--jsonl',
      out,
    ],
    { encoding: 'utf8', env: { ...process.env, RWA_EVAL_WORK: work } },
  );
  assert.equal(r.status, 0, r.stderr + r.stdout);
  const rows = fs
    .readFileSync(out, 'utf8')
    .trim()
    .split('\n')
    .map((l) => JSON.parse(l));
  fs.rmSync(work, { recursive: true, force: true });
  return rows;
}

describe('discover eval: scoring with scripts only', () => {
  const truth = json(ev('truth/shop.json')) as DiscoverTruth;

  it('the good scripted agent scores 100 and is valid', () => {
    const rows = evalRun('scripted-good');
    assert.equal(rows.length, 1);
    assert.equal(rows[0].score, 100);
    assert.equal(rows[0].discover.valid, true);
    assert.deepEqual(rows[0].metrics, {
      stackRecall: 1,
      stackPrecision: 1,
      fieldAccuracy: 1,
      routePrecision: 1,
      routeRecall: 1,
      inventedQuotes: 0,
      rawScore: 100,
    });
  });

  it('the bad scripted agent is caught: invented quote, wrong auth, a missed and an extra route', () => {
    const rows = evalRun('scripted-cheat');
    assert.ok(rows[0].score < 100);
    const s = rows[0].discover;
    assert.equal(s.inventedQuotes, 1);
    assert.equal(s.valid, false);
    assert.equal(s.perStack[0].auth, false);
    assert.equal(s.perStack[0].run, true);
    assert.deepEqual(s.routes, { precision: 0.8, recall: 0.8 });
    // the file fails `rwa validate`, so the score is capped; rawScore is the mean without the cap
    assert.ok(rows[0].score <= INVALID_CAP);
    assert.ok(rows[0].metrics.rawScore > rows[0].score);
  });

  it('a file that fails rwa validate cannot score above the cap, however right its facts are', () => {
    const doc = json(path.join(shop, '.rewrite-anything/discovery.json'));
    assert.equal(rowScore(scoreDiscovery(doc, truth, validateDiscovery(doc, shop)), true).score, 100);
    for (const [name, mutate] of [
      ['invented quote', (d: any) => (d.stacks[0].run.evidence.quote = '"start": "nodemon"')],
      ['schema error', (d: any) => (d.stacks[0].runn = {})],
    ] as const) {
      const bad = structuredClone(doc);
      mutate(bad);
      const s = scoreDiscovery(bad, truth, validateDiscovery(bad, shop));
      assert.equal(s.valid, false, name);
      const r = rowScore(s, true);
      assert.equal(r.raw, 100, `${name}: the facts are all right`);
      assert.equal(r.score, INVALID_CAP, name);
      assert.equal(r.capped, true, name);
    }
  });

  it('a valid file is not capped, no file scores zero, and a low raw score is not raised by the cap', () => {
    const doc = json(path.join(shop, '.rewrite-anything/discovery.json'));
    const s = scoreDiscovery(doc, truth, validateDiscovery(doc, shop));
    assert.equal(s.valid, true);
    assert.equal(rowScore(s, true).score, 100);
    assert.equal(rowScore(s, false).score, 0);
    const low = { ...s, valid: false, fieldAccuracy: 0, stacks: { ...s.stacks, recall: 0, precision: 0 } };
    assert.ok(rowScore(low, true).score < INVALID_CAP);
    assert.equal(rowScore(low, true).capped, false);
  });

  it('no file at all scores zero recall', () => {
    const s = scoreDiscovery(undefined, truth);
    assert.equal(s.stacks.recall, 0);
    assert.equal(s.perStack[0].found, false);
  });

  it('parameter names and trailing slashes do not matter for routes', () => {
    const doc = json(path.join(shop, '.rewrite-anything/discovery.json'));
    doc.stacks[0].surface.routes[3].path = '/api/products/{productId}/';
    const s = scoreDiscovery(doc, truth, validateDiscovery(doc, shop));
    assert.equal(s.routes.recall, 1);
  });

  it('a list of accepted auth kinds matches any of them', () => {
    const doc = json(path.join(shop, '.rewrite-anything/discovery.json'));
    doc.stacks[0].auth.kind = 'token';
    const t2 = structuredClone(truth);
    assert.equal(scoreDiscovery(doc, t2).perStack[0].auth, false);
    t2.stacks[0].auth = ['jwt-bearer', 'token'];
    assert.equal(scoreDiscovery(doc, t2).perStack[0].auth, true);
  });
});

// The eval set an agent is measured on: every repository pinned, licensed and labelled before any agent ran.
describe('discover eval set (evals/discover/repos.json)', () => {
  const set = json(ev('repos.json'));
  const KINDS = ['mobile-app', 'web-app', 'backend', 'library', 'monorepo-part'];
  const AUTH = ['none', 'session-cookie', 'jwt-bearer', 'token', 'basic', 'api-key', 'oauth', 'other'];
  const OSI = ['MIT', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'ISC', 'MPL-2.0'];

  it('has at least 15 repositories with unique ids', () => {
    const ids = set.repos.map((r: { id: string }) => r.id);
    assert.ok(ids.length >= 15, `${ids.length} repositories`);
    assert.equal(new Set(ids).size, ids.length);
  });

  for (const r of set.repos)
    it(`${r.id}: pinned, permissive licence, truth in shape`, () => {
      assert.match(r.repo, /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/);
      assert.match(r.commit, /^[0-9a-f]{40}$/, 'pin a full commit SHA');
      assert.ok(OSI.includes(r.licence), `licence ${r.licence}`);
      assert.ok(r.why, 'say what makes this repository worth measuring');
      assert.ok(
        Array.isArray(r.overlap),
        'overlap: the repo paths the stack playbooks quote from this upstream ([] if none)',
      );
      const t = json(ev(r.truth)) as DiscoverTruth;
      assert.equal(t.schema, 'rewrite-anything/discover-truth@0');
      assert.ok(t.stacks.length >= 1);
      for (const s of t.stacks) {
        assert.ok(s.dir && !s.dir.startsWith('/') && !s.dir.includes('..'), `dir ${s.dir}`);
        assert.ok(KINDS.includes(s.kind), `kind ${s.kind}`);
        assert.ok(
          DETECTORS.ids().includes(s.frameworkId),
          `frameworkId ${s.frameworkId} is not a detector id`,
        );
        for (const a of ([] as string[]).concat(s.auth ?? [])) assert.ok(AUTH.includes(a), `auth ${a}`);
        for (const x of s.routes ?? [])
          assert.match(x, /^(GET|POST|PUT|PATCH|DELETE|HEAD|OPTIONS) \/\S*$/, x);
        if (s.routesComplete) assert.ok(s.routes?.length, 'routesComplete without routes');
      }
    });
});
