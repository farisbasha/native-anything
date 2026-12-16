# Proof

Experimental. What was measured, once, on one sample. Written 16 December 2026.

- Original: [`likui628/next-fullstack-realworld-app`](https://github.com/likui628/next-fullstack-realworld-app) at `896dad6` (MIT; Next.js 14.0.3,
  next-auth 4, next-intl 3, Prisma), built and run in the Docker rig of `examples/api-nextjs-api-to-express`, captured by `rwa web capture` in
  headless Chromium 1254 (mobile emulation 384 x 762 dp at 2.8125x, frozen clock, animations off). The original draws with the phone's own fonts:
  the capture browser is pointed (fontconfig) at the Samsung's `NotoSerif-*.ttf`, `DroidSansMono.ttf` and `Roboto`, so the float is not spent on a font difference.
- Port: [nextjs-realworld-expo](../../../examples/nextjs-realworld-expo), Expo SDK 58 / Expo Router 58 in Expo Go (development bundle, not a standalone build),
  on a Samsung SM-A226B (1080 x 2408, 450 dpi, Android 13, light mode, font scale 1.0), talking to the Express API (`/api/data/*`, NextAuth cookie flow).
- Same data on both sides: both databases reset and loaded from the same `seed.sql` (users alice, bob, carol; five articles; tags; comments) before the captures.
- Check: `rwa web compare`, default tolerances (position 8 dp by edge, text size 15 %, control size 10 %, +4 dp slack, colour distance 14). The comparator, the adapter
  and the tolerances are unchanged. The noise run (`--noise`) left every tolerance at its default.

## Verdict

**4 of 12 states pass (home, home-feed, home-tag, profile); 8 fail.** The failures are two things, and neither is a layout, text or colour difference of the port:

- **7 states: one or two `relation` findings on the footer** (the sentence "An interactive learning project from conduit. Code & design licensed ... Thinkster" with two links). On the web the sentence is a
  two-line text frame 44 px high with a link on each line; a link's centre is 11.0 px from the frame's centre, exactly the comparator's limit (half the smaller height). Android
  paints the same 22 dp lines on whole device pixels (44 dp = 123.75 px, drawn as 124 px, 44.09 dp), so the same distance is 11.02 dp and the check says "below" instead of "beside". The port's lines, wrap and
  positions are right (positions within 4.3 dp); this is the comparator's relation rule sitting on its own threshold, not something the port can fix without fitting a one-pixel clip to the rounding. Not changed.
- **`article` only: `early` missing and "text differs"**. The markdown `**early**` is its own text node on the web; in React Native a bold run inside a `Text` is a span of one `TextView`, so
  the Android tree has no separate node. A limit of the Android tree.

Coverage 100 % in 11 of 12 states (27 of 28 items in `article`). Worst position 4.3 dp, worst text size 11 %, colours within dE 1. Link versus button is no longer a finding: it is an info note ("role precision limited by platform") in every state, see below.

The comparator was changed after this port first failed (role capability model, see [docs/web-to-expo.md](../../../docs/web-to-expo.md)), so **this port is not an independent test of the comparator any more**.

## Result (port against original, 16 December re-capture)

| State | Verdict | Matched | Worst position | Worst text size | Worst colour | Findings | Finding kinds |
|---|---|---|---|---|---|---|---|
| article | FAIL | 27 of 28 | 3.8 dp | 2 % | 0 | 6 | missing 1, text 1, relation 4 |
| article-in | FAIL | 28 of 28 | 3.8 dp | 11 % | 0 | 2 | relation 2 |
| editor | FAIL | 15 of 15 | 3.4 dp | 11 % | 0 | 1 | relation 1 |
| home | PASS | 21 of 21 | 2.5 dp | 10 % | 0 | 0 | |
| home-feed | PASS | 22 of 22 | 2.6 dp | 1 % | 0 | 0 | |
| home-tag | PASS | 21 of 21 | 2.5 dp | 1 % | 0 | 0 | |
| login | FAIL | 13 of 13 | 1.6 dp | 11 % | 0 | 1 | relation 1 |
| login-filled | FAIL | 13 of 13 | 1.6 dp | 11 % | 0 | 1 | relation 1 |
| not-found | FAIL | 11 of 11 | 1.1 dp | 1 % | 0 | 2 | relation 2 |
| profile | PASS | 22 of 22 | 1.6 dp | 1 % | 0 | 0 | |
| register | FAIL | 14 of 14 | 1.4 dp | 1 % | 0 | 1 | relation 1 |
| settings | FAIL | 18 of 18 | 4.3 dp | 1 % | 0 | 1 | relation 1 |

Raw output: [compare.txt](compare.txt), [compare-with-noise.json](compare-with-noise.json) (schema `rwa.structural-report.v0`), element trees of both sides in [captures](captures).
Screenshots are not committed (size); `rwa web capture` and `gate/capture-android.mjs` regenerate them.

### What the remaining findings are

| Finding | States | Cause | Port or comparator? |
|---|---|---|---|
| `role` link vs button | none (info note only) | The Android tree has no link role | Comparator: capability model; a link that turns into a button is not detectable here |
| `relation` on the footer sentence (and on "Sign in or Sign up to add comments") | 8 | Two-line frame 44 px, links 11.0 px from its centre, tolerance 11.0; Android 11.02 dp (device pixel rounding) | Comparator edge (threshold equality); the port is laid out correctly. A rounding slack in the relation rule would remove them, not applied here |
| `article`: `early` missing, text differs | article | Markdown bold is one `TextView` span | Android tree limit |

### What was a real port bug (fixed in this re-capture)

On the logged-out `article` page the original keeps the 16 px bottom margin of the "Sign in or Sign up to add comments" paragraph before the footer; the port had only the top margin, so the footer sat 16 dp too high
(position findings 14.1 dp on three items, one missing gap). `app/(browse)/article/[slug].tsx` now keeps both margins; the three position findings are gone (article worst position 14.1 dp to 3.8 dp).
The inline-link sentences of `src/prose.tsx` stay as they were.

## Noise floor

- Web captured three times in the first run (`web-a`, `web-b`, a third to check) and twice again in the 16 December re-capture: 12 of 12 states identical each time, 0 difference.
- Android captured twice from the same build, in both runs: 12 of 12 states identical, 0 difference (position 0.0 dp, text size 0 %). The re-capture used a freshly built rig (same pinned commit, same seed) and the same phone and fonts.
- Tolerances stayed at their defaults. An earlier web run in the session was cut short by a Chrome flake of the driver ("Inspected target navigated or closed", fixed in
  another branch) and by a process kill on the shared box; its output was discarded and the capture repeated.

## Seeded defects

Five defects, one at a time, built into the port (`EXPO_PUBLIC_RWA_DEFECT`, `src/rwa-defects.ts`) and captured on the phone (home state). A defect counts as caught only by a finding
that is not `role` (every state had `role` findings then). They were run on the first port build; the later fix touches only the logged-out `article` page, which the home-state defects do not use, so they were not repeated.

| Defect | Caught | Finding kinds (without role) |
|---|---|---|
| missing text (the tagline) | yes | missing 1, extra 1, position 14 |
| changed text (one word) | yes | text 1 |
| heading block shifted 40 dp | yes | missing 1, position 15 |
| heading 34 % larger | yes | missing 1, size 1, position 14 |
| link colour #cc0000 instead of #0000ee | yes | color 2 |

All five were caught, each naming the element. Defects of the shiyi sample that need other screens (swapped order, wrong background, shorter control) were not built here.

## How the port reached this (iterations)

| Round | What changed | Result |
|---|---|---|
| 1 | Conduit-like styling copied from class names | Wrong: the original's `main.css` returns 404, it draws with browser defaults. Every finding was a difference from what the browser draws |
| 2 | Browser defaults (serif, blue links, bullets, fieldsets); collapsed margins; links as pressables | Links showed as text in the tree; Liberation Serif (the box default) widened headings by 17 % |
| 3 | Capture browser pointed at the phone's Noto Serif and Roboto | Heading widths matched |
| 4 | Empty `<li>` keeps its 22 dp line; card margin moved outside the link; field labels carry the placeholder as accessible name; compressed `uiautomator` dump to hide decorative text; sentence with inline links | Positions within 4.3 dp, text findings gone except footer and bold run |
| 5 | Final captures, noise runs, defects | The table above |

About 5 rounds for the full set, not 15 per state: the states share their components, so each fix moved several states at once. A Google "Save password" dialog on the phone blocked login
states once; the fields now disable autofill.

## Limits

- One sample, one phone, one font setting. Another Android device or font changes text widths.
- The original was captured against a fontconfig that mimics the phone's fonts; a real Mobile Safari or Chrome Android would draw its own.
- First viewport only; no scrolling, dark mode, animation or behaviour. Favourite, follow, comment, edit, delete and sign out were not exercised by the check.
- The original's own client-side API calls fail in the rig (`NEXT_PUBLIC_API_URL` unset), so comments, favouriting and registration do not work there; states avoid them (see MAPPING.md).
- The Android tree has no painted boxes, font sizes, headings or link roles.
- Ionicons glyphs are not drawn in the port (width only); the check cannot see them.
- iOS, WebKit, Pages Router, other component libraries and Tailwind-styled originals are not measured.
- The `role` limit makes a PASS impossible for any app with links until the comparator or adapter treats link and button as one family when the Android side cannot tell them apart. Proposal (not applied: the rule for this run was no comparator changes).
