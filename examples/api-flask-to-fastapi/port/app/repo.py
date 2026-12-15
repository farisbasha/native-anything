"""Queries shared by the routes, including the original's behaviour that looks like a bug but is the contract."""
from sqlalchemy import and_, delete, func, insert, select
from sqlalchemy.engine import Connection

from .auth import Viewer
from .db import article, comment, favoritor_assoc, followers_assoc, tag_assoc, tags, userprofile, users
from .schemas import ArticleOut, CommentOut, ProfileOut, UserOut, iso


def profile_of(conn: Connection, user_id: int) -> int:
    row = conn.execute(select(userprofile.c.id).where(userprofile.c.user_id == user_id)).first()
    return row[0]


def is_following(conn: Connection, me: int, other: int) -> bool:
    n = conn.execute(
        select(func.count()).select_from(followers_assoc).where(and_(followers_assoc.c.follower == me, followers_assoc.c.followed_by == other))
    ).scalar_one()
    return bool(n)


def profile_out(conn: Connection, user: dict, viewer: Viewer | None) -> ProfileOut:
    following = False
    if viewer is not None:
        following = is_following(conn, viewer.profile_id, profile_of(conn, user["id"]))
    return ProfileOut(username=user["username"], email=user["email"], bio=user["bio"], image=user["image"], following=following)


def user_out(user: dict, token: str) -> UserOut:
    return UserOut(
        username=user["username"], email=user["email"], bio=user["bio"], image=user["image"], token=token,
        createdAt=iso(user["created_at"]), updatedAt=iso(user["updated_at"]),
    )


def favorite_count_of(conn: Connection, profile_id: int) -> int:
    """How many articles this profile has favorited (rows of the join article x favoriters x profile)."""
    return conn.execute(
        select(func.count()).select_from(
            article.join(favoritor_assoc, article.c.id == favoritor_assoc.c.favorited_article).join(
                userprofile, userprofile.c.id == favoritor_assoc.c.favoriter)
        ).where(userprofile.c.id == profile_id)
    ).scalar_one()


def article_out(conn: Connection, row: dict, viewer: Viewer | None) -> ArticleOut:
    author_user = dict(conn.execute(
        select(users).join(userprofile, userprofile.c.user_id == users.c.id).where(userprofile.c.id == row["author_id"])
    ).mappings().first())
    tag_names = [r[0] for r in conn.execute(
        select(tags.c.tagname).select_from(tag_assoc).join(tags, tags.c.id == tag_assoc.c.tag).where(tag_assoc.c.article == row["id"])
    )]
    count = conn.execute(select(func.count()).select_from(favoritor_assoc).where(favoritor_assoc.c.favorited_article == row["id"])).scalar_one()
    # Article.favorited counts every article the viewer favorited, not this one, and tests == 1.
    favorited = viewer is not None and favorite_count_of(conn, viewer.profile_id) == 1
    return ArticleOut(
        slug=row["slug"], title=row["title"], description=row["description"], body=row["body"],
        createdAt=iso(row["createdAt"]), updatedAt=iso(row["updatedAt"]),
        author=profile_out(conn, author_user, viewer), tagList=tag_names, favoritesCount=count, favorited=favorited,
    )


def comment_out(conn: Connection, row: dict, viewer: Viewer | None) -> CommentOut:
    author_user = dict(conn.execute(
        select(users).join(userprofile, userprofile.c.user_id == users.c.id).where(userprofile.c.id == row["author_id"])
    ).mappings().first())
    return CommentOut(
        id=row["id"], body=row["body"], createdAt=iso(row["createdAt"]), updatedAt=iso(row["updatedAt"]),
        author=profile_out(conn, author_user, viewer),
    )


def article_by_slug(conn: Connection, slug: str) -> dict | None:
    row = conn.execute(select(article).where(article.c.slug == slug)).mappings().first()
    return dict(row) if row else None
