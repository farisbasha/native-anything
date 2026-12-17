import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { after, describe, it } from 'node:test';

import { addEntry } from '../src/core/ledger/add.js';
import { currentPortTree } from '../src/core/ledger/status.js';
import { buildWebParityReport } from '../src/modes/app/web-report.js';
import { repo, tmpRoot } from './helpers/pack.js';

const tmp = tmpRoot();
after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const script = (n: string) => path.join(repo, 'scripts/web-proof', n);
const node = (n: string, ...a: string[]) =>
  spawnSync(process.execPath, [script(n), ...a], { encoding: 'utf8' });
const pair = path.join(repo, 'packs/vue-to-react/examples/conduit');

describe('web-proof plan.mjs and check.mjs', () => {
  it('lists the Conduit proof with the scripts it runs', () => {
    const r = node('plan.mjs', 'vue-to-react-conduit');
    assert.equal(r.status, 0, r.stderr);
    const [p] = JSON.parse(r.stdout);
    assert.equal(p.id, 'vue-to-react-conduit');
    assert.equal(p.dir, 'packs/vue-to-react/examples/conduit');
    assert.equal(p.buildPort, 'build-port.sh');
    assert.equal(p.failOn, 'any');
  });

  it('finds a proof by folder name and fails on an unknown one', () => {
    assert.equal(node('plan.mjs', 'conduit').status, 0);
    assert.notEqual(node('plan.mjs', 'nope').status, 0);
    assert.equal(node('plan.mjs', 'vue-to-react').status, 0, 'a pack name works too');
    assert.match(node('plan.mjs', 'nope').stderr, /Known: .*vue-to-react/);
  });

  it('a plan may hold several packs, but two proofs of one pack must name different applications', async () => {
    const { planConflict } = await import(script('plan.mjs'));
    const conduit = JSON.parse(node('plan.mjs', 'conduit').stdout) as { pack: string }[];
    assert.ok(conduit.length >= 4, 'conduit matches the Conduit proof of every pack that has one');
    assert.equal(
      new Set(conduit.map((p) => p.pack)).size,
      conduit.length,
      'one proof per pack: each its own ledger entry',
    );
    assert.equal(node('plan.mjs', 'react-vite-to-nextjs').status, 0, 'two applications of one pack');
    assert.equal(planConflict([]), '');
    const p = (dir: string, app?: string) => ({ pack: 'alpha-to-beta', dir, ...(app ? { app } : {}) });
    assert.equal(planConflict([p('a'), p('b', 'shop')]), '');
    assert.match(
      planConflict([p('a'), p('b')]),
      /a and b both prove the first application of pack alpha-to-beta/,
    );
    assert.match(planConflict([p('a', 'shop'), p('b', 'shop')]), /application "shop"/);
  });

  it('check.mjs accepts the shipped proof folder', () => {
    const r = node('check.mjs');
    assert.equal(r.status, 0, r.stderr + r.stdout);
    assert.match(r.stdout, /ok\s+vue-to-react-conduit/);
  });

  it('check.mjs refuses a folder with a broken manifest, an unpinned original and a missing script', () => {
    const d = path.join(tmp, 'bad');
    fs.mkdirSync(d, { recursive: true });
    fs.writeFileSync(
      path.join(d, 'web-proof.json'),
      JSON.stringify({
        schema: 0,
        id: 'Bad Id',
        title: 't',
        pack: 'vue-to-react',
        from: {},
        to: { framework: 'react' },
        flow: 'flow.json',
        devices: ['nokia'],
        portDir: 'p',
        buildOriginal: 'o.sh',
        buildPort: 'p.sh',
      }),
    );
    fs.writeFileSync(path.join(d, 'o.sh'), '#!/usr/bin/env bash\ngit clone x && git checkout main\n', {
      mode: 0o755,
    });
    const r = node('check.mjs', d);
    assert.equal(r.status, 1);
    for (const m of [
      /id must be kebab-case/,
      /from.framework/,
      /devices must be/,
      /missing p\.sh/,
      /full 40-character commit SHA/,
    ])
      assert.match(r.stderr, m);
  });
});

describe('web-proof capture.sh reset', () => {
  it('runs the reset script of the side before every capture run, and check.mjs wants it to exist and be executable', () => {
    const d = path.join(tmp, 'reset');
    fs.mkdirSync(d, { recursive: true });
    const log = path.join(d, 'calls.log');
    fs.writeFileSync(
      path.join(d, 'web-proof.json'),
      JSON.stringify({ schema: 0, devices: ['desktop-1280'], flow: 'flow.json', reset: 'reset.sh' }),
    );
    fs.writeFileSync(path.join(d, 'flow.json'), '{"states":[{"name":"home"}]}');
    fs.writeFileSync(path.join(d, 'reset.sh'), `#!/usr/bin/env bash\necho "reset $1" >> "${log}"\n`, {
      mode: 0o755,
    });
    // A stand-in for the CLI: records each capture, and the noise compare passes.
    const rwa = path.join(d, 'rwa-stub.mjs');
    fs.writeFileSync(
      rwa,
      `import fs from 'node:fs';\nif (process.argv[3] === 'capture') fs.appendFileSync(${JSON.stringify(log)}, 'capture ' + process.argv[process.argv.indexOf('--out') + 1].split('/').pop() + '\\n');\n`,
    );
    const dist = path.join(d, 'dist');
    fs.mkdirSync(dist, { recursive: true });
    const r = spawnSync('bash', [script('capture.sh'), d, dist, 'original', path.join(d, 'out')], {
      encoding: 'utf8',
      env: { ...process.env, RWA: rwa },
    });
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(fs.readFileSync(log, 'utf8').trim().split('\n'), [
      'reset original',
      'capture original-a',
      'reset original',
      'capture original-b',
    ]);

    fs.chmodSync(path.join(d, 'reset.sh'), 0o644);
    const c = node('check.mjs', d);
    assert.equal(c.status, 1);
    assert.match(c.stderr, /reset\.sh is not executable/);
    fs.rmSync(path.join(d, 'reset.sh'));
    assert.match(node('check.mjs', d).stderr, /missing reset\.sh/);
  });

  it('a failing reset stops the capture with its output', () => {
    const d = path.join(tmp, 'reset-fails');
    fs.mkdirSync(path.join(d, 'dist'), { recursive: true });
    fs.writeFileSync(
      path.join(d, 'web-proof.json'),
      JSON.stringify({ schema: 0, devices: ['desktop-1280'], flow: 'flow.json', reset: 'reset.sh' }),
    );
    fs.writeFileSync(path.join(d, 'flow.json'), '{"states":[{"name":"home"}]}');
    fs.writeFileSync(path.join(d, 'reset.sh'), '#!/usr/bin/env bash\necho "database not ready"\nexit 3\n', {
      mode: 0o755,
    });
    const r = spawnSync(
      'bash',
      [script('capture.sh'), d, path.join(d, 'dist'), 'port', path.join(d, 'out')],
      {
        encoding: 'utf8',
        env: { ...process.env, RWA: path.join(d, 'none.mjs') },
      },
    );
    assert.notEqual(r.status, 0);
    assert.match(r.stderr, /reset of the port failed:[\s\S]*database not ready/);
  });
});

describe('web-proof meta.mjs', () => {
  it('trees: portSha and portTree from git only', () => {
    const r = path.join(tmp, 'portsrc');
    fs.mkdirSync(path.join(r, 'packs/p/examples/x/port'), { recursive: true });
    fs.writeFileSync(path.join(r, 'packs/p/examples/x/port/a.js'), '1');
    const git = (...a: string[]) => spawnSync('git', ['-C', r, ...a], { encoding: 'utf8' });
    git('init', '-q');
    git('add', '-A');
    git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', 'x');
    const out = node(
      'meta.mjs',
      'trees',
      r,
      JSON.stringify([{ id: 'x', dir: 'packs/p/examples/x', portDir: 'port' }]),
    );
    assert.equal(out.status, 0, out.stderr);
    assert.equal(
      JSON.parse(out.stdout)[0].portTree,
      git('rev-parse', 'HEAD:packs/p/examples/x/port').stdout.trim(),
    );
  });

  it('trees: a port folder named with .. (shared with an API proof) resolves to its normal path', () => {
    const r = path.join(tmp, 'portsrc-shared');
    fs.mkdirSync(path.join(r, 'examples/api-p/port'), { recursive: true });
    fs.mkdirSync(path.join(r, 'packs/p/examples/x'), { recursive: true });
    fs.writeFileSync(path.join(r, 'examples/api-p/port/a.php'), '1');
    fs.writeFileSync(path.join(r, 'packs/p/examples/x/flow.json'), '{}');
    const git = (...a: string[]) => spawnSync('git', ['-C', r, ...a], { encoding: 'utf8' });
    git('init', '-q');
    git('add', '-A');
    git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', 'x');
    const out = node(
      'meta.mjs',
      'trees',
      r,
      JSON.stringify([{ id: 'x', dir: 'packs/p/examples/x', portDir: '../../../../examples/api-p/port' }]),
    );
    assert.equal(out.status, 0, out.stderr);
    const want = git('rev-parse', 'HEAD:examples/api-p/port').stdout.trim();
    assert.ok(want);
    assert.equal(JSON.parse(out.stdout)[0].portTree, want);
  });

  it('write: mode web, pack, judge commit, the judge-written stack, no port-supplied versions', () => {
    const out = path.join(tmp, 'out');
    const stack = path.join(tmp, 'stack.json');
    fs.writeFileSync(stack, JSON.stringify([{ id: 'chrome', version: 'Google Chrome 140' }]));
    const r = node(
      'meta.mjs',
      'write',
      '--proof',
      pair,
      '--out',
      out,
      '--kind',
      'prove',
      '--judge-sha',
      'a'.repeat(40),
      '--port-tree',
      'b'.repeat(40),
      '--pr',
      '9',
      '--stack-file',
      stack,
    );
    assert.equal(r.status, 0, r.stderr);
    const m = JSON.parse(fs.readFileSync(path.join(out, 'proof-meta.json'), 'utf8'));
    assert.equal(m.pack, 'vue-to-react');
    assert.equal(m.mode, 'web');
    assert.equal(m.judgeSha, 'a'.repeat(40));
    assert.equal(m.pr, 9);
    assert.deepEqual(m.stack, [{ id: 'chrome', version: 'Google Chrome 140' }]);
  });
});

describe('web-proof verdict.mjs', () => {
  const report = (verdict: string) => {
    const f = path.join(tmp, `r-${verdict}.json`);
    fs.writeFileSync(
      f,
      JSON.stringify({
        summary: { pass: 1, total: 2, verdict },
        results: [
          { id: 'a@d', status: 'pass' },
          { id: 'b@d', status: verdict === 'pass' ? 'pass' : 'fail' },
        ],
      }),
    );
    return f;
  };
  it('exit 0 on a pass, 2 on a fail, 0 on a fail with failOn none, 1 on unreadable input', () => {
    assert.equal(node('verdict.mjs', report('pass'), 'any').status, 0);
    const bad = node('verdict.mjs', report('fail'), 'any');
    assert.equal(bad.status, 2);
    assert.match(bad.stdout, /failing: b@d/);
    assert.equal(node('verdict.mjs', report('fail'), 'none').status, 0);
    assert.equal(node('verdict.mjs', path.join(tmp, 'missing.json')).status, 1);
  });
});

describe('a web proof reaches the ledger', () => {
  it('the publish step accepts the report and the meta of a judge job, and records the pack as mode web', () => {
    const results = path.join(repo, 'packs/vue-to-react/proof/results');
    const flow = JSON.parse(fs.readFileSync(path.join(pair, 'flow.json'), 'utf8'));
    const art = path.join(tmp, 'artifact');
    fs.mkdirSync(art, { recursive: true });
    const report = buildWebParityReport({
      outDir: results,
      flow,
      title: 'Vue to React',
      from: { framework: 'vue' },
      to: { framework: 'react' },
      toolVersion: '0.0.0',
    });
    fs.writeFileSync(path.join(art, 'proof-report.v0.json'), JSON.stringify(report));
    node(
      'meta.mjs',
      'write',
      '--proof',
      pair,
      '--out',
      art,
      '--kind',
      'prove',
      '--judge-sha',
      'c'.repeat(40),
      '--port-tree',
      'd'.repeat(40),
    );
    const ledger = path.join(tmp, 'ledger');
    const r = addEntry({
      artifactDir: art,
      ledgerDir: ledger,
      run: {
        id: '123',
        url: 'https://github.com/farisbasha/rewrite-anything/actions/runs/123',
        workflow: 'Web proof (hosted)',
      },
      judgeOnMain: () => true,
      event: 'workflow_dispatch',
    });
    assert.equal(r.meta.pack, 'vue-to-react');
    assert.equal(r.meta.mode, 'web');
    assert.equal(r.meta.provenance, 'attested');
    assert.equal(r.meta.result, 'pass');
  });

  it('a pull-request run never writes the ledger', () => {
    assert.throws(
      () =>
        addEntry({
          artifactDir: tmp,
          ledgerDir: tmp,
          run: { id: '1', url: 'u' },
          judgeOnMain: () => true,
          event: 'pull_request_target',
        }),
      /never write the ledger/,
    );
  });
});

describe('port-changed for web proofs', () => {
  it('currentPortTree finds the port folder through the web-proof.json next to the pack', () => {
    const r = path.join(tmp, 'webtree');
    const ex = path.join(r, 'packs/p-to-q/examples/x');
    fs.mkdirSync(path.join(ex, 'port'), { recursive: true });
    fs.writeFileSync(path.join(ex, 'web-proof.json'), JSON.stringify({ pack: 'p-to-q', portDir: 'port' }));
    fs.writeFileSync(path.join(ex, 'port/a.js'), '1');
    const git = (...a: string[]) => spawnSync('git', ['-C', r, ...a], { encoding: 'utf8' });
    git('init', '-q');
    git('add', '-A');
    git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', 'x');
    assert.equal(
      currentPortTree(r, 'p-to-q'),
      git('rev-parse', 'HEAD:packs/p-to-q/examples/x/port').stdout.trim(),
    );
    assert.equal(currentPortTree(r, 'other-to-pack'), undefined);
  });
});
