"""Settings, read from the environment like the original's `babybuddy/settings/base.py`."""

import os

# The original's SECRET_KEY signs sessions and the session auth hash: the port uses the same value so both read the
# same cookies.
SECRET_KEY = os.environ.get("SECRET_KEY") or ""
DATABASE_URL = os.environ.get("DATABASE_URL", "postgresql+psycopg://postgres@127.0.0.1:5432/babybuddy")
if DATABASE_URL.startswith("postgres://"):
    DATABASE_URL = "postgresql+psycopg://" + DATABASE_URL[len("postgres://") :]
elif DATABASE_URL.startswith("postgresql://"):
    DATABASE_URL = "postgresql+psycopg://" + DATABASE_URL[len("postgresql://") :]

PAGE_SIZE = 100  # REST_FRAMEWORK["PAGE_SIZE"]
CAREGIVER_GROUP_NAME = "caregiver"  # BABY_BUDDY["CAREGIVER_GROUP_NAME"]
READ_ONLY_GROUP_NAME = "read_only"  # BABY_BUDDY["READ_ONLY_GROUP_NAME"]

SESSION_COOKIE_NAME = "sessionid"
SESSION_COOKIE_AGE = 60 * 60 * 24 * 7 * 2  # Django default, two weeks
ROLLING_SESSION_REFRESH = 86400
CSRF_COOKIE_NAME = "csrftoken"
CSRF_COOKIE_AGE = 60 * 60 * 24 * 7 * 52  # Django default, one year
LOGIN_REDIRECT_URL = "/"  # "babybuddy:root-router"
LOGOUT_REDIRECT_URL = "/login/"  # "babybuddy:login"
