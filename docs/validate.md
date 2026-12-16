# Checking migration files (`rwa validate`)

During a migration your agent writes a few small JSON files in `.rewrite-anything/`: `discovery.json` (what the
original is and how to run it), `plan.json` (the units, their proofs, what is out of scope), `mapping.json` (original
file to port file, with the rule followed). `rwa validate` checks them before anything relies on them.

```
rwa validate .rewrite-anything/plan.json
rwa validate .rewrite-anything/*.json --json
rwa validate plan.json --dir path/to/project   # when the file is not inside .rewrite-anything/
```

The file's `schema` field picks the check. Paths inside the files are relative to the project root: the folder that
holds `.rewrite-anything/`, or `--dir`. Exit 0 when there is no error (warnings are printed and do not block), 1
otherwise.

Every issue has a `code`, a JSON `pointer` into the file, a `message` and a `fix` line, so an agent can fix them one at
a time:

```
FAIL  .rewrite-anything/plan.json (rewrite-anything/plan@0)
  error uncovered-route  /units  POST /api/users is in discovery.json but in no unit and not out of scope
        fix: Add "POST /api/users" to a unit's covers, or to out_of_scope[].routes with a reason.
```

## Files and schemas

| File | Schema | Written by | Cross-field checks |
|---|---|---|---|
| `discovery.json` | `rewrite-anything/discovery@0` | the agent, phase discover | quotes resolve (gate G1); see [detect.md](detect.md) |
| `plan.json` | `rewrite-anything/plan@0` | the agent, phase plan | unique ids, dependencies, coverage against discovery.json (gate G4) |
| `mapping.json` | `rewrite-anything/mapping@0` | the agent, phases scaffold and port | files exist, units exist, rule ids (gate G12) |
| `state.json` | `rewrite-anything/state@0` | rwa (a cache) | schema only |
| `journal.jsonl` | `rewrite-anything/journal@0` per line | rwa only | schema per line; the chain: `rwa status --verify` |
| `rwa next --json` | `rewrite-anything/next@0` | rwa | schema only |
| `handover.json` | `rewrite-anything/handover@0` | `rwa signoff` | schema only |

Schemas are in `src/core/schema/` and shipped in the package (`rewrite-anything/schema/<name>.v0.json`). Within v0
properties are only added.

**Route keys.** A unit's `covers` and `out_of_scope[].routes` use `"<METHOD> <path>"`; `:slug` and `{slug}` are the same
key, a trailing slash is ignored. App screens are keyed by name.

**Paths.** `port_paths` and `shared_paths` are globs relative to `port.dir` (`*` one segment, `**` any depth). The
unit ids `api`, `web`, `all`, `flows` and `app` are reserved: `rwa prove` uses them as words.

## Issue codes

| Code | Level | Means |
|---|---|---|
| `schema` | error | The value at the pointer does not match the schema |
| `bad-json` | error | Not JSON (for journal.jsonl: that line) |
| `no-schema`, `unknown-schema` | error | The `schema` field is missing or not one rwa knows |
| `file-not-found` | error | A path in the file does not exist |
| `path-escapes` | error | A path points outside the project root |
| `duplicate-unit`, `duplicate-difference` | error | An id is used twice |
| `reserved-unit-id` | error | A unit id is one of the reserved words |
| `unknown-dependency` | error | `depends_on` names a unit that does not exist |
| `dependency-order` | error | A unit depends on a unit later in the plan |
| `uncovered-route` | error | A discovered route or screen is in no unit and not out of scope (G4) |
| `unknown-route` | warning | A unit covers a route discovery.json does not list |
| `no-discovery` | warning | No discovery.json found, coverage not checked |
| `unknown-unit` | error | A mapping row names a unit not in plan.json |
| `unverified-row` | error | A mapping row names no rule and does not say `"unverified": true` |
| `unverified` | warning | A row marked unverified (counted on the board) |
| `unknown-rule` | error | A rule id that does not resolve |
| `target-outside-unit` | warning | A port file outside the unit's `port_paths` and the shared paths |
| `no-plan` | warning | No plan.json found, unit ids not checked |

discovery.json adds its own codes (`quote-not-found`, `secret-value`, `param-syntax`, ...); they are listed in
[detect.md](detect.md).

## Adding another artifact kind (contributors)

1. Add the schema as `src/core/schema/<name>.v0.json` with `"$id": "rewrite-anything/<name>@0"`. Use only the keywords
   the built-in validator implements (`type`, `enum`, `const`, `required`, `properties`, `additionalProperties`,
   `items`, `minimum`, `maximum`, `minLength`, `pattern`, `minItems`, `maxItems`, `$defs`/`$ref`); others are ignored.
2. Add one entry to `ARTIFACTS` in `src/core/harness/artifacts.ts`: the schema file and, if needed, a `validate(doc, ctx)`
   that returns `Issue[]` (`src/core/harness/issues.ts`). Every issue needs a fix line.
3. Add a good and a bad fixture under `test/fixtures/harness/` and a test in `test/harness/`; run
   `npm run build && node --test dist/test/harness/artifacts.test.js`.
4. Regenerate the CLI surface snapshot (`UPDATE_SURFACE=1 npm test`) and add a `changes/` fragment.
