import pg from 'pg';
import { config } from './config.js';

// `timestamp` columns come back as text ("2026-12-01 10:00:00.123456"): Rails reads them as UTC and keeps microseconds,
// a JS Date would lose the microseconds the fragment cache keys are made of.
pg.types.setTypeParser(1114, (v: string) => v);
pg.types.setTypeParser(20, (v: string) => Number(v));

export const pool = new pg.Pool({ connectionString: config.databaseUrl, max: 8 });

export type Row = Record<string, any>;
export interface Db {
  query<T extends Row = Row>(sql: string, params?: unknown[]): Promise<T[]>;
}

export const db: Db = {
  async query(sql, params = []) {
    const r = await pool.query(sql, params as any[]);
    return r.rows;
  },
};

/** A transaction: every call of `fn` goes through the same connection. */
export async function transaction<T>(fn: (tx: Db) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const tx: Db = {
      async query(sql, params = []) {
        return (await client.query(sql, params as any[])).rows;
      },
    };
    const out = await fn(tx);
    await client.query('COMMIT');
    return out;
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

/** Time as Rails writes it into a `timestamp` column: UTC, microseconds. */
export function nowSql(d = new Date()): string {
  const p = (n: number, w = 2) => String(n).padStart(w, '0');
  return `${d.getUTCFullYear()}-${p(d.getUTCMonth() + 1)}-${p(d.getUTCDate())} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}:${p(d.getUTCSeconds())}.${p(d.getUTCMilliseconds(), 3)}000`;
}
