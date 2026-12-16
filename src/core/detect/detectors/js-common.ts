import {
  depFacts,
  ev,
  jsCommands,
  jsLanguage,
  jsPackageManager,
  mergeDb,
  portsOr,
  prismaFacts,
} from '../lib.js';
import type { Commands, DetectorMatch, Evidence, RoutesInfo, StackKind } from '../types.js';
import { cleanVersion, type DirView } from '../view.js';

/** The common part of every JavaScript / TypeScript detector. Internal. */
export interface JsSpec {
  /** The dependency that identifies the framework (first one present wins). */
  deps: string[];
  /** Version is read from this dependency (default: the first of `deps` present). */
  versionOf?: string;
  kind?: StackKind;
  platforms?: string[];
  entrypoints?: string[];
  routes?: RoutesInfo;
  /** Files to read port numbers from, in addition to package.json scripts. */
  portFiles?: string[];
  defaultPort?: number;
  commands?: Partial<Commands>;
  features?: string[];
  /** Extra evidence (config files found...). Each one raises the confidence a little. */
  extra?: Evidence[];
  owns?: string[];
}

/** Which of `names` is a dependency of the folder's package.json. */
export function jsDep(v: DirView, ...names: string[]): string | undefined {
  const deps = v.pkg()?.deps ?? {};
  return names.find((n) => typeof deps[n] === 'string');
}

export function jsMatch(v: DirView, spec: JsSpec): DetectorMatch | undefined {
  const pkg = v.pkg();
  if (!pkg) return undefined;
  const hit = spec.deps.find((n) => typeof pkg.deps[n] === 'string');
  if (!hit) return undefined;
  const names = Object.keys(pkg.deps).sort();
  const facts = depFacts(names, 'package.json');
  const prisma = jsDep(v, 'prisma', '@prisma/client') ? prismaFacts(v) : { evidence: [] };
  const scripts = Object.values(pkg.scripts).join('\n');
  const extra = spec.extra ?? [];
  const entry = (spec.entrypoints ?? []).filter((f) => v.exists(f));
  // A package that only peer- or dev-depends on the framework and has no app entry is a library for it
  // (a React Native module, a React component kit), not an app.
  const peer = typeof (pkg.json.peerDependencies as Record<string, unknown> | undefined)?.[hit] === 'string';
  const library =
    spec.kind !== 'library' &&
    (v.exists('expo-module.config.json') || (!pkg.runtimeDeps[hit] && (peer || entry.length === 0)));
  const confidence =
    Math.min(0.99, 0.85 + 0.04 * extra.length + (entry.length ? 0.05 : 0)) - (library ? 0.1 : 0);
  const features = [...(spec.features ?? []), ...(library ? ['library'] : [])];
  if (jsLanguage(v) === 'TypeScript') features.push('typescript');
  return {
    language: jsLanguage(v),
    version: cleanVersion(pkg.deps[spec.versionOf ?? hit] ?? pkg.deps[hit]),
    kind: library ? 'library' : spec.kind,
    platforms: spec.platforms,
    entrypoints: entry,
    routes: spec.routes,
    commands: jsCommands(v, spec.commands),
    ports: portsOr(v, [...(spec.portFiles ?? []), ...entry], spec.defaultPort, [scripts]),
    database: mergeDb(prisma.database, facts.database),
    auth: facts.auth,
    packageManager: jsPackageManager(v),
    features,
    confidence: Number(confidence.toFixed(2)),
    evidence: [
      ev(
        'package.json',
        `${pkg.runtimeDeps[hit] ? 'dependency' : peer ? 'peer dependency' : 'dev dependency'} ${hit}`,
      ),
      ...(library
        ? [
            ev(
              v.exists('expo-module.config.json') ? 'expo-module.config.json' : 'package.json',
              'no app entry: a library for the framework',
            ),
          ]
        : []),
      ...extra,
      ...prisma.evidence,
      ...facts.evidence,
    ],
    owns: spec.owns,
  };
}

/** Files that exist, as evidence with a reason. */
export function found(v: DirView, reason: string, ...files: string[]): Evidence[] {
  const f = files.find((x) => v.exists(x));
  return f ? [ev(f, reason)] : [];
}
