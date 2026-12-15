import type { BodyNormalise } from '../types.js';

export type DiffKind = 'missing' | 'extra' | 'changed' | 'type';

export interface JsonDiff {
  kind: DiffKind;
  /** Display path, e.g. `articles[0].author.email`. */
  path: string;
  old?: unknown;
  new?: unknown;
}

const typeName = (v: unknown): string => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);

const isObj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);

/**
 * Structural diff of OLD against NEW (both already normalised). `missing` = NEW lacks a field OLD has,
 * `extra` = NEW has a field OLD lacks. Stops after `limit` differences.
 */
export function diffJson(
  o: unknown,
  n: unknown,
  opts: Pick<BodyNormalise, 'floatTolerance' | 'nullEqualsMissing' | 'allowExtraFields'>,
  limit = 50,
): JsonDiff[] {
  const out: JsonDiff[] = [];
  const walk = (a: unknown, b: unknown, at: string) => {
    if (out.length >= limit) return;
    if (typeof a === 'number' && typeof b === 'number') {
      if (Math.abs(a - b) > opts.floatTolerance) out.push({ kind: 'changed', path: at, old: a, new: b });
      return;
    }
    if (typeName(a) !== typeName(b)) {
      out.push({ kind: 'type', path: at, old: a, new: b });
      return;
    }
    if (Array.isArray(a) && Array.isArray(b)) {
      const len = Math.max(a.length, b.length);
      for (let i = 0; i < len; i++) {
        if (i >= b.length) out.push({ kind: 'missing', path: `${at}[${i}]`, old: a[i] });
        else if (i >= a.length) {
          if (!opts.allowExtraFields) out.push({ kind: 'extra', path: `${at}[${i}]`, new: b[i] });
        } else walk(a[i], b[i], `${at}[${i}]`);
      }
      return;
    }
    if (isObj(a) && isObj(b)) {
      for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) {
        const p = at ? `${at}.${k}` : k;
        const inA = k in a;
        const inB = k in b;
        if (inA && inB) walk(a[k], b[k], p);
        else if (inA) {
          if (!(opts.nullEqualsMissing && a[k] === null)) out.push({ kind: 'missing', path: p, old: a[k] });
        } else if (!opts.allowExtraFields && !(opts.nullEqualsMissing && b[k] === null))
          out.push({ kind: 'extra', path: p, new: b[k] });
      }
      return;
    }
    if (a !== b) out.push({ kind: 'changed', path: at, old: a, new: b });
  };
  walk(o, n, '');
  return out;
}

/** Types only: what an error body looks like, ignoring wording. */
export function shapeOf(v: unknown): unknown {
  if (Array.isArray(v)) return v.length ? [shapeOf(v[0])] : [];
  if (isObj(v)) {
    const o: Record<string, unknown> = {};
    for (const k of Object.keys(v).sort()) o[k] = shapeOf(v[k]);
    return o;
  }
  return typeName(v);
}

export const stable = (v: unknown): string => JSON.stringify(v);
