package main

import (
	"net/http/httptest"
	"testing"
)

// What the proof's comparator cannot see: it compares media types without parameters.
func TestSendJSONContentType(t *testing.T) {
	w := httptest.NewRecorder()
	sendJSON(w, 200, J{{"a", "<b>"}})
	if ct := w.Header().Get("Content-Type"); ct != "application/json; charset=utf-8" {
		t.Errorf("content type %q", ct)
	}
	if got := w.Body.String(); got != `{"a":"<b>"}` {
		t.Errorf("body %s", got)
	}
}

func TestNumberString(t *testing.T) {
	for in, want := range map[float64]string{1.5: "1.5", 1e21: "1e+21", 100: "100", -3: "-3", 1.5e-7: "1.5e-7", 0.000001: "0.000001"} {
		if got := numberString(in); got != want {
			t.Errorf("numberString(%v) = %q, want %q", in, got, want)
		}
	}
}

func TestNowMillisNeverRepeats(t *testing.T) {
	prev := nowMillis()
	for i := 0; i < 1000; i++ {
		n := nowMillis()
		if !n.After(prev) {
			t.Fatalf("%v is not after %v", n, prev)
		}
		prev = n
	}
}
