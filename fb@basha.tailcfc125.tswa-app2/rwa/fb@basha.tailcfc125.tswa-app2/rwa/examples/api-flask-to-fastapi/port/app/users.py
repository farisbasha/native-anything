from fastapi import APIRouter, Depends, Request
from fastapi.responses import JSONResponse
from sqlalchemy import insert, select, update
from sqlalchemy.engine import Connection
from sqlalchemy.exc import IntegrityError

from .auth import Viewer, create_access_token, jwt_optional, jwt_required
from .common import body_bytes, check_password, hash_password
from .db import get_conn, userprofile, users, utcnow
from .errors import HtmlError, InvalidUsage
from .marsh import envelope, f_datetime, f_email, f_str, f_url, load, nested_self
from .repo import user_out
from .schemas import UserEnvelope

router = APIRouter()

USER_SPEC = {
    "username": ("username", f_str),
    "email": ("email", f_email),
    "password": ("password", f_str),
    "bio": ("bio", f_str),
    "image": ("image", f_url),
    "updatedAt": ("updated_at", f_datetime),
}


def load_user_body(request: Request, raw: bytes) -> dict:
    data = envelope(request, raw, "user")
    # UserSchema.make_user: some frontends send empty strings or null for these
    if not data.get("email", True):
        del data["email"]
    if not data.get("image", True):
        del data["image"]
    nested_self(data, "user")
    return load(data, USER_SPEC)


def respond(user: dict, token: str) -> JSONResponse:
    return JSONResponse(UserEnvelope(user=user_out(user, token)).model_dump())


@router.post("/api/users")
def register_user(request: Request, raw: bytes = Depends(body_bytes), conn: Connection = Depends(get_conn)):
    kw = load_user_body(request, raw)
    if not all(k in kw for k in ("username", "password", "email")):
        raise HtmlError(500)  # register_user(username, password, email, **kwargs) called without one of them
    password = kw.pop("password")
    now = utcnow()
    values = {"password": hash_password(password) if password else None, "created_at": now, "updated_at": kw.pop("updated_at", now), **kw}
    try:
        user_id = conn.execute(insert(users).values(**values)).inserted_primary_key[0]
        conn.commit()
        conn.execute(insert(userprofile).values(user_id=user_id))
        conn.commit()
    except IntegrityError:
        conn.rollback()
        raise InvalidUsage.user_already_registered()
    user = dict(conn.execute(select(users).where(users.c.id == user_id)).mappings().first())
    return respond(user, create_access_token(user_id))


@router.post("/api/users/login")
def login_user(
    request: Request, raw: bytes = Depends(body_bytes), conn: Connection = Depends(get_conn),
    _viewer: Viewer | None = Depends(jwt_optional),
):
    kw = load_user_body(request, raw)
    if "email" not in kw or "password" not in kw:
        raise HtmlError(500)
    row = conn.execute(select(users).where(users.c.email == kw["email"])).mappings().first()
    if row is not None and check_password(row["password"], kw["password"]):
        return respond(dict(row), create_access_token(row["id"], fresh=True))
    raise InvalidUsage.user_not_found()


@router.api_route("/api/user", methods=["GET", "HEAD"])
def get_user(request: Request, viewer: Viewer = Depends(jwt_required)):
    # the original echoes the token from the header: headers.environ['HTTP_AUTHORIZATION'].split('Token ')[1]
    parts = request.headers["authorization"].split("Token ")
    if len(parts) < 2:
        raise HtmlError(500)
    return respond(viewer.user, parts[1])


@router.put("/api/user")
def update_user(
    request: Request, raw: bytes = Depends(body_bytes), conn: Connection = Depends(get_conn),
    viewer: Viewer = Depends(jwt_required),
):
    kw = load_user_body(request, raw)
    password = kw.pop("password", None)
    if password:
        kw["password"] = hash_password(password)
    if "updated_at" in kw:
        kw["updated_at"] = viewer.user["created_at"]  # the original resets it to created_at
    if kw:
        conn.execute(update(users).where(users.c.id == viewer.user["id"]).values(**kw))
        conn.commit()  # a unique violation here is not handled by the original: 500
    user = dict(conn.execute(select(users).where(users.c.id == viewer.user["id"])).mappings().first())
    return respond(user, "")  # update_user never sets user.token, so the class default '' is dumped
