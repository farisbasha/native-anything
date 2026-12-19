# Proof

One application so far: Koa-React-Notes (Create React App 3.4 with CRACO, TypeScript, Sass with CSS Modules), pre-registered in
[PREREG.md](PREREG.md) before the port was written. The pack's status comes from the proof ledger (`rwa ledger show cra-to-vite`),
written only by the hosted run on `main`; nothing on this page is that run until the section below says so.

## First complete local run (kept as it is)

macOS, Chrome 159.0.8154.60, node 22, Vite 8.4.4, Sass 1.109, TypeScript 5.9. The whole port was written first and then compared
once, as the pre-registration requires. [results/first-local-run.txt](results/first-local-run.txt),
[results/first-local-run.proof-report.v0.json](results/first-local-run.proof-report.v0.json).

| | phone 384 x 762 | desktop 1280 x 900 |
|---|---|---|
| states passing structure, replica and console | 16 of 30 | 16 of 30 |
| failing | every state with a form label | the same |
| noise floor (original against itself) | 0 px | 0 px |

**32 of 60.** One cause, measured before any change (port log, entry 18): libsass compiled `colors(black)` to `var(--#000)`, an
invalid declaration, so the labels inherited the body colour; Dart Sass compiled `var(--black)`. The port's `colors()` now returns
`unset` where libsass shortened the keyword (rule `build.13`).

## Final local run

The same machine, versions and captures of the original, after that one change. [results/local-run.txt](results/local-run.txt),
[results/local-run.proof-report.v0.json](results/local-run.proof-report.v0.json) (linked in `pack.yaml`).

| | phone 384 x 762 | desktop 1280 x 900 |
|---|---|---|
| states passing structure, replica and console | 30 of 30 | 30 of 30 |
| worst pixel difference | 0 px | 0 px |
| noise floor (original against itself) | 0 px | 0 px |

**60 of 60**, no waiver, no ignore rule, no hand-typed tolerance. The original's two Jest test files pass under Vitest (5 of 5).
The report above is the run of 18 December after the security update of the port's dependencies (axios 1.22, uuid 14, patched
lodash, moment, path-to-regexp and others; port log, entry 23): again 60 of 60, 0 px.

## Hosted run on main (the ledger)

GitHub-hosted ubuntu, Chrome 158, run 50235015187, judge and port at the merge commit of #562 (`8b3efdd6`): **60 of 60 pass**, no
waiver, attested ledger entry `cra-to-vite/2026-12-18-50235015187`. That run used the port before the dependency update (axios
0.19.2, uuid 7.0.3).

After the dependency update (#586), run 50242540813 from main (judge `1db48245`, port tree `ace8c5c5`, Chrome 159): **60 of 60
pass**, no waiver, attested ledger entry `cra-to-vite/2026-12-18-50242540813`.

## Seeded defects

[DEFECTS.md](DEFECTS.md): **5 of 11 judged defects caught, 4 errors** on a hosted runner (newest run 50423255327, 19 December 2026, after #746: `relative-base` blanks the nested pages and is caught; earlier runs: 4 of 11 (50400053056, a runner bug scored it missed), 4 of 10 (50371037777), rescored 18 December as 5 of 10, first published as 10 of 15), the unchanged
control passes all four checks. Three misses were pre-registered as invisible (a request body, the document title, StrictMode in a
production build); two were not: removed sanitize.css imports (masked by Bootstrap's reboot) and a missing `@` alias (Vite 8 reads
tsconfig `paths`). The catch from the capture server failing on `%PUBLIC_URL%` is now an error, as are the three API defects (their states were not captured) and the type error (the build failed).

## Not covered

From the pre-registration:

- the dev server (hot reload; the original has no proxy) and the tests (run under Vitest and logged separately);
- the service worker files react-scripts 3 writes (nothing registers them), the favicon, manifest and document title;
- Google Analytics (off), the forgot-password request body (`REACT_APP_URL`), the refresh-token path;
- the toasts' auto-close, the pixels below the first screen (structure only there), hover and focus;
- Storybook, the lint steps of the original's build script, the real API, other browsers, dark mode.

Learned while proving it:

- CRA features this application does not use: SVG as `ReactComponent`, a registered service worker, `proxy`/`setupProxy.js`,
  `baseUrl` imports (rules `docs.*` are docs only);
- a missing sanitize.css under Bootstrap, and a missing `@` alias under Vite 8, change nothing a check sees;
- the port keeps React 16.13 and every runtime library at the original's version: it proves the build migration, not an upgrade;
- one local browser build (Chrome 159 on macOS) for the local numbers; the hosted runs measure their own.
