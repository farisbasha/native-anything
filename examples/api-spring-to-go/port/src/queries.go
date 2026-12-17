package main

import (
	"context"
	"database/sql"
	"errors"
	"slices"
	"time"

	"realworld-go-port/src/store"
)

// The read side (the original's *ReadService and *QueryService classes) and the JSON Jackson writes for it.

type profileData struct {
	id        *string
	username  *string
	bio       *string
	image     *string
	following bool
}

type articleData struct {
	id             string
	slug           *string
	title          *string
	description    *string
	body           *string
	favorited      bool
	favoritesCount int64
	createdAt      int64
	updatedAt      int64
	tagList        []string
	profile        profileData
}

type commentData struct {
	id        string
	body      *string
	createdAt int64
	profile   profileData
}

// isoMillis is Jackson's DateTime serialiser (ISODateTimeFormat.dateTime().withZoneUTC()): always three fraction
// digits and `Z`. time.RFC3339Nano would drop trailing zeros.
func isoMillis(ms int64) string { return time.UnixMilli(ms).UTC().Format("2006-01-02T15:04:05.000Z") }

type profileJSON struct {
	Username  *string `json:"username"`
	Bio       *string `json:"bio"`
	Image     *string `json:"image"`
	Following bool    `json:"following"`
}

func (p profileData) json() profileJSON {
	return profileJSON{Username: p.username, Bio: p.bio, Image: p.image, Following: p.following}
}

type cursorJSON struct {
	Data string `json:"data"`
}

// articleJSON is ArticleData as Jackson writes it: every getter, including `getCursor()` (a DateTimeCursor holding
// updatedAt) and the internal `id`.
type articleJSON struct {
	ID             string      `json:"id"`
	Slug           *string     `json:"slug"`
	Title          *string     `json:"title"`
	Description    *string     `json:"description"`
	Body           *string     `json:"body"`
	Favorited      bool        `json:"favorited"`
	FavoritesCount int64       `json:"favoritesCount"`
	CreatedAt      string      `json:"createdAt"`
	UpdatedAt      string      `json:"updatedAt"`
	TagList        []string    `json:"tagList"`
	Author         profileJSON `json:"author"`
	Cursor         cursorJSON  `json:"cursor"`
}

func (a *articleData) json() articleJSON {
	return articleJSON{
		ID: a.id, Slug: a.slug, Title: a.title, Description: a.description, Body: a.body,
		Favorited: a.favorited, FavoritesCount: a.favoritesCount,
		CreatedAt: isoMillis(a.createdAt), UpdatedAt: isoMillis(a.updatedAt),
		TagList: a.tagList, Author: a.profile.json(), Cursor: cursorJSON{isoMillis(a.updatedAt)},
	}
}

func articlesJSON(list []*articleData) []articleJSON {
	out := make([]articleJSON, 0, len(list))
	for _, a := range list {
		out = append(out, a.json())
	}
	return out
}

// commentJSON is CommentData: updatedAt and the cursor both carry createdAt.
type commentJSON struct {
	ID        string      `json:"id"`
	Body      *string     `json:"body"`
	CreatedAt string      `json:"createdAt"`
	UpdatedAt string      `json:"updatedAt"`
	Author    profileJSON `json:"author"`
	Cursor    cursorJSON  `json:"cursor"`
}

func (c *commentData) json() commentJSON {
	t := isoMillis(c.createdAt)
	return commentJSON{ID: c.id, Body: c.body, CreatedAt: t, UpdatedAt: t, Author: c.profile.json(), Cursor: cursorJSON{t}}
}

type page struct{ offset, limit int }

// pageOf is `new Page(offset, limit)`: offset below 1 stays 0, limit below 1 stays 20, above 100 becomes 100.
func pageOf(offset, limit int) page {
	p := page{offset: 0, limit: 20}
	if offset > 0 {
		p.offset = offset
	}
	if limit > 100 {
		p.limit = 100
	} else if limit > 0 {
		p.limit = limit
	}
	return p
}

// groupArticles is MyBatis' nested result mapping: rows with the same article id merge, tags collect in row order.
func groupArticles(rows []store.ArticleDataByIDRow) []*articleData {
	var out []*articleData
	byID := map[string]*articleData{}
	for _, r := range rows {
		a := byID[r.ArticleID]
		if a == nil {
			a = &articleData{
				id: r.ArticleID, slug: r.ArticleSlug, title: r.ArticleTitle, description: r.ArticleDescription,
				body: r.ArticleBody, createdAt: r.ArticleCreatedAt, updatedAt: r.ArticleUpdatedAt, tagList: []string{},
				profile: profileData{id: r.UserID, username: r.UserUsername, bio: r.UserBio, image: r.UserImage},
			}
			byID[a.id] = a
			out = append(out, a)
		}
		if r.TagName != nil && !slices.Contains(a.tagList, *r.TagName) {
			a.tagList = append(a.tagList, *r.TagName)
		}
	}
	return out
}

func noRows(err error) bool { return errors.Is(err, sql.ErrNoRows) }

func (a *App) findProfile(ctx context.Context, username string, current *User) (*profileData, error) {
	u, err := a.q.ProfileByUsername(ctx, &username)
	if noRows(err) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	p := &profileData{id: &u.ID, username: u.Username, bio: u.Bio, image: u.Image}
	if current != nil {
		if p.following, err = a.isFollowing(ctx, current.ID, u.ID); err != nil {
			return nil, err
		}
	}
	return p, nil
}

func (a *App) isFollowing(ctx context.Context, userID, other string) (bool, error) {
	n, err := a.q.IsFollowing(ctx, store.IsFollowingParams{UserID: userID, FollowID: other})
	return n != 0, err
}

func (a *App) findArticleByID(ctx context.Context, id string, user *User) (*articleData, error) {
	rows, err := a.q.ArticleDataByID(ctx, id)
	if err != nil {
		return nil, err
	}
	return a.fillOne(ctx, groupArticles(rows), user)
}

func (a *App) findArticleBySlug(ctx context.Context, slug string, user *User) (*articleData, error) {
	rows, err := a.q.ArticleDataBySlug(ctx, &slug)
	if err != nil {
		return nil, err
	}
	converted := make([]store.ArticleDataByIDRow, len(rows))
	for i, r := range rows {
		converted[i] = store.ArticleDataByIDRow(r)
	}
	return a.fillOne(ctx, groupArticles(converted), user)
}

// fillOne is ArticleQueryService.fillExtraInfo for one article: without a user, favorited and favoritesCount stay at
// their defaults (false and 0), whatever the real count is.
func (a *App) fillOne(ctx context.Context, list []*articleData, user *User) (*articleData, error) {
	if len(list) == 0 {
		return nil, nil
	}
	art := list[0]
	if user == nil {
		return art, nil
	}
	fav, err := a.q.IsUserFavorite(ctx, store.IsUserFavoriteParams{UserID: user.ID, ArticleID: art.id})
	if err != nil {
		return nil, err
	}
	art.favorited = fav != 0
	if art.favoritesCount, err = a.q.ArticleFavoriteCount(ctx, art.id); err != nil {
		return nil, err
	}
	if art.profile.id != nil {
		if art.profile.following, err = a.isFollowing(ctx, user.ID, *art.profile.id); err != nil {
			return nil, err
		}
	}
	return art, nil
}

// fillMany is fillExtraInfo over a list: the favourites query uses an `in` list, which breaks on an empty list.
func (a *App) fillMany(ctx context.Context, list []*articleData, current *User) error {
	ids := make([]*string, len(list))
	authors := make([]*string, len(list))
	for i, art := range list {
		ids[i] = &art.id
		authors[i] = art.profile.id
	}
	counts, err := a.favoriteCounts(ctx, ids)
	if err != nil {
		return err
	}
	for _, art := range list {
		art.favoritesCount = counts[art.id]
	}
	if current == nil {
		return nil
	}
	fav, err := a.favoritedBy(ctx, ids, current.ID)
	if err != nil {
		return err
	}
	following, err := a.followingAuthors(ctx, current.ID, authors)
	if err != nil {
		return err
	}
	for _, art := range list {
		if fav[art.id] {
			art.favorited = true
		}
		if art.profile.id != nil && following[*art.profile.id] {
			art.profile.following = true
		}
	}
	return nil
}

func (a *App) findRecentArticles(ctx context.Context, tag, author, favoritedBy *string, p page, current *User) ([]*articleData, int64, error) {
	ids, count, err := a.recentArticles(ctx, tag, author, favoritedBy, p)
	if err != nil || len(ids) == 0 {
		return nil, count, err
	}
	rows, err := a.articlesIn(ctx, ids)
	if err != nil {
		return nil, 0, err
	}
	list := groupArticles(rows)
	return list, count, a.fillMany(ctx, list, current)
}

func (a *App) findUserFeed(ctx context.Context, user *User, p page) ([]*articleData, int64, error) {
	followed, err := a.q.FollowedUsers(ctx, user.ID)
	if err != nil || len(followed) == 0 {
		return nil, 0, err
	}
	authors := make([]*string, len(followed))
	for i := range followed {
		authors[i] = &followed[i]
	}
	rows, count, err := a.feedRows(ctx, authors, p)
	if err != nil {
		return nil, 0, err
	}
	list := groupArticles(rows)
	return list, count, a.fillMany(ctx, list, user)
}

func (a *App) allTags(ctx context.Context) ([]string, error) {
	tags, err := a.q.AllTags(ctx)
	if tags == nil {
		tags = []string{}
	}
	return tags, err
}

func commentOf(id string, body *string, createdAt int64, userID, username, bio, image *string) *commentData {
	return &commentData{id: id, body: body, createdAt: createdAt,
		profile: profileData{id: userID, username: username, bio: bio, image: image}}
}

func (a *App) findCommentByID(ctx context.Context, id string, user *User) (*commentData, error) {
	r, err := a.q.CommentByID(ctx, id)
	if noRows(err) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	c := commentOf(r.CommentID, r.CommentBody, r.CommentCreatedAt, r.UserID, r.UserUsername, r.UserBio, r.UserImage)
	if c.profile.id != nil {
		if c.profile.following, err = a.isFollowing(ctx, user.ID, *c.profile.id); err != nil {
			return nil, err
		}
	}
	return c, nil
}

func (a *App) findCommentsByArticle(ctx context.Context, articleID string, user *User) ([]commentJSON, error) {
	rows, err := a.q.CommentsByArticle(ctx, &articleID)
	if err != nil {
		return nil, err
	}
	list := make([]*commentData, 0, len(rows))
	authors := make([]*string, 0, len(rows))
	for _, r := range rows {
		list = append(list, commentOf(r.CommentID, r.CommentBody, r.CommentCreatedAt, r.UserID, r.UserUsername, r.UserBio, r.UserImage))
		authors = append(authors, r.UserID)
	}
	if len(list) > 0 && user != nil {
		following, err := a.followingAuthors(ctx, user.ID, authors)
		if err != nil {
			return nil, err
		}
		for _, c := range list {
			if c.profile.id != nil && following[*c.profile.id] {
				c.profile.following = true
			}
		}
	}
	out := make([]commentJSON, 0, len(list))
	for _, c := range list {
		out = append(out, c.json())
	}
	return out, nil
}
