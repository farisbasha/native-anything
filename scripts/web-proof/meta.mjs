#!/usr/bin/env node
// Metadata of a web proof run, for the proof ledger (docs/proof-ledger.md). Same file the API proofs write.
//   meta.mjs trees <port-checkout> '<matrix json>'
//       prints the matrix with portSha and portTree added to each item; runs git only, never port code
//   meta.mjs probe --proof <pair-dir> --port <port-source-dir> --out <file>
//       writes { "<npm package>": "<installed version>" } for every `stack[].package` of web-proof.json, read from the port's
//       node_modules after its build (build job; reads package.json files only, runs nothing)
//   meta.mjs stack --proof <pair-dir> --probe <file> --out <file> [--tool id=version ...]
//       the ledger `stack` array: the proof's own stack entries (version from the probe when there is one), then the tools
//   meta.mjs write --proof <pair-dir> --out <dir> --kind prove|repro|fresh --judge-sha <sha> [--port-sha <sha>] [--port-tree <hash>] [--pr <n>] [--stack-file <json>]
//       writes <out>/proof-meta.json next to proof-report.v0.json. The publish workflow treats it as data and recomputes the verdict.
// Stack versions: <stack-file> is a JSON array [{ id, version }] written by the judge job from the tools it ran (Chrome, node,
// the original's pinned version). Nothing in it comes from the port.
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

export function trees(portDir, matrixJson, run = spawnSync) {
  const git = (...a) => run('git', ['-C', portDir, ...a], { encoding: 'utf8' });
  const sha = git('rev-parse', 'HEAD').stdout.trim();
  return JSON.parse(matrixJson).map((p) => {
    // a portDir may point outside the proof folder (one port shared with an API proof): git needs the normalised path
    const t = git('rev-parse', `HEAD:${path.posix.normalize(`${p.dir}/${p.portDir}`)}`);
    return { ...p, portSha: sha, portTree: t.status === 0 ? t.stdout.trim() : '' };
  });
}

/** web-proof.json `original` as the ledger records it (repository URL without a trailing `.git` or `/`), or undefined. */
export function originalOf(proof) {
  const o = proof.original;
  if (!o || typeof o.repo !== 'string' || typeof o.sha !== 'string') return undefined;
  return { repo: o.repo.trim().replace(/\.git$/, '').replace(/\/+$/, ''), sha: o.sha };
}

export function buildMeta(proof, f, stack) {
  const original = originalOf(proof);
  return {
    pack: proof.pack ?? proof.id,
    ...(proof.app ? { app: proof.app } : {}), // a second application of the pack (docs/proof-ledger.md)
    ...(original ? { original } : {}), // from the judge checkout's web-proof.json (check.mjs ties its sha to the build script)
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
  const tools = [];
  for (let i = 0; i < args.length; i += 2) {
    const k = args[i].replace(/^--/, '');
    if (k === 'tool') tools.push(args[i + 1]);
    else o[k] = args[i + 1];
  }
  if (tools.length) o.tools = tools;
  return o;
}

const VERSION_RE = /^[0-9A-Za-z][0-9A-Za-z.+_-]{0,39}$/;

/** Installed version of each package the proof lists, read from the port's node_modules (package.json files only). */
export function probeStack(proof, portDir) {
  const out = {};
  for (const s of proof.stack ?? []) {
    if (typeof s.package !== 'string') continue;
    try {
      const v = JSON.parse(fs.readFileSync(path.join(portDir, 'node_modules', ...s.package.split('/'), 'package.json'), 'utf8')).version;
      if (typeof v === 'string' && VERSION_RE.test(v)) out[s.package] = v;
    } catch {
      /* not installed: the entry keeps its declared version */
    }
  }
  return out;
}

/** Ledger `stack`: the proof's entries (probed version when one was read and is well formed) followed by the tools the judge ran. */
export function stackOf(proof, probed, tools) {
  const own = (proof.stack ?? []).map((s) => ({
    id: s.id,
    version: (typeof s.package === 'string' && VERSION_RE.test(probed?.[s.package] ?? '') ? probed[s.package] : s.version) ?? 'unknown',
  }));
  const extra = (tools ?? []).map((t) => {
    const i = t.indexOf('=');
    return { id: t.slice(0, i), version: t.slice(i + 1) };
  });
  return [...own, ...extra].filter((s) => s.id && s.version);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [cmd, ...rest] = process.argv.slice(2);
  if (cmd === 'trees') {
    console.log(JSON.stringify(trees(rest[0], rest[1])));
  } else if (cmd === 'probe') {
    const f = flags(rest);
    for (const k of ['proof', 'port', 'out']) if (!f[k]) throw new Error(`--${k} is required`);
    const proof = JSON.parse(fs.readFileSync(path.join(f.proof, 'web-proof.json'), 'utf8'));
    fs.mkdirSync(path.dirname(f.out), { recursive: true });
    fs.writeFileSync(f.out, `${JSON.stringify(probeStack(proof, f.port))}\n`);
  } else if (cmd === 'stack') {
    const f = flags(rest);
    for (const k of ['proof', 'out']) if (!f[k]) throw new Error(`--${k} is required`);
    const proof = JSON.parse(fs.readFileSync(path.join(f.proof, 'web-proof.json'), 'utf8'));
    let probed = {};
    try {
      probed = JSON.parse(fs.readFileSync(f.probe, 'utf8'));
    } catch {
      /* no probe: declared versions */
    }
    fs.writeFileSync(f.out, `${JSON.stringify(stackOf(proof, probed && typeof probed === 'object' ? probed : {}, f.tools))}\n`);
  } else if (cmd === 'write') {
    const f = flags(rest);
    for (const k of ['proof', 'out', 'kind', 'judge-sha']) if (!f[k]) throw new Error(`--${k} is required`);
    const proof = JSON.parse(fs.readFileSync(path.join(f.proof, 'web-proof.json'), 'utf8'));
    const stack = f['stack-file'] && fs.existsSync(f['stack-file']) ? JSON.parse(fs.readFileSync(f['stack-file'], 'utf8')) : (proof.stack ?? []);
    fs.mkdirSync(f.out, { recursive: true });
    fs.writeFileSync(path.join(f.out, 'proof-meta.json'), `${JSON.stringify(buildMeta(proof, f, stack), null, 2)}\n`);
    console.log(`wrote ${path.join(f.out, 'proof-meta.json')}`);
  } else {
    console.error('usage: meta.mjs trees <port-checkout> <matrix-json> | probe | stack | write --proof <dir> --out <dir> --kind <k> --judge-sha <sha> ...');
    process.exit(1);
  }
}
