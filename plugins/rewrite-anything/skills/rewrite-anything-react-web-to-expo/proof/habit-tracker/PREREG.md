# Third sample: pre-registration

Written 16 December 2026, **before any native (Android) capture**. Only the web original had been loaded in Chrome, to read its first viewport and design the flow.

Why a third sample: the structural comparator was changed after the first sample (nine corrections) and again after the second and the Next.js port failed on `role` (role capability model, PR #140). Neither of those samples is an independent test any more. This one is: the comparator, the web driver, the Android adapter and the tolerances are exactly those of PR #140 and **will not be changed during this run**.

## Sample

- [thetanishquejain/habit-tracker](https://github.com/thetanishquejain/habit-tracker), pinned at `a14bde8b440164a625af5e3c056e6f6e298fce9b`, licence file checked: MIT, copyright 2026 Tanishque Jain.
- Vite 7, React 19, react-router-dom 7 (`BrowserRouter`, four routes: `/`, `/stats`, `/rewards`, `/habit/:id`), Tailwind 3, recharts, react-hot-toast, canvas-confetti. State in React context over `localStorage` (mock service with a 300 ms delay). No backend, no keys, no images.
- Chosen from a search for small MIT React apps with a router and no backend (candidates: this one, `mateusarcedev/pomodoro-reactjs`, `mahito1594/todomvc-react-router-v7`, `nabinkarkey7-png/Habit-Tracker-React`); picked for four routes, real navigation links (the role change touches links) and no network. Chosen before any comparator result on it.
- Original built with `npm ci && npm run build` on the Linux box, never on the owner's Mac.

## Method (same as the other samples)

- Web: `rwa web capture`, headless Chromium 1254, mobile emulation 384 x 762 dp at 2.8125x, frozen clock (2026-03-02T09:00Z, UTC), seeded `Math.random` (20260302), animations off, Chrome pointed at the phone's own Roboto. Light mode (`prefers-color-scheme: light`, no stored theme).
- Native: Expo SDK 58 + Expo Router in Expo Go on the Samsung SM-A226B (1080 x 2408, 450 dpi, Android 13, light mode, font scale 1.0), `uiautomator` tree + screenshot, first viewport only.
- Data: the demo data of the app (8 habits, ~400 check-ins) is generated with `Math.random` at load. The web's data under the seed above is dumped once from the browser (`gate/dump-seed.mjs`) and committed as `src/seed.json`; the port loads exactly that, so both sides show the same habits and logs. Storage starts empty on every launch on both sides. Confetti and toasts are not triggered by any state.
- Check: `rwa web compare` with default tolerances (position 8 dp by edge, text size 15 %, control size 10 %, +4 dp slack, colour dE 14), `--noise` for web twice and Android twice.

## States (first viewport only)

| State | How it is reached |
|---|---|
| dashboard | `/`, after the 300 ms load |
| new-habit | `/`, tap "+ New habit" (create-habit dialog) |
| stats | `/stats` |
| rewards | `/rewards` |
| habit-detail | `/`, tap the first habit card ("Practice Spanish") |

## Criteria (fixed now)

1. **C1 faithful port.** Every state passes at the default tolerances, coverage of original texts and controls >= 95 % per state, no waivers.
2. **C3 noise.** Web twice and Android twice: 0 unmatched items, tolerances not widened.
3. **C5 reproducible.** A second full capture of both sides gives the same verdicts.
4. **C2 seeded defects.** 5 to 7 defects built into the port; at least 5 of the planted ones caught with the right finding kind and a named element; 0 findings on the faithful build. (Reported, not a GO condition beyond "caught".)

**GO only if C1, C3 and C5 hold with NO comparator, adapter, driver or tolerance change.** Anything else: NO-GO for the launch set, said plainly.

## Rules for the run

- Port-side fixes between rounds are allowed and logged as iterations. The comparator is never edited; if a finding looks like a comparator fault, it is recorded as a failure with the evidence.
- Content the Android tree cannot observe (recharts SVG, painted boxes, font sizes, headings) is **listed as unmeasured, not waived**. The chart cards are stand-in views in the port with the same frame; their inside is not compared.
- What the comparator cannot tell any more (link versus button against Android, PR #140) is not counted as measured either: it is reported as such.
- Not measured: iOS, Mobile Safari, scrolling, dark mode, behaviour (check-in, create, delete, export), animation.
