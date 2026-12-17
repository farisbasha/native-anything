import fs from 'node:fs';
import path from 'node:path';

import type { Freshness } from '../ledger/freshness.js';
import { type Ledger, loadLedgerFor } from '../ledger/ledger.js';
import { checkPack, isShipped, type PackCheckResult } from './check.js';
import { listPackDirs, type PackMode, type PackSide, type PackStatus } from './manifest.js';

export const REPO_URL = 'https://github.com/farisbasha/rewrite-anything';
export const INDEX_SCHEMA = 'rewrite-anything/pack-index@0';

export interface CatalogEntry {
  id: string;
  title: string;
  mode: PackMode;
  /** A status still typed in pack.yaml (ignored). */
  declared?: PackStatus;
  /** Computed from the proof ledger. */
  status: PackStatus;
  /** Orthogonal flags such as `port-changed`. */
  flags: string[];
  maintainers: string[];
  from: PackSide;
  to: PackSide;
  /** Repo-relative folder, posix separators. */
  path: string;
  /** Repo-relative proof report, when it exists inside the repository. */
  proof?: string;
  reproducedInCi: boolean;
  ciRun?: string;
  /** `attested` (written by the publish workflow) or `migrated` (seeded from the old typed fields), from the ledger entry. */
  provenance?: string;
  /** `shared-user` when the proof ran on a hosted macOS simulator as the runner's own user. */
  isolation?: string;
  /** Date of the proof the status rests on (YYYY-MM-DD). */
  provenOn?: string;
  freshness?: Freshness;
  demotions: string[];
  /** The newest proof of each application the ledger has for this pack (primary first). Failing ones are listed too. */
  applications: {
    name: string;
    surface?: string;
    result: string;
    run: string;
    provenOn: string;
    /** The application name the entry was recorded under, when an application alias counted it here (same original). */
    recordedAs?: string;
  }[];
  /** App packs: what the ledger says of each surface the pack claims, e.g. "iOS ✓, Android ✗ (4/5)". Empty for API packs. */
  surfacesLine: string;
  /** "proven on 2 applications", or what is wrong: "1 of 2 applications pass (driftnote does not)". Empty without a proof. */
  applicationsLine: string;
}

const SURFACE_LABEL: Record<string, string> = { ios: 'iOS', android: 'Android', web: 'Web', api: 'API' };

/** "iOS ✓, Android ✗ (4/5)": one mark per surface the pack claims; a failing one shows its screens, a missing one says so. */
export function surfacesLine(p: PackCheckResult['surfaces']): string {
  // A pack with the one surface `api` (every plain API pack) says nothing extra: the status already is the claim.
  if (!p?.length || (p.length === 1 && p[0].surface === 'api')) return '';
  return p
    .map((x) => {
      const name = SURFACE_LABEL[x.surface] ?? x.surface;
      if (x.state === 'pass') return `${name} ✓`;
      if (x.state === 'missing') return `${name} ✗ (no proof yet)`;
      return `${name} ✗${x.total ? ` (${x.passed ?? 0}/${x.total})` : ''}`;
    })
    .join(', ');
}

/**
 * The wording is the claim: a failing application is named, and one application is "proven on 1 application", not hidden.
 * `apps` has one row per application and surface; an application counts once and passes only when it passes on every surface.
 */
export function applicationsLine(apps: CatalogEntry['applications']): string {
  if (apps.length === 0) return '';
  const passes = new Map<string, boolean>();
  for (const a of apps) passes.set(a.name, (passes.get(a.name) ?? true) && a.result === 'pass');
  const names = [...passes.keys()];
  const bad = names.filter((n) => !passes.get(n));
  const noun = (n: number) => `${n} application${n === 1 ? '' : 's'}`;
  // an entry an application alias counted is never shown as if it had been recorded under the application's own name
  const aliased = apps
    .filter((a) => a.recordedAs !== undefined)
    .map((a) => `${a.surface ? `${a.surface} ` : ''}entry recorded as ${a.recordedAs}, same original`);
  const note = aliased.length ? ` (${aliased.join('; ')})` : '';
  if (bad.length === 0) return `proven on ${noun(names.length)}${note}`;
  return `${names.length - bad.length} of ${noun(names.length)} pass (${bad.join(', ')} ${bad.length === 1 ? 'does' : 'do'} not)${note}`;
}

export interface CatalogOptions {
  now?: Date;
  /** The proof ledger. Default: `--ledger`-less lookup (`RWA_LEDGER`, then `<root>/proofs`); none found = nothing is verified. */
  ledger?: Ledger;
}

const posix = (p: string): string => p.split(path.sep).join('/');

function applications(r: PackCheckResult): CatalogEntry['applications'] {
  return (r.proof?.applications ?? []).map((a) => ({
    name: a.app || 'first application',
    surface: a.surface,
    result: a.result,
    run: a.run,
    provenOn: a.recorded.slice(0, 10),
    ...(a.recordedAs !== undefined ? { recordedAs: a.recordedAs } : {}),
  }));
}

function entryOf(root: string, r: PackCheckResult): CatalogEntry {
  const m = r.manifest;
  if (!m || !r.effective)
    throw new Error(`pack ${path.relative(root, r.dir)} is invalid: run \`rwa pack check\` first`);
  let proof: string | undefined;
  if (m.proof?.report) {
    const abs = path.resolve(r.dir, m.proof.report);
    const rel = path.relative(root, abs);
    if (!rel.startsWith('..') && !path.isAbsolute(rel) && fs.existsSync(abs)) proof = posix(rel);
  }
  return {
    id: m.id,
    title: m.title,
    mode: m.mode,
    declared: r.declared,
    status: r.effective,
    flags: r.flags,
    maintainers: m.maintainers,
    from: m.from,
    to: m.to,
    path: posix(path.relative(root, r.dir)),
    proof,
    reproducedInCi: !!r.proof,
    ciRun: r.proof?.run,
    provenance: r.proof?.provenance,
    isolation: r.proof?.isolation,
    provenOn: r.proof?.recorded.slice(0, 10),
    freshness: r.freshness,
    demotions: r.demotions,
    applications: applications(r),
    applicationsLine: applicationsLine(applications(r)),
    surfacesLine: surfacesLine(r.surfaces),
  };
}

/** Reads every pack under `<root>/packs`, sorted by id. Throws if one is invalid. */
export function buildCatalog(root: string, opts: CatalogOptions = {}): CatalogEntry[] {
  const ledger = opts.ledger ?? loadLedgerFor(root);
  return listPackDirs(root)
    .map((d) => entryOf(root, checkPack(d, { now: opts.now, ledger })))
    .sort((a, b) => a.id.localeCompare(b.id));
}

const cell = (s: string): string => s.replace(/\|/g, '\\|');
const side = (s: PackSide): string => `${s.framework}: ${s.tested_versions.join(', ')}`;

const rate = (e: CatalogEntry): string => {
  const f = e.freshness;
  if (!f?.items) return 'no proof yet';
  const flaky = f.flaky.length ? `, ${f.flaky.length} flaky item${f.flaky.length === 1 ? '' : 's'}` : '';
  return `${f.items.passed}/${f.items.total} items pass, last ${f.items.runs} run${f.items.runs === 1 ? '' : 's'}${flaky}`;
};

/**
 * Per pack: the stack versions of the latest proof with its date against the newest versions the monthly fresh run saw,
 * the waiver count and the pass rate. One green badge over an old proof is how the claim would quietly stop being true.
 */
export function renderMatrix(entries: CatalogEntry[]): string {
  const rows: string[] = [];
  for (const e of entries) {
    const f = e.freshness;
    if (!f || f.matrix.length === 0) continue;
    for (const [i, r] of f.matrix.entries()) {
      const cur = r.current
        ? `${r.current} (${r.currentOn}, ${r.currentResult === 'pass' ? 'passes' : 'does not pass'})`
        : 'not checked yet';
      rows.push(
        `| ${i === 0 ? `[${e.id}](${e.path})` : ''} | ${cell(r.id)} | ${cell(r.proven)} | ${r.provenOn} | ${cell(cur)} | ${
          i === 0 ? `${f.waivers ?? 0} | ${rate(e)} | ${cell(f.notes.join('; ') || 'none')}` : ' |  | '
        } |`,
      );
    }
  }
  if (rows.length === 0) return '';
  return `
## Version matrix

What each proof ran on, against the newest versions the monthly fresh run found. \`stale\` means the proof is older than
120 days or the newest versions fail; \`demoted\` means the latest scheduled proof did not pass; \`unmaintained\` means no
maintainer answered the failure issue for 60 days. Dates come from the [proof ledger](docs/proof-ledger.md).

| Pack | Stack | Proven on | Proof date | Newest seen | Waivers | Pass rate | Flags |
| --- | --- | --- | --- | --- | --- | --- | --- |
${rows.join('\n')}
`;
}

/** The pack catalog (Markdown). Generated on demand, never committed. Deterministic for a given ledger: dates appear only in the version matrix, never absolute paths. */
export function renderCatalog(entries: CatalogEntry[]): string {
  const rows = entries.map((e) => {
    const status = [
      e.isolation === 'shared-user' ? `${e.status} (hosted macOS, shared user)` : e.status,
      ...e.flags,
    ].join(', ');
    const how = e.provenance === 'migrated' ? 'reproduced in CI, not yet attested' : 'attested proof run';
    const run = e.reproducedInCi && e.ciRun ? `[${how}](${e.ciRun})` : 'no ledger entry';
    const base = e.proof ? `[report](${e.proof}), ${run}` : e.reproducedInCi ? run : 'none yet';
    const withApps = e.applicationsLine ? `${base}; ${e.applicationsLine}` : base;
    const proof = e.surfacesLine ? `${withApps}; ${e.surfacesLine}` : withApps;
    return `| [${e.id}](${e.path}) | ${e.mode} | ${status} | ${e.maintainers
      .map((m) => `[@${m}](https://github.com/${m})`)
      .join(', ')} | ${cell(`${side(e.from)}; ${side(e.to)}`)} | ${proof} |`;
  });
  return `# Packs

Generated by \`rwa pack catalog\` from each pack's \`pack.yaml\`. Not committed: build it locally or read it on the docs site.

A pack is the unit of contribution: knowledge an agent follows to port one pair, in one fixed shape
(see [WRITING-A-PACK.md](docs/packs/WRITING-A-PACK.md) and [STYLE.md](docs/packs/STYLE.md)). Status is
computed from the proof ledger by \`rwa pack check\`, never typed into a pack (see [proof ledger](docs/proof-ledger.md)):

- **experimental**: structurally valid. Not shipped in the npm package; read it in this repository.
- **verified**: the latest proof, run by this project's own workflow on a registered reference, passed and is in the ledger.
- **stable**: verified, two or more maintainers, and three passing proofs in a row (at least two scheduled re-proofs) from the last 180 days.

| Pack | Mode | Status | Maintainers | Tested versions | Proof |
| --- | --- | --- | --- | --- | --- |
${rows.join('\n')}
${renderMatrix(entries)}
Want one that is not here? Ask in [Discussions](${REPO_URL}/discussions/new?category=migration-requests)
or [write the pack](docs/packs/WRITING-A-PACK.md).
`;
}

/** Small JSON index that ships in the npm package (metadata only, no pack content). */
export function renderIndex(entries: CatalogEntry[]): string {
  const packs = entries.map((e) => ({
    id: e.id,
    title: e.title,
    mode: e.mode,
    status: e.status,
    shipped: isShipped(e.status) && !e.flags.includes('archived'),
    from: e.from,
    to: e.to,
    maintainers: e.maintainers,
    url: `${REPO_URL}/tree/main/${e.path}`,
  }));
  return `${JSON.stringify({ schema: INDEX_SCHEMA, packs }, null, 2)}\n`;
}

export interface PackIndexEntry {
  id: string;
  title: string;
  mode: PackMode;
  status: PackStatus;
  shipped: boolean;
  from: PackSide;
  to: PackSide;
  maintainers: string[];
  url: string;
}

/** Copies shippable packs (verified or stable), without their `examples/`, into `outDir/<id>` and writes `outDir/index.json`. */
export function stagePacks(
  root: string,
  outDir: string,
  opts: CatalogOptions = {},
): { shipped: string[]; skipped: string[] } {
  const entries = buildCatalog(root, opts);
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  const shipped: string[] = [];
  const skipped: string[] = [];
  for (const e of entries) {
    if (isShipped(e.status) && !e.flags.includes('archived')) {
      // examples/ stays in the repository: it holds sample ports, some under their original's copyleft licence (card
      // contrib.pack.07), and nothing in an installed package reads it
      const src = path.join(root, e.path);
      fs.cpSync(src, path.join(outDir, e.id), {
        recursive: true,
        filter: (f) => path.relative(src, f).split(path.sep)[0] !== 'examples',
      });
      shipped.push(e.id);
    } else skipped.push(e.id);
  }
  fs.writeFileSync(path.join(outDir, 'index.json'), renderIndex(entries));
  return { shipped, skipped };
}

/** Pack metadata for `assess`: the repo's packs/ when present, else the index shipped in the npm package. */
export function loadPackIndex(): PackIndexEntry[] {
  const root = path.resolve(import.meta.dirname, '../../../..');
  try {
    if (fs.existsSync(path.join(root, 'packs')))
      return (JSON.parse(renderIndex(buildCatalog(root))) as { packs: PackIndexEntry[] }).packs;
    const f = path.join(root, 'dist', 'packs', 'index.json');
    if (fs.existsSync(f))
      return (JSON.parse(fs.readFileSync(f, 'utf8')) as { packs: PackIndexEntry[] }).packs;
  } catch {
    /* an unreadable index only means no pack recommendations */
  }
  return [];
}
