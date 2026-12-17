## Pack: `<id>`

<!-- Writing a pack: docs/packs/WRITING-A-PACK.md. Backend pack: docs/api-proofs.md "Add another pair". -->

- [ ] `rwa pack ready <id>` shows no red line (it covers `rwa pack check`, `rwa agents sync` and the proof folder contract)
- [ ] `rwa pack check packs/<id> --strict` has no errors and I fixed or can explain each warning
- [ ] Every mapping file has an evidence link in `mappings/README.md` that I opened
- [ ] The sample licence is permissive and written in `pack.yaml` and the licence file in `examples/`
- [ ] `status` is `experimental` (verified is earned in CI, never claimed)
- [ ] I read `SKILL.md`, the rule files and every `commands` entry: nothing downloads and runs unknown code, reads secrets, or leaves the project folder
- [ ] No scripts outside `snippets/` and `examples/`, no third-party logos
- [ ] I am the maintainer and will answer when a new version breaks this pack

- [ ] Changelog fragment `changes/pack-<id>.md`, or `no-changelog: <reason>` below

Proof path (which reference, driver and comparator):

Hosted proof: backend packs get one from a maintainer, who adds the label `run-proof` after reading `rig/` and `port/`. Ask here:
- [ ] Please run the hosted proof (my local run: report in `examples/api-<id>/results/`, numbers: <the MATCH line of your run>)

What "green" means: the required check is **`ci-ok`**, which waits for every other CI job. It must be green to merge; the
hosted proof is separate and never blocks the merge. The first pull request from a new contributor waits for a maintainer
to approve the CI run.

<!-- rwa:contrib:checklist:start -->
`rwa pr ready` shows no TODO or FAIL line (paste its output above or below). It ran:

Add or fix a rule or mapping in one pack (`pack-rule`):
- [ ] `rwa pack check packs/{name} --strict`
- [ ] `rwa agents sync --check`
- [ ] `rwa docs check`

Add a migration pair (a pack) (`pack`):
- [ ] `rwa pack ready {name}`
- [ ] `rwa pack check packs/{name} --strict`
- [ ] `rwa agents sync --check`
- [ ] `rwa docs check`
<!-- rwa:contrib:checklist:end -->
