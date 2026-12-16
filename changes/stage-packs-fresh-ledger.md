---
type: fix
---
The npm package now ships every pack the proof ledger marks verified: packing pulls the ledger fresh instead of reusing an old `./proofs` folder, which left `expo-to-swiftui`, `django-to-express` and `laravel-to-express` out of 0.4.0-alpha.1. `npm publish` by hand runs lint, the build and a fast smoke instead of the full suite (the release workflow still runs everything).
