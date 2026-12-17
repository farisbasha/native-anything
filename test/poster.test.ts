import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { posterCommand } from '../src/core/poster-command.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const hasBrand = fs.existsSync(path.join(root, 'brand', 'node_modules'));

test('rwa poster writes a png for a pack through the brand renderer', {
  skip: !hasBrand && 'run npm ci in brand/',
}, () => {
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
