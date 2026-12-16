# Before the port

- The original builds from a pinned commit and runs in a container with its own database.
- A request corpus exists (the service's collection, an OpenAPI file, or requests written for it) and the original
  answers it without crashing; requests it cannot answer are listed.
- The same database engine and schema are available to the port (or the logical mapping is written for both sides).
- You read the global behaviour of the original: body parsing, limits, CORS, 404 page, error handler.
- The config has a `reset` command for each side that gives a fresh database in under a minute.
