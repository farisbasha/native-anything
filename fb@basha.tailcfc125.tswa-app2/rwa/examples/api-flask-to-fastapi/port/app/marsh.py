"""Request loading with the semantics the original gets from webargs 5 + marshmallow 2 (strict schemas).

- a body is only read when its Content-Type is JSON; unreadable JSON is a 400, a missing or empty body is "missing"
- the envelope key (`user`, `article`, `comment`) is read by a pre_load hook with plain indexing: anything that is
  not an object holding that key is an unhandled exception, so a 500
- a field of the wrong type, or null, or an invalid email/URL/datetime, is a 422 (ValidationError, strict)
- unknown keys are ignored; dump_only fields are ignored
"""
import json
import re
from datetime import datetime
from typing import Any
from urllib.parse import parse_qsl

from fastapi import Request

from .errors import HtmlError

MISSING = object()


class Invalid(Exception):
    """A marshmallow ValidationError."""


# ---- request parsing -------------------------------------------------------------------------------------------

def _is_json(content_type: str) -> bool:
    mimetype = content_type.split(";")[0].strip().lower()
    return mimetype == "application/json" or (mimetype.startswith("application/") and mimetype.endswith("+json"))


def parse_json_body(request: Request, raw: bytes) -> Any:
    """webargs FlaskParser.parse_json: MISSING unless JSON; 400 for a body that is not JSON."""
    if not _is_json(request.headers.get("content-type", "")):
        return MISSING
    if raw == b"":
        return MISSING
    try:
        return json.loads(raw.decode("utf-8"))
    except (UnicodeDecodeError, ValueError):
        raise HtmlError(400)


def envelope(request: Request, raw: bytes, key: str) -> dict:
    """The pre_load hook: `data = data[key]`, then `.get(...)` on it. Failure is a 500."""
    body = parse_json_body(request, raw)
    if not isinstance(body, dict) or key not in body or not isinstance(body[key], dict):
        raise HtmlError(500)
    return dict(body[key])


def query_args(request: Request) -> dict[str, str]:
    """werkzeug request.args.get: the first value of a repeated key wins."""
    out: dict[str, str] = {}
    for k, v in parse_qsl(request.url.query, keep_blank_values=True):
        out.setdefault(k, v)
    return out


# ---- field types -----------------------------------------------------------------------------------------------

def f_str(v: Any) -> str:
    if not isinstance(v, str):
        raise Invalid("Not a valid string.")  # also covers null: allow_none is False
    return v


_EMAIL_USER = re.compile(
    r"(^[-!#$%&'*+/=?^`{}|~\w]+(\.[-!#$%&'*+/=?^`{}|~\w]+)*\Z"
    r'|^"([\001-\010\013\014\016-\037!#-\[\]-\177]|\\[\001-\011\013\014\016-\177])*"\Z)',
    re.IGNORECASE | re.UNICODE,
)
_EMAIL_DOMAIN = re.compile(
    r"(?:[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?\.)+(?:[A-Z]{2,6}|[A-Z0-9-]{2,})\Z"
    r"|^\[(25[0-5]|2[0-4]\d|[0-1]?\d?\d)(\.(25[0-5]|2[0-4]\d|[0-1]?\d?\d)){3}\]\Z",
    re.IGNORECASE | re.UNICODE,
)


def f_email(v: Any) -> str:
    s = f_str(v)
    if not s or "@" not in s:
        raise Invalid("Not a valid email address.")
    user_part, domain = s.rsplit("@", 1)
    if not _EMAIL_USER.match(user_part):
        raise Invalid("Not a valid email address.")
    if domain != "localhost" and not _EMAIL_DOMAIN.match(domain):
        try:
            ok = bool(_EMAIL_DOMAIN.match(domain.encode("idna").decode("ascii")))
        except UnicodeError:
            ok = False
        if not ok:
            raise Invalid("Not a valid email address.")
    return s


_URL = re.compile(
    r"^(?:[a-z0-9\.\-\+]*)://"
    r"(?:[^:@]+?(:[^:@]*?)?@|)"
    r"(?:(?:[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?\.)+"
    r"(?:[A-Z]{2,6}\.?|[A-Z0-9-]{2,}\.?)|"
    r"localhost|"
    r"\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}|"
    r"\[?[A-F0-9]*:[A-F0-9:]+\]?)"
    r"(?::\d+)?"
    r"(?:/?|[/?]\S+)\Z",
    re.IGNORECASE,
)


def f_url(v: Any) -> str:
    s = f_str(v)
    if not s:
        raise Invalid("Not a valid URL.")
    if "://" in s and s.split("://")[0].lower() not in {"http", "https", "ftp", "ftps"}:
        raise Invalid("Not a valid URL.")
    if not _URL.search(s):
        raise Invalid("Not a valid URL.")
    return s


_ISO = re.compile(
    r"(?P<year>\d{4})-(?P<month>\d{1,2})-(?P<day>\d{1,2})[T ](?P<hour>\d{1,2}):(?P<minute>\d{1,2})"
    r"(?::(?P<second>\d{1,2})(?:\.(?P<microsecond>\d{1,6})\d{0,6})?)?(?P<tzinfo>Z|[+-]\d{2}(?::?\d{2})?)?$"
)


def f_datetime(v: Any) -> datetime:
    if not v or not isinstance(v, str) or not _ISO.match(v):
        raise Invalid("Not a valid datetime.")
    try:
        m = _ISO.match(v)
        g = m.groupdict()
        return datetime(int(g["year"]), int(g["month"]), int(g["day"]), int(g["hour"]), int(g["minute"]),
                        int(g["second"] or 0), int((g["microsecond"] or "0").ljust(6, "0")))
    except ValueError:
        raise Invalid("Not a valid datetime.")


def f_int(v: Any) -> int:
    if v is None:
        raise Invalid("Field may not be null.")
    try:
        return int(v)
    except (TypeError, ValueError):
        raise Invalid("Not a valid integer.")
    except OverflowError:
        raise Invalid("Number too large.")


def f_str_list(v: Any) -> list[str]:
    if not isinstance(v, (list, tuple)):
        raise Invalid("Not a valid list.")
    return [f_str(x) for x in v]


def load(data: dict, spec: dict[str, Any]) -> dict[str, Any]:
    """Deserialize the keys of `spec` that are present; keys are the schema's attribute names."""
    out: dict[str, Any] = {}
    for key, (attr, fn) in spec.items():
        if key in data:
            out[attr] = fn(data[key])
    return out


def nested_self(data: dict, key: str) -> None:
    """The `user`/`article`/`comment` Nested(self) field inside the envelope: null is a 422, anything else a 500."""
    if key in data:
        if data[key] is None:
            raise Invalid("Field may not be null.")
        raise HtmlError(500)
