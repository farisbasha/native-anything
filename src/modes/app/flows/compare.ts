import fs from 'node:fs';
import path from 'node:path';
import type { PNG } from 'pngjs';

import { readPng } from '../../../core/util/png.js';
import type { Element } from '../comparators/frames.js';
import type { Comparator, ComparatorResult, Finding } from '../comparators/kit.js';
import { judgePair, type PairContext } from '../selftest/judge.js';
import { type SideRun, sideDir } from './run.js';

/**
 * Flow comparator: the same Maestro flow ran on the original and on the port and captured the screen and the element
 * tree at every checkpoint. Each checkpoint is judged exactly like a screen (pixel ink + clusters + element frames, the
 * same `judgePair` as `rwa parity`); the flow passes when every checkpoint passes and every step ran on both apps.
 *
 * Meanings that matter:
 *  - a step that fails on the PORT is a parity finding (`step-failed`): the behaviour differs;
 *  - a step that fails on the ORIGINAL makes the flow INVALID (`flow-invalid`): fix the flow, nothing was compared.
 */

export interface FlowShot {
  png: PNG;
  els: Element[];
}

export interface FlowSideData {
  ok: boolean;
  /** First failing step, when `ok` is false. */
  failedAt?: { checkpoint: string | null; firstStep: number; log?: string };
  shots: Record<string, FlowShot>;
}

export interface FlowCompareInput {
  flow: string;
  checkpoints: string[];
  ref: FlowSideData;
  cand: FlowSideData;
  ctx: PairContext;
}

export interface CheckpointResult {
  name: string;
  status: 'pass' | 'candidate' | 'close' | 'fail' | 'not-reached';
  inkMatch?: number;
  largestClusterPx?: number;
  /** Judge checks that fired (ink, cluster, surface, frames-missing, frames-off). */
  fired: string[];
  reasons: string[];
}

export interface FlowResult extends ComparatorResult {
  /** `invalid` = the flow does not run on the original, so nothing was compared. */
  flowVerdict: 'pass' | 'fail' | 'invalid';
  checkpointResults: CheckpointResult[];
}

export function compareFlow(i: FlowCompareInput): FlowResult {
  const findings: Finding[] = [];
  const results: CheckpointResult[] = [];
  const add = (f: Omit<Finding, 'scope'>) => findings.push({ ...f, scope: 'regression' });
  if (!i.ref.ok) {
    const at = i.ref.failedAt;
    add({
      rule: 'flow-invalid',
      severity: 'error',
      where: i.flow,
      message: `The flow fails on the ORIGINAL at step ${at?.firstStep ?? '?'}${at?.checkpoint ? ` (before checkpoint ${at.checkpoint})` : ''}: nothing was compared.`,
      hint: 'Fix the flow (selectors, waits, seed data) until it passes on the original; only then does a port failure mean something.',
    });
    return {
      verdict: 'fail',
      flowVerdict: 'invalid',
      findings,
      checkpointResults: i.checkpoints.map((name) => ({
        name,
        status: 'not-reached',
        fired: [],
        reasons: ['the flow does not run on the original'],
      })),
      metrics: { checkpoints: i.checkpoints.length, passed: 0, invalid: 1 },
    };
  }
  if (!i.cand.ok) {
    const at = i.cand.failedAt;
    add({
      rule: 'step-failed',
      severity: 'error',
      where: at?.checkpoint ?? i.flow,
      message: `The flow stops at step ${at?.firstStep ?? '?'}${at?.checkpoint ? ` (before checkpoint ${at.checkpoint})` : ''} on the port; it runs on the original.${at?.log ? ` Maestro said: ${at.log.trim().split('\n').slice(-2).join(' ').slice(0, 200)}` : ''}`,
      hint: 'Make the port offer the same element or action at that step (label, tap target, navigation): the user cannot do what the original lets them do.',
    });
  }
  for (const name of i.checkpoints) {
    const r = i.ref.shots[name];
    const c = i.cand.shots[name];
    if (!r || !c) {
      results.push({
        name,
        status: 'not-reached',
        fired: [],
        reasons: [r ? 'not reached on the port' : 'not captured on the original'],
      });
      if (r && i.cand.ok)
        add({
          rule: 'checkpoint-missing',
          severity: 'error',
          where: name,
          message: `Checkpoint ${name} was not captured on the port.`,
          hint: 'Re-run the flow on the port and check its log.',
        });
      continue;
    }
    const e = judgePair(r.png, c.png, r.els, c.els, i.ctx);
    results.push({
      name,
      status: e.status,
      inkMatch: e.inkMatch,
      largestClusterPx: e.largestClusterPx,
      fired: e.fired,
      reasons: e.reasons,
    });
    if (e.status !== 'pass')
      add({
        rule: 'checkpoint-differs',
        severity: 'error',
        where: name,
        message: `At checkpoint ${name} the port screen differs from the original: ${e.reasons.join('; ') || e.status} (ink ${e.inkMatch}%).`,
        hint: 'Open the original and port captures of this checkpoint side by side; the difference is what the user sees after these steps.',
      });
  }
  const passed = results.filter((r) => r.status === 'pass').length;
  return {
    verdict: findings.some((f) => f.severity === 'error') ? 'fail' : 'pass',
    flowVerdict: findings.some((f) => f.severity === 'error') ? 'fail' : 'pass',
    findings,
    checkpointResults: results,
    metrics: { checkpoints: i.checkpoints.length, passed, invalid: 0 },
  };
}

export const flowComparator: Comparator<FlowCompareInput> = {
  id: 'flow',
  description:
    'Behavioural flows: the same Maestro flow on original and port, screen and element tree compared at every checkpoint like a screen; a step that fails on the port is a finding.',
  compare: (i) => compareFlow(i),
};

// ---------- reading what `rwa flows run` wrote ----------

export function loadFlowSide(
  root: string,
  flow: string,
  side: 'original' | 'native',
): { run: SideRun; data: FlowSideData } {
  const dir = sideDir(root, flow, side);
  const run = JSON.parse(fs.readFileSync(path.join(dir, 'run.json'), 'utf8')) as SideRun;
  const shots: Record<string, FlowShot> = {};
  for (const c of run.captured)
    shots[c.name] = {
      png: readPng(path.join(dir, c.png)),
      els: JSON.parse(fs.readFileSync(path.join(dir, c.elements), 'utf8')) as Element[],
    };
  const bad = run.steps.find((s) => !s.ok);
  return {
    run,
    data: {
      ok: run.ok,
      ...(bad ? { failedAt: { checkpoint: bad.checkpoint, firstStep: bad.firstStep, log: bad.log } } : {}),
      shots,
    },
  };
}
