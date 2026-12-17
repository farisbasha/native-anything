# Governance

## Today

rewrite-anything has one owner, [@farisbasha](https://github.com/farisbasha), who has the final say on every decision.
We say that plainly rather than pretend there is a council. This file describes how the project is meant to grow past
one person, and what you can rely on while it is one.

## Roles

| Role | What they do | How you get it |
| --- | --- | --- |
| Contributor | Opens issues and pull requests. | Anyone. |
| Pack maintainer | Listed in a pack's `pack.yaml` `maintainers`. Answers issues about that pack and may approve changes to it. | Have a merged pack. |
| Area maintainer | Triage role for one or more areas (see labels `area:*`). May merge `experimental` packs and docs. | Sustained, reviewed work in the area for about two months, a nomination by any maintainer, no objection in seven days. |
| Core maintainer | Write access. Reviews the paths in [.github/CODEOWNERS](.github/CODEOWNERS). | About three months as an area maintainer and the owner's agreement. |
| Owner | Releases, npm, security, conduct, final say. | Founder. |

Moving down: a maintainer with no activity for 90 days becomes emeritus (listed in [MAINTAINERS.md](MAINTAINERS.md)) and
is restored on request.

Roles beyond "owner" and "pack maintainer" need a GitHub organisation (a personal repository has one permission level
for collaborators). Moving the repository to an organisation is planned; until then the ladder above is the intent.

## How decisions are made

- **Ordinary changes**: by pull request review. One approval from someone with the right role is enough.
- **Policy text** (this file, CONTRIBUTING, `docs/policies/`): lazy consensus. A proposal open for 72 hours without objection is accepted.
- **RFC required** (see [rfcs/README.md](rfcs/README.md)) for: any schema or adapter-protocol change; the status ladder rules; a comparator that may back `verified`; loosening a default threshold; a new mode; governance and licence changes; benchmark scoring.
- **Judge changes** (anything that can flip a verdict) follow [docs/policies/judge-changes.md](docs/policies/judge-changes.md).
- **The owner decides** and writes the reason in the RFC or pull request.

Stated intent: when there are three core maintainers, RFCs are decided by majority and the owner keeps a veto only on
security, licence and brand.

## What we promise contributors

- Review targets are in [docs/contributing/triage.md](docs/contributing/triage.md): they are targets, not promises.
- We never run your code on a maintainer machine to review it.
- Nobody is paid for a verdict: a pack becomes `verified` only through the proof rules, not through who wrote it.

## Changing this file

By pull request, as policy text (lazy consensus), except that a change to the role ladder or decision rules needs an RFC.
