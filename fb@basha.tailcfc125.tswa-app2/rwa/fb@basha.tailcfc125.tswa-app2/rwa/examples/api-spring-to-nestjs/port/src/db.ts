import { Global, Injectable, Module } from '@nestjs/common';
import { DatabaseSync, type SQLInputValue } from 'node:sqlite';

// The same schema as the original's Flyway migration V1__create_tables.sql (kept verbatim so the logical
// mapping of the parity config is one SQL per table on both sides).
const MIGRATION = `
create table if not exists users (
  id varchar(255) primary key,
  username varchar(255) UNIQUE,
  password varchar(255),
  email varchar(255) UNIQUE,
  bio text,
  image varchar(511)
);
create table if not exists articles (
  id varchar(255) primary key,
  user_id varchar(255),
  slug varchar(255) UNIQUE,
  title varchar(255),
  description text,
  body text,
  created_at TIMESTAMP NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
create table if not exists article_favorites (
  article_id varchar(255) not null,
  user_id varchar(255) not null,
  primary key(article_id, user_id)
);
create table if not exists follows (
  user_id varchar(255) not null,
  follow_id varchar(255) not null
);
create table if not exists tags (
  id varchar(255) primary key,
  name varchar(255) not null
);
create table if not exists article_tags (
  article_id varchar(255) not null,
  tag_id varchar(255) not null
);
create table if not exists comments (
  id varchar(255) primary key,
  body text,
  article_id varchar(255),
  user_id varchar(255),
  created_at TIMESTAMP NOT NULL,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
`;

export type Row = Record<string, string | number | null>;
export type Param = SQLInputValue;

@Injectable()
export class Db {
  private readonly db = new DatabaseSync(process.env.DB_PATH ?? 'dev.db');

  constructor() {
    this.db.exec('PRAGMA busy_timeout = 3000');
    this.db.exec(MIGRATION);
  }

  all(sql: string, ...params: Param[]): Row[] {
    return this.db.prepare(sql).all(...params) as Row[];
  }

  get(sql: string, ...params: Param[]): Row | undefined {
    return this.db.prepare(sql).get(...params) as Row | undefined;
  }

  run(sql: string, ...params: Param[]): void {
    this.db.prepare(sql).run(...params);
  }

  /** `@Transactional`. */
  tx<T>(fn: () => T): T {
    this.db.exec('BEGIN');
    try {
      const r = fn();
      this.db.exec('COMMIT');
      return r;
    } catch (e) {
      this.db.exec('ROLLBACK');
      throw e;
    }
  }
}

/** MyBatis `<foreach open="(" close=")">` over an empty list renders nothing at all, which is a SQL syntax error. */
export function inList(ids: string[]): { sql: string; params: string[] } {
  if (ids.length === 0) return { sql: '', params: [] };
  return { sql: `(${ids.map(() => '?').join(',')})`, params: ids };
}

@Global()
@Module({ providers: [Db], exports: [Db] })
export class DbModule {}
