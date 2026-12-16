# Licensing map

What is under which licence, and what is not. Plain statements, not legal advice.

## The map

| What | Licence | Notes |
| --- | --- | --- |
| Code (`src/`, `scripts/`, `test/`) | MIT (`LICENSE`) | Inbound equals outbound: contributions are accepted under MIT. |
| Pack prose (`packs/*/SKILL.md`, mappings, checklists) and docs | MIT | |
| Third-party sample apps (`examples/*`, a pack's `examples/`) | Their own licence | Each keeps a licence file (`LICENSE-<name>` or `examples/LICENSE.md` in a pack), a source URL and a commit. Streakly is MIT. |
| Recorded captures of a sample | Derivatives of that sample | They carry the sample's notice. |
| Parity reports and findings committed here | MIT | |
| Benchmark results (when published) | CC BY 4.0 | So others can cite them. |
| Fonts, images, brand terms | Read separately | The wordmark and posters use Bricolage Grotesque (SIL OFL 1.1), outlined. |
| Name, mark, badges | Not MIT | See [TRADEMARK.md](../../TRADEMARK.md). |

## Rules for what may enter the repository

- Samples must be permissive (MIT, Apache-2.0, BSD, ISC, CC0, CC-BY). No copyleft and no non-commercial material.
  `rwa pack check` enforces this for packs. For `examples/` it is a review rule today, to be checked mechanically later.
- Framework and company names appear as **text only**. No third-party logos, in packs, posters or docs (`rwa pack check`
  warns when a poster names a brand icon, colours or a badge).
- Never commit screenshots or recordings of private apps.
- A new runtime dependency needs a core maintainer's approval and a licence check.

## Contributions and sign-off

We use inbound = outbound under MIT and no contributor licence agreement. A "Signed-off-by" line (the Developer
Certificate of Origin, `git commit -s`) is **encouraged now and is not yet enforced**. Enforcement is pending the owner's
approval of the wording in CONTRIBUTING.
