# Planted defects: laravel-to-express

Fourteen realistic porting mistakes, planted one at a time in a copy of `port/`, the port rebuilt and restarted, the proof run
against the original, and the result recorded (runner: [scripts/api-proof/mutants.mjs](../../scripts/api-proof/mutants.mjs), table:
[rig/mutants.json](rig/mutants.json), raw result: [results/mutants.json](results/mutants.json)). "Caught" = the proof
reports at least one finding (not waived, not noise, not a cascade). The table was committed before the first run; no patch, threshold or
tolerance was changed after a result was seen. The reasons for a miss were written after the run and are in the `missReason` field.

A control run comes first: the untouched port, same arguments. It reported 0 finding(s), so a "caught" below is the defect, not flakiness.

| Id | Defect | File | Result | What the proof reported, or why it missed |
|---|---|---|---|---|
| article-create-status-200 | creating an article answers 200 instead of 201 | routes/articles.ts | caught | 12 finding(s): POST /api/articles returns 200 on express; laravel returns 201 |
| article-description-missing | article JSON has no description | resources.ts | caught | 34 finding(s): POST /api/articles: express omits field(s) `article.description` that laravel returns |
| profile-bio-omitted-when-null | profile without a bio loses the bio key instead of null | resources.ts | caught | 55 finding(s): POST /api/articles: express omits field(s) `article.author.bio` that laravel returns |
| articles-list-oldest-first | article list sorted oldest first | routes/articles.ts | caught | 2 finding(s): GET /api/articles: value of `articles[0].body`, `articles[0].description`, `articles[0].slug`, `articles[0].title` differs |
| articles-offset-off-by-one | offset parameter skips one article too many | routes/articles.ts | caught | 4 finding(s): GET /api/articles/feed: express omits field(s) `articles[0]` that laravel returns |
| login-failed-message-changed | wrong login answers with a different message | routes/users.ts | caught | 1 finding(s): POST /api/users/login: error body wording differs (status 422) |
| favorites-count-string | favoritesCount serialised as a string | resources.ts | caught | 34 finding(s): POST /api/articles: type of `article.favoritesCount` differs |
| timestamp-no-microseconds | timestamps lose the fractional seconds | db.ts | caught | 45 finding(s): POST /api/articles: value of `article.createdAt`, `article.updatedAt` differs |
| article-delete-no-owner-check | any user can delete any article | routes/articles.ts | caught | 8 finding(s): DELETE /api/articles/{{slug}} as other-user: laravel denied (403), express allowed (200) - NEW OPENED A DOOR |
| comment-delete-no-owner-check | any user can delete any comment | routes/articles.ts | caught | 5 finding(s): DELETE /api/articles/{{slug}}/comments/{{comment_id}} as other-user: laravel denied (403), express allowed (200) - NEW OPENED A DOOR |
| method-not-allowed-no-allow-header | 405 answer without the Allow header | routes/registry.ts | missed | corpus-gap: no exchange of the run has status 405 on either side (the kept exchanges of a rerun of this defect hold none), so the changed code is never reached. `allow` is on the default compared header list, so a request that reached it would show the difference. |
| unfavorite-noop | removing a favorite does nothing | routes/articles.ts | caught | 2 finding(s): DELETE /api/articles/{{slug}}/favorite: value of `article.favorited`, `article.favoritesCount` differs |
| login-email-case-insensitive | login matches the email ignoring case | routes/users.ts | missed | corpus-gap: every email the corpus logs in with is already lower case (auth_r1@test.com, ea_dup_r1@test.com, fixture addresses), so a case-insensitive lookup finds the same user as an exact one. |
| password-stored-plain | password stored without hashing | routes/users.ts | caught | 5 finding(s): POST /api/users/login returns 422 on express; laravel returns 200 |

**12 of 14 caught.**

The two missed defects were re-run alone with the raw exchanges kept ([run 50105366091](https://github.com/farisbasha/rewrite-anything/actions/runs/50105366091)) to write the reasons; both stayed missed.

How it ran: [hosted run](https://github.com/farisbasha/rewrite-anything/actions/runs/50082649533), `api-mutants.yml` on a GitHub-hosted ubuntu runner with Docker, `rwa prove api --no-probes --noise-runs 0`.
Reproduce: `scripts/api-proof/mutants.mjs examples/api-laravel-express` (Linux with Docker).

## Second run (18 Dec 2026): header judge of issue 467 and the shared edge corpus of issue 468

The first run's table above stays as it was. This run used the judge that compares every response header a client acts on (issue 467: CORS, `accept`, caching, browser protections, content-type parameters, cookie lifetimes) and the shared RealWorld edge corpus (issue 468: mixed-case credentials, a feed of three articles, prefix tags, an unfavourite right after a favourite, a 405 and a 415 request), with the same `rwa prove api` arguments as the first run. Judge commit 76505b70 (the final judge of pull request 502).

Control run (untouched port, same arguments): 585 finding(s), NOT clean: POST /api/users: header cache-control is "(absent)" on express, "no-cache, private" on laravel and the like. Each defect below is counted as caught only through finding ids the control run did not have (the findings of every run are in the run's artifact).
Predictions were committed before this run (`expectedCaught` and `predictionNote` in [rig/mutants.json](rig/mutants.json); the
first run's miss reasons moved to `firstRunMissReason` there). A flip says what made the difference: `judge (header)` (issue 467),
`corpus (edges)` (issue 468) or `other`. Raw
result: [results/mutants-2026-12-18.json](results/mutants-2026-12-18.json).

| Id | First run | Predicted | This run | What the proof reported, or why it missed |
|---|---|---|---|---|
| article-create-status-200 | caught | caught | caught | 15 finding(s): (beyond the baseline) response:articles/02-create-article-with-tags:status |
| article-description-missing | caught | caught | caught | 47 finding(s): (beyond the baseline) response:articles/02-create-article-with-tags:field-removed |
| profile-bio-omitted-when-null | caught | caught | caught | 69 finding(s): (beyond the baseline) response:articles/02-create-article-with-tags:field-removed |
| articles-list-oldest-first | caught | caught | caught | 11 finding(s): (beyond the baseline) response:edges/feed-09-list-by-author:field-added |
| articles-offset-off-by-one | caught | caught | caught | 9 finding(s): (beyond the baseline) response:edges/feed-08-feed-page-two:field-added |
| login-failed-message-changed | caught | caught | caught | 5 finding(s): (beyond the baseline) response:edges/case-03-login-email-lower-case:error-text |
| favorites-count-string | caught | caught | caught | 47 finding(s): (beyond the baseline) response:articles/02-create-article-with-tags:field-type |
| timestamp-no-microseconds | caught | caught | caught | 58 finding(s): (beyond the baseline) response:articles/02-create-article-with-tags:value |
| article-delete-no-owner-check | caught | caught | caught | 8 finding(s): (beyond the baseline) permission:DELETE /api/articles/{{slug}}:other-user |
| comment-delete-no-owner-check | caught | caught | caught | 5 finding(s): (beyond the baseline) permission:DELETE /api/articles/{{slug}}/comments/{{comment_id}}:other-user |
| method-not-allowed-no-allow-header | missed | caught | caught (flip) | [corpus (edges) + judge (header)] 2 finding(s): (beyond the baseline) response:edges/proto-01-delete-on-tags:header:allow |
| unfavorite-noop | caught | caught | caught | 7 finding(s): (beyond the baseline) db:favorites:row-extra |
| login-email-case-insensitive | missed | caught | caught (flip) | [corpus (edges)] 2 finding(s): (beyond the baseline) response:edges/case-03-login-email-lower-case:status |
| password-stored-plain | caught | caught | caught | 6 finding(s): (beyond the baseline) response:auth/02-login:status |

**First run 12 of 14 caught (the counts of the defects in this table); this run 14 of 14.**

How it ran: [hosted run](https://github.com/farisbasha/rewrite-anything/actions/runs/50207418391), `api-mutants.yml` on a GitHub-hosted ubuntu runner with Docker, `rwa prove api --no-probes --noise-runs 0`.
