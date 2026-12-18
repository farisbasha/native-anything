# Planted defects: flask-to-fastapi

Fourteen realistic porting mistakes, planted one at a time in a copy of `port/`, the port rebuilt and restarted, the proof run
against the original, and the result recorded (runner: [scripts/api-proof/mutants.mjs](../../scripts/api-proof/mutants.mjs), table:
[rig/mutants.json](rig/mutants.json), raw result: [results/mutants.json](results/mutants.json)). "Caught" = the proof
reports at least one finding (not waived, not noise, not a cascade). The table was committed before the first run; no patch, threshold or
tolerance was changed after a result was seen. The reasons for a miss were written after the run and are in the `missReason` field.

A control run comes first: the untouched port, same arguments. It reported 0 finding(s), so a "caught" below is the defect, not flakiness.

| Id | Defect | File | Result | What the proof reported, or why it missed |
|---|---|---|---|---|
| duplicate-register-status-409 | registering a taken user answers 409 instead of 422 | app/errors.py | caught | 3 finding(s): POST /api/users returns 409 on fastapi; flask returns 422 |
| article-description-missing | article objects lack the description field | app/schemas.py | caught | 56 finding(s): POST /api/articles: fastapi omits field(s) `article.description` that flask returns |
| user-bio-null-as-empty | a user without bio prints an empty string instead of null | app/repo.py | caught | 30 finding(s): POST /api/users: type of `user.bio` differs |
| article-list-newest-first | the article list is sorted newest first | app/articles.py | caught | 15 finding(s): GET /api/articles: fastapi adds field(s) `articles[2].tagList[0]`, `articles[2].tagList[1]`, `articles[3].tagList[0]`, `articles[3].tagList[1]`, `articles[3].tagList[2]` that flask does not return |
| article-limit-plus-one | the article list returns one row more than the limit | app/articles.py | caught | 2 finding(s): GET /api/articles: fastapi adds field(s) `articles[1]` that flask does not return |
| article-not-found-message-changed | the 404 text says `Not found` instead of `Article not found` | app/errors.py | caught | 11 finding(s): GET /api/articles/{{slug}}: error body wording differs (status 404) |
| articles-count-as-string | articlesCount of the list is serialised as a string | app/articles.py | caught | 15 finding(s): GET /api/articles: type of `articlesCount` differs |
| timestamps-plain-format | createdAt and updatedAt are printed as `YYYY-MM-DD HH:MM:SS` | app/schemas.py | caught | 120 finding(s): POST /api/users: value of `user.createdAt`, `user.updatedAt` differs |
| no-author-check-article-update | any user can update someone else's article | app/articles.py | caught | 6 finding(s): PUT /api/articles/{{slug}} returns 200 on fastapi; flask returns 404 |
| method-not-allowed-without-allow-header | the 405 page no longer carries the Allow header | app/main.py | missed | corpus-gap: no request of the corpus uses a method a route does not allow (no 405 expected anywhere in the RealWorld collection or the flow requests), and this run used --no-probes, which switches off the proof's own wrong-method probes. The `allow` header is on the compared list, so a request that reached the 405 would show it. |
| unfollow-does-nothing | unfollow answers success but keeps the follow | app/profiles.py | caught | 3 finding(s): follows: 2 row(s) stored by fastapi that flask does not store |
| article-tag-filter-prefix-match | the tag filter matches tags that merely start with the value | app/articles.py | missed | corpus-gap: every tag filter the corpus sends is a whole tag and no other tag in the data starts with it (tag=flow with tags flow/Test Tag/ab/other; tag=d_r1 with d_r1/t_r1), so a prefix match returns the same articles as an exact match. |
| tag-list-sorted-descending | the tag list is sorted by name, descending | app/articles.py | caught | 3 finding(s): GET /api/tags: value of `tags[0]`, `tags[1]`, `tags[4]`, `tags[6]` differs |
| password-hashed-lowercased | passwords are hashed lower-cased at registration but checked as typed | app/common.py | missed | corpus-gap: every password the corpus registers and logs in with is already lower case (password123, nope), so hashing the lower-cased password and comparing the lower-case input behaves the same. |

**11 of 14 caught.**

How it ran: [hosted run](https://github.com/farisbasha/rewrite-anything/actions/runs/50081067421), `api-mutants.yml` on a GitHub-hosted ubuntu runner with Docker, `rwa prove api --no-probes --noise-runs 0`.
Reproduce: `scripts/api-proof/mutants.mjs examples/api-flask-to-fastapi` (Linux with Docker).

## Rig fix (18 Dec 2026): bcrypt hashes were read as `b'...'`

`rig/sqlq.py` printed the SQLite BLOB in `users.password` as Python's `b'$2b$13$...'`. The config's `bcrypt-cost` treatment
could not read a cost from that text and fell back to comparing the length, so a port that hashed with a weaker cost would
have passed. No defect in the table above changes the cost, so no result above changes; `password-hashed-lowercased` was
missed for its own reason (the corpus). The same fix as flask-to-axum's (its PREREG amendment 1) is now in every SQLite
rig (`examples/*/rig/sqlq.py`, checked by `test/api/rig-sqlq.test.ts`); the PostgreSQL rigs read `varchar` hashes through
`json_agg` and were not affected (the planted cost defect of laravel-to-axum, PostgreSQL, was caught). A planted defect for
it, `bcrypt-cost-10`, was added to `rig/mutants.json` before its first run; its result is reported in a new run below.
