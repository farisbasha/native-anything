import { spawnSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

import { canonical, sha256 } from './journal.js';
import { HARNESS_DIR } from './layout.js';
import { globToRegExp } from './routes.js';

/** Folders never part of a fingerprint: dependencies, build output, caches, rwa's own work folder. */
export const SKIP_DIRS = new Set([
  '.git',
  'node_modules',
  'dist',
  'build',
  '.build',
  'out',
  '.next',
  '.nuxt',
  '.expo',
  '.gradle',
  '.idea',
  '.vscode',
  'Pods',
  'DerivedData',
  'target',
  '__pycache__',
  '.venv',
  'venv',
  '.pytest_cache',
  '.turbo',
  'coverage',
  'vendor',
  HARNESS_DIR,
]);

/** Files under `dir` (posix, relative to `root`): git's tracked and untracked-not-ignored files, else a walk. */
export function listFiles(root: string, dir: string): string[] {
  const abs = path.resolve(root, dir);
  if (!fs.existsSync(abs)) return [];
  if (fs.statSync(abs).isFile()) return [path.relative(root, abs).split(path.sep).join('/')];
  const git = spawnSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', '.'], {
    cwd: abs,
    encoding: 'utf8',
    maxBuffer: 256 * 1024 * 1024,
  });
  let rels: string[];
  if (git.status === 0) {
    rels = git.stdout
      .split('\0')
      .filter(Boolean)
      .filter((f) => !f.split('/').some((seg) => SKIP_DIRS.has(seg)))
      .filter((f) => fs.existsSync(path.join(abs, f)));
  } else {
    rels = [];
    const walk = (d: string, rel: string) => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        if (e.isDirectory()) {
          if (!SKIP_DIRS.has(e.name)) walk(path.join(d, e.name), rel ? `${rel}/${e.name}` : e.name);
        } else if (e.isFile()) rels.push(rel ? `${rel}/${e.name}` : e.name);
      }
    };
    walk(abs, '');
  }
  const prefix = path.relative(root, abs).split(path.sep).join('/');
  return rels.map((f) => (prefix ? `${prefix}/${f}` : f)).sort();
}

/** sha256 over the sorted (path, content hash) pairs. */
export function hashFiles(root: string, files: string[]): string {
  const h = crypto.createHash('sha256');
  for (const f of [...new Set(files)].sort()) {
    h.update(f);
    h.update('\0');
    h.update(
      crypto
        .createHash('sha256')
        .update(fs.readFileSync(path.join(root, f)))
        .digest(),
    );
  }
  return `sha256:${h.digest('hex')}`;
}

/** Original fingerprint over its folders. A change means `original-changed`: prove refuses. */
export function originalFingerprint(root: string, dirs: string[]): string {
  return hashFiles(
    root,
    dirs.flatMap((d) => listFiles(root, d)),
  );
}

/** Files of the port that match any of the root-relative globs. */
export function filesMatching(root: string, portDir: string, globs: string[], all?: string[]): string[] {
  if (globs.length === 0) return [];
  const res = globs.map(globToRegExp);
  return (all ?? listFiles(root, portDir)).filter((f) => res.some((r) => r.test(f)));
}

/** Keys of a judge config that run or build the two sides; they are not part of what the judge decides. */
export const RIG_KEYS = new Set([
  'title',
  'original',
  'native',
  'old',
  'new',
  'outDir',
  'seed',
  'build',
  'start',
]);

/**
 * The part of a judge config the lock covers: everything but the rig keys, with the content digest of every corpus
 * or fixture file it names (a `file` key pointing at an existing file), so editing an imported corpus counts too.
 */
export function judgeView(config: Record<string, unknown>, configDir: string): Record<string, unknown> {
  const files: Record<string, string> = {};
  const scan = (v: unknown) => {
    if (Array.isArray(v)) v.forEach(scan);
    else if (v && typeof v === 'object')
      for (const [k, x] of Object.entries(v as Record<string, unknown>)) {
        if ((k === 'file' || k === 'spec' || k === 'collection') && typeof x === 'string') {
          const f = path.resolve(configDir, x);
          if (fs.existsSync(f) && fs.statSync(f).isFile()) files[x] = sha256(fs.readFileSync(f));
        } else scan(x);
      }
  };
  const view = Object.fromEntries(Object.entries(config).filter(([k]) => !RIG_KEYS.has(k)));
  scan(view);
  return Object.keys(files).length ? { ...view, $files: files } : view;
}

export function judgeFingerprint(view: Record<string, unknown>): string {
  return sha256(canonical(view));
}
