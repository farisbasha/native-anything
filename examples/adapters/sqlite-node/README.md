# SQLite Node database adapter

A rewrite-anything database adapter, written as a command adapter (protocol `rwa.adapter/0`). It answers one
read-only SQL query at a time with rows. rewrite-anything runs it only because **you** name it in your config.
This sample talks to SQLite through `node:sqlite` (Node 22.5+); replace `connect()` for your database
(`TODO(adapter)`).

## Use

```json
{ "db": { "old": { "connection": { "kind": "adapter", "command": "node ./sqlite-node/adapter.mjs", "options": { "path": "old.db" } }, "tables": { "users": "select * from users" } } } }
```

## Prove it

```
rwa conformance db-adapter -- node adapter.mjs
rwa conformance db-adapter --options connection.json --queries golden-queries.json -- node adapter.mjs
```

The first form uses an in-memory SQLite database. For your own database pass `--options` (a JSON file with the
connection settings) and, for a seeded test database, `--queries` (`[{"sql": "...", "rows": [...]}]`).

Guide: docs/contributing/adapters.md in the rewrite-anything repository. Licence: MIT.
