import fs from 'node:fs';
import path from 'node:path';

import type { Element } from '../comparators/frames.js';
import { type FlowSpec, type SettleCondition, segmentYaml } from './spec.js';

/** What a platform driver must do. Everything above this interface (spec, compare, report) is platform-neutral. */
export interface FlowDriver {
  platform: 'ios' | 'android';
  /** Runs one Maestro segment (YAML text) against the app under test. */
  runSegment(yaml: string): Promise<{ ok: boolean; log: string }>;
  /** Captures the settled screen: PNG at `png`, raw hierarchy at `hierarchyFile`, extracted labelled elements. */
  capture(
    png: string,
    hierarchyFile: string,
    settle?: SettleCondition[],
  ): Promise<{ elements: Element[]; stable: boolean; settled?: boolean }>;
}

export type Side = 'original' | 'native';

export interface SideRun {
  schema: 'rewrite-anything/flow-side@0';
  flow: string;
  side: Side;
  platform: 'ios' | 'android';
  appId: string;
  /** Every segment in order, with the first failing one marked. */
  steps: { checkpoint: string | null; firstStep: number; ok: boolean; log?: string }[];
  /** Checkpoints captured, in order. A flow that failed part-way has fewer than the spec lists. */
  captured: {
    name: string;
    png: string;
    elements: string;
    hierarchy: string;
    stable: boolean;
    /** Present when the flow has settle conditions: whether they were met before the capture. */
    settled?: boolean;
  }[];
  ok: boolean;
  /** Pixels per pt/dp, status bar and bottom inset in pt/dp: what the judge needs to read the captures. */
  device: { scale: number; statusBarPt: number; homeIndicatorPt: number };
}

export const sideDir = (root: string, flow: string, side: Side) => path.join(root, flow, side);

/**
 * Runs a flow on one app. Stops at the first failing segment (later checkpoints are then "not reached", which the
 * comparison reports). Writes `<root>/<flow>/<side>/{run.json, <checkpoint>.png, .elements.json, .hierarchy.json}`.
 */
export async function runFlowSide(
  driver: FlowDriver,
  flow: FlowSpec,
  o: { appId: string; side: Side; root: string; device: SideRun['device'] },
): Promise<SideRun> {
  const dir = sideDir(o.root, flow.id, o.side);
  fs.mkdirSync(dir, { recursive: true });
  const run: SideRun = {
    schema: 'rewrite-anything/flow-side@0',
    flow: flow.id,
    side: o.side,
    platform: driver.platform,
    appId: o.appId,
    steps: [],
    captured: [],
    ok: true,
    device: o.device,
  };
  for (const seg of flow.segments) {
    const yaml = segmentYaml(o.appId, seg);
    if (yaml) {
      const r = await driver.runSegment(yaml);
      run.steps.push({
        checkpoint: seg.checkpoint,
        firstStep: seg.firstStep,
        ok: r.ok,
        ...(r.ok ? {} : { log: r.log.slice(-1500) }),
      });
      if (!r.ok) {
        run.ok = false;
        break;
      }
    }
    if (seg.checkpoint) {
      const png = `${seg.checkpoint}.png`;
      const els = `${seg.checkpoint}.elements.json`;
      const hier = `${seg.checkpoint}.hierarchy.json`;
      const cap = await driver.capture(path.join(dir, png), path.join(dir, hier), flow.settle);
      fs.writeFileSync(path.join(dir, els), JSON.stringify(cap.elements));
      run.captured.push({
        name: seg.checkpoint,
        png,
        elements: els,
        hierarchy: hier,
        stable: cap.stable,
        ...(cap.settled === undefined ? {} : { settled: cap.settled }),
      });
    }
  }
  fs.writeFileSync(path.join(dir, 'run.json'), `${JSON.stringify(run, null, 2)}\n`);
  return run;
}
