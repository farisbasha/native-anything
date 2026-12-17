import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';

import { PROFILES } from '../src/modes/app/drivers/web/capture.js';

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
      // the web window, when named, is a known profile as wide as the emulator
      if (c.web.device !== undefined) {
        assert.ok(PROFILES[c.web.device], `web.device ${c.web.device} is a known profile`);
        assert.equal(PROFILES[c.web.device].width, 384);
      }
    });

  it('the web window of the hosted emulator is its app area: 2408 px at 450 dpi, less the 24.2 dp status bar and gesture inset', () => {
    const p = PROFILES['android-emulator-34'];
    const dp = 2408 / (450 / 160);
    assert.equal(p.width, 384);
    assert.equal(p.scale, 450 / 160);
    assert.ok(Math.abs(p.height - (dp - 2 * 24.18)) < 0.5, `${p.height} vs ${dp - 2 * 24.18}`);
    const s = read('scripts/expo-dev-proof.sh');
    assert.match(s, /--device "\$DEVICE"/);
    assert.match(s, /device-insets\.txt/);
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

  it('pins the judge to one commit: all but the port and the sample come from it, and it says so (judge.json)', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-judge-'));
    const git = (...a: string[]) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' }).trim();
    const put = (f: string, t: string) => {
      fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true });
      fs.writeFileSync(path.join(dir, f), t);
    };
    const P = 'packs/react-web-to-expo';
    git('init', '-q');
    git('config', 'user.email', 't@example.com');
    git('config', 'user.name', 't');
    put('src/judge.ts', 'old judge');
    put('test/judge.test.ts', 'old test');
    put(`${P}/snippets/rwa-rn-tree.ts`, 'walker');
    put('.github/workflows/expo-dev-proof.yml', 'wf');
    git('add', '-A');
    git('commit', '-qm', 'judge');
    const judge = git('rev-parse', 'HEAD');
    // later: another lane changes src and test together, and the sample is added
    put('src/judge.ts', 'new judge');
    put('test/judge.test.ts', 'new test that needs the new judge');
    put('src/added-later.ts', 'later');
    put(`${P}/examples/app/src/rwa-rn-tree.ts`, 'walker');
    put(`${P}/examples/app/port.tsx`, 'port');
    put(`${P}/proof/app/flow.json`, '{"states":[]}');
    put(
      `${P}/proof/app/ci.json`,
      JSON.stringify({ port: `${P}/examples/app`, flow: `${P}/proof/app/flow.json` }),
    );
    git('add', '-A');
    git('commit', '-qm', 'later');
    const run = git('rev-parse', 'HEAD');
    const pin = () =>
      execFileSync(
        'bash',
        [
          path.join(repo, 'scripts/expo-judge-pin.sh'),
          judge,
          `${P}/proof/app/ci.json`,
          path.join(dir, 'out'),
        ],
        {
          cwd: dir,
          encoding: 'utf8',
          stdio: 'pipe',
        },
      );
    pin();
    const rec = JSON.parse(fs.readFileSync(path.join(dir, 'out/judge.json'), 'utf8'));
    assert.equal(rec.judgeCommit, judge);
    assert.equal(rec.runCommit, run);
    assert.equal(rec.workflowSameAsJudge, true);
    assert.equal(rec.walkerEqualsJudgeSnippet, true);
    assert.match(rec.flowSha256, /^[0-9a-f]{64}$/);
    const has = (f: string) => fs.existsSync(path.join(dir, f));
    assert.equal(fs.readFileSync(path.join(dir, 'src/judge.ts'), 'utf8'), 'old judge');
    assert.equal(
      fs.readFileSync(path.join(dir, 'test/judge.test.ts'), 'utf8'),
      'old test',
      'tests are the judge commit too',
    );
    assert.equal(has('src/added-later.ts'), false);
    assert.equal(fs.readFileSync(path.join(dir, `${P}/examples/app/port.tsx`), 'utf8'), 'port');
    assert.equal(has(`${P}/proof/app/flow.json`), true);
    // a port with another walker is refused
    git('checkout', '-q', '--force', run);
    put(`${P}/examples/app/src/rwa-rn-tree.ts`, 'edited walker');
    git('commit', '-qam', 'edited walker');
    assert.throws(
      pin,
      (e: { stdout?: string; status?: number }) =>
        e.status === 1 && /is not the judge's/.test(e.stdout ?? ''),
    );
  });

  it('pins the judge before anything is built, and uploads judge.json', () => {
    const wf = read(WORKFLOW);
    assert.match(wf, /judge_ref:/);
    assert.ok(wf.indexOf('expo-judge-pin.sh') < wf.indexOf('npm ci --ignore-scripts && npm run build'));
    assert.match(wf, /expo-dev-proof-out\/judge\.json/);
  });

  it("keeps Gradle's downloads between runs (dependency cache only, pinned action)", () => {
    const wf = read(WORKFLOW);
    assert.match(wf, /actions\/cache@[0-9a-f]{40} # v\d/);
    assert.match(wf, /\.gradle\/caches\/modules-2/);
    assert.ok(wf.indexOf('.gradle/caches') < wf.indexOf('Build the port'));
  });
});
