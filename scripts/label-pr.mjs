#!/usr/bin/env node
// Label a pull request or issue by path (labeler.yml) and add status:needs-triage. Runs from the base branch only:
// it reads the list of changed files from the API and never checks out or runs pull request code.
// Usage: node scripts/label-pr.mjs <pr-number>    |    node scripts/label-pr.mjs --issue <number>
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';

export function parseLabeler(text) {
  const map = {};
  let cur;
  for (const raw of text.split('\n')) {
    if (!raw.trim() || raw.trim().startsWith('#')) continue;
    const key = /^"?([^"]+?)"?:\s*$/.exec(raw);
    if (key && !raw.startsWith(' ')) {
      cur = key[1];
      map[cur] = [];
    } else if (cur) {
      const item = /^\s+-\s+"?([^"]+?)"?\s*$/.exec(raw);
      if (item) map[cur].push(item[1]);
    }
  }
  return map;
}

export function globToRegExp(glob) {
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const ch = glob[i];
    if (ch === '*' && glob[i + 1] === '*') {
      re += '.*';
      i++;
      if (glob[i + 1] === '/') i++;
    } else if (ch === '*') re += '[^/]*';
    else re += ch.replace(/[.+^${}()|[\]\\?]/g, '\\$&');
  }
  return new RegExp(`^${re}$`);
}

export function labelsFor(files, map) {
  const out = new Set();
  for (const [label, globs] of Object.entries(map)) {
    const res = globs.map(globToRegExp);
    if (files.some((f) => res.some((r) => r.test(f)))) out.add(label);
  }
  for (const f of files) {
    const m = /^(?:packs|ports)\/([a-z0-9][a-z0-9-]*)\//.exec(f);
    if (m) out.add(`pack:${m[1]}`);
  }
  return [...out].sort();
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const gh = (args) => execFileSync('gh', args, { encoding: 'utf8' });
  const issue = process.argv[2] === '--issue';
  const n = process.argv[issue ? 3 : 2];
  const add = ['status:needs-triage'];
  if (!issue) {
    const files = gh(['api', '--paginate', `repos/${process.env.GITHUB_REPOSITORY}/pulls/${n}/files`, '--jq', '.[].filename'])
      .split('\n')
      .filter(Boolean);
    const map = parseLabeler(fs.readFileSync('.github/labeler.yml', 'utf8'));
    add.push(...labelsFor(files, map));
  }
  for (const l of add.filter((x) => x.startsWith('pack:'))) {
    try {
      gh(['label', 'create', l, '--color', 'c5def5', '--description', 'Changes to this pack']);
    } catch {
      /* exists */
    }
  }
  // REST works the same for issues and pull requests with the workflow token (no GraphQL project fields involved).
  gh(['api', '-X', 'POST', `repos/${process.env.GITHUB_REPOSITORY}/issues/${n}/labels`, '--silent', ...add.flatMap((l) => ['-f', `labels[]=${l}`])]);
  console.log(`labelled #${n}: ${add.join(', ')}`);
}
