/** Source-level mutation testing of a port (docs/trust-source-mutants.md). Internal: not a public interface. */

export type Family = 'api' | 'web';

/** One class of porting mistake. A contributor adds an operator and at least one rule (rules-api.ts, rules-web.ts). */
export interface Operator {
  id: string;
  family: Family;
  /** Plain words: the mistake a porter makes. */
  mistake: string;
  /** What to add to the proof when a mutant of this class gets through (used for follow-up issues). */
  probe: string;
}

/**
 * One way of planting an operator in source text. `pattern` must be global; every match is a candidate site, in file and
 * offset order. `replace` returns the text that replaces the WHOLE match, or null to skip that match.
 */
export interface Rule {
  id: string;
  operator: string;
  /** Applies to files whose path (relative to the port folder, forward slashes) matches. */
  files: RegExp;
  pattern: RegExp;
  replace: (m: RegExpExecArray, file: string) => string | null;
}

/** A place where a rule can plant its mistake. */
export interface Site {
  rule: string;
  operator: string;
  file: string;
  /** Offsets of the matched text in the original file. */
  start: number;
  end: number;
  /** 1-based line of the match start. */
  line: number;
  before: string;
  after: string;
}

export interface Mutant extends Site {
  /** `<operator>-<n>`, stable for one port source. */
  id: string;
}

export type Outcome = 'caught' | 'missed' | 'stillborn';

export interface MutantResult {
  id: string;
  operator: string;
  rule: string;
  file: string;
  line: number;
  before: string;
  after: string;
  outcome: Outcome;
  /** `<area>:<category>` of the findings (api) or `structure` / `replica` / `replica-strict` (web) that fired. */
  firedBy: string[];
  /** Items (api) or states (web) that failed, and the first few ids. */
  failing: number;
  firstFailing: string[];
  /** Web only: the mutant changes at least one captured pixel or element-tree entry of the clean port. False = no captured state shows it. */
  observable?: boolean;
  /** Stillborn only: why it never reached the judge (build failed, did not start). */
  note?: string;
  seconds: number;
  /** Misses only: a human-written reason, from docs/trust/source-mutants-notes.json. */
  why?: { class: string; text: string };
}

export interface MutateReport {
  schema: 'rwa.source-mutants/0';
  pack: string;
  mode: Family;
  proof: string;
  /** How the proof was run for every row of this report (a mutant is judged with exactly the baseline's arguments). */
  proofArgs: string[];
  /** `i/n`: this report holds only every n-th mutant of the plan (rwa trust merge joins the shards). */
  shard?: string;
  portDir: string;
  portDigest: string;
  baseline: { verdict: 'pass' | 'fail' | 'error'; summary: string; seconds: number };
  summary: {
    planned: number;
    stillborn: number;
    judged: number;
    caught: number;
    missed: number;
    catchRate: number;
    /** Web: missed mutants that change no captured pixel and no element-tree entry (a corpus limit, not a judge one). */
    missedUnobserved?: number;
  };
  operators: { id: string; judged: number; caught: number; missed: number }[];
  mutants: MutantResult[];
  environment: Record<string, string>;
}
