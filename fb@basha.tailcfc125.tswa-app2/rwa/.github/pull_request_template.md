## What and why

## Checklist

- [ ] `npm run lint`, `npm run typecheck` and `npm test` pass
- [ ] I ran what I am submitting (an AI-written change is fine; the person submitting is accountable for it)
- [ ] Docs updated where behaviour changed (`rwa docs check` is green)
- [ ] No parity threshold changed, or the evidence for it is included (use the judge-change template)
- [ ] No screenshots of private apps

Adding a pack? Use the pack template: add `?template=pack.md` to the pull request URL (also `adapter.md`, `judge-change.md`, `docs.md`).
To merge, the required check `ci-ok` must be green: it waits for every other CI job. A first-time contributor's CI run waits for a maintainer to approve it.
