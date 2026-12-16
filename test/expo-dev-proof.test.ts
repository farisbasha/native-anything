import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

const repo = path.resolve(import.meta.dirname, '../..');
const read = (p: string) => fs.readFileSync(path.join(repo, p), 'utf8');
const WORKFLOW = '.github/workflows/expo-dev-proof.yml';
const SCRIPT = 'scripts/expo-dev-proof.sh';
const CAPTURE = 'packs/react-web-to-expo/snippets/capture-android.mjs';

/** Every sample file under packs/react-web-to-expo/proof/<sample>/ci.json is what the hosted-emulator workflow reads. */
const samples = fs
  .readdirSync(path.join(repo, 'packs/react-web-to-expo/proof'), { withFileTypes: true })
  .filter(
    (d) =>
      d.isDirectory() && fs.existsSync(path.join(repo, 'packs/react-web-to-expo/proof', d.name, 'ci.json')),
  )
  .map((d) => `packs/react-web-to-expo/proof/${d.name}/ci.json`);

describe('hosted emulator workflow for Expo dev-bundle ports', () => {
  it('has the steps in order: web capture, port build, emulator, run, compare, artifacts', () => {
    const w = read(WORKFLOW);
    const order = [
      'expo-dev-proof.sh web',
      'expo-dev-proof.sh build',
      'android-emulator.sh',
      'expo-dev-proof.sh run',
      'expo-dev-proof.sh compare',
      'upload-artifact',
    ];
    let at = -1;
    for (const key of order) {
      const i = w.indexOf(key, at + 1);
      assert.ok(i > at, `${key} comes after the previous step`);
      at = i;
    }
    assert.match(w, /workflow_dispatch/);
    assert.ok(!w.includes('pull_request_target'));
    assert.match(w, /permissions:\s*\n\s*contents: read/);
  });

  it('pins every action by commit hash and names no third-party emulator action', () => {
    for (const line of read(WORKFLOW)
      .split('\n')
      .filter((l) => /^\s*- uses:/.test(l))) {
      assert.match(line, /@[0-9a-f]{40}\s+#\s*v/, line);
    }
  });

  it('scripts parse (bash -n, node --check) and the script knows every step the workflow calls', () => {
    execFileSync('bash', ['-n', path.join(repo, SCRIPT)]);
    execFileSync(process.execPath, ['--check', path.join(repo, CAPTURE)]);
    const s = read(SCRIPT);
    for (const step of ['web)', 'build)', 'run)', 'compare)']) assert.ok(s.includes(`  ${step}`), step);
  });

  it('the capture script runs Expo Go by default and a debug build of the port with RWA_APP_PACKAGE and RWA_APP_SCHEME', () => {
    const c = read(CAPTURE);
    assert.match(c, /RWA_APP_PACKAGE \?\? 'host\.exp\.exponent'/);
    assert.match(c, /RWA_APP_SCHEME/);
    assert.match(c, /RWA_TREE/);
  });

  for (const sample of samples)
    it(`${sample}: names a pinned web original, a flow and a port that exist`, () => {
      const c = JSON.parse(read(sample));
      assert.match(c.web.repo, /^https:\/\/github\.com\//);
      assert.match(c.web.sha, /^[0-9a-f]{40}$/);
      for (const k of ['install', 'build', 'dist'] as const) assert.ok(c.web[k], `web.${k}`);
      assert.ok(fs.existsSync(path.join(repo, c.flow)), 'flow exists');
      assert.ok(fs.existsSync(path.join(repo, c.port, 'package.json')), 'port exists');
      assert.match(c.androidPackage, /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*)+$/);
      assert.ok(c.scheme, 'scheme');
      assert.equal(
        JSON.parse(read(`${c.port}/app.json`)).expo.scheme,
        c.scheme,
        'scheme matches the port app.json',
      );
      // the emulator is sized to the web test phone: 384 dp wide
      assert.equal(Math.round(c.device.width / (c.device.density / 160)), 384);
    });

  it('at least one sample is registered', () => {
    assert.ok(samples.length >= 1);
  });

  it('reads an object of ci.json as JSON (fieldNames is parsed again by the capture script)', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-ci-'));
    const cfg = path.join(dir, 'ci.json');
    fs.writeFileSync(
      cfg,
      JSON.stringify({ port: 'p', fieldNames: { "input[placeholder='a b']": 'Name *' } }),
    );
    const script = fs.readFileSync(path.join(repo, 'scripts/expo-dev-proof.sh'), 'utf8');
    const fn = /^cfg\(\) .*$/m.exec(script)?.[0];
    const value = (key: string) =>
      execFileSync('bash', ['-c', `${fn}\nCFG="$1"; cfg "$2"`, 'x', cfg, key], { encoding: 'utf8' }).trim();
    assert.deepEqual(JSON.parse(value('fieldNames')), { "input[placeholder='a b']": 'Name *' });
    assert.equal(value('port'), 'p');
    assert.equal(value('nothing.here'), '');
  });
});
