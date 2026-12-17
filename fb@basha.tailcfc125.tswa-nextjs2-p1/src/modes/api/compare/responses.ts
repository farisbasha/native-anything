import type { Finding } from '../findings.js';
import type { ApiConfig, CorpusRequest, Exchange, RunResult } from '../types.js';
import { type CapturedValues, capturedValues } from './normalise.js';
import { type CompareCtx, compareExchanges } from './response.js';

export interface NoiseFloor {
  /** Extra OLD runs that were compared with the first OLD run. */
  runs: number;
  /** Requests compared per run. */
  total: number;
  /** Requests that differed between OLD runs in at least one way. */
  differing: number;
  steps: string[];
  /** Finding ids that are noise (used to mark OLD-vs-NEW findings as not attributable). */
  ids: string[];
}

export interface ResponseComparison {
  findings: Finding[];
  /** Requests compared between OLD and NEW. */
  compared: number;
  noise: NoiseFloor;
}

const capOf = (run: RunResult): CapturedValues => capturedValues(run.exchanges.map((e) => e.captured));

const byId = (run: RunResult): Map<string, Exchange> => new Map(run.exchanges.map((e) => [e.id, e]));

function pairFindings(
  cfg: ApiConfig,
  corpus: Map<string, CorpusRequest>,
  a: RunResult,
  b: RunResult,
  names: [string, string],
): { findings: Finding[]; compared: number } {
  const bm = byId(b);
  const ac = capOf(a);
  const bc = capOf(b);
  const findings: Finding[] = [];
  let compared = 0;
  for (const ea of a.exchanges) {
    const eb = bm.get(ea.id);
    if (!eb) continue;
    compared++;
    const ctx: CompareCtx = {
      cfg,
      oldName: names[0],
      newName: names[1],
      oldCaptured: ac,
      newCaptured: bc,
      req: corpus.get(ea.id),
    };
    findings.push(...compareExchanges(ea, eb, ctx));
  }
  return { findings, compared };
}

/**
 * Compares OLD with NEW, and OLD with each extra OLD run (the noise floor). Findings that also appear
 * between two OLD runs are marked `noise`: they say the normalisation (or the app) is not deterministic
 * there, not that the rewrite differs.
 */
export function compareResponses(
  cfg: ApiConfig,
  corpus: CorpusRequest[],
  oldRun: RunResult,
  newRun: RunResult,
  noiseRuns: RunResult[],
): ResponseComparison {
  const cmap = new Map(corpus.map((r) => [r.id, r]));
  const main = pairFindings(cfg, cmap, oldRun, newRun, [cfg.old.name, cfg.new.name]);
  const noiseIds = new Set<string>();
  const noiseSteps = new Set<string>();
  for (const nr of noiseRuns) {
    const nf = pairFindings(cfg, cmap, oldRun, nr, [cfg.old.name, `${cfg.old.name} (second run)`]);
    for (const f of nf.findings) {
      if (f.cascade) continue;
      noiseIds.add(f.id);
      noiseSteps.add(f.step);
    }
  }
  for (const f of main.findings) if (noiseIds.has(f.id)) f.noise = true;
  return {
    findings: main.findings,
    compared: main.compared,
    noise: {
      runs: noiseRuns.length,
      total: oldRun.exchanges.length,
      differing: noiseSteps.size,
      steps: [...noiseSteps],
      ids: [...noiseIds],
    },
  };
}
