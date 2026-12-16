---
when: phase=port|fix, mode=api
level: should
check: review
evidence: packs/nextjs-api-to-express/proof/parity-report.v0.json
---
# Behaviour of the original that the port keeps

Working the same means the same behaviour, including the behaviour you would not have written. These were found by
reading the sample's handlers and confirmed by the corpus (both services answer the same). Report them to the
owner; fix them as a separate, switchable change after the port matches.

| id | Behaviour | Request that shows it | Why it matters |
|---|---|---|---|
| keep.01 | `PUT /api/user` has no session check. It updates the user whose id is in the body. | `users/update-other-without-session` | Anyone can change anyone's email or password. The access matrix shows the door open on both sides. |
| keep.02 | `POST /api/users` answers the bare user, not `{ user }`; login is NextAuth, not an endpoint of this API. | `users/register-alice` | A RealWorld client library will not work unchanged. |
| keep.03 | `PUT /api/articles/:slug` fails validation unless the body also carries `slug`. | `articles/update-without-slug-field` | The shipped frontend must send it; a new client must too. |
| keep.04 | Creating an article with an existing title appends `-1`, then `-1-2` (suffixes accumulate). | `articles/create-same-title` | Slugs differ from what a clean implementation would make. |
| keep.05 | `POST /api/articles/:slug/comments` takes `{ "comment": "text" }`, not `{ "comment": { "body": "text" } }`. | `comments/create` | Non-standard body shape. |
| keep.06 | `DELETE /api/articles/:slug/favorite` when logged out throws: empty-body 500 instead of 401. | `articles/unfavorite-anonymous` | Wrong status for a normal case. |
| keep.07 | `DELETE` comment when logged out answers 403, other endpoints answer 401. | `comments/delete-anonymous` | Inconsistent. |
| keep.08 | Comments are soft-deleted (`del = true`), articles are hard-deleted. | `comments/delete` | The database diff shows it; a rewrite that hard-deletes comments changes data. |
| keep.09 | Unknown path outside `/api` answers 200 (catch-all page). | probe `unknown-route` | Frontend behaviour, waived, not an API rule. |
