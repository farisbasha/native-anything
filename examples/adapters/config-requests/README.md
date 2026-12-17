# Config Requests importer

A rewrite-anything corpus importer, written as a command adapter (protocol `rwa.adapter/0`). rewrite-anything runs it
only because **you** name it in your config; it is never discovered or installed by name.

It reads another API proof config (`*.api.json`) and returns the hand-written requests of its `"kind": "requests"`
sources, in order and unchanged (same ids, same bodies). Two proofs of the same original then replay exactly the same
requests without a copy that can drift. Other sources of that config (Bruno, OpenAPI, Postman) are not followed: list
them in your own config. A request that uses `form` (multipart) or `sides` (per-side overrides) cannot travel through
the protocol and is refused with an error, never changed.

## Use

```json
{ "corpus": [{ "kind": "command", "command": "node ../adapters/config-requests/adapter.mjs", "source": "../api-spring-to-nestjs/spring-vs-nestjs.api.json" }] }
```

`command` runs in the folder of your config; `source` is resolved from there too. `"options": { "pathPrefix": "/api" }`
puts `/api` before every imported path: one shared corpus (for example `examples/corpora/realworld-edges.api.json`, paths
without a prefix) then serves an application that mounts its API under `/api` and one that does not. Keep your pair's own requests in a
second `"kind": "requests"` source of your config.

## Prove it

```
rwa conformance importer --source sample.api.json --golden golden.json -- node adapter.mjs
```

Every line must say PASS. `test/api/shared-corpus.test.ts` also checks, for every proof config that uses this importer,
that it replays exactly the requests of the config it names.

Guide: docs/contributing/adapters.md in the rewrite-anything repository. Licence: MIT.
