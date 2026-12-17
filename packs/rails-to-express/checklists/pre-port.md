---
when: phase=plan|scaffold, mode=api
level: should
check: review
evidence: examples/api-rails-to-express/README.md
---
# Before the port

- pre-port.01 The original builds and runs in Docker on this machine, in production mode, with its own PostgreSQL and Redis.
- pre-port.02 Tests of the original pass, or the failing ones are listed.
- pre-port.03 The same seed data is available to both sides, and one `reset` command restores it in under 10 seconds.
- pre-port.04 `rails routes` is saved next to the plan. Controllers that lack an action the router lists are written down.
- pre-port.05 Every site setting that changes behaviour (`Setting` defaults, `ENV`) is listed and set the same on both sides.
- pre-port.06 You know which queue adapter the original uses. Without a worker, run the jobs inline (a rig patch) or leave their effects out of the corpus.
- pre-port.07 A corpus exists (OpenAPI, request collection or hand-written) with at least one request per route and a second role for the access matrix.
- pre-port.08 Tokens come from the real token endpoint in the corpus, not from the database, so the grant and its errors are compared too.
- pre-port.09 Each logical table has one SELECT per side. Ids and counters are compared; password hashes and tokens are not.
- pre-port.10 Anything you will not port (search index, mail, uploads, markdown features) is listed before the first endpoint and kept out of the corpus.
- pre-port.11 The replay points at throw-away containers: it sends writes and deletes.
