# Pack manifest, schema v0 (src/core/schema/pack.v0.json). Packs hold knowledge, never engine code.
# Run `rwa pack ready {{id}}` after every change: it lists what is still open. Each unfinished marker is a warning.
schema_version: 0
id: {{id}}
title: {{title}}   # TODO(pack): use the real product names
mode: api
from:
  framework: {{from}}
  tested_versions: ["TODO(pack): the exact version you tested, for example 'Framework 5.2'"]
to:
  framework: {{to}}
  tested_versions: ["TODO(pack): the exact version you tested"]
profiles: []   # TODO(pack): engine profiles this pack relies on (see docs/packs/WRITING-A-PACK.md)
maintainers:
  - {{maintainer}}
targets_schema:
  parity_report: 0
entry:
  skill: SKILL.md
  agents_snippet: AGENTS.md
  poster: poster.json
examples:
  licence: NOASSERTION   # TODO(pack): SPDX id of the sample (MIT, Apache-2.0 ...). No copyleft.
  source: TODO(pack) URL of the sample, or "this repository"
commands:
  - run: npx rewrite-anything doctor
    purpose: Check the machine before the first port.
  - run: npx rewrite-anything parity api --config rewrite-anything.api.json
    purpose: Replay the corpus against the original and the port, then diff responses, database rows and the access matrix.
# Status is never typed here: it is computed from the proof ledger (docs/proof-ledger.md).
# After your proof run: copy out/parity-report.v0.json and out/report.html into examples/api-{{id}}/results/ and
# uncomment the next three lines, then run `rwa report validate` on the report (docs/api-proofs.md, "Add another pair").
# proof:
#   report: ../../examples/api-{{id}}/results/parity-report.v0.json
#   board: ../../examples/api-{{id}}/results/report.html
proof: {}
