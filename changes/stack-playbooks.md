---
type: feature
---
Stack playbooks (`stacks/<id>/DISCOVER.md`, `LEAVING.md`, `ARRIVING.md`) for 20 frameworks: where each keeps its run command, routes or screens, auth and seed, how to write them into `discovery.json`, what it does implicitly that a port must keep, and how to build a port in it that the proof can start. Shipped in the npm package; agents read them with the new MCP tool `playbook` or the resources `rwa://stacks/<id>/<file>`, and the agent instructions now say to discover before planning. `templates/stack/` starts a new one. `evals/discover/` and `scripts/discover-eval.mjs` measure how well an agent fills `discovery.json` against hand-labelled truth, scored by scripts only.
