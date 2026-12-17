package main

import (
	"encoding/json"
	"os"
	"testing"
)

// testdata/v8-json-errors.json: for each text, the message of JSON.parse and of body-parser's strict check as Node 22
// printed them (generated once with node -e, see the port log).
func TestV8JSONMessages(t *testing.T) {
	raw, err := os.ReadFile("testdata/v8-json-errors.json")
	if err != nil {
		t.Fatal(err)
	}
	var cases []struct {
		S      string  `json:"s"`
		M      string  `json:"m"`
		Strict *string `json:"strict"`
	}
	if err := json.Unmarshal(raw, &cases); err != nil {
		t.Fatal(err)
	}
	for _, c := range cases {
		_, err := parseJSON(c.S)
		got := "OK"
		if err != nil {
			got = err.Error()
		}
		if got != c.M {
			t.Errorf("JSON.parse(%q): got %q, want %q", c.S, got, c.M)
		}
		if c.Strict != nil {
			if g := strictBodyError(c.S).Error(); g != *c.Strict {
				t.Errorf("strict(%q): got %q, want %q", c.S, g, *c.Strict)
			}
		}
	}
}
