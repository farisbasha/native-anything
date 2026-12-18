import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';

import { nuxt2 } from '../../src/core/detect/detectors/nuxt2.js';
import { detectStacks } from '../../src/core/detect/engine.js';
import { DETECTORS } from '../../src/core/detect/registry.js';

const repo = path.resolve(import.meta.dirname, '../../..');

describe('nuxt2 detector', () => {
  it('is registered', () => {
    assert.ok(DETECTORS.has('nuxt2'), 'add the detector to src/core/detect/registry.ts');
  });

  it('recognises its fixture', () => {
    const r = detectStacks(path.join(repo, 'test/fixtures/detect/nuxt2'), { detectors: [nuxt2] });
    assert.deepEqual(
      r.stacks.map((s) => `${s.dir} ${s.frameworkId}`),
      ['. nuxt2'],
    );
  });

  it('wins over the Nuxt detector for Nuxt 2 and leaves Nuxt 3 alone', () => {
    const two = detectStacks(path.join(repo, 'test/fixtures/detect/nuxt2'));
    assert.deepEqual(
      two.stacks.map((s) => [s.frameworkId, s.version]),
      [['nuxt2', '2.15.6']],
    );
    assert.ok(two.stacks[0].also.includes('nuxt'));
    assert.ok(two.stacks[0].features.includes('vuex'));
    assert.ok(two.stacks[0].features.includes('server-middleware'));
    const three = detectStacks(path.join(repo, 'test/fixtures/detect/nuxt'));
    assert.deepEqual(
      three.stacks.map((s) => s.frameworkId),
      ['nuxt'],
    );
  });
});
