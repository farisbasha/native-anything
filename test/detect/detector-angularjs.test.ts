import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';

import { angularjs } from '../../src/core/detect/detectors/angularjs.js';
import { detectStacks } from '../../src/core/detect/engine.js';
import { DETECTORS } from '../../src/core/detect/registry.js';

const repo = path.resolve(import.meta.dirname, '../../..');

describe('angularjs detector', () => {
  it('is registered', () => {
    assert.ok(DETECTORS.has('angularjs'), 'add the detector to src/core/detect/registry.ts');
  });

  it('recognises an npm AngularJS app with ui-router, and its router file', () => {
    const r = detectStacks(path.join(repo, 'test/fixtures/detect/angularjs'), { detectors: [angularjs] });
    assert.deepEqual(
      r.stacks.map((s) => `${s.dir} ${s.frameworkId}`),
      ['. angularjs'],
    );
    const s = r.stacks[0];
    assert.equal(s.kind, 'web-app');
    assert.ok(s.features.includes('ui-router'));
    assert.deepEqual(s.routes?.files, ['src/js/app.js']);
  });

  it('recognises a bower AngularJS app with ngRoute', () => {
    const r = detectStacks(path.join(repo, 'test/fixtures/detect/angularjs-bower'), {
      detectors: [angularjs],
    });
    assert.deepEqual(
      r.stacks.map((s) => `${s.dir} ${s.frameworkId} ${s.version}`),
      ['. angularjs 1.4.8'],
    );
    assert.ok(r.stacks[0].features.includes('ngroute'));
  });

  it('leaves Angular 2+ to the Angular detector', () => {
    const r = detectStacks(path.join(repo, 'test/fixtures/detect/angular'), { detectors: [angularjs] });
    assert.deepEqual(r.stacks, []);
  });
});
