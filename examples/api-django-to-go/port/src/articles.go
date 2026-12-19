// apps/articles/api.py: articles, favorites, the feed and tags.
package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"net/url"
	"sort"
	"strconv"
	"strings"
	"time"
)

// djangoTime is DjangoJSONEncoder: ISO 8601 in UTC as `Z`, microseconds cut (not rounded) to milliseconds, and no
// fraction at all when the microsecond is 0 (data.08).
func djangoTime(t time.Time) string {
	t = t.UTC().Truncate(time.Microsecond)
	if t.Nanosecond() == 0 {
		return t.Format("2006-01-02T15:04:05Z")
	}
	return t.Format("2006-01-02T15:04:05.000Z")
}

// ArticleOut is ArticleOutSchema; the list shape (ArticleListOutSchema) leaves out `body`.
type ArticleOut struct {
	Slug           string     `json:"slug"`
	Title          string     `json:"title"`
	Description    string     `json:"description"`
	Body           *string    `json:"body,omitempty"`
	CreatedAt      string     `json:"createdAt"`
	UpdatedAt      string     `json:"updatedAt"`
	Favorited      bool       `json:"favorited"`
	FavoritesCount int64      `json:"favoritesCount"`
	Author         ProfileOut `json:"author"`
	TagList        []string   `json:"tagList"`
}

// articlesOut is the schema for a page of articles: authors, tags and `following` in three queries. `viewer` is the
// user the original's `request.user` is (nil: anonymous, never following).
func articlesOut(ctx context.Context, list []*Article, viewer *int64, listing bool) ([]ArticleOut, error) {
	out := []ArticleOut{}
	if len(list) == 0 {
		return out, nil
	}
	var ids, authorIDs []int64
	for _, a := range list {
		ids = append(ids, a.ID)
		authorIDs = append(authorIDs, a.AuthorID)
	}
	authors, err := usersByID(ctx, authorIDs)
	if err != nil {
		return nil, err
	}
	tags, err := tagsOf(ctx, ids)
	if err != nil {
		return nil, err
	}
	followed := map[int64]bool{}
	if viewer != nil {
		if followed, err = followedAmong(ctx, *viewer, authorIDs); err != nil {
			return nil, err
		}
	}
	for _, a := range list {
		author, ok := authors[a.AuthorID]
		if !ok {
			return nil, errors.New("article without its author")
		}
		// `sorted(t.name for t in obj.tags.all())`: an empty list prints [], never null
		tagList := append([]string{}, tags[a.ID]...)
		sort.Strings(tagList)
		item := ArticleOut{
			Slug: a.Slug, Title: a.Title, Description: a.Summary,
			CreatedAt: djangoTime(a.Created), UpdatedAt: djangoTime(a.Updated),
			Favorited: a.IsFavorite, FavoritesCount: a.NumFav,
			Author: profileOut(author, followed[a.AuthorID]), TagList: tagList,
		}
		if !listing {
			body := a.Content
			item.Body = &body
		}
		out = append(out, item)
	}
	return out, nil
}

func articleReply(ctx context.Context, a *Article, viewer *int64, status int) (*Reply, error) {
	out, err := articlesOut(ctx, []*Article{a}, viewer, false)
	if err != nil {
		return nil, err
	}
	return jsonReply(status, map[string]any{"article": out[0]}), nil
}

// queryParam is the last value of a query parameter as Django's QueryDict decodes it (`+` is a space).
func queryParam(r *http.Request, name string) (string, bool) {
	val, found := "", false
	for _, part := range strings.Split(r.URL.RawQuery, "&") {
		if part == "" {
			continue
		}
		k, v, _ := strings.Cut(part, "=")
		dk, err := url.QueryUnescape(k)
		if err != nil {
			dk = k
		}
		if dk != name {
			continue
		}
		if dv, err := url.QueryUnescape(v); err == nil {
			val = dv
		} else {
			val = strings.ReplaceAll(v, "+", " ")
		}
		found = true
	}
	return val, found
}

// pageParams is ninja's `limit: int = 20, offset: int = 0` (pydantic's lax int from a string).
func pageParams(r *http.Request) (limit, offset int64, err error) {
	var e Errors
	read := func(name string, d int64) int64 {
		v, ok := queryParam(r, name)
		if !ok {
			return d
		}
		n, ok := pyInt(v)
		if !ok {
			e.Add(name, msgNotInt)
			return d
		}
		return n
	}
	limit, offset = read("limit", 20), read("offset", 0)
	return limit, offset, e.Check()
}

// window is `queryset[offset:offset + limit]`: a negative bound is an unhandled AssertionError (500), an empty
// slice runs no query (data.05).
func window(offset, limit int64) (run bool, err error) {
	stop := offset + limit
	if offset < 0 || stop < 0 {
		return false, serverError()
	}
	return stop > offset, nil
}

// POST /api/articles/{slug}/favorite: a second favorite returns 409 from a route that lists only 200 and 404, which
// ninja refuses: an unhandled error (500).
func favorite(r *http.Request) (*Reply, error) {
	me, err := tokenAuth(r, true)
	if err != nil {
		return nil, err
	}
	a, err := articleBy(r.Context(), &me.ID, "slug", r.PathValue("slug"))
	if err != nil {
		return nil, err
	}
	if a == nil {
		return nil, notFound("article")
	}
	if a.IsFavorite {
		return nil, serverError()
	}
	if _, err := db.Exec(r.Context(), "insert into articles_article_favorites (article_id, user_id) values ($1, $2)", a.ID, me.ID); err != nil {
		return nil, err
	}
	fresh, err := articleBy(r.Context(), &me.ID, "id", a.ID)
	if err != nil || fresh == nil {
		return nil, errors.Join(err, errors.New("article gone"))
	}
	return articleReply(r.Context(), fresh, &me.ID, 200)
}

// DELETE /api/articles/{slug}/favorite: `get_or_404(article.favorites, "article", id=request.user.id)` first.
func unfavorite(r *http.Request) (*Reply, error) {
	me, err := tokenAuth(r, true)
	if err != nil {
		return nil, err
	}
	a, err := articleBy(r.Context(), &me.ID, "slug", r.PathValue("slug"))
	if err != nil {
		return nil, err
	}
	if a == nil {
		return nil, notFound("article")
	}
	tag, err := db.Exec(r.Context(), "delete from articles_article_favorites where article_id = $1 and user_id = $2", a.ID, me.ID)
	if err != nil {
		return nil, err
	}
	if tag.RowsAffected() == 0 {
		return nil, notFound("article")
	}
	fresh, err := articleBy(r.Context(), &me.ID, "id", a.ID)
	if err != nil || fresh == nil {
		return nil, errors.Join(err, errors.New("article gone"))
	}
	return articleReply(r.Context(), fresh, &me.ID, 200)
}

// GET /api/articles/feed: articles of the authors the user follows, newest first.
func feed(r *http.Request) (*Reply, error) {
	me, err := tokenAuth(r, true)
	if err != nil {
		return nil, err
	}
	limit, offset, err := pageParams(r)
	if err != nil {
		return nil, err
	}
	run, err := window(offset, limit)
	if err != nil {
		return nil, err
	}
	const followedBy = " where a.author_id in (select from_user_id from accounts_user_followers where to_user_id = $1)"
	list := []*Article{}
	if run {
		list, err = queryArticles(r.Context(), articleSelect(&me.ID)+followedBy+" order by a.created desc, a.id desc limit $2 offset $3", me.ID, limit, offset)
		if err != nil {
			return nil, err
		}
	}
	var total int64
	if err := db.QueryRow(r.Context(), "select count(*) from articles_article a"+followedBy, me.ID).Scan(&total); err != nil {
		return nil, err
	}
	articles, err := articlesOut(r.Context(), list, &me.ID, true)
	if err != nil {
		return nil, err
	}
	return jsonReply(200, map[string]any{"articlesCount": total, "articles": articles}), nil
}

// GET /api/articles has no `auth=`: it never reads the token, so `favorited` and `following` are always false
// (auth.04). The view reads Django's lazy `request.user`, which loads the session, so SessionMiddleware adds
// `Vary: Cookie` to whatever the view answers, a 500 too, but not to ninja's 422 for a bad query (headers.03).
func listArticles(r *http.Request) (*Reply, error) {
	limit, offset, err := pageParams(r)
	if err != nil {
		return nil, err
	}
	rep := replyOf(listArticlesView(r, limit, offset))
	rep.Vary = "Cookie"
	return rep, nil
}

func listArticlesView(r *http.Request, limit, offset int64) (*Reply, error) {
	var where []string
	var args []any
	// an empty value is no filter
	filters := []struct{ name, sql string }{
		{"tag", "exists (select 1 from articles_article_tags at join articles_tag t on t.id = at.tag_id where at.article_id = a.id and t.name = $%d)"},
		{"author", "exists (select 1 from accounts_user u where u.id = a.author_id and u.username = $%d)"},
		{"favorited", "exists (select 1 from articles_article_favorites f join accounts_user u on u.id = f.user_id where f.article_id = a.id and u.username = $%d)"},
	}
	for _, f := range filters {
		if v, _ := queryParam(r, f.name); v != "" {
			args = append(args, v)
			where = append(where, strings.Replace(f.sql, "$%d", "$"+strconv.Itoa(len(args)), 1))
		}
	}
	clause := ""
	if len(where) > 0 {
		clause = " where " + strings.Join(where, " and ")
	}
	run, err := window(offset, limit)
	if err != nil {
		return nil, err
	}
	list := []*Article{}
	if run {
		n := len(args)
		sql := articleSelect(nil) + clause + " order by a.created desc, a.id desc limit $" + strconv.Itoa(n+1) + " offset $" + strconv.Itoa(n+2)
		if list, err = queryArticles(r.Context(), sql, append(append([]any{}, args...), limit, offset)...); err != nil {
			return nil, err
		}
	}
	var total int64
	if err := db.QueryRow(r.Context(), "select count(*) from articles_article a"+clause, args...).Scan(&total); err != nil {
		return nil, err
	}
	articles, err := articlesOut(r.Context(), list, nil, true)
	if err != nil {
		return nil, err
	}
	return jsonReply(200, map[string]any{"articles": articles, "articlesCount": total}), nil
}

// POST /api/articles: ArticleCreateSchema; tags are created before, and outside, the article's transaction; a slug
// clash is 409 on `title`; the webhook goes out after the commit.
func createArticle(r *http.Request) (*Reply, error) {
	me, err := tokenAuth(r, true)
	if err != nil {
		return nil, err
	}
	art, err := bodyRoot(r, "article")
	if err != nil {
		return nil, err
	}
	var e Errors
	title, okT := reqStr(&e, art, "title", false, 0)
	summary, okS := reqStr(&e, art, "description", false, 0)
	content, okC := reqStr(&e, art, "body", false, 0)
	for _, f := range []struct {
		name string
		val  string
		ok   bool
	}{{"title", title, okT}, {"description", summary, okS}, {"body", content, okC}} {
		if f.ok && f.val == "" {
			e.Add(f.name, msgBlank)
		}
	}
	tags, hasTags := optStrList(&e, art, "tagList")
	if err := e.Check(); err != nil {
		return nil, err
	}
	ctx := r.Context()
	var ids []int64
	if hasTags {
		if ids, err = tagIDs(ctx, tags); err != nil {
			return nil, err
		}
	}
	slug, err := slugFor(ctx, title, 0)
	if err != nil {
		return nil, err
	}
	tx, err := db.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer func() { _ = tx.Rollback(context.Background()) }()
	var id int64
	err = tx.QueryRow(ctx, "insert into articles_article (author_id, title, summary, content, created, updated, slug) values ($1, $2, $3, $4, now(), now(), $5) returning id",
		me.ID, title, summary, content, slug).Scan(&id)
	if isIntegrity(err) {
		field := uniqueField(err)
		if field == "" || field == "slug" {
			field = "title"
		}
		return nil, fieldErrors(409, field, "has already been taken")
	}
	if err != nil {
		return nil, err
	}
	if len(ids) > 0 {
		if err := setTags(ctx, tx, id, ids); err != nil {
			return nil, err
		}
	}
	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	fresh, err := articleBy(ctx, &me.ID, "id", id)
	if err != nil || fresh == nil {
		return nil, errors.Join(err, errors.New("article gone"))
	}
	if err := articlePublished(fresh.Slug, fresh.Title, me.Username); err != nil {
		slog.Error("webhook", "err", err)
		return nil, serverError()
	}
	return articleReply(ctx, fresh, &me.ID, 201)
}

// GET /api/articles/{slug} (pass_even)
func getArticle(r *http.Request) (*Reply, error) {
	viewer, err := tokenAuth(r, false)
	if err != nil {
		return nil, err
	}
	var vid *int64
	if viewer != nil {
		vid = &viewer.ID
	}
	a, err := articleBy(r.Context(), vid, "slug", r.PathValue("slug"))
	if err != nil {
		return nil, err
	}
	if a == nil {
		return nil, notFound("article")
	}
	return articleReply(r.Context(), a, vid, 200)
}

// DELETE /api/articles/{slug}: only the author; Django's collector deletes the comments (soft-deleted ones too),
// the tag links and the favorites itself, in one transaction (data.07).
func deleteArticle(r *http.Request) (*Reply, error) {
	me, err := tokenAuth(r, true)
	if err != nil {
		return nil, err
	}
	var id, author int64
	err = db.QueryRow(r.Context(), "select id, author_id from articles_article where slug = $1", r.PathValue("slug")).Scan(&id, &author)
	if isNoRows(err) {
		return nil, notFound("article")
	}
	if err != nil {
		return nil, err
	}
	if author != me.ID {
		return nil, forbidden(r)
	}
	tx, err := db.Begin(r.Context())
	if err != nil {
		return nil, err
	}
	defer func() { _ = tx.Rollback(context.Background()) }()
	for _, sql := range []string{
		"delete from comments_comment where article_id = $1",
		"delete from articles_article_tags where article_id = $1",
		"delete from articles_article_favorites where article_id = $1",
		"delete from articles_article where id = $1",
	} {
		if _, err := tx.Exec(r.Context(), sql, id); err != nil {
			return nil, err
		}
	}
	if err := tx.Commit(r.Context()); err != nil {
		return nil, err
	}
	return noContent(), nil
}

// PUT /api/articles/{slug}: behaves like a PATCH. `save()` recomputes the slug in memory every time but writes it only
// with a new title, and the answer prints the recomputed one; a null title, description or body fails in the
// database (NOT NULL): an unhandled error (500).
func updateArticle(r *http.Request) (*Reply, error) {
	me, err := tokenAuth(r, true)
	if err != nil {
		return nil, err
	}
	art, err := bodyRoot(r, "article")
	if err != nil {
		return nil, err
	}
	var e Errors
	title, hasTitle := optNullableStr(&e, art, "title")
	summary, hasSummary := optNullableStr(&e, art, "description")
	content, hasContent := optNullableStr(&e, art, "body")
	tags, hasTags := optStrList(&e, art, "tagList")
	if err := e.Check(); err != nil {
		return nil, err
	}
	ctx := r.Context()
	a, err := articleBy(ctx, &me.ID, "slug", r.PathValue("slug"))
	if err != nil {
		return nil, err
	}
	if a == nil {
		return nil, notFound("article")
	}
	if a.AuthorID != me.ID {
		return nil, forbidden(r)
	}
	var ids []int64
	if hasTags {
		if ids, err = tagIDs(ctx, tags); err != nil {
			return nil, err
		}
	}
	currentTitle := a.Title
	if hasTitle {
		currentTitle = "None" // slugify(str(None)) for a null title
		if title != nil {
			currentTitle = *title
		}
	}
	slug, err := slugFor(ctx, currentTitle, a.ID)
	if err != nil {
		return nil, err
	}
	var sets []string
	var args []any
	set := func(col string, v any) {
		args = append(args, v)
		sets = append(sets, col+" = $"+strconv.Itoa(len(args)))
	}
	if hasTitle {
		set("title", title)
		set("slug", slug)
	}
	if hasSummary {
		set("summary", summary)
	}
	if hasContent {
		set("content", content)
	}
	now := time.Now().UTC().Truncate(time.Microsecond)
	set("updated", now)
	args = append(args, a.ID)
	tx, err := db.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer func() { _ = tx.Rollback(context.Background()) }()
	if _, err := tx.Exec(ctx, "update articles_article set "+strings.Join(sets, ", ")+" where id = $"+strconv.Itoa(len(args)), args...); err != nil {
		return nil, err
	}
	if hasTags {
		if err := setTags(ctx, tx, a.ID, ids); err != nil {
			return nil, err
		}
	}
	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}
	// the in-memory article: its annotations from before the update, the values just set
	a.Slug, a.Updated = slug, now
	if hasTitle {
		a.Title = *title
	}
	if hasSummary {
		a.Summary = *summary
	}
	if hasContent {
		a.Content = *content
	}
	return articleReply(ctx, a, &me.ID, 200)
}

// GET /api/tags: `Tag.objects.all()`, in creation order.
func listTags(r *http.Request) (*Reply, error) {
	rows, err := db.Query(r.Context(), "select name from articles_tag order by id")
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	names := []string{}
	for rows.Next() {
		var n string
		if err := rows.Scan(&n); err != nil {
			return nil, err
		}
		names = append(names, n)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return jsonReply(200, map[string]any{"tags": names}), nil
}
