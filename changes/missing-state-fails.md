---
type: fix
---
`rwa web compare`: a state that the original, the port or a noise folder did not capture now FAILS. Before, only the states both folders held were compared, so a capture that stopped half way could end in "all states pass". `--flow <flow.json>` names the states that must be there.
