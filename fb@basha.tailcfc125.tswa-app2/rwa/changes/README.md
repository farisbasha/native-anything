# Changelog fragments

Every pull request that changes code, packs or templates adds **one small file here** instead of editing
`CHANGELOG.md`. Two pull requests never conflict on the changelog this way. At release, `scripts/changelog.mjs`
assembles the fragments and deletes them.

```
changes/<short-slug>.md
```

```markdown
---
type: feature
---
`rwa docs check`: one line saying what changed for a user, in plain words.
```

`type` is one of `breaking`, `feature`, `fix`, `change`, `docs`, `internal` (default `change`). Write for the person who
upgrades, not for the reviewer. A fragment may have extra lines (indent is added for you).

Nothing to say? Put `no-changelog: <reason>` in the pull request description. Tests-only, docs-only and CI-only
changes need no fragment.

Commands: `node scripts/changelog.mjs preview` shows the next notes; `node scripts/changelog.mjs check` is what CI runs;
`node scripts/changelog.mjs release <version>` is run by the maintainer who cuts a release.
