import fs from 'node:fs';
import path from 'node:path';

import { DETECT_SCHEMA, type DetectReport, type Stack } from '../detect/types.js';
import { type DiscoveryDoc, type DiscoveryStack, renderIssues, validateDiscovery } from './validate.js';

/** A request of the api config's `{ "kind": "requests" }` corpus. */
export interface CorpusRequest {
  id: string;
  method: string;
  path: string;
  headers?: Record<string, string>;
  json?: unknown;
  captures?: { var: string; from: string }[];
}

const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/\{([^}]+)\}/g, 'by-$1')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'root';

const BODY = new Set(['POST', 'PUT', 'PATCH']);
/** Reads first, then writes, deletes last: a delete must not remove what a later read expects. */
const ORDER: Record<string, number> = { GET: 0, HEAD: 0, OPTIONS: 0, POST: 1, PUT: 2, PATCH: 2, DELETE: 3 };

/**
 * The request corpus for one discovered backend: a sign-in request first when the agent found one (its credential is
 * captured as {{token}}), then one request per route with its path parameters as {{variables}} whose samples go to
 * `chain.vars`, and a bearer header on routes marked `auth` when the auth style uses one. Data only: nothing is run.
 */
export function discoveryCorpus(s: DiscoveryStack): {
  requests: CorpusRequest[];
  vars: Record<string, string>;
  skipped: string[];
} {
  const vars: Record<string, string> = { ...(s.vars ?? {}) };
  const requests: CorpusRequest[] = [];
  const skipped: string[] = [];
  const login = s.auth?.login;
  const bearer = !!login && ['jwt-bearer', 'token', 'oauth'].includes(s.auth?.kind ?? '');
  if (login)
    requests.push({
      id: 'auth/login',
      method: login.method,
      path: login.path,
      ...(login.body !== undefined ? { json: login.body } : {}),
      captures: [{ var: 'token', from: login.tokenFrom ?? 'body.token' }],
    });
  const varFor = (name: string, sample: string) => {
    let n = name;
    for (let i = 2; n in vars && vars[n] !== sample; i++) n = `${name}${i}`;
    vars[n] = sample;
    return n;
  };
  const routes = [...(s.surface?.routes ?? [])].sort(
    (a, b) => (ORDER[a.method] ?? 1) - (ORDER[b.method] ?? 1) || a.path.localeCompare(b.path),
  );
  for (const r of routes) {
    if (login && r.method === login.method && r.path === login.path) continue;
    let p = r.path;
    const query: string[] = [];
    for (const prm of r.params ?? []) {
      const v = varFor(prm.name, prm.sample);
      if (prm.in === 'path') p = p.replace(`{${prm.name}}`, `{{${v}}}`);
      else query.push(`${encodeURIComponent(prm.name)}={{${v}}}`);
    }
    if (r.auth && !login)
      skipped.push(`${r.method} ${r.path}: needs a signed-in caller and no login was found`);
    const q: CorpusRequest = {
      id: slug(`${r.method}-${r.path}`),
      method: r.method,
      path: query.length ? `${p}?${query.join('&')}` : p,
    };
    if (r.auth && bearer) q.headers = { [s.auth?.header ?? 'Authorization']: 'Bearer {{token}}' };
    if (BODY.has(r.method)) q.json = r.body ?? {};
    requests.push(q);
  }
  return { requests, vars, skipped };
}

/** What a discovery stack says that a detected Stack has no field for; used by `rwa init --auto --from-discovery`. */
export interface DiscoveryExtras {
  stack: DiscoveryStack;
  unknowns: string[];
}

/**
 * Reads `discovery.json`, validates it (an invalid file throws with every error and its fix), and turns it into the
 * report `rwa detect` makes, so the plan and `init --auto` work on it unchanged. Runs nothing.
 */
export function discoveryReport(
  root: string,
  file: string,
): { report: DetectReport; extras: Map<string, DiscoveryExtras> } {
  let doc: unknown;
  try {
    doc = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    throw new Error(`${file} is not readable JSON: ${(e as Error).message}`);
  }
  const issues = validateDiscovery(doc, root);
  if (issues.some((i) => i.severity === 'error'))
    throw new Error(
      `${renderIssues(issues, file)}fix these in ${file}, then run rwa init --auto --from-discovery again`,
    );
  const d = doc as DiscoveryDoc;
  const extras = new Map<string, DiscoveryExtras>();
  const rel = (dir: string, f: string) => (dir === '.' ? f : path.posix.relative(dir, f) || f);
  const stacks = d.stacks.map((a): Stack => {
    extras.set(a.dir, {
      stack: a,
      unknowns: (d.unknowns ?? []).filter((u) => !u.stack || u.stack === a.dir).map((u) => u.question),
    });
    const cmd = (c?: { command: string }) => c?.command;
    return {
      detector: 'agent',
      dir: a.dir,
      language: a.language ?? 'unknown',
      framework: a.framework ?? a.frameworkId,
      frameworkId: a.frameworkId,
      ...(a.version ? { version: a.version } : {}),
      kind: a.kind,
      platforms: [],
      entrypoints: [],
      routes: a.surface?.files?.length
        ? { source: 'files', files: a.surface.files.map((f) => rel(a.dir, f)) }
        : { source: 'none', files: [] },
      commands: Object.fromEntries(
        (['install', 'build', 'run', 'test', 'reset'] as const)
          .map((k) => [k, cmd(a[k])])
          .filter(([, v]) => !!v),
      ),
      ports: a.ports ?? [],
      ...(a.database
        ? { database: { engines: a.database.engines, orm: a.database.orm, urlEnv: a.database.urlEnv } }
        : {}),
      auth: a.auth && a.auth.kind !== 'none' ? [a.auth.library ?? a.auth.kind] : [],
      features: a.features ?? [],
      confidence: 0.95,
      evidence: a.evidence.map((e) => ({ file: rel(a.dir, e.file), reason: `quoted: ${e.quote}` })),
      also: [],
    };
  });
  return {
    report: {
      schema: DETECT_SCHEMA,
      name: d.name ?? path.basename(path.resolve(root)),
      stacks,
      notes: [`from ${path.basename(file)} (written by an agent, validated)`],
      detectors: { builtin: 0, external: ['agent'] },
    },
    extras,
  };
}
