"""The two Django Ninja behaviours the contract depends on, written once.

1. Input schemas read their input through `DjangoGetter`: a value that is not an object is read by attribute, and a
   callable attribute is called. So `{"article": "x"}` reads `"x".title()` as the title. Everything else is a missing field.
2. `request.body` is parsed as JSON whatever the content type: no body is a 422 on `data`, a body that is not JSON a 400,
   and the validation errors are grouped as `{<last element of loc>: [messages]}`.
"""

import json
from typing import Any, TypeVar

from pydantic import BaseModel, ConfigDict, ValidationError, model_validator
from pydantic_core import ErrorDetails

from .errors import Reply

T = TypeVar("T", bound=BaseModel)


class DjangoGetter:
    __slots__ = ("_obj",)

    def __init__(self, obj: Any) -> None:
        self._obj = obj

    def __getattr__(self, key: str) -> Any:
        if isinstance(self._obj, dict):
            if key not in self._obj:
                raise AttributeError(key)
            value = self._obj[key]
        else:
            value = getattr(self._obj, key)
        return value() if callable(value) else value


class NinjaSchema(BaseModel):
    """`ninja.Schema`: the input is wrapped in a `DjangoGetter` before pydantic reads it."""

    model_config = ConfigDict(from_attributes=True)

    @model_validator(mode="wrap")
    @classmethod
    def _run_root_validator(cls, values: Any, handler: Any) -> Any:
        return handler(DjangoGetter(values))


def envelope(errs: list[ErrorDetails]) -> Reply:
    """`validation_error_handler` in `config/urls.py`"""
    grouped: dict[str, list[str]] = {}
    for error in errs:
        loc = error.get("loc", ())
        field = str(loc[-1]) if loc else "unknown"
        msg = error.get("msg", "")
        for prefix in ("Value error, ", "Assertion failed, "):
            if msg.startswith(prefix):
                msg = msg[len(prefix) :]
        grouped.setdefault(field, []).append(msg)
    return Reply(422, {"errors": grouped})


def parse_body(raw: bytes, schema: type[T]) -> T:
    """Ninja `BodyModel`: the whole body is the single attribute `data`."""

    class Body(BaseModel):
        data: schema  # type: ignore[valid-type]

    if raw:
        try:
            payload = {"data": json.loads(raw)}
        except Exception:
            raise Reply(400, {"detail": "Cannot parse request body"}) from None
    else:
        payload = None
    try:
        return Body.model_validate(payload if payload is not None else {}).data  # type: ignore[attr-defined]
    except ValidationError as exc:
        raise envelope(exc.errors()) from None
