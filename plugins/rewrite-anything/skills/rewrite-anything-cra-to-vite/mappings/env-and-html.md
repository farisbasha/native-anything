---
when: phase=scaffold|port|fix, mode=web, area=config
level: must
check: review
evidence: https://vite.dev/guide/env-and-mode
---
# Environment variables and index.html

Create React App inlines `process.env.REACT_APP_*`, `NODE_ENV` and `PUBLIC_URL` at build time and fills `%PUBLIC_URL%` in
`public/index.html`. Vite exposes `import.meta.env.VITE_*` and treats a root `index.html` as the entry point. Upstream:
[CRA environment variables](https://create-react-app.dev/docs/adding-custom-environment-variables/), [CRA public folder](https://create-react-app.dev/docs/using-the-public-folder/),
[Vite env and modes](https://vite.dev/guide/env-and-mode), [Vite features](https://vite.dev/guide/features), [Vite static assets](https://vite.dev/guide/assets).

| id | Create React App | Vite | Why |
|---|---|---|---|
| env.01 | `process.env.REACT_APP_API_URL` in code | `import.meta.env.VITE_API_URL`, and the same rename in every `.env*` file and in every build script or CI step that sets it | Vite exposes only `VITE_` variables ("Variables prefixed with VITE_ will be exposed in client-side source code"). A name changed in code but not in the build environment builds without error and reads `undefined`. |
| env.02 | A variable set in the shell for `npm run build` overrides `.env.production` | The same holds in Vite ("environment variables that already exist when Vite is executed have the highest priority"); rename the shell variable too | CRA's `.env` values "act as the defaults if the machine does not explicitly set them". A deploy that sets `REACT_APP_X` in the shell silently falls back to the `.env.production` value after the port. |
| env.03 | `process.env.NODE_ENV === "production"` | `import.meta.env.PROD` (or `import.meta.env.MODE === "production"`) | `NODE_ENV` is built in to CRA and cannot be overridden; in Vite the mode decides which `.env.[mode]` file loads. Keep the meaning of each check (a "dev only" branch must stay off in the built application). |
| env.04 | Keep `envPrefix: "REACT_APP_"` only as a stop-gap | Prefer renaming to `VITE_`; if `envPrefix` keeps `REACT_APP_`, the code must still read `import.meta.env`, not `process.env` | `envPrefix` changes which names are exposed, not where they are read from. |
| env.05 | Every `.env`, `.env.development`, `.env.production` (and `.local`) file | The same files with renamed keys, at the project root (or `envDir`) | CRA's build reads `.env.production.local`, `.env.local`, `.env.production`, `.env`; Vite reads the files of its mode. A value that only lives in one file changes behaviour in the other mode. |
| html.01 | `public/index.html` | `index.html` at the project root with `<script type="module" src="/src/index.tsx"></script>` in `<body>` | Vite's entry point is the HTML file; CRA injected the bundle into `public/index.html` itself. Keep every `<meta>` and `<link>` of the original (the viewport meta decides the phone layout). |
| html.02 | `%PUBLIC_URL%/favicon.ico` | `/favicon.ico` (or `%BASE_URL%`) | Vite leaves an unknown `%NAME%` unchanged, so `%PUBLIC_URL%` ends up in the page as text and the favicon and manifest links break without a build error. |
| html.03 | `process.env.PUBLIC_URL` in code | `import.meta.env.BASE_URL` | Same value for a root deploy; with a sub-path deploy set Vite's `base` to that path. |
| html.04 | Files in `public/` copied as they are, addressed from the root | Vite's `public/` folder, same paths | CRA copies them "untouched"; Vite copies them "to the root of the dist directory as-is". Absolute `url("/fonts/...")` in CSS keeps pointing at `public/`. |
