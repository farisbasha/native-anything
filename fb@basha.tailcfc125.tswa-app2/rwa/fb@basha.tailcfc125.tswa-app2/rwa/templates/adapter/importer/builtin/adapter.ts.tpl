import fs from 'node:fs';

import type { CorpusRequest } from '../types.js';
import type { LoadResult } from './shared.js';
import { slug } from './shared.js';

/**
 * {{title}} corpus importer. TODO(adapter): say which format this reads. Guide: docs/contributing/adapters.md
 * Register it with one line in `corpus/registry.ts` (see the snippet `rwa new importer` printed).
 */
export function import{{pascal}}(file: string): LoadResult {
  const requests: CorpusRequest[] = [];
  const warnings: string[] = [];
  // TODO(adapter): replace this toy reader (`GET /path` per line).
  for (const raw of fs.readFileSync(file, 'utf8').split('\n')) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const [method, path] = line.split(/\s+/);
    if (!path?.startsWith('/')) {
      warnings.push(`skipped "${line}"`);
      continue;
    }
    requests.push({
      id: `{{id}}/${slug(`${method}-${path}`)}`,
      area: '{{id}}',
      name: `${method} ${path}`,
      source: 'config', // TODO(adapter): add '{{id}}' to CorpusSourceKind in ../types.ts and use it here
      method: method.toUpperCase(),
      path,
      headers: {},
      captures: [],
    });
  }
  return { requests, vars: {}, warnings };
}
