---
type: feature
---
`rwa detect` now ends with a plan: rewrite targets for each app or service, the packs that cover them (status from the proof ledger), the proof mode (app, api, web) and the exact next commands (`--to` picks a target). `rwa init --auto [dir] [--to <target>]` writes a working `rewrite-anything.config.json` for the detected stack (API: start/stop/reset, ports, corpus from OpenAPI or Next.js routes, database mapping skeleton from env names; app: screens; web: flow file) plus the agent files, prints each guess with its confidence, and keeps your edits. `rwa inventory --init` writes `rewrite-anything.config.json`.
