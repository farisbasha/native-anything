package main

import (
	"context"
	"database/sql"
	_ "embed"
	"fmt"
	"strings"

	_ "modernc.org/sqlite"

	"realworld-go-port/src/store"
)

//go:embed store/schema.sql
var schema string

// openDB opens the SQLite file the original also uses (one connection, like the single JDBC connection of the
// original's pool under the proof's sequential load) and runs the original's migration.
func openDB(path string) (*sql.DB, error) {
	db, err := sql.Open("sqlite", "file:"+path+"?_pragma=busy_timeout(3000)")
	if err != nil {
		return nil, err
	}
	db.SetMaxOpenConns(1)
	if _, err := db.Exec(schema); err != nil {
		return nil, fmt.Errorf("migration: %w", err)
	}
	return db, nil
}

// App holds the database and the generated queries. Every handler reads and writes through it.
type App struct {
	db *sql.DB
	q  *store.Queries
}

// inTx is @Transactional: fn runs on one transaction, committed when it returns nil.
func (a *App) inTx(ctx context.Context, fn func(q *store.Queries, tx *sql.Tx) error) error {
	tx, err := a.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	if err := fn(a.q.WithTx(tx), tx); err != nil {
		_ = tx.Rollback()
		return err
	}
	return tx.Commit()
}

// inList is MyBatis `<foreach open="(" close=")" separator=",">`. Over an empty list it renders nothing at all, which
// makes the statement a syntax error: the original answers 500 there, so the port keeps it.
func inList(ids []*string) (string, []any) {
	if len(ids) == 0 {
		return "", nil
	}
	args := make([]any, len(ids))
	for i, id := range ids {
		args[i] = id
	}
	return "(" + strings.TrimSuffix(strings.Repeat("?,", len(ids)), ",") + ")", args
}
