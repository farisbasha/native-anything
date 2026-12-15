import assert from 'node:assert/strict';
import path from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import { checkDocs, slug } from '../src/core/docs/check.js';

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, '..', '..');

test('slug follows GitHub heading anchors', () => {
  assert.equal(slug('Second heading'), 'second-heading');
  assert.equal(slug('`rwa` pack: check!'), 'rwa-pack-check');
});

test('docs check flags a missing file and a missing anchor, accepts a good link', () => {
  const dir = path.join(root, 'test', 'fixtures', 'docs-bad');
  const issues = checkDocs(dir, ['README.md', 'OTHER.md']);
  assert.deepEqual(issues.map((i) => i.code).sort(), ['broken-anchor', 'broken-link']);
});

test('the repository docs are true', () => {
  const issues = checkDocs(root);
  assert.deepEqual(
    issues.filter((i) => i.severity === 'error'),
    [],
  );
});
