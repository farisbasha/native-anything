import fs from 'node:fs';
import path from 'node:path';

import { type PackManifest, parseManifest } from '../packs/manifest.js';

export type ItemStatus = 'pass' | 'candidate' | 'close' | 'fail';

export interface ReportItem {
  id: string;
  label: string;
  status: ItemStatus;
  /** Ink match, app mode only. */
  ink?: number;
  firstInk?: number;
}

/** Numbers read from a committed parity report (schema v0). Posters never carry numbers from anywhere else. */
export interface ReportFacts {
  kind: 'report';
  title: string;
  mode: 'app' | 'api' | 'lib';
  from?: string;
  to?: string;
  unit: string;
  total: number;
  pass: number;
  candidate: number;
  close: number;
  fail: number;
  items: ReportItem[];
  generated: string;
  /** Repo-relative path of the report, for the poster footer. */
  source: string;
  noise?: { status: string; total?: number; differing?: number; runs?: number };
  environment: string;
  thresholds?: { inkMatch?: number; closeInkMatch?: number };
}

/** Numbers parsed from the tables of a pack's committed proof README (packs with no v0 report). */
export interface ProseFacts {
  kind: 'prose';
  rows: { label: string; value: string; good: boolean }[];
  source: string;
}

export type Facts = ReportFacts | ProseFacts;

export interface SelftestFacts {
  planted: { mutations: number; trials: number; caught: number; catchRate: number };
  benign: { probes: number; trials: number; falseAlarms: number };
  clean: { pairs: number; falseAlarms: number };
  real: { defects: number; caught: number };
  fullyCaught: number;
  missed: string[];
  noiseStatus: string;
  source: string;
  fixture: string;
}

const posix = (p: string): string => p.split(path.sep).join('/');

function readJson(abs: string): any {
  return JSON.parse(fs.readFileSync(abs, 'utf8'));
}

const FRAMEWORK_LABEL: Record<string, string> = {
  'react-native-expo': 'React Native / Expo',
  'react-web': 'React (web)',
  swiftui: 'SwiftUI',
  'jetpack-compose': 'Jetpack Compose',
  expo: 'Expo',
  gin: 'Gin',
  express: 'Express',
  flask: 'Flask',
};
export const frameworkLabel = (id?: string): string | undefined =>
  id ? (FRAMEWORK_LABEL[id] ?? id.replace(/-/g, ' ')) : undefined;

export function loadReportFacts(root: string, rel: string, labels: Record<string, string> = {}): ReportFacts {
  const abs = path.resolve(root, rel);
  const r = readJson(abs);
  const s = r.summary;
  const items: ReportItem[] = (r.results as any[]).map((x) => ({
    id: x.id,
    label: labels[x.id] ?? x.id,
    status: x.status,
    ink: typeof x.metrics?.inkMatch === 'number' ? x.metrics.inkMatch : undefined,
    firstInk: typeof x.metrics?.firstInkMatch === 'number' ? x.metrics.firstInkMatch : undefined,
  }));
  const env = r.environment ?? {};
  const bits: string[] = [];
  if (env.device) bits.push(String(env.tools?.device ?? env.device));
  if (env.tools?.ios) bits.push(`iOS ${env.tools.ios}`);
  if (env.appearance) bits.push(`${env.appearance} mode`);
  const nf = r.noiseFloor ?? {};
  return {
    kind: 'report',
    title: r.title,
    mode: r.mode,
    from: frameworkLabel(r.direction?.from?.framework),
    to: frameworkLabel(r.direction?.to?.framework),
    unit: r.boundary?.unit ?? '',
    total: s.total,
    pass: s.pass,
    candidate: s.candidate ?? 0,
    close: s.close ?? 0,
    fail: s.fail ?? 0,
    items,
    generated: String(r.generated).slice(0, 10),
    source: posix(path.relative(root, abs)),
    noise: nf.status
      ? { status: nf.status, total: nf.total, differing: nf.differing, runs: nf.runs }
      : undefined,
    environment: bits.join(' · '),
    thresholds: r.comparator?.thresholds,
  };
}

/** Markdown tables of a proof README as header + rows. */
function tables(md: string): { head: string[]; rows: string[][] }[] {
  const out: { head: string[]; rows: string[][] }[] = [];
  const ls = md.split('\n');
  for (let i = 0; i < ls.length - 1; i++) {
    if (/^\|.*\|\s*$/.test(ls[i]) && /^\|[\s:|-]+\|\s*$/.test(ls[i + 1])) {
      const cells = (l: string): string[] =>
        l
          .trim()
          .replace(/^\||\|$/g, '')
          .split('|')
          .map((c) => c.trim());
      const t = { head: cells(ls[i]), rows: [] as string[][] };
      let j = i + 2;
      while (j < ls.length && /^\|.*\|\s*$/.test(ls[j])) t.rows.push(cells(ls[j++]));
      out.push(t);
      i = j;
    }
  }
  return out;
}

/** Counts PASS rows of a "Verdict" table and "yes" rows of a "Caught" table. Returns undefined when neither exists. */
export function loadProseFacts(root: string, rel: string): ProseFacts | undefined {
  const abs = path.resolve(root, rel);
  if (!fs.existsSync(abs)) return undefined;
  const md = fs.readFileSync(abs, 'utf8');
  const rows: ProseFacts['rows'] = [];
  for (const t of tables(md)) {
    const vi = t.head.findIndex((h) => /^verdict$/i.test(h));
    if (vi >= 0 && t.rows.length) {
      const pass = t.rows.filter((r) => /^pass$/i.test(r[vi])).length;
      rows.push({
        label: 'States that pass',
        value: `${pass} of ${t.rows.length}`,
        good: pass === t.rows.length,
      });
    }
    const ci = t.head.findIndex((h) => /^caught$/i.test(h));
    if (ci >= 0 && t.rows.length) {
      const yes = t.rows.filter((r) => /^yes$/i.test(r[ci])).length;
      rows.push({
        label: 'Seeded defects caught',
        value: `${yes} of ${t.rows.length}`,
        good: yes === t.rows.length,
      });
    }
  }
  return rows.length ? { kind: 'prose', rows, source: posix(path.relative(root, abs)) } : undefined;
}

export function loadSelftestFacts(root: string, rel = 'docs/trust/selftest.json'): SelftestFacts {
  const abs = path.resolve(root, rel);
  const j = readJson(abs);
  const s = j.summary;
  return {
    planted: s.planted,
    benign: s.benign,
    clean: s.clean,
    real: s.real,
    fullyCaught: s.fullyCaught,
    missed: s.missedIds,
    noiseStatus: j.noiseFloor?.status ?? 'not-measured',
    source: posix(path.relative(root, abs)),
    fixture: 'Streakly, iPhone 16, 5 recorded screens',
  };
}

export interface PosterSpec {
  title: string;
  subtitle?: string;
  from?: { label: string };
  to?: { label: string };
  /** Screen or request ids -> short names shown on the poster. */
  labels?: Record<string, string>;
  /** Name of the sample the proof ran on, e.g. "Streakly". */
  example?: string;
}

export interface PackPoster {
  manifest: PackManifest;
  spec: PosterSpec;
  facts?: Facts;
  dir: string;
}

/** Reads packs/<id>/pack.yaml + poster.json and the numbers behind them. */
export function loadPackPoster(root: string, idOrDir: string): PackPoster {
  const dir = fs.existsSync(path.join(path.resolve(idOrDir), 'pack.yaml'))
    ? path.resolve(idOrDir)
    : path.join(root, 'packs', idOrDir);
  if (!fs.existsSync(path.join(dir, 'pack.yaml'))) throw new Error(`no pack "${idOrDir}" (looked in ${dir})`);
  const parsed = parseManifest(fs.readFileSync(path.join(dir, 'pack.yaml'), 'utf8'));
  if (!parsed.ok) throw new Error(`pack.yaml is invalid:\n  ${parsed.errors.join('\n  ')}`);
  const manifest = parsed.manifest;
  const spec = readJson(path.join(dir, manifest.entry?.poster ?? 'poster.json')) as PosterSpec;
  let facts: Facts | undefined;
  if (manifest.proof.report) {
    const abs = path.resolve(dir, manifest.proof.report);
    if (fs.existsSync(abs)) facts = loadReportFacts(root, posix(path.relative(root, abs)), spec.labels);
  }
  if (!facts) {
    const readme = path.join(dir, 'proof', 'README.md');
    facts = loadProseFacts(root, posix(path.relative(root, readme)));
  }
  return { manifest, spec, facts, dir };
}

export const PLATFORM_LABEL: Record<string, string> = { ios: 'iOS', android: 'Android', web: 'Web' };
