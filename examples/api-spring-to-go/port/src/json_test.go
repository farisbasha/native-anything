package main

import (
	"net/http/httptest"
	"regexp"
	"testing"
)

// What the proof's comparator cannot see: timestamps are masked, bodies are compared parsed, and media types are
// compared without parameters. These tests pin the Jackson output the port copies.

func TestIsoMillisKeepsTrailingZeros(t *testing.T) {
	// 2026-12-16T09:00:00.170Z: time.RFC3339Nano would write .17Z
	if got := isoMillis(1797411600170); got != "2026-12-16T09:00:00.170Z" {
		t.Errorf("isoMillis = %q", got)
	}
	if got := isoMillis(1797411600000); got != "2026-12-16T09:00:00.000Z" {
		t.Errorf("isoMillis = %q", got)
	}
}

func TestBootErrorPage(t *testing.T) {
	w := httptest.NewRecorder()
	sendFail(w, httptest.NewRequest("GET", "/articles/x?y=1", nil), notFound())
	if ct := w.Header().Get("Content-Type"); ct != "application/json" {
		t.Errorf("content type %q", ct)
	}
	re := regexp.MustCompile(`^\{"timestamp":"\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}\+00:00","status":404,"error":"Not Found","path":"/articles/x"\}$`)
	if !re.Match(w.Body.Bytes()) {
		t.Errorf("body %s", w.Body.String())
	}
}

func TestJSONIsNotHTMLEscaped(t *testing.T) {
	w := httptest.NewRecorder()
	writeJSON(w, 200, map[string]string{"body": "a < b & c"})
	if got := w.Body.String(); got != `{"body":"a < b & c"}` {
		t.Errorf("body %s", got)
	}
}

func TestFieldErrorsKeepValidationOrder(t *testing.T) {
	var e FieldErrors
	e.Add("username", "can't be empty")
	e.Add("email", "can't be empty")
	e.Add("email", "should be an email")
	w := httptest.NewRecorder()
	f := e.Fail()
	writeJSON(w, f.Status, f.Body)
	want := `{"errors":{"username":["can't be empty"],"email":["can't be empty","should be an email"]}}`
	if w.Code != 422 || w.Body.String() != want {
		t.Errorf("%d %s", w.Code, w.Body.String())
	}
}

func TestEmptyListsAreArrays(t *testing.T) {
	w := httptest.NewRecorder()
	writeJSON(w, 200, articlesResponse{articlesJSON(nil), 0})
	if got := w.Body.String(); got != `{"articles":[],"articlesCount":0}` {
		t.Errorf("body %s", got)
	}
}
