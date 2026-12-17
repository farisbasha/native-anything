import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, describe, it } from 'node:test';

// scripts/api-proof/mutants.mjs without Docker: a stub rig (every command succeeds) and a stub `rwa` that writes a
// findings.json with one finding when the port's marker file says a defect is planted.
const root = path.resolve(import.meta.dirname, '../..');
const runner = path.join(root, 'scripts/api-proof/mutants.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-mutants-runner-'));
after(() => fs.rmSync(tmp, { recursive: true, force: true }));

function pair(name: string, table: object, files: Record<string, string>) {
  const d = path.join(tmp, name);
  fs.mkdirSync(path.join(d, 'rig'), { recursive: true });
  for (const [f, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(d, 'port', f)), { recursive: true });
    fs.writeFileSync(path.join(d, 'port', f), text);
  }
  fs.writeFileSync(
    path.join(d, 'proof.json'),
    JSON.stringify({ config: 'c.api.json', portDir: 'port', outDir: 'results' }),
  );
  fs.writeFileSync(path.join(d, 'c.api.json'), '{}');
  // the rig records the folder it was asked to build, so the stub CLI can read the planted port
  fs.writeFileSync(
    path.join(d, 'rig/rig.sh'),
    `#!/bin/bash\n[ "$1" = build-new ] && [ -n "$2" ] && echo "$2" > "${d}/built"\nexit 0\n`,
    { mode: 0o755 },
  );
  fs.writeFileSync(
    path.join(d, 'rig/mutants.json'),
    JSON.stringify({ schema: 'rewrite-anything/seeded-defect-patches@0', ...table }),
  );
  return d;
}

const stub = path.join(tmp, 'rwa-stub.mjs');
fs.writeFileSync(
  stub,
  `import fs from 'node:fs'; import path from 'node:path';
const out = process.argv[process.argv.indexOf('--out') + 1];
const pairDir = path.dirname(process.argv[process.argv.indexOf('--config') + 1]);
const built = fs.readFileSync(path.join(pairDir, 'built'), 'utf8').trim();
const planted = fs.readFileSync(path.join(built, 'app/a.php'), 'utf8').includes('DEFECT');
fs.writeFileSync(path.join(out, 'findings.json'), JSON.stringify({ findings: planted ? [{ summary: 'differs' }] : [] }));
`,
);
const runIt = (d: string) =>
  spawnSync(process.execPath, [runner, d, '--no-up', '--out', path.join(d, 'out.json')], {
    encoding: 'utf8',
    env: { ...process.env, RWA: `${process.execPath} ${stub}` },
  });

describe('api-proof mutants.mjs', () => {
  it('a run where every defect is an error exits 1 and writes no result', () => {
    const d = pair(
      'all-errors',
      { defects: [{ id: 'a', defect: 'x', file: 'a.php', old: 'nope', new: 'DEFECT' }] },
      { 'app/a.php': 'ok' },
    );
    const r = runIt(d);
    assert.equal(r.status, 1, r.stderr);
    assert.match(r.stderr, /ERROR a: file src\/a\.php does not exist/);
    assert.ok(!fs.existsSync(path.join(d, 'out.json')));
  });

  it('`root: "."` names files from the port folder (a port without src/), and a caught defect exits 0', () => {
    const d = pair(
      'root-dot',
      { root: '.', defects: [{ id: 'a', defect: 'x', file: 'app/a.php', old: 'ok', new: 'DEFECT' }] },
      { 'app/a.php': 'ok' },
    );
    const r = runIt(d);
    assert.equal(r.status, 0, r.stderr);
    const res = JSON.parse(fs.readFileSync(path.join(d, 'out.json'), 'utf8'));
    assert.deepEqual(
      res.mutants.map((m: { id: string; caught: boolean }) => [m.id, m.caught]),
      [
        ['baseline-unmodified', false],
        ['a', true],
      ],
    );
  });
});
