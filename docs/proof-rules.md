# The proof rules in plain words

A migration (a pack) is **verified** when this project's own workflow proved it and the [proof ledger](proof-ledger.md)
holds the passing run. Nobody types that status: it is computed from the ledger every time. This page explains the rules
behind it without the jargon: surfaces, applications, cancelled runs, and when the original varies. The exact rules, with every edge case, are in [the proof ledger](proof-ledger.md).

## Surfaces: every part you claim must pass

A port can cover more than one thing: an iOS application, an Android application, web pages, an HTTP API. Each of these
is a **surface**. A pack says which surfaces it covers (`surfaces:` in `pack.yaml`); if it says nothing, the default
follows its kind: an API pack covers the API, a SwiftUI port covers iOS, a Compose port covers Android, a Flutter or Expo
port covers both phones, a web port covers the web.

- A pack is verified only when the **newest proof of every surface it declares passes**. A full-stack port that claims web
  pages and an API needs a passing web proof **and** a passing API proof.
- One surface never covers for another. A new API pass does not hide an older web failure; only a web pass fixes a web
  failure.
- A surface with no proof yet keeps the pack experimental, and the status says which one is missing (`no web proof yet`).
- A proof of a surface the pack does not claim does not count either way.

The site shows one mark per surface, so you can see which part passed: `iOS ✓, Android ✗ (4/5)`.
Details: [More than one surface](proof-ledger.md#more-than-one-surface).

## Applications: every one must pass, and a name is not an application

A pack proved on two real applications is stronger than one proved on one. Every application the ledger knows about
counts: the newest proof of **each** must pass, and a failing one is listed, never dropped.

What makes two proofs "the same application" is the **original**: the source repository and the exact commit that was
proved, not the name written next to the run. Sometimes a proof is recorded under the wrong name. A pack can then declare
an **alias** (`applicationAliases:` in `pack.yaml`) that says "entries recorded as this name are really that application".
The ledger accepts the alias for an entry only when that entry's original is the same repository and commit as the
target application's. So:

- An alias can fix a wrong label. It can never merge two different applications into one, or hide a failure: a failing
  entry under the alias name fails the real application too.
- When the original cannot be read or does not match, the entry keeps its own name and `rwa pack check` reports why.
- Changing the port (a dependency bump, a fix) does not make a new application. Only the original does.

Details: [More than one application](proof-ledger.md#more-than-one-application) and
[Application aliases](proof-ledger.md#application-aliases).

## Cancelled runs: they never hide a failure

A maintainer can stop a proof run before it finishes. Two bad outcomes are possible: ignoring the run would let someone hide
a failing proof by cancelling it, and counting it as a failure would demote a pack for nothing. The ledger does this:

- A run counts as **cancelled** only when GitHub itself names the person who cancelled it. A run that hit its time limit names
  nobody, so it stays an **error**: a port that hangs still fails.
- If the run had **already shown a failure** before it was cancelled, it is recorded as a **fail**. What failed counts.
- Otherwise it is recorded as **cancelled**. It is shown everywhere (ledger, catalog, README table) but does not decide:
  the proof before it still does. A report that looked green is not enough, because the run did not finish.
- **Two cancelled runs in a row** after the deciding proof take `verified` away, so cancelling every new proof cannot keep an
  old pass alive.

Details: [Cancelled runs](proof-ledger.md#cancelled-runs).

## When the original varies: the only way a check is left out

Sometimes the original application itself does not land in the same state every time: a screen that renders a little
differently from run to run, or a step that fails on some runs only. Only then may one checkpoint be left out of a result,
and only in the open:

1. **Measure the original against itself.** Run the original alone, the same way, at least 5 times in each appearance (light
   and dark). If those runs disagree with each other, the original varies.
2. **Publish it before using it.** A dated amendment to the pre-registration, merged in public, holds the table of those runs
   and their data. The checkpoint is marked "not judgeable: the original varies".
3. **Say it in the result.** The result reads "N of N judgeable checkpoints, K excluded because the original varies", next to
   that table.

What is never allowed: leaving a check out because the **port** failed it, or because it looks like a bug in the original.
An original that behaves the same way every time, even a strange way, is the behaviour to match, and a difference stays a
failure. A state that a short wait would settle is not variation. When later runs of the original agree, the checkpoint is
judged again.

Details: [When the original varies](flows.md#when-the-original-varies-aa).

## Older or newer: what decides

- The **newest** deciding proof of each surface and application is what counts. A newer failure demotes; a newer pass of the
  same surface and application restores.
- Monthly runs on the newest library versions (`fresh`) are shown, but never decide the status. They show where the
  ecosystem moved.
- A proof only counts when it ran from this project's own workflow, with the judge from `main`, on the pinned original. A pull
  request's run never writes the ledger.

## Check it yourself

```bash
node dist/src/cli.js ledger pull               # copy the ledger into ./proofs
node dist/src/cli.js pack check --all          # every status, with the reason when a pack is not verified
node dist/src/cli.js ledger show <pack-id>     # every run of one pack, cancelled ones included
```

Every verified migration today, with the run behind each surface, is on the docs site's "What's verified" page.
