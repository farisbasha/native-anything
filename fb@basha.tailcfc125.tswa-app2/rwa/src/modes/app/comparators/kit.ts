/**
 * The comparator kit: the small, versioned shape every comparator that ships with rewrite-anything follows, and the
 * conformance run that measures it. Guide: docs/contributing/comparator.md. Template: templates/comparator/.
 *
 * Rules that make a comparator trustworthy (and that `runConformance` checks mechanically):
 *  - It is a pure function of recorded inputs. No device, no network, no clock, no randomness.
 *  - It ships planted defects (the judge must catch them) and benign probes (the judge must not fail them), both as
 *    small deterministic edits of RECORDED inputs, with magnitudes written down and never tuned to raise the catch rate.
 *  - Its catch rate and false-alarm rate are committed (`docs/trust/comparator-<id>.json`); CI fails when a fresh run
 *    differs from the committed one, so the numbers cannot drift quietly.
 *
 * A comparator never decides a `verified` status by itself: it adds findings and its own verdict next to the replica
 * judge (see docs/policies/judge-changes.md). Everything in this file is internal except the types, which are the kit.
 */

export const COMPARATOR_KIT_VERSION = 1;

export type Severity = 'error' | 'warn' | 'info';

export interface Finding {
  /** Stable rule id, for example `label-missing`. Never reuse an id for a different meaning. */
  rule: string;
  severity: Severity;
  /** One sentence: what differs and where. */
  message: string;
  /** One sentence: what to change in the port. */
  hint: string;
  /**
   * `regression`: the original is fine and the port is worse (a defect the port introduced).
   * `inherited`: the original already has the problem; reported so it is known, never failing a faithful port.
   */
  scope: 'regression' | 'inherited';
  /** Free-form pointer: element label, route, checkpoint. */
  where?: string;
}

export interface ComparatorResult {
  /** `fail` when at least one finding has severity `error`. */
  verdict: 'pass' | 'fail';
  findings: Finding[];
  /** Plain numbers for reports and boards (counts, worst values). */
  metrics: Record<string, number>;
  /** Checks this input could not run (for example hints on a platform that cannot report them), with the reason. */
  skipped?: { rule: string; reason: string }[];
}

export interface Comparator<In> {
  /** Lower-case id, also the report block name and the committed table file name. */
  id: string;
  description: string;
  compare(input: In): ComparatorResult;
}

/** One planted defect or benign probe. `apply` edits a CLONE in place and returns what it did, or null when this input has no suitable target. */
export interface Case<In> {
  id: string;
  title: string;
  /** The size of the edit in plain words. */
  magnitude: string;
  /** Honest note on why a miss or a false alarm is expected or by design. */
  note?: string;
  /** Reported but counted in neither rate (the expected verdict is a judgement call). */
  sensitivity?: boolean;
  apply(input: In): string | null;
}

export interface KitInput<In> {
  id: string;
  input: In;
}

export interface ComparatorKit<In> {
  comparator: Comparator<In>;
  /** Recorded, unmodified inputs: the comparator must not fail any of them. */
  clean: KitInput<In>[];
  /** Defects the comparator must catch (verdict `fail`). */
  planted: Case<In>[];
  /** Differences a faithful port legitimately has (verdict must stay `pass`). */
  benign: Case<In>[];
  /** Deep copy, so a case can edit freely. */
  clone(input: In): In;
  /** What the recorded inputs are, and what they are not. Printed in the table. */
  limits: string[];
}

export interface Trial {
  input: string;
  detail: string;
  verdict: 'pass' | 'fail';
  /** Rules that fired as errors. */
  fired: string[];
  outcome: 'caught' | 'missed' | 'ok' | 'false-alarm' | 'no-op';
}

export interface CaseResult {
  id: string;
  title: string;
  magnitude: string;
  note?: string;
  sensitivity: boolean;
  notApplicable: string[];
  trials: Trial[];
  /** planted: caught | partial | missed | not-applicable. benign: ok | false-alarm | not-applicable. */
  verdict: string;
}

export const CONFORMANCE_SCHEMA = 'rewrite-anything/comparator-conformance@0';

export interface ConformanceResult {
  schema: typeof CONFORMANCE_SCHEMA;
  kitVersion: number;
  comparator: { id: string; description: string };
  clean: { input: string; verdict: string; errors: string[] }[];
  planted: CaseResult[];
  benign: CaseResult[];
  summary: {
    plantedTrials: number;
    caught: number;
    /** Percent, one decimal. */
    catchRate: number;
    benignTrials: number;
    falseAlarms: number;
    cleanFalseAlarms: number;
    missedIds: string[];
  };
  limits: string[];
}

const errorsOf = (r: ComparatorResult) => [
  ...new Set(r.findings.filter((f) => f.severity === 'error').map((f) => f.rule)),
];

function runCases<In>(kit: ComparatorKit<In>, cases: Case<In>[], benign: boolean): CaseResult[] {
  return cases.map((c) => {
    const trials: Trial[] = [];
    const notApplicable: string[] = [];
    for (const inp of kit.clean) {
      const copy = kit.clone(inp.input);
      const detail = c.apply(copy);
      if (detail === null) {
        notApplicable.push(inp.id);
        continue;
      }
      const r = kit.comparator.compare(copy);
      const failed = r.verdict === 'fail';
      trials.push({
        input: inp.id,
        detail,
        verdict: r.verdict,
        fired: errorsOf(r),
        outcome: benign ? (failed ? 'false-alarm' : 'ok') : failed ? 'caught' : 'missed',
      });
    }
    const hits = trials.filter((t) => t.outcome === 'caught' || t.outcome === 'ok').length;
    const verdict =
      trials.length === 0
        ? 'not-applicable'
        : benign
          ? hits === trials.length
            ? 'ok'
            : 'false-alarm'
          : hits === trials.length
            ? 'caught'
            : hits === 0
              ? 'missed'
              : 'partial';
    return {
      id: c.id,
      title: c.title,
      magnitude: c.magnitude,
      ...(c.note ? { note: c.note } : {}),
      sensitivity: !!c.sensitivity,
      notApplicable,
      trials,
      verdict,
    };
  });
}

/** Runs the kit: clean inputs, every planted defect and every benign probe on every clean input. Deterministic. */
export function runConformance<In>(kit: ComparatorKit<In>): ConformanceResult {
  const clean = kit.clean.map((i) => {
    const r = kit.comparator.compare(i.input);
    return { input: i.id, verdict: r.verdict, errors: errorsOf(r) };
  });
  const planted = runCases(kit, kit.planted, false);
  const benign = runCases(kit, kit.benign, true);
  const counted = (rs: CaseResult[]) => rs.filter((r) => !r.sensitivity);
  const pTrials = counted(planted).flatMap((r) => r.trials);
  const bTrials = counted(benign).flatMap((r) => r.trials);
  const caught = pTrials.filter((t) => t.outcome === 'caught').length;
  return {
    schema: CONFORMANCE_SCHEMA,
    kitVersion: COMPARATOR_KIT_VERSION,
    comparator: { id: kit.comparator.id, description: kit.comparator.description },
    clean,
    planted,
    benign,
    summary: {
      plantedTrials: pTrials.length,
      caught,
      catchRate: pTrials.length ? Math.round((caught / pTrials.length) * 1000) / 10 : 0,
      benignTrials: bTrials.length,
      falseAlarms: bTrials.filter((t) => t.outcome === 'false-alarm').length,
      cleanFalseAlarms: clean.filter((c) => c.verdict === 'fail').length,
      missedIds: counted(planted)
        .filter((r) => r.verdict === 'missed' || r.verdict === 'partial')
        .map((r) => r.id),
    },
    limits: kit.limits,
  };
}

/**
 * What makes a conformance run a failure: a clean input that fails, a false alarm, a catch rate below the committed one
 * (ratchet), or a committed file that no longer equals a fresh run. `committed` is the parsed committed table, if any.
 */
export function conformanceProblems(
  fresh: ConformanceResult,
  committed: ConformanceResult | null,
  committedText?: string | null,
  freshText?: string,
): string[] {
  const p: string[] = [];
  const s = fresh.summary;
  if (s.cleanFalseAlarms > 0) p.push(`${s.cleanFalseAlarms} clean recorded input(s) fail`);
  if (s.falseAlarms > 0) p.push(`${s.falseAlarms} benign probe(s) fail`);
  if (committed) {
    if (s.catchRate < committed.summary.catchRate)
      p.push(`catch rate fell from ${committed.summary.catchRate}% to ${s.catchRate}%`);
    if (s.falseAlarms > committed.summary.falseAlarms)
      p.push('false alarms rose against the committed table');
    if (
      committedText !== undefined &&
      committedText !== null &&
      freshText !== undefined &&
      committedText !== freshText
    )
      p.push('the committed table is stale: re-run `rwa conformance <id> --out docs/trust` and commit');
  }
  return p;
}

export function renderConformanceMarkdown(r: ConformanceResult): string {
  const s = r.summary;
  const rows = (cs: CaseResult[]) =>
    cs
      .map(
        (c) =>
          `| ${c.id}${c.sensitivity ? ' (probe)' : ''} | ${c.title} | ${c.magnitude} | ${c.verdict} (${c.trials.filter((t) => t.outcome === 'caught' || t.outcome === 'ok').length}/${c.trials.length}) |`,
      )
      .join('\n');
  return `# Comparator conformance: ${r.comparator.id}

${r.comparator.description}

Planted defects caught: **${s.caught}/${s.plantedTrials} (${s.catchRate}%)**. False alarms: ${s.falseAlarms}/${s.benignTrials} benign probes, ${s.cleanFalseAlarms}/${r.clean.length} clean inputs.
${s.missedIds.length ? `\nNot fully caught: ${s.missedIds.join(', ')}.\n` : ''}
## Planted defects

| id | what | size | result |
|---|---|---|---|
${rows(r.planted)}

## Benign probes (must not fail)

| id | what | size | result |
|---|---|---|---|
${rows(r.benign)}

## Limits

${r.limits.map((l) => `- ${l}`).join('\n')}
`;
}
