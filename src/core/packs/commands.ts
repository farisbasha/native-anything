import fs from 'node:fs';
import path from 'node:path';

import { c } from '../util/log.js';
import { type CheckOptions, checkPack, type PackCheckResult } from './check.js';
import { findPacksRoot, listPackDirs } from './manifest.js';

export interface PackFlags {
  all?: boolean;
  strict?: boolean;
  json?: boolean;
}

/** Folders to check: the given path, or every pack under the repo root (`--all`, or no path outside a pack). */
export function resolveTargets(arg: string | undefined, flags: PackFlags, cwd = process.cwd()): string[] {
  if (arg && !flags.all) {
    const p = path.resolve(cwd, arg);
    // a path to the repo root or to packs/ checks everything in it
    if (!fs.existsSync(path.join(p, 'pack.yaml'))) {
      const root = fs.existsSync(path.join(p, 'packs'))
        ? p
        : path.basename(p) === 'packs'
          ? path.dirname(p)
          : undefined;
      if (root) return listPackDirs(root);
    }
    return [p];
  }
  if (!arg && !flags.all && fs.existsSync(path.join(cwd, 'pack.yaml'))) return [cwd];
  const root = findPacksRoot(arg ? path.resolve(cwd, arg) : cwd);
  if (!root) throw new Error('no packs/ folder found: run from the repository root or pass a pack path');
  return listPackDirs(root);
}

export function formatResult(r: PackCheckResult, cwd = process.cwd()): string {
  const name = r.id ?? path.relative(cwd, r.dir) ?? r.dir;
  const status = r.effective
    ? r.effective === r.declared
      ? r.effective
      : `${r.effective} (declared ${r.declared})`
    : 'invalid';
  const errs = r.findings.filter((f) => f.level === 'error').length;
  const warns = r.findings.length - errs;
  const head = `${r.ok ? c.green('ok  ') : c.red('FAIL')} ${c.bold(name)}  ${status}  ${errs} error(s), ${warns} warning(s)`;
  const lines = r.findings.map(
    (f) =>
      `  ${f.level === 'error' ? c.red('error') : c.yellow('warn ')} ${f.file ? `${f.file}: ` : ''}${f.message}`,
  );
  return [head, ...lines].join('\n');
}

/** `rwa pack check [path|--all]`. Exit 1 on any error; with --strict also on warnings (including demotion). */
export function packCheck(arg: string | undefined, flags: PackFlags, opts: CheckOptions = {}): number {
  const targets = resolveTargets(arg, flags);
  if (targets.length === 0) throw new Error('no packs found');
  const results = targets.map((t) => checkPack(t, opts));
  const failed = results.some((r) => !r.ok || (flags.strict && r.findings.length > 0));
  if (flags.json) {
    const slim = results.map(({ manifest: _m, ...r }) => ({
      ...r,
      dir: path.relative(process.cwd(), r.dir) || '.',
    }));
    console.log(JSON.stringify({ ok: !failed, packs: slim }, null, 2));
  } else {
    console.log(results.map((r) => formatResult(r)).join('\n\n'));
    console.log(
      `\n${results.length} pack(s) checked: ${failed ? c.red('problems found') : c.green('all good')}`,
    );
  }
  return failed ? 1 : 0;
}

export function packCommand(rest: string[], flags: PackFlags): number {
  const [sub, ...args] = rest;
  switch (sub) {
    case 'check':
      return packCheck(args[0], flags);
    default:
      throw new Error('usage: rwa pack check [path|--all] [--strict] [--json]');
  }
}
