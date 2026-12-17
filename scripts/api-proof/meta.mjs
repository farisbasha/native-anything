#!/usr/bin/env node
// Metadata of an API proof run, for the proof ledger (docs/proof-ledger.md).
//   meta.mjs trees <port-checkout> '<matrix json>'
//       prints the matrix with portSha and portTree added to each item; runs git only, never port code
//   meta.mjs write --proof <dir> --out <dir> --kind prove|repro|fresh --judge-sha <sha> [--port-sha <sha>] [--port-tree <hash>] [--pr <number>] [--image <name>]
//       writes <out>/proof-meta.json next to the report. The publish workflow treats it as data and recomputes the verdict.
// Stack versions come from `stack` in proof.json: { id, version, probe? }. A probe is a shell command run inside the
// port image (docker run --entrypoint sh); its output is the version actually used. Without a probe `version` is a label.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const [cmd, ...rest] = process.argv.slice(2);

function trees(portDir, matrixJson) {
  // Returns the matrix with portSha and portTree added to every item (one flat JSON array: nothing is indexed by id in expressions).
  const out = [];
  const git = (...a) => spawnSync('git', ['-C', portDir, ...a], { encoding: 'utf8' });
  const sha = git('rev-parse', 'HEAD').stdout.trim();
  for (const p of JSON.parse(matrixJson)) {
    const t = git('rev-parse', `HEAD:${path.posix.normalize(`${p.dir}/${p.portDir}`)}`);
    out.push({ ...p, portSha: sha, portTree: t.status === 0 ? t.stdout.trim() : '' });
  }
  return out;
}

export function stackOf(proof, image, run = spawnSync) {
  return (proof.stack ?? []).map((s) => {
    let version = String(s.version ?? 'unknown');
    if (s.probe && image) {
      const r = run('docker', ['run', '--rm', '--entrypoint', 'sh', image, '-c', s.probe], { encoding: 'utf8', timeout: 90_000 });
      const v = (r.stdout ?? '').trim().split('\n').pop()?.trim();
      if (r.status === 0 && v) version = v;
    }
    return { id: String(s.id), version };
  });
}

function flags(args) {
  const o = {};
  for (let i = 0; i < args.length; i += 2) o[args[i].replace(/^--/, '')] = args[i + 1];
  return o;
}

if (cmd === 'trees') {
  console.log(JSON.stringify(trees(rest[0], rest[1])));
} else if (cmd === 'write') {
  const f = flags(rest);
  for (const k of ['proof', 'out', 'kind', 'judge-sha']) if (!f[k]) throw new Error(`--${k} is required`);
  const proof = JSON.parse(fs.readFileSync(path.join(f.proof, 'proof.json'), 'utf8'));
  const meta = {
    pack: proof.pack ?? proof.id,
    kind: f.kind,
    mode: 'api',
    judgeSha: f['judge-sha'],
    portSha: f['port-sha'] || undefined,
    portTree: f['port-tree'] || undefined,
    pr: /^[1-9][0-9]*$/.test(f.pr ?? '') ? Number(f.pr) : undefined,
    stack: stackOf(proof, f.image),
  };
  fs.mkdirSync(f.out, { recursive: true });
  fs.writeFileSync(path.join(f.out, 'proof-meta.json'), `${JSON.stringify(meta, null, 2)}\n`);
  console.log(`wrote ${path.join(f.out, 'proof-meta.json')}`);
} else {
  console.error('usage: meta.mjs trees <port-checkout> <matrix-json> | write --proof <dir> --out <dir> --kind <k> --judge-sha <sha> ...');
  process.exit(1);
}
