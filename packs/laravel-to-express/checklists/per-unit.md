---
when: phase=port|fix, mode=api
level: should
check: review
evidence: packs/laravel-to-express/proof/parity-report.v0.json
---
# Per route group

- per-unit.01 Read the route, the FormRequest, the controller, the model, the resource and the policy it uses.
- per-unit.02 Port the order of checks: auth, validation, lookup, policy.
- per-unit.03 Port message wording and status codes before improving them.
- per-unit.04 Port events, mail and webhooks of this group, with the same conditions.
- per-unit.05 Run `rwa parity api` and fix one cause per iteration.
- per-unit.06 Note every decision in `MAPPING.md`.
- per-unit.07 Port behaviour, then style. Copy quirks first (message wording, status codes, ordering, no transaction); improve after the report is green, as an intended difference.
- per-unit.08 Record every decision in `MAPPING.md` with a number (D1, D2 ...) next to the files it touches.
