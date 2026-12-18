# Mappings and their evidence

| Mapping | What it covers | Evidence |
|---|---|---|
| [routing.md](routing.md) | trailing slashes, automatic OPTIONS, Werkzeug pages, the feed and slug overlap, JSON bytes, path decoding | [port](../../../examples/api-flask-to-axum/port/src/main.rs), [errors](../../../examples/api-flask-to-axum/port/src/errors.rs), [PORT-LOG](../proof/PORT-LOG.md) |
| [marshmallow.md](marshmallow.md) | webargs body and query loading, `pre_load` hooks, validators, `int()`, view signatures | [port](../../../examples/api-flask-to-axum/port/src/marsh.rs), [PORT-LOG](../proof/PORT-LOG.md) entry 5 |
| [auth.md](auth.md) | the Authorization header, PyJWT's checks and texts, optional tokens, bcrypt | [port](../../../examples/api-flask-to-axum/port/src/jwt.rs), [PORT-LOG](../proof/PORT-LOG.md) entries 3, 4 and 7 |
| [data.md](data.md) | DDL, foreign keys, logged SQL, de-duplication, favorites, datetimes, deletes | [port](../../../examples/api-flask-to-axum/port/src/db.rs), [PORT-LOG](../proof/PORT-LOG.md) entries 2 and 6 |
| [headers.md](headers.md) | flask-cors: which answers carry CORS headers and which origin they send | [port](../../../examples/api-flask-to-axum/port/src/cors.rs), [PORT-LOG](../proof/PORT-LOG.md) entry 10 |
