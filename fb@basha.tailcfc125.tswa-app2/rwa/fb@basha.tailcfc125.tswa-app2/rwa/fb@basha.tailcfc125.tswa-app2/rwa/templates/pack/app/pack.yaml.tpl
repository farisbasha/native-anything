# Pack manifest, schema v0 (src/core/schema/pack.v0.json). Packs hold knowledge, never engine code.
# Run `rwa pack check packs/{{id}}` after every change. Each unfinished marker is a warning until you remove it.
schema_version: 0
id: {{id}}
title: {{title}}   # TODO(pack): use the real product names
mode: app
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
# Status is never typed here: it is computed from the proof ledger (docs/proof-ledger.md).
proof: {}   # TODO(pack): optional: report: proof/parity-report.v0.json (your own showcase report, once `rwa report validate` accepts it)
