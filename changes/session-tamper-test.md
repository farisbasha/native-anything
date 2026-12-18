---
type: internal
---
The session tests of the three nextjs-api ports tamper with the ciphertext instead of the last two characters of the token, which left the token valid about once in 430 runs (issue 644).
