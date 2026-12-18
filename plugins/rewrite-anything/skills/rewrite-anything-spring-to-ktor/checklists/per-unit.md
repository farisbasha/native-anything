---
when: phase=port|fix, mode=api
level: should
check: review
evidence: packs/spring-to-ktor/proof/PORT-LOG.md
---
# Per unit

- per-unit.01 Read the controller method and everything it calls: param class, validators, service, repository, mapper XML.
- per-unit.02 Keep the original order of checks: body and validation, then the 404, then the 403 (`ArticleApi.updateArticle`).
- per-unit.03 Use the original's param class shape for the body (`json.02`, `json.04`) and its getters for the answer (`json.05`).
- per-unit.04 Run the proof for this unit and fix one cause per run.
- per-unit.05 Note every rule you used in `MAPPING.md`.
