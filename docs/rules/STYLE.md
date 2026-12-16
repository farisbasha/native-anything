# Rule style guide

How to write the rules an agent follows during a migration: the kernel, the phase and mode cards in `harness/`, the
stack playbooks in `stacks/`, and the rules inside packs. This page is the format `rwa rules lint` reads, and the
voice every rule file uses. [docs/harness.md](../harness.md) explains where each layer is loaded. For pack folder
shape, licences and status, see the [pack style guide](../packs/STYLE.md).

## Layers and caps

| Layer | Path | Cap | Rule ids |
|---|---|---|---|
| L0 kernel | `harness/kernel.md` | 300 words | `K1` to `K10` |
| L1 phase cards | `harness/phases/<phase>.md` | 400 words, 60 lines | `<phase>.<nn>`, e.g. `fix.01` |
| L2 mode cards | `harness/modes/<app or api or web>/<phase>.md` | 300 words, 60 lines | `<mode>.<phase>.<nn>`, e.g. `api.prove.03` |
| L3 stack playbooks | `stacks/<id>/DISCOVER.md`, `LEAVING.md`, `ARRIVING.md` | 60 lines a file (`DISCOVER.md` 62: it opens with the shared quoting note) | `<area>.<nn>`, full id `<stack id>/<area>.<nn>` |
| L4 packs | `packs/<from>-to-<to>/mappings/*.md`, `checklists/*.md` | 60 lines a file | `<area>.<nn>`, full id `<pack id>/<area>.<nn>` |
| L5 local rules | `.rewrite-anything/rules/*.md` in your project | none | written by `rwa rules add` |

The phases are `discover`, `plan`, `scaffold`, `port`, `prove`, `fix`, `signoff`. A word is any run of characters
between spaces, counted over the whole file: front matter, headings and metadata included. One rule is at most 120
words.

**Precedence.** L0 over L1 over L2 over L3 over L4 over L5. A lower layer may add rules and may be stricter. It may
not relax a higher one.

## Ids

- Grammar: lower-case letters, digits and `-`, then a dot, then two digits: `query.04`, `discover.01`,
  `api.prove.03`. Kernel ids are `K1` to `K10`.
- Inside a pack or a stack folder, write the short id (`query.04`). The folder name is the namespace: the full id is
  `express-to-fastify/query.04`. Cite full ids everywhere else (mapping rows, other packs, issues).
- An id is never reused. When a rule is deleted, its number stays unused.
- The first part of a pack id names the topic (`query`, `handlers`, `keep`). Which units get a rule is decided by
  `when`: a unit tagged in `plan.json` with an area listed in `area=` gets it, and a file with no `area` key applies to
  every unit.

## A rule block

One `##` heading per rule: the id, a space, a short imperative title. Metadata lines follow at once, then the text.

```markdown
## api.prove.03 Reset both sides before every run
- when: phase=prove, mode=api
- level: must
- check: G15
- evidence: examples/api-express-to-fastify/express-vs-fastify.api.json

Run the `reset` command of both sides before each proof.
Do: `rwa prove articles-read` (it resets both sides for you).
Don't: start the port on yesterday's database and prove against a fresh original.
Why: rows left over from an earlier run show up as differences the port did not cause.
```

| Field | Required | Values |
|---|---|---|
| `when` | yes, here or in the front matter | `key=value` pairs joined by `, `; a value may list choices with `\|`. Keys: `phase`, `mode` (`app`, `api`, `web`), `kind` (unit kind: `screen`, `web-state`, `endpoint-group`, `flow`), `area`, `features` (flags from `discovery.json`, e.g. `expo-router`) |
| `level` | yes | `must` or `should` |
| `check` | yes | A gate id (`G15`; several as `G13, G14`), a backticked `rwa` command followed by what it prints or how it exits, or `review` |
| `evidence` | packs and stacks: yes; `harness/`: optional | A repository path, a run URL, or an upstream document URL |

- A `must` rule has a `check` that is a gate or a command, never `review`, and has a `Do:` line and a `Don't:` line.
- `Why:` is one line. It is optional in the format and expected in practice.
- Commands in a `check` or in backticks in the text must exist: the commands of [docs/harness.md](../harness.md#commands)
  or of `rwa --help` today.

## Front matter

A rule file may start with YAML front matter. Its `when` applies to every rule in the file; a rule's own `when` adds
keys, and on the same key the rule's value wins. Mapping tables and checklists also put `level`, `check` and `evidence`
here, because their rows have no metadata lines.

```markdown
---
when: phase=port|fix, mode=api, area=query
level: should
check: review
evidence: examples/api-express-to-fastify/port
---
```

## Mapping tables

The table keeps its shape. Add an `id` column first; every row gets a short id.

```markdown
| id | Express | Fastify | Why |
|---|---|---|---|
| query.04 | `req.query` parsed by `qs` | `querystringParser: (s) => qs.parse(s)` | Nested and repeated keys parse differently. |
```

A row is the "Do" (the target column) and the "Why" (the last column), so rows need no `Do:` or `Don't:` lines. Rows
take `level`, `check`, `when` and `evidence` from the front matter. A file of `must` rows needs a gate or command in
the front matter `check`; write a rule that needs its own check as a `##` block instead. Only a table whose first
header cell is `id` holds rules; other tables (timings, measured numbers) are context and carry no ids.

## Checklists

Each line starts with its id, then one action that can be ticked.

```markdown
- pre-port.03 The config has a `reset` command for each side that gives a fresh database in under a minute.
```

A checklist line is its own "Do" and needs no `Do:` or `Don't:` line. Bind each checklist to its phases in the front
matter: `pre-port.md` to `phase=plan|scaffold`, `per-unit.md` to
`phase=port|fix`, `done-when.md` to `phase=prove|signoff`.

## The kernel

`harness/kernel.md` is one `##` heading, one line of context, then one list item per rule: `- K<n> <text>`. Each item
names the command it is about, or ends with the gates that check it in brackets: `(G13)`. The kernel is the only
always-loaded text, so it is the only place that uses "never".

## Voice

1. **One rule, one behaviour.** If it needs "and", split it.
2. **Imperative, second person, present tense.** "Run", "Keep", "Quote".
3. **Testable.** Name the check: a gate, a command and what it prints, or `review`. A rule nobody can check is
   advice; mark it `should`.
4. **Concrete numbers and names.** "Stop after 20 attempts", not "do not loop forever". The exact command, the exact
   file.
5. **A Do and a Don't example**, taken from a real run where you have one.
6. **One line of why.** Agents follow a rule with a reason more reliably, and can apply it to a case the rule did not
   foresee.
7. **Say what to do instead.** Every prohibition names the allowed path (K4 names `rwa waiver propose`, K9 names
   `rwa block`). A rule that only forbids invites a workaround.
8. **No hedges.** Not "try to", "where possible", "generally". If it is conditional, write the condition in `when`.
9. **Keep "never" for the kernel.** Ten absolute rules are followed; fifty are skimmed.
10. **No duplicates across layers.** Refer to the id: "K4 applies", "see `fix.01`".
11. **Plain words.** No em dashes, no emoji, no exclamation marks, no hype words (the pack style guide lists them).

| Weak | Why it fails | Rewritten |
|---|---|---|
| "Make sure the port matches the original closely and be careful with layout." | No action, no check, no number | "Build every screen from `RNView` and `RNText`. Keep per-screen offsets out. Check: `rwa prove <screen>` prints no cluster over 150 px²." |
| "Never touch the config." | Too broad: the agent must edit the config in phase 3, and no alternative is given | K4 as written in the kernel |
| "Fastify is stricter, so adjust accordingly." | The agent must guess what to adjust | "Set `ignoreTrailingSlash: true` and `caseSensitive: false` before porting any route. Why: Express accepts both; clients depend on it." |

## What the lint checks

`rwa rules lint <path>` reports these codes:

| Code | Meaning |
|---|---|
| `bad-id` | The id does not follow the grammar of its layer |
| `duplicate-id` | The same full id appears twice |
| `missing-when`, `missing-level`, `missing-check` | Required metadata is absent, here and in the front matter |
| `must-without-example` | A `must` rule has no `Do:` or no `Don't:` line |
| `must-needs-gate` | A `must` rule's check is `review` |
| `unknown-gate` | A gate id outside G1 to G22 |
| `undeclared-command` | A backticked `rwa` command that does not exist |
| `over-cap` | A file or rule is longer than its cap |
| `relaxes-kernel` | Pack or playbook text tells the agent to edit thresholds, skip a proof or change the original, outside a `Don't:` line |
| `style` | Em dash, hidden characters, a download piped into a shell, text aimed at the agent's own instructions, the pre-rename name |
| `bad-when` | An unknown `when` key or phase |
| `missing-evidence` | A pack or stack rule with no `evidence` |
| `no-rules` (warning) | A rule file with no rule ids |

Errors fail CI (`rwa rules lint harness stacks packs` runs in `npm test`); warnings are printed. Contributor cards
(`harness/contrib/`) may name their type's `must_pass` commands as a check; `must-needs-gate` is a warning there.
Run it yourself: `rwa rules lint stacks/<id>` or `rwa rules lint packs/<id>`.
