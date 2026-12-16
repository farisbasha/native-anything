import { ev, filesMatching, portsIn, routesFrom } from '../lib.js';
import type { DatabaseInfo, DetectorMatch } from '../types.js';
import type { DirView } from '../view.js';

/** Cargo.toml `[dependencies]` names to version (inline tables included). Internal. */
export function cargoDeps(v: DirView): Record<string, string> | undefined {
  const t = v.text('Cargo.toml');
  if (!t) return undefined;
  const out: Record<string, string> = {};
  let inDeps = false;
  for (const line of t.split('\n')) {
    const sec = /^\s*\[([^\]]+)\]/.exec(line);
    if (sec) {
      inDeps = /(^|\.)(dev-)?dependencies$/.test(sec[1].trim());
      continue;
    }
    if (!inDeps) continue;
    const m = /^\s*([\w-]+)\s*=\s*(?:"([^"]*)"|\{[^}]*version\s*=\s*"([^"]*)"[^}]*\}|\{.*)/.exec(line);
    if (m) out[m[1]] = m[2] ?? m[3] ?? '';
  }
  return out;
}

export function rustMatch(v: DirView, crate: string, routeRe: RegExp): DetectorMatch | undefined {
  const deps = cargoDeps(v);
  if (!deps || deps[crate] === undefined) return undefined;
  const t = v.text('Cargo.toml') ?? '';
  const main = v.exists('src/main.rs') ? 'src/main.rs' : undefined;
  const routes = filesMatching(v, ['.rs'], routeRe, 12, 'src');
  const ports = portsIn(main ? v.text(main) : undefined);
  const engines = new Set<string>();
  const sqlx = /sqlx\s*=\s*\{[^}]*features\s*=\s*\[([^\]]*)\]/.exec(t)?.[1] ?? '';
  for (const [k, e] of [
    ['postgres', 'postgres'],
    ['mysql', 'mysql'],
    ['sqlite', 'sqlite'],
  ] as const)
    if (
      sqlx.includes(k) ||
      deps[`tokio-${k}`] !== undefined ||
      (deps.diesel !== undefined && /diesel[^\n]*features[^\n]*/.exec(t)?.[0].includes(k))
    )
      engines.add(e);
  if (deps.mongodb !== undefined) engines.add('mongodb');
  const orm =
    deps['sea-orm'] !== undefined
      ? 'SeaORM'
      : deps.diesel !== undefined
        ? 'Diesel'
        : deps.sqlx !== undefined
          ? 'sqlx'
          : undefined;
  const database: DatabaseInfo | undefined =
    engines.size || orm ? { engines: [...engines], ...(orm ? { orm } : {}) } : undefined;
  return {
    language: 'Rust',
    version: deps[crate] || undefined,
    kind: 'backend',
    platforms: ['server'],
    entrypoints: main ? [main] : [],
    routes: routesFrom(v, routes),
    commands: { build: 'cargo build --release', run: 'cargo run --release', test: 'cargo test' },
    ports: ports.length ? ports.slice(0, 2) : [8080],
    database,
    auth: deps.jsonwebtoken !== undefined ? ['jwt'] : [],
    packageManager: 'cargo',
    features: [/edition\s*=\s*"(\d+)"/.exec(t)?.[1]]
      .filter((x): x is string => !!x)
      .map((e) => `edition ${e}`),
    confidence: main ? 0.95 : 0.86,
    evidence: [ev('Cargo.toml', `dependency ${crate}`), ...(main ? [ev(main, 'binary entry point')] : [])],
  };
}
