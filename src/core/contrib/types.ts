/**
 * The contributor harness data: `harness/contrib/types.yaml`, one entry per contribution type, plus the never-list.
 * Read by `rwa agents sync` (it generates the root AGENTS.md and friends from it) and by `rwa pr ready` (it names the
 * type of a branch and checks its scope). Pure functions over a path list: no git, no shell.
 */
import fs from 'node:fs';
import path from 'node:path';

import { parse } from 'yaml';

export const TYPES_FILE = 'harness/contrib/types.yaml';
export const KERNEL_FILE = 'harness/contrib/kernel.md';

export interface ContribType {
  id: string;
  title: string;
  want: string;
  paths: string[];
  scaffold?: string;
  /** Backend (api) variant of the scaffold: commands in order. */
  scaffold_api?: string[];
  guide?: string;
  card?: string;
  /** More cards after `card`, read in this order (the pack path: one card per step, then one per proof kind). */
  cards?: string[];
  /** Commands the cards may teach that `rwa pr ready` does not run (a proof, a defect run, the definition of done). */
  tools?: string[];
  must_pass: string[];
  pr_template: string;
  changelog: 'required' | 'optional';
  talk_first: boolean | string;
  time?: string;
  needs?: string;
}

export interface NeverEntry {
  id: string;
  label: string;
  paths: string[];
  allow: string[];
  instead: string;
}

export interface ContribTypes {
  version: number;
  always_allowed: string[];
  generated: string[];
  never: NeverEntry[];
  types: ContribType[];
}

const ID = /^[a-z][a-z0-9-]*$/;

/** Validate the parsed YAML; every problem is one line naming the field. */
export function validateTypes(raw: unknown, exists?: (rel: string) => boolean): string[] {
  const errs: string[] = [];
  const o = raw as Partial<ContribTypes> | null;
  if (!o || typeof o !== 'object') return ['types.yaml: not a mapping'];
  if (o.version !== 1) errs.push('version: must be 1');
  for (const k of ['always_allowed', 'generated'] as const)
    if (!Array.isArray(o[k]) || o[k].some((x) => typeof x !== 'string')) errs.push(`${k}: a list of globs`);
  if (!Array.isArray(o.types) || o.types.length === 0) return [...errs, 'types: a non-empty list'];
  if (!Array.isArray(o.never)) errs.push('never: a list');
  const ids = new Set<string>();
  for (const [i, t] of o.types.entries()) {
    const at = `types[${i}]${t?.id ? ` (${t.id})` : ''}`;
    if (!t || typeof t.id !== 'string' || !ID.test(t.id)) errs.push(`${at}.id: lower-case words and dashes`);
    else if (ids.has(t.id)) errs.push(`${at}.id: duplicate`);
    else ids.add(t.id);
    for (const k of ['title', 'want'] as const)
      if (typeof t?.[k] !== 'string' || !t[k].trim()) errs.push(`${at}.${k}: required text`);
    if (!Array.isArray(t?.paths) || t.paths.length === 0) errs.push(`${at}.paths: at least one glob`);
    if (!Array.isArray(t?.must_pass) || t.must_pass.length === 0)
      errs.push(`${at}.must_pass: at least one command`);
    else
      for (const c of t.must_pass)
        if (!/^(rwa|npm|node|[A-Z_]+=\S+ npm) /.test(c))
          errs.push(`${at}.must_pass: "${c}" must start with rwa, npm or node`);
    if (t?.cards !== undefined && (!Array.isArray(t.cards) || t.cards.some((x) => typeof x !== 'string')))
      errs.push(`${at}.cards: a list of card files`);
    if (t?.tools !== undefined) {
      if (!Array.isArray(t.tools)) errs.push(`${at}.tools: a list of commands`);
      else
        for (const c of t.tools)
          if (typeof c !== 'string' || !/^(rwa|npm|node|scripts\/)\S*/.test(c))
            errs.push(`${at}.tools: "${c}" must start with rwa, npm, node or scripts/`);
    }
    if (typeof t?.pr_template !== 'string') errs.push(`${at}.pr_template: required`);
    if (t?.changelog !== 'required' && t?.changelog !== 'optional')
      errs.push(`${at}.changelog: required or optional`);
    if (typeof t?.talk_first !== 'boolean' && typeof t?.talk_first !== 'string')
      errs.push(`${at}.talk_first: true, false or a condition`);
    if (exists) {
      for (const k of ['guide', 'card'] as const) {
        const v = t?.[k];
        if (v && !exists(v.split('#')[0])) errs.push(`${at}.${k}: ${v} does not exist`);
      }
      for (const v of Array.isArray(t?.cards) ? t.cards : [])
        if (typeof v === 'string' && !exists(v)) errs.push(`${at}.cards: ${v} does not exist`);
      if (t?.pr_template && t.pr_template !== 'default' && !exists(templatePath(t.pr_template)))
        errs.push(`${at}.pr_template: ${templatePath(t.pr_template)} does not exist`);
    }
  }
  for (const [i, n] of (o.never ?? []).entries()) {
    const at = `never[${i}]${n?.id ? ` (${n.id})` : ''}`;
    if (!n || typeof n.id !== 'string' || !ID.test(n.id)) errs.push(`${at}.id: lower-case words and dashes`);
    if (typeof n?.label !== 'string') errs.push(`${at}.label: required`);
    if (!Array.isArray(n?.paths) || n.paths.length === 0) errs.push(`${at}.paths: at least one glob`);
    if (!Array.isArray(n?.allow)) errs.push(`${at}.allow: a list of type ids (may be empty)`);
    else for (const a of n.allow) if (!ids.has(a)) errs.push(`${at}.allow: unknown type "${a}"`);
    if (typeof n?.instead !== 'string') errs.push(`${at}.instead: say what to do instead`);
  }
  return errs;
}

export const templatePath = (t: string): string =>
  t === 'default' ? '.github/pull_request_template.md' : `.github/PULL_REQUEST_TEMPLATE/${t}`;

export function loadTypes(root: string): ContribTypes {
  const file = path.join(root, TYPES_FILE);
  const raw = parse(fs.readFileSync(file, 'utf8'));
  const errs = validateTypes(raw, (rel) => fs.existsSync(path.join(root, rel)));
  if (errs.length) throw new Error(`${TYPES_FILE} is invalid:\n${errs.map((e) => `  - ${e}`).join('\n')}`);
  return raw as ContribTypes;
}

/** The folder above `from` that holds harness/contrib/types.yaml (a rewrite-anything checkout). */
export function findContribRoot(from = process.cwd()): string | undefined {
  let d = path.resolve(from);
  for (;;) {
    if (fs.existsSync(path.join(d, TYPES_FILE))) return d;
    const up = path.dirname(d);
    if (up === d) return undefined;
    d = up;
  }
}

// ---- globs ----

/** A glob with `**` (any depth), `*` (one segment part) and `{name}` (one folder name, captured). */
export function compileGlob(glob: string): { re: RegExp; names: string[] } {
  const names: string[] = [];
  let re = '';
  for (let i = 0; i < glob.length; i++) {
    const ch = glob[i];
    if (ch === '*' && glob[i + 1] === '*') {
      re += '.*';
      i++;
      if (glob[i + 1] === '/') i++;
    } else if (ch === '*') re += '[^/]*';
    else if (ch === '{') {
      const end = glob.indexOf('}', i);
      names.push(glob.slice(i + 1, end));
      re += '([^/]+)';
      i = end;
    } else re += ch.replace(/[.+^$()|[\]\\?]/g, '\\$&');
  }
  return { re: new RegExp(`^${re}$`), names };
}

export interface GlobMatch {
  glob: string;
  captures: Record<string, string>;
}

export function matchGlobs(file: string, globs: string[]): GlobMatch | undefined {
  for (const glob of globs) {
    const { re, names } = compileGlob(glob);
    const m = re.exec(file);
    if (m) return { glob, captures: Object.fromEntries(names.map((n, i) => [n, m[i + 1]])) };
  }
  return undefined;
}

/** `{name}` becomes `*` for tools that only know plain globs (the labeler). */
export const plainGlob = (glob: string): string => glob.replace(/\{[^}]+\}/g, '*');

// ---- classification ----

export interface ScopeIssue {
  file: string;
  /** `judge path`, `not a pack path`, `second pack "x"`, ... */
  reason: string;
  instead: string;
}

export interface Classification {
  type?: ContribType;
  /** How the type was chosen. */
  how: 'given' | 'covers-all' | 'most-files' | 'none';
  files: string[];
  /** Changed files that are generated (checked by `rwa agents sync --check`, not by scope). */
  generated: string[];
  captures: Record<string, string>;
  outOfScope: ScopeIssue[];
}

const neverHit = (t: ContribTypes, f: string): NeverEntry | undefined =>
  t.never.find((n) => matchGlobs(f, n.paths));

/**
 * Name the contribution type of a change and list what lies outside it. Picks the first type whose paths cover every
 * changed file (a type allowed by a never-list entry the change touches wins); otherwise the type that covers the most
 * files outside the never-list. Never-list paths are out of scope unless the type is in their `allow`.
 */
export function classify(t: ContribTypes, changed: string[], given?: string): Classification {
  const files = [...new Set(changed)].sort();
  const generated = files.filter((f) => matchGlobs(f, t.generated));
  const own = files.filter((f) => !matchGlobs(f, t.always_allowed) && !matchGlobs(f, t.generated));
  const covers = (ty: ContribType, f: string) => !!matchGlobs(f, ty.paths);

  let type: ContribType | undefined;
  let how: Classification['how'] = 'none';
  if (given) {
    type = t.types.find((x) => x.id === given);
    if (!type) throw new Error(`unknown type "${given}": use one of ${t.types.map((x) => x.id).join(', ')}`);
    how = 'given';
  } else if (own.length) {
    const all = t.types.filter((ty) => own.every((f) => covers(ty, f)));
    const allowedBy = new Set(own.flatMap((f) => neverHit(t, f)?.allow ?? []));
    type = all.find((ty) => allowedBy.has(ty.id)) ?? all[0];
    if (type) how = 'covers-all';
    else {
      const plain = own.filter((f) => !neverHit(t, f));
      let best = 0;
      for (const ty of t.types) {
        const n = plain.filter((f) => covers(ty, f)).length;
        if (n > best) {
          best = n;
          type = ty;
        }
      }
      if (type) how = 'most-files';
    }
  }

  const outOfScope: ScopeIssue[] = [];
  const captures: Record<string, string> = {};
  for (const f of own) {
    const n = neverHit(t, f);
    if (n && !(type && n.allow.includes(type.id))) {
      outOfScope.push({ file: f, reason: n.label, instead: n.instead });
      continue;
    }
    if (!type) {
      outOfScope.push({
        file: f,
        reason: 'no contribution type covers it',
        instead: `open an issue first; ${TYPES_FILE} lists the types and their paths`,
      });
      continue;
    }
    const m = matchGlobs(f, type.paths);
    if (!m) {
      const other = t.types.find((ty) => covers(ty, f));
      outOfScope.push({
        file: f,
        reason: `not a ${type.id} path`,
        instead: other
          ? `one type per pull request: move it to its own ${other.id} pull request, or revert it`
          : 'revert it, or open an issue first: no contribution type covers it',
      });
      continue;
    }
    for (const [k, v] of Object.entries(m.captures)) {
      if (captures[k] === undefined) captures[k] = v;
      else if (captures[k] !== v)
        outOfScope.push({
          file: f,
          reason: `second ${k} "${v}" (this branch already changes "${captures[k]}")`,
          instead: `one ${k} per pull request: move the "${v}" change to its own pull request`,
        });
    }
  }
  return { type, how, files, generated, captures, outOfScope };
}

/** Fill `{name}` placeholders; returns undefined when a placeholder has no value. */
export function fillCommand(cmd: string, captures: Record<string, string>): string | undefined {
  let missing = false;
  const out = cmd.replace(/\{([a-z]+)\}/g, (_, k: string) => {
    const v = captures[k];
    if (v === undefined) missing = true;
    return v ?? '';
  });
  return missing ? undefined : out;
}

/** A command the contributor has to complete (it holds `<...>`), so it is listed, not run. */
export const isManual = (cmd: string): boolean => /<[^>]+>/.test(cmd);
