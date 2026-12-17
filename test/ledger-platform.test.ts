import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, describe, it } from 'node:test';

import { addEntry } from '../src/core/ledger/add.js';
import { entryPlatform, loadLedger } from '../src/core/ledger/ledger.js';
import { proofStatus } from '../src/core/ledger/status.js';
import { declaredPlatforms, type PackManifest } from '../src/core/packs/manifest.js';
import { ledgerOf, writeEntry } from './helpers/ledger.js';
import { goldReport, tmpRoot } from './helpers/pack.js';

const tmp = tmpRoot();
after(() => fs.rmSync(tmp, { recursive: true, force: true }));
const now = new Date('2026-12-17T00:00:00Z');
const IOS = 'iOS proof (hosted macOS)';
const ANDROID = 'Android proof (hosted emulator)';
const failing = (): string => {
  const rep = JSON.parse(fs.readFileSync(goldReport, 'utf8'));
  rep.summary.verdict = 'fail';
  rep.summary.pass -= 1;
  rep.summary.fail += 1;
  rep.results[0].status = 'fail';
  return JSON.stringify(rep);
};
let n = 0;
const art = (meta: Record<string, unknown> = {}): string => {
  const dir = path.join(tmp, `art${n++}`);
  fs.mkdirSync(dir, { recursive: true });
  fs.copyFileSync(goldReport, path.join(dir, 'proof-report.v0.json'));
  fs.writeFileSync(
    path.join(dir, 'proof-meta.json'),
    JSON.stringify({
      pack: 'alpha-to-beta',
      kind: 'prove',
      mode: 'app',
      judgeSha: 'b'.repeat(40),
      ...meta,
    }),
  );
  return dir;
};
const add = (workflow: string | undefined, meta: Record<string, unknown> = {}) =>
  addEntry({
    artifactDir: art(meta),
    ledgerDir: path.join(tmp, `ledger${n++}`),
    run: { id: '9', url: 'https://github.com/farisbasha/rewrite-anything/actions/runs/9', workflow },
    event: 'workflow_dispatch',
    judgeOnMain: () => true,
  });

describe('ledger: the platform of an entry', () => {
  it('is set from the workflow that was recorded, never from proof-meta.json', () => {
    assert.equal(add(IOS).meta.platform, 'ios');
    assert.equal(add(ANDROID).meta.platform, 'android');
    // a run that claims another platform in its own artifact is not believed
    assert.equal(add(IOS, { platform: 'android' }).meta.platform, 'ios');
    assert.equal(add(undefined, { platform: 'ios' }).meta.platform, undefined);
  });

  it('API proofs have none', () => {
    assert.equal(add('API proof (hosted)', { mode: 'api' }).meta.platform, undefined);
  });

  it('an entry written before the field reads as the platform its workflow implies', () => {
    const l = ledgerOf(tmp, 'legacy', [
      { workflow: IOS, runId: '1' },
      { workflow: ANDROID, runId: '2' },
      { stack: [{ id: 'android', version: 'API 34' }], runId: '3' },
      { runId: '4' },
    ]);
    const by = (id: string) => l.entries.find((e) => e.meta.run.id === id);
    assert.equal(by('1')?.meta.platform, undefined, 'no field was written');
    assert.deepEqual(
      ['1', '2', '3', '4'].map((id) => entryPlatform(by(id) as never)),
      ['ios', 'android', 'android', undefined],
    );
  });
});

describe('ledger: verified needs every declared platform', () => {
  const led = (name: string, entries: Parameters<typeof ledgerOf>[2]) => ledgerOf(tmp, name, entries);
  const BOTH = ['ios', 'android'] as const;

  it('an iOS pass alone does not verify a pack that claims iOS and Android', () => {
    const st = proofStatus(
      led('ios-only', [{ platform: 'ios', workflow: IOS }]),
      'alpha-to-beta',
      now,
      undefined,
      BOTH,
    );
    assert.deepEqual(st.missing, [{ app: '', platform: 'android' }]);
    assert.match(st.reasons.join(), /no android proof yet/);
  });

  it('a failing Android proof keeps it unverified and names the platform', () => {
    const st = proofStatus(
      led('android-fails', [
        { platform: 'ios', workflow: IOS, recorded: '2026-12-16T00:00:00.000Z' },
        { platform: 'android', workflow: ANDROID, report: failing(), recorded: '2026-12-16T01:00:00.000Z' },
      ]),
      'alpha-to-beta',
      now,
      undefined,
      BOTH,
    );
    assert.deepEqual(
      st.reasons.map((r) => r.replace(/ \(https.*/, '')),
      ['the latest proof on android failed'],
    );
    assert.deepEqual(
      st.apps.map((a) => [a.platform, a.passing]),
      [
        ['ios', true],
        ['android', false],
      ],
    );
  });

  it('both passing verifies, and a newer failure on one platform decides for that platform', () => {
    const both = led('both', [
      { platform: 'ios', workflow: IOS, recorded: '2026-12-15T00:00:00.000Z' },
      { platform: 'android', workflow: ANDROID, recorded: '2026-12-15T00:00:00.000Z' },
    ]);
    assert.deepEqual(proofStatus(both, 'alpha-to-beta', now, undefined, BOTH).reasons, []);
    const worse = led('both-then-fail', [
      { platform: 'ios', workflow: IOS, recorded: '2026-12-15T00:00:00.000Z' },
      { platform: 'android', workflow: ANDROID, recorded: '2026-12-15T00:00:00.000Z' },
      { platform: 'ios', workflow: IOS, report: failing(), recorded: '2026-12-16T00:00:00.000Z' },
    ]);
    assert.match(proofStatus(worse, 'alpha-to-beta', now, undefined, BOTH).reasons.join(), /on ios failed/);
  });

  it('applies per application: a second application needs both platforms too', () => {
    const l = led('two-apps', [
      { platform: 'ios', workflow: IOS },
      { platform: 'android', workflow: ANDROID },
      { app: 'driftnote', platform: 'ios', workflow: IOS },
    ]);
    const st = proofStatus(l, 'alpha-to-beta', now, undefined, BOTH);
    assert.deepEqual(st.reasons, ['no android proof yet of application "driftnote"']);
  });

  it('a pack that claims one platform ignores the other; legacy entries count through their workflow', () => {
    const l = led('one', [
      { workflow: IOS },
      { workflow: ANDROID, report: failing(), recorded: '2026-12-16T00:00:00.000Z' },
    ]);
    assert.deepEqual(proofStatus(l, 'alpha-to-beta', now, undefined, ['ios']).reasons, []);
    assert.match(
      proofStatus(l, 'alpha-to-beta', now, undefined, ['android']).reasons.join(),
      /android failed/,
    );
  });

  it('without declared platforms (API packs) nothing changes', () => {
    const l = led('api', [{ mode: 'api' }]);
    assert.deepEqual(proofStatus(l, 'alpha-to-beta', now).reasons, []);
  });

  it('an entry on a platform the pack does not claim does not decide', () => {
    const l = led('unclaimed', [{ platform: 'android', workflow: ANDROID }]);
    assert.match(proofStatus(l, 'alpha-to-beta', now, undefined, ['ios']).reasons.join(), /no proof on ios/);
    writeEntry(path.join(tmp, 'unclaimed'), { platform: 'ios', workflow: IOS });
    assert.deepEqual(
      proofStatus(loadLedger(path.join(tmp, 'unclaimed')), 'alpha-to-beta', now, undefined, ['ios']).reasons,
      [],
    );
  });
});

describe('pack manifest: declared platforms', () => {
  const m = (to: string, extra: Partial<PackManifest> = {}, platform?: string) =>
    ({ mode: 'app', to: { framework: to, platform, tested_versions: ['1'] }, ...extra }) as PackManifest;
  it('defaults to the natural platforms of the target', () => {
    assert.deepEqual(declaredPlatforms(m('swiftui')), ['ios']);
    assert.deepEqual(declaredPlatforms(m('jetpack-compose')), ['android']);
    assert.deepEqual(declaredPlatforms(m('flutter')), ['ios', 'android']);
    assert.deepEqual(declaredPlatforms(m('expo')), ['ios', 'android']);
    assert.deepEqual(declaredPlatforms(m('react', {}, 'web')), ['web']);
    assert.deepEqual(declaredPlatforms(m('flutter', { platforms: ['android'] })), ['android']);
    assert.deepEqual(declaredPlatforms({ ...m('fastify'), mode: 'api' }), []);
  });
});
