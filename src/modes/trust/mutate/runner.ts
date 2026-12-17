import type { Family } from './types.js';

/** What the proof said about one folder of port source. */
export interface Judged {
  /** pass = the proof matched; fail = it reported differences; error = it never reached a verdict (build failed, did not start). */
  verdict: 'pass' | 'fail' | 'error';
  summary: string;
  /** `<area>:<category>` (api) or `structure` / `replica` (web) of what fired. */
  firedBy: string[];
  failing: number;
  firstFailing: string[];
  note?: string;
  seconds: number;
  /** Web: sha256 per captured state, to tell whether a mutant changes anything a capture shows. */
  captureHashes?: Record<string, string>;
}

/** One way of running a pack's own proof against a folder of port source. */
export interface ProofRunner {
  family: Family;
  /** Path of the proof folder, relative to the repository. */
  proof: string;
  /** The port folder the proof judges. */
  portDir: string;
  /** Arguments that apply to the proof run (recorded in the report). */
  proofArgs: string[];
  /** Fetch, build the original and the clean port, start what the proof needs. */
  prepare(): void;
  /** Build `dir` as the port, run the proof against it. */
  judge(dir: string, label: string): Judged;
  /** Several folders under ONE wait for a heavy slot (a shared machine is shared: see sh.ts). */
  judgeBatch(items: { dir: string; label: string }[]): Judged[];
  teardown(): void;
}
