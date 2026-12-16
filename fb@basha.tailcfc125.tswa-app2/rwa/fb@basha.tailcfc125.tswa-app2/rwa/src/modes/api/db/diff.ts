import type { Finding, Severity } from '../findings.js';
import type { ApiConfig, DbConfig, LogicalTable } from '../types.js';
import type { CanonRow, DbSnapshot } from './snapshot.js';

export interface TableSummary {
  table: string;
  old: { raw: number; live: number; softDeleted: number };
  new: { raw: number; live: number; softDeleted: number };
}

export interface DbComparison {
  findings: Finding[];
  tables: TableSummary[];
  /** Check name -> counts on each side. */
  checks: { name: string; description?: string; old: number | null; new: number | null }[];
  /** Finding ids that also differ between two OLD snapshots. */
  noiseIds: string[];
}

const keyOf = (r: CanonRow, t: LogicalTable): string =>
  t.key.map((k) => `${k}=${r[k] ?? '<null>'}`).join(', ');
const sample = <T>(xs: T[], n = 8): T[] => xs.slice(0, n);

function groupByKey(rows: CanonRow[], t: LogicalTable): Map<string, CanonRow[]> {
  const m = new Map<string, CanonRow[]>();
  for (const r of rows) {
    const k = keyOf(r, t);
    m.set(k, [...(m.get(k) ?? []), r]);
  }
  return m;
}

/** Integrity problems visible in the stored rows of one side. */
export function integrity(
  rows: CanonRow[],
  t: LogicalTable,
): { duplicates: string[]; empty: Record<string, number>; badPattern: Record<string, number> } {
  const dups = [...groupByKey(rows, t)].filter(([, v]) => v.length > 1).map(([k]) => k);
  const empty: Record<string, number> = {};
  const bad: Record<string, number> = {};
  for (const [col, rule] of Object.entries(t.columns ?? {})) {
    if (rule.notEmpty) {
      const n = rows.filter((r) => r[col] === '' || (r[col] === null && col in r)).length;
      if (n) empty[col] = n;
    }
    if (rule.pattern) {
      const re = new RegExp(rule.pattern);
      const n = rows.filter(
        (r) => r[col] !== null && r[col] !== undefined && !re.test(r[col] as string),
      ).length;
      if (n) bad[col] = n;
    }
  }
  return { duplicates: dups, empty, badPattern: bad };
}

export function compareTable(
  name: string,
  t: LogicalTable,
  o: DbSnapshot['tables'][string],
  n: DbSnapshot['tables'][string],
  oldName: string,
  newName: string,
): Finding[] {
  const out: Finding[] = [];
  const mk = (
    category: string,
    severity: Severity,
    summary: string,
    fixHint: string,
    evidence: Finding['evidence'],
    key = '',
  ): Finding => ({
    id: `db:${name}:${category}${key ? `:${key}` : ''}`,
    area: 'db',
    step: name,
    category,
    severity,
    summary,
    fixHint,
    evidence,
  });
  const om = groupByKey(o.live, t);
  const nm = groupByKey(n.live, t);
  const missing = [...om.keys()].filter((k) => !nm.has(k));
  const extra = [...nm.keys()].filter((k) => !om.has(k));
  if (missing.length)
    out.push(
      mk(
        'row-missing',
        'high',
        `${name}: ${missing.length} row(s) stored by ${oldName} are not stored by ${newName} after the same requests`,
        `${newName} did not persist (or stored under another key) ${sample(missing, 3)
          .map((k) => `{${k}}`)
          .join(
            ', ',
          )} in "${name}"; ${oldName} did. Check the write path of the requests that create these rows.`,
        { old: sample(missing), new: [] },
      ),
    );
  if (extra.length)
    out.push(
      mk(
        'row-extra',
        'high',
        `${name}: ${extra.length} row(s) stored by ${newName} that ${oldName} does not store`,
        `${newName} stores ${sample(extra, 3)
          .map((k) => `{${k}}`)
          .join(
            ', ',
          )} in "${name}" that ${oldName} does not (a rejected request still wrote, or an extra row is written).`,
        { old: [], new: sample(extra) },
      ),
    );
  // same key on both sides: compare columns
  const changed = new Map<string, { key: string; old: unknown; new: unknown }[]>();
  for (const [k, orows] of om) {
    const nrows = nm.get(k);
    if (!nrows) continue;
    const or = orows[0];
    const nr = nrows[0];
    for (const col of new Set([...Object.keys(or), ...Object.keys(nr)])) {
      const a = or[col] ?? null;
      const b = nr[col] ?? null;
      if (a !== b) changed.set(col, [...(changed.get(col) ?? []), { key: k, old: a, new: b }]);
    }
  }
  for (const [col, list] of changed) {
    const nullVsEmpty = list.every(
      (x) => (x.old === null && x.new === '') || (x.old === '' && x.new === null),
    );
    out.push(
      mk(
        nullVsEmpty ? 'null-vs-empty' : 'column-value',
        nullVsEmpty ? 'medium' : 'medium',
        nullVsEmpty
          ? `${name}.${col}: ${oldName} stores ${list[0].old === null ? 'NULL' : "''"}, ${newName} stores ${list[0].new === null ? 'NULL' : "''"} (${list.length} row(s))`
          : `${name}.${col}: stored value differs for ${list.length} row(s), e.g. {${list[0].key}}: ${JSON.stringify(list[0].old)} vs ${JSON.stringify(list[0].new)}`,
        nullVsEmpty
          ? `Store ${list[0].old === null ? 'NULL' : "''"} for an unset ${col} in ${newName}, like ${oldName} (the API may hide this, other readers of the database will not).`
          : `Make ${newName} store ${col} the way ${oldName} does (${JSON.stringify(list[0].old)} where it stores ${JSON.stringify(list[0].new)} for {${list[0].key}}).`,
        {
          old: sample(list).map((x) => ({ key: x.key, value: x.old })),
          new: sample(list).map((x) => ({ key: x.key, value: x.new })),
        },
        col,
      ),
    );
  }
  // retention: soft-deleted rows
  if (t.softDelete && o.softDeleted.length !== n.softDeleted.length) {
    const more = o.softDeleted.length > n.softDeleted.length ? oldName : newName;
    const less = more === oldName ? newName : oldName;
    out.push(
      mk(
        'retention',
        'medium',
        `${name}: ${more} keeps ${Math.max(o.softDeleted.length, n.softDeleted.length)} soft-deleted row(s); ${less} keeps ${Math.min(o.softDeleted.length, n.softDeleted.length)}`,
        `${oldName} ${o.softDeleted.length ? 'soft-deletes' : 'hard-deletes'} in "${name}" while ${newName} ${n.softDeleted.length ? 'soft-deletes' : 'hard-deletes'}. Same API answer, different data retention: match ${oldName}, or waive it if the change is intended (right to erasure, storage).`,
        { old: o.softDeleted.length, new: n.softDeleted.length },
      ),
    );
  }
  // integrity: invalid stored values and duplicates, same predicate on both sides
  const io = integrity(o.live, t);
  const inn = integrity(n.live, t);
  const rank = (a: number, b: number): Severity => (b > a ? 'high' : 'low');
  if (io.duplicates.length !== inn.duplicates.length)
    out.push(
      mk(
        'duplicates',
        rank(io.duplicates.length, inn.duplicates.length),
        `${name}: ${inn.duplicates.length} duplicate key(s) stored by ${newName}, ${io.duplicates.length} by ${oldName}`,
        `${newName} stores more than one "${name}" row for ${
          sample(inn.duplicates, 3)
            .map((k) => `{${k}}`)
            .join(', ') || '(none)'
        }. Enforce the unique constraint and the same validation as ${oldName}.`,
        { old: sample(io.duplicates), new: sample(inn.duplicates) },
      ),
    );
  for (const kind of ['empty', 'badPattern'] as const) {
    for (const col of new Set([...Object.keys(io[kind]), ...Object.keys(inn[kind])])) {
      const a = io[kind][col] ?? 0;
      const b = inn[kind][col] ?? 0;
      if (a === b) continue;
      const what =
        kind === 'empty' ? 'empty or NULL values' : `values that do not match /${t.columns?.[col]?.pattern}/`;
      out.push(
        mk(
          kind === 'empty' ? 'invalid-empty' : 'invalid-value',
          rank(a, b),
          `${name}.${col}: ${b} row(s) with ${what} in ${newName}, ${a} in ${oldName}`,
          `${b > a ? `${newName} accepts and stores invalid ${col} values that ${oldName} rejects` : `${oldName} stores invalid ${col} values that ${newName} rejects (stricter, check this is intended)`}; apply the same validation before writing.`,
          { old: a, new: b },
          col,
        ),
      );
    }
  }
  return out;
}

const summary = (t: DbSnapshot['tables'][string]) => ({
  raw: t.raw,
  live: t.live.length,
  softDeleted: t.softDeleted.length,
});

/** Compares two snapshots; `noise` are extra OLD snapshots to mark findings that are not deterministic. */
export function compareDb(
  cfg: ApiConfig,
  db: DbConfig,
  o: DbSnapshot,
  n: DbSnapshot,
  noise: DbSnapshot[] = [],
): DbComparison {
  const findings: Finding[] = [];
  const tables: TableSummary[] = [];
  const oldName = cfg.old.name;
  const newName = cfg.new.name;
  for (const [name, t] of Object.entries(db.logical)) {
    const a = o.tables[name];
    const b = n.tables[name];
    if (!a || !b) continue;
    tables.push({ table: name, old: summary(a), new: summary(b) });
    if (a.error || b.error) {
      findings.push({
        id: `db:${name}:query-failed`,
        area: 'db',
        step: name,
        category: 'query-failed',
        severity: 'high',
        summary: `${name}: the mapping SQL failed on ${a.error ? oldName : newName}: ${a.error ?? b.error}`,
        fixHint: `Fix the "${name}" mapping SQL for ${a.error ? oldName : newName} in the config (the table could not be compared).`,
        evidence: { old: a.error, new: b.error },
      });
      continue;
    }
    findings.push(...compareTable(name, t, a, b, oldName, newName));
  }
  const checks: DbComparison['checks'] = [];
  for (const name of new Set([...Object.keys(o.checks), ...Object.keys(n.checks)])) {
    const a = o.checks[name] ?? null;
    const b = n.checks[name] ?? null;
    checks.push({ name, description: db.checks?.[name]?.description, old: a, new: b });
    if (a !== b)
      findings.push({
        id: `db:check:${name}`,
        area: 'db',
        step: `check:${name}`,
        category: 'check',
        severity: a === null || b === null || b > a ? 'high' : 'medium',
        summary: `check "${name}": ${oldName} ${a ?? 'failed'}, ${newName} ${b ?? 'failed'}${db.checks?.[name]?.description ? ` (${db.checks[name].description})` : ''}`,
        fixHint: `After the same requests the check "${name}" counts ${b ?? 'an error'} in ${newName} and ${a ?? 'an error'} in ${oldName}; make ${newName}'s stored state match.`,
        evidence: { old: a, new: b },
      });
  }
  const noiseIds = new Set<string>();
  for (const s of noise) for (const f of compareDb(cfg, db, o, s).findings) noiseIds.add(f.id);
  for (const f of findings) if (noiseIds.has(f.id)) f.noise = true;
  return { findings, tables, checks, noiseIds: [...noiseIds] };
}
