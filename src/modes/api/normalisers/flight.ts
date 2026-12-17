/**
 * React Flight (`text/x-component`) decoder: what a Next.js server action answers. The body is rows, one per line:
 * `<hex-id>:<json>`. Row 0 of an action response is `{"a":"$@1", ...}` and points at the row that holds the
 * action's return value. Pure functions, no registry here; `builtin.ts` registers `flight`.
 */

type Row =
  { kind: 'json'; value: unknown } | { kind: 'text'; value: string } | { kind: 'other'; tag: string };

/** Rows of a Flight body. `T` rows (`id:T<hex length>,<text>`) carry raw text of that many bytes, so they may contain newlines. */
export function parseRows(body: string): Map<string, Row> | undefined {
  const buf = Buffer.from(body, 'utf8');
  const rows = new Map<string, Row>();
  let at = 0;
  while (at < buf.length) {
    if (buf[at] === 0x0a) {
      at++;
      continue;
    }
    const colon = buf.indexOf(0x3a, at);
    if (colon < 0) return undefined;
    const id = buf.subarray(at, colon).toString('latin1');
    // a hint row written without an id (`:HL[...]`, React 19.2 preloads): not part of the value
    if (id === '' && buf[colon + 1] === 0x48) {
      const nl = buf.indexOf(0x0a, colon + 1);
      at = nl < 0 ? buf.length : nl + 1;
      continue;
    }
    if (!/^[0-9a-f]+$/i.test(id)) return undefined;
    const tag = String.fromCharCode(buf[colon + 1] ?? 0);
    if (tag === 'T') {
      const comma = buf.indexOf(0x2c, colon + 2);
      const len = Number.parseInt(buf.subarray(colon + 2, comma).toString('latin1'), 16);
      if (comma < 0 || !Number.isFinite(len)) return undefined;
      rows.set(id, { kind: 'text', value: buf.subarray(comma + 1, comma + 1 + len).toString('utf8') });
      at = comma + 1 + len;
      continue;
    }
    let end = buf.indexOf(0x0a, colon + 1);
    if (end < 0) end = buf.length;
    const raw = buf.subarray(colon + 1, end).toString('utf8');
    at = end + 1;
    // hint rows (`HL[...]`, `H<code>...`), module imports (`I[...]`), errors, debug info: not part of the value
    if (/^[A-Za-z]/.test(raw) && !/^(true|false|null)$/.test(raw)) {
      rows.set(id, { kind: 'other', tag: raw[0] });
      continue;
    }
    try {
      rows.set(id, { kind: 'json', value: JSON.parse(raw) });
    } catch {
      rows.set(id, { kind: 'other', tag: raw.slice(0, 1) });
    }
  }
  return rows.size ? rows : undefined;
}

const OMIT = Symbol('omit');

/** The value of a Flight body as plain JSON, or undefined when the text is not Flight rows. */
export function decodeFlight(body: string): { value: unknown } | undefined {
  const rows = parseRows(body);
  const root = rows?.get('0');
  if (!rows || !root || root.kind !== 'json') return undefined;
  const seen = new Set<string>();
  const ref = (id: string, written: string): unknown => {
    const row = rows.get(id);
    if (!row) return written;
    if (row.kind === 'text') return row.value;
    if (row.kind === 'other') return OMIT;
    if (seen.has(id)) return written; // a cycle: keep the reference
    seen.add(id);
    try {
      return walk(row.value);
    } finally {
      seen.delete(id);
    }
  };
  const tagged = (s: string): unknown => {
    if (!s.startsWith('$')) return s;
    if (s.startsWith('$$')) return s.slice(1);
    if (s === '$undefined') return OMIT;
    if (s.startsWith('$D')) return s.slice(2);
    if (s.startsWith('$n') && /^\$n-?\d+$/.test(s)) {
      const big = BigInt(s.slice(2));
      return big >= BigInt(Number.MIN_SAFE_INTEGER) && big <= BigInt(Number.MAX_SAFE_INTEGER)
        ? Number(big)
        : s.slice(2);
    }
    if (s.startsWith('$L')) return OMIT;
    const at = /^\$@([0-9a-f]+)$/i.exec(s) ?? /^\$([0-9a-f]+)$/i.exec(s);
    if (at) return ref(at[1], s);
    return s; // an unknown tag stays as written
  };
  const walk = (v: unknown): unknown => {
    if (typeof v === 'string') return tagged(v);
    if (Array.isArray(v)) return v.map((x) => walk(x)).map((x) => (x === OMIT ? null : x));
    if (v && typeof v === 'object') {
      const out: Record<string, unknown> = {};
      for (const [k, x] of Object.entries(v)) {
        const r = walk(x);
        if (r !== OMIT) out[k] = r;
      }
      return out;
    }
    return v;
  };
  const head = root.value;
  // a root with no action result (`a`) that is a navigation payload is the page payload of a redirect the action asked for (the target page rendered); the action
  // returned nothing, and the redirect itself is the x-action-redirect header. Two shapes: a build id and a tree (`b`, `t`), and
  // Next.js 15.6's NavigationFlightResponse (`b`, flight data `f`, prerendered flag `S`; only ActionFlightResponse carries `a`).
  const result =
    head && typeof head === 'object' && !Array.isArray(head)
      ? 'a' in head
        ? walk((head as Record<string, unknown>).a)
        : 'b' in head &&
            ('t' in head || ('f' in head && typeof (head as Record<string, unknown>).S === 'boolean'))
          ? OMIT
          : walk(head)
      : walk(head);
  return { value: result === OMIT ? null : result };
}
