# RFCs

A request for comments is a pull request that adds one file here, so a decision has a place and a reason.

## When you need one

Any of: a change to a JSON Schema or the adapter protocol; the status ladder (`experimental`, `verified`, `stable`);
letting a comparator back a `verified` status; loosening a default threshold; a new mode; governance or licence
changes; benchmark scoring. Smaller things do not need one: open a pull request.

## How

1. Copy `0000-template.md` to `rfcs/NNNN-short-title.md` (next free number) and fill it in.
2. Open a pull request titled `RFC: ...` with the label `type:rfc`.
3. Comment period: **7 days**, **14 days** for a breaking change. People may comment on the pull request.
4. The owner decides and writes the reason in the RFC under "Decision". Status becomes `accepted`, `rejected` or `withdrawn`.
5. An accepted RFC is implemented by ordinary pull requests that link it.

Only the RFC file is in the RFC pull request; code lands separately.
