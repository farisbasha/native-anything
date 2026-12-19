// PostgreSQL through pgx: Django's tables and the queries the original's ORM calls make. Autocommit, like Django
// without ATOMIC_REQUESTS; a transaction only where the original has `transaction.atomic()` or Django's delete
// collector (data.*). NOTE accounts_user_followers.from_user_id is the FOLLOWED user and to_user_id the follower.
package main

import (
	"context"
	"errors"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"
)

var db *pgxpool.Pool

// schema is the DDL of the original's migrations (accounts, articles, comments with the fixture's deleted_at,
// jwt_ninja), created only when missing, so the port can also adopt a database Django migrated (data.01).
const schema = `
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
`

// User is a row of accounts_user.
type User struct {
	ID       int64
	Email    string
	Username string
	Bio      string
	Image    *string
	Password string
	IsActive bool
}

const userCols = "id, email, username, bio, image, password, is_active"

func scanUser(row pgx.Row) (*User, error) {
	var u User
	if err := row.Scan(&u.ID, &u.Email, &u.Username, &u.Bio, &u.Image, &u.Password, &u.IsActive); err != nil {
		return nil, err
	}
	return &u, nil
}

func userByID(ctx context.Context, id int64, activeOnly bool) (*User, error) {
	q := "select " + userCols + " from accounts_user where id = $1"
	if activeOnly {
		q += " and is_active"
	}
	return scanUser(db.QueryRow(ctx, q, id))
}

func usersByID(ctx context.Context, ids []int64) (map[int64]*User, error) {
	out := map[int64]*User{}
	if len(ids) == 0 {
		return out, nil
	}
	rows, err := db.Query(ctx, "select "+userCols+" from accounts_user where id = any($1)", ids)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	for rows.Next() {
		u, err := scanUser(rows)
		if err != nil {
			return nil, err
		}
		out[u.ID] = u
	}
	return out, rows.Err()
}

func insertSession(ctx context.Context, id string, userID int64, seconds int) error {
	_, err := db.Exec(ctx, `insert into jwt_ninja_session (id, created_at, updated_at, expired_at, ip_address, data, user_id, user_agent)
		values ($1, now(), now(), now() + make_interval(secs => $2), '127.0.0.1', '{}', $3, '')`, id, float64(seconds), userID)
	return err
}

func sessionExpired(ctx context.Context, id string) (bool, error) {
	var expired bool
	err := db.QueryRow(ctx, "select (expired_at is not null and expired_at < now()) from jwt_ninja_session where id = $1", id).Scan(&expired)
	return expired, err
}

// followedAmong is the authors of `ids` that `viewer` follows (one query for a page, like an `Exists` annotation).
func followedAmong(ctx context.Context, viewer int64, ids []int64) (map[int64]bool, error) {
	out := map[int64]bool{}
	if len(ids) == 0 {
		return out, nil
	}
	rows, err := db.Query(ctx, "select from_user_id from accounts_user_followers where to_user_id = $1 and from_user_id = any($2)", viewer, ids)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	for rows.Next() {
		var id int64
		if err := rows.Scan(&id); err != nil {
			return nil, err
		}
		out[id] = true
	}
	return out, rows.Err()
}

// isFollower is `profile.followers.filter(pk=user.id).exists()`.
func isFollower(ctx context.Context, profileID int64, userID int64) (bool, error) {
	var ok bool
	err := db.QueryRow(ctx, "select exists (select 1 from accounts_user_followers where from_user_id = $1 and to_user_id = $2)", profileID, userID).Scan(&ok)
	return ok, err
}

// Article is a row of articles_article with the annotations of `Article.objects.with_favorites(user)`.
type Article struct {
	ID         int64
	AuthorID   int64
	Title      string
	Summary    string
	Content    string
	Slug       string
	Created    time.Time
	Updated    time.Time
	NumFav     int64
	IsFavorite bool
}

// articleSelect is `with_favorites(user)`: the favorite count, and whether `$1` (or nobody) favorited it.
func articleSelect(viewer *int64) string {
	fav := "false"
	if viewer != nil {
		fav = "exists (select 1 from articles_article_favorites f where f.article_id = a.id and f.user_id = $1)"
	}
	return "select a.id, a.author_id, a.title, a.summary, a.content, a.slug, a.created, a.updated, " +
		"(select count(*) from articles_article_favorites f where f.article_id = a.id), " + fav +
		" as is_favorite from articles_article a"
}

func scanArticle(row pgx.Row) (*Article, error) {
	var a Article
	err := row.Scan(&a.ID, &a.AuthorID, &a.Title, &a.Summary, &a.Content, &a.Slug, &a.Created, &a.Updated, &a.NumFav, &a.IsFavorite)
	if err != nil {
		return nil, err
	}
	return &a, nil
}

// articleBy is `get_or_404(Article.objects.with_favorites(user), ..., <col>=v)`; nil when there is none.
func articleBy(ctx context.Context, viewer *int64, col string, v any) (*Article, error) {
	args := []any{}
	n := "$1"
	if viewer != nil {
		args = append(args, *viewer)
		n = "$2"
	}
	a, err := scanArticle(db.QueryRow(ctx, articleSelect(viewer)+" where a."+col+" = "+n, append(args, v)...))
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	return a, err
}

func queryArticles(ctx context.Context, sql string, args ...any) ([]*Article, error) {
	rows, err := db.Query(ctx, sql, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []*Article{}
	for rows.Next() {
		a, err := scanArticle(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, a)
	}
	return out, rows.Err()
}

// tagsOf is the tag names of each article.
func tagsOf(ctx context.Context, ids []int64) (map[int64][]string, error) {
	out := map[int64][]string{}
	rows, err := db.Query(ctx, "select at.article_id, t.name from articles_article_tags at join articles_tag t on t.id = at.tag_id where at.article_id = any($1)", ids)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	for rows.Next() {
		var id int64
		var name string
		if err := rows.Scan(&id, &name); err != nil {
			return nil, err
		}
		out[id] = append(out[id], name)
	}
	return out, rows.Err()
}

// tagIDs is `Tag.objects.get_or_create(name=name)` per name: an autocommit select, then an insert, outside the
// article's transaction, so a failed article insert leaves its tags behind (data.04).
func tagIDs(ctx context.Context, names []string) ([]int64, error) {
	ids := []int64{}
	for _, name := range names {
		var id int64
		err := db.QueryRow(ctx, "select id from articles_tag where name = $1", name).Scan(&id)
		if errors.Is(err, pgx.ErrNoRows) {
			err = db.QueryRow(ctx, "insert into articles_tag (name) values ($1) returning id", name).Scan(&id)
			if isIntegrity(err) {
				err = db.QueryRow(ctx, "select id from articles_tag where name = $1", name).Scan(&id)
			}
		}
		if err != nil {
			return nil, err
		}
		ids = append(ids, id)
	}
	return ids, nil
}

// setTags is `article.tags.set(tag_objs)` inside the caller's transaction.
func setTags(ctx context.Context, tx pgx.Tx, articleID int64, ids []int64) error {
	if _, err := tx.Exec(ctx, "delete from articles_article_tags where article_id = $1", articleID); err != nil {
		return err
	}
	seen := map[int64]bool{}
	for _, id := range ids {
		if seen[id] {
			continue
		}
		seen[id] = true
		if _, err := tx.Exec(ctx, "insert into articles_article_tags (article_id, tag_id) values ($1, $2)", articleID, id); err != nil {
			return err
		}
	}
	return nil
}

// slugFor is `Article.save()`: the slug is recomputed from the title on every save, and a slug another article has
// gets `-` and 8 hex digits (data.03).
func slugFor(ctx context.Context, title string, self int64) (string, error) {
	slug := slugify(title)
	var taken bool
	err := db.QueryRow(ctx, "select exists (select 1 from articles_article where slug = $1 and id <> $2)", slug, self).Scan(&taken)
	if err != nil {
		return "", err
	}
	if taken {
		return slug + "-" + slugSuffix(), nil
	}
	return slug, nil
}

// isIntegrity is psycopg's IntegrityError: SQLSTATE class 23.
func isIntegrity(err error) bool {
	var pg *pgconn.PgError
	return errors.As(err, &pg) && strings.HasPrefix(pg.Code, "23")
}

// uniqueField is `clean_integrity_error`: the column of the `Key (col)=(...)` detail of a unique violation (data.09).
func uniqueField(err error) string {
	var pg *pgconn.PgError
	if !errors.As(err, &pg) || pg.Code != "23505" || !strings.HasPrefix(pg.Detail, "Key (") {
		return ""
	}
	rest := pg.Detail[len("Key ("):]
	if i := strings.IndexByte(rest, ')'); i >= 0 {
		return rest[:i]
	}
	return ""
}

func isNoRows(err error) bool { return errors.Is(err, pgx.ErrNoRows) }
