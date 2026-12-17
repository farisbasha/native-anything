---
when: phase=discover
evidence: examples/api-flask-to-fastapi/rig
---
# Flask: discover

> Quotes: copy every `quote` from the file you read in the project you are porting, and give its `file` and `line`. The examples here quote other projects' files: they show the shape, never copy them. `rwa validate` opens each cited file at that line; a quote it cannot find is an invented fact.

One `stacks[]` entry of `.rewrite-anything/discovery.json` (`discovery@0`) per Flask service, from `rwa detect --json`.

## run.01 Take run from the Procfile, the Dockerfile or the app.run line
- level: must
- check: G2

Use the `web:` line of a Procfile, else the `CMD` of the Dockerfile (gunicorn or `flask run`), else `app.run(`. The port is the `-b`/`--port` value or `port=`; `flask run` without one listens on 5000.
Do: `"run": {"command": "gunicorn -w1 -b 0.0.0.0:8080 autoapp:app", "evidence": {"file": "examples/api-flask-to-fastapi/rig/Dockerfile.old", "quote": "exec gunicorn -w1 -b 0.0.0.0:8080 autoapp:app"}}`, `ports: [8080]`.
Don't: run `flask run --debug`; the reloader restarts the process during a proof.

## routes.01 List every route with its blueprint prefix
- level: must
- check: G1

Find `@app.route(`, `@<bp>.route(`, `@<bp>.get(` and `add_url_rule(`. Join the `url_prefix` of `register_blueprint(bp, url_prefix=...)` (it wins) or of `Blueprint(..., url_prefix=...)` to the rule. A rule without `methods=` is `GET`. Write converters as `{param}`: `<int:id>` becomes `{id}`.
Do: quote `@app.route('/hello')` (test/fixtures/detect/flask/app.py) as `GET /hello`.
Don't: list a blueprint-local rule without its prefix, or keep `<int:id>` in the path.

## routes.02 Give every path parameter a sample from the seed
- level: must
- check: G1

Use an id or slug the seed creates. A parameter without one fails `param-no-sample`.
Do: `{"name": "slug", "in": "path", "sample": "{{articleSlug}}"}` with `articleSlug` in `vars`.
Don't: leave `sample` empty or invent a value the seed does not create.

## auth.01 Find the extension that reads the credential
- level: must
- check: G1

Search `flask_login`, `login_required`, `flask_jwt_extended`, `jwt_required`, `JWT_HEADER_TYPE`. flask-login is `session-cookie` (cookie `session`); flask-jwt-extended is `jwt-bearer` with header type `Bearer` unless `JWT_HEADER_TYPE` says otherwise.
Do: quote `Flask-JWT-Extended<4` (examples/api-flask-to-fastapi/rig/requirements.old.txt), then the `JWT_HEADER_TYPE` line in the settings and the login view's `create_access_token(` line.
Don't: mark a route `auth: true` unless its view carries the decorator.

## seed.01 Take reset and seed from Flask-Migrate and the CLI commands
- level: must
- check: G2

Flask-Migrate gives `flask db upgrade` as `migrate`. Seeds are `@app.cli.command` or `@click.command` functions; search `cli.command`, `seed`, `fixtures`. `db.create_all()` at start (the Dockerfile above) is a migrate step, not a seed. No reset script: a blocking unknown.
Do: `{"question": "No seed command: may we load the data the proof creates through the API?", "blocks": "scaffold"}`.
Don't: invent `flask seed`.

## traps.01 Record the defaults clients depend on
- level: should
- check: review

Note `strict_slashes`, `@app.errorhandler`, `JSON_SORT_KEYS` or `app.json`, and CORS (`flask_cors`). LEAVING.md uses them.

Finish: `rwa validate .rewrite-anything/discovery.json` (no `error`), then `rwa start --check`.
