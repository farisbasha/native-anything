import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';

import { detectStacks } from '../../src/core/detect/engine.js';
import { DETECTORS } from '../../src/core/detect/registry.js';

const repo = path.resolve(import.meta.dirname, '../../..');
const fx = (n: string) => path.join(repo, 'test/fixtures/detect', n);

describe('jquery detector', () => {
  it('is registered', () => {
    assert.ok(DETECTORS.has('jquery'), 'add the detector to src/core/detect/registry.ts');
  });

  it('recognises a page with no manifest by its script tag, and lists its pages', () => {
    const r = detectStacks(fx('jquery'));
    assert.deepEqual(
      r.stacks.map((s) => `${s.dir} ${s.frameworkId} ${s.kind}`),
      ['. jquery web-app'],
    );
    assert.deepEqual(r.stacks[0].entrypoints, ['index.html']);
    assert.deepEqual(r.stacks[0].routes?.files, ['index.html', 'about.html']);
  });

  it('recognises jquery in package.json and wins over the generic Node match', () => {
    const r = detectStacks(fx('jquery-npm'));
    assert.deepEqual(
      r.stacks.map((s) => `${s.dir} ${s.frameworkId} ${s.version}`),
      ['. jquery 3.7.1'],
    );
  });

  it('loses to a framework detector in the same folder', () => {
    // the AngularJS fixture has no jQuery; the Vue fixture with jQuery added must stay Vue
    for (const f of ['angularjs', 'vue', 'react-vite']) {
      const r = detectStacks(fx(f));
      assert.ok(!r.stacks.some((s) => s.frameworkId === 'jquery'), f);
    }
  });
});
