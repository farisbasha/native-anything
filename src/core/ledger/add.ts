import fs from 'node:fs';
import path from 'node:path';

import { validateParityReport } from '../schema/validate.js';
import {
  APP_SLUG,
  ENTRY_SCHEMA,
  type EntryMeta,
  entryFolder,
  LEDGER_REPO,
  type OriginalRef,
  originalProblems,
  type ProofKind,
  type ProofResult,
  type StackVersion,
  sha256,
  validateMeta,
  WORKFLOW_SURFACE,
} from './ledger.js';

/**
 * What the judge job leaves next to the report (`scripts/api-proof/meta.mjs`). It is data from a run, never trusted
 * for the verdict: the publish step recomputes the result from the report itself.
 */
export interface ProofMeta {
  pack: string;
  /** The application the proof ran on (slug), when it is not the pack's first reference application. */
  app?: string;
  /** The original the proof ran against, from the judge checkout (repository and pinned commit). */
  original?: OriginalRef;
  kind: ProofKind;
  mode: string;
  judgeSha: string;
  portSha?: string;
  portTree?: string;
  /** The pull request whose port was judged, when a maintainer named one. */
  pr?: number;
  /** `shared-user` for iOS proofs (the simulator app runs as the runner's user). */
  isolation?: string;
  stack?: StackVersion[];
}

export interface AddOptions {
  /** Folder the judge job uploaded: `proof-report.v0.json` (optional when the run crashed) and `proof-meta.json`. */
  artifactDir: string;
  /** The ledger folder to write into (a checkout of the `proofs` branch). */
  ledgerDir: string;
  run: { id: string; url: string; workflow?: string; attempt?: number };
  now?: Date;
  /** Asked once with the judge commit; must say whether it is reachable from main (the judge must be trusted code). */
  judgeOnMain: (sha: string) => boolean;
  /**
   * Set when a person cancelled the run (the login, read by the publish workflow from the run's own annotation). With a valid
   * report that does not pass, the entry is a `fail`: what had failed before the cancel counts. Otherwise it is `cancelled`.
   */
  cancelledBy?: string;
  /** The workflow event that started the judged run: only these may write the ledger. */
  event: string;
}

export interface AddResult {
  dir: string;
  folder: string;
  meta: EntryMeta;
  /** Path of the report to attest. */
  reportPath: string;
}

export const WRITER_EVENTS = new Set(['workflow_dispatch', 'schedule']);
const REPORT_NAMES = ['proof-report.v0.json', 'parity-report.v0.json'];

/**
 * Turns one judge-job artifact into a ledger entry. Throws (writing nothing) when the run may not write the ledger:
 * a pull request event, a judge commit that is not on main, a malformed meta file.
 */
export function addEntry(o: AddOptions): AddResult {
  if (!WRITER_EVENTS.has(o.event))
    throw new Error(
      `runs started by "${o.event}" never write the ledger (only ${[...WRITER_EVENTS].join(', ')})`,
    );
  const metaFile = path.join(o.artifactDir, 'proof-meta.json');
  if (!fs.existsSync(metaFile)) throw new Error('the artifact has no proof-meta.json');
  const pm = JSON.parse(fs.readFileSync(metaFile, 'utf8')) as ProofMeta;
  if (typeof pm.pack !== 'string' || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(pm.pack))
    throw new Error('proof-meta.json: pack is missing or malformed');
  if (pm.app !== undefined && (typeof pm.app !== 'string' || !APP_SLUG.test(pm.app)))
    throw new Error('proof-meta.json: app must be a lower-case slug');
  if (!['prove', 'repro', 'fresh'].includes(pm.kind)) throw new Error('proof-meta.json: bad kind');
  if (typeof pm.judgeSha !== 'string' || !/^[0-9a-f]{40}$/.test(pm.judgeSha))
    throw new Error('proof-meta.json: judgeSha must be a full commit hash');
  if (!o.judgeOnMain(pm.judgeSha))
    throw new Error(
      `judge commit ${pm.judgeSha.slice(0, 10)} is not on main: only main's own judge may write the ledger`,
    );

  const reportFile = REPORT_NAMES.map((n) => path.join(o.artifactDir, n)).find((f) => fs.existsSync(f));
  let raw: Buffer;
  let result: ProofResult;
  let verdict: string;
  let generated: string | undefined;
  let waivers: number | undefined;
  if (reportFile) {
    raw = fs.readFileSync(reportFile);
    let parsed: { summary?: { verdict?: string }; generated?: string; waivers?: unknown[] } | undefined;
    try {
      parsed = JSON.parse(raw.toString('utf8'));
    } catch {
      parsed = undefined;
    }
    const errs = parsed ? validateParityReport(parsed as never) : ['not JSON'];
    if (errs.length) {
      raw = Buffer.from(
        `${JSON.stringify({ schema: 'rewrite-anything/proof-error@0', reason: `invalid report: ${errs[0]}` }, null, 2)}\n`,
      );
      result = 'error';
      verdict = 'error';
    } else {
      verdict = parsed?.summary?.verdict ?? 'error';
      result = verdict === 'pass' ? 'pass' : 'fail';
      generated = parsed?.generated;
      waivers = Array.isArray(parsed?.waivers) ? parsed.waivers.length : undefined;
    }
  } else {
    raw = Buffer.from(
      `${JSON.stringify({ schema: 'rewrite-anything/proof-error@0', reason: 'the run produced no report' }, null, 2)}\n`,
    );
    result = 'error';
    verdict = 'error';
  }

  if (o.cancelledBy !== undefined) {
    if (!/^[A-Za-z0-9-]{1,39}(\[bot\])?$/.test(o.cancelledBy))
      throw new Error('cancelledBy must be a GitHub login');
    if (result !== 'fail') result = 'cancelled';
  }
  // The surface comes from the workflow being recorded (passed by the publish workflow), never from proof-meta.json. A run of the
  // proof schedule has no surface of its own: its API and web proofs say which they are through `mode`.
  const surface =
    (o.run.workflow ? WORKFLOW_SURFACE[o.run.workflow] : undefined) ??
    (pm.mode === 'api' || pm.mode === 'web' ? pm.mode : undefined);
  const recorded = (o.now ?? new Date()).toISOString();
  const folder = entryFolder(recorded, o.run.id, typeof pm.app === 'string' ? pm.app : undefined);
  // The original comes from the judge-side meta scripts; a malformed one stops the entry rather than being dropped.
  if (pm.original !== undefined) {
    const bad = originalProblems(pm.original);
    if (bad.length) throw new Error(`proof-meta.json: ${bad.join('; ')}`);
  }
  const original = pm.original as OriginalRef | undefined;
  const meta: EntryMeta = {
    schema: ENTRY_SCHEMA,
    pack: pm.pack,
    ...(pm.app ? { app: pm.app } : {}),
    ...(original ? { original: { repo: original.repo, sha: original.sha } } : {}),
    kind: pm.kind,
    mode: String(pm.mode ?? 'api'),
    ...(surface ? { surface } : {}),
    recorded,
    result,
    run: { id: o.run.id, url: o.run.url, workflow: o.run.workflow, attempt: o.run.attempt },
    judge: { repo: LEDGER_REPO, sha: pm.judgeSha },
    port: {
      sha: pm.portSha,
      tree: pm.portTree,
      pr: Number.isInteger(pm.pr) && (pm.pr as number) > 0 ? pm.pr : undefined,
    },
    report: { file: 'report.json', sha256: sha256(raw), verdict, generated },
    stack: Array.isArray(pm.stack) ? pm.stack : [],
    provenance: 'attested',
    attestation: { repo: LEDGER_REPO, subjectDigest: `sha256:${sha256(raw)}` },
    waivers,
    ...(result === 'cancelled' ? { cancelledBy: o.cancelledBy } : {}),
    ...(pm.isolation === 'shared-user' ? { isolation: 'shared-user' as const } : {}),
  };
  const problems = validateMeta(meta, pm.pack);
  if (problems.length) throw new Error(`entry is malformed: ${problems.join('; ')}`);
  const dir = path.join(o.ledgerDir, pm.pack, folder);
  if (fs.existsSync(dir))
    throw new Error(`ledger entry ${pm.pack}/${folder} already exists (entries are append-only)`);
  fs.mkdirSync(dir, { recursive: true });
  const reportPath = path.join(dir, 'report.json');
  fs.writeFileSync(reportPath, raw);
  fs.writeFileSync(path.join(dir, 'meta.json'), `${JSON.stringify(meta, null, 2)}\n`);
  return { dir, folder, meta, reportPath };
}
