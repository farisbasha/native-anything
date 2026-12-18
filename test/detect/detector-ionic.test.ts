import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';

import { ionic } from '../../src/core/detect/detectors/ionic.js';
import { detectStacks } from '../../src/core/detect/engine.js';
import { packSources } from '../../src/core/detect/plan.js';
import { DETECTORS } from '../../src/core/detect/registry.js';

const repo = path.resolve(import.meta.dirname, '../../..');
const fixture = path.join(repo, 'test/fixtures/detect/ionic');

describe('ionic detector', () => {
  it('is registered', () => {
    assert.ok(DETECTORS.has('ionic'), 'add the detector to src/core/detect/registry.ts');
  });

  it('recognises its fixture as a Capacitor mobile app with Angular routes', () => {
    const r = detectStacks(fixture, { detectors: [ionic] });
    assert.deepEqual(
      r.stacks.map((s) => `${s.dir} ${s.frameworkId}`),
      ['. ionic'],
    );
    const s = r.stacks[0];
    assert.equal(s.kind, 'mobile-app');
    assert.ok(s.features.includes('capacitor'));
    assert.deepEqual(s.routes.files, ['src/app/app.routes.ts']);
  });

  it('keeps the Angular web app beside it, and is the source the ionic packs start from', () => {
    const r = detectStacks(fixture);
    const ids = r.stacks.map((s) => s.frameworkId).sort();
    assert.deepEqual(ids, ['angular', 'ionic']);
    const s = r.stacks.find((x) => x.frameworkId === 'ionic');
    assert.ok(s && packSources(s).includes('ionic'));
  });

  it('does not match a plain Angular app', () => {
    const r = detectStacks(path.join(repo, 'test/fixtures/detect/angular'), { detectors: [ionic] });
    assert.deepEqual(r.stacks, []);
  });
});
