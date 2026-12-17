import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';

import { listPlaybooks, PLAYBOOK_FOR } from '../discover/playbooks.js';
import type { CatalogEntry } from './catalog.js';
import { parsePackId } from './scaffold.js';

/**
 * The wanted catalogue (packs/wanted.yaml): migration pairs nobody has built yet, for contributors and their agents to
 * pick up. The file holds only what a person decides (the pair, why, how hard, a sample application, a claim). The
 * status of a row is never typed: it is computed here from the packs on disk and the proof ledger, so a pack that lands
 * with a wanted id flips its row without anyone editing the file.
 */

export const WANTED_FILE = 'packs/wanted.yaml';

export const CATEGORIES = {
  'legacy-web': 'Legacy web front end',
  'modern-web': 'Modern web',
  backend: 'Backend / API',
  'full-stack': 'Full-stack',
  cms: 'CMS and e-commerce',
  mobile: 'Mobile',
  desktop: 'Desktop',
  database: 'Database / ORM',
  'build-tooling': 'Build and test tooling',
  language: 'Language and runtime upgrade',
} as const;
export type WantedCategory = keyof typeof CATEGORIES;

/** How the judge would prove the pair today. `gap` = it cannot yet; the entry says why. */
export const PROOF_MODES = {
  web: 'web: pages captured in a browser and compared',
  api: 'api: the same HTTP requests replayed on both sides, responses and database rows compared',
  app: 'app: screens on an iOS simulator or Android emulator compared',
  gap: 'gap: not provable with the judge today',
} as const;
export type WantedProof = keyof typeof PROOF_MODES;

export const DIFFICULTIES = ['S', 'M', 'L'] as const;
export type WantedDifficulty = (typeof DIFFICULTIES)[number];

/** wanted and claimed come from the file; the other three only from the packs and the ledger. */
export const WANTED_STATUSES = ['wanted', 'claimed', 'in progress', 'experimental', 'verified'] as const;
export type WantedStatus = (typeof WANTED_STATUSES)[number];
const DERIVED: readonly string[] = ['in progress', 'experimental', 'verified'];

/** Days a claim lasts without a pull request (CONTRIBUTING.md, "Claim a wanted migration"). */
export const CLAIM_DAYS = 30;

export interface WantedSide {
  /** Framework id as a pack manifest would write it (`spring`, `react`, `jetpack-compose`). */
  framework: string;
  /** Display name, with the real product spelling. */
  name: string;
  /** Stack playbook folder when it differs from the framework id and from PLAYBOOK_FOR (`react` -> `react-web`). */
  stack?: string;
}

export interface WantedEntry {
  id: string;
  category: WantedCategory;
  from: WantedSide;
  to: WantedSide;
  proof: WantedProof;
  /** Required when proof is `gap`: what the judge cannot do yet. */
  gap?: string;
  /** Anything a contributor must know about the proof (a missing profile, a Windows runner). */
  note?: string;
  difficulty: WantedDifficulty;
  difficulty_why: string;
  why: string;
  /** Where the `why` fact can be checked (an end-of-life notice, a deprecation, official docs). */
  source?: string;
  /** A permissively licensed original application to prove the pair on. Checked by hand when added (see the file header). */
  sample?: { url: string; licence: string };
  /** Sides with no stack playbook in stacks/ yet. Must match what the check computes. */
  needs_stack?: ('from' | 'to')[];
  /** The GitHub issue for the pair, once opened (scripts/wanted/open-issues.mjs). */
  issue?: number;
  /** Who claimed it and when (YYYY-MM-DD). Expires after CLAIM_DAYS without a pull request. */
  claim?: { by: string; since: string; pr?: number };
}

export interface WantedFile {
  version: 1;
  /** Proof mode -> the contributor card to follow first. One map, so the cards can move without touching every row. */
  cards: Record<WantedProof, string>;
  /** SPDX ids accepted for `sample.licence`. */
  licences: string[];
  entries: WantedEntry[];
}

export interface WantedRow extends WantedEntry {
  status: WantedStatus;
  /** Card for this row's proof mode. */
  card: string;
  /** The pack folder, once one exists. */
  pack?: string;
  /** A claim older than CLAIM_DAYS with no pull request (only when `now` is given). */
  claimExpired?: boolean;
}

export const wantedPath = (root: string): string => path.join(root, WANTED_FILE);

/** Read packs/wanted.yaml; undefined when the file is not there (an installed package has no packs/wanted.yaml). */
export function loadWanted(root: string): WantedFile | undefined {
  const f = wantedPath(root);
  if (!fs.existsSync(f)) return undefined;
  return YAML.parse(fs.readFileSync(f, 'utf8')) as WantedFile;
}

const SIDE_KEYS = new Set(['framework', 'name', 'stack']);
const ENTRY_KEYS = new Set([
  'id',
  'category',
  'from',
  'to',
  'proof',
  'gap',
  'note',
  'difficulty',
  'difficulty_why',
  'why',
  'source',
  'sample',
  'needs_stack',
  'issue',
  'claim',
]);
const ID_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const HANDLE_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;

/** The stack playbook a side resolves to, or undefined when stacks/ has none. */
export function stackOf(side: WantedSide, playbooks: readonly string[]): string | undefined {
  const id = side.stack ?? PLAYBOOK_FOR[side.framework] ?? side.framework;
  return playbooks.includes(id) ? id : undefined;
}

/**
 * Every problem with the file, as `<id>: <message>`. Deterministic: no network, no clock. `root` is the repository
 * (for stacks/ and the card files).
 */
export function validateWanted(file: WantedFile, root: string, playbooks = listPlaybooks()): string[] {
  const errs: string[] = [];
  const err = (id: string, m: string) => errs.push(`${id}: ${m}`);
  if (file?.version !== 1) errs.push('version must be 1');
  for (const p of Object.keys(PROOF_MODES) as WantedProof[]) {
    const card = file?.cards?.[p];
    if (!card) err('cards', `no card for proof mode ${p}`);
    else if (!fs.existsSync(path.join(root, card.split('#')[0])))
      err('cards', `${p}: ${card} does not exist`);
  }
  const licences = new Set(file?.licences ?? []);
  if (licences.size === 0) err('licences', 'list the accepted SPDX ids');
  if (!Array.isArray(file?.entries) || file.entries.length === 0) {
    errs.push('entries: none');
    return errs;
  }
  const seen = new Set<string>();
  for (const e of file.entries) {
    const id = e?.id ?? '(no id)';
    for (const k of Object.keys(e ?? {})) if (!ENTRY_KEYS.has(k)) err(id, `unknown field "${k}"`);
    if ('status' in (e ?? {}))
      err(id, 'status is never typed: it is computed from the packs and the proof ledger');
    try {
      parsePackId(id);
      if (parsePackId(id).id !== id) err(id, 'id must be lower case');
    } catch (x) {
      err(id, (x as Error).message);
    }
    if (seen.has(id)) err(id, 'duplicate id');
    seen.add(id);
    if (!(e.category in CATEGORIES)) err(id, `category must be one of ${Object.keys(CATEGORIES).join(', ')}`);
    if (!(e.proof in PROOF_MODES)) err(id, `proof must be one of ${Object.keys(PROOF_MODES).join(', ')}`);
    if (e.proof === 'gap' && !e.gap?.trim())
      err(id, 'a gap entry must say what the judge cannot do (gap: ...)');
    if (e.proof !== 'gap' && e.gap) err(id, 'gap is only for proof: gap (use note for remarks)');
    if (!DIFFICULTIES.includes(e.difficulty)) err(id, 'difficulty must be S, M or L');
    for (const k of ['why', 'difficulty_why'] as const) {
      const v = e[k];
      if (typeof v !== 'string' || !v.trim()) err(id, `${k} is required`);
      else if (v.length > 200) err(id, `${k} is one line (at most 200 characters)`);
    }
    if (e.source !== undefined && !/^https:\/\//.test(e.source)) err(id, 'source must be an https URL');
    if (e.sample) {
      if (!/^https:\/\//.test(e.sample.url ?? '')) err(id, 'sample.url must be an https URL');
      if (!licences.has(e.sample.licence))
        err(id, `sample.licence "${e.sample.licence}" is not an accepted licence`);
    }
    const missing: ('from' | 'to')[] = [];
    for (const s of ['from', 'to'] as const) {
      const side = e[s];
      if (!side || typeof side !== 'object') {
        err(id, `${s} is required`);
        continue;
      }
      for (const k of Object.keys(side)) if (!SIDE_KEYS.has(k)) err(id, `${s}: unknown field "${k}"`);
      if (!ID_RE.test(side.framework ?? '')) err(id, `${s}.framework must be a lower-case id`);
      if (!side.name?.trim()) err(id, `${s}.name is required`);
      if (side.stack !== undefined && !playbooks.includes(side.stack))
        err(id, `${s}.stack "${side.stack}" is not a folder in stacks/`);
      if (!stackOf(side, playbooks)) missing.push(s);
    }
    const declared = [...(e.needs_stack ?? [])].sort().join(',');
    if (declared !== missing.sort().join(','))
      err(
        id,
        missing.length
          ? `needs_stack must be [${missing.join(', ')}]: no playbook in stacks/ for ${missing.map((s) => e[s]?.framework).join(' and ')} (set stack: when one covers it)`
          : 'needs_stack lists a side that has a stack playbook: remove it',
      );
    if (e.issue !== undefined && !(Number.isInteger(e.issue) && e.issue > 0))
      err(id, 'issue must be an issue number');
    if (e.claim) {
      if (!HANDLE_RE.test(e.claim.by ?? '')) err(id, 'claim.by must be a GitHub handle');
      if (!DATE_RE.test(e.claim.since ?? '')) err(id, 'claim.since must be YYYY-MM-DD');
      if (e.issue === undefined) err(id, 'a claim needs the issue it was made on');
    }
  }
  return errs;
}

const daysBetween = (a: string, b: Date): number => (b.getTime() - Date.parse(`${a}T00:00:00Z`)) / 86_400_000;

/**
 * Join the catalogue with the packs and the ledger. A pack folder with the row's id decides the status: verified when
 * the ledger says so, experimental when it has a committed proof report, in progress otherwise. Without a pack, a claim
 * makes it claimed. `now` only marks expired claims (the CLI passes it; the site and the tests do not).
 */
export function wantedRows(file: WantedFile, catalog: CatalogEntry[], now?: Date): WantedRow[] {
  const packs = new Map(catalog.map((c) => [c.id, c]));
  return file.entries.map((e) => {
    const pack = packs.get(e.id);
    let status: WantedStatus;
    if (pack)
      status = pack.status === 'experimental' ? (pack.proof ? 'experimental' : 'in progress') : 'verified';
    else status = e.claim ? 'claimed' : 'wanted';
    const claimExpired =
      now && status === 'claimed' && e.claim && !e.claim.pr
        ? daysBetween(e.claim.since, now) > CLAIM_DAYS
        : undefined;
    return {
      ...e,
      status,
      card: file.cards[e.proof],
      ...(pack ? { pack: pack.path } : {}),
      ...(claimExpired ? { claimExpired } : {}),
    };
  });
}

export const isDerived = (s: string): boolean => DERIVED.includes(s);

/** Count of rows per category, in the order of CATEGORIES. */
export function countByCategory(rows: { category: WantedCategory }[]): [WantedCategory, number][] {
  return (Object.keys(CATEGORIES) as WantedCategory[]).map((c) => [
    c,
    rows.filter((r) => r.category === c).length,
  ]);
}
