---
when: phase=port|fix, mode=api
level: should
check: review
evidence: packs/nextjs-api-to-express/proof/parity-report.v0.json
---
# Per route folder

- per-unit.01 Read the handler and every function it calls (validation, mapper, session helper)
- per-unit.02 Copy the validation schema and the database calls verbatim; change only request and response glue
- per-unit.03 Probe the original with `curl -i`: success, validation error, not logged in, wrong owner, unknown id, bad JSON
- per-unit.04 Keep status codes, error envelope and content type; keep odd behaviour and mark it `sic`
- per-unit.05 Add the request and its failure paths to the corpus
- per-unit.06 Run `rwa parity api`, fix one cause per loop
- per-unit.07 Write the rules you used into `MAPPING.md`
- per-unit.08 Keep a handler that looks wrong (no auth check, a validation that demands a field the client never sends) as it is, with a comment `sic`, and report it to the owner. Put the fix behind an opt-in switch and under `intended_differences` (kernel K6).
