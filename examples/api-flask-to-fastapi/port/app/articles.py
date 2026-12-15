from fastapi import APIRouter, Depends, Request, Response
from fastapi.responses import JSONResponse
from sqlalchemy import and_, delete, exists, func, insert, literal, select, update
from sqlalchemy.engine import Connection
from sqlalchemy.exc import IntegrityError

from .auth import Viewer, jwt_optional, jwt_required
from .common import body_bytes
from .db import (article, comment, favoritor_assoc, get_conn, tag_assoc, tags, userprofile, users, utcnow)
from .errors import HtmlError, InvalidUsage
from .marsh import (MISSING, Invalid, envelope, f_datetime, f_int, f_str, f_str_list, load, nested_self, parse_json_body,
                    query_args)
from .repo import article_by_slug, article_out, comment_out
from .schemas import ArticleEnvelope, ArticlesOut, CommentEnvelope, CommentsOut, TagsOut
from .slug import slugify

router = APIRouter()

ARTICLE_SPEC = {
    "slug": ("slug", f_str),
    "title": ("title", f_str),
    "description": ("description", f_str),
    "createdAt": ("createdAt", f_datetime),
    "body": ("body", f_str),
    "tagList": ("tagList", f_str_list),
}
COMMENT_SPEC = {
    "createdAt": ("createdAt", f_datetime),
    "body": ("body", f_str),
    "id": ("id", f_int),
}


def load_envelope(request: Request, raw: bytes, key: str, spec: dict) -> dict:
    data = envelope(request, raw, key)
    nested_self(data, key)
    if "author" in data:
        nested_self(data, "author")  # Nested(ProfileSchema): null is a 422, anything else breaks the profile pre_load
    return load(data, spec)


def page_args(request: Request, raw: bytes) -> tuple[dict, int, int]:
    """use_kwargs({'limit': Int, 'offset': Int, ...}): query string first, then a JSON body."""
    args = query_args(request)
    body = parse_json_body(request, raw)
    if isinstance(body, dict):
        for k, v in body.items():
            args.setdefault(k, v)
    limit = f_int(args["limit"]) if "limit" in args else 20
    offset = f_int(args["offset"]) if "offset" in args else 0
    return args, limit, offset


def empty_html_200() -> Response:
    return Response(b"", status_code=200, media_type="text/html")


def article_or_404(conn: Connection, slug: str) -> dict:
    row = article_by_slug(conn, slug)
    if row is None:
        raise InvalidUsage.article_not_found()
    return row


def one(conn: Connection, row: dict, viewer: Viewer | None) -> JSONResponse:
    return JSONResponse(ArticleEnvelope(article=article_out(conn, row, viewer)).model_dump())


@router.api_route("/api/articles", methods=["GET", "HEAD"])
def get_articles(
    request: Request, raw: bytes = Depends(body_bytes), conn: Connection = Depends(get_conn),
    viewer: Viewer | None = Depends(jwt_optional),
):
    try:
        args, limit, offset = page_args(request, raw)
    except Invalid:
        raise HtmlError(422)
    tag, author, favorited = (args.get(k) for k in ("tag", "author", "favorited"))
    for v in (tag, author, favorited):
        if v is not None and not isinstance(v, str):
            raise HtmlError(422)
    if author and favorited:
        raise HtmlError(500)  # the original joins userprofile twice without an alias: a SQL error
    source = article
    if author:
        source = source.join(userprofile, userprofile.c.id == article.c.author_id).join(users, users.c.id == userprofile.c.user_id)
    if favorited:
        source = source.join(favoritor_assoc, article.c.id == favoritor_assoc.c.favorited_article).join(
            userprofile, userprofile.c.id == favoritor_assoc.c.favoriter)
    stmt = select(article).select_from(source)
    if tag:
        stmt = stmt.where(exists(
            select(literal(1)).select_from(tag_assoc).join(tags, tags.c.id == tag_assoc.c.tag)
            .where(and_(article.c.id == tag_assoc.c.article, tags.c.tagname == tag))
        ))
    if author:
        stmt = stmt.where(users.c.username == author)
    if favorited:
        # filters on `users`, which is not joined: it is a cross join, as in the original
        stmt = stmt.where(users.c.username == favorited)
    rows, seen = [], set()
    for r in conn.execute(stmt.offset(offset).limit(limit)).mappings():  # Query.all() de-duplicates entities
        if r["id"] not in seen:
            seen.add(r["id"])
            rows.append(dict(r))
    out = [article_out(conn, r, viewer) for r in rows]
    return JSONResponse(ArticlesOut(articles=out, articlesCount=len(out)).model_dump())


@router.api_route("/api/articles/feed", methods=["GET", "HEAD"])
def articles_feed(request: Request, raw: bytes = Depends(body_bytes), viewer: Viewer = Depends(jwt_required)):
    try:
        page_args(request, raw)
    except Invalid:
        raise HtmlError(422)
    # Article.query.join(current_user.profile.follows) joins a query object: the original raises on every call
    raise HtmlError(500)


@router.post("/api/articles")
def make_article(
    request: Request, raw: bytes = Depends(body_bytes), conn: Connection = Depends(get_conn),
    viewer: Viewer = Depends(jwt_required),
):
    kw = load_envelope(request, raw, "article", ARTICLE_SPEC)
    allowed = {"body", "title", "description", "tagList"}
    if not {"body", "title", "description"} <= kw.keys() or not kw.keys() <= allowed:
        raise HtmlError(500)  # make_article(body, title, description, tagList=None) got other arguments
    now = utcnow()
    try:
        article_id = conn.execute(insert(article).values(
            slug=slugify(kw["title"]), title=kw["title"], description=kw["description"], body=kw["body"],
            createdAt=now, updatedAt=now, author_id=viewer.profile_id,
        )).inserted_primary_key[0]
        linked: list[int] = []
        for name in kw.get("tagList") or []:
            tag_id = conn.execute(select(tags.c.id).where(tags.c.tagname == name)).scalar()
            if tag_id is None:
                tag_id = conn.execute(insert(tags).values(tagname=name)).inserted_primary_key[0]
            if tag_id not in linked:
                linked.append(tag_id)
                conn.execute(insert(tag_assoc).values(tag=tag_id, article=article_id))
        conn.commit()
    except IntegrityError:
        conn.rollback()
        raise HtmlError(500)  # duplicate slug: unhandled in the original
    return one(conn, dict(conn.execute(select(article).where(article.c.id == article_id)).mappings().first()), viewer)


@router.put("/api/articles/{slug}")
def update_article(
    slug: str, request: Request, raw: bytes = Depends(body_bytes), conn: Connection = Depends(get_conn),
    viewer: Viewer = Depends(jwt_required),
):
    kw = load_envelope(request, raw, "article", ARTICLE_SPEC)
    if "slug" in kw:
        raise HtmlError(500)  # update_article(slug, **kwargs) got slug twice
    row = conn.execute(select(article).where(article.c.slug == slug, article.c.author_id == viewer.profile_id)).mappings().first()
    if row is None:
        raise InvalidUsage.article_not_found()
    tag_list = kw.pop("tagList", None)
    if tag_list:
        raise HtmlError(500)  # assigning plain strings to the tagList relationship fails in the original
    values = {**kw, "updatedAt": utcnow()}
    try:
        if tag_list is not None:
            conn.execute(delete(tag_assoc).where(tag_assoc.c.article == row["id"]))
        conn.execute(update(article).where(article.c.id == row["id"]).values(**values))
        conn.commit()
    except IntegrityError:
        conn.rollback()
        raise HtmlError(500)
    return one(conn, dict(conn.execute(select(article).where(article.c.id == row["id"])).mappings().first()), viewer)


@router.delete("/api/articles/{slug}")
def delete_article(slug: str, conn: Connection = Depends(get_conn), viewer: Viewer = Depends(jwt_required)):
    row = conn.execute(select(article).where(article.c.slug == slug, article.c.author_id == viewer.profile_id)).mappings().first()
    if row is None:
        raise HtmlError(500)  # article.delete() on None
    has_comments = conn.execute(select(func.count()).select_from(comment).where(comment.c.article_id == row["id"])).scalar_one()
    if has_comments:
        raise HtmlError(500)  # the ORM tries to null comment.article_id (NOT NULL) and the delete fails
    conn.execute(delete(tag_assoc).where(tag_assoc.c.article == row["id"]))
    conn.execute(delete(favoritor_assoc).where(favoritor_assoc.c.favorited_article == row["id"]))
    conn.execute(delete(article).where(article.c.id == row["id"]))
    conn.commit()
    return empty_html_200()


@router.api_route("/api/articles/{slug}", methods=["GET", "HEAD"])
def get_article(slug: str, conn: Connection = Depends(get_conn), viewer: Viewer | None = Depends(jwt_optional)):
    return one(conn, article_or_404(conn, slug), viewer)


def _has_favorites(conn: Connection, profile_id: int) -> bool:
    """Article.is_favourite: a query on all articles cross-joined with the viewer's favorite rows. True if the
    viewer favorited anything at all, whatever the article."""
    return bool(conn.execute(select(func.count()).select_from(favoritor_assoc).where(favoritor_assoc.c.favoriter == profile_id)).scalar_one())


@router.post("/api/articles/{slug}/favorite")
def favorite_an_article(slug: str, conn: Connection = Depends(get_conn), viewer: Viewer = Depends(jwt_required)):
    row = article_or_404(conn, slug)
    if not _has_favorites(conn, viewer.profile_id):
        conn.execute(insert(favoritor_assoc).values(favoriter=viewer.profile_id, favorited_article=row["id"]))
    conn.commit()
    return one(conn, row, viewer)


@router.delete("/api/articles/{slug}/favorite")
def unfavorite_an_article(slug: str, conn: Connection = Depends(get_conn), viewer: Viewer = Depends(jwt_required)):
    row = article_or_404(conn, slug)
    if _has_favorites(conn, viewer.profile_id):
        removed = conn.execute(delete(favoritor_assoc).where(
            favoritor_assoc.c.favoriter == viewer.profile_id, favoritor_assoc.c.favorited_article == row["id"]))
        if removed.rowcount == 0:
            conn.rollback()
            raise HtmlError(500)  # removing a profile that is not a favoriter: the ORM's DELETE matches no row (StaleDataError)
    conn.commit()
    return one(conn, row, viewer)


@router.api_route("/api/tags", methods=["GET", "HEAD"])
def get_tags(conn: Connection = Depends(get_conn)):
    return JSONResponse(TagsOut(tags=[r[0] for r in conn.execute(select(tags.c.tagname))]).model_dump())


@router.api_route("/api/articles/{slug}/comments", methods=["GET", "HEAD"])
def get_comments(slug: str, conn: Connection = Depends(get_conn)):
    row = article_or_404(conn, slug)
    comments = conn.execute(select(comment).where(comment.c.article_id == row["id"])).mappings().all()
    # no jwt decorator on this view: current_user is None whatever the Authorization header says
    return JSONResponse(CommentsOut(comments=[comment_out(conn, dict(c), None) for c in comments]).model_dump())


@router.post("/api/articles/{slug}/comments")
def make_comment_on_article(
    slug: str, request: Request, raw: bytes = Depends(body_bytes), conn: Connection = Depends(get_conn),
    viewer: Viewer = Depends(jwt_required),
):
    kw = load_envelope(request, raw, "comment", COMMENT_SPEC)
    if "body" not in kw:
        raise HtmlError(500)
    row = article_or_404(conn, slug)
    now = utcnow()
    values = {"createdAt": now, "updatedAt": now, "author_id": viewer.profile_id, "article_id": row["id"], **kw}
    try:
        comment_id = conn.execute(insert(comment).values(**values)).inserted_primary_key[0]
        conn.commit()
    except IntegrityError:
        conn.rollback()
        raise HtmlError(500)
    created = dict(conn.execute(select(comment).where(comment.c.id == comment_id)).mappings().first())
    return JSONResponse(CommentEnvelope(comment=comment_out(conn, created, viewer)).model_dump())


@router.delete("/api/articles/{slug}/comments/{cid}")
def delete_comment_on_article(slug: str, cid: str, conn: Connection = Depends(get_conn), viewer: Viewer = Depends(jwt_required)):
    row = article_or_404(conn, slug)
    found = conn.execute(select(comment.c.id).where(
        comment.c.article_id == row["id"], comment.c.id == cid, comment.c.author_id == viewer.profile_id)).first()
    if found is None:
        raise HtmlError(500)  # comment.delete() on None
    conn.execute(delete(comment).where(comment.c.id == found[0]))
    conn.commit()
    return empty_html_200()
