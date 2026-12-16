---
type: internal
---
API mode: corpus importers, database adapters and sinks are now registries (`src/modes/api/{corpus,db,sinks}/registry.ts`); the built-ins register themselves and an unknown kind lists the registered ones. No config change.
