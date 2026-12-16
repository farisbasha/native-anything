# Versioning and deprecation

What you can rely on when you upgrade `rewrite-anything`, and how a breaking change is made. Short version: while the
version is `0.x` anything can change, but only on purpose, visibly, and with a way back.

## What is public

These are the public interfaces. Everything else (anything under `src/` not listed here, `dist/` internals, helper
scripts, the `rwa mcp` internals beyond its tool list) is internal and can change in any release.

| Interface | Where it is pinned | Version marker |
|---|---|---|
| CLI: command names, flags, exit codes, `--json` output of documented commands | [test/expected/cli-surface.json](../../test/expected/cli-surface.json), checked by `test/cli-surface.test.ts` | package version |
| Config files: `rewrite-anything.config.json` and the old `nativeany.config.json` | the config loader tests (`test/config-compat.test.ts`) | package version |
| Parity report format | [parity-report schema](../../src/core/schema/parity-report.v0.json), `rwa report validate` | `schema` field, currently `v0` |
| Pack format (`pack.yaml`, folder layout, SKILL/AGENTS files) | [pack schema](../../src/core/schema/pack.v0.json), `rwa pack check` | `schema` field, currently `v0` |
| Bench task cards | [bench-task schema](../../src/core/schema/bench-task.v0.json) | `schema` field, currently `v0` |
| Proof ledger entries (the `proofs` branch) | `rwa ledger verify`, [docs/proof-ledger.md](../proof-ledger.md) | the report schema it carries |
| GitHub Action inputs and outputs | [action.yml](../../action.yml) | the Action's tag |

## Version numbers

`MAJOR.MINOR.PATCH`, with pre-releases as `-alpha.N`.

- **PATCH**: bug fixes, docs, new packs, new optional flags. Nothing a script of yours can notice, except fixes.
- **MINOR**: new commands, new flags, new optional report fields, new schema versions next to the old one.
  A flag or command is never removed or renamed in a minor release once the version is `1.0` or later.
- **MAJOR**: removals, renames, changed exit codes, a schema version dropped.
- While the version is `0.x` the rule is relaxed: a minor release may contain breaking changes, but every one is
  listed under **breaking** in the changelog and follows the deprecation steps below whenever a transition is possible.
- Pre-releases (`-alpha.N`) go to the `next` dist-tag. `latest` only moves to a version the project is willing to call stable
  for the interfaces in the table above.

## Schemas

- Schemas are versioned by name (`parity-report.v0.json`, later `v1`). A **v1** schema is frozen once the
  outsider gate has passed ([docs/readiness.md](../readiness.md)); until then `v0` can still change.
- Adding an optional field is not breaking. Removing a field, changing a type, or making a field required is.
- A new schema version is added next to the old one, and the tools read both for at least one MINOR release. `rwa report validate`
  says which version a file uses. `rwa report convert` and `rwa upgrade` helpers (when they exist for the change) migrate old files.
- A schema change needs an RFC ([rfcs/](../../rfcs/README.md)) and the `schema-change` label.

## Pack format and report format in practice

- **Pack format**: a pack written for `pack.v0` keeps passing `rwa pack check` in later releases, or the release notes say
  exactly what to change. `rwa pack check --strict` is what CI runs for verified and stable packs.
- **Report format**: a report written by an older release still validates and still renders. New readers must treat unknown
  fields as informational.
- **Proof status** is not a version: it is computed from the proof ledger ([docs/proof-ledger.md](../proof-ledger.md)).

## Deprecation steps

1. **Announce**: the change is added to the table below and to the changelog under *breaking* or *change* with the date.
   The old form keeps working and prints a one-line warning on stderr that names the replacement (never on stdout, so
   `--json` output stays clean). Skipped only for security fixes.
2. **Overlap**: the old and the new form both work for at least one MINOR release (and at least 30 days).
3. **Remove**: removed in a later release, listed under *breaking* in the changelog. The CLI snapshot test, the schema
   files and the docs change in the same pull request.
4. A change that only the snapshot test notices is still a change: update the snapshot on purpose
   (`UPDATE_SURFACE=1 npm test && npx biome format --write test/expected`), add a `changes/` fragment of type `breaking` or `feature`, and say why in the pull request.

## Deprecations

| What | Replacement | Status |
|---|---|---|
| `nativeany` command (a second `bin` of this package) | `rwa` or `rewrite-anything`. The `native-anything` pointer package (source in [packages/native-anything](../../packages/native-anything)) carries `nativeany` | Announced 16 Dec 2026: the command prints a hint on stderr and still works. **Removal schedule:** not before the first MINOR release after the pointer package 0.2.0 is on npm and rewrite-anything with the hint is released (so `0.4.0-alpha.1` or later), and not before 30 days after the later of the two; then listed under *breaking*. The pointer package does not depend on this bin (it runs the `rwa` entry), so users of `native-anything` are not affected by the removal |
| `nativeany.config.json` | `rewrite-anything.config.json` | Announced. Both load; the old name keeps working until the next MAJOR release |
| `.nativeany/` working folder (app mode) | `.rewrite-anything/` (API mode already uses it) | Announced. App mode keeps writing `.nativeany/` until it is renamed; both will be read until the next MAJOR release |
| `NativeAnyRoute` and other `NativeAny*` Swift helper names in the `expo-to-swiftui` pack | `RewriteAnything*` names | Announced. The snippet keeps its name until the rename lands with an alias so existing ports keep compiling |
| `status` typed in a `pack.yaml` | status computed from the proof ledger | Done: the field is ignored |

Entries that this project has not yet implemented the replacement for are announced here first so nobody is surprised; the
Status column says what actually works today.

## Releasing

Maintainers only. The release is tag-driven ([.github/workflows/release.yml](../../.github/workflows/release.yml)).

1. A release pull request: `node scripts/changelog.mjs release <version>` folds the `changes/` fragments into
   `CHANGELOG.md`, and `package.json` gets the version. Then run `node scripts/readme-facts.mjs --write` so the README banner names the new version (a test fails otherwise). `npm run check:package` must pass (it also refuses install scripts
   and experimental packs).
2. Merge, then tag the merge commit: `git tag v<version> && git push origin v<version>`.
3. The workflow checks that the tag matches `package.json`, runs lint, typecheck, tests and the package check, and runs
   `npm publish --provenance`. Pre-releases go to `next`, stable versions to `latest`. The npm page then shows the
   provenance badge, linking the package to this repository and workflow run.
4. A dry run: run the workflow by hand (`workflow_dispatch`, `dry_run` on): every step except the publish.

**Owner step: npm trusted publishing.** On npmjs.com open the package, Settings, *Trusted Publisher*, choose GitHub Actions,
and enter organisation or user, repository `rewrite-anything`, workflow file `release.yml`. After that the workflow publishes
with no stored secret. Until it is set up, an `NPM_TOKEN` repository secret (an automation token) also works; the workflow
uses it only when it exists and never creates one.
