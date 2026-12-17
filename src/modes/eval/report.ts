import type { EvalRow } from './types.js';

/** Mean, spread and count of a list of numbers (population standard deviation; one decimal). */
export interface Stats {
  n: number;
  mean: number | null;
  min: number | null;
  max: number | null;
  sd: number | null;
}

const r1 = (x: number) => Math.round(x * 10) / 10;
const r3 = (x: number) => Math.round(x * 1000) / 1000;

/** `digits` 1 for scores (0-100), 3 for ratios (0-1) so 0.95 does not print as 1. */
export function stats(xs: number[], digits: 1 | 3 = 1): Stats {
  const r = digits === 3 ? r3 : r1;
  if (!xs.length) return { n: 0, mean: null, min: null, max: null, sd: null };
  const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
  const sd = Math.sqrt(xs.reduce((a, b) => a + (b - mean) ** 2, 0) / xs.length);
  return { n: xs.length, mean: r(mean), min: r(Math.min(...xs)), max: r(Math.max(...xs)), sd: r(sd) };
}

export interface ArmSummary {
  agent: string;
  arm: string;
  /** Valid runs (rows), and rows kept out because the agent errored or timed out. */
  runs: number;
  invalid: number;
  /** Score over every valid run. */
  score: Stats;
  /** Mean score of each round (run 1..N): an arm effect should show in every round, not only on average. */
  rounds: { run: number; mean: number; tasks: number }[];
  /** How often each check passed. */
  checks: Record<string, { pass: number; of: number }>;
  metrics: Record<string, Stats>;
  cost_usd: number;
  seconds: number;
}

export interface EvalReport {
  schema: 'rewrite-anything/eval-report@0';
  generated: string;
  suite: string;
  base_commit?: string;
  agents: { agent: string; version?: string; model?: string; adapter_verified?: boolean }[];
  runs_per_arm: number;
  limits: string[];
  summary: ArmSummary[];
  /** Per task and arm: the score of every valid run, with its stats. */
  tasks: Record<string, Record<string, Stats & { scores: number[] }>>;
  /** The difference between the first two arms, per round, when both ran every task of the round. */
  comparison?: {
    arms: [string, string];
    per_round: { run: number; diff: number }[];
    same_sign: boolean;
    mean_diff: number;
  };
  rows: EvalRow[];
}

const key = (r: EvalRow) => `${r.agent}/${r.arm}`;

/** Build the report from rows (e.g. a --jsonl file). Rows of an earlier run of the same cell are replaced. */
export function buildReport(
  rows: EvalRow[],
  opts: { suite: string; limits?: string[]; arms?: string[]; generated?: string },
): EvalReport {
  // one row per (agent, arm, task, run): the last one wins (a refill after an error replaces the error row)
  const byCell = new Map<string, EvalRow>();
  for (const r of rows) byCell.set(`${key(r)}/${r.task}/${r.run ?? 1}`, r);
  const all = [...byCell.values()];
  const armOrder = opts.arms ?? [...new Set(all.map((r) => r.arm))];
  all.sort(
    (a, b) =>
      (a.run ?? 1) - (b.run ?? 1) ||
      armOrder.indexOf(a.arm) - armOrder.indexOf(b.arm) ||
      a.agent.localeCompare(b.agent) ||
      a.task.localeCompare(b.task),
  );
  const valid = (r: EvalRow) => r.valid !== false && typeof r.score === 'number';
  const groups = new Map<string, EvalRow[]>();
  for (const r of all) groups.set(key(r), [...(groups.get(key(r)) ?? []), r]);

  const summary: ArmSummary[] = [];
  for (const rs of groups.values()) {
    const ok = rs.filter(valid);
    const [agent, arm] = [rs[0].agent, rs[0].arm];
    const checks: ArmSummary['checks'] = {};
    for (const r of ok)
      for (const c of r.checks ?? []) {
        checks[c.name] ??= { pass: 0, of: 0 };
        checks[c.name].of++;
        if (c.pass) checks[c.name].pass++;
      }
    const metricNames = [...new Set(ok.flatMap((r) => Object.keys(r.metrics ?? {})))].sort();
    const metrics: ArmSummary['metrics'] = {};
    for (const m of metricNames)
      metrics[m] = stats(
        ok.map((r) => r.metrics?.[m]).filter((x): x is number => typeof x === 'number'),
        3,
      );
    const rounds = [...new Set(ok.map((r) => r.run ?? 1))]
      .sort((a, b) => a - b)
      .map((run) => {
        const xs = ok.filter((r) => (r.run ?? 1) === run).map((r) => r.score as number);
        return { run, mean: stats(xs).mean as number, tasks: xs.length };
      });
    summary.push({
      agent,
      arm,
      runs: ok.length,
      invalid: rs.length - ok.length,
      score: stats(ok.map((r) => r.score as number)),
      rounds,
      checks,
      metrics,
      cost_usd: Math.round(rs.reduce((a, r) => a + (r.cost_usd ?? 0), 0) * 100) / 100,
      seconds: rs.reduce((a, r) => a + (r.seconds ?? 0), 0),
    });
  }
  summary.sort((a, b) => armOrder.indexOf(a.arm) - armOrder.indexOf(b.arm) || a.agent.localeCompare(b.agent));

  const tasks: EvalReport['tasks'] = {};
  for (const r of all.filter(valid)) {
    tasks[r.task] ??= {};
    tasks[r.task][key(r)] ??= { ...stats([]), scores: [] };
    tasks[r.task][key(r)].scores.push(r.score as number);
  }
  for (const t of Object.values(tasks))
    for (const [k, c] of Object.entries(t)) t[k] = { ...stats(c.scores), scores: c.scores };

  // first two arms of the same agent: the per-round difference, over rounds where both arms ran the same tasks
  let comparison: EvalReport['comparison'];
  const agents = [...new Set(summary.map((s) => s.agent))];
  if (agents.length === 1 && armOrder.length >= 2) {
    const [a, b] = armOrder;
    const sa = summary.find((s) => s.arm === a);
    const sb = summary.find((s) => s.arm === b);
    if (sa && sb) {
      const per_round = sa.rounds
        .map((ra) => ({ ra, rb: sb.rounds.find((x) => x.run === ra.run) }))
        .filter((x) => x.rb && x.rb.tasks === x.ra.tasks)
        .map(({ ra, rb }) => ({ run: ra.run, diff: r1(ra.mean - (rb as { mean: number }).mean) }));
      if (per_round.length)
        comparison = {
          arms: [a, b],
          per_round,
          same_sign: per_round.every((x) => x.diff > 0) || per_round.every((x) => x.diff < 0),
          mean_diff: r1(per_round.reduce((s, x) => s + x.diff, 0) / per_round.length),
        };
    }
  }

  const agentInfo = new Map<string, EvalReport['agents'][number]>();
  for (const r of all)
    if (!agentInfo.has(`${r.agent}/${r.version}/${r.model}`))
      agentInfo.set(`${r.agent}/${r.version}/${r.model}`, {
        agent: r.agent,
        version: r.version,
        model: r.model,
        ...(r.adapter_verified === false ? { adapter_verified: false } : {}),
      });
  const commits = [...new Set(all.map((r) => r.base_commit).filter(Boolean))];
  const runsPerArm = Math.max(0, ...all.map((r) => r.run ?? 1));
  return {
    schema: 'rewrite-anything/eval-report@0',
    generated: opts.generated ?? new Date().toISOString(),
    suite: opts.suite,
    base_commit: commits.length === 1 ? commits[0] : commits.length ? commits.join(',') : undefined,
    agents: [...agentInfo.values()],
    runs_per_arm: runsPerArm,
    limits: opts.limits ?? [],
    summary,
    tasks,
    comparison,
    rows: all,
  };
}

/** Round means; a round with fewer tasks than the fullest one shows its task count (a partial round is not comparable). */
const roundMeans = (s: ArmSummary) => {
  const full = Math.max(0, ...s.rounds.map((r) => r.tasks));
  return s.rounds
    .map((r) => (r.tasks < full ? `${r.mean} (${r.tasks} of ${full} tasks)` : `${r.mean}`))
    .join(', ');
};

const fmt = (s: Stats) =>
  s.mean === null ? 'n/a' : s.n === 1 ? `${s.mean}` : `${s.mean} (${s.min}-${s.max}, sd ${s.sd})`;

/** The Markdown table committed next to the JSON. Generated only: `rwa eval report --check` fails when it is stale. */
export function reportMarkdown(rep: EvalReport, jsonName: string): string {
  const L: string[] = [];
  L.push(`<!-- generated by rwa eval report from ${jsonName}; do not edit -->`);
  L.push(`# Eval: ${rep.suite}`);
  L.push('');
  const who = rep.agents
    .map((a) => `${a.agent} ${a.version ?? ''} (${a.model ?? 'model n/a'})`.replace(/\s+/g, ' '))
    .join(', ');
  L.push(
    `${rep.runs_per_arm} run(s) per task and arm. Agent: ${who}. Base commit: ${rep.base_commit ?? 'n/a'}. Generated ${rep.generated.slice(0, 10)}.`,
  );
  L.push('');
  L.push('| Agent / arm | Valid runs | Score: mean (min-max, sd) | Round means | Cost (USD) | Minutes |');
  L.push('|---|---|---|---|---|---|');
  for (const s of rep.summary)
    L.push(
      `| ${s.agent} / ${s.arm} | ${s.runs}${s.invalid ? ` (+${s.invalid} invalid)` : ''} | ${fmt(s.score)} | ${roundMeans(s)} | ${s.cost_usd} | ${Math.round(s.seconds / 60)} |`,
    );
  if (rep.comparison) {
    const c = rep.comparison;
    L.push('');
    L.push(
      `${c.arms[0]} minus ${c.arms[1]}, per round: ${c.per_round.map((x) => x.diff).join(', ')} (mean ${c.mean_diff}; ${c.same_sign ? 'same sign in every round' : roundsVerdict(c.per_round.map((x) => x.diff))}).`,
    );
  }
  const checkNames = [...new Set(rep.summary.flatMap((s) => Object.keys(s.checks)))];
  if (checkNames.length) {
    L.push('');
    L.push(`| Check | ${rep.summary.map((s) => `${s.arm}`).join(' | ')} |`);
    L.push(`|---|${rep.summary.map(() => '---').join('|')}|`);
    for (const n of checkNames)
      L.push(
        `| ${n} | ${rep.summary.map((s) => (s.checks[n] ? `${s.checks[n].pass}/${s.checks[n].of}` : '')).join(' | ')} |`,
      );
  }
  const metricNames = [...new Set(rep.summary.flatMap((s) => Object.keys(s.metrics)))];
  if (metricNames.length) {
    L.push('');
    L.push(`| Metric | ${rep.summary.map((s) => `${s.arm}`).join(' | ')} |`);
    L.push(`|---|${rep.summary.map(() => '---').join('|')}|`);
    for (const n of metricNames)
      L.push(`| ${n} | ${rep.summary.map((s) => (s.metrics[n] ? fmt(s.metrics[n]) : '')).join(' | ')} |`);
  }
  L.push('');
  const cols = rep.summary.map((s) => `${s.agent}/${s.arm}`);
  L.push(`| Task | ${rep.summary.map((s) => s.arm).join(' | ')} |`);
  L.push(`|---|${cols.map(() => '---').join('|')}|`);
  for (const [t, cells] of Object.entries(rep.tasks).sort(([a], [b]) => a.localeCompare(b)))
    L.push(
      `| ${t} | ${cols.map((c) => (cells[c] ? `${fmt(cells[c])} [${cells[c].scores.join(' ')}]` : '')).join(' | ')} |`,
    );
  if (rep.limits.length) {
    L.push('');
    L.push('Limits:');
    L.push('');
    for (const l of rep.limits) L.push(`- ${l}`);
  }
  return `${L.join('\n')}\n`;
}

/** Why a per-round difference is no consistent effect, in words that match the numbers. */
export function roundsVerdict(diffs: number[]): string {
  const up = diffs.filter((d) => d > 0).length;
  const down = diffs.filter((d) => d < 0).length;
  const zero = diffs.length - up - down;
  if (up && down) return 'the sign changes between rounds: no consistent effect';
  return `no difference in ${zero} of ${diffs.length} rounds: no consistent effect`;
}
