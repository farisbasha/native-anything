#!/usr/bin/env node
// Import-boundary lint (part of `npm run lint`): src/core must not import from src/modes.
// Core is engine-neutral; modes plug into it, never the other way round. Inject instead (see src/modes/app/assess.ts).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

export function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (/\.(ts|mjs|js)$/.test(e.name)) out.push(p);
  }
  return out;
}

/** Returns "file:line: text" for every import of a module under src/modes found in `text`. */
export function violations(text, file) {
  const bad = [];
  for (const [i, line] of text.split('\n').entries()) {
    if (/\b(from|import)\s*\(?\s*['"][^'"]*\/modes\//.test(line) || /\brequire\(['"][^'"]*\/modes\//.test(line))
      bad.push(`${file}:${i + 1}: ${line.trim()}`);
  }
  return bad;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const bad = walk(path.join(root, 'src', 'core')).flatMap((f) =>
    violations(fs.readFileSync(f, 'utf8'), path.relative(root, f)),
  );
  if (bad.length) {
    console.error(`src/core must not import from src/modes:\n${bad.join('\n')}`);
    process.exit(1);
  }
  console.log('import boundaries ok');
}
