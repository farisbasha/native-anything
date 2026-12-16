# Pydantic and Ninja schemas to Express validation

Ninja validates path, query and body with pydantic v2, then a custom handler rewrites the errors into
`{"errors": {<field>: [messages]}}` with status 422. Port the messages, the keys and the order of checks.

| Source | Target | Why |
|---|---|---|
| `validation_error_handler`: key is `loc[-1]`, messages grouped per key | A collector keyed by the last loc element | `["body", "user", "email"]` becomes `email`. A bad list item is keyed by its index (`"1"`). An aliased field is keyed by the alias (`description`, `tagList`). |
| Missing field | `Field required` | pydantic wording. Not `is required`. |
| `str` field given a number, `null` or a list | `Input should be a valid string` | Applies to `null` too: `username: null` is a type error, not "missing". |
| `max_length` from a Django `CharField` in a `ModelSchema` | `String should have at most N characters` | `username` 60, `password` 128 on registration. Count code points like Python (`[...v].length`), not UTF-16 units. |
| `@field_validator(mode="before")` that rejects `""` | Check the empty string before the type check | The order decides which message a field shows. `""` is `can't be blank`, `5` is the type error. |
| `@field_validator(...)` (after) that rejects `""` | Check after the type check | Same message, later. Articles and comments use this form. |
| `EmailStr`-like check (`validate_email` from pydantic, email-validator 2.1.1) | A small port: strip, accept `Name <a@b.c>`, lower-case the domain, reject special-use domains (`.test`, `.local`, `.localhost`, `.invalid`, `.onion`, `.arpa`), message `is invalid` | The normalised address is what gets stored. `U2@X.COM` is stored as `U2@x.com`. A fixture address ending in `.test` is rejected by OLD. |
| `Annotated[X \| None \| _Empty, AfterValidator(none_to_blank)]` (partial update) | Absent or `{}` means "not given", `null` means `""`, a number fails with keys `str` and `_Empty` | pydantic names union members by type. The odd keys are what OLD prints. |
| Schema given a non-object (`{"user": "x"}`, `{"user": 5}`) | Read it as an object with no attributes | `Schema` uses `from_attributes`. Required fields are all "Field required"; all-optional schemas succeed. |
| Query `limit: int = 20` | `/^\s*[+-]?\d+\s*$/`, else `Input should be a valid integer, unable to parse string as an integer` | `1.5`, `abc` and the empty string all fail. A repeated parameter uses the last value. |
| Path `comment_id: int` | Same integer rule, key `comment_id` | `DELETE .../comments/abc` is 422, not 404. |
| Body parsing | Keep raw bytes, `JSON.parse` per route, ignore `Content-Type` | Ninja reads `request.body` as JSON whatever the type. Empty body: 422 `{"data": ["Field required"]}`. Not JSON: 400 `{"detail": "Cannot parse request body"}`. |
| Extra keys in the body | Ignore | pydantic ignores extras by default. |

## Calibrated

pydantic 2.14, django-ninja 1.4.1, email-validator 2.1.1. Messages were read from OLD responses, see
[validation.ts](../../../examples/api-django-express/express/src/validation.ts) and
[its tests](../../../examples/api-django-express/express/test/validation.test.ts). Not ported: IDNA domains,
quoted local parts, every other pydantic type. Add a rule when a corpus request needs it.
