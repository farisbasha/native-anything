---
when: phase=port|fix, mode=api, area=handlers|validation|serialization
level: must
check: G16
evidence: examples/api-django-to-go/port/src/ninja.go
---
# django-ninja bodies and pydantic rules in Go

pydantic does not run in the port, so its decisions and messages are written out from the original's schemas
(`apps/*/schemas.py`) and pydantic-core's error texts.

| id | Django | Go | Why |
|---|---|---|---|
| ninja.01 | `request.body` parsed as JSON whatever the content type; empty is a 422 on `data`; not JSON is 400 `{"detail": "Cannot parse request body"}` | `io.ReadAll(r.Body)` and `json.Unmarshal` into `any`, never a gate on `Content-Type`, never `json.NewDecoder(r.Body).Decode(&typedStruct)` | A form or `text/plain` body is parsed anyway (probes `body-wrong-content-type`, `media-type-unsupported`; planted defect `json-content-type-gate`). |
| ninja.02 | ninja's `DjangoGetter`: a non-object input is read by attribute and a callable is called | read fields from `map[string]any`; a JSON string answers only `title` (Python's `str.title()`) | `null`, `[]` or `"x"` as the root give `Field required` on the root key. |
| ninja.03 | errors grouped as `{<last element of loc>: [messages]}` in field order; a list item under its index; a union member under its tag (`str`, `_Empty`: pydantic folds `None` into a nullable schema) | an `Errors` type with its own `MarshalJSON` that keeps insertion order | A `map[string][]string` sorts the keys when encoded. |
| ninja.04 | `EmailStr` rules through email-validator 2.1 (no deliverability check) behind a `can't be blank` validator | `validEmail`: one `@`, a dot-atom local part up to 64 characters, a domain with a period, special-use names refused, the local part NFC and the domain lower-cased | The normalised address is what is stored and answered. |
| ninja.05 | validator order per schema: register blank before the type check; login type, then blank, then format; update: null is `""`, then blank, then format, then length | write each schema's order out in its view | The same bad value gets a different message under each schema. |
| ninja.06 | `str` fields refuse numbers (pydantic v2 does not coerce); `max_length` counts characters | anything but a JSON string is `Input should be a valid string`; lengths with `utf8.RuneCountInString` | `len()` counts bytes (planted defect `byte-length-username`, predicted missed: the corpus sends no long non-ASCII value). |
| ninja.07 | query and path ints (`limit`, `offset`, `comment_id`) through pydantic's lax int: whitespace, a sign, digits; the last of repeated values | `pyInt` and a query reader that keeps the last value; `Input should be a valid integer, unable to parse string as an integer` | `strconv.Atoi` alone refuses ` 5` and `+5`. |

Not covered (never sent by the corpus): JSON `NaN` and `Infinity` (Python accepts them, `encoding/json` does not),
a body in UTF-16 or with a byte order mark, pydantic's union errors for a wrong-typed field in `PUT /api/user`
(two keys, `str` and `_Empty`, as the FastAPI port, which runs the original's own schema with pydantic, and the
Express port write them; PORT-LOG entry 6).

Calibrated: pydantic 2, email-validator 2.1.1, django-ninja 1.4.1, Go 1.26 `encoding/json`.
