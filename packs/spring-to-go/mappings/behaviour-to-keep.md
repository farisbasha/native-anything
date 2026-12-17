---
when: phase=port|fix, mode=api
level: should
check: review
evidence: https://github.com/farisbasha/rewrite-anything/actions/runs/49971152047
---
# Behaviour to keep (quirks of the original the Go port reproduces)

The original's quirks were found and confirmed by the NestJS port of the same application
(`packs/spring-to-nestjs/mappings/behaviour-to-keep.md`, ids `keep.01` to `keep.18` there). This file says where the
Go port reproduces each one, so a Go port of another Spring service knows what to look for. The hosted run named in
the front matter matched all of them against the original. Change a quirk in a later, separate change; the report
then shows it as an intended difference.

| id | Original behaviour | Where the Go port keeps it |
|---|---|---|
| keep.01 | served at `/`, not `/api` | the route table in `main.go`; the rig rewrites a copy of the collection |
| keep.02 | 401 with no body before routing for anything not public | `allowedAnonymously` in `security.go`, called before the mux |
| keep.03 | the token is the second space-separated word, any scheme | `tokenOf` |
| keep.04 | `GET /user` and `PUT /user` echo the token sent | `currentUser`, `updateCurrentUser` call `tokenOf` on the request |
| keep.05 | a missing or wrongly rooted body is a 400, no content type with a body a 415 | `readBean` |
| keep.06 | JSON posted as a form is a 500 | `rejectUnprintableFormFields` |
| keep.07 | 422 bodies: `{"errors":{...}}` and `{"message":"invalid email or password"}` | `FieldErrors`, `login` |
| keep.08 | 404 and 403 are Spring Boot's error JSON | `notFound()`, `forbidden()`, `sendFail` |
| keep.09 | create article without `tagList` or with a `null` title is a 500 | `errNullPointer` in `createArticleHandler` and `createArticle` |
| keep.10 | create article 200, create comment 201, deletes 204 | the status each handler returns |
| keep.11 | `PUT /user` stores the password as sent | `applyUserUpdate` (no hashing) |
| keep.12 | empty and `null` mean "leave unchanged" in updates | `isEmpty` in `applyUserUpdate` and `updateArticle`, absent fields read as `""` |
| keep.13 | anonymous `GET /articles/{slug}` reports `favoritesCount: 0` | `fillOne` returns early without a user |
| keep.14 | article and comment bodies carry `id` and `cursor` | `articleJSON`, `commentJSON` |
| keep.15 | `updated_at` never written after insert; deleting an article leaves its links | `UpdateArticle` and `DeleteArticle` in `queries.sql` |
| keep.16 | tags in `java.util.HashSet` order | `javaHashSetOrder` (UTF-16 `hashCode`, bucket order), tested in `java_test.go` |
| keep.17 | the feed has no `order by` and counts joined rows | `feedRows` in `mapper.go` |
| keep.18 | `limit`/`offset` repaired, not rejected; a non-number is a 400 | `pageOf`, `parseSpringInt` |
| keep.19 | CORS: `Vary` on every response, preflights answered before the 401 gate | `applyCORS` in `cors.go`, the `cors/` requests of the config |

## What the config does about nondeterminism and cascades

The same as the NestJS proof, and for the same causes (the corpus is shared, not copied): `articles[].tagList` is
sorted on both sides because SQLite returns joined tags in a different order between two runs of the original, and
the one waiver `corpus-cascade-both-sides` covers the 18 collection requests whose slug or comment id is never
captured on either side (keep.09). The `cors/` requests are this pair's own and need no waiver.
