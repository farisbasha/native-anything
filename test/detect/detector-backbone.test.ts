import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';

import { detectStacks } from '../../src/core/detect/engine.js';
import { DETECTORS } from '../../src/core/detect/registry.js';

const repo = path.resolve(import.meta.dirname, '../../..');
const fx = (n: string) => path.join(repo, 'test/fixtures/detect', n);

describe('backbone detector', () => {
  it('is registered', () => {
    assert.ok(DETECTORS.has('backbone'), 'add the detector to src/core/detect/registry.ts');
  });

  it('recognises a page in app/ that loads Backbone, wins over jQuery and the Node server, and lists its router', () => {
    const r = detectStacks(fx('backbone'));
    assert.deepEqual(
      r.stacks.map((s) => `${s.dir} ${s.frameworkId} ${s.kind}`),
      ['. backbone web-app'],
    );
    assert.deepEqual(r.stacks[0].entrypoints, ['app/index.html']);
    assert.deepEqual(r.stacks[0].routes?.files, ['app/js/app/router.js']);
  });

  it('recognises backbone in package.json, with Marionette as a feature', () => {
    const r = detectStacks(fx('backbone-npm'));
    assert.deepEqual(
      r.stacks.map((s) => `${s.dir} ${s.frameworkId} ${s.version}`),
      ['. backbone 1.6.0'],
    );
    assert.ok(r.stacks[0].features?.includes('marionette'));
  });

  it('does not claim a folder without Backbone', () => {
    for (const f of ['jquery', 'angularjs', 'react-vite']) {
      const r = detectStacks(fx(f));
      assert.ok(!r.stacks.some((s) => s.frameworkId === 'backbone'), f);
    }
  });
});
