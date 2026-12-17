# Triage

How issues and pull requests are sorted, and how fast you can expect an answer. These are targets, not promises.

## Flow

1. Every new issue and pull request gets `status:needs-triage` and area labels automatically (by form field or by path).
2. A triager (any area maintainer) confirms the type and area, asks for the missing piece, or closes with a reason,
   and removes `status:needs-triage`.
3. `type:wrong-verdict` issues come before everything except security reports: a verdict that is wrong in either
   direction is the most valuable report the project can get, and a confirmed false pass becomes a planted defect in the
   judge's self-test.

## Targets

| What | Target |
| --- | --- |
| First human response to an issue or pull request | 3 days |
| Decision on an `experimental` pack pull request after CI is green | 7 days |
| A proof run requested on a pack | 14 days |
| Acknowledge a security report | 72 hours |
| Acknowledge a conduct report | 72 hours |
| `status:waiting-on-author` with no reply | closed after 30 days, with an invitation to reopen |

At most five pack pull requests are in review at once; the rest wait in order. A slow answer is a queue, not silence.

## Labels

Defined in `.github/labels.yml` and synced from it. Families: `type:`, `area:`, `pack:<id>`,
`status:`, `proof:`, plus `judge-change`, `schema-change`, `breaking`, `good first issue`, `help wanted`.
A pull request that changes the judge needs `judge-change` (see [judge-changes](../policies/judge-changes.md)).
