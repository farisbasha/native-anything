package main

// What a controller action sees: `params` (parsed when first read, as in Rails, so a token check can answer before a
// bad body), `doorkeeper_token`, `current_user`, `doorkeeper_authorize!`, and `requires!` / `optional!` of
// `Api::V3::ApplicationController` (rules routing.02 and auth.01).

import (
	"fmt"
	"strings"
	"time"
)

type Ctx struct {
	method        string
	authorization string
	hasAuth       bool
	query         string
	contentType   string
	body          []byte
	route         [][2]string
	params        *Obj
	tokenLoaded   bool
	token         *Obj
	userLoaded    bool
	user          *Obj
}

// values is `values: 1..150` (a range) or `values: %w[ios android]` (a list).
type values struct {
	lo, hi int64
	list   []string
}

func rng(lo, hi int64) *values     { return &values{lo: lo, hi: hi} }
func list(items ...string) *values { return &values{list: items} }

func (c *Ctx) Params() (*Obj, error) {
	if c.params == nil {
		p, err := buildParams(c.query, c.contentType, c.body, c.route)
		if err != nil {
			return nil, err
		}
		c.params = p
	}
	return c.params, nil
}

func (c *Ctx) Param(k string) (any, error) {
	p, err := c.Params()
	if err != nil {
		return nil, err
	}
	return p.V(k), nil
}

// tokenString is `Doorkeeper.config.access_token_methods`: a Bearer header, then the `access_token` and
// `bearer_token` parameters.
func (c *Ctx) tokenString() (string, bool, error) {
	if c.hasAuth && len(c.authorization) >= 7 && strings.EqualFold(c.authorization[:7], "bearer ") {
		return c.authorization[7:], true, nil
	}
	p, err := c.Params()
	if err != nil {
		return "", false, err
	}
	for _, k := range []string{"access_token", "bearer_token"} {
		if s, ok := p.V(k).(string); ok && s != "" {
			return s, true, nil
		}
	}
	return "", false, nil
}

// DoorkeeperToken is `doorkeeper_token`: the stored token, whatever its state.
func (c *Ctx) DoorkeeperToken() (*Obj, error) {
	if c.tokenLoaded {
		return c.token, nil
	}
	s, ok, err := c.tokenString()
	if err != nil {
		return nil, err
	}
	var t *Obj
	if ok {
		if t, err = one("select * from oauth_access_tokens where token = $1", s); err != nil {
			return nil, err
		}
	}
	c.token, c.tokenLoaded = t, true
	return t, nil
}

// CurrentUser is `current_user`: the token's owner, without checking the token (outside `doorkeeper_authorize!`).
func (c *Ctx) CurrentUser() (*Obj, error) {
	if c.userLoaded {
		return c.user, nil
	}
	t, err := c.DoorkeeperToken()
	if err != nil {
		return nil, err
	}
	var u *Obj
	if t != nil {
		if id, ok := t.I("resource_owner_id"); ok {
			if u, err = findUserByID(id); err != nil {
				return nil, err
			}
		}
	}
	c.user, c.userLoaded = u, true
	return u, nil
}

func expired(t *Obj) bool {
	exp, ok := t.I("expires_in")
	if !ok {
		return false
	}
	s, ok := t.S("created_at")
	if !ok {
		return false
	}
	created, err := time.Parse(tsLayout, s)
	if err != nil {
		return false
	}
	return !created.Add(time.Duration(exp) * time.Second).After(time.Now().UTC())
}

// Authorize is `doorkeeper_authorize!`.
func (c *Ctx) Authorize() (*Obj, error) {
	t, err := c.DoorkeeperToken()
	if err != nil {
		return nil, err
	}
	reason := ""
	switch {
	case t == nil:
		reason = "The access token is invalid"
	case !t.Null("revoked_at"):
		reason = "The access token was revoked"
	case expired(t):
		reason = "The access token expired"
	default:
		scopes, _ := t.S("scopes")
		all := false
		for _, s := range strings.Split(scopes, " ") {
			if s == "all" {
				all = true
			}
		}
		if !all {
			reason = "The access token is invalid"
		}
	}
	if reason != "" {
		return nil, unauthorized(reason)
	}
	u, err := c.CurrentUser()
	if err != nil {
		return nil, err
	}
	if u == nil {
		return nil, serverError("token without user")
	}
	return u, nil
}

// Requires is `requires!`.
func (c *Ctx) Requires(name string, v *values) error {
	p, err := c.Params()
	if err != nil {
		return err
	}
	if !p.Has(name) {
		return parameterMissing(name)
	}
	return c.checkValues(name, v)
}

// Optional is `optional!`: check the values when present, then `params[name] ||= default`.
func (c *Ctx) Optional(name string, def any, v *values) error {
	p, err := c.Params()
	if err != nil {
		return err
	}
	if p.Has(name) {
		if err := c.checkValues(name, v); err != nil {
			return err
		}
	}
	cur, has := p.Get(name)
	unset := !has || cur == nil || cur == false
	if unset {
		if def != nil {
			p.Set(name, def)
		} else {
			p.Del(name)
		}
	}
	return nil
}

func (c *Ctx) checkValues(name string, v *values) error {
	if v == nil {
		return nil
	}
	p, err := c.Params()
	if err != nil {
		return err
	}
	cur, has := p.Get(name)
	var allowed []any
	if v.list != nil {
		for _, s := range v.list {
			allowed = append(allowed, s)
		}
	} else {
		for i := v.lo; i <= v.hi; i++ {
			allowed = append(allowed, i)
		}
	}
	if has {
		for _, x := range allowed {
			if eq(x, cur) {
				return nil
			}
		}
	}
	n, err := toI(cur)
	if err != nil {
		return err
	}
	for _, x := range allowed {
		if i, ok := x.(int64); ok && i == n {
			return nil
		}
	}
	shown := fmt.Sprintf("%d..%d", v.lo, v.hi)
	if v.list != nil {
		q := make([]string, len(v.list))
		for i, s := range v.list {
			q[i] = jsonText(s)
		}
		shown = "[" + strings.Join(q, ", ") + "]"
	}
	return paramMissing(fmt.Sprintf("param is missing or the value is empty or invalid: param: %s value only allowed in: %s", name, shown))
}
