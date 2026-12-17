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
