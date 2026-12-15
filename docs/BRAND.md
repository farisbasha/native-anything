# rewrite-anything brand (v2)

Everything here is generated. Source, generator and outputs live in [`brand/`](../brand): `cd brand && npm ci && npm run build`
(needs Chrome for the PNGs, `CHROME=/path/to/chrome` if it is not found). `npm run check` needs no Chrome and runs in CI.

## The mark: Snap, v2

Two identical frames, the original (ink) and the rewrite (green), interlocked like chain links: the green frame passes over
the ink frame at the top right and under it at the bottom left. The proof check sits in the lens where they overlap.
Frames use continuous (smooth) corners. Grid, stroke and colours are in [`brand/tokens.json`](../brand/tokens.json).

Three refined variants were drawn (`brand/logo/variants/`):

| Variant | Idea | Verdict |
| --- | --- | --- |
| A Interlock | Chain-link weave, check in the lens. | **Chosen for 48 px and up.** The weave says "two things bound together"; it is the only variant that is not a stock overlap icon. |
| B Block | Ink frame behind one solid green tile with a big white check. | **Chosen for 16 to 47 px, favicons, app icon and avatars.** Reads at 16 px where A's weave is lost. |
| C Registration | Crop-mark corner brackets, green overlap. | Dropped: the brackets read as a screenshot or scan icon, and it falls apart below 48 px. |

A and B are one family (same frames, same offset, same colours). Rule: A at 48 px and up, B below, B for every tile.

## Files

| Path | Use |
| --- | --- |
| `brand/logo/mark*.svg` | A (full) and B (`mark-small*`), light, dark and mono (black or white). |
| `brand/logo/mark-animated*.svg`, `mark-snap-once*.svg` | CSS-only animation (frames slide in and snap, the check draws). `prefers-reduced-motion` shows the final state. |
| `brand/logo/lockup-{horizontal,stacked}-*.svg`, `wordmark-*.svg` | Lockups, light, dark, mono. Text is outlined: no font needed. |
| `brand/logo/png/` | PNG exports (1024 to 16 px, lockups at 2x, app icon, avatars). |
| `brand/logo/favicon/` | `favicon.ico` (16/32/48), `favicon.svg` (follows the colour scheme), `apple-touch-icon.png`, `icon-192/512.png`, `maskable-512.png`, `site.webmanifest`. |
| `brand/tech/` | Technology layer: `allowlist.json` (decision, guideline URL and clause per technology), `logos/` (allow-listed marks only), `chips/` (light and dark). |
| `brand/poster.mjs` | What `rwa poster <pack>` runs. One poster pipeline: `rwa poster` is the CLI, `brand/` is the renderer. |
| `brand/posters/` | Hero (animated SVG and static PNG), pack cards, showcase posters, trust card, social previews, docs-site OG images (written to `site/public/og/`). |
| `launch/` | Unpublished launch-size drafts (X, LinkedIn, Product Hunt). Not to be posted without the owner. |
| `.github/assets/` | The copies the README and the repo social preview use. |

## Rules

- Green text on light backgrounds is `#0F9D63`, on dark `#2FD68F`. The bright `#19C37D` is for fills and the mark only.
- Wordmark: lowercase `rewrite-anything` in JetBrains Mono 600 with a custom green hyphen. Headlines: Space Grotesk 700, tracking -0.025em.
  Both fonts are SIL OFL 1.1 and are outlined to paths in every SVG and poster.
- Clear space: a quarter of the mark's width. Minimum sizes: A 48 px, B 16 px, lockup 120 px wide.
- On dark backgrounds use the `-dark` files (light ink frame); the green never changes.
- Do not recolour, rotate, stretch, outline, add shadows or gradients to the mark, or fill the lens.
- Posters carry numbers only from committed reports (`brand/posters/manifest.json` holds the hash of every input; CI
  fails when a report changes and the posters do not). Never type a claim into a poster.
- Third-party technology marks follow [TRADEMARKS.md](../TRADEMARKS.md): text by default, a logo only when the
  allow-list says so. Our mark is never combined with theirs.

## Licences (draft: legal text, owner to approve)

Original artwork (the logo, posters and tech chips glyphs) is covered by the repository licence except for the
name and mark, see [TRADEMARKS.md](../TRADEMARKS.md). Fonts: JetBrains Mono and Space Grotesk, SIL OFL 1.1.
Third-party logo glyphs: simple-icons (CC0 artwork), trademarks stay with their owners.
