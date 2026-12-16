# rewrite-anything brand (v3, "Daylight")

Everything here is generated. Source, generator and outputs live in [`brand/`](../brand): `cd brand && npm ci && npm run build`
(needs Chrome for the PNGs, `CHROME=/path/to/chrome` if it is not found). `npm run check` needs no Chrome and runs in CI.

## What every poster says

A newcomer should get it in three seconds, with no jargon:

> Rewrite an app or backend in another framework. rewrite-anything proves it still looks and works the same, or shows
> exactly what is different.

So every poster has one headline, one visual (the real before and after screenshots from a committed proof run), one
plain verdict ("Looks the same", "Caught and fixed") and one plain number ("5 of 5 screens match"). Posters do not talk
about AI, and words like "ink", "frames" or "parity report v0" stay in the docs.

## The mark

Two phones and an equals sign: the app before (outlined phone) equals the app after (solid phone). Both phones have
rounded corners and a notch, so the mark reads as two phones from 32 px up (the site header uses it at 32 px).

| File | Use |
| --- | --- |
| `mark*.svg` | The full mark, 32 px and up. |
| `mark-small*.svg` | The 16 px cut: one solid phone with the equals sign knocked out of its screen. Favicons and tiny tiles. |
| `variants/` | The three directions proposed on 16 December 2026: Daylight (chosen), Proof print, Swiss grid. |

## Colour and type

| Token | Hex | Role |
| --- | --- | --- |
| sun | `#FFD84A` | Poster and icon background |
| ink | `#000000` | Type, the mark, phone bodies |
| paper | `#FFFFFF` | Cards and the verdict pill |
| same | `#0B8A4A` | Looks the same / match (check) |
| diff | `#D9262C` | A difference (cross, red ring) |
| night | `#16140C` | Dark versions of every poster, dark site |

One family: Bricolage Grotesque (SIL OFL 1.1): 800 for headlines and the wordmark, 700 for labels, 500 for body.
Text is outlined to paths in every SVG and poster, so no font is needed to view them. Full tokens:
[`brand/tokens.json`](../brand/tokens.json).

## Files

| Path | Use |
| --- | --- |
| `brand/logo/mark-animated*.svg`, `mark-snap-once*.svg` | CSS-only animation: the rewritten phone slides in, the equals sign lands. `prefers-reduced-motion` shows the final state. |
| `brand/logo/lockup-{horizontal,stacked}-*.svg`, `wordmark-*.svg` | Lockups, light, dark, mono. |
| `brand/logo/png/` | PNG exports (1024 to 16 px, lockups at 2x, app icon, avatars). |
| `brand/logo/favicon/` | `favicon.ico` (16/32/48), `favicon.svg`, `apple-touch-icon.png`, `icon-192/512.png`, `maskable-512.png`, `site.webmanifest`. |
| `brand/tech/` | Technology layer: `allowlist.json` (decision, guideline URL and clause per technology), `logos/` (allow-listed marks only), `chips/` (light and dark). |
| `brand/poster.mjs` | What `rwa poster <pack>` runs. |
| `brand/posters/hero/` | Hero (animated SVG for the README and the site, static PNGs). |
| `brand/posters/showcase/` | How it works, caught a difference, backend finding, backend match, trust card. |
| `brand/posters/packs/` | One poster per pack with a real proof run. |
| `brand/posters/og/` | Docs-site social cards (copied to the site by `site/scripts/prepare.mjs`). |
| `launch/` | Unpublished launch-size drafts (X, LinkedIn, Product Hunt). Not to be posted without the owner. |
| `.github/assets/` | The copies the README and the repo social preview use. |

Every poster comes in `-light` (sun) and `-dark` (night).

## Rules

- Screenshots on posters are the committed captures of a proof run, never mock-ups. Phones are never covered by text or
  verdicts; the red ring on "caught a difference" sits on the changed spot the comparator reported for that first-try capture, not drawn by hand.
- Numbers come only from committed reports (`brand/posters/manifest.json` holds the hash of every input, screenshots
  included; CI fails when an input changes and the posters do not). Never type a claim into a poster.
- No dashboards, tables, percentages with decimals, monospace labels, glows or gradients on posters.
- Clear space: a quarter of the mark's width. Minimum sizes: full mark 32 px, small cut 16 px, lockup 120 px wide.
- On dark backgrounds use the `-dark` files. Do not recolour, rotate, stretch or add effects to the mark.
- Third-party technology names follow [TRADEMARKS.md](../TRADEMARKS.md): text by default, a logo only when the
  allow-list says so. Our mark is never combined with theirs.

## Licences (draft: legal text, owner to approve)

Original artwork (the logo, posters and tech chip glyphs) is covered by the repository licence except for the
name and mark, see [TRADEMARKS.md](../TRADEMARKS.md). Font: Bricolage Grotesque, SIL OFL 1.1.
Third-party logo glyphs: simple-icons (CC0 artwork), trademarks stay with their owners. Screenshots of the Streakly
sample carry the sample's MIT notice.
