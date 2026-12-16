"""Django: apps/comments/api.py. List, create, delete (soft)."""

from datetime import datetime, timezone

from fastapi import APIRouter, Depends
from fastapi.responses import Response

from .. import db, effects
from ..deps import body, optional, required
from ..errors import forbidden, json_response, no_content, not_found
from ..resources import comment_out
from ..schemas import CommentCreate
from ..security import Auth

router = APIRouter()


def find_article(conn, slug: str) -> dict:
    a = db.one(conn, "select * from articles_article where slug = %s", (slug,))
    if a is None:
        raise not_found("article")
    return a


@router.get("/articles/{slug}/comments")
def list_comments(slug: str, auth: Auth = Depends(optional)) -> Response:
    with db.connection() as conn:
        article = find_article(conn, slug)
        rows = db.rows(
            conn,
            "select * from comments_comment where article_id = %s and deleted_at is null order by created desc, id desc",
            (article["id"],),
        )
        authors = {}
        if rows:
            authors = {
                u["id"]: u
                for u in db.rows(
                    conn, "select * from accounts_user where id = any(%s)", (list({c["author_id"] for c in rows}),)
                )
            }
        followed: set[int] = set()
        if auth.user and rows:
            for r in db.rows(
                conn,
                "select from_user_id from accounts_user_followers where to_user_id = %s and from_user_id = any(%s)",
                (auth.user["id"], list(authors)),
            ):
                followed.add(r["from_user_id"])
        return json_response({"comments": [comment_out(c, authors[c["author_id"]], c["author_id"] in followed) for c in rows]})


@router.post("/articles/{slug}/comments")
def create_comment(
    slug: str, auth: Auth = Depends(required), data: CommentCreate = Depends(body(CommentCreate))
) -> Response:
    me = auth.user
    assert me is not None
    with db.connection() as conn:
        article = find_article(conn, slug)
        now = datetime.now(timezone.utc)
        comment = db.one(
            conn,
            "insert into comments_comment (article_id, author_id, content, created, updated) values (%s, %s, %s, %s, %s)"
            " returning *",
            (article["id"], me["id"], data.comment.body, now, now),
        )
        assert comment is not None
        owner = db.one(conn, "select * from accounts_user where id = %s", (article["author_id"],))
        assert owner is not None
        effects.comment_posted(comment, article, owner, me)
        # the author does not follow themselves
        return json_response({"comment": comment_out(comment, me, False)}, 201)


@router.delete("/articles/{slug}/comments/{comment_id}")
def delete_comment(slug: str, comment_id: int, auth: Auth = Depends(required)) -> Response:
    me = auth.user
    assert me is not None
    with db.connection() as conn:
        find_article(conn, slug)
        # looked up by id only, not by article, through the manager that hides deleted comments
        comment = db.one(conn, "select * from comments_comment where id = %s and deleted_at is null", (comment_id,))
        if comment is None:
            raise not_found("comment")
        owner = db.one(conn, "select author_id from articles_article where id = %s", (comment["article_id"],))
        assert owner is not None
        if comment["author_id"] != me["id"] and owner["author_id"] != me["id"]:
            raise forbidden()
        # retention fixture: the row stays, `deleted_at` is stamped
        conn.execute("update comments_comment set deleted_at = %s where id = %s", (datetime.now(timezone.utc), comment["id"]))
        return no_content()
