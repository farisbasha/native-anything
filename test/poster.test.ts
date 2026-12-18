import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { posterCommand } from '../src/core/poster-command.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const hasBrand = fs.existsSync(path.join(root, 'brand', 'node_modules'));

// In CI the brand dependencies are installed, so a missing one fails there instead of skipping. The renderer needs the
// global WebSocket (Node 22+); the Node 20 leg of the matrix skips it and the Node 22 leg renders.
const inCi = process.env.CI === 'true';

test('rwa poster writes a png for a pack through the brand renderer', {
  skip:
    (typeof WebSocket === 'undefined' && 'the brand renderer needs Node 22 or later (global WebSocket)') ||
    (!hasBrand && !inCi && 'run npm ci in brand/'),
}, () => {
  assert.ok(hasBrand, 'brand/node_modules is missing in CI: install it (npm ci --prefix brand)');
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-poster-')), 'p.png');
  const log = console.log;
  console.log = () => {};
  try {
    assert.equal(posterCommand(['expo-to-swiftui'], { out }, root), 0);
  } finally {
    console.log = log;
  }
  assert.deepEqual([...fs.readFileSync(out).subarray(1, 4)], [0x50, 0x4e, 0x47]);
  const err = console.error;
  console.error = () => {};
  try {
    assert.equal(posterCommand(['nope'], {}, root), 1);
  } finally {
    console.error = err;
  }
});
