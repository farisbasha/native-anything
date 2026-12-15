# Pack manifest, schema v0 (src/core/schema/pack.v0.json). Packs hold knowledge, never engine code.
# Run `rwa pack check packs/{{id}}` after every change. Every TODO(pack) is a warning until you remove it.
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
status: experimental   # experimental -> verified -> stable; see docs/packs/STYLE.md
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
proof:
  # report: proof/parity-report.v0.json   # TODO(pack): add once `rwa report validate` accepts your report
  reproduced_in_ci: false
