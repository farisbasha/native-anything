package main

import (
	"context"
	"database/sql"
	"errors"
	"time"

	"github.com/google/uuid"
	"golang.org/x/crypto/bcrypt"

	"realworld-go-port/src/store"
)

// The write side (the original's application services, entities and repositories).

const defaultImage = "https://static.productionready.io/images/smiley-cyrus.jpg"

var errNullPointer = errors.New("NullPointerException")

// bcryptInput is what Spring Security 5.6's BCrypt reads of a password: at most 72 bytes (the rest is ignored).
// golang.org/x/crypto/bcrypt refuses longer input instead, so the port cuts it first.
func bcryptInput(raw string) []byte {
	b := []byte(raw)
	if len(b) > 72 {
		b = b[:72]
	}
	return b
}

func (a *App) createUser(ctx context.Context, email, username, password string) (*User, error) {
	hash, err := bcrypt.GenerateFromPassword(bcryptInput(password), 10)
	if err != nil {
		return nil, err
	}
	h, bio, image := string(hash), "", defaultImage
	u := &User{ID: uuid.NewString(), Email: &email, Username: &username, Password: &h, Bio: &bio, Image: &image}
	err = a.q.InsertUser(ctx, store.InsertUserParams{ID: u.ID, Username: u.Username, Email: u.Email, Password: u.Password, Bio: u.Bio, Image: u.Image})
	return u, err
}

func passwordMatches(raw string, stored *string) bool {
	if !looksLikeBcrypt(stored) {
		return false
	}
	return bcrypt.CompareHashAndPassword([]byte(*stored), bcryptInput(raw)) == nil
}

// applyUserUpdate is User.update: empty or null values are ignored. The password is stored as sent: the original
// never encodes it on this path.
func applyUserUpdate(u *User, email, username, password, bio, image *string) {
	if !isEmpty(email) {
		u.Email = email
	}
	if !isEmpty(username) {
		u.Username = username
	}
	if !isEmpty(password) {
		u.Password = password
	}
	if !isEmpty(bio) {
		u.Bio = bio
	}
	if !isEmpty(image) {
		u.Image = image
	}
}

func (a *App) findRelation(ctx context.Context, userID, targetID string) (bool, error) {
	_, err := a.q.FindRelation(ctx, store.FindRelationParams{UserID: userID, FollowID: targetID})
	if noRows(err) {
		return false, nil
	}
	return err == nil, err
}

func (a *App) saveRelation(ctx context.Context, userID, targetID string) error {
	found, err := a.findRelation(ctx, userID, targetID)
	if err != nil || found {
		return err
	}
	return a.q.InsertRelation(ctx, store.InsertRelationParams{UserID: userID, FollowID: targetID})
}

func (a *App) articleBySlug(ctx context.Context, slug string) (*store.ArticleBySlugRow, error) {
	r, err := a.q.ArticleBySlug(ctx, &slug)
	if noRows(err) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &r, nil
}

func (a *App) slugTaken(ctx context.Context, title string) (bool, error) {
	r, err := a.articleBySlug(ctx, toSlug(title))
	return r != nil, err
}

// createArticle is ArticleCommandService.createArticle + MyBatisArticleRepository.save: the tags are inserted first,
// in HashSet order, then the article, in one transaction. A null tag list is `new HashSet<>(null)`: a 500.
func (a *App) createArticle(ctx context.Context, title, description, body string, tagList []*string, tagsSent bool, userID string) (string, error) {
	if !tagsSent || tagList == nil {
		return "", errNullPointer
	}
	tags := javaHashSetOrder(tagList)
	id := uuid.NewString()
	now := time.Now().UnixMilli()
	slug := toSlug(title)
	err := a.inTx(ctx, func(q *store.Queries, _ *sql.Tx) error {
		for _, name := range tags {
			if name == nil {
				// tags.name is NOT NULL: the insert fails and the transaction rolls back
				return errNullPointer
			}
			tagID := ""
			found, err := q.TagByName(ctx, *name)
			switch {
			case err == nil:
				tagID = found.ID
			case noRows(err):
				tagID = uuid.NewString()
				if err := q.InsertTag(ctx, store.InsertTagParams{ID: tagID, Name: *name}); err != nil {
					return err
				}
			default:
				return err
			}
			if err := q.InsertArticleTag(ctx, store.InsertArticleTagParams{ArticleID: id, TagID: tagID}); err != nil {
				return err
			}
		}
		return q.InsertArticle(ctx, store.InsertArticleParams{ID: id, Slug: &slug, Title: &title, Description: &description,
			Body: &body, UserID: &userID, CreatedAt: now, UpdatedAt: now})
	})
	return id, err
}

// updateArticle is Article.update + ArticleMapper.update, which never writes updated_at.
func (a *App) updateArticle(ctx context.Context, art *store.ArticleBySlugRow, title, description, body *string) error {
	if !isEmpty(title) {
		slug := toSlug(*title)
		art.Title, art.Slug = title, &slug
	}
	if !isEmpty(description) {
		art.Description = description
	}
	if !isEmpty(body) {
		art.Body = body
	}
	return a.q.UpdateArticle(ctx, store.UpdateArticleParams{Title: art.Title, Slug: art.Slug, Description: art.Description, Body: art.Body, ID: art.ID})
}

func (a *App) saveFavorite(ctx context.Context, articleID, userID string) error {
	_, err := a.q.FindFavorite(ctx, store.FindFavoriteParams{ArticleID: articleID, UserID: userID})
	if err == nil {
		return nil
	}
	if !noRows(err) {
		return err
	}
	return a.q.InsertFavorite(ctx, store.InsertFavoriteParams{ArticleID: articleID, UserID: userID})
}

func (a *App) createComment(ctx context.Context, body, userID, articleID string) (string, error) {
	id := uuid.NewString()
	now := time.Now().UnixMilli()
	err := a.q.InsertComment(ctx, store.InsertCommentParams{ID: id, Body: &body, UserID: &userID, ArticleID: &articleID, CreatedAt: now, UpdatedAt: now})
	return id, err
}

func (a *App) findComment(ctx context.Context, articleID, id string) (*store.FindCommentRow, error) {
	r, err := a.q.FindComment(ctx, store.FindCommentParams{ID: id, ArticleID: &articleID})
	if noRows(err) {
		return nil, nil
	}
	if err != nil {
		return nil, err
	}
	return &r, nil
}
