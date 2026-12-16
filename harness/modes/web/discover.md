---
when: phase=discover, mode=web
---
# Web mode: discover

A unit is a web state: one route in one condition, captured from a fresh page load in headless Chrome.

## web.discover.01 List routes from the router
- level: must
- check: G1

Read the router: every route, its params, guards and history mode. Quote the router file. For Next.js and React, `rwa routes` lists pages for you to confirm.
Do: quote the `routes` array and note `createWebHashHistory` when routes start with `/#/`.
Don't: list only the routes linked from the home page.
Why: guarded and parameter routes are the ones nobody clicks to.

## web.discover.02 Find one data source both builds can use
- level: must
- check: G1

Record where the app gets data (an API host variable, fixtures, local storage) and how to point a build at a mock or seeded API.
Do: quote `VITE_API_HOST` in the env file and the API client that reads it.
Don't: plan to capture against a live public API.
Why: live data changes between the two captures.

## web.discover.03 Record the build command and output folder
- level: must
- check: G2

Note the build command, its output folder and the build-time variables. `rwa web capture` takes a URL or a built folder.
Do: `"run": {"command": "pnpm build", ...}` with the `dist` folder.
Don't: capture a dev server with hot reload.
Why: a dev build differs from what users load.
