---
when: phase=port|fix, mode=api|web, area=actions|forms
level: must
check: rwa prove api
evidence: examples/api-nextjs-to-laravel/port/app/Support/Action.php
---
# Server actions

A server action becomes a controller method. The component keeps calling a function with the same name and signature.

| id | Next.js | Laravel | Why |
|---|---|---|---|
| actions.01 | `'use server'` function called by `useActionState` or `<form action={fn}>` | `POST` to the page's own path with `X-Action: <name>` (the counterpart of `Next-Action`); one client function per action posts the `FormData` and returns the JSON (examples/api-nextjs-to-laravel/port/resources/js/lib/action.ts) | a POST to the page path keeps the middleware guard behaviour (a signed-out POST to `/dashboard` is a 307 on both sides) |
| actions.02 | the action's return value | the same value as JSON, status 200 | the API proof decodes the original's Flight body and compares the value; keys and `undefined` fields must match |
| actions.03 | `redirect('/x')` inside an action | status 303, header `x-action-redirect: /x;push`, body `null`; the client function navigates and never settles | a `Location` header would make `fetch` follow it and hand the component an HTML page. To another site (`redirect(session.url)`, Stripe Checkout) the original renders no page: 303, the header, an **empty** body and no type |
| actions.04 | an action that throws (no user in `validatedActionWithUser`) | status 500, empty body | the component's error boundary behaves the same, and the API proof compares the status |
| actions.05 | an unknown action id | 404, `text/plain` "Server action not found." with `x-nextjs-action-not-found: 1` | |
| actions.06 | `.bind(null, id)` arguments | extra form fields or route parameters, named in `MAPPING.md` | bound arguments are not in the form; a port that drops one updates the wrong row |
| actions.07 | the proof's request for an action | `sides.old`: `Next-Action: {{act_<name>}}`, multipart `1_<field>` parts and the root part `0` last (`trailingFields`); `sides.new`: `X-Action` and the plain fields. The rig writes the action ids of the build into `vars.json` from `.next/server/server-reference-manifest.json` | action ids change with every build |
