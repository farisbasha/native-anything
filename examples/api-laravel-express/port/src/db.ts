import knex, { type Knex } from 'knex';
import pg from 'pg';

// Laravel returns timestamps as 'Y-m-d H:i:s' strings; keep them as strings and format at the edge.
pg.types.setTypeParser(1114, (v) => v);
pg.types.setTypeParser(1184, (v) => v);
// bigint ids (id()/foreignId()) come back as numbers like Eloquent's integer keys
pg.types.setTypeParser(20, (v) => Number(v));

export function connect(url: string): Knex {
  return knex({ client: 'pg', connection: url, pool: { min: 1, max: 10 } });
}

/** Eloquent `Carbon::now()` stored by `timestamps()`: second precision, UTC. */
export const now = (): string => new Date().toISOString().slice(0, 19).replace('T', ' ');

/** Eloquent JSON serialisation of a Carbon date: `2026-12-16T10:00:00.000000Z` (UTC, microseconds). */
export const iso = (v: string | null): string | null =>
  v === null ? null : `${v.slice(0, 19).replace(' ', 'T')}.000000Z`;
