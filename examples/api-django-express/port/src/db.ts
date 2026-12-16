import knex, { type Knex } from 'knex';
import pg from 'pg';

// bigint ids come back as numbers like Django integers
pg.types.setTypeParser(20, (v) => Number(v));
// Django (USE_TZ) hands out aware datetimes and DjangoJSONEncoder prints them with milliseconds and a `Z`
// (microseconds are cut, not rounded). Keep the raw value and cut it here: the connection runs in UTC.
const RAW = /^(\d{4}-\d\d-\d\d) (\d\d:\d\d:\d\d)(?:\.(\d+))?/;
pg.types.setTypeParser(1184, (v) => {
  const m = RAW.exec(v);
  return m ? `${m[1]}T${m[2]}.${(m[3] ?? '').padEnd(3, '0').slice(0, 3)}Z` : v;
});

export function connect(url: string): Knex {
  return knex({
    client: 'pg',
    connection: url,
    pool: {
      min: 1,
      max: 10,
      afterCreate(conn: pg.Client, done: (err: Error | null, conn: pg.Client) => void) {
        conn.query("SET TIME ZONE 'UTC'", (err: Error | null) => done(err, conn));
      },
    },
  });
}
