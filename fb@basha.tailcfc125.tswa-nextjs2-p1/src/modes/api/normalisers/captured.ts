/** Values captured during a run, longest first, so `slug-12` is replaced before `12`. */
export interface CapturedValues {
  /** value -> variable name */
  list: [string, string][];
}

export function capturedValues(map: Record<string, string>[]): CapturedValues {
  const seen = new Map<string, string>();
  for (const m of map)
    for (const [k, v] of Object.entries(m))
      if (v.length >= 3 && !seen.has(v) && !['runId', 'uid', 'host', 'baseUrl'].includes(k)) seen.set(v, k);
  return { list: [...seen.entries()].sort((a, b) => b[0].length - a[0].length) };
}

export function maskCaptured(s: string, c: CapturedValues): string {
  let out = s;
  for (const [v, name] of c.list) if (out.includes(v)) out = out.split(v).join(`<${name}>`);
  return out;
}
