import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { after, describe, it } from 'node:test';

import { addEntry } from '../src/core/ledger/add.js';
import type { EntryMeta, LedgerEntry } from '../src/core/ledger/ledger.js';
import { originalAtJudge } from '../src/core/ledger/original.js';
import { proofStatus } from '../src/core/ledger/status.js';
import { applicationsLine } from '../src/core/packs/catalog.js';
import { checkPack } from '../src/core/packs/check.js';
import { type EntryOptions, ledgerOf } from './helpers/ledger.js';
import { goldReport, makePack, tmpRoot } from './helpers/pack.js';

const tmp = tmpRoot();
after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const now = new Date('2026-12-18T00:00:00Z');
const WEB_API = ['web', 'api'] as const;
const O = { repo: 'https://github.com/nextjs/saas-starter', sha: '6e33e58b1e553a41fe22e6b941a7229a002de361' };
const OTHER = { repo: 'https://github.com/someone/other-app', sha: 'b'.repeat(40) };
const T = 'c'.repeat(40);
const failing = (): string => {
  const rep = JSON.parse(fs.readFileSync(goldReport, 'utf8'));
  rep.summary.verdict = 'fail';
  rep.summary.pass -= 1;
  rep.summary.fail += 1;
  rep.results[0].status = 'fail';
  return JSON.stringify(rep);
};
// The first application's API proof, and a web proof recorded under another name (the case the alias is for).
const api = (o: Partial<EntryOptions> = {}): EntryOptions => ({
  mode: 'api',
  surface: 'api',
  recorded: '2026-12-17T11:40:00.000Z',
  original: O,
  portTree: T,
  ...o,
});
const web = (o: Partial<EntryOptions> = {}): EntryOptions => ({
  app: 'saas-starter',
  mode: 'web',
  surface: 'web',
  recorded: '2026-12-17T12:55:00.000Z',
  original: O,
  portTree: T,
  ...o,
});
let n = 0;
const status = (entries: EntryOptions[], aliases: Record<string, string> = { 'saas-starter': '' }) =>
  proofStatus(ledgerOf(tmp, `l${n++}`, entries), 'alpha-to-beta', now, undefined, WEB_API, aliases);

describe('ledger: application aliases (pack.yaml applicationAliases)', () => {
  it('without an alias, the two names are two half-proven applications', () => {
    const st = status([api(), web()], {});
    assert.deepEqual(st.reasons.sort(), [
      'no api proof yet of application "saas-starter"',
      'no web proof yet',
    ]);
  });

  it('a matching alias merges: same repository, pinned commit and port tree', () => {
    const st = status([api(), web()]);
    assert.deepEqual(st.reasons, []);
    assert.deepEqual(st.aliasErrors, []);
    const w = st.apps.find((a) => a.surface === 'web');
    assert.equal(w?.app, '');
    assert.equal(w?.recordedAs, 'saas-starter');
    assert.match(
      applicationsLine(
        st.apps.map((a) => ({
          name: a.app || 'first application',
          surface: a.surface,
          result: a.entry.meta.result,
          run: a.entry.meta.run.url,
          provenOn: a.entry.meta.recorded.slice(0, 10),
          ...(a.recordedAs !== undefined ? { recordedAs: a.recordedAs } : {}),
        })),
      ),
      /^proven on 1 application \(web entry recorded as saas-starter, same original\)$/,
    );
  });

  it('a mismatching alias fails, names the difference, and the entry keeps its own name', () => {
    const st = status([api(), web({ original: { ...O, sha: 'd'.repeat(40) } })]);
    assert.equal(st.aliasErrors.length, 1);
    assert.match(
      st.aliasErrors[0],
      /recorded as "saas-starter"\) is not the first application .*pinned commit dddddddddddd vs 6e33e58b1e55/,
    );
    assert.ok(st.reasons.includes('no web proof yet'));
    assert.ok(st.reasons.includes('no api proof yet of application "saas-starter"'));
  });

  it('an alias cannot merge two different originals, even with the same port tree', () => {
    const st = status([api(), web({ original: OTHER })]);
    assert.match(
      st.aliasErrors[0],
      /repository https:\/\/github\.com\/someone\/other-app vs https:\/\/github\.com\/nextjs\/saas-starter/,
    );
    assert.equal(st.apps.filter((a) => a.recordedAs).length, 0);
  });

  it('an entry that records no original is never merged (entries from before the field)', () => {
    const st = status([api(), web({ original: undefined })]);
    assert.match(st.aliasErrors[0], /records no original/);
    assert.ok(st.reasons.includes('no web proof yet'));
    const st2 = status([api({ original: undefined }), web()]);
    assert.match(
      st2.aliasErrors[0],
      /the newest entry of the first application: the entry records no original/,
    );
  });

  it('the port is not part of the application: another port tree, or a newer first-application entry after a bump, still merges', () => {
    assert.deepEqual(status([api(), web({ portTree: 'e'.repeat(40) })]).aliasErrors, []);
    const st = status([
      api(),
      web(),
      api({ recorded: '2026-12-17T14:00:00.000Z', portTree: 'f'.repeat(40) }),
    ]);
    assert.deepEqual(st.aliasErrors, []);
    assert.deepEqual(st.reasons, []);
  });

  it('the alias only merges: a newer failing entry under the alias fails the first application', () => {
    const st = status([api(), web({ recorded: '2026-12-17T10:00:00.000Z' }), web({ report: failing() })]);
    assert.deepEqual(st.aliasErrors, []);
    assert.ok(
      st.reasons.some((r) => /^the latest proof on web failed/.test(r)),
      st.reasons.join(' | '),
    );
  });

  it('rwa pack check reports a mismatching alias as an error of pack.yaml', () => {
    const ledger = ledgerOf(tmp, `l${n++}`, [api(), web({ original: OTHER })]);
    const dir = makePack(tmp, (m) => {
      Object.assign(m, { surfaces: ['web', 'api'], applicationAliases: { 'saas-starter': '' } });
    });
    const r = checkPack(dir, { now, ledger });
    const f = r.findings.find((x) => x.code === 'application-alias');
    assert.ok(f, JSON.stringify(r.findings.map((x) => x.code)));
    assert.equal(f.level, 'error');
    assert.equal(r.effective, 'experimental');
  });
});

describe('ledger add: the recorded original', () => {
  const art = (original: unknown): string => {
    const dir = path.join(tmp, `art${n++}`);
    fs.mkdirSync(dir, { recursive: true });
    fs.copyFileSync(goldReport, path.join(dir, 'proof-report.v0.json'));
    fs.writeFileSync(
      path.join(dir, 'proof-meta.json'),
      JSON.stringify({
        pack: 'alpha-to-beta',
        kind: 'prove',
        mode: 'web',
        judgeSha: 'b'.repeat(40),
        original,
      }),
    );
    return dir;
  };
  const add = (original: unknown) =>
    addEntry({
      artifactDir: art(original),
      ledgerDir: path.join(tmp, `ledger${n++}`),
      run: {
        id: '9',
        url: 'https://github.com/farisbasha/rewrite-anything/actions/runs/9',
        workflow: 'Web proof (hosted)',
      },
      event: 'workflow_dispatch',
      judgeOnMain: () => true,
    });
  it('keeps a repository URL and a full commit, and refuses a malformed one', () => {
    assert.deepEqual(add(O).meta.original, O);
    assert.throws(
      () => add({ repo: 'not a url', sha: 'abc' }),
      /original\.repo must be an https URL; original\.sha must be a full 40-character commit/,
    );
  });
});

describe('ledger: the original of an entry from before the field, read at its judge commit', () => {
  const repo = path.join(tmp, 'judge-repo');
  const git = (...a: string[]) => spawnSync('git', ['-C', repo, ...a], { encoding: 'utf8' });
  const w = (f: string, text: string) => {
    fs.mkdirSync(path.dirname(path.join(repo, f)), { recursive: true });
    fs.writeFileSync(path.join(repo, f), text);
  };
  fs.mkdirSync(repo, { recursive: true });
  git('init', '-q');
  const pin = O.sha;
  w('examples/api-x/proof.json', JSON.stringify({ pack: 'alpha-to-beta', portDir: 'port' }));
  w('examples/api-x/pins.env', `OLD_REPO=${O.repo}.git\nOLD_SHA=${pin}\n`);
  // the legacy web shape: no original field, the build script checks the API folder's pins.env
  w(
    'packs/alpha-to-beta/examples/site/web-proof.json',
    JSON.stringify({ pack: 'alpha-to-beta', app: 'saas-starter', buildOriginal: 'build-original.sh' }),
  );
  w(
    'packs/alpha-to-beta/examples/site/build-original.sh',
    `grep -q '^OLD_SHA=${pin}$' "$here/../../../../examples/api-x/pins.env"\n`,
  );
  w(
    'packs/alpha-to-beta/examples/plain/web-proof.json',
    JSON.stringify({ pack: 'alpha-to-beta', buildOriginal: 'b.sh' }),
  );
  w('packs/alpha-to-beta/examples/plain/b.sh', `REPO=${O.repo}\nPIN=${pin}\n`);
  git('add', '-A');
  git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', 'x');
  const sha = git('rev-parse', 'HEAD').stdout.trim();
  const entry = (o: Partial<EntryMeta>): LedgerEntry =>
    ({
      key: 'alpha-to-beta/e',
      meta: { pack: 'alpha-to-beta', judge: { repo: 'r', sha }, ...o },
    }) as unknown as LedgerEntry;

  it('reads an API proof from pins.env and a legacy web proof through the pins.env its build script checks', () => {
    assert.deepEqual(originalAtJudge(repo, entry({ mode: 'api', surface: 'api' })), { original: O });
    assert.deepEqual(originalAtJudge(repo, entry({ mode: 'web', surface: 'web', app: 'saas-starter' })), {
      original: O,
    });
    assert.deepEqual(
      originalAtJudge(repo, entry({ mode: 'web', surface: 'web' })),
      { original: O },
      'REPO= line',
    );
  });

  it('fails closed: an unknown judge commit, an ambiguous script, a pins.env that pins another commit', () => {
    const missing = originalAtJudge(repo, {
      key: 'k',
      meta: { pack: 'alpha-to-beta', mode: 'api', surface: 'api', judge: { repo: 'r', sha: '1'.repeat(40) } },
    } as unknown as LedgerEntry);
    assert.match(missing.error ?? '', /judge commit 111111111111 is not available/);
    w('packs/alpha-to-beta/examples/plain/b.sh', `REPO=${O.repo}\nPIN=${pin}\nOTHER=${'2'.repeat(40)}\n`);
    w('examples/api-x/pins.env', `OLD_REPO=${O.repo}\nOLD_SHA=${'3'.repeat(40)}\n`);
    git('add', '-A');
    git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', 'y');
    const sha2 = git('rev-parse', 'HEAD').stdout.trim();
    const e2 = (o: Partial<EntryMeta>) =>
      ({
        key: 'k',
        meta: { pack: 'alpha-to-beta', judge: { repo: 'r', sha: sha2 }, ...o },
      }) as unknown as LedgerEntry;
    assert.match(originalAtJudge(repo, e2({ mode: 'web', surface: 'web' })).error ?? '', /names 2 commits/);
    assert.match(
      originalAtJudge(repo, e2({ mode: 'web', surface: 'web', app: 'saas-starter' })).error ?? '',
      /pins 3{40}, but build-original\.sh builds/,
    );
  });

  it('proofStatus merges two older entries through the reader, and refuses when the reader cannot tell', () => {
    const ok = proofStatus(
      ledgerOf(tmp, `l${n++}`, [api({ original: undefined }), web({ original: undefined })]),
      'alpha-to-beta',
      now,
      undefined,
      WEB_API,
      { 'saas-starter': '' },
      () => ({ original: O }),
    );
    assert.deepEqual(ok.aliasErrors, []);
    assert.deepEqual(ok.reasons, []);
    const no = proofStatus(
      ledgerOf(tmp, `l${n++}`, [api({ original: undefined }), web({ original: undefined })]),
      'alpha-to-beta',
      now,
      undefined,
      WEB_API,
      { 'saas-starter': '' },
      () => ({ error: 'the judge commit 111111111111 is not available' }),
    );
    assert.match(no.aliasErrors[0], /not available, so it cannot be shown to be the first application/);
  });
});
