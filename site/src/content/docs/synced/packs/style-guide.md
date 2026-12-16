---
title: "Pack style guide"
slug: packs/style-guide
editUrl: https://github.com/farisbasha/rewrite-anything/edit/main/docs/packs/STYLE.md
sidebar:
  order: 3
---

Short rules so every pack reads the same and `rwa pack check` can enforce them. The gold pack to
copy is [`packs/expo-to-swiftui`](https://github.com/farisbasha/rewrite-anything/tree/main/packs/expo-to-swiftui).

## Shape

```text
packs/<from>-to-<to>/
  pack.yaml        manifest, schema v0 (src/core/schema/pack.v0.json)
  SKILL.md         the method an agent follows; starts with front matter (name, description)
  AGENTS.md        a short snippet people paste into their agent file
  poster.json      title, subtitle, from/to names, example name; `rwa poster <id>` draws it (numbers come from the proof)
  mappings/        README.md (index with evidence) + one file per area
  checklists/      pre-port, per-unit, done-when
  snippets/        optional code the agent copies (the only place besides examples/ for scripts)
  examples/        LICENSE.md for the sample + a README that points at it
  proof/           README.md that links the proof report
```

- Folder name = `id` = `<from>-to-<to>`, lower case, words joined with `-`.
- A pack is data. No scripts outside `snippets/` and `examples/`. No symbolic links.
- Keep a pack under 1 MB (the checker warns above 1 MB and fails above 5 MB). Link big samples (URL and commit) instead of copying them.

## Voice

Rule text (mapping rows, checklist lines, rule blocks) follows the [rule style guide](https://github.com/farisbasha/rewrite-anything/blob/main/docs/rules/STYLE.md): ids, `when`,
`level`, `check`, a Do and a Don't for every `must`. The short version:

- Write to the agent, in the imperative: "Run `rwa prove home`", "Keep the route paths".
- Short sentences, plain words. Say what a thing does, not how good it is.
- No em dashes, no emoji, no exclamation marks.
- Avoid filler and hype: simply, obviously, seamless, leverage, robust, blazing, effortless, magical,
  revolutionary, cutting-edge, world-class, unlock, delve. The checker warns on them.
- Name the product by its own name once, then use the short form. No third-party logos or brand art.

## Headings

- One `#` heading per file, then `##`, then `###`. Do not skip levels.
- `AGENTS.md` is a snippet and may start at any level.

## Mappings

A mapping says: when the source looks like this, write the target like that, and here is why.

1. Use a table: source pattern, target pattern, why (the pitfall).
2. Every mapping file needs evidence: a proof run, a sample port in this repo, or an upstream doc.
   List it in the evidence column of the index table in `mappings/README.md`, next to a link to the
   mapping file. A mapping without evidence is a guess; the checker warns and the pack cannot be
   `verified`.
3. Mark measured numbers (offsets, thresholds) as **calibrated** and say which versions they were
   measured on.

## Checklists

- One action per line, written so it can be ticked: "Seed data is the same in both apps".
- Group by moment: before the port, per unit, done when.
- "Done when" lines must be something a command can show.

## Examples and licences

- The sample is either this project's own reference app or third-party code under a permissive
  licence (MIT, Apache-2.0, BSD, ISC, CC0, CC-BY).
- Put the licence in `pack.yaml` (`examples.licence`, `examples.source`) and in `examples/LICENSE.md`.
- No copyleft samples (GPL, AGPL, LGPL, MPL, CC BY-SA, CC BY-NC). The checker fails them.
- Read the licence of fonts, images and brand terms separately. Leave out what you may not copy.
- Third-party logos only through the allow-list in `brand/tech/allowlist.json` (see [TRADEMARKS.md](https://github.com/farisbasha/rewrite-anything/blob/main/TRADEMARKS.md)); the default is the name as text. Poster art comes from the project brand kit.

## Status

| Status | What it takes |
| --- | --- |
| `experimental` | Anyone can submit it. It passes the structural checks. It is not shipped in the npm package. |
| `verified` | The newest proof in the [proof ledger](https://github.com/farisbasha/rewrite-anything/blob/main/docs/proof-ledger.md) passed (run by this project's workflow, attested), evidence for every mapping, no `TODO(pack)` left. |
| `stable` | Verified, two or more maintainers, three passing proofs in a row (two of them scheduled re-proofs), the newest from the last 180 days. |

`rwa pack check` computes the status from the proof ledger; `pack.yaml` has no status field. A `status` or CI
field left over in a manifest is ignored and reported (exit 0, unless you pass `--strict`). Delete it.
