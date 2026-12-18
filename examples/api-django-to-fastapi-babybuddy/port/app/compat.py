"""Django formats the port keeps, so a database and the cookies the original wrote stay valid with the port.

Ported from Django 5.2 (BSD-3-Clause, see LICENSE-original): signing (sessions), salted HMAC, the PBKDF2 password
hasher, random strings, slugify, date and duration parsing and printing, and CSRF masking.
"""

import base64
import datetime
import hashlib
import hmac
import json
import math
import re
import secrets
import time
import unicodedata
import zlib

from .settings import SECRET_KEY

RANDOM_STRING_CHARS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
BASE62_ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"


def get_random_string(length, allowed_chars=RANDOM_STRING_CHARS):
    return "".join(secrets.choice(allowed_chars) for _ in range(length))


def salted_hmac(key_salt, value, secret=None, *, algorithm="sha1"):
    secret = SECRET_KEY if secret is None else secret
    hasher = getattr(hashlib, algorithm)
    key = hasher(key_salt.encode() + secret.encode()).digest()
    return hmac.new(key, msg=value.encode() if isinstance(value, str) else value, digestmod=hasher)


def constant_time_compare(a, b):
    return secrets.compare_digest(a.encode(), b.encode())


# --- signing (django.core.signing) -----------------------------------------------------------------------------------


def _b62_encode(s):
    if s == 0:
        return "0"
    out = ""
    while s > 0:
        s, r = divmod(s, 62)
        out = BASE62_ALPHABET[r] + out
    return out


def _b62_decode(s):
    n = 0
    for d in s:
        n = n * 62 + BASE62_ALPHABET.index(d)
    return n


def _b64_encode(b):
    return base64.urlsafe_b64encode(b).strip(b"=")


def _b64_decode(s):
    return base64.urlsafe_b64decode(s + b"=" * (-len(s) % 4))


class BadSignature(Exception):
    pass


def _signature(salt, value):
    return _b64_encode(salted_hmac(salt + "signer", value, algorithm="sha256").digest()).decode()


def signing_dumps(obj, salt, compress=False):
    data = json.dumps(obj, separators=(",", ":")).encode("latin-1")
    is_compressed = False
    if compress:
        compressed = zlib.compress(data)
        if len(compressed) < (len(data) - 1):
            data, is_compressed = compressed, True
    base64d = _b64_encode(data).decode()
    if is_compressed:
        base64d = "." + base64d
    value = "%s:%s" % (base64d, _b62_encode(int(time.time())))
    return "%s:%s" % (value, _signature(salt, value))


def signing_loads(signed, salt, max_age=None):
    if ":" not in signed:
        raise BadSignature("no separator")
    value, sig = signed.rsplit(":", 1)
    if not constant_time_compare(sig, _signature(salt, value)):
        raise BadSignature("signature")
    base64d, ts = value.rsplit(":", 1)
    if max_age is not None and time.time() - _b62_decode(ts) > max_age:
        raise BadSignature("expired")
    data = base64d.encode()
    decompress = data[:1] == b"."
    if decompress:
        data = data[1:]
    data = _b64_decode(data)
    if decompress:
        data = zlib.decompress(data)
    return json.loads(data.decode("latin-1"))


# --- passwords (django.contrib.auth.hashers, PBKDF2PasswordHasher) ---------------------------------------------------

PBKDF2_ITERATIONS = 1_000_000
UNUSABLE_PASSWORD_PREFIX = "!"


def make_password(password):
    if password is None:
        return UNUSABLE_PASSWORD_PREFIX + get_random_string(40)
    salt = get_random_string(math.ceil(128 / math.log2(len(RANDOM_STRING_CHARS))))
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), PBKDF2_ITERATIONS)
    return "pbkdf2_sha256$%d$%s$%s" % (PBKDF2_ITERATIONS, salt, base64.b64encode(digest).decode("ascii").strip())


def check_password(password, encoded):
    if not encoded or encoded.startswith(UNUSABLE_PASSWORD_PREFIX):
        return False
    try:
        algorithm, iterations, salt, hash_ = encoded.split("$", 3)
    except ValueError:
        return False
    if algorithm != "pbkdf2_sha256":
        return False
    digest = hashlib.pbkdf2_hmac("sha256", password.encode(), salt.encode(), int(iterations))
    return constant_time_compare(base64.b64encode(digest).decode("ascii").strip(), hash_)


def has_usable_password(encoded):
    return bool(encoded) and not encoded.startswith(UNUSABLE_PASSWORD_PREFIX)


def session_auth_hash(password):
    """AbstractBaseUser.get_session_auth_hash."""
    return salted_hmac(
        "django.contrib.auth.models.AbstractBaseUser.get_session_auth_hash", password, algorithm="sha256"
    ).hexdigest()


# --- CSRF (django.middleware.csrf) -----------------------------------------------------------------------------------

CSRF_SECRET_LENGTH = 32
CSRF_TOKEN_LENGTH = 2 * CSRF_SECRET_LENGTH
CSRF_ALLOWED_CHARS = RANDOM_STRING_CHARS


def new_csrf_secret():
    return get_random_string(CSRF_SECRET_LENGTH, CSRF_ALLOWED_CHARS)


def unmask_cipher_token(token):
    mask, token = token[:CSRF_SECRET_LENGTH], token[CSRF_SECRET_LENGTH:]
    chars = CSRF_ALLOWED_CHARS
    pairs = zip((chars.index(x) for x in token), (chars.index(x) for x in mask))
    return "".join(chars[x - y] for x, y in pairs)


class InvalidTokenFormat(Exception):
    def __init__(self, reason):
        self.reason = reason


def check_token_format(token):
    if len(token) not in (CSRF_TOKEN_LENGTH, CSRF_SECRET_LENGTH):
        raise InvalidTokenFormat("has incorrect length")
    if re.search("[^a-zA-Z0-9]", token):
        raise InvalidTokenFormat("has invalid characters")


def does_token_match(token, secret):
    if len(token) == CSRF_TOKEN_LENGTH:
        token = unmask_cipher_token(token)
    return constant_time_compare(token, secret)


# --- text ------------------------------------------------------------------------------------------------------------


def slugify(value, allow_unicode=False):
    value = str(value)
    if allow_unicode:
        value = unicodedata.normalize("NFKC", value)
    else:
        value = unicodedata.normalize("NFKD", value).encode("ascii", "ignore").decode("ascii")
    value = re.sub(r"[^\w\s-]", "", value.lower())
    return re.sub(r"[-\s]+", "-", value).strip("-_")


# --- dates (django.utils.dateparse, django.utils.duration) -----------------------------------------------------------

_date_re = re.compile(r"(?P<year>\d{4})-(?P<month>\d{1,2})-(?P<day>\d{1,2})$")
_time_re = re.compile(
    r"(?P<hour>\d{1,2}):(?P<minute>\d{1,2})(?::(?P<second>\d{1,2})(?:[.,](?P<microsecond>\d{1,6})\d{0,6})?)?$"
)
_datetime_re = re.compile(
    r"(?P<year>\d{4})-(?P<month>\d{1,2})-(?P<day>\d{1,2})"
    r"[T ](?P<hour>\d{1,2}):(?P<minute>\d{1,2})"
    r"(?::(?P<second>\d{1,2})(?:[.,](?P<microsecond>\d{1,6})\d{0,6})?)?"
    r"\s*(?P<tzinfo>Z|[+-]\d{2}(?::?\d{2})?)?$"
)
_standard_duration_re = re.compile(
    r"^"
    r"(?:(?P<days>-?\d+) (days?, )?)?"
    r"(?P<sign>-?)"
    r"((?:(?P<hours>\d+):)(?=\d+:\d+))?"
    r"(?:(?P<minutes>\d+):)?"
    r"(?P<seconds>\d+)"
    r"(?:[.,](?P<microseconds>\d{1,6})\d{0,6})?"
    r"$"
)
_iso8601_duration_re = re.compile(
    r"^(?P<sign>[-+]?)"
    r"P"
    r"(?:(?P<days>\d+([.,]\d+)?)D)?"
    r"(?:T"
    r"(?:(?P<hours>\d+([.,]\d+)?)H)?"
    r"(?:(?P<minutes>\d+([.,]\d+)?)M)?"
    r"(?:(?P<seconds>\d+([.,]\d+)?)S)?"
    r")?"
    r"$"
)
_postgres_interval_re = re.compile(
    r"^"
    r"(?:(?P<days>-?\d+) (days? ?))?"
    r"(?:(?P<sign>[-+])?"
    r"(?P<hours>\d+):"
    r"(?P<minutes>\d\d):"
    r"(?P<seconds>\d\d)"
    r"(?:\.(?P<microseconds>\d{1,6}))?"
    r")?$"
)


def parse_date(value):
    try:
        return datetime.date.fromisoformat(value)
    except ValueError:
        m = _date_re.match(value)
        if m:
            kw = {k: int(v) for k, v in m.groupdict().items()}
            return datetime.date(**kw)
    return None


def parse_time(value):
    try:
        return datetime.time.fromisoformat(value).replace(tzinfo=None)
    except ValueError:
        m = _time_re.match(value)
        if m:
            kw = m.groupdict()
            kw["microsecond"] = kw["microsecond"] and kw["microsecond"].ljust(6, "0")
            kw = {k: int(v) for k, v in kw.items() if v is not None}
            return datetime.time(**kw)
    return None


def _tz(tzinfo):
    if tzinfo == "Z":
        return datetime.timezone.utc
    offset_mins = int(tzinfo[-2:]) if len(tzinfo) > 3 else 0
    offset = 60 * int(tzinfo[1:3]) + offset_mins
    if tzinfo[0] == "-":
        offset = -offset
    return datetime.timezone(datetime.timedelta(minutes=offset))


def parse_datetime(value):
    try:
        return datetime.datetime.fromisoformat(value)
    except ValueError:
        m = _datetime_re.match(value)
        if m:
            kw = m.groupdict()
            kw["microsecond"] = kw["microsecond"] and kw["microsecond"].ljust(6, "0")
            tzinfo = kw.pop("tzinfo")
            tzinfo = _tz(tzinfo) if tzinfo else None
            kw = {k: int(v) for k, v in kw.items() if v is not None}
            return datetime.datetime(**kw, tzinfo=tzinfo)
    return None


def parse_duration(value):
    m = _standard_duration_re.match(value) or _iso8601_duration_re.match(value) or _postgres_interval_re.match(value)
    if m:
        kw = m.groupdict()
        sign = -1 if kw.pop("sign", "+") == "-" else 1
        if kw.get("microseconds"):
            kw["microseconds"] = kw["microseconds"].ljust(6, "0")
        kw = {k: float(v.replace(",", ".")) for k, v in kw.items() if v is not None}
        days = datetime.timedelta(kw.pop("days", 0.0) or 0.0)
        if m.re == _iso8601_duration_re:
            days *= sign
        return days + sign * datetime.timedelta(**kw)
    return None


def duration_string(duration):
    days = duration.days
    seconds = duration.seconds
    microseconds = duration.microseconds
    minutes = seconds // 60
    seconds = seconds % 60
    hours = minutes // 60
    minutes = minutes % 60
    string = "{:02d}:{:02d}:{:02d}".format(hours, minutes, seconds)
    if days:
        string = "{} ".format(days) + string
    if microseconds:
        string += ".{:06d}".format(microseconds)
    return string
