# Before the port

- The original builds from a pinned commit and runs in a container with its own database (patch the dependency set, not the code).
- A request corpus exists (collection, OpenAPI file, or requests written for it) and the requests the original cannot
  answer are listed; write `flow/` requests it accepts for the same endpoints.
- The same schema is available to the port (same table and column names) or the logical mapping is written for both sides.
- You read the global behaviour of the original: error handlers, `strict_slashes`, CORS, JWT config, the 404 and 405 pages.
- The config has a `reset` command for each side that gives a fresh database in under a minute.
