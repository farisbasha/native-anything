# rewrite-anything brand (v4, "Swiss grid")

Everything here is generated. Source, generator and outputs live in [`brand/`](../brand): `cd brand && npm ci && npm run build`
(needs Chrome for the PNGs, `CHROME=/path/to/chrome` if it is not found). `npm run check` needs no Chrome and runs in CI.

Black and white, huge type, the equals sign between before and after, and red only where something is different.

## The mark (pluggable)

The mark is one source file, [`brand/logo/src/mark.svg`](../brand/logo/src/mark.svg) (64 x 64 box, drawn in
`#000000`), plus `brand/logo/src/mark-small.svg` for 16 to 32 px. Every kit file, favicon, app icon, avatar, the site
header and the mark on the docs social cards is derived from it: a new mark is a new SVG in that folder and
`npm run build`, nothing else changes. `tokens.json` `"mark"` says where the source is; `"source": "equals-stop"`
switches to the generated "=." mark of the Swiss study (two bars and a square stop, kept in `variants/equals-stop.svg`
with its red "difference" state).

The mark in the source folder today is the Daylight mark (two phones and an "="), kept until a new mark is chosen.

| File | Use |
| --- | --- |
| `mark.svg`, `mark-dark.svg`, `mark-mono-*.svg` | The mark on a page. Minimum 16 px. |
| `mark-small*.svg`, `app-icon*.svg`, `avatar.svg`, `favicon/` | The small cut, and the tile: the mark in white on a black square, square corners (the OS masks them). |
| `mark-animated*.svg`, `mark-snap-once*.svg` | CSS only; reduced motion shows the final state. |
| `variants/` | History and options: the three 16 December directions, the "=." mark, the logotypes not chosen. |

## The logotype

`rewrite-anything` in Archivo 900, -0.03 em, lowercase, outlined. Posters, the README and the site carry the logotype,
not the mark. `tokens.json` `"logotype"` picks it: `"plain"` (today), `"equals"` (`rewrite=anything.`, the "=." mark
inside the name) or `"hyphen"` (the mark left of the name). The ones not chosen are written to `variants/`. In running
text the name is always `rewrite-anything` with a normal hyphen, and every logo image has the alt text
`rewrite-anything`.

## Colour and type

| Token | Light | Dark | Role |
| --- | --- | --- | --- |
| paper | `#FFFFFF` | `#000000` | background |
| ink | `#000000` | `#FFFFFF` | type, rules, the "=", device bodies, the verdict band. A pass is ink. |
| mute | `#6B6B6B` | `#A3A3A3` | second-rank labels, the trademark line |
| hair | `#D9D9D9` | `#333333` | 1 px separators on the site only |
| diff | `#EE3524` | `#FF4A36` | a difference: shapes and type of 24 px and up |
| diff-text | `#D4281A` | `#FF4A36` | red text under 24 px |

There is no green and no yellow. Red means "this is different" and nothing else.

Archivo (900 display, 700 labels, 500 body) and JetBrains Mono 500 only for what a person types or sees in a terminal.
Both SIL OFL 1.1, from npm, outlined to paths in every SVG and PNG.

## Grid and the "="

Posters are 1280 x 640: margin 64, 12 columns of 74, gutter 24, baseline 8. Two arrangements: SPLIT (text in columns
1-6, a pair of tall devices in 7-12) and T (headline over the full width, wide devices, server or message cards
below). The "=" is the layout: 36 : 12 : 8, 96 wide on a poster, 24 px clear on both sides. **An "=" is a claim**: it
is drawn only when the committed report says everything the poster counts passed; otherwise the not-equal sign (one red
slash) or no sign. No arrows, boxes, shadows, gradients or rounded panels.

## Device frames

Our own plain geometry (`brand/src/frames.mjs`): phone round, phone square, tablet, browser window, laptop, server
card, message card, terminal card. No vendor artwork, no side buttons, no logos, no traffic-light dots. The status and
home/navigation bars of a phone capture are not compared by the checker, so the frame covers them on both phones with
the screen's flat colour: what is hidden is exactly what is not compared. Browser windows show the top 16:10 of the
capture and the route in the address field.

## What every poster says

One headline, one picture (real screenshots from a committed proof run), one verdict ("Looks the same.", "Same
content.", "Works the same.", "Same emails.", "Caught, then fixed."), one plain number ("5 of 5 screens match"). No AI
wording, no jargon, no file names or version numbers. `npm run check` enforces it on every composed poster: margins,
no text over a device, zero red on a matching poster and 1 to 4 red elements on a difference poster, the "=" rule,
banned words, every screenshot in the manifest and sharp at its render scale, one headline, one band, one "N of M".

## Files

| Path | Use |
| --- | --- |
| `brand/logo/` | The mark, the tile cut, lockups (light, dark, mono), PNG exports, favicons. |
| `brand/tech/` | Technology layer: `allowlist.json`, allow-listed `logos/`, `chips/` (light and dark). |
| `brand/poster.mjs` | What `rwa poster <pack>` runs: the real poster for a pack with a proof, a type-only card for the rest. |
| `brand/posters/hero/` | Hero (animated SVG for the README and the site, static PNGs). |
| `brand/posters/showcase/` | How it works, caught a difference, backend finding, backend match, backend email, trust card. |
| `brand/posters/packs/` | One poster per pack with a real proof run. |
| `brand/posters/og/` | Docs-site social cards (copied to the site by `site/scripts/prepare.mjs`). |
| `brand/posters/sheets/` | The logo sheet and the frame sheet. |
| `launch/` | Unpublished launch-size drafts (X post and header, LinkedIn, Product Hunt, square). Not to be posted without the owner. |
| `.github/assets/` | The copies the README and the repo social preview use. |

## Licences (draft: legal text, owner to approve)

Original artwork (the logo, posters and tech chip glyphs) is covered by the repository licence except for the
name and mark, see [TRADEMARKS.md](../TRADEMARKS.md). Fonts: Archivo and JetBrains Mono, SIL OFL 1.1.
Third-party logo glyphs: simple-icons (CC0 artwork), trademarks stay with their owners. Screenshots of the Streakly
sample carry the sample's MIT notice; the Conduit screenshots are of the MIT-licensed RealWorld sample and its port.
