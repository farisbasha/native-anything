# Versioning and deprecation

What you can rely on when you upgrade `rewrite-anything`, and how a breaking change is made. Short version: while the
version is `0.x` anything can change, but only on purpose, visibly, and with a way back.

## What is public

These are the public interfaces. Everything else (anything under `src/` not listed here, `dist/` internals, helper
scripts, the `rwa mcp` internals beyond its tool list) is internal and can change in any release.

| Interface | Where it is pinned | Version marker |
|---|---|---|
| CLI: command names, flags, exit codes, `--json` output of documented commands | [test/expected/cli-surface.json](../../test/expected/cli-surface.json), checked by `test/cli-surface.test.ts` | package version |
| Config file: `rewrite-anything.config.json` (the pre-rename file name is still read) | the config loader tests (`test/config-compat.test.ts`) | package version |
| Proof report format | [proof report schema](../../src/core/schema/proof-report.v0.json), `rwa report validate` | `schema` field, currently `v0` |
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

- Schemas are versioned by name (`proof-report.v0.json`, later `v1`). A **v1** schema is frozen once the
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
| The pre-rename command | `rwa` or `rewrite-anything` | **Removed** in 0.3.0-alpha.3 (maintainer decision, 16 Dec 2026: the old name had no users). The npm package under the previous name is deprecated and not maintained |
| The pre-rename name everywhere else (owner decision, 16 Dec 2026: one name, rewrite-anything) | see the rows below | **Done** in 0.3.0-alpha.3, an intentional CLI surface change (help text, `--init` output, file and folder names, environment variables, error messages; command and flag names are unchanged, so `test/expected/cli-surface.json` did not move). A test (`test/old-name-guard.test.ts`) fails if the old name comes back in any tracked file |
| Pre-rename config file name | `rewrite-anything.config.json` | **Renamed** in 0.3.0-alpha.3. `inventory --init` writes only the new name; a config with the old name is still found and read (silently) until the next MAJOR release |
| Pre-rename app-mode work folder | `.rewrite-anything/` (shared with API mode and installed packs) | **Renamed** in 0.3.0-alpha.3. New results go to `.rewrite-anything/`; a project whose old folder already holds captures (`ref/`, `runs/`) keeps using it until the new folder has its own |
| Pre-rename environment variables | `RWA_*` (`RWA_OUT_DIR`, `RWA_BUILD_LOCK`, `RWA_NO_PREAPPROVE`; seed scripts get `RWA_UDID`, `RWA_ORIGINAL_DATA`, `RWA_NATIVE_DATA` on iOS and `RWA_SERIAL`, `RWA_ORIGINAL_PKG`, `RWA_NATIVE_PKG` on Android). `REWRITE_ANYTHING_OUT_DIR` keeps working | **Renamed** in 0.3.0-alpha.3. The old prefix is still read, and seed scripts still receive it next to `RWA_*`, until the next MAJOR release |
| Pre-rename route key and helper names in the packs | `RwaRoute` (iOS launch argument `-RwaRoute <route>`, Android intent extra `RwaRoute`), snippets `RwaRoute.swift` / `RwaRoute.kt`, `RwaConfig` | **Renamed** in 0.3.0-alpha.3. `rwa prove` sends the old key as well, so apps ported earlier keep opening the right screen; new ports read only `RwaRoute` |
| `status` typed in a `pack.yaml` | status computed from the proof ledger | Done: the field is ignored |
| The per-pack `AGENTS.md` paste-in snippet (`entry.agents_snippet`) | the kernel that `rwa init` writes, plus the pack rules `rwa next` prints for each step | **Deprecated** after 0.4.0-alpha.1 (harness design 7.4): `rwa new pack` no longer writes it and `rwa pack check` no longer requires it; a pack that has one is still checked. The files and the manifest key are removed in the release after the next one |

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

Which packs go into the package is decided by the proof ledger at packing time: `prepack` runs
`scripts/stage-packs.mjs`, which pulls the `proofs` branch fresh every time (an old `./proofs` folder from an earlier
pull is never used on its own; it once left three verified packs out of 0.4.0-alpha.1). The log line `packs: shipped
[...]` lists them. `RWA_LEDGER=<dir>` uses a ledger folder on purpose.

Publishing by hand from a maintainer's machine (when the workflow cannot) is safe on a small laptop: `prepublishOnly`
runs lint, the build and a fast smoke (`scripts/publish-smoke.mjs`: version, help, generated files, README facts), not
the full suite. Run it only on a commit whose CI is green; the tag-driven workflow above is the normal path and runs
everything.

**Owner step: npm trusted publishing.** On npmjs.com open the package, Settings, *Trusted Publisher*, choose GitHub Actions,
and enter organisation or user, repository `rewrite-anything`, workflow file `release.yml`. After that the workflow publishes
with no stored secret. Until it is set up, an `NPM_TOKEN` repository secret (an automation token) also works; the workflow
uses it only when it exists and never creates one.
