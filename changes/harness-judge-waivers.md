---
type: feature
---
Judge lock and waivers in a migration: `rwa prove` accepts added requests and tightened tolerances on its own (the
lock moves, the event is logged) and refuses anything else with `judge-config-changed` until a person runs
`rwa judge relock --reason`. `rwa waiver propose|approve|reject|list`: a pending waiver leaves the unit `waiting`,
`rwa waivers audit` lists who approved each (or `auto`). A pass after a failure with nothing changed is `flaky`.
Guide: docs/loop.md.
