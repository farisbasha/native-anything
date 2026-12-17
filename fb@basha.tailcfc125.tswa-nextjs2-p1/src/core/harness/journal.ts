import crypto from 'node:crypto';
import fs from 'node:fs';

import { harnessDir, harnessFile } from './layout.js';

export type EventType =
  | 'migration-started'
  | 'phase-entered'
  | 'artifact-accepted'
  | 'gate-passed'
  | 'plan-approved'
  | 'unit-claimed'
  | 'unit-released'
  | 'run-recorded'
  | 'judge-locked'
  | 'judge-relocked'
  | 'judge-lock-updated'
  | 'waiver-proposed'
  | 'waiver-approved'
  | 'waiver-rejected'
  | 'unit-blocked'
  | 'unit-unblocked'
  | 'rules-pinned'
  | 'rules-upgraded'
  | 'signed-off';

/** One line of journal.jsonl (schema rewrite-anything/journal@0). */
export interface JournalEvent {
  seq: number;
  at: string;
  type: EventType;
  by?: string;
  data: Record<string, unknown>;
  prev: string | null;
  hash: string;
}

/** JSON with sorted keys at every level, so a hash does not depend on key order. */
export function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(',')}]`;
  if (v && typeof v === 'object')
    return `{${Object.keys(v as object)
      .filter((k) => (v as Record<string, unknown>)[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonical((v as Record<string, unknown>)[k])}`)
      .join(',')}}`;
  return JSON.stringify(v);
}

export const sha256 = (s: string | Buffer): string =>
  `sha256:${crypto.createHash('sha256').update(s).digest('hex')}`;

export function eventHash(e: Omit<JournalEvent, 'hash'>): string {
  const { seq, at, type, by, data, prev } = e;
  return sha256(canonical({ seq, at, type, by, data, prev }));
}

export interface JournalRead {
  events: JournalEvent[];
  /** Problems found while replaying: `journal-broken: ...` lines. Empty when the chain is intact. */
  problems: string[];
  head: string | null;
}

/** Reads and replays the chain: every line parses, seq counts up by one, prev is the hash before, hash matches. */
export function readJournal(root: string): JournalRead {
  const f = harnessFile(root, 'journal');
  if (!fs.existsSync(f)) return { events: [], problems: [], head: null };
  const events: JournalEvent[] = [];
  const problems: string[] = [];
  let prev: string | null = null;
  for (const [i, line] of fs.readFileSync(f, 'utf8').split('\n').entries()) {
    if (!line.trim()) continue;
    let e: JournalEvent;
    try {
      e = JSON.parse(line) as JournalEvent;
    } catch {
      problems.push(`journal-broken: line ${i + 1} is not JSON`);
      continue;
    }
    const want = events.length + 1;
    if (e.seq !== want) problems.push(`journal-broken: line ${i + 1} has seq ${e.seq}, expected ${want}`);
    if (e.prev !== prev)
      problems.push(`journal-broken: line ${i + 1} (seq ${e.seq}) does not follow the line before`);
    if (eventHash(e) !== e.hash) problems.push(`journal-broken: line ${i + 1} (seq ${e.seq}) was edited`);
    events.push(e);
    prev = e.hash;
  }
  return { events, problems, head: prev };
}

function withLock<T>(root: string, fn: () => T): T {
  const lock = `${harnessFile(root, 'journal')}.lock`;
  const deadline = Date.now() + 10_000;
  for (;;) {
    try {
      fs.mkdirSync(lock);
      break;
    } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e;
      // a lock older than a minute is left over from a killed process
      try {
        if (Date.now() - fs.statSync(lock).mtimeMs > 60_000) fs.rmdirSync(lock);
      } catch {}
      if (Date.now() > deadline)
        throw new Error(`the journal is locked (${lock}); another rwa command is running`);
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
    }
  }
  try {
    return fn();
  } finally {
    fs.rmdirSync(lock);
  }
}

/** Who runs rwa: --as, RWA_ACTOR, else the OS user name. */
export function actor(explicit?: string): string {
  return explicit || process.env.RWA_ACTOR || process.env.USER || process.env.USERNAME || 'unknown';
}

/**
 * Appends one event (the only way the journal grows). Refuses when the chain is already broken, so a broken journal
 * is never papered over by new lines.
 */
export function appendEvent(
  root: string,
  type: EventType,
  data: Record<string, unknown>,
  opts: { by?: string; now?: Date } = {},
): JournalEvent {
  fs.mkdirSync(harnessDir(root), { recursive: true });
  return withLock(root, () => {
    const j = readJournal(root);
    if (j.problems.length)
      throw new Error(
        `the journal is broken (${j.problems[0]}); run rwa status --verify and restore journal.jsonl from git`,
      );
    const base = {
      seq: j.events.length + 1,
      at: (opts.now ?? new Date()).toISOString(),
      type,
      by: opts.by,
      data,
      prev: j.head,
    };
    const e: JournalEvent = { ...base, hash: eventHash(base) };
    fs.appendFileSync(harnessFile(root, 'journal'), `${JSON.stringify(e)}\n`);
    return e;
  });
}

export const lastOf = (
  events: JournalEvent[],
  pred: (e: JournalEvent) => boolean,
): JournalEvent | undefined => {
  for (let i = events.length - 1; i >= 0; i--) if (pred(events[i])) return events[i];
  return undefined;
};
