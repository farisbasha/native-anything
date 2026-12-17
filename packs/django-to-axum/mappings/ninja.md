---
when: phase=port|fix, mode=api, area=handlers|validation|serialization
level: must
check: G16
evidence: examples/api-django-to-axum/port/src/ninja.rs
---
# django-ninja bodies and pydantic rules in Rust

pydantic does not run in the port, so its decisions and messages are written out; the evidence for each is the
original's recorded answers and the local original (PORT-LOG entries 1 and 4).

| id | Django | Axum | Why |
|---|---|---|---|
| ninja.01 | `request.body` parsed as JSON whatever the content type; empty is a 422 on `data`; not JSON is 400 `{"detail": "Cannot parse request body"}` | read the raw bytes, never `Json<T>` | A form or a missing content type is parsed anyway (probes `body-wrong-content-type`, `body-no-content-type`). |
| ninja.02 | `DjangoGetter`: a non-object input is read by attribute and a callable is called | read fields from a `serde_json::Value`; a JSON string answers only `title` (Python's `str.title()`), everything else is missing | `null`, `[]` or `"x"` as the root give `Field required` on the root key, as the probes show. |
| ninja.03 | errors grouped as `{<last element of loc>: [messages]}`, in field order | collect into an ordered map keyed by field name, list index for a list item | `{"tagList": [1]}` reports under `"0"`. |
| ninja.04 | `EmailStr` through email-validator 2.1 (no deliverability check), plus a `can't be blank` validator | `valid_email`: one `@`, dot-atom local part up to 64 characters, a domain with a period, special-use names refused, the domain lower-cased | The normalised address is what is stored and answered (`U1@Example.COM` is `U1@example.com`). |
| ninja.05 | validator order: `before` validators, then the type and length checks, then `after` validators in definition order | write each schema's order out (register: blank before type; login: type, then blank, then format; update: null is `""`, then blank, then format, then length) | The same bad value gets a different message under each schema. |
| ninja.06 | `str` fields refuse numbers (pydantic v2 does not coerce `int` to `str`) | anything but a JSON string is `Input should be a valid string` | probe `field-wrong-type`. |

Not covered (never sent by the corpus): pydantic's union errors for a wrong-typed field in `PUT /api/user` (the port
writes the three member errors as the FastAPI port documents them, unchecked against the original), JSON `NaN` and
`Infinity` (Python accepts them, serde_json does not).

Calibrated: pydantic 2.14, email-validator 2.1.1, django-ninja 1.4.1.
