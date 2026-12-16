---
type: feature
---
Command-adapter protocol v0 (`rwa.adapter/0`): an API-mode corpus importer (`"kind": "command"`), database adapter (`"kind": "adapter"`) or sink (`sinks.commands`) can be any program you name in the config, speaking JSON lines over stdin/stdout. `rwa conformance importer|db-adapter|sink|driver -- <command>` proves an adapter against fixtures; `rwa new importer|db-adapter|sink <id>` scaffolds one (`--builtin` for an in-repo one). Guide: docs/contributing/adapters.md.
