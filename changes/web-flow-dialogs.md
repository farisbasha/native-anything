---
type: feature
---
Web captures: `alert`, `confirm` and `prompt` no longer stop a capture. Each is answered like a person clicking OK and recorded under `dialogs` in the state's page log (`--console`); no check compares them yet.
