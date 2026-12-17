---
when: phase=plan|port|fix
evidence: test/fixtures/detect/django/mysite/settings.py
---
# Django: leaving (the original is Django)

Behaviour Django and DRF give for free that a port drops unless you keep it. Pack rules for the pair come after these.

## keep.01 Keep the APPEND_SLASH redirect
- level: must
- check: G16

With `CommonMiddleware` and `APPEND_SLASH = True` (the default), a `GET` to `/api/posts` that only matches `/api/posts/` answers a 301 redirect to it.
Do: serve the path with `/` and redirect the form without it, as the original's responses show.
Don't: serve both forms with 200, or answer 404 to the form without `/`.

## keep.02 Keep the DRF validation body
- level: must
- check: G16

A serializer error answers 400 with an object keyed by field, each a list of messages (`{"title": ["This field is required."]}`); errors not tied to a field go under `non_field_errors`.
Do: copy the keys and messages from the original's responses for each invalid request.
Don't: answer 422 or a single `message` string.

## keep.03 Keep the DRF detail body and the auth statuses
- level: must
- check: G16

DRF errors answer `{"detail": "..."}`. An unauthenticated request answers 401 or 403 depending on the first authentication class.
Do: copy the status and the `detail` text of every auth probe from the original's responses.
Don't: change a 403 to 401 because the client is not signed in.

## keep.04 Keep the pagination envelope
- level: should
- check: review

With `DEFAULT_PAGINATION_CLASS` set, lists answer `{"count", "next", "previous", "results"}`. `next` and `previous` are absolute URLs built from the request's host.

## keep.05 Keep the DRF date format
- level: should
- check: review

DRF writes a `DateTimeField` as ISO 8601 and writes UTC as `Z`, unless `DATETIME_FORMAT` says otherwise.

## keep.06 Keep CSRF and the HTML error pages
- level: should
- check: review

Session-authenticated unsafe requests without the CSRF token answer 403. Views outside DRF answer HTML 404 and 500 pages with `DEBUG = False`.

## keep.07 Keep the browsable API out of the comparison
- level: should
- check: review

DRF renders HTML when the client sends `Accept: text/html`. Send `Accept: application/json` from the proof.
