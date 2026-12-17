#!/usr/bin/env node
// Create or update GitHub labels from .github/labels.yml. Never deletes. Needs `gh` and a token with issues: write.
// Usage: node scripts/sync-labels.mjs [--dry-run]
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

const dry = process.argv.includes('--dry-run');
const text = fs.readFileSync(new URL('../.github/labels.yml', import.meta.url), 'utf8');
const labels = [];
for (const line of text.split('\n')) {
  const m = /^(- )?\s*(name|color|description): "(.*)"$/.exec(line);
  if (!m) continue;
  if (m[2] === 'name') labels.push({ name: m[3] });
  else labels[labels.length - 1][m[2]] = m[3];
}
const gh = (args) => execFileSync('gh', args, { encoding: 'utf8' });
const existing = new Set(JSON.parse(gh(['label', 'list', '--limit', '500', '--json', 'name'])).map((l) => l.name.toLowerCase()));
for (const l of labels) {
  const verb = existing.has(l.name.toLowerCase()) ? 'edit' : 'create';
  const args = ['label', verb, l.name, '--color', l.color, '--description', l.description];
  if (verb === 'create') args.push('--force');
  console.log(`${verb} ${l.name}`);
  if (!dry) gh(args);
}
console.log(`${labels.length} labels in labels.yml`);
