import path from 'node:path';
import type { ApiConfig, CorpusRequest, RequestInput } from '../types.js';
import { importBruno } from './bruno.js';
import { importOpenApi } from './openapi.js';
import { importPostman } from './postman.js';
import { generateProbes } from './probes.js';
import { type LoadResult, slug, uniqueIds } from './shared.js';

export interface LoadedCorpus extends LoadResult {
  /** The main (non-probe) requests, in replay order. */
  main: CorpusRequest[];
  probes: CorpusRequest[];
}

/** Turns a config-file request into a corpus request. */
export function fromInput(r: RequestInput, i: number, area = 'config'): CorpusRequest {
  const body = r.body ?? (r.json !== undefined ? JSON.stringify(r.json) : undefined);
  return {
    id: r.id ?? `${area}/${String(i + 1).padStart(3, '0')}-${slug(`${r.method}-${r.path}`)}`,
    area,
    name: r.id ?? `${r.method} ${r.path}`,
    source: 'config',
    method: r.method.toUpperCase(),
    path: r.path,
    headers: r.headers ?? {},
    body,
    captures: r.captures ?? [],
    expectStatus: r.expectStatus,
  };
}

/** Imports every corpus source in order, then generates probes. Variables of all sources are merged. */
export function loadCorpus(cfg: ApiConfig): LoadedCorpus {
  const main: CorpusRequest[] = [];
  const vars: Record<string, string> = {};
  const warnings: string[] = [];
  for (const src of cfg.corpus) {
    let r: LoadResult;
    if (src.kind === 'bruno') r = importBruno(path.resolve(cfg.root, src.path));
    else if (src.kind === 'postman')
      r = importPostman(
        path.resolve(cfg.root, src.path),
        src.environment ? path.resolve(cfg.root, src.environment) : undefined,
      );
    else if (src.kind === 'openapi') r = importOpenApi(path.resolve(cfg.root, src.path));
    else r = { requests: src.requests.map((x, i) => fromInput(x, i)), vars: {}, warnings: [] };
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
