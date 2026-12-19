// apps/accounts/api.py: registration, login, the current user, profiles and follows. Each view keeps the original's
// order: authentication, body, lookup, permission, write, side effect, answer (per-unit.02).
package main

import (
	"errors"
	"log/slog"
	"net/http"

	"github.com/jackc/pgx/v5"
)

// orNull is the schemas' `v or None`: an empty bio or image prints null.
func orNull(s *string) any {
	if s == nil || *s == "" {
		return nil
	}
	return *s
}

// ProfileOut is ProfileSchema.
type ProfileOut struct {
	Username  string `json:"username"`
	Following bool   `json:"following"`
	Bio       any    `json:"bio"`
	Image     any    `json:"image"`
}

func profileOut(u *User, following bool) ProfileOut {
	return ProfileOut{Username: u.Username, Following: following, Bio: orNull(&u.Bio), Image: orNull(u.Image)}
}

// UserOut is UserMineSchema and the dicts of the registration and login views.
type UserOut struct {
	Username string `json:"username"`
	Email    string `json:"email"`
	Bio      any    `json:"bio"`
	Image    any    `json:"image"`
	Token    string `json:"token"`
}

func userOut(u *User, token string) map[string]any {
	return map[string]any{"user": UserOut{Username: u.Username, Email: u.Email, Bio: orNull(&u.Bio), Image: orNull(u.Image), Token: token}}
}

// POST /api/users: UserCreateSchema, then `create_user`; a taken email or username is 409 on the column the
// database names.
func register(r *http.Request) (*Reply, error) {
	user, err := bodyRoot(r, "user")
	if err != nil {
		return nil, err
	}
	var e Errors
	// `non_empty` runs before the type check (mode="before"), `email_format` after it (ninja.05)
	email, okEmail := reqStr(&e, user, "email", true, 0)
	password, _ := reqStr(&e, user, "password", true, 128)
	username, _ := reqStr(&e, user, "username", true, 60)
	if okEmail {
		if n, ok := validEmail(email); ok {
			email = n
		} else {
			e.Add("email", msgInvalid)
		}
	}
	if err := e.Check(); err != nil {
		return nil, err
	}
	hash, err := makePassword(password)
	if err != nil {
		return nil, err
	}
	u, err := scanUser(db.QueryRow(r.Context(), `insert into accounts_user
		(password, last_login, is_superuser, is_staff, is_active, date_joined, email, username, bio, image)
		values ($1, null, false, false, true, now(), $2, $3, '', null) returning `+userCols, hash, email, username))
	if isIntegrity(err) {
		field := uniqueField(err)
		if field == "" {
			field = "unknown"
		}
		return nil, fieldErrors(409, field, "has already been taken")
	}
	if err != nil {
		return nil, err
	}
	token, err := createToken(r.Context(), u.ID)
	if err != nil {
		return nil, err
	}
	return jsonReply(201, userOut(u, token)), nil
}

// POST /api/users/login: UserLoginSchema (type, then `non_empty`, then `email_format`), then Django's
// `authenticate(email=..., password=...)`.
func login(r *http.Request) (*Reply, error) {
	user, err := bodyRoot(r, "user")
	if err != nil {
		return nil, err
	}
	var e Errors
	email, okEmail := reqStr(&e, user, "email", false, 0)
	password, okPass := reqStr(&e, user, "password", false, 128)
	if okEmail {
		if email == "" {
			e.Add("email", msgBlank)
		} else if n, ok := validEmail(email); ok {
			email = n
		} else {
			e.Add("email", msgInvalid)
		}
	}
	if okPass && password == "" {
		e.Add("password", msgBlank)
	}
	if err := e.Check(); err != nil {
		return nil, err
	}
	u, err := scanUser(db.QueryRow(r.Context(), "select "+userCols+" from accounts_user where email = $1", email))
	if errors.Is(err, pgx.ErrNoRows) || err == nil && (!u.IsActive || !checkPassword(password, u.Password)) {
		return nil, fieldErrors(401, "credentials", "invalid")
	}
	if err != nil {
		return nil, err
	}
	token, err := createToken(r.Context(), u.ID)
	if err != nil {
		return nil, err
	}
	return jsonReply(200, userOut(u, token)), nil
}

// GET /api/user: a new token (and session row) on every call.
func currentUser(r *http.Request) (*Reply, error) {
	me, err := tokenAuth(r, true)
	if err != nil {
		return nil, err
	}
	token, err := createToken(r.Context(), me.ID)
	if err != nil {
		return nil, err
	}
	return jsonReply(200, userOut(me, token)), nil
}

// partial is one field of UserInPartialUpdateInSchema (`Email | str | None | _Empty`, then `none_to_blank`):
// given is false when absent or an object (which validates as `_Empty`, the same as absent).
func partial(e *Errors, user any, field string) (val string, given bool) {
	v, ok := get(user, field)
	if !ok {
		return "", false
	}
	switch s := v.(type) {
	case nil:
		return "", true
	case string:
		return s, true
	case map[string]any:
		return "", false
	}
	// no member of the union accepts it: one error per member, located on the member's tag (ninja.03). pydantic
	// folds `None` into a nullable schema around the union, so there are two members, `str` and `_Empty`.
	e.Add("str", msgNotStr)
	e.Add("_Empty", "Input should be a valid dictionary or instance of _Empty")
	return "", false
}

// PUT /api/user: behaves like a PATCH. A taken email or username fails in `save()`: an unhandled error (500).
func updateUser(r *http.Request) (*Reply, error) {
	me, err := tokenAuth(r, true)
	if err != nil {
		return nil, err
	}
	user, err := bodyRoot(r, "user")
	if err != nil {
		return nil, err
	}
	var e Errors
	email, hasEmail := partial(&e, user, "email")
	bio, hasBio := partial(&e, user, "bio")
	image, hasImage := partial(&e, user, "image")
	username, hasUsername := partial(&e, user, "username")
	password, hasPassword := partial(&e, user, "password")
	if hasEmail {
		if email == "" {
			e.Add("email", msgBlank)
		} else if n, ok := validEmail(email); ok {
			email = n
		} else {
			e.Add("email", msgInvalid)
		}
	}
	if hasUsername && username == "" {
		e.Add("username", msgBlank)
	}
	if hasPassword {
		if password == "" {
			e.Add("password", msgBlank)
		} else if pyLen(password) < 8 {
			e.Add("password", "must be at least 8 characters long")
		}
	}
	if err := e.Check(); err != nil {
		return nil, err
	}
	saved := *me
	if hasEmail {
		saved.Email = email
	}
	if hasBio {
		saved.Bio = bio
	}
	if hasImage {
		saved.Image = &image
	}
	if hasUsername {
		saved.Username = username
	}
	if hasPassword {
		if saved.Password, err = makePassword(password); err != nil {
			return nil, err
		}
	}
	// `request.user.save()` writes every column
	_, err = db.Exec(r.Context(), "update accounts_user set email = $1, bio = $2, image = $3, username = $4, password = $5 where id = $6",
		saved.Email, saved.Bio, saved.Image, saved.Username, saved.Password, saved.ID)
	if err != nil {
		return nil, err
	}
	token, err := createToken(r.Context(), saved.ID)
	if err != nil {
		return nil, err
	}
	return jsonReply(200, userOut(&saved, token)), nil
}

// findProfile is `get_or_404(User, "profile", username=username)`.
func findProfile(r *http.Request) (*User, error) {
	u, err := scanUser(db.QueryRow(r.Context(), "select "+userCols+" from accounts_user where username = $1", r.PathValue("username")))
	if errors.Is(err, pgx.ErrNoRows) {
		return nil, notFound("profile")
	}
	return u, err
}

// GET /api/profiles/{username} (pass_even)
func getProfile(r *http.Request) (*Reply, error) {
	viewer, err := tokenAuth(r, false)
	if err != nil {
		return nil, err
	}
	p, err := findProfile(r)
	if err != nil {
		return nil, err
	}
	following := false
	if viewer != nil {
		if following, err = isFollower(r.Context(), p.ID, viewer.ID); err != nil {
			return nil, err
		}
	}
	return jsonReply(200, map[string]any{"profile": profileOut(p, following)}), nil
}

// POST /api/profiles/{username}/follow: 403 for yourself, 409 with a null body when already following, then the
// mail to the followed author.
func follow(r *http.Request) (*Reply, error) {
	me, err := tokenAuth(r, true)
	if err != nil {
		return nil, err
	}
	p, err := findProfile(r)
	if err != nil {
		return nil, err
	}
	if p.ID == me.ID {
		return nil, forbidden(r)
	}
	already, err := isFollower(r.Context(), p.ID, me.ID)
	if err != nil {
		return nil, err
	}
	if already {
		return jsonReply(409, nil), nil
	}
	// the followed user declares the relation: `profile.followers.add(request.user)` (data.02)
	if _, err := db.Exec(r.Context(), "insert into accounts_user_followers (from_user_id, to_user_id) values ($1, $2)", p.ID, me.ID); err != nil {
		return nil, err
	}
	if err := authorFollowed(p, me); err != nil {
		slog.Error("mail", "err", err)
		return nil, serverError()
	}
	return jsonReply(200, map[string]any{"profile": profileOut(p, true)}), nil
}

// DELETE /api/profiles/{username}/follow
func unfollow(r *http.Request) (*Reply, error) {
	me, err := tokenAuth(r, true)
	if err != nil {
		return nil, err
	}
	p, err := findProfile(r)
	if err != nil {
		return nil, err
	}
	if p.ID == me.ID {
		return nil, forbidden(r)
	}
	following, err := isFollower(r.Context(), p.ID, me.ID)
	if err != nil {
		return nil, err
	}
	if !following {
		return jsonReply(409, nil), nil
	}
	if _, err := db.Exec(r.Context(), "delete from accounts_user_followers where from_user_id = $1 and to_user_id = $2", p.ID, me.ID); err != nil {
		return nil, err
	}
	return jsonReply(200, map[string]any{"profile": profileOut(p, false)}), nil
}
