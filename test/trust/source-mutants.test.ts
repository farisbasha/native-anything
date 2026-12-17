import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { cmdTrust, readReports } from '../../src/commands/trust.js';
import {
  buildReport,
  compareReports,
  mergeShards,
  portOf,
  reportProblems,
} from '../../src/modes/trust/mutate/engine.js';
import {
  digestTree,
  findSites,
  materialise,
  operatorsOf,
  planMutants,
  plant,
  rulesOf,
  unplant,
} from '../../src/modes/trust/mutate/plan.js';
import { renderMutants } from '../../src/modes/trust/mutate/render.js';
import { API_OPERATORS } from '../../src/modes/trust/mutate/rules-api.js';
import { WEB_OPERATORS } from '../../src/modes/trust/mutate/rules-web.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const PACKS = ['express-to-hono', 'express-to-nestjs', 'django-to-express', 'vue-to-react'];
const trustDir = path.join(root, 'docs', 'trust');

test('every rule belongs to a known operator and every operator has a rule and a probe', () => {
  for (const family of ['api', 'web'] as const) {
    const ops = new Set(operatorsOf(family).map((o) => o.id));
    for (const r of rulesOf(family))
      assert.ok(ops.has(r.operator), `${r.id}: unknown operator ${r.operator}`);
    for (const o of operatorsOf(family)) {
      assert.ok(
        rulesOf(family).some((r) => r.operator === o.id),
        `operator ${o.id} has no rule`,
      );
      assert.ok(o.mistake.length > 10 && o.probe.length > 10, `operator ${o.id} needs a mistake and a probe`);
    }
  }
  assert.equal(API_OPERATORS.length, 10);
  assert.equal(WEB_OPERATORS.length, 6);
});

for (const pack of PACKS) {
  test(`${pack}: at least 15 mutants are planned, spread over the classes, and the plan is deterministic`, () => {
    const { family, portDir } = portOf(root, pack);
    const a = planMutants(portDir, { family, pack });
    const b = planMutants(portDir, { family, pack });
    assert.deepEqual(a, b);
    assert.ok(a.length >= 15, `${a.length} mutants`);
    const classes = new Set(a.map((m) => m.operator));
    assert.equal(classes.size, operatorsOf(family).length, 'every class has a site');
    assert.equal(new Set(a.map((m) => m.id)).size, a.length, 'ids are unique');
    // --limit keeps one of every class before a second of any
    const few = planMutants(portDir, { family, pack, limit: operatorsOf(family).length });
    assert.equal(new Set(few.map((m) => m.operator)).size, operatorsOf(family).length);
  });

  test(`${pack}: planting is reversible and never touches the port folder`, () => {
    const { family, portDir } = portOf(root, pack);
    const before = digestTree(portDir);
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-mutants-test-'));
    try {
      for (const m of planMutants(portDir, { family, pack })) {
        const text = fs.readFileSync(path.join(portDir, m.file), 'utf8');
        const planted = plant(text, m);
        assert.notEqual(planted, text, `${m.id} changes nothing`);
        assert.equal(unplant(planted, m), text, `${m.id} does not revert`);
        const dest = path.join(tmp, m.id);
        materialise(portDir, dest, m);
        assert.equal(fs.readFileSync(path.join(dest, m.file), 'utf8'), planted);
        fs.rmSync(dest, { recursive: true, force: true });
      }
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
    assert.equal(digestTree(portDir), before);
  });
}

test('plant refuses a source that changed since the plan', () => {
  assert.throws(() => plant('abc', { start: 0, end: 1, before: 'x', after: 'y' }), /changed since/);
});

test('findSites reads rules in a stable order', () => {
  const { portDir } = portOf(root, 'express-to-hono');
  const s = findSites(portDir, 'api');
  assert.ok(s.length > 30);
  assert.deepEqual(s, findSites(portDir, 'api'));
});

test('committed source-mutant reports: plan unchanged, every miss explained, Markdown generated', () => {
  const reports = readReports(trustDir);
  const notesFile = path.join(trustDir, 'source-mutants-notes.json');
  const notes = fs.existsSync(notesFile) ? JSON.parse(fs.readFileSync(notesFile, 'utf8')) : {};
  for (const r of reports) {
    assert.ok(
      PACKS.includes(r.pack) || fs.existsSync(path.join(root, 'packs', r.pack)),
      `${r.pack}: no such pack`,
    );
    const { family, portDir } = portOf(root, r.pack);
    const plan = planMutants(portDir, { family, pack: r.pack, limit: r.mutants.length });
    assert.deepEqual(
      compareReports(plan, r),
      [],
      `${r.pack}: the port source or a rule changed since the committed run (re-run rwa trust mutate ${r.pack} --out docs/trust)`,
    );
    assert.equal(
      digestTree(portDir),
      r.portDigest,
      `${r.pack}: the port folder changed since the committed run`,
    );
    for (const m of r.mutants)
      if (m.outcome === 'missed' && !m.why)
        m.why = notes[r.pack]?.[m.id] && { class: notes[r.pack][m.id].class, text: notes[r.pack][m.id].text };
    assert.deepEqual(reportProblems(r), []);
    assert.ok(r.summary.planned >= 15, `${r.pack}: fewer than 15 mutants`);
  }
  if (reports.length) {
    const md = path.join(trustDir, 'source-mutants.md');
    assert.equal(
      fs.readFileSync(md, 'utf8'),
      renderMutants(reports),
      'source-mutants.md is stale: run rwa trust render',
    );
  }
});

test('rwa trust: usage and a clear error for an unknown pack', async () => {
  const log = console.log;
  const lines: string[] = [];
  console.log = (...a: unknown[]) => void lines.push(a.join(' '));
  try {
    assert.equal(await cmdTrust({ help: true } as never, ['mutate']), 0);
  } finally {
    console.log = log;
  }
  assert.match(lines.join('\n'), /rwa trust mutate <pack>/);
  await assert.rejects(() => cmdTrust({ 'dry-run': true } as never, ['mutate', 'no-such-pack']), /no pack/);
});

test('shards of one plan join into the report of the whole plan, in plan order', () => {
  const { family, portDir } = portOf(root, 'express-to-hono');
  const plan = planMutants(portDir, { family, pack: 'express-to-hono', limit: 6 });
  const row = (m: (typeof plan)[number], k: number) => ({
    id: m.id,
    operator: m.operator,
    rule: m.rule,
    file: m.file,
    line: m.line,
    before: m.before,
    after: m.after,
    outcome: k % 2 ? ('missed' as const) : ('caught' as const),
    firedBy: [],
    failing: 0,
    firstFailing: [],
    seconds: 1,
  });
  const base = {
    verdict: 'pass' as const,
    summary: 'ok',
    seconds: 1,
    firedBy: [],
    failing: 0,
    firstFailing: [],
  };
  const mk = (i: number) =>
    buildReport({
      shard: `${i}/2`,
      pack: 'express-to-hono',
      family,
      proof: 'x',
      portDir: 'p',
      portDigest: 'd',
      proofArgs: [],
      base,
      results: plan.map(row).filter((_, k) => k % 2 === i),
    });
  const merged = mergeShards(
    [mk(1), mk(0)],
    plan.map((m) => m.id),
  );
  assert.deepEqual(
    merged.mutants.map((m) => m.id),
    plan.map((m) => m.id),
  );
  assert.equal(merged.summary.judged, 6);
  assert.equal(merged.summary.caught, 3);
  assert.throws(
    () =>
      mergeShards(
        [mk(0), mk(0)],
        plan.map((m) => m.id),
      ),
    /two shards/,
  );
});
