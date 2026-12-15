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

TO FILL FROM THE PROOF RUN.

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
