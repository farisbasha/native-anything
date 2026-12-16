import { PARITY_REPORT_SCHEMA_ID } from '../../core/schema/validate.js';
import type { EffectsComparison } from './compare/effects.js';
import type { NoiseFloor, ResponseComparison } from './compare/responses.js';
import type { LoadedCorpus } from './corpus/load.js';
import type { DbComparison } from './db/diff.js';
import { counts, type Finding, SEVERITY_RANK } from './findings.js';
import type { MatrixComparison } from './matrix/matrix.js';
import type { AppliedNormaliser } from './normalisers/command.js';
import type { ApiConfig, RunResult } from './types.js';

const sum = (t: Record<string, number>) => Object.values(t).reduce((a, b) => a + b, 0);

export interface ApiParityData {
  cfg: ApiConfig;
  corpus: LoadedCorpus;
  runs: RunResult[];
  response: ResponseComparison;
  effects?: EffectsComparison;
  db?: DbComparison;
  matrix?: MatrixComparison;
  /** Every finding of every area, waivers already applied. */
  findings: Finding[];
  unusedWaivers: string[];
  /** Problems while snapshotting databases or setting up roles. */
  warnings: string[];
  /** Normalisers written in other languages that rewrote the bodies before comparing (listed in the report). */
  normalisers?: AppliedNormaliser[];
}

export type ItemStatus = 'pass' | 'close' | 'fail' | 'candidate';

export function itemStatus(fs: Finding[]): ItemStatus {
  const counted = fs.filter(counts);
  if (counted.some((f) => f.severity !== 'low')) return 'fail';
  if (counted.length) return 'close';
  if (fs.some((f) => !f.waiver && (f.noise || f.cascade))) return 'candidate';
  return 'pass';
}

const AGENT_SCHEMA = 'rewrite-anything/api-findings@0';

const EXCLUDES = [
  'Anything the corpus does not request: endpoints, roles and states that no request or generated probe reaches',
  'Live traffic capture and replay (use Diffy, Keploy or GoReplay for that; this tool replays a corpus)',
  'Performance, load and latency',
  'Streaming, websockets, file uploads and background jobs',
  'Authentication beyond headers a request carries (no OAuth dance, no browser sessions)',
  'Password-hash and token portability between the two backends',
  'Database tables that have no logical mapping in the config; only mapped tables and named checks are compared',
  'gRPC, GraphQL subscriptions and message queues',
];

function itemFindings(all: Finding[], id: string): Finding[] {
  if (id.startsWith('db:')) {
    const t = id.slice(3);
    return all.filter(
      (f) => f.area === 'db' && (t === 'checks' ? f.step.startsWith('check:') : f.step === t),
    );
  }
  if (id.startsWith('permission:'))
    return all.filter((f) => f.area === 'permission' && f.id.startsWith(`${id}:`));
  return all.filter((f) => (f.area === 'response' || f.area === 'sink') && f.step === id);
}

/** Builds the parity report (schema v0, boundary "api") and the richer findings file for agents. */
export function buildReports(
  d: ApiParityData,
  toolVersion: string,
  now = new Date(),
  direction?: { from: { framework: string; version?: string }; to: { framework: string; version?: string } },
): { report: Record<string, unknown>; agent: Record<string, unknown> } {
  const { cfg } = d;
  const oldRun = d.runs.find((r) => r.label === 'old');
  const newRun = d.runs.find((r) => r.label === 'new');
  const ox = new Map((oldRun?.exchanges ?? []).map((e) => [e.id, e]));
  const nx = new Map((newRun?.exchanges ?? []).map((e) => [e.id, e]));
  const items: { id: string; locator?: string; note?: string }[] = [];
  const results: Record<string, unknown>[] = [];
  const add = (id: string, locator: string, note: string | undefined, metrics: Record<string, unknown>) => {
    const fs = itemFindings(d.findings, id);
    const status = itemStatus(fs);
    const counted = fs.filter(counts);
    const reasons = [
      ...counted.map((f) => f.fixHint),
      ...fs
        .filter((f) => !f.waiver && f.noise)
        .map(
          (f) => `Not counted: this also differs between two runs of ${cfg.old.name} (noise). ${f.summary}`,
        ),
      ...fs.filter((f) => !f.waiver && f.cascade).map((f) => `Not counted: ${f.summary}`),
    ];
    const waivers = [...new Set(fs.filter((f) => f.waiver).map((f) => f.waiver as string))];
    items.push({ id, locator, ...(note ? { note } : {}) });
    results.push({
      id,
      status,
      iterations: 1,
      metrics: {
        ...metrics,
        findings: fs.map((f) => ({
          id: f.id,
          severity: f.severity,
          category: f.category,
          summary: f.summary,
          ...(f.noise ? { noise: true } : {}),
          ...(f.cascade ? { cascade: true } : {}),
          ...(f.waiver ? { waiver: f.waiver } : {}),
        })),
      },
      ...(reasons.length ? { reasons } : {}),
      ...(waivers.length ? { waivers } : {}),
    });
  };
  for (const r of d.corpus.requests) {
    const o = ox.get(r.id);
    const n = nx.get(r.id);
    add(r.id, `${r.method} ${r.path}`, r.probe ? `probe (${r.probe.kind}): ${r.probe.detail}` : undefined, {
      oldStatus: o?.status ?? null,
      newStatus: n?.status ?? null,
      ...(r.expectStatus !== undefined ? { sourceExpectedStatus: r.expectStatus } : {}),
    });
  }
  if (d.db) {
    for (const t of d.db.tables)
      add(`db:${t.table}`, `logical table ${t.table}`, undefined, { old: t.old, new: t.new });
    if (d.db.checks.length) add('db:checks', 'named checks', undefined, { checks: d.db.checks });
  }
  if (d.matrix)
    for (const row of d.matrix.rows) {
      const cells: Record<string, unknown> = {};
      for (const [role, c] of Object.entries(row.cells))
        cells[role] = { old: c.old?.status ?? null, new: c.new?.status ?? null };
      add(`permission:${row.endpoint}`, row.endpoint, `roles: ${d.matrix.roles.join(', ')}`, { cells });
    }
  const counted: Record<string, number> = { pass: 0, close: 0, fail: 0, candidate: 0 };
  for (const r of results) counted[r.status as string]++;
  const total = results.length;
  const noise = d.response.noise;
  const b = cfg.normalise.body;
  const covers = [
    `Status code, content type and these headers: ${cfg.normalise.headers.join(', ')}`,
    `JSON bodies after normalisation (${[b.ids && 'ids', b.timestamps && 'timestamps', b.tokens && 'tokens', b.uuids && 'uuids', b.captured && 'values captured per side'].filter(Boolean).join(', ')}; ${b.mask.length} mask and ${b.ignore.length} ignore rule(s); float tolerance ${b.floatTolerance}; extra fields in NEW ${b.allowExtraFields ? 'allowed' : 'reported'})`,
    `${d.corpus.main.length} corpus request(s) and ${d.corpus.probes.length} generated edge probe(s), replayed on both sides from a clean reset`,
    ...(d.db
      ? [
          `Database state after the run, through the logical mapping: tables ${d.db.tables.map((t) => t.table).join(', ')}${d.db.checks.length ? `; checks ${d.db.checks.map((c) => c.name).join(', ')}` : ''}`,
        ]
      : []),
    ...(cfg.sinks
      ? [
          `Outbound side effects per request: ${[cfg.sinks.smtp && 'email (SMTP sink)', cfg.sinks.http && 'HTTP calls (HTTP sink)', ...(cfg.sinks.commands ?? []).map((c) => `${c.id} (command sink)`)].filter(Boolean).join(', ')}; ${d.effects ? `${sum(d.effects.totals.old)} captured on ${cfg.old.name}, ${sum(d.effects.totals.new)} on ${cfg.new.name}` : ''}`,
        ]
      : []),
    ...(d.matrix
      ? [`Access matrix: ${d.matrix.rows.length} endpoint(s) x roles ${d.matrix.roles.join(', ')}`]
      : []),
  ];
  const report: Record<string, unknown> = {
    schema: PARITY_REPORT_SCHEMA_ID,
    generated: now.toISOString(),
    tool: { name: 'rewrite-anything', version: toolVersion },
    title: cfg.title,
    mode: 'api',
    direction: direction ?? { from: { framework: cfg.old.name }, to: { framework: cfg.new.name } },
    boundary: {
      unit: 'request (one HTTP exchange), plus logical DB table, side effect and endpoint-by-role cell',
      covers,
      excludes: EXCLUDES,
    },
    corpus: { kind: 'requests', count: items.length, items },
    noiseFloor:
      noise.runs > 0
        ? {
            status: 'measured',
            method: `${cfg.old.name} was run ${noise.runs + 1} times from a clean reset with the same corpus and run id; the runs were compared with the same comparators`,
            runs: noise.runs + 1,
            total: noise.total,
            differing: noise.differing,
            note:
              noise.differing === 0
                ? 'No request differed between runs of the original: the normalisation is sufficient for this corpus.'
                : `${noise.differing} request(s) differ between runs of the original; findings there are marked noise and not counted: ${noise.steps.slice(0, 8).join(', ')}`,
          }
        : {
            status: 'not-measured',
            note: 'noiseRuns is 0: the original was run once, so nondeterminism cannot be told apart from a regression.',
          },
    comparator: {
      id: 'api-differential',
      description:
        'Black-box replay of one corpus against OLD and NEW; normalised status/header/body diff, DB state diff through a logical mapping, side-effect diff, access matrix. The script decides, no model is involved. OLD is the reference.',
      thresholds: {
        floatTolerance: b.floatTolerance,
        allowExtraFields: b.allowExtraFields,
        nullEqualsMissing: b.nullEqualsMissing,
        probesPerRequest: cfg.probes.enabled ? cfg.probes.maxPerRequest : 0,
        noiseRuns: cfg.noiseRuns,
      },
    },
    results,
    summary: {
      total,
      pass: counted.pass,
      candidate: counted.candidate,
      close: counted.close,
      fail: counted.fail,
      verdict: total > 0 && counted.pass === total ? 'pass' : 'fail',
    },
    waivers: cfg.waivers.map((w) => ({
      id: w.id,
      scope: w.step ?? 'all',
      rule: JSON.stringify(
        Object.fromEntries(
          Object.entries({ area: w.area, step: w.step, category: w.category, match: w.match }).filter(
            ([, v]) => v !== undefined,
          ),
        ),
      ),
      reason: w.reason,
    })),
    environment: {
      tools: {
        node: process.version,
        'rewrite-anything': toolVersion,
        old: `${cfg.old.name} (${cfg.old.baseUrl})`,
        new: `${cfg.new.name} (${cfg.new.baseUrl})`,
        // A command normaliser can hide a real difference: it is named here so a reader of the report can review it.
        ...Object.fromEntries(
          (d.normalisers ?? []).map((n) => [
            `normaliser ${n.id}`,
            `${n.name} ${n.version} (\`${n.command}\`), ${n.items} bodies`,
          ]),
        ),
      },
      note:
        [
          d.unusedWaivers.length
            ? `Unused waivers (match nothing, remove them): ${d.unusedWaivers.join(', ')}.`
            : '',
          d.normalisers?.length
            ? `Normalisers written outside rewrite-anything rewrote response bodies before comparing (${d.normalisers.map((n) => n.id).join(', ')}): they can hide real differences, so review them before relying on this report.`
            : '',
          ...d.warnings,
        ]
          .filter(Boolean)
          .join(' ') || undefined,
    },
  };
  if (!report.environment || !(report.environment as { note?: string }).note)
    delete (report.environment as { note?: string }).note;

  const real = d.findings.filter(counts);
  const sev = (s: string) => real.filter((f) => f.severity === s).length;
  const sorted = [...d.findings].sort(
    (a, c) => SEVERITY_RANK[a.severity] - SEVERITY_RANK[c.severity] || a.id.localeCompare(c.id),
  );
  const agent: Record<string, unknown> = {
    schema: AGENT_SCHEMA,
    generated: now.toISOString(),
    title: cfg.title,
    verdict: (report.summary as { verdict: string }).verdict,
    old: { name: cfg.old.name, baseUrl: cfg.old.baseUrl },
    new: { name: cfg.new.name, baseUrl: cfg.new.baseUrl },
    totals: {
      requests: d.corpus.requests.length,
      findings: { high: sev('high'), medium: sev('medium'), low: sev('low') },
      noise: d.findings.filter((f) => f.noise && !f.waiver).length,
      cascade: d.findings.filter((f) => f.cascade && !f.waiver).length,
      waived: d.findings.filter((f) => f.waiver).length,
    },
    noiseFloor: noise satisfies NoiseFloor,
    howToLoop:
      'Fix the findings in order (they are sorted by severity), start the NEW backend again, run the same command, and compare. A finding keeps the same id until it is fixed. Cascades go away when the request they depend on is fixed. Do not edit OLD.',
    nextActions: real.slice(0, 15).map((f) => ({ id: f.id, severity: f.severity, fix: f.fixHint })),
    findings: sorted,
    db: d.db ? { tables: d.db.tables, checks: d.db.checks } : undefined,
    permissionMatrix: d.matrix ? { roles: d.matrix.roles, rows: d.matrix.rows } : undefined,
    sideEffects: d.effects?.totals,
    unusedWaivers: d.unusedWaivers,
    warnings: d.warnings,
  };
  return { report, agent };
}
