import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { after, describe, it } from 'node:test';

import { addEntry } from '../src/core/ledger/add.js';
import { entrySurface, loadLedger } from '../src/core/ledger/ledger.js';
import { proofStatus } from '../src/core/ledger/status.js';
import { declaredSurfaces, type PackManifest } from '../src/core/packs/manifest.js';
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

describe('ledger: the surface of an entry', () => {
  it('is set from the workflow that was recorded, never from proof-meta.json', () => {
    assert.equal(add(IOS).meta.surface, 'ios');
    assert.equal(add(ANDROID).meta.surface, 'android');
    // a run that claims another surface in its own artifact is not believed
    assert.equal(add(IOS, { surface: 'android' }).meta.surface, 'ios');
    assert.equal(add(undefined, { surface: 'ios' }).meta.surface, undefined);
  });

  it('an API proof is the api surface (see the web and api tests below)', () => {
    assert.equal(add('API proof (hosted)', { mode: 'api' }).meta.surface, 'api');
  });

  it('an entry written before the field reads as the surface its workflow implies', () => {
    const l = ledgerOf(tmp, 'legacy', [
      { workflow: IOS, runId: '1' },
      { workflow: ANDROID, runId: '2' },
      { stack: [{ id: 'android', version: 'API 34' }], runId: '3' },
      { runId: '4' },
    ]);
    const by = (id: string) => l.entries.find((e) => e.meta.run.id === id);
    assert.equal(by('1')?.meta.surface, undefined, 'no field was written');
    assert.deepEqual(
      ['1', '2', '3', '4'].map((id) => entrySurface(by(id) as never)),
      ['ios', 'android', 'android', undefined],
    );
  });
});

describe('ledger: verified needs every declared surface', () => {
  const led = (name: string, entries: Parameters<typeof ledgerOf>[2]) => ledgerOf(tmp, name, entries);
  const BOTH = ['ios', 'android'] as const;

  it('an iOS pass alone does not verify a pack that claims iOS and Android', () => {
    const st = proofStatus(
      led('ios-only', [{ surface: 'ios', workflow: IOS }]),
      'alpha-to-beta',
      now,
      undefined,
      BOTH,
    );
    assert.deepEqual(st.missing, [{ app: '', surface: 'android' }]);
    assert.match(st.reasons.join(), /no android proof yet/);
  });

  it('a failing Android proof keeps it unverified and names the surface', () => {
    const st = proofStatus(
      led('android-fails', [
        { surface: 'ios', workflow: IOS, recorded: '2026-12-16T00:00:00.000Z' },
        { surface: 'android', workflow: ANDROID, report: failing(), recorded: '2026-12-16T01:00:00.000Z' },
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
      st.apps.map((a) => [a.surface, a.passing]),
      [
        ['ios', true],
        ['android', false],
      ],
    );
  });

  it('both passing verifies, and a newer failure on one surface decides for that surface', () => {
    const both = led('both', [
      { surface: 'ios', workflow: IOS, recorded: '2026-12-15T00:00:00.000Z' },
      { surface: 'android', workflow: ANDROID, recorded: '2026-12-15T00:00:00.000Z' },
    ]);
    assert.deepEqual(proofStatus(both, 'alpha-to-beta', now, undefined, BOTH).reasons, []);
    const worse = led('both-then-fail', [
      { surface: 'ios', workflow: IOS, recorded: '2026-12-15T00:00:00.000Z' },
      { surface: 'android', workflow: ANDROID, recorded: '2026-12-15T00:00:00.000Z' },
      { surface: 'ios', workflow: IOS, report: failing(), recorded: '2026-12-16T00:00:00.000Z' },
    ]);
    assert.match(proofStatus(worse, 'alpha-to-beta', now, undefined, BOTH).reasons.join(), /on ios failed/);
  });

  it('applies per application: a second application needs both surfaces too', () => {
    const l = led('two-apps', [
      { surface: 'ios', workflow: IOS },
      { surface: 'android', workflow: ANDROID },
      { app: 'driftnote', surface: 'ios', workflow: IOS },
    ]);
    const st = proofStatus(l, 'alpha-to-beta', now, undefined, BOTH);
    assert.deepEqual(st.reasons, ['no android proof yet of application "driftnote"']);
  });

  it('a pack that claims one surface ignores the other; legacy entries count through their workflow', () => {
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

  it('without declared surfaces (API packs) nothing changes', () => {
    const l = led('api', [{ mode: 'api' }]);
    assert.deepEqual(proofStatus(l, 'alpha-to-beta', now).reasons, []);
  });

  it('an entry on a surface the pack does not claim does not decide', () => {
    const l = led('unclaimed', [{ surface: 'android', workflow: ANDROID }]);
    assert.match(proofStatus(l, 'alpha-to-beta', now, undefined, ['ios']).reasons.join(), /no proof on ios/);
    writeEntry(path.join(tmp, 'unclaimed'), { surface: 'ios', workflow: IOS });
    assert.deepEqual(
      proofStatus(loadLedger(path.join(tmp, 'unclaimed')), 'alpha-to-beta', now, undefined, ['ios']).reasons,
      [],
    );
  });
});

describe('pack manifest: declared surfaces', () => {
  const m = (to: string, extra: Partial<PackManifest> = {}, platform?: string) =>
    ({ mode: 'app', to: { framework: to, platform, tested_versions: ['1'] }, ...extra }) as PackManifest;
  it('defaults to the natural surfaces of the target', () => {
    assert.deepEqual(declaredSurfaces(m('swiftui')), ['ios']);
    assert.deepEqual(declaredSurfaces(m('jetpack-compose')), ['android']);
    assert.deepEqual(declaredSurfaces(m('flutter')), ['ios', 'android']);
    assert.deepEqual(declaredSurfaces(m('expo')), ['ios', 'android']);
    assert.deepEqual(declaredSurfaces(m('react', {}, 'web')), ['web']);
    assert.deepEqual(declaredSurfaces(m('flutter', { surfaces: ['android'] })), ['android']);
    assert.deepEqual(declaredSurfaces({ ...m('fastify'), mode: 'api' }), ['api']);
    assert.deepEqual(declaredSurfaces({ ...m('laravel'), mode: 'api', surfaces: ['web', 'api'] }), [
      'web',
      'api',
    ]);
    assert.deepEqual(
      declaredSurfaces({ ...m('whatever'), mode: 'app' }),
      [],
      'an unknown app target declares nothing',
    );
  });

  it('`platforms:` still works as the older name of the same list, and both together are one list', () => {
    assert.deepEqual(declaredSurfaces(m('flutter', { platforms: ['android'] })), ['android']);
    assert.deepEqual(declaredSurfaces(m('flutter', { platforms: ['ios'], surfaces: ['android', 'ios'] })), [
      'android',
      'ios',
    ]);
  });
});

describe('ledger: web and api surfaces (a full-stack pack)', () => {
  const led = (name: string, entries: Parameters<typeof ledgerOf>[2]) => ledgerOf(tmp, name, entries);
  const WEB = 'Web proof (hosted)';
  const API = 'API proof (hosted)';
  const FULL = ['web', 'api'] as const;

  it('the API and web workflows set the surface; the schedule falls back to the mode', () => {
    assert.equal(add(API, { mode: 'api' }).meta.surface, 'api');
    assert.equal(add(WEB, { mode: 'web' }).meta.surface, 'web');
    assert.equal(add('Proof schedule', { mode: 'api' }).meta.surface, 'api');
    assert.equal(add('Proof schedule', { mode: 'web' }).meta.surface, 'web');
    // an app-mode run never gets a surface from its own artifact
    assert.equal(add('Proof schedule', { mode: 'app' }).meta.surface, undefined);
  });

  it('a later API pass does not hide an earlier web failure', () => {
    const l = led('full-web-fails', [
      { surface: 'web', workflow: WEB, mode: 'web', report: failing(), recorded: '2026-12-15T00:00:00.000Z' },
      { surface: 'api', workflow: API, mode: 'api', recorded: '2026-12-16T00:00:00.000Z' },
    ]);
    const st = proofStatus(l, 'alpha-to-beta', now, undefined, FULL);
    assert.match(st.reasons.join(), /on web failed/);
    // with the old rule (one newest entry per pack) the later api pass would have decided: it does not any more
    assert.deepEqual(
      st.apps.map((a) => [a.surface, a.passing]),
      [
        ['web', false],
        ['api', true],
      ],
    );
  });

  it('needs both surfaces; a missing one is named; both passing verifies', () => {
    const apiOnly = led('full-api-only', [{ surface: 'api', workflow: API, mode: 'api' }]);
    assert.deepEqual(proofStatus(apiOnly, 'alpha-to-beta', now, undefined, FULL).reasons, [
      'no web proof yet',
    ]);
    const both = led('full-both', [
      { surface: 'api', workflow: API, mode: 'api' },
      { surface: 'web', workflow: WEB, mode: 'web' },
    ]);
    assert.deepEqual(proofStatus(both, 'alpha-to-beta', now, undefined, FULL).reasons, []);
  });

  it('legacy entries read their surface from the workflow, or from the mode when the workflow is the schedule', () => {
    const l = led('legacy-api', [
      { workflow: API, mode: 'api', runId: '1' },
      { workflow: 'Proof schedule', mode: 'web', runId: '2' },
    ]);
    const by = (id: string) => l.entries.find((e) => e.meta.run.id === id);
    assert.deepEqual(
      [by('1'), by('2')].map((e) => entrySurface(e as never)),
      ['api', 'web'],
    );
  });

  it('an API pack declares api by default: an entry of another surface does not decide for it', () => {
    const l = led('api-default', [
      { workflow: API, mode: 'api', recorded: '2026-12-10T00:00:00.000Z' },
      { workflow: WEB, mode: 'web', report: failing(), recorded: '2026-12-16T00:00:00.000Z' },
    ]);
    assert.deepEqual(proofStatus(l, 'alpha-to-beta', now, undefined, ['api']).reasons, []);
  });
});
