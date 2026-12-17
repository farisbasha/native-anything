"""The parts of Django REST framework (3.18) and django-filter (25.2) whose answers clients see, kept as small
explicit code: field parsing with DRF's messages, error envelopes, LimitOffsetPagination, OrderingFilter and the
filter forms. FastAPI's own request validation is not used, because its 422 bodies are not DRF's.
"""

import datetime
import json
import math
import re
from decimal import Decimal, InvalidOperation
from urllib.parse import parse_qs, urlencode, urlsplit, urlunsplit

from . import compat

EMPTY = object()  # a field that is not in the request body


# --- exceptions ------------------------------------------------------------------------------------------------------


class APIException(Exception):
    status = 500
    default = "A server error occurred."

    def __init__(self, detail=None, headers=None):
        self.detail = self.default if detail is None else detail
        self.headers = headers or {}

    def body(self):
        if isinstance(self.detail, (dict, list)):
            return self.detail
        return {"detail": self.detail}


class ValidationError(APIException):
    status = 400
    default = "Invalid input."


class ParseError(APIException):
    status = 400
    default = "Malformed request."


class AuthenticationFailed(APIException):
    status = 401
    default = "Incorrect authentication credentials."


class NotAuthenticated(APIException):
    status = 401
    default = "Authentication credentials were not provided."


class PermissionDenied(APIException):
    status = 403
    default = "You do not have permission to perform this action."


class NotFound(APIException):
    status = 404
    default = "Not found."


class MethodNotAllowed(APIException):
    status = 405

    def __init__(self, method):
        super().__init__('Method "%s" not allowed.' % method)


class UnsupportedMediaType(APIException):
    status = 415

    def __init__(self, media_type):
        super().__init__('Unsupported media type "%s" in request.' % media_type)


class FieldError(Exception):
    """One field's messages (a list), or a nested dict for a serializer."""

    def __init__(self, messages):
        self.messages = messages if isinstance(messages, (list, dict)) else [messages]


class SkipField(Exception):
    pass


class ModelValidationError(Exception):
    """django.core.exceptions.ValidationError raised by a model's clean(): a message, or {field: message}."""

    def __init__(self, message):
        self.message = message


def serializer_error(err):
    """rest_framework.serializers.as_serializer_error."""
    if isinstance(err, ModelValidationError):
        detail = err.message
    elif isinstance(err, ValidationError):
        detail = err.detail
    else:
        detail = err
    if isinstance(detail, dict):
        return {k: (v if isinstance(v, (list, dict)) else [v]) for k, v in detail.items()}
    if isinstance(detail, list):
        return {"non_field_errors": detail}
    return {"non_field_errors": [detail]}


# --- request bodies --------------------------------------------------------------------------------------------------


def parse_body(raw, content_type):
    """DRF's default parsers: JSON, form and multipart. Returns a dict-like (data, is_form)."""
    if not raw:
        return {}, True
    media = (content_type or "").split(";")[0].strip().lower()
    if media == "application/json" or media.endswith("+json"):
        try:
            text = raw.decode("utf-8")
            return json.loads(text, parse_constant=_reject_constant), False
        except ValueError as exc:
            raise ParseError("JSON parse error - %s" % exc)
    if media == "application/x-www-form-urlencoded":
        return FormData(parse_qs(raw.decode("utf-8"), keep_blank_values=True)), True
    raise UnsupportedMediaType(content_type or "")


def _reject_constant(name):
    raise ValueError("Out of range float values are not JSON compliant: %r" % name)


class FormData(dict):
    """A QueryDict: the last value of a key, `getlist` for all of them."""

    def __init__(self, lists):
        super().__init__({k: v[-1] for k, v in lists.items()})
        self.lists = lists

    def getlist(self, key):
        return self.lists.get(key, [])


# --- fields ----------------------------------------------------------------------------------------------------------


class Field:
    read_only = False
    write_only = False

    def __init__(self, *, required=None, allow_null=False, read_only=False, write_only=False, default=EMPTY,
                 source=None, validators=()):
        self.read_only = read_only
        self.write_only = write_only
        self.default = default
        self.required = (default is EMPTY and not read_only) if required is None else required
        self.allow_null = allow_null
        self.source = source
        self.validators = list(validators)
        self.name = None

    def bind(self, name):
        self.name = name
        if self.source is None:
            self.source = name
        return self

    default_empty_html = EMPTY

    def get_value(self, data, is_form, partial=False):
        """Field.get_value: an HTML form leaves fields out and cannot send null, so missing and empty values have
        their own rules there (rest_framework/fields.py)."""
        if is_form and isinstance(data, FormData):
            if self.name not in data:
                return EMPTY if partial else self.default_empty_html
            ret = data[self.name]
            if ret == "" and self.allow_null:
                return "" if getattr(self, "allow_blank", False) else None
            if ret == "" and not self.required:
                return "" if getattr(self, "allow_blank", False) else EMPTY
            return ret
        if self.name not in data:
            return EMPTY
        return data[self.name]

    def run(self, data, partial):
        if self.read_only:
            raise SkipField()
        if data is EMPTY:
            if partial:
                raise SkipField()
            if self.required:
                raise FieldError("This field is required.")
            if self.default is EMPTY:
                raise SkipField()
            return self.default
        if data is None:
            if not self.allow_null:
                raise FieldError("This field may not be null.")
            return None
        value = self.to_internal(data)
        errors = []
        for v in self.validators:
            try:
                v(value)
            except FieldError as e:
                errors.extend(e.messages)
        if errors:
            raise FieldError(errors)
        return value

    def to_internal(self, data):
        return data

    def to_representation(self, value):
        return value


class CharField(Field):
    def __init__(self, *, max_length=None, min_length=None, allow_blank=False, trim_whitespace=True, **kw):
        super().__init__(**kw)
        self.max_length = max_length
        self.min_length = min_length
        self.allow_blank = allow_blank
        self.trim_whitespace = trim_whitespace
        if max_length is not None:
            self.validators.append(_max_length(max_length))
        if min_length is not None:
            self.validators.append(_min_length(min_length))

    def run(self, data, partial):
        if data == "" or (self.trim_whitespace and isinstance(data, str) and data.strip() == "") or (
            data is not EMPTY and data is not None and not isinstance(data, (bool, dict, list)) and
            self.trim_whitespace and str(data).strip() == ""
        ):
            if self.read_only:
                raise SkipField()
            if not self.allow_blank:
                raise FieldError("This field may not be blank.")
            return ""
        return super().run(data, partial)

    def to_internal(self, data):
        if isinstance(data, bool) or not isinstance(data, (str, int, float)):
            raise FieldError("Not a valid string.")
        value = str(data)
        return value.strip() if self.trim_whitespace else value

    def to_representation(self, value):
        return value


def _max_length(n):
    def check(value):
        if len(value) > n:
            raise FieldError("Ensure this field has no more than %d characters." % n)

    return check


def _min_length(n):
    def check(value):
        if len(value) < n:
            raise FieldError("Ensure this field has at least %d characters." % n)

    return check


def regex_validator(pattern, message="Enter a valid value.", flags=0):
    rx = re.compile(pattern, flags)

    def check(value):
        if not rx.search(str(value)):
            raise FieldError(message)

    return check


class SlugField(CharField):
    def __init__(self, **kw):
        super().__init__(**kw)
        self.validators.append(
            regex_validator(
                r"^[-a-zA-Z0-9_]+\Z", 'Enter a valid "slug" consisting of letters, numbers, underscores or hyphens.'
            )
        )


_email_user = re.compile(
    r"(^[-!#$%&'*+/=?^_`{}|~0-9A-Z]+(\.[-!#$%&'*+/=?^_`{}|~0-9A-Z]+)*\Z"
    r'|^"([\001-\010\013\014\016-\037!#-\[\]-\177]|\\[\001-\011\013\014\016-\177])*"\Z)',
    re.IGNORECASE,
)
_email_domain = re.compile(
    r"((?:[A-Z0-9](?:[A-Z0-9-]{0,61}[A-Z0-9])?\.)+)(?:[A-Z0-9-]{2,63}(?<!-))\Z", re.IGNORECASE
)


def email_ok(value):
    """django.core.validators.EmailValidator (without the IP literal and allowlist branches the corpus never uses)."""
    if not value or "@" not in value or len(value) > 320:
        return False
    user_part, domain_part = value.rsplit("@", 1)
    if not _email_user.match(user_part):
        return False
    if domain_part == "localhost":
        return True
    try:
        domain_part = domain_part.encode("idna").decode("ascii")
    except UnicodeError:
        return False
    return bool(_email_domain.match(domain_part))


class EmailField(CharField):
    def __init__(self, **kw):
        super().__init__(**kw)

        def check(value):
            if not email_ok(value):
                raise FieldError("Enter a valid email address.")

        self.validators.insert(0, check)


# django.core.validators.URLValidator
_ul = "¡-￿"
_ipv4 = r"(?:0|25[0-5]|2[0-4][0-9]|1[0-9]?[0-9]?|[1-9][0-9]?)(?:\.(?:0|25[0-5]|2[0-4][0-9]|1[0-9]?[0-9]?|[1-9][0-9]?)){3}"
_ipv6 = r"\[[0-9a-f:.]+\]"
_hostname = r"[a-z" + _ul + r"0-9](?:[a-z" + _ul + r"0-9-]{0,61}[a-z" + _ul + r"0-9])?"
_domain = r"(?:\.(?!-)[a-z" + _ul + r"0-9-]{1,63}(?<!-))*"
_tld = r"\.(?!-)(?:[a-z" + _ul + "-]{2,63}|xn--[a-z0-9]{1,59})(?<!-)\\.?"
_host = "(" + _hostname + _domain + _tld + "|localhost)"
_url_re = re.compile(
    r"^(?:[a-z0-9.+-]*)://"
    r"(?:[^\s:@/]+(?::[^\s:@/]*)?@)?"
    r"(?:" + _ipv4 + "|" + _ipv6 + "|" + _host + ")"
    r"(?::[0-9]{1,5})?"
    r"(?:[/?#][^\s]*)?"
    r"\Z",
    re.IGNORECASE,
)


def url_ok(value, schemes=("http", "https", "ftp", "ftps")):
    if not isinstance(value, str) or len(value) > 2048:
        return False
    if any(c in value for c in "\t\r\n"):
        return False
    scheme = value.split("://")[0].lower()
    if scheme not in schemes:
        return False
    if not _url_re.search(value):
        return False
    try:
        netloc = urlsplit(value).hostname
    except ValueError:
        return False
    if netloc is not None and len(netloc) > 253:
        return False
    return True


class URLField(CharField):
    def __init__(self, schemes=("http", "https", "ftp", "ftps"), model_schemes=None, **kw):
        super().__init__(**kw)

        def drf_check(value):
            if not url_ok(value):
                raise FieldError("Enter a valid URL.")

        self.validators.insert(0, drf_check)
        if model_schemes:

            def model_check(value):
                if not url_ok(value, model_schemes):
                    raise FieldError("Enter a valid URL.")

            self.validators.append(model_check)


class IntegerField(Field):
    def __init__(self, *, min_value=None, max_value=None, **kw):
        super().__init__(**kw)
        self.min_value, self.max_value = min_value, max_value

    def to_internal(self, data):
        if isinstance(data, str) and len(data) > 1000:
            raise FieldError("String value too large.")
        try:
            value = int(re.sub(r"\.0*\s*$", "", str(data)) if not isinstance(data, bool) else data)
        except (ValueError, TypeError):
            raise FieldError("A valid integer is required.")
        if self.max_value is not None and value > self.max_value:
            raise FieldError("Ensure this value is less than or equal to %s." % self.max_value)
        if self.min_value is not None and value < self.min_value:
            raise FieldError("Ensure this value is greater than or equal to %s." % self.min_value)
        return value


class FloatField(Field):
    def to_internal(self, data):
        if isinstance(data, str) and len(data) > 1000:
            raise FieldError("String value too large.")
        try:
            value = float(data)
        except (TypeError, ValueError):
            raise FieldError("A valid number is required.")
        except OverflowError:
            raise FieldError("Integer value too large to convert to float")
        if math.isnan(value) or math.isinf(value):
            raise FieldError("A valid number is required.")
        return value


TRUE_VALUES = {"t", "T", "y", "Y", "yes", "Yes", "YES", "true", "True", "TRUE", "on", "On", "ON", "1", 1, True}
FALSE_VALUES = {"f", "F", "n", "N", "no", "No", "NO", "false", "False", "FALSE", "off", "Off", "OFF", "0", 0, 0.0, False}
NULL_VALUES = {"null", "Null", "NULL", "", None}


class BooleanField(Field):
    def __init__(self, **kw):
        super().__init__(**kw)
        # an unchecked box is missing from a form: False, or None for a nullable field
        self.default_empty_html = None if self.allow_null else False

    def to_internal(self, data):
        if isinstance(data, str):
            data = data.lower()
        try:
            if data in TRUE_VALUES:
                return True
            if data in FALSE_VALUES:
                return False
            if self.allow_null and data in NULL_VALUES:
                return None
        except TypeError:
            pass
        raise FieldError("Must be a valid boolean.")


class ChoiceField(Field):
    def __init__(self, choices, *, allow_blank=False, **kw):
        super().__init__(**kw)
        self.choices = [c for c in choices]
        self.allow_blank = allow_blank

    def run(self, data, partial):
        if data == "" and not self.read_only:
            if self.allow_blank:
                return ""
        return super().run(data, partial)

    def to_internal(self, data):
        if data == "" and self.allow_blank:
            return ""
        try:
            if str(data) in self.choices:
                return str(data)
        except Exception:
            pass
        raise FieldError('"%s" is not a valid choice.' % _drf_str(data))


def _drf_str(data):
    if isinstance(data, bool):
        return "True" if data else "False"
    if data is None:
        return "None"
    if isinstance(data, (dict, list)):
        return repr(data)
    return str(data)


DATETIME_FORMAT_HINT = "YYYY-MM-DDThh:mm[:ss[.uuuuuu]][+HH:MM|-HH:MM|Z]"


class DateTimeField(Field):
    def to_internal(self, data):
        if isinstance(data, str):
            try:
                parsed = compat.parse_datetime(data)
            except (ValueError, TypeError):
                parsed = None
            if parsed is not None:
                if parsed.tzinfo is None:
                    parsed = parsed.replace(tzinfo=datetime.timezone.utc)
                return parsed
        raise FieldError("Datetime has wrong format. Use one of these formats instead: %s." % DATETIME_FORMAT_HINT)

    def to_representation(self, value):
        if value is None:
            return None
        value = value.astimezone(datetime.timezone.utc)
        out = value.isoformat()
        if out.endswith("+00:00"):
            out = out[:-6] + "Z"
        return out


class DateField(Field):
    def to_internal(self, data):
        if isinstance(data, str):
            try:
                parsed = compat.parse_date(data)
            except (ValueError, TypeError):
                parsed = None
            if parsed is not None:
                return parsed
        raise FieldError("Date has wrong format. Use one of these formats instead: YYYY-MM-DD.")

    def to_representation(self, value):
        return None if value is None else value.isoformat()


class TimeField(Field):
    def to_internal(self, data):
        if isinstance(data, str):
            try:
                parsed = compat.parse_time(data)
            except (ValueError, TypeError):
                parsed = None
            if parsed is not None:
                return parsed
        raise FieldError("Time has wrong format. Use one of these formats instead: hh:mm[:ss[.uuuuuu]].")

    def to_representation(self, value):
        return None if value is None else value.isoformat()


class DurationField(Field):
    MAX_DAYS = 999999999

    def to_internal(self, data):
        if isinstance(data, datetime.timedelta):
            return data
        try:
            parsed = compat.parse_duration(str(data))
        except OverflowError:
            raise FieldError(
                "The number of days must be between %d and %d." % (-self.MAX_DAYS, self.MAX_DAYS)
            )
        if parsed is not None:
            return parsed
        raise FieldError("Duration has wrong format. Use one of these formats instead: [DD] [HH:[MM:]]ss[.uuuuuu].")

    def to_representation(self, value):
        return None if value is None else compat.duration_string(value)


class JSONField(Field):
    pass


class PrimaryKeyField(Field):
    """PrimaryKeyRelatedField: the lookup is a callable (pk -> row or None)."""

    def __init__(self, lookup, **kw):
        super().__init__(**kw)
        self.lookup = lookup

    def to_internal(self, data):
        if isinstance(data, bool):
            raise FieldError("Incorrect type. Expected pk value, received bool.")
        if isinstance(data, (dict, list)):
            raise FieldError("Incorrect type. Expected pk value, received %s." % type(data).__name__)
        try:
            pk = int(data)
            if isinstance(data, float) and data != pk:
                raise ValueError
        except (TypeError, ValueError):
            raise FieldError("Incorrect type. Expected pk value, received %s." % type(data).__name__)
        row = self.lookup(pk)
        if row is None:
            raise FieldError('Invalid pk "%s" - object does not exist.' % _drf_str(data))
        return row


class TagListField(Field):
    """taggit.serializers.TagListSerializerField."""

    def get_value(self, data, is_form, partial=False):
        if self.name not in data:
            return EMPTY
        if is_form and isinstance(data, FormData):
            return data.getlist(self.name)
        return data[self.name]

    def to_internal(self, value):
        if isinstance(value, str):
            if not value:
                value = "[]"
            try:
                value = json.loads(value)
            except ValueError:
                raise FieldError("Invalid json list. A tag list submitted in string form must be valid json.")
        if not isinstance(value, list):
            raise FieldError('Expected a list of items but got type "%s".' % type(value).__name__)
        for s in value:
            if not isinstance(s, str):
                raise FieldError("All list items must be of string type.")
        return value


# --- serializers -----------------------------------------------------------------------------------------------------


def validate_fields(fields, data, *, partial, is_form):
    """Serializer.to_internal_value: every writable field in order; all field errors at once."""
    if data is None:
        # Serializer.errors: a null body is "No data provided", not "This field may not be null."
        raise ValidationError({"non_field_errors": ["No data provided"]})
    if not isinstance(data, dict):
        raise ValidationError(
            {"non_field_errors": ["Invalid data. Expected a dictionary, but got %s." % _type_name(data)]}
        )
    out, errors = {}, {}
    for f in fields:
        if f.read_only:
            continue
        try:
            value = f.run(f.get_value(data, is_form, partial), partial)
        except SkipField:
            continue
        except FieldError as e:
            errors[f.name] = e.messages
            continue
        if f.extra_validate is not None:
            try:
                value = f.extra_validate(value)
            except FieldError as e:
                errors[f.name] = e.messages
                continue
        out[f.source] = value
    if errors:
        raise ValidationError(errors)
    return out


Field.extra_validate = None


def _type_name(data):
    return {list: "list", str: "str", int: "int", float: "float", bool: "bool", type(None): "NoneType"}.get(
        type(data), type(data).__name__
    )


# --- lists -----------------------------------------------------------------------------------------------------------


def _positive_int(text, strict=False):
    ret = int(text)
    if ret < 0 or (ret == 0 and strict):
        raise ValueError()
    return ret


def last_param(query, key):
    values = query.get(key)
    return values[-1] if values else None


class Page:
    """rest_framework.pagination.LimitOffsetPagination over a list of rows already filtered and ordered."""

    def __init__(self, query, absolute_url, default_limit):
        self.query = query
        self.url = absolute_url
        try:
            v = last_param(query, "limit")
            self.limit = _positive_int(v, strict=True) if v is not None else default_limit
        except ValueError:
            self.limit = default_limit
        try:
            v = last_param(query, "offset")
            self.offset = _positive_int(v) if v is not None else 0
        except ValueError:
            self.offset = 0

    def envelope(self, count, results):
        return {"count": count, "next": self.next_link(count), "previous": self.previous_link(), "results": results}

    def next_link(self, count):
        if self.offset + self.limit >= count:
            return None
        url = replace_query_param(self.url, "limit", self.limit)
        return replace_query_param(url, "offset", self.offset + self.limit)

    def previous_link(self):
        if self.offset <= 0:
            return None
        url = replace_query_param(self.url, "limit", self.limit)
        if self.offset - self.limit <= 0:
            return remove_query_param(url, "offset")
        return replace_query_param(url, "offset", self.offset - self.limit)


def replace_query_param(url, key, val):
    scheme, netloc, path, query, fragment = urlsplit(url)
    q = parse_qs(query, keep_blank_values=True)
    q[key] = [str(val)]
    return urlunsplit((scheme, netloc, path, urlencode(sorted(q.items()), doseq=True), fragment))


def remove_query_param(url, key):
    scheme, netloc, path, query, fragment = urlsplit(url)
    q = parse_qs(query, keep_blank_values=True)
    q.pop(key, None)
    return urlunsplit((scheme, netloc, path, urlencode(sorted(q.items()), doseq=True), fragment))


def ordering_terms(query, valid, default):
    """OrderingFilter.get_ordering: the valid terms of ?ordering=, else the view's ordering."""
    params = last_param(query, "ordering")
    if params:
        fields = [p.strip() for p in params.split(",")]
        terms = [t for t in fields if (t[1:] if t.startswith("-") else t) in valid]
        if terms:
            return terms
    return list(default)


# --- filter forms (django-filter on Django forms) --------------------------------------------------------------------


class FilterError(Exception):
    def __init__(self, message):
        self.message = message


def clean_number(v):
    """forms.DecimalField, the form field of django-filter's NumberFilter."""
    try:
        d = Decimal(v.strip())
    except (InvalidOperation, ValueError):
        raise FilterError("Enter a number.")
    if not d.is_finite():
        raise FilterError("Enter a number.")
    return d


def clean_iso_datetime(v):
    """django_filters.fields.IsoDateTimeField."""
    try:
        parsed = compat.parse_datetime(v.strip())
    except ValueError:
        parsed = None
    if parsed is None:
        raise FilterError("Enter a valid date/time.")
    if parsed.tzinfo is None:
        parsed = parsed.replace(tzinfo=datetime.timezone.utc)
    return parsed


def clean_date(v):
    """forms.DateField with the en-US input formats Baby Buddy's locale adds (babybuddy/formats/en)."""
    v = v.strip()
    for fmt in DATE_INPUT_FORMATS:
        try:
            return datetime.datetime.strptime(v, fmt).date()
        except ValueError:
            continue
    raise FilterError("Enter a valid date.")


def clean_time(v):
    v = v.strip()
    for fmt in ("%H:%M:%S", "%H:%M:%S.%f", "%H:%M"):
        try:
            return datetime.datetime.strptime(v, fmt).time()
        except ValueError:
            continue
    raise FilterError("Enter a valid time.")


# django.conf.locale.en.formats.DATE_INPUT_FORMATS
DATE_INPUT_FORMATS = [
    "%Y-%m-%d",
    "%m/%d/%Y",
    "%m/%d/%y",
    "%b %d %Y",
    "%b %d, %Y",
    "%d %b %Y",
    "%d %b, %Y",
    "%B %d %Y",
    "%B %d, %Y",
    "%d %B %Y",
    "%d %B, %Y",
]


def clean_bool(v):
    """forms.NullBooleanField behind django-filter's BooleanFilter: anything unknown is no filter."""
    if v in ("True", "true", "1"):
        return True
    if v in ("False", "false", "0"):
        return False
    return None
