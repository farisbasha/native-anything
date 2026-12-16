# Before the port

- The original runs in Docker with its own database and a fixed `APP_KEY`.
- The queue driver is `sync`, or the sinks have a `settleMs` that covers the worker.
- Mail host, mail port and webhook URL come from env variables on both sides.
- The rate limit can be raised by env on both sides.
- A reset command gives a fresh database in under 10 seconds.
- The original's own tests pass, or the failing ones are listed.
- A corpus exists (OpenAPI, Bruno, Postman or hand-written) and has at least one request per route.
- The corpus has a request for each side-effect branch and a second role for the access matrix.
- You know whether clients send `Accept: application/json`; the config sets `headers.Accept` to match.
- Each logical table has one SELECT per side.
