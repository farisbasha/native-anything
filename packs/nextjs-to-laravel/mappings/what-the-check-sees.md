---
when: phase=prove|fix, mode=api|web
level: must
check: review
evidence: packs/nextjs-to-laravel/examples/saas-starter/web-proof.json
---
# What each proof sees, and how to make the run fair

| id | Rule | Why |
|---|---|---|
| check.01 | Pages, layouts and the screens after a form go to the web proof (two viewports, structure and pixels); route handlers, every server action and the middleware guards go to the API proof (status, type, `location`, `x-action-redirect`, JSON, Set-Cookie attributes, rows after each request) | neither proof alone covers a full-stack application; the pack's ledger status needs both (`surfaces: [web, api]`) |
| check.02 | Wait 1000 ms after loading any page that Next.js streams (`{ "wait": 1000 }` after each `goto` and at the start of each state) | React reveals streamed content about 300 ms after the stream ends (`$RT`); the capture settles about 150 ms after the load event, so the original's activity page was a skeleton in one run and the list in the next |
| check.10 | Let an animation driven by timers finish before the capture (wait for its whole length); the capture freezes the clock and CSS animations, not `setTimeout` | `saas-starter`'s home page types a terminal line every 500 ms: after a 1000 ms wait the two sides showed different lines in one hosted run (37 of 38) |
| check.03 | Open a Radix or Headless UI menu with `{ "press": "Enter", "selector": "<trigger>" }` | `click` and `tap` call `element.click()`, which sends no `pointerdown`; the menu stays shut |
| check.04 | Give the web proof a `reset` script that reloads the seed into the side's database | a state that writes (an invitation) shows another message in the second run without it |
| check.05 | Start both sides on the same seed, each with its own database, in UTC | see `data.05`, `data.06` |
| check.06 | Answer third-party APIs (Stripe) with one test double that both sides reach as the real host (a Docker network alias and an extra CA certificate: `NODE_EXTRA_CA_CERTS` for Node, a CA file for PHP) | the original's source stays untouched; the pricing page of the original is prerendered from Stripe at build time |
| check.07 | Switch on `normalise.cookies` and list `x-action-redirect` in `normalise.headers` | without them a lost `HttpOnly` or a redirect to the wrong page passes |
| check.09 | Pin the original's package manager in its build (`corepack prepare pnpm@<version> --activate`) when its `package.json` names none | corepack takes the newest release; the first hosted run of the proof failed at `pnpm install --frozen-lockfile` with pnpm 12.29 on a v9 lockfile that pnpm 10.28 installs |
| check.08 | The proof does not see: the HTML the server sends (Inertia renders in the browser), Stripe-hosted pages, the webhook with a valid signature, hover, focus, scrolling, animations after the first frame | write them in the report as not covered |
