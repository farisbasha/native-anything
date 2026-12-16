---
type: feature
---
`rwa pr ready`: one command for any pull request to this repository. It names the contribution type from the changed files (`harness/contrib/types.yaml`), refuses paths outside it and the never-list (for example `out-of-scope: judge path`), checks generated files and the changelog fragment, runs the type's checks and prints the pull request body. The root AGENTS.md, CLAUDE.md, Cursor rule, Copilot instructions and the CONTRIBUTING and pull request template blocks are now generated from the same file by `rwa agents sync`. The npm package no longer ships the repository's AGENTS.md (`rwa init` writes your agent files).
