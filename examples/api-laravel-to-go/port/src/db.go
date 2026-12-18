package main

// The original's tables (its migrations as `pg_dump --schema-only` prints them, the fixture's `deleted_at` included)
// and the statements Eloquent sends, from PostgreSQL's statement log of the original. Lists without `ORDER BY` keep
// Eloquent's query shape: PostgreSQL's plan decides the row order (rules data.01 to data.09).

import (
	"context"
	"database/sql"
	"errors"
	"time"
)

const schema = `
create table if not exists users (
    id bigserial constraint users_pkey primary key,
    name character varying(255),
    email character varying(255) not null constraint users_email_unique unique,
    email_verified_at timestamp(0) without time zone,
    password character varying(255) not null,
    remember_token character varying(100),
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    username character varying(255) not null constraint users_username_unique unique,
    bio text,
    image text
);
create table if not exists author_follower (
    author_id bigint not null constraint author_follower_author_id_foreign references users(id) on delete cascade,
    follower_id bigint not null constraint author_follower_follower_id_foreign references users(id) on delete cascade,
    constraint author_follower_author_id_follower_id_unique unique (author_id, follower_id)
);
create table if not exists articles (
    id bigserial constraint articles_pkey primary key,
    author_id bigint not null constraint articles_author_id_foreign references users(id) on delete cascade,
    slug character varying(255) not null constraint articles_slug_unique unique,
    title character varying(255) not null,
    description character varying(510) not null,
    body text not null,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);
create table if not exists comments (
    id bigserial constraint comments_pkey primary key,
    article_id bigint not null constraint comments_article_id_foreign references articles(id) on delete cascade,
    author_id bigint not null constraint comments_author_id_foreign references users(id) on delete cascade,
    body text not null,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone,
    deleted_at timestamp(0) without time zone
);
create table if not exists tags (
    id bigserial constraint tags_pkey primary key,
    name character varying(255) not null constraint tags_name_unique unique,
    created_at timestamp(0) without time zone,
    updated_at timestamp(0) without time zone
);
create table if not exists article_tag (
    article_id bigint not null constraint article_tag_article_id_foreign references articles(id) on delete cascade,
    tag_id bigint not null constraint article_tag_tag_id_foreign references tags(id) on delete cascade,
    constraint article_tag_article_id_tag_id_unique unique (article_id, tag_id)
);
create table if not exists article_favorite (
    article_id bigint not null constraint article_favorite_article_id_foreign references articles(id) on delete cascade,
    user_id bigint not null constraint article_favorite_user_id_foreign references users(id) on delete cascade,
    constraint article_favorite_article_id_user_id_unique unique (article_id, user_id)
);
`

// now is what `timestamps()` writes: `Carbon::now()` as `Y-m-d H:i:s` in UTC (the column keeps no fraction).
func now() string { return time.Now().UTC().Format("2006-01-02 15:04:05") }

// carbon is a Carbon date in a resource: ISO 8601 UTC with six fraction digits (data.06).
func carbon(t sql.NullTime) any {
	if !t.Valid {
		return nil
	}
	return t.Time.UTC().Format("2006-01-02T15:04:05.000000Z")
}

func nullable(s sql.NullString) any {
	if !s.Valid {
		return nil
	}
	return s.String
}

type user struct {
	ID       int64
	Email    string
	Password string
	Username string
	Bio      sql.NullString
	Image    sql.NullString
}

type queryer interface {
	QueryRowContext(ctx context.Context, q string, args ...any) *sql.Row
}

func scanUser(row *sql.Row) (*user, error) {
	u := &user{}
	err := row.Scan(&u.ID, &u.Email, &u.Password, &u.Username, &u.Bio, &u.Image)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	return u, err
}

const userCols = `"id", "email", "password", "username", "bio", "image"`

func userByID(ctx context.Context, db queryer, id int64) (*user, error) {
	return scanUser(db.QueryRowContext(ctx, `select `+userCols+` from "users" where "id" = $1 limit 1`, id))
}

// userBy is `User::where<Column>($value)->first()`; column is a fixed name.
func userBy(ctx context.Context, db queryer, column, value string) (*user, error) {
	return scanUser(db.QueryRowContext(ctx, `select `+userCols+` from "users" where "`+column+`" = $1 limit 1`, value))
}

// userJSON is `UserResource`: a new token on every answer.
func userJSON(u *user) *Obj {
	return obj("user", obj("username", u.Username, "bio", nullable(u.Bio), "image", nullable(u.Image), "email", u.Email,
		"token", issueToken(u.ID)))
}

// following is `$viewer->following($author)`.
func following(ctx context.Context, db *sql.DB, viewer, author int64) (bool, error) {
	var b bool
	err := db.QueryRowContext(ctx, `select exists(select * from "users" inner join "author_follower" on "users"."id" = "author_follower"."follower_id" where "author_follower"."author_id" = $1 and "users"."id" = $2) as "exists"`, viewer, author).Scan(&b)
	return b, err
}

// profileJSON is `ProfileResource`: `following` only for a signed-in viewer (`$this->when($user !== null, ...)`).
func profileJSON(ctx context.Context, db *sql.DB, u *user, viewer *user) (*Obj, error) {
	p := obj("username", u.Username, "bio", nullable(u.Bio), "image", nullable(u.Image))
	if viewer != nil {
		f, err := following(ctx, db, viewer.ID, u.ID)
		if err != nil {
			return nil, err
		}
		p.Set("following", f)
	}
	return p, nil
}

type article struct {
	ID          int64
	AuthorID    int64
	Slug        string
	Title       string
	Description string
	Body        string
	CreatedAt   sql.NullTime
	UpdatedAt   sql.NullTime
}

const articleCols = `"id", "author_id", "slug", "title", "description", "body", "created_at", "updated_at"`

type scanner interface{ Scan(dest ...any) error }

func scanArticle(s scanner) (*article, error) {
	a := &article{}
	err := s.Scan(&a.ID, &a.AuthorID, &a.Slug, &a.Title, &a.Description, &a.Body, &a.CreatedAt, &a.UpdatedAt)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	return a, err
}

func articleBySlug(ctx context.Context, db *sql.DB, slug string) (*article, error) {
	return scanArticle(db.QueryRowContext(ctx, `select `+articleCols+` from "articles" where "slug" = $1 limit 1`, slug))
}

func articleByID(ctx context.Context, db *sql.DB, id int64) (*article, error) {
	return scanArticle(db.QueryRowContext(ctx, `select `+articleCols+` from "articles" where "articles"."id" = $1 limit 1`, id))
}

func articleList(ctx context.Context, db *sql.DB, q string, args ...any) ([]*article, error) {
	rows, err := db.QueryContext(ctx, q, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := []*article{}
	for rows.Next() {
		a, err := scanArticle(rows)
		if err != nil {
			return nil, err
		}
		out = append(out, a)
	}
	return out, rows.Err()
}

// tagNames runs Eloquent's own select of tag rows (`tags`.* first) and keeps the names. The full select list matters:
// `select "name" from "tags"` can be answered from the unique index alone, in name order (data.03).
func tagNames(ctx context.Context, db *sql.DB, q string, args ...any) ([]any, error) {
	rows, err := db.QueryContext(ctx, q, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	cols, err := rows.Columns()
	if err != nil {
		return nil, err
	}
	out := []any{} // an empty relation is `[]`, never null
	for rows.Next() {
		vals := make([]any, len(cols))
		ptrs := make([]any, len(cols))
		for i := range vals {
			ptrs[i] = &vals[i]
		}
		if err := rows.Scan(ptrs...); err != nil {
			return nil, err
		}
		for i, c := range cols {
			if c == "name" {
				out = append(out, vals[i].(string))
			}
		}
	}
	return out, rows.Err()
}

func int64List(ctx context.Context, db *sql.DB, q string, args ...any) ([]int64, error) {
	rows, err := db.QueryContext(ctx, q, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []int64
	for rows.Next() {
		var n int64
		if err := rows.Scan(&n); err != nil {
			return nil, err
		}
		out = append(out, n)
	}
	return out, rows.Err()
}

// articleJSON is `ArticleResource` without its wrapper.
func articleJSON(ctx context.Context, db *sql.DB, a *article, viewer *user) (*Obj, error) {
	tags, err := tagNames(ctx, db, `select "tags".*, "article_tag"."article_id" as "pivot_article_id", "article_tag"."tag_id" as "pivot_tag_id" from "tags" inner join "article_tag" on "tags"."id" = "article_tag"."tag_id" where "article_tag"."article_id" = $1`, a.ID)
	if err != nil {
		return nil, err
	}
	out := obj("slug", a.Slug, "title", a.Title, "description", a.Description, "body", a.Body, "tagList", tags,
		"createdAt", carbon(a.CreatedAt), "updatedAt", carbon(a.UpdatedAt))
	if viewer != nil {
		var fav bool
		err := db.QueryRowContext(ctx, `select exists(select * from "users" inner join "article_favorite" on "users"."id" = "article_favorite"."user_id" where "article_favorite"."article_id" = $1 and "users"."id" = $2) as "exists"`, a.ID, viewer.ID).Scan(&fav)
		if err != nil {
			return nil, err
		}
		out.Set("favorited", fav)
	}
	fans, err := int64List(ctx, db, `select "users"."id" from "users" inner join "article_favorite" on "users"."id" = "article_favorite"."user_id" where "article_favorite"."article_id" = $1`, a.ID)
	if err != nil {
		return nil, err
	}
	out.Set("favoritesCount", len(fans))
	author, err := userByID(ctx, db, a.AuthorID)
	if err != nil {
		return nil, err
	}
	if author == nil {
		out.Set("author", nil)
	} else {
		p, err := profileJSON(ctx, db, author, viewer)
		if err != nil {
			return nil, err
		}
		out.Set("author", p)
	}
	return out, nil
}

type comment struct {
	ID        int64
	AuthorID  int64
	Body      string
	CreatedAt sql.NullTime
	UpdatedAt sql.NullTime
}

const commentCols = `"id", "author_id", "body", "created_at", "updated_at"`

func scanComment(s scanner) (*comment, error) {
	c := &comment{}
	err := s.Scan(&c.ID, &c.AuthorID, &c.Body, &c.CreatedAt, &c.UpdatedAt)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, nil
	}
	return c, err
}

// commentJSON is `CommentResource` without its wrapper.
func commentJSON(ctx context.Context, db *sql.DB, c *comment, viewer *user) (*Obj, error) {
	out := obj("id", c.ID, "createdAt", carbon(c.CreatedAt), "updatedAt", carbon(c.UpdatedAt), "body", c.Body)
	author, err := userByID(ctx, db, c.AuthorID)
	if err != nil {
		return nil, err
	}
	if author == nil {
		out.Set("author", nil)
		return out, nil
	}
	p, err := profileJSON(ctx, db, author, viewer)
	if err != nil {
		return nil, err
	}
	out.Set("author", p)
	return out, nil
}
