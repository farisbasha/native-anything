"""Django: apps/accounts/api.py. Register, login, current user, profile update, profiles, follow."""

import re
from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends
from fastapi.responses import Response
from psycopg import errors as pgerrors

from .. import db, effects
from ..deps import body, optional, required
from ..errors import Reply, errors, forbidden, json_response, not_found
from ..resources import profile_out, user_out
from ..schemas import EMPTY, UserCreate, UserLogin, UserPartialUpdate
from ..security import Auth, check_password, create_token, make_password

router = APIRouter()


def unique_field(err: Exception) -> str | None:
    """`clean_integrity_error`: the column named in the PostgreSQL `Key (col)=(...)` detail of a unique violation."""
    if not isinstance(err, pgerrors.UniqueViolation):
        return None
    m = re.match(r"^Key \(([^)]*)\)=", err.diag.message_detail or "")
    return m.group(1) if m else None


def find_profile(conn: Any, username: str) -> dict[str, Any]:
    u = db.one(conn, "select * from accounts_user where username = %s", (username,))
    if u is None:
        raise not_found("profile")
    return u


def is_follower(conn: Any, profile_id: int, user_id: int | None) -> bool:
    return user_id is not None and (
        db.one(
            conn,
            "select 1 from accounts_user_followers where from_user_id = %s and to_user_id = %s",
            (profile_id, user_id),
        )
        is not None
    )


@router.post("/users")
def register(data: UserCreate = Depends(body(UserCreate))) -> Response:
    u = data.user
    password = make_password(u.password)
    with db.connection() as conn:
        try:
            user = db.one(
                conn,
                "insert into accounts_user (password, last_login, is_superuser, is_staff, is_active, date_joined, email,"
                " username, bio, image) values (%s, null, false, false, true, %s, %s, %s, '', null) returning *",
                (password, datetime.now(timezone.utc), u.email, u.username),
            )
        except pgerrors.IntegrityError as err:
            return json_response({"errors": {unique_field(err) or "unknown": ["has already been taken"]}}, 409)
        assert user is not None
        return json_response({"user": user_out(user, create_token(conn, user))}, 201)


@router.post("/users/login")
def login(data: UserLogin = Depends(body(UserLogin))) -> Response:
    with db.connection() as conn:
        user = db.one(conn, "select * from accounts_user where email = %s", (data.user.email,))
        if user is None or not user["is_active"] or not check_password(data.user.password, user["password"]):
            return json_response({"errors": {"credentials": ["invalid"]}}, 401)
        return json_response({"user": user_out(user, create_token(conn, user))})


@router.get("/user")
def current_user(auth: Auth = Depends(required)) -> Response:
    with db.connection() as conn:
        assert auth.user is not None
        return json_response({"user": user_out(auth.user, create_token(conn, auth.user))})


@router.put("/user")
def update_user(auth: Auth = Depends(required), data: UserPartialUpdate = Depends(body(UserPartialUpdate))) -> Response:
    user = auth.user
    assert user is not None
    changes: dict[str, Any] = {}
    for word in ("email", "bio", "image", "username"):
        value = getattr(data.user, word)
        if value != EMPTY:
            changes[word] = value
    if data.user.password != EMPTY:
        changes["password"] = make_password(data.user.password)  # type: ignore[arg-type]
    with db.connection() as conn:
        saved = user
        if changes:
            # a taken email or username, or a value the column cannot hold, fails here: an unhandled error (500) in the original
            assignments = ", ".join(f"{k} = %s" for k in changes)
            saved = db.one(
                conn, f"update accounts_user set {assignments} where id = %s returning *", [*changes.values(), user["id"]]
            )
            assert saved is not None
        return json_response({"user": user_out(saved, create_token(conn, saved))})


@router.get("/profiles/{username}")
def get_profile(username: str, auth: Auth = Depends(optional)) -> Response:
    with db.connection() as conn:
        profile = find_profile(conn, username)
        following = is_follower(conn, profile["id"], auth.user["id"] if auth.user else None)
        return json_response({"profile": profile_out(profile, following)})


@router.post("/profiles/{username}/follow")
def follow(username: str, auth: Auth = Depends(required)) -> Response:
    me = auth.user
    assert me is not None
    with db.connection() as conn:
        profile = find_profile(conn, username)
        if profile["id"] == me["id"]:
            raise forbidden()
        if is_follower(conn, profile["id"], me["id"]):
            return json_response(None, 409)
        # the followed user declares the relation: `profile.followers.add(request.user)`
        conn.execute(
            "insert into accounts_user_followers (from_user_id, to_user_id) values (%s, %s)", (profile["id"], me["id"])
        )
        effects.author_followed(profile, me)
        return json_response({"profile": profile_out(profile, True)})


@router.delete("/profiles/{username}/follow")
def unfollow(username: str, auth: Auth = Depends(required)) -> Response:
    me = auth.user
    assert me is not None
    with db.connection() as conn:
        profile = find_profile(conn, username)
        if profile["id"] == me["id"]:
            raise forbidden()
        if not is_follower(conn, profile["id"], me["id"]):
            return json_response(None, 409)
        conn.execute(
            "delete from accounts_user_followers where from_user_id = %s and to_user_id = %s", (profile["id"], me["id"])
        )
        return json_response({"profile": profile_out(profile, False)})


__all__ = ["Reply", "errors", "router"]
