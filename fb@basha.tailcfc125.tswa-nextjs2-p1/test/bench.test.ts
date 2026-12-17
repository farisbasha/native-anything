import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import type { Finding } from '../src/modes/api/findings.js';
import { realworldHoldout } from '../src/modes/bench/holdout/realworld.js';
import { buildLeaderboard, renderPage } from '../src/modes/bench/leaderboard.js';
import { commitmentOf, Rng } from '../src/modes/bench/prng.js';
import { combine, scoreSuite } from '../src/modes/bench/score.js';
import { benchDir, listTasks, loadTask } from '../src/modes/bench/task.js';
import { loadUpgradeConfig } from '../src/modes/upgrade/config.js';

const bench = benchDir();
const RULES = {
  weights: { visible: 0.4, hidden: 0.6 },
  severity: { high: 1, medium: 0.5, low: 0.1 },
  maxRequestPenalty: 1,
  fatalCategories: ['status'],
};
const finding = (step: string, severity: Finding['severity'], extra: Partial<Finding> = {}): Finding => ({
  id: `response:${step}:status`,
  area: 'response',
  severity,
  step,
  category: 'status',
  summary: 's',
  fixHint: 'f',
  evidence: {},
  ...extra,
});

describe('bench: seeded randomness', () => {
  it('same seed, same numbers; other seed, other numbers', () => {
    const a = new Rng('x');
    const b = new Rng('x');
    const c = new Rng('y');
    const sa = Array.from({ length: 8 }, () => a.int(0, 1e6));
    assert.deepEqual(
      sa,
      Array.from({ length: 8 }, () => b.int(0, 1e6)),
    );
    assert.notDeepEqual(
      sa,
      Array.from({ length: 8 }, () => c.int(0, 1e6)),
    );
  });
  it('commitment is stable and does not contain the seed', () => {
    assert.equal(commitmentOf('round-0-public'), commitmentOf('round-0-public'));
    assert.notEqual(commitmentOf('a'), commitmentOf('b'));
    assert.match(commitmentOf('a'), /^[0-9a-f]{64}$/);
  });
});

describe('bench: hidden holdout generator', () => {
  const gen = (seed: string) => realworldHoldout(seed, 6);
  it('is deterministic per seed and differs between seeds', () => {
    assert.deepEqual(gen('s1'), gen('s1'));
    assert.notDeepEqual(gen('s1'), gen('s2'));
  });
  it('makes unique ids and only uses variables an earlier request captured', () => {
    for (const seed of ['s1', 's2', 'round-0-public']) {
      const reqs = gen(seed);
      assert.ok(reqs.length > 150, `got ${reqs.length}`);
      const ids = new Set(reqs.map((r) => r.id));
      assert.equal(ids.size, reqs.length);
      const known = new Set<string>();
      for (const r of reqs) {
        const text = `${r.path} ${JSON.stringify(r.headers ?? {})} ${r.body ?? ''} ${JSON.stringify(r.json ?? {})}`;
        for (const m of text.matchAll(/\{\{(\w+)\}\}/g))
          assert.ok(known.has(m[1]), `${r.id} uses ${m[1]} before it is captured`);
        for (const c of r.captures ?? []) known.add(c.var);
      }
    }
  });
  it('varies in size and content across seeds', () => {
    const sizes = new Set(['a', 'b', 'c', 'd', 'e'].map((s) => gen(s).length));
    assert.ok(sizes.size > 1);
    assert.ok(gen('a').some((r) => r.id?.includes('delete-by-non-owner')));
  });
});

describe('bench: scoring', () => {
  const ids = ['a', 'b', 'c', 'd'];
  it('perfect port scores 100, nothing scores 0', () => {
    assert.equal(scoreSuite([], ids, RULES).score, 100);
    const all = ids.map((i) => finding(i, 'high'));
    assert.equal(scoreSuite(all, ids, RULES).score, 0);
  });
  it('weights severity and caps a request at one full loss', () => {
    const s = scoreSuite([finding('a', 'medium', { category: 'body' })], ids, RULES);
    assert.equal(s.score, 87.5); // one request loses half
    const fatal = scoreSuite([finding('a', 'low')], ids, RULES); // category status: whole request
    assert.equal(fatal.score, 75);
    const capped = scoreSuite([finding('a', 'high'), finding('a', 'high'), finding('a', 'high')], ids, RULES);
    assert.equal(capped.score, 75);
    assert.equal(capped.failing, 1);
  });
  it('never counts noise or waived findings', () => {
    const fs = [finding('a', 'high', { noise: true }), finding('c', 'high', { waiver: 'w' })];
    const s = scoreSuite(fs, ids, RULES, 1);
    assert.equal(s.score, 100);
    assert.deepEqual(s.excluded, { noise: 1 });
    assert.equal(s.referenceNoise, 1);
  });
  it('counts cascades: a request that cannot be made is a failed request', () => {
    const s = scoreSuite([finding('b', 'high', { cascade: true })], ids, RULES);
    assert.equal(s.score, 75);
    assert.equal(s.cascadeCounted, 1);
    assert.equal(
      scoreSuite([finding('b', 'low', { cascade: true, category: 'cascade' })], ids, RULES).score,
      75,
    );
  });
  it('combines suites by weight and reports the overfit gap', () => {
    assert.deepEqual(combine(100, 50, RULES.weights), { total: 70, visible: 100, hidden: 50, gap: 50 });
  });
});

describe('bench: task cards', () => {
  it('every card validates and names a real generator', () => {
    const ids = listTasks(bench);
    assert.ok(ids.length >= 2);
    for (const id of ids) {
      const t = loadTask(bench, id);
      assert.equal(t.card.id, id);
      assert.match(t.sha256, /^[0-9a-f]{64}$/);
      assert.ok(fs.existsSync(path.join(bench, t.card.reference.rig, 'Dockerfile')));
    }
  });
  it('rejects a card that breaks the schema', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-bench-'));
    fs.mkdirSync(path.join(dir, 'tasks/bad'), { recursive: true });
    const good = JSON.parse(
      fs.readFileSync(path.join(bench, 'tasks/realworld-gin-to-express/task.json'), 'utf8'),
    );
    good.id = 'bad';
    good.source.commit = 'main';
    fs.writeFileSync(path.join(dir, 'tasks/bad/task.json'), JSON.stringify(good));
    assert.throws(() => loadTask(dir, 'bad'), /commit/);
  });
});

describe('bench: leaderboard', () => {
  it('is deterministic and the committed copy is current', () => {
    const a = buildLeaderboard(bench, path.join(bench, 'results'), 'T');
    assert.deepEqual(a, buildLeaderboard(bench, path.join(bench, 'results'), 'T'));
    const page = renderPage(a);
    assert.ok(page.includes('rewrite-bench-table'));
    assert.ok(!page.includes('</script><script>alert'), 'embedded data is escaped');
    const committed = path.join(bench, 'site', 'leaderboard.json');
    if (fs.existsSync(committed)) {
      const c = JSON.parse(fs.readFileSync(committed, 'utf8'));
      const fresh = buildLeaderboard(bench, path.join(bench, 'results'), c.tool.version, undefined, '..');
      assert.deepEqual(c, fresh, 'bench/site/leaderboard.json is stale: run `rwa bench leaderboard`');
    }
  });
  it('lists every committed entry once, scored entries first, best first', () => {
    const lb = buildLeaderboard(bench, path.join(bench, 'results'), 'T');
    for (const t of lb.tasks) {
      const scored = t.entries.filter((e) => e.status === 'scored').map((e) => e.score.total);
      assert.deepEqual(
        scored,
        [...scored].sort((x, y) => y - x),
      );
      for (const [i, e] of t.entries.entries()) assert.equal(e.rank, i + 1);
    }
  });
});

describe('upgrade config', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-up-'));
  const base = {
    title: 'T',
    old: { name: 'a', baseUrl: 'http://127.0.0.1:1', reset: 'true' },
    new: { name: 'b', baseUrl: 'http://127.0.0.1:2' },
    corpus: [{ kind: 'requests', requests: [{ method: 'GET', path: '/' }] }],
  };
  const write = (o: object) => {
    const f = path.join(dir, 'u.json');
    fs.writeFileSync(f, JSON.stringify(o));
    return f;
  };
  it('needs an upgrade block', () => {
    assert.throws(() => loadUpgradeConfig(write(base)), /upgrade/);
  });
  it('loads an API config plus the upgrade block', () => {
    const { cfg, upgrade } = loadUpgradeConfig(
      write({ ...base, upgrade: { framework: 'express', from: '4', to: '5' } }),
    );
    assert.equal(cfg.old.name, 'a');
    assert.deepEqual(upgrade, { framework: 'express', from: '4', to: '5', mode: 'api' });
  });
  it('says app mode is not implemented instead of pretending', () => {
    assert.throws(
      () =>
        loadUpgradeConfig(
          write({ ...base, upgrade: { framework: 'expo', from: '57', to: '58', mode: 'app' } }),
        ),
      /not implemented/,
    );
  });
});
