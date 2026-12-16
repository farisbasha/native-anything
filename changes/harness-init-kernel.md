---
type: feature
---
`rwa init` writes the kernel (harness/kernel.md) as the agent instructions and the rwa-loop skill; every other rule
reaches the agent through `rwa next`. `templates/agents/` and the plugin's rwa-loop skill are generated from the
kernel by `rwa agents sync`. `rwa init --agent claude --guard [--original <dir>]` adds Claude Code deny rules for the
original, `judge.lock` and the journal.
