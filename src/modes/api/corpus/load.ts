import type { ApiConfig, CorpusRequest } from '../types.js';
import { fromInput } from './from-input.js';
import { generateProbes } from './probes.js';
import { IMPORTERS } from './registry.js';
import { type LoadResult, uniqueIds } from './shared.js';

export { fromInput };

export interface LoadedCorpus extends LoadResult {
  /** The main (non-probe) requests, in replay order. */
  main: CorpusRequest[];
  probes: CorpusRequest[];
}

/** Imports every corpus source in order, then generates probes. Variables of all sources are merged. */
export function loadCorpus(cfg: ApiConfig): LoadedCorpus {
  const main: CorpusRequest[] = [];
  const vars: Record<string, string> = {};
  const warnings: string[] = [];
  for (const src of cfg.corpus) {
    const r = IMPORTERS.get(src.kind).load(src, cfg);
    main.push(...r.requests);
    Object.assign(vars, r.vars);
    warnings.push(...r.warnings);
  }
  const ids = uniqueIds(main);
  const probes = cfg.probes.enabled
    ? generateProbes(ids, {
        kinds: cfg.probes.kinds,
        maxPerRequest: cfg.probes.maxPerRequest,
        authHeaders: cfg.matrix.authHeaders,
      })
    : [];
  const all = uniqueIds([...ids, ...probes]);
  return { requests: all, main: all.slice(0, ids.length), probes: all.slice(ids.length), vars, warnings };
}
