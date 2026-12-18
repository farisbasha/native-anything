import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import { Adb, isSignatureMismatch } from '../src/modes/app/drivers/android/adb.js';

describe('Adb.installPort: a port signed with another key replaces the installed one', () => {
  const mismatch =
    'adb: failed to install x.apk: Failure [INSTALL_FAILED_UPDATE_INCOMPATIBLE: Existing package dev.port signatures do not match newer version; ignoring!]';
  it('recognises the signature mismatch only', () => {
    assert.equal(isSignatureMismatch(mismatch), true);
    assert.equal(isSignatureMismatch('Failure [INSTALL_FAILED_INSUFFICIENT_STORAGE]'), false);
  });

  it('uninstalls the port package and installs again, only on a signature mismatch', async () => {
    const calls: string[] = [];
    let first = true;
    const apk = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-apk-')), 'port.apk');
    fs.writeFileSync(apk, 'x');
    const adb = new Adb('emu', async (args) => {
      calls.push(args.join(' '));
      if (args[0] === 'install' && first) {
        first = false;
        return { code: 1, out: Buffer.from(''), err: mismatch };
      }
      return { code: 0, out: Buffer.from('Success'), err: '' };
    });
    assert.equal(await adb.installPort(apk, 'dev.port'), 'reinstalled');
    assert.deepEqual(
      calls.map((c) => c.split(' ')[0]),
      ['install', 'uninstall', 'install'],
    );
    assert.ok(calls[1].endsWith('uninstall dev.port'));
  });

  it('throws other install errors as before', async () => {
    const apk = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-apk-')), 'port.apk');
    fs.writeFileSync(apk, 'x');
    const adb = new Adb('emu', async () => ({
      code: 1,
      out: Buffer.from(''),
      err: 'Failure [INSTALL_FAILED_INSUFFICIENT_STORAGE]',
    }));
    await assert.rejects(adb.installPort(apk, 'dev.port'), /INSUFFICIENT_STORAGE/);
  });
});

describe('android-defects.sh: a defect whose proof wrote no new iteration has no result', () => {
  it('never copies an earlier (clean) result into the defect folder', () => {
    const repo = path.resolve(import.meta.dirname, '../..');
    const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-def-')));
    const out = path.join(dir, 'out');
    const clean = path.join(out, 'runs/today/0001');
    fs.mkdirSync(clean, { recursive: true });
    fs.writeFileSync(path.join(clean, 'result.json'), '{"status":"pass","screen":"today"}');
    fs.writeFileSync(
      path.join(dir, 'defects.json'),
      JSON.stringify({ defects: [{ id: 'd1', screen: 'today', what: 'x' }] }),
    );
    fs.writeFileSync(path.join(dir, 'ci.config.json'), JSON.stringify({ native: { build: 'true' } }));
    // a `rwa` that fails before it writes an iteration (as an install failure does)
    fs.mkdirSync(path.join(dir, 'ws/dist/src'), { recursive: true });
    fs.writeFileSync(
      path.join(dir, 'ws/dist/src/cli.js'),
      "console.error('error: adb install failed'); process.exit(1);",
    );
    fs.mkdirSync(path.join(dir, 'ws/scripts'), { recursive: true });
    fs.copyFileSync(
      path.join(repo, 'scripts/android-defects.mjs'),
      path.join(dir, 'ws/scripts/android-defects.mjs'),
    );
    const r = spawnSync('bash', [path.join(repo, 'scripts/android-defects.sh')], {
      env: {
        ...process.env,
        CI_DIR: dir,
        CI_CONFIG: path.join(dir, 'ci.config.json'),
        RWA_OUT: out,
        GITHUB_WORKSPACE: path.join(dir, 'ws'),
        GITHUB_STEP_SUMMARY: '',
      },
      encoding: 'utf8',
    });
    assert.equal(fs.existsSync(path.join(out, 'defects/d1/result.json')), false, r.stdout + r.stderr);
    assert.match(r.stdout, /no new iteration for d1/, `${r.status} ${r.error} ${r.stderr}`);
    const scored = JSON.parse(fs.readFileSync(path.join(out, 'defects/defects.json'), 'utf8'));
    assert.equal(scored.rows[0].result, 'error');
  });
});

describe('android-defects.sh: a defect build whose APK content equals the faithful one is not in the build', () => {
  const repo = path.resolve(import.meta.dirname, '../..');
  const setup = (build: string) => {
    const dir = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-def-nb-')));
    const out = path.join(dir, 'out');
    fs.mkdirSync(path.join(out, 'runs/today/0001'), { recursive: true });
    fs.writeFileSync(path.join(out, 'runs/today/0001/result.json'), '{"status":"pass","screen":"today"}');
    fs.writeFileSync(
      path.join(dir, 'defects.json'),
      JSON.stringify({ defects: [{ id: 'd1', screen: 'today', what: 'x', region: [0, 0, 400, 800] }] }),
    );
    // a tiny APK (a zip) with a JS bundle; the build either leaves it as it is or writes the defect into the bundle
    const mk = `import zipfile,sys\nwith zipfile.ZipFile(sys.argv[1],'w') as z: z.writestr('assets/index.android.bundle', sys.argv[2]); z.writestr('META-INF/CERT.SF', sys.argv[3])`;
    fs.writeFileSync(path.join(dir, 'mk.py'), mk);
    spawnSync('python3', [path.join(dir, 'mk.py'), path.join(dir, 'app.apk'), 'faithful', 'sig-1']);
    fs.writeFileSync(path.join(dir, 'ci.config.json'), JSON.stringify({ native: { app: 'app.apk', build } }));
    // a `rwa` that writes a failing iteration with a cluster over the region (what a judged defect looks like)
    fs.mkdirSync(path.join(dir, 'ws/dist/src'), { recursive: true });
    fs.writeFileSync(
      path.join(dir, 'ws/dist/src/cli.js'),
      `const fs=require('fs');const d=process.env.RWA_OUT+'/runs/today/0002';fs.mkdirSync(d,{recursive:true});fs.writeFileSync(d+'/result.json',JSON.stringify({screen:'today',status:'fail',reasons:['ink 92%'],pixel:{inkMatch:92,clusters:[{x:10,y:10,w:100,h:100,pixels:9000}]}}));`,
    );
    fs.mkdirSync(path.join(dir, 'ws/scripts'), { recursive: true });
    fs.copyFileSync(
      path.join(repo, 'scripts/android-defects.mjs'),
      path.join(dir, 'ws/scripts/android-defects.mjs'),
    );
    const r = spawnSync('bash', [path.join(repo, 'scripts/android-defects.sh')], {
      env: {
        ...process.env,
        CI_DIR: dir,
        CI_CONFIG: path.join(dir, 'ci.config.json'),
        RWA_OUT: out,
        GITHUB_WORKSPACE: path.join(dir, 'ws'),
        GITHUB_STEP_SUMMARY: '',
      },
      encoding: 'utf8',
    });
    const scored = JSON.parse(fs.readFileSync(path.join(out, 'defects/defects.json'), 'utf8'));
    return { r, row: scored.rows[0] };
  };

  it('scores error ("defect not in the build") when the rebuilt APK has the same content, even if re-signed', () => {
    // the build re-signs (META-INF changes) but the content stays the faithful one
    const { r, row } = setup('python3 mk.py app.apk faithful sig-2');
    assert.equal(row.result, 'error', r.stdout + r.stderr);
    assert.match(row.why, /not in the build/);
  });

  it('judges the defect as before when the bundle changed', () => {
    const { r, row } = setup('python3 mk.py app.apk "$RWA_DEFECT" sig-2');
    assert.equal(row.result, 'caught', r.stdout + r.stderr);
  });
});
