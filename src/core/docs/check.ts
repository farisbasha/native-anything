/**
 * `rwa docs check`: keep the Markdown in the repository true.
 * Relative links and anchors resolve, repo paths named in contributor docs exist, and old project
 * names do not creep back. Static only: reads files, never runs anything.
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

import { headings, isUrl, links, proseLines } from '../packs/markdown.js';

export interface DocsIssue {
  file: string;
  line: number;
  severity: 'error' | 'warn';
  code: 'broken-link' | 'broken-anchor' | 'missing-path' | 'stale-name';
  message: string;
}

// plugins/ holds generated copies of the packs (rwa agents sync); the sources in packs/ are checked.
const SKIP_DIRS = new Set([
  'node_modules',
  'dist',
  '.git',
  'fixtures',
  'expected',
  '.changes-out',
  'plugins',
]);
/** Docs whose backticked repo paths must exist (contributor-facing, easy to let rot). */
const PATH_CHECKED = new Set(['AGENTS.md', 'CONTRIBUTING.md', 'docs/good-first-issues.md']);
const PATH_PREFIXES = [
  'src/',
  'test/',
  'packs/',
  'docs/',
  'templates/',
  'scripts/',
  'examples/',
  '.github/',
  'changes/',
];
/** Old names that must not appear outside the files that legitimately record history. */
const STALE: { re: RegExp; hint: string }[] = [
  { re: /farisbasha\/native-anything/, hint: 'old repository name; use rewrite-anything' },
  { re: /\bnativeany doctor\b/, hint: 'use `rwa doctor`' },
];
const STALE_ALLOWED = new Set(['CHANGELOG.md']);

/** Tracked Markdown files (`git ls-files`), so git-ignored local notes are never checked. Falls back to a walk outside git. */
export function listMarkdown(root: string): string[] {
  try {
    const out = execFileSync('git', ['ls-files', '-z', '--', '*.md'], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    });
    return out
      .split('\0')
      .filter(
        (f) =>
          f &&
          !f.startsWith('site/') &&
          !f.split('/').some((p) => SKIP_DIRS.has(p)) &&
          fs.existsSync(path.join(root, f)),
      )
      .sort();
  } catch {
    return walkMarkdown(root);
  }
}

export function walkMarkdown(root: string, dir = root, out: string[] = []): string[] {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) {
      // the docs site (site/) has its own absolute, base-prefixed links and its own link check
      if (SKIP_DIRS.has(e.name) || path.relative(root, path.join(dir, e.name)) === 'site') continue;
      walkMarkdown(root, path.join(dir, e.name), out);
    } else if (e.name.endsWith('.md'))
      out.push(path.relative(root, path.join(dir, e.name)).split(path.sep).join('/'));
  }
  return out.sort();
}

export function slug(text: string): string {
  return text
    .toLowerCase()
    .replace(/`/g, '')
    .replace(/[^\p{L}\p{N}\s_-]/gu, '')
    .trim()
    .replace(/\s/g, '-');
}

function anchorsOf(md: string): Set<string> {
  const seen = new Map<string, number>();
  const out = new Set<string>();
  for (const h of headings(md)) {
    const s = slug(h.text);
    const n = seen.get(s) ?? 0;
    seen.set(s, n + 1);
    out.add(n === 0 ? s : `${s}-${n}`);
  }
  return out;
}

export function checkDocs(root: string, files = listMarkdown(root)): DocsIssue[] {
  const issues: DocsIssue[] = [];
  const cache = new Map<string, string>();
  const read = (rel: string): string => {
    let t = cache.get(rel);
    if (t === undefined) {
      t = fs.readFileSync(path.join(root, rel), 'utf8');
      cache.set(rel, t);
    }
    return t;
  };

  for (const file of files) {
    const md = read(file);
    const dir = path.posix.dirname(file);

    for (const l of links(md)) {
      if (isUrl(l.target) || l.target.startsWith('mailto:')) continue;
      const [rawPath, anchor] = l.target.split('#');
      const target = rawPath ? path.posix.normalize(path.posix.join(dir, decodeURI(rawPath))) : file;
      const abs = path.join(root, target);
      if (!fs.existsSync(abs)) {
        issues.push({
          file,
          line: l.line,
          severity: 'error',
          code: 'broken-link',
          message: `link target not found: ${l.target}`,
        });
        continue;
      }
      if (
        anchor &&
        target.endsWith('.md') &&
        fs.statSync(abs).isFile() &&
        !anchorsOf(read(target)).has(anchor.toLowerCase())
      )
        issues.push({
          file,
          line: l.line,
          severity: 'warn',
          code: 'broken-anchor',
          message: `no heading for #${anchor} in ${target}`,
        });
    }

    if (PATH_CHECKED.has(file)) {
      for (const [i, raw] of md.split('\n').entries()) {
        for (const m of raw.matchAll(/`([^`\s]+)`/g)) {
          const p = m[1].replace(/[.,:;]+$/, '');
          if (!PATH_PREFIXES.some((x) => p.startsWith(x))) continue;
          if (/[*<>{}$|]/.test(p) || p.includes('...')) continue;
          if (!fs.existsSync(path.join(root, p)))
            issues.push({
              file,
              line: i + 1,
              severity: 'error',
              code: 'missing-path',
              message: `path does not exist: ${p}`,
            });
        }
      }
    }

    if (!STALE_ALLOWED.has(file)) {
      for (const { text, line } of proseLines(md)) {
        for (const s of STALE)
          if (s.re.test(text))
            issues.push({ file, line, severity: 'error', code: 'stale-name', message: s.hint });
      }
    }
  }
  return issues;
}

export function docsCommand(
  args: string[],
  opts: { json?: boolean; dir?: string; strict?: boolean },
): number {
  const [sub] = args;
  if (sub !== 'check') {
    console.error('usage: rwa docs check [--dir <repo>] [--json] [--strict]');
    return 1;
  }
  const root = path.resolve(opts.dir ?? process.cwd());
  const files = listMarkdown(root);
  const issues = checkDocs(root, files);
  if (opts.json) console.log(JSON.stringify({ files: files.length, issues }, null, 2));
  else {
    for (const i of issues) console.log(`${i.file}:${i.line}  ${i.severity}  ${i.code}  ${i.message}`);
    console.log(
      issues.length
        ? `\n${issues.length} problem(s) in ${files.length} Markdown files`
        : `docs ok: ${files.length} Markdown files`,
    );
  }
  const failing = issues.filter((i) => i.severity === 'error' || opts.strict);
  return failing.length ? 1 : 0;
}
