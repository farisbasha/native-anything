---
when: phase=port|fix, mode=api
level: should
check: review
evidence: examples/api-django-to-fastapi/MAPPING.md
---
# Behaviour to keep

Quirks of the original the port copies on purpose. Change them later, in a separate change: the report then shows
them as intended differences. Each one was read from the running original, not from the source.

| id | Original behaviour | A clean FastAPI port would |
|---|---|---|
| keep.01 | A token that does not decode, whose session is gone or expired, or whose user is gone is an HTML 500 on a required route and anonymous on an optional one | answer 401 |
| keep.02 | `Authorization: token x` and `Basic x` are 401, `Bearer x` works | accept the scheme case-insensitively |
| keep.03 | Favouriting twice, a taken email or username on `PUT /user`, a title over 150 characters, a negative `limit` are HTML 500 | answer 409 or 422 |
| keep.04 | `PUT /articles/x` with `title`, `description` or `body` set to `null` is a 500 | answer 422 |
| keep.05 | Following twice or unfollowing when not following is 409 with the body `null` | send an error object |
| keep.06 | `GET /articles` never reads the token | fill `favorited` and `following` |
| keep.07 | `DELETE /articles/x/comments/<id>` looks the comment up by id only, not by article | check the article too |
| keep.08 | `tagList: [""]` creates an empty tag, `!!!` as a title makes the slug `""` | reject both |
| keep.09 | Django's HTML 404, 405 and 500 pages | JSON errors |

Evidence: [MAPPING.md](../../../examples/api-django-to-fastapi/MAPPING.md) of the example, decision D5.
