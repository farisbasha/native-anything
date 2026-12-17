---
when: phase=prove|fix, mode=web
level: should
check: review
evidence: packs/react-vite-to-nextjs/proof/README.md
---
# What the check sees

`rwa web compare` reads text, controls (accessible name and role), reading order, frames and colours; `--pixel` reads the
screenshots. Both sides here are React, so the text-node and whitespace habits of the Vue and Angular packs do not come up unless
a component is rewritten. These are the Vite-to-Next.js differences the checks read, and what the proof says about each one.

| id | Difference | What the port must do | How it shows |
|---|---|---|---|
| check.01 | A deep link (`/login`, `/article/x`) on a static export is its own file; the SPA has one `index.html`. A server that only falls back to `index.html` shows the home page for every path. | Serve the export like a static host: `<path>.html`, `<path>/index.html`, then `404.html` with status 404. `rwa web capture` does since the change that came with this pack. | Found by a spike before the port existed: four deep links all captured the home page. With the old server every state but `home` would fail. |
| check.02 | The original's addresses are hash addresses. The flow file has one `start` per state and both sides use it. | Redirect `/#/x` to `/x` before React starts (`routing.07`). One flow file then serves both sides. | All 9 states that start at a hash address pass at 0 px on both sides; the redirect is finished by the time the capture settles. No run measured a version without the script. |
| check.03 | `NavLink` sets `aria-current="page"` on the active link; `next/link` does not. | The `NavLink` of this pack sets it (`routing.09`). | The structure check reports it (`current` of the link) since the driver records declared states; no pixel check can. Seeded defect `aria-current-dropped`, see the proof. |
| check.04 | The original mounts into `<div id="root">`. Next.js has no such element. | Keep it in the root layout (`render.03`). | Read from the original's `index.html`; the port keeps it and passes at 0 px. No run measured the alternative. |
| check.05 | The export's first HTML is the loading state; the data arrives after hydration. | Nothing: the captures wait until the page settled, so the compared state is the loaded one on both sides. | A state captured too early would show "Loading articles list...". None did. |
| check.06 | `import img from "./a.jpeg"` is a URL in Vite and an object in Next.js. | `img.src` (`render.06`). | The sample's default avatar is never on screen in these states (the mock gives every user an avatar), so no run measured it. |
| check.07 | The user menu is a `div` with a click handler, or a button holds only an image or an empty `div` (no name). The flow's `tap` finds links, buttons, inputs and `[onclick]` attributes by their text only. | Nothing in the port. In the flow, set the old hash address after signing in (`{ "goto": "/#/settings" }`); the `hashchange` listener of `routing.07` follows it. | `nothing to tap with text "plumrx"` on the original: found by the first run. For a control without a name, use `{ "click": "<css selector>" }`, pointing at an element with a size (`examples/tennis-shop/flow.json`: the heart button has no height, its inner `div` has). |
| check.08 | Session read after mount (`state.04`): a signed-in page opened directly paints signed out first. | With a cookie session, guard on the server (`routing.16`). With `localStorage`, nothing the check can see after the page settled. | `examples/tennis-shop` has two signed-in direct loads (`admin-products`, `admin-edit`), both pass at 0 px; `admin-products` also without JavaScript. The `localStorage` case is still not covered. |
| check.09 | The captures freeze the page's clock (2 March 2026 by default); the browser's cookie jar keeps real time. | Put `"now"` in the flow file when the application sets a cookie with an expiry from the page's clock. | `examples/tennis-shop`: the one-hour sign-in cookie was already expired, and every signed-in state showed the sign-in page on **both** sides, so they matched. Found by looking at the original's captures; no check can. |
| check.10 | A settled page hides how it got there: a fetch in the browser and a fetch on the server look the same, and React repairs a hydration mismatch. | `pageChecks.withoutJavaScript` for the states the server renders, `pageChecks.console` for all (`docs/web-proofs.md`). | Seeded in `examples/tennis-shop`: `loader-in-the-browser` passes structure, pixels and console and fails only without JavaScript; `hydration-mismatch` (hidden text) fails only the console check, as React error #418. |
