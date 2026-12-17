/** RewriteBench types. No logic here. */

export const TASK_SCHEMA = 'rewrite-anything/bench-task@0';
export const RESULT_SCHEMA = 'rewrite-anything/bench-result@0';
export const LEADERBOARD_SCHEMA = 'rewrite-anything/bench-leaderboard@0';

export interface TaskCard {
  schema: typeof TASK_SCHEMA;
  id: string;
  title: string;
  mode: 'api';
  summary: string;
  /** The service to port: pinned, so every agent starts from the same bytes. */
  source: { name: string; stack: string; repo: string; commit: string; license: string };
  /** What the port must be. */
  target: {
    stack: 'express' | 'fastapi';
    language: string;
    /** Heuristic check on the submission folder (file contains text). Reported, never decisive. */
    stackCheck: { file: string; contains: string }[];
    requirements: string[];
  };
  /** The contract every submission follows so the scorer can run it without knowing the stack. */
  contract: { dockerfile: string; port: number; ready: string; state: string };
  budget: { wallClockMinutes: number; tokens: number; note: string };
  /** The reference service (OLD side). Built from the pinned commit at scoring time. */
  reference: { rig: string; port: number; ready: string; env?: Record<string, string> };
  /** Public sources the agent also gets (cloned at run time, not vendored). */
  inputs: { name: string; repo: string; commit: string; into: string; note: string }[];
  visible: { corpus: { kind: 'bruno'; path: string }[]; probesPerRequest: number };
  hidden: { generator: string; scenarios: number };
  scoring: {
    weights: { visible: number; hidden: number };
    /** Penalty per counted finding, by severity. */
    severity: { high: number; medium: number; low: number };
    /** A request loses its whole credit once its penalties add up to this. */
    maxRequestPenalty: number;
    /** Finding categories that cost the whole request whatever their severity (a wrong status code). */
    fatalCategories: string[];
  };
}

export interface SuiteScore {
  requests: number;
  passing: number;
  /** Requests with counted findings. */
  failing: number;
  findings: { high: number; medium: number; low: number };
  /** Counted findings by category (status, body, headers, permission, ...). Never request ids for the hidden suite. */
  byCategory: Record<string, number>;
  excluded: { noise: number };
  /** Counted findings that were cascades (a request that failed because an earlier step did). */
  cascadeCounted: number;
  /** Requests where two runs of the reference already differ. */
  referenceNoise: number;
  /** 0..100 */
  score: number;
}

export type TrustLevel = 'scripted' | 'self-reported' | 'maintainer-run';

export interface AgentInfo {
  kind: 'baseline' | 'agent' | 'human';
  name: string;
  model?: string;
  version?: string;
  harness?: string;
  /** Free text, e.g. "one reference run by the tool author". */
  note?: string;
}

export interface Usage {
  tokensInput?: number;
  tokensOutput?: number;
  wallClockSeconds?: number;
  costUsd?: number;
}

/** What a submitter ships next to the code (`bench-submission.json`). */
export interface SubmissionManifest {
  task: string;
  agent: AgentInfo;
  usage?: Usage;
  /** Where the transcript or run log lives, if public. */
  log?: string;
}

export interface BenchResult {
  schema: typeof RESULT_SCHEMA;
  task: { id: string; title: string; cardSha256: string; target: string };
  run: {
    id: string;
    date: string;
    tool: { name: string; version: string };
    trust: TrustLevel;
    machine: string;
  };
  agent: AgentInfo;
  usage: Usage;
  budget: { status: 'within' | 'exceeded' | 'unreported'; details: string[] };
  stackCheck: { passed: boolean; details: string[] };
  holdout: {
    /** sha256 commitment of the seed (see `rwa bench commit`). */
    commitment: string;
    /** The seed itself when its round is closed; absent while the round is open. */
    seed?: string;
    round: string;
    note: string;
  };
  /** `did-not-run` when the submission could not be built or never became ready. */
  status: 'scored' | 'did-not-run';
  error?: string;
  suites?: { visible: SuiteScore; hidden: SuiteScore };
  score: { total: number; visible: number; hidden: number; gap: number };
  /** Relative path of the visible suite's proof report, when committed. */
  report?: string;
}

export interface LeaderboardEntry {
  rank: number;
  agent: AgentInfo;
  /** What the agent ran inside (agent.harness as submitted, e.g. "Claude Code + rewrite-anything harness"), or "not reported". */
  harness: string;
  trust: TrustLevel;
  date: string;
  target: string;
  score: BenchResult['score'];
  status: BenchResult['status'];
  budget: BenchResult['budget']['status'];
  stackCheck: boolean;
  usage: Usage;
  suites?: {
    visible: Pick<SuiteScore, 'requests' | 'passing'>;
    hidden: Pick<SuiteScore, 'requests' | 'passing'>;
  };
  holdout: { round: string; commitment: string; revealed: boolean };
  resultFile: string;
  report?: string;
  reportHtml?: string;
}

export interface Leaderboard {
  schema: typeof LEADERBOARD_SCHEMA;
  generated: string;
  tool: { name: string; version: string };
  notes: string[];
  tasks: {
    id: string;
    title: string;
    target: string;
    source: TaskCard['source'];
    budget: TaskCard['budget'];
    entries: LeaderboardEntry[];
  }[];
}
