---
when: phase=port|fix, mode=api
level: should
check: review
evidence: https://github.com/farisbasha/rewrite-anything/actions/runs/49637033217
---
# Behaviour to keep (quirks of the original the port reproduces)

Each row was found by reading the original and confirmed by a request in a run (the exchange of the original is in
`exchanges/old.jsonl` of the artifact). The port reproduces them. Change them in a later, separate change; the report
will then show them as intended differences.

| id | Original behaviour | What a clean NestJS port does instead | Seen in |
|---|---|---|---|
| keep.01 | The API is served at `/` (`/users`, `/articles`); the RealWorld collection asks for `/api/...` | mount under `/api` | the rig rewrites a copy of the collection at fetch time (`rig/rig.sh fetch`) |
| keep.02 | Any request that is not public gets 401 with an empty body before routing: unknown routes, wrong methods and bad tokens included | 404 or 405 from the router | probes `unknown-route`, `method-unsupported`, `auth-garbage` |
| keep.03 | A token is the second space-separated word of `Authorization`; the scheme is not checked | reject a scheme other than `Token` | `flow/31-bearer-scheme-works`, probe `auth-wrong-scheme` |
| keep.04 | `GET /user` and `PUT /user` echo the token the client sent | issue a new token | `flow/05-current-user` |
| keep.05 | A missing or wrongly rooted JSON body is a 400 with no body; a missing content type with a body is a 415 with no body | a 422 or the framework's message | probes `body-empty-object`, `body-null`, `body-bad-json`, `body-no-content-type` |
| keep.06 | JSON posted as `application/x-www-form-urlencoded` is a 500 (Spring Security's firewall refuses the newline in the first field name) | 415 | probe `body-wrong-content-type` on register, login, create article, create comment |
| keep.07 | Validation failures are 422 `{"errors":{"field":["can't be empty"]}}`; wrong credentials are 422 `{"message":"invalid email or password"}` | 400 or 401 | `errors-auth/*`, `flow/04` |
| keep.08 | A 404 or 403 from a `@ResponseStatus` exception is Spring Boot's error JSON (`timestamp`, `status`, `error`, `path`) | the application's own error body | `errors-articles/02-get-unknown-slug`, `flow/21`, `flow/30` |
| keep.09 | Article creation without `tagList`, or with a `null` title, is a 500 | 200 with an empty tag list, or a 422 | `comments/02-setup-create-article` and 17 more collection requests; see the waiver below |
| keep.10 | Create article is 200, create comment is 201, delete article and delete comment are 204 with no body | the REST convention (201 and 200) | `flow/07`, `flow/19`, `flow/22`, `flow/29` |
| keep.11 | `PUT /user` stores the password as sent (plaintext) and login then fails for good | hash it | `flow/06`, `flow/06b-login-after-password-update` |
| keep.12 | Empty strings and `null` in `PUT /user` and `PUT /articles/{slug}` mean "leave unchanged"; `bio` can never be cleared | write them | `auth/06`, `auth/09` of the collection |
| keep.13 | `GET /articles/{slug}` without a token reports `favoritesCount: 0` even when the article has favourites | the real count | `flow/14c-get-article-anon-after-favorite` |
| keep.14 | Every article response carries `id` and a `cursor` object (`{"data": <updatedAt>}`) next to the RealWorld fields | the ten fields of the specification | all article and comment responses |
| keep.15 | `updated_at` is never written after the insert; deleting an article leaves its tag links, favourites and comments | update the column, cascade | database tables `articles`, `tags` |
| keep.16 | The tags of an article are stored and returned in `java.util.HashSet` order, not request order | request order | `flow/07-create-article` (five tags), `javaHashSetOrder` in the port |
| keep.17 | `GET /articles/feed` has no `order by`, and `limit`/`offset` count joined rows (an article with five tags is five rows) | order by date, count articles | `flow/18-feed`; `flow/18b` was removed (see below) |
| keep.18 | Limits: `limit` above 100 is 100, below 1 is 20, a negative `offset` is 0, a non-number is a 400 with no body | 400 or 422 | probes `pagination` |

## What the config does about nondeterminism and cascades

- **Sorted tag arrays (`articles[].tagList`).** The feed and list queries join `tags` by a random UUID, and SQLite may
  scan that table through its UUID index, so two runs of the original return the tags of one article in different
  orders (the noise floor of the first run listed three feed requests). The comparator sorts `articles[].tagList` on both
  sides. A single article (`article.tagList`) is not sorted: its order is the `HashSet` order and the port matches it.
- **Not covered.** A slug with a `%` in it (a title like "100%.") cannot be fetched from the original (401, a malformed escape in the path). The port does not reproduce that and the corpus does not request it.
- **Dropped request.** `GET /articles/feed?limit=1&offset=1` counts joined rows, so which tag of the article comes
  back is random. It was removed from the corpus instead of waived.
- **One waiver** (`corpus-cascade-both-sides`): the conformance collection creates articles without `tagList`, the
  original answers 500, so the slugs and comment ids that 18 later requests use are never captured on either side.
  The same request goes to both sides with the placeholder and both answer alike. The `flow/` requests exercise the
  same endpoints with a body the original accepts.
