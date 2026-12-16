import fs from 'node:fs';
import path from 'node:path';

import type { Values } from '../cli-options.js';
import { loadConfig } from '../core/config.js';
import { DEFAULT_THRESHOLDS } from '../core/scoring.js';
import { c, info } from '../core/util/log.js';
import { compareFlow, loadFlowSide } from '../modes/app/flows/compare.js';
import { runFlowsLive } from '../modes/app/flows/live.js';
import { buildFlowsBlock, type FlowsBlock, formatFlows } from '../modes/app/flows/report.js';
import { loadFlow } from '../modes/app/flows/spec.js';

/** Compares the original and port runs found under `dir/<flow>/{original,native}/run.json`. */
export function compareFlowDir(dir: string, cfgFile?: string): FlowsBlock {
  const root = path.resolve(dir);
  const cfg = cfgFile ? loadConfig(cfgFile) : null;
  const rows = fs
    .readdirSync(root)
    .sort()
    .filter(
      (f) =>
        fs.existsSync(path.join(root, f, 'original', 'run.json')) &&
        fs.existsSync(path.join(root, f, 'native', 'run.json')),
    )
    .map((flow) => {
      const o = loadFlowSide(root, flow, 'original');
      const n = loadFlowSide(root, flow, 'native');
      const checkpoints = o.run.captured.map((x) => x.name);
      // checkpoints the original never reached still count: take the union in original order, then port-only ones
      for (const x of n.run.captured) if (!checkpoints.includes(x.name)) checkpoints.push(x.name);
      const result = compareFlow({
        flow,
        checkpoints,
        ref: o.data,
        cand: n.data,
        ctx: {
          scale: o.run.device.scale,
          statusBarPt: o.run.device.statusBarPt,
          homeIndicatorPt: o.run.device.homeIndicatorPt,
          flats: cfg?.flats ?? 'auto',
          thresholds: cfg?.thresholds ?? DEFAULT_THRESHOLDS,
        },
      });
      return { id: flow, result, original: { ok: o.run.ok }, native: { ok: n.run.ok } };
    });
  if (rows.length === 0)
    throw new Error(`${dir}: no <flow>/original/run.json + <flow>/native/run.json pairs found`);
  return buildFlowsBlock(rows);
}

/**
 * `rwa flows check <flow.yaml...>`   parse flows, list checkpoints
 * `rwa flows run <flow.yaml...>`     run on original and port (simulator/device + Maestro), capture, compare
 * `rwa flows compare <dir>`          compare captures of an earlier run (also what a hosted run uploads)
 */
export async function cmdFlows(values: Values, rest: string[]): Promise<number> {
  const [sub, ...args] = rest;
  if (sub === 'check') {
    if (args.length === 0) throw new Error('usage: rwa flows check <flow.yaml...>');
    for (const f of args) {
      const flow = loadFlow(f);
      info(
        `${c.green('ok')} ${flow.id}: ${flow.checkpoints.length} checkpoint(s): ${flow.checkpoints.join(', ')}`,
      );
    }
    return 0;
  }
  let block: FlowsBlock;
  if (sub === 'run') {
    if (args.length === 0)
      throw new Error('usage: rwa flows run <flow.yaml...> [--config f] [--out dir] [--no-build]');
    const cfg = loadConfig(values.config);
    const outDir = path.resolve(values.out ?? path.join(cfg.outDir, 'flows'));
    const runs = await runFlowsLive({
      cfg,
      flows: args.map(loadFlow),
      outDir,
      build: !values['no-build'],
      only: values.only === 'original' || values.only === 'native' ? values.only : undefined,
    });
    for (const r of runs)
      info(
        `${r.ok ? c.green('ran') : c.red('failed')} ${r.flow} on ${r.side}: ${r.captured.length} checkpoint(s)`,
      );
    if (values.only) return runs.every((r) => r.ok) ? 0 : 1;
    block = compareFlowDir(outDir, values.config);
  } else if (sub === 'compare') {
    if (!args[0])
      throw new Error('usage: rwa flows compare <dir> [--config f] [--report parity-report] [--json]');
    block = compareFlowDir(args[0], values.config);
  } else throw new Error('usage: rwa flows check|run|compare ...  (docs/flows.md)');

  if (values.report) {
    const f = path.resolve(values.report);
    const report = JSON.parse(fs.readFileSync(f, 'utf8'));
    report.flows = block;
    fs.writeFileSync(f, `${JSON.stringify(report, null, 2)}\n`);
  }
  if (values.json) console.log(JSON.stringify(block, null, 2));
  else console.log(formatFlows(block));
  if (block.summary.invalid > 0) return 1;
  return block.summary.verdict === 'pass' ? 0 : 2;
}
