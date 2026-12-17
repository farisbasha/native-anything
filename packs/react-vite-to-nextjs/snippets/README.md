# Snippets

Small files from the proven port that every Vite-to-Next.js port needs. Copy them from the example, do not retype them:

| File | Use when | Rule |
|---|---|---|
| `examples/conduit/port/src/components/NavLink/NavLink.jsx` | The app used react-router's `NavLink` | `routing.09` |
| `examples/conduit/port/src/components/LegacyHashRedirect/LegacyHashRedirect.jsx` and the `<script>` in `port/src/app/layout.jsx` | The original was a `HashRouter` app | `routing.07` |
| `examples/conduit/port/src/context/AuthContext.jsx` | State starts from `localStorage` (`ready`) | `state.04` |
| `examples/conduit/port/src/helpers/api.js` and `staticParams.js` | The API host was implicit (dev proxy), dynamic routes in an export | `state.06`, `routing.06` |
| `examples/tennis-shop/port/src/components/NavLink/NavLink.jsx` | `NavLink` without a `className` prop (class `active`) | `routing.09` |
| `examples/tennis-shop/port/src/lib/guard.server.js` and `api.server.js` | A cookie session guard, loaders fetched on the server (`next start`) | `routing.16`, `routing.15` |
| `examples/tennis-shop/build-port.sh` and `start-port.sh` | A `next start` port in a hosted proof | `config.07` |
