#!/usr/bin/env node
// native-anything moved to rewrite-anything. This package owns the old `nativeany` command: it finds the installed
// rewrite-anything, reads which file its `rwa` bin points at (so it keeps working when rewrite-anything drops its own
// `nativeany` bin or moves its files) and runs it. One line on stderr says what to use instead.
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const require = createRequire(import.meta.url);
let manifest;
try {
  manifest = require.resolve('rewrite-anything/package.json');
} catch {
  console.error('nativeany: rewrite-anything is not installed. Run: npm i -g rewrite-anything');
  process.exit(1);
}
const pkg = JSON.parse(fs.readFileSync(manifest, 'utf8'));
const rel = typeof pkg.bin === 'string' ? pkg.bin : (pkg.bin?.rwa ?? pkg.bin?.['rewrite-anything']);
if (!rel) {
  console.error('nativeany: the installed rewrite-anything has no rwa command');
  process.exit(1);
}
if (!process.env.REWRITE_ANYTHING_QUIET_DEPRECATION)
  console.error(
    'nativeany is deprecated: use `rwa` (or `rewrite-anything`). This package still forwards the old name. ' +
      '(silence with REWRITE_ANYTHING_QUIET_DEPRECATION=1)',
  );
await import(pathToFileURL(path.join(path.dirname(manifest), rel)).href);
