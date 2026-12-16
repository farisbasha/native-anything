import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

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
});
