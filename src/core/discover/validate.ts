/**
 * The deterministic gate for `discovery.json` (`rewrite-anything/discovery@0`, phase 1): the agent reads the
 * repository with the stack playbooks and writes what it found; this checks it. Schema first, then what a schema
 * cannot see: every quoted claim is really in its file (G1), paths stay inside the project, no credential value is
 * written, every path parameter has a sample, no route or stack is listed twice. The harness artifact validator and
 * `rwa init --auto --from-discovery` call it. Public, versioned interface.
 */
import fs from 'node:fs';
import path from 'node:path';

import { type Issue, issue, schemaIssues } from '../harness/issues.js';

export const DISCOVERY_SCHEMA = 'rewrite-anything/discovery@0';
export type { Issue };

let schemaCache: object | undefined;
export function loadDiscoverySchema(): object {
  schemaCache ??= JSON.parse(
    fs.readFileSync(path.resolve(import.meta.dirname, '../schema/discovery.v0.json'), 'utf8'),
  ) as object;
  return schemaCache;
}

const ptr = (...parts: (string | number)[]) =>
  parts.map((p) => `/${String(p).replace(/~/g, '~0').replace(/\//g, '~1')}`).join('');

/** Problem with a project-relative posix path, or undefined. */
function pathProblem(p: string): { code: string; message: string; fix: string } | undefined {
  if (path.isAbsolute(p) || /^[A-Za-z]:[\\/]/.test(p))
    return {
      code: 'path-escapes',
      message: `"${p}" is absolute`,
      fix: 'write it relative to the project root',
    };
  if (p.includes('\\'))
    return { code: 'path-escapes', message: `"${p}" uses backslashes`, fix: 'write a posix path (a/b.ts)' };
  const n = path.posix.normalize(p);
  if (n === '..' || n.startsWith('../'))
    return {
      code: 'path-escapes',
      message: `"${p}" leaves the project`,
      fix: 'cite a file inside the project',
    };
  return undefined;
}

const norm = (s: string) => s.replace(/\s+/g, ' ').trim();

/** Reads files once per validation, only inside the root, bounded in size. */
class Files {
  private cache = new Map<string, string | null | undefined>();
  private rootReal: string;
  constructor(private root: string) {
    this.rootReal = fs.realpathSync(root);
  }
  /** File text (`''` for a folder), `null` when missing, `undefined` when it resolves outside the root. */
  text(rel: string): string | null | undefined {
    if (this.cache.has(rel)) return this.cache.get(rel);
    let out: string | null | undefined = null;
    try {
      const real = fs.realpathSync(path.join(this.root, rel));
      if (real !== this.rootReal && !real.startsWith(`${this.rootReal}${path.sep}`)) out = undefined;
      else {
        const st = fs.statSync(real);
        out = st.isDirectory()
          ? ''
          : st.isFile() && st.size <= 2_000_000
            ? fs.readFileSync(real, 'utf8')
            : null;
      }
    } catch {
      out = null;
    }
    this.cache.set(rel, out);
    return out;
  }
}

/** Line numbers (1-based) where the quote starts, whitespace runs matching any whitespace; with how many lines it spans. */
function quoteLines(text: string, quote: string): { start: number; end: number }[] {
  const q = quote.trim();
  if (!q) return [];
  const re = new RegExp(
    q
      .split(/\s+/)
      .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
      .join('\\s+'),
    'g',
  );
  const out: { start: number; end: number }[] = [];
  for (const m of text.matchAll(re)) {
    const start = text.slice(0, m.index).split('\n').length;
    out.push({ start, end: start + (m[0].match(/\n/g)?.length ?? 0) });
    if (out.length >= 50) break;
  }
  return out;
}

/**
 * Checks a file exists inside the root and, when a quote is given, that it contains it (G1): copied from the file
 * ("quote-not-found" otherwise, an invented fact). With `line` the quote must sit on that line ("quote-wrong-line");
 * without it a warning asks for `path:line` so a person can check the claim in one click.
 */
function cite(
  files: Files,
  ev: { file: string; quote?: string; line?: number },
  at: string,
  out: Issue[],
): void {
  const { file, quote, line } = ev;
  const bad = pathProblem(file);
  if (bad) {
    out.push(issue(bad.code, `${at}/file`, bad.message, bad.fix));
    return;
  }
  const t = files.text(file);
  if (t === undefined) {
    out.push(
      issue('path-escapes', `${at}/file`, `"${file}" resolves outside the project`, 'cite the real file'),
    );
    return;
  }
  if (t === null) {
    out.push(
      issue(
        'file-not-found',
        `${at}/file`,
        `"${file}" does not exist`,
        'cite a file that exists, relative to the project root',
      ),
    );
    return;
  }
  if (quote === undefined) return;
  if (!norm(t).includes(norm(quote))) {
    out.push(
      issue(
        'quote-not-found',
        `${at}/quote`,
        `"${quote}" is not in ${file}`,
        'copy a short exact excerpt from the file (whitespace may differ), or correct the claim',
      ),
    );
    return;
  }
  const at_ = quoteLines(t, quote);
  if (!at_.length) return;
  const where = at_
    .slice(0, 3)
    .map((x) => x.start)
    .join(', ');
  if (line === undefined)
    out.push(
      issue(
        'quote-no-line',
        `${at}/line`,
        `${file}: the quote has no line number`,
        `add "line": ${at_[0].start} (the quote is on line ${where})`,
        'warning',
      ),
    );
  else if (!at_.some((x) => x.start <= line && line <= x.end))
    out.push(
      issue(
        'quote-wrong-line',
        `${at}/line`,
        `"${quote}" is not on line ${line} of ${file} (it is on line ${where})`,
        `set "line" to ${at_[0].start}, or quote what is on line ${line}`,
      ),
    );
}

/** Values that look like a credential rather than a {{variable}} or a variable name. */
export function looksSecret(v: string): boolean {
  if (/\{\{[^}]+\}\}/.test(v)) return false;
  return (
    /^(bearer|basic|token)\s+[\w.~+/=-]{8,}/i.test(v) ||
    /\beyJ[\w-]{10,}\.[\w-]{10,}/.test(v) ||
    /\b(sk|pk|rk)_(live|test)_\w{8,}/.test(v) ||
    /\b(ghp|gho|ghs|github_pat)_\w{10,}/.test(v) ||
    /\bxox[abps]-[\w-]{10,}/.test(v) ||
    /\bAKIA[0-9A-Z]{16}\b/.test(v) ||
    /-----BEGIN [A-Z ]*PRIVATE KEY-----/.test(v) ||
    /:\/\/[^/\s:@{}]+:[^/\s@{}]+@/.test(v)
  );
}

function strings(v: unknown, at: string, fn: (s: string, at: string) => void): void {
  if (typeof v === 'string') fn(v, at);
  else if (Array.isArray(v))
    v.forEach((x, i) => {
      strings(x, `${at}${ptr(i)}`, fn);
    });
  else if (v && typeof v === 'object')
    for (const [k, x] of Object.entries(v)) strings(x, `${at}${ptr(k)}`, fn);
}

interface Ev {
  file: string;
  quote: string;
  line?: number;
}
interface DRoute {
  method: string;
  path: string;
  file: string;
  quote: string;
  line?: number;
  params?: { name: string; in: string; sample: string }[];
  auth?: boolean;
  body?: unknown;
}
/** A discovery stack as the schema allows it (internal view). */
export interface DiscoveryStack {
  dir: string;
  status: string;
  language?: string;
  framework?: string;
  frameworkId: string;
  version?: string;
  kind: 'mobile-app' | 'web-app' | 'backend' | 'library' | 'monorepo-part';
  evidence: Ev[];
  install?: { command: string; evidence: Ev };
  build?: { command: string; evidence: Ev };
  run?: { command: string; evidence: Ev };
  test?: { command: string; evidence: Ev };
  migrate?: { command: string; evidence: Ev };
  seed?: { command: string; evidence: Ev };
  reset?: { command: string; evidence: Ev };
  ports?: number[];
  readyPath?: string;
  env?: string[];
  database?: { engines: string[]; orm?: string; urlEnv?: string; evidence?: Ev };
  auth?: {
    kind: string;
    library?: string;
    header?: string;
    login?: { method: string; path: string; body?: unknown; tokenFrom?: string };
    evidence?: Ev;
  };
  externals?: { kind: string; evidence: Ev; note?: string }[];
  surface?: {
    source: string;
    count: number;
    files?: string[];
    routes?: DRoute[];
    screens?: { name: string; route: string; file: string; quote: string; line?: number }[];
  };
  vars?: Record<string, string>;
  features?: string[];
  notes?: string[];
}
export interface DiscoveryDoc {
  schema: typeof DISCOVERY_SCHEMA;
  name?: string;
  stacks: DiscoveryStack[];
  unknowns?: { question: string; blocks?: string; stack?: string }[];
}

const COMMANDS = ['install', 'build', 'run', 'test', 'migrate', 'seed', 'reset'] as const;
/** Variables api mode fills in, plus `token` (captured from the login request by init --auto). */
const BUILTIN_VARS = new Set(['runId', 'uid', 'host', 'baseUrl', 'token']);

/**
 * Validates a discovery document against the files under `root` (the project root that holds `.rewrite-anything/`).
 * Returns every issue; the document is accepted when none has severity `error`.
 */
export function validateDiscovery(doc: unknown, root: string): Issue[] {
  const out = schemaIssues(doc, loadDiscoverySchema());
  if (out.length) return out;
  const files = new Files(path.resolve(root));
  const dirs = new Set<string>();
  (doc as DiscoveryDoc).stacks.forEach((s, i) => {
    const at = ptr('stacks', i);
    if (dirs.has(s.dir))
      out.push(issue('duplicate-stack', `${at}/dir`, `"${s.dir}" is listed twice`, 'merge the two entries'));
    dirs.add(s.dir);
    if (s.dir !== '.') {
      const bad = pathProblem(s.dir);
      if (bad) out.push(issue(bad.code, `${at}/dir`, bad.message, bad.fix));
      else if (files.text(s.dir) !== '')
        out.push(
          issue(
            'file-not-found',
            `${at}/dir`,
            `folder "${s.dir}" does not exist`,
            'use the folder rwa detect printed',
          ),
        );
    }
    s.evidence.forEach((e, j) => {
      cite(files, e, `${at}/evidence/${j}`, out);
    });
    for (const c of COMMANDS) {
      const cmd = s[c];
      if (cmd) cite(files, cmd.evidence, `${at}/${c}/evidence`, out);
    }
    if (s.database?.evidence) cite(files, s.database.evidence, `${at}/database/evidence`, out);
    if (s.auth?.evidence) cite(files, s.auth.evidence, `${at}/auth/evidence`, out);
    s.externals?.forEach((x, j) => {
      cite(files, x.evidence, `${at}/externals/${j}/evidence`, out);
    });
    s.surface?.files?.forEach((f, j) => {
      const bad = pathProblem(f);
      if (bad) out.push(issue(bad.code, `${at}/surface/files/${j}`, bad.message, bad.fix));
      else if (files.text(f) === null)
        out.push(
          issue(
            'file-not-found',
            `${at}/surface/files/${j}`,
            `"${f}" does not exist`,
            'cite a file that exists',
          ),
        );
    });
    const seen = new Set<string>();
    s.surface?.routes?.forEach((r, j) => {
      const ra = `${at}/surface/routes/${j}`;
      const key = `${r.method} ${r.path}`;
      if (seen.has(key))
        out.push(
          issue('duplicate-route', ra, `"${key}" is listed twice`, 'keep one entry per method and path'),
        );
      seen.add(key);
      if (/:[A-Za-z_]|<[^>]+>|\[[^\]]+\]|\{\{/.test(r.path))
        out.push(
          issue(
            'param-syntax',
            `${ra}/path`,
            `"${r.path}" uses a framework's parameter syntax`,
            'write parameters as {name}',
          ),
        );
      for (const m of r.path.matchAll(/\{([A-Za-z_][A-Za-z0-9_]*)\}/g))
        if (!r.params?.some((p) => p.name === m[1] && p.in === 'path'))
          out.push(
            issue(
              'param-no-sample',
              `${ra}/params`,
              `path parameter {${m[1]}} has no sample`,
              `add { "name": "${m[1]}", "in": "path", "sample": "<a value the seed creates>" }`,
            ),
          );
      cite(files, r, ra, out);
    });
    s.surface?.screens?.forEach((x, j) => {
      cite(files, x, `${at}/surface/screens/${j}`, out);
    });
    const vars = new Set([...BUILTIN_VARS, ...Object.keys(s.vars ?? {})]);
    const used: [unknown, string][] = [
      [s.auth?.login?.body, `${at}/auth/login/body`],
      ...(s.surface?.routes ?? []).map((r, j): [unknown, string] => [
        r.body,
        `${at}/surface/routes/${j}/body`,
      ]),
    ];
    for (const [v, p] of used)
      strings(v, p, (str, sp) => {
        for (const m of str.matchAll(/\{\{\s*([A-Za-z_]\w*)\s*\}\}/g))
          if (!vars.has(m[1]))
            out.push(
              issue(
                'var-undefined',
                sp,
                `{{${m[1]}}} is not in vars`,
                `add "${m[1]}": "<sample>" to this stack's vars`,
              ),
            );
      });
    if (s.kind === 'backend') {
      if (!s.run)
        out.push(
          issue(
            'no-run',
            at,
            'a backend without run cannot be started for the proof',
            'add run with its evidence',
            'warning',
          ),
        );
      if (!s.reset && !s.seed)
        out.push(
          issue(
            'no-reset',
            at,
            'no reset or seed: runs will not start from the same data',
            'add reset or seed, or list it in unknowns',
            'warning',
          ),
        );
      if (!s.surface?.routes?.length)
        out.push(
          issue(
            'no-routes',
            `${at}/surface`,
            'no routes listed',
            'list every route in surface.routes',
            'warning',
          ),
        );
    }
  });
  strings(doc, '', (v, at) => {
    if (looksSecret(v))
      out.push(
        issue(
          'secret-value',
          at,
          'looks like a credential value',
          'never write secrets: use a {{variable}} or an environment variable NAME',
        ),
      );
  });
  return out;
}

/** Reads and validates a discovery file; a parse error is one issue at the root. */
export function validateDiscoveryFile(file: string, root: string): Issue[] {
  let doc: unknown;
  try {
    doc = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (e) {
    return [issue('json', '', `not readable JSON: ${(e as Error).message}`, 'write valid JSON')];
  }
  return validateDiscovery(doc, root);
}

/** One line per issue: `error /stacks/0/run/evidence/quote [quote-not-found] message -> fix`. */
export function renderIssues(issues: Issue[], file: string): string {
  const errors = issues.filter((i) => i.severity === 'error').length;
  const warnings = issues.length - errors;
  return `${[
    `${file}: ${errors ? `INVALID (${errors} error${errors === 1 ? '' : 's'})` : 'valid'}${warnings ? `, ${warnings} warning(s)` : ''}`,
    ...issues.map(
      (i) => `  ${i.severity.padEnd(7)} ${i.pointer || '/'} [${i.code}] ${i.message} -> ${i.fix}`,
    ),
  ].join('\n')}\n`;
}
