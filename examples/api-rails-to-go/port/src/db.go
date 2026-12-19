package main

// PostgreSQL through the pgx native interface: rows as ordered objects (the views read columns by name, as
// ActiveRecord does), integers as int64, integer arrays as lists, timestamps as text with microseconds (the fragment
// cache versions are made of them), and the time Rails writes (rules data.01 to data.03).

import (
	"context"
	_ "embed"
	"fmt"
	"strconv"
	"strings"
	"time"

	"github.com/jackc/pgx/v5/pgxpool"
)

//go:embed schema.sql
var schemaSQL string

var pool *pgxpool.Pool

const tsLayout = "2006-01-02 15:04:05.000000"

// now is the time Rails writes into a `timestamp` column: UTC, microseconds.
func now() time.Time { return time.Now().UTC().Truncate(time.Microsecond) }

// jsonTime is an ActiveSupport JSON time: UTC, three digits (cut, not rounded), `Z`. The input is a `timestamp` as
// the row reader writes it (`2006-01-02 15:04:05.000000`), rule data.02.
func jsonTime(v any) any {
	s, ok := v.(string)
	if !ok {
		return nil
	}
	if len(s) < 19 {
		return s
	}
	frac := ""
	if len(s) > 20 {
		frac = s[20:]
	}
	frac = (frac + "000")[:3]
	return fmt.Sprintf("%sT%s.%sZ", s[:10], s[11:19], frac)
}

// cacheVersion is a record's cache version: `updated_at` with microseconds, digits only.
func cacheVersion(v any) string {
	s, ok := v.(string)
	if !ok || len(s) < 19 {
		return ""
	}
	frac := ""
	if len(s) > 20 {
		frac = s[20:]
	}
	frac = (frac + "000000")[:6]
	return strings.ReplaceAll(s[:10], "-", "") + strings.ReplaceAll(s[11:19], ":", "") + frac
}

func cell(v any) any {
	switch x := v.(type) {
	case nil:
		return nil
	case int16:
		return int64(x)
	case int32:
		return int64(x)
	case int64:
		return x
	case int:
		return int64(x)
	case bool:
		return x
	case string:
		return x
	case []byte:
		return string(x)
	case time.Time:
		return x.UTC().Format(tsLayout)
	case []any:
		out := make([]any, 0, len(x))
		for _, e := range x {
			out = append(out, cell(e))
		}
		return out
	case []int32:
		out := make([]any, 0, len(x))
		for _, e := range x {
			out = append(out, int64(e))
		}
		return out
	}
	return fmt.Sprint(v)
}

// q runs one statement and returns its rows as objects.
func q(sql string, args ...any) ([]*Obj, error) {
	rows, err := pool.Query(context.Background(), sql, args...)
	if err != nil {
		return nil, serverError("database: " + err.Error())
	}
	defer rows.Close()
	fields := rows.FieldDescriptions()
	out := []*Obj{}
	for rows.Next() {
		vals, err := rows.Values()
		if err != nil {
			return nil, serverError("database: " + err.Error())
		}
		o := NewObj()
		for i, f := range fields {
			o.Set(f.Name, cell(vals[i]))
		}
		out = append(out, o)
	}
	if err := rows.Err(); err != nil {
		return nil, serverError("database: " + err.Error())
	}
	return out, nil
}

// one is the first row, or nil.
func one(sql string, args ...any) (*Obj, error) {
	rows, err := q(sql, args...)
	if err != nil || len(rows) == 0 {
		return nil, err
	}
	return rows[0], nil
}

func exec(sql string, args ...any) error {
	_, err := q(sql, args...)
	return err
}

// count is a `select count(*)::int as n` statement.
func count(sql string, args ...any) (int64, error) {
	r, err := one(sql, args...)
	if err != nil || r == nil {
		return 0, err
	}
	n, _ := r.I("n")
	return n, nil
}

// idList reads one integer column of every row.
func idList(col, sql string, args ...any) ([]int64, error) {
	rows, err := q(sql, args...)
	if err != nil {
		return nil, err
	}
	out := []int64{}
	for _, r := range rows {
		if n, ok := r.I(col); ok {
			out = append(out, n)
		}
	}
	return out, nil
}

// parseTS reads a timestamp as the row reader writes it, for a bind.
func parseTS(v any) any {
	s, ok := v.(string)
	if !ok {
		return nil
	}
	t, err := time.Parse(tsLayout, s)
	if err != nil {
		return nil
	}
	return t
}

// limitSQL is Arel's `LIMIT`: a number, or ALL for nil.
func limitSQL(l *int64) string {
	if l == nil {
		return "all"
	}
	return strconv.FormatInt(*l, 10)
}

func openDB(url string) error {
	cfg, err := pgxpool.ParseConfig(url)
	if err != nil {
		return err
	}
	cfg.MaxConns = 8
	cfg.ConnConfig.RuntimeParams["timezone"] = "UTC"
	for {
		p, err := pgxpool.NewWithConfig(context.Background(), cfg)
		if err == nil {
			if err = p.Ping(context.Background()); err == nil {
				pool = p
				break
			}
			p.Close()
		}
		fmt.Println("database not ready:", err)
		time.Sleep(500 * time.Millisecond)
	}
	// the original builds its tables with `db:schema:load`; the port creates them when the database has none
	var have *string
	if err := pool.QueryRow(context.Background(), "select to_regclass('public.users')::text").Scan(&have); err != nil {
		return err
	}
	if have == nil {
		_, err := pool.Exec(context.Background(), schemaSQL)
		return err
	}
	return nil
}
