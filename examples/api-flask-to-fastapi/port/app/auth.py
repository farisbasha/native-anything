"""Access tokens the way flask-jwt-extended 3.x issues and checks them (HS256, claim `identity`, header `Token <jwt>`)."""
import os
import time
import uuid
from dataclasses import dataclass

import jwt
from fastapi import Depends, Request
from sqlalchemy import select
from sqlalchemy.engine import Connection

from .db import get_conn, userprofile, users
from .errors import HtmlError, JwtError

SECRET = os.environ.get("CONDUIT_SECRET", "secret-key")
HEADER_TYPE = "Token"
ACCESS_TTL = 15 * 60


def create_access_token(user_id: int, fresh: bool = False) -> str:
    now = int(time.time())
    payload = {
        "iat": now, "nbf": now, "jti": str(uuid.uuid4()), "exp": now + ACCESS_TTL,
        "identity": user_id, "fresh": fresh, "type": "access", "user_claims": {},
    }
    return jwt.encode(payload, SECRET, algorithm="HS256")


@dataclass
class Viewer:
    user: dict
    profile_id: int


def _decode_from_header(request: Request) -> dict:
    header = request.headers.get("authorization")
    if not header:
        raise JwtError("Missing Authorization Header", 401)
    parts = header.split()
    if not parts:
        raise HtmlError(500)  # parts[0] raises IndexError in the original
    if parts[0] != HEADER_TYPE or len(parts) != 2:
        raise JwtError("Bad Authorization header. Expected value 'Token <JWT>'", 422)
    try:
        data = jwt.decode(parts[1], SECRET, algorithms=["HS256"], options={"verify_aud": False})
    except jwt.ExpiredSignatureError:
        raise JwtError("Token has expired", 401)
    except jwt.InvalidTokenError as e:
        raise JwtError(str(e), 422)
    if "jti" not in data:
        raise JwtError("Missing claim: jti", 422)
    if "identity" not in data:
        raise JwtError("Missing claim: identity", 422)
    if data.get("type") not in ("refresh", "access"):
        raise JwtError("Missing or invalid claim: type", 422)
    if data["type"] != "access":
        raise JwtError("Only access tokens can access this endpoint", 422)
    return data


def _get_by_id(identity):
    """User.get_by_id: only digit strings and numbers find a row."""
    if isinstance(identity, str) and identity.isdigit() or isinstance(identity, (int, float)):
        return int(identity)
    return None


def _load_viewer(conn: Connection, identity) -> Viewer:
    uid = _get_by_id(identity)
    row = conn.execute(select(users).where(users.c.id == uid)).mappings().first() if uid is not None else None
    if row is None:
        raise JwtError(f"user_loader returned None for {identity}", 401)
    prof = conn.execute(select(userprofile.c.id).where(userprofile.c.user_id == row["id"])).first()
    return Viewer(dict(row), prof[0] if prof else 0)


def jwt_required(request: Request, conn: Connection = Depends(get_conn)) -> Viewer:
    return _load_viewer(conn, _decode_from_header(request)["identity"])


def jwt_optional(request: Request, conn: Connection = Depends(get_conn)) -> Viewer | None:
    try:
        data = _decode_from_header(request)
    except JwtError as e:
        # flask-jwt-extended ignores a missing header and a malformed header (NoAuthorizationError, InvalidHeaderError)
        if e.msg == "Missing Authorization Header" or e.msg.startswith("Bad Authorization header"):
            return None
        raise
    return _load_viewer(conn, data["identity"])
