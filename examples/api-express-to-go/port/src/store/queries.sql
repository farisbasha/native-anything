-- The fixed statements the original's Sequelize models send, with their SQL text (taken from a statement log of the
-- original, port log entry 2) and the inlined ids turned into parameters. sqlc generates queries.sql.go from this file.
-- Statements whose text depends on JS values (where literals, LIMIT/OFFSET, changed columns) are built in ../sqlx.go.

-- name: UserByID :one
SELECT "id", "email", "username", "bio", "image", "password", "createdAt", "updatedAt" FROM "Users" AS "User" WHERE "User"."id" = $1;

-- user.hasFollower(other)
-- name: HasFollower :one
SELECT count(*) FROM "Users" AS "User" INNER JOIN "Followers" AS "Followers" ON "User"."id" = "Followers"."followerId" AND "Followers"."userId" = $1 WHERE "User"."id" = sqlc.arg(follower_id);

-- user.countFollowers()
-- name: CountFollowers :one
SELECT COUNT("User"."id") AS "count" FROM "Users" AS "User" INNER JOIN "Followers" AS "Followers" ON "User"."id" = "Followers"."followerId" AND "Followers"."userId" = $1;

-- user.getFollowing(): the users this user follows
-- name: FollowingOf :many
SELECT "User"."id" FROM "Users" AS "User" INNER JOIN "Followers" AS "Followers" ON "User"."id" = "Followers"."userId" AND "Followers"."followerId" = $1;

-- name: FollowExists :one
SELECT count(*) FROM "Followers" AS "Followers" WHERE "Followers"."userId" = $1 AND "Followers"."followerId" = $2;

-- name: InsertFollow :exec
INSERT INTO "Followers" ("userId","followerId") VALUES ($1,$2);

-- name: DeleteFollow :exec
DELETE FROM "Followers" WHERE "userId" = $1 AND "followerId" = $2;

-- article.hasUser(user)
-- name: HasFavorite :one
SELECT count(*) FROM "Users" AS "User" INNER JOIN "Favorites" AS "Favorites" ON "User"."id" = "Favorites"."userId" AND "Favorites"."articleId" = $1 WHERE "User"."id" = sqlc.arg(user_id);

-- article.countUsers()
-- name: CountFavorites :one
SELECT COUNT("User"."id") AS "count" FROM "Users" AS "User" INNER JOIN "Favorites" AS "Favorites" ON "User"."id" = "Favorites"."userId" AND "Favorites"."articleId" = $1;

-- user.countFavorites()
-- name: CountFavoritesOfUser :one
SELECT COUNT("Article"."id") AS "count" FROM "Articles" AS "Article" INNER JOIN "Favorites" AS "Favorites" ON "Article"."id" = "Favorites"."articleId" AND "Favorites"."userId" = $1;

-- name: FavoriteExists :one
SELECT count(*) FROM "Favorites" AS "Favorites" WHERE "Favorites"."articleId" = $1 AND "Favorites"."userId" = $2;

-- name: InsertFavorite :exec
INSERT INTO "Favorites" ("articleId","userId") VALUES ($1,$2);

-- name: DeleteFavorite :exec
DELETE FROM "Favorites" WHERE "articleId" = $1 AND "userId" = $2;

-- article.getTagList(): no ORDER BY, the order Postgres returns
-- name: ArticleTags :many
SELECT "Tag"."name" FROM "Tags" AS "Tag" INNER JOIN "TagList" AS "TagList" ON "Tag"."name" = "TagList"."tagName" AND "TagList"."articleId" = $1;

-- Tag.findByPk(name)
-- name: TagExists :one
SELECT count(*) FROM "Tags" AS "Tag" WHERE "Tag"."name" = $1;

-- name: InsertTag :exec
INSERT INTO "Tags" ("name") VALUES ($1);

-- name: TagLinkExists :one
SELECT count(*) FROM "TagList" AS "TagList" WHERE "TagList"."articleId" = $1 AND "TagList"."tagName" = $2;

-- name: InsertTagLink :exec
INSERT INTO "TagList" ("articleId","tagName") VALUES ($1,$2);

-- article.setAuthor(user)
-- name: SetArticleAuthor :exec
UPDATE "Articles" SET "userId"=$1,"updatedAt"=$2 WHERE "id" = $3;

-- name: DeleteArticle :exec
DELETE FROM "Articles" WHERE "id" = $1;

-- article.getComments({ include: author }): no ORDER BY
-- name: CommentsOfArticle :many
SELECT "Comment"."id", "Comment"."body", "Comment"."createdAt", "Comment"."updatedAt", "Comment"."userId", "author"."id" AS "author_id", "author"."username" AS "author_username", "author"."bio" AS "author_bio", "author"."image" AS "author_image" FROM "Comments" AS "Comment" LEFT OUTER JOIN "Users" AS "author" ON "Comment"."userId" = "author"."id" WHERE "Comment"."articleId" = $1;

-- name: DeleteComment :exec
DELETE FROM "Comments" WHERE "id" = $1;

-- Tag.findAll()
-- name: AllTags :many
SELECT "name" FROM "Tags" AS "Tag";
