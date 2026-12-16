# Mappings and their evidence

Every mapping in this pack must point at evidence: a parity run, a sample port, or an upstream doc.
A mapping without evidence is a guess and does not belong here. All rows come from one sample port (a RealWorld
blog on Next.js 14, 13 states) checked against it on one Android phone. Each row says **proven** (a state of the
check shows it) or **docs-only** (the port uses it, nothing measured it). See [proof/README.md](../proof/README.md).

| Mapping | What it covers | Evidence |
|---|---|---|
| [routing.md](routing.md) | App Router folders, route groups, `[slug]`, `[locale]`, layouts, not-found, middleware and redirects to Expo Router files and screen guards | Sample port: [routes](../../../examples/nextjs-realworld-expo/app), [proof](../proof/README.md) |
| [data-and-rendering.md](data-and-rendering.md) | Server components, data fetching and caching, `next/image`, markdown, i18n, metadata and fonts to client fetches and Expo equivalents | Sample port: [api.ts](../../../examples/nextjs-realworld-expo/src/api.ts), [markdown.tsx](../../../examples/nextjs-realworld-expo/src/markdown.tsx), [proof](../proof/README.md) |
| [forms-and-auth.md](forms-and-auth.md) | Forms, server actions, route handlers, NextAuth session cookie to controlled inputs, API calls and SecureStore | Sample port: [auth.tsx](../../../examples/nextjs-realworld-expo/src/auth.tsx), [SignForm.tsx](../../../examples/nextjs-realworld-expo/src/components/SignForm.tsx), [proof](../proof/README.md) |
| [styling.md](styling.md) | Global CSS, Tailwind, units, fonts, icon fonts to `StyleSheet` primitives | Sample port: [html.tsx](../../../examples/nextjs-realworld-expo/src/html.tsx), [proof](../proof/README.md) |
