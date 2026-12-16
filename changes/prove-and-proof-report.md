---
type: breaking
---
Plain words: `rwa prove` is the command that compares the port with the original (`rwa prove <screen>`, `rwa prove api`, `rwa prove --noise-floor`). The old command name still runs as a hidden alias, so scripts keep working, but it is no longer listed in help.
- Reports are written as `proof-report.v0.json` with schema id `rewrite-anything/proof-report@0`. Reports written by earlier versions (old file name and old schema id) are still read and validated, and committed sample reports are kept byte for byte.
- App-mode results moved to a `proof/` folder (for example `examples/streakly-swiftui/proof/`); `rwa waivers` and `rwa pack ready` still find the old folder and file.
- MCP tools are `prove_app` and `prove_api`; the old tool names still answer but are not listed.
- Badges read `5/5 match ✓` (`docs/badges/match-ios.svg`, `match-android.svg`; `rwa badge` defaults to `match.svg` and `api-match.svg`). The pull request comment heading is "Proof", and the GitHub Action updates comments written by earlier versions instead of posting a second one.
- The benchmark is called RewriteBench (`docs/rewrite-bench.md`). Pack manifests use `targets_schema.proof_report`; the old key is read as the new one.
- The flows block in a proof report names its count `summary.flowsMatched` (flows passed over flows run).
