# Writing an adapter (importer, database adapter, sink, normaliser, detector)

Adapters are how API mode reads a corpus, reads database rows and catches side effects. There are two ways to add
one. Pick by who runs it.

| | Command adapter (tier B) | Built-in adapter (tier C) |
| --- | --- | --- |
| Lives | in your repository, any language | in this repository, TypeScript |
| Loaded by | a command **you name in your config** | a registry line, compiled in |
| Needs a pull request here | no | yes, reviewed like any code |
| Start with | `rwa new importer\|db-adapter\|sink\|detector <id>` | `rwa new importer\|db-adapter\|sink\|detector <id> --builtin` |
| Prove it | `rwa conformance <kind> -- <command>` | `npm test` |

rewrite-anything never loads code by package name and never discovers adapters on its own: "we do not run contributed
code" stays true because an external adapter runs only when the person running the proof wrote its command into their
own config, exactly as they already do for `build`, `start` and `reset`. Read the adapter before you name it.

## Command adapter in five minutes

```
rwa new importer request-lines          # or db-adapter, or sink; creates ./request-lines/
rwa conformance importer --source request-lines/sample.txt --golden request-lines/golden.json -- node request-lines/adapter.mjs
```

Every line must say `PASS`; a `skip` names what is missing (for example `--source`). Then replace the parts marked
`TODO(adapter)` and run the command again. Use it:

```jsonc
{ "corpus": [{ "kind": "command", "command": "node ./request-lines/adapter.mjs", "source": "requests.txt" }] }
```

Working samples (MIT, each exactly what the scaffold writes): `examples/adapters/request-lines/` (importer),
`examples/adapters/sqlite-node/` (database adapter, Node 22.5+), `examples/adapters/file-outbox/` (sink). A test keeps
them equal to the templates and passing the kit.

A real importer built on the same scaffold: `examples/adapters/config-requests/` reads another proof's config and returns
its hand-written requests unchanged, so two ports of one original replay one corpus (used by `examples/api-spring-to-go`).

## The protocol (`rwa.adapter/0`)

JSON lines over stdin and stdout. One request per line in, one response per line out, in order. Anything that is not
a response must go to **stderr**: a stray `console.log` on stdout is a protocol error. Exit when stdin closes. The
contract is [`src/core/schema/adapter-protocol.v0.json`](../../src/core/schema/adapter-protocol.v0.json); the rules
below are the same thing in words.

```jsonc
// request
{ "protocol": "rwa.adapter/0", "id": 1, "kind": "importer", "op": "import", "params": { "source": "/abs/requests.txt", "root": "/abs/project", "options": {} } }
// success
{ "protocol": "rwa.adapter/0", "id": 1, "ok": true, "result": { "requests": [ { "method": "GET", "path": "/users" } ] } }
// failure
{ "protocol": "rwa.adapter/0", "id": 1, "ok": false, "error": { "code": "not-found", "message": "no such file", "retryable": false } }
```

- **Handshake first.** The first request has `id: 0` and `op: "handshake"`, with `params.protocols` (what rwa speaks) and
  `params.client`. Answer with `{ protocol, kind, name, version, capabilities }`, or fail with `unsupported-protocol`
  when you speak none of the offered versions. `capabilities` lists the operations you implement; the required ones
  per kind are below. Extra capabilities must be namespaced with a dot (`vendor.feature`).
- **Errors are responses, not crashes.** Use a code from this list: `unsupported-protocol`, `unsupported-op`,
  `invalid-request`, `invalid-input`, `not-found`, `read-only`, `unavailable`, `failed`, `internal`. An unknown operation
  is `unsupported-op`, and you keep running afterwards.
- **Timeouts.** Every call has a limit (config `timeoutMs`, default 60 s; the handshake 15 s). A call that exceeds it
  ends the adapter: rwa kills its process group and reports `timeout` with your stderr tail. Output over 32 MB
  for one call is an error; a session may write more than that over many calls.
- **Environment.** The adapter runs in the config folder with rwa's environment plus `RWA_ADAPTER_PROTOCOL` and
  `RWA_ADAPTER_KIND`. Keep secrets out of `options`: use `${ENV}` in the config instead.
- **Versioning.** `rwa.adapter/0` is additive: unknown properties are ignored by both sides, nothing is removed or
  retyped. A breaking change is `rwa.adapter/1`, offered next to `/0` in the handshake so old adapters keep working.

### Importer (`kind: "importer"`, required operation `import`)

`params`: `source` (absolute path of the file or folder, `""` when the config gave none), `root`, `options`.
`result`: `requests` (each needs `method` and `path`; `path` starts with `/` or `?` and has no base URL; optional `id`,
`area`, `name`, `headers`, `body`, `contentType`, `captures`, `expectStatus`), optional `vars` and `warnings`.
rwa fills the rest and makes ids unique. The same source must always give the same output.
Config: `{ "kind": "command", "command": "...", "source": "path", "options": {}, "timeoutMs": 60000 }`.

### Database adapter (`kind: "db-adapter"`, required operation `query`)

`params`: `sql`, `readOnly: true`, `options` (from `connection.options`). `result`: `rows`, an array of objects. NULL is
JSON `null`, big integers and timestamps are strings, text is unchanged. rwa already rejects anything but one SELECT or
WITH before sending, **and the adapter must refuse writes on its own** (`read-only`); the kit sends a DELETE and a
two-statement query to prove it. rwa keeps one adapter process per command for the whole run.
Config: `"connection": { "kind": "adapter", "command": "...", "options": {} }`.
(The older `"kind": "command"` connection, SQL on stdin and a JSON array on stdout, still works; use it for a one-liner.)

### Sink (`kind: "sink"`, required operations `start`, `drain`, `stop`)

rwa starts the sink once per run, then calls `drain` after every request. `start` params: `host`, `options`; result
`env`, variables for the application under test (names start with `RWA_`; rwa passes them to the original's and the
port's `start` and `reset` commands). `drain` returns `events` since the last call **and forgets them**. An event is
`{ "kind": "...", ... }`: `email` and `http` are the built-in shapes; any other kind is compared by `kind`, `label`,
`subject`, `text` and `body`. Bind loopback only unless the config says otherwise. Optional `selftest` makes the sink
produce one event so the kit can prove capture and "drain forgets".
Config: `"sinks": { "commands": [{ "id": "outbox", "command": "...", "options": {} }] }`.

### Normaliser (`kind: "normaliser"`, required operation `normalise`)

Receives a batch of response bodies (`items: [{kind: "json" | "text", value, side, request, method, path, status}]`) and
answers `{items: [{value}]}` in the same order. It must be deterministic and idempotent. Enable it with
`{"normalise": {"commands": [{"id": "...", "command": "..."}]}}` in the API config. Scaffold with
`rwa new normaliser <id>`; prove with `rwa conformance normaliser --source sample.json --golden golden.json -- <command>`.
A working example is `examples/adapters/order-numbers`. A built-in normaliser may also decode a whole non-JSON body
(`decode`, see "Adding a body decoder" in [../api-mode.md](../api-mode.md); example: the `flight` decoder).

### Detector (`kind: "detector"`, required operation `detect`)

`detect` params: `root` (absolute folder), `options`; result `{ "stacks": [...] }`, each stack shaped like a stack of
the detect report (`DetectorStack` in the schema: `dir`, `language`, `framework`, `frameworkId`, `kind`, `confidence`,
`evidence` required). A detector only reads files under `root`. Used as `rwa detect <dir> --detector "<command>"`;
never read from the scanned folder. Guide and example: [detect.md](../detect.md), `examples/adapters/deno/`.

### Driver (`kind: "driver"`, protocol only)

Required operations: `doctor`, `open`, `capture`, `restore`, `shutdown` (optional `set-appearance`); payloads are in the
schema (`DriverDoctorResult`, `DriverOpenParams`, `DriverCaptureResult`). It is defined so the format can be reviewed;
the app runner does not call it yet, and `rwa conformance driver` checks the protocol and `doctor` only.

## What `rwa conformance` checks

`rwa conformance <importer|db-adapter|sink|driver|detector> [--source f] [--golden f] [--options f] [--queries f] [--json] -- <command>`
starts the command, runs the checks, prints a table and exits 2 on any failure (`--json` prints
`rewrite-anything/adapter-conformance@0`). Every kind: handshake, declared capabilities, unknown operation answered with
`unsupported-op`, bad input answered as an error, exit on EOF, refusing a protocol version it does not speak.

| Kind | Extra checks |
| --- | --- |
| importer | missing source is `not-found`/`invalid-input`; result matches the schema and has no base URL; ids unique; two imports are identical; with `--golden`, output equals the golden requests |
| db-adapter | row shape, NULL, unicode, empty result, refusal of writes and multiple statements, SQL errors do not end the session; with `--queries` (`[{"sql","rows"}]`) a seeded database returns exactly the golden rows. `--options` is a JSON file of connection settings |
| sink | `start` env names, nothing to drain after start, `selftest` events drained once, `stop` |
| driver | `doctor` result |
| detector | missing root is `not-found`/`invalid-input`; with `--source` (a sample project folder) stacks match the schema, stay inside the root and cite files that exist; the folder is unchanged afterwards; two runs are identical; with `--golden`, `[{dir, frameworkId}]` equals what was found |

A `skip` is never a pass: it says what the kit could not check. Passing the kit proves the protocol, not that your
adapter is correct for your data: keep your own golden files.

## Built-in adapter (a pull request here)

```
rwa new importer har-file --builtin     # src/modes/api/corpus/har-file.ts + test/api/importer-har-file.test.ts
```

Fill the `TODO(adapter)` parts and add the one registry line the command prints:

| Kind | Registry | Line |
| --- | --- | --- |
| Corpus importer | `src/modes/api/corpus/registry.ts` | `IMPORTERS.register({ id, describe, parse, load })` |
| Database adapter | `src/modes/api/db/registry.ts` | `DB_ADAPTERS.register(myAdapter)` |
| Sink | `src/modes/api/sinks/registry.ts` | `SINK_TYPES.register(mySinkType)` |
| Detector | `src/core/detect/registry.ts` | one name in the list (see [detect.md](../detect.md)) |

An unknown kind in a config is an error that lists the registered ones, and `parseApiConfig` reads required fields from
the registry, so nothing else needs editing. Promotion of a command adapter into the repository goes through an RFC
once a verified pack uses it. Built-in checklist for reviewers:

1. No write path to a database; `assertReadOnly` is not bypassed. Credentials never reach `exchanges/*.jsonl`.
2. No listener on anything but loopback by default; events attributed to the request that caused them.
3. A golden fixture and a test that runs locally with `npm test`; a service the test needs runs in a container in CI.
4. A `doctor --mode api` check when it needs an external tool; a section in [api-mode.md](../api-mode.md).
5. A `changes/<slug>.md` fragment.

## Reviewer checklist for a command adapter someone shares

Read it before you name it in your config. It runs with your user's rights, in your project folder, with your
environment. Look for network calls, writes outside the project, and anything that reads credentials. The conformance
table shows behaviour, not intent.
