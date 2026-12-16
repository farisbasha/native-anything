---
when: phase=scaffold|port|fix
evidence: TODO a path in this repository (examples/... or packs/...)
---
# TODO Framework: arriving

## setup.01 TODO Start the port on the port the config names
- level: must
- check: G8

TODO: the start command and how it reads its port.
Do: TODO `PORT=3001 <start command>`.
Don't: hard-code the original's port; both sides run at once.

## setup.02 TODO Reset the port with the original's seed
- level: must
- check: G9

TODO: drop, migrate, seed with the same data as the original.
Do: TODO the reset command.
Don't: seed the port with its own fixtures.
