// apps/comments/api.py: comments of an article. A deleted comment keeps its row (the fixture's retention patch).
package main

import (
	"log/slog"
	"net/http"
	"time"
)

// CommentOut is CommentOutSchema.
type CommentOut struct {
	ID        int64      `json:"id"`
	Body      string     `json:"body"`
	CreatedAt string     `json:"createdAt"`
	UpdatedAt string     `json:"updatedAt"`
	Author    ProfileOut `json:"author"`
}

// findArticle is `get_or_404(Article, "article", slug=slug)`: its id, title and author.
func findArticle(r *http.Request) (id, author int64, title string, err error) {
	err = db.QueryRow(r.Context(), "select id, author_id, title from articles_article where slug = $1", r.PathValue("slug")).Scan(&id, &author, &title)
	if isNoRows(err) {
		err = notFound("article")
	}
	return id, author, title, err
}

// GET /api/articles/{slug}/comments (pass_even): live comments, newest first, with `following` per author.
func listComments(r *http.Request) (*Reply, error) {
	viewer, err := tokenAuth(r, false)
	if err != nil {
		return nil, err
	}
	articleID, _, _, err := findArticle(r)
	if err != nil {
		return nil, err
	}
	rows, err := db.Query(r.Context(), "select id, author_id, content, created, updated from comments_comment where article_id = $1 and deleted_at is null order by created desc, id desc", articleID)
	if err != nil {
		return nil, err
	}
	type comment struct {
		id, author       int64
		content          string
		created, updated time.Time
	}
	var list []comment
	var authorIDs []int64
	for rows.Next() {
		var c comment
		if err := rows.Scan(&c.id, &c.author, &c.content, &c.created, &c.updated); err != nil {
			rows.Close()
			return nil, err
		}
		list = append(list, c)
		authorIDs = append(authorIDs, c.author)
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return nil, err
	}
	authors, err := usersByID(r.Context(), authorIDs)
	if err != nil {
		return nil, err
	}
	followed := map[int64]bool{}
	if viewer != nil {
		if followed, err = followedAmong(r.Context(), viewer.ID, authorIDs); err != nil {
			return nil, err
		}
	}
	out := []CommentOut{}
	for _, c := range list {
		out = append(out, CommentOut{ID: c.id, Body: c.content, CreatedAt: djangoTime(c.created), UpdatedAt: djangoTime(c.updated),
			Author: profileOut(authors[c.author], followed[c.author])})
	}
	return jsonReply(200, map[string]any{"comments": out}), nil
}

// POST /api/articles/{slug}/comments: the body is validated before the article is looked up; the article's author
// gets a mail unless they wrote the comment.
func createComment(r *http.Request) (*Reply, error) {
	me, err := tokenAuth(r, true)
	if err != nil {
		return nil, err
	}
	comment, err := bodyRoot(r, "comment")
	if err != nil {
		return nil, err
	}
	var e Errors
	text, ok := reqStr(&e, comment, "body", false, 0)
	if ok && text == "" {
		e.Add("body", msgBlank)
	}
	if err := e.Check(); err != nil {
		return nil, err
	}
	articleID, authorID, title, err := findArticle(r)
	if err != nil {
		return nil, err
	}
	var c CommentOut
	var created, updated time.Time
	err = db.QueryRow(r.Context(), "insert into comments_comment (article_id, author_id, content, created, updated) values ($1, $2, $3, now(), now()) returning id, created, updated",
		articleID, me.ID, text).Scan(&c.ID, &created, &updated)
	if err != nil {
		return nil, err
	}
	owner, err := userByID(r.Context(), authorID, false)
	if err != nil {
		return nil, err
	}
	if err := commentPosted(owner, me, title, text); err != nil {
		slog.Error("mail", "err", err)
		return nil, serverError()
	}
	c.Body, c.CreatedAt, c.UpdatedAt = text, djangoTime(created), djangoTime(updated)
	c.Author = profileOut(me, false) // the author does not follow themselves
	return jsonReply(201, map[string]any{"comment": c}), nil
}

// DELETE /api/articles/{slug}/comments/{comment_id}: the id is validated as an int (422), then the article (404),
// then the comment by id alone through the manager that hides deleted ones (404), then its author or the article's
// author (403). The row stays: `deleted_at` is stamped (data.06).
func deleteComment(r *http.Request) (*Reply, error) {
	me, err := tokenAuth(r, true)
	if err != nil {
		return nil, err
	}
	cid, ok := pyInt(r.PathValue("id"))
	if !ok {
		return nil, fieldErrors(422, "comment_id", msgNotInt)
	}
	if _, _, _, err := findArticle(r); err != nil {
		return nil, err
	}
	var author, articleAuthor int64
	err = db.QueryRow(r.Context(), "select c.author_id, a.author_id from comments_comment c join articles_article a on a.id = c.article_id where c.id = $1 and c.deleted_at is null", cid).Scan(&author, &articleAuthor)
	if isNoRows(err) {
		return nil, notFound("comment")
	}
	if err != nil {
		return nil, err
	}
	if author != me.ID && articleAuthor != me.ID {
		return nil, forbidden(r)
	}
	if _, err := db.Exec(r.Context(), "update comments_comment set deleted_at = now() where id = $1", cid); err != nil {
		return nil, err
	}
	return noContent(), nil
}
