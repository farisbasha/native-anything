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
import {
  defaultBase,
  isProjectRemote,
  notCoveredOf,
  proofNumbers,
  prReadiness,
} from '../../src/core/contrib/ready.js';
import { classify, loadTypes, matchGlobs, validateTypes } from '../../src/core/contrib/types.js';
import { LEGACY_NAME_RE } from '../../src/core/legacy-names.js';

// test files run from dist/test/contrib: the repository is three levels up
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const types = loadTypes(root);
const ok = () => ({ status: 0, output: 'ok' });
const ready = (files: string[], extra: Partial<Parameters<typeof prReadiness>[0]> = {}) =>
  prReadiness({
    root,
    files,
    base: 'origin/main',
    types,
    stale: () => [],
    exec: ok,
    behind: () => 0,
    remotes: () => ({ origin: 'https://github.com/farisbasha/rewrite-anything.git' }),
    brandCheck: () => ({ state: 'pass' }),
    packDone: () => ({ unproven: false, stage: 'port', lines: [] }),
    ...extra,
  });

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

test('a pack body names the pack, shows only the checklist of its type and the numbers of its report', () => {
  const r = ready(['packs/express-to-fastify/pack.yaml', 'changes/x.md']);
  assert.equal(r.type, 'pack');
  assert.doesNotMatch(r.body, /<id>|\{name\}|numbers: $/m);
  assert.match(r.body, /## Not tested/);
  assert.match(r.body, /`rwa pack ready express-to-fastify`/);
  assert.doesNotMatch(r.body, /Add or fix a rule or mapping in one pack \(`pack-rule`\)/);
  assert.match(
    r.body,
    /numbers: MATCH: 436\/436 items pass; 0 high, 0 medium, 0 low finding\(s\); noise floor 0\/419 differ$/m,
  );
  assert.equal(
    proofNumbers(root, 'express-to-fastify'),
    'MATCH: 436/436 items pass; 0 high, 0 medium, 0 low finding(s); noise floor 0/419 differ',
  );
  // a pack without a report keeps the hint, never an empty field
  const none = ready(['packs/nextjs-to-expo/pack.yaml', 'changes/x.md']);
  assert.match(none.body, /numbers: <the MATCH line of your run>$/m);
  assert.equal(notCoveredOf(root, 'nextjs-to-expo'), undefined);
  // a pack with a "Not covered" list gets it in the body, under the template's line
  const go = ready(['packs/express-to-go/pack.yaml', 'changes/x.md']);
  const list = notCoveredOf(root, 'express-to-go') ?? '';
  assert.ok(list.startsWith('- '), 'express-to-go lists what it does not cover');
  assert.ok(go.body.includes(`What is not covered (copy from \`proof/README.md\`):\n\n${list}`));
});

test('a branch behind main is told to rebase (a warning, not a blocker)', () => {
  const r = ready(['docs/agents.md'], { behind: () => 3 });
  const line = r.branch.find((l) => /behind/.test(l.label));
  assert.ok(line);
  assert.equal(line.ok, false);
  assert.equal(line.blocking, false);
  assert.match(line.fix ?? '', /git rebase origin\/main/);
  assert.equal(r.ready, true);
  assert.match(r.body, /your branch is 3 commit\(s\) behind origin\/main/);
});

test('the poster check runs when a poster input changes, and a stale poster blocks', () => {
  let ran = 0;
  const stale = {
    brandCheck: () => {
      ran++;
      return { state: 'fail' as const, tail: 'posters are stale: packs/expo-to-compose/pack.yaml changed' };
    },
  };
  const none = ready(['docs/agents.md'], stale);
  assert.equal(ran, 0, 'an unrelated change does not run the poster check');
  assert.equal(none.branch.length, 1);
  const r = ready(['packs/vue-to-react/pack.yaml', 'changes/x.md'], { ...stale, behind: () => 2 });
  assert.equal(ran, 1);
  const line = r.branch.find((l) => /posters are stale/.test(l.label));
  assert.ok(line?.blocking);
  assert.match(line?.fix ?? '', /rebase first/);
  assert.equal(r.ready, false);
  assert.ok(r.commands.every((c) => c.state === 'skipped'));
  // missing brand dependencies: say so, do not block
  const nodeps = ready(['packs/vue-to-react/pack.yaml', 'changes/x.md'], {
    brandCheck: () => ({ state: 'no-deps' }),
  });
  assert.equal(nodeps.ready, true);
  assert.ok(nodeps.branch.some((l) => /brand\/node_modules is missing/.test(l.label) && !l.blocking));
});

test('a fork clone: origin is the contributor copy, so the report says to add upstream and use it as the base', () => {
  const r = ready(['docs/agents.md'], {
    remotes: () => ({ origin: 'git@github.com:someone/rewrite-anything.git' }),
  });
  const line = r.branch.find((l) => /a fork\?/.test(l.label));
  assert.ok(line);
  assert.equal(line.blocking, false);
  assert.match(line.fix ?? '', /git remote add upstream https:\/\/github\.com\/farisbasha\/rewrite-anything/);
  assert.equal(r.ready, true, 'the fork hint never blocks');
  // with an upstream remote, or when origin is the project itself, there is nothing to say
  const withUp = ready(['docs/agents.md'], {
    remotes: () => ({
      origin: 'https://github.com/someone/rewrite-anything',
      upstream: 'git@github.com:farisbasha/rewrite-anything.git',
    }),
  });
  assert.ok(!withUp.branch.some((l) => /a fork\?/.test(l.label)));
  assert.ok(
    !ready(['docs/agents.md'], { base: 'upstream/main' }).branch.some((l) => /a fork\?/.test(l.label)),
  );
});

test('a branch behind upstream/main is told to fetch upstream; the default base prefers upstream/main', () => {
  const r = ready(['docs/agents.md'], { base: 'upstream/main', behind: () => 2 });
  assert.match(
    r.branch.find((l) => /behind/.test(l.label))?.fix ?? '',
    /git fetch upstream && git rebase upstream\/main/,
  );
  assert.equal(isProjectRemote('https://github.com/Someone/rewrite-anything'), false);
  assert.equal(isProjectRemote('https://github.com/farisbasha/rewrite-anything/'), true);

  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-fork-'));
  try {
    const sh = (...a: string[]) => spawnSync('git', a, { cwd: tmp, encoding: 'utf8' });
    sh('init', '-q', '-b', 'main');
    sh('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '--allow-empty', '-m', 'one');
    assert.equal(defaultBase(tmp), 'main');
    sh('update-ref', 'refs/remotes/origin/main', 'HEAD');
    assert.equal(defaultBase(tmp), 'origin/main');
    sh('update-ref', 'refs/remotes/upstream/main', 'HEAD');
    assert.equal(defaultBase(tmp), 'upstream/main');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('an unproven pack: the definition of done blocks; a proven one only gets a note', () => {
  const lines = [
    { ok: true, blocking: false, label: 'no status claimed' },
    { ok: false, blocking: true, label: 'PREREG.md is missing', fix: 'harness/contrib/pack/2-prereg.md' },
  ];
  const run = (unproven: boolean | undefined, stage: 'scaffold' | 'port' = 'port', l = lines) =>
    ready(['packs/express-to-fastify/pack.yaml', 'changes/x.md'], {
      packDone: () => ({ unproven, stage, lines: l }),
    });
  const open = run(true);
  assert.equal(open.ready, false);
  assert.ok(open.done.some((l) => l.blocking && /PREREG/.test(l.label)));
  assert.ok(
    open.commands.every((c) => c.state === 'pass'),
    'the checks still run',
  );
  const proven = run(false);
  assert.equal(proven.ready, true);
  assert.ok(proven.done.every((l) => !l.blocking));
  const start = run(
    true,
    'scaffold',
    lines.map((l) => ({ ...l, blocking: false })),
  );
  assert.equal(start.ready, true, 'a scaffold for others to fill in is a valid pull request');
  assert.ok(start.done.some((l) => /stage scaffold/.test(l.label)));
  assert.ok(
    run(undefined).done.some((l) => !l.ok && !l.blocking && /cannot tell/.test(l.label)),
    'a shallow clone says so',
  );
  assert.equal(ready(['docs/agents.md']).done.length, 0);
});
