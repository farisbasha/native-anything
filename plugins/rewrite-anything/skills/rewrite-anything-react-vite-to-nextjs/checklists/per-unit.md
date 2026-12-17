---
when: phase=port|fix, mode=web
level: should
check: review
evidence: packs/react-vite-to-nextjs/proof/README.md
---
# Per unit (route or component)

- per-unit.01 Every route has an `app/` folder with the same path, a layout where the original had a layout element
- per-unit.02 The page file is thin (server); the view keeps the original component and is a client component only if it needs hooks or handlers
- per-unit.03 Every `Link` has `href`, every `navigate` is `router.push` or `router.replace`, and no code reads `location.state`
- per-unit.04 Nothing reads `localStorage`, `window` or `document` while rendering; session-dependent code waits for `ready`
- per-unit.05 Dynamic routes list their values in `generateStaticParams`, or the port says it needs a server
- per-unit.06 Every control has the accessible name and `aria-current` it has in the original
- per-unit.07 Compare the DOM after the first settle on both sides; the state captured on both sides and `rwa web compare` printed PASS (structure), then `--pixel` was tried
- per-unit.08 The browser console of the port has no hydration warning
- per-unit.09 A route loader is a server page that fetches when requested (`next start`, `routing.15`) or a client fetch (export); `params` are awaited
- per-unit.10 With `next start`, the page without JavaScript shows the data (`pageChecks.withoutJavaScript`); a guarded page redirects on the server
