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
