# Planted defects

A proof that cannot fail proves nothing. Plant small, realistic bugs in a copy of the port, one at a time, run the
proof on each and write down what it found. Card: `harness/contrib/pack/4-prove.md`. Result is `caught` or `missed`;
a missed defect needs a reason in "Why missed". Keep every row, the missed ones too.

| Id | Defect | Where | Expected finding | Result | Why missed |
|---|---|---|---|---|---|
| no-author-check-article-write | any user can update or delete any article | `port/src/articles.go` | PUT /api/articles/{{slug}} returns 200 on go; express returns 403 | caught |  |
| comment-delete-any-author | any logged-in user can delete someone else's comment | `port/src/articles.go` | DELETE /api/articles/{{slug}}/comments/{{cid}} returns 200 on go; express returns 403 | caught |  |
| tags-not-stored | tags of a new article are not linked to it | `port/src/articles.go` | articles.tags: stored value differs for 2 row(s), e.g. {author=edge_r1, title=  Édge Spaced Tags r1 (emoji)  }: ",edge-dup,edg | caught |  |
| password-stored-plain | password stored without hashing at registration | `port/src/handlers.go` | POST /api/users/login returns 422 on go; express returns 200 | caught |  |
| error-envelope | error body key renamed | `port/src/out.go` | GET /api/articles/{{slug}}: error body shape differs (status 404) | caught |  |
| unauthorized-403 | 401 answered as 403 | `port/src/out.go` | POST /api/articles returns 403 on go; express returns 401 | caught |  |
| validation-message | another message for a missing username | `port/src/handlers.go` | POST /api/users: error body wording differs (status 422) | caught |  |
| pagination-default-limit | the list default limit is 20, not 3 | `port/src/articles.go` | GET /api/articles: go adds field(s) `articles[3]` that express does not return | caught |  |
| favorite-count-off | every article reports one favourite too many | `port/src/handlers.go` | POST /api/articles: value of `article.favoritesCount` differs | caught |  |
| profile-following-always-false | profiles never show that the reader follows the user | `port/src/handlers.go` | POST /api/profiles/feedc_{{uid}}/follow: value of `profile.following` differs | caught |  |
| delete-article-204 | deleting an article answers 204 with no body | `port/src/articles.go` | DELETE /api/articles/{{slug}} returns 204 on go; express returns 200 | caught |  |
| count-distinct-articles | articlesCount counts articles, not joined tag rows | `port/src/articles.go` | GET /api/articles: value of `articlesCount` differs | caught |  |
| tag-min-length | tags of 2 characters are stored | `port/src/articles.go` | tags: 1 row(s) stored by go that express does not store | caught |  |
| create-article-200 | creating an article answers 200, not 201 | `port/src/articles.go` | POST /api/articles returns 200 on go; express returns 201 | caught |  |
| cors-preflight-vary-missing | the preflight answer loses Vary: Access-Control-Request-Headers | `port/src/main.go` | OPTIONS /api/users: header vary is "(absent)" on go, "Access-Control-Request-Headers" on express | caught |  |
| html-404-as-json | an unknown route with another method answers the JSON 404 | `port/src/main.go` | POST /api/users/no-such-route: content type is "application/json" on go, "text/html" on express | caught |  |
| content-type-charset | JSON answered without the charset parameter | `port/src/out.go` | none | missed | The comparator compares the media type without its parameters (compare/response.ts mediaType), so `application/json` equals `application/json; charset=utf-8`. Covered by TestSendJSONContentType in port/src/out_test.go instead. |

How it ran: `node scripts/api-proof/mutants.mjs examples/api-express-to-go --rwa-args "--no-probes --noise-runs 0"` in
the hosted workflow "API seeded defects (hosted)", run [49992415916](https://github.com/farisbasha/rewrite-anything/actions/runs/49992415916),
17 Dec 2026, GitHub-hosted ubuntu runner with Docker. The unmodified port ran first with no finding. 16 of 17 caught,
each result as `rig/mutants.json` expected. The same table ran locally first (port log entries 10 and 11): there it
showed a flaky baseline and a defect that was caught only by that flake, both fixed before this run.
