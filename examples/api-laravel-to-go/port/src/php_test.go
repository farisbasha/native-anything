package main

import (
	"encoding/json"
	"os"
	"strings"
	"testing"
)

func TestPHPEncode(t *testing.T) {
	v, _ := decodeJSON([]byte(`{"b":"x/y é <&>","a":[1,2.50,null,true],"e":{}}`))
	if got := string(phpEncode(v)); got != `{"b":"x\/y \u00e9 <&>","a":[1,2.50,null,true],"e":[]}` {
		t.Fatalf("compact: %s", got)
	}
	if got := string(phpEncodePretty(obj("message", "a/b"))); got != "{\n    \"message\": \"a/b\"\n}" {
		t.Fatalf("pretty: %q", got)
	}
	if got := string(phpEncodePretty(obj("message", ""))); got != "{\n    \"message\": \"\"\n}" {
		t.Fatalf("pretty empty: %q", got)
	}
}

func TestKeyOrderKept(t *testing.T) {
	v, _ := decodeJSON([]byte(`{"z":1,"a":2,"z":3}`))
	o := v.(*Obj)
	if strings.Join(o.Keys(), ",") != "z,a" {
		t.Fatalf("keys %v", o.Keys())
	}
	if x, _ := o.Get("z"); x != json.Number("3") {
		t.Fatalf("last value wins: %v", x)
	}
}

func TestInts(t *testing.T) {
	cases := map[string]bool{`"5"`: true, `"007"`: false, `"1.5"`: false, `true`: true, `5.0`: true, `"1e2"`: false, `"-3"`: true, `" 4 "`: true}
	for in, want := range cases {
		v, _ := decodeJSON([]byte(in))
		if _, ok := filterInt(v); ok != want {
			t.Errorf("filterInt(%s) = %v", in, ok)
		}
	}
	if intPrefix("12abc") != 12 || intPrefix("1e3") != 1000 || intPrefix("abc") != 0 {
		t.Fatal("intPrefix")
	}
	if !isNumeric(" 12 ") || isNumeric("abc") {
		t.Fatal("isNumeric")
	}
}

func TestDisplayName(t *testing.T) {
	for in, want := range map[string]string{"tagList.0": "tag list.0", "email": "email", "tagList": "tag list"} {
		if got := displayName(in); got != want {
			t.Errorf("%s: %s", in, got)
		}
	}
}

func TestURLPattern(t *testing.T) {
	for _, ok := range []string{"https://img.test/a.png", "http://localhost:8080/x?y=1#z", "https://api.realworld.io/images/smiley-cyrus.jpeg"} {
		if !urlRe.MatchString(ok) {
			t.Errorf("should match %s", ok)
		}
	}
	for _, bad := range []string{"not a url", "javascript:alert(1)", "http://"} {
		if urlRe.MatchString(bad) {
			t.Errorf("should not match %s", bad)
		}
	}
}

func TestInputCleaning(t *testing.T) {
	m := cleanObj(jsonInput([]byte(`{"user":{"username":"  a ","password":" p ","bio":""},"password":" q "}`)))
	u, _ := m.Get("user")
	if x, _ := u.(*Obj).Get("username"); x != "a" {
		t.Fatalf("username %v", x)
	}
	if x, _ := u.(*Obj).Get("password"); x != "p" {
		t.Fatalf("nested password is trimmed: %v", x)
	}
	if x, ok := u.(*Obj).Get("bio"); !ok || x != nil {
		t.Fatalf("empty string is null: %v", x)
	}
	if x, _ := m.Get("password"); x != " q " {
		t.Fatalf("top-level password kept: %v", x)
	}
	q := parseStr("user[username]=zz&user[email]=zz%40x.io&a.b=1&t[]=x&t[]=y")
	u2, _ := q.Get("user")
	if x, _ := u2.(*Obj).Get("email"); x != "zz@x.io" {
		t.Fatalf("form %v", x)
	}
	if _, ok := q.Get("a_b"); !ok {
		t.Fatal("dot becomes underscore")
	}
}

func TestBcrypt2y(t *testing.T) {
	h, err := hashMake("password123")
	if err != nil || !strings.HasPrefix(h, "$2y$10$") {
		t.Fatalf("hash %s %v", h, err)
	}
	if !hashCheck("password123", h) || hashCheck("password124", h) {
		t.Fatal("check")
	}
	long := strings.Repeat("a", 80)
	h2, err := hashMake(long)
	if err != nil || !hashCheck(strings.Repeat("a", 72)+"zz", h2) {
		t.Fatal("72-byte cut")
	}
}

func TestTokenRoundTrip(t *testing.T) {
	os.Setenv("JWT_SECRET", "base64:test")
	tok := issueToken(42)
	sub, err := tokenSubject(tok)
	if err != nil || sub != json.Number("42") {
		t.Fatalf("sub %v %v", sub, err)
	}
	if s, _ := tokenSubject(tok + "x"); s != nil {
		t.Fatal("tampered token accepted")
	}
}

func TestSlug(t *testing.T) {
	for in, want := range map[string]string{"Test Article r1": "test-article-r1", "Héllo_wörld @ home!": "hello-world-at-home", "Straße": "strasse"} {
		if got := slugify(in); got != want {
			t.Errorf("%s: %s", in, got)
		}
	}
}

func TestValidationMessage(t *testing.T) {
	e := &fieldErrors{}
	e.add("username", []string{"The username field is required."})
	e.add("email", []string{"The email field is required.", "x"})
	got := string(validationFailed(e).body)
	want := `{"message":"The username field is required. (and 2 more errors)","errors":{"username":["The username field is required."],"email":["The email field is required.","x"]}}`
	if got != want {
		t.Fatalf("%s", got)
	}
}
