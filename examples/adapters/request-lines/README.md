# Request Lines importer

A rewrite-anything corpus importer, written as a command adapter (protocol `rwa.adapter/0`). rewrite-anything runs it
only because **you** name it in your config; it is never discovered or installed by name.

## Use

```json
{ "corpus": [{ "kind": "command", "command": "node ./request-lines/adapter.mjs", "source": "requests.txt" }] }
```

## Prove it

```
rwa conformance importer --source sample.txt --golden golden.json -- node adapter.mjs
```

Every line must say PASS (skips are listed with the reason). Then replace the sample reader in `adapter.mjs`
(`TODO(adapter)`), keep `sample.txt` and `golden.json` in step, and run the command again.

Guide: docs/contributing/adapters.md in the rewrite-anything repository. Licence: MIT.
