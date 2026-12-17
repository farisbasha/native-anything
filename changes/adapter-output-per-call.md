---
type: fix
---
Command adapters: the 32 MB output limit counts one call, not the whole session, so a normaliser can serve a corpus of any size. One call over 32 MB is still an error.
