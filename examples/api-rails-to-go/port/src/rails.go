package main

// The Rails behaviours every endpoint leans on: the exceptions the API controllers rescue (and the ones they do not),
// ActiveSupport's JSON times, and `json.cache!` fragments that live as long as the record's `updated_at`.

import (
	"fmt"
	"strings"
	"sync"
)

type errKind int

const (
	// `doorkeeper_authorize!`: 401 with the reason in `WWW-Authenticate`
	eUnauthorized errKind = iota
	// `ActionController::ParameterMissing`: 400 `ParameterInvalid`
	eParamMissing
	// `ActiveRecord::RecordInvalid`: 400 `RecordInvalid`
	eRecordInvalid
	// `AccessDenied`: 403
	eAccessDenied
	// `ActiveRecord::RecordNotFound`: 404 `ResourceNotFound`
	eNotFound
	// a body that does not parse: the 400 page
	eBadRequest
	// anything the original does not rescue: the 500 page
	eServer
)

// E is the exception an action ends with.
type E struct {
	kind errKind
	msg  string
}

func (e *E) Error() string { return e.msg }

func unauthorized(reason string) error { return &E{eUnauthorized, reason} }
func paramMissing(msg string) error    { return &E{eParamMissing, msg} }
func recordInvalid(msg string) error   { return &E{eRecordInvalid, msg} }
func accessDenied(msg string) error    { return &E{eAccessDenied, msg} }
func notFound() error                  { return &E{eNotFound, ""} }
func badRequest() error                { return &E{eBadRequest, ""} }
func serverError(msg string) error     { return &E{eServer, msg} }

// asE gives every error a kind: a database error is a 500, as an unrescued ActiveRecord error is.
func asE(err error) *E {
	if e, ok := err.(*E); ok {
		return e
	}
	return &E{eServer, err.Error()}
}

func parameterMissing(name string) error {
	return paramMissing("param is missing or the value is empty or invalid: " + name)
}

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

// fragments is `json.cache! [name, record, flags]`: an entry is used again while the record's `updated_at` is
// unchanged, even when a counter column changed without touching it. The original keeps them in Redis, the port in
// memory; the rig restarts the port when it empties the original's Redis (rule render.01).
var fragments = struct {
	sync.Mutex
	m map[string]fragment
}{m: map[string]fragment{}}

type fragment struct {
	version string
	value   *Obj
}

func fragmentGet(name string, id int64, flags string, updatedAt any) (string, *Obj) {
	key := fmt.Sprintf("%s/%d/%s", name, id, flags)
	version := cacheVersion(updatedAt)
	fragments.Lock()
	defer fragments.Unlock()
	if f, ok := fragments.m[key]; ok && f.version == version {
		return version, f.value.Clone()
	}
	return version, nil
}

func fragmentPut(name string, id int64, flags, version string, value *Obj) {
	fragments.Lock()
	defer fragments.Unlock()
	fragments.m[fmt.Sprintf("%s/%d/%s", name, id, flags)] = fragment{version, value.Clone()}
}
