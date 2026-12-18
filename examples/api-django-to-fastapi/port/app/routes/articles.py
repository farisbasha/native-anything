"""Django: apps/articles/api.py. Feed, list, create, read, update, delete, favorites, tags."""

from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, Request
from fastapi.responses import Response
from psycopg import Connection
from psycopg import errors as pgerrors

from .. import db, effects
from ..deps import body, optional, required
from ..errors import forbidden, json_response, no_content, not_found, server_error
from ..resources import ArticleSource, article_query, articles_out
from ..schemas import EMPTY, ArticleCreate, ArticlePartialUpdate
from ..security import Auth
from ..slug import slugify, suffix
from .users import unique_field

router = APIRouter()


def slug_for(conn: Connection, title: str, article_id: int | None) -> str:
    """`Article.save()`: the slug is recomputed from the title on every save; a taken one gets `-` and 8 hex characters."""
    slug = slugify(title)
    if article_id is None:
        taken = db.one(conn, "select id from articles_article where slug = %s", (slug,))
    else:
        taken = db.one(conn, "select id from articles_article where slug = %s and id <> %s", (slug, article_id))
    return f"{slug}-{suffix()}" if taken else slug


def tag_ids(conn: Connection, names: list[str]) -> list[int]:
    """`Tag.objects.get_or_create(name=name)`: one autocommit select, then an insert, per tag, outside any transaction."""
    ids: list[int] = []
    for name in names:
        found = db.one(conn, "select id from articles_tag where name = %s", (name,))
        if found:
            ids.append(found["id"])
            continue
        try:
            row = db.one(conn, "insert into articles_tag (name) values (%s) returning id", (name,))
        except pgerrors.IntegrityError:
            row = db.one(conn, "select id from articles_tag where name = %s", (name,))
        assert row is not None
        ids.append(row["id"])
    return ids


def set_tags(conn: Connection, article_id: int, ids: list[int]) -> None:
    conn.execute("delete from articles_article_tags where article_id = %s", (article_id,))
    unique = list(dict.fromkeys(ids))
    for tag_id in unique:
        conn.execute("insert into articles_article_tags (article_id, tag_id) values (%s, %s)", (article_id, tag_id))


def window(offset: int, limit: int) -> tuple[int, int] | None:
    """`queryset[offset:offset + limit]`: a negative bound is an unhandled error (500), an empty slice runs no query."""
    stop = offset + limit
    if offset < 0 or stop < 0:
        raise server_error()
    if stop <= offset:
        return None
    return offset, limit


def article_by(conn: Connection, viewer_id: int | None, where: str, params: list[Any]) -> dict[str, Any] | None:
    sql, base = article_query(viewer_id)
    return db.one(conn, f"{sql} where {where}", [*base, *params])


def article_response(conn: Connection, row: dict[str, Any], viewer_id: int | None, status: int = 200) -> Response:
    return json_response({"article": articles_out(conn, [ArticleSource(row)], viewer_id, False)[0]}, status)


@router.post("/articles/{slug}/favorite")
def favorite(slug: str, auth: Auth = Depends(required)) -> Response:
    me = auth.user
    assert me is not None
    with db.connection() as conn:
        a = article_by(conn, me["id"], "a.slug = %s", [slug])
        if a is None:
            raise not_found("article")
        # `return 409, {...}` from a route that lists only 200 and 404 is an unhandled error in Ninja (500)
        if db.one(
            conn, "select 1 from articles_article_favorites where article_id = %s and user_id = %s", (a["id"], me["id"])
        ):
            raise server_error()
        conn.execute("insert into articles_article_favorites (article_id, user_id) values (%s, %s)", (a["id"], me["id"]))
        fresh = article_by(conn, me["id"], "a.id = %s", [a["id"]])
        assert fresh is not None
        return article_response(conn, fresh, me["id"])


@router.delete("/articles/{slug}/favorite")
def unfavorite(slug: str, auth: Auth = Depends(required)) -> Response:
    me = auth.user
    assert me is not None
    with db.connection() as conn:
        a = article_by(conn, me["id"], "a.slug = %s", [slug])
        if a is None:
            raise not_found("article")
        removed = conn.execute(
            "delete from articles_article_favorites where article_id = %s and user_id = %s", (a["id"], me["id"])
        ).rowcount
        if not removed:
            raise not_found("article")
        fresh = article_by(conn, me["id"], "a.id = %s", [a["id"]])
        assert fresh is not None
        return article_response(conn, fresh, me["id"])


@router.get("/articles/feed")
def feed(limit: int = 20, offset: int = 0, auth: Auth = Depends(required)) -> Response:
    me = auth.user
    assert me is not None
    with db.connection() as conn:
        win = window(offset, limit)
        followed = "select from_user_id from accounts_user_followers where to_user_id = %s"
        total = db.one(
            conn, f"select count(*) as n from articles_article a where a.author_id in ({followed})", (me["id"],)
        )
        rows: list[dict[str, Any]] = []
        if win is not None:
            sql, base = article_query(me["id"])
            rows = db.rows(
                conn,
                f"{sql} where a.author_id in ({followed}) order by a.created desc, a.id desc limit %s offset %s",
                [*base, me["id"], win[1], win[0]],
            )
        assert total is not None
        return json_response(
            {
                "articlesCount": total["n"],
                "articles": articles_out(conn, [ArticleSource(r) for r in rows], me["id"], True),
            }
        )


@router.api_route("/articles/feed", methods=["PUT", "DELETE"], include_in_schema=False)
def feed_shadow() -> Response:
    """Django resolves the URL to one pattern per path, in router order: `/articles/feed` is taken by the feed route
    before `/articles/{slug}` is tried, so a PUT or DELETE on it is a 405, not an update or delete of the slug `feed`."""
    from ..errors import html_response

    return html_response("Method not allowed", 405, {"Allow": "GET"})


@router.get("/articles")
def list_articles(
    request: Request,
    tag: str | None = None,
    author: str | None = None,
    favorited: str | None = None,
    limit: int = 20,
    offset: int = 0,
) -> Response:
    # `list_articles` has no `auth=`: it never reads the token, so `favorited` and `following` are always false.
    # It reads Django's lazy `request.user` instead, which loads the session: SessionMiddleware then adds
    # `Vary: Cookie` to whatever the view answers (a 500 too), not to Ninja's 422. Rule headers.03.
    request.state.session_accessed = True
    where: list[str] = []
    params: list[Any] = []
    # an empty value is no filter, as in `queryset.filter(...) if tag else queryset`
    if tag:
        where.append(
            "exists (select 1 from articles_article_tags at join articles_tag t on t.id = at.tag_id"
            " where at.article_id = a.id and t.name = %s)"
        )
        params.append(tag)
    if author:
        where.append("exists (select 1 from accounts_user u where u.id = a.author_id and u.username = %s)")
        params.append(author)
    if favorited:
        where.append(
            "exists (select 1 from articles_article_favorites f join accounts_user u on u.id = f.user_id"
            " where f.article_id = a.id and u.username = %s)"
        )
        params.append(favorited)
    clause = f" where {' and '.join(where)}" if where else ""
    with db.connection() as conn:
        win = window(offset, limit)
        total = db.one(conn, f"select count(*) as n from articles_article a{clause}", params)
        rows: list[dict[str, Any]] = []
        if win is not None:
            sql, base = article_query(None)
            rows = db.rows(
                conn,
                f"{sql}{clause} order by a.created desc, a.id desc limit %s offset %s",
                [*base, *params, win[1], win[0]],
            )
        assert total is not None
        return json_response(
            {"articles": articles_out(conn, [ArticleSource(r) for r in rows], None, True), "articlesCount": total["n"]}
        )


@router.post("/articles")
def create_article(auth: Auth = Depends(required), data: ArticleCreate = Depends(body(ArticleCreate))) -> Response:
    me = auth.user
    assert me is not None
    art = data.article
    with db.connection() as conn:
        # tags are created before, and outside, the article transaction: a failed insert leaves them behind
        ids = tag_ids(conn, art.tags) if art.tags != EMPTY else []
        try:
            with conn.transaction():
                slug = slug_for(conn, art.title, None)
                now = datetime.now(timezone.utc)
                row = db.one(
                    conn,
                    "insert into articles_article (author_id, title, summary, content, created, updated, slug)"
                    " values (%s, %s, %s, %s, %s, %s, %s) returning *",
                    (me["id"], art.title, art.summary, art.content, now, now, slug),
                )
                assert row is not None
                if ids:
                    set_tags(conn, row["id"], ids)
        except pgerrors.IntegrityError as err:
            field = unique_field(err) or "title"
            return json_response({"errors": {("title" if field == "slug" else field): ["has already been taken"]}}, 409)
        fresh = article_by(conn, me["id"], "a.id = %s", [row["id"]])
        assert fresh is not None
        effects.article_published(fresh, me)
        return article_response(conn, fresh, me["id"], 201)


@router.get("/articles/{slug}")
def retrieve(slug: str, auth: Auth = Depends(optional)) -> Response:
    viewer = auth.user["id"] if auth.user else None
    with db.connection() as conn:
        a = article_by(conn, viewer, "a.slug = %s", [slug])
        if a is None:
            raise not_found("article")
        return article_response(conn, a, viewer)


@router.delete("/articles/{slug}")
def destroy(slug: str, auth: Auth = Depends(required)) -> Response:
    me = auth.user
    assert me is not None
    with db.connection() as conn:
        a = db.one(conn, "select * from articles_article where slug = %s", (slug,))
        if a is None:
            raise not_found("article")
        if a["author_id"] != me["id"]:
            raise forbidden()
        # Django's collector deletes the dependent rows itself (the FKs have no ON DELETE CASCADE), comments included
        with conn.transaction():
            conn.execute("delete from comments_comment where article_id = %s", (a["id"],))
            conn.execute("delete from articles_article_tags where article_id = %s", (a["id"],))
            conn.execute("delete from articles_article_favorites where article_id = %s", (a["id"],))
            conn.execute("delete from articles_article where id = %s", (a["id"],))
        return no_content()


@router.put("/articles/{slug}")
def update(
    slug: str, auth: Auth = Depends(required), data: ArticlePartialUpdate = Depends(body(ArticlePartialUpdate))
) -> Response:
    me = auth.user
    assert me is not None
    art = data.article
    with db.connection() as conn:
        a = article_by(conn, me["id"], "a.slug = %s", [slug])
        if a is None:
            raise not_found("article")
        if a["author_id"] != me["id"]:
            raise forbidden()
        given = art.model_fields_set
        ids = tag_ids(conn, art.tags) if "tags" in given else None
        title = art.title if "title" in given else a["title"]
        # save() recomputes the slug in memory every time, but writes it only when the title is updated.
        # A null title, description or body fails in the database (NOT NULL): an unhandled error (500).
        slug_now = slug_for(conn, "None" if title is None else title, a["id"])
        changes: dict[str, Any] = {}
        if "title" in given:
            changes.update({"title": art.title, "slug": slug_now})
        if "summary" in given:
            changes["summary"] = art.summary
        if "content" in given:
            changes["content"] = art.content
        now = datetime.now(timezone.utc)
        with conn.transaction():
            assignments = ", ".join([*(f"{k} = %s" for k in changes), "updated = %s"])
            conn.execute(
                f"update articles_article set {assignments} where id = %s", [*changes.values(), now, a["id"]]
            )
            if ids is not None:
                set_tags(conn, a["id"], ids)
        merged = {**a, **{k: v for k, v in changes.items() if k != "slug"}}
        return json_response(
            {"article": articles_out(conn, [ArticleSource(merged, slug=slug_now, updated=now)], me["id"], False)[0]}
        )


@router.get("/tags")
def list_tags() -> Response:
    with db.connection() as conn:
        return json_response({"tags": [r["name"] for r in db.rows(conn, "select name from articles_tag order by id")]})
