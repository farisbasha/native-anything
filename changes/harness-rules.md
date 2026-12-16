---
type: feature
---
The rules engine: `rwa next` now prints the rules for its step (phase and mode cards, the stack playbooks of the pair,
the pack and local rules, filtered by `when`, within a word budget). `rwa rules --for-step|show|lint|add|export|upgrade`,
`rwa new stack`, the rule set pinned at plan approval with its digest in every run record. `rwa rules lint harness
stacks packs` runs in the tests. Stack ARRIVING route rules are renamed `serve.NN` (their ids clashed with DISCOVER's).
