# Planted defects

Seventeen realistic Spring-to-Ktor porting mistakes, written and predicted in [PREREG.md](PREREG.md) before any
defect run, planted one at a time with the shared runner on the final port and the 652-item corpus: **14 of
17 caught**, every result as predicted; the 3 misses were predicted before any run and the reason is given. The
unmodified port, run first, had no finding.

| Id | Defect | Where | Expected finding | Result | Why missed |
|---|---|---|---|---|---|
| `ktor-cors-plugin` | Ktor's own CORS plugin (any host, the six methods, the three headers, non-simple content types) instead of the Spring-shaped one | `port/src/main/kotlin/realworld/Main.kt` | a finding; seen: 559 findings: OPTIONS /user returns 403 on ktor; spring returns 200 | caught |  |
| `default-headers-app-wide` | DefaultHeaders installed for the whole application, so Tomcat's 400 and the firewall's 401 also get the security headers | `port/src/main/kotlin/realworld/Main.kt` | a finding; seen: 350 findings: GET /articles//comments: header x-content-type-options is "nosniff" on ktor, "(absent)" on spring | caught |  |
| `bad-token-401` | a bad or expired token is challenged with a 401, as Ktor's jwt provider does, instead of being read as an anonymous request | `port/src/main/kotlin/realworld/Auth.kt` | a finding; seen: 6 findings: GET /articles/{{slug}}/comments (Authorization is a malformed token) returns 401 on ktor; spring returns 200 | caught |  |
| `bearer-scheme-only` | only the Bearer scheme is read from Authorization (Ktor's header parser), not any scheme as split(" ")[1] | `port/src/main/kotlin/realworld/Auth.kt` | a finding; seen: 382 findings: articles: 3 row(s) stored by spring are not stored by ktor after the same requests | caught |  |
| `json-charset` | JSON answered as application/json; charset=UTF-8 (Ktor's Jackson converter) instead of without a charset | `port/src/main/kotlin/realworld/Spring.kt` | a finding; seen: 347 findings: POST /users: content type parameters are "charset=utf-8" on ktor, "(none)" on spring | caught |  |
| `gate-on-known-routes-only` | the catch-all route sits outside authenticate, so the security gate never sees unknown routes and wrong methods | `port/src/main/kotlin/realworld/Main.kt` | a finding; seen: 40 findings: DELETE /users (DELETE on a POST route) returns 405 on ktor; spring returns 401 | caught |  |
| `slash-stripped-before-gate` | the security gate sees the path without its trailing slash, so GET /tags/ is public | `port/src/main/kotlin/realworld/Spring.kt` | a finding; seen: 14 findings: GET /tags/ anonymously: spring denied (401), ktor allowed (200) - NEW OPENED A DOOR | caught |  |
| `empty-in-list-false` | Exposed's FALSE for an empty inList is kept, so the feed with no article in the page answers 200 instead of the original's 500 | `port/src/main/kotlin/realworld/Store.kt` | a finding; seen: 4 findings: GET /articles/feed returns 200 on ktor; spring returns 500 | caught |  |
| `tags-in-request-order` | tags stored in request order instead of java.util.HashSet order | `port/src/main/kotlin/realworld/Java.kt` | a finding; seen: 23 findings: GET /tags: value of `tags[3]`, `tags[4]`, `tags[5]`, `tags[6]`, `tags[7]`, `tags[9]` (+1) differs | caught |  |
| `password-hashed-on-update` | PUT /user hashes the new password (the original stores it as sent) | `port/src/main/kotlin/realworld/Handlers.kt` | a finding; seen: 2 findings: POST /users/login returns 200 on ktor; spring returns 422 | caught |  |
| `anonymous-favorites-count` | an anonymous reader gets the real favoritesCount of one article (the original answers 0) | `port/src/main/kotlin/realworld/Handlers.kt` | a finding; seen: 1 findings: GET /articles/{{slug}}: value of `article.favoritesCount` differs | caught |  |
| `comment-delete-any-user` | any signed-in user can delete any comment | `port/src/main/kotlin/realworld/Handlers.kt` | a finding; seen: 4 findings: DELETE /articles/{{slug}}/comments/{{cid}} returns 204 on ktor; spring returns 403 | caught |  |
| `415-without-accept` | the 415 answer leaves out Accept: application/json, application/*+json | `port/src/main/kotlin/realworld/Spring.kt` | a finding; seen: 23 findings: POST /users: header accept is "(absent)" on ktor, "application/*+json, application/json" on spring | caught |  |
| `error-page-with-message` | Spring Boot's error JSON gains a message key (server.error.include-message=always) | `port/src/main/kotlin/realworld/Spring.kt` | a finding; seen: 146 findings: GET /articles/{{slug}}: error body shape differs (status 404) | caught |  |
| `updated-at-written` | PUT /articles/{slug} also writes updated_at (the original's mapper never does) | `port/src/main/kotlin/realworld/Store.kt` | none (predicted miss) | missed | The judge masks timestamp values (it keeps their shape, which this patch does not change), and updated_at is not a column of the logical tables. |
| `pagination-limit-cap` | a limit above 100 is not capped | `port/src/main/kotlin/realworld/Store.kt` | none (predicted miss) | missed | Too few rows: no request of the corpus lists more than 100 articles, so a cap of 100 and no cap give the same answer. |
| `instant-tostring` | timestamps written with Instant.toString(), which drops the fraction only when the millisecond is 0 | `port/src/main/kotlin/realworld/Java.kt` | none (predicted miss) | missed | The judge keeps a timestamp's shape, but Instant.toString() differs from the original only on a whole second (about 1 timestamp in 1000), which a run rarely writes. |

How it ran: `scripts/api-proof/mutants.mjs examples/api-spring-to-ktor --rwa-args "--noise-runs 0"` (probes on)
through the workflow "API seeded defects (hosted)" on a GitHub-hosted ubuntu runner (Docker), run
[50380251331](https://github.com/farisbasha/rewrite-anything/actions/runs/50380251331), 19 Dec 2026, port commit
c38d0762. Result: `examples/api-spring-to-ktor/results/mutants.json`.

History of the table: the first run (50377021045, port commit f02b1095) caught 13 of 17. One result differed from its
prediction because the patch was wrong, not the judge: `bad-token-401` recorded a failure for a bad token without a
challenge, which Ktor 3.6.3 does not answer, so the call stayed anonymous as in the original (PORT-LOG entry 6). The
patch now challenges as Ktor's jwt provider does; the run above is the whole table again.
