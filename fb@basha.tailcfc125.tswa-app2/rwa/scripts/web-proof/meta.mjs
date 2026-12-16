#!/usr/bin/env node
// Metadata of a web proof run, for the proof ledger (docs/proof-ledger.md). Same file the API proofs write.
//   meta.mjs trees <port-checkout> '<matrix json>'
//       prints the matrix with portSha and portTree added to each item; runs git only, never port code
//   meta.mjs write --proof <pair-dir> --out <dir> --kind prove|repro|fresh --judge-sha <sha> [--port-sha <sha>] [--port-tree <hash>] [--pr <n>] [--stack-file <json>]
//       writes <out>/proof-meta.json next to parity-report.v0.json. The publish workflow treats it as data and recomputes the verdict.
// Stack versions: <stack-file> is a JSON array [{ id, version }] written by the judge job from the tools it ran (Chrome, node,
// the original's pinned version). Nothing in it comes from the port.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export function trees(portDir, matrixJson, run = spawnSync) {
  const git = (...a) => run('git', ['-C', portDir, ...a], { encoding: 'utf8' });
  const sha = git('rev-parse', 'HEAD').stdout.trim();
  return JSON.parse(matrixJson).map((p) => {
    const t = git('rev-parse', `HEAD:${p.dir}/${p.portDir}`);
    return { ...p, portSha: sha, portTree: t.status === 0 ? t.stdout.trim() : '' };
  });
}

export function buildMeta(proof, f, stack) {
  return {
    pack: proof.pack ?? proof.id,
    kind: f.kind,
    mode: 'web',
    judgeSha: f['judge-sha'],
    portSha: f['port-sha'] || undefined,
    portTree: f['port-tree'] || undefined,
    pr: /^[1-9][0-9]*$/.test(f.pr ?? '') ? Number(f.pr) : undefined,
    stack,
  };
}

function flags(args) {
  const o = {};
  for (let i = 0; i < args.length; i += 2) o[args[i].replace(/^--/, '')] = args[i + 1];
  return o;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [cmd, ...rest] = process.argv.slice(2);
  if (cmd === 'trees') {
    console.log(JSON.stringify(trees(rest[0], rest[1])));
  } else if (cmd === 'write') {
    const f = flags(rest);
    for (const k of ['proof', 'out', 'kind', 'judge-sha']) if (!f[k]) throw new Error(`--${k} is required`);
    const proof = JSON.parse(fs.readFileSync(path.join(f.proof, 'web-proof.json'), 'utf8'));
    const stack = f['stack-file'] && fs.existsSync(f['stack-file']) ? JSON.parse(fs.readFileSync(f['stack-file'], 'utf8')) : (proof.stack ?? []);
    fs.mkdirSync(f.out, { recursive: true });
    fs.writeFileSync(path.join(f.out, 'proof-meta.json'), `${JSON.stringify(buildMeta(proof, f, stack), null, 2)}\n`);
    console.log(`wrote ${path.join(f.out, 'proof-meta.json')}`);
  } else {
    console.error('usage: meta.mjs trees <port-checkout> <matrix-json> | write --proof <dir> --out <dir> --kind <k> --judge-sha <sha> ...');
    process.exit(1);
  }
}
