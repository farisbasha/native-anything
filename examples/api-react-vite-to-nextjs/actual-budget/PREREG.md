# Third application: pre-registration (Actual Budget)

Written 17 December 2026, **before any line of its port exists**. This folder sits outside the pack (which is at its 1 MB size)
under the pack's contribution path; the proof's manifest will live in `packs/react-vite-to-nextjs/examples/actual-budget/` and point here. The original was built and captured on hosted runners to choose
the states and to check that each one is reached and that the original agrees with itself; nothing was ported. One bundling probe
was run before this file (see "Before this file"); it is not a port and nothing was judged.

Why a third application: the first two (Conduit, the tennis shop) are small. This one is a large, hand-designed product: its own
component library, a database engine in a web worker, a SharedWorker that coordinates tabs, a desktop and a separate phone layout,
three themes, and react-router with nested route tables inside components.

## Application

- Repository: https://github.com/actualbudget/actual, `packages/desktop-client` (the web client), with `packages/loot-core` (the
  engine), `packages/component-library` and `packages/sync-server` from the same commit.
- Commit: `e36b31a8112dd71a4a4f184c46db2e0331ca1220` (release 26.12.0).
- Licence: MIT, `LICENSE.txt` at that commit (copyright James Long); `packages/*/package.json` say MIT as well.
- Name and logo: the captures show Actual's own name and logo, as the original being converted (nominative use; credit line in
  [packs/react-vite-to-nextjs/examples/LICENSE.md](../../../packs/react-vite-to-nextjs/examples/LICENSE.md)). No trademark or brand policy was found in the repository at the pin or in the actualbudget
  organisation's repositories (code search, 17 December 2026), and the logo is part of the MIT-licensed source. Nothing else in the
  captures is a third-party name: the data is ours (below).
- What it is: a local-first personal finance application (about 31,000 stars); the web client is React 19 + Vite 8 + react-router 8,
  TypeScript, about 1,160 source files and 224,000 lines in `desktop-client/src`.
- Not chosen (main lane, 17 December): `satnaing/shadcn-admin` (stock shadcn/ui look), Excalidraw (its repository already ships a
  Next.js example, so a port would not test this pack, the reason the tennis shop's PREREG gave for `bulletproof-react`), Memos (a
  shadcn-like component set, less dense).

**No source edit of the original.** [build-original.sh](build-original.sh) checks that the checkout is untouched and builds it with
the repository's own Yarn and lockfile (`build:browser --skip-translations`: English only, the translations live in another,
unpinned repository).

## What is ported and what is kept

This is a framework migration of the web client, not a rewrite of Actual. The port is committed as an **overlay**: only the files
the port adds or changes, applied over the pinned checkout by `build-port.sh`. The overlay is the complete diff; a reviewer reads all
of it in `port/`.

| Ported (in the overlay) | Kept as it is |
|---|---|
| the entry (`index.html`, `src/index.tsx`, the browser preload) becomes the App Router root layout and a client entry | the React components of `desktop-client/src` and `component-library` (React to React) |
| routing: react-router's route tables become App Router folders; the hooks the components call are served by Next's router | the engine (`loot-core`), built by its own Vite config as a prebuilt worker bundle, as Vite's config does for the original |
| the build: Vite's config, its plugins (React Compiler, PWA, `?sharedworker`, `?inline`, `import.meta.env`, `import.meta.glob`) become `next.config` and loaders | the sync-server (it is the backend both sides talk to) |

The published numbers will name it this way: "Actual's web client ported from Vite + react-router to the Next.js App Router (entry,
routing and build), React components kept". Never "rewritten".

## Proof kind and setup

- Kind: web (card `harness/contrib/pack-web.md`), the pack's third application (`app: actual-budget`), Next.js with `next start`.
- Backend: Actual's own sync-server from the same commit. Both sides start it from a copy of one committed data folder,
  [seed/server-data.tgz](seed/server-data.tgz) (sha256 in "Data"), so every capture run starts from the same files.
- Front: Actual deploys the client behind its sync-server, which limits every client to 500 requests a minute, static files
  included. One fresh load is about 150 requests, so the third state of a flow was refused ("Too many requests"). The original is
  therefore served by [serve.mjs](serve.mjs): the built files with the exact headers the sync-server sends (COOP, COEP and its
  content security policy, copied from `packages/sync-server/src/app.ts` at the pin), and the sync-server's own paths passed through
  to it. The port runs `next start` behind the same sync-server.
- Clock: frozen at 2026-12-15 10:00 UTC (the flow's `now`), seeded `Math.random`. **The engine runs in a worker, where the
  capture's clock and random shim do not reach**: it reads the real clock. Both sides run the same engine bundle in the same run, so
  this does not differ between them; a run in a later month may show different budget months than today's captures.
- Headless Chrome, phone 384 x 762 and desktop 1280 x 900, light colour scheme (the Dark states choose the theme in the app).

## Data

One made-up household budget, written through Actual's own API package by [seed/seed.mjs](seed/seed.mjs)
([seed/make-seed.sh](seed/make-seed.sh)): seven accounts (four on budget, three off budget), five category groups with twenty
categories, six months of transactions (July to 15 December 2026) from a seeded generator, transfers between accounts and budgeted
amounts per month. Payees are generic descriptions ("Corner Grocery", "Employer Payroll"), not business names; there are no people,
photos or avatars. The folder was produced once on a hosted runner ([run 50080693469](https://github.com/farisbasha/rewrite-anything/actions/runs/50080693469), branch `showcase/actual-spike`) and committed: sha256 `701d45000a846ba0bbb11ec47857fa1b1c05e798d76e96955d91e69f2e59d634`.

## What will be compared

[flow.json](flow.json), 12 states at 2 viewports, 24 results. Every state starts from a fresh browser profile. A reload while signed
in always lands on the budget page in the original (the app reopens the last budget at its start page), so the states move by taps,
as a person does; `deep-link-signed-out` is the one state that loads a path other than `/` directly.

| State | How it is reached | Why it matters |
|---|---|---|
| sign-in | page load | the client finds the server on its own address and asks for its password |
| deep-link-signed-out | direct load of `/reports` | an App Router route loaded without a session: the original ends on its sign-in page |
| files | sign-in | the budget files the server holds |
| budget | sign-in, open the budget | the budget table (desktop: sidebar, month strip, summary card; phone: its own layout and tab bar) |
| account | ... then Accounts, the first account | the Everyday Checking register, a long table |
| account-search | ... then a search typed | the register filtered |
| reports | ... then Reports | the reports dashboard: cards, net worth, cash flow, spending charts |
| settings | ... then Settings, General | settings |
| theme-menu | ... then the theme picker | an open popover listbox |
| budget-dark | the theme set to Dark, then Budget | the Dark theme |
| reports-dark | the theme set to Dark, then Reports | charts in the Dark theme |
| account-dark | the theme set to Dark, then the register | the table in the Dark theme |

On the phone, Reports and Settings are tabs of the bar's pull-up sheet, below the fold; the flow clicks them the way the capture
tool clicks any control (an element click), where a person would pull the sheet up first. The desktop shows a "Welcome to Actual!"
tour offer in the corner of every signed-in page (the original's own first-run message); it is part of what is compared.

Chosen and left out: a modal dialog, a sorted column and the collapsed sidebar. The flow is shared by both viewports, and these are
reached by different controls (or do not exist) on the phone layout; the open popover stands for "an open overlay".

## Pass criteria

- Every state at both viewports (24 results) passes structure at the default same-browser tolerances, replica at the original's own
  noise floor and the console check; no waiver, no ignore rule, no hand-typed tolerance; a state that is not captured fails.
- Noise measured while preparing this file ([run 50085570915](https://github.com/farisbasha/rewrite-anything/actions/runs/50085570915),
  hosted ubuntu runner, this flow and fixture): the original against its second capture differs by **0 px in all 24 results**;
  capturing both passes at both viewports took 990 s. The hosted proof measures its own floor.
- Without JavaScript: not checked. Every screen of the original is drawn in the browser after the engine starts; the port keeps
  that, so there is no server-rendered page to compare.
- At least ten planted defects in the port (routing, the entry, the build shims, a theme, a missing route, a hydration difference),
  each caught or missed with a reason.
- The proof that counts is the hosted run on `main`. The application passes with 24 of 24; otherwise it is recorded as failed.

Rules for the port: written from this pack's files, the application's source and the DOM it renders. The whole port is written
before anything is compared; the first complete hosted run is kept as it is.

## Before this file

- Spike runs of the original (branch `showcase/actual-spike`, never merged): build time (82 to 117 s), the rate limit above, the
  states, the noise floor. Three things were found and fixed in the flow, not in the application: a reload while signed in lands
  on `/budget`, so states move by taps; the first "Dark" tap hit the dark-theme picker's own button, and the capture that looked
  like a pass showed the light theme (found by looking at it, `contrib.pack-web.02`), so the flow now picks the second control
  named "Dark", the menu option; and the waits were cut from measured timings so that both sides fit the hosted time limits.
- One bundling probe: `next build` of the unchanged client with stand-ins for the Vite-only imports, to see whether Next.js can bundle
  it within the hosted limits ([run 50075684665](https://github.com/farisbasha/rewrite-anything/actions/runs/50075684665): it compiles in 88 s). No routing, no page judged. Its stand-ins are not reused
  as they are; the port's build shims are written and logged in the port log.

## Not compared

Scrolling, hover and focus, other browsers, editing (budget amounts, transactions), the onboarding tour, bank sync, the service
worker and offline mode (the port registers none at first; logged), multi-tab coordination with two tabs open, other languages,
the Electron and mobile app builds.

## Amendments
