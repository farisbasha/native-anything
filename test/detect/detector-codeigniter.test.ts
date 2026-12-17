import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';

import { codeigniter } from '../../src/core/detect/detectors/codeigniter.js';
import { detectStacks } from '../../src/core/detect/engine.js';
import { DETECTORS } from '../../src/core/detect/registry.js';

const repo = path.resolve(import.meta.dirname, '../../..');

describe('codeigniter detector', () => {
  it('is registered', () => {
    assert.ok(DETECTORS.has('codeigniter'), 'add the detector to src/core/detect/registry.ts');
  });

  it('recognises its fixture', () => {
    const r = detectStacks(path.join(repo, 'test/fixtures/detect/codeigniter'), { detectors: [codeigniter] });
    assert.deepEqual(
      r.stacks.map((s) => `${s.dir} ${s.frameworkId}`),
      ['. codeigniter'],
    );
  });
});
