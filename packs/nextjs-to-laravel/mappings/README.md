# Mappings and their evidence

Every mapping points at evidence: the `saas-starter` port in this repository, its proofs, or an upstream document. The pitfalls the
port ran into are logged with how they showed in [../proof/PORT-LOG.md](../proof/PORT-LOG.md).

| Mapping | What it covers | Evidence |
|---|---|---|
| [stack-choice.md](stack-choice.md) | Blade or Inertia + React, exact versions | [design](../../../docs/nextjs-to-laravel.md), [Inertia](https://inertiajs.com/) |
| [routing-and-pages.md](routing-and-pages.md) | pages, route groups, layouts, not-found, next/link and next/navigation, server components, SWR fallback, middleware matcher | [routes](../../../examples/api-nextjs-to-laravel/port/routes/web.php), [app.tsx](../../../examples/api-nextjs-to-laravel/port/resources/js/app.tsx) |
| [actions.md](actions.md) | server actions, `useActionState`, redirects, the proof's per-side requests | [Action.php](../../../examples/api-nextjs-to-laravel/port/app/Support/Action.php), [action.ts](../../../examples/api-nextjs-to-laravel/port/resources/js/lib/action.ts), [config](../../../examples/api-nextjs-to-laravel/nextjs-vs-laravel.api.json) |
| [http.md](http.md) | null JSON, responses without a type, redirect bodies, CORS, JSON shape | [Untyped.php](../../../examples/api-nextjs-to-laravel/port/app/Support/Untyped.php), [port log](../proof/PORT-LOG.md) |
| [auth-and-sessions.md](auth-and-sessions.md) | JWT cookie, Origin check, bcrypt `$2b$`, exact Set-Cookie lines | [Session.php](../../../examples/api-nextjs-to-laravel/port/app/Support/Session.php), [SameOrigin.php](../../../examples/api-nextjs-to-laravel/port/app/Http/Middleware/SameOrigin.php) |
| [data-and-schema.md](data-and-schema.md) | same schema, precision, defaults, UTC, one seed | [migration](../../../examples/api-nextjs-to-laravel/port/database/migrations/2025_05_01_000000_create_saas_starter_tables.php), [seed](../../../examples/api-nextjs-to-laravel/rig/seed.sql) |
| [validation.md](validation.md) | Zod messages, input as sent | [Zod.php](../../../examples/api-nextjs-to-laravel/port/app/Support/Zod.php), [Zod 3.24 source](https://github.com/colinhacks/zod/blob/v3.24.4/src/types.ts) |
| [rendering-and-styles.md](rendering-and-styles.md) | Tailwind, next/font, metadata, client rendering, server time | [fonts.css](../../../examples/api-nextjs-to-laravel/port/resources/css/fonts.css), [resources/js](../../../examples/api-nextjs-to-laravel/port/resources/js) |
| [what-the-check-sees.md](what-the-check-sees.md) | which proof covers what, streaming waits, menus, reset, Stripe double | [web proof](../examples/saas-starter/web-proof.json), [rig](../../../examples/api-nextjs-to-laravel/rig/rig.sh) |
