---
when: phase=discover, mode=api
---
# API mode: discover

A unit is an endpoint group. You need the original running in a container with its own database, a reset that empties it, and a request corpus.

## api.discover.01 Find the corpus source
- level: must
- check: G1

Look for a Bruno or Postman collection, an OpenAPI file, or the test suite's requests. For Next.js, `rwa routes --requests` writes a starter list. Record the source with its file as evidence.
Do: quote the collection file and the request count.
Don't: write a corpus only from the route list when the project ships a collection.
Why: the proof reaches only what the corpus reaches.

## api.discover.02 Record the global behaviour
- level: must
- check: G1

Quote the body parser and its size limit, CORS, case sensitivity, trailing slashes, the 404 handler and the error handler.
Do: quote `app.use(express.json())` and the error middleware's file.
Don't: assume framework defaults.
Why: these cause most findings of a first run.

## api.discover.03 Record auth, roles and side effects
- level: must
- check: G1

Name the auth scheme, every role the access matrix needs, and each external call: mail, queues, webhooks, storage.
Do: `{"kind": "smtp", "evidence": {"file": "lib/mail.js", "quote": "createTransport"}}`.
Don't: leave out a service because it is mocked in tests.
Why: side effects are compared through sinks; an unlisted one is unchecked.

## api.discover.04 Confirm the reset gives a fresh database
- level: must
- check: G2

Run the reset twice and read a table after each.
Do: a reset that drops and migrates in under a minute.
Don't: accept a reset that only restarts the service.
Why: rows left from a run become false differences.
