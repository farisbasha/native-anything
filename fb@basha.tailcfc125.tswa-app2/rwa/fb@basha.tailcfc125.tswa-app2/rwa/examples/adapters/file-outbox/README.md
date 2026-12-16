# File Outbox sink

A rewrite-anything sink, written as a command adapter (protocol `rwa.adapter/0`). rewrite-anything starts it once
per run, hands the application the variables `start` returns (here `RWA_FILE_OUTBOX_FILE`), and asks it after every
request what happened (`drain`). Original and port are then compared event by event. rewrite-anything runs it only
because **you** name it in your config.

## Use

```json
{ "sinks": { "commands": [{ "id": "file-outbox", "command": "node ./file-outbox/adapter.mjs" }] } }
```

Events: `{ "kind": "file-outbox", "label": "..." }`; add `body` or `text` for more to compare.

## Prove it

```
rwa conformance sink -- node adapter.mjs
```

`selftest` is optional but lets the kit prove that events are captured and that `drain` forgets what it returned.

Guide: docs/contributing/adapters.md in the rewrite-anything repository. Licence: MIT.
