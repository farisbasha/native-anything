import fs from 'node:fs';
import path from 'node:path';

import { ev } from './lib.js';
import { DETECTORS } from './registry.js';
import {
  type ComposeService,
  DETECT_SCHEMA,
  type Detector,
  type DetectorMatch,
  type DetectReport,
  type Evidence,
  type MonorepoInfo,
  type Stack,
  type StackKind,
} from './types.js';
import { DirView, SKIP } from './view.js';

/** Folder names not searched for projects unless a workspace or compose file points into them. */
const NOT_PROJECTS = new Set([
  'test',
  'tests',
  '__tests__',
  'e2e',
  'fixtures',
  '__fixtures__',
  'testdata',
  'examples',
  'example',
  'samples',
  'docs',
  'lib',
  'node_modules',
]);

const KIND_ORDER: StackKind[] = ['mobile-app', 'web-app', 'backend', 'library', 'monorepo-part'];

export interface DetectOptions {
  /** How deep to look for projects below the root (default 4). Workspace and compose folders are always looked at. */
  maxDepth?: number;
  /** Most folders to visit (default 1500). */
  maxDirs?: number;
  /** Detectors to run (default: every built-in). */
  detectors?: Detector[];
}

const posix = (p: string) => p.split(path.sep).join('/');
const join = (a: string, b: string) => (a === '.' ? b : `${a}/${b}`);

/** Does the folder hold one of the detector's manifests (`*.csproj` style patterns match by extension)? */
function gate(v: DirView, d: Detector): boolean {
  return d.manifests.some((m) =>
    m.startsWith('*') ? v.list().some((e) => e.name.endsWith(m.slice(1))) : v.exists(m),
  );
}

function toStack(d: Detector, rel: string, m: DetectorMatch): Stack {
  return {
    detector: d.id,
    dir: rel,
    language: m.language ?? d.language,
    framework: m.framework ?? d.title,
    frameworkId: m.frameworkId ?? d.frameworkId,
    ...(m.version ? { version: m.version } : {}),
    kind: m.kind ?? d.kind,
    platforms: m.platforms ?? [],
    entrypoints: m.entrypoints ?? [],
    routes:
      !m.routes || (m.routes.source === 'files' && m.routes.files.length === 0)
        ? { source: 'none', files: [] }
        : m.routes.command
          ? { ...m.routes, command: m.routes.command.replace(/ \.$/, ` ${rel}`) }
          : m.routes,
    commands: Object.fromEntries(Object.entries(m.commands ?? {}).filter(([, x]) => !!x)),
    ports: m.ports ?? [],
    ...(m.database ? { database: m.database } : {}),
    auth: m.auth ?? [],
    ...(m.packageManager ? { packageManager: m.packageManager } : {}),
    features: m.features ?? [],
    confidence: Math.max(0, Math.min(1, Number(m.confidence.toFixed(2)))),
    evidence: m.evidence,
    also: [],
  };
}

interface DirResult {
  stacks: Stack[];
  owns: string[];
  errors: string[];
}

/**
 * Runs every detector on one folder and resolves the matches: fallbacks lose to any framework, a detector loses to
 * one that supersedes it, and at most one stack per kind is kept (the others are listed in `also`).
 */
export function detectDir(v: DirView, detectors: Detector[]): DirResult {
  const hits: { d: Detector; m: DetectorMatch }[] = [];
  const errors: string[] = [];
  for (const d of detectors) {
    if (!gate(v, d)) continue;
    try {
      const m = d.detect(v);
      if (m) hits.push({ d, m });
    } catch (e) {
      errors.push(`detector ${d.id} failed on ${v.rel}: ${(e as Error).message}`);
    }
  }
  let live = hits.some((h) => !h.d.fallback) ? hits.filter((h) => !h.d.fallback) : hits;
  const superseded = new Set(live.flatMap((h) => h.d.supersedes ?? []));
  const lost = live.filter((h) => superseded.has(h.d.id)).map((h) => h.d.id);
  live = live.filter((h) => !superseded.has(h.d.id));
  const byKind = new Map<StackKind, { d: Detector; m: DetectorMatch }[]>();
  for (const h of live) {
    const k = h.m.kind ?? h.d.kind;
    byKind.set(k, [...(byKind.get(k) ?? []), h]);
  }
  const stacks: Stack[] = [];
  const owns: string[] = [];
  for (const group of byKind.values()) {
    const best = group.reduce((a, b) => (b.m.confidence > a.m.confidence ? b : a));
    const s = toStack(best.d, v.rel, best.m);
    s.also = [...group.filter((h) => h !== best).map((h) => h.d.id), ...lost].sort();
    stacks.push(s);
    owns.push(...(best.m.owns ?? []));
  }
  return { stacks, owns, errors };
}

// ---- monorepo: workspaces, compose services ----

function globDirs(v: DirView, pattern: string): string[] {
  const segs = pattern.replace(/^\.\//, '').replace(/\/+$/, '').split('/').filter(Boolean);
  let cur = ['.'];
  for (const seg of segs) {
    const next: string[] = [];
    for (const c of cur) {
      if (seg === '**') {
        const stack: [string, number][] = [[c, 0]];
        while (stack.length) {
          const [d, depth] = stack.pop() as [string, number];
          next.push(d);
          if (depth < 3)
            for (const e of v.list(d))
              if (e.dir && !SKIP.has(e.name) && !e.name.startsWith('.'))
                stack.push([join(d, e.name), depth + 1]);
        }
      } else if (seg.includes('*')) {
        const re = new RegExp(`^${seg.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*')}$`);
        for (const e of v.list(c))
          if (e.dir && re.test(e.name) && !SKIP.has(e.name)) next.push(join(c, e.name));
      } else if (v.isDir(join(c, seg))) next.push(join(c, seg));
    }
    cur = next;
  }
  return cur.filter((d) => d !== '.');
}

const asList = (x: unknown): string[] =>
  Array.isArray(x) ? x.filter((s): s is string => typeof s === 'string') : [];

function hostPorts(ports: unknown): number[] {
  const out: number[] = [];
  for (const p of Array.isArray(ports) ? ports : []) {
    if (typeof p === 'number') out.push(p);
    else if (typeof p === 'string') {
      const parts = p.replace(/\/(tcp|udp)$/, '').split(':');
      const host = parts.length >= 2 ? parts[parts.length - 2] : parts[0];
      const n = Number(host.split('-')[0]);
      if (Number.isInteger(n) && n > 0) out.push(n);
    } else if (p && typeof p === 'object' && 'published' in p) {
      const n = Number((p as { published: unknown }).published);
      if (Number.isInteger(n) && n > 0) out.push(n);
    }
  }
  return out;
}

export function readMonorepo(v: DirView): MonorepoInfo & { seeds: string[] } {
  const tools: string[] = [];
  const globs: string[] = [];
  const evidence: Evidence[] = [];
  const pkg = v.pkg()?.json;
  const ws = pkg?.workspaces;
  const wsList = Array.isArray(ws)
    ? asList(ws)
    : asList((ws as { packages?: unknown } | undefined)?.packages);
  if (wsList.length) {
    tools.push(
      v.exists('pnpm-lock.yaml')
        ? 'pnpm'
        : v.exists('yarn.lock')
          ? 'yarn-workspaces'
          : v.exists('bun.lockb') || v.exists('bun.lock')
            ? 'bun-workspaces'
            : 'npm-workspaces',
    );
    globs.push(...wsList);
    evidence.push(ev('package.json', `workspaces: ${wsList.join(', ')}`));
  }
  const pnpm = v.yaml('pnpm-workspace.yaml');
  if (pnpm) {
    if (!tools.includes('pnpm')) tools.push('pnpm');
    globs.push(...asList(pnpm.packages));
    evidence.push(ev('pnpm-workspace.yaml', 'pnpm workspace'));
  }
  const lerna = v.json('lerna.json');
  if (lerna) {
    tools.push('lerna');
    globs.push(...asList(lerna.packages));
    evidence.push(ev('lerna.json', 'Lerna'));
  }
  for (const [f, tool] of [
    ['turbo.json', 'turbo'],
    ['nx.json', 'nx'],
    ['rush.json', 'rush'],
  ] as const)
    if (v.exists(f)) {
      tools.push(tool);
      evidence.push(ev(f, tool));
    }
  const gowork = v.text('go.work');
  if (gowork) {
    tools.push('go-work');
    const block = /use\s*\(([\s\S]*?)\)/.exec(gowork)?.[1] ?? /use\s+(\S+)/.exec(gowork)?.[1] ?? '';
    globs.push(...block.split(/\s+/).filter((s) => s && s !== '.'));
    evidence.push(ev('go.work', 'Go workspace'));
  }
  const cargo = v.text('Cargo.toml');
  const members = cargo ? /\[workspace\][\s\S]*?members\s*=\s*\[([\s\S]*?)\]/.exec(cargo)?.[1] : undefined;
  if (members) {
    tools.push('cargo-workspace');
    globs.push(...[...members.matchAll(/"([^"]+)"/g)].map((m) => m[1]));
    evidence.push(ev('Cargo.toml', 'Cargo workspace'));
  }
  const services: ComposeService[] = [];
  const composeFile = v.first('compose.yaml', 'compose.yml', 'docker-compose.yml', 'docker-compose.yaml');
  const compose = composeFile ? v.yaml(composeFile) : undefined;
  if (composeFile && compose?.services && typeof compose.services === 'object') {
    tools.push('docker-compose');
    evidence.push(ev(composeFile, 'compose services'));
    for (const [name, raw] of Object.entries(compose.services as Record<string, unknown>).sort(([a], [b]) =>
      a.localeCompare(b),
    )) {
      const s = (raw ?? {}) as Record<string, unknown>;
      const ctx =
        typeof s.build === 'string'
          ? s.build
          : typeof (s.build as { context?: unknown })?.context === 'string'
            ? (s.build as { context: string }).context
            : undefined;
      const dir = ctx ? posix(path.posix.normalize(ctx.replace(/^\.\//, '') || '.')) : undefined;
      services.push({
        name,
        ...(dir && !dir.startsWith('..') ? { dir } : {}),
        ...(typeof s.image === 'string' ? { image: s.image } : {}),
        ports: hostPorts(s.ports),
      });
    }
  }
  const seeds = [
    ...new Set([
      ...globs.filter((g) => !g.startsWith('!')).flatMap((g) => globDirs(v, g)),
      ...services.flatMap((s) => (s.dir && s.dir !== '.' ? [s.dir] : [])),
    ]),
  ].sort();
  return { tools, workspaces: globs, services, evidence, seeds };
}

const DB_IMAGES: [RegExp, string][] = [
  [/(^|\/)postgres|postgis/, 'postgres'],
  [/(^|\/)(mysql|mariadb)/, 'mysql'],
  [/(^|\/)mongo/, 'mongodb'],
  [/(^|\/)redis|valkey/, 'redis'],
  [/mssql|sqlserver/, 'sqlserver'],
];

/** Detects every stack under `root`. Reads files only; runs nothing. */
export function detectStacks(root: string, opts: DetectOptions = {}): DetectReport {
  const abs = path.resolve(root);
  if (!fs.existsSync(abs) || !fs.statSync(abs).isDirectory()) throw new Error(`${root} is not a folder`);
  const detectors = opts.detectors ?? DETECTORS.list();
  const maxDepth = opts.maxDepth ?? 4;
  const maxDirs = opts.maxDirs ?? 1500;
  const rootView = new DirView(abs, '.');
  const mono = readMonorepo(rootView);
  const notes: string[] = [];
  const stacks: Stack[] = [];
  const owned = new Set<string>();
  const seen = new Set<string>();
  const queue: { rel: string; depth: number; seed: boolean }[] = [
    { rel: '.', depth: 0, seed: true },
    ...mono.seeds.map((rel) => ({ rel, depth: rel.split('/').length, seed: true })),
  ];
  let visited = 0;
  while (queue.length) {
    const { rel, depth, seed } = queue.shift() as (typeof queue)[number];
    if (seen.has(rel) || [...owned].some((o) => rel === o || rel.startsWith(`${o}/`))) continue;
    seen.add(rel);
    if (++visited > maxDirs) {
      notes.push(`stopped after ${maxDirs} folders: point rwa detect at a sub-folder for the rest`);
      break;
    }
    const v = rel === '.' ? rootView : new DirView(abs, rel);
    const r = detectDir(v, detectors);
    stacks.push(...r.stacks);
    notes.push(...r.errors);
    for (const o of r.owns) owned.add(join(rel, o));
    if (depth >= maxDepth && !seed) continue;
    if (depth >= maxDepth + 2) continue;
    for (const e of v.list()) {
      if (!e.dir || e.name.startsWith('.') || SKIP.has(e.name) || NOT_PROJECTS.has(e.name)) continue;
      queue.push({ rel: join(rel, e.name), depth: depth + 1, seed: false });
    }
  }

  const isMono =
    mono.tools.some((t) => t !== 'docker-compose') || mono.services.filter((s) => s.dir).length > 1;
  let out = stacks;
  if (isMono) {
    const members = new Set(mono.seeds);
    // The workspace root's own package.json is glue, not a project.
    out = out.filter((s) => !(s.dir === '.' && (s.kind === 'library' || s.detector === 'node')));
    for (const s of out) if (s.kind === 'library' && members.has(s.dir)) s.kind = 'monorepo-part';
  }
  // Databases started by compose: give them to the backend built from the same folder, or to the only backend.
  const dbs = mono.services.flatMap((s) =>
    DB_IMAGES.filter(([re]) => s.image && re.test(s.image)).map(([, e]) => ({ e, s })),
  );
  if (dbs.length) {
    const backends = out.filter((s) => s.kind === 'backend' || s.platforms.includes('server'));
    for (const b of backends) {
      const built = mono.services.some((s) => s.dir === b.dir);
      if (!built && backends.length > 1) continue;
      const engines = new Set(b.database?.engines ?? []);
      const add = dbs.map((x) => x.e).filter((e) => !engines.has(e));
      if (!add.length) continue;
      b.database = { ...(b.database ?? {}), engines: [...engines, ...add] } as Stack['database'];
      b.evidence.push({
        file: posix(
          path.relative(
            path.join(abs, b.dir),
            path.join(
              abs,
              mono.evidence.find((x) => x.reason === 'compose services')?.file ?? 'compose.yaml',
            ),
          ),
        ),
        reason: `compose service image: ${[...new Set(dbs.map((x) => x.s.image))].join(', ')}`,
      });
    }
  }
  out.sort(
    (a, b) =>
      KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind) ||
      b.confidence - a.confidence ||
      a.dir.localeCompare(b.dir) ||
      a.detector.localeCompare(b.detector),
  );
  if (out.length === 0)
    notes.push(
      'nothing recognised: no package.json, pubspec.yaml, composer.json, Python manifest, Gemfile, go.mod, Cargo.toml, pom.xml, Gradle build, *.csproj or Xcode project found (or no known framework in them)',
    );
  const { seeds: _seeds, ...monorepo } = mono;
  return {
    schema: DETECT_SCHEMA,
    name: path.basename(abs),
    stacks: out,
    ...(isMono || mono.tools.length ? { monorepo } : {}),
    notes,
    detectors: { builtin: detectors.length, external: [] },
  };
}
