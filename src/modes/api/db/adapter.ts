import { VERSION } from '../../../cli-help.js';
import { AdapterError, pooledSession } from '../../../core/adapters/command.js';
import { validateDef } from '../../../core/adapters/schema.js';
import type { DbConnection } from '../types.js';
import { DbError, type Row } from './query.js';

/** One read-only query through an adapter written in any language (command-adapter protocol, kind db-adapter). */
export async function queryViaAdapter(
  c: DbConnection,
  sql: string,
  ctx: { cwd: string; env?: NodeJS.ProcessEnv },
): Promise<Row[]> {
  const command = c.command ?? '';
  try {
    const session = await pooledSession({
      command,
      kind: 'db-adapter',
      cwd: ctx.cwd,
      env: ctx.env,
      timeoutMs: c.timeoutMs ?? 120_000,
      clientVersion: VERSION,
    });
    const result = await session.call('query', { sql, readOnly: true, options: c.options ?? {} });
    const errs = validateDef(result, 'DbQueryResult');
    if (errs.length)
      throw new DbError(`database adapter \`${command}\` returned an invalid result: ${errs[0]}`);
    return (result as { rows: Row[] }).rows;
  } catch (e) {
    if (e instanceof AdapterError) throw new DbError(`database adapter \`${command}\`: ${e.message}`);
    throw e;
  }
}
