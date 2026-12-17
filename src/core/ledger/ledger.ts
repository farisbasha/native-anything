import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/**
 * The proof ledger: results of proof runs, kept outside `main`, written only by the privileged publish workflow
 * (`.github/workflows/prove-publish.yml`). Status is computed from it, never from a field a contributor types.
 *
 * Layout of a ledger folder (the root of the `proofs` branch, or a checkout of it):
 *   <pack-id>/<date>-<run-id>[-<app>]/meta.json     who ran what, on which commits, with which stack versions
 *   <pack-id>/<date>-<run-id>[-<app>]/report.json   the proof report, covered by a GitHub artifact attestation
 * `-<app>` is there when the entry names an application, so one run can prove several applications of a pack. Readers take
 * any folder name; the entry's own meta.json says which application it is.
 *
 * Internal module: the stable surface is `rwa ledger` and `rwa pack check --ledger`.
 */

/** The one place that names the trusted repository (the organisation move is a one-line change). */
export const LEDGER_REPO = 'farisbasha/rewrite-anything';
export const LEDGER_BRANCH = 'proofs';
export const ENTRY_SCHEMA = 'rewrite-anything/proof-entry@0';

/** `prove`: a maintainer-dispatched proof. `repro`: weekly rerun on locked inputs. `fresh`: monthly, newest stack versions. */
export type ProofKind = 'prove' | 'repro' | 'fresh';
/**
 * `cancelled`: a maintainer cancelled the run before it finished and no screen or request had failed by then (`add.ts`). It is
 * shown, but it does not decide the status: the proof before it still does (status.ts). A run that timed out is not cancelled.
 */
export type ProofResult = 'pass' | 'fail' | 'error' | 'cancelled';
/** `attested`: written by the publish workflow with a GitHub artifact attestation. `migrated`: seeded from the old typed fields. */
export type Provenance = 'attested' | 'migrated';

/**
 * What a proof ran against: the two mobile proof workflows (`ios`, `android`), the browser (`web`, web proofs: pages) or an HTTP
 * backend (`api`, API proofs: endpoints). A pack that is proven by more than one (a full-stack pack: web and api) is verified
 * only when the newest proof of every surface it claims passes.
 */
export type Surface = 'ios' | 'android' | 'web' | 'api';
export const SURFACES: readonly Surface[] = ['ios', 'android', 'web', 'api'];
export const isSurface = (v: unknown): v is Surface => SURFACES.includes(v as Surface);

/**
 * The surface a proof workflow stands for. The publish workflow passes the name of the run it is recording
 * (`github.event.workflow_run.name`), so this comes from the workflow, never from a file the run uploaded.
 */
export const WORKFLOW_SURFACE: Readonly<Record<string, Surface>> = {
  'iOS proof (hosted macOS)': 'ios',
  'Android proof (hosted emulator)': 'android',
  'Web proof (hosted)': 'web',
  'API proof (hosted)': 'api',
};

export interface StackVersion {
  id: string;
  version: string;
}

export interface EntryMeta {
  schema: typeof ENTRY_SCHEMA;
  pack: string;
  /**
   * The application this proof was run on, as a short slug (`driftnote`). Absent on entries from before the field existed:
   * those are the pack's first (reference) application. A pack is "proven on N applications" for N distinct values, and
   * `verified` needs the newest proof of EVERY application to pass (status.ts).
   */
  app?: string;
  /**
   * The original the proof ran against: its repository and the pinned commit, written by the judge-side meta scripts from
   * the judge checkout (an API proof's `pins.env`, a web proof's `original`). Absent on entries from before the field
   * existed. An application alias (`applicationAliases` in pack.yaml) is accepted only between entries that record the same one.
   */
  original?: OriginalRef;
  kind: ProofKind;
  mode: string;
  /**
   * What the proof ran against: set by `rwa ledger add` from the workflow that was recorded, never from the uploaded file.
   * Entries written before the field existed read as the surface their workflow implies (`entrySurface`).
   */
  surface?: Surface;
  /** ISO time the entry was written. */
  recorded: string;
  result: ProofResult;
  run: { id: string; url: string; workflow?: string; attempt?: number };
  /** The commit that supplied rwa, the config, the rig and the pins (must be on main). */
  judge: { repo: string; sha: string };
  /** The port that was judged: its source commit and the git tree hash of its folder. */
  port: { sha?: string; tree?: string; pr?: number };
  report: { file: string; sha256: string; verdict: string; generated?: string };
  /** Versions the run used (stack ids from the stacks registry). */
  stack: StackVersion[];
  provenance: Provenance;
  attestation?: { repo: string; subjectDigest: string };
  /** Set when the port ran as the runner's own user (hosted macOS simulator): the catalog shows it next to `verified`. */
  isolation?: 'shared-user';
  /** Who cancelled the run, for a `cancelled` entry (from the run's own annotation, never from the artifact). */
  cancelledBy?: string;
  /** Waivers the report lists; counted against the cap. */
  waivers?: number;
  /** Pass counts per item over the runs of this entry, when the report has them. */
  note?: string;
}

export interface LedgerEntry {
  /** `<pack>/<entry-folder>`. */
  key: string;
  dir: string;
  meta: EntryMeta;
  /** The report, parsed; undefined when the file is missing or the hash does not match. */
  report?: unknown;
  /** Problems that stop the entry from counting. */
  problems: string[];
  /** True when the entry may count toward a status. */
  counts: boolean;
}

/** Markers the scheduled sweep writes next to a pack's entries: `<pack>/unmaintained.json`, `<pack>/archived.json`. */
export interface Marker {
  since: string;
  issue?: number;
}

export interface Ledger {
  root?: string;
  /** Pack id to markers (`unmaintained`, `archived`). */
  markers: Record<string, { unmaintained?: Marker; archived?: Marker }>;
  entries: LedgerEntry[];
  /** Folders that looked like entries but were unreadable, with the reason. */
  skipped: { key: string; reason: string }[];
  /** Entries of one pack, newest first. */
  forPack(id: string): LedgerEntry[];
}

export const sha256 = (data: Buffer | string): string => createHash('sha256').update(data).digest('hex');

export function makeLedger(
  entries: LedgerEntry[],
  root?: string,
  skipped: Ledger['skipped'] = [],
  markers: Ledger['markers'] = {},
): Ledger {
  const sorted = [...entries].sort((a, b) =>
    b.meta.recorded === a.meta.recorded
      ? b.key.localeCompare(a.key)
      : b.meta.recorded.localeCompare(a.meta.recorded),
  );
  return {
    root,
    markers,
    entries: sorted,
    skipped,
    forPack: (id) => sorted.filter((e) => e.meta.pack === id),
  };
}

export const emptyLedger = (): Ledger => makeLedger([]);

const KINDS = new Set(['prove', 'repro', 'fresh']);
const RESULTS = new Set(['pass', 'fail', 'error', 'cancelled']);
const PROVENANCE = new Set(['attested', 'migrated']);
/** The application of an entry without an `app` field: the pack's first reference application. */
export const PRIMARY_APP = '';
export const entryApp = (e: LedgerEntry): string => e.meta.app ?? PRIMARY_APP;
/**
 * The surface of an entry: its own field, else the one its workflow implies, else its mode (`api` and `web` entries; the
 * scheduled re-proofs carry the workflow of the schedule), else the single mobile stack id an app proof records (`ios` or
 * `android`). Undefined when it cannot be told: such an entry decides nothing for a pack that declares surfaces.
 */
export function entrySurface(e: LedgerEntry): Surface | undefined {
  if (e.meta.surface) return e.meta.surface;
  const w = e.meta.run.workflow;
  if (w && WORKFLOW_SURFACE[w]) return WORKFLOW_SURFACE[w];
  if (e.meta.mode === 'api' || e.meta.mode === 'web') return e.meta.mode;
  if (e.meta.mode !== 'app') return undefined;
  const ids = e.meta.stack.map((x) => x.id);
  const mobile = (['ios', 'android'] as const).filter((p) => ids.includes(p));
  return mobile.length === 1 ? mobile[0] : undefined;
}
export const APP_SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const isStr = (v: unknown): v is string => typeof v === 'string' && v.length > 0;
const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/** Structural check of a meta.json read as data. Returns the problems found (empty = well formed). */
/** The original a proof ran against: repository URL and the full commit it was pinned to. */
export interface OriginalRef {
  repo: string;
  sha: string;
}

/** Problems of a recorded original (empty when it is a repository URL and a full 40-character commit). */
export function originalProblems(o: unknown): string[] {
  if (!isObj(o)) return ['original must be { repo, sha }'];
  const p: string[] = [];
  if (!isStr(o.repo) || !/^https:\/\/[^\s]+$/.test(o.repo as string))
    p.push('original.repo must be an https URL');
  if (!isStr(o.sha) || !/^[0-9a-f]{40}$/.test(o.sha as string))
    p.push('original.sha must be a full 40-character commit');
  return p;
}

export function validateMeta(m: unknown, pack?: string): string[] {
  const p: string[] = [];
  if (!isObj(m)) return ['meta.json is not an object'];
  if (m.schema !== ENTRY_SCHEMA) p.push(`schema must be ${ENTRY_SCHEMA}`);
  if (!isStr(m.pack) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(m.pack)) p.push('pack is missing or malformed');
  else if (pack && m.pack !== pack) p.push(`pack "${m.pack}" does not match its folder "${pack}"`);
  if (m.app !== undefined && (!isStr(m.app) || !APP_SLUG.test(m.app as string)))
    p.push('app must be a lower-case slug such as "driftnote"');
  if (m.surface !== undefined && !isSurface(m.surface)) p.push('surface must be ios, android, web or api');
  if (m.original !== undefined) p.push(...originalProblems(m.original));
  if (!KINDS.has(m.kind as string)) p.push('kind must be prove, repro or fresh');
  if (!RESULTS.has(m.result as string)) p.push('result must be pass, fail, error or cancelled');
  if ((m.result === 'cancelled') !== isStr(m.cancelledBy))
    p.push('cancelledBy is set exactly when the result is cancelled');
  if (!PROVENANCE.has(m.provenance as string)) p.push('provenance must be attested or migrated');
  if (!isStr(m.recorded) || Number.isNaN(Date.parse(m.recorded as string))) p.push('recorded is not a date');
  if (!isObj(m.run) || !isStr(m.run.id) || !isStr(m.run.url)) p.push('run needs id and url');
  else if (!new RegExp(`^https://github\\.com/${LEDGER_REPO}/actions/runs/[0-9]+`).test(m.run.url as string))
    p.push(`run.url must be a run of ${LEDGER_REPO}`);
  if (!isObj(m.judge) || !isStr(m.judge.sha) || m.judge.repo !== LEDGER_REPO)
    p.push(`judge must name ${LEDGER_REPO} and a commit`);
  if (!isObj(m.port)) p.push('port is missing');
  if (!isObj(m.report) || !isStr(m.report.sha256) || !isStr(m.report.verdict) || !isStr(m.report.file))
    p.push('report needs file, sha256 and verdict');
  else if (/[\\/]|^\.\.?$/.test(m.report.file as string)) p.push('report.file must be a plain file name');
  if (!Array.isArray(m.stack)) p.push('stack must be a list');
  if (m.provenance === 'attested' && !isObj(m.attestation))
    p.push('an attested entry needs an attestation block');
  return p;
}

/** Reads one entry folder. Never throws. */
export function readEntry(root: string, pack: string, folder: string): LedgerEntry | { skip: string } {
  const dir = path.join(root, pack, folder);
  const key = `${pack}/${folder}`;
  let meta: unknown;
  try {
    meta = JSON.parse(fs.readFileSync(path.join(dir, 'meta.json'), 'utf8'));
  } catch {
    return { skip: 'meta.json is missing or not JSON' };
  }
  const problems = validateMeta(meta, pack);
  if (problems.length && !isObj(meta)) return { skip: problems[0] };
  const m = meta as EntryMeta;
  let report: unknown;
  if (problems.length === 0) {
    try {
      const raw = fs.readFileSync(path.join(dir, m.report.file));
      if (sha256(raw) !== m.report.sha256) problems.push('report.json does not match the recorded sha256');
      else report = JSON.parse(raw.toString('utf8'));
    } catch {
      problems.push('report file is missing or not JSON');
    }
  }
  return { key, dir, meta: m, report, problems, counts: problems.length === 0 };
}

/** Reads every `<pack>/<entry>/meta.json` under `root`. */
export function loadLedger(root: string): Ledger {
  const dir = path.resolve(root);
  const entries: LedgerEntry[] = [];
  const skipped: Ledger['skipped'] = [];
  const markers: Ledger['markers'] = {};
  if (!fs.existsSync(dir)) return makeLedger([], dir);
  for (const pack of fs.readdirSync(dir, { withFileTypes: true })) {
    if (!pack.isDirectory() || pack.name.startsWith('.')) continue;
    for (const k of ['unmaintained', 'archived'] as const) {
      const f = path.join(dir, pack.name, `${k}.json`);
      if (!fs.existsSync(f)) continue;
      try {
        const m = JSON.parse(fs.readFileSync(f, 'utf8')) as Marker;
        if (typeof m.since === 'string' && !Number.isNaN(Date.parse(m.since)))
          markers[pack.name] = { ...markers[pack.name], [k]: m };
      } catch {
        skipped.push({ key: `${pack.name}/${k}.json`, reason: 'not JSON' });
      }
    }
    for (const f of fs.readdirSync(path.join(dir, pack.name), { withFileTypes: true })) {
      if (!f.isDirectory()) continue;
      const r = readEntry(dir, pack.name, f.name);
      if ('skip' in r) skipped.push({ key: `${pack.name}/${f.name}`, reason: r.skip });
      else entries.push(r);
    }
  }
  return makeLedger(entries, dir, skipped, markers);
}

/** `--ledger <dir>`, then `RWA_LEDGER`, then `<root>/proofs` when it exists. */
export function resolveLedgerDir(root: string, flag?: string): string | undefined {
  const c = flag ?? process.env.RWA_LEDGER ?? path.join(root, 'proofs');
  return fs.existsSync(c) && fs.statSync(c).isDirectory() ? path.resolve(c) : undefined;
}

export const loadLedgerFor = (root: string, flag?: string): Ledger => {
  const d = resolveLedgerDir(root, flag);
  return d ? loadLedger(d) : emptyLedger();
};

/** Entries that count, newest first, of the proof kinds that decide status (`prove`, `repro`). */
export const decidingEntries = (l: Ledger, pack: string): LedgerEntry[] =>
  proofEntries(l, pack).filter((e) => e.meta.result !== 'cancelled');

/** Entries that count, newest first, of the kinds that decide status, cancelled ones included. */
export const proofEntries = (l: Ledger, pack: string): LedgerEntry[] =>
  l.forPack(pack).filter((e) => e.counts && (e.meta.kind === 'prove' || e.meta.kind === 'repro'));

/**
 * Folder name for a new entry: `2026-12-16-<run-id>`, plus `-<app>` for a proof of a named application (one run of the web proof
 * can prove two applications of the same pack, and each needs its own entry). Entries of the first application keep the old name.
 */
export const entryFolder = (recorded: string, runId: string, app?: string): string =>
  `${recorded.slice(0, 10)}-${runId.replace(/[^0-9a-z]/gi, '')}${app ? `-${app.replace(/[^0-9a-z-]/gi, '')}` : ''}`;
