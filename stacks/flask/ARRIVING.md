---
when: phase=scaffold|port|fix
evidence: examples/api-flask-to-fastapi/rig/Dockerfile.old
---
# Flask: arriving (the port is Flask)

## setup.01 Start with gunicorn on a PORT variable
- level: must
- check: G8

Serve the app factory with gunicorn, one worker, bound to the port the config names.
Do: `gunicorn -w1 -b 0.0.0.0:$PORT 'app:create_app()'`.
Don't: use `flask run --debug` or hard-code the original's port; both sides run at once.

## setup.02 Reset with the original's data
- level: must
- check: G9

The `reset` command drops the port's database, runs `flask db upgrade` and loads the same seed as the original, with the same ids and slugs.
Do: one `@app.cli.command("seed")` that inserts the original's seed rows, called after the upgrade.
Don't: seed through the API; ids and timestamps drift.

## setup.03 Register error handlers shaped like the original
- level: must
- check: G16

Add `@app.errorhandler(404)`, `405`, `500` and one for `HTTPException` that return the original's status, content type and body.
Do: copy the shape from the original's handler or from the findings of the first run.
Don't: keep Werkzeug's HTML pages when the original answers JSON.

## setup.04 Read the body the way the original does
- level: should
- check: review

Use `request.get_json(silent=True)` and decide the status yourself. Without `silent`, Flask answers a non-JSON content type or bad JSON with its own 4xx page.

## routes.01 Mount blueprints at the original's full paths
- level: must
- check: G16

Use one blueprint per original prefix with `url_prefix`, and write each rule exactly as the original path.
Do: `app.register_blueprint(articles, url_prefix="/api/articles")` with `@articles.get("/<slug>")`.
Don't: end a rule with `/` when the original path has none; Flask then redirects or answers 404.

## routes.02 Match the original's trailing slash handling
- level: should
- check: review

Set `app.url_map.strict_slashes = False` only when the original serves `/x` and `/x/` alike.
