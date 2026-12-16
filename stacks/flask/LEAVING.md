---
when: phase=plan|port|fix
evidence: packs/flask-to-fastapi/mappings/behaviour-to-keep.md
---
# Flask: leaving (the original is Flask)

Behaviour Flask gives for free that a port drops unless you keep it. Pack rules for the pair come after these.

## keep.01 Keep the Werkzeug HTML error pages
- level: must
- check: G16

Without an `@app.errorhandler`, Flask answers 400, 404, 405, 422 and 500 with a Werkzeug HTML page (`text/html`).
Do: render the same page for each status, as `examples/api-flask-to-fastapi/port/app/errors.py` does.
Don't: return the target framework's JSON error body for these statuses.
Why: the flask-to-fastapi run compares these bodies (behaviour-to-keep.md, first row).

## keep.02 Keep the status codes the views return
- level: must
- check: G16

A Flask view answers 200 unless it returns another status. Copy each status from the original's responses.
Do: answer 200 to register and to every create, as the original did (behaviour-to-keep.md).
Don't: change a create to 201 because REST says so.

## keep.03 Keep the token error bodies of flask-jwt-extended
- level: must
- check: G16

flask-jwt-extended answers token problems with `{"msg": ...}`: 401 for a missing header, 422 for a bad scheme or a bad token in version 3.
Do: raise an error that renders `{"msg": "Missing Authorization Header"}` with 401.
Don't: answer `{"detail": ...}` or a 403.

## keep.04 Keep automatic HEAD and OPTIONS
- level: should
- check: review

Every `GET` rule also answers `HEAD`; every rule answers `OPTIONS` with an `Allow` header. See packs/flask-to-fastapi/mappings/concepts.md.

## keep.05 Keep trailing slash handling
- level: should
- check: review

A rule ending in `/` redirects the path without it; a rule without `/` answers 404 to the path with one, unless `strict_slashes=False`. Read the original's responses for both forms before porting.

## keep.06 Keep the JSON date format
- level: should
- check: review

`jsonify` writes a `datetime` as an HTTP date (`Wed, 21 Oct 2015 07:28:00 GMT`) unless the app sets its own encoder or serializes dates itself (marshmallow).

## keep.07 Keep empty bodies as text/html
- level: should
- check: review

A view returning `'', 200` answers an empty `text/html` body (behaviour-to-keep.md, successful `DELETE`).
