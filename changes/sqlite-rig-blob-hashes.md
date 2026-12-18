---
type: fix
---
API proof rigs on SQLite (flask-to-fastapi, spring-to-nestjs, spring-to-go, spring-to-axum, the RealWorld example) print a
password hash stored as a BLOB as its text, so the `bcrypt-cost` column treatment compares the cost instead of only the length.
