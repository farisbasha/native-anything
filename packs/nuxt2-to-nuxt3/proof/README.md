# Proof

One application so far: Nuxt Hacker News, pre-registered in [PREREG.md](PREREG.md) before the port was written. The pack's
status comes from the proof ledger (`rwa ledger show nuxt2-to-nuxt3`), written only by the hosted runs on `main`; nothing on this
page is that run.

## Result

No port yet. While pre-registering, the original was built from its lockfile under node 16.20.2 and started once on macOS
against a throwaway mock: its pages and API answers were read, and its API errors were found never to be answered (h3 0.2
`onError`). No capture was compared.

## Not covered

From the pre-registration: the document head (title, meta, canonical link), the PWA (manifest, icons, service worker), the
progress bar, transitions, hover styles, scrolling, the `?refresh` query and the 30-second refetch, the "User not found." branch
and the pages of an unknown item or user (the original never answers), the pages' HTTP status codes and headers, HTTP/2 push,
the SPA build, the real Hacker News API, other browsers, dark mode.
