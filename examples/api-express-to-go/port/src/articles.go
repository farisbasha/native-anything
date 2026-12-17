package main

import (
	"context"
	"errors"
	"net/http"
	"strings"

	"github.com/jackc/pgx/v5"

	"realworld-express-go-port/src/store"
)

// ---- articles (controllers/articles.js)

// listArticles is allArticles: Article.findAndCountAll, or user.getFavorites with user.countFavorites.
func (a *App) listArticles(ctx context.Context, q *req) (int, any, error) {
	author, tag, favorited := q.query("author"), q.query("tag"), q.query("favorited")
	limitV, offsetV := q.query("limit"), q.query("offset")
	if limitV == undefined {
		limitV = 3.0
	}
	if offsetV == undefined {
		offsetV = 0.0
	}
	limit := parseInt(limitV)
	offset := toNumber(offsetV) * toNumber(limitV)

	from := `"Articles" AS "Article"`
	tagJoin := tagAndAuthorJoin
	var where []string
	if truthy(author) {
		cond, err := whereEq(`"author"."username"`, author)
		if err != nil {
			return 0, nil, err
		}
		from += ` INNER JOIN "Users" AS "author" ON "Article"."userId" = "author"."id" AND ` + cond
	}
	if truthy(tag) {
		cond, err := whereEq(`"Tag"."name"`, tag)
		if err != nil {
			return 0, nil, err
		}
		where = append(where, `( SELECT "TagList"."articleId" FROM "TagList" AS "TagList" INNER JOIN "Tags" AS "Tag" ON "TagList"."tagName" = "Tag"."name" AND `+cond+` WHERE ("Article"."id" = "TagList"."articleId") LIMIT 1 ) IS NOT NULL`)
		outerCond, _ := whereEq(`"tagList"."name"`, tag)
		tagJoin = ` INNER JOIN ( "TagList" AS "tagList->TagList" INNER JOIN "Tags" AS "tagList" ON "tagList"."name" = "tagList->TagList"."tagName") ON "Article"."id" = "tagList->TagList"."articleId" AND ` + outerCond + ` LEFT OUTER JOIN "Users" AS "author" ON "Article"."userId" = "author"."id"`
	}
	var list []*articleRow
	var count float64
	if truthy(favorited) {
		fu, err := a.findUser(ctx, "username", favorited, true)
		if err != nil {
			return 0, nil, err
		}
		if fu == nil {
			return 0, nil, jsTypeError("Cannot read properties of null (reading 'getFavorites')")
		}
		inner := from + ` INNER JOIN "Favorites" AS "Favorites" ON "Article"."id" = "Favorites"."articleId" AND "Favorites"."userId" = ` + itoa(int(fu.id))
		if len(where) > 0 {
			inner += ` WHERE ` + strings.Join(where, " AND ")
		}
		if list, err = a.listQuery(ctx, inner, tagJoin, limit, offset); err != nil {
			return 0, nil, err
		}
		n, err := a.q.CountFavoritesOfUser(ctx, fu.id)
		if err != nil {
			return 0, nil, err
		}
		count = float64(n)
	} else {
		inner := from
		if len(where) > 0 {
			inner += ` WHERE ` + strings.Join(where, " AND ")
		}
		var err error
		if list, err = a.listQuery(ctx, inner, tagJoin, limit, offset); err != nil {
			return 0, nil, err
		}
		// findAndCountAll counts the joined rows: an article with three tags counts three times
		countSQL := `SELECT count("Article"."id") AS "count" FROM "Articles" AS "Article"`
		if truthy(tag) {
			cond, _ := whereEq(`"tagList"."name"`, tag)
			countSQL += ` INNER JOIN ( "TagList" AS "tagList->TagList" INNER JOIN "Tags" AS "tagList" ON "tagList"."name" = "tagList->TagList"."tagName") ON "Article"."id" = "tagList->TagList"."articleId" AND ` + cond
		} else {
			countSQL += ` LEFT OUTER JOIN ( "TagList" AS "tagList->TagList" INNER JOIN "Tags" AS "tagList" ON "tagList"."name" = "tagList->TagList"."tagName") ON "Article"."id" = "tagList->TagList"."articleId"`
		}
		if truthy(author) {
			cond, _ := whereEq(`"author"."username"`, author)
			countSQL += ` INNER JOIN "Users" AS "author" ON "Article"."userId" = "author"."id" AND ` + cond
		} else {
			countSQL += ` LEFT OUTER JOIN "Users" AS "author" ON "Article"."userId" = "author"."id"`
		}
		if count, err = a.count(ctx, countSQL+";"); err != nil {
			return 0, nil, err
		}
	}
	out, err := a.articlesJSON(ctx, list, q.user)
	if err != nil {
		return 0, nil, err
	}
	return http.StatusOK, J{{"articles", out}, {"articlesCount", count}}, nil
}

// articlesJSON is the loop over rows: getTagList, appendFollowers, appendFavorites, one article at a time.
func (a *App) articlesJSON(ctx context.Context, list []*articleRow, viewer *userRow) ([]any, error) {
	out := []any{}
	for _, art := range list {
		tags, err := a.articleTags(ctx, art.id)
		if err != nil {
			return nil, err
		}
		j, err := a.articleJSON(ctx, art, tags, viewer)
		if err != nil {
			return nil, err
		}
		out = append(out, j)
	}
	return out, nil
}

func (a *App) feed(ctx context.Context, q *req) (int, any, error) {
	if q.user == nil {
		return 0, nil, unauthorized()
	}
	limitV, offsetV := q.query("limit"), q.query("offset")
	if limitV == undefined {
		limitV = 3.0
	}
	if offsetV == undefined {
		offsetV = 0.0
	}
	limit := parseInt(limitV)
	offset := toNumber(offsetV) * toNumber(limitV)
	ids, err := a.q.FollowingOf(ctx, q.user.id)
	if err != nil {
		return 0, nil, err
	}
	in := "NULL"
	if len(ids) > 0 {
		parts := make([]string, len(ids))
		for i, id := range ids {
			parts[i] = itoa(int(id))
		}
		in = strings.Join(parts, ", ")
	}
	cond := ` WHERE "Article"."userId" IN (` + in + `)`
	count, err := a.count(ctx, `SELECT count("Article"."id") AS "count" FROM "Articles" AS "Article"`+tagAndAuthorJoin+cond+`;`)
	if err != nil {
		return 0, nil, err
	}
	list, err := a.listQuery(ctx, `"Articles" AS "Article"`+cond, tagAndAuthorJoin, limit, offset)
	if err != nil {
		return 0, nil, err
	}
	out, err := a.articlesJSON(ctx, list, q.user)
	if err != nil {
		return 0, nil, err
	}
	return http.StatusOK, J{{"articles", out}, {"articlesCount", count}}, nil
}

func (a *App) createArticle(ctx context.Context, q *req) (int, any, error) {
	if q.user == nil {
		return 0, nil, unauthorized()
	}
	art, err := read(q.body, "article")
	if err != nil {
		return 0, nil, err
	}
	if err := destructure(art, "title", "req.body.article"); err != nil {
		return 0, nil, err
	}
	title, description, body, tagList := get(art, "title"), get(art, "description"), get(art, "body"), get(art, "tagList")
	if !truthy(title) {
		return 0, nil, fieldRequired("A title")
	}
	if !truthy(description) {
		return 0, nil, fieldRequired("A description")
	}
	if !truthy(body) {
		return 0, nil, fieldRequired("An article body")
	}
	slug, err := slugify(title)
	if err != nil {
		return 0, nil, err
	}
	if _, found, err := a.plainArticleBySlug(ctx, slug); err != nil {
		return 0, nil, err
	} else if found {
		return 0, nil, alreadyTaken("Title", "")
	}
	vals := map[string]any{"slug": slug, "title": title, "description": description, "body": body}
	if err := stringViolation([]string{"slug", "title", "description", "body"}, vals); err != nil {
		return 0, nil, err
	}
	created := nowMillis()
	// Article.create: the instance takes the values Postgres returns (a number sent as a title comes back as text)
	var id int32
	var rSlug, rTitle, rDescription, rBody *string
	if err := a.db.QueryRow(ctx, `INSERT INTO "Articles" ("id","slug","title","description","body","createdAt","updatedAt") VALUES (DEFAULT,$1,$2,$3,$4,$5,$6) RETURNING "id","slug","title","description","body";`,
		slug, pgText(title), pgText(description), pgText(body), created, created).Scan(&id, &rSlug, &rTitle, &rDescription, &rBody); err != nil {
		return 0, nil, err
	}
	// The article row exists from here on, even when the tag loop below throws (port log entry 4).
	tags, err := iterate(tagList, "tagList")
	if err != nil {
		return 0, nil, err
	}
	for _, tag := range tags {
		name, err := trimOf(tag, "tag")
		if err != nil {
			return 0, nil, err
		}
		n, err := a.q.TagExists(ctx, name)
		if err != nil {
			return 0, nil, err
		}
		if n > 0 {
			if err := a.addTag(ctx, id, name); err != nil {
				return 0, nil, err
			}
		} else if utf16Len(tag.(string)) > 2 {
			if err := a.q.InsertTag(ctx, name); err != nil {
				return 0, nil, err
			}
			if err := a.addTag(ctx, id, name); err != nil {
				return 0, nil, err
			}
		}
	}
	updated := nowMillis()
	uid := q.user.id
	if err := a.q.SetArticleAuthor(ctx, store.SetArticleAuthorParams{UserId: &uid, UpdatedAt: ts(updated), ID: id}); err != nil {
		return 0, nil, err
	}
	author, err := a.profileJSON(ctx, asProfile(q.user), q.user)
	if err != nil {
		return 0, nil, err
	}
	fav, count, err := a.favorites(ctx, id, q.user)
	if err != nil {
		return 0, nil, err
	}
	return http.StatusCreated, J{{"article", J{{"slug", strOrNil(rSlug)}, {"title", strOrNil(rTitle)}, {"description", strOrNil(rDescription)}, {"body", strOrNil(rBody)},
		{"updatedAt", updated}, {"createdAt", created}, {"tagList", tagList}, {"author", author}, {"favorited", fav}, {"favoritesCount", count}}}}, nil
}

// addTag is article.addTagList(tag): link once.
func (a *App) addTag(ctx context.Context, articleID int32, name string) error {
	n, err := a.q.TagLinkExists(ctx, store.TagLinkExistsParams{ArticleId: articleID, TagName: name})
	if err != nil || n > 0 {
		return err
	}
	return a.q.InsertTagLink(ctx, store.InsertTagLinkParams{ArticleId: articleID, TagName: name})
}

func (a *App) singleArticle(ctx context.Context, q *req) (int, any, error) {
	art, err := a.articleBySlug(ctx, q.params["slug"])
	if err != nil {
		return 0, nil, err
	}
	if art == nil {
		return 0, nil, notFound("Article")
	}
	out, err := a.articleJSON(ctx, art, nonNil(art.joinTags), q.user)
	if err != nil {
		return 0, nil, err
	}
	return http.StatusOK, J{{"article", out}}, nil
}

func nonNil(tags []string) []string {
	if tags == nil {
		return []string{}
	}
	return tags
}

// ownArticle is the shared start of update and delete: 401, find with includes, 404, author check.
func (a *App) ownArticle(ctx context.Context, q *req) (*articleRow, error) {
	if q.user == nil {
		return nil, unauthorized()
	}
	art, err := a.articleBySlug(ctx, q.params["slug"])
	if err != nil {
		return nil, err
	}
	if art == nil {
		return nil, notFound("Article")
	}
	if art.author == nil {
		return nil, jsTypeError("Cannot read properties of null (reading 'id')")
	}
	if q.user.id != art.author.id {
		return nil, forbidden("article")
	}
	return art, nil
}

func (a *App) updateArticle(ctx context.Context, q *req) (int, any, error) {
	art, err := a.ownArticle(ctx, q)
	if err != nil {
		return 0, nil, err
	}
	in, err := read(q.body, "article")
	if err != nil {
		return 0, nil, err
	}
	if err := destructure(in, "title", "req.body.article"); err != nil {
		return 0, nil, err
	}
	title, description, body := get(in, "title"), get(in, "description"), get(in, "body")
	type change struct {
		col string
		val any
	}
	var changes []change
	set := func(col string, cur *any, v any) {
		if !sameValue(*cur, v) {
			changes = append(changes, change{col, v})
		}
		*cur = v
	}
	if truthy(title) {
		slug, err := slugify(title)
		if err != nil {
			return 0, nil, err
		}
		set("slug", &art.slug, slug)
		set("title", &art.title, title)
	}
	if truthy(description) {
		set("description", &art.description, description)
	}
	if truthy(body) {
		set("body", &art.body, body)
	}
	if len(changes) > 0 {
		vals := map[string]any{}
		var cols []string
		for _, c := range changes {
			vals[c.col] = c.val
			cols = append(cols, c.col)
		}
		if err := stringViolation(cols, vals); err != nil {
			return 0, nil, err
		}
		var sets []string
		var args []any
		for _, c := range changes {
			args = append(args, pgText(c.val))
			sets = append(sets, `"`+c.col+`"=$`+itoa(len(args)))
		}
		art.updatedAt = nowMillis()
		args = append(args, art.updatedAt, art.id)
		sets = append(sets, `"updatedAt"=$`+itoa(len(args)-1))
		if _, err := a.db.Exec(ctx, `UPDATE "Articles" SET `+strings.Join(sets, ",")+` WHERE "id" = $`+itoa(len(args)), args...); err != nil {
			return 0, nil, err
		}
	}
	out, err := a.articleJSON(ctx, art, nonNil(art.joinTags), q.user)
	if err != nil {
		return 0, nil, err
	}
	return http.StatusOK, J{{"article", out}}, nil
}

func (a *App) deleteArticle(ctx context.Context, q *req) (int, any, error) {
	art, err := a.ownArticle(ctx, q)
	if err != nil {
		return 0, nil, err
	}
	if err := a.q.DeleteArticle(ctx, art.id); err != nil {
		return 0, nil, err
	}
	return http.StatusOK, J{{"message", J{{"body", []string{"Article deleted successfully"}}}}}, nil
}

// ---- favourites (controllers/favorites.js)

func (a *App) favoriteToggler(ctx context.Context, q *req) (int, any, error) {
	if q.user == nil {
		return 0, nil, unauthorized()
	}
	art, err := a.articleBySlug(ctx, q.params["slug"])
	if err != nil {
		return 0, nil, err
	}
	if art == nil {
		return 0, nil, notFound("Article")
	}
	key := store.FavoriteExistsParams{ArticleId: art.id, UserId: q.user.id}
	if q.r.Method == http.MethodPost {
		n, err := a.q.FavoriteExists(ctx, key)
		if err != nil {
			return 0, nil, err
		}
		if n == 0 {
			if err := a.q.InsertFavorite(ctx, store.InsertFavoriteParams(key)); err != nil {
				return 0, nil, err
			}
		}
	} else if err := a.q.DeleteFavorite(ctx, store.DeleteFavoriteParams(key)); err != nil {
		return 0, nil, err
	}
	out, err := a.articleJSON(ctx, art, nonNil(art.joinTags), q.user)
	if err != nil {
		return 0, nil, err
	}
	return http.StatusOK, J{{"article", out}}, nil
}

// ---- comments (controllers/comments.js)

func (a *App) allComments(ctx context.Context, q *req) (int, any, error) {
	id, found, err := a.plainArticleBySlug(ctx, q.params["slug"])
	if err != nil {
		return 0, nil, err
	}
	if !found {
		return 0, nil, notFound("Article")
	}
	rows, err := a.q.CommentsOfArticle(ctx, &id)
	if err != nil {
		return 0, nil, err
	}
	out := []any{}
	for _, c := range rows {
		if c.AuthorID == nil {
			return 0, nil, jsTypeError("toAppend.hasFollower is not a function")
		}
		author, err := a.profileJSON(ctx, &profileRow{id: *c.AuthorID, username: strOrNil(c.AuthorUsername), bio: strOrNil(c.AuthorBio), image: strOrNil(c.AuthorImage)}, q.user)
		if err != nil {
			return 0, nil, err
		}
		out = append(out, J{{"id", float64(c.ID)}, {"body", strOrNil(c.Body)}, {"createdAt", c.CreatedAt.Time}, {"updatedAt", c.UpdatedAt.Time}, {"author", author}})
	}
	return http.StatusOK, J{{"comments", out}}, nil
}

func (a *App) createComment(ctx context.Context, q *req) (int, any, error) {
	if q.user == nil {
		return 0, nil, unauthorized()
	}
	c, err := read(q.body, "comment")
	if err != nil {
		return 0, nil, err
	}
	if err := destructure(c, "body", "req.body.comment"); err != nil {
		return 0, nil, err
	}
	body := get(c, "body")
	if !truthy(body) {
		return 0, nil, fieldRequired("Comment body")
	}
	articleID, found, err := a.plainArticleBySlug(ctx, q.params["slug"])
	if err != nil {
		return 0, nil, err
	}
	if !found {
		return 0, nil, notFound("Article")
	}
	if err := stringViolation([]string{"body"}, map[string]any{"body": body}); err != nil {
		return 0, nil, err
	}
	now := nowMillis()
	var id int32
	var rBody *string
	if err := a.db.QueryRow(ctx, `INSERT INTO "Comments" ("id","body","createdAt","updatedAt","articleId","userId") VALUES (DEFAULT,$1,$2,$3,$4,$5) RETURNING "id","body";`,
		pgText(body), now, now, articleID, q.user.id).Scan(&id, &rBody); err != nil {
		return 0, nil, err
	}
	author, err := a.profileJSON(ctx, asProfile(q.user), q.user)
	if err != nil {
		return 0, nil, err
	}
	return http.StatusCreated, J{{"comment", J{{"id", float64(id)}, {"body", strOrNil(rBody)}, {"updatedAt", now}, {"createdAt", now}, {"author", author}}}}, nil
}

// deleteComment ignores the slug: Comment.findByPk(commentId), whose text Postgres casts to integer.
func (a *App) deleteComment(ctx context.Context, q *req) (int, any, error) {
	if q.user == nil {
		return 0, nil, unauthorized()
	}
	var id int32
	var userID *int32
	err := a.db.QueryRow(ctx, `SELECT "id", "userId" FROM "Comments" AS "Comment" WHERE "Comment"."id" = `+literal(q.params["commentId"])+`;`).Scan(&id, &userID)
	if errors.Is(err, pgx.ErrNoRows) {
		return 0, nil, notFound("Comment")
	}
	if err != nil {
		return 0, nil, err
	}
	if userID == nil || *userID != q.user.id {
		return 0, nil, forbidden("comment")
	}
	if err := a.q.DeleteComment(ctx, id); err != nil {
		return 0, nil, err
	}
	return http.StatusOK, J{{"message", J{{"body", []string{"Comment deleted successfully"}}}}}, nil
}
