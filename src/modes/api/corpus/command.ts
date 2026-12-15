import path from 'node:path';
import { VERSION } from '../../../cli-help.js';
import { AdapterError, callOnceSync } from '../../../core/adapters/command.js';
import { validateDef } from '../../../core/adapters/schema.js';
import type { ApiConfig, CommandSpec, CorpusRequest } from '../types.js';
import { type LoadResult, slug } from './shared.js';

type Spec = { kind: 'command'; source?: string } & CommandSpec;

interface WireRequest {
  id?: string;
  area?: string;
  name?: string;
  method: string;
  path: string;
  headers?: Record<string, string>;
  body?: string;
  contentType?: string | null;
  captures?: CorpusRequest['captures'];
  expectStatus?: number;
}

/** Fills what an adapter may leave out; the result is a normal corpus request. Exported for the conformance kit. */
export function fromWire(w: WireRequest, i: number): CorpusRequest {
  const area = w.area ?? 'command';
  return {
    id: w.id ?? `${area}/${String(i + 1).padStart(3, '0')}-${slug(`${w.method}-${w.path}`)}`,
    area,
    name: w.name ?? w.id ?? `${w.method.toUpperCase()} ${w.path}`,
    source: 'command',
    method: w.method.toUpperCase(),
    path: w.path,
    headers: w.headers ?? {},
    body: w.body,
    contentType: w.contentType,
    captures: w.captures ?? [],
    expectStatus: w.expectStatus,
  };
}

/** Result of one import call, validated against the protocol schema. */
export function checkImportResult(result: Record<string, unknown>): string[] {
  return validateDef(result, 'ImporterImportResult');
}

/** Importer written in any language: the command-adapter protocol (docs/contributing/adapters.md). */
export function importViaCommand(spec: Spec, cfg: ApiConfig): LoadResult {
  let result: Record<string, unknown>;
  try {
    result = callOnceSync(
      {
        command: spec.command,
        kind: 'importer',
        cwd: cfg.root,
        timeoutMs: spec.timeoutMs,
        clientVersion: VERSION,
      },
      'import',
      {
        source: spec.source ? path.resolve(cfg.root, spec.source) : '',
        root: path.resolve(cfg.root),
        options: spec.options ?? {},
      },
    );
  } catch (e) {
    if (e instanceof AdapterError) throw new Error(`corpus importer \`${spec.command}\`: ${e.message}`);
    throw e;
  }
  const errs = checkImportResult(result);
  if (errs.length)
    throw new Error(`corpus importer \`${spec.command}\` returned an invalid result: ${errs[0]}`);
  const r = result as { requests: WireRequest[]; vars?: Record<string, string>; warnings?: string[] };
  return { requests: r.requests.map(fromWire), vars: r.vars ?? {}, warnings: r.warnings ?? [] };
}
