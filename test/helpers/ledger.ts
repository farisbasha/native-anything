import fs from 'node:fs';
import path from 'node:path';

import {
  ENTRY_SCHEMA,
  type EntryMeta,
  entryFolder,
  LEDGER_REPO,
  type Ledger,
  loadLedger,
  type ProofKind,
  type ProofResult,
  sha256,
} from '../../src/core/ledger/ledger.js';
import { goldReport } from './pack.js';

export interface EntryOptions {
  pack?: string;
  /** The application slug (absent = the pack's first reference application). */
  app?: string;
  /** The recorded original (repository and pinned commit); absent = an entry from before the field. */
  original?: { repo: string; sha: string };
  kind?: ProofKind;
  /** `app` (default), `api` or `web`. */
  mode?: string;
  result?: ProofResult;
  /** A cancelled entry without its `cancelledBy` (a malformed one). */
  noCancelledBy?: boolean;
  recorded?: string;
  runId?: string;
  provenance?: 'attested' | 'migrated';
  /** The report text to store (default: the Streakly gold report, a passing one). */
  report?: string;
  portTree?: string;
  stack?: { id: string; version: string }[];
  /** The surface field of the entry (absent = a legacy entry, read from its workflow or mode). */
  surface?: 'ios' | 'android' | 'web' | 'api';
  /** `run.workflow`, as the publish workflow records it. */
  workflow?: string;
  waivers?: number;
  /** Corrupt the stored report after hashing. */
  tamper?: boolean;
}

let n = 1000;

/** Writes one ledger entry folder under `root` and returns its key. Tests only. */
export function writeEntry(root: string, o: EntryOptions = {}): string {
  const pack = o.pack ?? 'alpha-to-beta';
  const runId = o.runId ?? String(n++);
  const recorded = o.recorded ?? '2026-12-10T00:00:00.000Z';
  const raw = o.report ?? fs.readFileSync(goldReport, 'utf8');
  const parsed = JSON.parse(raw) as { summary?: { verdict?: string }; generated?: string };
  const folder = entryFolder(recorded, runId);
  const dir = path.join(root, pack, folder);
  fs.mkdirSync(dir, { recursive: true });
  const meta: EntryMeta = {
    schema: ENTRY_SCHEMA,
    pack,
    ...(o.app ? { app: o.app } : {}),
    ...(o.original ? { original: o.original } : {}),
    kind: o.kind ?? 'prove',
    mode: o.mode ?? 'app',
    recorded,
    result: o.result ?? (parsed.summary?.verdict === 'pass' ? 'pass' : 'fail'),
    ...(o.surface ? { surface: o.surface } : {}),
    run: {
      id: runId,
      url: `https://github.com/${LEDGER_REPO}/actions/runs/${runId}`,
      ...(o.workflow ? { workflow: o.workflow } : {}),
    },
    judge: { repo: LEDGER_REPO, sha: 'a'.repeat(40) },
    port: { tree: o.portTree },
    report: {
      file: 'report.json',
      sha256: sha256(raw),
      verdict: parsed.summary?.verdict ?? 'pass',
      generated: parsed.generated,
    },
    stack: o.stack ?? [],
    waivers: o.waivers,
    ...(o.result === 'cancelled' && !o.noCancelledBy ? { cancelledBy: 'maintainer' } : {}),
    provenance: o.provenance ?? 'attested',
    ...((o.provenance ?? 'attested') === 'attested'
      ? { attestation: { repo: LEDGER_REPO, subjectDigest: `sha256:${sha256(raw)}` } }
      : {}),
  };
  fs.writeFileSync(path.join(dir, 'meta.json'), JSON.stringify(meta, null, 2));
  fs.writeFileSync(path.join(dir, 'report.json'), o.tamper ? `${raw}\n ` : raw);
  return `${pack}/${folder}`;
}

/** A ledger folder with the given entries, loaded. */
export function ledgerOf(root: string, name: string, entries: EntryOptions[]): Ledger {
  const dir = path.join(root, name);
  fs.mkdirSync(dir, { recursive: true });
  for (const e of entries) writeEntry(dir, e);
  return loadLedger(dir);
}
