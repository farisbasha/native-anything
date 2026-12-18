import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

// The iOS twin of android-defect-guard.test.ts: a defect build whose proof wrote no new iteration (the app was not running after a
// relaunch, an install failed) has no result, so it scores as an error. Copying the latest earlier iteration would score the clean
// port's result (or another defect's) for this defect.
describe('ios-defects.sh: a defect whose proof wrote no new iteration has no result', () => {
  it('never copies an earlier (clean) result into the defect folder', () => {
    const repo = path.resolve(import.meta.dirname, '../..');
    const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-idef-')));
    const out = path.join(dir, 'out');
    const clean = path.join(out, 'runs/today/0001');
    fs.mkdirSync(clean, { recursive: true });
    fs.writeFileSync(path.join(clean, 'result.json'), '{"status":"pass","screen":"today"}');
    fs.writeFileSync(
      path.join(dir, 'defects.json'),
      JSON.stringify({ defects: [{ id: 'd1', screen: 'today', what: 'x' }] }),
    );
    // the faithful bundle, and a build that changes it (so the defect took and the proof runs)
    fs.mkdirSync(path.join(dir, 'app.app'));
    fs.writeFileSync(path.join(dir, 'app.app/main.jsbundle'), 'faithful');
    fs.writeFileSync(
      path.join(dir, 'ci.config.json'),
      JSON.stringify({
        screens: [{ name: 'today', route: '/' }],
        native: {
          app: path.join(dir, 'app.app'),
          build: `printf "$RWA_DEFECT" > ${path.join(dir, 'app.app/main.jsbundle')}`,
        },
      }),
    );
    // a `rwa` that fails before it writes an iteration (as a port that is not running after a relaunch does)
    fs.mkdirSync(path.join(dir, 'ws/dist/src'), { recursive: true });
    fs.writeFileSync(
      path.join(dir, 'ws/dist/src/cli.js'),
      "console.error('error: native today: dev.port is not running after a relaunch'); process.exit(1);",
    );
    fs.mkdirSync(path.join(dir, 'ws/scripts'), { recursive: true });
    fs.copyFileSync(
      path.join(repo, 'scripts/android-defects.mjs'),
      path.join(dir, 'ws/scripts/android-defects.mjs'),
    );
    const r = spawnSync('bash', [path.join(repo, 'scripts/ios-defects.sh')], {
      env: {
        ...process.env,
        CI_DIR: dir,
        CI_CONFIG: path.join(dir, 'ci.config.json'),
        REWRITE_ANYTHING_OUT_DIR: out,
        GITHUB_WORKSPACE: path.join(dir, 'ws'),
        GITHUB_STEP_SUMMARY: '',
      },
      encoding: 'utf8',
    });
    assert.equal(fs.existsSync(path.join(out, 'defects/d1/result.json')), false, r.stdout + r.stderr);
    assert.match(r.stdout, /no new iteration for d1/, `${r.status} ${r.stderr}`);
    const scored = JSON.parse(fs.readFileSync(path.join(out, 'defects/defects.json'), 'utf8'));
    assert.equal(scored.rows[0].result, 'error');
  });
});
