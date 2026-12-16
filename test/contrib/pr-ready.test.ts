import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { contribOutputs } from '../../src/agents/contrib.js';
import { buildOutputs } from '../../src/agents/sync.js';
import { COMMANDS } from '../../src/commands/index.js';
import { prReadiness } from '../../src/core/contrib/ready.js';
import { classify, loadTypes, matchGlobs, validateTypes } from '../../src/core/contrib/types.js';
import { LEGACY_NAME_RE } from '../../src/core/legacy-names.js';

// test files run from dist/test/contrib: the repository is three levels up
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const types = loadTypes(root);
const ok = () => ({ status: 0, output: 'ok' });
const ready = (files: string[], extra: Partial<Parameters<typeof prReadiness>[0]> = {}) =>
  prReadiness({ root, files, base: 'origin/main', types, stale: () => [], exec: ok, ...extra });

test('a pack branch that touches scoring.ts is out of scope (judge path) and not ready', () => {
  const r = ready([
    'packs/vue-to-react/mappings/README.md',
    'packs/vue-to-react/SKILL.md',
    'src/core/scoring.ts',
  ]);
  assert.equal(r.type, 'pack-rule');
  assert.ok(r.scope.some((l) => l.label.startsWith('out-of-scope: judge path') && l.blocking));
  assert.equal(r.ready, false);
  // the checks are not run while the scope is wrong
  assert.ok(r.commands.every((c) => c.state === 'skipped'));
});

test('the CLI exits non-zero and prints out-of-scope: judge path', () => {
  const cli = path.join(root, 'dist', 'src', 'cli.js');
  const p = spawnSync(
    process.execPath,
    [cli, 'pr', 'ready', 'packs/vue-to-react/pack.yaml', 'src/core/scoring.ts', '--no-run'],
    { cwd: root, encoding: 'utf8', env: { ...process.env, NO_COLOR: '1' } },
  );
  assert.equal(p.status, 1);
  assert.match(p.stdout, /out-of-scope: judge path\s+src\/core\/scoring\.ts/);
});

test('a clean detector branch is ready and its body carries every template heading', () => {
  const files = [
    'src/core/detect/detectors/remix.ts',
    'src/core/detect/registry.ts',
    'test/detect/detector-remix.test.ts',
    'test/fixtures/detect/remix/package.json',
    'docs/detect.md',
    'changes/detector-remix.md',
  ];
  const r = ready(files);
  assert.equal(r.type, 'detector');
  assert.equal(r.ready, true, JSON.stringify(r.scope));
  assert.ok(r.commands.some((c) => c.command === 'npm test' && c.state === 'pass'));
  const tpl = fs.readFileSync(path.join(root, '.github/PULL_REQUEST_TEMPLATE/adapter.md'), 'utf8');
  for (const h of tpl.split('\n').filter((l) => /^#+ /.test(l))) assert.ok(r.body.includes(h), h);
  for (const h of ['## What and why', '## rwa pr ready', '## Evidence', '## Not tested', '## Changelog'])
    assert.ok(r.body.includes(h), h);
});

test('a failing must-pass command makes it not ready', () => {
  const r = ready(['docs/agents.md'], {
    exec: (c) => ({ status: c.includes('docs check') ? 1 : 0, output: 'x' }),
  });
  assert.equal(r.type, 'docs');
  assert.equal(r.ready, false);
});

test('two packs in one branch: the second is out of scope', () => {
  const r = ready(['packs/vue-to-react/pack.yaml', 'packs/express-to-fastify/pack.yaml', 'changes/x.md']);
  assert.equal(r.type, 'pack');
  assert.ok(r.scope.some((l) => /second name "vue-to-react"/.test(l.label)));
});

test('a judge change is named comparator, needs an issue first, and is in scope', () => {
  const c = classify(types, ['src/core/scoring.ts', 'test/selftest.test.ts']);
  assert.equal(c.type?.id, 'comparator');
  assert.equal(c.outOfScope.length, 0);
  // a test-only change is a bug fix, not a judge change
  assert.equal(classify(types, ['test/selftest.test.ts']).type?.id, 'bugfix');
});

test('workflows and release files are out of scope for every type', () => {
  for (const f of ['.github/workflows/ci.yml', 'package.json']) {
    const c = classify(types, ['src/core/util/log.ts', f]);
    assert.equal(c.type?.id, 'bugfix');
    assert.equal(c.outOfScope.length, 1, f);
  }
});

test('commands with a value only the contributor knows are listed, not run', () => {
  const r = ready(['examples/adapters/foo/adapter.mjs', 'changes/foo.md']);
  assert.equal(r.type, 'adapter');
  assert.ok(r.commands.some((c) => c.state === 'manual' && c.command.includes('<kind>')));
});

test('missing changelog fragment blocks a required type; --no-changelog lifts it', () => {
  assert.equal(ready(['src/core/util/log.ts']).ready, false);
  const r = ready(['src/core/util/log.ts'], { noChangelog: 'internal refactor' });
  assert.equal(r.ready, true);
  assert.match(r.body, /no-changelog: internal refactor/);
});

test('globs: {name} captures one folder, ** crosses folders', () => {
  assert.deepEqual(matchGlobs('packs/a-to-b/mappings/x.md', ['packs/{name}/**'])?.captures, {
    name: 'a-to-b',
  });
  assert.equal(matchGlobs('packs/x.md', ['packs/{name}/**']), undefined);
});

test('types.yaml: every rwa command it names exists; validation catches mistakes', () => {
  for (const t of types.types)
    for (const c of [...t.must_pass, ...(t.scaffold ? [t.scaffold] : [])]) {
      const m = /^rwa (\S+)/.exec(c);
      if (m) assert.ok(COMMANDS[m[1]] || m[1] === 'mcp', `${t.id}: ${c}`);
    }
  const bad = validateTypes({ ...types, types: [{ ...types.types[0], id: 'Bad', must_pass: ['make x'] }] });
  assert.ok(bad.some((e) => e.includes('.id')));
  assert.ok(bad.some((e) => e.includes('must start with')));
});

test('generated AGENTS.md: under 80 lines, no pre-rename names, kernel and every type', () => {
  const out = buildOutputs(root);
  const agents = out.get('AGENTS.md') as string;
  assert.ok(agents.split('\n').length < 80);
  assert.doesNotMatch(agents, LEGACY_NAME_RE);
  assert.match(agents, /C11 /);
  for (const t of types.types) assert.ok(agents.includes(`\`${t.id}\``), t.id);
  for (const f of ['CLAUDE.md', '.cursor/rules/contributing.mdc', '.github/copilot-instructions.md'])
    assert.doesNotMatch(out.get(f) as string, LEGACY_NAME_RE, f);
  assert.match(out.get('CLAUDE.md') as string, /^@AGENTS\.md$/m);
});

test('a hand edit of the CONTRIBUTING table is undone by sync, so sync --check fails on it', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-contrib-'));
  try {
    for (const rel of ['harness/contrib', '.github', 'package.json', 'CONTRIBUTING.md', 'docs', 'changes'])
      fs.cpSync(path.join(root, rel), path.join(tmp, rel), { recursive: true });
    const f = path.join(tmp, 'CONTRIBUTING.md');
    const good = fs.readFileSync(f, 'utf8');
    assert.equal(contribOutputs(tmp).get('CONTRIBUTING.md'), good);
    fs.writeFileSync(f, good.replace('| `docs` |', '| `docs-by-hand` |'));
    assert.notEqual(contribOutputs(tmp).get('CONTRIBUTING.md'), fs.readFileSync(f, 'utf8'));
    fs.writeFileSync(f, good.replace('<!-- rwa:contrib:types:end -->', ''));
    assert.throws(() => contribOutputs(tmp), /markers/);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
