# RealWorld (Conduit): Flask 2.0 to FastAPI

PASS in hosted CI: 541 of 541 items pass, 0 findings, noise floor 0 of 518 requests, 1 visible waiver
([run](https://github.com/farisbasha/rewrite-anything/actions/runs/49640709534), results in [results/](results)).

The original is [gothinkster/flask-realworld-example-app](https://github.com/gothinkster/flask-realworld-example-app)
at `4b95fb2227dfeb5dd1a45d89b2bf48630b93fd28` (MIT, archived: Flask 2.0, SQLAlchemy 1.3, marshmallow 2, webargs 5,
flask-jwt-extended 3, SQLite). The port in [port/](port) is FastAPI + SQLAlchemy 2 Core + pydantic v2 on Python 3.12
with the same table and column names. It reproduces the original's behaviour on purpose, including its bugs: Werkzeug
HTML error pages, `{"msg": ...}` token errors, 500 where the original crashes. The list is in
[packs/flask-to-fastapi/mappings/behaviour-to-keep.md](../../packs/flask-to-fastapi/mappings/behaviour-to-keep.md).

What was measured: 518 requests (157 from the RealWorld Bruno collection, 59 `flow/` requests the original accepts,
302 generated edge probes), six logical tables compared through SQL on both sides (SQLite files), an access matrix
of the endpoints by one extra role, OLD run twice from a clean reset. Not compared: the `Allow` header (Flask sorts
it differently), anything the corpus does not request, load, streaming. The one waiver covers a request of the
collection that deletes a slug the collection never creates; both sides get the same placeholder and answer alike.

Reproduce (needs Docker, never run it against anything real):

```bash
npm ci && npm run build
scripts/api-proof/run.sh examples/api-flask-to-fastapi out
```

Licence: the port is MIT; the behaviour it reproduces comes from the MIT-licensed original
([port/LICENSE-original](port/LICENSE-original)). The RealWorld spec and Bruno collection are cloned at run time and not copied.
