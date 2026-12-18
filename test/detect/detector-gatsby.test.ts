import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';

import { gatsby } from '../../src/core/detect/detectors/gatsby.js';
import { detectStacks } from '../../src/core/detect/engine.js';
import { DETECTORS } from '../../src/core/detect/registry.js';

const repo = path.resolve(import.meta.dirname, '../../..');

describe('gatsby detector', () => {
  it('is registered', () => {
    assert.ok(DETECTORS.has('gatsby'), 'add the detector to src/core/detect/registry.ts');
  });

  it('recognises its fixture', () => {
    const r = detectStacks(path.join(repo, 'test/fixtures/detect/gatsby'), { detectors: [gatsby] });
    assert.deepEqual(
      r.stacks.map((s) => `${s.dir} ${s.frameworkId}`),
      ['. gatsby'],
    );
  });

  it('wins over plain React and names the createPages file as a route source', () => {
    const r = detectStacks(path.join(repo, 'test/fixtures/detect/gatsby'));
    assert.deepEqual(
      r.stacks.map((s) => `${s.dir} ${s.frameworkId}`),
      ['. gatsby'],
    );
    const s = r.stacks[0];
    assert.equal(s.kind, 'web-app');
    assert.ok(s.features.includes('create-pages'));
    assert.deepEqual(s.routes.files, ['src/pages', 'src/templates', 'gatsby-node.ts']);
  });
});
