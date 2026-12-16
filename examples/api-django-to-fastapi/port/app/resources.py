"""Output shapes. Django: `ProfileSchema`, `UserMineSchema`, `ArticleOutSchema`, `ArticleListOutSchema`, `CommentOutSchema`."""

from dataclasses import dataclass
from typing import Any

from psycopg import Connection

from . import db


def profile_out(u: dict[str, Any], following: bool) -> dict[str, Any]:
    """`bio` and `image` print `null` for an empty value."""
    return {"username": u["username"], "following": following, "bio": u["bio"] or None, "image": u["image"] or None}


def user_out(u: dict[str, Any], token: str) -> dict[str, Any]:
    return {
        "username": u["username"],
        "email": u["email"],
        "bio": u["bio"] or None,
        "image": u["image"] or None,
        "token": token,
    }


def article_query(viewer_id: int | None) -> tuple[str, list[Any]]:
    """`Article.objects.with_favorites(user)`: the row plus `num_favorites` and `is_favorite`, one query."""
    favorite = (
        "exists (select 1 from articles_article_favorites f where f.article_id = a.id and f.user_id = %s)"
        if viewer_id is not None
        else "false"
    )
    sql = (
        "select a.*, (select count(*) from articles_article_favorites f where f.article_id = a.id)::int as num_favorites,"
        f" {favorite} as is_favorite from articles_article a"
    )
    return sql, ([viewer_id] if viewer_id is not None else [])


@dataclass
class ArticleSource:
    row: dict[str, Any]
    # the slug to print when it is not the stored one (a save recomputes it in memory)
    slug: str | None = None
    updated: Any = None


def articles_out(conn: Connection, sources: list[ArticleSource], viewer_id: int | None, listing: bool) -> list[dict[str, Any]]:
    """`ArticleOutSchema` (or `ArticleListOutSchema`, without `body`); authors, tags and `following` in three queries."""
    if not sources:
        return []
    article_ids = [s.row["id"] for s in sources]
    author_ids = list({s.row["author_id"] for s in sources})
    authors = {u["id"]: u for u in db.rows(conn, "select * from accounts_user where id = any(%s)", (author_ids,))}
    tags: dict[int, list[str]] = {}
    for t in db.rows(
        conn,
        "select at.article_id, t.name from articles_article_tags at join articles_tag t on t.id = at.tag_id"
        " where at.article_id = any(%s)",
        (article_ids,),
    ):
        tags.setdefault(t["article_id"], []).append(t["name"])
    followed: set[int] = set()
    if viewer_id is not None:
        for r in db.rows(
            conn,
            "select from_user_id from accounts_user_followers where to_user_id = %s and from_user_id = any(%s)",
            (viewer_id, author_ids),
        ):
            followed.add(r["from_user_id"])
    out = []
    for s in sources:
        a = s.row
        item: dict[str, Any] = {
            "slug": s.slug if s.slug is not None else a["slug"],
            "title": a["title"],
            "description": a["summary"],
        }
        if not listing:
            item["body"] = a["content"]
        item.update(
            {
                "createdAt": db.iso(a["created"]),
                "updatedAt": db.iso(s.updated if s.updated is not None else a["updated"]),
                "favorited": a["is_favorite"],
                "favoritesCount": a["num_favorites"],
                "author": profile_out(authors[a["author_id"]], a["author_id"] in followed),
                "tagList": sorted(tags.get(a["id"], [])),
            }
        )
        out.append(item)
    return out


def comment_out(c: dict[str, Any], author: dict[str, Any], following: bool) -> dict[str, Any]:
    return {
        "id": c["id"],
        "body": c["content"],
        "createdAt": db.iso(c["created"]),
        "updatedAt": db.iso(c["updated"]),
        "author": profile_out(author, following),
    }
