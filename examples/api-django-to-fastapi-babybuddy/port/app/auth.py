"""Sessions, CSRF, API keys and model permissions, as Django and DRF do them for Baby Buddy.

The session cookie, the session table rows, the CSRF cookie and the password hashes keep Django's formats
(`compat.py`), so a user signed in on the original stays signed in on the port.
"""

import datetime

from sqlalchemy import select

from . import compat
from .clock import now
from .drf import AuthenticationFailed, NotAuthenticated, PermissionDenied
from .schema import (
    AuthGroupPermissions,
    AuthPermission,
    AuthUser,
    AuthUserGroups,
    AuthUserUserPermissions,
    AuthtokenToken,
    BabybuddySettings,
    DjangoContentType,
    DjangoSession,
)
from .settings import SESSION_COOKIE_AGE

SESSION_SALT = "django.contrib.sessions.SessionStore"
BACKEND = "django.contrib.auth.backends.ModelBackend"
SAFE_METHODS = ("GET", "HEAD", "OPTIONS", "TRACE")


class Session:
    """django.contrib.sessions.backends.db.SessionStore, enough of it for sign-in, sign-out and reading."""

    def __init__(self, db, key):
        self.db = db
        self.key = None
        self.data = {}
        self.modified = False
        self.flushed = False
        self.expiry = None
        if key:
            row = self.db.get(DjangoSession, key)
            if row is not None and row.expire_date > now():
                try:
                    self.data = compat.signing_loads(row.session_data, SESSION_SALT)
                    self.key = key
                except (compat.BadSignature, ValueError):
                    self.data = {}

    def __setitem__(self, k, v):
        self.data[k] = v
        self.modified = True

    def get(self, k, default=None):
        return self.data.get(k, default)

    def cycle_key(self):
        """Keep the data under a new key (login)."""
        if self.key:
            row = self.db.get(DjangoSession, self.key)
            if row is not None:
                self.db.delete(row)
                self.db.flush()
        self.key = None
        self.modified = True

    def flush(self):
        if self.key:
            row = self.db.get(DjangoSession, self.key)
            if row is not None:
                self.db.delete(row)
                self.db.flush()
        self.data = {}
        self.key = None
        self.modified = True
        self.flushed = True

    def save(self):
        if self.key is None:
            while True:
                key = compat.get_random_string(32, "abcdefghijklmnopqrstuvwxyz0123456789")
                if self.db.get(DjangoSession, key) is None:
                    break
            self.key = key
        expire = now() + datetime.timedelta(seconds=SESSION_COOKIE_AGE)
        data = compat.signing_dumps(self.data, SESSION_SALT, compress=True)
        row = self.db.get(DjangoSession, self.key)
        if row is None:
            self.db.add(DjangoSession(session_key=self.key, session_data=data, expire_date=expire))
        else:
            row.session_data = data
            row.expire_date = expire
        self.db.flush()


def session_user(db, session):
    """AuthenticationMiddleware: the signed-in user of the session, or None (django.contrib.auth.get_user)."""
    uid = session.get("_auth_user_id")
    if uid is None or session.get("_auth_user_backend") != BACKEND:
        return None
    try:
        user = db.get(AuthUser, int(uid))
    except (TypeError, ValueError):
        return None
    if user is None or not user.is_active:
        return None
    if not compat.constant_time_compare(session.get("_auth_user_hash", ""), compat.session_auth_hash(user.password)):
        session.flush()
        return None
    return user


def login(db, req, user):
    """django.contrib.auth.login: a new session key, the user in it, a new CSRF secret, last_login."""
    session = req.session
    if session.get("_auth_user_id") is not None and session.get("_auth_user_id") != str(user.id):
        session.flush()
    else:
        session.cycle_key()
    session["_auth_user_id"] = str(user.id)
    session["_auth_user_backend"] = BACKEND
    session["_auth_user_hash"] = compat.session_auth_hash(user.password)
    req.rotate_csrf()
    user.last_login = now()
    db.flush()


def logout(req):
    req.session.flush()


def authenticate_password(db, username, password):
    """ModelBackend.authenticate."""
    user = db.scalar(select(AuthUser).where(AuthUser.username == username))
    if user is None:
        compat.make_password(password)  # the same work for an unknown name (Django runs the hasher once)
        return None
    if compat.check_password(password, user.password) and user.is_active:
        return user
    return None


def access_expired(db, user):
    s = db.scalar(select(BabybuddySettings).where(BabybuddySettings.user_id == user.id))
    return s is not None and s.access_expires is not None and s.access_expires <= now()


# --- DRF authentication (SessionAuthentication, then api.authentication.TokenAuthentication) -------------------------


def csrf_reason(req, form=None):
    """CsrfViewMiddleware.process_view for an unsafe method: the reason it rejects the request, or None."""
    if req.method in SAFE_METHODS:
        return None
    cookie = req.cookies.get("csrftoken")
    secret = None
    if cookie is not None:
        try:
            compat.check_token_format(cookie)
        except compat.InvalidTokenFormat as exc:
            req.rotate_csrf()
            return "CSRF cookie %s." % exc.reason
        secret = compat.unmask_cipher_token(cookie) if len(cookie) == compat.CSRF_TOKEN_LENGTH else cookie
    if secret is None:
        return "CSRF cookie not set."
    token, source = "", "POST"
    if req.method == "POST" and form is not None:
        token = form.get("csrfmiddlewaretoken", "")
    if token == "":
        if "x-csrftoken" not in req.headers:
            return "CSRF token missing."
        token = req.headers["x-csrftoken"]
        source = "the 'X-Csrftoken' HTTP header"
    try:
        compat.check_token_format(token)
    except compat.InvalidTokenFormat as exc:
        return "CSRF token from %s %s." % (source, exc.reason)
    if not compat.does_token_match(token, secret):
        return "CSRF token from %s incorrect." % source
    return None


def authenticate(db, req):
    """Request.user in a DRF view: (user, how) or (None, None). Raises like DRF does."""
    user = req.session_user
    if user is not None and user.is_active:
        form = None
        if req.method == "POST":
            # CsrfViewMiddleware reads request.POST on a POST, and DRF's request parses the body for it: a body that
            # does not parse is a 400 (or 415) before CSRF is checked; a JSON body has no form token
            data, is_form = req.data()
            form = data if is_form else {}
        reason = csrf_reason(req, form)
        if reason:
            raise PermissionDenied("CSRF Failed: %s" % reason)
        return user, "session"
    header = req.headers.get("authorization", "")
    parts = header.encode("latin-1", "replace").split()
    if not parts or parts[0].lower() != b"token":
        return None, None
    if len(parts) == 1:
        raise AuthenticationFailed("Invalid token header. No credentials provided.")
    if len(parts) > 2:
        raise AuthenticationFailed("Invalid token header. Token string should not contain spaces.")
    try:
        key = parts[1].decode()
    except UnicodeError:
        raise AuthenticationFailed("Invalid token header. Token string should not contain invalid characters.")
    token = db.get(AuthtokenToken, key)
    if token is None:
        raise AuthenticationFailed("Invalid token.")
    user = db.get(AuthUser, token.user_id)
    if not user.is_active:
        raise AuthenticationFailed("User inactive or deleted.")
    if access_expired(db, user):
        raise AuthenticationFailed("Your access has expired.")
    return user, "token"


# --- permissions (ModelBackend.has_perm) -----------------------------------------------------------------------------


def permissions_of(db, user):
    if user is None or not user.is_active:
        return set()
    if user.is_superuser:
        return None  # every permission
    q_user = (
        select(DjangoContentType.app_label, AuthPermission.codename)
        .join(AuthPermission, AuthPermission.content_type_id == DjangoContentType.id)
        .join(AuthUserUserPermissions, AuthUserUserPermissions.permission_id == AuthPermission.id)
        .where(AuthUserUserPermissions.user_id == user.id)
    )
    q_group = (
        select(DjangoContentType.app_label, AuthPermission.codename)
        .join(AuthPermission, AuthPermission.content_type_id == DjangoContentType.id)
        .join(AuthGroupPermissions, AuthGroupPermissions.permission_id == AuthPermission.id)
        .join(AuthUserGroups, AuthUserGroups.group_id == AuthGroupPermissions.group_id)
        .where(AuthUserGroups.user_id == user.id)
    )
    rows = list(db.execute(q_user).all()) + list(db.execute(q_group).all())
    return {"%s.%s" % (app_label, codename) for app_label, codename in rows}


def has_perm(req, perm):
    perms = req.perms
    return perms is None or perm in perms


# BabyBuddyDjangoModelPermissions.perms_map: PUT is left out on purpose, so it answers 405 for every signed-in user.
PERMS_MAP = {
    "GET": "view",
    "OPTIONS": "add",
    "HEAD": None,
    "POST": "add",
    "PATCH": "change",
    "DELETE": "delete",
}


def check_model_permission(req, app_label, model_name):
    """DjangoModelPermissions.has_permission, then APIView.permission_denied."""
    from .drf import MethodNotAllowed

    if req.user is None:
        raise NotAuthenticated()
    if req.method not in PERMS_MAP:
        raise MethodNotAllowed(req.method)
    action = PERMS_MAP[req.method]
    if action is not None and not has_perm(req, "%s.%s_%s" % (app_label, action, model_name)):
        raise PermissionDenied()
