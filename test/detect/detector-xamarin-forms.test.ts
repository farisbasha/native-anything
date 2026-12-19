import assert from 'node:assert/strict';
import path from 'node:path';
import { describe, it } from 'node:test';

import { xamarinForms } from '../../src/core/detect/detectors/xamarin-forms.js';
import { detectStacks } from '../../src/core/detect/engine.js';
import { DETECTORS } from '../../src/core/detect/registry.js';

const repo = path.resolve(import.meta.dirname, '../../..');

describe('xamarin-forms detector', () => {
  it('is registered', () => {
    assert.ok(DETECTORS.has('xamarin-forms'), 'add the detector to src/core/detect/registry.ts');
  });

  it('recognises its fixture', () => {
    const r = detectStacks(path.join(repo, 'test/fixtures/detect/xamarin-forms'), {
      detectors: [xamarinForms],
    });
    assert.deepEqual(
      r.stacks.map((s) => `${s.dir} ${s.frameworkId}`),
      ['. xamarin-forms'],
    );
    const s = r.stacks[0];
    assert.equal(s.kind, 'mobile-app');
    assert.equal(s.version, '5.0.0.2012');
    assert.deepEqual(s.features, ['shell']);
    assert.deepEqual(s.routes.files, ['AppShell.xaml', 'AppShell.xaml.cs', 'Views/NotesPage.xaml']);
  });

  it('skips a platform head and a project without Xamarin.Forms', () => {
    const r = detectStacks(path.join(repo, 'test/fixtures/detect/aspnet-core'), {
      detectors: [xamarinForms],
    });
    assert.deepEqual(r.stacks, []);
  });
});
