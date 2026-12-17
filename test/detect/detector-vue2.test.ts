import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';

import { vue2 } from '../../src/core/detect/detectors/vue2.js';
import { detectStacks } from '../../src/core/detect/engine.js';
import { DETECTORS } from '../../src/core/detect/registry.js';

const repo = path.resolve(import.meta.dirname, '../../..');

describe('vue2 detector', () => {
  it('is registered', () => {
    assert.ok(DETECTORS.has('vue2'), 'add the detector to src/core/detect/registry.ts');
  });

  it('recognises its fixture', () => {
    const r = detectStacks(path.join(repo, 'test/fixtures/detect/vue2'), { detectors: [vue2] });
    assert.deepEqual(
      r.stacks.map((s) => `${s.dir} ${s.frameworkId}`),
      ['. vue2'],
    );
  });

  it('wins over the Vue detector for Vue 2 and leaves Vue 3 alone', () => {
    const two = detectStacks(path.join(repo, 'test/fixtures/detect/vue2'));
    assert.deepEqual(
      two.stacks.map((s) => [s.frameworkId, s.version]),
      [['vue2', '2.6.11']],
    );
    assert.ok(two.stacks[0].also.includes('vue'));
    assert.ok(two.stacks[0].features.includes('vuex'));
    const three = detectStacks(path.join(repo, 'test/fixtures/detect/vue'));
    assert.deepEqual(
      three.stacks.map((s) => s.frameworkId),
      ['vue'],
    );
  });
});
