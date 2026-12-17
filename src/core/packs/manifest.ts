import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';

import type { Surface } from '../ledger/ledger.js';
import { validateAgainst } from '../schema/validate.js';

export type PackStatus = 'experimental' | 'verified' | 'stable';
export type PackMode = 'app' | 'api' | 'lib';

export interface PackSide {
  framework: string;
  platform?: string;
  tested_versions: string[];
}

export interface PackManifest {
  schema_version: 0;
  id: string;
  title: string;
  /** The pack's own version (semver), pinned by a migration with its rules. */
  version?: string;
  mode: PackMode;
  from: PackSide;
  to: PackSide;
  profiles?: string[];
  driver?: string;
  comparator?: string;
  /**
   * The surfaces the pack claims (ios, android, web, api); `verified` needs the newest proof of every one of them to pass, for every
   * application. Default: `declaredSurfaces`. `platforms:` is the older name of the same list and still works.
   */
  surfaces?: ('ios' | 'android' | 'web' | 'api')[];
  platforms?: ('ios' | 'android' | 'web' | 'api')[];
  /**
   * Ledger entries recorded under another application name that are this pack's application `value` (`""` = the first one),
   * for example `{ saas-starter: "" }` after a proof named its first application by mistake. Accepted only when the entry's
   * original (repository and pinned commit, recorded or read at its judge commit) equals that application's newest entry's; otherwise
   * `rwa pack check` reports an error. Entries are never edited (docs/proof-ledger.md, "Application aliases").
   */
  applicationAliases?: Record<string, string>;
  /** Ignored: status is computed from the proof ledger. Kept so v0 manifests that still carry it load. */
  status?: PackStatus;
  maintainers: string[];
  targets_schema?: { proof_report?: number };
  entry?: { skill?: string; agents_snippet?: string; poster?: string };
  examples: { licence: string; source: string };
  commands?: { run: string; purpose: string }[];
  /** `report` and `board` link the committed showcase run. `reproduced_in_ci` and `ci_run` are ignored (the ledger decides). */
  proof?: { report?: string; board?: string; reproduced_in_ci?: boolean; ci_run?: string };
  /** Rule files (default: mappings/ and checklists/). */
  rules?: { files?: string[] };
  /** Harness eval tasks that measure the pack's rules. */
  evals?: string[];
}

export const PACK_SCHEMA_ID = 'rewrite-anything/pack@0';

export function loadPackSchema(): object {
  return JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '../schema/pack.v0.json'), 'utf8'));
}

export type ManifestResult = { ok: true; manifest: PackManifest } | { ok: false; errors: string[] };

/** Key names used before 0.3.0-alpha.3, read as their new names (packs written earlier keep validating). */
function renameLegacyKeys(doc: Record<string, unknown>): void {
  const t = doc.targets_schema as Record<string, unknown> | undefined;
  const old = 'parity_report';
  if (t && typeof t === 'object' && old in t && !('proof_report' in t)) {
    t.proof_report = t[old];
    delete t[old];
  }
}

/** Parses pack.yaml text and validates it against pack.v0.json. Never throws. */
export function parseManifest(text: string): ManifestResult {
  let doc: unknown;
  try {
    doc = YAML.parse(text);
  } catch (e) {
    return { ok: false, errors: [`pack.yaml is not valid YAML: ${(e as Error).message.split('\n')[0]}`] };
  }
  if (!doc || typeof doc !== 'object' || Array.isArray(doc))
    return { ok: false, errors: ['pack.yaml must hold a mapping at the top level'] };
  renameLegacyKeys(doc as Record<string, unknown>);
  const errors = validateAgainst(doc, loadPackSchema());
  return errors.length ? { ok: false, errors } : { ok: true, manifest: doc as PackManifest };
}

/** Folder that relative paths in a pack must stay inside: the nearest ancestor with .git or package.json. */
export function boundaryRoot(packDir: string): string {
  for (let d = path.resolve(packDir, '..'); ; d = path.dirname(d)) {
    if (fs.existsSync(path.join(d, '.git')) || fs.existsSync(path.join(d, 'package.json'))) return d;
    if (path.dirname(d) === d) return path.resolve(packDir, '..');
  }
}

/** The repository root for `--all`: nearest ancestor of `from` that has a packs/ folder. */
export function findPacksRoot(from: string): string | undefined {
  for (let d = path.resolve(from); ; d = path.dirname(d)) {
    if (fs.existsSync(path.join(d, 'packs')) && fs.statSync(path.join(d, 'packs')).isDirectory()) return d;
    if (path.dirname(d) === d) return undefined;
  }
}

export function listPackDirs(root: string): string[] {
  const dir = path.join(root, 'packs');
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((e) => e.isDirectory() && !e.name.startsWith('.'))
    .map((e) => path.join(dir, e.name))
    .sort();
}

/**
 * The surfaces a pack claims: its own `surfaces:` (or the older `platforms:`; both together are one list), else the natural ones
 * of its kind: an API pack `api`; an app pack by its target (swiftui: ios; jetpack-compose: android; flutter and expo: ios and
 * android; a web target: web). A full-stack pack that is proven by the web proof and the API proof lists both: `[web, api]`.
 * Empty for a library pack and for an app pack whose target is not known (`rwa pack check --strict` asks it to declare them).
 */
export function declaredSurfaces(m: PackManifest): Surface[] {
  const own = [...new Set([...(m.surfaces ?? []), ...(m.platforms ?? [])])];
  if (own.length) return own;
  if (m.mode === 'api') return ['api'];
  if (m.mode !== 'app') return [];
  const f = m.to.framework;
  if (m.to.platform === 'web') return ['web'];
  if (f === 'swiftui') return ['ios'];
  if (f === 'jetpack-compose') return ['android'];
  if (f === 'flutter' || f === 'expo' || f === 'react-native-expo') return ['ios', 'android'];
  return m.to.platform === 'ios' || m.to.platform === 'android' ? [m.to.platform] : [];
}
