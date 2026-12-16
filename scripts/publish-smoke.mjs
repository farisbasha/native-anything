#!/usr/bin/env node
// `prepublishOnly`: a fast check that is safe on a maintainer's laptop. The full suite (lint, typecheck, npm test,
// package check) gates every release in .github/workflows/release.yml and every pull request in ci.yml, so it is not
// run again here: on a small machine it competes with simulators and builds for minutes. Needs `npm run build` first.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';

const pkg = JSON.parse(fs.readFileSync('package.json', 'utf8'));
const run = (args) => spawnSync('node', args, { encoding: 'utf8' });
const problems = [];

const v = run(['dist/src/cli.js', '--version']);
if (v.status !== 0 || !v.stdout.includes(pkg.version))
  problems.push(`rwa --version printed "${v.stdout.trim()}", package.json says ${pkg.version}`);
const help = run(['dist/src/cli.js', '--help']);
if (help.status !== 0 || !/rwa next/.test(help.stdout)) problems.push('rwa --help failed or does not list `rwa next`');
for (const [label, args] of [
  ['generated agent files', ['dist/src/cli.js', 'agents', 'sync', '--check']],
  ['README facts', ['scripts/readme-facts.mjs']],
]) {
  const r = run(args);
  if (r.status !== 0) problems.push(`${label}: ${(r.stderr || r.stdout).trim().split('\n').slice(0, 5).join('\n  ')}`);
}
if (problems.length) {
  console.error(`publish smoke failed:\n- ${problems.join('\n- ')}`);
  process.exit(1);
}
console.log(`publish smoke ok: ${pkg.name}@${pkg.version} (the full suite runs in the release workflow)`);
