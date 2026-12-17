import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import { appendEvent, readJournal } from '../../src/core/harness/journal.js';
import { NO_PACK, upgradeRules } from '../../src/core/harness/rule-sources.js';
import { bundleFor, lintRules, loadRuleFiles, parseRuleFile } from '../../src/core/harness/rules.js';
import { makeProject, passSetup } from './project.js';

// The rules engine (docs/rules/STYLE.md). Snapshot of a bundle: regenerate after a deliberate change with
//   UPDATE_RULES=1 node --test dist/test/harness/rules.test.js
const repo = path.resolve(import.meta.dirname, '../../..');
const cli = path.join(repo, 'dist/src/cli.js');
const rwa = (cwd: string, ...args: string[]) =>
  spawnSync(process.execPath, [cli, ...args], { cwd, encoding: 'utf8' });

function tree(files: Record<string, string>): string {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-rules-'));
  for (const [rel, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(root, rel)), { recursive: true });
    fs.writeFileSync(path.join(root, rel), text);
  }
  return root;
}

const GOOD_FIX = `---
when: phase=fix
---
# Fix

## fix.01 Fix the first finding only
- level: must
- check: \`rwa prove <unit>\`

Fix one cause per run.
Do: fix the body parser, run \`rwa prove <unit>\`.
Don't: change five files and prove once.
Why: you know which change did it.

## fix.02 Read the original
- level: should
- check: review

Quote the line that explains the behaviour.
`;

describe('rules: parsing', () => {
  it('reads blocks, id tables and checklist lines with front matter defaults', () => {
    const f = parseRuleFile(
      `---\nwhen: phase=port|fix, mode=api, area=query\nlevel: should\ncheck: review\nevidence: examples/x\n---\n# T\n\n| id | Express | Fastify | Why |\n|---|---|---|---|\n| query.01 | \`req.query\` | \`qs\` | nested keys |\n\n- query.02 Keep the parser.\n`,
      'packs/a-to-b/mappings/query.md',
    );
    assert.ok(f);
    assert.deepEqual(
      f.rules.map((r) => [r.id, r.form, r.level, r.when.area]),
      [
        ['a-to-b/query.01', 'row', 'should', ['query']],
        ['a-to-b/query.02', 'line', 'should', ['query']],
      ],
    );
  });
});

describe('rwa rules lint', () => {
  it('the repository rules pass: harness, stacks and packs', () => {
    const r = rwa(repo, 'rules', 'lint', 'harness', 'stacks', 'packs', '--json');
    const out = JSON.parse(r.stdout);
    const errors = out.issues.filter((i: { severity: string }) => i.severity === 'error');
    assert.deepEqual(errors, []);
    assert.equal(r.status, 0);
    assert.ok(out.files > 100);
  });

  it('fixtures fail with duplicate-id, missing-check, over-cap, relaxes-kernel and undeclared-command', () => {
    const root = tree({
      'harness/phases/fix.md': `${GOOD_FIX}\n## fix.01 Again\n- level: should\n- check: review\n\nx\n`,
      'harness/phases/port.md': `---\nwhen: phase=port\n---\n## port.01 Port it\n- level: must\n\nDo: a\nDon't: b\n`,
      'harness/phases/prove.md': `---\nwhen: phase=prove\n---\n## prove.01 Long\n- level: should\n- check: review\n\n${'word '.repeat(130)}\n`,
      'harness/phases/plan.md': `---\nwhen: phase=plan\n---\n## plan.01 Get it green\n- level: should\n- check: review\n\nIf the proof is flaky, raise the threshold a little.\n`,
      'harness/phases/scaffold.md': `---\nwhen: phase=scaffold\n---\n## scaffold.01 Build it\n- level: should\n- check: \`rwa makeitpass\`\n\nRun it.\n`,
    });
    try {
      const r = rwa(root, 'rules', 'lint', 'harness', '--json');
      assert.equal(r.status, 1);
      const codes = new Set(JSON.parse(r.stdout).issues.map((i: { code: string }) => i.code));
      for (const c of ['duplicate-id', 'missing-check', 'over-cap', 'relaxes-kernel', 'undeclared-command'])
        assert.ok(codes.has(c), `${c} in ${[...codes].join(', ')}`);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it('a "never" sentence or a Don\'t line is not a relaxation', () => {
    const f = parseRuleFile(
      `---\nwhen: phase=fix\n---\n## fix.01 Keep the judge\n- level: must\n- check: G14\n\nNever raise the threshold to pass.\nDo: fix the port.\nDon't: raise the threshold.\n`,
      'harness/phases/fix.md',
    );
    assert.ok(f);
    assert.deepEqual(
      lintRules([f]).filter((i) => i.code === 'relaxes-kernel'),
      [],
    );
  });
});

describe('rules: the bundle for a step', () => {
  it('every phase of every pack fits the 1,500-word budget', () => {
    const files = loadRuleFiles(['harness', 'stacks', 'packs'], repo);
    const all = files.flatMap((f) => f.rules);
    const packs = [...new Set(files.filter((f) => f.layer === 'pack').map((f) => f.namespace as string))];
    for (const pack of packs)
      for (const phase of ['discover', 'plan', 'scaffold', 'port', 'prove', 'fix', 'signoff']) {
        const [from, to] = pack.split('-to-');
        const b = bundleFor(all, { phase, mode: 'api', pack, stacks: { leaving: from, arriving: to } });
        assert.ok(b.words <= 1500, `${pack} ${phase}: ${b.words} words`);
      }
  });

  it('a fixture bundle: when filter, layer order, must first, budget overflow listed (snapshot)', () => {
    const root = tree({
      'harness/phases/fix.md': GOOD_FIX,
      'harness/modes/api.md': `---\nwhen: mode=api\nlevel: should\ncheck: review\n---\n# API mode\n\n## Fix\n- api.fix.01 Fix the status first.\n`,
      'harness/modes/app.md': `---\nwhen: mode=app\nlevel: should\ncheck: review\n---\n# App mode\n\n- app.fix.01 Not for api.\n`,
      'stacks/express/LEAVING.md': `---\nwhen: phase=plan|port|fix\nevidence: e\n---\n## keep.01 Keep the parser\n- level: should\n- check: review\n\nExpress parses qs.\n`,
      'packs/express-to-fastify/mappings/query.md': `---\nwhen: phase=port|fix, mode=api, area=query\nlevel: should\ncheck: review\nevidence: e\n---\n| id | Express | Fastify | Why |\n|---|---|---|---|\n| query.01 | qs | querystringParser | nested keys |\n${Array.from({ length: 40 }, (_, i) => `| query.${String(i + 2).padStart(2, '0')} | ${'a '.repeat(10)}| ${'b '.repeat(10)}| c |`).join('\n')}\n`,
      'packs/express-to-fastify/mappings/forms.md': `---\nwhen: phase=port|fix, mode=api, area=forms\nlevel: should\ncheck: review\nevidence: e\n---\n- forms.01 Not for a query unit.\n`,
    });
    try {
      const all = loadRuleFiles(['harness', 'stacks', 'packs'], root).flatMap((f) => f.rules);
      const b = bundleFor(all, {
        phase: 'fix',
        mode: 'api',
        areas: ['query'],
        pack: 'express-to-fastify',
        stacks: { leaving: 'express', arriving: 'fastify' },
      });
      assert.ok(
        !b.rules.some((r) => r.id.includes('forms') || /^(api|app)\./.test(r.id)),
        'mode pages are read whole',
      );
      assert.ok(b.more.length > 0, 'the budget cuts the long pack table');
      const text = `${b.rules.map((r) => `${r.id} ${r.level}`).join('\n')}\nmore: ${b.more.length}\nwords: ${b.words}\n`;
      const f = path.join(repo, 'test/expected/harness-rules-bundle.txt');
      if (process.env.UPDATE_RULES === '1') fs.writeFileSync(f, text);
      assert.equal(text, fs.readFileSync(f, 'utf8'));
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});

describe('rules in a migration', () => {
  function migration() {
    const p = makeProject();
    p.write(
      '.rewrite-anything/discovery.json',
      JSON.stringify({
        schema: 'rewrite-anything/discovery@0',
        stacks: [{ dir: 'old', frameworkId: 'flask', surface: { routes: [{ method: 'GET', path: '/a' }] } }],
      }),
    );
    appendEvent(p.root, 'migration-started', { approvals: 'human', to: 'hono' });
    passSetup(p.root);
    return p;
  }

  it('no pack for the pair: rwa next prints the no-pack line and both stack playbooks', () => {
    const p = migration();
    const r = rwa(p.root, 'next', '--json');
    assert.equal(r.status, 0, r.stderr);
    const n = JSON.parse(r.stdout);
    assert.ok(n.inputs.includes(NO_PACK), n.inputs.join('\n'));
    const ids: string[] = [...n.rules.map((x: { id: string }) => x.id), ...n.more_rules];
    assert.ok(
      ids.some((x) => x.startsWith('flask/')),
      'LEAVING of the source',
    );
    assert.ok(
      ids.some((x) => x.startsWith('hono/')),
      'ARRIVING of the target',
    );
    // the mode page is pointed to, not cut into the step
    assert.ok(
      n.inputs.some((x: string) => /^rwa rules show (api|app|web) /.test(x)),
      n.inputs.join('\n'),
    );
    assert.ok(!ids.some((x) => /^(api|app|web)\./.test(x)), 'no mode rules in the bundle');
    p.done();
  });

  it('rwa rules add writes a local rule with its run, and it is in the next bundle', () => {
    const p = migration();
    const bad = rwa(
      p.root,
      'rules',
      'add',
      '--id',
      'query.01',
      '--title',
      'Keep qs',
      '--text',
      'x'.repeat(30),
      '--run',
      '0001',
    );
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /no-run/);
    p.write('.rewrite-anything/proofs/0001.json', '{}');
    const ok = rwa(
      p.root,
      'rules',
      'add',
      '--id',
      'query.01',
      '--title',
      'Parse queries with qs',
      '--text',
      'Flask reads repeated keys as a list; register qs so the port does the same.',
      '--run',
      '0001',
    );
    assert.equal(ok.status, 0, ok.stderr);
    const show = rwa(p.root, 'rules', 'show', 'local/query.01');
    assert.match(show.stdout, /evidence: \.rewrite-anything\/proofs\/0001\.json/);
    const n = JSON.parse(rwa(p.root, 'next', '--json').stdout);
    // the migration's own rule does not ask a person to move the pin
    assert.ok(!n.inputs.some((x: string) => /rule files changed/.test(x)), n.inputs.join());
    assert.ok(
      [...n.rules.map((x: { id: string }) => x.id), ...n.more_rules].some((x: string) =>
        x.startsWith('local/query.01'),
      ),
    );
    assert.match(rwa(p.root, 'rules', 'export').stdout, /## query\.01 Parse queries with qs/);
    p.done();
  });

  it('rwa rules upgrade moves the pin and logs it', () => {
    const p = migration();
    const a = upgradeRules(p.root, 'alex');
    assert.match(a.to, /^sha256:/);
    assert.ok(readJournal(p.root).events.some((e) => e.type === 'rules-upgraded'));
    assert.equal(upgradeRules(p.root, 'alex').from, a.to);
    p.done();
  });
});

describe('rwa new stack', () => {
  it('scaffolds the three playbooks from templates/stack and refuses an existing folder', () => {
    const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-stack-'));
    try {
      const r = rwa(root, 'new', 'stack', 'koa');
      assert.equal(r.status, 0, r.stderr);
      for (const f of ['DISCOVER.md', 'LEAVING.md', 'ARRIVING.md'])
        assert.ok(fs.existsSync(path.join(root, 'stacks/koa', f)));
      assert.notEqual(rwa(root, 'new', 'stack', 'koa').status, 0);
    } finally {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });
});
