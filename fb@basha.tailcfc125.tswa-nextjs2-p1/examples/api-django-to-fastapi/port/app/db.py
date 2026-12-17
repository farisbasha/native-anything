"""PostgreSQL access (psycopg 3, a small pool) and the schema.

The schema is Django's: same table and column names as the migrations of accounts, articles, comments and jwt_ninja
(plus the fixture's `comments_comment.deleted_at`), created only when missing, so a database Django migrated can be
adopted as is. NOTE `accounts_user_followers.from_user_id` is the FOLLOWED user and `to_user_id` the follower (the
many-to-many is declared on the followed side: `profile.followers.add(request.user)`). Email's unique index comes
before username's, so a registration that clashes on both reports "email" first, as Django's table does.
"""

from contextlib import contextmanager
from datetime import datetime, timezone
from typing import Any, Iterator

from psycopg import Connection
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

from . import config

SCHEMA = """
create table if not exists accounts_user (
  id bigserial primary key,
  password varchar(128) not null,
  last_login timestamptz,
  is_superuser boolean not null,
  is_staff boolean not null,
  is_active boolean not null,
  date_joined timestamptz not null,
  email varchar(254) not null unique,
  username varchar(60) not null unique,
  bio text not null,
  image varchar(200)
);
create table if not exists accounts_user_followers (
  id bigserial primary key,
  from_user_id bigint not null references accounts_user (id),
  to_user_id bigint not null references accounts_user (id),
  unique (from_user_id, to_user_id)
);
create table if not exists articles_tag (
  id bigserial primary key,
  name varchar(100) not null unique
);
create table if not exists articles_article (
  id bigserial primary key,
  title varchar(150) not null,
  summary text not null,
  content text not null,
  created timestamptz not null,
  updated timestamptz not null,
  slug varchar(255) not null unique,
  author_id bigint not null references accounts_user (id)
);
create index if not exists articles_article_author_id on articles_article (author_id);
create table if not exists articles_article_tags (
  id bigserial primary key,
  article_id bigint not null references articles_article (id),
  tag_id bigint not null references articles_tag (id),
  unique (article_id, tag_id)
);
create table if not exists articles_article_favorites (
  id bigserial primary key,
  article_id bigint not null references articles_article (id),
  user_id bigint not null references accounts_user (id),
  unique (article_id, user_id)
);
create table if not exists comments_comment (
  id bigserial primary key,
  content text not null,
  created timestamptz not null,
  updated timestamptz not null,
  article_id bigint not null references articles_article (id),
  author_id bigint not null references accounts_user (id),
  deleted_at timestamptz
);
create index if not exists comments_comment_article_id on comments_comment (article_id);
create index if not exists comments_comment_author_id on comments_comment (author_id);
create table if not exists jwt_ninja_session (
  id varchar(43) primary key,
  created_at timestamptz not null,
  updated_at timestamptz not null,
  expired_at timestamptz,
  ip_address inet,
  data jsonb not null,
  user_id bigint not null references accounts_user (id),
  previous_refresh_jti varchar(43),
  refresh_jti varchar(43),
  rotated_at timestamptz,
  location jsonb,
  user_agent text not null
);
create index if not exists jwt_ninja_session_expired_at on jwt_ninja_session (expired_at);
create index if not exists jwt_ninja_session_user_id on jwt_ninja_session (user_id);
"""

pool: ConnectionPool | None = None


def open_pool(url: str = config.DATABASE_URL) -> ConnectionPool:
    """Autocommit connections in UTC, like Django's (`USE_TZ`, `TIME_ZONE = "UTC"`, no `ATOMIC_REQUESTS`)."""
    global pool
    pool = ConnectionPool(
        url,
        min_size=1,
        max_size=20,
        kwargs={"autocommit": True, "row_factory": dict_row, "options": "-c timezone=UTC"},
        open=True,
        timeout=60,
    )
    pool.wait()
    with pool.connection() as conn:
        conn.execute(SCHEMA)
    return pool


@contextmanager
def connection() -> Iterator[Connection]:
    assert pool is not None, "database pool is not open"
    with pool.connection() as conn:
        yield conn


def rows(conn: Connection, sql: str, params: tuple | list = ()) -> list[dict[str, Any]]:
    return conn.execute(sql, params).fetchall()


def one(conn: Connection, sql: str, params: tuple | list = ()) -> dict[str, Any] | None:
    return conn.execute(sql, params).fetchone()


def iso(value: datetime | None) -> str | None:
    """DjangoJSONEncoder: ISO 8601, microseconds cut to milliseconds, UTC as `Z`."""
    if value is None:
        return None
    return value.astimezone(timezone.utc).isoformat(timespec="milliseconds").replace("+00:00", "Z")
