import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { describe, it } from 'node:test';

import { findChrome } from '../src/modes/app/drivers/web/capture.js';

/** `snippets/ua-controls.mjs` (pack rule form.14) measures Chrome's own look of an unstyled control: the values it prints for a bare button. */
const repo = path.resolve(import.meta.dirname, '../..');
const chrome = (() => {
  try {
    return findChrome();
  } catch {
    return null;
  }
})();

describe('ua-controls snippet', { skip: chrome ? false : 'Chrome not installed' }, () => {
  it('prints Chrome defaults for every control, the bare button as proof/platform/ua-controls.txt records it', () => {
    const r = spawnSync(
      process.execPath,
      [
        path.join(repo, 'packs/react-web-to-expo/snippets/ua-controls.mjs'),
        path.join(repo, 'dist'),
        'button{font:inherit}',
      ],
      { encoding: 'utf8', env: { ...process.env, CI: '1' }, timeout: 120_000 },
    );
    assert.equal(r.status, 0, r.stderr);
    const rows = r.stdout
      .trim()
      .split('\n')
      .map((l) => JSON.parse(l));
    assert.deepEqual(
      rows.map((x) => x.control),
      ['button', 'select', 'text', 'date', 'textarea', 'checkbox'],
    );
    const b = rows[0];
    assert.equal(b.border.top, '2px outset rgb(0, 0, 0)');
    assert.equal(b.background, 'rgb(239, 239, 239)');
    assert.equal(b.padding, '1px 6px');
    assert.equal(rows[2].border.left, '2px inset rgb(118, 118, 118)');
  });
});
