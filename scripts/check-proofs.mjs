#!/usr/bin/env node
// Tier 2: re-validate the proof every pack points at.
//  - the proof report is a valid parity report v0, the board file exists
//  - a pack that claims reproduced_in_ci names a CI run of this repository that finished green (needs GH_TOKEN)
//  - a pack declared verified or stable passes `rwa pack check --strict`
// Usage: node scripts/check-proofs.mjs [pack-id ...]   (default: every pack)
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';

const root = path.resolve(import.meta.dirname, '..');
const cli = path.join(root, 'dist/src/cli.js');
const only = process.argv.slice(2);
const packs = fs
  .readdirSync(path.join(root, 'packs'))
  .filter((d) => fs.existsSync(path.join(root, 'packs', d, 'pack.yaml')))
  .filter((d) => only.length === 0 || only.includes(d));
const REPO = 'farisbasha/rewrite-anything';
let bad = 0;
const fail = (id, msg) => {
  console.error(`FAIL ${id}: ${msg}`);
  bad++;
};
const rwa = (...args) => spawnSync('node', [cli, ...args], { cwd: root, encoding: 'utf8' });

for (const id of packs) {
  const dir = path.join(root, 'packs', id);
  const m = YAML.parse(fs.readFileSync(path.join(dir, 'pack.yaml'), 'utf8'));
  const proof = m.proof ?? {};
  if (proof.report) {
    const f = path.resolve(dir, proof.report);
    const r = rwa('report', 'validate', f);
    if (r.status !== 0) fail(id, `proof report invalid: ${proof.report}\n${r.stdout}${r.stderr}`);
    if (proof.board && !fs.existsSync(path.resolve(dir, proof.board))) fail(id, `proof board missing: ${proof.board}`);
  } else if (m.status !== 'experimental') fail(id, `status ${m.status} needs a proof.report`);
  if (proof.reproduced_in_ci) {
    const mm = /^https:\/\/github\.com\/([^/]+\/[^/]+)\/actions\/runs\/(\d+)/.exec(proof.ci_run ?? '');
    if (!mm || mm[1] !== REPO) fail(id, `proof.ci_run must be a run URL of ${REPO}`);
    else if (process.env.GH_TOKEN) {
      const r = spawnSync('gh', ['api', `repos/${REPO}/actions/runs/${mm[2]}`, '--jq', '.conclusion'], { encoding: 'utf8' });
      if (r.status !== 0 || r.stdout.trim() !== 'success')
        fail(id, `CI run ${mm[2]} is not green (conclusion: ${r.stdout.trim() || r.stderr.trim()})`);
    } else console.warn(`skip ${id}: no GH_TOKEN, CI run not checked`);
  }
  if (m.status && m.status !== 'experimental') {
    const r = rwa('pack', 'check', dir, '--strict');
    if (r.status !== 0) fail(id, `pack check --strict\n${r.stdout}${r.stderr}`);
  }
  console.log(`${bad ? '' : 'ok   '}${id} (${m.status})`);
}
process.exit(bad ? 1 : 0);
