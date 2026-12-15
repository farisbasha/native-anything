# Next.js to Expo (structural check)

Experimental. This page says what has been measured and what has not. Numbers: [proof](../packs/nextjs-to-expo/proof/README.md).

## What it does

A Next.js App Router app draws on a server and sends HTML. An Expo app draws on the phone. The pack
[`nextjs-to-expo`](../packs/nextjs-to-expo) teaches an agent to port the front end and uses the same check as
[web to Expo](web-to-expo.md): `rwa web capture` opens the original in headless Chrome with a phone-sized viewport and
writes one screenshot and one element tree per state; the port is captured the same way on an Android phone;
`rwa web compare` matches texts, controls, order, positions, sizes and colours and prints findings with fix hints.

What the pack adds to the React web method:

- **Server code to API.** Server components, server actions and route handlers become HTTP calls. The sample used the
  Express extraction of the same app's back end, so the whole app is covered.
- **Sessions.** The NextAuth credentials flow (csrf token, callback, session cookie) runs from the phone; the token is
  kept in `expo-secure-store`.
- **Logged-in states.** The web flow logs in by typing into the real form; the phone flow does the same.
- **Mappings** for routes, layouts, middleware, `next/image`, `next/link`, i18n, markdown and styling, each marked proven
  or docs-only: [mappings](../packs/nextjs-to-expo/mappings/README.md).

## What is proven

One sample: [next-fullstack-realworld-app](https://github.com/likui628/next-fullstack-realworld-app) (MIT, Next.js 14 App Router, next-auth, next-intl), its
front end ported to Expo SDK 58 / Expo Router and its back end extracted to Express. Twelve states (logged out, logged in, tag filter, article, profile, forms,
settings, editor, not-found), headless Chromium against Expo Go on one Samsung SM-A226B, comparator and tolerances unchanged.

- **No state passes**, for one reason: the Android tree has no link role, so each web link reads "link in the original, button in the port" (`role`, 6 to 12 findings per state).
- Without `role`: home, home-feed, home-tag and profile have no finding at all; seven states have one or two footer `relation` findings (a 0.05 dp rounding at the
  tolerance); the logged-out article has nine (a bold run inside a paragraph and a wrapped sentence with inline links).
- Coverage 100 % in 11 of 12 states, positions within 4.3 dp (article: 14.1 dp), text size within 11 %, colours within dE 1.
- Noise: the web captured three times and the Android twice, no difference in any state; tolerances stayed at their defaults.
- Seeded defects: 5 of 5 caught (missing text, changed text, shifted block, larger type, wrong link colour), each by a finding other than `role`.
- The logged-in states work by typing credentials into the real forms on both sides (NextAuth csrf + callback from the phone, token in `expo-secure-store`).
- A finding about the original: its stylesheet (`main.css` of the Conduit theme) returns 404, so it draws with browser defaults; the port matches what is drawn.

Details, the iteration log and limits: [proof](../packs/nextjs-to-expo/proof/README.md).

## What is not proven

- iOS, Mobile Safari, WebKit text layout. Nothing is measured there.
- Scrolling beyond the first viewport (the check compares what both sides show above the fold), dark mode, animation.
- SSR, streaming, `revalidate`, metadata and other server behaviour. A passing state says the screen looks the same,
  not that a button writes the same row; API behaviour is the job of [API mode](api-mode.md).
- Behaviour after the first frame: favouriting, following, posting, editing and signing out were exercised by hand
  during development, not by the check.
- Other locales (the zh messages ship in the port, no state shows them), other Next.js versions, Pages Router, other
  component libraries, a Tailwind-styled original.
- A standalone build: the port ran in Expo Go with a development bundle.

## The pack

[`packs/nextjs-to-expo`](../packs/nextjs-to-expo) holds the method for an agent, the mappings with their evidence, and the
checklists. The sample port is [`examples/nextjs-realworld-expo`](../examples/nextjs-realworld-expo). The pack is
experimental and not shipped in the npm package.

## Add another sample

Port a Next.js app, run the same flow on both sides with the same seeded data, and add your mapping rows with the compare
run that shows each one. A second sample is the next test of the comparator; see [WRITING-A-PACK](packs/WRITING-A-PACK.md).
