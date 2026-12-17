package main

import (
	"context"
	"errors"
	"io"
	"mime"
	"net/http"
	"strings"
	"time"

	"golang.org/x/crypto/bcrypt"

	"realworld-express-go-port/src/store"
)

// req is one request as the original's handlers see it: the parsed body (express.json), the query (Express's simple
// parser), the route parameters and the user the token middleware found.
type req struct {
	r      *http.Request
	body   any // undefined when express.json did not parse a body
	params map[string]string
	user   *userRow
	token  string
	email  any // req.headers.email, set by the token middleware
}

func (q *req) query(name string) any {
	vs, ok := q.r.URL.Query()[name]
	switch {
	case !ok:
		return undefined
	case len(vs) == 1:
		return vs[0]
	}
	out := make([]any, len(vs))
	for i, v := range vs {
		out[i] = v
	}
	return out
}

// readBody is express.json() with body-parser 2's defaults (limit 100kb, strict, type application/json).
func readBody(r *http.Request) (any, error) {
	if r.Header.Get("Transfer-Encoding") == "" && r.Header.Get("Content-Length") == "" && r.ContentLength <= 0 && len(r.TransferEncoding) == 0 {
		return undefined, nil
	}
	mt, params, err := mime.ParseMediaType(r.Header.Get("Content-Type"))
	if err != nil || mt != "application/json" {
		return undefined, nil
	}
	charset := strings.ToLower(params["charset"])
	if charset == "" {
		charset = "utf-8"
	}
	if !strings.HasPrefix(charset, "utf-") {
		return nil, errors.New(`unsupported charset "` + strings.ToUpper(charset) + `"`)
	}
	enc := strings.ToLower(r.Header.Get("Content-Encoding"))
	if enc != "" && enc != "identity" {
		return nil, errors.New(`unsupported content encoding "` + enc + `"`)
	}
	raw, err := io.ReadAll(io.LimitReader(r.Body, 102401))
	if err != nil {
		return nil, errors.New("request aborted")
	}
	if len(raw) > 102400 {
		return nil, errors.New("request entity too large")
	}
	if len(raw) == 0 {
		return newObject(), nil
	}
	text := strings.TrimPrefix(string(raw), "\uFEFF")
	first := strings.TrimLeft(text, " \t\n\r")
	if first != "" && first[0] != '{' && first[0] != '[' {
		return nil, strictBodyError(text)
	}
	return parseJSON(text)
}

// profileJSON is a user with appendFollowers: username, bio, image, following, followersCount.
func (a *App) profileJSON(ctx context.Context, p *profileRow, viewer *userRow) (J, error) {
	following := false
	if viewer != nil {
		n, err := a.q.HasFollower(ctx, store.HasFollowerParams{UserId: p.id, FollowerID: viewer.id})
		if err != nil {
			return nil, err
		}
		following = n > 0
	}
	count, err := a.q.CountFollowers(ctx, p.id)
	if err != nil {
		return nil, err
	}
	return J{{"username", p.username}, {"bio", p.bio}, {"image", p.image}, {"following", following}, {"followersCount", float64(count)}}, nil
}

// favorites is appendFavorites.
func (a *App) favorites(ctx context.Context, articleID int32, viewer *userRow) (bool, float64, error) {
	fav := false
	if viewer != nil {
		n, err := a.q.HasFavorite(ctx, store.HasFavoriteParams{ArticleId: articleID, UserID: viewer.id})
		if err != nil {
			return false, 0, err
		}
		fav = n > 0
	}
	n, err := a.q.CountFavorites(ctx, articleID)
	return fav, float64(n), err
}

// articleJSON is an article as the original writes it after appendTagList, appendFollowers and appendFavorites. When
// the author is missing, appendFollowers calls a method the article does not have.
func (a *App) articleJSON(ctx context.Context, art *articleRow, tags any, viewer *userRow) (J, error) {
	if art.author == nil {
		return nil, jsTypeError("toAppend.hasFollower is not a function")
	}
	author, err := a.profileJSON(ctx, art.author, viewer)
	if err != nil {
		return nil, err
	}
	fav, count, err := a.favorites(ctx, art.id, viewer)
	if err != nil {
		return nil, err
	}
	return J{{"slug", art.slug}, {"title", art.title}, {"description", art.description}, {"body", art.body},
		{"createdAt", art.createdAt}, {"updatedAt", art.updatedAt}, {"tagList", tags}, {"author", author},
		{"favorited", fav}, {"favoritesCount", count}}, nil
}

func (a *App) articleTags(ctx context.Context, id int32) ([]string, error) {
	tags, err := a.q.ArticleTags(ctx, id)
	if tags == nil {
		tags = []string{}
	}
	return tags, err
}

func asProfile(u *userRow) *profileRow {
	return &profileRow{id: u.id, username: u.username, bio: u.bio, image: u.image}
}

// ---- users (controllers/users.js)

func bcryptHash(password any) (string, error) {
	switch p := password.(type) {
	case undefinedT, nil:
		return "", errors.New("data and salt arguments required")
	case string:
		b := []byte(p)
		if len(b) > 72 {
			b = b[:72] // the native bcrypt reads at most 72 bytes
		}
		h, err := bcrypt.GenerateFromPassword(b, 10)
		return string(h), err
	}
	return "", errors.New("data must be a string or Buffer and salt must either be a salt string or a number of rounds")
}

func bcryptCompare(password any, hash *string) (bool, error) {
	switch p := password.(type) {
	case undefinedT, nil:
		return false, errors.New("data and hash arguments required")
	case string:
		if hash == nil {
			return false, errors.New("data and hash arguments required")
		}
		b := []byte(p)
		if len(b) > 72 {
			b = b[:72]
		}
		return bcrypt.CompareHashAndPassword([]byte(*hash), b) == nil, nil
	}
	return false, errors.New("data must be a string or Buffer and hash must be a string")
}

func (a *App) signUp(ctx context.Context, q *req) (int, any, error) {
	u, err := read(q.body, "user")
	if err != nil {
		return 0, nil, err
	}
	if err := destructure(u, "username", "req.body.user"); err != nil {
		return 0, nil, err
	}
	username, email, bio, image, password := get(u, "username"), get(u, "email"), get(u, "bio"), get(u, "image"), get(u, "password")
	if !truthy(username) {
		return 0, nil, fieldRequired("A username")
	}
	if !truthy(email) {
		return 0, nil, fieldRequired("An email")
	}
	if !truthy(password) {
		return 0, nil, fieldRequired("A password")
	}
	exists, err := a.findUser(ctx, "email", email, true)
	if err != nil {
		return 0, nil, err
	}
	if exists != nil {
		return 0, nil, alreadyTaken("Email", "try logging in")
	}
	hash, err := bcryptHash(password)
	if err != nil {
		return 0, nil, err
	}
	vals := map[string]any{"email": email, "username": username, "bio": bio, "image": image, "password": hash}
	if err := stringViolation([]string{"email", "username", "bio", "image", "password"}, vals); err != nil {
		return 0, nil, err
	}
	// Sequelize leaves undefined attributes out of the INSERT; bio and image are then NULL.
	cols := []string{`"id"`, `"email"`, `"username"`}
	args := []any{pgText(email), pgText(username)}
	if bio != undefined {
		cols, args = append(cols, `"bio"`), append(args, pgText(bio))
	}
	if image != undefined {
		cols, args = append(cols, `"image"`), append(args, pgText(image))
	}
	now := nowMillis()
	cols = append(cols, `"password"`, `"createdAt"`, `"updatedAt"`)
	args = append(args, hash, now, now)
	marks := []string{"DEFAULT"}
	for i := range args {
		marks = append(marks, "$"+itoa(i+1))
	}
	row := a.db.QueryRow(ctx, `INSERT INTO "Users" (`+strings.Join(cols, ",")+`) VALUES (`+strings.Join(marks, ",")+`) RETURNING "id","email","username","bio","image","password","createdAt","updatedAt";`, args...)
	user, err := scanUser(row, true)
	if err != nil {
		return 0, nil, err
	}
	token := jwtSign(user.username, user.email)
	return http.StatusCreated, J{{"user", J{{"email", user.email}, {"username", user.username}, {"bio", user.bio}, {"image", user.image}, {"token", token}}}}, nil
}

func (a *App) signIn(ctx context.Context, q *req) (int, any, error) {
	if err := destructure(q.body, "user", "req.body"); err != nil {
		return 0, nil, err
	}
	u := get(q.body, "user")
	email, err := read(u, "email")
	if err != nil {
		return 0, nil, err
	}
	existent, err := a.findUser(ctx, "email", email, true)
	if err != nil {
		return 0, nil, err
	}
	if existent == nil {
		return 0, nil, notFound("Email", "sign in first")
	}
	ok, err := bcryptCompare(get(u, "password"), existent.password)
	if err != nil {
		return 0, nil, err
	}
	if !ok {
		return 0, nil, validationError("Wrong email/password combination")
	}
	token := jwtSign(get(u, "username"), get(u, "email"))
	return http.StatusOK, J{{"user", J{{"email", existent.email}, {"username", existent.username}, {"bio", existent.bio}, {"image", existent.image}, {"token", token}}}}, nil
}

// ---- current user (controllers/user.js)

func (a *App) currentUser(ctx context.Context, q *req) (int, any, error) {
	if q.user == nil {
		return 0, nil, unauthorized()
	}
	u := q.user
	return http.StatusOK, J{{"user", J{{"username", u.username}, {"bio", u.bio}, {"image", u.image}, {"token", q.token}, {"email", q.email}}}}, nil
}

func (a *App) updateUser(ctx context.Context, q *req) (int, any, error) {
	if q.user == nil {
		return 0, nil, unauthorized()
	}
	if err := destructure(q.body, "user", "req.body"); err != nil {
		return 0, nil, err
	}
	user := get(q.body, "user")
	password, err := read(user, "password")
	if err != nil {
		return 0, nil, err
	}
	u := q.user
	changed := map[string]bool{}
	setAttr := func(k string, v any) {
		cur := map[string]any{"email": u.email, "username": u.username, "bio": u.bio, "image": u.image}[k]
		if k == "email" && !u.hasEmail {
			cur = undefined
		}
		if !sameValue(cur, v) {
			changed[k] = true
		}
		switch k {
		case "email":
			u.email, u.hasEmail = v, true
		case "username":
			u.username = v
		case "bio":
			u.bio = v
		case "image":
			u.image = v
		}
	}
	if o, ok := user.(*Object); ok {
		for _, k := range orderedKeys(o) {
			if k == "password" {
				continue
			}
			switch k {
			case "email", "username", "bio", "image":
				setAttr(k, o.vals[k])
			}
		}
	}
	hash, err := bcryptHash(password)
	if err != nil {
		return 0, nil, err
	}
	changed["password"] = true
	vals := map[string]any{"email": u.email, "username": u.username, "bio": u.bio, "image": u.image}
	var check []string
	for _, k := range []string{"email", "username", "bio", "image"} {
		if changed[k] {
			check = append(check, k)
		}
	}
	if err := stringViolation(check, vals); err != nil {
		return 0, nil, err
	}
	var sets []string
	var args []any
	for _, k := range []string{"email", "username", "bio", "image"} {
		if changed[k] {
			args = append(args, pgText(vals[k]))
			sets = append(sets, `"`+k+`"=$`+itoa(len(args)))
		}
	}
	now := nowMillis()
	args = append(args, hash, now, u.id)
	sets = append(sets, `"password"=$`+itoa(len(args)-2), `"updatedAt"=$`+itoa(len(args)-1))
	if _, err := a.db.Exec(ctx, `UPDATE "Users" SET `+strings.Join(sets, ",")+` WHERE "id" = $`+itoa(len(args)), args...); err != nil {
		return 0, nil, err
	}
	out := J{{"username", u.username}, {"bio", u.bio}, {"image", u.image}, {"token", q.token}}
	if u.hasEmail {
		out = append(out, kv{"email", u.email})
	}
	return http.StatusOK, J{{"user", out}}, nil
}

// sameValue is lodash isEqual for the scalar values a user attribute holds.
func sameValue(a, b any) bool {
	switch x := a.(type) {
	case *Object, []any:
		return false
	default:
		switch b.(type) {
		case *Object, []any:
			return false
		}
		return x == b
	}
}

// ---- profiles (controllers/profiles.js)

func (a *App) getProfile(ctx context.Context, q *req) (int, any, error) {
	p, err := a.findUser(ctx, "username", q.params["username"], false)
	if err != nil {
		return 0, nil, err
	}
	if p == nil {
		return 0, nil, notFound("User profile")
	}
	out, err := a.profileJSON(ctx, asProfile(p), q.user)
	if err != nil {
		return 0, nil, err
	}
	return http.StatusOK, J{{"profile", out}}, nil
}

func (a *App) followToggler(ctx context.Context, q *req) (int, any, error) {
	if q.user == nil {
		return 0, nil, unauthorized()
	}
	p, err := a.findUser(ctx, "username", q.params["username"], false)
	if err != nil {
		return 0, nil, err
	}
	if p == nil {
		return 0, nil, notFound("User profile")
	}
	key := store.FollowExistsParams{UserId: p.id, FollowerId: q.user.id}
	if q.r.Method == http.MethodPost {
		n, err := a.q.FollowExists(ctx, key)
		if err != nil {
			return 0, nil, err
		}
		if n == 0 {
			if err := a.q.InsertFollow(ctx, store.InsertFollowParams(key)); err != nil {
				return 0, nil, err
			}
		}
	} else if err := a.q.DeleteFollow(ctx, store.DeleteFollowParams(key)); err != nil {
		return 0, nil, err
	}
	out, err := a.profileJSON(ctx, asProfile(p), q.user)
	if err != nil {
		return 0, nil, err
	}
	return http.StatusOK, J{{"profile", out}}, nil
}

// ---- tags (routes/tags.js)

func (a *App) allTags(ctx context.Context, q *req) (int, any, error) {
	tags, err := a.q.AllTags(ctx)
	if tags == nil {
		tags = []string{}
	}
	if err != nil {
		return 0, nil, err
	}
	return http.StatusOK, J{{"tags", tags}}, nil
}

func itoa(i int) string { return numberString(float64(i)) }

var _ = time.Second
