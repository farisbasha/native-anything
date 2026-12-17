#!/usr/bin/env node
// Plans the hosted API proofs a pull request asks for (.github/workflows/proof-request.yml).
// Reads file NAMES through the GitHub API; it never checks out or runs pull request code.
//
//   node scripts/proof-request.mjs <pr-number> [api|web]      env: GH_TOKEN, GITHUB_REPOSITORY, BASE_SHA, HEAD_SHA
//   prints the matrix JSON: [{ "pair": "<proof folder>", "judge": "<sha>", "port": "<sha>" }]
//   api (default): examples/api-*/ folders (docs/api-proofs.md)   web: packs/*/examples/*/ folders with a web-proof.json (docs/web-proofs.md)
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

/**
 * Pure planner for web proofs: `files` are the changed paths, `isWeb(dir)` tells whether the folder holds a web-proof.json on the
 * head commit, `onBase(dir)` whether it does on the base commit (then the BASE judges, as for API proofs).
 */
export function planWebProofs(files, isWeb, onBase, base, head) {
  const folders = new Set();
  for (const f of files) {
    const m = /^(packs\/[a-z0-9][a-z0-9-]*\/examples\/[a-z0-9][a-z0-9._-]*)\//.exec(f);
    if (m && isWeb(m[1])) folders.add(m[1]);
  }
  return [...folders].sort().map((pair) => ({ pair, judge: onBase(pair) ? base : head, port: head }));
}

function gh(args) {
  return execFileSync('gh', args, { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const pr = process.argv[2];
  const kind = process.argv[3] ?? 'api';
  if (!['api', 'web'].includes(kind)) {
    console.error('the second argument must be api or web');
    process.exit(2);
  }
  const repo = process.env.GITHUB_REPOSITORY;
  const { BASE_SHA: base, HEAD_SHA: head } = process.env;
  if (!pr || !repo || !base || !head) {
    console.error('usage: GH_TOKEN=... GITHUB_REPOSITORY=o/r BASE_SHA=.. HEAD_SHA=.. proof-request.mjs <pr>');
    process.exit(2);
  }
  const files = gh(['api', '--paginate', `repos/${repo}/pulls/${pr}/files`, '--jq', '.[].filename'])
    .split('\n')
    .filter(Boolean);
  const exists = (file, ref) => {
    try {
      gh(['api', `repos/${repo}/contents/${file}?ref=${ref}`, '--silent']);
      return true;
    } catch {
      return false;
    }
  };
  if (kind === 'web') {
    console.log(
      JSON.stringify(
        planWebProofs(files, (d) => exists(`${d}/web-proof.json`, head), (d) => exists(`${d}/web-proof.json`, base), base, head),
      ),
    );
  } else {
    console.log(JSON.stringify(planProofs(files, (folder) => exists(`examples/${folder}/proof.json`, base), base, head)));
  }
}
