#!/usr/bin/env node
// Keeps ONE issue open while the proof ledger and the repository disagree (ledger-drift.yml), so a demoted pack cannot stay
// listed as verified without anyone noticing.
//   node scripts/ledger-drift-issue.mjs <findings.json> [--repo owner/name] [--dry-run]
// findings.json comes from `check-proofs.mjs --json`. The issue is opened, rewritten when the list changes, and closed when it is empty.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export const LABEL = 'ledger-drift';
export const TITLE = 'The proof ledger and the repository disagree';

/** findings: [{key, pack, message}]; open: [{number, body}], oldest first. Returns the actions to take. */
export function plan(findings, open) {
  const [keep, ...extra] = open;
  const close = (i, why) => ({ type: 'close', issue: i.number, comment: why });
  if (!findings.length) return open.map((i) => close(i, 'The ledger and the repository agree again. Closing.'));
  const body = [
    'The repository claims something the [proof ledger](../blob/main/docs/proof-ledger.md) does not back today:',
    '',
    ...findings.map((f) => `- **${f.pack}** (${f.key.slice(f.pack.length + 2)}): ${f.message.split('\n')[0]}`),
    '',
    'Either a proof has to pass again, or the claim has to go (README table, poster list, committed report). Do not edit the ledger: it is append-only.',
    'CI on main is red until then. Pull requests that do not touch the claim only get a warning. This issue closes by itself.',
  ].join('\n');
  const actions = extra.map((i) => close(i, `Duplicate of #${keep.number}.`));
  if (!keep) actions.push({ type: 'open', body });
  else if (keep.body.replace(/\r\n/g, '\n').trim() !== body) actions.push({ type: 'update', issue: keep.number, body });
  return actions;
}

function main() {
  const args = process.argv.slice(2);
  const repo = args.includes('--repo') ? args[args.indexOf('--repo') + 1] : process.env.GITHUB_REPOSITORY;
  const gh = (...a) => {
    const r = spawnSync('gh', [...a, '--repo', repo], { encoding: 'utf8' });
    if (r.status !== 0) throw new Error(`gh ${a.slice(0, 2).join(' ')}: ${r.stderr}`);
    return r.stdout;
  };
  const findings = JSON.parse(fs.readFileSync(args[0], 'utf8'));
  const open = JSON.parse(gh('issue', 'list', '--label', LABEL, '--state', 'open', '--limit', '50', '--json', 'number,body'));
  open.sort((a, b) => a.number - b.number);
  for (const a of plan(findings, open)) {
    console.log(`${args.includes('--dry-run') ? 'would ' : ''}${a.type} ${a.issue ? `#${a.issue}` : TITLE}`);
    if (args.includes('--dry-run')) continue;
    if (a.type === 'open') {
      spawnSync('gh', ['label', 'create', LABEL, '--repo', repo, '--color', 'B60205', '--description', 'The proof ledger and the repository disagree'], { encoding: 'utf8' });
      gh('issue', 'create', '--title', TITLE, '--label', LABEL, '--body', a.body);
    }
    if (a.type === 'update') gh('issue', 'edit', String(a.issue), '--body', a.body);
    if (a.type === 'close') gh('issue', 'close', String(a.issue), '--comment', a.comment);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === import.meta.filename) main();
