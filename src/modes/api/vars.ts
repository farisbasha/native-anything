/** `{{name}}` templating for corpus requests. Values are captured per side, so each side substitutes its own. */

const VAR = /\{\{\s*([A-Za-z_][\w.-]*)\s*\}\}/g;

export type SubstMode = 'raw' | 'url' | 'json';

export interface Substituted {
  text: string;
  /** Variables that had no value on this side (the text carries `UNSET_<name>` in their place). */
  unresolved: string[];
}

export function findVars(text: string | undefined): string[] {
  if (!text) return [];
  const out = new Set<string>();
  for (const m of text.matchAll(VAR)) out.add(m[1]);
  return [...out];
}

function escape(value: string, mode: SubstMode): string {
  if (mode === 'url') return encodeURIComponent(value);
  if (mode === 'json') return JSON.stringify(value).slice(1, -1);
  return value;
}

export function substitute(
  text: string,
  vars: ReadonlyMap<string, string> | Record<string, string>,
  mode: SubstMode = 'raw',
): Substituted {
  const get = (k: string) => (vars instanceof Map ? vars.get(k) : (vars as Record<string, string>)[k]);
  const unresolved = new Set<string>();
  const out = text.replace(VAR, (_m, name: string) => {
    const v = get(name);
    if (v === undefined) {
      unresolved.add(name);
      return `UNSET_${name}`;
    }
    return escape(v, mode);
  });
  return { text: out, unresolved: [...unresolved] };
}

/** Looks up `a.b[0].c` in parsed JSON. */
export function dig(obj: unknown, pathExpr: string): unknown {
  const parts = pathExpr
    .replace(/\[(\d+)\]/g, '.$1')
    .split('.')
    .filter((p) => p.length > 0);
  let cur: unknown = obj;
  for (const p of parts) {
    if (cur === null || typeof cur !== 'object') return undefined;
    cur = (cur as Record<string, unknown>)[p];
    if (cur === undefined) return undefined;
  }
  return cur;
}

/** Variable value as text: strings as they are, numbers and booleans stringified, objects not captured. */
export function asVarValue(v: unknown): string | undefined {
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  return undefined;
}
