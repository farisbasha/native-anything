"""Baby Buddy's REST API on FastAPI.

Routes are FastAPI routes; each one runs the steps a request takes through Django's middleware and a DRF view, in
that order: session, authentication, permissions, then the method, then the body. FastAPI's own validation and
error bodies are not used (see drf.py).
"""

import datetime
import json
from urllib.parse import parse_qs, unquote, urlsplit

from fastapi import FastAPI, Request
from fastapi.responses import Response
from sqlalchemy import delete, func, select
from sqlalchemy.exc import IntegrityError
from starlette.concurrency import run_in_threadpool
from starlette.exceptions import HTTPException as StarletteHTTPException

from . import auth, compat, core, drf, html, schema as m
from .clock import now
from .db import SessionLocal
from .resources import RESOURCES, Caregiver, Filter, Tag, Timer, WebhookEndpoint, new_settings, token_for
from .settings import (
    CAREGIVER_GROUP_NAME,
    CSRF_COOKIE_AGE,
    LOGOUT_REDIRECT_URL,
    PAGE_SIZE,
    ROLLING_SESSION_REFRESH,
    SESSION_COOKIE_AGE,
)

app = FastAPI(title="Baby Buddy API", openapi_url=None, docs_url=None, redoc_url=None)
# Django's CommonMiddleware answers a missing slash (301, relative Location), not Starlette's 307
app.router.redirect_slashes = False

BY_PREFIX = {r.prefix: r for r in RESOURCES}
ALL_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE", "HEAD", "OPTIONS", "TRACE"]


# --- the request as Django and DRF see it ----------------------------------------------------------------------------


class Req:
    def __init__(self, request: Request, body: bytes):
        self.method = request.method
        self.path = request.url.path
        self.raw_query = request.url.query
        self.query = parse_qs(self.raw_query, keep_blank_values=True)
        self.headers = {k.lower(): v for k, v in request.headers.items()}
        self.cookies = _cookies(self.headers.get("cookie", ""))
        self.body = body
        self.host = self.headers.get("host", "")
        self.set_cookies = []
        self.csrf_rotated = None
        self.session = None
        self.session_user = None
        self.user = None
        self.perms = set()
        self.instance = None
        self.form_for_csrf = None
        self._data = None

    def absolute_url(self):
        """HttpRequest.build_absolute_uri()."""
        url = "http://%s%s" % (self.host, self.path)
        return url + ("?" + self.raw_query if self.raw_query else "")

    def rotate_csrf(self):
        self.csrf_rotated = compat.new_csrf_secret()

    def data(self):
        """DRF request.data, parsed on first use."""
        if self._data is None:
            self._data = drf.parse_body(self.body, self.headers.get("content-type"))
        return self._data


def _cookies(header):
    """django.http.cookie.parse_cookie."""
    out = {}
    for chunk in header.split(";"):
        if "=" in chunk:
            key, val = chunk.split("=", 1)
        else:
            key, val = "", chunk
        key, val = key.strip(), val.strip()
        if key or val:
            out[key] = unquote(val) if '"' not in val else val
    return out


def _cookie_header(name, value, max_age, http_only=True):
    expires = datetime.datetime.fromtimestamp(now().timestamp() + max_age, datetime.timezone.utc)
    if max_age == 0:
        expires = datetime.datetime(1970, 1, 1, tzinfo=datetime.timezone.utc)
    parts = [
        "%s=%s" % (name, value),
        "expires=%s" % expires.strftime("%a, %d %b %Y %H:%M:%S GMT"),
    ]
    if http_only:
        parts.append("HttpOnly")
    parts += ["Max-Age=%d" % max_age, "Path=/", "SameSite=Lax"]
    return "; ".join(parts)


def _empty_cookie(name):
    return '%s=""; expires=Thu, 01 Jan 1970 00:00:00 GMT; Max-Age=0; Path=/; SameSite=Lax' % name


async def run(request: Request, view, *args):
    body = await request.body()
    req = Req(request, body)
    return await run_in_threadpool(_run_sync, req, view, args)


def _run_sync(req, view, args):
    db = SessionLocal()
    try:
        _session_middleware_in(db, req)
        try:
            res = view(db, req, *args)
            db.commit()
        except IntegrityError:
            db.rollback()
            res = html.page_500()
        _session_middleware_out(db, req, res)
        db.commit()
        return res
    except Exception:
        db.rollback()
        raise
    finally:
        db.close()


def _session_middleware_in(db, req):
    """SessionMiddleware, RollingSessionMiddleware, AuthenticationMiddleware, AccessExpiry."""
    req.session = auth.Session(db, req.cookies.get("sessionid"))
    if req.session.data:
        refresh = req.session.get("session_refresh")
        if refresh:
            try:
                delta = int(now().timestamp()) - refresh
            except (TypeError, ValueError):
                delta = ROLLING_SESSION_REFRESH + 1
            if delta > ROLLING_SESSION_REFRESH:
                req.session["session_refresh"] = int(now().timestamp())
        else:
            req.session["session_refresh"] = int(now().timestamp())
    req.session_user = auth.session_user(db, req.session)
    if req.session_user is not None and auth.access_expired(db, req.session_user):
        auth.logout(req)
        req.session_user = None


def _session_middleware_out(db, req, res):
    """The response side: the CSRF cookie when it changed, then the session cookie (saved, or deleted)."""
    cookies = []
    if req.csrf_rotated:
        cookies.append(_cookie_header("csrftoken", req.csrf_rotated, CSRF_COOKIE_AGE))
    s = req.session
    had_cookie = "sessionid" in req.cookies
    if not s.data:
        if had_cookie:
            cookies.append(_empty_cookie("sessionid"))
    elif s.modified:
        if res.status_code != 500:
            s.save()
            cookies.append(_cookie_header("sessionid", s.key, SESSION_COOKIE_AGE))
    for c in cookies:
        res.headers.append("set-cookie", c)
    _middleware_headers(req, res)


def _middleware_headers(req, res):
    """The headers Baby Buddy's middleware stack adds to every answer, inner to outer: XFrameOptionsMiddleware
    (skipped for CommonMiddleware's own redirect, which returns before it), CsrfViewMiddleware (Vary: Cookie when it
    set the cookie), LocaleMiddleware (Content-Language, Vary: Accept-Language), SessionMiddleware (Vary: Cookie, the
    session is always read), SecurityMiddleware, CorsMiddleware (Vary: origin)."""
    h = res.headers
    if not getattr(res, "rwa_append_slash", False):
        h["X-Frame-Options"] = "DENY"
    vary = ["Cookie"] if req.csrf_rotated else []
    for v in ("Accept-Language", "Cookie", "origin"):
        if v not in vary:
            vary.append(v)
    h["Vary"] = ", ".join(vary)
    h["Content-Language"] = "en-US"
    h["X-Content-Type-Options"] = "nosniff"
    h["Referrer-Policy"] = "same-origin"
    h["Cross-Origin-Opener-Policy"] = "same-origin"


def never_cache(res):
    """django.views.decorators.cache.never_cache (the sign-in and sign-out views)."""
    res.headers["Expires"] = now().strftime("%a, %d %b %Y %H:%M:%S GMT")
    res.headers["Cache-Control"] = "max-age=0, no-cache, no-store, must-revalidate, private"
    return res


# --- DRF view plumbing -----------------------------------------------------------------------------------------------


def json_response(data, status=200, allow=None, headers=None):
    if data is None:
        res = Response(content=b"", status_code=status)
        del res.headers["content-type"]
    else:
        content = json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(",", ":")).encode()
        res = Response(content=content, status_code=status, media_type="application/json")
    if allow:
        res.headers["Allow"] = ", ".join(allow)
    for k, v in (headers or {}).items():
        res.headers[k] = v
    return res


def allowed(methods):
    """APIView.allowed_methods: the handlers, in Django's http_method_names order, HEAD after GET, then OPTIONS."""
    order = ["GET", "POST", "PUT", "PATCH", "DELETE"]
    out = [x for x in order if x in methods]
    if "GET" in methods:
        out.append("HEAD")
    return out + ["OPTIONS"]


def drf_view(methods, perm, handler):
    """APIView.dispatch: authenticate, check permissions, find the handler, run it; exceptions become DRF answers."""

    def view(db, req, *args):
        allow = allowed(methods)
        try:
            req.user, _how = auth.authenticate(db, req)
            req.perms = auth.permissions_of(db, req.user)
            perm(req)
            method = "GET" if req.method == "HEAD" else req.method
            if method not in methods:
                raise drf.MethodNotAllowed(req.method)
            data, status, headers = handler(db, req, *args)
            return json_response(data, status, allow, headers)
        except drf.APIException as exc:
            db.rollback()
            status = exc.status
            if isinstance(exc, (drf.NotAuthenticated, drf.AuthenticationFailed)):
                status = 403  # SessionAuthentication comes first and has no WWW-Authenticate challenge
            return json_response(exc.body(), status, allow, exc.headers)

    return view


def model_perm(resource):
    return lambda req: auth.check_model_permission(req, resource.app_label, resource.perm_model)


def authenticated_only(req):
    """DjangoModelPermissions on the API root, which sets _ignore_model_permissions."""
    if req.user is None:
        raise drf.NotAuthenticated()


# --- lists, lookups and filters --------------------------------------------------------------------------------------


def _filter_clean(db, f, raw):
    if f.kind == "number":
        return drf.clean_number(raw)
    if f.kind == "char":
        return raw
    if f.kind == "choice":
        if raw not in f.choices:
            raise drf.FilterError("Select a valid choice. %s is not one of the available choices." % raw)
        return raw
    if f.kind == "bool":
        return drf.clean_bool(raw)
    if f.kind == "date":
        return drf.clean_date(raw)
    if f.kind == "time":
        return drf.clean_time(raw)
    if f.kind == "iso":
        return drf.clean_iso_datetime(raw)
    if f.kind in ("child", "user"):
        model = m.CoreChild if f.kind == "child" else m.AuthUser
        try:
            row = db.get(model, int(raw))
        except (TypeError, ValueError, OverflowError):
            row = None
        if row is None:
            raise drf.FilterError("Select a valid choice. That choice is not one of the available choices.")
        return row.id
    if f.kind == "tags":
        return [v.strip() for v in raw.split(",") if v.strip()] if raw else None
    raise AssertionError(f.kind)


def filtered(db, req, resource, query):
    """DjangoFilterBackend: the filter form, all errors at once (400), then each filter in order."""
    errors, cleaned = {}, []
    for f in resource.filters:
        values = req.query.get(f.name)
        raw = values[-1] if values else ""
        if raw == "" and f.kind != "bool":
            continue
        try:
            value = _filter_clean(db, f, raw)
        except drf.FilterError as e:
            errors[f.name] = [e.message]
            continue
        if value is None:
            continue
        cleaned.append((f, value))
    if errors:
        raise drf.ValidationError(errors)
    model = resource.model
    for f, value in cleaned:
        if f.kind == "tags":
            ct = core.content_type_id(db, "core", resource.ct_model)
            query = (
                query.join(m.CoreTagged, (m.CoreTagged.object_id == model.id) & (m.CoreTagged.content_type_id == ct))
                .join(m.CoreTag, m.CoreTag.id == m.CoreTagged.tag_id)
                .where(m.CoreTag.name.in_(value))
            )
            continue
        column = {"child": "child_id", "user": "user_id"}.get(f.kind, f.column)
        if column == "end" and not hasattr(model, "end"):
            continue
        col = getattr(model, column)
        if f.op == "lte":
            query = query.where(col <= value)
        elif f.op == "gte":
            query = query.where(col >= value)
        else:
            query = query.where(col == value)
    return query


def ordered(req, resource, query):
    terms = drf.ordering_terms(req.query, resource.ordering_fields, resource.ordering)
    model = resource.model
    clauses = []
    for t in terms:
        desc = t.startswith("-")
        name = t[1:] if desc else t
        if name == "child":
            # order_by("child") follows Child's Meta.ordering: last_name, first_name
            query = query.join(m.CoreChild, m.CoreChild.id == model.child_id)
            cols = [m.CoreChild.last_name, m.CoreChild.first_name]
        elif name == "duration" and resource is BY_PREFIX["timers"]:
            continue
        else:
            cols = [getattr(model, name)]
        for c in cols:
            clauses.append(c.desc() if desc else c.asc())
    return query.order_by(*clauses) if clauses else query


def get_object(db, req, resource, lookup):
    """GenericAPIView.get_object: the filtered queryset, then the lookup; 404 like DRF."""
    q = filtered(db, req, resource, resource.base_query(db))
    if resource.lookup == "slug":
        q = q.where(resource.model.slug == lookup)
    else:
        try:
            pk = int(lookup)
            if pk > 2147483647 or pk < -2147483648:
                raise ValueError
        except ValueError:
            raise drf.NotFound()
        q = q.where(resource.model.id == pk)
    row = db.scalars(q.limit(1)).first()
    if row is None:
        raise drf.NotFound("No %s matches the given query." % resource.object_name)
    return row


# --- create, update, delete ------------------------------------------------------------------------------------------


def run_serializer(db, req, resource, instance, partial):
    data, is_form = req.data()
    fields = resource.fields(db, req)
    for f in fields:
        if isinstance(f, drf.TagListField):
            current = core.tag_names(db, core.content_type_id(db, "core", resource.ct_model), instance.id) if instance else ()
            f.extra_validate = _tags_validator(db, req, current)
    attrs = drf.validate_fields(fields, data, partial=partial, is_form=is_form)
    try:
        return resource.validate(db, req, attrs, instance, partial)
    except drf.ModelValidationError as e:
        raise drf.ValidationError(drf.serializer_error(e))


def _tags_validator(db, req, current):
    def check(tags):
        core.check_tag_assignment(db, req, tags, current)
        return tags

    return check


def save(db, req, resource, attrs, instance):
    """serializer.save(): create or update the row, tags after it, then the post_save webhook event."""
    tags = attrs.pop("tags", None)
    timer = attrs.pop("_timer", None)
    if timer is not None:
        timer = db.get(m.CoreTimer, timer.id, with_for_update=True)
        if timer is None:
            raise drf.ValidationError({"timer": ["This timer no longer exists."]})
    values = {}
    for k, v in attrs.items():
        if k == "child":
            values["child_id"] = v.id if v is not None else None
        elif k == "user" and resource.model is m.CoreTimer:
            values["user_id"] = v.id
        else:
            values[k] = v
    created = instance is None
    merged = resource.merged({}, instance) if instance is not None else {}
    merged.update(values)
    resource.before_save(db, merged, instance)
    if created:
        cols = {c.key for c in resource.model.__table__.columns}
        row = resource.model(**{k: v for k, v in merged.items() if k in cols and k != "id"})
        db.add(row)
    else:
        row = instance
        for k, v in merged.items():
            if k != "id":
                setattr(row, k, v)
    db.flush()
    if resource.event_name:
        core.record_event(db, resource.event_name, row.id, "created" if created else "updated")
    if tags is not None:
        core.set_tags(db, core.content_type_id(db, "core", resource.ct_model), row.id, tags)
    if timer is not None:
        _delete_timer(db, timer)
    return row


def _delete_timer(db, timer):
    db.delete(timer)
    db.flush()
    core.record_event(db, "timer", timer.id, "deleted")


def destroy(db, resource, row):
    """Model.delete(): Django's collector deletes what cascades, then the row; post_delete events for watched rows."""
    if resource.prefix == "children":
        _delete_child(db, row)
        return
    if resource.taggable:
        core.delete_tagged(db, core.content_type_id(db, "core", resource.ct_model), row.id)
    if resource.model is m.WebhooksWebhookendpoint:
        # WebhookEvent.endpoint is on_delete=CASCADE: Django's collector deletes the queued events first
        db.execute(delete(m.WebhooksWebhookevent).where(m.WebhooksWebhookevent.endpoint_id == row.id))
    if resource.model is m.CoreTag:
        db.execute(delete(m.CoreTagged).where(m.CoreTagged.tag_id == row.id))
    oid = row.id
    db.delete(row)
    db.flush()
    if resource.event_name:
        core.record_event(db, resource.event_name, oid, "deleted")


# the models that point at a child, in the order Django's collector deletes them (dependents first, by model name)
CHILD_DEPENDENTS = [
    ("app_data", m.CoreAppdata, None),
    ("bmi", m.CoreBmi, "bmi"),
    ("diaperchange", m.CoreDiaperchange, "diaperchange"),
    ("feeding", m.CoreFeeding, "feeding"),
    ("head_circumference", m.CoreHeadcircumference, "headcircumference"),
    ("height", m.CoreHeight, "height"),
    ("medication", m.CoreMedication, "medication"),
    ("note", m.CoreNote, "note"),
    ("pumping", m.CorePumping, "pumping"),
    ("sleep", m.CoreSleep, "sleep"),
    ("temperature", m.CoreTemperature, "temperature"),
    ("timer", m.CoreTimer, None),
    ("tummytime", m.CoreTummytime, "tummytime"),
    ("weight", m.CoreWeight, "weight"),
]


def _delete_child(db, child):
    deleted = []
    for name, model, ct_model in CHILD_DEPENDENTS:
        for row in db.scalars(select(model).where(model.child_id == child.id).order_by(model.id)).all():
            if ct_model:
                core.delete_tagged(db, core.content_type_id(db, "core", ct_model), row.id)
            deleted.append((name, row.id))
            db.delete(row)
    cid = child.id
    db.delete(child)
    db.flush()
    for name, oid in deleted:
        core.record_event(db, name, oid, "deleted")
    core.record_event(db, "child", cid, "deleted")


# --- the viewsets ----------------------------------------------------------------------------------------------------


def list_handler(resource):
    def handler(db, req):
        q = ordered(req, resource, filtered(db, req, resource, resource.base_query(db)))
        page = drf.Page(req.query, req.absolute_url(), PAGE_SIZE)
        count = db.scalar(select(func.count()).select_from(q.order_by(None).subquery()))
        rows = [] if count == 0 or page.offset > count else db.scalars(q.offset(page.offset).limit(page.limit)).all()
        return page.envelope(count, [resource.represent(db, r) for r in rows]), 200, None

    return handler


def list_view(resource):
    get = list_handler(resource)

    def handler(db, req):
        if req.method in ("GET", "HEAD"):
            return get(db, req)
        return create(db, req, resource)

    return drf_view(resource.methods_list, model_perm(resource), handler)


def create(db, req, resource):
    req.instance = None
    attrs = run_serializer(db, req, resource, None, partial=False)
    if resource is BY_PREFIX["caregivers"]:
        row = _create_caregiver(db, attrs)
        data = resource.represent(db, row)
        data["api_key"] = token_for(db, row.id).key
        return data, 201, None
    row = save(db, req, resource, attrs, None)
    data = resource.represent(db, row)
    headers = None
    if "url" in data:
        # CreateModelMixin.get_success_headers: a `url` field (api_settings.URL_FIELD_NAME) becomes the Location
        headers = {"Location": str(data["url"])}
    if resource is BY_PREFIX["webhook-endpoints"]:
        data["secret"] = row.secret
    return data, 201, headers


def detail_view(resource):
    def handler(db, req, lookup):
        row = get_object(db, req, resource, lookup)
        req.instance = row
        if req.method in ("GET", "HEAD"):
            return resource.represent(db, row), 200, None
        if req.method in ("PATCH", "PUT"):
            attrs = run_serializer(db, req, resource, row, partial=req.method == "PATCH")
            if resource is BY_PREFIX["caregivers"]:
                _update_caregiver(db, row, attrs)
            elif resource is BY_PREFIX["timers"]:
                _update_timer(db, req, row, attrs)
            else:
                save(db, req, resource, attrs, row)
            return resource.represent(db, row), 200, None
        destroy(db, resource, row)
        return None, 204, None

    return drf_view(resource.methods_detail, model_perm(resource), handler)


def _update_timer(db, req, row, attrs):
    """TimerSerializer.update: the stored row, locked; the owner rule checked again."""
    row = db.get(m.CoreTimer, row.id, with_for_update=True)
    user = attrs.get("user")
    if user is not None and user.id != row.user_id and not auth.has_perm(req, "core.delete_timer"):
        raise drf.PermissionDenied("You do not have permission to change the user of a timer.")
    save(db, req, BY_PREFIX["timers"], attrs, row)


def restart_view():
    resource = BY_PREFIX["timers"]

    def handler(db, req, lookup):
        row = get_object(db, req, resource, lookup)
        row.start = now()
        db.flush()
        core.record_event(db, "timer", row.id, "updated")
        return resource.represent(db, row), 200, None

    return drf_view(("PATCH",), model_perm(resource), handler)


def _create_caregiver(db, attrs):
    """CaregiverSerializer.create: create_user, the caregiver group, the settings row, the expiry."""
    expires = attrs.pop("access_expires", None)
    email = attrs.get("email", "")
    user = m.AuthUser(
        username=__import__("unicodedata").normalize("NFKC", attrs["username"]),
        email=normalize_email(email),
        first_name=attrs.get("first_name", ""),
        last_name=attrs.get("last_name", ""),
        password=compat.make_password(compat.get_random_string(43) if email else None),
        is_superuser=False,
        is_staff=False,
        is_active=attrs.get("is_active", True),
        date_joined=now(),
        last_login=None,
    )
    db.add(user)
    db.flush()
    db.add(new_settings(user.id))
    db.flush()
    group = db.scalar(select(m.AuthGroup).where(m.AuthGroup.name == CAREGIVER_GROUP_NAME))
    db.add(m.AuthUserGroups(user_id=user.id, group_id=group.id))
    s = db.scalar(select(m.BabybuddySettings).where(m.BabybuddySettings.user_id == user.id))
    s.access_expires = expires
    db.flush()
    return user


def normalize_email(email):
    from .resources import normalize_email as n

    return n(email or "")


def _update_caregiver(db, user, attrs):
    has_expiry = "access_expires" in attrs
    expires = attrs.pop("access_expires", None)
    for k, v in attrs.items():
        setattr(user, k, v)
    db.flush()
    if user.email and not compat.has_usable_password(user.password):
        user.password = compat.make_password(compat.get_random_string(43))
    if has_expiry:
        s = db.scalar(select(m.BabybuddySettings).where(m.BabybuddySettings.user_id == user.id))
        s.access_expires = expires
    db.flush()


def profile_view():
    def perm(req):
        auth.check_model_permission(req, "babybuddy", "settings")

    def handler(db, req):
        s = db.scalar(select(m.BabybuddySettings).where(m.BabybuddySettings.user_id == req.user.id))
        if s is None:
            raise drf.NotFound("No Settings matches the given query.")
        u = req.user
        return (
            {
                "user": {
                    "id": u.id,
                    "username": u.username,
                    "first_name": u.first_name,
                    "last_name": u.last_name,
                    "email": u.email,
                    "is_staff": u.is_staff,
                },
                "language": s.language,
                "timezone": s.timezone,
                "api_key": token_for(db, u.id).key,
            },
            200,
            None,
        )

    return drf_view(("GET",), perm, handler)


ROOT = [r.prefix for r in sorted(RESOURCES, key=lambda r: r.prefix)]


def root_view():
    def handler(db, req):
        base = "http://%s/api/" % req.host
        out = {p: base + p + "/" for p in ROOT}
        out["profile"] = base + "profile"
        out["schema"] = base + "schema"
        return out, 200, None

    return drf_view(("GET",), authenticated_only, handler)


# --- sign-in and sign-out (django.contrib.auth.views, with CsrfViewMiddleware) ---------------------------------------


def _form(req):
    """request.POST of a Django view: a form body, else empty."""
    media = (req.headers.get("content-type") or "").split(";")[0].strip().lower()
    if req.method == "POST" and media == "application/x-www-form-urlencoded" and req.body:
        return drf.parse_body(req.body, media)[0]
    return {}


def _django_csrf(req):
    """CsrfViewMiddleware.process_view runs before the view, so an unsafe method is checked before it is refused."""
    reason = auth.csrf_reason(req, _form(req))
    return html.csrf_failure(no_cookie=reason == "CSRF cookie not set.") if reason else None


def login_view(db, req):
    rejected = _django_csrf(req)
    if rejected:
        return rejected
    return never_cache(_login_view(db, req))


def _login_view(db, req):
    if req.method not in ("GET", "POST", "HEAD"):
        return html.not_allowed(["GET", "POST", "HEAD", "OPTIONS"])
    if req.method != "POST":
        return html.login_form_not_ported()
    form = _form(req)
    username, password = form.get("username", ""), form.get("password", "")
    user = auth.authenticate_password(db, username, password) if username and password else None
    if user is None:
        return html.login_form_not_ported(status=200)
    auth.login(db, req, user)
    _access_log(db, req, user)
    target = form.get("next") or ""
    if not (target.startswith("/") and not target.startswith("//")):
        target = "/"
    return html.redirect(target)


def _access_log(db, req, user):
    """django-axes: one AccessLog row per successful sign-in."""
    db.add(
        m.AxesAccesslog(
            user_agent=req.headers.get("user-agent", "<unknown>")[:255],
            ip_address="127.0.0.1",
            username=user.username,
            http_accept=req.headers.get("accept", "<unknown>")[:1025],
            path_info=req.path,
            attempt_time=now(),
            logout_time=None,
            session_hash="",
        )
    )
    db.flush()


def logout_view(db, req):
    rejected = _django_csrf(req)
    if rejected:
        return rejected
    return never_cache(_logout_view(db, req))


def _logout_view(db, req):
    if req.method != "POST":
        return html.not_allowed(["POST", "OPTIONS"])
    user = req.session_user
    if user is not None:
        log = db.scalars(
            select(m.AxesAccesslog)
            .where(m.AxesAccesslog.username == user.username, m.AxesAccesslog.logout_time.is_(None))
            .order_by(m.AxesAccesslog.attempt_time.desc())
        ).all()
        for row in log:
            row.logout_time = now()
    auth.logout(req)
    return html.redirect(LOGOUT_REDIRECT_URL)


# --- routes ----------------------------------------------------------------------------------------------------------

LOOKUP_OK = __import__("re").compile(r"^[^/.]+$")


@app.api_route("/api/", methods=ALL_METHODS)
async def api_root(request: Request):
    return await run(request, root_view())


@app.api_route("/api/profile", methods=ALL_METHODS)
async def api_profile(request: Request):
    return await run(request, profile_view())


@app.api_route("/api/auth/login/", methods=ALL_METHODS)
async def api_login(request: Request):
    return await run(request, login_view)


@app.api_route("/api/auth/logout/", methods=ALL_METHODS)
async def api_logout(request: Request):
    return await run(request, logout_view)


@app.api_route("/api/timers/{pk}/restart/", methods=ALL_METHODS)
async def api_timer_restart(request: Request, pk: str):
    if not LOOKUP_OK.match(pk):
        return await run(request, _not_found)
    return await run(request, restart_view(), pk)


@app.api_route("/api/{prefix}/", methods=ALL_METHODS)
async def api_list(request: Request, prefix: str):
    resource = BY_PREFIX.get(prefix)
    if resource is None:
        return await run(request, _not_found)
    return await run(request, list_view(resource))


@app.api_route("/api/{prefix}/{lookup}/", methods=ALL_METHODS)
async def api_detail(request: Request, prefix: str, lookup: str):
    resource = BY_PREFIX.get(prefix)
    if resource is None or not LOOKUP_OK.match(lookup):
        return await run(request, _not_found)
    return await run(request, detail_view(resource), lookup)


def _not_found(db, req):
    """Django's 404, after CommonMiddleware's APPEND_SLASH."""
    if not req.path.endswith("/") and _resolves(req.path + "/"):
        target = req.path + "/" + ("?" + req.raw_query if req.raw_query else "")
        res = html.redirect(target, permanent=True)
        res.rwa_append_slash = True
        return res
    return html.page_404(req.path)


def _resolves(path):
    parts = path.strip("/").split("/")
    if parts[:1] != ["api"]:
        return False
    rest = parts[1:]
    if rest in ([], ["profile"], ["auth", "login"], ["auth", "logout"]):
        return rest != ["profile"]  # /api/profile/ itself does not resolve
    if len(rest) == 1:
        return rest[0] in BY_PREFIX
    if len(rest) == 2:
        return rest[0] in BY_PREFIX and bool(LOOKUP_OK.match(rest[1]))
    if len(rest) == 3:
        return rest[0] == "timers" and rest[2] == "restart" and bool(LOOKUP_OK.match(rest[1]))
    return False


@app.exception_handler(StarletteHTTPException)
async def not_found(request: Request, exc: StarletteHTTPException):
    return await run(request, _not_found)
