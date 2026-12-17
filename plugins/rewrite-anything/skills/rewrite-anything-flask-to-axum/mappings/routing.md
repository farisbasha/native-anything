---
when: phase=scaffold|port|fix, mode=api, area=global|routing|errors
level: must
check: G16
evidence: examples/api-flask-to-axum/port/src/main.rs
---
# Werkzeug routing and error pages in Axum

Flask answers many requests before a view runs. Rebuild those answers in one layer in front of the Axum router.
The general Axum traps (Axum's own `Allow` after a 405, the order of extractors) are `stacks/rust` `setup.03`.

| id | Flask | Axum | Why |
|---|---|---|---|
| routing.01 | `url_map.strict_slashes = False`: `/api/tags/` matches `/api/tags` | strip one trailing slash in a layer before the router, not when the path ends with `//` | Axum matches bytes (`flow/31-trailing-slash`; seeded defect `trailing-slash-404`). |
| routing.02 | automatic `OPTIONS` on every rule: 200, empty body, `text/html; charset=utf-8`, `Allow` | answer it in the front layer for any path a rule matches; an unknown path stays 404 | Axum answers 405 (`flow/33-options-preflight`; seeded defect `options-405`). |
| routing.03 | 404, 405, 422 and 500 are Werkzeug HTML pages; nothing in the original handles them | one `page(status)` with Werkzeug 2.0's title and text, `text/html; charset=utf-8` | 107 of the original's 518 recorded answers are such pages (hosted run 49856817020). |
| routing.04 | the static rule `/api/articles/feed` has GET only; Werkzeug falls through to `<slug>` for PUT and DELETE | give the feed route PUT and DELETE handlers that call the `<slug>` views with `feed` | Axum would answer 405 for them. |
| routing.05 | `jsonify` and `marshal_with`: sorted keys, `(",", ":")`, `ensure_ascii`, a trailing newline, `application/json` | serde_json's default map (sorted), a formatter that writes `\uXXXX` for non-ASCII, `\n` | Clients that hash or diff the raw body see the same bytes. |
| routing.06 | `return '', 200` in the delete views | 200, empty body, `text/html; charset=utf-8` | Not 204: the content type of an empty answer is compared (`flow/22-delete-comment`). |
| routing.07 | Werkzeug decodes `PATH_INFO` as UTF-8 with replacement | read path segments yourself, percent-decoded with `from_utf8_lossy` | Axum's `Path` rejects invalid UTF-8 with its own 400. |

Calibrated: Flask 2.0.3, Werkzeug 2.0.3, axum 0.8.9.
