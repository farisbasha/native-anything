package main

// The controllers of the original (`app/Http/Controllers/Api/*`) with their form requests (`app/Http/Requests/Api/*`)
// and policies, in Laravel's order (rule routing.06): the guard (the `throttle:api` limiter asks for the user on
// every route), `auth:api`, the form request, the controller's `firstOrFail`, `authorize`, writes, events, the resource.

import (
	"context"
	"database/sql"
	"fmt"
	"io"
	"net/http"
	"os"
	"regexp"
	"strconv"
	"strings"

	"golang.org/x/crypto/bcrypt"
)

// usernameRe is `User::REGEX_USERNAME = '/^[\pL\pM\pN._-]+$/u'` (PHP's `$`: the end, or before a final newline).
var usernameRe = regexp.MustCompile(`^[\pL\pM\pN._-]+\n?\z`)

// call is everything a controller sees of one request.
type call struct {
	ctx    context.Context
	r      *http.Request
	input  *Obj
	viewer *user
}

func newCall(r *http.Request) (*call, error) {
	raw, err := io.ReadAll(r.Body)
	if err != nil {
		return nil, err
	}
	in, query := input(r, raw)
	c := &call{ctx: r.Context(), r: r, input: in}
	c.viewer, err = guard(c.ctx, r, query, in)
	return c, err
}

// guard is `JwtGuard::user()`: `Authorization: Token <t>`, else `?token=`, else the input `token`; PHP's `empty()`.
func guard(ctx context.Context, r *http.Request, query, in *Obj) (*user, error) {
	var token any
	if h := r.Header.Get("Authorization"); strings.HasPrefix(h, "Token ") {
		token = h[len("Token "):]
	}
	if !truthy(token) {
		token, _ = query.Get("token")
	}
	if !truthy(token) {
		token, _ = in.Get("token")
	}
	t, ok := token.(string)
	if !ok || !truthy(t) {
		return nil, nil
	}
	sub, err := tokenSubject(t)
	if err != nil || sub == nil {
		return nil, err
	}
	id, ok := subjectID(sub)
	if !ok {
		return nil, nil
	}
	return userByID(ctx, db, id)
}

// me is `auth:api`.
func (c *call) me() (*user, *reply) {
	if c.viewer == nil {
		return nil, unauthenticated()
	}
	return c.viewer, nil
}

func (c *call) get(k string) *Obj {
	v, ok := c.input.Get(k)
	return wrap(v, ok)
}

// form runs a form request: 422 with every message, or `validated()`.
func (c *call) form(data *Obj, rules []fieldRules) (*Obj, *reply) {
	errs, v, err := validate(c.ctx, db, data, rules)
	if err != nil {
		return nil, serverError(err)
	}
	if !errs.empty() {
		return nil, validationFailed(errs)
	}
	return v, nil
}

func str(o *Obj, k string) string {
	v, _ := o.Get(k)
	return phpString(v)
}

// bcryptRounds is config/hashing.php `BCRYPT_ROUNDS`, 10 by default.
func bcryptRounds() int {
	if n, err := strconv.Atoi(os.Getenv("BCRYPT_ROUNDS")); err == nil {
		return n
	}
	return 10
}

// cut72: PHP's bcrypt reads at most 72 bytes; x/crypto refuses longer input (auth.06).
func cut72(s string) []byte {
	if len(s) > 72 {
		return []byte(s[:72])
	}
	return []byte(s)
}

// hashMake is `Hash::make`: bcrypt `$2y$` (x/crypto writes `$2a$`; the hashes are the same otherwise).
func hashMake(pw string) (string, error) {
	h, err := bcrypt.GenerateFromPassword(cut72(pw), bcryptRounds())
	if err != nil {
		return "", err
	}
	return "$2y$" + string(h[4:]), nil
}

func hashCheck(pw, hash string) bool {
	return bcrypt.CompareHashAndPassword([]byte(hash), cut72(pw)) == nil
}

func register(c *call) *reply {
	v, fail := c.form(c.get("user"), []fieldRules{
		{"username", []rule{{kind: rRequired}, {kind: rString}, {kind: rRegex, re: usernameRe}, {kind: rMax, n: 255}, {kind: rUnique, table: "users", column: "username"}}},
		{"email", []rule{{kind: rRequired}, {kind: rString}, {kind: rEmail}, {kind: rMax, n: 255}, {kind: rUnique, table: "users", column: "email"}}},
		{"password", []rule{{kind: rRequired}, {kind: rString}, {kind: rMax, n: 255}, {kind: rPasswordMin, n: 8}}},
	})
	if fail != nil {
		return fail
	}
	hash, err := hashMake(str(v, "password"))
	if err != nil {
		return serverError(err)
	}
	t := now()
	var id int64
	err = db.QueryRowContext(c.ctx, `insert into "users" ("username", "email", "password", "updated_at", "created_at") values ($1, $2, $3, $4, $5) returning "id"`,
		str(v, "username"), str(v, "email"), hash, t, t).Scan(&id)
	if err != nil {
		return serverError(err)
	}
	u, err := userByID(c.ctx, db, id)
	if err != nil || u == nil {
		return serverError(err)
	}
	return jsonReply(201, userJSON(u))
}

func login(c *call) *reply {
	v, fail := c.form(c.get("user"), []fieldRules{
		{"email", []rule{{kind: rRequired}, {kind: rString}, {kind: rEmail}}},
		{"password", []rule{{kind: rRequired}, {kind: rString}}},
	})
	if fail != nil {
		return fail
	}
	// Auth::attempt: the user by email, then Hash::check
	u, err := userBy(c.ctx, db, "email", str(v, "email"))
	if err != nil {
		return serverError(err)
	}
	if u != nil && hashCheck(str(v, "password"), u.Password) {
		return jsonReply(200, userJSON(u))
	}
	return jsonReply(422, obj("message", "The given data was invalid.",
		"errors", obj("user", []string{"These credentials do not match our records."})))
}

func currentUser(c *call) *reply {
	u, fail := c.me()
	if fail != nil {
		return fail
	}
	return jsonReply(200, userJSON(u))
}

// dirtyUpdate is `$model->update($attrs)`: only the attributes that changed, then `updated_at`; none, no query.
func dirtyUpdate(ctx context.Context, table string, id int64, attrs *Obj, current map[string]any) error {
	var sets []string
	var args []any
	for _, k := range attrs.Keys() {
		val, _ := attrs.Get(k)
		if cur, ok := current[k]; ok && cur == val {
			continue
		}
		args = append(args, val)
		sets = append(sets, fmt.Sprintf(`"%s" = $%d`, k, len(args)))
	}
	if len(sets) == 0 {
		return nil
	}
	args = append(args, now())
	sets = append(sets, fmt.Sprintf(`"updated_at" = $%d`, len(args)))
	args = append(args, id)
	_, err := db.ExecContext(ctx, fmt.Sprintf(`update "%s" set %s where "id" = $%d`, table, strings.Join(sets, ", "), len(args)), args...)
	return err
}

func updateUser(c *call) *reply {
	u, fail := c.me()
	if fail != nil {
		return fail
	}
	v, fail := c.form(c.get("user"), []fieldRules{
		{"username", []rule{{kind: rSometimes}, {kind: rString}, {kind: rMax, n: 255}, {kind: rRegex, re: usernameRe}, {kind: rUnique, table: "users", column: "username", ignore: &u.ID}}},
		{"email", []rule{{kind: rSometimes}, {kind: rString}, {kind: rEmail}, {kind: rMax, n: 255}, {kind: rUnique, table: "users", column: "email", ignore: &u.ID}}},
		{"bio", []rule{{kind: rSometimes}, {kind: rNullable}, {kind: rString}}},
		{"image", []rule{{kind: rSometimes}, {kind: rNullable}, {kind: rString}, {kind: rURL}}},
	})
	if fail != nil {
		return fail
	}
	if v.Len() == 0 {
		return jsonReply(422, obj("message", "The given data was invalid.",
			"errors", obj("any", []string{"At least one field must be present."})))
	}
	cur := map[string]any{"username": u.Username, "email": u.Email, "bio": nullable(u.Bio), "image": nullable(u.Image)}
	if err := dirtyUpdate(c.ctx, "users", u.ID, v, cur); err != nil {
		return serverError(err)
	}
	u, err := userByID(c.ctx, db, u.ID)
	if err != nil || u == nil {
		return serverError(err)
	}
	return jsonReply(200, userJSON(u))
}

func profileOr404(c *call) (*user, *reply) {
	p, err := userBy(c.ctx, db, "username", c.r.PathValue("username"))
	if err != nil {
		return nil, serverError(err)
	}
	if p == nil {
		return nil, notFound()
	}
	return p, nil
}

func profileReply(c *call, p *user, viewer *user) *reply {
	j, err := profileJSON(c.ctx, db, p, viewer)
	if err != nil {
		return serverError(err)
	}
	return jsonReply(200, obj("profile", j))
}

func getProfile(c *call) *reply {
	p, fail := profileOr404(c)
	if fail != nil {
		return fail
	}
	return profileReply(c, p, c.viewer)
}

func follow(c *call) *reply {
	u, fail := c.me()
	if fail != nil {
		return fail
	}
	p, fail := profileOr404(c)
	if fail != nil {
		return fail
	}
	// $profile->followers()->syncWithoutDetaching($user): `author_id` is the follower, `follower_id` the followed (data.02)
	ids, err := int64List(c.ctx, db, `select "author_id" from "author_follower" where "author_follower"."follower_id" = $1`, p.ID)
	if err != nil {
		return serverError(err)
	}
	attached := false
	for _, id := range ids {
		attached = attached || id == u.ID
	}
	if !attached {
		if _, err := db.ExecContext(c.ctx, `insert into "author_follower" ("author_id", "follower_id") values ($1, $2)`, u.ID, p.ID); err != nil {
			return serverError(err)
		}
		if err := authorFollowed(p.Email, p.Username, u.Username); err != nil {
			return serverError(err)
		}
	}
	return profileReply(c, p, u)
}

func unfollow(c *call) *reply {
	u, fail := c.me()
	if fail != nil {
		return fail
	}
	p, fail := profileOr404(c)
	if fail != nil {
		return fail
	}
	if _, err := db.ExecContext(c.ctx, `delete from "author_follower" where "author_follower"."follower_id" = $1 and "author_follower"."author_id" in ($2)`, p.ID, u.ID); err != nil {
		return serverError(err)
	}
	return profileReply(c, p, u)
}

func pageRules() []fieldRules {
	return []fieldRules{
		{"limit", []rule{{kind: rSometimes}, {kind: rInteger}, {kind: rMin, n: 0}}},
		{"offset", []rule{{kind: rSometimes}, {kind: rInteger}, {kind: rMin, n: 0}}},
	}
}

// page is `(int) ($filter['limit'] ?? 20)` and `(int) ($filter['offset'] ?? 0)`.
func page(v *Obj) (int64, int64) {
	limit, offset := int64(20), int64(0)
	if x, ok := v.Get("limit"); ok && x != nil {
		limit = phpInt(x)
	}
	if x, ok := v.Get("offset"); ok && x != nil {
		offset = phpInt(x)
	}
	return limit, offset
}

func collection(c *call, rows []*article, viewer *user) *reply {
	out := []any{}
	for _, a := range rows {
		j, err := articleJSON(c.ctx, db, a, viewer)
		if err != nil {
			return serverError(err)
		}
		out = append(out, j)
	}
	return jsonReply(200, obj("articles", out, "articlesCount", len(out)))
}

func listArticles(c *call) *reply {
	rules := append(pageRules(),
		fieldRules{"tag", []rule{{kind: rSometimes}, {kind: rString}}},
		fieldRules{"author", []rule{{kind: rSometimes}, {kind: rString}}},
		fieldRules{"favorited", []rule{{kind: rSometimes}, {kind: rString}}})
	v, fail := c.form(c.input, rules)
	if fail != nil {
		return fail
	}
	limit, offset := page(v)
	var conds []string
	var args []any
	filter := func(key, cond string) {
		if x, _ := v.Get(key); truthy(x) {
			args = append(args, phpString(x))
			conds = append(conds, fmt.Sprintf(cond, len(args)))
		}
	}
	filter("tag", `exists (select * from "tags" inner join "article_tag" on "tags"."id" = "article_tag"."tag_id" where "articles"."id" = "article_tag"."article_id" and "name" = $%d)`)
	filter("author", `exists (select * from "users" where "articles"."author_id" = "users"."id" and "username" = $%d)`)
	filter("favorited", `exists (select * from "users" inner join "article_favorite" on "users"."id" = "article_favorite"."user_id" where "articles"."id" = "article_favorite"."article_id" and "username" = $%d)`)
	where := ""
	if len(conds) > 0 {
		where = " where " + strings.Join(conds, " and ")
	}
	args = append(args, limit, offset)
	q := fmt.Sprintf(`select `+articleCols+` from "articles"%s order by "created_at" desc, "id" desc limit $%d offset $%d`, where, len(args)-1, len(args))
	rows, err := articleList(c.ctx, db, q, args...)
	if err != nil {
		return serverError(err)
	}
	return collection(c, rows, c.viewer)
}

func feed(c *call) *reply {
	u, fail := c.me()
	if fail != nil {
		return fail
	}
	v, fail := c.form(c.input, pageRules())
	if fail != nil {
		return fail
	}
	limit, offset := page(v)
	// $user->authors->pluck('id'), then whereIn: an empty list is `0 = 1` (data.05)
	ids, err := int64List(c.ctx, db, `select "users"."id" from "users" inner join "author_follower" on "users"."id" = "author_follower"."follower_id" where "author_follower"."author_id" = $1`, u.ID)
	if err != nil {
		return serverError(err)
	}
	in := "0 = 1"
	var args []any
	if len(ids) > 0 {
		marks := make([]string, len(ids))
		for i, id := range ids {
			args = append(args, id)
			marks[i] = fmt.Sprintf("$%d", i+1)
		}
		in = `"id" in (` + strings.Join(marks, ", ") + `)`
	}
	args = append(args, limit, offset)
	q := fmt.Sprintf(`select `+articleCols+` from "articles" where exists (select * from "users" where "articles"."author_id" = "users"."id" and %s) order by "created_at" desc, "id" desc limit $%d offset $%d`, in, len(args)-1, len(args))
	rows, err := articleList(c.ctx, db, q, args...)
	if err != nil {
		return serverError(err)
	}
	return collection(c, rows, u)
}

// articleData is `BaseArticleRequest::prepareForValidation` and `validationData`: the article's fields, with `slug`
// derived from a string title and removed otherwise (valid.09).
func articleData(c *call) *Obj {
	data := c.get("article")
	if t, ok := data.Get("title"); ok {
		if s, isStr := t.(string); isStr {
			data.Set("slug", slugify(s))
			return data
		}
	}
	data.Delete("slug")
	return data
}

func articleReply(c *call, status int, a *article, viewer *user) *reply {
	j, err := articleJSON(c.ctx, db, a, viewer)
	if err != nil {
		return serverError(err)
	}
	return jsonReply(status, obj("article", j))
}

func createArticle(c *call) *reply {
	u, fail := c.me()
	if fail != nil {
		return fail
	}
	v, fail := c.form(articleData(c), []fieldRules{
		{"title", []rule{{kind: rString}, {kind: rMax, n: 255}, {kind: rRequired}}},
		{"slug", []rule{{kind: rString}, {kind: rMax, n: 255}, {kind: rUnique, table: "articles", column: "slug"}, {kind: rRequired}}},
		{"description", []rule{{kind: rString}, {kind: rMax, n: 510}, {kind: rRequired}}},
		{"body", []rule{{kind: rString}, {kind: rRequired}}},
		{"tagList", []rule{{kind: rSometimes}, {kind: rArray}}},
		{"tagList.*", []rule{{kind: rRequired}, {kind: rString}, {kind: rMax, n: 255}}},
	})
	if fail != nil {
		return fail
	}
	t := now()
	var id int64
	err := db.QueryRowContext(c.ctx, `insert into "articles" ("title", "slug", "description", "body", "author_id", "updated_at", "created_at") values ($1, $2, $3, $4, $5, $6, $7) returning "id"`,
		str(v, "title"), str(v, "slug"), str(v, "description"), str(v, "body"), u.ID, t, t).Scan(&id)
	if err != nil {
		return serverError(err)
	}
	// attachTags: Tag::firstOrCreate, then syncWithoutDetaching, one tag at a time
	var names []any
	switch x, _ := v.Get("tagList"); l := x.(type) {
	case []any:
		names = l
	case *Obj:
		for _, k := range l.Keys() {
			e, _ := l.Get(k)
			names = append(names, e)
		}
	}
	for _, n := range names {
		name := phpString(n)
		var tagID int64
		err := db.QueryRowContext(c.ctx, `select "id" from "tags" where ("name" = $1) limit 1`, name).Scan(&tagID)
		if err == sql.ErrNoRows {
			err = db.QueryRowContext(c.ctx, `insert into "tags" ("name", "updated_at", "created_at") values ($1, $2, $3) returning "id"`, name, t, t).Scan(&tagID)
		}
		if err != nil {
			return serverError(err)
		}
		linked, err := int64List(c.ctx, db, `select "tag_id" from "article_tag" where "article_tag"."article_id" = $1`, id)
		if err != nil {
			return serverError(err)
		}
		if !containsID(linked, tagID) {
			if _, err := db.ExecContext(c.ctx, `insert into "article_tag" ("article_id", "tag_id") values ($1, $2)`, id, tagID); err != nil {
				return serverError(err)
			}
		}
	}
	a, err := articleByID(c.ctx, db, id)
	if err != nil || a == nil {
		return serverError(err)
	}
	if err := articlePublished(c.ctx, a.Slug, a.Title, u.Username); err != nil {
		return serverError(err)
	}
	return articleReply(c, 201, a, u)
}

func containsID(ids []int64, id int64) bool {
	for _, x := range ids {
		if x == id {
			return true
		}
	}
	return false
}

func getArticle(c *call) *reply {
	a, err := articleBySlug(c.ctx, db, c.r.PathValue("slug"))
	if err != nil {
		return serverError(err)
	}
	if a == nil {
		return notFound()
	}
	return articleReply(c, 200, a, c.viewer)
}

// updateArticle is `PUT /api/articles/{slug}`; `PUT /api/articles/feed` reaches it too (routing.04).
func updateArticle(c *call) *reply {
	u, fail := c.me()
	if fail != nil {
		return fail
	}
	slug := c.r.PathValue("slug")
	// the rules ignore the current article in the slug's unique check (`Article::whereSlug(...)->first()`)
	cur, err := articleBySlug(c.ctx, db, slug)
	if err != nil {
		return serverError(err)
	}
	unique := rule{kind: rUnique, table: "articles", column: "slug"}
	if cur != nil {
		unique.ignore = &cur.ID
	}
	v, fail := c.form(articleData(c), []fieldRules{
		{"title", []rule{{kind: rString}, {kind: rMax, n: 255}, {kind: rRequiredWithoutAll, others: []string{"description", "body"}}}},
		{"slug", []rule{{kind: rString}, {kind: rMax, n: 255}, unique, {kind: rRequiredWith, others: []string{"title"}}}},
		{"description", []rule{{kind: rString}, {kind: rMax, n: 510}, {kind: rRequiredWithoutAll, others: []string{"title", "body"}}}},
		{"body", []rule{{kind: rString}, {kind: rRequiredWithoutAll, others: []string{"title", "description"}}}},
	})
	if fail != nil {
		return fail
	}
	a, err := articleBySlug(c.ctx, db, slug)
	if err != nil {
		return serverError(err)
	}
	if a == nil {
		return notFound()
	}
	if a.AuthorID != u.ID {
		return forbidden()
	}
	current := map[string]any{"slug": a.Slug, "title": a.Title, "description": a.Description, "body": a.Body}
	if err := dirtyUpdate(c.ctx, "articles", a.ID, v, current); err != nil {
		return serverError(err)
	}
	a, err = articleByID(c.ctx, db, a.ID)
	if err != nil || a == nil {
		return serverError(err)
	}
	return articleReply(c, 200, a, u)
}

func deleteArticle(c *call) *reply {
	u, fail := c.me()
	if fail != nil {
		return fail
	}
	a, err := articleBySlug(c.ctx, db, c.r.PathValue("slug"))
	if err != nil {
		return serverError(err)
	}
	if a == nil {
		return notFound()
	}
	if a.AuthorID != u.ID {
		return forbidden()
	}
	// comments, tag links and favorites go with it: ON DELETE CASCADE
	if _, err := db.ExecContext(c.ctx, `delete from "articles" where "id" = $1`, a.ID); err != nil {
		return serverError(err)
	}
	return jsonReply(200, obj("message", "Article deleted."))
}

func listComments(c *call) *reply {
	a, err := articleBySlug(c.ctx, db, c.r.PathValue("slug"))
	if err != nil {
		return serverError(err)
	}
	if a == nil {
		return notFound()
	}
	rows, err := db.QueryContext(c.ctx, `select `+commentCols+` from "comments" where "comments"."article_id" = $1 and "comments"."article_id" is not null and "comments"."deleted_at" is null`, a.ID)
	if err != nil {
		return serverError(err)
	}
	var list []*comment
	for rows.Next() {
		cm, err := scanComment(rows)
		if err != nil {
			rows.Close()
			return serverError(err)
		}
		list = append(list, cm)
	}
	rows.Close()
	out := []any{}
	for _, cm := range list {
		j, err := commentJSON(c.ctx, db, cm, c.viewer)
		if err != nil {
			return serverError(err)
		}
		out = append(out, j)
	}
	return jsonReply(200, obj("comments", out))
}

func createComment(c *call) *reply {
	u, fail := c.me()
	if fail != nil {
		return fail
	}
	if _, fail := c.form(c.get("comment"), []fieldRules{{"body", []rule{{kind: rRequired}, {kind: rString}}}}); fail != nil {
		return fail
	}
	a, err := articleBySlug(c.ctx, db, c.r.PathValue("slug"))
	if err != nil {
		return serverError(err)
	}
	if a == nil {
		return notFound()
	}
	body, _ := getPath(c.input, []string{"comment", "body"}) // `$request->input('comment.body')`
	text := phpString(body)
	t := now()
	var id int64
	err = db.QueryRowContext(c.ctx, `insert into "comments" ("article_id", "author_id", "body", "updated_at", "created_at") values ($1, $2, $3, $4, $5) returning "id"`,
		a.ID, u.ID, text, t, t).Scan(&id)
	if err != nil {
		return serverError(err)
	}
	// SendNewCommentMail: to the article's author, unless they wrote the comment
	if a.AuthorID != u.ID {
		owner, err := userByID(c.ctx, db, a.AuthorID)
		if err != nil || owner == nil {
			return serverError(err)
		}
		if err := commentPosted(owner.Email, owner.Username, u.Username, a.Title, text); err != nil {
			return serverError(err)
		}
	}
	cm, err := scanComment(db.QueryRowContext(c.ctx, `select `+commentCols+` from "comments" where "comments"."id" = $1`, id))
	if err != nil || cm == nil {
		return serverError(err)
	}
	j, err := commentJSON(c.ctx, db, cm, u)
	if err != nil {
		return serverError(err)
	}
	return jsonReply(201, obj("comment", j))
}

func deleteComment(c *call) *reply {
	u, fail := c.me()
	if fail != nil {
		return fail
	}
	a, err := articleBySlug(c.ctx, db, c.r.PathValue("slug"))
	if err != nil {
		return serverError(err)
	}
	if a == nil {
		return notFound()
	}
	id := intPrefix(c.r.PathValue("id")) // `findOrFail((int) $id)`
	cm, err := scanComment(db.QueryRowContext(c.ctx, `select `+commentCols+` from "comments" where "comments"."article_id" = $1 and "comments"."article_id" is not null and "comments"."id" = $2 and "comments"."deleted_at" is null limit 1`, a.ID, id))
	if err != nil {
		return serverError(err)
	}
	if cm == nil {
		return notFound()
	}
	if cm.AuthorID != u.ID {
		return forbidden()
	}
	t := now()
	if _, err := db.ExecContext(c.ctx, `update "comments" set "deleted_at" = $1, "updated_at" = $2 where "id" = $3`, t, t, cm.ID); err != nil {
		return serverError(err)
	}
	return jsonReply(200, obj("message", "Comment deleted."))
}

func favorite(c *call) *reply {
	u, fail := c.me()
	if fail != nil {
		return fail
	}
	a, err := articleBySlug(c.ctx, db, c.r.PathValue("slug"))
	if err != nil {
		return serverError(err)
	}
	if a == nil {
		return notFound()
	}
	ids, err := int64List(c.ctx, db, `select "article_id" from "article_favorite" where "article_favorite"."user_id" = $1`, u.ID)
	if err != nil {
		return serverError(err)
	}
	if !containsID(ids, a.ID) {
		if _, err := db.ExecContext(c.ctx, `insert into "article_favorite" ("article_id", "user_id") values ($1, $2)`, a.ID, u.ID); err != nil {
			return serverError(err)
		}
	}
	return articleReply(c, 200, a, u)
}

func unfavorite(c *call) *reply {
	u, fail := c.me()
	if fail != nil {
		return fail
	}
	a, err := articleBySlug(c.ctx, db, c.r.PathValue("slug"))
	if err != nil {
		return serverError(err)
	}
	if a == nil {
		return notFound()
	}
	if _, err := db.ExecContext(c.ctx, `delete from "article_favorite" where "article_favorite"."user_id" = $1 and "article_favorite"."article_id" in ($2)`, u.ID, a.ID); err != nil {
		return serverError(err)
	}
	return articleReply(c, 200, a, u)
}

func tags(c *call) *reply {
	names, err := tagNames(c.ctx, db, `select * from "tags"`) // Tag::all()
	if err != nil {
		return serverError(err)
	}
	return jsonReply(200, obj("tags", names))
}
