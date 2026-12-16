# Good first issues

The list lives on GitHub, so it is never out of date:

- [Good first issues](https://github.com/farisbasha/rewrite-anything/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+issue%22): small, one or two files, a test you can run in one command.
- [Good first packs](https://github.com/farisbasha/rewrite-anything/issues?q=is%3Aissue+is%3Aopen+label%3A%22good+first+pack%22): a migration pair with a reference app and a proof path already worked out. Bigger, and data only.
- [Help wanted](https://github.com/farisbasha/rewrite-anything/issues?q=is%3Aissue+is%3Aopen+label%3A%22help+wanted%22): needs more design or more time; talk to us first.
- Narrow by area: add `label:area:docs`, `label:area:cli`, `label:area:api`, `label:area:packs` and so on to the search.

[CONTRIBUTING.md](../CONTRIBUTING.md#your-first-pull-request) has the five-minute path from clone to pull request.

## How an issue is written

Every good first issue has the same parts, so you can judge it in a minute:

- **Context**: why it matters, in plain words.
- **Where**: the exact files to touch.
- **Done when**: a short checklist. If every box is ticked, it merges.
- **Try it**: the one command that runs the relevant test.
- **Docs**: the page that explains the part of the code you are touching.

Comment "I'll take this" before you start, so two people do not do the same one.

## Not for contributors (yet)

Some work is being built by maintainers right now, or needs a design decision first. These are not labelled
"good first issue" and a pull request for them will be asked to wait:

- Dark-mode parity (#7) and scrolled-content parity (#6): in progress.
- A warm XCUITest runner (#9): needs a macOS machine and a design discussion.
- New comparators or any change to default thresholds: see [docs/trust.md](trust.md) and
  [judge changes](policies/judge-changes.md). A new comparator starts from `rwa new comparator` and
  [docs/contributing/comparator.md](contributing/comparator.md).
- New drivers (Flutter, other platforms).

## Your own idea

Packs are data, so a migration pair you know well is the most useful thing you can add:
[docs/packs/WRITING-A-PACK.md](packs/WRITING-A-PACK.md). A defect the judge misses is the most valuable bug report:
use the "wrong verdict" issue form.

`rwa docs check` keeps every path in this page true. If one breaks, the doc is wrong: tell us.
