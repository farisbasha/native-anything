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

## Second run (18 Dec 2026): header judge of issue 467 and the shared edge corpus of issue 468

The first run's table above stays as it was. This run used the judge that compares every response header a client acts on (issue 467: CORS, `accept`, caching, browser protections, content-type parameters, cookie lifetimes) and the shared RealWorld edge corpus (issue 468: mixed-case credentials, a feed of three articles, prefix tags, an unfavourite right after a favourite, a 405 and a 415 request), with the same `rwa prove api` arguments as the first run. Judge commit 6a71f182, before the last judge commit (76505b70, Allow compared as a set of methods), which does apply to this config (it lists headers without allow).

Control run (untouched port, same arguments): 486 finding(s), NOT clean: POST /api/users: header access-control-allow-origin is "(absent)" on fastapi, "http://0.0.0.0:4000" on flask and the like. Each defect below is counted as caught only through finding ids the control run did not have (the findings of every run are in the run's artifact).
Predictions were committed before this run (`expectedCaught` and `predictionNote` in [rig/mutants.json](rig/mutants.json); the
first run's miss reasons moved to `firstRunMissReason` there). A flip says what made the difference: `judge (header)` (issue 467),
`corpus (edges)` (issue 468) or `other`. Raw
result: [results/mutants-2026-12-18.json](results/mutants-2026-12-18.json).

| Id | First run | Predicted | This run | What the proof reported, or why it missed |
|---|---|---|---|---|
| duplicate-register-status-409 | caught | caught | caught | 4 finding(s): (beyond the baseline) response:errors-auth/06-register-duplicate-username:status |
| article-description-missing | caught | caught | caught | 68 finding(s): (beyond the baseline) response:articles/02-create-article-with-tags:field-removed |
| user-bio-null-as-empty | caught | caught | caught | 36 finding(s): (beyond the baseline) response:articles/01-setup-register:field-type |
| article-list-newest-first | caught | caught | caught | 24 finding(s): (beyond the baseline) response:edges/feed-09-list-by-author:field-added |
| article-limit-plus-one | caught | caught | caught | 4 finding(s): (beyond the baseline) response:edges/feed-10-list-by-author-page:field-added |
| article-not-found-message-changed | caught | caught | caught | 12 finding(s): (beyond the baseline) response:articles/17-verify-deletion:error-text |
| articles-count-as-string | caught | caught | caught | 21 finding(s): (beyond the baseline) response:articles/03-list-all-articles:field-type |
| timestamps-plain-format | caught | caught | caught | 138 finding(s): (beyond the baseline) response:articles/01-setup-register:value |
| no-author-check-article-update | caught | caught | caught | 6 finding(s): (beyond the baseline) response:errors-authorization/05-user-b-tries-to-update-403:status |
| method-not-allowed-without-allow-header | missed | caught | caught (flip) | [corpus (edges) + judge (header)] 1 finding(s): (beyond the baseline) response:edges/proto-02-put-on-register:header:allow |
| unfollow-does-nothing | caught | caught | caught | 3 finding(s): (beyond the baseline) db:follows:row-extra |
| article-tag-filter-prefix-match | missed | caught | caught (flip) | [corpus (edges)] 4 finding(s): (beyond the baseline) response:edges/tag-01-filter-prefix-tag:field-added |
| tag-list-sorted-descending | caught | caught | caught | 4 finding(s): (beyond the baseline) response:flow/27-tags:value |
| password-hashed-lowercased | missed | caught | caught (flip) | [corpus (edges)] 2 finding(s): (beyond the baseline) response:edges/case-02-login-as-typed:status |

**First run 11 of 14 caught (the counts of the defects in this table); this run 14 of 14.**

How it ran: [hosted run](https://github.com/farisbasha/rewrite-anything/actions/runs/50179926605), `api-mutants.yml` on a GitHub-hosted ubuntu runner with Docker, `rwa prove api --no-probes --noise-runs 0`.

## Rig fix (18 Dec 2026): bcrypt hashes were read as `b'...'`

`rig/sqlq.py` printed the SQLite BLOB in `users.password` as Python's `b'$2b$13$...'`. The config's `bcrypt-cost` treatment
could not read a cost from that text and fell back to comparing the length, so a port that hashed with a weaker cost would
have passed. No defect in the table above changes the cost, so no result above changes; `password-hashed-lowercased` was
missed for its own reason (the corpus). The same fix as flask-to-axum's (its PREREG amendment 1) is now in every SQLite
rig (`examples/*/rig/sqlq.py`, checked by `test/api/rig-sqlq.test.ts`); the PostgreSQL rigs read `varchar` hashes through
`json_agg` and were not affected (the planted cost defect of laravel-to-axum, PostgreSQL, was caught). A planted defect for
it, `bcrypt-cost-10`, was added to `rig/mutants.json` before its first run; its result is reported in a new run below.

## Run of bcrypt-cost-10 (18 Dec 2026)

| Defect | What it changes | Predicted | Result |
|---|---|---|---|
| bcrypt-cost-10 | the port hashes passwords with bcrypt cost 10 instead of the original's 13 | caught | caught: `users.password` differs for 25 rows (`bcrypt13` against `bcrypt10`, the `bcrypt-cost` treatment of the config) |

The clean port's run in the same job had no finding. How it ran: [hosted run](https://github.com/farisbasha/rewrite-anything/actions/runs/50295480288),
`api-mutants.yml --only bcrypt-cost-10` on branch `api-gaps/runs3` (the judge of issue 467, the corpus of issue 468 and the
CORS headers of `mappings/headers.md`), `rwa prove api --no-probes --noise-runs 0`, results in
`results/mutants-bcrypt-2026-12-18.json`.
