# Before the port

- The original builds and runs in Docker with its own PostgreSQL.
- `SECRET_KEY`, `DEBUG=false` and the database URL are set from the environment, not from the image.
- A `reset` command gives a fresh, migrated database in under a minute.
- Every route of every router is listed, with its auth mode (none, required, `pass_even`).
- Each exception handler in `config/urls.py` is listed with the status and body it prints.
- A request for each failure kind was sent to the original and its answer written down (empty body, invalid
  JSON, wrong type, missing field, negative `limit`, duplicate, unknown id, garbage token, wrong method).
- Models, relations and the table each one maps to are listed (`manage.py sqlmigrate`, or `pg_dump -s`).
- Signals, receivers, management commands and background tasks are listed, or the list says there are none.
- The password hasher and the token library are named, with versions.
- The mail and webhook URLs are read from the environment, so the sinks can catch them.
