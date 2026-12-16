---
when: phase=scaffold|port|fix
evidence: test/fixtures/detect/django
---
# Django: arriving (the port is Django)

## setup.01 Start with gunicorn on a PORT variable
- level: must
- check: G8

Serve the WSGI app with gunicorn, `DEBUG = False`, and `ALLOWED_HOSTS` holding `127.0.0.1` and `localhost`.
Do: `gunicorn mysite.wsgi:application --bind 0.0.0.0:$PORT --workers 1`.
Don't: use `runserver` with the autoreloader or hard-code the original's port; both sides run at once.
Why: with `DEBUG = False` and a host missing from `ALLOWED_HOSTS`, every request answers 400.

## setup.02 Reset with the original's data
- level: must
- check: G9

The `reset` command runs `flush --noinput`, `migrate` and `loaddata` of a fixture holding the original's seed rows with their primary keys.
Do: `python manage.py flush --noinput && python manage.py migrate && python manage.py loaddata seed.json`.
Don't: seed through the API; ids and timestamps drift.

## setup.03 Shape errors like the original
- level: must
- check: G16

Set `REST_FRAMEWORK["EXCEPTION_HANDLER"]` for DRF views, and `handler404` and `handler500` in the root `urls.py` for the rest, to return the original's status, content type and body.
Do: copy the shape from the original's handler or from the findings of the first run.
Don't: leave DRF's `{"detail": ...}` where the original answers another shape.

## setup.04 Match the original's authentication and CSRF
- level: should
- check: review

Set `DEFAULT_AUTHENTICATION_CLASSES` to the original's scheme. `SessionAuthentication` enforces CSRF on unsafe methods; leave it out for a token-only original.

## routes.01 Write the original's paths exactly
- level: must
- check: G16

Mount each prefix with `include()` and write patterns without a final `/` when the original has none.
Do: `DefaultRouter(trailing_slash=False)` and `APPEND_SLASH = False` for an original that serves `/api/posts`.
Don't: keep the default slash, which turns every original path into a 301.

## routes.02 Limit viewsets to the original's methods
- level: should
- check: review

Use `http_method_names` or the matching mixins so a method the original rejects answers 405. Remove the `DefaultRouter` root view when the original answers 404 at the prefix.
