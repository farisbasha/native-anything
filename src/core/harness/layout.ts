import fs from 'node:fs';
import path from 'node:path';

/** Where the harness keeps a migration: `<root>/.rewrite-anything/`. Small files, meant to be committed with the port. */
export const HARNESS_DIR = '.rewrite-anything';

export const FILES = {
  discovery: 'discovery.json',
  plan: 'plan.json',
  mapping: 'mapping.json',
  state: 'state.json',
  journal: 'journal.jsonl',
  judgeLock: 'judge.lock',
  handover: 'handover.json',
  handoverMd: 'HANDOVER.md',
  board: 'BOARD.md',
  boardHtml: 'BOARD.html',
  waivers: 'waivers.json',
  coverage: 'COVERAGE.md',
} as const;

export type HarnessFile = keyof typeof FILES;

export const harnessDir = (root: string) => path.join(root, HARNESS_DIR);
export const harnessFile = (root: string, f: HarnessFile) => path.join(root, HARNESS_DIR, FILES[f]);
/**
 * Prove records: one JSON file per `rwa prove` run of a unit. Kept out of git (their digests are in the journal).
 * Not `runs/`: app mode keeps its own per-screen run records there.
 */
export const proofsDir = (root: string) => path.join(root, HARNESS_DIR, 'proofs');

/** True when a migration was started here (the journal exists); `.rewrite-anything/` alone is also app mode's work folder. */
export const hasMigration = (root: string) => fs.existsSync(harnessFile(root, 'journal'));

/**
 * The project root for a file: the parent of the `.rewrite-anything/` folder the file sits in, else the file's
 * own folder.
 */
export function rootForFile(file: string): string {
  const dir = path.dirname(path.resolve(file));
  return path.basename(dir) === HARNESS_DIR ? path.dirname(dir) : dir;
}

/** Walks up from `start` to the first folder with a migration journal; `start` itself when none. */
export function findRoot(start: string): string {
  let d = path.resolve(start);
  for (;;) {
    if (hasMigration(d)) return d;
    const up = path.dirname(d);
    if (up === d) return path.resolve(start);
    d = up;
  }
}

/** A path inside `root` (posix, relative) resolved safely; undefined when it escapes the root. */
export function insideRoot(root: string, rel: string): string | undefined {
  const abs = path.resolve(root, rel);
  const r = path.relative(root, abs);
  return r.startsWith('..') || path.isAbsolute(r) ? undefined : abs;
}

export function readJson(file: string): unknown {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}
