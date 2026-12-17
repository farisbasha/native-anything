---
when: phase=port|fix, mode=api, area=routing|errors|auth
level: should
check: review
evidence: examples/api-django-to-fastapi-babybuddy/port/app/main.py
---
# Django REST framework views to FastAPI

A DRF view runs authentication, permissions and only then the method; its errors are JSON with a `detail`. Port the
order, not only the answers. Sample: Baby Buddy (`examples/api-django-to-fastapi-babybuddy`), port log entries 8 to 11, 16 and 18
(`packs/django-to-fastapi/proof/babybuddy/PORT-LOG.md`).

| id | Django REST framework | FastAPI port | Why |
|---|---|---|---|
| drf.01 | `SessionAuthentication` listed before `TokenAuthentication` | answer every 401 as 403 with the same `detail`, no `WWW-Authenticate` | `APIView.handle_exception` asks the first authenticator for a challenge; the session class has none, so DRF changes the status. |
| drf.02 | `DjangoModelPermissions` in `initial()` | check the permission before looking up the method: anonymous 403 "Authentication credentials were not provided.", a method missing from `perms_map` 405, an unrouted method (`DELETE` on a list) needs its permission first | Baby Buddy leaves `PUT` out of its map: every signed-in `PUT` is 405, an anonymous one 403. |
| drf.03 | `APIView.default_response_headers` | `Allow` on every answer of the view, errors included: the handlers in Django's method order, `HEAD` after `GET`, `OPTIONS` last | A list is `GET, POST, HEAD, OPTIONS`; a detail `GET, PUT, PATCH, DELETE, HEAD, OPTIONS`. |
| drf.04 | `GenericAPIView.get_object` | run the list filters before the lookup; a pk that is not an integer is `{"detail": "Not found."}`, a missing row `No <Model> matches the given query.` | `?child=` narrows a detail URL too, and a bad filter value is a 400 there. |
| drf.05 | `serializer.validate()` calling `model.clean()` | collect field errors first (every field, one pass), then run `clean()`: `{field: msg}` becomes `{field: [msg]}`, a plain message `non_field_errors`; a Django `PermissionDenied` inside validation is a 403 with its text | DRF converts `DjangoValidationError` with `as_serializer_error`; a permission error stops the validation midway. |
| drf.06 | `CreateModelMixin.get_success_headers` | when the created object has a field named `url`, send it as `Location` | A webhook endpoint's 201 carries the endpoint's own URL. |
| drf.07 | Django `CommonMiddleware` (`APPEND_SLASH`) | turn off Starlette's `redirect_slashes`; in the 404 handler answer 301 with the relative slashed path when it resolves, else Django's 404 page | Starlette sends 307 with an absolute URL. |
| drf.08 | `Response(status=204)` | no body and no `Content-Type` | DRF deletes the header when the rendered body is empty. |
| drf.09 | DRF parsers (JSON, form, multipart) | parse the body yourself: `JSON parse error - <json message>`, 415 `Unsupported media type "<type>" in request.`, form bodies accepted | FastAPI's own 422 is never DRF's answer. |
| drf.10 | the middleware stack's response headers | add them on every answer, in Django's inner-to-outer order: `X-Frame-Options: DENY` (not on `CommonMiddleware`'s redirect), `Vary` (`Accept-Language, Cookie, origin` here), `Content-Language`, `X-Content-Type-Options`, `Referrer-Policy`, `Cross-Origin-Opener-Policy`; list them in the proof's `normalise.headers` | They are part of the answer, and a proof compares only the headers it names. |

Calibrated: Django 5.2.17, djangorestframework 3.18.2, FastAPI 0.168, Starlette 1.10.
