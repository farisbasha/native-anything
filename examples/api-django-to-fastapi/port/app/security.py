"""Passwords (Django PBKDF2), jwt-ninja tokens and sessions, and `TokenAuth`."""

import base64
import hashlib
import hmac
import secrets
import time
from dataclasses import dataclass
from datetime import datetime, timedelta, timezone
from typing import Any, Literal

import jwt
from fastapi import Request
from psycopg import Connection
from pydantic import BaseModel, ValidationError

from . import config, db
from .errors import Reply, server_error, unauthorized

ALPHABET = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
ALGORITHM = "pbkdf2_sha256"


def make_password(password: str, iterations: int = config.PBKDF2_ITERATIONS) -> str:
    """Django `make_password`: `pbkdf2_sha256$<iterations>$<22 character salt>$<base64 sha256>`."""
    salt = "".join(secrets.choice(ALPHABET) for _ in range(22))
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), iterations)
    return f"{ALGORITHM}${iterations}${salt}${base64.b64encode(digest).decode()}"


def check_password(password: str, encoded: str) -> bool:
    """Django `check_password`: the iteration count is read from the stored hash. Anything unknown never matches."""
    parts = encoded.split("$")
    if len(parts) != 4 or parts[0] != ALGORITHM or not parts[1].isdigit() or not parts[1].isascii():
        return False
    iterations = int(parts[1])
    if iterations <= 0:
        return False
    try:
        expected = base64.b64decode(parts[3], validate=True)
    except ValueError:
        return False
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), parts[2].encode(), iterations)
    return hmac.compare_digest(digest, expected)


def new_session_id() -> str:
    """jwt-ninja session id: `secrets.token_urlsafe(32)` (43 characters)."""
    return secrets.token_urlsafe(32)


class JWTPayload(BaseModel):
    """jwt-ninja `JWTPayload`"""

    type: Literal["access", "refresh"]
    exp: int
    jti: str | None = None
    user_id: int
    session_id: str


class ApiError(Exception):
    """jwt_ninja `APIError`: no exception handler covers it, so Django answers its HTML 500 page."""


def decode(token: str) -> JWTPayload:
    try:
        payload = jwt.decode(token, config.JWT_SECRET, algorithms=["HS256"], options={"require": ["exp"]})
    except jwt.ExpiredSignatureError:
        raise ApiError("expired_token") from None
    except jwt.InvalidTokenError:
        raise ApiError("invalid_token") from None
    try:
        return JWTPayload(**payload)
    except ValidationError:
        raise ApiError("invalid_token") from None


def create_token(conn: Connection, user: dict[str, Any]) -> str:
    """`create_jwt_token`: a `jwt_ninja_session` row per token, then the PyJWT access token."""
    session_id = new_session_id()
    now = datetime.now(timezone.utc)
    conn.execute(
        "insert into jwt_ninja_session (id, created_at, updated_at, expired_at, ip_address, data, user_id, user_agent)"
        " values (%s, %s, %s, %s, '127.0.0.1', '{}', %s, '')",
        (session_id, now, now, now + timedelta(seconds=config.JWT_SESSION_SECONDS), user["id"]),
    )
    claims = {
        "type": "access",
        "exp": int(time.time()) + config.JWT_ACCESS_SECONDS,
        "user_id": user["id"],
        "session_id": session_id,
    }
    return jwt.encode(claims, config.JWT_SECRET, algorithm="HS256")


def authenticate_token(conn: Connection, token: str) -> dict[str, Any]:
    payload = decode(token)
    session = db.one(
        conn,
        "select (expired_at is not null and expired_at < now()) as expired from jwt_ninja_session where id = %s",
        (payload.session_id,),
    )
    if session is None:
        raise ApiError("session_not_found")
    if session["expired"]:
        raise ApiError("session_expired")
    user = db.one(conn, "select * from accounts_user where id = %s and is_active", (payload.user_id,))
    if user is None:
        raise ApiError("invalid_user")
    return user


def token_auth(request: Request, conn: Connection, optional: bool) -> dict[str, Any] | None:
    """`TokenAuth.__call__`: `Token <t>` or `Bearer <t>` (case-sensitive), nothing else. Returns the user, None for an
    anonymous caller on an optional route; raises the 401 when a required route gets no usable header, and the HTML 500
    when the token is bad (`APIError` is not handled)."""
    header = request.headers.get("authorization")
    token: str | None = None
    if header:
        if header.startswith("Token "):
            token = header[6:]
        elif header.startswith("Bearer "):
            token = header[7:]
    if token is None:
        if optional:
            return None
        raise unauthorized()
    try:
        return authenticate_token(conn, token)
    except ApiError:
        if optional:
            return None
        raise server_error() from None


@dataclass
class Auth:
    """What a route gets from its authentication dependency."""

    user: dict[str, Any] | None
