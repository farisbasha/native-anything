---
when: phase=port|fix, mode=api, area=errors|handlers
level: must
check: G16
evidence: examples/api-express-to-axum/port/src/errors.rs
---
# Express to Axum: errors and their texts

The original's error middleware answers every error with `{"errors":{"body":[message]}}`: 401, 403, 404 and 422 for
its own error classes, 500 for anything else, and the message is the JavaScript one. In the RealWorld run 107 of 419
answers of the original are such 500s. Their texts are API: the port must produce them at the same statement.

| id | Express | Axum | Why |
|---|---|---|---|
| errors.01 | `errorHandler(err, req, res, next)` | an `AppError` enum with `IntoResponse`; handlers return `Result<Response, AppError>` | One place maps classes to statuses; `?` carries every other error to the 500 branch. |
| errors.02 | a TypeError of the handler: `Cannot read properties of undefined (reading 'user')`, `Cannot destructure property 'title' of 'req.body.article' as it is undefined.`, `tagList is not iterable`, `string.trim is not a function` | read the body in the original's statement order and return the same text where JavaScript would throw | A Rust port has no TypeError; without this the probes `body-empty-object`, `body-null` and `body-no-content-type` all differ. |
| errors.03 | library errors: `jsonwebtoken`, `bcrypt` | copy each text from the library at the pinned version by calling it with bad input | The port first guessed `bcrypt.compare`'s text for a number and was wrong: `data and hash must be strings` (`quirks/15`, PORT-LOG). |
| errors.04 | a Postgres error through Sequelize | pass `sqlx::error::DatabaseError::message()` through unchanged; a unique violation (23505) becomes `Validation error` | `LIMIT must not be negative`, `invalid input syntax for type integer: "x"`, `value too long for type character varying(255)` come from Postgres on both sides. |
| errors.05 | Sequelize's type check on save | before the INSERT or UPDATE: `string violation: <field> cannot be an array or an object`, joined with `,\n` | A STRING or TEXT attribute refuses arrays and objects; numbers and booleans are stored as text (`quirks/11`, `quirks/12`). |
| errors.06 | `JSON.parse` (V8, Node 22) | a JSON parser that reports V8's texts with position, line and column, tested against a table Node produced (`port/src/testdata/v8json-cases.json`) | `{not json` answers `Expected property name or '}' in JSON at position 1 (line 1 column 2)` (10 probes). serde_json's messages differ. |

Calibrated: jsonwebtoken 9.0.3, bcrypt 6, Sequelize 6.37, Postgres 17, Node 22.24.
