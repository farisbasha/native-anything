---
type: feature
---
`discovery@0`: the file your agent writes after reading a repository (`.rewrite-anything/discovery.json`): how to run, reset and seed each app or service, its auth, external services and every route with a sample, each claim with a file and a quote. Its checks (quotes really in the file, paths inside the project, no credential values, every path parameter sampled) run first, and stop on any error, when `rwa init --auto --from-discovery <file>` (and the MCP `init_auto` tool's `fromDiscovery`) writes the config from it, with a request corpus built from the real routes instead of one smoke request.
