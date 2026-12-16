## What and why

## Checklist

- [ ] `npm run lint`, `npm run typecheck` and `npm test` pass
- [ ] I ran what I am submitting (an AI-written change is fine; the person submitting is accountable for it)
- [ ] Docs updated where behaviour changed (`rwa docs check` is green)
- [ ] No match threshold changed, or the evidence for it is included (use the judge-change template)
- [ ] No screenshots of private apps

Want the hosted proof (a pack or an example)? Write `run-proof please` in this description; you cannot start it from a fork, a maintainer adds the label `run-proof` after reading `rig/` and `port/`.
Adding a pack? Use the pack template: add `?template=pack.md` to the pull request URL (also `adapter.md`, `judge-change.md`, `docs.md`).
To merge, the required check `ci-ok` must be green: it waits for every other CI job. A first-time contributor's CI run waits for a maintainer to approve it.

<!-- rwa:contrib:checklist:start -->
`rwa pr ready` shows no TODO or FAIL line (paste its output above or below). It ran:

Change a harness rule (kernel, phase, mode or contributor card) (`harness-rule`):
- [ ] `rwa agents sync`
- [ ] `rwa agents sync --check`
- [ ] `rwa docs check`
- [ ] `npm test -- contrib`

Add an eval or bench task (`eval-task`):
- [ ] `rwa docs check`
- [ ] `npm test`

Fix a bug or add a small feature (`bugfix`):
- [ ] `npm run lint`
- [ ] `npm run typecheck`
- [ ] `npm test`
<!-- rwa:contrib:checklist:end -->
