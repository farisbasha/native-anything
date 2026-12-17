# Offline fonts

The original's `public/index.html` links two Google Fonts stylesheets. A capture must not read the network, so both build
scripts run `apply.sh` on their output: the two `<link>` addresses point at these local copies instead. Nothing else changes.

| File | What it is | Fetched |
|---|---|---|
| `roboto.css` | `https://fonts.googleapis.com/css?family=Roboto:300,400,500,700,400italic` as served to Chrome 130 on Linux, unchanged (sha256 `b3435f89…`). No element of the application uses Roboto, so Chrome never fetches its font files. | 17 December 2026 |
| `material-icons.css` | `https://fonts.googleapis.com/icon?family=Material+Icons`, with the one font address made relative (sha256 of the served file `e8c6cdaa…`). | 17 December 2026 |
| `material-icons-v145.woff2` | `https://fonts.gstatic.com/s/materialicons/v145/flUhRq6tzZclQEJ-Vdg-IuiaDsNc.woff2`, sha256 `8265f647…15d1`. Material Icons, Apache License 2.0, Google. | 17 December 2026 |

The pagination buttons on the home page draw `arrow_back` and `arrow_forward` with this font.
