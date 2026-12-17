package main

import (
	"context"
	_ "embed"
	"errors"
	"fmt"
	"os"
	"strings"
	"sync"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgtype"
	"github.com/jackc/pgx/v5/pgxpool"

	"realworld-express-go-port/src/store"
)

//go:embed store/schema.sql
var schema string

func envOr(k, d string) string {
	if v, ok := os.LookupEnv(k); ok {
		return v
	}
	return d
}

// App holds the pool and the generated queries.
type App struct {
	db *pgxpool.Pool
	q  *store.Queries
}

// openDB connects with the original's environment variables (DEV_DB_*) and creates the schema on an empty database.
func openDB(ctx context.Context) (*pgxpool.Pool, error) {
	cfg, err := pgxpool.ParseConfig("")
	if err != nil {
		return nil, err
	}
	cfg.ConnConfig.Host = envOr("DEV_DB_HOSTNAME", "localhost")
	cfg.ConnConfig.Port = 5432
	cfg.ConnConfig.User = envOr("DEV_DB_USERNAME", "postgres")
	cfg.ConnConfig.Password = envOr("DEV_DB_PASSWORD", "")
	cfg.ConnConfig.Database = envOr("DEV_DB_NAME", "postgres")
	// node-pg sends every statement as simple text; the port does too, so values reach Postgres as text literals
	cfg.ConnConfig.DefaultQueryExecMode = pgx.QueryExecModeExec
	cfg.MaxConns = 5 // Sequelize's default pool
	pool, err := pgxpool.NewWithConfig(ctx, cfg)
	if err != nil {
		return nil, err
	}
	var exists bool
	for i := 0; ; i++ {
		err = pool.QueryRow(ctx, `select exists (select 1 from pg_tables where tablename = 'Users')`).Scan(&exists)
		if err == nil || i == 60 {
			break
		}
		time.Sleep(time.Second)
	}
	if err != nil {
		return nil, err
	}
	if !exists {
		if _, err := pool.Exec(ctx, schema); err != nil {
			return nil, fmt.Errorf("schema: %w", err)
		}
	}
	return pool, nil
}

// errorMessage is the text the original's error handler writes: a Postgres error's message as node-pg reports it.
func errorMessage(err error) string {
	var pg *pgconn.PgError
	if errors.As(err, &pg) {
		return pg.Message
	}
	return err.Error()
}

// literal is Sequelize's SqlString.escape for postgres: strings quoted with `'` doubled and NUL written as `\0`,
// numbers as JS prints them, booleans as true/false.
func literal(v any) string {
	switch x := v.(type) {
	case nil, undefinedT:
		return "NULL"
	case bool:
		return fmt.Sprint(x)
	case float64:
		return numberString(x)
	case string:
		return "'" + strings.ReplaceAll(strings.ReplaceAll(x, "'", "''"), "\x00", `\0`) + "'"
	}
	return "NULL"
}

// whereEq is Sequelize's rendering of `where: { column: value }`.
func whereEq(column string, v any) (string, error) {
	switch x := v.(type) {
	case undefinedT:
		name := column[strings.LastIndex(column, ".")+1:]
		return "", fmt.Errorf(`WHERE parameter %s has invalid "undefined" value`, name)
	case nil:
		return column + " IS NULL", nil
	case []any:
		if len(x) == 0 {
			return column + " IN (NULL)", nil
		}
		parts := make([]string, len(x))
		for i, e := range x {
			parts[i] = literal(e)
		}
		return column + " IN (" + strings.Join(parts, ", ") + ")", nil
	case *Object:
		return "", fmt.Errorf("Invalid value %s", inspect(x))
	}
	return column + " = " + literal(v), nil
}

// pgText is node-pg's prepareValue for a bind parameter: numbers and booleans become their JS text.
func pgText(v any) *string {
	switch x := v.(type) {
	case nil, undefinedT:
		return nil
	case string:
		return &x
	}
	s := jsString(v)
	return &s
}

// stringViolation is Sequelize's schema check on STRING and TEXT attributes before an insert or update.
func stringViolation(fields []string, vals map[string]any) error {
	var msgs []string
	for _, f := range fields {
		switch vals[f].(type) {
		case *Object, []any:
			msgs = append(msgs, "string violation: "+f+" cannot be an array or an object")
		}
	}
	if len(msgs) > 0 {
		return errors.New(strings.Join(msgs, ",\n"))
	}
	return nil
}

// nowMillis is a JS Date (millisecond precision) that never repeats: the port answers a create in under a millisecond,
// the original in four or more, so two rows written back to back could share a createdAt in the port and then sort
// either way in `ORDER BY "createdAt" DESC` (port log entry 10). A repeat moves on by one millisecond.
var (
	clockMu   sync.Mutex
	lastStamp time.Time
)

func nowMillis() time.Time {
	clockMu.Lock()
	defer clockMu.Unlock()
	t := time.Now().UTC().Truncate(time.Millisecond)
	if !t.After(lastStamp) {
		t = lastStamp.Add(time.Millisecond)
	}
	lastStamp = t
	return t
}

func ts(t time.Time) pgtype.Timestamptz { return pgtype.Timestamptz{Time: t, Valid: true} }

// userRow is a Users row as `User.findOne` reads it; email is omitted where the original excludes it.
type userRow struct {
	id                          int32
	email, username, bio, image any // JS values: a string or nil after a read; raw request values after an update
	password                    *string
	hasEmail                    bool
	updatedAt                   time.Time
}

func scanUser(row pgx.Row, withEmail bool) (*userRow, error) {
	u := &userRow{hasEmail: withEmail}
	var email, username, bio, image, password *string
	var created, updated time.Time
	var err error
	if withEmail {
		err = row.Scan(&u.id, &email, &username, &bio, &image, &password, &created, &updated)
	} else {
		err = row.Scan(&u.id, &username, &bio, &image, &password, &created, &updated)
	}
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	u.email, u.username, u.bio, u.image, u.password, u.updatedAt = strOrNil(email), strOrNil(username), strOrNil(bio), strOrNil(image), password, updated
	return u, nil
}

func strOrNil(s *string) any {
	if s == nil {
		return nil
	}
	return *s
}

// findUser is `User.findOne({ where: { [column]: value } })`, with or without the email attribute.
func (a *App) findUser(ctx context.Context, column string, value any, withEmail bool) (*userRow, error) {
	cond, err := whereEq(`"User".`+`"`+column+`"`, value)
	if err != nil {
		return nil, err
	}
	cols := `"id", "email", "username", "bio", "image", "password", "createdAt", "updatedAt"`
	if !withEmail {
		cols = `"id", "username", "bio", "image", "password", "createdAt", "updatedAt"`
	}
	return scanUser(a.db.QueryRow(ctx, `SELECT `+cols+` FROM "Users" AS "User" WHERE `+cond+` LIMIT 1;`), withEmail)
}

// articleRow is an article with the author Sequelize includes (nil when userId is NULL) and the tag names of the join,
// in the order Postgres returned them.
type articleRow struct {
	id                             int32
	slug, title, description, body any
	createdAt, updatedAt           time.Time
	userID                         *int32
	author                         *profileRow
	joinTags                       []string
}

type profileRow struct {
	id                   int32
	username, bio, image any
}

const articleCols = `"Article"."id", "Article"."slug", "Article"."title", "Article"."description", "Article"."body", "Article"."createdAt", "Article"."updatedAt", "Article"."userId"`

const tagAndAuthorJoin = ` LEFT OUTER JOIN ( "TagList" AS "tagList->TagList" INNER JOIN "Tags" AS "tagList" ON "tagList"."name" = "tagList->TagList"."tagName") ON "Article"."id" = "tagList->TagList"."articleId" LEFT OUTER JOIN "Users" AS "author" ON "Article"."userId" = "author"."id"`

const outerCols = `"Article".*, "tagList"."name" AS "tagList.name", "author"."id" AS "author.id", "author"."username" AS "author.username", "author"."bio" AS "author.bio", "author"."image" AS "author.image"`

// groupArticles merges the joined rows by article id, first appearance first, as Sequelize does.
func groupArticles(rows pgx.Rows) ([]*articleRow, error) {
	defer rows.Close()
	var out []*articleRow
	byID := map[int32]*articleRow{}
	for rows.Next() {
		var a articleRow
		var slug, title, description, body, tag *string
		var aid *int32
		var username, bio, image *string
		if err := rows.Scan(&a.id, &slug, &title, &description, &body, &a.createdAt, &a.updatedAt, &a.userID, &tag, &aid, &username, &bio, &image); err != nil {
			return nil, err
		}
		cur := byID[a.id]
		if cur == nil {
			a.slug, a.title, a.description, a.body = strOrNil(slug), strOrNil(title), strOrNil(description), strOrNil(body)
			if aid != nil {
				a.author = &profileRow{id: *aid, username: strOrNil(username), bio: strOrNil(bio), image: strOrNil(image)}
			}
			cur = &a
			byID[a.id] = cur
			out = append(out, cur)
		}
		if tag != nil {
			cur.joinTags = append(cur.joinTags, *tag)
		}
	}
	return out, rows.Err()
}

// articleBySlug is `Article.findOne({ where: { slug }, include: [tagList, author] })`.
func (a *App) articleBySlug(ctx context.Context, slug string) (*articleRow, error) {
	rows, err := a.db.Query(ctx, `SELECT `+outerCols+` FROM (SELECT `+articleCols+` FROM "Articles" AS "Article" WHERE "Article"."slug" = `+literal(slug)+` LIMIT 1) AS "Article"`+tagAndAuthorJoin+`;`)
	if err != nil {
		return nil, err
	}
	list, err := groupArticles(rows)
	if err != nil || len(list) == 0 {
		return nil, err
	}
	return list[0], nil
}

// plainArticleBySlug is `Article.findOne({ where: { slug } })` without includes.
func (a *App) plainArticleBySlug(ctx context.Context, slug string) (int32, bool, error) {
	var id int32
	err := a.db.QueryRow(ctx, `SELECT "id" FROM "Articles" AS "Article" WHERE "Article"."slug" = `+literal(slug)+` LIMIT 1;`).Scan(&id)
	if errors.Is(err, pgx.ErrNoRows) {
		return 0, false, nil
	}
	return id, err == nil, err
}

// listQuery is `Article.findAndCountAll` (or `user.getFavorites`) with Sequelize's subquery: the filter and the
// LIMIT/OFFSET literals go in the inner query. `inner` is the FROM...WHERE of the inner query, `outerJoin` replaces the
// tag join when a tag filter makes it an inner join.
func (a *App) listQuery(ctx context.Context, innerFrom, outerJoin string, limit, offset float64) ([]*articleRow, error) {
	sql := `SELECT ` + outerCols + ` FROM (SELECT ` + articleCols + ` FROM ` + innerFrom + ` ORDER BY "Article"."createdAt" DESC LIMIT ` +
		numberString(limit) + ` OFFSET ` + numberString(offset) + `) AS "Article"` + outerJoin + ` ORDER BY "Article"."createdAt" DESC;`
	rows, err := a.db.Query(ctx, sql)
	if err != nil {
		return nil, err
	}
	return groupArticles(rows)
}

func (a *App) count(ctx context.Context, sql string) (float64, error) {
	var n int64
	err := a.db.QueryRow(ctx, sql).Scan(&n)
	return float64(n), err
}
