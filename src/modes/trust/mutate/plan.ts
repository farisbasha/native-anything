import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { API_OPERATORS, API_RULES } from './rules-api.js';
import { WEB_OPERATORS, WEB_RULES } from './rules-web.js';
import type { Family, Mutant, Operator, Rule, Site } from './types.js';

export const operatorsOf = (family: Family): Operator[] => (family === 'api' ? API_OPERATORS : WEB_OPERATORS);
export const rulesOf = (family: Family): Rule[] => (family === 'api' ? API_RULES : WEB_RULES);

const SKIP_DIRS = new Set(['node_modules', 'dist', '.git', 'build', 'coverage']);

/** Every file of the port folder as a forward-slash relative path, sorted (the order sites are found in). */
export function listFiles(dir: string, rel = ''): string[] {
  const out: string[] = [];
  for (const e of fs
    .readdirSync(path.join(dir, rel), { withFileTypes: true })
    .sort((a, b) => a.name.localeCompare(b.name))) {
    if (SKIP_DIRS.has(e.name)) continue;
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...listFiles(dir, r));
    else if (e.isFile()) out.push(r);
  }
  return out;
}

/** sha256 over the names and bytes of every file: proves the original folder was never touched. */
export function digestTree(dir: string): string {
  const h = crypto.createHash('sha256');
  for (const f of listFiles(dir)) {
    h.update(f);
    h.update('\0');
    h.update(fs.readFileSync(path.join(dir, f)));
    h.update('\0');
  }
  return h.digest('hex');
}

const lineOf = (text: string, offset: number): number => {
  let n = 1;
  for (let i = 0; i < offset; i++) if (text.charCodeAt(i) === 10) n++;
  return n;
};

/** All places every rule of the family can plant a mistake in `portDir`, in rule, file and offset order. */
export function findSites(portDir: string, family: Family, rules: Rule[] = rulesOf(family)): Site[] {
  const files = listFiles(portDir);
  const sites: Site[] = [];
  const cache = new Map<string, string>();
  const read = (f: string) => {
    let t = cache.get(f);
    if (t === undefined) {
      t = fs.readFileSync(path.join(portDir, f), 'utf8');
      cache.set(f, t);
    }
    return t;
  };
  for (const rule of [...rules].sort((a, b) => a.id.localeCompare(b.id))) {
    for (const f of files) {
      if (!rule.files.test(f)) continue;
      const text = read(f);
      const re = new RegExp(
        rule.pattern.source,
        rule.pattern.flags.includes('g') ? rule.pattern.flags : `${rule.pattern.flags}g`,
      );
      for (let m = re.exec(text); m; m = re.exec(text)) {
        if (m[0] === '') re.lastIndex++;
        const after = rule.replace(m, f);
        if (after === null || after === m[0]) continue;
        sites.push({
          rule: rule.id,
          operator: rule.operator,
          file: f,
          start: m.index,
          end: m.index + m[0].length,
          line: lineOf(text, m.index),
          before: m[0],
          after,
        });
      }
    }
  }
  return sites;
}

const hash32 = (s: string): number => crypto.createHash('sha256').update(s).digest().readUInt32BE(0);

export interface PlanOptions {
  family: Family;
  pack: string;
  /** Sites per operator (default 3 for an API port, 4 for a web port: fewer classes, more rules). */
  perOperator?: number;
  /** Keep only these operators. */
  only?: string[];
  /** Total cap, taken round-robin over the operators so a small run still spans the classes (default none). */
  limit?: number;
}

/**
 * The deterministic plan: for each operator, `perOperator` sites picked from different rules and files where possible,
 * by a hash of pack, rule and ordinal (never by chance). Same port folder, same plan.
 */
export function planMutants(portDir: string, o: PlanOptions): Mutant[] {
  const per = o.perOperator ?? (o.family === 'web' ? 4 : 3);
  const all = findSites(portDir, o.family);
  const picked: Mutant[][] = [];
  for (const op of operatorsOf(o.family)) {
    if (o.only?.length && !o.only.includes(op.id)) continue;
    const sites = all.filter((s) => s.operator === op.id);
    if (!sites.length) continue;
    const rules = [...new Set(sites.map((s) => s.rule))].sort();
    const taken = new Set<Site>();
    const usedLines = new Set<string>();
    const chosen: Site[] = [];
    for (let k = 0; chosen.length < per && k < per * rules.length * 4; k++) {
      const rule = rules[k % rules.length];
      const pool = sites.filter(
        (s) => s.rule === rule && !taken.has(s) && !usedLines.has(`${s.file}:${s.line}`),
      );
      if (!pool.length) continue;
      // prefer a file this operator has not used yet
      const fresh = pool.filter((s) => !chosen.some((c) => c.file === s.file));
      const from = fresh.length ? fresh : pool;
      const s = from[hash32(`${o.pack}:${rule}:${k}`) % from.length];
      taken.add(s);
      usedLines.add(`${s.file}:${s.line}`);
      chosen.push(s);
    }
    picked.push(chosen.map((s, i) => ({ ...s, id: `${op.id}-${i + 1}` })));
  }
  // round-robin so --limit keeps one of every class before a second of any
  const out: Mutant[] = [];
  for (let i = 0; picked.some((p) => i < p.length); i++)
    for (const p of picked) if (i < p.length) out.push(p[i]);
  return o.limit ? out.slice(0, o.limit) : out;
}

/** The text of a file with one site planted. */
export function plant(text: string, s: Pick<Site, 'start' | 'end' | 'before' | 'after'>): string {
  if (text.slice(s.start, s.end) !== s.before) throw new Error('the source changed since the plan was made');
  return text.slice(0, s.start) + s.after + text.slice(s.end);
}

/** Undoes `plant`: the exact original text comes back. */
export function unplant(text: string, s: Pick<Site, 'start' | 'before' | 'after'>): string {
  if (text.slice(s.start, s.start + s.after.length) !== s.after)
    throw new Error('the planted text is not where it was put');
  return text.slice(0, s.start) + s.before + text.slice(s.start + s.after.length);
}

/**
 * Copies the port folder to a throw-away folder, plants the mutant there and returns the folder. The original is never
 * written. `dest` must not exist.
 */
export function materialise(
  portDir: string,
  dest: string,
  m: Pick<Mutant, 'file' | 'start' | 'end' | 'before' | 'after'>,
): void {
  fs.cpSync(portDir, dest, {
    recursive: true,
    filter: (src) => !SKIP_DIRS.has(path.basename(src)),
  });
  const f = path.join(dest, m.file);
  fs.writeFileSync(f, plant(fs.readFileSync(f, 'utf8'), m));
}

/** A short one-line form of planted text for tables (the full text stays in the JSON). */
export const brief = (s: string, n = 90): string => {
  const one = s.replace(/\s+/g, ' ').trim();
  return one.length > n ? `${one.slice(0, n - 1)}…` : one;
};
