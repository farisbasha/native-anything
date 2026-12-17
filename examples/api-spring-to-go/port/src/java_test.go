package main

import (
	"slices"
	"testing"
)

// Expected values come from the Java behaviour the original relies on (checked against the NestJS port's helpers,
// which the hosted proof matched against the Spring original).

func ptrs(xs ...any) []*string {
	out := make([]*string, len(xs))
	for i, x := range xs {
		if s, ok := x.(string); ok {
			out[i] = &s
		}
	}
	return out
}

func strs(xs []*string) []string {
	out := make([]string, len(xs))
	for i, x := range xs {
		if x == nil {
			out[i] = "<null>"
		} else {
			out[i] = *x
		}
	}
	return out
}

func TestJavaHashSetOrder(t *testing.T) {
	cases := []struct {
		in   []*string
		want []string
	}{
		{ptrs("dragons", "training", "coffee", "reactjs", "angularjs"), []string{"coffee", "training", "angularjs", "reactjs", "dragons"}},
		{ptrs("a", "b", "a", nil), []string{"<null>", "a", "b"}},
		{ptrs("ünïcödé", "😀", "x"), []string{"ünïcödé", "😀", "x"}},
	}
	for _, c := range cases {
		if got := strs(javaHashSetOrder(c.in)); !slices.Equal(got, c.want) {
			t.Errorf("javaHashSetOrder(%v) = %v, want %v", strs(c.in), got, c.want)
		}
	}
}

func TestToSlug(t *testing.T) {
	for in, want := range map[string]string{
		"How to train your dragon": "how-to-train-your-dragon",
		"Hello, World. Again?":     "hello-world-again-",
		"a’b”c":                    "a-b-c",
		"ＡＢ﹐C":                     "-c",
	} {
		if got := toSlug(in); got != want {
			t.Errorf("toSlug(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestParseSpringInt(t *testing.T) {
	ok := map[string]int{"20": 20, " 1 0": 10, "0x10": 16, "#ff": 255, "-0x80000000": -2147483648, "+5": 5}
	for in, want := range ok {
		if got, good := parseSpringInt(in); !good || got != want {
			t.Errorf("parseSpringInt(%q) = %d, %v; want %d", in, got, good, want)
		}
	}
	for _, in := range []string{"2147483648", "abc", "1e3"} {
		if _, good := parseSpringInt(in); good {
			t.Errorf("parseSpringInt(%q) should fail", in)
		}
	}
}

func TestIsEmail(t *testing.T) {
	for in, want := range map[string]bool{
		"a@b": true, "a@b.c": true, "x": false, "a@[1.2.3.4]": true, "a@[1.2.3.400]": false,
		`"q"@x.y`: true, "ü@ü.de": true, "a..b@c": false,
	} {
		s := in
		if got := isEmail(&s); got != want {
			t.Errorf("isEmail(%q) = %v, want %v", in, got, want)
		}
	}
}
