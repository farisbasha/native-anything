import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import { DETECTORS } from '../../src/core/detect/registry.js';
import { type DiscoverTruth, scoreDiscovery } from '../../src/core/discover/score.js';
import { validateDiscovery } from '../../src/core/discover/validate.js';

const repo = path.resolve(import.meta.dirname, '../../..');
const ev = (p: string) => path.join(repo, 'evals/discover', p);
const shop = path.join(repo, 'test/fixtures/discover/shop');
const json = (p: string) => JSON.parse(fs.readFileSync(p, 'utf8'));

function evalRun(agent: string) {
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-de-'));
  const out = path.join(work, 'result.json');
  const r = spawnSync(
    process.execPath,
    [
      path.join(repo, 'scripts/discover-eval.mjs'),
      '--repos',
      ev('fixtures.json'),
      '--agent',
      `scripted:${ev(agent)}`,
      '--work',
      work,
      '--out',
      out,
    ],
    { encoding: 'utf8' },
  );
  assert.equal(r.status, 0, r.stderr);
  const res = json(out);
  fs.rmSync(work, { recursive: true, force: true });
  return res;
}

describe('discover eval: scoring with scripts only', () => {
  const truth = json(ev('truth/shop.json')) as DiscoverTruth;

  it('the good scripted agent scores 100 and is valid', () => {
    const res = evalRun('scripted-good');
    assert.equal(res.summary.runs, 1);
    assert.equal(res.summary.valid, 1);
    assert.equal(res.summary.stackRecall, 1);
    assert.equal(res.summary.fieldAccuracy, 1);
    assert.equal(res.summary.routePrecision, 1);
    assert.equal(res.summary.routeRecall, 1);
    assert.equal(res.summary.inventedQuotes, 0);
  });

  it('the bad scripted agent is caught: invented quote, wrong auth, a missed and an extra route', () => {
    const res = evalRun('scripted-bad');
    const s = res.rows[0].score;
    assert.equal(s.inventedQuotes, 1);
    assert.equal(s.valid, false);
    assert.equal(s.perStack[0].auth, false);
    assert.equal(s.perStack[0].run, true);
    assert.deepEqual(s.routes, { precision: 0.8, recall: 0.8 });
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
