import { Registry } from '../../../core/registry.js';
import { sh } from '../../../core/util/exec.js';
import type { DbConnection } from '../types.js';
import { queryViaAdapter } from './adapter.js';
import { commandFor, DbError, parseRows, type Row } from './query.js';

/**
 * A database adapter runs one read-only SQL query and returns rows. To add one that lives in this repository, add one
 * `DB_ADAPTERS.register({...})` call below (`rwa new db-adapter <id>` scaffolds the file). Adapters in any other
 * language use `connection.kind: "adapter"` (command-adapter protocol), no registration needed. Whatever the adapter,
 * `runSql` rejects anything but a single SELECT/WITH before the adapter sees it.
 */
export interface DbAdapter {
  /** The `connection.kind` value in the config. */
  id: string;
  describe: string;
  /** Connection fields that must be set (reported as config errors). */
  required: (keyof DbConnection)[];
  /** `sql` is already checked read-only. Throws DbError on failure. */
  run(c: DbConnection, sql: string, ctx: { cwd: string; env?: NodeJS.ProcessEnv }): Promise<Row[]>;
}

export const DB_ADAPTERS = new Registry<DbAdapter>('database adapter');

/** The three database CLIs and the raw `command` kind all run a shell line with the SQL on stdin. */
const viaShell = (id: DbAdapter['id'], describe: string, required: DbAdapter['required']): DbAdapter => ({
  id,
  describe,
  required,
  async run(c, sql, ctx) {
    const { line, wrap } = commandFor(c);
    const r = await sh(line, {
      cwd: ctx.cwd,
      env: ctx.env,
      input: wrap(sql),
      timeoutMs: c.timeoutMs ?? 120_000,
    });
    if (r.code !== 0)
      throw new DbError(
        `database command failed (exit ${r.code}): ${(r.stderr || r.stdout).trim().slice(0, 400)}`,
      );
    return parseRows(c.kind, r.stdout);
  },
});

DB_ADAPTERS.register(viaShell('sqlite', 'SQLite file through the sqlite3 CLI (read-only)', ['path']));
DB_ADAPTERS.register(viaShell('postgres', 'PostgreSQL through psql (args, optional exec prefix)', []));
DB_ADAPTERS.register(
  viaShell('mysql', 'MySQL/MariaDB through the mysql CLI (args, optional exec prefix)', []),
);
DB_ADAPTERS.register(
  viaShell('command', 'any command that reads SQL on stdin and prints a JSON array of rows', ['command']),
);
DB_ADAPTERS.register({
  id: 'adapter',
  describe: 'an adapter written in any language, run as a command (command-adapter protocol)',
  required: ['command'],
  run: queryViaAdapter,
});
