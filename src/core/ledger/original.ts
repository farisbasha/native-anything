import { spawnSync } from 'node:child_process';
import path from 'node:path';

import { entrySurface, type LedgerEntry, type OriginalRef, originalProblems } from './ledger.js';

/** The repository URL as the meta scripts record it: no trailing `.git` or `/`, so the same original compares equal. */
export const repoUrl = (u: string): string =>
  u
    .trim()
    .replace(/\.git$/, '')
    .replace(/\/+$/, '');

export interface DerivedOriginal {
  original?: OriginalRef;
  /** Why it could not be read; the alias then fails closed with this reason. */
  error?: string;
}

const SHA = /^[0-9a-f]{40}$/;

/**
 * The original an entry ran against, read from git at the entry's recorded judge commit (attested, on main): the same files
 * that run used. An API proof's `pins.env` (OLD_REPO, OLD_SHA); a web proof's `original` in web-proof.json, else the one
 * 40-character commit in its build-original script with the repository of a `REPO=` line or of the `pins.env` the script
 * names (whose OLD_SHA must be that commit). For entries recorded before `original` existed. Never guesses: anything
 * missing or ambiguous is an error. A judge commit missing from a shallow clone is fetched once from origin.
 */
export function originalAtJudge(root: string, e: LedgerEntry): DerivedOriginal {
  const sha = e.meta.judge?.sha ?? '';
  if (!SHA.test(sha)) return { error: `the entry's judge commit "${sha}" is not a full commit` };
  const git = (...a: string[]) => spawnSync('git', a, { cwd: root, encoding: 'utf8', timeout: 60_000 });
  if (git('cat-file', '-e', `${sha}^{commit}`).status !== 0) {
    git('fetch', '--quiet', '--depth=1', 'origin', sha);
    if (git('cat-file', '-e', `${sha}^{commit}`).status !== 0)
      return {
        error: `the judge commit ${sha.slice(0, 12)} is not available in this checkout (git fetch failed)`,
      };
  }
  const show = (p: string): string | undefined => {
    const r = git('show', `${sha}:${p}`);
    return r.status === 0 ? r.stdout : undefined;
  };
  const dirs = (p: string): string[] => {
    const r = git('ls-tree', '-d', '--name-only', `${sha}:${p}`);
    return r.status === 0 ? r.stdout.split('\n').filter(Boolean) : [];
  };
  const json = (p: string): Record<string, unknown> | undefined => {
    const t = show(p);
    try {
      return t === undefined ? undefined : (JSON.parse(t) as Record<string, unknown>);
    } catch {
      return undefined;
    }
  };
  const pins = (p: string): { repo?: string; sha?: string } => {
    const v: Record<string, string> = {};
    for (const line of (show(p) ?? '').split('\n')) {
      const m = /^\s*([A-Z_]+)=([^#\s]*)/.exec(line);
      if (m) v[m[1]] = m[2];
    }
    return { repo: v.OLD_REPO, sha: v.OLD_SHA };
  };
  const done = (o: { repo?: string; sha?: string }, where: string): DerivedOriginal => {
    const original = { repo: repoUrl(o.repo ?? ''), sha: o.sha ?? '' };
    const bad = originalProblems(original);
    return bad.length ? { error: `${where} at ${sha.slice(0, 12)}: ${bad.join('; ')}` } : { original };
  };
  const pack = e.meta.pack;
  const at = `judge commit ${sha.slice(0, 12)}`;

  if (entrySurface(e) === 'api' || e.meta.mode === 'api') {
    const found = dirs('examples').filter((d) => {
      const p = json(`examples/${d}/proof.json`);
      return p && (p.pack ?? p.id) === pack;
    });
    if (found.length !== 1)
      return {
        error: `${found.length} API proof folders of ${pack} at ${at}; exactly one is needed to read its pins`,
      };
    return done(pins(`examples/${found[0]}/pins.env`), `examples/${found[0]}/pins.env`);
  }
  if (entrySurface(e) === 'web' || e.meta.mode === 'web') {
    const base = `packs/${pack}/examples`;
    const app = e.meta.app ?? '';
    const found = dirs(base).filter((d) => {
      const p = json(`${base}/${d}/web-proof.json`);
      return p && p.pack === pack && ((p.app as string | undefined) ?? '') === app;
    });
    if (found.length !== 1)
      return {
        error: `${found.length} web proof folders of ${pack}${app ? ` named "${app}"` : ''} at ${at}; exactly one is needed`,
      };
    const dir = `${base}/${found[0]}`;
    const wp = json(`${dir}/web-proof.json`) as {
      original?: { repo?: string; sha?: string };
      buildOriginal?: string;
    };
    if (wp.original) return done(wp.original, `${dir}/web-proof.json`);
    const script = wp.buildOriginal ? show(`${dir}/${wp.buildOriginal}`) : undefined;
    if (script === undefined) return { error: `${dir}: no build-original script at ${at}` };
    const shas = [...new Set(script.match(/\b[0-9a-f]{40}\b/g) ?? [])];
    if (shas.length !== 1)
      return {
        error: `${dir}/${wp.buildOriginal} names ${shas.length} commits at ${at}; exactly one is needed`,
      };
    const repoLine = /^\s*REPO=["']?(https:\/\/[^\s"']+)/m.exec(script)?.[1];
    if (repoLine) return done({ repo: repoLine, sha: shas[0] }, `${dir}/${wp.buildOriginal}`);
    // a path relative to the proof folder: `../../x/pins.env` (after any `$here/`), else a pins.env next to the script
    const pinsRef =
      /(\.\.\/[\w./-]*pins\.env)/.exec(script)?.[1] ??
      (/(^|[\s"'=])pins\.env\b/.test(script) ? 'pins.env' : undefined);
    if (!pinsRef)
      return {
        error: `${dir}/${wp.buildOriginal} names no repository (no REPO= line, no pins.env) at ${at}`,
      };
    const pinsPath = path.posix.normalize(path.posix.join(dir, pinsRef));
    const p = pins(pinsPath);
    if (p.sha !== shas[0])
      return {
        error: `${pinsPath} pins ${p.sha ?? 'nothing'}, but ${wp.buildOriginal} builds ${shas[0]} (at ${at})`,
      };
    return done(p, pinsPath);
  }
  return { error: `the entry is neither an API nor a web proof, so its original cannot be read at ${at}` };
}
