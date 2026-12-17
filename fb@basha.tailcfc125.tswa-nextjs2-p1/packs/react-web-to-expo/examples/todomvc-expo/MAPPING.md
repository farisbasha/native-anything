# todomvc-expo: mapping

Port of [mahito1594/todomvc-react-router-v7](https://github.com/mahito1594/todomvc-react-router-v7) at `ad10150536a148c17f18a13c3e603c545a2fa600` (MIT, copyright 2025 Mahito Tanno). One screen (`app/index.tsx`) with the original's header, list, footer and info line. Written against the numbers of the web capture (frames of the original at 384 dp), not against any phone capture.

Not ported (not measured): adding, editing, deleting, toggling, "clear completed", the router (filters are local state, not `?filter=`), `localStorage`. The circle and check of a row are plain Views (a background image on the web). Shadows and the stacked-paper effect under the card are not drawn.
