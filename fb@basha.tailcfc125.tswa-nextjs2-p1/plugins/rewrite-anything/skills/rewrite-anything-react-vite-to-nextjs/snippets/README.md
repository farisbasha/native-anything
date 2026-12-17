# Snippets

Small files from the proven port that every Vite-to-Next.js port needs. Copy them from the example, do not retype them:

| File | Use when | Rule |
|---|---|---|
| `examples/conduit/port/src/components/NavLink/NavLink.jsx` | The app used react-router's `NavLink` | `routing.09` |
| `examples/conduit/port/src/components/LegacyHashRedirect/LegacyHashRedirect.jsx` and the `<script>` in `port/src/app/layout.jsx` | The original was a `HashRouter` app | `routing.07` |
| `examples/conduit/port/src/context/AuthContext.jsx` | State starts from `localStorage` (`ready`) | `state.04` |
| `examples/conduit/port/src/helpers/api.js` and `staticParams.js` | The API host was implicit (dev proxy), dynamic routes in an export | `state.06`, `routing.06` |
