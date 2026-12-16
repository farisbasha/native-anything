---
name: rewrite-anything-nextjs-to-expo
description: Port the front end of a Next.js (App Router) app to Expo Router one state at a time, and check each state against the original with `rwa web capture` and `rwa web compare` (structural comparison of texts, controls, order, geometry and colours). Use when asked to rewrite, migrate or port a Next.js app (or some of its pages) to Expo / React Native, or to check an Expo screen against a Next.js page.
---

# rewrite-anything pack: Next.js to Expo, checked by structure

You port pages. The `rwa` CLI checks them. A Next.js page and an Expo screen never match pixel for pixel (different
text engines, fonts, system bars), so `rwa web compare` reads both sides as element trees and judges what a user sees:
which texts and controls exist, in what order, where, how big, and in which colours. A state is done only when
`rwa web compare` prints **PASS** for it. Never edit tolerances to make a state pass.

Status: experimental. Measured on one sample (a RealWorld blog, 12 states) with headless Chrome against an Expo app in
Expo Go on one Android phone. Not measured: Mobile Safari, iOS, scrolling beyond the first viewport, dark mode, SSR and
streaming, behaviour after the first frame. Say so in your report. The proof and its numbers are in `proof/README.md`.

Requirements: Node 20+, Chrome or Chromium, an Android phone or emulator with `adb`, Expo Go (or a build of your
port), and a way to run the original with a database you can reset and seed. Run `npx rewrite-anything doctor` first.

## What is different from a React web app

Read `../react-web-to-expo/SKILL.md` for the method and the layout rules; this pack adds what a Next.js app brings:

1. **Server code.** Server components, server actions, route handlers and middleware do not run on a phone. Every
   server-side read needs an endpoint, and every guard (middleware) becomes a hook in a screen. This is the main cost
   (`mappings/data-and-rendering.md`, `mappings/routing.md`).
2. **Sessions.** A NextAuth cookie is an httpOnly header a phone does not manage for you (`mappings/forms-and-auth.md`).
3. **Styling.** A Tailwind or global stylesheet does not exist in React Native. Check what the original really draws
   before you copy any CSS (`mappings/styling.md`).
4. **Routing.** App Router folders map to Expo Router files; the locale segment is dropped (`mappings/routing.md`).

## Guardrails

- **Do not change the Next.js app.** It is the reference. Read it; never edit it.
- **Same data on both sides.** Reset and seed both databases from the same rows before every capture. Never compare
  a seeded page with an empty one. Freeze the clock (the web driver does; `examples/nextjs-realworld-expo/src/determinism.ts` does it in the port).
- **Honest results.** If a state cannot pass, leave it failing and write down why. Do not hide an element, shrink a
  viewport or add an ignore rule to get a pass. An ignore rule is only for system UI and needs a reason in your report.
- **Keep a mapping file** (`MAPPING.md` next to the port): web file to native file, what you dropped and why, and every
  rule you learnt, with the compare run that showed it. Mark each row proven or docs-only.

## Method

1. **Inventory.** List routes, layouts, middleware, server actions, route handlers and every `fetch`/Prisma call in a page.
   Write down which reads have no HTTP endpoint yet and add them to the API first (a new route per server function).
2. **Pick the states** and write a flow file (`snippets/README.md`): logged out, logged in (type real credentials, tap the
   submit control, wait, then `goto`), a filtered list, a detail page, each form, the not-found page.
3. **Check the original.** Open it in the capture browser. If a stylesheet or font fails to load it renders without it,
   and the port must match that. Then capture: `npx rewrite-anything web capture <url> --flow flow.json --out web-ref`
   against the original with its database reset and seeded.
4. **Scaffold the Expo app** (Expo Router, `expo-image`, `expo-secure-store`, SafeAreaProvider). Port providers and
   contexts first: auth, locale.
5. **Port one state at a time** with the mappings. Give every control the accessible name the web page has.
6. **Capture the port** on the phone with the same flow, against the API with the same seed (`examples/nextjs-realworld-expo/gate`).
7. **Compare**: `npx rewrite-anything web compare web-ref native-out`. Fix one cause per iteration, rerun, repeat. Stop
   after about 15 iterations on one state and report what is left.
8. **Noise floor** before you claim a pass: capture each side twice and pass `--noise web-ref,web-ref2 --noise native-out,native-out2`.
9. **Write down what the check does not cover** (below) and test those another way.

## What the check can and cannot see

- It reads text, controls (name, role), reading order, frames, and text and background colours (sampled from the screenshots).
- It sees the first viewport only. Content below the fold, scrolling, pagination links further down, and anything that
  happens after the first frame are invisible to it.
- It cannot see SSR, streaming, caching, metadata, or what a server action does. A state passing says the screen looks
  the same, not that a button writes the same row. Test behaviour against the API (`rwa parity api` covers the API side).
- The Android tree comes from `uiautomator`: no painted boxes, font sizes, headings or **link roles**. The comparator therefore treats link and button as one
  "actionable" family against Android and prints an info note ("role precision limited by platform"); a link that turns into a button is not detectable there. Roles it can see (text, text box, a missing control) are still checked.
- Dump with `--compressed` (`RWA_COMPRESSED=1` in the sample's capture script) so decorative text you hide with `importantForAccessibility` stays out of the tree.
- Point the capture browser at the phone's own fonts (a fontconfig file mapping serif, monospace and sans-serif to the phone's Noto Serif, Droid Sans Mono and Roboto);
  otherwise the font difference alone moves headings by 17 %.
