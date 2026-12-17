import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const cli = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'src', 'cli.js');

// macOS keeps the temp folder behind a symlink (/var -> /private/var): the shell's working folder is the real path
// while `--dir` may be the link. A plan validated that way must still count as accepted (gate G4).
test('rwa validate records the acceptance when --dir is a symlink to the working folder', () => {
  const real = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-accept-')));
  const link = `${real}-link`;
  try {
    fs.symlinkSync(real, link);
    const run = (...args: string[]) =>
      spawnSync(process.execPath, [cli, ...args], {
        cwd: real,
        encoding: 'utf8',
        env: { ...process.env, RWA_ACTOR: 'tester' },
      });
    assert.equal(run('start').status, 0);
    fs.mkdirSync(path.join(real, 'old'));
    fs.writeFileSync(
      path.join(real, '.rewrite-anything/plan.json'),
      JSON.stringify({
        schema: 'rewrite-anything/plan@0',
        mode: 'api',
        original: { dirs: ['old'] },
        port: { dir: 'new' },
        units: [
          {
            id: 'auth',
            kind: 'endpoint-group',
            covers: ['POST /api/users'],
            proof: { items: ['auth/*'] },
            port_paths: ['src/users.ts'],
          },
        ],
        shared_paths: ['src/app.ts'],
      }),
    );
    assert.equal(run('validate', '.rewrite-anything/plan.json', '--dir', link).status, 0);
    const journal = fs.readFileSync(path.join(real, '.rewrite-anything/journal.jsonl'), 'utf8');
    assert.match(journal, /"type":"artifact-accepted"/);
  } finally {
    fs.rmSync(link, { force: true });
    fs.rmSync(real, { recursive: true, force: true });
  }
});
