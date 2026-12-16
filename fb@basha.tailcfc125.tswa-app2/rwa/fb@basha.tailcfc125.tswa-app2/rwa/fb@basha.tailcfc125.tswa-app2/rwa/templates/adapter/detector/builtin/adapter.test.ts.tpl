import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';

import { {{camel}} } from '../../src/core/detect/detectors/{{id}}.js';
import { detectStacks } from '../../src/core/detect/engine.js';
import { DETECTORS } from '../../src/core/detect/registry.js';

const repo = path.resolve(import.meta.dirname, '../../..');

describe('{{id}} detector', () => {
  it('is registered', () => {
    assert.ok(DETECTORS.has('{{id}}'), 'add the detector to src/core/detect/registry.ts');
  });

  it('recognises its fixture', () => {
    // TODO(adapter): also add the fixture to test/detect/cases.ts so it shows in the accuracy table (docs/detect.md).
    const r = detectStacks(path.join(repo, 'test/fixtures/detect/{{id}}'), { detectors: [{{camel}}] });
    assert.deepEqual(
      r.stacks.map((s) => `${s.dir} ${s.frameworkId}`),
      ['. {{id}}'],
    );
  });
});
