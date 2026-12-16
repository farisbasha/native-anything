import type { CorpusRequest } from '../types.js';

export interface LoadResult {
  requests: CorpusRequest[];
  /** Variables the source defines (collection/environment variables). */
  vars: Record<string, string>;
  warnings: string[];
}

export const slug = (s: string): string =>
  s
    .toLowerCase()
    .replace(/\.[a-z]+$/, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'request';

/**
 * Turns `{{host}}/api/x?y=1` or `http://localhost:3000/api/x` into `/api/x?y=1`. The base URL belongs to
 * the side config, so it is removed from the corpus.
 */
export function stripBase(url: string, baseVars: Set<string>): string {
  let u = url.trim();
  const m = /^\{\{\s*([\w.-]+)\s*\}\}/.exec(u);
  if (m && baseVars.has(m[1])) u = u.slice(m[0].length);
  else {
    const abs = /^https?:\/\/[^/?#]+/i.exec(u);
    if (abs) u = u.slice(abs[0].length);
  }
  if (u === '') return '/';
  return u.startsWith('/') || u.startsWith('?') ? u : `/${u}`;
}

/** Makes ids unique by suffixing `~2`, `~3`. */
export function uniqueIds(requests: CorpusRequest[]): CorpusRequest[] {
  const seen = new Map<string, number>();
  return requests.map((r) => {
    const n = (seen.get(r.id) ?? 0) + 1;
    seen.set(r.id, n);
    return n === 1 ? r : { ...r, id: `${r.id}~${n}` };
  });
}
