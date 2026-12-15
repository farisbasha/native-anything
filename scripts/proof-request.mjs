#!/usr/bin/env node
// Plans the hosted API proofs a pull request asks for (.github/workflows/proof-request.yml).
// Reads file NAMES through the GitHub API; it never checks out or runs pull request code.
//
//   node scripts/proof-request.mjs <pr-number>      env: GH_TOKEN, GITHUB_REPOSITORY, BASE_SHA, HEAD_SHA
//   prints the matrix JSON: [{ "pair": "<examples folder>", "judge": "<sha>", "port": "<sha>" }]
//
// Which commit judges (docs/api-proofs.md, "Who runs the hosted proof"):
//   folder already on the base commit -> judge = BASE (the project's own config, rig and pins judge the contributed port)
//   folder new in this pull request   -> judge = HEAD (there is no base config yet; the run is a preview and can never
//                                        reach the ledger: only a maintainer dispatch with the judge on main can)
import { execFileSync } from 'node:child_process';

/** Pure planner: `files` are the changed paths, `onBase(folder)` tells whether the proof folder exists on the base commit. */
export function planProofs(files, onBase, base, head) {
  const folders = new Set();
  for (const f of files) {
    const m = /^examples\/(api-[a-z0-9][a-z0-9-]*)\//.exec(f);
    if (m) folders.add(m[1]);
  }
  return [...folders].sort().map((pair) => ({ pair, judge: onBase(pair) ? base : head, port: head }));
}

function gh(args) {
  return execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const pr = process.argv[2];
  const repo = process.env.GITHUB_REPOSITORY;
  const { BASE_SHA: base, HEAD_SHA: head } = process.env;
  if (!pr || !repo || !base || !head) {
    console.error('usage: GH_TOKEN=... GITHUB_REPOSITORY=o/r BASE_SHA=.. HEAD_SHA=.. proof-request.mjs <pr>');
    process.exit(2);
  }
  const files = gh(['api', '--paginate', `repos/${repo}/pulls/${pr}/files`, '--jq', '.[].filename'])
    .split('\n')
    .filter(Boolean);
  const onBase = (folder) => {
    try {
      gh(['api', `repos/${repo}/contents/examples/${folder}/proof.json?ref=${base}`, '--silent']);
      return true;
    } catch {
      return false;
    }
  };
  console.log(JSON.stringify(planProofs(files, onBase, base, head)));
}
