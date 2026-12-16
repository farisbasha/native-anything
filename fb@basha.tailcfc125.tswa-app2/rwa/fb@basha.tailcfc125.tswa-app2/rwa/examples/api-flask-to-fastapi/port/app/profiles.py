from fastapi import APIRouter, Depends
from fastapi.responses import JSONResponse
from sqlalchemy import delete, insert, select
from sqlalchemy.engine import Connection

from .auth import Viewer, jwt_optional, jwt_required
from .db import followers_assoc, get_conn, users
from .errors import InvalidUsage
from .repo import is_following, profile_of, profile_out
from .schemas import ProfileEnvelope

router = APIRouter()


def _user_or_404(conn: Connection, username: str) -> dict:
    row = conn.execute(select(users).where(users.c.username == username)).mappings().first()
    if row is None:
        raise InvalidUsage.user_not_found()
    return dict(row)


def _respond(conn: Connection, user: dict, viewer: Viewer | None) -> JSONResponse:
    return JSONResponse(ProfileEnvelope(profile=profile_out(conn, user, viewer)).model_dump())


@router.api_route("/api/profiles/{username}", methods=["GET", "HEAD"])
def get_profile(username: str, conn: Connection = Depends(get_conn), viewer: Viewer | None = Depends(jwt_optional)):
    return _respond(conn, _user_or_404(conn, username), viewer)


@router.post("/api/profiles/{username}/follow")
def follow_user(username: str, conn: Connection = Depends(get_conn), viewer: Viewer = Depends(jwt_required)):
    user = _user_or_404(conn, username)
    other = profile_of(conn, user["id"])
    if viewer.profile_id != other and not is_following(conn, viewer.profile_id, other):
        conn.execute(insert(followers_assoc).values(follower=viewer.profile_id, followed_by=other))
    conn.commit()
    return _respond(conn, user, viewer)


@router.delete("/api/profiles/{username}/follow")
def unfollow_user(username: str, conn: Connection = Depends(get_conn), viewer: Viewer = Depends(jwt_required)):
    user = _user_or_404(conn, username)
    other = profile_of(conn, user["id"])
    if viewer.profile_id != other and is_following(conn, viewer.profile_id, other):
        conn.execute(delete(followers_assoc).where(followers_assoc.c.follower == viewer.profile_id, followers_assoc.c.followed_by == other))
    conn.commit()
    return _respond(conn, user, viewer)
