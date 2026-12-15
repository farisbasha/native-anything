import path from 'node:path';

import { Registry } from '../../../core/registry.js';
import type { Obj, P } from '../config-reader.js';
import { commandSpec, requestInput } from '../config-reader.js';
import type { ApiConfig, CorpusSource } from '../types.js';
import { importBruno } from './bruno.js';
import { importViaCommand } from './command.js';
import { fromInput } from './from-input.js';
import { importOpenApi } from './openapi.js';
import { importPostman } from './postman.js';
import type { LoadResult } from './shared.js';

/**
 * A corpus importer turns one `corpus` entry of the config into requests. To add an importer that lives in this
 * repository: write `importX(...)`, add one `IMPORTERS.register({...})` call below. `rwa new importer <id>` scaffolds
 * it; docs/contributing/adapters.md has the checklist. Importers written in any other language use the
 * command-adapter protocol instead (`{"kind": "command", "command": "..."}`), no registration needed.
 */
export interface CorpusImporter {
  /** The `kind` value in the config (`corpus[].kind`). */
  id: string;
  describe: string;
  /** Reads and validates the config entry; reports problems through `p.err`. */
  parse(o: Obj, at: string, p: P): CorpusSource | undefined;
  /** Loads the requests. Synchronous on purpose (no callers await the corpus); spawn with spawnSync if needed. */
  load(src: CorpusSource, cfg: ApiConfig): LoadResult;
}

export const IMPORTERS = new Registry<CorpusImporter>('corpus importer');

const resolveIn = (cfg: ApiConfig, p: string) => path.resolve(cfg.root, p);

IMPORTERS.register({
  id: 'bruno',
  describe: 'a Bruno collection folder (.bru files)',
  parse(o, at, p) {
    const pth = p.str(o, 'path', at, true);
    return pth ? { kind: 'bruno', path: pth } : undefined;
  },
  load: (src, cfg) => importBruno(resolveIn(cfg, (src as { path: string }).path)),
});

IMPORTERS.register({
  id: 'openapi',
  describe: 'an OpenAPI 3 document (JSON or YAML)',
  parse(o, at, p) {
    const pth = p.str(o, 'path', at, true);
    return pth ? { kind: 'openapi', path: pth } : undefined;
  },
  load: (src, cfg) => importOpenApi(resolveIn(cfg, (src as { path: string }).path)),
});

IMPORTERS.register({
  id: 'postman',
  describe: 'a Postman collection (v2.x JSON), optional environment file',
  parse(o, at, p) {
    const pth = p.str(o, 'path', at, true);
    return pth ? { kind: 'postman', path: pth, environment: p.str(o, 'environment', at) } : undefined;
  },
  load(src, cfg) {
    const s = src as { path: string; environment?: string };
    return importPostman(resolveIn(cfg, s.path), s.environment ? resolveIn(cfg, s.environment) : undefined);
  },
});

IMPORTERS.register({
  id: 'requests',
  describe: 'hand-written requests inside the config file',
  parse(o, at, p) {
    const rs = Array.isArray(o.requests) ? o.requests : undefined;
    if (!rs) {
      p.err(`${at}.requests`, 'must be a list');
      return undefined;
    }
    return {
      kind: 'requests',
      requests: rs.map((r, j) => requestInput(p, r, `${at}.requests[${j}]`)).filter((r) => !!r),
    };
  },
  load: (src) => ({
    requests: (src as { requests: Parameters<typeof fromInput>[0][] }).requests.map((x, i) =>
      fromInput(x, i),
    ),
    vars: {},
    warnings: [],
  }),
});

IMPORTERS.register({
  id: 'command',
  describe: 'an importer written in any language, run as a command (command-adapter protocol)',
  parse(o, at, p) {
    const spec = commandSpec(p, o, at);
    return spec ? { kind: 'command', source: p.str(o, 'source', at), ...spec } : undefined;
  },
  load: (src, cfg) => importViaCommand(src as Parameters<typeof importViaCommand>[0], cfg),
});
