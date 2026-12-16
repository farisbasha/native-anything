"""FastAPI dependencies: authentication and the Ninja-style body."""

from typing import Callable, TypeVar

from fastapi import Depends, Request
from pydantic import BaseModel

from . import db
from .ninja_compat import parse_body
from .security import Auth, token_auth

T = TypeVar("T", bound=BaseModel)


def required(request: Request) -> Auth:
    """`auth=TokenAuth()`: a missing or unusable header is the 401, a bad token an unhandled error (HTML 500)."""
    with db.connection() as conn:
        return Auth(token_auth(request, conn, optional=False))


def optional(request: Request) -> Auth:
    """`auth=TokenAuth(pass_even=True)`: any failure means anonymous."""
    with db.connection() as conn:
        return Auth(token_auth(request, conn, optional=True))


def body(schema: type[T]) -> Callable[..., T]:
    """`data: <Schema>`: `request.body` parsed as JSON whatever the content type (declare it after the auth dependency:
    authentication runs before the body is read)."""

    async def read(request: Request) -> T:
        return parse_body(await request.body(), schema)

    return read


__all__ = ["Depends", "body", "optional", "required"]
