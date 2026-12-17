import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { pool } from './db.js';

/** Creates the tables when the database is empty (the original builds them with `db:schema:load`). */
export async function migrate(): Promise<void> {
  const have = await pool.query("select to_regclass('public.users') as t");
  if (have.rows[0].t) return;
  const sql = readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'migrations', 'schema.sql'), 'utf8');
  await pool.query(sql);
}
