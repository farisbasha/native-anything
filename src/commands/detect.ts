import path from 'node:path';

import { VERSION } from '../cli-help.js';
import type { Values } from '../cli-options.js';
import { detectStacks } from '../core/detect/engine.js';
import { runExternalDetector } from '../core/detect/external.js';
import { buildPlan, renderPlan } from '../core/detect/plan.js';
import { renderDetect } from '../core/detect/render.js';

/**
 * `rwa detect [dir] [--json] [--to <target>] [--detector "<command>"]...`: every project under a folder with its
 * language, framework, kind, commands, ports, database, auth and the evidence for each guess, then the plan: rewrite
 * targets, packs (status from the proof ledger), proof mode and the exact next commands. Reads files only. Exit 1 when
 * nothing is recognised. Guide: docs/detect.md.
 */
export async function cmdDetect(values: Values, rest: string[]): Promise<number> {
  const dir = path.resolve(rest[0] ?? '.');
  let report = detectStacks(dir);
  for (const command of values.detector ?? [])
    report = await runExternalDetector(report, dir, command, { clientVersion: VERSION });
  const plan = buildPlan(report, { to: values.to, root: path.relative(process.cwd(), dir) || '.' });
  if (values.json) console.log(JSON.stringify({ ...report, plan }, null, 2));
  else process.stdout.write(`${renderDetect(report)}\n${renderPlan(plan)}`);
  return report.stacks.length ? 0 : 1;
}
