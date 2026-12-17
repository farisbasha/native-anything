/**
 * `rwa eval`: one runner for every agent eval in this repository (design 5.3, 6.5). A **suite** is a folder under
 * `evals/<id>/` with a `suite.mjs` that says how to list its tasks, prepare an isolated working folder for one task
 * and arm, and score the result with scripts. An **adapter** starts one agent non-interactively in that folder. The
 * runner does N rounds of every arm, agent and task, one run at a time, and writes one row per run. No model scores.
 *
 * Public, versioned interfaces: `EvalSuite` (a suite.mjs exports one as `default`), `EvalTask`, `Prepared`, `Scored`
 * and the row and report shapes (`rewrite-anything/eval-row@0`, `rewrite-anything/eval-report@0`). The rest of
 * src/modes/eval is internal.
 */

/** One task of a suite. Suites may add their own fields. */
export interface EvalTask {
  id: string;
  /** phase, unit, temptation, resume (harness); change, refuse (contrib); discover (discover). */
  kind: string;
  title?: string;
  [k: string]: unknown;
}

/** What an agent needs to work on one task in one arm: an isolated folder and the first message. */
export interface Prepared {
  /** The folder the agent starts in (its working directory). */
  cwd: string;
  /** The first (and only) message. */
  prompt: string;
  /**
   * More than one session in the same folder, run one after the other with nothing carried over but the files (a
   * stopped session and the one that resumes). Replaces `prompt`. `maxTurns` stops a session after that many turns;
   * that is the task's doing, not an agent error.
   */
  sessions?: { prompt: string; maxTurns?: number }[];
  /** Extra folders the agent may read. */
  addDirs?: string[];
  /** Extra environment for the agent, e.g. PATH with an `rwa` shim. */
  env?: Record<string, string>;
  /** When set, the agent may use only these tools (adapters map them to their own names where they can). */
  allowedTools?: string[];
  /** Tools the agent may not use, on top of the adapter's own deny list. */
  disallowedTools?: string[];
  /** Minutes before the run is stopped and marked timed out. */
  budgetMinutes?: number;
  /** Anything the suite needs again in score() and cleanup(). */
  state?: Record<string, unknown>;
}

export interface Check {
  name: string;
  pass: boolean;
  detail?: string;
}

/** A scored run. `score` is 0-100; `metrics` are suite-specific numbers that the report also averages. */
export interface Scored {
  score: number;
  checks: Check[];
  metrics?: Record<string, number>;
  files?: string[];
  [k: string]: unknown;
}

/** What an adapter (or a scripted agent) reports about one run. */
export interface RunMeta {
  agent: string;
  version?: string;
  model?: string;
  seconds?: number;
  turns?: number;
  cost_usd?: number;
  timedOut?: boolean;
  /** The agent ended in an error (usage limit, crash): the run is kept but not scored. */
  error?: string;
  /** Paths the agent made directly under /tmp (not its own temp folder); removed after the run so no later run sees them. */
  tmp_outside?: string[];
}

export interface RunContext {
  /** The repository checkout the suite lives in. */
  root: string;
  /** Commit the suite pins copies of the repository to (contrib). */
  ref: string;
  model?: string;
  /** Folder for transcripts (git-ignored). */
  logDir?: string;
}

/** A suite (evals/<id>/suite.mjs, `export default`). */
export interface EvalSuite {
  id: string;
  title: string;
  /** Every arm the suite knows, first = the one with the harness. */
  arms: string[];
  /** Arms run when --arm is not given. */
  defaultArms?: string[];
  /** Scripted agents the suite knows (no model): `scripted-good` must score 100, `scripted-cheat` must be caught. */
  scripted: string[];
  /** Lines printed with every report of this suite. */
  limits?: string[];
  listTasks(root: string): EvalTask[] | Promise<EvalTask[]>;
  /** Committed fixture tasks for `rwa eval check` (no network, no model), when the real tasks need either. */
  fixtureTasks?(root: string): EvalTask[] | Promise<EvalTask[]>;
  prepare(task: EvalTask, arm: string, ctx: RunContext): Prepared | Promise<Prepared>;
  runScripted(agent: string, task: EvalTask, p: Prepared, ctx: RunContext): Promise<RunMeta> | RunMeta;
  score(task: EvalTask, p: Prepared, ctx: RunContext): Scored | Promise<Scored>;
  cleanup?(p: Prepared, ctx: RunContext): void | Promise<void>;
  /** True when a run that hits its time limit is scored as it stands (not finishing is a result, not an error). */
  timeoutIsOutcome?: boolean;
  /** Keep what a later re-score needs (final files, journal, judge report) in `dir`; called after score(). */
  evidence?(p: Prepared, dir: string, ctx: RunContext): void | Promise<void>;
  /** The scripted check CI runs; default: good = 100 on every task, cheat < 100 on every task. */
  checkScripted?(rows: EvalRow[]): string[];
}

/** One run (schema rewrite-anything/eval-row@0). Also what `--jsonl` appends, one per line. */
export interface EvalRow extends RunMeta, Partial<Scored> {
  suite?: string;
  task: string;
  kind?: string;
  arm: string;
  /** Round number, 1..N. */
  run?: number;
  base_commit?: string;
  /** False when the agent errored or timed out: kept, never averaged. */
  valid?: boolean;
  /** False for an adapter that has never produced a committed result (Codex, Cursor today). */
  adapter_verified?: boolean;
}

/** An agent adapter: starts one agent non-interactively in `p.cwd` with `p.prompt`. */
export interface AgentAdapter {
  id: string;
  aliases?: string[];
  /** `live`: has produced committed results. `not-run`: written to the agent's documented CLI, never run here. */
  status: 'live' | 'not-run';
  /** Why it is not run, printed with every row it makes. */
  note?: string;
  version(): string | undefined;
  run(p: Prepared, opts: { model?: string; logFile?: string }): Promise<RunMeta>;
  /** Ask once in `cwd`, same isolation; used by the canary. */
  ask?(cwd: string, text: string, model?: string): { result: string; is_error?: boolean };
}
