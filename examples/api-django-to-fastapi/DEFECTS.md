# Planted defects: django-to-fastapi

Fourteen realistic porting mistakes, planted one at a time in a copy of `port/`, the port rebuilt and restarted, the proof run
against the original, and the result recorded (runner: [scripts/api-proof/mutants.mjs](../../scripts/api-proof/mutants.mjs), table:
[rig/mutants.json](rig/mutants.json), raw result: [results/mutants.json](results/mutants.json)). "Caught" = the proof
reports at least one finding (not waived, not noise, not a cascade). The table was committed before the first run; no patch, threshold or
tolerance was changed after a result was seen. The reasons for a miss were written after the run and are in the `missReason` field.

A control run comes first: the untouched port, same arguments. It reported 0 finding(s), so a "caught" below is the defect, not flakiness.

| Id | Defect | File | Result | What the proof reported, or why it missed |
|---|---|---|---|---|
| create-article-status-200 | POST /articles answers 200 instead of 201 | app/routes/articles.py | caught | 13 finding(s): POST /api/articles returns 200 on fastapi; django returns 201 |
| article-description-missing | article objects lack the description field | app/resources.py | caught | 36 finding(s): POST /api/articles: fastapi omits field(s) `article.description` that django returns |
| profile-bio-empty-not-null | an empty bio is printed as an empty string instead of null | app/resources.py | caught | 54 finding(s): POST /api/articles: type of `article.author.bio` differs |
| article-list-oldest-first | the article list is sorted oldest first | app/routes/articles.py | caught | 2 finding(s): GET /api/articles: value of `articles[0].description`, `articles[0].slug`, `articles[0].title` differs |
| pagination-offset-plus-one | the offset of every page window skips one extra row | app/routes/articles.py | caught | 14 finding(s): GET /api/articles: fastapi omits field(s) `articles[0]` that django returns |
| unauthorized-message-changed | the 401 error text says `missing` instead of `is missing` | app/errors.py | caught | 12 finding(s): POST /api/articles: error body wording differs (status 401) |
| favorites-count-as-string | favoritesCount is serialised as a string | app/resources.py | caught | 36 finding(s): POST /api/articles: type of `article.favoritesCount` differs |
| timestamps-without-milliseconds | createdAt and updatedAt lose their milliseconds | app/db.py | caught | 47 finding(s): POST /api/articles: value of `article.createdAt`, `article.updatedAt` differs |
| no-author-check-article-update | any user can update someone else's article | app/routes/articles.py | caught | 2 finding(s): PUT /api/articles/{{slug}} as other-user: django denied (403), fastapi allowed (200) - NEW OPENED A DOOR |
| json-content-type-without-charset | JSON answers lose the charset in the content-type header | app/errors.py | missed | comparator-gap (by design): only the media type of content-type is compared (src/modes/api/compare/response.ts takes the part before the semicolon), so application/json; charset=utf-8 and application/json are the same header to the proof. The patch is also limited to the error responses of app/errors.py. Not re-run to see the exchanges: the code path of the comparison is enough to explain it. |
| unfollow-does-nothing | unfollow answers success but keeps the follow | app/routes/users.py | caught | 1 finding(s): follows: 2 row(s) stored by fastapi that django does not store |
| comment-list-shows-deleted | the comment list includes soft-deleted comments | app/routes/comments.py | caught | 3 finding(s): GET /api/articles/{{slug}}/comments: fastapi adds field(s) `comments[0]` that django does not return |
| tag-list-sorted-by-name-desc | the tag list is sorted by name, descending, instead of creation order | app/routes/articles.py | caught | 1 finding(s): GET /api/tags: value of `tags[0]`, `tags[1]`, `tags[2]` differs |
| password-check-lowercases-input | login compares the lower-cased password against the stored hash | app/security.py | missed | corpus-gap: every password the corpus registers and logs in with is already lower case (password123, nope), so verifying the lower-cased input against the hash behaves the same. Reason read from the corpus (the config's requests and the RealWorld collection), the exchanges of this run were not kept. |

**12 of 14 caught.**

How it ran: [hosted run](https://github.com/farisbasha/rewrite-anything/actions/runs/50081060219), `api-mutants.yml` on a GitHub-hosted ubuntu runner with Docker, `rwa prove api --no-probes --noise-runs 0`.
Reproduce: `scripts/api-proof/mutants.mjs examples/api-django-to-fastapi` (Linux with Docker).

## Second run (18 Dec 2026): header judge of issue 467 and the shared edge corpus of issue 468

The first run's table above stays as it was. This run used the judge that compares every response header a client acts on (issue 467: CORS, `accept`, caching, browser protections, content-type parameters, cookie lifetimes) and the shared RealWorld edge corpus (issue 468: mixed-case credentials, a feed of three articles, prefix tags, an unfavourite right after a favourite, a 405 and a 415 request), with the same `rwa prove api` arguments as the first run. Judge commit 76505b70 (the final judge of pull request 502).

Control run (untouched port, same arguments): 927 finding(s), NOT clean: POST /api/users: header cross-origin-opener-policy is "(absent)" on fastapi, "same-origin" on django and the like. Each defect below is counted as caught only through finding ids the control run did not have (the findings of every run are in the run's artifact).
Predictions were committed before this run (`expectedCaught` and `predictionNote` in [rig/mutants.json](rig/mutants.json); the
first run's miss reasons moved to `firstRunMissReason` there). A flip says what made the difference: `judge (header)` (issue 467),
`corpus (edges)` (issue 468) or `other`. Raw
result: [results/mutants-2026-12-18.json](results/mutants-2026-12-18.json).

| Id | First run | Predicted | This run | What the proof reported, or why it missed |
|---|---|---|---|---|
| create-article-status-200 | caught | caught | caught | 13 finding(s): (beyond the baseline) response:articles/02-create-article-with-tags:status |
| article-description-missing | caught | caught | caught | 36 finding(s): (beyond the baseline) response:articles/02-create-article-with-tags:field-removed |
| profile-bio-empty-not-null | caught | caught | caught | 54 finding(s): (beyond the baseline) response:articles/02-create-article-with-tags:field-type |
| article-list-oldest-first | caught | caught | caught | 2 finding(s): (beyond the baseline) response:pagination/04-list-with-limit-1-most-recent-first-so-slug2:value |
| pagination-offset-plus-one | caught | caught | caught | 14 finding(s): (beyond the baseline) response:articles/03-list-all-articles:field-removed |
| unauthorized-message-changed | caught | caught | caught | 12 finding(s): (beyond the baseline) response:errors-articles/01-create-article-no-auth:error-text |
| favorites-count-as-string | caught | caught | caught | 36 finding(s): (beyond the baseline) response:articles/02-create-article-with-tags:field-type |
| timestamps-without-milliseconds | caught | caught | caught | 47 finding(s): (beyond the baseline) response:articles/02-create-article-with-tags:value |
| no-author-check-article-update | caught | caught | caught | 2 finding(s): (beyond the baseline) permission:PUT /api/articles/{{slug}}:other-user |
| json-content-type-without-charset | missed | caught | caught (flip) | [judge (header)] 168 finding(s): (beyond the baseline) response:articles/01-setup-register:header:content-type-params |
| unfollow-does-nothing | caught | caught | caught | 1 finding(s): (beyond the baseline) db:follows:row-extra |
| comment-list-shows-deleted | caught | caught | caught | 3 finding(s): (beyond the baseline) response:comments/07-verify-deletion:field-added |
| tag-list-sorted-by-name-desc | caught | caught | caught | 1 finding(s): (beyond the baseline) response:tags/03-get-tags:value |
| password-check-lowercases-input | missed | caught | missed | Second run, written after it: the prediction was wrong. The shared corpus's registration with a mixed-case email and password (edges/case-01) did not create a user on either side: {{tok_casey}} was never captured on either side (a cascade finding in the control run), so edges/case-02 logs in as a user that does not exist on both sides and the lower-cased check is never reached. Why this original refuses that registration was not investigated (the exchanges of the run were not kept). Found later (hosted run 50290159461, exchanges kept): the original answers 422 `{"errors": {"email": ["is invalid"]}}` to every edge registration, lower-case addresses included, because email-validator 2.1.1 (behind pydantic `EmailStr`) refuses the special-use `.test` domain the edge corpus used; the corpus now uses example.com addresses (pull request 503). |

**First run 12 of 14 caught (the counts of the defects in this table); this run 13 of 14.**

How it ran: [hosted run](https://github.com/farisbasha/rewrite-anything/actions/runs/50207422377), `api-mutants.yml` on a GitHub-hosted ubuntu runner with Docker, `rwa prove api --no-probes --noise-runs 0`.

## Third run of password-check-lowercases-input (18 Dec 2026), after the edge corpus fix

| Defect | Second run | Third run |
|---|---|---|
| password-check-lowercases-input | missed (the edge registrations were refused: `.test` addresses) | caught: `POST /api/users/login` answers 401 on the port, 200 on the original (the mixed-case password of `edges/case-*`) |

The clean port's run in the same job had no finding. How it ran: [hosted run](https://github.com/farisbasha/rewrite-anything/actions/runs/50329706070),
`api-mutants.yml --only password-check-lowercases-input` on branch `api-gaps/runs3` after pull request 503 merged (the edge
corpus with example.com addresses), `rwa prove api --no-probes --noise-runs 0`, results in
`results/mutants-password-2026-12-18.json`. The first two runs' tables stay as they were.
