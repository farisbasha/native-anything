---
when: phase=plan|scaffold|port|fix, mode=app, area=styling|theme
level: must
check: `rwa web compare` prints no `size`, `position`, `type-scale`, `span` or `color` finding for the state
evidence: packs/react-web-to-expo/proof/guarita-log/run/README.md
---
# Tailwind: read the numbers, not the class names

A Tailwind class is a name for a number in the project's own theme, and the theme can be changed. Take every number from the built CSS (or the theme in `tailwind.config`), then use the class only to know which property it is. The capture shows where a number ended up: check against it, never paste from it (SKILL.md, "No copying the answer").

Evidence: sixth sample, guarita-log (Tailwind 4): the [web trees](../proof/guarita-log/run/web-a), the port's [tokens](../examples/guarita-log-expo/src/ui.tsx) and [log](../examples/guarita-log-expo/PORT-LOG.md) (points 1, 5, 6), and the built CSS of the pinned commit (the values below). The port passed 3 of 3 states with a worst position of 2.0 dp.

| id | Web | Expo | Why |
|---|---|---|---|
| tw.01 | The theme: `--spacing: .25rem`, `--text-4xl`, `--radius-md`, `--color-gray-900` in the built CSS (Tailwind 4), or `tailwind.config` (Tailwind 3) | One token file (`src/ui.tsx` or `src/theme.ts`) with the resolved numbers and `#rrggbb` colours | A project can override any step. Search the built CSS for `--spacing`, `--text-`, `--radius-`, `--color-` before you assume a default. |
| tw.02 | `p-4`, `gap-3`, `mt-8`, `h-12` | `n x 4` dp with the default spacing: 16, 12, 32, 48 | `calc(var(--spacing) * n)` with `--spacing: .25rem` and a 16 px root. |
| tw.03 | `text-xs`, `text-sm`, `text-base`, `text-lg`, `text-xl`, `text-2xl`, `text-3xl`, `text-4xl` | `fontSize` **and** `lineHeight`: 12/16, 14/20, 16/24, 18/28, 20/28, 24/32, 30/36, 36/40 | Each text class sets both. `leading-*` after it replaces the line height (`leading-tight` is 1.25 x the font size). The tree carries `fontSize`; the line height is the height of a one-line `textRect`. |
| tw.04 | `font-medium`, `font-semibold`, `font-bold`, `font-extrabold` | `fontWeight` `'500'`, `'600'`, `'700'`, `'800'` | Keep the exact number. A `Text` without a weight is 400, also inside a bold parent only when the parent is a `Text`. |
| tw.05 | `rounded`, `rounded-md`, `rounded-lg`, `rounded-xl`, `rounded-2xl`, `rounded-full` | `borderRadius` 4, 6, 8, 12, 16, 9999 | `--radius-*` in rem. Tailwind 3 and 4 differ for `rounded-sm` (2 against 4): read the CSS. |
| tw.06 | `oklch(...)` palette colours, `bg-blue-500/10`, `text-white/70` | The `#rrggbb` the tree lists for an opaque colour; `rgba(r, g, b, a)` with the same alpha for a translucent one | React Native does not read `oklch()`. The web driver converts it (guarita: `bg-gray-900` is `#101828`). A translucent colour is not the flat colour you see: keep the alpha. |
| tw.07 | `flex` (row), `flex flex-col`, `grid grid-cols-2`, `space-y-4`, `divide-y` | Row `View`; column `View`; a wrapping row with computed widths; `rowGap: 16`; a 1 dp border on every child but the first | `flex` alone is a row (`stack.02`). `space-y-*` is a margin between children, the same thing as a gap. |
| tw.08 | `w-full`, `flex-1`, `max-w-md mx-auto` | `alignSelf: 'stretch'` (or `width: '100%'`), `flex: 1`, and nothing for a maximum wider than the phone | A `max-w-*` above the viewport width changes nothing at 384 dp. Check the `rect`. |
| tw.09 | `sm:`, `md:`, `lg:`, `hover:`, `focus:`, `dark:` variants | Leave out the ones that do not apply at phone width, at rest, in light mode | `sm:` starts at 640 px. The unprefixed class is the phone's. |
| tw.10 | Preflight: headings have no size, weight or margin of their own; lists have no bullets; `img` and `svg` are blocks; borders are 0 | No default heading style either: take size and weight from the classes | A Tailwind `<h1>` without classes is 16 px at weight 400. |
