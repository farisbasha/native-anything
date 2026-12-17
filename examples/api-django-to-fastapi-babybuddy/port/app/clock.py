"""django.utils.timezone.now (USE_TZ = True): an aware UTC datetime."""

import datetime


def now():
    return datetime.datetime.now(datetime.timezone.utc)


def localdate():
    """timezone.localdate() in the active time zone, which is UTC for every account here."""
    return now().date()
