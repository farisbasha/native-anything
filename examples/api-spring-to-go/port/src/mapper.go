package main

import (
	"context"
	"database/sql"
	"strings"

	"realworld-go-port/src/store"
)

// The dynamic statements of the original's MyBatis mappers (<where>, <set>, <foreach>). sqlc cannot render them the
// way MyBatis does (a leading AND stripped, an empty <set> or <foreach> left broken), so they are built here, with
// the SQL text of the mapper XML.

const selectArticleData = `select
  A.id articleId, A.slug articleSlug, A.title articleTitle, A.description articleDescription, A.body articleBody,
  A.created_at articleCreatedAt, A.updated_at articleUpdatedAt, T.name tagName,
  U.id userId, U.username userUsername, U.bio userBio, U.image userImage
  from articles A
  left join article_tags AT on A.id = AT.article_id
  left join tags T on T.id = AT.tag_id
  left join users U on U.id = A.user_id`

const articleJoins = `
  left join article_tags AT on A.id = AT.article_id
  left join tags T on T.id = AT.tag_id
  left join article_favorites AF on AF.article_id = A.id
  left join users AU on AU.id = A.user_id
  left join users AFU on AFU.id = AF.user_id`

func scanArticleRows(rows *sql.Rows, err error) ([]store.ArticleDataByIDRow, error) {
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []store.ArticleDataByIDRow
	for rows.Next() {
		var r store.ArticleDataByIDRow
		if err := rows.Scan(&r.ArticleID, &r.ArticleSlug, &r.ArticleTitle, &r.ArticleDescription, &r.ArticleBody,
			&r.ArticleCreatedAt, &r.ArticleUpdatedAt, &r.TagName, &r.UserID, &r.UserUsername, &r.UserBio, &r.UserImage); err != nil {
			return nil, err
		}
		out = append(out, r)
	}
	return out, rows.Err()
}

func scanStrings(rows *sql.Rows, err error) ([]*string, error) {
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	var out []*string
	for rows.Next() {
		var s *string
		if err := rows.Scan(&s); err != nil {
			return nil, err
		}
		out = append(out, s)
	}
	return out, rows.Err()
}

// updateUser is UserMapper.update: `<set>` keeps a column only when its value is not the empty string. All columns
// empty leaves `update users  where id = ?`, a syntax error (500) in the original too.
func (a *App) updateUser(ctx context.Context, u *User) error {
	cols := []struct {
		name  string
		value *string
	}{{"username", u.Username}, {"email", u.Email}, {"password", u.Password}, {"bio", u.Bio}, {"image", u.Image}}
	var set []string
	var args []any
	for _, c := range cols {
		if c.value != nil && *c.value == "" {
			continue
		}
		set = append(set, c.name+" = ?")
		args = append(args, c.value)
	}
	args = append(args, u.ID)
	_, err := a.db.ExecContext(ctx, "update users set "+strings.Join(set, ", ")+" where id = ?", args...)
	return err
}

// recentArticles is ArticleReadService.queryArticles and countArticle: `<where>` drops the leading AND of the
// first condition that is present.
func (a *App) recentArticles(ctx context.Context, tag, author, favoritedBy *string, p page) ([]*string, int64, error) {
	var where []string
	var args []any
	if tag != nil {
		where = append(where, "T.name = ?")
		args = append(args, *tag)
	}
	if author != nil {
		where = append(where, "AND AU.username = ?")
		args = append(args, *author)
	}
	if favoritedBy != nil {
		where = append(where, "AND AFU.username = ?")
		args = append(args, *favoritedBy)
	}
	clause := ""
	if len(where) > 0 {
		clause = " where " + strings.TrimPrefix(strings.Join(where, " "), "AND ")
	}
	rows, err := a.db.QueryContext(ctx,
		"select DISTINCT(A.id) articleId, A.created_at from articles A"+articleJoins+clause+" order by A.created_at desc limit ?, ?",
		append(args, p.offset, p.limit)...)
	if err != nil {
		return nil, 0, err
	}
	var ids []*string
	for rows.Next() {
		var id *string
		var created any
		if err := rows.Scan(&id, &created); err != nil {
			rows.Close()
			return nil, 0, err
		}
		ids = append(ids, id)
	}
	rows.Close()
	if err := rows.Err(); err != nil {
		return nil, 0, err
	}
	var count int64
	err = a.db.QueryRowContext(ctx, "select count(DISTINCT A.id) c from articles A"+articleJoins+clause, args...).Scan(&count)
	return ids, count, err
}

// articlesIn is ArticleReadService.findArticles: the data rows of the listed articles, newest first.
func (a *App) articlesIn(ctx context.Context, ids []*string) ([]store.ArticleDataByIDRow, error) {
	in, args := inList(ids)
	return scanArticleRows(a.db.QueryContext(ctx, selectArticleData+" where A.id in "+in+" order by A.created_at desc", args...))
}

// feedRows is ArticleReadService.findArticlesOfAuthors: no `order by`, and limit/offset count joined rows.
func (a *App) feedRows(ctx context.Context, authors []*string, p page) ([]store.ArticleDataByIDRow, int64, error) {
	in, args := inList(authors)
	rows, err := scanArticleRows(a.db.QueryContext(ctx, selectArticleData+" where A.user_id in "+in+" limit ?, ?",
		append(args, p.offset, p.limit)...))
	if err != nil {
		return nil, 0, err
	}
	var count int64
	err = a.db.QueryRowContext(ctx, "select count(1) c from articles A where A.user_id in "+in, args...).Scan(&count)
	return rows, count, err
}

// favoriteCounts is ArticleFavoritesReadService.articlesFavoriteCount over an `in` list.
func (a *App) favoriteCounts(ctx context.Context, ids []*string) (map[string]int64, error) {
	in, args := inList(ids)
	rows, err := a.db.QueryContext(ctx, `select A.id id, count(AF.user_id) as favoriteCount from articles A
           left join article_favorites AF on A.id = AF.article_id where id in `+in+` group by A.id`, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	out := map[string]int64{}
	for rows.Next() {
		var id string
		var n int64
		if err := rows.Scan(&id, &n); err != nil {
			return nil, err
		}
		out[id] = n
	}
	return out, rows.Err()
}

// favoritedBy is ArticleFavoritesReadService.userFavorites: which of the listed articles the user favourited.
func (a *App) favoritedBy(ctx context.Context, ids []*string, userID string) (map[string]bool, error) {
	in, args := inList(ids)
	found, err := scanStrings(a.db.QueryContext(ctx, `select A.id id from articles A left join article_favorites AF on A.id = AF.article_id
           where id in `+in+` and AF.user_id = ?`, append(args, userID)...))
	return toSet(found), err
}

// followingAuthors is UserRelationshipQueryService.followingAuthors.
func (a *App) followingAuthors(ctx context.Context, userID string, ids []*string) (map[string]bool, error) {
	in, args := inList(ids)
	found, err := scanStrings(a.db.QueryContext(ctx, "select F.follow_id f from follows F where F.follow_id in "+in+" and F.user_id = ?",
		append(args, userID)...))
	return toSet(found), err
}

func toSet(xs []*string) map[string]bool {
	out := map[string]bool{}
	for _, x := range xs {
		if x != nil {
			out[*x] = true
		}
	}
	return out
}
