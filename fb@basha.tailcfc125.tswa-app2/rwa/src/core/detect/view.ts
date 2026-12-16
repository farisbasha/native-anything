import fs from 'node:fs';
import path from 'node:path';

import { parse as parseYaml } from 'yaml';

/** Folders never looked into: dependencies, build output, caches, virtualenvs, VCS. */
export const SKIP = new Set([
  'node_modules',
  'vendor',
  '.git',
  '.hg',
  '.svn',
  'build',
  'dist',
  'out',
  'Pods',
  'DerivedData',
  '.next',
  '.nuxt',
  '.output',
  '.svelte-kit',
  '.expo',
  '.dart_tool',
  '.gradle',
  '.idea',
  '.vscode',
  'venv',
  '.venv',
  '__pycache__',
  '.tox',
  'coverage',
  'target',
  'bin',
  'obj',
  'tmp',
  '.turbo',
  '.cache',
]);

const MAX_FILE = 1_000_000;

/**
 * Read-only access to one folder of the scanned tree. Every read is bounded (1 MB a file), never follows a symbolic
 * link out of the scanned root, and is cached. Detectors get one of these per candidate folder.
 */
export class DirView {
  private cache = new Map<string, unknown>();
  private rootReal?: string;
  readonly abs: string;

  constructor(
    /** Absolute, resolved root of the scan. */
    readonly root: string,
    /** Posix path of this folder relative to the root ('.' for the root). */
    readonly rel: string,
  ) {
    this.abs = rel === '.' ? root : path.join(root, ...rel.split('/'));
  }

  private memo<T>(key: string, f: () => T): T {
    if (!this.cache.has(key)) this.cache.set(key, f());
    return this.cache.get(key) as T;
  }

  /** Absolute path of `f` if it stays inside the root (symbolic links resolved), else undefined. */
  private safe(f: string): string | undefined {
    const p = path.join(this.abs, ...f.split('/'));
    try {
      const real = fs.realpathSync(p);
      this.rootReal ??= fs.realpathSync(this.root);
      const rootReal = this.rootReal;
      if (real !== rootReal && !real.startsWith(rootReal + path.sep)) return undefined;
      return real;
    } catch {
      return undefined;
    }
  }

  exists(f: string): boolean {
    return this.safe(f) !== undefined;
  }

  isDir(f: string): boolean {
    const p = this.safe(f);
    try {
      return !!p && fs.statSync(p).isDirectory();
    } catch {
      return false;
    }
  }

  text(f: string): string | undefined {
    return this.memo(`t:${f}`, () => {
      const p = this.safe(f);
      if (!p) return undefined;
      try {
        const st = fs.statSync(p);
        if (!st.isFile() || st.size > MAX_FILE) return undefined;
        return fs.readFileSync(p, 'utf8');
      } catch {
        return undefined;
      }
    });
  }

  json(f: string): Record<string, unknown> | undefined {
    return this.memo(`j:${f}`, () => {
      const t = this.text(f);
      if (!t) return undefined;
      try {
        const j = JSON.parse(t.replace(/^﻿/, ''));
        return j && typeof j === 'object' && !Array.isArray(j) ? (j as Record<string, unknown>) : undefined;
      } catch {
        return undefined;
      }
    });
  }

  yaml(f: string): Record<string, unknown> | undefined {
    return this.memo(`y:${f}`, () => {
      const t = this.text(f);
      if (!t) return undefined;
      try {
        const j = parseYaml(t, { maxAliasCount: 50 });
        return j && typeof j === 'object' && !Array.isArray(j) ? (j as Record<string, unknown>) : undefined;
      } catch {
        return undefined;
      }
    });
  }

  /** Entries of a sub-folder (names), sorted; [] when missing. Symbolic links are left out. */
  list(sub = '.'): { name: string; dir: boolean }[] {
    return this.memo(`l:${sub}`, () => {
      const p = sub === '.' ? this.abs : this.safe(sub);
      if (!p) return [];
      try {
        return fs
          .readdirSync(p, { withFileTypes: true })
          .filter((e) => !e.isSymbolicLink())
          .map((e) => ({ name: e.name, dir: e.isDirectory() }))
          .sort((a, b) => a.name.localeCompare(b.name));
      } catch {
        return [];
      }
    });
  }

  /** First existing file among `names`. */
  first(...names: string[]): string | undefined {
    return names.find((n) => this.exists(n));
  }

  /** Files of this folder whose name matches `re` (no recursion). */
  match(re: RegExp, sub = '.'): string[] {
    return this.list(sub)
      .filter((e) => re.test(e.name))
      .map((e) => (sub === '.' ? e.name : `${sub}/${e.name}`));
  }

  /**
   * Bounded recursive search for files with one of `exts` (`.swift`), skipping dependency and build folders. Paths are
   * posix and relative to this folder, sorted.
   */
  find(exts: string[], o: { maxDepth?: number; limit?: number; under?: string } = {}): string[] {
    const key = `f:${exts.join(',')}:${o.maxDepth}:${o.limit}:${o.under}`;
    return this.memo(key, () => {
      const out: string[] = [];
      const limit = o.limit ?? 400;
      const maxDepth = o.maxDepth ?? 6;
      const walk = (rel: string, depth: number) => {
        if (out.length >= limit || depth > maxDepth) return;
        for (const e of this.list(rel)) {
          if (out.length >= limit) return;
          const child = rel === '.' ? e.name : `${rel}/${e.name}`;
          if (e.dir) {
            if (!SKIP.has(e.name) && !e.name.startsWith('.')) walk(child, depth + 1);
          } else if (exts.some((x) => e.name.endsWith(x))) out.push(child);
        }
      };
      walk(o.under ?? '.', 0);
      return out.sort();
    });
  }

  /** First of `files` whose text matches `re`, with the 1-based line. */
  grep(files: string[], re: RegExp): { file: string; line: number; m: RegExpExecArray } | undefined {
    for (const f of files) {
      const t = this.text(f);
      if (!t) continue;
      const m = re.exec(t);
      if (m) return { file: f, line: t.slice(0, m.index).split('\n').length, m };
    }
    return undefined;
  }

  // ---- ecosystem readers (cached) ----

  /** package.json: merged dependencies (dev included), scripts, raw json. */
  pkg(): PackageInfo | undefined {
    return this.memo('pkg', () => {
      const j = this.json('package.json');
      if (!j) return undefined;
      const rec = (v: unknown): Record<string, string> =>
        v && typeof v === 'object'
          ? Object.fromEntries(
              Object.entries(v as object).filter((e): e is [string, string] => typeof e[1] === 'string'),
            )
          : {};
      return {
        json: j,
        name: typeof j.name === 'string' ? j.name : undefined,
        deps: { ...rec(j.peerDependencies), ...rec(j.devDependencies), ...rec(j.dependencies) },
        runtimeDeps: rec(j.dependencies),
        scripts: rec(j.scripts),
      };
    });
  }

  /** Python dependency declarations: the text of every manifest, for name lookups. */
  py(): { files: string[]; has(name: string): string | undefined } | undefined {
    return this.memo('py', () => {
      const files = [
        'pyproject.toml',
        'requirements.txt',
        'requirements/base.txt',
        'requirements/prod.txt',
        'requirements/production.txt',
        'requirements-dev.txt',
        'Pipfile',
        'setup.py',
        'setup.cfg',
      ].filter((f) => this.text(f) !== undefined);
      if (files.length === 0) return undefined;
      return {
        files,
        has: (name: string) => {
          const n = name.replace(/[-_.]/g, '[-_.]');
          const re = new RegExp(`(^|[\\s"',\\[])${n}(\\s*(\\[[^\\]]*\\])?\\s*([<>=!~;,"'\\s]|$))`, 'im');
          return files.find((f) => re.test(this.text(f) as string));
        },
      };
    });
  }

  /** composer.json `require` + `require-dev`. */
  composer(): Record<string, string> | undefined {
    return this.memo('composer', () => {
      const j = this.json('composer.json');
      if (!j) return undefined;
      const out: Record<string, string> = {};
      for (const k of ['require-dev', 'require'])
        for (const [n, v] of Object.entries((j[k] as object) ?? {})) if (typeof v === 'string') out[n] = v;
      return out;
    });
  }

  /** build.gradle(.kts) of this folder plus every module listed in settings.gradle(.kts). */
  gradle(): { root?: string; settings?: string; modules: { dir: string; file: string; text: string }[] } {
    return this.memo('gradle', () => {
      const settings = this.first('settings.gradle.kts', 'settings.gradle');
      const root = this.first('build.gradle.kts', 'build.gradle');
      const modules: { dir: string; file: string; text: string }[] = [];
      if (root) modules.push({ dir: '.', file: root, text: this.text(root) ?? '' });
      const st = settings ? (this.text(settings) ?? '') : '';
      const names = new Set<string>();
      for (const m of st.matchAll(/include\s*\(?([^)\n]+)\)?/g))
        for (const q of m[1].matchAll(/["']:?([\w\-:./]+)["']/g)) names.add(q[1].replace(/:/g, '/'));
      for (const n of [...names].sort()) {
        const f = ['build.gradle.kts', 'build.gradle'].map((b) => `${n}/${b}`).find((x) => this.exists(x));
        if (f) modules.push({ dir: n, file: f, text: this.text(f) ?? '' });
      }
      return { root, settings, modules };
    });
  }
}

export interface PackageInfo {
  json: Record<string, unknown>;
  name?: string;
  /** dependencies + devDependencies + peerDependencies, name to range. */
  deps: Record<string, string>;
  runtimeDeps: Record<string, string>;
  scripts: Record<string, string>;
}

/** `^1.2.3` -> `1.2.3`; `workspace:*`, `latest` and URLs -> undefined. */
export function cleanVersion(v: string | undefined): string | undefined {
  if (!v) return undefined;
  const s = v.replace(/^[~^>=<v\s]+/, '').trim();
  return /^\d/.test(s) ? s.split(/\s/)[0] : undefined;
}
