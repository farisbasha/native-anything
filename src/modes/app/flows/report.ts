import type { Finding } from '../comparators/kit.js';
import type { CheckpointResult, FlowResult } from './compare.js';

/** Optional `flows` block of a proof report (v0-compatible: readers that do not know it ignore it). */
export const FLOWS_BLOCK_SCHEMA = 'rewrite-anything/flows@0';

export interface FlowBlockResult {
  id: string;
  title?: string;
  verdict: 'pass' | 'fail' | 'invalid';
  checkpoints: CheckpointResult[];
  findings: Finding[];
  /** Where each side's run stopped, when it did not reach the end. */
  steps: { original: { ok: boolean }; native: { ok: boolean } };
}

export interface FlowsBlock {
  schema: typeof FLOWS_BLOCK_SCHEMA;
  comparator: { id: 'flow'; description: string };
  /** "Flow match": flows that passed on every checkpoint, out of all flows. */
  summary: {
    flows: number;
    pass: number;
    fail: number;
    invalid: number;
    checkpoints: number;
    checkpointsPass: number;
    flowsMatched: string;
    verdict: 'pass' | 'fail';
  };
  results: FlowBlockResult[];
  note: string;
}

export function buildFlowsBlock(
  rows: {
    id: string;
    title?: string;
    result: FlowResult;
    original: { ok: boolean };
    native: { ok: boolean };
  }[],
): FlowsBlock {
  const results = rows.map(
    (r): FlowBlockResult => ({
      id: r.id,
      ...(r.title ? { title: r.title } : {}),
      verdict: r.result.flowVerdict,
      checkpoints: r.result.checkpointResults,
      findings: r.result.findings,
      steps: { original: { ok: r.original.ok }, native: { ok: r.native.ok } },
    }),
  );
  const pass = results.filter((r) => r.verdict === 'pass').length;
  const cps = results.flatMap((r) => r.checkpoints);
  return {
    schema: FLOWS_BLOCK_SCHEMA,
    comparator: {
      id: 'flow',
      description:
        'The same Maestro flow on original and port; screen and element tree compared at every checkpoint.',
    },
    summary: {
      flows: results.length,
      pass,
      fail: results.filter((r) => r.verdict === 'fail').length,
      invalid: results.filter((r) => r.verdict === 'invalid').length,
      checkpoints: cps.length,
      checkpointsPass: cps.filter((c) => c.status === 'pass').length,
      flowsMatched: `${pass}/${results.length}`,
      verdict: results.length > 0 && pass === results.length ? 'pass' : 'fail',
    },
    results,
    note: 'A flow passes only when every checkpoint passes the same judge as a screen and every step ran on both apps. A flow that fails on the original is invalid (nothing compared). Covers only what the listed flows do.',
  };
}

export function formatFlows(b: FlowsBlock): string {
  const lines: string[] = [];
  for (const r of b.results) {
    lines.push(
      `${r.verdict.toUpperCase()} ${r.id}: ${r.checkpoints.filter((c) => c.status === 'pass').length}/${r.checkpoints.length} checkpoints`,
    );
    for (const c of r.checkpoints)
      lines.push(
        `  ${c.status === 'pass' ? 'ok' : 'x '} ${c.name}${c.inkMatch !== undefined ? `  ink ${c.inkMatch}%` : ''}${c.reasons.length ? `  ${c.reasons.join('; ')}` : ''}`,
      );
    for (const f of r.findings) lines.push(`  [${f.rule}] ${f.message}`);
  }
  lines.push(
    '',
    `flow match: ${b.summary.flowsMatched} flows, ${b.summary.checkpointsPass}/${b.summary.checkpoints} checkpoints${b.summary.invalid ? `, ${b.summary.invalid} invalid` : ''}`,
  );
  return lines.join('\n');
}
