import type { DbConnection } from '../types.js';
import { DB_ADAPTERS } from './registry.js';

export type Row = Record<string, unknown>;

export class DbError extends Error {}

const q = (s: string) => `'${s.replace(/'/g, `'\\''`)}'`;

/** Only plain reads: the first keyword must be select/with, and there is one statement. */
export function assertReadOnly(sql: string): string {
  const s = sql.trim().replace(/;+\s*$/, '');
  if (!/^(select|with)\b/i.test(s))
    throw new DbError(`only SELECT/WITH queries are allowed, got: ${s.slice(0, 60)}`);
  if (s.includes(';')) throw new DbError('one statement per query (found ";")');
  return s;
}

/** The shell command that runs a SQL read for this connection (SQL goes on stdin). */
export function commandFor(c: DbConnection): { line: string; wrap: (sql: string) => string } {
  const pre = c.exec ? `${c.exec} ` : '';
  switch (c.kind) {
    case 'sqlite':
      return { line: `${pre}sqlite3 -readonly -json ${q(c.path ?? '')}`, wrap: (s) => `${s};\n` };
    case 'postgres':
      return {
        line: `${pre}psql ${c.args ?? ''} -X -At -v ON_ERROR_STOP=1`,
        wrap: (s) => `select coalesce(json_agg(t), '[]'::json) from (${s}) t;\n`,
      };
    case 'mysql':
      return { line: `${pre}mysql ${c.args ?? ''} --batch`, wrap: (s) => `${s};\n` };
    default:
      return { line: `${pre}${c.command ?? ''}`, wrap: (s) => `${s}\n` };
  }
}

const unescapeMysql = (v: string): string | null =>
  v === '\\N' || v === 'NULL' // `mysql --batch` prints NULL as the word NULL (a text value 'NULL' is ambiguous)
    ? null
    : v.replace(
        /\\([tn0\\r])/g,
        (_m, c: string) => ({ t: '\t', n: '\n', '0': '\0', '\\': '\\', r: '\r' })[c] ?? c,
      );

/** `mysql --batch` output: header line, then tab-separated rows; values are strings. */
export function parseMysqlTsv(out: string): Row[] {
  const lines = out.split('\n').filter((l) => l.length > 0);
  if (lines.length === 0) return [];
  const cols = lines[0].split('\t');
  return lines
    .slice(1)
    .map((l) => Object.fromEntries(l.split('\t').map((v, i) => [cols[i], unescapeMysql(v)])));
}

export function parseRows(kind: DbConnection['kind'], stdout: string): Row[] {
  if (kind === 'mysql') return parseMysqlTsv(stdout);
  const t = stdout.trim();
  if (t === '') return []; // sqlite3 -json prints nothing for an empty result
  let j: unknown;
  try {
    j = JSON.parse(t);
  } catch {
    throw new DbError(`the database command did not print JSON: ${t.slice(0, 120)}`);
  }
  if (!Array.isArray(j)) throw new DbError('the database command must print a JSON array of row objects');
  return j as Row[];
}

/** Runs one read-only query through the adapter registered for `c.kind`. Throws DbError on failure. */
export async function runSql(
  c: DbConnection,
  sql: string,
  cwd: string,
  env?: NodeJS.ProcessEnv,
): Promise<Row[]> {
  const adapter = DB_ADAPTERS.find(c.kind);
  if (!adapter)
    throw new DbError(`unknown database kind "${c.kind}" (known: ${DB_ADAPTERS.ids().join(', ')})`);
  return adapter.run(c, assertReadOnly(sql), { cwd, env });
}
