# Mappings and their evidence

Every mapping in this pack must point at evidence. The first five files were written from the Next.js and React Router
documentation and from reading the Conduit sample, then used to port it ([proof/README.md](../proof/README.md));
[what-the-check-sees.md](what-the-check-sees.md) holds what only the checks saw while doing so. The second application
([examples/tennis-shop](../examples/tennis-shop/README.md), `next start`) corrected `styles.02`, `state.02` and `routing.15` and added
`routing.16`, `routing.17`, `config.07`, `check.09` and `check.10`; its README lists each place with its evidence. The third ([Actual Budget](../../../examples/api-react-vite-to-nextjs/actual-budget/README.md),
client-only, an overlay on its repository) added `routing.18`, `routing.19`, `render.09`, `render.10`, `config.08` to `config.11` and
`check.11`; its PORT-LOG has the evidence of each. A contributor who ports another
Vite app adds a row where the mappings were wrong and the evidence for it.

| Mapping | What it covers | Evidence |
|---|---|---|
| [routing-and-navigation.md](routing-and-navigation.md) | Route tree to folders, layouts, `Outlet`, params, hash router, `Link`, `NavLink`, `useNavigate`, `generateStaticParams` | Sample source: [main.jsx](https://github.com/TonyMckes/conduit-realworld-example-app/blob/5e127d8569b300e0a21dc2c20ea680da4967b1aa/frontend/src/main.jsx), [NavItem.jsx](https://github.com/TonyMckes/conduit-realworld-example-app/blob/5e127d8569b300e0a21dc2c20ea680da4967b1aa/frontend/src/components/NavItem/NavItem.jsx); upstream: https://nextjs.org/docs/app/building-your-application/routing |
| [data-and-state.md](data-and-state.md) | Effects and loading UI, server and client components, `localStorage`, context, API host, env vars | Sample source: [AuthContext.jsx](https://github.com/TonyMckes/conduit-realworld-example-app/blob/5e127d8569b300e0a21dc2c20ea680da4967b1aa/frontend/src/context/AuthContext.jsx), [useArticles.js](https://github.com/TonyMckes/conduit-realworld-example-app/blob/5e127d8569b300e0a21dc2c20ea680da4967b1aa/frontend/src/hooks/useArticles.js); upstream: https://nextjs.org/docs/app/getting-started/server-and-client-components |
| [rendering-and-hydration.md](rendering-and-hydration.md) | Hydration mismatches, document head, third-party fonts, imported images, StrictMode | Sample source: [index.html](https://github.com/TonyMckes/conduit-realworld-example-app/blob/5e127d8569b300e0a21dc2c20ea680da4967b1aa/frontend/index.html), [Avatar.jsx](https://github.com/TonyMckes/conduit-realworld-example-app/blob/5e127d8569b300e0a21dc2c20ea680da4967b1aa/frontend/src/components/Avatar/Avatar.jsx); upstream: https://react.dev/link/hydration-mismatch |
| [styles-and-assets.md](styles-and-assets.md) | Global CSS order, CSS Modules, Tailwind, `public/`, aliases | Sample source: [styles.css](https://github.com/TonyMckes/conduit-realworld-example-app/blob/5e127d8569b300e0a21dc2c20ea680da4967b1aa/frontend/src/styles.css), [main.jsx](https://github.com/TonyMckes/conduit-realworld-example-app/blob/5e127d8569b300e0a21dc2c20ea680da4967b1aa/frontend/src/main.jsx); upstream: https://nextjs.org/docs/app/getting-started/css |
| [build-and-config.md](build-and-config.md) | `output: "export"`, the files an export writes, dev-server options that do not exist in an export, Node version | The [proof](../proof/README.md) and [build-port.sh](../examples/conduit/build-port.sh); upstream: https://nextjs.org/docs/app/guides/static-exports |
| [what-the-check-sees.md](what-the-check-sees.md) | What the strict pixel and the structure checks saw while porting | The [proof](../proof/README.md): the run, its findings and the seeded defects |
