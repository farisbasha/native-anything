import { depFacts, ev, filesMatching, mergeDb, portsIn, routesFrom } from '../lib.js';
import type { DetectorMatch } from '../types.js';
import type { DirView } from '../view.js';

/** go.mod: module path, Go version and required modules. Internal. */
export function goMod(
  v: DirView,
): { module?: string; go?: string; requires: Record<string, string> } | undefined {
  const t = v.text('go.mod');
  if (!t) return undefined;
  const requires: Record<string, string> = {};
  const body = t.replace(/\/\/.*$/gm, '');
  for (const m of body.matchAll(/^\s*(?:require\s+)?([\w.-]+\.[\w./-]+)\s+(v[\w.+-]+)/gm))
    requires[m[1]] = m[2];
  return { module: /^module\s+(\S+)/m.exec(t)?.[1], go: /^go\s+([\d.]+)/m.exec(t)?.[1], requires };
}

/** Requirement whose path starts with `prefix` (major versions live in the path: `/v2`, `/v4`). */
export function goRequire(v: DirView, prefix: string): [string, string] | undefined {
  const mod = goMod(v);
  return mod
    ? Object.entries(mod.requires).find(([k]) => k === prefix || k.startsWith(`${prefix}/`))
    : undefined;
}

export function goMatch(v: DirView, prefix: string, routeRe: RegExp): DetectorMatch | undefined {
  const mod = goMod(v);
  const dep = goRequire(v, prefix);
  if (!mod || !dep) return undefined;
  const mains = [
    ...(v.exists('main.go') ? ['main.go'] : []),
    ...v
      .list('cmd')
      .filter((e) => e.dir)
      .map((e) => `cmd/${e.name}/main.go`)
      .filter((f) => v.exists(f)),
  ];
  const routes = filesMatching(v, ['.go'], routeRe, 12);
  const ports = portsIn(...mains.map((f) => v.text(f)), ...routes.slice(0, 4).map((f) => v.text(f)));
  const names = Object.keys(mod.requires).map((k) => k.replace(/\/v\d+$/, ''));
  const facts = depFacts([...names, ...Object.keys(mod.requires)], 'go.mod');
  const main = mains[0];
  const runTarget = !main || main === 'main.go' ? '.' : `./${main.replace(/\/main\.go$/, '')}`;
  return {
    language: 'Go',
    version: dep[1].replace(/^v/, ''),
    kind: 'backend',
    platforms: ['server'],
    entrypoints: mains.slice(0, 2),
    routes: routesFrom(v, routes),
    commands: {
      install: 'go mod download',
      build: 'go build ./...',
      run: `go run ${runTarget}`,
      test: 'go test ./...',
    },
    ports: ports.length ? ports.slice(0, 2) : [8080],
    database: mergeDb(facts.database),
    auth: facts.auth,
    packageManager: 'go',
    features: mod.go ? [`go ${mod.go}`] : [],
    confidence: main ? 0.95 : 0.86,
    evidence: [
      ev('go.mod', `requires ${dep[0]}`),
      ...(main ? [ev(main, 'main package')] : []),
      ...facts.evidence,
    ],
  };
}
