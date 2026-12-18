# Planted defects: spring-to-nestjs

Fourteen realistic porting mistakes, planted one at a time in a copy of `port/`, the port rebuilt and restarted, the proof run
against the original, and the result recorded (runner: [scripts/api-proof/mutants.mjs](../../scripts/api-proof/mutants.mjs), table:
[rig/mutants.json](rig/mutants.json), raw result: [results/mutants.json](results/mutants.json)). "Caught" = the proof
reports at least one finding (not waived, not noise, not a cascade). The table was committed before the first run; no patch, threshold or
tolerance was changed after a result was seen. The reasons for a miss were written after the run and are in the `missReason` field.

A control run comes first: the untouched port, same arguments. It reported 0 finding(s), so a "caught" below is the defect, not flakiness.

| Id | Defect | File | Result | What the proof reported, or why it missed |
|---|---|---|---|---|
| register-status-200 | registering answers 200 instead of 201 | controllers.ts | caught | 21 finding(s): POST /users returns 200 on nestjs; spring returns 201 |
| article-description-missing | article JSON has no description | queries.ts | caught | 36 finding(s): POST /articles: nestjs omits field(s) `article.description` that spring returns |
| profile-bio-empty-as-null | empty bio serialised as null | queries.ts | caught | 27 finding(s): POST /articles: type of `article.author.bio` differs |
| articles-list-oldest-first | article list sorted oldest first | queries.ts | caught | 24 finding(s): favorites: 1 row(s) stored by spring are not stored by nestjs after the same requests |
| articles-offset-off-by-one | offset parameter skips one article too many | queries.ts | caught | 1 finding(s): GET /articles: nestjs omits field(s) `articles[0]` that spring returns |
| login-failed-message-changed | wrong login answers with a different message | controllers.ts | caught | 3 finding(s): POST /users/login: error body wording differs (status 422) |
| favorites-count-string | favoritesCount serialised as a string | queries.ts | caught | 36 finding(s): POST /articles: type of `article.favoritesCount` differs |
| timestamp-no-millis | timestamps lose the milliseconds | queries.ts | caught | 39 finding(s): POST /articles: value of `article.createdAt`, `article.cursor.data`, `article.updatedAt` differs |
| article-update-no-owner-check | any user can update any article | controllers.ts | caught | 2 finding(s): PUT /articles/{{slug}} returns 200 on nestjs; spring returns 403 |
| unsupported-media-type-no-accept-header | 415 answer without the accept header | http.ts | missed | comparator-gap: flow/51 (a text/plain body) does reach the 415 answer, but only content-type, www-authenticate, allow and location are compared by default and the exchange records no other header (headers {} on both sides in the kept exchanges), so the missing `accept` header on the 415 is not looked at. |
| unfavorite-noop | removing a favorite does nothing | controllers.ts | missed | corpus-gap: flow/25 (DELETE favorite) reaches the changed line, but by then the article already shows favorited false and favoritesCount 0 on both sides (the kept exchanges show both sides already answer favorited false, favoritesCount 0; why the favorite is gone by then was not investigated), so a DELETE that removes nothing answers the same as one that removes the row. |
| login-email-case-insensitive | users are looked up ignoring case | security.ts | missed | corpus-gap: every email the corpus registers or logs in with is already lower case (ann_r1@flow.test and the others of the flow, auth_r1@test.com in the Bruno collection), so a case-insensitive lookup finds the same user as an exact one. |
| password-stored-plain | password stored without hashing | commands.ts | caught | 3 finding(s): POST /users/login returns 422 on nestjs; spring returns 200 |
| tags-sorted-by-name | tag list sorted by name instead of insertion order | queries.ts | caught | 3 finding(s): GET /tags: value of `tags[0]`, `tags[1]`, `tags[2]`, `tags[3]`, `tags[4]`, `tags[5]` (+3) differs |

**11 of 14 caught.**

How it ran: [hosted run](https://github.com/farisbasha/rewrite-anything/actions/runs/50084557321), `api-mutants.yml` on a GitHub-hosted ubuntu runner with Docker, `rwa prove api --no-probes --noise-runs 0`.
Reproduce: `scripts/api-proof/mutants.mjs examples/api-spring-to-nestjs` (Linux with Docker).

## Second run (18 Dec 2026): header judge of issue 467 and the shared edge corpus of issue 468

The first run's table above stays as it was. This run used the judge that compares every response header a client acts on (issue 467: CORS, `accept`, caching, browser protections, content-type parameters, cookie lifetimes) and the shared RealWorld edge corpus (issue 468: mixed-case credentials, a feed of three articles, prefix tags, an unfavourite right after a favourite, a 405 and a 415 request), with the same `rwa prove api` arguments as the first run. Judge commit 6a71f182. The one later judge commit (76505b70, Allow compared as a set of methods) changes nothing for a config that lists no headers, like this one: Allow stays compared as text.

Control run (untouched port, same arguments): 1470 finding(s), NOT clean: POST /users: header x-content-type-options is "(absent)" on nestjs, "nosniff" on spring and the like. Each defect below is counted as caught only through finding ids the control run did not have (the findings of every run are in the run's artifact).
Not counted: `edges/feed-08-feed-page-two`, a step that differed in defect runs whose code it does not reach (the original orders articles created in the same second in no fixed order; no noise run was made, `--noise-runs 0`).
Predictions were committed before this run (`expectedCaught` and `predictionNote` in [rig/mutants.json](rig/mutants.json); the
first run's miss reasons moved to `firstRunMissReason` there). A flip says what made the difference: `judge (header)` (issue 467),
`corpus (edges)` (issue 468) or `other`. Raw
result: [results/mutants-2026-12-18.json](results/mutants-2026-12-18.json).

| Id | First run | Predicted | This run | What the proof reported, or why it missed |
|---|---|---|---|---|
| register-status-200 | caught | caught | caught | 25 finding(s): (beyond the baseline) response:articles/01-setup-register:status |
| article-description-missing | caught | caught | caught | 48 finding(s): (beyond the baseline) response:articles/02-create-article-with-tags:field-removed |
| profile-bio-empty-as-null | caught | caught | caught | 40 finding(s): (beyond the baseline) response:articles/02-create-article-with-tags:field-type |
| articles-list-oldest-first | caught | caught | caught | 33 finding(s): (beyond the baseline) db:favorites:row-missing |
| articles-offset-off-by-one | caught | caught | caught | 3 finding(s): (beyond the baseline) response:edges/feed-10-list-by-author-page:field-added |
| login-failed-message-changed | caught | caught | caught | 7 finding(s): (beyond the baseline) response:edges/case-03-login-email-lower-case:error-text |
| favorites-count-string | caught | caught | caught | 48 finding(s): (beyond the baseline) response:articles/02-create-article-with-tags:field-type |
| timestamp-no-millis | caught | caught | caught | 51 finding(s): (beyond the baseline) response:articles/02-create-article-with-tags:value |
| article-update-no-owner-check | caught | caught | caught | 2 finding(s): (beyond the baseline) response:flow/23-update-article-not-author:status |
| unsupported-media-type-no-accept-header | missed | caught | caught (flip) | [corpus (edges) + judge (header), judge (header)] 3 finding(s): (beyond the baseline) response:edges/proto-03-register-as-text-plain:header:accept |
| unfavorite-noop | missed | caught | caught (flip) | [other, corpus (edges)] 5 finding(s): (beyond the baseline) db:favorites:row-extra |
| login-email-case-insensitive | missed | caught | caught (flip) | [other, corpus (edges)] 4 finding(s): (beyond the baseline) db:users:row-missing |
| password-stored-plain | caught | caught | caught | 4 finding(s): (beyond the baseline) response:auth/02-login:status |
| tags-sorted-by-name | caught | caught | caught | 3 finding(s): (beyond the baseline) response:flow/27-tags:value |

**First run 11 of 14 caught (the counts of the defects in this table); this run 14 of 14.**

How it ran: [hosted run](https://github.com/farisbasha/rewrite-anything/actions/runs/50184932505), `api-mutants.yml` on a GitHub-hosted ubuntu runner with Docker, `rwa prove api --no-probes --noise-runs 0`.
