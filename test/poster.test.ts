import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { posterCommand } from '../src/core/poster-command.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const hasBrand = fs.existsSync(path.join(root, 'brand', 'node_modules'));

test('rwa poster writes an svg for a pack through the brand renderer', {
  skip: !hasBrand && 'run npm ci in brand/',
}, () => {
  const out = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-poster-')), 'p.svg');
  const log = console.log;
  console.log = () => {};
  try {
    assert.equal(posterCommand(['expo-to-swiftui'], { out, theme: 'light' }, root), 0);
  } finally {
    console.log = log;
  }
  assert.match(fs.readFileSync(out, 'utf8'), /<svg/);
  const err = console.error;
  console.error = () => {};
  try {
    assert.equal(posterCommand(['nope'], {}, root), 1);
  } finally {
    console.error = err;
  }
});
