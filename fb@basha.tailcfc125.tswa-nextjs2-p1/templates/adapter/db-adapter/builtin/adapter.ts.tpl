import type { DbAdapter } from './registry.js';

/**
 * {{title}} database adapter. TODO(adapter): which database and which client (a CLI through `sh`, or a library).
 * Guide: docs/contributing/adapters.md. Register it with one line in `db/registry.ts`:
 *   DB_ADAPTERS.register({{camel}}Adapter);
 * `sql` is already checked to be a single SELECT/WITH when `run` is called. Values must come back JSON-safe:
 * NULL as null, big integers and timestamps as strings, text intact.
 */
export const {{camel}}Adapter: DbAdapter = {
  id: '{{id}}',
  describe: 'TODO(adapter): one line',
  required: [], // TODO(adapter): connection fields that must be set, e.g. ['path']
  async run(_connection, _sql, _ctx) {
    throw new Error('TODO(adapter): run the query and return the rows');
  },
};
