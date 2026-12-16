import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, it } from 'node:test';
import { parseApiConfig } from '../../src/modes/api/config.js';
import { compareDb, compareTable, integrity } from '../../src/modes/api/db/diff.js';
import {
  assertReadOnly,
  commandFor,
  DbError,
  parseMysqlTsv,
  parseRows,
  runSql,
} from '../../src/modes/api/db/query.js';
import { canonicalise, cell, type DbSnapshot, snapshotSide } from '../../src/modes/api/db/snapshot.js';
import type { LogicalTable } from '../../src/modes/api/types.js';

const users: LogicalTable = {
  key: ['username'],
  ignore: ['id'],
  softDelete: 'deleted',
  columns: {
    email: { pattern: '@' },
    username: { notEmpty: true },
    password: { as: 'bcrypt-cost' },
    created: { as: 'timestamp' },
  },
};

describe('db queries', () => {
  it('builds one command line per connection kind (with an exec prefix)', () => {
    assert.equal(
      commandFor({ kind: 'sqlite', path: "/d/it's.db" }).line,
      "sqlite3 -readonly -json '/d/it'\\''s.db'",
    );
    const pg = commandFor({ kind: 'postgres', args: '-h 127.0.0.1 -U app appdb', exec: 'docker exec -i pg' });
    assert.equal(pg.line, 'docker exec -i pg psql -h 127.0.0.1 -U app appdb -X -At -v ON_ERROR_STOP=1');
    assert.equal(pg.wrap('select 1'), "select coalesce(json_agg(t), '[]'::json) from (select 1) t;\n");
    assert.equal(commandFor({ kind: 'mysql', args: '-u r db' }).line, 'mysql -u r db --batch');
    assert.equal(commandFor({ kind: 'command', command: './q.sh' }).line, './q.sh');
  });
  it('only allows a single SELECT/WITH statement', () => {
    assert.equal(assertReadOnly('  select 1;  '), 'select 1');
    assert.equal(
      assertReadOnly('WITH a AS (select 1) select * from a'),
      'WITH a AS (select 1) select * from a',
    );
    for (const bad of [
      'delete from users',
      'select 1; drop table users',
      'update x set a=1',
      'pragma writable_schema=1',
    ])
      assert.throws(() => assertReadOnly(bad), DbError);
  });
  it('parses JSON rows, empty output and mysql TSV (NULL and escapes)', () => {
    assert.deepEqual(parseRows('sqlite', ''), []);
    assert.deepEqual(parseRows('postgres', '[{"a":1}]\n'), [{ a: 1 }]);
    assert.throws(() => parseRows('command', 'oops'), /did not print JSON/);
    assert.throws(() => parseRows('command', '{"a":1}'), /JSON array/);
    assert.deepEqual(parseMysqlTsv('a\tb\n1\t\\N\nx\\ty\tline\\nbreak\n'), [
      { a: '1', b: null },
      { a: 'x\ty', b: 'line\nbreak' },
    ]);
    // `mysql --batch` writes NULL as the word NULL
    assert.deepEqual(parseMysqlTsv('a\tb\n1\tNULL\n'), [{ a: '1', b: null }]);
  });
  it('runs a command-kind query and reports a failing command', async () => {
    const rows = await runSql(
      { kind: 'command', command: `cat >/dev/null; echo '[{"n":3}]'` },
      'select 1',
      os.tmpdir(),
    );
    assert.deepEqual(rows, [{ n: 3 }]);
    await assert.rejects(
      () => runSql({ kind: 'command', command: 'echo bad >&2; exit 2' }, 'select 1', os.tmpdir()),
      /exit 2.*bad/s,
    );
  });
});

describe('canonical rows', () => {
  it('stringifies values, applies column rules and splits soft-deleted rows', () => {
    const c = canonicalise(
      [
        {
          id: 1,
          username: 'a',
          email: 'a@x',
          password: '$2a$10$abcdefghijklmnopqrstuv',
          created: '2026-01-01',
          deleted: null,
          flag: true,
        },
        {
          id: 2,
          username: 'b',
          email: 'b@x',
          password: 'plain',
          created: null,
          deleted: '2026-02-02',
          flag: false,
        },
      ],
      users,
    );
    assert.equal(c.raw, 2);
    assert.deepEqual(c.live, [
      { username: 'a', email: 'a@x', password: 'bcrypt10', created: '<ts>', flag: '1' },
    ]);
    assert.equal(c.softDeleted.length, 1);
    assert.equal(cell(0), '0');
    assert.equal(cell(undefined), null);
    assert.equal(cell({ a: 1 }), '{"a":1}');
  });
});

const tbl = (live: Record<string, string | null>[], softDeleted: Record<string, string | null>[] = []) => ({
  raw: live.length + softDeleted.length,
  live,
  softDeleted,
});

describe('db diff', () => {
  const T = {
    key: ['username'],
    softDelete: 'deleted',
    columns: { email: { pattern: '@' }, bio: {} },
  } as LogicalTable;
  it('missing and extra rows are high', () => {
    const fs = compareTable(
      'users',
      T,
      tbl([{ username: 'a' }, { username: 'b' }]),
      tbl([{ username: 'a' }, { username: 'c' }]),
      'gin',
      'express',
    );
    assert.deepEqual(fs.map((f) => f.category).sort(), ['row-extra', 'row-missing']);
    assert.ok(fs.every((f) => f.severity === 'high'));
    assert.match(
      fs.find((f) => f.category === 'row-missing')?.fixHint ?? '',
      /did not persist.*\{username=b\}/,
    );
  });
  it('same key, different column: value or null-vs-empty', () => {
    const fs = compareTable(
      'users',
      T,
      tbl([
        { username: 'a', bio: null, email: 'a@x' },
        { username: 'b', bio: null, email: 'b@x' },
      ]),
      tbl([
        { username: 'a', bio: '', email: 'a@x' },
        { username: 'b', bio: '', email: 'B@x' },
      ]),
      'gin',
      'flask',
    );
    assert.deepEqual(fs.map((f) => `${f.category}:${f.id.split(':').pop()}`).sort(), [
      'column-value:email',
      'null-vs-empty:bio',
    ]);
  });
  it('soft-delete retention differs', () => {
    const fs = compareTable(
      'users',
      T,
      tbl([{ username: 'a' }], [{ username: 'x' }, { username: 'y' }]),
      tbl([{ username: 'a' }]),
      'gin',
      'express',
    );
    assert.equal(fs.length, 1);
    assert.equal(fs[0].category, 'retention');
    assert.match(fs[0].summary, /gin keeps 2 soft-deleted row\(s\); express keeps 0/);
  });
  it('invalid stored values and duplicates are compared with the same predicate on both sides', () => {
    const fs = compareTable(
      'users',
      T,
      tbl([{ username: 'a', email: 'a@x' }]),
      tbl([
        { username: 'a', email: 'a@x' },
        { username: 'a', email: 'nope' },
      ]),
      'gin',
      'express',
    );
    assert.deepEqual(fs.map((f) => f.category).sort(), ['duplicates', 'invalid-value']);
    assert.ok(fs.every((f) => f.severity === 'high'));
    const stricter = compareTable(
      'users',
      T,
      tbl([{ username: 'a', email: 'bad' }]),
      tbl([{ username: 'a', email: 'bad' }]),
      'gin',
      'express',
    );
    assert.deepEqual(stricter, [], 'both sides equally invalid: nothing to report');
    assert.deepEqual(integrity([{ username: 'a', email: 'x' }], T).badPattern, { email: 1 });
  });
  it('named checks differ, and a failing mapping is reported instead of hidden', () => {
    const cfg = parseApiConfig(
      {
        old: { name: 'gin', baseUrl: 'http://a:1' },
        new: { name: 'ex', baseUrl: 'http://b:2' },
        corpus: [{ kind: 'bruno', path: 'x' }],
      },
      os.tmpdir(),
    );
    const db = {
      logical: { users: T },
      old: { connection: { kind: 'command' as const, command: 'x' }, tables: {} },
      new: { connection: { kind: 'command' as const, command: 'x' }, tables: {} },
      checks: { orphans: { description: 'tags on no article' } },
    };
    const snap = (side: 'old' | 'new', orphans: number | null, err?: string): DbSnapshot => ({
      side,
      tables: { users: err ? { raw: 0, live: [], softDeleted: [], error: err } : tbl([{ username: 'a' }]) },
      checks: { orphans },
      errors: [],
    });
    const r = compareDb(cfg, db, snap('old', 4), snap('new', 7));
    assert.equal(r.findings.length, 1);
    assert.equal(r.findings[0].id, 'db:check:orphans');
    assert.equal(r.findings[0].severity, 'high');
    assert.deepEqual(r.tables[0], {
      table: 'users',
      old: { raw: 1, live: 1, softDeleted: 0 },
      new: { raw: 1, live: 1, softDeleted: 0 },
    });
    const f = compareDb(cfg, db, snap('old', 4), snap('new', 4, 'no such table'));
    assert.equal(f.findings[0].category, 'query-failed');
    // noise: a check that differs between two OLD snapshots is not attributable
    const n = compareDb(cfg, db, snap('old', 4), snap('new', 7), [snap('old', 5)]);
    assert.equal(n.findings[0].noise, true);
  });
});

const hasSqlite = spawnSync('sqlite3', ['-version']).status === 0;
describe('sqlite end to end: two physical schemas, one logical model', {
  skip: !hasSqlite && 'sqlite3 CLI not installed',
}, () => {
  it('maps a soft-delete schema and a hard-delete schema and diffs them', async () => {
    const d = fs.mkdtempSync(path.join(os.tmpdir(), 'rwa-db-'));
    const a = path.join(d, 'old.db');
    const b = path.join(d, 'new.db');
    const sql = (file: string, s: string) => assert.equal(spawnSync('sqlite3', [file, s]).status, 0);
    sql(
      a,
      "create table user_models(id integer primary key, username text, email text, bio text, deleted_at text); insert into user_models values (1,'ann','ann@x','',null),(2,'bob','bob@x','', '2026-01-01'),(3,'cy','cy@x','',null);",
    );
    sql(
      b,
      "create table users(uid integer primary key, login text, mail text, about text); insert into users values (9,'ann','ann@x',NULL),(8,'cy','cy-at-x',NULL);",
    );
    const cfg = parseApiConfig(
      {
        old: { name: 'gin', baseUrl: 'http://a:1' },
        new: { name: 'flask', baseUrl: 'http://b:2' },
        corpus: [{ kind: 'bruno', path: 'x' }],
        db: {
          logical: {
            users: { key: ['username'], softDelete: 'deleted', columns: { email: { pattern: '@' } } },
          },
          old: {
            connection: { kind: 'sqlite', path: a },
            tables: {
              users: 'select username, email, bio, deleted_at is not null as deleted from user_models',
            },
            checks: { empty_bio: "select count(*) from user_models where bio = ''" },
          },
          new: {
            connection: { kind: 'sqlite', path: b },
            tables: {
              users: 'select login as username, mail as email, about as bio, 0 as deleted from users',
            },
            checks: { empty_bio: "select count(*) from users where about = ''" },
          },
          checks: { empty_bio: { description: "bio stored as ''" } },
        },
      },
      d,
    );
    assert.ok(cfg.db);
    const o = await snapshotSide(cfg, 'old', cfg.db);
    const n = await snapshotSide(cfg, 'new', cfg.db);
    assert.deepEqual(o.errors, []);
    assert.equal(o.tables.users.softDeleted.length, 1);
    assert.equal(n.checks.empty_bio, 0);
    const r = compareDb(cfg, cfg.db, o, n);
    const cats = r.findings.map((f) => f.category).sort();
    assert.deepEqual(cats, ['check', 'column-value', 'invalid-value', 'null-vs-empty', 'retention']);
    assert.equal(r.findings.find((f) => f.category === 'invalid-value')?.severity, 'high');
    fs.rmSync(d, { recursive: true });
  });
});
