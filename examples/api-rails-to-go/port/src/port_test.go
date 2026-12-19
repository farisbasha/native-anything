package main

// Unit tests of the Rails behaviours (casts, times, JSON) and the Markdown subset; they run in the image build
// (rig/Dockerfile.new), so a failing one stops the proof before it starts.

import (
	"encoding/json"
	"strings"
	"testing"
)

// bs is a backslash, so the expected escapes below are spelled out by the test itself.
var bs = string(rune(92))

func TestCasts(t *testing.T) {
	if n, ok := castInt("abc"); !ok || n != 0 {
		t.Fatalf("castInt abc = %d %v", n, ok)
	}
	if _, ok := castInt(" "); ok {
		t.Fatal("castInt blank should be nil")
	}
	if n, _ := castInt("12x"); n != 12 {
		t.Fatalf("castInt 12x = %d", n)
	}
	if n, _ := castInt(json.Number("5.9")); n != 5 {
		t.Fatalf("castInt 5.9 = %d", n)
	}
	if n, err := toI("1_000"); err != nil || n != 1000 {
		t.Fatalf("toI 1_000 = %d %v", n, err)
	}
	if _, err := toI([]any{int64(1)}); err == nil {
		t.Fatal("toI of an Array must fail")
	}
	if s, _ := castString([]any{"a", json.Number("1")}); s != `["a", 1]` {
		t.Fatalf("castString = %s", s)
	}
	if s, _ := castString(json.Number("5.0")); s != "5.0" {
		t.Fatalf("castString 5.0 = %s", s)
	}
	if s, _ := castString(O("a", "<b>")); s != `{"a" => "<b>"}` {
		t.Fatalf("castString object = %s", s)
	}
	if !eq(int64(5), json.Number("5")) || eq(int64(5), json.Number("5.0")) || eq(int64(5), "5") {
		t.Fatal("eq of numbers")
	}
}

func TestTimesAndJSON(t *testing.T) {
	if v := jsonTime("2026-12-01 10:00:00.123456"); v != "2026-12-01T10:00:00.123Z" {
		t.Fatalf("jsonTime = %v", v)
	}
	if v := jsonTime("2026-12-01 10:00:00.999999"); v != "2026-12-01T10:00:00.999Z" {
		t.Fatalf("jsonTime cuts, never rounds: %v", v)
	}
	if v := cacheVersion("2026-12-01 10:00:00.100000"); v != "20261201100000100000" {
		t.Fatalf("cacheVersion = %v", v)
	}
	if s := string(railsJSON(O("a", "<é&>", "b", []any{}, "c", nil))); s != strings.NewReplacer("L", bs+"u003c", "A", bs+"u0026", "G", bs+"u003e").Replace(`{"a":"LéAG","b":[],"c":null}`) {
		t.Fatalf("railsJSON = %s", s)
	}
	v, err := parseJSON(`{"b": 1, "a": [1.50, {"x": null}]}`)
	if err != nil {
		t.Fatal(err)
	}
	if s := string(railsJSON(v)); s != `{"b":1,"a":[1.50,{"x":null}]}` {
		t.Fatalf("parse keeps order and literals: %s", s)
	}
	if _, err := parseJSON(`{"a": 1} x`); err == nil {
		t.Fatal("trailing text must fail")
	}
	p := parseQuery("a[]=1&a[]=2&h[x]=y&k=1&k=2&e=%ZZ+b")
	if s := string(railsJSON(p)); s != `{"a":["1","2"],"h":{"x":"y"},"k":"2","e":"%ZZ b"}` {
		t.Fatalf("parseQuery = %s", s)
	}
}

func TestMarkdownSubset(t *testing.T) {
	cases := [][2]string{
		{"hello **world**", "<p>hello <strong>world</strong></p>"},
		{"a `x<y` b", "<p>a <code>x&lt;y</code> b</p>"},
		{"hi @alice", `<p>hi <a href="/alice" class="user-mention" title="@alice"><i>@</i>alice</a></p>`},
		{"see #3F", `<p>see <a href="#reply3" class="at_floor" data-floor="3">#3F</a></p>`},
		{"<script>x</script> <b>y</b>", "<p>x <b>y</b></p>"},
		{"*a* and *b c*", "<p><em>a</em> and <em>b c</em></p>"},
		{"x*y*z", "<p>x*y*z</p>"},
		{"~~gone~~ ``a`b``", "<p><del>gone</del> <code>a`b</code></p>"},
		{"``a`", "<p>`<code>a</code></p>"},
		{"**a** b **c**", "<p><strong>a</strong> b <strong>c</strong></p>"},
		{"line1\nline2\n\npara", "<p>line1\nline2</p>\n\n<p>para</p>"},
		{"```\n  code @bob\n```", `<pre class="highlight plaintext"><code>code @bob` + "\n" + `</code></pre>`},
		{"visit https://example.com/a?b=1 now", `<p>visit <a href="https://example.com/a?b=1" rel="nofollow" target="_blank">https://example.com/a?b=1</a> now</p>`},
		{"[x](/topics/1)", `<p><a href="/topics/1" title="">x</a></p>`},
	}
	for _, c := range cases {
		if got := markdown(c[0]); got != c[1] {
			t.Errorf("markdown(%q)\n got %q\nwant %q", c[0], got, c[1])
		}
	}
	if markdown("  ") != nil {
		t.Error("a blank body is nil")
	}
}
