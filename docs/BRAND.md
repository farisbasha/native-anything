# rewrite-anything brand (v5, "Wildcard")

Everything here is generated from a few sources in [`brand/`](../brand). `cd brand && npm ci && node build.mjs` renders
the logo kit and every poster (needs Chrome, `CHROME=/path/to/chrome` if it is not found). `npm run check` needs no
Chrome and runs in CI. How to add a poster or a technology: [brand/README.md](../brand/README.md).

Royal blue on white, deep navy type, one typeface. A poster shows real numbers from the proof ledger or says plainly that
there are none yet.

## The mark

The `*` that means "anything" in code (a glob, a wildcard), with its upper right arm stretched into a tick: any
application in, checked out. It is one filled path in a 64 x 64 box, [`brand/logo/src/mark.svg`](../brand/logo/src/mark.svg).
Every kit file (colours, tiles, favicons, avatar, PNGs) is derived from it, so a changed mark is a changed source file.

| File | Use |
| --- | --- |
| `mark.svg` | Royal blue `#1D44D8`, on white and light backgrounds. |
| `mark-dark.svg` | Light blue `#9DB3FF`, on navy and dark backgrounds. |
| `mark-white.svg`, `mark-black.svg` | One colour: white on blue or photos, black for print. |
| `icon.svg`, `app-icon.svg`, `avatar.svg`, `favicon/` | The tile: the white mark on a blue square (rounded for `icon.svg`; square where the system masks the corners). |
| `lockup-light.svg`, `lockup-dark.svg`, `lockup-white.svg`, `lockup-black.svg` | The mark beside the logotype. |
| `png/` | Exports: mark 512, icon 1024, avatar 512, lockups 1200 wide. |

**Clear space.** Keep one arm width of the mark (a sixth of its height) empty on every side, and the same around the
lockup, measured on the mark.

**Minimum size.** The mark 16 px (the favicon is the tile at 16 px); the lockup 20 px tall (about 136 px wide). Below
that use the mark alone.

## The logotype

`rewrite-anything` in Instrument Sans, lowercase, outlined in [`brand/logo/src/lockup.svg`](../brand/logo/src/lockup.svg)
together with the mark. Always one word with its hyphen; never set it in another typeface, never break it over two lines.

## Colour

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `blue` | `#1D44D8` | `#9DB3FF` | The mark, links, buttons. Filled areas (the verdict pane, poster rules and the seam) stay `#1D44D8` in both themes. |
| `ink` | `#0B1B4D` | `#E8EDFF` | Type and rules. |
| `mute` | `#4B5A8A` | `#A9B7E6` | Second-rank text, the trademark line. |
| `wash` | `#EFF3FE` | `#111D47` | Quiet panels, the selected row. |
| `line` | `#CBD5F3` | `#2A3A74` | 1 px separators. |
| `bg` | `#FFFFFF` | `#0A1433` | Page. |
| `deep` | `#0B1B4D` | `#060D24` | Footer. |
| `diff` | `#B8301C` | `#FF9D87` | A difference, only where one was found. |

The values live in [`brand/tokens.json`](../brand/tokens.json); the docs site reads the same values from
`site/src/styles/tokens.css`.

## Type

- **Instrument Sans** (variable, weights 400 to 700, OFL 1.1) for everything: headlines at 600 with -0.028 em tracking,
  names and row titles at 640, running text at 400.
- **DM Mono** (OFL 1.1) only for what a person types or sees in a terminal.

The font files and their licences are in `brand/fonts/`; the site uses copies of the same files.

## Posters

All 1280 x 640 (rendered at 2x), from [`brand/posters/facts.json`](../brand/posters/facts.json), which `node build.mjs facts`
writes from the proof ledger. `scripts/check-proofs.mjs` fails when that file and the ledger disagree.

| File | What |
| --- | --- |
| `posters/general.png` | The tagline and the mark. |
| `posters/overview.png` | The overview hero: "Rewrite any application.", the verified count, and the stacks with a pack, grouped by kind (Web, Backend, Mobile, CMS), old to new, logos only. |
| `posters/overview-all.png` | Every verified migration by kind, with its result. |
| `posters/kinds/*.png` | One per kind of migration: web frontend, backend and API (server frameworks; other languages; to Rust and Go), mobile, full-stack and CMS. |
| `posters/packs/pack-<id>.png` | One per verified pack: its two technologies, the result and what was compared. |
| `posters/hero/mobile.png` | The result on a real capture from our proofs, original next to port (source and licence in `brand/captures.json`). |
| `posters/proof/<id>.png` | Proof posters: a real application we proved (today Actual Budget, React (Vite) to Next.js), one state's capture split down the middle, the original's capture on the left half and the port's on the right, with that ledger entry's numbers (result, states and viewports, structure, differing pixels against the noise floor, console), its run id and the application's credit line. Light shows a light-theme state, dark a Dark-theme state of the same run. Never labelled "Illustration". |
| `posters/hero/web.png`, `hero/backend.png`, `hero/fullstack.png`, `hero/mobile-illustrated.png` | Illustrations, one per kind of migration: an invented application (`src/illustrations.mjs`) split down the middle, the left half labelled with an old stack and the right half with a new one (a verified pair). Labelled "Illustration", with ledger totals only, never one run's result. |
| `posters/social-preview.png` | The GitHub social preview (1280 x 640, the web illustration in the dark theme, which stands out in feeds; also copied to `.github/assets/`). `social-lockup.png` is the plain lockup card. |
| `posters/og/*.png`, `posters/og/packs/*.png` | Docs-site social cards (1200 x 630), per section and per pack. |
| `../launch/*.png` | Launch sizes of the general, overview, hero, illustrated, proof and kind posters (1600 x 900, 1200 x 627), in both themes. |

Every poster is built in two themes from one source: light (white, navy type, brand blue) at `<name>.png` and dark
(near-black `#0A0B0F`, off-white type, the blue tint `#9DB3FF` for text and the mark, brand blue for fills) at
`<name>-dark.png`. The roles are in `tokens.json` under `poster`; `src/posters.mjs` reads only those. Third-party logos stay
on their white plate in both themes (TRADEMARKS.md rule 3). The README shows the one that fits the reader's colour scheme
(`<picture>`), the docs site the one that fits its theme. Files shown where the scheme is unknown have one theme: the social
preview and the lockup card are dark, the docs-site social cards (`posters/og/`) light. `node poster.mjs <pack> --theme dark`
renders one pack poster dark.

Rules, checked by `npm run check` on every poster:

- A row may say "N of N ... match" only for a pack the ledger counts as verified (`posters/pack-status.json`). Any other
  pack says "Experimental" or "No proof yet", with no number.
- No poster mentions AI, says "app" (it is "application") or "coming soon", or uses the jargon word that
  `scripts/old-name-scan.mjs` bans (say prove, proof report, match).
- Every poster carries the line "Logos are trademarks of their owners; no endorsement implied."
- The build fails a poster whose text overflows its box, whose content spills out of its block, that leaves the canvas, or
  whose blocks overlap.
- A hero poster shows only committed captures from our own proofs, of applications whose licence allows it, with the
  credit line; never a mock-up.
- A proof poster's numbers come from its ledger entry only (`brand/captures.json` names the entry; `node build.mjs facts`
  writes them to `posters/proof-entries.json` through `src/proof-entry.mjs`, which checks the report against the sha256
  the entry records). The check fails when a number, the run id or the credit line is not on the poster, when the credit
  does not name the commit the entry ran against, when a shown state did not pass, or, with a ledger present (and always in
  `scripts/check-proofs.mjs`), when the snapshot differs from the entry.

## Technology logos

Every technology on our posters is shown with its logo, for referential use (owner decision, 17 Dec 2026; removed on
request, see [TRADEMARKS.md](../TRADEMARKS.md)). Apple marks (Swift, SwiftUI, iOS) are text with our phone icon. The
artwork is unmodified, in its own colours, on a white plate, and never larger than our mark: the poster build fails a
poster where a logo is taller or larger than the mark in its lockup. The decision for each technology is in
[`brand/tech/allowlist.json`](../brand/tech/allowlist.json); the list with sources is
[brand/THIRD-PARTY-LOGOS.md](../brand/THIRD-PARTY-LOGOS.md).

## Do and don't

Do:

- Use the mark in royal blue on white, light blue on navy, or white on the royal blue field.
- Leave the clear space; keep the lockup on one line.
- Put real numbers on a poster only from `facts.json`, and say "application".

Don't:

- Rotate, skew, outline, recolour (outside the colours above) or animate the mark, or straighten the stretched arm.
- Set the logotype in another typeface or change its letter spacing.
- Place the mark on a busy photo or a low-contrast colour.
- Put a technology logo inside our mark or lockup, or make it larger than our mark.
- Write "AI" or "app" on a poster, or the jargon `scripts/old-name-scan.mjs` bans.
