# Behaviour the port reproduces on purpose

Each row is something the original does that looks wrong. The port reproduces it so the report can reach a pass; change
it later as a separate, intended difference. Evidence: the request ids are in the exchanges of the
[passing run](https://github.com/farisbasha/rewrite-anything/actions/runs/49640709534) (artifact `api-proof-flask-to-fastapi`,
`exchanges/old.jsonl`) and the committed [report](../../../examples/api-flask-to-fastapi/results/parity-report.v0.json).
The first run, against a stub, was used to read what the original answers
([run](https://github.com/farisbasha/rewrite-anything/actions/runs/49633746564)).

| Original behaviour | Request that shows it | The port |
|---|---|---|
| 404, 405, 422 and 500 answer a Werkzeug HTML page (`text/html`) | `flow/32-unknown-route`, `probe/tags-03-get-tags/method-unsupported-*` | `app/errors.py` renders the same page |
| malformed JSON is a 400 page; `{}`, `null`, a wrong or missing content type on a user, article or comment body is a 500 page | `probe/*/body-empty-object-*`, `body-null-*`, `body-bad-json-*` | `app/marsh.py` `envelope()` |
| a wrong-typed or null field is a 422 page; an empty `email` on register or login is a 500 | `errors-auth/02-register-empty-email`, `flow/02e-register-bad-image` | `app/marsh.py` |
| register answers 200, not 201; every article and comment create answers 200 | `flow/01-register-ann` | status codes as observed |
| login with a wrong password or an unknown email is a 404 `{"errors":{"body":["User not found"]}}` | `flow/04-login-wrong-password` | `InvalidUsage` |
| token errors are `{"msg": ...}` with 401 (missing), 422 (bad scheme, bad token) | `probe/*/auth-missing-*`, `auth-wrong-scheme-*`, `auth-garbage-*` | `app/auth.py` |
| every profile and article author carries the author's `email` | `flow/17-profile-authed` | `ProfileOut` has `email` |
| `GET /api/user` echoes the token from the request header; `PUT /api/user` answers `"token": ""` | `flow/05b-current-user-second-token`, `flow/06-update-user` | `app/users.py` |
| `PUT /api/user` with a taken username is a 500 | `flow/06c-update-user-taken-username` | no `IntegrityError` handler there |
| `GET /api/articles/feed` is a 500 for every user (it joins a query object) | `feed/07-main-checks-feed`, `flow/18-feed` | always the 500 page, after the token check |
| duplicate article title (same slug) is a 500 | `flow/08-create-article-duplicate-title` | `IntegrityError` becomes the 500 page |
| `DELETE` of a missing article or comment, or of someone else's, is a 500; with a comment on the article also a 500 | `flow/21`, `flow/22b`, `flow/28`, `flow/29`, `errors-articles/18-delete-unknown-slug` | looked up first, 500 page when absent |
| a successful `DELETE` answers 200 with an empty `text/html` body | `flow/22-delete-comment`, `flow/29b` | `empty_html_200()` |
| `PUT /api/articles/<slug>` with tags in the body is a 500 | source reading (assigning strings to the relationship); not reached by the corpus | 500 page when `tagList` is non-empty |
| favoriting checks whether the viewer favorited ANY article (`is_favourite` counts all rows), so a second favorite does nothing and `favorited` is true only when the viewer has exactly one favorite | `flow/14b-favorite-second-article`, `flow/14c-view-first-authed` | `_has_favorites` and `favorite_count_of` |
| unfavoriting an article that is not favorited by the viewer, when they favorited something else, is a 500 | `flow/25-unfavorite`, `flow/25b` | rowcount check, 500 page |
| `GET .../comments` ignores the token: `following` is always false | `flow/20-comments` | `comment_out(..., None)` |
| `?author=x&favorited=y` together is a 500 (a double join); `?favorited=` filters on an unjoined table | `flow/15-list-favorited` | same joins as the original |
| slugs keep unicode letters and `~` `_`, and are lower-cased (unicode-slugify) | `flow/08b-create-article-unicode-title` | `app/slug.py` |
| `OPTIONS` on a route answers 200 with an empty body | `flow/33-options-preflight` | middleware in `app/main.py` |

One waiver in the config (`corpus-cascade-both-sides`): the collection step `errors-articles/20-delete-slug2` deletes a
slug the collection never creates, on both sides, because the original answers 500 to the create step that omits `tagList`.
The `Allow` header is not compared (Flask orders the methods differently; the noise floor showed it differs between
two runs of the original itself).
