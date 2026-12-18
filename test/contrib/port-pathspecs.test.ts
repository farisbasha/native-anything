import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { portPathspecs } from '../../src/core/packs/done.js';

// The port of a pack's second application lives in its own API proof folder (proof.json with `pack` and `app`);
// `rwa pack done` must see it as port code, so the pre-registration order check covers it too.
test('portPathspecs: includes the API proof folder of another application of the pack', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-pathspecs-'));
  try {
    const proof = (dir: string, p: object) => {
      fs.mkdirSync(path.join(root, 'examples', dir, 'port'), { recursive: true });
      fs.writeFileSync(path.join(root, 'examples', dir, 'proof.json'), JSON.stringify(p));
    };
    proof('api-x-to-y', { pack: 'x-to-y', portDir: 'port' });
    proof('api-x-to-y-second', { pack: 'x-to-y', app: 'second', portDir: 'port' });
    proof('api-x-to-y-noapp', { pack: 'x-to-y', portDir: 'port' });
    proof('api-other', { pack: 'other-pack', app: 'second', portDir: 'port' });
    const specs = portPathspecs(root, 'x-to-y');
    assert.ok(specs.includes('examples/api-x-to-y/port'));
    assert.ok(specs.includes('examples/api-x-to-y-second/port'));
    assert.ok(specs.includes(':(exclude)examples/api-x-to-y-second/port/README.md'));
    assert.ok(!specs.some((s) => s.includes('api-other') || s.includes('api-x-to-y-noapp')));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
