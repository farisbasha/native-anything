import type { CorpusRequest, RequestInput } from '../types.js';
import { slug } from './shared.js';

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
    contentType: r.contentType,
    ...(r.form ? { form: r.form } : {}),
    ...(r.sides ? { sides: r.sides } : {}),
    captures: r.captures ?? [],
    expectStatus: r.expectStatus,
  };
}
