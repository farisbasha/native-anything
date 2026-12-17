-- The static statements of the original's MyBatis mappers (src/main/resources/mapper/*.xml), one per method, with the
-- SQL kept as written there. sqlc turns them into typed Go methods (queries.sql.go). The dynamic ones (<where>,
-- <set>, <foreach>) are built in ../mapper.go, because sqlc cannot express MyBatis' rendering rules.

-- UserMapper.findById / findByUsername / findByEmail
-- name: UserByID :one
select id, username, email, password, bio, image from users where id = ?;
-- name: UserByUsername :one
select id, username, email, password, bio, image from users where username = ?;
-- name: UserByEmail :one
select id, username, email, password, bio, image from users where email = ?;

-- UserMapper.insert
-- name: InsertUser :exec
insert into users (id, username, email, password, bio, image) values(?, ?, ?, ?, ?, ?);

-- UserMapper.findRelation / saveRelation / deleteRelation
-- name: FindRelation :one
select F.user_id followUserId from follows F where F.user_id = ? and F.follow_id = ?;
-- name: InsertRelation :exec
insert into follows(user_id, follow_id) values (?, ?);
-- name: DeleteRelation :exec
delete from follows where user_id = ? and follow_id = ?;

-- ArticleMapper.findBySlug / findById (the write side)
-- name: ArticleBySlug :one
select id, user_id, slug, title, description, body from articles where slug = ?;
-- name: TagByName :one
select id, name from tags where name = ?;
-- name: InsertTag :exec
insert into tags (id, name) values (?, ?);
-- name: InsertArticleTag :exec
insert into article_tags (article_id, tag_id) values(?, ?);
-- name: InsertArticle :exec
insert into articles(id, slug, title, description, body, user_id, created_at, updated_at) values(?, ?, ?, ?, ?, ?, ?, ?);
-- ArticleMapper.update: updated_at is never written
-- name: UpdateArticle :exec
update articles set title = ?, slug = ?, description = ?, body = ? where id = ?;
-- name: DeleteArticle :exec
delete from articles where id = ?;

-- ArticleFavoriteMapper
-- name: FindFavorite :one
select 1 from article_favorites where article_id = ? and user_id = ?;
-- name: InsertFavorite :exec
insert into article_favorites (article_id, user_id) values (?, ?);
-- name: DeleteFavorite :exec
delete from article_favorites where article_id = ? and user_id = ?;

-- CommentMapper
-- name: InsertComment :exec
insert into comments(id, body, user_id, article_id, created_at, updated_at) values (?, ?, ?, ?, ?, ?);
-- name: FindComment :one
select id commentId, user_id commentUserId from comments where id = ? and article_id = ?;
-- name: DeleteComment :exec
delete from comments where id = ?;

-- UserReadService / UserRelationshipQueryService
-- name: ProfileByUsername :one
select id, username, email, password, bio, image from users where username = ?;
-- name: IsFollowing :one
select count(1) c from follows where user_id = ? and follow_id = ?;
-- name: FollowedUsers :many
select F.follow_id f from follows F where F.user_id = ?;

-- ArticleReadService.findById / findBySlug (selectArticleData)
-- name: ArticleDataByID :many
select
  A.id articleId, A.slug articleSlug, A.title articleTitle, A.description articleDescription, A.body articleBody,
  A.created_at articleCreatedAt, A.updated_at articleUpdatedAt, T.name tagName,
  U.id userId, U.username userUsername, U.bio userBio, U.image userImage
  from articles A
  left join article_tags AT on A.id = AT.article_id
  left join tags T on T.id = AT.tag_id
  left join users U on U.id = A.user_id
  where A.id = ?;
-- name: ArticleDataBySlug :many
select
  A.id articleId, A.slug articleSlug, A.title articleTitle, A.description articleDescription, A.body articleBody,
  A.created_at articleCreatedAt, A.updated_at articleUpdatedAt, T.name tagName,
  U.id userId, U.username userUsername, U.bio userBio, U.image userImage
  from articles A
  left join article_tags AT on A.id = AT.article_id
  left join tags T on T.id = AT.tag_id
  left join users U on U.id = A.user_id
  where A.slug = ?;

-- ArticleFavoritesReadService.isUserFavorite / articleFavoriteCount
-- name: IsUserFavorite :one
select count(1) c from article_favorites where user_id = ? and article_id = ?;
-- name: ArticleFavoriteCount :one
select count(1) c from article_favorites where article_id = ?;

-- TagReadService.all
-- name: AllTags :many
select name from tags;

-- CommentReadService.findById / findByArticleId
-- name: CommentByID :one
SELECT C.id commentId, C.body commentBody, C.created_at commentCreatedAt,
    C.article_id commentArticleId, U.id userId, U.username userUsername, U.bio userBio, U.image userImage
    from comments C left join users U on C.user_id = U.id
    where C.id = ?;
-- name: CommentsByArticle :many
SELECT C.id commentId, C.body commentBody, C.created_at commentCreatedAt,
    C.article_id commentArticleId, U.id userId, U.username userUsername, U.bio userBio, U.image userImage
    from comments C left join users U on C.user_id = U.id
    where C.article_id = ?;
