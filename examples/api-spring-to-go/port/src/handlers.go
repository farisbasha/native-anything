package main

import (
	"net/http"

	"realworld-go-port/src/store"
)

// The controllers of the original (api/*.java), one handler per method. A handler returns the status and body to
// write, or an error: an *HTTPFail is answered as Spring would; any other error is a 500 (Spring Boot's error page).
type endpoint func(r *http.Request) (int, any, error)

type userJSON struct {
	Email    *string `json:"email"`
	Username *string `json:"username"`
	Bio      *string `json:"bio"`
	Image    *string `json:"image"`
	Token    *string `json:"token"`
}

type userResponse struct {
	User userJSON `json:"user"`
}

// me is the authenticated user of a route the security gate protects.
func me(r *http.Request) *User { return principal(r) }

func intParam(r *http.Request, name string, fallback int) (int, error) {
	v := firstQueryValue(r, name)
	if v == nil || *v == "" {
		return fallback, nil
	}
	n, ok := parseSpringInt(*v)
	if !ok {
		return 0, badRequest()
	}
	return n, nil
}

func (a *App) userResponse(r *http.Request, id string, token *string) (any, error) {
	d, err := a.q.UserByID(r.Context(), id)
	if err != nil {
		return nil, err
	}
	return userResponse{userJSON{Email: d.Email, Username: d.Username, Bio: d.Bio, Image: d.Image, Token: token}}, nil
}

// register is UsersApi.createUser.
func (a *App) register(r *http.Request) (int, any, error) {
	b, fail := readBean(r, "user", map[string]fieldType{"email": stringField, "username": stringField, "password": stringField})
	if fail != nil {
		return 0, nil, fail
	}
	ctx := r.Context()
	email, username, password := b.str("email"), b.str("username"), b.str("password")
	var errs FieldErrors
	if blank(email) {
		errs.Add("email", "can't be empty")
	}
	if !isEmail(email) {
		errs.Add("email", "should be an email")
	}
	if !isEmpty(email) {
		if u, err := a.findUser(ctx, "email", email); err != nil {
			return 0, nil, err
		} else if u != nil {
			errs.Add("email", "duplicated email")
		}
	}
	if blank(username) {
		errs.Add("username", "can't be empty")
	}
	if !isEmpty(username) {
		if u, err := a.findUser(ctx, "username", username); err != nil {
			return 0, nil, err
		} else if u != nil {
			errs.Add("username", "duplicated username")
		}
	}
	if blank(password) {
		errs.Add("password", "can't be empty")
	}
	if !errs.Empty() {
		return 0, nil, errs.Fail()
	}
	u, err := a.createUser(ctx, *email, *username, *password)
	if err != nil {
		return 0, nil, err
	}
	token := toToken(u)
	body, err := a.userResponse(r, u.ID, &token)
	return http.StatusCreated, body, err
}

// login is UsersApi.userLogin.
func (a *App) login(r *http.Request) (int, any, error) {
	b, fail := readBean(r, "user", map[string]fieldType{"email": stringField, "password": stringField})
	if fail != nil {
		return 0, nil, fail
	}
	email, password := b.str("email"), b.str("password")
	var errs FieldErrors
	if blank(email) {
		errs.Add("email", "can't be empty")
	}
	if !isEmail(email) {
		errs.Add("email", "should be an email")
	}
	if blank(password) {
		errs.Add("password", "can't be empty")
	}
	if !errs.Empty() {
		return 0, nil, errs.Fail()
	}
	u, err := a.findUser(r.Context(), "email", email)
	if err != nil {
		return 0, nil, err
	}
	if u != nil && passwordMatches(*password, u.Password) {
		token := toToken(u)
		body, err := a.userResponse(r, u.ID, &token)
		return http.StatusOK, body, err
	}
	return 0, nil, &HTTPFail{Status: http.StatusUnprocessableEntity, Body: map[string]string{"message": "invalid email or password"}}
}

// currentUser is CurrentUserApi.currentUser: it echoes the token the client sent.
func (a *App) currentUser(r *http.Request) (int, any, error) {
	body, err := a.userResponse(r, me(r).ID, tokenOf(r.Header.Values("Authorization")))
	return http.StatusOK, body, err
}

// updateCurrentUser is CurrentUserApi.updateProfile. An absent field is the empty string ("leave unchanged").
func (a *App) updateCurrentUser(r *http.Request) (int, any, error) {
	user := me(r)
	b, fail := readBean(r, "user", map[string]fieldType{"email": stringField, "password": stringField, "username": stringField, "bio": stringField, "image": stringField})
	if fail != nil {
		return 0, nil, fail
	}
	ctx := r.Context()
	empty := ""
	val := func(k string) *string {
		if b.has(k) {
			return b.str(k)
		}
		return &empty
	}
	email, username := val("email"), val("username")
	var errs FieldErrors
	if !isEmail(email) {
		errs.Add("email", "should be an email")
		return 0, nil, errs.Fail()
	}
	byEmail, err := a.findUser(ctx, "email", email)
	if err != nil {
		return 0, nil, err
	}
	byUsername, err := a.findUser(ctx, "username", username)
	if err != nil {
		return 0, nil, err
	}
	if byEmail != nil && byEmail.ID != user.ID {
		errs.Add("email", "email already exist")
	}
	if byUsername != nil && byUsername.ID != user.ID {
		errs.Add("username", "username already exist")
	}
	if !errs.Empty() {
		return 0, nil, errs.Fail()
	}
	applyUserUpdate(user, email, username, val("password"), val("bio"), val("image"))
	if err := a.updateUser(ctx, user); err != nil {
		return 0, nil, err
	}
	body, err := a.userResponse(r, user.ID, tokenOf(r.Header.Values("Authorization")))
	return http.StatusOK, body, err
}

type articleResponse struct {
	Article articleJSON `json:"article"`
}

type articlesResponse struct {
	Articles      []articleJSON `json:"articles"`
	ArticlesCount int64         `json:"articlesCount"`
}

// createArticleHandler is ArticlesApi.createArticle (200, not 201).
func (a *App) createArticleHandler(r *http.Request) (int, any, error) {
	b, fail := readBean(r, "article", map[string]fieldType{"title": stringField, "description": stringField, "body": stringField, "tagList": stringListField})
	if fail != nil {
		return 0, nil, fail
	}
	ctx := r.Context()
	title, description, body := b.str("title"), b.str("description"), b.str("body")
	// DuplicatedArticleValidator calls Article.toSlug(title), which throws on null: a 500, even if other fields are bad
	if title == nil {
		return 0, nil, errNullPointer
	}
	var errs FieldErrors
	if blank(title) {
		errs.Add("title", "can't be empty")
	}
	if taken, err := a.slugTaken(ctx, *title); err != nil {
		return 0, nil, err
	} else if taken {
		errs.Add("title", "article name exists")
	}
	if blank(description) {
		errs.Add("description", "can't be empty")
	}
	if blank(body) {
		errs.Add("body", "can't be empty")
	}
	if !errs.Empty() {
		return 0, nil, errs.Fail()
	}
	tags, _ := b["tagList"].([]*string)
	id, err := a.createArticle(ctx, *title, *description, *body, tags, b.has("tagList"), me(r).ID)
	if err != nil {
		return 0, nil, err
	}
	art, err := a.findArticleByID(ctx, id, me(r))
	if err != nil {
		return 0, nil, err
	}
	return http.StatusOK, articleResponse{art.json()}, nil
}

func (a *App) feed(r *http.Request) (int, any, error) {
	offset, err := intParam(r, "offset", 0)
	if err != nil {
		return 0, nil, err
	}
	limit, err := intParam(r, "limit", 20)
	if err != nil {
		return 0, nil, err
	}
	list, count, err := a.findUserFeed(r.Context(), me(r), pageOf(offset, limit))
	if err != nil {
		return 0, nil, err
	}
	return http.StatusOK, articlesResponse{articlesJSON(list), count}, nil
}

func (a *App) listArticles(r *http.Request) (int, any, error) {
	offset, err := intParam(r, "offset", 0)
	if err != nil {
		return 0, nil, err
	}
	limit, err := intParam(r, "limit", 20)
	if err != nil {
		return 0, nil, err
	}
	list, count, err := a.findRecentArticles(r.Context(), queryValue(r, "tag"), queryValue(r, "author"), queryValue(r, "favorited"),
		pageOf(offset, limit), principal(r))
	if err != nil {
		return 0, nil, err
	}
	return http.StatusOK, articlesResponse{articlesJSON(list), count}, nil
}

func (a *App) getArticle(r *http.Request) (int, any, error) {
	art, err := a.findArticleBySlug(r.Context(), r.PathValue("slug"), principal(r))
	if err != nil {
		return 0, nil, err
	}
	if art == nil {
		return 0, nil, notFound()
	}
	return http.StatusOK, articleResponse{art.json()}, nil
}

// updateArticleHandler is ArticleApi.updateArticle: the body is read and checked before the 404 and the 403.
func (a *App) updateArticleHandler(r *http.Request) (int, any, error) {
	b, fail := readBean(r, "article", map[string]fieldType{"title": stringField, "body": stringField, "description": stringField})
	if fail != nil {
		return 0, nil, fail
	}
	ctx := r.Context()
	art, err := a.articleBySlug(ctx, r.PathValue("slug"))
	if err != nil {
		return 0, nil, err
	}
	if art == nil {
		return 0, nil, notFound()
	}
	if art.UserID == nil || me(r).ID != *art.UserID {
		return 0, nil, forbidden()
	}
	empty := ""
	val := func(k string) *string {
		if b.has(k) {
			return b.str(k)
		}
		return &empty
	}
	if err := a.updateArticle(ctx, art, val("title"), val("description"), val("body")); err != nil {
		return 0, nil, err
	}
	out, err := a.findArticleBySlug(ctx, *art.Slug, me(r))
	if err != nil {
		return 0, nil, err
	}
	return http.StatusOK, articleResponse{out.json()}, nil
}

func (a *App) deleteArticle(r *http.Request) (int, any, error) {
	ctx := r.Context()
	art, err := a.articleBySlug(ctx, r.PathValue("slug"))
	if err != nil {
		return 0, nil, err
	}
	if art == nil {
		return 0, nil, notFound()
	}
	if art.UserID == nil || me(r).ID != *art.UserID {
		return 0, nil, forbidden()
	}
	return http.StatusNoContent, nil, a.q.DeleteArticle(ctx, art.ID)
}

func (a *App) favorite(r *http.Request) (int, any, error) {
	return a.favoriteChange(r, true)
}

func (a *App) unfavorite(r *http.Request) (int, any, error) {
	return a.favoriteChange(r, false)
}

func (a *App) favoriteChange(r *http.Request, add bool) (int, any, error) {
	ctx := r.Context()
	slug := r.PathValue("slug")
	art, err := a.articleBySlug(ctx, slug)
	if err != nil {
		return 0, nil, err
	}
	if art == nil {
		return 0, nil, notFound()
	}
	if add {
		err = a.saveFavorite(ctx, art.ID, me(r).ID)
	} else {
		err = a.q.DeleteFavorite(ctx, store.DeleteFavoriteParams{ArticleID: art.ID, UserID: me(r).ID})
	}
	if err != nil {
		return 0, nil, err
	}
	out, err := a.findArticleBySlug(ctx, slug, me(r))
	if err != nil {
		return 0, nil, err
	}
	return http.StatusOK, articleResponse{out.json()}, nil
}

// createCommentHandler is CommentsApi.createComment (201): the body is validated before the article lookup.
func (a *App) createCommentHandler(r *http.Request) (int, any, error) {
	b, fail := readBean(r, "comment", map[string]fieldType{"body": stringField})
	if fail != nil {
		return 0, nil, fail
	}
	ctx := r.Context()
	body := b.str("body")
	if blank(body) {
		var errs FieldErrors
		errs.Add("body", "can't be empty")
		return 0, nil, errs.Fail()
	}
	art, err := a.articleBySlug(ctx, r.PathValue("slug"))
	if err != nil {
		return 0, nil, err
	}
	if art == nil {
		return 0, nil, notFound()
	}
	id, err := a.createComment(ctx, *body, me(r).ID, art.ID)
	if err != nil {
		return 0, nil, err
	}
	c, err := a.findCommentByID(ctx, id, me(r))
	if err != nil {
		return 0, nil, err
	}
	return http.StatusCreated, map[string]commentJSON{"comment": c.json()}, nil
}

func (a *App) listComments(r *http.Request) (int, any, error) {
	ctx := r.Context()
	art, err := a.articleBySlug(ctx, r.PathValue("slug"))
	if err != nil {
		return 0, nil, err
	}
	if art == nil {
		return 0, nil, notFound()
	}
	list, err := a.findCommentsByArticle(ctx, art.ID, principal(r))
	if err != nil {
		return 0, nil, err
	}
	return http.StatusOK, map[string][]commentJSON{"comments": list}, nil
}

// deleteComment: the article's author or the comment's author may delete it.
func (a *App) deleteComment(r *http.Request) (int, any, error) {
	ctx := r.Context()
	art, err := a.articleBySlug(ctx, r.PathValue("slug"))
	if err != nil {
		return 0, nil, err
	}
	if art == nil {
		return 0, nil, notFound()
	}
	c, err := a.findComment(ctx, art.ID, r.PathValue("id"))
	if err != nil {
		return 0, nil, err
	}
	if c == nil {
		return 0, nil, notFound()
	}
	uid := me(r).ID
	if !(art.UserID != nil && uid == *art.UserID) && !(c.CommentUserID != nil && uid == *c.CommentUserID) {
		return 0, nil, forbidden()
	}
	return http.StatusNoContent, nil, a.q.DeleteComment(ctx, c.CommentID)
}

type profileResponse struct {
	Profile profileJSON `json:"profile"`
}

func (a *App) getProfile(r *http.Request) (int, any, error) {
	p, err := a.findProfile(r.Context(), r.PathValue("username"), principal(r))
	if err != nil {
		return 0, nil, err
	}
	if p == nil {
		return 0, nil, notFound()
	}
	return http.StatusOK, profileResponse{p.json()}, nil
}

func (a *App) follow(r *http.Request) (int, any, error) {
	ctx := r.Context()
	username := r.PathValue("username")
	target, err := a.findUser(ctx, "username", &username)
	if err != nil {
		return 0, nil, err
	}
	if target == nil {
		return 0, nil, notFound()
	}
	if err := a.saveRelation(ctx, me(r).ID, target.ID); err != nil {
		return 0, nil, err
	}
	p, err := a.findProfile(ctx, username, me(r))
	if err != nil {
		return 0, nil, err
	}
	return http.StatusOK, profileResponse{p.json()}, nil
}

// unfollow answers 404 when there is no relation to remove.
func (a *App) unfollow(r *http.Request) (int, any, error) {
	ctx := r.Context()
	username := r.PathValue("username")
	target, err := a.findUser(ctx, "username", &username)
	if err != nil {
		return 0, nil, err
	}
	if target == nil {
		return 0, nil, notFound()
	}
	found, err := a.findRelation(ctx, me(r).ID, target.ID)
	if err != nil {
		return 0, nil, err
	}
	if !found {
		return 0, nil, notFound()
	}
	if err := a.q.DeleteRelation(ctx, store.DeleteRelationParams{UserID: me(r).ID, FollowID: target.ID}); err != nil {
		return 0, nil, err
	}
	p, err := a.findProfile(ctx, username, me(r))
	if err != nil {
		return 0, nil, err
	}
	return http.StatusOK, profileResponse{p.json()}, nil
}

func (a *App) tags(r *http.Request) (int, any, error) {
	tags, err := a.allTags(r.Context())
	if err != nil {
		return 0, nil, err
	}
	return http.StatusOK, map[string][]string{"tags": tags}, nil
}
