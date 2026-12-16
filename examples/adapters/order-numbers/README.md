# Order Numbers normaliser

A rewrite-anything response normaliser, written as a command adapter (protocol `rwa.adapter/0`). rewrite-anything sends it
every response body of the run (original and port, and the extra runs that measure the noise floor) in batches, **before**
its own rules (ids, timestamps, tokens, ...) run, and compares what comes back. It replaces values that differ between two
runs of the same application by a stable placeholder. rewrite-anything runs it only because **you** name it in your config.

A normaliser hides differences: that is its job and its risk. Mask the smallest thing that is truly volatile. The report
lists every command normaliser that ran, so a reader can review the rule.

## Use

```json
{ "normalise": { "commands": [{ "id": "order-numbers", "command": "node ./order-numbers/adapter.mjs" }] } }
```

Each body arrives as `{ "kind": "json" | "text", "value": ..., "side", "request", "method", "path", "status" }`; answer
with `{ "value": ... }` in the same order (`json` stays any JSON, `text` stays a string).

## Prove it

```
rwa conformance normaliser --source sample.json --golden golden.json -- node adapter.mjs
```

The kit checks the protocol, that every item is answered in order, that the same input gives the same output, that
normalising twice changes nothing (idempotent), that two plainly different values still differ afterwards, and, with
`--source` (a list of items) and `--golden` (the expected values), your own cases.

Guide: docs/contributing/adapters.md in the rewrite-anything repository. Licence: MIT.
