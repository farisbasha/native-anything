# Proof

Experimental. What was measured, once, on one sample. Written 16 December 2026.

- Original: [`likui628/next-fullstack-realworld-app`](https://github.com/likui628/next-fullstack-realworld-app) at `896dad6` (MIT; Next.js 14.0.3,
  next-auth 4, next-intl 3, Prisma), built and run in the Docker rig of `examples/nextjs-realworld-express`, captured by `rwa web capture` in
  headless Chromium 1254 (mobile emulation 384 x 762 dp at 2.8125x, frozen clock, animations off). The original draws with the phone's own fonts:
  the capture browser is pointed (fontconfig) at the Samsung's `NotoSerif-*.ttf`, `DroidSansMono.ttf` and `Roboto`, so the float is not spent on a font difference.
- Port: [nextjs-realworld-expo](../../../examples/nextjs-realworld-expo), Expo SDK 58 / Expo Router 58 in Expo Go (development bundle, not a standalone build),
  on a Samsung SM-A226B (1080 x 2408, 450 dpi, Android 13, light mode, font scale 1.0), talking to the Express API (`/api/data/*`, NextAuth cookie flow).
- Same data on both sides: both databases reset and loaded from the same `seed.sql` (users alice, bob, carol; five articles; tags; comments) before the captures.
- Check: `rwa web compare`, default tolerances (position 8 dp by edge, text size 15 %, control size 10 %, +4 dp slack, colour distance 14). The comparator, the adapter
  and the tolerances are unchanged. The noise run (`--noise`) left every tolerance at its default.

## Verdict

**None of the 12 states passes, and the reason is one finding kind: `role`.** Every link of the original is a `link` in the web tree; the Android tree
(`uiautomator`) has no link role (a pressable with `accessibilityRole="link"` is a clickable `android.view.View`, read as a button), so every state carries one
`role` finding per link (6 to 12 per state). Nothing in the port can change that; this is the same limit the second `react-web-to-expo` sample found. The state is
therefore reported FAIL, and the table also shows the findings that are not `role`.

Apart from `role`: 4 states are clean (home, home-feed, home-tag, profile: 0 other findings), 7 have one or two `relation` findings from the footer,
and `article` has nine (see below). Coverage 100 % in 11 of 12 states (26 of 28 items in `article`). Worst position 14.1 dp (article), otherwise at most 4.3 dp; worst text size 11 %;
colours within dE 1.

## Result (port against original)

| State | Verdict | Matched | Worst position | Worst text size | Worst colour | Findings without role | Finding kinds |
|---|---|---|---|---|---|---|---|
| article | FAIL | 27 of 28 | 14.1 dp | 2 % | 0 | 9 | missing 1, position 3, text 1, role 12, relation 4 |
| article-in | FAIL | 28 of 28 | 3.8 dp | 11 % | 0 | 2 | role 11, relation 2 |
| editor | FAIL | 15 of 15 | 3.4 dp | 11 % | 0 | 1 | role 7, relation 1 |
| home | FAIL | 21 of 21 | 2.5 dp | 10 % | 0 | 0 | role 10 |
| home-feed | FAIL | 22 of 22 | 2.6 dp | 1 % | 0 | 0 | role 12 |
| home-tag | FAIL | 21 of 21 | 2.5 dp | 1 % | 0 | 0 | role 11 |
| login | FAIL | 13 of 13 | 1.6 dp | 11 % | 0 | 1 | role 7, relation 1 |
| login-filled | FAIL | 13 of 13 | 1.6 dp | 11 % | 0 | 1 | role 7, relation 1 |
| not-found | FAIL | 11 of 11 | 1.1 dp | 1 % | 0 | 2 | role 6, relation 2 |
| profile | FAIL | 22 of 22 | 1.6 dp | 1 % | 0 | 0 | role 11 |
| register | FAIL | 14 of 14 | 1.4 dp | 1 % | 0 | 1 | role 7, relation 1 |
| settings | FAIL | 18 of 18 | 4.3 dp | 1 % | 0 | 1 | role 7, relation 1 |

Raw output: [compare.txt](compare.txt), [compare-with-noise.json](compare-with-noise.json) (schema `rwa.structural-report.v0`), element trees of both sides in [captures](captures).
Screenshots are not committed (size); `rwa web capture` and `gate/capture-android.mjs` regenerate them.

### What the remaining findings are

| Finding | States | Cause | Fixable in the port? |
|---|---|---|---|
| `role`: "link in the original and a button in the port" | all 12 | The Android tree has no link role | No |
| `relation` on the footer text | 7 | The footer is one sentence with two links inside it. On the web its text frame spans two lines (44 dp) and the links sit at 11.0 dp from its centre, exactly at the tolerance; Android rounds a 22 dp line to 22.04 dp and the same distance becomes 11.05 dp | Not without fitting the port to a rounding error |
| `article` only: `early` missing, text differs | article | Markdown `**early**` is a separate text node on the web and part of one `TextView` on Android | No (spans of one `Text` are one node) |
| `article` only: position 14.1 dp for the footer and relation findings | article | The logged-out comment prompt ("Sign in or Sign up to add comments") wraps its second line differently: the web continues the sentence on line one, the port places "to add comments on this article." on line two | Partly; the sentence is built from a measured gap (`src/prose.tsx`) and still differs by one wrap |

The inline-link sentence was first built as separate texts and links in a row (findings: one missing text and two extra texts per state); `src/prose.tsx` then held the
sentence in one `Text` with a gap for each link and the links as real pressables over the gaps, which removed those findings.

## Noise floor

- Web captured three times (the first two, `web-a` and `web-b`, with `--noise`; a third to check): 12 of 12 states identical, 0 difference.
- Android captured twice from the same build: 12 of 12 states identical, 0 difference (position 0.0 dp, text size 0 %).
- Tolerances stayed at their defaults. An earlier web run in the session was cut short by a Chrome flake of the driver ("Inspected target navigated or closed", fixed in
  another branch) and by a process kill on the shared box; its output was discarded and the capture repeated.

## Seeded defects

Five defects, one at a time, built into the port (`EXPO_PUBLIC_RWA_DEFECT`, `src/rwa-defects.ts`) and captured on the phone (home state). A defect counts as caught only by a finding
that is not `role` (every state has `role` findings anyway).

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

## After this run: role precision

The comparator was later given a role capability model (link and button are one actionable family when a tree cannot tell them apart; an info note
records it). The captures above, re-judged with real screenshots and no new capture: **4 of 12 states pass** (home, home-feed, home-tag, profile); the other 8 fail on
`relation` findings from the footer (7) and the article page (see the table above). The comparator was changed after this port failed, so this port is not
an independent test of it.
