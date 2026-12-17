import { info, step } from '../../../core/util/log.js';
import type { ApiConfig, CorpusRequest, Exchange, RunResult, Side } from '../types.js';
import { SIDES } from '../types.js';
import { type ExecOptions, execute, initialVars, type Vars } from './engine.js';
import { type LifecycleEnv, reset, start, stop } from './lifecycle.js';
import { loadVarsFile } from './vars-file.js';

/** Extension points: sinks, DB snapshots and the permission matrix attach here. */
export interface RunHooks {
  /** After reset, before the first request (role setup, sink clearing). */
  afterReset?: (ctx: RunContext) => Promise<void>;
  /** Before each main-corpus request. May issue extra requests through `ctx.exec`. */
  beforeStep?: (ctx: RunContext, req: CorpusRequest) => Promise<void>;
  /** After each request (main or probe); may annotate the exchange. */
  afterStep?: (ctx: RunContext, ex: Exchange) => Promise<void>;
  /** After all requests of the run, while the side is still up (DB snapshot). */
  afterRun?: (ctx: RunContext, result: RunResult) => Promise<void>;
  /** After `afterRun` of every hook (so the DB snapshot is taken). May reset the side and send requests (isolated matrix trials). */
  finish?: (ctx: RunContext, result: RunResult) => Promise<void>;
  lifecycleEnv?: () => LifecycleEnv;
}

export interface RunContext {
  cfg: ApiConfig;
  side: Side;
  label: string;
  vars: Vars;
  /** The main corpus of this run, in order (probes excluded). */
  main: CorpusRequest[];
  /** Resets the side again (fresh database) and restores the initial variables, for trials that need a clean state. */
  restart: () => Promise<void>;
  /** Sends a request with the run's variables and records nothing (callers decide what to keep). */
  exec: (req: CorpusRequest, opts?: Partial<ExecOptions>) => Promise<Exchange>;
}

export interface RunPlan {
  label: string;
  side: Side;
}

/** The runs needed for a verdict: OLD, NEW, then OLD again (`noiseRuns` times) for the noise floor. */
export function planRuns(cfg: ApiConfig): RunPlan[] {
  const plan: RunPlan[] = [
    { label: 'old', side: 'old' },
    { label: 'new', side: 'new' },
  ];
  for (let i = 1; i <= cfg.noiseRuns; i++) plan.push({ label: `old-noise-${i}`, side: 'old' });
  return plan;
}

/** One clean run: reset the side, run the main corpus, then the probes. */
export async function runCorpus(
  cfg: ApiConfig,
  plan: RunPlan,
  main: CorpusRequest[],
  probes: CorpusRequest[],
  corpusVars: Record<string, string>,
  hooks: RunHooks = {},
): Promise<RunResult> {
  const t0 = Date.now();
  await reset(cfg, plan.side, hooks.lifecycleEnv?.());
  const vars = initialVars(cfg, plan.side, corpusVars);
  const ctx: RunContext = {
    cfg,
    side: plan.side,
    label: plan.label,
    vars,
    main,
    restart: async () => {
      await reset(cfg, plan.side, hooks.lifecycleEnv?.());
      vars.clear();
      for (const [k, v] of initialVars(cfg, plan.side, corpusVars)) vars.set(k, v);
    },
    exec: (req, o) =>
      execute(cfg, plan.side, plan.label, req, vars, { capture: true, timeoutMs: cfg.timeoutMs, ...o }),
  };
  const result: RunResult = {
    label: plan.label,
    side: plan.side,
    exchanges: [],
    vars: {},
    startedAt: new Date(t0).toISOString(),
    ms: 0,
    extras: {},
  };
  await hooks.afterReset?.(ctx);
  const all = [...main.map((r) => ({ r, probe: false })), ...probes.map((r) => ({ r, probe: true }))];
  for (const [i, { r, probe }] of all.entries()) {
    if (!probe) await hooks.beforeStep?.(ctx, r);
    const ex = await ctx.exec(r, { capture: !probe });
    await hooks.afterStep?.(ctx, ex);
    result.exchanges.push(ex);
    if ((i + 1) % 50 === 0) step(`${plan.label}: ${i + 1}/${all.length} requests`);
  }
  result.vars = Object.fromEntries(vars);
  await hooks.afterRun?.(ctx, result);
  await hooks.finish?.(ctx, result);
  result.ms = Date.now() - t0;
  return result;
}

/** Runs the whole plan in order. Sides are started once and stopped at the end (if commands are configured). */
export async function replayAll(
  cfg: ApiConfig,
  main: CorpusRequest[],
  probes: CorpusRequest[],
  corpusVars: Record<string, string>,
  hooks: RunHooks = {},
): Promise<RunResult[]> {
  const started: Side[] = [];
  const results: RunResult[] = [];
  try {
    for (const s of SIDES) {
      if (cfg[s].start) {
        await start(cfg, s, hooks.lifecycleEnv?.());
        started.push(s);
      }
    }
    // read after `start`, so a rig that writes the file while it starts the sides is honoured
    const fileVars = loadVarsFile(cfg);
    for (const plan of planRuns(cfg)) {
      info(
        `run ${plan.label}: ${main.length} requests + ${probes.length} probes against ${cfg[plan.side].name}`,
      );
      results.push(await runCorpus(cfg, plan, main, probes, { ...corpusVars, ...fileVars }, hooks));
    }
  } finally {
    for (const s of started)
      await stop(cfg, s, hooks.lifecycleEnv?.()).catch((e) => info(`stop ${s}: ${String(e)}`));
  }
  return results;
}
