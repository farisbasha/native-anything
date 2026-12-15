import type { ApiConfig, ColumnTreatment, DbConfig, LogicalTable, Side } from '../types.js';
import { type Row, runSql } from './query.js';

/** A canonical cell: text or null. Numbers, booleans and dates are stringified so SQLite, Postgres and MySQL compare. */
export type Cell = string | null;
export type CanonRow = Record<string, Cell>;

export interface TableSnapshot {
  /** Raw rows the mapping SQL returned. */
  raw: number;
  /** Rows not marked as soft-deleted. */
  live: CanonRow[];
  /** Rows marked as soft-deleted (kept by the application). */
  softDeleted: CanonRow[];
  error?: string;
}

export interface DbSnapshot {
  side: Side;
  tables: Record<string, TableSnapshot>;
  /** Named check -> number of offending rows, null when the query failed. */
  checks: Record<string, number | null>;
  errors: string[];
}

const BCRYPT = /^\$2[abxy]\$(\d+)\$/;

export function cell(v: unknown): Cell {
  if (v === null || v === undefined) return null;
  if (typeof v === 'boolean') return v ? '1' : '0';
  if (v instanceof Date) return v.toISOString();
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
}

function treat(v: Cell, how: ColumnTreatment | undefined): Cell {
  if (v === null || how === undefined) return v;
  switch (how) {
    case 'bcrypt-cost': {
      const m = BCRYPT.exec(v);
      return m ? `bcrypt${m[1]}` : `other(${v.length})`;
    }
    case 'timestamp':
      return '<ts>';
    case 'presence':
      return v === '' ? '' : 'present';
    case 'lower':
      return v.toLowerCase();
    case 'trim':
      return v.trim();
    default:
      return v;
  }
}

const truthy = (v: Cell) =>
  v !== null && v !== '' && v !== '0' && v.toLowerCase() !== 'false' && v.toLowerCase() !== 'f';

/** Applies the logical table's column rules and splits soft-deleted rows. */
export function canonicalise(rows: Row[], t: LogicalTable): TableSnapshot {
  const drop = new Set(t.ignore ?? []);
  for (const [c, rule] of Object.entries(t.columns ?? {})) if (rule.as === 'ignore') drop.add(c);
  const live: CanonRow[] = [];
  const softDeleted: CanonRow[] = [];
  for (const r of rows) {
    const del = t.softDelete ? truthy(cell(r[t.softDelete])) : false;
    const out: CanonRow = {};
    for (const [k, v] of Object.entries(r)) {
      if (drop.has(k) || k === t.softDelete) continue;
      out[k] = treat(cell(v), t.columns?.[k]?.as);
    }
    (del ? softDeleted : live).push(out);
  }
  return { raw: rows.length, live, softDeleted };
}

/** Runs the mapping SQL of one side and returns the canonical logical state. Failures are recorded, not thrown. */
export async function snapshotSide(
  cfg: ApiConfig,
  side: Side,
  db: DbConfig,
  env?: NodeJS.ProcessEnv,
): Promise<DbSnapshot> {
  const s = db[side];
  const snap: DbSnapshot = { side, tables: {}, checks: {}, errors: [] };
  for (const [name, t] of Object.entries(db.logical)) {
    try {
      const rows = await runSql(s.connection, s.tables[name], cfg.root, env);
      const missingKey = t.key.filter((k) => rows.length > 0 && !(k in rows[0]));
      if (missingKey.length)
        throw new Error(`mapping SQL for "${name}" does not return key column(s): ${missingKey.join(', ')}`);
      snap.tables[name] = canonicalise(rows, t);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      snap.tables[name] = { raw: 0, live: [], softDeleted: [], error: msg };
      snap.errors.push(`${side}.${name}: ${msg}`);
    }
  }
  for (const [name, sql] of Object.entries(s.checks ?? {})) {
    try {
      const rows = await runSql(s.connection, sql, cfg.root, env);
      const first = rows[0] ? Object.values(rows[0])[0] : 0;
      const n = Number(first ?? 0);
      if (Number.isNaN(n)) throw new Error('check must return one number');
      snap.checks[name] = n;
    } catch (e) {
      snap.checks[name] = null;
      snap.errors.push(`${side}.check ${name}: ${e instanceof Error ? e.message : String(e)}`);
    }
  }
  return snap;
}
