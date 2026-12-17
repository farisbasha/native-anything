import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { after, describe, it } from 'node:test';
import { pathToFileURL } from 'node:url';

import { freshness } from '../src/core/ledger/freshness.js';
import { loadLedger } from '../src/core/ledger/ledger.js';
import { writeEntry } from './helpers/ledger.js';
import { repo, tmpRoot } from './helpers/pack.js';

// biome-ignore lint/suspicious/noExplicitAny: the scripts are plain JavaScript
const load = async (f: string): Promise<any> => import(pathToFileURL(path.join(repo, f)).href);
const { planSchedule } = await load('scripts/proof-schedule-plan.mjs');
const { decide } = await load('scripts/proof-issues.mjs');
const { probeStack, stackOf, trees } = await load('scripts/web-proof/meta.mjs');

const tmp = tmpRoot();
after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const wf = (n: string) => fs.readFileSync(path.join(repo, '.github/workflows', n), 'utf8');
const now = new Date('2026-12-20T00:00:00Z');
const D = (iso: string) => `${iso}T00:00:00.000Z`;

describe('proof schedule plan: which hosted workflows a run calls', () => {
  it('all runs both the API and the web proofs', () => {
    assert.deepEqual(planSchedule(repo, 'all'), { api: true, web: true });
    assert.deepEqual(planSchedule(repo), { api: true, web: true });
  });

  it('a web proof id or folder runs only the web workflow', () => {
    assert.deepEqual(planSchedule(repo, 'vue-to-react-conduit'), { api: false, web: true });
    assert.deepEqual(planSchedule(repo, 'conduit'), { api: false, web: true });
  });

  it('an API proof id or folder runs only the API workflow', () => {
    assert.deepEqual(planSchedule(repo, 'express-to-hono'), { api: true, web: false });
    assert.deepEqual(planSchedule(repo, 'api-express-to-hono'), { api: true, web: false });
  });

  it('the script prints GITHUB_OUTPUT lines, and a mistyped pair fails loudly', () => {
    const run = (pair: string) =>
      spawnSync(process.execPath, [path.join(repo, 'scripts/proof-schedule-plan.mjs'), pair], {
        encoding: 'utf8',
      });
    assert.equal(run('vue-to-react-conduit').stdout, 'api=false\nweb=true\n');
    const bad = run('no-such-pair');
    assert.equal(bad.status, 1);
    assert.match(bad.stderr, /no proof matches/);
  });
});

describe('proof schedule workflows', () => {
  it('the schedule calls the API and the web workflow for both kinds, behind the plan', () => {
    const s = wf('proof-schedule.yml');
    for (const job of ['repro', 'fresh', 'repro-web', 'fresh-web'])
      assert.match(s, new RegExp(`\\n  ${job}:\\n`));
    assert.equal((s.match(/uses: \.\/\.github\/workflows\/api-proof\.yml/g) ?? []).length, 2);
    assert.equal((s.match(/uses: \.\/\.github\/workflows\/web-proof\.yml/g) ?? []).length, 2);
    assert.match(s, /needs\.plan\.outputs\.web == 'true'/);
    assert.match(s, /needs\.plan\.outputs\.api == 'true'/);
  });

  it('the web workflow retries a scheduled failure once and lets the fresh kind move the stack', () => {
    const w = wf('web-proof.yml');
    assert.match(w, /id: retry/);
    assert.match(w, /inputs\.kind == 'repro' \|\| inputs\.kind == 'fresh'/);
    assert.match(w, /steps\.retry\.outputs\.recovered != '1'/);
    assert.match(w, /RWA_FRESH=1/);
    // the retry must not run the port again: it never touches the build or capture of the port
    const retry = w.slice(w.indexOf('id: retry'), w.indexOf('Proof metadata for the ledger'));
    assert.doesNotMatch(retry, /build-port|capture\.sh "\$DIR" "\$RUNNER_TEMP\/port-dist"/);
  });

  it('every shipped web proof honours RWA_FRESH in its build-port script, and so does the template', () => {
    assert.match(
      fs.readFileSync(path.join(repo, 'packs/vue-to-react/examples/conduit/build-port.sh'), 'utf8'),
      /RWA_FRESH/,
    );
    assert.match(
      fs.readFileSync(path.join(repo, 'templates/web-proof/build-port.sh.tpl'), 'utf8'),
      /RWA_FRESH/,
    );
  });
});

describe('web stack probe', () => {
  it('reads installed versions from node_modules and keeps declared ones for what is missing', () => {
    const port = path.join(tmp, 'port');
    fs.mkdirSync(path.join(port, 'node_modules/react'), { recursive: true });
    fs.writeFileSync(path.join(port, 'node_modules/react/package.json'), '{"version":"19.2.1"}');
    fs.mkdirSync(path.join(port, 'node_modules/@scope/pkg'), { recursive: true });
    fs.writeFileSync(path.join(port, 'node_modules/@scope/pkg/package.json'), '{"version":"not a version!"}');
    const proof = {
      stack: [
        { id: 'react', version: '19', package: 'react' },
        { id: 'scoped', version: '1', package: '@scope/pkg' },
        { id: 'vite', version: '6', package: 'vite' },
        { id: 'label', version: 'x' },
      ],
    };
    const probed = probeStack(proof, port);
    assert.deepEqual(probed, { react: '19.2.1' });
    assert.deepEqual(stackOf(proof, probed, ['chrome=Google Chrome 158', 'node=v22.1.0']), [
      { id: 'react', version: '19.2.1' },
      { id: 'scoped', version: '1' },
      { id: 'vite', version: '6' },
      { id: 'label', version: 'x' },
      { id: 'chrome', version: 'Google Chrome 158' },
      { id: 'node', version: 'v22.1.0' },
    ]);
  });
});

describe('a constructed scheduled web run, from entries to issues', () => {
  const stack = (v: string) => [{ id: 'react', version: v }];
  const web = { mode: 'web' } as const;

  it('a failing weekly repro demotes the web pack and opens one issue; a green rerun closes it', () => {
    const d = path.join(tmp, 'led1');
    writeEntry(d, { ...web, pack: 'vue-to-react', recorded: D('2026-12-01'), stack: stack('19.1.0') });
    writeEntry(d, {
      ...web,
      pack: 'vue-to-react',
      kind: 'repro',
      result: 'fail',
      recorded: D('2026-12-08'),
      stack: stack('19.1.0'),
    });
    const f = freshness(loadLedger(d), 'vue-to-react', now);
    assert.ok(f.flags.includes('demoted'));
    assert.match(f.notes.join(), /demoted: the repro proof of 2026-12-08/);
    // the publish workflow hands the entries of the run to proof-issues: one open action, none while the issue exists
    const entries = [{ pack: 'vue-to-react', kind: 'repro', result: 'fail' }];
    assert.deepEqual(decide(entries, new Map()), [
      { type: 'open', pack: 'vue-to-react', kind: 'repro', result: 'fail' },
    ]);
    assert.deepEqual(decide(entries, new Map([['vue-to-react', 41]])), []);
    writeEntry(d, {
      ...web,
      pack: 'vue-to-react',
      kind: 'repro',
      recorded: D('2026-12-15'),
      stack: stack('19.1.0'),
    });
    assert.ok(!freshness(loadLedger(d), 'vue-to-react', now).flags.includes('demoted'));
    assert.deepEqual(
      decide([{ pack: 'vue-to-react', kind: 'repro', result: 'pass' }], new Map([['vue-to-react', 41]])),
      [{ type: 'close', pack: 'vue-to-react', issue: 41 }],
    );
  });

  it('a failing monthly fresh run flags the pack stale and names the version that moved, status untouched', () => {
    const d = path.join(tmp, 'led2');
    writeEntry(d, { ...web, pack: 'vue-to-react', recorded: D('2026-12-01'), stack: stack('19.1.0') });
    writeEntry(d, {
      ...web,
      pack: 'vue-to-react',
      kind: 'fresh',
      result: 'fail',
      recorded: D('2026-12-10'),
      stack: stack('20.0.0'),
    });
    const f = freshness(loadLedger(d), 'vue-to-react', now);
    assert.deepEqual(f.flags, ['stale']);
    assert.match(f.notes.join(), /react 19\.1\.0 to 20\.0\.0 \(new major\)/);
    assert.deepEqual(decide([{ pack: 'vue-to-react', kind: 'fresh', result: 'fail' }], new Map()), [
      { type: 'open', pack: 'vue-to-react', kind: 'fresh', result: 'fail' },
    ]);
  });

  it('a maintainer proof run is not a scheduled check: no issue', () => {
    assert.deepEqual(decide([{ pack: 'vue-to-react', kind: 'prove', result: 'fail' }], new Map()), []);
  });
});

describe('web proof port tree', () => {
  it('a portDir outside the proof folder is looked up by its normalised path (git does not resolve "..")', () => {
    const calls: string[][] = [];
    const run = (_cmd: string, args: string[]) => {
      calls.push(args);
      return { status: 0, stdout: args.includes('HEAD') ? 'abc\n' : 'tree1\n' };
    };
    const out = trees(
      '/x',
      JSON.stringify([{ dir: 'packs/p/examples/app', portDir: '../../../../examples/api-p/port' }]),
      run,
    );
    assert.equal(calls[1].at(-1), 'HEAD:examples/api-p/port');
    assert.equal(out[0].portTree, 'tree1');
  });
});
