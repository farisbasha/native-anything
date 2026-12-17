---
when: phase=port|fix, mode=api, area=validation|query
level: should
check: review
evidence: examples/api-django-to-fastapi/port/app/ninja_compat.py
---
# Ninja schemas and pydantic to FastAPI

The original already uses pydantic v2, so the schemas move over almost verbatim and every message stays. What changes
is how the body, the query and the errors reach them.

| id | Django Ninja | FastAPI | Why |
|---|---|---|---|
| validation.01 | `ninja.Schema` (`from_attributes`, reads through `DjangoGetter`) | a small `NinjaSchema(BaseModel)` with the same wrap validator | A value that is not an object is read by attribute and a callable attribute is called: `{"article": "x"}` reads `"x".title()` as the title. Plain `BaseModel` says "Input should be a valid dictionary" instead. |
| validation.02 | body parameter `data: Schema` | a dependency that reads `await request.body()` and validates `{"data": json.loads(body)}` | FastAPI parses a JSON body only when `Content-Type` says JSON. Ninja parses whatever it gets: empty body is 422 on `data`, bad JSON is 400 `{"detail": "Cannot parse request body"}`. |
| validation.03 | auth runs before the body is read | declare the auth dependency before the body dependency | FastAPI resolves dependencies in order and raises before it validates parameters, so a missing token with a bad body is 401. |
| validation.04 | `validation_error_handler`: key is `loc[-1]`, messages grouped, `Value error, ` removed | a `RequestValidationError` handler and the same grouping for body errors | `["body","data","user","email"]` is `email`. A bad list item is keyed `0`. An aliased field is keyed by its alias. |
| validation.05 | `ModelSchema` fields with `max_length` from the Django column | `Annotated[str, StringConstraints(max_length=60)]` | Only username (60) and password (128) are limited on registration. A title over 150 characters passes pydantic and fails in the database: a 500. |
| validation.06 | `Annotated[str \| None \| _Empty, AfterValidator(none_to_blank)]` | copy it, `_Empty` included | `null` becomes `""`, `{}` means "not given", a number fails under the keys `str` and `_Empty`. Do not simplify it to `str \| None`. |
| validation.07 | `validate_email` from `pydantic.networks` | the same import, with `email-validator==2.1.1` | The normalised address is stored. A newer email-validator rejects other addresses. |
| validation.08 | query `limit: int = 20` | `limit: int = 20` | Same pydantic, same message `Input should be a valid integer, unable to parse string as an integer`. The last repeated value wins in both. |
| validation.09 | path `comment_id: int` | `comment_id: int` | `DELETE .../comments/abc` is 422 after authentication, not 404. |
| validation.10 | `queryset[offset:offset + limit]` | the same arithmetic: a negative start or stop is a 500, an empty slice runs no query | Django raises `AssertionError` for negative bounds. The count query still runs for an empty slice. |

Calibrated: pydantic 2.14, django-ninja 1.4.1, FastAPI 0.168. Measured through `tests/test_port.py` and the corpus.
