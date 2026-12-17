import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { packDone, packIsNew, sections, tableRows } from '../../src/core/packs/done.js';

// `rwa pack done`: the definition of done of a new pack, checked on a copy of a real pack in a throw-away git repository.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const ID = 'express-to-fastify';
const SHA = 'a'.repeat(40);

const PREREG = `# Pre-registration: ${ID}

## Application

- Repository: https://github.com/example/app
- Commit: ${SHA}
- Licence: MIT, LICENSE file at that commit
- Candidates: example/other (GPL-3.0, dropped for its licence)

## What will be compared

| Id | Request or state | How it is reached | Why it matters |
|---|---|---|---|
| r1 | GET /a | anonymous | list |
| r2 | POST /a | signed in | create |
| r3 | DELETE /a/1 | second user | access |

## Pass criteria

- every request passes at the default thresholds, no waiver

## Not compared

- uploads

## Amendments
`;

const LOG = `# Port log

## What I read

- the gold pack

## Log

- 1. trailing slash differs
- 2. error body shape
- 3. key order

## Turned into rules

- keep.01: from entry 1
`;

const DEFECTS = `# Planted defects

| Id | Defect | Where | Expected finding | Result | Why missed |
|---|---|---|---|---|---|
| d1 | no owner check | routes | access | caught | |
| d2 | wrong status | routes | status | caught | |
| d3 | ms dropped | json | body | missed | timestamps are normalised |
`;

function git(dir: string, ...args: string[]): string {
  const r = spawnSync('git', ['-c', 'user.email=t@t', '-c', 'user.name=t', ...args], {
    cwd: dir,
    encoding: 'utf8',
  });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout;
}

function setup(order: 'prereg-first' | 'port-first', prereg = PREREG): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-done-'));
  fs.cpSync(path.join(root, 'packs', ID), path.join(dir, 'packs', ID), { recursive: true });
  fs.cpSync(
    path.join(root, 'examples', `api-${ID}`, 'results'),
    path.join(dir, 'examples', `api-${ID}`, 'results'),
    {
      recursive: true,
    },
  );
  git(dir, 'init', '-q', '-b', 'main');
  git(dir, 'add', '-A');
  git(dir, 'commit', '-qm', 'base');
  git(dir, 'branch', 'base');
  const proof = path.join(dir, 'packs', ID, 'proof');
  const port = path.join(dir, 'examples', `api-${ID}`, 'port');
  const writePrereg = () => {
    fs.writeFileSync(path.join(proof, 'PREREG.md'), prereg);
    git(dir, 'add', '-A');
    git(dir, 'commit', '-qm', 'prereg');
  };
  const writePort = () => {
    fs.mkdirSync(port, { recursive: true });
    fs.writeFileSync(path.join(port, 'index.js'), 'export {};\n');
    git(dir, 'add', '-A');
    git(dir, 'commit', '-qm', 'port');
  };
  if (order === 'prereg-first') {
    writePrereg();
    writePort();
  } else {
    writePort();
    writePrereg();
  }
  fs.writeFileSync(path.join(proof, 'PORT-LOG.md'), LOG);
  fs.writeFileSync(path.join(proof, 'DEFECTS.md'), DEFECTS);
  fs.appendFileSync(path.join(proof, 'README.md'), '\n## Not covered\n\n- dark mode\n');
  return dir;
}

test('a complete new pack is done; the lines name what they counted', (t) => {
  const dir = setup('prereg-first');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const lines = packDone(dir, ID, { base: 'base' });
  assert.ok(
    lines.every((l) => l.ok),
    lines
      .filter((l) => !l.ok)
      .map((l) => l.label)
      .join('\n'),
  );
  assert.ok(lines.some((l) => /2 of 3 planted defects caught/.test(l.label)));
  assert.ok(lines.some((l) => /complete before the first port commit/.test(l.label)));
  assert.equal(packIsNew(dir, ID, 'base'), false);
  assert.equal(packIsNew(dir, 'a-to-b', 'base'), true);
  assert.equal(packIsNew(dir, ID, 'no-such-ref'), undefined);
});

test('a port committed before the pre-registration is not done', (t) => {
  const dir = setup('port-first');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const line = packDone(dir, ID, { base: 'base' }).find((l) => /pre-registration/.test(l.label));
  assert.equal(line?.ok, false);
  assert.match(line?.label ?? '', /not in the commits before the first port commit/);
});

test('after the port began only "Amendments" may change', (t) => {
  const dir = setup('prereg-first');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const f = path.join(dir, 'packs', ID, 'proof', 'PREREG.md');
  const note = '\n- 18 Dec: search is not compared, it needs a paid service\n';
  fs.writeFileSync(f, PREREG.replace('no waiver', 'two waivers') + note);
  git(dir, 'commit', '-qam', 'edit');
  const bad = packDone(dir, ID, { base: 'base' }).filter((l) => !l.ok);
  assert.deepEqual(bad.length, 1, 'an amendment does not excuse a changed criterion');
  assert.match(bad[0].label, /changed above "## Amendments"/);
  fs.writeFileSync(f, PREREG + note);
  git(dir, 'commit', '-qam', 'amend');
  assert.ok(packDone(dir, ID, { base: 'base' }).every((l) => l.ok));
});

test('an unfilled scaffold committed before the port does not count as a pre-registration', (t) => {
  const dir = setup('prereg-first', PREREG.replace('- uploads', '- TODO(pack)'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.writeFileSync(path.join(dir, 'packs', ID, 'proof', 'PREREG.md'), PREREG);
  git(dir, 'commit', '-qam', 'filled too late');
  const bad = packDone(dir, ID, { base: 'base' }).filter((l) => !l.ok);
  assert.match(bad.map((l) => l.label).join(), /still had TODO\(pack\) when the port began/);
});

test('undecided defects, unknown rule ids, an empty Not covered and a claimed status fail', (t) => {
  const dir = setup('prereg-first');
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  const proof = path.join(dir, 'packs', ID, 'proof');
  fs.writeFileSync(
    path.join(proof, 'DEFECTS.md'),
    DEFECTS.replace('| caught | |\n| d2', '| maybe | |\n| d2'),
  );
  fs.writeFileSync(path.join(proof, 'PORT-LOG.md'), LOG.replace('keep.01', 'nothere.07'));
  fs.writeFileSync(path.join(proof, 'README.md'), '# Proof\n\n## Not covered\n\n');
  const manifest = path.join(dir, 'packs', ID, 'pack.yaml');
  fs.appendFileSync(manifest, 'status: verified\n');
  const failed = packDone(dir, ID, { base: 'base' })
    .filter((l) => !l.ok)
    .map((l) => l.label)
    .join('\n');
  assert.match(failed, /without "caught" or "missed"/);
  assert.match(failed, /nothere\.07/);
  assert.match(failed, /Not covered/);
  assert.match(failed, /no status claimed/);
});

test('sections and tables are read the way the templates write them', () => {
  const s = sections('# T\n\n## Application\n\nx\n\n## Not compared\n<!-- hint -->\n');
  assert.equal(s.get('application')?.trim(), 'x');
  assert.equal(s.get('not compared')?.trim(), '');
  assert.deepEqual(tableRows(DEFECTS).header.slice(4), ['result', 'why missed']);
  assert.equal(tableRows(DEFECTS).rows.length, 3);
});

test('the scaffold writes the proof notes with markers that rwa pack done reports', () => {
  for (const f of ['PREREG.md.tpl', 'PORT-LOG.md.tpl', 'DEFECTS.md.tpl', 'README.md.tpl']) {
    const text = fs.readFileSync(path.join(root, 'templates', 'pack', 'common', 'proof', f), 'utf8');
    assert.match(text, /TODO\(pack\)/, f);
  }
  const readme = fs.readFileSync(
    path.join(root, 'templates', 'pack', 'common', 'proof', 'README.md.tpl'),
    'utf8',
  );
  assert.ok(sections(readme).has('not covered'));
});
