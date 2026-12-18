# Planted defects: express-to-fastify

Fourteen realistic porting mistakes, planted one at a time in a copy of `port/`, the port rebuilt and restarted, the proof run
against the original, and the result recorded (runner: [scripts/api-proof/mutants.mjs](../../scripts/api-proof/mutants.mjs), table:
[rig/mutants.json](rig/mutants.json), raw result: [results/mutants.json](results/mutants.json)). "Caught" = the proof
reports at least one finding (not waived, not noise, not a cascade). The table was committed before the first run; no patch, threshold or
tolerance was changed after a result was seen. The reasons for a miss were written after the run and are in the `missReason` field.

A control run comes first: the untouched port, same arguments. It reported 0 finding(s), so a "caught" below is the defect, not flakiness.

| Id | Defect | File | Result | What the proof reported, or why it missed |
|---|---|---|---|---|
| article-create-status-200 | creating an article answers 200 instead of 201 | controllers/articles.js | caught | 3 finding(s): POST /api/articles returns 200 on fastify; express returns 201 |
| profile-followers-count-missing | profile response has no followersCount | helper/helpers.js | caught | 14 finding(s): POST /api/articles: fastify omits field(s) `article.author.followersCount` that express returns |
| feed-order-oldest-first | the feed lists oldest articles first | controllers/articles.js | missed | corpus-gap: the feed never holds two articles. The RealWorld collection's article creation sends no tagList, the original answers 500 and the run waives it (cascade on both sides), so feed/05 and feed/06 create nothing; the flow's feed request sees only the one article ann wrote. One item has no order to compare. |
| list-offset-off-by-one | article list skips one extra article per page | controllers/articles.js | caught | 9 finding(s): GET /api/articles: fastify omits field(s) `articles[0]` that express returns |
| forbidden-message-text | different wording of the not-the-author error | helper/customErrors.js | caught | 3 finding(s): DELETE /api/articles/{{slug}}/comments/{{cid}}: error body wording differs (status 403) |
| favorites-count-as-string | favoritesCount is sent as a string | helper/helpers.js | caught | 25 finding(s): POST /api/articles: type of `article.favoritesCount` differs |
| comment-timestamp-no-millis | comment createdAt loses the milliseconds | models/Comment.js | caught | 2 finding(s): POST /api/articles/{{slug}}/comments: value of `comment.createdAt` differs |
| article-update-no-owner-check | any logged-in user can edit any article | controllers/articles.js | caught | 3 finding(s): PUT /api/articles/{{slug}} returns 200 on fastify; express returns 403 |
| cors-header-missing | Access-Control-Allow-Origin header is no longer sent | index.js | missed | comparator-gap: only content-type, www-authenticate, allow and location are compared by default (docs/api-mode.md normalise.headers); Access-Control-Allow-Origin is not on that list and this proof's config does not add it, so the missing header is not looked at. |
| unfavorite-does-nothing | DELETE favorite leaves the article favorited | controllers/favorites.js | caught | 1 finding(s): DELETE /api/articles/{{slug}}/favorite: value of `article.favorited`, `article.favoritesCount` differs |
| list-tag-filter-ignored | the tag filter of the article list is ignored | controllers/articles.js | caught | 2 finding(s): GET /api/articles returns 500 on fastify; express returns 200 |
| tags-list-reversed | the tag list comes back in reverse order | index.js | caught | 2 finding(s): GET /api/tags: value of `tags[0]`, `tags[1]`, `tags[3]`, `tags[4]` differs |
| login-password-lowercased | login compares the lower-cased password | controllers/users.js | missed | corpus-gap: every password the corpus sends is already lower case (password123, nope), so lower-casing it before the compare changes no answer. |
| login-email-lowercased | login looks the email up in lower case | controllers/users.js | missed | corpus-gap: every email the corpus sends is already lower case (ann_r1@flow.test, auth_r1@test.com; the run id is "r1"), so lower-casing it before the lookup changes no answer. |

**10 of 14 caught.**

How it ran: [hosted run](https://github.com/farisbasha/rewrite-anything/actions/runs/50080979793), `api-mutants.yml` on a GitHub-hosted ubuntu runner with Docker, `rwa prove api --no-probes --noise-runs 0`.
Reproduce: `scripts/api-proof/mutants.mjs examples/api-express-to-fastify` (Linux with Docker).

## Second run (18 Dec 2026): header judge of issue 467 and the shared edge corpus of issue 468

The first run's table above stays as it was. This run used the judge that compares every response header a client acts on (issue 467: CORS, `accept`, caching, browser protections, content-type parameters, cookie lifetimes) and the shared RealWorld edge corpus (issue 468: mixed-case credentials, a feed of three articles, prefix tags, an unfavourite right after a favourite, a 405 and a 415 request), with the same `rwa prove api` arguments as the first run. Judge commit 6a71f182. The one later judge commit (76505b70, Allow compared as a set of methods) changes nothing for a config that lists no headers, like this one: Allow stays compared as text.

Control run (untouched port, same arguments): 4 finding(s), NOT clean: DELETE /api/tags: header content-security-policy is "(absent)" on fastify, "default-src 'none'" on express and the like. Each defect below is counted as caught only through finding ids the control run did not have (the findings of every run are in the run's artifact).
Predictions were committed before this run (`expectedCaught` and `predictionNote` in [rig/mutants.json](rig/mutants.json); the
first run's miss reasons moved to `firstRunMissReason` there). A flip says what made the difference: `judge (header)` (issue 467),
`corpus (edges)` (issue 468) or `other`. Raw
result: [results/mutants-2026-12-18.json](results/mutants-2026-12-18.json).

| Id | First run | Predicted | This run | What the proof reported, or why it missed |
|---|---|---|---|---|
| article-create-status-200 | caught | caught | caught | 6 finding(s): (beyond the baseline) response:articles/02-create-article-with-tags:status |
| profile-followers-count-missing | caught | caught | caught | 18 finding(s): (beyond the baseline) response:articles/02-create-article-with-tags:field-removed |
| feed-order-oldest-first | missed | caught | caught (flip) | [corpus (edges)] 5 finding(s): (beyond the baseline) response:edges/feed-07-feed:field-added |
| list-offset-off-by-one | caught | caught | caught | 20 finding(s): (beyond the baseline) response:articles/03-list-all-articles:field-removed |
| forbidden-message-text | caught | caught | caught | 3 finding(s): (beyond the baseline) response:flow/21-delete-comment-not-author:error-text |
| favorites-count-as-string | caught | caught | caught | 38 finding(s): (beyond the baseline) response:articles/02-create-article-with-tags:field-type |
| comment-timestamp-no-millis | caught | caught | caught | 2 finding(s): (beyond the baseline) response:flow/19-comment:value |
| article-update-no-owner-check | caught | caught | caught | 3 finding(s): (beyond the baseline) response:flow/23-update-article-not-author:status |
| cors-header-missing | missed | caught | caught (flip) | [judge (header)] 207 finding(s): (beyond the baseline) response:articles/01-setup-register:header:access-control-allow-origin |
| unfavorite-does-nothing | caught | caught | caught | 6 finding(s): (beyond the baseline) db:favorites:row-extra |
| list-tag-filter-ignored | caught | caught | caught | 10 finding(s): (beyond the baseline) response:flow/12-list-by-tag:status |
| tags-list-reversed | caught | caught | caught | 2 finding(s): (beyond the baseline) response:flow/27-tags:value |
| login-password-lowercased | missed | caught | caught (flip) | [corpus (edges)] 1 finding(s): (beyond the baseline) response:edges/case-02-login-as-typed:status |
| login-email-lowercased | missed | caught | caught (flip) | [corpus (edges)] 3 finding(s): (beyond the baseline) response:edges/case-02-login-as-typed:status |

**First run 10 of 14 caught (the counts of the defects in this table); this run 14 of 14.**

How it ran: [hosted run](https://github.com/farisbasha/rewrite-anything/actions/runs/50174641390), `api-mutants.yml` on a GitHub-hosted ubuntu runner with Docker, `rwa prove api --no-probes --noise-runs 0`.
