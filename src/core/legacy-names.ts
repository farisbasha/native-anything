import fs from 'node:fs';
import path from 'node:path';
import { debug } from './util/log.js';

/**
 * Read-only compatibility with the names this project used before it was called rewrite-anything.
 *
 * This file (and its test) is the only place in the repo allowed to spell them: `test/old-name-guard.test.ts`
 * fails on any other tracked file that does. Nothing here writes an old name or prints one, except a single
 * debug-level note (`RWA_DEBUG=1`) the first time an old name is used.
 *
 * Read: the old config file name, the old app-mode work folder and the old environment variable prefix.
 * Also sent: the old route key next to `RwaRoute` (apps ported earlier read it) and the old seed variables next
 * to the `RWA_*` ones (seed scripts written earlier read them).
 */
const OLD = ['native', 'any'] as const;

/** Old config file name; found by `findConfig` after `rewrite-anything.config.json`. */
export const LEGACY_CONFIG_FILE = `${OLD.join('')}.config.json`;
/** Old app-mode work folder. */
export const LEGACY_WORK_DIR = `.${OLD.join('')}`;
/** Old route key (iOS launch argument, Android intent extra). */
export const LEGACY_ROUTE_KEY = `${OLD.map((w) => w[0].toUpperCase() + w.slice(1)).join('')}Route`;
/** Matches the old name in any spelling (docs check). */
export const LEGACY_NAME_RE = new RegExp(`${OLD[0]}.?${OLD[1]}`, 'i');
const LEGACY_ENV_PREFIX = `${OLD.join('').toUpperCase()}_`;

let noted = false;
function note(): void {
  if (noted) return;
  noted = true;
  debug('a pre-rename name was used (config file, work folder, env variable or route key); it still works');
}

/** `RWA_<name>`, else the old-prefix variable of the same name. */
export function envVar(name: string, env: NodeJS.ProcessEnv = process.env): string | undefined {
  const v = env[`RWA_${name}`];
  if (v) return v;
  const old = env[`${LEGACY_ENV_PREFIX}${name}`];
  if (old) note();
  return old || undefined;
}

/** Adds the old-prefix copy of every `RWA_*` entry, for seed scripts written before the rename. */
export function withLegacyEnv(vars: Record<string, string>): Record<string, string> {
  const out = { ...vars };
  for (const [k, v] of Object.entries(vars))
    if (k.startsWith('RWA_')) out[`${LEGACY_ENV_PREFIX}${k.slice(4)}`] = v;
  return out;
}

/** The legacy config file in `dir`, if there is one (the caller checks the new name first). */
export function legacyConfigIn(dir: string): string | null {
  const f = path.join(dir, LEGACY_CONFIG_FILE);
  if (!fs.existsSync(f)) return null;
  note();
  return f;
}

/**
 * The app-mode work folder for a config in `root`: `.rewrite-anything`, unless only the old folder holds app-mode
 * results (`ref/` or `runs/`), in which case that folder keeps being used so earlier captures are not lost.
 */
export function defaultWorkDir(root: string): string {
  const fresh = path.join(root, '.rewrite-anything');
  const old = path.join(root, LEGACY_WORK_DIR);
  const hasRuns = (d: string) => ['ref', 'runs'].some((s) => fs.existsSync(path.join(d, s)));
  if (!hasRuns(fresh) && hasRuns(old)) {
    note();
    return old;
  }
  return fresh;
}

/** Route arguments: `RwaRoute` first, then the old key with the same value. */
export function routeKeys(): readonly string[] {
  return ['RwaRoute', LEGACY_ROUTE_KEY];
}
